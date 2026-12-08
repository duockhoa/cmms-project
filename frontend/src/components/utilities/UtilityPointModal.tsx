import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface UtilityModalProps {
  model: UtilitiesPageViewModel;
}

export const UtilityPointModal: React.FC<UtilityModalProps> = ({ model }) => {
  const { editingPoint, pointForm, setPointForm, handleSavePoint, setShowPointModal } = model;

  return (
    <Modal
      isOpen
      onClose={() => setShowPointModal(false)}
      title={editingPoint ? 'Chỉnh sửa điểm đo' : 'Thêm điểm đo / hệ thống'}
      maxWidth="560px"
    >
      <form onSubmit={handleSavePoint} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Mã định danh (Code) <span className="text-destructive">*</span></Label>
            <Input
              type="text"
              required
              value={pointForm.code}
              onChange={(e) => setPointForm({ ...pointForm, code: e.target.value })}
            />
            {editingPoint &&
              pointForm.code.trim().toUpperCase() !== editingPoint.code.trim().toUpperCase() && (
                <p role="note" className="text-[11px] text-amber-700 dark:text-amber-400">
                  Sau khi đổi mã, cần in lại tem QR. Lịch sử ghi số vẫn được giữ nguyên.
                </p>
              )}
          </div>
          <div className="space-y-1.5">
            <Label>Loại tiện ích <span className="text-destructive">*</span></Label>
            <select
              className="form-select"
              value={pointForm.type}
              onChange={(e) => setPointForm({ ...pointForm, type: e.target.value })}
            >
              <option value="ELECTRICITY">Điện (Electricity)</option>
              <option value="WATER">Nước (Water)</option>
              <option value="SYSTEM_AUX">Hệ thống phụ trợ (HVAC, Chiller...)</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Tên hiển thị đồng hồ / hệ thống <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            placeholder="Ví dụ: Tủ điện phân xưởng Mắt Mũi DB-01"
            value={pointForm.name}
            onChange={(e) => setPointForm({ ...pointForm, name: e.target.value })}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Vị trí lắp đặt <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            placeholder="Ví dụ: Tầng 2, Xưởng Mắt Mũi"
            value={pointForm.location}
            onChange={(e) => setPointForm({ ...pointForm, location: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Hệ số nhân (CT)</Label>
            <Input
              type="number"
              step="any"
              value={pointForm.multiplier}
              onChange={(e) =>
                setPointForm({ ...pointForm, multiplier: parseFloat(e.target.value) || 1.0 })
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label>Đơn vị đo</Label>
            <Input
              type="text"
              value={pointForm.unit}
              onChange={(e) => setPointForm({ ...pointForm, unit: e.target.value })}
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-muted/40 p-2.5 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={pointForm.isSupplyMeter}
              onChange={(e) => {
                const checked = e.target.checked;
                setPointForm({
                  ...pointForm,
                  isSupplyMeter: checked,
                  ...(checked ? { isRecycledWater: false, isExcludedFromTotal: false } : {}),
                });
              }}
              className="h-4 w-4"
            />
            <span>Đồng hồ nguồn tổng cấp (Điện lực / Thủy cục)</span>
          </label>

          {pointForm.type === 'WATER' && (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-violet-500/30 bg-violet-500/5 p-2.5 text-xs font-medium text-violet-700 dark:text-violet-400">
              <input
                type="checkbox"
                checked={pointForm.isRecycledWater}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setPointForm({
                    ...pointForm,
                    isRecycledWater: checked,
                    ...(checked ? { isSupplyMeter: false, isExcludedFromTotal: false } : {}),
                  });
                }}
                className="h-4 w-4"
              />
              <span>Đồng hồ nước tái sử dụng / tuần hoàn (loại trừ khỏi tổng sử dụng)</span>
            </label>
          )}

          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/5 p-2.5 text-xs font-medium text-amber-700 dark:text-amber-400">
            <input
              type="checkbox"
              checked={pointForm.isExcludedFromTotal}
              onChange={(e) => {
                const checked = e.target.checked;
                setPointForm({
                  ...pointForm,
                  isExcludedFromTotal: checked,
                  ...(checked ? { isSupplyMeter: false, isRecycledWater: false } : {}),
                });
              }}
              className="h-4 w-4"
            />
            <span>Đồng hồ đối chứng / trung gian nối tiếp</span>
          </label>
        </div>

        <div className="space-y-1.5">
          <Label>Ghi chú mô tả</Label>
          <Textarea
            rows={2}
            value={pointForm.description}
            onChange={(e) => setPointForm({ ...pointForm, description: e.target.value })}
          />
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={() => setShowPointModal(false)}>
            Hủy
          </Button>
          <Button type="submit">{editingPoint ? 'Cập nhật' : 'Lưu điểm đo'}</Button>
        </div>
      </form>
    </Modal>
  );
};
