import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  Ip,
  Headers,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { Public, JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller()
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @Post(['auth/login', 'auth/login/', 'token', 'token/'])
  async login(
    @Body() loginDto: any,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.authService.login(loginDto, ip, userAgent);
  }

  @Public()
  @Post(['auth/refresh', 'auth/refresh/', 'token/refresh', 'token/refresh/'])
  async refresh(@Body('refresh') refresh: string) {
    return this.authService.refreshToken(refresh);
  }

  @Public()
  @Post(['auth/forgot-password', 'auth/forgot-password/'])
  async forgotPassword(@Body('email') email: string, @Ip() ip: string) {
    return this.authService.forgotPassword(email, ip);
  }

  @Public()
  @Post(['auth/reset-password', 'auth/reset-password/'])
  async resetPassword(@Body() resetDto: any) {
    return this.authService.resetPassword(resetDto);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'super_admin')
  @Post(['auth/revoke-all', 'auth/revoke-all/'])
  async revokeAll(@CurrentUser() user: User, @Ip() ip: string) {
    return this.authService.revokeAllSessions(user, ip);
  }
}
