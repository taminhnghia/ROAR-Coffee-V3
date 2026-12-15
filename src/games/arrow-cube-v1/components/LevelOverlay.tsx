import React, { useEffect, useState } from 'react';
import {
  Award,
  Coins,
  Heart,
  RotateCcw,
  ArrowRight,
  Timer,
  Swords,
  Play,
  Star,
  Box,
  MoveUpRight,
  FastForward,
  OctagonAlert,
  CornerUpRight,
  ArrowLeftRight,
  GitFork,
  Snowflake,
  KeyRound,
  CalendarDays,
  Sparkles,
  CheckCircle2,
  Share2,
  Flame,
  RefreshCw,
  Repeat,
  ChevronsLeftRight,
  Orbit,
  Trophy,
} from 'lucide-react';
import { Translations } from '../i18n/translations';
import { DifficultyTier, PuzzleLevel } from '../types/game';

export type OverlayState =
  | null
  | { type: 'level_briefing'; puzzle: PuzzleLevel; dailyCompletedToday?: boolean; dailyBestTimeSec?: number }
  | {
      type: 'level_complete';
      level: number;
      score: number;
      rewardCoins: number;
      rewardWands?: number;
      stars?: number;
      perfectBonus?: number;
      streakBonus?: number;
      winStreak?: number;
      elapsedSec?: number;
      isTimed?: boolean;
      isDaily?: boolean;
    }
  | { type: 'out_of_hearts' }
  | { type: 'times_up'; level: number }
  | { type: 'pvp_result'; won: boolean; score: number; rewardCoins: number };

interface LevelOverlayProps {
  t: Translations;
  overlay: OverlayState;
  coins: number;
  onStartLevel: () => void;
  onNextLevel: () => void;
  onReplay: () => void;
  onRefillHearts: () => void;
  onOpenShop: () => void;
  onLeavePvP: () => void;
  onShareResult: (level: number, stars: number, score: number, streak: number) => void;
  onChallengeFriend?: (level: number, seed: number) => void;
}

function getDifficultyMeta(tier: DifficultyTier, t: Translations) {
  switch (tier) {
    case 'Easy':
      return {
        label: t.difficultyEasy,
        stars: 1,
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
        barClass: 'from-emerald-500 to-teal-400',
        starClass: 'text-emerald-500 fill-emerald-500',
      };
    case 'Normal':
      return {
        label: t.difficultyNormal,
        stars: 2,
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
        barClass: 'from-sky-500 to-blue-500',
        starClass: 'text-sky-500 fill-sky-500',
      };
    case 'Hard':
      return {
        label: t.difficultyHard,
        stars: 3,
        badgeClass: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70',
        barClass: 'from-violet-500 to-purple-500',
        starClass: 'text-violet-500 fill-violet-500',
      };
    case 'Master':
      return {
        label: t.difficultyMaster,
        stars: 4,
        badgeClass: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200 dark:bg-fuchsia-950/60 dark:text-fuchsia-300 dark:border-fuchsia-800/70',
        barClass: 'from-fuchsia-500 to-rose-500',
        starClass: 'text-fuchsia-500 fill-fuchsia-500',
      };
    case 'Legend':
    default:
      return {
        label: t.difficultyLegend,
        stars: 5,
        badgeClass: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
        barClass: 'from-amber-500 via-orange-500 to-rose-500',
        starClass: 'text-amber-500 fill-amber-500',
      };
  }
}

