import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CertificatesService } from './certificates.service';
import { CertificatesController } from './certificates.controller';
import { PdfService } from '../common/pdf.service';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';
import { 
  Certificate, User, Course, AuditLog, PlatformSetting,
  Lesson, Module as CourseModule, LessonProgress, Quiz, QuizAttempt,
  Assignment, AssignmentSubmission, StudentCourse
} from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Certificate, User, Course, AuditLog, PlatformSetting,
      Lesson, CourseModule, LessonProgress, Quiz, QuizAttempt,
      Assignment, AssignmentSubmission, StudentCourse
    ]),
  ],
  providers: [CertificatesService, PdfService, EmailService, StorageService],
  controllers: [CertificatesController],
  exports: [CertificatesService],
})
export class CertificatesModule {}
