import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Loader2,
  ExternalLink,
  Save,
  CheckCircle2,
  Wallet,
  CreditCard,
  FileText,
  Eye,
  Download,
  History,
  Cpu,
  Package,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast, useConfirmDialog } from '@/components/common/Toast';
import { usePermissions } from '@/hooks/usePermissions';
import { api } from '@/services/api';
import {
  ProcurementCase,
  ProcurementCaseStatus,
  PROCUREMENT_CATEGORY_LABELS,
  PROCUREMENT_CATEGORY_BADGE,
  PROCUREMENT_STATUS_LABELS,
  PROCUREMENT_STATUS_BADGE,
  PAYMENT_STATUS_LABELS,
  formatVnd,
  formatVnDateShort,
} from './procurement.constants';

interface ProcurementDetailModalProps {
  caseId: string | null;
  onClose: () => void;
  onOpenHandover: (c: ProcurementCase) => void;
  onChanged: () => void;
}

export const ProcurementDetailModal: React.FC<ProcurementDetailModalProps> = ({
  caseId,
  onClose,
  onOpenHandover,
  onChanged,
}) => {
  const toast = useToast();
  const { confirm } = useConfirmDialog();
  const { can } = usePermissions();

  const canManage = can('procurement:manage');
  const canHandover = can('procurement:handover');
  const canFinance = can('procurement:finance');

  const [detail, setDetail] = useState<ProcurementCase | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creatingFinance, setCreatingFinance] = useState<'ADVANCE' | 'PAYMENT' | null>(null);

  // Editable PO fields
  const [status, setStatus] = useState<ProcurementCaseStatus>('RECEIVED');
  const [vendorName, setVendorName] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [actualTotal, setActualTotal] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [actualDeliveryDate, setActualDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');

  const loadDetail = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    try {
      const res: ProcurementCase = await api.getProcurementCase(caseId);
      setDetail(res);
      setStatus(res.status);
      setVendorName(res.vendorName || '');
      setPoNumber(res.poNumber || '');
      setActualTotal(res.actualTotal != null ? String(res.actualTotal) : '');
      setExpectedDeliveryDate(
        res.expectedDeliveryDate ? new Date(res.expectedDeliveryDate).toISOString().slice(0, 10) : '',
      );
      setActualDeliveryDate(
        res.actualDeliveryDate ? new Date(res.actualDeliveryDate).toISOString().slice(0, 10) : '',
      );
      setNotes(res.notes || '');
    } catch (err: any) {
      toast.error('Lỗi tải chi tiết', err?.message || 'Không thể tải hồ sơ mua sắm');
      onClose();
    } finally {
      setLoading(false);
    }
  }, [caseId, toast, onClose]);

  useEffect(() => {
    if (caseId) void loadDetail();
    else setDetail(null);
  }, [caseId, loadDetail]);

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setSaving(true);
    try {
      await api.updateProcurementCase(detail.id, {
        status,
        vendorName: vendorName.trim() || null,
        poNumber: poNumber.trim() || null,
        actualTotal: actualTotal ? Number(actualTotal) : null,
        expectedDeliveryDate: expectedDeliveryDate || null,
        actualDeliveryDate: actualDeliveryDate || null,
        notes: notes.trim() || null,
      });
      toast.success('Đã cập nhật', `Cập nhật thông tin đặt hàng cho ${detail.code}.`);
      await loadDetail();
      onChanged();
    } catch (err: any) {
      toast.error('Cập nhật thất bại', err?.message || 'Lỗi lưu thông tin');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateFinancial = async (type: 'ADVANCE' | 'PAYMENT') => {
    if (!detail) return;
    const label = type === 'ADVANCE' ? 'Tạm ứng' : 'Thanh toán';
    const amount = Number(actualTotal || detail.actualTotal || detail.estimatedTotal || 0);
    const ok = await confirm(
      `Tạo Đề nghị ${label} trên DK Request`,
      `Hệ thống sẽ đẩy hồ sơ ${detail.code} (PR ${detail.prCode}, số tiền ${formatVnd(amount)}) sang DK Request để khởi tạo phiếu ${label}. Tiếp tục?`,
      { confirmText: `Tạo phiếu ${label}`, type: 'info' },
    );
    if (!ok) return;

    setCreatingFinance(type);
    try {
      const res =
        type === 'ADVANCE'
          ? await api.requestProcurementAdvance(detail.id, {
              amount,
              vendorName: vendorName.trim() || detail.vendorName || undefined,
            })
          : await api.requestProcurementPayment(detail.id, {
              amount,
              vendorName: vendorName.trim() || detail.vendorName || undefined,
            });
      toast.success(
        `Đã tạo phiếu ${label} trên DK Request`,
        `Mã phiếu: ${res?.requestCode || `#${res?.requestId}`}`,
      );
      await loadDetail();
      onChanged();
      if (res?.redirectUrl && /^https?:\/\//i.test(String(res.redirectUrl).trim())) {
        window.open(String(res.redirectUrl).trim(), '_blank', 'noopener,noreferrer');
      }
    } catch (err: any) {
      toast.error(`Tạo phiếu ${label} thất bại`, err?.message || 'Lỗi kết nối DK Request');
    } finally {
      setCreatingFinance(null);
    }
  };

  const handleOpenAttachment = async (attId: string, originalName: string, download = false) => {
    try {
      const blob = await api.fetchAttachmentBlob(attId, download ? 'download' : 'view');
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement('a');
        a.href = url;
        a.download = originalName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    } catch (err: any) {
      toast.error('Không mở được tệp', err?.message || 'Lỗi tải tệp');
    }
  };

  const dkWeb = (detail?.dkRequestWebUrl || 'http://localhost:3002').replace(/\/+$/, '');
  const canDoHandover =
    canHandover &&
    detail &&
    ['RECEIVED', 'ORDERING', 'DELIVERED'].includes(detail.status);

  return (
    <Dialog open={Boolean(caseId)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        {loading || !detail ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="text-sm">Đang tải hồ sơ mua sắm...</span>
          </div>
        ) : (
          <div className="space-y-5">
            <DialogHeader className="space-y-2 pr-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono font-semibold text-xs">
                  {detail.code}
                </Badge>
                <a
                  href={`${dkWeb}/requests/${detail.sourceRequestId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs font-mono text-primary hover:underline no-underline"
                >
                  PR: {detail.prCode} <ExternalLink className="h-3 w-3" />
                </a>
                <Badge
                  variant="outline"
                  className={`text-xs ${PROCUREMENT_CATEGORY_BADGE[detail.purchaseCategory]}`}
                >
                  {PROCUREMENT_CATEGORY_LABELS[detail.purchaseCategory]}
                </Badge>
                <Badge
                  variant="outline"
                  className={`text-xs ${PROCUREMENT_STATUS_BADGE[detail.status]}`}
                >
                  {PROCUREMENT_STATUS_LABELS[detail.status]}
                </Badge>
              </div>
              <DialogTitle className="text-lg font-bold leading-snug">
                {detail.title}
              </DialogTitle>
              <div className="text-xs text-muted-foreground">
                Bộ phận: <strong className="text-foreground">{detail.departmentName || '—'}</strong>
                {' • '}Người đề xuất:{' '}
                <strong className="text-foreground">
                  {detail.requesterName || '—'}
                  {detail.requesterCode ? ` (${detail.requesterCode})` : ''}
                </strong>
                {' • '}Ngày duyệt PR: {formatVnDateShort(detail.approvedAt)}
              </div>
            </DialogHeader>

            {/* Primary workflow action bar */}
            <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
              {canDoHandover && (
                <Button
                  size="sm"
                  onClick={() => onOpenHandover(detail)}
                  className="gap-1.5"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Nghiệm thu & Bàn giao (1-Click)
                </Button>
              )}

              {canFinance && !detail.advanceRequestId && detail.status !== 'PAID' && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={creatingFinance !== null}
                  onClick={() => handleCreateFinancial('ADVANCE')}
                  className="gap-1.5"
                >
                  {creatingFinance === 'ADVANCE' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Wallet className="h-3.5 w-3.5" />
                  )}
                  Tạo Phiếu Tạm ứng (DK Request)
                </Button>
              )}

              {canFinance && !detail.paymentRequestId && detail.status !== 'PAID' && (
                <Button
                  size="sm"
                  variant={detail.status === 'HANDED_OVER' ? 'default' : 'outline'}
                  disabled={creatingFinance !== null}
                  onClick={() => handleCreateFinancial('PAYMENT')}
                  className="gap-1.5"
                >
                  {creatingFinance === 'PAYMENT' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CreditCard className="h-3.5 w-3.5" />
                  )}
                  Tạo Đề nghị Thanh toán (DK Request)
                </Button>
              )}

              {detail.advanceRequestId && (
                <a
                  href={`${dkWeb}/requests/${detail.advanceRequestId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:underline no-underline"
                >
                  Phiếu Tạm ứng: {detail.advanceRequestCode || `#${detail.advanceRequestId}`}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}

              {detail.paymentRequestId && (
                <a
                  href={`${dkWeb}/requests/${detail.paymentRequestId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-700 hover:underline no-underline"
                >
                  Phiếu Thanh toán: {detail.paymentRequestCode || `#${detail.paymentRequestId}`}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* Financial & PO tracking form */}
            <Card className="p-4">
              <form onSubmit={handleSaveTracking} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground m-0">
                    Theo dõi đặt hàng (PO) & Giao nhận
                  </h4>
                  <Badge variant="outline" className="text-[11px]">
                    Tài chính: {PAYMENT_STATUS_LABELS[detail.paymentStatus]}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="space-y-1">
                    <Label htmlFor="det-status" className="text-xs">Trạng thái hồ sơ</Label>
                    <select
                      id="det-status"
                      name="status"
                      disabled={!canManage || detail.status === 'PAID'}
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ProcurementCaseStatus)}
                      className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs shadow-sm"
                    >
                      {Object.entries(PROCUREMENT_STATUS_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="det-vendor" className="text-xs">Nhà cung cấp</Label>
                    <Input
                      id="det-vendor"
                      name="vendorName"
                      disabled={!canManage}
                      value={vendorName}
                      onChange={(e) => setVendorName(e.target.value)}
                      placeholder="Tên nhà cung cấp..."
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="det-po" className="text-xs">Số đơn hàng (PO)</Label>
                    <Input
                      id="det-po"
                      name="poNumber"
                      disabled={!canManage}
                      value={poNumber}
                      onChange={(e) => setPoNumber(e.target.value)}
                      placeholder="VD: PO-2026-0042"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="det-actual" className="text-xs">
                      Giá trị thực tế (Dự toán: {formatVnd(detail.estimatedTotal)})
                    </Label>
                    <Input
                      id="det-actual"
                      name="actualTotal"
                      type="number"
                      min={0}
                      disabled={!canManage}
                      value={actualTotal}
                      onChange={(e) => setActualTotal(e.target.value)}
                      placeholder={String(detail.estimatedTotal || 0)}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="det-exp-del" className="text-xs">Ngày dự kiến giao</Label>
                    <Input
                      id="det-exp-del"
                      name="expectedDeliveryDate"
                      type="date"
                      disabled={!canManage}
                      value={expectedDeliveryDate}
                      onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="det-act-del" className="text-xs">Ngày giao thực tế</Label>
                    <Input
                      id="det-act-del"
                      name="actualDeliveryDate"
                      type="date"
                      disabled={!canManage}
                      value={actualDeliveryDate}
                      onChange={(e) => setActualDeliveryDate(e.target.value)}
                    />
                  </div>

                  <div className="sm:col-span-3 space-y-1">
                    <Label htmlFor="det-notes" className="text-xs">Ghi chú</Label>
                    <Textarea
                      id="det-notes"
                      name="notes"
                      rows={2}
                      disabled={!canManage}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Thông tin giao hàng, tiến độ đặt hàng..."
                    />
                  </div>
                </div>

                {canManage && (
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={saving} className="gap-1.5">
                      {saving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      Lưu tiến độ đặt hàng
                    </Button>
                  </div>
                )}
              </form>
            </Card>

            {/* Items Table */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold text-foreground m-0">
                Danh mục hàng hóa / thiết bị ({detail.items?.length || 0})
              </h4>
              <div className="rounded-lg border border-border overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-muted/50 text-left text-[11px] text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Tên hàng hóa / Thiết bị</th>
                      <th className="px-3 py-2">ĐVT</th>
                      <th className="px-3 py-2 text-right">SL</th>
                      <th className="px-3 py-2 text-right">Đơn giá dự toán</th>
                      <th className="px-3 py-2">Kết quả bàn giao</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {(detail.items || []).map((it) => (
                      <tr key={it.id}>
                        <td className="px-3 py-2 text-muted-foreground">{it.lineNo}</td>
                        <td className="px-3 py-2">
                          <div className="font-medium text-foreground">{it.itemName}</div>
                          {it.specification && (
                            <div className="text-[11px] text-muted-foreground">
                              {it.specification}
                            </div>
                          )}
                          {it.serialNumber && (
                            <div className="text-[11px] font-mono text-muted-foreground">
                              SN: {it.serialNumber}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">{it.unit || '—'}</td>
                        <td className="px-3 py-2 text-right font-semibold">{it.quantity}</td>
                        <td className="px-3 py-2 text-right">
                          {formatVnd(it.actualUnitPrice ?? it.estimatedUnitPrice)}
                        </td>
                        <td className="px-3 py-2">
                          {it.createdEquipmentCode ? (
                            <Link
                              to={`/equipment?search=${encodeURIComponent(it.createdEquipmentCode)}`}
                              onClick={onClose}
                              className="inline-flex items-center gap-1 font-mono text-primary hover:underline"
                            >
                              <Cpu className="h-3 w-3" /> {it.createdEquipmentCode}
                            </Link>
                          ) : it.inventoryItemId ? (
                            <Link
                              to="/spare-parts"
                              onClick={onClose}
                              className="inline-flex items-center gap-1 text-primary hover:underline"
                            >
                              <Package className="h-3 w-3" /> Đã nhập kho
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">Chờ bàn giao</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Handover records */}
            {detail.handovers && detail.handovers.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-foreground m-0">
                  Biên bản nghiệm thu & bàn giao ({detail.handovers.length})
                </h4>
                {detail.handovers.map((ho) => {
                  let codes: string[] = [];
                  try {
                    codes = ho.createdEquipmentCodesJson
                      ? JSON.parse(ho.createdEquipmentCodesJson)
                      : [];
                  } catch {}
                  return (
                    <Card key={ho.id} className="p-3.5 text-xs space-y-1.5 bg-teal-50/40 border-teal-200">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-teal-900">
                          {ho.handoverCode} • Ngày {formatVnDateShort(ho.handoverDate)}
                        </div>
                        {ho.warrantyMonths != null && (
                          <Badge variant="outline" className="bg-white">
                            Bảo hành {ho.warrantyMonths} tháng
                          </Badge>
                        )}
                      </div>
                      <div className="text-muted-foreground">
                        Vị trí: <strong className="text-foreground">{ho.locationName || '—'}</strong>
                        {' • '}Người nhận:{' '}
                        <strong className="text-foreground">{ho.receivedByName || '—'}</strong>
                        {' • '}Kỹ thuật:{' '}
                        <strong className="text-foreground">{ho.technicalLeadName || '—'}</strong>
                      </div>
                      {codes.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-muted-foreground">Mã thiết bị đã sinh:</span>
                          {codes.map((c) => (
                            <Link
                              key={c}
                              to={`/equipment?search=${encodeURIComponent(c)}`}
                              onClick={onClose}
                              className="rounded border border-primary/30 bg-white px-2 py-0.5 font-mono font-semibold text-primary hover:underline no-underline"
                            >
                              {c}
                            </Link>
                          ))}
                        </div>
                      )}
                      {ho.inventoryReceiptCode && (
                        <div className="pt-1">
                          Phiếu nhập kho:{' '}
                          <Link
                            to="/spare-parts"
                            onClick={onClose}
                            className="font-mono font-semibold text-primary hover:underline"
                          >
                            {ho.inventoryReceiptCode}
                          </Link>
                        </div>
                      )}
                      {ho.notes && <div className="italic text-muted-foreground">{ho.notes}</div>}
                    </Card>
                  );
                })}
              </div>
            )}

            {/* Attachments */}
            {detail.attachments && detail.attachments.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-foreground m-0 flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-primary" />
                  Tài liệu & Biên bản đính kèm ({detail.attachments.length})
                </h4>
                <div className="space-y-1.5">
                  {detail.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-1.5 text-xs"
                    >
                      <span className="truncate font-medium">{att.originalName}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs gap-1"
                          onClick={() => handleOpenAttachment(att.id, att.originalName, false)}
                        >
                          <Eye className="h-3.5 w-3.5" /> Xem
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs gap-1"
                          onClick={() => handleOpenAttachment(att.id, att.originalName, true)}
                        >
                          <Download className="h-3.5 w-3.5" /> Tải
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* History */}
            {detail.workflowHistory && detail.workflowHistory.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-foreground m-0 flex items-center gap-1.5">
                  <History className="h-4 w-4 text-muted-foreground" />
                  Lịch sử đồng bộ & xử lý
                </h4>
                <div className="rounded-lg border border-border divide-y divide-border text-xs">
                  {detail.workflowHistory.slice(0, 12).map((h) => (
                    <div key={h.id} className="px-3 py-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-medium text-foreground">
                          {h.actedBy?.name || 'DK Request Sync'}
                        </span>
                        <span className="text-muted-foreground"> • {h.comment || h.action}</span>
                      </div>
                      <span className="text-[11px] text-muted-foreground shrink-0">
                        {new Date(h.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
