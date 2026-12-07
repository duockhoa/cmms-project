import React from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';

interface DeleteWorkOrderModalProps {
  workOrder: any | null;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const DeleteWorkOrderModal: React.FC<DeleteWorkOrderModalProps> = ({
  workOrder,
  deleting,
  onClose,
  onConfirm,
}) => (
  <Modal
    isOpen={Boolean(workOrder)}
    onClose={() => !deleting && onClose()}
    title="Xác nhận xóa phiếu sửa chữa"
    maxWidth="460px"
  >
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3.5 text-sm">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
        <div className="space-y-1 text-foreground">
          <div>
            Bạn có chắc chắn muốn xóa phiếu <strong className="font-mono text-destructive">{workOrder?.orderCode}</strong>?
          </div>
          <div className="text-xs text-muted-foreground">Tiêu đề: <strong>{workOrder?.title}</strong></div>
          {workOrder?.equipment?.name && (
            <div className="text-xs text-muted-foreground">Thiết bị: <strong>{workOrder.equipment.name}</strong></div>
          )}
          <div className="pt-1 text-xs font-medium text-destructive">
            Hành động này không thể hoàn tác.
          </div>
        </div>
      </div>
      <div className="modal-footer pt-2">
        <Button type="button" variant="outline" disabled={deleting} onClick={onClose}>
          Hủy
        </Button>
        <Button type="button" variant="destructive" disabled={deleting} onClick={onConfirm} className="gap-1.5">
          <Trash2 className="h-4 w-4" /> {deleting ? 'Đang xóa...' : 'Xóa'}
        </Button>
      </div>
    </div>
  </Modal>
);
