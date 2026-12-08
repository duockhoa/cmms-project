import React, { useMemo } from 'react';
import { Cpu } from 'lucide-react';
import { Modal } from '../common/Modal';
import { SearchableSelect } from '../common/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface CreateScheduleModalProps {
  isOpen: boolean;
  editTarget: any | null;
  formData: any;
  equipmentList: any[];
  checklistTemplates: any[];
  technicians: any[];
  onChange: React.Dispatch<React.SetStateAction<any>>;
  onClose: () => void;
  onCreate: (event: React.FormEvent) => void;
  onUpdate: (event: React.FormEvent) => void;
}

export const CreateScheduleModal: React.FC<CreateScheduleModalProps> = ({
  isOpen,
  editTarget,
  formData,
  equipmentList,
  checklistTemplates,
  technicians,
  onChange,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const update = (field: string, value: unknown) =>
    onChange((current: any) => ({ ...current, [field]: value }));

  const equipmentOptions = useMemo(
    () =>
      equipmentList.map((eq) => ({
        value: eq.id,
        label: `[${eq.code}] ${eq.name}`,
        subLabel: [eq.department, eq.location].filter(Boolean).join(' • '),
        tag: eq.code,
        raw: eq,
      })),
    [equipmentList],
  );

  const technicianOptions = useMemo(
    () => [
      { value: '', label: '-- Chưa phân công --' },
      ...technicians.map((t) => ({
        value: t.id,
        label: t.name,
        subLabel: [t.department, t.specialty || t.role].filter(Boolean).join(' • '),
        tag: t.department || t.specialty || 'KTV',
        raw: t,
      })),
    ],
    [technicians],
  );

  const selectedEquipment = useMemo(
    () => equipmentList.find((eq) => eq.id === formData.equipmentId),
    [equipmentList, formData.equipmentId],
  );

  const isEquipmentDisabled = Boolean(editTarget && editTarget.status !== 'DRAFT');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!formData.equipmentId) return;
    if (editTarget) {
      onUpdate(event);
    } else {
      onCreate(event);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editTarget ? `Chỉnh sửa kế hoạch: ${editTarget.scheduleCode}` : 'Lập kế hoạch bảo trì định kỳ'}
      maxWidth="660px"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Tên kế hoạch bảo trì <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            value={formData.title}
            onChange={(event) => update('title', event.target.value)}
            placeholder="Ví dụ: Bảo dưỡng định kỳ máy dập viên hàng tháng..."
          />
        </div>

        <div className="space-y-1.5">
          <Label>Mô tả quy trình bảo dưỡng</Label>
          <Textarea
            rows={2}
            value={formData.description}
            onChange={(event) => update('description', event.target.value)}
            placeholder="Mô tả các hạng mục kiểm tra, bôi trơn, siết ốc, vệ sinh..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-primary" /> Thiết bị áp dụng <span className="text-destructive">*</span>
            </Label>
            {isEquipmentDisabled ? (
              <Input
                disabled
                value={selectedEquipment ? `[${selectedEquipment.code}] ${selectedEquipment.name}` : '(Chưa chọn thiết bị)'}
                className="bg-muted text-muted-foreground"
              />
            ) : (
              <SearchableSelect
                options={equipmentOptions}
                value={formData.equipmentId || ''}
                onChange={(val) => update('equipmentId', val)}
                placeholder="Tìm mã hoặc tên thiết bị..."
                required
              />
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Loại chu kỳ <span className="text-destructive">*</span></Label>
            <select
              className="form-select"
              value={formData.frequencyType}
              onChange={(event) => update('frequencyType', event.target.value)}
            >
              <option value="DAILY">Hàng ngày</option>
              <option value="WEEKLY">Hàng tuần</option>
              <option value="MONTHLY">Hàng tháng</option>
              <option value="QUARTERLY">Hàng quý (3 tháng)</option>
              <option value="YEARLY">Hàng năm</option>
              <option value="OPERATING_HOURS">Theo giờ vận hành máy</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Khoảng lặp (Interval) <span className="text-destructive">*</span></Label>
            <Input
              type="number"
              min="1"
              required
              value={formData.frequencyInterval}
              onChange={(event) => update('frequencyInterval', Math.max(1, Number(event.target.value)))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Ngày bắt đầu áp dụng <span className="text-destructive">*</span></Label>
            <Input
              type="date"
              required
              value={formData.startDate}
              onChange={(event) => update('startDate', event.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Mẫu Checklist đính kèm</Label>
            <select
              className="form-select"
              value={formData.checklistJson}
              onChange={(event) => update('checklistJson', event.target.value)}
            >
              <option value="">-- Không đính kèm checklist --</option>
              {checklistTemplates.map((template) => (
                <option key={template.id} value={template.id}>
                  [{template.code}] {template.name} ({template.items?.length || 0} mục)
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Kỹ thuật viên phụ trách</Label>
            <SearchableSelect
              options={technicianOptions}
              value={formData.assignedTechnicianId || ''}
              onChange={(val) => update('assignedTechnicianId', val)}
              placeholder="Chọn kỹ thuật viên..."
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Tự động sinh phiếu</Label>
            <select
              className="form-select"
              value={formData.autoGenerate ? 'true' : 'false'}
              onChange={(event) => update('autoGenerate', event.target.value === 'true')}
            >
              <option value="true">Có (Tự động sinh phiếu khi đến hạn)</option>
              <option value="false">Không (Sinh phiếu thủ công)</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Báo trước hạn (ngày)</Label>
            <Input
              type="number"
              min="0"
              value={formData.leadTimeDays}
              onChange={(event) => update('leadTimeDays', Math.max(0, Number(event.target.value)))}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Thời gian dự kiến (phút)</Label>
            <Input
              type="number"
              min="15"
              step="15"
              value={formData.estimatedDurationMinutes}
              onChange={(event) => update('estimatedDurationMinutes', Number(event.target.value))}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Mức ưu tiên mặc định</Label>
            <select
              className="form-select"
              value={formData.defaultPriority}
              onChange={(event) => update('defaultPriority', event.target.value)}
            >
              <option value="LOW">Thấp</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="HIGH">Cao</option>
              <option value="URGENT">Khẩn cấp</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Ghi chú lưu ý</Label>
          <Input
            type="text"
            value={formData.notes}
            onChange={(event) => update('notes', event.target.value)}
            placeholder="Lưu ý an toàn điện, ngắt nguồn máy..."
          />
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit">
            {editTarget ? 'Lưu thay đổi' : 'Tạo kế hoạch'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
