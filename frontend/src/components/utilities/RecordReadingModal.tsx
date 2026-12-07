import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface UtilityModalProps {
  model: UtilitiesPageViewModel;
}

export const RecordReadingModal: React.FC<UtilityModalProps> = ({ model }) => {
  const {
    editModalReading,
    savingEditReading,
    setEditModalReading,
    editReadingForm,
    setEditReadingForm,
    handleConfirmEditReading,
  } = model;

  if (!editModalReading) return null;

  const multiplier = editModalReading.point?.multiplier ?? 1.0;
  const computedConsumption =
    (Number(editReadingForm.readingValue) - Number(editReadingForm.previousValue)) * multiplier;

  return (
    <Modal
      isOpen={Boolean(editModalReading)}
      onClose={() => !savingEditReading && setEditModalReading(null)}
      title="Chỉnh sửa bản ghi chỉ số"
      maxWidth="520px"
    >
      <form onSubmit={handleConfirmEditReading} className="space-y-4">
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Điểm đo:</span>
            <strong className="text-foreground">
              {editModalReading.point?.name} ({editModalReading.point?.code})
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Hệ số nhân (TI / TU):</span>
            <strong className="text-primary">x{multiplier}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Đơn vị đo:</span>
            <span className="font-medium text-foreground">{editModalReading.point?.unit || 'kWh'}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Chỉ số trước <span className="text-destructive">*</span></Label>
            <Input
              type="number"
              step="any"
              required
              value={editReadingForm.previousValue}
              onChange={(e) =>
                setEditReadingForm({ ...editReadingForm, previousValue: parseFloat(e.target.value) || 0 })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Chỉ số ghi nhận <span className="text-destructive">*</span></Label>
            <Input
              type="number"
              step="any"
              required
              value={editReadingForm.readingValue}
              onChange={(e) =>
                setEditReadingForm({ ...editReadingForm, readingValue: parseFloat(e.target.value) || 0 })
              }
            />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
          <div>
            <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              Sản lượng tiêu thụ tính toán
            </div>
            <div className="font-mono text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
              ({editReadingForm.readingValue} - {editReadingForm.previousValue}) × {multiplier}
            </div>
          </div>
          <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">
            +{computedConsumption.toLocaleString()} {editModalReading.point?.unit}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Thời gian ghi số <span className="text-destructive">*</span></Label>
            <Input
              type="datetime-local"
              required
              value={editReadingForm.recordedAt}
              onChange={(e) => setEditReadingForm({ ...editReadingForm, recordedAt: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Ca làm việc</Label>
            <select
              className="form-select"
              value={editReadingForm.shift}
              onChange={(e) => setEditReadingForm({ ...editReadingForm, shift: e.target.value })}
            >
              <option value="ALL">Cả ngày / Tự động</option>
              <option value="SHIFT_1">Ca 1</option>
              <option value="SHIFT_2">Ca 2</option>
              <option value="SHIFT_3">Ca 3</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Ghi chú điều chỉnh</Label>
          <Input
            type="text"
            placeholder="Nhập lý do điều chỉnh..."
            value={editReadingForm.notes}
            onChange={(e) => setEditReadingForm({ ...editReadingForm, notes: e.target.value })}
          />
        </div>

        <div className="modal-footer pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setEditModalReading(null)}
            disabled={savingEditReading}
          >
            Hủy
          </Button>
          <Button type="submit" disabled={savingEditReading}>
            {savingEditReading ? 'Đang lưu...' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
