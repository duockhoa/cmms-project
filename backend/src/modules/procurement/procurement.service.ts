import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ProcurementCaseStatus,
  ProcurementCategory,
  ProcurementPaymentStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import {
  CreateFinancialRequestDto,
  HandoverProcurementCaseDto,
  UpdateProcurementCaseDto,
} from './dto/procurement.dto';

export interface ApprovedPrPayload {
  event?: string;
  sourceRequestId: number | string;
  prCode?: string;
  requestCode?: string;
  purchaseCategory?: string;
  title?: string;
  departmentName?: string;
  requesterCode?: string;
  requesterName?: string;
  approvedAt?: string | null;
  estimatedTotal?: number | string | null;
  linkedEquipmentCode?: string | null;
  linkedMaintenanceOrderId?: string | null;
  items?: Array<{
    lineNo?: number;
    itemName?: string;
    name?: string;
    specification?: string;
    unit?: string;
    quantity?: number;
    estimatedUnitPrice?: number;
    unitPrice?: number;
    suggestedVendor?: string;
  }>;
}

@Injectable()
export class ProcurementService {
  private readonly logger = new Logger(ProcurementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsGateway: NotificationsGateway,
  ) {}

  public getIntegrationConfig() {
    return {
      dkRequestApiBaseUrl: (
        process.env.DK_REQUEST_API_BASE_URL || 'http://localhost:3000/api/v1'
      ).replace(/\/+$/, ''),
      dkRequestWebUrl: (
        process.env.DK_REQUEST_WEB_URL || 'http://localhost:3002'
      ).replace(/\/+$/, ''),
      secret:
        process.env.EQUIPMENT_INTEGRATION_SECRET || 'dkpharma_req_cmms_sync_2026',
    };
  }

  private normalizeCategory(raw?: string | null): ProcurementCategory {
    const upper = String(raw || '')
      .trim()
      .toUpperCase();
    if (upper === 'SPARE_PART' || upper === 'SPARE_PARTS' || upper === 'VATTU') {
      return ProcurementCategory.SPARE_PART;
    }
    if (upper === 'TOOL_CONSUMABLE' || upper === 'CONSUMABLE' || upper === 'TOOL') {
      return ProcurementCategory.TOOL_CONSUMABLE;
    }
    return ProcurementCategory.NEW_EQUIPMENT;
  }

