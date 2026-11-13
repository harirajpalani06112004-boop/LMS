import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';
import {
  User,
  StaffProfile,
  StudentProfile,
  Category,
  StudentAttendance,
  LoginHistory,
  AuditLog,
  LessonProgress,
  QuizAttempt,
  AssignmentSubmission,
  StudentCourse,
  PlatformSetting,
} from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      StaffProfile,
      StudentProfile,
      Category,
      StudentAttendance,
      LoginHistory,
      AuditLog,
      LessonProgress,
      QuizAttempt,
      AssignmentSubmission,
      StudentCourse,
      PlatformSetting,
    ]),
  ],
  providers: [UsersService, EmailService, StorageService],
  controllers: [UsersController],
  exports: [UsersService],
})
export class UsersModule {}
