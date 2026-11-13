import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';
import {
  User,
  StudentProfile,
  StaffProfile,
  Course,
  LiveClass,
  Category,
  Quiz,
  QuizAttempt,
  Assignment,
  AssignmentSubmission,
  Lesson,
  LessonProgress,
  AuditLog,
  Notification,
  Certificate,
  StudentAttendance,
  StudentCourse,
  CourseDiscussionPost,
  MeetSession,
} from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      StudentProfile,
      StaffProfile,
      Course,
      LiveClass,
      Category,
      Quiz,
      QuizAttempt,
      Assignment,
      AssignmentSubmission,
      Lesson,
      LessonProgress,
      AuditLog,
      Notification,
      Certificate,
      StudentAttendance,
      StudentCourse,
      CourseDiscussionPost,
      MeetSession,
    ]),
  ],
  providers: [AnalyticsService],
  controllers: [AnalyticsController],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
