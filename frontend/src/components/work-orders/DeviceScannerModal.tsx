import React from 'react';
import { Modal } from '../common/Modal';
import { QRScanner } from '../common/QRScanner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface DeviceScannerModalProps {
  isOpen: boolean;
  manualCode: string;
  onManualCodeChange: (code: string) => void;
  onClose: () => void;
  onIdentify: (code: string, method: 'QR_SCAN' | 'MANUAL_ENTRY') => void;
  onInvalidManualCode: () => void;
}

export const DeviceScannerModal: React.FC<DeviceScannerModalProps> = ({
  isOpen,
  manualCode,
  onManualCodeChange,
  onClose,
  onIdentify,
  onInvalidManualCode,
}) => {
  const identify = (code: string, method: 'QR_SCAN' | 'MANUAL_ENTRY') => {
    onClose();
    onIdentify(code, method);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Quét mã thiết bị">
      <div className="space-y-4">
        <QRScanner onScanSuccess={(code) => identify(code, 'QR_SCAN')} onClose={onClose} />
        <div className="border-t border-border pt-4 space-y-1.5">
          <Label>Nhập mã thiết bị thủ công</Label>
          <div className="flex gap-2">
            <Input
              type="text"
              placeholder="Ví dụ: EQ-001..."
              value={manualCode}
              onChange={(event) => onManualCodeChange(event.target.value)}
            />
            <Button
              type="button"
              onClick={() =>
                manualCode.trim() ? identify(manualCode.trim(), 'MANUAL_ENTRY') : onInvalidManualCode()
              }
            >
              Xác nhận
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
