/**
 * Deterministic Vietnamese currency formatting utilities using dot (.)
 * as thousands separator across all browsers and locales.
 */

export function formatVndNumber(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '0';
  const num = typeof value === 'number' ? value : parseVndNumber(String(value), true);
  if (!Number.isFinite(num)) return '0';
  const rounded = Math.round(num);
  const sign = rounded < 0 ? '-' : '';
  const absStr = String(Math.abs(rounded));
  const formatted = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${formatted}`;
}

export function formatVndCurrency(
  value: number | string | null | undefined,
  symbol: string = '₫'
): string {
  return `${formatVndNumber(value)}${symbol}`;
}

export function parseVndNumber(raw: string, allowNegative = false): number {
  if (!raw) return 0;
  const trimmed = String(raw).trim();
  const isNeg = allowNegative && trimmed.startsWith('-');
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const n = Number.parseInt(digits, 10);
  if (!Number.isFinite(n)) return 0;
  return isNeg ? -n : n;
}

export function formatRawVndInput(raw: string, allowNegative = false): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const isNeg = allowNegative && trimmed.startsWith('-');
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return isNeg ? '-' : '';
  // Strip redundant leading zeros except single "0"
  const normalized = digits.replace(/^0+(?=\d)/, '');
  const formatted = normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return isNeg ? `-${formatted}` : formatted;
}
