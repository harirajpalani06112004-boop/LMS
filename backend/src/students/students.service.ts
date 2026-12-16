import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Optional,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import {
  User,
  StudentProfile,
  StudentCourse,
  Course,
  StudentAttendance,
  LoginHistory,
  AssignmentSubmission,
  LessonProgress,
  AuditLog,
  Certificate,
  PlatformSetting,
  Category,
} from '../entities';
import { PasswordUtil } from '../common/password.util';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';
import { PdfService } from '../common/pdf.service';

@Injectable()
export class StudentsService {
  private readonly logger = new Logger(StudentsService.name);

  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(StudentProfile)
    private profileRepo: Repository<StudentProfile>,
    @InjectRepository(StudentCourse)
    private studentCourseRepo: Repository<StudentCourse>,
    @InjectRepository(Course)
    private courseRepo: Repository<Course>,
    @InjectRepository(StudentAttendance)
    private attendanceRepo: Repository<StudentAttendance>,
    @InjectRepository(LoginHistory)
    private loginHistoryRepo: Repository<LoginHistory>,
    @InjectRepository(AssignmentSubmission)
    private assignmentSubRepo: Repository<AssignmentSubmission>,
    @InjectRepository(LessonProgress)
    private lessonProgressRepo: Repository<LessonProgress>,
    @InjectRepository(Certificate)
    private certificateRepo: Repository<Certificate>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    @InjectRepository(PlatformSetting)
    private settingsRepo: Repository<PlatformSetting>,
    @InjectRepository(Category)
    private categoryRepo: Repository<Category>,
    private emailService: EmailService,
    @Optional() private storageService?: StorageService,
    @Optional() private pdfService?: PdfService,
  ) {}

  private todayDateStr(): string {
    return new Date().toISOString().split('T')[0];
  }

  private addDaysToDateStr(startDateStr: string, days: number): string {
    const base = new Date(`${startDateStr.slice(0, 10)}T00:00:00.000Z`);
    const validBase = isNaN(base.getTime()) ? new Date() : base;
    return new Date(validBase.getTime() + days * 86400000).toISOString().split('T')[0];
  }

  private diffDaysBetween(startStr?: string | null, endStr?: string | null): number | null {
    if (!startStr || !endStr) return null;
    const start = new Date(`${String(startStr).slice(0, 10)}T00:00:00.000Z`);
    const end = new Date(`${String(endStr).slice(0, 10)}T00:00:00.000Z`);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;
    return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
  }

  async list(user: User, query: any) {
    const qb = this.userRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.student_profile', 'sp')
      .leftJoinAndSelect('sp.mentor', 'mentor')
      .leftJoinAndSelect('mentor.staff_profile', 'msp')
      .where('u.role = :role', { role: 'STUDENT' });

    if (user.role?.toUpperCase() === 'STAFF') {
      // Staff / Mentor strictly sees only their officially assigned mentees
      qb.andWhere('sp.mentor_id = :mentorId', { mentorId: user.id });
      qb.andWhere("sp.student_type IN ('LIVE', 'LIVE_CLASS')");
    } else {
      // Admin / Super Admin: strictly isolate by track
      const isLive = query.live_mode === 'true' || query.type === 'LIVE';
      const isCourse = query.live_mode === 'false' || query.type === 'COURSE';

      if (isLive) {
        qb.andWhere("sp.student_type IN ('LIVE', 'LIVE_CLASS')");
      } else if (isCourse) {
        qb.andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)");
      }
    }

    const students = await qb.orderBy('u.created_at', 'DESC').getMany();

    const targetDate =
      query.date || new Date().toISOString().split('T')[0];

    // Fetch certificates and attendance logs for these students
    const studentIds = students.map((s) => s.id);
    let certMap = new Set<number>();
    const studentLogsMap = new Map<number, { id: number; date: string; status: string }[]>();
    let progressMap = new Map<number, number>();
    const studentCoursesMap = new Map<number, { course_id: number; title?: string }[]>();

    const [certs, attendances, completedProgress, allStudentCourses, allCategories] =
      await Promise.all([
        studentIds.length > 0
          ? this.certificateRepo.find({
              where: { student_id: In(studentIds) },
              select: { student_id: true },
            })
          : Promise.resolve([]),
        studentIds.length > 0
          ? this.attendanceRepo.find({
              where: { student_id: In(studentIds) },
              order: { date: 'DESC' },
            })
          : Promise.resolve([]),
        studentIds.length > 0
          ? this.lessonProgressRepo
              .createQueryBuilder('lp')
              .select('lp.student_id', 'student_id')
              .addSelect('COUNT(lp.id)', 'count')
              .where('lp.student_id IN (:...studentIds) AND lp.completed = true', { studentIds })
              .groupBy('lp.student_id')
              .getRawMany()
          : Promise.resolve([]),
        studentIds.length > 0
          ? this.studentCourseRepo.find({
              where: { student_id: In(studentIds) },
              relations: { course: true } as any,
            })
          : Promise.resolve([]),
        this.categoryRepo.find(),
      ]);

    certMap = new Set(certs.map((c) => c.student_id));

    attendances.forEach((a) => {
      if (!studentLogsMap.has(a.student_id)) {
        studentLogsMap.set(a.student_id, []);
      }
      studentLogsMap.get(a.student_id)!.push({
        id: a.id,
        date: a.date,
        status: (a.status || 'present').toUpperCase(),
      });
    });

    progressMap = new Map<number, number>(
      completedProgress.map((r) => [Number(r.student_id), Number(r.count)])
    );

    allStudentCourses.forEach((sc) => {
      if (!sc.student_id) return;
      if (!studentCoursesMap.has(sc.student_id)) {
        studentCoursesMap.set(sc.student_id, []);
      }
      studentCoursesMap.get(sc.student_id)!.push({
        course_id: sc.course_id,
        title: sc.course?.title,
      });
    });

    const catMap = new Map<number, string>(allCategories.map((c) => [c.id, c.name]));

    const results = [];
    for (const s of students) {
      const prof = s.student_profile;
      const enrolledCourses = studentCoursesMap.get(s.id) || [];
      const coursesNames = enrolledCourses
        .map((sc) => sc.title)
        .filter(Boolean);

      const logs = studentLogsMap.get(s.id) || [];
      const todayAttendance = logs.find((l) => l.date === targetDate);
      const isExpired = prof?.expiration_date ? (prof.expiration_date < targetDate) : false;
      const daysRemaining = prof?.expiration_date
        ? Math.max(0, Math.ceil((new Date(`${prof.expiration_date.slice(0, 10)}T00:00:00.000Z`).getTime() - new Date(`${targetDate.slice(0, 10)}T00:00:00.000Z`).getTime()) / 86400000))
        : 0;
      const totalAssignedDays = this.diffDaysBetween(prof?.enrollment_date, prof?.expiration_date);

      let studentCategories = prof?.enrolled_categories;
      if (typeof studentCategories === 'string') {
        try {
          studentCategories = JSON.parse(studentCategories);
        } catch {
          studentCategories = studentCategories ? [studentCategories] : [];
        }
      }
      if (!Array.isArray(studentCategories)) {
        studentCategories = studentCategories ? [studentCategories] : [];
      }
      studentCategories = studentCategories.map((c: any) => (typeof c === 'object' && c?.id ? c.id : c)).filter(Boolean);

      const categoryNames = studentCategories
        .map((c: any) => catMap.get(Number(c)))
        .filter(Boolean);
      const mentorDept = (prof?.mentor as any)?.staff_profile?.department || null;

      results.push({
        id: s.id,
        email: s.email,
        first_name: s.first_name,
        last_name: s.last_name,
        is_active: isExpired ? false : s.is_active,
        is_expired: isExpired,
        days_remaining: daysRemaining,
        date_joined: s.created_at,
        phone: s.phone_number || '',
        profile_photo: '',
        course_duration: totalAssignedDays ?? (daysRemaining || 365),
        start_date: prof?.enrollment_date || '',
        end_date: prof?.expiration_date || '',
        notes: prof?.flag_reason || '',
        student_type: prof?.student_type || (studentCategories.length > 0 ? 'LIVE_CLASS' : 'COURSE'),
        enrolled_categories: studentCategories,
        categories: studentCategories,
        category_names: categoryNames,
        mentor_department: mentorDept,
        mentor_id: prof?.mentor_id || null,
        attendance_rate: prof?.attendance_rate ? Number(prof.attendance_rate) : 0,
        completed_lessons_count: progressMap.get(s.id) ?? prof?.completed_lessons_count ?? 0,
        total_watch_time: prof?.total_watch_time || 0,
        current_streak: prof?.current_streak || 0,
        highest_streak: prof?.highest_streak || 0,
        courses: enrolledCourses.map((sc) => sc.course_id),
        courses_names: coursesNames,
        assigned_staff: prof?.mentor_id || null,
        assigned_staff_name: prof?.mentor
          ? `${prof.mentor.first_name} ${prof.mentor.last_name}`.trim() || prof.mentor.email
          : null,
        assigned_live_staff: prof?.mentor_id || null,
        assigned_live_staff_name: prof?.mentor
          ? `${prof.mentor.first_name} ${prof.mentor.last_name}`.trim() || prof.mentor.email
          : null,
        has_certificate: certMap.has(s.id),
        attendance: todayAttendance ? todayAttendance.status : null,
        attendance_status: todayAttendance ? todayAttendance.status : null,
        attendance_logs: logs,
      });
    }

    return results;
  }

  async getOne(id: number) {
    const student = await this.userRepo.findOne({
      where: { id, role: 'STUDENT' },
      relations: {student_profile:{mentor:true}} as any,
    });
    if (!student) throw new NotFoundException('Student not found');

    const enrolledCourses = await this.studentCourseRepo.find({
      where: { student_id: student.id },
      relations: {course:true} as any,
    });

    const prof = student.student_profile;
    const certCount = await this.certificateRepo.count({
      where: { student_id: student.id },
    });

    const targetDate = this.todayDateStr();
    const isExpired = prof?.expiration_date ? (prof.expiration_date < targetDate) : false;
    const daysRemaining = prof?.expiration_date
      ? Math.max(0, Math.ceil((new Date(`${prof.expiration_date.slice(0, 10)}T00:00:00.000Z`).getTime() - new Date(`${targetDate.slice(0, 10)}T00:00:00.000Z`).getTime()) / 86400000))
      : 0;
    const courseDuration =
      this.diffDaysBetween(prof?.enrollment_date, prof?.expiration_date) ?? (daysRemaining || 365);

    let studentCategories = prof?.enrolled_categories;
    if (typeof studentCategories === 'string') {
      try {
        studentCategories = JSON.parse(studentCategories);
      } catch {
        studentCategories = studentCategories ? [studentCategories] : [];
      }
    }
    if (!Array.isArray(studentCategories)) {
      studentCategories = studentCategories ? [studentCategories] : [];
    }
    studentCategories = studentCategories.map((c: any) => (typeof c === 'object' && c?.id ? c.id : c)).filter(Boolean);

    return {
      id: student.id,
      email: student.email,
      first_name: student.first_name,
      last_name: student.last_name,
      is_active: isExpired ? false : student.is_active,
      is_expired: isExpired,
      days_remaining: daysRemaining,
      date_joined: student.created_at,
      phone: student.phone_number || '',
      profile_photo: '',
      course_duration: courseDuration,
      start_date: prof?.enrollment_date || '',
      end_date: prof?.expiration_date || '',
      notes: prof?.flag_reason || '',
      student_type: prof?.student_type || (studentCategories.length > 0 ? 'LIVE_CLASS' : 'COURSE'),
      enrolled_categories: studentCategories,
      categories: studentCategories,
      mentor_id: prof?.mentor_id || null,
      attendance_rate: prof?.attendance_rate ? Number(prof.attendance_rate) : 0,
      completed_lessons_count: prof?.completed_lessons_count || 0,
      total_watch_time: prof?.total_watch_time || 0,
      current_streak: prof?.current_streak || 0,
      highest_streak: prof?.highest_streak || 0,
      courses: enrolledCourses.map((sc) => sc.course_id),
      courses_names: enrolledCourses.map((sc) => sc.course?.title).filter(Boolean),
      assigned_staff: prof?.mentor_id || null,
      assigned_staff_name: prof?.mentor
        ? `${prof.mentor.first_name} ${prof.mentor.last_name}`.trim() || prof.mentor.email
        : null,
      assigned_live_staff: prof?.mentor_id || null,
      assigned_live_staff_name: prof?.mentor
        ? `${prof.mentor.first_name} ${prof.mentor.last_name}`.trim() || prof.mentor.email
        : null,
      has_certificate: certCount > 0,
    };
  }

  async create(dto: any, currentUser: User, ip?: string) {
    const email = (dto.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new BadRequestException({ email: ['Valid email address is required.'] });
    }

    const ROOT_ADMIN_EMAIL = 'hadescore.apex.technologies@gmail.com';
    if (email === ROOT_ADMIN_EMAIL.toLowerCase()) {
      throw new BadRequestException('Security Restriction: Cannot register a student account using the Root Administrator email.');
    }

    let user = await this.userRepo.findOne({ where: { email } });
    if (user && (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'STAFF')) {
      throw new BadRequestException(`Cannot convert an active ${user.role} account (${email}) into a student profile. Please use a distinct student email.`);
    }

    const rawPassword = dto.password || 'hadescore123';
    const hashedPassword = PasswordUtil.hashPassword(rawPassword);

    if (user) {
      user.first_name = dto.first_name || user.first_name;
      user.last_name = dto.last_name || user.last_name;
      user.phone_number = dto.phone || user.phone_number;
      user.role = 'STUDENT';
      user.is_active = true;
      if (dto.password) user.password = hashedPassword;
      await this.userRepo.save(user);
    } else {
      user = this.userRepo.create({
        username: email,
        email,
        password: hashedPassword,
        first_name: dto.first_name || '',
        last_name: dto.last_name || '',
        phone_number: dto.phone || '',
        role: 'STUDENT',
        is_active: true,
      });
      await this.userRepo.save(user);
    }

    const todayStr = this.todayDateStr();
    const startDate = dto.start_date && String(dto.start_date).trim()
      ? String(dto.start_date).trim()
      : todayStr;
    let endDate = dto.end_date && String(dto.end_date).trim()
      ? String(dto.end_date).trim()
      : '';
    if (!endDate) {
      const days = parseInt(dto.course_duration || '90', 10) || 90;
      endDate = this.addDaysToDateStr(startDate, days);
    }
    if (endDate < todayStr && dto.is_active === undefined) {
      user.is_active = false;
      await this.userRepo.save(user);
    }

    const studentType = dto.student_type || dto.studentType || (dto.live_mode ? 'LIVE_CLASS' : 'COURSE');
    let profile = await this.profileRepo.findOne({ where: { user_id: user.id } });
    if (!profile) {
      profile = this.profileRepo.create({
        user_id: user.id,
        student_type: studentType,
        enrollment_date: startDate,
        expiration_date: endDate,
        flag_reason: dto.notes || '',
        mentor_id: dto.assigned_staff || dto.assigned_live_staff || null,
      });
    } else {
      profile.student_type = studentType;
      profile.enrollment_date = startDate;
      profile.expiration_date = endDate;
      profile.flag_reason = dto.notes !== undefined ? dto.notes : profile.flag_reason;
      profile.mentor_id = dto.assigned_staff || dto.assigned_live_staff || profile.mentor_id;
    }
    if (dto.categories) {
      profile.enrolled_categories = Array.isArray(dto.categories) ? dto.categories : [dto.categories];
    }
    await this.profileRepo.save(profile);

    // Enroll in explicit courses (never treat category IDs as course IDs)
    const courseIds = Array.isArray(dto.courses) ? dto.courses : [];
    if (courseIds.length > 0) {
      try {
        await this.studentCourseRepo.delete({ student_id: user.id });
        if (profile.id) {
          await this.studentCourseRepo.delete({ student_profile_id: profile.id });
        }
      } catch (delErr) {
        // Safe ignore
      }
      for (const cid of courseIds) {
        if (cid) {
          await this.studentCourseRepo.save({
            student_id: user.id,
            student_profile_id: profile.id,
            course_id: Number(cid),
          });
        }
      }
    }

    // Send Dynamic Welcome Email asynchronously so slow/blocked SMTP never stalls student creation
    const durationVal = String(this.diffDaysBetween(startDate, endDate) ?? (parseInt(dto.course_duration || '365', 10) || 365));
    setImmediate(() => {
      this.sendWelcomeEmail(user, profile, rawPassword, durationVal).catch(() => {});
    });

    await this.auditLogRepo.save({
      user_id: currentUser.id,
      action: `Created/Reactivated student account: ${user.email}`,
      ip_address: ip,
    });

    const studentData = await this.getOne(user.id);
    return { ...studentData, initial_password: rawPassword };
  }

  async update(id: number, dto: any, currentUser: User, ip?: string) {
    const student = await this.userRepo.findOne({
      where: { id, role: 'STUDENT' },
      relations: {student_profile:true} as any,
    });
    if (!student) throw new NotFoundException('Student not found');

    if (dto.email) {
      const cleanEmail = dto.email.trim().toLowerCase();
      if (cleanEmail !== student.email) {
        const existing = await this.userRepo.findOne({ where: { email: cleanEmail } });
        if (existing && existing.id !== student.id) {
          throw new BadRequestException('A student with this email address already exists.');
        }
        student.email = cleanEmail;
      }
    }

    if (dto.first_name !== undefined) student.first_name = dto.first_name;
    if (dto.last_name !== undefined) student.last_name = dto.last_name;
    if (dto.phone !== undefined) student.phone_number = dto.phone;
    if (dto.is_active !== undefined) student.is_active = dto.is_active;
    if (dto.password) student.password = PasswordUtil.hashPassword(dto.password);

    let profile = student.student_profile;
    if (!profile) {
      profile = this.profileRepo.create({ user_id: student.id });
    }

    const todayStr = this.todayDateStr();
    if (dto.start_date !== undefined && String(dto.start_date).trim()) {
      profile.enrollment_date = String(dto.start_date).trim();
    }

    if (dto.end_date !== undefined && String(dto.end_date).trim()) {
      // Explicit date-wise end_date takes priority
      profile.expiration_date = String(dto.end_date).trim();
      if (!profile.enrollment_date) {
        profile.enrollment_date = todayStr;
      }
    } else if (dto.course_duration !== undefined || dto.duration !== undefined) {
      // Fallback for days-only updates without explicit end_date
      const days = parseInt(dto.course_duration || dto.duration, 10);
      if (!isNaN(days) && days > 0) {
        if (!profile.enrollment_date) {
          profile.enrollment_date = todayStr;
        }
        const baseStart = dto.start_date ? profile.enrollment_date : todayStr;
        profile.expiration_date = this.addDaysToDateStr(baseStart, days);
      }
    }

    if (profile.expiration_date && dto.is_active === undefined) {
      student.is_active = profile.expiration_date >= todayStr;
    }
    if (dto.notes !== undefined) profile.flag_reason = dto.notes;
    if (dto.student_type !== undefined) profile.student_type = dto.student_type;
    const mentorChanged = dto.assigned_staff !== undefined || dto.assigned_live_staff !== undefined;
    if (mentorChanged) {
      profile.mentor_id = dto.assigned_staff || dto.assigned_live_staff || null;
    }
    if (dto.categories !== undefined) {
      profile.enrolled_categories = Array.isArray(dto.categories) ? dto.categories : [dto.categories];
    } else if (dto.enrolled_categories !== undefined) {
      profile.enrolled_categories = Array.isArray(dto.enrolled_categories) ? dto.enrolled_categories : [dto.enrolled_categories];
    }

    await this.userRepo.save(student);
    await this.profileRepo.save(profile);

    if (dto.courses !== undefined && Array.isArray(dto.courses)) {
      try {
        await this.studentCourseRepo.delete({ student_id: student.id });
        if (profile.id) {
          await this.studentCourseRepo.delete({ student_profile_id: profile.id });
        }
      } catch (delErr) {
        // Safe ignore
      }
      for (const cid of dto.courses) {
        if (cid) {
          await this.studentCourseRepo.save({
            student_id: student.id,
            student_profile_id: profile.id,
            course_id: Number(cid),
          });
        }
      }
    }

    if (mentorChanged) {
      let mentorName = 'Unassigned';
      if (profile.mentor_id) {
        const mentor = await this.userRepo.findOne({ where: { id: profile.mentor_id } });
        mentorName = mentor ? `${mentor.first_name || ''} ${mentor.last_name || ''}`.trim() || mentor.email : `Staff #${profile.mentor_id}`;
      }
      await this.auditLogRepo.save({
        user_id: currentUser.id,
        action: profile.mentor_id
          ? `Live Mentor Assigned: ${student.first_name || ''} ${student.last_name || ''} (${student.email}) mapped to Staff Mentor ${mentorName}`
          : `Live Mentor Unassigned from student: ${student.first_name || ''} ${student.last_name || ''} (${student.email})`,
        ip_address: ip,
      });
    } else {
      await this.auditLogRepo.save({
        user_id: currentUser.id,
        action: `Updated student account: ${student.email}`,
        ip_address: ip,
      });
    }

    return this.getOne(student.id);
  }

  async delete(id: number, currentUser: User, ip?: string) {
    const student = await this.userRepo.findOne({ where: { id, role: 'STUDENT' } });
    if (!student) throw new NotFoundException('Student not found');

    if (currentUser.role?.toUpperCase() === 'STAFF') {
      const profile = await this.profileRepo.findOne({ where: { user_id: id } });
      if (profile && profile.mentor_id && profile.mentor_id !== currentUser.id) {
        throw new ForbiddenException('You can only delete students assigned to you.');
      }
    }

    const email = student.email;
    const mediaToDelete: string[] = [];

    // Collect submission & certificate files for this student
    try {
      const subs: any[] = await this.userRepo.manager.query(
        'SELECT file_submission FROM assignment_submissions WHERE student_id = ? AND file_submission IS NOT NULL',
        [id],
      );
      subs.forEach((s) => s.file_submission && mediaToDelete.push(s.file_submission));
    } catch {}

    try {
      const pSubs: any[] = await this.userRepo.manager.query(
        'SELECT file_url, project_cert_code, internship_cert_code, course_cert_code FROM project_submissions WHERE student_id = ?',
        [id],
      );
      pSubs.forEach((p) => {
        if (p.file_url) mediaToDelete.push(p.file_url);
        if (p.project_cert_code) mediaToDelete.push(`certificates/${p.project_cert_code}.pdf`);
        if (p.internship_cert_code) mediaToDelete.push(`certificates/${p.internship_cert_code}.pdf`);
        if (p.course_cert_code) mediaToDelete.push(`certificates/${p.course_cert_code}.pdf`);
      });
    } catch {}

    try {
      const certs: any[] = await this.userRepo.manager.query(
        'SELECT file_url, certificate_code FROM certificates WHERE student_id = ?',
        [id],
      );
      certs.forEach((c) => {
        if (c.file_url) mediaToDelete.push(c.file_url);
        if (c.certificate_code) {
          mediaToDelete.push(`certificates/${c.certificate_code}.pdf`);
          mediaToDelete.push(`certificates/issued/${c.certificate_code}.pdf`);
        }
      });
      const cleanStudentName = `${student.first_name || ''}_${student.last_name || ''}`.trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').toUpperCase();
      if (cleanStudentName) {
        mediaToDelete.push(`certificates/${cleanStudentName}.pdf`);
        mediaToDelete.push(`certificates/${cleanStudentName}_Project.pdf`);
        mediaToDelete.push(`certificates/${cleanStudentName}_Internship.pdf`);
      }
    } catch {}

    if (this.storageService && mediaToDelete.length > 0) {
      try {
        await this.storageService.deleteMultipleMedia(mediaToDelete);
      } catch (fileErr: any) {
        this.logger.warn(`Failed to delete media for student ${id}: ${fileErr?.message}`);
      }
    }

    // Comprehensive cascade purge across all student progress, activities, records in Course Mode and Live Mode
    try {
      await this.userRepo.manager.query('SET FOREIGN_KEY_CHECKS = 0;');

      // 1. Course Mode records
      await this.userRepo.manager.query('DELETE FROM student_courses WHERE student_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM lesson_progress WHERE student_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM lesson_bookmarks WHERE student_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM lesson_notes WHERE student_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM quiz_attempts WHERE student_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM assignment_submissions WHERE student_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM assignment_students WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM project_submissions WHERE student_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM project_assignments WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM certificates WHERE student_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM course_reviews WHERE student_id = ?', [id]).catch(() => {});

      // Course discussions & comments
      await this.userRepo.manager.query('DELETE FROM course_discussion_comments WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query(
        'DELETE FROM course_discussion_comments WHERE post_id IN (SELECT id FROM course_discussion_posts WHERE user_id = ?)',
        [id],
      ).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM course_discussion_posts WHERE user_id = ?', [id]).catch(() => {});

      // 2. Live Mode & Attendance records
      await this.userRepo.manager.query('DELETE FROM live_class_students WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM live_class_viewed_students WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM student_attendance WHERE student_id = ?', [id]).catch(() => {});

      // Meet sessions & chat
      await this.userRepo.manager.query('DELETE FROM meet_attendance WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM meet_chat_messages WHERE sender_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query(
        'DELETE FROM meet_invitation_jobs WHERE participant_id IN (SELECT id FROM meet_participants WHERE user_id = ?)',
        [id],
      ).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM meet_participants WHERE user_id = ?', [id]).catch(() => {});

      // 3. System logs & user profile
      await this.userRepo.manager.query('DELETE FROM notifications WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM login_history WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM password_reset_otps WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM student_profiles WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM users WHERE id = ?', [id]).catch(() => {});
    } finally {
      await this.userRepo.manager.query('SET FOREIGN_KEY_CHECKS = 1;').catch(() => {});
    }

    await this.auditLogRepo.save({
      user_id: currentUser.id,
      action: `Deleted student account: ${email} and fully purged all records across Course & Live modes`,
      ip_address: ip,
    });

    return { message: 'Student and all associated progress deleted successfully' };
  }

  async toggleStatus(id: number, currentUser: User, ip?: string) {
    const student = await this.userRepo.findOne({ where: { id, role: 'STUDENT' } });
    if (!student) throw new NotFoundException('Student not found');

    student.is_active = !student.is_active;
    await this.userRepo.save(student);

    await this.auditLogRepo.save({
      user_id: currentUser.id,
      action: `Toggled student status: ${student.email} to ${student.is_active ? 'active' : 'inactive'}`,
      ip_address: ip,
    });

    return {
      message: `Student status changed to ${student.is_active ? 'active' : 'inactive'}`,
      is_active: student.is_active,
    };
  }

  async extend(id: number, dto: any, currentUser: User, ip?: string) {
    const student = await this.userRepo.findOne({
      where: { id, role: 'STUDENT' },
      relations: {student_profile:true} as any,
    });
    if (!student) throw new NotFoundException('Student not found');

    let profile = student.student_profile;
    if (!profile) {
      profile = this.profileRepo.create({ user_id: student.id });
    }

    const duration = dto.course_duration;
    if (dto.start_date && String(dto.start_date).trim()) {
      profile.enrollment_date = String(dto.start_date).trim();
    } else if (!profile.enrollment_date) {
      profile.enrollment_date = this.todayDateStr();
    }
    let newEndDate = dto.end_date && String(dto.end_date).trim() ? String(dto.end_date).trim() : '';

    if (!newEndDate) {
      const days = parseInt(duration || '30', 10) || 30;
      const todayStr = this.todayDateStr();
      // If expired or missing, renew from today. Otherwise extend from current expiration date
      const isAlreadyExpired = !profile.expiration_date || profile.expiration_date < todayStr;
      const baseDateStr = isAlreadyExpired ? todayStr : profile.expiration_date;
      newEndDate = this.addDaysToDateStr(baseDateStr, days);
    }

    profile.expiration_date = newEndDate;
    await this.profileRepo.save(profile);

    student.is_active = newEndDate >= this.todayDateStr();
    await this.userRepo.save(student);

    await this.auditLogRepo.save({
      user_id: currentUser.id,
      action: `Renewed/Extended student course access: ${student.email} (Valid until: ${newEndDate})`,
      ip_address: ip,
    });

    const todayStr = this.todayDateStr();
    const daysRemaining = Math.max(0, Math.ceil((new Date(`${newEndDate.slice(0, 10)}T00:00:00.000Z`).getTime() - new Date(`${todayStr}T00:00:00.000Z`).getTime()) / 86400000));
    const totalDays = this.diffDaysBetween(profile.enrollment_date, newEndDate) ?? (daysRemaining || 365);

    return {
      message: 'Student course duration renewed successfully',
      is_active: student.is_active,
      start_date: profile.enrollment_date,
      end_date: newEndDate,
      student_id: student.id,
      course_duration: totalDays,
      days_remaining: daysRemaining,
      is_expired: !student.is_active,
    };
  }

  async changeCategories(id: number, dto: any, currentUser: User, ip?: string) {
    const student = await this.userRepo.findOne({ where: { id, role: 'STUDENT' } });
    if (!student) throw new NotFoundException('Student not found');

    const courseOrCatIds = dto.categories || dto.courses || [];
    await this.studentCourseRepo.delete({ student_id: student.id });

    const courses = await this.courseRepo
      .createQueryBuilder('c')
      .where('c.id IN (:...ids) OR c.category_id IN (:...ids)', {
        ids: courseOrCatIds.length ? courseOrCatIds : [0],
      })
      .getMany();

    for (const c of courses) {
      await this.studentCourseRepo.save({
        student_id: student.id,
        course_id: c.id,
      });
    }

    await this.auditLogRepo.save({
      user_id: currentUser.id,
      action: `Changed course assignments for student: ${student.email}`,
      ip_address: ip,
    });

    return {
      message: 'Student courses updated successfully',
      courses: courses.map((c) => c.title),
    };
  }

  async getProgress(id: number) {
    const student = await this.userRepo.findOne({
      where: { id, role: 'STUDENT' },
      relations: {student_profile:true} as any,
    });
    if (!student) throw new NotFoundException('Student not found');

    const profile = student.student_profile;
    const lessonsCompleted = await this.lessonProgressRepo.count({
      where: { student_id: student.id, completed: true },
    });
    const logins = await this.loginHistoryRepo.find({
      where: { user_id: student.id },
      order: { login_time: 'DESC' },
      take: 15,
    });
    const attendances = await this.attendanceRepo.find({
      where: { student_id: student.id },
      order: { date: 'DESC' },
      take: 30,
    });
    const submissions = await this.assignmentSubRepo.find({
      where: { student_id: student.id },
      relations: {assignment:true} as any,
    });

    return {
      email: student.email,
      first_name: student.first_name,
      last_name: student.last_name,
      course_duration: this.diffDaysBetween(profile?.enrollment_date, profile?.expiration_date) ?? 365,
      start_date: profile?.enrollment_date,
      end_date: profile?.expiration_date,
      lessons_completed: lessonsCompleted,
      logins: logins.map((l) => ({
        timestamp: l.login_time,
        ip_address: l.ip_address,
        user_agent: l.device,
      })),
      attendance: attendances.map((a) => ({
        date: a.date,
        status: a.status,
        first_login: a.logged_at ? new Date(a.logged_at).toTimeString().split(' ')[0] : null,
      })),
      assignments: submissions.map((sub) => ({
        id: sub.id,
        assignment_title: sub.assignment?.title,
        status: sub.score !== null ? 'Graded' : 'Submitted',
        score: sub.score,
        feedback: sub.feedback,
      })),
    };
  }

  async logAttendance(id: number, dto: any) {
    const student = await this.userRepo.findOne({ where: { id, role: 'STUDENT' } });
    if (!student) throw new NotFoundException('Student not found');

    const statusVal = dto.status || 'PRESENT';
    const targetDate = dto.date || new Date().toISOString().split('T')[0];

    let att = await this.attendanceRepo.findOne({
      where: { student_id: student.id, date: targetDate },
    });
    if (!att) {
      att = this.attendanceRepo.create({
        student_id: student.id,
        date: targetDate,
        status: statusVal,
      });
    } else {
      att.status = statusVal;
    }
    await this.attendanceRepo.save(att);

    return {
      message: 'Attendance recorded successfully',
      date: att.date,
      status: att.status,
    };
  }

  async deleteAttendance(id: number, dateStr: string) {
    const student = await this.userRepo.findOne({ where: { id, role: 'STUDENT' } });
    if (!student) throw new NotFoundException('Student not found');

    const att = await this.attendanceRepo.findOne({
      where: { student_id: student.id, date: dateStr },
    });
    if (!att) throw new NotFoundException('Attendance record not found for the given date.');

    await this.attendanceRepo.remove(att);
    return { message: 'Attendance record deleted successfully.' };
  }

  async bulkExport(trackType?: string) {
    const qb = this.userRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.student_profile', 'sp')
      .where('u.role = :role', { role: 'STUDENT' });

    if (trackType === 'LIVE') {
      qb.andWhere("sp.student_type IN ('LIVE', 'LIVE_CLASS')");
    } else if (trackType === 'COURSE') {
      qb.andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)");
    }

    const students = await qb.getMany();

    const rows = ['email,first_name,last_name,phone,course_duration,start_date,end_date,status'];
    for (const s of students) {
      const p = s.student_profile;
      const durationDays = this.diffDaysBetween(p?.enrollment_date, p?.expiration_date) ?? 365;
      rows.push(
        [
          s.email,
          s.first_name,
          s.last_name,
          s.phone_number || '',
          durationDays,
          p?.enrollment_date || '',
          p?.expiration_date || '',
          s.is_active ? 'Active' : 'Inactive',
        ].join(','),
      );
    }
    return rows.join('\n');
  }

  async sendWelcomeEmail(user: User, profile: StudentProfile, rawPassword?: string, duration?: string | number) {
    try {
      const isLive = profile?.student_type === 'LIVE_CLASS' || profile?.student_type === 'LIVE';
      const subjectKey = isLive ? 'welcome_email_live_student_subject' : 'welcome_email_student_subject';
      const bodyKey = isLive ? 'welcome_email_live_student_body' : 'welcome_email_student_body';

      const subjectSetting = await this.settingsRepo.findOne({ where: { key: subjectKey } });
      const bodySetting = await this.settingsRepo.findOne({ where: { key: bodyKey } });

      const defaultCourseSubject = 'Welcome to Hadescore LMS — Your Login Details';
      const defaultCourseBody = `Hi {{full_name}},

Welcome to Hadescore LMS! Your account has been created for the Course Track.

Here are your login credentials:
• Email: {{email}}
• Password: {{password}}
• Login URL: {{login_url}}
• Access Validity: {{start_date}} to {{end_date}} ({{duration}} Days)

Please log in and update your temporary password in Profile Settings. Once signed in, you can access your enrolled courses, watch video lessons, and complete assignments at your own pace.

If you have any questions or need any help, feel free to reply to this email or reach us at info@hadescoretech.com.

Best regards,
Hadescore Team`;

      const defaultLiveSubject = 'Welcome to Hadescore LMS — Live Mentoring Account Details';
      const defaultLiveBody = `Hi {{full_name}},

Welcome to Hadescore LMS! Your account has been created for the Live Mentorship Track.

Here are your login credentials:
• Email: {{email}}
• Password: {{password}}
• Student Portal: {{login_url}}
• Access Validity: {{start_date}} to {{end_date}} ({{duration}} Days)

Please sign in and change your temporary password in Profile Settings. You can check your Live Class schedule to see upcoming interactive sessions with your assigned mentor.

Please join your live classes on time with your camera and microphone ready.

If you have any questions or need any guidance, feel free to reply to this email or reach us at info@hadescoretech.com.

Best regards,
Hadescore Team`;

      const rawSubject = (subjectSetting?.value || (isLive ? defaultLiveSubject : defaultCourseSubject)).trim();
      const rawBody = (bodySetting?.value || (isLive ? defaultLiveBody : defaultCourseBody)).trim();

      const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Student';
      const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const loginUrl = `${baseUrl}/login`;
      const pass = rawPassword || 'hadescore123';
      const roleStr = isLive ? 'Live Student' : 'Course Student';
      const startDate = profile?.enrollment_date || this.todayDateStr();
      const endDate = profile?.expiration_date || '';
      const computedDays = this.diffDaysBetween(startDate, endDate);
      const dur = String(computedDays ?? duration ?? '365');

      const finalSubject = rawSubject
        .replace(/\{\{\s*full_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*student_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*email\s*\}\}/gi, user.email)
        .replace(/\{\{\s*role\s*\}\}/gi, roleStr);

      const finalBody = rawBody
        .replace(/\{\{\s*full_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*student_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*email\s*\}\}/gi, user.email)
        .replace(/\{\{\s*role\s*\}\}/gi, roleStr)
        .replace(/\{\{\s*password\s*\}\}/gi, pass)
        .replace(/\{\{\s*login_url\s*\}\}/gi, loginUrl)
        .replace(/\{\{\s*duration\s*\}\}/gi, dur)
        .replace(/\{\{\s*start_date\s*\}\}/gi, startDate)
        .replace(/\{\{\s*end_date\s*\}\}/gi, endDate || 'Active');

      const finalHtml = this.emailService.formatEmailHtml(finalSubject, finalBody);
      const sent = await this.emailService.sendEmail(user.email, finalSubject, finalBody, finalHtml);
      if (sent) {
        this.logger.log(`Welcome email successfully sent to ${user.email}`);
      } else {
        this.logger.warn(`Failed to deliver welcome email to ${user.email}`);
      }
      return sent;
    } catch (e: any) {
      this.logger.error(`sendWelcomeEmail error: ${e.message}`);
      return false;
    }
  }

  async resendCredentials(id: number, currentUser: User, ip?: string) {
    const student = await this.userRepo.findOne({
      where: { id, role: 'STUDENT' },
      relations: { student_profile: true } as any,
    });
    if (!student) throw new NotFoundException('Student account not found');

    const tempPassword = `Hadescore@${Math.floor(1000 + Math.random() * 9000)}`;
    student.password = PasswordUtil.hashPassword(tempPassword);
    await this.userRepo.save(student);

    const sent = await this.sendWelcomeEmail(student, student.student_profile, tempPassword);

    await this.auditLogRepo.save({
      user_id: currentUser.id,
      action: `Resent login credentials to student: ${student.email}`,
      ip_address: ip,
    });

    return {
      success: true,
      message: sent
        ? `Account login credentials successfully emailed to ${student.email}!`
        : `Credentials updated, but email delivery failed. Password: ${tempPassword}`,
    };
  }

  async resetPassword(id: number, dto: { password?: string }, currentUser: User, ip?: string) {
    const student = await this.userRepo.findOne({
      where: [{ id, role: 'STUDENT' }, { id, role: 'student' as any }],
      relations: { student_profile: true } as any,
    });
    if (!student) throw new NotFoundException('Student account not found');
    const newPassword = dto?.password?.trim();
    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters long.');
    }
    student.password = PasswordUtil.hashPassword(newPassword);
    await this.userRepo.save(student);

    await this.auditLogRepo.save({
      user_id: currentUser.id,
      action: `Reset password manually for student: ${student.email}`,
      ip_address: ip,
    });

    return {
      success: true,
      message: `Password successfully updated for ${student.email}`,
    };
  }
}
