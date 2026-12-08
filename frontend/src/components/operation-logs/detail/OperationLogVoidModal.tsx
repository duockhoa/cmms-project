import React from 'react';
import { RefreshCw, XCircle } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

const VOID_PRESETS = [
  'Nhập nhầm số liệu',
  'Đọc nhầm thang đo',
  'Thiết bị vừa bảo trì chưa reset',
  'Thao tác nhầm phiên ghi',
];

export const OperationLogVoidModal: React.FC<any> = ({
  handleVoidSubmit,
  setVoidReason,
  setVoidTargetSession,
  voidReason,
  voidSubmitting,
  voidTargetSession,
}) => (
  <Modal
    isOpen={Boolean(voidTargetSession)}
    onClose={() => !voidSubmitting && setVoidTargetSession(null)}
    title="Đánh dấu hủy kết quả sai"
    maxWidth="480px"
  >
    {voidTargetSession && (
      <form onSubmit={handleVoidSubmit} className="space-y-4">
        <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          Phiên ghi lúc:{' '}
          <strong>{new Date(voidTargetSession.recordedAt).toLocaleString('vi-VN')}</strong> (
          {voidTargetSession.recordedByName})
        </div>

        <div className="space-y-1.5">
          <Label>Lý do hủy kết quả sai <span className="text-destructive">*</span></Label>
          <Textarea
            rows={3}
            required
            placeholder="Nhập nhầm thang đo, đọc nhầm đồng hồ..."
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <div className="text-xs text-muted-foreground">Gợi ý nhanh:</div>
          <div className="flex flex-wrap gap-1.5">
            {VOID_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setVoidReason(preset)}
                className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] text-foreground hover:bg-accent transition-colors"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="modal-footer pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={voidSubmitting}
            onClick={() => setVoidTargetSession(null)}
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="destructive"
            disabled={voidSubmitting || !voidReason.trim()}
            className="gap-1.5"
          >
            {voidSubmitting ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            Xác nhận
          </Button>
        </div>
      </form>
    )}
  </Modal>
);
