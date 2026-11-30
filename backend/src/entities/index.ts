import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToOne,
  OneToMany,
  JoinColumn,
  Unique,
} from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true, length: 150 })
  username!: string;

  @Column({ unique: true, length: 254 })
  email!: string;

  @Column({ length: 255 })
  password!: string;

  @Column({ length: 150, default: '' })
  first_name!: string;

  @Column({ length: 150, default: '' })
  last_name!: string;

  @Column({ length: 30, default: 'student' })
  role!: string;

  @Column({ length: 20, nullable: true })
  phone_number?: string;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ default: false })
  is_staff!: boolean;

  @Column({ default: false })
  is_superuser!: boolean;

  @Column({ length: 255, nullable: true })
  session_token?: string;

  @Column({ length: 45, nullable: true })
  last_login_ip?: string;

  @Column({ length: 255, nullable: true })
  last_login_device?: string;

  @Column({ length: 255, nullable: true })
  last_login_location?: string;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @OneToOne('StudentProfile', (profile: any) => profile.user)
  student_profile?: any;

  @OneToOne('StaffProfile', (profile: any) => profile.user)
  staff_profile?: any;
}

@Entity('staff_profiles')
export class StaffProfile {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  user_id!: number;

  @OneToOne(() => User, (user) => user.staff_profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ type: 'text', nullable: true })
  bio?: string;

  @Column({ length: 100, nullable: true })
  department?: string;

  @Column({ nullable: true })
  category_id?: number | null;

  @Column({ default: false })
  is_mentor!: boolean;

  @Column({ type: 'json', nullable: true })
  assigned_categories?: any;

  @Column({ default: 50 })
  mentor_capacity!: number;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ nullable: true })
  created_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by?: User;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('student_profiles')
export class StudentProfile {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  user_id!: number;

  @OneToOne(() => User, (user) => user.student_profile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ unique: true, length: 50, nullable: true })
  registration_number?: string;

  @Column({ length: 50, default: 'COURSE' })
  student_type!: string;

  @Column({ type: 'json', nullable: true })
  enrolled_categories?: any;

  @Column({ type: 'date', nullable: true })
  enrollment_date?: string;

  @Column({ type: 'date', nullable: true })
  expiration_date?: string;

  @Column({ length: 20, default: 'active' })
  status!: string;

  @Column({ default: false })
  is_flagged!: boolean;

  @Column({ type: 'text', nullable: true })
  flag_reason?: string;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  attendance_rate!: number;

  @Column({ default: 0 })
  current_streak!: number;

  @Column({ default: 0 })
  highest_streak!: number;

  @Column({ type: 'date', nullable: true })
  last_attendance_date?: string;

  @Column({ default: 0 })
  total_watch_time!: number;

  @Column({ default: 0 })
  completed_lessons_count!: number;

  @Column({ default: false })
  is_enrolled_in_all!: boolean;

  @Column({ nullable: true })
  mentor_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'mentor_id' })
  mentor?: User;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('platform_settings')
export class PlatformSetting {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true, length: 100 })
  key!: string;

  @Column({ type: 'longtext', nullable: true })
  value?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ nullable: true })
  created_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by?: User;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('categories')
@Unique('uq_category_name_type', ['name', 'category_type'])
@Unique('uq_category_slug_type', ['slug', 'category_type'])
export class Category {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 100 })
  name!: string;

  @Column({ length: 120 })
  slug!: string;

  @Column({ length: 10, default: 'COURSE' })
  category_type!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ default: 0 })
  display_order!: number;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('courses')
