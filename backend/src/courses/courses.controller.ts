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
  NotFoundException,
} from '@nestjs/common';
import { CoursesService } from './courses.service';
import { JwtAuthGuard, Public } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller('courses')
@UseGuards(JwtAuthGuard)
export class CoursesController {
  constructor(private coursesService: CoursesService) {}

  // ── Courses List ─────────────────────────────────────────────
  @Get(['', '/', 'list', 'list/'])
  async listCourses(@CurrentUser() user: User, @Query() query: any) {
    return this.coursesService.listCourses(user, query);
  }

  // ── Static Sub-Routes (MUST precede parameterized :id routes) ──
  // ── Live Classes ─────────────────────────────────────────────
  @Get(['live', 'live/'])
  async listLiveClasses(
    @CurrentUser() user: User,
    @Query('live_mode') liveMode?: string,
  ) {
    return this.coursesService.listLiveClasses(user, liveMode);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['live', 'live/'])
  async createLiveClass(@Body() dto: any, @CurrentUser() user: User) {
    return this.coursesService.createLiveClass(dto, user);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Patch(['live/:id', 'live/:id/'])
  async updateLiveClassPatch(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
  ) {
    return this.coursesService.updateLiveClass(+id, dto, user);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Put(['live/:id', 'live/:id/'])
  async updateLiveClassPut(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
  ) {
    return this.coursesService.updateLiveClass(+id, dto, user);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['live/:id/notify', 'live/:id/notify/'])
  async notifyLiveClassStudents(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    return this.coursesService.notifyLiveClassStudents(+id, user);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete(['live/:id', 'live/:id/'])
  async deleteLiveClass(@Param('id') id: string, @CurrentUser() user: User) {
    return this.coursesService.deleteLiveClass(+id, user);
  }

  @Post(['live/:id/mark-recording-viewed', 'live/:id/mark-recording-viewed/'])
  async markRecordingViewed(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    return this.coursesService.markRecordingViewed(+id, user);
  }

  // ── Discussions ──────────────────────────────────────────────
  @Get(['discussions/posts', 'discussions/posts/'])
  async listPosts(
    @CurrentUser() user: User,
    @Query('course') courseId?: string,
    @Query('live_mode') liveMode?: string,
    @Query('type') type?: string,
  ) {
    const isLive = liveMode === 'true' || type === 'LIVE' ? true : liveMode === 'false' || type === 'COURSE' ? false : undefined;
    return this.coursesService.listPosts(courseId ? +courseId : undefined, isLive, user);
  }

  @Post(['discussions/posts', 'discussions/posts/'])
  async createPost(@Body() dto: any, @CurrentUser() user: User) {
    return this.coursesService.createPost(dto, user);
  }

  @Put(['discussions/posts/:id', 'discussions/posts/:id/'])
  async editPost(@Param('id') id: string, @Body() dto: any, @CurrentUser() user: User) {
    return this.coursesService.editPost(+id, dto, user);
  }

  @Delete(['discussions/posts/:id', 'discussions/posts/:id/'])
  async deletePost(@Param('id') id: string, @CurrentUser() user: User) {
    return this.coursesService.deletePost(+id, user);
  }

  @Post(['discussions/posts/:id/react', 'discussions/posts/:id/react/'])
  async reactPost(@Param('id') id: string, @Body() dto: any, @CurrentUser() user: User) {
    return this.coursesService.reactPost(+id, dto, user);
  }

  @Post(['discussions/posts/:id/read', 'discussions/posts/:id/read/'])
  async markPostRead(@Param('id') id: string, @CurrentUser() user: User) {
    return this.coursesService.markPostRead(+id, user);
  }

  @Post(['discussions/comments', 'discussions/comments/'])
  async createComment(@Body() dto: any, @CurrentUser() user: User) {
    return this.coursesService.createComment(dto, user);
  }

  @Put(['discussions/comments/:id', 'discussions/comments/:id/'])
  async editComment(@Param('id') id: string, @Body() dto: any, @CurrentUser() user: User) {
    return this.coursesService.editComment(+id, dto, user);
  }

  @Delete(['discussions/comments/:id', 'discussions/comments/:id/'])
  async deleteComment(@Param('id') id: string, @CurrentUser() user: User) {
    return this.coursesService.deleteComment(+id, user);
  }

  @Post(['discussions/comments/:id/react', 'discussions/comments/:id/react/'])
  async reactComment(@Param('id') id: string, @Body() dto: any, @CurrentUser() user: User) {
    return this.coursesService.reactComment(+id, dto, user);
  }

  // ── AI Tutor ─────────────────────────────────────────────────
  @Public()
  @Post(['ai-tutor', 'ai-tutor/'])
  async callAITutor(@Body() body: any) {
    return this.coursesService.callAITutor(body);
  }

  // ── Parameterized Course Routes (:id) ────────────────────────
  @Get([':id', 'list/:id', 'list/:id/'])
  async getCourse(@Param('id') id: string, @CurrentUser() user: User) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException(`Course ${id} not found`);
    }
    return this.coursesService.getCourse(numId, user);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['', '/', 'list', 'list/'])
  async createCourse(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.coursesService.createCourse(dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Put([':id', ':id/', 'list/:id', 'list/:id/'])
  async updateCoursePut(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.coursesService.updateCourse(+id, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Patch([':id', ':id/', 'list/:id', 'list/:id/'])
  async updateCoursePatch(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.coursesService.updateCourse(+id, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete([':id', ':id/', 'list/:id', 'list/:id/'])
  async deleteCourse(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.coursesService.deleteCourse(+id, user, ip);
  }

  // ── Course Reviews & Ratings ──────────────────────────────
  @Get(['admin/all-reviews', 'admin/all-reviews/', 'reviews/all', 'reviews/all/'])
  async getAllCourseReviews(@Query('courseId') courseId?: string) {
    return this.coursesService.getAllCourseReviews(courseId ? +courseId : undefined);
  }

  @Post([':id/reviews', ':id/reviews/', 'list/:id/reviews', 'list/:id/reviews/'])
  async saveCourseReview(
    @Param('id') id: string,
    @Body() dto: { rating: number; feedback?: string },
    @CurrentUser() user: User,
  ) {
    return this.coursesService.saveCourseReview(+id, user.id, dto.rating, dto.feedback);
  }

  @Get([':id/reviews', ':id/reviews/', 'list/:id/reviews', 'list/:id/reviews/'])
  async getCourseReviews(@Param('id') id: string) {
    return this.coursesService.getCourseReviews(+id);
  }

  @Get([':id/my-review', ':id/my-review/', 'list/:id/my-review', 'list/:id/my-review/'])
  async getMyCourseReview(@Param('id') id: string, @CurrentUser() user: User) {
    return this.coursesService.getMyCourseReview(+id, user.id);
  }
}
