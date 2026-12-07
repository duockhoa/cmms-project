import React, { useEffect, useState, useCallback } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  CheckCircle2,
  ShieldCheck,
  XCircle,
  Users,
  ClipboardCheck,
  Clock,
  Package,
  FileText,
  Trash2,
  Plus,
  Square,
  Calendar,
} from 'lucide-react';
import { api } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';
import { useToast } from '../common/Toast';
import { StatusBadge } from '../common/Badge';
import { Modal } from '../common/Modal';

interface MaintenanceOrderDetailViewProps {
  orderId: string;
  technicians: any[];
  onBack: () => void;
  onRefreshList: () => void;
}

const MAINTENANCE_TYPE_LABELS: Record<string, string> = {
  PREVENTIVE: 'Bảo trì định kỳ',
  INSPECTION: 'Kiểm tra định kỳ',
  CALIBRATION: 'Hiệu chuẩn / Thẩm định',
  ADHOC: 'Bảo dưỡng đột xuất',
};

export const MaintenanceOrderDetailView: React.FC<MaintenanceOrderDetailViewProps> = ({
  orderId,
  technicians,
  onBack,
  onRefreshList,
}) => {
  const { can } = usePermissions();
  const toast = useToast();

  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'checklist' | 'logs' | 'sessions' | 'materials' | 'history'>('overview');
  const [activeSession, setActiveSession] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  // Modals
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedTechIds, setSelectedTechIds] = useState<string[]>([]);
  const [isPauseOpen, setIsPauseOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState('');
  const [isHandoverOpen, setIsHandoverOpen] = useState(false);
  const [handoverForm, setHandoverForm] = useState({ workDone: '', equipmentStatusAfter: 'OPERATIONAL', testResult: '', conclusion: '', recommendations: '' });
  const [actionModal, setActionModal] = useState<null | { type: 'accept_handover' | 'reject_handover' | 'qa_verify' | 'qa_reject' | 'close' | 'cancel'; title: string; requireReason: boolean }>(null);
  const [actionNote, setActionNote] = useState('');

  // Inline log form
  const [logContent, setLogContent] = useState('');
  const [logResult, setLogResult] = useState('');

  // Inline checklist template selector
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  // Inline spare parts
  const [inventoryList, setInventoryList] = useState<any[]>([]);
  const [selectedInvId, setSelectedInvId] = useState('');
  const [itemQty, setItemQty] = useState(1);

  // Session stop modal
  const [isStopSessionOpen, setIsStopSessionOpen] = useState(false);
  const [sessionNotes, setSessionNotes] = useState('');

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const [detail, session] = await Promise.all([
        api.getMaintenanceOrderDetail(orderId),
        api.getActiveMaintenanceSession(orderId).catch(() => null),
      ]);
      setOrder(detail);
      setActiveSession(session);
      setSelectedTechIds(
        Array.isArray(detail.assignedTechnicianIds) && detail.assignedTechnicianIds.length > 0
          ? detail.assignedTechnicianIds
          : detail.assignedTechnicianId
            ? [detail.assignedTechnicianId]
            : [],
      );
    } catch (err: any) {
      toast.error(err?.message || 'Không thể tải chi tiết phiếu bảo trì.');
    } finally {
      setLoading(false);
    }
  }, [orderId, toast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (activeTab === 'checklist' && templates.length === 0) {
      api.getChecklistTemplates().then((res) => setTemplates(Array.isArray(res) ? res : res?.data || [])).catch(() => {});
    }
    if (activeTab === 'materials' && inventoryList.length === 0) {
      api.getInventory().then((res) => setInventoryList(Array.isArray(res) ? res : res?.data || [])).catch(() => {});
    }
  }, [activeTab, templates.length, inventoryList.length]);

  const runAction = async (fn: () => Promise<any>, successMsg: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(successMsg);
      await loadDetail();
      onRefreshList();
    } catch (err: any) {
      toast.error(err?.message || 'Thao tác thất bại.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && !order) {
    return <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải chi tiết phiếu bảo trì...</div>;
  }

  if (!order) {
    return (
      <div className="card" style={{ padding: '40px', textAlign: 'center' }}>
        <p>Không tìm thấy phiếu bảo trì.</p>
        <button className="btn btn-secondary" onClick={onBack}>Quay lại danh sách</button>
      </div>
    );
  }

  const isClosedOrCancelled = ['CLOSED', 'CANCELLED'].includes(order.status);
  const canAssign = can('maintenance_orders:assign') && !isClosedOrCancelled;
  const canExecute = can('maintenance_orders:execute') && !isClosedOrCancelled;
  const canClose = can('maintenance_orders:close');
  const canQaVerify = can('maintenance_orders:qa_verify');
  const canCancel = can('maintenance_orders:cancel') && !isClosedOrCancelled;
  const canDelete = can('maintenance_orders:delete');
  const canEditMaterials = (can('inventory:out') || can('maintenance_orders:edit')) && !isClosedOrCancelled;

  const handleAssignSubmit = () =>
    runAction(async () => {
      await api.assignMaintenanceOrder(order.id, {
        assignedTechnicianId: selectedTechIds[0] || undefined,
        assignedTechnicianIds: selectedTechIds,
        expectedVersion: order.version,
      });
      setIsAssignOpen(false);
    }, 'Đã cập nhật phân công kỹ thuật viên bảo trì.');

  const handlePauseSubmit = () => {
    if (!pauseReason.trim()) return toast.error('Vui lòng nhập lý do tạm dừng.');
    return runAction(async () => {
      await api.pauseMaintenanceOrder(order.id, pauseReason.trim(), order.version);
      setPauseReason('');
      setIsPauseOpen(false);
    }, 'Đã tạm dừng phiếu bảo trì.');
  };

  const handleHandoverSubmit = () => {
    if (!handoverForm.workDone.trim()) return toast.error('Vui lòng mô tả công việc bảo trì đã thực hiện.');
    return runAction(async () => {
      await api.submitMaintenanceHandover(order.id, {
        ...handoverForm,
        expectedVersion: order.version,
      });
      setIsHandoverOpen(false);
    }, 'Đã hoàn thành & gửi bàn giao nghiệm thu.');
  };

  const handleConfirmActionModal = () => {
    if (!actionModal) return;
    if (actionModal.requireReason && !actionNote.trim()) {
      toast.error('Vui lòng nhập lý do.');
      return;
    }
    return runAction(async () => {
      const note = actionNote.trim();
      if (actionModal.type === 'accept_handover') {
        await api.acceptMaintenanceHandover(order.id, { comment: note || undefined, expectedVersion: order.version });
      } else if (actionModal.type === 'reject_handover') {
        await api.rejectMaintenanceHandover(order.id, { reason: note, expectedVersion: order.version });
      } else if (actionModal.type === 'qa_verify') {
        await api.qaVerifyMaintenanceOrder(order.id, { comment: note || undefined, expectedVersion: order.version });
      } else if (actionModal.type === 'qa_reject') {
        await api.qaRejectMaintenanceOrder(order.id, { reason: note, expectedVersion: order.version });
      } else if (actionModal.type === 'close') {
        await api.closeMaintenanceOrder(order.id, { comment: note || undefined, expectedVersion: order.version });
      } else if (actionModal.type === 'cancel') {
        await api.cancelMaintenanceOrder(order.id, note, order.version);
      }
      setActionNote('');
      setActionModal(null);
    }, 'Đã cập nhật trạng thái phiếu bảo trì.');
  };

  const handleCreateChecklist = async () => {
    let checklistItems: string[] = [];
    if (selectedTemplateId) {
      const tpl = templates.find((t) => t.id === selectedTemplateId);
      checklistItems = (tpl?.items || []).map((i: any) => i.itemText).filter(Boolean);
    }
    await runAction(
      () => api.createMaintenanceChecklistExecution(order.id, checklistItems.length > 0 ? { checklistItems } : {}),
      'Đã khởi tạo phiếu kiểm tra Checklist bảo trì.',
    );
  };

  const handleUpdateChecklistItem = async (execution: any, item: any, nextStatus: 'PASS' | 'FAIL' | 'NA') => {
    await runAction(
      () =>
        api.updateChecklistItem(execution.id, {
          itemIndex: item.itemIndex,
          status: nextStatus,
          expectedVersion: execution.version,
        }),
      'Đã cập nhật hạng mục checklist.',
    );
  };

  const handleCompleteChecklist = async (execution: any) => {
    await runAction(
      () =>
        api.completeChecklistExecution(execution.id, {
          expectedVersion: execution.version,
        }),
      'Đã hoàn thành & phê duyệt checklist.',
    );
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logContent.trim()) return;
    await runAction(async () => {
      await api.createMaintenanceExecutionLog(order.id, {
        content: logContent.trim(),
        result: logResult.trim() || undefined,
      });
      setLogContent('');
      setLogResult('');
    }, 'Đã ghi nhật ký bảo trì.');
  };

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvId || itemQty <= 0) return;
    await runAction(async () => {
      await api.addMaintenanceOrderItem(order.id, selectedInvId, itemQty);
      setSelectedInvId('');
      setItemQty(1);
    }, 'Đã thêm vật tư vào phiếu bảo trì.');
  };

  const handleDeleteOrder = async () => {
    if (!window.confirm(`Xác nhận xóa vĩnh viễn phiếu bảo trì ${order.orderCode}?`)) return;
    setBusy(true);
    try {
      await api.deleteMaintenanceOrder(order.id);
      toast.success(`Đã xóa phiếu bảo trì ${order.orderCode}.`);
      onRefreshList();
      onBack();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa phiếu bảo trì.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header Bar */}
      <div className="card" style={{ padding: '18px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
            <button className="btn btn-secondary" onClick={onBack} style={{ padding: '6px 10px' }}>
              <ArrowLeft size={16} />
            </button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '15px', color: '#0f766e', background: '#ccfbf1', padding: '2px 8px', borderRadius: '6px' }}>
                  {order.orderCode}
                </span>
                <StatusBadge status={order.status} />
                <StatusBadge status={order.priority} />
                <span style={{ fontSize: '12px', padding: '2px 8px', borderRadius: '999px', background: '#f1f5f9', color: '#334155', fontWeight: 500 }}>
                  {MAINTENANCE_TYPE_LABELS[order.maintenanceType] || order.maintenanceType}
                </span>
              </div>
              <h2 style={{ margin: '8px 0 4px', fontSize: '18px', fontWeight: 700 }}>{order.title}</h2>
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                <span>Thiết bị: <strong>[{order.equipment?.code}] {order.equipment?.name}</strong></span>
                {order.equipment?.location && <span>Vị trí: {order.equipment.location}</span>}
                {order.schedule && <span>Kế hoạch: <strong>{order.schedule.scheduleCode}</strong></span>}
                <span>Phụ trách: <strong>{order.technicianName || 'Chưa phân công'}</strong></span>
              </div>
            </div>
          </div>

          {/* Workflow Action Buttons */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', width: '100%' }}>
            {canAssign && (
              <button className="btn btn-secondary" disabled={busy} onClick={() => setIsAssignOpen(true)}>
                <Users size={15} /> {order.assignedTechnicianId ? 'Đổi nhân sự' : 'Phân công'}
              </button>
            )}

            {canExecute && (order.status === 'PENDING' || order.status === 'ASSIGNED') && (
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() => runAction(() => api.startMaintenanceOrder(order.id, order.version), 'Đã bắt đầu bảo trì.')}
              >
                <Play size={15} /> Bắt đầu
              </button>
            )}

            {canExecute && order.status === 'IN_PROGRESS' && (
              <>
                {!activeSession ? (
                  <button
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => runAction(() => api.startMaintenanceSession(order.id, {}), 'Đã bắt đầu ca làm.')}
                  >
                    <Clock size={15} /> Bấm giờ
                  </button>
                ) : (
                  <button className="btn btn-warning" disabled={busy} onClick={() => setIsStopSessionOpen(true)}>
                    <Square size={15} /> Chốt ca
                  </button>
                )}
                <button className="btn btn-secondary" disabled={busy} onClick={() => setIsPauseOpen(true)}>
                  <Pause size={15} /> Tạm dừng
                </button>
                <button
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => {
                    setHandoverForm((f) => ({ ...f, workDone: f.workDone || order.summary || '' }));
                    setIsHandoverOpen(true);
                  }}
                >
                  <CheckCircle2 size={15} /> Bàn giao
                </button>
              </>
            )}

            {canExecute && order.status === 'ON_HOLD' && (
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() => runAction(() => api.resumeMaintenanceOrder(order.id, order.version), 'Đã tiếp tục bảo trì.')}
              >
                <Play size={15} /> Tiếp tục
              </button>
            )}

            {canClose && order.status === 'COMPLETED' && (
              <>
                <button
                  className="btn btn-success"
                  disabled={busy}
                  onClick={() => setActionModal({ type: 'accept_handover', title: 'Nghiệm thu bàn giao (Xưởng)', requireReason: false })}
                >
                  <CheckCircle2 size={15} /> Nghiệm thu
                </button>
                <button
                  className="btn btn-danger"
                  disabled={busy}
                  onClick={() => setActionModal({ type: 'reject_handover', title: 'Yêu cầu xử lý lại', requireReason: true })}
                >
                  <XCircle size={15} /> Làm lại
                </button>
              </>
            )}

            {canQaVerify && order.status === 'INSPECTION' && (
              <>
                <button
                  className="btn btn-primary"
                  style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
                  disabled={busy}
                  onClick={() => setActionModal({ type: 'qa_verify', title: 'Nghiệm thu GMP (QA)', requireReason: false })}
                >
                  <ShieldCheck size={15} /> QA duyệt
                </button>
                <button
                  className="btn btn-danger"
                  disabled={busy}
                  onClick={() => setActionModal({ type: 'qa_reject', title: 'QA yêu cầu xử lý lại', requireReason: true })}
                >
                  <XCircle size={15} /> Làm lại
                </button>
              </>
            )}

            {canClose && order.status === 'VERIFIED' && (
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() => setActionModal({ type: 'close', title: 'Đóng phiếu bảo trì', requireReason: false })}
              >
                <CheckCircle2 size={15} /> Đóng phiếu
              </button>
            )}

            {canCancel && (
              <button
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => setActionModal({ type: 'cancel', title: 'Hủy phiếu bảo trì', requireReason: true })}
              >
                Hủy phiếu
              </button>
            )}

            {canDelete && (
              <button className="btn btn-danger" disabled={busy} onClick={handleDeleteOrder} title="Xóa phiếu bảo trì">
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div style={{ display: 'flex', gap: '6px', borderBottom: '1px solid var(--border-color)', paddingBottom: '8px', flexWrap: 'wrap' }}>
        {[
          { id: 'overview', label: 'Thông tin chung', icon: FileText },
          { id: 'checklist', label: `Checklist bảo trì (${order.checklistExecutions?.length || 0})`, icon: ClipboardCheck },
          { id: 'logs', label: `Nhật ký thực hiện (${order.executionLogs?.length || 0})`, icon: FileText },
          { id: 'sessions', label: `Ca làm việc (${order.workSessions?.length || 0})`, icon: Clock },
          { id: 'materials', label: `Vật tư (${order.items?.length || 0})`, icon: Package },
          { id: 'history', label: `Lịch sử GMP (${order.workflowHistory?.length || 0})`, icon: Calendar },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`btn ${active ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '13px', padding: '6px 12px' }}
            >
              <Icon size={14} /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="card" style={{ padding: '20px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Mô tả công việc bảo trì</div>
            <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px' }}>{order.description}</div>
          </div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Kết quả / Nội dung đã thực hiện</div>
            <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px' }}>{order.summary || 'Chưa ghi nhận'}</div>
          </div>
          <div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>Khuyến nghị sau bảo trì</div>
            <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px' }}>{order.recommendations || 'Không có'}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '13px' }}>
            <div><span style={{ color: 'var(--text-muted)' }}>Hạn định kỳ:</span><br /><strong>{order.scheduledDueDate ? new Date(order.scheduledDueDate).toLocaleDateString('vi-VN') : '—'}</strong></div>
            <div><span style={{ color: 'var(--text-muted)' }}>Giờ công thực tế:</span><br /><strong>{order.actualHours || 0} giờ</strong></div>
            <div><span style={{ color: 'var(--text-muted)' }}>Chi phí vật tư:</span><br /><strong>{(order.totalCost || 0).toLocaleString('vi-VN')} đ</strong></div>
            <div><span style={{ color: 'var(--text-muted)' }}>Ngày tạo:</span><br /><strong>{new Date(order.createdAt).toLocaleString('vi-VN')}</strong></div>
          </div>
        </div>
      )}

      {activeTab === 'checklist' && (
        <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {can('checklists:create') && !isClosedOrCancelled && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
              <select className="form-input" style={{ maxWidth: '360px' }} value={selectedTemplateId} onChange={(e) => setSelectedTemplateId(e.target.value)}>
                <option value="">{order.scheduleId ? '-- Dùng checklist mặc định của Lịch bảo trì --' : '-- Chọn mẫu Checklist bảo trì --'}</option>
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>[{tpl.code}] {tpl.name}</option>
                ))}
              </select>
              <button className="btn btn-primary" disabled={busy} onClick={handleCreateChecklist}>
                <Plus size={15} /> Khởi tạo Checklist
              </button>
            </div>
          )}

          {(order.checklistExecutions || []).length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
              Chưa có phiếu kiểm tra Checklist nào cho phiếu bảo trì này.
            </div>
          ) : (
            (order.checklistExecutions || []).map((exec: any) => (
              <div key={exec.id} style={{ border: '1px solid var(--border-color)', borderRadius: '10px', padding: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <strong>Phiếu kiểm tra #{exec.id.slice(0, 8)}</strong>
                    <StatusBadge status={exec.status} />
                    {exec.result && <span style={{ fontSize: '12px', fontWeight: 600 }}>Kết quả: {exec.result}</span>}
                  </div>
                  {exec.status === 'DRAFT' && can('checklists:approve') && (
                    <button className="btn btn-primary" style={{ fontSize: '12px', padding: '5px 10px' }} disabled={busy} onClick={() => handleCompleteChecklist(exec)}>
                      <CheckCircle2 size={14} /> Hoàn tất Checklist
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(exec.items || []).map((item: any) => (
                    <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '8px 10px', borderRadius: '6px', background: 'var(--bg-secondary)' }}>
                      <span style={{ fontSize: '13px' }}>{item.itemIndex}. {item.itemText}</span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        {(['PASS', 'FAIL', 'NA'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={exec.status !== 'DRAFT' || !can('checklists:execute') || busy}
                            onClick={() => handleUpdateChecklistItem(exec, item, st)}
                            style={{
                              padding: '3px 9px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              fontWeight: 600,
                              border: '1px solid var(--border-color)',
                              cursor: exec.status === 'DRAFT' ? 'pointer' : 'default',
                              background:
                                item.status === st
                                  ? st === 'PASS'
                                    ? '#dcfce7'
                                    : st === 'FAIL'
                                      ? '#fee2e2'
                                      : '#e2e8f0'
                                  : 'var(--bg-primary)',
                              color:
                                item.status === st
                                  ? st === 'PASS'
                                    ? '#166534'
                                    : st === 'FAIL'
                                      ? '#991b1b'
                                      : '#334155'
                                  : 'var(--text-secondary)',
                            }}
                          >
                            {st === 'PASS' ? 'Đạt' : st === 'FAIL' ? 'Không đạt' : 'N/A'}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {canExecute && (
            <form onSubmit={handleAddLog} style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
              <textarea className="form-input" rows={2} placeholder="Ghi nhật ký công việc bảo trì..." value={logContent} onChange={(e) => setLogContent(e.target.value)} required />
              <div style={{ display: 'flex', gap: '8px' }}>
                <input className="form-input" placeholder="Kết quả đo / kiểm tra (tùy chọn)" value={logResult} onChange={(e) => setLogResult(e.target.value)} />
                <button type="submit" className="btn btn-primary" disabled={busy}>Ghi nhật ký</button>
              </div>
            </form>
          )}
          {(order.executionLogs || []).map((log: any) => (
            <div key={log.id} style={{ borderLeft: '3px solid #0d9488', paddingLeft: '12px', paddingTop: '4px', paddingBottom: '4px' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                <strong>{log.performedBy?.name || 'Hệ thống'}</strong> • {new Date(log.recordedAt).toLocaleString('vi-VN')} • <span>{log.actionType}</span>
              </div>
              <div style={{ fontSize: '14px', marginTop: '4px' }}>{log.content}</div>
              {log.result && <div style={{ fontSize: '12px', color: '#0f766e', marginTop: '2px' }}>Kết quả: {log.result}</div>}
            </div>
          ))}
          {(order.executionLogs || []).length === 0 && <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>Chưa có nhật ký thực hiện.</div>}
        </div>
      )}

      {activeTab === 'sessions' && (
        <div className="card" style={{ padding: '20px' }}>
          {(order.workSessions || []).length === 0 ? (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>Chưa có phiên làm việc nào được ghi nhận.</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Kỹ thuật viên</th>
                  <th>Bắt đầu</th>
                  <th>Kết thúc</th>
                  <th>Thời lượng</th>
                  <th>Trạng thái</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {(order.workSessions || []).map((s: any) => (
                  <tr key={s.id}>
                    <td>{s.sessionIndex}</td>
                    <td>{s.user?.name || '—'}</td>
                    <td>{new Date(s.startedAt).toLocaleString('vi-VN')}</td>
                    <td>{s.endedAt ? new Date(s.endedAt).toLocaleString('vi-VN') : 'Đang chạy'}</td>
                    <td>{s.durationMinutes ? `${s.durationMinutes} phút (${s.durationHours}h)` : '—'}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td>{s.resultNotes || s.taskContent || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'materials' && (
        <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {canEditMaterials && (
            <form onSubmit={handleAddMaterial} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px' }}>
              <select className="form-input" style={{ flex: 1, minWidth: '240px' }} value={selectedInvId} onChange={(e) => setSelectedInvId(e.target.value)} required>
                <option value="">-- Chọn vật tư / phụ tùng từ kho --</option>
                {inventoryList.map((inv) => (
                  <option key={inv.id} value={inv.id}>[{inv.itemCode}] {inv.name} (Tồn: {inv.quantity} {inv.unit})</option>
                ))}
              </select>
              <input type="number" min={1} className="form-input" style={{ width: '90px' }} value={itemQty} onChange={(e) => setItemQty(Math.max(1, parseInt(e.target.value, 10) || 1))} />
              <button type="submit" className="btn btn-primary" disabled={busy}><Plus size={14} /> Thêm vật tư</button>
            </form>
          )}
          {(order.items || []).length === 0 ? (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>Chưa có vật tư sử dụng.</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Mã VT</th>
                  <th>Tên vật tư</th>
                  <th>Số lượng</th>
                  <th>Đơn giá</th>
                  <th>Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).map((item: any) => (
                  <tr key={item.id}>
                    <td>{item.inventoryItem?.itemCode}</td>
                    <td>{item.inventoryItem?.name}</td>
                    <td>{item.quantity} {item.inventoryItem?.unit}</td>
                    <td>{(item.unitPrice || 0).toLocaleString('vi-VN')} đ</td>
                    <td><strong>{((item.quantity || 0) * (item.unitPrice || 0)).toLocaleString('vi-VN')} đ</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {(order.workflowHistory || []).map((h: any) => (
            <div key={h.id} style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--bg-secondary)', fontSize: '13px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', fontSize: '12px' }}>
                <span><strong>{h.actedBy?.name || 'Hệ thống'}</strong> • {h.action} ({h.fromStatus} → {h.toStatus})</span>
                <span>{new Date(h.createdAt).toLocaleString('vi-VN')}</span>
              </div>
              {(h.comment || h.reason) && <div style={{ marginTop: '4px' }}>{h.comment || h.reason}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Assign Modal */}
      <Modal isOpen={isAssignOpen} onClose={() => setIsAssignOpen(false)} title="Phân công nhân sự" maxWidth="500px">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px', maxHeight: '220px', overflowY: 'auto' }}>
          {technicians.map((tech) => {
            const active = selectedTechIds.includes(tech.id);
            return (
              <button
                key={tech.id}
                type="button"
                onClick={() => setSelectedTechIds((prev) => (prev.includes(tech.id) ? prev.filter((x) => x !== tech.id) : [...prev, tech.id]))}
                className={`btn ${active ? 'btn-primary' : 'btn-secondary'}`}
                style={{ fontSize: '13px' }}
              >
                {tech.name}
              </button>
            );
          })}
        </div>
        <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
          <button className="btn btn-secondary" onClick={() => setIsAssignOpen(false)}>Hủy</button>
          <button className="btn btn-primary" disabled={busy} onClick={handleAssignSubmit}>Xác nhận</button>
        </div>
      </Modal>

      {/* Pause Modal */}
      <Modal isOpen={isPauseOpen} onClose={() => setIsPauseOpen(false)} title="Tạm dừng bảo trì" maxWidth="460px">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Lý do tạm dừng *</label>
          <textarea className="form-input" rows={3} value={pauseReason} onChange={(e) => setPauseReason(e.target.value)} placeholder="Nhập lý do tạm dừng..." />
        </div>
        <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '12px' }}>
          <button className="btn btn-secondary" onClick={() => setIsPauseOpen(false)}>Hủy</button>
          <button className="btn btn-warning" disabled={busy} onClick={handlePauseSubmit}>Xác nhận</button>
        </div>
      </Modal>

      {/* Handover Submit Modal */}
      <Modal isOpen={isHandoverOpen} onClose={() => setIsHandoverOpen(false)} title="Hoàn thành & Bàn giao" maxWidth="520px">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Công việc đã thực hiện *</label>
            <textarea className="form-input" rows={3} value={handoverForm.workDone} onChange={(e) => setHandoverForm({ ...handoverForm, workDone: e.target.value })} placeholder="Mô tả nội dung đã bảo dưỡng..." />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Kết quả chạy thử</label>
            <input className="form-input" value={handoverForm.testResult} onChange={(e) => setHandoverForm({ ...handoverForm, testResult: e.target.value })} placeholder="VD: Máy vận hành êm, đạt thông số..." />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Khuyến nghị tiếp theo</label>
            <input className="form-input" value={handoverForm.recommendations} onChange={(e) => setHandoverForm({ ...handoverForm, recommendations: e.target.value })} placeholder="Lưu ý cho kỳ tới..." />
          </div>
          <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
            <button className="btn btn-secondary" onClick={() => setIsHandoverOpen(false)}>Hủy</button>
            <button className="btn btn-success" disabled={busy} onClick={handleHandoverSubmit}>Xác nhận</button>
          </div>
        </div>
      </Modal>

      {/* Generic Confirm Action Modal */}
      <Modal isOpen={!!actionModal} onClose={() => setActionModal(null)} title={actionModal?.title || ''} maxWidth="460px">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">{actionModal?.requireReason ? 'Lý do *' : 'Nhận xét'}</label>
          <textarea className="form-input" rows={3} value={actionNote} onChange={(e) => setActionNote(e.target.value)} placeholder={actionModal?.requireReason ? 'Nhập lý do...' : 'Nhập nhận xét...'} />
        </div>
        <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '12px' }}>
          <button className="btn btn-secondary" onClick={() => setActionModal(null)}>Hủy</button>
          <button className="btn btn-primary" disabled={busy} onClick={handleConfirmActionModal}>Xác nhận</button>
        </div>
      </Modal>

      {/* Stop Session Modal */}
      <Modal isOpen={isStopSessionOpen} onClose={() => setIsStopSessionOpen(false)} title="Chốt ca làm việc" maxWidth="460px">
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Ghi chú kết quả ca</label>
          <textarea className="form-input" rows={3} value={sessionNotes} onChange={(e) => setSessionNotes(e.target.value)} placeholder="Nội dung đã thực hiện..." />
        </div>
        <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '12px' }}>
          <button className="btn btn-secondary" onClick={() => setIsStopSessionOpen(false)}>Hủy</button>
          <button
            className="btn btn-primary"
            disabled={busy}
            onClick={() =>
              runAction(async () => {
                await api.stopMaintenanceSession(order.id, { resultNotes: sessionNotes.trim() || undefined });
                setSessionNotes('');
                setIsStopSessionOpen(false);
              }, 'Đã chốt ca làm việc.')
            }
          >
            Xác nhận
          </button>
        </div>
      </Modal>
    </div>
  );
};
