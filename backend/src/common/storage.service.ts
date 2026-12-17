import { Injectable, Logger } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  PutBucketCorsCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import axios from 'axios';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as crypto from 'crypto';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private s3Client: S3Client | null = null;
  private bucket: string;
  private corsConfigured = false;
  private corsCheckedAt = 0;

  constructor() {
    this.bucket = process.env.CF_R2_BUCKET || 'hadescore-apex-lms-storage';
    const endpoint = process.env.CF_R2_ENDPOINT_URL;
    const accessKeyId = process.env.CF_R2_ACCESS_KEY;
    const secretAccessKey = process.env.CF_R2_SECRET_KEY;

    if (endpoint && accessKeyId && secretAccessKey) {
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint,
        forcePathStyle: true,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
      this.logger.log(`Cloudflare R2 storage initialized for bucket: ${this.bucket}`);
    } else {
      this.logger.warn('Cloudflare R2 credentials not fully set; using local/simulated storage.');
    }
  }

  /**
   * Check whether Cloudflare R2 is configured and active
   */
  isR2Configured(): boolean {
    return this.s3Client !== null;
  }

  /**
   * Robust key extractor from any Cloudflare R2 URL, proxy path, or raw key
   */
  extractR2Key(keyOrUrl: string): string {
    if (!keyOrUrl || typeof keyOrUrl !== 'string') return '';
    let key = keyOrUrl.trim().split('?')[0]; // strip query parameters
    const publicBase = process.env.CF_R2_PUBLIC_URL ? process.env.CF_R2_PUBLIC_URL.replace(/\/+$/, '') : '';
    if (publicBase && key.startsWith(publicBase)) {
      key = key.slice(publicBase.length);
    } else if (key.includes('.r2.dev/')) {
      key = key.split('.r2.dev/')[1];
    } else if (key.includes('.r2.cloudflarestorage.com/')) {
      const parts = key.split('.r2.cloudflarestorage.com/')[1].split('/');
      parts.shift(); // remove bucket segment
      key = parts.join('/');
    } else if (key.includes(`${this.bucket}/`)) {
      key = key.split(`${this.bucket}/`)[1];
    }

    // Strip leading /media/ or /
    key = key.replace(/^\/?media\//, '');
    key = key.replace(/^\/+/, '');
    try {
      key = decodeURIComponent(key);
    } catch {}
    return key.trim();
  }

  getPublicBaseUrl(): string {
    if (process.env.CF_R2_PUBLIC_URL) {
      return process.env.CF_R2_PUBLIC_URL.replace(/\/+$/, '');
    }
    return `${process.env.CF_R2_ENDPOINT_URL}/${this.bucket}`;
  }

  /**
   * Stream a disk temp file or Buffer directly to Cloudflare R2 (zero extra local disk copy
   * when R2 is active) or move/save locally if R2 is not configured.
   */
  async uploadFileSource(
    key: string,
    source: { path?: string; buffer?: Buffer },
    contentType: string = 'application/octet-stream',
  ): Promise<string> {
    if (this.s3Client) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { Upload } = require('@aws-sdk/lib-storage');
      const body = source.path
        ? fs.createReadStream(source.path)
        : source.buffer;

      const parallelUpload = new Upload({
        client: this.s3Client,
        params: {
          Bucket: this.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        },
        queueSize: 4, // Bounded concurrent parts to keep server RAM low on large uploads
        partSize: 10 * 1024 * 1024, // 10MB part size supports up to ~100GB per object within 10k parts
        leavePartsOnError: false,
      });

      await parallelUpload.done();
      return `${this.getPublicBaseUrl()}/${key}`;
    }

    // Local disk fallback only when Cloudflare R2 is not configured
    const localPath = path.join(process.cwd(), 'uploads', key);
    const dir = path.dirname(localPath);
    if (!fs.existsSync(dir)) {
      await fs.promises.mkdir(dir, { recursive: true });
    }
    if (source.path) {
      try {
        await fs.promises.rename(source.path, localPath);
      } catch {
        await fs.promises.copyFile(source.path, localPath);
      }
    } else if (source.buffer) {
      await fs.promises.writeFile(localPath, source.buffer);
    }
    return `/media/${key}`;
  }

  async uploadBuffer(
    key: string,
    buffer: Buffer,
    contentType: string = 'application/octet-stream',
  ): Promise<string> {
    if (this.s3Client) {
      return this.uploadFileSource(key, { buffer }, contentType);
    }

    // Local disk fallback when R2 is not configured
    try {
      const localPath = path.join(process.cwd(), 'uploads', key);
      const dir = path.dirname(localPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(localPath, buffer);
    } catch (diskErr: any) {
      this.logger.warn(`Could not save local disk backup: ${diskErr.message}`);
    }
    return `/media/${key}`;
  }

  /**
   * Ensure R2 bucket CORS allows direct browser PUTs and exposes ETag for multipart uploads.
   * Non-fatal if the R2 API token lacks bucket-level PutBucketCors permissions.
   */
  async ensureBucketCors(): Promise<boolean> {
    if (!this.s3Client) return false;
    if (this.corsConfigured) return true;
    // Re-check every 60 seconds if not yet configured so dashboard CORS updates apply without restart
    if (Date.now() - this.corsCheckedAt < 60000) return this.corsConfigured;

    this.corsCheckedAt = Date.now();
    try {
      await this.s3Client.send(
        new PutBucketCorsCommand({
          Bucket: this.bucket,
          CORSConfiguration: {
            CORSRules: [
              {
                AllowedOrigins: ['*'],
                AllowedMethods: ['GET', 'PUT', 'POST', 'HEAD', 'DELETE'],
                AllowedHeaders: ['*'],
                ExposeHeaders: ['ETag', 'Content-Length', 'Content-Range', 'Accept-Ranges'],
                MaxAgeSeconds: 86400,
              },
            ],
          },
        }),
      );
      this.corsConfigured = true;
      this.logger.log(`Cloudflare R2 CORS verified for direct browser uploads on bucket: ${this.bucket}`);
      return true;
    } catch {
      // Fallback: probe R2 CORS server-side via OPTIONS so browser never logs red CORS errors
      try {
        const endpoint = (process.env.CF_R2_ENDPOINT_URL || '').replace(/\/+$/, '');
        if (endpoint) {
          const probeRes = await axios.options(`${endpoint}/${this.bucket}/cors-probe`, {
            headers: {
              Origin: 'https://lms.hadescoretech.com',
              'Access-Control-Request-Method': 'PUT',
            },
            timeout: 3000,
            validateStatus: () => true,
          });
          if (probeRes.headers['access-control-allow-origin']) {
            this.corsConfigured = true;
            this.logger.log(`Cloudflare R2 dashboard CORS detected on bucket: ${this.bucket}`);
            return true;
          }
        }
      } catch {
        // Ignore probe errors
      }
    }
    return false;
  }

  private getLocalMultipartDir(uploadId: string): string {
    const safeId = uploadId.replace(/[^a-zA-Z0-9_-]/g, '');
    return path.join(os.tmpdir(), 'hadescore-lms-multipart', safeId);
  }

  /**
   * Initialize an unlimited-size chunked multipart upload (Cloudflare R2 or local temp fallback).
   */
  async initMultipartUpload(
    key: string,
    contentType: string = 'application/octet-stream',
    initialPartsCount: number = 0,
  ): Promise<{
    uploadId: string;
    key: string;
    storage: 'r2' | 'local';
    directCorsReady: boolean;
    partUrls: Record<number, string>;
  }> {
    if (this.s3Client) {
      const [created, directCorsReady] = await Promise.all([
        this.s3Client.send(
          new CreateMultipartUploadCommand({
            Bucket: this.bucket,
            Key: key,
            ContentType: contentType,
          }),
        ),
        this.ensureBucketCors(),
      ]);

      const uploadId = created.UploadId || '';
      const count = Math.min(Math.max(0, Number(initialPartsCount) || 0), 60);
      const partUrls =
        uploadId && count > 0
          ? await this.getPresignedPartUploadUrls(
              key,
              uploadId,
              Array.from({ length: count }, (_, i) => i + 1),
            )
          : {};

      return {
        uploadId,
        key,
        storage: 'r2',
        directCorsReady,
        partUrls,
      };
    }

    const uploadId = crypto.randomBytes(16).toString('hex');
    const dir = this.getLocalMultipartDir(uploadId);
    await fs.promises.mkdir(dir, { recursive: true });
    return {
      uploadId,
      key,
      storage: 'local',
      directCorsReady: false,
      partUrls: {},
    };
  }

  async getPresignedPartUploadUrl(key: string, uploadId: string, partNumber: number): Promise<string | null> {
    if (!this.s3Client) return null;
    const command = new UploadPartCommand({
      Bucket: this.bucket,
      Key: key,
      UploadId: uploadId,
      PartNumber: partNumber,
    });
    return getSignedUrl(this.s3Client, command, { expiresIn: 3600 });
  }

  async getPresignedPartUploadUrls(
    key: string,
    uploadId: string,
    partNumbers: number[],
  ): Promise<Record<number, string>> {
    if (!this.s3Client || !uploadId || !Array.isArray(partNumbers) || partNumbers.length === 0) {
      return {};
    }
    const capped = partNumbers.slice(0, 100);
    const entries = await Promise.all(
      capped.map(async (partNum) => {
        const url = await this.getPresignedPartUploadUrl(key, uploadId, Number(partNum));
        return [Number(partNum), url || ''] as const;
      }),
    );
    const result: Record<number, string> = {};
    for (const [partNum, url] of entries) {
      if (url) result[partNum] = url;
    }
    return result;
  }

  async uploadMultipartPart(
    key: string,
    uploadId: string,
    partNumber: number,
    body: Buffer,
  ): Promise<{ partNumber: number; etag: string }> {
    if (this.s3Client) {
      const res = await this.s3Client.send(
        new UploadPartCommand({
          Bucket: this.bucket,
          Key: key,
          UploadId: uploadId,
          PartNumber: partNumber,
          Body: body,
        }),
      );
      return {
        partNumber,
        etag: res.ETag || '',
      };
    }

    const dir = this.getLocalMultipartDir(uploadId);
    if (!fs.existsSync(dir)) {
      await fs.promises.mkdir(dir, { recursive: true });
    }
    const partPath = path.join(dir, `part_${String(partNumber).padStart(6, '0')}`);
    await fs.promises.writeFile(partPath, body);
    return {
      partNumber,
      etag: `"local-${partNumber}"`,
    };
  }

  async completeMultipartUpload(
    key: string,
    uploadId: string,
    parts: Array<{ partNumber: number; etag: string }>,
  ): Promise<string> {
    const sorted = [...parts].sort((a, b) => a.partNumber - b.partNumber);

    if (this.s3Client) {
      await this.s3Client.send(
        new CompleteMultipartUploadCommand({
          Bucket: this.bucket,
          Key: key,
          UploadId: uploadId,
          MultipartUpload: {
            Parts: sorted.map((p) => ({
              PartNumber: p.partNumber,
              ETag: p.etag,
            })),
          },
        }),
      );
      return `${this.getPublicBaseUrl()}/${key}`;
    }

    const dir = this.getLocalMultipartDir(uploadId);
    const localPath = path.join(process.cwd(), 'uploads', key);
    const targetDir = path.dirname(localPath);
    if (!fs.existsSync(targetDir)) {
      await fs.promises.mkdir(targetDir, { recursive: true });
    }

    const writeStream = fs.createWriteStream(localPath);
    try {
      for (const part of sorted) {
        const partPath = path.join(dir, `part_${String(part.partNumber).padStart(6, '0')}`);
        await new Promise<void>((resolve, reject) => {
          const readStream = fs.createReadStream(partPath);
          readStream.on('error', reject);
          readStream.on('end', resolve);
          readStream.pipe(writeStream, { end: false });
        });
      }
      await new Promise<void>((resolve, reject) => {
        writeStream.on('error', reject);
        writeStream.end(() => resolve());
      });
    } finally {
      await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
    }
    return `/media/${key}`;
  }

  async abortMultipartUpload(key: string, uploadId: string): Promise<void> {
    if (this.s3Client) {
      try {
        await this.s3Client.send(
          new AbortMultipartUploadCommand({
            Bucket: this.bucket,
            Key: key,
            UploadId: uploadId,
          }),
        );
      } catch (err: any) {
        this.logger.warn(`Failed to abort R2 multipart upload (${key}): ${err?.message}`);
      }
      return;
    }

    const dir = this.getLocalMultipartDir(uploadId);
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {});
  }

  /**
   * Check whether a URL points to our configured Cloudflare R2 bucket/domain.
   */
  isR2Url(urlOrKey?: string): boolean {
    if (!urlOrKey || typeof urlOrKey !== 'string') return false;
    const trimmed = urlOrKey.trim();
    const publicBase = process.env.CF_R2_PUBLIC_URL ? process.env.CF_R2_PUBLIC_URL.replace(/\/+$/, '') : '';
    return Boolean(
      (publicBase && trimmed.startsWith(publicBase)) ||
      trimmed.includes('.r2.dev/') ||
      trimmed.includes('.r2.cloudflarestorage.com/')
    );
  }

  /**
   * Generate a short-lived presigned GET URL with Content-Disposition attachment
   * so browsers download directly from Cloudflare R2 (0 bytes via Render proxy).
   */
  async getSignedDownloadUrl(
    keyOrUrl: string,
    fileName?: string,
    expiresInSeconds: number = 900,
  ): Promise<string | null> {
    if (!this.s3Client || !this.isR2Url(keyOrUrl)) return null;
    const key = this.extractR2Key(keyOrUrl);
    if (!key) return null;

    const safeName = (fileName || key.split('/').pop() || 'download_file').replace(/["\r\n\\/]/g, '_').trim();
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
    });
    return getSignedUrl(this.s3Client, command, { expiresIn: expiresInSeconds });
  }

  /**
   * Delete an object directly from Cloudflare R2 bucket
   */
  async deleteObject(keyOrUrl: string): Promise<boolean> {
    if (!this.s3Client || !keyOrUrl) return false;
    try {
      const key = this.extractR2Key(keyOrUrl);
      if (!key) return false;

      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      this.logger.log(`Deleted object from Cloudflare R2: ${key}`);

      // If key doesn't start with 'uploads/' or 'courses/' or 'live_recordings/' or 'assignments/', try 'uploads/' prefix as fallback
      if (
        !key.startsWith('uploads/') &&
        !key.startsWith('courses/') &&
        !key.startsWith('live_recordings/') &&
        !key.startsWith('assignments/')
      ) {
        try {
          await this.s3Client.send(
            new DeleteObjectCommand({
              Bucket: this.bucket,
              Key: `uploads/${key}`,
            }),
          );
        } catch {}
      }
      return true;
    } catch (err: any) {
      this.logger.warn(`Failed to delete object from R2: ${err.message}`);
      return false;
    }
  }

  /**
   * Delete video from Cloudflare Stream API if video ID or Stream URL is provided
   */
  async deleteStreamVideo(streamIdOrUrl: string): Promise<boolean> {
    if (!streamIdOrUrl || typeof streamIdOrUrl !== 'string') return false;
    const accountId = process.env.CF_STREAM_ACCOUNT_ID;
    const apiToken = process.env.CF_STREAM_API_TOKEN;
    if (!accountId || !apiToken) return false;

    const match = streamIdOrUrl.match(/([a-f0-9]{32})/i);
    const videoId = match ? match[1] : streamIdOrUrl.trim();
    if (!videoId) return false;

    try {
      await axios.delete(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/stream/${videoId}`,
        {
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 8000,
        },
      );
      this.logger.log(`Deleted Cloudflare Stream video: ${videoId}`);
      return true;
    } catch (err: any) {
      this.logger.warn(`Cloudflare Stream deletion notice (${videoId}): ${err.response?.data?.errors?.[0]?.message || err.message}`);
      return false;
    }
  }

  /**
   * Universal dynamic media deletion:
   * 1. Deletes from Cloudflare Stream (if Stream video / UID)
   * 2. Deletes from Cloudflare R2 bucket
   * 3. Deletes any local cached copies on disk
   */
  async deleteMedia(keyOrUrl?: string): Promise<boolean> {
    if (!keyOrUrl || typeof keyOrUrl !== 'string' || keyOrUrl.trim() === '') return false;
    const trimmed = keyOrUrl.trim();

    // 1. Cloudflare Stream check
    if (
      trimmed.includes('cloudflarestream.com') ||
      trimmed.includes('videodelivery.net') ||
      /^[a-f0-9]{32}$/i.test(trimmed)
    ) {
      await this.deleteStreamVideo(trimmed);
    }

    // 2. Cloudflare R2 deletion
    await this.deleteObject(trimmed);

    // 3. Local disk cache purge if present
    try {
      const cleanPath = trimmed.split('?')[0];
      const filename = path.basename(cleanPath);
      if (filename && filename.length > 3 && !filename.includes('/') && !filename.includes('\\')) {
        const pathsToCheck = [
          path.resolve(__dirname, '../../../frontend/public/uploads', filename),
          path.resolve(__dirname, '../../uploads', filename),
          path.resolve(process.cwd(), 'uploads', filename),
          path.resolve(process.cwd(), 'uploads/certificates', filename),
          path.resolve(process.cwd(), 'uploads/certificates/issued', filename),
          path.resolve(process.cwd(), '../frontend/public/uploads', filename),
        ];
        for (const p of pathsToCheck) {
          if (fs.existsSync(p)) {
            try {
              fs.unlinkSync(p);
            } catch {}
          }
        }
      }
    } catch {}

    return true;
  }

  /**
   * Batch delete multiple media URLs/keys concurrently
   */
  async deleteMultipleMedia(urls: (string | undefined | null)[]): Promise<void> {
    const validUrls = Array.from(
      new Set(urls.filter((u): u is string => typeof u === 'string' && u.trim().length > 0))
    );
    if (validUrls.length === 0) return;

    await Promise.allSettled(validUrls.map((u) => this.deleteMedia(u)));
    this.logger.log(`Batch media deletion completed for ${validUrls.length} asset(s).`);
  }

  async getPresignedUploadUrl(key: string, contentType: string): Promise<string> {
    if (!this.s3Client) {
      return `/api/core/upload/?key=${encodeURIComponent(key)}`;
    }
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });
    return getSignedUrl(this.s3Client, command, { expiresIn: 3600 });
  }

  async getPresignedDownloadUrl(key: string): Promise<string> {
    if (!this.s3Client) {
      return `/media/${key}`;
    }
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    return getSignedUrl(this.s3Client, command, { expiresIn: 3600 });
  }
}
