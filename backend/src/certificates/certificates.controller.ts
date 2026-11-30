import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  Res,
  UseGuards,
  Ip,
} from '@nestjs/common';
import { Response } from 'express';
import { CertificatesService } from './certificates.service';
import { JwtAuthGuard, Public } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller('certificates')
export class CertificatesController {
  constructor(private certificatesService: CertificatesService) {}

  @UseGuards(JwtAuthGuard)
  @Get(['', '/'])
  async list(
    @CurrentUser() user: User,
    @Query('student') studentId?: string,
    @Query('mode') mode?: string,
    @Query('live_mode') liveMode?: string,
  ) {
    const targetMode = mode
      ? mode.toUpperCase()
      : liveMode === 'true'
      ? 'LIVE'
      : liveMode === 'false'
      ? 'COURSE'
      : undefined;
    return this.certificatesService.list(user, studentId, targetMode);
  }

  @Public()
  @Get(['verify/:code', 'verify/:code/'])
  async verify(@Param('code') code: string) {
    return this.certificatesService.verify(code);
  }

  @Public()
  @Get(['pdf', 'pdf/'])
  async getPdf(@Query('code') code: string, @Res() res: Response) {
    const { buffer, filename } = await this.certificatesService.generatePdfBuffer(code);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.send(buffer);
  }

  @Public()
  @Get([':id/download', ':id/download/'])
  async download(@Param('id') id: string, @Res() res: Response) {
    const { buffer, filename } = await this.certificatesService.generatePdfBuffer(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.send(buffer);
  }

  @UseGuards(JwtAuthGuard)
  @Get([':id', ':id/'])
  async getOne(@Param('id') id: string) {
    return this.certificatesService.getOne(+id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post(['', '/'])
  async create(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.certificatesService.create(dto, user, ip);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post([':id/resend-email', ':id/resend-email/'])
  async resendEmail(@Param('id') id: string) {
    return this.certificatesService.resendCertificateEmail(+id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Delete([':id', ':id/'])
  async delete(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.certificatesService.delete(+id, user, ip);
  }
}
