import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  itemName?: string;
  onPageChange: (page: number) => void;
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  itemName = 'mục',
  onPageChange,
  className = '',
}) => {
  if (totalPages <= 1 && totalItems <= pageSize) {
    return null;
  }

  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalItems);

  const getPageNumbers = (): (number | string)[] => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 4) {
      return [1, 2, 3, 4, 5, '...', totalPages];
    }
    if (currentPage >= totalPages - 3) {
      return [1, '...', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
  };

  const pageNumbers = getPageNumbers();

  return (
    <div
      className={cn(
        'mt-4 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5',
        className,
      )}
    >
      <div className="text-xs text-muted-foreground text-center sm:text-left">
        Hiển thị <strong className="text-foreground">{startItem}–{endItem}</strong> / <strong className="text-foreground">{totalItems}</strong> {itemName}
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label="Trang trước"
        >
          <ChevronLeft size={15} />
          <span className="hidden sm:inline">Trước</span>
        </Button>

        <div className="hidden sm:flex items-center gap-1">
          {pageNumbers.map((p, idx) => {
            if (p === '...') {
              return (
                <span key={`ellipsis-${idx}`} className="px-1.5 text-xs text-muted-foreground select-none">
                  •••
                </span>
              );
            }
            const pNum = Number(p);
            const isActive = pNum === currentPage;
            return (
              <Button
                key={`page-${pNum}`}
                type="button"
                variant={isActive ? 'default' : 'outline'}
                size="sm"
                className="min-w-8 px-2"
                onClick={() => onPageChange(pNum)}
                aria-current={isActive ? 'page' : undefined}
              >
                {pNum}
              </Button>
            );
          })}
        </div>

        <div className="sm:hidden px-2.5 text-xs font-semibold text-foreground">
          {currentPage} / {totalPages}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label="Trang sau"
        >
          <span className="hidden sm:inline">Sau</span>
          <ChevronRight size={15} />
        </Button>
      </div>
    </div>
  );
};
