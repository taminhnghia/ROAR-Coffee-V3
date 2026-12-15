import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Barcode,
  Bot,
  Braces,
  Check,
  CheckSquare,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Link2,
  Search,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { resolveMediaUrl } from '../../lib/media';
import {
  buildCatalogAiStudioJsonString,
  buildCatalogAiStudioPrompt,
  buildCatalogCsvString,
  buildCatalogExcelWorkbook,
  buildCatalogExportDataset,
  GS1_CATEGORY_RANGES,
  normalizeCatalogSkuAndBarcodes,
  type AiStudioCatalogExportOptions,
  type CatalogProductLike,
} from '../../lib/catalogSkuBarcode';

export type CatalogExportFormat = 'xlsx' | 'csv' | 'json' | 'ai_prompt';

function buildDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Generates and triggers download of an Excel (.xlsx 3 sheets) or CSV (UTF-8 BOM) file.
 * Always normalizes over `allProducts` FIRST before filtering by `selectedIds` so original GS1 barcodes
 * (`893531280xxxx`) are preserved 100% identically without renumbering.
 */
export async function triggerCatalogFileDownload(
  allProducts: CatalogProductLike[],
  selectedIds: Set<number> | null,
  format: CatalogExportFormat,
  aiOptions?: AiStudioCatalogExportOptions
): Promise<{ totalProducts: number; totalSkus: number; filename: string }> {
  const isSubset = Boolean(selectedIds && selectedIds.size > 0);
  const dataset = buildCatalogExportDataset(allProducts, isSubset ? selectedIds : null);
  const suffix = isSubset
    ? `ChonLoc-${dataset.totalProducts}SP-${buildDateStamp()}`
    : `893531280-${buildDateStamp()}`;

  const triggerTextDownload = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (format === 'csv') {
    const csv = buildCatalogCsvString(dataset);
    const filename = `ROAR-COFFEE-SKU-Barcode-${suffix}.csv`;
    triggerTextDownload(csv, filename, 'text/csv;charset=utf-8;');
    return { totalProducts: dataset.totalProducts, totalSkus: dataset.totalSkus, filename };
  }

  if (format === 'json') {
    const jsonText = buildCatalogAiStudioJsonString(dataset, aiOptions);
    const filename = `ROAR-COFFEE-Catalog-AIStudio-${suffix}.json`;
    triggerTextDownload(jsonText, filename, 'application/json;charset=utf-8;');
    return { totalProducts: dataset.totalProducts, totalSkus: dataset.totalSkus, filename };
  }

  if (format === 'ai_prompt') {
    const promptMd = buildCatalogAiStudioPrompt(dataset, { ...aiOptions, embedData: true });
    const filename = `ROAR-COFFEE-AIStudio-Prompt-${suffix}.md`;
    triggerTextDownload(promptMd, filename, 'text/markdown;charset=utf-8;');
    return { totalProducts: dataset.totalProducts, totalSkus: dataset.totalSkus, filename };
  }

  const XLSX = await import('xlsx');
  const wb = buildCatalogExcelWorkbook(dataset, XLSX);
  const filename = `ROAR-COFFEE-SKU-Barcode-${suffix}.xlsx`;
  const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { totalProducts: dataset.totalProducts, totalSkus: dataset.totalSkus, filename };
}

interface AdminCatalogExportModalProps {
  open: boolean;
  onClose: () => void;
  products: CatalogProductLike[];
  tableFilteredProducts: CatalogProductLike[];
  selectedIds: Set<number>;
  onChangeSelectedIds: (next: Set<number>) => void;
  onNotify?: (msg: string) => void;
}

