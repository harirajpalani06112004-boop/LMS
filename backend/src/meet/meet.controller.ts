import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard, Public } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';
import { MeetService } from './services/meet.service';
import { MeetEmailService } from './services/meet-email.service';
import { CloudflareCallsService } from './services/cloudflare-calls.service';
import { CreateCourseLiveDto, CreateStudentLiveDto, UpdateMeetingDto } from './dto/meet.dto';
import { createDiskMulterOptions } from '../common/upload.helper';

@Controller('meet')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MeetController {
  constructor(
    private readonly meetService: MeetService,
    private readonly emailService: MeetEmailService,
    private readonly cfCallsService: CloudflareCallsService,
  ) {}

  // ═══════════════════════════════════════════════════════════════════════════
  // ADMIN MEET MANAGEMENT ENDPOINTS (SUPER_ADMIN ONLY)
  // ═══════════════════════════════════════════════════════════════════════════
  @Get(['admin/overview', 'admin/overview/'])
  @Roles('SUPER_ADMIN')
  async getAdminOverview() {
    return this.meetService.getAdminOverviewStats();
  }

  @Get(['admin/course-live/enrolled-students/:courseId', 'admin/course-live/enrolled-students/:courseId/'])
  @Roles('SUPER_ADMIN')
  async getCourseEnrolledStudents(@Param('courseId') courseId: string) {
    return this.meetService.getCourseEnrolledStudents(+courseId);
  }

  @Post(['admin/course-live', 'admin/course-live/'])
  @Roles('SUPER_ADMIN')
  async createCourseLive(@Body() dto: CreateCourseLiveDto, @CurrentUser() user: User) {
    return this.meetService.createCourseLive(dto, user);
  }

  @Post(['admin/student-live', 'admin/student-live/'])
  @Roles('SUPER_ADMIN')
  async createStudentLive(@Body() dto: CreateStudentLiveDto, @CurrentUser() user: User) {
    return this.meetService.createAdminStudentLive(dto, user);
  }

  @Get(['admin/meetings', 'admin/meetings/'])
  @Roles('SUPER_ADMIN')
  async listAdminMeetings(
    @Query('search') search?: string,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.meetService.listAdminMeetings({ search, type, status, page: page ? +page : 1, limit: limit ? +limit : 20 });
  }

  @Get(['admin/attendance/:sessionId', 'admin/attendance/:sessionId/'])
  @Roles('SUPER_ADMIN', 'ADMIN')
  async getAdminAttendance(@Param('sessionId') sessionId: string) {
    return this.meetService.getMeetingAttendance(+sessionId);
  }

  @Get(['admin/live-logs', 'admin/live-logs/'])
  @Roles('SUPER_ADMIN', 'ADMIN')
  async getAdminLiveLogs(
    @Query('mode') mode: string = 'COURSE',
    @Query('search') search?: string,
  ) {
    return this.meetService.getAdminLiveLogs(
      (mode || 'COURSE').toUpperCase() as 'COURSE' | 'LIVE',
      search,
    );
  }

  @Get(['admin/email-delivery', 'admin/email-delivery/'])
  @Roles('SUPER_ADMIN')
  async listEmailDelivery(@Query('sessionId') sessionId?: string) {
    return this.meetService.listEmailDelivery(sessionId ? +sessionId : undefined);
  }

  @Post(['admin/email-delivery/:id/resend', 'admin/email-delivery/:id/resend/'])
  @Roles('SUPER_ADMIN')
  async resendEmail(@Param('id') id: string) {
    return this.emailService.resendJob(+id);
  }

  @Delete(['admin/meetings/:meetingId', 'admin/meetings/:meetingId/'])
  @Roles('SUPER_ADMIN')
  async deleteMeetingAdmin(@Param('meetingId') meetingId: string, @CurrentUser() user: User) {
    return this.meetService.deleteMeeting(meetingId, user);
  }

  @Patch(['admin/meetings/:meetingId', 'admin/meetings/:meetingId/'])
  @Roles('SUPER_ADMIN')
  async updateMeetingAdmin(
    @Param('meetingId') meetingId: string,
    @Body() dto: UpdateMeetingDto,
    @CurrentUser() user: User,
  ) {
    return this.meetService.updateMeeting(meetingId, dto, user);
  }

  @Post(['admin/meetings/:meetingId/cancel', 'admin/meetings/:meetingId/cancel/'])
  @Roles('SUPER_ADMIN')
  async cancelMeetingAdmin(@Param('meetingId') meetingId: string, @CurrentUser() user: User) {
    return this.meetService.cancelMeeting(meetingId, user);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MENTOR / STAFF MEET MANAGEMENT ENDPOINTS (STAFF, ADMIN & SUPER_ADMIN)
  // ═══════════════════════════════════════════════════════════════════════════
  @Get(['mentor/assigned-students', 'mentor/assigned-students/'])
  @Roles('STAFF', 'SUPER_ADMIN', 'ADMIN')
  async getMentorAssignedStudents(@CurrentUser() user: User) {
    return this.meetService.getMentorAssignedStudents(user.id, user.role);
  }

  @Post(['mentor/meetings', 'mentor/meetings/'])
  @Roles('STAFF', 'SUPER_ADMIN', 'ADMIN')
  async createMentorMeeting(@Body() dto: CreateStudentLiveDto, @CurrentUser() user: User) {
    return this.meetService.createMentorMeeting(dto, user);
  }

  @Get(['mentor/meetings', 'mentor/meetings/'])
  @Roles('STAFF', 'SUPER_ADMIN', 'ADMIN')
  async listMentorMeetings(@CurrentUser() user: User) {
    return this.meetService.listMentorMeetings(user);
  }

  @Get(['mentor/attendance/:sessionId', 'mentor/attendance/:sessionId/'])
  @Roles('STAFF', 'SUPER_ADMIN', 'ADMIN')
  async getMentorAttendance(@Param('sessionId') sessionId: string) {
    return this.meetService.getMeetingAttendance(+sessionId);
  }

  @Delete(['mentor/meetings/:meetingId', 'mentor/meetings/:meetingId/'])
  @Roles('STAFF', 'SUPER_ADMIN', 'ADMIN')
  async deleteMeetingMentor(@Param('meetingId') meetingId: string, @CurrentUser() user: User) {
    return this.meetService.deleteMeeting(meetingId, user);
  }

  @Patch(['mentor/meetings/:meetingId', 'mentor/meetings/:meetingId/'])
  @Roles('STAFF', 'SUPER_ADMIN', 'ADMIN')
  async updateMeetingMentor(
    @Param('meetingId') meetingId: string,
    @Body() dto: UpdateMeetingDto,
    @CurrentUser() user: User,
  ) {
    return this.meetService.updateMeeting(meetingId, dto, user);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // STUDENT RECEIVER-ONLY ENDPOINTS (STUDENT, STAFF, SUPER_ADMIN)
  // ═══════════════════════════════════════════════════════════════════════════
  @Get(['student/meetings', 'student/meetings/'])
  @Roles('STUDENT', 'STAFF', 'SUPER_ADMIN')
  async listStudentMeetings(@CurrentUser() user: User, @Query('mode') mode?: string) {
    return this.meetService.listStudentMeetings(user, mode);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // SHARED MEETING ROOM OPERATIONS
  // ═══════════════════════════════════════════════════════════════════════════
  @Post(['room/:secureRoomId/join', 'room/:secureRoomId/join/'])
  @Roles('STUDENT', 'STAFF', 'SUPER_ADMIN')
  async joinRoom(
    @Param('secureRoomId') secureRoomId: string,
    @CurrentUser() user: User,
    @Req() req: any,
  ) {
    const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.meetService.getMeetingForJoin(secureRoomId, user, ip, userAgent);
  }

  @Post(['room/:secureRoomId/leave', 'room/:secureRoomId/leave/'])
  @Roles('STUDENT', 'STAFF', 'SUPER_ADMIN')
  async leaveRoom(
    @Param('secureRoomId') secureRoomId: string,
    @CurrentUser() user: User,
    @Body('sessionId') sessionId: number,
  ) {
    return this.meetService.leaveMeeting(sessionId, user.id);
  }

  @Post(['room/:secureRoomId/end', 'room/:secureRoomId/end/'])
  @Roles('STAFF', 'SUPER_ADMIN')
  async endRoom(
    @Param('secureRoomId') secureRoomId: string,
    @CurrentUser() user: User,
  ) {
    return this.meetService.endMeeting(secureRoomId, user);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MEETING RECORDING ENDPOINTS (UPLOAD & ARCHIVE)
  // ═══════════════════════════════════════════════════════════════════════════
  @Post(['room/:secureRoomId/recording', 'room/:secureRoomId/recording/'])
  @Roles('STAFF', 'SUPER_ADMIN')
  @UseInterceptors(FileInterceptor('video', createDiskMulterOptions()))
  async uploadRecording(
    @Param('secureRoomId') secureRoomId: string,
    @CurrentUser() user: User,
    @UploadedFile() file: any,
    @Body('duration_seconds') durationSeconds?: string,
  ) {
    if (!file) {
      throw new BadRequestException('No video file provided for recording upload.');
    }
    return this.meetService.saveMeetingRecording(
      secureRoomId,
      user,
      file,
      durationSeconds ? parseInt(durationSeconds, 10) : 0,
    );
  }

  @Post(['room/:secureRoomId/recording-status', 'room/:secureRoomId/recording-status/'])
  @Roles('STAFF', 'SUPER_ADMIN')
  async markRecordingStatus(
    @Param('secureRoomId') secureRoomId: string,
    @Body('has_recording') hasRecording: boolean,
  ) {
    return this.meetService.markRecordingStatus(secureRoomId, hasRecording !== false);
  }

  @Get(['admin/recordings', 'admin/recordings/'])
  @Roles('SUPER_ADMIN')
  async getAdminRecordings(@Query('search') search?: string, @Query('mode') mode?: string) {
    return this.meetService.getMeetingRecordings(search, mode);
  }

  @Delete(['admin/recordings/:id', 'admin/recordings/:id/'])
  @Roles('SUPER_ADMIN')
  async deleteAdminRecording(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    return this.meetService.deleteMeetingRecording(+id, user);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PUBLIC GUEST KNOCK & METADATA (NO LOGIN REQUIRED)
  // ═══════════════════════════════════════════════════════════════════════════
  @Public()
  @Get(['room/:secureRoomId/public-info', 'room/:secureRoomId/public-info/'])
  async getPublicRoomInfo(@Param('secureRoomId') secureRoomId: string) {
    return this.meetService.getPublicRoomInfo(secureRoomId);
  }

  @Public()
  @Post(['room/:secureRoomId/guest-knock', 'room/:secureRoomId/guest-knock/'])
  async guestKnock(
    @Param('secureRoomId') secureRoomId: string,
    @Body() body: { name: string; email: string },
    @Req() req: any,
  ) {
    const ip = req.headers['x-forwarded-for'] || req.socket?.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.meetService.guestKnock(secureRoomId, body?.name, body?.email, ip, userAgent);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CLOUDFLARE CALLS (SERVERLESS SFU FOR 100+ LIVE ATTENDEES)
  // ═══════════════════════════════════════════════════════════════════════════
  @Public()
  @Get(['room/:secureRoomId/cf-status', 'room/:secureRoomId/cf-status/'])
  async getCloudflareCallsStatus(@Param('secureRoomId') secureRoomId: string) {
    const isConfigured = this.cfCallsService.isConfigured();
    const hostSession = this.cfCallsService.getHostSession(secureRoomId);
    const publishedPeerIds = this.cfCallsService.getPublishedPeerIds(secureRoomId);
    return {
      enabled: isConfigured,
      hasActiveHostStream: Boolean(hostSession),
      publishedPeerIds,
    };
  }

  @Public()
  @Post(['room/:secureRoomId/cf-publish', 'room/:secureRoomId/cf-publish/'])
  async publishHostStream(
    @Param('secureRoomId') secureRoomId: string,
    @Body() body: { offerSdp: string; peerId?: string; tracks?: Array<{ mid?: string; trackName: string }> },
  ) {
    if (!this.cfCallsService.isConfigured()) {
      return { success: false, enabled: false, message: 'Cloudflare Calls is not configured.' };
    }
    try {
      const session = await this.cfCallsService.createSession();
      const publishRes = await this.cfCallsService.publishHostTracks(
        secureRoomId,
        session.sessionId,
        body.tracks || [
          { mid: '0', trackName: 'host-audio' },
          { mid: '1', trackName: 'host-video' },
        ],
        body.offerSdp,
        body.peerId,
      );

      return {
        success: true,
        sessionId: session.sessionId,
        answerSdp: publishRes.answerSdp || session.answerSdp,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Cloudflare Calls unavailable' };
    }
  }

  @Public()
  @Post(['room/:secureRoomId/cf-subscribe', 'room/:secureRoomId/cf-subscribe/'])
  async subscribeStudentStream(
    @Param('secureRoomId') secureRoomId: string,
    @Body() body: { offerSdp?: string; targetPeerId?: string },
  ) {
    if (!this.cfCallsService.isConfigured()) {
      return { success: false, enabled: false, message: 'Cloudflare Calls is not configured.' };
    }
    try {
      const session = await this.cfCallsService.createSession();
      const subscribeRes = await this.cfCallsService.subscribeStudentTracks(
        secureRoomId,
        session.sessionId,
        body?.targetPeerId,
      );

      return {
        success: true,
        sessionId: session.sessionId,
        offerSdp: subscribeRes.offerSdp,
        requiresImmediateRenegotiation: subscribeRes.requiresImmediateRenegotiation,
      };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Cloudflare Calls unavailable' };
    }
  }

  @Public()
  @Put(['room/:secureRoomId/cf-renegotiate', 'room/:secureRoomId/cf-renegotiate/'])
  async renegotiateCloudflareSession(
    @Body() body: { sessionId: string; answerSdp: string },
  ) {
    if (!this.cfCallsService.isConfigured()) {
      return { success: false, enabled: false, message: 'Cloudflare Calls is not configured.' };
    }
    try {
      await this.cfCallsService.renegotiateSession(body.sessionId, body.answerSdp);
      return { success: true };
    } catch (err: any) {
      return { success: false, message: err?.message || 'Cloudflare Calls renegotiation failed' };
    }
  }
}

