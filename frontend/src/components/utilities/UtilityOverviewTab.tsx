import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { Activity, BarChart3, Clock, Cpu, Droplets, Play, QrCode, Square, Zap } from 'lucide-react';
import { KpiCard } from '../common';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface UtilityTabProps {
  model: UtilitiesPageViewModel;
}

export const UtilityOverviewTab: React.FC<UtilityTabProps> = ({ model }) => {
  const {
    navigate, points, analytics, getLiveHourMeter, handleQuickToggleStatus,
  } = model;

  return (
    <div className="util-tab-content space-y-5">
      {/* 6 Thẻ KPI Cards Thu Gọn */}
      <div className="util-kpi-grid">
        <KpiCard title="Điện cấp hôm nay" value={`${analytics?.summary?.electricitySupplyToday?.toLocaleString() || 0} kWh`} icon={Zap} variant="warning" footer={`7 ngày: ${analytics?.summary?.electricitySupplyPeriod?.toLocaleString() || 0} kWh`} />
        <KpiCard title="Đã dùng điện" value={`${analytics?.summary?.electricityConsumptionToday?.toLocaleString() || 0} kWh`} icon={Activity} variant="danger" footer={`7 ngày: ${analytics?.summary?.electricityConsumptionPeriod?.toLocaleString() || 0} kWh`} />
        <KpiCard title="Nước cấp hôm nay" value={`${analytics?.summary?.waterSupplyToday?.toLocaleString() || 0} m³`} icon={Droplets} variant="primary" footer={`7 ngày: ${analytics?.summary?.waterSupplyPeriod?.toLocaleString() || 0} m³`} />
        <KpiCard title="Đã dùng nước" value={`${analytics?.summary?.waterConsumptionToday?.toLocaleString() || 0} m³`} icon={Droplets} variant="info" footer={`7 ngày: ${analytics?.summary?.waterConsumptionPeriod?.toLocaleString() || 0} m³`} />
        <KpiCard title="Hệ thống chạy" value={`${analytics?.systemStatusCounts?.RUNNING || 0} / ${analytics?.systemStatusCounts?.TOTAL || 0}`} icon={Cpu} variant="success" footer={`Tắt: ${analytics?.systemStatusCounts?.OFF || 0} • Chờ: ${analytics?.systemStatusCounts?.STANDBY || 0}`} />
        <KpiCard title="Tổng điểm đo" value={`${points.length} điểm`} icon={QrCode} variant="purple" footer={`Điện: ${analytics?.metersCount?.electricity || 0} • Nước: ${analytics?.metersCount?.water || 0}`} />
      </div>

      {/* Ma trận Giám sát Realtime Hệ thống Phụ trợ */}
      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-foreground">
              <Cpu size={18} className="text-violet-500" />
              <span>TRẠNG THÁI HỆ THỐNG PHỤ TRỢ (REAL-TIME)</span>
            </h3>
            <p className="mb-0 mt-1 text-xs text-muted-foreground">
              Giám sát Bật/Tắt, Chế độ chờ và Giờ chạy máy (Chiller, HVAC, Nồi hơi, Máy nén khí).
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/utilities/scan')}
            className="gap-1.5"
          >
            <QrCode size={15} />
            <span>Quét QR</span>
          </Button>
        </div>

        <div className="aux-matrix-grid">
          {points.filter((p) => p.type === 'SYSTEM_AUX').map((sys) => {
            const liveHour = getLiveHourMeter(sys);
            const statusTopBorder =
              sys.currentStatus === 'RUNNING'
                ? 'border-t-emerald-600'
                : sys.currentStatus === 'OFF'
                  ? 'border-t-slate-400'
                  : sys.currentStatus === 'STANDBY'
                    ? 'border-t-orange-500'
                    : 'border-t-destructive';
            const statusBadgeClass =
              sys.currentStatus === 'RUNNING'
                ? 'border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400'
                : sys.currentStatus === 'OFF'
                  ? 'border-border bg-muted text-muted-foreground'
                  : sys.currentStatus === 'STANDBY'
                    ? 'border-orange-300 bg-orange-500/10 text-orange-700 dark:border-orange-800 dark:text-orange-400'
                    : 'border-destructive/40 bg-destructive/10 text-destructive';
            const statusDotClass =
              sys.currentStatus === 'RUNNING'
                ? 'bg-emerald-600'
                : sys.currentStatus === 'OFF'
                  ? 'bg-slate-400'
                  : sys.currentStatus === 'STANDBY'
                    ? 'bg-orange-500'
                    : 'bg-destructive';
            const statusText =
              sys.currentStatus === 'RUNNING' ? 'ĐANG CHẠY' : sys.currentStatus === 'OFF' ? 'ĐANG TẮT' : sys.currentStatus === 'STANDBY' ? 'CHỜ' : 'SỰ CỐ';

            return (
              <Card
                key={sys.id}
                className={`flex flex-col gap-2.5 border-t-[3px] p-3 ${statusTopBorder}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1 text-xs">
                    <span className="font-bold text-foreground">{sys.code}</span>
                    {sys.location && (
                      <span className="truncate text-muted-foreground" title={sys.location}>• {sys.location}</span>
                    )}
                  </div>
                  <Badge variant="outline" className={`shrink-0 gap-1 px-1.5 py-0 text-[10px] font-bold ${statusBadgeClass}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass}`} />
                    {statusText}
                  </Badge>
                </div>

                <div>
                  <h4 className="m-0 truncate text-sm font-semibold text-foreground" title={sys.name}>{sys.name}</h4>
                  <div className="mt-1 flex items-center gap-1.5 text-xs">
                    <Clock size={12} className={liveHour.isRunning ? 'shrink-0 text-emerald-600' : 'shrink-0 text-muted-foreground'} />
                    <span className="font-bold text-foreground">
                      {liveHour.total.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}h
                    </span>
                    {liveHour.isRunning && (
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400" title="Giờ chạy lũy kế ca này">
                        (+{liveHour.sessionDelta.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}h)
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-0.5">
                  {sys.currentStatus !== 'RUNNING' ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleQuickToggleStatus(sys, 'RUNNING')}
                      className="h-7 w-full gap-1.5 text-xs font-bold"
                      title="Bật máy"
                    >
                      <Play size={10} fill="currentColor" /> BẬT MÁY
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleQuickToggleStatus(sys, 'OFF')}
                      className="h-7 w-full gap-1.5 border-destructive/40 bg-destructive/10 text-xs font-bold text-destructive hover:bg-destructive hover:text-destructive-foreground"
                      title="Tắt máy"
                    >
                      <Square size={9} fill="currentColor" /> TẮT MÁY
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </Card>

      {/* Biểu đồ xu hướng 7 ngày gần nhất */}
      {analytics?.dailyTrends && analytics.dailyTrends.length > 0 && (
        <Card className="p-4 sm:p-5">
          <h3 className="mb-3.5 mt-0 flex items-center gap-2 text-sm font-bold text-foreground">
            <BarChart3 size={18} className="text-primary" />
            <span>XU HƯỚNG TIÊU THỤ (7 NGÀY GẦN NHẤT)</span>
          </h3>

          {/* Desktop Table View */}
          <div className="desktop-view-container">
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-[130px]">Ngày</TableHead>
                    <TableHead>Điện tiêu thụ (kWh)</TableHead>
                    <TableHead>Nước tiêu thụ (m³)</TableHead>
                    <TableHead className="w-[110px] text-center">Số lượt ghi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {analytics.dailyTrends.map((d: any) => {
                    const maxElec = Math.max(...analytics.dailyTrends.map((x: any) => x.electricity || 1), 1);
                    const maxWater = Math.max(...analytics.dailyTrends.map((x: any) => x.water || 1), 1);
                    const pctElec = Math.min(100, Math.round((d.electricity / maxElec) * 100));
                    const pctWater = Math.min(100, Math.round((d.water / maxWater) * 100));

                    return (
                      <TableRow key={d.date}>
                        <TableCell className="text-xs font-semibold">
                          {new Date(d.date).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="w-[70px] text-xs font-bold text-amber-700 dark:text-amber-400">
                              {d.electricity.toLocaleString()}
                            </span>
                            <div className="chart-bar-track">
                              <div className="chart-bar-fill elec" style={{ width: `${pctElec}%` }} />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="w-[50px] text-xs font-bold text-sky-700 dark:text-sky-400">
                              {d.water.toLocaleString()}
                            </span>
                            <div className="chart-bar-track">
                              <div className="chart-bar-fill water" style={{ width: `${pctWater}%` }} />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center text-xs text-muted-foreground">
                          {d.readingsCount} lần
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Mobile Card/List View */}
          <div className="mobile-cards-feed">
            {analytics.dailyTrends.map((d: any) => {
              const maxElec = Math.max(...analytics.dailyTrends.map((x: any) => x.electricity || 1), 1);
              const maxWater = Math.max(...analytics.dailyTrends.map((x: any) => x.water || 1), 1);
              const pctElec = Math.min(100, Math.round((d.electricity / maxElec) * 100));
              const pctWater = Math.min(100, Math.round((d.water / maxWater) * 100));

              return (
                <div key={d.date} className="mobile-trend-card">
                  <div className="trend-top-row">
                    <span className="trend-date">
                      {new Date(d.date).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })}
                    </span>
                    <span className="trend-count">{d.readingsCount} lần ghi</span>
                  </div>

                  <div className="trend-bar-row">
                    <div className="trend-bar-meta">
                      <span className="trend-label elec">Điện:</span>
                      <span className="trend-val">{d.electricity.toLocaleString()} kWh</span>
                    </div>
                    <div className="chart-bar-track">
                      <div className="chart-bar-fill elec" style={{ width: `${pctElec}%` }} />
                    </div>
                  </div>

                  <div className="trend-bar-row">
                    <div className="trend-bar-meta">
                      <span className="trend-label water">Nước:</span>
                      <span className="trend-val">{d.water.toLocaleString()} m³</span>
                    </div>
                    <div className="chart-bar-track">
                      <div className="chart-bar-fill water" style={{ width: `${pctWater}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
};
