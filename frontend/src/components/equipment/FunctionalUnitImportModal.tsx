import React, { useState, useRef } from 'react';
import { Upload, Download, FileSpreadsheet, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface FixedEquipmentInfo {
  id: string;
  code: string;
  oldCode?: string | null;
  name: string;
}

interface FunctionalUnitImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  fixedEquipment?: FixedEquipmentInfo;
}

interface ParsedUnitRow {
  rowNumber: number;
  equipmentId?: string;
  equipmentKey: string;
  name: string;
  code?: string;
  category?: string;
  description?: string;
  status?: string;
  orderIndex?: string;
  clientError?: string;
}

interface ImportServerError {
  rowNumber: number;
  equipmentKey?: string;
  name?: string;
  reason: string;
}

interface ImportResult {
  totalRows: number;
  createdCount: number;
  skippedCount: number;
  errors: ImportServerError[];
  created: Array<{ id: string; code: string; name: string; equipmentCode: string; equipmentName: string }>;
}

const TEMPLATE_COLUMNS = [
  { key: 'equipmentKey', header: 'Mã / Tên thiết bị (*)', width: 26 },
  { key: 'name', header: 'Tên cụm chức năng (*)', width: 28 },
  { key: 'code', header: 'Mã cụm chức năng', width: 20 },
  { key: 'category', header: 'Nhóm / Loại cụm', width: 18 },
  { key: 'status', header: 'Trạng thái', width: 20 },
  { key: 'orderIndex', header: 'Thứ tự', width: 12 },
  { key: 'description', header: 'Mô tả chi tiết', width: 36 },
] as const;

const HEADER_TO_KEY: Record<string, string> = {
  'mã / tên thiết bị (*)': 'equipmentKey',
  'mã / tên thiết bị': 'equipmentKey',
  'mã thiết bị (*)': 'equipmentKey',
  'mã thiết bị': 'equipmentKey',
  'mã cũ / nhận diện': 'equipmentKey',
  'tên thiết bị': 'equipmentKey',
  'equipmentkey': 'equipmentKey',
  'equipmentcode': 'equipmentKey',
  'tên cụm chức năng (*)': 'name',
  'tên cụm chức năng': 'name',
  'cụm chức năng': 'name',
  'name': 'name',
  'mã cụm chức năng': 'code',
  'mã cụm': 'code',
  'code': 'code',
  'nhóm / loại cụm': 'category',
  'nhóm': 'category',
  'loại': 'category',
  'category': 'category',
  'trạng thái': 'status',
  'status': 'status',
  'thứ tự': 'orderIndex',
  'orderindex': 'orderIndex',
  'mô tả chi tiết': 'description',
  'mô tả': 'description',
  'description': 'description',
};

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

