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
  Check,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';
import { useToast } from '../common/Toast';
import { PriorityBadge, StatusBadge } from '../common/Badge';
import { DetailViewSkeleton } from '../common/Skeleton';
import { Tabs } from '../common/Tabs';
import { Modal } from '../common/Modal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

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

  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedTechIds, setSelectedTechIds] = useState<string[]>([]);
  const [isPauseOpen, setIsPauseOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState('');
  const [isHandoverOpen, setIsHandoverOpen] = useState(false);
  const [handoverForm, setHandoverForm] = useState({
    workDone: '',
    equipmentStatusAfter: 'OPERATIONAL',
    testResult: '',
    conclusion: '',
    recommendations: '',
  });
  const [actionModal, setActionModal] = useState<null | {
    type: 'accept_handover' | 'reject_handover' | 'qa_verify' | 'qa_reject' | 'close' | 'cancel';
    title: string;
    requireReason: boolean;
  }>(null);
  const [actionNote, setActionNote] = useState('');
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [logContent, setLogContent] = useState('');
  const [logResult, setLogResult] = useState('');

  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  const [inventoryList, setInventoryList] = useState<any[]>([]);
  const [selectedInvId, setSelectedInvId] = useState('');
  const [itemQty, setItemQty] = useState(1);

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
      api
        .getChecklistTemplates()
        .then((res) => setTemplates(Array.isArray(res) ? res : res?.data || []))
        .catch(() => {});
    }
    if (activeTab === 'materials' && inventoryList.length === 0) {
      api
        .getInventory()
        .then((res) => setInventoryList(Array.isArray(res) ? res : res?.data || []))
        .catch(() => {});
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
    return <DetailViewSkeleton />;
  }

  if (!order) {
    return (
      <Card>
        <CardContent className="py-12 text-center space-y-3">
          <p className="text-sm text-muted-foreground">Không tìm thấy phiếu bảo trì.</p>
          <Button variant="outline" onClick={onBack}>
            Quay lại danh sách
          </Button>
        </CardContent>
      </Card>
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
    setBusy(true);
    try {
      await api.deleteMaintenanceOrder(order.id);
      toast.success(`Đã xóa phiếu bảo trì ${order.orderCode}.`);
      setIsDeleteOpen(false);
      onRefreshList();
      onBack();
    } catch (err: any) {
      toast.error(err?.message || 'Không thể xóa phiếu bảo trì.');
    } finally {
      setBusy(false);
    }
  };

  const subTabs = [
    { key: 'overview', label: 'Thông tin chung', icon: FileText },
    { key: 'checklist', label: 'Checklist', count: order.checklistExecutions?.length || 0, icon: ClipboardCheck },
    { key: 'logs', label: 'Nhật ký', count: order.executionLogs?.length || 0, icon: FileText },
    { key: 'sessions', label: 'Ca làm việc', count: order.workSessions?.length || 0, icon: Clock },
    { key: 'materials', label: 'Vật tư', count: order.items?.length || 0, icon: Package },
    { key: 'history', label: 'Lịch sử GMP', count: order.workflowHistory?.length || 0, icon: Calendar },
  ];

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex items-start gap-3">
            <Button variant="outline" size="icon" className="h-8 w-8 shrink-0 mt-0.5" onClick={onBack}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="border-teal-500/30 bg-teal-500/10 font-mono text-xs text-teal-700 dark:text-teal-400">
                  {order.orderCode}
                </Badge>
                <StatusBadge status={order.status} />
                <PriorityBadge priority={order.priority} />
                <Badge variant="secondary">
                  {MAINTENANCE_TYPE_LABELS[order.maintenanceType] || order.maintenanceType}
                </Badge>
              </div>
              <h2 className="text-lg font-bold text-foreground leading-snug">{order.title}</h2>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>
                  Thiết bị: <strong className="text-foreground">[{order.equipment?.code}] {order.equipment?.name}</strong>
                </span>
                {order.equipment?.location && <span>Vị trí: {order.equipment.location}</span>}
                {order.schedule && (
                  <span>
                    Kế hoạch: <strong className="text-foreground">{order.schedule.scheduleCode}</strong>
                  </span>
                )}
                <span>
                  Phụ trách: <strong className="text-foreground">{order.technicianName || 'Chưa phân công'}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Workflow Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
            {canAssign && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => setIsAssignOpen(true)} className="gap-1.5">
                <Users className="h-3.5 w-3.5" /> {order.assignedTechnicianId ? 'Đổi nhân sự' : 'Phân công'}
              </Button>
            )}

            {canExecute && (order.status === 'PENDING' || order.status === 'ASSIGNED') && (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => runAction(() => api.startMaintenanceOrder(order.id, order.version), 'Đã bắt đầu bảo trì.')}
                className="gap-1.5"
              >
                <Play className="h-3.5 w-3.5" /> Bắt đầu
              </Button>
            )}

            {canExecute && order.status === 'IN_PROGRESS' && (
              <>
                {!activeSession ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => runAction(() => api.startMaintenanceSession(order.id, {}), 'Đã bắt đầu ca làm.')}
                    className="gap-1.5"
                  >
                    <Clock className="h-3.5 w-3.5" /> Bấm giờ
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5"
                    disabled={busy}
                    onClick={() => setIsStopSessionOpen(true)}
                  >
                    <Square className="h-3.5 w-3.5" /> Chốt ca
                  </Button>
                )}
                <Button size="sm" variant="outline" disabled={busy} onClick={() => setIsPauseOpen(true)} className="gap-1.5">
                  <Pause className="h-3.5 w-3.5" /> Tạm dừng
                </Button>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setHandoverForm((f) => ({ ...f, workDone: f.workDone || order.summary || '' }));
                    setIsHandoverOpen(true);
                  }}
                  className="gap-1.5"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Bàn giao
                </Button>
              </>
            )}

            {canExecute && order.status === 'ON_HOLD' && (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => runAction(() => api.resumeMaintenanceOrder(order.id, order.version), 'Đã tiếp tục bảo trì.')}
                className="gap-1.5"
              >
                <Play className="h-3.5 w-3.5" /> Tiếp tục
              </Button>
            )}

            {canClose && order.status === 'COMPLETED' && (
              <>
                <Button
                  size="sm"
                  className="bg-emerald-600 text-white hover:bg-emerald-700 gap-1.5"
                  disabled={busy}
                  onClick={() =>
                    setActionModal({ type: 'accept_handover', title: 'Nghiệm thu bàn giao (Xưởng)', requireReason: false })
                  }
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Nghiệm thu
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() =>
                    setActionModal({ type: 'reject_handover', title: 'Yêu cầu xử lý lại', requireReason: true })
                  }
                  className="gap-1.5"
                >
                  <XCircle className="h-3.5 w-3.5" /> Làm lại
                </Button>
              </>
            )}

            {canQaVerify && order.status === 'INSPECTION' && (
              <>
                <Button
                  size="sm"
                  className="bg-violet-600 text-white hover:bg-violet-700 gap-1.5"
                  disabled={busy}
                  onClick={() =>
                    setActionModal({ type: 'qa_verify', title: 'Nghiệm thu GMP (QA)', requireReason: false })
                  }
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> QA duyệt
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() =>
                    setActionModal({ type: 'qa_reject', title: 'QA yêu cầu xử lý lại', requireReason: true })
                  }
                  className="gap-1.5"
                >
                  <XCircle className="h-3.5 w-3.5" /> Làm lại
                </Button>
              </>
            )}

            {canClose && order.status === 'VERIFIED' && (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => setActionModal({ type: 'close', title: 'Đóng phiếu bảo trì', requireReason: false })}
                className="gap-1.5"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Đóng phiếu
              </Button>
            )}

            <div className="flex items-center gap-2 ml-auto">
              {canCancel && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setActionModal({ type: 'cancel', title: 'Hủy phiếu bảo trì', requireReason: true })}
                  className="text-destructive border-destructive/30 hover:bg-destructive/10"
                >
                  Hủy phiếu
                </Button>
              )}

              {canDelete && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive hover:bg-destructive/10"
                  disabled={busy}
                  onClick={() => setIsDeleteOpen(true)}
                  title="Xóa phiếu bảo trì"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs
        items={subTabs}
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as any)}
        variant="underline"
      />

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <Card>
          <CardContent className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            <div className="space-y-1">
              <div className="text-xs font-medium text-muted-foreground">Mô tả công việc bảo trì</div>
              <div className="whitespace-pre-wrap text-foreground">{order.description}</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs font-medium text-muted-foreground">Kết quả / Nội dung đã thực hiện</div>
              <div className="whitespace-pre-wrap text-foreground">{order.summary || 'Chưa ghi nhận'}</div>
            </div>
            <div className="space-y-1">
              <div className="text-xs font-medium text-muted-foreground">Khuyến nghị sau bảo trì</div>
              <div className="whitespace-pre-wrap text-foreground">{order.recommendations || 'Không có'}</div>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3.5 text-xs">
              <div>
                <span className="text-muted-foreground">Hạn định kỳ</span>
                <div className="mt-0.5 font-semibold text-foreground">
                  {order.scheduledDueDate ? new Date(order.scheduledDueDate).toLocaleDateString('vi-VN') : '—'}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">Giờ công thực tế</span>
                <div className="mt-0.5 font-semibold text-foreground">{order.actualHours || 0} giờ</div>
              </div>
              <div>
                <span className="text-muted-foreground">Chi phí vật tư</span>
                <div className="mt-0.5 font-semibold text-foreground">
                  {(order.totalCost || 0).toLocaleString('vi-VN')} đ
                </div>
              </div>
              <div>
                <span className="text-muted-foreground">Ngày tạo</span>
                <div className="mt-0.5 font-semibold text-foreground">
                  {new Date(order.createdAt).toLocaleString('vi-VN')}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'checklist' && (
        <Card>
          <CardContent className="p-5 space-y-4">
            {can('checklists:create') && !isClosedOrCancelled && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 p-3">
                <select
                  className="form-select flex-1 min-w-[220px] max-w-md"
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                >
                  <option value="">
                    {order.scheduleId
                      ? '-- Dùng checklist mặc định của Lịch bảo trì --'
                      : '-- Chọn mẫu Checklist bảo trì --'}
                  </option>
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      [{tpl.code}] {tpl.name}
                    </option>
                  ))}
                </select>
                <Button size="sm" disabled={busy} onClick={handleCreateChecklist} className="gap-1.5">
                  <Plus className="h-4 w-4" /> Khởi tạo Checklist
                </Button>
              </div>
            )}

            {(order.checklistExecutions || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Chưa có phiếu kiểm tra Checklist nào cho phiếu bảo trì này.
              </div>
            ) : (
              (order.checklistExecutions || []).map((exec: any) => (
                <div key={exec.id} className="rounded-lg border border-border p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <strong className="text-sm">Phiếu kiểm tra #{exec.id.slice(0, 8)}</strong>
                      <StatusBadge status={exec.status} />
                      {exec.result && <Badge variant="secondary">Kết quả: {exec.result}</Badge>}
                    </div>
                    {exec.status === 'DRAFT' && can('checklists:approve') && (
                      <Button size="sm" disabled={busy} onClick={() => handleCompleteChecklist(exec)} className="gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Hoàn tất Checklist
                      </Button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {(exec.items || []).map((item: any) => (
                      <div
                        key={item.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2"
                      >
                        <span className="text-xs sm:text-sm text-foreground">
                          {item.itemIndex}. {item.itemText}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(['PASS', 'FAIL', 'NA'] as const).map((st) => {
                            const selected = item.status === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                disabled={exec.status !== 'DRAFT' || !can('checklists:execute') || busy}
                                onClick={() => handleUpdateChecklistItem(exec, item, st)}
                                className={cn(
                                  'rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-60',
                                  selected
                                    ? st === 'PASS'
                                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                      : st === 'FAIL'
                                        ? 'border-destructive bg-destructive/15 text-destructive'
                                        : 'border-slate-400 bg-slate-500/15 text-foreground'
                                    : 'border-border bg-card text-muted-foreground hover:bg-accent'
                                )}
                              >
                                {st === 'PASS' ? 'Đạt' : st === 'FAIL' ? 'Không đạt' : 'N/A'}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'logs' && (
        <Card>
          <CardContent className="p-5 space-y-4">
            {canExecute && (
              <form
                onSubmit={handleAddLog}
                className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-3.5"
              >
                <Textarea
                  rows={2}
                  placeholder="Ghi nhật ký công việc bảo trì..."
                  value={logContent}
                  onChange={(e) => setLogContent(e.target.value)}
                  required
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="Kết quả đo / kiểm tra (tùy chọn)"
                    value={logResult}
                    onChange={(e) => setLogResult(e.target.value)}
                    className="flex-1"
                  />
                  <Button type="submit" disabled={busy}>
                    Ghi nhật ký
                  </Button>
                </div>
              </form>
            )}

            {(order.executionLogs || []).length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">Chưa có nhật ký thực hiện.</div>
            ) : (
              <div className="space-y-3">
                {(order.executionLogs || []).map((log: any) => (
                  <div key={log.id} className="border-l-2 border-teal-500 pl-3.5 py-1 space-y-1">
                    <div className="text-xs text-muted-foreground">
                      <strong className="text-foreground">{log.performedBy?.name || 'Hệ thống'}</strong> •{' '}
                      {new Date(log.recordedAt).toLocaleString('vi-VN')} • <span>{log.actionType}</span>
                    </div>
                    <div className="text-sm text-foreground">{log.content}</div>
                    {log.result && (
                      <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                        Kết quả: {log.result}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'sessions' && (
        <Card className="overflow-hidden">
          {(order.workSessions || []).length === 0 ? (
            <CardContent className="py-8 text-center text-xs text-muted-foreground">
              Chưa có phiên làm việc nào được ghi nhận.
            </CardContent>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>#</TableHead>
                  <TableHead>Kỹ thuật viên</TableHead>
                  <TableHead>Bắt đầu</TableHead>
                  <TableHead>Kết thúc</TableHead>
                  <TableHead>Thời lượng</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Ghi chú</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(order.workSessions || []).map((s: any) => (
                  <TableRow key={s.id} className="text-xs">
                    <TableCell className="font-mono font-semibold">#{s.sessionIndex}</TableCell>
                    <TableCell className="font-medium">{s.user?.name || '—'}</TableCell>
                    <TableCell>{new Date(s.startedAt).toLocaleString('vi-VN')}</TableCell>
                    <TableCell>{s.endedAt ? new Date(s.endedAt).toLocaleString('vi-VN') : 'Đang chạy'}</TableCell>
                    <TableCell>{s.durationMinutes ? `${s.durationMinutes} phút (${s.durationHours}h)` : '—'}</TableCell>
                    <TableCell>
                      <StatusBadge status={s.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{s.resultNotes || s.taskContent || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      )}

      {activeTab === 'materials' && (
        <Card>
          <CardContent className="p-5 space-y-4">
            {canEditMaterials && (
              <form
                onSubmit={handleAddMaterial}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 p-3"
              >
                <select
                  className="form-select flex-1 min-w-[220px]"
                  value={selectedInvId}
                  onChange={(e) => setSelectedInvId(e.target.value)}
                  required
                >
                  <option value="">-- Chọn vật tư / phụ tùng từ kho --</option>
                  {inventoryList.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      [{inv.itemCode}] {inv.name} (Tồn: {inv.quantity} {inv.unit})
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min={1}
                  className="w-24"
                  value={itemQty}
                  onChange={(e) => setItemQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
                />
                <Button type="submit" size="sm" disabled={busy} className="gap-1.5">
                  <Plus className="h-4 w-4" /> Thêm vật tư
                </Button>
              </form>
            )}

            {(order.items || []).length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">Chưa có vật tư sử dụng.</div>
            ) : (
              <div className="rounded-md border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead>Mã VT</TableHead>
                      <TableHead>Tên vật tư</TableHead>
                      <TableHead>Số lượng</TableHead>
                      <TableHead>Đơn giá</TableHead>
                      <TableHead className="text-right">Thành tiền</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(order.items || []).map((item: any) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-xs">{item.inventoryItem?.itemCode}</TableCell>
                        <TableCell className="font-medium">{item.inventoryItem?.name}</TableCell>
                        <TableCell>
                          {item.quantity} {item.inventoryItem?.unit}
                        </TableCell>
                        <TableCell>{(item.unitPrice || 0).toLocaleString('vi-VN')} đ</TableCell>
                        <TableCell className="text-right font-semibold">
                          {((item.quantity || 0) * (item.unitPrice || 0)).toLocaleString('vi-VN')} đ
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'history' && (
        <Card>
          <CardContent className="p-5 space-y-2.5">
            {(order.workflowHistory || []).length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">Chưa có lịch sử GMP.</div>
            ) : (
              (order.workflowHistory || []).map((h: any) => (
                <div key={h.id} className="rounded-lg border border-border bg-muted/30 p-3 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
                    <span>
                      <strong className="text-foreground">{h.actedBy?.name || 'Hệ thống'}</strong> • {h.action} ({h.fromStatus} → {h.toStatus})
                    </span>
                    <span>{new Date(h.createdAt).toLocaleString('vi-VN')}</span>
                  </div>
                  {(h.comment || h.reason) && (
                    <div className="text-foreground">{h.comment || h.reason}</div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* Assign Modal */}
      <Modal isOpen={isAssignOpen} onClose={() => setIsAssignOpen(false)} title="Phân công nhân sự" maxWidth="500px">
        <div className="space-y-4">
          <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border bg-muted/30 p-2.5">
            {technicians.map((tech) => {
              const active = selectedTechIds.includes(tech.id);
              return (
                <button
                  key={tech.id}
                  type="button"
                  onClick={() =>
                    setSelectedTechIds((prev) =>
                      prev.includes(tech.id) ? prev.filter((x) => x !== tech.id) : [...prev, tech.id]
                    )
                  }
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-card text-foreground hover:bg-accent'
                  )}
                >
                  {active ? <Check className="h-3 w-3 text-primary" /> : <Plus className="h-3 w-3 text-muted-foreground" />}
                  {tech.name}
                </button>
              );
            })}
          </div>
          <div className="modal-footer pt-2">
            <Button variant="outline" onClick={() => setIsAssignOpen(false)}>
              Hủy
            </Button>
            <Button disabled={busy} onClick={handleAssignSubmit}>
              Xác nhận
            </Button>
          </div>
        </div>
      </Modal>

      {/* Pause Modal */}
      <Modal isOpen={isPauseOpen} onClose={() => setIsPauseOpen(false)} title="Tạm dừng bảo trì" maxWidth="460px">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Lý do tạm dừng <span className="text-destructive">*</span></Label>
            <Textarea
              rows={3}
              value={pauseReason}
              onChange={(e) => setPauseReason(e.target.value)}
              placeholder="Nhập lý do tạm dừng..."
            />
          </div>
          <div className="modal-footer pt-2">
            <Button variant="outline" onClick={() => setIsPauseOpen(false)}>
              Hủy
            </Button>
            <Button disabled={busy} onClick={handlePauseSubmit}>
              Xác nhận
            </Button>
          </div>
        </div>
      </Modal>

      {/* Handover Submit Modal */}
      <Modal isOpen={isHandoverOpen} onClose={() => setIsHandoverOpen(false)} title="Hoàn thành & Bàn giao" maxWidth="520px">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Công việc đã thực hiện <span className="text-destructive">*</span></Label>
            <Textarea
              rows={3}
              value={handoverForm.workDone}
              onChange={(e) => setHandoverForm({ ...handoverForm, workDone: e.target.value })}
              placeholder="Mô tả nội dung đã bảo dưỡng..."
            />
          </div>
          <div className="space-y-1.5">
            <Label>Kết quả chạy thử</Label>
            <Input
              value={handoverForm.testResult}
              onChange={(e) => setHandoverForm({ ...handoverForm, testResult: e.target.value })}
              placeholder="VD: Máy vận hành êm, đạt thông số..."
            />
          </div>
          <div className="space-y-1.5">
            <Label>Khuyến nghị tiếp theo</Label>
            <Input
              value={handoverForm.recommendations}
              onChange={(e) => setHandoverForm({ ...handoverForm, recommendations: e.target.value })}
              placeholder="Lưu ý cho kỳ tới..."
            />
          </div>
          <div className="modal-footer pt-2">
            <Button variant="outline" onClick={() => setIsHandoverOpen(false)}>
              Hủy
            </Button>
            <Button
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={busy}
              onClick={handleHandoverSubmit}
            >
              Xác nhận
            </Button>
          </div>
        </div>
      </Modal>

      {/* Generic Confirm Action Modal */}
      <Modal isOpen={!!actionModal} onClose={() => setActionModal(null)} title={actionModal?.title || ''} maxWidth="460px">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>{actionModal?.requireReason ? 'Lý do *' : 'Nhận xét'}</Label>
            <Textarea
              rows={3}
              value={actionNote}
              onChange={(e) => setActionNote(e.target.value)}
              placeholder={actionModal?.requireReason ? 'Nhập lý do...' : 'Nhập nhận xét...'}
            />
          </div>
          <div className="modal-footer pt-2">
            <Button variant="outline" onClick={() => setActionModal(null)}>
              Hủy
            </Button>
            <Button disabled={busy} onClick={handleConfirmActionModal}>
              Xác nhận
            </Button>
          </div>
        </div>
      </Modal>

      {/* Stop Session Modal */}
      <Modal isOpen={isStopSessionOpen} onClose={() => setIsStopSessionOpen(false)} title="Chốt ca làm việc" maxWidth="460px">
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Ghi chú kết quả ca</Label>
            <Textarea
              rows={3}
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="Nội dung đã thực hiện..."
            />
          </div>
          <div className="modal-footer pt-2">
            <Button variant="outline" onClick={() => setIsStopSessionOpen(false)}>
              Hủy
            </Button>
            <Button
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
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal isOpen={isDeleteOpen} onClose={() => setIsDeleteOpen(false)} title="Xác nhận xóa phiếu bảo trì" maxWidth="460px">
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Bạn có chắc chắn muốn xóa vĩnh viễn phiếu bảo trì <strong>{order.orderCode}</strong>?
            </span>
          </div>
          <div className="modal-footer pt-2">
            <Button variant="outline" onClick={() => setIsDeleteOpen(false)} disabled={busy}>
              Hủy
            </Button>
            <Button variant="destructive" onClick={handleDeleteOrder} disabled={busy}>
              Xóa
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
