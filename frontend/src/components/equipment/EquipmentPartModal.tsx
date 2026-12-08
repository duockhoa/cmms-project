import React from 'react';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface EquipmentPartModalProps {
  show: boolean;
  onClose: () => void;
  selectedPartId: string;
  setSelectedPartId: (id: string) => void;
  partMinQty: number;
  setPartMinQty: (qty: number) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const EquipmentPartModal: React.FC<EquipmentPartModalProps> = ({
  show,
  onClose,
  selectedPartId,
  setSelectedPartId,
  partMinQty,
  setPartMinQty,
  onSubmit,
}) => {
  return (
    <Modal isOpen={show} onClose={onClose} title="Liên kết phụ tùng" maxWidth="440px">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Chọn phụ tùng <span className="text-destructive">*</span></Label>
          <select
            className="form-select"
            value={selectedPartId}
            onChange={(e) => setSelectedPartId(e.target.value)}
            required
          >
            <option value="">-- Chọn phụ tùng từ kho --</option>
            <option value="part-1">Vòng bi SKF 6204</option>
            <option value="part-2">Dây curoa đai răng</option>
            <option value="part-3">Dầu bôi trơn Roto-Inject</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label>Định mức tối thiểu <span className="text-destructive">*</span></Label>
          <Input
            type="number"
            value={partMinQty}
            onChange={(e) => setPartMinQty(parseInt(e.target.value, 10) || 1)}
            min={1}
            required
          />
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit">Xác nhận</Button>
        </div>
      </form>
    </Modal>
  );
};
