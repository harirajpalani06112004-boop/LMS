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
    try {
      await this.certRepo.query('ALTER TABLE certificates ADD COLUMN mode VARCHAR(20) DEFAULT "COURSE"');
    } catch {}
    try {
      await this.certRepo.query('ALTER TABLE certificates ADD COLUMN certificate_type VARCHAR(30) DEFAULT "COURSE"');
    } catch {}
    try {
      await this.certRepo.query('ALTER TABLE certificates ADD COLUMN project_id INT NULL');
    } catch {}
    try {
      await this.certRepo.query('ALTER TABLE certificates ADD COLUMN title VARCHAR(255) NULL');
    } catch {}
    // Mode isolation sync for existing certificates
    try {
      await this.certRepo.query(`
        UPDATE certificates c
        JOIN projects p ON c.project_id = p.id
        SET c.mode = p.mode
        WHERE c.project_id IS NOT NULL
      `);
    } catch {}
    try {
      await this.certRepo.query(`
        UPDATE certificates c
        JOIN courses co ON c.course_id = co.id
        SET c.mode = IF(co.is_mentoring_track = 1, 'LIVE', 'COURSE')
        WHERE c.project_id IS NULL AND c.course_id IS NOT NULL
      `);
    } catch {}
    try {
      await this.certRepo.query(`
        UPDATE certificates c
        JOIN student_profiles sp ON c.student_id = sp.user_id
        SET c.mode = 'COURSE'
        WHERE sp.student_type = 'COURSE' AND (c.mode IS NULL OR c.mode = '')
      `);
    } catch {}
    try {
      await this.certRepo.query(`
        UPDATE certificates c
        JOIN student_profiles sp ON c.student_id = sp.user_id
        SET c.mode = 'LIVE'
        WHERE sp.student_type IN ('LIVE', 'LIVE_CLASS') AND (c.mode IS NULL OR c.mode = '')
      `);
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

  /**
   * Automatically issue and dispatch course certificate when a student reaches 100% course progress
   */
  async checkAndIssueCourseCertificate(studentId: number, courseId: number): Promise<Certificate | null> {
    try {
      const progress = await this.calculateCourseProgress(courseId, studentId);
      if (progress < 100) return null;

      let existing = await this.certRepo.findOne({
        where: { student_id: studentId, course_id: courseId },
      });

      const student = await this.userRepo.findOne({
        where: { id: studentId },
        relations: { student_profile: true } as any,
      });
      const course = await this.courseRepo.findOne({ where: { id: courseId } });
      if (!student || !course) return null;

      if (!existing) {
        const rand = Math.floor(10000 + Math.random() * 90000);
        const code = `HC-CERT-${studentId}-${courseId}-${rand}`;
        const certFileUrl = (course as any)?.certificate_template_url || '';
        existing = this.certRepo.create({
          student_id: studentId,
          course_id: courseId,
          mode: course.is_mentoring_track ? 'LIVE' : 'COURSE',
          certificate_type: 'COURSE',
          title: course.title || 'Academic Course Completion',
          certificate_code: code,
          file_url: certFileUrl,
          issued_at: new Date(),
          is_issued: true,
          is_valid: true,
        });
        await this.certRepo.save(existing);
        await this.dispatchCompletionEmail(student, course, existing);
      } else if (!existing.is_issued) {
        existing.is_issued = true;
        existing.issued_at = new Date();
        await this.certRepo.save(existing);
        await this.dispatchCompletionEmail(student, course, existing);
      }
      return existing;
    } catch {
      return null;
    }
  }

  async list(user: User, studentId?: string | number, targetMode?: string) {
    const modeFilter = targetMode ? targetMode.toUpperCase() : undefined;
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
          let existing = await this.certRepo.findOne({
            where: { student_id: user.id, course_id: enr.course_id },
          });
          const cObj = enr.course || (await this.courseRepo.findOne({ where: { id: enr.course_id } }));
          if (!existing) {
            const rand = Math.floor(10000 + Math.random() * 90000);
            const code = `HC-CERT-${user.id}-${enr.course_id}-${rand}`;
            const certFileUrl = (cObj as any)?.certificate_template_url || '';
            existing = this.certRepo.create({
              student_id: user.id,
              course_id: enr.course_id,
              mode: cObj?.is_mentoring_track ? 'LIVE' : 'COURSE',
              certificate_type: 'COURSE',
              title: cObj?.title || 'Academic Course Completion',
              certificate_code: code,
              file_url: certFileUrl,
              issued_at: new Date(),
              is_issued: true,
              is_valid: true,
            });
            await this.certRepo.save(existing);

            // Automatically dispatch Course Completion & Certificate Email to student
            if (cObj) {
              await this.dispatchCompletionEmail(user, cObj, existing);
            }
          } else if (!existing.is_issued) {
            existing.is_issued = true;
            existing.issued_at = new Date();
            await this.certRepo.save(existing);
            if (cObj) {
              await this.dispatchCompletionEmail(user, cObj, existing);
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
                mode: cObj?.is_mentoring_track ? 'LIVE' : 'COURSE',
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
      .leftJoinAndSelect('s.student_profile', 'sp')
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
      if (!c.student_id) continue;

      // Mode isolation check: student_type and certMode
      const studentProfile = c.student?.student_profile;
      const isLiveStudent = studentProfile?.student_type === 'LIVE' || studentProfile?.student_type === 'LIVE_CLASS';

      let certMode = (c.mode || (c.course?.is_mentoring_track ? 'LIVE' : (isLiveStudent ? 'LIVE' : 'COURSE'))).toUpperCase();

      // 1. In COURSE mode: ONLY Course students AND Course certificates (includes Course Completion, Course Project, Course Internship)
      if (modeFilter === 'COURSE') {
        if (isLiveStudent || certMode !== 'COURSE') {
          continue;
        }
      }
      // 2. In LIVE mode: ONLY Live students AND Live certificates (includes Live Class, Live Project, Live Internship)
      if (modeFilter === 'LIVE') {
        if (!isLiveStudent || certMode !== 'LIVE') {
          continue;
        }
      }

      // In Course Mode: If this is a COURSE certificate (self-paced course completion),
      // student MUST have 100% course progress. If prog < 100, student cannot see it!
      const isAutoCourseCert = (c.certificate_type === 'COURSE' || (!c.certificate_type && c.course_id)) && !c.project_id && certMode === 'COURSE';
      if (user.role?.toUpperCase() === 'STUDENT' && isAutoCourseCert && c.course_id) {
        const prog = await this.calculateCourseProgress(c.course_id, c.student_id);
        if (prog < 100) {
          continue; // Hidden until student achieves 100% course progress
        }
      }

      if (c.is_issued && c.is_valid !== false) {
        eligibleCerts.push({ ...c, resolvedMode: certMode, isLiveStudent });
        continue;
      }
      if (c.course_id) {
        const prog = await this.calculateCourseProgress(c.course_id, c.student_id);
        if (prog >= 100) {
          eligibleCerts.push({ ...c, resolvedMode: certMode, isLiveStudent });
        }
      }
    }

    return eligibleCerts.map((c) => {
      const rawTitle = c.title || (c.certificate_type === 'PROJECT' ? 'Industrial Capstone Project' : c.certificate_type === 'INTERNSHIP' ? 'Engineering Internship' : c.course?.title || 'Academic Course Completion');
      const cleanTitle = rawTitle.replace(/^Certificate of (Project|Course|Internship) Completion - /i, '').trim() || rawTitle;

      return {
        id: c.id,
        certificate_code: c.certificate_code,
        certificate_type: c.certificate_type || 'COURSE',
        mode: c.resolvedMode || c.mode || (c.course?.is_mentoring_track ? 'LIVE' : 'COURSE'),
        student_type: c.isLiveStudent ? 'LIVE_CLASS' : 'COURSE',
        title: cleanTitle,
        student: c.student_id,
        student_name: c.student
          ? `${c.student.first_name || ''} ${c.student.last_name || ''}`.trim() || c.student.email
          : 'Student',
        student_email: c.student?.email || '',
        course: c.course_id,
        course_title: cleanTitle,
        issued_at: c.issued_at ? new Date(c.issued_at).toISOString().split('T')[0] : '',
        start_date: c.student?.student_profile?.enrollment_date
          ? new Date(c.student.student_profile.enrollment_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
          : (c.student?.created_at ? new Date(c.student.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''),
        end_date: c.student?.student_profile?.expiration_date
          ? new Date(c.student.student_profile.expiration_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
          : '',
        file_url: c.file_url,
        is_valid: c.is_valid,
        is_issued: c.is_issued,
        progress: 100,
      };
    });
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
      relations: { student: { student_profile: true }, course: true } as any,
    });
    if (!c) {
      return {
        valid: false,
        message: 'No certificate found with this verification ID.',
      };
    }

    const certType = (c.certificate_type || 'COURSE').toUpperCase();
    const profile = (c.student as any)?.student_profile;
    const startDate = profile?.enrollment_date || c.student?.created_at;
    const endDate = profile?.expiration_date;

    const rawTitle = c.title || c.course?.title || (certType === 'PROJECT' ? 'Industrial Capstone Project' : certType === 'INTERNSHIP' ? 'Engineering Internship' : 'Academic Course');
    const cleanTitle = rawTitle.replace(/^Certificate of (Project|Course|Internship) Completion - /i, '').trim() || rawTitle;

    return {
      valid: c.is_valid,
      certificate_code: c.certificate_code,
      certificate_type: certType,
      student_name: c.student
        ? `${c.student.first_name || ''} ${c.student.last_name || ''}`.trim() || c.student.email
        : 'Student',
      course_title: cleanTitle,
      start_date: startDate ? new Date(startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
      end_date: endDate ? new Date(endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
      issue_date: c.issued_at ? new Date(c.issued_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
      file_url: c.file_url,
      institution: 'Hadescore Private Limited',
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
        relations: { student: { student_profile: true }, course: true } as any,
      });
    }
    if (!cert) {
      cert = await this.certRepo.findOne({
        where: { certificate_code: String(certIdOrCode) },
        relations: { student: { student_profile: true }, course: true } as any,
      });
    }

    if (!cert) throw new NotFoundException('Certificate not found');

    const studentName = cert.student
      ? `${cert.student.first_name || ''} ${cert.student.last_name || ''}`.trim() || cert.student.email
      : 'Student';
    const courseTitle = cert.course?.title || 'Academic Course';
    const rawProjectTitle = cert.title || courseTitle;
    const projectTitle = rawProjectTitle.replace(/^Certificate of (Project|Course|Internship) Completion - /i, '').trim() || rawProjectTitle;
    const code = cert.certificate_code || `HC-CERT-${cert.id}`;
    const certType = ((cert.certificate_type as any) || 'COURSE').toUpperCase();

    const profile = (cert.student as any)?.student_profile;
    const startDate = profile?.enrollment_date || cert.student?.created_at;
    const endDate = profile?.expiration_date;

    const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const buffer = await this.pdfService.generateCertificatePdf({
      studentName: studentName.toUpperCase(),
      courseTitle,
      projectTitle,
      internshipRole: cert.title || courseTitle,
      certificateNumber: code,
      startDate: startDate ? String(startDate) : undefined,
      endDate: endDate ? String(endDate) : undefined,
      issueDate: cert.issued_at
        ? new Date(cert.issued_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
        : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
      verificationUrl: `${baseUrl}/verify-certificate/${code}`,
      certificateType: certType as any,
    });

    const cleanStudentName = studentName.trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').toUpperCase() || 'STUDENT';
    const typeSuffix = certType === 'PROJECT' ? '_Project' : certType === 'INTERNSHIP' ? '_Internship' : '';

    return {
      buffer,
      filename: `${cleanStudentName}${typeSuffix}.pdf`,
    };
  }

  async dispatchCompletionEmail(student: User, course: Course, cert: Certificate) {
    try {
      const studentName = `${student.first_name || ''} ${student.last_name || ''}`.trim() || student.email;
      const courseTitle = course?.title || 'Professional Specialization';
      const projectTitle = cert.title || courseTitle;
      const certCode = cert.certificate_code || `HC-CERT-${cert.id}`;
      const certType = (cert.certificate_type || 'COURSE').toUpperCase() as 'PROJECT' | 'INTERNSHIP' | 'COURSE';

      const profile = (student as any).student_profile;
      const startDate = profile?.enrollment_date || student.created_at;
      const endDate = profile?.expiration_date;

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
      const verifyUrl = `${baseUrl}/verify-certificate/${certCode}`;

      // Generate the official PDF Certificate matching the new template
      let pdfBuffer: Buffer | undefined;
      try {
        pdfBuffer = await this.pdfService.generateCertificatePdf({
          studentName: studentName.toUpperCase(),
          courseTitle,
          projectTitle,
          internshipRole: cert.title || courseTitle,
          certificateNumber: certCode,
          startDate: startDate ? String(startDate) : undefined,
          endDate: endDate ? String(endDate) : undefined,
          issueDate,
          verificationUrl: verifyUrl,
          certificateType: certType,
        });

        // Store to Cloudflare R2 if not already uploaded
        if (!cert.file_url && this.storageService.isR2Configured() && pdfBuffer) {
          const cleanStudentName = studentName.trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').toUpperCase() || 'STUDENT';
          const typeSuffix = certType === 'PROJECT' ? '_Project' : certType === 'INTERNSHIP' ? '_Internship' : '';
          const certFilename = `${cleanStudentName}${typeSuffix}.pdf`;
          const cloudUrl = await this.storageService.uploadBuffer(
            `certificates/${certFilename}`,
            pdfBuffer,
            'application/pdf',
          );
          cert.file_url = cloudUrl;
          await this.certRepo.save(cert);
        }
      } catch (err: any) {
        // Continue if buffer generation fails
      }

      if (certType === 'PROJECT') {
        this.emailService.sendProjectCompletionEmail(
          student.email,
          studentName,
          projectTitle,
          certCode,
          verifyUrl,
          pdfBuffer,
        );
      } else if (certType === 'INTERNSHIP') {
        this.emailService.sendInternshipCompletionEmail(
          student.email,
          studentName,
          projectTitle,
          certCode,
          verifyUrl,
          pdfBuffer,
          startDate ? String(startDate) : undefined,
          endDate ? String(endDate) : undefined,
        );
      } else {
        this.emailService.sendCourseCompletionEmail(
          student.email,
          studentName,
          courseTitle,
          certCode,
          verifyUrl,
          pdfBuffer,
          startDate ? String(startDate) : undefined,
          endDate ? String(endDate) : undefined,
        );
      }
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
    if (cert.certificate_code) {
      await this.storageService.deleteMedia(`certificates/${cert.certificate_code}.pdf`);
      await this.storageService.deleteMedia(`certificates/issued/${cert.certificate_code}.pdf`);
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
