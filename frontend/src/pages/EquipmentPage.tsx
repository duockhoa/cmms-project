import React, { Suspense, useState } from 'react';
import { useParams } from 'react-router-dom';
import { StatusBadge } from '../components/common/Badge';
import {
  Plus,
  MoreHorizontal,
  Eye,
  Trash2,
  Edit,
  Printer,
  CheckSquare,
  FileSpreadsheet,
  Layers,
} from 'lucide-react';
import { EquipmentDetailPage } from './EquipmentDetailPage';
import { EquipmentFormModal } from '../components/equipment/EquipmentFormModal';
import { TableSkeleton } from '../components/common/Skeleton';
import { Pagination } from '../components/common/Pagination';
import { EmptyState, ExportButton, FilterBar, PageHeader, SearchInput } from '../components/common';
import { useEquipmentPage } from '../hooks/useEquipmentPage';
import { usePermissions } from '../hooks/usePermissions';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const EquipmentImportModal = React.lazy(() =>
  import('../components/equipment/EquipmentImportModal').then((m) => ({ default: m.EquipmentImportModal }))
);
const FunctionalUnitImportModal = React.lazy(() =>
  import('../components/equipment/FunctionalUnitImportModal').then((m) => ({ default: m.FunctionalUnitImportModal }))
);

