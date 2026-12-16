export type ProcurementCategory = 'NEW_EQUIPMENT' | 'SPARE_PART' | 'TOOL_CONSUMABLE';

export type ProcurementCaseStatus =
  | 'RECEIVED'
  | 'ORDERING'
  | 'DELIVERED'
  | 'HANDED_OVER'
  | 'PAYMENT_REQUESTED'
  | 'PAID';

export type ProcurementPaymentStatus =
  | 'NONE'
  | 'ADVANCE_REQUESTED'
  | 'ADVANCE_APPROVED'
  | 'PAYMENT_REQUESTED'
  | 'PAID';

export interface ProcurementItem {
  id: string;
  caseId: string;
  lineNo: number;
  itemName: string;
  specification?: string | null;
  unit?: string | null;
  quantity: number;
  estimatedUnitPrice: number;
  actualUnitPrice?: number | null;
  suggestedVendor?: string | null;
  serialNumber?: string | null;
  createdEquipmentId?: string | null;
  createdEquipmentCode?: string | null;
  inventoryItemId?: string | null;
}

export interface ProcurementHandoverRecord {
  id: string;
  caseId: string;
  handoverCode: string;
  handoverDate: string;
  locationId?: string | null;
  locationName?: string | null;
  receivedByName?: string | null;
  technicalLeadName?: string | null;
  warrantyMonths?: number | null;
  inventoryReceiptId?: string | null;
  inventoryReceiptCode?: string | null;
  createdEquipmentCodesJson?: string | null;
  notes?: string | null;
  attachmentUrlsJson?: string | null;
  createdBy?: { id: string; name: string } | null;
}

export interface ProcurementCase {
  id: string;
  code: string;
  sourceRequestId: number;
  prCode: string;
  purchaseCategory: ProcurementCategory;
  title: string;
  departmentName?: string | null;
  requesterCode?: string | null;
  requesterName?: string | null;
  approvedAt?: string | null;
  linkedEquipmentId?: string | null;
  linkedEquipmentCode?: string | null;
  linkedEquipment?: {
    id: string;
    code: string;
    oldCode?: string | null;
    name: string;
    location?: string | null;
  } | null;
  linkedMaintenanceOrderId?: string | null;
  status: ProcurementCaseStatus;
  vendorName?: string | null;
  poNumber?: string | null;
  estimatedTotal: number;
  actualTotal?: number | null;
  expectedDeliveryDate?: string | null;
  actualDeliveryDate?: string | null;
  advanceRequestId?: number | null;
  advanceRequestCode?: string | null;
  advanceAmount?: number | null;
  advanceApprovedAt?: string | null;
  paymentRequestId?: number | null;
  paymentRequestCode?: string | null;
  paymentAmount?: number | null;
  paymentApprovedAt?: string | null;
  paymentStatus: ProcurementPaymentStatus;
  notes?: string | null;
  items: ProcurementItem[];
  handovers?: ProcurementHandoverRecord[];
  attachments?: Array<{
    id: string;
    originalName: string;
    fileType: string;
    fileSize: number;
    createdAt: string;
  }>;
  workflowHistory?: Array<{
    id: string;
    action: string;
    fromStatus?: string | null;
    toStatus?: string | null;
    comment?: string | null;
    createdAt: string;
    actedBy?: { id: string; name: string } | null;
  }>;
  dkRequestWebUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProcurementSummary {
  total: number;
  byStatus: Record<ProcurementCaseStatus, number>;
  totalEstimated: number;
  totalActual: number;
  departments: string[];
  dkRequestWebUrl: string;
}

export const PROCUREMENT_CATEGORY_LABELS: Record<ProcurementCategory, string> = {
  NEW_EQUIPMENT: 'Thiết bị mới',
  SPARE_PART: 'Phụ tùng thay thế',
  TOOL_CONSUMABLE: 'Công cụ / Tiêu hao',
};

export const PROCUREMENT_CATEGORY_BADGE: Record<ProcurementCategory, string> = {
  NEW_EQUIPMENT: 'bg-sky-50 text-sky-700 border-sky-200',
  SPARE_PART: 'bg-amber-50 text-amber-800 border-amber-200',
  TOOL_CONSUMABLE: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const PROCUREMENT_STATUS_LABELS: Record<ProcurementCaseStatus, string> = {
  RECEIVED: 'PR mới nhận',
  ORDERING: 'Đang đặt hàng',
  DELIVERED: 'Đã giao hàng',
  HANDED_OVER: 'Đã bàn giao',
  PAYMENT_REQUESTED: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
};

export const PROCUREMENT_STATUS_BADGE: Record<ProcurementCaseStatus, string> = {
  RECEIVED: 'bg-blue-50 text-blue-700 border-blue-200',
  ORDERING: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  DELIVERED: 'bg-amber-50 text-amber-800 border-amber-200',
  HANDED_OVER: 'bg-teal-50 text-teal-700 border-teal-200',
  PAYMENT_REQUESTED: 'bg-purple-50 text-purple-700 border-purple-200',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const PAYMENT_STATUS_LABELS: Record<ProcurementPaymentStatus, string> = {
  NONE: 'Chưa đề nghị chi',
  ADVANCE_REQUESTED: 'Đang duyệt tạm ứng',
  ADVANCE_APPROVED: 'Đã tạm ứng',
  PAYMENT_REQUESTED: 'Đang duyệt thanh toán',
  PAID: 'Đã thanh toán',
};

export function formatVnd(amount?: number | null): string {
  if (amount == null) return '—';
  return `${Math.round(Number(amount)).toLocaleString('vi-VN')} ₫`;
}

export function formatVnDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function buildDkRequestNewPrUrl(
  baseUrl = 'http://localhost:3002',
  params?: {
    equipmentCode?: string | null;
    maintenanceOrderId?: string | null;
    purchaseCategory?: ProcurementCategory;
  },
): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const sp = new URLSearchParams();
  sp.set('type', 'equipment_purchase');
  if (params?.purchaseCategory) sp.set('purchaseCategory', params.purchaseCategory);
  if (params?.equipmentCode) sp.set('equipmentCode', params.equipmentCode);
  if (params?.maintenanceOrderId) sp.set('maintenanceOrderId', params.maintenanceOrderId);
  return `${cleanBase}/requests/new?${sp.toString()}`;
}
