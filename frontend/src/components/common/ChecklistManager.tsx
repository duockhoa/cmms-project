import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { AttachmentManager } from './AttachmentManager';
import { CheckCircle, AlertTriangle, Play, AlertCircle, RefreshCw, FileText } from 'lucide-react';
import { useToast, useConfirmDialog } from './Toast';
import { Modal } from './Modal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface ChecklistManagerProps {
  workOrderId: string;
  workOrderStatus: string;
  onStatusChange?: () => void;
}

export const ChecklistManager: React.FC<ChecklistManagerProps> = ({
  workOrderId,
  workOrderStatus,
  onStatusChange,
}) => {
  const [executions, setExecutions] = useState<any[]>([]);
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const [selectedTechId, setSelectedTechId] = useState('');
  const [creating, setCreating] = useState(false);

  const [activeExec, setActiveExec] = useState<any | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [execData, techData] = await Promise.all([
        api.getChecklistExecutions(workOrderId),
        api.getUsers({ role: 'TECHNICIAN' }),
      ]);
      setExecutions(execData);
      setTechnicians(techData);

      const draft = execData.find((ex: any) => ex.status === 'DRAFT');
      setActiveExec(draft || null);
    } catch {
      setError('Không thể tải thông tin Checklist. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [workOrderId]);

  const handleStartNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTechId) {
      toast.warning('Thiếu thông tin', 'Vui lòng chọn kỹ thuật viên thực hiện!');
      return;
    }

    setCreating(true);
    try {
      const defaultItems = [
        'Vệ sinh & bảo dưỡng ngoài thiết bị',
        'Kiểm tra rò rỉ, ốc vít và kết cấu cơ khí',
        'Đo thông số điện áp (U) và dòng điện (I)',
        'Kiểm tra và thử nghiệm vận hành hệ thống',
      ];

      const newExec = await api.createChecklistExecution(workOrderId, {
        executedById: selectedTechId,
        checklistItems: defaultItems,
      });

      setActiveExec(newExec);
      toast.success('Thành công', 'Khởi tạo checklist mới thành công.');
      loadData();
    } catch (err: any) {
      toast.error('Lỗi', `Khởi tạo checklist thất bại: ${err.message || 'Lỗi không xác định'}`);
    } finally {
      setCreating(false);
    }
  };

  const handleItemChange = async (
    itemIndex: number,
    status: string,
    comment: string,
    currentVersion: number
  ) => {
    if (!activeExec) return;
    try {
      const updatedExec = await api.updateChecklistItem(activeExec.id, {
        itemIndex,
        status,
        comment: comment || undefined,
        expectedVersion: currentVersion,
      });
      setActiveExec(updatedExec);
      setExecutions((prev) => prev.map((ex) => (ex.id === activeExec.id ? updatedExec : ex)));
    } catch (err: any) {
      toast.error('Cập nhật thất bại', err.message || 'Lỗi xung đột phiên làm việc');
      loadData();
    }
  };

  const handleComplete = async () => {
    if (!activeExec) return;

    const failedWithoutComment = activeExec.items.some(
      (it: any) => it.status === 'FAILED' && (!it.comment || it.comment.trim() === '')
    );
    if (failedWithoutComment) {
      toast.warning('Cảnh báo', 'Các mục FAILED bắt buộc phải có ghi chú giải trình.');
      return;
    }

    const hasNotChecked = activeExec.items.some((it: any) => it.status === 'NOT_CHECKED');
    if (hasNotChecked) {
      toast.warning('Chưa hoàn thành', 'Vui lòng kiểm tra toàn bộ hạng mục trước khi hoàn tất.');
      return;
    }

    const ok = await confirm(
      'Hoàn tất Checklist',
      'Bạn có chắc chắn muốn hoàn tất lượt thực hiện Checklist này?',
      { confirmText: 'Hoàn tất', type: 'info' }
    );
    if (!ok) return;

    try {
      const completed = await api.completeChecklistExecution(activeExec.id, {
        expectedVersion: activeExec.version,
      });
      toast.success('Đã hoàn tất', `Kết quả: ${completed.result === 'PASSED' ? 'ĐẠT (PASSED)' : 'HỎNG (FAILED)'}`);
      loadData();
      if (onStatusChange) onStatusChange();
    } catch (err: any) {
      toast.error('Hoàn tất thất bại', err.message || 'Lỗi xung đột phiên làm việc');
      loadData();
    }
  };

  const handleCancel = () => {
    if (!activeExec) return;
    setCancelReason('');
    setShowCancelModal(true);
  };

  const handleConfirmCancel = async () => {
    if (!activeExec || !cancelReason.trim()) return;
    try {
      setCancelling(true);
      await api.cancelChecklistExecution(activeExec.id, {
        expectedVersion: activeExec.version,
        reason: cancelReason.trim(),
      });
      toast.success('Thành công', 'Đã hủy lượt thực hiện checklist.');
      setShowCancelModal(false);
      setCancelReason('');
      loadData();
    } catch (err: any) {
      toast.error('Hủy thất bại', err.message || 'Lỗi xung đột phiên làm việc');
      loadData();
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[150px] items-center justify-center gap-2 text-sm text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin text-primary" />
        <span>Đang tải thông tin checklist...</span>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive/40">
        <CardContent className="p-6 text-center space-y-3">
          <AlertCircle className="mx-auto h-8 w-8 text-destructive" />
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button size="sm" onClick={loadData} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Thử lại
          </Button>
        </CardContent>
      </Card>
    );
  }

  const totalItems = activeExec ? activeExec.items.length : 0;
  const checkedItems = activeExec ? activeExec.items.filter((it: any) => it.status !== 'NOT_CHECKED').length : 0;
  const progressPercent = totalItems > 0 ? Math.round((checkedItems / totalItems) * 100) : 0;
  const isCompleteDisabled = checkedItems < totalItems;
  const isTerminalWO = workOrderStatus === 'CLOSED' || workOrderStatus === 'CANCELLED';

  return (
    <div className="space-y-5">
      {activeExec ? (
        <Card className="border-l-4 border-l-primary">
          <CardContent className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Đang thực hiện Checklist</h3>
                <p className="text-xs text-muted-foreground">
                  Người thực hiện: <strong className="text-foreground">{activeExec.executedBy?.name || 'Chưa phân công'}</strong>
                </p>
              </div>

              <div className="text-right space-y-1">
                <div className="text-xs font-semibold text-foreground">
                  Tiến độ: {checkedItems}/{totalItems} mục ({progressPercent}%)
                </div>
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted ml-auto">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {activeExec.items.map((item: any, idx: number) => {
                const showCommentWarning = item.status === 'FAILED' && (!item.comment || item.comment.trim() === '');
                return (
                  <div key={item.id} className="rounded-lg border border-border bg-muted/30 p-3.5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="text-sm font-semibold text-foreground">
                        {idx + 1}. {item.itemText}
                      </div>

                      <div className="inline-flex rounded-md border border-border bg-card p-0.5 shrink-0">
                        {['NOT_CHECKED', 'PASSED', 'FAILED', 'NA'].map((st) => {
                          const selected = item.status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              className={cn(
                                'rounded px-2 py-1 text-[11px] font-medium transition-colors',
                                selected
                                  ? st === 'PASSED'
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-semibold'
                                    : st === 'FAILED'
                                      ? 'bg-destructive/15 text-destructive font-semibold'
                                      : st === 'NA'
                                        ? 'bg-blue-500/15 text-blue-700 dark:text-blue-400 font-semibold'
                                        : 'bg-muted text-foreground font-semibold'
                                  : 'text-muted-foreground hover:text-foreground'
                              )}
                              onClick={() => handleItemChange(item.itemIndex, st, item.comment || '', activeExec.version)}
                            >
                              {st === 'NOT_CHECKED' ? 'Chưa check' : st}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Ghi chú {item.status === 'FAILED' && <span className="text-destructive">*</span>}
                        </Label>
                        <Input
                          type="text"
                          placeholder={
                            item.status === 'FAILED'
                              ? 'Bắt buộc giải trình nguyên nhân...'
                              : 'Ghi chú thêm thông tin...'
                          }
                          value={item.comment || ''}
                          onChange={(e) => handleItemChange(item.itemIndex, item.status, e.target.value, activeExec.version)}
                          className={cn(showCommentWarning && 'border-destructive')}
                        />
                      </div>

                      <div className="border-t border-border/60 pt-2">
                        <AttachmentManager
                          entityType="ChecklistExecutionItem"
                          entityId={item.id}
                          uploadedById={activeExec.executedById}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="modal-footer pt-2">
              <Button variant="outline" onClick={handleCancel}>
                Hủy lượt
              </Button>
              <Button onClick={handleComplete} disabled={isCompleteDisabled} className="gap-1.5">
                <CheckCircle className="h-4 w-4" /> Hoàn tất
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed bg-muted/20">
          <CardContent className="p-6 text-center space-y-3">
            <FileText className="mx-auto h-9 w-9 text-muted-foreground/70" />
            <div>
              <h3 className="text-sm font-semibold text-foreground">Chưa có lượt Checklist đang thực hiện</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Chọn kỹ thuật viên và bắt đầu thực hiện kiểm tra chất lượng.
              </p>
            </div>

            {!isTerminalWO ? (
              <form onSubmit={handleStartNew} className="mx-auto flex max-w-md flex-col sm:flex-row gap-2">
                <select
                  className="form-select flex-1"
                  value={selectedTechId}
                  onChange={(e) => setSelectedTechId(e.target.value)}
                  required
                >
                  <option value="">-- Chọn kỹ thuật viên thực hiện --</option>
                  {technicians
                    .filter((t) => t.isActive)
                    .map((tech) => (
                      <option key={tech.id} value={tech.id}>
                        {tech.name} ({tech.specialty || 'KTV'})
                      </option>
                    ))}
                </select>
                <Button type="submit" disabled={creating} className="gap-1.5">
                  {creating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  Bắt đầu
                </Button>
              </form>
            ) : (
              <span className="text-xs italic text-muted-foreground">
                Phiếu đã đóng hoặc hủy, không thể tạo mới checklist.
              </span>
            )}
          </CardContent>
        </Card>
      )}

      {executions.filter((ex: any) => ex.status !== 'DRAFT').length > 0 && (
        <div className="space-y-2.5">
          <h4 className="text-sm font-semibold text-foreground">
            Lịch sử thực hiện Checklist ({executions.filter((ex: any) => ex.status !== 'DRAFT').length})
          </h4>
          {executions
            .filter((ex: any) => ex.status !== 'DRAFT')
            .map((ex) => {
              const isPassed = ex.result === 'PASSED';
              return (
                <Card key={ex.id} className="opacity-90">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            ex.status === 'CANCELLED' ? 'secondary' : isPassed ? 'success' : 'destructive'
                          }
                          className="gap-1"
                        >
                          {ex.status === 'CANCELLED' ? (
                            'ĐÃ HỦY'
                          ) : isPassed ? (
                            <>
                              <CheckCircle className="h-3 w-3" /> ĐẠT
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="h-3 w-3" /> KHÔNG ĐẠT
                            </>
                          )}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          Bởi: <strong className="text-foreground">{ex.executedBy?.name || '---'}</strong>
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {ex.completedAt ? new Date(ex.completedAt).toLocaleString('vi-VN') : '---'}
                      </span>
                    </div>

                    <div className="divide-y divide-border/60 border-t border-border pt-2 space-y-2">
                      {ex.items.map((item: any, itemIdx: number) => (
                        <div key={item.id} className="pt-2 first:pt-0 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-foreground">
                              {itemIdx + 1}. {item.itemText}
                            </span>
                            <span
                              className={cn(
                                'font-semibold',
                                item.status === 'PASSED'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : item.status === 'FAILED'
                                    ? 'text-destructive'
                                    : 'text-muted-foreground'
                              )}
                            >
                              {item.status}
                            </span>
                          </div>
                          {item.comment && (
                            <div className="border-l-2 border-border pl-2.5 text-muted-foreground">
                              Ghi chú: {item.comment}
                            </div>
                          )}
                          <div className="pl-2.5">
                            <AttachmentManager
                              entityType="ChecklistExecutionItem"
                              entityId={item.id}
                              disabled={true}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
        </div>
      )}

      <Modal
        isOpen={showCancelModal}
        onClose={() => !cancelling && setShowCancelModal(false)}
        title="Hủy lượt thực hiện Checklist"
        maxWidth="460px"
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Lý do hủy <span className="text-destructive">*</span></Label>
            <Textarea
              rows={3}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Nhập lý do hủy..."
              autoFocus
              disabled={cancelling}
            />
          </div>
          <div className="modal-footer pt-2">
            <Button variant="outline" onClick={() => setShowCancelModal(false)} disabled={cancelling}>
              Hủy
            </Button>
            <Button variant="destructive" onClick={handleConfirmCancel} disabled={cancelling || !cancelReason.trim()}>
              {cancelling ? 'Đang hủy...' : 'Xác nhận'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