export class Course {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 255 })
  title!: string;

  @Column({ unique: true, length: 220 })
  slug!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ nullable: true })
  category_id!: number;

  @ManyToOne(() => Category, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'category_id' })
  category?: Category;

  @Column({ type: 'text', nullable: true })
  thumbnail_url?: string;

  @Column({ type: 'text', nullable: true })
  thumbnail?: string;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ default: true })
  is_published!: boolean;

  @Column({ length: 15, default: 'PUBLISHED' })
  status!: string;

  @Column({ default: false })
  is_mentoring_track!: boolean;

  @Column({ length: 150, default: 'Hadescore Mentor' })
  instructor_name?: string;

  @Column({ length: 150, default: 'Instructor / Coordinator' })
  instructor_role?: string;

  @Column({ type: 'text', nullable: true })
  banner?: string;

  @Column({ type: 'text', nullable: true })
  requirements?: string;

  @Column({ type: 'text', nullable: true })
  outcomes?: string;

  @Column({ type: 'text', nullable: true })
  learning_path?: string;

  @Column({ nullable: true })
  mentor_id?: number;

  @Column({ nullable: true })
  created_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by?: User;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @OneToMany(() => Module, (m) => m.course)
  modules?: Module[];
}

@Entity('student_courses')
export class StudentCourse {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ nullable: false })
  student_profile_id!: number;

  @Column({ nullable: true })
  student_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student?: User;

  @Column()
  course_id!: number;

  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course!: Course;

  @CreateDateColumn()
  enrolled_at!: Date;
}

@Entity('modules')
export class Module {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  course_id!: number;

  @ManyToOne(() => Course, (c) => c.modules, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course!: Course;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ default: 0 })
  order!: number;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ nullable: true })
  created_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by?: User;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @OneToMany(() => Lesson, (l) => l.module)
  lessons?: Lesson[];
}

@Entity('lessons')
export class Lesson {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  module_id!: number;

  @ManyToOne(() => Module, (m) => m.lessons, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'module_id' })
  module!: Module;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'longtext', nullable: true })
  content?: string;

  @Column({ type: 'text', nullable: true })
  video_url?: string;

  @Column({ default: 0 })
  duration!: number;

  @Column({ default: 0 })
  order!: number;

  @Column({ default: false })
  is_preview!: boolean;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ type: 'longtext', nullable: true })
  thumbnail?: string;

  @Column({ type: 'longtext', nullable: true })
  pdf_ppt_url?: string;

  @Column({ type: 'longtext', nullable: true })
  zip_source_url?: string;

  @Column({ type: 'json', nullable: true })
  external_links?: any;

  @Column({ type: 'longtext', nullable: true })
  additional_notes?: string;

  @Column({ type: 'json', nullable: true })
  faqs?: any;

  @Column({ default: 10 })
  estimated_duration!: number;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('lesson_progress')
export class LessonProgress {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @Column()
  lesson_id!: number;

  @ManyToOne(() => Lesson, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lesson_id' })
  lesson!: Lesson;

  @Column({ default: false })
  completed!: boolean;

  @Column({ default: 0 })
  watch_time!: number;

  @UpdateDateColumn()
  last_watched_at!: Date;
}

@Entity('lesson_bookmarks')
export class LessonBookmark {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @Column()
  lesson_id!: number;

  @ManyToOne(() => Lesson, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lesson_id' })
  lesson!: Lesson;

  @CreateDateColumn()
  created_at!: Date;
}

@Entity('lesson_notes')
export class LessonNote {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @Column()
  lesson_id!: number;

  @ManyToOne(() => Lesson, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lesson_id' })
  lesson!: Lesson;

  @Column({ type: 'text' })
  content!: string;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('videos')
export class Video {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text' })
  file_url!: string;

  @Column({ default: 0 })
  duration!: number;

  @Column({ type: 'bigint', default: 0 })
  size!: number;

  @Column({ nullable: true })
  uploader_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'uploader_id' })
  uploader?: User;

  @CreateDateColumn()
  created_at!: Date;
}

@Entity('quizzes')
export class Quiz {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ nullable: true })
  course_id?: number;

  @ManyToOne(() => Course, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @Column({ nullable: true })
  module_id?: number;

  @ManyToOne(() => Module, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'module_id' })
  module?: Module;

  @Column({ default: 70 })
  passing_score!: number;

  @Column({ default: 30 })
  time_limit_minutes!: number;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ nullable: true })
  created_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by?: User;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @OneToMany(() => Question, (q) => q.quiz)
  questions?: Question[];
}

@Entity('questions')
export class Question {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  quiz_id!: number;

