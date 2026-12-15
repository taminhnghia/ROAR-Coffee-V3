import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Edit3,
  ShieldCheck,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import {
  buildCatalogExportDataset,
  validateNormalizedCatalog,
  type CatalogProductLike,
} from '../../lib/catalogSkuBarcode';
import { triggerCatalogFileDownload } from './AdminCatalogExportModal';

interface AdminCatalogHealthAuditProps {
  products: any[];
  onEditProduct: (product: any) => void;
  showToast: (msg: string) => void;
}

interface CatalogIssueItem {
  productId: number;
  name: string;
  sku: string;
  severity: 'error' | 'warn';
  reasonVi: string;
  reasonEn: string;
  product: any;
}

export const AdminCatalogHealthAudit: React.FC<AdminCatalogHealthAuditProps> = ({
  products,
  onEditProduct,
  showToast,
}) => {
  const { t, lang } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [backingUp, setBackingUp] = useState(false);

  const audit = useMemo(() => {
    const issues: CatalogIssueItem[] = [];
    const safeProducts = Array.isArray(products) ? products : [];

    for (const p of safeProducts) {
      const name = String(p?.name_vi || p?.name_en || `#${p?.id}`);
      const sku = String(p?.sku || '');
      const status = String(p?.status || 'active');

      if (!String(p?.image_key || '').trim()) {
        issues.push({
          productId: Number(p.id),
          name,
          sku,
          severity: 'error',
          reasonVi: 'Thiếu ảnh đại diện (image_key trống)',
          reasonEn: 'Missing cover image',
          product: p,
        });
      }

      const priceVnd = Number(p?.price_vnd || 0);
      if (status !== 'configurable_on_request' && priceVnd <= 0) {
        issues.push({
          productId: Number(p.id),
          name,
          sku,
          severity: 'error',
          reasonVi: 'Giá bán VNĐ đang bằng 0',
          reasonEn: 'VND price is 0',
          product: p,
        });
      }

      const stock = Number(p?.inventory ?? 0);
      if (status === 'active' && stock <= 0) {
        issues.push({
          productId: Number(p.id),
          name,
          sku,
          severity: 'warn',
          reasonVi: 'Đang mở bán (active) nhưng tồn kho = 0',
          reasonEn: 'Active product with 0 inventory',
          product: p,
        });
      }

      if (!String(p?.name_en || '').trim()) {
        issues.push({
          productId: Number(p.id),
          name,
          sku,
          severity: 'warn',
          reasonVi: 'Thiếu tên tiếng Anh (name_en)',
          reasonEn: 'Missing English name',
          product: p,
        });
      }
    }

    const dataset = buildCatalogExportDataset(safeProducts as CatalogProductLike[], null);
    const gs1Check = validateNormalizedCatalog(dataset);

    const errorCount =
      issues.filter((i) => i.severity === 'error').length +
      gs1Check.invalidBarcodes.length +
      gs1Check.duplicateSkus.length +
      gs1Check.duplicateBarcodes.length;
    const warnCount = issues.filter((i) => i.severity === 'warn').length;

    const penalty = errorCount * 8 + warnCount * 2;
    const healthScore = safeProducts.length === 0 ? 100 : Math.max(0, Math.min(100, 100 - penalty));

    return {
      totalProducts: safeProducts.length,
      totalSkus: dataset.totalSkus,
      issues,
      gs1Check,
      errorCount,
      warnCount,
      healthScore,
    };
  }, [products]);

  const handleBackupJson = async () => {
    setBackingUp(true);
    try {
      const res = await triggerCatalogFileDownload(
        products as CatalogProductLike[],
        null,
        'json',
        { detailLevel: 'full' }
      );
      showToast(
        t(
          `Đã tải bản sao lưu JSON đầy đủ (${res.totalProducts} SP · ${res.totalSkus} SKU) → ${res.filename}`,
          `Downloaded full JSON backup (${res.totalProducts} products · ${res.totalSkus} SKUs) → ${res.filename}`
        )
      );
    } finally {
      setBackingUp(false);
    }
  };

  if (audit.totalProducts === 0) return null;

  const isHealthy = audit.errorCount === 0 && audit.warnCount === 0;

  return (
    <div
      className={`rounded-xl border transition-colors ${
        audit.errorCount > 0
          ? 'border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20'
          : audit.warnCount > 0
            ? 'border-amber-200 dark:border-amber-900/60 bg-amber-50/45 dark:bg-amber-950/20'
            : 'border-emerald-200 dark:border-[#2C4238] bg-emerald-50/50 dark:bg-[#14251E]'
      }`}
    >
      <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2.5 text-left cursor-pointer min-w-0 flex-1"
        >
          {isHealthy ? (
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle
              className={`w-4 h-4 shrink-0 ${
                audit.errorCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400'
              }`}
            />
          )}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
            <span className="font-bold text-slate-900 dark:text-slate-100">
              {t('Kiểm Toán Toàn Vẹn Danh Mục:', 'Catalog Health Audit:')}
            </span>
            <span className="font-mono font-extrabold text-[#00552B] dark:text-[#6EE7A8]">
              {audit.healthScore}/100
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              · {audit.totalProducts} SP / {audit.totalSkus} SKU GS1{' '}
              {audit.gs1Check.ok ? '✓' : '⚠'}
            </span>
            {audit.errorCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10.5px] font-bold">
                {audit.errorCount} {t('lỗi cần sửa', 'errors')}
              </span>
            )}
            {audit.warnCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10.5px] font-bold">
                {audit.warnCount} {t('cảnh báo', 'warnings')}
              </span>
            )}
            {isHealthy && (
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {t('Toàn bộ SKU, giá, ảnh & Barcode chuẩn 100%', 'All SKUs, prices, images & barcodes valid')}
              </span>
            )}
          </div>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0 ml-auto" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0 ml-auto" />
          )}
        </button>

        <button
          type="button"
          disabled={backingUp}
          onClick={() => void handleBackupJson()}
          className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1E2E27] border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Download className="w-3 h-3" />
          <span>{backingUp ? t('Đang sao lưu...', 'Backing up...') : t('Sao lưu Backup JSON', 'Backup Full JSON')}</span>
        </button>
      </div>

      {expanded && (
        <div className="px-3.5 pb-3 pt-1 border-t border-slate-200/70 dark:border-[#2C4238] space-y-2 text-xs">
          {audit.issues.length === 0 && audit.gs1Check.ok ? (
            <p className="text-emerald-700 dark:text-emerald-300 py-1">
              {t(
                'Tuyệt vời! Không phát hiện lỗi thiếu ảnh, giá bằng 0, hết kho hoặc trùng mã Barcode GS1 trên toàn bộ danh mục.',
                'Excellent! No missing images, zero prices, out-of-stock active items, or GS1 barcode conflicts detected.'
              )}
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-200/60 dark:divide-[#243830] rounded-lg bg-white/80 dark:bg-[#16221D] border border-slate-200/80 dark:border-[#2C4238]">
              {audit.issues.slice(0, 20).map((issue, idx) => (
                <div
                  key={`${issue.productId}-${idx}`}
                  className="px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          issue.severity === 'error'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {issue.severity === 'error' ? t('Lỗi', 'Error') : t('Cảnh báo', 'Warn')}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {issue.name}
                      </span>
                      <span className="font-mono text-[10.5px] text-slate-500">{issue.sku}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                      {lang === 'en' ? issue.reasonEn : issue.reasonVi}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditProduct(issue.product)}
                    className="px-2.5 py-1 rounded-md bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Edit3 className="w-3 h-3" />
                    {t('Sửa nhanh', 'Quick Fix')}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
