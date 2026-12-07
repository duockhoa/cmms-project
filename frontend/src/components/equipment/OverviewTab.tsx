import React from 'react';
import { Plus, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface OverviewTabProps {
  parsedSpecs: Record<string, string>;
  openSpecsModal: () => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({ parsedSpecs, openSpecsModal }) => {
  return (
    <div className="py-4">
      <div className="rounded-lg border border-border bg-muted/30 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-foreground">Thông số kỹ thuật</h3>
          </div>
          <Button variant="outline" size="sm" onClick={openSpecsModal} className="h-7 gap-1 px-2.5 text-xs">
            <Plus className="h-3.5 w-3.5" /> Thiết lập thông số
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
          {Object.entries(parsedSpecs).map(([key, val], idx) => (
            <div key={idx} className="flex items-center justify-between border-b border-border/60 pb-1.5">
              <span className="text-muted-foreground">{key}</span>
              <span className="font-medium text-foreground">{val}</span>
            </div>
          ))}
          {Object.keys(parsedSpecs).length === 0 && (
            <div className="col-span-full py-6 text-center text-xs text-muted-foreground">
              Chưa cập nhật thông số kỹ thuật nào.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
