import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Ip,
} from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller(['categories', 'courses/categories'])
@UseGuards(JwtAuthGuard)
export class CategoriesController {
  constructor(private categoriesService: CategoriesService) {}

  @Get(['', '/', 'list', 'list/'])
  async list(@Query('type') type?: string, @Query('live_mode') liveMode?: string) {
    const effectiveType = type || (liveMode === 'true' ? 'LIVE' : liveMode === 'false' ? 'COURSE' : undefined);
    return this.categoriesService.list(effectiveType);
  }

  @Get([':id', ':id/'])
  async getOne(@Param('id') id: string) {
    return this.categoriesService.getOne(+id);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post(['', '/'])
  async create(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.categoriesService.create(dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Put([':id', ':id/'])
  async updatePut(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.categoriesService.update(+id, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Patch([':id', ':id/'])
  async updatePatch(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.categoriesService.update(+id, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Delete([':id', ':id/'])
  async delete(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.categoriesService.delete(+id, user, ip);
  }
}
