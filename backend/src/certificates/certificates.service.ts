import { Injectable, NotFoundException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { 
  Certificate, User, Course, AuditLog, PlatformSetting,
  Lesson, Module as CourseModule, LessonProgress, Quiz, QuizAttempt,
  Assignment, AssignmentSubmission, StudentCourse
} from '../entities';
import { PdfService } from '../common/pdf.service';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';

@Injectable()
export class CertificatesService implements OnModuleInit {
  constructor(
    @InjectRepository(Certificate)
    private certRepo: Repository<Certificate>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Course)
    private courseRepo: Repository<Course>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    @InjectRepository(PlatformSetting)
    private settingsRepo: Repository<PlatformSetting>,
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
    @InjectRepository(StudentCourse)
    private studentCourseRepo: Repository<StudentCourse>,
    private pdfService: PdfService,
    private emailService: EmailService,
    private storageService: StorageService,
  ) {}

  async onModuleInit() {
    try {
      await this.certRepo.query('ALTER TABLE certificates MODIFY file_url VARCHAR(500) NULL DEFAULT ""');
    } catch {}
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

  async list(user: User, studentId?: string | number) {
    if (user.role?.toUpperCase() === 'STUDENT') {
      // 1. Check all courses the student is enrolled in
      const enrollments = await this.studentCourseRepo.find({
        where: { student_id: user.id },
        relations: { course: true } as any,
      });

      for (const enr of enrollments) {
        if (!enr.course_id) continue;
        const progress = await this.calculateCourseProgress(enr.course_id, user.id);
        
        // Auto-generate certificate ONLY IF course is 100% completed
        if (progress >= 100) {
          const existing = await this.certRepo.findOne({
            where: { student_id: user.id, course_id: enr.course_id },
          });
          if (!existing) {
            const rand = Math.floor(10000 + Math.random() * 90000);
            const code = `HC-CERT-${user.id}-${enr.course_id}-${rand}`;
            const cObj = enr.course || (await this.courseRepo.findOne({ where: { id: enr.course_id } }));
            const certFileUrl = (cObj as any)?.certificate_template_url || '';
            const newCert = this.certRepo.create({
              student_id: user.id,
              course_id: enr.course_id,
              certificate_code: code,
              file_url: certFileUrl,
              issued_at: new Date(),
              is_issued: true,
              is_valid: true,
            });
            await this.certRepo.save(newCert);

            // Automatically dispatch Course Completion & Certificate Email to student
            if (cObj) {
              await this.dispatchCompletionEmail(user, cObj, newCert);
            }
          }
        }
      }
    } else {
      // For Admin/Staff: ensure any enrolled student with 100% completion has their certificate recorded
      try {
        const completedEnrollments = await this.studentCourseRepo.find({
          relations: { course: true, student: true } as any,
        });
        for (const enr of completedEnrollments) {
          if (!enr.course_id || !enr.student_id) continue;
          const progress = await this.calculateCourseProgress(enr.course_id, enr.student_id);
          if (progress >= 100) {
            const existing = await this.certRepo.findOne({
              where: { student_id: enr.student_id, course_id: enr.course_id },
            });
            if (!existing) {
              const rand = Math.floor(10000 + Math.random() * 90000);
              const code = `HC-CERT-${enr.student_id}-${enr.course_id}-${rand}`;
              const cObj = enr.course || (await this.courseRepo.findOne({ where: { id: enr.course_id } }));
              const certFileUrl = (cObj as any)?.certificate_template_url || '';
              const newCert = this.certRepo.create({
                student_id: enr.student_id,
                course_id: enr.course_id,
                certificate_code: code,
                file_url: certFileUrl,
                issued_at: new Date(),
                is_issued: true,
                is_valid: true,
              });
              await this.certRepo.save(newCert);
              if (enr.student && cObj) {
                await this.dispatchCompletionEmail(enr.student, cObj, newCert);
              }
            }
          }
        }
      } catch (err) {
        // Silently continue to query
      }
    }

    const qb = this.certRepo
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.student', 's')
      .leftJoinAndSelect('c.course', 'co');

    if (user.role?.toUpperCase() === 'STUDENT') {
      qb.where('c.student_id = :studentId', { studentId: user.id });
    } else if (studentId) {
      qb.where('c.student_id = :studentId', { studentId: Number(studentId) });
    }

    const certs = await qb.orderBy('c.id', 'DESC').getMany();

    // Strictly ensure only certificates for 100% completed and received courses are returned
    const eligibleCerts: any[] = [];
    for (const c of certs) {
      if (!c.course_id || !c.student_id) continue;
      const prog = await this.calculateCourseProgress(c.course_id, c.student_id);
      if (prog >= 100 && c.is_issued) {
        eligibleCerts.push(c);
      }
    }

    return eligibleCerts.map((c) => ({
      id: c.id,
      certificate_code: c.certificate_code,
      student: c.student_id,
      student_name: c.student
        ? `${c.student.first_name} ${c.student.last_name}`.trim() || c.student.email
        : 'Student',
      student_email: c.student?.email || '',
      course: c.course_id,
      course_title: c.course?.title || 'Academic Course',
      issued_at: c.issued_at ? new Date(c.issued_at).toISOString().split('T')[0] : '',
      file_url: c.file_url,
      is_valid: c.is_valid,
      is_issued: c.is_issued,
      progress: 100,
    }));
  }

  async getOne(id: number) {
    const c = await this.certRepo.findOne({
      where: { id },
      relations: { student: true, course: true } as any,
    });
    if (!c) throw new NotFoundException('Certificate not found');

    return {
      id: c.id,
      certificate_code: c.certificate_code,
      student: c.student_id,
      student_name: c.student
        ? `${c.student.first_name} ${c.student.last_name}`.trim() || c.student.email
        : 'Student',
      course: c.course_id,
      course_title: c.course?.title || 'Academic Course',
      issued_at: c.issued_at ? new Date(c.issued_at).toISOString().split('T')[0] : '',
      file_url: c.file_url,
      is_valid: c.is_valid,
      is_issued: c.is_issued,
    };
  }

  async verify(code: string) {
    const c = await this.certRepo.findOne({
      where: { certificate_code: code },
      relations: { student: true, course: true } as any,
    });
    if (!c) {
      return {
        valid: false,
        message: 'No certificate found with this verification ID.',
      };
    }

    return {
      valid: c.is_valid,
      certificate_code: c.certificate_code,
      student_name: c.student
        ? `${c.student.first_name} ${c.student.last_name}`.trim() || c.student.email
        : 'Student',
      course_title: c.course?.title || 'Course',
      issue_date: c.issued_at ? new Date(c.issued_at).toISOString().split('T')[0] : '',
      institution: 'Hadescore Learning Management System',
    };
  }

  async create(dto: any, user: User, ip?: string) {
    const studentId = dto.student || dto.student_id;
    const courseId = dto.course || dto.course_id;

    const student = await this.userRepo.findOne({ where: { id: studentId } });
    if (!student) throw new NotFoundException('Student not found');
    const course = await this.courseRepo.findOne({ where: { id: courseId } });
    if (!course) throw new NotFoundException('Course not found');

    const rand = Math.floor(10000 + Math.random() * 90000);
    const code = dto.certificate_code || `HC-CERT-${rand}`;

    let cert = await this.certRepo.findOne({
      where: { student_id: student.id, course_id: course.id },
    });
    if (!cert) {
      cert = this.certRepo.create({
        student_id: student.id,
        course_id: course.id,
        certificate_code: code,
        file_url: dto.file_url || '',
        issued_at: new Date(),
        is_issued: true,
        issued_by_id: user.id,
        is_valid: true,
      });
    } else {
      cert.certificate_code = code;
      if (dto.file_url) cert.file_url = dto.file_url;
      cert.issued_at = new Date();
      cert.is_issued = true;
      cert.issued_by_id = user.id;
      cert.is_valid = true;
    }
    await this.certRepo.save(cert);

    // Send Dynamic Course Completion / Certificate Email from Settings (configured in Email Templates page)
    await this.dispatchCompletionEmail(student, course, cert);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Issued Certificate ${code} for student ${student.email} on Course ${course.title}`,
      ip_address: ip,
    });

    return this.getOne(cert.id);
  }

  async generatePdfBuffer(certIdOrCode: string | number): Promise<{ buffer: Buffer; filename: string }> {
    let cert: Certificate | null = null;
    if (typeof certIdOrCode === 'number' || !isNaN(Number(certIdOrCode))) {
      cert = await this.certRepo.findOne({
        where: { id: Number(certIdOrCode) },
        relations: { student: true, course: true } as any,
      });
    }
    if (!cert) {
      cert = await this.certRepo.findOne({
        where: { certificate_code: String(certIdOrCode) },
        relations: { student: true, course: true } as any,
      });
    }

    if (!cert) throw new NotFoundException('Certificate not found');

    const studentName = cert.student
      ? `${cert.student.first_name} ${cert.student.last_name}`.trim() || cert.student.email
      : 'Student';
    const courseTitle = cert.course?.title || 'Academic Course';
    const code = cert.certificate_code || `HC-CERT-${cert.id}`;

    const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const buffer = await this.pdfService.generateCertificatePdf({
      studentName,
      courseTitle,
      certificateNumber: code,
      issueDate: cert.issued_at ? new Date(cert.issued_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      verificationUrl: `${baseUrl}/verify-certificate/${code}`,
    });

    return {
      buffer,
      filename: `Certificate_${code}.pdf`,
    };
  }

  async dispatchCompletionEmail(student: User, course: Course, cert: Certificate) {
    try {
      const subjectSetting = await this.settingsRepo.findOne({
        where: { key: 'course_completion_email_subject' },
      });
      const bodySetting = await this.settingsRepo.findOne({
        where: { key: 'course_completion_email_body' },
      });

      const defaultSubject = 'Course Completion Certificate - {{course_title}}';
      const defaultBody = `Dear {{student_name}},

Congratulations on successfully completing 100% of your course, {{course_title}}!

Your official Certificate of Completion has been verified and issued.

CERTIFICATION DETAILS
--------------------------------------------------
Student Name: {{student_name}}
Course Completed: {{course_title}}
Certificate Code: {{certificate_code}}
Date of Issue: {{completion_date}}

{{login_url}}

You can view and download your verified high-resolution PDF certificate anytime from your student portal.

Best regards,
Hadescore LMS Academic Team`;

      const rawSubject = (subjectSetting?.value || defaultSubject).trim();
      const rawBody = (bodySetting?.value || defaultBody).trim();

      const studentName = `${student.first_name || ''} ${student.last_name || ''}`.trim() || student.email;
      const issueDate = cert.issued_at
        ? new Date(cert.issued_at).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          })
        : new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          });
      const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const loginUrl = `${baseUrl}/certificates`;
      const certDownloadUrl = `${baseUrl}/certificates`;

      const finalSubject = rawSubject
        .replace(/\{\{\s*student_name\s*\}\}/gi, studentName)
        .replace(/\{\{\s*full_name\s*\}\}/gi, studentName)
        .replace(/\{\{\s*course_title\s*\}\}/gi, course.title)
        .replace(/\{\{\s*course_name\s*\}\}/gi, course.title)
        .replace(/\{\{\s*certificate_code\s*\}\}/gi, cert.certificate_code);

      const finalBody = rawBody
        .replace(/\{\{\s*student_name\s*\}\}/gi, studentName)
        .replace(/\{\{\s*full_name\s*\}\}/gi, studentName)
        .replace(/\{\{\s*course_title\s*\}\}/gi, course.title)
        .replace(/\{\{\s*course_name\s*\}\}/gi, course.title)
        .replace(/\{\{\s*certificate_code\s*\}\}/gi, cert.certificate_code)
        .replace(/\{\{\s*completion_date\s*\}\}/gi, issueDate)
        .replace(/\{\{\s*login_url\s*\}\}/gi, loginUrl)
        .replace(/\{\{\s*certificate_url\s*\}\}/gi, certDownloadUrl)
        .replace(/\{\{\s*download_url\s*\}\}/gi, certDownloadUrl);

      this.emailService.sendEmailAsync(student.email, finalSubject, finalBody);
      return true;
    } catch (e: any) {
      return false;
    }
  }

  async resendCertificateEmail(certId: number) {
    const cert = await this.certRepo.findOne({
      where: { id: certId },
      relations: { student: true, course: true } as any,
    });
    if (!cert) throw new NotFoundException('Certificate record not found');
    if (!cert.student || !cert.course) {
      throw new BadRequestException('Certificate does not have linked student or course');
    }

    const sent = await this.dispatchCompletionEmail(cert.student, cert.course, cert);
    return {
      success: true,
      message: sent
        ? `Certificate completion email dispatched to ${cert.student.email}!`
        : `Failed to dispatch certificate email.`,
    };
  }

  async delete(id: number, user: User, ip?: string) {
    const cert = await this.certRepo.findOne({ where: { id } });
    if (!cert) throw new NotFoundException('Certificate not found');

    if (cert.file_url) {
      await this.storageService.deleteMedia(cert.file_url);
    }

    const code = cert.certificate_code;
    await this.certRepo.remove(cert);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Revoked/Deleted Certificate: ${code}`,
      ip_address: ip,
    });

    return { message: 'Certificate revoked and deleted successfully' };
  }
}
