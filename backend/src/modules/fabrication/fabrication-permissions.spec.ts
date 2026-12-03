import { ForbiddenException } from '@nestjs/common';
import { FabricationService } from './fabrication.service';
import { FabricationStatusEnum } from './dto/create-fabrication.dto';
import { WorkOrdersService } from '../work-orders/work-orders.service';
import { AnalyticsPermissionGuard } from '../analytics/guards/analytics-permission.guard';
import { getRoutePolicy } from '../../common/auth/route-policy';

describe('Granular RBAC for reassigning Work Orders & Fabrication orders', () => {
  const techWithoutAssign = {
    id: 'tech-1',
    role: 'TECHNICIAN',
    department: 'Xưởng Cơ Điện',
    isActive: true,
    accessBlocked: false,
    customRole: {
      isActive: true,
      permissions: JSON.stringify(['work_orders:view', 'work_orders:execute', 'fabrication:view', 'fabrication:edit']),
    },
    customPermissions: null,
  };

  const dispatcherWithAssign = {
    id: 'planner-1',
    role: 'USER',
    department: 'Phòng Kế Hoạch',
    isActive: true,
    accessBlocked: false,
    customRole: {
      isActive: true,
      permissions: JSON.stringify(['work_orders:view', 'work_orders:assign', 'fabrication:view', 'fabrication:assign']),
    },
    customPermissions: null,
  };

  describe('FabricationService.update', () => {
    const existingOrder = {
      id: 'fab-1',
      orderCode: 'GC-2026-0001',
      title: 'Gia công trục',
      status: 'IN_PROGRESS',
      assignedTechnicianId: 'tech-1',
      supporterIds: '["tech-2"]',
      assignedTechnician: { id: 'tech-1', name: 'KTV 1' },
      materials: [],
      progressLogs: [],
    };

    const createService = () => {
      const prisma: any = {
        fabricationOrder: {
          findFirst: jest.fn().mockResolvedValue(existingOrder),
          findUnique: jest.fn().mockResolvedValue(existingOrder),
          update: jest.fn().mockResolvedValue({ ...existingOrder, assignedTechnicianId: 'tech-3' }),
        },
        user: {
          findMany: jest.fn().mockResolvedValue([]),
          findUnique: jest.fn().mockResolvedValue({ id: 'tech-3', name: 'KTV 3' }),
        },
        workflowHistory: {
          create: jest.fn().mockResolvedValue({}),
        },
      };
      const eventEmitter: any = { emit: jest.fn() };
      return { service: new FabricationService(prisma, eventEmitter), prisma };
    };

    it('denies technician with only fabrication:edit from changing assignedTechnicianId or supporterIds', async () => {
      const { service, prisma } = createService();
      await expect(
        service.update('fab-1', { assignedTechnicianId: 'tech-3' }, techWithoutAssign),
      ).rejects.toBeInstanceOf(ForbiddenException);

      await expect(
        service.update('fab-1', { supporterIds: ['tech-2', 'tech-4'] }, techWithoutAssign),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.fabricationOrder.update).not.toHaveBeenCalled();
    });

    it('allows user with fabrication:assign to reassign without needing fabrication:edit', async () => {
      const { service, prisma } = createService();
      await expect(
        service.update('fab-1', { assignedTechnicianId: 'tech-3', note: 'Điều chuyển KTV' }, dispatcherWithAssign),
      ).resolves.toBeDefined();
      expect(prisma.fabricationOrder.update).toHaveBeenCalledTimes(1);
    });

    it('denies technician without fabrication:close from closing or rating acceptance', async () => {
      const { service, prisma } = createService();
      await expect(
        service.update('fab-1', { status: FabricationStatusEnum.CLOSED, acceptanceRating: 'GOOD' }, techWithoutAssign),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.fabricationOrder.update).not.toHaveBeenCalled();
    });

    it('still allows technician with fabrication:edit to update progress notes without changing assignee', async () => {
      const { service, prisma } = createService();
      await expect(
        service.update('fab-1', { resultNotes: 'Hoàn thiện gia công thô' }, techWithoutAssign),
      ).resolves.toBeDefined();
      expect(prisma.fabricationOrder.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('WorkOrdersService.assignExecutor', () => {
    const createWoService = () => {
      const prisma: any = {
        user: {
          findUnique: jest.fn(),
        },
      };
      const service = new WorkOrdersService(prisma, {} as any, { emit: jest.fn() } as any);
      const assignSpy = jest.spyOn(service, 'assign').mockResolvedValue({ id: 'wo-1' } as any);
      return { service, assignSpy };
    };

    it('denies technician in Cơ Điện without work_orders:assign permission', async () => {
      const { service, assignSpy } = createWoService();
      await expect(
        service.assignExecutor('wo-1', { assignedTechnicianId: 'tech-2', expectedVersion: 1 }, techWithoutAssign),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(assignSpy).not.toHaveBeenCalled();
    });

    it('allows user with work_orders:assign regardless of department', async () => {
      const { service, assignSpy } = createWoService();
      await expect(
        service.assignExecutor('wo-1', { assignedTechnicianId: 'tech-2', expectedVersion: 1 }, dispatcherWithAssign),
      ).resolves.toEqual({ id: 'wo-1' });
      expect(assignSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('Route policy separation & AnalyticsPermissionGuard hardening', () => {
    it('separates work_orders:qa_verify from work_orders:close in route policies', () => {
      expect(getRoutePolicy('WorkOrdersController', 'qaVerify')).toEqual({ any: ['work_orders:qa_verify'] });
      expect(getRoutePolicy('WorkOrdersController', 'qaReject')).toEqual({ any: ['work_orders:qa_verify'] });
      expect(getRoutePolicy('WorkOrdersController', 'acceptHandover')).toEqual({ any: ['work_orders:close'] });
    });

    it('blocks inactive ADMIN and preserves customRole/customPermissions on request.user in AnalyticsPermissionGuard', async () => {
      const inactiveAdmin = { id: 'adm-off', name: 'Old Admin', role: 'ADMIN', isActive: false, accessBlocked: false, customRole: null, customPermissions: null };
      const activeUserWithReports = {
        id: 'u-rep',
        name: 'Reporter',
        role: 'USER',
        isActive: true,
        accessBlocked: false,
        department: 'PX1',
        managedDepartments: null,
        customRole: { isActive: true, permissions: '["reports:view"]' },
        customPermissions: null,
      };
      const prisma: any = {
        user: {
          findUnique: jest.fn(async ({ where }: any) => (where.id === 'adm-off' ? inactiveAdmin : activeUserWithReports)),
        },
      };
      const guard = new AnalyticsPermissionGuard(prisma);
      const makeCtx = (req: any): any => ({ switchToHttp: () => ({ getRequest: () => req }) });

      await expect(guard.canActivate(makeCtx({ user: { id: 'adm-off', role: 'ADMIN' }, url: '/api/v1/analytics/kpi' }))).rejects.toBeInstanceOf(ForbiddenException);

      const req: any = { user: { id: 'u-rep', role: 'USER' }, url: '/api/v1/analytics/cost' };
      await expect(guard.canActivate(makeCtx(req))).resolves.toBe(true);
      expect(req.user.customRole).toEqual(activeUserWithReports.customRole);
    });
  });
});
