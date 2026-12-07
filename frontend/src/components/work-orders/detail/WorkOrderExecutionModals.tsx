import React, { useState, useRef, useMemo } from 'react';
import { Camera, Loader2, Upload, X } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { CameraCaptureModal } from '../../common/CameraCaptureModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

export const WorkOrderExecutionModals: React.FC<any> = ({
  actionLoading,
  completeConclusion,
  completeEquipmentStatus,
  completePhotos,
  completeRecommendation,
  completeTestResult,
  completeWorkDone,
  customPauseReason,
  handleCompleteSubmit,
  handleLogSubmit,
  handlePauseSubmit,
  isCompleteFormOpen,
  isLogFormOpen,
  isPauseFormOpen,
  logAdjustReason,
  logAdjustTargetId,
  logContent,
  logNotes,
  logPhotoCategory,
  logPhotos,
  logResult,
  pauseReason,
  setCompleteConclusion,
  setCompleteEquipmentStatus,
  setCompletePhotos,
  setCompleteRecommendation,
  setCompleteTestResult,
  setCompleteWorkDone,
  setCustomPauseReason,
  setIsCompleteFormOpen,
  setIsLogFormOpen,
  setIsPauseFormOpen,
  setLogAdjustReason,
  setLogContent,
  setLogNotes,
  setLogPhotoCategory,
  setLogPhotos,
  setLogResult,
  setPauseReason,
}) => {
  const [isLogCameraOpen, setIsLogCameraOpen] = useState(false);
  const [isCompleteCameraOpen, setIsCompleteCameraOpen] = useState(false);
  const logFileInputRef = useRef<HTMLInputElement>(null);
  const completeFileInputRef = useRef<HTMLInputElement>(null);

  const currentLogPhotosArray: File[] = useMemo(() => {
    if (!logPhotos) return [];
    if (Array.isArray(logPhotos)) return logPhotos;
    return Array.from(logPhotos);
  }, [logPhotos]);

  const handleAddLogPhotos = (newFiles: File[]) => {
    setLogPhotos([...currentLogPhotosArray, ...newFiles]);
  };

  const handleRemoveLogPhoto = (idx: number) => {
    const updated = currentLogPhotosArray.filter((_, i) => i !== idx);
    setLogPhotos(updated.length > 0 ? updated : null);
  };

  const currentCompletePhotosArray: File[] = useMemo(() => {
    if (!completePhotos) return [];
    if (Array.isArray(completePhotos)) return completePhotos;
    return Array.from(completePhotos);
  }, [completePhotos]);

  const handleAddCompletePhotos = (newFiles: File[]) => {
    setCompletePhotos([...currentCompletePhotosArray, ...newFiles]);
  };

  const handleRemoveCompletePhoto = (idx: number) => {
    const updated = currentCompletePhotosArray.filter((_, i) => i !== idx);
    setCompletePhotos(updated.length > 0 ? updated : null);
  };

  return (
    <>
      {/* Thêm ghi nhận sửa chữa */}
      {isLogFormOpen && (
        <Modal
          isOpen={isLogFormOpen}
          onClose={() => setIsLogFormOpen(false)}
          title={logAdjustTargetId ? 'Điều chỉnh ghi nhận' : 'Ghi nhận xử lý'}
          maxWidth="540px"
        >
          <form onSubmit={handleLogSubmit} className="space-y-4">
            {logAdjustTargetId && (
              <div className="space-y-1.5">
                <Label className="text-destructive">Lý do điều chỉnh <span className="text-destructive">*</span></Label>
                <Input
                  type="text"
                  required
                  placeholder="Nhập lý do điều chỉnh..."
                  value={logAdjustReason}
                  onChange={(e) => setLogAdjustReason(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Nội dung xử lý <span className="text-destructive">*</span></Label>
              <Textarea
                rows={3}
                required
                placeholder="Nhập nội dung công việc đã thực hiện..."
                value={logContent}
                onChange={(e) => setLogContent(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Kết quả kiểm tra</Label>
              <Input
                type="text"
                placeholder="Thông số / kết quả đo..."
                value={logResult}
                onChange={(e) => setLogResult(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Ghi chú</Label>
              <Input
                type="text"
                placeholder="Lưu ý kỹ thuật khác..."
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Loại ảnh đính kèm</Label>
              <select
                className="form-select"
                value={logPhotoCategory}
                onChange={(e) => setLogPhotoCategory(e.target.value as any)}
              >
                <option value="BEFORE">Trước sửa chữa</option>
                <option value="DURING">Trong quá trình</option>
                <option value="AFTER">Sau sửa chữa</option>
                <option value="OTHER">Khác</option>
              </select>
            </div>

            <div className="space-y-2">
              <input
                ref={logFileInputRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleAddLogPhotos(Array.from(e.target.files));
                    e.target.value = '';
                  }
                }}
              />

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                  onClick={() => setIsLogCameraOpen(true)}
                >
                  <Camera className="h-4 w-4" /> Chụp ảnh
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => logFileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" /> Tải ảnh{' '}
                  {currentLogPhotosArray.length > 0 ? `(${currentLogPhotosArray.length})` : ''}
                </Button>
              </div>

              {currentLogPhotosArray.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {currentLogPhotosArray.map((file, idx) => {
                    const previewUrl = URL.createObjectURL(file);
                    return (
                      <div
                        key={idx}
                        className="relative h-14 w-14 overflow-hidden rounded-md border border-border"
                      >
                        <img src={previewUrl} alt={`photo-${idx}`} className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => handleRemoveLogPhoto(idx)}
                          className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="modal-footer pt-2">
              <Button type="button" variant="outline" onClick={() => setIsLogFormOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={actionLoading}>
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Lưu'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Tạm dừng sửa chữa */}
      {isPauseFormOpen && (
        <Modal
          isOpen={isPauseFormOpen}
          onClose={() => setIsPauseFormOpen(false)}
          title="Tạm dừng sửa chữa"
          maxWidth="460px"
        >
          <form onSubmit={handlePauseSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Lý do tạm dừng <span className="text-destructive">*</span></Label>
              <select
                className="form-select"
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
              >
                <option value="Chờ phụ tùng">Chờ phụ tùng</option>
                <option value="Chờ sản xuất bàn giao thiết bị">Chờ sản xuất bàn giao thiết bị</option>
                <option value="Chờ hỗ trợ kỹ thuật">Chờ hỗ trợ kỹ thuật</option>
                <option value="Chờ phê duyệt">Chờ phê duyệt</option>
                <option value="Hết ca">Hết ca</option>
                <option value="Lý do khác">Lý do khác</option>
              </select>
            </div>

            {pauseReason === 'Lý do khác' && (
              <div className="space-y-1.5">
                <Label>Chi tiết lý do <span className="text-destructive">*</span></Label>
                <Input
                  type="text"
                  required
                  placeholder="Nhập lý do tạm dừng..."
                  value={customPauseReason}
                  onChange={(e) => setCustomPauseReason(e.target.value)}
                />
              </div>
            )}

            <div className="modal-footer pt-2">
              <Button type="button" variant="outline" onClick={() => setIsPauseFormOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={actionLoading}>
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Hoàn thành sửa chữa / Bàn giao */}
      {isCompleteFormOpen && (
        <Modal
          isOpen={isCompleteFormOpen}
          onClose={() => setIsCompleteFormOpen(false)}
          title="Hoàn thành & Bàn giao"
          maxWidth="560px"
        >
          <form onSubmit={handleCompleteSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Công việc đã thực hiện <span className="text-destructive">*</span></Label>
              <Textarea
                rows={3}
                required
                placeholder="Mô tả công việc đã xử lý..."
                value={completeWorkDone}
                onChange={(e) => setCompleteWorkDone(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Tình trạng sau sửa chữa <span className="text-destructive">*</span></Label>
                <Input
                  type="text"
                  required
                  placeholder="VD: Hoạt động ổn định..."
                  value={completeEquipmentStatus}
                  onChange={(e) => setCompleteEquipmentStatus(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Kết quả chạy thử <span className="text-destructive">*</span></Label>
                <Input
                  type="text"
                  required
                  placeholder="VD: Chạy thử 15 phút đạt..."
                  value={completeTestResult}
                  onChange={(e) => setCompleteTestResult(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Kết luận kỹ thuật <span className="text-destructive">*</span></Label>
              <select
                className="form-select"
                value={completeConclusion}
                onChange={(e) => setCompleteConclusion(e.target.value)}
              >
                <option value="Hoạt động bình thường">Hoạt động bình thường</option>
                <option value="Hoạt động có điều kiện">Hoạt động có điều kiện</option>
                <option value="Chưa khắc phục hoàn toàn">Chưa khắc phục hoàn toàn</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label>Khuyến nghị tiếp theo</Label>
              <Input
                type="text"
                placeholder="Lưu ý theo dõi vận hành..."
                value={completeRecommendation}
                onChange={(e) => setCompleteRecommendation(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <input
                ref={completeFileInputRef}
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleAddCompletePhotos(Array.from(e.target.files));
                    e.target.value = '';
                  }
                }}
              />

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10"
                  onClick={() => setIsCompleteCameraOpen(true)}
                >
                  <Camera className="h-4 w-4" /> Chụp ảnh
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => completeFileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4" /> Tải ảnh{' '}
                  {currentCompletePhotosArray.length > 0 ? `(${currentCompletePhotosArray.length})` : ''}
                </Button>
              </div>

              {currentCompletePhotosArray.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {currentCompletePhotosArray.map((file, idx) => {
                    const previewUrl = URL.createObjectURL(file);
                    return (
                      <div
                        key={idx}
                        className="relative h-14 w-14 overflow-hidden rounded-md border border-border"
                      >
                        <img src={previewUrl} alt={`complete-${idx}`} className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => handleRemoveCompletePhoto(idx)}
                          className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="modal-footer pt-2">
              <Button type="button" variant="outline" onClick={() => setIsCompleteFormOpen(false)}>
                Hủy
              </Button>
              <Button
                type="submit"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={actionLoading}
              >
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <CameraCaptureModal
        isOpen={isLogCameraOpen}
        onClose={() => setIsLogCameraOpen(false)}
        onCapture={handleAddLogPhotos}
        title="Chụp ảnh sửa chữa"
      />

      <CameraCaptureModal
        isOpen={isCompleteCameraOpen}
        onClose={() => setIsCompleteCameraOpen(false)}
        onCapture={handleAddCompletePhotos}
        title="Chụp ảnh bàn giao"
      />
    </>
  );
};
