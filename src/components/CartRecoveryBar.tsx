import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Clock, Copy, Gift, ShoppingBag, Sparkles, Truck, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

const FREESHIP_THRESHOLD_VND = 500000;
const EXIT_INTENT_SESSION_KEY = 'roar_exit_intent_shown_v1';

export const CartRecoveryBar: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { t, localePath } = useI18n();
  const { cart, cartOpen, setCartOpen, setPendingVoucherCode, pendingVoucherCode, formatPrice, showToast } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const [copiedZalo, setCopiedZalo] = useState(false);
  const [exitOfferOpen, setExitOfferOpen] = useState(false);
  const [countdownSec, setCountdownSec] = useState(15 * 60);

  const cleanPath = pathname.replace(/^\/en(?=\/|$)/, '') || '/';

  const hiddenRoute =
    cleanPath.startsWith('/admin') ||
    cleanPath.startsWith('/ops') ||
    cleanPath === '/cart' ||
    cleanPath === '/checkout';

  const summary = useMemo(() => {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotalVnd = cart.reduce((sum, item) => sum + item.unitPriceVnd * item.quantity, 0);
    const remainingFreeship = Math.max(0, FREESHIP_THRESHOLD_VND - subtotalVnd);
    return { count, subtotalVnd, remainingFreeship };
  }, [cart]);

  // Respectful 1-time-per-session exit-intent save offer (desktop cursor exit near top edge)
  useEffect(() => {
    if (hiddenRoute || cartOpen) return;
    let alreadyShown = false;
    try {
      alreadyShown = window.sessionStorage.getItem(EXIT_INTENT_SESSION_KEY) === '1';
    } catch {
      alreadyShown = false;
    }
    if (alreadyShown) return;

    const mountTime = Date.now();
    const handleMouseLeave = (e: MouseEvent) => {
      if (e.clientY > 12) return;
      const elapsedMs = Date.now() - mountTime;
      // Only trigger if user has items in cart OR spent at least 15s browsing
      if (summary.count === 0 && elapsedMs < 15000) return;
      try {
        if (window.sessionStorage.getItem(EXIT_INTENT_SESSION_KEY) === '1') return;
        window.sessionStorage.setItem(EXIT_INTENT_SESSION_KEY, '1');
      } catch {
        // ignore storage restrictions
      }
      setExitOfferOpen(true);
    };

    document.addEventListener('mouseleave', handleMouseLeave);
    return () => {
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [hiddenRoute, cartOpen, summary.count]);

  useEffect(() => {
    if (!exitOfferOpen) return;
    const timer = window.setInterval(() => {
      setCountdownSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [exitOfferOpen]);

  const formattedTimer = `${String(Math.floor(countdownSec / 60)).padStart(2, '0')}:${String(countdownSec % 60).padStart(2, '0')}`;

  const handleApplyExitVoucher = () => {
    const code = summary.subtotalVnd >= 450000 ? 'ROARCOMBO15' : 'ROARWELCOME10';
    setPendingVoucherCode(code);
    setExitOfferOpen(false);
    showToast(
      t(
        `Đã tự động áp mã ${code} vào giỏ hàng của bạn!`,
        `Auto-applied ${code} to your cart!`
      )
    );
    if (summary.count > 0) {
      navigate(localePath('/checkout'));
    } else {
      navigate(localePath('/tim-gu-ca-phe'));
    }
  };

  const handleCopyCartForZalo = async () => {
    const lines = [
      '🛒 GIỎ HÀNG ĐÃ LƯU — ROAR COFFEE®',
      ...cart.map(
        (item) =>
          `• ${item.nameVi} (${item.variantLabel}) × ${item.quantity} = ${Math.round(
            item.unitPriceVnd * item.quantity
          ).toLocaleString('vi-VN')}₫`
      ),
      `👉 Tạm tính: ${Math.round(summary.subtotalVnd).toLocaleString('vi-VN')}₫`,
      '🔗 Quay lại thanh toán nhanh: https://roarcoffee.vn/checkout',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedZalo(true);
      showToast(
        t(
          'Đã sao chép giỏ hàng — dán lưu vào Zalo hoặc gửi đồng nghiệp đặt chung ngay!',
          'Cart summary copied — paste into Zalo or share with your team!'
        )
      );
      setTimeout(() => setCopiedZalo(false), 2200);
    } catch {
      showToast(t('Không thể sao chép tự động lúc này.', 'Could not copy automatically.'));
    }
  };

  const showBar = !dismissed && !hiddenRoute && !cartOpen && summary.count > 0;

  if (!showBar && !exitOfferOpen) {
    return null;
  }

  return (
    <>
      {/* 1-Time Non-Intrusive Exit-Intent Save Offer */}
      {exitOfferOpen && !hiddenRoute && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label={t('Quà giữ chân ROAR COFFEE', 'ROAR COFFEE Exit Save Offer')}
          className="fixed bottom-20 right-3 sm:right-5 z-50 w-[min(370px,calc(100vw-1.5rem))] rounded-2xl bg-[#071A12] text-[#F8F5EF] border border-[#C6A667]/55 shadow-2xl p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#E6CB8A] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {summary.count > 0
                    ? t('ĐỪNG BỎ QUÊN MẺ RANG MỚI', 'WAIT — SAVE YOUR FRESH ROAST')
                    : t('QUÀ LÀM QUEN TỪ XƯỞNG RANG', 'ROASTERY WELCOME GIFT')}
                </span>
              </p>
              <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                {summary.count > 0
                  ? t(
                      `Tặng thêm mã ${summary.subtotalVnd >= 450000 ? 'ROARCOMBO15 (-15%)' : 'ROARWELCOME10 (-10%)'} cho giỏ đang giữ!`,
                      `Unlock ${summary.subtotalVnd >= 450000 ? 'ROARCOMBO15 (-15%)' : 'ROARWELCOME10 (-10%)'} on your saved cart!`
                    )
                  : t(
                      'Chưa chọn được gu? Tặng mã -10% & Trắc nghiệm Gu 30s',
                      'Not sure which roast? Take -10% + 30s Taste Quiz'
                    )}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setExitOfferOpen(false)}
              aria-label={t('Đóng ưu đãi', 'Dismiss offer')}
              className="p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-xs text-[#F8F5EF]/80 leading-relaxed">
            {summary.count > 0
              ? t(
                  `Giỏ của bạn đang có ${summary.count} sản phẩm (${formatPrice(summary.subtotalVnd)}). Bấm 1 chạm để tự áp mã & giữ suất rang mới 48h.`,
                  `You have ${summary.count} item(s) (${formatPrice(summary.subtotalVnd)}) waiting. Tap once to apply your code & lock fresh 48h roast.`
                )
              : t(
                  'Chỉ 30 giây chọn đúng dòng cà phê rang mộc không tẩm bơ đậu nành hợp gu nhất + giảm ngay 10% đơn đầu.',
                  'Find your exact 100% pure-roasted coffee match in 30 seconds with 10% off your first order.'
                )}
          </p>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/8 border border-white/10 px-3 py-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#E6CB8A]">
              <Gift className="w-3.5 h-3.5 shrink-0" />
              <span>{summary.subtotalVnd >= 450000 ? 'ROARCOMBO15' : 'ROARWELCOME10'}</span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-emerald-300 tabular-nums">
              <Clock className="w-3 h-3 shrink-0" />
              <span>{t(`Giữ mã ${formattedTimer}`, `Reserved ${formattedTimer}`)}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApplyExitVoucher}
              className="flex-1 py-2.5 px-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>
                {summary.count > 0
                  ? t('Áp mã & Thanh toán ngay', 'Apply & Checkout Now')
                  : t('Nhận mã -10% & Tìm Gu', 'Claim -10% & Find Taste')}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setExitOfferOpen(false)}
              className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white/80 cursor-pointer"
            >
              {t('Để sau', 'Later')}
            </button>
          </div>
        </div>
      )}

      {/* Existing Saved Cart Recovery Bar */}
      {showBar && (
        <div
          role="region"
          aria-label={t('Thanh nhắc giỏ hàng chưa thanh toán', 'Saved cart recovery bar')}
          className="fixed bottom-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-40 sm:w-[min(760px,calc(100vw-2rem))] rounded-2xl bg-[#071A12]/95 backdrop-blur-md text-white border border-[#C6A667]/45 shadow-2xl px-3.5 py-2.5 sm:px-4 sm:py-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-xl bg-[#00552B] border border-[#C6A667]/40 flex items-center justify-center shrink-0 relative">
                <ShoppingBag className="w-4 h-4 text-[#E5C98B]" />
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C6A667] text-[#111111] font-mono text-[10px] font-extrabold flex items-center justify-center">
                  {summary.count}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate tabular-nums">
                  {t('Giỏ đang giữ', 'Saved cart')}: <span className="text-[#E5C98B]">{formatPrice(summary.subtotalVnd)}</span>
                  {pendingVoucherCode && (
                    <span className="ml-1.5 font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#00552B] text-[#E6CB8A]">
                      {pendingVoucherCode}
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-emerald-200/85 truncate flex items-center gap-1 tabular-nums">
                  <Truck className="w-3 h-3 shrink-0 text-[#C6A667]" />
                  {summary.remainingFreeship > 0
                    ? t(
                        `Thêm ${formatPrice(summary.remainingFreeship)} để nhận Freeship 0₫`,
                        `Add ${formatPrice(summary.remainingFreeship)} for Free Shipping`
                      )
                    : t('Đã đạt Freeship 0₫ toàn quốc!', 'Qualified for Free Shipping!')}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 ml-auto">
              <button
                type="button"
                onClick={handleCopyCartForZalo}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-emerald-100 cursor-pointer transition-colors"
                title={t('Sao chép tóm tắt giỏ hàng gửi qua Zalo', 'Copy cart summary for Zalo')}
              >
                {copiedZalo ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5 text-[#C6A667]" />}
                <span className="hidden sm:inline">{copiedZalo ? t('Đã lưu Zalo', 'Copied') : t('Gửi giỏ Zalo', 'Save to Zalo')}</span>
              </button>
              <Link
                to={localePath('/checkout')}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-[11.5px] font-extrabold transition-colors"
              >
                <span>{t('Thanh toán', 'Checkout')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setDismissed(true)}
                aria-label={t('Ẩn thanh nhắc giỏ hàng', 'Dismiss cart bar')}
                className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
