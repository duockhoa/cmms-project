import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { PriorityBadge, StatusBadge } from './Badge';
import { Modal } from './Modal';
import { useToast } from './Toast';
import {
  CheckCircle,
  XCircle,
  RotateCcw,
  Send,
  Ban,
  Loader2,
  X,
  Cpu,
  Edit2,
  Trash2,
  Lock,
  MapPin,
  Building2,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import { usePermissions } from '../../hooks/usePermissions';
import { DetailViewSkeleton } from './Skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface RequestDetailViewProps {
  requestId: string;
  currentUser: any;
  users: any[];
  onActionSuccess: () => void;
  onClose: () => void;
  onEdit?: (request: any) => void;
  onDelete?: (request: any) => void;
}

export const RequestDetailView: React.FC<RequestDetailViewProps> = ({
  requestId,
  users,
  onActionSuccess,
  onClose,
  onEdit,
  onDelete,
}) => {
  const toast = useToast();
  const [req, setReq] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [handlerType, setHandlerType] = useState<'WORKSHOP' | 'EXTERNAL_DEPT'>('WORKSHOP');
  const [internalDepartment, setInternalDepartment] = useState('');
  const [targetDepartment, setTargetDepartment] = useState('');
  const [assignedTechnicianIds, setAssignedTechnicianIds] = useState<string[]>([]);
  const [supporterIds, setSupporterIds] = useState<string[]>([]);
  const [watcherId, setWatcherId] = useState('');
  const [departmentsList, setDepartmentsList] = useState<string[]>([]);

  const [reasonModalMode, setReasonModalMode] = useState<'REJECT' | 'RETURN' | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [isSubmittingReason, setIsSubmittingReason] = useState(false);

  const [resubmitModalOpen, setResubmitModalOpen] = useState(false);
  const [resubmitFields, setResubmitFields] = useState<any>({});
  const [resubmitComment, setResubmitComment] = useState('');

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  const { can, isAdmin, user: authUser } = usePermissions();
  const effectiveUser = authUser;
  const getActiveUserId = () => {
    if (!authUser?.id) throw new Error('AUTH_REQUIRED');
    return authUser.id;
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const [data, h, depts] = await Promise.all([
        api.getRequestById(requestId),
        api.getRequestHistory(requestId),
        api.getDepartments().catch(() => []),
      ]);
      setReq(data);
      setHistory(h);
      setDepartmentsList(depts);

      const reqDept = (data?.department || data?.equipment?.department || '').trim();
      if (reqDept) {
        setInternalDepartment(reqDept);
      }

      const otherDepts = depts.filter((d: string) => d.trim().toLowerCase() !== reqDept.toLowerCase());
      if (otherDepts.length > 0 && !targetDepartment) {
        setTargetDepartment(otherDepts[0]);
      }
    } catch (err: any) {
      toast.error('Lỗi tải chi tiết', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (requestId) loadData();
  }, [requestId]);

  const reqDepartment = (req?.department || req?.equipment?.department || internalDepartment || '').trim();
  const equipmentLocation = req?.equipment?.location || 'Chưa cập nhật vị trí';

  const isGlobalManager = isAdmin || can('ALL') || can('*');
  const extractDepts = (u: any): string[] => {
    if (!u) return [];
    const raw: string[] = [];
    if (typeof u.department === 'string' && u.department.trim()) {
      raw.push(...u.department.split(/[,;|]+/).map((s: string) => s.trim()).filter(Boolean));
    }
    if (Array.isArray(u.managedDepartments)) {
      raw.push(...u.managedDepartments.map((s: any) => String(s || '').trim()).filter(Boolean));
    } else if (typeof u.managedDepartments === 'string' && u.managedDepartments.trim()) {
      try {
        const parsed = JSON.parse(u.managedDepartments);
        if (Array.isArray(parsed)) raw.push(...parsed.map((s: any) => String(s || '').trim()).filter(Boolean));
      } catch {
        raw.push(...u.managedDepartments.split(/[,;|]+/).map((s: string) => s.trim()).filter(Boolean));
      }
    }
    return Array.from(new Set(raw.map((d) => d.toLowerCase())));
  };

  const userDeptList = extractDepts(effectiveUser);
  const candidateReqDepts = [req?.department, req?.equipment?.department, internalDepartment]
    .map((d) => (d || '').trim().toLowerCase())
    .filter(Boolean);
  const isDepartmentMatch = Boolean(
    userDeptList.length > 0 &&
    candidateReqDepts.length > 0 &&
    candidateReqDepts.some((rd) => userDeptList.includes(rd))
  );

  const canApprove = isGlobalManager || (can('requests:approve') && isDepartmentMatch);
  const canReject = isGlobalManager || (can('requests:reject') && isDepartmentMatch);

  const internalUsers = React.useMemo(() => {
    if (!users || !Array.isArray(users)) return [];
    if (!reqDepartment) return [];
    const target = reqDepartment.toLowerCase();
    return users.filter((u: any) => {
      if (u.isActive === false) return false;
      const uDepts = extractDepts(u);
      return uDepts.includes(target);
    });
  }, [users, reqDepartment]);

  const externalDepartments = React.useMemo(() => {
    if (!departmentsList || !Array.isArray(departmentsList)) return [];
    const current = reqDepartment.toLowerCase();
    return departmentsList.filter((dept) => {
      if (!dept) return false;
      return dept.trim().toLowerCase() !== current;
    });
  }, [departmentsList, reqDepartment]);

  const handleApproveConfirm = async () => {
    try {
      const firstTech = internalUsers.find((u: any) => assignedTechnicianIds.includes(u.id));
      await api.approveRequest(req.id, {
        handlerType,
        targetDepartment: handlerType === 'EXTERNAL_DEPT' ? targetDepartment : undefined,
        assignedTechnicianIds: handlerType === 'WORKSHOP' && assignedTechnicianIds.length > 0 ? assignedTechnicianIds : undefined,
        assignedTechnicianId: handlerType === 'WORKSHOP' && assignedTechnicianIds.length > 0 ? assignedTechnicianIds[0] : undefined,
        technicianName: handlerType === 'WORKSHOP' && firstTech ? firstTech.name : undefined,
        supporterIds: handlerType === 'WORKSHOP' && supporterIds.length > 0 ? supporterIds : undefined,
        watcherId: handlerType === 'WORKSHOP' && watcherId ? watcherId : undefined,
      });
      setApproveModalOpen(false);
      setHandlerType('WORKSHOP');
      setAssignedTechnicianIds([]);
      setSupporterIds([]);
      setWatcherId('');
      toast.success(
        'Phê duyệt thành công',
        handlerType === 'EXTERNAL_DEPT'
          ? `Đã chuyển giao cho ${targetDepartment}.`
          : 'Đã tạo phiếu sửa chữa cho phân xưởng.'
      );
      onActionSuccess();
      loadData();
    } catch (err: any) {
      toast.error('Lỗi phê duyệt', err.message);
    }
  };

  const handleConfirmReasonAction = async () => {
    if (!actionReason.trim() || !reasonModalMode) return;
    try {
      setIsSubmittingReason(true);
      if (reasonModalMode === 'REJECT') {
        await api.rejectRequest(req.id, { reason: actionReason.trim() });
        toast.success('Thành công', 'Đã từ chối yêu cầu.');
      } else {
        await api.returnRequest(req.id, {
          reason: actionReason.trim(),
          expectedVersion: req.version,
          actedById: getActiveUserId(),
        });
        toast.success('Thành công', 'Đã trả lại yêu cầu.');
      }
      setReasonModalMode(null);
      setActionReason('');
      onActionSuccess();
      loadData();
    } catch (err: any) {
      toast.error('Lỗi', err.message);
    } finally {
      setIsSubmittingReason(false);
    }
  };

  const openResubmit = () => {
    setResubmitFields({
      title: req.title,
      description: req.description,
      priority: req.priority,
    });
    setResubmitComment('');
    setResubmitModalOpen(true);
  };

  const handleResubmitConfirm = async () => {
    try {
      await api.resubmitRequest(req.id, {
        expectedVersion: req.version,
        actedById: getActiveUserId(),
        comment: resubmitComment || 'Đã bổ sung thông tin',
        updatedFields: resubmitFields,
      });
      setResubmitModalOpen(false);
      toast.success('Thành công', 'Đã gửi lại yêu cầu.');
      onActionSuccess();
      loadData();
    } catch (err: any) {
      toast.error('Lỗi', err.message);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelReason.trim()) {
      toast.error('Lỗi', 'Vui lòng nhập lý do hủy.');
      return;
    }
    try {
      setIsCancelling(true);
      await api.cancelRequest(req.id, {
        reason: cancelReason.trim(),
        expectedVersion: req.version,
      });
      toast.success('Thành công', 'Đã hủy bản ghi báo sự cố.');
      setCancelModalOpen(false);
      setCancelReason('');
      onActionSuccess();
      loadData();
    } catch (err: any) {
      toast.error('Lỗi hủy yêu cầu', err.message);
    } finally {
      setIsCancelling(false);
    }
  };

  if (loading || !req) {
    return (
      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        <DetailViewSkeleton />
      </div>
    );
  }

  const hasClosedWorkOrder = Boolean(req.workOrders?.some((wo: any) => ['CLOSED', 'VERIFIED'].includes(wo.status)));
  const isOwner = Boolean(effectiveUser?.id && req.reporterId === effectiveUser.id && ['PENDING', 'RETURNED'].includes(req.status));
  const canCancel = !['CANCELLED', 'CLOSED'].includes(req.status) && !hasClosedWorkOrder && (isGlobalManager || (can('requests:cancel') && isDepartmentMatch) || isOwner);
  const isLocked = req.status === 'CLOSED' || req.status === 'CANCELLED' || (req.workOrders && req.workOrders.length > 0);

  return (
    <div className="flex h-full flex-1 flex-col overflow-hidden bg-background">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-border bg-card px-4 py-3.5 sm:px-6">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {req.requestCode}
            </Badge>
            <StatusBadge status={req.status} />
            <PriorityBadge priority={req.priority} />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-foreground leading-snug">
            {req.title}
          </h2>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {/* Actions Banner / Toolbar */}
        <Card>
          <CardContent className="p-4">
            {req.status === 'CANCELLED' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm">
                <div className="flex items-center gap-2 font-semibold text-destructive">
                  <Ban className="h-4 w-4 shrink-0" />
                  <span>Bản ghi sự cố đã hủy</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {req.cancelledReason && <span className="mr-2">Lý do: <strong>{req.cancelledReason}</strong></span>}
                  {req.cancelledBy?.name && <span>• {req.cancelledBy.name}</span>}
                </div>
              </div>
            ) : req.status === 'CLOSED' ? (
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400">
                <Lock className="h-4 w-4 shrink-0" />
                <span className="font-medium">Yêu cầu đã đóng sau khi nghiệm thu hoàn tất.</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                {req.status === 'PENDING' && (
                  <>
                    {canApprove && (
                      <Button
                        size="sm"
                        className="bg-emerald-600 text-white hover:bg-emerald-700 gap-1.5"
                        onClick={() => setApproveModalOpen(true)}
                      >
                        <CheckCircle className="h-4 w-4" /> Duyệt
                      </Button>
                    )}
                    {canReject && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 gap-1.5"
                          onClick={() => {
                            setActionReason('');
                            setReasonModalMode('RETURN');
                          }}
                        >
                          <RotateCcw className="h-4 w-4" /> Trả lại
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="gap-1.5"
                          onClick={() => {
                            setActionReason('');
                            setReasonModalMode('REJECT');
                          }}
                        >
                          <XCircle className="h-4 w-4" /> Từ chối
                        </Button>
                      </>
                    )}
                    {!canApprove && !canReject && !canCancel && (
                      <div className="inline-flex items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-1.5 text-xs text-muted-foreground">
                        <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
                        <span>
                          Chờ Quản lý bộ phận <strong className="text-foreground">{reqDepartment || 'sở tại'}</strong> phê duyệt.
                        </span>
                      </div>
                    )}
                  </>
                )}

                {req.status === 'RETURNED' && (
                  <Button size="sm" className="gap-1.5" onClick={openResubmit}>
                    <Send className="h-4 w-4" /> Gửi lại
                  </Button>
                )}

                {!isLocked && onEdit && (
                  <Button size="sm" variant="outline" className="gap-1.5" onClick={() => onEdit(req)}>
                    <Edit2 className="h-4 w-4" /> Sửa
                  </Button>
                )}

                {canCancel && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/30 hover:bg-destructive/10 gap-1.5"
                    onClick={() => setCancelModalOpen(true)}
                  >
                    <Ban className="h-4 w-4" /> Hủy sự cố
                  </Button>
                )}

                {!isLocked && onDelete && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:bg-destructive/10 gap-1.5 ml-auto"
                    onClick={() => onDelete(req)}
                  >
                    <Trash2 className="h-4 w-4" /> Xóa
                  </Button>
                )}

                {['APPROVED', 'REJECTED'].includes(req.status) && (!onEdit || isLocked) && !canCancel && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Lock className="h-3.5 w-3.5" /> Yêu cầu đã chuyển sang xử lý và khóa chỉnh sửa.
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Metadata Card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Thông tin yêu cầu</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="divide-y divide-border text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-muted-foreground">Thiết bị</span>
                <span className="sm:col-span-2 font-medium text-foreground">
                  {req.equipment?.code} - {req.equipment?.name}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-muted-foreground">Cụm chức năng lỗi</span>
                <div className="sm:col-span-2 font-medium">
                  {req.functionalUnit ? (
                    <span className="inline-flex flex-wrap items-center gap-1.5 text-primary">
                      <Cpu className="h-3.5 w-3.5" />
                      <span>
                        {req.functionalUnit.name}{' '}
                        {req.functionalUnit.code ? `(${req.functionalUnit.code})` : ''}
                      </span>
                      {req.functionalUnit.libraryItem?.category && (
                        <Badge variant="secondary" className="text-[10px]">
                          {req.functionalUnit.libraryItem.category}
                        </Badge>
                      )}
                    </span>
                  ) : (
                    <span className="text-muted-foreground italic font-normal">Toàn bộ thiết bị</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-muted-foreground">Bộ phận & Vị trí</span>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="gap-1 font-medium">
                    <Building2 className="h-3 w-3" /> {reqDepartment || 'Chưa cập nhật'}
                  </Badge>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 text-destructive" /> {equipmentLocation}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-muted-foreground">Người báo</span>
                <span className="sm:col-span-2">
                  {req.reporterName} {req.department ? `(${req.department})` : ''}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-muted-foreground">Mô tả chi tiết</span>
                <p className="sm:col-span-2 whitespace-pre-wrap text-foreground">
                  {req.description || '---'}
                </p>
              </div>

              {req.initialAssessment && (
                <div className="py-3">
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <Zap className="h-3.5 w-3.5" />
                        <span>
                          Đánh giá sơ bộ: {req.initialAssessment.assessorName} ({req.initialAssessment.assessorDepartment || 'Cơ điện'})
                        </span>
                      </div>
                      <Badge variant={req.initialAssessment.isWithinSla4h ? 'success' : 'destructive'}>
                        {req.initialAssessment.isWithinSla4h
                          ? `Đạt SLA (${req.initialAssessment.responseDurationHours}h)`
                          : `Trễ SLA (${req.initialAssessment.responseDurationHours}h > 4h)`}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-foreground">
                      <div><span className="text-muted-foreground">Hiện trạng:</span> {req.initialAssessment.actualCondition}</div>
                      <div><span className="text-muted-foreground">Nguyên nhân:</span> {req.initialAssessment.preliminaryCause}</div>
                      <div className="sm:col-span-2">
                        <span className="text-muted-foreground">Phương án:</span> {req.initialAssessment.proposedSolution} ({req.initialAssessment.estimatedCompletionMinutes} phút)
                      </div>
                      {req.initialAssessment.requireSpareParts && (
                        <div className="sm:col-span-2 text-amber-700 dark:text-amber-400 font-medium">
                          Phụ tùng cần lấy: {req.initialAssessment.sparePartsNeeded || 'Chưa kê chi tiết'}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {req.workOrders && req.workOrders.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                  <span className="text-muted-foreground">Phiếu sửa chữa</span>
                  <div className="sm:col-span-2 space-y-1.5">
                    {req.workOrders.map((wo: any) => (
                      <div key={wo.id} className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {wo.code || wo.orderCode}
                        </span>
                        <StatusBadge status={wo.status} />
                        {wo.assignedTechnicianName && (
                          <span className="text-xs text-muted-foreground">
                            • KTV: {wo.assignedTechnicianName}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {req.returnedReason && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                  <span className="text-muted-foreground">Lý do trả lại</span>
                  <span className="sm:col-span-2 font-medium text-destructive">{req.returnedReason}</span>
                </div>
              )}
              {req.rejectedReason && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                  <span className="text-muted-foreground">Lý do từ chối</span>
                  <span className="sm:col-span-2 font-medium text-destructive">{req.rejectedReason}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Timeline */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Lịch sử trạng thái</CardTitle>
          </CardHeader>
          <CardContent>
            {history.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                Chưa có lịch sử chuyển trạng thái.
              </div>
            ) : (
              <div className="relative ml-2 border-l border-border pl-5 space-y-3">
                {history.map((h: any) => (
                  <div key={h.id} className="relative">
                    <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />
                    <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">{h.action}</span>
                        <span className="text-muted-foreground">
                          {new Date(h.createdAt).toLocaleString('vi-VN')}
                        </span>
                      </div>
                      <div className="text-muted-foreground">
                        Trạng thái: <strong className="text-foreground">{h.fromStatus || '---'}</strong> →{' '}
                        <strong className="text-foreground">{h.toStatus || '---'}</strong>
                      </div>
                      {h.reason && <div className="text-destructive font-medium">Lý do: {h.reason}</div>}
                      {h.comment && <div className="text-muted-foreground">Ghi chú: {h.comment}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Approve Modal */}
      {approveModalOpen && (
        <Modal
          isOpen={approveModalOpen}
          onClose={() => {
            setApproveModalOpen(false);
            setHandlerType('WORKSHOP');
            setAssignedTechnicianIds([]);
            setSupporterIds([]);
            setWatcherId('');
          }}
          title={`Phê duyệt yêu cầu: ${req.requestCode}`}
        >
          <div className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs space-y-1">
              <div><strong>Thiết bị:</strong> {req.equipment?.name} ({req.equipment?.code})</div>
              <div><strong>Vị trí:</strong> {equipmentLocation}</div>
              <div><strong>Bộ phận sở tại:</strong> {reqDepartment || 'Chưa cập nhật'}</div>
            </div>

            <div className="space-y-2">
              <Label>Phương án xử lý <span className="text-destructive">*</span></Label>
              <div className="grid grid-cols-2 gap-2.5">
                <label
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-medium transition-colors',
                    handlerType === 'WORKSHOP'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-card text-foreground hover:bg-accent'
                  )}
                >
                  <input
                    type="radio"
                    name="handlerType"
                    value="WORKSHOP"
                    checked={handlerType === 'WORKSHOP'}
                    onChange={() => setHandlerType('WORKSHOP')}
                  />
                  <span>Tự xử lý</span>
                </label>

                <label
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-medium transition-colors',
                    handlerType === 'EXTERNAL_DEPT'
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border bg-card text-foreground hover:bg-accent'
                  )}
                >
                  <input
                    type="radio"
                    name="handlerType"
                    value="EXTERNAL_DEPT"
                    checked={handlerType === 'EXTERNAL_DEPT'}
                    onChange={() => setHandlerType('EXTERNAL_DEPT')}
                  />
                  <span>Yêu cầu hỗ trợ</span>
                </label>
              </div>
            </div>

            {handlerType === 'WORKSHOP' && (
              <>
                <div className="space-y-1.5">
                  <Label>Người phụ trách</Label>
                  {internalUsers.length > 0 ? (
                    <div className="max-h-36 overflow-y-auto rounded-md border border-border p-1.5 space-y-0.5">
                      {internalUsers.map((u: any) => (
                        <label
                          key={u.id}
                          className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent"
                        >
                          <input
                            type="checkbox"
                            checked={assignedTechnicianIds.includes(u.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setAssignedTechnicianIds((prev) => [...prev, u.id]);
                              } else {
                                setAssignedTechnicianIds((prev) => prev.filter((id) => id !== u.id));
                              }
                            }}
                          />
                          <span>{u.name} ({u.specialty || u.role || 'Nhân viên'})</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                      Chưa có nhân sự thuộc "{internalDepartment || reqDepartment}". Phiếu sẽ tạo ở trạng thái Chờ phân công.
                    </div>
                  )}
                </div>

                {internalUsers.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>Người hỗ trợ (tùy chọn)</Label>
                    <div className="max-h-32 overflow-y-auto rounded-md border border-border p-1.5 space-y-0.5">
                      {internalUsers
                        .filter((u: any) => !assignedTechnicianIds.includes(u.id))
                        .map((u: any) => (
                          <label
                            key={u.id}
                            className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent"
                          >
                            <input
                              type="checkbox"
                              checked={supporterIds.includes(u.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSupporterIds((prev) => [...prev, u.id]);
                                } else {
                                  setSupporterIds((prev) => prev.filter((id) => id !== u.id));
                                }
                              }}
                            />
                            <span>{u.name} ({u.specialty || u.role || 'Nhân viên'})</span>
                          </label>
                        ))}
                    </div>
                  </div>
                )}

                {internalUsers.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>Người theo dõi (tùy chọn)</Label>
                    <select
                      className="form-select"
                      value={watcherId}
                      onChange={(e) => setWatcherId(e.target.value)}
                    >
                      <option value="">-- Chưa chỉ định --</option>
                      {internalUsers
                        .filter((u: any) => !assignedTechnicianIds.includes(u.id) && !supporterIds.includes(u.id))
                        .map((u: any) => (
                          <option key={u.id} value={u.id}>
                            {u.name} ({u.specialty || u.role || 'Nhân viên'})
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </>
            )}

            {handlerType === 'EXTERNAL_DEPT' && (
              <div className="space-y-1.5">
                <Label>Bộ phận tiếp nhận <span className="text-destructive">*</span></Label>
                <select
                  className="form-select"
                  value={targetDepartment}
                  onChange={(e) => setTargetDepartment(e.target.value)}
                  required
                >
                  {externalDepartments.map((dept) => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                  {externalDepartments.length === 0 && (
                    <option value="" disabled>-- Chưa có danh sách bộ phận khác --</option>
                  )}
                </select>
              </div>
            )}

            <div className="modal-footer pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setApproveModalOpen(false);
                  setHandlerType('WORKSHOP');
                  setAssignedTechnicianIds([]);
                  setSupporterIds([]);
                  setWatcherId('');
                }}
              >
                Hủy
              </Button>
              <Button
                type="button"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={handleApproveConfirm}
              >
                Xác nhận
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Reject / Return Modal */}
      {reasonModalMode && (
        <Modal
          isOpen={Boolean(reasonModalMode)}
          onClose={() => {
            setReasonModalMode(null);
            setActionReason('');
          }}
          title={reasonModalMode === 'REJECT' ? `Từ chối yêu cầu ${req.requestCode}` : `Trả lại yêu cầu ${req.requestCode}`}
          maxWidth="460px"
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>
                {reasonModalMode === 'REJECT' ? 'Lý do từ chối' : 'Lý do trả lại'}{' '}
                <span className="text-destructive">*</span>
              </Label>
              <Textarea
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Nhập lý do cụ thể..."
              />
            </div>
            <div className="modal-footer pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setReasonModalMode(null);
                  setActionReason('');
                }}
                disabled={isSubmittingReason}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant={reasonModalMode === 'REJECT' ? 'destructive' : 'default'}
                onClick={handleConfirmReasonAction}
                disabled={isSubmittingReason || !actionReason.trim()}
              >
                {isSubmittingReason ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Resubmit Modal */}
      {resubmitModalOpen && (
        <Modal
          isOpen={resubmitModalOpen}
          onClose={() => setResubmitModalOpen(false)}
          title={`Gửi lại yêu cầu ${req.requestCode}`}
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tiêu đề</Label>
              <Input
                type="text"
                value={resubmitFields.title || ''}
                onChange={(e) => setResubmitFields({ ...resubmitFields, title: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mô tả chi tiết</Label>
              <Textarea
                rows={3}
                value={resubmitFields.description || ''}
                onChange={(e) => setResubmitFields({ ...resubmitFields, description: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mức độ ưu tiên</Label>
              <select
                className="form-select"
                value={resubmitFields.priority || 'MEDIUM'}
                onChange={(e) => setResubmitFields({ ...resubmitFields, priority: e.target.value })}
              >
                <option value="URGENT">Khẩn cấp</option>
                <option value="HIGH">Cao</option>
                <option value="MEDIUM">Trung bình</option>
                <option value="LOW">Thấp</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Ghi chú bổ sung</Label>
              <Input
                type="text"
                value={resubmitComment}
                onChange={(e) => setResubmitComment(e.target.value)}
                placeholder="Nội dung đã bổ sung..."
              />
            </div>
            <div className="modal-footer pt-2">
              <Button variant="outline" onClick={() => setResubmitModalOpen(false)}>
                Hủy
              </Button>
              <Button onClick={handleResubmitConfirm} className="gap-1.5">
                <Send className="h-4 w-4" /> Xác nhận
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Cancel Modal */}
      {cancelModalOpen && (
        <Modal
          isOpen={cancelModalOpen}
          onClose={() => {
            setCancelModalOpen(false);
            setCancelReason('');
          }}
          title={`Hủy sự cố ${req.requestCode}`}
          maxWidth="460px"
        >
          <div className="space-y-4">
            {req.workOrders && req.workOrders.length > 0 && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Phiếu liên kết <strong>{req.workOrders.map((w: any) => w.orderCode || w.code).join(', ')}</strong> sẽ tự động hủy theo.
                </span>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Lý do hủy <span className="text-destructive">*</span></Label>
              <Textarea
                rows={3}
                placeholder="Nhập lý do hủy..."
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="modal-footer pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCancelModalOpen(false);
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
    </div>
  );
};
