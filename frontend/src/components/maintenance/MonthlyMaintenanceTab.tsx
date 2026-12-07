import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  PlayCircle,
  FileText,
  RefreshCw,
  Ban,
  Loader2,
  ClipboardCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import { TableSkeleton } from '../common/Skeleton';
import { EmptyState, FilterBar, KpiCard, SearchInput } from '../common';
import { PriorityBadge } from '../common/Badge';
import { Modal } from '../common/Modal';
import { usePermissions } from '../../hooks/usePermissions';
import { CreateAdHocMaintenanceModal } from './CreateAdHocMaintenanceModal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

interface MonthlyMaintenanceTabProps {
  equipmentList: any[];
  technicians: any[];
  checklistTemplates: any[];
  onRefreshHistory?: () => void;
}

interface MaintenanceItem {
  id: string;
  sourceType: 'SCHEDULED' | 'ADHOC';
  code: string;
  title: string;
  description?: string;
  equipmentId: string;
  equipmentName: string;
  equipmentCode: string;
  location?: string;
  scheduledDate: Date;
  dateStr: string;
  dayOfMonth: number;
  priority: string;
  technicianName?: string;
  technicianId?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE' | 'READY_TO_GENERATE' | 'CANCELLED';
  statusText: string;
  workOrderId?: string;
  workOrderCode?: string;
  scheduleId?: string;
  scheduleVersion?: number;
  isOverdue: boolean;
}

