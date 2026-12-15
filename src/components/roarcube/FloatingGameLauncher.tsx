import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Gamepad2 } from 'lucide-react';
import { stripLocalePrefix, useI18n } from '../../i18n/I18nContext';
import { hasPendingDailyRewards } from '../../lib/roarCubeStore';

export const FloatingGameLauncher: React.FC = () => {
  const { t, localePath } = useI18n();
  const { pathname } = useLocation();
  const [hasUnclaimed, setHasUnclaimed] = useState(() => hasPendingDailyRewards());

  useEffect(() => {
    const sync = () => setHasUnclaimed(hasPendingDailyRewards());
    window.addEventListener('roar-cube-state-sync', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('roar-cube-state-sync', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  const route = stripLocalePrefix(pathname);
  if (
    route.startsWith('/game') ||
    route.startsWith('/roar-cube') ||
    route.startsWith('/play') ||
    route.startsWith('/games') ||
    route.startsWith('/roar-play') ||
    route.startsWith('/admin') ||
    route.startsWith('/checkout')
  ) {
    return null;
  }

  return (
    <Link
      to={localePath('/play')}
      aria-label={t('Mở Kho Game ROAR Play & Win săn Voucher miễn phí', 'Open ROAR Play & Win Games Hub for free vouchers')}
      className="fixed bottom-[4.75rem] left-5 z-[38] group hidden lg:inline-flex items-center gap-2 pl-2.5 pr-3.5 py-2 rounded-2xl bg-[#082416] hover:bg-[#00552B] text-[#F8F5EF] border border-[#C6A667]/55 shadow-lg transition-all"
    >
      <span className="relative w-8 h-8 rounded-xl bg-[#C6A667]/20 border border-[#C6A667]/45 flex items-center justify-center shrink-0">
        <Gamepad2 className="w-4 h-4 text-[#C6A667]" />
        {hasUnclaimed && (
          <span
            aria-label={t('Có quà điểm danh hoặc vòng quay miễn phí hôm nay', 'Unclaimed daily check-in or lucky wheel')}
            className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-600 text-[9px] font-extrabold text-white flex items-center justify-center border border-[#082416]"
          >
            !
          </span>
        )}
      </span>
      <span className="leading-tight text-left">
        <span className="block text-[11px] font-extrabold text-[#C6A667] whitespace-nowrap">
          {t('ROAR Play & Win', 'ROAR Play & Win')}
        </span>
        <span className="block text-[10px] text-[#F8F5EF]/80 whitespace-nowrap">
          {hasUnclaimed ? t('Nhận quà hôm nay', 'Claim Daily Gift') : t('Kho Game · Săn Quà', 'Games · Win Vouchers')}
        </span>
      </span>
    </Link>
  );
};
