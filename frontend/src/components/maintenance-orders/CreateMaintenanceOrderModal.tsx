import React, { useMemo, useState, useEffect } from 'react';
import { Check, Users } from 'lucide-react';
import { Modal } from '../common/Modal';
import { SearchableSelect } from '../common/SearchableSelect';
import { api } from '../../services/api';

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
        tagColor: '#ecfdf5',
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
      <form onSubmit={handleSubmit}>
        {error && (
          <div style={{ marginBottom: '12px', padding: '10px 12px', borderRadius: '8px', background: '#fef2f2', color: '#b91c1c', fontSize: '13px', border: '1px solid #fecaca' }}>
            {error}
          </div>
        )}

        <div className="form-group">
          <label className="form-label" style={{ fontWeight: 600 }}>Tiêu đề *</label>
          <input
            type="text"
            className="form-input"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Bảo dưỡng định kỳ Máy dập viên"
          />
        </div>

        <div className="form-group">
          <label className="form-label" style={{ fontWeight: 600 }}>Thiết bị *</label>
          <SearchableSelect
            options={equipmentOptions}
            value={equipmentId}
            onChange={(val) => setEquipmentId(val)}
            placeholder="Tìm theo mã hoặc tên thiết bị..."
          />
        </div>

        <div className="grid-2" style={{ gap: '12px' }}>
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>Loại bảo trì</label>
            <select className="form-select" value={maintenanceType} onChange={(e) => setMaintenanceType(e.target.value)}>
              <option value="PREVENTIVE">Bảo trì định kỳ</option>
              <option value="INSPECTION">Kiểm tra định kỳ</option>
              <option value="CALIBRATION">Hiệu chuẩn</option>
              <option value="ADHOC">Bảo dưỡng đột xuất</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>Độ ưu tiên</label>
            <select className="form-select" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="LOW">Thấp</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="HIGH">Cao</option>
              <option value="URGENT">Khẩn cấp</option>
            </select>
          </div>
        </div>

        <div className="grid-2" style={{ gap: '12px' }}>
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>Ngày bắt đầu</label>
            <input
              type="date"
              className="form-input"
              value={plannedStartDate}
              onChange={(e) => setPlannedStartDate(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600 }}>Hạn hoàn thành</label>
            <input
              type="date"
              className="form-input"
              value={plannedEndDate}
              onChange={(e) => setPlannedEndDate(e.target.value)}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" style={{ fontWeight: 600 }}>Mẫu Checklist</label>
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

        <div className="form-group">
          <label className="form-label" style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Users size={14} /> Kỹ thuật viên
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '130px', overflowY: 'auto', padding: '8px', border: '1px solid var(--border-color)', borderRadius: '8px', background: 'var(--bg-secondary)' }}>
            {technicians.map((tech) => {
              const selected = assignedTechnicianIds.includes(tech.id);
              return (
                <button
                  key={tech.id}
                  type="button"
                  onClick={() => toggleTech(tech.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 10px',
                    borderRadius: '999px',
                    fontSize: '12.5px',
                    border: selected ? '1px solid #0d9488' : '1px solid var(--border-color)',
                    background: selected ? '#ccfbf1' : 'var(--bg-primary)',
                    color: selected ? '#0f766e' : 'var(--text-primary)',
                    cursor: 'pointer',
                    fontWeight: selected ? 600 : 400,
                  }}
                >
                  {selected && <Check size={12} />}
                  {tech.name}
                </button>
              );
            })}
            {technicians.length === 0 && <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Chưa có kỹ thuật viên.</span>}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" style={{ fontWeight: 600 }}>Nội dung bảo trì *</label>
          <textarea
            className="form-input"
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Nội dung kiểm tra, bôi trơn, vệ sinh..."
          />
        </div>

        <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Hủy
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Đang tạo...' : 'Xác nhận'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
