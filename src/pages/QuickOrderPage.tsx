import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  Check,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Sparkles,
  Table2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from '../components/MediaImage';
import { localizeVariantLabel } from '../lib/i18nHelpers';
import { printBrandCatalogue } from '../lib/printDocuments';
import { printThermalOrderReceipt, type ThermalPaperFormat } from '../components/fnb/fnbPrintUtils';
import { SmartQuickOrderParser } from '../components/SmartQuickOrderParser';

export const QuickOrderPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen, formatPrice, showToast, settings } = useStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [catFilter, setCatFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [variantIdxById, setVariantIdxById] = useState<Record<number, number>>({});
  const [qtyById, setQtyById] = useState<Record<number, number>>({});

  useEffect(() => {
    setLoading(true);
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => {
        const orderable = (list || []).filter(
          (p) =>
            p.status === 'active' &&
            p.category !== 'green_bean' &&
            p.sub_category !== 'Gift Voucher' &&
            !p.slug.startsWith('gift-voucher-')
        );
        setProducts(orderable);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name_vi.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [products, catFilter, search]);

  const selectedRows = useMemo(() => {
    return products
      .filter((p) => (qtyById[p.id] || 0) > 0)
      .map((p) => {
        const vIdx = variantIdxById[p.id] || 0;
        const v = p.variants?.[vIdx];
        const qty = qtyById[p.id] || 0;
        const unitPriceVnd = v?.priceVnd || p.price_vnd;
        const unitPriceUsd = v?.priceUsd || p.price_usd;
        const variantLabel = v?.label || (p.category === 'roasted_beans' ? '1 kg' : '250g');
        return {
          product: p,
          variantLabel,
          unitPriceVnd,
          unitPriceUsd,
          qty,
          lineTotalVnd: unitPriceVnd * qty,
        };
      });
  }, [products, qtyById, variantIdxById]);

  const totalUnits = selectedRows.reduce((s, r) => s + r.qty, 0);
  const totalVnd = selectedRows.reduce((s, r) => s + r.lineTotalVnd, 0);

  const handleBulkAddToCart = () => {
    if (selectedRows.length === 0) {
      showToast(t('Hãy chọn ít nhất 1 sản phẩm trước khi thêm vào giỏ.', 'Select at least 1 item first.'));
      return;
    }
    for (const row of selectedRows) {
      addToCart({
        productId: row.product.id,
        slug: row.product.slug,
        sku: row.product.sku,
        nameVi: row.product.name_vi,
        nameEn: row.product.name_en,
        variantLabel: row.variantLabel,
        unitPriceVnd: row.unitPriceVnd,
        unitPriceUsd: row.unitPriceUsd,
        quantity: row.qty,
        imageKey: row.product.image_key,
        unit: row.product.category === 'roasted_beans' ? 'kg' : 'unit',
        pricingTiers: row.product.pricing_tiers,
      });
    }
    showToast(
      t(
        `Đã thêm ${selectedRows.length} dòng (${totalUnits} sản phẩm) vào giỏ hàng!`,
        `Added ${selectedRows.length} SKUs (${totalUnits} items) to cart!`
      )
    );
    setCartOpen(true);
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-4 pb-28">
      {/* 1-Sentence Smart Quick-Order Parser (Text & Voice) */}
      <SmartQuickOrderParser products={products} />

      {/* Compact Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-3.5">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold flex items-center gap-1.5">
            <Table2 className="w-3.5 h-3.5" />
            <span>{t('Đặt Hàng Nhanh 1 Trang · Khách Quen & Chủ Quán', '1-Page Quick Bulk Order Sheet')}</span>
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Bảng Đặt Hàng Nhanh ROAR COFFEE', 'ROAR Quick Order Sheet')}
          </h1>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {t(
              'Chọn nhanh quy cách & số lượng nhiều dòng cà phê trên 1 màn hình duy nhất, bấm 1 nút đẩy toàn bộ vào giỏ.',
              'Pick variants and quantities across all ROAR SKUs on a single table and push everything to cart in one tap.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            to={localePath('/du-toan-quan-cafe')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{t('Dự toán lời quán', 'Café Profit Plan')}</span>
          </Link>
          <button
            type="button"
            onClick={() =>
              printBrandCatalogue({
                products: filtered,
                lang,
                formatPrice,
                companySettings: settings,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('In Bảng Giá PDF', 'Print PDF Sheet')}</span>
          </button>
        </div>
      </div>

      {/* Filter + Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {[
            { id: 'all', vi: 'Tất cả', en: 'All' },
            { id: 'roasted', vi: 'Rang Xay', en: 'Roasted' },
            { id: 'roasted_beans', vi: 'Hạt Rang Sỉ (kg)', en: 'Bulk Beans (kg)' },
            { id: 'drip_bag', vi: 'Phin Giấy', en: 'Drip Bag' },
            { id: 'instant', vi: 'Hòa Tan', en: 'Instant' },
            { id: 'pepper', vi: 'Tiêu Tây Nguyên', en: 'Pepper' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                catFilter === c.id
                  ? 'bg-[#00552B] text-white'
                  : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-[#202020]/75 dark:text-[#F1EFEA]/75'
              }`}
            >
              {t(c.vi, c.en)}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#202020]/45 dark:text-[#F1EFEA]/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Tìm tên cà phê hoặc SKU...', 'Search coffee or SKU...')}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs"
          />
        </div>
      </div>

      {/* Dense Order Table */}
      <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t('Đang tải danh mục sản phẩm...', 'Loading product catalog...')}
          </div>
        ) : (
          <div className="divide-y divide-[#202020]/8 dark:divide-white/8">
            {filtered.map((p) => {
              const vIdx = variantIdxById[p.id] || 0;
              const variants = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants : null;
              const activeVar = variants ? variants[vIdx] || variants[0] : null;
              const unitPrice = activeVar ? activeVar.priceVnd : p.price_vnd;
              const qty = qtyById[p.id] || 0;

              return (
                <div
                  key={p.id}
                  className={`p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    qty > 0 ? 'bg-[#00552B]/[0.04] dark:bg-[#C6A667]/[0.07]' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Link to={localePath(`/product/${p.slug}`)} className="w-11 h-11 rounded-lg overflow-hidden border border-[#202020]/10 shrink-0">
                      <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                    </Link>
                    <div className="min-w-0">
                      <Link
                        to={localePath(`/product/${p.slug}`)}
                        className="text-xs sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] truncate block"
                      >
                        {lang === 'vi' ? p.name_vi : p.name_en}
                      </Link>
                      <p className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                        {p.sku} · <span className="font-bold text-[#00552B] dark:text-[#C6A667]">{formatPrice(unitPrice)}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
                    {variants && variants.length > 1 ? (
                      <select
                        value={vIdx}
                        onChange={(e) =>
                          setVariantIdxById((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))
                        }
                        className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-1.5 text-xs font-medium max-w-[190px]"
                      >
                        {variants.map((v, idx) => (
                          <option key={idx} value={idx}>
                            {localizeVariantLabel(v.label, lang)} · {formatPrice(v.priceVnd)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-[11px] font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60 px-2">
                        {activeVar ? localizeVariantLabel(activeVar.label, lang) : p.category === 'roasted_beans' ? '1 kg' : '250g'}
                      </span>
                    )}

                    <div className="inline-flex items-center rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setQtyById((prev) => ({ ...prev, [p.id]: Math.max(0, (prev[p.id] || 0) - 1) }))}
                        aria-label="Decrease"
                        className="px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={999}
                        value={qty}
                        onChange={(e) =>
                          setQtyById((prev) => ({
                            ...prev,
                            [p.id]: Math.max(0, Math.min(999, Math.floor(Number(e.target.value) || 0))),
                          }))
                        }
                        className="w-11 text-center font-mono text-xs font-bold bg-transparent focus:outline-none tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => setQtyById((prev) => ({ ...prev, [p.id]: Math.min(999, (prev[p.id] || 0) + 1) }))}
                        aria-label="Increase"
                        className="px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="w-24 text-right font-mono text-xs font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                      {qty > 0 ? formatPrice(unitPrice * qty) : '—'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sticky Bottom Summary Action Bar */}
      {selectedRows.length > 0 && (
        <div className="fixed bottom-16 lg:bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-[960px] rounded-2xl bg-[#003D25] text-white border border-[#C6A667]/45 shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#C6A667]/20 text-[#E6C987] flex items-center justify-center shrink-0">
              <Check className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] text-[#E6C987] font-mono">
                {selectedRows.length} SKU · {totalUnits} {t('sản phẩm đã chọn', 'items selected')}
              </p>
              <p className="text-base sm:text-lg font-bold font-mono tabular-nums">
                {formatPrice(totalVnd)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(['k80', 'k58', 'a4'] as ThermalPaperFormat[]).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() =>
                  printThermalOrderReceipt({
                    format: fmt,
                    shopName: settings?.companyName || 'ROAR COFFEE® B2B',
                    docTitle: t('PHIẾU ĐẶT HÀNG NHANH QUÁN', 'CAFE QUICK ORDER SLIP'),
                    docCode: `QO-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`,
                    metaLines: [
                      { label: t('Số mã hàng', 'SKUs'), value: `${selectedRows.length} SKU (${totalUnits} SP)` },
                      { label: t('Khổ in', 'Paper'), value: fmt === 'a4' ? 'Khổ A4' : fmt === 'k80' ? 'Máy in nhiệt K80 (80mm)' : 'Máy in nhiệt K58 (58mm)' },
                    ],
                    items: selectedRows.map((row) => ({
                      name: lang === 'en' ? row.product.name_en : row.product.name_vi,
                      note: row.variantLabel || row.product.sku,
                      qtyText: `x${row.qty}`,
                      totalText: formatPrice(row.unitPriceVnd * row.qty),
                    })),
                    totalLabel: t('TỔNG TẠM TÍNH', 'ESTIMATED TOTAL'),
                    totalValue: formatPrice(totalVnd),
                    footerNote: t('Đặt sỉ nhanh tại roarcoffee.vn/dat-nhanh', 'Rapid B2B restock at roarcoffee.vn/dat-nhanh'),
                  })
                }
                className="px-2.5 py-2 rounded-lg border border-[#C6A667]/45 text-[#E6C987] text-[11px] font-bold hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer"
                title={fmt === 'a4' ? 'In phiếu khổ A4' : `In máy in nhiệt ${fmt.toUpperCase()}`}
              >
                <Printer className="w-3.5 h-3.5" />
                {fmt === 'a4' ? 'In A4' : `In ${fmt.toUpperCase()}`}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setQtyById({})}
              className="px-3 py-2 rounded-lg border border-white/20 text-xs font-medium hover:bg-white/10 cursor-pointer"
            >
              {t('Xóa chọn', 'Clear')}
            </button>
            <button
              type="button"
              onClick={handleBulkAddToCart}
              className="px-4 py-2 rounded-xl bg-[#C6A667] hover:bg-[#D5B77B] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t('Đẩy toàn bộ vào giỏ hàng', 'Add All to Cart')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {selectedRows.length === 0 && (
        <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#16221C] border border-[#00552B]/15 dark:border-[#C6A667]/25 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[#202020]/75 dark:text-[#F1EFEA]/75">
            <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            {t('Mẹo: Nhập số lượng ở bất kỳ dòng nào bên trên — thanh chốt giỏ nhanh sẽ tự động hiện ngay.', 'Tip: Set quantity on any row above to reveal the 1-tap checkout bar.')}
          </span>
          <Link to={localePath('/b2b')} className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline">
            {t('Cần chính sách đại lý HORECA? →', 'Need HORECA partner rates? →')}
          </Link>
        </div>
      )}
    </div>
  );
};
