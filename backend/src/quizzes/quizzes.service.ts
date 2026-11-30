import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Quiz, Question, QuizAttempt, AuditLog, User, Module as CourseModule, Course, Lesson } from '../entities';
import { AIService } from '../common/ai.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class QuizzesService {
  constructor(
    @InjectRepository(Quiz)
    private quizRepo: Repository<Quiz>,
    @InjectRepository(Question)
    private questionRepo: Repository<Question>,
    @InjectRepository(QuizAttempt)
    private attemptRepo: Repository<QuizAttempt>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    @InjectRepository(CourseModule)
    private moduleRepo: Repository<CourseModule>,
    @InjectRepository(Course)
    private courseRepo: Repository<Course>,
    @InjectRepository(Lesson)
    private lessonRepo: Repository<Lesson>,
    private aiService: AIService,
    private notificationsService: NotificationsService,
  ) {}

  async listQuizzes(courseId?: number, moduleId?: number) {
    const qb = this.quizRepo
      .createQueryBuilder('q')
      .leftJoinAndSelect('q.questions', 'questions')
      .leftJoinAndSelect('q.course', 'c')
      .leftJoinAndSelect('q.module', 'm')
      .leftJoinAndSelect('m.course', 'mc');

    if (courseId) {
      qb.andWhere('(q.course_id = :courseId OR m.course_id = :courseId)', { courseId });
    }
    if (moduleId) {
      qb.andWhere('q.module_id = :moduleId', { moduleId });
    }

    const quizzes = await qb.orderBy('q.id', 'ASC').getMany();

    return quizzes.map((q) => ({
      id: q.id,
      title: q.title,
      description: q.description,
      course: q.course_id || q.module?.course_id,
      course_title: q.course?.title || (q.module as any)?.course?.title || 'General',
      module: q.module_id,
      module_title: q.module?.title,
      passing_score: q.passing_score,
      time_limit_minutes: q.time_limit_minutes,
      timer_minutes: q.time_limit_minutes,
      max_retries: 10,
      randomize_questions: true,
      is_active: q.is_active,
      questions_count: q.questions?.length || 0,
      questions: q.questions?.map((ques) => ({
        id: ques.id,
        question_text: ques.question_text,
        question_type: ques.question_type,
        options: ques.options,
        correct_answer: ques.correct_answer,
        explanation: ques.explanation,
        points: ques.points,
        order: ques.order,
      })),
    }));
  }

  async getQuiz(id: number) {
    const quiz = await this.quizRepo.findOne({
      where: { id },
      relations: { questions: true, course: true, module: true } as any,
    });
    if (!quiz) throw new NotFoundException('Quiz not found');

    return {
      id: quiz.id,
      title: quiz.title,
      description: quiz.description,
      course: quiz.course_id || quiz.module?.course_id,
      course_title: quiz.course?.title || (quiz.module as any)?.course?.title || 'General',
      module: quiz.module_id,
      module_title: quiz.module?.title,
      passing_score: quiz.passing_score,
      time_limit_minutes: quiz.time_limit_minutes,
      timer_minutes: quiz.time_limit_minutes,
      max_retries: 10,
      randomize_questions: true,
      is_active: quiz.is_active,
      questions: quiz.questions?.map((ques) => ({
        id: ques.id,
        question_text: ques.question_text,
        question_type: ques.question_type,
        options: ques.options,
        correct_answer: ques.correct_answer,
        explanation: ques.explanation,
        points: ques.points,
        order: ques.order,
      })),
    };
  }

  async createQuiz(dto: any, user: User, ip?: string) {
    let courseId = dto.course || dto.course_id;
    const moduleId = dto.module || dto.module_id;
    if (!courseId && moduleId) {
      const mod = await this.moduleRepo.findOne({ where: { id: Number(moduleId) } });
      if (mod?.course_id) {
        courseId = mod.course_id;
      }
    }

    const quiz = this.quizRepo.create({
      title: dto.title,
      description: dto.description || '',
      course_id: courseId ? Number(courseId) : undefined,
      module_id: moduleId ? Number(moduleId) : undefined,
      passing_score: dto.passing_score || 70,
      time_limit_minutes: dto.time_limit_minutes || dto.timer_minutes || 30,
      is_active: dto.is_active !== undefined ? dto.is_active : true,
    });
    await this.quizRepo.save(quiz);

    if (Array.isArray(dto.questions) && dto.questions.length > 0) {
      const questionsToSave = dto.questions.map((q: any, idx: number) =>
        this.questionRepo.create({
          quiz_id: quiz.id,
          question_text: q.question_text,
          question_type: q.question_type || 'multiple_choice',
          options: q.options || [],
          correct_answer: q.correct_answer,
          explanation: q.explanation || '',
          points: q.points || 1,
          order: idx + 1,
        }),
      );
      await this.questionRepo.save(questionsToSave);
    }

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Created Quiz: ${quiz.title}`,
      ip_address: ip,
    });

    return this.getQuiz(quiz.id);
  }

  async updateQuiz(id: number, dto: any, user: User, ip?: string) {
    const quiz = await this.getQuiz(id);
    const entity = await this.quizRepo.findOne({ where: { id } });
    if (!entity) throw new NotFoundException('Quiz not found');

    if (dto.title !== undefined) entity.title = dto.title;
    if (dto.description !== undefined) entity.description = dto.description;
    if (dto.passing_score !== undefined) entity.passing_score = dto.passing_score;
    if (dto.time_limit_minutes !== undefined) entity.time_limit_minutes = dto.time_limit_minutes;
    if (dto.timer_minutes !== undefined) entity.time_limit_minutes = dto.timer_minutes;
    if (dto.is_active !== undefined) entity.is_active = dto.is_active;
    await this.quizRepo.save(entity);

    if (Array.isArray(dto.questions)) {
      const existingQs = await this.questionRepo.find({ where: { quiz_id: id } });
      const incomingIds = new Set(
        dto.questions
          .filter((q: any) => q.id && typeof q.id === 'number' && q.id < 1000000000000)
          .map((q: any) => q.id),
      );

      // Remove deleted questions
      for (const ex of existingQs) {
        if (!incomingIds.has(ex.id)) {
          await this.questionRepo.remove(ex);
        }
      }

      // Update or insert questions
      for (let idx = 0; idx < dto.questions.length; idx++) {
        const q = dto.questions[idx];
        if (q.id && incomingIds.has(q.id)) {
          await this.questionRepo.update(q.id, {
            question_text: q.question_text,
            question_type: q.question_type || 'multiple_choice',
            options: q.options || [],
            correct_answer: q.correct_answer,
            explanation: q.explanation || '',
            points: q.points || 1,
            order: idx + 1,
          });
        } else {
          const newQ = this.questionRepo.create({
            quiz_id: id,
            question_text: q.question_text,
            question_type: q.question_type || 'multiple_choice',
            options: q.options || [],
            correct_answer: q.correct_answer,
            explanation: q.explanation || '',
            points: q.points || 1,
            order: idx + 1,
          });
          await this.questionRepo.save(newQ);
        }
      }
    }

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Updated Quiz: ${entity.title}`,
      ip_address: ip,
    });

    return this.getQuiz(id);
  }

  async deleteQuiz(id: number, user: User, ip?: string) {
    const quiz = await this.quizRepo.findOne({ where: { id } });
    if (!quiz) throw new NotFoundException('Quiz not found');

    const title = quiz.title;
    await this.quizRepo.remove(quiz);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Deleted Quiz: ${title}`,
      ip_address: ip,
    });

    return { message: 'Quiz deleted successfully' };
  }

  async submitQuiz(id: number, dto: any, user: User) {
    const quiz = await this.quizRepo.findOne({
      where: { id },
      relations: { questions: true } as any,
    });
    if (!quiz) throw new NotFoundException('Quiz not found');

    // Extract user answers from any shape (array of {question_id, answer} or object map)
    const rawAnswers = dto.answers || dto.answers_list || dto.answers_map || {};
    const userAnswers: Record<string, string> = {};

    if (Array.isArray(rawAnswers)) {
      for (const item of rawAnswers) {
        if (item && item.question_id !== undefined) {
          userAnswers[String(item.question_id)] = String(item.answer ?? '').trim();
        }
      }
    } else if (rawAnswers && typeof rawAnswers === 'object') {
      for (const [k, v] of Object.entries(rawAnswers)) {
        userAnswers[String(k)] = String(v ?? '').trim();
      }
    }

    let correctPoints = 0;
    let totalPoints = 0;
    const questions = quiz.questions || [];

    const checkIsCorrect = (given: string, correct: string, options: any[] = []): boolean => {
      const g = (given || '').trim().toLowerCase();
      const c = (correct || '').trim().toLowerCase();
      if (!g || !c) return false;

      // 1. Direct match
      if (g === c) return true;

      // 2. Letter mapping: "A", "B", "C", "D"
      const letters = ['a', 'b', 'c', 'd', 'e', 'f'];
      if (letters.includes(c) && Array.isArray(options)) {
        const targetOpt = options[letters.indexOf(c)];
        if (targetOpt && String(targetOpt).trim().toLowerCase() === g) return true;
      }
      if (letters.includes(g) && Array.isArray(options)) {
        const targetOpt = options[letters.indexOf(g)];
        if (targetOpt && String(targetOpt).trim().toLowerCase() === c) return true;
      }

      // 3. Numeric index: "0", "1", "2"
      const numC = parseInt(c, 10);
      if (!isNaN(numC) && Array.isArray(options) && numC >= 0 && numC < options.length) {
        if (String(options[numC]).trim().toLowerCase() === g) return true;
      }

      // 4. Comma-separated (MSQ)
      if (g.includes(',') || c.includes(',')) {
        const gList = g.split(',').map((s) => s.trim()).filter(Boolean).sort();
        const cList = c.split(',').map((s) => s.trim()).filter(Boolean).sort();
        if (gList.length === cList.length && gList.every((v, idx) => v === cList[idx])) {
          return true;
        }
      }

      return false;
    };

    const questionResults = questions.map((q) => {
      const qPoints = q.points || 1;
      totalPoints += qPoints;
      const given = userAnswers[String(q.id)] || '';
      const isRight = checkIsCorrect(given, q.correct_answer, q.options);
      if (isRight) correctPoints += qPoints;

      return {
        question_id: q.id,
        question_text: q.question_text,
        given_answer: given,
        correct_answer: q.correct_answer,
        is_correct: isRight,
        points: isRight ? qPoints : 0,
        max_points: qPoints,
        explanation: q.explanation || '',
      };
    });

    const passTarget = Number(quiz.passing_score) || 70;
    const percentage = totalPoints > 0 ? Math.round((correctPoints / totalPoints) * 100) : 0;
    const passed = percentage >= passTarget;

    const attempt = this.attemptRepo.create({
      quiz_id: quiz.id,
      student_id: user.id,
      score: percentage,
      passed,
      answers: userAnswers,
      completed_at: new Date(),
    });
    await this.attemptRepo.save(attempt);

    try {
      const studentName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;
      await this.auditLogRepo.save({
        user_id: user.id,
        action: `Student Quiz Completed: ${studentName} completed "${quiz.title}" (Score: ${percentage}%, ${passed ? 'PASSED' : 'NEEDS RETRY'})`,
        target_model: 'Quiz',
        target_id: String(quiz.id),
      });
    } catch {
      // non-blocking
    }

    try {
      const studentName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;
      // Notify Admin and Staff
      await this.notificationsService.notifyAdminsAndStaff(
        'Quiz Submitted',
        `${studentName} completed "${quiz.title}" - Score: ${percentage}% (${passed ? 'PASSED' : 'NEEDS RETRY'})`,
        'quiz',
      );
      // Notify Student
      await this.notificationsService.createNotification(
        user.id,
        `Quiz Result: ${quiz.title}`,
        `You scored ${percentage}% in ${quiz.title}. Status: ${passed ? 'PASSED' : 'NEEDS RETRY'}.`,
        'quiz',
      );
    } catch (err) {
      console.error('Failed to dispatch quiz submission notifications', err);
    }

    return {
      score: percentage,
      passed,
      percentage,
      correct_count: correctPoints,
      total_questions: questions.length,
      passing_score: passTarget,
      results: questionResults,
    };
  }

  // ── Questions ────────────────────────────────────────────────
  async listQuestions(quizId?: number) {
    const where: any = {};
    if (quizId) where.quiz_id = quizId;
    return this.questionRepo.find({ where, order: { order: 'ASC' } });
  }

  async createQuestion(dto: any) {
    const question = this.questionRepo.create({
      quiz_id: dto.quiz || dto.quiz_id,
      question_text: dto.question_text,
      question_type: dto.question_type || 'multiple_choice',
      options: dto.options || [],
      correct_answer: dto.correct_answer,
      explanation: dto.explanation || '',
      points: dto.points || 1,
      order: dto.order || 0,
    });
    await this.questionRepo.save(question);
    return question;
  }

  async updateQuestion(id: number, dto: any) {
    const question = await this.questionRepo.findOne({ where: { id } });
    if (!question) throw new NotFoundException('Question not found');
    if (dto.question_text !== undefined) question.question_text = dto.question_text;
    if (dto.question_type !== undefined) question.question_type = dto.question_type;
    if (dto.options !== undefined) question.options = dto.options;
    if (dto.correct_answer !== undefined) question.correct_answer = dto.correct_answer;
    if (dto.explanation !== undefined) question.explanation = dto.explanation;
    if (dto.points !== undefined) question.points = dto.points;
    if (dto.order !== undefined) question.order = dto.order;
    await this.questionRepo.save(question);
    return question;
  }

  async deleteQuestion(id: number) {
    const question = await this.questionRepo.findOne({ where: { id } });
    if (!question) throw new NotFoundException('Question not found');
    await this.questionRepo.remove(question);
    return { message: 'Question deleted successfully' };
  }

  async listAttempts(user: User, quizId?: number) {
    const qb = this.attemptRepo
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.quiz', 'q')
      .leftJoinAndSelect('a.student', 's');

    if (user.role?.toUpperCase() === 'STUDENT') {
      qb.where('a.student_id = :studentId', { studentId: user.id });
    }
    if (quizId) {
      qb.andWhere('a.quiz_id = :quizId', { quizId });
    }

    const attempts = await qb.orderBy('a.started_at', 'DESC').getMany();

    return attempts.map((a) => ({
      id: a.id,
      quiz: a.quiz_id,
      quiz_title: a.quiz?.title,
      student: a.student_id,
      student_name: a.student ? `${a.student.first_name || ''} ${a.student.last_name || ''}`.trim() || a.student.email : 'Student',
      student_email: a.student?.email || '',
      student_first_name: a.student?.first_name || '',
      student_last_name: a.student?.last_name || '',
      score: a.score,
      passed: a.passed,
      started_at: a.started_at,
      completed_at: a.completed_at,
    }));
  }

  async deleteAttempt(id: number) {
    const attempt = await this.attemptRepo.findOne({ where: { id } });
    if (!attempt) throw new NotFoundException('Attempt not found');
    await this.attemptRepo.remove(attempt);
    return { success: true, message: 'Attempt deleted successfully' };
  }

  async deleteStudentAttempts(email: string) {
    const attempts = await this.attemptRepo
      .createQueryBuilder('a')
      .innerJoin('a.student', 's', 's.email = :email', { email })
      .getMany();
    if (attempts.length > 0) {
      await this.attemptRepo.remove(attempts);
    }
    return { success: true, message: 'Student attempts deleted successfully' };
  }

  // ── AI Quiz Generator ─────────────────────────────────────────
  async aiGenerateQuiz(dto: {
    module_id?: number;
    course_id?: number;
    count?: number;
    difficulty?: string;
    custom_topic?: string;
  }) {
    const customTopic = dto.custom_topic?.trim();
    let courseTitle = 'Engineering Track';
    let moduleTitle = customTopic || 'Core Module';
    let moduleDescription = '';
    let lessonTitles: string[] = [];

    if (dto.module_id) {
      const mod = await this.moduleRepo.findOne({
        where: { id: dto.module_id },
        relations: { course: true, lessons: true } as any,
      });
      if (mod) {
        if (!customTopic) {
          moduleTitle = mod.title;
        }
        moduleDescription = mod.description || '';
        courseTitle = mod.course?.title || courseTitle;
        if (mod.lessons && mod.lessons.length > 0) {
          lessonTitles = mod.lessons.map((l) => l.title);
        }
      }
    } else if (dto.course_id) {
      const c = await this.courseRepo.findOne({ where: { id: dto.course_id } });
      if (c) {
        courseTitle = c.title;
        if (!customTopic) {
          moduleTitle = `${c.title} Comprehensive Review`;
        }
      }
    }

    const generated = await this.aiService.generateQuiz({
      courseTitle,
      moduleTitle,
      moduleDescription,
      lessonTitles,
      count: dto.count || 5,
      difficulty: dto.difficulty || 'Intermediate',
      customTopic,
    });

    return {
      module_id: dto.module_id,
      course_id: dto.course_id,
      ...generated,
    };
  }

  async aiGenerateFromFile(file: any, body: any) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please upload a valid PPT, PDF, or presentation file.');
    }

    let extractedText = '';
    const filename = (file.originalname || '').toLowerCase();

    // 1. Try officeparser (handles pptx, ppt, pdf, docx, etc.)
    try {
      const officeParser = require('officeparser');
      extractedText = await officeParser.parseOfficeAsync(file.buffer);
    } catch (parseErr) {
      // AdmZip fallback for PPTX
      if (filename.endsWith('.pptx')) {
        try {
          const AdmZip = require('adm-zip');
          const zip = new AdmZip(file.buffer);
          const entries = zip.getEntries();
          const slides: string[] = [];
          const slideEntries = entries
            .filter((e: any) => e.entryName.startsWith('ppt/slides/slide') && e.entryName.endsWith('.xml'))
            .sort((a: any, b: any) => {
              const numA = parseInt(a.entryName.match(/\d+/)?.[0] || '0', 10);
              const numB = parseInt(b.entryName.match(/\d+/)?.[0] || '0', 10);
              return numA - numB;
            });

          for (let i = 0; i < slideEntries.length; i++) {
            const xml = slideEntries[i].getData().toString('utf8');
            const textMatches = xml.match(/<a:t[^>]*>([^<]+)<\/a:t>/g);
            if (textMatches) {
              const content = textMatches
                .map((m: string) => m.replace(/<[^>]+>/g, '').trim())
                .filter(Boolean)
                .join(' ');
              if (content) slides.push(`Slide ${i + 1}: ${content}`);
            }
          }
          extractedText = slides.join('\n\n');
        } catch (zipErr) {
          // ignore
        }
      }
    }

    if (!extractedText || extractedText.trim().length < 20) {
      // Text-like files
      extractedText = file.buffer.toString('utf8');
    }

    if (!extractedText || extractedText.trim().length < 20) {
      throw new BadRequestException('Could not extract readable slide text from the uploaded file.');
    }

    const slideContext = extractedText.slice(0, 25000);

    const moduleId = body.module_id ? Number(body.module_id) : undefined;
    let moduleTitle = body.module_title || '';
    let courseTitle = body.course_title || '';

    if (moduleId && (!moduleTitle || !courseTitle)) {
      const mod = await this.moduleRepo.findOne({ where: { id: moduleId }, relations: { course: true } });
      if (mod) {
        if (!moduleTitle) moduleTitle = mod.title;
        if (!courseTitle) courseTitle = mod.course?.title || '';
      }
    }

    const count = body.count ? Math.min(Math.max(Number(body.count), 1), 50) : 5;
    const difficulty = body.difficulty || 'Intermediate';

    const generated = await this.aiService.generateQuizFromDocument({
      documentName: file.originalname || 'Uploaded Presentation',
      documentContent: slideContext,
      courseTitle,
      moduleTitle,
      count,
      difficulty,
      customTopic: body.custom_topic,
    });

    return {
      module_id: moduleId,
      source_file: file.originalname,
      ...generated,
    };
  }

  async aiGenerateAndSaveQuiz(
    dto: {
      module_id?: number;
      course_id?: number;
      count?: number;
      difficulty?: string;
      custom_topic?: string;
      passing_score?: number;
      timer_minutes?: number;
    },
    user: User,
    ip?: string,
  ) {
    const generated = await this.aiGenerateQuiz(dto);

    let courseId = dto.course_id;
    if (!courseId && dto.module_id) {
      const mod = await this.moduleRepo.findOne({ where: { id: dto.module_id } });
      if (mod?.course_id) courseId = mod.course_id;
    }

    // 1. Create Quiz entity
    const quiz = this.quizRepo.create({
      title: generated.quiz_title,
      description: generated.description,
      course_id: courseId,
      module_id: dto.module_id,
      passing_score: dto.passing_score || 70,
      time_limit_minutes: dto.timer_minutes || 20,
      is_active: true,
    });
    const savedQuiz = await this.quizRepo.save(quiz);

    // 2. Create questions in DB
    const questionsToSave = generated.questions.map((q, idx) =>
      this.questionRepo.create({
        quiz_id: savedQuiz.id,
        question_text: q.question_text,
        question_type: q.question_type || 'multiple_choice',
        options: q.options,
        correct_answer: q.correct_answer,
        explanation: q.explanation || '',
        points: q.points || 1,
        order: idx + 1,
      }),
    );
    await this.questionRepo.save(questionsToSave);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `AI Generated Quiz '${savedQuiz.title}' with ${questionsToSave.length} questions`,
      ip_address: ip,
    });

    return this.getQuiz(savedQuiz.id);
  }
}
