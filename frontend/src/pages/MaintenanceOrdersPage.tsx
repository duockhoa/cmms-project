import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import {
  Plus,
  ClipboardCheck,
  RefreshCw,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../services/api';
import { usePermissions } from '../hooks/usePermissions';
import { useRealtimeSync } from '../hooks/useRealtimeSync';
import { PageHeader, FilterBar, SearchInput, EmptyState, KpiCard } from '../components/common';
import { PriorityBadge, StatusBadge } from '../components/common/Badge';
import { TableSkeleton } from '../components/common/Skeleton';
import { useToast } from '../components/common/Toast';
import { CreateMaintenanceOrderModal } from '../components/maintenance-orders/CreateMaintenanceOrderModal';
import { MaintenanceOrderDetailView } from '../components/maintenance-orders/MaintenanceOrderDetailView';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

const MAINTENANCE_TYPE_LABELS: Record<string, string> = {
  PREVENTIVE: 'Định kỳ',
  INSPECTION: 'Kiểm tra',
  CALIBRATION: 'Hiệu chuẩn',
  ADHOC: 'Đột xuất',
};

export const MaintenanceOrdersPage: React.FC = () => {
  const { can } = usePermissions();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [searchText, setSearchText] = useState(() => searchParams.get('search') || '');
  const debouncedSearchText = useDebouncedValue(searchText, 350);
  const requestIdRef = useRef(0);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(() => searchParams.get('id'));
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const [equipmentList, setEquipmentList] = useState<any[]>([]);
  const [technicians, setTechnicians] = useState<any[]>([]);

  const loadOrders = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const res = await api.getMaintenanceOrders({
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        maintenanceType: typeFilter !== 'ALL' ? typeFilter : undefined,
        priority: priorityFilter !== 'ALL' ? priorityFilter : undefined,
        search: debouncedSearchText.trim() || undefined,
      });
      if (reqId !== requestIdRef.current) return;
      const list = Array.isArray(res) ? res : res?.data || [];
      setOrders(list);

      const paramId = searchParams.get('id');
      if (paramId && !list.some((o: any) => o.id === paramId)) {
        const matched = list.find((o: any) => o.orderCode?.toUpperCase() === paramId.toUpperCase());
        if (matched) setSelectedOrderId(matched.id);
      }
    } catch (err: any) {
      if (reqId === requestIdRef.current) {
        toast.error(err?.message || 'Không thể tải danh sách phiếu bảo trì.');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [statusFilter, typeFilter, priorityFilter, debouncedSearchText, searchParams, toast]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId) {
      const matched = orders.find((o) => o.id === paramId || o.orderCode?.toUpperCase() === paramId.toUpperCase());
      setSelectedOrderId(matched ? matched.id : paramId);
    }
  }, [searchParams, orders]);

  useEffect(() => {
    Promise.all([
      api.getEquipment().catch(() => []),
      api.getAssignees().catch(() => []),
    ]).then(([eqRes, techRes]) => {
      setEquipmentList(Array.isArray(eqRes) ? eqRes : eqRes?.data || []);
      setTechnicians(Array.isArray(techRes) ? techRes : techRes?.data || []);
    });
  }, []);

  useRealtimeSync(['MAINTENANCE_ORDER', 'MAINTENANCE_SCHEDULE'], loadOrders);

  const stats = useMemo(() => {
    const active = orders.filter((o) => ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(o.status)).length;
    const waitingVerify = orders.filter((o) => ['COMPLETED', 'INSPECTION'].includes(o.status)).length;
    const done = orders.filter((o) => ['VERIFIED', 'CLOSED'].includes(o.status)).length;
    const overdue = orders.filter(
      (o) =>
        o.scheduledDueDate &&
        new Date(o.scheduledDueDate).getTime() < Date.now() &&
        !['COMPLETED', 'INSPECTION', 'VERIFIED', 'CLOSED', 'CANCELLED'].includes(o.status),
    ).length;
    return { total: orders.length, active, waitingVerify, done, overdue };
  }, [orders]);

  const handleOpenDetail = (id: string) => {
    setSelectedOrderId(id);
    const next = new URLSearchParams(searchParams);
    next.set('id', id);
    setSearchParams(next);
  };

  const handleCloseDetail = () => {
    setSelectedOrderId(null);
    const next = new URLSearchParams(searchParams);
    next.delete('id');
    setSearchParams(next);
  };

  if (selectedOrderId) {
    return (
      <MaintenanceOrderDetailView
        orderId={selectedOrderId}
        technicians={technicians}
        onBack={handleCloseDetail}
        onRefreshList={loadOrders}
      />
    );
  }

  const hasFilters = Boolean(
    searchText || statusFilter !== 'ALL' || typeFilter !== 'ALL' || priorityFilter !== 'ALL'
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Phiếu bảo trì"
        subtitle="Quản lý phiếu bảo trì định kỳ, kiểm tra, hiệu chuẩn và bảo dưỡng thiết bị"
        actions={(
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={loadOrders} disabled={loading} className="gap-1.5">
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /> Làm mới
            </Button>
            {can('maintenance_orders:create') && (
              <Button onClick={() => setIsCreateOpen(true)} className="gap-1.5">
                <Plus className="h-4 w-4" /> Tạo phiếu
              </Button>
            )}
          </div>
        )}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <KpiCard title="Tổng phiếu" value={stats.total} icon={ClipboardCheck} variant="primary" />
        <KpiCard title="Đang thực hiện" value={stats.active} icon={Clock} variant="info" />
        <KpiCard title="Chờ nghiệm thu" value={stats.waitingVerify} icon={Calendar} variant="warning" />
        <KpiCard title="Hoàn tất" value={stats.done} icon={CheckCircle2} variant="success" />
        <KpiCard title="Quá hạn định kỳ" value={stats.overdue} icon={AlertTriangle} variant="danger" />
      </div>

      {/* Filters */}
      <FilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearchText('');
          setStatusFilter('ALL');
          setTypeFilter('ALL');
          setPriorityFilter('ALL');
        }}
      >
        <div className="w-full sm:w-[280px]">
          <SearchInput
            placeholder="Tìm theo mã phiếu (PM-...), thiết bị..."
            value={searchText}
            onChange={setSearchText}
          />
        </div>
        <select
          className="form-select w-full sm:w-[190px]"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING">Chờ xử lý</option>
          <option value="ASSIGNED">Đã phân công</option>
          <option value="IN_PROGRESS">Đang thực hiện</option>
          <option value="ON_HOLD">Tạm dừng</option>
          <option value="COMPLETED">Chờ xưởng nghiệm thu</option>
          <option value="INSPECTION">Chờ QA duyệt GMP</option>
          <option value="VERIFIED">Đã nghiệm thu (QA)</option>
          <option value="CLOSED">Đã đóng</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>
        <select
          className="form-select w-full sm:w-[175px]"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="ALL">Tất cả loại bảo trì</option>
          <option value="PREVENTIVE">Bảo trì định kỳ</option>
          <option value="INSPECTION">Kiểm tra định kỳ</option>
          <option value="CALIBRATION">Hiệu chuẩn</option>
          <option value="ADHOC">Đột xuất</option>
        </select>
        <select
          className="form-select w-full sm:w-[155px]"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
        >
          <option value="ALL">Mọi ưu tiên</option>
          <option value="URGENT">Khẩn cấp</option>
          <option value="HIGH">Cao</option>
          <option value="MEDIUM">Trung bình</option>
          <option value="LOW">Thấp</option>
        </select>
      </FilterBar>

      {/* Table */}
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[120px]">Mã phiếu</TableHead>
              <TableHead>Tiêu đề & Kế hoạch</TableHead>
              <TableHead>Loại</TableHead>
              <TableHead>Thiết bị</TableHead>
              <TableHead>Hạn bảo trì</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Ưu tiên</TableHead>
              <TableHead>Phụ trách</TableHead>
              <TableHead>Checklist</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableSkeleton columns={9} rows={6} />
            ) : orders.length === 0 ? (
              <EmptyState colSpan={9} compact minHeight={160} title="Chưa có phiếu bảo trì phù hợp" />
            ) : (
              orders.map((order) => {
                const isOverdue =
                  order.scheduledDueDate &&
                  new Date(order.scheduledDueDate).getTime() < Date.now() &&
                  !['COMPLETED', 'INSPECTION', 'VERIFIED', 'CLOSED', 'CANCELLED'].includes(order.status);
                const latestCl = order.checklistExecutions?.[0];

                return (
                  <TableRow
                    key={order.id}
                    onClick={() => handleOpenDetail(order.id)}
                    className="cursor-pointer"
                  >
                    <TableCell className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">
                      {order.orderCode}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{order.title}</div>
                      {order.schedule && (
                        <div className="text-xs text-muted-foreground">
                          Lịch: {order.schedule.scheduleCode}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-400">
                        {MAINTENANCE_TYPE_LABELS[order.maintenanceType] || order.maintenanceType}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{order.equipment?.name || '—'}</div>
                      <div className="text-xs font-mono text-muted-foreground">{order.equipment?.code}</div>
                    </TableCell>
                    <TableCell>
                      {order.scheduledDueDate ? (
                        <span className={cn(isOverdue && 'font-semibold text-destructive')}>
                          {new Date(order.scheduledDueDate).toLocaleDateString('vi-VN')}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={order.status} />
                    </TableCell>
                    <TableCell>
                      <PriorityBadge priority={order.priority} />
                    </TableCell>
                    <TableCell>
                      {order.technicianName || (
                        <span className="text-xs italic text-muted-foreground">Chưa gán</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {latestCl ? (
                        <StatusBadge status={latestCl.status} />
                      ) : (
                        <span className="text-xs text-muted-foreground">Chưa có</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      <CreateMaintenanceOrderModal
        isOpen={isCreateOpen}
        equipmentList={equipmentList}
        technicians={technicians}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(created) => {
          setIsCreateOpen(false);
          toast.success(`Đã tạo phiếu bảo trì ${created.orderCode}.`);
          loadOrders();
          if (created?.id) handleOpenDetail(created.id);
        }}
      />
    </div>
  );
};
