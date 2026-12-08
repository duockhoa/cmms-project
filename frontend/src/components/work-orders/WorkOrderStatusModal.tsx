import React from 'react';
import { Pause } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

const pauseReasons = [
  'Chờ phụ tùng',
  'Chờ dừng máy sản xuất',
  'Chờ bàn giao ca',
  'Cần hỗ trợ kỹ thuật',
];

interface WorkOrderStatusModalProps {
  workOrder: any | null;
  reason: string;
  submitting: boolean;
  onReasonChange: (reason: string) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}

export const WorkOrderStatusModal: React.FC<WorkOrderStatusModalProps> = ({
  workOrder,
  reason,
  submitting,
  onReasonChange,
  onClose,
  onSubmit,
}) => (
  <Modal
    isOpen={Boolean(workOrder)}
    onClose={() => !submitting && onClose()}
    title={`Tạm dừng phiếu: ${workOrder?.orderCode || ''}`}
    maxWidth="480px"
  >
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Lý do tạm dừng <span className="text-destructive">*</span></Label>
        <div className="flex flex-wrap gap-1.5">
          {pauseReasons.map((preset) => (
            <button
              key={preset}
              type="button"
              className={cn(
                'rounded-full border px-3 py-1 text-xs transition-colors',
                reason === preset
                  ? 'border-amber-500 bg-amber-500/15 font-semibold text-amber-700 dark:text-amber-400'
                  : 'border-border bg-card text-muted-foreground hover:bg-accent'
              )}
              onClick={() => onReasonChange(preset)}
            >
              {preset}
            </button>
          ))}
        </div>
        <Textarea
          rows={3}
          placeholder="Nhập chi tiết lý do tạm dừng..."
          value={reason}
          onChange={(event) => onReasonChange(event.target.value)}
          autoFocus
        />
      </div>
      <div className="modal-footer pt-2">
        <Button type="button" variant="outline" disabled={submitting} onClick={onClose}>
          Hủy
        </Button>
        <Button type="submit" disabled={submitting || !reason.trim()} className="gap-1.5">
          <Pause className="h-4 w-4" /> {submitting ? 'Đang lưu...' : 'Xác nhận'}
        </Button>
      </div>
    </form>
  </Modal>
);
