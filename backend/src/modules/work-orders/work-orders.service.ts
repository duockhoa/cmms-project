import { CreateIncidentAssessmentDto } from './dto/incident-assessment.dto';
import { calculateWorkingHoursBetween, isExemptFrom4hSla } from '../../common/utils/working-hours.helper';
import { Injectable, NotFoundException, ConflictException, BadRequestException, ForbiddenException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EquipmentStatusService } from '../equipment/equipment-status.service';
import { WorkOrderStateMachine, WorkOrderStatus } from './work-order-state-machine';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NotificationEvents } from '../notifications/events/notification-events.constants';
import { WorkOrderStatusChangedEvent } from '../notifications/events/work-order.events';
import {
  CreateExecutionLogDto,
  CompleteWorkOrderDto,
  EscalateWorkOrderDto,
  ClassifyWorkOrderDto,
  SubmitHandoverDto,
  RejectHandoverDto,
  AcceptHandoverDto,
  QaVerifyWorkOrderDto,
  QaRejectWorkOrderDto,
  AssignWorkOrderDto
} from './dto/work-orders.dto';
import { StartWorkOrderSessionDto, StopWorkOrderSessionDto } from './dto/work-order-session.dto';
import { ExecutionLogActionType, PerformerUnitType, HandlingRoute } from '@prisma/client';
import { hasPermission, isGlobalAdmin, UserWithPermissions } from '../../common/utils/rbac.helper';
import { buildWorkOrderScopeWhere } from '../../common/utils/data-scope.helper';

const WORK_ORDER_ACTION_PERMISSIONS: Partial<Record<string, string>> = {
  ASSIGN: 'work_orders:assign',
  START: 'work_orders:execute',
  INITIAL_ASSESSMENT: 'work_orders:execute',
  PAUSE: 'work_orders:execute',
  RESUME: 'work_orders:execute',
  COMPLETE: 'work_orders:execute',
  ESCALATE: 'work_orders:edit',
  CLASSIFY: 'work_orders:edit',
  HANDOVER_SUBMIT: 'work_orders:execute',
  HANDOVER_ACCEPT: 'work_orders:close',
  HANDOVER_REJECT: 'work_orders:close',
  QA_VERIFY: 'work_orders:qa_verify',
  QA_REJECT: 'work_orders:qa_verify',
  VERIFY: 'work_orders:close',
  CLOSE: 'work_orders:close',
  REOPEN: 'work_orders:edit',
};

const hasPermissionContext = (actor: unknown): actor is UserWithPermissions =>
  Boolean(actor && typeof actor === 'object' && ('customRole' in actor || 'customPermissions' in actor));


