import { IsString, IsNotEmpty, IsOptional, IsNumber, IsArray, IsBoolean, IsDateString } from 'class-validator';

export class CreateCourseLiveDto {
  @IsNumber()
  @IsNotEmpty()
  course_id!: number;

  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsDateString()
  @IsNotEmpty()
  scheduled_start_at!: string;

  @IsDateString()
  @IsNotEmpty()
  scheduled_end_at!: string;

  @IsArray()
  @IsOptional()
  student_ids?: number[];

  @IsBoolean()
  @IsOptional()
  recording_enabled?: boolean;

  @IsNumber()
  @IsOptional()
  max_participants?: number;
}

export class CreateStudentLiveDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  meeting_type?: string; // 'STUDENT_LIVE' | 'MENTOR_DOUBT' | 'MENTOR_GROUP'

  @IsNumber()
  @IsOptional()
  assigned_mentor_id?: number;

  @IsNumber()
  @IsOptional()
  course_id?: number;

  @IsDateString()
  @IsNotEmpty()
  scheduled_start_at!: string;

  @IsDateString()
  @IsNotEmpty()
  scheduled_end_at!: string;

  @IsArray()
  @IsOptional()
  student_ids?: number[];

  @IsBoolean()
  @IsOptional()
  recording_enabled?: boolean;

  @IsNumber()
  @IsOptional()
  max_participants?: number;
}

export class UpdateMeetingDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsDateString()
  @IsOptional()
  scheduled_start_at?: string;

  @IsDateString()
  @IsOptional()
  scheduled_end_at?: string;

  @IsNumber()
  @IsOptional()
  duration_minutes?: number;

  @IsArray()
  @IsOptional()
  student_ids?: number[];

  @IsString()
  @IsOptional()
  status?: string;

  @IsBoolean()
  @IsOptional()
  is_locked?: boolean;
}

