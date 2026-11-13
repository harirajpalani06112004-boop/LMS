import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CoreService } from './core.service';
import { CoreController } from './core.controller';
import { StorageService } from '../common/storage.service';
import { EmailService } from '../common/email.service';
import { AuditLog, PlatformSetting } from '../entities';

@Module({
  imports: [TypeOrmModule.forFeature([AuditLog, PlatformSetting])],
  providers: [CoreService, StorageService, EmailService],
  controllers: [CoreController],
  exports: [CoreService, StorageService],
})
export class CoreModule {}
