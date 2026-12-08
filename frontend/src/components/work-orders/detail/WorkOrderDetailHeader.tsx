import React, { useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Lock,
  Play,
  Square,
  ShieldCheck,
  XOctagon,
  Loader2,
  Ban,
  Zap,
  Pause,
  X,
} from 'lucide-react';
import { usePermissions } from '../../../hooks/usePermissions';
import { Modal } from '../../common/Modal';
import { PriorityBadge, StatusBadge } from '../../common/Badge';
import { api } from '../../../services/api';
import { useToast } from '../../common/Toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

export const WorkOrderDetailHeader: React.FC<any> = ({
  actionLoading,
  canModify,
  onClose,
  onReload,
  onStatusChangeSuccess,
  setIsAssignExecutorOpen,
  setIsClassifyOpen,
  setIsCompleteFormOpen,
  setIsEscalateOpen,
  setIsPauseFormOpen,
  setIsQaAcceptOpen,
  setIsQaRejectOpen,
  setIsRejectHandoverOpen,
  setIsWorkshopAcceptOpen,
  setQaComment,
  setQaRejectReason,
  setWorkshopComment,
  wo,
  mySession,
  sessionList,
  logs,
  sessionLoading,
  handleStartSession,
  handleOpenStopSession,
  setIsAssessmentModalOpen,
}) => {
  const { can } = usePermissions();
  const toast = useToast();
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  const hasPendingAssessment = Boolean((wo?.requestId || wo?.request) && !wo?.initialAssessment);

  const canAssign = can('work_orders:assign');
  const canExecute = can('work_orders:execute');
  const canEdit = can('work_orders:edit');
  const canClose = can('work_orders:close');
  const canQaVerify = can('work_orders:qa_verify');
  const canCancel = !['VERIFIED', 'CLOSED', 'CANCELLED'].includes(wo.status) && can('work_orders:cancel');

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      toast.error('Lỗi', 'Vui lòng nhập lý do hủy phiếu.');
      return;
    }
    try {
      setIsCancelling(true);
      await api.cancelWorkOrder(wo.id, {
        reason: cancelReason.trim(),
        expectedVersion: wo.version,
      });
      toast.success('Thành công', `Đã hủy phiếu ${wo.orderCode}.`);
      setIsCancelModalOpen(false);
      setCancelReason('');
      if (onReload) onReload();
      if (onStatusChangeSuccess) onStatusChangeSuccess();
    } catch (err: any) {
      toast.error('Lỗi hủy phiếu', err.message);
    } finally {
      setIsCancelling(false);
    }
  };

  const isWorkingStatus = ['ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(wo.status);
  const hasCompletedSession =
    Array.isArray(sessionList) &&
    sessionList.some((s: any) => s.status === 'COMPLETED' || s.status === 'AUTO_CLOSED');
  const hasManualRepairLog =
    Array.isArray(logs) && logs.some((l: any) => l.actionType === 'LOG');
  const hasRepairRecord = hasCompletedSession || hasManualRepairLog;

  const eqName = wo.equipment?.name?.trim() || '';
  const eqCode = wo.equipment?.code?.trim() || '';
  const eqInfo = eqName ? `${eqName}${eqCode ? ` (${eqCode})` : ''}` : '';
  const hasEquipmentInTitle = eqName && wo.title?.toLowerCase().includes(eqName.toLowerCase());
  const displayTitle = hasEquipmentInTitle
    ? wo.title
    : `${wo.title}${eqInfo ? ` – ${eqInfo}` : ''}`;

  return (
    <>
      {/* Title Bar */}
      <div className="flex items-start justify-between gap-3 border-b border-border bg-card px-4 py-3.5 sm:px-6">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {wo.orderCode}
            </Badge>
            <StatusBadge status={wo.status} />
            <PriorityBadge priority={wo.priority} />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-foreground leading-snug break-words">
            {displayTitle}
          </h2>
        </div>
        {onClose && (
          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onClose} aria-label="Đóng">
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Action Toolbar */}
      <div className="border-b border-border bg-card/60 px-4 py-2.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {Boolean(wo?.requestId || wo?.request) && (
            <Button
              size="sm"
              variant="outline"
              disabled={actionLoading}
              onClick={() => setIsAssessmentModalOpen?.(true)}
              className="gap-1.5"
            >
              <Zap className="h-3.5 w-3.5 text-amber-600" /> Đánh giá 4h
            </Button>
          )}

          {canExecute && canModify && isWorkingStatus && (
            <>
              {!mySession ? (
                <Button
                  size="sm"
                  className="bg-emerald-600 text-white hover:bg-emerald-700 gap-1.5"
                  disabled={actionLoading || sessionLoading || hasPendingAssessment}
                  onClick={() => {
                    if (hasPendingAssessment) {
                      toast.warning('Yêu cầu quy trình', 'Vui lòng hoàn thành đánh giá sơ bộ sự cố (4h) trước.');
                      setIsAssessmentModalOpen?.(true);
                      return;
                    }
                    handleStartSession?.();
                  }}
                >
                  {sessionLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  Bắt đầu
                </Button>
              ) : (
                <>
                  <Button
                    size="sm"
                    className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5"
                    disabled={actionLoading || sessionLoading}
                    onClick={() => handleOpenStopSession?.()}
                  >
                    <Square className="h-3.5 w-3.5" /> Chốt phiên
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={actionLoading || sessionLoading}
                    onClick={() => setIsPauseFormOpen(true)}
                    className="gap-1.5"
                  >
                    <Pause className="h-3.5 w-3.5" /> Tạm dừng
                  </Button>
                </>
              )}

              {wo.status === 'IN_PROGRESS' && hasRepairRecord && (
                <Button
                  size="sm"
                  disabled={actionLoading || Boolean(mySession)}
                  onClick={() => {
                    if (mySession) {
                      toast.warning('Chưa chốt phiên', 'Vui lòng chốt phiên làm việc trước khi bàn giao.');
                      return;
                    }
                    setIsCompleteFormOpen(true);
                  }}
                  className="gap-1.5"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Bàn giao
                </Button>
              )}
            </>
          )}

          {canEdit && wo?.handlingRoute === 'WORKSHOP_SELF_HANDLE' && isWorkingStatus && (
            <Button
              size="sm"
              variant="outline"
              disabled={actionLoading}
              onClick={() => setIsEscalateOpen(true)}
              className="gap-1.5"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" /> Hỗ trợ KT
            </Button>
          )}

          {canEdit &&
            !wo.scheduleId &&
            !wo.title?.startsWith('[Định kỳ]') &&
            wo.handlingRoute !== 'TECHNICAL_MAINTENANCE_SUPPORT' &&
            wo.status === 'PENDING' &&
            !wo.classificationResult && (
              <Button
                size="sm"
                variant="outline"
                disabled={actionLoading}
                onClick={() => setIsClassifyOpen(true)}
                className="gap-1.5"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Phân loại
              </Button>
            )}

          {canAssign && wo.status === 'PENDING' && !wo.assignedTechnicianId && (
            <Button
              size="sm"
              disabled={actionLoading}
              onClick={() => setIsAssignExecutorOpen(true)}
              className="gap-1.5"
            >
              <Play className="h-3.5 w-3.5" /> Phân công
            </Button>
          )}

          {canAssign && ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(wo.status) && wo.assignedTechnicianId && (
            <Button
              size="sm"
              variant="outline"
              disabled={actionLoading}
              onClick={() => setIsAssignExecutorOpen(true)}
              className="gap-1.5"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" /> Đổi nhân sự
            </Button>
          )}

          {canClose && wo?.status === 'COMPLETED' && (
            <>
              <Button
                size="sm"
                className="bg-emerald-600 text-white hover:bg-emerald-700 gap-1.5"
                disabled={actionLoading}
                onClick={() => {
                  setWorkshopComment('');
                  setIsWorkshopAcceptOpen(true);
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Nghiệm thu
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={actionLoading}
                onClick={() => setIsRejectHandoverOpen(true)}
                className="gap-1.5"
              >
                <XOctagon className="h-3.5 w-3.5" /> Làm lại
              </Button>
            </>
          )}

          {canQaVerify && wo.status === 'INSPECTION' && (
            <>
              <Button
                size="sm"
                className="bg-violet-600 text-white hover:bg-violet-700 gap-1.5"
                disabled={actionLoading}
                onClick={() => {
                  setQaComment('');
                  setIsQaAcceptOpen(true);
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> QA duyệt
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={actionLoading}
                onClick={() => {
                  setQaRejectReason('');
                  setIsQaRejectOpen(true);
                }}
                className="gap-1.5"
              >
                <XOctagon className="h-3.5 w-3.5" /> QA trả lại
              </Button>
            </>
          )}

          {wo.status === 'INSPECTION' && !canQaVerify && (
            <Badge variant="warning" className="gap-1.5 py-1 px-2.5 text-xs">
              <ShieldCheck className="h-3.5 w-3.5" /> Đã nghiệm thu xưởng • Chờ QA xác nhận
            </Badge>
          )}

          {['VERIFIED', 'CLOSED'].includes(wo.status) && (
            <Badge variant="success" className="gap-1.5 py-1 px-2.5 text-xs">
              <Lock className="h-3.5 w-3.5" /> Đã nghiệm thu hoàn tất
            </Badge>
          )}

          {wo.status === 'CANCELLED' && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
              <Ban className="h-3.5 w-3.5 shrink-0" />
              <span className="font-semibold">Phiếu đã hủy</span>
              {wo.cancelledReason && <span className="text-muted-foreground">• Lý do: {wo.cancelledReason}</span>}
            </div>
          )}

          {canCancel && (
            <Button
              size="sm"
              variant="outline"
              disabled={actionLoading}
              onClick={() => setIsCancelModalOpen(true)}
              className="gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10 ml-auto"
            >
              <Ban className="h-3.5 w-3.5" /> Hủy phiếu
            </Button>
          )}
        </div>
      </div>

      {/* Cancel Modal */}
      {isCancelModalOpen && (
        <Modal
          isOpen={isCancelModalOpen}
          onClose={() => {
            setIsCancelModalOpen(false);
            setCancelReason('');
          }}
          title={`Hủy phiếu ${wo.orderCode}`}
          maxWidth="460px"
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Lý do hủy <span className="text-destructive">*</span></Label>
              <Textarea
                rows={3}
                placeholder="Nhập lý do hủy phiếu..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="modal-footer pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsCancelModalOpen(false);
                  setCancelReason('');
                }}
                disabled={isCancelling}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleConfirmCancel}
                disabled={isCancelling || !cancelReason.trim()}
              >
                {isCancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};
