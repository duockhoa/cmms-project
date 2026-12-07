import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TabItem {
  key: string;
  label: string;
  shortLabel?: string;
  description?: string;
  icon?: LucideIcon;
  count?: number;
  badgeColor?: string;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  variant?: 'underline' | 'pills' | 'segmented';
  orientation?: 'horizontal' | 'vertical';
  className?: string;
  style?: React.CSSProperties;
}

export const Tabs: React.FC<TabsProps> = ({
  items,
  activeKey,
  onChange,
  variant = 'underline',
  orientation = 'horizontal',
  className = '',
  style = {},
}) => {
  const isVertical = orientation === 'vertical';

  return (
    <div
      role="tablist"
      style={style}
      className={cn(
        'tabs-nav-container flex',
        isVertical ? 'flex-col items-stretch gap-1' : 'flex-row items-center overflow-x-auto whitespace-nowrap',
        variant === 'underline' && !isVertical && 'border-b border-border gap-1 pb-0',
        variant === 'segmented' && 'rounded-lg bg-muted p-1 gap-1',
        variant === 'pills' && 'gap-1.5',
        className,
      )}
    >
      {items.map((tab) => {
        const isActive = tab.key === activeKey;
        const Icon = tab.icon;

        return (
          <button
            key={tab.key}
            type="button"
            disabled={tab.disabled}
            onClick={() => !tab.disabled && onChange(tab.key)}
            role="tab"
            aria-selected={isActive}
            className={cn(
              'inline-flex items-center gap-2 text-[13px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 cursor-pointer border-0',
              isVertical && 'w-full justify-start text-left',
              variant === 'underline' && [
                'px-3.5 py-2.5 bg-transparent border-b-2 -mb-px rounded-none',
                isActive
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border',
              ],
              variant === 'segmented' && [
                'px-3 py-1.5 rounded-md',
                isActive
                  ? 'bg-card text-foreground shadow-xs'
                  : 'bg-transparent text-muted-foreground hover:text-foreground',
              ],
              variant === 'pills' && [
                'px-3.5 py-1.5 rounded-full',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'bg-muted text-muted-foreground hover:text-foreground',
              ],
            )}
          >
            {Icon && <Icon size={15} className="shrink-0" />}
            <span className="flex flex-col overflow-hidden">
              <span className={tab.shortLabel ? 'tab-label-full' : undefined}>{tab.label}</span>
              {tab.shortLabel && <span className="tab-label-short">{tab.shortLabel}</span>}
              {tab.description && (
                <span className="text-[11px] font-normal text-muted-foreground truncate mt-0.5">
                  {tab.description}
                </span>
              )}
            </span>
            {tab.count !== undefined && (
              <span
                style={tab.badgeColor ? { backgroundColor: tab.badgeColor, color: '#fff' } : undefined}
                className={cn(
                  'ml-1 inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-bold leading-none',
                  !tab.badgeColor &&
                    (isActive && variant === 'pills'
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-foreground'),
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
