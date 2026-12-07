import React, { useMemo } from 'react';
import { Plus, X, Check, Users } from 'lucide-react';
import { Modal } from '../common/Modal';
import { SearchableSelect } from '../common/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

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

  const handleToggleTech = (techId: string) => {
    const newIds = selectedIds.includes(techId)
      ? selectedIds.filter((id) => id !== techId)
      : [...selectedIds, techId];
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

        <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label className="flex items-center gap-1.5">
              <Users className="h-4 w-4 text-primary" />
              <span>Phân công nhân sự thực hiện</span>
            </Label>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">
                Đã chọn: <strong className="text-primary">{selectedIds.length}</strong>
              </span>
              {selectedIds.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={() => {
                    onChange((current: any) => ({
                      ...current,
                      assignedTechnicianIds: [],
                      assignedTechnicianId: '',
                      technicianName: '',
                    }));
                  }}
                >
                  Bỏ chọn
                </Button>
              )}
            </div>
          </div>

          <div className="flex min-h-[36px] flex-wrap items-center gap-1.5 rounded-md border border-border bg-card p-2">
            {selectedIds.length === 0 ? (
              <span className="text-xs italic text-muted-foreground">
                Chưa phân công (có thể phân công sau)
              </span>
            ) : (
              selectedIds.map((techId) => {
                const tech = technicians.find((t) => t.id === techId);
                return (
                  <Badge key={techId} variant="info" className="gap-1 pr-1">
                    {tech ? tech.name : techId}
                    <button
                      type="button"
                      onClick={() => handleToggleTech(techId)}
                      className="rounded-sm hover:bg-primary/20 p-0.5"
                      title="Bỏ chọn"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                );
              })
            )}
          </div>

          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pt-0.5">
            {technicians.map((t) => {
              const isSelected = selectedIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleToggleTech(t.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                    isSelected
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-card text-foreground hover:bg-accent'
                  )}
                >
                  {isSelected ? <Check className="h-3 w-3 text-primary" /> : <Plus className="h-3 w-3 text-muted-foreground" />}
                  <span>{t.name}</span>
                  {t.specialty && <span className="opacity-70 text-[10px]">({t.specialty})</span>}
                </button>
              );
            })}
            {technicians.length === 0 && (
              <span className="text-xs italic text-muted-foreground">Đang tải danh sách nhân sự...</span>
            )}
          </div>
        </div>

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
