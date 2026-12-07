import React, { useState } from 'react';
import {
  ArrowRightLeft, CheckCircle2, Lock, Play, Square,
  ShieldCheck, XOctagon, Loader2, Ban, Zap, Pause, X
} from 'lucide-react';
import { usePermissions } from '../../../hooks/usePermissions';
import { Modal } from '../../common/Modal';
import { api } from '../../../services/api';
import { useToast } from '../../common/Toast';

const ActionButton = ({ onClick, disabled, icon: Icon, label, color }: any) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className="action-button-item"
    style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: '6px',
      background: 'none',
      border: 'none',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.5 : 1,
      width: '80px',
      padding: 0,
    }}
  >
    <div
      className="action-grid-btn"
      style={{
        borderRadius: '50%',
        backgroundColor: color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
        width: '44px',
        height: '44px',
      }}
    >
      <Icon size={20} />
    </div>
    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', textAlign: 'center', lineHeight: '1.25' }}>
      {label}
    </span>
  </button>
);

export const WorkOrderDetailHeader: React.FC<any> = ({
  actionLoading, canModify,
  onClose, onReload, onStatusChangeSuccess, setIsAssignExecutorOpen, setIsClassifyOpen, setIsCompleteFormOpen,
  setIsEscalateOpen, setIsPauseFormOpen, setIsQaAcceptOpen,
  setIsQaRejectOpen, setIsRejectHandoverOpen, setIsWorkshopAcceptOpen,
  setQaComment, setQaRejectReason, setWorkshopComment, wo,
  mySession, sessionLoading, handleStartSession, handleOpenStopSession,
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '14px 16px', borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--bg-card)' }}>
        <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#1e3a8a', lineHeight: 1.35, minWidth: 0, wordBreak: 'break-word' }}>
          {displayTitle} <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>• {wo.orderCode}</span>
        </h2>
        {onClose && (
          <button onClick={onClose} className="modal-close-btn" aria-label="Đóng">
            <X size={20} />
          </button>
        )}
      </div>

      {/* Action Strip */}
      <div style={{ padding: '14px 16px', backgroundColor: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)' }}>
        <div className="fabrication-action-grid" style={{ display: 'flex', flexWrap: 'wrap', gap: '14px 12px', justifyContent: 'center', alignItems: 'flex-start' }}>

          {Boolean(wo?.requestId || wo?.request) && (
            <ActionButton
              onClick={() => setIsAssessmentModalOpen?.(true)}
              disabled={actionLoading}
              icon={Zap}
              label="Đánh giá 4h"
              color={wo?.initialAssessment ? (wo.initialAssessment.isWithinSla4h ? '#059669' : '#dc2626') : '#f59e0b'}
            />
          )}

          {canExecute && canModify && isWorkingStatus && (
            <>
              {!mySession ? (
                <ActionButton
                  onClick={() => {
                    if (hasPendingAssessment) {
                      toast.warning('Yêu cầu quy trình', 'Vui lòng hoàn thành đánh giá sơ bộ sự cố (4h) trước.');
                      setIsAssessmentModalOpen?.(true);
                      return;
                    }
                    handleStartSession?.();
                  }}
                  disabled={actionLoading || sessionLoading || hasPendingAssessment}
                  icon={sessionLoading ? Loader2 : Play}
                  label="Bắt đầu"
                  color={hasPendingAssessment ? '#94a3b8' : '#10b981'}
                />
              ) : (
                <>
                  <ActionButton
                    onClick={() => handleOpenStopSession?.()}
                    disabled={actionLoading || sessionLoading}
                    icon={Square}
                    label="Chốt phiên"
                    color="#f59e0b"
                  />
                  <ActionButton
                    onClick={() => setIsPauseFormOpen(true)}
                    disabled={actionLoading || sessionLoading}
                    icon={Pause}
                    label="Tạm dừng"
                    color="#eab308"
                  />
                </>
              )}

              {wo.status === 'IN_PROGRESS' && (
                <ActionButton
                  onClick={() => {
                    if (mySession) {
                      toast.warning('Chưa chốt phiên', 'Vui lòng chốt phiên làm việc trước khi bàn giao.');
                      return;
                    }
                    setIsCompleteFormOpen(true);
                  }}
                  disabled={actionLoading || Boolean(mySession)}
                  icon={CheckCircle2}
                  label="Bàn giao"
                  color={mySession ? '#94a3b8' : '#2563eb'}
                />
              )}
            </>
          )}

          {canEdit && wo?.handlingRoute === 'WORKSHOP_SELF_HANDLE' && isWorkingStatus && (
            <ActionButton onClick={() => setIsEscalateOpen(true)} disabled={actionLoading} icon={ArrowRightLeft} label="Hỗ trợ KT" color="#ef4444" />
          )}

          {canEdit && !wo.scheduleId && !wo.title?.startsWith('[Định kỳ]') && wo.handlingRoute !== 'TECHNICAL_MAINTENANCE_SUPPORT' && wo.status === 'PENDING' && !wo.classificationResult && (
            <ActionButton onClick={() => setIsClassifyOpen(true)} disabled={actionLoading} icon={ShieldCheck} label="Phân loại" color="#f59e0b" />
          )}

          {canAssign && wo.status === 'PENDING' && !wo.assignedTechnicianId && (
            <ActionButton
              onClick={() => setIsAssignExecutorOpen(true)}
              disabled={actionLoading}
              icon={Play}
              label="Phân công"
              color="#3b82f6"
            />
          )}
          {canAssign && ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(wo.status) && wo.assignedTechnicianId && (
            <ActionButton
              onClick={() => setIsAssignExecutorOpen(true)}
              disabled={actionLoading}
              icon={ArrowRightLeft}
              label="Đổi nhân sự"
              color="#6366f1"
            />
          )}

          {canClose && wo?.status === 'COMPLETED' && (
            <>
              <ActionButton
                onClick={() => {
                  setWorkshopComment('');
                  setIsWorkshopAcceptOpen(true);
                }}
                disabled={actionLoading}
                icon={ShieldCheck}
                label="Nghiệm thu"
                color="#059669"
              />
              <ActionButton onClick={() => setIsRejectHandoverOpen(true)} disabled={actionLoading} icon={XOctagon} label="Làm lại" color="#ef4444" />
            </>
          )}

          {canQaVerify && wo.status === 'INSPECTION' && (
            <>
              <ActionButton
                onClick={() => {
                  setQaComment('');
                  setIsQaAcceptOpen(true);
                }}
                disabled={actionLoading}
                icon={ShieldCheck}
                label="QA duyệt"
                color="#7c3aed"
              />
              <ActionButton
                onClick={() => {
                  setQaRejectReason('');
                  setIsQaRejectOpen(true);
                }}
                disabled={actionLoading}
                icon={XOctagon}
                label="QA trả lại"
                color="#ef4444"
              />
            </>
          )}

          {wo.status === 'INSPECTION' && !canQaVerify && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', backgroundColor: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '8px', color: '#b45309', fontSize: '12.5px', fontWeight: 600 }}>
              <ShieldCheck size={16} />
              <span>Đã nghiệm thu xưởng • Chờ QA xác nhận</span>
            </div>
          )}

          {['VERIFIED', 'CLOSED'].includes(wo.status) && (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 12px', backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: '8px', color: '#047857', fontSize: '12.5px', fontWeight: 600 }}>
              <Lock size={16} />
              <span>Đã nghiệm thu hoàn tất</span>
            </div>
          )}

          {wo.status === 'CANCELLED' && (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '4px',
              padding: '10px 14px',
              backgroundColor: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              textAlign: 'center',
              width: '100%',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '13px', color: '#dc2626' }}>
                <Ban size={16} />
                <span>Phiếu đã hủy</span>
              </div>
              {wo.cancelledReason && (
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  Lý do: {wo.cancelledReason}
                </div>
              )}
            </div>
          )}

          {canCancel && (
            <ActionButton
              onClick={() => setIsCancelModalOpen(true)}
              disabled={actionLoading}
              icon={Ban}
              label="Hủy phiếu"
              color="#ef4444"
            />
          )}
        </div>
      </div>

      {/* Modal xác nhận hủy phiếu */}
      {isCancelModalOpen && (
        <Modal
          isOpen={isCancelModalOpen}
          onClose={() => { setIsCancelModalOpen(false); setCancelReason(''); }}
          title={`Hủy phiếu ${wo.orderCode}`}
          maxWidth="460px"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" style={{ fontWeight: 600 }}>
                Lý do hủy <span style={{ color: 'var(--danger)' }}>*</span>
              </label>
              <textarea
                className="form-textarea"
                rows={3}
                placeholder="Nhập lý do hủy phiếu..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => { setIsCancelModalOpen(false); setCancelReason(''); }}
                disabled={isCancelling}
              >
                Hủy
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmCancel}
                disabled={isCancelling || !cancelReason.trim()}
              >
                {isCancelling ? <Loader2 size={15} className="animate-spin" /> : 'Xác nhận'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
};
