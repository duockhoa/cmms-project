import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { Ban, RefreshCw } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface UtilityModalProps {
  model: UtilitiesPageViewModel;
}

export const VoidReadingModal: React.FC<UtilityModalProps> = ({ model }) => {
  const {
    voidModalReading,
    voiding,
    setVoidModalReading,
    voidReason,
    setVoidReason,
    handleConfirmVoidReading,
  } = model;

  if (!voidModalReading) return null;

  const handleClose = () => {
    if (!voiding) {
      setVoidModalReading(null);
      setVoidReason('');
    }
  };

  return (
    <Modal isOpen={Boolean(voidModalReading)} onClose={handleClose} title="Hủy kết quả ghi sai" maxWidth="480px">
      <form onSubmit={handleConfirmVoidReading} className="space-y-4">
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Điểm đo:</span>
            <strong className="text-foreground">
              {voidModalReading.point?.name} ({voidModalReading.point?.code})
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Thời gian ghi:</span>
            <span>{new Date(voidModalReading.recordedAt).toLocaleString('vi-VN')}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Chỉ số ghi nhận:</span>
            <strong className="text-destructive">
              {voidModalReading.readingValue?.toLocaleString()} {voidModalReading.point?.unit}
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Sản lượng tính sai:</span>
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              +{voidModalReading.consumption?.toLocaleString()} {voidModalReading.point?.unit}
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Lý do hủy <span className="text-destructive">*</span></Label>
          <Textarea
            rows={3}
            required
            placeholder="Nhập lý do hủy bản ghi sai..."
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
          />
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={handleClose} disabled={voiding}>
            Hủy
          </Button>
          <Button type="submit" variant="destructive" disabled={voiding || !voidReason.trim()} className="gap-1.5">
            {voiding ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-4 w-4" />}
            Xác nhận
          </Button>
        </div>
      </form>
    </Modal>
  );
};