export const AdminCatalogExportModal: React.FC<AdminCatalogExportModalProps> = ({
  open,
  onClose,
  products,
  tableFilteredProducts,
  selectedIds,
  onChangeSelectedIds,
  onNotify,
}) => {
  const { lang, t } = useI18n();
  const [modalCat, setModalCat] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [format, setFormat] = useState<CatalogExportFormat>('xlsx');
  const [aiDetailLevel, setAiDetailLevel] = useState<'compact' | 'full'>('compact');
  const [aiTargetNote, setAiTargetNote] = useState('');
  const [copiedMode, setCopiedMode] = useState<'full' | 'bundle' | 'api' | 'csv_sheets' | 'promos_api' | null>(null);
  const [exporting, setExporting] = useState<'selected' | 'all' | null>(null);

  const normalizedFull = useMemo(() => normalizeCatalogSkuAndBarcodes(products), [products]);
  const allNormalized = normalizedFull.normalizedProducts;

  const categoryStats = useMemo(() => {
    const map: Record<string, { total: number; selected: number; skus: number }> = {
      all: { total: allNormalized.length, selected: 0, skus: 0 },
    };
    for (const spec of GS1_CATEGORY_RANGES) {
      map[spec.category] = { total: 0, selected: 0, skus: 0 };
    }
    for (const p of allNormalized) {
      const isSel = selectedIds.has(p.id);
      map.all.skus += p.variants.length;
      if (isSel) map.all.selected += 1;
      if (!map[p.category]) {
        map[p.category] = { total: 0, selected: 0, skus: 0 };
      }
      map[p.category].total += 1;
      map[p.category].skus += p.variants.length;
      if (isSel) map[p.category].selected += 1;
    }
    return map;
  }, [allNormalized, selectedIds]);

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allNormalized.filter((p) => {
      if (modalCat !== 'all' && p.category !== modalCat) return false;
      if (!q) return true;
      const hitParent =
        p.name_vi.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.sub_category.toLowerCase().includes(q);
      if (hitParent) return true;
      return p.variants.some(
        (v) =>
          v.sku.toLowerCase().includes(q) ||
          v.barcode.toLowerCase().includes(q) ||
          v.label.toLowerCase().includes(q)
      );
    });
  }, [allNormalized, modalCat, search]);

  const selectedSkuCount = useMemo(() => {
    let count = 0;
    for (const p of allNormalized) {
      if (selectedIds.has(p.id)) count += p.variants.length;
    }
    return count;
  }, [allNormalized, selectedIds]);

  const totalSkuCount = normalizedFull.skuRows.length;

  const allVisibleSelected =
    visibleProducts.length > 0 && visibleProducts.every((p) => selectedIds.has(p.id));

  const toggleProduct = (id: number) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChangeSelectedIds(next);
  };

  const selectVisibleGroup = () => {
    const next = new Set(selectedIds);
    for (const p of visibleProducts) next.add(p.id);
    onChangeSelectedIds(next);
  };

  const deselectVisibleGroup = () => {
    const next = new Set(selectedIds);
    for (const p of visibleProducts) next.delete(p.id);
    onChangeSelectedIds(next);
  };

  const selectByTableFilter = () => {
    const next = new Set<number>();
    for (const p of tableFilteredProducts) next.add(Number(p.id));
    onChangeSelectedIds(next);
  };

  const selectAll = () => {
    onChangeSelectedIds(new Set(allNormalized.map((p) => p.id)));
  };

  const clearAll = () => {
    onChangeSelectedIds(new Set());
  };

  const handleExport = async (mode: 'selected' | 'all') => {
    if (mode === 'selected' && selectedIds.size === 0) return;
    setExporting(mode);
    try {
      const res = await triggerCatalogFileDownload(
        products,
        mode === 'selected' ? selectedIds : null,
        format,
        {
          detailLevel: aiDetailLevel,
          targetAppNote: aiTargetNote,
        }
      );
      onNotify?.(
        t(
          `Đã xuất ${res.totalProducts} SP (${res.totalSkus} SKU chuẩn GS1 893531280) → ${res.filename}`,
          `Exported ${res.totalProducts} products (${res.totalSkus} GS1 SKUs) → ${res.filename}`
        )
      );
    } catch {
      onNotify?.(t('Không thể xuất file, vui lòng thử lại.', 'Failed to export file, please retry.'));
    } finally {
      setExporting(null);
    }
  };

  const handleCopyAiPrompt = async (mode: 'selected' | 'all', bundleWithJsonFile: boolean) => {
    const idFilter = mode === 'selected' && selectedIds.size > 0 ? selectedIds : null;
    const dataset = buildCatalogExportDataset(products, idFilter);
    if (dataset.totalProducts === 0) return;

    let attachedFilename = `ROAR-COFFEE-Catalog-AIStudio-${buildDateStamp()}.json`;
    if (bundleWithJsonFile) {
      const downloaded = await triggerCatalogFileDownload(products, idFilter, 'json', {
        detailLevel: aiDetailLevel,
        targetAppNote: aiTargetNote,
      });
      attachedFilename = downloaded.filename;
    }

    const promptText = buildCatalogAiStudioPrompt(dataset, {
      detailLevel: aiDetailLevel,
      targetAppNote: aiTargetNote,
      embedData: !bundleWithJsonFile,
      attachedFilename,
    });

    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedMode(bundleWithJsonFile ? 'bundle' : 'full');
      window.setTimeout(() => setCopiedMode(null), 2600);
      onNotify?.(
        bundleWithJsonFile
          ? t(
              `Đã tải ${attachedFilename} & chép Prompt ngắn! Mở app AI Studio kia → đính kèm file JSON vừa tải → dán Prompt là nhập đủ ${dataset.totalProducts} SP (${dataset.totalSkus} SKU).`,
              `Downloaded ${attachedFilename} & copied companion prompt for ${dataset.totalProducts} products (${dataset.totalSkus} SKUs)!`
            )
          : t(
              `Đã chép Full Prompt + JSON (${dataset.totalProducts} SP · ${dataset.totalSkus} SKU) — dán thẳng vào khung chat AI Studio kia!`,
              `Copied full AI Studio prompt + JSON (${dataset.totalProducts} products · ${dataset.totalSkus} SKUs)!`
            )
      );
    } catch {
      onNotify?.(
        t(
          'Trình duyệt chặn clipboard — hãy dùng nút Tải file .md ở bên dưới rồi đính kèm vào AI Studio.',
          'Clipboard blocked — use the .md download button below instead.'
        )
      );
    }
  };

  const handleCopyLiveApiFeed = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const qs = new URLSearchParams();
    if (aiDetailLevel === 'full') qs.set('detail', 'full');
    if (modalCat !== 'all') qs.set('category', modalCat);
    const url = `${origin}/api/public/catalog.json${qs.toString() ? `?${qs.toString()}` : ''}`;
    const snippet = `Hãy kết nối API danh mục sản phẩm ROAR Coffee thời gian thực tại URL:\n${url}\n(Schema roar-coffee-catalog-v2 · chuẩn GS1 EAN-13 893531280xxxx · CORS public · hỗ trợ ETag 304 · trả về mảng products kèm variants, sku, barcode, priceVnd, priceUsd, inventory, imageUrl). Hãy tạo nút "Đồng bộ sản phẩm từ ROAR Coffee" để fetch trực tiếp URL trên và upsert theo sku/barcode.`;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedMode('api');
      window.setTimeout(() => setCopiedMode(null), 2600);
      onNotify?.(
        t(
          `Đã chép Link API đồng bộ trực tiếp (${url}) + câu lệnh kết nối AI Studio!`,
          `Copied live API sync URL (${url}) + AI Studio integration prompt!`
        )
      );
    } catch {
      onNotify?.(t(`Link API: ${url}`, `API URL: ${url}`));
    }
  };

  const handleCopyGoogleSheetsCsv = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const qs = new URLSearchParams();
    if (modalCat !== 'all') qs.set('category', modalCat);
    const url = `${origin}/api/public/catalog.csv${qs.toString() ? `?${qs.toString()}` : ''}`;
    const formula = `=IMPORTDATA("${url}")`;
    try {
      await navigator.clipboard.writeText(formula);
      setCopiedMode('csv_sheets');
      window.setTimeout(() => setCopiedMode(null), 2600);
      onNotify?.(
        t(
          `Đã chép công thức Google Sheets! Dán thẳng vào ô A1: ${formula}`,
          `Copied Google Sheets formula! Paste directly into cell A1: ${formula}`
        )
      );
    } catch {
      onNotify?.(formula);
    }
  };

  const handleCopyPromotionsFeed = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const url = `${origin}/api/public/promotions.json`;
    const snippet = `Hãy kết nối API khuyến mãi & combo tự động của ROAR Coffee tại URL:\n${url}\n(Schema roar-coffee-promotions-v1 · CORS public · ETag 304 · trả về mảng promotions và combos đang hoạt động kèm mã voucher, mức giảm và đơn tối thiểu).`;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedMode('promos_api');
      window.setTimeout(() => setCopiedMode(null), 2600);
      onNotify?.(
        t(
          `Đã chép Link API Khuyến mãi & Combo (${url})!`,
          `Copied Live Promotions & Combos API URL (${url})!`
        )
      );
    } catch {
      onNotify?.(url);
    }
  };

  if (!open) return null;

  const modalNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Xuất Danh Mục SKU & Barcode GS1', 'Export GS1 SKU & Barcode Catalog')}
      className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-2xl bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#003D25] text-white flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#C6A667]/20 border border-[#C6A667]/40 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5 text-[#F3D79B]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold leading-snug">
                {t('Xuất Danh Mục SKU & Barcode Chuẩn GS1 Việt Nam (893531280)', 'Export GS1 Vietnam SKU & Barcode Catalog (893531280)')}
              </h2>
              <p className="text-[11px] sm:text-xs text-white/75 mt-0.5">
                {t(
                  'Chọn nhóm sản phẩm cần xuất · Giữ nguyên 100% mã Barcode EAN-13 gốc toàn hệ thống · Ép định dạng Text chống lỗi khoa học trên Excel.',
                  'Pick any products to export · Preserves 100% canonical EAN-13 barcodes without renumbering · Enforces Text format in Excel.'
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/exports/ROAR-COFFEE-SKU-Barcode-893531280.xlsx"
              download="ROAR-COFFEE-SKU-Barcode-893531280.xlsx"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#F3D79B] text-[11px] font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('File tĩnh gốc (.xlsx)', 'Static Master (.xlsx)')}</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('Đóng', 'Close')}
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter Tabs (8 categories + All) */}
        <div className="px-4 sm:px-6 pt-3 pb-2.5 border-b border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#121C18] space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-[11px]">
            <button
              type="button"
              onClick={() => setModalCat('all')}
              className={`px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                modalCat === 'all'
                  ? 'bg-[#00552B] text-white'
                  : 'bg-white dark:bg-[#1E2E27] border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#253A31]'
              }`}
            >
              {t('Tất cả', 'All')}{' '}
              <span className="font-mono opacity-85">
                ({categoryStats.all.selected}/{categoryStats.all.total})
              </span>
            </button>
            {GS1_CATEGORY_RANGES.map((spec) => {
              const st = categoryStats[spec.category] || { total: 0, selected: 0, skus: 0 };
              const active = modalCat === spec.category;
              return (
                <button
                  key={spec.category}
                  type="button"
                  onClick={() => setModalCat(spec.category)}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#1E2E27] border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#253A31]'
                  }`}
                >
                  {lang === 'en' ? spec.labelEn : spec.labelVi}{' '}
                  <span className="font-mono opacity-85">
                    ({st.selected}/{st.total})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Quick Selection Actions */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t(
                  'Tìm tên SP, SKU cha, SKU biến thể hoặc Barcode 893531280...',
                  'Search product, parent SKU, variant SKU, or Barcode 893531280...'
                )}
                className="w-full pl-8 pr-8 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#1E2E27] dark:text-slate-100 font-mono"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={allVisibleSelected ? deselectVisibleGroup : selectVisibleGroup}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#1E2E27] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#253A31] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {allVisibleSelected ? <Square className="w-3.5 h-3.5" /> : <CheckSquare className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />}
                <span>
                  {allVisibleSelected
                    ? t(`Bỏ chọn nhóm đang hiện (${visibleProducts.length})`, `Deselect Shown (${visibleProducts.length})`)
                    : t(`Chọn nhóm đang hiện (${visibleProducts.length})`, `Select Shown (${visibleProducts.length})`)}
                </span>
              </button>
              <button
                type="button"
                onClick={selectByTableFilter}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#1E2E27] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#253A31] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Filter className="w-3 h-3 text-[#00552B] dark:text-[#6EE7A8]" />
                <span>{t(`Theo bộ lọc bảng (${tableFilteredProducts.length})`, `Table Filter (${tableFilteredProducts.length})`)}</span>
              </button>
              <button
                type="button"
                onClick={selectAll}
                className="px-2.5 py-1.5 rounded-lg bg-[#00552B]/10 dark:bg-[#00552B]/30 text-[#00552B] dark:text-[#6EE7A8] font-semibold hover:bg-[#00552B]/20 cursor-pointer"
              >
                {t('Chọn tất cả', 'Select All')}
              </button>
              <button
                type="button"
                onClick={clearAll}
                disabled={selectedIds.size === 0}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300 font-semibold hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
              >
                {t('Bỏ chọn hết', 'Clear All')}
              </button>
            </div>
          </div>
        </div>

        {/* Product Checklist */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 divide-y divide-slate-100 dark:divide-[#24372E]">
          {visibleProducts.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              {t('Không tìm thấy sản phẩm khớp từ khóa hoặc Barcode này.', 'No products match your search or barcode query.')}
            </div>
          ) : (
            visibleProducts.map((p) => {
              const checked = selectedIds.has(p.id);
              const qLower = search.trim().toLowerCase();
              const matchingVariants = qLower
                ? p.variants.filter(
                    (v) =>
                      v.sku.toLowerCase().includes(qLower) ||
                      v.barcode.toLowerCase().includes(qLower) ||
                      v.label.toLowerCase().includes(qLower)
                  )
                : p.variants.slice(0, 3);
              const extraCount = p.variants.length - matchingVariants.length;

              return (
                <label
                  key={p.id}
                  className={`py-2.5 flex items-start gap-3 cursor-pointer transition-colors rounded-lg px-2 -mx-2 ${
                    checked
                      ? 'bg-emerald-50/75 dark:bg-emerald-950/35'
                      : 'hover:bg-slate-50 dark:hover:bg-[#1C2B24]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleProduct(p.id)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-[#00552B] focus:ring-[#00552B] accent-[#00552B] cursor-pointer shrink-0"
                  />
                  <img
                    src={resolveMediaUrl(String(p.original.image_key || ''))}
                    alt={p.name_vi}
                    className="w-9 h-11 rounded-md object-cover border border-slate-200 dark:border-[#2C4238] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                        {lang === 'en' ? p.name_en : p.name_vi}
                      </p>
                      <span className="inline-flex items-center gap-1 text-[10.5px] font-mono px-2 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#00552B]/35 text-[#00552B] dark:text-[#6EE7A8] font-bold shrink-0">
                        <Barcode className="w-3 h-3" />
                        {p.barcode}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{p.sku}</span>
                      <span>·</span>
                      <span>{p.variants.length} SKU</span>
                      {p.sub_category && (
                        <>
                          <span>·</span>
                          <span>{p.sub_category}</span>
                        </>
                      )}
                    </div>
                    {matchingVariants.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {matchingVariants.map((v) => (
                          <span
                            key={v.sku}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#22342C] text-[10px] font-mono text-slate-700 dark:text-slate-300"
                          >
                            <span className="font-semibold">{v.sku}</span>
                            <span className="opacity-50">|</span>
                            <span className="text-[#00552B] dark:text-[#C6A667]">{v.barcode}</span>
                          </span>
                        ))}
                        {extraCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#22342C] text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            +{extraCount} SKU
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </label>
              );
            })
          )}
        </div>

        {/* Ecosystem Live Sync & AI Studio Prompt Strip (CSV Google Sheets, JSON & AI Studio Prompt) */}
        {(format === 'csv' || format === 'ai_prompt' || format === 'json') && (
          <div className="px-4 sm:px-6 py-3 border-t border-emerald-200 dark:border-[#2C4238] bg-emerald-50/75 dark:bg-[#13241D] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#00552B] dark:text-[#6EE7A8]">
                <Bot className="w-4 h-4 shrink-0" />
                <span>
                  {format === 'csv'
                    ? t(
                        'Đồng bộ Danh mục trực tiếp vào Google Sheets (=IMPORTDATA) hoặc POS/ERP',
                        'Live Sync Catalog directly into Google Sheets (=IMPORTDATA) or POS/ERP'
                      )
                    : t(
                        'Chuyển toàn bộ sản phẩm ROAR Coffee sang phần mềm AI Studio khác (100% giữ nguyên SKU & Barcode)',
                        'Transfer ROAR Coffee Catalog into another Google AI Studio app (100% lossless SKU & Barcode)'
                      )}
                </span>
              </div>
              {format !== 'csv' && (
                <div className="inline-flex rounded-lg border border-emerald-200 dark:border-[#2C4238] bg-white dark:bg-[#1E2E27] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setAiDetailLevel('compact')}
                    className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                      aiDetailLevel === 'compact'
                        ? 'bg-[#00552B] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t('Gọn (POS / Kho / ERP)', 'Compact (POS / ERP)')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiDetailLevel('full')}
                    className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                      aiDetailLevel === 'full'
                        ? 'bg-[#00552B] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t('Đầy đủ (+ Mô tả & Hương vị)', 'Full (+ Descriptions & Notes)')}
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
              {format !== 'csv' && (
                <input
                  type="text"
                  value={aiTargetNote}
                  onChange={(e) => setAiTargetNote(e.target.value)}
                  placeholder={t(
                    'Tuỳ chọn: Mô tả phần mềm AI Studio kia (VD: App POS bán hàng, App quản lý kho & nhập xuất tồn...)',
                    'Optional: Describe target AI Studio app (e.g. POS app, Inventory/Warehouse manager...)'
                  )}
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-emerald-200 dark:border-[#2C4238] bg-white dark:bg-[#1E2E27] text-slate-800 dark:text-slate-100"
                />
              )}
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {format !== 'csv' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyAiPrompt(selectedIds.size > 0 ? 'selected' : 'all', true)
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      {copiedMode === 'bundle' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#F3D79B]" />
                      )}
                      <span>
                        {copiedMode === 'bundle'
                          ? t('Đã tải JSON + Chép Prompt!', 'Downloaded JSON + Copied!')
                          : t('Tải JSON + Chép Prompt Ngắn (Khuyên dùng)', 'Download JSON + Copy Short Prompt')}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyAiPrompt(selectedIds.size > 0 ? 'selected' : 'all', false)
                      }
                      className="px-3 py-1.5 rounded-lg border border-[#00552B] bg-white dark:bg-[#1E2E27] hover:bg-emerald-50 dark:hover:bg-[#253A31] text-[#00552B] dark:text-[#6EE7A8] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedMode === 'full' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>
                        {copiedMode === 'full'
                          ? t('Đã chép Full Prompt!', 'Copied Full Prompt!')
                          : t('Chép Full Prompt + Data', 'Copy Full Prompt + Data')}
                      </span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void handleCopyLiveApiFeed()}
                  className="px-3 py-1.5 rounded-lg border border-amber-500/60 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedMode === 'api' ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>
                    {copiedMode === 'api'
                      ? t('Đã chép API Catalog!', 'Copied Catalog API!')
                      : t('API Catalog JSON', 'Catalog JSON API')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyGoogleSheetsCsv()}
                  className="px-3 py-1.5 rounded-lg border border-emerald-600/50 bg-white dark:bg-[#1E2E27] hover:bg-emerald-100/70 dark:hover:bg-[#253A31] text-[#00552B] dark:text-[#6EE7A8] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedMode === 'csv_sheets' ? <Check className="w-3.5 h-3.5" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                  <span>
                    {copiedMode === 'csv_sheets'
                      ? t('Đã chép =IMPORTDATA!', 'Copied =IMPORTDATA!')
                      : t('Google Sheets (=IMPORTDATA)', 'Google Sheets (=IMPORTDATA)')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyPromotionsFeed()}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C4238] bg-white dark:bg-[#1E2E27] hover:bg-slate-100 dark:hover:bg-[#253A31] text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedMode === 'promos_api' ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>
                    {copiedMode === 'promos_api'
                      ? t('Đã chép API Khuyến mãi!', 'Copied Promos API!')
                      : t('API Khuyến mãi & Combo', 'Promos & Combos API')}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer: Format Toggle & Export Buttons */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#121C18] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              {t('Định dạng xuất:', 'Export Format:')}
            </span>
            <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#1E2E27] p-0.5 gap-0.5">
              <button
                type="button"
                onClick={() => setFormat('xlsx')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  format === 'xlsx'
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#253A31]'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => setFormat('csv')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  format === 'csv'
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#253A31]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setFormat('json')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  format === 'json'
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#253A31]'
                }`}
              >
                <Braces className="w-3.5 h-3.5" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={() => setFormat('ai_prompt')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  format === 'ai_prompt'
                    ? 'bg-[#00552B] text-white'
                    : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-[#253A31]'
                }`}
              >
                <Bot className="w-3.5 h-3.5" />
                <span>AI Studio Prompt (.md)</span>
              </button>
            </div>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              {selectedIds.size > 0
                ? t(`Đang chọn: ${selectedIds.size} SP · ${selectedSkuCount} SKU`, `Selected: ${selectedIds.size} products · ${selectedSkuCount} SKUs`)
                : t(`Toàn bộ: ${allNormalized.length} SP · ${totalSkuCount} SKU`, `Full catalog: ${allNormalized.length} products · ${totalSkuCount} SKUs`)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 justify-end">
            <button
              type="button"
              disabled={exporting !== null || selectedIds.size === 0}
              onClick={() => void handleExport('selected')}
              className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {exporting === 'selected' ? (
                <Check className="w-3.5 h-3.5 animate-pulse" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {t(
                  `Tải ${selectedIds.size} SP đã chọn (${selectedSkuCount} SKU)`,
                  `Download ${selectedIds.size} Selected (${selectedSkuCount} SKUs)`
                )}
              </span>
            </button>
            <button
              type="button"
              disabled={exporting !== null || allNormalized.length === 0}
              onClick={() => void handleExport('all')}
              className="px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] disabled:opacity-45 text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {t(
                  `Tải toàn bộ (${allNormalized.length} SP · ${totalSkuCount} SKU)`,
                  `Download Full (${allNormalized.length} · ${totalSkuCount} SKUs)`
                )}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalNode;
  return createPortal(modalNode, document.body);
};
