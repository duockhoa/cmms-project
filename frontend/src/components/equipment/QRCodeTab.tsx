import React, { useState, useEffect } from 'react';
import { Printer, Download } from 'lucide-react';
import QRCode from 'qrcode';
import { printSingleQRTag } from '../../utils/qrPrintHelper';
import { Button } from '@/components/ui/button';

interface QRCodeTabProps {
  data: any;
}

export const QRCodeTab: React.FC<QRCodeTabProps> = ({ data }) => {
  const code = (data.code || data.id || '').trim();
  const nameFormatted = (data.name || '').trim().replace(/\s+/g, '_');
  const qrPayload = nameFormatted ? `${code}$${nameFormatted}` : code;
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    let isMounted = true;
    QRCode.toDataURL(qrPayload, {
      width: 300,
      margin: 1,
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (isMounted) setQrDataUrl(url);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [qrPayload]);

  const handlePrint = () => {
    printSingleQRTag({
      name: data.name,
      code,
      oldCode: data.oldCode,
      location: data.location,
      qrPayload,
    });
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.download = `QR_${code}_${(data.name || 'device').trim().replace(/\s+/g, '_')}.png`;
    link.href = qrDataUrl;
    link.click();
  };

  return (
    <div className="flex justify-center py-6">
      <div className="flex w-80 flex-col items-center rounded-xl border border-border bg-muted/30 p-5 text-center space-y-4">
        <h3 className="text-sm font-semibold text-foreground">Mã QR nhận diện thiết bị</h3>

        {/* Print-ready white label card */}
        <div className="w-60 rounded-lg border-2 border-slate-900 bg-white p-3.5 text-slate-900">
          <div className="mb-1 text-[11px] font-extrabold tracking-wider text-red-700">
            DK PHARMA CMMS
          </div>
          <div className="mb-1.5 text-xs font-bold text-slate-900">{data.name}</div>
          {qrDataUrl ? (
            <img src={qrDataUrl} alt={`QR ${code}`} className="mx-auto mb-1.5 h-36 w-36" />
          ) : (
            <div className="mx-auto mb-1.5 flex h-36 w-36 items-center justify-center text-xs text-slate-400">
              Đang tạo QR...
            </div>
          )}
          <div className="font-mono text-xs font-extrabold text-slate-900">[ {code} ]</div>
          {data.location && (
            <div className="mt-0.5 text-[11px] text-slate-600">{data.location}</div>
          )}
        </div>

        <div className="grid w-full grid-cols-2 gap-2">
          <Button variant="outline" size="sm" onClick={handleDownload} disabled={!qrDataUrl} className="gap-1.5">
            <Download className="h-3.5 w-3.5" /> Tải ảnh
          </Button>
          <Button size="sm" onClick={handlePrint} className="gap-1.5">
            <Printer className="h-3.5 w-3.5" /> In tem ngay
          </Button>
        </div>
      </div>
    </div>
  );
};
