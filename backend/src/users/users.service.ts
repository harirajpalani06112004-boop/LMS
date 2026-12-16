import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  User,
  StaffProfile,
  StudentProfile,
  Category,
  StudentAttendance,
  LoginHistory,
  AuditLog,
  LessonProgress,
  QuizAttempt,
  AssignmentSubmission,
  StudentCourse,
  PlatformSetting,
} from '../entities';
import { PasswordUtil } from '../common/password.util';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';

const MASTER_ADMIN_EMAIL = 'harirajhadescoretech@gmail.com';

const ROOT_EMAILS = [
  'hadescore.apex.technologies@gmail.com',
  MASTER_ADMIN_EMAIL,
];

const isMasterAdmin = (email?: string): boolean => {
  if (!email) return false;
  return email.toLowerCase().trim() === MASTER_ADMIN_EMAIL;
};

const isRootEmail = (email?: string): boolean => {
  if (!email) return false;
  return ROOT_EMAILS.includes(email.toLowerCase().trim());
};

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(StaffProfile)
    private staffProfileRepo: Repository<StaffProfile>,
    @InjectRepository(StudentProfile)
    private studentProfileRepo: Repository<StudentProfile>,
    @InjectRepository(Category)
    private categoryRepo: Repository<Category>,
    @InjectRepository(StudentAttendance)
    private attendanceRepo: Repository<StudentAttendance>,
    @InjectRepository(LoginHistory)
    private loginHistoryRepo: Repository<LoginHistory>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    @InjectRepository(LessonProgress)
    private lessonProgressRepo: Repository<LessonProgress>,
    @InjectRepository(QuizAttempt)
    private quizAttemptRepo: Repository<QuizAttempt>,
    @InjectRepository(AssignmentSubmission)
    private assignmentSubRepo: Repository<AssignmentSubmission>,
    @InjectRepository(StudentCourse)
    private studentCourseRepo: Repository<StudentCourse>,
    @InjectRepository(PlatformSetting)
    private settingsRepo: Repository<PlatformSetting>,
    private emailService: EmailService,
    private storageService: StorageService,
  ) {}

  // ── Profile ──────────────────────────────────────────────────
  async getProfile(user: User) {
    let cleanFirst = (user.first_name || '').trim();
    let cleanLast = (user.last_name || '').trim();
    if (cleanLast.includes('@')) cleanLast = '';
    if (cleanFirst.includes('@')) cleanFirst = cleanFirst.split('@')[0];
    const cleanFullName = `${cleanFirst} ${cleanLast}`.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '').trim();
    const fallbackName = user.role?.toUpperCase() === 'SUPER_ADMIN' ? 'Admin' : user.role?.toUpperCase() === 'STAFF' ? 'Mentor' : 'Student';

    const profileData: any = {
      id: user.id,
      email: user.email,
      first_name: cleanFirst || fallbackName,
      last_name: cleanLast,
      name: cleanFullName || fallbackName,
      role: user.role,
    };

    let attendanceMarked = false;
    const isStudent = user.role?.toUpperCase() === 'STUDENT';
    const todayStr = new Date().toISOString().split('T')[0];

    if (isStudent) {
      const existing = await this.attendanceRepo.findOne({
        where: { student_id: user.id, date: todayStr },
      });
      if (!existing) {
        await this.attendanceRepo.save({
          student_id: user.id,
          date: todayStr,
          status: 'present',
        });
        attendanceMarked = true;
      }

      const profile = await this.studentProfileRepo.findOne({
        where: { user_id: user.id },
      });
      const enrolledCourses = await this.studentCourseRepo.find({
        where: { student_id: user.id },
        relations: {course:true} as any,
      });
      const categories = enrolledCourses
        .map((sc) => sc.course?.title)
        .filter(Boolean);

      const startDateStr = profile?.enrollment_date || '';
      const endDateStr = profile?.expiration_date || '';
      const daysRemaining = endDateStr
        ? Math.max(0, Math.ceil((new Date(`${String(endDateStr).slice(0, 10)}T00:00:00.000Z`).getTime() - new Date(`${todayStr}T00:00:00.000Z`).getTime()) / 86400000))
        : 0;
      const totalDays = (startDateStr && endDateStr)
        ? Math.max(1, Math.round((new Date(`${String(endDateStr).slice(0, 10)}T00:00:00.000Z`).getTime() - new Date(`${String(startDateStr).slice(0, 10)}T00:00:00.000Z`).getTime()) / 86400000))
        : (daysRemaining || 365);

      profileData.phone = user.phone_number || '';
      profileData.profile_photo = '';
      profileData.course_duration = totalDays;
      profileData.start_date = startDateStr;
      profileData.end_date = endDateStr;
      profileData.days_remaining = daysRemaining;
      profileData.notes = profile?.flag_reason || '';
      profileData.categories = categories;
      profileData.student_type = profile?.student_type || 'COURSE';
      profileData.is_live = profile?.student_type === 'LIVE' || profile?.student_type === 'LIVE_CLASS';
      profileData.attendance_marked = attendanceMarked;
      profileData.student_type = profile?.student_type || (profile?.enrolled_categories?.length ? 'LIVE_CLASS' : 'COURSE');
      profileData.assigned_staff_id = profile?.mentor_id || null;
      profileData.mentor_id = profile?.mentor_id || null;
      profileData.enrolled_categories = profile?.enrolled_categories || [];
    } else if (user.role?.toUpperCase() === 'STAFF') {
      const profile = await this.staffProfileRepo.findOne({
        where: { user_id: user.id },
      });
      profileData.phone = user.phone_number || '';
      profileData.category = profile?.department || null;
      profileData.category_name = profile?.department || null;
    }

    return profileData;
  }

  async updateProfile(user: User, data: any) {
    if (data.first_name !== undefined) user.first_name = data.first_name;
    if (data.last_name !== undefined) user.last_name = data.last_name;
    if (data.phone !== undefined) user.phone_number = data.phone;

    if (data.password && String(data.password).trim()) {
      user.password = PasswordUtil.hashPassword(String(data.password).trim());
    }

    await this.userRepo.save(user);

    if (user.role?.toUpperCase() === 'STUDENT') {
      const profile = await this.studentProfileRepo.findOne({
        where: { user_id: user.id },
      });
      if (profile && data.notes !== undefined) {
        profile.flag_reason = data.notes;
        await this.studentProfileRepo.save(profile);
      }
    }

    return {
      message: 'Profile updated successfully',
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
    };
  }

  // ── Attendance & Stats ───────────────────────────────────────
  async getAttendance(user: User) {
    const records = await this.attendanceRepo.find({
      where: { student_id: user.id },
      order: { date: 'ASC' },
    });

    const presentCount = records.filter(
      (r) => r.status?.toLowerCase() === 'present',
    ).length;
    const absentCount = records.filter(
      (r) => r.status?.toLowerCase() === 'absent',
    ).length;
    const lateCount = records.filter(
      (r) => r.status?.toLowerCase() === 'late',
    ).length;
    const totalDays = records.length;
    const attendedCount = presentCount + lateCount;
    const attendancePercentage =
      totalDays > 0 ? Math.round((attendedCount / totalDays) * 10000) / 100 : 100.0;

    return {
      present_count: presentCount,
      absent_count: absentCount,
      late_count: lateCount,
      total_days: totalDays,
      attendance_percentage: attendancePercentage,
      records: records.map((r) => ({
        id: r.id,
        date: r.date,
        status: r.status,
        first_login: r.logged_at ? new Date(r.logged_at).toTimeString().split(' ')[0] : null,
      })),
    };
  }

  async getLoginHistory(user: User) {
    const records = await this.loginHistoryRepo.find({
      where: { user_id: user.id },
      order: { login_time: 'DESC' },
      take: 20,
    });
    return records.map((r) => ({
      id: r.id,
      timestamp: r.login_time,
      ip_address: r.ip_address,
      user_agent: r.device,
    }));
  }

  async getLeaderboard() {
    const students = await this.userRepo.find({
      where: { role: 'STUDENT', is_active: true },
    });

    const board = [];
    for (const student of students) {
      const lessonsCount = await this.lessonProgressRepo.count({
        where: { student_id: student.id, completed: true },
      });
      const quizzesCount = await this.quizAttemptRepo.count({
        where: { student_id: student.id, passed: true },
      });
      const assignmentsCount = await this.assignmentSubRepo.count({
        where: { student_id: student.id },
      });

      const score = lessonsCount * 10 + quizzesCount * 50 + assignmentsCount * 100;
      const fullName = `${student.first_name} ${student.last_name}`.trim();

      board.push({
        id: student.id,
        email: student.email,
        name: fullName || student.email,
        lessons_completed: lessonsCount,
        quizzes_passed: quizzesCount,
        assignments_submitted: assignmentsCount,
        score,
      });
    }

    board.sort((a, b) => b.score - a.score);
    return board;
  }

  async getAchievements(user: User) {
    const loginHistories = await this.loginHistoryRepo.find({
      where: { user_id: user.id },
      order: { login_time: 'DESC' },
    });

    const uniqueDates = Array.from(
      new Set(
        loginHistories.map(
          (h) => new Date(h.login_time).toISOString().split('T')[0],
        ),
      ),
    ).sort((a, b) => b.localeCompare(a));

    let streak = 0;
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    if (uniqueDates.length > 0 && (uniqueDates[0] === today || uniqueDates[0] === yesterday)) {
      streak = 1;
      for (let i = 0; i < uniqueDates.length - 1; i++) {
        const d1 = new Date(uniqueDates[i]).getTime();
        const d2 = new Date(uniqueDates[i + 1]).getTime();
        if (Math.round((d1 - d2) / 86400000) === 1) {
          streak++;
        } else {
          break;
        }
      }
    }

    const lessonsCount = await this.lessonProgressRepo.count({
      where: { student_id: user.id, completed: true },
    });
    const quizzesCount = await this.quizAttemptRepo.count({
      where: { student_id: user.id, passed: true },
    });
    const assignmentsCount = await this.assignmentSubRepo.count({
      where: { student_id: user.id },
    });

    const badges = [
      {
        id: 'quick_starter',
        title: 'Quick Starter',
        description: 'Submitted your first assignment',
        unlocked: assignmentsCount >= 1,
        unlocked_at: assignmentsCount >= 1 ? new Date() : null,
      },
      {
        id: 'quiz_master',
        title: 'Quiz Master',
        description: 'Passed any course checkpoint quiz',
        unlocked: quizzesCount >= 1,
        unlocked_at: quizzesCount >= 1 ? new Date() : null,
      },
      {
        id: 'persistent_scholar',
        title: 'Persistent Scholar',
        description: 'Achieved a 3-day login streak',
        unlocked: streak >= 3,
        unlocked_at: streak >= 3 ? new Date() : null,
      },
      {
        id: 'perfect_attender',
        title: 'Perfect Scholar',
        description: 'Completed at least 5 lesson videos',
        unlocked: lessonsCount >= 5,
        unlocked_at: lessonsCount >= 5 ? new Date() : null,
      },
    ];

    return {
      streak,
      lessons_completed: lessonsCount,
      quizzes_passed: quizzesCount,
      assignments_submitted: assignmentsCount,
      badges,
    };
  }

  // ── Mentors ──────────────────────────────────────────────────
  async getMentors() {
    const mentors = await this.userRepo.find({
      where: { role: 'STAFF', is_active: true },
      relations: {staff_profile:true} as any,
    });

    return mentors.map((m) => {
      const baseName = `${m.first_name} ${m.last_name}`.trim() || m.email;
      const dept = m.staff_profile?.department;
      return {
        id: m.id,
        name: dept ? `${baseName} (${dept})` : baseName,
        email: m.email,
      };
    });
  }

  // ── Staff Management ─────────────────────────────────────────
  async getStaff() {
    const staffUsers = await this.userRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.staff_profile', 'sp')
      .where('u.role = :role', { role: 'STAFF' })
      .andWhere('u.email NOT IN (:...rootEmails)', { rootEmails: ROOT_EMAILS })
      .getMany();

    // Calculate assigned mentees count per staff member
    const menteeCounts = await this.studentProfileRepo
      .createQueryBuilder('sp')
      .select('sp.mentor_id', 'mentor_id')
      .addSelect('COUNT(sp.id)', 'count')
      .where('sp.mentor_id IS NOT NULL')
      .groupBy('sp.mentor_id')
      .getRawMany();

    const menteeCountMap = new Map<number, number>();
    for (const r of menteeCounts) {
      if (r.mentor_id) menteeCountMap.set(Number(r.mentor_id), Number(r.count));
    }

    // Fetch categories to resolve category names if stored as IDs
    const allCategories = await this.categoryRepo.find();
    const catMap = new Map<number, string>(allCategories.map((c) => [c.id, c.name]));

    return staffUsers.map((u) => {
      const catId = u.staff_profile?.category_id;
      const rawDept = u.staff_profile?.department || '';
      const numDept = Number(rawDept);
      const isNumeric = !isNaN(numDept) && rawDept.trim() !== '';

      let resolvedName = rawDept;
      if (catId && catMap.has(Number(catId))) {
        resolvedName = catMap.get(Number(catId))!;
      } else if (isNumeric && catMap.has(numDept)) {
        resolvedName = catMap.get(numDept)!;
      }

      return {
        id: u.id,
        email: u.email,
        first_name: u.first_name,
        last_name: u.last_name,
        role: u.role,
        is_active: u.is_active,
        phone: u.phone_number || '',
        department: resolvedName || '',
        category: catId || (isNumeric ? numDept : null),
        category_name: resolvedName || null,
        assigned_students_count: menteeCountMap.get(u.id) || 0,
      };
    });
  }

  async createStaff(dto: any, adminUser: User, ip?: string) {
    const email = (dto.email || '').trim().toLowerCase();
    if (!email) {
      throw new BadRequestException({ email: ['Email address is required.'] });
    }

    let user = await this.userRepo.findOne({ where: { email } });
    const rawPassword = dto.password || 'hadescore123';
    const hashedPassword = PasswordUtil.hashPassword(rawPassword);

    if (user) {
      user.first_name = dto.first_name || user.first_name;
      user.last_name = dto.last_name || user.last_name;
      user.role = 'STAFF';
      user.is_staff = true;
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
        role: 'STAFF',
        is_staff: true,
        is_active: true,
      });
      await this.userRepo.save(user);
    }

    let deptValue = dto.department || '';
    let catId: number | null = null;
    if (dto.category) {
      const parsedCatId = Number(dto.category);
      if (!isNaN(parsedCatId)) {
        const cat = await this.categoryRepo.findOne({ where: { id: parsedCatId } });
        deptValue = cat ? cat.name : String(dto.category);
        catId = parsedCatId;
      } else {
        deptValue = String(dto.category);
      }
    }

    let staffProfile = await this.staffProfileRepo.findOne({
      where: { user_id: user.id },
    });
    if (!staffProfile) {
      staffProfile = this.staffProfileRepo.create({
        user_id: user.id,
        department: deptValue || '',
        category_id: catId,
        is_mentor: true,
      });
    } else {
      staffProfile.department = deptValue || staffProfile.department;
      if (catId !== null) staffProfile.category_id = catId;
      staffProfile.is_mentor = true;
    }
    await this.staffProfileRepo.save(staffProfile);

    // Send Dynamic Welcome Email asynchronously so slow/blocked SMTP never stalls staff creation
    setImmediate(() => {
      this.sendStaffWelcomeEmail(user, rawPassword).catch(() => {});
    });

    await this.auditLogRepo.save({
      user_id: adminUser.id,
      action: `Created/Updated Staff user account: ${user.email}`,
      ip_address: ip,
    });

    return {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
      is_active: user.is_active,
      department: staffProfile.department,
      category_name: staffProfile.department,
    };
  }

  async updateStaff(id: number, dto: any, adminUser: User, ip?: string) {
    const user = await this.userRepo.findOne({
      where: { id, role: 'STAFF' },
      relations: {staff_profile:true} as any,
    });
    if (!user) throw new NotFoundException('Staff user not found.');

    if (dto.first_name !== undefined) user.first_name = dto.first_name;
    if (dto.last_name !== undefined) user.last_name = dto.last_name;
    if (dto.is_active !== undefined) user.is_active = dto.is_active;
    if (dto.password) user.password = PasswordUtil.hashPassword(dto.password);
    await this.userRepo.save(user);

    if (dto.department !== undefined || dto.category !== undefined) {
      let sp = user.staff_profile;
      if (!sp) {
        sp = this.staffProfileRepo.create({ user_id: user.id });
      }
      let updateDept = dto.department || '';
      let catId: number | null = null;
      if (dto.category) {
        const parsedCatId = Number(dto.category);
        if (!isNaN(parsedCatId)) {
          const cat = await this.categoryRepo.findOne({ where: { id: parsedCatId } });
          updateDept = cat ? cat.name : String(dto.category);
          catId = parsedCatId;
        } else {
          updateDept = String(dto.category);
        }
      }
      sp.department = updateDept || sp.department;
      if (catId !== null) sp.category_id = catId;
      sp.is_mentor = true;
      await this.staffProfileRepo.save(sp);
    }

    await this.auditLogRepo.save({
      user_id: adminUser.id,
      action: `Updated Staff user account: ${user.email}`,
      ip_address: ip,
    });

    return {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
      is_active: user.is_active,
      department: user.staff_profile?.department || '',
      category_name: user.staff_profile?.department || '',
    };
  }

  async sendStaffWelcomeEmail(user: User, rawPassword?: string) {
    try {
      const subjectSetting = await this.settingsRepo.findOne({
        where: { key: 'welcome_email_staff_subject' },
      });
      const bodySetting = await this.settingsRepo.findOne({
        where: { key: 'welcome_email_staff_body' },
      });

      const defaultSubject = 'Welcome to Hadescore LMS — Staff & Mentor Account Details';
      const defaultBody = `Hi {{full_name}},

Welcome to Hadescore LMS! Your faculty account has been set up with mentor access privileges.

Here are your login details:
• Email: {{email}}
• Password: {{password}}
• Staff Portal: {{login_url}}

Please sign in and update your temporary password in Profile Settings. From your staff dashboard, you can view your assigned students, schedule live sessions, and review assignments and capstone submissions.

If you need any administrative assistance, please feel free to reach out to us at info@hadescoretech.com.

Best regards,
Hadescore Team`;

      const rawSubject = (subjectSetting?.value || defaultSubject).trim();
      const rawBody = (bodySetting?.value || defaultBody).trim();

      const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Staff / Mentor';
      const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const loginUrl = `${baseUrl}/login`;
      const pass = rawPassword || 'hadescore123';

      const finalSubject = rawSubject
        .replace(/\{\{\s*full_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*staff_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*mentor_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*email\s*\}\}/gi, user.email)
        .replace(/\{\{\s*role\s*\}\}/gi, 'Staff / Academic Mentor');

      const finalBody = rawBody
        .replace(/\{\{\s*full_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*staff_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*mentor_name\s*\}\}/gi, fullName)
        .replace(/\{\{\s*email\s*\}\}/gi, user.email)
        .replace(/\{\{\s*role\s*\}\}/gi, 'Staff / Academic Mentor')
        .replace(/\{\{\s*password\s*\}\}/gi, pass)
        .replace(/\{\{\s*login_url\s*\}\}/gi, loginUrl);

      const finalHtml = this.emailService.formatEmailHtml(finalSubject, finalBody);
      const sent = await this.emailService.sendEmail(user.email, finalSubject, finalBody, finalHtml);
      if (sent) {
        this.logger.log(`Staff welcome email successfully sent to ${user.email}`);
      } else {
        this.logger.warn(`Failed to deliver staff welcome email to ${user.email}`);
      }
      return sent;
    } catch (e: any) {
      this.logger.error(`sendStaffWelcomeEmail error: ${e.message}`);
      return false;
    }
  }

  async resendStaffCredentials(id: number, adminUser: User, ip?: string) {
    const user = await this.userRepo.findOne({ where: { id, role: 'STAFF' } });
    if (!user) throw new NotFoundException('Staff user not found.');

    const tempPassword = `Hadescore@${Math.floor(1000 + Math.random() * 9000)}`;
    user.password = PasswordUtil.hashPassword(tempPassword);
    await this.userRepo.save(user);

    const sent = await this.sendStaffWelcomeEmail(user, tempPassword);

    await this.auditLogRepo.save({
      user_id: adminUser.id,
      action: `Resent credentials to Staff user: ${user.email}`,
      ip_address: ip,
    });

    return {
      success: true,
      message: sent
        ? `Staff login credentials successfully emailed to ${user.email}!`
        : `Staff credentials updated, but email delivery failed. Password: ${tempPassword}`,
    };
  }

  async deleteStudentCascade(id: number, currentUser: User, ip?: string) {
    const student = await this.userRepo.findOne({ where: { id } });
    if (!student) throw new NotFoundException('Student not found');

    const email = student.email;
    const mediaToDelete: string[] = [];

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

    try {
      await this.userRepo.manager.query('SET FOREIGN_KEY_CHECKS = 0;');

      // Course Mode records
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

      // Live Mode & Attendance records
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

      // System logs & user profile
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

  async deleteStaff(id: number, adminUser: User, ip?: string) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Staff user not found.');
    if (isRootEmail(user.email)) {
      throw new ForbiddenException('The root administrator account cannot be deleted.');
    }

    const email = user.email;

    try {
      await this.userRepo.manager.query('SET FOREIGN_KEY_CHECKS = 0;');

      // 1. Delete all courses created by or mentored by this staff
      try {
        const staffCourses: any[] = await this.userRepo.manager.query(
          'SELECT id, thumbnail, thumbnail_url, banner FROM courses WHERE created_by_id = ? OR mentor_id = ?',
          [id, id],
        );
        if (staffCourses.length > 0) {
          const cIds = staffCourses.map((c) => c.id);
          const mediaToDelete: string[] = [];
          for (const sc of staffCourses) {
            if (sc.thumbnail) mediaToDelete.push(sc.thumbnail);
            if (sc.thumbnail_url) mediaToDelete.push(sc.thumbnail_url);
            if (sc.banner) mediaToDelete.push(sc.banner);
          }

          // Collect lesson files for Cloudflare cleanup
          try {
            const staffLessons: any[] = await this.userRepo.manager.query(
              'SELECT video_url, pdf_ppt_url, zip_source_url, thumbnail FROM lessons WHERE module_id IN (SELECT id FROM modules WHERE course_id IN (?))',
              [cIds],
            );
            for (const sl of staffLessons) {
              if (sl.video_url) mediaToDelete.push(sl.video_url);
              if (sl.pdf_ppt_url) mediaToDelete.push(sl.pdf_ppt_url);
              if (sl.zip_source_url) mediaToDelete.push(sl.zip_source_url);
              if (sl.thumbnail) mediaToDelete.push(sl.thumbnail);
            }
          } catch {}

          // Purge all files from Cloudflare R2 and Stream
          if (this.storageService && mediaToDelete.length > 0) {
            await this.storageService.deleteMultipleMedia(mediaToDelete).catch(() => {});
          }

          // Delete lesson progress, bookmarks, notes
          await this.userRepo.manager.query(
            'DELETE FROM lesson_progress WHERE lesson_id IN (SELECT id FROM lessons WHERE module_id IN (SELECT id FROM modules WHERE course_id IN (?)))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query(
            'DELETE FROM lesson_bookmarks WHERE lesson_id IN (SELECT id FROM lessons WHERE module_id IN (SELECT id FROM modules WHERE course_id IN (?)))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query(
            'DELETE FROM lesson_notes WHERE lesson_id IN (SELECT id FROM lessons WHERE module_id IN (SELECT id FROM modules WHERE course_id IN (?)))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query('DELETE FROM videos WHERE course_id IN (?)', [cIds]).catch(() => {});
          await this.userRepo.manager.query(
            'DELETE FROM lessons WHERE module_id IN (SELECT id FROM modules WHERE course_id IN (?))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query('DELETE FROM modules WHERE course_id IN (?)', [cIds]).catch(() => {});

          // Delete quizzes, questions, quiz attempts
          await this.userRepo.manager.query(
            'DELETE FROM quiz_attempts WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id IN (?))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query(
            'DELETE FROM questions WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id IN (?))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query('DELETE FROM quizzes WHERE course_id IN (?)', [cIds]).catch(() => {});

          // Delete assignments, assignment submissions, assignment students
          await this.userRepo.manager.query(
            'DELETE FROM assignment_submissions WHERE assignment_id IN (SELECT id FROM assignments WHERE course_id IN (?))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query(
            'DELETE FROM assignment_students WHERE assignment_id IN (SELECT id FROM assignments WHERE course_id IN (?))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query('DELETE FROM assignments WHERE course_id IN (?)', [cIds]).catch(() => {});

          // Delete projects, project submissions, project assignments
          await this.userRepo.manager.query(
            'DELETE FROM project_submissions WHERE project_id IN (SELECT id FROM projects WHERE course_id IN (?))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query(
            'DELETE FROM project_assignments WHERE project_id IN (SELECT id FROM projects WHERE course_id IN (?))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query('DELETE FROM projects WHERE course_id IN (?)', [cIds]).catch(() => {});

          // Delete student enrollments, certificates, reviews, discussions for these courses
          await this.userRepo.manager.query('DELETE FROM student_courses WHERE course_id IN (?)', [cIds]).catch(() => {});
          await this.userRepo.manager.query('DELETE FROM certificates WHERE course_id IN (?)', [cIds]).catch(() => {});
          await this.userRepo.manager.query('DELETE FROM course_reviews WHERE course_id IN (?)', [cIds]).catch(() => {});
          await this.userRepo.manager.query(
            'DELETE FROM course_discussion_comments WHERE post_id IN (SELECT id FROM course_discussion_posts WHERE course_id IN (?))',
            [cIds],
          ).catch(() => {});
          await this.userRepo.manager.query('DELETE FROM course_discussion_posts WHERE course_id IN (?)', [cIds]).catch(() => {});

          // Delete courses
          await this.userRepo.manager.query('DELETE FROM courses WHERE id IN (?)', [cIds]).catch(() => {});
        }
      } catch (courseErr: any) {
        this.logger.warn(`Cleanup staff courses notice: ${courseErr.message}`);
      }

      // 2. Clean up live classes created/mentored by this staff
      try {
        await this.userRepo.manager.query(
          'DELETE FROM live_class_viewed_students WHERE live_class_id IN (SELECT id FROM live_classes WHERE mentor_id = ? OR created_by_id = ?)',
          [id, id],
        ).catch(() => {});
        await this.userRepo.manager.query(
          'DELETE FROM live_class_students WHERE live_class_id IN (SELECT id FROM live_classes WHERE mentor_id = ? OR created_by_id = ?)',
          [id, id],
        ).catch(() => {});
        await this.userRepo.manager.query(
          'DELETE FROM live_classes WHERE mentor_id = ? OR created_by_id = ?',
          [id, id],
        ).catch(() => {});
      } catch (liveErr: any) {
        this.logger.warn(`Cleanup staff live classes notice: ${liveErr.message}`);
      }

      // 3. Clean up meet sessions where staff is assigned mentor or organizer
      try {
        await this.userRepo.manager.query(
          'DELETE FROM meet_invitation_jobs WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ? OR assigned_mentor_id = ?)',
          [id, id],
        ).catch(() => {});
        await this.userRepo.manager.query(
          'DELETE FROM meet_chat_messages WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ? OR assigned_mentor_id = ?)',
          [id, id],
        ).catch(() => {});
        await this.userRepo.manager.query(
          'DELETE FROM meet_attendance WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ? OR assigned_mentor_id = ?)',
          [id, id],
        ).catch(() => {});
        // Purge meet recordings from Cloudflare before deleting DB records
        try {
          const staffRecs: any[] = await this.userRepo.manager.query(
            'SELECT file_path FROM meet_recordings WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ? OR assigned_mentor_id = ?)',
            [id, id],
          );
          const recFiles = staffRecs.map((r) => r.file_path).filter(Boolean);
          if (recFiles.length > 0 && this.storageService) {
            await this.storageService.deleteMultipleMedia(recFiles).catch(() => {});
          }
        } catch {}

        await this.userRepo.manager.query(
          'DELETE FROM meet_recordings WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ? OR assigned_mentor_id = ?)',
          [id, id],
        ).catch(() => {});
        await this.userRepo.manager.query(
          'DELETE FROM meet_participants WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ? OR assigned_mentor_id = ?)',
          [id, id],
        ).catch(() => {});
        await this.userRepo.manager.query(
          'DELETE FROM meet_sessions WHERE organizer_id = ? OR assigned_mentor_id = ?',
          [id, id],
        ).catch(() => {});
      } catch (meetErr: any) {
        this.logger.warn(`Cleanup staff meet sessions notice: ${meetErr.message}`);
      }

      // 4. Staff's own meet participation & chats
      try {
        await this.userRepo.manager.query('DELETE FROM meet_attendance WHERE user_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query('DELETE FROM meet_chat_messages WHERE sender_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query(
          'DELETE FROM meet_invitation_jobs WHERE participant_id IN (SELECT id FROM meet_participants WHERE user_id = ?)',
          [id],
        ).catch(() => {});
        await this.userRepo.manager.query('DELETE FROM meet_participants WHERE user_id = ?', [id]).catch(() => {});
      } catch {}

      // 5. Staff's own discussions / comments
      try {
        await this.userRepo.manager.query('DELETE FROM course_discussion_comments WHERE user_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query(
          'DELETE FROM course_discussion_comments WHERE post_id IN (SELECT id FROM course_discussion_posts WHERE user_id = ?)',
          [id],
        ).catch(() => {});
        await this.userRepo.manager.query('DELETE FROM course_discussion_posts WHERE user_id = ?', [id]).catch(() => {});
      } catch {}

      // 6. Unassign students & other references
      try {
        await this.userRepo.manager.query(
          'UPDATE student_profiles SET mentor_id = NULL, assigned_staff_id = NULL WHERE mentor_id = ? OR assigned_staff_id = ?',
          [id, id],
        ).catch(() => {});
        await this.userRepo.manager.query('UPDATE project_assignments SET assigned_by_id = NULL WHERE assigned_by_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query('UPDATE project_submissions SET reviewed_by_id = NULL WHERE reviewed_by_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query('UPDATE assignment_submissions SET graded_by_id = NULL WHERE graded_by_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query('UPDATE certificates SET issued_by_id = NULL WHERE issued_by_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query('UPDATE courses SET mentor_id = NULL WHERE mentor_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query('UPDATE live_classes SET mentor_id = NULL WHERE mentor_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query('UPDATE meet_sessions SET assigned_mentor_id = NULL WHERE assigned_mentor_id = ?', [id]).catch(() => {});
      } catch (stuErr: any) {
        this.logger.warn(`Unassign references notice: ${stuErr.message}`);
      }

      // 7. Staff profile & user logs
      try {
        await this.staffProfileRepo.delete({ user_id: id }).catch(() => {});
        await this.userRepo.manager.query('DELETE FROM notifications WHERE user_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query('DELETE FROM login_history WHERE user_id = ?', [id]).catch(() => {});
        await this.userRepo.manager.query('DELETE FROM password_reset_otps WHERE user_id = ?', [id]).catch(() => {});
      } catch {}

      // 8. Delete user record
      await this.userRepo.manager.query('DELETE FROM users WHERE id = ?', [id]).catch(() => {});
    } finally {
      await this.userRepo.manager.query('SET FOREIGN_KEY_CHECKS = 1;').catch(() => {});
    }

    await this.auditLogRepo.save({
      user_id: adminUser.id,
      action: `Deleted Staff user account and cascaded all courses, meets, and activities: ${email}`,
      ip_address: ip,
    });
    return { message: 'Staff and all associated courses, meets, and activities deleted successfully' };
  }

  async resetStaffPassword(id: number, password: string, adminUser: User, ip?: string) {
    if (!password) {
      throw new BadRequestException({ error: 'password field is required' });
    }
    const user = await this.userRepo.findOne({ where: { id, role: 'STAFF' } });
    if (!user) throw new NotFoundException('Staff user not found.');

    user.password = PasswordUtil.hashPassword(password);
    await this.userRepo.save(user);

    await this.auditLogRepo.save({
      user_id: adminUser.id,
      action: `Reset password for Staff user: ${user.email}`,
      ip_address: ip,
    });

    return { message: 'Password reset successfully' };
  }

  // ── Admin Manager ─────────────────────────────────────────────
  async getAdmins(user: User) {
    if (!isRootEmail(user.email)) {
      throw new ForbiddenException('Only administrators can access this endpoint.');
    }
    const admins = await this.userRepo.find({
      where: { role: 'SUPER_ADMIN' },
      order: { created_at: 'ASC' },
    });

    const isCurrentMaster = isMasterAdmin(user.email);

    // If current user is not Master Admin (Hariraj), hide Hariraj from the list completely!
    const filteredAdmins = admins.filter((a) => {
      if (!isCurrentMaster && isMasterAdmin(a.email)) {
        return false; // Hidden from regular root / company admin!
      }
      return true;
    });

    return filteredAdmins.map((a) => ({
      id: a.id,
      email: a.email,
      first_name: a.first_name,
      last_name: a.last_name,
      is_active: a.is_active,
      date_joined: a.created_at,
      // For Master Admin, ONLY himself is marked as un-deletable root; all other admins can be managed!
      is_root: isCurrentMaster ? isMasterAdmin(a.email) : isRootEmail(a.email),
    }));
  }

  async createAdmin(dto: any, user: User, ip?: string) {
    if (!isRootEmail(user.email)) {
      throw new ForbiddenException('Only administrators can access this endpoint.');
    }
    const email = (dto.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new BadRequestException({ error: 'A valid email is required.' });
    }

    const existing = await this.userRepo.findOne({ where: { email } });
    if (existing) {
      throw new BadRequestException({ error: 'An account with this email already exists.' });
    }

    const password = dto.password?.trim() || 'hadescore@admin123';
    const admin = this.userRepo.create({
      username: email,
      email,
      password: PasswordUtil.hashPassword(password),
      first_name: dto.first_name || '',
      last_name: dto.last_name || '',
      role: 'SUPER_ADMIN',
      is_staff: true,
      is_superuser: true,
      is_active: true,
    });
    await this.userRepo.save(admin);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Admin created new Admin account: ${email}`,
      ip_address: ip,
    });

    return {
      id: admin.id,
      email: admin.email,
      first_name: admin.first_name,
      last_name: admin.last_name,
      is_active: admin.is_active,
      date_joined: admin.created_at,
      is_root: false,
    };
  }

  async toggleAdminStatus(id: number, user: User, ip?: string) {
    if (!isRootEmail(user.email)) {
      throw new ForbiddenException('Only administrators can access this endpoint.');
    }
    const admin = await this.userRepo.findOne({ where: { id, role: 'SUPER_ADMIN' } });
    if (!admin) throw new NotFoundException({ error: 'Admin not found.' });

    // Master Admin cannot be modified by anyone
    if (isMasterAdmin(admin.email)) {
      throw new ForbiddenException({ error: 'Cannot modify the Master Admin account.' });
    }

    // Only Master Admin can modify other root accounts
    if (!isMasterAdmin(user.email) && isRootEmail(admin.email)) {
      throw new ForbiddenException({ error: 'Cannot modify the root account.' });
    }

    admin.is_active = !admin.is_active;
    await this.userRepo.save(admin);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Admin ${admin.is_active ? 'activated' : 'deactivated'} Admin: ${admin.email}`,
      ip_address: ip,
    });

    return { is_active: admin.is_active };
  }

  async resetAdminPassword(id: number, password: string, user: User, ip?: string) {
    if (!isRootEmail(user.email)) {
      throw new ForbiddenException('Only administrators can access this endpoint.');
    }
    const admin = await this.userRepo.findOne({ where: { id, role: 'SUPER_ADMIN' } });
    if (!admin) throw new NotFoundException({ error: 'Admin not found.' });

    // Master Admin password cannot be reset by anyone other than himself
    if (isMasterAdmin(admin.email) && !isMasterAdmin(user.email)) {
      throw new ForbiddenException({ error: 'Cannot reset the Master Admin password.' });
    }

    // Only Master Admin can reset other root account passwords
    if (!isMasterAdmin(user.email) && isRootEmail(admin.email)) {
      throw new ForbiddenException({ error: 'Cannot reset the root account password.' });
    }

    admin.password = PasswordUtil.hashPassword(password);
    await this.userRepo.save(admin);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Admin reset password for Admin: ${admin.email}`,
      ip_address: ip,
    });

    return { message: `Password updated for ${admin.email}.` };
  }

  async deleteAdmin(id: number, user: User, ip?: string) {
    if (!isRootEmail(user.email)) {
      throw new ForbiddenException('Only administrators can access this endpoint.');
    }
    const admin = await this.userRepo.findOne({ where: { id, role: 'SUPER_ADMIN' } });
    if (!admin) throw new NotFoundException({ error: 'Admin not found.' });

    // Master Admin cannot be deleted
    if (isMasterAdmin(admin.email)) {
      throw new ForbiddenException({ error: 'The Master Admin account cannot be deleted.' });
    }

    // Regular admins cannot delete root accounts, but Master Admin CAN delete any admin (including hadescore.apex...)
    if (!isMasterAdmin(user.email) && isRootEmail(admin.email)) {
      throw new ForbiddenException({ error: 'The root account cannot be deleted.' });
    }

    const email = admin.email;

    try {
      await this.userRepo.manager.query('SET FOREIGN_KEY_CHECKS = 0;');

      // 1. Meet sessions organized by this admin
      await this.userRepo.manager.query(
        'DELETE FROM meet_invitation_jobs WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ?)',
        [id],
      ).catch(() => {});
      await this.userRepo.manager.query(
        'DELETE FROM meet_chat_messages WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ?)',
        [id],
      ).catch(() => {});
      await this.userRepo.manager.query(
        'DELETE FROM meet_attendance WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ?)',
        [id],
      ).catch(() => {});
      // Purge meet recordings from Cloudflare before deleting DB records
      try {
        const adminRecs: any[] = await this.userRepo.manager.query(
          'SELECT file_path FROM meet_recordings WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ?)',
          [id],
        );
        const recFiles = adminRecs.map((r) => r.file_path).filter(Boolean);
        if (recFiles.length > 0 && this.storageService) {
          await this.storageService.deleteMultipleMedia(recFiles).catch(() => {});
        }
      } catch {}

      await this.userRepo.manager.query(
        'DELETE FROM meet_recordings WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ?)',
        [id],
      ).catch(() => {});
      await this.userRepo.manager.query(
        'DELETE FROM meet_participants WHERE session_id IN (SELECT id FROM meet_sessions WHERE organizer_id = ?)',
        [id],
      ).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM meet_sessions WHERE organizer_id = ?', [id]).catch(() => {});

      // 2. Meet participation by this admin
      await this.userRepo.manager.query('DELETE FROM meet_attendance WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM meet_chat_messages WHERE sender_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query(
        'DELETE FROM meet_invitation_jobs WHERE participant_id IN (SELECT id FROM meet_participants WHERE user_id = ?)',
        [id],
      ).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM meet_participants WHERE user_id = ?', [id]).catch(() => {});

      // 3. Discussion posts & comments
      await this.userRepo.manager.query('DELETE FROM course_discussion_comments WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query(
        'DELETE FROM course_discussion_comments WHERE post_id IN (SELECT id FROM course_discussion_posts WHERE user_id = ?)',
        [id],
      ).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM course_discussion_posts WHERE user_id = ?', [id]).catch(() => {});

      // 4. Nullify created_by references
      await this.userRepo.manager.query('UPDATE courses SET created_by_id = NULL WHERE created_by_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('UPDATE live_classes SET created_by_id = NULL WHERE created_by_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('UPDATE assignments SET created_by_id = NULL WHERE created_by_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('UPDATE projects SET created_by_id = NULL WHERE created_by_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('UPDATE certificates SET issued_by_id = NULL WHERE issued_by_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('UPDATE student_profiles SET mentor_id = NULL WHERE mentor_id = ?', [id]).catch(() => {});

      // 5. User logs & notifications
      await this.userRepo.manager.query('DELETE FROM notifications WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM login_history WHERE user_id = ?', [id]).catch(() => {});
      await this.userRepo.manager.query('DELETE FROM password_reset_otps WHERE user_id = ?', [id]).catch(() => {});

      // 6. Delete user record
      await this.userRepo.manager.query('DELETE FROM users WHERE id = ?', [id]).catch(() => {});
    } finally {
      await this.userRepo.manager.query('SET FOREIGN_KEY_CHECKS = 1;').catch(() => {});
    }

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Admin permanently deleted Admin account: ${email}`,
      ip_address: ip,
    });

    return { message: `Admin ${email} deleted successfully.` };
  }

  async deleteUser(id: number, currentUser: User, ip?: string) {
    const target = await this.userRepo.findOne({ where: { id } });
    if (!target) throw new NotFoundException('User not found');
    const role = (target.role || '').toUpperCase();
    if (role === 'STUDENT') {
      return this.deleteStudentCascade(id, currentUser, ip);
    } else if (role === 'STAFF') {
      return this.deleteStaff(id, currentUser, ip);
    } else if (role === 'SUPER_ADMIN' || role === 'ADMIN') {
      return this.deleteAdmin(id, currentUser, ip);
    } else {
      return this.deleteStudentCascade(id, currentUser, ip);
    }
  }

  // ── Audit Logs (Root only) ───────────────────────────────────
  async getAuditLogs(query: any) {
    const qb = this.auditLogRepo
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.user', 'user')
      .orderBy('log.created_at', 'DESC')
      .take(100);

    // Filter by action
    if (query.action && query.action !== 'ALL') {
      qb.andWhere('log.action LIKE :action', { action: `%${query.action}%` });
    }

    // Filter by entity/target model
    if (query.entity && query.entity !== 'ALL') {
      qb.andWhere('log.target_model LIKE :entity', { entity: `%${query.entity}%` });
    }

    // Filter by user email
    if (query.user) {
      qb.andWhere('user.email LIKE :email', { email: `%${query.user}%` });
    }

    // Filter by date range
    if (query.date_from) {
      qb.andWhere('log.created_at >= :dateFrom', { dateFrom: query.date_from });
    }
    if (query.date_to) {
      const dateTo = new Date(query.date_to);
      dateTo.setHours(23, 59, 59, 999);
      qb.andWhere('log.created_at <= :dateTo', { dateTo });
    }

    // Search in action text
    if (query.search) {
      qb.andWhere('log.action LIKE :search', { search: `%${query.search}%` });
    }

    const logs = await qb.getMany();

    return logs.map((log) => {
      let entityType = log.target_model;
      if (!entityType) {
        const act = log.action || '';
        if (act.includes('Course')) entityType = 'Course';
        else if (act.includes('Module')) entityType = 'Module';
        else if (act.includes('Lesson')) entityType = 'Lesson';
        else if (act.includes('Quiz')) entityType = 'Quiz';
        else if (act.includes('Assignment')) entityType = 'Assignment';
        else if (act.includes('Live') || act.includes('Session') || act.includes('webinar')) entityType = 'Live Session';
        else if (act.includes('Student') || act.includes('student') || act.includes('Account') || act.includes('account') || act.includes('User')) entityType = 'User';
        else if (act.includes('Category')) entityType = 'Category';
        else if (act.includes('Certificate')) entityType = 'Certificate';
        else if (act.includes('Login') || act.includes('logged')) entityType = 'Auth';
        else entityType = 'System';
      }

      return {
        id: log.id,
        timestamp: log.created_at,
        user_name: log.user ? `${log.user.first_name} ${log.user.last_name}`.trim() || log.user.email : 'System Event',
        user_email: log.user?.email || 'system@lms.local',
        user_role: log.user?.role || 'SYSTEM',
        action: this.extractAction(log.action || ''),
        entity_type: entityType,
        entity_id: log.target_id ? parseInt(log.target_id) : null,
        description: log.action,
        ip_address: log.ip_address || '127.0.0.1',
        metadata: log.details || null,
      };
    });
  }

  private extractAction(actionText: string): string {
    // Extract action type from text
    if (actionText.includes('created') || actionText.includes('Created')) return 'CREATE';
    if (actionText.includes('updated') || actionText.includes('Updated')) return 'UPDATE';
    if (actionText.includes('deleted') || actionText.includes('Deleted')) return 'DELETE';
    if (actionText.includes('logged in') || actionText.includes('Login')) return 'LOGIN';
    if (actionText.includes('enrolled') || actionText.includes('Enrolled')) return 'ENROLL';
    if (actionText.includes('approved') || actionText.includes('Approved')) return 'APPROVE';
    if (actionText.includes('rejected') || actionText.includes('Rejected')) return 'REJECT';
    if (actionText.includes('graded') || actionText.includes('Graded')) return 'GRADE';
    return 'ACTION';
  }
}
