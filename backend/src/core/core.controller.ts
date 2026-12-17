import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Ip,
  ForbiddenException,
  UseInterceptors,
  UploadedFile,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import axios from 'axios';
import { CoreService } from './core.service';
import { JwtAuthGuard, Public } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';
import { createDiskMulterOptions, createMemoryMulterOptions } from '../common/upload.helper';

@Controller('core')
export class CoreController {
  constructor(private coreService: CoreService) {}

  // ── Audit Logs ───────────────────────────────────────────────
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Get(['logs', 'logs/'])
  async listLogs() {
    return this.coreService.listLogs();
  }

  private readonly ROOT_ADMIN_EMAIL = 'hadescore.apex.technologies@gmail.com';

  private verifyRootSuperAdmin(user?: User) {
    if (
      !user ||
      (user.role !== 'SUPER_ADMIN' &&
        user.role !== 'ADMIN' &&
        user.email?.toLowerCase().trim() !== this.ROOT_ADMIN_EMAIL)
    ) {
      throw new ForbiddenException(
        'Access denied: Only Administrators are authorized to modify system settings.',
      );
    }
  }

  // ── Public Branding ──────────────────────────────────────────
  @Public()
  @Get(['branding', 'branding/'])
  async getBranding(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'public, max-age=300');
    return this.coreService.getBranding();
  }

  // ── Platform Settings ────────────────────────────────────────
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Get(['settings', 'settings/'])
  async listSettings() {
    return this.coreService.listSettings();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Post(['settings/branding', 'settings/branding/'])
  async updateBranding(@CurrentUser() user: User, @Body() dto: any) {
    this.verifyRootSuperAdmin(user);
    return this.coreService.updateBranding(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Post(['settings', 'settings/'])
  async createSetting(@CurrentUser() user: User, @Body() dto: any) {
    this.verifyRootSuperAdmin(user);
    return this.coreService.createSetting(dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Put(['settings/:id', 'settings/:id/'])
  async updateSetting(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    this.verifyRootSuperAdmin(user);
    return this.coreService.updateSetting(+id, dto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Delete(['settings/:id', 'settings/:id/'])
  async deleteSetting(@CurrentUser() user: User, @Param('id') id: string) {
    this.verifyRootSuperAdmin(user);
    return this.coreService.deleteSetting(+id);
  }

  // ── Manual Database Backup ───────────────────────────────────
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN')
  @Post(['backup', 'backup/'])
  async triggerBackup(@CurrentUser() user: User, @Ip() ip: string) {
    return this.coreService.triggerBackup(user, ip);
  }

  // ── File Upload (Direct Streaming Multipart & Presigned URLs) ─────────
  @UseGuards(JwtAuthGuard)
  @Post(['upload', 'upload/'])
  @UseInterceptors(FileInterceptor('file', createDiskMulterOptions()))
  async uploadFile(
    @UploadedFile() file?: any,
    @Body() body?: any,
  ) {
    if (file) {
      return this.coreService.uploadDirect(file, body);
    }
    const key = body?.key || body?.filename || `uploads/${Date.now()}`;
    const contentType = body?.content_type || 'application/octet-stream';
    return this.coreService.getUploadUrl(key, contentType);
  }

  // ── Unlimited Chunked Multipart Upload (Multi-GB Files) ──────────────
  @UseGuards(JwtAuthGuard)
  @Post(['upload/multipart/init', 'upload/multipart/init/'])
  async initMultipartUpload(@Body() body: any) {
    return this.coreService.initMultipartUpload(body || {});
  }

  @UseGuards(JwtAuthGuard)
  @Post(['upload/multipart/part-url', 'upload/multipart/part-url/'])
  async getMultipartPartUrl(@Body() body: any) {
    return this.coreService.getMultipartPartUrl(
      body?.key,
      body?.upload_id,
      Number(body?.part_number),
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post(['upload/multipart/part-urls', 'upload/multipart/part-urls/'])
  async getMultipartPartUrls(@Body() body: any) {
    return this.coreService.getMultipartPartUrls(
      body?.key,
      body?.upload_id,
      body?.part_numbers || [],
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post(['upload/multipart/part', 'upload/multipart/part/'])
  @UseInterceptors(FileInterceptor('chunk', createMemoryMulterOptions()))
  async uploadMultipartPart(
    @UploadedFile() chunk: any,
    @Body() body: any,
  ) {
    return this.coreService.uploadMultipartPart(
      body?.key,
      body?.upload_id,
      Number(body?.part_number),
      chunk?.buffer,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post(['upload/multipart/complete', 'upload/multipart/complete/'])
  async completeMultipartUpload(@Body() body: any) {
    return this.coreService.completeMultipartUpload(
      body?.key,
      body?.upload_id,
      body?.parts || [],
      body?.folder,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post(['upload/multipart/abort', 'upload/multipart/abort/'])
  async abortMultipartUpload(@Body() body: any) {
    return this.coreService.abortMultipartUpload(body?.key, body?.upload_id);
  }

  // ── File Delete (Cloudflare R2 + Local) ───────────────────────
  @UseGuards(JwtAuthGuard)
  @Delete(['upload', 'upload/'])
  async deleteUpload(
    @Body() body?: any,
    @Query('key') queryKey?: string,
  ) {
    const key = body?.key || body?.url || body?.file_url || queryKey;
    return this.coreService.deleteFile(key);
  }

  @UseGuards(JwtAuthGuard)
  @Post(['delete-file', 'delete-file/'])
  async deleteFile(
    @Body() body?: any,
    @Query('key') queryKey?: string,
  ) {
    const key = body?.key || body?.url || body?.file_url || queryKey;
    return this.coreService.deleteFile(key);
  }

  // ── Test SMTP ────────────────────────────────────────────────
  @Public()
  @Get(['test-smtp', 'test-smtp/'])
  async testSmtpGet(@Query('email') email: string) {
    return this.coreService.testSmtp(email);
  }

  @Public()
  @Post(['test-smtp', 'test-smtp/'])
  async testSmtpPost(@Body('email') email: string, @Query('email') emailQuery: string) {
    return this.coreService.testSmtp(email || emailQuery);
  }

  @Public()
  @Post(['test-email', 'test-email/'])
  async testEmailPost(@Body() dto: { to?: string; subject?: string; body?: string; template?: string }) {
    return this.coreService.testEmail(dto);
  }

  // ── Multi-Language Code Execution Sandbox ────────────────────
  @Public()
  @Post(['execute-code', 'execute-code/'])
  async executeCode(@Body() dto: { language: string; code: string; stdin?: string }) {
    return this.coreService.executeCode(dto);
  }

  // ── Universal Download Proxy ───────────────────────────────────
  @Public()
  @Get(['download', 'download/'])
  async downloadProxy(
    @Query('url') targetUrl: string,
    @Query('name') fileName: string,
    @Res() res: Response,
  ) {
    if (!targetUrl) return res.status(400).send('File URL is required');
    try {
      let resolvedTarget = targetUrl.trim();
      if (resolvedTarget.startsWith('/')) {
        resolvedTarget = `http://127.0.0.1:8000${resolvedTarget}`;
      }

      // Convert Google Drive view/open links to direct export links if applicable
      if (resolvedTarget.includes('drive.google.com') && resolvedTarget.includes('/d/')) {
        const match = resolvedTarget.match(/\/d\/([a-zA-Z0-9_-]+)/);
        if (match && match[1]) {
          resolvedTarget = `https://drive.google.com/uc?export=download&id=${match[1]}`;
        }
      }

      // Extract real file extension from target URL if present
      let safeName = (fileName || '').replace(/["\r\n\\/]/g, '_').trim();
      if (!safeName) {
        const urlParts = resolvedTarget.split('?')[0].split('/');
        safeName = urlParts[urlParts.length - 1] || 'download_file';
      }

      // Offload Cloudflare R2 downloads directly via 302 presigned attachment URL (0 bytes through Render)
      const directR2Url = await this.coreService.resolveDirectDownloadRedirect(resolvedTarget, safeName);
      if (directR2Url) {
        return res.redirect(302, directR2Url);
      }

      const response = await axios.get(resolvedTarget, {
        responseType: 'stream',
        timeout: 60000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 HadescoreLMS/1.0',
        },
      });

      const contentType = String(response.headers['content-type'] || 'application/octet-stream');
      res.setHeader('Content-Type', contentType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
      );
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

      response.data.on('error', (err: any) => {
        if (!res.headersSent) {
          res.status(500).send('Stream error: ' + err.message);
        }
      });

      return response.data.pipe(res);
    } catch (err: any) {
      if (!res.headersSent) {
        return res.status(500).send('Download error: ' + (err.message || 'Failed to download'));
      }
    }
  }
}
