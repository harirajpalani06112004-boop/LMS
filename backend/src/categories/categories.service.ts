import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category, AuditLog, User } from '../entities';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private categoryRepo: Repository<Category>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
  ) {}

  async list(type?: string) {
    if (type) {
      if (type.toUpperCase() === 'LIVE') {
        return this.categoryRepo.find({
          where: { category_type: 'LIVE' },
          order: { display_order: 'ASC', id: 'ASC' },
        });
      } else if (type.toUpperCase() === 'COURSE') {
        return this.categoryRepo
          .createQueryBuilder('c')
          .where("c.category_type = 'COURSE' OR c.category_type IS NULL")
          .orderBy('c.display_order', 'ASC')
          .addOrderBy('c.id', 'ASC')
          .getMany();
      }
    }
    return this.categoryRepo.find({
      order: { display_order: 'ASC', id: 'ASC' },
    });
  }

  async getOne(id: number) {
    const category = await this.categoryRepo.findOne({ where: { id } });
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  async create(dto: any, user: User, ip?: string) {
    const baseSlug = (dto.slug || dto.name || 'category')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'cat';
    
    let slug = baseSlug;
    const existing = await this.categoryRepo.findOne({ where: { slug } });
    if (existing) {
      slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const cat = this.categoryRepo.create({
      name: dto.name,
      slug,
      category_type: (dto.category_type || dto.type || 'COURSE').toUpperCase(),
      description: dto.description || '',
      is_active: dto.is_active !== undefined ? dto.is_active : true,
      display_order: dto.display_order || 0,
    });
    await this.categoryRepo.save(cat);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Created course category: ${cat.name}`,
      ip_address: ip,
    });

    return cat;
  }

  async update(id: number, dto: any, user: User, ip?: string) {
    const cat = await this.getOne(id);
    if (dto.name !== undefined) cat.name = dto.name;
    if (dto.slug !== undefined) cat.slug = dto.slug;
    if (dto.category_type !== undefined) cat.category_type = dto.category_type.toUpperCase();
    if (dto.description !== undefined) cat.description = dto.description;
    if (dto.is_active !== undefined) cat.is_active = dto.is_active;
    if (dto.display_order !== undefined) cat.display_order = dto.display_order;
    await this.categoryRepo.save(cat);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Updated course category: ${cat.name}`,
      ip_address: ip,
    });

    return cat;
  }

  async delete(id: number, user: User, ip?: string) {
    const cat = await this.getOne(id);
    const name = cat.name;
    await this.categoryRepo.remove(cat);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Deleted course category: ${name}`,
      ip_address: ip,
    });

    return { message: 'Category deleted successfully' };
  }
}
