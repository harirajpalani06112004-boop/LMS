import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksService } from './tasks.service';
import { User, StudentProfile } from '../entities';

@Module({
  imports: [TypeOrmModule.forFeature([User, StudentProfile])],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
