import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { AlertTriangle, Droplets, Layers, PieChart, RefreshCw, Zap } from 'lucide-react';
import { KpiCard } from '../common';

interface UtilityCumulativeSummaryProps {
  model: UtilitiesPageViewModel;
}

export const UtilityCumulativeSummary: React.FC<UtilityCumulativeSummaryProps> = ({ model }) => {
  const { cumulativeType, cumulativeData, cumulativeMonth, cumulativeYear } = model;

  const totalSupply = cumulativeData?.summary?.totalSupply || 0;
  const totalConsumption = cumulativeData?.summary?.totalConsumption || 0;
  const consumptionRatio = totalSupply > 0 ? Math.round((totalConsumption / totalSupply) * 100) : 0;
  const consumptionBarWidth = Math.min(100, totalSupply > 0 ? (totalConsumption / totalSupply) * 100 : 0);

  return (
    <>
      {/* 2. Thẻ KPI TỔNG KẾT ĐỐI SOÁT */}
      <div
        className={`mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 ${
          cumulativeType === 'WATER' ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
        }`}
      >
        <KpiCard
          title="1. TỔNG CẤP VÀO"
          value={`${totalSupply.toLocaleString()} ${cumulativeData?.summary?.unit || ''}`}
          icon={Layers}
          variant="primary"
          subtext={`Gồm ${cumulativeData?.supplyMeters?.length || 0} ĐH nguồn tổng`}
        />
        <KpiCard
          title="2. TỔNG SỬ DỤNG"
          value={`${totalConsumption.toLocaleString()} ${cumulativeData?.summary?.unit || ''}`}
          icon={cumulativeType === 'ELECTRICITY' ? Zap : Droplets}
          variant="success"
          subtext={
            cumulativeType === 'WATER' && (cumulativeData?.recycledMeters?.length || 0) > 0
              ? `${cumulativeData?.consumptionMeters?.length || 0} ĐH (trừ ${cumulativeData?.recycledMeters?.length} ĐH tái SD)`
              : `Tổng ${cumulativeData?.consumptionMeters?.length || 0} ĐH phân xưởng`
          }
        />
        <KpiCard
          title="3. CHÊNH LỆCH"
          value={`${(cumulativeData?.summary?.delta || 0) > 0 ? '+' : ''}${cumulativeData?.summary?.delta?.toLocaleString() || 0} ${cumulativeData?.summary?.unit || ''}`}
          icon={PieChart}
          variant={(cumulativeData?.summary?.delta || 0) < 0 ? 'danger' : (cumulativeData?.summary?.lossRate || 0) > 6 ? 'warning' : 'primary'}
          subtext={(cumulativeData?.summary?.delta || 0) >= 0 ? 'Lượng hao hụt / thất thoát' : 'Dùng vượt lượng cấp!'}
        />
        <KpiCard
          title="4. TỶ LỆ HAO HỤT"
          value={`${cumulativeData?.summary?.lossRate || 0}%`}
          icon={AlertTriangle}
          variant={(cumulativeData?.summary?.lossRate || 0) > 6 ? 'danger' : (cumulativeData?.summary?.lossRate || 0) > 3 ? 'warning' : 'success'}
          subtext={
            (cumulativeData?.summary?.lossRate || 0) <= 3
              ? 'Mức an toàn (< 3%)'
              : (cumulativeData?.summary?.lossRate || 0) <= 6
              ? 'Tiêu chuẩn (3 - 6%)'
              : 'Cảnh báo cao (> 6%)'
          }
        />
        {cumulativeType === 'WATER' && (
          <KpiCard
            title="5. NƯỚC TÁI SỬ DỤNG"
            value={`${cumulativeData?.summary?.totalRecycled?.toLocaleString() || 0} m³`}
            icon={RefreshCw}
            variant="purple"
            footer={<>Tái sinh: <strong>{cumulativeData?.summary?.recycleRate || 0}%</strong> (Không cộng tổng)</>}
          />
        )}
      </div>

      {/* Thanh Tiến Trình Đối Chiếu Trực Quan */}
      <div className="mb-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <h3 className="mb-3.5 flex items-center gap-2 text-sm font-bold text-foreground">
          <PieChart className="h-[17px] w-[17px] text-primary" />
          <span>ĐỐI CHIẾU CÂN BẰNG TỔNG CẤP VÀ TIÊU THỤ (KỲ {cumulativeMonth}/{cumulativeYear})</span>
        </h3>

        <div className="flex flex-col gap-3.5">
          <div>
            <div className="mb-1.5 flex justify-between text-[13px]">
              <span className="font-semibold text-foreground">
                1. Nguồn Tổng Cấp Vào ({totalSupply.toLocaleString()} {cumulativeData?.summary?.unit})
              </span>
              <span className="font-bold text-primary">100%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-muted">
              <div className="h-full w-full rounded-full bg-blue-500" />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex justify-between text-[13px]">
              <span className="font-semibold text-foreground">
                2. Tổng Tiêu Thụ Thực Tế ({totalConsumption.toLocaleString()} {cumulativeData?.summary?.unit})
              </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {consumptionRatio}%
              </span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${consumptionBarWidth}%` }}
              />
            </div>
          </div>

          {/* Nước tái sử dụng nếu có */}
          {cumulativeType === 'WATER' && (cumulativeData?.summary?.totalRecycled || 0) > 0 && (
            <div>
              <div className="mb-1.5 flex justify-between text-[13px]">
                <span className="font-semibold text-violet-700 dark:text-violet-400">
                  3. Nước Tái Sử Dụng / Tiết Kiệm ({cumulativeData?.summary?.totalRecycled?.toLocaleString()} m³) - Không cộng vào tổng dùng
                </span>
                <span className="font-bold text-violet-600 dark:text-violet-400">
                  {cumulativeData?.summary?.recycleRate || 0}%
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-violet-500 transition-all duration-300"
                  style={{ width: `${Math.min(100, cumulativeData?.summary?.recycleRate || 0)}%` }}
                />
              </div>
            </div>
          )}

          {/* Phân tích điện 3 giá nếu có */}
          {cumulativeType === 'ELECTRICITY' && cumulativeData?.summary?.threePhaseBreakdown && (
            <div className="mt-2 grid grid-cols-1 gap-3 border-t border-dashed border-border pt-3.5 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-muted/40 px-3.5 py-2.5">
                <span className="block text-xs text-muted-foreground">Biểu giá T1 (Bình thường):</span>
                <strong className="text-[15px] text-foreground">
                  {cumulativeData.summary.threePhaseBreakdown.normal.toLocaleString()} kWh
                </strong>
              </div>
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5">
                <span className="block text-xs text-destructive">Biểu giá T2 (Cao điểm):</span>
                <strong className="text-[15px] text-destructive">
                  {cumulativeData.summary.threePhaseBreakdown.peak.toLocaleString()} kWh
                </strong>
              </div>
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
                <span className="block text-xs text-emerald-700 dark:text-emerald-400">Biểu giá T3 (Thấp điểm):</span>
                <strong className="text-[15px] text-emerald-700 dark:text-emerald-400">
                  {cumulativeData.summary.threePhaseBreakdown.offPeak.toLocaleString()} kWh
                </strong>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
