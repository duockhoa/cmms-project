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

interface OperatingParamsMatrixProps {
  model: EquipmentParameterAssignmentModel;
}

export const OperatingParamsMatrix: React.FC<OperatingParamsMatrixProps> = ({ model }) => {
  const {
    activeSubTab, dataLoading, filteredOpRows, handleOpParamValueChange,
    handleSelectAllOp, handleToggleOpParam, opFilterStatus, opParamRows, opSearch,
    selectedOpCount, setOpFilterStatus, setOpSearch,
  } = model;

  if (activeSubTab !== 'OPERATING_PARAMS') return null;

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-[250px]">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Tìm tham số vận hành..."
              value={opSearch}
              onChange={(e) => setOpSearch(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="inline-flex overflow-hidden rounded-md border border-border bg-card">
            {([
              { id: 'ALL', label: `Tất cả (${opParamRows.length})` },
              { id: 'SELECTED', label: `Đã chọn (${selectedOpCount})` },
              { id: 'UNSELECTED', label: `Chưa chọn (${opParamRows.length - selectedOpCount})` },
            ] as const).map((tab, idx) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOpFilterStatus(tab.id)}
                className={cn(
                  'px-2.5 py-1.5 text-xs font-semibold transition-colors',
                  idx > 0 && 'border-l border-border',
                  opFilterStatus === tab.id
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
          <Button type="button" variant="outline" size="sm" onClick={() => handleSelectAllOp(true)} className="h-8 gap-1 text-xs">
            <CheckCheck className="h-3.5 w-3.5" /> Chọn tất cả
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => handleSelectAllOp(false)} className="h-8 gap-1 text-xs">
            <XSquare className="h-3.5 w-3.5" /> Bỏ chọn
          </Button>
        </div>
      </div>

      {/* Direct Table */}
      {dataLoading ? (
        <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
          <RefreshCw className="mb-2 h-5 w-5 animate-spin text-primary" />
          <span className="text-xs">Đang tải danh mục tham số vận hành...</span>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-14 text-center">Theo dõi</TableHead>
                  <TableHead className="min-w-[180px]">Tên tham số vận hành</TableHead>
                  <TableHead className="w-20 text-center">Đơn vị</TableHead>
                  <TableHead className="w-[125px] text-center">Tiêu chuẩn Min</TableHead>
                  <TableHead className="w-[125px] text-center">Tiêu chuẩn Max</TableHead>
                  <TableHead className="w-[125px] text-center">Giá trị chuẩn</TableHead>
                  <TableHead className="w-[110px] text-center">Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOpRows.map(({ row, fullIdx }) => (
                  <TableRow
                    key={row.standardId}
                    className={cn(row.isSelected ? 'bg-primary/5' : 'opacity-65')}
                  >
                    <TableCell className="text-center">
                      <input
                        type="checkbox"
                        checked={row.isSelected}
                        onChange={() => handleToggleOpParam(fullIdx)}
                        className="h-4 w-4 cursor-pointer accent-primary"
                      />
                    </TableCell>
                    <TableCell>
                      <div
                        onClick={() => handleToggleOpParam(fullIdx)}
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
                    <TableCell className="text-center">
                      {row.unit ? (
                        <Badge variant="secondary" className="text-[11px] font-semibold">
                          {row.unit}
                        </Badge>
                      ) : '—'}
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="any"
                        placeholder="Min..."
                        disabled={!row.isSelected}
                        value={row.minSpec}
                        onChange={(e) => handleOpParamValueChange(fullIdx, 'minSpec', e.target.value)}
                        className="h-8 text-center text-[13px] font-semibold"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="any"
                        placeholder="Max..."
                        disabled={!row.isSelected}
                        value={row.maxSpec}
                        onChange={(e) => handleOpParamValueChange(fullIdx, 'maxSpec', e.target.value)}
                        className="h-8 text-center text-[13px] font-semibold"
                      />
                    </TableCell>
                    <TableCell>
                      <Input
                        type="number"
                        step="any"
                        placeholder="Chuẩn..."
                        disabled={!row.isSelected}
                        value={row.standardValue}
                        onChange={(e) => handleOpParamValueChange(fullIdx, 'standardValue', e.target.value)}
                        className="h-8 text-center text-[13px]"
                      />
                    </TableCell>
                    <TableCell className="text-center">
                      {row.isSelected ? (
                        <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-400">
                          Đang theo dõi
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[11px] text-muted-foreground">
                          Không dùng
                        </Badge>
                      )}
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
