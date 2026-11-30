import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Notification, User } from '../entities';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private notificationRepo: Repository<Notification>,
    @InjectRepository(User)
    private userRepo: Repository<User>,
  ) {}

  async list(user: User) {
    try {
      const notifs = await this.notificationRepo.find({
        where: [{ user_id: user.id }, { recipient_id: user.id }],
        order: { created_at: 'DESC' },
        take: 40,
      });

      const isAdmin = user.role === 'SUPER_ADMIN' || (user.role as any) === 'ADMIN';
      const liveTypes = ['meeting', 'live', 'live_class', 'live_session', 'mentoring'];

      return (notifs || [])
        .filter((n) => {
          if (isAdmin) {
            const t = (n.type || '').toLowerCase();
            const text = `${n.title || ''} ${n.message || ''}`.toLowerCase();
            const isLive =
              liveTypes.includes(t) ||
              text.includes('live class') ||
              text.includes('meeting') ||
              text.includes('live session') ||
              text.includes('doubt session') ||
              text.includes('hadescore meet');
            return !isLive;
          }
          return true;
        })
        .map((n) => ({
          id: n.id,
          title: n.title,
          message: n.message,
          type: n.type,
          is_read: n.is_read,
          link: n.link,
          created_at: n.created_at,
        }));
    } catch (err) {
      console.error('Error fetching notifications in list():', err);
      return [];
    }
  }

  async markRead(id: number, user: User) {
    const notif = await this.notificationRepo.findOne({
      where: [{ id, user_id: user.id }, { id, recipient_id: user.id }],
    });
    if (!notif) throw new NotFoundException('Notification not found');
    notif.is_read = true;
    await this.notificationRepo.save(notif);
    return { status: 'notification marked as read' };
  }

  async markAllRead(user: User) {
    await this.notificationRepo.update(
      { user_id: user.id, is_read: false },
      { is_read: true },
    );
    await this.notificationRepo.update(
      { recipient_id: user.id, is_read: false },
      { is_read: true },
    );
    return { status: 'all notifications marked as read' };
  }

  async clearAll(user: User) {
    const res = await this.notificationRepo.delete([
      { user_id: user.id },
      { recipient_id: user.id },
    ]);
    return { status: `${res.affected || 0} notifications cleared` };
  }

  async deleteNotification(id: number, user: User) {
    const notif = await this.notificationRepo.findOne({
      where: [{ id, user_id: user.id }, { id, recipient_id: user.id }],
    });
    if (!notif) return { status: 'notification deleted' };
    await this.notificationRepo.remove(notif);
    return { status: 'notification deleted' };
  }

  async createNotification(userId: number, title: string, message: string, type: string = 'info', link?: string) {
    const notif = this.notificationRepo.create({
      user_id: userId,
      recipient_id: userId,
      title,
      message,
      type,
      link,
      is_read: false,
    });
    return this.notificationRepo.save(notif);
  }

  async notifyAdmins(title: string, message: string, type: string = 'info', link?: string) {
    try {
      const admins = await this.userRepo.find({
        where: [
          { role: 'SUPER_ADMIN', is_active: true },
          { role: 'ADMIN', is_active: true },
          { role: 'ROOT', is_active: true },
        ],
      });
      const notifs = admins.map((u) =>
        this.notificationRepo.create({
          user_id: u.id,
          recipient_id: u.id,
          title,
          message,
          type,
          link,
          is_read: false,
        }),
      );
      if (notifs.length > 0) {
        await this.notificationRepo.save(notifs);
      }
    } catch (err) {
      console.error('Failed to notify admins:', err);
    }
  }

  async notifyAdminsAndStaff(title: string, message: string, type: string = 'info', link?: string) {
    try {
      const staffAndAdmins = await this.userRepo.find({
        where: [{ role: 'SUPER_ADMIN', is_active: true }, { role: 'STAFF', is_active: true }],
      });
      const notifs = staffAndAdmins.map((u) =>
        this.notificationRepo.create({
          user_id: u.id,
          recipient_id: u.id,
          title,
          message,
          type,
          link,
          is_read: false,
        }),
      );
      if (notifs.length > 0) {
        await this.notificationRepo.save(notifs);
      }
    } catch (err) {
      console.error('Failed to notify admins and staff:', err);
    }
  }

  async notifyUsers(userIds: number[], title: string, message: string, type: string = 'info', link?: string) {
    try {
      const uniqueIds = Array.from(new Set(userIds)).filter(Boolean);
      const notifs = uniqueIds.map((uid) =>
        this.notificationRepo.create({
          user_id: uid,
          recipient_id: uid,
          title,
          message,
          type,
          link,
          is_read: false,
        }),
      );
      if (notifs.length > 0) {
        await this.notificationRepo.save(notifs);
      }
    } catch (err) {
      console.error('Failed to notify users:', err);
    }
  }
}
