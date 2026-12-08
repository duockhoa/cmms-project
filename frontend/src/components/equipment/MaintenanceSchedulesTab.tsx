import React from 'react';
import { StatusBadge } from '../common/Badge';
import { Badge } from '@/components/ui/badge';

interface MaintenanceSchedulesTabProps {
  schedulesList: any[];
}

export const MaintenanceSchedulesTab: React.FC<MaintenanceSchedulesTabProps> = ({ schedulesList }) => {
  return (
    <div className="py-4 space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Kế hoạch bảo trì phòng ngừa định kỳ</h3>
      {schedulesList.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
          Chưa có lịch bảo trì phòng ngừa nào được lập.
        </div>
      ) : (
        <div className="space-y-2.5">
          {schedulesList.map((sch: any) => (
            <div
              key={sch.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3.5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{sch.title}</span>
                  <StatusBadge status={sch.status} />
                  <Badge variant="info" className="text-[10px]">
                    {sch.frequencyType}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  Đến hạn: {sch.nextDueDate ? new Date(sch.nextDueDate).toLocaleDateString('vi-VN') : 'Chưa đến hạn'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
