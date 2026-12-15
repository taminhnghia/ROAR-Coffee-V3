import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Coffee, ShoppingBag, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';

interface ContextualBeanBridgeBarProps {
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  subtitleEn: string;
  keywords: string[];
  preferredCategories?: string[];
  grindHintVi?: string;
  grindHintEn?: string;
  voucherCode?: string;
}

function getPriceVnd(p: Product): number {
  const v = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
  return Number(v?.priceVnd || p.price_vnd || 0);
}

function getPriceUsd(p: Product): number {
  const v = Array.isArray(p.variants) && p.variants.length > 0 ? p.variants[0] : null;
  return Number(v?.priceUsd || p.price_usd || 0);
}

export const ContextualBeanBridgeBar: React.FC<ContextualBeanBridgeBarProps> = ({
  titleVi,
  titleEn,
  subtitleVi,
  subtitleEn,
  keywords,
  preferredCategories = ['roasted_beans', 'roasted'],
  grindHintVi,
  grindHintEn,
  voucherCode,
}) => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen, setPendingVoucherCode, formatPrice, showToast } = useStore();
  const isVi = lang === 'vi';

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [addedId, setAddedId] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetchProductsWithFallback()
      .then((list) => {
        if (alive) setCatalog(list || []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const matched = useMemo(() => {
    const pool = catalog.filter(
      (p) =>
        p.status !== 'draft' &&
        p.status !== 'out_of_stock' &&
        ['roasted', 'roasted_beans', 'drip_bag', 'instant'].includes(p.category)
    );
    if (pool.length === 0) return [];
    const scored = [...pool].sort((a, b) => {
      const score = (p: Product) => {
        const hay = `${p.name_vi} ${p.name_en} ${p.slug} ${p.tasting_notes_vi || ''} ${p.origin_region || ''}`.toLowerCase();
        let s = preferredCategories.includes(p.category) ? 10 : 0;
        keywords.forEach((kw) => {
          if (kw && hay.includes(kw.toLowerCase())) s += 6;
        });
        if (p.featured) s += 2;
        return s;
      };
      return score(b) - score(a);
    });
    return scored.slice(0, 3);
  }, [catalog, keywords, preferredCategories]);

  if (matched.length === 0) return null;

  const handleQuickAdd = (p: Product) => {
    const v = p.variants?.[0];
    addToCart({
      productId: p.id,
      slug: p.slug,
      sku: v?.sku || p.sku,
      nameVi: p.name_vi,
      nameEn: p.name_en,
      imageKey: v?.imageKey || p.image_key,
      variantLabel: v?.label || '250g',
      unitPriceVnd: getPriceVnd(p),
      unitPriceUsd: getPriceUsd(p),
      quantity: 1,
      category: p.category,
    });
    if (voucherCode) setPendingVoucherCode(voucherCode);
    setAddedId(p.id);
    showToast(
      voucherCode
        ? t(`Đã thêm ${p.name_vi} & áp sẵn mã ${voucherCode}!`, `Added ${p.name_en} & applied ${voucherCode}!`)
        : t(`Đã thêm ${p.name_vi} vào giỏ hàng!`, `Added ${p.name_en} to cart!`)
    );
    setCartOpen(true);
    window.setTimeout(() => setAddedId(null), 2000);
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#14201A] border border-[#C6A667]/35 p-5 sm:p-6 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#E6C987] font-bold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('GỢI Ý HẠT ROAR KHỚP THÔNG SỐ VỪA CHỌN', 'MATCHED ROAR BEANS FOR YOUR SETUP')}</span>
          </p>
          <h3 className="text-base sm:text-lg font-black text-[#202020] dark:text-[#F1EFEA]">
            {t(titleVi, titleEn)}
          </h3>
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 max-w-2xl">
            {t(subtitleVi, subtitleEn)}
            {grindHintVi ? (
              <span className="ml-1.5 font-semibold text-[#00552B] dark:text-[#E6C987]">
                · {t(grindHintVi, grindHintEn || grindHintVi)}
              </span>
            ) : null}
          </p>
        </div>
        <Link
          to={localePath('/shop')}
          className="text-xs font-bold text-[#00552B] dark:text-[#E6C987] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
        >
          <span>{t('Xem tất cả dòng hạt', 'Browse all beans')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {matched.map((p) => {
          const isAdded = addedId === p.id;
          return (
            <div
              key={p.id}
              className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 p-3 flex flex-col justify-between gap-3"
            >
              <Link to={localePath(`/product/${p.slug}`)} className="flex items-start gap-3 group min-w-0">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-white dark:bg-[#16221C] shrink-0">
                  <MediaImage
                    imageKey={p.image_key}
                    alt={isVi ? p.name_vi : p.name_en}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-2 leading-snug group-hover:text-[#00552B] dark:group-hover:text-[#E6C987]">
                    {isVi ? p.name_vi : p.name_en}
                  </h4>
                  {(p.tasting_notes_vi || p.tasting_notes_en) && (
                    <p className="text-[10.5px] text-[#202020]/60 dark:text-white/55 line-clamp-1 flex items-center gap-1">
                      <Coffee className="w-3 h-3 shrink-0 text-[#00552B] dark:text-[#C6A667]" />
                      <span className="truncate">{isVi ? p.tasting_notes_vi : p.tasting_notes_en || p.tasting_notes_vi}</span>
                    </p>
                  )}
                  <p className="text-xs font-mono font-black text-[#00552B] dark:text-[#E6C987] tabular-nums">
                    {formatPrice(getPriceVnd(p), getPriceUsd(p))}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => handleQuickAdd(p)}
                className={`w-full py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                  isAdded
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                }`}
              >
                {isAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5 text-[#E6C987]" />}
                <span>{isAdded ? t('Đã thêm vào giỏ!', 'Added!') : t('Thêm nhanh 1 chạm', '1-Tap Add to Cart')}</span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
