import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  UseGuards,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { User } from '../entities';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private notificationsService: NotificationsService) {}

  @Get(['', '/'])
  async list(@CurrentUser() user: User) {
    return this.notificationsService.list(user);
  }

  @Post([':id/mark-read', ':id/mark-read/'])
  async markRead(@Param('id') id: string, @CurrentUser() user: User) {
    return this.notificationsService.markRead(+id, user);
  }

  @Post(['mark-all-read', 'mark-all-read/'])
  async markAllRead(@CurrentUser() user: User) {
    return this.notificationsService.markAllRead(user);
  }

  @Delete(['clear-all', 'clear-all/'])
  async clearAll(@CurrentUser() user: User) {
    return this.notificationsService.clearAll(user);
  }

  @Delete([':id', ':id/'])
  async deleteNotification(@Param('id') id: string, @CurrentUser() user: User) {
    return this.notificationsService.deleteNotification(+id, user);
  }
}
