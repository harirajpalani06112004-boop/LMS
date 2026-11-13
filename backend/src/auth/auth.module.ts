import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from '../common/jwt.strategy';
import { EmailService } from '../common/email.service';
import {
  User,
  StudentProfile,
  StaffProfile,
  StudentAttendance,
  LoginHistory,
  PasswordResetOtp,
  PlatformSetting,
  AuditLog,
  StudentCourse,
} from '../entities';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret:
        process.env.JWT_SECRET ||
        'django-insecure-apex-lms-super-secret-key-102938',
      signOptions: { expiresIn: '36500d' },
    }),
    TypeOrmModule.forFeature([
      User,
      StudentProfile,
      StaffProfile,
      StudentAttendance,
      LoginHistory,
      PasswordResetOtp,
      PlatformSetting,
      AuditLog,
      StudentCourse,
    ]),
  ],
  providers: [AuthService, JwtStrategy, EmailService],
  controllers: [AuthController],
  exports: [AuthService, JwtStrategy, PassportModule, JwtModule],
})
export class AuthModule {}
