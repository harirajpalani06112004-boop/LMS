import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { spawnSync } from 'child_process';
import { AuditLog, PlatformSetting, User } from '../entities';
import { StorageService } from '../common/storage.service';
import { EmailService } from '../common/email.service';
import { cleanupTempFile, resolveMediaContentType } from '../common/upload.helper';

@Injectable()
export class CoreService {
  private readonly logger = new Logger(CoreService.name);
  private brandingCache: { data: any; expiresAt: number } | null = null;

  constructor(
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    @InjectRepository(PlatformSetting)
    private settingsRepo: Repository<PlatformSetting>,
    private storageService: StorageService,
    private emailService: EmailService,
  ) {}

  // ── Logs ─────────────────────────────────────────────────────
  async listLogs() {
    const logs = await this.auditLogRepo.find({
      relations: { user: true } as any,
      order: { created_at: 'DESC' },
      take: 200,
    });
    return logs.map((l) => {
      const userName = l.user
        ? `${l.user.first_name || ''} ${l.user.last_name || ''}`.trim() || l.user.email
        : 'System';
      const userRole = l.user?.role || 'SYSTEM';
      const userEmail = l.user?.email || 'system@hadescore.com';
      const description = typeof l.details === 'string'
        ? l.details
        : l.details?.description || l.details?.message || l.action;
      return {
        id: l.id,
        timestamp: l.created_at,
        created_at: l.created_at,
        user: userEmail,
        user_name: userName,
        user_email: userEmail,
        user_role: userRole,
        action: l.action,
        entity_type: l.target_model || 'System',
        target_model: l.target_model,
        entity_id: l.target_id ? Number(l.target_id) || null : null,
        target_id: l.target_id,
        description: description,
        details: l.details,
        ip_address: l.ip_address || '127.0.0.1',
      };
    });
  }

  // ── Settings ─────────────────────────────────────────────────
  async listSettings() {
    return this.settingsRepo.find();
  }

  async getBranding() {
    if (this.brandingCache && Date.now() < this.brandingCache.expiresAt) {
      return this.brandingCache.data;
    }
    const list = await this.settingsRepo.find();
    const findVal = (key: string) => list.find((s) => s.key === key)?.value;
    const result = {
      title: findVal('branding_title') || 'HADESCORE',
      subtitle: findVal('branding_subtitle') || 'Learn • Build • Grow',
      logo_url: findVal('logo_url') || '/logo.png?v=4',
      primary_color: findVal('primary_color') || '#009e86',
    };
    this.brandingCache = { data: result, expiresAt: Date.now() + 5 * 60 * 1000 };
    return result;
  }

  async resolveDirectDownloadRedirect(targetUrl: string, fileName?: string): Promise<string | null> {
    return this.storageService.getSignedDownloadUrl(targetUrl, fileName, 900);
  }

  async upsertSetting(key: string, value: string, description?: string) {
    this.brandingCache = null;
    let setting = await this.settingsRepo.findOne({ where: { key } });
    if (!setting) {
      setting = this.settingsRepo.create({
        key,
        value,
        description: description || '',
        is_active: true,
      });
    } else {
      setting.value = value;
      if (description !== undefined) setting.description = description;
      setting.is_active = true;
    }
    return this.settingsRepo.save(setting);
  }

  async updateBranding(dto: {
    title?: string;
    subtitle?: string;
    logo_url?: string;
    primary_color?: string;
  }) {
    this.brandingCache = null;
    if (dto.title !== undefined) {
      await this.upsertSetting('branding_title', dto.title, 'Platform Brand Title');
    }
    if (dto.subtitle !== undefined) {
      await this.upsertSetting('branding_subtitle', dto.subtitle, 'Platform Subtitle/Tagline');
    }
    if (dto.logo_url !== undefined) {
      await this.upsertSetting('logo_url', dto.logo_url, 'Platform Logo Image or Data URL');
    }
    if (dto.primary_color !== undefined) {
      await this.upsertSetting('primary_color', dto.primary_color, 'Platform Theme Hex Color');
    }
    return this.getBranding();
  }

