import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ProjectsService } from './projects.service';

@Controller('projects')
@UseGuards(AuthGuard('jwt'))
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Get()
  async listProjects(@Req() req: any, @Query('mode') mode?: string) {
    return this.projectsService.listProjects(req.user, mode);
  }

  @Get('student/my-projects')
  async getStudentProjects(@Req() req: any) {
    return this.projectsService.getStudentProjects(req.user);
  }

  @Get('submissions')
  async listSubmissions(
    @Req() req: any,
    @Query('mode') mode?: string,
    @Query('project_id') projectId?: string,
  ) {
    return this.projectsService.listSubmissions(
      req.user,
      mode,
      projectId ? Number(projectId) : undefined,
    );
  }

  @Get(':id')
  async getProject(@Param('id') id: string) {
    return this.projectsService.getProject(+id);
  }

  @Post()
  async createProject(@Body() dto: any, @Req() req: any) {
    return this.projectsService.createProject(dto, req.user);
  }

  @Patch(':id')
  async updateProject(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    return this.projectsService.updateProject(+id, dto, req.user);
  }

  @Delete(':id')
  async deleteProject(@Param('id') id: string, @Req() req: any) {
    return this.projectsService.deleteProject(+id, req.user);
  }

  @Post(':id/assign')
  async assignProject(
    @Param('id') id: string,
    @Body('student_ids') studentIds: number[],
    @Req() req: any,
  ) {
    return this.projectsService.assignProject(+id, studentIds || [], req.user);
  }

  @Post(':id/submit')
  async submitProject(@Param('id') id: string, @Body() dto: any, @Req() req: any) {
    return this.projectsService.submitProject(+id, dto, req.user);
  }

  @Post('submissions/:id/evaluate')
  async evaluateSubmission(
    @Param('id') id: string,
    @Body() dto: any,
    @Req() req: any,
  ) {
    return this.projectsService.evaluateSubmission(+id, dto, req.user);
  }

  @Post('submissions/:id/request-cert')
  async requestCertificate(
    @Param('id') id: string,
    @Body() dto: { certType: 'PROJECT' | 'INTERNSHIP' | 'COURSE' },
    @Req() req: any,
  ) {
    return this.projectsService.requestCertificate(+id, dto, req.user);
  }

  @Post('submissions/:id/approve-cert')
  async approveCertificate(
    @Param('id') id: string,
    @Body() dto: { certType: 'PROJECT' | 'INTERNSHIP' | 'COURSE' },
    @Req() req: any,
  ) {
    return this.projectsService.approveCertificate(+id, dto, req.user);
  }
}
