import React, { useMemo } from 'react';
import { QrCode, Cpu } from 'lucide-react';
import { Modal } from '../common/Modal';
import { QRScanner } from '../common/QRScanner';
import { SearchableSelect } from '../common/SearchableSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface RequestCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  formData: {
    equipmentId: string;
    functionalUnitId: string;
    title: string;
    description: string;
    priority: string;
    reporterName: string;
    department: string;
  };
  setFormData: React.Dispatch<React.SetStateAction<RequestCreateModalProps['formData']>>;
  equipmentList: any[];
  functionalUnits: any[];
  loadingUnits: boolean;
  showScanner: boolean;
  setShowScanner: (open: boolean) => void;
  onQRScan: (decodedText: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const RequestCreateModal: React.FC<RequestCreateModalProps> = ({
  isOpen,
  onClose,
  formData,
  setFormData,
  equipmentList,
  functionalUnits,
  loadingUnits,
  showScanner,
  setShowScanner,
  onQRScan,
  onSubmit,
}) => {
  const equipmentOptions = useMemo(() => {
    return equipmentList.map((eq) => ({
      value: eq.id,
      label: `[${eq.code}] ${eq.name}`,
      subLabel: [eq.location, eq.department].filter(Boolean).join(' • '),
      tag: eq.code,
      raw: eq,
    }));
  }, [equipmentList]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Báo sự cố thiết bị">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label>Thiết bị gặp sự cố <span className="text-destructive">*</span></Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1.5 px-2.5 text-xs"
              onClick={() => setShowScanner(true)}
            >
              <QrCode className="h-3.5 w-3.5" /> Quét QR
            </Button>
          </div>
          {showScanner ? (
            <div className="pt-1">
              <QRScanner onScanSuccess={onQRScan} onClose={() => setShowScanner(false)} />
            </div>
          ) : (
            <SearchableSelect
              options={equipmentOptions}
              value={formData.equipmentId}
              onChange={(val) => setFormData({ ...formData, equipmentId: val, functionalUnitId: '' })}
              placeholder="Nhập mã máy, tên thiết bị hoặc vị trí..."
              emptyText="Không tìm thấy thiết bị phù hợp"
              required
            />
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-primary" />
              <span>Cụm chức năng lỗi (tùy chọn)</span>
            </Label>
            {loadingUnits && (
              <span className="text-[11px] text-muted-foreground">Đang tải danh sách cụm...</span>
            )}
          </div>
          <select
            className="form-select"
            value={formData.functionalUnitId}
            onChange={(e) => setFormData({ ...formData, functionalUnitId: e.target.value })}
            disabled={loadingUnits}
          >
            <option value="">-- Toàn bộ thiết bị / Chưa phân loại cụm --</option>
            {functionalUnits.map((fu) => (
              <option key={fu.id} value={fu.id}>
                {fu.code ? `[${fu.code}] ` : ''}{fu.name} {fu.libraryItem?.category ? `(${fu.libraryItem.category})` : ''}
              </option>
            ))}
          </select>
          {formData.functionalUnitId && (
            <div className="text-xs text-primary font-medium">
              Đã chọn cụm: {functionalUnits.find((u) => u.id === formData.functionalUnitId)?.name}
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Tiêu đề sự cố <span className="text-destructive">*</span></Label>
          <Input
            type="text"
            required
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="Băng tải kêu rít, Máy dừng đột ngột..."
          />
        </div>

        <div className="space-y-1.5">
          <Label>Mức độ ưu tiên</Label>
          <select
            className="form-select"
            value={formData.priority}
            onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
          >
            <option value="URGENT">Khẩn cấp (Dừng sản xuất)</option>
            <option value="HIGH">Cao</option>
            <option value="MEDIUM">Trung bình</option>
            <option value="LOW">Thấp</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label>Mô tả hiện trạng hư hỏng <span className="text-destructive">*</span></Label>
          <Textarea
            required
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Hiện tượng, thời điểm xảy ra..."
          />
        </div>

        <div className="modal-footer pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit">
            Gửi yêu cầu
          </Button>
        </div>
      </form>
    </Modal>
  );
};
