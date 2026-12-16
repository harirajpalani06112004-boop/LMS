import api from '../services/api';

export interface CloudUploadOptions {
  folder?: string;
  upload_folder?: string;
  course_name?: string;
  module_name?: string;
  lesson_name?: string;
  cohort_name?: string;
  session_title?: string;
  assignment_id?: string | number;
  student_name?: string;
  onProgress?: (percent: number) => void;
}

export interface CloudUploadResult {
  url: string;
  file_url: string;
  cloud_url: string;
  local_url?: string;
  key?: string;
  folder?: string;
  status?: string;
}

const MULTIPART_THRESHOLD_BYTES = 10 * 1024 * 1024; // Files > 10MB stream in parallel chunks
const DIRECT_CHUNK_SIZE_BYTES = 25 * 1024 * 1024; // 25MB parts for direct R2 edge uploads
const RELAY_CHUNK_SIZE_BYTES = 15 * 1024 * 1024; // 15MB parts for safe low-RAM backend relay
const MAX_R2_PARTS = 9500;
const CHUNK_CONCURRENCY = 6;
const MAX_PART_RETRIES = 3;

// Remember across uploads in the same session whether browser -> R2 direct CORS PUT works
let sessionDirectCorsSupported: boolean | null = null;

function putBlobWithProgress(
  url: string,
  blob: Blob,
  onProgress: (loadedBytes: number) => void,
): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        onProgress(evt.loaded);
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader('ETag') || xhr.getResponseHeader('etag');
        resolve(etag || null);
      } else {
        reject(new Error(`Direct R2 PUT failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Direct R2 PUT network/CORS error'));
    xhr.ontimeout = () => reject(new Error('Direct R2 PUT timeout'));
    xhr.send(blob);
  });
}

function appendMetaFields(formData: FormData, options?: CloudUploadOptions) {
  if (!options) return;
  if (options.folder) formData.append('folder', options.folder);
  if (options.upload_folder) formData.append('upload_folder', options.upload_folder);
  if (options.course_name) formData.append('course_name', options.course_name);
  if (options.module_name) formData.append('module_name', options.module_name);
  if (options.lesson_name) formData.append('lesson_name', options.lesson_name);
  if (options.cohort_name) formData.append('cohort_name', options.cohort_name);
  if (options.session_title) formData.append('session_title', options.session_title);
  if (options.assignment_id !== undefined && options.assignment_id !== null) {
    formData.append('assignment_id', String(options.assignment_id));
  }
  if (options.student_name) formData.append('student_name', options.student_name);
}

function resolveClientContentType(file: File): string {
  const raw = (file.type || '').trim().toLowerCase();
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const map: Record<string, string> = {
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    mov: 'video/mp4',
    webm: 'video/webm',
    mkv: 'video/webm',
    ogv: 'video/ogg',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    ogg: 'audio/ogg',
    flac: 'audio/flac',
    opus: 'audio/opus',
  };
  if (map[ext] && (!raw || raw === 'application/octet-stream' || raw === 'video/quicktime' || raw === 'video/x-matroska')) {
    return map[ext];
  }
  return raw || map[ext] || 'application/octet-stream';
}

function buildMetaPayload(file: File, options?: CloudUploadOptions) {
  return {
    filename: file.name,
    content_type: resolveClientContentType(file),
    ...(options?.folder ? { folder: options.folder } : {}),
    ...(options?.upload_folder ? { upload_folder: options.upload_folder } : {}),
    ...(options?.course_name ? { course_name: options.course_name } : {}),
    ...(options?.module_name ? { module_name: options.module_name } : {}),
    ...(options?.lesson_name ? { lesson_name: options.lesson_name } : {}),
    ...(options?.cohort_name ? { cohort_name: options.cohort_name } : {}),
    ...(options?.session_title ? { session_title: options.session_title } : {}),
    ...(options?.assignment_id !== undefined && options?.assignment_id !== null
      ? { assignment_id: String(options.assignment_id) }
      : {}),
    ...(options?.student_name ? { student_name: options.student_name } : {}),
  };
}

export function formatLessonTitleFromFilename(filename: string): string {
  if (!filename) return '';
  return filename
    .replace(/\.[^/.]+$/, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detect macOS AppleDouble hidden metadata sidecar files (`._filename`, typically 4096 bytes
 * starting with magic bytes 0x00051607 "Mac OS X") which contain no actual media data.
 */
export async function isMacAppleDoubleFile(file: File): Promise<boolean> {
  if (!file) return false;
  const baseName = file.name.split(/[\\/]/).pop() || file.name;
  if (baseName.startsWith('._')) return true;
  if (file.size > 0 && file.size <= 16384) {
    try {
      const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      if (
        header.length >= 16 &&
        header[0] === 0x00 &&
        header[1] === 0x05 &&
        header[2] === 0x16 &&
        header[3] === 0x07 &&
        header[8] === 0x4d &&
        header[9] === 0x61 &&
        header[10] === 0x63
      ) {
        return true;
      }
    } catch {
      // Ignore slice errors
    }
  }
  return false;
}

/**
 * Upload any file of unlimited size to Hadescore Cloud Storage (Cloudflare R2 / local fallback).
 * - Small files (<= 15MB): Single streaming multipart POST.
 * - Large files (> 15MB, multi-GB): Chunked S3/R2 multipart upload with concurrency, retries,
 *   direct presigned R2 fast-path + automatic backend chunk relay fallback.
 */
export async function uploadFileToCloud(
  file: File,
  options?: CloudUploadOptions,
): Promise<CloudUploadResult> {
  if (file.size === 0) {
    throw new Error(`"${file.name}" is an empty (0 byte) file and cannot be uploaded.`);
  }
  if (await isMacAppleDoubleFile(file)) {
    throw new Error(
      `"${file.name}" is a 4KB macOS hidden metadata file (._*), not the real media file. Please select the actual file without "._".`,
    );
  }

  const onProgress = options?.onProgress;

  // 1. Small/medium file direct upload
  if (file.size <= MULTIPART_THRESHOLD_BYTES) {
    const formData = new FormData();
    formData.append('file', file);
    appendMetaFields(formData, options);

    const res = await api.post('core/upload/', formData, {
      timeout: 0,
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(Math.min(98, pct));
        }
      },
    });
    onProgress?.(100);
    return res.data;
  }

  // 2. Large / Multi-GB Parallel Chunked Multipart Upload (No size cap)
  const baseChunk =
    sessionDirectCorsSupported === false ? RELAY_CHUNK_SIZE_BYTES : DIRECT_CHUNK_SIZE_BYTES;
  const chunkSize = Math.max(baseChunk, Math.ceil(file.size / MAX_R2_PARTS));
  const totalParts = Math.ceil(file.size / chunkSize);

  const initRes = await api.post('core/upload/multipart/init', {
    ...buildMetaPayload(file, options),
    total_parts: totalParts,
  });
  const {
    upload_id: uploadId,
    key,
    folder,
    storage,
    direct_cors_ready: directCorsReady,
    part_urls: initialPartUrls = {},
  } = initRes.data || {};

  if (!uploadId || !key) {
    throw new Error('Failed to initialize chunked cloud upload.');
  }

  const signedUrlCache: Record<number, string> = { ...initialPartUrls };
  const completedParts: Array<{ partNumber: number; etag: string }> = new Array(totalParts);
  const partBytesLoaded: number[] = new Array(totalParts).fill(0);

  // Attempt direct Browser -> R2 Edge upload whenever R2 is active (unless probed false this session)
  let useDirectPresigned =
    storage === 'r2' && (Boolean(directCorsReady) || sessionDirectCorsSupported !== false);

  const emitProgress = () => {
    if (!onProgress) return;
    const totalLoaded = partBytesLoaded.reduce((acc, v) => acc + v, 0);
    const pct = Math.round((totalLoaded * 100) / Math.max(1, file.size));
    onProgress(Math.min(98, Math.max(1, pct)));
  };

  const ensureBatchSignedUrls = async (partNumber: number): Promise<string | null> => {
    if (signedUrlCache[partNumber]) return signedUrlCache[partNumber];
    const startBatch = partNumber;
    const endBatch = Math.min(totalParts, startBatch + 59);
    const batchNums = Array.from({ length: endBatch - startBatch + 1 }, (_, i) => startBatch + i);
    const urlsRes = await api.post('core/upload/multipart/part-urls', {
      key,
      upload_id: uploadId,
      part_numbers: batchNums,
    });
    const newUrls = urlsRes.data?.part_urls || {};
    Object.assign(signedUrlCache, newUrls);
    return signedUrlCache[partNumber] || null;
  };

  const uploadSinglePart = async (partIdx: number): Promise<{ partNumber: number; etag: string }> => {
    const partNumber = partIdx + 1;
    const start = partIdx * chunkSize;
    const end = Math.min(file.size, start + chunkSize);
    const chunkBlob = file.slice(start, end);

    let lastErr: any;
    for (let attempt = 1; attempt <= MAX_PART_RETRIES; attempt++) {
      try {
        if (useDirectPresigned) {
          try {
            const signedUrl = await ensureBatchSignedUrls(partNumber);
            if (signedUrl) {
              const etag = await putBlobWithProgress(signedUrl, chunkBlob, (loaded) => {
                partBytesLoaded[partIdx] = Math.min(chunkBlob.size, loaded);
                emitProgress();
              });
              if (etag) {
                sessionDirectCorsSupported = true;
                partBytesLoaded[partIdx] = chunkBlob.size;
                emitProgress();
                return { partNumber, etag };
              }
            }
          } catch {
            // R2 CORS not enabled in Cloudflare Dashboard yet — permanently fall back to relay this session
            sessionDirectCorsSupported = false;
            useDirectPresigned = false;
            partBytesLoaded[partIdx] = 0;
          }
        }

        // Reliable backend parallel chunk relay
        const partForm = new FormData();
        partForm.append('chunk', chunkBlob, `${file.name}.part${partNumber}`);
        partForm.append('key', key);
        partForm.append('upload_id', uploadId);
        partForm.append('part_number', String(partNumber));

        const relayRes = await api.post('core/upload/multipart/part', partForm, {
          timeout: 0,
          onUploadProgress: (evt) => {
            if (evt.total) {
              partBytesLoaded[partIdx] = Math.min(chunkBlob.size, Math.round((evt.loaded / evt.total) * chunkBlob.size));
              emitProgress();
            }
          },
        });

        partBytesLoaded[partIdx] = chunkBlob.size;
        emitProgress();
        return {
          partNumber: Number(relayRes.data?.part_number || partNumber),
          etag: relayRes.data?.etag,
        };
      } catch (err) {
        lastErr = err;
        partBytesLoaded[partIdx] = 0;
        if (attempt < MAX_PART_RETRIES) {
          await new Promise((r) => setTimeout(r, attempt * 600));
        }
      }
    }

    throw lastErr || new Error(`Failed uploading part ${partNumber}`);
  };

  try {
    // Upload part 1 first when probing R2 CORS so remaining parts don't duplicate preflight errors
    let startIdx = 0;
    if (useDirectPresigned && sessionDirectCorsSupported === null && totalParts > 1) {
      completedParts[0] = await uploadSinglePart(0);
      startIdx = 1;
    }

    let nextPartIndex = startIdx;
    const workers = Array.from({ length: Math.min(CHUNK_CONCURRENCY, Math.max(0, totalParts - startIdx)) }, async () => {
      while (true) {
        const currentIdx = nextPartIndex++;
        if (currentIdx >= totalParts) break;
        completedParts[currentIdx] = await uploadSinglePart(currentIdx);
      }
    });

    await Promise.all(workers);

    const completeRes = await api.post('core/upload/multipart/complete', {
      key,
      upload_id: uploadId,
      folder,
      parts: completedParts,
    });
    onProgress?.(100);
    return completeRes.data;
  } catch (err) {
    await api.post('core/upload/multipart/abort', { key, upload_id: uploadId }).catch(() => {});
    throw err;
  }
}
