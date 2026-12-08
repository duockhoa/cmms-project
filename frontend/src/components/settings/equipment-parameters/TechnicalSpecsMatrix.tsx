import React from 'react';
import type { EquipmentParameterAssignmentModel } from '../../../hooks/useEquipmentParameterAssignment';
import { CheckCheck, RefreshCw, Search, XSquare } from 'lucide-react';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Badge } from '../../ui/badge';
import { Card } from '../../ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../ui/table';
import { cn } from '@/lib/utils';

interface TechnicalSpecsMatrixProps {
  model: EquipmentParameterAssignmentModel;
}

export const TechnicalSpecsMatrix: React.FC<TechnicalSpecsMatrixProps> = ({ model }) => {
  const {
    activeSubTab, dataLoading, filteredTechRows, handleSelectAllTech,
    handleTechSpecValueChange, handleToggleTechSpec, selectedTechCount,
    setTechFilterStatus, setTechSearch, techFilterStatus, techSearch, techSpecRows,
  } = model;

  if (activeSubTab !== 'TECHNICAL_SPECS') return null;

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-[250px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Tìm thông số KT..."
              value={techSearch}
              onChange={(e) => setTechSearch(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="inline-flex overflow-hidden rounded-md border border-border bg-card">
            {([
              { id: 'ALL', label: `Tất cả (${techSpecRows.length})` },
              { id: 'SELECTED', label: `Đã chọn (${selectedTechCount})` },
              { id: 'UNSELECTED', label: `Chưa chọn (${techSpecRows.length - selectedTechCount})` },
            ] as const).map((tab, idx) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTechFilterStatus(tab.id)}
                className={cn(
                  'px-2.5 py-1.5 text-xs font-semibold transition-colors',
                  idx > 0 && 'border-l border-border',
                  techFilterStatus === tab.id
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-card text-foreground hover:bg-muted',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={() => handleSelectAllTech(true)} className="h-8 gap-1 text-xs">
            <CheckCheck className="h-3.5 w-3.5" /> Chọn tất cả
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => handleSelectAllTech(false)} className="h-8 gap-1 text-xs">
            <XSquare className="h-3.5 w-3.5" /> Bỏ chọn
          </Button>
        </div>
      </div>

      {/* Direct Table */}
      {dataLoading ? (
        <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
          <RefreshCw className="mb-2 h-5 w-5 animate-spin text-primary" />
          <span className="text-xs">Đang tải danh mục thông số kỹ thuật...</span>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-14 text-center">Áp dụng</TableHead>
                  <TableHead className="min-w-[180px]">Tên thông số kỹ thuật (NSX)</TableHead>
                  <TableHead className="min-w-[180px]">Giá trị danh định (Catalogue NSX)</TableHead>
                  <TableHead className="w-24 text-center">Đơn vị</TableHead>
                  <TableHead className="w-[120px] text-center">Phân nhóm</TableHead>
                  <TableHead>Ghi chú</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTechRows.map(({ row, fullIdx }) => (
                  <TableRow
                    key={row.standardId}
                    className={cn(row.isSelected ? 'bg-primary/5' : 'opacity-65')}
                  >
                    <TableCell className="text-center">
                      <input
                        type="checkbox"
                        checked={row.isSelected}
                        onChange={() => handleToggleTechSpec(fullIdx)}
                        className="h-4 w-4 cursor-pointer accent-primary"
                      />
                    </TableCell>
                    <TableCell>
                      <div
                        onClick={() => handleToggleTechSpec(fullIdx)}
                        className={cn(
                          'cursor-pointer text-[13px]',
                          row.isSelected ? 'font-bold text-foreground' : 'font-medium text-muted-foreground',
                        )}
                      >
                        {row.name}
                      </div>
                      {row.description && (
                        <div className="mt-0.5 text-[11.5px] text-muted-foreground">{row.description}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="text"
                        placeholder={row.isSelected ? 'Nhập giá trị theo máy...' : 'Tích để nhập'}
                        disabled={!row.isSelected}
                        value={row.value}
                        onChange={(e) => handleTechSpecValueChange(fullIdx, 'value', e.target.value)}
                        className={cn('h-8 text-[13px]', row.isSelected && 'font-semibold')}
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      {row.unit ? (
                        <Badge variant="secondary" className="text-[11px] font-semibold">
                          {row.unit}
                        </Badge>
                      ) : '—'}
                    </TableCell>
                    <TableCell className="text-center">
                      {row.category ? (
                        <Badge variant="outline" className="border-primary/30 bg-primary/10 text-[11px] font-semibold text-primary">
                          {row.category}
                        </Badge>
                      ) : '—'}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="text"
                        placeholder="Ghi chú..."
                        disabled={!row.isSelected}
                        value={row.notes}
                        onChange={(e) => handleTechSpecValueChange(fullIdx, 'notes', e.target.value)}
                        className="h-8 text-xs"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
    </div>
  );
};
