import React from 'react';
import { Modal } from '../../common/Modal';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/table';

interface StockLedgerModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: any | null;
  transactions: any[];
  loading: boolean;
}

export const StockLedgerModal: React.FC<StockLedgerModalProps> = ({
  isOpen,
  onClose,
  item,
  transactions,
  loading,
}) => {
  if (!isOpen || !item) return null;

  const getTxTypeBadge = (type: string) => {
    switch (type) {
      case 'IMPORT_PURCHASE':
        return { label: 'Nhập mua hàng', className: 'border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400', isAdd: true };
      case 'ISSUE_WORK_ORDER':
      case 'ISSUE':
        return { label: 'Xuất bảo trì (WO)', className: 'border-destructive/40 bg-destructive/10 text-destructive', isAdd: false };
      case 'ISSUE_FABRICATION':
        return { label: 'Xuất gia công (GC)', className: 'border-orange-300 bg-orange-500/10 text-orange-700 dark:border-orange-800 dark:text-orange-400', isAdd: false };
      case 'ISSUE_INTERNAL':
        return { label: 'Xuất trực tiếp/nội bộ', className: 'border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:text-amber-400', isAdd: false };
      case 'ADJUST_IN':
        return { label: 'Điều chỉnh tăng', className: 'border-sky-300 bg-sky-500/10 text-sky-700 dark:border-sky-800 dark:text-sky-400', isAdd: true };
      case 'ADJUST_OUT':
        return { label: 'Điều chỉnh giảm', className: 'border-border bg-muted text-muted-foreground', isAdd: false };
      case 'RETURN':
      case 'RETURN_WORK_ORDER':
        return { label: 'Hoàn trả kho', className: 'border-violet-300 bg-violet-500/10 text-violet-700 dark:border-violet-800 dark:text-violet-400', isAdd: true };
      default:
        return { label: type, className: 'border-border bg-muted text-muted-foreground', isAdd: false };
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Thẻ kho chi tiết: [${item.itemCode}] ${item.name}`}
      maxWidth="850px"
    >
      <div className="flex flex-col gap-3.5">
        {/* Info Header */}
        <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs sm:grid-cols-4">
          <div>
            <span className="text-muted-foreground">Đơn vị tính: </span>
            <strong className="text-foreground">{item.unit}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">Vị trí lưu kho: </span>
            <strong className="text-foreground">{item.location || 'Kho chung'}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">Đơn giá kho: </span>
            <strong className="text-foreground">{(item.unitPrice || 0).toLocaleString('vi-VN')} đ</strong>
          </div>
          <div>
            <span className="text-muted-foreground">Tồn hiện tại: </span>
            <strong className="text-primary">{item.closingQuantity ?? item.quantity} {item.unit}</strong>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-[125px]">Thời gian</TableHead>
                <TableHead className="w-[140px]">Nghiệp vụ</TableHead>
                <TableHead className="w-[85px] text-center">Biến động</TableHead>
                <TableHead className="w-[85px] text-center">Tồn sau</TableHead>
                <TableHead className="min-w-[180px]">Chứng từ / Diễn giải</TableHead>
                <TableHead className="w-[120px]">Người thực hiện</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Đang tải dữ liệu thẻ kho...
                  </TableCell>
                </TableRow>
              ) : transactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    Chưa có lịch sử giao dịch nào được ghi nhận cho mặt hàng này.
                  </TableCell>
                </TableRow>
              ) : (
                transactions.map((tx: any) => {
                  const badge = getTxTypeBadge(tx.transactionType);
                  return (
                    <TableRow key={tx.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {tx.createdAt ? new Date(tx.createdAt).toLocaleString('vi-VN') : '---'}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`px-1.5 py-0 text-[11px] font-semibold ${badge.className}`}>
                          {badge.label}
                        </Badge>
                      </TableCell>
                      <TableCell className={`text-center font-bold ${badge.isAdd ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}`}>
                        {badge.isAdd ? `+${tx.quantity}` : `-${tx.quantity}`}
                      </TableCell>
                      <TableCell className="text-center font-bold">
                        {tx.quantityAfter} {item.unit}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-foreground">
                          {tx.reference || tx.referenceCode || '---'}
                        </div>
                        {tx.reason && (
                          <div className="text-[11px] text-muted-foreground">
                            Lý do: {tx.reason}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {tx.actedBy?.name || 'Hệ thống'}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex justify-end border-t border-border pt-3">
          <Button type="button" onClick={onClose}>
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
};
