import React from 'react';
import { LucideIcon, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  icon?: LucideIcon;
  variant?: 'primary' | 'secondary' | 'outline';
}

export interface EmptyStateProps {
  icon?: LucideIcon;
  title?: string;
  description?: string;
  action?: EmptyStateAction;
  colSpan?: number;
  minHeight?: string | number;
  compact?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = Inbox,
  title = 'Chưa có dữ liệu',
  description,
  action,
  colSpan,
  minHeight = 220,
  compact = false,
  className = '',
}) => {
  const content = (
    <div
      style={{ minHeight: typeof minHeight === 'number' ? `${minHeight}px` : minHeight }}
      className={cn(
        'flex flex-col items-center justify-center text-center text-muted-foreground',
        compact ? 'px-4 py-5' : 'px-6 py-10',
        className,
      )}
    >
      <div
        className={cn(
          'flex items-center justify-center rounded-full bg-muted text-muted-foreground',
          compact ? 'h-10 w-10 mb-2.5' : 'h-14 w-14 mb-4',
        )}
      >
        <Icon size={compact ? 20 : 26} strokeWidth={1.75} />
      </div>

      <h4 className={cn('font-semibold text-foreground m-0 mb-1', compact ? 'text-sm' : 'text-base')}>
        {title}
      </h4>

      {description && (
        <p className={cn('max-w-sm text-muted-foreground m-0 mb-4 leading-relaxed', compact ? 'text-xs' : 'text-[13px]')}>
          {description}
        </p>
      )}

      {action && (
        <Button
          type="button"
          onClick={action.onClick}
          variant={action.variant === 'secondary' ? 'secondary' : action.variant === 'outline' ? 'outline' : 'default'}
          size={compact ? 'sm' : 'default'}
          className={!description ? 'mt-2' : undefined}
        >
          {action.icon && React.createElement(action.icon, { size: compact ? 14 : 16 })}
          <span>{action.label}</span>
        </Button>
      )}
    </div>
  );

  if (colSpan !== undefined) {
    return (
      <tr>
        <td colSpan={colSpan} className="p-0 border-0">
          {content}
        </td>
      </tr>
    );
  }

  return content;
};
