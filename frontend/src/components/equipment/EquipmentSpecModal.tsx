import React from 'react';
import { X, Plus } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface EquipmentSpecModalProps {
  show: boolean;
  onClose: () => void;
  tempSpecs: { key: string; val: string }[];
  setTempSpecs: React.Dispatch<React.SetStateAction<{ key: string; val: string }[]>>;
  onSubmit: (e: React.FormEvent) => void;
}

export const EquipmentSpecModal: React.FC<EquipmentSpecModalProps> = ({
  show,
  onClose,
  tempSpecs,
  setTempSpecs,
  onSubmit,
}) => {
  return (
    <Modal isOpen={show} onClose={onClose} title="Thiết lập thông số kỹ thuật" maxWidth="540px">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2.5">
          {tempSpecs.map((spec, index) => (
            <div key={index} className="flex items-center gap-2">
              <Input
                type="text"
                placeholder="Tên thông số (VD: Điện áp)"
                value={spec.key}
                onChange={(e) => {
                  const updated = [...tempSpecs];
                  updated[index].key = e.target.value;
                  setTempSpecs(updated);
                }}
                required
              />
              <Input
                type="text"
                placeholder="Giá trị (VD: 380V)"
                value={spec.val}
                onChange={(e) => {
                  const updated = [...tempSpecs];
                  updated[index].val = e.target.value;
                  setTempSpecs(updated);
                }}
                required
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-9 w-9 shrink-0 text-destructive hover:text-destructive"
                onClick={() => setTempSpecs(tempSpecs.filter((_, i) => i !== index))}
                title="Xóa dòng"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => setTempSpecs([...tempSpecs, { key: '', val: '' }])}
        >
          <Plus className="h-3.5 w-3.5" /> Thêm dòng mới
        </Button>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit">Lưu tất cả</Button>
        </div>
      </form>
    </Modal>
  );
};
