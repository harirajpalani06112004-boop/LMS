import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StorageService } from '../common/storage.service';
import { CoreService } from '../core/core.service';
import { Video, User } from '../entities';

@Injectable()
export class VideosService {
  constructor(
    @InjectRepository(Video)
    private videoRepo: Repository<Video>,
    private storageService: StorageService,
    private coreService: CoreService,
  ) {}

  async list() {
    return this.videoRepo.find({ order: { created_at: 'DESC' } });
  }

  async create(dto: any, user: User, file?: any) {
    let fileUrl = dto.file_url || dto.url || '';
    let size = dto.size ? Number(dto.size) : 0;

    if (file) {
      const uploadRes = await this.coreService.uploadDirect(file, {
        upload_folder: 'uploads/videos',
      });
      fileUrl = uploadRes.cloud_url || uploadRes.file_url || uploadRes.url || '';
      size = file.size || size;
    }

    const video = this.videoRepo.create({
      title: dto.title || file?.originalname || 'Uploaded Video',
      file_url: fileUrl,
      duration: dto.duration ? Number(dto.duration) : 0,
      size,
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
