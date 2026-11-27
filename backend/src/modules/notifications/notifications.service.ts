import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';
import { getUserDepartments, isGlobalAdmin } from '../../common/utils/rbac.helper';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async createNotification(
    userId?: string,
    role?: string,
    department?: string,
    title?: string,
    message?: string,
  ) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: userId || null,
        role: role || null,
        department: department || null,
        title: title || 'Thông báo hệ thống',
        message: message || '',
      },
    });

    // Push via WebSocket Gateway
    try {
      this.gateway.sendNotificationToRooms(
        userId || null,
        role || null,
        department || null,
        notification,
      );
    } catch (err) {
      console.error('[WEBSOCKET] Failed to emit notification realtime:', err);
    }

    return notification;
  }

  notifyDataChange(
    entity: string,
    action: string,
    data?: {
      id?: string;
      department?: string | null;
      role?: string | null;
      userId?: string | null;
      metadata?: any;
    },
  ) {
    try {
      this.gateway.broadcastDataChange({
        entity,
        action,
        id: data?.id,
        department: data?.department || null,
        role: data?.role || null,
        userId: data?.userId || null,
        metadata: data?.metadata,
      });
    } catch (err) {
      console.error('[WEBSOCKET] Failed to broadcast data change:', err);
    }
  }

  async getNotificationsForUser(user: any) {
    // A user receives a notification if:
    // 1. It is directly targeted to their userId
    // 2. It targets their exact role (with no department restriction)
    // 3. It targets their department (with no role restriction)
    // 4. It targets both their role AND their department
    // 5. It is a global notification (userId, role, department are all null)
    const orConditions: any[] = [
      { userId: user.id },
    ];

    // Global Admin sees all role/department/system-wide notifications (userId: null) in addition to personal ones
    if (isGlobalAdmin(user)) {
      orConditions.push({ userId: null });
    } else {
      if (user.role) {
        orConditions.push({ userId: null, role: user.role, department: null });
      }

      const userDepartments = getUserDepartments(user);
      if (userDepartments.length === 1) {
        orConditions.push({ userId: null, role: null, department: userDepartments[0] });
        if (user.role) {
          orConditions.push({ userId: null, role: user.role, department: userDepartments[0] });
        }
      } else if (userDepartments.length > 1) {
        orConditions.push({ userId: null, role: null, department: { in: userDepartments } });
        if (user.role) {
          orConditions.push({ userId: null, role: user.role, department: { in: userDepartments } });
        }
      }

      // Add global notification criteria
      orConditions.push({
        userId: null,
        role: null,
        department: null,
      });
    }

    return this.prisma.notification.findMany({
      where: {
        OR: orConditions,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 50, // Keep it light
    });
  }

  async markAsRead(id: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
    });
    if (!notification) {
      throw new NotFoundException('Không tìm thấy thông báo');
    }
    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }
}
