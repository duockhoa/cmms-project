import React from 'react';
import { EmptyState } from '../common';
import { Modal } from '../common/Modal';

interface ScheduleLogModalProps {
  schedule: any | null;
  timeline: any[];
  loading: boolean;
  onClose: () => void;
}

export const ScheduleLogModal: React.FC<ScheduleLogModalProps> = ({
  schedule,
  timeline,
  loading,
  onClose,
}) => (
  <Modal isOpen={Boolean(schedule)} onClose={onClose} title={`Lịch sử kế hoạch: ${schedule?.scheduleCode || ''}`}>
    <div className="max-h-[420px] overflow-y-auto">
      {loading ? (
        <div className="py-6 text-center text-xs text-muted-foreground">Đang tải dòng thời gian...</div>
      ) : timeline.length === 0 ? (
        <EmptyState compact minHeight={130} title="Chưa có nhật ký hoạt động" />
      ) : (
        <div className="space-y-2.5">
          {timeline.map((entry) => (
            <div
              key={entry.id}
              className="rounded-lg border border-border border-l-4 border-l-primary bg-muted/40 p-3 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-foreground">{entry.action}</span>
                <span className="text-muted-foreground">
                  {new Date(entry.createdAt).toLocaleString('vi-VN')}
                </span>
              </div>
              {entry.reason && <div className="text-foreground">{entry.reason}</div>}
              <div className="text-muted-foreground">
                Người thực hiện: <strong className="text-foreground">{entry.actedBy?.name || 'Hệ thống'}</strong>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </Modal>
);
