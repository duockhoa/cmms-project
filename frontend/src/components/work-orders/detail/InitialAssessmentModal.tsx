import React, { useState, useEffect } from 'react';
import { Clock, Package, Loader2 } from 'lucide-react';
import { api } from '../../../services/api';
import { useToast } from '../../common/Toast';
import { Modal } from '../../common/Modal';

interface InitialAssessmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  workOrder: any;
  onSuccess: (updatedWo: any) => void;
}

const PRELIMINARY_CAUSES = [
  'Cơ khí (kẹt cơ, gãy chi tiết, mòn cơ cấu)',
  'Điện & Điều khiển (mất nguồn, lỗi biến tần, PLC)',
  'Cảm biến & Khí nén (hỏng sensor, rò rỉ khí nén)',
  'Kẹt phôi, bao bì, nguyên liệu',
  'Thao tác vận hành chưa đúng',
  'Nhiệt độ / Áp suất / Môi trường không đạt',
  'Khác',
];

export const InitialAssessmentModal: React.FC<InitialAssessmentModalProps> = ({
  isOpen,
  onClose,
  workOrder,
  onSuccess,
}) => {
  const { showToast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [actualCondition, setActualCondition] = useState('');
  const [preliminaryCause, setPreliminaryCause] = useState(PRELIMINARY_CAUSES[0]);
  const [preliminaryCauseDetail, setPreliminaryCauseDetail] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [estimatedCompletionMinutes, setEstimatedCompletionMinutes] = useState(60);
  const [requireSpareParts, setRequireSpareParts] = useState(false);
  const [sparePartsNeeded, setSparePartsNeeded] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (workOrder?.initialAssessment) {
      const ia = workOrder.initialAssessment;
      setActualCondition(ia.actualCondition || '');
      setPreliminaryCause(ia.preliminaryCause || PRELIMINARY_CAUSES[0]);
      setPreliminaryCauseDetail(ia.preliminaryCauseDetail || '');
      setProposedSolution(ia.proposedSolution || '');
      setEstimatedCompletionMinutes(ia.estimatedCompletionMinutes || 60);
      setRequireSpareParts(Boolean(ia.requireSpareParts));
      setSparePartsNeeded(ia.sparePartsNeeded || '');
      setNotes(ia.notes || '');
    } else {
      setActualCondition('');
      setPreliminaryCause(PRELIMINARY_CAUSES[0]);
      setPreliminaryCauseDetail('');
      setProposedSolution('');
      setEstimatedCompletionMinutes(60);
      setRequireSpareParts(false);
      setSparePartsNeeded('');
      setNotes('');
    }
  }, [workOrder?.id, workOrder?.initialAssessment, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actualCondition.trim()) {
      showToast('error', 'Vui lòng nhập hiện trạng thiết bị');
      return;
    }
    if (!proposedSolution.trim()) {
      showToast('error', 'Vui lòng nhập phương án xử lý');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        expectedVersion: workOrder.version,
        actualCondition: actualCondition.trim(),
        preliminaryCause,
        preliminaryCauseDetail: preliminaryCauseDetail.trim() || undefined,
        proposedSolution: proposedSolution.trim(),
        estimatedCompletionMinutes: Number(estimatedCompletionMinutes) || 60,
        requireSpareParts,
        sparePartsNeeded: requireSpareParts ? sparePartsNeeded.trim() : undefined,
        notes: notes.trim() || undefined,
      };

      const res = await api.startWorkOrderWithAssessment(workOrder.id, payload);
      showToast('success', 'Đã lưu đánh giá sơ bộ sự cố');
      onSuccess(res);
      onClose();
    } catch (err: any) {
      showToast('error', err.message || 'Lỗi lưu đánh giá sơ bộ');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Đánh giá sơ bộ • ${workOrder?.orderCode || ''}`} maxWidth="540px">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ backgroundColor: '#f8fafc', borderRadius: '8px', padding: '10px 12px', border: '1px solid #e2e8f0', fontSize: '12.5px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
          <span>Thiết bị: <strong>{workOrder?.equipment?.code} — {workOrder?.equipment?.name}</strong></span>
          {workOrder?.request?.createdAt && (
            <span style={{ color: '#059669', fontWeight: 600 }}>
              Báo lúc: {new Date(workOrder.request.createdAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Hiện trạng thực tế *</label>
          <textarea
            className="form-input"
            rows={2}
            required
            placeholder="Mô tả hiện trạng máy..."
            value={actualCondition}
            onChange={(e) => setActualCondition(e.target.value)}
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Nguyên nhân sơ bộ *</label>
          <select
            className="form-select"
            value={preliminaryCause}
            onChange={(e) => setPreliminaryCause(e.target.value)}
          >
            {PRELIMINARY_CAUSES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          {preliminaryCause === 'Khác' && (
            <input
              type="text"
              className="form-input"
              placeholder="Ghi rõ nguyên nhân..."
              value={preliminaryCauseDetail}
              onChange={(e) => setPreliminaryCauseDetail(e.target.value)}
              style={{ marginTop: '8px' }}
            />
          )}
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Phương án xử lý *</label>
          <input
            type="text"
            className="form-input"
            required
            placeholder="Hướng xử lý khắc phục..."
            value={proposedSolution}
            onChange={(e) => setProposedSolution(e.target.value)}
          />
        </div>

        <div className="grid-2" style={{ gap: '12px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={14} /> Dự kiến xử lý
            </label>
            <select
              className="form-select"
              value={estimatedCompletionMinutes}
              onChange={(e) => setEstimatedCompletionMinutes(Number(e.target.value))}
            >
              <option value={30}>30 phút</option>
              <option value={60}>1 giờ</option>
              <option value={120}>2 giờ</option>
              <option value={240}>4 giờ</option>
              <option value={480}>Cả ca (8 giờ)</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Package size={14} /> Phụ tùng thay thế
            </label>
            <div style={{ display: 'flex', gap: '14px', alignItems: 'center', minHeight: '38px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', cursor: 'pointer' }}>
                <input type="radio" name="requireSpareParts" checked={!requireSpareParts} onChange={() => setRequireSpareParts(false)} />
                Không
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13.5px', cursor: 'pointer' }}>
                <input type="radio" name="requireSpareParts" checked={requireSpareParts} onChange={() => setRequireSpareParts(true)} />
                Có
              </label>
            </div>
          </div>
        </div>

        {requireSpareParts && (
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Linh kiện cần dùng</label>
            <input
              type="text"
              className="form-input"
              placeholder="Tên hoặc mã phụ tùng..."
              value={sparePartsNeeded}
              onChange={(e) => setSparePartsNeeded(e.target.value)}
            />
          </div>
        )}

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Ghi chú</label>
          <input
            type="text"
            className="form-input"
            placeholder="Ghi chú thêm..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Hủy
          </button>
          <button type="submit" className="btn btn-success" disabled={submitting}>
            {submitting ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
