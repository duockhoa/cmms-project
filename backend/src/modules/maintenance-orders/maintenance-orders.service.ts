import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { WorkOrderStateMachine, WorkOrderStatus } from '../work-orders/work-order-state-machine';
import {
  CreateMaintenanceOrderDto,
  UpdateMaintenanceOrderDto,
  AssignMaintenanceOrderDto,
  StartMaintenanceOrderDto,
  PauseMaintenanceOrderDto,
  ResumeMaintenanceOrderDto,
  CompleteMaintenanceOrderDto,
  CreateMaintenanceExecutionLogDto,
  SubmitMaintenanceHandoverDto,
  AcceptMaintenanceHandoverDto,
  RejectMaintenanceHandoverDto,
  QaVerifyMaintenanceOrderDto,
  QaRejectMaintenanceOrderDto,
  VerifyMaintenanceOrderDto,
  CloseMaintenanceOrderDto,
  CancelMaintenanceOrderDto,
  AddMaintenanceOrderItemDto,
  StartMaintenanceSessionDto,
  StopMaintenanceSessionDto,
} from './dto/maintenance-orders.dto';
import { EquipmentStatusService } from '../equipment/equipment-status.service';
import { NotificationEvents } from '../notifications/events/notification-events.constants';
import { MaintenanceOrderStatusChangedEvent } from '../notifications/events/maintenance-order.events';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { buildMaintenanceOrderScopeWhere } from '../../common/utils/data-scope.helper';
import { hasPermission } from '../../common/utils/rbac.helper';

const VALID_MAINTENANCE_TYPES = new Set(['PREVENTIVE', 'INSPECTION', 'CALIBRATION', 'ADHOC']);

@Injectable()
export class MaintenanceOrdersService {
  constructor(
    private prisma: PrismaService,
    private equipmentStatusService: EquipmentStatusService,
    private eventEmitter: EventEmitter2,
    private notificationsGateway: NotificationsGateway,
  ) {}

  private normalizeMaintenanceType(raw?: string): string {
    if (!raw) return 'PREVENTIVE';
    const upper = raw.trim().toUpperCase();
    return VALID_MAINTENANCE_TYPES.has(upper) ? upper : 'PREVENTIVE';
  }

