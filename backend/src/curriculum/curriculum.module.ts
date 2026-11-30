import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CurriculumService } from './curriculum.service';
import { CurriculumController } from './curriculum.controller';
import { StorageService } from '../common/storage.service';
import { CertificatesModule } from '../certificates/certificates.module';
import {
  Module as CourseModule,
  Lesson,
  LessonProgress,
  LessonBookmark,
  LessonNote,
  Course,
  AuditLog,
} from '../entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CourseModule,
      Lesson,
      LessonProgress,
      LessonBookmark,
      LessonNote,
      Course,
      AuditLog,
    ]),
    forwardRef(() => CertificatesModule),
  ],
  providers: [CurriculumService, StorageService],
  controllers: [CurriculumController],
  exports: [CurriculumService],
})
export class CurriculumModule {}
