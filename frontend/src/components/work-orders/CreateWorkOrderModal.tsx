import React, { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { Modal } from '../common/Modal';
import { SearchableSelect } from '../common/SearchableSelect';
import { TechnicianMultiSelect } from '../common/TechnicianMultiSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface CreateWorkOrderModalProps {
  isOpen: boolean;
  formData: any;
  equipmentList: any[];
  technicians: any[];
  onChange: React.Dispatch<React.SetStateAction<any>>;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
}

export const CreateWorkOrderModal: React.FC<CreateWorkOrderModalProps> = ({
  isOpen,
  formData,
  equipmentList,
  technicians,
  onChange,
  onClose,
  onSubmit,
}) => {
  const update = (field: string, value: any) => onChange((current: any) => ({ ...current, [field]: value }));

  const selectedIds: string[] = Array.isArray(formData.assignedTechnicianIds) ? formData.assignedTechnicianIds : [];

  const equipmentOptions = useMemo(() => {
    return equipmentList.map((eq) => ({
      value: eq.id,
      label: `[${eq.code}] ${eq.name}`,
      subLabel: [eq.location, eq.department].filter(Boolean).join(' • '),
      tag: eq.code,
      raw: eq,
    }));
  }, [equipmentList]);

  const handleTechniciansChange = (newIds: string[]) => {
    const names = newIds.map((id) => technicians.find((t) => t.id === id)?.name).filter(Boolean);
    onChange((current: any) => ({
      ...current,
      assignedTechnicianIds: newIds,
      assignedTechnicianId: newIds[0] || '',
      technicianName: names.join(', '),
    }));
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Tạo phiếu sửa chữa" maxWidth="680px">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Tiêu đề công việc <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            placeholder="Mô tả ngắn gọn công việc (VD: Thay vòng bi trục chính...)"
            value={formData.title}
            onChange={(event) => update('title', event.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Thiết bị <span className="text-destructive">*</span></Label>
            <SearchableSelect
              options={equipmentOptions}
              value={formData.equipmentId}
              onChange={(val) => update('equipmentId', val)}
              placeholder="Nhập mã máy, tên thiết bị hoặc vị trí..."
              emptyText="Không tìm thấy thiết bị phù hợp"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label>Loại phiếu</Label>
            <Input
              type="text"
              value="Sửa chữa sự cố / Đột xuất"
              disabled
              className="bg-muted text-muted-foreground"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Mức ưu tiên</Label>
            <select
              className="form-select"
              value={formData.priority}
              onChange={(event) => update('priority', event.target.value)}
            >
              <option value="LOW">Thấp</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="HIGH">Cao</option>
              <option value="URGENT">Khẩn cấp</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Hạn hoàn thành dự kiến</Label>
            <Input
              type="datetime-local"
              value={formData.plannedEndDate || ''}
              onChange={(event) => update('plannedEndDate', event.target.value)}
            />
          </div>
        </div>

        <TechnicianMultiSelect
          technicians={technicians}
          selectedIds={selectedIds}
          onChange={handleTechniciansChange}
          label="Phân công nhân sự thực hiện"
          loadingText="Đang tải danh sách nhân sự..."
        />

        <div className="space-y-1.5">
          <Label>Mô tả sự cố / nội dung công việc <span className="text-destructive">*</span></Label>
          <Textarea
            rows={3}
            required
            placeholder="Mô tả chi tiết vấn đề hoặc hạng mục cần xử lý..."
            value={formData.description}
            onChange={(event) => update('description', event.target.value)}
          />
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" className="gap-1.5">
            <Plus className="h-4 w-4" /> Tạo phiếu
          </Button>
        </div>
      </form>
    </Modal>
  );
};
