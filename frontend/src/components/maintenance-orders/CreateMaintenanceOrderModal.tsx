import React, { useMemo, useState, useEffect } from 'react';
import { Check, Plus, Users } from 'lucide-react';
import { Modal } from '../common/Modal';
import { SearchableSelect } from '../common/SearchableSelect';
import { api } from '../../services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface CreateMaintenanceOrderModalProps {
  isOpen: boolean;
  equipmentList: any[];
  technicians: any[];
  onClose: () => void;
  onCreated: (order: any) => void;
}

export const CreateMaintenanceOrderModal: React.FC<CreateMaintenanceOrderModalProps> = ({
  isOpen,
  equipmentList,
  technicians,
  onClose,
  onCreated,
}) => {
  const [title, setTitle] = useState('');
  const [equipmentId, setEquipmentId] = useState('');
  const [maintenanceType, setMaintenanceType] = useState('PREVENTIVE');
  const [priority, setPriority] = useState('MEDIUM');
  const [description, setDescription] = useState('');
  const [plannedStartDate, setPlannedStartDate] = useState('');
  const [plannedEndDate, setPlannedEndDate] = useState('');
  const [assignedTechnicianIds, setAssignedTechnicianIds] = useState<string[]>([]);
  const [checklistTemplateId, setChecklistTemplateId] = useState('');
  const [templates, setTemplates] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    api
      .getChecklistTemplates()
      .then((res) => setTemplates(Array.isArray(res) ? res : res?.data || []))
      .catch(() => setTemplates([]));
  }, [isOpen]);

  const equipmentOptions = useMemo(
    () =>
      equipmentList.map((eq) => ({
        value: eq.id,
        label: `[${eq.code}] ${eq.name}`,
        subLabel: [eq.location, eq.department].filter(Boolean).join(' • '),
        tag: eq.code,
        raw: eq,
      })),
    [equipmentList],
  );

  const toggleTech = (id: string) => {
    setAssignedTechnicianIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const resetForm = () => {
    setTitle('');
    setEquipmentId('');
    setMaintenanceType('PREVENTIVE');
    setPriority('MEDIUM');
    setDescription('');
    setPlannedStartDate('');
    setPlannedEndDate('');
    setAssignedTechnicianIds([]);
    setChecklistTemplateId('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !equipmentId || !description.trim()) {
      setError('Vui lòng nhập đầy đủ tiêu đề, thiết bị và mô tả công việc bảo trì.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const names = assignedTechnicianIds
        .map((id) => technicians.find((t) => t.id === id)?.name)
        .filter(Boolean);

      const created = await api.createMaintenanceOrder({
        title: title.trim(),
        equipmentId,
        maintenanceType,
        priority,
        description: description.trim(),
        plannedStartDate: plannedStartDate || undefined,
        plannedEndDate: plannedEndDate || undefined,
        assignedTechnicianId: assignedTechnicianIds[0] || undefined,
        assignedTechnicianIds: assignedTechnicianIds.length > 0 ? assignedTechnicianIds : undefined,
        technicianName: names.join(', ') || undefined,
        checklistTemplateId: checklistTemplateId || undefined,
      });

      resetForm();
      onCreated(created);
    } catch (err: any) {
      setError(err?.message || 'Không thể tạo phiếu bảo trì.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Tạo phiếu bảo trì" maxWidth="620px">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Tiêu đề <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Bảo dưỡng định kỳ Máy dập viên"
          />
        </div>

        <div className="space-y-1.5">
          <Label>Thiết bị <span className="text-destructive">*</span></Label>
          <SearchableSelect
            options={equipmentOptions}
            value={equipmentId}
            onChange={(val) => setEquipmentId(val)}
            placeholder="Tìm theo mã hoặc tên thiết bị..."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Loại bảo trì</Label>
            <select
              className="form-select"
              value={maintenanceType}
              onChange={(e) => setMaintenanceType(e.target.value)}
            >
              <option value="PREVENTIVE">Bảo trì định kỳ</option>
              <option value="INSPECTION">Kiểm tra định kỳ</option>
              <option value="CALIBRATION">Hiệu chuẩn</option>
              <option value="ADHOC">Bảo dưỡng đột xuất</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Độ ưu tiên</Label>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Ngày bắt đầu</Label>
            <Input
              type="date"
              value={plannedStartDate}
              onChange={(e) => setPlannedStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Hạn hoàn thành</Label>
            <Input
              type="date"
              value={plannedEndDate}
              onChange={(e) => setPlannedEndDate(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Mẫu Checklist</Label>
          <select
            className="form-select"
            value={checklistTemplateId}
            onChange={(e) => setChecklistTemplateId(e.target.value)}
          >
            <option value="">-- Không chọn --</option>
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                [{tpl.code}] {tpl.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-primary" /> Kỹ thuật viên
          </Label>
          <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border bg-muted/30 p-2.5">
            {technicians.map((tech) => {
              const selected = assignedTechnicianIds.includes(tech.id);
              return (
                <button
                  key={tech.id}
                  type="button"
                  onClick={() => toggleTech(tech.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                    selected
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-card text-foreground hover:bg-accent'
                  )}
                >
                  {selected ? <Check className="h-3 w-3 text-primary" /> : <Plus className="h-3 w-3 text-muted-foreground" />}
                  {tech.name}
                </button>
              );
            })}
            {technicians.length === 0 && (
              <span className="text-xs italic text-muted-foreground">Chưa có kỹ thuật viên.</span>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Nội dung bảo trì <span className="text-destructive">*</span></Label>
          <Textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Nội dung kiểm tra, bôi trơn, vệ sinh..."
          />
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Đang tạo...' : 'Xác nhận'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
