import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import axios from 'axios';
import {
  Course,
  LiveClass,
  LiveClassStudent,
  LiveClassViewedStudent,
  CourseDiscussionPost,
  CourseDiscussionComment,
  CourseReview,
  Lesson,
  Module as CourseModule,
  LessonProgress,
  Quiz,
  QuizAttempt,
  Assignment,
  AssignmentSubmission,
  AuditLog,
  User,
  Category,
  StudentCourse,
  PlatformSetting,
} from '../entities';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class CoursesService implements OnModuleInit {
  private readonly logger = new Logger(CoursesService.name);

  constructor(
    @InjectRepository(Course)
    private courseRepo: Repository<Course>,
    @InjectRepository(LiveClass)
    private liveClassRepo: Repository<LiveClass>,
    @InjectRepository(LiveClassStudent)
    private liveClassStudentRepo: Repository<LiveClassStudent>,
    @InjectRepository(LiveClassViewedStudent)
    private liveClassViewedRepo: Repository<LiveClassViewedStudent>,
    @InjectRepository(CourseDiscussionPost)
    private postRepo: Repository<CourseDiscussionPost>,
    @InjectRepository(CourseDiscussionComment)
    private commentRepo: Repository<CourseDiscussionComment>,
    @InjectRepository(CourseReview)
    private reviewRepo: Repository<CourseReview>,
    @InjectRepository(Lesson)
    private lessonRepo: Repository<Lesson>,
    @InjectRepository(CourseModule)
    private moduleRepo: Repository<CourseModule>,
    @InjectRepository(LessonProgress)
    private progressRepo: Repository<LessonProgress>,
    @InjectRepository(Quiz)
    private quizRepo: Repository<Quiz>,
    @InjectRepository(QuizAttempt)
    private quizAttemptRepo: Repository<QuizAttempt>,
    @InjectRepository(Assignment)
    private assignmentRepo: Repository<Assignment>,
    @InjectRepository(AssignmentSubmission)
    private submissionRepo: Repository<AssignmentSubmission>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    @InjectRepository(StudentCourse)
    private studentCourseRepo: Repository<StudentCourse>,
    @InjectRepository(Category)
    private categoryRepo: Repository<Category>,
    @InjectRepository(PlatformSetting)
    private settingsRepo: Repository<PlatformSetting>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    private emailService: EmailService,
    private notificationsService: NotificationsService,
    private storageService: StorageService,
  ) {}

  async onModuleInit() {
    try {
      await this.postRepo.query('ALTER TABLE course_discussion_posts MODIFY content LONGTEXT');
      await this.commentRepo.query('ALTER TABLE course_discussion_comments MODIFY content LONGTEXT');
      await this.courseRepo.query(`
        CREATE TABLE IF NOT EXISTS course_reviews (
          id INT AUTO_INCREMENT PRIMARY KEY,
          course_id INT NOT NULL,
          student_id INT NOT NULL,
          rating INT NOT NULL DEFAULT 5,
          feedback TEXT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY uk_course_student (course_id, student_id)
        )
      `);
      this.logger.log('Database tables and discussion columns initialized successfully');
    } catch (e: any) {
      this.logger.warn(`Could not run alter table / migration: ${e?.message}`);
    }
  }

  // ── Courses List & CRUD ─────────────────────────────────────
  async listCourses(user: User, query: any) {
    const isStudent = user.role?.toUpperCase() === 'STUDENT';
    const isStaff = user.role?.toUpperCase() === 'STAFF';

    const baseWhere: any = {};
    if (query?.is_mentoring_track !== undefined) {
      baseWhere.is_mentoring_track = query.is_mentoring_track === 'true' || query.is_mentoring_track === true;
    }
    if (query?.category) {
      baseWhere.category_id = Number(query.category);
    }

    let courses: Course[] = [];

    let isLive = query?.live_mode === 'true' || query?.live_mode === true || query?.is_mentoring_track === 'true' || query?.is_mentoring_track === true;
    let userWithProfile: any = null;
    if (isStudent) {
      userWithProfile = await this.userRepo.findOne({
        where: { id: user.id },
        relations: { student_profile: true } as any,
      });
      if (query?.live_mode === undefined && query?.is_mentoring_track === undefined) {
        const st = userWithProfile?.student_profile?.student_type;
        if (st === 'LIVE_CLASS' || st === 'LIVE' || Boolean(userWithProfile?.student_profile?.enrolled_categories?.length)) {
          isLive = true;
        }
      }
    }

    if (isStudent && isLive) {
      // Live student: strictly only see recorded sessions uploaded by their assigned mentor or matching domain
      const profile = userWithProfile?.student_profile;
      const mentorId = profile?.mentor_id || profile?.assigned_staff_id;
      const enrolledCats = profile?.enrolled_categories || [];

      const qb = this.courseRepo
        .createQueryBuilder('c')
        .leftJoinAndSelect('c.category', 'cat')
        .leftJoinAndSelect('c.created_by', 'u')
        .where('c.is_published = true')
        .andWhere('c.is_mentoring_track = true');

      const adminRoles = ['SUPER_ADMIN', 'ADMIN'];
      if (mentorId) {
        // Strictly only see sessions created by their assigned mentor or Admin
        qb.andWhere('(c.created_by_id = :mentorId OR u.role IN (:...adminRoles))', {
          mentorId,
          adminRoles,
        });
      } else {
        // If unassigned, only see Admin-created official sessions (NEVER other staff mentors)
        qb.andWhere('u.role IN (:...adminRoles)', {
          adminRoles,
        });
      }

      courses = await qb.orderBy('c.id', 'DESC').getMany();
    } else if (isStudent) {
      // Course Student: strictly self-paced courses (NEVER mentoring tracks)
      const enrollmentConditions: any[] = [{ student_id: user.id }];
      if (user.student_profile?.id) {
        enrollmentConditions.push({ student_profile_id: user.student_profile.id });
      }
      const enrollments = await this.studentCourseRepo.find({
        where: enrollmentConditions,
      });
      const enrolledCourseIds = enrollments.map((e) => e.course_id);

      const qb = this.courseRepo
        .createQueryBuilder('c')
        .leftJoinAndSelect('c.category', 'cat')
        .leftJoinAndSelect('c.created_by', 'u')
        .where('c.is_published = true')
        .andWhere('(c.is_mentoring_track = false OR c.is_mentoring_track IS NULL)');

      if (enrolledCourseIds.length > 0) {
        qb.andWhere('c.id IN (:...enrolledCourseIds)', { enrolledCourseIds });
      }
      courses = await qb.orderBy('c.id', 'ASC').getMany();
    } else if (isStaff && isLive) {
      // Live Staff / Mentor: strictly only see recorded sessions THEY created
      courses = await this.courseRepo
        .createQueryBuilder('c')
        .leftJoinAndSelect('c.category', 'cat')
        .leftJoinAndSelect('c.created_by', 'u')
        .where('c.is_mentoring_track = true')
        .andWhere('c.created_by_id = :staffId', { staffId: user.id })
        .orderBy('c.id', 'DESC')
        .getMany();
    } else if (isStaff) {
      // Course Staff: strictly courses where is_mentoring_track = false OR NULL
      courses = await this.courseRepo
        .createQueryBuilder('c')
        .leftJoinAndSelect('c.category', 'cat')
        .leftJoinAndSelect('c.created_by', 'u')
        .where('(c.is_mentoring_track = false OR c.is_mentoring_track IS NULL)')
        .orderBy('c.id', 'ASC')
        .getMany();
    } else {
      // Admin / Super Admin
      const qb = this.courseRepo
        .createQueryBuilder('c')
        .leftJoinAndSelect('c.category', 'cat')
        .leftJoinAndSelect('c.created_by', 'u');

      if (query?.category) {
        qb.andWhere('c.category_id = :catId', { catId: Number(query.category) });
      }

      if (query?.is_mentoring_track !== undefined || query?.live_mode !== undefined) {
        const isMentoring =
          query.is_mentoring_track === 'true' ||
          query.is_mentoring_track === true ||
          query.live_mode === 'true' ||
          query.live_mode === true;
        if (isMentoring) {
          qb.andWhere('c.is_mentoring_track = true');
          qb.andWhere('(u.id IS NOT NULL OR c.created_by_id IS NOT NULL)');
        } else {
          qb.andWhere('(c.is_mentoring_track = false OR c.is_mentoring_track IS NULL)');
        }
      }
      courses = await qb.orderBy('c.id', isLive ? 'DESC' : 'ASC').getMany();
    }

    const output = [];
    for (const c of courses) {
      let progressPercentage = 0.0;
      if (isStudent) {
        progressPercentage = await this.calculateCourseProgress(c.id, user.id);
      }

      output.push({
        id: c.id,
        title: c.title,
        slug: c.slug || c.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
        description: c.description || '',
        thumbnail: c.thumbnail_url || c.thumbnail || c.banner || '',
        banner: c.banner || c.thumbnail_url || c.thumbnail || '',
        category: c.category_id,
        category_name: c.category?.name || 'General',
        mentor: c.created_by_id,
        mentor_name: c.created_by
          ? `${c.created_by.first_name} ${c.created_by.last_name}`.trim() || c.created_by.email
          : 'Hadescore Mentor',
        is_published: c.is_published,
        status: c.status || (c.is_published ? 'published' : 'draft'),
        requirements: c.requirements || '',
        outcomes: c.outcomes || '',
        learning_path: c.learning_path || '',
        instructor_name: (c.instructor_name || (c.created_by
          ? `${c.created_by.first_name || ''} ${c.created_by.last_name || ''}`.trim()
          : 'Hadescore Instructor')).replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim() || 'Staff Mentor',
        instructor_role: c.instructor_role || 'Senior Instructor',
        created_at: c.created_at,
        progress_percentage: progressPercentage,
        is_mentoring_track: !!c.is_mentoring_track,
        created_by_name: (c.created_by
          ? `${c.created_by.first_name || ''} ${c.created_by.last_name || ''}`.trim()
          : c.instructor_name || 'Hadescore LMS').replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim() || 'Staff Mentor',
      });
    }

    return output;
  }

  async getCourse(id: number, user: User) {
    const course = await this.courseRepo.findOne({
      where: { id },
      relations: { category: true, created_by: true } as any,
    });
    if (!course) throw new NotFoundException('Course not found');

    let progressPercentage = 0.0;
    if (user.role?.toUpperCase() === 'STUDENT') {
      progressPercentage = await this.calculateCourseProgress(course.id, user.id);
    }

    return {
      id: course.id,
      title: course.title,
      slug: course.slug || course.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      description: course.description || '',
      thumbnail: course.thumbnail_url || course.thumbnail || course.banner || '',
      banner: course.banner || course.thumbnail_url || course.thumbnail || '',
      category: course.category_id,
      category_name: course.category?.name || 'General',
      mentor: course.created_by_id,
      mentor_name: course.created_by
        ? `${course.created_by.first_name} ${course.created_by.last_name}`.trim()
        : 'Hadescore Mentor',
      is_published: course.is_published,
      is_mentoring_track: !!course.is_mentoring_track,
      status: course.status || (course.is_published ? 'published' : 'draft'),
      progress_percentage: progressPercentage,
      created_at: course.created_at,
    };
  }

  async createCourse(dto: any, user: User, ip?: string) {
    let categoryId = dto.category || dto.category_id;
    if (!categoryId) {
      const firstCat = await this.categoryRepo.findOne({ where: {} });
      categoryId = firstCat ? firstCat.id : null;
    }

    const baseSlug = (dto.slug || dto.title || 'course')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'course';
    
    let slug = baseSlug;
    const existing = await this.courseRepo.findOne({ where: { slug } });
    if (existing) {
      slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const isMentoring = dto.is_mentoring_track === true || dto.is_mentoring_track === 'true';
    const isPub = dto.is_published !== undefined ? dto.is_published : true;
    const thumb = dto.thumbnail || dto.thumbnail_url || dto.banner || '';

    const course = this.courseRepo.create({
      title: dto.title,
      slug,
      description: dto.description || '',
      category_id: categoryId ? Number(categoryId) : null,
      thumbnail_url: thumb,
      thumbnail: thumb,
      banner: dto.banner || thumb,
      is_mentoring_track: isMentoring,
      is_published: isPub,
      status: isPub ? 'published' : 'draft',
      created_by_id: user.id,
      instructor_name: dto.instructor_name || 'Hadescore Mentor',
      instructor_role: dto.instructor_role || 'Senior Instructor',
    });
    await this.courseRepo.save(course);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Created Course: ${course.title}`,
      ip_address: ip,
    });

    return this.getCourse(course.id, user);
  }

  async updateCourse(id: number, dto: any, user: User, ip?: string) {
    const course = await this.courseRepo.findOne({ where: { id } });
    if (!course) throw new NotFoundException('Course not found');

    if (dto.title !== undefined) course.title = dto.title;
    if (dto.slug !== undefined) course.slug = dto.slug;
    if (dto.description !== undefined) course.description = dto.description;
    if (dto.category !== undefined || dto.category_id !== undefined) {
      course.category_id = Number(dto.category || dto.category_id);
    }

    const courseMediaToDelete: string[] = [];
    if (dto.thumbnail !== undefined || dto.thumbnail_url !== undefined || dto.banner !== undefined) {
      const thumb = dto.thumbnail || dto.thumbnail_url || dto.banner || '';
      if (course.thumbnail && course.thumbnail !== thumb) courseMediaToDelete.push(course.thumbnail);
      if (course.thumbnail_url && course.thumbnail_url !== thumb && course.thumbnail_url !== course.thumbnail) {
        courseMediaToDelete.push(course.thumbnail_url);
      }
      course.thumbnail_url = thumb;
      course.thumbnail = thumb;

      const newBanner = dto.banner || thumb;
      if (course.banner && course.banner !== newBanner && course.banner !== course.thumbnail) {
        courseMediaToDelete.push(course.banner);
      }
      course.banner = newBanner;
    }

    if (courseMediaToDelete.length > 0) {
      await this.storageService.deleteMultipleMedia(courseMediaToDelete).catch((err) => {
        this.logger.warn(`Failed to delete replaced course media from Cloudflare: ${err?.message}`);
      });
    }

    if (dto.is_mentoring_track !== undefined) {
      course.is_mentoring_track = dto.is_mentoring_track === true || dto.is_mentoring_track === 'true';
    }
    if (dto.is_published !== undefined) {
      course.is_published = dto.is_published;
      course.status = dto.is_published ? 'published' : 'draft';
    }
    await this.courseRepo.save(course);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Updated Course details: ${course.title}`,
      ip_address: ip,
    });

    return this.getCourse(course.id, user);
  }

  async deleteCourse(id: number, user: User, ip?: string) {
    const course = await this.courseRepo.findOne({ where: { id } });
    if (!course) throw new NotFoundException('Course not found');

    const title = course.title;
    const mediaToDelete: (string | undefined | null)[] = [
      course.thumbnail,
      course.thumbnail_url,
      course.banner,
      (course as any).certificate_template_url,
    ];

    // 1. Collect all lesson files
    const modules = await this.moduleRepo.find({ where: { course_id: id } });
    const moduleIds = modules.map((m) => m.id);
    let lessons: Lesson[] = [];
    if (moduleIds.length > 0) {
      lessons = await this.lessonRepo.find({ where: { module_id: In(moduleIds) } });
      for (const l of lessons) {
        mediaToDelete.push(l.video_url, l.pdf_ppt_url, l.zip_source_url, (l as any).thumbnail);
      }
    }

    // 2. Collect all assignment files & student submissions
    const assignments = await this.assignmentRepo.find({ where: { course_id: id } });
    const assignmentIds = assignments.map((a) => a.id);
    for (const a of assignments) {
      mediaToDelete.push(a.file_attachment);
    }
    let submissions: AssignmentSubmission[] = [];
    if (assignmentIds.length > 0) {
      submissions = await this.submissionRepo.find({ where: { assignment_id: In(assignmentIds) } });
      for (const s of submissions) {
        mediaToDelete.push(s.file_submission);
      }
    }

    // 3. Collect live class recordings
    const liveClasses = await this.liveClassRepo.find({ where: { course_id: id } });
    for (const lc of liveClasses) {
      mediaToDelete.push(lc.recording_url);
    }

    // 4. Concurrently purge all assets from Cloudflare R2 and Stream
    await this.storageService.deleteMultipleMedia(mediaToDelete);

    // 5. Cleanly cascade delete children rows from MySQL
    try {
      if (submissions.length > 0) await this.submissionRepo.remove(submissions);
      if (assignments.length > 0) await this.assignmentRepo.remove(assignments);
      if (lessons.length > 0) {
        const lessonIds = lessons.map(l => l.id);
        await this.progressRepo.delete({ lesson_id: In(lessonIds) });
        await this.lessonRepo.remove(lessons);
      }
      if (modules.length > 0) await this.moduleRepo.remove(modules);
      for (const lc of liveClasses) {
        await this.liveClassStudentRepo.delete({ live_class_id: lc.id });
        await this.liveClassViewedRepo.delete({ live_class_id: lc.id });
      }
      if (liveClasses.length > 0) await this.liveClassRepo.remove(liveClasses);
      await this.studentCourseRepo.delete({ course_id: id });
    } catch (e: any) {
      this.logger.warn(`Notice while cascade-cleaning course entities: ${e.message}`);
    }

    await this.courseRepo.remove(course);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Deleted Course: ${title}`,
      ip_address: ip,
    });

    return { message: 'Course deleted successfully' };
  }

  private async calculateCourseProgress(courseId: number, studentId: number): Promise<number> {
    const modules = await this.moduleRepo.find({ where: { course_id: courseId } });
    const moduleIds = modules.map((m) => m.id);
    if (moduleIds.length === 0) return 0.0;

    const totalLessons = await this.lessonRepo.count({
      where: { module_id: In(moduleIds) },
    });
    const totalQuizzes = await this.quizRepo.count({
      where: { module_id: In(moduleIds) },
    });
    const totalAssignments = await this.assignmentRepo.count({
      where: { module_id: In(moduleIds) },
    });

    const totalItems = totalLessons + totalQuizzes + totalAssignments;
    if (totalItems === 0) return 0.0;

    const completedLessons = await this.progressRepo
      .createQueryBuilder('p')
      .innerJoin('p.lesson', 'l')
      .where('p.student_id = :studentId', { studentId })
      .andWhere('l.module_id IN (:...mIds)', { mIds: moduleIds })
      .andWhere('p.completed = :comp', { comp: true })
      .getCount();

    const passedQuizzes = await this.quizAttemptRepo
      .createQueryBuilder('qa')
      .innerJoin('qa.quiz', 'q')
      .where('qa.student_id = :studentId', { studentId })
      .andWhere('q.module_id IN (:...mIds)', { mIds: moduleIds })
      .andWhere('qa.passed = :passed', { passed: true })
      .getCount();

    const submittedAssignments = await this.submissionRepo
      .createQueryBuilder('sub')
      .innerJoin('sub.assignment', 'a')
      .where('sub.student_id = :studentId', { studentId })
      .andWhere('a.module_id IN (:...mIds)', { mIds: moduleIds })
      .getCount();

    const completedItems = completedLessons + passedQuizzes + submittedAssignments;
    return Math.round((completedItems / totalItems) * 1000) / 10;
  }

  // ── Live Classes ─────────────────────────────────────────────
  async listLiveClasses(user: User, liveMode?: string | boolean) {
    let classes = await this.liveClassRepo.find({
      relations: { course: true, instructor: true, category: true } as any,
      order: { scheduled_at: 'ASC' },
    });

    if (liveMode !== undefined && liveMode !== '') {
      const isMentoring = liveMode === 'true' || liveMode === true;
      classes = classes.filter(c => {
        if (!c.course) {
          // General live sessions with no course attached belong strictly to Live Class Mode
          return isMentoring;
        }
        return !!c.course.is_mentoring_track === isMentoring;
      });
    }

    // Strict student track isolation: Course students NEVER see Live class streams, Live students NEVER see course doubt webinars
    if (user.role?.toUpperCase() === 'STUDENT') {
      const isLiveStudent = (user as any).student_type === 'LIVE_CLASS' || (user as any).student_profile?.student_type === 'LIVE_CLASS';
      classes = classes.filter(c => {
        if (isLiveStudent) {
          return !c.course || !!c.course.is_mentoring_track;
        } else {
          return !!c.course && !c.course.is_mentoring_track;
        }
      });
    }

    const output = [];
    for (const c of classes) {
      let hasViewed = false;
      if (user.role?.toUpperCase() === 'STUDENT') {
        const viewed = await this.liveClassViewedRepo.findOne({
          where: { live_class_id: c.id, student_id: user.id },
        });
        hasViewed = !!viewed;
      }

      let classStudents: any[] = [];
      try {
        classStudents = await this.liveClassStudentRepo.find({
          where: { live_class_id: c.id },
          relations: { student: true } as any,
        });
      } catch (err) {
        // Fallback gracefully if join fails
      }

      const studentIds = classStudents.map((cs) => cs.student_id);
      const studentDetails = classStudents.map((cs) => ({
        id: cs.student?.id || cs.student_id,
        name: cs.student
          ? `${cs.student.first_name || ''} ${cs.student.last_name || ''}`.trim() || cs.student.email
          : 'Student',
        email: cs.student?.email || '',
      }));

      if (user.role?.toUpperCase() === 'STUDENT') {
        if (studentIds.length > 0 && !studentIds.includes(user.id)) {
          continue; // Skip if session was targeted to other specific mentees
        }
      }

      output.push({
        id: c.id,
        course: c.course_id,
        course_title: c.course?.title || '',
        category: c.category_id || null,
        category_name: (c as any).category?.name || '',
        title: c.title,
        description: c.description || '',
        scheduled_time: c.scheduled_at,
        meeting_url: c.meeting_link || '',
        recording_url: c.recording_url || '',
        status: c.is_completed ? 'completed' : 'scheduled',
        instructor_id: c.instructor_id,
        created_by_name: (c.instructor
          ? `${c.instructor.first_name || ''} ${c.instructor.last_name || ''}`.trim().replace(/[\w.-]+@[\w.-]+\.\w+/g, '').trim()
          : '') || 'Staff Mentor',
        students: studentIds,
        students_details: studentDetails,
        has_viewed_recording: hasViewed,
      });
    }

    return output;
  }

  async createLiveClass(dto: any, user: User) {
    const liveClass = this.liveClassRepo.create({
      title: dto.title,
      description: dto.description || '',
      course_id: dto.course ? Number(dto.course) : undefined,
      instructor_id: user.id,
      scheduled_at: dto.scheduled_time ? new Date(dto.scheduled_time) : new Date(),
      meeting_link: dto.meeting_url || dto.meeting_link || '',
      recording_url: dto.recording_url || '',
      is_completed: dto.status === 'COMPLETED' || Boolean(dto.recording_url),
      duration_minutes: dto.duration_minutes || 60,
    });
    const saved = await this.liveClassRepo.save(liveClass);

    // Save assigned students
    const studentIds: number[] = Array.isArray(dto.students) ? dto.students.map(Number) : [];
    if (studentIds.length > 0) {
      const records = studentIds.map((sid) =>
        this.liveClassStudentRepo.create({
          live_class_id: saved.id,
          student_id: sid,
        }),
      );
      await this.liveClassStudentRepo.save(records);
    }

    // In-App Notification to assigned students or course students
    try {
      if (studentIds.length > 0) {
        await this.notificationsService.notifyUsers(
          studentIds,
          'Doubt Clearing Session Scheduled',
          `Admin scheduled doubt session: "${saved.title}". Check your sessions list.`,
          'live_session',
        );
      } else if (saved.course_id) {
        const enrollments = await this.studentCourseRepo.find({
          where: { course_id: saved.course_id },
        });
        const enrolledStudentIds = enrollments.map((e) => e.student_id);
        if (enrolledStudentIds.length > 0) {
          await this.notificationsService.notifyUsers(
            enrolledStudentIds,
            'Doubt Clearing Session Scheduled',
            `New session scheduled: "${saved.title}". Check your sessions list.`,
            'live_session',
          );
        }
      }
    } catch (err) {
      this.logger.error('Failed to dispatch live class in-app notifications', err);
    }

    // Dynamic Live Session Notification Email from Settings (configured in Email Templates page)
    await this.notifyLiveClassStudents(saved.id, user, studentIds);

    return saved;
  }

  async notifyLiveClassStudents(liveClassId: number, mentorUser?: User, overrideStudentIds?: number[]) {
    try {
      const liveClass = await this.liveClassRepo.findOne({
        where: { id: liveClassId },
        relations: { instructor: true } as any,
      });
      if (!liveClass) return { success: false, message: 'Live class session not found' };

      const subjectSetting = await this.settingsRepo.findOne({
        where: { key: 'live_class_email_subject' },
      });
      const bodySetting = await this.settingsRepo.findOne({
        where: { key: 'live_class_email_body' },
      });

      const defaultSubject = 'Live Mentoring Session Scheduled: {{session_title}}';
      const defaultBody = `Hi {{student_name}},

A live mentoring session has been scheduled for your learning track.

Session Details:
• Topic: {{session_title}}
• Mentor: {{mentor_name}}
• Scheduled Time: {{scheduled_time}}
• Meeting Link: {{meeting_link}}

Please join on time with your camera and microphone ready so you can interact with your mentor.

If you have any questions, feel free to reply to this email or reach us at info@hadescoretech.com.

Best regards,
Hadescore Team`;

      const rawSubject = (subjectSetting?.value || defaultSubject).trim();
      const rawBody = (bodySetting?.value || defaultBody).trim();

      // Collect target students to notify
      let targetStudentUsers: User[] = [];
      if (overrideStudentIds && overrideStudentIds.length > 0) {
        targetStudentUsers = await this.userRepo.findBy({ id: In(overrideStudentIds) });
      } else {
        const assignedClassStudents = await this.liveClassStudentRepo.find({
          where: { live_class_id: liveClass.id },
          relations: { student: true } as any,
        });
        if (assignedClassStudents.length > 0) {
          targetStudentUsers = assignedClassStudents
            .map((cs) => cs.student)
            .filter((s): s is User => Boolean(s));
        } else if (liveClass.course_id) {
          const enrollments = await this.studentCourseRepo.find({
            where: { course_id: liveClass.course_id },
            relations: { student: true } as any,
          });
          targetStudentUsers = enrollments
            .map((e) => e.student)
            .filter((s): s is User => Boolean(s));
        }
      }

      const mentor = mentorUser || liveClass.instructor;
      const mentorName = mentor
        ? `${mentor.first_name || ''} ${mentor.last_name || ''}`.trim() || mentor.email
        : 'Hadescore Mentor';

      const scheduledStr = liveClass.scheduled_at
        ? new Date(liveClass.scheduled_at).toLocaleString('en-US', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })
        : 'Scheduled Session';
      const meetingLink = liveClass.meeting_link || '';

      let dispatchedCount = 0;
      for (const st of targetStudentUsers) {
        if (!st.email) continue;
        const studentName = `${st.first_name || ''} ${st.last_name || ''}`.trim() || 'Student';

        const finalSubject = rawSubject
          .replace(/\{\{\s*student_name\s*\}\}/gi, studentName)
          .replace(/\{\{\s*full_name\s*\}\}/gi, studentName)
          .replace(/\{\{\s*session_title\s*\}\}/gi, liveClass.title)
          .replace(/\{\{\s*topic\s*\}\}/gi, liveClass.title)
          .replace(/\{\{\s*mentor_name\s*\}\}/gi, mentorName);

        const finalBody = rawBody
          .replace(/\{\{\s*student_name\s*\}\}/gi, studentName)
          .replace(/\{\{\s*full_name\s*\}\}/gi, studentName)
          .replace(/\{\{\s*session_title\s*\}\}/gi, liveClass.title)
          .replace(/\{\{\s*topic\s*\}\}/gi, liveClass.title)
          .replace(/\{\{\s*mentor_name\s*\}\}/gi, mentorName)
          .replace(/\{\{\s*scheduled_time\s*\}\}/gi, scheduledStr)
          .replace(/\{\{\s*meeting_link\s*\}\}/gi, meetingLink)
          .replace(/\{\{\s*meeting_url\s*\}\}/gi, meetingLink);

        this.emailService.sendEmailAsync(st.email, finalSubject, finalBody);
        dispatchedCount++;
      }

      return {
        success: true,
        message: `Notification email dispatched to ${dispatchedCount} enrolled student(s).`,
      };
    } catch (e: any) {
      this.logger.error(`Failed to dispatch dynamic live session emails: ${e.message}`);
      return { success: false, message: e.message };
    }
  }

  async updateLiveClass(id: number, dto: any, user: User) {
    const liveClass = await this.liveClassRepo.findOne({ where: { id } });
    if (!liveClass) throw new NotFoundException('Live Class not found');

    if (dto.title !== undefined) liveClass.title = dto.title;
    if (dto.description !== undefined) liveClass.description = dto.description;
    if (dto.course !== undefined) liveClass.course_id = dto.course ? Number(dto.course) : undefined;
    if (dto.scheduled_time !== undefined) liveClass.scheduled_at = new Date(dto.scheduled_time);
    if (dto.meeting_url !== undefined || dto.meeting_link !== undefined) {
      liveClass.meeting_link = dto.meeting_url || dto.meeting_link || '';
    }
    if (dto.recording_url !== undefined && dto.recording_url !== liveClass.recording_url) {
      if (liveClass.recording_url) {
        await this.storageService.deleteMedia(liveClass.recording_url).catch(() => {});
      }
      liveClass.recording_url = dto.recording_url;
    }
    if (dto.status !== undefined) liveClass.is_completed = dto.status === 'COMPLETED';

    const saved = await this.liveClassRepo.save(liveClass);

    if (Array.isArray(dto.students)) {
      await this.liveClassStudentRepo.delete({ live_class_id: id });
      const records = dto.students.map((sid: number) =>
        this.liveClassStudentRepo.create({
          live_class_id: id,
          student_id: Number(sid),
        }),
      );
      if (records.length > 0) {
        await this.liveClassStudentRepo.save(records);
      }
    }

    return saved;
  }

  async deleteLiveClass(id: number, user: User) {
    const liveClass = await this.liveClassRepo.findOne({ where: { id } });
    if (!liveClass) throw new NotFoundException('Live Class not found');

    if (liveClass.recording_url) {
      await this.storageService.deleteMedia(liveClass.recording_url);
    }

    await this.liveClassStudentRepo.delete({ live_class_id: id });
    await this.liveClassViewedRepo.delete({ live_class_id: id });
    await this.liveClassRepo.remove(liveClass);

    return { message: 'Live session deleted successfully' };
  }

  async markRecordingViewed(liveClassId: number, user: User) {
    const existing = await this.liveClassViewedRepo.findOne({
      where: { live_class_id: liveClassId, student_id: user.id },
    });
    if (!existing) {
      await this.liveClassViewedRepo.save({
        live_class_id: liveClassId,
        student_id: user.id,
      });
    }
    return { status: 'success', message: 'Recording marked as viewed' };
  }

  // ── Discussions ──────────────────────────────────────────────
  async listPosts(courseId?: number, isLive?: boolean, user?: User) {
    const qb = this.postRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.user', 'u')
      .leftJoinAndSelect('u.student_profile', 'sp')
      .leftJoinAndSelect('sp.mentor', 'pm')
      .leftJoinAndSelect('p.course', 'course')
      .leftJoinAndSelect('p.comments', 'c')
      .leftJoinAndSelect('c.user', 'cu');

    if (courseId) {
      qb.andWhere('p.course_id = :courseId', { courseId });
    }

    if (isLive === true) {
      qb.andWhere(
        "(sp.student_type IN ('LIVE', 'LIVE_CLASS') OR sp.mentor_id IS NOT NULL OR course.is_mentoring_track = true OR u.role IN ('SUPER_ADMIN', 'ADMIN', 'STAFF', 'staff') OR p.course_id IS NULL)",
      );
    } else if (isLive === false) {
      qb.andWhere(
        "((sp.student_type = 'COURSE' OR sp.student_type IS NULL) AND (course.is_mentoring_track = false OR course.is_mentoring_track IS NULL))",
      );
    }

    if (user?.role?.toUpperCase() === 'STAFF') {
      // In Live Mode, Staff strictly sees discussions from their assigned mentees, posts they created, or admin announcements
      qb.andWhere(
        '(sp.mentor_id = :staffMentorId OR sp.assigned_live_staff_id = :staffMentorId OR p.user_id = :staffMentorId OR u.role IN (:...adminRoles))',
        {
          staffMentorId: user.id,
          adminRoles: ['SUPER_ADMIN', 'ADMIN'],
        },
      );
    } else if (user?.role?.toUpperCase() === 'STUDENT') {
      const userWithProf = await this.userRepo.findOne({
        where: { id: user.id },
        relations: { student_profile: true } as any,
      });
      const studentProfile = userWithProf?.student_profile;
      const st = studentProfile?.student_type;
      const isStudentLive = isLive === true || st === 'LIVE' || st === 'LIVE_CLASS' || Boolean(studentProfile?.enrolled_categories?.length);
      if (isStudentLive) {
        const mentorId = studentProfile?.mentor_id;
        if (mentorId) {
          qb.andWhere(
            '(p.user_id = :currentStudentId OR p.user_id = :mentorId OR u.role IN (:...adminRoles))',
            {
              currentStudentId: user.id,
              mentorId,
              adminRoles: ['SUPER_ADMIN', 'ADMIN'],
            },
          );
        } else {
          qb.andWhere(
            '(p.user_id = :currentStudentId OR u.role IN (:...adminRoles))',
            {
              currentStudentId: user.id,
              adminRoles: ['SUPER_ADMIN', 'ADMIN'],
            },
          );
        }
      }
    }

    const posts = await qb
      .orderBy('p.is_pinned', 'DESC')
      .addOrderBy('p.created_at', 'DESC')
      .addOrderBy('c.created_at', 'ASC')
      .getMany();

    return posts.map((p) => {
      const sortedComments = (p.comments || []).sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
      return {
        id: p.id,
        course: p.course_id,
        user: p.user_id,
        user_name: p.user ? `${p.user.first_name} ${p.user.last_name}`.trim() || p.user.email : 'Anonymous',
        user_email: p.user?.email || '',
        user_role: p.user?.role || '',
        mentor_id: (p.user?.student_profile as any)?.mentor_id || null,
        mentor_name: (p.user?.student_profile as any)?.mentor
          ? `${(p.user?.student_profile as any).mentor.first_name || ''} ${(p.user?.student_profile as any).mentor.last_name || ''}`.trim() || (p.user?.student_profile as any).mentor.email
          : null,
        title: p.title,
        content: p.content,
        is_pinned: p.is_pinned,
        is_closed: p.is_closed,
        is_edited: p.is_edited || false,
        is_read: p.is_read || false,
        reactions: p.reactions || null,
        created_at: p.created_at,
        comments_count: sortedComments.length,
        comments: sortedComments.map((c) => ({
          id: c.id,
          user: c.user_id,
          user_name: c.user ? `${c.user.first_name} ${c.user.last_name}`.trim() || c.user.email : 'Anonymous',
          user_email: c.user?.email || '',
          user_role: c.user?.role || '',
          content: c.content,
          parent_id: c.parent_id,
          is_edited: c.is_edited || false,
          is_read: c.is_read || false,
          reactions: c.reactions || null,
          created_at: c.created_at,
        })),
      };
    });
  }

  async createPost(dto: any, user: User) {
    const rawCourseId = dto.course || dto.course_id;
    const courseId = rawCourseId ? Number(rawCourseId) : null;
    const post = this.postRepo.create({
      course_id: courseId as any,
      user_id: user.id,
      title: dto.title || `Q&A Discussion - ${user.first_name || user.email}`,
      content: dto.content,
      is_pinned: dto.is_pinned || false,
    });
    await this.postRepo.save(post);

    try {
      if (user.role?.toUpperCase() === 'STUDENT') {
        const studentName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;
        await this.notificationsService.notifyAdminsAndStaff(
          'New Discussion Question',
          `${studentName} posted a question in Q&A: "${post.title}"`,
          'discussion',
        );

        // Daily automated acknowledgment for Student (first question of each day)
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        const existingGreetToday = await this.commentRepo
          .createQueryBuilder('c')
          .where('c.post_id = :postId', { postId: post.id })
          .andWhere('(c.content LIKE :pattNew OR c.content LIKE :pattOld)', {
            pattNew: '%resolve your query within 24 hours%',
            pattOld: '%[Mentor Support]%',
          })
          .andWhere('c.created_at >= :todayStart', { todayStart: startOfToday })
          .getCount();

        if (existingGreetToday === 0) {
          const mentorUser = await this.userRepo.findOne({
            where: { role: In(['STAFF', 'SUPER_ADMIN', 'ADMIN']) },
          });
          const botUserId = mentorUser?.id || user.id;
          const botComment = this.commentRepo.create({
            post_id: post.id,
            user_id: botUserId,
            content: `[Mentor Support]: Hello ${studentName}, your message has been received. Your mentor will contact you and resolve your query within 24 hours. Please wait.`,
          });
          await this.commentRepo.save(botComment);
        }
      } else if (post.course_id) {
        const enrollments = await this.studentCourseRepo.find({ where: { course_id: post.course_id } });
        const studentIds = enrollments.map((e) => e.student_id);
        if (studentIds.length > 0) {
          await this.notificationsService.notifyUsers(
            studentIds,
            'New Announcement in Discussion',
            `Instructor started discussion: "${post.title}"`,
            'discussion',
          );
        }
      }
    } catch (err) {
      this.logger.error('Failed to dispatch discussion post notification', err);
    }

    return post;
  }

  async createComment(dto: any, user: User) {
    const comment = this.commentRepo.create({
      post_id: dto.post || dto.post_id,
      user_id: user.id,
      content: dto.content,
      parent_id: dto.parent_id || null,
    });
    await this.commentRepo.save(comment);

    try {
      const post = await this.postRepo.findOne({
        where: { id: comment.post_id },
        relations: { user: true } as any,
      });
      if (post) {
        const commenterName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;
        if (user.role?.toUpperCase() === 'STUDENT') {
          await this.notificationsService.notifyAdminsAndStaff(
            'New Reply in Q&A Discussion',
            `${commenterName} replied to "${post.title}": "${(comment.content || '').slice(0, 80)}"`,
            'discussion',
          );
          if (post.user_id !== user.id) {
            await this.notificationsService.createNotification(
              post.user_id,
              'New Reply on Your Question',
              `${commenterName} replied to your question: "${post.title}"`,
              'discussion',
            );
          }

          // Daily automated acknowledgment for Student (first message of each day)
          const startOfToday = new Date();
          startOfToday.setHours(0, 0, 0, 0);

          const existingGreetToday = await this.commentRepo
            .createQueryBuilder('c')
            .where('c.post_id = :postId', { postId: comment.post_id })
            .andWhere('(c.content LIKE :pattNew OR c.content LIKE :pattOld)', {
              pattNew: '%resolve your query within 24 hours%',
              pattOld: '%[Mentor Support]%',
            })
            .andWhere('c.created_at >= :todayStart', { todayStart: startOfToday })
            .getCount();

          if (existingGreetToday === 0) {
            const mentorUser = await this.userRepo.findOne({
              where: { role: In(['STAFF', 'SUPER_ADMIN', 'ADMIN']) },
            });
            const botUserId = mentorUser?.id || user.id;
            const botComment = this.commentRepo.create({
              post_id: comment.post_id,
              user_id: botUserId,
              content: `[Mentor Support]: Hello ${commenterName}, your message has been received. Your mentor will contact you and resolve your query within 24 hours. Please wait.`,
            });
            await this.commentRepo.save(botComment);
          }
        } else {
          // Mentor replied: mark the post and all comments in this thread as read
          await this.postRepo.update({ id: post.id }, { is_read: true });
          await this.commentRepo.update({ post_id: post.id }, { is_read: true });

          await this.notificationsService.createNotification(
            post.user_id,
            'Instructor Replied to Your Question',
            `Instructor replied to "${post.title}": "${(comment.content || '').slice(0, 80)}"`,
            'discussion',
          );
        }
      }
    } catch (err) {
      this.logger.error('Failed to dispatch discussion comment notification', err);
    }

    return comment;
  }

  async editComment(id: number, dto: any, user: User) {
    const comment = await this.commentRepo.findOne({ where: { id } });
    if (!comment) throw new NotFoundException('Comment not found');
    const isPrivileged = ['SUPER_ADMIN', 'ADMIN', 'STAFF'].includes(user.role?.toUpperCase());
    if (comment.user_id !== user.id && !isPrivileged) {
      throw new ForbiddenException('You can only edit your own messages');
    }
    if (dto.content !== undefined) {
      comment.content = dto.content;
      comment.is_edited = true;
    }
    return this.commentRepo.save(comment);
  }

  async deleteComment(id: number, user: User) {
    const comment = await this.commentRepo.findOne({ where: { id } });
    if (!comment) throw new NotFoundException('Comment not found');
    const isPrivileged = ['SUPER_ADMIN', 'ADMIN', 'STAFF'].includes(user.role?.toUpperCase());
    if (comment.user_id !== user.id && !isPrivileged) {
      throw new ForbiddenException('You can only delete your own messages');
    }
    await this.commentRepo.remove(comment);
    return { success: true, id };
  }

  async editPost(id: number, dto: any, user: User) {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');
    const isPrivileged = ['SUPER_ADMIN', 'ADMIN', 'STAFF'].includes(user.role?.toUpperCase());
    if (post.user_id !== user.id && !isPrivileged) {
      throw new ForbiddenException('You can only edit your own questions');
    }
    if (dto.content !== undefined) post.content = dto.content;
    if (dto.title !== undefined) post.title = dto.title;
    post.is_edited = true;
    return this.postRepo.save(post);
  }

  async deletePost(id: number, user: User) {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');
    const isPrivileged = ['SUPER_ADMIN', 'ADMIN', 'STAFF'].includes(user.role?.toUpperCase());
    if (post.user_id !== user.id && !isPrivileged) {
      throw new ForbiddenException('You can only delete your own questions');
    }
    await this.postRepo.remove(post);
    return { success: true, id };
  }

  async reactComment(id: number, dto: any, user: User) {
    const comment = await this.commentRepo.findOne({ where: { id } });
    if (!comment) throw new NotFoundException('Comment not found');
    const emoji = dto.emoji;
    let reactions: Record<string, number[]> = comment.reactions || {};
    if (typeof reactions !== 'object' || reactions === null) reactions = {};

    for (const em of Object.keys(reactions)) {
      if (Array.isArray(reactions[em])) {
        reactions[em] = reactions[em].filter((uid: number) => uid !== user.id);
        if (reactions[em].length === 0) delete reactions[em];
      }
    }
    if (emoji) {
      if (!reactions[emoji]) reactions[emoji] = [];
      reactions[emoji].push(user.id);
    }
    comment.reactions = reactions;
    return this.commentRepo.save(comment);
  }

  async reactPost(id: number, dto: any, user: User) {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');
    const emoji = dto.emoji;
    let reactions: Record<string, number[]> = post.reactions || {};
    if (typeof reactions !== 'object' || reactions === null) reactions = {};

    for (const em of Object.keys(reactions)) {
      if (Array.isArray(reactions[em])) {
        reactions[em] = reactions[em].filter((uid: number) => uid !== user.id);
        if (reactions[em].length === 0) delete reactions[em];
      }
    }
    if (emoji) {
      if (!reactions[emoji]) reactions[emoji] = [];
      reactions[emoji].push(user.id);
    }
    post.reactions = reactions;
    return this.postRepo.save(post);
  }

  async markPostRead(id: number, user: User) {
    const isPrivileged = ['SUPER_ADMIN', 'ADMIN', 'STAFF'].includes(user.role?.toUpperCase() || '');
    if (isPrivileged) {
      await this.postRepo.update({ id }, { is_read: true });
      await this.commentRepo.update({ post_id: id }, { is_read: true });
    }
    return { success: true, id };
  }

  // ── AI Tutor ─────────────────────────────────────────────────
  async callAITutor(body: any) {
    const action = body.action || 'ask';
    const lessonId = body.lesson_id;
    const courseId = body.course_id;
    const prompt = body.prompt || '';
    const history = body.history || [];

    let course: Course | null = null;
    let lesson: Lesson | null = null;
    let contextText = '';

    if (lessonId) {
      lesson = await this.lessonRepo.findOne({
        where: { id: lessonId },
        relations: {module:{course:true}} as any,
      });
      if (lesson && lesson.module?.course) {
        course = lesson.module.course;
        contextText = `Course Title: ${course.title}\nModule Title: ${lesson.module.title}\nLesson Title: ${lesson.title}\nMain Content/Transcript:\n${lesson.content || ''}`;
      }
    }

    if (!contextText && courseId) {
      course = await this.courseRepo.findOne({ where: { id: courseId } });
      if (course) {
        contextText = `Course Title: ${course.title}\nDescription:\n${course.description || ''}`;
      }
    }

    const courseTitle = course?.title || 'Programming & Technology';
    const systemInstruction = `You are Hadescore AI, a friendly, direct, and expert coding tutor for students learning "${courseTitle}".
Rules:
1. Answer directly, clearly, and concisely without robotic greetings like "Welcome to Hadescore" or robotic intros/outros.
2. Output clean, readable text. Do NOT use markdown symbols like hashtags (#, ##, ###) for headings or asterisks (**, *) for bolding. Use clean bullet points (•) and clear capitalization for titles and headings.
3. Keep the tone natural, encouraging, and practical.
${contextText ? `\n--- LESSON CONTEXT ---\n${contextText}\n---------------------\n` : ''}`;

    let historyStr = '';
    if (Array.isArray(history) && history.length > 0) {
      historyStr = '--- RECENT CONVERSATION ---\n';
      for (const m of history.slice(-6)) {
        const role = m.sender === 'user' || m.role === 'user' || m.sender === 'student' ? 'Student' : 'Hadescore AI';
        const text = m.text || m.content || '';
        if (text) historyStr += `${role}: ${text}\n`;
      }
      historyStr += '----------------------------\n\n';
    }

    const cleanAIOutput = (text: string): string => {
      if (!text) return '';
      return text
        // Remove markdown headers: ### Heading -> Heading
        .replace(/^#{1,6}\s*(.*)$/gm, '$1')
        // Remove bold asterisks: **Bold text** -> Bold text
        .replace(/\*\*(.*?)\*\*/g, '$1')
        // Remove italic asterisks: *Italic text* -> Italic text
        .replace(/\*(.*?)\*/g, '$1')
        // Convert markdown bullets (- or *) to clean bullet points (•)
        .replace(/^[\t ]*[-*]\s+/gm, '• ')
        // Remove excessive empty lines
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    };

    let fullPrompt = '';
    if (action === 'summarize') {
      fullPrompt = `${systemInstruction}${historyStr}Summarize this lesson concisely in 3-5 clear bullet points without markdown # or * symbols.`;
    } else if (action === 'notes') {
      fullPrompt = `${systemInstruction}${historyStr}Provide concise, structured study notes, key takeaways, and clear explanations without markdown # or * symbols.`;
    } else if (action === 'flashcards') {
      fullPrompt = `${systemInstruction}${historyStr}Generate 3-4 clean Q&A flashcards from the text.\nFormat as:\nQ: [Question]\nA: [Concise Answer]`;
    } else if (action === 'quiz') {
      fullPrompt = `${systemInstruction}${historyStr}Generate a 3-question MCQ practice quiz from the text with options A, B, C, D and short explanations.`;
    } else {
      fullPrompt = `${systemInstruction}${historyStr}Question: ${prompt}\nAnswer directly without markdown # or * symbols:`;
    }

    // ── ENGINE 1: GROQ ULTRA-FAST LPU ENGINE (Primary - ~300ms lightning speed) ──
    const groqKey = process.env.GROQ_API_KEY || (this as any).configService?.get('GROQ_API_KEY');
    if (groqKey) {
      const groqModels = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
      for (const gm of groqModels) {
        try {
          const res = await axios.post(
            'https://api.groq.com/openai/v1/chat/completions',
            {
              model: gm,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: fullPrompt }
              ],
              temperature: 0.5,
              max_tokens: 1500,
            },
            {
              headers: {
                Authorization: `Bearer ${groqKey}`,
                'Content-Type': 'application/json',
              },
              timeout: 6000,
            }
          );
          const choice = res.data?.choices?.[0]?.message?.content;
          if (choice) {
            return { answer: cleanAIOutput(choice) };
          }
        } catch (gErr: any) {
          this.logger.warn(`Groq model ${gm} error: ${gErr.response?.data?.error?.message || gErr.message}`);
          continue;
        }
      }
    }

    // ── ENGINE 2: GOOGLE GEMINI (Backup Fallback) ──
    const geminiKey = process.env.GEMINI_API_KEY || (this as any).configService?.get('GEMINI_API_KEY');
    if (geminiKey) {
      const models = ['gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-flash-latest'];
      for (const model of models) {
        try {
          const res = await axios.post(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
            {
              contents: [{ parts: [{ text: fullPrompt }] }],
            },
            { timeout: 8000 },
          );
          const candidates = res.data?.candidates;
          if (candidates && candidates[0]?.content?.parts?.[0]?.text) {
            return { answer: cleanAIOutput(candidates[0].content.parts[0].text) };
          }
        } catch (err: any) {
          this.logger.warn(`Gemini model ${model} error: ${err.response?.data?.error?.message || err.message}`);
          continue;
        }
      }
    }

    // Fallback response if API unavailable
    return {
      answer: `Academic Mentor Insight on ${courseTitle}\n\nHere are the fundamental architectural principles:\n• Core Principles: Comprehensive understanding of systems architecture.\n• Best Practices: Maintain decoupled patterns and test thoroughly.\n• Guidance: Feel free to proceed to subsequent lessons and checkpoint quizzes.`,
    };
  }

  // ── Course Reviews & Ratings ──────────────────────────────
  async saveCourseReview(courseId: number, studentId: number, rating: number, feedback?: string) {
    const validRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
    let review = await this.reviewRepo.findOne({
      where: { course_id: courseId, student_id: studentId },
    });

    if (review) {
      review.rating = validRating;
      review.feedback = feedback?.trim() || '';
      await this.reviewRepo.save(review);
    } else {
      review = this.reviewRepo.create({
        course_id: courseId,
        student_id: studentId,
        rating: validRating,
        feedback: feedback?.trim() || '',
      });
      await this.reviewRepo.save(review);
    }

    return { success: true, message: 'Review recorded successfully', review };
  }

  async getCourseReviews(courseId: number) {
    const reviews = await this.reviewRepo.find({
      where: { course_id: courseId },
      relations: { student: true } as any,
      order: { created_at: 'DESC' },
    });

    const total = reviews.length;
    const avg = total > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / total : 5.0;

    return {
      total,
      average_rating: Math.round(avg * 10) / 10,
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        feedback: r.feedback,
        created_at: r.created_at,
        student_name: r.student
          ? `${r.student.first_name || ''} ${r.student.last_name || ''}`.trim() || r.student.username
          : 'Verified Student',
      })),
    };
  }

  async getAllCourseReviews(courseId?: number) {
    const where: any = {};
    if (courseId) {
      where.course_id = courseId;
    }

    const reviews = await this.reviewRepo.find({
      where,
      relations: { student: true, course: true } as any,
      order: { created_at: 'DESC' },
    });

    const total = reviews.length;
    const avg = total > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / total : 5.0;

    const ratingCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    reviews.forEach((r) => {
      const star = Math.max(1, Math.min(5, Math.round(r.rating || 5)));
      ratingCounts[star] = (ratingCounts[star] || 0) + 1;
    });

    return {
      total,
      average_rating: Math.round(avg * 10) / 10,
      rating_counts: ratingCounts,
      reviews: reviews.map((r) => ({
        id: r.id,
        rating: r.rating,
        feedback: r.feedback,
        created_at: r.created_at,
        course_id: r.course_id,
        course_title: (r as any).course ? (r as any).course.title : 'Course',
        student_id: r.student_id,
        student_name: (r as any).student
          ? `${(r as any).student.first_name || ''} ${(r as any).student.last_name || ''}`.trim() || (r as any).student.username
          : 'Verified Student',
        student_email: (r as any).student?.email || '',
      })),
    };
  }

  async getMyCourseReview(courseId: number, studentId: number) {
    const review = await this.reviewRepo.findOne({
      where: { course_id: courseId, student_id: studentId },
    });
    return review || null;
  }
}
