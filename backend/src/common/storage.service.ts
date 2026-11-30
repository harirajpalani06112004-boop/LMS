import { Injectable, Logger } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private s3Client: S3Client | null = null;
  private bucket: string;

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

  async uploadBuffer(
    key: string,
    buffer: Buffer,
    contentType: string = 'application/octet-stream',
  ): Promise<string> {
    // 1. Save local copy to server disk (uploads/ folder) for instant local access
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

    // 2. Upload to Cloudflare R2 Cloud Storage
    if (this.s3Client) {
      const { Upload } = require('@aws-sdk/lib-storage');
      const parallelUpload = new Upload({
        client: this.s3Client,
        params: {
          Bucket: this.bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
        },
        queueSize: 6, // 6 concurrent part uploads for maximum throughput
        partSize: 5 * 1024 * 1024, // 5MB part size for optimal speed
        leavePartsOnError: false,
      });

      await parallelUpload.done();

      const publicBase = process.env.CF_R2_PUBLIC_URL
        ? process.env.CF_R2_PUBLIC_URL.replace(/\/+$/, '')
        : `${process.env.CF_R2_ENDPOINT_URL}/${this.bucket}`;
      return `${publicBase}/${key}`;
    }
    // Fallback: return a synthetic URL
    return `/media/${key}`;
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
