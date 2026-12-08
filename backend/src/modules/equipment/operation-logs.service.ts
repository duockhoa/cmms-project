import { equipmentScope } from '../../common/auth/resource-scope';
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SubmitOperationLogsDto } from './dto/operation-log.dto';
import { VoidOperationLogSessionDto } from './dto/void-operation-log.dto';

@Injectable()
export class OperationLogsService {
  constructor(private prisma: PrismaService) {}

  async getLogsByEquipment(equipmentId: string, limit: number = 100, search?: string) {
    const where: any = { equipmentId };
    const q = search?.trim();
    if (q) {
      where.OR = [
        { notes: { contains: q } },
        { voidReason: { contains: q } },
        { recordedBy: { name: { contains: q } } },
        { parameter: { name: { contains: q } } },
      ];
    }
    return this.prisma.operationLog.findMany({
      where,
      orderBy: { recordedAt: 'desc' },
      take: limit,
      include: {
        parameter: true,
        recordedBy: {
          select: { id: true, name: true, email: true },
        },
        voidedBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  async getAllLogs(limit: number = 100, actor?: any) {
    return this.prisma.operationLog.findMany({
      where: actor ? { equipment: equipmentScope(actor) } : {},
      orderBy: { recordedAt: 'desc' },
      take: limit,
      include: {
        equipment: { select: { id: true, name: true, code: true } },
        parameter: true,
        recordedBy: {
          select: { id: true, name: true, email: true },
        },
        voidedBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  async submitLogs(equipmentId: string, userId: string, dto: SubmitOperationLogsDto) {
    const equipment = await this.prisma.equipment.findUnique({ where: { id: equipmentId } });
    if (!equipment) {
      throw new NotFoundException(`Equipment with ID ${equipmentId} not found`);
    }

    const parameters = await this.prisma.equipmentParameter.findMany({
      where: { equipmentId },
    });

    const paramMap = new Map(parameters.map(p => [p.id, p]));

    const createData = dto.logs.map(log => {
      const param = paramMap.get(log.parameterId);
      if (!param) {
        throw new NotFoundException(`Parameter with ID ${log.parameterId} not found for this equipment`);
      }

      let isOutlier = false;
      if (param.minSpec !== null && log.value < param.minSpec) {
        isOutlier = true;
      }
      if (param.maxSpec !== null && log.value > param.maxSpec) {
        isOutlier = true;
      }

      return {
        equipmentId,
        parameterId: log.parameterId,
        value: log.value,
        notes: log.notes,
        isOutlier,
        recordedById: userId,
      };
    });

    // THUẬT TOÁN TỐI ƯU HÓA: Vectorized Bulk Insert (O(1) Roundtrip)
    // Thay vì gửi K câu lệnh INSERT đơn lẻ trong $transaction, thực hiện 1 câu INSERT hàng loạt duy nhất
    await this.prisma.operationLog.createMany({
      data: createData,
    });

    return {
      success: true,
      count: createData.length,
      message: `Đã lưu thành công ${createData.length} thông số vận hành.`,
    };
  }

  async voidSessionLogs(equipmentId: string, userId: string, dto: VoidOperationLogSessionDto) {
    const equipment = await this.prisma.equipment.findUnique({ where: { id: equipmentId } });
    if (!equipment) {
      throw new NotFoundException(`Equipment with ID ${equipmentId} not found`);
    }

    const whereClause: any = { equipmentId };
    if (dto.logIds && dto.logIds.length > 0) {
      whereClause.id = { in: dto.logIds };
    } else if (dto.recordedAt) {
      const targetDate = new Date(dto.recordedAt);
      const startWindow = new Date(targetDate.getTime() - 5000);
      const endWindow = new Date(targetDate.getTime() + 5000);
      whereClause.recordedAt = {
        gte: startWindow,
        lte: endWindow,
      };
    } else {
      throw new BadRequestException('Vui lòng cung cấp logIds hoặc thời gian recordedAt của phiên ghi cần hủy');
    }

    // Mark as voided - strictly preserving original record in database (no deletion)
    const updated = await this.prisma.operationLog.updateMany({
      where: whereClause,
      data: {
        isVoided: true,
        voidReason: dto.reason,
        voidedAt: new Date(),
        voidedById: userId,
      },
    });

    return {
      success: true,
      count: updated.count,
      message: `Đã đánh dấu hủy ${updated.count} bản ghi dữ liệu sai. Dữ liệu được lưu vết toàn vẹn trong nhật ký kiểm toán.`,
    };
  }
}

