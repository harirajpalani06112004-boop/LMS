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

const ROOT_EMAIL = 'hadescore.apex.technologies@gmail.com';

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

      profileData.phone = user.phone_number || '';
      profileData.profile_photo = '';
      profileData.course_duration = 365;
      profileData.start_date = profile?.enrollment_date || '';
      profileData.end_date = profile?.expiration_date || '';
      profileData.notes = profile?.flag_reason || '';
      profileData.categories = categories;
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
      .andWhere('u.email != :rootEmail', { rootEmail: ROOT_EMAIL })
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

    // Send Dynamic Welcome Email from Settings (configured in Email Templates page)
    await this.sendStaffWelcomeEmail(user, rawPassword);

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

      const defaultSubject = 'Welcome to Hadescore LMS - Faculty & Mentor Account Credentials';
      const defaultBody = `Dear {{full_name}},

Welcome to the academic team! Your Staff & Mentor account has been successfully provisioned.

ACCOUNT CREDENTIALS
--------------------------------------------------
Mentor Name: {{full_name}}
Registered Email: {{email}}
Account Role: {{role}}
Temporary Password: {{password}}

{{login_url}}

Please sign in using the button above to access your teaching dashboard and update your password.

Best regards,
Hadescore LMS Academic Team`;

      const rawSubject = (subjectSetting?.value || defaultSubject).trim();
      const rawBody = (bodySetting?.value || defaultBody).trim();

      const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Staff / Mentor';
      const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const loginUrl = `${baseUrl}/staff/login`;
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

  async deleteStaff(id: number, adminUser: User, ip?: string) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Staff user not found.');
    if (user.email === ROOT_EMAIL) {
      throw new ForbiddenException('The root administrator account cannot be deleted.');
    }

    const email = user.email;

    // 1. Delete all courses & recorded playback sessions created by or assigned to this staff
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
        await this.storageService.deleteMultipleMedia(mediaToDelete);

        // Delete lessons
        await this.userRepo.manager.query(
          'DELETE FROM lessons WHERE module_id IN (SELECT id FROM modules WHERE course_id IN (?))',
          [cIds],
        );
        // Delete modules
        await this.userRepo.manager.query('DELETE FROM modules WHERE course_id IN (?)', [cIds]);
        // Delete quizzes & assignments
        await this.userRepo.manager.query('DELETE FROM quizzes WHERE course_id IN (?)', [cIds]);
        await this.userRepo.manager.query('DELETE FROM assignments WHERE course_id IN (?)', [cIds]);
        // Delete student enrollments in these courses
        await this.userRepo.manager.query('DELETE FROM student_courses WHERE course_id IN (?)', [cIds]);
        // Delete courses
        await this.userRepo.manager.query('DELETE FROM courses WHERE id IN (?)', [cIds]);
      }
    } catch (courseErr: any) {
      this.logger.warn(`Cleanup staff courses notice: ${courseErr.message}`);
    }

    // 2. Clean up meet sessions where staff is assigned mentor or organizer
    try {
      await this.userRepo.manager.query(
        'DELETE FROM meet_participants WHERE user_id = ?',
        [id],
      );
      await this.userRepo.manager.query(
        'DELETE FROM meet_sessions WHERE organizer_id = ? OR assigned_mentor_id = ?',
        [id, id],
      );
    } catch (meetErr: any) {
      this.logger.warn(`Cleanup staff meet sessions notice: ${meetErr.message}`);
    }

    // 3. Unassign students assigned to this mentor
    try {
      await this.userRepo.manager.query(
        'UPDATE student_profiles SET mentor_id = NULL, assigned_staff_id = NULL WHERE mentor_id = ? OR assigned_staff_id = ?',
        [id, id],
      );
    } catch (stuErr: any) {
      this.logger.warn(`Unassign students notice: ${stuErr.message}`);
    }

    // 4. Delete staff profile
    try {
      await this.staffProfileRepo.delete({ user_id: id });
    } catch {}

    // 5. Remove user
    await this.userRepo.remove(user);

    await this.auditLogRepo.save({
      user_id: adminUser.id,
      action: `Deleted Staff user account and cascaded recorded sessions: ${email}`,
      ip_address: ip,
    });
    return { message: 'Staff deleted successfully' };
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

  // ── Admin Manager (Root only) ────────────────────────────────
  async getAdmins(user: User) {
    if (user.email !== ROOT_EMAIL) {
      throw new ForbiddenException('Only the root administrator can access this endpoint.');
    }
    const admins = await this.userRepo.find({
      where: { role: 'SUPER_ADMIN' },
      order: { created_at: 'ASC' },
    });
    return admins.map((a) => ({
      id: a.id,
      email: a.email,
      first_name: a.first_name,
      last_name: a.last_name,
      is_active: a.is_active,
      date_joined: a.created_at,
      is_root: a.email === ROOT_EMAIL,
    }));
  }

  async createAdmin(dto: any, user: User, ip?: string) {
    if (user.email !== ROOT_EMAIL) {
      throw new ForbiddenException('Only the root administrator can access this endpoint.');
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
      action: `Root created new Admin account: ${email}`,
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
    if (user.email !== ROOT_EMAIL) {
      throw new ForbiddenException('Only the root administrator can access this endpoint.');
    }
    const admin = await this.userRepo.findOne({ where: { id, role: 'SUPER_ADMIN' } });
    if (!admin) throw new NotFoundException({ error: 'Admin not found.' });
    if (admin.email === ROOT_EMAIL) {
      throw new ForbiddenException({ error: 'Cannot modify the root account.' });
    }

    admin.is_active = !admin.is_active;
    await this.userRepo.save(admin);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Root ${admin.is_active ? 'activated' : 'deactivated'} Admin: ${admin.email}`,
      ip_address: ip,
    });

    return { is_active: admin.is_active };
  }

  async resetAdminPassword(id: number, password: string, user: User, ip?: string) {
    if (user.email !== ROOT_EMAIL) {
      throw new ForbiddenException('Only the root administrator can access this endpoint.');
    }
    const admin = await this.userRepo.findOne({ where: { id, role: 'SUPER_ADMIN' } });
    if (!admin) throw new NotFoundException({ error: 'Admin not found.' });

    admin.password = PasswordUtil.hashPassword(password);
    await this.userRepo.save(admin);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Root reset password for Admin: ${admin.email}`,
      ip_address: ip,
    });

    return { message: `Password updated for ${admin.email}.` };
  }

  async deleteAdmin(id: number, user: User, ip?: string) {
    if (user.email !== ROOT_EMAIL) {
      throw new ForbiddenException('Only the root administrator can access this endpoint.');
    }
    const admin = await this.userRepo.findOne({ where: { id, role: 'SUPER_ADMIN' } });
    if (!admin) throw new NotFoundException({ error: 'Admin not found.' });
    if (admin.email === ROOT_EMAIL) {
      throw new ForbiddenException({ error: 'The root account cannot be deleted.' });
    }

    const email = admin.email;
    await this.userRepo.remove(admin);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Root deleted Admin account: ${email}`,
      ip_address: ip,
    });

    return { message: `Admin ${email} deleted.` };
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
