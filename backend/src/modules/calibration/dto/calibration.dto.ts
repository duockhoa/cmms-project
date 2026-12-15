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
import {
  CalibrationAssetStatus,
  CalibrationMeasurementGroup,
  CalibrationResultStatus,
  CalibrationType,
} from '@prisma/client';

export class CreateCalibrationAssetDto {
  @IsOptional()
  @IsString()
  internalCode?: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên thiết bị là bắt buộc' })
  name: string;

  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @IsOptional()
  @IsEnum(CalibrationMeasurementGroup)
  measurementGroup?: CalibrationMeasurementGroup;

  @IsString()
  @IsNotEmpty({ message: 'Bộ phận quản lý là bắt buộc' })
  department: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsString()
  @IsNotEmpty({ message: 'Chỉ tiêu kiểm định / hiệu chuẩn là bắt buộc' })
  indicator: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  cycleMonths?: number | null;

  @IsOptional()
  @IsDateString()
  lastCalibrationDate?: string | null;

  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @IsOptional()
  @IsString()
  defaultPartner?: string;

  @IsOptional()
  @IsEnum(CalibrationAssetStatus)
  status?: CalibrationAssetStatus;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  linkedEquipmentId?: string | null;
}

export class UpdateCalibrationAssetDto {
  @IsOptional()
  @IsString()
  internalCode?: string | null;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @IsOptional()
  @IsEnum(CalibrationMeasurementGroup)
  measurementGroup?: CalibrationMeasurementGroup;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  location?: string | null;

  @IsOptional()
  @IsString()
  indicator?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  cycleMonths?: number | null;

  @IsOptional()
  @IsDateString()
  lastCalibrationDate?: string | null;

  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @IsOptional()
  @IsString()
  defaultPartner?: string | null;

  @IsOptional()
  @IsEnum(CalibrationAssetStatus)
  status?: CalibrationAssetStatus;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsString()
  linkedEquipmentId?: string | null;
}

export class CreateCalibrationRecordDto {
  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @IsOptional()
  @IsString()
  batchCode?: string;

  @IsDateString({}, { message: 'Ngày kiểm định / hiệu chuẩn không hợp lệ' })
  calibrationDate: string;

  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @IsString()
  @IsNotEmpty({ message: 'Tên đơn vị đối tác là bắt buộc' })
  partnerName: string;

  @IsOptional()
  @IsString()
  certificateNumber?: string;

  @IsOptional()
  @IsEnum(CalibrationResultStatus)
  result?: CalibrationResultStatus;

  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateCalibrationRecordDto {
  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @IsOptional()
  @IsString()
  batchCode?: string | null;

  @IsOptional()
  @IsDateString()
  calibrationDate?: string;

  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @IsOptional()
  @IsString()
  partnerName?: string;

  @IsOptional()
  @IsString()
  certificateNumber?: string | null;

  @IsOptional()
  @IsEnum(CalibrationResultStatus)
  result?: CalibrationResultStatus;

  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class BatchSendCalibrationDto {
  @IsArray()
  @IsString({ each: true })
  assetIds: string[];

  @IsOptional()
  @IsString()
  partnerName?: string;

  @IsOptional()
  @IsString()
  batchCode?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class BatchRecordCalibrationDto {
  @IsArray()
  @IsString({ each: true })
  assetIds: string[];

  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @IsOptional()
  @IsString()
  batchCode?: string;

  @IsDateString({}, { message: 'Ngày kiểm định / hiệu chuẩn không hợp lệ' })
  calibrationDate: string;

  @IsOptional()
  @IsDateString()
  nextDueDate?: string | null;

  @IsString()
  @IsNotEmpty({ message: 'Tên đơn vị đối tác là bắt buộc' })
  partnerName: string;

  @IsOptional()
  @IsString()
  certificateNumber?: string;

  @IsOptional()
  @IsEnum(CalibrationResultStatus)
  result?: CalibrationResultStatus;

  @IsOptional()
  @IsNumber()
  @Min(0)
  cost?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ImportCalibrationRowDto {
  @IsOptional()
  @IsString()
  department?: string;

  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  internalCode?: string;

  @IsOptional()
  @IsString()
  indicator?: string;

  @IsOptional()
  @IsString()
  lastCalibrationDate?: string;

  @IsOptional()
  @IsString()
  nextDueDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsEnum(CalibrationType)
  calibrationType?: CalibrationType;

  @IsOptional()
  @IsEnum(CalibrationMeasurementGroup)
  measurementGroup?: CalibrationMeasurementGroup;

  @IsOptional()
  @IsInt()
  @Min(1)
  cycleMonths?: number;

  @IsOptional()
  @IsString()
  defaultPartner?: string;
}

export class ImportCalibrationBulkDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImportCalibrationRowDto)
  rows: ImportCalibrationRowDto[];

  @IsOptional()
  @IsIn(['skip', 'update'])
  duplicateMode?: 'skip' | 'update';
}
