import React from 'react';
import {
  AlertCircle,
  Edit2,
  History,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import { EmptyState, FilterBar, KpiCard, SearchInput } from '../common';
import { FrequencyBadge, StatusBadge } from '../common/Badge';
import { TableSkeleton } from '../common/Skeleton';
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

interface MaintenanceScheduleTabProps {
  schedules: any[];
  loading: boolean;
  processingDue: boolean;
  search: string;
  statusFilter: string;
  frequencyFilter: string;
  overdueOnly: boolean;
  counts: { active: number; overdue: number; paused: number; draft: number };
  onSearchChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onFrequencyChange: (value: string) => void;
  onOverdueChange: (value: boolean) => void;
  onResetFilters: () => void;
  onProcessDue: () => void;
  onCreate: () => void;
  onEdit: (schedule: any) => void;
  onActivate: (schedule: any) => void;
  onGenerateWorkOrder: (schedule: any) => void;
  onPause: (schedule: any) => void;
  onViewHistory: (schedule: any) => void;
}

export const MaintenanceScheduleTab: React.FC<MaintenanceScheduleTabProps> = ({
  schedules,
  loading,
  processingDue,
  search,
  statusFilter,
  frequencyFilter,
  overdueOnly,
  counts,
  onSearchChange,
  onStatusChange,
  onFrequencyChange,
  onOverdueChange,
  onResetFilters,
  onProcessDue,
  onCreate,
  onEdit,
  onActivate,
  onGenerateWorkOrder,
  onPause,
  onViewHistory,
}) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      <KpiCard title="Đang chạy (ACTIVE)" value={counts.active} icon={PlayCircle} variant="success" />
      <KpiCard title="Cảnh báo quá hạn" value={counts.overdue} icon={AlertCircle} variant="danger" />
      <KpiCard title="Tạm dừng (PAUSED)" value={counts.paused} icon={PauseCircle} variant="warning" />
      <KpiCard title="Bản nháp (DRAFT)" value={counts.draft} icon={Edit2} variant="default" />
    </div>

    <FilterBar
      hasActiveFilters={Boolean(search || statusFilter || frequencyFilter || overdueOnly)}
      onReset={onResetFilters}
    >
      <div className="w-full sm:w-[240px]">
        <SearchInput placeholder="Tìm mã lịch, tên máy..." value={search} onChange={onSearchChange} />
      </div>
      <select
        className="form-select w-full sm:w-[170px]"
        value={statusFilter}
        onChange={(event) => onStatusChange(event.target.value)}
      >
        <option value="">Tất cả trạng thái</option>
        <option value="ACTIVE">Đang chạy</option>
        <option value="PAUSED">Tạm dừng</option>
        <option value="DRAFT">Bản nháp</option>
        <option value="COMPLETED">Đã hoàn thành</option>
        <option value="CANCELLED">Đã hủy</option>
      </select>
      <select
        className="form-select w-full sm:w-[160px]"
        value={frequencyFilter}
        onChange={(event) => onFrequencyChange(event.target.value)}
      >
        <option value="">Tất cả chu kỳ</option>
        <option value="DAILY">Hàng ngày</option>
        <option value="WEEKLY">Hàng tuần</option>
        <option value="MONTHLY">Hàng tháng</option>
        <option value="QUARTERLY">Hàng quý</option>
        <option value="YEARLY">Hàng năm</option>
        <option value="OPERATING_HOURS">Giờ vận hành</option>
      </select>
      <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-foreground">
        <input
          type="checkbox"
          checked={overdueOnly}
          onChange={(event) => onOverdueChange(event.target.checked)}
        />
        <span>Chỉ xem quá hạn</span>
      </label>

      <div className="flex items-center gap-2 ml-auto">
        <Button variant="outline" size="sm" disabled={processingDue} onClick={onProcessDue} className="gap-1.5">
          <RefreshCw className={cn('h-3.5 w-3.5', processingDue && 'animate-spin')} />
          {processingDue ? 'Đang quét...' : 'Quét lịch đến hạn'}
        </Button>
        <Button size="sm" onClick={onCreate} className="gap-1.5">
          <Plus className="h-4 w-4" /> Lập kế hoạch
        </Button>
      </div>
    </FilterBar>

    <Card className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead>Mã lịch</TableHead>
            <TableHead>Thiết bị</TableHead>
            <TableHead>Công việc bảo dưỡng</TableHead>
            <TableHead>Chu kỳ</TableHead>
            <TableHead>Hạn tiếp theo</TableHead>
            <TableHead>Kỹ thuật viên</TableHead>
            <TableHead>Trạng thái</TableHead>
            <TableHead className="text-center">Thao tác</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableSkeleton columns={8} rows={5} />
          ) : schedules.length === 0 ? (
            <EmptyState
              colSpan={8}
              compact
              minHeight={170}
              title="Chưa có kế hoạch bảo trì"
              action={{ label: 'Lập kế hoạch', onClick: onCreate, icon: Plus }}
            />
          ) : (
            schedules.map((schedule) => {
              const now = new Date();
              const nextDate = schedule.nextDueDate ? new Date(schedule.nextDueDate) : null;
              const leadTime = (schedule.leadTimeDays || 0) * 86_400_000;
              const overdue = schedule.status === 'ACTIVE' && nextDate && nextDate < now;
              const dueSoon =
                schedule.status === 'ACTIVE' &&
                nextDate &&
                nextDate >= now &&
                nextDate.getTime() <= now.getTime() + leadTime;

              return (
                <TableRow key={schedule.id}>
                  <TableCell className="font-mono text-xs font-semibold text-primary">
                    {schedule.scheduleCode}
                  </TableCell>
                  <TableCell className="font-medium">{schedule.equipment?.name || schedule.equipmentId}</TableCell>
                  <TableCell>
                    <div className="font-medium text-foreground">{schedule.title}</div>
                    {schedule.description && (
                      <div className="text-xs text-muted-foreground line-clamp-1">{schedule.description}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <FrequencyBadge frequency={schedule.frequencyType} interval={schedule.frequencyInterval} />
                  </TableCell>
                  <TableCell className="font-medium">
                    {schedule.frequencyType === 'OPERATING_HOURS' ? (
                      `${schedule.nextDueMeter} giờ (Hiện tại: ${schedule.equipment?.currentOperatingHours || 0})`
                    ) : nextDate ? (
                      <div className="flex items-center gap-1.5">
                        <span className={cn(overdue && 'text-destructive font-semibold')}>
                          {nextDate.toLocaleDateString('vi-VN')}
                        </span>
                        {overdue && <Badge variant="destructive" className="text-[10px]">Quá hạn</Badge>}
                        {dueSoon && <Badge variant="warning" className="text-[10px]">Sắp đến</Badge>}
                      </div>
                    ) : (
                      '---'
                    )}
                  </TableCell>
                  <TableCell>
                    {schedule.assignedTechnician?.name || (
                      <span className="text-xs italic text-muted-foreground">Chưa phân công</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={schedule.status} />
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-wrap items-center justify-center gap-1">
                      {schedule.status === 'DRAFT' && (
                        <>
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="Chỉnh sửa" onClick={() => onEdit(schedule)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" className="h-7 bg-emerald-600 text-white hover:bg-emerald-700 gap-1 px-2 text-xs" onClick={() => onActivate(schedule)}>
                            <PlayCircle className="h-3.5 w-3.5" /> Kích hoạt
                          </Button>
                        </>
                      )}
                      {schedule.status === 'ACTIVE' && (
                        <>
                          <Button size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => onGenerateWorkOrder(schedule)}>
                            <Wrench className="h-3.5 w-3.5" /> Sinh phiếu
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-amber-600" title="Tạm dừng" onClick={() => onPause(schedule)}>
                            <PauseCircle className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="Chỉnh sửa" onClick={() => onEdit(schedule)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                      {schedule.status === 'PAUSED' && (
                        <>
                          <Button size="sm" className="h-7 bg-emerald-600 text-white hover:bg-emerald-700 gap-1 px-2 text-xs" onClick={() => onActivate(schedule)}>
                            <PlayCircle className="h-3.5 w-3.5" /> Tiếp tục
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" title="Chỉnh sửa" onClick={() => onEdit(schedule)}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                      <Button variant="ghost" size="icon" className="h-7 w-7" title="Lịch sử thay đổi" onClick={() => onViewHistory(schedule)}>
                        <History className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </Card>
  </div>
);