@Injectable()
export class WorkOrdersService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private equipmentStatus: EquipmentStatusService,
    private eventEmitter: EventEmitter2,
  ) { }

  // In-memory cache for department users (5 minutes TTL)
  private deptUsersCache = new Map<string, { data: { ids: string[]; names: string[] }; expiresAt: number }>();

  private async getUsersByDepartment(dept: string): Promise<{ ids: string[]; names: string[] }> {
    const now = Date.now();
    const cached = this.deptUsersCache.get(dept);
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }

    const isLegacy = dept === 'CO_DIEN';
    const users = await this.prisma.user.findMany({
      where: isLegacy ? { department: { contains: 'Cơ điện' } } : { department: dept },
      select: { id: true, name: true },
    });

    const data = {
      ids: users.map((u) => u.id),
      names: users.map((u) => u.name),
    };

    this.deptUsersCache.set(dept, { data, expiresAt: now + 5 * 60 * 1000 });
    return data;
  }

  async onModuleInit() {
    if (process.env.NODE_ENV === 'development' && process.env.LOCAL_REVIEW_MODE === 'true') return;
    try {
      const workOrders = await this.prisma.workOrder.findMany({
        where: { assignedTechnicianId: null, technicianName: { not: null } },
      });
      for (const wo of workOrders) {
        if (wo.technicianName) {
          const user = await this.prisma.user.findFirst({
            where: { name: wo.technicianName, role: 'TECHNICIAN' },
          });
          if (user) {
            await this.prisma.workOrder.update({
              where: { id: wo.id },
              data: { assignedTechnicianId: user.id },
            });
          }
        }
      }
      console.log(`[STARTUP] Successfully synchronized ${workOrders.length} legacy Work Order technicians.`);
    } catch (e) {
      console.error('[STARTUP] Failed to migrate technician relationships on startup:', e);
    }
  }

  async findAll(
    query?: { status?: string; priority?: string; search?: string; equipmentId?: string; page?: string; limit?: string; handlerTeam?: string; technicianId?: string },
    actor?: UserWithPermissions | null,
  ) {
    if (actor && hasPermissionContext(actor) && !hasPermission(actor, 'work_orders:view')) {
      throw new ForbiddenException('Bạn không có quyền xem phiếu sửa chữa.');
    }
    const andConditions: any[] = [];

    // 1. Áp dụng Server-enforced Scope theo vai trò và phòng ban của người dùng
    const scopeWhere = buildWorkOrderScopeWhere(actor);
    if (scopeWhere && Object.keys(scopeWhere).length > 0) {
      andConditions.push(scopeWhere);
    }

    if (query?.status) {
      if (query.status !== 'ALL') {
        andConditions.push({ status: query.status });
      }
    } else {
      andConditions.push({ status: { not: 'CANCELLED' } });
    }
    if (query?.priority) andConditions.push({ priority: query.priority });
    if (query?.equipmentId) andConditions.push({ equipmentId: query.equipmentId });
    if (query?.search) {
      andConditions.push({
        OR: [
          { title: { contains: query.search } },
          { orderCode: { contains: query.search } },
          { technicianName: { contains: query.search } },
        ]
      });
    }

    if (query?.technicianId && query.technicianId.trim()) {
      const techId = query.technicianId.trim();
      const techUser = await this.prisma.user.findUnique({ where: { id: techId } });
      const techConditions: any[] = [
        { assignedTechnicianId: techId },
      ];
      if (techUser?.name) {
        techConditions.push({ technicianName: { contains: techUser.name } });
      }
      andConditions.push({ OR: techConditions });
    }

    if (query?.handlerTeam) {
      const dept = query.handlerTeam.trim();
      const { ids: userIds, names } = await this.getUsersByDepartment(dept);

      if (dept === 'CO_DIEN') {
        andConditions.push({
          OR: [
            { assignedTechnicianId: { in: userIds } },
            { technicianName: { in: names } },
            { technicianName: { contains: 'Cơ điện' } },
            { title: { contains: 'Cơ điện' } }
          ]
        });
      } else {
        andConditions.push({
          OR: [
            ...(userIds.length > 0 ? [{ assignedTechnicianId: { in: userIds } }] : []),
            ...(names.length > 0 ? [{ technicianName: { in: names } }] : []),
            { title: { contains: dept } },
            { equipment: { location: { contains: dept } } }
          ]
        });
      }
    }

    const where = andConditions.length > 0 ? { AND: andConditions } : {};

    const safeInclude = {
      equipment: {
        select: {
          id: true,
          code: true,
          name: true,
          location: true,
          department: true,
          status: true,
        },
      },
      request: {
        select: {
          id: true,
          requestCode: true,
          title: true,
          priority: true,
          status: true,
          reporterName: true,
          department: true,
        },
      },
      items: {
        include: {
          inventoryItem: {
            select: {
              id: true,
              itemCode: true,
              name: true,
              unit: true,
              category: true,
            },
          },
        },
      },
    };

    if (query?.page || query?.limit) {
      const page = Math.max(1, parseInt(query.page || '1', 10));
      const limit = Math.max(1, parseInt(query.limit || '10', 10));
      const skip = (page - 1) * limit;

      const [total, data] = await Promise.all([
        this.prisma.workOrder.count({ where }),
        this.prisma.workOrder.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: safeInclude,
        })
      ]);

      return {
        data,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      };
    }

    return this.prisma.workOrder.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: safeInclude,
    });
  }

  async findOne(id: string, actorContext?: UserWithPermissions | null) {
    if (actorContext && hasPermissionContext(actorContext) && !hasPermission(actorContext, 'work_orders:view')) {
      throw new ForbiddenException('Bạn không có quyền xem phiếu sửa chữa.');
    }
    const scopeWhere = buildWorkOrderScopeWhere(actorContext);
    const wo = await this.prisma.workOrder.findFirst({
      where: {
        AND: [
          { OR: [{ id }, { orderCode: id }] },
          scopeWhere,
        ],
      },
      include: {
        equipment: true,
        request: true,
        initialAssessment: true,
        items: { include: { inventoryItem: true } },
        workSessions: {
          include: { user: { select: { id: true, name: true, specialty: true, role: true } } },
          orderBy: { startedAt: 'asc' },
        },
      },
    });
    if (!wo) throw new NotFoundException('Không tìm thấy phiếu bảo trì');


    if (wo.status === 'CANCELLED') {
      const cancelLog = await this.prisma.workflowHistory.findFirst({
        where: { entityType: 'WorkOrder', entityId: wo.id, action: 'CANCEL' },
        orderBy: { createdAt: 'desc' },
        include: { actedBy: { select: { id: true, name: true } } },
      });
      if (cancelLog) {
        (wo as any).cancelledReason = cancelLog.reason || cancelLog.comment;
        (wo as any).cancelledAt = cancelLog.createdAt;
        (wo as any).cancelledBy = cancelLog.actedBy;
      }
    }

    return wo;
  }

  async create(data: any, actor?: UserWithPermissions | null) {
    if (actor && !hasPermission(actor, 'work_orders:create')) {
      throw new ForbiddenException('Bạn không có quyền tạo phiếu sửa chữa.');
    }

    let eqIdentifier = (data.equipmentId || data.equipmentCode || '').toString().trim();
    if (eqIdentifier.includes('$')) {
      eqIdentifier = eqIdentifier.split('$')[0].trim();
    }
    const equipment = await this.prisma.equipment.findFirst({
      where: {
        OR: [
          { id: eqIdentifier },
          { code: eqIdentifier },
          { accountingCode: eqIdentifier },
          { code: eqIdentifier.toUpperCase() },
          { code: eqIdentifier.toLowerCase() },
        ],
      },
    });
    if (!equipment) throw new BadRequestException('Thiết bị không tồn tại');
    data.equipmentId = equipment.id;

    if (data.requestId) {
      const request = await this.prisma.maintenanceRequest.findUnique({ where: { id: data.requestId } });
      if (!request) throw new BadRequestException('Yêu cầu sửa chữa không tồn tại');
    }

    let assignedTechnicianId: string | null = data.assignedTechnicianId || null;
    let assignedTechnicianIds: string[] | null = Array.isArray(data.assignedTechnicianIds) && data.assignedTechnicianIds.length > 0
      ? data.assignedTechnicianIds
      : null;
    let technicianName = data.technicianName || null;

    if (assignedTechnicianIds && assignedTechnicianIds.length > 0) {
      if (!assignedTechnicianId) assignedTechnicianId = assignedTechnicianIds[0];
      if (!technicianName) {
        const users = await this.prisma.user.findMany({ where: { id: { in: assignedTechnicianIds } } });
        technicianName = users.map(u => u.name).join(', ');
      }
    } else if (assignedTechnicianId) {
      assignedTechnicianIds = [assignedTechnicianId];
      if (!technicianName) {
        const u = await this.prisma.user.findUnique({ where: { id: assignedTechnicianId } });
        if (u) technicianName = u.name;
      }
    } else if (technicianName) {
      const names = technicianName.split(',').map(n => n.trim()).filter(Boolean);
      const users = await this.prisma.user.findMany({ where: { name: { in: names } } });
      if (users.length > 0) {
        assignedTechnicianId = users[0].id;
        assignedTechnicianIds = users.map(u => u.id);
      }
    }

    const createdWo = await this.prisma.$transaction(async (tx) => {
      let nextWoNum = 1;
      const lastWo = await tx.workOrder.findFirst({
        where: { orderCode: { startsWith: 'WO-' } },
        orderBy: { createdAt: 'desc' },
        select: { orderCode: true },
      });
      if (lastWo) {
        const match = lastWo.orderCode.match(/WO-(\d+)/);
        if (match) {
          nextWoNum = parseInt(match[1], 10) + 1;
        }
      }
      let orderCode = `WO-${nextWoNum.toString().padStart(4, '0')}`;
      while (await tx.workOrder.findUnique({ where: { orderCode } })) {
        nextWoNum++;
        orderCode = `WO-${nextWoNum.toString().padStart(4, '0')}`;
      }

      const workOrder = await tx.workOrder.create({
        data: {
          orderCode,
          equipmentId: data.equipmentId,
          requestId: data.requestId || null,
          title: data.title,
          description: data.description,
          priority: data.priority || 'MEDIUM',
          status: data.status || (assignedTechnicianId ? 'ASSIGNED' : 'PENDING'),
          handlingRoute: data.handlingRoute ? (data.handlingRoute as HandlingRoute) : undefined,
          classificationResult: data.classificationResult || (data.handlingRoute === HandlingRoute.TECHNICAL_MAINTENANCE_SUPPORT ? 'MAINTENANCE_REQUIRED' : null),
          technicianName: technicianName || null,
          assignedTechnicianId,
          assignedTechnicianIds: assignedTechnicianIds || undefined,
          supporterIds: data.supporterIds || undefined,
          plannedStartDate: data.plannedStartDate ? new Date(data.plannedStartDate) : null,
          plannedEndDate: data.plannedEndDate ? new Date(data.plannedEndDate) : null,
        },
      });

      await this.equipmentStatus.calculateAndSetStatus(data.equipmentId, tx);

      await tx.workflowHistory.create({
        data: {
          entityType: 'WorkOrder',
          entityId: workOrder.id,
          action: 'CREATE',
          fromStatus: null,
          toStatus: workOrder.status,
          comment: 'Tạo phiếu bảo trì mới',
        },
      });

      return workOrder;
    });

    if (createdWo && (createdWo.assignedTechnicianId || createdWo.technicianName)) {
      this.prisma.workOrder.findUnique({
        where: { id: createdWo.id },
        include: { equipment: true, items: { include: { inventoryItem: true } }, request: true },
      }).then((fullWo) => {
        if (fullWo) {
          this.eventEmitter.emit(
            NotificationEvents.WORK_ORDER_STATUS_CHANGED,
            new WorkOrderStatusChangedEvent(fullWo, 'ASSIGN', 'PENDING'),
          );
        }
      }).catch(() => { });
    }

    this.eventEmitter.emit('data.changed', {
      entity: 'WORK_ORDER',
      action: 'CREATED',
      id: createdWo.id,
      metadata: { orderCode: createdWo.orderCode },
    });

    return createdWo;
  }

  getPerformerUnitType(user: { role: string; department?: string | null }): PerformerUnitType {
    const dept = (user.department || '').toLowerCase();
    if (dept.includes('xưởng') || dept.includes('px') || dept.includes('workshop') || user.role === 'OPERATOR') {
      return PerformerUnitType.WORKSHOP;
    }
    if (dept.includes('kỹ thuật') || dept.includes('technical') || user.role === 'ADMIN' || user.role === 'MANAGER') {
      return PerformerUnitType.TECHNICAL;
    }
    return PerformerUnitType.MAINTENANCE;
  }

  async findByEquipmentQr(qrToken: string, userId: string, scanMethod: string = 'QR_SCAN') {
    let cleanToken = (qrToken || '')
      .replace(/^cmms-equipment:/i, '')
      .replace(/^equipment:/i, '')
      .trim();

    if (cleanToken.includes('$')) {
      cleanToken = cleanToken.split('$')[0].trim();
    }

    const equipment = await this.prisma.equipment.findFirst({
      where: {
        OR: [
          { code: cleanToken },
          { oldCode: cleanToken },
          { id: cleanToken },
          { accountingCode: cleanToken },
          { code: cleanToken.toUpperCase() },
          { code: cleanToken.toLowerCase() },
          { oldCode: cleanToken.toUpperCase() },
          { oldCode: cleanToken.toLowerCase() },
        ],
      },
    });

    if (!equipment) {
      throw new NotFoundException(`Không tìm thấy thiết bị với mã [${cleanToken}].`);
    }

    await this.prisma.workflowHistory.create({
      data: {
        entityType: 'Equipment',
        entityId: equipment.id,
        action: scanMethod === 'MANUAL_ENTRY' ? 'MANUAL_ENTRY' : 'QR_SCAN',
        comment: `Quét thiết bị ${equipment.code} (${scanMethod === 'MANUAL_ENTRY' ? 'Nhập tay' : 'Quét QR'})`,
        actedById: userId,
        metadata: JSON.stringify({ scanMethod, timestamp: new Date() }),
      },
    });

    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { customRole: true } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');
    const unitType = this.getPerformerUnitType(user);

    const activeWos = await this.prisma.workOrder.findMany({
      where: {
        equipmentId: equipment.id,
        status: { notIn: ['CLOSED', 'CANCELLED'] }
      },
      include: {
        equipment: true,
        request: true,
      }
    });

    const filteredWos = activeWos.filter((wo) => {
      if (unitType === PerformerUnitType.TECHNICAL && wo.status === 'PENDING') {
        return true;
      }
      const isAssigned = wo.assignedTechnicianId === userId ||
        (Array.isArray(wo.assignedTechnicianIds as any) && (wo.assignedTechnicianIds as string[]).includes(userId)) ||
        (Array.isArray(wo.supporterIds as any) && (wo.supporterIds as string[]).includes(userId));

      if (unitType === PerformerUnitType.WORKSHOP) {
        return (wo.handlingRoute === HandlingRoute.WORKSHOP_SELF_HANDLE && wo.status !== 'COMPLETED') || isAssigned;
      }
      if (unitType === PerformerUnitType.MAINTENANCE) {
        return isAssigned;
      }
      return false;
    });

    return {
      equipment,
      workOrders: filteredWos,
    };
  }

  async getExecutionLogs(workOrderId: string, actor?: UserWithPermissions | null) {
    const wo = await this.findOne(workOrderId, actor);
    return this.prisma.workOrderExecutionLog.findMany({
      where: { workOrderId: wo.id },
      orderBy: { recordedAt: 'asc' },
      include: {
        performedBy: true,
        attachments: {
          where: { isDeleted: false }
        }
      }
    });
  }

  async createExecutionLog(workOrderId: string, dto: CreateExecutionLogDto, userId: string) {
    const wo = await this.prisma.workOrder.findUnique({
      where: { id: workOrderId }
    });
    if (!wo) throw new NotFoundException('Không tìm thấy phiếu bảo trì');

    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { customRole: true } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');
    const hasExplicitRbac = Boolean(user.customRole || user.customPermissions);
    if (hasExplicitRbac && !hasPermission(user, 'work_orders:execute')) {
      throw new ForbiddenException('Bạn không có quyền ghi nhật ký thực hiện phiếu sửa chữa.');
    }
    await this.findOne(workOrderId, user);
    const unitType = this.getPerformerUnitType(user);

    const isAssigned = wo.assignedTechnicianId === userId || 
      (Array.isArray(wo.assignedTechnicianIds as any) && (wo.assignedTechnicianIds as string[]).includes(userId)) ||
      (Array.isArray(wo.supporterIds as any) && (wo.supporterIds as string[]).includes(userId));

    if (hasExplicitRbac) {
      const canLogAny = isGlobalAdmin(user) || hasPermission(user, 'work_orders:edit');
      const canLogWorkshopSelf = wo.handlingRoute === HandlingRoute.WORKSHOP_SELF_HANDLE && hasPermission(user, 'work_orders:execute');
      if (!isAssigned && !canLogAny && !canLogWorkshopSelf) {
        throw new ForbiddenException('Bạn không phải kỹ thuật viên được phân công cho phiếu bảo trì này.');
      }
    } else if (wo.handlingRoute === HandlingRoute.WORKSHOP_SELF_HANDLE) {
      if (unitType !== PerformerUnitType.WORKSHOP && user.role !== 'ADMIN' && user.role !== 'MANAGER' && !isAssigned) {
        throw new ForbiddenException('Bạn không thuộc bộ phận Xưởng hoặc chưa được phân công cho WO này.');
      }
    } else {
      if (!isAssigned && user.role !== 'ADMIN' && user.role !== 'MANAGER') {
        throw new ForbiddenException('Bạn không phải kỹ thuật viên được phân công cho WO này.');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      let adjustmentReason = null;
      if (dto.adjustedLogId) {
        const oldLog = await tx.workOrderExecutionLog.findUnique({ where: { id: dto.adjustedLogId } });
        if (!oldLog) throw new NotFoundException('Không tìm thấy bản ghi nhật ký cần điều chỉnh');
        adjustmentReason = dto.adjustmentReason || 'Điều chỉnh thông tin';
      }

      const log = await tx.workOrderExecutionLog.create({
        data: {
          workOrderId,
          equipmentId: wo.equipmentId,
          performedById: userId,
          performerUnitType: unitType,
          performerDepartmentId: user.department || 'Bộ phận',
          performerDepartmentCodeSnapshot: user.department || 'SNAPSHOT_CODE',
          performerDepartmentNameSnapshot: user.department || 'SNAPSHOT_NAME',
          handlingRoute: wo.handlingRoute as HandlingRoute,
          actionType: ExecutionLogActionType.LOG,
          content: dto.content,
          result: dto.result || null,
          notes: dto.notes || null,
          adjustedLogId: dto.adjustedLogId || null,
          adjustmentReason,
        }
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'WorkOrder',
          entityId: workOrderId,
          action: 'LOG',
          comment: `Ghi nhận thao tác sửa chữa: ${dto.content}`,
          actedById: userId,
        }
      });

      return log;
    });
  }

  private async updateStatusTransaction(
    id: string,
    expectedVersion: number,
    targetStatus: WorkOrderStatus,
    updateData: any,
    actionName: string,
    comment?: string,
    reason?: string,
    extraOperations?: (tx: any, wo: any) => Promise<void>,
    actorContext?: UserWithPermissions & { role: string },
  ) {
    const requiredPermission = WORK_ORDER_ACTION_PERMISSIONS[actionName];
    if (requiredPermission && hasPermissionContext(actorContext) && !hasPermission(actorContext, requiredPermission)) {
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này trên phiếu sửa chữa.');
    }

    let resolvedActorUser: any = null;
    if (actorContext?.id) {
      resolvedActorUser = await this.prisma.user.findUnique({
        where: { id: actorContext.id },
        include: { customRole: true },
      });
    }

    const effectiveActor = resolvedActorUser || actorContext;
    if (requiredPermission && effectiveActor && (effectiveActor.customRole || effectiveActor.customPermissions) && !hasPermission(effectiveActor, requiredPermission)) {
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này trên phiếu sửa chữa.');
    }

    const updatedWo = await this.prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUnique({
        where: { id },
        include: { items: { include: { inventoryItem: true } } },
      });
      if (!wo) throw new NotFoundException('Không tìm thấy phiếu bảo trì');

      if (wo.version !== expectedVersion) {
        throw new ConflictException('Bản ghi đã bị sửa đổi bởi người dùng khác. Vui lòng tải lại dữ liệu.');
      }

      WorkOrderStateMachine.assertTransition(wo.status as WorkOrderStatus, targetStatus);

      if (actorContext) {
        const user = resolvedActorUser;
        const hasExplicitRbac = Boolean(user && (user.customRole || user.customPermissions));
        const isAssigned = wo.assignedTechnicianId === actorContext.id ||
          (Array.isArray(wo.assignedTechnicianIds as any) && (wo.assignedTechnicianIds as string[]).includes(actorContext.id)) ||
          (Array.isArray(wo.supporterIds as any) && (wo.supporterIds as string[]).includes(actorContext.id));

        if (hasExplicitRbac) {
          const isNonExecutionAction = [
            'QA_VERIFY', 'QA_REJECT', 'VERIFY',
            'HANDOVER_ACCEPT', 'HANDOVER_REJECT',
            'ESCALATE', 'CLASSIFY', 'ASSIGN', 'CLOSE', 'REOPEN',
          ].includes(actionName);
          const canExecuteAny = isGlobalAdmin(user) || hasPermission(user, 'work_orders:edit');
          const canExecuteWorkshopSelf = wo.handlingRoute === HandlingRoute.WORKSHOP_SELF_HANDLE && hasPermission(user, 'work_orders:execute');

          if (!isNonExecutionAction && !isAssigned && !canExecuteAny && !canExecuteWorkshopSelf) {
            throw new ForbiddenException('Bạn không được phân công thực hiện phiếu bảo trì này.');
          }
        } else if (actorContext.role !== 'ADMIN' && actorContext.role !== 'MANAGER') {
          if (!user) throw new NotFoundException('Không tìm thấy người dùng');
          const unitType = this.getPerformerUnitType(user);

          if (wo.handlingRoute === HandlingRoute.WORKSHOP_SELF_HANDLE) {
            const isAllowedSelf = unitType === PerformerUnitType.WORKSHOP ||
              isAssigned ||
              actionName === 'QA_VERIFY' || actionName === 'QA_REJECT' ||
              actionName === 'HANDOVER_ACCEPT' || actionName === 'HANDOVER_REJECT';
            if (!isAllowedSelf) {
              throw new ForbiddenException('Bạn không thuộc Xưởng hoặc không được giao xử lý WO này.');
            }
          } else {
            const isQaAction = actionName === 'QA_VERIFY' || actionName === 'QA_REJECT' || actionName === 'VERIFY';
            const isHandoverAction = actionName === 'HANDOVER_ACCEPT' || actionName === 'HANDOVER_REJECT';
            const isTechnicalOrMaintenance = unitType === PerformerUnitType.TECHNICAL || unitType === PerformerUnitType.MAINTENANCE;
            if (!isAssigned &&
              !isTechnicalOrMaintenance &&
              actionName !== 'ESCALATE' &&
              actionName !== 'CLASSIFY' &&
              actionName !== 'ASSIGN' &&
              !isHandoverAction &&
              !isQaAction) {
              throw new ForbiddenException('Bạn không phải Cơ điện được phân công cho WO này.');
            }
          }
        }
      }

      if (extraOperations) {
        await extraOperations(tx, wo);
      }

      let actorId = actorContext?.id;
      if (!actorId) {
        actorId = wo.assignedTechnicianId;
        if (!actorId) {
          const fallback = await tx.user.findFirst();
          actorId = fallback?.id;
        }
      }

      const { _completionFields, _pauseReason, ...prismaUpdateData } = updateData;

      const result = await tx.workOrder.updateMany({
        where: { id, version: expectedVersion },
        data: {
          ...prismaUpdateData,
          status: targetStatus,
          version: { increment: 1 },
          updatedAt: new Date(),
        },
      });

      if (result.count === 0) {
        throw new ConflictException('Xung đột đồng thời. Vui lòng thử lại.');
      }

      let logActionType: ExecutionLogActionType | null = null;
      let logContent = comment || `Chuyển trạng thái sang ${targetStatus}`;

      if (actionName === 'START') {
        logActionType = ExecutionLogActionType.START;
      } else if (actionName === 'PAUSE') {
        logActionType = ExecutionLogActionType.PAUSE;
        logContent = `Tạm dừng sửa chữa. Lý do: ${_pauseReason || reason}`;
      } else if (actionName === 'RESUME') {
        logActionType = ExecutionLogActionType.RESUME;
      } else if (actionName === 'COMPLETE') {
        logActionType = ExecutionLogActionType.COMPLETE;
        logContent = `Hoàn thành sửa chữa. Công việc: ${_completionFields?.workDone || 'Đã sửa chữa'}`;
      } else if (actionName === 'ESCALATE') {
        logActionType = ExecutionLogActionType.ESCALATE;
        logContent = `Yêu cầu hỗ trợ kỹ thuật. Lý do: ${reason}`;
      } else if (actionName === 'CLASSIFY') {
        logActionType = ExecutionLogActionType.CLASSIFY;
        logContent = `Phân loại sự cố. Nhận xét: ${comment}`;
      } else if (actionName === 'ASSIGN') {
        logActionType = ExecutionLogActionType.ASSIGN;
      } else if (actionName === 'HANDOVER_SUBMIT') {
        logActionType = ExecutionLogActionType.HANDOVER_SUBMIT;
      } else if (actionName === 'HANDOVER_ACCEPT' || actionName === 'QA_VERIFY') {
        logActionType = ExecutionLogActionType.HANDOVER_ACCEPT;
      } else if (actionName === 'HANDOVER_REJECT' || actionName === 'QA_REJECT') {
        logActionType = ExecutionLogActionType.HANDOVER_REJECT;
        logContent = reason ? `Từ chối bàn giao / Yêu cầu xử lý lại. Lý do: ${reason}` : logContent;
      }

      if (logActionType && actorId) {
        let actorUser = (resolvedActorUser && resolvedActorUser.id === actorId) ? resolvedActorUser : null;
        if (!actorUser) {
          actorUser = await tx.user.findUnique({ where: { id: actorId } });
        }
        const actorUnitType = actorUser ? this.getPerformerUnitType(actorUser) : PerformerUnitType.MAINTENANCE;

        await tx.workOrderExecutionLog.create({
          data: {
            workOrderId: id,
            equipmentId: wo.equipmentId,
            performedById: actorId,
            performerUnitType: actorUnitType,
            performerDepartmentId: actorUser?.department || 'Bộ phận',
            performerDepartmentCodeSnapshot: actorUser?.department || 'SNAPSHOT_CODE',
            performerDepartmentNameSnapshot: actorUser?.department || 'SNAPSHOT_NAME',
            handlingRoute: wo.handlingRoute as HandlingRoute,
            actionType: logActionType,
            content: logContent,
            result: _completionFields?.conclusion || null,
            notes: _completionFields?.recommendations || null,
            pauseReason: _pauseReason || reason || null,
            workDone: _completionFields?.workDone || null,
            equipmentStatusAfter: _completionFields?.equipmentStatusAfter || null,
            testResult: _completionFields?.testResult || null,
            conclusion: _completionFields?.conclusion || null,
            recommendations: _completionFields?.recommendations || null,
          }
        });
      }

      // ─── ĐỒNG BỘ TRẠNG THÁI YÊU CẦU SỰ CỐ LIÊN KẾT ───
      if (wo.requestId) {
        if (targetStatus === 'VERIFIED' || targetStatus === 'CLOSED' || actionName === 'VERIFY' || actionName === 'QA_VERIFY' || actionName === 'CLOSE') {
          // Phiếu sửa chữa đã hoàn thành nghiệm thu / đóng vĩnh viễn -> Tự động chuyển yêu cầu sự cố sang CLOSED và KHÓA LẠI
          try {
            await tx.maintenanceRequest.updateMany({
              where: { id: wo.requestId, status: { not: 'CLOSED' } },
              data: { status: 'CLOSED', version: { increment: 1 } },
            });

            await tx.workflowHistory.create({
              data: {
                entityType: 'MaintenanceRequest',
                entityId: wo.requestId,
                action: 'CLOSE',
                fromStatus: 'APPROVED',
                toStatus: 'CLOSED',
                comment: `Phiếu sửa chữa ${wo.orderCode} đã được ${targetStatus === 'VERIFIED' ? 'nghiệm thu hoàn tất' : 'đóng'}. Tự động đóng và khóa yêu cầu sự cố.`,
                actedById: actorContext?.id || null,
              },
            });
          } catch (reqCloseErr) {
            console.warn(`Lỗi tự động đóng yêu cầu sự cố ${wo.requestId}:`, reqCloseErr);
          }
        } else if (actionName === 'REOPEN' || actionName === 'QA_REJECT' || actionName === 'HANDOVER_REJECT' || targetStatus === 'IN_PROGRESS') {
          // Nếu phiếu sửa chữa bị mở lại từ trạng thái đã nghiệm thu -> Trả yêu cầu sự cố về APPROVED
          try {
            await tx.maintenanceRequest.updateMany({
              where: { id: wo.requestId, status: 'CLOSED' },
              data: { status: 'APPROVED', version: { increment: 1 } },
            });

            await tx.workflowHistory.create({
              data: {
                entityType: 'MaintenanceRequest',
                entityId: wo.requestId,
                action: 'REOPEN',
                fromStatus: 'CLOSED',
                toStatus: 'APPROVED',
                comment: `Phiếu sửa chữa ${wo.orderCode} được mở lại. Mở lại yêu cầu sự cố về trạng thái Đã duyệt.`,
                actedById: actorContext?.id || null,
              },
            });
          } catch (reqReopenErr) {
            console.warn(`Lỗi mở lại yêu cầu sự cố ${wo.requestId}:`, reqReopenErr);
          }
        }
      }

      // ─── TÍNH TOÁN LẠI TRẠNG THÁI THIẾT BỊ (SAU KHI ĐỒNG BỘ YÊU CẦU SỰ CỐ) ───
      await this.equipmentStatus.calculateAndSetStatus(wo.equipmentId, tx);

      await tx.workflowHistory.create({
        data: {
          entityType: 'WorkOrder',
          entityId: id,
          action: actionName,
          fromStatus: wo.status,
          toStatus: targetStatus,
          comment: comment || `Chuyển sang ${targetStatus}`,
          reason: reason || null,
          actedById: actorContext?.id || null,
        },
      });

      if (actionName === 'CANCEL' && wo.scheduleId) {
        try {
          await tx.scheduleHistory.create({
            data: {
              scheduleId: wo.scheduleId,
              workOrderId: wo.id,
              action: 'CANCEL_WORK_ORDER',
              reason: reason || 'Phiếu bảo trì định kỳ bị đánh dấu hủy',
              actedById: actorContext?.id || null,
            },
          });
        } catch (schHistErr) {
          console.warn(`Lỗi ghi nhận lịch sử hủy phiếu vào kế hoạch bảo trì ${wo.scheduleId}:`, schHistErr);
        }
      }

      return tx.workOrder.findUnique({
        where: { id },
        include: { equipment: true, items: { include: { inventoryItem: true } }, request: true, initialAssessment: true },
      });
    });

    // Emit domain event for asynchronous in-app notifications and DK Pharma branded emails
    this.eventEmitter.emit(
      NotificationEvents.WORK_ORDER_STATUS_CHANGED,
      new WorkOrderStatusChangedEvent(updatedWo, actionName, targetStatus, actorContext, comment, reason),
    );

    return updatedWo;
  }

  async assign(id: string, dto: AssignWorkOrderDto, actorContext?: { id: string; role: string }) {
    let targetTechId = dto.assignedTechnicianId;
    let techName = dto.technicianName;
    let techIds: string[] = Array.isArray(dto.assignedTechnicianIds) ? dto.assignedTechnicianIds : [];

    if (techIds.length > 0) {
      if (!targetTechId) targetTechId = techIds[0];
      if (!techName) {
        const users = await this.prisma.user.findMany({ where: { id: { in: techIds } } });
        techName = users.map(u => u.name).join(', ');
      }
    } else if (targetTechId) {
      techIds = [targetTechId];
      if (!techName) {
        const u = await this.prisma.user.findUnique({ where: { id: targetTechId } });
        if (u) techName = u.name;
      }
    } else if (techName) {
      const names = techName.split(',').map(n => n.trim()).filter(Boolean);
      const users = await this.prisma.user.findMany({ where: { name: { in: names } } });
      if (users.length > 0) {
        targetTechId = users[0].id;
        techIds = users.map(u => u.id);
      }
    }

    const currentWo = await this.prisma.workOrder.findUnique({
      where: { id },
      include: {
        request: { select: { department: true, title: true } },
        equipment: { select: { department: true, location: true } },
      },
    });
    if (!currentWo) throw new NotFoundException('Không tìm thấy phiếu bảo trì');

    const extraUpdateData: Record<string, any> = {};
    const targetDept = dto.targetDepartment?.trim();
    if (targetDept) {
      const originDept = (currentWo.request?.department || currentWo.equipment?.department || '').trim();
      const isInternalWorkshop = Boolean(
        originDept &&
        targetDept.toLowerCase() === originDept.toLowerCase() &&
        !targetDept.toLowerCase().includes('cơ điện') &&
        !targetDept.toLowerCase().includes('kỹ thuật')
      );

      if (isInternalWorkshop) {
        extraUpdateData.handlingRoute = HandlingRoute.WORKSHOP_SELF_HANDLE;
        extraUpdateData.classificationResult = 'WORKSHOP_CONTINUE';
        if (!currentWo.title.startsWith('[Định kỳ]')) {
          if (/^\[.*?\]\s*/.test(currentWo.title)) {
            extraUpdateData.title = currentWo.title.replace(/^\[.*?\]\s*/, '[Sửa chữa nội bộ] ');
          } else {
            extraUpdateData.title = `[Sửa chữa nội bộ] ${currentWo.title}`;
          }
        }
      } else {
        extraUpdateData.handlingRoute = HandlingRoute.TECHNICAL_MAINTENANCE_SUPPORT;
        extraUpdateData.classificationResult = 'MAINTENANCE_REQUIRED';
        if (!currentWo.title.startsWith('[Định kỳ]')) {
          if (/^\[.*?\]\s*/.test(currentWo.title)) {
            extraUpdateData.title = currentWo.title.replace(/^\[.*?\]\s*/, `[${targetDept} xử lý] `);
          } else {
            extraUpdateData.title = `[${targetDept} xử lý] ${currentWo.title}`;
          }
        }
      }
    }

    const hasAssignee = Boolean(targetTechId || techIds.length > 0 || techName);

    // Nếu chỉ đổi bộ phận mà chưa chọn người cụ thể -> Chuyển về PENDING (Chờ phân công)
    // Nếu có chọn người và đang IN_PROGRESS / ON_HOLD -> Giữ nguyên trạng thái hiện tại
    const targetStatus: WorkOrderStatus = !hasAssignee
      ? 'PENDING'
      : (['IN_PROGRESS', 'ON_HOLD'].includes(currentWo.status)
        ? (currentWo.status as WorkOrderStatus)
        : 'ASSIGNED');

    const deptPrefixLog = targetDept ? `[Bộ phận: ${targetDept}] ` : '';
    const logMessage = !hasAssignee
      ? `${deptPrefixLog}Chuyển giao bộ phận phụ trách (Chờ phân công nhân sự)`
      : (['IN_PROGRESS', 'ON_HOLD'].includes(currentWo.status)
        ? `${deptPrefixLog}Cập nhật / đổi nhân sự thực hiện: ${techName || 'Kỹ thuật viên'}`
        : `${deptPrefixLog}Phân công người thực hiện: ${techName || 'Kỹ thuật viên'}`);

    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      targetStatus,
      {
        ...extraUpdateData,
        technicianName: hasAssignee ? (techName || 'Kỹ thuật viên') : null,
        assignedTechnicianId: hasAssignee ? (targetTechId || null) : null,
        assignedTechnicianIds: hasAssignee && techIds.length > 0 ? techIds : null,
        supporterIds: dto.supporterIds || null,
      },
      'ASSIGN',
      logMessage,
      undefined,
      undefined,
      actorContext,
    );
  }

  async startWithAssessment(
    id: string,
    dto: CreateIncidentAssessmentDto,
    actorContext?: any,
  ) {
    const assessedAt = new Date();

    const currentWo = await this.prisma.workOrder.findUnique({
      where: { id },
      select: { status: true },
    });
    if (!currentWo) {
      throw new NotFoundException('Không tìm thấy phiếu bảo trì');
    }
    // Đánh giá sơ bộ (SLA 4h) chỉ ghi nhận khảo sát ban đầu, giữ nguyên trạng thái hiện tại
    // (không tự chuyển sang IN_PROGRESS trước khi KTV thực sự bấm Bắt đầu sửa chữa)
    const targetStatus = currentWo.status as WorkOrderStatus;

    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      targetStatus,
      {
        initialRespondedAt: assessedAt,
      },
      'INITIAL_ASSESSMENT',
      `KTV đánh giá sơ bộ: ${dto.preliminaryCause} - ${dto.proposedSolution}`,
      undefined,
      async (tx: any, wo: any) => {
        // Tính thời gian phản hồi kể từ khi xưởng báo sự cố (MaintenanceRequest)
        let responseDurationHours: number | null = null;
        let isWithinSla4h = true;

        if (wo.requestId) {
          // Tính thời gian phản hồi trong giờ làm việc (08:00 - 17:00, trừ Chủ Nhật)
          // Mốc bắt đầu = thời điểm giao việc cho KTV (ASSIGN log hoặc lúc tạo WO nếu đã có KTV)
          let assignmentTime = wo.createdAt ? new Date(wo.createdAt) : assessedAt;
          const assignLog = await tx.workOrderExecutionLog.findFirst({
            where: { workOrderId: id, actionType: 'ASSIGN' },
            orderBy: { recordedAt: 'asc' },
            select: { recordedAt: true },
          });
          if (assignLog) {
            assignmentTime = new Date(assignLog.recordedAt);
          }

          if (isExemptFrom4hSla(assignmentTime)) {
            // Sự cố trước mốc cutoff 10/11/2026: mặc định PASS
            isWithinSla4h = true;
            responseDurationHours = calculateWorkingHoursBetween(assignmentTime, assessedAt);
          } else {
            responseDurationHours = calculateWorkingHoursBetween(assignmentTime, assessedAt);
            isWithinSla4h = responseDurationHours <= 4.0;
          }

          // Cập nhật initialRespondedAt lên MaintenanceRequest
          await tx.maintenanceRequest.update({
            where: { id: wo.requestId },
            data: { initialRespondedAt: assessedAt },
          });
        }

        // Lấy thông tin người đánh giá
        let assessorName = actorContext?.name || actorContext?.fullName || 'Kỹ thuật viên';
        let assessorDepartment = actorContext?.department || 'Cơ điện';

        if (actorContext?.id) {
          const u = await tx.user.findUnique({
            where: { id: actorContext.id },
            select: { name: true, department: true },
          });
          if (u) {
            assessorName = u.name || assessorName;
            assessorDepartment = u.department || assessorDepartment;
          }
        }

        let assessorId = actorContext?.id;
        if (!assessorId) {
          assessorId = wo.assignedTechnicianId;
        }
        if (!assessorId) {
          const fallback = await tx.user.findFirst();
          assessorId = fallback?.id;
        }

        // Lưu bản ghi IncidentInitialAssessment
        await tx.incidentInitialAssessment.upsert({
          where: { workOrderId: id },
          create: {
            workOrderId: id,
            requestId: wo.requestId || null,
            assessedById: assessorId,
            assessorName,
            assessorDepartment,
            assessedAt,
            responseDurationHours,
            isWithinSla4h,
            actualCondition: dto.actualCondition,
            preliminaryCause: dto.preliminaryCause,
            preliminaryCauseDetail: dto.preliminaryCauseDetail || null,
            proposedSolution: dto.proposedSolution,
            estimatedCompletionMinutes: dto.estimatedCompletionMinutes || 60,
            requireSpareParts: dto.requireSpareParts || false,
            sparePartsNeeded: dto.sparePartsNeeded || null,
            images: dto.images || null,
            notes: dto.notes || null,
          },
          update: {
            assessedById: assessorId,
            assessorName,
            assessorDepartment,
            assessedAt,
            responseDurationHours,
            isWithinSla4h,
            actualCondition: dto.actualCondition,
            preliminaryCause: dto.preliminaryCause,
            preliminaryCauseDetail: dto.preliminaryCauseDetail || null,
            proposedSolution: dto.proposedSolution,
            estimatedCompletionMinutes: dto.estimatedCompletionMinutes || 60,
            requireSpareParts: dto.requireSpareParts || false,
            sparePartsNeeded: dto.sparePartsNeeded || null,
            images: dto.images || null,
            notes: dto.notes || null,
          },
        });
      },
      actorContext,
    );
  }

  async start(id: string, dto: { expectedVersion: number }, actorContext?: { id: string; role: string }) {
    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'IN_PROGRESS',
      { actualStartDate: new Date() },
      'START',
      'Bắt đầu thực hiện công việc',
      undefined,
      undefined,
      actorContext,
    );
  }

  async pause(id: string, dto: { reason: string; expectedVersion: number }, actorContext?: { id: string; role: string }) {
    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'ON_HOLD',
      { _pauseReason: dto.reason },
      'PAUSE',
      'Tạm dừng sửa chữa',
      dto.reason,
      undefined,
      actorContext,
    );
  }

  async resume(id: string, dto: { expectedVersion: number }, actorContext?: { id: string; role: string }) {
    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'IN_PROGRESS',
      {},
      'RESUME',
      'Tiếp tục thực hiện công việc',
      undefined,
      undefined,
      actorContext,
    );
  }

  private async assertHasRepairRecord(client: any, workOrderId: string) {
    const [completedSession, manualRepairLog] = await Promise.all([
      client.workOrderWorkSession.findFirst({
        where: {
          workOrderId,
          status: { in: ['COMPLETED', 'AUTO_CLOSED'] },
        },
        select: { id: true },
      }),
      client.workOrderExecutionLog.findFirst({
        where: {
          workOrderId,
          actionType: ExecutionLogActionType.LOG,
        },
        select: { id: true },
      }),
    ]);

    if (!completedSession && !manualRepairLog) {
      throw new BadRequestException(
        'Chưa có ghi nhận sửa chữa nào. Vui lòng bấm "Bắt đầu" và "Chốt phiên" làm việc (hoặc thêm nhật ký sửa chữa) trước khi bàn giao.'
      );
    }
  }

  async complete(id: string, dto: CompleteWorkOrderDto, actorContext?: { id: string; role: string }) {
    const extraOperations = async (tx: any, wo: any) => {
      const openSession = await tx.workOrderWorkSession.findFirst({
        where: { workOrderId: id, status: 'IN_PROGRESS' },
      });
      if (openSession) {
        throw new BadRequestException('Vui lòng bấm Kết thúc phiên làm việc để chốt giờ làm trước khi gửi bàn giao.');
      }

      await this.assertHasRepairRecord(tx, id);

      const neededQuantities: Record<string, { required: number; name: string; itemCode: string; available: number; unitPrice: number }> = {};
      for (const item of wo.items) {
        if (!neededQuantities[item.inventoryItemId]) {
          neededQuantities[item.inventoryItemId] = {
            required: 0,
            name: item.inventoryItem.name,
            itemCode: item.inventoryItem.itemCode,
            available: item.inventoryItem.quantity,
            unitPrice: item.unitPrice,
          };
        }
        neededQuantities[item.inventoryItemId].required += item.quantity;
      }

      for (const itemId of Object.keys(neededQuantities)) {
        const check = neededQuantities[itemId];
        if (check.required > check.available) {
          throw new BadRequestException({
            message: 'INSUFFICIENT_STOCK',
            details: { itemId, itemCode: check.itemCode, required: check.required, available: check.available }
          });
        }
        await tx.inventoryItem.update({
          where: { id: itemId },
          data: { quantity: { decrement: check.required } },
        });

        await tx.inventoryTransaction.create({
          data: {
            inventoryItemId: itemId,
            transactionType: 'ISSUE',
            quantity: check.required,
            unitPrice: check.unitPrice,
            totalAmount: check.required * check.unitPrice,
            quantityBefore: check.available,
            quantityAfter: check.available - check.required,
            actedById: actorContext?.id || null,
            reference: `WorkOrder complete: ${wo.orderCode}`,
          }
        });
      }
    };

    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'COMPLETED',
      {
        completedAt: new Date(),
        actualEndDate: new Date(),
        failureCause: dto.failureCause || null,
        solution: dto.solution || null,
        _completionFields: {
          workDone: dto.workDone,
          equipmentStatusAfter: dto.equipmentStatusAfter,
          testResult: dto.testResult,
          conclusion: dto.conclusion,
          recommendations: dto.recommendation,
        }
      },
      'COMPLETE',
      'Xác nhận hoàn thành sửa chữa',
      undefined,
      extraOperations,
      actorContext,
    );
  }

  async escalate(id: string, dto: EscalateWorkOrderDto, actorContext?: { id: string; role: string }) {
    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'PENDING',
      {
        handlingRoute: HandlingRoute.TECHNICAL_MAINTENANCE_SUPPORT,
        assignedTechnicianId: null,
      },
      'ESCALATE',
      `Xưởng không tự xử lý được, chuyển hỗ trợ kỹ thuật. Lý do: ${dto.reason}`,
      dto.reason,
      undefined,
      actorContext,
    );
  }

  async classify(id: string, dto: ClassifyWorkOrderDto, actorContext?: { id: string; role: string }) {
    const actorId = actorContext?.id;
    if (!actorId) throw new BadRequestException('Yêu cầu định danh người thực hiện phân loại');

    const user = await this.prisma.user.findUnique({ where: { id: actorId }, include: { customRole: true } });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');
    const hasExplicitRbac = Boolean(user.customRole || user.customPermissions);

    if (hasExplicitRbac) {
      if (!isGlobalAdmin(user) && !hasPermission(user, 'work_orders:edit')) {
        throw new ForbiddenException('Bạn không có quyền thực hiện phân loại Work Order này.');
      }
    } else {
      const unitType = this.getPerformerUnitType(user);
      if (unitType !== PerformerUnitType.TECHNICAL && user.role !== 'ADMIN' && user.role !== 'MANAGER' && !user.department?.toLowerCase().includes('xưởng')) {
        throw new ForbiddenException('Bạn không có quyền thực hiện phân loại Work Order này.');
      }
    }

    const wo = await this.prisma.workOrder.findUnique({ where: { id } });
    if (!wo) throw new NotFoundException('Không tìm thấy phiếu bảo trì');
    if (wo.status !== 'PENDING' || wo.classificationResult) {
      throw new ConflictException('Work Order đã được phân loại trước đó.');
    }

    const nextStatus = dto.classificationResult === 'WORKSHOP_CONTINUE' ? 'ASSIGNED' : 'PENDING';
    const nextRoute = dto.classificationResult === 'WORKSHOP_CONTINUE' ? HandlingRoute.WORKSHOP_SELF_HANDLE : HandlingRoute.TECHNICAL_MAINTENANCE_SUPPORT;

    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      nextStatus,
      {
        handlingRoute: nextRoute,
        classificationNotes: dto.classificationNotes,
        classificationResult: dto.classificationResult,
        classificationReporterId: actorId,
      },
      'CLASSIFY',
      `Phân loại kết quả: ${dto.classificationResult}. Nhận xét: ${dto.classificationNotes}`,
      undefined,
      undefined,
      actorContext,
    );
  }

  async assignExecutor(id: string, dto: AssignWorkOrderDto, actorContext?: UserWithPermissions & { id: string; role: string }) {
    if (actorContext) {
      let actor: UserWithPermissions | null = actorContext;
      if (actorContext.customRole === undefined && actorContext.customPermissions === undefined) {
        actor = await this.prisma.user.findUnique({
          where: { id: actorContext.id },
          include: { customRole: true },
        });
      }
      if (!actor) {
        throw new ForbiddenException('Người dùng không tồn tại.');
      }
      if (!hasPermission(actor, 'work_orders:assign')) {
        throw new ForbiddenException('Bạn không có quyền phân công hoặc đổi người phụ trách cho phiếu bảo trì này.');
      }
    }

    return this.assign(id, dto, actorContext);
  }

  async submitHandover(id: string, dto: SubmitHandoverDto, actorContext?: { id: string; role: string }) {
    const openSession = await this.prisma.workOrderWorkSession.findFirst({
      where: { workOrderId: id, status: 'IN_PROGRESS' },
    });
    if (openSession) {
      throw new BadRequestException('Vui lòng bấm Kết thúc phiên làm việc để chốt giờ làm trước khi gửi bàn giao.');
    }

    await this.assertHasRepairRecord(this.prisma, id);

    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'COMPLETED',
      {
        _completionFields: {
          workDone: dto.workDone,
          equipmentStatusAfter: dto.equipmentStatusAfter,
          testResult: dto.testResult,
          conclusion: dto.conclusion,
          recommendations: dto.recommendation,
        }
      },
      'HANDOVER_SUBMIT',
      'Đã hoàn thành sửa chữa, đề nghị bàn giao nghiệm thu',
      undefined,
      undefined,
      actorContext,
    );
  }

  async acceptHandover(id: string, dto: AcceptHandoverDto, actorContext?: { id: string; role: string }) {
    let fullComment = `[Xưởng Nghiệm thu] ${dto.comment}`;
    if (dto.testRunResult) fullComment += ` | Chạy thử: ${dto.testRunResult}`;
    if (dto.cleanlinessResult) fullComment += ` | Vệ sinh: ${dto.cleanlinessResult}`;

    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'INSPECTION',
      {
        _completionFields: {
          testResult: dto.testRunResult || null,
          recommendations: dto.cleanlinessResult || null,
          conclusion: 'Xưởng nghiệm thu đạt - Chờ QA thẩm định',
        },
      },
      'HANDOVER_ACCEPT',
      fullComment,
      undefined,
      undefined,
      actorContext,
    );
  }

  async qaVerify(id: string, dto: QaVerifyWorkOrderDto, actorContext?: { id: string; role: string }) {
    let fullComment = `[QA Nghiệm thu] ${dto.comment}`;
    if (dto.gmpImpactAssessment) fullComment += ` | Đánh giá GMP: ${dto.gmpImpactAssessment}`;
    if (dto.lineClearanceResult) fullComment += ` | Cấp phép bàn giao SX: ${dto.lineClearanceResult}`;

    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'VERIFIED',
      {
        verifiedAt: new Date(),
        _completionFields: {
          testResult: dto.gmpImpactAssessment || null,
          recommendations: dto.lineClearanceResult || null,
          conclusion: 'QA thẩm định & nghiệm thu đạt',
        },
      },
      'QA_VERIFY',
      fullComment,
      undefined,
      undefined,
      actorContext,
    );
  }

  async qaReject(id: string, dto: QaRejectWorkOrderDto, actorContext?: { id: string; role: string }) {
    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'IN_PROGRESS',
      {},
      'QA_REJECT',
      `[QA Từ chối] Yêu cầu xử lý lại. Lý do: ${dto.reason}`,
      dto.reason,
      undefined,
      actorContext,
    );
  }

  async rejectHandover(id: string, dto: RejectHandoverDto, actorContext?: { id: string; role: string }) {
    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'IN_PROGRESS',
      {},
      'HANDOVER_REJECT',
      `Từ chối nhận bàn giao nghiệm thu. Lý do: ${dto.reason}`,
      dto.reason,
      undefined,
      actorContext,
    );
  }

  async reopen(id: string, dto: { expectedVersion: number; reason?: string }, actorContext?: { id: string; role: string }) {
    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'IN_PROGRESS',
      { completedAt: null, actualEndDate: null },
      'REOPEN',
      dto.reason || 'Yêu cầu xử lý lại',
      undefined,
      undefined,
      actorContext,
    );
  }

  async verify(id: string, dto: { expectedVersion: number; comment?: string }, actorContext?: { id: string; role: string }) {
    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'VERIFIED',
      { verifiedAt: new Date() },
      'VERIFY',
      dto.comment || 'Nghiệm thu hoàn tất',
      undefined,
      undefined,
      actorContext,
    );
  }

  async close(id: string, dto: { expectedVersion: number }, actorContext?: { id: string; role: string }) {
    const result = await this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'CLOSED',
      { closedAt: new Date() },
      'CLOSE',
      'Đóng phiếu bảo trì vĩnh viễn',
      undefined,
      undefined,
      actorContext,
    );

    if (result && result.scheduleId) {
      await this.prisma.maintenanceSchedule.updateMany({
        where: { id: result.scheduleId },
        data: { lastCompletedAt: new Date(), updatedAt: new Date() },
      }).catch(() => { });
    }

    return result;
  }

  async cancel(id: string, dto: { reason: string; expectedVersion: number }, actorContext?: { id: string; role: string }) {
    if (!dto.reason || !dto.reason.trim()) {
      throw new BadRequestException('Lý do hủy là bắt buộc.');
    }

    const wo = await this.findOne(id);
    if (wo.status === 'CANCELLED') {
      throw new BadRequestException('Phiếu bảo trì này đã được đánh dấu hủy trước đó.');
    }
    if (['CLOSED', 'VERIFIED'].includes(wo.status)) {
      throw new BadRequestException('Không thể hủy phiếu bảo trì đã nghiệm thu hoặc đóng.');
    }

    const actorId = actorContext?.id;
    let actorUser: any = null;
    if (actorId) {
      actorUser = await this.prisma.user.findUnique({ where: { id: actorId }, include: { customRole: true } });
    }

    const isAssigned = Boolean(actorId && (
      wo.assignedTechnicianId === actorId ||
      (Array.isArray(wo.assignedTechnicianIds as any) && (wo.assignedTechnicianIds as string[]).includes(actorId))
    ));
    const isOwnerOrAssigned = Boolean(isAssigned && ['PENDING', 'ASSIGNED'].includes(wo.status));
    const isPrivileged = isGlobalAdmin(actorUser) || hasPermission(actorUser, 'work_orders:cancel');

    if (!isOwnerOrAssigned && !isPrivileged) {
      throw new ForbiddenException('Bạn không có quyền đánh dấu hủy phiếu bảo trì này.');
    }
    return this.updateStatusTransaction(
      id,
      dto.expectedVersion,
      'CANCELLED',
      {},
      'CANCEL',
      'Hủy phiếu bảo trì',
      dto.reason,
      undefined,
      actorContext,
    );
  }

  async updateStatusLegacy(id: string, body: any, actorContext?: { id: string; role: string }) {
    const wo = await this.findOne(id);
    const expectedVersion = wo.version;
    const targetStatus = body.status as WorkOrderStatus;

    switch (targetStatus) {
      case 'ASSIGNED':
        return this.assign(id, { technicianName: body.technicianName || 'Kỹ thuật viên', expectedVersion }, actorContext);
      case 'IN_PROGRESS':
        if (wo.status === 'ON_HOLD') {
          return this.resume(id, { expectedVersion }, actorContext);
        } else if (wo.status === 'COMPLETED') {
          return this.reopen(id, { expectedVersion, reason: 'Reopened from legacy' }, actorContext);
        } else {
          return this.start(id, { expectedVersion }, actorContext);
        }
      case 'ON_HOLD':
        return this.pause(id, { reason: body.reason || 'Legacy pause', expectedVersion }, actorContext);
      case 'COMPLETED':
        return this.complete(id, {
          expectedVersion,
          failureCause: body.failureCause,
          solution: body.solution,
          workDone: body.workDone,
          equipmentStatusAfter: body.equipmentStatusAfter,
          testResult: body.testResult,
          conclusion: body.conclusion,
          recommendation: body.recommendation,
        }, actorContext);
      case 'VERIFIED':
        return this.verify(id, { expectedVersion, comment: 'Nghiệm thu từ legacy' }, actorContext);
      case 'CLOSED':
        return this.close(id, { expectedVersion }, actorContext);
      case 'CANCELLED':
        return this.cancel(id, { reason: body.reason || 'Legacy cancel', expectedVersion }, actorContext);
      default:
        throw new BadRequestException(`Trạng thái không hợp lệ: ${targetStatus}`);
    }
  }

  async addItem(id: string, itemDto: { inventoryItemId: string; quantity: number }, actor?: UserWithPermissions | null) {
    if (actor && !hasPermission(actor, 'work_orders:edit')) {
      throw new ForbiddenException('Bạn không có quyền cập nhật vật tư phiếu sửa chữa.');
    }
    await this.findOne(id, actor);
    return this.prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUnique({ where: { id } });
      if (!wo) throw new NotFoundException('Không tìm thấy phiếu bảo trì');

      if (wo.status === 'CLOSED' || wo.status === 'CANCELLED') {
        throw new BadRequestException('Phiếu bảo trì đã đóng hoặc hủy, không thể thêm vật tư');
      }

      const invItem = await tx.inventoryItem.findUnique({ where: { id: itemDto.inventoryItemId } });
      if (!invItem) throw new NotFoundException('Vật tư không tồn tại');

      const unitPrice = invItem.unitPrice;
      await tx.workOrderItem.create({
        data: {
          workOrderId: id,
          inventoryItemId: itemDto.inventoryItemId,
          quantity: itemDto.quantity,
          unitPrice,
        },
      });

      const items = await tx.workOrderItem.findMany({ where: { workOrderId: id } });
      const totalCost = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);

      const updatedWo = await tx.workOrder.update({
        where: { id },
        data: { totalCost },
        include: { items: { include: { inventoryItem: true } } },
      });

      return updatedWo;
    });
  }

  async remove(id: string, actorContext?: any) {
    const wo = await this.findOne(id);
    if (!hasPermission(actorContext, 'work_orders:delete')) {
      throw new ForbiddenException('Bạn không có quyền xóa phiếu bảo trì này (yêu cầu quyền work_orders:delete).');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Tìm toàn bộ executionLogIds của work order này
      const execLogs = await tx.workOrderExecutionLog.findMany({
        where: { workOrderId: id },
        select: { id: true },
      });
      const execLogIds = execLogs.map((l) => l.id);

      // 2. Tìm toàn bộ checklistExecutionIds của work order này
      const checkExecs = await tx.checklistExecution.findMany({
        where: { workOrderId: id },
        select: { id: true },
      });
      const checkExecIds = checkExecs.map((e) => e.id);
      const checkItems = await tx.checklistExecutionItem.findMany({
        where: { executionId: { in: checkExecIds } },
        select: { id: true },
      });
      const checkItemIds = checkItems.map((i) => i.id);

      // A. Xóa tất cả attachments liên quan đến work order, execution logs, checklist
      await tx.attachment.deleteMany({
        where: {
          OR: [
            { workOrderId: id },
            { executionLogId: { in: execLogIds } },
            { entityType: 'WorkOrder', entityId: id },
            { entityType: 'ChecklistExecution', entityId: { in: checkExecIds } },
            { entityType: 'ChecklistExecutionItem', entityId: { in: checkItemIds } },
          ],
        },
      });

      // B. Bẻ gãy liên kết tự tham chiếu adjustedLogId trong WorkOrderExecutionLog
      await tx.workOrderExecutionLog.updateMany({
        where: { workOrderId: id },
        data: { adjustedLogId: null },
      });

      // C. Xóa các bản ghi nhật ký thực thi WorkOrderExecutionLog
      await tx.workOrderExecutionLog.deleteMany({ where: { workOrderId: id } });

      // D. Xóa các mục kiểm tra checklist và checklist execution
      if (checkExecIds.length > 0) {
        await tx.checklistExecutionItem.deleteMany({ where: { executionId: { in: checkExecIds } } });
        await tx.checklistExecution.deleteMany({ where: { workOrderId: id } });
      }

      // E. Ngắt liên kết giao dịch kho và lịch trình trước khi xóa work order item
      await tx.inventoryTransaction.updateMany({
        where: { workOrderId: id },
        data: { workOrderId: null, workOrderItemId: null },
      });
      await tx.scheduleHistory.updateMany({
        where: { workOrderId: id },
        data: { workOrderId: null },
      });

      // F. Xóa vật tư work order items
      await tx.workOrderItem.deleteMany({ where: { workOrderId: id } });

      // G. Xóa lịch sử luồng duyệt của WorkOrder
      await tx.workflowHistory.deleteMany({
        where: {
          entityType: 'WorkOrder',
          entityId: id,
        },
      });

      // H. Xóa chính bản ghi WorkOrder
      await tx.workOrder.delete({ where: { id } });

      // I. Tính toán lại trạng thái thiết bị
      await this.equipmentStatus.calculateAndSetStatus(wo.equipmentId, tx);

      return { success: true, message: `Đã xóa phiếu bảo trì ${wo.orderCode} thành công.` };
    });

    this.eventEmitter.emit('data.changed', {
      entity: 'WORK_ORDER',
      action: 'DELETED',
      id,
      metadata: { orderCode: wo.orderCode, equipmentId: wo.equipmentId },
    });
    this.eventEmitter.emit('data.changed', {
      entity: 'EQUIPMENT',
      action: 'UPDATED',
      id: wo.equipmentId,
    });

    return result;
  }

  // ==================== WORK ORDER WORK SESSIONS ====================

  calculateWorkingMinutes(startedAt: Date, endedAt: Date): number {
    let totalMinutes = 0;
    const current = new Date(startedAt.getTime());

    while (current < endedAt) {
      const year = current.getFullYear();
      const month = current.getMonth();
      const date = current.getDate();

      const dayStart = new Date(year, month, date, 8, 0, 0, 0);
      const lunchStart = new Date(year, month, date, 12, 0, 0, 0);
      const lunchEnd = new Date(year, month, date, 13, 0, 0, 0);
      const dayEnd = new Date(year, month, date, 17, 0, 0, 0);

      const dayEffectiveEnd = new Date(year, month, date, 23, 59, 59, 999);
      const segmentEnd = endedAt < dayEffectiveEnd ? endedAt : dayEffectiveEnd;

      // Morning interval: 08:00 -> 12:00
      const morningStart = new Date(Math.max(current.getTime(), dayStart.getTime()));
      const morningEnd = new Date(Math.min(segmentEnd.getTime(), lunchStart.getTime()));
      if (morningStart < morningEnd) {
        totalMinutes += Math.round((morningEnd.getTime() - morningStart.getTime()) / (1000 * 60));
      }

      // Afternoon interval: 13:00 -> 17:00
      const afternoonStart = new Date(Math.max(current.getTime(), lunchEnd.getTime()));
      const afternoonEnd = new Date(Math.min(segmentEnd.getTime(), dayEnd.getTime()));
      if (afternoonStart < afternoonEnd) {
        totalMinutes += Math.round((afternoonEnd.getTime() - afternoonStart.getTime()) / (1000 * 60));
      }

      current.setDate(current.getDate() + 1);
      current.setHours(0, 0, 0, 0);
    }

    return Math.max(0, totalMinutes);
  }

  async getActiveSession(workOrderId: string, userId: string, actor?: UserWithPermissions | null) {
    const wo = await this.findOne(workOrderId, actor);
    return this.prisma.workOrderWorkSession.findFirst({
      where: {
        workOrderId: wo.id,
        userId,
        status: 'IN_PROGRESS',
      },
      include: {
        user: { select: { id: true, name: true, specialty: true } },
      },
    });
  }

  async startWorkSession(workOrderId: string, userId: string, dto?: StartWorkOrderSessionDto, actor?: UserWithPermissions | null) {
    if (actor && !hasPermission(actor, 'work_orders:execute')) {
      throw new ForbiddenException('Bạn không có quyền bắt đầu phiên làm việc.');
    }
    await this.findOne(workOrderId, actor);
    const wo = await this.prisma.workOrder.findUnique({
      where: { id: workOrderId },
      include: { equipment: true, initialAssessment: true },
    });
    if (!wo) throw new NotFoundException('Không tìm thấy phiếu sửa chữa');

    if (Boolean(wo.requestId) && !wo.initialAssessment) {
      throw new BadRequestException('Vui lòng hoàn thành Đánh giá sơ bộ sự cố (SLA 4h) trước khi bắt đầu phiên làm việc.');
    }

    // Chốt phiên đang chạy ở phiếu khác của người này nếu có
    const activeElsewhere = await this.prisma.workOrderWorkSession.findFirst({
      where: {
        userId,
        status: 'IN_PROGRESS',
        workOrderId: { not: workOrderId },
      },
    });
    if (activeElsewhere) {
      const now = new Date();
      const cutoff17 = new Date(activeElsewhere.startedAt);
      cutoff17.setHours(17, 0, 0, 0);
      const effectiveEnd = now > cutoff17 && activeElsewhere.startedAt < cutoff17 ? cutoff17 : now;
      const durationMinutes = this.calculateWorkingMinutes(activeElsewhere.startedAt, effectiveEnd);
      const durationHours = parseFloat((durationMinutes / 60).toFixed(2));

      await this.prisma.workOrderWorkSession.update({
        where: { id: activeElsewhere.id },
        data: {
          endedAt: effectiveEnd,
          durationMinutes,
          durationHours,
          status: 'AUTO_CLOSED',
          resultNotes: 'Tự động dừng khi bắt đầu làm phiếu sửa chữa khác',
        },
      });

      // Cập nhật actualHours phiếu cũ
      const otherSessions = await this.prisma.workOrderWorkSession.findMany({
        where: { workOrderId: activeElsewhere.workOrderId, status: { in: ['COMPLETED', 'AUTO_CLOSED'] } },
      });
      const otherTotalHours = parseFloat(otherSessions.reduce((acc, s) => acc + (s.durationHours || 0), 0).toFixed(2));
      await this.prisma.workOrder.update({
        where: { id: activeElsewhere.workOrderId },
        data: { actualHours: otherTotalHours },
      });
    }

    // Đã có phiên trên chính phiếu này chưa?
    const existing = await this.prisma.workOrderWorkSession.findFirst({
      where: {
        workOrderId,
        userId,
        status: 'IN_PROGRESS',
      },
    });
    if (existing) {
      return existing;
    }

    // Đếm số phiên đã có để đánh số phiên
    const count = await this.prisma.workOrderWorkSession.count({
      where: { workOrderId },
    });

    const now = new Date();
    const session = await this.prisma.workOrderWorkSession.create({
      data: {
        workOrderId,
        userId,
        sessionIndex: count + 1,
        startedAt: now,
        taskContent: dto?.taskContent || null,
        status: 'IN_PROGRESS',
      },
      include: {
        user: { select: { id: true, name: true, specialty: true } },
      },
    });

    // Nếu WO đang PENDING hoặc ASSIGNED hoặc ON_HOLD, chuyển sang IN_PROGRESS
    if (['PENDING', 'ASSIGNED', 'ON_HOLD'].includes(wo.status)) {
      await this.prisma.workOrder.update({
        where: { id: workOrderId },
        data: {
          status: 'IN_PROGRESS',
          actualStartDate: wo.actualStartDate || now,
        },
      });
    }

    return session;
  }

  async stopWorkSession(workOrderId: string, userId: string, dto?: StopWorkOrderSessionDto, actor?: UserWithPermissions | null) {
    if (actor && !hasPermission(actor, 'work_orders:execute')) {
      throw new ForbiddenException('Bạn không có quyền kết thúc phiên làm việc.');
    }
    await this.findOne(workOrderId, actor);
    const active = await this.prisma.workOrderWorkSession.findFirst({
      where: {
        workOrderId,
        userId,
        status: 'IN_PROGRESS',
      },
    });
    if (!active) {
      throw new BadRequestException('Không tìm thấy phiên làm việc đang chạy để kết thúc');
    }

    const now = new Date();
    // Khung 17h cutoff nếu quên tắt qua ngày
    const cutoff17 = new Date(active.startedAt);
    cutoff17.setHours(17, 0, 0, 0);
    const effectiveEnd = now > cutoff17 && active.startedAt < cutoff17 ? cutoff17 : now;

    const durationMinutes = this.calculateWorkingMinutes(active.startedAt, effectiveEnd);
    const durationHours = parseFloat((durationMinutes / 60).toFixed(2));

    const photosStr = dto?.photos && dto.photos.length > 0 ? JSON.stringify(dto.photos) : null;
    const materialsStr = dto?.materialsUsed && dto.materialsUsed.length > 0 ? JSON.stringify(dto.materialsUsed) : null;

    const updatedSession = await this.prisma.workOrderWorkSession.update({
      where: { id: active.id },
      data: {
        endedAt: effectiveEnd,
        durationMinutes,
        durationHours,
        taskContent: dto?.taskContent || active.taskContent,
        resultNotes: dto?.resultNotes || null,
        photos: photosStr,
        materialsUsed: materialsStr,
        status: 'COMPLETED',
      },
      include: {
        user: { select: { id: true, name: true, specialty: true } },
      },
    });

    // Cập nhật tổng actualHours vào WorkOrder
    const allFinishedSessions = await this.prisma.workOrderWorkSession.findMany({
      where: { workOrderId, status: { in: ['COMPLETED', 'AUTO_CLOSED'] } },
    });
    const totalActualHours = parseFloat(
      allFinishedSessions.reduce((acc, s) => acc + (s.durationHours || 0), 0).toFixed(2)
    );

    const wo = await this.prisma.workOrder.findUnique({
      where: { id: workOrderId },
      include: { equipment: true },
    });

    await this.prisma.workOrder.update({
      where: { id: workOrderId },
      data: {
        actualHours: totalActualHours,
        actualEndDate: effectiveEnd,
      },
    });

    // Đồng bộ tạo bản ghi WorkOrderExecutionLog
    if (wo) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      await this.prisma.workOrderExecutionLog.create({
        data: {
          workOrderId,
          equipmentId: wo.equipmentId,
          performedById: userId,
          performerUnitType: user?.role === 'TECHNICIAN' ? PerformerUnitType.TECHNICAL : PerformerUnitType.WORKSHOP,
          handlingRoute: wo.handlingRoute,
          actionType: ExecutionLogActionType.LOG,
          content: dto?.taskContent || active.taskContent || `Kết thúc phiên làm việc #${active.sessionIndex} (${durationHours} giờ)`,
          result: dto?.resultNotes || `Đạt ${durationHours} giờ công`,
          notes: materialsStr ? `Vật tư: ${materialsStr}` : undefined,
        },
      });
    }

    return updatedSession;
  }

  async getWorkSessions(workOrderId: string, actor?: UserWithPermissions | null) {
    const wo = await this.findOne(workOrderId, actor);
    return this.prisma.workOrderWorkSession.findMany({
      where: { workOrderId: wo.id },
      include: {
        user: { select: { id: true, name: true, specialty: true, role: true } },
      },
      orderBy: { startedAt: 'asc' },
    });
  }
}

