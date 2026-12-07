import React from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutGrid,
  Package,
  Plus,
  Trash2,
  User,
  UserCheck,
  ClipboardCheck,
} from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../common/Badge';
import { WorkOrderDetailView } from '../common/WorkOrderDetailView';
import { CardListSkeleton, TableSkeleton } from '../common/Skeleton';
import { Pagination } from '../common/Pagination';
import { EmptyState, ExportButton, FilterBar, PageHeader, SearchInput } from '../common';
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

interface WorkOrdersContentProps {
  model: Record<string, any>;
}

export const WorkOrdersContent: React.FC<WorkOrdersContentProps> = ({ model }) => {
  const {
    workOrders,
    loading,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    handlerTeamFilter,
    setHandlerTeamFilter,
    onlyMyWork,
    setOnlyMyWork,
    departments,
    page,
    setPage,
    limit,
    total,
    totalPages,
    setIsAddOpen,
    setIsChecklistOpen,
    setSelectedChecklistWO,
    openMaterialModal,
    setIsQrScannerOpen,
    selectedDetailWoId,
    setSelectedDetailWoId,
    canDeleteWo,
    currentUser,
    loadData,
    exportWorkOrders,
    handleFilterChange,
    handleDeleteWo,
  } = model;

  if (selectedDetailWoId) {
    return (
      <div className="master-detail-container">
        <div className={cn('master-pane', selectedDetailWoId && 'has-selection')}>
          <div className="flex items-center justify-between border-b border-border bg-card px-3.5 py-2.5">
            <h2 className="text-sm font-semibold text-foreground">Danh sách phiếu</h2>
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1 px-2.5 text-xs"
              onClick={() => setSelectedDetailWoId(null)}
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Trở về
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto bg-muted/30 p-3 space-y-2">
            {loading ? (
              <CardListSkeleton count={5} />
            ) : workOrders.length === 0 ? (
              <EmptyState compact minHeight={140} title="Không có phiếu sửa chữa" />
            ) : (
              workOrders.map((wo: any) => {
                const isSelected = selectedDetailWoId === wo.id || selectedDetailWoId === wo.orderCode;
                return (
                  <div
                    key={wo.id}
                    onClick={() => setSelectedDetailWoId(wo.id)}
                    className={cn(
                      'cursor-pointer rounded-lg border p-3 transition-all space-y-1.5',
                      isSelected
                        ? 'border-primary bg-primary/5 shadow-sm'
                        : 'border-border bg-card hover:bg-accent/50'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-primary">
                        {wo.orderCode}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={wo.status} />
                        {canDeleteWo && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-destructive hover:text-destructive"
                            title="Xóa phiếu"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteWo(wo);
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="text-sm font-medium text-foreground line-clamp-1">{wo.title}</div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 truncate">
                        <LayoutGrid className="h-3 w-3 shrink-0" /> {wo.equipment?.name || '---'}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <User className="h-3 w-3" /> {wo.technicianName || 'Chưa phân công'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {total > 0 && (
            <div className="flex items-center justify-between border-t border-border bg-card px-3 py-2">
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs text-muted-foreground">
                Trang {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7"
                disabled={page === totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        <div className="detail-pane">
          <WorkOrderDetailView
            workOrderId={selectedDetailWoId}
            onStatusChangeSuccess={() => loadData()}
            currentUser={currentUser}
            onClose={() => setSelectedDetailWoId(null)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Phiếu sửa chữa"
        subtitle="Quản lý lệnh sửa chữa sự cố và vật tư liên quan"
        actions={(
          <>
            <ExportButton
              onExport={exportWorkOrders}
              filename={`Phieu_sua_chua_${new Date().toISOString().slice(0, 10)}.csv`}
              label="Xuất Excel"
            />
            <Button
              variant="outline"
              onClick={() => setIsQrScannerOpen(true)}
              className="gap-1.5 border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
            >
              <Camera className="h-4 w-4" /> Quét mã thiết bị
            </Button>
            <Button onClick={() => setIsAddOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Tạo phiếu mới
            </Button>
          </>
        )}
      />

      <FilterBar
        hasActiveFilters={Boolean(search || statusFilter !== 'ALL' || handlerTeamFilter || onlyMyWork)}
        onReset={() => {
          setSearch('');
          setStatusFilter('ALL');
          setHandlerTeamFilter('');
          setOnlyMyWork?.(false);
          setPage(1);
        }}
      >
        <div className="w-full sm:w-[280px]">
          <SearchInput
            placeholder="Tìm phiếu, thiết bị, kỹ thuật viên..."
            value={search}
            onChange={(value) => handleFilterChange(setSearch, value)}
          />
        </div>

        <select
          className="form-select w-full sm:w-[200px]"
          value={statusFilter}
          onChange={(e) => handleFilterChange(setStatusFilter, e.target.value)}
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING">Chờ phân công</option>
          <option value="ASSIGNED">Đã phân công</option>
          <option value="IN_PROGRESS">Đang thực hiện</option>
          <option value="ON_HOLD">Tạm dừng</option>
          <option value="COMPLETED">Chờ xưởng nghiệm thu</option>
          <option value="INSPECTION">Chờ QA nghiệm thu</option>
          <option value="VERIFIED">Đã nghiệm thu (QA)</option>
          <option value="CLOSED">Đã đóng</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>

        <select
          className="form-select w-full sm:w-[200px]"
          value={handlerTeamFilter}
          onChange={(e) => handleFilterChange(setHandlerTeamFilter, e.target.value)}
        >
          <option value="">Tất cả bộ phận</option>
          {departments.map((dept: string) => (
            <option key={dept} value={dept}>{dept}</option>
          ))}
        </select>

        {currentUser?.id && (
          <Button
            type="button"
            variant={onlyMyWork ? 'default' : 'outline'}
            size="sm"
            className="h-9 gap-1.5"
            onClick={() => {
              setOnlyMyWork?.(!onlyMyWork);
              setPage(1);
            }}
          >
            <UserCheck className="h-4 w-4" />
            {onlyMyWork ? 'Đang lọc: Việc của tôi' : 'Chỉ việc của tôi'}
          </Button>
        )}
      </FilterBar>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[125px]">Mã phiếu</TableHead>
              <TableHead>Tiêu đề sửa chữa</TableHead>
              <TableHead>Thiết bị</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Độ ưu tiên</TableHead>
              <TableHead>Kỹ thuật viên</TableHead>
              <TableHead className="text-center">Vật tư</TableHead>
              <TableHead className="text-center">Checklist</TableHead>
              <TableHead className="w-[130px] text-center">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableSkeleton columns={9} rows={6} />
            ) : workOrders.length === 0 ? (
              <EmptyState colSpan={9} compact minHeight={150} title="Không có phiếu sửa chữa phù hợp" />
            ) : (
              workOrders.map((wo: any) => (
                <TableRow key={wo.id}>
                  <TableCell
                    className="cursor-pointer font-mono text-xs font-semibold text-primary hover:underline"
                    onClick={() => setSelectedDetailWoId(wo.id)}
                  >
                    {wo.orderCode}
                  </TableCell>
                  <TableCell
                    className="cursor-pointer font-medium text-foreground"
                    onClick={() => setSelectedDetailWoId(wo.id)}
                  >
                    {wo.title}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{wo.equipment?.name || '---'}</TableCell>
                  <TableCell>
                    <StatusBadge status={wo.status} />
                  </TableCell>
                  <TableCell>
                    <PriorityBadge priority={wo.priority} />
                  </TableCell>
                  <TableCell>
                    {wo.technicianName ? (
                      <div className="flex flex-wrap items-center gap-1">
                        {wo.technicianName.split(',').map((name: string, i: number) => (
                          <Badge key={i} variant="secondary" className="gap-1 font-medium text-[11px]">
                            <User className="h-3 w-3 text-muted-foreground" /> {name.trim()}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs italic text-muted-foreground">Chưa phân công</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1 px-2 text-xs"
                      title="Quản lý vật tư"
                      onClick={() => openMaterialModal(wo)}
                    >
                      <Package className="h-3.5 w-3.5" /> ({wo.items?.length || 0})
                    </Button>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1 px-2 text-xs"
                      title="Thực thi Checklist"
                      onClick={() => {
                        setSelectedChecklistWO(wo);
                        setIsChecklistOpen(true);
                      }}
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" /> Checklist
                    </Button>
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="inline-flex items-center justify-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 gap-1 px-2.5 text-xs"
                        onClick={() => setSelectedDetailWoId(wo.id)}
                      >
                        <Eye className="h-3.5 w-3.5" /> Chi tiết
                      </Button>
                      {canDeleteWo && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          title="Xóa phiếu sửa chữa"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteWo(wo);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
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
        pageSize={limit}
        itemName="phiếu sửa chữa"
        onPageChange={setPage}
      />
    </div>
  );
};
