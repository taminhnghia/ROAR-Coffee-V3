import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flame, RefreshCw, ShoppingBag, X } from 'lucide-react';
import { type Product, useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { MediaImage } from './MediaImage';

interface ProductQuickViewModalProps {
  product: Product | null;
  onClose: () => void;
}

interface BatchPreview {
  batch_code: string;
  roast_date: string;
  daysSinceRoast: number;
  freshnessLabelVi: string;
  freshnessLabelEn: string;
}

export const ProductQuickViewModal: React.FC<ProductQuickViewModalProps> = ({ product, onClose }) => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, formatPrice, apiFetch, showToast } = useStore();
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [latestBatch, setLatestBatch] = useState<BatchPreview | null>(null);

  useEffect(() => {
    setSelectedVariantIdx(0);
    setQuantity(1);
    setLatestBatch(null);
    if (!product) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    apiFetch(`/api/roast-batches/by-product/${encodeURIComponent(product.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.batch) setLatestBatch(d.batch);
      })
      .catch(() => {});

    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, apiFetch, onClose]);

  if (!product) return null;

  const variants = Array.isArray(product.variants) && product.variants.length > 0
    ? product.variants
    : [{ label: '250g', priceVnd: product.price_vnd, priceUsd: product.price_usd }];
  const activeVariant = variants[selectedVariantIdx] || variants[0];

  const handleAdd = () => {
    addToCart({
      productId: product.id,
      slug: product.slug,
      sku: product.sku,
      nameVi: product.name_vi,
      nameEn: product.name_en,
      variantLabel: activeVariant.label,
      unitPriceVnd: activeVariant.priceVnd,
      unitPriceUsd: activeVariant.priceUsd,
      quantity,
      imageKey: product.image_key,
    });
    showToast(
      t(
        `Đã thêm ${quantity} × ${product.name_vi} (${activeVariant.label}) vào giỏ.`,
        `Added ${quantity} × ${product.name_en} (${activeVariant.label}) to cart.`
      )
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'vi' ? product.name_vi : product.name_en}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#F8F5EF] dark:bg-[#121C18] border border-[#202020]/15 dark:border-white/15 rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Image */}
        <div className="md:col-span-5 relative bg-[#EDE7DC] dark:bg-[#0B120F] aspect-square md:aspect-auto">
          <MediaImage
            imageKey={product.image_key}
            alt={lang === 'vi' ? product.name_vi : product.name_en}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Đóng xem nhanh', 'Close quick view')}
            className="md:hidden absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Right Details */}
        <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-[#00552B] dark:text-[#C6A667]">
                  SKU: {product.sku}
                </p>
                <h3 className="text-xl font-serif font-semibold text-[#202020] dark:text-white mt-0.5">
                  {lang === 'vi' ? product.name_vi : product.name_en}
                </h3>
                <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-0.5">
                  {lang === 'vi' ? product.subtitle_vi : product.subtitle_en}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('Đóng xem nhanh', 'Close quick view')}
                className="hidden md:flex w-8 h-8 rounded-lg border border-[#202020]/15 dark:border-white/15 items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {latestBatch && (
              <Link
                to={localePath(`/trace/${latestBatch.batch_code}`)}
                onClick={onClose}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/20 dark:border-[#C6A667]/30 text-xs hover:opacity-90 transition"
              >
                <span className="flex items-center gap-1.5 text-[#00552B] dark:text-[#C6A667] font-medium truncate">
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  Lot #{latestBatch.batch_code} · {lang === 'vi' ? latestBatch.freshnessLabelVi : latestBatch.freshnessLabelEn}
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#00552B] dark:text-[#C6A667]" />
              </Link>
            )}

            <p className="text-xs text-[#202020]/75 dark:text-white/75 leading-relaxed">
              <span className="font-semibold text-[#202020] dark:text-white">{t('Hương vị:', 'Notes:')}</span>{' '}
              {lang === 'vi' ? product.tasting_notes_vi : product.tasting_notes_en}
            </p>

            {/* Variants */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#202020]/65 dark:text-white/65 mb-1.5">
                {t('Chọn quy cách', 'Select Option')}
              </p>
              <div className="flex flex-wrap gap-2">
                {variants.map((v, idx) => (
                  <button
                    type="button"
                    key={v.label}
                    onClick={() => setSelectedVariantIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer tabular-nums ${
                      idx === selectedVariantIdx
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Price & Qty */}
            <div className="flex items-center justify-between pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <div>
                <p className="text-[11px] text-[#202020]/55 dark:text-white/55">{t('Tạm tính', 'Subtotal')}</p>
                <p className="text-xl font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {formatPrice(activeVariant.priceVnd * quantity, activeVariant.priceUsd * quantity)}
                </p>
              </div>
              <div className="flex items-center border border-[#202020]/15 dark:border-white/15 rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-8 h-8 text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  −
                </button>
                <span className="w-8 text-center text-xs font-mono font-semibold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                  className="w-8 h-8 text-sm font-semibold hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleAdd}
              className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              {t('Thêm vào giỏ hàng ngay', 'Add to Cart Now')}
            </button>
            <div className="flex items-center justify-between gap-2 text-xs">
              <Link
                to={localePath(`/subscriptions?product=${product.slug}`)}
                onClick={onClose}
                className="flex items-center gap-1.5 font-medium text-[#00552B] dark:text-[#C6A667] hover:underline"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {t('Giao định kỳ -15%', 'Subscribe -15%')}
              </Link>
              <Link
                to={localePath(`/product/${product.slug}`)}
                onClick={onClose}
                className="font-medium text-[#202020]/70 dark:text-white/70 hover:text-[#00552B] dark:hover:text-[#C6A667]"
              >
                {t('Xem chi tiết & đánh giá →', 'Full details & reviews →')}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