export const FunctionalUnitImportModal: React.FC<FunctionalUnitImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  fixedEquipment,
}) => {
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedUnitRow[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  const resetState = () => {
    setFileName('');
    setParsedRows([]);
    setImportProgress(null);
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    if (isImporting) return;
    resetState();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const defaultEqKey = fixedEquipment?.code || fixedEquipment?.oldCode || 'EQ-0001';

    const sampleRows = [
      {
        'Mã / Tên thiết bị (*)': defaultEqKey,
        'Tên cụm chức năng (*)': 'Động cơ chính',
        'Mã cụm chức năng': '',
        'Nhóm / Loại cụm': 'Cơ khí',
        'Trạng thái': 'OPERATIONAL',
        'Thứ tự': 1,
        'Mô tả chi tiết': 'Cụm động cơ truyền động chính của thiết bị',
      },
      {
        'Mã / Tên thiết bị (*)': fixedEquipment ? defaultEqKey : 'TBNC100.01',
        'Tên cụm chức năng (*)': 'Bộ điều khiển nhiệt',
        'Mã cụm chức năng': '',
        'Nhóm / Loại cụm': 'Điện - Tự động hóa',
        'Trạng thái': 'Hoạt động tốt',
        'Thứ tự': 2,
        'Mô tả chi tiết': 'Cảm biến và bộ điều khiển nhiệt độ',
      },
    ];

    const wsData = XLSX.utils.json_to_sheet(sampleRows, {
      header: TEMPLATE_COLUMNS.map((c) => c.header),
    });
    wsData['!cols'] = TEMPLATE_COLUMNS.map((c) => ({ wch: c.width }));
    XLSX.utils.book_append_sheet(wb, wsData, 'Cum_chuc_nang_thiet_bi');

    const guideRows = [
      { 'Cột': 'Mã / Tên thiết bị (*)', 'Bắt buộc': 'Có (khi import nhiều máy)', 'Mô tả': 'Nhập mã hệ thống (EQ-xxxx), mã cũ (vd: TBNC100.01), mã kế toán, hoặc tên thiết bị (nếu tên không bị trùng).' },
      { 'Cột': 'Tên cụm chức năng (*)', 'Bắt buộc': 'Có', 'Mô tả': 'Tên cụm chức năng cần gắn cho thiết bị. Hệ thống tự đồng bộ vào Thư viện cụm chức năng nếu chưa có.' },
      { 'Cột': 'Mã cụm chức năng', 'Bắt buộc': 'Không', 'Mô tả': 'Nếu bỏ trống, hệ thống tự sinh mã dạng EQ-xxxx-CU01, CU02...' },
      { 'Cột': 'Nhóm / Loại cụm', 'Bắt buộc': 'Không', 'Mô tả': 'Ví dụ: Cơ khí, Điện - Tự động hóa, Thủy lực, Khí nén... Mặc định lấy theo loại thiết bị.' },
      { 'Cột': 'Trạng thái', 'Bắt buộc': 'Không', 'Mô tả': 'Mặc định OPERATIONAL. Hỗ trợ: OPERATIONAL (Hoạt động tốt), WARNING (Cần theo dõi), INCIDENT (Sự cố), INACTIVE (Ngừng hoạt động).' },
      { 'Cột': 'Thứ tự', 'Bắt buộc': 'Không', 'Mô tả': 'Số thứ tự hiển thị của cụm chức năng trên thiết bị.' },
      { 'Cột': 'Mô tả chi tiết', 'Bắt buộc': 'Không', 'Mô tả': 'Thông tin mô tả hoặc thông số của cụm chức năng.' },
    ];
    const wsGuide = XLSX.utils.json_to_sheet(guideRows);
    wsGuide['!cols'] = [{ wch: 24 }, { wch: 26 }, { wch: 78 }];
    XLSX.utils.book_append_sheet(wb, wsGuide, 'Huong_dan');

    XLSX.writeFile(wb, 'Bieu_mau_import_cum_chuc_nang_theo_thiet_bi.xlsx');
    toast.success('Đã tải biểu mẫu', 'File Bieu_mau_import_cum_chuc_nang_theo_thiet_bi.xlsx đã được tải xuống.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setImportResult(null);
      setFileName(file.name);

      const XLSX = await import('xlsx');
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        toast.error('File không hợp lệ', 'Không tìm thấy sheet dữ liệu trong file.');
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: '',
        raw: true,
      });

      if (rawRows.length === 0) {
        setParsedRows([]);
        toast.error('File trống', 'Không có dòng dữ liệu nào để import.');
        return;
      }

      if (rawRows.length > 1000) {
        toast.error('Vượt giới hạn', 'Mỗi lần import tối đa 1000 dòng cụm chức năng.');
        return;
      }

      const seenPair = new Map<string, number>();
      const mapped: ParsedUnitRow[] = [];

      rawRows.forEach((rawRow, idx) => {
        const normalized: Record<string, string> = {};
        for (const [colHeader, cellVal] of Object.entries(rawRow)) {
          const mappedKey = HEADER_TO_KEY[colHeader.trim().toLowerCase()];
          if (mappedKey) {
            normalized[mappedKey] = formatCell(cellVal);
          }
        }

        const hasAnyValue = Object.values(normalized).some((v) => v !== '');
        if (!hasAnyValue) return;

        const rowNumber = idx + 2;
        const equipmentKey = normalized.equipmentKey || fixedEquipment?.code || '';
        const name = normalized.name || '';
        const errors: string[] = [];

        if (!fixedEquipment && !equipmentKey) {
          errors.push('Thiếu mã/tên thiết bị');
        }
        if (!name) {
          errors.push('Thiếu tên cụm chức năng');
        }

        if (equipmentKey && name) {
          const pairKey = `${equipmentKey.toLowerCase()}::${name.toLowerCase()}`;
          const prevRow = seenPair.get(pairKey);
          if (prevRow) {
            errors.push(`Trùng cụm chức năng với dòng ${prevRow}`);
          } else {
            seenPair.set(pairKey, rowNumber);
          }
        }

        mapped.push({
          rowNumber,
          equipmentId: fixedEquipment?.id,
          equipmentKey,
          name,
          code: normalized.code || undefined,
          category: normalized.category || undefined,
          description: normalized.description || undefined,
          status: normalized.status || undefined,
          orderIndex: normalized.orderIndex || undefined,
          clientError: errors.length > 0 ? errors.join('; ') : undefined,
        });
      });

      setParsedRows(mapped);
    } catch (err: any) {
      console.error('Lỗi đọc file Excel:', err);
      toast.error('Không thể đọc file', err?.message || 'Vui lòng kiểm tra lại định dạng file (.xlsx, .xls, .csv).');
    }
  };

  const validRows = parsedRows.filter((r) => !r.clientError);
  const clientErrorRows = parsedRows.filter((r) => Boolean(r.clientError));

  const handleConfirmImport = async () => {
    if (validRows.length === 0) {
      toast.error('Không có dòng hợp lệ', 'Vui lòng sửa các dòng lỗi trước khi import.');
      return;
    }

    try {
      setIsImporting(true);
      const payload = validRows.map(({ clientError: _err, ...rest }) => rest);
      const CHUNK_SIZE = 100;
      const aggregated: ImportResult = {
        totalRows: payload.length,
        createdCount: 0,
        skippedCount: 0,
        errors: [],
        created: [],
      };

      setImportProgress({ done: 0, total: payload.length });
      for (let i = 0; i < payload.length; i += CHUNK_SIZE) {
        const chunk = payload.slice(i, i + CHUNK_SIZE);
        const res: ImportResult = await api.importFunctionalUnitsByEquipment(chunk);
        aggregated.createdCount += res.createdCount || 0;
        aggregated.skippedCount += res.skippedCount || 0;
        if (Array.isArray(res.errors)) aggregated.errors.push(...res.errors);
        if (Array.isArray(res.created)) aggregated.created.push(...res.created);
        setImportProgress({ done: Math.min(i + chunk.length, payload.length), total: payload.length });
      }

      setImportResult(aggregated);

      if (aggregated.createdCount > 0) {
        toast.success(
          'Import cụm chức năng hoàn tất',
          `Đã thêm ${aggregated.createdCount} cụm chức năng${aggregated.skippedCount > 0 ? `, bỏ qua ${aggregated.skippedCount} dòng lỗi` : ''}.`
        );
        onSuccess();
      } else {
        toast.error('Import không thành công', 'Không có cụm chức năng nào được thêm. Vui lòng kiểm tra lỗi.');
      }
    } catch (err: any) {
      toast.error('Lỗi import cụm chức năng', err?.message || 'Không thể gửi dữ liệu lên máy chủ.');
    } finally {
      setIsImporting(false);
      setImportProgress(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        fixedEquipment
          ? `Import Cụm Chức Năng — ${fixedEquipment.code} (${fixedEquipment.name})`
          : 'Import Cụm Chức Năng Theo Thiết Bị (Excel)'
      }
      maxWidth="900px"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-foreground">
              Bước 1: Tải biểu mẫu cụm chức năng theo thiết bị
            </div>
            <div className="text-xs text-muted-foreground">
              {fixedEquipment
                ? 'Có thể điền nhiều cụm chức năng cho thiết bị này (hỗ trợ .xlsx, .xls, .csv).'
                : 'Khớp thiết bị theo Mã hệ thống (EQ-xxxx), Mã cũ (TBNC...), Mã kế toán hoặc Tên thiết bị.'}
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleDownloadTemplate} className="gap-1.5">
            <Download size={15} />
            <span>Tải biểu mẫu</span>
          </Button>
        </div>

        <div
          onClick={() => fileInputRef.current?.click()}
          className="cursor-pointer rounded-lg border-2 border-dashed border-border bg-background p-6 text-center transition-colors hover:border-primary/60 hover:bg-muted/30"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex flex-col items-center gap-2">
            <FileSpreadsheet size={28} className="text-primary" />
            {fileName ? (
              <div className="text-sm font-semibold text-foreground">
                Đã chọn: {fileName} ({parsedRows.length} dòng dữ liệu)
              </div>
            ) : (
              <div className="text-sm font-medium text-foreground">
                Nhấn để chọn file Excel cụm chức năng cần import
              </div>
            )}
            <div className="text-xs text-muted-foreground">
              Định dạng hỗ trợ: .xlsx, .xls, .csv (tối đa 1000 dòng/lần)
            </div>
          </div>
        </div>

        {parsedRows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                Tổng dòng: {parsedRows.length}
              </Badge>
              <Badge variant="outline" className="border-emerald-300 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
                Hợp lệ: {validRows.length}
              </Badge>
              {clientErrorRows.length > 0 && (
                <Badge variant="outline" className="border-destructive/40 bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">
                  Lỗi kiểm tra: {clientErrorRows.length}
                </Badge>
              )}
            </div>

            <Button type="button" variant="ghost" size="sm" onClick={resetState} className="gap-1 text-xs text-muted-foreground">
              <X size={14} /> Chọn file khác
            </Button>
          </div>
        )}

        {parsedRows.length > 0 && !importResult && (
          <div className="max-h-[300px] overflow-auto rounded-lg border border-border">
            <Table className="text-xs">
              <TableHeader className="sticky top-0 z-10 bg-muted/90 backdrop-blur-sm">
                <TableRow>
                  <TableHead>Dòng</TableHead>
                  <TableHead>Mã / Tên thiết bị</TableHead>
                  <TableHead>Tên cụm chức năng</TableHead>
                  <TableHead>Mã cụm</TableHead>
                  <TableHead>Nhóm</TableHead>
                  <TableHead>Kiểm tra</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {parsedRows.map((row) => (
                  <TableRow key={row.rowNumber} className={row.clientError ? 'bg-destructive/5' : undefined}>
                    <TableCell className="font-semibold">{row.rowNumber}</TableCell>
                    <TableCell>{row.equipmentKey || <span className="text-destructive">(Trống)</span>}</TableCell>
                    <TableCell>{row.name || <span className="text-destructive">(Trống)</span>}</TableCell>
                    <TableCell>{row.code || '(Tự sinh)'}</TableCell>
                    <TableCell>{row.category || '-'}</TableCell>
                    <TableCell>
                      {row.clientError ? (
                        <span className="inline-flex items-center gap-1 font-medium text-destructive">
                          <AlertCircle size={13} /> {row.clientError}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 size={13} /> Hợp lệ
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {importResult && (
          <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-muted/40 p-4">
            <div className="text-sm font-semibold text-foreground">
              Kết quả Import: Đã thêm {importResult.createdCount}/{importResult.totalRows} cụm chức năng
              {importResult.skippedCount > 0 ? ` (${importResult.skippedCount} dòng bỏ qua)` : ''}
            </div>

            {importResult.errors.length > 0 && (
              <div className="flex max-h-[180px] flex-col gap-1 overflow-y-auto text-xs text-destructive">
                {importResult.errors.map((err, i) => (
                  <div key={i}>
                    • Dòng {err.rowNumber} {err.equipmentKey ? `[${err.equipmentKey}] ` : ''}{err.name ? `(${err.name})` : ''}: {err.reason}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2.5 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={handleClose} disabled={isImporting}>
            {importResult ? 'Đóng' : 'Hủy'}
          </Button>
          {!importResult && (
            <Button
              type="button"
              onClick={handleConfirmImport}
              disabled={isImporting || validRows.length === 0}
              className="gap-1.5"
            >
              <Upload size={15} />
              <span>
                {isImporting
                  ? `Đang import${importProgress ? ` (${importProgress.done}/${importProgress.total})` : '...'}`
                  : `Import (${validRows.length})`}
              </span>
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};

