import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';
import {
  Project,
  ProjectAssignment,
  ProjectSubmission,
  Certificate,
  User,
  Course,
  AuditLog,
} from '../entities';
import { PdfService } from '../common/pdf.service';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Project,
      ProjectAssignment,
      ProjectSubmission,
      Certificate,
      User,
      Course,
      AuditLog,
    ]),
    NotificationsModule,
  ],
  controllers: [ProjectsController],
  providers: [ProjectsService, PdfService, EmailService, StorageService],
  exports: [ProjectsService],
})
export class ProjectsModule {}
