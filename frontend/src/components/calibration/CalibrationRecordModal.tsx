import React, { useState, useEffect } from 'react';
import { Loader2, Upload, FileText, X, CheckCircle2 } from 'lucide-react';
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
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/common/Toast';
import { api } from '@/services/api';
import {
  CalibrationAssetItem,
  CalibrationType,
  CalibrationResultStatus,
  CALIBRATION_TYPE_LABELS,
  RESULT_STATUS_LABELS,
  addMonthsToDateInput,
} from './calibration.constants';

interface CalibrationRecordModalProps {
  open: boolean;
  onClose: () => void;
  /** Single asset mode */
  asset?: CalibrationAssetItem | null;
  /** Batch mode (multiple assets) */
  batchAssets?: CalibrationAssetItem[];
  onSuccess: () => void;
}

export const CalibrationRecordModal: React.FC<CalibrationRecordModalProps> = ({
  open,
  onClose,
  asset,
  batchAssets,
  onSuccess,
}) => {
  const toast = useToast();
  const isBatch = Boolean(batchAssets && batchAssets.length > 0);
  const todayStr = new Date().toISOString().slice(0, 10);

  const [calibrationDate, setCalibrationDate] = useState(todayStr);
  const [nextDueDate, setNextDueDate] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [certificateNumber, setCertificateNumber] = useState('');
  const [batchCode, setBatchCode] = useState('');
  const [calibrationType, setCalibrationType] = useState<CalibrationType>('CALIBRATION');
  const [result, setResult] = useState<CalibrationResultStatus>('PASS');
  const [cost, setCost] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const today = new Date().toISOString().slice(0, 10);
    setCalibrationDate(today);
    setCertificateNumber('');
    setBatchCode('');
    setResult('PASS');
    setCost('');
    setNotes('');
    setFiles([]);

    if (isBatch && batchAssets) {
      setCalibrationType('CALIBRATION');
      setPartnerName(batchAssets[0]?.defaultPartner || '');
      setNextDueDate(addMonthsToDateInput(today, 12));
    } else if (asset) {
      setCalibrationType(asset.calibrationType || 'CALIBRATION');
      setPartnerName(asset.defaultPartner || '');
      const cycle = asset.cycleMonths && asset.cycleMonths > 0 ? asset.cycleMonths : 12;
      setNextDueDate(addMonthsToDateInput(today, cycle));
    }
  }, [open, asset, batchAssets, isBatch]);

  const handleDateChange = (val: string) => {
    setCalibrationDate(val);
    const cycle = !isBatch && asset?.cycleMonths && asset.cycleMonths > 0 ? asset.cycleMonths : 12;
    if (val) {
      setNextDueDate(addMonthsToDateInput(val, cycle));
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    const valid: File[] = [];
    for (const f of picked) {
      if (f.size > 10 * 1024 * 1024) {
        toast.warning('Tệp quá lớn', `"${f.name}" vượt quá giới hạn 10MB.`);
        continue;
      }
      valid.push(f);
    }
    setFiles((prev) => [...prev, ...valid]);
    e.target.value = '';
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const uploadFilesForRecord = async (recordId: string) => {
    for (const file of files) {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', 'CalibrationRecord');
      formData.append('entityId', recordId);
      formData.append('description', `Phiếu kết quả kiểm định/hiệu chuẩn (${partnerName.trim()})`);
      await api.uploadAttachment(formData);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calibrationDate) {
      toast.warning('Thiếu thông tin', 'Vui lòng chọn ngày hiệu chuẩn / kiểm định.');
      return;
    }
    if (!partnerName.trim()) {
      toast.warning('Thiếu thông tin', 'Vui lòng nhập tên đơn vị đối tác thực hiện.');
      return;
    }

    setSaving(true);
    try {
      if (isBatch && batchAssets) {
        const res = await api.batchRecordCalibration({
          assetIds: batchAssets.map((a) => a.id),
          calibrationDate,
          nextDueDate: nextDueDate || undefined,
          partnerName: partnerName.trim(),
          batchCode: batchCode.trim() || undefined,
          certificateNumber: certificateNumber.trim() || undefined,
          calibrationType,
          result,
          cost: cost ? Number(cost) : undefined,
          notes: notes.trim() || undefined,
        });
        const createdIds: string[] = Array.isArray(res?.records)
          ? res.records.map((r: any) => r.id).filter(Boolean)
          : [];
        if (files.length > 0 && createdIds.length > 0) {
          for (const recId of createdIds) {
            await uploadFilesForRecord(recId);
          }
        }
        toast.success(
          'Ghi nhận theo đợt thành công',
          `Đã cập nhật kết quả cho ${res?.recorded ?? batchAssets.length} thiết bị.`,
        );
      } else if (asset) {
        const created = await api.createCalibrationRecord(asset.id, {
          calibrationDate,
          nextDueDate: nextDueDate || undefined,
          partnerName: partnerName.trim(),
          certificateNumber: certificateNumber.trim() || undefined,
          batchCode: batchCode.trim() || undefined,
          calibrationType,
          result,
          cost: cost ? Number(cost) : undefined,
          notes: notes.trim() || undefined,
        });
        if (files.length > 0 && created?.id) {
          await uploadFilesForRecord(created.id);
        }
        toast.success(
          'Đã ghi nhận kết quả',
          `Cập nhật lịch và phiếu kết quả cho thiết bị ${asset.code}.`,
        );
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error('Ghi nhận thất bại', err?.message || 'Không thể lưu kết quả kiểm định.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-6 py-4 border-b border-border shrink-0">
          <DialogTitle>
            {isBatch
              ? `Ghi nhận kết quả theo đợt (${batchAssets?.length || 0} thiết bị)`
              : `Ghi nhận kết quả • ${asset?.code || ''}`}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3.5">
        {!isBatch && asset && (
          <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
            <div className="font-semibold text-foreground">{asset.name}</div>
            <div className="mt-0.5 text-muted-foreground">
              {asset.department} • {asset.indicator}
              {asset.internalCode ? ` • Mã nội bộ: ${asset.internalCode}` : ''}
            </div>
          </div>
        )}

        {isBatch && batchAssets && (
          <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs space-y-1.5">
            <div className="font-medium text-foreground">
              Áp dụng chung ngày, đối tác và file phiếu kết quả cho {batchAssets.length} thiết bị:
            </div>
            <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
              {batchAssets.map((a) => (
                <Badge key={a.id} variant="secondary" className="text-[11px] font-normal">
                  {a.code} {a.internalCode ? `(${a.internalCode})` : ''}
                </Badge>
              ))}
            </div>
          </div>
        )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="rec-date">
                Ngày thực hiện <span className="text-destructive">*</span>
              </Label>
              <Input
                id="rec-date"
                type="date"
                value={calibrationDate}
                onChange={(e) => handleDateChange(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-next-date">Ngày đến hạn tiếp theo</Label>
              <Input
                id="rec-next-date"
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="rec-partner">
                Đơn vị đối tác thực hiện <span className="text-destructive">*</span>
              </Label>
              <Input
                id="rec-partner"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="VD: Quatest 1, Viện Đo lường Việt Nam (VMI)..."
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-cert">Số giấy chứng nhận (GCN)</Label>
              <Input
                id="rec-cert"
                value={certificateNumber}
                onChange={(e) => setCertificateNumber(e.target.value)}
                placeholder="VD: GCN-2026-0145"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-batch">Mã đợt gửi (tùy chọn)</Label>
              <Input
                id="rec-batch"
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                placeholder="VD: DOT-2026-Q4"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rec-type">Loại hình</Label>
              <select
                id="rec-type"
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
              <Label htmlFor="rec-result">Kết luận của đối tác</Label>
              <select
                id="rec-result"
                value={result}
                onChange={(e) => setResult(e.target.value as CalibrationResultStatus)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {Object.entries(RESULT_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="rec-cost">Chi phí (VNĐ, tùy chọn)</Label>
              <Input
                id="rec-cost"
                type="number"
                min={0}
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="VD: 500000"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label>Đính kèm phiếu kết quả trả về (PDF / Ảnh chụp GCN)</Label>
              <div className="rounded-lg border border-dashed border-border bg-muted/20 p-3 space-y-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <input
                    type="file"
                    id="cal-record-files"
                    className="hidden"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    onChange={handleFilePick}
                  />
                  <Button type="button" variant="outline" size="sm" asChild>
                    <label htmlFor="cal-record-files" className="cursor-pointer gap-1.5">
                      <Upload className="h-3.5 w-3.5" /> Chọn file PDF / Ảnh...
                    </label>
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    Hỗ trợ PDF, JPG, PNG, WebP (tối đa 10MB/file)
                  </span>
                </div>

                {files.length > 0 && (
                  <div className="space-y-1 pt-1">
                    {files.map((f, idx) => (
                      <div
                        key={`${f.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span className="truncate font-medium">{f.name}</span>
                          <span className="text-muted-foreground shrink-0">
                            ({(f.size / 1024).toFixed(0)} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="text-muted-foreground hover:text-destructive p-0.5"
                          aria-label="Xóa tệp"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="rec-notes">Ghi chú</Label>
              <Textarea
                id="rec-notes"
                name="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú thêm về đợt kiểm định / hiệu chuẩn..."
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
                  <CheckCircle2 className="mr-1.5 h-4 w-4" />
                  Xác nhận ghi nhận
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
