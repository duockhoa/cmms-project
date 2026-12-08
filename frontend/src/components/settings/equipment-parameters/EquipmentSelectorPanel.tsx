import React from 'react';
import type { EquipmentParameterAssignmentModel } from '../../../hooks/useEquipmentParameterAssignment';
import { MapPin, Search } from 'lucide-react';
import { Input } from '../../ui/input';
import { Card } from '../../ui/card';
import { cn } from '@/lib/utils';

interface EquipmentSelectorPanelProps {
  model: EquipmentParameterAssignmentModel;
  confirm: (
    title: string,
    message: string,
    options?: {
      confirmText?: string;
      cancelText?: string;
      type?: 'warning' | 'info' | 'danger';
    },
  ) => Promise<boolean>;
}

export const EquipmentSelectorPanel: React.FC<EquipmentSelectorPanelProps> = ({ model, confirm }) => {
  const {
    eqSearch, filteredEquipment, hasChanges, locations, selectedEqId, selectedLocation,
    setEqSearch, setSelectedEqId, setSelectedLocation,
  } = model;

  return (
    <Card className="flex max-h-[740px] w-full shrink-0 flex-col gap-2.5 bg-muted/40 p-3 lg:w-[310px]">
      <div className="text-[13px] font-bold text-foreground">
        Chọn thiết bị ({filteredEquipment.length})
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder="Tìm mã hoặc tên máy..."
          value={eqSearch}
          onChange={(e) => setEqSearch(e.target.value)}
          className="h-8 bg-background pl-8 text-xs"
        />
      </div>

      <select
        className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        value={selectedLocation}
        onChange={(e) => setSelectedLocation(e.target.value)}
      >
        <option value="ALL">Tất cả phân xưởng</option>
        {locations.map((loc) => (
          <option key={loc.id} value={loc.name}>
            {loc.name}
          </option>
        ))}
      </select>

      <div className="flex max-h-[560px] flex-col gap-1.5 overflow-y-auto pr-0.5">
        {filteredEquipment.length === 0 ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            Không tìm thấy thiết bị.
          </div>
        ) : (
          filteredEquipment.map((eq) => {
            const isSelected = eq.id === selectedEqId;
            return (
              <button
                key={eq.id}
                type="button"
                onClick={async () => {
                  if (hasChanges) {
                    const ok = await confirm(
                      'Chưa lưu thay đổi',
                      'Bạn có thay đổi chưa lưu trên máy hiện tại. Bạn có chắc chắn muốn chuyển sang máy khác không?',
                      { confirmText: 'Chuyển máy', cancelText: 'Ở lại', type: 'warning' },
                    );
                    if (!ok) return;
                  }
                  setSelectedEqId(eq.id);
                }}
                className={cn(
                  'w-full rounded-md border px-3 py-2.5 text-left transition-all',
                  isSelected
                    ? 'border-primary bg-card shadow-sm ring-1 ring-primary/20'
                    : 'border-border bg-card/70 hover:bg-card',
                )}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className={cn('font-mono text-xs font-bold', isSelected ? 'text-primary' : 'text-foreground')}>
                    {eq.code}
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">{eq.category}</span>
                </div>
                <div className="truncate text-[13px] font-semibold text-foreground">{eq.name}</div>
                <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <MapPin className="h-3 w-3 shrink-0" />
                  <span className="truncate">{eq.location}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </Card>
  );
};
