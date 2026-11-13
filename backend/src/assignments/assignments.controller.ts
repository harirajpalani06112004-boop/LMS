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
import { AssignmentsService } from './assignments.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller('assignments')
@UseGuards(JwtAuthGuard)
export class AssignmentsController {
  constructor(private assignmentsService: AssignmentsService) {}

  // ── 1. Static Sub-Routes (Submissions MUST precede parameterized :id routes) ──
  @Get(['submissions', 'submissions/'])
  async listSubmissions(
    @CurrentUser() user: User,
    @Query('assignment') assignmentId?: string,
    @Query('live_mode') liveMode?: string,
    @Query('is_live') isLiveParam?: string,
    @Query('type') type?: string,
  ) {
    const rawLive = isLiveParam !== undefined ? isLiveParam : liveMode;
    const isLive = rawLive === 'true' || type === 'LIVE' ? true : rawLive === 'false' || type === 'COURSE' ? false : undefined;
    return this.assignmentsService.listSubmissions(
      user,
      assignmentId ? +assignmentId : undefined,
      isLive,
    );
  }

  @Post(['submissions', 'submissions/'])
  async submitAssignment(@Body() dto: any, @CurrentUser() user: User) {
    return this.assignmentsService.submitAssignment(dto, user);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['submissions/:id/grade', 'submissions/:id/grade/'])
  async gradeSubmission(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
  ) {
    return this.assignmentsService.gradeSubmission(+id, dto, user);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['submissions/:id/ai-grade', 'submissions/:id/ai-grade/'])
  async aiGradeSubmission(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    return this.assignmentsService.aiGradeSubmission(+id, user);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete(['submissions/delete_student', 'submissions/delete_student/'])
  async deleteStudentDeliverables(
    @Query('email') email: string,
    @CurrentUser() user: User,
  ) {
    return this.assignmentsService.deleteStudentDeliverables(email, user);
  }

  @Delete(['submissions/:id', 'submissions/:id/'])
  async deleteSubmission(
    @Param('id') id: string,
    @CurrentUser() user: User,
  ) {
    return this.assignmentsService.deleteSubmission(+id, user);
  }

  // ── 2. Assignment List & Root Creation ────────────────────────
  @Get(['', '/', 'list', 'list/'])
  async listAssignments(
    @CurrentUser() user: User,
    @Query('course') courseId?: string,
    @Query('module') moduleId?: string,
    @Query('live_mode') liveMode?: string,
    @Query('is_live') isLiveParam?: string,
    @Query('type') type?: string,
  ) {
    const rawLive = isLiveParam !== undefined ? isLiveParam : liveMode;
    const isLive = rawLive === 'true' || type === 'LIVE' ? true : rawLive === 'false' || type === 'COURSE' ? false : undefined;
    return this.assignmentsService.listAssignments(
      courseId ? +courseId : undefined,
      moduleId ? +moduleId : undefined,
      isLive,
      user,
    );
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['', '/', 'list', 'list/'])
  async createAssignment(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.assignmentsService.createAssignment(dto, user, ip);
  }

  // ── 3. Parameterized Assignment :id Routes (At the end) ───────
  @Get([':id', ':id/', 'list/:id', 'list/:id/'])
  async getAssignment(@Param('id') id: string) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException('Assignment not found');
    }
    return this.assignmentsService.getAssignment(numId);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Put([':id', ':id/', 'list/:id', 'list/:id/'])
  async updateAssignmentPut(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException('Assignment not found');
    }
    return this.assignmentsService.updateAssignment(numId, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Patch([':id', ':id/', 'list/:id', 'list/:id/'])
  async updateAssignmentPatch(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException('Assignment not found');
    }
    return this.assignmentsService.updateAssignment(numId, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF', 'INSTRUCTOR')
  @Delete([':id', ':id/', 'list/:id', 'list/:id/'])
  async deleteAssignment(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException('Assignment not found');
    }
    return this.assignmentsService.deleteAssignment(numId, user, ip);
  }
}
