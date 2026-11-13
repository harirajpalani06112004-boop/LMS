import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  MeetSession,
  MeetParticipant,
  MeetInvitationJob,
  MeetAttendance,
  MeetChatMessage,
  MeetRecording,
  User,
  Course,
  StudentCourse,
  StudentProfile,
  Notification,
  AuditLog,
  PlatformSetting,
} from '../entities';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';
import { MeetService } from './services/meet.service';
import { MeetEmailService } from './services/meet-email.service';
import { MeetSignalingService } from './services/meet-signaling.service';
import { CloudflareCallsService } from './services/cloudflare-calls.service';
import { MeetController } from './meet.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MeetSession,
      MeetParticipant,
      MeetInvitationJob,
      MeetAttendance,
      MeetChatMessage,
      MeetRecording,
      User,
      Course,
      StudentCourse,
      StudentProfile,
      Notification,
      AuditLog,
      PlatformSetting,
    ]),
  ],
  controllers: [MeetController],
  providers: [
    MeetService,
    MeetEmailService,
    MeetSignalingService,
    CloudflareCallsService,
    EmailService,
    StorageService,
  ],
  exports: [
    MeetService,
    MeetEmailService,
    MeetSignalingService,
    CloudflareCallsService,
  ],
})
export class MeetModule {}

