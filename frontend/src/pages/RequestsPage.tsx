import React from 'react';
import { PriorityBadge, StatusBadge } from '../components/common/Badge';
import { Plus, Cpu, Edit2, Trash2, Eye, Lock } from 'lucide-react';
import { RequestDetailView } from '../components/common/RequestDetailView';
import { TableSkeleton, CardListSkeleton } from '../components/common/Skeleton';
import { EmptyState, FilterBar, PageHeader, SearchInput } from '../components/common';
import { Pagination } from '../components/common/Pagination';
import { RequestDeleteModal } from '../components/requests/RequestDeleteModal';
import { RequestCreateModal } from '../components/requests/RequestCreateModal';
import { RequestEditModal } from '../components/requests/RequestEditModal';
import { useRequestsPage } from '../hooks/useRequestsPage';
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

export const RequestsPage: React.FC = () => {
  const {
    canEdit,
    canDelete,
    requests,
    equipmentList,
    users,
    currentUser,
    loading,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    page,
    setPage,
    limit,
    total,
    totalPages,
    selectedDetailReqId,
    setSelectedDetailReqId,
    isAddOpen,
    setIsAddOpen,
    showScanner,
    setShowScanner,
    formData,
    setFormData,
    functionalUnits,
    loadingUnits,
    handleQRScan,
    handleCreate,
    isEditOpen,
    setIsEditOpen,
    editingReq,
    setEditingReq,
    editFormData,
    setEditFormData,
    editFunctionalUnits,
    loadingEditUnits,
    isSubmittingEdit,
    openEditModal,
    handleUpdate,
    deleteConfirmReq,
    setDeleteConfirmReq,
    isDeleting,
    openDeleteConfirm,
    handleDelete,
    isReqLocked,
    loadData,
  } = useRequestsPage();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Yêu cầu sự cố"
        actions={(
          <Button onClick={() => setIsAddOpen(true)} className="gap-1.5">
            <Plus className="h-4 w-4" /> Báo sự cố mới
          </Button>
        )}
      />

      <FilterBar
        hasActiveFilters={statusFilter !== 'ALL' || Boolean(search)}
        onReset={() => {
          setStatusFilter('ALL');
          setSearch('');
          setPage(1);
        }}
      >
        <div className="w-full sm:w-[280px]">
          <SearchInput
            placeholder="Tìm mã sự cố, tiêu đề, thiết bị..."
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
          />
        </div>
        <select
          className="form-select w-full sm:w-[240px]"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING">Chờ phê duyệt</option>
          <option value="APPROVED">Đã duyệt (Đang sửa chữa)</option>
          <option value="CLOSED">Đã đóng</option>
          <option value="REJECTED">Đã từ chối</option>
          <option value="RETURNED">Đã trả lại</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>
      </FilterBar>

      <div className="master-detail-container">
        <div className={cn('master-pane', selectedDetailReqId && 'has-selection')}>
          {selectedDetailReqId ? (
            <div className="flex-1 overflow-y-auto bg-muted/30 p-3 space-y-2">
              {loading ? (
                <CardListSkeleton count={5} />
              ) : requests.length === 0 ? (
                <EmptyState compact minHeight={160} title="Không có yêu cầu sự cố" />
              ) : (
                requests.map((req) => {
                  const isSelected = selectedDetailReqId === req.id || selectedDetailReqId === req.requestCode;
                  const locked = isReqLocked(req);
                  return (
                    <div
                      key={req.id}
                      onClick={() => setSelectedDetailReqId(req.id)}
                      className={cn(
                        'cursor-pointer rounded-lg border p-3 transition-all',
                        isSelected
                          ? 'border-primary bg-primary/5 shadow-sm'
                          : 'border-border bg-card hover:bg-accent/50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {req.requestCode}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={req.status} />
                          {locked ? (
                            <Badge variant="secondary" className="gap-1 text-[10px] px-1.5 py-0">
                              <Lock className="h-2.5 w-2.5" /> Khóa
                            </Badge>
                          ) : (
                            canEdit && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6 text-amber-600 hover:text-amber-700"
                                title="Chỉnh sửa"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(req);
                                }}
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                            )
                          )}
                          {canDelete && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              title="Xóa"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDeleteConfirm(req);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                      <div className="text-sm font-medium text-foreground line-clamp-1">{req.title}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        Thiết bị: {req.equipment?.code || '---'}
                        {req.functionalUnit && (
                          <span className="ml-1.5 font-medium text-primary">
                            • Cụm: {req.functionalUnit.name}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <Card className="overflow-hidden border-0 shadow-none rounded-none">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-[130px]">Mã yêu cầu</TableHead>
                    <TableHead>Thiết bị sự cố</TableHead>
                    <TableHead>Mô tả / Tiêu đề</TableHead>
                    <TableHead>Người báo</TableHead>
                    <TableHead>Ưu tiên</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="w-[130px] text-center">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableSkeleton columns={7} rows={6} />
                  ) : requests.length === 0 ? (
                    <EmptyState colSpan={7} compact minHeight={160} title="Không có yêu cầu sự cố phù hợp" />
                  ) : (
                    requests.map((req) => {
                      const locked = isReqLocked(req);
                      return (
                        <TableRow
                          key={req.id}
                          onClick={() => setSelectedDetailReqId(req.id)}
                          className="cursor-pointer"
                        >
                          <TableCell className="font-mono text-xs font-semibold text-foreground">
                            {req.requestCode}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-foreground">{req.equipment?.name || '---'}</div>
                            {req.functionalUnit ? (
                              <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-primary">
                                <Cpu className="h-3 w-3" />
                                <span>
                                  Cụm: {req.functionalUnit.name}{' '}
                                  {req.functionalUnit.code ? `(${req.functionalUnit.code})` : ''}
                                </span>
                              </div>
                            ) : (
                              <div className="mt-0.5 text-[11px] text-muted-foreground">Toàn bộ thiết bị</div>
                            )}
                          </TableCell>
                          <TableCell className="max-w-[320px]">
                            <div className="font-medium text-foreground line-clamp-1">{req.title}</div>
                            <div className="text-xs text-muted-foreground line-clamp-1">{req.description}</div>
                            {req.status === 'RETURNED' && req.returnedReason && (
                              <div className="mt-1 rounded border-l-2 border-destructive bg-destructive/10 px-2 py-1 text-[11px] text-destructive">
                                <strong>Lý do trả lại:</strong> {req.returnedReason}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm text-foreground">{req.reporterName}</div>
                            <div className="text-[11px] text-muted-foreground">{req.department}</div>
                          </TableCell>
                          <TableCell>
                            <PriorityBadge priority={req.priority} />
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={req.status} />
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="inline-flex items-center justify-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-primary"
                                title="Xem chi tiết"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedDetailReqId(req.id);
                                }}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>

                              {locked ? (
                                <Badge variant="secondary" className="gap-1 text-[11px] font-normal">
                                  <Lock className="h-3 w-3" /> Khóa
                                </Badge>
                              ) : (
                                canEdit && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-amber-600 hover:text-amber-700"
                                    title="Chỉnh sửa yêu cầu"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openEditModal(req);
                                    }}
                                  >
                                    <Edit2 className="h-4 w-4" />
                                  </Button>
                                )
                              )}

                              {canDelete && (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                  title="Xóa yêu cầu sự cố"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openDeleteConfirm(req);
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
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
          )}
          {!selectedDetailReqId && (
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={total}
              pageSize={limit}
              itemName="báo cáo sự cố"
              onPageChange={setPage}
            />
          )}
        </div>

        {selectedDetailReqId && (
          <div className="detail-pane">
            <RequestDetailView
              requestId={selectedDetailReqId}
              users={users}
              currentUser={currentUser}
              onActionSuccess={() => {
                loadData();
              }}
              onClose={() => setSelectedDetailReqId(null)}
              onEdit={
                canEdit &&
                !isReqLocked(requests.find((r) => r.id === selectedDetailReqId || r.requestCode === selectedDetailReqId))
                  ? openEditModal
                  : undefined
              }
              onDelete={
                canDelete &&
                !isReqLocked(requests.find((r) => r.id === selectedDetailReqId || r.requestCode === selectedDetailReqId))
                  ? openDeleteConfirm
                  : undefined
              }
            />
          </div>
        )}
      </div>

      <RequestCreateModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        formData={formData}
        setFormData={setFormData}
        equipmentList={equipmentList}
        functionalUnits={functionalUnits}
        loadingUnits={loadingUnits}
        showScanner={showScanner}
        setShowScanner={setShowScanner}
        onQRScan={handleQRScan}
        onSubmit={handleCreate}
      />

      <RequestEditModal
        isOpen={isEditOpen}
        onClose={() => {
          setIsEditOpen(false);
          setEditingReq(null);
        }}
        editingReq={editingReq}
        editFormData={editFormData}
        setEditFormData={setEditFormData}
        equipmentList={equipmentList}
        editFunctionalUnits={editFunctionalUnits}
        loadingEditUnits={loadingEditUnits}
        isSubmittingEdit={isSubmittingEdit}
        onSubmit={handleUpdate}
      />

      <RequestDeleteModal
        request={deleteConfirmReq}
        locked={isReqLocked(deleteConfirmReq)}
        deleting={isDeleting}
        onClose={() => setDeleteConfirmReq(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
};
