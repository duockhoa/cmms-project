import React, { useState, useMemo } from 'react';
import { Plus, Trash2, Calendar, FileText, Building2, Hash } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { SearchableSelect } from '../../common/SearchableSelect';
import { useToast } from '../../common/Toast';
import { ReceiptItemInput } from '../../../hooks/useInventoryReceipts';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Textarea } from '../../ui/textarea';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '../../ui/table';

interface CreateReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (formData: {
    receiptCode?: string;
    supplierName: string;
    invoiceNumber?: string;
    receivedDate?: string;
    notes?: string;
    items: ReceiptItemInput[];
  }) => Promise<boolean>;
  submitting: boolean;
  catalogItems: any[];
}

export const CreateReceiptModal: React.FC<CreateReceiptModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  submitting,
  catalogItems,
}) => {
  const toast = useToast();
  const [supplierName, setSupplierName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [receivedDate, setReceivedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<ReceiptItemInput[]>([
    {
      inventoryItemId: '',
      quantity: 1,
      unitPrice: 0,
      totalPrice: 0,
      notes: '',
    },
  ]);

  const catalogOptions = useMemo(() => {
    const list = Array.isArray(catalogItems) ? catalogItems : (catalogItems as any)?.data || [];
    return list.map((c: any) => ({
      value: c.id,
      label: `[${c.itemCode}] ${c.name}`,
      subLabel: `Tồn: ${c.quantity} ${c.unit} • ${c.location || 'Kho chung'}`,
      tag: c.category || undefined,
    }));
  }, [catalogItems]);

  const handleAddItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        inventoryItemId: '',
        quantity: 1,
        unitPrice: 0,
        totalPrice: 0,
        notes: '',
      },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: keyof ReceiptItemInput, value: any) => {
    setItems((prev) => {
      const next = [...prev];
      const cur = { ...next[index], [field]: value };

      if (field === 'inventoryItemId') {
        const found = catalogItems.find((c) => c.id === value);
        if (found) {
          cur.itemCode = found.itemCode;
          cur.name = found.name;
          cur.unit = found.unit;
          cur.currentStock = found.quantity;
          if (!cur.unitPrice || cur.unitPrice === 0) {
            cur.unitPrice = found.unitPrice || 0;
          }
        }
      }

      if (field === 'quantity' || field === 'unitPrice' || field === 'inventoryItemId') {
        const qty = field === 'quantity' ? Number(value) || 0 : cur.quantity;
        const price = field === 'unitPrice' ? Number(value) || 0 : cur.unitPrice;
        cur.totalPrice = qty * price;
      }

      next[index] = cur;
      return next;
    });
  };

  const totalReceiptAmount = items.reduce((sum, it) => sum + (it.totalPrice || 0), 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter((it) => it.inventoryItemId && it.quantity > 0);
    if (validItems.length === 0) {
      toast.warning('Thiếu thông tin', 'Vui lòng chọn ít nhất 1 vật tư và nhập số lượng lớn hơn 0.');
      return;
    }

    const success = await onSubmit({
      supplierName,
      invoiceNumber,
      receivedDate,
      notes,
      items: validItems,
    });

    if (success) {
      setSupplierName('');
      setInvoiceNumber('');
      setNotes('');
      setItems([{ inventoryItemId: '', quantity: 1, unitPrice: 0, totalPrice: 0 }]);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tạo phiếu nhập kho phụ tùng / vật tư mới"
      maxWidth="900px"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Header Form Info */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="space-y-1">
            <Label className="flex items-center gap-1.5 text-xs font-semibold">
              <Building2 size={14} /> Nhà cung cấp / Nguồn nhập *
            </Label>
            <Input
              type="text"
              required
              placeholder="VD: Cty TNHH Thiết Bị Công Nghiệp Á Châu"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label className="flex items-center gap-1.5 text-xs font-semibold">
              <Hash size={14} /> Số hóa đơn / Phiếu giao hàng
            </Label>
            <Input
              type="text"
              placeholder="VD: HD-003948"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
            />
          </div>

          <div className="space-y-1">
            <Label className="flex items-center gap-1.5 text-xs font-semibold">
              <Calendar size={14} /> Ngày nhập kho *
            </Label>
            <Input
              type="date"
              required
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
            />
          </div>
        </div>

        {/* Dynamic Item Rows */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-bold">
              Danh sách mặt hàng nhập kho ({items.length} mặt hàng)
            </Label>
            <Button type="button" variant="outline" size="sm" onClick={handleAddItemRow} className="gap-1">
              <Plus size={14} /> Thêm mặt hàng
            </Button>
          </div>

          <div className="min-h-[260px] overflow-visible rounded-lg border border-border">
            <Table className="overflow-visible text-xs">
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[40px] text-center">#</TableHead>
                  <TableHead className="min-w-[240px]">Vật tư / Phụ tùng *</TableHead>
                  <TableHead className="w-[70px] text-center">ĐVT</TableHead>
                  <TableHead className="w-[90px] text-center">Số lượng *</TableHead>
                  <TableHead className="w-[120px] text-right">Đơn giá (đ) *</TableHead>
                  <TableHead className="w-[130px] text-right">Thành tiền (đ)</TableHead>
                  <TableHead className="w-[130px]">Ghi chú</TableHead>
                  <TableHead className="w-[45px] text-center" />
                </TableRow>
              </TableHeader>
              <TableBody className="overflow-visible">
                {items.map((row, idx) => (
                  <TableRow key={idx} className="overflow-visible">
                    <TableCell className="text-center text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="relative min-w-[240px] overflow-visible">
                      <SearchableSelect
                        compact
                        options={catalogOptions}
                        value={row.inventoryItemId}
                        onChange={(val) => handleItemChange(idx, 'inventoryItemId', val)}
                        placeholder="🔍 Gõ mã VT hoặc tên..."
                        required
                      />
                    </TableCell>
                    <TableCell className="text-center text-muted-foreground">{row.unit || '---'}</TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="1"
                        required
                        className="h-8 text-center text-xs"
                        value={row.quantity}
                        onChange={(e) => handleItemChange(idx, 'quantity', parseInt(e.target.value, 10) || 1)}
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        min="0"
                        step="500"
                        required
                        className="h-8 text-right text-xs"
                        value={row.unitPrice}
                        onChange={(e) => handleItemChange(idx, 'unitPrice', parseFloat(e.target.value) || 0)}
                      />
                    </TableCell>
                    <TableCell className="text-right font-bold text-emerald-700 dark:text-emerald-400">
                      {(row.totalPrice || 0).toLocaleString('vi-VN')} đ
                    </TableCell>
                    <TableCell>
                      <Input
                        type="text"
                        placeholder="Số lô / Hạn dùng..."
                        className="h-8 text-xs"
                        value={row.notes || ''}
                        onChange={(e) => handleItemChange(idx, 'notes', e.target.value)}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
                        onClick={() => handleRemoveItemRow(idx)}
                        disabled={items.length <= 1}
                        title="Xóa dòng này"
                      >
                        <Trash2 size={14} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="bg-muted/50 font-bold">
                  <TableCell colSpan={5} className="text-right">Tổng cộng tiền hàng:</TableCell>
                  <TableCell className="text-right text-sm text-emerald-700 dark:text-emerald-400">
                    {totalReceiptAmount.toLocaleString('vi-VN')} đ
                  </TableCell>
                  <TableCell colSpan={2} />
                </TableRow>
              </TableFooter>
            </Table>
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-1">
          <Label className="flex items-center gap-1.5 text-xs font-semibold">
            <FileText size={14} /> Ghi chú bổ sung
          </Label>
          <Textarea
            rows={2}
            placeholder="Ghi chú thêm về điều kiện giao hàng, quy cách đóng gói hoặc kiểm tra chất lượng..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Hủy bỏ
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Đang lưu phiếu...' : 'Lưu & Nhập kho'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
