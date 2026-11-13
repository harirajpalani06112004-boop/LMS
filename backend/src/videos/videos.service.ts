import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StorageService } from '../common/storage.service';
import { Video, User } from '../entities';

@Injectable()
export class VideosService {
  constructor(
    @InjectRepository(Video)
    private videoRepo: Repository<Video>,
    private storageService: StorageService,
  ) {}

  async list() {
    return this.videoRepo.find({ order: { created_at: 'DESC' } });
  }

  async create(dto: any, user: User) {
    const video = this.videoRepo.create({
      title: dto.title,
      file_url: dto.file_url || dto.url || '',
      duration: dto.duration || 0,
      size: dto.size || 0,
      uploader_id: user.id,
    });
    await this.videoRepo.save(video);
    return video;
  }

  async delete(id: number) {
    const video = await this.videoRepo.findOne({ where: { id } });
    if (!video) throw new NotFoundException('Video not found');

    const mediaToDelete = [
      video.file_url,
      (video as any).video_url,
      (video as any).cf_stream_id,
      (video as any).cloudflare_video_id,
    ];
    await this.storageService.deleteMultipleMedia(mediaToDelete);

    await this.videoRepo.remove(video);
    return { message: 'Video deleted successfully' };
  }
}
