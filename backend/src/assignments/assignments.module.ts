import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssignmentsService } from './assignments.service';
import { AssignmentsController } from './assignments.controller';
import { EmailService } from '../common/email.service';
import { AIService } from '../common/ai.service';
import { StorageService } from '../common/storage.service';
import { NotificationsModule } from '../notifications/notifications.module';
import {
  Assignment,
  AssignmentSubmission,
  AssignmentStudent,
  AuditLog,
  User,
  Module as CourseModule,
  Course,
  PlatformSetting,
} from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Assignment,
      AssignmentSubmission,
      AssignmentStudent,
      AuditLog,
      User,
      CourseModule,
      Course,
      PlatformSetting,
    ]),
    NotificationsModule,
  ],
  providers: [AssignmentsService, EmailService, AIService, StorageService],
  controllers: [AssignmentsController],
  exports: [AssignmentsService],
})
export class AssignmentsModule {}
