import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Clock, ShoppingBag, X } from 'lucide-react';
import { stripLocalePrefix, useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

const PENDING_ORDER_KEY = 'roar_unfinished_order_v1';
const DISMISS_SESSION_KEY = 'roar_unfinished_reminder_dismissed_v1';

export interface UnfinishedOrderSnapshot {
  orderNumber: string;
  totalVnd: number;
  paymentMethod: string;
  createdAt: string;
}

export function saveUnfinishedOrderReminder(order: UnfinishedOrderSnapshot) {
  try {
    window.localStorage.setItem(PENDING_ORDER_KEY, JSON.stringify(order));
    window.sessionStorage.removeItem(DISMISS_SESSION_KEY);
    window.dispatchEvent(new CustomEvent('roar:unfinished-order-updated'));
  } catch {
    // ignore storage errors
  }
}

export function clearUnfinishedOrderReminder(orderNumber?: string) {
  try {
    if (orderNumber) {
      const raw = window.localStorage.getItem(PENDING_ORDER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as UnfinishedOrderSnapshot;
        if (parsed.orderNumber && parsed.orderNumber !== orderNumber) return;
      }
    }
    window.localStorage.removeItem(PENDING_ORDER_KEY);
    window.dispatchEvent(new CustomEvent('roar:unfinished-order-updated'));
  } catch {
    // ignore storage errors
  }
}

function readLocalUnfinishedOrder(): UnfinishedOrderSnapshot | null {
  try {
    const raw = window.localStorage.getItem(PENDING_ORDER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UnfinishedOrderSnapshot;
    if (!parsed?.orderNumber) return null;
    // Expire local reminder after 48 hours
    const ageMs = Date.now() - new Date(parsed.createdAt || 0).getTime();
    if (Number.isFinite(ageMs) && ageMs > 48 * 3600 * 1000) {
      window.localStorage.removeItem(PENDING_ORDER_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const UnfinishedOrderReminder: React.FC = () => {
  const { t, localePath } = useI18n();
  const { cart, cartCount, cartSubtotalVnd, formatPrice, user, apiFetch } = useStore();
  const { pathname } = useLocation();
  const cleanRoute = stripLocalePrefix(pathname);

  const [pendingOrder, setPendingOrder] = useState<UnfinishedOrderSnapshot | null>(() => readLocalUnfinishedOrder());
  const [dismissedKey, setDismissedKey] = useState<string>(() => {
    try {
      return window.sessionStorage.getItem(DISMISS_SESSION_KEY) || '';
    } catch {
      return '';
    }
  });

  // Listen for local checkout creation / payment confirmation updates
  useEffect(() => {
    const syncLocal = () => setPendingOrder(readLocalUnfinishedOrder());
    window.addEventListener('roar:unfinished-order-updated', syncLocal);
    return () => window.removeEventListener('roar:unfinished-order-updated', syncLocal);
  }, []);

  // Also check logged-in member's latest awaiting_payment order
  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch('/api/account/dashboard')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !Array.isArray(d?.orders)) return;
        const unpaid = d.orders.find(
          (o: any) =>
            o.payment_status === 'awaiting_payment' &&
            o.order_status !== 'Cancelled' &&
            o.order_status !== 'Completed'
        );
        if (unpaid) {
          setPendingOrder({
            orderNumber: String(unpaid.order_number),
            totalVnd: Number(unpaid.total_vnd || 0),
            paymentMethod: String(unpaid.payment_method || 'vietqr'),
            createdAt: String(unpaid.created_at || new Date().toISOString()),
          });
        } else {
          // If the locally stored order is no longer awaiting payment, clear it
          setPendingOrder((prev) => {
            if (!prev) return null;
            const matched = d.orders.find((o: any) => o.order_number === prev.orderNumber);
            if (matched && matched.payment_status !== 'awaiting_payment') {
              clearUnfinishedOrderReminder(prev.orderNumber);
              return null;
            }
            return prev;
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, apiFetch, cleanRoute]);

  // Hide on checkout/cart/tracking/game/admin routes so it never gets in the way
  const hiddenRoute =
    cleanRoute === '/cart' ||
    cleanRoute === '/checkout' ||
    cleanRoute === '/tra-cuu-don-hang' ||
    cleanRoute === '/track-order' ||
    cleanRoute === '/orders/track' ||
    cleanRoute.startsWith('/play') ||
    cleanRoute.startsWith('/games') ||
    cleanRoute.startsWith('/admin');

  const hasPendingOrder = Boolean(pendingOrder);
  const hasAbandonedCart = !hasPendingOrder && cart.length > 0 && cartCount > 0;

  const currentKey = hasPendingOrder
    ? `order:${pendingOrder!.orderNumber}`
    : `cart:${cartCount}:${cartSubtotalVnd}`;

  const isVisible = !hiddenRoute && (hasPendingOrder || hasAbandonedCart) && dismissedKey !== currentKey;

  // Expose banner height as CSS custom property so FloatingAssistDock shifts cleanly above it on mobile
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.style.setProperty('--roar-unfinished-bar-h', isVisible ? '52px' : '0px');
    return () => {
      document.documentElement.style.setProperty('--roar-unfinished-bar-h', '0px');
    };
  }, [isVisible]);

  if (!isVisible) return null;

  const isProductDetail = cleanRoute.startsWith('/product/');

  const dismiss = () => {
    setDismissedKey(currentKey);
    try {
      window.sessionStorage.setItem(DISMISS_SESSION_KEY, currentKey);
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed z-[35] left-1/2 -translate-x-1/2 ${
        isProductDetail
          ? 'bottom-[calc(128px+env(safe-area-inset-bottom,0px))]'
          : 'bottom-[calc(68px+env(safe-area-inset-bottom,0px))]'
      } lg:bottom-4 w-[calc(100%-20px)] max-w-[420px] pointer-events-auto`}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0D1B14]/95 dark:bg-[#16221C]/95 text-[#F8F5EF] border border-[#C6A667]/40 shadow-lg backdrop-blur-md text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {hasPendingOrder ? (
            <Clock className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
          ) : (
            <ShoppingBag className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
          )}
          <span className="truncate font-medium">
            {hasPendingOrder
              ? t(
                  `Đơn ${pendingOrder!.orderNumber} chờ thanh toán (${formatPrice(pendingOrder!.totalVnd)})`,
                  `Order ${pendingOrder!.orderNumber} awaiting payment (${formatPrice(pendingOrder!.totalVnd)})`
                )
              : t(
                  `Giỏ hàng dở dang · ${cartCount} món (${formatPrice(cartSubtotalVnd)})`,
                  `Unfinished cart · ${cartCount} items (${formatPrice(cartSubtotalVnd)})`
                )}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Link
            to={
              hasPendingOrder
                ? `${localePath('/tra-cuu-don-hang')}?orderNumber=${encodeURIComponent(pendingOrder!.orderNumber)}`
                : localePath('/checkout')
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C6A667] hover:bg-[#D5B77B] text-[#111111] font-bold text-[11px] whitespace-nowrap transition-colors"
          >
            <span>{hasPendingOrder ? t('Thanh toán', 'Pay Now') : t('Hoàn tất', 'Finish')}</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t('Ẩn nhắc nhở', 'Dismiss reminder')}
            className="p-1 rounded text-white/60 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
