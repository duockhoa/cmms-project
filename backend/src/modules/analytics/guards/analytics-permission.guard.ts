import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { hasPermission, isGlobalAdmin } from '../../../common/utils/rbac.helper';

@Injectable()
export class AnalyticsPermissionGuard implements CanActivate {
  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // Extract actor ID directly from authenticated request.user (set by JwtAuthGuard)
    const userId = request.user?.id;

    if (!userId || typeof userId !== 'string' || !userId.trim()) {
      throw new ForbiddenException('Không xác định được danh tính người dùng để truy cập Báo cáo & Phân tích');
    }

    let user = await this.prisma.user.findUnique({
      where: { id: userId.trim() },
      include: { customRole: true },
    });

    if (!user && request.user?.email) {
      user = await this.prisma.user.findFirst({
        where: {
          OR: [
            { email: request.user.email },
            { name: request.user.name },
          ],
        },
        include: { customRole: true },
      });
    }

    if (!user || !user.isActive || user.accessBlocked) {
      throw new ForbiddenException('Tài khoản người dùng không tồn tại hoặc đã bị vô hiệu hóa');
    }

    // Preserve full RBAC context (customRole + customPermissions) for downstream services
    request.user = {
      ...request.user,
      id: user.id,
      name: user.name,
      role: user.role,
      roles: request.user?.roles || [user.role],
      department: user.department,
      managedDepartments: user.managedDepartments,
      isActive: user.isActive,
      accessBlocked: user.accessBlocked,
      customRole: user.customRole,
      customPermissions: user.customPermissions,
      dataScopeOverride: user.dataScopeOverride || null,
    };

    const hasExplicitRbac = Boolean(user.customRole || user.customPermissions);

    if (hasExplicitRbac) {
      const canAccessAnalytics =
        isGlobalAdmin(user) ||
        hasPermission(user, 'dashboard:view') ||
        hasPermission(user, 'reports:view') ||
        hasPermission(user, 'operation_logs:view');
      if (!canAccessAnalytics) {
        throw new ForbiddenException('Bạn không có quyền truy cập Báo cáo & Phân tích.');
      }
    } else if (user.role === 'OPERATOR') {
      // Legacy fallback for accounts without an assigned RBAC role
      throw new ForbiddenException('Vai trò OPERATOR không có quyền truy cập Analytics & Reports');
    }

    // Check sensitive cost / financial path access
    const url = request.url || '';
    if (url.includes('/cost') || url.includes('/financial')) {
      const allowedCost = hasExplicitRbac
        ? isGlobalAdmin(user) || hasPermission(user, 'reports:view')
        : user.role !== 'TECHNICIAN';
      if (!allowedCost) {
        throw new ForbiddenException('Bạn không có quyền xem dữ liệu Chi phí & Tài chính.');
      }
    }

    return true;
  }
}
