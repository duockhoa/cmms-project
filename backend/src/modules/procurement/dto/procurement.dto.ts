import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ProcurementCaseStatus,
  ProcurementCategory,
} from '@prisma/client';

export class UpdateProcurementItemInputDto {
  @ApiProperty({ description: 'ID dòng hạng mục mua sắm' })
  @IsString()
  id: string;

  @ApiPropertyOptional({ description: 'Đơn giá thực tế (VNĐ)', minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  actualUnitPrice?: number | null;

  @ApiPropertyOptional({ description: 'Số Serial thiết bị' })
  @IsOptional()
  @IsString()
  serialNumber?: string | null;

  @ApiPropertyOptional({ description: 'ID vật tư trong kho (nếu map sẵn vào InventoryItem)' })
  @IsOptional()
  @IsString()
  inventoryItemId?: string | null;
}

export class UpdateProcurementCaseDto {
  @ApiPropertyOptional({ enum: ProcurementCaseStatus, description: 'Trạng thái hồ sơ mua sắm' })
  @IsOptional()
  @IsEnum(ProcurementCaseStatus)
  status?: ProcurementCaseStatus;

  @ApiPropertyOptional({ enum: ProcurementCategory, description: 'Loại mua sắm' })
  @IsOptional()
  @IsEnum(ProcurementCategory)
  purchaseCategory?: ProcurementCategory;

  @ApiPropertyOptional({ description: 'Nhà cung cấp trúng thầu / đặt hàng', example: 'Công ty Thiết bị Dược ABC' })
  @IsOptional()
  @IsString()
  vendorName?: string | null;

  @ApiPropertyOptional({ description: 'Số đơn đặt hàng (PO)', example: 'PO-2026-0088' })
  @IsOptional()
  @IsString()
  poNumber?: string | null;

  @ApiPropertyOptional({ description: 'Tổng giá trị thực tế (VNĐ)', minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  actualTotal?: number | null;

  @ApiPropertyOptional({ description: 'Ngày dự kiến giao hàng (ISO YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  expectedDeliveryDate?: string | null;

  @ApiPropertyOptional({ description: 'Ngày giao hàng thực tế (ISO YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  actualDeliveryDate?: string | null;

  @ApiPropertyOptional({ description: 'Ghi chú đặt hàng / giao nhận' })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({ type: [UpdateProcurementItemInputDto], description: 'Cập nhật chi tiết từng dòng hàng' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateProcurementItemInputDto)
  items?: UpdateProcurementItemInputDto[];
}

export class HandoverItemOverrideDto {
  @ApiProperty({ description: 'ID dòng hạng mục mua sắm' })
  @IsString()
  itemId: string;

  @ApiPropertyOptional({ description: 'Số Serial của thiết bị mới' })
  @IsOptional()
  @IsString()
  serialNumber?: string | null;

  @ApiPropertyOptional({ description: 'Đơn giá thực tế (VNĐ)', minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  actualUnitPrice?: number | null;

  @ApiPropertyOptional({ description: 'ID vật tư có sẵn trong kho (cho SPARE_PART)' })
  @IsOptional()
  @IsString()
  inventoryItemId?: string | null;

  @ApiPropertyOptional({ description: 'Loại thiết bị (cho NEW_EQUIPMENT)' })
  @IsOptional()
  @IsString()
  category?: string | null;
}

export class HandoverProcurementCaseDto {
  @ApiPropertyOptional({ description: 'Ngày nghiệm thu & bàn giao (ISO YYYY-MM-DD)', example: '2026-12-28' })
  @IsOptional()
  @IsDateString()
  handoverDate?: string;

  @ApiPropertyOptional({ description: 'ID vị trí lắp đặt (Location)' })
  @IsOptional()
  @IsString()
  locationId?: string | null;

  @ApiPropertyOptional({ description: 'Tên vị trí lắp đặt / kho nhập', example: 'Xưởng TPBVSK - Phòng dập viên' })
  @IsOptional()
  @IsString()
  locationName?: string | null;

  @ApiPropertyOptional({ description: 'Người nhận bàn giao (đại diện xưởng / bộ phận sử dụng)' })
  @IsOptional()
  @IsString()
  receivedByName?: string | null;

  @ApiPropertyOptional({ description: 'Kỹ thuật phụ trách nghiệm thu' })
  @IsOptional()
  @IsString()
  technicalLeadName?: string | null;

  @ApiPropertyOptional({ description: 'Thời hạn bảo hành (tháng)', example: 12, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  warrantyMonths?: number | null;

  @ApiPropertyOptional({ description: 'Nhóm/Loại thiết bị mặc định khi sinh Equipment mới', example: 'Thiết bị sản xuất' })
  @IsOptional()
  @IsString()
  equipmentCategory?: string | null;

  @ApiPropertyOptional({ description: 'Ghi chú nghiệm thu bàn giao' })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({ type: [String], description: 'Danh sách URL tệp biên bản bàn giao đính kèm' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  attachmentUrls?: string[];

  @ApiPropertyOptional({ type: [HandoverItemOverrideDto], description: 'Thông tin bổ sung theo từng dòng hàng khi bàn giao' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HandoverItemOverrideDto)
  items?: HandoverItemOverrideDto[];
}

export class CreateFinancialRequestDto {
  @ApiPropertyOptional({ description: 'Số tiền đề nghị tạm ứng / thanh toán (VNĐ)', minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  amount?: number;

  @ApiPropertyOptional({ description: 'Tên nhà cung cấp thụ hưởng' })
  @IsOptional()
  @IsString()
  vendorName?: string;

  @ApiPropertyOptional({ description: 'Nội dung diễn giải phiếu tạm ứng / thanh toán' })
  @IsOptional()
  @IsString()
  summary?: string;
}
