import React, { useState, useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { SearchableSelect } from '../../common/SearchableSelect';
import { useToast } from '../../common/Toast';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Textarea } from '../../ui/textarea';

interface CreateIssueModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    inventoryItemId: string;
    quantity: number;
    reason: string;
    referenceCode?: string;
  }) => Promise<boolean>;
  submitting: boolean;
  inventoryList: any[];
}

export const CreateIssueModal: React.FC<CreateIssueModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  submitting,
  inventoryList,
}) => {
  const toast = useToast();
  const [selectedItemId, setSelectedItemId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [referenceCode, setReferenceCode] = useState('');

  const inventoryOptions = useMemo(() => {
    return inventoryList.map((it) => ({
      value: it.id,
      label: `[${it.itemCode}] ${it.name}`,
      subLabel: `Tồn kho: ${it.quantity} ${it.unit} • Vị trí: ${it.location || 'Kho chung'}`,
      tag: `Tồn: ${it.quantity} ${it.unit}`,
      tagColor: it.quantity === 0 ? '#fee2e2' : it.quantity <= (it.minQuantity || 1) ? '#fef3c7' : '#dcfce7',
      disabled: it.quantity <= 0,
    }));
  }, [inventoryList]);

  const selectedItem = inventoryList.find((i) => i.id === selectedItemId);
  const currentStock = selectedItem ? selectedItem.quantity : 0;
  const isOutOfStock = Boolean(selectedItem && quantity > currentStock);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItemId) {
      toast.warning('Thiếu thông tin', 'Vui lòng chọn vật tư cần xuất kho.');
      return;
    }
    if (quantity <= 0) {
      toast.warning('Số lượng không hợp lệ', 'Số lượng xuất phải lớn hơn 0.');
      return;
    }
    if (quantity > currentStock) {
      toast.error('Vượt tồn kho', `Số lượng xuất (${quantity}) vượt quá tồn kho hiện tại (${currentStock}).`);
      return;
    }
    if (!reason.trim()) {
      toast.warning('Thiếu thông tin', 'Vui lòng nhập lý do xuất kho.');
      return;
    }

    const success = await onSubmit({
      inventoryItemId: selectedItemId,
      quantity,
      reason: reason.trim(),
      referenceCode: referenceCode.trim() || undefined,
    });

    if (success) {
      setSelectedItemId('');
      setQuantity(1);
      setReason('');
      setReferenceCode('');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Phiếu xuất kho trực tiếp / Xuất dùng nội bộ"
      maxWidth="640px"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold">Vật tư / Phụ tùng cần xuất *</Label>
          <SearchableSelect
            options={inventoryOptions}
            value={selectedItemId}
            onChange={(val) => setSelectedItemId(val)}
            placeholder="🔍 Nhập mã vật tư hoặc tên để tìm kiếm..."
            searchPlaceholder="Gõ mã VT, tên phụ tùng..."
            required
          />
          {selectedItem && (
            <div
              className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs ${
                isOutOfStock
                  ? 'border-destructive/40 bg-destructive/10 text-destructive'
                  : 'border-emerald-300/60 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {isOutOfStock && <AlertTriangle size={15} />}
                <span>
                  Tồn khả dụng: <strong>{currentStock} {selectedItem.unit}</strong> | Vị trí: <strong>{selectedItem.location || 'Kho chung'}</strong>
                </span>
              </div>
              <div className="font-bold text-primary">
                Đơn giá: {(selectedItem.unitPrice || 0).toLocaleString('vi-VN')} đ
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Số lượng xuất *</Label>
            <Input
              type="number"
              min="1"
              max={selectedItem ? currentStock : 9999}
              required
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Mã phiếu / Lệnh yêu cầu</Label>
            <Input
              type="text"
              placeholder="VD: XK-20261008-01 hoặc Mã lệnh xưởng"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-semibold">Lý do / Mục đích xuất dùng *</Label>
          <Textarea
            rows={3}
            required
            placeholder="VD: Thay thế khẩn cấp dây curoa máy đóng gói ca 1, phục vụ vệ sinh đường ống phân xưởng A..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>

        {selectedItem && (
          <div className="rounded-md bg-muted/50 px-3.5 py-2.5 text-sm">
            <span className="text-muted-foreground">Ước tính giá trị xuất: </span>
            <strong className="text-destructive">
              {((selectedItem.unitPrice || 0) * quantity).toLocaleString('vi-VN')} đ
            </strong>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button
            type="submit"
            variant="destructive"
            disabled={submitting || isOutOfStock || !selectedItemId}
          >
            {submitting ? 'Đang xuất kho...' : 'Xác nhận xuất'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
