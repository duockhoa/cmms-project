import React from 'react';
import { Camera, AlertTriangle, ShieldCheck } from 'lucide-react';
import { Card } from '../ui/card';

interface OperationLogQrScannerProps {
  equipment: {
    code: string;
    name: string;
    location?: string;
  };
  scanError: string | null;
}

export const OperationLogQrScanner: React.FC<OperationLogQrScannerProps> = ({
  equipment,
  scanError,
}) => {
  return (
    <Card className="p-6 text-center sm:p-8">
      <div className="mb-3.5 inline-flex rounded-full bg-primary/10 p-3.5 text-primary">
        <Camera size={32} />
      </div>
      <h2 className="mb-1.5 mt-0 text-lg font-extrabold text-foreground">
        QUÉT MÃ QR XÁC THỰC HIỆN TRƯỜNG
      </h2>
      <p className="mb-4 mt-0 text-xs leading-relaxed text-muted-foreground">
        Quy định vận hành yêu cầu kỹ thuật viên phải <strong className="text-foreground">có mặt trực tiếp tại vị trí thiết bị</strong> để ghi nhận số liệu. Vui lòng hướng camera vào tem mã QR dán trên thân máy:
      </p>

      <div className="mb-4 inline-flex flex-wrap items-center justify-center gap-2 rounded-lg border border-border bg-muted/50 px-4 py-2">
        <span className="text-xs font-extrabold text-primary">{equipment.code}</span>
        <span className="text-sm font-bold text-foreground">{equipment.name}</span>
        <span className="text-xs text-muted-foreground">({equipment.location || 'Chưa định vị'})</span>
      </div>

      {/* Camera Scanner Viewport */}
      <div className="mx-auto w-full max-w-[340px] overflow-hidden rounded-lg border-2 border-dashed border-border bg-muted/40">
        <div id="op-log-qr-reader" />
      </div>

      {scanError && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-left text-xs font-semibold text-destructive">
          <AlertTriangle size={18} className="shrink-0" />
          <span>{scanError}</span>
        </div>
      )}

      <div className="mt-5 flex items-start gap-3 rounded-lg border border-emerald-300/60 bg-emerald-500/10 p-4 text-left text-xs leading-relaxed text-emerald-800 dark:border-emerald-800 dark:text-emerald-300">
        <ShieldCheck size={22} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <div>
          <strong>Yêu cầu tuân thủ kiểm tra máy:</strong> Hệ thống không cho phép nhập số liệu ca từ xa. Mã QR xác thực việc kỹ thuật viên đã trực tiếp đến kiểm tra đồng hồ và các chỉ số trên máy.
        </div>
      </div>
    </Card>
  );
};
