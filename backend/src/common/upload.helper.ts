import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const multer = require('multer');

/**
 * Resolve and ensure temporary directory for streaming multipart uploads
 * without holding multi-gigabyte files in Node.js heap/RAM.
 */
export function getUploadTempDir(): string {
  const dir = path.join(os.tmpdir(), 'hadescore-lms-uploads');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

/**
 * Multer diskStorage configuration with unlimited fileSize.
 * Prevents server out-of-memory crashes for multi-GB video/archive uploads.
 */
export function createDiskMulterOptions() {
  return {
    storage: multer.diskStorage({
      destination: (_req: any, _file: any, cb: (err: Error | null, dest: string) => void) => {
        cb(null, getUploadTempDir());
      },
      filename: (_req: any, file: any, cb: (err: Error | null, filename: string) => void) => {
        const ext = path.extname(file?.originalname || '') || '.bin';
        const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
        cb(null, unique);
      },
    }),
    limits: {
      fileSize: Number.MAX_SAFE_INTEGER,
      fieldSize: 50 * 1024 * 1024,
    },
  };
}

/**
 * Multer memoryStorage configuration with unlimited fileSize
 * for small chunk relays or in-memory parsers (e.g., PPT/PDF text extraction).
 */
export function createMemoryMulterOptions() {
  return {
    storage: multer.memoryStorage(),
    limits: {
      fileSize: Number.MAX_SAFE_INTEGER,
      fieldSize: 50 * 1024 * 1024,
    },
  };
}

/**
 * Resolve accurate Content-Type from filename extension when browser/OS omits MIME
 * or sends generic octet-stream / quicktime types that block inline HTML5 playback.
 */
export function resolveMediaContentType(filename?: string, providedMime?: string): string {
  const cleanPath = (filename || '').split('?')[0].toLowerCase();
  const ext = path.extname(cleanPath);

  const EXT_MIME_MAP: Record<string, string> = {
    '.mp4': 'video/mp4',
    '.m4v': 'video/mp4',
    '.mov': 'video/mp4', // Enables inline H.264 .mov playback across Chrome, Edge & Safari
    '.webm': 'video/webm',
    '.mkv': 'video/webm',
    '.ogv': 'video/ogg',
    '.avi': 'video/x-msvideo',
    '.wmv': 'video/x-ms-wmv',
    '.flv': 'video/x-flv',
    '.3gp': 'video/3gpp',
    '.ts': 'video/mp2t',
    '.mpeg': 'video/mpeg',
    '.mpg': 'video/mpeg',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
    '.ogg': 'audio/ogg',
    '.oga': 'audio/ogg',
    '.opus': 'audio/opus',
    '.flac': 'audio/flac',
    '.pdf': 'application/pdf',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.zip': 'application/zip',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.gif': 'image/gif',
  };

  const raw = (providedMime || '').trim().toLowerCase();
  const mapped = EXT_MIME_MAP[ext];
  if (
    mapped &&
    (!raw ||
      raw === 'application/octet-stream' ||
      raw === 'binary/octet-stream' ||
      raw === 'video/quicktime' ||
      raw === 'video/x-matroska')
  ) {
    return mapped;
  }

  return raw || mapped || 'application/octet-stream';
}

/**
 * Safely delete a temporary Multer disk file after cloud upload completes.
 */
export async function cleanupTempFile(file?: { path?: string } | null): Promise<void> {
  if (!file?.path) return;
  try {
    if (fs.existsSync(file.path)) {
      await fs.promises.unlink(file.path);
    }
  } catch {
    // Non-fatal cleanup failure
  }
}
