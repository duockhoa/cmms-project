import React, { useState, useEffect, useMemo } from 'react';
import { Loader2, Save } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SearchableSelect } from '@/components/common/SearchableSelect';
import { useToast } from '@/components/common/Toast';
import { api } from '@/services/api';
import {
  CalibrationAssetItem,
  CalibrationType,
  CalibrationMeasurementGroup,
  CalibrationAssetStatus,
  CALIBRATION_TYPE_LABELS,
  MEASUREMENT_GROUP_LABELS,
  ASSET_STATUS_LABELS,
  toDateInputValue,
  addMonthsToDateInput,
} from './calibration.constants';

interface CalibrationAssetModalProps {
  open: boolean;
  onClose: () => void;
  asset?: CalibrationAssetItem | null;
  departments: string[];
  equipmentOptions: Array<{
    id: string;
    code: string;
    oldCode?: string;
    name: string;
    department?: string;
  }>;
  onSuccess: () => void;
}

const DEFAULT_DEPARTMENTS = [
  'Xưởng TPBVSK',
  'Cơ điện',
  'KHKV',
  'ĐBCL',
  'Kỹ thuật/RD',
  'Hoàn thiện',
  'Kỹ thuật',
];

export const CalibrationAssetModal: React.FC<CalibrationAssetModalProps> = ({
  open,
  onClose,
  asset,
  departments,
  equipmentOptions,
  onSuccess,
}) => {
  const toast = useToast();
  const isEdit = Boolean(asset);

  const [name, setName] = useState('');
  const [internalCode, setInternalCode] = useState('');
  const [calibrationType, setCalibrationType] = useState<CalibrationType>('CALIBRATION');
  const [measurementGroup, setMeasurementGroup] = useState<CalibrationMeasurementGroup>('PRESSURE');
  const [department, setDepartment] = useState('');
  const [location, setLocation] = useState('');
  const [indicator, setIndicator] = useState('');
  const [cycleMonths, setCycleMonths] = useState<string>('12');
  const [lastCalibrationDate, setLastCalibrationDate] = useState('');
  const [nextDueDate, setNextDueDate] = useState('');
  const [defaultPartner, setDefaultPartner] = useState('');
  const [status, setStatus] = useState<CalibrationAssetStatus>('ACTIVE');
  const [linkedEquipmentId, setLinkedEquipmentId] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const mergedDepartments = useMemo(() => {
    const set = new Set<string>([...DEFAULT_DEPARTMENTS, ...departments]);
    if (asset?.department) set.add(asset.department);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [departments, asset?.department]);

  const equipmentSelectOptions = useMemo(
    () =>
      equipmentOptions.map((eq) => ({
        value: eq.id,
        label: `${eq.code}${eq.oldCode ? ` (${eq.oldCode})` : ''} — ${eq.name}`,
        subLabel: eq.department || undefined,
      })),
    [equipmentOptions],
  );

  useEffect(() => {
    if (!open) return;
    if (asset) {
      setName(asset.name || '');
      setInternalCode(asset.internalCode || '');
      setCalibrationType(asset.calibrationType || 'CALIBRATION');
      setMeasurementGroup(asset.measurementGroup || 'OTHER');
      setDepartment(asset.department || '');
      setLocation(asset.location || '');
      setIndicator(asset.indicator || '');
      setCycleMonths(asset.cycleMonths != null ? String(asset.cycleMonths) : '');
      setLastCalibrationDate(toDateInputValue(asset.lastCalibrationDate));
      setNextDueDate(toDateInputValue(asset.nextDueDate));
      setDefaultPartner(asset.defaultPartner || '');
      setStatus(asset.status || 'ACTIVE');
      setLinkedEquipmentId(asset.linkedEquipmentId || '');
      setNotes(asset.notes || '');
    } else {
      setName('');
      setInternalCode('');
      setCalibrationType('CALIBRATION');
      setMeasurementGroup('PRESSURE');
      setDepartment(mergedDepartments[0] || '');
      setLocation('');
      setIndicator('');
      setCycleMonths('12');
      setLastCalibrationDate('');
      setNextDueDate('');
      setDefaultPartner('');
      setStatus('ACTIVE');
      setLinkedEquipmentId('');
      setNotes('');
    }
  }, [open, asset, mergedDepartments]);

  const handleLastDateChange = (val: string) => {
    setLastCalibrationDate(val);
    const months = Number(cycleMonths);
    if (val && months > 0 && !nextDueDate) {
      setNextDueDate(addMonthsToDateInput(val, months));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.warning('Thiếu thông tin', 'Vui lòng nhập tên thiết bị.');
      return;
    }
    if (!department.trim()) {
      toast.warning('Thiếu thông tin', 'Vui lòng nhập bộ phận quản lý.');
      return;
    }
    if (!indicator.trim()) {
      toast.warning('Thiếu thông tin', 'Vui lòng nhập bộ phận / chỉ tiêu hiệu chuẩn.');
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        name: name.trim(),
        internalCode: internalCode.trim() || null,
        calibrationType,
        measurementGroup,
        department: department.trim(),
        location: location.trim() || null,
        indicator: indicator.trim(),
        cycleMonths: cycleMonths ? Number(cycleMonths) : null,
        lastCalibrationDate: lastCalibrationDate || null,
        nextDueDate: nextDueDate || null,
        defaultPartner: defaultPartner.trim() || null,
        status,
        linkedEquipmentId: linkedEquipmentId || null,
        notes: notes.trim() || null,
      };

      if (isEdit && asset) {
        payload.expectedVersion = asset.version;
        await api.updateCalibrationAsset(asset.id, payload);
        toast.success('Đã cập nhật', `Cập nhật thành công thiết bị ${asset.code}.`);
      } else {
        const created = await api.createCalibrationAsset(payload);
        toast.success('Đã thêm mới', `Đã tạo thiết bị kiểm định ${created?.code || ''}.`);
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error('Lưu thất bại', err?.message || 'Không thể lưu thông tin thiết bị.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-6 py-4 border-b border-border shrink-0">
          <DialogTitle>
            {isEdit
              ? `Cập nhật thiết bị • ${asset?.code}`
              : 'Thêm thiết bị kiểm định / hiệu chuẩn'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="cal-name">
                Tên thiết bị <span className="text-destructive">*</span>
              </Label>
              <Input
                id="cal-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Đồng hồ chênh áp phòng nén viên, Cân kỹ thuật 5kg..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-internal-code">Mã thiết bị nội bộ (tem dán)</Label>
              <Input
                id="cal-internal-code"
                value={internalCode}
                onChange={(e) => setInternalCode(e.target.value)}
                placeholder="VD: TBSX010.03 (để trống nếu chưa có mã)"
              />
              <p className="text-[11px] text-muted-foreground">
                Mã hệ thống {isEdit ? asset?.code : 'KD-xxxx'} được cấp tự động.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-dept">
                Bộ phận quản lý <span className="text-destructive">*</span>
              </Label>
              <Input
                id="cal-dept"
                list="cal-dept-list"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="VD: Xưởng TPBVSK, Cơ điện, KHKV..."
                required
              />
              <datalist id="cal-dept-list">
                {mergedDepartments.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-type">Phân loại</Label>
              <select
                id="cal-type"
                value={calibrationType}
                onChange={(e) => setCalibrationType(e.target.value as CalibrationType)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {Object.entries(CALIBRATION_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-group">Nhóm đại lượng đo</Label>
              <select
                id="cal-group"
                value={measurementGroup}
                onChange={(e) =>
                  setMeasurementGroup(e.target.value as CalibrationMeasurementGroup)
                }
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {Object.entries(MEASUREMENT_GROUP_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-indicator">
                Bộ phận / Chỉ tiêu hiệu chuẩn <span className="text-destructive">*</span>
              </Label>
              <Input
                id="cal-indicator"
                value={indicator}
                onChange={(e) => setIndicator(e.target.value)}
                placeholder="VD: Đồng hồ áp suất, Đầu dò nhiệt, Khối lượng..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-location">Vị trí lắp đặt (Location)</Label>
              <Input
                id="cal-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="VD: Phòng nén viên, Tầng 2 - Kho lạnh..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-cycle">Chu kỳ (tháng)</Label>
              <Input
                id="cal-cycle"
                type="number"
                min={1}
                max={120}
                value={cycleMonths}
                onChange={(e) => setCycleMonths(e.target.value)}
                placeholder="12"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-status">Trạng thái theo dõi</Label>
              <select
                id="cal-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as CalibrationAssetStatus)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {Object.entries(ASSET_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-last-date">Ngày kiểm định / hiệu chuẩn gần nhất</Label>
              <Input
                id="cal-last-date"
                type="date"
                value={lastCalibrationDate}
                onChange={(e) => handleLastDateChange(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-next-date">Ngày đến hạn tiếp theo</Label>
              <Input
                id="cal-next-date"
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cal-partner">Đơn vị đối tác mặc định</Label>
              <Input
                id="cal-partner"
                value={defaultPartner}
                onChange={(e) => setDefaultPartner(e.target.value)}
                placeholder="VD: Quatest 1, Viện Đo lường Việt Nam..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Liên kết máy chính trong CMMS (tùy chọn)</Label>
              <SearchableSelect
                options={equipmentSelectOptions}
                value={linkedEquipmentId}
                onChange={(val) => setLinkedEquipmentId(val)}
                placeholder="Tìm mã máy hoặc tên máy chính..."
                clearable
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="cal-notes">Ghi chú</Label>
              <Textarea
                id="cal-notes"
                name="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú thêm (VD: Bổ sung mã, lưu ý khi tháo gửi đối tác...)"
              />
            </div>
          </div>
          </div>

          <DialogFooter className="px-6 py-3.5 border-t border-border shrink-0 sm:justify-end bg-card">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  Đang lưu...
                </>
              ) : (
                <>
                  <Save className="mr-1.5 h-4 w-4" />
                  {isEdit ? 'Lưu thay đổi' : 'Thêm thiết bị'}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
