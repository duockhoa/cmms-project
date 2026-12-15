import {
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CalibrationAssetStatus,
  CalibrationMeasurementGroup,
  CalibrationResultStatus,
  CalibrationType,
} from '@prisma/client';

export class CreateCalibrationAssetDto {
  @ApiPropertyOptional({
    description: 'Mã thiết bị nội bộ (tem dán xưởng). Để trống nếu chưa có mã',
    example: 'TBSX010.03',
  })
  @IsOptional()
  @IsString()
  internalCode?: string | null;

  @ApiProperty({
    description: 'Tên thiết bị đo lường cần kiểm định / hiệu chuẩn',
    example: 'Đồng hồ chênh áp phòng nén viên',
  })
  @IsString()
  @IsNotEmpty({ message: 'Tên thiết bị là bắt buộc' })
  name: string;

  @ApiPropertyOptional({
    enum: CalibrationType,
    default: CalibrationType.CALIBRATION,
    description: 'Phân loại: CALIBRATION (Hiệu chuẩn) hoặc VERIFICATION (Kiểm định)',
  })
  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @ApiPropertyOptional({
    enum: CalibrationMeasurementGroup,
    description: 'Nhóm đại lượng đo (tự động suy luận từ chỉ tiêu nếu bỏ trống)',
  })
  @IsOptional()
  @IsEnum(CalibrationMeasurementGroup)
  measurementGroup?: CalibrationMeasurementGroup;

  @ApiProperty({
    description: 'Bộ phận quản lý thiết bị',
    example: 'Xưởng TPBVSK',
  })
  @IsString()
  @IsNotEmpty({ message: 'Bộ phận quản lý là bắt buộc' })
  department: string;

  @ApiPropertyOptional({
    description: 'Vị trí lắp đặt / sử dụng (Location)',
    example: 'Phòng nén viên - Tầng 2',
  })
  @IsOptional()
  @IsString()
  location?: string | null;

  @ApiProperty({
    description: 'Bộ phận / Chỉ tiêu hiệu chuẩn chi tiết',
    example: 'Đồng hồ áp suất',
  })
  @IsString()
  @IsNotEmpty({ message: 'Chỉ tiêu kiểm định / hiệu chuẩn là bắt buộc' })
  indicator: string;

