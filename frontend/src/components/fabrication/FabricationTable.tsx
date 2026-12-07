import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, Trash2, User } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../common/Badge';
import { TableSkeleton } from '../common/Skeleton';
import { EmptyState } from '../common';
import { FabricationJobItem } from '../../hooks/useFabricationPage';
import { usePermissions } from '../../hooks/usePermissions';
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

interface FabricationTableProps {
  jobs: FabricationJobItem[];
  loading: boolean;
  onSelectJob?: (job: FabricationJobItem) => void;
  onDeleteJob: (id: string) => void;
}

export const FabricationTable: React.FC<FabricationTableProps> = ({
  jobs,
  loading,
  onSelectJob,
  onDeleteJob,
}) => {
  const navigate = useNavigate();
  const { can, isAdmin } = usePermissions();
  const canDelete = isAdmin || can('fabrication:delete');

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'FABRICATION':
        return 'Gia công chi tiết';
      case 'NEW_MAKING':
        return 'Chế tạo mới';
      case 'MODIFICATION':
        return 'Cải tiến / Kaizen';
      case 'INSTALLATION':
        return 'Lắp đặt & Di dời';
      case 'INFRASTRUCTURE':
        return 'Hạ tầng xưởng';
      default:
        return 'Khác';
    }
  };

  const getCategoryVariant = (cat: string): 'info' | 'success' | 'warning' | 'secondary' => {
    switch (cat) {
      case 'FABRICATION':
        return 'info';
      case 'NEW_MAKING':
        return 'success';
      case 'INSTALLATION':
        return 'warning';
      default:
        return 'secondary';
    }
  };

  const handleRowClick = (job: FabricationJobItem) => {
    if (onSelectJob) {
      onSelectJob(job);
    } else {
      navigate(`/fabrication/${job.id}`);
    }
  };

  return (
    <Card className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-[120px]">Mã phiếu</TableHead>
            <TableHead>Tên công việc / Sản phẩm</TableHead>
            <TableHead>Phân loại</TableHead>
            <TableHead>Khu vực / Bộ phận</TableHead>
            <TableHead>Hạn hoàn thành</TableHead>
            <TableHead>Giờ công</TableHead>
            <TableHead className="text-right">Vật tư</TableHead>
            <TableHead>Trạng thái</TableHead>
            <TableHead className="w-[115px] text-center">Thao tác</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableSkeleton columns={9} rows={5} />
          ) : jobs.length === 0 ? (
            <EmptyState
              colSpan={9}
              compact
              minHeight={160}
              title="Chưa có công việc gia công hoặc chế tạo nào"
              description="Bấm 'Tạo công việc' để phân công trực tiếp cho đội cơ điện"
            />
          ) : (
            jobs.map((job) => {
              let supportersCount = 0;
              try {
                const sup = job.supporterIds
                  ? typeof job.supporterIds === 'string'
                    ? JSON.parse(job.supporterIds)
                    : job.supporterIds
                  : [];
                if (Array.isArray(sup)) supportersCount = sup.length;
              } catch {
                supportersCount = 0;
              }

              return (
                <TableRow key={job.id} className="cursor-pointer" onClick={() => handleRowClick(job)}>
                  <TableCell>
                    <div className="font-mono text-xs font-semibold text-primary hover:underline">
                      {job.orderCode}
                    </div>
                    <div className="mt-1">
                      <PriorityBadge priority={job.priority} />
                    </div>
                  </TableCell>

                  <TableCell className="max-w-[280px]">
                    <div className="font-medium text-foreground line-clamp-1">{job.title}</div>
                    <div className="text-xs text-muted-foreground line-clamp-1">{job.description}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                      {job.equipment && (
                        <span className="font-medium text-primary">Máy: {job.equipment.name}</span>
                      )}
                      {job.assignedTechnician && (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <User className="h-3 w-3" />
                          <strong className="text-foreground">{job.assignedTechnician.name}</strong>
                          {supportersCount > 0 && (
                            <Badge variant="info" className="text-[10px] px-1.5 py-0">
                              +{supportersCount}
                            </Badge>
                          )}
                        </span>
                      )}
                    </div>
                  </TableCell>

                  <TableCell>
                    <Badge variant={getCategoryVariant(job.category)}>
                      {getCategoryLabel(job.category)}
                    </Badge>
                  </TableCell>

                  <TableCell className="text-xs">
                    <div className="font-medium text-foreground">{job.location || 'Chưa định vị'}</div>
                    <div className="text-muted-foreground">{job.targetDepartment || 'Toàn xưởng'}</div>
                  </TableCell>

                  <TableCell className="text-xs font-medium text-foreground">
                    {job.plannedEndDate
                      ? new Date(job.plannedEndDate).toLocaleDateString('vi-VN')
                      : '---'}
                  </TableCell>

                  <TableCell className="text-xs">
                    <div>
                      TT: <strong className="text-primary">{job.actualHours || 0}h</strong>
                    </div>
                    <div className="text-muted-foreground">DK: {job.estimatedHours || 0}h</div>
                  </TableCell>

                  <TableCell className="text-right text-xs font-semibold text-teal-700 dark:text-teal-400">
                    {job.totalCost ? `${job.totalCost.toLocaleString('vi-VN')} đ` : '0 đ'}
                  </TableCell>

                  <TableCell>
                    <StatusBadge status={job.status} />
                  </TableCell>

                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                    <div className="inline-flex items-center justify-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs"
                        onClick={() => handleRowClick(job)}
                      >
                        <Eye className="h-3.5 w-3.5" /> Chi tiết
                      </Button>
                      {canDelete && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => onDeleteJob(job.id)}
                          title="Xóa phiếu"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </Card>
  );
};
