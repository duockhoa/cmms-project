import React, { useMemo } from 'react';
import { Cpu } from 'lucide-react';
import { Modal } from '../common/Modal';
import { SearchableSelect } from '../common/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface RequestEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingReq: any | null;
  editFormData: {
    equipmentId: string;
    functionalUnitId: string;
    title: string;
    description: string;
    priority: string;
  };
  setEditFormData: React.Dispatch<React.SetStateAction<RequestEditModalProps['editFormData']>>;
  equipmentList: any[];
  editFunctionalUnits: any[];
  loadingEditUnits: boolean;
  isSubmittingEdit: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const RequestEditModal: React.FC<RequestEditModalProps> = ({
  isOpen,
  onClose,
  editingReq,
  editFormData,
  setEditFormData,
  equipmentList,
  editFunctionalUnits,
  loadingEditUnits,
  isSubmittingEdit,
  onSubmit,
}) => {
  const equipmentOptions = useMemo(() => {
    return equipmentList.map((eq) => ({
      value: eq.id,
      label: `[${eq.code}] ${eq.name}`,
      subLabel: [eq.location, eq.department].filter(Boolean).join(' • '),
      tag: eq.code,
      raw: eq,
    }));
  }, [equipmentList]);

  if (!isOpen || !editingReq) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Chỉnh sửa yêu cầu: ${editingReq?.requestCode || ''}`}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Thiết bị gặp sự cố <span className="text-destructive">*</span></Label>
          <SearchableSelect
            options={equipmentOptions}
            value={editFormData.equipmentId}
            onChange={(val) => setEditFormData({ ...editFormData, equipmentId: val, functionalUnitId: '' })}
            placeholder="Nhập mã máy, tên thiết bị hoặc vị trí..."
            emptyText="Không tìm thấy thiết bị phù hợp"
            required
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-primary" />
              <span>Cụm chức năng lỗi (tùy chọn)</span>
            </Label>
            {loadingEditUnits && (
              <span className="text-[11px] text-muted-foreground">Đang tải danh sách cụm...</span>
            )}
          </div>
          <select
            className="form-select"
            value={editFormData.functionalUnitId}
            onChange={(e) => setEditFormData({ ...editFormData, functionalUnitId: e.target.value })}
            disabled={loadingEditUnits}
          >
            <option value="">-- Toàn bộ thiết bị / Chưa phân loại cụm --</option>
            {editFunctionalUnits.map((fu) => (
              <option key={fu.id} value={fu.id}>
                {fu.code ? `[${fu.code}] ` : ''}{fu.name} {fu.libraryItem?.category ? `(${fu.libraryItem.category})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label>Tiêu đề sự cố <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            value={editFormData.title}
            onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
            placeholder="Băng tải kêu rít, Máy dừng đột ngột..."
          />
        </div>

        <div className="space-y-1.5">
          <Label>Mức độ ưu tiên</Label>
          <select
            className="form-select"
            value={editFormData.priority}
            onChange={(e) => setEditFormData({ ...editFormData, priority: e.target.value })}
          >
            <option value="URGENT">Khẩn cấp (Dừng sản xuất)</option>
            <option value="HIGH">Cao</option>
            <option value="MEDIUM">Trung bình</option>
            <option value="LOW">Thấp</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label>Mô tả chi tiết hiện trạng hư hỏng</Label>
          <Textarea
            rows={3}
            value={editFormData.description}
            onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
            placeholder="Hiện tượng, thời điểm xảy ra..."
          />
        </div>

        <div className="modal-footer pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmittingEdit}>
            Hủy
          </Button>
          <Button type="submit" disabled={isSubmittingEdit}>
            {isSubmittingEdit ? 'Đang lưu...' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
