import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { formatVN } from '../../utils/formatters';
import type { useUtilityScanForm } from '../../hooks/useUtilityScanForm';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';

interface UtilityScanFormPanelProps {
  selectedPoint: any | null;
  form: ReturnType<typeof useUtilityScanForm>;
}

export const UtilityScanFormPanel: React.FC<UtilityScanFormPanelProps> = ({
  selectedPoint,
  form,
}) => {
  const {
    submitting, readingValue, setReadingValue, normalValue, setNormalValue,
    peakValue, setPeakValue, offPeakValue, setOffPeakValue, notes, setNotes,
    systemStatus, setSystemStatus, runningHours, setRunningHours, statusReason,
    setStatusReason, previousValue, currentNum, calculatedConsumption,
    isSmallerThanPrevious, isOutlier, handleSubmitReading, handleSubmitSystemStatus,
  } = form;

  if (!selectedPoint) return null;

  const accentBorder =
    selectedPoint.type === 'ELECTRICITY'
      ? 'border-l-amber-500'
      : selectedPoint.type === 'WATER'
        ? 'border-l-sky-500'
        : 'border-l-violet-500';

  const typeBadgeClass =
    selectedPoint.type === 'ELECTRICITY'
      ? 'border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:text-amber-400'
      : selectedPoint.type === 'WATER'
        ? 'border-sky-300 bg-sky-500/10 text-sky-700 dark:border-sky-800 dark:text-sky-400'
        : 'border-violet-300 bg-violet-500/10 text-violet-700 dark:border-violet-800 dark:text-violet-400';

  return (
    <div className="scan-form-container space-y-4">
      {/* Card Tóm tắt Thiết bị được chọn */}
      <Card className={`border-l-4 p-4 ${accentBorder}`}>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <Badge variant="outline" className={`px-2 py-0.5 text-[11px] font-bold uppercase ${typeBadgeClass}`}>
            {selectedPoint.type === 'ELECTRICITY' ? 'Đồng Hồ Điện' : selectedPoint.type === 'WATER' ? 'Đồng Hồ Nước' : 'Hệ Thống Phụ Trợ'}
          </Badge>
          <span className="text-xs font-semibold text-muted-foreground">{selectedPoint.code}</span>
        </div>

        <h3 className="selected-point-title">{selectedPoint.name}</h3>
        <p className="selected-point-loc">
          Vị trí: <strong>{selectedPoint.location}</strong> {selectedPoint.multiplier > 1 ? `• CT: x${selectedPoint.multiplier}` : ''}
        </p>

        <div className="last-reading-box">
          <div>
            <span className="block text-[11px] text-muted-foreground">Chỉ số ghi nhận gần nhất:</span>
            <span className="last-reading-value">
              {formatVN(previousValue)} {selectedPoint.unit}
            </span>
          </div>
          <Clock size={20} className="text-muted-foreground" />
        </div>
      </Card>

      {/* FORM 1: NHẬP SỐ ĐIỆN HOẶC SỐ NƯỚC */}
      {(selectedPoint.type === 'ELECTRICITY' || selectedPoint.type === 'WATER') && (
        <Card className="p-4 sm:p-5">
          <form onSubmit={handleSubmitReading} className="space-y-4">
            <h4 className="form-card-title">GHI NHẬN CHỈ SỐ ĐỒNG HỒ</h4>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Chỉ số mới trên đồng hồ ({selectedPoint.unit}) <span className="text-destructive">*</span>
              </Label>
              <Input
                type="number"
                inputMode="decimal"
                step="any"
                required
                placeholder={`Ví dụ: ${previousValue + 10}`}
                value={readingValue}
                onChange={(e) => setReadingValue(e.target.value)}
                className={`h-12 text-lg font-bold ${
                  isSmallerThanPrevious
                    ? 'border-destructive bg-destructive/10 text-destructive'
                    : isOutlier
                      ? 'border-amber-500'
                      : ''
                }`}
                autoFocus
              />
            </div>

            {isSmallerThanPrevious && (
              <div className="flex items-start gap-2.5 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-xs leading-relaxed text-destructive">
                <AlertTriangle size={20} className="mt-0.5 shrink-0" />
                <div>
                  <div className="mb-0.5 text-sm font-bold">
                    ⛔ CẢNH BÁO CHẶN: Số sau không được nhỏ hơn số trước!
                  </div>
                  <div>
                    Chỉ số vừa nhập (<strong>{currentNum}</strong>) nhỏ hơn chỉ số kỳ trước (<strong>{formatVN(previousValue)} {selectedPoint.unit}</strong>). Chỉ số đồng hồ không được phép giảm. Nút lưu đã bị khóa, vui lòng kiểm tra lại mặt đồng hồ thực tế!
                  </div>
                </div>
              </div>
            )}

            {readingValue && !isNaN(currentNum) && !isSmallerThanPrevious && (
              <div className={`consumption-box ${isOutlier ? 'outlier' : 'normal'}`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Sản lượng tiêu thụ:</span>
                  <span className="consumption-number">
                    +{formatVN(calculatedConsumption)} {selectedPoint.unit}
                  </span>
                </div>
                {isOutlier && (
                  <div className="consumption-warning">
                    <AlertTriangle size={15} />
                    <span>Cảnh báo: Sản lượng tăng đột biến (&gt; 150% so với kỳ trước). Vui lòng kiểm tra lại.</span>
                  </div>
                )}
              </div>
            )}

            {selectedPoint.tariffType === 'THREE_PHASE' && (
              <div className="three-phase-box space-y-2">
                <span className="three-phase-title">Chi tiết 3 biểu giá (Tùy chọn):</span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-[11px]">T1 (Bình thường)</Label>
                    <Input type="number" inputMode="decimal" step="any" placeholder="kWh" value={normalValue} onChange={(e) => setNormalValue(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">T2 (Cao điểm)</Label>
                    <Input type="number" inputMode="decimal" step="any" placeholder="kWh" value={peakValue} onChange={(e) => setPeakValue(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">T3 (Thấp điểm)</Label>
                    <Input type="number" inputMode="decimal" step="any" placeholder="kWh" value={offPeakValue} onChange={(e) => setOffPeakValue(e.target.value)} />
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Ghi chú / Hiện tượng bất thường (nếu có)</Label>
              <Textarea
                rows={2}
                placeholder="Ví dụ: Đồng hồ chạy êm, không rung giật..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              disabled={submitting || !readingValue || isSmallerThanPrevious}
              className="h-11 w-full gap-2 text-sm font-bold"
            >
              {submitting ? <RefreshCw size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
              <span>{isSmallerThanPrevious ? 'Đã khóa (Số sau < Số trước)' : 'Lưu chỉ số'}</span>
            </Button>
          </form>
        </Card>
      )}

      {/* FORM 2: THEO DÕI BẬT / TẮT HỆ THỐNG PHỤ TRỢ */}
      {selectedPoint.type === 'SYSTEM_AUX' && (
        <Card className="p-4 sm:p-5">
          <form onSubmit={handleSubmitSystemStatus} className="space-y-4">
            <h4 className="form-card-title">THEO DÕI BẬT / TẮT &amp; GIỜ CHẠY MÁY</h4>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Trạng thái vận hành hiện tại:</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  {
                    key: 'RUNNING',
                    label: 'BẬT MÁY (RUNNING)',
                    activeClass: 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
                  },
                  {
                    key: 'OFF',
                    label: 'TẮT MÁY (OFF)',
                    activeClass: 'border-slate-500 bg-muted text-foreground',
                  },
                  {
                    key: 'STANDBY',
                    label: 'CHẾ ĐỘ CHỜ (STANDBY)',
                    activeClass: 'border-orange-500 bg-orange-500/15 text-orange-700 dark:text-orange-400',
                  },
                  {
                    key: 'FAULT',
                    label: 'BÁO SỰ CỐ (FAULT)',
                    activeClass: 'border-destructive bg-destructive/15 text-destructive',
                  },
                ].map((s) => (
                  <button
                    type="button"
                    key={s.key}
                    onClick={() => setSystemStatus(s.key)}
                    className={`cursor-pointer rounded-lg border-2 px-3 py-2.5 text-xs font-bold transition-all ${
                      systemStatus === s.key
                        ? s.activeClass
                        : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Số giờ chạy trên đồng hồ (Hour meter):</Label>
              <Input
                type="number"
                inputMode="decimal"
                step="any"
                placeholder="Ví dụ: 3450 Giờ"
                value={runningHours}
                onChange={(e) => setRunningHours(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Lý do / Mô tả chi tiết (nếu tắt hoặc có sự cố)</Label>
              <Textarea
                rows={2}
                placeholder="Ví dụ: Bật cấp lạnh cho xưởng sản xuất, hoặc Tắt máy do hết ca..."
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
              />
            </div>

            <Button type="submit" disabled={submitting} className="h-11 w-full gap-2 text-sm font-bold">
              {submitting ? <RefreshCw size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
              <span>Cập nhật trạng thái</span>
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
};
