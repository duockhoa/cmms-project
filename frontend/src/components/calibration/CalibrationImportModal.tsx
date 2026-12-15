import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/common/Toast';
import { api } from '@/services/api';

interface CalibrationImportModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface ParsedRow {
  department: string;
  name: string;
  internalCode: string;
  indicator: string;
  lastCalibrationDate: string;
  nextDueDate: string;
  notes: string;
  location: string;
}

function normalizeHeader(h: string): string {
  return String(h || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function formatExcelCellDate(val: any): string {
  if (val === undefined || val === null || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const yyyy = val.getFullYear();
    const mm = String(val.getMonth() + 1).padStart(2, '0');
    const dd = String(val.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(val).trim();
}

export const CalibrationImportModal: React.FC<CalibrationImportModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const toast = useToast();
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('skip');
  const [importing, setImporting] = useState(false);

  const resetState = () => {
    setFileName('');
    setRows([]);
    setDuplicateMode('skip');
  };

  const handleClose = () => {
    if (importing) return;
    resetState();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const buf = await file.arrayBuffer();
      const workbook = XLSX.read(buf, { type: 'array', cellDates: true });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rawMatrix: any[][] = XLSX.utils.sheet_to_json(firstSheet, {
        header: 1,
        defval: '',
        blankrows: false,
      });

      // Find header row (contains "Tên thiết bị" or "Bộ phận quản lý")
      let headerIdx = -1;
      for (let i = 0; i < Math.min(rawMatrix.length, 15); i++) {
        const joined = rawMatrix[i].map(normalizeHeader).join('|');
        if (joined.includes('ten thiet bi') || joined.includes('bo phan quan ly')) {
          headerIdx = i;
          break;
        }
      }

      if (headerIdx === -1) {
        toast.error(
          'Không nhận diện được cột dữ liệu',
          'File cần có dòng tiêu đề chứa "Bộ phận quản lý" và "Tên thiết bị".',
        );
        return;
      }

      const headers = rawMatrix[headerIdx].map(normalizeHeader);
      const findCol = (candidates: string[]) =>
        headers.findIndex((h) => candidates.some((c) => h.includes(c)));

      const colDept = findCol(['bo phan quan ly', 'bo phan']);
      const colName = findCol(['ten thiet bi']);
      const colCode = findCol(['ma so', 'ma thiet bi', 'ma noi bo']);
      const colIndicator = findCol(['chi tieu', 'bo phan/ chi tieu', 'chi tieu hieu chuan']);
      const colLastDate = findCol(['ngay hieu chuan truoc', 'ngay hc truoc', 'ngay kiem dinh truoc']);
      const colNextDate = findCol(['ngay hieu chuan toi', 'ngay hc toi', 'ngay den han', 'ngay kiem dinh toi']);
      const colNotes = findCol(['ghi chu']);
      const colLocation = findCol(['location', 'vi tri']);

      const parsed: ParsedRow[] = [];
      let lastDept = '';

      for (let i = headerIdx + 1; i < rawMatrix.length; i++) {
        const r = rawMatrix[i];
        const deptCell = colDept >= 0 ? String(r[colDept] || '').trim() : '';
        if (deptCell) lastDept = deptCell;

        const nameCell = colName >= 0 ? String(r[colName] || '').trim() : '';
        if (!nameCell) continue;

        const codeCell = colCode >= 0 ? String(r[colCode] || '').trim() : '';
        const indicatorCell = colIndicator >= 0 ? String(r[colIndicator] || '').trim() : '';
        const lastDateCell = colLastDate >= 0 ? formatExcelCellDate(r[colLastDate]) : '';
        const nextDateCell = colNextDate >= 0 ? formatExcelCellDate(r[colNextDate]) : '';
        const notesCell = colNotes >= 0 ? String(r[colNotes] || '').trim() : '';
        const locationCell = colLocation >= 0 ? String(r[colLocation] || '').trim() : '';

        parsed.push({
          department: lastDept || 'Chưa phân loại',
          name: nameCell,
          internalCode: codeCell,
          indicator: indicatorCell || 'Khác',
          lastCalibrationDate: lastDateCell,
          nextDueDate: nextDateCell,
          notes: notesCell,
          location: locationCell,
        });
      }

      if (parsed.length === 0) {
        toast.warning('File trống', 'Không tìm thấy dòng thiết bị nào hợp lệ trong file.');
        return;
      }

      setFileName(file.name);
      setRows(parsed);
    } catch (err: any) {
      toast.error('Đọc file thất bại', err?.message || 'File Excel/CSV không hợp lệ');
    }
  };

  const missingCodeCount = rows.filter((r) => !r.internalCode).length;

  const handleImport = async () => {
    if (rows.length === 0) return;
    setImporting(true);
    try {
      const res = await api.importCalibrationBulk({
        rows: rows.map((r) => ({
          department: r.department,
          name: r.name,
          internalCode: r.internalCode || undefined,
          indicator: r.indicator,
          lastCalibrationDate: r.lastCalibrationDate || undefined,
          nextDueDate: r.nextDueDate || undefined,
          notes: r.notes || undefined,
          location: r.location || undefined,
        })),
        duplicateMode,
      });

      toast.success(
        'Import hoàn tất',
        `Tạo mới: ${res?.created ?? 0} • Cập nhật: ${res?.updated ?? 0} • Bỏ qua: ${res?.skipped ?? 0}${
          res?.errors?.length ? ` • Lỗi: ${res.errors.length}` : ''
        }`,
      );
      onSuccess();
      resetState();
      onClose();
    } catch (err: any) {
      toast.error('Import thất bại', err?.message || 'Lỗi khi import dữ liệu');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Import danh sách Kiểm định & Hiệu chuẩn (Excel / CSV)
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-y-auto pr-1">
          <div className="rounded-lg border border-dashed border-border bg-muted/30 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-foreground">
                Hỗ trợ trực tiếp file xuất từ Google Sheet theo dõi kiểm định/hiệu chuẩn
              </div>
              <div className="text-muted-foreground">
                Tự động điền bộ phận cho ô gộp (merged cells), tự phân nhóm đại lượng đo và liên kết máy chính theo mã cũ.
              </div>
            </div>
            <div>
              <input
                type="file"
                id="cal-import-file"
                className="hidden"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
              />
              <Button type="button" variant="outline" size="sm" asChild>
                <label htmlFor="cal-import-file" className="cursor-pointer gap-1.5">
                  <Upload className="h-4 w-4" />
                  {fileName ? 'Chọn file khác' : 'Chọn file Excel / CSV'}
                </label>
              </Button>
            </div>
          </div>

          {rows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="font-mono">
                    {fileName}
                  </Badge>
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                    {rows.length} thiết bị hợp lệ
                  </Badge>
                  {missingCodeCount > 0 && (
                    <Badge variant="outline" className="bg-amber-50 text-amber-800 border-amber-200 gap-1">
                      <AlertTriangle className="h-3 w-3" /> {missingCodeCount} thiết bị chưa có mã nội bộ
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Label htmlFor="import-dup-mode" className="text-xs text-muted-foreground">
                    Khi trùng mã nội bộ:
                  </Label>
                  <select
                    id="import-dup-mode"
                    value={duplicateMode}
                    onChange={(e) => setDuplicateMode(e.target.value as 'skip' | 'update')}
                    className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="skip">Bỏ qua dòng trùng</option>
                    <option value="update">Cập nhật thông tin mới</option>
                  </select>
                </div>
              </div>

              <div className="rounded-lg border border-border overflow-x-auto max-h-[340px]">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-muted/60 sticky top-0 z-10">
                    <tr className="border-b border-border text-left">
                      <th className="px-2.5 py-2 font-semibold">#</th>
                      <th className="px-2.5 py-2 font-semibold">Bộ phận</th>
                      <th className="px-2.5 py-2 font-semibold">Tên thiết bị</th>
                      <th className="px-2.5 py-2 font-semibold">Mã số</th>
                      <th className="px-2.5 py-2 font-semibold">Chỉ tiêu HC</th>
                      <th className="px-2.5 py-2 font-semibold">HC trước</th>
                      <th className="px-2.5 py-2 font-semibold">HC tới</th>
                      <th className="px-2.5 py-2 font-semibold">Vị trí</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.slice(0, 50).map((r, idx) => (
                      <tr key={idx} className="hover:bg-muted/30">
                        <td className="px-2.5 py-1.5 text-muted-foreground">{idx + 1}</td>
                        <td className="px-2.5 py-1.5 whitespace-nowrap">{r.department}</td>
                        <td className="px-2.5 py-1.5 font-medium max-w-[220px] truncate" title={r.name}>
                          {r.name}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono">
                          {r.internalCode ? (
                            r.internalCode
                          ) : (
                            <span className="text-amber-700 italic">Chưa có mã</span>
                          )}
                        </td>
                        <td className="px-2.5 py-1.5 max-w-[160px] truncate" title={r.indicator}>
                          {r.indicator}
                        </td>
                        <td className="px-2.5 py-1.5 whitespace-nowrap">{r.lastCalibrationDate || '—'}</td>
                        <td className="px-2.5 py-1.5 whitespace-nowrap">{r.nextDueDate || '—'}</td>
                        <td className="px-2.5 py-1.5 max-w-[140px] truncate" title={r.location}>
                          {r.location || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > 50 && (
                  <div className="px-3 py-2 text-center text-xs text-muted-foreground bg-muted/30 border-t border-border">
                    Đang hiển thị xem trước 50 / {rows.length} dòng. Toàn bộ {rows.length} dòng sẽ được import.
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <DialogFooter className="pt-3 border-t border-border sm:justify-end">
          <Button type="button" variant="outline" onClick={handleClose} disabled={importing}>
            Hủy
          </Button>
          <Button type="button" onClick={handleImport} disabled={rows.length === 0 || importing}>
            {importing ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                Đang import...
              </>
            ) : (
              <>
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                Xác nhận Import ({rows.length} thiết bị)
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
