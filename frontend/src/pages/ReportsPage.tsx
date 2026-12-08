import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  RefreshCw,
  ClipboardList,
  CheckCircle2,
  Wrench,
  Activity,
  WalletCards,
} from 'lucide-react';
import { api } from '../services/api';
import { DashboardSkeleton } from '../components/common/Skeleton';
import { ExportButton, KpiCard, PageHeader, Tabs } from '../components/common';
import { OeeManagementSection } from '../components/operation-logs/OeeManagementSection';
import { IncidentResponseKpiSection } from '../components/reports/IncidentResponseKpiSection';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const ReportsPage: React.FC = () => {
  const [timeRange, setTimeRange] = useState('Tháng này');
  const [activeTab, setActiveTab] = useState('Đo lường OEE');
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [kpiData, setKpiData] = useState<any>(null);
  const [opLogsReport, setOpLogsReport] = useState<any>(null);

  const ranges = ['7 ngày', '30 ngày', 'Tháng này', 'Quý này', 'Năm nay', 'Tùy chọn'];
  const tabs = [
    'KPI Phản hồi 4h',
    'Đo lường OEE',
    'Tổng quan',
    'Thiết bị',
    'Bảo trì định kỳ',
    'Chi phí',
    'Kỹ thuật viên',
    'Phụ tùng',
    'Sổ vận hành',
  ];

  const loadReportData = async () => {
    try {
      setLoading(true);
      const [dash, kpis, opLogs] = await Promise.all([
        api.getDashboard(),
        api.getKpis(),
        api.getOperationLogsReport().catch(() => null),
      ]);
      setDashboardData(dash);
      setKpiData(kpis);
      if (opLogs) setOpLogsReport(opLogs);
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReportData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHeader title="Báo cáo & Phân tích" />
        <DashboardSkeleton />
      </div>
    );
  }

  const kpi = dashboardData?.kpi || {};
  const totalWorkOrders = (kpi.completedWorkOrders || 0) + (kpi.activeWorkOrders || 0);

  const onTimeRate = kpiData?.onTimeCompletionRate?.value;
  const formattedOnTimeRate =
    onTimeRate !== undefined && onTimeRate !== null
      ? onTimeRate > 1
        ? `${Math.round(onTimeRate)}%`
        : `${Math.round(onTimeRate * 100)}%`
      : '100%';

  const mttrVal = kpiData?.mttr?.value;
  const mttrUnit = kpiData?.mttr?.unit || 'giờ';
  const formattedMttr =
    mttrVal !== undefined && mttrVal !== null ? `${Math.round(mttrVal * 10) / 10} ${mttrUnit}` : '---';

  const mtbfVal = kpiData?.mtbf?.value;
  const mtbfUnit = kpiData?.mtbf?.unit || 'giờ';
  const formattedMtbf =
    mtbfVal !== undefined && mtbfVal !== null ? `${Math.round(mtbfVal * 10) / 10} ${mtbfUnit}` : '---';

  const exportReport = () => ({
    filename: `Bao_cao_bao_tri_${new Date().toISOString().slice(0, 10)}.csv`,
    headers: [
      { key: 'metric', label: 'Chỉ số' },
      { key: 'value', label: 'Giá trị' },
      { key: 'period', label: 'Kỳ báo cáo' },
    ],
    data: [
      { metric: 'Tổng Work Order', value: totalWorkOrders, period: timeRange },
      { metric: 'Work Order hoàn thành', value: kpi.completedWorkOrders || 0, period: timeRange },
      { metric: 'Hoàn thành đúng hạn', value: formattedOnTimeRate, period: timeRange },
      { metric: 'MTTR', value: formattedMttr, period: timeRange },
      { metric: 'MTBF', value: formattedMtbf, period: timeRange },
      { metric: 'Tổng chi phí bảo trì', value: kpi.totalCost || 0, period: timeRange },
    ],
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title="Báo cáo & Phân tích bảo trì"
        actions={(
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadReportData} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" /> Làm mới
            </Button>
            <ExportButton onExport={exportReport} label="Xuất báo cáo" variant="primary" />
          </div>
        )}
      />

      {/* Time Range Selector */}
      <Card>
        <CardContent className="p-3 flex flex-wrap gap-1.5">
          {ranges.map((r) => (
            <Button
              key={r}
              size="sm"
              variant={timeRange === r ? 'default' : 'outline'}
              className="h-8 px-3 text-xs"
              onClick={() => setTimeRange(r)}
            >
              {r}
            </Button>
          ))}
        </CardContent>
      </Card>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <KpiCard
          title="Tổng phiếu sửa chữa"
          value={totalWorkOrders}
          icon={ClipboardList}
          variant="primary"
          footer={`${kpi.completedWorkOrders || 0} đã hoàn thành`}
        />
        <KpiCard title="Hoàn thành đúng hạn" value={formattedOnTimeRate} icon={CheckCircle2} variant="success" />
        <KpiCard title="MTTR (Sửa TB)" value={formattedMttr} icon={Wrench} variant="warning" />
        <KpiCard title="MTBF (Chạy TB)" value={formattedMtbf} icon={Activity} variant="info" />
        <KpiCard
          title="Tổng chi phí bảo trì"
          value={`${(kpi.totalCost || 0).toLocaleString('vi-VN')} ₫`}
          icon={WalletCards}
          variant="purple"
        />
      </div>

      {/* Analytical Tabs */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <Tabs
            items={tabs.map((tab) => ({ key: tab, label: tab }))}
            activeKey={activeTab}
            onChange={setActiveTab}
          />

          {activeTab === 'KPI Phản hồi 4h' ? (
            <IncidentResponseKpiSection />
          ) : activeTab === 'Đo lường OEE' ? (
            <OeeManagementSection />
          ) : activeTab === 'Sổ vận hành' ? (
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-foreground">
                Thống kê cảnh báo thông số vượt tiêu chuẩn
              </h3>
              {opLogsReport?.equipmentIssueCounts?.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">Thiết bị có nhiều cảnh báo nhất</CardTitle>
                    </CardHeader>
                    <CardContent className="divide-y divide-border text-sm">
                      {opLogsReport.equipmentIssueCounts.map((item: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between py-2">
                          <span className="text-foreground">
                            {item.equipment?.name || 'Unknown'} ({item.equipment?.code})
                          </span>
                          <Badge variant="destructive">{item.count} lỗi</Badge>
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-semibold">Nhật ký cảnh báo gần đây</CardTitle>
                    </CardHeader>
                    <CardContent className="divide-y divide-border text-sm">
                      {opLogsReport.outliers?.slice(0, 5).map((log: any, idx: number) => (
                        <div key={idx} className="py-2 space-y-0.5">
                          <div className="font-medium text-foreground">
                            {log.equipment?.name} - {log.parameter?.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            <span className="font-semibold text-destructive">
                              Đo được: {log.value} {log.parameter?.unit}
                            </span>{' '}
                            (Tiêu chuẩn: {log.parameter?.minSpec} - {log.parameter?.maxSpec})
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  Chưa có dữ liệu cảnh báo thông số vận hành.
                </div>
              )}
            </div>
          ) : (
            <div className="py-12 text-center space-y-2 text-muted-foreground">
              <BarChart3 className="mx-auto h-10 w-10 opacity-30" />
              <p className="text-sm font-semibold text-foreground">Biểu đồ phân tích {activeTab}</p>
              <p className="text-xs">
                Dữ liệu tổng hợp từ {totalWorkOrders} phiếu sửa chữa & {kpi.activeWorkOrders || 0} phiếu đang mở.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
