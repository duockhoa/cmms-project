import React from 'react';
import { Droplets, RefreshCw, Save, Zap } from 'lucide-react';
import { formatVN } from '../../utils/formatters';
import { calculateMeterConsumption, PeriodMeterItem, UtilityMeterEditValue } from './utilitySettings.types';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { cn } from '@/lib/utils';

interface UtilitySupplyMetersSectionProps {
  selectedMonth: number;
  selectedYear: number;
  loading: boolean;
  savingId: string | null;
  batchSaving: boolean;
  supplyMeters: PeriodMeterItem[];
  editValues: Record<string, UtilityMeterEditValue>;
  onValueChange: (pointId: string, value: string) => void;
  onCurrentValueChange: (pointId: string, value: string) => void;
  onNotesChange: (pointId: string, value: string) => void;
  onSave: (meter: PeriodMeterItem) => Promise<void>;
}

export const UtilitySupplyMetersSection: React.FC<UtilitySupplyMetersSectionProps> = ({
  selectedMonth,
  selectedYear,
  loading,
  savingId,
  batchSaving,
  supplyMeters,
  editValues,
  onValueChange: handleValueChange,
  onCurrentValueChange: handleCurrentValueChange,
  onNotesChange: handleNotesChange,
  onSave: handleSaveSingle,
}) => (
  <div className="mb-7">
    <h4 className="mb-3 flex items-center gap-2 text-[13.5px] font-bold uppercase tracking-wide text-foreground">
      <Zap className="h-4 w-4 text-amber-600 dark:text-amber-400" />
      Chỉ số Đầu kỳ Nguồn Tổng Cấp — Kỳ Tháng {selectedMonth}/{selectedYear}
    </h4>

    {loading ? (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <RefreshCw className="mb-2 h-5 w-5 animate-spin text-primary" />
        <div className="text-xs">Đang tải chỉ số đầu kỳ nguồn tổng cấp...</div>
      </div>
    ) : supplyMeters.length === 0 ? (
      <Card className="bg-muted/40 p-4 text-center text-[13px] text-muted-foreground">
        Chưa có đồng hồ nào được đánh dấu là nguồn tổng cấp.
      </Card>
    ) : (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {supplyMeters.map((meter) => {
          const isElectric = meter.type === 'ELECTRICITY';
          const edit = editValues[meter.pointId] || { value: '', currentValue: '', notes: '' };
          const isSaving = savingId === meter.pointId;
          const bVal = parseFloat(edit.value);
          const cVal = parseFloat(edit.currentValue);
          const showDiff = !isNaN(bVal) && !isNaN(cVal) && cVal >= bVal;
          const diffUnits = showDiff ? calculateMeterConsumption(edit, meter.multiplier) : 0;

          return (
            <Card
              key={meter.pointId}
              className={cn(
                'flex flex-col justify-between border-l-4 p-4 sm:p-5',
                isElectric
                  ? 'border-l-amber-500'
                  : 'border-l-sky-500',
              )}
            >
              <div>
                <div className="mb-2 flex items-start justify-between gap-2">
                  <Badge
                    variant="outline"
                    className={cn(
                      'gap-1 text-[11px] font-bold',
                      isElectric
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                        : 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400',
                    )}
                  >
                    {isElectric ? <Zap className="h-3 w-3" /> : <Droplets className="h-3 w-3" />}
                    {isElectric ? 'TỔNG CẤP ĐIỆN' : 'TỔNG CẤP NƯỚC'}
                  </Badge>
                  <span className="text-xs font-medium text-muted-foreground">
                    Mã: <strong className="font-mono text-foreground">{meter.code}</strong>
                  </span>
                </div>

                <h5 className="mb-1 text-[15px] font-bold text-foreground">{meter.name}</h5>
                <div className="mb-3.5 text-xs text-muted-foreground">
                  📍 {meter.location} {meter.multiplier > 1 && `• Hệ số CT: ×${meter.multiplier}`}
                </div>

                {/* Hộp Thông tin mốc chu kỳ tính toán */}
                <div className="mb-3.5 space-y-1 rounded-md border border-border bg-muted/40 px-3 py-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Mốc bắt đầu kỳ:</span>
                    <strong className={isElectric ? 'text-amber-700 dark:text-amber-400' : 'text-sky-700 dark:text-sky-400'}>
                      {meter.startDayLabel}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Chỉ số đầu kỳ đã chốt:</span>
                    <strong className="text-foreground">
                      {meter.baselineValue ? `${formatVN(meter.baselineValue)} ${meter.unit}` : 'Chưa có mốc'}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Chỉ số hiện tại (mặt đồng hồ):</span>
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      {meter.lastReadingValue ? `${formatVN(meter.lastReadingValue)} ${meter.unit}` : 'Chưa có dữ liệu'}
                    </strong>
                  </div>
                </div>

                {/* Form nhập 2 chỉ số */}
                <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">
                      1. Chỉ số Đầu kỳ ({meter.unit}) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      placeholder={`Ví dụ: ${meter.baselineValue || 1000}`}
                      value={edit.value}
                      onChange={(e) => handleValueChange(meter.pointId, e.target.value)}
                      className="text-sm font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      2. Chỉ số Hiện tại ({meter.unit}) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="any"
                      placeholder={`Ví dụ: ${meter.lastReadingValue || meter.baselineValue || 1000}`}
                      value={edit.currentValue}
                      onChange={(e) => handleCurrentValueChange(meter.pointId, e.target.value)}
                      className="border-emerald-500/40 text-sm font-bold text-emerald-700 dark:text-emerald-400"
                    />
                  </div>
                </div>

                {showDiff && (
                  <div className="mb-3 flex items-center justify-between rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs">
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                      Sản lượng từ đầu kỳ đến nay:
                    </span>
                    <strong className="text-sm text-emerald-700 dark:text-emerald-400">
                      +{formatVN(diffUnits)} {meter.unit}
                    </strong>
                  </div>
                )}

                <div className="mb-4 space-y-1">
                  <Label className="text-[11.5px] text-muted-foreground">Ghi chú mốc chốt kỳ</Label>
                  <Input
                    type="text"
                    placeholder="VD: Chỉ số chốt bàn giao đầu kỳ..."
                    value={edit.notes}
                    onChange={(e) => handleNotesChange(meter.pointId, e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>

              <Button
                type="button"
                onClick={() => handleSaveSingle(meter)}
                disabled={isSaving || batchSaving || !edit.value}
                className="w-full gap-1.5"
              >
                {isSaving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>Lưu chỉ số {selectedMonth}/{selectedYear}</span>
              </Button>
            </Card>
          );
        })}
      </div>
    )}
  </div>
);
