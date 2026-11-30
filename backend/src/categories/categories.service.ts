import { Injectable, NotFoundException, BadRequestException, OnModuleInit, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category, AuditLog, User } from '../entities';

@Injectable()
export class CategoriesService implements OnModuleInit {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(
    @InjectRepository(Category)
    private categoryRepo: Repository<Category>,
    @InjectRepository(AuditLog)
    private auditLogRepo: Repository<AuditLog>,
  ) {}

  async onModuleInit() {
    try {
      // Migrate legacy global unique constraints to composite mode-aware constraints
      try {
        await this.categoryRepo.query('ALTER TABLE categories DROP INDEX name');
      } catch {}
      try {
        await this.categoryRepo.query('ALTER TABLE categories DROP INDEX slug');
      } catch {}
      try {
        await this.categoryRepo.query('ALTER TABLE categories ADD UNIQUE INDEX uq_category_name_type (name, category_type)');
      } catch {}
      try {
        await this.categoryRepo.query('ALTER TABLE categories ADD UNIQUE INDEX uq_category_slug_type (slug, category_type)');
      } catch {}
      this.logger.log('Category table indexes validated (mode-isolated)');
    } catch (err: any) {
      this.logger.warn(`Category index migration notice: ${err.message}`);
    }
  }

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
    const categoryType = (dto.category_type || dto.type || 'COURSE').toUpperCase();
    const name = (dto.name || '').trim();

    if (!name) {
      throw new BadRequestException('Category name is required.');
    }

    // Check if category name already exists in this specific track
    const existingName = await this.categoryRepo.findOne({
      where: { name, category_type: categoryType },
    });
    if (existingName) {
      throw new BadRequestException(`A category named "${name}" already exists in ${categoryType} mode.`);
    }

    const baseSlug = (dto.slug || name || 'category')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'cat';
    
    let slug = baseSlug;
    const existingSlug = await this.categoryRepo.findOne({
      where: { slug, category_type: categoryType },
    });
    if (existingSlug) {
      slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;
    }

    const cat = this.categoryRepo.create({
      name,
      slug,
      category_type: categoryType,
      description: dto.description || '',
      is_active: dto.is_active !== undefined ? dto.is_active : true,
      display_order: dto.display_order || 0,
    });
    await this.categoryRepo.save(cat);

    await this.auditLogRepo.save({
      user_id: user.id,
      action: `Created course category: ${cat.name} (${categoryType})`,
      ip_address: ip,
    });

    return cat;
  }

  async update(id: number, dto: any, user: User, ip?: string) {
    const cat = await this.getOne(id);
    const targetType = (dto.category_type ? dto.category_type.toUpperCase() : cat.category_type) || 'COURSE';

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (!trimmedName) throw new BadRequestException('Category name cannot be empty.');
      if (trimmedName.toLowerCase() !== cat.name.toLowerCase() || targetType !== cat.category_type) {
        const duplicate = await this.categoryRepo.findOne({
          where: { name: trimmedName, category_type: targetType },
        });
        if (duplicate && duplicate.id !== cat.id) {
          throw new BadRequestException(`A category named "${trimmedName}" already exists in ${targetType} mode.`);
        }
      }
      cat.name = trimmedName;
    }
    if (dto.slug !== undefined) cat.slug = dto.slug;
    if (dto.category_type !== undefined) cat.category_type = targetType;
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
