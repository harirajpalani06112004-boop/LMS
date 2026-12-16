import { Injectable, NotFoundException, Logger, Optional, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { StorageService } from '../common/storage.service';
import { CertificatesService } from '../certificates/certificates.service';
import {
  Module as CourseModule,
  Lesson,
  LessonProgress,
  LessonBookmark,
  LessonNote,
  Course,
  AuditLog,
  User,
} from '../entities';

@Injectable()
export class CurriculumService {
  private readonly logger = new Logger(CurriculumService.name);

  constructor(
    @InjectRepository(CourseModule)
    private moduleRepo: Repository<CourseModule>,
    @InjectRepository(Lesson)
    private lessonRepo: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private progressRepo: Repository<LessonProgress>,
    @InjectRepository(LessonBookmark)
    private bookmarkRepo: Repository<LessonBookmark>,
    @InjectRepository(LessonNote)
    private noteRepo: Repository<LessonNote>,
    @InjectRepository(Course)
    private courseRepo: Repository<Course>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    private storageService: StorageService,
    @Optional()
    @Inject(forwardRef(() => CertificatesService))
    private certificatesService?: CertificatesService,
  ) {}

  // ── Modules ──────────────────────────────────────────────────
  async listModules(courseId?: number) {
    const qb = this.moduleRepo
      .createQueryBuilder('m')
      .leftJoinAndSelect('m.lessons', 'l')
      .leftJoinAndSelect('m.course', 'c');

    if (courseId) {
      qb.where('m.course_id = :courseId', { courseId });
    }

    const modules = await qb.orderBy('m.order', 'ASC').addOrderBy('l.order', 'ASC').getMany();

    return modules.map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      course: m.course_id,
      course_title: m.course?.title,
      order: m.order,
      is_active: m.is_active,
      lessons: m.lessons?.map((l) => ({
        id: l.id,
        title: l.title,
        order: l.order,
        duration: l.duration,
        is_preview: l.is_preview,
        video_url: l.video_url,
      })) || [],
    }));
  }

  async getModule(id: number) {
    const module = await this.moduleRepo.findOne({
      where: { id },
      relations: {lessons:true,course:true} as any,
    });
    if (!module) throw new NotFoundException('Module not found');
    return module;
  }

  async createModule(dto: any, user: User, ip?: string) {
    const courseId = Number(dto.course || dto.course_id);
    if (!courseId || !Number.isInteger(courseId) || courseId <= 0) {
      throw new NotFoundException('Invalid or unsaved course selected.');
    }
    const courseExists = await this.courseRepo.findOne({ where: { id: courseId } });
    if (!courseExists) {
      throw new NotFoundException('Course not found.');
    }
    let targetOrder = dto.order !== undefined && dto.order !== null ? Number(dto.order) : null;

    if (courseId) {
      if (targetOrder !== null && targetOrder > 0) {
        // Shift any existing modules in this course with order >= targetOrder by +1
        await this.moduleRepo
          .createQueryBuilder()
          .update(CourseModule)
          .set({ order: () => '`order` + 1' })
          .where('course_id = :courseId AND `order` >= :targetOrder', { courseId, targetOrder })
          .execute();
      } else {
        const maxModule = await this.moduleRepo.findOne({
          where: { course_id: courseId },
          order: { order: 'DESC' },
        });
        targetOrder = (maxModule?.order || 0) + 1;
      }
    } else {
      targetOrder = targetOrder || 1;
    }

    const module = this.moduleRepo.create({
      title: dto.title,
      description: dto.description || '',
      course_id: courseId,
      order: targetOrder,
      is_active: dto.is_active !== undefined ? dto.is_active : true,
    });
    await this.moduleRepo.save(module);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Created Module: ${module.title} (Order: ${targetOrder})`,
      ip_address: ip,
    });

    return module;
  }

  async reorderModules(courseId: number, moduleOrders: { id: number; order: number }[], user: User, ip?: string) {
    if (Array.isArray(moduleOrders)) {
      for (const item of moduleOrders) {
        await this.moduleRepo.update(item.id, { order: item.order });
      }
    }

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Reordered ${moduleOrders?.length || 0} modules for course ${courseId}`,
      ip_address: ip,
    });

    return { message: 'Modules reordered successfully' };
  }

  async updateModule(id: number, dto: any, user: User, ip?: string) {
    const module = await this.getModule(id);
    if (dto.title !== undefined) module.title = dto.title;
    if (dto.description !== undefined) module.description = dto.description;
    if (dto.order !== undefined) module.order = dto.order;
    if (dto.is_active !== undefined) module.is_active = dto.is_active;
    await this.moduleRepo.save(module);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Updated Module: ${module.title}`,
      ip_address: ip,
    });

    return module;
  }

  async deleteModule(id: number, user: User, ip?: string) {
    const module = await this.getModule(id);
    const title = module.title;

    // Purge all Cloudflare files associated with this module's lessons
    const lessons = await this.lessonRepo.find({ where: { module_id: id } });
    const mediaToDelete: string[] = [];
    for (const l of lessons) {
      if (l.video_url) mediaToDelete.push(l.video_url);
      if (l.pdf_ppt_url) mediaToDelete.push(l.pdf_ppt_url);
      if (l.zip_source_url) mediaToDelete.push(l.zip_source_url);
      if ((l as any).thumbnail) mediaToDelete.push((l as any).thumbnail);
    }
    if (mediaToDelete.length > 0) {
      await this.storageService.deleteMultipleMedia(mediaToDelete);
    }

    if (lessons.length > 0) {
      await this.lessonRepo.remove(lessons);
    }

    await this.moduleRepo.remove(module);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Deleted Module: ${title}`,
      ip_address: ip,
    });

    return { message: 'Module deleted successfully' };
  }

  // ── Lessons ──────────────────────────────────────────────────
  async listLessons(user: User, query: any) {
    const qb = this.lessonRepo
      .createQueryBuilder('l')
      .leftJoinAndSelect('l.module', 'm')
      .leftJoinAndSelect('m.course', 'c');

    if (query.module) {
      qb.andWhere('l.module_id = :moduleId', { moduleId: query.module });
    }
    if (query.course) {
      qb.andWhere('m.course_id = :courseId', { courseId: query.course });
    }

    const lessons = await qb.orderBy('l.order', 'ASC').getMany();

    const lessonIds = lessons.map((l) => l.id);
    let progressMap = new Map<number, boolean>();

    if (user.role?.toUpperCase() === 'STUDENT' && lessonIds.length > 0) {
      const progresses = await this.progressRepo.find({
        where: { student_id: user.id, lesson_id: In(lessonIds) },
      });
      progresses.forEach((p) => progressMap.set(p.lesson_id, p.completed));
    }

    return lessons.map((l) => ({
      id: l.id,
      module: l.module_id,
      module_title: l.module?.title,
      course_id: l.module?.course_id,
      title: l.title,
      content: l.content,
      video_url: l.video_url,
      cf_stream_id: l.video_url,
      pdf_ppt_url: l.pdf_ppt_url,
      zip_source_url: l.zip_source_url,
      duration: l.duration,
      order: l.order,
      is_preview: l.is_preview,
      is_active: l.is_active,
      completed: progressMap.get(l.id) || false,
    }));
  }

  async getLesson(id: number, user: User) {
    const lesson = await this.lessonRepo.findOne({
      where: { id },
      relations: {module:{course:true}} as any,
    });
    if (!lesson) throw new NotFoundException('Lesson not found');

    let completed = false;
    let watchTime = 0;
    if (user.role?.toUpperCase() === 'STUDENT') {
      const prog = await this.progressRepo.findOne({
        where: { student_id: user.id, lesson_id: id },
      });
      if (prog) {
        completed = prog.completed;
        watchTime = prog.watch_time;
      }
    }

    return {
      id: lesson.id,
      module: lesson.module_id,
      module_title: lesson.module?.title,
      course_id: lesson.module?.course_id,
      title: lesson.title,
      content: lesson.content,
      video_url: lesson.video_url,
      cf_stream_id: lesson.video_url,
      pdf_ppt_url: lesson.pdf_ppt_url,
      zip_source_url: lesson.zip_source_url,
      duration: lesson.duration,
      order: lesson.order,
      is_preview: lesson.is_preview,
      is_active: lesson.is_active,
      completed,
      watch_time: watchTime,
    };
  }

  async createLesson(dto: any, user: User, ip?: string) {
    const rawModule = dto.module ?? dto.module_id;
    const moduleId = Number(rawModule);
    if (!moduleId || !Number.isInteger(moduleId) || moduleId <= 0) {
      throw new NotFoundException('Invalid or unsaved module selected. Please wait a moment and try again.');
    }
    const targetModule = await this.moduleRepo.findOne({ where: { id: moduleId } });
    if (!targetModule) {
      throw new NotFoundException('Target module not found. Please refresh and try again.');
    }

    const videoUrl = dto.video_url || dto.cf_stream_id || dto.video || '';
    const pdfUrl = dto.pdf_ppt_url || dto.pdf || '';
    const zipUrl = dto.zip_source_url || dto.zip || '';

    let title = typeof dto.title === 'string' ? dto.title.trim() : '';
    if (!title) {
      const sourceUrl = videoUrl || pdfUrl || zipUrl;
      if (sourceUrl) {
        const rawBase = decodeURIComponent(sourceUrl.split('?')[0].split('/').pop() || '');
        title = rawBase.replace(/-\d+(?=\.[^.]+$)/, '').replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
      }
      if (!title) title = 'Untitled Lesson';
    }
    if (title.length > 200) {
      title = title.slice(0, 200);
    }

    let targetOrder = dto.order !== undefined && dto.order !== null && Number(dto.order) > 0 ? Number(dto.order) : 0;
    if (!targetOrder && moduleId) {
      const maxLesson = await this.lessonRepo.findOne({
        where: { module_id: moduleId },
        order: { order: 'DESC' },
      });
      targetOrder = (maxLesson?.order || 0) + 1;
    }

    const lesson = this.lessonRepo.create({
      title,
      module_id: moduleId,
      content: dto.content ?? '',
      video_url: videoUrl,
      pdf_ppt_url: pdfUrl,
      zip_source_url: zipUrl,
      duration: dto.duration || 0,
      order: targetOrder || 1,
      is_preview: dto.is_preview || false,
      is_active: dto.is_active !== undefined ? dto.is_active : true,
    });
    await this.lessonRepo.save(lesson);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Created Lesson: ${lesson.title}`,
      ip_address: ip,
    });

    return this.getLesson(lesson.id, user);
  }

  async updateLesson(id: number, dto: any, user: User, ip?: string) {
    const lesson = await this.lessonRepo.findOne({ where: { id } });
    if (!lesson) throw new NotFoundException('Lesson not found');

    const mediaToDelete: string[] = [];

    if (dto.title !== undefined) lesson.title = dto.title;
    if (dto.content !== undefined) lesson.content = dto.content;
    const vid = dto.video_url !== undefined ? dto.video_url : dto.cf_stream_id;
    if (vid !== undefined && vid !== lesson.video_url) {
      if (lesson.video_url) mediaToDelete.push(lesson.video_url);
      lesson.video_url = vid;
    }
    const pdf = dto.pdf_ppt_url !== undefined ? dto.pdf_ppt_url : dto.pdf;
    if (pdf !== undefined && pdf !== lesson.pdf_ppt_url) {
      if (lesson.pdf_ppt_url) mediaToDelete.push(lesson.pdf_ppt_url);
      lesson.pdf_ppt_url = pdf;
    }
    const zip = dto.zip_source_url !== undefined ? dto.zip_source_url : dto.zip;
    if (zip !== undefined && zip !== lesson.zip_source_url) {
      if (lesson.zip_source_url) mediaToDelete.push(lesson.zip_source_url);
      lesson.zip_source_url = zip;
    }
    if (dto.thumbnail !== undefined && dto.thumbnail !== (lesson as any).thumbnail) {
      if ((lesson as any).thumbnail) mediaToDelete.push((lesson as any).thumbnail);
      (lesson as any).thumbnail = dto.thumbnail;
    }

    if (mediaToDelete.length > 0) {
      await this.storageService.deleteMultipleMedia(mediaToDelete).catch((err) => {
        this.logger.warn(`Failed to delete replaced lesson media from Cloudflare: ${err?.message}`);
      });
    }

    if (dto.duration !== undefined) lesson.duration = dto.duration;
    if (dto.order !== undefined) lesson.order = dto.order;
    if (dto.is_preview !== undefined) lesson.is_preview = dto.is_preview;
    if (dto.is_active !== undefined) lesson.is_active = dto.is_active;
    await this.lessonRepo.save(lesson);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Updated Lesson: ${lesson.title}`,
      ip_address: ip,
    });

    return this.getLesson(id, user);
  }

  async deleteLesson(id: number, user: User, ip?: string) {
    const lesson = await this.lessonRepo.findOne({ where: { id } });
    if (!lesson) throw new NotFoundException('Lesson not found');

    const title = lesson.title;

    // Purge lesson media from Cloudflare R2, Stream, and disk
    const mediaToDelete = [
      lesson.video_url,
      lesson.pdf_ppt_url,
      lesson.zip_source_url,
      (lesson as any).thumbnail,
    ];
    await this.storageService.deleteMultipleMedia(mediaToDelete);

    await this.lessonRepo.remove(lesson);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Deleted Lesson: ${title}`,
      ip_address: ip,
    });

    return { message: 'Lesson deleted successfully' };
  }

  async logProgress(lessonId: number, dto: any, user: User) {
    const completed = dto.completed === true || dto.completed === 'true';
    const rawWatchTime = parseInt(dto.watch_time || dto.resume_time || '0', 10);
    const watchTime = isNaN(rawWatchTime) ? 0 : Math.max(0, rawWatchTime);

    await this.progressRepo.query(
      `INSERT INTO lesson_progress (student_id, lesson_id, completed, watch_time, last_watched_at)
       VALUES (?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         completed = IF(completed = 1 OR VALUES(completed) = 1, 1, 0),
         watch_time = GREATEST(watch_time, VALUES(watch_time)),
         last_watched_at = NOW()`,
      [user.id, lessonId, completed ? 1 : 0, watchTime],
    );

    const progress = await this.progressRepo.findOne({
      where: { lesson_id: lessonId, student_id: user.id },
    });

    if (completed) {
      try {
        const lesson = await this.lessonRepo.findOne({
          where: { id: lessonId },
          relations: { module: true } as any,
        });
        const studentName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;
        await this.auditLogRepo.save({
          user_id: user.id,
          action: `Student Completed Lesson: ${studentName} completed "${lesson?.title || 'Lesson #' + lessonId}"`,
          target_model: 'Lesson',
          target_id: String(lessonId),
        });

        // Automatically issue Course Completion certificate if this completion brings course progress to 100%
        const courseId = (lesson as any)?.module?.course_id;
        if (courseId && this.certificatesService) {
          await this.certificatesService.checkAndIssueCourseCertificate(user.id, courseId);
        }
      } catch {
        // non-blocking
      }
    }

    return {
      message: 'Lesson progress updated successfully',
      completed: progress ? Boolean(progress.completed) : completed,
      watch_time: progress ? progress.watch_time : watchTime,
    };
  }

  // ── Bookmarks & Notes ────────────────────────────────────────
  async listBookmarks(user: User) {
    try {
      const bookmarks = await this.bookmarkRepo.find({
        where: { student_id: user.id },
        relations: {lesson:true} as any,
        order: { created_at: 'DESC' },
      });
      return bookmarks.map((b) => ({
        id: b.id,
        lesson: b.lesson_id,
        lesson_title: b.lesson?.title,
        created_at: b.created_at,
      }));
    } catch {
      return [];
    }
  }

  async toggleBookmark(lessonId: number, user: User) {
    try {
      const existing = await this.bookmarkRepo.findOne({
        where: { lesson_id: lessonId, student_id: user.id },
      });
      if (existing) {
        await this.bookmarkRepo.remove(existing);
        return { bookmarked: false };
      } else {
        await this.bookmarkRepo.save({ lesson_id: lessonId, student_id: user.id });
        return { bookmarked: true };
      }
    } catch {
      return { bookmarked: false };
    }
  }

  async listNotes(user: User, lessonId?: number) {
    try {
      const where: any = { student_id: user.id };
      if (lessonId) where.lesson_id = lessonId;

      const notes = await this.noteRepo.find({
        where,
        relations: {lesson:true} as any,
        order: { created_at: 'DESC' },
      });

      return notes.map((n) => ({
        id: n.id,
        lesson: n.lesson_id,
        lesson_title: n.lesson?.title,
        content: n.content,
        created_at: n.created_at,
        updated_at: n.updated_at,
      }));
    } catch {
      return [];
    }
  }

  async saveNote(dto: any, user: User) {
    const note = this.noteRepo.create({
      lesson_id: dto.lesson || dto.lesson_id,
      student_id: user.id,
      content: dto.content,
    });
    await this.noteRepo.save(note);
    return note;
  }
}