  private async generateOrderCode(tx: any): Promise<string> {
    const existing = await tx.maintenanceOrder.findMany({
      where: { orderCode: { startsWith: 'PM-' } },
      select: { orderCode: true },
    });
    let maxNum = 0;
    for (const row of existing) {
      const m = /^PM-(\d+)$/.exec(row.orderCode);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `PM-${String(maxNum + 1).padStart(4, '0')}`;
  }

  private isAssignedToUser(order: any, userId: string): boolean {
    if (!order || !userId) return false;
    if (order.assignedTechnicianId === userId) return true;
    const assignedIds = Array.isArray(order.assignedTechnicianIds) ? order.assignedTechnicianIds : [];
    const supporterIds = Array.isArray(order.supporterIds) ? order.supporterIds : [];
    return assignedIds.includes(userId) || supporterIds.includes(userId);
  }

  private async hydrateUsersOnOrders(orders: any[]): Promise<any[]> {
    const userIds = new Set<string>();
    for (const o of orders) {
      if (o.assignedTechnicianId) userIds.add(o.assignedTechnicianId);
      if (Array.isArray(o.assignedTechnicianIds)) {
        for (const id of o.assignedTechnicianIds) if (typeof id === 'string') userIds.add(id);
      }
      if (Array.isArray(o.supporterIds)) {
        for (const id of o.supporterIds) if (typeof id === 'string') userIds.add(id);
      }
    }
    if (userIds.size === 0) return orders;
    const users = await this.prisma.user.findMany({
      where: { id: { in: Array.from(userIds) } },
      select: { id: true, name: true, email: true, department: true, avatar: true, role: true },
    });
    const map = new Map(users.map((u) => [u.id, u]));
    return orders.map((o) => ({
      ...o,
      assignedTechnicians: (Array.isArray(o.assignedTechnicianIds) ? o.assignedTechnicianIds : [])
        .map((id: string) => map.get(id))
        .filter(Boolean),
      supporters: (Array.isArray(o.supporterIds) ? o.supporterIds : [])
        .map((id: string) => map.get(id))
        .filter(Boolean),
    }));
  }

  async findAll(
    filters?: {
      status?: string;
      priority?: string;
      search?: string;
      equipmentId?: string;
      scheduleId?: string;
      maintenanceType?: string;
      technicianId?: string;
      page?: string;
      limit?: string;
    },
    actor?: any,
  ) {
    const andConditions: any[] = [];
    const scopeWhere = buildMaintenanceOrderScopeWhere(actor);
    if (Object.keys(scopeWhere).length > 0) {
      andConditions.push(scopeWhere);
    }

    if (filters?.status && filters.status !== 'ALL') {
      if (filters.status.includes(',')) {
        andConditions.push({ status: { in: filters.status.split(',').map((s) => s.trim()) } });
      } else {
        andConditions.push({ status: filters.status });
      }
    }
    if (filters?.priority && filters.priority !== 'ALL') {
      andConditions.push({ priority: filters.priority });
    }
    if (filters?.equipmentId) {
      andConditions.push({ equipmentId: filters.equipmentId });
    }
    if (filters?.scheduleId) {
      andConditions.push({ scheduleId: filters.scheduleId });
    }
    if (filters?.maintenanceType && filters.maintenanceType !== 'ALL') {
      andConditions.push({ maintenanceType: filters.maintenanceType.toUpperCase() });
    }
    if (filters?.technicianId) {
      andConditions.push({
        OR: [
          { assignedTechnicianId: filters.technicianId },
          { assignedTechnicianIds: { array_contains: filters.technicianId } },
          { supporterIds: { array_contains: filters.technicianId } },
        ],
      });
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim();
      andConditions.push({
        OR: [
          { orderCode: { contains: q } },
          { title: { contains: q } },
          { description: { contains: q } },
          { technicianName: { contains: q } },
          { equipment: { name: { contains: q } } },
          { equipment: { code: { contains: q } } },
        ],
      });
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    const include = {
      equipment: {
        select: { id: true, code: true, name: true, location: true, department: true, category: true, status: true },
      },
      functionalUnit: { select: { id: true, code: true, name: true } },
      schedule: { select: { id: true, scheduleCode: true, title: true, frequencyType: true, frequencyInterval: true } },
      assignedTechnician: { select: { id: true, name: true, email: true, department: true, avatar: true } },
      items: { include: { inventoryItem: { select: { id: true, itemCode: true, name: true, unit: true } } } },
      checklistExecutions: {
        orderBy: { startedAt: 'desc' as const },
        select: { id: true, status: true, result: true, completedAt: true, _count: { select: { items: true } } },
      },
      _count: {
        select: { items: true, executionLogs: true, workSessions: true, checklistExecutions: true },
      },
    };

    const pageNum = filters?.page ? Math.max(1, parseInt(filters.page, 10) || 1) : null;
    const limitNum = filters?.limit ? Math.min(200, Math.max(1, parseInt(filters.limit, 10) || 20)) : null;

    if (pageNum && limitNum) {
      const [total, rows] = await Promise.all([
        this.prisma.maintenanceOrder.count({ where }),
        this.prisma.maintenanceOrder.findMany({
          where,
          include,
          orderBy: [{ createdAt: 'desc' }],
          skip: (pageNum - 1) * limitNum,
          take: limitNum,
        }),
      ]);
      const hydrated = await this.hydrateUsersOnOrders(rows);
      return {
        data: hydrated,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      };
    }

    const rows = await this.prisma.maintenanceOrder.findMany({
      where,
      include,
      orderBy: [{ createdAt: 'desc' }],
    });
    return this.hydrateUsersOnOrders(rows);
  }

  async findOne(id: string, actor?: any) {
    const scopeWhere = buildMaintenanceOrderScopeWhere(actor);
    const where: any = Object.keys(scopeWhere).length > 0 ? { AND: [{ id }, scopeWhere] } : { id };

    const order = await this.prisma.maintenanceOrder.findFirst({
      where,
      include: {
        equipment: true,
        functionalUnit: true,
        schedule: true,
        assignedTechnician: { select: { id: true, name: true, email: true, department: true, avatar: true, role: true } },
        watcher: { select: { id: true, name: true, email: true, department: true } },
        items: { include: { inventoryItem: true } },
        checklistExecutions: {
          orderBy: { startedAt: 'desc' },
          include: {
            executedBy: { select: { id: true, name: true, email: true } },
            items: { orderBy: { itemIndex: 'asc' } },
          },
        },
        executionLogs: {
          orderBy: { recordedAt: 'desc' },
          include: {
            performedBy: { select: { id: true, name: true, email: true, department: true, role: true } },
            attachments: { where: { isDeleted: false } },
          },
        },
        workSessions: {
          orderBy: { startedAt: 'desc' },
          include: {
            user: { select: { id: true, name: true, email: true, department: true, avatar: true } },
          },
        },
        attachments: { where: { isDeleted: false }, orderBy: { createdAt: 'desc' } },
        transactions: {
          orderBy: { createdAt: 'desc' },
          include: { inventoryItem: true, actedBy: { select: { id: true, name: true } } },
        },
      },
    });

    if (!order) {
      throw new NotFoundException(`Không tìm thấy phiếu bảo trì với ID ${id}`);
    }

    const workflowHistory = await this.prisma.workflowHistory.findMany({
      where: { entityType: 'MaintenanceOrder', entityId: order.id },
      orderBy: { createdAt: 'desc' },
      include: { actedBy: { select: { id: true, name: true, email: true, role: true } } },
    });

    const [hydrated] = await this.hydrateUsersOnOrders([order]);
    return {
      ...hydrated,
      workflowHistory,
    };
  }

  async findByEquipmentQr(qrToken: string, actorId?: string, scanMethod = 'QR_SCAN') {
    const equipment = await this.prisma.equipment.findFirst({
      where: {
        OR: [{ id: qrToken }, { code: qrToken }, { oldCode: qrToken }],
      },
    });
    if (!equipment) {
      throw new NotFoundException(`Không tìm thấy thiết bị với mã QR "${qrToken}"`);
    }

    const activeOrders = await this.prisma.maintenanceOrder.findMany({
      where: {
        equipmentId: equipment.id,
        status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'INSPECTION'] },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        equipment: true,
        schedule: true,
        assignedTechnician: { select: { id: true, name: true, department: true } },
      },
    });

    return {
      equipment,
      scanMethod,
      scannedById: actorId || null,
      maintenanceOrders: activeOrders,
      activeOrder: activeOrders[0] || null,
    };
  }

