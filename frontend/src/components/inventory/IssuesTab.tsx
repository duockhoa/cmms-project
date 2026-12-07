import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { TableSkeleton } from '../common/Skeleton';
import { EmptyState, FilterBar, SearchInput } from '../common';
import { useInventoryIssues } from '../../hooks/useInventoryIssues';
import { CreateIssueModal } from './modals/CreateIssueModal';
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

interface IssuesTabProps {
  inventoryItems?: any[];
  onRefreshInventory?: () => void;
}

export const IssuesTab: React.FC<IssuesTabProps> = ({ onRefreshInventory }) => {
  const {
    transactions,
    loading,
    search,
    setSearch,
    filterType,
    setFilterType,
    isIssueModalOpen,
    openIssueModal,
    closeIssueModal,
    inventoryList,
    submitting,
    submitDirectIssue,
  } = useInventoryIssues(onRefreshInventory);

  const getTxTypeBadge = (type: string): { label: string; variant: 'destructive' | 'warning' | 'secondary' } => {
    switch (type) {
      case 'ISSUE_WORK_ORDER':
      case 'ISSUE':
        return { label: 'Sửa chữa / Bảo trì', variant: 'destructive' };
      case 'ISSUE_FABRICATION':
        return { label: 'Gia công & Chế tạo', variant: 'warning' };
      case 'ISSUE_INTERNAL':
        return { label: 'Xuất dùng nội bộ', variant: 'warning' };
      case 'ADJUST_OUT':
        return { label: 'Kiểm kê giảm', variant: 'secondary' };
      default:
        return { label: type, variant: 'secondary' };
    }
  };

  return (
    <div className="space-y-4">
      <FilterBar
        hasActiveFilters={Boolean(search || filterType !== 'ALL')}
        onReset={() => {
          setSearch('');
          setFilterType('ALL');
        }}
      >
        <div className="w-full sm:w-[260px]">
          <SearchInput
            placeholder="Tìm theo tên, mã vật tư, lệnh..."
            value={search}
            onChange={setSearch}
          />
        </div>

        <select
          className="form-select w-full sm:w-[210px]"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="ALL">Tất cả mục đích xuất</option>
          <option value="ISSUE_WORK_ORDER">Sửa chữa bảo trì (WO)</option>
          <option value="ISSUE_FABRICATION">Gia công & chế tạo (GC)</option>
          <option value="ISSUE_INTERNAL">Xuất trực tiếp nội bộ</option>
          <option value="ADJUST_OUT">Kiểm kê cân đối giảm</option>
        </select>

        <Button onClick={openIssueModal} className="gap-1.5 ml-auto">
          <ArrowUpRight className="h-4 w-4" /> Xuất kho nội bộ
        </Button>
      </FilterBar>

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead className="w-[140px]">Thời gian</TableHead>
              <TableHead className="w-[100px]">Mã VT</TableHead>
              <TableHead>Tên phụ tùng</TableHead>
              <TableHead>Mục đích</TableHead>
              <TableHead className="text-center">Số lượng</TableHead>
              <TableHead>Chi tiết / Mã phiếu</TableHead>
              <TableHead>Người thực hiện</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableSkeleton rows={5} columns={7} />
            ) : transactions.length === 0 ? (
              <EmptyState colSpan={7} title="Chưa có dữ liệu xuất kho" compact minHeight={180} />
            ) : (
              transactions.map((tx) => {
                const badge = getTxTypeBadge(tx.transactionType);
                return (
                  <TableRow key={tx.id}>
                    <TableCell className="text-xs text-muted-foreground">
                      {tx.createdAt ? new Date(tx.createdAt).toLocaleString('vi-VN') : '---'}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-primary">
                      {tx.inventoryItem?.itemCode || tx.inventoryItemId?.slice(0, 8)}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{tx.inventoryItem?.name || tx.reference}</div>
                      <div className="text-[11px] text-muted-foreground">
                        Tồn: {tx.quantityBefore} → {tx.quantityAfter}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </TableCell>
                    <TableCell className="text-center font-semibold text-destructive">
                      -{tx.quantity} {tx.inventoryItem?.unit || ''}
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-medium text-foreground">{tx.reference || 'Xuất kho'}</div>
                      {tx.reason && <div className="text-muted-foreground">Lý do: {tx.reason}</div>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {tx.actedBy?.name || 'Thủ kho'}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      <CreateIssueModal
        isOpen={isIssueModalOpen}
        onClose={closeIssueModal}
        onSubmit={submitDirectIssue}
        submitting={submitting}
        inventoryList={inventoryList}
      />
    </div>
  );
};
