import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import {
  BarChart2, BarChart3, Calendar, CalendarDays, ChevronLeft, ChevronRight,
  Clock, FileText, Filter, TrendingDown, TrendingUp, X,
} from 'lucide-react';
import { ExportButton } from '../common';
import { formatVN } from '../../utils/formatters';
import { UtilityTrendChart } from './UtilityTrendChart';
import { Button } from '../ui/button';
import { cn } from '@/lib/utils';

const TREND_SELECT_CLASS =
  'h-8 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

interface UtilityCumulativeTrendSectionProps {
  model: UtilitiesPageViewModel;
}

export const UtilityCumulativeTrendSection: React.FC<UtilityCumulativeTrendSectionProps> = ({ model }) => {
  const {
    cumulativeType, trendViewMode, setTrendViewMode, trendDay, setTrendDay,
    trendMonth, setTrendMonth, trendYear, setTrendYear, trendStartYear,
    setTrendStartYear, trendEndYear, setTrendEndYear, trendFilter, setTrendFilter,
    trendData, trendLoading, trendDisplayType, setTrendDisplayType,
    trendTableContainerRef, dynamicYears, scrollTrendTable, scrollToPeriod,
    handleExportTrendCSV, displayedTrendRows,
  } = model;

  return (
    <>
{/* 4. BẢNG TỔNG HỢP & XU HƯỚNG TIÊU THỤ THEO THỜI GIAN (MA TRẬN NGÀY / THÁNG / NĂM) */}
<div className="trend-matrix-card mt-6 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
    <div>
      <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-foreground">
        <BarChart3 className="h-[18px] w-[18px] text-emerald-600 dark:text-emerald-400" />
        <span>BẢNG TỔNG HỢP & XU HƯỚNG TIÊU THỤ THEO THỜI GIAN</span>
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Chi tiết sản lượng tiêu thụ của từng vị trí / điểm đo qua các giờ, ngày, tháng hoặc so sánh các năm.
      </p>
    </div>

    {/* Nút Chuyển Đổi Dạng Xem: Bảng Số <-> Biểu Đồ */}
    <div className="inline-flex items-center gap-1 rounded-lg bg-muted p-1">
      <button
        type="button"
        onClick={() => setTrendDisplayType('TABLE')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all',
          trendDisplayType === 'TABLE'
            ? 'bg-card text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
        title="Xem dạng bảng ma trận số liệu chi tiết"
      >
        <FileText className="h-3.5 w-3.5" />
        <span>Bảng số</span>
      </button>
      <button
        type="button"
        onClick={() => setTrendDisplayType('CHART')}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all',
          trendDisplayType === 'CHART'
            ? 'bg-card text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground',
        )}
        title="Chuyển sang dạng biểu đồ đồ thị trực quan"
      >
        <BarChart2 className="h-3.5 w-3.5" />
        <span>Biểu đồ</span>
      </button>
    </div>
  </div>

  {/* Thanh Công Cụ Điều Khiển & Bộ Lọc */}
  <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-2.5">
    <div className="flex flex-wrap items-center gap-2.5">
      {/* 1. Nút chuyển chế độ: Giờ / Ngày / Tháng / Năm */}
      <div className="inline-flex items-center gap-0.5 rounded-md border border-border bg-background p-0.5">
        {([
          { id: 'HOURLY', label: 'Giờ', icon: Clock, title: 'Xem chi tiết từng giờ trong ngày' },
          { id: 'DAILY', label: 'Ngày', icon: Calendar, title: 'Xem theo từng ngày trong tháng' },
          { id: 'MONTHLY', label: 'Tháng', icon: CalendarDays, title: 'Xem theo từng tháng trong năm' },
          { id: 'YEARLY', label: 'Năm', icon: TrendingUp, title: 'So sánh giữa các năm' },
        ] as const).map(({ id, label, icon: Icon, title }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTrendViewMode(id)}
            title={title}
            className={cn(
              'inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors',
              trendViewMode === id
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* 2. Bộ chọn mốc thời gian */}
      {trendViewMode === 'HOURLY' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={trendDay}
            onChange={(e) => setTrendDay(parseInt(e.target.value, 10))}
            className={TREND_SELECT_CLASS}
            title="Chọn ngày"
          >
            {Array.from({ length: new Date(trendYear, trendMonth, 0).getDate() }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>Ngày {String(d).padStart(2, '0')}</option>
            ))}
          </select>
          <select
            value={trendMonth}
            onChange={(e) => setTrendMonth(parseInt(e.target.value, 10))}
            className={TREND_SELECT_CLASS}
            title="Chọn tháng"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>Tháng {String(m).padStart(2, '0')}</option>
            ))}
          </select>
          <select
            value={trendYear}
            onChange={(e) => setTrendYear(parseInt(e.target.value, 10))}
            className={TREND_SELECT_CLASS}
            title="Chọn năm"
          >
            {dynamicYears.map((y) => (
              <option key={y} value={y}>Năm {y}</option>
            ))}
          </select>
        </div>
      )}

      {trendViewMode === 'DAILY' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={trendMonth}
            onChange={(e) => setTrendMonth(parseInt(e.target.value, 10))}
            className={TREND_SELECT_CLASS}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>Tháng {String(m).padStart(2, '0')}</option>
            ))}
          </select>
          <select
            value={trendYear}
            onChange={(e) => setTrendYear(parseInt(e.target.value, 10))}
            className={TREND_SELECT_CLASS}
          >
            {dynamicYears.map((y) => (
              <option key={y} value={y}>Năm {y}</option>
            ))}
          </select>
        </div>
      )}

      {trendViewMode === 'MONTHLY' && (
        <div className="flex items-center gap-1.5">
          <select
            value={trendYear}
            onChange={(e) => setTrendYear(parseInt(e.target.value, 10))}
            className={TREND_SELECT_CLASS}
          >
            {dynamicYears.map((y) => (
              <option key={y} value={y}>Năm {y}</option>
            ))}
          </select>
        </div>
      )}

      {trendViewMode === 'YEARLY' && (
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Từ:</span>
          <select
            value={trendStartYear}
            onChange={(e) => setTrendStartYear(parseInt(e.target.value, 10))}
            className={TREND_SELECT_CLASS}
          >
            {dynamicYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <span className="text-xs text-muted-foreground">đến:</span>
          <select
            value={trendEndYear}
            onChange={(e) => setTrendEndYear(parseInt(e.target.value, 10))}
            className={TREND_SELECT_CLASS}
          >
            {dynamicYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      )}
    </div>

    <div className="flex flex-wrap items-center gap-2">
      {/* 3. Bộ lọc điểm đo */}
      <div className="relative flex items-center gap-1">
        <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <select
          value={trendFilter}
          onChange={(e) => setTrendFilter(e.target.value)}
          className={cn(TREND_SELECT_CLASS, 'max-w-[210px] pl-7')}
          title="Lọc vị trí / điểm đo hiển thị"
        >
          <option value="ALL">Tất cả điểm đo ({trendData?.pointRows?.length || 0})</option>
          <option value="SUPPLY">Nguồn Tổng Cấp</option>
          <option value="CONSUMPTION">Đo Tiêu Thụ</option>
          {trendData?.pointRows?.some((r: any) => r.isRecycledWater) && (
            <option value="RECYCLED">Nước Tái Sử Dụng</option>
          )}
          {trendData?.pointRows?.some((r: any) => r.isExcludedFromTotal) && (
            <option value="EXCLUDED">Đo Đối Chứng</option>
          )}
          {(trendData?.pointRows || []).map((r: any) => (
            <option key={r.pointId} value={r.pointId}>
              {r.code} - {r.name}
            </option>
          ))}
        </select>
        {trendFilter !== 'ALL' && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setTrendFilter('ALL')}
            className="h-8 w-8"
            title="Đặt lại bộ lọc"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      {/* 5. Nút xuất CSV cho ma trận */}
      <ExportButton
        onExport={handleExportTrendCSV}
        label="Xuất CSV"
      />
    </div>
  </div>

  {/* HIỂN THỊ DẠNG BIỂU ĐỒ HOẶC DẠNG BẢNG MA TRẬN */}
  {trendDisplayType === 'CHART' ? (
      <UtilityTrendChart
        trendData={trendData}
        trendFilter={trendFilter}
      unit={cumulativeType === 'ELECTRICITY' ? 'kWh' : 'm³'}
    />
  ) : (
    <>
      {/* Thanh Hỗ Trợ Điều Hướng Nhanh & Trạng Thái Cuộn Ngang */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span className="font-semibold text-foreground">
            {trendViewMode === 'HOURLY' ? `Ngày ${String(trendDay).padStart(2, '0')}/${String(trendMonth).padStart(2, '0')}/${trendYear} (24 giờ)` :
             trendViewMode === 'DAILY' ? `Kỳ Tháng ${trendMonth}/${trendYear} (${trendData?.timeColumns?.length || 0} ngày)` :
             trendViewMode === 'MONTHLY' ? `Năm ${trendYear} (12 tháng)` :
             `Giai đoạn ${trendStartYear} - ${trendEndYear} (${trendData?.timeColumns?.length || 0} năm)`}
          </span>
          <span className="hidden sm:inline">• Cuộn ngang hoặc nhảy nhanh:</span>
        </div>

        <div className="flex items-center gap-1.5">
          {trendViewMode === 'HOURLY' && (
            <div className="flex items-center gap-1">
              <Button type="button" variant="outline" size="sm" onClick={() => scrollToPeriod(0)} className="h-7 px-2 text-[11px]" title="Xem từ 00h đến 07h">
                00h-07h
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => scrollToPeriod(0.5)} className="h-7 px-2 text-[11px]" title="Xem từ 08h đến 15h">
                08h-15h
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => scrollToPeriod(1)} className="h-7 px-2 text-[11px]" title="Xem từ 16h đến 23h & Tổng">
                16h-23h
              </Button>
            </div>
          )}
          {trendViewMode === 'DAILY' && (
            <div className="flex items-center gap-1">
              <Button type="button" variant="outline" size="sm" onClick={() => scrollToPeriod(0)} className="h-7 px-2 text-[11px]" title="Xem từ ngày 01 đến 10">
                01-10
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => scrollToPeriod(0.5)} className="h-7 px-2 text-[11px]" title="Xem từ ngày 11 đến 20">
                11-20
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => scrollToPeriod(1)} className="h-7 px-2 text-[11px]" title="Xem các ngày cuối & Tổng">
                21-Cuối
              </Button>
            </div>
          )}
          <div className="flex items-center gap-1">
            <Button type="button" variant="outline" size="icon" onClick={() => scrollTrendTable(-300)} className="h-7 w-7" title="Cuộn sang trái">
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => scrollTrendTable(300)} className="h-7 w-7" title="Cuộn sang phải">
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Bảng Ma Trận Cuộn Ngang (Horizontal Scroll Container với Sticky Columns) */}
      <div 
        ref={trendTableContainerRef}
        className="trend-matrix-table-container"
      >
        <table className="custom-table trend-matrix-table">
          <thead>
            <tr>
              <th className="trend-th-sticky trend-col-stt">STT</th>
              <th className="trend-th-sticky trend-col-code">Mã Điểm Đo</th>
              <th className="trend-th-sticky trend-col-name">Tên Điểm Đo & Vị Trí</th>

              {/* Các cột mốc thời gian động */}
              {(trendData?.timeColumns || []).map((col: any) => (
                <th
                  key={col.key}
                  className={`trend-th-day ${col.subLabel === 'CN' ? 'sunday' : col.subLabel === 'T7' ? 'saturday' : ''}`}
                  title={col.label}
                >
                  <div>{col.shortLabel}</div>
                  {col.subLabel && (
                    <span className={`trend-day-sub ${col.subLabel === 'CN' ? 'sunday' : col.subLabel === 'T7' ? 'saturday' : ''}`}>
                      {col.subLabel}
                    </span>
                  )}
                </th>
              ))}

              <th className="trend-th-total">
                Tổng Cộng ({trendData?.unit || (cumulativeType === 'ELECTRICITY' ? 'kWh' : 'm³')})
              </th>
              <th className="trend-th-avg">
                Trung Bình
              </th>
              <th className="trend-th-trend">
                Xu Hướng
              </th>
            </tr>
          </thead>
          <tbody>
            {trendLoading ? (
              <tr>
                <td colSpan={(trendData?.timeColumns?.length || 0) + 6} style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>
                  Đang tổng hợp dữ liệu ma trận theo {trendViewMode === 'HOURLY' ? 'giờ' : trendViewMode === 'DAILY' ? 'ngày' : trendViewMode === 'MONTHLY' ? 'tháng' : 'năm'}...
                </td>
              </tr>
            ) : !trendData?.timeColumns || trendData.timeColumns.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: '#94a3b8' }}>
                  Không có dữ liệu trong khoảng thời gian đã chọn.
                </td>
              </tr>
            ) : (
              <>
                {/* 1. HÀNG TỔNG HỢP NGUỒN CẤP VÀO */}
                {trendData?.summaryRows?.totalSupply && (
                  <tr className="trend-row-summary supply">
                    <td className="trend-td-sticky trend-col-stt supply">Σ</td>
                    <td className="trend-td-sticky trend-col-code supply">NGUỒN CẤP</td>
                    <td className="trend-td-sticky trend-col-name supply">
                      1. TỔNG CẤP VÀO
                    </td>
                    {(trendData.timeColumns || []).map((col: any) => {
                      const val = trendData.summaryRows.totalSupply.values?.[col.key] || 0;
                      return (
                        <td key={col.key} className="trend-td-val supply">
                          {val > 0 ? formatVN(val) : '-'}
                        </td>
                      );
                    })}
                    <td className="trend-td-total supply">
                      {formatVN(trendData.summaryRows.totalSupply.total)}
                    </td>
                    <td className="trend-td-avg supply">
                      {formatVN(trendData.summaryRows.totalSupply.average)}
                    </td>
                    <td className="trend-td-trend supply">-</td>
                  </tr>
                )}

                {/* 2. HÀNG TỔNG HỢP SỬ DỤNG NỘI BỘ */}
                {trendData?.summaryRows?.totalConsumption && (
                  <tr className="trend-row-summary consumption">
                    <td className="trend-td-sticky trend-col-stt consumption">Σ</td>
                    <td className="trend-td-sticky trend-col-code consumption">TIÊU THỤ</td>
                    <td className="trend-td-sticky trend-col-name consumption">
                      2. TỔNG SỬ DỤNG NỘI BỘ
                    </td>
                    {(trendData.timeColumns || []).map((col: any) => {
                      const val = trendData.summaryRows.totalConsumption.values?.[col.key] || 0;
                      return (
                        <td key={col.key} className="trend-td-val consumption">
                          {val > 0 ? formatVN(val) : '-'}
                        </td>
                      );
                    })}
                    <td className="trend-td-total consumption">
                      {formatVN(trendData.summaryRows.totalConsumption.total)}
                    </td>
                    <td className="trend-td-avg consumption">
                      {formatVN(trendData.summaryRows.totalConsumption.average)}
                    </td>
                    <td className="trend-td-trend consumption">-</td>
                  </tr>
                )}

                {/* 3. HÀNG TÁI SỬ DỤNG NƯỚC (NẾU CÓ) */}
                {trendData?.summaryRows?.totalRecycled && (
                  <tr className="trend-row-summary recycled">
                    <td className="trend-td-sticky trend-col-stt recycled">Σ</td>
                    <td className="trend-td-sticky trend-col-code recycled">TÁI SỬ DỤNG</td>
                    <td className="trend-td-sticky trend-col-name recycled">
                      NƯỚC TÁI SỬ DỤNG (TIẾT KIỆM)
                    </td>
                    {(trendData.timeColumns || []).map((col: any) => {
                      const val = trendData.summaryRows.totalRecycled.values?.[col.key] || 0;
                      return (
                        <td key={col.key} className="trend-td-val recycled">
                          {val > 0 ? formatVN(val) : '-'}
                        </td>
                      );
                    })}
                    <td className="trend-td-total recycled">
                      {formatVN(trendData.summaryRows.totalRecycled.total)}
                    </td>
                    <td className="trend-td-avg recycled">
                      {formatVN(trendData.summaryRows.totalRecycled.average)}
                    </td>
                    <td className="trend-td-trend recycled">-</td>
                  </tr>
                )}

                {/* 4. HÀNG CHÊNH LỆCH / HAO HỤT */}
                {trendData?.summaryRows?.delta && (
                  <tr className="trend-row-summary delta">
                    <td className="trend-td-sticky trend-col-stt delta">Δ</td>
                    <td className="trend-td-sticky trend-col-code delta">CHÊNH LỆCH</td>
                    <td className="trend-td-sticky trend-col-name delta">
                      3. HAO HỤT / THẤT THOÁT
                    </td>
                    {(trendData.timeColumns || []).map((col: any) => {
                      const val = trendData.summaryRows.delta.values?.[col.key] || 0;
                      return (
                        <td key={col.key} className="trend-td-val delta">
                          {val !== 0 ? formatVN(val) : '-'}
                        </td>
                      );
                    })}
                    <td className="trend-td-total delta">
                      {formatVN(trendData.summaryRows.delta.total)}
                    </td>
                    <td className="trend-td-avg delta">
                      {formatVN(trendData.summaryRows.delta.average)}
                    </td>
                    <td className="trend-td-trend delta">-</td>
                  </tr>
                )}

                {/* 5. CÁC HÀNG CHI TIẾT TỪNG ĐIỂM ĐO */}
                {displayedTrendRows.length === 0 ? (
                  <tr>
                    <td colSpan={(trendData?.timeColumns?.length || 0) + 6} style={{ textAlign: 'center', padding: '30px', color: '#94a3b8' }}>
                      Không có điểm đo nào khớp với bộ lọc đã chọn.
                    </td>
                  </tr>
                ) : (
                  displayedTrendRows.map((r: any, idx: number) => (
                    <tr key={r.pointId} className="trend-row-point">
                      <td className="trend-td-sticky trend-col-stt point">
                        {idx + 1}
                      </td>
                      <td className="trend-td-sticky trend-col-code point">
                        <strong className="trend-point-code">{r.code}</strong>
                      </td>
                      <td className="trend-td-sticky trend-col-name point">
                        <div className="trend-point-name">{r.name}</div>
                        <div className="trend-point-loc">{r.location}</div>
                      </td>

                      {(trendData.timeColumns || []).map((col: any) => {
                        const val = r.values?.[col.key];
                        const cellMeta = r.cellDetails?.[col.key];
                        const isNull = val === null || val === undefined;
                        const isNonZero = !isNull && val > 0;
                        const hasUnverified = cellMeta?.hasUnverified;
                        const hasMissingData = cellMeta?.hasMissingData;
                        const titleText = cellMeta?.gapNote || (hasUnverified ? 'Chỉ số bất thường - Chưa xác định điện lượng' : col.label);

                        return (
                          <td
                            key={col.key}
                            title={titleText}
                            className={`trend-td-cell ${isNonZero ? (r.isSupplyMeter ? 'has-val-supply' : 'has-val-cons') : 'empty'} ${hasUnverified ? 'has-unverified' : ''}`}
                            style={hasUnverified ? { backgroundColor: '#fef2f2', color: '#dc2626', fontWeight: 600 } : undefined}
                          >
                            {hasUnverified ? (
                              <span title="Chỉ số bất thường / Chưa xác định điện lượng" style={{ color: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                                ⚠️ N/A
                              </span>
                            ) : isNonZero ? (
                              <span>
                                {formatVN(val)}
                                {hasMissingData && (
                                  <span
                                    style={{ color: '#d97706', fontWeight: 700, marginLeft: '2px', cursor: 'help' }}
                                    title={cellMeta?.gapNote || 'Thiếu dữ liệu đo trong kỳ'}
                                  >
                                    *
                                  </span>
                                )}
                              </span>
                            ) : (
                              '-'
                            )}
                          </td>
                        );
                      })}

                      <td className={`trend-td-total point ${r.isSupplyMeter ? 'supply' : r.isRecycledWater ? 'recycled' : r.isExcludedFromTotal ? 'excluded' : 'cons'}`}>
                        {formatVN(r.total)}
                      </td>
                      <td className="trend-td-avg point">
                        {formatVN(r.average)}
                      </td>
                      <td className="trend-td-trend point">
                        {r.trendPercent > 0 ? (
                          <span className="trend-badge up" title="Tăng so với mốc trước">
                            <TrendingUp size={11} /> +{r.trendPercent}%
                          </span>
                        ) : r.trendPercent < 0 ? (
                          <span className="trend-badge down" title="Giảm so với mốc trước">
                            <TrendingDown size={11} /> {r.trendPercent}%
                          </span>
                        ) : (
                          <span className="trend-badge flat">-</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </>
            )}
          </tbody>
        </table>
      </div>
    </>
  )}
</div>
    </>
  );
};