export const MonthlyMaintenanceTab: React.FC<MonthlyMaintenanceTabProps> = ({
  equipmentList,
  technicians,
  checklistTemplates,
  onRefreshHistory,
}) => {
  const navigate = useNavigate();
  const toast = useToast();

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);

  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [workOrders, setWorkOrders] = useState<any[]>([]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'SCHEDULED' | 'ADHOC'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [technicianFilter, setTechnicianFilter] = useState<string>('ALL');

  const { can, isAdmin } = usePermissions();
  const canCancelWorkOrder = isAdmin || can('maintenance_orders:cancel') || can('ALL') || can('*');
  const [cancelModalItem, setCancelModalItem] = useState<MaintenanceItem | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  const [isAdHocModalOpen, setIsAdHocModalOpen] = useState(false);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((prev) => prev - 1);
    } else {
      setSelectedMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((prev) => prev + 1);
    } else {
      setSelectedMonth((prev) => prev + 1);
    }
  };

  const handleToday = () => {
    setSelectedYear(now.getFullYear());
    setSelectedMonth(now.getMonth() + 1);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [schRes, woRes] = await Promise.all([
        api.getSchedules().catch(() => []),
        api.getMaintenanceOrders({ status: 'ALL' }).catch(() => []),
      ]);

      setSchedules(Array.isArray(schRes) ? schRes : schRes?.data || []);
      setWorkOrders(Array.isArray(woRes) ? woRes : woRes?.data || []);
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const monthlyItems = useMemo<MaintenanceItem[]>(() => {
    const items: MaintenanceItem[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const monthStart = new Date(selectedYear, selectedMonth - 1, 1, 0, 0, 0);
    const monthEnd = new Date(selectedYear, selectedMonth, 0, 23, 59, 59);

    workOrders.forEach((wo) => {
      const isPreventiveOrAdHoc = Boolean(wo.scheduleId) || !wo.requestId;
      if (!isPreventiveOrAdHoc) return;

      const dateField = wo.plannedStartDate || wo.scheduledDueDate || wo.createdAt;
      if (!dateField) return;

      const itemDate = new Date(dateField);
      if (itemDate < monthStart || itemDate > monthEnd) return;

      if (wo.status === 'CANCELLED') {
        items.push({
          id: `wo-${wo.id}`,
          sourceType: wo.scheduleId ? 'SCHEDULED' : 'ADHOC',
          code: wo.orderCode,
          title: wo.title,
          description: wo.description,
          equipmentId: wo.equipmentId,
          equipmentName: wo.equipment?.name || '---',
          equipmentCode: wo.equipment?.code || '---',
          location: wo.equipment?.location,
          scheduledDate: itemDate,
          dateStr: itemDate.toLocaleDateString('vi-VN'),
          dayOfMonth: itemDate.getDate(),
          priority: wo.priority || 'MEDIUM',
          technicianName: wo.technicianName || wo.assignedTechnician?.name,
          technicianId: wo.assignedTechnicianId || wo.assignedTechnician?.id,
          status: 'CANCELLED',
          statusText: 'Đã hủy',
          workOrderId: wo.id,
          workOrderCode: wo.orderCode,
          scheduleId: wo.scheduleId,
          isOverdue: false,
        });
        return;
      }

      const isCompleted = ['COMPLETED', 'VERIFIED', 'CLOSED'].includes(wo.status);
      const isInProgress = wo.status === 'IN_PROGRESS';
      const isOverdue = !isCompleted && itemDate < today;

      let status: MaintenanceItem['status'] = 'PENDING';
      let statusText = 'Chờ thực hiện';

      if (isCompleted) {
        status = 'COMPLETED';
        statusText = 'Đã hoàn thành';
      } else if (isInProgress) {
        status = 'IN_PROGRESS';
        statusText = 'Đang thực hiện';
      } else if (isOverdue) {
        status = 'OVERDUE';
        statusText = 'Quá hạn';
      }

      items.push({
        id: `wo-${wo.id}`,
        sourceType: wo.scheduleId ? 'SCHEDULED' : 'ADHOC',
        code: wo.orderCode,
        title: wo.title,
        description: wo.description,
        equipmentId: wo.equipmentId,
        equipmentName: wo.equipment?.name || '---',
        equipmentCode: wo.equipment?.code || '---',
        location: wo.equipment?.location,
        scheduledDate: itemDate,
        dateStr: itemDate.toLocaleDateString('vi-VN'),
        dayOfMonth: itemDate.getDate(),
        priority: wo.priority || 'MEDIUM',
        technicianName: wo.technicianName || wo.assignedTechnician?.name,
        technicianId: wo.assignedTechnicianId || wo.assignedTechnician?.id,
        status,
        statusText,
        workOrderId: wo.id,
        workOrderCode: wo.orderCode,
        scheduleId: wo.scheduleId,
        isOverdue,
      });
    });

    schedules.forEach((sch) => {
      if (sch.status === 'CANCELLED' || sch.status === 'COMPLETED') return;

      if (sch.nextDueDate) {
        const dueDate = new Date(sch.nextDueDate);
        if (dueDate >= monthStart && dueDate <= monthEnd) {
          const alreadyHasWO = items.some(
            (it) => it.scheduleId === sch.id && Math.abs(it.scheduledDate.getTime() - dueDate.getTime()) < 86400000
          );

          if (!alreadyHasWO) {
            const isOverdue = dueDate < today;
            items.push({
              id: `sch-${sch.id}`,
              sourceType: 'SCHEDULED',
              code: sch.scheduleCode,
              title: sch.title,
              description: sch.description,
              equipmentId: sch.equipmentId,
              equipmentName: sch.equipment?.name || '---',
              equipmentCode: sch.equipment?.code || '---',
              location: sch.equipment?.location,
              scheduledDate: dueDate,
              dateStr: dueDate.toLocaleDateString('vi-VN'),
              dayOfMonth: dueDate.getDate(),
              priority: sch.defaultPriority || 'MEDIUM',
              technicianName: sch.assignedTechnician?.name,
              technicianId: sch.assignedTechnicianId || sch.assignedTechnician?.id,
              status: isOverdue ? 'OVERDUE' : 'READY_TO_GENERATE',
              statusText: isOverdue ? 'Quá hạn (Chưa sinh phiếu)' : 'Đến hạn (Chờ sinh phiếu)',
              scheduleId: sch.id,
              scheduleVersion: sch.version,
              isOverdue,
            });
          }
        }
      }
    });

    return items.sort((a, b) => a.scheduledDate.getTime() - b.scheduledDate.getTime());
  }, [workOrders, schedules, selectedYear, selectedMonth]);

  const filteredItems = useMemo(() => {
    return monthlyItems.filter((item) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          item.title?.toLowerCase().includes(q) ||
          item.code?.toLowerCase().includes(q) ||
          item.equipmentName?.toLowerCase().includes(q) ||
          item.equipmentCode?.toLowerCase().includes(q) ||
          item.technicianName?.toLowerCase().includes(q);
        if (!match) return false;
      }

      if (typeFilter !== 'ALL' && item.sourceType !== typeFilter) return false;

      if (statusFilter === 'ALL') {
        if (item.status === 'CANCELLED') return false;
      } else if (statusFilter === 'CANCELLED') {
        if (item.status !== 'CANCELLED') return false;
      } else {
        if (item.status === 'CANCELLED') return false;
        if (statusFilter === 'OVERDUE' && !item.isOverdue) return false;
        if (statusFilter === 'COMPLETED' && item.status !== 'COMPLETED') return false;
        if (statusFilter === 'IN_PROGRESS' && item.status !== 'IN_PROGRESS') return false;
        if (statusFilter === 'PENDING' && !['PENDING', 'READY_TO_GENERATE'].includes(item.status)) return false;
      }

      if (technicianFilter !== 'ALL') {
        if (technicianFilter === 'UNASSIGNED') {
          if (item.technicianId || item.technicianName) return false;
        } else if (item.technicianId !== technicianFilter) {
          return false;
        }
      }

      return true;
    });
  }, [monthlyItems, search, typeFilter, statusFilter, technicianFilter]);

  const stats = useMemo(() => {
    const activeItems = monthlyItems.filter((i) => i.status !== 'CANCELLED');
    const total = activeItems.length;
    const completed = activeItems.filter((i) => i.status === 'COMPLETED').length;
    const inProgress = activeItems.filter((i) => i.status === 'IN_PROGRESS').length;
    const pending = activeItems.filter((i) => i.status === 'PENDING' || i.status === 'READY_TO_GENERATE').length;
    const overdue = activeItems.filter((i) => i.isOverdue).length;
    return { total, completed, inProgress, pending, overdue };
  }, [monthlyItems]);

  const handleGenerateWorkOrder = async (item: MaintenanceItem) => {
    if (!item.scheduleId) return;
    setGeneratingId(item.id);
    try {
      const activeTechId = technicians[0]?.id;
      const res = await api.generateWorkOrderFromSchedule(item.scheduleId, {
        actedById: activeTechId,
        expectedVersion: item.scheduleVersion,
      });
      toast.success('Sinh phiếu thành công', `Đã sinh phiếu bảo trì ${res?.orderCode || ''}.`);
      loadData();
      if (onRefreshHistory) onRefreshHistory();
    } catch (err: any) {
      toast.error('Lỗi sinh phiếu', err.message || 'Không thể sinh phiếu bảo trì');
    } finally {
      setGeneratingId(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelModalItem || !cancelModalItem.workOrderId) return;
    if (!cancelReason.trim()) {
      toast.error('Lỗi', 'Vui lòng nhập lý do hủy.');
      return;
    }
    try {
      setIsCancelling(true);
      const targetWo = workOrders.find((w) => w.id === cancelModalItem.workOrderId);
      await api.cancelMaintenanceOrder(cancelModalItem.workOrderId, cancelReason.trim(), targetWo?.version || 1);
      toast.success('Thành công', `Đã hủy lịch bảo trì ${cancelModalItem.code}.`);
      setCancelModalItem(null);
      setCancelReason('');
      loadData();
      if (onRefreshHistory) onRefreshHistory();
    } catch (err: any) {
      toast.error('Lỗi hủy lịch bảo trì', err.message);
    } finally {
      setIsCancelling(false);
    }
  };

  const renderStatusBadge = (item: MaintenanceItem) => {
    if (item.status === 'CANCELLED') return <Badge variant="destructive">Đã hủy</Badge>;
    if (item.status === 'COMPLETED') return <Badge variant="success">Đã hoàn thành</Badge>;
    if (item.status === 'IN_PROGRESS') return <Badge variant="info">Đang thực hiện</Badge>;
    if (item.status === 'OVERDUE') return <Badge variant="destructive">Quá hạn</Badge>;
    if (item.status === 'READY_TO_GENERATE') return <Badge variant="warning">Đến hạn</Badge>;
    return <Badge variant="secondary">Chờ thực hiện</Badge>;
  };

  const isCurrentMonth = selectedMonth === now.getMonth() + 1 && selectedYear === now.getFullYear();

  return (
    <div className="space-y-4">
      {/* Month Navigator & Create Button */}
      <Card>
        <CardContent className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1">
              <Button variant="outline" size="icon" className="h-8 w-8" onClick={handlePrevMonth} title="Tháng trước">
                <ChevronLeft className="h-4 w-4" />
              </Button>

              <div className="flex min-w-[165px] items-center justify-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-1.5 text-sm font-semibold text-foreground">
                <Calendar className="h-4 w-4 text-primary" />
                <span>
                  Tháng {selectedMonth < 10 ? `0${selectedMonth}` : selectedMonth} / {selectedYear}
                </span>
              </div>

              <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleNextMonth} title="Tháng sau">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            {!isCurrentMonth && (
              <Button variant="ghost" size="sm" className="h-8 text-xs text-primary" onClick={handleToday}>
                Về tháng hiện tại
              </Button>
            )}

            <Button variant="outline" size="icon" className="h-8 w-8" onClick={loadData} disabled={loading} title="Làm mới">
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            </Button>
          </div>

          <Button onClick={() => setIsAdHocModalOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Tạo lịch bảo trì
          </Button>
        </CardContent>
      </Card>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <KpiCard title="Tổng việc tháng" value={stats.total} icon={ClipboardCheck} variant="primary" />
        <KpiCard title="Đã hoàn thành" value={stats.completed} icon={CheckCircle2} variant="success" />
        <KpiCard title="Đang thực hiện" value={stats.inProgress} icon={PlayCircle} variant="info" />
        <KpiCard title="Chờ thực hiện" value={stats.pending} icon={Clock} variant="warning" />
        <KpiCard title="Quá hạn" value={stats.overdue} icon={AlertTriangle} variant="danger" />
      </div>

      {/* Filter Bar */}
      <FilterBar
        hasActiveFilters={Boolean(search || typeFilter !== 'ALL' || statusFilter !== 'ALL' || technicianFilter !== 'ALL')}
        onReset={() => {
          setSearch('');
          setTypeFilter('ALL');
          setStatusFilter('ALL');
          setTechnicianFilter('ALL');
        }}
      >
        <div className="w-full sm:w-[260px]">
          <SearchInput
            placeholder="Tìm thiết bị, mã, nội dung..."
            value={search}
            onChange={setSearch}
          />
        </div>

        <select
          className="form-select w-full sm:w-[165px]"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
        >
          <option value="ALL">Tất cả nguồn</option>
          <option value="SCHEDULED">Định kỳ (Kế hoạch)</option>
          <option value="ADHOC">Đột xuất</option>
        </select>

        <select
          className="form-select w-full sm:w-[165px]"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING">Chờ thực hiện</option>
          <option value="IN_PROGRESS">Đang thực hiện</option>
          <option value="COMPLETED">Đã hoàn thành</option>
          <option value="OVERDUE">Quá hạn</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>

        <select
          className="form-select w-full sm:w-[175px]"
          value={technicianFilter}
          onChange={(e) => setTechnicianFilter(e.target.value)}
        >
          <option value="ALL">Tất cả KTV</option>
          <option value="UNASSIGNED">Chưa phân công</option>
          {technicians.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </FilterBar>

      {/* Main Table */}
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[110px]">Ngày</TableHead>
              <TableHead className="w-[125px]">Mã</TableHead>
              <TableHead>Thiết bị</TableHead>
              <TableHead>Nội dung bảo trì</TableHead>
              <TableHead>Phân loại</TableHead>
              <TableHead>Kỹ thuật viên</TableHead>
              <TableHead>Ưu tiên</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="w-[150px] text-center">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableSkeleton columns={9} rows={6} />
            ) : filteredItems.length === 0 ? (
              <EmptyState
                colSpan={9}
                compact
                minHeight={180}
                title={`Không có lịch bảo trì trong Tháng ${selectedMonth < 10 ? `0${selectedMonth}` : selectedMonth}/${selectedYear}`}
                action={{
                  label: 'Tạo lịch bảo trì',
                  onClick: () => setIsAdHocModalOpen(true),
                  icon: Plus,
                }}
              />
            ) : (
              filteredItems.map((item) => {
                const isGenerating = generatingId === item.id;
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className={cn('font-semibold', item.isOverdue ? 'text-destructive' : 'text-foreground')}>
                        {item.dateStr}
                      </div>
                      <div className="text-[11px] text-muted-foreground">Ngày {item.dayOfMonth}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-primary">
                      {item.code}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{item.equipmentName}</div>
                      <div className="text-xs text-muted-foreground">
                        {item.equipmentCode} {item.location ? `• ${item.location}` : ''}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <div className="font-medium text-foreground line-clamp-1">{item.title}</div>
                      {item.description && (
                        <div className="text-xs text-muted-foreground line-clamp-1">{item.description}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.sourceType === 'SCHEDULED' ? (
                        <Badge variant="info">Định kỳ</Badge>
                      ) : (
                        <Badge variant="secondary">Đột xuất</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.technicianName ? (
                        <span className="font-medium text-foreground">{item.technicianName}</span>
                      ) : (
                        <span className="text-xs italic text-muted-foreground">Chưa phân công</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <PriorityBadge priority={item.priority} />
                    </TableCell>
                    <TableCell>{renderStatusBadge(item)}</TableCell>
                    <TableCell className="text-center">
                      {item.workOrderId ? (
                        <div className="inline-flex items-center justify-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 px-2.5 text-xs"
                            onClick={() => navigate(`/maintenance-orders?id=${item.workOrderId}`)}
                          >
                            <FileText className="h-3.5 w-3.5 text-primary" /> Xem phiếu
                          </Button>
                          {item.status !== 'CANCELLED' && item.status !== 'COMPLETED' && canCancelWorkOrder && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              title="Hủy lịch"
                              onClick={() => {
                                setCancelModalItem(item);
                                setCancelReason('');
                              }}
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          className="h-7 gap-1 px-2.5 text-xs"
                          onClick={() => handleGenerateWorkOrder(item)}
                          disabled={isGenerating}
                        >
                          {isGenerating ? (
                            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <PlayCircle className="h-3.5 w-3.5" />
                          )}
                          Sinh phiếu
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      <CreateAdHocMaintenanceModal
        isOpen={isAdHocModalOpen}
        onClose={() => setIsAdHocModalOpen(false)}
        onSuccess={() => {
          loadData();
          if (onRefreshHistory) onRefreshHistory();
        }}
        equipmentList={equipmentList}
        technicians={technicians}
        checklistTemplates={checklistTemplates}
        defaultDate={`${selectedYear}-${selectedMonth < 10 ? `0${selectedMonth}` : selectedMonth}-01`}
      />

      {cancelModalItem && (
        <Modal
          isOpen={Boolean(cancelModalItem)}
          onClose={() => {
            setCancelModalItem(null);
            setCancelReason('');
          }}
          title={`Hủy lịch bảo trì ${cancelModalItem.code}`}
          maxWidth="460px"
        >
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">
              Thiết bị: <strong className="text-foreground">{cancelModalItem.equipmentName}</strong> — {cancelModalItem.title}
            </p>
            <div className="space-y-1.5">
              <Label>Lý do hủy <span className="text-destructive">*</span></Label>
              <Textarea
                rows={3}
                placeholder="Nhập lý do hủy lịch bảo trì..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="modal-footer pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCancelModalItem(null);
                  setCancelReason('');
                }}
                disabled={isCancelling}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmCancel}
                disabled={isCancelling || !cancelReason.trim()}
              >
                {isCancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
