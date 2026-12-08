import React, { useState, useEffect, useRef } from 'react';
import { Camera, X, RefreshCw, Check, AlertCircle } from 'lucide-react';
import { Modal } from './Modal';
import { Button } from '../ui/button';

interface CameraCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (files: File[]) => void;
  title?: string;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  title = 'Chụp ảnh từ Camera',
}) => {
  const [capturedFiles, setCapturedFiles] = useState<File[]>([]);
  const [capturedPreviews, setCapturedPreviews] = useState<string[]>([]);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [flashEffect, setFlashEffect] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const startCamera = async (mode: 'environment' | 'user') => {
    stopStream();
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Trình duyệt không hỗ trợ truy cập camera trực tiếp.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: mode,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (err: any) {
      console.error('Camera capture error:', err);
      let msg = 'Không thể truy cập camera. Vui lòng kiểm tra quyền thiết bị.';
      if (err.name === 'NotAllowedError') {
        msg = 'Bạn đã chặn quyền sử dụng camera trong trình duyệt.';
      } else if (err.name === 'NotFoundError') {
        msg = 'Không tìm thấy thiết bị camera trên máy.';
      }
      setCameraError(msg);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setCapturedFiles([]);
      setCapturedPreviews([]);
      startCamera(facingMode);
    } else {
      stopStream();
    }

    return () => {
      stopStream();
    };
  }, [isOpen]);

  const toggleFacingMode = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    startCamera(nextMode);
  };

  const handleSnap = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;

    // Flash animation
    setFlashEffect(true);
    setTimeout(() => setFlashEffect(false), 150);

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], `capture_${Date.now()}_${capturedFiles.length + 1}.jpg`, {
          type: 'image/jpeg',
        });
        const previewUrl = URL.createObjectURL(blob);

        setCapturedFiles((prev) => [...prev, file]);
        setCapturedPreviews((prev) => [...prev, previewUrl]);
      }
    }, 'image/jpeg', 0.88);
  };

  const handleRemovePhoto = (index: number) => {
    setCapturedFiles((prev) => prev.filter((_, i) => i !== index));
    setCapturedPreviews((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleDone = () => {
    stopStream();
    onCapture(capturedFiles);
    onClose();
  };

  const handleCancel = () => {
    stopStream();
    capturedPreviews.forEach((url) => URL.revokeObjectURL(url));
    onClose();
  };

  if (!isOpen) return null;

  return (
    <Modal isOpen={isOpen} onClose={handleCancel} title={title}>
      <div className="flex flex-col gap-3.5">
        {cameraError ? (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-center text-destructive">
            <AlertCircle size={32} className="mx-auto mb-2" />
            <p className="m-0 text-sm font-semibold">{cameraError}</p>
            <p className="mb-0 mt-1.5 text-xs text-muted-foreground">
              Hãy kiểm tra cài đặt quyền truy cập Camera của trình duyệt.
            </p>
          </div>
        ) : (
          <div className="relative h-[320px] w-full overflow-hidden rounded-lg bg-black shadow-md">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />

            {flashEffect && (
              <div className="pointer-events-none absolute inset-0 bg-white/70" />
            )}

            <button
              type="button"
              onClick={toggleFacingMode}
              title="Đổi camera"
              className="absolute right-3 top-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-0 bg-black/50 text-white hover:bg-black/70"
            >
              <RefreshCw size={18} />
            </button>

            <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              Live Camera
            </div>

            <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2">
              <button
                type="button"
                onClick={handleSnap}
                className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full border-4 border-white/70 bg-white text-primary shadow-lg transition-transform active:scale-95"
                title="Bấm chụp"
              >
                <Camera size={26} />
              </button>
            </div>
          </div>
        )}

        {capturedPreviews.length > 0 && (
          <div>
            <div className="mb-1.5 text-xs font-semibold text-foreground">
              Ảnh đã chụp ({capturedPreviews.length}):
            </div>
            <div className="flex max-h-[110px] flex-wrap gap-2 overflow-y-auto">
              {capturedPreviews.map((url, idx) => (
                <div key={idx} className="relative h-16 w-16 overflow-hidden rounded-md border-2 border-primary">
                  <img src={url} alt={`Snap ${idx}`} className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => handleRemovePhoto(idx)}
                    className="absolute right-0.5 top-0.5 flex h-[18px] w-[18px] cursor-pointer items-center justify-center rounded-full border-0 bg-black/70 p-0 text-white"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={handleCancel}>
            Hủy
          </Button>
          <Button type="button" onClick={handleDone} disabled={capturedFiles.length === 0} className="gap-1.5">
            <Check size={16} /> Sử dụng {capturedFiles.length > 0 ? `(${capturedFiles.length})` : ''} ảnh
          </Button>
        </div>
      </div>
    </Modal>
  );
};
