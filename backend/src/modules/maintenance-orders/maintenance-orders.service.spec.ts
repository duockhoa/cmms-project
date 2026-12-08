import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { MaintenanceOrdersService } from './maintenance-orders.service';

describe('MaintenanceOrdersService', () => {
  const createMockService = () => {
    const mockTx: any = {
      maintenanceOrder: {
        findMany: jest.fn().mockResolvedValue([{ orderCode: 'PM-0002' }]),
        create: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({ id: 'mo-1', version: 1, ...data }),
        ),
        update: jest.fn().mockImplementation(({ data }) =>
          Promise.resolve({ id: 'mo-1', orderCode: 'PM-0003', equipmentId: 'eq-1', ...data }),
        ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue({
          id: 'mo-1',
          orderCode: 'PM-0003',
          equipmentId: 'eq-1',
          scheduleId: 'sched-1',
          status: 'CLOSED',
          version: 2,
          equipment: { id: 'eq-1', name: 'Máy dập viên' },
        }),
      },
      workflowHistory: { create: jest.fn().mockResolvedValue({ id: 'wh-1' }) },
      checklistTemplate: { findUnique: jest.fn().mockResolvedValue(null) },
      checklistExecution: { create: jest.fn().mockResolvedValue({ id: 'ce-1' }) },
      maintenanceExecutionLog: { create: jest.fn().mockResolvedValue({ id: 'log-1' }) },
      maintenanceSchedule: {
        findUnique: jest.fn().mockResolvedValue({ id: 'sched-1', lastCompletedAt: null }),
        update: jest.fn().mockResolvedValue({ id: 'sched-1' }),
      },
    };

    const prisma: any = {
      equipment: { findUnique: jest.fn().mockResolvedValue({ id: 'eq-1', name: 'Máy dập viên' }) },
      maintenanceSchedule: { findUnique: jest.fn().mockResolvedValue(null) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'tech-1', name: 'Nguyễn Văn A' }]) },
      maintenanceOrder: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'mo-1',
          orderCode: 'PM-0003',
          equipmentId: 'eq-1',
          scheduleId: 'sched-1',
          status: 'VERIFIED',
          version: 1,
          assignedTechnicianId: 'tech-1',
          assignedTechnicianIds: ['tech-1'],
          supporterIds: [],
          equipment: { id: 'eq-1', name: 'Máy dập viên' },
        }),
      },
      workflowHistory: { findMany: jest.fn().mockResolvedValue([]) },
      maintenanceWorkSession: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      maintenanceExecutionLog: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn().mockImplementation((fn: any) => fn(mockTx)),
    };

    const equipmentStatusService: any = {
      calculateAndSetStatus: jest.fn().mockResolvedValue('UNDER_MAINTENANCE'),
    };
    const eventEmitter: any = { emit: jest.fn() };
    const notificationsGateway: any = { broadcastDataChange: jest.fn() };

    const service = new MaintenanceOrdersService(
      prisma,
      equipmentStatusService,
      eventEmitter,
      notificationsGateway,
    );

    return { service, prisma, mockTx, equipmentStatusService, eventEmitter, notificationsGateway };
  };

  it('creates MaintenanceOrder with sequential PM-xxxx code and syncs equipment status', async () => {
    const { service, mockTx, equipmentStatusService, notificationsGateway } = createMockService();

    const created = await service.create(
      {
        title: 'Bảo dưỡng định kỳ tháng 12',
        equipmentId: 'eq-1',
        description: 'Kiểm tra bôi trơn, siết bu-lông',
        maintenanceType: 'PREVENTIVE',
      },
      { id: 'admin-1', role: 'ADMIN' },
    );

    expect(created.orderCode).toBe('PM-0003');
    expect(created.status).toBe('PENDING');
    expect(mockTx.workflowHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ entityType: 'MaintenanceOrder', action: 'CREATE' }),
      }),
    );
    expect(equipmentStatusService.calculateAndSetStatus).toHaveBeenCalledWith('eq-1');
    expect(notificationsGateway.broadcastDataChange).toHaveBeenCalledWith(
      expect.objectContaining({ entity: 'MAINTENANCE_ORDER', action: 'CREATED' }),
    );
  });

  it('blocks assign() when user lacks maintenance_orders:assign permission', async () => {
    const { service } = createMockService();
    const techWithoutAssign = {
      id: 'tech-1',
      role: 'TECHNICIAN',
      customRole: { isActive: true, permissions: JSON.stringify(['maintenance_orders:view', 'maintenance_orders:execute']) },
    };

    await expect(
      service.assign('mo-1', { assignedTechnicianId: 'tech-2', expectedVersion: 1 }, techWithoutAssign),
    ).rejects.toThrow(ForbiddenException);
  });

  it('closes VERIFIED MaintenanceOrder and updates linked MaintenanceSchedule.lastCompletedAt', async () => {
    const { service, mockTx, equipmentStatusService } = createMockService();
    const closer = {
      id: 'mgr-1',
      role: 'MANAGER',
      customRole: { isActive: true, permissions: JSON.stringify(['maintenance_orders:view', 'maintenance_orders:close']), dataScope: 'ALL' },
    };

    const closed = await service.close('mo-1', { expectedVersion: 1, comment: 'Hoàn tất GMP' }, closer);

    expect(closed.status).toBe('CLOSED');
    expect(mockTx.maintenanceSchedule.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sched-1' },
        data: expect.objectContaining({ lastCompletedAt: expect.any(Date) }),
      }),
    );
    expect(equipmentStatusService.calculateAndSetStatus).toHaveBeenCalledWith('eq-1');
  });

  it('blocks submitHandover() when there is no completed work session or work log', async () => {
    const { service } = createMockService();

    await expect(
      service.submitHandover(
        'mo-1',
        { expectedVersion: 1, workDone: 'Bàn giao khi chưa làm' },
        { id: 'tech-1', role: 'TECHNICIAN' },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks submitHandover() when an active IN_PROGRESS session is not closed', async () => {
    const { service, prisma } = createMockService();
    prisma.maintenanceWorkSession.findFirst.mockResolvedValueOnce({ id: 'sess-open' });

    await expect(
      service.submitHandover(
        'mo-1',
        { expectedVersion: 1, workDone: 'Bàn giao khi đang mở ca' },
        { id: 'tech-1', role: 'TECHNICIAN' },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
