import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs';
import * as path from 'path';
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
import { EmailService } from '../common/email.service';
import { AIService } from '../common/ai.service';
import { StorageService } from '../common/storage.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AssignmentsService {
  private readonly logger = new Logger(AssignmentsService.name);

  constructor(
    @InjectRepository(Assignment)
    private assignmentRepo: Repository<Assignment>,
    @InjectRepository(AssignmentSubmission)
    private submissionRepo: Repository<AssignmentSubmission>,
    @InjectRepository(AssignmentStudent)
    private assignmentStudentRepo: Repository<AssignmentStudent>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(CourseModule)
    private moduleRepo: Repository<CourseModule>,
    @InjectRepository(Course)
    private courseRepo: Repository<Course>,
    @InjectRepository(PlatformSetting)
    private settingRepo: Repository<PlatformSetting>,
    private emailService: EmailService,
    private aiService: AIService,
    private notificationsService: NotificationsService,
    private storageService: StorageService,
  ) {}

  async listAssignments(courseId?: number, moduleId?: number, isLive?: boolean, user?: User) {
    let effectiveIsLive = isLive;
    if (effectiveIsLive === undefined && user && user.role?.toUpperCase() === 'STUDENT') {
      const uProfile = await this.userRepo.findOne({
        where: { id: user.id },
        relations: { student_profile: true } as any,
      });
      const st = uProfile?.student_profile?.student_type;
      effectiveIsLive = st === 'LIVE_CLASS' || st === 'LIVE';
    }

    const qb = this.assignmentRepo
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.course', 'c')
      .leftJoinAndSelect('a.module', 'm')
      .leftJoinAndSelect('m.course', 'mc')
      .leftJoinAndSelect('a.created_by', 'acb');

    if (courseId) {
      qb.andWhere('(a.course_id = :courseId OR m.course_id = :courseId)', { courseId });
    }
    if (moduleId) {
      qb.andWhere('a.module_id = :moduleId', { moduleId });
    }

    if (effectiveIsLive === true) {
      // In Live Mode: strictly only assignments on mentoring tracks or explicitly assigned to live
      qb.andWhere('(c.is_mentoring_track = true OR mc.is_mentoring_track = true OR a.course_id IS NULL)');
    } else if (effectiveIsLive === false) {
      // In Course Mode: strictly only standard courses (NEVER unattached live deliverables)
      qb.andWhere('(c.is_mentoring_track = false OR mc.is_mentoring_track = false OR c.is_mentoring_track IS NULL)');
      qb.andWhere('(a.course_id IS NOT NULL OR a.module_id IS NOT NULL)');
    }

    // Role-based Live Mode scoping
    if (user) {
      const role = user.role?.toUpperCase();
      if (role === 'STAFF') {
        qb.andWhere(
          '(a.created_by_id = :staffId OR EXISTS (SELECT 1 FROM assignment_students ast INNER JOIN student_profiles sp ON sp.user_id = ast.user_id WHERE ast.assignment_id = a.id AND sp.mentor_id = :staffId))',
          { staffId: user.id },
        );
      } else if (role === 'STUDENT' && effectiveIsLive) {
        const studentProfile = await this.userRepo.findOne({
          where: { id: user.id },
          relations: { student_profile: true } as any,
        });
        const mentorId = studentProfile?.student_profile?.mentor_id;
        if (mentorId) {
          qb.andWhere(
            '(a.created_by_id = :mentorId OR EXISTS (SELECT 1 FROM assignment_students ast WHERE ast.assignment_id = a.id AND ast.user_id = :studentId))',
            { mentorId, studentId: user.id },
          );
        } else {
          qb.andWhere(
            'EXISTS (SELECT 1 FROM assignment_students ast WHERE ast.assignment_id = a.id AND ast.user_id = :studentId)',
            { studentId: user.id },
          );
        }
      }
    }

    const assignments = await qb.orderBy('a.id', 'ASC').getMany();

    return assignments.map((a) => {
      let creatorName = 'Staff Mentor';
      if (a.created_by) {
        const raw = `${a.created_by.first_name || ''} ${a.created_by.last_name || ''}`.trim().replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim();
        creatorName = raw || 'Staff Mentor';
      }

      return {
        id: a.id,
        title: a.title,
        description: a.description,
        course: a.course_id || a.module?.course_id,
        course_title: a.course?.title || (a.module as any)?.course?.title || 'General',
        module: a.module_id,
        module_title: a.module?.title,
        due_date: a.due_date,
        max_score: a.max_score,
        file_attachment: a.file_attachment,
        is_active: a.is_active,
        created_by_id: a.created_by_id,
        created_by_name: creatorName,
        assignment_created_by: creatorName,
      };
    });
  }

  async getAssignment(id: number) {
    const assignment = await this.assignmentRepo.findOne({
      where: { id },
      relations: {course:true,module:true} as any,
    });
    if (!assignment) throw new NotFoundException('Assignment not found');
    return assignment;
  }

  async createAssignment(dto: any, user: User, ip?: string) {
    let courseId = dto.course || dto.course_id;
    const moduleId = dto.module || dto.module_id;
    if (!courseId && moduleId) {
      const mod = await this.moduleRepo.findOne({ where: { id: Number(moduleId) } });
      if (mod?.course_id) {
        courseId = mod.course_id;
      }
    }

    const assignment = this.assignmentRepo.create({
      title: dto.title,
      description: dto.description || '',
      course_id: courseId ? Number(courseId) : undefined,
      module_id: moduleId ? Number(moduleId) : undefined,
      due_date: dto.due_date ? new Date(dto.due_date) : undefined,
      max_score: dto.max_score || 100,
      file_attachment: dto.file_attachment || dto.attachment || '',
      is_active: dto.is_active !== undefined ? dto.is_active : true,
      created_by_id: user.id,
    });
    await this.assignmentRepo.save(assignment);

    // Save targeted students in assignment_students
    if (Array.isArray(dto.students) && dto.students.length > 0) {
      for (const sId of dto.students) {
        const studentUserId = Number(sId);
        if (!isNaN(studentUserId)) {
          await this.assignmentStudentRepo.save(
            this.assignmentStudentRepo.create({
              assignment_id: assignment.id,
              student_id: studentUserId,
            }),
          );
        }
      }
    }

    try {
      if (Array.isArray(dto.students) && dto.students.length > 0) {
        await this.notificationsService.notifyUsers(
          dto.students.map(Number),
          'New Assignment Published',
          `New assignment available: "${assignment.title}".`,
          'assignment',
        );
      }
    } catch (err) {
      this.logger.error('Failed to notify assignment students', err);
    }

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Created Assignment: ${assignment.title}`,
      ip_address: ip,
    });

    return assignment;
  }

  async updateAssignment(id: number, dto: any, user: User, ip?: string) {
    const assignment = await this.getAssignment(id);
    if (dto.title !== undefined) assignment.title = dto.title;
    if (dto.description !== undefined) assignment.description = dto.description;
    if (dto.due_date !== undefined) assignment.due_date = dto.due_date ? new Date(dto.due_date) : undefined;
    if (dto.max_score !== undefined) assignment.max_score = dto.max_score;
    if (dto.file_attachment !== undefined || dto.attachment !== undefined) {
      assignment.file_attachment = dto.file_attachment || dto.attachment || '';
    }
    if (dto.is_active !== undefined) assignment.is_active = dto.is_active;
    await this.assignmentRepo.save(assignment);

    if (Array.isArray(dto.students)) {
      await this.assignmentStudentRepo.delete({ assignment_id: assignment.id });
      for (const sId of dto.students) {
        const studentUserId = Number(sId);
        if (!isNaN(studentUserId)) {
          await this.assignmentStudentRepo.save(
            this.assignmentStudentRepo.create({
              assignment_id: assignment.id,
              student_id: studentUserId,
            }),
          );
        }
      }
    }

    try {
      if (Array.isArray(dto.students) && dto.students.length > 0) {
        await this.notificationsService.notifyUsers(
          dto.students.map(Number),
          'New Assignment Published',
          `New assignment available: "${assignment.title}".`,
          'assignment',
        );
      }
    } catch (err) {
      this.logger.error('Failed to notify assignment students', err);
    }

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Updated Assignment: ${assignment.title}`,
      ip_address: ip,
    });

    return assignment;
  }

  async deleteAssignment(id: number, user: User, ip?: string) {
    const assignment = await this.getAssignment(id);
    const title = assignment.title;

    // Purge guideline attachment and all associated student submissions from Cloudflare
    const mediaToDelete: (string | undefined | null)[] = [assignment.file_attachment];
    const submissions = await this.submissionRepo.find({ where: { assignment_id: id } });
    for (const s of submissions) {
      if (s.file_submission) mediaToDelete.push(s.file_submission);
    }
    await this.storageService.deleteMultipleMedia(mediaToDelete);

    if (submissions.length > 0) {
      await this.submissionRepo.remove(submissions);
    }

    await this.assignmentRepo.remove(assignment);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Deleted Assignment: ${title}`,
      ip_address: ip,
    });

    return { message: 'Assignment deleted successfully' };
  }

  // ── Submissions ──────────────────────────────────────────────
  async listSubmissions(user: User, assignmentId?: number, isLive?: boolean) {
    const qb = this.submissionRepo
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.assignment', 'a')
      .leftJoinAndSelect('a.course', 'ac')
      .leftJoinAndSelect('a.module', 'am')
      .leftJoinAndSelect('am.course', 'amc')
      .leftJoinAndSelect('a.created_by', 'acb')
      .leftJoinAndSelect('s.student', 'st')
      .leftJoinAndSelect('st.student_profile', 'sp')
      .leftJoinAndSelect('sp.mentor', 'mentor')
      .leftJoinAndSelect('s.graded_by', 'gb');

    const isStudent = user.role?.toUpperCase() === 'STUDENT';
    if (isStudent) {
      qb.where('s.student_id = :studentId', { studentId: user.id });
    }
    if (user.role?.toUpperCase() === 'STAFF') {
      qb.andWhere('(sp.mentor_id = :mentorId OR sp.assigned_live_staff_id = :mentorId OR a.created_by_id = :mentorId)', { mentorId: user.id });
    }
    if (assignmentId) {
      qb.andWhere('s.assignment_id = :assignmentId', { assignmentId });
    }

    let effectiveIsLive = isLive;
    if (effectiveIsLive === undefined && isStudent) {
      const uProfile = await this.userRepo.findOne({
        where: { id: user.id },
        relations: { student_profile: true } as any,
      });
      const st = uProfile?.student_profile?.student_type;
      effectiveIsLive = st === 'LIVE_CLASS' || st === 'LIVE';
    }

    if (effectiveIsLive === true) {
      qb.andWhere("(sp.student_type IN ('LIVE', 'LIVE_CLASS') OR a.course_id IS NULL OR ac.is_mentoring_track = true OR amc.is_mentoring_track = true)");
    } else if (effectiveIsLive === false) {
      qb.andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)");
      qb.andWhere("(a.course_id IS NOT NULL OR a.module_id IS NOT NULL)");
      qb.andWhere("(ac.is_mentoring_track = false OR amc.is_mentoring_track = false OR ac.is_mentoring_track IS NULL)");
    }

    const subs = await qb.orderBy('s.submitted_at', 'DESC').getMany();

    const seenSubmissions = new Set<string>();
    const uniqueSubs = subs.filter((s) => {
      const key = `${s.student_id}_${s.assignment_id}`;
      if (seenSubmissions.has(key)) return false;
      seenSubmissions.add(key);
      return true;
    });

    const now = Date.now();

    return uniqueSubs.map((s) => {
      let studentName = 'Student';
      if (s.student) {
        const raw = `${s.student.first_name || ''} ${s.student.last_name || ''}`.trim().replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim();
        studentName = raw || 'Student';
      }

      const studentEmail = s.student?.email || `student-${s.student_id}@hadescore.com`;
      const mentorCreator = (s.assignment as any)?.created_by;
      let creatorName = 'Staff Mentor';
      if (mentorCreator) {
        if (mentorCreator.role === 'SUPER_ADMIN' || mentorCreator.role === 'ADMIN' || mentorCreator.email?.includes('admin')) {
          creatorName = 'Hadescore Team';
        } else {
          const raw = `${mentorCreator.first_name || ''} ${mentorCreator.last_name || ''}`.trim().replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim();
          creatorName = raw || 'Staff Mentor';
        }
      }

      const categoryName =
        (s.student?.student_profile as any)?.category_names?.[0] ||
        (s.student?.student_profile as any)?.preferred_category ||
        s.assignment?.course?.title ||
        (s.assignment?.module as any)?.course?.title ||
        'AI Domain';

      const showGrade = s.score !== null;

      return {
        id: s.id,
        assignment: s.assignment_id,
        assignment_title: s.assignment?.title || 'Assignment Deliverable',
        assignment_created_by: creatorName,
        created_by_name: creatorName,
        student: s.student_id,
        student_email: studentEmail,
        student_first_name: s.student?.first_name || '',
        student_last_name: s.student?.last_name || '',
        student_name: studentName,
        student_category: categoryName,
        mentor_id: (s.student?.student_profile as any)?.mentor_id || null,
        mentor_name: (s.student?.student_profile as any)?.mentor
          ? (s.student?.student_profile as any).mentor.role === 'SUPER_ADMIN'
            ? 'Hadescore Team'
            : `${(s.student?.student_profile as any).mentor.first_name || ''} ${(s.student?.student_profile as any).mentor.last_name || ''}`.trim() || 'Staff Mentor'
          : null,
        file_submission: s.file_submission,
        content: s.content,
        notes: s.content,
        score: showGrade ? s.score : null,
        grade: showGrade ? `${s.score}` : undefined,
        feedback: showGrade ? s.feedback : undefined,
        status: s.score !== null ? 'GRADED' : 'PENDING',
        evaluation_status: s.score !== null ? 'GRADED' : 'PENDING',
        evaluation_remaining_minutes: 0,
        evaluation_message: undefined,
        submitted_at: s.submitted_at,
        graded_at: showGrade ? s.graded_at : null,
        graded_by_name: showGrade
          ? s.graded_by
            ? s.graded_by.role === 'SUPER_ADMIN'
              ? 'Hadescore Team'
              : `${s.graded_by.first_name || ''} ${s.graded_by.last_name || ''}`.trim() || 'Staff Mentor'
            : 'Staff Mentor'
          : null,
        student_delay_remaining_minutes: 0,
      };
    });
  }

  private resolveSubmissionContent(content?: string, fileSubmissionUrl?: string): string {
    let text = (content || '').trim();
    if (!fileSubmissionUrl) return text;

    const cleanPath = fileSubmissionUrl.split('?')[0];
    const ext = path.extname(cleanPath).toLowerCase();
    const textExts = ['.js', '.jsx', '.ts', '.tsx', '.py', '.java', '.c', '.cpp', '.cs', '.html', '.css', '.sql', '.json', '.txt', '.md', '.csv'];
    const imageExts = ['.heic', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg'];

    if (textExts.includes(ext)) {
      const candidates = [
        path.resolve(process.cwd(), 'frontend/public', cleanPath.replace(/^\//, '')),
        path.resolve(process.cwd(), 'LMS/frontend/public', cleanPath.replace(/^\//, '')),
        path.resolve(process.cwd(), 'backend/uploads', path.basename(cleanPath)),
        path.resolve(process.cwd(), 'LMS/backend/uploads', path.basename(cleanPath)),
      ];
      for (const p of candidates) {
        try {
          if (fs.existsSync(p)) {
            const fileData = fs.readFileSync(p, 'utf8').slice(0, 4000);
            return text ? `${text}\n\n[Uploaded File Content (${path.basename(cleanPath)})]:\n${fileData}` : fileData;
          }
        } catch {}
      }
    } else if (imageExts.includes(ext)) {
      if (!text) {
        return `[Attachment is an image file (${path.basename(cleanPath)}) without code or written solution]`;
      }
    }
    return text;
  }

  async submitAssignment(dto: any, user: User) {
    const assignmentId = dto.assignment || dto.assignment_id;
    const assignment = await this.assignmentRepo.findOne({
      where: { id: assignmentId },
      relations: { course: true, module: true } as any,
    });
    if (!assignment) throw new NotFoundException('Assignment not found');

    if (assignment.due_date && new Date(assignment.due_date).getTime() < Date.now()) {
      throw new BadRequestException('The submission deadline for this assignment has expired. New submissions are no longer accepted.');
    }

    // Check if submission already exists for this student & assignment (prevent duplicate submissions)
    let sub = await this.submissionRepo.findOne({
      where: { assignment_id: assignment.id, student_id: user.id },
      order: { id: 'DESC' },
    });

    if (sub) {
      sub.file_submission = dto.file_submission || dto.file_url || sub.file_submission;
      sub.content = (dto.content || dto.notes || sub.content || '').trim();
      sub.submitted_at = new Date();
    } else {
      sub = this.submissionRepo.create({
        assignment_id: assignment.id,
        student_id: user.id,
        file_submission: dto.file_submission || dto.file_url || '',
        content: (dto.content || dto.notes || '').trim(),
        submitted_at: new Date(),
      });
    }
    const savedSub = await this.submissionRepo.save(sub);

    const studentName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;

    try {
      await this.auditLogRepo.save({
        user_id: user.id,
        action: `Student Submitted Assignment: ${studentName} submitted coursework for "${assignment.title}"`,
        target_model: 'Assignment',
        target_id: String(assignment.id),
      });
    } catch {
      // non-blocking
    }

    // 1. Immediately notify Assigned Staff Mentor AND Admins (in-app only - no email spam per system rule)
    try {
      const userWithProfile = await this.userRepo.findOne({
        where: { id: user.id },
        relations: { student_profile: { mentor: true } } as any,
      });
      const sp = userWithProfile?.student_profile;
      const mentor = sp?.mentor;
      const mentorId = sp?.mentor_id || (assignment as any).created_by_id;
      const mentorName = mentor
        ? `${mentor.first_name || ''} ${mentor.last_name || ''}`.trim() || mentor.email
        : 'Unassigned Mentor';

      // 1a. In-App Notification to Assigned Mentor
      if (mentorId) {
        await this.notificationsService.createNotification(
          mentorId,
          'New Mentee Assignment Submission',
          `Your mentee ${studentName} (${user.email}) submitted coursework for "${assignment.title}". Queued for review.`,
          'assignment',
        );
      }

      // 1b. In-App Notification to Admin
      await this.notificationsService.notifyAdminsAndStaff(
        'New Assignment Submission',
        `Student ${studentName} (${user.email}) submitted coursework for "${assignment.title}". Assigned Mentor: ${mentorName}.`,
        'assignment',
      );

      // 1c. Student in-app confirmation
      await this.notificationsService.createNotification(
        user.id,
        `Submission Received: ${assignment.title}`,
        `Your deliverable has been securely logged and is undergoing review. Official scores and feedback will be published soon.`,
        'assignment',
      );
    } catch (notifErr) {
      this.logger.error('Failed to dispatch initial in-app notifications', notifErr);
    }

    // 2. Automated AI Evaluation (Calculated and saved to DB for admin visibility)
    try {
      const resolvedContent = this.resolveSubmissionContent(savedSub.content, savedSub.file_submission);
      const evaluation = await this.aiService.gradeAssignment({
        assignmentTitle: assignment.title,
        assignmentDescription: assignment.description,
        maxScore: assignment.max_score || 100,
        studentName,
        submissionContent: resolvedContent,
        fileSubmissionUrl: savedSub.file_submission || '',
      });

      savedSub.score = evaluation.score;
      savedSub.feedback = evaluation.feedback;
      savedSub.graded_at = new Date();
      await this.submissionRepo.save(savedSub);

      // 4. Schedule delayed result delivery (1 hour after submission)
      const ONE_HOUR_MS = 60 * 60 * 1000;
      setTimeout(async () => {
        try {
          const freshSub = await this.submissionRepo.findOne({
            where: { id: savedSub.id },
            relations: { student: true, assignment: true } as any,
          });
          if (!freshSub || freshSub.score === null) return;

          await this.notificationsService.createNotification(
            user.id,
            `Assignment Results Published: ${assignment.title}`,
            `Your score (${freshSub.score}/${assignment.max_score || 100}) and mentor feedback are now available.`,
            'assignment',
          );
        } catch (delayedErr) {
          this.logger.error('Delayed student assignment notification error', delayedErr);
        }
      }, ONE_HOUR_MS);

    } catch (aiErr: any) {
      this.logger.error(`Automated AI evaluation error: ${aiErr.message}`);
    }

    return {
      id: savedSub.id,
      assignment: savedSub.assignment_id,
      assignment_id: savedSub.assignment_id,
      student_id: savedSub.student_id,
      file_submission: savedSub.file_submission,
      content: savedSub.content,
      notes: savedSub.content,
      status: 'PENDING',
      evaluation_status: 'PENDING',
      evaluation_remaining_minutes: 0,
      evaluation_message: undefined,
      score: null,
      grade: undefined,
      feedback: undefined,
      submitted_at: savedSub.submitted_at,
    };
  }

  async deleteSubmission(id: number, user: User) {
    const sub = await this.submissionRepo.findOne({
      where: { id },
      relations: { student: true } as any,
    });
    if (!sub) throw new NotFoundException('Submission not found');
    if (user.role?.toUpperCase() === 'STUDENT' && sub.student_id !== user.id) {
      throw new BadRequestException('Cannot delete submission of another student');
    }

    if (sub.file_submission) {
      await this.storageService.deleteMedia(sub.file_submission);
    }

    await this.submissionRepo.remove(sub);
    return { message: 'Submission deleted successfully' };
  }

  async deleteStudentDeliverables(email: string, user: User) {
    const studentUser = await this.userRepo.findOne({ where: { email } });
    if (!studentUser) throw new NotFoundException('Student not found');

    const subs = await this.submissionRepo.find({ where: { student_id: studentUser.id } });
    const mediaToDelete = subs.map(s => s.file_submission).filter(Boolean);
    if (mediaToDelete.length > 0) {
      await this.storageService.deleteMultipleMedia(mediaToDelete);
    }

    await this.submissionRepo.delete({ student_id: studentUser.id });
    return { message: `All deliverables for ${email} deleted successfully` };
  }

  async aiGradeSubmission(id: number, currentUser: User) {
    const sub = await this.submissionRepo.findOne({
      where: { id },
      relations: { student: true, assignment: true } as any,
    });
    if (!sub) throw new NotFoundException('Submission not found');

    const assignment = sub.assignment;
    const student = sub.student;
    const studentName = student
      ? `${student.first_name || ''} ${student.last_name || ''}`.trim() || student.email
      : 'Student';

    const resolvedContent = this.resolveSubmissionContent(sub.content, sub.file_submission);
    const evaluation = await this.aiService.gradeAssignment({
      assignmentTitle: assignment?.title || 'Assignment',
      assignmentDescription: assignment?.description || '',
      maxScore: assignment?.max_score || 100,
      studentName,
      submissionContent: resolvedContent,
      fileSubmissionUrl: sub.file_submission || '',
    });

    sub.score = evaluation.score;
    sub.feedback = evaluation.feedback;
    sub.graded_at = new Date();
    await this.submissionRepo.save(sub);

    try {
      const graderName = `${currentUser.first_name || ''} ${currentUser.last_name || ''}`.trim() || currentUser.email;
      await this.auditLogRepo.save({
        user_id: currentUser.id,
        action: `Staff Graded Assignment: ${graderName} triggered AI evaluation on submission #${sub.id} (Score: ${sub.score})`,
        target_model: 'Assignment',
        target_id: String(sub.id),
      });
    } catch {
      // non-blocking
    }

    // Assignment emails disabled per system requirement

    return {
      message: 'Submission evaluated successfully by AI Auto-Grader',
      id: sub.id,
      score: sub.score,
      feedback: sub.feedback,
      rubric: evaluation.rubric_summary,
    };
  }

  async gradeSubmission(id: number, dto: any, user: User) {
    const sub = await this.submissionRepo.findOne({
      where: { id },
      relations: {student:true,assignment:true} as any,
    });
    if (!sub) throw new NotFoundException('Submission not found');

    sub.score = dto.grade !== undefined ? dto.grade : dto.score;
    sub.feedback = dto.feedback || '';
    sub.graded_by_id = user.id;
    sub.graded_at = new Date();
    await this.submissionRepo.save(sub);

    try {
      const graderName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;
      await this.auditLogRepo.save({
        user_id: user.id,
        action: `Staff Graded Assignment: ${graderName} manually graded submission #${sub.id} (Score: ${sub.score})`,
        target_model: 'Assignment',
        target_id: String(sub.id),
      });
    } catch {
      // non-blocking
    }

    // Assignment emails disabled per system requirement

    return {
      message: 'Submission graded successfully',
      id: sub.id,
      score: sub.score,
      feedback: sub.feedback,
    };
  }
}
