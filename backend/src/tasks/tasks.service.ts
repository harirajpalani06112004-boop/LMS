import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, StudentProfile } from '../entities';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(StudentProfile)
    private profileRepo: Repository<StudentProfile>,
  ) {}

  /**
   * Daily task to deactivate expired students (replaces Celery celery_beat task)
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async deactivateExpiredStudents() {
    this.logger.log('Executing daily cron: deactivateExpiredStudents');
    const todayStr = new Date().toISOString().split('T')[0];

    const expiredProfiles = await this.profileRepo
      .createQueryBuilder('p')
      .where('p.expiration_date < :today', { today: todayStr })
      .getMany();

    if (expiredProfiles.length === 0) {
      this.logger.log('No expired student profiles found.');
      return;
    }

    const userIds = expiredProfiles.map((p) => p.user_id);
    const updateResult = await this.userRepo
      .createQueryBuilder()
      .update(User)
      .set({ is_active: false })
      .where('id IN (:...userIds) AND is_active = :active', {
        userIds,
        active: true,
      })
      .execute();

    this.logger.log(
      `Deactivated ${updateResult.affected || 0} expired student accounts.`,
    );
  }
}