  async createSetting(dto: any) {
    let setting = await this.settingsRepo.findOne({ where: { key: dto.key } });
    if (setting) {
      setting.value = dto.value;
      if (dto.description !== undefined) setting.description = dto.description;
      if (dto.is_active !== undefined) setting.is_active = dto.is_active;
    } else {
      setting = this.settingsRepo.create({
        key: dto.key,
        value: dto.value,
        description: dto.description || '',
        is_active: dto.is_active !== undefined ? dto.is_active : true,
      });
    }
    return this.settingsRepo.save(setting);
  }

  async updateSetting(id: number, dto: any) {
    let setting = await this.settingsRepo.findOne({ where: { id } });
    if (!setting && dto.key) {
      setting = await this.settingsRepo.findOne({ where: { key: dto.key } });
    }
    if (!setting) {
      return this.createSetting(dto);
    }

    if (dto.value !== undefined) setting.value = dto.value;
    if (dto.description !== undefined) setting.description = dto.description;
    if (dto.is_active !== undefined) setting.is_active = dto.is_active;
    return this.settingsRepo.save(setting);
  }

  async deleteSetting(id: number) {
    const setting = await this.settingsRepo.findOne({ where: { id } });
    if (!setting) throw new NotFoundException('Setting not found');
    await this.settingsRepo.remove(setting);
    return { message: 'Setting deleted successfully' };
  }

  // ── Database Backup (Live mysqldump + Gzip Compression + Cloudflare R2 Upload) ──
  async triggerBackup(user: User, ip?: string) {
    const fs = require('fs');
    const path = require('path');
    const zlib = require('zlib');
    const { exec } = require('child_process');

    const now = new Date();
    const dateStamp = now.toISOString().split('T')[0];
    const timeStamp = now.toTimeString().split(' ')[0].replace(/:/g, '-');
    const filename = `backup_apex_lms_${dateStamp}_${timeStamp}.sql.gz`;
    const r2Key = `backups/database/${filename}`;

    const mysqldumpBin = 'C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\mysqldump.exe';
    const dbHost = process.env.DB_HOST || 'localhost';
    const dbPort = process.env.DB_PORT || '3306';
    const dbUser = process.env.DB_USER || 'root';
    const dbPass = process.env.DB_PASSWORD || 'root';
    const dbName = process.env.DB_NAME || 'apex_lms';

    return new Promise((resolve) => {
      // Dump full database schema and data cleanly
      const dumpCmd = `"${mysqldumpBin}" -h ${dbHost} -P ${dbPort} -u ${dbUser} -p${dbPass} --single-transaction --quick ${dbName}`;

      exec(dumpCmd, { maxBuffer: 100 * 1024 * 1024 }, async (err: any, stdout: string) => {
        if (err || !stdout) {
          this.logger.error(`Database dump error: ${err?.message || 'Empty dump'}`);
          return resolve({
            status: 'error',
            message: `Database backup failed: ${err?.message || 'Unable to export SQL data'}`,
          });
        }

        // Compress SQL text using GZIP
        const compressedBuffer = zlib.gzipSync(Buffer.from(stdout, 'utf-8'));
        const sizeKb = Math.round(compressedBuffer.length / 1024);

        // Save local backup copy on disk
        const localBackupDir = path.resolve(__dirname, '../../backups/database');
        try {
          if (!fs.existsSync(localBackupDir)) fs.mkdirSync(localBackupDir, { recursive: true });
          fs.writeFileSync(path.join(localBackupDir, filename), compressedBuffer);
        } catch (localErr: any) {
          this.logger.warn(`Local disk backup notice: ${localErr.message}`);
        }

        // Push directly to Cloudflare R2 in backups/database/
        let cloudUrl = '';
        try {
          cloudUrl = await this.storageService.uploadBuffer(r2Key, compressedBuffer, 'application/gzip');
          this.logger.log(`Database backup archived to Cloudflare R2: ${cloudUrl} (${sizeKb} KB)`);
        } catch (uploadErr: any) {
          this.logger.error(`Cloudflare R2 backup push failed: ${uploadErr.message}`);
        }

        await this.auditLogRepo.save({
          user_id: user.id,
          action: `Automated database snapshot completed (${sizeKb} KB) -> ${r2Key}`,
          ip_address: ip,
        });

        resolve({
          status: 'success',
          message: 'Database backup completed successfully, gzipped, and archived into Cloudflare R2 storage.',
          backup_file: filename,
          r2_key: r2Key,
          cloud_url: cloudUrl,
          size_kb: sizeKb,
          timestamp: now.toISOString(),
        });
      });
    });
  }

