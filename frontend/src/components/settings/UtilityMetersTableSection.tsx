import React from 'react';
import { Droplets, Layers, RefreshCw, Save, Zap } from 'lucide-react';
import { formatVN } from '../../utils/formatters';
import { SearchInput } from '../common';
import { calculateMeterConsumption, PeriodMeterItem, UtilityMeterEditValue, UtilityMeterFilter } from './utilitySettings.types';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import { cn } from '@/lib/utils';

interface UtilityMetersTableSectionProps {
  selectedMonth: number;
  selectedYear: number;
  loading: boolean;
  savingId: string | null;
  batchSaving: boolean;
  filteredMeters: PeriodMeterItem[];
  editValues: Record<string, UtilityMeterEditValue>;
  search: string;
  filterType: UtilityMeterFilter;
  setSearch: (value: string) => void;
  setFilterType: (value: UtilityMeterFilter) => void;
  handleValueChange: (pointId: string, value: string) => void;
  handleCurrentValueChange: (pointId: string, value: string) => void;
  handleNotesChange: (pointId: string, value: string) => void;
  handleSaveSingle: (meter: PeriodMeterItem) => Promise<void>;
}

export const UtilityMetersTableSection: React.FC<UtilityMetersTableSectionProps> = ({
  selectedMonth, selectedYear, loading, savingId, batchSaving, filteredMeters,
  editValues, search, filterType, setSearch, setFilterType, handleValueChange,
  handleCurrentValueChange, handleNotesChange, handleSaveSingle,
}) => (
  <div className="space-y-3.5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h4 className="m-0 flex items-center gap-2 text-[13.5px] font-bold uppercase tracking-wide text-foreground">
        <Layers className="h-4 w-4 text-muted-foreground" />
        Chỉ số Đầu kỳ Toàn bộ Đồng hồ — Kỳ Tháng {selectedMonth}/{selectedYear} ({filteredMeters.length})
      </h4>

      {/* Search & Role Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-[220px]">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Tìm mã hoặc tên đồng hồ..."
          />
        </div>

        <div className="inline-flex overflow-hidden rounded-md border border-border bg-card">
          {([
            { id: 'ALL', label: 'Tất cả', activeCls: 'bg-primary text-primary-foreground' },
            { id: 'ELECTRICITY', label: '⚡ Điện', activeCls: 'bg-amber-600 text-white' },
            { id: 'WATER', label: '💧 Nước', activeCls: 'bg-sky-600 text-white' },
            { id: 'SUPPLY', label: '⭐ Tổng cấp', activeCls: 'bg-violet-600 text-white' },
          ] as const).map((tab, idx) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={cn(
                'px-2.5 py-1.5 text-xs font-semibold transition-colors',
                idx > 0 && 'border-l border-border',
                filterType === tab.id
                  ? tab.activeCls
                  : 'bg-card text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
    </div>

    {/* Bảng danh sách */}
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <Table className="text-xs">
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[125px]">Mã đồng hồ</TableHead>
              <TableHead className="min-w-[170px]">Tên điểm đo & Vị trí</TableHead>
              <TableHead className="w-[115px]">Loại & Đơn vị</TableHead>
              <TableHead className="w-[150px]">Mốc bắt đầu kỳ</TableHead>
              <TableHead className="w-[130px]">1. Số Đầu Kỳ</TableHead>
              <TableHead className="w-[130px]">2. Số Hiện Tại</TableHead>
              <TableHead className="w-[130px] text-right">Sản lượng đến nay</TableHead>
              <TableHead className="min-w-[150px]">Ghi chú</TableHead>
              <TableHead className="w-[85px] text-center">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                  <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-primary" />
                  <div>Đang tải chỉ số đầu kỳ Tháng {selectedMonth}/{selectedYear}...</div>
                </TableCell>
              </TableRow>
            ) : filteredMeters.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                  Không tìm thấy điểm đo nào phù hợp với bộ lọc.
                </TableCell>
              </TableRow>
            ) : (
              filteredMeters.map((meter) => {
                const isElectric = meter.type === 'ELECTRICITY';
                const edit = editValues[meter.pointId] || { value: '', currentValue: '', notes: '' };
                const isSaving = savingId === meter.pointId;
                const bNum = parseFloat(edit.value);
                const cNum = parseFloat(edit.currentValue);
                const baselineChanged = !isNaN(bNum) && bNum !== meter.baselineValue;
                const currentChanged = !isNaN(cNum) && cNum !== meter.lastReadingValue;
                const isChanged = baselineChanged || currentChanged;
                const diffUnits = calculateMeterConsumption(edit, meter.multiplier);

                return (
                  <TableRow
                    key={meter.pointId}
                    className={cn(isChanged && 'bg-amber-500/10 hover:bg-amber-500/15')}
                  >
                    <TableCell className="font-bold text-foreground">
                      <div className="font-mono">{meter.code}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {meter.isSupplyMeter && (
                          <Badge variant="outline" className="border-violet-500/40 bg-violet-500/10 px-1.5 py-0 text-[10px] font-bold text-violet-700 dark:text-violet-400">
                            ⭐ TỔNG CẤP
                          </Badge>
                        )}
                        {meter.isExcludedFromTotal && (
                          <Badge
                            variant="outline"
                            className="border-amber-500/40 bg-amber-500/10 px-1.5 py-0 text-[10px] font-bold text-amber-700 dark:text-amber-400"
                            title="Đồng hồ đo đối chứng - Không tính vào Tổng cấp & Không tính vào Tổng dùng"
                          >
                            ⚖️ ĐỐI CHỨNG
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="font-semibold text-foreground">{meter.name}</div>
                      <div className="text-[11px] text-muted-foreground">📍 {meter.location}</div>
                    </TableCell>

                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn(
                          'gap-1 text-[11px] font-semibold',
                          isElectric
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                            : 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-400',
                        )}
                      >
                        {isElectric ? <Zap className="h-3 w-3" /> : <Droplets className="h-3 w-3" />}
                        {isElectric ? 'Điện' : 'Nước'} ({meter.unit})
                      </Badge>
                    </TableCell>

                    <TableCell className="text-[11.5px]">
                      <div className={cn('font-semibold', isElectric ? 'text-amber-700 dark:text-amber-400' : 'text-sky-700 dark:text-sky-400')}>
                        {meter.startDayLabel}
                      </div>
                      <div className="text-[10.5px] text-muted-foreground">{meter.cycleDescription}</div>
                    </TableCell>

                    <TableCell>
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={edit.value}
                        onChange={(e) => handleValueChange(meter.pointId, e.target.value)}
                        className={cn(
                          'h-8 text-[13px] font-bold',
                          baselineChanged ? 'border-amber-500 bg-background' : 'bg-muted/30',
                        )}
                      />
                    </TableCell>

                    <TableCell>
                      <Input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={edit.currentValue}
                        onChange={(e) => handleCurrentValueChange(meter.pointId, e.target.value)}
                        className={cn(
                          'h-8 text-[13px] font-bold text-emerald-700 dark:text-emerald-400',
                          currentChanged ? 'border-emerald-500' : 'border-emerald-500/40',
                        )}
                      />
                    </TableCell>

                    <TableCell className="text-right font-bold text-emerald-600 dark:text-emerald-400">
                      +{formatVN(diffUnits)} {meter.unit}
                    </TableCell>

                    <TableCell>
                      <Input
                        type="text"
                        value={edit.notes}
                        placeholder="Ghi chú mốc..."
                        onChange={(e) => handleNotesChange(meter.pointId, e.target.value)}
                        className="h-8 text-xs"
                      />
                    </TableCell>

                    <TableCell className="text-center">
                      <Button
                        type="button"
                        size="sm"
                        variant={isChanged ? 'default' : 'secondary'}
                        onClick={() => handleSaveSingle(meter)}
                        disabled={isSaving || batchSaving || !edit.value}
                        title="Lưu chỉ số đầu kỳ & hiện tại"
                        className="h-7 gap-1 px-2.5 text-[11.5px]"
                      >
                        {isSaving ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                        Lưu
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </Card>
  </div>
);
