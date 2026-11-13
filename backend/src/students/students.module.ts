import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentsService } from './students.service';
import { StudentsController } from './students.controller';
import { EmailService } from '../common/email.service';
import {
  User,
  StudentProfile,
  StudentCourse,
  Course,
  StudentAttendance,
  LoginHistory,
  AssignmentSubmission,
  LessonProgress,
  Certificate,
  AuditLog,
  PlatformSetting,
  Category,
} from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      StudentProfile,
      StudentCourse,
      Course,
      StudentAttendance,
      LoginHistory,
      AssignmentSubmission,
      LessonProgress,
      Certificate,
      AuditLog,
      PlatformSetting,
      Category,
    ]),
  ],
  providers: [StudentsService, EmailService],
  controllers: [StudentsController],
  exports: [StudentsService],
})
export class StudentsModule {}