export const EquipmentPage: React.FC = () => {
  const { can } = usePermissions();
  const { id } = useParams<{ id: string }>();
  const {
    navigate,
    equipment,
    loading,
    total,
    totalPages,
    search,
    setSearch,
    categoryFilter,
    setCategoryFilter,
    departmentFilter,
    setDepartmentFilter,
    statusFilter,
    setStatusFilter,
    categoriesList,
    departmentsList,
    hasActiveFilter,
    handleFilterChange,
    page,
    setPage,
    limit,
    selectedIds,
    setSelectedIds,
    isSelectAllTotal,
    setIsSelectAllTotal,
    isAllPageSelected,
    toggleSelectOne,
    toggleSelectAll,
    isPrintingAll,
    handlePrintAll,
    handlePrintSelected,
    handlePrintSingle,
    equipmentModal,
    exportEquipment,
    handleFormSubmit,
    handleDelete,
    loadEquipment,
  } = useEquipmentPage();

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isUnitImportModalOpen, setIsUnitImportModalOpen] = useState(false);

  if (id) {
    return <EquipmentDetailPage item={{ id }} onBack={() => navigate('/equipment')} />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Quản lý thiết bị"
        actions={(
          <div className="flex flex-wrap items-center gap-2">
            <ExportButton
              onExport={exportEquipment}
              filename={`Danh_sach_thiet_bi_${new Date().toISOString().slice(0, 10)}.csv`}
              label="Xuất Excel"
            />

            {(selectedIds.size > 0 || isSelectAllTotal) && (
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrintSelected}
                disabled={isPrintingAll}
                className="gap-1.5 border-primary/40 text-primary"
              >
                <CheckSquare className="h-4 w-4" />
                In đã chọn ({isSelectAllTotal ? total : selectedIds.size})
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePrintAll(false)}
              disabled={isPrintingAll || total === 0}
              className="gap-1.5"
            >
              <Printer className="h-4 w-4 text-primary" />
              {isPrintingAll ? 'Đang chuẩn bị...' : `In QR (${total})`}
            </Button>

            {hasActiveFilter && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handlePrintAll(true)}
                disabled={isPrintingAll || total === 0}
                className="gap-1.5"
              >
                <Printer className="h-3.5 w-3.5" /> In kết quả lọc ({total})
              </Button>
            )}

            {can('equipment:create') && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsImportModalOpen(true)}
                  className="gap-1.5"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" /> Import Excel
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsUnitImportModalOpen(true)}
                  className="gap-1.5"
                >
                  <Layers className="h-4 w-4 text-primary" /> Import Cụm CN
                </Button>

                <Button size="sm" onClick={() => equipmentModal.open()} className="gap-1.5">
                  <Plus className="h-4 w-4" /> Thêm thiết bị
                </Button>
              </>
            )}
          </div>
        )}
      />

      <FilterBar
        hasActiveFilters={Boolean(search || categoryFilter || departmentFilter || statusFilter)}
        onReset={() => {
          setSearch('');
          setCategoryFilter('');
          setDepartmentFilter('');
          setStatusFilter('');
          setPage(1);
        }}
      >
        <div className="w-full sm:w-[260px]">
          <SearchInput
            placeholder="Tìm theo tên, mã, serial, vị trí..."
            value={search}
            onChange={(value) => handleFilterChange(setSearch, value)}
          />
        </div>

        <select
          className="form-select w-full sm:w-[175px]"
          value={categoryFilter}
          onChange={(e) => handleFilterChange(setCategoryFilter, e.target.value)}
        >
          <option value="">Tất cả loại</option>
          {categoriesList.map((cat: any) => (
            <option key={cat.id} value={cat.name}>{cat.name}</option>
          ))}
        </select>

        <select
          className="form-select w-full sm:w-[175px]"
          value={departmentFilter}
          onChange={(e) => handleFilterChange(setDepartmentFilter, e.target.value)}
        >
          <option value="">Tất cả bộ phận</option>
          {departmentsList.map((dept: string) => (
            <option key={dept} value={dept}>{dept}</option>
          ))}
        </select>

        <select
          className="form-select w-full sm:w-[175px]"
          value={statusFilter}
          onChange={(e) => handleFilterChange(setStatusFilter, e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="OPERATIONAL">Hoạt động tốt</option>
          <option value="INCIDENT">Sự cố / Hỏng</option>
          <option value="UNDER_MAINTENANCE">Đang bảo trì / Sửa chữa</option>
          <option value="DISCOMMISSIONED">Ngừng sử dụng</option>
        </select>
      </FilterBar>

      {isAllPageSelected && total > equipment.length && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-foreground">
            <span>
              Đang chọn <strong>{equipment.length}</strong> thiết bị trên trang {page}.
            </span>
            {isSelectAllTotal ? (
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Đã chọn toàn bộ {total} thiết bị.
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setIsSelectAllTotal(true)}
                className="font-semibold text-primary underline underline-offset-2"
              >
                Chọn tất cả {total} thiết bị
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" className="h-7 gap-1.5 px-2.5 text-xs" onClick={() => handlePrintAll(hasActiveFilter)}>
              <Printer className="h-3.5 w-3.5" /> In QR ({total})
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={() => {
                setSelectedIds(new Set());
                setIsSelectAllTotal(false);
              }}
            >
              Bỏ chọn
            </Button>
          </div>
        </div>
      )}

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[42px] text-center">
                <input
                  type="checkbox"
                  checked={isAllPageSelected}
                  onChange={toggleSelectAll}
                  className="h-4 w-4 cursor-pointer"
                  title="Chọn tất cả thiết bị trên trang này"
                />
              </TableHead>
              <TableHead className="w-[130px]">Mã</TableHead>
              <TableHead>Tên thiết bị</TableHead>
              <TableHead>Loại</TableHead>
              <TableHead>Bộ phận</TableHead>
              <TableHead>Vị trí</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Bảo trì tiếp</TableHead>
              <TableHead className="w-[70px] text-center">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableSkeleton columns={9} rows={6} />
            ) : equipment.length === 0 ? (
              <EmptyState
                colSpan={9}
                compact
                minHeight={150}
                title="Không có thiết bị phù hợp"
                action={{ label: 'Thêm thiết bị', onClick: () => equipmentModal.open(), icon: Plus }}
              />
            ) : (
              equipment.map((item) => (
                <TableRow
                  key={item.id}
                  onClick={() => navigate(`/equipment/${item.id}`)}
                  className="cursor-pointer"
                >
                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedIds.has(item.id)}
                      onChange={(e) => toggleSelectOne(item.id, e as any)}
                      className="h-4 w-4 cursor-pointer"
                    />
                  </TableCell>
                  <TableCell>
                    <div className="font-mono text-xs font-semibold text-foreground">{item.code}</div>
                    {item.oldCode && (
                      <div className="text-[11px] font-medium text-primary">{item.oldCode}</div>
                    )}
                    {item.accountingCode && (
                      <div className="text-[10.5px] text-muted-foreground">KT: {item.accountingCode}</div>
                    )}
                  </TableCell>
                  <TableCell className="font-medium text-foreground">{item.name}</TableCell>
                  <TableCell className="text-muted-foreground">{item.category}</TableCell>
                  <TableCell>
                    <span className={item.department ? 'text-foreground' : 'text-muted-foreground'}>
                      {item.department || '---'}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{item.location}</TableCell>
                  <TableCell>
                    <StatusBadge status={item.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {item.schedules?.[0]?.nextDueDate
                      ? new Date(item.schedules[0].nextDueDate).toLocaleDateString('vi-VN')
                      : 'Chưa lập lịch'}
                  </TableCell>
                  <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem onClick={() => navigate(`/equipment/${item.id}`)}>
                          <Eye className="mr-2 h-3.5 w-3.5" /> Xem chi tiết
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handlePrintSingle(item)}>
                          <Printer className="mr-2 h-3.5 w-3.5" /> In tem QR
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => equipmentModal.open(item)}>
                          <Edit className="mr-2 h-3.5 w-3.5" /> Chỉnh sửa
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => handleDelete(item.id)}
                        >
                          <Trash2 className="mr-2 h-3.5 w-3.5" /> Xóa
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
        itemName="thiết bị"
        onPageChange={setPage}
      />

      <EquipmentFormModal
        isOpen={equipmentModal.isOpen}
        onClose={() => equipmentModal.close()}
        onSubmit={handleFormSubmit}
        initialData={equipmentModal.data}
      />

      {isImportModalOpen && (
        <Suspense fallback={null}>
          <EquipmentImportModal
            isOpen={isImportModalOpen}
            onClose={() => setIsImportModalOpen(false)}
            onSuccess={() => loadEquipment()}
          />
        </Suspense>
      )}

      {isUnitImportModalOpen && (
        <Suspense fallback={null}>
          <FunctionalUnitImportModal
            isOpen={isUnitImportModalOpen}
            onClose={() => setIsUnitImportModalOpen(false)}
            onSuccess={() => loadEquipment()}
          />
        </Suspense>
      )}
    </div>
  );
};

export default EquipmentPage;
