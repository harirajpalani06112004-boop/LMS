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
import { CurriculumService } from './curriculum.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller()
@UseGuards(JwtAuthGuard)
export class CurriculumController {
  constructor(private curriculumService: CurriculumService) {}

  // ── Modules ──────────────────────────────────────────────────
  @Get(['modules', 'modules/'])
  async listModules(@Query('course') courseId?: string) {
    return this.curriculumService.listModules(courseId ? +courseId : undefined);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['modules/reorder', 'modules/reorder/'])
  async reorderModules(
    @Body() dto: { courseId: number; moduleOrders: { id: number; order: number }[] },
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.curriculumService.reorderModules(+dto.courseId, dto.moduleOrders, user, ip);
  }

  @Get(['modules/:id', 'modules/:id/'])
  async getModule(@Param('id') id: string) {
    return this.curriculumService.getModule(+id);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['modules', 'modules/'])
  async createModule(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.curriculumService.createModule(dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Put(['modules/:id', 'modules/:id/'])
  async updateModulePut(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.curriculumService.updateModule(+id, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Patch(['modules/:id', 'modules/:id/'])
  async updateModulePatch(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.curriculumService.updateModule(+id, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete(['modules/:id', 'modules/:id/'])
  async deleteModule(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.curriculumService.deleteModule(+id, user, ip);
  }

  // ── Lessons ──────────────────────────────────────────────────
  @Get(['lessons/bookmarks', 'lessons/bookmarks/'])
  async listBookmarks(@CurrentUser() user: User) {
    return this.curriculumService.listBookmarks(user);
  }

  @Get(['lessons/notes', 'lessons/notes/'])
  async listNotes(
    @CurrentUser() user: User,
    @Query('lesson') lessonId?: string,
  ) {
    return this.curriculumService.listNotes(user, lessonId ? +lessonId : undefined);
  }

  @Post(['lessons/notes', 'lessons/notes/'])
  async saveNote(@Body() dto: any, @CurrentUser() user: User) {
    return this.curriculumService.saveNote(dto, user);
  }

  @Get(['lessons', 'lessons/'])
  async listLessons(@CurrentUser() user: User, @Query() query: any) {
    return this.curriculumService.listLessons(user, query);
  }

  @Get(['lessons/:id', 'lessons/:id/'])
  async getLesson(@Param('id') id: string, @CurrentUser() user: User) {
    return this.curriculumService.getLesson(+id, user);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['lessons', 'lessons/'])
  async createLesson(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.curriculumService.createLesson(dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Put(['lessons/:id', 'lessons/:id/'])
  async updateLessonPut(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.curriculumService.updateLesson(+id, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Patch(['lessons/:id', 'lessons/:id/'])
  async updateLessonPatch(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.curriculumService.updateLesson(+id, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete(['lessons/:id', 'lessons/:id/'])
  async deleteLesson(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.curriculumService.deleteLesson(+id, user, ip);
  }

  @Post(['lessons/:id/progress', 'lessons/:id/progress/'])
  async logProgress(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
  ) {
    return this.curriculumService.logProgress(+id, dto, user);
  }

  @Post(['lessons/:id/bookmark', 'lessons/:id/bookmark/'])
  async toggleBookmark(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    return this.curriculumService.toggleBookmark(+id, user);
  }
}
