import React from 'react';
import { RotateCcw } from 'lucide-react';
import { EmptyState } from '../common';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface MaterialRequestModalProps {
  workOrder: any | null;
  transactions: any[];
  loading: boolean;
  onClose: () => void;
  onReturn: (item: any) => void;
}

export const MaterialRequestModal: React.FC<MaterialRequestModalProps> = ({
  workOrder,
  transactions,
  loading,
  onClose,
  onReturn,
}) => (
  <Modal isOpen={Boolean(workOrder)} onClose={onClose} title={`Quản lý vật tư: ${workOrder?.orderCode || ''}`}>
    <div className="space-y-5">
      <div className="space-y-2">
        <h4 className="text-sm font-semibold text-foreground">Danh mục phụ tùng liên kết</h4>
        {loading ? (
          <div className="py-4 text-center text-xs text-muted-foreground">Đang tải thông tin...</div>
        ) : (
          <div className="rounded-md border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Tên vật tư</TableHead>
                  <TableHead>Số lượng</TableHead>
                  <TableHead>Đơn giá</TableHead>
                  <TableHead className="text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(workOrder?.items || []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="h-16 text-center text-xs text-muted-foreground">
                      Chưa có phụ tùng liên kết.
                    </TableCell>
                  </TableRow>
                ) : (
                  (workOrder?.items || []).map((item: any) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.inventoryItem?.name}</TableCell>
                      <TableCell>{item.quantity}</TableCell>
                      <TableCell>{item.unitPrice ? `${item.unitPrice.toLocaleString('vi-VN')} ₫` : '---'}</TableCell>
                      <TableCell className="text-center">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 px-2 text-xs text-amber-700 dark:text-amber-400 border-amber-500/40"
                          onClick={() => onReturn(item)}
                        >
                          <RotateCcw className="h-3 w-3" /> Trả vật tư
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-semibold text-foreground">Lịch sử Xuất / Trả vật tư</h4>
        {transactions.length === 0 ? (
          <EmptyState compact minHeight={100} title="Chưa có giao dịch xuất/trả vật tư" />
        ) : (
          <div className="max-h-52 overflow-y-auto rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>Vật tư</TableHead>
                  <TableHead>SL</TableHead>
                  <TableHead>Lý do</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((transaction) => (
                  <TableRow key={transaction.id} className="text-xs">
                    <TableCell>{new Date(transaction.createdAt).toLocaleString('vi-VN')}</TableCell>
                    <TableCell>
                      <Badge variant={transaction.transactionType === 'RETURN' ? 'success' : 'warning'}>
                        {transaction.transactionType}
                      </Badge>
                    </TableCell>
                    <TableCell>{transaction.inventoryItem?.name || transaction.inventoryItemId}</TableCell>
                    <TableCell className="font-semibold">
                      {transaction.transactionType === 'RETURN' ? `+${transaction.quantity}` : `-${transaction.quantity}`}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {transaction.reason || transaction.reference || '---'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  </Modal>
);

interface ReturnMaterialModalProps {
  target: any | null;
  quantity: number;
  reason: string;
  onQuantityChange: (quantity: number) => void;
  onReasonChange: (reason: string) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}

export const ReturnMaterialModal: React.FC<ReturnMaterialModalProps> = ({
  target,
  quantity,
  reason,
  onQuantityChange,
  onReasonChange,
  onClose,
  onSubmit,
}) => (
  <Modal isOpen={Boolean(target)} onClose={onClose} title={`Trả vật tư: ${target?.woItem?.inventoryItem?.name || ''}`}>
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
        Số lượng có thể trả tối đa: <strong className="text-primary">{target?.returnableQty}</strong>
      </div>
      <div className="space-y-1.5">
        <Label>Số lượng trả về kho <span className="text-destructive">*</span></Label>
        <Input
          type="number"
          min="1"
          max={target?.returnableQty}
          required
          value={quantity}
          onChange={(event) =>
            onQuantityChange(Math.min(target?.returnableQty || 1, Math.max(1, Number(event.target.value))))
          }
        />
      </div>
      <div className="space-y-1.5">
        <Label>Lý do trả vật tư <span className="text-destructive">*</span></Label>
        <Input
          type="text"
          required
          placeholder="Vật tư dư thừa sau khi sửa chữa..."
          value={reason}
          onChange={(event) => onReasonChange(event.target.value)}
        />
      </div>
      <div className="modal-footer pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Hủy
        </Button>
        <Button type="submit" className="gap-1.5">
          <RotateCcw className="h-4 w-4" /> Xác nhận
        </Button>
      </div>
    </form>
  </Modal>
);
