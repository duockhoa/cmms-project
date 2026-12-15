export type CalibrationType = 'CALIBRATION' | 'VERIFICATION';

export type CalibrationMeasurementGroup =
  | 'PRESSURE'
  | 'TEMP_HUMIDITY'
  | 'MASS'
  | 'PHYSICOCHEMICAL'
  | 'ENVIRONMENT'
  | 'OTHER';

export type CalibrationAssetStatus = 'ACTIVE' | 'SENT_TO_PARTNER' | 'INACTIVE' | 'BROKEN';

export type CalibrationResultStatus = 'PASS' | 'CONDITIONAL' | 'FAIL';

export type CalibrationDueStatus = 'OVERDUE' | 'DUE_SOON' | 'VALID' | 'UNSCHEDULED';

export interface CalibrationAttachment {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

export interface CalibrationRecordItem {
  id: string;
  assetId: string;
  calibrationType: CalibrationType;
  batchCode?: string | null;
  calibrationDate: string;
  nextDueDate?: string | null;
  partnerName: string;
  certificateNumber?: string | null;
  result: CalibrationResultStatus;
  cost?: number | null;
  notes?: string | null;
  recordedById?: string | null;
  recordedBy?: { id: string; fullName: string; username?: string } | null;
  attachments?: CalibrationAttachment[];
  createdAt: string;
}

export interface CalibrationAssetItem {
  id: string;
  code: string;
  internalCode?: string | null;
  name: string;
  calibrationType: CalibrationType;
  measurementGroup: CalibrationMeasurementGroup;
  department: string;
  location?: string | null;
  indicator: string;
  cycleMonths?: number | null;
  lastCalibrationDate?: string | null;
  nextDueDate?: string | null;
  defaultPartner?: string | null;
  status: CalibrationAssetStatus;
  notes?: string | null;
  linkedEquipmentId?: string | null;
  linkedEquipment?: {
    id: string;
    code: string;
    oldCode?: string | null;
    name: string;
    department?: string | null;
  } | null;
  dueStatus: CalibrationDueStatus;
  daysRemaining: number | null;
  recordsCount?: number;
  latestRecord?: CalibrationRecordItem | null;
  records?: CalibrationRecordItem[];
  workflowHistory?: Array<{
    id: string;
    action: string;
    fromStatus?: string | null;
    toStatus?: string | null;
    comment?: string | null;
    createdAt: string;
    actedBy?: { id: string; name: string } | null;
  }>;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CalibrationSummary {
  total: number;
  overdue: number;
  dueSoon30: number;
  dueSoon7: number;
  valid: number;
  unscheduled: number;
  sentToPartner: number;
  missingCode: number;
  departments: string[];
  indicators?: string[];
}

export const CALIBRATION_TYPE_LABELS: Record<CalibrationType, string> = {
  CALIBRATION: 'Hiệu chuẩn',
  VERIFICATION: 'Kiểm định',
};

export const MEASUREMENT_GROUP_LABELS: Record<CalibrationMeasurementGroup, string> = {
  PRESSURE: 'Áp suất',
  TEMP_HUMIDITY: 'Nhiệt độ / Độ ẩm',
  MASS: 'Khối lượng / Cân',
  PHYSICOCHEMICAL: 'Hóa lý / Quang học',
  ENVIRONMENT: 'Môi trường / Vận tốc',
  OTHER: 'Khác',
};

export const MEASUREMENT_GROUP_BADGE_CLASSES: Record<CalibrationMeasurementGroup, string> = {
  PRESSURE: 'bg-sky-50 text-sky-700 border-sky-200',
  TEMP_HUMIDITY: 'bg-orange-50 text-orange-700 border-orange-200',
  MASS: 'bg-violet-50 text-violet-700 border-violet-200',
  PHYSICOCHEMICAL: 'bg-teal-50 text-teal-700 border-teal-200',
  ENVIRONMENT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OTHER: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const ASSET_STATUS_LABELS: Record<CalibrationAssetStatus, string> = {
  ACTIVE: 'Đang sử dụng',
  SENT_TO_PARTNER: 'Đang gửi đối tác',
  INACTIVE: 'Ngừng sử dụng',
  BROKEN: 'Hỏng',
};

export const ASSET_STATUS_BADGE_CLASSES: Record<CalibrationAssetStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SENT_TO_PARTNER: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200',
  BROKEN: 'bg-red-50 text-red-700 border-red-200',
};

export const RESULT_STATUS_LABELS: Record<CalibrationResultStatus, string> = {
  PASS: 'Đạt',
  CONDITIONAL: 'Đạt có điều kiện',
  FAIL: 'Không đạt',
};

export const RESULT_STATUS_BADGE_CLASSES: Record<CalibrationResultStatus, string> = {
  PASS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CONDITIONAL: 'bg-amber-50 text-amber-700 border-amber-200',
  FAIL: 'bg-red-50 text-red-700 border-red-200',
};

export const DUE_STATUS_LABELS: Record<CalibrationDueStatus, string> = {
  OVERDUE: 'Quá hạn',
  DUE_SOON: 'Sắp đến hạn (≤ 30 ngày)',
  VALID: 'Còn hạn',
  UNSCHEDULED: 'Chưa có lịch',
};

export const DUE_STATUS_BADGE_CLASSES: Record<CalibrationDueStatus, string> = {
  OVERDUE: 'bg-red-50 text-red-700 border-red-200',
  DUE_SOON: 'bg-amber-50 text-amber-800 border-amber-300',
  VALID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  UNSCHEDULED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function formatVnDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function addMonthsToDateInput(dateStr: string, months: number): string {
  if (!dateStr || !months) return '';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) return '';
  d.setMonth(d.getMonth() + months);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}
