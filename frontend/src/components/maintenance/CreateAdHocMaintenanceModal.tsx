import React, { useState, useMemo, useEffect } from 'react';
import { Check, Loader2, Plus, Users, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { SearchableSelect } from '../common/SearchableSelect';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface CreateAdHocMaintenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  equipmentList: any[];
  technicians: any[];
  checklistTemplates?: any[];
  defaultDate?: string;
}

export const CreateAdHocMaintenanceModal: React.FC<CreateAdHocMaintenanceModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  equipmentList,
  technicians,
  defaultDate,
}) => {
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [plannedDate, setPlannedDate] = useState(defaultDate || new Date().toISOString().split('T')[0]);
  const [priority, setPriority] = useState('MEDIUM');
  const [assignedTechnicianIds, setAssignedTechnicianIds] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setDescription('');
      setEquipmentId(equipmentList[0]?.id || '');
      setPlannedDate(defaultDate || new Date().toISOString().split('T')[0]);
      setPriority('MEDIUM');
      setAssignedTechnicianIds([]);
    }
  }, [isOpen, defaultDate, equipmentList]);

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

  const selectedEquipment = useMemo(
    () => equipmentList.find((eq) => eq.id === equipmentId),
    [equipmentList, equipmentId],
  );

  const selectedTechnicians = useMemo(
    () => technicians.filter((t) => assignedTechnicianIds.includes(t.id)),
    [technicians, assignedTechnicianIds],
  );

  const handleToggleTech = (techId: string) => {
    setAssignedTechnicianIds((prev) =>
      prev.includes(techId) ? prev.filter((id) => id !== techId) : [...prev, techId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!equipmentId) {
      toast.warning('Thiếu thông tin', 'Vui lòng chọn thiết bị cần bảo trì');
      return;
    }
    if (!title.trim()) {
      toast.warning('Thiếu thông tin', 'Vui lòng nhập tên công việc bảo trì');
      return;
    }

    setSaving(true);
    try {
      await api.createMaintenanceOrder({
        title: title.trim(),
        description:
          description.trim() ||
          `Công việc bảo trì đột xuất / phát sinh cho ${selectedEquipment?.name || 'thiết bị'}`,
        equipmentId,
        maintenanceType: 'ADHOC',
        plannedStartDate: new Date(plannedDate).toISOString(),
        scheduledDueDate: new Date(plannedDate).toISOString(),
        priority,
        assignedTechnicianId: assignedTechnicianIds[0] || undefined,
        assignedTechnicianIds: assignedTechnicianIds.length > 0 ? assignedTechnicianIds : undefined,
        technicianName: selectedTechnicians.map((t) => t.name).join(', ') || undefined,
      });

      toast.success('Thành công', 'Đã tạo lịch bảo trì.');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error('Lỗi tạo lịch bảo trì', err.message || 'Không thể tạo công việc');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Tạo lịch bảo trì" maxWidth="620px">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Thiết bị cần bảo trì <span className="text-destructive">*</span></Label>
          <SearchableSelect
            options={equipmentOptions}
            value={equipmentId}
            onChange={(val) => setEquipmentId(val)}
            placeholder="Tìm mã hoặc tên thiết bị..."
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label>Tên công việc bảo trì <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            placeholder="Ví dụ: Bảo dưỡng đột xuất cụm nén khí, tra mỡ gối đỡ..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Ngày thực hiện dự kiến <span className="text-destructive">*</span></Label>
            <Input
              type="date"
              required
              value={plannedDate}
              onChange={(e) => setPlannedDate(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Mức độ ưu tiên</Label>
            <select
              className="form-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              <option value="LOW">Thấp</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="HIGH">Cao</option>
              <option value="URGENT">Khẩn cấp</option>
            </select>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-1.5">
              <Users className="h-4 w-4 text-primary" /> Kỹ thuật viên phụ trách
            </Label>
            {assignedTechnicianIds.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => setAssignedTechnicianIds([])}
              >
                Bỏ chọn ({assignedTechnicianIds.length})
              </Button>
            )}
          </div>

          {selectedTechnicians.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedTechnicians.map((t) => (
                <Badge key={t.id} variant="info" className="gap-1 pr-1">
                  {t.name}
                  <button
                    type="button"
                    onClick={() => handleToggleTech(t.id)}
                    className="rounded-sm hover:bg-primary/20 p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          )}

          <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
            {technicians.map((t) => {
              const isSelected = assignedTechnicianIds.includes(t.id);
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
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Nội dung chi tiết / Yêu cầu kỹ thuật</Label>
          <Textarea
            rows={3}
            placeholder="Mô tả hạng mục kiểm tra, linh kiện cần thay thế..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Hủy
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
