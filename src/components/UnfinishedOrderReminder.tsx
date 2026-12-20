import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, PhoneCall, ShoppingBag, X } from 'lucide-react';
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
  const [callbackOpen, setCallbackOpen] = useState(false);
  const [cbName, setCbName] = useState('');
  const [cbPhone, setCbPhone] = useState('');
  const [cbBusy, setCbBusy] = useState(false);
  const [cbDoneMsg, setCbDoneMsg] = useState('');
  const [cbErr, setCbErr] = useState('');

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
          {hasAbandonedCart && (
            <button
              type="button"
              onClick={() => {
                setCallbackOpen((v) => !v);
                setCbErr('');
                setCbDoneMsg('');
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#C6A667]/50 text-[#F3D79B] hover:bg-[#C6A667]/15 font-semibold text-[11px] whitespace-nowrap cursor-pointer"
              title={t('Lưu giỏ & nhờ tư vấn gọi lại', 'Save cart & request callback')}
            >
              <PhoneCall className="w-3 h-3" />
              <span>{t('Tư vấn', 'Callback')}</span>
            </button>
          )}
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

      {hasAbandonedCart && callbackOpen && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setCbErr('');
            setCbDoneMsg('');
            setCbBusy(true);
            try {
              const itemsSummary = cart
                .slice(0, 4)
                .map((it) => `${it.nameVi} x${it.quantity}`)
                .join(', ');
              const res = await fetch('/api/public/leads/capture', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  source: 'abandoned_cart',
                  customerName: cbName.trim(),
                  phone: cbPhone.trim(),
                  itemsSummary,
                  estimatedTotalVnd: cartSubtotalVnd,
                }),
              });
              const d = await res.json().catch(() => ({}));
              if (!res.ok || !d?.ok) {
                setCbErr(d.error || t('Không gửi được yêu cầu.', 'Could not submit request.'));
                return;
              }
              setCbDoneMsg(d.message || t('Đã lưu! Nhân viên sẽ gọi lại sớm.', 'Saved! We will call you back shortly.'));
              setCbName('');
              setCbPhone('');
            } catch {
              setCbErr(t('Lỗi kết nối máy chủ.', 'Network error.'));
            } finally {
              setCbBusy(false);
            }
          }}
          className="mt-1.5 rounded-xl bg-[#0D1B14]/98 border border-[#C6A667]/40 p-2.5 text-xs text-[#F8F5EF] shadow-lg space-y-2"
        >
          <div className="text-[11px] font-semibold text-[#F3D79B]">
            {t('Lưu giỏ hàng & nhận tư vấn báo giá sỉ', 'Save cart & request wholesale advice')}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              value={cbName}
              onChange={(e) => setCbName(e.target.value)}
              placeholder={t('Tên của bạn', 'Your name')}
              className="rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-[11px] text-white placeholder:text-white/50 focus:border-[#C6A667] focus:outline-none"
              required
            />
            <input
              value={cbPhone}
              onChange={(e) => setCbPhone(e.target.value)}
              placeholder={t('SĐT / Zalo', 'Phone / Zalo')}
              className="rounded-lg border border-white/15 bg-white/10 px-2 py-1.5 text-[11px] text-white placeholder:text-white/50 focus:border-[#C6A667] focus:outline-none"
              required
            />
          </div>
          {cbErr && <div className="text-[11px] text-rose-300">{cbErr}</div>}
          {cbDoneMsg && (
            <div className="flex items-center gap-1 text-[11px] text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{cbDoneMsg}</span>
            </div>
          )}
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setCallbackOpen(false)}
              className="px-2 py-1 rounded text-[11px] text-white/65 hover:text-white cursor-pointer"
            >
              {t('Đóng', 'Close')}
            </button>
            <button
              type="submit"
              disabled={cbBusy}
              className="px-2.5 py-1 rounded-lg bg-[#C6A667] text-[#111111] font-bold text-[11px] hover:bg-[#D5B77B] disabled:opacity-60 cursor-pointer"
            >
              {cbBusy ? t('Đang gửi...', 'Sending...') : t('Gửi yêu cầu', 'Submit')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
