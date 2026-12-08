import React from 'react';
import { useEquipmentParameterAssignment } from '../../hooks/useEquipmentParameterAssignment';
import { BookOpen, Gauge, RefreshCw, Save, Sliders } from 'lucide-react';
import { useConfirmDialog } from '../common/Toast';
import { EquipmentSelectorPanel } from './equipment-parameters/EquipmentSelectorPanel';
import { OperatingParamsMatrix } from './equipment-parameters/OperatingParamsMatrix';
import { TechnicalSpecsMatrix } from './equipment-parameters/TechnicalSpecsMatrix';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { cn } from '@/lib/utils';

export const EquipmentParameterAssignTab: React.FC = () => {
  const assignment = useEquipmentParameterAssignment();
  const { confirm } = useConfirmDialog();
  const {
    activeSubTab, handleSaveAll, hasChanges, loadInitial, loading, opParamRows, saving,
    selectedEquipment, selectedOpCount, selectedTechCount, setActiveSubTab, techSpecRows,
  } = assignment;

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <Sliders className="h-5 w-5 text-primary" />
            Thiết lập Thông số Kỹ thuật & Tham số Vận hành theo máy
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Tích chọn trực tiếp để gắn thông số vào máy, bỏ tích để hủy liên kết. Nhập giá trị trực tiếp ngay trên bảng.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadInitial} disabled={loading} className="gap-1.5">
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Làm mới
          </Button>

          {selectedEquipment && (
            <Button
              type="button"
              size="sm"
              onClick={handleSaveAll}
              disabled={saving}
              className={cn('gap-1.5', hasChanges && 'ring-2 ring-primary/30')}
            >
              {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Lưu thiết lập
            </Button>
          )}
        </div>
      </div>

      {/* Main Split View */}
      <div className="flex flex-col items-start gap-5 lg:flex-row">
        <EquipmentSelectorPanel model={assignment} confirm={confirm} />

        {/* Right: Interactive Matrix for Selected Equipment */}
        <div className="w-full min-w-0 flex-1">
          {selectedEquipment ? (
            <div className="flex flex-col gap-4">
              {/* Top Banner Info */}
              <Card className="bg-muted/40 px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className="border-primary/30 bg-primary/10 font-mono text-xs font-bold text-primary">
                    {selectedEquipment.code}
                  </Badge>
                  <h4 className="m-0 text-[15px] font-bold text-foreground">
                    {selectedEquipment.name}
                  </h4>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Xưởng: <strong className="text-foreground">{selectedEquipment.location}</strong> &bull; Phân loại:{' '}
                  <strong className="text-foreground">{selectedEquipment.category}</strong>
                </div>
              </Card>

              {/* 2 Main Sub-Tabs */}
              <div className="flex flex-wrap gap-1 border-b border-border">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('TECHNICAL_SPECS')}
                  className={cn(
                    '-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-bold transition-colors',
                    activeSubTab === 'TECHNICAL_SPECS'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  <BookOpen className="h-4 w-4" />
                  <span>1. Thông số Kỹ thuật</span>
                  <Badge variant={activeSubTab === 'TECHNICAL_SPECS' ? 'default' : 'secondary'} className="text-[11px]">
                    {selectedTechCount} / {techSpecRows.length}
                  </Badge>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSubTab('OPERATING_PARAMS')}
                  className={cn(
                    '-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-[13px] font-bold transition-colors',
                    activeSubTab === 'OPERATING_PARAMS'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Gauge className="h-4 w-4" />
                  <span>2. Tham số Vận hành</span>
                  <Badge variant={activeSubTab === 'OPERATING_PARAMS' ? 'default' : 'secondary'} className="text-[11px]">
                    {selectedOpCount} / {opParamRows.length}
                  </Badge>
                </button>
              </div>

              {/* Unsaved Changes Alert */}
              {hasChanges && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <span>
                    ⚠️ Có thay đổi chưa lưu! Bấm <strong>"Lưu thiết lập"</strong> để lưu lại các thông số đã chọn.
                  </span>
                  <Button type="button" size="sm" onClick={handleSaveAll} disabled={saving} className="h-7 gap-1 px-2.5 text-xs">
                    <Save className="h-3.5 w-3.5" /> Lưu ngay
                  </Button>
                </div>
              )}

              <TechnicalSpecsMatrix model={assignment} />
              <OperatingParamsMatrix model={assignment} />
            </div>
          ) : (
            <Card className="p-14 text-center text-sm text-muted-foreground">
              Vui lòng chọn một thiết bị ở danh sách bên trái.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
