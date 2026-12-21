/**
 * ROAR DOS 4.0 — Unified Spreadsheet Engine (backed by maintained ExcelJS)
 *
 * Replaces vulnerable `xlsx@0.18.5` across ERP, CMS, WMS, CRM, HRM, Tax & Reporting.
 * Enforces:
 * - File size limits (5 MB default)
 * - Actual binary file signature validation (PKZIP magic bytes for .xlsx; UTF-8 text for .csv)
 * - Sheet (10), row (10,000), and cell (250,000) bounds
 * - Formula injection neutralization on string cells while preserving negative numeric values
 * - No macro execution (.xlsm rejected) & no external resource loading
 * - Lazy dynamic loading of ExcelJS with ESM/CJS/UMD Workbook interop (zero boot bloat)
 */

import type * as ExcelJSType from 'exceljs';
import {
  EXCEL_SECURITY_LIMITS,
  sanitizeCsvCell,
  sanitizeSpreadsheetCell,
  validateSpreadsheetBuffer,
  validateSpreadsheetFileMeta,
  validateWorkbookBounds,
} from './excelSecurity';

export {
  EXCEL_SECURITY_LIMITS,
  sanitizeCsvCell,
  sanitizeSpreadsheetCell,
  validateSpreadsheetBuffer,
  validateSpreadsheetFileMeta,
  validateWorkbookBounds,
};

export interface SafeColSpec {
  wch?: number;
  width?: number;
}

export interface SafeWorkSheet {
  __kind: 'roar_safe_sheet';
  rows: Array<Array<string | number | boolean | null | undefined>>;
  '!cols'?: SafeColSpec[];
}

export interface SafeWorkBook {
  __kind: 'roar_safe_workbook';
  SheetNames: string[];
  Sheets: Record<string, SafeWorkSheet>;
}

const XLSX_MAGIC_PK = [0x50, 0x4b, 0x03, 0x04];
const XLSX_MAGIC_EMPTY = [0x50, 0x4b, 0x05, 0x06];
const OLE2_MAGIC_XLS = [0xd0, 0xcf, 0x11, 0xe0];

type ExcelWorkbookCtor = new () => ExcelJSType.Workbook;

let cachedWorkbookCtor: ExcelWorkbookCtor | null = null;

async function loadExcelWorkbookCtor(): Promise<ExcelWorkbookCtor> {
  if (cachedWorkbookCtor) return cachedWorkbookCtor;
  const mod = (await import('exceljs')) as unknown as Record<string, unknown>;
  const def = mod?.default as Record<string, unknown> | undefined;
  const globalExcel = (globalThis as unknown as { ExcelJS?: Record<string, unknown> })?.ExcelJS;
  const ctor =
    (typeof def?.Workbook === 'function' && def.Workbook) ||
    (typeof mod?.Workbook === 'function' && mod.Workbook) ||
    (typeof globalExcel?.Workbook === 'function' && globalExcel.Workbook) ||
    null;
  if (!ctor) {
    throw new Error('Không thể khởi tạo thư viện ExcelJS (không tìm thấy Workbook constructor).');
  }
  cachedWorkbookCtor = ctor as ExcelWorkbookCtor;
  return cachedWorkbookCtor;
}

export function detectSpreadsheetKind(
  buffer: ArrayBuffer | Uint8Array
): 'xlsx' | 'xls_legacy' | 'csv' | 'invalid' {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length < 2) return 'invalid';
  if (bytes.length >= 4 && XLSX_MAGIC_PK.every((b, i) => bytes[i] === b)) {
    return 'xlsx';
  }
  if (bytes.length >= 4 && XLSX_MAGIC_EMPTY.every((b, i) => bytes[i] === b)) {
    return 'xlsx';
  }
  if (bytes.length >= 4 && OLE2_MAGIC_XLS.every((b, i) => bytes[i] === b)) {
    return 'xls_legacy';
  }
  const sampleLen = Math.min(bytes.length, 512);
  let zeroCount = 0;
  for (let i = 0; i < sampleLen; i++) {
    if (bytes[i] === 0) zeroCount++;
  }
  if (zeroCount > 0) return 'invalid';
  return 'csv';
}

function normalizeCellValue(val: unknown): string | number | boolean | null {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? val : '';
  if (typeof val === 'boolean') return val;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('result' in obj && obj.result !== undefined) {
      return normalizeCellValue(obj.result);
    }
    if ('text' in obj && typeof obj.text === 'string') {
      return String(sanitizeSpreadsheetCell(obj.text));
    }
    if ('richText' in obj && Array.isArray(obj.richText)) {
      const joined = obj.richText.map((r) => String((r as { text?: unknown })?.text || '')).join('');
      return String(sanitizeSpreadsheetCell(joined));
    }
    return String(sanitizeSpreadsheetCell(String(val)));
  }
  return String(sanitizeSpreadsheetCell(String(val)));
}

