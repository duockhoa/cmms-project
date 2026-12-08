import React, { useState, useEffect } from 'react';
import { Clock, Package, Loader2 } from 'lucide-react';
import { api } from '../../../services/api';
import { useToast } from '../../common/Toast';
import { Modal } from '../../common/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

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
  const [estimatedValue, setEstimatedValue] = useState<string>('1');
  const [estimatedUnit, setEstimatedUnit] = useState<'minutes' | 'hours'>('hours');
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
      const mins = Number(ia.estimatedCompletionMinutes) || 60;
      if (mins >= 60 && mins % 60 === 0) {
        setEstimatedValue(String(mins / 60));
        setEstimatedUnit('hours');
      } else {
        setEstimatedValue(String(mins));
        setEstimatedUnit('minutes');
      }
      setRequireSpareParts(Boolean(ia.requireSpareParts));
      setSparePartsNeeded(ia.sparePartsNeeded || '');
      setNotes(ia.notes || '');
    } else {
      setActualCondition('');
      setPreliminaryCause(PRELIMINARY_CAUSES[0]);
      setPreliminaryCauseDetail('');
      setProposedSolution('');
      setEstimatedValue('1');
      setEstimatedUnit('hours');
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

    const numericEstimate = parseFloat(estimatedValue);
    if (!Number.isFinite(numericEstimate) || numericEstimate <= 0) {
      showToast('error', 'Vui lòng nhập thời gian dự kiến xử lý hợp lệ (> 0)');
      return;
    }
    const estimatedCompletionMinutes = Math.max(
      1,
      Math.round(estimatedUnit === 'hours' ? numericEstimate * 60 : numericEstimate)
    );

    setSubmitting(true);
    try {
      const payload = {
        expectedVersion: workOrder.version,
        actualCondition: actualCondition.trim(),
        preliminaryCause,
        preliminaryCauseDetail: preliminaryCauseDetail.trim() || undefined,
        proposedSolution: proposedSolution.trim(),
        estimatedCompletionMinutes,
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
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Đánh giá sơ bộ • ${workOrder?.orderCode || ''}`}
      maxWidth="540px"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs">
          <span>
            Thiết bị: <strong className="text-foreground">{workOrder?.equipment?.code} — {workOrder?.equipment?.name}</strong>
          </span>
          {workOrder?.request?.createdAt && (
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
              Báo lúc: {new Date(workOrder.request.createdAt).toLocaleString('vi-VN')}
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Hiện trạng thực tế <span className="text-destructive">*</span></Label>
          <Textarea
            rows={2}
            required
            placeholder="Mô tả hiện trạng máy..."
            value={actualCondition}
            onChange={(e) => setActualCondition(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Nguyên nhân sơ bộ <span className="text-destructive">*</span></Label>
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
            <Input
              type="text"
              placeholder="Ghi rõ nguyên nhân..."
              value={preliminaryCauseDetail}
              onChange={(e) => setPreliminaryCauseDetail(e.target.value)}
              className="mt-2"
            />
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Phương án xử lý <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            placeholder="Hướng xử lý khắc phục..."
            value={proposedSolution}
            onChange={(e) => setProposedSolution(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-muted-foreground" /> Dự kiến xử lý <span className="text-destructive">*</span>
            </Label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={estimatedUnit === 'hours' ? '0.25' : '1'}
                step="any"
                required
                placeholder={estimatedUnit === 'hours' ? 'VD: 1.5' : 'VD: 45'}
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
                className="flex-1"
              />
              <div className="inline-flex h-9 shrink-0 items-center rounded-md border border-input bg-muted/40 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setEstimatedUnit('minutes')}
                  className={`h-full rounded-sm px-2.5 font-medium transition-colors ${
                    estimatedUnit === 'minutes'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Phút
                </button>
                <button
                  type="button"
                  onClick={() => setEstimatedUnit('hours')}
                  className={`h-full rounded-sm px-2.5 font-medium transition-colors ${
                    estimatedUnit === 'hours'
                      ? 'bg-background text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Giờ
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5 text-muted-foreground" /> Phụ tùng thay thế
            </Label>
            <div className="flex min-h-[36px] items-center gap-4 text-sm">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="requireSpareParts"
                  checked={!requireSpareParts}
                  onChange={() => setRequireSpareParts(false)}
                />
                <span>Không</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="requireSpareParts"
                  checked={requireSpareParts}
                  onChange={() => setRequireSpareParts(true)}
                />
                <span>Có</span>
              </label>
            </div>
          </div>
        </div>

        {requireSpareParts && (
          <div className="space-y-1.5">
            <Label>Linh kiện cần dùng</Label>
            <Input
              type="text"
              placeholder="Tên hoặc mã phụ tùng..."
              value={sparePartsNeeded}
              onChange={(e) => setSparePartsNeeded(e.target.value)}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Ghi chú</Label>
          <Input
            type="text"
            placeholder="Ghi chú thêm..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button
            type="submit"
            className="bg-emerald-600 text-white hover:bg-emerald-700"
            disabled={submitting}
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