  @ManyToOne(() => Quiz, (q) => q.questions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id' })
  quiz!: Quiz;

  @Column({ type: 'text' })
  question_text!: string;

  @Column({ length: 50, default: 'multiple_choice' })
  question_type!: string;

  @Column({ type: 'json' })
  options!: any;

  @Column({ type: 'text' })
  correct_answer!: string;

  @Column({ type: 'text', nullable: true })
  explanation?: string;

  @Column({ default: 1 })
  points!: number;

  @Column({ default: 0 })
  order!: number;
}

@Entity('quiz_attempts')
export class QuizAttempt {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @Column()
  quiz_id!: number;

  @ManyToOne(() => Quiz, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id' })
  quiz!: Quiz;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  score!: number;

  @Column({ default: false })
  passed!: boolean;

  @Column({ type: 'json', nullable: true })
  answers?: any;

  @CreateDateColumn()
  started_at!: Date;

  @Column({ type: 'datetime', nullable: true })
  completed_at?: Date;
}

@Entity('assignments')
export class Assignment {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ nullable: true })
  course_id?: number;

  @ManyToOne(() => Course, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @Column({ nullable: true })
  module_id?: number;

  @ManyToOne(() => Module, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'module_id' })
  module?: Module;

  @Column({ type: 'datetime', nullable: true })
  due_date?: Date;

  @Column({ default: 100 })
  max_score!: number;

  @Column({ type: 'text', nullable: true })
  file_attachment?: string;

  @Column({ default: true })
  is_active!: boolean;

  @Column({ nullable: true })
  created_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by?: User;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('assignment_students')
export class AssignmentStudent {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  assignment_id!: number;

  @ManyToOne(() => Assignment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assignment_id' })
  assignment!: Assignment;

  @Column({ name: 'user_id' })
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  student!: User;
}

@Entity('assignment_submissions')
export class AssignmentSubmission {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  assignment_id!: number;

  @ManyToOne(() => Assignment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'assignment_id' })
  assignment!: Assignment;

  @Column()
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @Column({ type: 'text', nullable: true })
  file_submission?: string;

  @Column({ type: 'text', nullable: true })
  content?: string;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  score?: number;

  @Column({ type: 'text', nullable: true })
  feedback?: string;

  @Column({ nullable: true })
  graded_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'graded_by_id' })
  graded_by?: User;

  @Column({ type: 'datetime', nullable: true })
  graded_at?: Date;

  @CreateDateColumn()
  submitted_at!: Date;
}

@Entity('live_classes')
export class LiveClass {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ nullable: true })
  course_id?: number;

  @ManyToOne(() => Course, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @Column({ nullable: true })
  category_id?: number;

  @ManyToOne(() => Category, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'category_id' })
  category?: Category;

  @Column({ nullable: true })
  instructor_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'instructor_id' })
  instructor?: User;

  @Column({ type: 'datetime', name: 'scheduled_time' })
  scheduled_at!: Date;

  @Column({ default: 60 })
  duration_minutes!: number;

  @Column({ type: 'text', nullable: true, name: 'meeting_url' })
  meeting_link?: string;

  @Column({ type: 'text', nullable: true })
  recording_url?: string;

  @Column({ default: false })
  is_completed!: boolean;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('live_class_students')
export class LiveClassStudent {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  live_class_id!: number;

  @ManyToOne(() => LiveClass, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'live_class_id' })
  live_class!: LiveClass;

  @Column({ name: 'user_id' })
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  student!: User;
}

@Entity('live_class_viewed_students')
export class LiveClassViewedStudent {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  live_class_id!: number;

  @ManyToOne(() => LiveClass, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'live_class_id' })
  live_class!: LiveClass;

  @Column({ name: 'user_id' })
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  student!: User;

  @CreateDateColumn()
  viewed_at!: Date;
}

@Entity('certificates')
export class Certificate {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @Column({ nullable: true })
  course_id?: number;

