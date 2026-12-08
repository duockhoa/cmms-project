import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';

interface RequestDeleteModalProps {
  request: any | null;
  locked: boolean;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const RequestDeleteModal: React.FC<RequestDeleteModalProps> = ({
  request,
  locked,
  deleting,
  onClose,
  onConfirm,
}) => {
  if (!request) return null;

  return (
    <Modal isOpen onClose={onClose} title="Xác nhận xóa yêu cầu sự cố">
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="font-medium">
            Hành động này sẽ xóa vĩnh viễn yêu cầu sự cố và không thể hoàn tác.
          </span>
        </div>

        {locked && (
          <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
            Phiếu sửa chữa liên quan cũng sẽ được xóa đồng thời.
          </div>
        )}

        <div className="rounded-lg border border-border bg-muted/40 p-3.5 text-sm space-y-1">
          <div>
            <span className="text-muted-foreground">Mã yêu cầu:</span>{' '}
            <strong className="font-mono text-primary">{request.requestCode}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">Tiêu đề:</span>{' '}
            <span className="font-medium">{request.title}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Thiết bị:</span>{' '}
            <span>{request.equipment?.name} ({request.equipment?.code})</span>
          </div>
          <div>
            <span className="text-muted-foreground">Người báo:</span>{' '}
            <span>{request.reporterName}</span>
          </div>
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={deleting}>
            Hủy
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm} disabled={deleting}>
            {deleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
