import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Loader2,
  Calendar,
  Building2,
  MapPin,
  FileText,
  ExternalLink,
  Download,
  Eye,
  Plus,
  Pencil,
  Send,
  Trash2,
  Paperclip,
  History,
  Link2,
  AlertTriangle,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { useToast, useConfirmDialog } from '@/components/common/Toast';
import { usePermissions } from '@/hooks/usePermissions';
import { api } from '@/services/api';
import {
  CalibrationAssetItem,
  CalibrationAttachment,
  CALIBRATION_TYPE_LABELS,
  MEASUREMENT_GROUP_LABELS,
  MEASUREMENT_GROUP_BADGE_CLASSES,
  ASSET_STATUS_LABELS,
  ASSET_STATUS_BADGE_CLASSES,
  RESULT_STATUS_LABELS,
  RESULT_STATUS_BADGE_CLASSES,
  DUE_STATUS_LABELS,
  DUE_STATUS_BADGE_CLASSES,
  formatVnDate,
} from './calibration.constants';

interface CalibrationDetailModalProps {
  assetId: string | null;
  onClose: () => void;
  onEdit: (asset: CalibrationAssetItem) => void;
  onAddRecord: (asset: CalibrationAssetItem) => void;
  onSendToPartner: (asset: CalibrationAssetItem) => void;
  onChanged: () => void;
}