const VICTORY_CONFETTI = [
  { left: '8%', color: '#fbbf24', cx: '18px', cr: '380deg', cd: '2.1s', cdelay: '0s' },
  { left: '19%', color: '#22d3ee', cx: '-22px', cr: '-420deg', cd: '2.4s', cdelay: '0.2s' },
  { left: '31%', color: '#f472b6', cx: '26px', cr: '460deg', cd: '1.9s', cdelay: '0.45s' },
  { left: '46%', color: '#34d399', cx: '-16px', cr: '340deg', cd: '2.3s', cdelay: '0.1s' },
  { left: '60%', color: '#facc15', cx: '20px', cr: '-390deg', cd: '2.0s', cdelay: '0.35s' },
  { left: '74%', color: '#a78bfa', cx: '-24px', cr: '480deg', cd: '2.5s', cdelay: '0.15s' },
  { left: '86%', color: '#fb7185', cx: '14px', cr: '-410deg', cd: '2.2s', cdelay: '0.5s' },
  { left: '93%', color: '#38bdf8', cx: '-18px', cr: '360deg', cd: '2.1s', cdelay: '0.3s' },
];

export const LevelOverlay: React.FC<LevelOverlayProps> = ({
  t,
  overlay,
  coins,
  onStartLevel,
  onNextLevel,
  onReplay,
  onRefillHearts,
  onOpenShop,
  onLeavePvP,
  onShareResult,
  onChallengeFriend,
}) => {
  const [animScore, setAnimScore] = useState(0);
  const [animCoins, setAnimCoins] = useState(0);

  const isLevelComplete = overlay?.type === 'level_complete';
  const targetScore = isLevelComplete ? overlay.score : 0;
  const targetCoins = isLevelComplete ? overlay.rewardCoins : 0;

  useEffect(() => {
    if (!isLevelComplete) return;
    let rafId = 0;
    const duration = 760;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimScore(Math.round(targetScore * eased));
      setAnimCoins(Math.round(targetCoins * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isLevelComplete, targetScore, targetCoins]);

  if (!overlay) return null;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/45 p-3 sm:p-4">
      <div className="w-full max-w-sm max-h-[92%] overflow-y-auto custom-scroll rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-xl">
        {overlay.type === 'level_briefing' && (() => {
          const { puzzle } = overlay;
          const diff = getDifficultyMeta(puzzle.difficulty, t);
          const redirectCount = puzzle.obstacles.filter((o) => o.type === 'redirect').length;
          const spinnerCount = puzzle.obstacles.filter((o) => o.type === 'spinner').length;
          const reflectCount = puzzle.obstacles.filter((o) => o.type === 'reflect').length;
          const portalPairCount = Math.floor(
            puzzle.obstacles.filter((o) => o.type === 'portal').length / 2
          );
          const stopCount = puzzle.obstacles.filter((o) => o.type === 'stop').length;
          const fullFaceGroupCount = new Set(
            puzzle.edgeRails
              .filter((r) => r.mode !== 'face' && r.spanKind === 'full_face' && r.spanGroup)
              .map((r) => r.spanGroup as string)
          ).size;
          const fullEdgeGroupCount = new Set(
            puzzle.edgeRails
              .filter((r) => r.mode !== 'face' && r.spanKind === 'full_edge' && r.spanGroup)
              .map((r) => r.spanGroup as string)
          ).size;
          const edgeRailCount = puzzle.edgeRails.filter(
            (r) => r.mode !== 'face' && r.spanKind !== 'full_face' && r.spanKind !== 'full_edge'
          ).length;
          const faceRailCount = puzzle.edgeRails.filter((r) => r.mode === 'face').length;
          const dualCount = puzzle.arrows.filter((a) => a.kind === 'dual').length;
          const tripleCount = puzzle.arrows.filter((a) => a.kind === 'triple').length;
          const frozenCount = puzzle.arrows.filter((a) => (a.frozenLayers ?? 0) > 0).length;
          const lockCount = puzzle.arrows.filter((a) => a.keyRole === 'locked').length;
          const hasMechanics =
            redirectCount > 0 ||
            spinnerCount > 0 ||
            reflectCount > 0 ||
            portalPairCount > 0 ||
            stopCount > 0 ||
            fullFaceGroupCount > 0 ||
            fullEdgeGroupCount > 0 ||
            edgeRailCount > 0 ||
            faceRailCount > 0 ||
            dualCount > 0 ||
            tripleCount > 0 ||
            frozenCount > 0 ||
            lockCount > 0;

          const formatSec = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

          return (
            <>
              <div className={`h-1.5 w-full bg-gradient-to-r ${puzzle.isDaily ? 'from-amber-400 via-fuchsia-500 to-cyan-400' : diff.barClass}`} />
              <div className="p-4 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  {puzzle.isDaily ? (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 text-xs font-bold tracking-wide uppercase text-amber-700 dark:text-amber-300">
                      <CalendarDays className="h-3.5 w-3.5" />
                      <span>{puzzle.dailyDateKey}</span>
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-bold tracking-wide uppercase ${diff.badgeClass}`}
                    >
                      {diff.label}
                    </span>
                  )}
                  <div className="flex items-center gap-0.5" aria-label={`${diff.stars}/5`}>
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`h-3.5 w-3.5 ${
                          idx < diff.stars
                            ? diff.starClass
                            : 'text-slate-200 dark:text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <h2 className="mt-3.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                  {puzzle.isDaily
                    ? t.dailyCubeTitle
                    : puzzle.level === 0
                    ? `${t.customCubeLabel} · ${puzzle.shapeName}`
                    : `${t.level} ${puzzle.level} · ${puzzle.shapeName}`}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {puzzle.isDaily ? `${puzzle.shapeName} — ${t.dailyCubeSub}` : t.levelBriefingSub}
                </p>

                {puzzle.isDaily && overlay.dailyCompletedToday && (
                  <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      {t.dailyCompletedBadge}
                    </span>
                    {overlay.dailyBestTimeSec ? (
                      <span className="font-mono-tabular">
                        {t.dailyBestTime}: {formatSec(overlay.dailyBestTimeSec)}
                      </span>
                    ) : null}
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <Box className="h-3.5 w-3.5 text-slate-400" />
                      <span>{t.gridSizeLabel}</span>
                    </div>
                    <div className="mt-1 font-mono-tabular text-base font-bold text-slate-900 dark:text-slate-100">
                      {puzzle.gridSummary}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3.5 py-2.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <MoveUpRight className="h-3.5 w-3.5 text-fuchsia-500" />
                      <span>{t.arrowsCountLabel}</span>
                    </div>
                    <div className="mt-1 font-mono-tabular text-base font-bold text-fuchsia-600 dark:text-fuchsia-400">
                      {puzzle.arrows.length}
                    </div>
                  </div>
                </div>

                {hasMechanics && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {dualCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-cyan-300/80 dark:border-cyan-700/70 bg-gradient-to-r from-cyan-50 via-teal-50 to-amber-50 dark:from-cyan-950/60 dark:via-teal-950/50 dark:to-amber-950/60 px-2 py-1 text-[11px] font-semibold text-cyan-800 dark:text-cyan-200">
                        <ArrowLeftRight className="h-3 w-3 text-amber-500" />
                        <span>{t.mechDualArrow}</span>
                        <span className="font-mono-tabular opacity-80">×{dualCount}</span>
                      </span>
                    )}
                    {tripleCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-orange-200 dark:border-orange-800/70 bg-orange-50 dark:bg-orange-950/50 px-2 py-1 text-[11px] font-semibold text-orange-700 dark:text-orange-300">
                        <GitFork className="h-3 w-3" />
                        <span>{t.mechTripleArrow}</span>
                        <span className="font-mono-tabular opacity-80">×{tripleCount}</span>
                      </span>
                    )}
                    {redirectCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/50 px-2 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                        <FastForward className="h-3 w-3" />
                        <span>{t.mechRedirect}</span>
                        <span className="font-mono-tabular opacity-80">×{redirectCount}</span>
                      </span>
                    )}
                    {spinnerCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-fuchsia-200 dark:border-fuchsia-800/70 bg-fuchsia-50 dark:bg-fuchsia-950/50 px-2 py-1 text-[11px] font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                        <RefreshCw className="h-3 w-3" />
                        <span>{t.mechSpinner}</span>
                        <span className="font-mono-tabular opacity-80">×{spinnerCount}</span>
                      </span>
                    )}
                    {reflectCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-orange-200 dark:border-orange-800/70 bg-orange-50 dark:bg-orange-950/50 px-2 py-1 text-[11px] font-semibold text-orange-700 dark:text-orange-300">
                        <Repeat className="h-3 w-3" />
                        <span>{t.mechReflect}</span>
                        <span className="font-mono-tabular opacity-80">×{reflectCount}</span>
                      </span>
                    )}
                    {portalPairCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                        <Orbit className="h-3 w-3 text-cyan-500" />
                        <span>{t.mechPortal}</span>
                        <span className="font-mono-tabular opacity-80">×{portalPairCount}</span>
                      </span>
                    )}
                    {stopCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/50 px-2 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                        <OctagonAlert className="h-3 w-3" />
                        <span>{t.mechStop}</span>
                        <span className="font-mono-tabular opacity-80">×{stopCount}</span>
                      </span>
                    )}
                    {fullFaceGroupCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-400 dark:border-amber-600/80 bg-amber-100 dark:bg-amber-950/70 px-2 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-200">
                        <CornerUpRight className="h-3 w-3" />
                        <span>Thanh vàng toàn mặt</span>
                        <span className="font-mono-tabular opacity-85">×{fullFaceGroupCount}</span>
                      </span>
                    )}
                    {fullEdgeGroupCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/60 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <CornerUpRight className="h-3 w-3" />
                        <span>Thanh vàng toàn cạnh</span>
                        <span className="font-mono-tabular opacity-80">×{fullEdgeGroupCount}</span>
                      </span>
                    )}
                    {edgeRailCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/50 px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <CornerUpRight className="h-3 w-3" />
                        <span>{t.mechEdgeRail}</span>
                        <span className="font-mono-tabular opacity-80">×{edgeRailCount}</span>
                      </span>
                    )}
                    {faceRailCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-yellow-300 dark:border-yellow-700/70 bg-yellow-50 dark:bg-yellow-950/50 px-2 py-1 text-[11px] font-semibold text-yellow-700 dark:text-yellow-300">
                        <ChevronsLeftRight className="h-3 w-3" />
                        <span>{t.mechFaceRail}</span>
                        <span className="font-mono-tabular opacity-80">×{faceRailCount}</span>
                      </span>
                    )}
                    {frozenCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 dark:border-sky-700/70 bg-sky-50 dark:bg-sky-950/60 px-2 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-200">
                        <Snowflake className="h-3 w-3" />
                        <span>{t.mechFrozen}</span>
                        <span className="font-mono-tabular opacity-80">×{frozenCount}</span>
                      </span>
                    )}
                    {lockCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-yellow-300 dark:border-yellow-700/70 bg-yellow-50 dark:bg-yellow-950/50 px-2 py-1 text-[11px] font-semibold text-yellow-700 dark:text-yellow-300">
                        <KeyRound className="h-3 w-3" />
                        <span>{t.mechKeyLock}</span>
                        <span className="font-mono-tabular opacity-80">×{lockCount}</span>
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-5 flex items-center gap-2">
                  {onChallengeFriend && !puzzle.isDaily && puzzle.level > 0 && (
                    <button
                      onClick={() => onChallengeFriend(puzzle.level, puzzle.seed)}
                      title={t.challengeFriend}
                      className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Share2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                      <span>{t.challengeFriend}</span>
                    </button>
                  )}
                  <button
                    onClick={onStartLevel}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white shadow-sm hover:bg-blue-700 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{t.startLevel}</span>
                  </button>
                </div>
              </div>
            </>
          );
        })()}

        {overlay.type === 'level_complete' && (() => {
          const stars = overlay.stars ?? 3;
          const streak = overlay.winStreak ?? 0;
          return (
            <div className="relative overflow-hidden">
              {/* Commercial Celebratory Hero Stage Banner */}
              <div className="relative overflow-hidden bg-gradient-to-b from-amber-500/20 via-fuchsia-500/12 to-transparent dark:from-amber-500/25 dark:via-fuchsia-600/15 dark:to-transparent px-5 pt-6 pb-4 text-center border-b border-amber-400/25 dark:border-amber-500/20">
                {/* Rotating Golden Sunburst Rays */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-1/2 h-80 w-80 animate-ac-sunburst opacity-35 dark:opacity-30"
                  style={{
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(251,191,36,0.5) 0deg 12deg, transparent 12deg 28deg)',
                  }}
                />

                {/* Lightweight Falling Celebration Confetti Ribbons */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  {VICTORY_CONFETTI.map((c, idx) => (
                    <span
                      key={idx}
                      className="absolute top-0 h-2.5 w-1.5 rounded-xs animate-ac-confetti"
                      style={
                        {
                          left: c.left,
                          backgroundColor: c.color,
                          '--cx': c.cx,
                          '--cr': c.cr,
                          '--cd': c.cd,
                          '--cdelay': c.cdelay,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>

                {/* Gleaming Trophy Medallion */}
                <div className="relative z-10 mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-amber-500 to-orange-600 text-slate-950 shadow-[0_8px_24px_rgba(245,158,11,0.45)] ring-4 ring-amber-300/35 animate-ac-chest-burst">
                  {overlay.isDaily ? (
                    <CalendarDays className="h-7 w-7 stroke-[2.2]" />
                  ) : (
                    <Trophy className="h-7 w-7 stroke-[2.2]" />
                  )}
                </div>

                {/* Staggered Commercial 3-Star Pop-In */}
                <div
                  className="relative z-10 mt-3.5 flex items-end justify-center gap-2.5"
                  aria-label={`${stars}/3`}
                >
                  {[1, 2, 3].map((idx) => {
                    const earned = idx <= stars;
                    const isCenter = idx === 2;
                    return (
                      <div
                        key={idx}
                        className={`relative ${isCenter ? '-translate-y-1.5' : ''}`}
                      >
                        {earned && (
                          <div className="pointer-events-none absolute inset-0 rounded-full bg-amber-400/45 blur-md" />
                        )}
                        <Star
                          style={{ animationDelay: `${idx * 150}ms` }}
                          className={`relative ${isCenter ? 'h-10 w-10' : 'h-8 w-8'} ${
                            earned
                              ? 'fill-amber-400 text-amber-500 drop-shadow-[0_3px_10px_rgba(245,158,11,0.65)] animate-ac-star-bounce'
                              : 'text-slate-300/80 dark:text-slate-700'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                <h2 className="relative z-10 mt-3 font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {overlay.isDaily ? t.dailyCubeTitle : t.levelComplete}
                </h2>

                {stars === 3 && (
                  <div className="relative z-10 mt-1.5 inline-flex items-center gap-1 rounded-md border border-amber-400/70 bg-amber-100/90 dark:bg-amber-950/70 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-amber-800 dark:text-amber-300 shadow-xs">
                    <Sparkles className="h-3 w-3 text-amber-500" />
                    <span>{t.perfectClearBadge}</span>
                  </div>
                )}

                <p className="relative z-10 mt-1.5 text-sm font-bold text-slate-600 dark:text-slate-300 font-mono-tabular">
                  {overlay.isDaily && overlay.elapsedSec !== undefined
                    ? `${Math.floor(overlay.elapsedSec / 60)}:${String(overlay.elapsedSec % 60).padStart(2, '0')} · ${animScore.toLocaleString()} pts`
                    : overlay.level === 0
                    ? `${t.customCubeLabel} · ${animScore.toLocaleString()} pts`
                    : `${t.level} ${overlay.level} · ${animScore.toLocaleString()} pts`}
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <div className="space-y-2 rounded-xl border border-amber-300/50 dark:border-amber-700/40 bg-gradient-to-br from-amber-50/70 via-white to-slate-50 dark:from-amber-950/25 dark:via-slate-900/80 dark:to-slate-900/60 px-4 py-3.5 shadow-inner">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <Award className="h-4 w-4 text-amber-500" />
                      <span>{t.rewardEarned}</span>
                    </span>
                    <div className="flex items-center gap-3 font-mono-tabular text-base font-extrabold">
                      <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400">
                        <Coins className="h-4 w-4" />+{animCoins.toLocaleString()}
                      </span>
                      {overlay.rewardWands ? (
                        <span className="flex items-center gap-1 text-fuchsia-600 dark:text-fuchsia-400">
                          <Sparkles className="h-4 w-4" />+{overlay.rewardWands}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {(streak >= 2 || (overlay.perfectBonus ?? 0) > 0) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 dark:border-slate-800 pt-2 text-[11px] font-semibold">
                      {streak >= 2 && (
                        <span className="flex items-center gap-1 text-orange-600 dark:text-orange-400 font-mono-tabular">
                          <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
                          <span>
                            {t.streakBonusLabel} ×{streak}
                            {overlay.streakBonus ? ` (+${overlay.streakBonus})` : ''}
                          </span>
                        </span>
                      )}
                      {(overlay.perfectBonus ?? 0) > 0 && (
                        <span className="font-mono-tabular text-amber-600 dark:text-amber-400">
                          3★ +{overlay.perfectBonus}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    onClick={onReplay}
                    aria-label={t.replayLevel}
                    title={t.replayLevel}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => onShareResult(overlay.level, stars, overlay.score, streak)}
                    aria-label={t.shareResult}
                    title={t.shareResult}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{t.shareResult}</span>
                  </button>
                  <button
                    onClick={onNextLevel}
                    className="relative overflow-hidden flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 px-4 text-sm font-extrabold text-white shadow-[0_6px_18px_rgba(79,70,229,0.42)] hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 w-14 bg-white/25 blur-xs animate-ac-shimmer"
                    />
                    <span className="relative z-10">{overlay.isDaily ? t.modeEndless : t.nextLevel}</span>
                    <ArrowRight className="relative z-10 h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {overlay.type === 'out_of_hearts' && (
          <div className="p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <Heart className="h-6 w-6 fill-rose-500" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {t.outOfHearts}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {t.outOfHeartsDesc}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                onClick={onRefillHearts}
                disabled={coins < 120}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Heart className="h-4 w-4" />
                <span>{t.refillHearts} (120 {t.coins})</span>
              </button>
              <button
                onClick={onOpenShop}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {t.shop}
              </button>
            </div>
          </div>
        )}

        {overlay.type === 'times_up' && (
          <div className="p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Timer className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {t.timesUp}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {t.timesUpDesc}
            </p>
            <div className="mt-6">
              <button
                onClick={onReplay}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t.tryAgain}</span>
              </button>
            </div>
          </div>
        )}

        {overlay.type === 'pvp_result' && (
          <div className="p-6">
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                overlay.won
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
              }`}
            >
              <Swords className="h-6 w-6" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {overlay.won ? t.pvpVictory : t.pvpDefeat}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 font-mono-tabular">
              {t.score}: {overlay.score.toLocaleString()} pts
            </p>
            {overlay.rewardCoins > 0 && (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-4 py-3">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {t.rewardEarned}
                </span>
                <span className="flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-amber-600 dark:text-amber-400">
                  <Coins className="h-4 w-4" />+{overlay.rewardCoins}
                </span>
              </div>
            )}
            <div className="mt-6">
              <button
                onClick={onLeavePvP}
                className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
              >
                {t.pvpLeaveMatch}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

