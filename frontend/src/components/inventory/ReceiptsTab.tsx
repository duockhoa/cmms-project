import React from 'react';
import { Plus, Eye } from 'lucide-react';
import { TableSkeleton } from '../common/Skeleton';
import { EmptyState, FilterBar, SearchInput } from '../common';
import { Pagination } from '../common/Pagination';
import { useInventoryReceipts } from '../../hooks/useInventoryReceipts';
import { CreateReceiptModal } from './modals/CreateReceiptModal';
import { ReceiptDetailModal } from './modals/ReceiptDetailModal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface ReceiptsTabProps {
  inventoryItems?: any[];
  onRefreshInventory?: () => void;
}

export const ReceiptsTab: React.FC<ReceiptsTabProps> = ({ onRefreshInventory }) => {
  const {
    receipts,
    total,
    page,
    setPage,
    totalPages,
    loading,
    search,
    setSearch,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    resetFilters,
    isCreateOpen,
    openCreateModal,
    closeCreateModal,
    submitting,
    submitCreateReceipt,
    catalogItems,
    isDetailOpen,
    receiptDetail,
    detailLoading,
    openDetail,
    closeDetail,
  } = useInventoryReceipts(onRefreshInventory);

  return (
    <div className="space-y-4">
      <FilterBar
        hasActiveFilters={Boolean(search || startDate || endDate)}
        onReset={resetFilters}
      >
        <div className="w-full sm:w-[260px]">
          <SearchInput
            placeholder="Tìm mã phiếu, NCC, hóa đơn..."
            value={search}
            onChange={setSearch}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            className="w-36 h-9 text-xs"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            title="Từ ngày"
          />
          <span className="text-muted-foreground">-</span>
          <Input
            type="date"
            className="w-36 h-9 text-xs"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            title="Đến ngày"
          />
        </div>

        <Button onClick={openCreateModal} className="gap-1.5 ml-auto">
          <Plus className="h-4 w-4" /> Tạo phiếu nhập kho
        </Button>
      </FilterBar>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[140px]">Mã phiếu</TableHead>
              <TableHead className="w-[115px]">Ngày nhập</TableHead>
              <TableHead>Nhà cung cấp</TableHead>
              <TableHead>Số hóa đơn</TableHead>
              <TableHead className="text-center">Số mặt hàng</TableHead>
              <TableHead className="text-right">Tổng tiền</TableHead>
              <TableHead>Người lập</TableHead>
              <TableHead className="w-[85px] text-center">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableSkeleton rows={5} columns={8} />
            ) : receipts.length === 0 ? (
              <EmptyState
                colSpan={8}
                title="Chưa có phiếu nhập kho nào"
                description="Bấm 'Tạo phiếu nhập kho' để nhập hàng mới từ Nhà cung cấp."
                compact
                minHeight={180}
              />
            ) : (
              receipts.map((rc) => (
                <TableRow key={rc.id}>
                  <TableCell className="font-mono text-xs font-semibold text-primary">
                    {rc.receiptCode}
                  </TableCell>
                  <TableCell className="text-xs">
                    {rc.receivedDate ? new Date(rc.receivedDate).toLocaleDateString('vi-VN') : '---'}
                  </TableCell>
                  <TableCell className="font-medium text-foreground">
                    {rc.supplierName || (
                      <span className="italic text-muted-foreground font-normal">Mua lẻ / Nội bộ</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {rc.invoiceNumber || '---'}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="info">{(rc.items || []).length} mục</Badge>
                  </TableCell>
                  <TableCell className="text-right font-semibold text-teal-700 dark:text-teal-400">
                    {(rc.totalAmount || 0).toLocaleString('vi-VN')} đ
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {rc.createdBy?.name || 'Thủ kho'}
                  </TableCell>
                  <TableCell className="text-center">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1 px-2 text-xs"
                      onClick={() => openDetail(rc.id)}
                    >
                      <Eye className="h-3.5 w-3.5" /> Xem
                    </Button>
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
        pageSize={20}
        itemName="phiếu nhập"
        onPageChange={setPage}
      />

      <CreateReceiptModal
        isOpen={isCreateOpen}
        onClose={closeCreateModal}
        onSubmit={submitCreateReceipt}
        submitting={submitting}
        catalogItems={catalogItems}
      />

      <ReceiptDetailModal
        isOpen={isDetailOpen}
        onClose={closeDetail}
        receipt={receiptDetail}
        loading={detailLoading}
      />
    </div>
  );
};
