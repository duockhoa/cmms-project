import React, { useEffect, useState } from 'react';
import { api, API_HOST as API_BASE } from '../../services/api';
import { Paperclip, Download, Trash2, Upload, AlertCircle, RefreshCw, FileText, Image } from 'lucide-react';
import { useToast, useConfirmDialog } from './Toast';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card } from '../ui/card';

interface AttachmentManagerProps {
  entityType: string;
  entityId: string;
  uploadedById?: string;
  onUploadSuccess?: () => void;
  disabled?: boolean;
}

export const AttachmentManager: React.FC<AttachmentManagerProps> = ({
  entityType,
  entityId,
  uploadedById,
  onUploadSuccess,
  disabled = false,
}) => {
  const [attachments, setAttachments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const loadAttachments = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAttachments(entityType, entityId);
      setAttachments(data);
    } catch (err: any) {
      console.error(err);
      setError('Không thể tải danh sách tệp đính kèm');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAttachments();
  }, [entityType, entityId]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (file.size > 10 * 1024 * 1024) {
        toast.warning('Tệp quá lớn', 'Kích thước tệp vượt quá giới hạn 10MB!');
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || disabled) return;

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('entityType', entityType);
    formData.append('entityId', entityId);
    if (uploadedById) {
      formData.append('uploadedById', uploadedById);
    }
    if (description) {
      formData.append('description', description);
    }

    try {
      await api.uploadAttachment(formData);
      setSelectedFile(null);
      setDescription('');
      loadAttachments();
      toast.success('Thành công', 'Đã tải lên tệp đính kèm.');
      if (onUploadSuccess) onUploadSuccess();
    } catch (err: any) {
      console.error(err);
      toast.error('Tải lên thất bại', err.message || 'Lỗi không xác định');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (disabled) return;
    const ok = await confirm('Xóa tệp đính kèm', 'Bạn có chắc chắn muốn xóa tệp đính kèm này?', { confirmText: 'Xóa', type: 'danger' });
    if (!ok) return;

    try {
      await api.deleteAttachment(id);
      toast.success('Thành công', 'Đã xóa tệp đính kèm.');
      loadAttachments();
    } catch (err: any) {
      console.error(err);
      toast.error('Xóa thất bại', err.message || 'Lỗi không xác định');
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Upload Form */}
      {!disabled && (
        <Card className="border-dashed bg-muted/30 p-4">
          <form onSubmit={handleUpload} className="flex flex-col gap-3">
            <h4 className="m-0 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Paperclip size={14} /> Thêm tài liệu / Hình ảnh đính kèm
            </h4>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                id={`file-upload-${entityId}`}
                className="hidden"
                onChange={handleFileChange}
                accept=".jpg,.jpeg,.png,.gif,.webp,.pdf,.doc,.docx,.xls,.xlsx"
              />
              <Button type="button" variant="outline" size="sm" asChild>
                <label htmlFor={`file-upload-${entityId}`} className="cursor-pointer gap-1.5">
                  <Upload size={14} /> Chọn tệp...
                </label>
              </Button>
              <span className="text-xs text-muted-foreground">
                {selectedFile ? `${selectedFile.name} (${formatSize(selectedFile.size)})` : 'Chưa chọn tệp nào (Tối đa 10MB)'}
              </span>
            </div>

            {selectedFile && (
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  placeholder="Nhập mô tả tệp đính kèm (không bắt buộc)..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="h-9 flex-1 text-xs"
                />
                <Button type="submit" size="sm" disabled={uploading}>
                  {uploading ? <RefreshCw size={14} className="animate-spin" /> : 'Tải lên'}
                </Button>
              </div>
            )}
          </form>
        </Card>
      )}

      {/* Attachment List */}
      {loading ? (
        <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground">
          <RefreshCw size={12} className="animate-spin" /> Đang tải danh sách tệp đính kèm...
        </p>
      ) : error ? (
        <div className="flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle size={14} /> {error}
        </div>
      ) : attachments.length === 0 ? (
        <p className="m-0 text-xs italic text-muted-foreground">
          Chưa có tệp tài liệu hay hình ảnh đính kèm.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {attachments.map((att) => {
            const isImage = att.fileType.startsWith('image/');
            return (
              <div
                key={att.id}
                className="flex items-center justify-between rounded-md border border-border bg-card px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  {isImage ? (
                    <Image size={16} className="shrink-0 text-sky-600 dark:text-sky-400" />
                  ) : (
                    <FileText size={16} className="shrink-0 text-primary" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-foreground">{att.originalName}</div>
                    {att.description && (
                      <div className="text-[11px] text-muted-foreground">{att.description}</div>
                    )}
                    <div className="text-[10px] text-muted-foreground/80">
                      Kích thước: {formatSize(att.fileSize)} | Checksum: {att.checksum.substring(0, 8)}...
                    </div>
                  </div>
                </div>

                <div className="ml-3 flex items-center gap-1">
                  <Button type="button" variant="outline" size="icon" className="h-7 w-7" asChild>
                    <a
                      href={`${API_BASE}/api/v1/attachments/${att.id}/download`}
                      target="_blank"
                      rel="noreferrer"
                      title="Tải về"
                    >
                      <Download size={12} />
                    </a>
                  </Button>
                  {!disabled && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => handleDelete(att.id)}
                      title="Xóa"
                    >
                      <Trash2 size={12} />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
