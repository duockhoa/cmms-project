import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateUtilityScheduleConfigDto {
  @ApiPropertyOptional({ description: 'Bật/tắt tự động đồng bộ & gửi email nhắc lịch bật/tắt' })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({
    description: 'Link Google Sheet lịch bật/tắt thiết bị (hỗ trợ nguyên link /edit?gid=...)',
    example: 'https://docs.google.com/spreadsheets/d/1LPoiHcwaxJB1t1f63sYkL58UEwDxFU1sF9qXV47G_l8/edit?gid=873368356#gid=873368356',
  })
  @IsOptional()
  @IsString()
  sheetUrl?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Danh sách email cấu hình riêng nhận nhắc bật/tắt (chỉ gửi cho danh sách này)',
    example: ['vinhvit1991@gmail.com', 'dutingkai83@gmail.com'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  recipientEmails?: string[];

  @ApiPropertyOptional({
    type: [Number],
    description: 'Các mốc phút nhắc so với giờ BẬT (số âm = trước giờ bật). Mặc định [-10, -5]',
    example: [-10, -5],
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  onOffsets?: number[];

  @ApiPropertyOptional({
    type: [Number],
    description: 'Các mốc phút nhắc so với giờ TẮT (số âm = trước giờ tắt, số dương = sau giờ tắt). Mặc định [-5, 5]',
    example: [-5, 5],
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  offOffsets?: number[];

  @ApiPropertyOptional({
    description: 'Chu kỳ tự động đồng bộ Google Sheet (phút). Mặc định 10 phút',
    example: 10,
    minimum: 2,
    maximum: 120,
  })
  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(120)
  syncIntervalMinutes?: number;

  @ApiPropertyOptional({
    enum: ['CUSTOM_ONLY', 'ATTENDANCE_SHIFT', 'ATTENDANCE_SHIFT_PLUS_CUSTOM'],
    description:
      'Chế độ chọn người nhận: CUSTOM_ONLY (chỉ email cấu hình riêng), ATTENDANCE_SHIFT (tự lấy nhân sự đang trực ca bên Chấm công), ATTENDANCE_SHIFT_PLUS_CUSTOM (ca trực Chấm công + email cố định)',
  })
  @IsOptional()
  @IsIn(['CUSTOM_ONLY', 'ATTENDANCE_SHIFT', 'ATTENDANCE_SHIFT_PLUS_CUSTOM'])
  recipientMode?: 'CUSTOM_ONLY' | 'ATTENDANCE_SHIFT' | 'ATTENDANCE_SHIFT_PLUS_CUSTOM';

  @ApiPropertyOptional({
    description: 'Tên bộ phận tra cứu ca trực bên hệ thống Chấm công (mặc định: Cơ Điện)',
    example: 'Cơ Điện',
  })
  @IsOptional()
  @IsString()
  attendanceDepartment?: string;

  @ApiPropertyOptional({
    description: 'Nếu bên Chấm công chưa chia ca hoặc không có ai trực ca thì tự động gửi dự phòng về danh sách email cố định',
  })
  @IsOptional()
  @IsBoolean()
  fallbackToCustomWhenNoShift?: boolean;

  @ApiPropertyOptional({ description: 'Bật/tắt cơ chế cảnh báo ngược khi vận hành bật/tắt lệch lịch Google Sheet' })
  @IsOptional()
  @IsBoolean()
  enableMismatchAlert?: boolean;

  @ApiPropertyOptional({ description: 'Số phút cho phép bật sớm trước giờ lịch (mặc định 20 phút)', minimum: 0, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  earlyOnGraceMinutes?: number;

  @ApiPropertyOptional({ description: 'Số phút cho phép tắt sớm trước giờ lịch (mặc định 15 phút)', minimum: 0, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  earlyOffGraceMinutes?: number;

  @ApiPropertyOptional({ description: 'Số phút quá giờ bật mà máy vẫn OFF sẽ báo quên bật (mặc định 10 phút)', minimum: 1, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  forgotOnMinutes?: number;

  @ApiPropertyOptional({
    type: [String],
    description: 'Danh sách email quản lý nhận cảnh báo ngược khi bật/tắt sai lịch (nếu trống sẽ dùng danh sách email nhận nhắc)',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  anomalyAlertEmails?: string[];
}

export class UtilityScheduleMappingItemDto {
  @ApiProperty({ description: 'Tên hệ thống trên Google Sheet' })
  @IsString()
  sheetEquipmentName: string;

  @ApiPropertyOptional({ description: 'ID điểm phụ trợ (UtilityPoint) trong CMMS (để trống để bỏ gắn)' })
  @IsOptional()
  @IsString()
  utilityPointId?: string | null;
}

export class SaveUtilityScheduleMappingsDto {
  @ApiProperty({ type: [UtilityScheduleMappingItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UtilityScheduleMappingItemDto)
  mappings: UtilityScheduleMappingItemDto[];
}

export class TestSendUtilityScheduleDto {
  @ApiPropertyOptional({ description: 'Ngày lịch muốn gửi thử (YYYY-MM-DD, mặc định hôm nay)' })
  @IsOptional()
  @IsString()
  date?: string;

  @ApiPropertyOptional({ enum: ['ON', 'OFF'], description: 'Loại nhắc thử: ON (Bật) hoặc OFF (Tắt)' })
  @IsOptional()
  @IsIn(['ON', 'OFF'])
  actionType?: 'ON' | 'OFF';

  @ApiPropertyOptional({ description: 'Khung giờ muốn gửi thử (HH:mm). Nếu trống lấy khung giờ đầu tiên trong ngày' })
  @IsOptional()
  @IsString()
  scheduledTime?: string;

  @ApiPropertyOptional({ description: 'Mốc lệch phút muốn giả lập (VD: -10, -5, 5)' })
  @IsOptional()
  @IsInt()
  offsetMinutes?: number;

  @ApiPropertyOptional({ description: 'Email nhận thử (nếu để trống gửi tới danh sách email đã cấu hình)' })
  @IsOptional()
  @IsString()
  overrideEmail?: string;
}
