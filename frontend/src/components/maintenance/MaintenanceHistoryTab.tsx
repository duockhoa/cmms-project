import React from 'react';
import { CheckCircle, Clock, WalletCards } from 'lucide-react';
import { EmptyState, KpiCard } from '../common';
import { Pagination } from '../common/Pagination';
import { TableSkeleton } from '../common/Skeleton';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface MaintenanceHistoryTabProps {
  history: any[];
  loading: boolean;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  totalCost: number;
  totalHours: number;
  onPageChange: (page: number) => void;
}

export const MaintenanceHistoryTab: React.FC<MaintenanceHistoryTabProps> = ({
  history,
  loading,
  page,
  pageSize,
  total,
  totalPages,
  totalCost,
  totalHours,
  onPageChange,
}) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <KpiCard title="Tổng chi phí bảo trì" value={`${totalCost.toLocaleString('vi-VN')} ₫`} icon={WalletCards} variant="success" />
      <KpiCard title="Tổng thời gian bảo trì" value={`${Math.round(totalHours * 10) / 10} giờ`} icon={Clock} variant="info" />
      <KpiCard title="Số lần bảo trì hoàn thành" value={total} icon={CheckCircle} variant="primary" />
    </div>

    <Card className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead>Ngày hoàn thành</TableHead>
            <TableHead>Mã phiếu</TableHead>
            <TableHead>Thiết bị</TableHead>
            <TableHead>Nội dung công việc</TableHead>
            <TableHead>Kỹ thuật viên</TableHead>
            <TableHead>Thời gian</TableHead>
            <TableHead className="text-right">Chi phí</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableSkeleton columns={7} rows={5} />
          ) : history.length === 0 ? (
            <EmptyState colSpan={7} compact minHeight={160} title="Chưa có lịch sử bảo trì hoàn thành" />
          ) : (
            history.map((workOrder) => (
              <TableRow key={workOrder.id}>
                <TableCell>{new Date(workOrder.completedAt || workOrder.updatedAt).toLocaleDateString('vi-VN')}</TableCell>
                <TableCell className="font-mono text-xs font-semibold text-primary">{workOrder.orderCode}</TableCell>
                <TableCell className="font-medium">{workOrder.equipment?.name || '---'}</TableCell>
                <TableCell>{workOrder.title}</TableCell>
                <TableCell>{workOrder.technicianName || '---'}</TableCell>
                <TableCell>
                  {workOrder.actualEndDate && workOrder.actualStartDate
                    ? `${Math.round(((new Date(workOrder.actualEndDate).getTime() - new Date(workOrder.actualStartDate).getTime()) / 3_600_000) * 10) / 10} giờ`
                    : `${workOrder.actualHours || 2} giờ`}
                </TableCell>
                <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400">
                  {(workOrder.totalCost || 0).toLocaleString('vi-VN')} ₫
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Card>

    <Pagination
      currentPage={page}
      totalPages={totalPages}
      totalItems={total}
      pageSize={pageSize}
      itemName="phiếu bảo trì hoàn thành"
      onPageChange={onPageChange}
    />
  </div>
);
