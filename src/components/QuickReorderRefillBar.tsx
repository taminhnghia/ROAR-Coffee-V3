import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, RefreshCw, ShoppingBag, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

export interface SavedOrderItemSnapshot {
  productId: number;
  slug: string;
  sku: string;
  nameVi: string;
  nameEn: string;
  variantLabel: string;
  quantity: number;
  unitPriceVnd: number;
  unitPriceUsd: number;
  imageKey: string;
}

export interface SavedOrderSnapshot {
  orderCode: string;
  createdAt: string;
  totalVnd: number;
  items: SavedOrderItemSnapshot[];
}

const STORAGE_KEY = 'roar_last_order_v1';
const DISMISS_SESSION_KEY = 'roar_reorder_bar_dismissed_v1';

export function saveLastOrderSnapshot(snapshot: SavedOrderSnapshot): void {
  if (typeof window === 'undefined' || !snapshot.items.length) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

function readLastOrderSnapshot(): SavedOrderSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedOrderSnapshot;
    if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

function estimateCycleDays(items: SavedOrderItemSnapshot[]): number {
  let totalGrams = 0;
  for (const item of items) {
    const label = `${item.variantLabel} ${item.nameVi}`.toLowerCase();
    const kgMatch = /(\d+(?:\.\d+)?)\s*kg/.exec(label);
    const gMatch = /(\d+)\s*g/.exec(label);
    const phinMatch = /(\d+)\s*(?:phin|gói|túi)/.exec(label);
    let unitG = 250;
    if (kgMatch) unitG = Math.round(parseFloat(kgMatch[1]) * 1000);
    else if (gMatch) unitG = parseInt(gMatch[1], 10);
    else if (phinMatch) unitG = parseInt(phinMatch[1], 10) * 12;
    totalGrams += unitG * Math.max(1, item.quantity);
  }
  // Average daily home brew consumption ~18g/day (clamped 10–45 days)
  return Math.max(10, Math.min(45, Math.round(totalGrams / 18)));
}

export const QuickReorderRefillBar: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, addToCart, showToast } = useStore();
  const [snapshot, setSnapshot] = useState<SavedOrderSnapshot | null>(() => readLastOrderSnapshot());
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(DISMISS_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [reordered, setReordered] = useState(false);

  useEffect(() => {
    if (dismissed || !user?.id) return;
    let active = true;
    apiFetch('/api/orders/my')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const orders = Array.isArray(data.orders) ? data.orders : [];
        const latest = orders[0];
        if (!latest || !Array.isArray(latest.items) || latest.items.length === 0) return;
        const mapped: SavedOrderSnapshot = {
          orderCode: String(latest.order_code || latest.orderCode || `#${latest.id}`),
          createdAt: String(latest.created_at || new Date().toISOString()),
          totalVnd: Number(latest.total_vnd || 0),
          items: latest.items
            .filter((it: any) => it && (it.product_id || it.productId))
            .map((it: any) => ({
              productId: Number(it.product_id || it.productId || 0),
              slug: String(it.slug || it.product_slug || ''),
              sku: String(it.sku || ''),
              nameVi: String(it.product_name_vi || it.name_vi || it.nameVi || 'ROAR Coffee'),
              nameEn: String(it.product_name_en || it.name_en || it.nameEn || 'ROAR Coffee'),
              variantLabel: String(it.variant_label || it.variantLabel || '250g'),
              quantity: Math.max(1, Number(it.quantity || 1)),
              unitPriceVnd: Number(it.unit_price_vnd || it.unitPriceVnd || 0),
              unitPriceUsd: Number(it.unit_price_usd || it.unitPriceUsd || 0),
              imageKey: String(it.image_key || it.imageKey || 'product_tiger'),
            })),
        };
        if (mapped.items.length > 0) {
          saveLastOrderSnapshot(mapped);
          setSnapshot(mapped);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id, apiFetch, dismissed]);

  const cycleMeta = useMemo(() => {
    if (!snapshot) return null;
    const createdMs = Date.parse(snapshot.createdAt);
    const daysAgo = Number.isFinite(createdMs)
      ? Math.max(0, Math.floor((Date.now() - createdMs) / 86_400_000))
      : 0;
    const cycleDays = estimateCycleDays(snapshot.items);
    const daysLeft = cycleDays - daysAgo;
    const dueSoon = daysLeft <= 4;
    return { daysAgo, cycleDays, daysLeft, dueSoon };
  }, [snapshot]);

  if (dismissed || !snapshot || !cycleMeta || snapshot.items.length === 0) return null;

  const firstItem = snapshot.items[0];
  const extraCount = snapshot.items.length - 1;
  const itemSummary =
    (lang === 'en' ? firstItem.nameEn : firstItem.nameVi) +
    (extraCount > 0 ? t(` + ${extraCount} món khác`, ` + ${extraCount} more`) : '');

  const handleOneTapReorder = () => {
    snapshot.items.forEach((it) => {
      addToCart({
        productId: it.productId,
        slug: it.slug,
        sku: it.sku,
        nameVi: it.nameVi,
        nameEn: it.nameEn,
        variantLabel: it.variantLabel,
        unitPriceVnd: it.unitPriceVnd,
        unitPriceUsd: it.unitPriceUsd,
        quantity: it.quantity,
        imageKey: it.imageKey,
      });
    });
    setReordered(true);
    showToast(
      t(
        `Đã thêm lại ${snapshot.items.length} món từ đơn ${snapshot.orderCode} vào giỏ!`,
        `Re-added ${snapshot.items.length} item(s) from ${snapshot.orderCode} to cart!`
      )
    );
  };

  return (
    <div
      className={`rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/30 bg-white dark:bg-[#16221C] px-3 py-2 sm:px-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 text-xs ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
            cycleMeta.dueSoon
              ? 'bg-[#C6A667]/20 text-[#8C6D32] dark:text-[#F3D79B]'
              : 'bg-[#00552B]/10 dark:bg-[#00552B]/30 text-[#00552B] dark:text-[#C6A667]'
          }`}
        >
          {cycleMeta.dueSoon ? <Clock className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-[#00552B] dark:text-[#C6A667] whitespace-nowrap">
              {cycleMeta.dueSoon
                ? t('Gợi ý rang mẻ mới · Sắp hết cà phê', 'Time for a Fresh Roast · Running Low')
                : t('Đặt lại nhanh đơn gần nhất', '1-Click Quick Reorder')}
            </span>
            <span className="text-[#202020]/40 dark:text-white/30">·</span>
            <span className="font-mono text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 tabular-nums">
              {cycleMeta.daysAgo === 0
                ? t('Hôm nay', 'Today')
                : t(`${cycleMeta.daysAgo} ngày trước (chu kỳ ~${cycleMeta.cycleDays} ngày)`, `${cycleMeta.daysAgo}d ago (~${cycleMeta.cycleDays}d cycle)`)}
            </span>
          </div>
          <p className="text-[11px] text-[#202020]/80 dark:text-[#F1EFEA]/80 truncate">
            <strong className="font-semibold">{itemSummary}</strong>{' '}
            <span className="opacity-70">({firstItem.variantLabel})</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {reordered ? (
          <Link
            to={localePath('/cart')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d5b578] text-[#111111] text-[11px] font-bold whitespace-nowrap transition-colors"
          >
            <span>{t('Thanh toán ngay', 'Checkout')}</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        ) : (
          <button
            type="button"
            onClick={handleOneTapReorder}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-3 h-3" />
            <span>{t('Đặt lại 1 chạm', '1-Tap Reorder')}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            try {
              window.sessionStorage.setItem(DISMISS_SESSION_KEY, '1');
            } catch {
              // ignore
            }
          }}
          aria-label={t('Ẩn gợi ý đặt lại', 'Dismiss reorder reminder')}
          className="p-1 rounded-md text-[#202020]/45 dark:text-[#F1EFEA]/45 hover:text-[#202020] dark:hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
