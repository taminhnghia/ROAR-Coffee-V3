/**
 * Centralized Excel / CSV security guards for ROAR DOS 4.0.
 *
 * Defends against:
 * - Oversized / decompression-bomb spreadsheets (byte, sheet, row, cell caps)
 * - Disallowed MIME / extension uploads
 * - CSV / Excel formula injection (=, +, -, @, leading tab/CR)
 *
 * Note: Spreadsheet binary parsing still relies on `xlsx@0.18.5` across 30 ERP/CMS files.
 * Full parser migration to a patched streaming parser is tracked in docs/ROAR_V4_SECURITY.md.
 */

export const EXCEL_SECURITY_LIMITS = {
  maxBytes: 5 * 1024 * 1024, // 5 MB
  maxSheets: 10,
  maxRowsPerSheet: 10_000,
  maxTotalCells: 250_000,
  allowedExtensions: ['.xlsx', '.xls', '.csv'] as const,
  allowedMimeTypes: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv',
    'application/csv',
    'application/octet-stream', // Some browsers send generic type for .xlsx
  ] as const,
} as const;

export interface ExcelValidationResult {
  ok: boolean;
  reason?: string;
}

export function validateSpreadsheetFileMeta(file: {
  name: string;
  size: number;
  type?: string;
}): ExcelValidationResult {
  const name = String(file.name || '').trim().toLowerCase();
  const hasAllowedExt = EXCEL_SECURITY_LIMITS.allowedExtensions.some((ext) => name.endsWith(ext));
  if (!hasAllowedExt) {
    return {
      ok: false,
      reason: `Định dạng file không được phép. Chỉ hỗ trợ: ${EXCEL_SECURITY_LIMITS.allowedExtensions.join(', ')}.`,
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, reason: 'File bảng tính rỗng hoặc không hợp lệ.' };
  }
  if (file.size > EXCEL_SECURITY_LIMITS.maxBytes) {
    return {
      ok: false,
      reason: `File vượt quá giới hạn ${Math.round(EXCEL_SECURITY_LIMITS.maxBytes / (1024 * 1024))} MB.`,
    };
  }
  if (file.type && !(EXCEL_SECURITY_LIMITS.allowedMimeTypes as readonly string[]).includes(file.type)) {
    return {
      ok: false,
      reason: `Loại MIME không hợp lệ: ${file.type}.`,
    };
  }
  return { ok: true };
}

export function validateSpreadsheetBuffer(buffer: ArrayBuffer | Uint8Array): ExcelValidationResult {
  const byteLength = buffer instanceof Uint8Array ? buffer.byteLength : buffer.byteLength;
  if (!byteLength || byteLength <= 0) {
    return { ok: false, reason: 'Dữ liệu bảng tính rỗng.' };
  }
  if (byteLength > EXCEL_SECURITY_LIMITS.maxBytes) {
    return {
      ok: false,
      reason: `Dữ liệu bảng tính vượt quá giới hạn ${Math.round(EXCEL_SECURITY_LIMITS.maxBytes / (1024 * 1024))} MB.`,
    };
  }
  return { ok: true };
}

export function validateWorkbookBounds(sheetCount: number, rowCount: number, cellCount?: number): ExcelValidationResult {
  if (sheetCount > EXCEL_SECURITY_LIMITS.maxSheets) {
    return {
      ok: false,
      reason: `File có ${sheetCount} trang (vượt giới hạn ${EXCEL_SECURITY_LIMITS.maxSheets} trang).`,
    };
  }
  if (rowCount > EXCEL_SECURITY_LIMITS.maxRowsPerSheet) {
    return {
      ok: false,
      reason: `Trang dữ liệu có ${rowCount} dòng (vượt giới hạn ${EXCEL_SECURITY_LIMITS.maxRowsPerSheet} dòng).`,
    };
  }
  if (typeof cellCount === 'number' && cellCount > EXCEL_SECURITY_LIMITS.maxTotalCells) {
    return {
      ok: false,
      reason: `Tổng số ô (${cellCount}) vượt giới hạn an toàn (${EXCEL_SECURITY_LIMITS.maxTotalCells}).`,
    };
  }
  return { ok: true };
}

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection by prefixing risky leading characters with a single quote.
 * Numeric primitives are left untouched so spreadsheets keep valid numeric columns.
 */
export function sanitizeSpreadsheetCell(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  if (!value) return value;
  if (FORMULA_PREFIX_RE.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Safely encodes a single value for RFC-4180 CSV export while neutralizing formula injection.
 */
export function sanitizeCsvCell(value: unknown): string {
  const safeVal = sanitizeSpreadsheetCell(value === null || value === undefined ? '' : String(value));
  const str = String(safeVal);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function sanitizeRowForExport<T extends Record<string, unknown>>(row: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = sanitizeSpreadsheetCell(v);
  }
  return out as T;
}