function sanitizeSheetName(name: string, used: Set<string>): string {
  const cleaned =
    String(name || 'Sheet')
      .replace(/[\\/*?:[\]]/g, ' ')
      .trim()
      .slice(0, 31) || 'Sheet';
  let candidate = cleaned;
  let idx = 1;
  while (used.has(candidate)) {
    const suffix = `_${idx++}`;
    candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
  }
  used.add(candidate);
  return candidate;
}

export function jsonToSafeSheet(
  items: ReadonlyArray<object>,
  options?: { header?: string[] }
): SafeWorkSheet {
  const keySet = new Set<string>(options?.header || []);
  for (const item of items) {
    for (const k of Object.keys(item as Record<string, unknown>)) {
      keySet.add(k);
    }
  }
  const headers = Array.from(keySet);
  if (headers.length === 0) {
    return { __kind: 'roar_safe_sheet', rows: [] };
  }
  const rows: Array<Array<string | number | boolean | null>> = [headers];
  for (const item of items) {
    const rec = item as Record<string, unknown>;
    rows.push(headers.map((h) => normalizeCellValue(rec[h])));
  }
  return { __kind: 'roar_safe_sheet', rows };
}

export function aoaToSafeSheet(data: Array<Array<unknown>>): SafeWorkSheet {
  return {
    __kind: 'roar_safe_sheet',
    rows: data.map((row) => row.map((cell) => normalizeCellValue(cell))),
  };
}

export function createSafeWorkbook(): SafeWorkBook {
  return { __kind: 'roar_safe_workbook', SheetNames: [], Sheets: {} };
}

export function appendSafeSheet(
  wb: SafeWorkBook,
  ws: SafeWorkSheet,
  name: string
): void {
  const used = new Set(wb.SheetNames);
  const safeName = sanitizeSheetName(name, used);
  wb.SheetNames.push(safeName);
  wb.Sheets[safeName] = ws;
}

export function safeSheetToJson<T = Record<string, unknown>>(
  ws: SafeWorkSheet | undefined,
  opts?: { defval?: unknown; header?: number }
): T[] {
  if (!ws || !ws.rows || ws.rows.length === 0) return [];
  if (opts?.header === 1) {
    return ws.rows as unknown as T[];
  }
  if (ws.rows.length < 2) return [];
  const headerRow = ws.rows[0];
  const headers = headerRow.map((h, i) => String(h ?? '').trim() || `col_${i + 1}`);
  const defval = opts?.defval !== undefined ? opts.defval : '';
  const out: T[] = [];
  for (let r = 1; r < ws.rows.length; r++) {
    const row = ws.rows[r];
    if (!row || row.every((c) => c === null || c === undefined || c === '')) continue;
    const obj: Record<string, unknown> = {};
    for (let c = 0; c < headers.length; c++) {
      const val = row[c];
      obj[headers[c]] = val === null || val === undefined ? defval : val;
    }
    out.push(obj as T);
  }
  return out;
}

export function safeSheetToCsv(ws: SafeWorkSheet | undefined): string {
  if (!ws || !ws.rows || ws.rows.length === 0) return '';
  return ws.rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(',')).join('\r\n');
}

function parseCsvText(text: string): Array<Array<string>> {
  const rows: Array<Array<string>> = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const clean = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export async function parseSpreadsheetBuffer(
  buffer: ArrayBuffer | Uint8Array
): Promise<SafeWorkBook> {
  const bufCheck = validateSpreadsheetBuffer(buffer);
  if (!bufCheck.ok) {
    throw new Error(bufCheck.reason || 'File bảng tính không hợp lệ.');
  }
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const kind = detectSpreadsheetKind(bytes);
  if (kind === 'xls_legacy') {
    throw new Error(
      'Định dạng .xls cũ không còn được hỗ trợ vì lý do bảo mật. Vui lòng lưu lại dưới dạng .xlsx hoặc .csv.'
    );
  }
  if (kind === 'invalid') {
    throw new Error('Chữ ký file không hợp lệ. Chỉ chấp nhận file .xlsx chuẩn hoặc .csv UTF-8.');
  }

  const wb = createSafeWorkbook();

  if (kind === 'csv') {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const parsedRows = parseCsvText(text);
    const maxCols = parsedRows.reduce((m, r) => Math.max(m, r.length), 0);
    const bounds = validateWorkbookBounds(1, parsedRows.length, parsedRows.length * maxCols);
    if (!bounds.ok) throw new Error(bounds.reason);
    appendSafeSheet(wb, aoaToSafeSheet(parsedRows), 'Data');
    return wb;
  }

  const WorkbookCtor = await loadExcelWorkbookCtor();
  const excelWb = new WorkbookCtor();
  const arrayBuf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  await excelWb.xlsx.load(arrayBuf);

  if (excelWb.worksheets.length > EXCEL_SECURITY_LIMITS.maxSheets) {
    throw new Error(
      `File có ${excelWb.worksheets.length} trang (vượt giới hạn ${EXCEL_SECURITY_LIMITS.maxSheets} trang).`
    );
  }

  let totalCells = 0;
  for (const sheet of excelWb.worksheets) {
    const rows: Array<Array<string | number | boolean | null>> = [];
    const maxColCount = Math.max(sheet.actualColumnCount || 0, sheet.columnCount || 0);
    if (sheet.rowCount > EXCEL_SECURITY_LIMITS.maxRowsPerSheet) {
      throw new Error(
        `Trang "${sheet.name}" có ${sheet.rowCount} dòng (vượt giới hạn ${EXCEL_SECURITY_LIMITS.maxRowsPerSheet} dòng).`
      );
    }
    sheet.eachRow({ includeEmpty: false }, (excelRow) => {
      const arr: Array<string | number | boolean | null> = [];
      for (let c = 1; c <= maxColCount; c++) {
        arr.push(normalizeCellValue(excelRow.getCell(c).value));
      }
      totalCells += arr.length;
      if (totalCells > EXCEL_SECURITY_LIMITS.maxTotalCells) {
        throw new Error(
          `Tổng số ô vượt giới hạn an toàn (${EXCEL_SECURITY_LIMITS.maxTotalCells}).`
        );
      }
      rows.push(arr);
    });
    appendSafeSheet(wb, { __kind: 'roar_safe_sheet', rows }, sheet.name);
  }

  return wb;
}

export async function exportWorkbookToXlsxBuffer(wb: SafeWorkBook): Promise<ArrayBuffer> {
  const WorkbookCtor = await loadExcelWorkbookCtor();
  const excelWb = new WorkbookCtor();
  excelWb.creator = 'ROAR COFFEE® — ROAR DOS 4.0';
  excelWb.created = new Date();

  const used = new Set<string>();
  for (const rawName of wb.SheetNames) {
    const ws = wb.Sheets[rawName];
    if (!ws) continue;
    const sheetName = sanitizeSheetName(rawName, used);
    const excelWs = excelWb.addWorksheet(sheetName);
    const colSpecs = ws['!cols'] || [];

    for (let rIdx = 0; rIdx < ws.rows.length; rIdx++) {
      const rowValues = ws.rows[rIdx].map((v) => {
        if (typeof v === 'number') return v;
        if (typeof v === 'boolean') return v;
        if (v === null || v === undefined) return '';
        return String(sanitizeSpreadsheetCell(String(v)));
      });
      const added = excelWs.addRow(rowValues);
      if (rIdx === 0 && rowValues.length > 0) {
        added.font = { bold: true };
        added.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFEFF5F1' },
        };
      }
    }

    const colCount = ws.rows.reduce((m, r) => Math.max(m, r.length), colSpecs.length);
    for (let c = 0; c < colCount; c++) {
      const spec = colSpecs[c];
      const requested = spec?.wch || spec?.width;
      const column = excelWs.getColumn(c + 1);
      if (requested && requested > 0) {
        column.width = Math.min(80, Math.max(8, requested));
      } else {
        let maxLen = 10;
        for (let r = 0; r < Math.min(ws.rows.length, 50); r++) {
          const val = String(ws.rows[r]?.[c] ?? '');
          maxLen = Math.max(maxLen, Math.min(48, val.length + 2));
        }
        column.width = maxLen;
      }
    }
  }

  const out = await excelWb.xlsx.writeBuffer();
  if (out instanceof ArrayBuffer) return out;
  const view = new Uint8Array(out as ArrayBufferLike);
  return view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer;
}

export async function downloadSafeWorkbook(wb: SafeWorkBook, filename: string): Promise<void> {
  const safeName = filename.toLowerCase().endsWith('.csv')
    ? filename
    : filename.toLowerCase().endsWith('.xlsx')
      ? filename
      : `${filename}.xlsx`;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('downloadSafeWorkbook requires a browser environment.');
  }

  let blob: Blob;
  if (safeName.toLowerCase().endsWith('.csv')) {
    const first = wb.SheetNames[0];
    const csv = `\uFEFF${safeSheetToCsv(wb.Sheets[first])}`;
    blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  } else {
    const buf = await exportWorkbookToXlsxBuffer(wb);
    blob = new Blob([buf], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1500);
}

/**
 * Drop-in safe facade replacing `import * as XLSX from 'xlsx'`.
 * Exports use ExcelJS asynchronously behind browser download triggers.
 * Imports should call `parseSpreadsheetBuffer` directly (async).
 */
export const utils = {
  book_new: createSafeWorkbook,
  json_to_sheet: jsonToSafeSheet,
  aoa_to_sheet: aoaToSafeSheet,
  book_append_sheet: appendSafeSheet,
  sheet_to_json: safeSheetToJson,
  sheet_to_csv: safeSheetToCsv,
};

export function writeFile(wb: SafeWorkBook, filename: string): void {
  void downloadSafeWorkbook(wb, filename).catch((err) => {
    console.error('[SpreadsheetService] Failed to export workbook:', err);
  });
}

export async function writeAsync(wb: SafeWorkBook): Promise<ArrayBuffer> {
  return exportWorkbookToXlsxBuffer(wb);
}

export type WorkBook = SafeWorkBook;
export type WorkSheet = SafeWorkSheet;