  @ManyToOne(() => Course, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @Column({ type: 'varchar', length: 30, default: 'COURSE' })
  certificate_type!: 'COURSE' | 'PROJECT' | 'INTERNSHIP';

  @Column({ type: 'varchar', length: 20, default: 'COURSE' })
  mode!: 'COURSE' | 'LIVE';

  @Column({ nullable: true })
  project_id?: number;

  @Column({ type: 'text', nullable: true })
  title?: string;

  @Column({ name: 'certificate_code', unique: true, length: 50 })
  certificate_code!: string;

  @Column({ type: 'longtext' })
  file_url!: string;

  @Column({ name: 'issued_at', type: 'datetime', nullable: true })
  issued_at?: Date;

  @Column({ default: true })
  is_issued!: boolean;

  @Column({ nullable: true })
  issued_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'issued_by_id' })
  issued_by?: User;

  @Column({ default: true })
  is_valid!: boolean;
}

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ nullable: true })
  user_id!: number;

  @Column({ nullable: true })
  recipient_id?: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text' })
  message!: string;

  @Column({ length: 50, default: 'info' })
  type!: string;

  @Column({ default: false })
  is_read!: boolean;

  @Column({ type: 'text', nullable: true })
  link?: string;

  @CreateDateColumn()
  created_at!: Date;
}

@Entity('course_discussion_posts')
export class CourseDiscussionPost {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ nullable: true })
  course_id?: number | null;

  @ManyToOne(() => Course, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course?: Course | null;

  @Column()
  user_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'longtext' })
  content!: string;

  @Column({ default: false })
  is_pinned!: boolean;

  @Column({ default: false })
  is_closed!: boolean;

  @Column({ default: false })
  is_edited!: boolean;

  @Column({ default: false })
  is_read!: boolean;

  @Column({ type: 'json', nullable: true })
  reactions?: any;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @OneToMany(() => CourseDiscussionComment, (c) => c.post)
  comments?: CourseDiscussionComment[];
}

@Entity('course_discussion_comments')
export class CourseDiscussionComment {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  post_id!: number;

  @ManyToOne(() => CourseDiscussionPost, (p) => p.comments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'post_id' })
  post!: CourseDiscussionPost;

  @Column()
  user_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ type: 'longtext' })
  content!: string;

  @Column({ nullable: true })
  parent_id?: number;

  @Column({ default: false })
  is_edited!: boolean;

  @Column({ default: false })
  is_read!: boolean;

  @Column({ type: 'json', nullable: true })
  reactions?: any;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('audit_logs')
export class AuditLog {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ nullable: true })
  user_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ length: 100 })
  action!: string;

  @Column({ length: 100, nullable: true })
  target_model?: string;

  @Column({ length: 100, nullable: true })
  target_id?: string;

  @Column({ type: 'json', nullable: true })
  details?: any;

  @Column({ length: 45, nullable: true })
  ip_address?: string;

  @CreateDateColumn()
  created_at!: Date;
}

@Entity('student_attendance')
export class StudentAttendance {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @Column({ type: 'date' })
  date!: string;

  @Column({ length: 20, default: 'present' })
  status!: string;

  @CreateDateColumn()
  logged_at!: Date;
}

@Entity('login_history')
export class LoginHistory {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  user_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ length: 45, nullable: true })
  ip_address?: string;

  @Column({ length: 255, nullable: true })
  device?: string;

  @Column({ length: 255, nullable: true })
  location?: string;

  @CreateDateColumn()
  login_time!: Date;
}

@Entity('password_reset_otps')
export class PasswordResetOtp {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  user_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ name: 'otp', length: 10 })
  otp_code!: string;

  @Column({ type: 'datetime', nullable: true })
  expires_at!: Date;

  @Column({ default: false })
  is_used!: boolean;

  @CreateDateColumn()
  created_at!: Date;
}

@Entity('course_reviews')
export class CourseReview {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  course_id!: number;

  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course!: Course;

  @Column()
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @Column({ type: 'int', default: 5 })
  rating!: number;

