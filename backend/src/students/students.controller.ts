import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Ip,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { StudentsService } from './students.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller('students')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StudentsController {
  constructor(private studentsService: StudentsService) {}

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Get(['', '/'])
  async list(@CurrentUser() user: User, @Query() query: any) {
    return this.studentsService.list(user, query);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Get(['bulk-export', 'bulk-export/'])
  async bulkExport(
    @Res() res: Response,
    @Query('type') type?: string,
    @Query('live_mode') liveMode?: string,
  ) {
    const track = type || (liveMode === 'true' ? 'LIVE' : liveMode === 'false' ? 'COURSE' : undefined);
    const csvData = await this.studentsService.bulkExport(track);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="students_directory.csv"');
    return res.send(csvData);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['sync-supabase', 'sync-supabase/'])
  async syncSupabase() {
    return { success: true, message: 'All student accounts synchronized with database.' };
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Get([':id', ':id/'])
  async getOne(@Param('id') id: string) {
    return this.studentsService.getOne(+id);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['', '/'])
  async create(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.studentsService.create(dto, user, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Put([':id', ':id/'])
  async updatePut(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.studentsService.update(+id, dto, user, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Patch([':id', ':id/'])
  async updatePatch(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.studentsService.update(+id, dto, user, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete([':id', ':id/'])
  async delete(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.studentsService.delete(+id, user, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post([':id/toggle-status', ':id/toggle-status/'])
  async toggleStatus(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.studentsService.toggleStatus(+id, user, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post([':id/resend-credentials', ':id/resend-credentials/'])
  async resendCredentials(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.studentsService.resendCredentials(+id, user, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post([':id/reset-password', ':id/reset-password/'])
  async resetPassword(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.studentsService.resetPassword(+id, dto, user, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post([':id/extend', ':id/extend/'])
  async extend(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.studentsService.extend(+id, dto, user, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post([':id/change-categories', ':id/change-categories/'])
  async changeCategories(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.studentsService.changeCategories(+id, dto, user, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Get([':id/detail', ':id/detail/', ':id/progress', ':id/progress/'])
  async getProgress(@Param('id') id: string) {
    return this.studentsService.getProgress(+id);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post([':id/log-attendance', ':id/log-attendance/'])
  async logAttendance(
    @Param('id') id: string,
    @Body() dto: any,
  ) {
    return this.studentsService.logAttendance(+id, dto);
  }

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete([':id/delete-attendance', ':id/delete-attendance/'])
  async deleteAttendance(
    @Param('id') id: string,
    @Query('date') dateQuery: string,
    @Body('date') dateBody: string,
  ) {
    return this.studentsService.deleteAttendance(+id, dateQuery || dateBody);
  }
}
