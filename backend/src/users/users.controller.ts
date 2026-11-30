import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Ip,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  // ── Profile Endpoints ─────────────────────────────────────────
  @Get(['profile', 'profile/'])
  async getProfile(@CurrentUser() user: User) {
    return this.usersService.getProfile(user);
  }

  @Post(['profile', 'profile/'])
  async saveProfilePost(@CurrentUser() user: User, @Body() data: any) {
    return this.usersService.updateProfile(user, data);
  }

  @Put(['profile', 'profile/'])
  async saveProfilePut(@CurrentUser() user: User, @Body() data: any) {
    return this.usersService.updateProfile(user, data);
  }

  @Patch(['profile', 'profile/'])
  async saveProfilePatch(@CurrentUser() user: User, @Body() data: any) {
    return this.usersService.updateProfile(user, data);
  }

  @Get(['profile/attendance', 'profile/attendance/'])
  async getAttendance(@CurrentUser() user: User) {
    return this.usersService.getAttendance(user);
  }

  @Get(['profile/login-history', 'profile/login-history/'])
  async getLoginHistory(@CurrentUser() user: User) {
    return this.usersService.getLoginHistory(user);
  }

  @Get(['profile/leaderboard', 'profile/leaderboard/'])
  async getLeaderboard() {
    return this.usersService.getLeaderboard();
  }

  @Get(['profile/achievements', 'profile/achievements/'])
  async getAchievements(@CurrentUser() user: User) {
    return this.usersService.getAchievements(user);
  }

  // ── Mentors ──────────────────────────────────────────────────
  @Get(['mentors', 'mentors/'])
  async getMentors() {
    return this.usersService.getMentors();
  }

  // ── Staff Management ─────────────────────────────────────────
  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Get(['staff', 'staff/'])
  async getStaff() {
    return this.usersService.getStaff();
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post(['staff', 'staff/'])
  async createStaff(
    @Body() dto: any,
    @CurrentUser() admin: User,
    @Ip() ip: string,
  ) {
    return this.usersService.createStaff(dto, admin, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Put(['staff/:id', 'staff/:id/'])
  async updateStaffPut(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() admin: User,
    @Ip() ip: string,
  ) {
    return this.usersService.updateStaff(+id, dto, admin, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Patch(['staff/:id', 'staff/:id/'])
  async updateStaffPatch(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() admin: User,
    @Ip() ip: string,
  ) {
    return this.usersService.updateStaff(+id, dto, admin, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Delete(['staff/:id', 'staff/:id/'])
  async deleteStaff(
    @Param('id') id: string,
    @CurrentUser() admin: User,
    @Ip() ip: string,
  ) {
    return this.usersService.deleteStaff(+id, admin, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post(['staff/:id/reset-password', 'staff/:id/reset-password/'])
  async resetStaffPassword(
    @Param('id') id: string,
    @Body('password') password: string,
    @CurrentUser() admin: User,
    @Ip() ip: string,
  ) {
    return this.usersService.resetStaffPassword(+id, password, admin, ip);
  }

  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post(['staff/:id/resend-credentials', 'staff/:id/resend-credentials/'])
  async resendStaffCredentials(
    @Param('id') id: string,
    @CurrentUser() admin: User,
    @Ip() ip: string,
  ) {
    return this.usersService.resendStaffCredentials(+id, admin, ip);
  }

  // ── Admin Manager ────────────────────────────────────────────
  @Get(['admin-manager', 'admin-manager/'])
  async getAdmins(@CurrentUser() user: User) {
    return this.usersService.getAdmins(user);
  }

  @Post(['admin-manager', 'admin-manager/'])
  async createAdmin(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.usersService.createAdmin(dto, user, ip);
  }

  // ── Audit Logs ───────────────────────────────────────────────
  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN')
  @Get(['audit-logs', 'audit-logs/'])
  async getAuditLogs(@Query() query: any) {
    return this.usersService.getAuditLogs(query);
  }

  @Patch(['admin-manager', 'admin-manager/'])
  async toggleAdmin(
    @Body('id') id: number,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.usersService.toggleAdminStatus(id, user, ip);
  }

  @Put(['admin-manager', 'admin-manager/'])
  async resetAdminPassword(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.usersService.resetAdminPassword(dto.id, dto.password, user, ip);
  }

  @Delete(['admin-manager', 'admin-manager/'])
  async deleteAdmin(
    @Body('id') id: number,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.usersService.deleteAdmin(id, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Delete([':id', ':id/'])
  async deleteUser(
    @Param('id') id: string,
    @CurrentUser() admin: User,
    @Ip() ip: string,
  ) {
    return this.usersService.deleteUser(+id, admin, ip);
  }
}
