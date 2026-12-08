import React, { useMemo, useState } from 'react';
import { Building2, Check, Plus, Search, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export interface TechnicianOption {
  id: string;
  name: string;
  department?: string | null;
  specialty?: string | null;
  employeeCode?: string | null;
  email?: string | null;
}

interface TechnicianMultiSelectProps {
  technicians: TechnicianOption[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  label?: string;
  emptySelectionText?: string;
  loadingText?: string;
  className?: string;
}

const normalizeVi = (value?: string | null) =>
  (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();

export const TechnicianMultiSelect: React.FC<TechnicianMultiSelectProps> = ({
  technicians,
  selectedIds,
  onChange,
  label = 'Phân công nhân sự thực hiện',
  emptySelectionText = 'Chưa phân công (có thể phân công sau)',
  loadingText = 'Chưa có danh sách nhân sự.',
  className,
}) => {
  const [selectedDepartment, setSelectedDepartment] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const departmentOptions = useMemo(() => {
    const counts = new Map<string, number>();
    let unassignedCount = 0;

    for (const t of technicians) {
      const dept = t.department?.trim();
      if (dept) {
        counts.set(dept, (counts.get(dept) || 0) + 1);
      } else {
        unassignedCount += 1;
      }
    }

    const list = Array.from(counts.entries()).sort(([a], [b]) => {
      const aNorm = normalizeVi(a);
      const bNorm = normalizeVi(b);
      const aPriority = aNorm.includes('co dien') || aNorm.includes('ky thuat') || aNorm.includes('bao tri') ? 0 : 1;
      const bPriority = bNorm.includes('co dien') || bNorm.includes('ky thuat') || bNorm.includes('bao tri') ? 0 : 1;
      if (aPriority !== bPriority) return aPriority - bPriority;
      return a.localeCompare(b, 'vi');
    });

    if (unassignedCount > 0) {
      list.push(['__NONE__', unassignedCount]);
    }

    return list;
  }, [technicians]);

  const filteredTechnicians = useMemo(() => {
    const q = normalizeVi(searchQuery);
    return technicians.filter((t) => {
      if (selectedDepartment === '__NONE__') {
        if (t.department?.trim()) return false;
      } else if (selectedDepartment !== 'ALL') {
        if ((t.department || '').trim() !== selectedDepartment) return false;
      }

      if (!q) return true;
      const haystack = normalizeVi(
        [t.name, t.department, t.specialty, t.employeeCode, t.email].filter(Boolean).join(' '),
      );
      return haystack.includes(q);
    });
  }, [technicians, selectedDepartment, searchQuery]);

  const handleToggle = (techId: string) => {
    if (selectedIds.includes(techId)) {
      onChange(selectedIds.filter((id) => id !== techId));
    } else {
      onChange([...selectedIds, techId]);
    }
  };

  return (
    <div className={cn('space-y-2.5 rounded-lg border border-border bg-muted/30 p-3.5', className)}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5">
          <Users className="h-4 w-4 text-primary" />
          <span>{label}</span>
        </Label>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            Đã chọn: <strong className="text-primary">{selectedIds.length}</strong>
          </span>
          {selectedIds.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => onChange([])}
            >
              Bỏ chọn
            </Button>
          )}
        </div>
      </div>

      {/* Selected Badges */}
      <div className="flex min-h-[36px] flex-wrap items-center gap-1.5 rounded-md border border-border bg-card p-2">
        {selectedIds.length === 0 ? (
          <span className="text-xs italic text-muted-foreground">{emptySelectionText}</span>
        ) : (
          selectedIds.map((techId, idx) => {
            const tech = technicians.find((t) => t.id === techId);
            const isPrimary = idx === 0;
            return (
              <Badge
                key={techId}
                variant="outline"
                className={cn(
                  'gap-1 pr-1 text-xs font-medium',
                  isPrimary
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border bg-muted text-foreground',
                )}
              >
                <span>{tech ? tech.name : techId}</span>
                {isPrimary && selectedIds.length > 1 && (
                  <span className="text-[10px] font-bold opacity-80">(Chính)</span>
                )}
                <button
                  type="button"
                  onClick={() => handleToggle(techId)}
                  className="rounded-sm p-0.5 hover:bg-primary/20"
                  title="Bỏ chọn"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            );
          })
        )}
      </div>

      {/* Department Filter + Search Input */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="relative">
          <Building2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <select
            className="form-select h-8 pl-8 text-xs"
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            aria-label="Lọc theo bộ phận"
          >
            <option value="ALL">Tất cả bộ phận ({technicians.length})</option>
            {departmentOptions.map(([dept, count]) => (
              <option key={dept} value={dept}>
                {dept === '__NONE__' ? 'Chưa gắn bộ phận' : dept} ({count})
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên, chuyên môn..."
            className="h-8 bg-card pl-8 pr-7 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
              title="Xóa từ khóa"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Filtered Staff List */}
      <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-md border border-border/60 bg-card/60 p-2">
        {technicians.length === 0 ? (
          <span className="text-xs italic text-muted-foreground">{loadingText}</span>
        ) : filteredTechnicians.length === 0 ? (
          <span className="text-xs italic text-muted-foreground">
            Không tìm thấy nhân sự phù hợp bộ lọc.
          </span>
        ) : (
          filteredTechnicians.map((t) => {
            const isSelected = selectedIds.includes(t.id);
            const meta = [t.department, t.specialty].filter(Boolean).join(' • ');
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleToggle(t.id)}
                title={meta || t.name}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                  isSelected
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border bg-card text-foreground hover:bg-accent',
                )}
              >
                {isSelected ? (
                  <Check className="h-3 w-3 shrink-0 text-primary" />
                ) : (
                  <Plus className="h-3 w-3 shrink-0 text-muted-foreground" />
                )}
                <span>{t.name}</span>
                {selectedDepartment === 'ALL' && t.department && (
                  <span className="text-[10px] text-muted-foreground">({t.department})</span>
                )}
                {selectedDepartment !== 'ALL' && t.specialty && (
                  <span className="text-[10px] text-muted-foreground">({t.specialty})</span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
