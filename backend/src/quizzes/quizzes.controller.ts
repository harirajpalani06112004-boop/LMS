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
  UseInterceptors,
  UploadedFile,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { QuizzesService } from './quizzes.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';
import { createMemoryMulterOptions } from '../common/upload.helper';

@Controller('quizzes')
@UseGuards(JwtAuthGuard)
export class QuizzesController {
  constructor(private quizzesService: QuizzesService) {}

  // ── 1. Static Sub-Routes (Questions & Attempts) ──────────────
  @Get(['questions', 'questions/'])
  async listQuestions(@Query('quiz') quizId?: string) {
    return this.quizzesService.listQuestions(quizId ? +quizId : undefined);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['questions', 'questions/'])
  async createQuestion(@Body() dto: any) {
    return this.quizzesService.createQuestion(dto);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Put(['questions/:id', 'questions/:id/'])
  async updateQuestion(@Param('id') id: string, @Body() dto: any) {
    return this.quizzesService.updateQuestion(+id, dto);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete(['questions/:id', 'questions/:id/'])
  async deleteQuestion(@Param('id') id: string) {
    return this.quizzesService.deleteQuestion(+id);
  }

  @Get(['attempts', 'attempts/'])
  async listAttempts(
    @CurrentUser() user: User,
    @Query('quiz') quizId?: string,
  ) {
    return this.quizzesService.listAttempts(user, quizId ? +quizId : undefined);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete(['attempts/delete_student', 'attempts/delete_student/'])
  async deleteStudentAttempts(@Query('email') email: string) {
    return this.quizzesService.deleteStudentAttempts(email);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Delete(['attempts/:id', 'attempts/:id/'])
  async deleteAttempt(@Param('id') id: string) {
    return this.quizzesService.deleteAttempt(+id);
  }

  // ── 2. AI Auto-Quiz Generator ─────────────────────────────────
  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['ai-generate', 'ai-generate/'])
  async aiGenerateQuiz(@Body() dto: any) {
    return this.quizzesService.aiGenerateQuiz(dto);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['ai-generate-from-file', 'ai-generate-from-file/'])
  @UseInterceptors(FileInterceptor('file', createMemoryMulterOptions()))
  async aiGenerateFromFile(
    @UploadedFile() file: any,
    @Body() body: any,
  ) {
    return this.quizzesService.aiGenerateFromFile(file, body);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN', 'STAFF')
  @Post(['ai-generate-and-save', 'ai-generate-and-save/'])
  async aiGenerateAndSaveQuiz(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.quizzesService.aiGenerateAndSaveQuiz(dto, user, ip);
  }

  // ── 3. Quiz List & Creation ──────────────────────────────────
  @Get(['', '/', 'list', 'list/'])
  async listQuizzes(
    @Query('course') courseId?: string,
    @Query('module') moduleId?: string,
  ) {
    return this.quizzesService.listQuizzes(
      courseId ? +courseId : undefined,
      moduleId ? +moduleId : undefined,
    );
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post(['', '/', 'list', 'list/'])
  async createQuiz(
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    return this.quizzesService.createQuiz(dto, user, ip);
  }

  // ── 4. Parameterized Quiz :id Routes ─────────────────────────
  @Get([':id', ':id/', 'list/:id', 'list/:id/'])
  async getQuiz(@Param('id') id: string) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException('Quiz not found');
    }
    return this.quizzesService.getQuiz(numId);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Put([':id', ':id/', 'list/:id', 'list/:id/'])
  async updateQuizPut(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException('Quiz not found');
    }
    return this.quizzesService.updateQuiz(numId, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Patch([':id', ':id/', 'list/:id', 'list/:id/'])
  async updateQuizPatch(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException('Quiz not found');
    }
    return this.quizzesService.updateQuiz(numId, dto, user, ip);
  }

  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  @Delete([':id', ':id/', 'list/:id', 'list/:id/'])
  async deleteQuiz(
    @Param('id') id: string,
    @CurrentUser() user: User,
    @Ip() ip: string,
  ) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException('Quiz not found');
    }
    return this.quizzesService.deleteQuiz(numId, user, ip);
  }

  @Post([':id/submit', ':id/submit/', 'list/:id/submit', 'list/:id/submit/'])
  async submitQuiz(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
  ) {
    const numId = Number(id);
    if (isNaN(numId)) {
      throw new NotFoundException('Quiz not found');
    }
    return this.quizzesService.submitQuiz(numId, dto, user);
  }
}
