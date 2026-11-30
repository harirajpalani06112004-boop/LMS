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
import {
  Project,
  ProjectAssignment,
  ProjectSubmission,
  Certificate,
  User,
  Course,
  AuditLog,
} from '../entities';
import { PdfService } from '../common/pdf.service';
import { EmailService } from '../common/email.service';
import { StorageService } from '../common/storage.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class ProjectsService implements OnModuleInit {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    @InjectRepository(Project)
    private projectRepo: Repository<Project>,
    @InjectRepository(ProjectAssignment)
    private assignmentRepo: Repository<ProjectAssignment>,
    @InjectRepository(ProjectSubmission)
    private submissionRepo: Repository<ProjectSubmission>,
    @InjectRepository(Certificate)
    private certRepo: Repository<Certificate>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Course)
    private courseRepo: Repository<Course>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
    private pdfService: PdfService,
    private emailService: EmailService,
    private storageService: StorageService,
    private notificationsService: NotificationsService,
  ) {}

  async onModuleInit() {
    try {
      await this.projectRepo.query(`
        CREATE TABLE IF NOT EXISTS projects (
          id INT AUTO_INCREMENT PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          requirements TEXT NULL,
          resources_url TEXT NULL,
          mode VARCHAR(20) NOT NULL DEFAULT 'COURSE',
          course_id INT NULL,
          created_by_id INT NULL,
          due_date DATETIME NULL,
          max_score INT NOT NULL DEFAULT 100,
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);

      await this.assignmentRepo.query(`
        CREATE TABLE IF NOT EXISTS project_assignments (
          id INT AUTO_INCREMENT PRIMARY KEY,
          project_id INT NOT NULL,
          user_id INT NOT NULL,
          assigned_by_id INT NULL,
          assigned_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          INDEX idx_proj_user (project_id, user_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);

      await this.submissionRepo.query(`
        CREATE TABLE IF NOT EXISTS project_submissions (
          id INT AUTO_INCREMENT PRIMARY KEY,
          project_id INT NOT NULL,
          student_id INT NOT NULL,
          github_url TEXT NULL,
          live_demo_url TEXT NULL,
          file_url TEXT NULL,
          notes TEXT NULL,
          status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
          score DECIMAL(5,2) NULL,
          feedback TEXT NULL,
          evaluated_by_id INT NULL,
          evaluated_at DATETIME NULL,
          project_cert_status VARCHAR(30) NOT NULL DEFAULT 'NOT_REQUESTED',
          project_cert_code VARCHAR(100) NULL,
          project_cert_approved_at DATETIME NULL,
          internship_cert_status VARCHAR(30) NOT NULL DEFAULT 'NOT_REQUESTED',
          internship_cert_code VARCHAR(100) NULL,
          internship_cert_approved_at DATETIME NULL,
          course_cert_status VARCHAR(30) NOT NULL DEFAULT 'NOT_REQUESTED',
          course_cert_code VARCHAR(100) NULL,
          course_cert_approved_at DATETIME NULL,
          submitted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
          updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
          INDEX idx_sub_proj_student (project_id, student_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
      `);

      // Ensure certificates table supports project and internship certificates
      try {
        await this.certRepo.query('ALTER TABLE certificates MODIFY course_id INT NULL');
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
      try {
        await this.projectRepo.query('ALTER TABLE projects ADD COLUMN document_url TEXT NULL');
      } catch {}
      try {
        await this.projectRepo.query('ALTER TABLE projects ADD COLUMN document_name VARCHAR(255) NULL');
      } catch {}

      this.logger.log('Projects and Internship tables initialized successfully');
    } catch (err: any) {
      this.logger.warn(`Projects schema migration notice: ${err.message}`);
    }
  }

  // ── 1. List Projects ──
  async listProjects(user: User, mode?: string) {
    const qb = this.projectRepo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.course', 'c')
      .leftJoinAndSelect('p.created_by', 'cb')
      .orderBy('p.id', 'DESC');

    const effectiveMode = (mode || '').toUpperCase();
    if (effectiveMode === 'COURSE' || effectiveMode === 'LIVE') {
      qb.andWhere('p.mode = :mode', { mode: effectiveMode });
    }

    const projects = await qb.getMany();

    // Attach assignment and submission stats
    const projectIds = projects.map((p) => p.id);
    if (projectIds.length === 0) return [];

    const assignments = await this.assignmentRepo.find({
      where: { project_id: In(projectIds) },
    });

    const submissions = await this.submissionRepo.find({
      where: { project_id: In(projectIds) },
    });

    return projects.map((p) => {
      const pAssignments = assignments.filter((a) => a.project_id === p.id);
      const pSubmissions = submissions.filter((s) => s.project_id === p.id);
      return {
        ...p,
        assigned_student_ids: pAssignments.map((a) => a.student_id),
        total_assigned: pAssignments.length,
        total_submitted: pSubmissions.length,
        total_approved: pSubmissions.filter((s) => s.status === 'APPROVED').length,
        total_pending: pSubmissions.filter((s) => s.status === 'PENDING').length,
      };
    });
  }

  // ── 2. Get Single Project ──
  async getProject(id: number) {
    const project = await this.projectRepo.findOne({
      where: { id },
      relations: { course: true, created_by: true } as any,
    });
    if (!project) throw new NotFoundException('Project not found');

    const assignments = await this.assignmentRepo.find({
      where: { project_id: id },
      relations: { student: true } as any,
    });

    return {
      ...project,
      assignments,
      total_assigned: assignments.length,
    };
  }

  // ── 3. Create Project ──
  async createProject(dto: any, user: User) {
    const mode = (dto.mode || 'COURSE').toUpperCase();
    const userRole = (user.role || '').toUpperCase();

    // Enforcement: In Course Mode, ONLY Admin can create projects
    if (mode === 'COURSE' && userRole === 'STAFF') {
      throw new ForbiddenException('Staff cannot create Course Mode projects. Only Admin can manage Course projects.');
    }

    const project = this.projectRepo.create({
      title: dto.title,
      description: dto.description,
      requirements: dto.requirements || '',
      resources_url: dto.resources_url || '',
      document_url: dto.document_url || null,
      document_name: dto.document_name || null,
      mode: mode as 'COURSE' | 'LIVE',
      course_id: dto.course_id ? Number(dto.course_id) : undefined,
      created_by_id: user.id,
      due_date: dto.due_date ? new Date(dto.due_date) : undefined,
      max_score: dto.max_score ? Number(dto.max_score) : 100,
      is_active: dto.is_active !== undefined ? Boolean(dto.is_active) : true,
    });

    const saved = await this.projectRepo.save(project);

    // Auto-assign to students if student_ids provided
    const studentIds: number[] = Array.isArray(dto.student_ids) ? dto.student_ids.map(Number).filter(Boolean) : [];
    if (studentIds.length > 0) {
      await this.assignProject(saved.id, studentIds, user);
    }

    try {
      const creatorName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;
      await this.auditLogRepo.save({
        user_id: user.id,
        action: `Created Project: ${creatorName} created ${mode} project "${saved.title}"`,
        target_model: 'Project',
        target_id: String(saved.id),
      });
    } catch {}

    return saved;
  }

  // ── 4. Update Project ──
  async updateProject(id: number, dto: any, user: User) {
    const project = await this.projectRepo.findOne({ where: { id } });
    if (!project) throw new NotFoundException('Project not found');

    const userRole = (user.role || '').toUpperCase();
    if (project.mode === 'COURSE' && userRole === 'STAFF') {
      throw new ForbiddenException('Staff cannot edit Course Mode projects.');
    }

    if (dto.title !== undefined) project.title = dto.title;
    if (dto.description !== undefined) project.description = dto.description;
    const projectMediaToDelete: string[] = [];
    if (dto.requirements !== undefined) project.requirements = dto.requirements;
    if (dto.resources_url !== undefined) {
      if (project.resources_url && project.resources_url !== dto.resources_url) {
        projectMediaToDelete.push(project.resources_url);
      }
      project.resources_url = dto.resources_url;
    }
    if (dto.document_url !== undefined) {
      if (project.document_url && project.document_url !== dto.document_url) {
        projectMediaToDelete.push(project.document_url);
      }
      project.document_url = dto.document_url;
    }
    if (projectMediaToDelete.length > 0) {
      await this.storageService.deleteMultipleMedia(projectMediaToDelete).catch(() => {});
    }
    if (dto.document_name !== undefined) project.document_name = dto.document_name;
    if (dto.due_date !== undefined) project.due_date = dto.due_date ? new Date(dto.due_date) : undefined;
    if (dto.max_score !== undefined) project.max_score = Number(dto.max_score);
    if (dto.is_active !== undefined) project.is_active = Boolean(dto.is_active);
    if (dto.course_id !== undefined) project.course_id = dto.course_id ? Number(dto.course_id) : undefined;

    const saved = await this.projectRepo.save(project);

    if (Array.isArray(dto.student_ids)) {
      await this.assignProject(saved.id, dto.student_ids.map(Number).filter(Boolean), user);
    }

    return saved;
  }

  // ── 5. Delete Project ──
  async deleteProject(id: number, user: User) {
    const project = await this.projectRepo.findOne({ where: { id } });
    if (!project) throw new NotFoundException('Project not found');

    const userRole = (user.role || '').toUpperCase();
    if (project.mode === 'COURSE' && userRole === 'STAFF') {
      throw new ForbiddenException('Staff cannot delete Course Mode projects.');
    }

    // Purge project files and student submissions from Cloudflare
    const mediaToDelete: (string | undefined | null)[] = [
      project.document_url,
      project.resources_url,
    ];
    try {
      const subs = await this.submissionRepo.find({ where: { project_id: id } });
      subs.forEach((s) => s.file_url && mediaToDelete.push(s.file_url));
    } catch {}

    if (mediaToDelete.length > 0) {
      await this.storageService.deleteMultipleMedia(mediaToDelete).catch(() => {});
    }

    await this.assignmentRepo.delete({ project_id: id });
    await this.submissionRepo.delete({ project_id: id });
    await this.projectRepo.remove(project);

    return { message: 'Project removed successfully' };
  }

  // ── 6. Assign Project to Student(s) ──
  async assignProject(projectId: number, studentIds: number[], user: User) {
    const project = await this.projectRepo.findOne({ where: { id: projectId } });
    if (!project) throw new NotFoundException('Project not found');

    const cleanIds = Array.from(new Set(studentIds)).filter(Boolean);

    // Fetch current assignments for this project
    const currentAssignments = await this.assignmentRepo.find({
      where: { project_id: projectId },
    });
    const currentStudentIds = currentAssignments.map((a) => a.student_id);

    // Remove any assignments no longer in cleanIds
    const toRemove = currentAssignments.filter((a) => !cleanIds.includes(a.student_id));
    if (toRemove.length > 0) {
      await this.assignmentRepo.remove(toRemove);
    }

    // Add newly selected student assignments
    for (const stuId of cleanIds) {
      if (!currentStudentIds.includes(stuId)) {
        await this.assignmentRepo.save(
          this.assignmentRepo.create({
            project_id: projectId,
            student_id: stuId,
            assigned_by_id: user.id,
          }),
        );

        // Notify Student
        await this.notificationsService.createNotification(
          stuId,
          `New Project Assigned: ${project.title}`,
          `You have been assigned to project "${project.title}". Review specifications and begin development in Projects tab.`,
          'project',
        );
      }
    }

    return { assigned: cleanIds.length };
  }

  // ── 7. Student: My Assigned Projects ──
  async getStudentProjects(user: User) {
    const u = await this.userRepo.findOne({
      where: { id: user.id },
      relations: { student_profile: true } as any,
    });
    const isLive =
      u?.student_profile?.student_type === 'LIVE' ||
      u?.student_profile?.student_type === 'LIVE_CLASS';
    const targetMode = isLive ? 'LIVE' : 'COURSE';

    const assignments = await this.assignmentRepo.find({
      where: { student_id: user.id },
      relations: {
        project: {
          course: true,
          created_by: true,
        },
      } as any,
      order: { assigned_at: 'DESC' },
    });

    const filteredAssignments = assignments.filter((a) => {
      const pMode = (a.project?.mode || 'COURSE').toUpperCase();
      return pMode === targetMode;
    });

    const projectIds = filteredAssignments.map((a) => a.project_id);
    if (projectIds.length === 0) return [];

    const submissions = await this.submissionRepo.find({
      where: { student_id: user.id, project_id: In(projectIds) },
    });

    return filteredAssignments.map((a) => {
      const sub = submissions.find((s) => s.project_id === a.project_id);
      return {
        assignment_id: a.id,
        assigned_at: a.assigned_at,
        project: a.project,
        submission: sub || null,
        is_submitted: Boolean(sub),
        status: sub ? sub.status : 'NOT_SUBMITTED',
      };
    });
  }

  // ── 8. Student: Submit Project ──
  async submitProject(projectId: number, dto: any, user: User) {
    const project = await this.projectRepo.findOne({
      where: { id: projectId },
      relations: { course: true } as any,
    });
    if (!project) throw new NotFoundException('Project not found');

    // Check if student is assigned
    const isAssigned = await this.assignmentRepo.findOne({
      where: { project_id: projectId, student_id: user.id },
    });
    if (!isAssigned) {
      // Auto-assign if student submits
      await this.assignmentRepo.save(
        this.assignmentRepo.create({
          project_id: projectId,
          student_id: user.id,
        }),
      );
    }

    let sub = await this.submissionRepo.findOne({
      where: { project_id: projectId, student_id: user.id },
    });

    if (!sub) {
      sub = this.submissionRepo.create({
        project_id: projectId,
        student_id: user.id,
      });
    }

    sub.github_url = dto.github_url || sub.github_url;
    sub.live_demo_url = dto.live_demo_url || sub.live_demo_url;
    if (dto.file_url && sub.file_url && dto.file_url !== sub.file_url) {
      await this.storageService.deleteMedia(sub.file_url).catch(() => {});
    }
    sub.file_url = dto.file_url || sub.file_url;
    sub.notes = dto.notes || sub.notes;
    sub.status = 'PENDING';
    sub.submitted_at = new Date();

    const saved = await this.submissionRepo.save(sub);

    const studentName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;

    try {
      if (project.mode === 'LIVE') {
        // Find assigned mentor for this live student
        const userProfile = await this.userRepo.findOne({
          where: { id: user.id },
          relations: { student_profile: true } as any,
        });
        const mentorId = userProfile?.student_profile?.mentor_id || project.created_by_id;

        if (mentorId) {
          await this.notificationsService.createNotification(
            mentorId,
            'Live Project Deliverable Submitted',
            `Student ${studentName} (${user.email}) submitted coursework for live project "${project.title}". Pending your evaluation.`,
            'project',
          );
        } else {
          await this.notificationsService.notifyAdminsAndStaff(
            'Live Project Deliverable Submitted',
            `Student ${studentName} submitted live project "${project.title}".`,
            'project',
          );
        }
      } else {
        // Course Mode: Notify Admin
        await this.notificationsService.notifyAdmins(
          'Course Project Deliverable Submitted',
          `Student ${studentName} (${user.email}) submitted project "${project.title}". Pending Admin review.`,
          'project',
        );
      }

      // Confirmation to student
      await this.notificationsService.createNotification(
        user.id,
        `Project Submitted: ${project.title}`,
        `Your project deliverable has been logged and is awaiting evaluation.`,
        'project',
      );
    } catch {}

    return saved;
  }

  // ── 9. List Submissions ──
  async listSubmissions(user: User, mode?: string, projectId?: number) {
    const qb = this.submissionRepo
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.project', 'p')
      .leftJoinAndSelect('s.student', 'stu')
      .leftJoinAndSelect('s.evaluated_by', 'eb')
      .orderBy('s.submitted_at', 'DESC');

    const effectiveMode = (mode || '').toUpperCase();
    if (effectiveMode === 'COURSE') {
      qb.andWhere('p.mode = :mode', { mode: 'COURSE' });
      qb.andWhere(
        "EXISTS (SELECT 1 FROM student_profiles sp WHERE sp.user_id = s.student_id AND (sp.student_type = 'COURSE' OR sp.student_type IS NULL))",
      );
    } else if (effectiveMode === 'LIVE') {
      qb.andWhere('p.mode = :mode', { mode: 'LIVE' });
      qb.andWhere(
        "EXISTS (SELECT 1 FROM student_profiles sp WHERE sp.user_id = s.student_id AND sp.student_type IN ('LIVE', 'LIVE_CLASS'))",
      );
    }

    if (projectId) {
      qb.andWhere('s.project_id = :projectId', { projectId });
    }

    const userRole = (user.role || '').toUpperCase();
    if (userRole === 'STAFF') {
      // In Live Mode: staff sees submissions for projects they created or their mentees
      qb.andWhere(
        '(p.created_by_id = :staffId OR EXISTS (SELECT 1 FROM student_profiles sp WHERE sp.user_id = s.student_id AND sp.mentor_id = :staffId))',
        { staffId: user.id },
      );
    }

    return qb.getMany();
  }

  // ── 10. Evaluate Submission ──
  async evaluateSubmission(
    id: number,
    dto: { score?: number; feedback?: string; status?: 'APPROVED' | 'UNDER_REVIEW' | 'REJECTED' },
    user: User,
  ) {
    const sub = await this.submissionRepo.findOne({
      where: { id },
      relations: { project: true, student: true } as any,
    });
    if (!sub) throw new NotFoundException('Project submission not found');

    const userRole = (user.role || '').toUpperCase();

    // Role check: Staff cannot evaluate Course Mode submissions
    if (sub.project?.mode === 'COURSE' && userRole === 'STAFF') {
      throw new ForbiddenException('Staff cannot evaluate Course Mode project submissions. Only Admin can evaluate.');
    }

    if (dto.score !== undefined) sub.score = Number(dto.score);
    if (dto.feedback !== undefined) sub.feedback = dto.feedback;
    if (dto.status !== undefined) sub.status = dto.status;
    sub.evaluated_by_id = user.id;
    sub.evaluated_at = new Date();

    const saved = await this.submissionRepo.save(sub);

    // Notify student of evaluation
    try {
      const graderLabel = userRole === 'STAFF' ? 'Mentor / Staff' : 'Admin';
      const graderName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;
      await this.notificationsService.createNotification(
        sub.student_id,
        `Project Evaluation: ${sub.project.title}`,
        `Your project has been evaluated by ${graderLabel} (${graderName}). Score: ${sub.score || '—'}. Status: ${sub.status}. Feedback: ${sub.feedback || 'Reviewed.'}`,
        'project',
      );
    } catch {}

    return saved;
  }

  // ── 11. Live Mode Staff Action: Request Certificate from Admin ──
  async requestCertificate(
    submissionId: number,
    dto: { certType: 'PROJECT' | 'INTERNSHIP' | 'COURSE' },
    user: User,
  ) {
    const sub = await this.submissionRepo.findOne({
      where: { id: submissionId },
      relations: { project: true, student: true } as any,
    });
    if (!sub) throw new NotFoundException('Submission not found');

    const certType = (dto.certType || '').toUpperCase() as 'PROJECT' | 'INTERNSHIP' | 'COURSE';
    if (!['PROJECT', 'INTERNSHIP', 'COURSE'].includes(certType)) {
      throw new BadRequestException('Invalid certificate type. Must be PROJECT, INTERNSHIP, or COURSE.');
    }

    if (certType === 'PROJECT') sub.project_cert_status = 'REQUESTED';
    if (certType === 'INTERNSHIP') sub.internship_cert_status = 'REQUESTED';
    if (certType === 'COURSE') sub.course_cert_status = 'REQUESTED';

    await this.submissionRepo.save(sub);

    const staffName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email;
    const studentName = `${sub.student?.first_name || ''} ${sub.student?.last_name || ''}`.trim() || sub.student?.email;

    // Notify Admin of certificate approval request
    await this.notificationsService.notifyAdmins(
      `Certificate Request: ${certType}`,
      `Staff ${staffName} requested ${certType} Certificate approval for student ${studentName} on project "${sub.project?.title}".`,
      'certificate',
    );

    return {
      message: `${certType} certificate requested successfully. Waiting for Admin approval.`,
      submission: sub,
    };
  }

  // ── 12. Admin Action: Approve Specific Certificate & Dispatch Email ──
  async approveCertificate(
    submissionId: number,
    dto: { certType: 'PROJECT' | 'INTERNSHIP' | 'COURSE' },
    user: User,
  ) {
    const userRole = (user.role || '').toUpperCase();
    if (!['SUPER_ADMIN', 'ADMIN', 'ROOT'].includes(userRole)) {
      throw new ForbiddenException('Only Administrators can approve and issue official certificates.');
    }

    const sub = await this.submissionRepo.findOne({
      where: { id: submissionId },
      relations: { project: { course: true }, student: { student_profile: true } } as any,
    });
    if (!sub) throw new NotFoundException('Submission not found');

    const certType = (dto.certType || '').toUpperCase() as 'PROJECT' | 'INTERNSHIP' | 'COURSE';
    if (!['PROJECT', 'INTERNSHIP', 'COURSE'].includes(certType)) {
      throw new BadRequestException('Invalid certificate type.');
    }

    const student = sub.student;
    const studentName = `${student?.first_name || ''} ${student?.last_name || ''}`.trim() || student?.email;
    const projectTitle = sub.project?.title || 'Industrial Capstone Project';
    const courseTitle = sub.project?.course?.title || projectTitle;

    const profile = (student as any)?.student_profile;
    const startDate = profile?.enrollment_date || student?.created_at;
    const endDate = profile?.expiration_date;

    // Generate unique Certificate Code
    const prefix = certType === 'PROJECT' ? 'HC-PRJ' : certType === 'INTERNSHIP' ? 'HC-INT' : 'HC-CRS';
    const uniqueHash = Math.random().toString(36).substring(2, 7).toUpperCase();
    const certCode = `${prefix}-${Date.now().toString().slice(-6)}-${uniqueHash}`;

    const baseUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const verifyUrl = `${baseUrl}/verify-certificate/${certCode}`;

    // Generate PDF Certificate Buffer
    const pdfBuffer = await this.pdfService.generateCertificatePdf({
      studentName: studentName.toUpperCase(),
      courseTitle,
      projectTitle,
      internshipRole: projectTitle,
      certificateNumber: certCode,
      startDate: startDate ? String(startDate) : undefined,
      endDate: endDate ? String(endDate) : undefined,
      issueDate: new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
      verificationUrl: verifyUrl,
      certificateType: certType,
    });

    // Generate clean student name filename without cert ID (e.g. HARIRAJ_P.pdf / HARIRAJ_P_Project.pdf)
    const cleanStudentName = studentName.trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_').toUpperCase() || 'STUDENT';
    const typeSuffix = certType === 'PROJECT' ? '_Project' : certType === 'INTERNSHIP' ? '_Internship' : '';
    const certFilename = `${cleanStudentName}${typeSuffix}.pdf`;

    // Upload to Storage (Cloudflare R2 or local)
    let fileUrl = '';
    try {
      fileUrl = await this.storageService.uploadBuffer(
        `certificates/${certFilename}`,
        pdfBuffer,
        'application/pdf',
      );
    } catch {
      fileUrl = `/media/certificates/${certFilename}`;
    }

    // Save Certificate Record
    const certRecord = this.certRepo.create({
      student_id: student.id,
      course_id: sub.project?.course_id || undefined,
      certificate_type: certType,
      project_id: sub.project_id,
      mode: sub.project?.mode || 'COURSE',
      title: certType === 'PROJECT'
        ? projectTitle
        : certType === 'INTERNSHIP'
        ? projectTitle
        : courseTitle,
      certificate_code: certCode,
      file_url: fileUrl,
      issued_at: new Date(),
      is_issued: true,
      issued_by_id: user.id,
      is_valid: true,
    });
    await this.certRepo.save(certRecord);

    // Update Submission Record with individual certificate approval
    const now = new Date();
    if (certType === 'PROJECT') {
      sub.project_cert_status = 'APPROVED';
      sub.project_cert_code = certCode;
      sub.project_cert_approved_at = now;
    } else if (certType === 'INTERNSHIP') {
      sub.internship_cert_status = 'APPROVED';
      sub.internship_cert_code = certCode;
      sub.internship_cert_approved_at = now;
    } else if (certType === 'COURSE') {
      sub.course_cert_status = 'APPROVED';
      sub.course_cert_code = certCode;
      sub.course_cert_approved_at = now;
    }
    await this.submissionRepo.save(sub);

    // Dispatch Dedicated Email to Student with PDF Certificate Attached
    try {
      if (student.email) {
        if (certType === 'PROJECT') {
          this.emailService.sendProjectCompletionEmail(student.email, studentName, projectTitle, certCode, verifyUrl, pdfBuffer);
        } else if (certType === 'INTERNSHIP') {
          this.emailService.sendInternshipCompletionEmail(student.email, studentName, projectTitle, certCode, verifyUrl, pdfBuffer, startDate ? String(startDate) : undefined, endDate ? String(endDate) : undefined);
        } else if (certType === 'COURSE') {
          this.emailService.sendCourseCompletionEmail(student.email, studentName, courseTitle, certCode, verifyUrl, pdfBuffer, startDate ? String(startDate) : undefined, endDate ? String(endDate) : undefined);
        }
      }
    } catch (err: any) {
      this.logger.error(`Failed to dispatch certificate email: ${err.message}`);
    }

    // In-App Notification to Student
    await this.notificationsService.createNotification(
      student.id,
      `Official ${certType} Certificate Approved & Issued!`,
      `Your ${certType} Certificate (${certCode}) has been officially issued by Admin. View and download your credential in the Projects tab.`,
      'certificate',
    );

    return {
      success: true,
      certType,
      certificate_code: certCode,
      verification_url: verifyUrl,
      file_url: fileUrl,
      message: `${certType} Certificate approved and dispatched to ${studentName}.`,
    };
  }
}
