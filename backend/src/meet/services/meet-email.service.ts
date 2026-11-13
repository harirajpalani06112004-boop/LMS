import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MeetSession, MeetInvitationJob, Notification, User, PlatformSetting } from '../../entities';
import { EmailService } from '../../common/email.service';

@Injectable()
export class MeetEmailService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MeetEmailService.name);
  private reminderTimer: any = null;
  private sentReminders = new Set<string>();

  constructor(
    @InjectRepository(MeetInvitationJob)
    private jobRepo: Repository<MeetInvitationJob>,
    @InjectRepository(Notification)
    private notifRepo: Repository<Notification>,
    @InjectRepository(MeetSession)
    private sessionRepo: Repository<MeetSession>,
    @InjectRepository(PlatformSetting)
    private settingRepo: Repository<PlatformSetting>,
    private emailService: EmailService,
  ) {}

  onModuleInit() {
    this.reminderTimer = setInterval(() => {
      this.sendFiveMinuteReminders().catch((e) =>
        this.logger.error(`Error in sendFiveMinuteReminders loop: ${e.message}`),
      );
    }, 30000);
  }

  onModuleDestroy() {
    if (this.reminderTimer) {
      clearInterval(this.reminderTimer);
    }
  }

  /**
   * Process pending invitation email jobs for a given meeting session
   */
  async processSessionInvitations(session: MeetSession) {
    const jobs = await this.jobRepo.find({
      where: { session_id: session.id, delivery_status: 'QUEUED' },
    });

    if (jobs.length === 0) return;

    const frontendBase = process.env.FRONTEND_URL || 'http://localhost:3000';
    const joinUrl = `${frontendBase}/meet/room/${session.secure_room_id}`;
    const startFormatted = new Date(session.scheduled_start_at).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
    const endFormatted = new Date(session.scheduled_end_at).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const subject = `Hadescore Meet Invitation: ${session.title} [ID: ${session.meeting_id}]`;

    for (const job of jobs) {
      job.delivery_status = 'PROCESSING';
      job.attempt_count += 1;
      job.last_attempt_at = new Date();
      await this.jobRepo.save(job);

      const textBody = `Hello ${job.recipient_name},

You have been invited to a video meeting on Hadescore Meet.

MEETING DETAILS
--------------------------------------------------
Title: ${session.title}
Meeting ID: ${session.meeting_id}
Type: ${session.meeting_type.replace(/_/g, ' ')}
Scheduled Date & Time: ${startFormatted} - ${endFormatted}
${session.description ? `Agenda: ${session.description}\n` : ''}
Join URL: ${joinUrl}
--------------------------------------------------

Access is strictly restricted to your authorized student account. Please ensure you are logged in to Hadescore LMS before clicking the link.

Hadescore Academic & Mentoring Team`;

      const htmlBody = this.emailService.formatEmailHtml(subject, textBody);

      try {
        const sent = await this.emailService.sendEmail(
          job.recipient_email,
          subject,
          textBody,
          htmlBody,
        );

        if (sent) {
          job.delivery_status = 'SENT';
          job.error_message = undefined;
        } else {
          job.delivery_status = 'FAILED';
          job.error_message = 'Failed to deliver through SMTP and Resend fallback.';
        }
      } catch (err: any) {
        this.logger.error(`Failed to send invitation to ${job.recipient_email}: ${err.message}`);
        job.delivery_status = 'FAILED';
        job.error_message = err.message || 'Unknown SMTP delivery error';
      }

      await this.jobRepo.save(job);
    }
  }

  /**
   * Dispatches in-app notifications for participants
   */
  async dispatchInAppNotifications(session: MeetSession, participants: { user_id: number }[]) {
    const startFormatted = new Date(session.scheduled_start_at).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const notifs = participants.map((p) =>
      this.notifRepo.create({
        user_id: p.user_id,
        recipient_id: p.user_id,
        title: `Hadescore Meet: ${session.title}`,
        message: `You are scheduled for a video session at ${startFormatted}. Meeting ID: ${session.meeting_id}`,
        type: 'meeting',
        link: `/meet/room/${session.secure_room_id}`,
        is_read: false,
      }),
    );

    if (notifs.length > 0) {
      await this.notifRepo.save(notifs);
    }
  }

  /**
   * Resend a single failed invitation job
   */
  async resendJob(jobId: number) {
    const job = await this.jobRepo.findOne({
      where: { id: jobId },
      relations: { session: true } as any,
    });

    if (!job) throw new Error('Invitation job not found');
    job.delivery_status = 'QUEUED';
    await this.jobRepo.save(job);
    await this.processSessionInvitations(job.session);
    return this.jobRepo.findOne({ where: { id: jobId } });
  }

  /**
   * Automated 5-Minute Live Class Email & In-App Notification Reminder Loop
   * Checks for sessions starting within 6 minutes (or active within past 2 minutes)
   */
  async sendFiveMinuteReminders() {
    try {
      const now = new Date();
      const inSixMins = new Date(now.getTime() + 6 * 60 * 1000);
      const pastTwoMins = new Date(now.getTime() - 2 * 60 * 1000);

      const upcomingSessions = await this.sessionRepo
        .createQueryBuilder('s')
        .leftJoinAndSelect('s.organizer', 'organizer')
        .leftJoinAndSelect('s.assigned_mentor', 'assigned_mentor')
        .leftJoinAndSelect('s.participants', 'p')
        .leftJoinAndSelect('p.user', 'user')
        .where('s.status IN (:...statuses)', { statuses: ['SCHEDULED', 'LIVE'] })
        .andWhere('s.scheduled_start_at >= :pastTwoMins AND s.scheduled_start_at <= :inSixMins', {
          pastTwoMins,
          inSixMins,
        })
        .getMany();

      if (upcomingSessions.length === 0) return;

      const customSubjectSetting = await this.settingRepo.findOne({
        where: { key: 'live_class_reminder_email_subject' },
      });
      const customBodySetting = await this.settingRepo.findOne({
        where: { key: 'live_class_reminder_email_body' },
      });

      const frontendBase = process.env.FRONTEND_URL || 'http://localhost:3000';

      for (const session of upcomingSessions) {
        const rawMentorName = session.assigned_mentor
          ? `${session.assigned_mentor.first_name || ''} ${session.assigned_mentor.last_name || ''}`.trim()
          : (session.organizer && session.organizer.role !== 'SUPER_ADMIN'
              ? `${session.organizer.first_name || ''} ${session.organizer.last_name || ''}`.trim()
              : 'Your Mentor');

        const mentorName = (!rawMentorName || rawMentorName.toLowerCase().includes('admin') || rawMentorName.toLowerCase().includes('super'))
          ? 'Your Mentor'
          : rawMentorName;

        const joinUrl = `${frontendBase}/meet/room/${session.secure_room_id}`;
        const startFormatted = new Date(session.scheduled_start_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });

        const participants = session.participants || [];
        for (const part of participants) {
          if (!part.user || part.role === 'HOST') continue;

          const reminderKey = `${session.id}:${part.user.id}`;
          if (this.sentReminders.has(reminderKey)) continue;
          this.sentReminders.add(reminderKey);

          const studentName = `${part.user.first_name || ''} ${part.user.last_name || ''}`.trim() || part.user.email;

          let subject = customSubjectSetting?.value || '[Reminder] Starting in 5 Mins: {{session_title}} with {{mentor_name}} on Hadescore Meet';
          let bodyText = customBodySetting?.value || `Dear {{student_name}},\n\nYour scheduled live mentoring session is starting in 5 minutes!\n\nSESSION DETAILS\n--------------------------------------------------\nSession Topic: {{session_title}}\nInstructor / Mentor: {{mentor_name}}\nScheduled Time: {{scheduled_time}}\nMeeting ID: {{meeting_id}}\n\nDIRECT ROOM ACCESS\n--------------------------------------------------\nClick the link below to enter the live meeting room directly:\n{{meeting_link}}\n\nPlease be on time!\n\nHadescore Mentoring Team`;

          subject = subject
            .replace(/\{\{\s*student_name\s*\}\}/gi, studentName)
            .replace(/\{\{\s*session_title\s*\}\}/gi, session.title)
            .replace(/\{\{\s*mentor_name\s*\}\}/gi, mentorName)
            .replace(/\{\{\s*scheduled_time\s*\}\}/gi, startFormatted)
            .replace(/\{\{\s*meeting_id\s*\}\}/gi, session.meeting_id)
            .replace(/\{\{\s*meeting_link\s*\}\}/gi, joinUrl);

          bodyText = bodyText
            .replace(/\{\{\s*student_name\s*\}\}/gi, studentName)
            .replace(/\{\{\s*session_title\s*\}\}/gi, session.title)
            .replace(/\{\{\s*mentor_name\s*\}\}/gi, mentorName)
            .replace(/\{\{\s*scheduled_time\s*\}\}/gi, startFormatted)
            .replace(/\{\{\s*meeting_id\s*\}\}/gi, session.meeting_id)
            .replace(/\{\{\s*meeting_link\s*\}\}/gi, joinUrl);

          const htmlBody = this.emailService.formatEmailHtml(subject, bodyText);

          // Fire-and-forget email
          this.emailService.sendEmailAsync(part.user.email, subject, bodyText, htmlBody);

          // In-App Notification
          this.notifRepo.save({
            user_id: part.user.id,
            recipient_id: part.user.id,
            title: `Live Class Starting in 5 Mins!`,
            message: `"${session.title}" with ${mentorName} is starting now. Click to join room.`,
            type: 'meeting',
            link: `/meet/room/${session.secure_room_id}`,
            is_read: false,
          }).catch(() => {});

          this.logger.log(`Dispatched 5-minute reminder to ${part.user.email} for session ${session.meeting_id}`);
        }
      }
    } catch (err: any) {
      this.logger.error(`Error in sendFiveMinuteReminders loop: ${err.message}`);
    }
  }
}
