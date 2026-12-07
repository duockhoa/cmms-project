import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { api } from '../services/api';
import { StatusBadge } from '../components/common/Badge';
import { Cpu, AlertTriangle, Calendar, CheckCircle2, BellRing, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashboardSkeleton } from '../components/common/Skeleton';
import { KpiCard, PageHeader } from '../components/common';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(() => {
    api.getDashboard().then(setData).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Real-time synchronization via WebSocket
  useRealtimeSync(['WORK_ORDER', 'MAINTENANCE_ORDER', 'REQUEST', 'EQUIPMENT', 'MAINTENANCE_SCHEDULE'], loadDashboard);

  const recentRequests = data?.recentRequests || [];

  const requestStats = useMemo(() => {
    let urgentCount = 0;
    let pendingCount = 0;
    let approvedCount = 0;
    let rejectedCount = 0;
    let returnedCount = 0;

    for (const r of recentRequests) {
      if (r.priority === 'URGENT' || r.priority === 'HIGH') urgentCount++;
      if (r.status === 'PENDING') pendingCount++;
      else if (r.status === 'APPROVED') approvedCount++;
      else if (r.status === 'REJECTED' || r.status === 'CANCELLED') rejectedCount++;
      else if (r.status === 'RETURNED') returnedCount++;
    }

    return { urgentCount, pendingCount, approvedCount, rejectedCount, returnedCount };
  }, [recentRequests]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <PageHeader title="Tổng quan" />
        <DashboardSkeleton />
      </div>
    );
  }

  const { kpi, urgentWorkOrders = [], upcomingMaintenanceOrders = [] } = data;

  const completionRate = kpi.completedWorkOrders + kpi.activeWorkOrders > 0
    ? Math.round((kpi.completedWorkOrders / (kpi.completedWorkOrders + kpi.activeWorkOrders)) * 100)
    : 0;

  const operationalRate = kpi.totalEquipment > 0
    ? Math.round((kpi.operationalEquipment / kpi.totalEquipment) * 100)
    : 0;

  const offlineEquipment = Math.max(0, kpi.totalEquipment - kpi.operationalEquipment - kpi.underMaintenanceEquipment - kpi.incidentEquipment);

  const upcomingRows = upcomingMaintenanceOrders.length > 0 ? upcomingMaintenanceOrders : urgentWorkOrders;

  return (
    <div className="space-y-5">
      <PageHeader title="Tổng quan" />

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard title="Tổng thiết bị" value={kpi.totalEquipment} icon={Cpu} variant="primary" footer={`${kpi.operationalEquipment} hoạt động`} />
        <KpiCard title="Yêu cầu chờ duyệt" value={kpi.pendingRequests} icon={AlertTriangle} variant="warning" footer={`${requestStats.urgentCount} khẩn cấp`} />
        <KpiCard title="Phiếu sửa chữa mở" value={kpi.activeWorkOrders} icon={Calendar} variant="info" footer={`${kpi.lowStockItems} phụ tùng sắp hết`} />
        <KpiCard title="Tỷ lệ hoàn thành" value={`${completionRate}%`} icon={CheckCircle2} variant="success" footer={`${kpi.completedWorkOrders} đã hoàn thành`} />
      </div>

      {/* Status & Alerts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Yêu cầu theo trạng thái */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Yêu cầu gần đây</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between py-1 border-b border-border/50">
              <span className="text-muted-foreground">Chờ phê duyệt</span>
              <Badge variant="warning">{requestStats.pendingCount}</Badge>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-border/50">
              <span className="text-muted-foreground">Đã phê duyệt</span>
              <Badge variant="info">{requestStats.approvedCount}</Badge>
            </div>
            <div className="flex items-center justify-between py-1 border-b border-border/50">
              <span className="text-muted-foreground">Từ chối / Hủy</span>
              <Badge variant="destructive">{requestStats.rejectedCount}</Badge>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-muted-foreground">Yêu cầu sửa lại</span>
              <Badge variant="secondary">{requestStats.returnedCount}</Badge>
            </div>
          </CardContent>
        </Card>

        {/* Tình trạng thiết bị */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Tình trạng thiết bị</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
                  {operationalRate}%
                </span>
                <span className="text-xs font-medium text-muted-foreground">hoạt động ổn định</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, operationalRate))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <div className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1.5">
                <span className="text-muted-foreground">Hoạt động</span>
                <strong className="font-semibold text-foreground">{kpi.operationalEquipment}</strong>
              </div>
              <div className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1.5">
                <span className="text-muted-foreground">Bảo trì</span>
                <strong className="font-semibold text-amber-600 dark:text-amber-400">{kpi.underMaintenanceEquipment}</strong>
              </div>
              <div className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1.5">
                <span className="text-muted-foreground">Sự cố</span>
                <strong className="font-semibold text-red-600 dark:text-red-400">{kpi.incidentEquipment}</strong>
              </div>
              <div className="flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-1.5">
                <span className="text-muted-foreground">Ngoại tuyến</span>
                <strong className="font-semibold text-foreground">{offlineEquipment}</strong>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Thông báo gần đây */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <BellRing className="h-4 w-4 text-primary" />
              Thông báo hệ thống
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {kpi.overdueIncidents4hCount > 0 && (
              <div className="rounded-md border-l-4 border-red-500 bg-red-500/10 p-2.5">
                <div className="font-semibold text-red-600 dark:text-red-400">
                  Sự cố quá hạn SLA 4h ({kpi.overdueIncidents4hCount})
                </div>
                <div className="mt-0.5 text-muted-foreground">
                  Cần kiểm tra và xử lý ngay các sự cố khẩn cấp quá 4 giờ.
                </div>
              </div>
            )}

            {urgentWorkOrders.length > 0 ? (
              <div className="rounded-md border-l-4 border-amber-500 bg-amber-500/10 p-2.5">
                <div className="font-semibold text-amber-700 dark:text-amber-400">Phiếu sửa chữa khẩn cấp</div>
                <div className="mt-0.5 text-muted-foreground line-clamp-2">
                  {urgentWorkOrders[0].title} ({urgentWorkOrders[0].equipment?.name || '---'})
                </div>
              </div>
            ) : (
              <div className="rounded-md border-l-4 border-emerald-500 bg-emerald-500/10 p-2.5">
                <div className="font-semibold text-emerald-700 dark:text-emerald-400">Hệ thống ổn định</div>
                <div className="mt-0.5 text-muted-foreground">Không có sự cố khẩn cấp nào tồn đọng.</div>
              </div>
            )}

            {kpi.lowStockItems > 0 && (
              <div className="rounded-md border-l-4 border-amber-500 bg-muted/50 p-2.5">
                <div className="font-semibold text-foreground">Cảnh báo tồn kho</div>
                <div className="mt-0.5 text-muted-foreground">
                  {kpi.lowStockItems} phụ tùng dưới định mức an toàn.
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tables Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-semibold">Yêu cầu sự cố gần đây</CardTitle>
            <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={() => navigate('/requests')}>
              Xem tất cả <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Yêu cầu</TableHead>
                  <TableHead>Thiết bị</TableHead>
                  <TableHead className="text-right">Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentRequests.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center text-xs text-muted-foreground">
                      Chưa có yêu cầu sự cố nào gần đây.
                    </TableCell>
                  </TableRow>
                ) : (
                  recentRequests.map((r: any) => (
                    <TableRow
                      key={r.id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/requests?id=${r.id}`)}
                    >
                      <TableCell>
                        <div className="font-medium text-foreground line-clamp-1">{r.title}</div>
                        <div className="text-[11px] font-mono text-muted-foreground">{r.requestCode}</div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{r.equipment?.name || '---'}</TableCell>
                      <TableCell className="text-right">
                        <StatusBadge status={r.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-sm font-semibold">Phiếu bảo trì sắp tới</CardTitle>
            <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs" onClick={() => navigate('/maintenance-orders')}>
              Xem tất cả <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Thiết bị</TableHead>
                  <TableHead>Công việc bảo trì</TableHead>
                  <TableHead className="text-right">Hạn bảo trì</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {upcomingRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-24 text-center text-xs text-muted-foreground">
                      Không có phiếu bảo trì sắp tới.
                    </TableCell>
                  </TableRow>
                ) : (
                  upcomingRows.map((w: any) => (
                    <TableRow
                      key={w.id}
                      className="cursor-pointer"
                      onClick={() => navigate(upcomingMaintenanceOrders.length > 0 ? `/maintenance-orders?id=${w.id}` : `/work-orders?id=${w.id}`)}
                    >
                      <TableCell className="font-medium text-foreground">{w.equipment?.name || '---'}</TableCell>
                      <TableCell>
                        <div className="line-clamp-1">{w.title}</div>
                        <div className="text-[11px] font-mono text-muted-foreground">{w.orderCode}</div>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-amber-600 dark:text-amber-400">
                        {w.scheduledDueDate
                          ? new Date(w.scheduledDueDate).toLocaleDateString('vi-VN')
                          : (w.createdAt ? new Date(w.createdAt).toLocaleDateString('vi-VN') : '---')}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
