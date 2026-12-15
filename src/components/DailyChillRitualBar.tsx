import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CloudSun, Disc3, Moon, Pause, Play, Sunrise } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { roarCafeAudio, type CafeAudioState, type CafeTrackId } from './RoarCafeAudioEngine';
import { TOTAL_GAMES_COUNT } from '../lib/gamesCatalog';

interface RitualConfig {
  id: 'morning' | 'afternoon' | 'evening';
  track: CafeTrackId;
  greetingVi: string;
  greetingEn: string;
  soundLabelVi: string;
  soundLabelEn: string;
  icon: 'morning' | 'afternoon' | 'evening';
}

function getRitualForHour(hour: number): RitualConfig {
  if (hour >= 5 && hour < 12) {
    return {
      id: 'morning',
      track: 'highland_dawn',
      greetingVi: 'Chào buổi sáng · Phin CBU',
      greetingEn: 'Good Morning · Highland Phin',
      soundLabelVi: 'Nhạc Sáng Cao Nguyên',
      soundLabelEn: 'Highland Dawn Audio',
      icon: 'morning',
    };
  }
  if (hour >= 12 && hour < 18) {
    return {
      id: 'afternoon',
      track: 'dalat_rain',
      greetingVi: 'Chiều Cao Nguyên · Chill & Tập trung',
      greetingEn: 'Highland Afternoon · Rainy Focus',
      soundLabelVi: 'Nhạc Mưa Đà Lạt',
      soundLabelEn: 'Da Lat Rain Audio',
      icon: 'afternoon',
    };
  }
  return {
    id: 'evening',
    track: 'midnight_vinyl',
    greetingVi: 'Tối chậm rãi · Đĩa Than 60 BPM',
    greetingEn: 'Slow Evening · Midnight Vinyl',
    soundLabelVi: 'Nhạc Đĩa Than Khuya',
    soundLabelEn: 'Midnight Vinyl Audio',
    icon: 'evening',
  };
}

export const DailyChillRitualBar: React.FC = () => {
  const { t, localePath } = useI18n();
  const [audioState, setAudioState] = useState<CafeAudioState>(() => roarCafeAudio.getState());

  const ritual = useMemo(() => getRitualForHour(new Date().getHours()), []);

  useEffect(() => {
    return roarCafeAudio.subscribe(setAudioState);
  }, []);

  const isPlayingRitual = audioState.playing && audioState.trackId === ritual.track;

  const handleToggleRitualAudio = () => {
    if (isPlayingRitual) {
      roarCafeAudio.stop();
    } else {
      roarCafeAudio.setTrack(ritual.track);
      roarCafeAudio.start();
    }
  };

  const RitualIcon =
    ritual.icon === 'morning' ? Sunrise : ritual.icon === 'afternoon' ? CloudSun : Moon;

  return (
    <nav
      aria-label={t('Nhịp cà phê và điều hướng nhanh', 'Daily coffee ritual and quick navigation')}
      className="w-full bg-[#F3EFE6]/90 dark:bg-[#111B16]/95 border-b border-[#202020]/10 dark:border-white/10"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-6 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        {/* Left: Calm Ambient Ritual Greeting + Single Audio Toggle */}
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] whitespace-nowrap">
            <RitualIcon className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
            <span>{t(ritual.greetingVi, ritual.greetingEn)}</span>
          </span>
          <span className="text-[#202020]/20 dark:text-white/20 select-none" aria-hidden="true">
            |
          </span>
          <button
            type="button"
            onClick={handleToggleRitualAudio}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isPlayingRitual
                ? 'text-[#00552B] dark:text-[#C6A667]'
                : 'text-[#00552B] dark:text-[#C6A667] hover:underline underline-offset-4'
            }`}
          >
            {isPlayingRitual ? (
              <>
                <Disc3 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <Pause className="w-3 h-3 shrink-0" />
                <span>{t('Tạm dừng nhạc', 'Pause Audio')}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>{t(ritual.soundLabelVi, ritual.soundLabelEn)}</span>
              </>
            )}
          </button>
        </div>

        {/* Right: Clean Unboxed Editorial Quick-Jump Links (Zero Pill Clutter) */}
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar text-xs font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">
          <a
            href="#games-launcher"
            className="hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline underline-offset-4 whitespace-nowrap transition-colors"
          >
            {t(`${TOTAL_GAMES_COUNT} Mini-Game`, `${TOTAL_GAMES_COUNT} Mini-Games`)}
          </a>
          <a
            href="#picks"
            className="hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline underline-offset-4 whitespace-nowrap transition-colors"
          >
            {t('Gợi ý Gu', 'For Your Taste')}
          </a>
          <a
            href="#combos"
            className="hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline underline-offset-4 whitespace-nowrap transition-colors"
          >
            {t('Combo Mùa', 'Seasonal Combos')}
          </a>
          <a
            href="#featured-catalog"
            className="hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline underline-offset-4 whitespace-nowrap transition-colors"
          >
            {t('Cà Phê Nổi Bật', 'Featured Coffee')}
          </a>
          <Link
            to={localePath('/journal')}
            className="hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline underline-offset-4 whitespace-nowrap transition-colors"
          >
            {t('Tạp Chí', 'Journal')}
          </Link>
          <Link
            to={localePath('/subscriptions')}
            className="font-bold text-[#00552B] dark:text-[#C6A667] hover:underline underline-offset-4 whitespace-nowrap transition-colors"
          >
            {t('Giao định kỳ -15%', 'Subscribe -15%')}
          </Link>
        </div>
      </div>
    </nav>
  );
};
