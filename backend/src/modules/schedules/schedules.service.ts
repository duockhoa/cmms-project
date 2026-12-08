import { scheduleScope } from '../../common/auth/resource-scope';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { HandlingRoute } from '@prisma/client';
import {
  CreateScheduleDto,
  UpdateScheduleDto,
  ActivateScheduleDto,
  PauseScheduleDto,
  CompleteScheduleDto,
  CancelScheduleDto,
  GenerateWorkOrderDto,
} from './dto/schedules.dto';
import { SCHEDULE_STATUS, SCHEDULE_FREQUENCY_TYPE } from './schedules.constants';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NotificationEvents } from '../notifications/events/notification-events.constants';
import { ScheduleWorkOrderGeneratedEvent } from '../notifications/events/schedule.events';
import { EquipmentStatusService } from '../equipment/equipment-status.service';
import { isGlobalAdmin, hasPermission } from '../../common/utils/rbac.helper';

@Injectable()
export class SchedulesService implements OnModuleInit, OnModuleDestroy {
  private bootScan?: ReturnType<typeof setImmediate>;
  private periodicScan?: ReturnType<typeof setInterval>;

  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
    private equipmentStatus: EquipmentStatusService,
  ) {}

  async onModuleInit() {
    if (process.env.NODE_ENV === 'development' && process.env.LOCAL_REVIEW_MODE === 'true') return;
    // Non-blocking boot-time scan for due maintenance schedules
    this.bootScan = setImmediate(async () => {
      try {
        const summary = await this.processDueSchedules();
        if (summary.generated > 0) {
          console.log(`[AutoScheduler] Boot scan: generated ${summary.generated} work order(s) for due schedules.`);
        }
      } catch (err: any) {
        console.warn(`[AutoScheduler] Boot scan notice: ${err.message}`);
      }
    });

    // Periodic background check every 6 hours
    const SIX_HOURS = 6 * 60 * 60 * 1000;
    this.periodicScan = setInterval(async () => {
      try {
        const summary = await this.processDueSchedules();
        if (summary.generated > 0) {
          console.log(`[AutoScheduler] Periodic scan: generated ${summary.generated} work order(s) for due schedules.`);
        }
      } catch (err: any) {
        console.warn(`[AutoScheduler] Periodic scan error: ${err.message}`);
      }
    }, SIX_HOURS);
  }

  onModuleDestroy() {
    if (this.bootScan) clearImmediate(this.bootScan);
    if (this.periodicScan) clearInterval(this.periodicScan);
  }

  private async validateActedBy(tx: any, actedById?: string) {
    if (!actedById || actedById.trim() === '') {
      throw new BadRequestException('Người thực hiện (actedById) là bắt buộc');
    }
    const user = await tx.user.findUnique({ where: { id: actedById.trim() } });
    if (!user || !user.isActive) {
      throw new BadRequestException(`Người thực hiện (actedById) không tồn tại hoặc đã bị vô hiệu hóa: ${actedById}`);
    }
    return user;
  }

  // ─── NEXT DUE DATE MATH & DRIFT PREVENTION ───
  public calculateNextDueDate(
    currentDueDate: Date,
    frequencyType: string,
    frequencyInterval: number,
    anchorDayOfMonth?: number,
  ): Date {
    const next = new Date(currentDueDate.getTime());
    const interval = Math.max(1, frequencyInterval);

    switch (frequencyType) {
      case SCHEDULE_FREQUENCY_TYPE.DAILY:
        next.setUTCDate(next.getUTCDate() + interval);
        break;

      case SCHEDULE_FREQUENCY_TYPE.WEEKLY:
        next.setUTCDate(next.getUTCDate() + interval * 7);
        break;

      case SCHEDULE_FREQUENCY_TYPE.MONTHLY:
      case SCHEDULE_FREQUENCY_TYPE.QUARTERLY:
      case SCHEDULE_FREQUENCY_TYPE.YEARLY: {
        let monthsToAdd = interval;
        if (frequencyType === SCHEDULE_FREQUENCY_TYPE.QUARTERLY) monthsToAdd = interval * 3;
        if (frequencyType === SCHEDULE_FREQUENCY_TYPE.YEARLY) monthsToAdd = interval * 12;

        const targetAnchorDay = anchorDayOfMonth || currentDueDate.getUTCDate();
        const targetYear = next.getUTCFullYear();
        const targetMonth = next.getUTCMonth() + monthsToAdd;

        // Set to 1st day of target month first to avoid roll-over
        next.setUTCFullYear(targetYear, targetMonth, 1);

        // Find max days in target month
        const maxDaysInMonth = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
        next.setUTCDate(Math.min(targetAnchorDay, maxDaysInMonth));
        break;
      }

      default:
        next.setUTCDate(next.getUTCDate() + interval);
        break;
    }

    return next;
  }

  /**
   * THUẬT TOÁN TỐI ƯU HÓA: Closed-Form Modular Jump
   * Tịnh tiến ngày tới mốc tương lai gần nhất trong O(1) thay vì duyệt từng bước O(K)
   */
  public projectNextFutureDueDate(
    startDate: Date,
    frequencyType: string,
    frequencyInterval: number,
    anchorDayOfMonth?: number,
    targetNow: Date = new Date(),
  ): Date {
    let date = new Date(startDate.getTime());
    if (date >= targetNow) return date;

    const interval = Math.max(1, frequencyInterval);
    const msDiff = targetNow.getTime() - date.getTime();

    if (frequencyType === SCHEDULE_FREQUENCY_TYPE.DAILY) {
      const stepMs = interval * 86400000;
      const jumps = Math.ceil(msDiff / stepMs);
      date.setUTCDate(date.getUTCDate() + jumps * interval);
    } else if (frequencyType === SCHEDULE_FREQUENCY_TYPE.WEEKLY) {
      const stepMs = interval * 7 * 86400000;
      const jumps = Math.ceil(msDiff / stepMs);
      date.setUTCDate(date.getUTCDate() + jumps * interval * 7);
    } else if (
      frequencyType === SCHEDULE_FREQUENCY_TYPE.MONTHLY ||
      frequencyType === SCHEDULE_FREQUENCY_TYPE.QUARTERLY ||
      frequencyType === SCHEDULE_FREQUENCY_TYPE.YEARLY
    ) {
      let monthsPerStep = interval;
      if (frequencyType === SCHEDULE_FREQUENCY_TYPE.QUARTERLY) monthsPerStep = interval * 3;
      if (frequencyType === SCHEDULE_FREQUENCY_TYPE.YEARLY) monthsPerStep = interval * 12;

      const approxMonthsDiff = (targetNow.getUTCFullYear() - date.getUTCFullYear()) * 12 + (targetNow.getUTCMonth() - date.getUTCMonth());
      const jumps = Math.max(0, Math.floor(approxMonthsDiff / monthsPerStep));
      if (jumps > 0) {
        date = this.calculateNextDueDate(date, frequencyType, jumps * interval, anchorDayOfMonth);
      }
      while (date < targetNow) {
        date = this.calculateNextDueDate(date, frequencyType, interval, anchorDayOfMonth);
      }
    } else {
      while (date < targetNow) {
        date = this.calculateNextDueDate(date, frequencyType, interval, anchorDayOfMonth);
      }
    }

    return date;
  }

  // ─── CREATE SCHEDULE ───
  async create(dto: CreateScheduleDto) {
    if (!dto.title || dto.title.trim() === '') {
      throw new BadRequestException('Tiêu đề (title) không được để trống');
    }
    if (!dto.equipmentId) {
      throw new BadRequestException('Thiết bị (equipmentId) là bắt buộc');
    }
    if (!dto.createdById || dto.createdById.trim() === '') {
      throw new BadRequestException('Người tạo (createdById) là bắt buộc');
    }
    if (dto.frequencyInterval <= 0) {
      throw new BadRequestException('frequencyInterval phải lớn hơn 0');
    }

    const validTypes = Object.values(SCHEDULE_FREQUENCY_TYPE);
    if (!validTypes.includes(dto.frequencyType as any)) {
      throw new BadRequestException(`frequencyType không hợp lệ: ${dto.frequencyType}`);
    }

    return this.prisma.$transaction(async (tx) => {
      await this.validateActedBy(tx, dto.createdById);

      const equipment = await tx.equipment.findUnique({ where: { id: dto.equipmentId } });
      if (!equipment || !equipment.isActive) {
        throw new BadRequestException('Thiết bị không tồn tại hoặc đã bị vô hiệu hóa');
      }

      if (dto.assignedTechnicianId) {
        const tech = await tx.user.findUnique({ where: { id: dto.assignedTechnicianId } });
        if (!tech || !tech.isActive) {
          throw new BadRequestException('Kỹ thuật viên không tồn tại hoặc đã bị vô hiệu hóa');
        }
      }

      const scheduleCount = await tx.maintenanceSchedule.count();
      const scheduleCode = `MS-${new Date().getUTCFullYear()}-${(scheduleCount + 1).toString().padStart(4, '0')}`;

      const startDate = new Date(dto.startDate);
      const anchorDayOfMonth = startDate.getUTCDate();

      let nextDueDate: Date | null = startDate;
      let nextDueMeter: number | null = null;

      if (dto.frequencyType === SCHEDULE_FREQUENCY_TYPE.OPERATING_HOURS) {
        nextDueDate = null;
        nextDueMeter = (equipment.currentOperatingHours || 0) + dto.frequencyInterval;
      }

      const schedule = await tx.maintenanceSchedule.create({
        data: {
          scheduleCode,
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
          equipmentId: dto.equipmentId,
          status: SCHEDULE_STATUS.DRAFT,
          frequencyType: dto.frequencyType,
          frequencyInterval: dto.frequencyInterval,
          startDate,
          nextDueDate,
          nextDueMeter,
          anchorDayOfMonth,
          estimatedDurationMinutes: dto.estimatedDurationMinutes || null,
          defaultPriority: dto.defaultPriority || 'MEDIUM',
          assignedTechnicianId: dto.assignedTechnicianId || null,
          createdById: dto.createdById.trim(),
          autoGenerate: dto.autoGenerate !== undefined ? dto.autoGenerate : true,
          leadTimeDays: dto.leadTimeDays || 0,
          notes: dto.notes?.trim() || null,
          checklistJson: dto.checklistJson ? JSON.stringify(dto.checklistJson) : null,
          version: 1,
        },
      });

      await tx.scheduleHistory.create({
        data: {
          scheduleId: schedule.id,
          action: 'CREATE',
          fromStatus: null,
          toStatus: SCHEDULE_STATUS.DRAFT,
          actedById: dto.createdById.trim(),
          versionBefore: null,
          versionAfter: 1,
          reason: 'Khởi tạo kế hoạch bảo trì',
        },
      });

      return schedule;
    });
  }

  // ─── ACTIVATE SCHEDULE ───
  async activate(id: string, dto: ActivateScheduleDto) {
    if (dto.expectedVersion === undefined || dto.expectedVersion === null) {
      throw new BadRequestException('expectedVersion là bắt buộc');
    }

    return this.prisma.$transaction(async (tx) => {
      const schedule = await tx.maintenanceSchedule.findUnique({ where: { id } });
      if (!schedule) throw new NotFoundException('Không tìm thấy lịch bảo trì');

      if (schedule.status === SCHEDULE_STATUS.COMPLETED || schedule.status === SCHEDULE_STATUS.CANCELLED) {
        throw new BadRequestException(`Lịch bảo trì ở trạng thái ${schedule.status} không thể kích hoạt lại`);
      }

      if (schedule.status !== SCHEDULE_STATUS.DRAFT && schedule.status !== SCHEDULE_STATUS.PAUSED) {
        throw new BadRequestException(`Không thể activate từ trạng thái ${schedule.status}`);
      }

      await this.validateActedBy(tx, dto.actedById);

      if (schedule.version !== dto.expectedVersion) {
        throw new ConflictException('Xung đột đồng thời: Bản ghi đã bị thay đổi bởi người dùng khác.');
      }

      const now = new Date();
      let nextDueDate = schedule.nextDueDate;
      let nextDueMeter = schedule.nextDueMeter;

      if (schedule.status === SCHEDULE_STATUS.DRAFT) {
        if (schedule.frequencyType === SCHEDULE_FREQUENCY_TYPE.OPERATING_HOURS) {
          const eq = await tx.equipment.findUnique({ where: { id: schedule.equipmentId } });
          nextDueMeter = (eq?.currentOperatingHours || 0) + schedule.frequencyInterval;
        } else {
          nextDueDate = this.projectNextFutureDueDate(
            schedule.startDate,
            schedule.frequencyType,
            schedule.frequencyInterval,
            schedule.anchorDayOfMonth || undefined,
            now,
          );
        }
      } else if (schedule.status === SCHEDULE_STATUS.PAUSED) {
        if (nextDueDate && nextDueDate < now && schedule.frequencyType !== SCHEDULE_FREQUENCY_TYPE.OPERATING_HOURS) {
          nextDueDate = this.projectNextFutureDueDate(
            nextDueDate,
            schedule.frequencyType,
            schedule.frequencyInterval,
            schedule.anchorDayOfMonth || undefined,
            now,
          );
        }
      }

      const res = await tx.maintenanceSchedule.updateMany({
        where: { id, version: dto.expectedVersion },
        data: {
          status: SCHEDULE_STATUS.ACTIVE,
          nextDueDate,
          nextDueMeter,
          pausedAt: null,
          pausedById: null,
          pauseReason: null,
          version: { increment: 1 },
          updatedAt: now,
        },
      });

      if (res.count === 0) {
        throw new ConflictException('Xung đột đồng thời khi kích hoạt lịch bảo trì.');
      }

      await tx.scheduleHistory.create({
        data: {
          scheduleId: id,
          action: schedule.status === SCHEDULE_STATUS.PAUSED ? 'RESUME' : 'ACTIVATE',
          fromStatus: schedule.status,
          toStatus: SCHEDULE_STATUS.ACTIVE,
          actedById: dto.actedById.trim(),
          versionBefore: dto.expectedVersion,
          versionAfter: dto.expectedVersion + 1,
          reason: schedule.status === SCHEDULE_STATUS.PAUSED ? 'Tiếp tục thực hiện lịch bảo trì' : 'Kích hoạt lịch bảo trì',
        },
      });

      return tx.maintenanceSchedule.findUnique({ where: { id } });
    });
  }

  // ─── PAUSE SCHEDULE ───
  async pause(id: string, dto: PauseScheduleDto) {
    if (!dto.reason || dto.reason.trim() === '') {
      throw new BadRequestException('Lý do tạm dừng (reason) là bắt buộc');
    }
    if (dto.expectedVersion === undefined || dto.expectedVersion === null) {
      throw new BadRequestException('expectedVersion là bắt buộc');
    }

    return this.prisma.$transaction(async (tx) => {
      const schedule = await tx.maintenanceSchedule.findUnique({ where: { id } });
      if (!schedule) throw new NotFoundException('Không tìm thấy lịch bảo trì');

      if (schedule.status !== SCHEDULE_STATUS.ACTIVE) {
        throw new BadRequestException(`Không thể tạm dừng lịch bảo trì ở trạng thái ${schedule.status}`);
      }

      await this.validateActedBy(tx, dto.actedById);

      if (schedule.version !== dto.expectedVersion) {
        throw new ConflictException('Xung đột đồng thời: Bản ghi đã bị thay đổi bởi người dùng khác.');
      }

      const now = new Date();
      const res = await tx.maintenanceSchedule.updateMany({
        where: { id, version: dto.expectedVersion },
        data: {
          status: SCHEDULE_STATUS.PAUSED,
          pausedAt: now,
          pausedById: dto.actedById.trim(),
          pauseReason: dto.reason.trim(),
          version: { increment: 1 },
          updatedAt: now,
        },
      });

      if (res.count === 0) {
        throw new ConflictException('Xung đột đồng thời khi tạm dừng lịch bảo trì.');
      }

      await tx.scheduleHistory.create({
        data: {
          scheduleId: id,
          action: 'PAUSE',
          fromStatus: SCHEDULE_STATUS.ACTIVE,
          toStatus: SCHEDULE_STATUS.PAUSED,
          reason: dto.reason.trim(),
          actedById: dto.actedById.trim(),
          versionBefore: dto.expectedVersion,
          versionAfter: dto.expectedVersion + 1,
        },
      });

      return tx.maintenanceSchedule.findUnique({ where: { id } });
    });
  }

  // ─── COMPLETE SCHEDULE ───
  async complete(id: string, dto: CompleteScheduleDto) {
    if (!dto.reason || dto.reason.trim() === '') {
      throw new BadRequestException('Lý do hoàn thành (reason) là bắt buộc');
    }
    if (dto.expectedVersion === undefined || dto.expectedVersion === null) {
      throw new BadRequestException('expectedVersion là bắt buộc');
    }

    return this.prisma.$transaction(async (tx) => {
      const schedule = await tx.maintenanceSchedule.findUnique({ where: { id } });
      if (!schedule) throw new NotFoundException('Không tìm thấy lịch bảo trì');

      if (schedule.status === SCHEDULE_STATUS.COMPLETED || schedule.status === SCHEDULE_STATUS.CANCELLED) {
        throw new BadRequestException(`Lịch bảo trì ở trạng thái ${schedule.status} không thể hoàn thành`);
      }

      await this.validateActedBy(tx, dto.actedById);

      if (schedule.version !== dto.expectedVersion) {
        throw new ConflictException('Xung đột đồng thời: Bản ghi đã bị thay đổi bởi người dùng khác.');
      }

      // Check open Maintenance Orders (and any legacy Work Orders)
      const [openMO, openWO] = await Promise.all([
        tx.maintenanceOrder.findFirst({
          where: {
            scheduleId: id,
            status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'INSPECTION', 'COMPLETED', 'VERIFIED'] },
          },
        }),
        tx.workOrder.findFirst({
          where: {
            scheduleId: id,
            status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'INSPECTION', 'COMPLETED', 'VERIFIED'] },
          },
        }),
      ]);
      const openOrder = openMO || openWO;
      if (openOrder) {
        throw new ConflictException(`Không thể hoàn thành lịch bảo trì vì vẫn còn Phiếu bảo trì mở (${openOrder.orderCode} - Status: ${openOrder.status})`);
      }

      const now = new Date();
      const res = await tx.maintenanceSchedule.updateMany({
        where: { id, version: dto.expectedVersion },
        data: {
          status: SCHEDULE_STATUS.COMPLETED,
          endDate: now,
          version: { increment: 1 },
          updatedAt: now,
        },
      });

      if (res.count === 0) {
        throw new ConflictException('Xung đột đồng thời khi hoàn thành lịch bảo trì.');
      }

      await tx.scheduleHistory.create({
        data: {
          scheduleId: id,
          action: 'COMPLETE',
          fromStatus: schedule.status,
          toStatus: SCHEDULE_STATUS.COMPLETED,
          reason: dto.reason.trim(),
          actedById: dto.actedById.trim(),
          versionBefore: dto.expectedVersion,
          versionAfter: dto.expectedVersion + 1,
        },
      });

      return tx.maintenanceSchedule.findUnique({ where: { id } });
    });
  }

  // ─── CANCEL SCHEDULE ───
  async cancel(id: string, dto: CancelScheduleDto, actorUser?: any) {
    if (!dto.reason || dto.reason.trim() === '') {
      throw new BadRequestException('Lý do hủy (reason) là bắt buộc');
    }
    if (dto.expectedVersion === undefined || dto.expectedVersion === null) {
      throw new BadRequestException('expectedVersion là bắt buộc');
    }

    return this.prisma.$transaction(async (tx) => {
      const schedule = await tx.maintenanceSchedule.findUnique({ where: { id } });
      if (!schedule) throw new NotFoundException('Không tìm thấy lịch bảo trì');

      if (schedule.status === SCHEDULE_STATUS.COMPLETED || schedule.status === SCHEDULE_STATUS.CANCELLED) {
        throw new BadRequestException(`Lịch bảo trì ở trạng thái ${schedule.status} không thể hủy`);
      }

      const actedUser = await this.validateActedBy(tx, dto.actedById);
      const userToCheck = actorUser || actedUser;
      const hasExplicitRbac = Boolean(userToCheck?.customRole || userToCheck?.customPermissions);
      const canCancelSchedule = hasExplicitRbac
        ? isGlobalAdmin(userToCheck) || hasPermission(userToCheck, 'schedules:cancel')
        : isGlobalAdmin(userToCheck) || hasPermission(userToCheck, 'schedules:cancel') || userToCheck?.role === 'MANAGER';
      if (!canCancelSchedule) {
        throw new ForbiddenException('Bạn không có quyền đánh dấu hủy kế hoạch bảo trì này.');
      }

      if (schedule.version !== dto.expectedVersion) {
        throw new ConflictException('Xung đột đồng thời: Bản ghi đã bị thay đổi bởi người dùng khác.');
      }

      const now = new Date();

      // Cascade cancel all active/open maintenance orders & any legacy work orders generated from this schedule
      const activeMaintenanceOrders = await tx.maintenanceOrder.findMany({
        where: {
          scheduleId: id,
          status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'INSPECTION'] },
        },
      });
      for (const mo of activeMaintenanceOrders) {
        await tx.maintenanceOrder.update({
          where: { id: mo.id },
          data: {
            status: 'CANCELLED',
            version: { increment: 1 },
            updatedAt: now,
          },
        });
        await tx.workflowHistory.create({
          data: {
            entityType: 'MaintenanceOrder',
            entityId: mo.id,
            action: 'CANCEL',
            fromStatus: mo.status,
            toStatus: 'CANCELLED',
            comment: `Tự động hủy do Kế hoạch bảo trì ${schedule.scheduleCode} (${schedule.title}) bị đánh dấu hủy.`,
            reason: dto.reason.trim(),
            actedById: dto.actedById.trim(),
          },
        });
      }

      const activeWorkOrders = await tx.workOrder.findMany({
        where: {
          scheduleId: id,
          status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'INSPECTION'] },
        },
      });

      if (activeWorkOrders.length > 0) {
        for (const wo of activeWorkOrders) {
          await tx.workOrder.update({
            where: { id: wo.id },
            data: {
              status: 'CANCELLED',
              version: { increment: 1 },
              updatedAt: now,
            },
          });

          await tx.workflowHistory.create({
            data: {
              entityType: 'WorkOrder',
              entityId: wo.id,
              action: 'CANCEL',
              fromStatus: wo.status,
              toStatus: 'CANCELLED',
              comment: `Tự động hủy do Kế hoạch bảo trì ${schedule.scheduleCode} (${schedule.title}) bị đánh dấu hủy.`,
              reason: dto.reason.trim(),
              actedById: dto.actedById.trim(),
            },
          });
        }
      }

      await this.equipmentStatus.calculateAndSetStatus(schedule.equipmentId, tx);

      const res = await tx.maintenanceSchedule.updateMany({
        where: { id, version: dto.expectedVersion },
        data: {
          status: SCHEDULE_STATUS.CANCELLED,
          cancelledAt: now,
          cancelledById: dto.actedById.trim(),
          cancelReason: dto.reason.trim(),
          version: { increment: 1 },
          updatedAt: now,
        },
      });

      if (res.count === 0) {
        throw new ConflictException('Xung đột đồng thời khi hủy lịch bảo trì.');
      }

      await tx.scheduleHistory.create({
        data: {
          scheduleId: id,
          action: 'CANCEL',
          fromStatus: schedule.status,
          toStatus: SCHEDULE_STATUS.CANCELLED,
          reason: dto.reason.trim(),
          actedById: dto.actedById.trim(),
          versionBefore: dto.expectedVersion,
          versionAfter: dto.expectedVersion + 1,
        },
      });

      return tx.maintenanceSchedule.findUnique({ where: { id } });
    });
  }

  // ─── UPDATE SCHEDULE ───
  async update(id: string, dto: UpdateScheduleDto) {
    if (dto.expectedVersion === undefined || dto.expectedVersion === null) {
      throw new BadRequestException('expectedVersion là bắt buộc');
    }

    return this.prisma.$transaction(async (tx) => {
      const schedule = await tx.maintenanceSchedule.findUnique({ where: { id } });
      if (!schedule) throw new NotFoundException('Không tìm thấy lịch bảo trì');

      if (schedule.status === SCHEDULE_STATUS.COMPLETED || schedule.status === SCHEDULE_STATUS.CANCELLED) {
        throw new BadRequestException(`Lịch bảo trì ở trạng thái ${schedule.status} không được phép chỉnh sửa`);
      }

      await this.validateActedBy(tx, dto.actedById);

      if (schedule.version !== dto.expectedVersion) {
        throw new ConflictException('Xung đột đồng thời: Bản ghi đã bị thay đổi bởi người dùng khác.');
      }

      const updateData: any = {};

      if (dto.title !== undefined) updateData.title = dto.title.trim();
      if (dto.description !== undefined) updateData.description = dto.description.trim();
      if (dto.estimatedDurationMinutes !== undefined) updateData.estimatedDurationMinutes = dto.estimatedDurationMinutes;
      if (dto.defaultPriority !== undefined) updateData.defaultPriority = dto.defaultPriority;
      if (dto.autoGenerate !== undefined) updateData.autoGenerate = dto.autoGenerate;
      if (dto.leadTimeDays !== undefined) updateData.leadTimeDays = dto.leadTimeDays;
      if (dto.notes !== undefined) updateData.notes = dto.notes.trim();

      if (dto.assignedTechnicianId !== undefined) {
        if (dto.assignedTechnicianId) {
          const tech = await tx.user.findUnique({ where: { id: dto.assignedTechnicianId } });
          if (!tech || !tech.isActive) throw new BadRequestException('Kỹ thuật viên không tồn tại hoặc đã bị vô hiệu hóa');
        }
        updateData.assignedTechnicianId = dto.assignedTechnicianId || null;
      }

      if (dto.frequencyType !== undefined || dto.frequencyInterval !== undefined || dto.startDate !== undefined) {
        if (dto.frequencyInterval !== undefined && dto.frequencyInterval <= 0) {
          throw new BadRequestException('frequencyInterval phải lớn hơn 0');
        }
        const freqType = dto.frequencyType || schedule.frequencyType;
        const freqInterval = dto.frequencyInterval || schedule.frequencyInterval;

        updateData.frequencyType = freqType;
        updateData.frequencyInterval = freqInterval;

        if (dto.startDate) {
          const sDate = new Date(dto.startDate);
          updateData.startDate = sDate;
          updateData.anchorDayOfMonth = sDate.getUTCDate();
          if (schedule.status === SCHEDULE_STATUS.DRAFT) {
            updateData.nextDueDate = sDate;
          }
        }
      }

      updateData.version = { increment: 1 };
      updateData.updatedAt = new Date();

      const res = await tx.maintenanceSchedule.updateMany({
        where: { id, version: dto.expectedVersion },
        data: updateData,
      });

      if (res.count === 0) {
        throw new ConflictException('Xung đột đồng thời khi cập nhật lịch bảo trì.');
      }

      await tx.scheduleHistory.create({
        data: {
          scheduleId: id,
          action: 'UPDATE',
          fromStatus: schedule.status,
          toStatus: schedule.status,
          actedById: dto.actedById.trim(),
          versionBefore: dto.expectedVersion,
          versionAfter: dto.expectedVersion + 1,
          reason: 'Cập nhật cấu hình lịch bảo trì',
        },
      });

      return tx.maintenanceSchedule.findUnique({ where: { id } });
    });
  }

  // ─── GENERATE WORK ORDER FROM SCHEDULE ───
  async generateWorkOrder(id: string, dto: GenerateWorkOrderDto) {
    if (dto.expectedVersion === undefined || dto.expectedVersion === null) {
      throw new BadRequestException('expectedVersion là bắt buộc');
    }

    let resolvedSchedule: any = null;

    const createdWO = await this.prisma.$transaction(async (tx) => {
      const schedule = await tx.maintenanceSchedule.findUnique({
        where: { id },
        include: { equipment: true, assignedTechnician: true },
      });
      if (!schedule) throw new NotFoundException('Không tìm thấy lịch bảo trì');
      resolvedSchedule = schedule;

      if (schedule.status !== SCHEDULE_STATUS.ACTIVE) {
        throw new BadRequestException(`Không thể phát sinh Work Order từ lịch ở trạng thái ${schedule.status}`);
      }

      if (!schedule.equipment || !schedule.equipment.isActive) {
        throw new BadRequestException('Thiết bị gắn liền với lịch không tồn tại hoặc đã bị vô hiệu hóa');
      }

      await this.validateActedBy(tx, dto.actedById);

      let scheduledDueDate = dto.dueDate ? new Date(dto.dueDate) : (schedule.nextDueDate || new Date());
      let scheduledDueMeter = schedule.nextDueMeter;
      let generationKey = '';

      if (schedule.frequencyType === SCHEDULE_FREQUENCY_TYPE.OPERATING_HOURS) {
        if (!dto.force && schedule.equipment.currentOperatingHours < (schedule.nextDueMeter || 0)) {
          throw new BadRequestException(`Thiết bị chưa đạt số giờ vận hành đến hạn (${schedule.equipment.currentOperatingHours} / ${schedule.nextDueMeter} giờ)`);
        }
        if (dto.force && schedule.equipment.currentOperatingHours < (schedule.nextDueMeter || 0)) {
          generationKey = `${id}:METER_EARLY:${Date.now()}`;
        } else {
          const roundedMeter = Math.round(schedule.nextDueMeter || 0);
          generationKey = `${id}:METER:${roundedMeter}`;
        }
      } else {
        if (dto.force) {
          generationKey = `${id}:DATE_EARLY:${Date.now()}`;
        } else {
          generationKey = `${id}:DATE:${scheduledDueDate.toISOString()}`;
        }
      }

      // Check if Maintenance Order with this generationKey already exists (IDEMPOTENCY HANDLING FOR RETRIES)
      const existingMO = await tx.maintenanceOrder.findUnique({
        where: { generationKey },
      });

      if (existingMO) {
        // Idempotency: return existing MaintenanceOrder WITHOUT advancing version, WITHOUT updating nextDueDate, WITHOUT creating duplicate History
        return existingMO;
      }

      if (schedule.version !== dto.expectedVersion) {
        throw new ConflictException('Xung đột đồng thời: Bản ghi đã bị thay đổi bởi người dùng khác.');
      }

      const existingCodes = await tx.maintenanceOrder.findMany({
        where: { orderCode: { startsWith: 'PM-' } },
        select: { orderCode: true },
      });
      let maxNum = 0;
      for (const row of existingCodes) {
        const m = /^PM-(\d+)$/.exec(row.orderCode);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n > maxNum) maxNum = n;
        }
      }
      const orderCode = `PM-${String(maxNum + 1).padStart(4, '0')}`;

      // Create dedicated MaintenanceOrder snapshot
      const createdWO = await tx.maintenanceOrder.create({
        data: {
          orderCode,
          equipmentId: schedule.equipmentId,
          maintenanceType: 'PREVENTIVE',
          title: `[Định kỳ] ${schedule.title}`,
          description: schedule.description || schedule.title,
          priority: schedule.defaultPriority || 'MEDIUM',
          status: schedule.assignedTechnicianId ? 'ASSIGNED' : 'PENDING',
          technicianName: schedule.assignedTechnician?.name || null,
          assignedTechnicianId: schedule.assignedTechnicianId || null,
          assignedTechnicianIds: schedule.assignedTechnicianId ? [schedule.assignedTechnicianId] : undefined,
          scheduleId: id,
          scheduledDueDate,
          scheduledDueMeter,
          generationKey,
          version: 1,
        },
        include: {
          equipment: true,
          schedule: true,
          assignedTechnician: true,
        },
      });

      // Auto-instantiate initial checklist if schedule defines checklistJson
      if (schedule.checklistJson) {
        try {
          const parsed = JSON.parse(schedule.checklistJson);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const texts = parsed
              .map((item: any) => (typeof item === 'string' ? item : item?.itemText || item?.title || ''))
              .filter(Boolean);
            if (texts.length > 0) {
              await tx.checklistExecution.create({
                data: {
                  maintenanceOrderId: createdWO.id,
                  status: 'DRAFT',
                  items: {
                    create: texts.map((text: string, idx: number) => ({
                      itemIndex: idx + 1,
                      itemText: text,
                      status: 'NOT_CHECKED',
                    })),
                  },
                },
              });
            }
          }
        } catch {
          // ignore invalid JSON
        }
      }

      await tx.workflowHistory.create({
        data: {
          entityType: 'MaintenanceOrder',
          entityId: createdWO.id,
          action: 'CREATE',
          fromStatus: 'NONE',
          toStatus: createdWO.status,
          comment: `Phát sinh tự động/thủ công từ lịch bảo trì ${schedule.scheduleCode}`,
          actedById: dto.actedById.trim(),
        },
      });

      // Calculate next due date/meter
      let nextDueDate = schedule.nextDueDate;
      let nextDueMeter = schedule.nextDueMeter;
      let lastTriggerMeter = schedule.lastTriggerMeter;

      if (schedule.frequencyType === SCHEDULE_FREQUENCY_TYPE.OPERATING_HOURS) {
        const currentHours = schedule.equipment.currentOperatingHours || 0;
        if (dto.force && currentHours < (schedule.nextDueMeter || 0)) {
          lastTriggerMeter = currentHours;
          nextDueMeter = currentHours + schedule.frequencyInterval;
        } else {
          lastTriggerMeter = schedule.nextDueMeter;
          nextDueMeter = (schedule.nextDueMeter || 0) + schedule.frequencyInterval;
        }
      } else {
        const baseDate = schedule.nextDueDate || scheduledDueDate;
        nextDueDate = this.calculateNextDueDate(baseDate, schedule.frequencyType, schedule.frequencyInterval, schedule.anchorDayOfMonth || undefined);
      }

      const now = new Date();
      const schedRes = await tx.maintenanceSchedule.updateMany({
        where: { id, version: dto.expectedVersion },
        data: {
          lastGeneratedAt: now,
          nextDueDate,
          nextDueMeter,
          lastTriggerMeter,
          version: { increment: 1 },
          updatedAt: now,
        },
      });

      if (schedRes.count === 0) {
        throw new ConflictException('Xung đột đồng thời khi phát sinh Work Order.');
      }

      await tx.scheduleHistory.create({
        data: {
          scheduleId: id,
          action: 'GENERATE_MAINTENANCE_ORDER',
          fromStatus: SCHEDULE_STATUS.ACTIVE,
          toStatus: SCHEDULE_STATUS.ACTIVE,
          actedById: dto.actedById.trim(),
          versionBefore: dto.expectedVersion,
          versionAfter: dto.expectedVersion + 1,
          maintenanceOrderId: createdWO.id,
          reason: `Phát sinh Phiếu bảo trì tự động/thủ công: ${createdWO.orderCode}`,
        },
      });

      return createdWO;
    });

    // Emit domain event for notification and email handling
    if (createdWO && resolvedSchedule?.assignedTechnicianId) {
      this.eventEmitter.emit(
        NotificationEvents.SCHEDULE_WO_GENERATED,
        new ScheduleWorkOrderGeneratedEvent(resolvedSchedule, createdWO),
      );
    }

    return createdWO;
  }

  // ─── AUTO GENERATE PROCESS BATCH ───
  async processDueSchedules(actedById?: string, referenceTimeInput?: Date | string) {
    if (actedById) {
      const user = await this.prisma.user.findUnique({
        where: { id: actedById.trim() },
        include: { customRole: true },
      });
      if (!user || !user.isActive || user.accessBlocked) {
        throw new ForbiddenException('Truy cập bị từ chối: Tài khoản không hợp lệ hoặc đã bị khóa.');
      }
      const hasExplicitRbac = Boolean(user.customRole || user.customPermissions);
      const canProcessDue = hasExplicitRbac
        ? isGlobalAdmin(user) || hasPermission(user, 'settings:system')
        : isGlobalAdmin(user) || user.role === 'MANAGER' || user.role === 'TECHNICIAN';
      if (!canProcessDue) {
        throw new ForbiddenException('Truy cập bị từ chối: Bạn không có quyền kích hoạt xử lý lịch bảo trì đến hạn.');
      }
    }

    const referenceTime = referenceTimeInput ? new Date(referenceTimeInput) : new Date();

    const activeSchedules = await this.prisma.maintenanceSchedule.findMany({
      where: {
        status: SCHEDULE_STATUS.ACTIVE,
        autoGenerate: true,
        equipment: { isActive: true },
      },
      take: 100, // Batch limit protection
      include: { equipment: true, assignedTechnician: true },
    });

    const summary = {
      scanned: activeSchedules.length,
      generated: 0,
      skipped: 0,
      failed: 0,
      errors: [] as string[],
    };

    for (const schedule of activeSchedules) {
      try {
        let isDue = false;
        if (schedule.frequencyType === SCHEDULE_FREQUENCY_TYPE.OPERATING_HOURS) {
          if (schedule.nextDueMeter !== null && schedule.equipment.currentOperatingHours >= schedule.nextDueMeter) {
            isDue = true;
          }
        } else if (schedule.nextDueDate) {
          const leadMs = (schedule.leadTimeDays || 0) * 24 * 60 * 60 * 1000;
          const dueThreshold = new Date(referenceTime.getTime() + leadMs);
          if (schedule.nextDueDate <= dueThreshold) {
            isDue = true;
          }
        }

        if (!isDue) {
          summary.skipped++;
          continue;
        }

        const actorId = actedById || schedule.createdById;
        const actor = await this.prisma.user.findUnique({ where: { id: actorId } });
        if (!actor || !actor.isActive) {
          summary.failed++;
          summary.errors.push(`Schedule ${schedule.scheduleCode}: actor ${actorId} inactive or missing`);
          continue;
        }

        await this.generateWorkOrder(schedule.id, {
          expectedVersion: schedule.version,
          actedById: actor.id,
          dueDate: schedule.nextDueDate ? schedule.nextDueDate.toISOString() : undefined,
        });

        summary.generated++;
      } catch (err: any) {
        summary.failed++;
        summary.errors.push(`Schedule ${schedule.scheduleCode}: ${err.message || 'Error generating WO'}`);
      }
    }

    return summary;
  }

  // ─── WORK ORDER CLOSED CALLBACK (MONOTONIC & IDEMPOTENT) ───
  async onWorkOrderClosed(workOrderId: string) {
    const wo = await this.prisma.workOrder.findUnique({ where: { id: workOrderId } });
    if (!wo || !wo.scheduleId) return;

    const schedule = await this.prisma.maintenanceSchedule.findUnique({ where: { id: wo.scheduleId } });
    if (!schedule) return;

    const closedAt = wo.closedAt || new Date();

    // Monotonic check: only update lastCompletedAt if closedAt is strictly newer than existing lastCompletedAt
    if (!schedule.lastCompletedAt || closedAt > schedule.lastCompletedAt) {
      await this.prisma.maintenanceSchedule.update({
        where: { id: wo.scheduleId },
        data: {
          lastCompletedAt: closedAt,
          updatedAt: new Date(),
        },
      });
    }
  }

  // ─── FIND ALL WITH FILTERS & PAGINATION ───
  async findAll(query?: {
    status?: string;
    equipmentId?: string;
    frequencyType?: string;
    assignedTechnicianId?: string;
    dueFrom?: string;
    dueTo?: string;
    overdue?: boolean | string;
    search?: string;
    page?: number | string;
    limit?: number | string;
  }, actor?: any) {
    const where: any = actor ? { AND: [scheduleScope(actor)] } : {};

    if (query?.status) where.status = query.status;
    if (query?.equipmentId) where.equipmentId = query.equipmentId;
    if (query?.frequencyType) where.frequencyType = query.frequencyType;
    if (query?.assignedTechnicianId) where.assignedTechnicianId = query.assignedTechnicianId;

    if (query?.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { title: { contains: q } },
        { scheduleCode: { contains: q } },
        { equipment: { name: { contains: q } } },
        { equipment: { code: { contains: q } } },
        { assignedTechnician: { name: { contains: q } } },
      ];
    }

    if (query?.dueFrom || query?.dueTo) {
      where.nextDueDate = {};
      if (query.dueFrom) where.nextDueDate.gte = new Date(query.dueFrom);
      if (query.dueTo) where.nextDueDate.lte = new Date(query.dueTo);
    }

    if (query?.overdue === true || query?.overdue === 'true') {
      where.status = SCHEDULE_STATUS.ACTIVE;
      where.nextDueDate = { lt: new Date() };
    }

    const page = Math.max(1, parseInt(query?.page as any) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query?.limit as any) || 10));
    const skip = (page - 1) * limit;

    const [total, data] = await Promise.all([
      this.prisma.maintenanceSchedule.count({ where }),
      this.prisma.maintenanceSchedule.findMany({
        where,
        orderBy: [{ nextDueDate: 'asc' }, { id: 'asc' }],
        skip,
        take: limit,
        include: {
          equipment: true,
          assignedTechnician: true,
          createdBy: true,
          maintenanceOrders: {
            take: 5,
            orderBy: { createdAt: 'desc' },
          },
          workOrders: {
            take: 5,
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // ─── FIND ONE ───
  async findOne(id: string) {
    const schedule = await this.prisma.maintenanceSchedule.findUnique({
      where: { id },
      include: {
        equipment: true,
        assignedTechnician: true,
        createdBy: true,
        pausedBy: true,
        cancelledBy: true,
        maintenanceOrders: {
          orderBy: { createdAt: 'desc' },
        },
        workOrders: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!schedule) throw new NotFoundException('Không tìm thấy lịch bảo trì');

    const now = new Date();
    const leadMs = (schedule.leadTimeDays || 0) * 24 * 60 * 60 * 1000;

    const isOverdue = schedule.status === SCHEDULE_STATUS.ACTIVE && schedule.nextDueDate !== null && schedule.nextDueDate < now;
    const isDueSoon =
      schedule.status === SCHEDULE_STATUS.ACTIVE &&
      schedule.nextDueDate !== null &&
      schedule.nextDueDate >= now &&
      schedule.nextDueDate.getTime() <= now.getTime() + leadMs;

    const totalOrders = schedule.maintenanceOrders.length + schedule.workOrders.length;
    const latestOrder = schedule.maintenanceOrders[0] || schedule.workOrders[0] || null;

    return {
      ...schedule,
      isOverdue,
      isDueSoon,
      totalWorkOrdersGenerated: totalOrders,
      latestWorkOrder: latestOrder,
      totalMaintenanceOrdersGenerated: schedule.maintenanceOrders.length,
      latestMaintenanceOrder: schedule.maintenanceOrders[0] || null,
    };
  }

  // ─── GET SCHEDULE HISTORY ───
  async getHistory(id: string) {
    await this.findOne(id);
    return this.prisma.scheduleHistory.findMany({
      where: { scheduleId: id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: {
        actedBy: true,
        workOrder: true,
        maintenanceOrder: true,
      },
    });
  }

  // ─── ALIAS: TRIGGER WORK ORDER ───
  async triggerWorkOrder(id: string, expectedVersion: number) {
    const adminUser = await this.prisma.user.findFirst({ where: { isActive: true } });
    return this.generateWorkOrder(id, {
      expectedVersion,
      actedById: adminUser?.id || 'user-id',
    });
  }

  // ─── REMOVE SCHEDULE ───
  async remove(id: string) {
    const schedule = await this.findOne(id);

    if (schedule.status === SCHEDULE_STATUS.ACTIVE || schedule.status === SCHEDULE_STATUS.PAUSED) {
      throw new ConflictException('Không thể xóa lịch bảo trì đang ACTIVE hoặc PAUSED. Hãy hủy (CANCEL) trước.');
    }

    if (schedule.maintenanceOrders.length > 0 || schedule.workOrders.length > 0) {
      throw new ConflictException('Không thể xóa lịch bảo trì đã phát sinh Phiếu bảo trì.');
    }

    // ScheduleHistory Restrict check
    const historyCount = await this.prisma.scheduleHistory.count({ where: { scheduleId: id } });
    if (historyCount > 0) {
      throw new ConflictException('Không thể xóa Lịch bảo trì đã có lịch sử thao tác (ScheduleHistory).');
    }

    return this.prisma.maintenanceSchedule.delete({ where: { id } });
  }
}