  private parseDate(val?: string | null): Date | null {
    if (!val) return null;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  private async generateNextCaseCode(client: any): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `PROC-${year}-`;
    const rows = await client.equipmentProcurementCase.findMany({
      where: { code: { startsWith: prefix } },
      select: { code: true },
    });
    let maxNum = 0;
    for (const r of rows) {
      const m = r.code.match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
  }

  private async generateNextHandoverCode(client: any): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `BBBG-${year}-`;
    const rows = await client.equipmentHandoverRecord.findMany({
      where: { handoverCode: { startsWith: prefix } },
      select: { handoverCode: true },
    });
    let maxNum = 0;
    for (const r of rows) {
      const m = r.handoverCode.match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
  }

  private async generateNextEquipmentCode(client: any): Promise<string> {
    const rows = await client.equipment.findMany({
      where: { code: { startsWith: 'EQ-' } },
      select: { code: true },
    });
    let maxNum = 0;
    for (const r of rows) {
      const m = r.code.match(/^EQ-(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `EQ-${String(maxNum + 1).padStart(4, '0')}`;
  }

  private async generateNextReceiptCode(client: any): Promise<string> {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `PN-${today}-`;
    const rows = await client.inventoryReceipt.findMany({
      where: { receiptCode: { startsWith: prefix } },
      select: { receiptCode: true },
    });
    let maxNum = 0;
    for (const r of rows) {
      const m = r.receiptCode.match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
  }

  private async generateNextInventoryItemCode(client: any): Promise<string> {
    const rows = await client.inventoryItem.findMany({
      where: { itemCode: { startsWith: 'VT-' } },
      select: { itemCode: true },
    });
    let maxNum = 0;
    for (const r of rows) {
      const m = r.itemCode.match(/^VT-(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return `VT-${String(maxNum + 1).padStart(4, '0')}`;
  }

  // ─── WEBHOOK & SYNC FROM IDE 1 (DK REQUEST) ─────────────────────────────────

  async handleRequestWebhook(payload: any) {
    const event = String(payload?.event || '').trim().toUpperCase();

    if (event === 'PURCHASE_REQUEST_APPROVED' || (!event && payload?.sourceRequestId)) {
      const result = await this.ingestApprovedPurchaseRequest(payload);
      return { ok: true, event: 'PURCHASE_REQUEST_APPROVED', ...result };
    }

    if (event === 'ADVANCE_APPROVED') {
      return this.handleFinancialApprovedWebhook('ADVANCE', payload);
    }

    if (event === 'PAYMENT_APPROVED') {
      return this.handleFinancialApprovedWebhook('PAYMENT', payload);
    }

    this.logger.warn(`Nhận webhook không xác định từ DK Request: ${event || '(empty)'}`);
    return { ok: true, ignored: true, event };
  }

  async ingestApprovedPurchaseRequest(raw: ApprovedPrPayload, actor?: any) {
    const sourceRequestId = Number(raw?.sourceRequestId);
    if (!Number.isFinite(sourceRequestId) || sourceRequestId <= 0) {
      throw new BadRequestException('sourceRequestId không hợp lệ.');
    }

    const prCode =
      String(raw.prCode || raw.requestCode || `PR-${sourceRequestId}`).trim();
    const purchaseCategory = this.normalizeCategory(raw.purchaseCategory);
    const title = String(raw.title || `Đề nghị mua sắm ${prCode}`).trim();
    const departmentName = raw.departmentName?.trim() || null;
    const requesterCode = raw.requesterCode ? String(raw.requesterCode).trim() : null;
    const requesterName = raw.requesterName?.trim() || null;
    const approvedAt = this.parseDate(raw.approvedAt) || new Date();
    const estimatedTotal = Number(raw.estimatedTotal || 0) || 0;
    const linkedEquipmentCode = raw.linkedEquipmentCode?.trim() || null;
    const linkedMaintenanceOrderId = raw.linkedMaintenanceOrderId
      ? String(raw.linkedMaintenanceOrderId).trim()
      : null;

    // Resolve linkedEquipmentId if code provided
    let linkedEquipmentId: string | null = null;
    if (linkedEquipmentCode) {
      const eq = await this.prisma.equipment.findFirst({
        where: {
          OR: [{ code: linkedEquipmentCode }, { oldCode: linkedEquipmentCode }],
        },
        select: { id: true },
      });
      if (eq) linkedEquipmentId = eq.id;
    }

    const normalizedItems =
      Array.isArray(raw.items) && raw.items.length > 0
        ? raw.items.map((it, idx) => ({
            lineNo: Number(it.lineNo) || idx + 1,
            itemName: String(it.itemName || it.name || title).trim(),
            specification: it.specification?.trim() || null,
            unit: it.unit?.trim() || (purchaseCategory === ProcurementCategory.NEW_EQUIPMENT ? 'Máy' : 'Cái'),
            quantity: Math.max(1, Number(it.quantity) || 1),
            estimatedUnitPrice: Number(it.estimatedUnitPrice ?? it.unitPrice ?? 0) || 0,
            suggestedVendor: it.suggestedVendor?.trim() || null,
          }))
        : [
            {
              lineNo: 1,
              itemName: title,
              specification: null,
              unit: purchaseCategory === ProcurementCategory.NEW_EQUIPMENT ? 'Máy' : 'Cái',
              quantity: 1,
              estimatedUnitPrice: estimatedTotal,
              suggestedVendor: null,
            },
          ];

    const firstVendor =
      normalizedItems.find((i) => i.suggestedVendor)?.suggestedVendor || null;

    const existing = await this.prisma.equipmentProcurementCase.findUnique({
      where: { sourceRequestId },
      include: { items: true },
    });

    if (existing) {
      // Idempotent update of metadata if still in RECEIVED state
      const updated = await this.prisma.equipmentProcurementCase.update({
        where: { id: existing.id },
        data: {
          prCode,
          title,
          departmentName,
          requesterCode,
          requesterName,
          approvedAt,
          estimatedTotal: estimatedTotal || existing.estimatedTotal,
          linkedEquipmentId: linkedEquipmentId ?? existing.linkedEquipmentId,
          linkedEquipmentCode: linkedEquipmentCode ?? existing.linkedEquipmentCode,
          linkedMaintenanceOrderId:
            linkedMaintenanceOrderId ?? existing.linkedMaintenanceOrderId,
          vendorName: existing.vendorName || firstVendor,
          isDeleted: false,
          version: { increment: 1 },
        },
        include: { items: true },
      });
      return { action: 'UPDATED', case: updated };
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const code = await this.generateNextCaseCode(tx);
      const record = await tx.equipmentProcurementCase.create({
        data: {
          code,
          sourceRequestId,
          prCode,
          purchaseCategory,
          title,
          departmentName,
          requesterCode,
          requesterName,
          approvedAt,
          linkedEquipmentId,
          linkedEquipmentCode,
          linkedMaintenanceOrderId,
          status: ProcurementCaseStatus.RECEIVED,
          vendorName: firstVendor,
          estimatedTotal,
          items: {
            create: normalizedItems,
          },
        },
        include: { items: true },
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'EquipmentProcurementCase',
          entityId: record.id,
          action: 'PR_RECEIVED',
          toStatus: ProcurementCaseStatus.RECEIVED,
          comment: `Tiếp nhận PR đã duyệt ${prCode} từ DK Request (${title})`,
          actedById: actor?.id || null,
        },
      });

      await tx.notification.create({
        data: {
          department: departmentName || 'Kỹ thuật',
          title: `PR mua sắm mới được duyệt: ${prCode} (${code})`,
          message: `${title}${requesterName ? ` — Đề xuất bởi ${requesterName}` : ''}. Vui lòng tiến hành đặt hàng & theo dõi giao nhận.`,
        },
      });

      return record;
    });

    this.notificationsGateway.broadcastDataChange({
      entity: 'PROCUREMENT_CASE',
      action: 'CREATED',
      id: created.id,
    });

    // Non-blocking callback to IDE 1 so PR detail shows CMMS case code
    void this.syncCaseStatusToRequest({
      sourceRequestId: created.sourceRequestId,
      cmmsCaseCode: created.code,
      cmmsStatus: created.status,
    });

    return { action: 'CREATED', case: created };
  }

  private async handleFinancialApprovedWebhook(
    kind: 'ADVANCE' | 'PAYMENT',
    payload: any,
  ) {
    const parentRequestId = Number(
      payload?.parentRequestId ?? payload?.sourceRequestId,
    );
    const financialRequestId = Number(
      payload?.financialRequestId ?? payload?.requestId,
    );
    const financialRequestCode =
      payload?.financialRequestCode || payload?.requestCode || null;
    const amount = Number(payload?.amount ?? 0) || null;
    const approvedAt = this.parseDate(payload?.approvedAt) || new Date();

    const existing = await this.prisma.equipmentProcurementCase.findFirst({
      where: {
        isDeleted: false,
        OR: [
          ...(Number.isFinite(parentRequestId) && parentRequestId > 0
            ? [{ sourceRequestId: parentRequestId }]
            : []),
          ...(Number.isFinite(financialRequestId) && financialRequestId > 0
            ? [
                { advanceRequestId: financialRequestId },
                { paymentRequestId: financialRequestId },
              ]
            : []),
        ],
      },
    });

    if (!existing) {
      this.logger.warn(
        `Không tìm thấy ProcurementCase cho webhook ${kind}_APPROVED (parentRequestId=${parentRequestId}, financialRequestId=${financialRequestId})`,
      );
      return { ok: true, matched: false };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const data: any = { version: { increment: 1 } };
      if (kind === 'ADVANCE') {
        data.advanceRequestId =
          Number.isFinite(financialRequestId) && financialRequestId > 0
            ? financialRequestId
            : existing.advanceRequestId;
        if (financialRequestCode) data.advanceRequestCode = String(financialRequestCode);
        if (amount !== null) data.advanceAmount = amount;
        data.advanceApprovedAt = approvedAt;
        if (existing.paymentStatus !== ProcurementPaymentStatus.PAID) {
          data.paymentStatus = ProcurementPaymentStatus.ADVANCE_APPROVED;
        }
      } else {
        data.paymentRequestId =
          Number.isFinite(financialRequestId) && financialRequestId > 0
            ? financialRequestId
            : existing.paymentRequestId;
        if (financialRequestCode) data.paymentRequestCode = String(financialRequestCode);
        if (amount !== null) {
          data.paymentAmount = amount;
          if (!existing.actualTotal) data.actualTotal = amount;
        }
        data.paymentApprovedAt = approvedAt;
        data.paymentStatus = ProcurementPaymentStatus.PAID;
        data.status = ProcurementCaseStatus.PAID;
      }

      const res = await tx.equipmentProcurementCase.update({
        where: { id: existing.id },
        data,
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'EquipmentProcurementCase',
          entityId: existing.id,
          action: kind === 'ADVANCE' ? 'ADVANCE_APPROVED' : 'PAYMENT_APPROVED',
          fromStatus: existing.status,
          toStatus: res.status,
          comment:
            kind === 'ADVANCE'
              ? `Phiếu Tạm ứng ${financialRequestCode || `#${financialRequestId}`} đã được duyệt trên DK Request${amount ? ` (${amount.toLocaleString('vi-VN')} ₫)` : ''}`
              : `Phiếu Thanh toán ${financialRequestCode || `#${financialRequestId}`} đã hoàn tất trên DK Request${amount ? ` (${amount.toLocaleString('vi-VN')} ₫)` : ''}`,
        },
      });

      if (kind === 'PAYMENT') {
        await tx.notification.create({
          data: {
            department: existing.departmentName || 'Kỹ thuật',
            title: `Hồ sơ mua sắm ${existing.code} đã hoàn tất thanh toán`,
            message: `${existing.title} (${existing.prCode}) đã được duyệt thanh toán trên DK Request.`,
          },
        });
      }

      return res;
    });

    this.notificationsGateway.broadcastDataChange({
      entity: 'PROCUREMENT_CASE',
      action: 'UPDATED',
      id: existing.id,
    });

    return { ok: true, matched: true, caseId: updated.id, status: updated.status };
  }

  async syncFromRequest(actor?: any) {
    const { dkRequestApiBaseUrl, secret } = this.getIntegrationConfig();
    const url = `${dkRequestApiBaseUrl}/integrations/equipment/purchase-requests?status=APPROVED`;

    let responseData: any;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'x-integration-key': secret,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => res.statusText);
        throw new Error(`DK Request trả về HTTP ${res.status}: ${text}`);
      }
      responseData = await res.json();
    } catch (err: any) {
      throw new BadRequestException(
        `Không thể kết nối DK Request (${url}): ${err?.message || 'Lỗi mạng'}`,
      );
    }

    const list: ApprovedPrPayload[] = Array.isArray(responseData)
      ? responseData
      : Array.isArray(responseData?.data)
        ? responseData.data
        : Array.isArray(responseData?.items)
          ? responseData.items
          : Array.isArray(responseData?.requests)
            ? responseData.requests
            : [];

    let created = 0;
    let updated = 0;
    const errors: Array<{ sourceRequestId?: any; message: string }> = [];

    for (const item of list) {
      try {
        const res = await this.ingestApprovedPurchaseRequest(item, actor);
        if (res.action === 'CREATED') created++;
        else updated++;
      } catch (err: any) {
        errors.push({
          sourceRequestId: item?.sourceRequestId,
          message: err?.message || 'Lỗi đồng bộ PR',
        });
      }
    }

    return {
      ok: true,
      fetched: list.length,
      created,
      updated,
      errors,
    };
  }

  private async syncCaseStatusToRequest(payload: {
    sourceRequestId: number;
    cmmsCaseCode: string;
    cmmsStatus: string;
    createdEquipmentCodes?: string[];
    handoverCode?: string;
    inventoryReceiptCode?: string | null;
  }) {
    const { dkRequestApiBaseUrl, secret } = this.getIntegrationConfig();
    const url = `${dkRequestApiBaseUrl}/integrations/equipment/sync-case-status`;
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-integration-key': secret,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        this.logger.warn(
          `Đồng bộ trạng thái sang DK Request trả về HTTP ${res.status} (case ${payload.cmmsCaseCode})`,
        );
      }
    } catch (err: any) {
      this.logger.warn(
        `Không thể đẩy trạng thái sang DK Request (non-blocking): ${err?.message}`,
      );
    }
  }

  // ─── QUERIES ────────────────────────────────────────────────────────────────

  async getSummary() {
    const all = await this.prisma.equipmentProcurementCase.findMany({
      where: { isDeleted: false },
      select: {
        status: true,
        purchaseCategory: true,
        estimatedTotal: true,
        actualTotal: true,
        departmentName: true,
      },
    });

    const byStatus: Record<string, number> = {
      RECEIVED: 0,
      ORDERING: 0,
      DELIVERED: 0,
      HANDED_OVER: 0,
      PAYMENT_REQUESTED: 0,
      PAID: 0,
    };
    let totalEstimated = 0;
    let totalActual = 0;
    const deptSet = new Set<string>();

    for (const c of all) {
      byStatus[c.status] = (byStatus[c.status] || 0) + 1;
      totalEstimated += c.estimatedTotal || 0;
      totalActual += c.actualTotal ?? c.estimatedTotal ?? 0;
      if (c.departmentName) deptSet.add(c.departmentName);
    }

    return {
      total: all.length,
      byStatus,
      totalEstimated,
      totalActual,
      departments: Array.from(deptSet).sort((a, b) => a.localeCompare(b, 'vi')),
      dkRequestWebUrl: this.getIntegrationConfig().dkRequestWebUrl,
    };
  }

  async findAll(query?: {
    search?: string;
    status?: string;
    purchaseCategory?: string;
    department?: string;
    page?: string | number;
    limit?: string | number;
  }) {
    const andConditions: any[] = [{ isDeleted: false }];

    const q = query?.search?.trim();
    if (q) {
      andConditions.push({
        OR: [
          { code: { contains: q } },
          { prCode: { contains: q } },
          { title: { contains: q } },
          { departmentName: { contains: q } },
          { requesterName: { contains: q } },
          { vendorName: { contains: q } },
          { poNumber: { contains: q } },
        ],
      });
    }

    if (query?.status && query.status !== 'ALL') {
      andConditions.push({ status: query.status });
    }
    if (query?.purchaseCategory && query.purchaseCategory !== 'ALL') {
      andConditions.push({ purchaseCategory: query.purchaseCategory });
    }
    if (query?.department && query.department !== 'ALL') {
      andConditions.push({ departmentName: query.department });
    }

    const where = { AND: andConditions };
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query?.limit) || 25));

    const [total, items] = await Promise.all([
      this.prisma.equipmentProcurementCase.count({ where }),
      this.prisma.equipmentProcurementCase.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          linkedEquipment: {
            select: { id: true, code: true, oldCode: true, name: true },
          },
          items: { orderBy: { lineNo: 'asc' } },
          handovers: { orderBy: { handoverDate: 'desc' }, take: 1 },
        },
      }),
    ]);

    return {
      data: items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      dkRequestWebUrl: this.getIntegrationConfig().dkRequestWebUrl,
    };
  }

  async findOne(id: string) {
    const item = await this.prisma.equipmentProcurementCase.findFirst({
      where: {
        isDeleted: false,
        OR: [{ id }, { code: id }],
      },
      include: {
        linkedEquipment: {
          select: { id: true, code: true, oldCode: true, name: true, location: true },
        },
        items: { orderBy: { lineNo: 'asc' } },
        handovers: {
          orderBy: { handoverDate: 'desc' },
          include: { createdBy: { select: { id: true, name: true } } },
        },
      },
    });

    if (!item) {
      throw new NotFoundException('Không tìm thấy hồ sơ mua sắm thiết bị.');
    }

    const [attachments, workflowHistory] = await Promise.all([
      this.prisma.attachment.findMany({
        where: {
          entityType: 'EquipmentProcurementCase',
          entityId: item.id,
          isDeleted: false,
        },
        orderBy: { createdAt: 'desc' },
        include: { uploadedBy: { select: { id: true, name: true } } },
      }),
      this.prisma.workflowHistory.findMany({
        where: { entityType: 'EquipmentProcurementCase', entityId: item.id },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { actedBy: { select: { id: true, name: true } } },
      }),
    ]);

    return {
      ...item,
      attachments,
      workflowHistory,
      dkRequestWebUrl: this.getIntegrationConfig().dkRequestWebUrl,
    };
  }

  // ─── UPDATE CASE (PO / VENDOR / DELIVERY) ──────────────────────────────────

  async updateCase(id: string, dto: UpdateProcurementCaseDto, actor?: any) {
    const existing = await this.prisma.equipmentProcurementCase.findFirst({
      where: { id, isDeleted: false },
      include: { items: true },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy hồ sơ mua sắm thiết bị.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (Array.isArray(dto.items) && dto.items.length > 0) {
        for (const it of dto.items) {
          await tx.equipmentProcurementItem.updateMany({
            where: { id: it.id, caseId: id },
            data: {
              ...(it.actualUnitPrice !== undefined ? { actualUnitPrice: it.actualUnitPrice } : {}),
              ...(it.serialNumber !== undefined ? { serialNumber: it.serialNumber?.trim() || null } : {}),
              ...(it.inventoryItemId !== undefined ? { inventoryItemId: it.inventoryItemId || null } : {}),
            },
          });
        }
      }

      const res = await tx.equipmentProcurementCase.update({
        where: { id },
        data: {
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(dto.purchaseCategory !== undefined ? { purchaseCategory: dto.purchaseCategory } : {}),
          ...(dto.vendorName !== undefined ? { vendorName: dto.vendorName?.trim() || null } : {}),
          ...(dto.poNumber !== undefined ? { poNumber: dto.poNumber?.trim() || null } : {}),
          ...(dto.actualTotal !== undefined ? { actualTotal: dto.actualTotal } : {}),
          ...(dto.expectedDeliveryDate !== undefined
            ? { expectedDeliveryDate: this.parseDate(dto.expectedDeliveryDate) }
            : {}),
          ...(dto.actualDeliveryDate !== undefined
            ? { actualDeliveryDate: this.parseDate(dto.actualDeliveryDate) }
            : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
          version: { increment: 1 },
        },
        include: { items: { orderBy: { lineNo: 'asc' } } },
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'EquipmentProcurementCase',
          entityId: id,
          action: 'UPDATE_CASE',
          fromStatus: existing.status,
          toStatus: res.status,
          comment: `Cập nhật hồ sơ mua sắm${res.poNumber ? ` • PO: ${res.poNumber}` : ''}${res.vendorName ? ` • NCC: ${res.vendorName}` : ''}`,
          actedById: actor?.id || null,
        },
      });

      return res;
    });

    this.notificationsGateway.broadcastDataChange({
      entity: 'PROCUREMENT_CASE',
      action: 'UPDATED',
      id,
    });

    if (dto.status && dto.status !== existing.status) {
      void this.syncCaseStatusToRequest({
        sourceRequestId: existing.sourceRequestId,
        cmmsCaseCode: existing.code,
        cmmsStatus: updated.status,
      });
    }

    return updated;
  }

  // ─── 1-CLICK HANDOVER: CREATE EQUIPMENT OR INVENTORY RECEIPT ───────────────

  async handoverCase(id: string, dto: HandoverProcurementCaseDto, actor?: any) {
    const existing = await this.prisma.equipmentProcurementCase.findFirst({
      where: { id, isDeleted: false },
      include: { items: { orderBy: { lineNo: 'asc' } }, handovers: true },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy hồ sơ mua sắm thiết bị.');
    }
    if (
      existing.status === ProcurementCaseStatus.HANDED_OVER ||
      existing.status === ProcurementCaseStatus.PAYMENT_REQUESTED ||
      existing.status === ProcurementCaseStatus.PAID
    ) {
      throw new BadRequestException('Hồ sơ mua sắm này đã được nghiệm thu & bàn giao trước đó.');
    }

    const handoverDate = this.parseDate(dto.handoverDate) || new Date();
    const overrideMap = new Map(
      (dto.items || []).map((o) => [o.itemId, o]),
    );

    // Resolve location name if locationId passed
    let resolvedLocation = dto.locationName?.trim() || '';
    if (!resolvedLocation && dto.locationId) {
      const loc = await this.prisma.location.findUnique({
        where: { id: dto.locationId },
        select: { name: true },
      });
      if (loc?.name) resolvedLocation = loc.name;
    }
    if (!resolvedLocation) {
      resolvedLocation = existing.departmentName || 'Kho Kỹ thuật';
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const handoverCode = await this.generateNextHandoverCode(tx);
      const createdEquipmentCodes: string[] = [];
      let inventoryReceiptId: string | null = null;
      let inventoryReceiptCode: string | null = null;
      let computedActualTotal = 0;

      if (existing.purchaseCategory === ProcurementCategory.NEW_EQUIPMENT) {
        // Generate Equipment record(s) for each item
        for (const item of existing.items) {
          const ov = overrideMap.get(item.id);
          const unitPrice =
            ov?.actualUnitPrice ?? item.actualUnitPrice ?? item.estimatedUnitPrice ?? 0;
          const serialBase = ov?.serialNumber ?? item.serialNumber ?? null;
          const category =
            ov?.category?.trim() ||
            dto.equipmentCategory?.trim() ||
            'Thiết bị sản xuất';
          computedActualTotal += unitPrice * item.quantity;

          const countToCreate = Math.min(Math.max(1, item.quantity), 20);
          let firstEqId: string | null = null;
          let firstEqCode: string | null = null;

          for (let q = 0; q < countToCreate; q++) {
            const eqCode = await this.generateNextEquipmentCode(tx);
            const eqName =
              countToCreate > 1 ? `${item.itemName} #${q + 1}` : item.itemName;
            const eqSerial =
              serialBase && countToCreate > 1
                ? `${serialBase}-${q + 1}`
                : serialBase;

            const eq = await tx.equipment.create({
              data: {
                code: eqCode,
                name: eqName,
                category,
                department: existing.departmentName || null,
                location: resolvedLocation,
                status: 'OPERATIONAL',
                purchaseDate: handoverDate,
                warrantyPeriod:
                  dto.warrantyMonths != null ? `${dto.warrantyMonths} tháng` : null,
                serialNumber: eqSerial,
                specs: item.specification || null,
                notes: `Sinh tự động từ Hồ sơ mua sắm ${existing.code} (PR ${existing.prCode} • Biên bản ${handoverCode})${dto.notes ? ` • ${dto.notes}` : ''}`,
              },
            });

            createdEquipmentCodes.push(eq.code);
            if (!firstEqId) {
              firstEqId = eq.id;
              firstEqCode = eq.code;
            }
          }

          await tx.equipmentProcurementItem.update({
            where: { id: item.id },
            data: {
              actualUnitPrice: unitPrice,
              serialNumber: serialBase,
              createdEquipmentId: firstEqId,
              createdEquipmentCode: firstEqCode,
            },
          });
        }
      } else {
        // SPARE_PART or TOOL_CONSUMABLE -> create InventoryReceipt + update stock
        const receiptCode = await this.generateNextReceiptCode(tx);
        const receiptLines: Array<{
          procurementItemId: string;
          inventoryItemId: string;
          quantity: number;
          unitPrice: number;
          totalPrice: number;
          itemName: string;
        }> = [];

        for (const item of existing.items) {
          const ov = overrideMap.get(item.id);
          const unitPrice =
            ov?.actualUnitPrice ?? item.actualUnitPrice ?? item.estimatedUnitPrice ?? 0;
          const totalPrice = unitPrice * item.quantity;
          computedActualTotal += totalPrice;

          let invItemId = ov?.inventoryItemId || item.inventoryItemId || null;
          if (!invItemId) {
            // Try matching existing inventory item by exact name
            const matched = await tx.inventoryItem.findFirst({
              where: { name: item.itemName, isActive: true },
              select: { id: true },
            });
            if (matched) {
              invItemId = matched.id;
            } else {
              const newItemCode = await this.generateNextInventoryItemCode(tx);
              const createdInv = await tx.inventoryItem.create({
                data: {
                  itemCode: newItemCode,
                  name: item.itemName,
                  category:
                    existing.purchaseCategory === ProcurementCategory.SPARE_PART
                      ? 'Phụ tùng thay thế'
                      : 'Công cụ / Vật tư tiêu hao',
                  quantity: 0,
                  unit: item.unit || 'Cái',
                  minQuantity: 2,
                  unitPrice,
                  location: resolvedLocation,
                  specs: item.specification || null,
                },
              });
              invItemId = createdInv.id;
            }
          }

          receiptLines.push({
            procurementItemId: item.id,
            inventoryItemId: invItemId,
            quantity: item.quantity,
            unitPrice,
            totalPrice,
            itemName: item.itemName,
          });
        }

        const receipt = await tx.inventoryReceipt.create({
          data: {
            receiptCode,
            supplierName: existing.vendorName || null,
            invoiceNumber: existing.poNumber || existing.prCode,
            receivedDate: handoverDate,
            totalAmount: computedActualTotal,
            notes: `Nhập kho từ Hồ sơ mua sắm ${existing.code} (PR ${existing.prCode} • Biên bản ${handoverCode})${existing.linkedMaintenanceOrderId ? ` • Lệnh BT: ${existing.linkedMaintenanceOrderId}` : ''}`,
            createdById: actor?.id || null,
          },
        });
        inventoryReceiptId = receipt.id;
        inventoryReceiptCode = receipt.receiptCode;

        for (const line of receiptLines) {
          await tx.inventoryReceiptItem.create({
            data: {
              receiptId: receipt.id,
              inventoryItemId: line.inventoryItemId,
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              totalPrice: line.totalPrice,
              notes: `PR ${existing.prCode}`,
            },
          });

          const currentInv = await tx.inventoryItem.findUnique({
            where: { id: line.inventoryItemId },
            select: { quantity: true, version: true },
          });
          const qtyBefore = currentInv?.quantity ?? 0;
          const qtyAfter = qtyBefore + line.quantity;

          await tx.inventoryItem.update({
            where: { id: line.inventoryItemId },
            data: {
              quantity: qtyAfter,
              unitPrice: line.unitPrice > 0 ? line.unitPrice : undefined,
              version: { increment: 1 },
            },
          });

          await tx.inventoryTransaction.create({
            data: {
              inventoryItemId: line.inventoryItemId,
              receiptId: receipt.id,
              transactionType: 'ADJUST_IN',
              quantity: line.quantity,
              unitPrice: line.unitPrice,
              totalAmount: line.totalPrice,
              quantityBefore: qtyBefore,
              quantityAfter: qtyAfter,
              reason: `Nhập kho mua sắm theo PR ${existing.prCode} (${existing.code})`,
              reference: existing.prCode,
              referenceCode: receiptCode,
              actedById: actor?.id || null,
              inventoryVersionBefore: currentInv?.version ?? 1,
              inventoryVersionAfter: (currentInv?.version ?? 1) + 1,
            },
          });

          await tx.equipmentProcurementItem.update({
            where: { id: line.procurementItemId },
            data: {
              actualUnitPrice: line.unitPrice,
              inventoryItemId: line.inventoryItemId,
            },
          });
        }
      }

      const finalActualTotal =
        existing.actualTotal ?? (computedActualTotal > 0 ? computedActualTotal : existing.estimatedTotal);

      const handover = await tx.equipmentHandoverRecord.create({
        data: {
          caseId: existing.id,
          handoverCode,
          handoverDate,
          locationId: dto.locationId || null,
          locationName: resolvedLocation,
          receivedByName: dto.receivedByName?.trim() || null,
          technicalLeadName: dto.technicalLeadName?.trim() || actor?.name || null,
          warrantyMonths: dto.warrantyMonths ?? null,
          inventoryReceiptId,
          inventoryReceiptCode,
          createdEquipmentCodesJson: JSON.stringify(createdEquipmentCodes),
          notes: dto.notes?.trim() || null,
          attachmentUrlsJson:
            dto.attachmentUrls && dto.attachmentUrls.length > 0
              ? JSON.stringify(dto.attachmentUrls)
              : null,
          createdById: actor?.id || null,
        },
      });

      const updatedCase = await tx.equipmentProcurementCase.update({
        where: { id: existing.id },
        data: {
          status: ProcurementCaseStatus.HANDED_OVER,
          actualDeliveryDate: existing.actualDeliveryDate || handoverDate,
          actualTotal: finalActualTotal,
          version: { increment: 1 },
        },
        include: { items: true, handovers: true },
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'EquipmentProcurementCase',
          entityId: existing.id,
          action: 'HANDOVER_COMPLETED',
          fromStatus: existing.status,
          toStatus: ProcurementCaseStatus.HANDED_OVER,
          comment:
            createdEquipmentCodes.length > 0
              ? `Nghiệm thu & bàn giao (${handoverCode}) • Đã sinh mã thiết bị: ${createdEquipmentCodes.join(', ')}`
              : `Nghiệm thu & nhập kho (${handoverCode}) • Phiếu nhập kho: ${inventoryReceiptCode}`,
          actedById: actor?.id || null,
        },
      });

      return {
        case: updatedCase,
        handover,
        createdEquipmentCodes,
        inventoryReceiptCode,
      };
    });

    this.notificationsGateway.broadcastDataChange({
      entity: 'PROCUREMENT_CASE',
      action: 'UPDATED',
      id: existing.id,
    });
    if (result.createdEquipmentCodes.length > 0) {
      this.notificationsGateway.broadcastDataChange({
        entity: 'EQUIPMENT',
        action: 'CREATED',
      });
    }
    if (result.inventoryReceiptCode) {
      this.notificationsGateway.broadcastDataChange({
        entity: 'INVENTORY',
        action: 'UPDATED',
      });
    }

    // Push HANDED_OVER status back to IDE 1 (non-blocking)
    void this.syncCaseStatusToRequest({
      sourceRequestId: existing.sourceRequestId,
      cmmsCaseCode: existing.code,
      cmmsStatus: ProcurementCaseStatus.HANDED_OVER,
      createdEquipmentCodes: result.createdEquipmentCodes,
      handoverCode: result.handover.handoverCode,
      inventoryReceiptCode: result.inventoryReceiptCode,
    });

    return result;
  }

  // ─── PUSH ADVANCE / PAYMENT REQUEST BACK TO IDE 1 (DK REQUEST) ─────────────

  async createFinancialRequest(
    id: string,
    type: 'ADVANCE' | 'PAYMENT',
    dto: CreateFinancialRequestDto,
    actor?: any,
  ) {
    const existing = await this.prisma.equipmentProcurementCase.findFirst({
      where: { id, isDeleted: false },
      include: {
        items: true,
        handovers: { orderBy: { handoverDate: 'desc' }, take: 1 },
      },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy hồ sơ mua sắm thiết bị.');
    }

    const latestHandover = existing.handovers[0] || null;
    const attachments = await this.prisma.attachment.findMany({
      where: {
        entityType: 'EquipmentProcurementCase',
        entityId: existing.id,
        isDeleted: false,
      },
      select: { storagePath: true, id: true },
    });

    const createdEquipmentCodes: string[] = latestHandover?.createdEquipmentCodesJson
      ? JSON.parse(latestHandover.createdEquipmentCodesJson)
      : [];

    const actualAmount =
      dto.amount ?? existing.actualTotal ?? existing.estimatedTotal ?? 0;
    const vendorName = dto.vendorName?.trim() || existing.vendorName || 'Nhà cung cấp';
    const defaultSummary =
      type === 'ADVANCE'
        ? `Tạm ứng mua sắm ${existing.title} (${existing.code} / PR ${existing.prCode})`
        : `Thanh toán ${existing.title} (${existing.code}${
            createdEquipmentCodes.length > 0
              ? ` • Đã cấp mã TS: ${createdEquipmentCodes.join(', ')}`
              : latestHandover?.inventoryReceiptCode
                ? ` • Phiếu nhập kho: ${latestHandover.inventoryReceiptCode}`
                : ''
          })`;

    const attachmentUrls = attachments.map((a) => `/${a.storagePath.replace(/^\/+/, '')}`);

    const payload = {
      type,
      parentRequestId: existing.sourceRequestId,
      cmmsCaseId: existing.id,
      cmmsCaseCode: existing.code,
      requesterCode: existing.requesterCode || actor?.hrmId || '0947',
      vendorName,
      actualAmount,
      summary: dto.summary?.trim() || defaultSummary,
      handoverSummary: latestHandover
        ? {
            handoverDate: latestHandover.handoverDate.toISOString().slice(0, 10),
            handoverCode: latestHandover.handoverCode,
            createdEquipmentCodes,
            inventoryReceiptCode: latestHandover.inventoryReceiptCode || null,
            attachmentUrls,
          }
        : null,
    };

    const { dkRequestApiBaseUrl, dkRequestWebUrl, secret } = this.getIntegrationConfig();
    const url = `${dkRequestApiBaseUrl}/integrations/equipment/create-financial-request`;

    let resData: any;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-integration-key': secret,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
      const text = await res.text();
      try {
        resData = text ? JSON.parse(text) : {};
      } catch {
        resData = { message: text };
      }
      if (!res.ok) {
        throw new Error(resData?.message || `HTTP ${res.status}`);
      }
    } catch (err: any) {
      throw new BadRequestException(
        `Không thể tạo phiếu ${type === 'ADVANCE' ? 'Tạm ứng' : 'Thanh toán'} trên DK Request: ${err?.message || 'Lỗi kết nối'}`,
      );
    }

    const requestId = Number(resData?.requestId ?? resData?.id) || null;
    const requestCode = String(resData?.requestCode || (requestId ? `#${requestId}` : ''));
    const redirectUrl =
      resData?.redirectUrl ||
      (requestId ? `${dkRequestWebUrl}/requests/${requestId}` : dkRequestWebUrl);

    await this.prisma.$transaction(async (tx) => {
      const updateData: any = { version: { increment: 1 } };
      if (type === 'ADVANCE') {
        updateData.advanceRequestId = requestId;
        updateData.advanceRequestCode = requestCode || null;
        updateData.advanceAmount = actualAmount;
        if (existing.paymentStatus === ProcurementPaymentStatus.NONE) {
          updateData.paymentStatus = ProcurementPaymentStatus.ADVANCE_REQUESTED;
        }
      } else {
        updateData.paymentRequestId = requestId;
        updateData.paymentRequestCode = requestCode || null;
        updateData.paymentAmount = actualAmount;
        updateData.paymentStatus = ProcurementPaymentStatus.PAYMENT_REQUESTED;
        updateData.status = ProcurementCaseStatus.PAYMENT_REQUESTED;
      }

      await tx.equipmentProcurementCase.update({
        where: { id: existing.id },
        data: updateData,
      });

      await tx.workflowHistory.create({
        data: {
          entityType: 'EquipmentProcurementCase',
          entityId: existing.id,
          action: type === 'ADVANCE' ? 'REQUEST_ADVANCE' : 'REQUEST_PAYMENT',
          fromStatus: existing.status,
          toStatus:
            type === 'PAYMENT'
              ? ProcurementCaseStatus.PAYMENT_REQUESTED
              : existing.status,
          comment: `Đã tạo phiếu ${type === 'ADVANCE' ? 'Tạm ứng' : 'Thanh toán'} ${requestCode} trên DK Request (${actualAmount.toLocaleString('vi-VN')} ₫)`,
          actedById: actor?.id || null,
        },
      });
    });

    this.notificationsGateway.broadcastDataChange({
      entity: 'PROCUREMENT_CASE',
      action: 'UPDATED',
      id: existing.id,
    });

    return {
      ok: true,
      type,
      requestId,
      requestCode,
      redirectUrl,
    };
  }
}
