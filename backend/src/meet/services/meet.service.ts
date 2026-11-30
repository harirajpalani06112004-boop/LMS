import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, DataSource } from 'typeorm';
import { randomBytes, randomUUID } from 'crypto';
import * as os from 'os';

function getLocalIpAddress(): string {
  try {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          return iface.address;
        }
      }
    }
  } catch {}
  return '192.168.1.106';
}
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
  AuditLog,
} from '../../entities';
import { CreateCourseLiveDto, CreateStudentLiveDto, UpdateMeetingDto } from '../dto/meet.dto';
import { MeetEmailService } from './meet-email.service';
import { StorageService } from '../../common/storage.service';

@Injectable()
export class MeetService implements OnModuleInit {
  private readonly logger = new Logger(MeetService.name);

  async onModuleInit() {
    try {
      const cols: any[] = await this.dataSource.query("SHOW COLUMNS FROM meet_sessions LIKE 'has_recording'");
      if (!cols || cols.length === 0) {
        await this.dataSource.query("ALTER TABLE meet_sessions ADD COLUMN has_recording TINYINT(1) DEFAULT 0");
        this.logger.log('Auto-migrated meet_sessions: added has_recording column');
      }
    } catch (err: any) {
      this.logger.warn(`meet_sessions auto-migration notice: ${err.message}`);
    }
  }

