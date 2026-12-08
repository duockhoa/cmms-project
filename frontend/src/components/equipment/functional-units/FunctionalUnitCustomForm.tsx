import React from 'react';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { Textarea } from '../../ui/textarea';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const FunctionalUnitCustomForm: React.FC<any> = ({
  allCategories, editingUnit, formData, modalMode, setFormData,
}) => {
  if (!editingUnit && modalMode !== 'CUSTOM') return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="space-y-1">
        <Label className="text-xs font-bold">Tên cụm chức năng *</Label>
        <Input
          type="text"
          placeholder="VD: Cụm bơm áp lực, Cụm băng tải nạp..."
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          required
          autoFocus
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-xs font-semibold">Mã cụm trên máy (Tùy chọn)</Label>
          <Input
            type="text"
            placeholder="Để trống tự sinh (VD: CU-01)"
            value={formData.code}
            onChange={(e) => setFormData({ ...formData, code: e.target.value })}
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs font-semibold">Phân nhóm kỹ thuật</Label>
          <Input
            type="text"
            list="fu-tab-categories-datalist"
            placeholder="Chọn gợi ý hoặc gõ nhóm mới..."
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
          />
          <datalist id="fu-tab-categories-datalist">
            {allCategories.filter((c: string) => c !== 'Tất cả').map((cat: string) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </div>
      </div>

      <div className="space-y-1">
        <Label className="text-xs font-semibold">Trạng thái hoạt động</Label>
        <select
          className={selectClassName}
          value={formData.status}
          onChange={(e) => setFormData({ ...formData, status: e.target.value })}
        >
          <option value="OPERATIONAL">🟢 Hoạt động tốt</option>
          <option value="WARNING">🟡 Cần theo dõi / bảo dưỡng</option>
          <option value="INCIDENT">🔴 Đang có sự cố hỏng</option>
          <option value="INACTIVE">⚪ Ngừng hoạt động</option>
        </select>
      </div>

      <div className="space-y-1">
        <Label className="text-xs font-semibold">Mô tả nhiệm vụ / Thông số cụm này trên máy</Label>
        <Textarea
          rows={2}
          placeholder="VD: Bơm dung dịch rửa áp lực 5-8 bar, motor 3kW..."
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
        />
      </div>
    </div>
  );
};
