import { IsNotEmpty, IsString, IsOptional, IsInt, IsPositive, IsArray } from 'class-validator';

export class CreateMaintenanceOrderDto {
  @IsString()
  @IsNotEmpty({ message: 'Tiêu đề không được để trống' })
  title: string;

  @IsString()
  @IsNotEmpty({ message: 'Thiết bị không được để trống' })
  equipmentId: string;

  @IsString()
  @IsOptional()
  functionalUnitId?: string;

  @IsString()
  @IsOptional()
  scheduleId?: string;

  @IsString()
  @IsOptional()
  maintenanceType?: string; // PREVENTIVE, INSPECTION, CALIBRATION, ADHOC

  @IsString()
  @IsNotEmpty({ message: 'Mô tả công việc bảo trì không được để trống' })
  description: string;

  @IsString()
  @IsOptional()
  priority?: string;

  @IsString()
  @IsOptional()
  technicianName?: string;

  @IsString()
  @IsOptional()
  assignedTechnicianId?: string;

  @IsArray()
  @IsOptional()
  assignedTechnicianIds?: string[];

  @IsArray()
  @IsOptional()
  supporterIds?: string[];

  @IsString()
  @IsOptional()
  plannedStartDate?: string;

  @IsString()
  @IsOptional()
  plannedEndDate?: string;

  @IsString()
  @IsOptional()
  scheduledDueDate?: string;

  @IsString()
  @IsOptional()
  checklistTemplateId?: string;
}

export class UpdateMaintenanceOrderDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  priority?: string;

  @IsString()
  @IsOptional()
  maintenanceType?: string;

  @IsString()
  @IsOptional()
  functionalUnitId?: string;

  @IsString()
  @IsOptional()
  plannedStartDate?: string;

  @IsString()
  @IsOptional()
  plannedEndDate?: string;

  @IsString()
  @IsOptional()
  summary?: string;

  @IsString()
  @IsOptional()
  recommendations?: string;
}

export class AssignMaintenanceOrderDto {
  @IsString()
  @IsOptional()
  technicianName?: string;

  @IsString()
  @IsOptional()
  assignedTechnicianId?: string;

  @IsArray()
  @IsOptional()
  assignedTechnicianIds?: string[];

  @IsArray()
  @IsOptional()
  supporterIds?: string[];

  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;
}

export class StartMaintenanceOrderDto {
  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;
}

export class PauseMaintenanceOrderDto {
  @IsString()
  @IsNotEmpty({ message: 'Lý do tạm dừng không được để trống' })
  reason: string;

  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;
}

export class ResumeMaintenanceOrderDto {
  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;
}

export class CompleteMaintenanceOrderDto {
  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;

  @IsString()
  @IsOptional()
  summary?: string;

  @IsString()
  @IsOptional()
  workDone?: string;

  @IsString()
  @IsOptional()
  equipmentStatusAfter?: string;

  @IsString()
  @IsOptional()
  testResult?: string;

  @IsString()
  @IsOptional()
  conclusion?: string;

  @IsString()
  @IsOptional()
  recommendation?: string;
}

export class CreateMaintenanceExecutionLogDto {
  @IsString()
  @IsNotEmpty({ message: 'Nội dung không được để trống' })
  content: string;

  @IsString()
  @IsOptional()
  result?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsString()
  @IsOptional()
  actionType?: string;

  @IsString()
  @IsOptional()
  pauseReason?: string;

  @IsString()
  @IsOptional()
  workDone?: string;

  @IsString()
  @IsOptional()
  equipmentStatusAfter?: string;

  @IsString()
  @IsOptional()
  testResult?: string;

  @IsString()
  @IsOptional()
  conclusion?: string;

  @IsString()
  @IsOptional()
  recommendations?: string;

  @IsString()
  @IsOptional()
  adjustedLogId?: string;

  @IsString()
  @IsOptional()
  adjustmentReason?: string;
}

export class SubmitMaintenanceHandoverDto {
  @IsString()
  @IsNotEmpty({ message: 'Nội dung công việc bảo trì đã làm không được để trống' })
  workDone: string;

  @IsString()
  @IsOptional()
  equipmentStatusAfter?: string;

  @IsString()
  @IsOptional()
  testResult?: string;

  @IsString()
  @IsOptional()
  conclusion?: string;

  @IsString()
  @IsOptional()
  recommendations?: string;

  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;
}

export class AcceptMaintenanceHandoverDto {
  @IsString()
  @IsOptional()
  comment?: string;

  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;
}

export class RejectMaintenanceHandoverDto {
  @IsString()
  @IsNotEmpty({ message: 'Lý do từ chối bàn giao không được để trống' })
  reason: string;

  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;
}

export class QaVerifyMaintenanceOrderDto {
  @IsString()
  @IsOptional()
  comment?: string;

  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;
}

export class QaRejectMaintenanceOrderDto {
  @IsString()
  @IsNotEmpty({ message: 'Lý do QA yêu cầu khắc phục không được để trống' })
  reason: string;

  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;
}

export class VerifyMaintenanceOrderDto {
  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;

  @IsString()
  @IsOptional()
  comment?: string;
}

export class CloseMaintenanceOrderDto {
  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;

  @IsString()
  @IsOptional()
  comment?: string;
}

export class CancelMaintenanceOrderDto {
  @IsInt()
  @IsNotEmpty()
  expectedVersion: number;

  @IsString()
  @IsNotEmpty({ message: 'Lý do hủy không được để trống' })
  reason: string;
}

export class AddMaintenanceOrderItemDto {
  @IsString()
  @IsNotEmpty()
  inventoryItemId: string;

  @IsInt()
  @IsPositive()
  quantity: number;
}

export class StartMaintenanceSessionDto {
  @IsString()
  @IsOptional()
  taskContent?: string;
}

export class StopMaintenanceSessionDto {
  @IsString()
  @IsOptional()
  taskContent?: string;

  @IsString()
  @IsOptional()
  resultNotes?: string;

  @IsArray()
  @IsOptional()
  photos?: string[];

  @IsArray()
  @IsOptional()
  materialsUsed?: Array<{ name: string; quantity?: number; unit?: string; notes?: string }>;
}
