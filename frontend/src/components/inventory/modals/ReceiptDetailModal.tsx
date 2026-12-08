import React from 'react';
import { Printer, Building2, Calendar, FileText, User } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { Button } from '../../ui/button';

interface ReceiptDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  receipt: any | null;
  loading: boolean;
}

export const ReceiptDetailModal: React.FC<ReceiptDetailModalProps> = ({
  isOpen,
  onClose,
  receipt,
  loading,
}) => {
  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={receipt ? `Chi tiết phiếu nhập: ${receipt.receiptCode}` : 'Chi tiết phiếu nhập kho'}
      maxWidth="800px"
    >
      {loading || !receipt ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          Đang tải thông tin phiếu nhập...
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Metadata Card */}
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/40 p-3.5 text-[13px] sm:grid-cols-3">
            <div>
              <span className="mb-0.5 flex items-center gap-1 text-[11.5px] text-muted-foreground">
                <Building2 className="h-3.5 w-3.5" /> Nhà cung cấp:
              </span>
              <strong className="text-sm text-foreground">
                {receipt.supplierName || 'Mua lẻ / Nhập nội bộ'}
              </strong>
            </div>

            <div>
              <span className="mb-0.5 flex items-center gap-1 text-[11.5px] text-muted-foreground">
                <FileText className="h-3.5 w-3.5" /> Hóa đơn chứng từ:
              </span>
              <strong className="text-foreground">{receipt.invoiceNumber || '---'}</strong>
            </div>

            <div>
              <span className="mb-0.5 flex items-center gap-1 text-[11.5px] text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" /> Ngày nhập kho:
              </span>
              <strong className="text-foreground">
                {receipt.receivedDate ? new Date(receipt.receivedDate).toLocaleDateString('vi-VN') : '---'}
              </strong>
            </div>

            <div>
              <span className="mb-0.5 flex items-center gap-1 text-[11.5px] text-muted-foreground">
                <User className="h-3.5 w-3.5" /> Người lập phiếu:
              </span>
              <strong className="text-foreground">{receipt.createdBy?.name || 'Thủ kho'}</strong>
            </div>

            <div className="sm:col-span-2">
              <span className="mb-0.5 block text-[11.5px] text-muted-foreground">
                Ghi chú:
              </span>
              <span className="text-foreground">{receipt.notes || 'Không có ghi chú thêm.'}</span>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-foreground">
                  <th className="w-10 px-2.5 py-2 text-center font-semibold">#</th>
                  <th className="w-[110px] px-2.5 py-2 text-left font-semibold">Mã VT</th>
                  <th className="min-w-[180px] px-2.5 py-2 text-left font-semibold">Tên phụ tùng</th>
                  <th className="w-16 px-2.5 py-2 text-center font-semibold">ĐVT</th>
                  <th className="w-20 px-2.5 py-2 text-center font-semibold">Số lượng</th>
                  <th className="w-[115px] px-2.5 py-2 text-right font-semibold">Đơn giá (đ)</th>
                  <th className="w-[125px] px-2.5 py-2 text-right font-semibold">Thành tiền (đ)</th>
                  <th className="w-[115px] px-2.5 py-2 text-left font-semibold">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {(receipt.items || []).map((it: any, idx: number) => (
                  <tr key={it.id || idx} className="hover:bg-muted/30">
                    <td className="px-2.5 py-2 text-center text-muted-foreground">{idx + 1}</td>
                    <td className="px-2.5 py-2 font-mono font-semibold text-primary">
                      {it.inventoryItem?.itemCode || '---'}
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="font-semibold text-foreground">{it.inventoryItem?.name || '---'}</div>
                      {it.inventoryItem?.location && (
                        <div className="text-[11px] text-muted-foreground">Vị trí: {it.inventoryItem.location}</div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-center text-foreground">{it.inventoryItem?.unit || '---'}</td>
                    <td className="px-2.5 py-2 text-center font-bold text-emerald-600 dark:text-emerald-400">
                      +{it.quantity}
                    </td>
                    <td className="px-2.5 py-2 text-right text-foreground">
                      {(it.unitPrice || 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="px-2.5 py-2 text-right font-bold text-teal-700 dark:text-teal-400">
                      {(it.totalPrice || 0).toLocaleString('vi-VN')} đ
                    </td>
                    <td className="px-2.5 py-2 text-muted-foreground">{it.notes || '---'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border bg-muted/40 font-extrabold">
                  <td colSpan={6} className="px-2.5 py-2.5 text-right text-foreground">
                    Tổng cộng tiền hàng:
                  </td>
                  <td className="px-2.5 py-2.5 text-right text-sm text-teal-700 dark:text-teal-400">
                    {(receipt.totalAmount || 0).toLocaleString('vi-VN')} đ
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Modal Footer */}
          <div className="mt-1 flex items-center justify-between gap-2">
            <Button type="button" variant="outline" onClick={handlePrint} className="gap-1.5">
              <Printer className="h-4 w-4" /> In phiếu nhập (A4)
            </Button>

            <Button type="button" onClick={onClose}>
              Đóng
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
