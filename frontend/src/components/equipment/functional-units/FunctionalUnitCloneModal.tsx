import React from 'react';
import { Copy } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { Button } from '../../ui/button';
import { Label } from '../../ui/label';
import { Badge } from '../../ui/badge';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const FunctionalUnitCloneModal: React.FC<any> = ({
  allEquipments, cloning, equipmentCode, equipmentName, handleDeselectAllUnits, handleExecuteClone,
  handleSelectAllUnits, handleSelectSourceEquipment, handleToggleUnitSelect,
  isCloneModalOpen, loadingSourceUnits, selectedSourceEqId, selectedUnitIds,
  setIsCloneModalOpen, sourceUnits, units,
}) => {
  if (!isCloneModalOpen) return null;

  return (
    <Modal
      isOpen={isCloneModalOpen}
      onClose={() => !cloning && setIsCloneModalOpen(false)}
      title="Sao chép cụm chức năng từ thiết bị khác"
      maxWidth="600px"
    >
      <div className="flex flex-col gap-4">
        <div className="text-xs text-muted-foreground">
          Chọn một thiết bị tương tự có sẵn để sao chép nhanh toàn bộ hoặc một số cụm chức năng sang <strong className="text-foreground">{equipmentName || equipmentCode}</strong>.
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs font-bold">Chọn thiết bị nguồn *</Label>
          <select
            className={selectClassName}
            value={selectedSourceEqId}
            onChange={(e) => handleSelectSourceEquipment(e.target.value)}
            autoFocus
          >
            <option value="">-- Chọn thiết bị để sao chép cụm chức năng --</option>
            {allEquipments.map((eq: any) => (
              <option key={eq.id} value={eq.id}>
                [{eq.code}] {eq.name} {eq.category ? `(${eq.category})` : ''}
              </option>
            ))}
          </select>
        </div>

        {selectedSourceEqId && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold">Danh sách cụm chức năng ({sourceUnits.length})</Label>
              {sourceUnits.length > 0 && (
                <div className="flex gap-1.5">
                  <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={handleSelectAllUnits}>
                    Chọn tất cả
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-[11px]" onClick={handleDeselectAllUnits}>
                    Bỏ chọn
                  </Button>
                </div>
              )}
            </div>

            {loadingSourceUnits ? (
              <div className="py-6 text-center text-xs text-muted-foreground">Đang tải danh sách cụm...</div>
            ) : sourceUnits.length === 0 ? (
              <div className="rounded-md bg-muted/40 p-5 text-center text-xs text-muted-foreground">
                Thiết bị này chưa có cụm chức năng nào để sao chép.
              </div>
            ) : (
              <div className="flex max-h-[220px] flex-col gap-1.5 overflow-y-auto rounded-lg border border-border bg-muted/30 p-1.5">
                {sourceUnits.map((su: any) => {
                  const currentNames = new Set(units.map((u: any) => u.name.toLowerCase().trim()));
                  const isAlreadyExists = currentNames.has(su.name.toLowerCase().trim());
                  const isChecked = selectedUnitIds.includes(su.id);

                  return (
                    <label
                      key={su.id}
                      className={`flex items-center gap-2.5 rounded-md border px-2.5 py-2 transition-colors ${
                        isAlreadyExists
                          ? 'cursor-not-allowed border-border bg-muted/50 opacity-60'
                          : isChecked
                            ? 'cursor-pointer border-primary bg-primary/10'
                            : 'cursor-pointer border-border bg-card hover:bg-muted/40'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={isAlreadyExists}
                        checked={isChecked && !isAlreadyExists}
                        onChange={() => handleToggleUnitSelect(su.id)}
                        className="h-4 w-4 accent-primary"
                      />
                      <div className="flex-1">
                        <div className="text-xs font-semibold text-foreground">
                          {su.name} <span className="font-mono text-[11px] font-normal text-muted-foreground">({su.code})</span>
                        </div>
                        {su.description && (
                          <div className="text-[11px] text-muted-foreground">{su.description}</div>
                        )}
                      </div>
                      {isAlreadyExists && (
                        <Badge variant="secondary" className="text-[11px]">Đã có trên máy</Badge>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" disabled={cloning} onClick={() => setIsCloneModalOpen(false)}>
            Hủy bỏ
          </Button>
          <Button
            type="button"
            disabled={cloning || selectedUnitIds.length === 0}
            onClick={handleExecuteClone}
            className="gap-1.5"
          >
            <Copy size={14} /> {cloning ? 'Đang sao chép...' : `Sao chép (${selectedUnitIds.length})`}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