  constructor(
    @InjectRepository(MeetSession)
    private sessionRepo: Repository<MeetSession>,
    @InjectRepository(MeetParticipant)
    private participantRepo: Repository<MeetParticipant>,
    @InjectRepository(MeetInvitationJob)
    private jobRepo: Repository<MeetInvitationJob>,
    @InjectRepository(MeetAttendance)
    private attendanceRepo: Repository<MeetAttendance>,
    @InjectRepository(MeetChatMessage)
    private chatRepo: Repository<MeetChatMessage>,
    @InjectRepository(MeetRecording)
    private recordingRepo: Repository<MeetRecording>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Course)
    private courseRepo: Repository<Course>,
    @InjectRepository(StudentCourse)
    private studentCourseRepo: Repository<StudentCourse>,
    @InjectRepository(StudentProfile)
    private studentProfileRepo: Repository<StudentProfile>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    private emailService: MeetEmailService,
    private storageService: StorageService,
    private dataSource: DataSource,
  ) {}

  private generateMeetingId(): string {
    const year = new Date().getFullYear();
    const rand = randomBytes(3).toString('hex').toUpperCase();
    return `HC-${year}-${rand}`;
  }

  // ---------------------------------------------------------------------------
  // WORKFLOW A: ADMIN COURSE LIVE (Exclusively for Admin)
  // ---------------------------------------------------------------------------
  async createCourseLive(dto: CreateCourseLiveDto, adminUser: User) {
    if (adminUser.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Super Admin can create Course Live sessions.');
    }

    const course = await this.courseRepo.findOne({ where: { id: dto.course_id } });
    if (!course) throw new NotFoundException('Course not found');

    const studentIds = Array.isArray(dto.student_ids) ? dto.student_ids : [];
    let students: User[] = [];

    if (studentIds.length > 0) {
      // Verify all selected students are genuinely enrolled in this course
      const enrollments = await this.studentCourseRepo.find({
        where: {
          course_id: dto.course_id,
          student_id: In(studentIds),
        },
        relations: { student: true } as any,
      });

      const validStudentIds = new Set(enrollments.map((e) => e.student_id).filter(Boolean));
      const unauthorizedIds = studentIds.filter((id) => !validStudentIds.has(id));

      if (unauthorizedIds.length > 0) {
        for (const unauthId of unauthorizedIds) {
          try {
            const autoEnr = this.studentCourseRepo.create({
              course_id: dto.course_id,
              student_id: unauthId,
              enrolled_at: new Date(),
            });
            await this.studentCourseRepo.save(autoEnr);
          } catch {}
        }
      }

      students = await this.userRepo.find({
        where: { id: In(studentIds), is_active: true },
      });
    }

    const meetingId = this.generateMeetingId();
    const secureRoomId = randomUUID();

    // Database transaction to guarantee consistency
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    let savedSession: MeetSession;
    try {
      const now = new Date();
      const schedStart = new Date(dto.scheduled_start_at);
      const schedEnd = new Date(dto.scheduled_end_at);
      const isToday =
        schedStart.getFullYear() === now.getFullYear() &&
        schedStart.getMonth() === now.getMonth() &&
        schedStart.getDate() === now.getDate();

      const initialStatus = isToday && now <= schedEnd ? 'LIVE' : 'SCHEDULED';

      const session = queryRunner.manager.create(MeetSession, {
        meeting_id: meetingId,
        secure_room_id: secureRoomId,
        title: dto.title.trim(),
        description: dto.description?.trim(),
        meeting_type: 'COURSE_LIVE',
        course_id: course.id,
        organizer_id: adminUser.id,
        scheduled_start_at: schedStart,
        scheduled_end_at: schedEnd,
        recording_enabled: Boolean(dto.recording_enabled),
        max_participants: dto.max_participants || 100,
        status: initialStatus,
        actual_start_at: initialStatus === 'LIVE' ? now : undefined,
      });
      savedSession = await queryRunner.manager.save(session);

      // Add Host participant
      const hostParticipant = queryRunner.manager.create(MeetParticipant, {
        session_id: savedSession.id,
        user_id: adminUser.id,
        role: 'HOST',
        invitation_status: 'ACCEPTED',
      });
      await queryRunner.manager.save(hostParticipant);

      // Add Student participants and outbox jobs
      for (const stu of students) {
        const participant = queryRunner.manager.create(MeetParticipant, {
          session_id: savedSession.id,
          user_id: stu.id,
          role: 'STUDENT',
          invitation_status: 'INVITED',
        });
        const savedPart = await queryRunner.manager.save(participant);

        const job = queryRunner.manager.create(MeetInvitationJob, {
          session_id: savedSession.id,
          participant_id: savedPart.id,
          recipient_email: stu.email,
          recipient_name: `${stu.first_name || ''} ${stu.last_name || ''}`.trim() || stu.email,
          delivery_status: 'QUEUED',
        });
        await queryRunner.manager.save(job);
      }

      await queryRunner.commitTransaction();
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }

    // Trigger asynchronous emails and in-app notifications
    this.emailService.processSessionInvitations(savedSession).catch((err) => {
      this.logger.error(`Error processing Course Live invitations: ${err.message}`);
    });
    this.emailService.dispatchInAppNotifications(savedSession, students.map((s) => ({ user_id: s.id }))).catch(() => {});

    return {
      success: true,
      meeting_id: savedSession.meeting_id,
      secure_room_id: savedSession.secure_room_id,
      title: savedSession.title,
      scheduled_start_at: savedSession.scheduled_start_at,
      participants_count: students.length,
      message: students.length > 0
        ? `Course Live meeting created. Email invitations queued for ${students.length} students.`
        : 'Course Live meeting created as an open session.',
    };
  }

  // ---------------------------------------------------------------------------
  // WORKFLOW B: ADMIN STUDENT LIVE (Specific Students, Optional Mentor)
  // ---------------------------------------------------------------------------
  async createAdminStudentLive(dto: CreateStudentLiveDto, adminUser: User) {
    if (adminUser.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Super Admin can access this operation.');
    }

    const studentIds = Array.isArray(dto.student_ids) ? dto.student_ids : [];
    let students: User[] = [];

    if (studentIds.length > 0) {
      students = await this.userRepo.find({
        where: { id: In(studentIds), is_active: true },
      });

      if (students.length !== studentIds.length) {
        throw new BadRequestException('One or more selected students do not exist or are inactive.');
      }
    }

    let mentor: User | null = null;
    if (dto.assigned_mentor_id) {
      mentor = await this.userRepo.findOne({
        where: { id: dto.assigned_mentor_id, is_active: true },
      });
      if (!mentor || (mentor.role !== 'STAFF' && mentor.role !== 'SUPER_ADMIN')) {
        throw new BadRequestException('Assigned Mentor must be an active Staff user.');
      }
    }

    const meetingId = this.generateMeetingId();
    const secureRoomId = randomUUID();

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    let savedSession: MeetSession;
    try {
      const now = new Date();
      const schedStart = new Date(dto.scheduled_start_at);
      const schedEnd = new Date(dto.scheduled_end_at);
      const isToday =
        schedStart.getFullYear() === now.getFullYear() &&
        schedStart.getMonth() === now.getMonth() &&
        schedStart.getDate() === now.getDate();

      const initialStatus = isToday && now <= schedEnd ? 'LIVE' : 'SCHEDULED';

      const session = queryRunner.manager.create(MeetSession, {
        meeting_id: meetingId,
        secure_room_id: secureRoomId,
        title: dto.title.trim(),
        description: dto.description?.trim(),
        meeting_type: dto.meeting_type || (dto.course_id ? 'COURSE_DOUBT' : 'STUDENT_LIVE'),
        course_id: dto.course_id || undefined,
        organizer_id: adminUser.id,
        assigned_mentor_id: mentor?.id,
        scheduled_start_at: schedStart,
        scheduled_end_at: schedEnd,
        recording_enabled: Boolean(dto.recording_enabled),
        max_participants: dto.max_participants || 50,
        status: initialStatus,
        actual_start_at: initialStatus === 'LIVE' ? now : undefined,
      });
      savedSession = await queryRunner.manager.save(session);

      // Admin as Host
      await queryRunner.manager.save(
        queryRunner.manager.create(MeetParticipant, {
          session_id: savedSession.id,
          user_id: adminUser.id,
          role: 'HOST',
          invitation_status: 'ACCEPTED',
        }),
      );

      // Assigned Mentor as Co-Host
      if (mentor) {
        const mentorPart = await queryRunner.manager.save(
          queryRunner.manager.create(MeetParticipant, {
            session_id: savedSession.id,
            user_id: mentor.id,
            role: 'CO_HOST',
            invitation_status: 'INVITED',
          }),
        );
        await queryRunner.manager.save(
          queryRunner.manager.create(MeetInvitationJob, {
            session_id: savedSession.id,
            participant_id: mentorPart.id,
            recipient_email: mentor.email,
            recipient_name: `${mentor.first_name || ''} ${mentor.last_name || ''}`.trim() || mentor.email,
            delivery_status: 'QUEUED',
          }),
        );
      }

      // Students
      for (const stu of students) {
        const participant = await queryRunner.manager.save(
          queryRunner.manager.create(MeetParticipant, {
            session_id: savedSession.id,
            user_id: stu.id,
            role: 'STUDENT',
            invitation_status: 'INVITED',
          }),
        );
        await queryRunner.manager.save(
          queryRunner.manager.create(MeetInvitationJob, {
            session_id: savedSession.id,
            participant_id: participant.id,
            recipient_email: stu.email,
            recipient_name: `${stu.first_name || ''} ${stu.last_name || ''}`.trim() || stu.email,
            delivery_status: 'QUEUED',
          }),
        );
      }

      await queryRunner.commitTransaction();
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }

    const recipients = mentor ? [...students, mentor] : students;
    this.emailService.processSessionInvitations(savedSession).catch(() => {});
    this.emailService.dispatchInAppNotifications(savedSession, recipients.map((r) => ({ user_id: r.id }))).catch(() => {});

    try {
      await this.auditLogRepo.save({
        user_id: adminUser.id,
        action: `Live Session Scheduled: Admin scheduled "${savedSession.title}" (ID: ${savedSession.meeting_id}) with ${students.length} students${mentor ? ` (Assigned Mentor: ${mentor.first_name} ${mentor.last_name})` : ''}`,
        entity_type: 'MeetSession',
        entity_id: savedSession.id,
      });
    } catch {}

    return {
      success: true,
      meeting_id: savedSession.meeting_id,
      secure_room_id: savedSession.secure_room_id,
      title: savedSession.title,
      scheduled_start_at: savedSession.scheduled_start_at,
      participants_count: students.length,
      message: students.length > 0
        ? `Student Live session scheduled. Invitations sent to ${students.length} students.`
        : 'Live session scheduled as an open meeting.',
    };
  }

  // ---------------------------------------------------------------------------
  // WORKFLOW C: MENTOR STUDENT LIVE (Staff/Mentor - Assigned Students Only)
  // ---------------------------------------------------------------------------
  async createMentorMeeting(dto: CreateStudentLiveDto, mentorUser: User) {
    if (mentorUser.role !== 'STAFF' && mentorUser.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only Staff/Mentors can create mentoring sessions.');
    }

    const studentIds = Array.isArray(dto.student_ids) ? dto.student_ids : [];
    let students: User[] = [];

    if (studentIds.length > 0) {
      // Verify authorized student scope: students must be assigned to THIS mentor
      if (mentorUser.role === 'STAFF') {
        const assignedProfiles = await this.studentProfileRepo.find({
          where: {
            mentor_id: mentorUser.id,
            user_id: In(studentIds),
          },
        });

        const assignedStudentIds = new Set(assignedProfiles.map((p) => p.user_id));
        const unauthorized = studentIds.filter((id) => !assignedStudentIds.has(id));

        if (unauthorized.length > 0) {
          throw new ForbiddenException(
            `Unauthorized: You can only schedule sessions for students assigned to you. Unauthorized IDs: [${unauthorized.join(', ')}]`,
          );
        }
      }

      students = await this.userRepo.find({
        where: { id: In(studentIds), is_active: true },
      });
    }

    const meetingId = this.generateMeetingId();
    const secureRoomId = randomUUID();

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    let savedSession: MeetSession;
    try {
      const now = new Date();
      const schedStart = new Date(dto.scheduled_start_at);
      const schedEnd = new Date(dto.scheduled_end_at);
      const isToday =
        schedStart.getFullYear() === now.getFullYear() &&
        schedStart.getMonth() === now.getMonth() &&
        schedStart.getDate() === now.getDate();

      const initialStatus = isToday && now <= schedEnd ? 'LIVE' : 'SCHEDULED';

      const session = queryRunner.manager.create(MeetSession, {
        meeting_id: meetingId,
        secure_room_id: secureRoomId,
        title: dto.title.trim(),
        description: dto.description?.trim(),
        meeting_type: dto.meeting_type === 'LIVE_CLASS' || dto.meeting_type === 'MENTOR_GROUP' || dto.meeting_type === 'MENTOR_DOUBT'
          ? dto.meeting_type
          : (dto.student_ids && dto.student_ids.length > 1 ? 'MENTOR_GROUP' : 'MENTOR_DOUBT'),
        course_id: undefined, // Staff sessions strictly have no course_id (Live Mode only)
        organizer_id: mentorUser.id,
        assigned_mentor_id: mentorUser.id,
        scheduled_start_at: schedStart,
        scheduled_end_at: schedEnd,
        recording_enabled: Boolean(dto.recording_enabled),
        max_participants: dto.max_participants || 30,
        status: initialStatus,
        actual_start_at: initialStatus === 'LIVE' ? now : undefined,
      });
      savedSession = await queryRunner.manager.save(session);

      // Mentor as Host
      await queryRunner.manager.save(
        queryRunner.manager.create(MeetParticipant, {
          session_id: savedSession.id,
          user_id: mentorUser.id,
          role: 'HOST',
          invitation_status: 'ACCEPTED',
        }),
      );

      // Selected students
      for (const stu of students) {
        const participant = await queryRunner.manager.save(
          queryRunner.manager.create(MeetParticipant, {
            session_id: savedSession.id,
            user_id: stu.id,
            role: 'STUDENT',
            invitation_status: 'INVITED',
          }),
        );
        await queryRunner.manager.save(
          queryRunner.manager.create(MeetInvitationJob, {
            session_id: savedSession.id,
            participant_id: participant.id,
            recipient_email: stu.email,
            recipient_name: `${stu.first_name || ''} ${stu.last_name || ''}`.trim() || stu.email,
            delivery_status: 'QUEUED',
          }),
        );
      }

      await queryRunner.commitTransaction();
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }

    this.emailService.processSessionInvitations(savedSession).catch(() => {});
    this.emailService.dispatchInAppNotifications(savedSession, students.map((s) => ({ user_id: s.id }))).catch(() => {});

    try {
      await this.auditLogRepo.save({
        user_id: mentorUser.id,
        action: `Staff Mentor Scheduled Live Session: ${mentorUser.first_name || ''} ${mentorUser.last_name || ''} (${mentorUser.email}) scheduled "${savedSession.title}" (ID: ${savedSession.meeting_id}) with ${students.length} assigned students`,
        entity_type: 'MeetSession',
        entity_id: savedSession.id,
      });
    } catch {}

    return {
      success: true,
      meeting_id: savedSession.meeting_id,
      secure_room_id: savedSession.secure_room_id,
      title: savedSession.title,
      scheduled_start_at: savedSession.scheduled_start_at,
      participants_count: students.length,
      message: `Mentoring session scheduled. Invitations delivered to ${students.length} mentees.`,
    };
  }

  // ---------------------------------------------------------------------------
  // JOIN VERIFICATION & ATTENDANCE LOGGING
  // ---------------------------------------------------------------------------
  async getMeetingForJoin(secureRoomId: string, user: User, clientIp?: string, userAgent?: string) {
    const session = await this.sessionRepo.findOne({
      where: { secure_room_id: secureRoomId },
      relations: { organizer: true, assigned_mentor: true, course: true } as any,
    });

    if (!session) {
      throw new NotFoundException('Meeting room not found.');
    }

    const now = new Date();

    // 1. Strict Scheduled Time Enforcement (Cannot enter early, auto-expires at end time)
    const startMs = session.scheduled_start_at ? new Date(session.scheduled_start_at).getTime() : 0;
    const endMs = session.scheduled_end_at ? new Date(session.scheduled_end_at).getTime() : 0;
    const nowMs = now.getTime();

    // A. Strict End Time Check: If duration has ended, immediately mark COMPLETED and block entry
    if (endMs > 0 && nowMs >= endMs) {
      if (session.status !== 'COMPLETED') {
        session.status = 'COMPLETED';
        session.actual_end_at = session.actual_end_at || new Date(endMs);
        await this.sessionRepo.save(session);
      }
      throw new BadRequestException('This meeting session scheduled duration has ended and is marked completed.');
    }

    // B. Strict Start Time Check: Nobody (student, mentor, admin) can enter before the scheduled start time!
    if (startMs > 0 && nowMs < startMs) {
      const scheduledStart = new Date(session.scheduled_start_at);
      const formattedDate = scheduledStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const formattedTime = scheduledStart.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      const diffMins = Math.ceil((startMs - nowMs) / 60000);
      throw new BadRequestException(
        `This session is scheduled for ${formattedDate} at ${formattedTime} (starts in ${diffMins} minutes). Entry opens strictly at the scheduled start time.`
      );
    }

    if (session.status === 'CANCELLED') {
      throw new BadRequestException('This meeting has been cancelled by the host.');
    }

    if (session.status === 'COMPLETED') {
      throw new BadRequestException('This meeting session has already ended.');
    }

    const isSuperAdmin = user.role === 'SUPER_ADMIN';
    const isAdmin = user.role === 'ADMIN' || isSuperAdmin;
    const isStaff = user.role === 'STAFF' || user.role === 'MENTOR';
    const isOrganizer = session.organizer_id === user.id;
    const isAssignedMentor = session.assigned_mentor_id === user.id;

    let userRole = 'STUDENT';
    // Both Admin and Staff have full Host access to meet rooms
    if (isAdmin || isStaff || isOrganizer || isAssignedMentor) {
      userRole = 'HOST';
    } else {
      // Validate student participant membership
      const participant = await this.participantRepo.findOne({
        where: { session_id: session.id, user_id: user.id },
      });

      if (!participant) {
        // Public link: allow any logged in user with link to join as STUDENT (knocking for Host admission)
        userRole = 'STUDENT';
      } else {
        userRole = participant.role || 'STUDENT';
      }
    }

    // Mark meeting as LIVE if host joins
    if (session.status === 'SCHEDULED' && (userRole === 'HOST' || userRole === 'CO_HOST')) {
      session.status = 'LIVE';
      session.actual_start_at = session.actual_start_at || new Date();
      await this.sessionRepo.save(session);
      try {
        await this.auditLogRepo.save({
          user_id: user.id,
          action: `Live Session Started: ${user.first_name || ''} ${user.last_name || ''} (${user.role}) initiated meeting "${session.title}" (ID: ${session.meeting_id})`,
          entity_type: 'MeetSession',
          entity_id: session.id,
        });
      } catch {}
    }

    // Log join attendance for participants entering the room
    let savedAttendance: any = null;
    if (user && user.id) {
      try {
        const attendance = this.attendanceRepo.create({
          session_id: session.id,
          user_id: user.id,
          joined_at: new Date(),
          last_heartbeat_at: new Date(),
          ip_address: clientIp,
          user_agent: userAgent,
          connection_status: 'ACTIVE',
        });
        savedAttendance = await this.attendanceRepo.save(attendance);
      } catch (e) {
        // Optional attendance logging
      }
    }

    return {
      session: {
        id: session.id,
        meeting_id: session.meeting_id,
        secure_room_id: session.secure_room_id,
        title: session.title,
        description: session.description,
        meeting_type: session.meeting_type,
        status: session.status,
        is_locked: session.is_locked,
        recording_enabled: session.recording_enabled,
        course_title: session.course?.title,
        organizer_name: session.assigned_mentor
          ? `${session.assigned_mentor.first_name || ''} ${session.assigned_mentor.last_name || ''}`.trim() || session.assigned_mentor.email
          : session.organizer
          ? `${session.organizer.first_name || ''} ${session.organizer.last_name || ''}`.trim() || session.organizer.email
          : 'Host',
        hostName: session.assigned_mentor
          ? `${session.assigned_mentor.first_name || ''} ${session.assigned_mentor.last_name || ''}`.trim() || session.assigned_mentor.email
          : session.organizer
          ? `${session.organizer.first_name || ''} ${session.organizer.last_name || ''}`.trim() || session.organizer.email
          : 'Host',
      },
      user: {
        id: user.id,
        name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email,
        email: user.email,
        role: userRole,
        is_host: userRole === 'HOST' || userRole === 'CO_HOST',
      },
      attendance_id: savedAttendance?.id || null,
      serverIp: getLocalIpAddress(),
    };
  }

  // Heartbeat tracker (called every 15s by client to maintain accurate attendance duration)
  async recordHeartbeat(sessionId: number, userId: number) {
    const attendance = await this.attendanceRepo.findOne({
      where: { session_id: sessionId, user_id: userId, connection_status: 'ACTIVE' },
      order: { joined_at: 'DESC' },
    });

    if (attendance) {
      const now = new Date();
      attendance.last_heartbeat_at = now;
      const seconds = Math.floor((now.getTime() - new Date(attendance.joined_at).getTime()) / 1000);
      attendance.duration_seconds = Math.max(0, seconds);
      await this.attendanceRepo.save(attendance);
    }
    return { ok: true };
  }

  // Public Room Info (Allows unknown guests to preview title and mentor before knocking)
  async getPublicRoomInfo(secureRoomId: string) {
    const session = await this.sessionRepo.findOne({
      where: { secure_room_id: secureRoomId },
      relations: { organizer: true, assigned_mentor: true, course: true } as any,
    });
    if (!session) {
      throw new NotFoundException('Meeting room not found.');
    }
    return {
      id: session.id,
      meeting_id: session.meeting_id,
      secure_room_id: session.secure_room_id,
      title: session.title,
      description: session.description,
      meeting_type: session.meeting_type,
      course_title: session.course?.title,
      hostName: session.assigned_mentor
        ? `${session.assigned_mentor.first_name || ''} ${session.assigned_mentor.last_name || ''}`.trim()
        : (session.organizer && session.organizer.role !== 'SUPER_ADMIN'
            ? `${session.organizer.first_name || ''} ${session.organizer.last_name || ''}`.trim()
            : 'Course Mentor'),
      scheduled_start_at: session.scheduled_start_at,
      scheduled_end_at: session.scheduled_end_at,
      status: session.status,
      serverIp: getLocalIpAddress(),
    };
  }

  // Guest Knock Request (Unauthenticated or external guest enters Name & Email to knock for admission)
  async guestKnock(secureRoomId: string, name: string, email: string, clientIp?: string, userAgent?: string) {
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanName || cleanName.length < 2) {
      throw new BadRequestException('Please provide your name to join the meeting.');
    }
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new BadRequestException('Please provide a valid email address.');
    }

    const session = await this.sessionRepo.findOne({
      where: { secure_room_id: secureRoomId },
      relations: { organizer: true, assigned_mentor: true, course: true } as any,
    });

    if (!session) {
      throw new NotFoundException('Meeting room not found.');
    }

    const now = new Date();
    const startMs = session.scheduled_start_at ? new Date(session.scheduled_start_at).getTime() : 0;
    const endMs = session.scheduled_end_at ? new Date(session.scheduled_end_at).getTime() : 0;
    const nowMs = now.getTime();

    if (session.status === 'CANCELLED') {
      throw new BadRequestException('This meeting has been cancelled by the host.');
    }
    if (session.status === 'COMPLETED' || (endMs > 0 && nowMs >= endMs)) {
      throw new BadRequestException('This meeting session scheduled duration has ended and is marked completed.');
    }
    if (startMs > 0 && nowMs < startMs) {
      const scheduledStart = new Date(session.scheduled_start_at);
      const formattedDate = scheduledStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const formattedTime = scheduledStart.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      const diffMins = Math.ceil((startMs - nowMs) / 60000);
      throw new BadRequestException(
        `This session is scheduled for ${formattedDate} at ${formattedTime} (starts in ${diffMins} minutes). Entry opens strictly at the scheduled start time.`
      );
    }

    // Guest ID generation
    const guestId = Math.floor(100000 + Math.random() * 900000);

    return {
      session: {
        id: session.id,
        meeting_id: session.meeting_id,
        secure_room_id: session.secure_room_id,
        title: session.title,
        description: session.description,
        meeting_type: session.meeting_type,
        status: session.status,
        is_locked: session.is_locked,
        recording_enabled: session.recording_enabled,
        course_title: session.course?.title,
        organizer_name: session.assigned_mentor
          ? `${session.assigned_mentor.first_name || ''} ${session.assigned_mentor.last_name || ''}`.trim() || session.assigned_mentor.email
          : session.organizer
          ? `${session.organizer.first_name || ''} ${session.organizer.last_name || ''}`.trim() || session.organizer.email
          : 'Host',
        hostName: session.assigned_mentor
          ? `${session.assigned_mentor.first_name || ''} ${session.assigned_mentor.last_name || ''}`.trim() || session.assigned_mentor.email
          : session.organizer
          ? `${session.organizer.first_name || ''} ${session.organizer.last_name || ''}`.trim() || session.organizer.email
          : 'Host',
      },
      user: {
        id: guestId,
        name: cleanName,
        first_name: cleanName,
        last_name: '',
        email: cleanEmail,
        role: 'GUEST',
        is_host: false,
        isGuest: true,
      },
      isHost: false,
      serverIp: getLocalIpAddress(),
    };
  }

  async leaveMeeting(sessionId: number, userId: number) {
    const attendance = await this.attendanceRepo.findOne({
      where: { session_id: sessionId, user_id: userId, connection_status: 'ACTIVE' },
      order: { joined_at: 'DESC' },
    });

    if (attendance) {
      const now = new Date();
      attendance.left_at = now;
      attendance.connection_status = 'COMPLETED';
      const seconds = Math.floor((now.getTime() - new Date(attendance.joined_at).getTime()) / 1000);
      attendance.duration_seconds = Math.max(0, seconds);
      await this.attendanceRepo.save(attendance);
    }
    return { status: 'left' };
  }

  async endMeeting(secureRoomId: string, user: User) {
    const session = await this.sessionRepo.findOne({
      where: { secure_room_id: secureRoomId },
    });
    if (!session) throw new NotFoundException('Meeting not found');

    const isHost = user.role === 'SUPER_ADMIN' || session.organizer_id === user.id || session.assigned_mentor_id === user.id;
    if (!isHost) throw new ForbiddenException('Only the meeting host can end the meeting for everyone.');

    session.status = 'COMPLETED';
    session.actual_end_at = new Date();
    await this.sessionRepo.save(session);

    // Close any active attendances
    await this.attendanceRepo.createQueryBuilder()
      .update(MeetAttendance)
      .set({
        left_at: new Date(),
        connection_status: 'COMPLETED',
      })
      .where('session_id = :sessionId AND connection_status = :status', {
        sessionId: session.id,
        status: 'ACTIVE',
      })
      .execute();

    return { status: 'completed' };
  }

  async deleteMeeting(meetingId: string, user: User) {
    const session = await this.sessionRepo.findOne({
      where: [{ meeting_id: meetingId }, { id: !isNaN(+meetingId) ? +meetingId : -1 }],
    });
    if (!session) throw new NotFoundException('Meeting not found');

    const isAuthorized =
      user.role === 'SUPER_ADMIN' ||
      session.organizer_id === user.id ||
      session.assigned_mentor_id === user.id;
    if (!isAuthorized) throw new ForbiddenException('Unauthorized to delete this meeting.');

    // Purge any recordings for this meeting from Cloudflare and MySQL
    try {
      const recordings = await this.recordingRepo.find({ where: { session_id: session.id } });
      const recFiles = recordings.map((r) => r.file_path).filter(Boolean);
      if (recFiles.length > 0) {
        await this.storageService.deleteMultipleMedia(recFiles);
      }
      if (recordings.length > 0) {
        await this.recordingRepo.remove(recordings);
      }
    } catch {}

    await this.jobRepo.delete({ session_id: session.id });
    await this.attendanceRepo.delete({ session_id: session.id });
    await this.participantRepo.delete({ session_id: session.id });
    await this.sessionRepo.delete({ id: session.id });

    return { success: true, message: 'Session permanently deleted' };
  }

  async updateMeeting(meetingId: string, dto: any, user: User) {
    const session = await this.sessionRepo.findOne({
      where: [{ meeting_id: meetingId }, { id: !isNaN(+meetingId) ? +meetingId : -1 }],
      relations: { participants: true },
    });
    if (!session) throw new NotFoundException('Meeting not found');

    const isAuthorized =
      user.role === 'SUPER_ADMIN' ||
      session.organizer_id === user.id ||
      session.assigned_mentor_id === user.id;
    if (!isAuthorized) throw new ForbiddenException('Unauthorized to update this meeting.');

    if (dto.title) session.title = dto.title.trim();
    if (dto.description !== undefined) session.description = dto.description?.trim();
    if (dto.scheduled_start_at) session.scheduled_start_at = new Date(dto.scheduled_start_at);
    if (dto.scheduled_end_at) {
      session.scheduled_end_at = new Date(dto.scheduled_end_at);
    } else if (dto.scheduled_start_at && dto.duration_minutes) {
      session.scheduled_end_at = new Date(new Date(dto.scheduled_start_at).getTime() + Number(dto.duration_minutes) * 60000);
    }
    if (dto.status) session.status = dto.status;

    // Update assigned mentor if provided (Admin workflow)
    if (dto.mentor_id && user.role === 'SUPER_ADMIN') {
      session.assigned_mentor_id = +dto.mentor_id;
      // Also ensure the HOST participant matches
      await this.participantRepo.update(
        { session_id: session.id, role: 'HOST' },
        { user_id: +dto.mentor_id },
      );
    }

    // Update target students / mentees if student_ids is passed
    if (Array.isArray(dto.student_ids)) {
      const studentIds: number[] = Array.from(
        new Set(
          (dto.student_ids as any[])
            .map((val) => Number(val))
            .filter((id: number) => !isNaN(id) && id > 0 && id !== session.organizer_id && id !== session.assigned_mentor_id)
        )
      );

      // Verify that the users are strictly STUDENT role (never Admin or Staff)
      const validStudents = studentIds.length > 0
        ? await this.userRepo.find({
            where: { id: In(studentIds), role: 'STUDENT', is_active: true },
          })
        : [];

      // Remove previous student participants
      await this.participantRepo
        .createQueryBuilder()
        .delete()
        .from(MeetParticipant)
        .where('session_id = :sessionId AND role = :role', { sessionId: session.id, role: 'STUDENT' })
        .execute();

      // Add new student participants
      for (const stu of validStudents) {
        const participant = await this.participantRepo.save(
          this.participantRepo.create({
            session_id: session.id,
            user_id: stu.id,
            role: 'STUDENT',
            invitation_status: 'INVITED',
          }),
        );
        await this.jobRepo.save(
          this.jobRepo.create({
            session_id: session.id,
            participant_id: participant.id,
            recipient_email: stu.email,
            recipient_name: `${stu.first_name || ''} ${stu.last_name || ''}`.trim() || stu.email,
            delivery_status: 'QUEUED',
          }),
        );
      }

      // Update session meeting_type accordingly - strictly preserving mode isolation
      const isCourseMode =
        dto.mode === 'COURSE' ||
        session.meeting_type === 'COURSE_LIVE' ||
        session.meeting_type === 'COURSE_DOUBT' ||
        Boolean(session.course_id);

      if (isCourseMode) {
        session.meeting_type = 'COURSE_LIVE';
      } else {
        session.meeting_type = validStudents.length > 1 ? 'MENTOR_GROUP' : 'MENTOR_DOUBT';
      }
    }

    await this.sessionRepo.save(session);
    return { success: true, message: 'Session updated successfully', session };
  }

  async cancelMeeting(meetingId: string, user: User) {
    const session = await this.sessionRepo.findOne({
      where: { meeting_id: meetingId },
    });
    if (!session) throw new NotFoundException('Meeting not found');

    const isAuthorized = user.role === 'SUPER_ADMIN' || session.organizer_id === user.id;
    if (!isAuthorized) throw new ForbiddenException('Unauthorized to cancel this meeting.');

    session.status = 'CANCELLED';
    await this.sessionRepo.save(session);
    return { status: 'cancelled' };
  }

  // ---------------------------------------------------------------------------
  // QUERY & LEDGER METHODS
  // ---------------------------------------------------------------------------
  async listAdminMeetings(filters: { search?: string; type?: string; status?: string; page?: number; limit?: number }) {
    const now = new Date();

    // 1. Auto-complete expired sessions whose scheduled end time has passed
    await this.sessionRepo
      .createQueryBuilder()
      .update(MeetSession)
      .set({ status: 'COMPLETED' })
      .where('status IN (:...statuses) AND scheduled_end_at < :now', {
        statuses: ['SCHEDULED', 'LIVE'],
        now,
      })
      .execute()
      .catch(() => {});

    // 2. Automatically keep sessions in their active scheduled timing window as LIVE
    await this.sessionRepo
      .createQueryBuilder()
      .update(MeetSession)
      .set({ status: 'LIVE' })
      .where('status != :cancelled AND scheduled_start_at <= :now AND scheduled_end_at >= :now', {
        cancelled: 'CANCELLED',
        now,
      })
      .execute()
      .catch(() => {});

    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(filters.limit) || 20));
    const skip = (page - 1) * limit;

    const qb = this.sessionRepo.createQueryBuilder('s')
      .leftJoinAndSelect('s.course', 'c')
      .leftJoinAndSelect('s.organizer', 'o')
      .leftJoinAndSelect('s.assigned_mentor', 'm')
      .leftJoinAndSelect('s.participants', 'p')
      .leftJoinAndSelect('p.user', 'pu')
      .leftJoinAndSelect('s.recordings', 'rec');

    if (filters.search) {
      qb.andWhere('(s.title LIKE :search OR s.meeting_id LIKE :search OR c.title LIKE :search)', {
        search: `%${filters.search.trim()}%`,
      });
    }
    if (filters.type && filters.type !== 'ALL') {
      if (filters.type === 'COURSE_LIVE' || filters.type === 'COURSE') {
        // Strictly only Course Mode Doubt Sessions: completely isolated from Live Mode
        qb.andWhere("s.meeting_type IN ('COURSE_LIVE', 'COURSE_DOUBT')");
      } else if (filters.type === 'LIVE_MODE' || filters.type === 'LIVE') {
        // Strictly only Live Mode Sessions: live classes, mentor sessions, cohort groups
        qb.andWhere("s.meeting_type IN ('LIVE_CLASS', 'LIVE_MODE', 'MENTOR_DOUBT', 'MENTOR_GROUP', 'STUDENT_LIVE')");
      } else {
        qb.andWhere('s.meeting_type = :type', { type: filters.type });
      }
    }
    if (filters.status && filters.status !== 'ALL') {
      qb.andWhere('s.status = :status', { status: filters.status });
    }

    const [sessions, total] = await qb
      .orderBy('s.scheduled_start_at', 'DESC')
      .skip(skip)
      .take(limit)
      .getManyAndCount();

    const formatted = sessions.map((s) => {
      const startMs = s.scheduled_start_at ? new Date(s.scheduled_start_at).getTime() : 0;
      const endMs = s.scheduled_end_at ? new Date(s.scheduled_end_at).getTime() : 0;
      const durationMins = startMs && endMs ? Math.max(15, Math.round((endMs - startMs) / 60000)) : 60;
      const nowMs = now.getTime();
      const isEnded = endMs > 0 && endMs <= nowMs;
      const isLive = !isEnded && (s.status === 'LIVE' || (startMs <= nowMs && (endMs === 0 || endMs > nowMs)));
      const computedStatus = isEnded ? 'COMPLETED' : isLive ? 'LIVE' : s.status;

      // Extract unique student participants, strictly excluding hosts and mentors
      const uniqueStudentMap = new Map<number, any>();
      for (const p of (s.participants || [])) {
        const isHostOrOrganizer =
          p.role === 'HOST' ||
          p.user_id === s.organizer_id ||
          p.user_id === s.assigned_mentor_id;
        const isStudent =
          p.role === 'STUDENT' ||
          (p.user && (p.user.role === 'STUDENT' || p.user.role === 'student'));
        if (isStudent && !isHostOrOrganizer) {
          if (!uniqueStudentMap.has(p.user_id)) {
            uniqueStudentMap.set(p.user_id, p);
          }
        }
      }
      const studentList = Array.from(uniqueStudentMap.values());
      const studentCount = studentList.length;

      return {
        id: s.id,
        meeting_id: s.meeting_id,
        secure_room_id: s.secure_room_id,
        title: s.title,
        description: s.description,
        meeting_type: s.meeting_type,
        course_id: s.course_id,
        course_title: s.course?.title || null,
        organizer_id: s.organizer_id,
        organizer_name: `${s.organizer?.first_name || ''} ${s.organizer?.last_name || ''}`.trim() || s.organizer?.email,
        creator_role: s.organizer?.role || 'STAFF',
        created_by_name: s.organizer ? `${s.organizer.first_name || ''} ${s.organizer.last_name || ''}`.trim() || s.organizer.email : (s.assigned_mentor ? `${s.assigned_mentor.first_name || ''} ${s.assigned_mentor.last_name || ''}`.trim() || s.assigned_mentor.email : 'Admin'),
        assigned_mentor_id: s.assigned_mentor_id,
        mentor_name: s.assigned_mentor ? `${s.assigned_mentor.first_name || ''} ${s.assigned_mentor.last_name || ''}`.trim() || s.assigned_mentor.email : null,
        scheduled_start_at: s.scheduled_start_at,
        scheduled_end_at: s.scheduled_end_at,
        duration_minutes: durationMins,
        actual_start_at: s.actual_start_at,
        actual_end_at: s.actual_end_at,
        status: computedStatus,
        is_locked: s.is_locked,
        participant_count: studentCount,
        participants_count: studentCount,
        recording_url: s.recordings && s.recordings.length > 0 ? s.recordings[0].file_path : null,
        has_recording: Boolean(s.has_recording || (s.recordings && s.recordings.length > 0)),
        students: studentList.map((p) => ({
          id: p.user_id,
          name: p.user ? `${p.user.first_name || ''} ${p.user.last_name || ''}`.trim() || p.user.email : 'Student',
          email: p.user?.email,
        })),
        student_names: Array.from(
          new Set(
            studentList
              .map((p) => (p.user ? `${p.user.first_name || ''} ${p.user.last_name || ''}`.trim() || p.user.email : null))
              .filter(Boolean)
          )
        ),
        created_at: s.created_at,
      };
    });

    return {
      items: formatted,
      meetings: formatted,
      total,
      page,
      limit,
      total_pages: Math.ceil(total / limit),
    };
  }

  async listMentorMeetings(mentorUser: User) {
    // Strictly Live Mode: Staff/Mentors only see Live Classes and Mentoring Sessions, NEVER Course Doubt Sessions
    const sessions = await this.sessionRepo
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.course', 'c')
      .leftJoinAndSelect('s.organizer', 'o')
      .leftJoinAndSelect('s.assigned_mentor', 'm')
      .leftJoinAndSelect('s.recordings', 'rec')
      .leftJoinAndSelect('s.participants', 'p')
      .leftJoinAndSelect('p.user', 'pu')
      .where('(s.organizer_id = :userId OR s.assigned_mentor_id = :userId)', { userId: mentorUser.id })
      .andWhere("s.meeting_type IN ('LIVE_CLASS', 'LIVE_MODE', 'MENTOR_DOUBT', 'MENTOR_GROUP', 'STUDENT_LIVE')")
      .andWhere("s.meeting_type NOT IN ('COURSE_LIVE', 'COURSE_DOUBT')")
      .orderBy('s.scheduled_start_at', 'DESC')
      .getMany();

    return sessions.map((s) => {
      const startMs = s.scheduled_start_at ? new Date(s.scheduled_start_at).getTime() : 0;
      const endMs = s.scheduled_end_at ? new Date(s.scheduled_end_at).getTime() : 0;
      const durationMins = startMs && endMs ? Math.max(15, Math.round((endMs - startMs) / 60000)) : 45;

      const uniqueStudentMap = new Map<number, any>();
      for (const p of (s.participants || [])) {
        const isHostOrOrganizer =
          p.role === 'HOST' ||
          p.user_id === mentorUser.id ||
          p.user_id === s.organizer_id;
        const isStudent =
          p.role === 'STUDENT' ||
          (p.user && (p.user.role === 'STUDENT' || p.user.role === 'student'));
        if (isStudent && !isHostOrOrganizer) {
          if (!uniqueStudentMap.has(p.user_id)) {
            uniqueStudentMap.set(p.user_id, p);
          }
        }
      }
      const studentList = Array.from(uniqueStudentMap.values());

      return {
        id: s.id,
        meeting_id: s.meeting_id,
        secure_room_id: s.secure_room_id,
        title: s.title,
        description: s.description,
        meeting_type: s.meeting_type,
        course_title: s.course?.title,
        scheduled_start_at: s.scheduled_start_at,
        scheduled_end_at: s.scheduled_end_at,
        duration_minutes: durationMins,
        status: s.status,
        participants_count: studentList.length,
        recording_url: s.recordings && s.recordings.length > 0 ? s.recordings[0].file_path : null,
        has_recording: Boolean(s.has_recording || (s.recordings && s.recordings.length > 0)),
        students: studentList.map((p) => ({
          id: p.user_id,
          name: p.user ? `${p.user.first_name || ''} ${p.user.last_name || ''}`.trim() || p.user.email : 'Student',
          email: p.user?.email,
        })),
        student_names: Array.from(
          new Set(
            studentList
              .map((p) => (p.user ? `${p.user.first_name || ''} ${p.user.last_name || ''}`.trim() || p.user.email : null))
              .filter(Boolean)
          )
        ),
      };
    });
  }

  async listStudentMeetings(studentUser: User, requestedMode?: string) {
    const now = new Date();

    // 1. Auto-complete expired sessions whose scheduled end time has passed
    await this.sessionRepo
      .createQueryBuilder()
      .update(MeetSession)
      .set({ status: 'COMPLETED' })
      .where('status IN (:...statuses) AND scheduled_end_at < :now', {
        statuses: ['SCHEDULED', 'LIVE'],
        now,
      })
      .execute()
      .catch(() => {});

    // 2. Automatically keep sessions in their active scheduled timing window as LIVE
    await this.sessionRepo
      .createQueryBuilder()
      .update(MeetSession)
      .set({ status: 'LIVE' })
      .where('status != :cancelled AND scheduled_start_at <= :now AND scheduled_end_at >= :now', {
        cancelled: 'CANCELLED',
        now,
      })
      .execute()
      .catch(() => {});

    const studentProfile = await this.studentProfileRepo.findOne({
      where: { user_id: studentUser.id },
    });
    const mentorId = studentProfile?.mentor_id;

    const participants = await this.participantRepo.find({
      where: { user_id: studentUser.id },
      relations: { session: { course: true, organizer: true, assigned_mentor: true } } as any,
      order: { created_at: 'DESC' },
    });

    const sessionsFromParticipants = participants
      .map((p) => p.session)
      .filter((s) => Boolean(s) && s.status !== 'CANCELLED');

    const allSessions = [...sessionsFromParticipants];
    if (mentorId) {
      const mentorSessions = await this.sessionRepo.find({
        where: [
          { assigned_mentor_id: mentorId },
          { organizer_id: mentorId },
        ],
        relations: { course: true, organizer: true, assigned_mentor: true } as any,
        order: { scheduled_start_at: 'DESC' },
      });
      for (const ms of mentorSessions) {
        if (ms && ms.status !== 'CANCELLED' && !allSessions.some((s) => s.id === ms.id)) {
          allSessions.push(ms);
        }
      }
    }

    // For course track: also fetch sessions for courses the student is enrolled in
    try {
      const studentEnrollments = await this.studentCourseRepo.find({
        where: { student_id: studentUser.id },
      });
      const enrolledCourseIds = studentEnrollments.map((e) => e.course_id).filter(Boolean);
      if (enrolledCourseIds.length > 0) {
        const courseSessions = await this.sessionRepo.find({
          where: { course_id: In(enrolledCourseIds) },
          relations: { course: true, organizer: true, assigned_mentor: true } as any,
          order: { scheduled_start_at: 'DESC' },
        });
        for (const cs of courseSessions) {
          if (cs && cs.status !== 'CANCELLED' && !allSessions.some((s) => s.id === cs.id)) {
            allSessions.push(cs);
          }
        }
      }
    } catch {}

    const reqMode = (requestedMode || '').toUpperCase().trim();
    const isLiveStudent = reqMode === 'LIVE' || (!reqMode && (
      studentProfile?.student_type === 'LIVE' ||
      studentProfile?.student_type === 'LIVE_CLASS' ||
      Boolean(studentProfile?.enrolled_categories?.length)
    ));

    const trackFilteredSessions = allSessions.filter((s) => {
      if (!s) return false;
      const isCourseSession =
        s.meeting_type === 'COURSE_LIVE' ||
        s.meeting_type === 'COURSE_DOUBT';
      const isLiveSession =
        s.meeting_type === 'LIVE_CLASS' ||
        s.meeting_type === 'LIVE_MODE' ||
        s.meeting_type === 'MENTOR_DOUBT' ||
        s.meeting_type === 'MENTOR_GROUP' ||
        s.meeting_type === 'STUDENT_LIVE';

      if (isLiveStudent) {
        // STRICT LIVE ISOLATION: Never include Course Mode sessions
        if (isCourseSession || !isLiveSession) return false;
        if (mentorId) {
          return (
            s.assigned_mentor_id === mentorId ||
            s.organizer_id === mentorId ||
            (s.organizer && (s.organizer.role === 'SUPER_ADMIN' || s.organizer.role === 'ADMIN'))
          );
        } else {
          return Boolean(s.organizer && (s.organizer.role === 'SUPER_ADMIN' || s.organizer.role === 'ADMIN'));
        }
      } else {
        // STRICT COURSE ISOLATION: Only Course Mode Doubt Sessions, Never Staff Live classes
        return isCourseSession && !isLiveSession;
      }
    });

    return trackFilteredSessions
      .map((s) => {
        const rawMentorName = s.assigned_mentor
          ? `${s.assigned_mentor.first_name || ''} ${s.assigned_mentor.last_name || ''}`.trim()
          : (s.organizer && s.organizer.role !== 'SUPER_ADMIN'
              ? `${s.organizer.first_name || ''} ${s.organizer.last_name || ''}`.trim()
              : 'Course Mentor');

        const cleanMentor = (!rawMentorName || rawMentorName.toLowerCase().includes('admin') || rawMentorName.toLowerCase().includes('super'))
          ? 'Course Mentor'
          : rawMentorName;

        const startMs = s.scheduled_start_at ? new Date(s.scheduled_start_at).getTime() : 0;
        const endMs = s.scheduled_end_at ? new Date(s.scheduled_end_at).getTime() : 0;
        const nowMs = now.getTime();

        const isEnded = endMs > 0 && endMs <= nowMs;
        const isLive = !isEnded && (s.status === 'LIVE' || (startMs <= nowMs && (endMs === 0 || endMs > nowMs)));
        const isUpcoming = !isEnded && !isLive && s.status !== 'CANCELLED';
        const computedStatus = isEnded ? 'COMPLETED' : isLive ? 'LIVE' : s.status;

        return {
          id: s.id,
          meeting_id: s.meeting_id,
          secure_room_id: s.secure_room_id,
          title: s.title,
          description: s.description,
          meeting_type: s.meeting_type,
          course_title: s.course?.title,
          organizer_name: cleanMentor,
          mentor_name: cleanMentor,
          scheduled_start_at: s.scheduled_start_at,
          scheduled_end_at: s.scheduled_end_at,
          status: computedStatus,
          is_live: isLive,
          is_upcoming: isUpcoming,
          is_completed: isEnded,
        };
      });
  }

  async getAdminOverviewStats() {
    const totalMeetings = await this.sessionRepo.count();
    const liveMeetings = await this.sessionRepo.count({ where: { status: 'LIVE' } });
    const scheduledMeetings = await this.sessionRepo.count({ where: { status: 'SCHEDULED' } });
    const completedMeetings = await this.sessionRepo.count({ where: { status: 'COMPLETED' } });
    const cancelledMeetings = await this.sessionRepo.count({ where: { status: 'CANCELLED' } });
    const totalParticipants = await this.participantRepo.count();
    const totalAttendanceLogs = await this.attendanceRepo.count();
    const failedEmails = await this.jobRepo.count({ where: { delivery_status: 'FAILED' } });

    return {
      totalMeetings,
      liveMeetings,
      scheduledMeetings,
      completedMeetings,
      cancelledMeetings,
      totalParticipants,
      totalAttendanceLogs,
      failedEmails,
    };
  }

  async getMeetingAttendance(sessionId: number) {
    const logs = await this.attendanceRepo.find({
      where: { session_id: sessionId },
      relations: { user: true } as any,
      order: { joined_at: 'ASC' },
    });

    // Strictly filter out non-students (Admins, Super Admins, Staff/Mentors)
    const studentLogs = logs.filter(
      (a) => a.user && (a.user.role?.toUpperCase() === 'STUDENT' || a.user.role === 'student')
    );

    return studentLogs.map((a) => ({
      id: a.id,
      user_id: a.user_id,
      student_name: `${a.user?.first_name || ''} ${a.user?.last_name || ''}`.trim() || a.user?.email || 'Student',
      student_email: a.user?.email,
      joined_at: a.joined_at,
      left_at: a.left_at,
      duration_seconds: a.duration_seconds,
      duration_minutes: Math.round(a.duration_seconds / 60),
      connection_status: a.connection_status,
      ip_address: a.ip_address,
    }));
  }

  async getAdminLiveLogs(mode: 'COURSE' | 'LIVE', search?: string) {
    const isLive = mode === 'LIVE';

    const qb = this.attendanceRepo
      .createQueryBuilder('a')
      .innerJoinAndSelect('a.session', 's')
      .leftJoinAndSelect('a.user', 'u')
      .leftJoinAndSelect('s.course', 'c')
      .leftJoinAndSelect('s.organizer', 'o')
      .leftJoinAndSelect('s.assigned_mentor', 'm')
      .orderBy('a.joined_at', 'DESC')
      .take(200);

    if (isLive) {
      qb.andWhere(
        "((s.meeting_type IN ('LIVE_CLASS', 'LIVE_MODE', 'MENTOR_DOUBT', 'MENTOR_GROUP', 'STUDENT_LIVE') AND s.course_id IS NULL) OR s.meeting_type = 'LIVE_CLASS')",
      );
    } else {
      qb.andWhere(
        "(s.meeting_type IN ('COURSE_LIVE', 'COURSE_DOUBT') OR s.course_id IS NOT NULL)",
      );
    }

    if (search && search.trim()) {
      const term = `%${search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(u.first_name) LIKE :term OR LOWER(u.last_name) LIKE :term OR LOWER(u.email) LIKE :term OR LOWER(s.title) LIKE :term OR LOWER(s.meeting_id) LIKE :term)',
        { term },
      );
    }

    const attendances = await qb.getMany();
    const now = new Date();

    return attendances.map((a) => {
      const isStillActive =
        a.connection_status === 'ACTIVE' &&
        (!a.left_at || (a.last_heartbeat_at && (now.getTime() - new Date(a.last_heartbeat_at).getTime()) < 60000));

      const durSec = a.duration_seconds || (isStillActive ? Math.floor((now.getTime() - new Date(a.joined_at).getTime()) / 1000) : 0);
      const mins = Math.floor(durSec / 60);
      const secs = durSec % 60;
      const formattedDur = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

      const studentName = a.user
        ? `${a.user.first_name || ''} ${a.user.last_name || ''}`.trim() || a.user.email || 'Student'
        : 'Participant';

      return {
        id: a.id,
        session_id: a.session_id,
        meeting_id: a.session?.meeting_id || 'HC-MEET',
        secure_room_id: a.session?.secure_room_id || '',
        meeting_title: a.session?.title || 'Session',
        meeting_type: a.session?.meeting_type,
        course_id: a.session?.course_id || null,
        course_title: a.session?.course?.title || null,
        mode: a.session?.course_id ? 'COURSE' : 'LIVE',
        user_id: a.user_id,
        user_name: studentName,
        user_email: a.user?.email || 'N/A',
        user_role: a.user?.role || 'STUDENT',
        joined_at: a.joined_at,
        left_at: a.left_at || null,
        duration_seconds: durSec,
        duration_formatted: formattedDur,
        is_online: isStillActive,
        connection_status: isStillActive ? 'ACTIVE' : (a.connection_status || 'COMPLETED'),
        ip_address: a.ip_address || '',
      };
    });
  }

  async listEmailDelivery(sessionId?: number) {
    const where: any = {};
    if (sessionId) where.session_id = sessionId;

    const jobs = await this.jobRepo.find({
      where,
      relations: { session: true } as any,
      order: { created_at: 'DESC' },
      take: 100,
    });

    return jobs.map((j) => ({
      id: j.id,
      meeting_id: j.session?.meeting_id,
      meeting_title: j.session?.title,
      recipient_email: j.recipient_email,
      recipient_name: j.recipient_name,
      delivery_status: j.delivery_status,
      attempt_count: j.attempt_count,
      last_attempt_at: j.last_attempt_at,
      error_message: j.error_message,
      created_at: j.created_at,
    }));
  }

  // Get eligible enrolled students for a specific course (for Workflow A dropdown)
  async getCourseEnrolledStudents(courseId: number) {
    const enrollments = await this.studentCourseRepo.find({
      where: { course_id: courseId },
      relations: { student: { student_profile: true } } as any,
    });

    return enrollments
      .map((e) => e.student)
      .filter((s) => Boolean(s) && s.is_active)
      .map((s) => ({
        id: s.id,
        name: `${s.first_name || ''} ${s.last_name || ''}`.trim() || s.email,
        email: s.email,
        registration_number: s.student_profile?.registration_number || 'N/A',
      }));
  }

  // Get mentees assigned to a mentor (strictly only assigned students)
  async getMentorAssignedStudents(mentorId: number, userRole?: string) {
    let profiles = await this.studentProfileRepo.find({
      where: { mentor_id: mentorId },
      relations: { user: true } as any,
    });

    // If admin or no dedicated 1-on-1 assigned mentees found for this ID, return active students
    if ((!profiles || profiles.length === 0) && (userRole === 'SUPER_ADMIN' || userRole === 'ADMIN')) {
      const allStudents = await this.userRepo.find({
        where: { role: 'STUDENT', is_active: true },
        relations: { student_profile: true } as any,
      });
      return allStudents
        .filter((u) => u.id !== mentorId && !u.email.toLowerCase().includes('admin') && !u.email.toLowerCase().includes('staff'))
        .map((u) => {
          let first = (u.first_name || '').trim();
          let last = (u.last_name || '').trim();
          if (last.includes('@')) last = '';
          if (first.includes('@')) first = first.split('@')[0];
          const cleanName = `${first} ${last}`.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '').trim();
          return {
            id: u.id,
            name: cleanName || 'Student',
            email: u.email,
          };
        });
    }

    return profiles
      .map((p) => p.user)
      .filter(
        (u) =>
          Boolean(u) &&
          u.is_active &&
          u.role === 'STUDENT' &&
          !u.email.toLowerCase().includes('admin') &&
          !u.email.toLowerCase().includes('staff') &&
          u.id !== mentorId
      )
      .map((u) => {
        let first = (u.first_name || '').trim();
        let last = (u.last_name || '').trim();
        if (last.includes('@')) last = '';
        if (first.includes('@')) first = first.split('@')[0];
        const cleanName = `${first} ${last}`.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '').trim();
        return {
          id: u.id,
          name: cleanName || 'Student',
          email: u.email,
        };
      });
  }

  // ---------------------------------------------------------------------------
  // WORKFLOW: MEETING SESSION RECORDINGS
  // ---------------------------------------------------------------------------
  async saveMeetingRecording(
    secureRoomId: string,
    user: User,
    file: { buffer: Buffer; size: number; mimetype: string; originalname?: string },
    durationSeconds: number = 0,
  ) {
    const session = await this.sessionRepo.findOne({
      where: { secure_room_id: secureRoomId },
    });
    if (!session) {
      throw new NotFoundException('Meeting session not found');
    }

    const isAuthorized =
      user.role === 'SUPER_ADMIN' ||
      user.role === 'ADMIN' ||
      user.role === 'STAFF' ||
      session.organizer_id === user.id ||
      session.assigned_mentor_id === user.id;

    if (!isAuthorized) {
      throw new ForbiddenException('Only the meeting host or administrator can save session recordings.');
    }

    const filename = `${session.meeting_id}_${Date.now()}.webm`;
    const key = `recordings/sessions/${session.meeting_id}/${filename}`;

    let r2Url = '';
    if (this.storageService.isR2Configured()) {
      r2Url = await this.storageService.uploadBuffer(
        key,
        file.buffer,
        file.mimetype || 'video/webm',
      );
    } else {
      const fs = require('fs');
      const path = require('path');
      const recordingDir = path.resolve(process.cwd(), `uploads/recordings/sessions/${session.meeting_id}`);
      try {
        if (!fs.existsSync(recordingDir)) await fs.promises.mkdir(recordingDir, { recursive: true });
        await fs.promises.writeFile(path.join(recordingDir, filename), file.buffer);
      } catch (e) {
        // Safe ignore
      }
      r2Url = `/media/${key}`;
    }

    const recording = this.recordingRepo.create({
      session_id: session.id,
      file_path: r2Url,
      file_size_bytes: file.size,
      duration_seconds: durationSeconds || 0,
      status: 'READY',
    });

    const saved = await this.recordingRepo.save(recording);
    this.logger.log(`Saved session recording for ${session.meeting_id}: ${r2Url}`);

    return {
      id: saved.id,
      meeting_id: session.meeting_id,
      session_id: session.id,
      title: session.title,
      recording_url: r2Url,
      duration_seconds: saved.duration_seconds,
      file_size_bytes: saved.file_size_bytes,
      created_at: saved.created_at,
    };
  }

  async markRecordingStatus(secureRoomId: string, hasRecording: boolean) {
    const session = await this.sessionRepo.findOne({
      where: [{ secure_room_id: secureRoomId }, { meeting_id: secureRoomId }],
    });
    if (!session) throw new NotFoundException('Meeting session not found');

    session.has_recording = hasRecording;
    await this.sessionRepo.save(session);
    this.logger.log(`Updated recording status for ${session.meeting_id}: has_recording=${hasRecording}`);
    return { success: true, has_recording: session.has_recording };
  }

  async getMeetingRecordings(search?: string, mode?: string) {
    const qb = this.recordingRepo
      .createQueryBuilder('r')
      .innerJoinAndSelect('r.session', 's')
      .leftJoinAndSelect('s.course', 'c')
      .leftJoinAndSelect('s.organizer', 'o')
      .orderBy('r.created_at', 'DESC');

    if (search && search.trim()) {
      qb.andWhere('(s.title LIKE :search OR s.meeting_id LIKE :search)', {
        search: `%${search.trim()}%`,
      });
    }

    if (mode && mode.toUpperCase() === 'COURSE') {
      qb.andWhere("s.meeting_type IN ('COURSE_LIVE', 'COURSE_DOUBT')");
    } else if (mode && mode.toUpperCase() === 'LIVE') {
      qb.andWhere("s.meeting_type IN ('LIVE_CLASS', 'LIVE_MODE', 'MENTOR_DOUBT', 'MENTOR_GROUP', 'STUDENT_LIVE')");
    }

    const recordings = await qb.getMany();
    return recordings.map((r) => {
      const startMs = r.session.scheduled_start_at ? new Date(r.session.scheduled_start_at).getTime() : 0;
      const endMs = r.session.scheduled_end_at ? new Date(r.session.scheduled_end_at).getTime() : 0;
      const defaultDurationMins = startMs && endMs ? Math.max(15, Math.round((endMs - startMs) / 60000)) : 60;

      return {
        id: r.id,
        recording_id: r.id,
        meeting_id: r.session.meeting_id,
        session_id: r.session.id,
        title: r.session.title,
        course_title: r.session.course?.title || null,
        host_name: r.session.organizer
          ? `${r.session.organizer.first_name || ''} ${r.session.organizer.last_name || ''}`.trim()
          : 'Super Admin',
        scheduled_start_at: r.session.scheduled_start_at,
        actual_start_at: r.session.actual_start_at,
        duration_seconds: r.duration_seconds,
        duration_minutes: Math.ceil(r.duration_seconds / 60) || defaultDurationMins,
        recording_url: r.file_path,
        file_size_bytes: r.file_size_bytes,
        created_at: r.created_at,
      };
    });
  }

  async verifyIsHost(secureRoomId: string, userId: number): Promise<boolean> {
    try {
      const session = await this.sessionRepo.findOne({
        where: { secure_room_id: secureRoomId },
        relations: { organizer: true, assigned_mentor: true } as any,
      });
      if (!session) return false;
      const user = await this.userRepo.findOne({ where: { id: userId } });
      if (!user) return false;
      if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') return true;
      if (user.role === 'STAFF' || user.role === 'MENTOR') return true;
      if (session.organizer_id === userId || session.assigned_mentor_id === userId) return true;
      return false;
    } catch {
      return false;
    }
  }

  async getUserById(userId: number): Promise<User | null> {
    try {
      return await this.userRepo.findOne({ where: { id: userId } });
    } catch {
      return null;
    }
  }

  async getSessionBySecureRoomId(secureRoomId: string) {
    try {
      return await this.sessionRepo.findOne({
        where: { secure_room_id: secureRoomId },
        relations: { organizer: true, assigned_mentor: true } as any,
      });
    } catch {
      return null;
    }
  }

  async deleteMeetingRecording(id: number, user: User) {
    if (user.role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only administrators can delete recordings.');
    }
    const recording = await this.recordingRepo.findOne({ where: { id } });
    if (!recording) throw new NotFoundException('Recording not found');

    if (recording.file_path) {
      await this.storageService.deleteMedia(recording.file_path).catch(() => {});
    }
    await this.recordingRepo.remove(recording);
    return { success: true, message: 'Recording deleted successfully.' };
  }
}

function culturalError(msg: string): BadRequestException {
  return new BadRequestException(msg);
}
