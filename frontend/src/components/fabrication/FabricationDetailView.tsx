import React, { useEffect, useState, useMemo, useRef } from 'react';
import { 
  ArrowLeft, Hammer, Clock, Calendar, User, MapPin, Cpu, Building2, 
  CheckCircle2, AlertCircle, Plus, Trash2, Printer, Save, Award, 
  ChevronRight, Wrench, Package, FileText, Check, ShieldCheck,
  Camera, Upload, Eye, Image as ImageIcon, ZoomIn, X, Play, RotateCcw,
  Timer, History, RefreshCw, Lock, XOctagon, Loader2, ArrowRightLeft,
  Pause, Square, Users
} from 'lucide-react';
import { api, fetchWithAuth, API_HOST as API_BASE } from '../../services/api';
import { useToast, useConfirmDialog } from '../common/Toast';
import { StatusBadge, PriorityBadge } from '../common/Badge';
import { usePermissions } from '../../hooks/usePermissions';
import { Modal } from '../common/Modal';
import { CameraCaptureModal } from '../common/CameraCaptureModal';
import { DetailViewSkeleton } from '../common/Skeleton';
import { FabricationProgressLogTable } from './FabricationProgressLogTable';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { cn } from '@/lib/utils';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

interface FabricationDetailViewProps {
  jobId: string;
  onClose?: () => void;
  onUpdated?: (updatedJob?: any) => void;
  onDeleted?: (deletedId: string) => void;
}

