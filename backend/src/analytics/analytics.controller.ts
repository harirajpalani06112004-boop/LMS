import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Ip,
} from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AnalyticsController {
  constructor(private analyticsService: AnalyticsService) {}

  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF', 'STUDENT')
  @Get(['dashboard', 'dashboard/'])
  async getDashboard(
    @CurrentUser() user: User,
    @Query('live_mode') liveMode?: string,
  ) {
    return this.analyticsService.getDashboardStats(user, liveMode === 'true');
  }

  @Roles('SUPER_ADMIN', 'ADMIN')
  @Get(['mentor-assignments', 'mentor-assignments/'])
  async getMentorAssignments(@Query('live_mode') liveMode?: string) {
    return this.analyticsService.getMentorAssignments(liveMode !== 'false');
  }

  @Roles('SUPER_ADMIN', 'ADMIN')
  @Get(['reports', 'reports/'])
  async getReports(@Query('live_mode') liveMode?: string) {
    return this.analyticsService.getReports(liveMode === 'true');
  }

  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post(['broadcast', 'broadcast/'])
  async broadcast(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.analyticsService.broadcast(dto, user, ip);
  }
}
