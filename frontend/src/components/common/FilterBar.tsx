import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface FilterBarProps {
  children: React.ReactNode;
  onReset?: () => void;
  resetLabel?: string;
  hasActiveFilters?: boolean;
  extraActions?: React.ReactNode;
  className?: string;
  card?: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  children,
  onReset,
  resetLabel = 'Đặt lại',
  hasActiveFilters = false,
  extraActions,
  className = '',
  card = true,
}) => {
  const inner = (
    <>
      <div className="flex flex-1 flex-wrap items-center gap-2.5">
        {children}

        {onReset && hasActiveFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            title="Xóa tất cả bộ lọc hiện tại về mặc định"
          >
            <RotateCcw size={13} />
            <span>{resetLabel}</span>
          </Button>
        )}
      </div>

      {extraActions && (
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {extraActions}
        </div>
      )}
    </>
  );

  if (card) {
    return (
      <Card className={cn('filter-bar-responsive mb-4 p-3.5', className)}>
        {inner}
      </Card>
    );
  }

  return <div className={cn('filter-bar-responsive', className)}>{inner}</div>;
};
