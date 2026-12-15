import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Coffee, RefreshCw, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore, type Product } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';

interface QuickReorderLockerCardProps {
  orders?: any[];
}

const LOCKER_KEY = 'roar_quick_reorder_locker_v1';

interface LockerPref {
  productId?: number;
  productSlug?: string;
  title: string;
  weightG: number;
  grind: string;
  cupsPerDay: number;
  lastOrderDate: string;
}

export const QuickReorderLockerCard: React.FC<QuickReorderLockerCardProps> = ({ orders = [] }) => {
  const { lang, localePath } = useI18n();
  const { addToCart, showToast } = useStore();
  const navigate = useNavigate();
  const vi = lang === 'vi';

  const [products, setProducts] = useState<Product[]>([]);
  const [editing, setEditing] = useState(false);
  const [addedToast, setAddedToast] = useState(false);

  useEffect(() => {
    let active = true;
    fetchProductsWithFallback()
      .then((list) => {
        if (active && Array.isArray(list)) {
          setProducts(list as Product[]);
        }
      })
      .catch(() => {
        // Fallback silently
      });
    return () => {
      active = false;
    };
  }, []);

  const derivedDefault = useMemo<LockerPref>(() => {
    try {
      const saved = window.localStorage.getItem(LOCKER_KEY);
      if (saved) return JSON.parse(saved) as LockerPref;
    } catch {
      // ignore storage errors
    }

    const firstOrderItem = orders?.[0]?.items?.[0];
    const matchedProduct =
      products.find((p) => p.id === firstOrderItem?.product_id || p.slug === firstOrderItem?.slug) ||
      products.find(
        (p) =>
          p.category === 'roasted' ||
          p.category === 'roasted_beans' ||
          p.slug?.includes('robusta') ||
          p.slug?.includes('arabica')
      ) ||
      products[0];

    return {
      productId: matchedProduct?.id,
      productSlug: matchedProduct?.slug,
      title: firstOrderItem?.product_name_vi || matchedProduct?.name_vi || 'ROAR Fine Robusta Đắk Lắk',
      weightG: 500,
      grind: 'Xay Phin Truyền Thống',
      cupsPerDay: 2,
      lastOrderDate:
        orders?.[0]?.created_at?.slice(0, 10) ||
        new Date(Date.now() - 8 * 86400000).toISOString().slice(0, 10),
    };
  }, [orders, products]);

  const [pref, setPref] = useState<LockerPref>(derivedDefault);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LOCKER_KEY);
      if (!saved && derivedDefault.productId) {
        setPref(derivedDefault);
      }
    } catch {
      // ignore
    }
  }, [derivedDefault]);

  const savePref = (next: LockerPref) => {
    setPref(next);
    try {
      window.localStorage.setItem(LOCKER_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const daysSinceLast = Math.max(
    0,
    Math.floor((Date.now() - new Date(`${pref.lastOrderDate}T00:00:00`).getTime()) / 86400000)
  );
  const totalDaysInBag = Math.max(5, Math.floor(pref.weightG / Math.max(15, pref.cupsPerDay * 20)));
  const daysLeft = Math.max(0, totalDaysInBag - daysSinceLast);
  const pctRemaining = Math.max(0, Math.min(100, Math.round((daysLeft / totalDaysInBag) * 100)));

  const handleOneTapReorder = () => {
    const prod =
      products.find((p) => p.id === pref.productId || p.slug === pref.productSlug) ||
      products.find((p) => p.category === 'roasted' || p.category === 'roasted_beans') ||
      products[0];

    if (prod) {
      const matchedVariant =
        (prod.variants || []).find(
          (v) =>
            v.weightG === pref.weightG ||
            v.weightGrams === pref.weightG ||
            v.label.includes(`${pref.weightG}g`) ||
            (pref.weightG === 1000 && v.label.toLowerCase().includes('1kg'))
        ) || prod.variants?.[0];

      const unitPriceVnd = Number(matchedVariant?.priceVnd ?? prod.price_vnd ?? 185000);
      const unitPriceUsd = Number(matchedVariant?.priceUsd ?? prod.price_usd ?? 7.5);
      const variantLabel = `${matchedVariant?.label || `${pref.weightG}g`} · ${pref.grind}`;

      addToCart({
        productId: prod.id,
        slug: prod.slug,
        sku: matchedVariant?.sku || prod.sku,
        nameVi: prod.name_vi,
        nameEn: prod.name_en,
        variantLabel,
        unitPriceVnd,
        unitPriceUsd,
        baseUnitPriceVnd: unitPriceVnd,
        baseUnitPriceUsd: unitPriceUsd,
        category: prod.category,
        quantity: 1,
        imageKey: matchedVariant?.imageKey || prod.image_key,
        pricingTiers: prod.pricing_tiers,
      });
      showToast(
        vi
          ? `Đã đưa ${prod.name_vi} (${variantLabel}) vào giỏ hàng!`
          : `Added ${prod.name_en} (${variantLabel}) to cart!`
      );
    }
    setAddedToast(true);
    window.setTimeout(() => {
      setAddedToast(false);
      navigate(localePath('/checkout'));
    }, 500);
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#00552B]/20 dark:border-[#C6A667]/30 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
          </div>
          <div>
            <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
              {vi ? 'KỆ GU CỦA TÔI · 1-TAP REORDER LOCKER' : 'MY TASTE LOCKER · 1-TAP REORDER'}
            </p>
            <h3 className="font-serif text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
              {pref.title}
            </h3>
            <p className="text-xs text-[#202020]/70 dark:text-[#F4F1EA]/70 font-mono tabular-nums">
              {pref.weightG}g · {pref.grind} · {pref.cupsPerDay} {vi ? 'ly/ngày' : 'cups/day'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setEditing((e) => !e)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer hover:border-[#00552B] dark:hover:border-[#C6A667]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{editing ? (vi ? 'Xong' : 'Done') : vi ? 'Đổi gu' : 'Edit'}</span>
        </button>
      </div>

      {/* Bag Depletion Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
          <span className="text-[#202020]/70 dark:text-[#F4F1EA]/70">
            {vi ? 'Ước tính lượng hạt còn trong tủ' : 'Estimated bag remaining'}
          </span>
          <strong className={daysLeft <= 3 ? 'text-rose-600 dark:text-rose-400' : 'text-[#00552B] dark:text-[#C6A667]'}>
            {daysLeft === 0
              ? vi
                ? 'Hết túi — Cần bổ sung ngay!'
                : 'Empty — Time to restock!'
              : vi
                ? `Còn ~${daysLeft} ngày (${pctRemaining}%)`
                : `~${daysLeft} days left (${pctRemaining}%)`}
          </strong>
        </div>
        <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full transition-all ${daysLeft <= 3 ? 'bg-rose-500' : 'bg-[#00552B] dark:bg-[#C6A667]'}`}
            style={{ width: `${pctRemaining}%` }}
          />
        </div>
      </div>

      {editing && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[#202020]/8 dark:border-white/8 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1">{vi ? 'Dòng hạt ROAR' : 'ROAR Bean'}</label>
            <select
              value={pref.productId ?? ''}
              onChange={(e) => {
                const p = products.find((x) => x.id === Number(e.target.value));
                if (p) {
                  savePref({
                    ...pref,
                    productId: p.id,
                    productSlug: p.slug,
                    title: vi ? p.name_vi : p.name_en,
                  });
                }
              }}
              className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
            >
              {products.slice(0, 18).map((p) => (
                <option key={p.id} value={p.id}>
                  {vi ? p.name_vi : p.name_en}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">{vi ? 'Trọng lượng' : 'Weight'}</label>
            <select
              value={pref.weightG}
              onChange={(e) => savePref({ ...pref, weightG: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono"
            >
              <option value={250}>250g</option>
              <option value={500}>500g</option>
              <option value={1000}>1.000g</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">{vi ? 'Số ly / ngày' : 'Cups / day'}</label>
            <select
              value={pref.cupsPerDay}
              onChange={(e) => savePref({ ...pref, cupsPerDay: Number(e.target.value) })}
              className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n} {vi ? 'ly/ngày' : 'cups/day'}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label className="block font-semibold mb-1">{vi ? 'Cỡ xay quen thuộc' : 'Preferred Grind'}</label>
            <select
              value={pref.grind}
              onChange={(e) => savePref({ ...pref, grind: e.target.value })}
              className="w-full px-2.5 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
            >
              <option value="Nguyên hạt (Whole Bean)">Nguyên hạt (Whole Bean)</option>
              <option value="Xay Phin Truyền Thống">Xay Phin Truyền Thống</option>
              <option value="Xay Máy Espresso">Xay Máy Espresso</option>
              <option value="Xay Pour-Over V60">Xay Pour-Over V60</option>
              <option value="Xay Cold Brew Thô">Xay Cold Brew Thô</option>
            </select>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-[#202020]/60 dark:text-[#F4F1EA]/60">
          {vi
            ? 'Không tự trừ tiền định kỳ — chủ động bấm 1 chạm khi sắp hết hạt.'
            : 'No auto-charge — tap only when you want a fresh bag.'}
        </span>
        <button
          type="button"
          onClick={handleOneTapReorder}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-xs cursor-pointer whitespace-nowrap"
        >
          {addedToast ? <Check className="w-4 h-4 text-[#E6C57F]" /> : <RefreshCw className="w-3.5 h-3.5" />}
          <span>
            {addedToast
              ? vi
                ? 'Đang mở Thanh toán...'
                : 'Opening Checkout...'
              : vi
                ? 'Đặt Lại 1 Chạm'
                : '1-Tap Reorder'}
          </span>
          <ShoppingBag className="w-3.5 h-3.5 opacity-80" />
        </button>
      </div>
    </div>
  );
};