  async create(dto: CreateMaintenanceOrderDto, actor?: any) {
    const equipment = await this.prisma.equipment.findUnique({ where: { id: dto.equipmentId } });
    if (!equipment) {
      throw new NotFoundException('Thiết bị không tồn tại');
    }

    let schedule: any = null;
    if (dto.scheduleId) {
      schedule = await this.prisma.maintenanceSchedule.findUnique({ where: { id: dto.scheduleId } });
      if (!schedule) {
        throw new NotFoundException('Lịch bảo trì không tồn tại');
      }
    }

    const assignedIds = Array.from(
      new Set([
        ...(dto.assignedTechnicianId ? [dto.assignedTechnicianId] : []),
        ...(Array.isArray(dto.assignedTechnicianIds) ? dto.assignedTechnicianIds : []),
      ].filter(Boolean)),
    );
    const primaryTechId = assignedIds[0] || null;
    let techName = dto.technicianName || null;

    if (primaryTechId && !techName) {
      const users = await this.prisma.user.findMany({
        where: { id: { in: assignedIds } },
        select: { id: true, name: true },
      });
      techName = users.map((u) => u.name).join(', ') || null;
    }

    const initialStatus: WorkOrderStatus = primaryTechId ? 'ASSIGNED' : 'PENDING';
    const maintenanceType = this.normalizeMaintenanceType(
      dto.maintenanceType || (dto.scheduleId ? 'PREVENTIVE' : 'ADHOC'),
    );

    const created = await this.prisma.$transaction(async (tx) => {
      const orderCode = await this.generateOrderCode(tx);

      const order = await tx.maintenanceOrder.create({
        data: {
          orderCode,
          equipmentId: dto.equipmentId,
          functionalUnitId: dto.functionalUnitId || null,
          scheduleId: dto.scheduleId || null,
          scheduledDueDate: dto.scheduledDueDate ? new Date(dto.scheduledDueDate) : null,
          maintenanceType,
          title: dto.title.trim(),
          description: dto.description.trim(),
          priority: (dto.priority || 'MEDIUM').toUpperCase(),
          status: initialStatus,
          technicianName: techName,
          assignedTechnicianId: primaryTechId,
          assignedTechnicianIds: assignedIds.length > 0 ? assignedIds : undefined,
          supporterIds: Array.isArray(dto.supporterIds) && dto.supporterIds.length > 0 ? dto.supporterIds : undefined,
          plannedStartDate: dto.plannedStartDate ? new Date(dto.plannedStartDate) : null,
          plannedEndDate: dto.plannedEndDate ? new Date(dto.plannedEndDate) : null,
        },
        include: {
          equipment: true,
          schedule: true,
          assignedTechnician: { select: { id: true, name: true, email: true, department: true } },
        },
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'MaintenanceOrder',
          entityId: order.id,
          fromStatus: 'NONE',
          toStatus: initialStatus,
          action: 'CREATE',
          comment: `Tạo phiếu bảo trì ${orderCode}${schedule ? ` từ lịch ${schedule.scheduleCode}` : ''}`,
          actedById: actor?.id || null,
        },
      });

      // Tự động khởi tạo ChecklistExecution nếu có template hoặc lịch có checklistJson
      let checklistTexts: string[] = [];
      if (dto.checklistTemplateId) {
        const template = await tx.checklistTemplate.findUnique({
          where: { id: dto.checklistTemplateId },
          include: { items: { orderBy: { itemIndex: 'asc' } } },
        });
        if (template) {
          checklistTexts = template.items.map((i) => i.itemText);
        }
      } else if (schedule?.checklistJson) {
        try {
          const parsed = JSON.parse(schedule.checklistJson);
          if (Array.isArray(parsed)) {
            checklistTexts = parsed
              .map((item: any) => (typeof item === 'string' ? item : item?.itemText || item?.title || ''))
              .filter(Boolean);
          }
        } catch {
          // ignore malformed JSON
        }
      }

      if (checklistTexts.length > 0) {
        await tx.checklistExecution.create({
          data: {
            maintenanceOrderId: order.id,
            status: 'DRAFT',
            items: {
              create: checklistTexts.map((text, idx) => ({
                itemIndex: idx + 1,
                itemText: text,
                status: 'NOT_CHECKED',
              })),
            },
          },
        });
      }

      return order;
    });

    await this.equipmentStatusService.calculateAndSetStatus(created.equipmentId);
    this.notificationsGateway.broadcastDataChange({ entity: 'MAINTENANCE_ORDER', action: 'CREATED', id: created.id });
    if (primaryTechId) {
      this.eventEmitter.emit(
        NotificationEvents.MAINTENANCE_ORDER_STATUS_CHANGED,
        new MaintenanceOrderStatusChangedEvent(
          created,
          'ASSIGN',
          initialStatus,
          actor ? { id: actor.id, role: actor.role } : undefined,
        ),
      );
    }

