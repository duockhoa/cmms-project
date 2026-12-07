import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { StatusBadge } from '../../common/Badge';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const OperationLogDetailHeader: React.FC<any> = ({
  equipment,
  isSidebarCollapsed,
  onToggleSidebar,
}) => (
  <div className="op-detail-header">
    <div className="flex flex-1 flex-wrap items-center gap-2">
      {onToggleSidebar && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onToggleSidebar}
          className="op-desktop-toggle h-7 gap-1 px-2 text-xs"
          title={isSidebarCollapsed ? 'Hiện danh sách thiết bị' : 'Thu gọn danh sách'}
        >
          {isSidebarCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          {isSidebarCollapsed ? 'Hiện danh sách' : 'Toàn màn hình'}
        </Button>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="info" className="font-mono text-xs">
          {equipment.code}
        </Badge>
        <span className="text-sm font-bold text-foreground">{equipment.name}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>Xưởng: <strong className="text-foreground">{equipment.location}</strong></span>
        <span>Loại: <strong className="text-foreground">{equipment.category}</strong></span>
        <StatusBadge status={equipment.status} />
      </div>
    </div>
  </div>
);
