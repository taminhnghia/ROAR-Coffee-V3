import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus, Search, Sparkles, X } from 'lucide-react';

export interface SmartProductOption {
  sku: string;
  productName: string;
  nameEn?: string;
  barcode?: string;
  unit?: string;
  categoryLabel?: string;
  originRegion?: string;
  priceVnd?: number;
  stockQty?: number;
  stockLabel?: string;
  badgeText?: string;
}

interface ErpSmartProductPickerProps {
  options: SmartProductOption[];
  selectedSku: string;
  selectedLabel?: string;
  onSelect: (option: SmartProductOption) => void;
  onSelectCustom?: () => void;
  customOptionLabel?: string;
  placeholder?: string;
  compact?: boolean;
}

/**
 * Strips Vietnamese diacritics (including đ/Đ) and normalizes whitespace for fast search.
 */
export function normalizeVietnameseSearch(raw: string): string {
  return String(raw || '')
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Computes initials/acronym from a Vietnamese product name.
 * Example: "Điều rang muối vỏ lụa" -> "drmvl", "Cà phê Arabica Cầu Đất 500g" -> "cpacd5"
 */
export function computeProductAcronym(name: string): string {
  const norm = normalizeVietnameseSearch(name);
  if (!norm) return '';
  return norm
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('');
}

/**
 * Checks whether all characters of `needle` appear in order inside `haystack`.
 */
function isOrderedSubsequence(needle: string, haystack: string): boolean {
  if (!needle) return false;
  let j = 0;
  for (let i = 0; i < haystack.length && j < needle.length; i++) {
    if (haystack[i] === needle[j]) j++;
  }
  return j === needle.length;
}

interface IndexedProductOption {
  option: SmartProductOption;
  skuUpper: string;
  skuCompact: string;
  barcodeNorm: string;
  nameNorm: string;
  nameWords: string[];
  acronym: string;
  acronymNoBrand: string;
  extraNorm: string;
}

export interface RankedProductMatch {
  option: SmartProductOption;
  score: number;
  matchHint: string;
  acronym: string;
}

function indexProductOption(option: SmartProductOption): IndexedProductOption {
  const skuUpper = String(option.sku || '').toUpperCase().trim();
  const skuCompact = skuUpper.replace(/[^A-Z0-9]/g, '');
  const barcodeNorm = String(option.barcode || '').toLowerCase().trim();
  const nameNorm = normalizeVietnameseSearch(option.productName);
  const nameWords = nameNorm ? nameNorm.split(/[\s-]+/).filter(Boolean) : [];
  const acronym = nameWords.map((w) => w[0]).join('');
  const nameWordsNoBrand = nameWords.filter(
    (w) => w !== 'roar' && w !== 'coffee' && w !== 'ca' && w !== 'phe'
  );
  const acronymNoBrand = nameWordsNoBrand.map((w) => w[0]).join('');
  const extraNorm = normalizeVietnameseSearch(
    [option.nameEn, option.categoryLabel, option.originRegion].filter(Boolean).join(' ')
  );
  return {
    option,
    skuUpper,
    skuCompact,
    barcodeNorm,
    nameNorm,
    nameWords,
    acronym,
    acronymNoBrand,
    extraNorm,
  };
}

export function rankSmartProductMatches(
  indexed: IndexedProductOption[],
  rawQuery: string,
  maxResults = 40
): RankedProductMatch[] {
  const trimmed = String(rawQuery || '').trim();
  if (!trimmed) {
    return indexed.slice(0, maxResults).map((it) => ({
      option: it.option,
      score: 1,
      matchHint: it.acronym ? `Viết tắt: ${it.acronym.toUpperCase().slice(0, 6)}` : '',
      acronym: it.acronym.toUpperCase(),
    }));
  }

  const qUpper = trimmed.toUpperCase();
  const qCompactUpper = qUpper.replace(/[^A-Z0-9]/g, '');
  const qNorm = normalizeVietnameseSearch(trimmed);
  const qCompactLower = qNorm.replace(/[\s-]+/g, '');
  const qTokens = qNorm.split(/[\s-]+/).filter(Boolean);

  const scored: RankedProductMatch[] = [];

  for (const it of indexed) {
    let score = 0;
    let matchHint = '';

    // 1. Exact SKU or Barcode
    if (it.skuUpper === qUpper || (it.barcodeNorm && it.barcodeNorm === qNorm)) {
      score = 1000;
      matchHint = it.barcodeNorm === qNorm ? 'Khớp Barcode' : 'Khớp mã SKU';
    }
    // 2. SKU prefix / SKU compact (e.g., "htdm" -> "ROAR-HT-DM", "arab" -> "ROAR-ARAB-500")
    else if (
      it.skuUpper.startsWith(qUpper) ||
      (qCompactUpper.length >= 2 && it.skuCompact.includes(qCompactUpper))
    ) {
      score = it.skuUpper.startsWith(qUpper) ? 900 : 850;
      matchHint = 'Theo mã SKU';
    }
    // 3. Barcode prefix/contains
    else if (it.barcodeNorm && qCompactLower.length >= 4 && it.barcodeNorm.includes(qCompactLower)) {
      score = 830;
      matchHint = 'Theo Barcode';
    }
    // 4. Exact acronym / initials prefix (e.g., "drm" -> "Điều rang muối", "cpacd" -> "Cà phê Arabica Cầu Đất")
    else if (
      qCompactLower.length >= 2 &&
      (it.acronym.startsWith(qCompactLower) ||
        (it.acronymNoBrand && it.acronymNoBrand.startsWith(qCompactLower)))
    ) {
      score = it.acronym === qCompactLower ? 820 : 780;
      matchHint = `Ký tự đầu: ${it.acronym.toUpperCase()}`;
    }
    // 5. Name starts with query
    else if (qNorm && it.nameNorm.startsWith(qNorm)) {
      score = 750;
      matchHint = 'Đầu tên SP';
    }
    // 6. Multi-token prefix match (e.g., "dieu rm", "ca phe ara", "mc 28", "roar hat")
    else if (
      qTokens.length >= 2 &&
      qTokens.every(
        (tok) =>
          it.nameWords.some((w) => w.startsWith(tok)) ||
          it.skuUpper.toLowerCase().includes(tok) ||
          it.extraNorm.includes(tok)
      )
    ) {
      score = 720;
      matchHint = 'Khớp nhiều từ';
    }
    // 7. Substring match on unaccented Vietnamese name
    else if (qNorm && it.nameNorm.includes(qNorm)) {
      score = 650;
      matchHint = 'Trong tên SP';
    }
    // 8. Acronym subsequence (e.g., "dvl" -> "Điều rang muối vỏ lụa")
    else if (
      qCompactLower.length >= 2 &&
      (isOrderedSubsequence(qCompactLower, it.acronym) ||
        (it.acronymNoBrand && isOrderedSubsequence(qCompactLower, it.acronymNoBrand)))
    ) {
      score = 590;
      matchHint = `Viết tắt: ${it.acronym.toUpperCase()}`;
    }
    // 9. Extra metadata (English name, category, origin region)
    else if (qNorm && it.extraNorm.includes(qNorm)) {
      score = 520;
      matchHint = 'Nhóm / Xuất xứ';
    }
    // 10. Loose token match anywhere in name + SKU + extra
    else if (
      qTokens.length >= 1 &&
      qTokens.every(
        (tok) =>
          it.nameNorm.includes(tok) ||
          it.skuUpper.toLowerCase().includes(tok) ||
          it.extraNorm.includes(tok) ||
          (tok.length >= 2 && isOrderedSubsequence(tok, it.acronym))
      )
    ) {
      score = 460;
      matchHint = 'Tìm mờ';
    }

    if (score > 0) {
      scored.push({
        option: it.option,
        score,
        matchHint,
        acronym: it.acronym.toUpperCase(),
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.option.productName.localeCompare(b.option.productName, 'vi'));
  return scored.slice(0, maxResults);
}

const fmtVndShort = (n: number | undefined): string =>
  `${Math.round(Number(n || 0)).toLocaleString('vi-VN')} đ`;

export const ErpSmartProductPicker: React.FC<ErpSmartProductPickerProps> = ({
  options,
  selectedSku,
  selectedLabel,
  onSelect,
  onSelectCustom,
  customOptionLabel = '+ Nhập sản phẩm / vật tư tự do...',
  placeholder = 'Gõ mã SKU, tên viết tắt (VD: drm, cp, mc), ký tự đầu hoặc tên SP...',
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [dropdownRect, setDropdownRect] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const indexedOptions = useMemo(() => options.map(indexProductOption), [options]);
  const selectedOpt = useMemo(
    () => options.find((o) => o.sku === selectedSku),
    [options, selectedSku]
  );

  const matches = useMemo(
    () => rankSmartProductMatches(indexedOptions, query, 45),
    [indexedOptions, query]
  );

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, open]);

  const updatePopoverPosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewportH = window.innerHeight;
    const spaceBelow = viewportH - rect.bottom;
    const openUpward = spaceBelow < 290 && rect.top > 290;
    const minWidth = Math.max(rect.width, 360);
    const maxWidth = Math.min(540, window.innerWidth - 20);
    const width = Math.min(minWidth, maxWidth);
    const left = Math.max(10, Math.min(rect.left, window.innerWidth - width - 10));
    setDropdownRect({
      top: openUpward ? rect.top - 6 : rect.bottom + 4,
      left,
      width,
      openUpward,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePopoverPosition();
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
    const onResizeOrScroll = () => updatePopoverPosition();
    const onClickOutside = (ev: MouseEvent) => {
      const target = ev.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('resize', onResizeOrScroll);
    window.addEventListener('scroll', onResizeOrScroll, true);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResizeOrScroll);
      window.removeEventListener('scroll', onResizeOrScroll, true);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [open]);

  const commitSelection = (opt: SmartProductOption) => {
    onSelect(opt);
    setQuery('');
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => (matches.length > 0 ? (prev + 1) % matches.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) =>
        matches.length > 0 ? (prev - 1 + matches.length) % matches.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = matches[highlightIdx] || matches[0];
      if (target) {
        commitSelection(target.option);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  const displayText = selectedOpt
    ? `${selectedOpt.sku} — ${selectedOpt.productName}`
    : selectedLabel || 'Chọn nhanh sản phẩm (mã SKU, tên viết tắt, ký tự đầu)...';

  return (
    <div ref={triggerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border text-left transition-colors cursor-pointer ${
          compact ? 'h-8 px-2 text-xs' : 'h-9 px-2.5 text-xs'
        } ${
          open
            ? 'border-emerald-600 bg-white ring-2 ring-emerald-600/15 dark:border-emerald-500 dark:bg-slate-950'
            : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-950 dark:hover:border-slate-600'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span
            className={`truncate ${
              selectedOpt
                ? 'font-medium text-slate-900 dark:text-slate-100'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {displayText}
          </span>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open &&
        dropdownRect &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              left: dropdownRect.left,
              width: dropdownRect.width,
              ...(dropdownRect.openUpward
                ? { bottom: window.innerHeight - dropdownRect.top }
                : { top: dropdownRect.top }),
            }}
            className="z-[9999] flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            {/* Search Input Header */}
            <div className="border-b border-slate-200 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/90">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-600" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={placeholder}
                  className="h-8.5 w-full rounded-lg border border-slate-300 bg-white pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 px-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 truncate">
                  <Sparkles className="h-3 w-3 text-emerald-600 shrink-0" />
                  Tìm nhanh: Mã SKU · Barcode · Ký tự đầu (VD: <strong>drm</strong>,{' '}
                  <strong>mc</strong>, <strong>cp</strong>) · Không dấu
                </span>
                <span className="tabular-nums shrink-0 font-semibold">
                  {matches.length}/{options.length}
                </span>
              </div>
            </div>

            {/* Ranked Options List */}
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {matches.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-slate-500">
                  Không tìm thấy sản phẩm khớp &ldquo;{query}&rdquo;.
                </div>
              ) : (
                matches.map((m, idx) => {
                  const isActive = idx === highlightIdx;
                  const isSelected = m.option.sku === selectedSku;
                  return (
                    <button
                      key={`${m.option.sku}_${idx}`}
                      type="button"
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={() => commitSelection(m.option)}
                      className={`flex w-full items-start justify-between gap-2.5 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/50'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                            {m.option.sku}
                          </span>
                          <span className="truncate font-semibold text-slate-900 dark:text-slate-100">
                            {m.option.productName}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-slate-500 dark:text-slate-400">
                          {m.option.badgeText && <span>{m.option.badgeText}</span>}
                          {m.option.categoryLabel && <span>· {m.option.categoryLabel}</span>}
                          {m.option.stockLabel && <span>· {m.option.stockLabel}</span>}
                          {m.matchHint && (
                            <span className="font-medium text-emerald-700 dark:text-emerald-400">
                              · {m.matchHint}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-right">
                        {typeof m.option.priceVnd === 'number' && m.option.priceVnd > 0 && (
                          <div className="tabular-nums">
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {fmtVndShort(m.option.priceVnd)}
                            </div>
                            {m.option.unit && (
                              <div className="text-[10px] text-slate-400">/{m.option.unit}</div>
                            )}
                          </div>
                        )}
                        {isSelected && (
                          <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer: Custom Free-Entry Option */}
            {onSelectCustom && (
              <div className="border-t border-slate-200 bg-slate-50/80 p-1.5 dark:border-slate-800 dark:bg-slate-950/80">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQuery('');
                    onSelectCustom();
                  }}
                  className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{customOptionLabel}</span>
                </button>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
