import React, { useState, useEffect, useRef } from 'react';
import { Camera, Upload, X, Loader2, VideoOff } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface StopWorkOrderSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    taskContent?: string;
    resultNotes?: string;
    photos?: string[];
    materialsUsed?: any[];
  }) => Promise<void>;
  activeSession: any;
  loading?: boolean;
}

export const StopWorkOrderSessionModal: React.FC<StopWorkOrderSessionModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  activeSession,
  loading = false,
}) => {
  const [taskContent, setTaskContent] = useState('');
  const [resultNotes, setResultNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [elapsedText, setElapsedText] = useState('');

  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopWebcamTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsWebcamActive(false);
    setCameraError(null);
  };

  useEffect(() => {
    if (isOpen && activeSession?.startedAt) {
      const initialTask =
        activeSession.taskContent && activeSession.taskContent !== 'Bắt đầu phiên thực hiện bảo trì / sửa chữa'
          ? activeSession.taskContent
          : '';
      setTaskContent(initialTask);
      setResultNotes('');
      setPhotos([]);
      setIsWebcamActive(false);
      setCameraError(null);

      const start = new Date(activeSession.startedAt).getTime();
      const now = Date.now();
      const diffMinutes = Math.max(1, Math.round((now - start) / (1000 * 60)));
      const diffHours = (diffMinutes / 60).toFixed(2);
      setElapsedText(`${diffMinutes} phút (~${diffHours}h)`);
    } else {
      stopWebcamTracks();
    }

    return () => {
      stopWebcamTracks();
    };
  }, [isOpen, activeSession]);

  const handleStartCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Trình duyệt không hỗ trợ truy cập camera trực tiếp.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setIsWebcamActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err: any) {
      let errMsg = 'Không thể mở camera. Vui lòng kiểm tra quyền truy cập.';
      if (err.name === 'NotAllowedError') {
        errMsg = 'Bạn đã từ chối cấp quyền camera trên trình duyệt.';
      } else if (err.name === 'NotFoundError') {
        errMsg = 'Không tìm thấy thiết bị camera trên máy.';
      }
      setCameraError(errMsg);
      setIsWebcamActive(false);
    }
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setPhotos((prev) => [...prev, dataUrl]);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (reader.result) {
          setPhotos((prev) => [...prev, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleModalClose = () => {
    stopWebcamTracks();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    stopWebcamTracks();
    await onSubmit({
      taskContent: taskContent.trim(),
      resultNotes: resultNotes.trim() || undefined,
      photos: photos.length > 0 ? photos : undefined,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleModalClose}
      title={`Chốt phiên #${activeSession?.sessionIndex || 1} (${elapsedText})`}
      maxWidth="520px"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label>Nội dung công việc đã làm <span className="text-destructive">*</span></Label>
          <Textarea
            rows={3}
            placeholder="Nhập nội dung công việc đã thực hiện trong phiên này..."
            value={taskContent}
            onChange={(e) => setTaskContent(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="space-y-1.5">
          <Label>Kết quả / Tình trạng máy</Label>
          <Textarea
            rows={2}
            placeholder="Kết quả sau xử lý (tùy chọn)..."
            value={resultNotes}
            onChange={(e) => setResultNotes(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label>Ảnh hiện trường (tùy chọn)</Label>
          <input
            type="file"
            accept="image/*"
            multiple
            ref={fileInputRef}
            className="hidden"
            onChange={handleFileUpload}
          />

          {!isWebcamActive && (
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10" onClick={handleStartCamera}>
                <Camera className="h-4 w-4" /> Chụp ảnh
              </Button>
              <Button type="button" variant="outline" className="gap-1.5" onClick={() => fileInputRef.current?.click()}>
                <Upload className="h-4 w-4" /> Tải ảnh
              </Button>
            </div>
          )}

          {cameraError && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {cameraError}
            </div>
          )}

          {isWebcamActive && (
            <div className="rounded-lg border-2 border-primary bg-slate-950 p-2.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-white">
                <span className="flex items-center gap-1.5 font-semibold">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                  Camera trực tiếp
                </span>
                <button
                  type="button"
                  onClick={stopWebcamTracks}
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                >
                  <VideoOff className="h-3.5 w-3.5" /> Tắt camera
                </button>
              </div>

              <div className="relative h-52 w-full overflow-hidden rounded-md bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="bg-emerald-600 text-white hover:bg-emerald-700 gap-1.5"
                  onClick={handleCaptureFrame}
                >
                  <Camera className="h-4 w-4" /> Chụp ({photos.length})
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={stopWebcamTracks}>
                  Xong
                </Button>
              </div>
            </div>
          )}

          {photos.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {photos.map((p, idx) => (
                <div key={idx} className="relative h-16 w-16 overflow-hidden rounded-md border border-border">
                  <img src={p} alt={`Photo ${idx}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(idx)}
                    className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black/70 text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={handleModalClose} disabled={loading}>
            Hủy
          </Button>
          <Button type="submit" disabled={loading || !taskContent.trim()}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