  @ApiPropertyOptional({
    description: 'Chu kỳ kiểm định / hiệu chuẩn (tháng)',
    example: 12,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  cycleMonths?: number | null;

  @ApiPropertyOptional({
    description: 'Ngày kiểm định / hiệu chuẩn gần nhất (ISO YYYY-MM-DD)',
    example: '2025-12-15',
  })
  @IsOptional()
  @IsDateString()
  lastCalibrationDate?: string | null;

  @ApiPropertyOptional({
    description: 'Ngày đến hạn kiểm định / hiệu chuẩn tiếp theo (ISO YYYY-MM-DD)',
    example: '2026-12-15',
  })
  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @ApiPropertyOptional({
    description: 'Đơn vị đối tác thực hiện mặc định',
    example: 'Quatest 1',
  })
  @IsOptional()
  @IsString()
  defaultPartner?: string | null;

  @ApiPropertyOptional({
    enum: CalibrationAssetStatus,
    default: CalibrationAssetStatus.ACTIVE,
    description: 'Trạng thái theo dõi thiết bị',
  })
  @IsOptional()
  @IsEnum(CalibrationAssetStatus)
  status?: CalibrationAssetStatus;

  @ApiPropertyOptional({
    description: 'Ghi chú bổ sung',
    example: 'Bổ sung mã nội bộ',
  })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({
    description: 'ID thiết bị chính trong bảng Equipment (liên kết tùy chọn)',
  })
  @IsOptional()
  @IsString()
  linkedEquipmentId?: string | null;
}

export class UpdateCalibrationAssetDto {
  @ApiPropertyOptional({ description: 'Mã thiết bị nội bộ (tem dán xưởng)', nullable: true })
  @IsOptional()
  @IsString()
  internalCode?: string | null;

  @ApiPropertyOptional({ description: 'Tên thiết bị đo lường' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ enum: CalibrationType })
  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @ApiPropertyOptional({ enum: CalibrationMeasurementGroup })
  @IsOptional()
  @IsEnum(CalibrationMeasurementGroup)
  measurementGroup?: CalibrationMeasurementGroup;

  @ApiPropertyOptional({ description: 'Bộ phận quản lý' })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional({ description: 'Vị trí lắp đặt (Location)', nullable: true })
  @IsOptional()
  @IsString()
  location?: string | null;

  @ApiPropertyOptional({ description: 'Bộ phận / Chỉ tiêu hiệu chuẩn' })
  @IsOptional()
  @IsString()
  indicator?: string;

  @ApiPropertyOptional({ description: 'Chu kỳ (tháng)', minimum: 1, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  cycleMonths?: number | null;

  @ApiPropertyOptional({ description: 'Ngày kiểm định / hiệu chuẩn gần nhất', nullable: true })
  @IsOptional()
  @IsDateString()
  lastCalibrationDate?: string | null;

  @ApiPropertyOptional({ description: 'Ngày đến hạn tiếp theo', nullable: true })
  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @ApiPropertyOptional({ description: 'Đơn vị đối tác mặc định', nullable: true })
  @IsOptional()
  @IsString()
  defaultPartner?: string | null;

  @ApiPropertyOptional({ enum: CalibrationAssetStatus })
  @IsOptional()
  @IsEnum(CalibrationAssetStatus)
  status?: CalibrationAssetStatus;

  @ApiPropertyOptional({ description: 'Ghi chú', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({ description: 'ID thiết bị chính liên kết (Equipment)', nullable: true })
  @IsOptional()
  @IsString()
  linkedEquipmentId?: string | null;

  @ApiPropertyOptional({ description: 'Phiên bản bản ghi (optimistic lock)' })
  @IsOptional()
  @IsInt()
  expectedVersion?: number;
}

export class CreateCalibrationRecordDto {
  @ApiPropertyOptional({ enum: CalibrationType })
  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @ApiPropertyOptional({ description: 'Mã đợt gửi đối tác', example: 'DOT-2026-Q4' })
  @IsOptional()
  @IsString()
  batchCode?: string;

  @ApiProperty({ description: 'Ngày thực hiện kiểm định / hiệu chuẩn (ISO YYYY-MM-DD)', example: '2026-12-15' })
  @IsDateString({}, { message: 'Ngày kiểm định / hiệu chuẩn không hợp lệ' })
  calibrationDate: string;

  @ApiPropertyOptional({ description: 'Ngày đến hạn tiếp theo (tự tính theo chu kỳ nếu bỏ trống)', example: '2027-12-15', nullable: true })
  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @ApiProperty({ description: 'Tên đơn vị đối tác thực hiện', example: 'Quatest 1' })
  @IsString()
  @IsNotEmpty({ message: 'Tên đơn vị đối tác là bắt buộc' })
  partnerName: string;

  @ApiPropertyOptional({ description: 'Số giấy chứng nhận (GCN) trên phiếu kết quả', example: 'GCN-2026-0145' })
  @IsOptional()
  @IsString()
  certificateNumber?: string;

  @ApiPropertyOptional({ enum: CalibrationResultStatus, default: CalibrationResultStatus.PASS })
  @IsOptional()
  @IsEnum(CalibrationResultStatus)
  result?: CalibrationResultStatus;

  @ApiPropertyOptional({ description: 'Chi phí thực hiện (VNĐ)', example: 500000, minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number;

  @ApiPropertyOptional({ description: 'Ghi chú thêm' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateCalibrationRecordDto {
  @ApiPropertyOptional({ enum: CalibrationType })
  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @ApiPropertyOptional({ description: 'Mã đợt gửi', nullable: true })
  @IsOptional()
  @IsString()
  batchCode?: string | null;

  @ApiPropertyOptional({ description: 'Ngày thực hiện' })
  @IsOptional()
  @IsDateString()
  calibrationDate?: string;

  @ApiPropertyOptional({ description: 'Ngày đến hạn tiếp theo', nullable: true })
  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @ApiPropertyOptional({ description: 'Tên đơn vị đối tác' })
  @IsOptional()
  @IsString()
  partnerName?: string;

  @ApiPropertyOptional({ description: 'Số giấy chứng nhận (GCN)', nullable: true })
  @IsOptional()
  @IsString()
  certificateNumber?: string | null;

  @ApiPropertyOptional({ enum: CalibrationResultStatus })
  @IsOptional()
  @IsEnum(CalibrationResultStatus)
  result?: CalibrationResultStatus;

  @ApiPropertyOptional({ description: 'Chi phí (VNĐ)', minimum: 0, nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number | null;

  @ApiPropertyOptional({ description: 'Ghi chú', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class BatchSendCalibrationDto {
  @ApiProperty({ type: [String], description: 'Danh sách ID thiết bị gửi đi đối tác' })
  @IsArray()
  @IsString({ each: true })
  assetIds: string[];

  @ApiPropertyOptional({ description: 'Tên đơn vị đối tác', example: 'Quatest 1' })
  @IsOptional()
  @IsString()
  partnerName?: string;

  @ApiPropertyOptional({ description: 'Mã đợt gửi (tự sinh nếu bỏ trống)', example: 'DOT-20261215' })
  @IsOptional()
  @IsString()
  batchCode?: string;

  @ApiPropertyOptional({ description: 'Ghi chú đợt gửi' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class BatchRecordCalibrationDto {
  @ApiProperty({ type: [String], description: 'Danh sách ID thiết bị ghi nhận kết quả' })
  @IsArray()
  @IsString({ each: true })
  assetIds: string[];

  @ApiPropertyOptional({ enum: CalibrationType })
  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @ApiPropertyOptional({ description: 'Mã đợt gửi', example: 'DOT-20261215' })
  @IsOptional()
  @IsString()
  batchCode?: string;

  @ApiProperty({ description: 'Ngày kiểm định / hiệu chuẩn (ISO YYYY-MM-DD)', example: '2026-12-15' })
  @IsDateString({}, { message: 'Ngày kiểm định / hiệu chuẩn không hợp lệ' })
  calibrationDate: string;

  @ApiPropertyOptional({ description: 'Ngày đến hạn tiếp theo (tự tính theo chu kỳ từng thiết bị nếu bỏ trống)', nullable: true })
  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @ApiProperty({ description: 'Tên đơn vị đối tác', example: 'Quatest 1' })
  @IsString()
  @IsNotEmpty({ message: 'Tên đơn vị đối tác là bắt buộc' })
  partnerName: string;

  @ApiPropertyOptional({ description: 'Số giấy chứng nhận chung của đợt (nếu có)' })
  @IsOptional()
  @IsString()
  certificateNumber?: string;

  @ApiPropertyOptional({ enum: CalibrationResultStatus, default: CalibrationResultStatus.PASS })
  @IsOptional()
  @IsEnum(CalibrationResultStatus)
  result?: CalibrationResultStatus;

  @ApiPropertyOptional({ description: 'Chi phí (VNĐ)', minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number;

  @ApiPropertyOptional({ description: 'Ghi chú' })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class ImportCalibrationRowDto {
  @ApiPropertyOptional({ description: 'Bộ phận quản lý (tự kế thừa dòng trên nếu bị gộp ô)', example: 'Xưởng TPBVSK' })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiProperty({ description: 'Tên thiết bị', example: 'Cảm biến nhiệt máy ép vỉ' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ description: 'Mã số nội bộ (để trống nếu chưa có mã)', example: 'TBSX010.03' })
  @IsOptional()
  @IsString()
  internalCode?: string;

  @ApiPropertyOptional({ description: 'Bộ phận / Chỉ tiêu hiệu chuẩn', example: 'Đầu dò nhiệt' })
  @IsOptional()
  @IsString()
  indicator?: string;

  @ApiPropertyOptional({ description: 'Ngày hiệu chuẩn trước (dd/mm/yyyy hoặc YYYY-MM-DD)', example: '12/10/2025' })
  @IsOptional()
  @IsString()
  lastCalibrationDate?: string;

  @ApiPropertyOptional({ description: 'Ngày hiệu chuẩn tới (dd/mm/yyyy hoặc YYYY-MM-DD)', example: '12/10/2026' })
  @IsOptional()
  @IsString()
  nextDueDate?: string;

  @ApiPropertyOptional({ description: 'Ghi chú' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Vị trí lắp đặt (Location)', example: 'Phòng ép vỉ' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ enum: CalibrationType })
  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @ApiPropertyOptional({ enum: CalibrationMeasurementGroup })
  @IsOptional()
  @IsEnum(CalibrationMeasurementGroup)
  measurementGroup?: CalibrationMeasurementGroup;

  @ApiPropertyOptional({ description: 'Chu kỳ (tháng)', minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  cycleMonths?: number;

  @ApiPropertyOptional({ description: 'Đối tác mặc định' })
  @IsOptional()
  @IsString()
  defaultPartner?: string;
}

export class ImportCalibrationBulkDto {
  @ApiProperty({ type: [ImportCalibrationRowDto], description: 'Danh sách dòng thiết bị cần import từ Excel/CSV' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImportCalibrationRowDto)
  rows: ImportCalibrationRowDto[];

  @ApiPropertyOptional({
    enum: ['skip', 'update'],
    default: 'skip',
    description: 'Cách xử lý khi trùng mã nội bộ: skip (bỏ qua) hoặc update (cập nhật)',
  })
  @IsOptional()
  @IsIn(['skip', 'update'])
  duplicateMode?: 'skip' | 'update';
}
