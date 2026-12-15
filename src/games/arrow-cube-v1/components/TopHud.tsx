import React, { useState } from 'react';
import {
  Coins,
  Heart,
  Trophy,
  ShoppingBag,
  Settings,
  Target,
  Swords,
  Timer,
  Cloud,
  CloudOff,
  Music,
  Headphones,
  LayoutGrid,
  ChevronDown,
  Flame,
  Leaf,
  PenTool,
  Menu,
  X,
  Megaphone,
  ShieldCheck,
  LogIn,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import { CmsGameConfig, GameMode, MusicStyle, PvPMatch } from '../types/game';

interface TopHudProps {
  t: Translations;
  level: number;
  shapeName: string;
  difficulty: string;
  mode: GameMode;
  blocksRemaining: number;
  totalBlocks: number;
  score: number;
  combo: number;
  winStreak: number;
  hearts: number;
  maxHearts: number;
  regenCountdownText: string | null;
  coins: number;
  timeRemainingSec: number | null;
  isOnline: boolean;
  isSignedIn: boolean;
  isAdmin?: boolean;
  unclaimedMissionsCount: number;
  unclaimedNewsCount?: number;
  cmsConfig?: CmsGameConfig;
  activePvPMatch: PvPMatch | null;
  ghostProgress: number | null;
  currentUid: string;
  musicStyle: MusicStyle;
  onCycleMusicStyle: () => void;
  onOpenLevels: () => void;
  onOpenEditor: () => void;
  onOpenShop: () => void;
  onOpenLeaderboard: () => void;
  onOpenMissions: () => void;
  onOpenPvP: () => void;
  onOpenNews?: () => void;
  onOpenAdmin?: () => void;
  onSignIn?: () => void;
  onOpenSettings: () => void;
  onSendCheer?: (emoji: string) => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  t,
  level,
  shapeName,
  difficulty,
  mode,
  blocksRemaining,
  totalBlocks,
  score,
  combo,
  winStreak,
  hearts,
  maxHearts,
  regenCountdownText,
  coins,
  timeRemainingSec,
  isOnline,
  isSignedIn,
  isAdmin = false,
  unclaimedMissionsCount,
  unclaimedNewsCount = 0,
  cmsConfig,
  activePvPMatch,
  ghostProgress,
  currentUid,
  musicStyle,
  onCycleMusicStyle,
  onOpenLevels,
  onOpenEditor,
  onOpenShop,
  onOpenLeaderboard,
  onOpenMissions,
  onOpenPvP,
  onOpenNews,
  onOpenAdmin,
  onSignIn,
  onOpenSettings,
  onSendCheer,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dismissedBannerText, setDismissedBannerText] = useState<string | null>(null);

  const totalMobileBadge = unclaimedMissionsCount + unclaimedNewsCount;
  const showLiveBanner = Boolean(
    cmsConfig?.bannerEnabled &&
      cmsConfig.bannerText.trim() &&
      dismissedBannerText !== cmsConfig.bannerText
  );

  const bannerToneClass =
    cmsConfig?.bannerTone === 'warning'
      ? 'border-rose-300/90 dark:border-rose-800/80 bg-rose-50/95 dark:bg-rose-950/95 text-rose-800 dark:text-rose-200'
      : cmsConfig?.bannerTone === 'promo'
      ? 'border-amber-300/90 dark:border-amber-800/80 bg-amber-50/95 dark:bg-amber-950/95 text-amber-900 dark:text-amber-200'
      : cmsConfig?.bannerTone === 'event'
      ? 'border-fuchsia-300/90 dark:border-fuchsia-800/80 bg-fuchsia-50/95 dark:bg-fuchsia-950/95 text-fuchsia-900 dark:text-fuchsia-200'
      : 'border-sky-300/90 dark:border-sky-800/80 bg-sky-50/95 dark:bg-sky-950/95 text-sky-900 dark:text-sky-200';

  const clearedCount = Math.max(0, totalBlocks - blocksRemaining);
  const progressPct = totalBlocks > 0 ? Math.round((clearedCount / totalBlocks) * 100) : 0;

  // PvP opponent progress calculation
  let rivalName = t.pvpOpponent;
  let rivalPct = 0;
  const showPvPBar = mode === 'pvp' && (activePvPMatch || ghostProgress !== null);
  if (activePvPMatch) {
    const isHost = activePvPMatch.hostId === currentUid;
    rivalName = isHost ? activePvPMatch.guestName || t.pvpOpponent : activePvPMatch.hostName;
    const rivalCleared = isHost ? activePvPMatch.guestProgress : activePvPMatch.hostProgress;
    rivalPct = activePvPMatch.totalBlocks > 0 ? Math.round((rivalCleared / activePvPMatch.totalBlocks) * 100) : 0;
  } else if (ghostProgress !== null) {
    rivalName = 'Ghost Rival';
    rivalPct = totalBlocks > 0 ? Math.round((ghostProgress / totalBlocks) * 100) : 0;
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const musicLabel =
    musicStyle === 'upbeat' ? t.musicUpbeat : musicStyle === 'chill' ? t.musicChill : t.musicOff;

  const difficultyLabel =
    difficulty === 'Easy'
      ? t.difficultyEasy
      : difficulty === 'Normal'
      ? t.difficultyNormal
      : difficulty === 'Hard'
      ? t.difficultyHard
      : difficulty === 'Master'
      ? t.difficultyMaster
      : difficulty === 'Legend'
      ? t.difficultyLegend
      : difficulty;

  const difficultyColorClass =
    difficulty === 'Easy'
      ? 'text-emerald-600 dark:text-emerald-400'
      : difficulty === 'Normal'
      ? 'text-sky-600 dark:text-sky-400'
      : difficulty === 'Hard'
      ? 'text-violet-600 dark:text-violet-400'
      : difficulty === 'Master'
      ? 'text-fuchsia-600 dark:text-fuchsia-400'
      : 'text-amber-600 dark:text-amber-400';

  const runMobileAction = (fn: () => void) => {
    setMobileMenuOpen(false);
    fn();
  };

  return (
    <header className="@container pointer-events-none absolute top-0 left-0 right-0 z-20 px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] @[640px]:px-4 @[960px]:px-6 @[640px]:pt-3.5">
      {/* Click-outside backdrop when Compact Quick Menu is open */}
      {mobileMenuOpen && (
        <div
          className="pointer-events-auto absolute inset-0 z-10 bg-slate-950/35 @[1040px]:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* ==================== COMPACT HEADER (< 1040px container width) ==================== */}
      <div className="pointer-events-auto relative z-20 mx-auto flex @[1040px]:hidden max-w-6xl items-center justify-between gap-2 overflow-hidden rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#161B22]/95 px-2.5 @[640px]:px-3.5 py-1.5 shadow-sm">
        {/* Razor-thin glowing completion progress bar along bottom edge */}
        <div
          className="pointer-events-none absolute bottom-0 left-0 h-[2px] bg-gradient-to-r from-fuchsia-500 via-violet-500 to-cyan-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />

        {/* Left: Compact Clickable Stage & Difficulty Selector */}
        <button
          type="button"
          onClick={onOpenLevels}
          title={t.levelsTitle}
          className="flex min-h-[38px] min-w-0 items-center gap-1.5 overflow-hidden rounded-lg px-1.5 py-1 text-left hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer"
        >
          <div className="flex flex-col leading-tight min-w-0">
            <span className="font-display text-xs font-extrabold text-slate-900 dark:text-slate-100 font-mono-tabular whitespace-nowrap">
              {level === 0 ? t.customCubeLabel : `Lv.${level}`}
            </span>
            <span className={`text-[10px] font-bold truncate max-w-[90px] @[560px]:max-w-[160px] ${difficultyColorClass}`}>
              {difficultyLabel}
              <span className="hidden @[560px]:inline text-slate-400 font-normal"> · {shapeName}</span>
            </span>
          </div>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        </button>

        {/* Center: Clean Uncrowded Core Telemetry */}
        <div className="flex items-center gap-2 @[560px]:gap-3 text-xs font-semibold shrink-0">
          {/* Remaining Arrows Counter */}
          <div
            title={`${t.arrowsCountLabel}: ${blocksRemaining} / ${totalBlocks}`}
            className="flex items-center gap-0.5 rounded-lg border border-fuchsia-200/90 dark:border-fuchsia-800/70 bg-fuchsia-50 dark:bg-fuchsia-950/50 px-1.5 py-1 font-mono-tabular text-[11px] font-bold text-fuchsia-700 dark:text-fuchsia-300 whitespace-nowrap"
          >
            <span aria-hidden="true">↗</span>
            <span>{blocksRemaining}</span>
            <span className="text-[10px] font-semibold opacity-75">/{totalBlocks}</span>
          </div>

          {/* Hearts or Zen ∞ */}
          {mode === 'zen' ? (
            <div
              title={t.zenActiveTip}
              className="flex items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap"
            >
              <Leaf className="h-3.5 w-3.5 text-emerald-500" />
              <span>∞</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenShop}
              title={regenCountdownText ? `${t.regenIn} ${regenCountdownText}` : t.fullHearts}
              className="flex min-h-[36px] items-center gap-1 text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Heart className="h-3.5 w-3.5 text-rose-500 fill-rose-500 shrink-0" />
              <span className="font-mono-tabular text-xs font-bold">
                {hearts}/{maxHearts}
              </span>
            </button>
          )}

          {/* Timed Countdown OR Coins */}
          {mode === 'timed' && timeRemainingSec !== null ? (
            <div
              className={`flex items-center gap-1 font-mono-tabular text-xs font-bold whitespace-nowrap ${
                timeRemainingSec <= 10
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-blue-600 dark:text-blue-400'
              }`}
            >
              <Timer className="h-3.5 w-3.5 shrink-0" />
              <span>{formatTimer(timeRemainingSec)}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenShop}
              className="flex min-h-[36px] items-center gap-1 text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
            >
              <Coins className="h-3.5 w-3.5 text-amber-500 shrink-0" />
              <span className="font-mono-tabular text-xs font-bold">{coins.toLocaleString()}</span>
            </button>
          )}
        </div>

        {/* Right: Mobile Admin CMS quick button (for admins) + Mobile Quick Menu Trigger */}
        <div className="flex items-center gap-1 shrink-0">
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              aria-label="Admin CMS"
              title="Mở Admin CMS"
              className="flex h-10 items-center gap-1 rounded-lg bg-indigo-600 px-2 text-[11px] font-bold text-white shadow-sm active:scale-[0.97] transition-all cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>CMS</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
            className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              mobileMenuOpen
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {mobileMenuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            {!mobileMenuOpen && totalMobileBadge > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 font-mono-tabular text-[10px] font-bold text-white shadow-sm">
                {totalMobileBadge}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ==================== COMPACT QUICK MENU SHEET (< 1040px container width) ==================== */}
      {mobileMenuOpen && (
        <div className="pointer-events-auto relative z-20 mx-auto mt-2 max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] p-3.5 shadow-xl @[1040px]:hidden">
          {/* Stage Summary Strip */}
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-2 text-xs">
            <div className="min-w-0">
              <div className="font-display font-bold text-slate-900 dark:text-slate-100 truncate">
                {t.appName} · {shapeName}
              </div>
              <div className="mt-0.5 flex items-center gap-2 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                <span>{score.toLocaleString()} pts</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                  <Coins className="h-3 w-3" />
                  {coins.toLocaleString()}
                </span>
                {winStreak >= 2 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 text-orange-500 font-bold">
                      <Flame className="h-3 w-3 fill-orange-500" />
                      {winStreak}
                    </span>
                  </>
                )}
              </div>
            </div>
            {regenCountdownText && mode !== 'zen' && (
              <span className="shrink-0 font-mono-tabular text-[11px] text-rose-500 font-semibold">
                +1♥ {regenCountdownText}
              </span>
            )}
          </div>

          {/* 2-Column Touch-Friendly Navigation Grid (>= 44px hitboxes) */}
          <div className="grid grid-cols-2 gap-2">
            {!isSignedIn && onSignIn && (
              <button
                type="button"
                onClick={() => runMobileAction(onSignIn)}
                className="col-span-2 flex min-h-[46px] items-center justify-between gap-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] px-3.5 py-2 text-left text-xs font-bold text-white shadow-sm active:scale-[0.98] transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <LogIn className="h-4 w-4 shrink-0 text-[#C6A667]" />
                  <span className="truncate">{t.signInGoogle} (ROAR Member)</span>
                </span>
                <span className="shrink-0 rounded-md bg-[#C6A667]/25 text-[#F8F5EF] px-1.5 py-0.5 text-[10px] font-extrabold">
                  ROAR
                </span>
              </button>
            )}

            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={() => runMobileAction(onOpenAdmin)}
                className="col-span-2 flex min-h-[46px] items-center justify-between gap-2.5 rounded-xl border border-indigo-400/70 dark:border-indigo-700 bg-indigo-600 px-3.5 py-2 text-left text-xs font-bold text-white shadow-sm active:scale-[0.98] transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span className="truncate">Admin CMS &amp; Quản lý người dùng</span>
                </span>
                <span className="shrink-0 rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-extrabold">
                  CMS
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => runMobileAction(onOpenLevels)}
              className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 active:scale-[0.98] transition-all cursor-pointer"
            >
              <LayoutGrid className="h-4 w-4 text-blue-500 shrink-0" />
              <span className="truncate">{t.selectLevel}</span>
            </button>

            <button
              type="button"
              onClick={() => runMobileAction(onOpenEditor)}
              className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-cyan-200/80 dark:border-cyan-900/70 bg-cyan-50/60 dark:bg-cyan-950/30 px-3 py-2 text-left text-xs font-semibold text-cyan-800 dark:text-cyan-200 active:scale-[0.98] transition-all cursor-pointer"
            >
              <PenTool className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="truncate">{t.cubeEditor}</span>
            </button>

            <button
              type="button"
              onClick={onCycleMusicStyle}
              className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer ${
                musicStyle === 'upbeat'
                  ? 'border-fuchsia-200 dark:border-fuchsia-800/70 bg-fuchsia-50 dark:bg-fuchsia-950/40 text-fuchsia-700 dark:text-fuchsia-300'
                  : musicStyle === 'chill'
                  ? 'border-cyan-200 dark:border-cyan-800/70 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400'
              }`}
            >
              {musicStyle === 'chill' ? (
                <Headphones className="h-4 w-4 shrink-0" />
              ) : (
                <Music className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">{musicLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => runMobileAction(onOpenMissions)}
              className="relative flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Target className="h-4 w-4 text-emerald-500 shrink-0" />
              <span className="truncate">{t.missions}</span>
              {unclaimedMissionsCount > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 font-mono-tabular text-[10px] font-bold text-white">
                  {unclaimedMissionsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => runMobileAction(onOpenPvP)}
              className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer ${
                mode === 'pvp'
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-slate-800 dark:text-slate-100'
              }`}
            >
              <Swords className={`h-4 w-4 shrink-0 ${mode === 'pvp' ? 'text-white' : 'text-rose-500'}`} />
              <span className="truncate">{t.pvpArena}</span>
            </button>

            <button
              type="button"
              onClick={() => runMobileAction(onOpenLeaderboard)}
              className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Trophy className="h-4 w-4 text-amber-500 shrink-0" />
              <span className="truncate">{t.leaderboard}</span>
            </button>

            <button
              type="button"
              onClick={() => runMobileAction(onOpenShop)}
              className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 active:scale-[0.98] transition-all cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4 text-fuchsia-500 shrink-0" />
              <span className="truncate">{t.shop}</span>
            </button>

            {onOpenNews && (
              <button
                type="button"
                onClick={() => runMobileAction(onOpenNews)}
                className="relative flex min-h-[46px] items-center gap-2.5 rounded-xl border border-amber-200/80 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 px-3 py-2 text-left text-xs font-semibold text-amber-800 dark:text-amber-200 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Megaphone className="h-4 w-4 text-amber-500 shrink-0" />
                <span className="truncate">Tin &amp; Quà</span>
                {unclaimedNewsCount > 0 && (
                  <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 font-mono-tabular text-[10px] font-bold text-slate-950">
                    {unclaimedNewsCount}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => runMobileAction(onOpenSettings)}
              className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-100 active:scale-[0.98] transition-all cursor-pointer ${
                onOpenNews ? '' : ''
              }`}
            >
              {isOnline && isSignedIn ? (
                <Cloud className="h-4 w-4 text-emerald-500 shrink-0" />
              ) : !isOnline ? (
                <CloudOff className="h-4 w-4 text-amber-500 shrink-0" />
              ) : (
                <Settings className="h-4 w-4 text-slate-500 dark:text-slate-400 shrink-0" />
              )}
              <span className="truncate">{t.settings}</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== DESKTOP SINGLE-ROW HEADER (>= 1040px container width) ==================== */}
      <div className="pointer-events-auto relative mx-auto hidden @[1040px]:flex max-w-6xl items-center justify-between gap-3 overflow-hidden rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#161B22]/95 px-3.5 py-2 shadow-sm">
        {/* Razor-thin glowing completion progress bar along bottom edge */}
        <div
          className="pointer-events-none absolute bottom-0 left-0 h-[2px] bg-gradient-to-r from-fuchsia-500 via-violet-500 to-cyan-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />

        {/* Zone 1: Brand & Clickable Level Selector Trigger (strictly bounded, never overflows Zone 2) */}
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
          <span className="hidden @[1160px]:inline font-display text-sm font-extrabold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            {t.appName}
          </span>
          <span className="hidden @[1160px]:inline text-slate-300 dark:text-slate-700 shrink-0" aria-hidden="true">/</span>
          <button
            onClick={onOpenLevels}
            title={t.levelsTitle}
            className="flex min-w-0 max-w-full items-center gap-1.5 overflow-hidden rounded-lg px-2 py-1 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="font-semibold text-slate-900 dark:text-slate-200 font-mono-tabular shrink-0">
              {level === 0 ? t.customCubeLabel : `${t.level} ${level}`}
            </span>
            <span className="shrink-0" aria-hidden="true">·</span>
            <span className={`font-semibold shrink-0 ${difficultyColorClass}`}>{difficultyLabel}</span>
            <span className="shrink-0" aria-hidden="true">·</span>
            <span className="min-w-0 truncate">{shapeName}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>
        </div>

        {/* Zone 2: Core Gameplay Telemetry */}
        <div className="flex shrink-0 items-center gap-3 @[1180px]:gap-4 text-sm font-medium">
          <div
            title={`${t.arrowsCountLabel}: ${blocksRemaining} / ${totalBlocks}`}
            className="flex items-center gap-1 rounded-lg border border-fuchsia-200/90 dark:border-fuchsia-800/70 bg-fuchsia-50 dark:bg-fuchsia-950/50 px-2 py-0.5 font-mono-tabular text-xs font-bold text-fuchsia-700 dark:text-fuchsia-300 whitespace-nowrap shrink-0"
          >
            <span aria-hidden="true">↗</span>
            <span>{blocksRemaining}</span>
            <span className="text-[11px] font-semibold text-fuchsia-500/80 dark:text-fuchsia-400/75">
              /{totalBlocks}
            </span>
          </div>

          {mode === 'zen' ? (
            <div
              title={t.zenActiveTip}
              className="flex items-center gap-1 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <Leaf className="h-3.5 w-3.5 text-emerald-500" />
              <span>{t.zenBadge}</span>
            </div>
          ) : (
            <button
              onClick={onOpenShop}
              title={regenCountdownText ? `${t.regenIn} ${regenCountdownText}` : t.fullHearts}
              className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 hover:text-rose-600 dark:hover:text-rose-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Heart className="h-4 w-4 text-rose-500 fill-rose-500" />
              <span className="font-mono-tabular font-semibold">
                {hearts}/{maxHearts}
              </span>
              {regenCountdownText && (
                <span className="hidden @[1240px]:inline font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                  ({regenCountdownText})
                </span>
              )}
            </button>
          )}

          <button
            onClick={onOpenShop}
            className="flex items-center gap-1.5 text-slate-800 dark:text-slate-200 hover:text-amber-600 dark:hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Coins className="h-4 w-4 text-amber-500" />
            <span className="font-mono-tabular font-semibold">{coins.toLocaleString()}</span>
          </button>

          {mode === 'timed' && timeRemainingSec !== null && (
            <div
              className={`flex items-center gap-1.5 font-mono-tabular font-bold whitespace-nowrap shrink-0 ${
                timeRemainingSec <= 10
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-blue-600 dark:text-blue-400'
              }`}
            >
              <Timer className="h-4 w-4" />
              <span>{formatTimer(timeRemainingSec)}</span>
            </div>
          )}

          {winStreak >= 2 && (
            <div
              title={t.winStreakLabel}
              className="flex items-center gap-1 font-mono-tabular text-xs font-bold text-orange-600 dark:text-orange-400 whitespace-nowrap shrink-0"
            >
              <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
              <span>{winStreak}</span>
            </div>
          )}

          <div className="hidden @[1240px]:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            <span className="font-mono-tabular text-slate-800 dark:text-slate-200 font-semibold">
              {score.toLocaleString()} pts
            </span>
            {combo >= 6 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular font-extrabold text-amber-500 dark:text-amber-400">
                  {t.feverModeLabel}
                </span>
              </>
            ) : combo >= 2 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular font-bold text-blue-600 dark:text-blue-400">
                  {combo}x {t.combo}
                </span>
              </>
            ) : null}
          </div>
        </div>

        {/* Zone 3: Navigation Actions */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onOpenLevels}
            aria-label={t.selectLevel}
            title={t.levelsTitle}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>

          <button
            onClick={onOpenEditor}
            aria-label={t.cubeEditor}
            title={t.cubeEditor}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-cyan-600 dark:text-cyan-400 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 transition-colors cursor-pointer"
          >
            <PenTool className="h-4 w-4" />
          </button>

          <button
            onClick={onCycleMusicStyle}
            aria-label={musicLabel}
            title={musicLabel}
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              musicStyle === 'upbeat'
                ? 'text-fuchsia-600 dark:text-fuchsia-400 bg-fuchsia-50 dark:bg-fuchsia-950/40 hover:bg-fuchsia-100 dark:hover:bg-fuchsia-900/50'
                : musicStyle === 'chill'
                ? 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/40 hover:bg-cyan-100 dark:hover:bg-cyan-900/50'
                : 'text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {musicStyle === 'chill' ? <Headphones className="h-4 w-4" /> : <Music className="h-4 w-4" />}
          </button>

          <button
            onClick={onOpenMissions}
            aria-label={t.missions}
            title={t.missions}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Target className="h-4 w-4" />
            {unclaimedMissionsCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 font-mono-tabular text-[10px] font-bold text-white">
                {unclaimedMissionsCount}
              </span>
            )}
          </button>

          <button
            onClick={onOpenPvP}
            aria-label={t.pvpArena}
            title={t.pvpArena}
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors cursor-pointer ${
              mode === 'pvp'
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Swords className="h-4 w-4" />
          </button>

          <button
            onClick={onOpenLeaderboard}
            aria-label={t.leaderboard}
            title={t.leaderboard}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Trophy className="h-4 w-4" />
          </button>

          <button
            onClick={onOpenShop}
            aria-label={t.shop}
            title={t.shop}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
          </button>

          {onOpenNews && (
            <button
              onClick={onOpenNews}
              aria-label="Tin tức & Quà tặng"
              title="Tin tức, Quà tặng & Khối 3D Nổi Bật"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
            >
              <Megaphone className="h-4 w-4" />
              {unclaimedNewsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 font-mono-tabular text-[10px] font-bold text-slate-950">
                  {unclaimedNewsCount}
                </span>
              )}
            </button>
          )}

          {!isSignedIn && onSignIn && (
            <button
              onClick={onSignIn}
              aria-label={t.signInGoogle}
              title={t.signInToCompete}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#00552B] px-2.5 text-xs font-bold text-white hover:bg-[#006B37] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0 text-[#C6A667]" />
              <span className="hidden @[1200px]:inline">{t.signInGoogle}</span>
            </button>
          )}

          {isAdmin && onOpenAdmin && (
            <button
              onClick={onOpenAdmin}
              aria-label="Admin CMS"
              title="Admin CMS & Quản lý người dùng"
              className="flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 text-xs font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="hidden @[1200px]:inline">CMS</span>
            </button>
          )}

          <button
            onClick={onOpenSettings}
            aria-label={t.settings}
            title={t.settings}
            className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isOnline && isSignedIn ? (
              <Cloud className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            ) : !isOnline ? (
              <CloudOff className="h-4 w-4 text-amber-500" />
            ) : (
              <Settings className="h-4 w-4" />
            )}
            <span className="hidden @[1200px]:inline whitespace-nowrap">{t.settings}</span>
          </button>
        </div>
      </div>

      {/* Live Global CMS Announcement Banner */}
      {showLiveBanner && cmsConfig && (
        <div
          className={`pointer-events-auto relative z-10 mx-auto mt-1.5 flex max-w-6xl items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11px] sm:text-xs font-semibold shadow-sm ${bannerToneClass}`}
        >
          <button
            type="button"
            onClick={() => onOpenNews?.()}
            className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
          >
            <Megaphone className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{cmsConfig.bannerText}</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissedBannerText(cmsConfig.bannerText)}
            aria-label="Đóng thông báo"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Live PvP Duel Progress Bar */}
      {showPvPBar && (
        <div className="pointer-events-auto relative z-10 mx-auto mt-1.5 max-w-6xl rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#161B22]/95 px-3 py-2 sm:px-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 sm:gap-4 text-[11px] sm:text-xs font-medium">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
              <span className="font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                {t.pvpYou}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <span className="font-mono-tabular text-slate-700 dark:text-slate-300 w-8 sm:w-9 text-right">
                {progressPct}%
              </span>
            </div>

            <span className="text-slate-400 font-display font-bold text-[10px] sm:text-[11px] shrink-0">VS</span>

            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
              <span className="font-mono-tabular text-slate-700 dark:text-slate-300 w-8 sm:w-9">
                {rivalPct}%
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full bg-rose-500 transition-all duration-200"
                  style={{ width: `${rivalPct}%` }}
                />
              </div>
              <span className="font-semibold text-rose-600 dark:text-rose-400 truncate max-w-16 sm:max-w-24 text-right">
                {rivalName}
              </span>
            </div>

            {onSendCheer && (
              <div className="hidden sm:flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-3">
                {['🔥', '⚡', '👏', '😎'].map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onSendCheer(emoji)}
                    className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-110 transition-transform text-sm cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
