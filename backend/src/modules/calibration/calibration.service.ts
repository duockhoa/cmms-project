import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  CalibrationAssetStatus,
  CalibrationMeasurementGroup,
  CalibrationResultStatus,
  CalibrationType,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import {
  BatchRecordCalibrationDto,
  BatchSendCalibrationDto,
  CreateCalibrationAssetDto,
  CreateCalibrationRecordDto,
  ImportCalibrationBulkDto,
  UpdateCalibrationAssetDto,
  UpdateCalibrationRecordDto,
} from './dto/calibration.dto';

export type CalibrationDueStatus = 'OVERDUE' | 'DUE_SOON' | 'VALID' | 'UNSCHEDULED';

@Injectable()
export class CalibrationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CalibrationService.name);
  private bootTimer?: ReturnType<typeof setTimeout>;
  private periodicTimer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsGateway: NotificationsGateway,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || process.env.LOCAL_REVIEW_MODE === 'true') return;
    // Quét nhẹ sau khi khởi động 30s và định kỳ mỗi 12 giờ
    this.bootTimer = setTimeout(() => {
      this.scanAndNotifyDue().catch((err) =>
        this.logger.warn(`[CalibrationScan] Boot scan notice: ${err?.message}`),
      );
    }, 30_000);
    this.periodicTimer = setInterval(() => {
      this.scanAndNotifyDue().catch((err) =>
        this.logger.warn(`[CalibrationScan] Periodic scan error: ${err?.message}`),
      );
    }, 12 * 60 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.bootTimer) clearTimeout(this.bootTimer);
    if (this.periodicTimer) clearInterval(this.periodicTimer);
  }

  // ─── HELPERS ────────────────────────────────────────────────────────────────

  public inferMeasurementGroup(indicator?: string | null, name?: string | null): CalibrationMeasurementGroup {
    const text = `${indicator || ''} ${name || ''}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');

    if (/(chenh ap|ap suat|ap ke|psi|pa\b|bar\b|kg\/cm)/.test(text)) {
      return CalibrationMeasurementGroup.PRESSURE;
    }
    if (/(nhiet do|do am|dau do nhiet|dau gio nhiet|nhiet am|ghi nhiet|tu am|nhiet ke)/.test(text)) {
      return CalibrationMeasurementGroup.TEMP_HUMIDITY;
    }
    if (/(khoi luong|can\b|qua can)/.test(text)) {
      return CalibrationMeasurementGroup.MASS;
    }
    if (/(do dan dien|\bph\b|do ra|do cung|do nhot|khuc xa)/.test(text)) {
      return CalibrationMeasurementGroup.PHYSICOCHEMICAL;
    }
    if (/(tieu phan|luu luong gio|toc do gio|do on|anh sang|lux|lasair)/.test(text)) {
      return CalibrationMeasurementGroup.ENVIRONMENT;
    }
    return CalibrationMeasurementGroup.OTHER;
  }

  public normalizeIndicator(raw?: string | null): string {
    const cleaned = (raw || '').trim();
    if (!cleaned) return 'Hiệu chuẩn chung';
    if (cleaned.toLowerCase() === 'đầu giò nhiệt') return 'Đầu dò nhiệt';
    if (cleaned.toLowerCase() === 'nhiệt độ độ ẩm') return 'Nhiệt độ, độ ẩm';
    return cleaned;
  }

  public parseFlexibleDate(value?: string | null): Date | null {
    if (!value) return null;
    const trimmed = String(value).trim();
    if (!trimmed) return null;

    // DD/MM/YYYY or D/M/YYYY
    const dmy = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) {
      const day = Number(dmy[1]);
      const month = Number(dmy[2]);
      const year = Number(dmy[3]);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
      }
    }

    // ISO YYYY-MM-DD...
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  public addMonths(date: Date, months: number): Date {
    const next = new Date(date.getTime());
    next.setUTCMonth(next.getUTCMonth() + months);
    return next;
  }

  public computeDueMeta(nextDueDate?: Date | null, warnDays = 30): {
    dueStatus: CalibrationDueStatus;
    daysRemaining: number | null;
  } {
    if (!nextDueDate) {
      return { dueStatus: 'UNSCHEDULED', daysRemaining: null };
    }
    const now = new Date();
    const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const dueUtc = Date.UTC(
      nextDueDate.getUTCFullYear(),
      nextDueDate.getUTCMonth(),
      nextDueDate.getUTCDate(),
    );
    const daysRemaining = Math.round((dueUtc - todayUtc) / (1000 * 60 * 60 * 24));
    if (daysRemaining < 0) return { dueStatus: 'OVERDUE', daysRemaining };
    if (daysRemaining <= warnDays) return { dueStatus: 'DUE_SOON', daysRemaining };
    return { dueStatus: 'VALID', daysRemaining };
  }

  private async generateNextCode(client: any): Promise<string> {
    const existing = await client.calibrationAsset.findMany({
      where: { code: { startsWith: 'KD-' } },
      select: { code: true },
    });
    let maxNum = 0;
    for (const row of existing) {
      const m = row.code.match(/^KD-(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `KD-${String(maxNum + 1).padStart(4, '0')}`;
  }

  private async syncAssetDatesFromLatestRecord(tx: any, assetId: string) {
    const latestValid = await tx.calibrationRecord.findFirst({
      where: {
        assetId,
        result: { in: [CalibrationResultStatus.PASS, CalibrationResultStatus.CONDITIONAL] },
      },
      orderBy: [{ calibrationDate: 'desc' }, { createdAt: 'desc' }],
    });

    if (!latestValid) return;

    const asset = await tx.calibrationAsset.findUnique({
      where: { id: assetId },
      select: { cycleMonths: true, status: true },
    });
    const computedNextDue =
      latestValid.nextDueDate ||
      (asset?.cycleMonths ? this.addMonths(latestValid.calibrationDate, asset.cycleMonths) : null);

    await tx.calibrationAsset.update({
      where: { id: assetId },
      data: {
        lastCalibrationDate: latestValid.calibrationDate,
        nextDueDate: computedNextDue,
        defaultPartner: latestValid.partnerName || undefined,
        ...(asset?.status === CalibrationAssetStatus.SENT_TO_PARTNER
          ? { status: CalibrationAssetStatus.ACTIVE }
          : {}),
        lastNotifiedStage: null,
        lastNotifiedAt: null,
        version: { increment: 1 },
      },
    });
  }

  // ─── QUERIES ────────────────────────────────────────────────────────────────

  async findAll(query?: {
    search?: string;
    department?: string;
    measurementGroup?: string;
    calibrationType?: string;
    status?: string;
    dueStatus?: string;
    missingCode?: string;
    dueFrom?: string;
    dueTo?: string;
    page?: string | number;
    limit?: string | number;
  }) {
    const andConditions: any[] = [{ isDeleted: false }];

    const q = query?.search?.trim();
    if (q) {
      andConditions.push({
        OR: [
          { code: { contains: q } },
          { internalCode: { contains: q } },
          { name: { contains: q } },
          { department: { contains: q } },
          { location: { contains: q } },
          { indicator: { contains: q } },
          { defaultPartner: { contains: q } },
          { notes: { contains: q } },
        ],
      });
    }

    if (query?.department && query.department !== 'ALL') {
      andConditions.push({ department: query.department });
    }
    if (query?.measurementGroup && query.measurementGroup !== 'ALL') {
      andConditions.push({ measurementGroup: query.measurementGroup });
    }
    if (query?.calibrationType && query.calibrationType !== 'ALL') {
      andConditions.push({ calibrationType: query.calibrationType });
    }
    if (query?.status && query.status !== 'ALL') {
      andConditions.push({ status: query.status });
    }
    if (query?.missingCode === 'true') {
      andConditions.push({
        OR: [{ internalCode: null }, { internalCode: '' }],
      });
    }

    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const in30Days = new Date(todayStart.getTime() + 30 * 24 * 60 * 60 * 1000);
    const in60Days = new Date(todayStart.getTime() + 60 * 24 * 60 * 60 * 1000);

    if (query?.dueStatus && query.dueStatus !== 'ALL') {
      if (query.dueStatus === 'OVERDUE') {
        andConditions.push({
          status: { in: [CalibrationAssetStatus.ACTIVE, CalibrationAssetStatus.SENT_TO_PARTNER] },
          nextDueDate: { lt: todayStart },
        });
      } else if (query.dueStatus === 'DUE_SOON') {
        andConditions.push({
          status: { in: [CalibrationAssetStatus.ACTIVE, CalibrationAssetStatus.SENT_TO_PARTNER] },
          nextDueDate: { gte: todayStart, lte: in30Days },
        });
      } else if (query.dueStatus === 'DUE_60') {
        andConditions.push({
          status: { in: [CalibrationAssetStatus.ACTIVE, CalibrationAssetStatus.SENT_TO_PARTNER] },
          nextDueDate: { gte: todayStart, lte: in60Days },
        });
      } else if (query.dueStatus === 'VALID') {
        andConditions.push({ nextDueDate: { gt: in30Days } });
      } else if (query.dueStatus === 'UNSCHEDULED') {
        andConditions.push({ nextDueDate: null });
      }
    }

    if (query?.dueFrom || query?.dueTo) {
      const range: any = {};
      if (query.dueFrom) {
        const d = this.parseFlexibleDate(query.dueFrom);
        if (d) range.gte = d;
      }
      if (query.dueTo) {
        const d = this.parseFlexibleDate(query.dueTo);
        if (d) range.lte = d;
      }
      if (Object.keys(range).length > 0) {
        andConditions.push({ nextDueDate: range });
      }
    }

    const where = { AND: andConditions };
    const page = Math.max(1, parseInt(String(query?.page || '1'), 10) || 1);
    const limit = Math.min(500, Math.max(1, parseInt(String(query?.limit || '20'), 10) || 20));
    const skip = (page - 1) * limit;

    const [total, items] = await Promise.all([
      this.prisma.calibrationAsset.count({ where }),
      this.prisma.calibrationAsset.findMany({
        where,
        orderBy: [{ nextDueDate: 'asc' }, { code: 'asc' }],
        skip,
        take: limit,
        include: {
          linkedEquipment: { select: { id: true, code: true, oldCode: true, name: true } },
          records: {
            orderBy: [{ calibrationDate: 'desc' }, { createdAt: 'desc' }],
            take: 1,
          },
          _count: { select: { records: true } },
        },
      }),
    ]);

    // Lấy danh sách file đính kèm của record mới nhất để hiển thị icon PDF nhanh trên bảng
    const latestRecordIds = items
      .map((it) => it.records?.[0]?.id)
      .filter((id): id is string => Boolean(id));

    const attachmentMap = new Map<string, any[]>();
    if (latestRecordIds.length > 0) {
      const atts = await this.prisma.attachment.findMany({
        where: {
          entityType: 'CalibrationRecord',
          entityId: { in: latestRecordIds },
          isDeleted: false,
        },
        select: { id: true, entityId: true, originalName: true, fileType: true, fileSize: true },
      });
      for (const att of atts) {
        const arr = attachmentMap.get(att.entityId) || [];
        arr.push(att);
        attachmentMap.set(att.entityId, arr);
      }
    }

    const data = items.map((item) => {
      const { dueStatus, daysRemaining } = this.computeDueMeta(item.nextDueDate);
      const latestRecord = item.records?.[0]
        ? {
            ...item.records[0],
            attachments: attachmentMap.get(item.records[0].id) || [],
          }
        : null;
      return {
        ...item,
        dueStatus,
        daysRemaining,
        latestRecord,
        recordsCount: item._count?.records || 0,
      };
    });

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getSummary() {
    const all = await this.prisma.calibrationAsset.findMany({
      where: { isDeleted: false },
      select: {
        id: true,
        internalCode: true,
        department: true,
        indicator: true,
        status: true,
        nextDueDate: true,
        calibrationType: true,
        measurementGroup: true,
      },
    });

    let overdue = 0;
    let dueSoon30 = 0;
    let dueSoon7 = 0;
    let valid = 0;
    let unscheduled = 0;
    let sentToPartner = 0;
    let missingCode = 0;

    const deptSet = new Set<string>();
    const indicatorSet = new Set<string>();

    for (const item of all) {
      if (item.department) deptSet.add(item.department);
      if (item.indicator) indicatorSet.add(item.indicator);
      if (!item.internalCode || !item.internalCode.trim()) missingCode++;
      if (item.status === CalibrationAssetStatus.SENT_TO_PARTNER) sentToPartner++;

      if (item.status === CalibrationAssetStatus.INACTIVE || item.status === CalibrationAssetStatus.BROKEN) {
        continue;
      }

      const { dueStatus, daysRemaining } = this.computeDueMeta(item.nextDueDate);
      if (dueStatus === 'OVERDUE') overdue++;
      else if (dueStatus === 'DUE_SOON') {
        dueSoon30++;
        if (daysRemaining !== null && daysRemaining <= 7) dueSoon7++;
      } else if (dueStatus === 'VALID') valid++;
      else unscheduled++;
    }

    return {
      total: all.length,
      overdue,
      dueSoon30,
      dueSoon7,
      valid,
      unscheduled,
      sentToPartner,
      missingCode,
      departments: Array.from(deptSet).sort((a, b) => a.localeCompare(b, 'vi')),
      indicators: Array.from(indicatorSet).sort((a, b) => a.localeCompare(b, 'vi')),
    };
  }

  async findOne(id: string) {
    const asset = await this.prisma.calibrationAsset.findFirst({
      where: {
        isDeleted: false,
        OR: [{ id }, { code: id }],
      },
      include: {
        linkedEquipment: { select: { id: true, code: true, oldCode: true, name: true, location: true } },
        records: {
          orderBy: [{ calibrationDate: 'desc' }, { createdAt: 'desc' }],
          include: {
            recordedBy: { select: { id: true, name: true, email: true, department: true } },
          },
        },
      },
    });

    if (!asset) {
      throw new NotFoundException('Không tìm thấy thiết bị kiểm định / hiệu chuẩn.');
    }

    const recordIds = asset.records.map((r) => r.id);
    const [recordAttachments, assetAttachments, workflowHistory] = await Promise.all([
      recordIds.length > 0
        ? this.prisma.attachment.findMany({
            where: { entityType: 'CalibrationRecord', entityId: { in: recordIds }, isDeleted: false },
            orderBy: { createdAt: 'desc' },
            include: { uploadedBy: { select: { id: true, name: true } } },
          })
        : Promise.resolve([]),
      this.prisma.attachment.findMany({
        where: { entityType: 'CalibrationAsset', entityId: asset.id, isDeleted: false },
        orderBy: { createdAt: 'desc' },
        include: { uploadedBy: { select: { id: true, name: true } } },
      }),
      this.prisma.workflowHistory.findMany({
        where: { entityType: 'CalibrationAsset', entityId: asset.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { actedBy: { select: { id: true, name: true } } },
      }),
    ]);

    const attByRecord = new Map<string, any[]>();
    for (const att of recordAttachments) {
      const arr = attByRecord.get(att.entityId) || [];
      arr.push(att);
      attByRecord.set(att.entityId, arr);
    }

    const { dueStatus, daysRemaining } = this.computeDueMeta(asset.nextDueDate);

    return {
      ...asset,
      dueStatus,
      daysRemaining,
      attachments: assetAttachments,
      workflowHistory,
      records: asset.records.map((r) => ({
        ...r,
        attachments: attByRecord.get(r.id) || [],
      })),
    };
  }

  // ─── CRUD ASSETS ────────────────────────────────────────────────────────────

  async create(dto: CreateCalibrationAssetDto, actor?: any) {
    const internalCode = dto.internalCode?.trim() || null;
    if (internalCode) {
      const dup = await this.prisma.calibrationAsset.findFirst({
        where: { internalCode, isDeleted: false },
        select: { id: true, code: true },
      });
      if (dup) {
        throw new ConflictException(`Mã nội bộ "${internalCode}" đã tồn tại (${dup.code}).`);
      }
    }

    const lastDate = this.parseFlexibleDate(dto.lastCalibrationDate);
    const cycleMonths = dto.cycleMonths === undefined ? 12 : dto.cycleMonths;
    const nextDue =
      this.parseFlexibleDate(dto.nextDueDate) ||
      (lastDate && cycleMonths ? this.addMonths(lastDate, cycleMonths) : null);

    const indicator = this.normalizeIndicator(dto.indicator);
    const measurementGroup = dto.measurementGroup || this.inferMeasurementGroup(indicator, dto.name);

    const created = await this.prisma.$transaction(async (tx) => {
      const code = await this.generateNextCode(tx);
      const asset = await tx.calibrationAsset.create({
        data: {
          code,
          internalCode,
          name: dto.name.trim(),
          calibrationType: dto.calibrationType || CalibrationType.CALIBRATION,
          measurementGroup,
          department: dto.department.trim(),
          location: dto.location?.trim() || null,
          indicator,
          cycleMonths,
          lastCalibrationDate: lastDate,
          nextDueDate: nextDue,
          defaultPartner: dto.defaultPartner?.trim() || null,
          status: dto.status || CalibrationAssetStatus.ACTIVE,
          notes: dto.notes?.trim() || null,
          linkedEquipmentId: dto.linkedEquipmentId || null,
        },
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'CalibrationAsset',
          entityId: asset.id,
          action: 'CREATE',
          toStatus: asset.status,
          comment: `Thêm mới thiết bị kiểm định/hiệu chuẩn: ${asset.name} (${asset.code})`,
          actedById: actor?.id || null,
        },
      });

      return asset;
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'CALIBRATION_ASSET', action: 'CREATED', id: created.id });
    return created;
  }

  async update(id: string, dto: UpdateCalibrationAssetDto, actor?: any) {
    const existing = await this.prisma.calibrationAsset.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy thiết bị kiểm định / hiệu chuẩn.');
    }

    const nextInternalCode =
      dto.internalCode !== undefined ? (dto.internalCode?.trim() || null) : existing.internalCode;

    if (nextInternalCode && nextInternalCode !== existing.internalCode) {
      const dup = await this.prisma.calibrationAsset.findFirst({
        where: { internalCode: nextInternalCode, isDeleted: false, id: { not: id } },
        select: { id: true, code: true },
      });
      if (dup) {
        throw new ConflictException(`Mã nội bộ "${nextInternalCode}" đã được sử dụng bởi ${dup.code}.`);
      }
    }

    const nextIndicator = dto.indicator !== undefined ? this.normalizeIndicator(dto.indicator) : existing.indicator;
    const nextLastDate =
      dto.lastCalibrationDate !== undefined
        ? this.parseFlexibleDate(dto.lastCalibrationDate)
        : existing.lastCalibrationDate;
    const nextDueDate =
      dto.nextDueDate !== undefined ? this.parseFlexibleDate(dto.nextDueDate) : existing.nextDueDate;

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.calibrationAsset.update({
        where: { id },
        data: {
          internalCode: nextInternalCode,
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.calibrationType !== undefined ? { calibrationType: dto.calibrationType } : {}),
          ...(dto.measurementGroup !== undefined ? { measurementGroup: dto.measurementGroup } : {}),
          ...(dto.department !== undefined ? { department: dto.department.trim() } : {}),
          ...(dto.location !== undefined ? { location: dto.location?.trim() || null } : {}),
          indicator: nextIndicator,
          ...(dto.cycleMonths !== undefined ? { cycleMonths: dto.cycleMonths } : {}),
          lastCalibrationDate: nextLastDate,
          nextDueDate: nextDueDate,
          ...(dto.defaultPartner !== undefined ? { defaultPartner: dto.defaultPartner?.trim() || null } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
          ...(dto.linkedEquipmentId !== undefined ? { linkedEquipmentId: dto.linkedEquipmentId || null } : {}),
          ...(dto.nextDueDate !== undefined ? { lastNotifiedStage: null, lastNotifiedAt: null } : {}),
          version: { increment: 1 },
        },
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'CalibrationAsset',
          entityId: id,
          action: 'UPDATE',
          fromStatus: existing.status,
          toStatus: res.status,
          comment: 'Cập nhật thông tin thiết bị kiểm định/hiệu chuẩn',
          actedById: actor?.id || null,
        },
      });

      return res;
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'CALIBRATION_ASSET', action: 'UPDATED', id });
    return updated;
  }

  async remove(id: string, actor?: any) {
    const existing = await this.prisma.calibrationAsset.findFirst({
      where: { id, isDeleted: false },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy thiết bị kiểm định / hiệu chuẩn.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.calibrationAsset.update({
        where: { id },
        data: { isDeleted: true, internalCode: null, version: { increment: 1 } },
      });
      await tx.workflowHistory.create({
        data: {
          entityType: 'CalibrationAsset',
          entityId: id,
          action: 'DELETE',
          fromStatus: existing.status,
          toStatus: 'DELETED',
          comment: `Xóa thiết bị ${existing.code} - ${existing.name}`,
          actedById: actor?.id || null,
        },
      });
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'CALIBRATION_ASSET', action: 'DELETED', id });
    return { deleted: true, id };
  }

  // ─── RECORDS (PHIẾU KẾT QUẢ TỪ ĐỐI TÁC) ───────────────────────────────────

  async createRecord(assetId: string, dto: CreateCalibrationRecordDto, actor?: any) {
    const asset = await this.prisma.calibrationAsset.findFirst({
      where: { id: assetId, isDeleted: false },
    });
    if (!asset) {
      throw new NotFoundException('Không tìm thấy thiết bị kiểm định / hiệu chuẩn.');
    }

    const calDate = this.parseFlexibleDate(dto.calibrationDate);
    if (!calDate) {
      throw new BadRequestException('Ngày kiểm định / hiệu chuẩn không hợp lệ.');
    }

    const nextDue =
      this.parseFlexibleDate(dto.nextDueDate) ||
      (asset.cycleMonths ? this.addMonths(calDate, asset.cycleMonths) : null);

    const record = await this.prisma.$transaction(async (tx) => {
      const created = await tx.calibrationRecord.create({
        data: {
          assetId,
          calibrationType: dto.calibrationType || asset.calibrationType,
          batchCode: dto.batchCode?.trim() || null,
          calibrationDate: calDate,
          nextDueDate: nextDue,
          partnerName: dto.partnerName.trim(),
          certificateNumber: dto.certificateNumber?.trim() || null,
          result: dto.result || CalibrationResultStatus.PASS,
          cost: dto.cost ?? null,
          notes: dto.notes?.trim() || null,
          recordedById: actor?.id || null,
        },
      });

      await this.syncAssetDatesFromLatestRecord(tx, assetId);

      await tx.workflowHistory.create({
        data: {
          entityType: 'CalibrationAsset',
          entityId: assetId,
          action: 'RECORD_RESULT',
          fromStatus: asset.status,
          toStatus: CalibrationAssetStatus.ACTIVE,
          comment: `Ghi nhận kết quả (${created.result}) từ đối tác ${created.partnerName}${
            created.certificateNumber ? ` • Số GCN: ${created.certificateNumber}` : ''
          }`,
          actedById: actor?.id || null,
        },
      });

      return created;
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'CALIBRATION_ASSET', action: 'UPDATED', id: assetId });
    return record;
  }

  async updateRecord(recordId: string, dto: UpdateCalibrationRecordDto, actor?: any) {
    const existing = await this.prisma.calibrationRecord.findUnique({ where: { id: recordId } });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy phiếu kết quả kiểm định / hiệu chuẩn.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.calibrationRecord.update({
        where: { id: recordId },
        data: {
          ...(dto.calibrationType !== undefined ? { calibrationType: dto.calibrationType } : {}),
          ...(dto.batchCode !== undefined ? { batchCode: dto.batchCode?.trim() || null } : {}),
          ...(dto.calibrationDate !== undefined
            ? { calibrationDate: this.parseFlexibleDate(dto.calibrationDate) || existing.calibrationDate }
            : {}),
          ...(dto.nextDueDate !== undefined ? { nextDueDate: this.parseFlexibleDate(dto.nextDueDate) } : {}),
          ...(dto.partnerName !== undefined ? { partnerName: dto.partnerName.trim() } : {}),
          ...(dto.certificateNumber !== undefined ? { certificateNumber: dto.certificateNumber?.trim() || null } : {}),
          ...(dto.result !== undefined ? { result: dto.result } : {}),
          ...(dto.cost !== undefined ? { cost: dto.cost } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
        },
      });

      await this.syncAssetDatesFromLatestRecord(tx, existing.assetId);

      await tx.workflowHistory.create({
        data: {
          entityType: 'CalibrationAsset',
          entityId: existing.assetId,
          action: 'UPDATE_RECORD',
          comment: `Cập nhật phiếu kết quả đối tác ${res.partnerName}`,
          actedById: actor?.id || null,
        },
      });

      return res;
    });

    this.notificationsGateway.broadcastDataChange({
      entity: 'CALIBRATION_ASSET',
      action: 'UPDATED',
      id: existing.assetId,
    });
    return updated;
  }

  async deleteRecord(recordId: string, actor?: any) {
    const existing = await this.prisma.calibrationRecord.findUnique({ where: { id: recordId } });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy phiếu kết quả kiểm định / hiệu chuẩn.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.calibrationRecord.delete({ where: { id: recordId } });

      // Tính lại ngày hạn từ kỳ gần nhất còn lại (nếu có)
      const latestRemaining = await tx.calibrationRecord.findFirst({
        where: {
          assetId: existing.assetId,
          result: { in: [CalibrationResultStatus.PASS, CalibrationResultStatus.CONDITIONAL] },
        },
        orderBy: [{ calibrationDate: 'desc' }, { createdAt: 'desc' }],
      });

      if (latestRemaining) {
        await this.syncAssetDatesFromLatestRecord(tx, existing.assetId);
      }

      await tx.workflowHistory.create({
        data: {
          entityType: 'CalibrationAsset',
          entityId: existing.assetId,
          action: 'DELETE_RECORD',
          comment: `Xóa phiếu kết quả đối tác ${existing.partnerName}`,
          actedById: actor?.id || null,
        },
      });
    });

    this.notificationsGateway.broadcastDataChange({
      entity: 'CALIBRATION_ASSET',
      action: 'UPDATED',
      id: existing.assetId,
    });
    return { deleted: true, id: recordId };
  }

  // ─── BATCH OPERATIONS (GOM ĐỢT GỬI ĐỐI TÁC) ───────────────────────────────

  async batchSendToPartner(dto: BatchSendCalibrationDto, actor?: any) {
    const ids = Array.from(new Set(dto.assetIds || [])).filter(Boolean);
    if (ids.length === 0) {
      throw new BadRequestException('Vui lòng chọn ít nhất 1 thiết bị.');
    }

    const batchCode =
      dto.batchCode?.trim() ||
      `DOT-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;

    await this.prisma.$transaction(async (tx) => {
      await tx.calibrationAsset.updateMany({
        where: { id: { in: ids }, isDeleted: false },
        data: {
          status: CalibrationAssetStatus.SENT_TO_PARTNER,
          ...(dto.partnerName?.trim() ? { defaultPartner: dto.partnerName.trim() } : {}),
          version: { increment: 1 },
        },
      });

      for (const assetId of ids) {
        await tx.workflowHistory.create({
          data: {
            entityType: 'CalibrationAsset',
            entityId: assetId,
            action: 'SEND_TO_PARTNER',
            toStatus: CalibrationAssetStatus.SENT_TO_PARTNER,
            comment: `Gửi đi kiểm định/hiệu chuẩn đợt ${batchCode}${
              dto.partnerName ? ` • Đối tác: ${dto.partnerName}` : ''
            }${dto.notes ? ` • ${dto.notes}` : ''}`,
            actedById: actor?.id || null,
          },
        });
      }
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'CALIBRATION_ASSET', action: 'UPDATED' });
    return { updated: ids.length, batchCode };
  }

  async batchRecordResult(dto: BatchRecordCalibrationDto, actor?: any) {
    const ids = Array.from(new Set(dto.assetIds || [])).filter(Boolean);
    if (ids.length === 0) {
      throw new BadRequestException('Vui lòng chọn ít nhất 1 thiết bị.');
    }

    const calDate = this.parseFlexibleDate(dto.calibrationDate);
    if (!calDate) {
      throw new BadRequestException('Ngày kiểm định / hiệu chuẩn không hợp lệ.');
    }

    const batchCode =
      dto.batchCode?.trim() ||
      `DOT-${calDate.toISOString().slice(0, 10).replace(/-/g, '')}`;

    const assets = await this.prisma.calibrationAsset.findMany({
      where: { id: { in: ids }, isDeleted: false },
    });

    const createdRecords: any[] = [];
    await this.prisma.$transaction(async (tx) => {
      for (const asset of assets) {
        const nextDue =
          this.parseFlexibleDate(dto.nextDueDate) ||
          (asset.cycleMonths ? this.addMonths(calDate, asset.cycleMonths) : null);

        const rec = await tx.calibrationRecord.create({
          data: {
            assetId: asset.id,
            calibrationType: dto.calibrationType || asset.calibrationType,
            batchCode,
            calibrationDate: calDate,
            nextDueDate: nextDue,
            partnerName: dto.partnerName.trim(),
            certificateNumber: dto.certificateNumber?.trim() || null,
            result: dto.result || CalibrationResultStatus.PASS,
            cost: dto.cost ?? null,
            notes: dto.notes?.trim() || null,
            recordedById: actor?.id || null,
          },
        });
        createdRecords.push(rec);

        await this.syncAssetDatesFromLatestRecord(tx, asset.id);

        await tx.workflowHistory.create({
          data: {
            entityType: 'CalibrationAsset',
            entityId: asset.id,
            action: 'BATCH_RECORD_RESULT',
            fromStatus: asset.status,
            toStatus: CalibrationAssetStatus.ACTIVE,
            comment: `Ghi nhận kết quả đợt ${batchCode} (${rec.result}) từ đối tác ${rec.partnerName}`,
            actedById: actor?.id || null,
          },
        });
      }
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'CALIBRATION_ASSET', action: 'UPDATED' });
    return { recorded: createdRecords.length, batchCode, records: createdRecords };
  }

  // ─── IMPORT BULK (TỪ GOOGLE SHEET / EXCEL) ────────────────────────────────

  async importBulk(dto: ImportCalibrationBulkDto, actor?: any) {
    if (!dto.rows || dto.rows.length === 0) {
      throw new BadRequestException('Danh sách dữ liệu import trống.');
    }

    const duplicateMode = dto.duplicateMode || 'skip';

    // Nạp trước danh mục Equipment để tự gợi ý gắn linkedEquipmentId theo oldCode (VD: TBSX010.03 -> TBSX010)
    const equipments = await this.prisma.equipment.findMany({
      where: { isActive: true, oldCode: { not: null } },
      select: { id: true, oldCode: true },
    });
    const eqByOldCode = new Map<string, string>();
    for (const eq of equipments) {
      if (eq.oldCode) eqByOldCode.set(eq.oldCode.trim().toUpperCase(), eq.id);
    }

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const errors: Array<{ row: number; message: string }> = [];

    // Fill-down Bộ phận quản lý (vì Google Sheet gốc merge cells cột Bộ phận)
    let lastDepartment = '';

    await this.prisma.$transaction(async (tx) => {
      const existingAssets = await tx.calibrationAsset.findMany({
        where: { isDeleted: false },
        select: { id: true, code: true, internalCode: true },
      });
      const existingByInternal = new Map<string, string>();
      let maxNum = 0;
      for (const a of existingAssets) {
        if (a.internalCode) existingByInternal.set(a.internalCode.trim().toUpperCase(), a.id);
        const m = a.code.match(/^KD-(\d+)$/);
        if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
      }

      for (let i = 0; i < dto.rows.length; i++) {
        const row = dto.rows[i];
        const name = (row.name || '').trim();
        if (!name) {
          skippedCount++;
          continue;
        }

        const deptRaw = (row.department || '').trim();
        if (deptRaw) lastDepartment = deptRaw;
        const department = deptRaw || lastDepartment || 'Chưa phân bộ phận';

        const internalCode = (row.internalCode || '').trim() || null;
        const indicator = this.normalizeIndicator(row.indicator);
        const measurementGroup = row.measurementGroup || this.inferMeasurementGroup(indicator, name);
        const lastDate = this.parseFlexibleDate(row.lastCalibrationDate);
        const nextDue = this.parseFlexibleDate(row.nextDueDate);

        let cycleMonths = row.cycleMonths ?? 12;
        if (lastDate && nextDue && !row.cycleMonths) {
          const diffMonths = Math.round((nextDue.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24 * 30.4375));
          if (diffMonths > 0) cycleMonths = diffMonths;
        }

        // Thử tìm máy chính liên quan (VD: TBSX010.03 -> TBSX010)
        let linkedEquipmentId: string | null = null;
        if (internalCode) {
          const prefix = internalCode.split('.')[0].trim().toUpperCase();
          if (eqByOldCode.has(prefix)) {
            linkedEquipmentId = eqByOldCode.get(prefix)!;
          }
        }

        const existingId = internalCode ? existingByInternal.get(internalCode.toUpperCase()) : undefined;

        try {
          if (existingId) {
            if (duplicateMode === 'skip') {
              skippedCount++;
              continue;
            }
            await tx.calibrationAsset.update({
              where: { id: existingId },
              data: {
                name,
                department,
                location: row.location?.trim() || null,
                indicator,
                measurementGroup,
                calibrationType: row.calibrationType || CalibrationType.CALIBRATION,
                cycleMonths,
                lastCalibrationDate: lastDate,
                nextDueDate: nextDue,
                defaultPartner: row.defaultPartner?.trim() || undefined,
                notes: row.notes?.trim() || null,
                linkedEquipmentId,
                version: { increment: 1 },
              },
            });
            updatedCount++;
          } else {
            maxNum += 1;
            const code = `KD-${String(maxNum).padStart(4, '0')}`;
            const created = await tx.calibrationAsset.create({
              data: {
                code,
                internalCode,
                name,
                department,
                location: row.location?.trim() || null,
                indicator,
                measurementGroup,
                calibrationType: row.calibrationType || CalibrationType.CALIBRATION,
                cycleMonths,
                lastCalibrationDate: lastDate,
                nextDueDate: nextDue,
                defaultPartner: row.defaultPartner?.trim() || null,
                notes: row.notes?.trim() || null,
                linkedEquipmentId,
                status: CalibrationAssetStatus.ACTIVE,
              },
            });
            if (internalCode) {
              existingByInternal.set(internalCode.toUpperCase(), created.id);
            }
            createdCount++;
          }
        } catch (err: any) {
          errors.push({ row: i + 1, message: err?.message || 'Lỗi import dòng này' });
        }
      }
    });

    this.notificationsGateway.broadcastDataChange({ entity: 'CALIBRATION_ASSET', action: 'IMPORTED' });
    return {
      totalRows: dto.rows.length,
      created: createdCount,
      updated: updatedCount,
      skipped: skippedCount,
      errors,
    };
  }

  // ─── DUE SCAN & NOTIFICATIONS ─────────────────────────────────────────────

  async scanAndNotifyDue() {
    const assets = await this.prisma.calibrationAsset.findMany({
      where: {
        isDeleted: false,
        status: CalibrationAssetStatus.ACTIVE,
        nextDueDate: { not: null },
      },
    });

    let notifiedCount = 0;
    const now = new Date();

    for (const asset of assets) {
      const { dueStatus, daysRemaining } = this.computeDueMeta(asset.nextDueDate);
      if (daysRemaining === null) continue;

      let stage: 'OVERDUE' | '7D' | '30D' | null = null;
      if (dueStatus === 'OVERDUE') stage = 'OVERDUE';
      else if (daysRemaining <= 7) stage = '7D';
      else if (daysRemaining <= 30) stage = '30D';

      if (!stage || asset.lastNotifiedStage === stage) continue;

      const labelCode = asset.internalCode ? `${asset.code} (${asset.internalCode})` : asset.code;
      const dueStr = asset.nextDueDate ? asset.nextDueDate.toLocaleDateString('vi-VN') : '';
      const title =
        stage === 'OVERDUE'
          ? `Quá hạn kiểm định/hiệu chuẩn: ${labelCode}`
          : `Sắp đến hạn kiểm định/hiệu chuẩn (${daysRemaining} ngày): ${labelCode}`;
      const message = `${asset.name} (${asset.department}) — Hạn: ${dueStr}. Vui lòng lên kế hoạch gửi đối tác.`;

      await this.prisma.$transaction(async (tx) => {
        await tx.notification.create({
          data: {
            department: asset.department,
            role: 'MANAGER',
            title,
            message,
          },
        });
        await tx.calibrationAsset.update({
          where: { id: asset.id },
          data: {
            lastNotifiedStage: stage,
            lastNotifiedAt: now,
          },
        });
      });

      notifiedCount++;
    }

    return { scanned: assets.length, notified: notifiedCount };
  }
}