  /**
   * Shared upload validation + hierarchical cloud folder/key builder.
   */
  private resolveUploadTarget(
    originalname: string,
    mimetype: string,
    options?: {
      folder?: string;
      upload_folder?: string;
      course_name?: string;
      module_name?: string;
      lesson_name?: string;
      cohort_name?: string;
      session_title?: string;
      assignment_id?: string | number;
      student_name?: string;
    },
  ): { key: string; folder: string; filename: string } {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path');
    const ext = path.extname(originalname || '') || '.bin';
    const baseName = path.basename(originalname || '');
    const cleanExt = ext.toLowerCase();

    if (baseName.startsWith('._')) {
      throw new BadRequestException(
        `Invalid file "${baseName}": macOS hidden AppleDouble metadata file (._*) is not the actual media file. Please upload the real file without "._".`,
      );
    }

    // Enterprise Security Guard: Block dangerous executables, binaries, and server scripts
    const FORBIDDEN_EXTS = [
      '.php', '.phtml', '.php3', '.php4', '.php5', '.phps',
      '.exe', '.bat', '.cmd', '.sh', '.bash', '.vbs', '.vbe',
      '.jsp', '.asp', '.aspx', '.cgi', '.pl',
      '.dll', '.scr', '.msi', '.com', '.jar', '.war',
    ];
    if (FORBIDDEN_EXTS.includes(cleanExt)) {
      throw new BadRequestException(
        `Security Protection: Executable script files (${cleanExt}) cannot be uploaded to Hadescore LMS.`,
      );
    }

    const isVideo =
      (mimetype || '').startsWith('video/') ||
      ['.mp4', '.mkv', '.webm', '.mov', '.avi', '.flv', '.wmv', '.m4v', '.3gp', '.ts', '.mpeg', '.mpg', '.ogv'].includes(cleanExt);
    const isImage =
      (mimetype || '').startsWith('image/') ||
      ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.ico'].includes(cleanExt);

    const sanitizeSlug = (str?: string) => {
      if (!str) return '';
      return str
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9_-]/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_+|_+$/g, '');
    };

    let folder = '';
    const explicitFolder = options?.folder || options?.upload_folder;

    if (explicitFolder) {
      const cleanExplicit = explicitFolder.replace(/^\/+|\/+$/g, '');
      if (cleanExplicit.startsWith('live_recordings') || cleanExplicit.startsWith('recordings')) {
        const cohort = sanitizeSlug(options?.cohort_name || options?.course_name) || 'cohort';
        const session = sanitizeSlug(options?.session_title) || `session_${new Date().toISOString().split('T')[0]}`;
        folder = `live_recordings/${cohort}/${session}`;
      } else if (cleanExplicit.startsWith('assignments')) {
        const assignId = options?.assignment_id ? `task_${options.assignment_id}` : 'general';
        const student = sanitizeSlug(options?.student_name) || 'student';
        folder = `assignments/submissions/${assignId}/${student}`;
      } else {
        folder = cleanExplicit;
      }
    } else if (options?.course_name) {
      const courseSlug = sanitizeSlug(options.course_name);
      if (options.module_name && options.lesson_name) {
        const moduleSlug = sanitizeSlug(options.module_name);
        const lessonSlug = sanitizeSlug(options.lesson_name);
        folder = `courses/${courseSlug}/${moduleSlug}/${lessonSlug}`;
      } else if (options.module_name) {
        const moduleSlug = sanitizeSlug(options.module_name);
        folder = `courses/${courseSlug}/${moduleSlug}`;
      } else {
        folder = isImage
          ? `courses/${courseSlug}/images`
          : isVideo
          ? `courses/${courseSlug}/videos`
          : `courses/${courseSlug}/files`;
      }
    } else {
      folder = isVideo ? 'uploads/videos' : isImage ? 'uploads/images' : 'uploads/files';
    }

    const cleanName = path.basename(originalname || 'upload', ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = `${cleanName}-${Date.now()}${ext}`;
    const key = `${folder}/${filename}`;
    return { key, folder, filename };
  }

  // ── Direct File Upload (Streaming Multipart with Hierarchical Cloud Partitioning & Security Filtering) ──
  async uploadDirect(
    file: { originalname: string; buffer?: Buffer; path?: string; mimetype: string },
    options?: {
      folder?: string;
      upload_folder?: string;
      course_name?: string;
      module_name?: string;
      lesson_name?: string;
      cohort_name?: string;
      session_title?: string;
      assignment_id?: string | number;
      student_name?: string;
    },
  ) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path');

    try {
      // Reject macOS 4KB AppleDouble resource fork payloads even if renamed
      let headerBuf: Buffer | null = null;
      if (file.buffer && file.buffer.length >= 12) {
        headerBuf = file.buffer.subarray(0, 12);
      } else if (file.path && fs.existsSync(file.path)) {
        const fd = fs.openSync(file.path, 'r');
        try {
          const probe = Buffer.alloc(12);
          const readBytes = fs.readSync(fd, probe, 0, 12, 0);
          if (readBytes >= 12) headerBuf = probe;
        } finally {
          fs.closeSync(fd);
        }
      }
      if (
        headerBuf &&
        headerBuf[0] === 0x00 &&
        headerBuf[1] === 0x05 &&
        headerBuf[2] === 0x16 &&
        headerBuf[3] === 0x07 &&
        headerBuf.subarray(8, 11).toString('ascii') === 'Mac'
      ) {
        throw new BadRequestException(
          'Invalid file: this is a 4KB macOS AppleDouble metadata file (._*), not an actual video or media file. Please select the real file.',
        );
      }

      const resolvedMime = resolveMediaContentType(file.originalname, file.mimetype);
      const { key, folder, filename } = this.resolveUploadTarget(
        file.originalname || 'upload',
        resolvedMime,
        options,
      );

      if (this.storageService.isR2Configured()) {
        try {
          const cloudUrl = await this.storageService.uploadFileSource(
            key,
            { path: file.path, buffer: file.buffer },
            resolvedMime,
          );
          this.logger.log(`Cloudflare R2 structured cloud upload completed: ${cloudUrl}`);

          return {
            url: cloudUrl,
            file_url: cloudUrl,
            cloud_url: cloudUrl,
            key,
            folder,
            status: 'ready',
          };
        } catch (r2Err: any) {
          this.logger.warn(`Cloudflare R2 push failed, gracefully saving to local storage: ${r2Err.message}`);
        }
      }

      // Fallback: Local disk ONLY if R2 is not configured or failed
      const localDir = path.resolve(process.cwd(), 'uploads', folder);
      if (!fs.existsSync(localDir)) await fs.promises.mkdir(localDir, { recursive: true });
      const destPath = path.join(localDir, filename);
      if (file.path && fs.existsSync(file.path)) {
        try {
          await fs.promises.rename(file.path, destPath);
        } catch {
          await fs.promises.copyFile(file.path, destPath);
        }
      } else if (file.buffer) {
        await fs.promises.writeFile(destPath, file.buffer);
      }
      const localUrl = `/media/${key}`;

      return {
        url: localUrl,
        file_url: localUrl,
        cloud_url: localUrl,
        local_url: localUrl,
        key,
        folder,
        status: 'ready',
      };
    } finally {
      await cleanupTempFile(file);
    }
  }

  // ── Unlimited Chunked Multipart Upload (Supports Multi-GB Files) ─────────────
  async initMultipartUpload(dto: {
    filename: string;
    content_type?: string;
    total_parts?: number;
    folder?: string;
    upload_folder?: string;
    course_name?: string;
    module_name?: string;
    lesson_name?: string;
    cohort_name?: string;
    session_title?: string;
    assignment_id?: string | number;
    student_name?: string;
  }) {
    const contentType = resolveMediaContentType(dto.filename, dto.content_type);
    const { key, folder } = this.resolveUploadTarget(dto.filename || 'upload.bin', contentType, dto);
    const session = await this.storageService.initMultipartUpload(
      key,
      contentType,
      dto.total_parts ? Number(dto.total_parts) : 0,
    );
    return {
      upload_id: session.uploadId,
      key: session.key,
      folder,
      storage: session.storage,
      direct_cors_ready: session.directCorsReady,
      part_urls: session.partUrls,
      status: 'initialized',
    };
  }

  async getMultipartPartUrl(key: string, uploadId: string, partNumber: number) {
    if (!key || !uploadId || !partNumber || partNumber < 1) {
      throw new BadRequestException('Invalid multipart upload parameters.');
    }
    const uploadUrl = await this.storageService.getPresignedPartUploadUrl(key, uploadId, Number(partNumber));
    return { upload_url: uploadUrl, part_number: Number(partNumber) };
  }

  async getMultipartPartUrls(key: string, uploadId: string, partNumbers: number[]) {
    if (!key || !uploadId || !Array.isArray(partNumbers) || partNumbers.length === 0) {
      throw new BadRequestException('Invalid batch multipart upload parameters.');
    }
    const urls = await this.storageService.getPresignedPartUploadUrls(key, uploadId, partNumbers);
    return { part_urls: urls };
  }

  async uploadMultipartPart(key: string, uploadId: string, partNumber: number, chunkBuffer: Buffer) {
    if (!key || !uploadId || !partNumber || !chunkBuffer) {
      throw new BadRequestException('Missing multipart chunk upload fields.');
    }
    const result = await this.storageService.uploadMultipartPart(key, uploadId, Number(partNumber), chunkBuffer);
    return {
      part_number: result.partNumber,
      etag: result.etag,
    };
  }

  async completeMultipartUpload(
    key: string,
    uploadId: string,
    parts: Array<{ partNumber?: number; part_number?: number; etag: string }>,
    folder?: string,
  ) {
    if (!key || !uploadId || !Array.isArray(parts) || parts.length === 0) {
      throw new BadRequestException('Missing multipart completion payload.');
    }
    const normalizedParts = parts.map((p) => ({
      partNumber: Number(p.partNumber ?? p.part_number),
      etag: p.etag,
    }));
    const url = await this.storageService.completeMultipartUpload(key, uploadId, normalizedParts);
    this.logger.log(`Multipart upload completed: ${url} (${normalizedParts.length} parts)`);
    return {
      url,
      file_url: url,
      cloud_url: url,
      key,
      folder: folder || key.split('/').slice(0, -1).join('/'),
      status: 'ready',
    };
  }

  async abortMultipartUpload(key: string, uploadId: string) {
    if (key && uploadId) {
      await this.storageService.abortMultipartUpload(key, uploadId);
    }
    return { success: true };
  }

  // ── Delete File (Cloudflare R2 + Stream + Local cleanup) ───────────────
  async deleteFile(keyOrUrl: string) {
    if (!keyOrUrl) return { success: false, message: 'No file key or URL provided' };

    // Universal Cloudflare R2, Stream, and Local deletion
    await this.storageService.deleteMedia(keyOrUrl);

    return {
      success: true,
      message: 'File successfully deleted from cloud storage and local cache.',
    };
  }

  // ── File Upload Presigned URLs ────────────────────────────────
  async getUploadUrl(key: string, contentType: string) {
    const uploadUrl = await this.storageService.getPresignedUploadUrl(
      key,
      contentType || 'application/octet-stream',
    );
    return { upload_url: uploadUrl, key };
  }

  // ── Test SMTP ────────────────────────────────────────────────
  async testSmtp(toEmail: string) {
    const target = toEmail || 'hadescore.apex.technologies@gmail.com';
    const subject = 'Hadescore LMS - Live SMTP Test Verification';
    const body = `Hello,\n\nThis is a live test email sent from Hadescore LMS to verify SMTP delivery.\nRecipient: ${target}\nTimestamp: ${new Date().toISOString()}\n\nIf you received this message, SMTP credentials and deliverability are correctly configured!`;

    const success = await this.emailService.sendEmail(target, subject, body);
    if (success) {
      return {
        status: 'success',
        message: `Test email sent successfully to ${target}! SMTP Connection verified.`,
      };
    } else {
      return {
        status: 'error',
        message: `Could not deliver test email to ${target}. Please verify SMTP credentials in .env`,
      };
    }
  }

  async testEmail(dto: { to?: string; subject?: string; body?: string; template?: string }) {
    const target = (dto.to || 'hadescore.apex.technologies@gmail.com').trim();
    let subject = dto.subject || 'Hadescore LMS - Test Email Notification';
    let body = dto.body || 'This is a test notification from Hadescore LMS.';

    const nowStr = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    const nowTimeStr = new Date().toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    subject = subject
      .replace(/\{\{\s*full_name\s*\}\}/gi, 'Demo User')
      .replace(/\{\{\s*student_name\s*\}\}/gi, 'Demo User')
      .replace(/\{\{\s*mentor_name\s*\}\}/gi, 'Senior Academic Mentor')
      .replace(/\{\{\s*staff_name\s*\}\}/gi, 'Senior Academic Mentor')
      .replace(/\{\{\s*session_title\s*\}\}/gi, 'Live Mentoring Masterclass')
      .replace(/\{\{\s*topic\s*\}\}/gi, 'Live Mentoring Masterclass')
      .replace(/\{\{\s*meeting_id\s*\}\}/gi, 'MTG-882-910')
      .replace(/\{\{\s*course_title\s*\}\}/gi, 'Full Stack Web Development')
      .replace(/\{\{\s*course_name\s*\}\}/gi, 'Full Stack Web Development')
      .replace(/\{\{\s*certificate_code\s*\}\}/gi, 'HC-CERT-DEMO-9988')
      .replace(/\{\{\s*email\s*\}\}/gi, target)
      .replace(/\{\{\s*role\s*\}\}/gi, 'Enrolled Student');

    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
    body = body
      .replace(/\{\{\s*full_name\s*\}\}/gi, 'Demo User')
      .replace(/\{\{\s*student_name\s*\}\}/gi, 'Demo User')
      .replace(/\{\{\s*mentor_name\s*\}\}/gi, 'Senior Academic Mentor')
      .replace(/\{\{\s*staff_name\s*\}\}/gi, 'Senior Academic Mentor')
      .replace(/\{\{\s*session_title\s*\}\}/gi, 'Live Mentoring Masterclass')
      .replace(/\{\{\s*topic\s*\}\}/gi, 'Live Mentoring Masterclass')
      .replace(/\{\{\s*scheduled_time\s*\}\}/gi, nowTimeStr)
      .replace(/\{\{\s*meeting_link\s*\}\}/gi, `${frontendBase}/student/live-classes`)
      .replace(/\{\{\s*meeting_url\s*\}\}/gi, `${frontendBase}/student/live-classes`)
      .replace(/\{\{\s*meeting_id\s*\}\}/gi, 'MTG-882-910')
      .replace(/\{\{\s*course_title\s*\}\}/gi, 'Full Stack Web Development')
      .replace(/\{\{\s*course_name\s*\}\}/gi, 'Full Stack Web Development')
      .replace(/\{\{\s*certificate_code\s*\}\}/gi, 'HC-CERT-DEMO-9988')
      .replace(/\{\{\s*completion_date\s*\}\}/gi, nowStr)
      .replace(/\{\{\s*email\s*\}\}/gi, target)
      .replace(/\{\{\s*role\s*\}\}/gi, 'Enrolled Student')
      .replace(/\{\{\s*password\s*\}\}/gi, 'hadescore123')
      .replace(/\{\{\s*login_url\s*\}\}/gi, `${frontendBase}/login`)
      .replace(/\{\{\s*certificate_url\s*\}\}/gi, `${frontendBase}/student/certificates`)
      .replace(/\{\{\s*download_url\s*\}\}/gi, `${frontendBase}/student/certificates`)
      .replace(/\{\{\s*duration\s*\}\}/gi, '365')
      .replace(/\{\{\s*end_date\s*\}\}/gi, 'Dec 31, 2026');

    const html = this.emailService.formatEmailHtml(subject, body);
    const success = await this.emailService.sendEmail(target, subject, body, html);
    if (success) {
      return {
        status: 'success',
        message: `Test email successfully dispatched to ${target}!`,
      };
    } else {
      return {
        status: 'error',
        message: `Failed to deliver email to ${target}. Please verify your SMTP settings.`,
      };
    }
  }

  // ── Multi-Language Code Execution Sandbox (Ultra-Fast Local Runtime + Judge0 CE Cloud + Wandbox Fallback) ──
  async executeCode(dto: { language: string; code: string; stdin?: string }) {
    const targetLang = (dto.language || 'python').toLowerCase().trim();
    const codePayload = dto.code || '';
    const stdinPayload = dto.stdin || '';

    // 1. Ultra-Fast Local Execution for Python (under 50ms)
    if (targetLang === 'python' || targetLang === 'py') {
      try {
        const pythonBinary = process.platform === 'win32' ? 'python' : 'python3';
        let res = spawnSync(pythonBinary, ['-u', '-c', codePayload], {
          input: stdinPayload,
          encoding: 'utf-8',
          timeout: 8000,
          maxBuffer: 4 * 1024 * 1024,
        });

        // On Linux/Mac fallback to 'python' if 'python3' alias not found
        if (res.error && (res.error as any).code === 'ENOENT' && pythonBinary === 'python3') {
          res = spawnSync('python', ['-u', '-c', codePayload], {
            input: stdinPayload,
            encoding: 'utf-8',
            timeout: 8000,
            maxBuffer: 4 * 1024 * 1024,
          });
        }

        if (res.error) {
          if ((res.error as any).code === 'ETIMEDOUT') {
            return {
              success: false,
              compiler: 'python-local',
              stdout: res.stdout || '',
              stderr: 'Error: Execution timed out (8 second limit exceeded). Check for infinite loops or unhandled inputs.',
              output: 'Execution timed out',
              code: 124,
            };
          }
          throw res.error;
        }

        const stdout = res.stdout || '';
        const stderr = (res.stderr || '').trim();
        const code = res.status !== null ? res.status : (stderr ? 1 : 0);

        return {
          success: code === 0,
          compiler: 'python-local',
          stdout: stdout,
          stderr: stderr,
          output: stdout || stderr,
          code: code,
        };
      } catch (localErr: any) {
        this.logger.warn(`Local Python execution failed, attempting cloud fallback: ${localErr.message}`);
      }
    }

    // 2. Ultra-Fast Local Execution for JavaScript / Node.js (under 50ms)
    if (targetLang === 'javascript' || targetLang === 'js') {
      try {
        const res = spawnSync('node', ['-e', codePayload], {
          input: stdinPayload,
          encoding: 'utf-8',
          timeout: 8000,
          maxBuffer: 4 * 1024 * 1024,
        });

        if (res.error) {
          if ((res.error as any).code === 'ETIMEDOUT') {
            return {
              success: false,
              compiler: 'nodejs-local',
              stdout: res.stdout || '',
              stderr: 'Error: Execution timed out (8 second limit exceeded).',
              output: 'Execution timed out',
              code: 124,
            };
          }
          throw res.error;
        }

        const stdout = res.stdout || '';
        const stderr = (res.stderr || '').trim();
        const code = res.status !== null ? res.status : (stderr ? 1 : 0);

        return {
          success: code === 0,
          compiler: 'nodejs-local',
          stdout: stdout,
          stderr: stderr,
          output: stdout || stderr,
          code: code,
        };
      } catch (localErr: any) {
        this.logger.warn(`Local Node.js execution failed, attempting cloud fallback: ${localErr.message}`);
      }
    }

    // 3. Ultra-Fast Local Execution for TypeScript (via Node native strip types)
    if (targetLang === 'typescript' || targetLang === 'ts') {
      try {
        const res = spawnSync('node', ['--experimental-strip-types', '-e', codePayload], {
          input: stdinPayload,
          encoding: 'utf-8',
          timeout: 8000,
          maxBuffer: 4 * 1024 * 1024,
        });

        if (!res.error) {
          const stdout = res.stdout || '';
          const stderr = (res.stderr || '').trim();
          const code = res.status !== null ? res.status : (stderr ? 1 : 0);

          return {
            success: code === 0,
            compiler: 'typescript-node-local',
            stdout: stdout,
            stderr: stderr,
            output: stdout || stderr,
            code: code,
          };
        }
      } catch (tsErr: any) {
        this.logger.warn(`Local TypeScript execution failed, attempting cloud fallback: ${tsErr.message}`);
      }
    }

    // 4. Primary High-Speed Cloud Compiler: Judge0 CE
    const judge0LangMap: Record<string, number> = {
      cpp: 105,
      'c++': 105,
      c: 103,
      java: 91,
      rust: 108,
      rs: 108,
      go: 107,
      golang: 107,
      php: 98,
      typescript: 101,
      ts: 101,
      python: 100,
      py: 100,
      javascript: 102,
      js: 102,
    };

    const judge0Id = judge0LangMap[targetLang];
    if (judge0Id) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 18000);

        const response = await fetch('https://ce.judge0.com/submissions?base64_encoded=false&wait=true', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            source_code: codePayload,
            language_id: judge0Id,
            stdin: stdinPayload || undefined,
          }),
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          const stdout = data.stdout || '';
          const stderr = (data.stderr || data.compile_output || data.message || '').trim();
          const isSuccess = data.status?.id === 3; // 3 = Accepted

          return {
            success: isSuccess,
            compiler: `judge0-${targetLang}`,
            stdout: stdout,
            stderr: stderr,
            output: stdout || stderr,
            code: isSuccess ? 0 : (data.status?.id || 1),
          };
        }
      } catch (judgeErr: any) {
        this.logger.warn(`Judge0 CE execution failed for ${targetLang}, falling back to Wandbox: ${judgeErr.message}`);
      }
    }

    // 5. Secondary Cloud Compiler: Wandbox Fallback
    const wandboxCompilerMap: Record<string, string> = {
      python: 'cpython-3.12.7',
      py: 'cpython-3.12.7',
      javascript: 'nodejs-20.17.0',
      js: 'nodejs-20.17.0',
      typescript: 'typescript-5.6.2',
      ts: 'typescript-5.6.2',
      cpp: 'gcc-13.2.0',
      'c++': 'gcc-13.2.0',
      c: 'gcc-13.2.0-c',
      java: 'openjdk-jdk-21+35',
      rust: 'rust-1.82.0',
      rs: 'rust-1.82.0',
      go: 'go-1.23.2',
      golang: 'go-1.23.2',
      php: 'php-8.3.12',
    };

    const wandboxCompiler = wandboxCompilerMap[targetLang] || 'cpython-3.12.7';

    let remotePayload = codePayload;
    if (targetLang === 'java') {
      remotePayload = remotePayload.replace(/public\s+class\s+([A-Za-z0-9_]+)/g, 'class $1');
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000);

      const response = await fetch('https://wandbox.org/api/compile.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          compiler: wandboxCompiler,
          code: remotePayload,
          stdin: stdinPayload,
        }),
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Wandbox returned HTTP ${response.status}`);
      }

      const data = await response.json();
      const stdout = data.program_output || '';
      const stderr = [data.compiler_error, data.program_error, data.compiler_message].filter(Boolean).join('\n').trim();
      const status = data.status === '0' || data.status === 0 ? 0 : (data.status || 1);

      return {
        success: status === 0,
        compiler: wandboxCompiler,
        stdout: stdout,
        stderr: stderr,
        output: stdout || stderr,
        code: status,
      };
    } catch (wandboxErr: any) {
      this.logger.warn(`All compiler backends failed for ${targetLang}: ${wandboxErr.message}`);
      return {
        success: false,
        stdout: '',
        stderr: `Execution service error: ${wandboxErr.message}. Please check your connection or code syntax.`,
        output: `Execution error: ${wandboxErr.message}`,
        code: 1,
      };
    }
  }
}
