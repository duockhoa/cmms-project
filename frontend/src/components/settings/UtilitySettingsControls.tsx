import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, Droplets, RefreshCw, Save, Zap } from 'lucide-react';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

interface UtilityCycleSummary {
  cycleDescription?: string;
  startDayLabel?: string;
}

interface UtilitySettingsControlsProps {
  selectedMonth: number;
  selectedYear: number;
  loading: boolean;
  batchSaving: boolean;
  elecCycle?: UtilityCycleSummary | null;
  waterCycle?: UtilityCycleSummary | null;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  onAutoFill: () => void;
  onReload: () => void;
  onSaveAll: () => void;
}

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-2.5 text-[13px] font-semibold text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const UtilitySettingsControls: React.FC<UtilitySettingsControlsProps> = ({
  selectedMonth,
  selectedYear,
  loading,
  batchSaving,
  elecCycle,
  waterCycle,
  onMonthChange,
  onYearChange,
  onAutoFill,
  onReload,
  onSaveAll,
}) => {
  const navigate = useNavigate();
  const disabled = loading || batchSaving;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-lg font-extrabold text-foreground">
            Chỉ Số Chốt Đầu Kỳ (Điện & Nước)
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Khởi tạo mặt số ban đầu cho từng chu kỳ tính toán điện & nước theo đúng logic kỳ đối soát nhà máy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/utilities?tab=cumulative&month=' + selectedMonth + '&year=' + selectedYear)}
            className="gap-1 text-primary"
          >
            <span>Báo cáo {selectedMonth}/{selectedYear}</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAutoFill}
            disabled={disabled}
            title="Tự động điền mốc đầu kỳ cho các đồng hồ chưa có số chốt"
            className="gap-1.5 text-emerald-700 dark:text-emerald-400"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>Lấy từ lịch sử</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReload}
            disabled={disabled}
            className="gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tải lại
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={onSaveAll}
            disabled={disabled}
            className="gap-1.5"
          >
            {batchSaving ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Lưu chỉ số
          </Button>
        </div>
      </div>

      <Card className="mb-5 bg-muted/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-[13px] font-bold text-foreground">Chọn Kỳ Tính Toán:</span>
            <div className="flex items-center gap-1.5">
              <select
                className={`${SELECT_CLASS} w-[124px]`}
                value={selectedMonth}
                onChange={(event) => onMonthChange(parseInt(event.target.value, 10))}
              >
                {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                  <option key={month} value={month}>
                    Tháng {String(month).padStart(2, '0')}
                  </option>
                ))}
              </select>
              <select
                className={`${SELECT_CLASS} w-[96px]`}
                value={selectedYear}
                onChange={(event) => onYearChange(parseInt(event.target.value, 10))}
              >
                {[2025, 2026, 2027, 2028].map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <div className="flex items-center gap-1.5 rounded-md border border-amber-300/70 bg-amber-50/80 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-200">
              <Zap className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                <strong>Kỳ Điện:</strong> {elecCycle?.cycleDescription || '01 ➔ cuối tháng'} (Bắt đầu: <strong>{elecCycle?.startDayLabel}</strong>)
              </span>
            </div>
            <div className="flex items-center gap-1.5 rounded-md border border-sky-300/70 bg-sky-50/80 px-3 py-1.5 text-xs text-sky-900 dark:border-sky-700/50 dark:bg-sky-950/30 dark:text-sky-200">
              <Droplets className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
              <span>
                <strong>Kỳ Nước:</strong> {waterCycle?.cycleDescription || '21 tháng trước ➔ 20 tháng này'} (Bắt đầu: <strong>{waterCycle?.startDayLabel}</strong>)
              </span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
};
