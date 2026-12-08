import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { Calendar, Droplets, RefreshCw, Zap } from 'lucide-react';
import { ExportButton } from '../common';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { cn } from '@/lib/utils';

interface UtilityCumulativeHeaderProps {
  model: UtilitiesPageViewModel;
}

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-2.5 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const UtilityCumulativeHeader: React.FC<UtilityCumulativeHeaderProps> = ({ model }) => {
  const {
    cumulativeType, setCumulativeType, cumulativeMonth, setCumulativeMonth,
    cumulativeYear, setCumulativeYear, cumulativeData, cumulativeLoading,
    dynamicYears, loadCumulativeReport, handleExportCumulativeCSV,
  } = model;

  const isElec = cumulativeType === 'ELECTRICITY';

  return (
    <div className="mb-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Segmented Electricity / Water toggle */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              onClick={() => setCumulativeType('ELECTRICITY')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all sm:text-[13px]',
                isElec
                  ? 'bg-card text-amber-600 shadow-sm dark:text-amber-400'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Zap className="h-4 w-4" />
              <span>Kỳ Điện</span>
            </button>
            <button
              type="button"
              onClick={() => setCumulativeType('WATER')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all sm:text-[13px]',
                !isElec
                  ? 'bg-card text-sky-600 shadow-sm dark:text-sky-400'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Droplets className="h-4 w-4" />
              <span>Kỳ Nước</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground">Tháng:</span>
            <select
              value={cumulativeMonth}
              onChange={(event) => setCumulativeMonth(parseInt(event.target.value, 10))}
              className={cn(SELECT_CLASS, 'w-[108px]')}
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                <option key={month} value={month}>
                  Tháng {month < 10 ? `0${month}` : month}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground">Năm:</span>
            <select
              value={cumulativeYear}
              onChange={(event) => setCumulativeYear(parseInt(event.target.value, 10))}
              className={cn(SELECT_CLASS, 'w-[92px]')}
            >
              {dynamicYears.map((year: number) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadCumulativeReport}
            title="Tải lại số liệu"
            disabled={cumulativeLoading}
            className="gap-1.5"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', cumulativeLoading && 'animate-spin')} />
            <span>{cumulativeLoading ? 'Đang tính...' : 'Tính lại'}</span>
          </Button>
          <ExportButton
            onExport={handleExportCumulativeCSV}
            label="Xuất CSV"
          />
        </div>
      </div>

      {/* Cycle info strip */}
      <div
        className={cn(
          'mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5',
          isElec
            ? 'border-amber-300/70 bg-amber-50/80 dark:border-amber-700/50 dark:bg-amber-950/30'
            : 'border-sky-300/70 bg-sky-50/80 dark:border-sky-700/50 dark:bg-sky-950/30',
        )}
      >
        <div className="flex items-center gap-2.5">
          <Calendar
            className={cn(
              'h-[18px] w-[18px] shrink-0',
              isElec ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400',
            )}
          />
          <div className="text-xs sm:text-[13px]">
            <span className="mr-2 font-bold text-foreground">
              {cumulativeData?.cycleDescription || `Chu kỳ tính toán Tháng ${cumulativeMonth}/${cumulativeYear}`}
            </span>
            <span className="text-xs text-muted-foreground">
              ({isElec
                ? 'Kỳ điện: 01 ➔ cuối tháng'
                : 'Kỳ nước: 21 tháng trước ➔ 20 tháng sau'})
            </span>
          </div>
        </div>
        <Badge variant="outline" className="bg-card text-xs font-semibold">
          Đơn vị: {cumulativeData?.summary?.unit || (isElec ? 'kWh' : 'm³')}
        </Badge>
      </div>
    </div>
  );
};
