import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, IsNull, Not, Between, MoreThanOrEqual } from 'typeorm';
import {
  User,
  StudentProfile,
  StaffProfile,
  Course,
  LiveClass,
  Category,
  Quiz,
  QuizAttempt,
  Assignment,
  AssignmentSubmission,
  Lesson,
  LessonProgress,
  AuditLog,
  Notification,
  Certificate,
  StudentAttendance,
  StudentCourse,
  CourseDiscussionPost,
  MeetSession,
} from '../entities';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(StudentProfile)
    private studentProfileRepo: Repository<StudentProfile>,
    @InjectRepository(StaffProfile)
    private staffProfileRepo: Repository<StaffProfile>,
    @InjectRepository(Course)
    private courseRepo: Repository<Course>,
    @InjectRepository(LiveClass)
    private liveClassRepo: Repository<LiveClass>,
    @InjectRepository(MeetSession)
    private meetSessionRepo: Repository<MeetSession>,
    @InjectRepository(Category)
    private categoryRepo: Repository<Category>,
    @InjectRepository(Quiz)
    private quizRepo: Repository<Quiz>,
    @InjectRepository(QuizAttempt)
    private quizAttemptRepo: Repository<QuizAttempt>,
    @InjectRepository(Assignment)
    private assignmentRepo: Repository<Assignment>,
    @InjectRepository(AssignmentSubmission)
    private submissionRepo: Repository<AssignmentSubmission>,
    @InjectRepository(Lesson)
    private lessonRepo: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private progressRepo: Repository<LessonProgress>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    @InjectRepository(Notification)
    private notificationRepo: Repository<Notification>,
    @InjectRepository(Certificate)
    private certRepo: Repository<Certificate>,
    @InjectRepository(StudentAttendance)
    private attendanceRepo: Repository<StudentAttendance>,
    @InjectRepository(StudentCourse)
    private studentCourseRepo: Repository<StudentCourse>,
    @InjectRepository(CourseDiscussionPost)
    private discussionRepo: Repository<CourseDiscussionPost>,
  ) {}

  async getDashboardStats(user: User, liveMode: boolean = false) {
    let totalStaff = 0;
    let activeStaff = 0;
    let totalStudents = 0;
    let activeStudents = 0;
    let totalCourses = 0;
    let totalCategories = 0;
    let totalLessons = 0;
    let totalVideos = 0;
    let totalQuizzes = 0;
    let totalAssignments = 0;
    let pendingAssignments = 0;
    let certificatesIssued = 0;
    const isStaffUser = user?.role?.toUpperCase() === 'STAFF';

    if (liveMode) {
      // ── Live Mode: Mentors only ──
      totalStaff = await this.userRepo
        .createQueryBuilder('u')
        .innerJoin('u.staff_profile', 'sp')
        .where('u.role IN (:...roles)', { roles: ['STAFF', 'staff'] })
        .andWhere('sp.is_mentor = :isMentor', { isMentor: true })
        .getCount();

      activeStaff = await this.userRepo
        .createQueryBuilder('u')
        .innerJoin('u.staff_profile', 'sp')
        .where('u.role IN (:...roles)', { roles: ['STAFF', 'staff'] })
        .andWhere('u.is_active = :active', { active: true })
        .andWhere('sp.is_mentor = :isMentor', { isMentor: true })
        .getCount();

      // ── Live Mode: LIVE students only (LIVE_CLASS or LIVE) ──
      const totalStudentsQb = this.userRepo
        .createQueryBuilder('u')
        .innerJoin('u.student_profile', 'sp')
        .where('u.role IN (:...roles)', { roles: ['STUDENT', 'student'] })
        .andWhere("sp.student_type IN ('LIVE', 'LIVE_CLASS')");

      if (isStaffUser) {
        totalStudentsQb.andWhere('sp.mentor_id = :mentorId', { mentorId: user.id });
      }
      totalStudents = await totalStudentsQb.getCount();

      const activeStudentsQb = this.userRepo
        .createQueryBuilder('u')
        .innerJoin('u.student_profile', 'sp')
        .where('u.role IN (:...roles)', { roles: ['STUDENT', 'student'] })
        .andWhere('u.is_active = :active', { active: true })
        .andWhere("sp.student_type IN ('LIVE', 'LIVE_CLASS')");

      if (isStaffUser) {
        activeStudentsQb.andWhere('sp.mentor_id = :mentorId', { mentorId: user.id });
      }
      activeStudents = await activeStudentsQb.getCount();

      // ── Live Mode: LIVE categories only ──
      if (isStaffUser) {
        const staffProf = await this.staffProfileRepo.findOne({ where: { user_id: user.id } });
        totalCategories = staffProf?.category_id || staffProf?.department ? 1 : 0;
      } else {
        totalCategories = await this.categoryRepo.count({
          where: { category_type: 'LIVE' },
        });
      }

      // ── Live Mode: Mentoring tracks ──
      if (isStaffUser) {
        totalCourses = await this.courseRepo.count({
          where: { is_mentoring_track: true, created_by_id: user.id },
        });
      } else {
        totalCourses = await this.courseRepo.count({
          where: { is_mentoring_track: true },
        });
      }

      // ── Live Mode: Assignments & Pending Reviews ──
      if (isStaffUser) {
        totalAssignments = await this.assignmentRepo
          .createQueryBuilder('a')
          .where('a.created_by_id = :staffId', { staffId: user.id })
          .getCount();
      } else {
        totalAssignments = await this.assignmentRepo
          .createQueryBuilder('a')
          .leftJoin('a.course', 'c')
          .where('(c.is_mentoring_track = true OR a.course_id IS NULL)')
          .getCount();
      }

      const pendingSubmissionsQb = this.submissionRepo
        .createQueryBuilder('s')
        .innerJoin('s.student', 'stu')
        .leftJoin('stu.student_profile', 'sp')
        .innerJoin('s.assignment', 'a')
        .leftJoin('a.course', 'ac')
        .where('s.score IS NULL')
        .andWhere("(sp.student_type IN ('LIVE', 'LIVE_CLASS') OR sp.mentor_id IS NOT NULL OR a.course_id IS NULL OR ac.is_mentoring_track = true)");

      if (isStaffUser) {
        pendingSubmissionsQb.andWhere('sp.mentor_id = :mentorId', { mentorId: user.id });
      }
      pendingAssignments = await pendingSubmissionsQb.getCount();
    } else {
      // ── Course Mode: Staff / Mentors belong strictly to Live Mode ──
      totalStaff = 0;
      activeStaff = 0;

      // ── Course Mode: COURSE students only (COURSE or NULL) ──
      totalStudents = await this.userRepo
        .createQueryBuilder('u')
        .leftJoin('u.student_profile', 'sp')
        .where('u.role IN (:...roles)', { roles: ['STUDENT', 'student'] })
        .andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)")
        .getCount();

      activeStudents = await this.userRepo
        .createQueryBuilder('u')
        .leftJoin('u.student_profile', 'sp')
        .where('u.role IN (:...roles)', { roles: ['STUDENT', 'student'] })
        .andWhere('u.is_active = :active', { active: true })
        .andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)")
        .getCount();

      // ── Course Mode: COURSE categories only ──
      totalCategories = await this.categoryRepo
        .createQueryBuilder('c')
        .where("c.category_type = 'COURSE' OR c.category_type IS NULL")
        .getCount();

      // ── Course Mode: Standard courses ──
      totalCourses = await this.courseRepo
        .createQueryBuilder('c')
        .where('(c.is_mentoring_track = false OR c.is_mentoring_track IS NULL)')
        .getCount();

      totalLessons = await this.lessonRepo
        .createQueryBuilder('l')
        .innerJoin('l.module', 'm')
        .innerJoin('m.course', 'c')
        .where('(c.is_mentoring_track = false OR c.is_mentoring_track IS NULL)')
        .getCount();

      totalVideos = await this.lessonRepo
        .createQueryBuilder('l')
        .innerJoin('l.module', 'm')
        .innerJoin('m.course', 'c')
        .where('(c.is_mentoring_track = false OR c.is_mentoring_track IS NULL)')
        .andWhere("l.video_url IS NOT NULL AND l.video_url != ''")
        .getCount();

      totalQuizzes = await this.quizRepo
        .createQueryBuilder('q')
        .leftJoin('q.course', 'c')
        .leftJoin('q.module', 'm')
        .leftJoin('m.course', 'mc')
        .where('(c.is_mentoring_track = false OR mc.is_mentoring_track = false OR (c.is_mentoring_track IS NULL AND mc.is_mentoring_track IS NULL))')
        .andWhere('(q.course_id IS NOT NULL OR q.module_id IS NOT NULL)')
        .getCount();

      totalAssignments = await this.assignmentRepo
        .createQueryBuilder('a')
        .leftJoin('a.course', 'c')
        .leftJoin('a.module', 'm')
        .leftJoin('m.course', 'mc')
        .where('(c.is_mentoring_track = false OR mc.is_mentoring_track = false OR (c.is_mentoring_track IS NULL AND mc.is_mentoring_track IS NULL))')
        .andWhere('(a.course_id IS NOT NULL OR a.module_id IS NOT NULL)')
        .getCount();

      pendingAssignments = await this.submissionRepo
        .createQueryBuilder('s')
        .innerJoin('s.assignment', 'a')
        .leftJoin('a.course', 'c')
        .leftJoin('a.module', 'm')
        .leftJoin('m.course', 'mc')
        .where('s.score IS NULL')
        .andWhere('(c.is_mentoring_track = false OR mc.is_mentoring_track = false OR (c.is_mentoring_track IS NULL AND mc.is_mentoring_track IS NULL))')
        .andWhere('(a.course_id IS NOT NULL OR a.module_id IS NOT NULL)')
        .getCount();

      certificatesIssued = await this.certRepo
        .createQueryBuilder('cert')
        .leftJoin('cert.student', 'stu')
        .leftJoin('stu.student_profile', 'sp')
        .where('cert.is_valid = true')
        .andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)")
        .getCount();
    }

    const expiredStudents = Math.max(0, totalStudents - activeStudents);

    // ── Live Sessions & Live Classes Isolation ──
    let totalLiveClasses = 0;
    let liveClassesToday = 0;
    const trendDays: { date: string; count: number }[] = [];
    let attendancePercentage: number | null = null;

    if (liveMode) {
      // In Live Mode: strictly live sessions / live classes / mentoring meetings
      const meetBaseQb = this.meetSessionRepo
        .createQueryBuilder('ms')
        .leftJoin('ms.course', 'c')
        .where("ms.meeting_type IN ('LIVE_CLASS', 'LIVE_MODE', 'MENTOR_DOUBT', 'MENTOR_GROUP', 'STUDENT_LIVE') OR c.is_mentoring_track = true");

      if (isStaffUser) {
        meetBaseQb.andWhere('(ms.organizer_id = :staffId OR ms.assigned_mentor_id = :staffId)', {
          staffId: user.id,
        });
      }
      totalLiveClasses = await meetBaseQb.getCount();

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      const todayLiveQb = this.meetSessionRepo
        .createQueryBuilder('ms')
        .leftJoin('ms.course', 'c')
        .where('ms.scheduled_start_at BETWEEN :todayStart AND :todayEnd', { todayStart, todayEnd })
        .andWhere("ms.meeting_type IN ('LIVE_CLASS', 'LIVE_MODE', 'MENTOR_DOUBT', 'MENTOR_GROUP', 'STUDENT_LIVE') OR c.is_mentoring_track = true");

      if (isStaffUser) {
        todayLiveQb.andWhere('(ms.organizer_id = :staffId OR ms.assigned_mentor_id = :staffId)', {
          staffId: user.id,
        });
      }
      liveClassesToday = await todayLiveQb.getCount();

      // Attendance percentage strictly for Live Mode
      const totalAttendance = await this.attendanceRepo.count();
      if (totalAttendance > 0) {
        const presentCount = await this.attendanceRepo.count({
          where: { status: In(['present', 'PRESENT']) },
        });
        attendancePercentage = Math.round((presentCount / totalAttendance) * 100);
      } else if (totalStudents > 0) {
        attendancePercentage = Math.round((activeStudents / totalStudents) * 100);
      } else {
        attendancePercentage = 0;
      }

      // Trend for last 7 days
      for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
        const start = new Date(d);
        start.setHours(0, 0, 0, 0);
        const end = new Date(d);
        end.setHours(23, 59, 59, 999);

        const trendQb = this.meetSessionRepo
          .createQueryBuilder('ms')
          .leftJoin('ms.course', 'c')
          .where('ms.scheduled_start_at BETWEEN :start AND :end', { start, end })
          .andWhere("ms.meeting_type IN ('LIVE_CLASS', 'LIVE_MODE', 'MENTOR_DOUBT', 'MENTOR_GROUP', 'STUDENT_LIVE') OR c.is_mentoring_track = true");

        if (isStaffUser) {
          trendQb.andWhere('(ms.organizer_id = :staffId OR ms.assigned_mentor_id = :staffId)', {
            staffId: user.id,
          });
        }

        const count = await trendQb.getCount();
        trendDays.push({ date: dayName, count });
      }
    } else {
      // In Course Mode: Live classes and Attendance do NOT exist
      totalLiveClasses = 0;
      liveClassesToday = 0;
      attendancePercentage = null;
    }

    const todayDate = new Date().toISOString().split('T')[0];
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 30);
    const futureDateStr = futureDate.toISOString().split('T')[0];

    const expQb = this.studentProfileRepo
      .createQueryBuilder('sp')
      .leftJoinAndSelect('sp.user', 'u')
      .where('sp.expiration_date BETWEEN :todayDate AND :futureDateStr', { todayDate, futureDateStr });

    if (liveMode) {
      expQb.andWhere("sp.student_type IN ('LIVE', 'LIVE_CLASS')");
    } else {
      expQb.andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)");
    }
    if (isStaffUser) {
      expQb.andWhere('sp.mentor_id = :mentorId', { mentorId: user.id });
    }
    const expiringProfiles = await expQb.take(10).getMany();

    const upcomingExpiryStudents = expiringProfiles.map((p) => ({
      email: p.user?.email || 'Student',
      name: `${p.user?.first_name || ''} ${p.user?.last_name || ''}`.trim() || p.user?.username || 'Student',
      end_date: p.expiration_date || '',
    }));

    const studentGrowth: { week: string; count: number }[] = [];
    for (let i = 4; i >= 0; i--) {
      const start = new Date();
      start.setDate(start.getDate() - (i + 1) * 7);
      const end = new Date();
      end.setDate(end.getDate() - i * 7);

      const growthQb = this.userRepo
        .createQueryBuilder('u')
        .leftJoin('u.student_profile', 'sp')
        .where('u.role IN (:...roles)', { roles: ['STUDENT', 'student'] })
        .andWhere('u.created_at BETWEEN :start AND :end', { start, end });

      if (liveMode) {
        growthQb.andWhere("sp.student_type IN ('LIVE', 'LIVE_CLASS')");
      } else {
        growthQb.andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)");
      }
      if (isStaffUser) {
        growthQb.andWhere('sp.mentor_id = :mentorId', { mentorId: user.id });
      }

      const count = await growthQb.getCount();
      studentGrowth.push({ week: `Wk ${5 - i}`, count });
    }

    let studentSpecific = {
      assigned_courses_count: totalCourses,
      upcoming_live_classes: liveClassesToday,
      assignments_submitted: 0,
      assignments_graded: 0,
      certificates_count: 0,
      mentee_queries_count: 0,
    };

    let mentorInfo: any = null;
    let studentDomain: string | null = null;

    if (user && (user.role?.toUpperCase() === 'STUDENT' || user.role === 'student')) {
      const profile = await this.studentProfileRepo.findOne({
        where: { user_id: user.id },
        relations: { mentor: { staff_profile: true } } as any,
      });

      if (profile?.mentor) {
        mentorInfo = {
          id: profile.mentor.id,
          name: `${profile.mentor.first_name || ''} ${profile.mentor.last_name || ''}`.trim() || profile.mentor.email,
          email: profile.mentor.email,
          domain: profile.mentor.staff_profile?.department || 'Live Specialist',
        };
      }

      if (profile?.enrolled_categories && Array.isArray(profile.enrolled_categories) && profile.enrolled_categories.length > 0) {
        const catId = profile.enrolled_categories[0];
        const cat = await this.categoryRepo.findOne({ where: { id: catId } });
        if (cat) studentDomain = cat.name;
      }

      const mentorId = profile?.mentor_id || (profile?.mentor ? profile.mentor.id : null);
      let assignedCourses = 0;
      if (liveMode) {
        const courseQb = this.courseRepo
          .createQueryBuilder('c')
          .leftJoin('c.created_by', 'u')
          .where('c.is_published = true')
          .andWhere('c.is_mentoring_track = true');
        if (mentorId) {
          courseQb.andWhere('(c.created_by_id = :mentorId OR u.role IN (:...adminRoles))', {
            mentorId,
            adminRoles: ['SUPER_ADMIN', 'ADMIN'],
          });
        } else {
          courseQb.andWhere('u.role IN (:...adminRoles)', {
            adminRoles: ['SUPER_ADMIN', 'ADMIN'],
          });
        }
        assignedCourses = await courseQb.getCount();
      } else {
        if (profile?.is_enrolled_in_all) {
          assignedCourses = totalCourses;
        } else {
          assignedCourses = await this.studentCourseRepo.count({ where: { student_id: user.id } });
        }
      }

      const now = new Date();
      let upcomingLive = 0;
      if (liveMode) {
        const liveQb = this.meetSessionRepo
          .createQueryBuilder('ms')
          .leftJoin('ms.organizer', 'o')
          .where('ms.scheduled_start_at >= :now', { now })
          .andWhere("ms.status IN ('SCHEDULED', 'LIVE')")
          .andWhere("ms.meeting_type NOT IN ('COURSE_LIVE', 'COURSE_DOUBT')");
        if (mentorId) {
          liveQb.andWhere('(ms.assigned_mentor_id = :mentorId OR ms.organizer_id = :mentorId OR o.role IN (:...adminRoles))', {
            mentorId,
            adminRoles: ['SUPER_ADMIN', 'ADMIN'],
          });
        } else {
          liveQb.andWhere('o.role IN (:...adminRoles)', {
            adminRoles: ['SUPER_ADMIN', 'ADMIN'],
          });
        }
        upcomingLive = await liveQb.getCount();
      } else {
        upcomingLive = await this.meetSessionRepo.count({
          where: { scheduled_start_at: MoreThanOrEqual(now), status: In(['SCHEDULED', 'LIVE']), meeting_type: In(['COURSE_LIVE', 'COURSE_DOUBT']) },
        });
      }

      let studentTotalAssignments = totalAssignments;
      if (liveMode) {
        const aQb = this.assignmentRepo
          .createQueryBuilder('a')
          .leftJoin('a.course', 'c')
          .where('(c.is_mentoring_track = true OR a.course_id IS NULL)');
        if (mentorId) {
          aQb.andWhere('(a.created_by_id = :mentorId OR EXISTS (SELECT 1 FROM assignment_students ast WHERE ast.assignment_id = a.id AND ast.user_id = :studentId))', {
            mentorId,
            studentId: user.id,
          });
        } else {
          aQb.andWhere('EXISTS (SELECT 1 FROM assignment_students ast WHERE ast.assignment_id = a.id AND ast.user_id = :studentId)', {
            studentId: user.id,
          });
        }
        studentTotalAssignments = await aQb.getCount();
      }

      const submitted = await this.submissionRepo.count({
        where: { student_id: user.id },
      });

      const graded = await this.submissionRepo.count({
        where: { student_id: user.id, score: Not(IsNull()) },
      });

      const certs = await this.certRepo.count({
        where: { student_id: user.id, is_valid: true },
      });

      const queries = await this.discussionRepo.count({
        where: { user_id: user.id },
      });

      const todayDateStr = new Date().toISOString().split('T')[0];
      const accessStartDate = profile?.enrollment_date || null;
      const accessEndDate = profile?.expiration_date || null;
      const accessDaysRemaining = accessEndDate
        ? Math.max(0, Math.ceil((new Date(`${String(accessEndDate).slice(0, 10)}T00:00:00.000Z`).getTime() - new Date(`${todayDateStr}T00:00:00.000Z`).getTime()) / 86400000))
        : null;
      const accessDurationDays = (accessStartDate && accessEndDate)
        ? Math.max(1, Math.round((new Date(`${String(accessEndDate).slice(0, 10)}T00:00:00.000Z`).getTime() - new Date(`${String(accessStartDate).slice(0, 10)}T00:00:00.000Z`).getTime()) / 86400000))
        : accessDaysRemaining;

      studentSpecific = {
        assigned_courses_count: assignedCourses,
        upcoming_live_classes: upcomingLive,
        assignments_submitted: submitted,
        assignments_graded: graded,
        certificates_count: certs,
        mentee_queries_count: queries,
        total_assignments_scope: studentTotalAssignments,
        access_start_date: accessStartDate,
        access_end_date: accessEndDate,
        days_remaining: accessDaysRemaining,
        course_duration: accessDurationDays,
      } as any;
    }

    const logsQb = this.auditLogRepo
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.user', 'u')
      .orderBy('log.created_at', 'DESC');

    if (liveMode) {
      logsQb.where("log.action LIKE '%LIVE%' OR log.action LIKE '%MENTOR%' OR log.action LIKE '%DELIVERABLE%' OR log.action LIKE '%ATTENDANCE%' OR log.action LIKE '%MEET%'");
    } else {
      logsQb.where("log.action NOT LIKE '%LIVE%' AND log.action NOT LIKE '%MENTOR%' AND log.action NOT LIKE '%DELIVERABLE%' AND log.action NOT LIKE '%ATTENDANCE%'");
    }

    const recentLogs = await logsQb.take(20).getMany();

    const logsData = recentLogs.map((log) => ({
      id: log.id,
      user: log.user?.email || 'System',
      action: log.action,
      ip_address: log.ip_address,
      created_at: log.created_at,
    }));

    return {
      // User / Students
      total_staff: totalStaff,
      active_staff: activeStaff,
      total_students: totalStudents,
      active_students: activeStudents,
      expired_students: expiredStudents,
      expiring_soon: expiringProfiles.length,
      upcoming_expiry_students: upcomingExpiryStudents,
      student_growth: studentGrowth,

      // Courses & Content
      total_courses: (user && user.role?.toUpperCase() === 'STUDENT' && liveMode) ? (studentSpecific.assigned_courses_count ?? totalCourses) : totalCourses,
      courses_count: (user && user.role?.toUpperCase() === 'STUDENT' && liveMode) ? (studentSpecific.assigned_courses_count ?? totalCourses) : totalCourses,
      total_categories: totalCategories,
      categories_count: totalCategories,
      total_lessons: totalLessons,
      total_videos: totalVideos,
      total_quizzes: totalQuizzes,
      total_assignments: (user && user.role?.toUpperCase() === 'STUDENT' && liveMode) ? ((studentSpecific as any).total_assignments_scope ?? totalAssignments) : totalAssignments,
      certificates_issued: certificatesIssued,
      certificates_count: studentSpecific.certificates_count || certificatesIssued,

      // Live Classes & Sessions
      total_live_classes: totalLiveClasses,
      live_classes_today: liveClassesToday,
      today_live_classes: liveClassesToday,
      upcoming_live_classes: studentSpecific.upcoming_live_classes || liveClassesToday,
      live_classes_trend: trendDays,

      // Assignments & Submissions
      pending_assignments: pendingAssignments,
      assignments_submitted: studentSpecific.assignments_submitted,
      assignments_graded: studentSpecific.assignments_graded,

      // Metrics & Activity
      attendance_percentage: attendancePercentage,
      mentee_queries_count: studentSpecific.mentee_queries_count,
      assigned_courses_count: studentSpecific.assigned_courses_count || totalCourses,
      mentor_info: mentorInfo,
      student_domain: studentDomain,
      access_start_date: (studentSpecific as any).access_start_date ?? null,
      access_end_date: (studentSpecific as any).access_end_date ?? null,
      days_remaining: (studentSpecific as any).days_remaining ?? null,
      course_duration: (studentSpecific as any).course_duration ?? null,
      recent_logs: logsData,
      recent_activity: logsData,
    };
  }

  async getMentorAssignments(liveMode: boolean = true) {
    const staffUsers = await this.userRepo.find({
      where: { role: In(['STAFF', 'staff']), is_active: true },
      relations: { staff_profile: true } as any,
    });

    const mentorsData = [];
    for (const staff of staffUsers) {
      const assignedQb = this.studentProfileRepo
        .createQueryBuilder('sp')
        .leftJoinAndSelect('sp.user', 'u')
        .where('sp.mentor_id = :mentorId', { mentorId: staff.id });

      if (liveMode) {
        assignedQb.andWhere("sp.student_type IN ('LIVE', 'LIVE_CLASS')");
      } else {
        assignedQb.andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)");
      }

      const assignedProfiles = await assignedQb.getMany();

      const students = assignedProfiles.map((sp) => ({
        id: sp.user?.id,
        email: sp.user?.email,
        first_name: sp.user?.first_name,
        last_name: sp.user?.last_name,
        is_active: sp.user?.is_active,
        start_date: sp.enrollment_date,
        end_date: sp.expiration_date,
        categories: sp.enrolled_categories || [],
        student_type: sp.student_type || (liveMode ? 'LIVE_CLASS' : 'COURSE'),
        assignment_types: [liveMode ? 'LIVE_CLASS' : 'COURSE'],
      }));

      mentorsData.push({
        id: staff.id,
        email: staff.email,
        first_name: staff.first_name,
        last_name: staff.last_name,
        category: staff.staff_profile?.department || null,
        student_count: students.length,
        students,
      });
    }

    const unassignedQb = this.studentProfileRepo
      .createQueryBuilder('sp')
      .leftJoinAndSelect('sp.user', 'u')
      .where('sp.mentor_id IS NULL');

    if (liveMode) {
      unassignedQb.andWhere("sp.student_type IN ('LIVE', 'LIVE_CLASS')");
    } else {
      unassignedQb.andWhere("(sp.student_type = 'COURSE' OR sp.student_type IS NULL)");
    }

    const unassignedProfiles = await unassignedQb.getMany();

    const unassignedStudents = unassignedProfiles.map((sp) => ({
      id: sp.user?.id,
      email: sp.user?.email,
      first_name: sp.user?.first_name,
      last_name: sp.user?.last_name,
      is_active: sp.user?.is_active,
      start_date: sp.enrollment_date,
      end_date: sp.expiration_date,
      categories: sp.enrolled_categories || [],
      student_type: sp.student_type || (liveMode ? 'LIVE_CLASS' : 'COURSE'),
      assignment_types: [liveMode ? 'LIVE_CLASS' : 'COURSE'],
    }));

    return {
      mentors: mentorsData,
      unassigned_students: unassignedStudents,
      total_mentors: mentorsData.length,
      total_students: mentorsData.reduce((acc, m) => acc + m.student_count, 0) + unassignedStudents.length,
      total_unassigned: unassignedStudents.length,
    };
  }

  async getReports(isLiveMode: boolean = false) {
    // 1. Fetch all students with student profiles filtered strictly by track mode (COURSE vs LIVE)
    const rawStudents = await this.userRepo.find({
      where: { role: 'STUDENT' },
      relations: { student_profile: true } as any,
      order: { id: 'DESC' },
    });

    const students = rawStudents.filter((s) => {
      const sp = s.student_profile;
      const type = (sp?.student_type || '').toUpperCase();
      const isLiveStudent =
        type === 'LIVE' ||
        type === 'LIVE_CLASS' ||
        type.startsWith('LIVE') ||
        Boolean(sp?.mentor_id) ||
        (Array.isArray(sp?.enrolled_categories) && sp.enrolled_categories.length > 0);
      return isLiveMode ? isLiveStudent : !isLiveStudent;
    });

    // 2. Fetch all courses filtered strictly by track mode (COURSE vs LIVE)
    const allCoursesRaw = await this.courseRepo.find({
      relations: {
        modules: { lessons: true },
        category: true,
      } as any,
    });

    const allCourses = allCoursesRaw.filter((c: any) => {
      const catType = (c.category?.category_type || '').toUpperCase();
      const isLiveCourse = Boolean(c.is_mentoring_track || c.is_live_class || catType === 'LIVE');
      return isLiveMode ? isLiveCourse : !isLiveCourse;
    });

    const totalStudents = students.length;
    const totalCourses = allCourses.length;
    const totalLessons = allCourses.reduce(
      (sum, c) => sum + (c.modules?.reduce((mSum: number, m: any) => mSum + (m.lessons?.length || 0), 0) || 0),
      0,
    );
    const allQuizzes = await this.quizRepo.find();
    const allAssignments = await this.assignmentRepo.find();
    const totalQuizzes = allQuizzes.length;
    const totalAssignments = allAssignments.length;
    const totalTrackMilestones = Math.max(1, totalLessons + totalQuizzes + totalAssignments);
    const completedProgress = await this.progressRepo.count({ where: { completed: true } });

    const courseMilestonesMap = new Map<number, {
      title: string;
      lessonIds: Set<number>;
      quizIds: Set<number>;
      assignmentIds: Set<number>;
      totalMilestones: number;
    }>();

    for (const c of allCourses) {
      const lessonIds = new Set<number>();
      const moduleIds = new Set<number>();
      if (c.modules) {
        for (const m of c.modules) {
          moduleIds.add(m.id);
          if (m.lessons) {
            for (const l of m.lessons) {
              lessonIds.add(l.id);
            }
          }
        }
      }
      const quizIds = new Set<number>();
      for (const q of allQuizzes) {
        if (q.course_id === c.id || (q.module_id && moduleIds.has(q.module_id))) {
          quizIds.add(q.id);
        }
      }
      const assignmentIds = new Set<number>();
      for (const a of allAssignments) {
        if (a.course_id === c.id || (a.module_id && moduleIds.has(a.module_id))) {
          assignmentIds.add(a.id);
        }
      }
      courseMilestonesMap.set(c.id, {
        title: c.title,
        lessonIds,
        quizIds,
        assignmentIds,
        totalMilestones: lessonIds.size + quizIds.size + assignmentIds.size,
      });
    }

    // 3. Fetch completed lessons by student
    const allProgress = await this.progressRepo.find({ where: { completed: true } });
    const studentLessonsSetMap = new Map<number, Set<number>>();
    for (const p of allProgress) {
      const uId = p.student_id;
      if (uId && p.lesson_id) {
        if (!studentLessonsSetMap.has(uId)) {
          studentLessonsSetMap.set(uId, new Set());
        }
        studentLessonsSetMap.get(uId)!.add(p.lesson_id);
      }
    }

    // 3b. Fetch passed quizzes by student
    const allQuizAttempts = await this.quizAttemptRepo.find();
    const studentQuizzesMap = new Map<number, Set<number>>();
    for (const qa of allQuizAttempts) {
      const isPassed = qa.passed === true || (Number(qa.score) || 0) >= 50;
      if (isPassed && qa.student_id && qa.quiz_id) {
        if (!studentQuizzesMap.has(qa.student_id)) {
          studentQuizzesMap.set(qa.student_id, new Set());
        }
        studentQuizzesMap.get(qa.student_id)!.add(qa.quiz_id);
      }
    }

    // 3c. Fetch completed assignments by student
    const allSubmissions = await this.submissionRepo.find();
    const studentAssignmentsMap = new Map<number, Set<number>>();
    for (const sub of allSubmissions) {
      const isCompleted = (sub as any).status === 'GRADED' || sub.score !== null || Boolean(sub.submitted_at);
      if (isCompleted && sub.student_id && sub.assignment_id) {
        if (!studentAssignmentsMap.has(sub.student_id)) {
          studentAssignmentsMap.set(sub.student_id, new Set());
        }
        studentAssignmentsMap.get(sub.student_id)!.add(sub.assignment_id);
      }
    }

    // 4. Fetch certificates to detect completed courses
    const allCerts = await this.certRepo.find({ relations: { course: true } as any });
    const certifiedUsers = new Map<number, string[]>();
    for (const cert of allCerts) {
      if (!certifiedUsers.has(cert.student_id)) certifiedUsers.set(cert.student_id, []);
      if (cert.course?.title) certifiedUsers.get(cert.student_id)!.push(cert.course.title);
    }

    // 5. Fetch student enrollments
    const allEnrollments = await this.studentCourseRepo.find({ relations: { course: true } as any });
    const studentEnrolledCourseIdsMap = new Map<number, Set<number>>();
    for (const sc of allEnrollments) {
      const sId = sc.student_id || sc.student_profile_id;
      if (sId && sc.course_id) {
        if (!studentEnrolledCourseIdsMap.has(sId)) {
          studentEnrolledCourseIdsMap.set(sId, new Set());
        }
        studentEnrolledCourseIdsMap.get(sId)!.add(sc.course_id);
      }
    }

    // 6. Build rich student progress reports calculated strictly per enrolled course(s)
    const studentsReport = students.map((s) => {
      const enrolledIds = studentEnrolledCourseIdsMap.get(s.id) || new Set<number>();
      if (enrolledIds.size === 0 && s.student_profile?.id) {
        const profCourses = studentEnrolledCourseIdsMap.get(s.student_profile.id);
        if (profCourses) {
          for (const cid of profCourses) enrolledIds.add(cid);
        }
      }

      // If no explicit course record, map to first active course in this track
      if (enrolledIds.size === 0 && allCourses.length > 0) {
        const defaultCourse = allCourses[0];
        if (defaultCourse) enrolledIds.add(defaultCourse.id);
      }

      const requiredLessonIds = new Set<number>();
      const requiredQuizIds = new Set<number>();
      const requiredAssignmentIds = new Set<number>();
      const courseTitles: string[] = [];

      for (const cId of enrolledIds) {
        const cData = courseMilestonesMap.get(cId);
        if (cData) {
          if (!courseTitles.includes(cData.title)) courseTitles.push(cData.title);
          for (const lid of cData.lessonIds) requiredLessonIds.add(lid);
          for (const qid of cData.quizIds) requiredQuizIds.add(qid);
          for (const aid of cData.assignmentIds) requiredAssignmentIds.add(aid);
        }
      }

      const studentTotalMilestones = requiredLessonIds.size + requiredQuizIds.size + requiredAssignmentIds.size;

      const studentDoneLessons = studentLessonsSetMap.get(s.id) || new Set<number>();
      const studentDoneQuizzes = studentQuizzesMap.get(s.id) || new Set<number>();
      const studentDoneAssignments = studentAssignmentsMap.get(s.id) || new Set<number>();

      let completedLessons = 0;
      for (const lid of studentDoneLessons) {
        if (requiredLessonIds.has(lid) || requiredLessonIds.size === 0) completedLessons++;
      }

      let completedQuizzes = 0;
      for (const qid of studentDoneQuizzes) {
        if (requiredQuizIds.has(qid) || requiredQuizIds.size === 0) completedQuizzes++;
      }

      let completedAssignments = 0;
      for (const aid of studentDoneAssignments) {
        if (requiredAssignmentIds.has(aid) || requiredAssignmentIds.size === 0) completedAssignments++;
      }

      const totalCompletedMilestones = completedLessons + completedQuizzes + completedAssignments;
      const isCertified = certifiedUsers.has(s.id);

      // Accurate course progress percentage
      let pct = studentTotalMilestones > 0
        ? Math.round((totalCompletedMilestones / studentTotalMilestones) * 100)
        : 0;

      if (isCertified || (totalCompletedMilestones >= studentTotalMilestones && studentTotalMilestones > 0)) {
        pct = 100;
      }
      pct = Math.min(100, Math.max(0, pct));

      return {
        id: s.id,
        email: s.email,
        first_name: s.first_name || 'Student',
        last_name: s.last_name || '',
        is_active: s.is_active,
        course_duration: s.student_profile?.course_duration ? Number(s.student_profile.course_duration) : 90,
        lessons_completed: completedLessons,
        quizzes_completed: completedQuizzes,
        assignments_completed: completedAssignments,
        completed_milestones: totalCompletedMilestones,
        total_milestones: studentTotalMilestones > 0 ? studentTotalMilestones : totalTrackMilestones,
        completion_percentage: pct,
        courses_titles:
          courseTitles.length > 0
            ? courseTitles
            : (allCourses.length > 0 ? [allCourses[0].title] : (isLiveMode ? ['Live Mentoring Track'] : ['Course Track'])),
      };
    });

    const avgCompletion = totalStudents > 0
      ? Math.round(studentsReport.reduce((acc, curr) => acc + curr.completion_percentage, 0) / totalStudents)
      : 0;

    return {
      avg_course_completion: avgCompletion,
      total_lessons_completed: completedProgress,
      total_lessons_in_platform: totalLessons,
      total_quizzes_in_platform: totalQuizzes,
      total_assignments_in_platform: totalAssignments,
      total_milestones_in_platform: totalTrackMilestones,
      total_students_count: totalStudents,
      total_courses_count: totalCourses,
      courses_analytics: [],
      top_performing_courses: [],
      completion_distribution: [],
      students: studentsReport,
    };
  }

  async broadcast(dto: any, adminUser: User, ip?: string) {
    const title = (dto.title || '').trim();
    const message = (dto.message || '').trim();
    const targetRole = dto.target_role || 'ALL';

    let recipients: User[] = [];
    if (targetRole === 'STAFF') {
      recipients = await this.userRepo.find({ where: { role: 'STAFF', is_active: true } });
    } else if (targetRole === 'STUDENT') {
      recipients = await this.userRepo.find({ where: { role: 'STUDENT', is_active: true } });
    } else {
      recipients = await this.userRepo.find({
        where: [{ role: 'STAFF', is_active: true }, { role: 'STUDENT', is_active: true }],
      });
    }

    for (const r of recipients) {
      await this.notificationRepo.save({
        user_id: r.id,
        title,
        message,
        type: 'broadcast',
        is_read: false,
      });
    }

    await this.auditLogRepo.save({
      user_id: adminUser.id,
      action: `Broadcast announcement '${title}' to ${recipients.length} ${targetRole} users`,
      ip_address: ip,
    });

    return {
      message: `Broadcast sent to ${recipients.length} recipients.`,
      count: recipients.length,
    };
  }
}
