import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import { MessageSquarePlus, Upload, X, Loader2, Bug, Lightbulb, Sparkles, HelpCircle } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState('BUG');
  const [description, setDescription] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      api.getMe()
        .then((res: any) => {
          const u = res?.user || res;
          if (u) {
            setCurrentUser(u);
            setRequesterName(u.name || '');
            setDepartment(u.department || '');
          }
        })
        .catch(() => null);
    }
  }, [isOpen]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('entityType', 'Feedback');
      formData.append('entityId', 'temp-feedback');
      formData.append('description', 'Ảnh đính kèm góp ý/lỗi');

      const res = await api.uploadAttachment(formData);
      const url = res.fileUrl || res.url || res.path || URL.createObjectURL(file);
      setAttachments(prev => [...prev, url]);
      toast.success('Thành công', 'Đã tải lên hình ảnh đính kèm.');
    } catch (err: any) {
      toast.error('Lỗi tải ảnh', err.message || 'Không thể tải ảnh lên');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập nội dung và mô tả chi tiết.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        title: title.trim(),
        type,
        description: description.trim(),
        requesterName: requesterName.trim() || currentUser?.name || 'Người dùng',
        department: department.trim() || currentUser?.department || null,
        phone: phone.trim() || null,
        attachments: attachments.length > 0 ? JSON.stringify(attachments) : null,
      };

      const res = await api.createFeedback(payload);
      toast.success('Gửi thành công', `Đã ghi nhận yêu cầu mã [${res.code}]. Chúng tôi sẽ phản hồi sớm nhất!`);

      setTitle('');
      setDescription('');
      setType('BUG');
      setPhone('');
      setAttachments([]);

      onClose();
      if (onSuccess) onSuccess();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể gửi yêu cầu góp ý');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Góp ý & Báo lỗi Ứng dụng DK.QLTB" maxWidth="580px">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Type selector */}
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold">
            Phân loại yêu cầu <span className="text-destructive">*</span>
          </Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { id: 'BUG', label: 'Báo lỗi', icon: Bug, activeClass: 'border-destructive bg-destructive/10 text-destructive' },
              { id: 'FEATURE', label: 'Tính năng mới', icon: Sparkles, activeClass: 'border-primary bg-primary/10 text-primary' },
              { id: 'IMPROVEMENT', label: 'Cải tiến', icon: Lightbulb, activeClass: 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-400' },
              { id: 'OTHER', label: 'Khác', icon: HelpCircle, activeClass: 'border-muted-foreground bg-muted text-foreground' },
            ].map(item => {
              const Icon = item.icon;
              const isSelected = type === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setType(item.id)}
                  className={`flex cursor-pointer flex-col items-center gap-1 rounded-lg border-2 px-1 py-2 text-xs transition-all ${
                    isSelected
                      ? `${item.activeClass} font-bold`
                      : 'border-border bg-card font-medium text-muted-foreground hover:bg-muted/40'
                  }`}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Title */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold">
            Nội dung tóm tắt <span className="text-destructive">*</span>
          </Label>
          <Input
            type="text"
            placeholder="VD: Không xuất được báo cáo PDF, lỗi nút lưu..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        {/* Description */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold">
            Mô tả chi tiết yêu cầu / Lỗi gặp phải <span className="text-destructive">*</span>
          </Label>
          <Textarea
            rows={4}
            placeholder="Mô tả cụ thể các bước dẫn tới lỗi hoặc mong muốn điều chỉnh hệ thống..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>

        {/* Two-column: Requester & Department */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Người yêu cầu</Label>
            <Input
              type="text"
              value={requesterName}
              onChange={(e) => setRequesterName(e.target.value)}
              placeholder="Tên người gửi"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Bộ phận / Phòng ban</Label>
            <Input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="VD: Xưởng Hoàn thiện"
            />
          </div>
        </div>

        {/* Phone */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold">Số điện thoại liên hệ (nếu có)</Label>
          <Input
            type="text"
            placeholder="VD: 0988xxxxxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        {/* Image Attachments */}
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold">Hình ảnh minh họa / Đính kèm</Label>
          <div className="flex flex-wrap items-center gap-2">
            {attachments.map((url, idx) => (
              <div key={idx} className="relative h-16 w-16 overflow-hidden rounded-md border border-border">
                <img src={url} alt={`attach-${idx}`} className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(idx)}
                  className="absolute right-0.5 top-0.5 flex h-[18px] w-[18px] cursor-pointer items-center justify-center rounded-full border-0 bg-black/60 p-0 text-white"
                >
                  <X size={12} />
                </button>
              </div>
            ))}

            <label
              className={`flex h-16 w-16 flex-col items-center justify-center rounded-md border border-dashed border-border bg-muted/40 text-muted-foreground transition-colors hover:bg-muted ${
                uploading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              }`}
            >
              {uploading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  <Upload size={16} />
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

        {/* Submit Buttons */}
        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
            Hủy
          </Button>
          <Button type="submit" disabled={loading || !title.trim() || !description.trim()} className="gap-1.5">
            {loading ? <Loader2 size={15} className="animate-spin" /> : <MessageSquarePlus size={15} />}
            Gửi yêu cầu
          </Button>
        </div>
      </form>
    </Modal>
  );
};
