import { IsNotEmpty, IsString, IsOptional, IsInt, IsNumber, Min, IsArray } from 'class-validator';

export class CreateInventoryItemDto {
  @IsString()
  @IsOptional()
  itemCode?: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên vật tư không được để trống' })
  name: string;

  @IsString()
  @IsNotEmpty({ message: 'Phân loại không được để trống' })
  category: string;

  @IsInt()
  @Min(0, { message: 'Số lượng không được âm' })
  @IsOptional()
  quantity?: number;

  @IsString()
  @IsOptional()
  unit?: string;

  @IsInt()
  @Min(0, { message: 'Định mức tối thiểu không được âm' })
  @IsOptional()
  minQuantity?: number;

  @IsNumber()
  @Min(0, { message: 'Đơn giá không được âm' })
  @IsOptional()
  unitPrice?: number;

  @IsString()
  @IsOptional()
  location?: string;

  @IsString()
  @IsOptional()
  specs?: string;

  @IsArray()
  @IsOptional()
  equipmentIds?: string[];
}

export class AdjustInventoryStockDto {
  @IsNumber()
  @IsNotEmpty({ message: 'Số lượng thay đổi không được để trống' })
  changeQuantity: number;

  @IsInt()
  @IsOptional()
  expectedVersion?: number;
}

export class AdjustInDto {
  @IsNumber()
  @Min(1, { message: 'Số lượng phải lớn hơn 0' })
  quantity: number;

  @IsString()
  @IsNotEmpty({ message: 'Lý do điều chỉnh (reason) là bắt buộc' })
  reason: string;

  @IsOptional()
  @IsString()
  referenceCode?: string;

  @IsNumber()
  expectedVersion: number;

  @IsOptional()
  @IsString()
  clientTransactionId?: string;
}

export class AdjustOutDto {
  @IsNumber()
  @Min(1, { message: 'Số lượng phải lớn hơn 0' })
  quantity: number;

  @IsString()
  @IsNotEmpty({ message: 'Lý do điều chỉnh (reason) là bắt buộc' })
  reason: string;

  @IsOptional()
  @IsString()
  referenceCode?: string;

  @IsNumber()
  expectedVersion: number;

  @IsOptional()
  @IsString()
  clientTransactionId?: string;
}

export class MaterialReturnDto {
  @IsString()
  @IsNotEmpty({ message: 'inventoryItemId là bắt buộc' })
  inventoryItemId: string;

  @IsNumber()
  @Min(1, { message: 'Số lượng trả phải lớn hơn 0' })
  quantity: number;

  @IsString()
  @IsNotEmpty({ message: 'Lý do (reason) là bắt buộc' })
  reason: string;

  @IsString()
  @IsNotEmpty({ message: 'workOrderItemId là bắt buộc' })
  workOrderItemId: string;

  @IsNumber()
  expectedInventoryVersion: number;

  @IsNumber()
  expectedWorkOrderVersion: number;

  @IsOptional()
  @IsString()
  clientTransactionId?: string;
}

export class UpdateInventoryItemDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  quantity?: number;

  @IsString()
  @IsOptional()
  unit?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  minQuantity?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  unitPrice?: number;

  @IsString()
  @IsOptional()
  location?: string;

  @IsString()
  @IsOptional()
  specs?: string;

  @IsArray()
  @IsOptional()
  equipmentIds?: string[];

  @IsInt()
  @IsOptional()
  expectedVersion?: number;
}

export class ReceiptItemDto {
  @IsString()
  @IsNotEmpty({ message: 'inventoryItemId là bắt buộc' })
  inventoryItemId: string;

  @IsInt()
  @Min(1, { message: 'Số lượng nhập phải lớn hơn 0' })
  quantity: number;

  @IsNumber()
  @Min(0, { message: 'Đơn giá không được âm' })
  unitPrice: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CreateInventoryReceiptDto {
  @IsOptional()
  @IsString()
  receiptCode?: string;

  @IsOptional()
  @IsString()
  supplierName?: string;

  @IsOptional()
  @IsString()
  invoiceNumber?: string;

  @IsOptional()
  @IsString()
  receivedDate?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @IsNotEmpty({ message: 'Danh sách mặt hàng nhập không được rỗng' })
  items: ReceiptItemDto[];
}

export class DirectIssueDto {
  @IsString()
  @IsNotEmpty({ message: 'inventoryItemId là bắt buộc' })
  inventoryItemId: string;

  @IsInt()
  @Min(1, { message: 'Số lượng xuất phải lớn hơn 0' })
  quantity: number;

  @IsString()
  @IsNotEmpty({ message: 'Lý do xuất kho là bắt buộc' })
  reason: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  receiverName?: string;

  @IsOptional()
  @IsString()
  referenceCode?: string;
}

export class InventoryReportQueryDto {
  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  endDate?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
