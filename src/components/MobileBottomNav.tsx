import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Coffee, Gift, Home, ShoppingBag, User } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { hardRefreshToHome } from '../lib/hardRefreshHome';

export const MobileBottomNav: React.FC = () => {
  const { t, localePath, stripLocale } = useI18n();
  const { cartCount, setCartOpen, user } = useStore();
  const location = useLocation();
  const current = stripLocale(location.pathname);

  if (current.startsWith('/admin')) return null;

  const isActive = (path: string) => {
    if (path === '/') return current === '/';
    return current.startsWith(path);
  };

  const isPromotionsActive = isActive('/promotions') || isActive('/uu-dai');

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/96 dark:bg-[#131F19]/96 backdrop-blur-md border-t border-[#202020]/10 dark:border-white/10 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] pb-safe transition-colors"
    >
      <div className="grid grid-cols-5 h-[60px] px-1">
        <Link
          to={localePath('/')}
          onClick={(e) => {
            if (!isActive('/')) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            void hardRefreshToHome(localePath('/'));
          }}
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10.5px] font-semibold transition-colors ${
            isActive('/') ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020]/58 dark:text-[#F1EFEA]/58'
          }`}
        >
          {isActive('/') && (
            <span aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-[#00552B] dark:bg-[#C6A667]" />
          )}
          <Home className="w-[19px] h-[19px]" />
          <span className="truncate">{t('Trang chủ', 'Home')}</span>
        </Link>

        <Link
          to={localePath('/shop')}
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10.5px] font-semibold transition-colors ${
            isActive('/shop') || isActive('/coffee') || isActive('/product')
              ? 'text-[#00552B] dark:text-[#C6A667]'
              : 'text-[#202020]/58 dark:text-[#F1EFEA]/58'
          }`}
        >
          {(isActive('/shop') || isActive('/coffee') || isActive('/product')) && (
            <span aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-[#00552B] dark:bg-[#C6A667]" />
          )}
          <Coffee className="w-[19px] h-[19px]" />
          <span className="truncate">{t('Sản phẩm', 'Shop')}</span>
        </Link>

        <Link
          to={localePath('/promotions')}
          aria-label={t('Ưu đãi ROAR COFFEE', 'ROAR COFFEE Offers')}
          className="relative flex flex-col items-center justify-end pb-1.5 min-h-[48px] text-[10.5px] font-bold transition-colors group"
        >
          <div className="relative -mt-3 mb-0.5 flex items-center justify-center">
            {/* Expanding golden pulse ring */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border border-[#E6C77A] roar-promo-orb-ripple"
            />
            {/* Ambient soft gold backlight */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-0.5 rounded-full bg-gradient-to-tr from-[#00552B]/35 via-[#C6A667]/45 to-[#F7E19C]/50 blur-sm opacity-80 animate-pulse"
            />
            {/* Compact raised emerald-gold glowing orb */}
            <span
              className={`relative w-[38px] h-[38px] rounded-full flex items-center justify-center overflow-hidden border-[1.5px] transition-transform duration-200 group-active:scale-95 roar-promo-orb-glow ${
                isPromotionsActive
                  ? 'bg-gradient-to-br from-[#0A7A43] via-[#00552B] to-[#00331A] border-[#F6DC93]'
                  : 'bg-gradient-to-br from-[#006B37] via-[#004E27] to-[#002D17] border-[#D8B972]'
              }`}
            >
              {/* Metallic sheen sweep */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-4 w-4 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-ac-shimmer"
              />
              <Gift className="relative z-10 w-[18px] h-[18px] text-[#F9E3A1] roar-promo-icon-glint" strokeWidth={2.2} />
            </span>
            {/* Blinking warm gold beacon dot */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#FFE27A] border border-[#003D25] roar-promo-blink-dot"
            />
          </div>
          <span
            className={`truncate tracking-tight ${
              isPromotionsActive
                ? 'text-[#00552B] dark:text-[#F2D58B]'
                : 'text-[#00552B] dark:text-[#E2C57C]'
            }`}
          >
            {t('Ưu đãi', 'Offers')}
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10.5px] font-semibold transition-colors cursor-pointer ${
            isActive('/cart') || isActive('/checkout') ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020]/58 dark:text-[#F1EFEA]/58'
          }`}
        >
          {(isActive('/cart') || isActive('/checkout')) && (
            <span aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-[#00552B] dark:bg-[#C6A667]" />
          )}
          <div className="relative">
            <ShoppingBag className="w-[19px] h-[19px]" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#00552B] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </div>
          <span className="truncate">{t('Giỏ hàng', 'Cart')}</span>
        </button>

        <Link
          to={localePath('/account')}
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10.5px] font-semibold transition-colors ${
            isActive('/account') ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020]/58 dark:text-[#F1EFEA]/58'
          }`}
        >
          {isActive('/account') && (
            <span aria-hidden="true" className="absolute top-0 left-1/2 -translate-x-1/2 w-7 h-[2.5px] rounded-b-full bg-[#00552B] dark:bg-[#C6A667]" />
          )}
          <div className="relative">
            <User className="w-[19px] h-[19px]" />
            {(user?.unreadNotifications ?? 0) > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#C6A667] text-[#111111] text-[9px] font-bold flex items-center justify-center tabular-nums">
                {user!.unreadNotifications}
              </span>
            )}
          </div>
          <span className="truncate">{t('Tài khoản', 'Account')}</span>
        </Link>
      </div>
    </nav>
  );
};
