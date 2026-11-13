import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { User, Course } from '../../entities';

@Entity('meet_sessions')
@Index('idx_meet_meeting_id', ['meeting_id'])
@Index('idx_meet_secure_room_id', ['secure_room_id'])
@Index('idx_meet_course_id', ['course_id'])
@Index('idx_meet_organizer_id', ['organizer_id'])
@Index('idx_meet_status', ['status'])
export class MeetSession {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: number;

  @Column({ unique: true, length: 32 })
  meeting_id!: string;

  @Column({ unique: true, length: 64 })
  secure_room_id!: string;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ length: 32, default: 'COURSE_LIVE' })
  meeting_type!: string; // 'COURSE_LIVE' | 'STUDENT_LIVE' | 'MENTOR_DOUBT' | 'MENTOR_GROUP'

  @Column({ nullable: true })
  course_id?: number;

  @ManyToOne(() => Course, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @Column()
  organizer_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'organizer_id' })
  organizer!: User;

  @Column({ nullable: true })
  assigned_mentor_id?: number;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_mentor_id' })
  assigned_mentor?: User;

  @Column({ type: 'datetime' })
  scheduled_start_at!: Date;

  @Column({ type: 'datetime' })
  scheduled_end_at!: Date;

  @Column({ type: 'datetime', nullable: true })
  actual_start_at?: Date;

  @Column({ type: 'datetime', nullable: true })
  actual_end_at?: Date;

  @Column({ length: 20, default: 'SCHEDULED' })
  status!: string; // 'SCHEDULED' | 'LIVE' | 'COMPLETED' | 'CANCELLED'

  @Column({ default: false })
  is_locked!: boolean;

  @Column({ default: false })
  recording_enabled!: boolean;

  @Column({ default: false })
  has_recording!: boolean;

  @Column({ default: 100 })
  max_participants!: number;

  @CreateDateColumn()
  created_at!: Date;

  @UpdateDateColumn()
  updated_at!: Date;

  @OneToMany(() => MeetParticipant, (p) => p.session)
  participants?: MeetParticipant[];

  @OneToMany(() => MeetAttendance, (a) => a.session)
  attendances?: MeetAttendance[];

  @OneToMany(() => MeetRecording, (r) => r.session)
  recordings?: MeetRecording[];
}

@Entity('meet_participants')
@Index('idx_mp_session_id', ['session_id'])
@Index('idx_mp_user_id', ['user_id'])
export class MeetParticipant {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: number;

  @Column({ type: 'bigint' })
  session_id!: number;

  @ManyToOne(() => MeetSession, (s) => s.participants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session!: MeetSession;

  @Column()
  user_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ length: 20, default: 'STUDENT' })
  role!: string; // 'HOST' | 'CO_HOST' | 'STUDENT'

  @Column({ length: 20, default: 'INVITED' })
  invitation_status!: string; // 'PENDING' | 'INVITED' | 'ACCEPTED' | 'DECLINED'

  @CreateDateColumn()
  created_at!: Date;
}

@Entity('meet_invitation_jobs')
@Index('idx_mij_session', ['session_id'])
@Index('idx_mij_status', ['delivery_status', 'attempt_count'])
export class MeetInvitationJob {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: number;

  @Column({ type: 'bigint' })
  session_id!: number;

  @ManyToOne(() => MeetSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session!: MeetSession;

  @Column({ type: 'bigint' })
  participant_id!: number;

  @ManyToOne(() => MeetParticipant, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'participant_id' })
  participant!: MeetParticipant;

  @Column({ length: 255 })
  recipient_email!: string;

  @Column({ length: 255 })
  recipient_name!: string;

  @Column({ length: 20, default: 'QUEUED' })
  delivery_status!: string; // 'QUEUED' | 'PROCESSING' | 'SENT' | 'FAILED'

  @Column({ default: 0 })
  attempt_count!: number;

  @Column({ type: 'datetime', nullable: true })
  last_attempt_at?: Date;

  @Column({ type: 'text', nullable: true })
  error_message?: string;

  @CreateDateColumn()
  created_at!: Date;
}

@Entity('meet_attendance')
@Index('idx_ma_session', ['session_id'])
@Index('idx_ma_user', ['user_id'])
export class MeetAttendance {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: number;

  @Column({ type: 'bigint' })
  session_id!: number;

  @ManyToOne(() => MeetSession, (s) => s.attendances, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session!: MeetSession;

  @Column()
  user_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({ type: 'datetime' })
  joined_at!: Date;

  @Column({ type: 'datetime', nullable: true })
  left_at?: Date;

  @Column({ default: 0 })
  duration_seconds!: number;

  @Column({ length: 45, nullable: true })
  ip_address?: string;

  @Column({ type: 'text', nullable: true })
  user_agent?: string;

  @Column({ length: 20, default: 'ACTIVE' })
  connection_status!: string; // 'ACTIVE' | 'DISCONNECTED' | 'COMPLETED'

  @Column({ type: 'datetime', nullable: true })
  last_heartbeat_at?: Date;

  @CreateDateColumn()
  created_at!: Date;
}

@Entity('meet_chat_messages')
@Index('idx_mcm_session', ['session_id'])
export class MeetChatMessage {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: number;

  @Column({ type: 'bigint' })
  session_id!: number;

  @ManyToOne(() => MeetSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session!: MeetSession;

  @Column()
  sender_id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'sender_id' })
  sender!: User;

  @Column({ length: 255 })
  sender_name!: string;

  @Column({ type: 'text' })
  message!: string;

  @CreateDateColumn()
  created_at!: Date;
}

@Entity('meet_recordings')
@Index('idx_mr_session', ['session_id'])
export class MeetRecording {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: number;

  @Column({ type: 'bigint' })
  session_id!: number;

  @ManyToOne(() => MeetSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session!: MeetSession;

  @Column({ length: 512 })
  file_path!: string;

  @Column({ type: 'bigint', default: 0 })
  file_size_bytes!: number;

  @Column({ default: 0 })
  duration_seconds!: number;

  @Column({ length: 20, default: 'READY' })
  status!: string; // 'RECORDING' | 'PROCESSING' | 'READY' | 'FAILED'

  @CreateDateColumn()
  created_at!: Date;
}

