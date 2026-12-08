import React, { useState, useEffect } from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { printSingleQRTag } from '../../utils/qrPrintHelper';
import { Modal } from '../common/Modal';
import { Button } from '../ui/button';

interface UtilityModalProps {
  model: UtilitiesPageViewModel;
}

export const UtilityQrPrintModal: React.FC<UtilityModalProps> = ({ model }) => {
  const { printPoint, setPrintPoint } = model;
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (printPoint?.code) {
      QRCode.toDataURL(printPoint.code, {
        width: 200,
        margin: 1,
        errorCorrectionLevel: 'M',
      }).then(setQrDataUrl).catch(console.error);
    }
  }, [printPoint?.code]);

  if (!printPoint) return null;

  return (
    <Modal
      isOpen={Boolean(printPoint)}
      onClose={() => setPrintPoint(null)}
      title="In tem mã QR dán đồng hồ / tủ điện"
      maxWidth="420px"
    >
      <div className="flex flex-col items-center gap-4">
        {/* Khung Tem QR chuẩn in */}
        <div id="printable-utility-qr-tag" className="qr-printable-tag">
          <div className="qr-tag-brand">DK PHARMA CMMS</div>
          <div className="qr-tag-name">{printPoint.name}</div>

          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR ${printPoint.code}`}
              className="qr-tag-img"
            />
          ) : (
            <div className="flex h-[140px] items-center justify-center text-xs text-muted-foreground">
              Đang tạo QR...
            </div>
          )}

          <div className="qr-tag-code">{printPoint.code}</div>
          <div className="qr-tag-loc">{printPoint.location}</div>
        </div>

        <div className="flex w-full justify-center gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={() => setPrintPoint(null)}>
            Đóng
          </Button>
          <Button
            type="button"
            onClick={() => {
              printSingleQRTag({
                name: printPoint.name,
                code: printPoint.code,
                location: printPoint.location,
                qrPayload: printPoint.code,
              });
            }}
            className="gap-1.5"
          >
            <Printer size={15} />
            <span>In tem</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};
