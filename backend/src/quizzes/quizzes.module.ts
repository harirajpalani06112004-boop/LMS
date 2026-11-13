import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuizzesService } from './quizzes.service';
import { QuizzesController } from './quizzes.controller';
import { AIService } from '../common/ai.service';
import { NotificationsModule } from '../notifications/notifications.module';
import {
  Quiz,
  Question,
  QuizAttempt,
  AuditLog,
  Module as CourseModule,
  Course,
  Lesson,
} from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Quiz,
      Question,
      QuizAttempt,
      AuditLog,
      CourseModule,
      Course,
      Lesson,
    ]),
    NotificationsModule,
  ],
  providers: [QuizzesService, AIService],
  controllers: [QuizzesController],
  exports: [QuizzesService],
})
export class QuizzesModule {}