export const FabricationDetailView: React.FC<FabricationDetailViewProps> = ({
  jobId,
  onClose,
  onUpdated,
  onDeleted,
}) => {
  const toast = useToast();
  const { confirm } = useConfirmDialog();
  const { user, can, isAdmin } = usePermissions();
  const canDelete = isAdmin || can('fabrication:delete');
  const canAssign = can('fabrication:assign');
  const canEdit = can('fabrication:edit');
  const canClose = can('fabrication:close');

  const [job, setJob] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Available staff for assignment (from 'xưởng cơ điện')
  const [staffList, setStaffList] = useState<any[]>([]);

  // Work progress states
  const [status, setStatus] = useState<string>('ASSIGNED');
  const [selectedTechIds, setSelectedTechIds] = useState<string[]>([]);
  const [actualStartDate, setActualStartDate] = useState<string>('');
  const [actualEndDate, setActualEndDate] = useState<string>('');
  const [actualHours, setActualHours] = useState<number>(0);
  const [resultNotes, setResultNotes] = useState<string>('');
  const [acceptanceRating, setAcceptanceRating] = useState<string>('GOOD');
  const [acceptedByName, setAcceptedByName] = useState<string>('');
  const [reworkReason, setReworkReason] = useState<string>('');
  const [materials, setMaterials] = useState<any[]>([]);

  // Acceptance & Rework Modals (aligned with WorkOrder flow)
  const [isAcceptanceModalOpen, setIsAcceptanceModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [testRunResult, setTestRunResult] = useState<string>('Đúng bản vẽ & quy cách kỹ thuật, dung sai chuẩn xác');
  const [cleanlinessResult, setCleanlinessResult] = useState<string>('Bề mặt mài nhẵn bavia, đã xử lý chống rỉ, đạt tiêu chuẩn 5S');
  const [workshopComment, setWorkshopComment] = useState<string>('');

  // Reassign Modal states (Đổi người phụ trách)
  const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);
  const [newPrimaryTechId, setNewPrimaryTechId] = useState<string>('');
  const [newSupporterIds, setNewSupporterIds] = useState<string[]>([]);
  const [reassignNote, setReassignNote] = useState<string>('');

  // Log Progress Modal states (Ghi nhận tiến độ & Máy ảnh)
  const [isLogProgressModalOpen, setIsLogProgressModalOpen] = useState(false);
  const [progressContent, setProgressContent] = useState<string>('');
  const [progressText, setProgressText] = useState<string>('');
  const [progressNotes, setProgressNotes] = useState<string>('');
  const [progressHoursSpent, setProgressHoursSpent] = useState<string>('1.0');
  const [progressPhotos, setProgressPhotos] = useState<File[]>([]);
  const [isProgressCameraOpen, setIsProgressCameraOpen] = useState(false);
  const [isFabProductCameraOpen, setIsFabProductCameraOpen] = useState(false);
  const [showWebcamModal, setShowWebcamModal] = useState(false);
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);
  const modalCameraInputRef = useRef<HTMLInputElement | null>(null);
  const modalFileInputRef = useRef<HTMLInputElement | null>(null);

  // Multi-user Progress Logs states (Bảng nhật ký tiến độ từng thành viên)
  const [progressLogs, setProgressLogs] = useState<any[]>([]);
  const [loadingProgressLogs, setLoadingProgressLogs] = useState<boolean>(false);

  // Pause Modal states (Tạm dừng công việc)
  const [isPauseModalOpen, setIsPauseModalOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState<string>('Chờ vật tư / phôi thô');
  const [customPauseReason, setCustomPauseReason] = useState<string>('');

  // Audit Trail / History states
  const [history, setHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);

  // Photos & Media states
  const [resultImages, setResultImages] = useState<any[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [mySession, setMySession] = useState<any | null>(null);
  const [sessionBusy, setSessionBusy] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadHistory = async (id: string) => {
    try {
      setLoadingHistory(true);
      const h = await api.getFabricationHistory(id);
      setHistory(Array.isArray(h) ? h : []);
    } catch (e) {
      console.error('Failed to load fabrication history:', e);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadProgressLogs = async (id: string) => {
    try {
      setLoadingProgressLogs(true);
      const pLogs = await api.getFabricationProgressLogs(id);
      setProgressLogs(Array.isArray(pLogs) ? pLogs : []);
    } catch (e) {
      console.error('Failed to load fabrication progress logs:', e);
    } finally {
      setLoadingProgressLogs(false);
    }
  };

  // Làm mới nhẹ (không bật skeleton) sau khi bấm giờ bắt đầu/kết thúc
  const loadMySession = async (id: string) => {
    try {
      const r: any = await api.getFabricationActiveSession(id);
      setMySession(r?.mySession || null);
    } catch {
      setMySession(null);
    }
  };

  const refreshAfterSession = async (id: string) => {
    loadMySession(id);
    try {
      const [jobData, pLogsData] = await Promise.all([
        api.getFabricationOrder(id),
        api.getFabricationProgressLogs(id).catch(() => []),
      ]);
      if (jobData) {
        setJob(jobData);
        setStatus(jobData.status || 'ASSIGNED');
        setActualHours(jobData.actualHours || 0);
        setActualStartDate(jobData.actualStartDate ? new Date(jobData.actualStartDate).toISOString() : '');
        setActualEndDate(jobData.actualEndDate ? new Date(jobData.actualEndDate).toISOString() : '');
      }
      setProgressLogs(Array.isArray(pLogsData) ? pLogsData : []);
    } catch (e) {
      console.error('Failed to refresh after session:', e);
    }
  };

  const loadJob = async (id: string) => {
    try {
      setLoading(true);
      const [jobData, usersData, historyData, pLogsData] = await Promise.all([
        api.getFabricationOrder(id),
        api.getAssignees(),
        api.getFabricationHistory(id).catch(() => []),
        api.getFabricationProgressLogs(id).catch(() => []),
      ]);

      if (!jobData) {
        toast.error('Không tìm thấy', 'Công việc gia công không tồn tại');
        if (onClose) onClose();
        return;
      }

      setJob(jobData);
      loadMySession(id);
      const staffById = new Map<string, any>();
      const addStaff = (staff: any) => {
        if (staff?.id !== undefined && staff?.id !== null) staffById.set(String(staff.id), staff);
      };
      (Array.isArray(usersData) ? usersData : []).forEach(addStaff);
      addStaff(jobData.assignedTechnician);
      (Array.isArray(jobData.assignedSupporters) ? jobData.assignedSupporters : []).forEach(addStaff);
      setStaffList(Array.from(staffById.values()));
      setHistory(Array.isArray(historyData) ? historyData : []);
      setProgressLogs(Array.isArray(pLogsData) && pLogsData.length > 0 ? pLogsData : (Array.isArray(jobData.progressLogs) ? jobData.progressLogs : []));

      // Populate states
      setStatus(jobData.status || 'ASSIGNED');
      setActualHours(jobData.actualHours || 0);
      setResultNotes(jobData.resultNotes || '');
      setAcceptanceRating(jobData.acceptanceRating || 'GOOD');
      setAcceptedByName(jobData.acceptedByName || '');
      setMaterials(jobData.materials || []);

      if (jobData.actualStartDate) {
        setActualStartDate(new Date(jobData.actualStartDate).toISOString());
      } else {
        setActualStartDate('');
      }
      if (jobData.actualEndDate) {
        setActualEndDate(new Date(jobData.actualEndDate).toISOString());
      } else {
        setActualEndDate('');
      }

      // Initialize result images
      let initialImages: any[] = [];
      if (jobData.resultImages) {
        try {
          initialImages = typeof jobData.resultImages === 'string' ? JSON.parse(jobData.resultImages) : jobData.resultImages;
          if (!Array.isArray(initialImages)) initialImages = [];
        } catch (e) {
          initialImages = [];
        }
      }
      setResultImages(initialImages);

      // Initialize technicians
      let initialTechs: string[] = [];
      if (jobData.assignedTechnicianId) initialTechs.push(String(jobData.assignedTechnicianId));
      if (jobData.supporterIds) {
        try {
          const parsed = typeof jobData.supporterIds === 'string' ? JSON.parse(jobData.supporterIds) : jobData.supporterIds;
          if (Array.isArray(parsed)) {
            parsed.forEach((rawId: string | number) => {
              const tId = String(rawId);
              if (tId && !initialTechs.includes(tId)) initialTechs.push(tId);
            });
          }
        } catch (e) {}
      }
      setSelectedTechIds(initialTechs);
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi tải dữ liệu', err.message || 'Không thể tải thông tin công việc');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (jobId) {
      loadJob(jobId);
    }
  }, [jobId]);

  const formatDateTimeDisplay = (isoStr?: string | null) => {
    if (!isoStr) return '---';
    try {
      const d = new Date(isoStr);
      return d.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return isoStr;
    }
  };

  // Convert ISO string to format YYYY-MM-DDTHH:mm for datetime-local input
  const toInputDateTime = (isoStr?: string | null) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      const pad = (n: number) => n.toString().padStart(2, '0');
      const year = d.getFullYear();
      const month = pad(d.getMonth() + 1);
      const day = pad(d.getDate());
      const hours = pad(d.getHours());
      const mins = pad(d.getMinutes());
      return `${year}-${month}-${day}T${hours}:${mins}`;
    } catch {
      return '';
    }
  };

  const handleToggleTech = (techId: string) => {
    if (selectedTechIds.includes(techId)) {
      setSelectedTechIds(selectedTechIds.filter((t) => t !== techId));
    } else {
      setSelectedTechIds([...selectedTechIds, techId]);
    }
  };

  const handleAddMaterial = () => {
    setMaterials([...materials, { materialName: '', quantity: 1, unit: 'cái', unitPrice: 0, totalPrice: 0 }]);
  };

  const handleRemoveMaterial = (index: number) => {
    setMaterials(materials.filter((_, i) => i !== index));
  };

  const handleMaterialChange = (index: number, field: string, value: any) => {
    const updated = [...materials];
    (updated[index] as any)[field] = value;
    if (field === 'quantity' || field === 'unitPrice') {
      const q = field === 'quantity' ? parseFloat(value) || 0 : updated[index].quantity || 0;
      const p = field === 'unitPrice' ? parseFloat(value) || 0 : updated[index].unitPrice || 0;
      updated[index].totalPrice = q * p;
    }
    setMaterials(updated);
  };

  const totalMaterialCost = useMemo(() => {
    return materials.reduce((sum, m) => sum + (Number(m.totalPrice) || (Number(m.quantity) || 0) * (Number(m.unitPrice) || 0)), 0);
  }, [materials]);

  // Recalculate hours from actual start and end
  const handleRecalculateHours = () => {
    if (!actualStartDate || !actualEndDate) {
      toast.warning('Thiếu mốc thời gian', 'Cần có cả thời điểm bắt đầu và kết thúc để tính giờ tự động');
      return;
    }
    const diffMs = new Date(actualEndDate).getTime() - new Date(actualStartDate).getTime();
    if (diffMs < 0) {
      toast.error('Thời gian không hợp lệ', 'Thời điểm hoàn thành phải sau thời điểm bắt đầu');
      return;
    }
    const hours = Math.max(0.1, Number((diffMs / (1000 * 60 * 60)).toFixed(2)));
    setActualHours(hours);
    toast.info('Đã tính lại giờ', `Giờ công thực tế: ${hours} giờ`);
  };

  // Bấm giờ theo từng người: mỗi kỹ thuật viên tự Bắt đầu / Dừng, hệ thống tính giờ hành chính ngầm
  const handleSessionStart = async () => {
    if (!job) return;
    setSessionBusy(true);
    try {
      await api.startFabricationSession(job.id, { autoSwitch: true } as any);
      await refreshAfterSession(job.id);
      loadHistory(job.id);
      toast.success('Bắt đầu', 'Đã ghi nhận bắt đầu ca làm việc của bạn');
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể bắt đầu');
    } finally {
      setSessionBusy(false);
    }
  };

  const handleSessionStop = async () => {
    if (!job || !mySession) return;
    setSessionBusy(true);
    try {
      await api.stopFabricationSession(job.id, mySession.id, {});
      await refreshAfterSession(job.id);
      toast.success('Đã dừng', 'Giờ công của bạn đã được ghi vào nhật ký tiến độ');
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể dừng');
    } finally {
      setSessionBusy(false);
    }
  };

  // 1. ACTION: Bắt đầu làm việc (Start Work)
  const handleStartWork = async () => {
    if (!job) return;
    const nowIso = new Date().toISOString();
    setSaving(true);
    try {
      const updated = await api.updateFabricationOrder(job.id, {
        status: 'IN_PROGRESS',
        actualStartDate: nowIso,
      });

      setJob(updated);
      setStatus('IN_PROGRESS');
      setActualStartDate(nowIso);
      loadHistory(job.id);
      if (onUpdated) onUpdated(updated);
      toast.success('Bắt đầu làm việc', 'Đã ghi nhận mốc thời gian bắt đầu và kích hoạt tính giờ công');
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể bắt đầu công việc');
    } finally {
      setSaving(false);
    }
  };

  // 2. ACTION: Báo cáo hoàn thành (Report Complete)
  const handleCompleteWork = async () => {
    if (!job) return;
    const nowIso = new Date().toISOString();
    const startIso = actualStartDate || job.actualStartDate || nowIso;
    const startMs = new Date(startIso).getTime();
    const endMs = new Date(nowIso).getTime();
    const diffMs = Math.max(0, endMs - startMs);
    const computedHours = Math.max(0.1, Number((diffMs / (1000 * 60 * 60)).toFixed(2)));

    setSaving(true);
    try {
      const validMaterials = (materials || [])
        .filter((m) => m && m.materialName && m.materialName.trim() !== '')
        .map((m) => ({
          materialName: m.materialName.trim(),
          quantity: Number(m.quantity) || 1,
          unit: (m.unit || 'cái').trim() || 'cái',
          unitPrice: Number(m.unitPrice) || 0,
        }));

      const updated = await api.updateFabricationOrder(job.id, {
        status: 'COMPLETED',
        actualStartDate: startIso,
        actualEndDate: nowIso,
        actualHours: computedHours,
        resultNotes: (resultNotes || '').trim() || undefined,
        materials: validMaterials,
        resultImages: resultImages || [],
      });

      setJob(updated);
      setStatus('COMPLETED');
      setActualStartDate(startIso);
      setActualEndDate(nowIso);
      setActualHours(computedHours);
      loadHistory(job.id);
      if (onUpdated) onUpdated(updated);
      toast.success('Báo cáo hoàn thành', 'Đã chuyển phiếu sang chờ nghiệm thu. Các phiên bấm giờ đang mở đã được tự động chốt, giờ công lấy theo tổng của từng người.');
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể cập nhật hoàn thành');
    } finally {
      setSaving(false);
    }
  };

  // 3. ACTION: Lưu toàn bộ thông tin ghi nhận
  const handleSave = async (targetStatus?: string) => {
    if (!job) return;
    setSaving(true);
    try {
      const newStatus = targetStatus || status;

      const validMaterials = materials
        .filter((m) => m.materialName && m.materialName.trim() !== '')
        .map((m) => ({
          materialName: m.materialName.trim(),
          quantity: Number(m.quantity) || 1,
          unit: m.unit.trim() || 'cái',
          unitPrice: Number(m.unitPrice) || 0,
        }));

      const updated = await api.updateFabricationOrder(job.id, {
        status: newStatus,
        assignedTechnicianId: selectedTechIds[0] || undefined,
        supporterIds: selectedTechIds.length > 1 ? selectedTechIds.slice(1) : undefined,
        actualStartDate: actualStartDate ? new Date(actualStartDate).toISOString() : undefined,
        actualEndDate: actualEndDate ? new Date(actualEndDate).toISOString() : undefined,
        actualHours: Number(actualHours) || 0,
        resultNotes: resultNotes.trim() || undefined,
        acceptanceRating: newStatus === 'CLOSED' ? acceptanceRating : undefined,
        acceptedByName: newStatus === 'CLOSED' ? (acceptedByName.trim() || undefined) : undefined,
        materials: validMaterials,
        resultImages: resultImages,
      });

      setJob(updated);
      setStatus(updated.status);
      loadHistory(job.id);
      if (onUpdated) onUpdated(updated);
      toast.success('Đã lưu', 'Cập nhật tiến độ và ghi nhận công việc thành công');
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi lưu', err.message || 'Không thể lưu thông tin công việc');
    } finally {
      setSaving(false);
    }
  };

  // 4. ACTION: Xác nhận nghiệm thu & Bàn giao (Modal Submit)
  const handleWorkshopAcceptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    const recipient = acceptedByName.trim() || user?.name || 'Đại diện bộ phận tiếp nhận';

    setSaving(true);
    try {
      const timeStr = new Date().toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
      const finalRating = acceptanceRating === 'REWORK' ? 'GOOD' : acceptanceRating;
      const cleanAcceptNote = workshopComment.trim() || undefined;
      const updated = await api.updateFabricationOrder(job.id, {
        status: 'CLOSED',
        acceptanceRating: finalRating,
        acceptedByName: recipient,
        resultNotes: cleanAcceptNote,
        reason: workshopComment.trim() || undefined,
      });

      setJob(updated);
      setStatus('CLOSED');
      setAcceptedByName(recipient);
      setAcceptanceRating(finalRating);
      setResultNotes(cleanAcceptNote || '');
      setIsAcceptanceModalOpen(false);
      loadHistory(job.id);
      if (onUpdated) onUpdated(updated);
      toast.success('Nghiệm thu thành công', `Đã nghiệm thu đạt chuẩn và bàn giao cho "${recipient}"`);
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể hoàn tất nghiệm thu');
    } finally {
      setSaving(false);
    }
  };

  // 5. ACTION: Yêu cầu xử lý lại (Reject Modal Submit)
  const handleRejectReworkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    if (!reworkReason.trim()) {
      toast.warning('Thiếu thông tin', 'Vui lòng nhập lý do không đạt và nội dung yêu cầu sửa lại');
      return;
    }

    setSaving(true);
    try {
      const updated = await api.updateFabricationOrder(job.id, {
        status: 'IN_PROGRESS',
        acceptanceRating: 'REWORK',
        reason: reworkReason.trim(),
      });

      setJob(updated);
      setStatus('IN_PROGRESS');
      setAcceptanceRating('REWORK');
      setReworkReason('');
      setIsRejectModalOpen(false);
      loadHistory(job.id);
      if (onUpdated) onUpdated(updated);
      toast.warning('Yêu cầu sửa lại', 'Đã chuyển phiếu về trạng thái Đang thực hiện cho kỹ thuật viên sửa chữa');
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể gửi yêu cầu sửa lại');
    } finally {
      setSaving(false);
    }
  };

  // 5b. ACTION: Đổi người phụ trách / Điều chuyển nhân sự
  const handleReassignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    if (!newPrimaryTechId) {
      toast.warning('Thiếu thông tin', 'Vui lòng chọn thợ cơ điện phụ trách chính');
      return;
    }

    setSaving(true);
    try {
      const newTechName = staffList.find((s) => String(s.id) === String(newPrimaryTechId))?.name || 'Kỹ thuật viên mới';

      const updated = await api.updateFabricationOrder(job.id, {
        assignedTechnicianId: newPrimaryTechId,
        supporterIds: newSupporterIds,
        reason: reassignNote.trim() || undefined,
      });

      setJob(updated);
      setSelectedTechIds([newPrimaryTechId, ...newSupporterIds]);
      setIsReassignModalOpen(false);
      loadHistory(job.id);
      if (onUpdated) onUpdated(updated);
      toast.success('Đã đổi người phụ trách', `Đã phân công lại cho "${newTechName}" thành công`);
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể đổi người phụ trách');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDirectCamera = async () => {
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobile) {
      modalCameraInputRef.current?.click();
      return;
    }

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        setShowWebcamModal(true);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        setWebcamStream(stream);
        if (webcamVideoRef.current) {
          webcamVideoRef.current.srcObject = stream;
          webcamVideoRef.current.play();
        }
      } catch (err: any) {
        console.warn('Webcam unavailable, falling back to camera input:', err);
        setShowWebcamModal(false);
        modalCameraInputRef.current?.click();
      }
    } else {
      modalCameraInputRef.current?.click();
    }
  };

  const closeWebcam = () => {
    if (webcamStream) {
      webcamStream.getTracks().forEach((track) => track.stop());
      setWebcamStream(null);
    }
    setShowWebcamModal(false);
  };

  const handleCaptureWebcam = () => {
    if (!webcamVideoRef.current) return;
    const video = webcamVideoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `camera_${Date.now()}.jpg`, { type: 'image/jpeg' });
        setProgressPhotos((prev) => [...prev, file]);
      }
      closeWebcam();
    }, 'image/jpeg', 0.9);
  };

  const handleAddPhotos = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const newFiles = Array.from(fileList);
    setProgressPhotos((prev) => [...prev, ...newFiles]);
  };

  const handleRemovePhoto = (indexToRemove: number) => {
    setProgressPhotos((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // 5c. ACTION: Ghi nhận tiến độ công việc & hình ảnh minh chứng (hoặc kết thúc ca làm)
  const handleLogProgressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    if (!progressContent.trim()) {
      toast.warning('Thiếu nội dung', 'Vui lòng nhập nội dung công việc đã thực hiện');
      return;
    }

    setSaving(true);
    try {
      // 1. Upload các ảnh đính kèm nếu có
      let newUploadedImgs: any[] = [];
      if (progressPhotos && progressPhotos.length > 0) {
        const uploadPromises = progressPhotos.map(async (file) => {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('entityType', 'FabricationOrder');
          formData.append('entityId', job.id);
          const data = await api.uploadAttachment(formData);
          const uploadedUrl = data.fileUrl || data.url || (data.path ? `${API_BASE}${data.path}` : null);
          return {
            url: uploadedUrl,
            name: file.name,
            uploadedAt: new Date().toISOString(),
            size: file.size,
          };
        });
        const uploaded = await Promise.all(uploadPromises);
        newUploadedImgs = uploaded.filter((img) => img.url);
      }

      // 2. Parse tiến độ ước tính nếu có
      let parsedPercent: number | undefined = undefined;
      const cleanProgressText = progressText.trim();
      if (cleanProgressText) {
        const match = cleanProgressText.match(/(\d{1,3})\s*%/);
        if (match) {
          const v = parseInt(match[1], 10);
          if (!isNaN(v) && v >= 0 && v <= 100) parsedPercent = v;
        } else {
          const numOnly = parseInt(cleanProgressText, 10);
          if (!isNaN(numOnly) && numOnly >= 0 && numOnly <= 100 && String(numOnly) === cleanProgressText) {
            parsedPercent = numOnly;
          }
        }
      }

      // 3. Nếu đang có ca làm việc của tôi -> Chốt kết thúc ca làm kèm tiến độ
      if (mySession) {
        await api.stopFabricationSession(job.id, mySession.id, {
          taskContent: progressContent.trim(),
          progressPercent: parsedPercent,
          progressText: cleanProgressText || undefined,
          notes: progressNotes.trim() || undefined,
          photos: newUploadedImgs,
        });
        await refreshAfterSession(job.id);
      } else {
        // Nếu không có ca làm việc đang chạy -> Ghi trực tiếp vào nhật ký tiến độ
        await api.createFabricationProgressLog(job.id, {
          taskContent: progressContent.trim(),
          hoursSpent: 0,
          progressPercent: parsedPercent,
          progressText: cleanProgressText || undefined,
          notes: progressNotes.trim() || undefined,
          photos: newUploadedImgs,
        });
      }

      // 4. Tự động thêm ảnh vào resultImages nếu có ảnh mới
      if (newUploadedImgs.length > 0) {
        const combined = [...resultImages, ...newUploadedImgs];
        setResultImages(combined);
        await api.updateFabricationOrder(job.id, {
          resultImages: combined,
        }).catch(() => {});
      }

      // 5. Làm mới danh sách nhật ký tiến độ & audit trail
      await loadProgressLogs(job.id);
      loadHistory(job.id);

      setProgressContent('');
      setProgressNotes('');
      setProgressText('');
      setProgressHoursSpent('1.0');
      setProgressPhotos([]);
      setIsLogProgressModalOpen(false);

      if (onUpdated) onUpdated();
      toast.success(
        mySession ? 'Đã kết thúc ca làm & ghi nhận tiến độ' : 'Đã lưu nhật ký tiến độ',
        `Công việc của ${user?.name || 'bạn'} đã được ghi nhận vào hệ thống`
      );
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể lưu ghi nhận tiến độ');
    } finally {
      setSaving(false);
    }
  };

  // 5c-2. ACTION: Xóa bản ghi tiến độ (chỉ người tạo hoặc Admin)
  const handleDeleteProgressLog = async (logId: string) => {
    if (!job) return;
    const ok = await confirm(
      'Xóa bản ghi tiến độ',
      'Bạn có chắc chắn muốn xóa bản ghi nhật ký tiến độ này không? Giờ công đóng góp của bản ghi này sẽ được trừ lại.',
      { confirmText: 'Xác nhận xóa', cancelText: 'Hủy' }
    );
    if (!ok) return;

    try {
      await api.deleteFabricationProgressLog(job.id, logId);
      toast.success('Đã xóa', 'Bản ghi tiến độ đã được xóa thành công');
      await loadProgressLogs(job.id);

      // Tải lại phiếu để cập nhật actualHours
      const refreshed = await api.getFabricationOrder(job.id);
      if (refreshed) {
        setJob(refreshed);
        setActualHours(refreshed.actualHours || 0);
      }
      loadHistory(job.id);
      if (onUpdated) onUpdated();
    } catch (err: any) {
      console.error(err);
      toast.error('Không thể xóa', err.message || 'Lỗi khi xóa bản ghi tiến độ');
    }
  };

  // 5d. ACTION: Tạm dừng chế tạo (Pause)
  const handlePauseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    const finalReason = pauseReason === 'Lý do khác' ? (customPauseReason.trim() || 'Lý do khác') : pauseReason;

    setSaving(true);
    try {
      const updated = await api.updateFabricationOrder(job.id, {
        status: 'ON_HOLD',
        reason: finalReason,
      });

      setJob(updated);
      setStatus('ON_HOLD');
      setIsPauseModalOpen(false);
      setCustomPauseReason('');
      loadHistory(job.id);
      if (onUpdated) onUpdated(updated);
      toast.info('Đã tạm dừng công việc', `Lý do: ${finalReason}`);
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể tạm dừng công việc');
    } finally {
      setSaving(false);
    }
  };

  // 5e. ACTION: Tiếp tục thực hiện (Resume)
  const handleResumeWork = async () => {
    if (!job) return;
    setSaving(true);
    try {
      const updated = await api.updateFabricationOrder(job.id, {
        status: 'IN_PROGRESS',
      });

      setJob(updated);
      setStatus('IN_PROGRESS');
      loadHistory(job.id);
      if (onUpdated) onUpdated(updated);
      toast.success('Tiếp tục chế tạo', 'Đã chuyển phiếu về trạng thái Đang thực hiện');
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể tiếp tục công việc');
    } finally {
      setSaving(false);
    }
  };

  // 6. ACTION: Mở lại phiếu khi đã đóng (Admin)
  const handleReopenJob = async () => {
    const ok = await confirm(
      'Mở lại phiếu gia công',
      'Bạn có chắc chắn muốn mở lại phiếu gia công này không? Trạng thái sẽ được chuyển về Đang thực hiện.',
      { confirmText: 'Mở lại', cancelText: 'Hủy' }
    );
    if (!ok) return;

    setSaving(true);
    try {
      const updated = await api.updateFabricationOrder(job.id, {
        status: 'IN_PROGRESS',
      });
      setJob(updated);
      setStatus('IN_PROGRESS');
      loadHistory(job.id);
      if (onUpdated) onUpdated(updated);
      toast.info('Đã mở lại phiếu', 'Phiếu đã được chuyển về trạng thái Đang thực hiện');
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể mở lại phiếu');
    } finally {
      setSaving(false);
    }
  };

  // 7. ACTION: Xóa phiếu
  const handleDeleteJob = async () => {
    if (!job) return;
    const ok = await confirm(
      'Xóa phiếu gia công',
      `Bạn có chắc chắn muốn xóa vĩnh viễn phiếu "${job.orderCode} - ${job.title}"?`,
      {
        confirmText: 'Xóa vĩnh viễn',
        cancelText: 'Hủy',
        type: 'danger',
      }
    );
    if (!ok) return;

    setDeleting(true);
    try {
      await api.deleteFabricationOrder(job.id);
      toast.success('Đã xóa', 'Phiếu gia công đã được xóa thành công');
      if (onDeleted) onDeleted(job.id);
      if (onClose) onClose();
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể xóa phiếu gia công');
    } finally {
      setDeleting(false);
    }
  };

  // Handle uploading photos
  const handleImageFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    setUploadingImage(true);

    try {
      const uploadPromises = Array.from(files).map(async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('entityType', 'FabricationOrder');
        formData.append('entityId', job.id);
        const data = await api.uploadAttachment(formData);
        const uploadedUrl = data.fileUrl || data.url || (data.path ? `${API_BASE}${data.path}` : null);
        return {
          url: uploadedUrl,
          name: file.name,
          uploadedAt: new Date().toISOString(),
          size: file.size,
        };
      });

      const newUploaded = await Promise.all(uploadPromises);
      const validUploaded = newUploaded.filter((img) => img.url);
      const combined = [...resultImages, ...validUploaded];
      setResultImages(combined);

      // Persist directly
      await api.updateFabricationOrder(job.id, {
        resultImages: combined,
      });

      toast.success('Đã tải ảnh lên', `Tải thành công ${validUploaded.length} ảnh kết quả`);
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi tải ảnh', err.message || 'Không thể upload ảnh kết quả');
    } finally {
      setUploadingImage(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveImage = async (index: number) => {
    const ok = await confirm('Xóa ảnh minh chứng', 'Bạn có chắc muốn xóa ảnh kết quả này?');
    if (!ok) return;

    const updated = resultImages.filter((_, idx) => idx !== index);
    setResultImages(updated);
    try {
      await api.updateFabricationOrder(job.id, {
        resultImages: updated,
      });
      toast.info('Đã xóa ảnh', 'Ảnh minh chứng đã được gỡ');
    } catch (e) {
      console.error(e);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'FABRICATION': return 'Gia công cơ khí';
      case 'NEW_MAKING': return 'Chế tạo mới';
      case 'MODIFICATION': return 'Cải tiến kỹ thuật';
      case 'INSTALLATION': return 'Lắp đặt / Di dời';
      case 'INFRASTRUCTURE': return 'Cơ sở hạ tầng';
      default: return 'Khác';
    }
  };

  const getRatingLabel = (rating?: string) => {
    switch (rating) {
      case 'EXCELLENT':
        return '⭐ Xuất sắc (Vượt tiến độ / Chuẩn xác cao)';
      case 'GOOD':
        return '✅ Đạt chuẩn chất lượng kỹ thuật';
      case 'ACCEPTABLE':
        return '🆗 Chấp nhận được';
      case 'REWORK':
      case 'POOR':
        return '⚠️ Không đạt / Yêu cầu sửa chữa lại';
      default:
        return rating || 'Chưa đánh giá';
    }
  };

  const getAuditActionBadge = (action: string) => {
    switch (action) {
      case 'CREATE':
        return { text: 'Khởi tạo phiếu', className: 'border-primary/30 bg-primary/10 text-primary' };
      case 'START_WORK':
        return { text: 'Bắt đầu làm việc', className: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400' };
      case 'COMPLETE_WORK':
        return { text: 'Báo cáo hoàn thành', className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' };
      case 'PAUSE_WORK':
        return { text: 'Tạm dừng công việc', className: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400' };
      case 'RESUME_WORK':
        return { text: 'Tiếp tục thực hiện', className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' };
      case 'REASSIGN':
        return { text: 'Điều chuyển phân công', className: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400' };
      case 'ACCEPT_HANDOVER':
        return { text: 'Đạt nghiệm thu & Bàn giao', className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' };
      case 'REJECT_REWORK':
        return { text: 'Nghiệm thu không đạt (Sửa lại)', className: 'border-destructive/30 bg-destructive/10 text-destructive' };
      case 'REOPEN':
        return { text: 'Mở lại phiếu', className: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400' };
      case 'UPDATE':
      default:
        return { text: 'Cập nhật', className: 'border-border bg-muted text-muted-foreground' };
    }
  };

  const cleanResultNotes = (notes?: string | null): string => {
    if (!notes) return '';
    const blocks = notes.split(/(?=\[(?:🔄|⏸️?|▶️?|⚠️|✅)[^\]]+\])/g);
    const meaningfulParts: string[] = [];
    for (const block of blocks) {
      const trimmed = block.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('[🔄') || trimmed.startsWith('[⏸') || trimmed.startsWith('[▶') || trimmed.startsWith('[⚠️')) {
        continue;
      }
      if (trimmed.startsWith('[✅')) {
        const match = trimmed.match(/Ý kiến phân xưởng:\s*([^\n]+)/i);
        if (match && match[1] && match[1].trim() && match[1].trim() !== 'Đồng ý nghiệm thu & tiếp nhận bàn giao') {
          meaningfulParts.push(match[1].trim());
        }
        continue;
      }
      meaningfulParts.push(trimmed);
    }
    return meaningfulParts.join('\n\n').trim();
  };

  if (loading || !job) {
    return (
      <div className="flex-1 overflow-y-auto p-5">
        <DetailViewSkeleton />
      </div>
    );
  }

  return (
    <div className="work-order-detail-view flex h-full flex-1 flex-col overflow-hidden bg-background">
      {/* Hidden file inputs for Camera and File select */}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        ref={cameraInputRef}
        className="hidden"
        onChange={(e) => handleImageFiles(e.target.files)}
      />
      <input
        type="file"
        accept="image/*"
        multiple
        ref={fileInputRef}
        className="hidden"
        onChange={(e) => handleImageFiles(e.target.files)}
      />

      {/* Title Bar (Clean, synchronized with WorkOrderDetailHeader) */}
      <div className="no-print flex items-start justify-between gap-3 border-b border-border bg-card px-4 py-3.5 sm:px-6">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {job.orderCode}
            </Badge>
            <StatusBadge status={job.status} />
            <PriorityBadge priority={job.priority} />
          </div>
          <h2 className="m-0 break-words text-base font-bold leading-snug text-foreground sm:text-lg">
            {job.title}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleSave()}
            disabled={saving || deleting}
            className="h-8 gap-1.5 text-xs"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? 'Đang lưu...' : 'Lưu'}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handlePrint}
            className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            title="In phiếu gia công"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">In</span>
          </Button>

          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDeleteJob}
              disabled={deleting || saving}
              className="h-8 gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
              title="Xóa phiếu gia công này"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{deleting ? 'Đang xóa...' : 'Xóa'}</span>
            </Button>
          )}

          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              title="Đóng chi tiết"
              aria-label="Đóng"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Action Toolbar (Clean, synchronized with WorkOrderDetailHeader) */}
      <div className="no-print border-b border-border bg-card/60 px-4 py-2.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && status === 'ASSIGNED' && (
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              disabled={saving || deleting || sessionBusy}
              onClick={handleSessionStart}
            >
              {sessionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
              Bắt đầu
            </Button>
          )}

          {canEdit && status === 'IN_PROGRESS' && (
            <>
              {mySession ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1.5 bg-amber-600 text-white hover:bg-amber-700"
                    disabled={saving || deleting || sessionBusy}
                    onClick={() => {
                      setProgressContent('');
                      setProgressText('');
                      setProgressNotes('');
                      setProgressPhotos([]);
                      setIsLogProgressModalOpen(true);
                    }}
                  >
                    <Square className="h-3.5 w-3.5" /> Chốt ca
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving || deleting}
                    onClick={() => setIsPauseModalOpen(true)}
                    className="gap-1.5"
                  >
                    <Pause className="h-3.5 w-3.5" /> Tạm dừng
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1.5"
                    disabled={saving || deleting || sessionBusy}
                    onClick={handleSessionStart}
                  >
                    {sessionBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                    Bắt đầu
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving || deleting}
                    onClick={handleCompleteWork}
                    className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10 hover:text-primary"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {acceptanceRating === 'REWORK' ? 'Bàn giao lại' : 'Bàn giao'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={saving || deleting}
                    onClick={() => setIsPauseModalOpen(true)}
                    className="gap-1.5"
                  >
                    <Pause className="h-3.5 w-3.5" /> Tạm dừng
                  </Button>
                </>
              )}
            </>
          )}

          {canEdit && status === 'ON_HOLD' && (
            <Button
              type="button"
              size="sm"
              className="gap-1.5"
              disabled={saving || deleting}
              onClick={handleResumeWork}
            >
              <Play className="h-3.5 w-3.5" /> Tiếp tục
            </Button>
          )}

          {canAssign && ['ASSIGNED', 'IN_PROGRESS'].includes(status) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={saving || deleting}
              onClick={() => {
                setNewPrimaryTechId(job.assignedTechnicianId || selectedTechIds[0] || '');
                setNewSupporterIds(selectedTechIds.length > 1 ? selectedTechIds.slice(1) : []);
                setReassignNote('');
                setIsReassignModalOpen(true);
              }}
              className="gap-1.5"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" /> Đổi nhân sự
            </Button>
          )}

          {canClose && status === 'COMPLETED' && (
            <>
              <Button
                type="button"
                size="sm"
                className="gap-1.5"
                disabled={saving || deleting}
                onClick={() => {
                  setAcceptedByName(acceptedByName || user?.name || '');
                  setIsAcceptanceModalOpen(true);
                }}
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Nghiệm thu
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={saving || deleting}
                onClick={() => setIsRejectModalOpen(true)}
                className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <XOctagon className="h-3.5 w-3.5" /> Sửa lại
              </Button>
            </>
          )}

          {status === 'CLOSED' && (
            <div className="flex flex-1 flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-400">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  Phiếu gia công đã được <strong>Phân xưởng</strong> nghiệm thu và bàn giao hoàn tất. Thao tác đã khóa.
                </span>
              </div>
              {isAdmin && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReopenJob}
                  disabled={saving || deleting}
                  className="h-7 gap-1 text-xs"
                  title="Mở lại phiếu nếu có phát sinh"
                >
                  <RotateCcw className="h-3 w-3" /> Mở lại
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Scrollable Detail Container */}
      <div className="work-order-detail-container flex flex-1 flex-col gap-5 overflow-y-auto p-4 sm:gap-6 sm:p-6">
        {/* METADATA CARD (shadcn/ui) */}
        <Card className="no-print p-5 sm:p-6">
          <div className="mb-3 flex items-center gap-2 border-b border-border pb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Hammer className="h-4 w-4" />
            </div>
            <h3 className="m-0 text-base font-bold text-foreground">Thông tin phiếu gia công &amp; chế tạo</h3>
          </div>

          <dl className="divide-y divide-border text-sm">
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Mã phiếu gia công</dt>
              <dd className="font-mono font-bold text-primary sm:col-span-3">{job.orderCode}</dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Tên công việc / Sản phẩm</dt>
              <dd className="font-semibold text-foreground sm:col-span-3">{job.title}</dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Phân loại hình thức</dt>
              <dd className="font-semibold text-foreground sm:col-span-3">{getCategoryLabel(job.category)}</dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Trạng thái</dt>
              <dd className="flex flex-wrap items-center gap-2 sm:col-span-3">
                <StatusBadge status={job.status} />
                {job.acceptanceRating === 'REWORK' && job.status === 'IN_PROGRESS' && (
                  <Badge variant="outline" className="border-destructive/40 bg-destructive/10 text-xs font-bold text-destructive">
                    ⚠️ CẦN SỬA CHỮA LẠI THEO YÊU CẦU NGHIỆM THU
                  </Badge>
                )}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Mức độ ưu tiên</dt>
              <dd className="sm:col-span-3">
                <PriorityBadge priority={job.priority} />
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Bộ phận yêu cầu / Thụ hưởng</dt>
              <dd className="font-semibold text-foreground sm:col-span-3">
                {job.targetDepartment || 'Toàn phân xưởng'} {job.location && `— Vị trí: ${job.location}`}
              </dd>
            </div>
            {job.equipment && (
              <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
                <dt className="text-muted-foreground">Thiết bị liên quan</dt>
                <dd className="font-semibold text-foreground sm:col-span-3">
                  {job.equipment.code} - {job.equipment.name}
                </dd>
              </div>
            )}
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Người giao việc / Tạo phiếu</dt>
              <dd className="text-foreground sm:col-span-3">{job.creator?.name || 'Hệ thống'}</dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Người phụ trách</dt>
              <dd className="sm:col-span-3">
                {(() => {
                  const allTechNames: string[] = [];
                  const primaryName = job.assignedTechnician?.name || (selectedTechIds.length > 0 ? staffList.find(s => String(s.id) === String(selectedTechIds[0]))?.name : null);
                  if (primaryName) allTechNames.push(primaryName);

                  if (selectedTechIds.length > 1) {
                    selectedTechIds.slice(1).forEach(id => {
                      const sName = staffList.find(s => String(s.id) === String(id))?.name;
                      if (sName && !allTechNames.includes(sName)) {
                        allTechNames.push(sName);
                      }
                    });
                  }

                  if (allTechNames.length === 0) {
                    return <span className="text-muted-foreground">Chưa phân công</span>;
                  }

                  return (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {allTechNames.map((name, idx) => (
                        <Badge key={idx} variant="secondary" className="gap-1 font-semibold">
                          <User className="h-3 w-3 text-muted-foreground" /> {name}
                        </Badge>
                      ))}
                    </div>
                  );
                })()}
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Ngày tạo</dt>
              <dd className="text-foreground sm:col-span-3">{formatDateTimeDisplay(job.createdAt)}</dd>
            </div>
            {job.plannedEndDate && (
              <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
                <dt className="text-muted-foreground">Hạn hoàn thành kế hoạch</dt>
                <dd className="font-semibold text-foreground sm:col-span-3">{formatDateTimeDisplay(job.plannedEndDate)}</dd>
              </div>
            )}
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Thời gian thực hiện thực tế</dt>
              <dd className="flex flex-wrap items-center gap-4 text-foreground sm:col-span-3">
                <span>Bắt đầu: <strong>{formatDateTimeDisplay(actualStartDate)}</strong></span>
                <span>Hoàn thành: <strong>{formatDateTimeDisplay(actualEndDate)}</strong></span>
              </dd>
            </div>
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Giờ công thực tế</dt>
              <dd className="flex items-center gap-2.5 sm:col-span-3">
                <strong className="text-[15px] text-primary">{actualHours} giờ</strong>
                <span className="text-xs text-muted-foreground">(Dự kiến: {job.estimatedHours || 0}h)</span>
              </dd>
            </div>
            {job.specifications && (
              <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
                <dt className="text-muted-foreground">Quy cách kỹ thuật / Bản vẽ</dt>
                <dd className="font-semibold text-foreground sm:col-span-3">{job.specifications}</dd>
              </div>
            )}
            <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
              <dt className="text-muted-foreground">Mô tả yêu cầu</dt>
              <dd className="leading-relaxed text-foreground sm:col-span-3">{job.description}</dd>
            </div>
            {cleanResultNotes(resultNotes) && (
              <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-4 sm:gap-4">
                <dt className="text-muted-foreground">Ghi chú kết quả &amp; Nghiệm thu</dt>
                <dd className="whitespace-pre-wrap leading-relaxed text-foreground sm:col-span-3">
                  {cleanResultNotes(resultNotes)}
                </dd>
              </div>
            )}
          </dl>
        </Card>

        {/* BẢNG NHẬT KÝ TIẾN ĐỘ THỰC HIỆN CỦA TỪNG THÀNH VIÊN */}
        <FabricationProgressLogTable
          logs={progressLogs}
          loading={loadingProgressLogs}
          canEdit={canEdit && status !== 'CLOSED' && status !== 'CANCELLED'}
          currentUserId={user?.id}
          isAdmin={isAdmin}
          onOpenCreateModal={() => setIsLogProgressModalOpen(true)}
          onRefresh={() => loadProgressLogs(job.id)}
          onDeleteLog={handleDeleteProgressLog}
          onPreviewImage={(url) => setPreviewImage(url)}
        />

        {/* SECTION 2: VẬT TƯ & PHÔI THÔ SỬ DỤNG */}
        <Card id="record-materials-section" className="no-print p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Package className="h-4 w-4" />
              </div>
              <h3 className="m-0 text-base font-bold text-foreground">
                Vật tư phôi thô sử dụng thực tế
              </h3>
            </div>
            {status !== 'CLOSED' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddMaterial}
                className="gap-1 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm vật tư
              </Button>
            )}
          </div>

          {materials.length === 0 ? (
            <div className="rounded-lg bg-muted/50 p-6 text-center text-[13px] text-muted-foreground">
              Chưa ghi nhận vật tư phôi thô sử dụng. Bấm "Thêm vật tư" để kê khai.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-[40px] text-center">STT</TableHead>
                    <TableHead>Tên vật tư / Phôi thô</TableHead>
                    <TableHead className="w-[90px] text-center">SL</TableHead>
                    <TableHead className="w-[85px] text-center">ĐVT</TableHead>
                    <TableHead className="w-[130px] text-right">Đơn giá (đ)</TableHead>
                    <TableHead className="w-[130px] text-right">Thành tiền (đ)</TableHead>
                    {status !== 'CLOSED' && <TableHead className="w-[50px] text-center" />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {materials.map((m, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-center text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell>
                        <Input
                          type="text"
                          className="h-8 text-xs"
                          disabled={status === 'CLOSED'}
                          placeholder="VD: Thép tấm Inox 304 dày 3mm..."
                          value={m.materialName}
                          onChange={(e) => handleMaterialChange(idx, 'materialName', e.target.value)}
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <Input
                          type="number"
                          min="0.01"
                          step="any"
                          className="h-8 text-center text-xs"
                          disabled={status === 'CLOSED'}
                          value={m.quantity}
                          onChange={(e) => handleMaterialChange(idx, 'quantity', e.target.value)}
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <Input
                          type="text"
                          className="h-8 text-center text-xs"
                          disabled={status === 'CLOSED'}
                          placeholder="cái, kg..."
                          value={m.unit}
                          onChange={(e) => handleMaterialChange(idx, 'unit', e.target.value)}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Input
                          type="number"
                          min="0"
                          step="1000"
                          className="h-8 text-right text-xs"
                          disabled={status === 'CLOSED'}
                          value={m.unitPrice}
                          onChange={(e) => handleMaterialChange(idx, 'unitPrice', e.target.value)}
                        />
                      </TableCell>
                      <TableCell className="text-right font-semibold">
                        {((Number(m.quantity) || 0) * (Number(m.unitPrice) || 0)).toLocaleString('vi-VN')} đ
                      </TableCell>
                      {status !== 'CLOSED' && (
                        <TableCell className="text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => handleRemoveMaterial(idx)}
                            title="Xóa dòng"
                          >
                            <Trash2 size={14} />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/30">
                    <TableCell colSpan={status !== 'CLOSED' ? 5 : 4} className="p-2.5 text-right font-bold">
                      Tổng chi phí vật tư:
                    </TableCell>
                    <TableCell className="p-2.5 text-right text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      {totalMaterialCost.toLocaleString('vi-VN')} đ
                    </TableCell>
                    {status !== 'CLOSED' && <TableCell />}
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </Card>

        {/* SECTION 3: HÌNH ẢNH MINH CHỨNG KẾT QUẢ */}
        <Card className="no-print p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Camera className="h-4 w-4" />
              </div>
              <h3 className="m-0 text-base font-bold text-foreground">
                Hình ảnh minh chứng sản phẩm &amp; nghiệm thu ({resultImages.length})
              </h3>
            </div>
            {status !== 'CLOSED' && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setIsFabProductCameraOpen(true)}
                  disabled={uploadingImage}
                  className="gap-1 text-xs"
                >
                  <Camera className="h-3.5 w-3.5" /> Chụp ảnh
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingImage}
                  className="gap-1 text-xs"
                >
                  <Upload className="h-3.5 w-3.5" /> Tải ảnh lên
                </Button>
              </div>
            )}
          </div>

          {/* Camera Capture Modal for Product Images */}
          <CameraCaptureModal
            isOpen={isFabProductCameraOpen}
            onClose={() => setIsFabProductCameraOpen(false)}
            onCapture={(capturedFiles) => handleImageFiles(capturedFiles)}
            title="Chụp ảnh minh chứng sản phẩm & nghiệm thu"
          />

          {resultImages.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-6 text-center text-[13px] text-muted-foreground">
              Chưa có hình ảnh minh chứng sản phẩm. Dùng nút &quot;Chụp ảnh&quot; hoặc &quot;Tải ảnh lên&quot; để cập nhật.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
              {resultImages.map((img, idx) => (
                <div
                  key={idx}
                  className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-black"
                >
                  <img
                    src={img.url}
                    alt={img.name || `Ảnh ${idx + 1}`}
                    className="h-full w-full cursor-pointer object-cover transition-transform group-hover:scale-105"
                    onClick={() => setPreviewImage(img.url)}
                  />
                  <div className="absolute right-1.5 top-1.5 flex gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="secondary"
                      onClick={() => setPreviewImage(img.url)}
                      className="h-6 w-6 bg-black/65 text-white hover:bg-black/80"
                      title="Xem phóng to"
                    >
                      <ZoomIn className="h-3 w-3" />
                    </Button>
                    {status !== 'CLOSED' && (
                      <Button
                        type="button"
                        size="icon"
                        variant="destructive"
                        onClick={() => handleRemoveImage(idx)}
                        className="h-6 w-6"
                        title="Xóa ảnh"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* SECTION 4: AUDIT TRAIL / TIMELINE (CMMS Standard) */}
        <Card className="no-print p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <History className="h-4 w-4" />
              </div>
              <h3 className="m-0 text-base font-bold text-foreground">
                Lịch sử thao tác &amp; Nhật ký tiến trình (Audit Trail)
              </h3>
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => loadHistory(job.id)}
              disabled={loadingHistory}
              title="Làm mới lịch sử"
              className="h-8 w-8"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
            </Button>
          </div>

          {loadingHistory ? (
            <div className="py-5 text-center text-muted-foreground">
              <Loader2 className="mx-auto h-5 w-5 animate-spin text-primary" />
            </div>
          ) : history.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-5 text-center text-[13px] text-muted-foreground">
              Chưa có bản ghi lịch sử thao tác nào.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {history.map((hItem) => {
                const bStyle = getAuditActionBadge(hItem.action);
                return (
                  <div
                    key={hItem.id}
                    className="flex flex-col gap-1.5 rounded-lg border border-border bg-card px-4 py-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={cn('text-[11px] font-bold', bStyle.className)}>
                          {bStyle.text}
                        </Badge>
                        <strong className="text-[13px] text-foreground">
                          {hItem.actedBy?.name || hItem.performedBy?.name || 'Hệ thống'}
                        </strong>
                      </div>
                      <span className="text-[11.5px] text-muted-foreground">
                        {formatDateTimeDisplay(hItem.createdAt)}
                      </span>
                    </div>
                    {(hItem.comment || hItem.reason || hItem.note) && (
                      <div className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                        {hItem.comment && <div className="font-medium text-foreground/90">{hItem.comment}</div>}
                        {hItem.reason && (
                          <div className={cn(hItem.comment && 'mt-0.5')}>Lý do: {hItem.reason}</div>
                        )}
                        {!hItem.comment && !hItem.reason && hItem.note && <div>{hItem.note}</div>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* ── MODALS (ALIGNED WITH WORKORDER ACCEPTANCE FLOW) ── */}



      {/* 0b. Modal Ghi nhận tiến độ gia công & chế tạo theo người đăng nhập */}
      {isLogProgressModalOpen && (
        <Modal
          isOpen={isLogProgressModalOpen}
          onClose={() => setIsLogProgressModalOpen(false)}
          title={mySession ? `Ghi nhận tiến độ & Kết thúc ca làm: ${job.orderCode}` : `Ghi nhận phần việc & tiến độ: ${job.orderCode}`}
          maxWidth="620px"
        >
          <form onSubmit={handleLogProgressSubmit} className="flex flex-col gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Nội dung phần việc bạn đã làm *</Label>
              <Textarea
                rows={3}
                required
                placeholder="VD: Cắt phôi inox 304 theo bản vẽ, tiện 2 đầu ren trục phi 40, kiểm tra dung sai khớp nối..."
                value={progressContent}
                onChange={(e) => setProgressContent(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Ước tính tiến độ đạt được</Label>
              <Input
                type="text"
                placeholder="VD: 70%, Đã xong tiện ren trục, 80%..."
                value={progressText}
                onChange={(e) => setProgressText(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Lưu ý kỹ thuật hoặc khó khăn (Tùy chọn)</Label>
              <Input
                type="text"
                placeholder="Ghi chú về dung sai, thông số đo hoặc lưu ý cho đồng đội..."
                value={progressNotes}
                onChange={(e) => setProgressNotes(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="flex items-center gap-2 text-xs font-semibold">
                <Camera size={16} className="text-primary" /> Đính kèm ảnh minh chứng (Tùy chọn)
              </Label>

              {/* Hidden file inputs for direct camera and file picker */}
              <input
                ref={modalCameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handleAddPhotos(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={modalFileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleAddPhotos(e.target.files);
                  e.target.value = '';
                }}
              />

              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsProgressCameraOpen(true)}
                  className="gap-2 border-primary/50 bg-primary/5 font-semibold text-primary hover:bg-primary/10"
                >
                  <Camera className="h-4 w-4" /> Chụp ảnh
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => modalFileInputRef.current?.click()}
                  className="gap-2"
                >
                  <Upload className="h-4 w-4" /> Chọn ảnh
                </Button>

                {progressPhotos.length > 0 && (
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Đã có {progressPhotos.length} ảnh đính kèm
                  </span>
                )}
              </div>

              {/* Danh sách ảnh đã chụp/chọn kèm xem trước và nút xóa */}
              {progressPhotos.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {progressPhotos.map((file, idx) => {
                    const previewUrl = URL.createObjectURL(file);
                    return (
                      <div
                        key={idx}
                        className="relative h-[72px] w-[72px] overflow-hidden rounded-lg border border-border shadow-sm"
                      >
                        <img
                          src={previewUrl}
                          alt={`ảnh ${idx + 1}`}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(idx)}
                          className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black/90"
                          title="Xóa ảnh này"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-1 flex justify-end gap-2 border-t border-border pt-3.5">
              <Button type="button" variant="outline" onClick={() => setIsLogProgressModalOpen(false)}>Hủy</Button>
              <Button type="submit" disabled={saving || !progressContent.trim()}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : mySession ? 'Lưu & Chốt ca' : 'Lưu'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Camera Capture Modal for Progress Photos */}
      <CameraCaptureModal
        isOpen={isProgressCameraOpen}
        onClose={() => setIsProgressCameraOpen(false)}
        onCapture={(capturedFiles) => setProgressPhotos((prev) => [...prev, ...capturedFiles])}
        title="Chụp ảnh minh chứng tiến độ công việc"
      />

      {/* 0b-2. Modal Webcam Chụp ảnh */}
      {showWebcamModal && (
        <Modal
          isOpen={showWebcamModal}
          onClose={closeWebcam}
          title="Máy ảnh trực tiếp"
          maxWidth="560px"
        >
          <div className="flex flex-col items-center gap-4">
            <div className="flex max-h-[380px] w-full items-center justify-center overflow-hidden rounded-lg bg-black">
              <video
                ref={webcamVideoRef}
                autoPlay
                playsInline
                muted
                className="h-auto max-h-[380px] w-full object-contain"
              />
            </div>

            <div className="flex w-full justify-center gap-3">
              <Button type="button" variant="outline" onClick={closeWebcam}>
                Đóng
              </Button>
              <Button type="button" onClick={handleCaptureWebcam} className="gap-2 px-6 font-bold">
                <Camera className="h-4 w-4" /> Chụp ngay
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 0c. Modal Xác nhận Tạm dừng chế tạo */}
      {isPauseModalOpen && (
        <Modal
          isOpen={isPauseModalOpen}
          onClose={() => setIsPauseModalOpen(false)}
          title={`Tạm dừng công việc: ${job.orderCode}`}
          maxWidth="520px"
        >
          <form onSubmit={handlePauseSubmit} className="flex flex-col gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Lý do tạm dừng *</Label>
              <select
                className={selectClassName}
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
              >
                <option value="Chờ vật tư / phôi thô">Chờ vật tư / phôi thô</option>
                <option value="Chờ máy gia công (máy tiện/phay bận)">Chờ máy gia công (máy tiện/phay bận)</option>
                <option value="Chờ bản vẽ / duyệt quy cách kỹ thuật">Chờ bản vẽ / duyệt quy cách kỹ thuật</option>
                <option value="Chờ phân xưởng bàn giao mặt bằng/thiết bị">Chờ phân xưởng bàn giao mặt bằng/thiết bị</option>
                <option value="Hết ca làm việc">Hết ca làm việc</option>
                <option value="Lý do khác">Lý do khác</option>
              </select>
            </div>

            {pauseReason === 'Lý do khác' && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Chi tiết lý do khác *</Label>
                <Input
                  type="text"
                  required
                  placeholder="Ghi rõ lý do tạm dừng chi tiết..."
                  value={customPauseReason}
                  onChange={(e) => setCustomPauseReason(e.target.value)}
                />
              </div>
            )}

            <div className="mt-1 flex justify-end gap-2 border-t border-border pt-3.5">
              <Button type="button" variant="outline" onClick={() => setIsPauseModalOpen(false)}>Hủy</Button>
              <Button type="submit" disabled={saving} className="bg-amber-600 text-white hover:bg-amber-700">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 0d. Modal Phân công lại nhân sự phụ trách (Hỗ trợ nhiều người cùng làm) */}
      {isReassignModalOpen && (
        <Modal
          isOpen={isReassignModalOpen}
          onClose={() => setIsReassignModalOpen(false)}
          title={`Phân công nhân sự: ${job.orderCode}`}
          maxWidth="600px"
        >
          <form onSubmit={handleReassignSubmit} className="flex flex-col gap-4">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <Label className="flex items-center gap-1.5 text-xs font-bold">
                  <Users className="h-3.5 w-3.5 text-primary" /> Nhân sự thực hiện *
                </Label>
                <div className="flex items-center gap-2">
                  {([newPrimaryTechId, ...newSupporterIds].filter(Boolean)).length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => {
                        setNewPrimaryTechId('');
                        setNewSupporterIds([]);
                      }}
                    >
                      Bỏ chọn ({([newPrimaryTechId, ...newSupporterIds].filter(Boolean)).length})
                    </Button>
                  )}
                </div>
              </div>

              {/* Selected Badges */}
              <div className="mb-2.5 flex min-h-[36px] flex-wrap gap-1.5 rounded-md border border-border bg-card px-2 py-1.5">
                {([newPrimaryTechId, ...newSupporterIds].filter(Boolean)).length === 0 ? (
                  <span className="self-center text-xs italic text-muted-foreground">
                    Chưa chọn nhân sự
                  </span>
                ) : (
                  [newPrimaryTechId, ...newSupporterIds].filter(Boolean).map((tId, idx) => {
                    const staff = staffList.find((s) => String(s.id) === String(tId));
                    const isPrimary = idx === 0;
                    return (
                      <Badge
                        key={tId}
                        variant="outline"
                        className={cn(
                          'gap-1.5 px-2 py-0.5 text-xs font-semibold',
                          isPrimary
                            ? 'border-primary/40 bg-primary/10 text-primary'
                            : 'border-border bg-muted text-foreground'
                        )}
                      >
                        {staff ? staff.name : tId}
                        {isPrimary && <span className="text-[10px] font-bold">(Chính)</span>}
                        <button
                          type="button"
                          onClick={() => {
                            if (isPrimary) {
                              if (newSupporterIds.length > 0) {
                                setNewPrimaryTechId(newSupporterIds[0]);
                                setNewSupporterIds(newSupporterIds.slice(1));
                              } else {
                                setNewPrimaryTechId('');
                              }
                            } else {
                              setNewSupporterIds(newSupporterIds.filter((id) => id !== tId));
                            }
                          }}
                          className="ml-0.5 inline-flex text-muted-foreground hover:text-foreground"
                          title="Bỏ chọn"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })
                )}
              </div>

              {/* Staff check-tags list */}
              <div className="flex max-h-[160px] flex-wrap gap-1.5 overflow-y-auto rounded-md border border-border bg-muted/40 p-1.5">
                {staffList.map((s) => {
                  const staffId = String(s.id);
                  const isPrimary = staffId === String(newPrimaryTechId);
                  const isSupporter = newSupporterIds.map(String).includes(staffId);
                  const isSelected = isPrimary || isSupporter;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        if (isPrimary) {
                          if (newSupporterIds.length > 0) {
                            setNewPrimaryTechId(newSupporterIds[0]);
                            setNewSupporterIds(newSupporterIds.slice(1));
                          } else {
                            setNewPrimaryTechId('');
                          }
                        } else if (isSupporter) {
                          setNewSupporterIds(newSupporterIds.filter((id) => String(id) !== staffId));
                        } else {
                          if (!newPrimaryTechId) {
                            setNewPrimaryTechId(staffId);
                          } else {
                            setNewSupporterIds([...newSupporterIds, staffId]);
                          }
                        }
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors',
                        isSelected
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-card text-foreground hover:bg-muted'
                      )}
                    >
                      {isSelected ? <Check className="h-3 w-3 text-primary" /> : <Plus className="h-3 w-3 text-muted-foreground" />}
                      <span>{s.name}</span>
                      {s.specialty && (
                        <span className="text-[10.5px] opacity-75">
                          ({s.specialty})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Ghi chú / Lý do điều chỉnh nhân sự</Label>
              <Textarea
                rows={2}
                placeholder="Ghi chú thêm về phân công công việc (nếu có)..."
                value={reassignNote}
                onChange={(e) => setReassignNote(e.target.value)}
              />
            </div>

            <div className="mt-1 flex justify-end gap-2 border-t border-border pt-3.5">
              <Button type="button" variant="outline" onClick={() => setIsReassignModalOpen(false)}>Hủy</Button>
              <Button
                type="submit"
                disabled={saving || (!newPrimaryTechId && newSupporterIds.length === 0)}
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 1. Modal Biên bản Nghiệm thu Bàn giao (Phân xưởng) */}
      {isAcceptanceModalOpen && (
        <Modal
          isOpen={isAcceptanceModalOpen}
          onClose={() => setIsAcceptanceModalOpen(false)}
          title={`Nghiệm thu bàn giao: ${job.orderCode}`}
          maxWidth="540px"
        >
          <form onSubmit={handleWorkshopAcceptSubmit} className="flex flex-col gap-3.5">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Quy cách &amp; kích thước bản vẽ *</Label>
              <select
                className={selectClassName}
                value={testRunResult}
                onChange={(e) => setTestRunResult(e.target.value)}
              >
                <option value="Đúng bản vẽ & quy cách kỹ thuật, dung sai chuẩn xác">Đúng bản vẽ &amp; dung sai chuẩn</option>
                <option value="Đạt tiêu chuẩn sử dụng thực tế, dung sai trong mức cho phép">Đạt chuẩn sử dụng thực tế</option>
                <option value="Đạt mức cơ bản, cần theo dõi thêm trong quá trình vận hành">Đạt cơ bản, cần theo dõi thêm</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Mài nhẵn bavia &amp; vệ sinh 5S *</Label>
              <select
                className={selectClassName}
                value={cleanlinessResult}
                onChange={(e) => setCleanlinessResult(e.target.value)}
              >
                <option value="Bề mặt mài nhẵn bavia, đã xử lý sơn/chống rỉ, đạt tiêu chuẩn 5S">Mài nhẵn bavia, đạt chuẩn 5S</option>
                <option value="Đã mài nhẵn sơ bộ, khu vực lắp đặt sạch sẽ không rơi vãi phôi thừa">Mài nhẵn sơ bộ, khu vực sạch</option>
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Đánh giá xếp loại *</Label>
                <select
                  className={selectClassName}
                  value={acceptanceRating}
                  onChange={(e) => setAcceptanceRating(e.target.value)}
                >
                  <option value="EXCELLENT">⭐ Xuất sắc</option>
                  <option value="GOOD">✅ Đạt chuẩn</option>
                  <option value="ACCEPTABLE">🆗 Chấp nhận được</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Người tiếp nhận *</Label>
                <Input
                  type="text"
                  required
                  placeholder="Họ tên người nhận..."
                  value={acceptedByName}
                  onChange={(e) => setAcceptedByName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Nhận xét của bên tiếp nhận *</Label>
              <Textarea
                rows={3}
                required
                placeholder="Nhập nhận xét nghiệm thu..."
                value={workshopComment}
                onChange={(e) => setWorkshopComment(e.target.value)}
              />
            </div>

            <div className="mt-1 flex justify-end gap-2 border-t border-border pt-3.5">
              <Button type="button" variant="outline" onClick={() => setIsAcceptanceModalOpen(false)}>
                Hủy
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  setIsAcceptanceModalOpen(false);
                  setIsRejectModalOpen(true);
                }}
              >
                Làm lại
              </Button>
              <Button type="submit" disabled={saving} className="bg-emerald-600 text-white hover:bg-emerald-700">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 2. Modal Yêu cầu xử lý lại */}
      {isRejectModalOpen && (
        <Modal
          isOpen={isRejectModalOpen}
          onClose={() => setIsRejectModalOpen(false)}
          title="Yêu cầu xử lý lại"
          maxWidth="480px"
        >
          <form onSubmit={handleRejectReworkSubmit} className="flex flex-col gap-3.5">
            <div className="space-y-1">
              <Label className="text-xs font-bold text-destructive">Lý do yêu cầu xử lý lại *</Label>
              <Textarea
                rows={3}
                required
                placeholder="Nhập lỗi cần khắc phục..."
                value={reworkReason}
                onChange={(e) => setReworkReason(e.target.value)}
              />
            </div>

            <div className="mt-1 flex justify-end gap-2 border-t border-border pt-3.5">
              <Button type="button" variant="outline" onClick={() => setIsRejectModalOpen(false)}>Hủy</Button>
              <Button type="submit" variant="destructive" disabled={saving || !reworkReason.trim()}>
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 3. Modal Xem ảnh phóng to */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[1050] flex items-center justify-center bg-black/85 p-5"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-[90vw]"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              size="icon"
              variant="secondary"
              onClick={() => setPreviewImage(null)}
              className="absolute right-2.5 top-2.5 z-10 h-8 w-8 rounded-full bg-black/65 text-white hover:bg-black/85"
              title="Đóng xem ảnh"
            >
              <X className="h-4 w-4" />
            </Button>
            <img
              src={previewImage}
              alt="Phóng to ảnh kết quả"
              className="block max-h-[85vh] max-w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}

      {/* 4. PRINTABLE REPORT SHEET (Khổ A4 chuẩn CMMS Dược Khoa) */}
      <div
        className="print-only"
        style={{
          display: 'none',
          padding: '20px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          color: '#000000',
        }}
      >
        <div style={{ textAlign: 'center', borderBottom: '2px solid #000', paddingBottom: '12px', marginBottom: '20px' }}>
          <h2 style={{ margin: 0, fontSize: '18px', textTransform: 'uppercase' }}>
            CÔNG TY CỔ PHẦN DƯỢC KHOA
          </h2>
          <p style={{ margin: '4px 0', fontSize: '13px' }}>PHÒNG KỸ THUẬT & CƠ ĐIỆN</p>
          <h1 style={{ margin: '14px 0 6px 0', fontSize: '20px', textTransform: 'uppercase', fontWeight: 800 }}>
            PHIẾU BÁO CÁO GIA CÔNG & CHẾ TẠO THIẾT BỊ
          </h1>
          <p style={{ margin: 0, fontSize: '12.5px' }}>Mã phiếu: <strong>{job.orderCode}</strong> | Ngày in: {new Date().toLocaleDateString('vi-VN')}</p>
        </div>

        <table style={{ width: '100%', marginBottom: '16px', fontSize: '13px', borderCollapse: 'collapse' }}>
          <tbody>
            <tr>
              <td style={{ padding: '4px 0', width: '22%' }}><strong>Tên công việc / Sản phẩm:</strong></td>
              <td style={{ padding: '4px 0', width: '78%' }}>{job.title}</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}><strong>Hình thức phân loại:</strong></td>
              <td>{getCategoryLabel(job.category)}</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}><strong>Bộ phận thụ hưởng / Vị trí:</strong></td>
              <td>{job.targetDepartment || 'Toàn xưởng'} (Vị trí: {job.location || '---'})</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}><strong>Mô tả yêu cầu:</strong></td>
              <td>{job.description}</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}><strong>Quy cách kỹ thuật:</strong></td>
              <td>{job.specifications || '---'}</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}><strong>Thời gian thực hiện:</strong></td>
              <td>
                Bắt đầu: {formatDateTimeDisplay(actualStartDate)} — Kết thúc: {formatDateTimeDisplay(actualEndDate)}
              </td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}><strong>Giờ công thực tế:</strong></td>
              <td><strong>{actualHours} giờ</strong></td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}><strong>Ghi chú kết quả:</strong></td>
              <td>{cleanResultNotes(resultNotes) || 'Đã hoàn thành theo quy cách'}</td>
            </tr>
            <tr>
              <td style={{ padding: '4px 0' }}><strong>Đánh giá nghiệm thu:</strong></td>
              <td>
                <strong>{getRatingLabel(job.acceptanceRating || acceptanceRating)}</strong>
                {acceptedByName && ` — Bàn giao cho: ${acceptedByName}`}
                {job.acceptedAt && ` (Ngày: ${formatDateTimeDisplay(job.acceptedAt)})`}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Bảng vật tư */}
        <h3 style={{ fontSize: '14px', textTransform: 'uppercase', marginBottom: '8px', borderBottom: '1px solid #000', paddingBottom: '4px' }}>
          Vật tư phôi thô sử dụng thực tế
        </h3>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginBottom: '20px' }} border={1}>
          <thead>
            <tr className="bg-muted">
              <th style={{ padding: '6px' }}>STT</th>
              <th style={{ padding: '6px', textAlign: 'left' }}>Tên vật tư / Phôi thô</th>
              <th style={{ padding: '6px', textAlign: 'center' }}>Số lượng</th>
              <th style={{ padding: '6px', textAlign: 'center' }}>ĐVT</th>
              <th style={{ padding: '6px', textAlign: 'right' }}>Đơn giá (đ)</th>
              <th style={{ padding: '6px', textAlign: 'right' }}>Thành tiền (đ)</th>
            </tr>
          </thead>
          <tbody>
            {materials.map((m, idx) => (
              <tr key={idx}>
                <td style={{ padding: '6px', textAlign: 'center' }}>{idx + 1}</td>
                <td style={{ padding: '6px' }}>{m.materialName}</td>
                <td style={{ padding: '6px', textAlign: 'center' }}>{m.quantity}</td>
                <td style={{ padding: '6px', textAlign: 'center' }}>{m.unit}</td>
                <td style={{ padding: '6px', textAlign: 'right' }}>{Number(m.unitPrice || 0).toLocaleString('vi-VN')}</td>
                <td style={{ padding: '6px', textAlign: 'right' }}>
                  {((Number(m.quantity) || 0) * (Number(m.unitPrice) || 0)).toLocaleString('vi-VN')}
                </td>
              </tr>
            ))}
            <tr>
              <td colSpan={5} style={{ padding: '6px', textAlign: 'right', fontWeight: 700 }}>Tổng cộng chi phí vật tư:</td>
              <td style={{ padding: '6px', textAlign: 'right', fontWeight: 700 }}>{totalMaterialCost.toLocaleString('vi-VN')} đ</td>
            </tr>
          </tbody>
        </table>

        {/* Hình ảnh minh chứng kết quả */}
        {resultImages.length > 0 && (
          <div style={{ marginBottom: '20px', pageBreakInside: 'avoid' }}>
            <h3 style={{ fontSize: '14px', textTransform: 'uppercase', marginBottom: '8px', borderBottom: '1px solid #000', paddingBottom: '4px' }}>
              Hình ảnh minh chứng sản phẩm hoàn thành
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              {resultImages.map((img, idx) => (
                <div key={idx} style={{ width: '150px', border: '1px solid #ccc', borderRadius: '4px', overflow: 'hidden', textAlign: 'center' }}>
                  <img src={img.url} alt={img.name || `Ảnh ${idx + 1}`} style={{ width: '100%', height: '110px', objectFit: 'cover' }} />
                  <div style={{ fontSize: '10px', color: '#555', padding: '3px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {img.name || `Ảnh ${idx + 1}`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Chữ ký xác nhận */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', textAlign: 'center', marginTop: '30px', pageBreakInside: 'avoid' }}>
          <div>
            <strong>NGƯỜI GIAO VIỆC</strong>
            <p style={{ fontSize: '11px', color: '#666', margin: '4px 0 50px 0' }}>(Ký và ghi rõ họ tên)</p>
            <p style={{ margin: 0, fontWeight: 600 }}>{job.creator?.name || ''}</p>
          </div>
          <div>
            <strong>NGƯỜI THỰC HIỆN</strong>
            <p style={{ fontSize: '11px', color: '#666', margin: '4px 0 50px 0' }}>(Ký và ghi rõ họ tên)</p>
            <p style={{ margin: 0, fontWeight: 600 }}>{selectedTechIds.map(id => staffList.find(s => String(s.id) === String(id))?.name).filter(Boolean).join(', ')}</p>
          </div>
          <div>
            <strong>NGHIỆM THU TIẾP NHẬN</strong>
            <p style={{ fontSize: '11px', color: '#666', margin: '4px 0 50px 0' }}>(Ký và ghi rõ họ tên)</p>
            <p style={{ margin: 0, fontWeight: 600 }}>{acceptedByName || ''}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FabricationDetailView;