export const CalibrationDetailModal: React.FC<CalibrationDetailModalProps> = ({
  assetId,
  onClose,
  onEdit,
  onAddRecord,
  onSendToPartner,
  onChanged,
}) => {
  const toast = useToast();
  const { confirm } = useConfirmDialog();
  const { can } = usePermissions();

  const [detail, setDetail] = useState<CalibrationAssetItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploadingRecordId, setUploadingRecordId] = useState<string | null>(null);
  const [openingAttId, setOpeningAttId] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!assetId) return;
    setLoading(true);
    try {
      const res = await api.getCalibrationAsset(assetId);
      setDetail(res);
    } catch (err: any) {
      toast.error('Lỗi tải chi tiết', err?.message || 'Không thể tải thông tin thiết bị');
      onClose();
    } finally {
      setLoading(false);
    }
  }, [assetId, toast, onClose]);

  useEffect(() => {
    if (assetId) {
      void loadDetail();
    } else {
      setDetail(null);
    }
  }, [assetId, loadDetail]);

  const handleOpenAttachment = async (att: CalibrationAttachment, download = false) => {
    setOpeningAttId(att.id);
    try {
      const blob = await api.fetchAttachmentBlob(att.id, download ? 'download' : 'view');
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement('a');
        a.href = url;
        a.download = att.originalName || 'phieu-kiem-dinh';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    } catch (err: any) {
      toast.error('Không mở được tệp', err?.message || 'Lỗi tải tệp đính kèm');
    } finally {
      setOpeningAttId(null);
    }
  };

  const handleQuickUpload = async (recordId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.warning('Tệp quá lớn', 'Kích thước tệp vượt quá giới hạn 10MB.');
      return;
    }
    setUploadingRecordId(recordId);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', 'CalibrationRecord');
      formData.append('entityId', recordId);
      formData.append('description', 'Phiếu kết quả kiểm định/hiệu chuẩn');
      await api.uploadAttachment(formData);
      toast.success('Đã tải lên', `Đã đính kèm "${file.name}".`);
      await loadDetail();
      onChanged();
    } catch (err: any) {
      toast.error('Tải lên thất bại', err?.message || 'Không thể tải lên tệp đính kèm');
    } finally {
      setUploadingRecordId(null);
    }
  };

  const handleDeleteAttachment = async (att: CalibrationAttachment) => {
    const ok = await confirm(
      'Xóa tệp đính kèm',
      `Bạn có chắc chắn muốn xóa tệp "${att.originalName}"?`,
      { confirmText: 'Xóa', type: 'danger' },
    );
    if (!ok) return;
    try {
      await api.deleteAttachment(att.id);
      toast.success('Đã xóa tệp', `Đã xóa "${att.originalName}".`);
      await loadDetail();
      onChanged();
    } catch (err: any) {
      toast.error('Xóa thất bại', err?.message || 'Không thể xóa tệp');
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    const ok = await confirm(
      'Xóa bản ghi kết quả',
      'Xóa bản ghi này sẽ tính lại ngày kiểm định gần nhất và ngày đến hạn của thiết bị. Bạn chắc chắn muốn xóa?',
      { confirmText: 'Xóa', type: 'danger' },
    );
    if (!ok) return;
    try {
      await api.deleteCalibrationRecord(recordId);
      toast.success('Đã xóa bản ghi', 'Đã cập nhật lại lịch kiểm định của thiết bị.');
      await loadDetail();
      onChanged();
    } catch (err: any) {
      toast.error('Xóa thất bại', err?.message || 'Không thể xóa bản ghi');
    }
  };

  const canEdit = can('calibration:edit');
  const canRecord = can('calibration:record');
  const canDelete = can('calibration:delete');

  return (
    <Dialog open={Boolean(assetId)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        {loading || !detail ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="text-sm">Đang tải hồ sơ kiểm định...</span>
          </div>
        ) : (
          <div className="space-y-5">
            <DialogHeader className="space-y-2 pr-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono font-semibold text-xs">
                  {detail.code}
                </Badge>
                {detail.internalCode ? (
                  <Badge variant="secondary" className="font-mono text-xs">
                    {detail.internalCode}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-xs border-amber-300 bg-amber-50 text-amber-800 gap-1">
                    <AlertTriangle className="h-3 w-3" /> Chưa có mã nội bộ
                  </Badge>
                )}
                <Badge variant="outline" className={`text-xs ${ASSET_STATUS_BADGE_CLASSES[detail.status]}`}>
                  {ASSET_STATUS_LABELS[detail.status]}
                </Badge>
                <Badge variant="outline" className={`text-xs ${DUE_STATUS_BADGE_CLASSES[detail.dueStatus]}`}>
                  {DUE_STATUS_LABELS[detail.dueStatus]}
                  {detail.daysRemaining !== null && detail.dueStatus !== 'UNSCHEDULED'
                    ? detail.daysRemaining < 0
                      ? ` (${Math.abs(detail.daysRemaining)} ngày)`
                      : ` (còn ${detail.daysRemaining} ngày)`
                    : ''}
                </Badge>
              </div>
              <DialogTitle className="text-lg font-bold leading-snug">
                {detail.name}
              </DialogTitle>
            </DialogHeader>

            {/* Quick actions */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
              {canRecord && (
                <Button size="sm" onClick={() => onAddRecord(detail)} className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" /> Ghi nhận kết quả mới
                </Button>
              )}
              {canEdit && detail.status !== 'SENT_TO_PARTNER' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onSendToPartner(detail)}
                  className="gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" /> Đánh dấu gửi đối tác
                </Button>
              )}
              {canEdit && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onEdit(detail)}
                  className="gap-1.5"
                >
                  <Pencil className="h-3.5 w-3.5" /> Chỉnh sửa
                </Button>
              )}
            </div>

            {/* Metadata grid */}
            <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="text-muted-foreground flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" /> Bộ phận quản lý
                </div>
                <div className="font-semibold text-foreground">{detail.department}</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> Vị trí (Location)
                </div>
                <div className="font-medium text-foreground">{detail.location || '—'}</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-muted-foreground">Phân loại & Nhóm đo lường</div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <Badge variant="secondary" className="text-[11px]">
                    {CALIBRATION_TYPE_LABELS[detail.calibrationType]}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={`text-[11px] ${MEASUREMENT_GROUP_BADGE_CLASSES[detail.measurementGroup]}`}
                  >
                    {MEASUREMENT_GROUP_LABELS[detail.measurementGroup]}
                  </Badge>
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-muted-foreground">Bộ phận / Chỉ tiêu hiệu chuẩn</div>
                <div className="font-medium text-foreground">{detail.indicator}</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> Ngày HC/KĐ gần nhất
                </div>
                <div className="font-medium text-foreground">
                  {formatVnDate(detail.lastCalibrationDate)}
                  {detail.cycleMonths ? ` (Chu kỳ ${detail.cycleMonths} tháng)` : ''}
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> Ngày đến hạn tiếp theo
                </div>
                <div className="font-semibold text-foreground">
                  {formatVnDate(detail.nextDueDate)}
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-muted-foreground">Đối tác mặc định</div>
                <div className="font-medium text-foreground">{detail.defaultPartner || '—'}</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-muted-foreground flex items-center gap-1">
                  <Link2 className="h-3.5 w-3.5" /> Máy chính liên kết
                </div>
                <div>
                  {detail.linkedEquipment ? (
                    <Link
                      to={`/equipment?search=${encodeURIComponent(detail.linkedEquipment.code)}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    >
                      {detail.linkedEquipment.code}
                      {detail.linkedEquipment.oldCode ? ` (${detail.linkedEquipment.oldCode})` : ''} —{' '}
                      {detail.linkedEquipment.name}
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">Độc lập (không gắn máy chính)</span>
                  )}
                </div>
              </div>
              {detail.notes && (
                <div className="sm:col-span-2 space-y-0.5 border-t border-border pt-2">
                  <div className="text-muted-foreground">Ghi chú</div>
                  <div className="text-foreground whitespace-pre-wrap">{detail.notes}</div>
                </div>
              )}
            </Card>

            {/* Calibration Records History */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 m-0">
                  <FileText className="h-4 w-4 text-primary" />
                  Lịch sử phiếu kết quả đối tác ({detail.records?.length || 0})
                </h3>
              </div>

              {!detail.records || detail.records.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  Chưa có bản ghi kết quả kiểm định / hiệu chuẩn nào được lưu.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {detail.records.map((rec) => (
                    <Card key={rec.id} className="p-3.5 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-foreground">
                              {formatVnDate(rec.calibrationDate)}
                            </span>
                            <span className="text-muted-foreground">→ Hạn tới:</span>
                            <span className="font-semibold text-foreground">
                              {formatVnDate(rec.nextDueDate)}
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-[11px] ${RESULT_STATUS_BADGE_CLASSES[rec.result]}`}
                            >
                              {RESULT_STATUS_LABELS[rec.result]}
                            </Badge>
                            {rec.batchCode && (
                              <Badge variant="secondary" className="text-[11px] font-mono">
                                {rec.batchCode}
                              </Badge>
                            )}
                          </div>
                          <div className="text-muted-foreground">
                            Đối tác: <strong className="text-foreground">{rec.partnerName}</strong>
                            {rec.certificateNumber && (
                              <>
                                {' • '}Số GCN:{' '}
                                <strong className="text-foreground font-mono">
                                  {rec.certificateNumber}
                                </strong>
                              </>
                            )}
                            {rec.cost != null && rec.cost > 0 && (
                              <>
                                {' • '}Chi phí:{' '}
                                <strong className="text-foreground">
                                  {Number(rec.cost).toLocaleString('vi-VN')} ₫
                                </strong>
                              </>
                            )}
                          </div>
                          {rec.notes && (
                            <div className="text-muted-foreground italic">{rec.notes}</div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          {canRecord && (
                            <>
                              <input
                                type="file"
                                id={`rec-upload-${rec.id}`}
                                className="hidden"
                                accept=".pdf,.jpg,.jpeg,.png,.webp"
                                onChange={(e) => handleQuickUpload(rec.id, e)}
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 px-2 text-xs gap-1"
                                disabled={uploadingRecordId === rec.id}
                                asChild
                              >
                                <label htmlFor={`rec-upload-${rec.id}`} className="cursor-pointer">
                                  {uploadingRecordId === rec.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Paperclip className="h-3 w-3" />
                                  )}
                                  Đính kèm file
                                </label>
                              </Button>
                            </>
                          )}
                          {canDelete && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                              onClick={() => handleDeleteRecord(rec.id)}
                              title="Xóa bản ghi"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Attachments */}
                      {rec.attachments && rec.attachments.length > 0 && (
                        <div className="border-t border-border pt-2 space-y-1.5">
                          {rec.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-2.5 py-1.5"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span className="truncate font-medium text-foreground">
                                  {att.originalName}
                                </span>
                                <span className="text-[11px] text-muted-foreground shrink-0">
                                  ({(att.size / 1024).toFixed(0)} KB)
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 px-2 text-[11px] gap-1"
                                  disabled={openingAttId === att.id}
                                  onClick={() => handleOpenAttachment(att, false)}
                                >
                                  <Eye className="h-3 w-3" /> Xem
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 px-2 text-[11px] gap-1"
                                  disabled={openingAttId === att.id}
                                  onClick={() => handleOpenAttachment(att, true)}
                                >
                                  <Download className="h-3 w-3" /> Tải
                                </Button>
                                {canRecord && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                                    onClick={() => handleDeleteAttachment(att)}
                                    title="Xóa tệp"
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
                  ))}
                </div>
              )}
            </div>

            {/* Audit / Workflow History */}
            {detail.workflowHistory && detail.workflowHistory.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5 m-0">
                  <History className="h-4 w-4 text-muted-foreground" />
                  Nhật ký thay đổi gần đây
                </h3>
                <div className="rounded-lg border border-border divide-y divide-border text-xs">
                  {detail.workflowHistory.slice(0, 10).map((h) => (
                    <div key={h.id} className="px-3 py-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-medium text-foreground">
                          {h.actedBy?.name || 'Hệ thống'}
                        </span>
                        <span className="text-muted-foreground"> • {h.comment || h.action}</span>
                      </div>
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {new Date(h.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
