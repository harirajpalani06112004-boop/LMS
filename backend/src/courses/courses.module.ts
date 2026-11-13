import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CoursesService } from './courses.service';
import { CoursesController } from './courses.controller';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';
import { NotificationsModule } from '../notifications/notifications.module';
import {
  Course,
  LiveClass,
  LiveClassStudent,
  LiveClassViewedStudent,
  CourseDiscussionPost,
  CourseDiscussionComment,
  CourseReview,
  Lesson,
  Module as CourseModule,
  LessonProgress,
  Quiz,
  QuizAttempt,
  Assignment,
  AssignmentSubmission,
  AuditLog,
  StudentCourse,
  Category,
  PlatformSetting,
  User,
} from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Course,
      LiveClass,
      LiveClassStudent,
      LiveClassViewedStudent,
      CourseDiscussionPost,
      CourseDiscussionComment,
      CourseReview,
      Lesson,
      CourseModule,
      LessonProgress,
      Quiz,
      QuizAttempt,
      Assignment,
      AssignmentSubmission,
      AuditLog,
      StudentCourse,
      Category,
      PlatformSetting,
      User,
    ]),
    NotificationsModule,
  ],
  providers: [CoursesService, EmailService, StorageService],
  controllers: [CoursesController],
  exports: [CoursesService],
})
export class CoursesModule {}
