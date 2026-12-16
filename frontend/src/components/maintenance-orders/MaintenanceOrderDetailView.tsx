import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  Play,
  Pause,
  CheckCircle2,
  ShieldCheck,
  XCircle,
  ClipboardCheck,
  Package,
  FileText,
  Trash2,
  Plus,
  Square,
  Calendar,
  Check,
  AlertTriangle,
  Loader2,
  Ban,
  History,
  ShoppingCart,
} from 'lucide-react';
import { api } from '../../services/api';
import { buildDkRequestNewPrUrl } from '../procurement/procurement.constants';
import { usePermissions } from '../../hooks/usePermissions';
import { useToast } from '../common/Toast';
import { PriorityBadge, StatusBadge } from '../common/Badge';
import { DetailViewSkeleton } from '../common/Skeleton';
import { Modal } from '../common/Modal';
import { TechnicianMultiSelect } from '../common/TechnicianMultiSelect';
import { WorkOrderSessionLogsTable } from '../work-orders/detail/WorkOrderSessionLogsTable';
import { StopWorkOrderSessionModal } from '../work-orders/detail/StopWorkOrderSessionModal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

const PAUSE_REASONS = [
  'Chờ vật tư / phụ tùng thay thế',
  'Chờ phân xưởng dừng máy / bàn giao thiết bị',
  'Chờ dụng cụ / thiết bị hiệu chuẩn',
  'Hết ca làm việc',
  'Lý do khác',
];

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
  const [activeSession, setActiveSession] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  // Modals
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedTechIds, setSelectedTechIds] = useState<string[]>([]);

  const [isPauseOpen, setIsPauseOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState(PAUSE_REASONS[0]);
  const [customPauseReason, setCustomPauseReason] = useState('');

  const [isStopSessionOpen, setIsStopSessionOpen] = useState(false);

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

  // Execution Log form
  const [isLogFormOpen, setIsLogFormOpen] = useState(false);
  const [logContent, setLogContent] = useState('');
  const [logResult, setLogResult] = useState('');

  // Checklist & Materials data
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');

  const [inventoryList, setInventoryList] = useState<any[]>([]);
  const [selectedInvId, setSelectedInvId] = useState('');
  const [itemQty, setItemQty] = useState(1);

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
    api
      .getChecklistTemplates()
      .then((res) => setTemplates(Array.isArray(res) ? res : res?.data || []))
      .catch(() => {});
    api
      .getInventory()
      .then((res) => setInventoryList(Array.isArray(res) ? res : res?.data || []))
      .catch(() => {});
  }, []);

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

  const sessionList = useMemo(
    () => (Array.isArray(order?.workSessions) ? order.workSessions : []),
    [order?.workSessions],
  );

  const sessionTotalHours = useMemo(() => {
    return parseFloat(
      sessionList
        .filter((s: any) => s.status === 'COMPLETED' || s.status === 'AUTO_CLOSED')
        .reduce((sum: number, s: any) => sum + (Number(s.durationHours) || 0), 0)
        .toFixed(2),
    );
  }, [sessionList]);

  const sessionUserSummary = useMemo(() => {
    const map: Record<string, { userName: string; sessionCount: number; totalHours: number }> = {};
    for (const s of sessionList) {
      const uid = s.userId || s.user?.id || 'unknown';
      const uName = s.user?.name || 'Kỹ thuật viên';
      if (!map[uid]) {
        map[uid] = { userName: uName, sessionCount: 0, totalHours: 0 };
      }
      map[uid].sessionCount += 1;
      if (s.durationHours) {
        map[uid].totalHours = parseFloat((map[uid].totalHours + Number(s.durationHours)).toFixed(2));
      }
    }
    return Object.values(map);
  }, [sessionList]);

  if (loading && !order) {
    return <DetailViewSkeleton />;
  }

  if (!order) {
    return (
      <Card>
        <CardContent className="space-y-3 py-12 text-center">
          <p className="text-sm text-muted-foreground">Không tìm thấy phiếu bảo trì.</p>
          <Button variant="outline" onClick={onBack}>
            Quay lại
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isClosedOrCancelled = ['CLOSED', 'CANCELLED'].includes(order.status);
  const isWorkingStatus = ['ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(order.status);
  const canAssign = can('maintenance_orders:assign') && !isClosedOrCancelled;
  const canExecute = can('maintenance_orders:execute') && !isClosedOrCancelled;
  const canClose = can('maintenance_orders:close');
  const canQaVerify = can('maintenance_orders:qa_verify');
  const canCancel = can('maintenance_orders:cancel') && !['VERIFIED', 'CLOSED', 'CANCELLED'].includes(order.status);
  const canDelete = can('maintenance_orders:delete');
  const canEditMaterials = (can('inventory:out') || can('maintenance_orders:edit')) && !isClosedOrCancelled;

  // Đồng bộ logic với Phiếu sửa chữa: phải có ít nhất 1 phiên đã chốt hoặc 1 nhật ký bảo trì trước khi bàn giao
  const hasCompletedSession = sessionList.some(
    (s: any) => s.status === 'COMPLETED' || s.status === 'AUTO_CLOSED',
  );
  const hasManualWorkLog = (order.executionLogs || []).some((l: any) => l.actionType === 'LOG');
  const hasMaintenanceRecord = hasCompletedSession || hasManualWorkLog;

  const handleAssignSubmit = () =>
    runAction(async () => {
      await api.assignMaintenanceOrder(order.id, {
        assignedTechnicianId: selectedTechIds[0] || undefined,
        assignedTechnicianIds: selectedTechIds,
        expectedVersion: order.version,
      });
      setIsAssignOpen(false);
    }, 'Đã cập nhật phân công kỹ thuật viên bảo trì.');

  const handleStartSession = () =>
    runAction(
      () => api.startMaintenanceSession(order.id, {}),
      'Đã bắt đầu phiên bảo trì và kích hoạt đếm giờ.',
    );

  const handleStopSessionSubmit = async (data: {
    taskContent?: string;
    resultNotes?: string;
    photos?: string[];
    materialsUsed?: any[];
  }) => {
    await runAction(async () => {
      await api.stopMaintenanceSession(order.id, data);
      setIsStopSessionOpen(false);
    }, 'Đã chốt phiên làm việc và lưu giờ bảo trì.');
  };

  const handlePauseSubmit = () => {
    const finalReason = pauseReason === 'Lý do khác' ? customPauseReason.trim() : pauseReason;
    if (!finalReason) {
      toast.error('Vui lòng nhập lý do tạm dừng.');
      return;
    }
    return runAction(async () => {
      await api.pauseMaintenanceOrder(order.id, finalReason, order.version);
      setCustomPauseReason('');
      setIsPauseOpen(false);
    }, 'Đã tạm dừng phiếu bảo trì.');
  };

  const handleHandoverSubmit = () => {
    if (activeSession) {
      toast.error('Vui lòng chốt phiên làm việc trước khi gửi bàn giao.');
      return;
    }
    if (!hasMaintenanceRecord) {
      toast.error('Chưa có ghi nhận bảo trì. Vui lòng bấm "Bắt đầu" và "Chốt phiên" làm việc trước khi bàn giao.');
      return;
    }
    if (!handoverForm.workDone.trim()) {
      toast.error('Vui lòng mô tả công việc bảo trì đã thực hiện.');
      return;
    }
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
      setIsLogFormOpen(false);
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

  const eqName = order.equipment?.name?.trim() || '';
  const eqCode = order.equipment?.code?.trim() || '';
  const eqInfo = eqName ? `${eqName}${eqCode ? ` (${eqCode})` : ''}` : '';
  const hasEquipmentInTitle = eqName && order.title?.toLowerCase().includes(eqName.toLowerCase());
  const displayTitle = hasEquipmentInTitle
    ? order.title
    : `${order.title}${eqInfo ? ` – ${eqInfo}` : ''}`;

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-sm">
      {/* Title Bar (Synchronized with WorkOrderDetailHeader) */}
      <div className="flex items-start justify-between gap-3 border-b border-border bg-card px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="mt-0.5 h-8 w-8 shrink-0"
            onClick={onBack}
            title="Quay lại danh sách phiếu bảo trì"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="font-mono text-xs">
                {order.orderCode}
              </Badge>
              <StatusBadge status={order.status} />
              <PriorityBadge priority={order.priority} />
              <Badge variant="secondary" className="text-xs">
                {MAINTENANCE_TYPE_LABELS[order.maintenanceType] || order.maintenanceType}
              </Badge>
            </div>
            <h2 className="break-words text-base font-bold leading-snug text-foreground sm:text-lg">
              {displayTitle}
            </h2>
          </div>
        </div>

        {canDelete && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 shrink-0 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={busy}
            onClick={() => setIsDeleteOpen(true)}
            title="Xóa phiếu bảo trì"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Xóa</span>
          </Button>
        )}
      </div>

      {/* Action Toolbar (Synchronized with WorkOrderDetailHeader — no SLA 4h) */}
      <div className="border-b border-border bg-card/60 px-4 py-2.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {/* PENDING & chưa phân công: nút Phân công */}
          {canAssign && order.status === 'PENDING' && !order.assignedTechnicianId && (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => setIsAssignOpen(true)}
              className="gap-1.5"
            >
              <Play className="h-3.5 w-3.5" /> Phân công
            </Button>
          )}

          {/* ASSIGNED / IN_PROGRESS / ON_HOLD: Bắt đầu -> Chốt phiên + Tạm dừng -> Bàn giao */}
          {canExecute && isWorkingStatus && (
            <>
              {!activeSession ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={busy}
                  onClick={handleStartSession}
                  className="gap-1.5"
                >
                  {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  Bắt đầu
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1.5 bg-amber-600 text-white hover:bg-amber-700"
                    disabled={busy}
                    onClick={() => setIsStopSessionOpen(true)}
                  >
                    <Square className="h-3.5 w-3.5" /> Chốt phiên
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setIsPauseOpen(true)}
                    className="gap-1.5"
                  >
                    <Pause className="h-3.5 w-3.5" /> Tạm dừng
                  </Button>
                </>
              )}

              {order.status === 'IN_PROGRESS' && hasMaintenanceRecord && !activeSession && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    setHandoverForm((f) => ({ ...f, workDone: f.workDone || order.summary || '' }));
                    setIsHandoverOpen(true);
                  }}
                  className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10 hover:text-primary"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Bàn giao
                </Button>
              )}
            </>
          )}

          {/* Đổi nhân sự */}
          {canAssign && ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'].includes(order.status) && order.assignedTechnicianId && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setIsAssignOpen(true)}
              className="gap-1.5"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" /> Đổi nhân sự
            </Button>
          )}

          {/* COMPLETED: Xưởng nghiệm thu / Làm lại */}
          {canClose && order.status === 'COMPLETED' && (
            <>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  setActionModal({ type: 'accept_handover', title: 'Nghiệm thu bàn giao (Xưởng)', requireReason: false })
                }
                className="gap-1.5"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Nghiệm thu
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  setActionModal({ type: 'reject_handover', title: 'Yêu cầu xử lý lại', requireReason: true })
                }
                className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <XCircle className="h-3.5 w-3.5" /> Làm lại
              </Button>
            </>
          )}

          {/* INSPECTION: QA duyệt / Làm lại */}
          {canQaVerify && order.status === 'INSPECTION' && (
            <>
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() =>
                  setActionModal({ type: 'qa_verify', title: 'Nghiệm thu GMP (QA)', requireReason: false })
                }
                className="gap-1.5"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> QA duyệt
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  setActionModal({ type: 'qa_reject', title: 'QA yêu cầu xử lý lại', requireReason: true })
                }
                className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <XCircle className="h-3.5 w-3.5" /> Làm lại
              </Button>
            </>
          )}

          {/* Đề nghị mua phụ tùng trên DK Request (prefill mã máy & mã phiếu bảo trì) */}
          {!isClosedOrCancelled && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              asChild
              className="gap-1.5"
            >
              <a
                href={buildDkRequestNewPrUrl('http://localhost:3002', {
                  purchaseCategory: 'SPARE_PART',
                  equipmentCode: order.equipment?.code,
                  maintenanceOrderId: order.id,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="no-underline"
              >
                <ShoppingCart className="h-3.5 w-3.5" /> Đề nghị mua phụ tùng (DK Request)
              </a>
            </Button>
          )}

          {/* VERIFIED: Đóng phiếu */}
          {canClose && order.status === 'VERIFIED' && (
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => setActionModal({ type: 'close', title: 'Đóng phiếu bảo trì', requireReason: false })}
              className="gap-1.5"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Đóng phiếu
            </Button>
          )}

          {/* Hủy phiếu */}
          {canCancel && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setActionModal({ type: 'cancel', title: 'Hủy phiếu bảo trì', requireReason: true })}
              className="ml-auto gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Ban className="h-3.5 w-3.5" /> Hủy phiếu
            </Button>
          )}
        </div>
      </div>

      {/* Main Stacked Content (Synchronized with WorkOrderDetailView) */}
      <div className="space-y-4 p-4 sm:p-6">
        {/* 1. Metadata Card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <FileText className="h-4 w-4 text-primary" />
              Thông tin phiếu bảo trì
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="divide-y divide-border text-sm">
              <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-4 sm:gap-4">
                <dt className="text-muted-foreground">Thiết bị</dt>
                <dd className="font-semibold text-foreground sm:col-span-3">
                  <span className="font-mono text-primary">[{order.equipment?.code}]</span> {order.equipment?.name}
                  {order.equipment?.location && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      • Vị trí: {order.equipment.location}
                    </span>
                  )}
                </dd>
              </div>

              {order.schedule && (
                <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-4 sm:gap-4">
                  <dt className="text-muted-foreground">Kế hoạch định kỳ</dt>
                  <dd className="font-medium text-foreground sm:col-span-3">
                    <Badge variant="outline" className="font-mono text-xs">
                      {order.schedule.scheduleCode}
                    </Badge>{' '}
                    {order.schedule.name || order.schedule.title || ''}
                  </dd>
                </div>
              )}

              <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-4 sm:gap-4">
                <dt className="text-muted-foreground">Nhân sự phụ trách</dt>
                <dd className="font-medium text-foreground sm:col-span-3">
                  {order.technicianName || <span className="text-muted-foreground">Chưa phân công</span>}
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-4 sm:gap-4">
                <dt className="text-muted-foreground">Thời gian &amp; Tiến độ</dt>
                <dd className="grid grid-cols-2 gap-3 text-xs sm:col-span-3 sm:grid-cols-4">
                  <div>
                    <span className="text-muted-foreground">Hạn định kỳ</span>
                    <div className="mt-0.5 font-semibold text-foreground">
                      {order.scheduledDueDate ? new Date(order.scheduledDueDate).toLocaleDateString('vi-VN') : '—'}
                    </div>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Giờ công thực tế</span>
                    <div className="mt-0.5 font-semibold text-primary">{order.actualHours || sessionTotalHours || 0} giờ</div>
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
                </dd>
              </div>

              <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-4 sm:gap-4">
                <dt className="text-muted-foreground">Mô tả công việc</dt>
                <dd className="whitespace-pre-wrap text-foreground sm:col-span-3">{order.description}</dd>
              </div>

              {order.summary && (
                <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-4 sm:gap-4">
                  <dt className="text-muted-foreground">Kết quả thực hiện</dt>
                  <dd className="whitespace-pre-wrap text-foreground sm:col-span-3">{order.summary}</dd>
                </div>
              )}

              {order.recommendations && (
                <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-4 sm:gap-4">
                  <dt className="text-muted-foreground">Khuyến nghị sau bảo trì</dt>
                  <dd className="whitespace-pre-wrap text-foreground sm:col-span-3">{order.recommendations}</dd>
                </div>
              )}
            </dl>
          </CardContent>
        </Card>

        {/* 2. Checklist kiểm tra bảo trì */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <ClipboardCheck className="h-4 w-4 text-primary" />
              Checklist kiểm tra bảo trì ({order.checklistExecutions?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {can('checklists:create') && !isClosedOrCancelled && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 p-3">
                <select
                  className="form-select min-w-[220px] max-w-md flex-1"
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
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={handleCreateChecklist} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" /> Tạo Checklist
                </Button>
              </div>
            )}

            {(order.checklistExecutions || []).length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/20 py-6 text-center text-xs text-muted-foreground">
                Chưa có phiếu kiểm tra Checklist nào cho phiếu bảo trì này.
              </div>
            ) : (
              (order.checklistExecutions || []).map((exec: any) => (
                <div key={exec.id} className="space-y-3 rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <strong className="text-sm">Phiếu kiểm tra #{exec.id.slice(0, 8)}</strong>
                      <StatusBadge status={exec.status} />
                      {exec.result && <Badge variant="secondary">Kết quả: {exec.result}</Badge>}
                    </div>
                    {exec.status === 'DRAFT' && can('checklists:approve') && (
                      <Button size="sm" disabled={busy} onClick={() => handleCompleteChecklist(exec)} className="gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Hoàn tất
                      </Button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {(exec.items || []).map((item: any) => (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 sm:flex-row sm:items-center"
                      >
                        <span className="text-xs text-foreground sm:text-sm">
                          {item.itemIndex}. {item.itemText}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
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
                                    : 'border-border bg-card text-muted-foreground hover:bg-accent',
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

        {/* 3. Nhật ký tiến độ & Các phiên làm việc (Reused from WorkOrderDetailView) */}
        <WorkOrderSessionLogsTable
          sessions={sessionList}
          totalHours={sessionTotalHours}
          userSummary={sessionUserSummary}
        />

        {/* 4. Vật tư sử dụng */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Package className="h-4 w-4 text-primary" />
              Vật tư sử dụng ({order.items?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {canEditMaterials && (
              <form
                onSubmit={handleAddMaterial}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 p-3"
              >
                <select
                  className="form-select min-w-[220px] flex-1"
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
                <Button type="submit" size="sm" variant="outline" disabled={busy} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" /> Thêm vật tư
                </Button>
              </form>
            )}

            {(order.items || []).length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/20 py-5 text-center text-xs text-muted-foreground">
                Chưa có vật tư sử dụng.
              </div>
            ) : (
              <div className="overflow-hidden rounded-md border border-border">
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

        {/* 5. Nhật ký thực hiện (Timeline — giống WorkOrderTimeline) */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <History className="h-4 w-4 text-primary" />
              Nhật ký thực hiện bảo trì ({order.executionLogs?.length || 0})
            </CardTitle>
            {canExecute && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setIsLogFormOpen((v) => !v)}
                className="h-7 gap-1 px-2.5 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Ghi nhật ký
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {isLogFormOpen && canExecute && (
              <form
                onSubmit={handleAddLog}
                className="space-y-2.5 rounded-lg border border-border bg-muted/30 p-3.5"
              >
                <Textarea
                  rows={2}
                  placeholder="Ghi nhật ký công việc bảo trì đã thực hiện..."
                  value={logContent}
                  onChange={(e) => setLogContent(e.target.value)}
                  required
                />
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="Kết quả đo / kiểm tra (tùy chọn)"
                    value={logResult}
                    onChange={(e) => setLogResult(e.target.value)}
                    className="flex-1"
                  />
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setIsLogFormOpen(false)}>
                      Hủy
                    </Button>
                    <Button type="submit" size="sm" disabled={busy}>
                      Lưu nhật ký
                    </Button>
                  </div>
                </div>
              </form>
            )}

            {(order.executionLogs || []).length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-muted/20 py-5 text-center text-xs text-muted-foreground">
                Chưa có nhật ký thực hiện.
              </div>
            ) : (
              <div className="space-y-3">
                {(order.executionLogs || []).map((log: any) => (
                  <div key={log.id} className="space-y-1 border-l-2 border-primary pl-3.5 py-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <strong className="text-foreground">{log.performedBy?.name || 'Hệ thống'}</strong>
                      <span>•</span>
                      <span>{new Date(log.recordedAt).toLocaleString('vi-VN')}</span>
                      <Badge variant="outline" className="text-[10px]">
                        {log.actionType}
                      </Badge>
                    </div>
                    <div className="text-sm text-foreground">{log.content}</div>
                    {log.result && (
                      <div className="text-xs font-medium text-primary">
                        Kết quả: {log.result}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 6. Lịch sử trạng thái GMP */}
        {(order.workflowHistory || []).length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Calendar className="h-4 w-4 text-primary" />
                Lịch sử trạng thái GMP ({order.workflowHistory.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {order.workflowHistory.map((h: any) => (
                <div key={h.id} className="space-y-1 rounded-lg border border-border bg-muted/30 p-3 text-xs">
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
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Stop Work Session Modal (Reused from WorkOrderDetailView) */}
      <StopWorkOrderSessionModal
        isOpen={isStopSessionOpen}
        onClose={() => setIsStopSessionOpen(false)}
        onSubmit={handleStopSessionSubmit}
        activeSession={activeSession}
        loading={busy}
      />

      {/* Assign Modal */}
      <Modal isOpen={isAssignOpen} onClose={() => setIsAssignOpen(false)} title="Phân công nhân sự" maxWidth="560px">
        <div className="space-y-4">
          <TechnicianMultiSelect
            technicians={technicians}
            selectedIds={selectedTechIds}
            onChange={setSelectedTechIds}
            label="Chọn kỹ thuật viên phụ trách"
          />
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
            <select
              className="form-select"
              value={pauseReason}
              onChange={(e) => setPauseReason(e.target.value)}
            >
              {PAUSE_REASONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          {pauseReason === 'Lý do khác' && (
            <div className="space-y-1.5">
              <Label>Chi tiết lý do <span className="text-destructive">*</span></Label>
              <Textarea
                rows={3}
                value={customPauseReason}
                onChange={(e) => setCustomPauseReason(e.target.value)}
                placeholder="Nhập lý do tạm dừng..."
              />
            </div>
          )}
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
            <Button disabled={busy} onClick={handleHandoverSubmit}>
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