    return created;
  }

  async update(id: string, dto: UpdateMaintenanceOrderDto, actor?: any) {
    const existing = await this.findOne(id, actor);
    if (['CLOSED', 'CANCELLED'].includes(existing.status)) {
      throw new ConflictException('Không thể chỉnh sửa phiếu bảo trì đã đóng hoặc đã hủy.');
    }

    const updated = await this.prisma.maintenanceOrder.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority.toUpperCase() } : {}),
        ...(dto.maintenanceType !== undefined
          ? { maintenanceType: this.normalizeMaintenanceType(dto.maintenanceType) }
          : {}),
        ...(dto.functionalUnitId !== undefined ? { functionalUnitId: dto.functionalUnitId || null } : {}),
        ...(dto.plannedStartDate !== undefined
          ? { plannedStartDate: dto.plannedStartDate ? new Date(dto.plannedStartDate) : null }
          : {}),
        ...(dto.plannedEndDate !== undefined
          ? { plannedEndDate: dto.plannedEndDate ? new Date(dto.plannedEndDate) : null }
          : {}),
        ...(dto.summary !== undefined ? { summary: dto.summary } : {}),
        ...(dto.recommendations !== undefined ? { recommendations: dto.recommendations } : {}),
        version: { increment: 1 },
      },
      include: { equipment: true, schedule: true, assignedTechnician: true },
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'MAINTENANCE_ORDER', action: 'UPDATED', id });
    return updated;
  }

  async assign(id: string, dto: AssignMaintenanceOrderDto, actor?: any) {
    if (actor && !hasPermission(actor, 'maintenance_orders:assign')) {
      throw new ForbiddenException('Bạn không có quyền phân công kỹ thuật viên cho phiếu bảo trì.');
    }

    const existing = await this.findOne(id, actor);
    if (existing.version !== dto.expectedVersion) {
      throw new ConflictException('Dữ liệu phiếu bảo trì đã thay đổi, vui lòng tải lại trang.');
    }
    if (['CLOSED', 'CANCELLED'].includes(existing.status)) {
      throw new ConflictException('Không thể phân công phiếu bảo trì đã đóng hoặc đã hủy.');
    }

    const assignedIds = Array.from(
      new Set([
        ...(dto.assignedTechnicianId ? [dto.assignedTechnicianId] : []),
        ...(Array.isArray(dto.assignedTechnicianIds) ? dto.assignedTechnicianIds : []),
      ].filter(Boolean)),
    );
    const primaryTechId = assignedIds[0] || null;
    const supporterIds = Array.isArray(dto.supporterIds) ? Array.from(new Set(dto.supporterIds.filter(Boolean))) : [];

    let techName = dto.technicianName || null;
    if (assignedIds.length > 0) {
      const users = await this.prisma.user.findMany({
        where: { id: { in: assignedIds } },
        select: { id: true, name: true },
      });
      techName = users.map((u) => u.name).join(', ') || techName;
    }

    const targetStatus: WorkOrderStatus = existing.status === 'PENDING' && primaryTechId ? 'ASSIGNED' : (existing.status as WorkOrderStatus);
    WorkOrderStateMachine.assertTransition(existing.status as WorkOrderStatus, targetStatus);

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.maintenanceOrder.update({
        where: { id, version: dto.expectedVersion },
        data: {
          status: targetStatus,
          assignedTechnicianId: primaryTechId,
          assignedTechnicianIds: assignedIds.length > 0 ? assignedIds : [],
          supporterIds,
          technicianName: techName,
          version: { increment: 1 },
        },
        include: { equipment: true, schedule: true, assignedTechnician: true },
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'MaintenanceOrder',
          entityId: id,
          fromStatus: existing.status,
          toStatus: targetStatus,
          action: 'ASSIGN',
          comment: techName ? `Phân công kỹ thuật viên: ${techName}` : 'Cập nhật phân công nhân sự bảo trì',
          actedById: actor?.id || null,
        },
      });

      return res;
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'MAINTENANCE_ORDER', action: 'UPDATED', id });
    this.eventEmitter.emit(
      NotificationEvents.MAINTENANCE_ORDER_STATUS_CHANGED,
      new MaintenanceOrderStatusChangedEvent(
        updated,
        'ASSIGN',
        targetStatus,
        actor ? { id: actor.id, role: actor.role } : undefined,
      ),
    );
    return updated;
  }

  private async transitionStatus(
    id: string,
    targetStatus: WorkOrderStatus,
    expectedVersion: number,
    actionName: string,
    actor: any,
    options?: {
      comment?: string;
      reason?: string;
      extraData?: Record<string, any>;
      executionLog?: {
        actionType: any;
        content: string;
        pauseReason?: string;
        workDone?: string;
        equipmentStatusAfter?: string;
        testResult?: string;
        conclusion?: string;
        recommendations?: string;
      };
      onTx?: (tx: any, existing: any, updated: any) => Promise<void>;
    },
  ) {
    const existing = await this.findOne(id, actor);
    if (existing.version !== expectedVersion) {
      throw new ConflictException('Dữ liệu phiếu bảo trì đã bị thay đổi bởi người khác, vui lòng tải lại.');
    }

    WorkOrderStateMachine.assertTransition(existing.status as WorkOrderStatus, targetStatus);

    const updated = await this.prisma.$transaction(async (tx) => {
      const updateResult = await tx.maintenanceOrder.updateMany({
        where: { id, version: expectedVersion },
        data: {
          status: targetStatus,
          ...(options?.extraData || {}),
          version: { increment: 1 },
        },
      });
      if (updateResult.count === 0) {
        throw new ConflictException('Xung đột phiên bản (optimistic lock). Vui lòng thử lại.');
      }

      const fresh = await tx.maintenanceOrder.findUnique({
        where: { id },
        include: {
          equipment: true,
          schedule: true,
          assignedTechnician: true,
          items: { include: { inventoryItem: true } },
        },
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'MaintenanceOrder',
          entityId: id,
          fromStatus: existing.status,
          toStatus: targetStatus,
          action: actionName,
          comment: options?.comment || options?.reason || null,
          actedById: actor?.id || null,
        },
      });

      if (options?.executionLog && actor?.id) {
        await tx.maintenanceExecutionLog.create({
          data: {
            maintenanceOrderId: id,
            equipmentId: existing.equipmentId,
            performedById: actor.id,
            performerUnitType: 'MAINTENANCE',
            performerDepartmentNameSnapshot: actor.department || null,
            actionType: options.executionLog.actionType,
            content: options.executionLog.content,
            pauseReason: options.executionLog.pauseReason || null,
            workDone: options.executionLog.workDone || null,
            equipmentStatusAfter: options.executionLog.equipmentStatusAfter || null,
            testResult: options.executionLog.testResult || null,
            conclusion: options.executionLog.conclusion || null,
            recommendations: options.executionLog.recommendations || null,
          },
        });
      }

      if (options?.onTx) {
        await options.onTx(tx, existing, fresh);
      }

      return fresh;
    });

    await this.equipmentStatusService.calculateAndSetStatus(existing.equipmentId);
    this.notificationsGateway.broadcastDataChange({ entity: 'MAINTENANCE_ORDER', action: 'UPDATED', id });
    this.eventEmitter.emit(
      NotificationEvents.MAINTENANCE_ORDER_STATUS_CHANGED,
      new MaintenanceOrderStatusChangedEvent(
        updated,
        actionName,
        targetStatus,
        actor ? { id: actor.id, role: actor.role } : undefined,
        options?.comment,
        options?.reason,
      ),
    );
    return updated;
  }

  async start(id: string, dto: StartMaintenanceOrderDto, actor?: any) {
    return this.transitionStatus(id, 'IN_PROGRESS', dto.expectedVersion, 'START', actor, {
      comment: 'Bắt đầu thực hiện bảo trì',
      extraData: { actualStartDate: new Date() },
      executionLog: {
        actionType: 'START',
        content: 'Bắt đầu thực hiện công việc bảo trì thiết bị.',
      },
    });
  }

  async pause(id: string, dto: PauseMaintenanceOrderDto, actor?: any) {
    return this.transitionStatus(id, 'ON_HOLD', dto.expectedVersion, 'PAUSE', actor, {
      reason: dto.reason,
      executionLog: {
        actionType: 'PAUSE',
        content: `Tạm dừng bảo trì: ${dto.reason}`,
        pauseReason: dto.reason,
      },
      onTx: async (tx, existing) => {
        const now = new Date();
        const activeSessions = await tx.maintenanceWorkSession.findMany({
          where: { maintenanceOrderId: existing.id, status: 'IN_PROGRESS' },
        });
        for (const session of activeSessions) {
          const mins = Math.max(1, Math.round((now.getTime() - new Date(session.startedAt).getTime()) / 60000));
          const hrs = Number((mins / 60).toFixed(2));
          await tx.maintenanceWorkSession.update({
            where: { id: session.id },
            data: {
              endedAt: now,
              durationMinutes: mins,
              durationHours: hrs,
              status: 'COMPLETED',
              resultNotes: session.resultNotes || `Tạm dừng bảo trì: ${dto.reason}`,
            },
          });
        }
        if (activeSessions.length > 0) {
          const allSessions = await tx.maintenanceWorkSession.findMany({
            where: { maintenanceOrderId: existing.id, durationHours: { not: null } },
            select: { durationHours: true },
          });
          const totalHours = Number(
            allSessions.reduce((acc: number, s: any) => acc + (Number(s.durationHours) || 0), 0).toFixed(2),
          );
          await tx.maintenanceOrder.update({
            where: { id: existing.id },
            data: { actualHours: totalHours },
          });
        }
      },
    });
  }

  async resume(id: string, dto: ResumeMaintenanceOrderDto, actor?: any) {
    return this.transitionStatus(id, 'IN_PROGRESS', dto.expectedVersion, 'RESUME', actor, {
      comment: 'Tiếp tục thực hiện bảo trì',
      executionLog: {
        actionType: 'RESUME',
        content: 'Tiếp tục thực hiện công việc bảo trì.',
      },
    });
  }

  private async autoCloseSessionsAndDeductStock(tx: any, existing: any, actorId?: string) {
    const now = new Date();
    // Auto-close any active sessions
    const activeSessions = await tx.maintenanceWorkSession.findMany({
      where: { maintenanceOrderId: existing.id, status: 'IN_PROGRESS' },
    });
    for (const session of activeSessions) {
      const mins = Math.max(1, Math.round((now.getTime() - new Date(session.startedAt).getTime()) / 60000));
      const hrs = Number((mins / 60).toFixed(2));
      await tx.maintenanceWorkSession.update({
        where: { id: session.id },
        data: {
          endedAt: now,
          durationMinutes: mins,
          durationHours: hrs,
          status: 'AUTO_CLOSED',
          resultNotes: session.resultNotes || 'Tự động chốt ca khi hoàn thành phiếu bảo trì.',
        },
      });
    }

    // Recalculate actualHours
    const allSessions = await tx.maintenanceWorkSession.findMany({
      where: { maintenanceOrderId: existing.id, durationHours: { not: null } },
      select: { durationHours: true },
    });
    const totalHours = Number(
      allSessions.reduce((acc: number, s: any) => acc + (Number(s.durationHours) || 0), 0).toFixed(2),
    );
    if (totalHours > 0) {
      await tx.maintenanceOrder.update({
        where: { id: existing.id },
        data: { actualHours: totalHours },
      });
    }

    // Deduct stock idempotently for items not yet issued
    const items = await tx.maintenanceOrderItem.findMany({
      where: { maintenanceOrderId: existing.id },
      include: { inventoryItem: true },
    });

    for (const item of items) {
      const issueKey = `MO_ISSUE_${existing.id}_${item.id}`;
      const existingTx = await tx.inventoryTransaction.findUnique({ where: { issueKey } });
      if (existingTx) continue;

      const inv = await tx.inventoryItem.findUnique({ where: { id: item.inventoryItemId } });
      if (!inv) continue;

      const qtyBefore = inv.quantity;
      const qtyAfter = Math.max(0, qtyBefore - item.quantity);

      await tx.inventoryItem.update({
        where: { id: inv.id },
        data: { quantity: qtyAfter, version: { increment: 1 } },
      });

      await tx.inventoryTransaction.create({
        data: {
          inventoryItemId: inv.id,
          maintenanceOrderId: existing.id,
          maintenanceOrderItemId: item.id,
          transactionType: 'ISSUE',
          quantity: item.quantity,
          unitPrice: item.unitPrice || inv.unitPrice,
          totalAmount: item.quantity * (item.unitPrice || inv.unitPrice),
          quantityBefore: qtyBefore,
          quantityAfter: qtyAfter,
          reason: `Xuất vật tư cho phiếu bảo trì ${existing.orderCode}`,
          reference: `MaintenanceOrder complete: ${existing.orderCode}`,
          referenceCode: existing.orderCode,
          actedById: actorId || null,
          issueKey,
        },
      });
    }
  }

  private async assertReadyForCompletionOrHandover(maintenanceOrderId: string) {
    const openSession = await this.prisma.maintenanceWorkSession.findFirst({
      where: { maintenanceOrderId, status: 'IN_PROGRESS' },
      select: { id: true },
    });
    if (openSession) {
      throw new BadRequestException(
        'Vui lòng bấm Chốt phiên làm việc để chốt giờ làm trước khi gửi bàn giao.',
      );
    }

    const [completedSession, manualWorkLog] = await Promise.all([
      this.prisma.maintenanceWorkSession.findFirst({
        where: {
          maintenanceOrderId,
          status: { in: ['COMPLETED', 'AUTO_CLOSED'] },
        },
        select: { id: true },
      }),
      this.prisma.maintenanceExecutionLog.findFirst({
        where: {
          maintenanceOrderId,
          actionType: 'LOG',
        },
        select: { id: true },
      }),
    ]);

    if (!completedSession && !manualWorkLog) {
      throw new BadRequestException(
        'Chưa có ghi nhận bảo trì nào. Vui lòng bấm "Bắt đầu" và "Chốt phiên" làm việc (hoặc thêm nhật ký bảo trì) trước khi bàn giao.',
      );
    }
  }

  async complete(id: string, dto: CompleteMaintenanceOrderDto, actor?: any) {
    await this.assertReadyForCompletionOrHandover(id);
    const now = new Date();
    return this.transitionStatus(id, 'COMPLETED', dto.expectedVersion, 'COMPLETE', actor, {
      comment: dto.workDone || dto.summary || 'Hoàn thành công việc bảo trì',
      extraData: {
        actualEndDate: now,
        completedAt: now,
        ...(dto.summary || dto.workDone ? { summary: dto.summary || dto.workDone } : {}),
        ...(dto.recommendation ? { recommendations: dto.recommendation } : {}),
      },
      executionLog: {
        actionType: 'COMPLETE',
        content: dto.workDone || dto.summary || 'Hoàn thành bảo trì, chờ bàn giao nghiệm thu.',
        workDone: dto.workDone || dto.summary,
        equipmentStatusAfter: dto.equipmentStatusAfter,
        testResult: dto.testResult,
        conclusion: dto.conclusion,
        recommendations: dto.recommendation,
      },
      onTx: async (tx, existing) => {
        await this.autoCloseSessionsAndDeductStock(tx, existing, actor?.id);
      },
    });
  }

  async submitHandover(id: string, dto: SubmitMaintenanceHandoverDto, actor?: any) {
    await this.assertReadyForCompletionOrHandover(id);
    const now = new Date();
    return this.transitionStatus(id, 'COMPLETED', dto.expectedVersion, 'HANDOVER_SUBMIT', actor, {
      comment: dto.workDone,
      extraData: {
        actualEndDate: now,
        completedAt: now,
        summary: dto.workDone,
        ...(dto.recommendations ? { recommendations: dto.recommendations } : {}),
      },
      executionLog: {
        actionType: 'COMPLETE',
        content: dto.workDone,
        workDone: dto.workDone,
        equipmentStatusAfter: dto.equipmentStatusAfter,
        testResult: dto.testResult,
        conclusion: dto.conclusion,
        recommendations: dto.recommendations,
      },
      onTx: async (tx, existing) => {
        await this.autoCloseSessionsAndDeductStock(tx, existing, actor?.id);
      },
    });
  }

  async acceptHandover(id: string, dto: AcceptMaintenanceHandoverDto, actor?: any) {
    return this.transitionStatus(id, 'INSPECTION', dto.expectedVersion, 'HANDOVER_ACCEPT', actor, {
      comment: dto.comment || 'Xưởng đã nghiệm thu bàn giao thiết bị sau bảo trì, chuyển QA thẩm định GMP.',
      executionLog: {
        actionType: 'HANDOVER_ACCEPT',
        content: dto.comment || 'Xưởng chấp nhận bàn giao thiết bị sau bảo trì.',
      },
    });
  }

  async rejectHandover(id: string, dto: RejectMaintenanceHandoverDto, actor?: any) {
    return this.transitionStatus(id, 'IN_PROGRESS', dto.expectedVersion, 'HANDOVER_REJECT', actor, {
      reason: dto.reason,
      executionLog: {
        actionType: 'HANDOVER_REJECT',
        content: `Từ chối bàn giao: ${dto.reason}`,
      },
    });
  }

  async qaVerify(id: string, dto: QaVerifyMaintenanceOrderDto, actor?: any) {
    return this.transitionStatus(id, 'VERIFIED', dto.expectedVersion, 'QA_VERIFY', actor, {
      comment: dto.comment || 'QA xác nhận hồ sơ bảo trì đạt yêu cầu GMP.',
      extraData: { verifiedAt: new Date() },
      executionLog: {
        actionType: 'HANDOVER_ACCEPT',
        content: dto.comment || 'QA xác nhận đạt yêu cầu GMP.',
      },
    });
  }

  async qaReject(id: string, dto: QaRejectMaintenanceOrderDto, actor?: any) {
    return this.transitionStatus(id, 'IN_PROGRESS', dto.expectedVersion, 'QA_REJECT', actor, {
      reason: dto.reason,
      executionLog: {
        actionType: 'HANDOVER_REJECT',
        content: `QA yêu cầu khắc phục lại: ${dto.reason}`,
      },
    });
  }

  async verify(id: string, dto: VerifyMaintenanceOrderDto, actor?: any) {
    return this.transitionStatus(id, 'VERIFIED', dto.expectedVersion, 'VERIFY', actor, {
      comment: dto.comment || 'Xác minh hoàn thành phiếu bảo trì.',
      extraData: { verifiedAt: new Date() },
    });
  }

  async close(id: string, dto: CloseMaintenanceOrderDto, actor?: any) {
    const now = new Date();
    return this.transitionStatus(id, 'CLOSED', dto.expectedVersion, 'CLOSE', actor, {
      comment: dto.comment || 'Đóng phiếu bảo trì.',
      extraData: { closedAt: now },
      onTx: async (tx, existing) => {
        if (existing.scheduleId) {
          const schedule = await tx.maintenanceSchedule.findUnique({ where: { id: existing.scheduleId } });
          if (schedule && (!schedule.lastCompletedAt || now > new Date(schedule.lastCompletedAt))) {
            await tx.maintenanceSchedule.update({
              where: { id: existing.scheduleId },
              data: { lastCompletedAt: now },
            });
          }
        }
      },
    });
  }

  async cancel(id: string, dto: CancelMaintenanceOrderDto, actor?: any) {
    return this.transitionStatus(id, 'CANCELLED', dto.expectedVersion, 'CANCEL', actor, {
      reason: dto.reason,
      onTx: async (tx, existing) => {
        if (existing.scheduleId) {
          await tx.scheduleHistory.create({
            data: {
              scheduleId: existing.scheduleId,
              maintenanceOrderId: existing.id,
              action: 'CANCEL_MAINTENANCE_ORDER',
              reason: dto.reason,
              actedById: actor?.id || null,
            },
          });
        }
      },
    });
  }

  async addItem(id: string, dto: AddMaintenanceOrderItemDto, actor?: any) {
    const order = await this.findOne(id, actor);
    if (['CLOSED', 'CANCELLED'].includes(order.status)) {
      throw new ConflictException('Không thể thêm vật tư vào phiếu bảo trì đã đóng hoặc đã hủy.');
    }

    const inv = await this.prisma.inventoryItem.findUnique({ where: { id: dto.inventoryItemId } });
    if (!inv) {
      throw new NotFoundException('Vật tư không tồn tại trong kho.');
    }

    const createdItem = await this.prisma.$transaction(async (tx) => {
      const item = await tx.maintenanceOrderItem.create({
        data: {
          maintenanceOrderId: id,
          inventoryItemId: dto.inventoryItemId,
          quantity: dto.quantity,
          unitPrice: inv.unitPrice || 0,
        },
        include: { inventoryItem: true },
      });

      const allItems = await tx.maintenanceOrderItem.findMany({ where: { maintenanceOrderId: id } });
      const totalCost = allItems.reduce((sum, i) => sum + i.quantity * (i.unitPrice || 0), 0);
      await tx.maintenanceOrder.update({
        where: { id },
        data: { totalCost, version: { increment: 1 } },
      });

      return item;
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'MAINTENANCE_ORDER', action: 'UPDATED', id });
    return createdItem;
  }

  // ==================== EXECUTION LOGS ====================

  async getExecutionLogs(id: string, actor?: any) {
    await this.findOne(id, actor);
    return this.prisma.maintenanceExecutionLog.findMany({
      where: { maintenanceOrderId: id },
      orderBy: { recordedAt: 'desc' },
      include: {
        performedBy: { select: { id: true, name: true, email: true, department: true, role: true } },
        attachments: { where: { isDeleted: false } },
      },
    });
  }

  async createExecutionLog(id: string, dto: CreateMaintenanceExecutionLogDto, actorId: string, actor?: any) {
    const order = await this.findOne(id, actor);
    const user = await this.prisma.user.findUnique({ where: { id: actorId } });

    const allowedActionTypes = new Set([
      'START',
      'LOG',
      'PAUSE',
      'RESUME',
      'ESCALATE',
      'COMPLETE',
      'HANDOVER_SUBMIT',
      'HANDOVER_ACCEPT',
      'HANDOVER_REJECT',
      'CORRECTION',
    ]);
    const actionType = dto.actionType && allowedActionTypes.has(dto.actionType) ? (dto.actionType as any) : 'LOG';

    const log = await this.prisma.maintenanceExecutionLog.create({
      data: {
        maintenanceOrderId: order.id,
        equipmentId: order.equipmentId,
        performedById: actorId,
        performerUnitType: 'MAINTENANCE',
        performerDepartmentNameSnapshot: user?.department || null,
        actionType,
        content: dto.content.trim(),
        result: dto.result || null,
        notes: dto.notes || null,
        pauseReason: dto.pauseReason || null,
        workDone: dto.workDone || null,
        equipmentStatusAfter: dto.equipmentStatusAfter || null,
        testResult: dto.testResult || null,
        conclusion: dto.conclusion || null,
        recommendations: dto.recommendations || null,
        adjustedLogId: dto.adjustedLogId || null,
        adjustmentReason: dto.adjustmentReason || null,
      },
      include: {
        performedBy: { select: { id: true, name: true, email: true, department: true, role: true } },
        attachments: true,
      },
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'MAINTENANCE_ORDER', action: 'UPDATED', id });
    return log;
  }

  // ==================== WORK SESSIONS ====================

  async getActiveSession(id: string, userId: string, actor?: any) {
    await this.findOne(id, actor);
    return this.prisma.maintenanceWorkSession.findFirst({
      where: { maintenanceOrderId: id, userId, status: 'IN_PROGRESS' },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
  }

  async getWorkSessions(id: string, actor?: any) {
    await this.findOne(id, actor);
    return this.prisma.maintenanceWorkSession.findMany({
      where: { maintenanceOrderId: id },
      orderBy: { startedAt: 'desc' },
      include: { user: { select: { id: true, name: true, email: true, department: true, avatar: true } } },
    });
  }

  async startWorkSession(id: string, userId: string, dto: StartMaintenanceSessionDto, actor?: any) {
    const order = await this.findOne(id, actor);
    if (['COMPLETED', 'INSPECTION', 'VERIFIED', 'CLOSED', 'CANCELLED'].includes(order.status)) {
      throw new BadRequestException('Không thể bắt đầu phiên làm việc cho phiếu bảo trì đã hoàn thành hoặc đóng.');
    }

    const existingActive = await this.prisma.maintenanceWorkSession.findFirst({
      where: { maintenanceOrderId: id, userId, status: 'IN_PROGRESS' },
    });
    if (existingActive) {
      return existingActive;
    }

    const sessionCount = await this.prisma.maintenanceWorkSession.count({ where: { maintenanceOrderId: id } });
    const now = new Date();

    const session = await this.prisma.$transaction(async (tx) => {
      if (order.status === 'PENDING' || order.status === 'ASSIGNED' || order.status === 'ON_HOLD') {
        await tx.maintenanceOrder.update({
          where: { id },
          data: {
            status: 'IN_PROGRESS',
            actualStartDate: order.actualStartDate || now,
            version: { increment: 1 },
          },
        });
      }

      return tx.maintenanceWorkSession.create({
        data: {
          maintenanceOrderId: id,
          userId,
          sessionIndex: sessionCount + 1,
          startedAt: now,
          taskContent: dto?.taskContent || null,
          status: 'IN_PROGRESS',
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
    });

    await this.equipmentStatusService.calculateAndSetStatus(order.equipmentId);
    this.notificationsGateway.broadcastDataChange({ entity: 'MAINTENANCE_ORDER', action: 'UPDATED', id });
    return session;
  }

  async stopWorkSession(id: string, userId: string, dto: StopMaintenanceSessionDto, actor?: any) {
    await this.findOne(id, actor);
    const active = await this.prisma.maintenanceWorkSession.findFirst({
      where: { maintenanceOrderId: id, userId, status: 'IN_PROGRESS' },
    });
    if (!active) {
      throw new NotFoundException('Không có phiên làm việc nào đang chạy.');
    }

    const now = new Date();
    const durationMinutes = Math.max(1, Math.round((now.getTime() - new Date(active.startedAt).getTime()) / 60000));
    const durationHours = Number((durationMinutes / 60).toFixed(2));

    const stopped = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.maintenanceWorkSession.update({
        where: { id: active.id },
        data: {
          endedAt: now,
          durationMinutes,
          durationHours,
          taskContent: dto?.taskContent ?? active.taskContent,
          resultNotes: dto?.resultNotes || null,
          photos: dto?.photos ? JSON.stringify(dto.photos) : active.photos,
          materialsUsed: dto?.materialsUsed ? JSON.stringify(dto.materialsUsed) : active.materialsUsed,
          status: 'COMPLETED',
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      });

      const allSessions = await tx.maintenanceWorkSession.findMany({
        where: { maintenanceOrderId: id, durationHours: { not: null } },
        select: { durationHours: true },
      });
      const totalHours = Number(
        allSessions.reduce((acc, s) => acc + (Number(s.durationHours) || 0), 0).toFixed(2),
      );
      await tx.maintenanceOrder.update({
        where: { id },
        data: { actualHours: totalHours },
      });

      return updated;
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'MAINTENANCE_ORDER', action: 'UPDATED', id });
    return stopped;
  }

  // ==================== DELETE ====================

  async remove(id: string, actor?: any) {
    if (actor && !hasPermission(actor, 'maintenance_orders:delete')) {
      throw new ForbiddenException('Bạn không có quyền xóa phiếu bảo trì.');
    }

    const existing = await this.findOne(id, actor);

    await this.prisma.$transaction(async (tx) => {
      await tx.scheduleHistory.updateMany({
        where: { maintenanceOrderId: id },
        data: { maintenanceOrderId: null },
      });
      await tx.inventoryTransaction.updateMany({
        where: { maintenanceOrderId: id },
        data: { maintenanceOrderId: null, maintenanceOrderItemId: null },
      });
      await tx.attachment.deleteMany({ where: { maintenanceOrderId: id } });
      await tx.checklistExecution.deleteMany({ where: { maintenanceOrderId: id } });
      await tx.maintenanceExecutionLog.updateMany({
        where: { maintenanceOrderId: id },
        data: { adjustedLogId: null },
      });
      await tx.maintenanceExecutionLog.deleteMany({ where: { maintenanceOrderId: id } });
      await tx.maintenanceWorkSession.deleteMany({ where: { maintenanceOrderId: id } });
      await tx.maintenanceOrderItem.deleteMany({ where: { maintenanceOrderId: id } });
      await tx.workflowHistory.deleteMany({ where: { entityType: 'MaintenanceOrder', entityId: id } });
      await tx.maintenanceOrder.delete({ where: { id } });
    });

    await this.equipmentStatusService.calculateAndSetStatus(existing.equipmentId);
    this.notificationsGateway.broadcastDataChange({ entity: 'MAINTENANCE_ORDER', action: 'DELETED', id });
    return { deleted: true, id };
  }
}
