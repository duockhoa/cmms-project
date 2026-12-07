import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';

interface StatCardProps {
  title: string;
  value: string | number;
  subtext?: string;
  icon: LucideIcon;
  color?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtext,
  icon: Icon,
  color = 'var(--accent-primary)',
}) => {
  return (
    <Card className="p-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <span className="text-xs font-semibold text-muted-foreground block">{title}</span>
        <h3 className="text-2xl font-bold tracking-tight text-foreground mt-1 m-0">{value}</h3>
        {subtext && <p className="text-xs text-muted-foreground mt-1 m-0">{subtext}</p>}
      </div>
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${color}18`, color }}
      >
        <Icon size={22} />
      </div>
    </Card>
  );
};
