import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { StatusBadge } from '../common/Badge';
import { api } from '../../services/api';
import { useToast, useConfirmDialog } from '../common/Toast';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import {
  User, Phone, Building, Upload, X, Loader2, Save, Trash2,
} from 'lucide-react';

interface FeedbackDetailModalProps {
  feedback: any | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

const SELECT_CLASS =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const FeedbackDetailModal: React.FC<FeedbackDetailModalProps> = ({
  feedback,
  isOpen,
  onClose,
  onUpdated,
}) => {
  const toast = useToast();
  const { confirm } = useConfirmDialog();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Editable fields
  const [status, setStatus] = useState('PENDING');
  const [response, setResponse] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [handlerName, setHandlerName] = useState('');
  const [expectedCompletionDate, setExpectedCompletionDate] = useState('');
  const [actualCompletionDate, setActualCompletionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [completionImages, setCompletionImages] = useState<string[]>([]);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  useEffect(() => {
    if (feedback) {
      setStatus(feedback.status || 'PENDING');
      setResponse(feedback.response || '');
      setRootCause(feedback.rootCause || '');
      setHandlerName(feedback.handlerName || '');
      setExpectedCompletionDate(
        feedback.expectedCompletionDate
          ? new Date(feedback.expectedCompletionDate).toISOString().split('T')[0]
          : ''
      );
      setActualCompletionDate(
        feedback.actualCompletionDate
          ? new Date(feedback.actualCompletionDate).toISOString().split('T')[0]
          : ''
      );
      setNotes(feedback.notes || '');
      try {
        setCompletionImages(feedback.completionImages ? JSON.parse(feedback.completionImages) : []);
      } catch {
        setCompletionImages([]);
      }
    }
  }, [feedback]);

  if (!feedback) return null;

  let parsedAttachments: string[] = [];
  try {
    parsedAttachments = feedback.attachments ? JSON.parse(feedback.attachments) : [];
  } catch {
    parsedAttachments = [];
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', 'FeedbackResolution');
      formData.append('entityId', feedback.id);
      formData.append('description', 'Ảnh hoàn thành');

      const res = await api.uploadAttachment(formData);
      const url = res.fileUrl || res.url || res.path || URL.createObjectURL(file);
      setCompletionImages(prev => [...prev, url]);
      toast.success('Thành công', 'Đã tải lên ảnh hoàn thành.');
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể tải ảnh');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveCompletionImage = (index: number) => {
    setCompletionImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload: any = {
        status,
        response: response.trim() || null,
        rootCause: rootCause.trim() || null,
        handlerName: handlerName.trim() || null,
        expectedCompletionDate: expectedCompletionDate ? new Date(expectedCompletionDate).toISOString() : null,
        actualCompletionDate: actualCompletionDate ? new Date(actualCompletionDate).toISOString() : null,
        notes: notes.trim() || null,
        completionImages: completionImages.length > 0 ? JSON.stringify(completionImages) : null,
      };

      await api.updateFeedback(feedback.id, payload);
      toast.success('Thành công', 'Đã cập nhật tiến độ xử lý yêu cầu/lỗi.');
      onUpdated();
      onClose();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể cập nhật yêu cầu');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirm(
      'Xác nhận xóa yêu cầu',
      `Bạn có chắc chắn muốn xóa vĩnh viễn yêu cầu mã [${feedback.code}] không?`,
      { confirmText: 'Xóa yêu cầu', cancelText: 'Hủy', type: 'danger' }
    );
    if (!ok) return;
    try {
      await api.deleteFeedback(feedback.id);
      toast.success('Đã xóa', `Đã xóa yêu cầu [${feedback.code}]`);
      onUpdated();
      onClose();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể xóa');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Chi tiết Yêu cầu / Báo lỗi [${feedback.code}]`} maxWidth="760px">
      <form onSubmit={handleSave} className="flex flex-col gap-5">
        {/* Section 1: Overview Info */}
        <div className="rounded-lg border border-border bg-muted/40 p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="text-[15px] font-extrabold text-primary">{feedback.code}</span>
                <StatusBadge status={feedback.type || 'BUG'} />
                <StatusBadge status={feedback.status} />
              </div>
              <h3 className="m-0 text-base font-bold text-foreground">{feedback.title}</h3>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              <div>Ngày gửi:</div>
              <strong className="text-foreground">{new Date(feedback.createdAt).toLocaleString('vi-VN')}</strong>
            </div>
          </div>

          {/* Description */}
          <div className="mb-3 rounded-md border border-border bg-card p-3">
            <div className="mb-1 text-xs font-semibold text-muted-foreground">
              Mô tả chi tiết yêu cầu / Lỗi:
            </div>
            <div className="whitespace-pre-wrap text-[13.5px] text-foreground">
              {feedback.description}
            </div>
          </div>

          {/* Requester Details */}
          <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <User className="h-3.5 w-3.5 shrink-0" />
              <span>Người yêu cầu: <strong className="text-foreground">{feedback.requesterName}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Building className="h-3.5 w-3.5 shrink-0" />
              <span>Bộ phận: <strong className="text-foreground">{feedback.department || '---'}</strong></span>
            </div>
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <Phone className="h-3.5 w-3.5 shrink-0" />
              <span>SĐT: <strong className="text-foreground">{feedback.phone || '---'}</strong></span>
            </div>
          </div>

          {/* Attachments */}
          {parsedAttachments.length > 0 && (
            <div className="mt-3">
              <div className="mb-1.5 text-xs font-semibold text-muted-foreground">
                Hình ảnh / File lúc báo lỗi:
              </div>
              <div className="flex flex-wrap gap-2">
                {parsedAttachments.map((url, idx) => (
                  <img
                    key={idx}
                    src={url}
                    alt={`attachment-${idx}`}
                    onClick={() => setPreviewImage(url)}
                    className="h-[60px] w-[60px] cursor-pointer rounded-md border border-border object-cover transition-opacity hover:opacity-85"
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Section 2: Resolution & Response form */}
        <div className="flex flex-col gap-3.5">
          <h4 className="m-0 border-b border-border pb-1.5 text-sm font-bold text-foreground">
            Cập nhật Phản hồi & Tiến độ xử lý
          </h4>

          {/* Row 1: Status, Assignee, Expected Date, Actual Date */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Trạng thái</Label>
              <select
                className={SELECT_CLASS}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="PENDING">Chờ xử lý</option>
                <option value="IN_PROGRESS">Đang xử lý</option>
                <option value="RESOLVED">Đã xử lý / Hoàn thành</option>
                <option value="REJECTED">Từ chối</option>
                <option value="CLOSED">Đã đóng</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Người xử lý</Label>
              <Input
                type="text"
                placeholder="VD: Lê Hoàng Cương"
                value={handlerName}
                onChange={(e) => setHandlerName(e.target.value)}
                className="h-9"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Ngày dự kiến hoàn thành</Label>
              <Input
                type="date"
                value={expectedCompletionDate}
                onChange={(e) => setExpectedCompletionDate(e.target.value)}
                className="h-9"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Ngày thực tế hoàn thành</Label>
              <Input
                type="date"
                value={actualCompletionDate}
                onChange={(e) => setActualCompletionDate(e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          {/* Row 2: Response */}
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Phản hồi lại người yêu cầu</Label>
            <Textarea
              rows={3}
              placeholder="Nhập nội dung phản hồi, hướng dẫn khắc phục hoặc kế hoạch cập nhật..."
              value={response}
              onChange={(e) => setResponse(e.target.value)}
            />
          </div>

          {/* Row 3: Root Cause */}
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Nguyên nhân (nếu là lỗi hệ thống)</Label>
            <Textarea
              rows={2}
              placeholder="VD: Xung đột dữ liệu token, lỗi logic frontend, thiếu index DB..."
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
            />
          </div>

          {/* Row 4: Completion Images */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Hình ảnh kết quả / Hoàn thành</Label>
            <div className="flex flex-wrap items-center gap-2">
              {completionImages.map((url, idx) => (
                <div key={idx} className="relative h-16 w-16 overflow-hidden rounded-md border border-border">
                  <img
                    src={url}
                    alt={`complete-${idx}`}
                    onClick={() => setPreviewImage(url)}
                    className="h-full w-full cursor-pointer object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveCompletionImage(idx)}
                    className="absolute right-0.5 top-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                    aria-label="Xóa ảnh"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}

              <label
                className={`flex h-16 w-16 flex-col items-center justify-center rounded-md border border-dashed border-border bg-muted/40 text-muted-foreground transition-colors hover:bg-muted ${
                  uploading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                }`}
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    <span className="mt-0.5 text-[9px]">Tải ảnh</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Row 5: Notes */}
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Ghi chú nội bộ</Label>
            <Input
              type="text"
              placeholder="Ghi chú thêm về quy trình xử lý..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-9"
            />
          </div>
        </div>

        {/* Modal Actions */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleDelete}
            className="gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" /> Xóa
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Đóng
            </Button>
            <Button type="submit" disabled={loading} className="gap-1.5">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Lưu cập nhật
            </Button>
          </div>
        </div>
      </form>

      {/* Image Zoom Preview */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 p-5"
        >
          <img
            src={previewImage}
            alt="Preview"
            className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain"
          />
        </div>
      )}
    </Modal>
  );
};