  @Column({ type: 'text', nullable: true })
  feedback!: string;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

import {
  MeetSession,
  MeetParticipant,
  MeetInvitationJob,
  MeetAttendance,
  MeetChatMessage,
  MeetRecording,
} from '../meet/entities/meet.entity';

@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'text', nullable: true })
  requirements?: string;

  @Column({ type: 'text', nullable: true })
  resources_url?: string;

  @Column({ type: 'text', nullable: true })
  document_url?: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  document_name?: string;

  @Column({ type: 'varchar', length: 20, default: 'COURSE' })
  mode!: 'COURSE' | 'LIVE';

  @Column({ nullable: true })
  course_id?: number;

  @ManyToOne(() => Course, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @Column({ nullable: true })
  created_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_id' })
  created_by?: User;

  @Column({ type: 'datetime', nullable: true })
  due_date?: Date;

  @Column({ default: 100 })
  max_score!: number;

  @Column({ default: true })
  is_active!: boolean;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

@Entity('project_assignments')
export class ProjectAssignment {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  project_id!: number;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project!: Project;

  @Column({ name: 'user_id' })
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  student!: User;

  @Column({ nullable: true })
  assigned_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_by_id' })
  assigned_by?: User;

  @CreateDateColumn()
  assigned_at!: Date;
}

@Entity('project_submissions')
export class ProjectSubmission {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  project_id!: number;

  @ManyToOne(() => Project, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'project_id' })
  project!: Project;

  @Column()
  student_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student!: User;

  @Column({ type: 'text', nullable: true })
  github_url?: string;

  @Column({ type: 'text', nullable: true })
  live_demo_url?: string;

  @Column({ type: 'text', nullable: true })
  file_url?: string;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({ type: 'varchar', length: 30, default: 'PENDING' })
  status!: 'PENDING' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  score?: number;

  @Column({ type: 'text', nullable: true })
  feedback?: string;

  @Column({ nullable: true })
  evaluated_by_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'evaluated_by_id' })
  evaluated_by?: User;

  @Column({ type: 'datetime', nullable: true })
  evaluated_at?: Date;

  // Individual Certificate Requests & Approvals
  @Column({ type: 'varchar', length: 30, default: 'NOT_REQUESTED' })
  project_cert_status!: 'NOT_REQUESTED' | 'REQUESTED' | 'APPROVED' | 'REJECTED';

  @Column({ type: 'varchar', length: 100, nullable: true })
  project_cert_code?: string;

  @Column({ type: 'datetime', nullable: true })
  project_cert_approved_at?: Date;

  @Column({ type: 'varchar', length: 30, default: 'NOT_REQUESTED' })
  internship_cert_status!: 'NOT_REQUESTED' | 'REQUESTED' | 'APPROVED' | 'REJECTED';

  @Column({ type: 'varchar', length: 100, nullable: true })
  internship_cert_code?: string;

  @Column({ type: 'datetime', nullable: true })
  internship_cert_approved_at?: Date;

  @Column({ type: 'varchar', length: 30, default: 'NOT_REQUESTED' })
  course_cert_status!: 'NOT_REQUESTED' | 'REQUESTED' | 'APPROVED' | 'REJECTED';

  @Column({ type: 'varchar', length: 100, nullable: true })
  course_cert_code?: string;

  @Column({ type: 'datetime', nullable: true })
  course_cert_approved_at?: Date;

  @CreateDateColumn()
  submitted_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;
}

export const ALL_ENTITIES = [
  User,
  StaffProfile,
  StudentProfile,
  PlatformSetting,
  Category,
  Course,
  StudentCourse,
  Module,
  Lesson,
  LessonProgress,
  LessonBookmark,
  LessonNote,
  Video,
  Quiz,
  Question,
  QuizAttempt,
  Assignment,
  AssignmentStudent,
  AssignmentSubmission,
  Project,
  ProjectAssignment,
  ProjectSubmission,
  LiveClass,
  LiveClassStudent,
  LiveClassViewedStudent,
  Certificate,
  Notification,
  CourseDiscussionPost,
  CourseDiscussionComment,
  CourseReview,
  AuditLog,
  StudentAttendance,
  LoginHistory,
  PasswordResetOtp,
  MeetSession,
  MeetParticipant,
  MeetInvitationJob,
  MeetAttendance,
  MeetChatMessage,
  MeetRecording,
];

export {
  MeetSession,
  MeetParticipant,
  MeetInvitationJob,
  MeetAttendance,
  MeetChatMessage,
  MeetRecording,
};

