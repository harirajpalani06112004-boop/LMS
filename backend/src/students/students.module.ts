import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StudentsService } from './students.service';
import { StudentsController } from './students.controller';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';
import { PdfService } from '../common/pdf.service';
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
  providers: [StudentsService, EmailService, StorageService, PdfService],
  controllers: [StudentsController],
  exports: [StudentsService],
})
export class StudentsModule {}
