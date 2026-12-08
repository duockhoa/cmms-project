import React from 'react';
import { LucideIcon, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export type KpiVariant = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'purple' | 'default';

export interface KpiCardProps {
  title: string;
  value: string | number;
  subtext?: string;
  icon?: LucideIcon;
  variant?: KpiVariant;
  trend?: {
    value: string;
    direction: 'up' | 'down' | 'flat';
    label?: string;
  };
  footer?: React.ReactNode;
  onClick?: () => void;
  loading?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const VARIANT_CLASSES: Record<KpiVariant, { iconWrap: string; accentBar: string }> = {
  primary: { iconWrap: 'bg-blue-500/10 text-blue-600 dark:text-blue-400', accentBar: 'border-l-blue-500' },
  success: { iconWrap: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', accentBar: 'border-l-emerald-500' },
  warning: { iconWrap: 'bg-amber-500/10 text-amber-600 dark:text-amber-400', accentBar: 'border-l-amber-500' },
  danger: { iconWrap: 'bg-red-500/10 text-red-600 dark:text-red-400', accentBar: 'border-l-red-500' },
  info: { iconWrap: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400', accentBar: 'border-l-cyan-500' },
  purple: { iconWrap: 'bg-violet-500/10 text-violet-600 dark:text-violet-400', accentBar: 'border-l-violet-500' },
  default: { iconWrap: 'bg-muted text-muted-foreground', accentBar: '' },
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtext,
  icon: Icon,
  variant = 'default',
  trend,
  footer,
  onClick,
  loading = false,
  className = '',
  style = {},
}) => {
  const styles = VARIANT_CLASSES[variant] || VARIANT_CLASSES.default;
  const isClickable = Boolean(onClick);

  return (
    <Card
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={(event) => {
        if (isClickable && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onClick?.();
        }
      }}
      style={style}
      className={cn(
        'kpi-card p-4 flex flex-col justify-between transition-all',
        variant !== 'default' && `border-l-[3px] ${styles.accentBar}`,
        isClickable && 'cursor-pointer hover:shadow-md hover:border-ring/40',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <span className="kpi-card-title block text-xs font-semibold text-muted-foreground truncate">
            {title}
          </span>
          <div className="kpi-card-value mt-1.5 text-2xl font-bold tracking-tight text-foreground leading-tight">
            {loading ? <Skeleton className="h-7 w-20" /> : value}
          </div>
          {subtext && <p className="mt-1 text-xs text-muted-foreground m-0">{subtext}</p>}
        </div>

        {Icon && (
          <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', styles.iconWrap)}>
            <Icon size={20} />
          </div>
        )}
      </div>

      {trend && (
        <div className="mt-2.5 flex items-center gap-1.5 text-xs">
          {trend.direction === 'up' && <TrendingUp size={14} className="text-emerald-600" />}
          {trend.direction === 'down' && <TrendingDown size={14} className="text-red-500" />}
          {trend.direction === 'flat' && <Minus size={14} className="text-muted-foreground" />}
          <span
            className={cn(
              'font-bold',
              trend.direction === 'up'
                ? 'text-emerald-600'
                : trend.direction === 'down'
                  ? 'text-red-500'
                  : 'text-muted-foreground',
            )}
          >
            {trend.value}
          </span>
          {trend.label && <span className="text-muted-foreground">{trend.label}</span>}
        </div>
      )}

      {footer && <div className="kpi-card-footer mt-2 text-[11.5px] text-muted-foreground">{footer}</div>}
    </Card>
  );
};
