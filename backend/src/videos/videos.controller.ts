import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  Req,
  Res,
  UseGuards,
  Headers,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import axios from 'axios';
import { VideosService } from './videos.service';
import { JwtAuthGuard, Public } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';
import { createDiskMulterOptions, resolveMediaContentType } from '../common/upload.helper';

@Controller('videos')
export class VideosController {
  constructor(private videosService: VideosService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Get(['', '/'])
  async list() {
    return this.videosService.list();
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['', '/'])
  @UseInterceptors(FileInterceptor('file', createDiskMulterOptions()))
  async create(
    @Body() dto: any,
    @CurrentUser() user: User,
    @UploadedFile() file?: any,
  ) {
    return this.videosService.create(dto, user, file);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Delete([':id', ':id/'])
  async delete(@Param('id') id: string) {
    return this.videosService.delete(+id);
  }

  // ── Range Request Video Streaming Proxy ──────────────────────
  @Public()
  @Get(['stream', 'stream/'])
  async stream(
    @Query('id') fileId: string,
    @Query('url') rawUrl: string,
    @Headers('range') rangeHeader: string,
    @Res() res: Response,
  ) {
    let targetId = fileId;
    if (!targetId && rawUrl) {
      const match =
        rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
        rawUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (match) targetId = match[1];
    }

    if (!targetId && !rawUrl) {
      return res.status(400).send('Missing video id or url parameter');
    }

    const targetUrl = targetId
      ? `https://drive.google.com/uc?id=${targetId}&export=download`
      : rawUrl;

    const reqHeaders: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    };
    if (rangeHeader) {
      reqHeaders['Range'] = rangeHeader;
    }

    try {
      const response = await axios.get(targetUrl, {
        headers: reqHeaders,
        responseType: 'stream',
        timeout: 20000,
        validateStatus: (status) => status === 200 || status === 206,
      });

      res.status(response.status);
      const resolvedContentType = resolveMediaContentType(
        targetUrl,
        String(response.headers['content-type'] || ''),
      );
      res.setHeader('Content-Type', resolvedContentType);
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Range, Content-Length, Accept-Ranges',
      );

      if (response.headers['content-range']) {
        res.setHeader('Content-Range', String(response.headers['content-range']));
      }
      if (response.headers['content-length']) {
        res.setHeader('Content-Length', String(response.headers['content-length']));
      }

      res.on('close', () => {
        if (response.data && typeof response.data.destroy === 'function') {
          response.data.destroy();
        }
      });

      response.data.pipe(res);
    } catch (err: any) {
      return res.status(502).send(`Streaming proxy error: ${err.message}`);
    }
  }
}
