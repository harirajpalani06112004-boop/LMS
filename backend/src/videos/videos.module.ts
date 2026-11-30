import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VideosService } from './videos.service';
import { VideosController } from './videos.controller';
import { StorageService } from '../common/storage.service';
import { CoreModule } from '../core/core.module';
import { Video } from '../entities';

@Module({
  imports: [TypeOrmModule.forFeature([Video]), CoreModule],
  providers: [VideosService, StorageService],
  controllers: [VideosController],
  exports: [VideosService],
})
export class VideosModule {}
