import React, { useState, useRef, useMemo } from 'react';
import { Camera, Loader2, Upload, X } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { CameraCaptureModal } from '../../common/CameraCaptureModal';

export const WorkOrderExecutionModals: React.FC<any> = ({
  actionLoading, completeConclusion, completeEquipmentStatus, completePhotos,
  completeRecommendation, completeTestResult, completeWorkDone, customPauseReason,
  handleCompleteSubmit, handleLogSubmit, handlePauseSubmit, isCompleteFormOpen,
  isLogFormOpen, isPauseFormOpen, logAdjustReason, logAdjustTargetId, logContent,
  logNotes, logPhotoCategory, logPhotos, logResult, pauseReason,
  setCompleteConclusion, setCompleteEquipmentStatus, setCompletePhotos,
  setCompleteRecommendation, setCompleteTestResult, setCompleteWorkDone,
  setCustomPauseReason, setIsCompleteFormOpen, setIsLogFormOpen, setIsPauseFormOpen,
  setLogAdjustReason, setLogContent, setLogNotes, setLogPhotoCategory, setLogPhotos,
  setLogResult, setPauseReason,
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
      {/* 1. Modal Thêm ghi nhận sửa chữa */}
      {isLogFormOpen && (
        <Modal
          isOpen={isLogFormOpen}
          onClose={() => setIsLogFormOpen(false)}
          title={logAdjustTargetId ? 'Điều chỉnh ghi nhận' : 'Ghi nhận xử lý'}
          maxWidth="540px"
        >
          <form onSubmit={handleLogSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {logAdjustTargetId && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" style={{ color: '#ef4444', fontWeight: 700 }}>Lý do điều chỉnh *</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  placeholder="Nhập lý do điều chỉnh..."
                  value={logAdjustReason}
                  onChange={(e) => setLogAdjustReason(e.target.value)}
                />
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Nội dung xử lý *</label>
              <textarea
                className="form-input"
                rows={3}
                required
                placeholder="Nhập nội dung công việc đã thực hiện..."
                value={logContent}
                onChange={(e) => setLogContent(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Kết quả kiểm tra</label>
              <input
                type="text"
                className="form-input"
                placeholder="Thông số / kết quả đo..."
                value={logResult}
                onChange={(e) => setLogResult(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Ghi chú</label>
              <input
                type="text"
                className="form-input"
                placeholder="Lưu ý kỹ thuật khác..."
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Loại ảnh đính kèm</label>
              <select className="form-select" value={logPhotoCategory} onChange={(e) => setLogPhotoCategory(e.target.value as any)}>
                <option value="BEFORE">Trước sửa chữa</option>
                <option value="DURING">Trong quá trình</option>
                <option value="AFTER">Sau sửa chữa</option>
                <option value="OTHER">Khác</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <input
                ref={logFileInputRef}
                type="file"
                multiple
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleAddLogPhotos(Array.from(e.target.files));
                    e.target.value = '';
                  }
                }}
              />

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsLogCameraOpen(true)}
                  style={{ flex: 1, borderColor: '#2563eb', color: '#2563eb', backgroundColor: '#eff6ff' }}
                >
                  <Camera size={15} /> Chụp ảnh
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => logFileInputRef.current?.click()}
                  style={{ flex: 1 }}
                >
                  <Upload size={15} /> Tải ảnh {currentLogPhotosArray.length > 0 ? `(${currentLogPhotosArray.length})` : ''}
                </button>
              </div>

              {currentLogPhotosArray.length > 0 && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                  {currentLogPhotosArray.map((file, idx) => {
                    const previewUrl = URL.createObjectURL(file);
                    return (
                      <div
                        key={idx}
                        style={{
                          position: 'relative',
                          width: '60px',
                          height: '60px',
                          borderRadius: '6px',
                          overflow: 'hidden',
                          border: '1px solid #cbd5e1',
                        }}
                      >
                        <img src={previewUrl} alt={`photo-${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <button
                          type="button"
                          onClick={() => handleRemoveLogPhoto(idx)}
                          style={{
                            position: 'absolute',
                            top: '2px',
                            right: '2px',
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(0,0,0,0.7)',
                            color: '#fff',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: 0,
                          }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setIsLogFormOpen(false)}>Hủy</button>
              <button type="submit" className="btn btn-primary" disabled={actionLoading}>
                {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Lưu'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 2. Modal Tạm dừng sửa chữa */}
      {isPauseFormOpen && (
        <Modal isOpen={isPauseFormOpen} onClose={() => setIsPauseFormOpen(false)} title="Tạm dừng sửa chữa" maxWidth="460px">
          <form onSubmit={handlePauseSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Lý do tạm dừng *</label>
              <select className="form-select" value={pauseReason} onChange={(e) => setPauseReason(e.target.value)}>
                <option value="Chờ phụ tùng">Chờ phụ tùng</option>
                <option value="Chờ sản xuất bàn giao thiết bị">Chờ sản xuất bàn giao thiết bị</option>
                <option value="Chờ hỗ trợ kỹ thuật">Chờ hỗ trợ kỹ thuật</option>
                <option value="Chờ phê duyệt">Chờ phê duyệt</option>
                <option value="Hết ca">Hết ca</option>
                <option value="Lý do khác">Lý do khác</option>
              </select>
            </div>

            {pauseReason === 'Lý do khác' && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Chi tiết lý do *</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  placeholder="Nhập lý do tạm dừng..."
                  value={customPauseReason}
                  onChange={(e) => setCustomPauseReason(e.target.value)}
                />
              </div>
            )}

            <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setIsPauseFormOpen(false)}>Hủy</button>
              <button type="submit" className="btn btn-warning" disabled={actionLoading}>
                {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 3. Modal Hoàn thành sửa chữa / Bàn giao */}
      {isCompleteFormOpen && (
        <Modal isOpen={isCompleteFormOpen} onClose={() => setIsCompleteFormOpen(false)} title="Hoàn thành & Bàn giao" maxWidth="560px">
          <form onSubmit={handleCompleteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Công việc đã thực hiện *</label>
              <textarea
                className="form-input"
                rows={3}
                required
                placeholder="Mô tả công việc đã xử lý..."
                value={completeWorkDone}
                onChange={(e) => setCompleteWorkDone(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Tình trạng sau sửa chữa *</label>
              <input
                type="text"
                className="form-input"
                required
                placeholder="VD: Hoạt động ổn định..."
                value={completeEquipmentStatus}
                onChange={(e) => setCompleteEquipmentStatus(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Kết quả chạy thử *</label>
              <input
                type="text"
                className="form-input"
                required
                placeholder="VD: Chạy thử 15 phút đạt yêu cầu..."
                value={completeTestResult}
                onChange={(e) => setCompleteTestResult(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Kết luận kỹ thuật *</label>
              <select className="form-select" value={completeConclusion} onChange={(e) => setCompleteConclusion(e.target.value)}>
                <option value="Hoạt động bình thường">Hoạt động bình thường</option>
                <option value="Hoạt động có điều kiện">Hoạt động có điều kiện</option>
                <option value="Chưa khắc phục hoàn toàn">Chưa khắc phục hoàn toàn</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Khuyến nghị tiếp theo</label>
              <input
                type="text"
                className="form-input"
                placeholder="Lưu ý theo dõi vận hành..."
                value={completeRecommendation}
                onChange={(e) => setCompleteRecommendation(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <input
                ref={completeFileInputRef}
                type="file"
                multiple
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleAddCompletePhotos(Array.from(e.target.files));
                    e.target.value = '';
                  }
                }}
              />

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsCompleteCameraOpen(true)}
                  style={{ flex: 1, borderColor: '#2563eb', color: '#2563eb', backgroundColor: '#eff6ff' }}
                >
                  <Camera size={15} /> Chụp ảnh
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => completeFileInputRef.current?.click()}
                  style={{ flex: 1 }}
                >
                  <Upload size={15} /> Tải ảnh {currentCompletePhotosArray.length > 0 ? `(${currentCompletePhotosArray.length})` : ''}
                </button>
              </div>

              {currentCompletePhotosArray.length > 0 && (
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                  {currentCompletePhotosArray.map((file, idx) => {
                    const previewUrl = URL.createObjectURL(file);
                    return (
                      <div
                        key={idx}
                        style={{
                          position: 'relative',
                          width: '60px',
                          height: '60px',
                          borderRadius: '6px',
                          overflow: 'hidden',
                          border: '1px solid #cbd5e1',
                        }}
                      >
                        <img src={previewUrl} alt={`complete-${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <button
                          type="button"
                          onClick={() => handleRemoveCompletePhoto(idx)}
                          style={{
                            position: 'absolute',
                            top: '2px',
                            right: '2px',
                            width: '18px',
                            height: '18px',
                            borderRadius: '50%',
                            backgroundColor: 'rgba(0,0,0,0.7)',
                            color: '#fff',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: 0,
                          }}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setIsCompleteFormOpen(false)}>Hủy</button>
              <button type="submit" className="btn btn-success" disabled={actionLoading}>
                {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
              </button>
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
