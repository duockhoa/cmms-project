import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { Ban, CheckCircle2, FileText, Filter, Layers, RefreshCw, X } from 'lucide-react';
import { formatVN } from '../../utils/formatters';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { cn } from '@/lib/utils';

interface UtilityCumulativeMetersTableProps {
  model: UtilitiesPageViewModel;
}

export const UtilityCumulativeMetersTable: React.FC<UtilityCumulativeMetersTableProps> = ({ model }) => {
  const {
    cumulativeFilter, setCumulativeFilter, cumulativeData, cumulativeType, cumulativeLoading,
    displayedCumulativeMeters,
  } = model;

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-foreground">
            <FileText className="h-[18px] w-[18px] text-sky-600 dark:text-sky-400" />
            <span>DANH SÁCH ĐỒNG HỒ & SẢN LƯỢNG TRONG KỲ</span>
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Chi tiết chỉ số đầu kỳ, cuối kỳ, sản lượng thực tế và tỷ trọng của từng điểm đo.
          </p>
        </div>

        {/* Bộ lọc gộp dạng Dropdown */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <select
              value={cumulativeFilter}
              onChange={(e) => setCumulativeFilter(e.target.value)}
              className="h-9 min-w-[180px] max-w-full rounded-md border border-input bg-background pl-8 pr-7 text-[13px] font-medium text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              title="Lọc theo phân loại hoặc chọn xem chi tiết từng điểm đo"
            >
              <option value="ALL">Tất cả đồng hồ ({cumulativeData?.allMeters?.length || 0})</option>
              <option value="SUPPLY">Nguồn Tổng Cấp ({cumulativeData?.supplyMeters?.length || 0})</option>
              <option value="CONSUMPTION">Đo Tiêu Thụ ({cumulativeData?.consumptionMeters?.length || 0})</option>
              {cumulativeType === 'WATER' && (
                <option value="RECYCLED">Nước Tái Sử Dụng ({cumulativeData?.recycledMeters?.length || 0})</option>
              )}
              {(cumulativeData?.excludedMeters?.length || 0) > 0 && (
                <option value="EXCLUDED">Đo Đối Chứng ({cumulativeData.excludedMeters.length})</option>
              )}
              {(cumulativeData?.allMeters || []).map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.code} - {m.name}
                </option>
              ))}
            </select>
          </div>

          {cumulativeFilter !== 'ALL' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCumulativeFilter('ALL')}
              className="h-9 gap-1 text-xs"
              title="Đặt lại về Tất cả đồng hồ"
            >
              <X className="h-3.5 w-3.5" />
              <span>Đặt lại</span>
            </Button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-12 text-center">STT</TableHead>
              <TableHead>Mã Điểm Đo</TableHead>
              <TableHead>Tên Đồng Hồ / Thiết Bị</TableHead>
              <TableHead className="w-[175px]">Phân Loại</TableHead>
              <TableHead>Vị Trí Lắp Đặt</TableHead>
              <TableHead className="text-center">Lần Ghi</TableHead>
              <TableHead className="text-right">Số Đầu Kỳ</TableHead>
              <TableHead className="text-right">Số Cuối Kỳ</TableHead>
              <TableHead className="text-center">Hệ Số CT</TableHead>
              <TableHead className="text-right font-extrabold">Sản Lượng ({cumulativeData?.summary?.unit})</TableHead>
              <TableHead className="text-right">Tỷ Trọng (%)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cumulativeLoading ? (
              <TableRow>
                <TableCell colSpan={11} className="py-10 text-center text-sm text-muted-foreground">
                  Đang tính toán sản lượng kỳ...
                </TableCell>
              </TableRow>
            ) : !cumulativeData?.allMeters || cumulativeData.allMeters.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} className="py-10 text-center text-sm text-muted-foreground">
                  Chưa có điểm đo nào cho loại tiện ích này.
                </TableCell>
              </TableRow>
            ) : displayedCumulativeMeters.length === 0 ? (
              <TableRow>
                <TableCell colSpan={11} className="py-9 text-center text-sm text-muted-foreground">
                  Không có đồng hồ nào khớp với bộ lọc đã chọn.
                </TableCell>
              </TableRow>
            ) : (
              displayedCumulativeMeters.map((m: any, idx: number) => (
                <TableRow key={m.id}>
                  <TableCell className="text-center text-xs text-muted-foreground">{idx + 1}</TableCell>
                  <TableCell>
                    <strong className="font-mono text-[13px] text-primary">{m.code}</strong>
                  </TableCell>
                  <TableCell>
                    <div className="text-[13px] font-semibold text-foreground">{m.name}</div>
                    {m.tariffType === 'THREE_PHASE' && (
                      <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                        <span title="Bình thường (T1)">
                          T1: <strong className="text-foreground">{formatVN(m.normalConsumption)}</strong>
                        </span>
                        <span title="Cao điểm (T2)" className="text-destructive">
                          T2: <strong>{formatVN(m.peakConsumption)}</strong>
                        </span>
                        <span title="Thấp điểm (T3)" className="text-emerald-600 dark:text-emerald-400">
                          T3: <strong>{formatVN(m.offPeakConsumption)}</strong>
                        </span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    {m.isSupplyMeter ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-blue-500/40 bg-blue-500/10 text-[11px] font-bold text-blue-700 dark:text-blue-400"
                      >
                        <Layers className="h-3 w-3" /> Nguồn tổng
                      </Badge>
                    ) : m.isRecycledWater ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-violet-500/40 bg-violet-500/10 text-[11px] font-bold text-violet-700 dark:text-violet-400"
                        title="Đồng hồ nước tái sử dụng - không cộng dồn vào tổng dùng để chống tính trùng"
                      >
                        <RefreshCw className="h-3 w-3" /> Tái sử dụng
                      </Badge>
                    ) : m.isExcludedFromTotal ? (
                      <Badge
                        variant="outline"
                        className="gap-1 border-amber-500/40 bg-amber-500/10 text-[11px] font-bold text-amber-700 dark:text-amber-400"
                        title="Đồng hồ đo đối chứng / trung gian - Không tính vào Tổng cấp và Không tính vào Tổng dùng"
                      >
                        <Ban className="h-3 w-3" /> Đối chứng
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Tiêu thụ
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{m.location}</TableCell>
                  <TableCell className="text-center text-xs">
                    <Badge variant="secondary" className="text-[11px]">
                      {m.readingsCount} lần
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-xs text-muted-foreground">
                    {m.startValue !== null && m.startValue !== undefined ? formatVN(m.startValue) : '-'}
                  </TableCell>
                  <TableCell className="text-right text-xs font-semibold text-foreground">
                    {m.endValue !== null && m.endValue !== undefined ? formatVN(m.endValue) : '-'}
                  </TableCell>
                  <TableCell className="text-center text-xs text-muted-foreground">x{m.multiplier}</TableCell>
                  <TableCell
                    className={cn(
                      'text-right text-[13.5px] font-extrabold',
                      m.isSupplyMeter
                        ? 'text-blue-600 dark:text-blue-400'
                        : m.isRecycledWater
                        ? 'text-violet-600 dark:text-violet-400'
                        : m.isExcludedFromTotal
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400',
                    )}
                  >
                    {formatVN(m.periodConsumption)} {m.unit}
                  </TableCell>
                  <TableCell className="text-right text-xs font-semibold text-foreground">
                    {m.isExcludedFromTotal ? <span className="text-muted-foreground">-</span> : `${m.sharePercent}%`}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
