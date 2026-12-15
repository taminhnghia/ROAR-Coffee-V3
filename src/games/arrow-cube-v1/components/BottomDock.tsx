import React from 'react';
import {
  Lightbulb,
  Flame,
  ScanEye,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Infinity as InfinityIcon,
  Timer,
  Swords,
  CalendarDays,
  Sparkles,
  Undo2,
  Check,
  Leaf,
  ZoomIn,
  ZoomOut,
  X,
  Coffee,
  Gift,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import { GameMode } from '../types/game';
import {
  formatBeanMultiplier,
  getNextStreakDay,
  LOGIN_STREAK_REWARDS,
} from '../game/rewardsConfig';

interface BottomDockProps {
  t: Translations;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mode: GameMode;
  dailyCompletedToday: boolean;
  onSelectMode: (mode: GameMode) => void;
  hints: number;
  bombs: number;
  scans: number;
  wands: number;
  canUndo: boolean;
  bombArmed: boolean;
  onUseHint: () => void;
  onUseWand: () => void;
  onUndo: () => void;
  onToggleBomb: () => void;
  onUseScan: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetCamera: () => void;
  showDailyStreakPopup?: boolean;
  loginStreakDay?: number;
  activeDailyBeanMultiplier?: number;
  onClaimDailyStreak?: () => void;
  onDismissDailyStreak?: () => void;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  t,
  collapsed,
  onToggleCollapse,
  mode,
  dailyCompletedToday,
  onSelectMode,
  hints,
  bombs,
  scans,
  wands,
  canUndo,
  bombArmed,
  onUseHint,
  onUseWand,
  onUndo,
  onToggleBomb,
  onUseScan,
  onZoomIn,
  onZoomOut,
  onResetCamera,
  showDailyStreakPopup = false,
  loginStreakDay = 0,
  activeDailyBeanMultiplier = 1,
  onClaimDailyStreak,
  onDismissDailyStreak,
}) => {
  const hasActiveBoost = activeDailyBeanMultiplier > 1;
  const showMobileTip = bombArmed || mode === 'zen' || hasActiveBoost;
  const nextStreakDay = getNextStreakDay(loginStreakDay);
  const todayReward = LOGIN_STREAK_REWARDS[nextStreakDay - 1] ?? LOGIN_STREAK_REWARDS[0];
  const todayMultLabel = formatBeanMultiplier(todayReward.beanMultiplier);
  const activeMultLabel = formatBeanMultiplier(activeDailyBeanMultiplier);

  return (
    <>
      {/* Sleek Floating Camera Zoom & Reset Rail (always reachable with 1 thumb on mobile & desktop) */}
      <div
        className={`pointer-events-auto absolute right-2.5 sm:right-5 z-20 flex flex-col gap-1.5 transition-all duration-200 ${
          collapsed
            ? 'bottom-[calc(3.6rem+env(safe-area-inset-bottom))] sm:bottom-16'
            : 'bottom-[calc(8.6rem+env(safe-area-inset-bottom))] sm:bottom-24'
        }`}
      >
        <button
          type="button"
          onClick={onZoomIn}
          aria-label="Zoom In"
          title="+"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#161B22]/95 text-slate-700 dark:text-slate-200 shadow-sm hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 active:scale-95 transition-all cursor-pointer"
        >
          <ZoomIn className="h-4.5 w-4.5" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          aria-label="Zoom Out"
          title="−"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#161B22]/95 text-slate-700 dark:text-slate-200 shadow-sm hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 active:scale-95 transition-all cursor-pointer"
        >
          <ZoomOut className="h-4.5 w-4.5" />
        </button>
        <button
          type="button"
          onClick={onResetCamera}
          aria-label={t.resetView}
          title={t.resetView}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#161B22]/95 text-slate-700 dark:text-slate-200 shadow-sm hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 active:scale-95 transition-all cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {/* Main Bottom Control Dock */}
      <div className="@container pointer-events-none absolute bottom-[max(0.5rem,env(safe-area-inset-bottom))] sm:bottom-4 left-1/2 z-20 flex w-[min(960px,96%)] -translate-x-1/2 flex-col items-center">
        {/* First-Login-of-Day: Daily Streak Bonus Popup anchored cleanly above BottomDock (no backdrop-blur over WebGL) */}
        {showDailyStreakPopup && (
          <div
            role="dialog"
            aria-label={t.dailyStreakBonusTitle}
            className="pointer-events-auto relative mb-2.5 w-full max-w-[440px] rounded-xl border border-amber-300/90 dark:border-amber-700/70 bg-white/98 dark:bg-[#161B22]/98 p-3.5 shadow-lg transition-all duration-200"
          >
            {/* Header row */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                  <Flame className="h-4 w-4 shrink-0" />
                  <h3 className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                    {t.dailyStreakBonusTitle}
                  </h3>
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                  {t.dayLabel.replace('{day}', String(nextStreakDay))}/7
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="font-mono-tabular font-semibold text-amber-700 dark:text-amber-400">
                    {todayMultLabel} {t.roarBeansUnit}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={onDismissDailyStreak}
                aria-label={t.close}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 7-Day Multiplier Progression Strip */}
            <div className="mt-2.5 grid grid-cols-7 gap-1">
              {LOGIN_STREAK_REWARDS.map((reward) => {
                const isCompleted = loginStreakDay < 7 && reward.day <= loginStreakDay;
                const isToday = reward.day === nextStreakDay;
                const multText = formatBeanMultiplier(reward.beanMultiplier);
                return (
                  <div
                    key={reward.day}
                    className={`flex flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center transition-colors ${
                      isToday
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/45 text-amber-900 dark:text-amber-200'
                        : isCompleted
                        ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/25 text-emerald-700 dark:text-emerald-400'
                        : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <span className="font-mono-tabular text-[10px] font-semibold leading-none">
                      D{reward.day}
                    </span>
                    <span
                      className={`mt-1 font-mono-tabular text-[10px] font-bold leading-none ${
                        isToday
                          ? 'text-amber-700 dark:text-amber-300'
                          : isCompleted
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="mx-auto h-3 w-3 stroke-[2.5]" />
                      ) : reward.isGrand ? (
                        <span className="inline-flex items-center gap-0.5">
                          <Gift className="h-2.5 w-2.5 text-amber-500 shrink-0" />
                          {multText}
                        </span>
                      ) : (
                        multText
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Reward Breakdown & Primary Claim Action */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 dark:border-slate-800 pt-2.5">
              <div className="flex flex-col min-w-0">
                <span className="flex items-center gap-1.5 font-mono-tabular text-xs font-bold text-slate-900 dark:text-slate-100">
                  <Coffee className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>+{todayReward.coins.toLocaleString()} {t.roarBeansUnit}</span>
                  {todayReward.hints ? <span className="text-blue-600 dark:text-blue-400">· +{todayReward.hints} {t.hint}</span> : null}
                  {todayReward.wands ? <span className="text-fuchsia-600 dark:text-fuchsia-400">· +{todayReward.wands} {t.wand}</span> : null}
                  {todayReward.bombs ? <span className="text-orange-600 dark:text-orange-400">· +{todayReward.bombs} {t.bomb}</span> : null}
                  {todayReward.scans ? <span className="text-emerald-600 dark:text-emerald-400">· +{todayReward.scans} {t.scan}</span> : null}
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {t.dailyStreakBonusSub}
                </span>
              </div>

              <button
                type="button"
                onClick={onClaimDailyStreak}
                className="flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 active:scale-[0.98] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all whitespace-nowrap cursor-pointer"
              >
                <span>{t.dailyStreakClaimCta}</span>
                <span className="font-mono-tabular font-bold">{todayMultLabel}</span>
              </button>
            </div>

            {/* Subtle pointer caret anchoring popup to BottomDock */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-amber-300/90 dark:border-amber-700/70 bg-white dark:bg-[#161B22]"
            />
          </div>
        )}

        {/* Contextual concise 1-line helper above dock (hidden on mobile unless critical state or active multiplier) */}
        {!collapsed && !showDailyStreakPopup && (
          <p
            className={`${showMobileTip ? 'block' : 'hidden @[560px]:block'} mb-1.5 max-w-full truncate text-center text-[11px] @[560px]:text-xs font-medium tracking-tight ${
              bombArmed
                ? 'text-orange-600 dark:text-orange-400 font-semibold'
                : mode === 'zen'
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {hasActiveBoost && !bombArmed && (
              <>
                <span className="font-mono-tabular font-semibold text-amber-700 dark:text-amber-400">
                  {activeMultLabel} {t.roarBeansUnit}
                </span>
                <span aria-hidden="true" className="mx-1.5 text-slate-400 dark:text-slate-500">·</span>
              </>
            )}
            {bombArmed ? t.bombArmedTip : mode === 'zen' ? t.zenActiveTip : t.dragOrTapTip}
          </p>
        )}

        {/* Collapse / Expand toggle handle (Zen View) */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="pointer-events-auto mb-1 flex items-center gap-1 rounded-t-lg border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#161B22]/95 px-3 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shadow-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          {collapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>{t.showControls}</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>{t.hideControls}</span>
            </>
          )}
        </button>

        {/* Unified Responsive Control Dock (no backdrop-blur over WebGL) */}
        <div
          className={`pointer-events-auto w-full transition-all duration-200 ease-out ${
            collapsed
              ? 'translate-y-24 opacity-0 pointer-events-none h-0 overflow-hidden'
              : 'translate-y-0 opacity-100'
          }`}
        >
          <div className="flex flex-col gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#161B22]/95 p-2 shadow-sm @[820px]:flex-row @[820px]:items-center @[820px]:justify-between @[820px]:gap-2.5 @[560px]:px-3.5 @[560px]:py-2.5">
            {/* Row 1 on compact / Left on wide: Single-line Horizontal Segmented Mode Switcher */}
            <div className="flex w-full @[820px]:w-auto items-center gap-1 overflow-x-auto no-scrollbar touch-pan-x rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
              <button
                type="button"
                onClick={() => onSelectMode('endless')}
                className={`flex flex-1 @[820px]:flex-none items-center justify-center gap-1 @[560px]:gap-1.5 rounded-md px-2 @[560px]:px-2.5 py-1.5 text-[11px] @[560px]:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'endless'
                    ? 'bg-white dark:bg-[#1E2530] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.modeEndless}</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('zen')}
                className={`flex flex-1 @[820px]:flex-none items-center justify-center gap-1 @[560px]:gap-1.5 rounded-md px-2 @[560px]:px-2.5 py-1.5 text-[11px] @[560px]:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'zen'
                    ? 'bg-white dark:bg-[#1E2530] text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-300'
                }`}
              >
                <Leaf className="h-3.5 w-3.5 shrink-0" />
                <span>{t.modeZen}</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('timed')}
                className={`flex flex-1 @[820px]:flex-none items-center justify-center gap-1 @[560px]:gap-1.5 rounded-md px-2 @[560px]:px-2.5 py-1.5 text-[11px] @[560px]:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'timed'
                    ? 'bg-white dark:bg-[#1E2530] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Timer className="h-3.5 w-3.5 shrink-0" />
                <span>{t.modeTimed}</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('daily')}
                className={`flex flex-1 @[820px]:flex-none items-center justify-center gap-1 @[560px]:gap-1.5 rounded-md px-2 @[560px]:px-2.5 py-1.5 text-[11px] @[560px]:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'daily'
                    ? 'bg-white dark:bg-[#1E2530] text-amber-600 dark:text-amber-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                <span>{t.modeDaily}</span>
                {dailyCompletedToday && (
                  <Check className="h-3 w-3 text-emerald-500 stroke-[3] shrink-0" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onSelectMode('pvp')}
                className={`flex flex-1 @[820px]:flex-none items-center justify-center gap-1 @[560px]:gap-1.5 rounded-md px-2 @[560px]:px-2.5 py-1.5 text-[11px] @[560px]:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'pvp'
                    ? 'bg-white dark:bg-[#1E2530] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Swords className="h-3.5 w-3.5 shrink-0" />
                <span>{t.modePvP}</span>
              </button>
            </div>

            {/* Row 2 on compact / Right on wide: Evenly Distributed 5-Action Power-Up Bar */}
            <div className="grid grid-cols-5 @[820px]:flex w-full @[820px]:w-auto items-center gap-1.5">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo || mode === 'pvp'}
                title={`${t.undo} (Z)`}
                className="flex min-h-[40px] items-center justify-center gap-1 @[560px]:gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2 @[560px]:px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-sky-400 hover:text-sky-600 dark:hover:text-sky-300 disabled:opacity-40 disabled:cursor-not-allowed active:scale-95 transition-all whitespace-nowrap cursor-pointer"
              >
                <Undo2 className="h-4 w-4 text-sky-500 shrink-0" />
                <span className="hidden @[920px]:inline">{t.undo}</span>
              </button>

              <button
                type="button"
                onClick={onUseHint}
                title={t.hint}
                className="flex min-h-[40px] items-center justify-center gap-1 @[560px]:gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2 @[560px]:px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-300 active:scale-95 transition-all whitespace-nowrap cursor-pointer"
              >
                <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
                <span className="hidden @[560px]:inline">{t.hint}</span>
                <span className="font-mono-tabular text-slate-500 dark:text-slate-400">{hints}</span>
              </button>

              <button
                type="button"
                onClick={onUseWand}
                title={t.wand}
                className="flex min-h-[40px] items-center justify-center gap-1 @[560px]:gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2 @[560px]:px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-fuchsia-400 hover:text-fuchsia-600 dark:hover:text-fuchsia-300 active:scale-95 transition-all whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="h-4 w-4 text-fuchsia-500 shrink-0" />
                <span className="hidden @[560px]:inline">{t.wand}</span>
                <span className="font-mono-tabular text-slate-500 dark:text-slate-400">{wands}</span>
              </button>

              <button
                type="button"
                onClick={onToggleBomb}
                title={t.bomb}
                className={`flex min-h-[40px] items-center justify-center gap-1 @[560px]:gap-1.5 rounded-lg border px-2 @[560px]:px-2.5 py-1.5 text-xs font-semibold active:scale-95 transition-all whitespace-nowrap cursor-pointer ${
                  bombArmed
                    ? 'border-orange-500 bg-orange-500 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:border-orange-400 hover:text-orange-700 dark:hover:text-orange-300'
                }`}
              >
                <Flame className={`h-4 w-4 shrink-0 ${bombArmed ? 'text-white' : 'text-orange-500'}`} />
                <span className="hidden @[880px]:inline">{t.bomb}</span>
                <span className={`font-mono-tabular ${bombArmed ? 'text-orange-100' : 'text-slate-500 dark:text-slate-400'}`}>
                  {bombs}
                </span>
              </button>

              <button
                type="button"
                onClick={onUseScan}
                title={t.scan}
                className="flex min-h-[40px] items-center justify-center gap-1 @[560px]:gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-2 @[560px]:px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 active:scale-95 transition-all whitespace-nowrap cursor-pointer"
              >
                <ScanEye className="h-4 w-4 text-emerald-500 shrink-0" />
                <span className="hidden @[880px]:inline">{t.scan}</span>
                <span className="font-mono-tabular text-slate-500 dark:text-slate-400">{scans}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
