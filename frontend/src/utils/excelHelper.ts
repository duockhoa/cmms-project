export interface ExcelSheetDefinition {
  name: string;
  rows: Record<string, unknown>[];
  headers?: string[];
  columnWidths?: number[];
}

function unwrapCellValue(val: unknown): unknown {
  if (val === null || val === undefined) return '';
  if (val instanceof Date) return val;
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('result' in obj && obj.result !== undefined) return obj.result;
    if ('text' in obj && typeof obj.text === 'string') return obj.text;
    if (Array.isArray(obj.richText)) {
      return obj.richText.map((part: any) => String(part?.text ?? '')).join('');
    }
    if ('hyperlink' in obj && typeof obj.hyperlink === 'string') {
      return typeof obj.text === 'string' ? obj.text : obj.hyperlink;
    }
  }
  return val;
}

function sanitizeExportCell(val: unknown): unknown {
  if (typeof val !== 'string') return val ?? '';
  // Prevent spreadsheet formula injection (CWE-1236)
  if (/^[=+\-@\t\r]/.test(val)) {
    return `'${val}`;
  }
  return val;
}

/**
 * Reads the first worksheet of an .xlsx file into a 2D array (header: 1 equivalent).
 */
export async function readExcelAsMatrix(buffer: ArrayBuffer): Promise<any[][]> {
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const matrix: any[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const rawValues = row.values;
    if (!Array.isArray(rawValues)) return;
    // ExcelJS row.values is 1-indexed (index 0 is empty)
    const cells = rawValues.slice(1).map(unwrapCellValue);
    if (cells.some((c) => String(c ?? '').trim() !== '')) {
      matrix.push(cells);
    }
  });
  return matrix;
}

/**
 * Reads the first worksheet of an .xlsx file into an array of objects keyed by row 1 headers.
 */
export async function readExcelAsObjects(buffer: ArrayBuffer): Promise<Record<string, unknown>[]> {
  const matrix = await readExcelAsMatrix(buffer);
  if (matrix.length < 2) return [];

  const headers = matrix[0].map((h, i) => {
    const text = String(h ?? '').trim();
    return text || `__EMPTY_${i}`;
  });

  const rows: Record<string, unknown>[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const rowCells = matrix[r];
    const obj: Record<string, unknown> = {};
    let hasValue = false;
    for (let c = 0; c < headers.length; c++) {
      const cell = c < rowCells.length ? rowCells[c] : '';
      if (String(cell ?? '').trim() !== '') hasValue = true;
      obj[headers[c]] = cell ?? '';
    }
    if (hasValue) rows.push(obj);
  }
  return rows;
}

/**
 * Generates an .xlsx workbook with one or more sheets and triggers browser download.
 */
export async function downloadExcelWorkbook(
  sheets: ExcelSheetDefinition[],
  fileName: string,
): Promise<void> {
  const ExcelJS = await import('exceljs');
  const workbook = new ExcelJS.Workbook();

  for (const def of sheets) {
    const ws = workbook.addWorksheet(def.name.slice(0, 31));
    const headers =
      def.headers && def.headers.length > 0
        ? def.headers
        : def.rows.length > 0
          ? Object.keys(def.rows[0])
          : [];

    if (headers.length > 0) {
      ws.columns = headers.map((header, idx) => ({
        header,
        key: header,
        width: def.columnWidths?.[idx] || Math.max(14, Math.min(40, header.length + 4)),
      }));
      ws.getRow(1).font = { bold: true };
    }

    for (const row of def.rows) {
      const sanitized: Record<string, unknown> = {};
      for (const h of headers) {
        sanitized[h] = sanitizeExportCell(row[h]);
      }
      ws.addRow(sanitized);
    }
  }

  const outBuffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([outBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
