import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../common/Badge';
import { Badge } from '@/components/ui/badge';

interface RepairHistoryTabProps {
  workOrdersList: any[];
  maintenanceOrdersList?: any[];
}

export const RepairHistoryTab: React.FC<RepairHistoryTabProps> = ({
  workOrdersList,
  maintenanceOrdersList = [],
}) => {
  const timeline = useMemo(() => {
    const repairs = (workOrdersList || []).map((wo) => ({ ...wo, _domain: 'REPAIR' as const }));
    const maint = (maintenanceOrdersList || []).map((mo) => ({ ...mo, _domain: 'MAINTENANCE' as const }));
    return [...repairs, ...maint].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }, [workOrdersList, maintenanceOrdersList]);

  return (
    <div className="py-4 space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Timeline sửa chữa & bảo trì</h3>
      {timeline.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
          Chưa có lịch sử sửa chữa hoặc bảo trì nào.
        </div>
      ) : (
        <div className="relative ml-2 border-l border-border pl-5 space-y-4">
          {timeline.map((item: any, idx: number) => {
            const isMaintenance = item._domain === 'MAINTENANCE';
            const linkTo = isMaintenance
              ? `/maintenance-orders?id=${item.id}`
              : `/work-orders?id=${item.id}`;
            return (
              <div key={`${item._domain}-${item.id || idx}`} className="relative">
                <span
                  className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card ${
                    isMaintenance ? 'bg-teal-500' : 'bg-amber-500'
                  }`}
                />
                <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={isMaintenance ? 'success' : 'warning'} className="text-[10px]">
                      {isMaintenance ? 'Bảo trì' : 'Sửa chữa'}
                    </Badge>
                    <Link
                      to={linkTo}
                      className="font-mono text-xs font-semibold text-primary hover:underline"
                    >
                      {item.orderCode}
                    </Link>
                    <span className="text-xs text-muted-foreground">
                      {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-foreground">
                    <Link to={linkTo} className="hover:text-primary transition-colors">
                      {item.title}
                    </Link>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span>Phụ trách: <strong className="text-foreground">{item.technicianName || 'Chưa phân công'}</strong></span>
                    <StatusBadge status={item.status} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
