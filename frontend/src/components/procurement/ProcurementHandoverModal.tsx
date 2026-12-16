import React, { useState, useEffect } from 'react';
import { Loader2, CheckCircle2, Upload, FileText, X, Cpu, Package } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/common/Toast';
import { api } from '@/services/api';
import {
  ProcurementCase,
  PROCUREMENT_CATEGORY_LABELS,
} from './procurement.constants';

interface ProcurementHandoverModalProps {
  open: boolean;
  onClose: () => void;
  procurementCase: ProcurementCase | null;
  locations: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string }>;
  inventoryItems: Array<{ id: string; itemCode: string; name: string; unit: string }>;
  onSuccess: () => void;
}

export const ProcurementHandoverModal: React.FC<ProcurementHandoverModalProps> = ({
  open,
  onClose,
  procurementCase,
  locations,
  categories,
  inventoryItems,
  onSuccess,
}) => {
  const toast = useToast();
  const isNewEquipment = procurementCase?.purchaseCategory === 'NEW_EQUIPMENT';

  const [handoverDate, setHandoverDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [locationId, setLocationId] = useState('');
  const [locationName, setLocationName] = useState('');
  const [equipmentCategory, setEquipmentCategory] = useState('Thiết bị sản xuất');
  const [receivedByName, setReceivedByName] = useState('');
  const [technicalLeadName, setTechnicalLeadName] = useState('');
  const [warrantyMonths, setWarrantyMonths] = useState('12');
  const [notes, setNotes] = useState('');
  const [itemOverrides, setItemOverrides] = useState<
    Record<string, { serialNumber: string; actualUnitPrice: string; inventoryItemId: string }>
  >({});
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !procurementCase) return;
    setHandoverDate(new Date().toISOString().slice(0, 10));
    setLocationId('');
    setLocationName(procurementCase.departmentName || '');
    setEquipmentCategory(categories[0]?.name || 'Thiết bị sản xuất');
    setReceivedByName(procurementCase.requesterName || '');
    setTechnicalLeadName('');
    setWarrantyMonths('12');
    setNotes('');
    setFiles([]);

    const init: Record<
      string,
      { serialNumber: string; actualUnitPrice: string; inventoryItemId: string }
    > = {};
    for (const it of procurementCase.items || []) {
      init[it.id] = {
        serialNumber: it.serialNumber || '',
        actualUnitPrice: String(it.actualUnitPrice ?? it.estimatedUnitPrice ?? 0),
        inventoryItemId: it.inventoryItemId || '',
      };
    }
    setItemOverrides(init);
  }, [open, procurementCase, categories]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    const valid = picked.filter((f) => {
      if (f.size > 10 * 1024 * 1024) {
        toast.warning('Tệp quá lớn', `"${f.name}" vượt quá 10MB.`);
        return false;
      }
      return true;
    });
    setFiles((prev) => [...prev, ...valid]);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!procurementCase) return;
    setSubmitting(true);
    try {
      // 1. Upload biên bản PDF/ảnh trước (nếu có)
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('entityType', 'EquipmentProcurementCase');
        fd.append('entityId', procurementCase.id);
        fd.append('description', `Biên bản nghiệm thu & bàn giao (${procurementCase.code})`);
        const uploaded = await api.uploadAttachment(fd);
        if (uploaded?.storagePath) {
          uploadedUrls.push(`/${String(uploaded.storagePath).replace(/^\/+/, '')}`);
        }
      }

      // 2. Gọi API 1-Click Handover
      const res = await api.handoverProcurementCase(procurementCase.id, {
        handoverDate,
        locationId: locationId || undefined,
        locationName: locationName.trim() || undefined,
        receivedByName: receivedByName.trim() || undefined,
        technicalLeadName: technicalLeadName.trim() || undefined,
        warrantyMonths: warrantyMonths ? Number(warrantyMonths) : undefined,
        equipmentCategory: isNewEquipment ? equipmentCategory : undefined,
        notes: notes.trim() || undefined,
        attachmentUrls: uploadedUrls,
        items: (procurementCase.items || []).map((it) => {
          const ov = itemOverrides[it.id];
          return {
            itemId: it.id,
            serialNumber: ov?.serialNumber?.trim() || undefined,
            actualUnitPrice: ov?.actualUnitPrice ? Number(ov.actualUnitPrice) : undefined,
            inventoryItemId: ov?.inventoryItemId || undefined,
          };
        }),
      });

      const createdEq: string[] = res?.createdEquipmentCodes || [];
      const receiptCode: string | null = res?.inventoryReceiptCode || null;

      toast.success(
        'Nghiệm thu & Bàn giao thành công',
        createdEq.length > 0
          ? `Đã sinh ${createdEq.length} mã thiết bị mới: ${createdEq.join(', ')}`
          : receiptCode
            ? `Đã tự động nhập kho phụ tùng — Phiếu nhập: ${receiptCode}`
            : 'Đã hoàn tất bàn giao hồ sơ mua sắm.',
      );

      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error('Bàn giao thất bại', err?.message || 'Không thể hoàn tất nghiệm thu bàn giao');
    } finally {
      setSubmitting(false);
    }
  };

  if (!procurementCase) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !submitting && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-6 py-4 border-b border-border shrink-0">
          <DialogTitle className="flex items-center gap-2">
            {isNewEquipment ? (
              <Cpu className="h-5 w-5 text-primary" />
            ) : (
              <Package className="h-5 w-5 text-primary" />
            )}
            Nghiệm thu & Bàn giao • {procurementCase.code}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            <div className="rounded-lg border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className="font-mono">
                  {procurementCase.prCode}
                </Badge>
                <Badge variant="secondary">
                  {PROCUREMENT_CATEGORY_LABELS[procurementCase.purchaseCategory]}
                </Badge>
                <span className="font-semibold text-foreground">{procurementCase.title}</span>
              </div>
              <p className="text-muted-foreground m-0">
                {isNewEquipment
                  ? 'Sau khi xác nhận, hệ thống sẽ tự động sinh mã Thiết bị (EQ-xxxx) trong Danh mục Thiết bị và đẩy trạng thái sang DK Request.'
                  : 'Sau khi xác nhận, hệ thống sẽ tự động tạo Phiếu nhập kho (InventoryReceipt), cộng tồn kho vật tư và đẩy trạng thái sang DK Request.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="ho-date">Ngày nghiệm thu & bàn giao</Label>
                <Input
                  id="ho-date"
                  name="handoverDate"
                  type="date"
                  value={handoverDate}
                  onChange={(e) => setHandoverDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ho-loc">Vị trí lắp đặt / Kho nhập</Label>
                <Input
                  id="ho-loc"
                  name="locationName"
                  list="ho-loc-list"
                  value={locationName}
                  onChange={(e) => {
                    setLocationName(e.target.value);
                    const found = locations.find((l) => l.name === e.target.value);
                    setLocationId(found?.id || '');
                  }}
                  placeholder="VD: Xưởng TPBVSK - Phòng dập viên"
                />
                <datalist id="ho-loc-list">
                  {locations.map((l) => (
                    <option key={l.id} value={l.name} />
                  ))}
                </datalist>
              </div>

              {isNewEquipment && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="ho-cat">Loại thiết bị (CMMS)</Label>
                    <Input
                      id="ho-cat"
                      name="equipmentCategory"
                      list="ho-cat-list"
                      value={equipmentCategory}
                      onChange={(e) => setEquipmentCategory(e.target.value)}
                      placeholder="VD: Thiết bị sản xuất, Phụ trợ..."
                    />
                    <datalist id="ho-cat-list">
                      {categories.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ho-warranty">Thời hạn bảo hành (tháng)</Label>
                    <Input
                      id="ho-warranty"
                      name="warrantyMonths"
                      type="number"
                      min={0}
                      max={120}
                      value={warrantyMonths}
                      onChange={(e) => setWarrantyMonths(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="ho-receiver">Người nhận bàn giao</Label>
                <Input
                  id="ho-receiver"
                  name="receivedByName"
                  value={receivedByName}
                  onChange={(e) => setReceivedByName(e.target.value)}
                  placeholder="Đại diện bộ phận sử dụng / Thủ kho"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ho-tech">Kỹ thuật phụ trách nghiệm thu</Label>
                <Input
                  id="ho-tech"
                  name="technicalLeadName"
                  value={technicalLeadName}
                  onChange={(e) => setTechnicalLeadName(e.target.value)}
                  placeholder="Kỹ sư phụ trách lắp đặt / kiểm tra"
                />
              </div>
            </div>

            {/* Per-item serial / price / inventory mapping */}
            <div className="space-y-2">
              <Label>Chi tiết hạng mục bàn giao ({procurementCase.items?.length || 0})</Label>
              <div className="space-y-2">
                {(procurementCase.items || []).map((it) => {
                  const ov = itemOverrides[it.id] || {
                    serialNumber: '',
                    actualUnitPrice: '',
                    inventoryItemId: '',
                  };
                  return (
                    <div
                      key={it.id}
                      className="rounded-lg border border-border bg-muted/20 p-3 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          #{it.lineNo}. {it.itemName}
                        </span>
                        <Badge variant="outline">
                          SL: {it.quantity} {it.unit || 'Cái'}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {isNewEquipment ? (
                          <div className="space-y-1">
                            <Label className="text-[11px] text-muted-foreground">
                              Số Serial (nếu có)
                            </Label>
                            <Input
                              className="h-8 text-xs"
                              value={ov.serialNumber}
                              onChange={(e) =>
                                setItemOverrides((prev) => ({
                                  ...prev,
                                  [it.id]: { ...ov, serialNumber: e.target.value },
                                }))
                              }
                              placeholder="VD: SN-2026-8891"
                            />
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <Label className="text-[11px] text-muted-foreground">
                              Gắn vào mã vật tư kho (để trống = tự tạo mới)
                            </Label>
                            <select
                              value={ov.inventoryItemId}
                              onChange={(e) =>
                                setItemOverrides((prev) => ({
                                  ...prev,
                                  [it.id]: { ...ov, inventoryItemId: e.target.value },
                                }))
                              }
                              className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                            >
                              <option value="">-- Tự tạo mã vật tư mới trong kho --</option>
                              {inventoryItems.map((inv) => (
                                <option key={inv.id} value={inv.id}>
                                  {inv.itemCode} — {inv.name} ({inv.unit})
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="space-y-1">
                          <Label className="text-[11px] text-muted-foreground">
                            Đơn giá thực tế (VNĐ)
                          </Label>
                          <Input
                            type="number"
                            min={0}
                            className="h-8 text-xs"
                            value={ov.actualUnitPrice}
                            onChange={(e) =>
                              setItemOverrides((prev) => ({
                                ...prev,
                                [it.id]: { ...ov, actualUnitPrice: e.target.value },
                              }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Biên bản upload */}
            <div className="space-y-1.5">
              <Label>Đính kèm Biên bản nghiệm thu & bàn giao (PDF / Ảnh)</Label>
              <div className="rounded-lg border border-dashed border-border bg-muted/20 p-3 space-y-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <input
                    type="file"
                    id="ho-files"
                    className="hidden"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                    onChange={handleFilePick}
                  />
                  <Button type="button" variant="outline" size="sm" asChild>
                    <label htmlFor="ho-files" className="cursor-pointer gap-1.5">
                      <Upload className="h-3.5 w-3.5" /> Chọn file Biên bản...
                    </label>
                  </Button>
                  <span className="text-xs text-muted-foreground">
                    File sẽ tự động gửi kèm khi tạo Đề nghị Thanh toán sang DK Request
                  </span>
                </div>

                {files.length > 0 && (
                  <div className="space-y-1">
                    {files.map((f, idx) => (
                      <div
                        key={`${f.name}-${idx}`}
                        className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span className="truncate font-medium">{f.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive bg-transparent border-0 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ho-notes">Ghi chú nghiệm thu</Label>
              <Textarea
                id="ho-notes"
                name="notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Kết quả chạy thử, tình trạng đóng gói, phụ kiện kèm theo..."
              />
            </div>
          </div>

          <DialogFooter className="px-6 py-3.5 border-t border-border shrink-0 sm:justify-end bg-card">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Hủy
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  Đang xử lý...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-1.5 h-4 w-4" />
                  {isNewEquipment
                    ? 'Xác nhận Bàn giao & Sinh Mã Thiết bị'
                    : 'Xác nhận Nghiệm thu & Nhập kho'}
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
