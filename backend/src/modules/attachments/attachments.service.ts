import { Injectable, NotFoundException, BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { buildMaintenanceOrderScopeWhere, buildRequestScopeWhere, buildWorkOrderScopeWhere } from '../../common/utils/data-scope.helper';
import { hasPermission, UserWithPermissions } from '../../common/utils/rbac.helper';
import { equipmentScope, fabricationScope } from '../../common/auth/resource-scope';

const RETENTION_POLICIES: Record<string, 'HARD_DELETE' | 'SOFT_DELETE'> = {
  Equipment: 'HARD_DELETE',
  MaintenanceRequest: 'SOFT_DELETE',
  WorkOrder: 'SOFT_DELETE',
  MaintenanceOrder: 'SOFT_DELETE',
  ChecklistExecutionItem: 'SOFT_DELETE',
  WorkOrderExecutionLog: 'SOFT_DELETE',
  MaintenanceExecutionLog: 'SOFT_DELETE',
  FabricationOrder: 'HARD_DELETE',
  CalibrationAsset: 'SOFT_DELETE',
  CalibrationRecord: 'SOFT_DELETE',
  EquipmentProcurementCase: 'SOFT_DELETE',
};

@Injectable()
export class AttachmentsService {
  private readonly uploadDir = path.join(process.cwd(), 'uploads');
  private readonly allowedMimes = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ];

  constructor(private readonly prisma: PrismaService) {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
    }
  }

  private readonly entityPermissions: Record<string, { read: string[]; write: string[] }> = {
    Equipment: { read: ['equipment:view'], write: ['equipment:create', 'equipment:edit'] },
    MaintenanceRequest: { read: ['requests:view'], write: ['requests:create', 'requests:edit'] },
    WorkOrder: { read: ['work_orders:view'], write: ['work_orders:create', 'work_orders:edit', 'work_orders:execute'] },
    MaintenanceOrder: { read: ['maintenance_orders:view'], write: ['maintenance_orders:create', 'maintenance_orders:edit', 'maintenance_orders:execute'] },
    ChecklistExecutionItem: { read: ['checklists:view'], write: ['checklists:edit', 'checklists:execute'] },
    WorkOrderExecutionLog: { read: ['work_orders:view'], write: ['work_orders:execute'] },
    MaintenanceExecutionLog: { read: ['maintenance_orders:view'], write: ['maintenance_orders:execute'] },
    FabricationOrder: { read: ['fabrication:view'], write: ['fabrication:create', 'fabrication:edit'] },
    CalibrationAsset: { read: ['calibration:view'], write: ['calibration:create', 'calibration:edit', 'calibration:record'] },
    CalibrationRecord: { read: ['calibration:view'], write: ['calibration:record', 'calibration:edit'] },
    EquipmentProcurementCase: { read: ['procurement:view'], write: ['procurement:manage', 'procurement:handover'] },
  };

  private assertPermission(entityType: string, actor: UserWithPermissions | null | undefined, mode: 'read' | 'write') {
    const requiredPermissions = this.entityPermissions[entityType]?.[mode] || [];
    if (!actor || !requiredPermissions.some((permission) => hasPermission(actor, permission))) {
      throw new ForbiddenException('Bạn không có quyền truy cập tệp đính kèm này.');
    }
  }

  private async assertWorkOrderScope(workOrderId: string, actor: UserWithPermissions) {
    const workOrder = await this.prisma.workOrder.findFirst({
      where: { AND: [{ id: workOrderId }, buildWorkOrderScopeWhere(actor)] },
      select: { id: true },
    });
    if (!workOrder) {
      throw new NotFoundException('Không tìm thấy phiếu sửa chữa trong phạm vi truy cập.');
    }
  }

  private async assertMaintenanceOrderScope(maintenanceOrderId: string, actor: UserWithPermissions) {
    const order = await this.prisma.maintenanceOrder.findFirst({
      where: { AND: [{ id: maintenanceOrderId }, buildMaintenanceOrderScopeWhere(actor)] },
      select: { id: true },
    });
    if (!order) {
      throw new NotFoundException('Không tìm thấy phiếu bảo trì trong phạm vi truy cập.');
    }
  }

  private async assertEntityAccess(
    entityType: string,
    entityId: string,
    actor: UserWithPermissions | null | undefined,
    mode: 'read' | 'write',
  ) {
    this.assertPermission(entityType, actor, mode);
    const scopedActor = actor as UserWithPermissions;

    if (entityType === 'Equipment' || entityType === 'FabricationOrder') {
      const model = entityType === 'Equipment' ? this.prisma.equipment : this.prisma.fabricationOrder;
      const scope = entityType === 'Equipment' ? equipmentScope(scopedActor) : fabricationScope(scopedActor);
      const entity = await (model as any).findFirst({ where: { AND: [{ id: entityId }, scope] }, select: { id: true } });
      if (!entity) throw new NotFoundException('Không tìm thấy tài nguyên trong phạm vi truy cập.');
      return;
    }

    if (entityType === 'MaintenanceRequest') {
      const request = await this.prisma.maintenanceRequest.findFirst({
        where: { AND: [{ id: entityId }, buildRequestScopeWhere(scopedActor)] },
        select: { id: true },
      });
      if (!request) {
        throw new NotFoundException('Không tìm thấy báo cáo sự cố trong phạm vi truy cập.');
      }
      return;
    }

    if (entityType === 'WorkOrder') {
      await this.assertWorkOrderScope(entityId, scopedActor);
      return;
    }

    if (entityType === 'MaintenanceOrder') {
      await this.assertMaintenanceOrderScope(entityId, scopedActor);
      return;
    }

    if (entityType === 'WorkOrderExecutionLog') {
      const log = await this.prisma.workOrderExecutionLog.findUnique({
        where: { id: entityId },
        select: { workOrderId: true },
      });
      if (!log) throw new NotFoundException('Không tìm thấy nhật ký thực hiện.');
      await this.assertWorkOrderScope(log.workOrderId, scopedActor);
      return;
    }

    if (entityType === 'MaintenanceExecutionLog') {
      const log = await this.prisma.maintenanceExecutionLog.findUnique({
        where: { id: entityId },
        select: { maintenanceOrderId: true },
      });
      if (!log) throw new NotFoundException('Không tìm thấy nhật ký bảo trì.');
      await this.assertMaintenanceOrderScope(log.maintenanceOrderId, scopedActor);
      return;
    }

    if (entityType === 'ChecklistExecutionItem') {
      const item = await this.prisma.checklistExecutionItem.findUnique({
        where: { id: entityId },
        select: { execution: { select: { workOrderId: true, maintenanceOrderId: true } } },
      });
      if (!item) throw new NotFoundException('Không tìm thấy hạng mục checklist.');
      if (item.execution.maintenanceOrderId) {
        await this.assertMaintenanceOrderScope(item.execution.maintenanceOrderId, scopedActor);
      } else if (item.execution.workOrderId) {
        await this.assertWorkOrderScope(item.execution.workOrderId, scopedActor);
      }
      return;
    }

    if (entityType === 'CalibrationAsset') {
      const asset = await this.prisma.calibrationAsset.findFirst({
        where: { id: entityId, isDeleted: false },
        select: { id: true },
      });
      if (!asset) throw new NotFoundException('Không tìm thấy thiết bị kiểm định/hiệu chuẩn.');
      return;
    }

    if (entityType === 'CalibrationRecord') {
      const record = await this.prisma.calibrationRecord.findUnique({
        where: { id: entityId },
        select: { id: true },
      });
      if (!record) throw new NotFoundException('Không tìm thấy bản ghi kiểm định/hiệu chuẩn.');
      return;
    }

    if (entityType === 'EquipmentProcurementCase') {
      const procCase = await this.prisma.equipmentProcurementCase.findFirst({
        where: { id: entityId, isDeleted: false },
        select: { id: true },
      });
      if (!procCase) throw new NotFoundException('Không tìm thấy hồ sơ mua sắm thiết bị.');
      return;
    }
  }

  private async getScopedAttachment(id: string, actor: UserWithPermissions, mode: 'read' | 'write') {
    const attachment = await this.prisma.attachment.findFirst({ where: { id, isDeleted: false } });
    if (!attachment) throw new NotFoundException(`Không tìm thấy tệp đính kèm với ID: ${id}`);

    if (attachment.maintenanceOrderId) {
      this.assertPermission(attachment.entityType, actor, mode);
      await this.assertMaintenanceOrderScope(attachment.maintenanceOrderId, actor);
    } else if (attachment.workOrderId) {
      this.assertPermission(attachment.entityType, actor, mode);
      await this.assertWorkOrderScope(attachment.workOrderId, actor);
    } else {
      await this.assertEntityAccess(attachment.entityType, attachment.entityId, actor, mode);
    }
    return attachment;
  }

  private validateMagicNumber(buffer: Buffer, mimetype: string): boolean {
    if (!buffer || buffer.length < 4) return false;

    // PNG
    if (mimetype === 'image/png') {
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47;
    }
    // JPEG
    if (mimetype === 'image/jpeg') {
      return buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF;
    }
    // GIF
    if (mimetype === 'image/gif') {
      return buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46;
    }
    // WEBP
    if (mimetype === 'image/webp') {
      if (buffer.length < 12) return false;
      return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
    }
    // PDF
    if (mimetype === 'application/pdf') {
      return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
    }
    // DOCX, XLSX (ZIP Container)
    if (
      mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) {
      return buffer[0] === 0x50 && buffer[1] === 0x4B && buffer[2] === 0x03 && buffer[3] === 0x04;
    }
    // DOC, XLS (OLE or ZIP Container)
    if (mimetype === 'application/msword' || mimetype === 'application/vnd.ms-excel') {
      const isOle = buffer[0] === 0xD0 && buffer[1] === 0xCF && buffer[2] === 0x11 && buffer[3] === 0xE0;
      const isZip = buffer[0] === 0x50 && buffer[1] === 0x4B && buffer[2] === 0x03 && buffer[3] === 0x04;
      return isOle || isZip;
    }

    return false;
  }

  private async validateParentEntity(entityType: string, entityId: string) {
    let exists = false;
    switch (entityType) {
      case 'Equipment':
        const eq = await this.prisma.equipment.findUnique({ where: { id: entityId } });
        exists = !!eq;
        break;
      case 'MaintenanceRequest':
        const req = await this.prisma.maintenanceRequest.findUnique({ where: { id: entityId } });
        exists = !!req;
        break;
      case 'WorkOrder':
        const wo = await this.prisma.workOrder.findUnique({ where: { id: entityId } });
        exists = !!wo;
        break;
      case 'ChecklistExecutionItem':
        const item = await this.prisma.checklistExecutionItem.findUnique({ where: { id: entityId } });
        exists = !!item;
        break;
      case 'WorkOrderExecutionLog':
        const log = await this.prisma.workOrderExecutionLog.findUnique({ where: { id: entityId } });
        exists = !!log;
        break;
      case 'MaintenanceOrder':
        const mo = await this.prisma.maintenanceOrder.findUnique({ where: { id: entityId } });
        exists = !!mo;
        break;
      case 'MaintenanceExecutionLog':
        const mlog = await this.prisma.maintenanceExecutionLog.findUnique({ where: { id: entityId } });
        exists = !!mlog;
        break;
      case 'FabricationOrder':
        const fo = await this.prisma.fabricationOrder.findUnique({ where: { id: entityId } });
        exists = !!fo;
        break;
      default:
        throw new BadRequestException(`Phân loại thực thể không hợp lệ: ${entityType}`);
    }

    if (!exists) {
      throw new BadRequestException(`Không tìm thấy thực thể liên kết với loại ${entityType} và ID ${entityId}`);
    }
  }

  async uploadFile(
    file: any,
    entityType: string,
    entityId: string,
    uploadedById?: string,
    description?: string,
    workOrderId?: string,
    executionLogId?: string,
    photoCategory?: string,
    actor?: UserWithPermissions | null,
  ) {
    if (!file) {
      throw new BadRequestException('Vui lòng cung cấp tệp tải lên');
    }

    // Validation: Caller scope first (avoid entity-existence oracle), then parent entity existence
    await this.assertEntityAccess(entityType, entityId, actor, 'write');
    await this.validateParentEntity(entityType, entityId);
    if (workOrderId) await this.assertWorkOrderScope(workOrderId, actor as UserWithPermissions);
    if (executionLogId) await this.assertEntityAccess('WorkOrderExecutionLog', executionLogId, actor, 'write');

    if (entityType === 'ChecklistExecutionItem') {
      const item = await this.prisma.checklistExecutionItem.findUnique({
        where: { id: entityId },
        include: { execution: true },
      });
      if (item && item.execution.status !== 'DRAFT') {
        throw new BadRequestException('Không thể thêm tệp đính kèm khi Checklist đã hoàn thành hoặc hủy.');
      }
    }

    // Validation: File Size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      throw new BadRequestException('Kích thước tệp vượt quá giới hạn cho phép (Tối đa 10MB)');
    }

    // Validation: MIME Type header check
    if (!this.allowedMimes.includes(file.mimetype)) {
      throw new BadRequestException(`Định dạng tệp không được hỗ trợ: ${file.mimetype}`);
    }

    // Magic number validation on binary content
    if (!this.validateMagicNumber(file.buffer, file.mimetype)) {
      throw new BadRequestException(`Nội dung nhị phân của tệp không khớp với MIME type được khai báo: ${file.mimetype}`);
    }

    // Check Path Traversal
    if (file.originalname.includes('..') || file.originalname.includes('/') || file.originalname.includes('\\')) {
      throw new BadRequestException('Tên tệp không hợp lệ (nghi vấn path traversal)');
    }
    const originalName = path.basename(file.originalname);

    // Generate safe UUID name with extension mapped strictly from verified MIME type
    const mimeToExt: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/jpg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'application/pdf': '.pdf',
      'application/msword': '.doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
      'application/vnd.ms-excel': '.xls',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    };
    const fileUuid = crypto.randomUUID();
    const ext = mimeToExt[file.mimetype] || '.bin';
    const fileName = `${fileUuid}${ext}`;
    const storagePath = path.join(this.uploadDir, fileName);

    // Write file physically
    fs.writeFileSync(storagePath, file.buffer);

    // Calculate SHA-256 Checksum on binary content
    const checksum = crypto.createHash('sha256').update(file.buffer).digest('hex');

    // Save Attachment record
    return this.prisma.attachment.create({
      data: {
        entityType,
        entityId,
        fileName,
        originalName,
        fileType: file.mimetype,
        fileSize: file.size,
        storagePath: `uploads/${fileName}`,
        uploadedById: actor?.id || uploadedById || null,
        description: description || null,
        checksum,
        workOrderId: workOrderId || (entityType === 'WorkOrder' ? entityId : null),
        executionLogId: executionLogId || (entityType === 'WorkOrderExecutionLog' ? entityId : null),
        maintenanceOrderId: entityType === 'MaintenanceOrder' ? entityId : null,
        maintenanceExecutionLogId: entityType === 'MaintenanceExecutionLog' ? entityId : null,
        photoCategory: photoCategory || null,
      },
    });
  }

  async getFileDetails(id: string, actor: UserWithPermissions) {
    return this.getScopedAttachment(id, actor, 'read');
  }

  private resolveSafeUploadPath(storagePath: string): string {
    const uploadRoot = path.resolve(this.uploadDir);
    const resolved = path.resolve(process.cwd(), storagePath);
    if (!resolved.startsWith(uploadRoot + path.sep)) {
      throw new BadRequestException('Đường dẫn tệp lưu trữ không hợp lệ');
    }
    return resolved;
  }

  async downloadFile(id: string, actor: UserWithPermissions) {
    const attachment = await this.getScopedAttachment(id, actor, 'read');
    const fullPath = this.resolveSafeUploadPath(attachment.storagePath);
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundException('Tệp vật lý không tồn tại trên hệ thống lưu trữ');
    }

    return {
      fullPath,
      originalName: attachment.originalName,
      fileType: attachment.fileType,
    };
  }

  async getAttachmentsForEntity(entityType: string, entityId: string, actor: UserWithPermissions) {
    await this.assertEntityAccess(entityType, entityId, actor, 'read');
    return this.prisma.attachment.findMany({
      where: { entityType, entityId, isDeleted: false },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteFile(id: string, expectedVersion: number, actor: UserWithPermissions) {
    await this.getScopedAttachment(id, actor, 'write');
    return this.prisma.$transaction(async (tx) => {
      const attachment = await tx.attachment.findUnique({
        where: { id },
      });
      if (!attachment) {
        throw new NotFoundException(`Không tìm thấy tệp đính kèm với ID: ${id}`);
      }

      if (attachment.version !== expectedVersion) {
        throw new ConflictException('Xung đột đồng thời: Tệp đính kèm đã bị thay đổi bởi phiên làm việc khác.');
      }

      if (attachment.entityType === 'ChecklistExecutionItem') {
        const item = await tx.checklistExecutionItem.findUnique({
          where: { id: attachment.entityId },
          include: { execution: true },
        });
        if (item && item.execution.status !== 'DRAFT') {
          throw new BadRequestException('Không thể xóa tệp đính kèm khi Checklist đã hoàn thành hoặc hủy.');
        }
      }

      const policy = RETENTION_POLICIES[attachment.entityType] || 'SOFT_DELETE';

      if (policy === 'HARD_DELETE') {
        const fullPath = this.resolveSafeUploadPath(attachment.storagePath);
        if (fs.existsSync(fullPath)) {
          try {
            fs.unlinkSync(fullPath);
          } catch (e) {
            console.error(`Lỗi xóa file vật lý: ${fullPath}`, e);
          }
        }
        return tx.attachment.delete({
          where: { id, version: expectedVersion },
        });
      } else {
        return tx.attachment.update({
          where: { id, version: expectedVersion },
          data: {
            isDeleted: true,
            deletedAt: new Date(),
            version: { increment: 1 },
          },
        });
      }
    });
  }
}
