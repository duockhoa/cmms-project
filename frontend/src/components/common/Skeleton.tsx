import React from 'react';
import { Skeleton as UiSkeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  className?: string;
  style?: React.CSSProperties;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width,
  height,
  borderRadius,
  className = '',
  style = {},
}) => {
  return (
    <UiSkeleton
      className={cn('inline-block', className)}
      style={{
        width: width !== undefined ? width : '100%',
        height: height !== undefined ? height : '16px',
        borderRadius: borderRadius !== undefined ? borderRadius : undefined,
        ...style,
      }}
    />
  );
};

// ─── TABLE SKELETON ───
interface TableSkeletonProps {
  columns?: number;
  rows?: number;
  columnWidths?: (string | number)[];
}

export const TableSkeleton: React.FC<TableSkeletonProps> = ({
  columns = 6,
  rows = 5,
  columnWidths,
}) => {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} className="border-b border-border/60">
          {Array.from({ length: columns }).map((_, cIdx) => {
            const width = columnWidths?.[cIdx] || (cIdx === 0 ? '75px' : cIdx === columns - 1 ? '85px' : '90%');
            const isBadge = cIdx === columns - 2 || (columns > 5 && cIdx === columns - 3);
            const isAction = cIdx === columns - 1;

            return (
              <td key={cIdx} className="p-3 align-middle">
                {isAction ? (
                  <div className="inline-flex justify-center gap-1.5">
                    <Skeleton width={28} height={28} borderRadius={6} />
                    <Skeleton width={28} height={28} borderRadius={6} />
                  </div>
                ) : isBadge ? (
                  <Skeleton width={70} height={22} borderRadius={12} />
                ) : (
                  <div className="flex flex-col gap-1">
                    <Skeleton width={width} height={14} borderRadius={4} />
                    {cIdx === 1 && <Skeleton width="55%" height={10} borderRadius={3} />}
                  </div>
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
};

// ─── CARD LIST SKELETON (Split-pane Left View) ───
interface CardListSkeletonProps {
  count?: number;
}

export const CardListSkeleton: React.FC<CardListSkeletonProps> = ({ count = 4 }) => {
  return (
    <div className="flex flex-col gap-2.5">
      {Array.from({ length: count }).map((_, idx) => (
        <Card key={idx} className="shadow-none">
          <CardContent className="p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <Skeleton width={80} height={16} borderRadius={4} />
              <Skeleton width={65} height={20} borderRadius={10} />
            </div>
            <Skeleton width="92%" height={15} borderRadius={4} />
            <div className="flex items-center gap-2">
              <Skeleton width={110} height={12} borderRadius={3} />
              <Skeleton width={60} height={12} borderRadius={3} />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

// ─── DETAIL VIEW SKELETON (Split-pane Right View / Modal Detail) ───
export const DetailViewSkeleton: React.FC = () => {
  return (
    <Card>
      <CardContent className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Skeleton width={100} height={22} borderRadius={6} />
              <Skeleton width={80} height={22} borderRadius={12} />
              <Skeleton width={60} height={22} borderRadius={12} />
            </div>
            <Skeleton width="65%" height={24} borderRadius={6} />
          </div>
          <div className="flex gap-2">
            <Skeleton width={90} height={34} borderRadius={6} />
            <Skeleton width={90} height={34} borderRadius={6} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-lg bg-muted/50">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton width={70} height={11} borderRadius={3} />
              <Skeleton width="80%" height={15} borderRadius={4} />
            </div>
          ))}
        </div>

        <div className="flex gap-3 border-b border-border pb-2">
          <Skeleton width={100} height={28} borderRadius={6} />
          <Skeleton width={120} height={28} borderRadius={6} />
          <Skeleton width={90} height={28} borderRadius={6} />
        </div>

        <div className="flex flex-col gap-3">
          <Skeleton width="100%" height={16} borderRadius={4} />
          <Skeleton width="90%" height={16} borderRadius={4} />
          <Skeleton width="75%" height={16} borderRadius={4} />
        </div>
      </CardContent>
    </Card>
  );
};

// ─── DASHBOARD SKELETON ───
export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <Skeleton width={110} height={14} borderRadius={4} />
                <Skeleton width={36} height={36} borderRadius={8} />
              </div>
              <Skeleton width={60} height={32} borderRadius={6} />
              <Skeleton width={130} height={12} borderRadius={3} />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {Array.from({ length: 2 }).map((_, idx) => (
          <Card key={idx}>
            <CardContent className="p-5 space-y-4 min-h-[280px]">
              <Skeleton width={180} height={20} borderRadius={6} />
              <div className="flex flex-col gap-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <Skeleton width="45%" height={16} borderRadius={4} />
                    <Skeleton width={65} height={20} borderRadius={10} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
