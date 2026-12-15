import React, { useMemo, useState } from 'react';
import { X, Lock, CheckCircle2, Play, Coins, Sparkles, Plus, Star, Compass } from 'lucide-react';
import { Translations } from '../i18n/translations';
import { DifficultyTier } from '../types/game';
import { getLevelMeta, LevelPreviewMeta } from '../game/levelGenerator';

interface LevelSelectModalProps {
  t: Translations;
  currentLevel: number;
  highestLevel: number;
  unlockedLevels: number[];
  completedLevels: number[];
  levelStars: Record<string, number>;
  totalStars: number;
  coins: number;
  onSelectLevel: (level: number) => void;
  onUnlockLevel: (level: number, cost: number) => boolean;
  onOpenShop: () => void;
  onClose: () => void;
}

const TIER_FILTERS: ('All' | DifficultyTier)[] = ['All', 'Easy', 'Normal', 'Hard', 'Master', 'Legend'];

type WorldFilter = 'all' | 'w1' | 'w2' | 'w3' | 'w4';

function tierAccent(diff: DifficultyTier): string {
  switch (diff) {
    case 'Easy':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Normal':
      return 'text-sky-600 dark:text-sky-400';
    case 'Hard':
      return 'text-violet-600 dark:text-violet-400';
    case 'Master':
      return 'text-fuchsia-600 dark:text-fuchsia-400';
    case 'Legend':
      return 'text-amber-600 dark:text-amber-400';
  }
}

export const LevelSelectModal: React.FC<LevelSelectModalProps> = ({
  t,
  currentLevel,
  highestLevel,
  unlockedLevels,
  completedLevels,
  levelStars,
  totalStars,
  coins,
  onSelectLevel,
  onUnlockLevel,
  onOpenShop,
  onClose,
}) => {
  const [maxVisible, setMaxVisible] = useState(() => Math.max(45, highestLevel + 15));
  const [worldFilter, setWorldFilter] = useState<WorldFilter>('all');
  const [tierFilter, setTierFilter] = useState<'All' | DifficultyTier>('All');
  const [feedback, setFeedback] = useState<string | null>(null);

  const unlockedSet = useMemo(() => new Set(unlockedLevels), [unlockedLevels]);
  const completedSet = useMemo(() => new Set(completedLevels), [completedLevels]);

  const items: LevelPreviewMeta[] = useMemo(() => {
    let start = 1;
    let end = maxVisible;
    if (worldFilter === 'w1') {
      start = 1;
      end = 10;
    } else if (worldFilter === 'w2') {
      start = 11;
      end = 20;
    } else if (worldFilter === 'w3') {
      start = 21;
      end = 35;
    } else if (worldFilter === 'w4') {
      start = 36;
      end = Math.max(60, maxVisible);
    }

    const arr: LevelPreviewMeta[] = [];
    for (let lv = start; lv <= end; lv++) {
      const meta = getLevelMeta(lv);
      if (tierFilter === 'All' || meta.difficulty === tierFilter) {
        arr.push(meta);
      }
    }
    return arr;
  }, [maxVisible, worldFilter, tierFilter]);

  const isUnlocked = (lv: number) => lv <= highestLevel || unlockedSet.has(lv);
  const isCompleted = (lv: number) => lv < highestLevel || completedSet.has(lv);

  const handleCardAction = (meta: LevelPreviewMeta) => {
    if (isUnlocked(meta.level)) {
      onSelectLevel(meta.level);
      onClose();
      return;
    }

    const ok = onUnlockLevel(meta.level, meta.unlockCost);
    if (ok) {
      setFeedback(t.unlockSuccess);
      window.setTimeout(() => {
        onSelectLevel(meta.level);
        onClose();
      }, 280);
    } else {
      setFeedback(t.notEnoughCoins);
      window.setTimeout(() => setFeedback(null), 2000);
    }
  };

  const worlds: { id: WorldFilter; label: string }[] = [
    { id: 'all', label: t.allTiers },
    { id: 'w1', label: t.world1 },
    { id: 'w2', label: t.world2 },
    { id: 'w3', label: t.world3 },
    { id: 'w4', label: t.world4 },
  ];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-4">
      <div className="flex max-h-[88dvh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {t.levelsTitle}
            </h2>
            <span className="flex items-center gap-1 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/40 px-2.5 py-1 text-xs font-bold text-amber-600 dark:text-amber-400 font-mono-tabular">
              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              <span>{totalStars}</span>
            </span>
            <button
              onClick={onOpenShop}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Coins className="h-3.5 w-3.5" />
              <span className="font-mono-tabular">{coins.toLocaleString()}</span>
            </button>
          </div>
          <button
            onClick={onClose}
            aria-label={t.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* World / Chapter Quick-Jump Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 px-6 py-2">
          <Compass className="h-3.5 w-3.5 shrink-0 text-slate-400 mr-1" />
          {worlds.map((w) => (
            <button
              key={w.id}
              onClick={() => {
                setWorldFilter(w.id);
                if (w.id === 'w4' && maxVisible < 60) setMaxVisible(60);
              }}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                worldFilter === w.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>

        {/* Difficulty Tier Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 dark:border-slate-800 px-6 py-2">
          {TIER_FILTERS.map((tier) => (
            <button
              key={tier}
              onClick={() => setTierFilter(tier)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tierFilter === tier
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tier === 'All' ? t.allTiers : tier}
            </button>
          ))}
        </div>

        {feedback && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-blue-50 dark:bg-blue-950/40 px-6 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300">
            {feedback}
          </div>
        )}

        {/* Level Grid */}
        <div className="custom-scroll flex-1 overflow-y-auto px-6 py-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {items.map((meta) => {
              const unlocked = isUnlocked(meta.level);
              const cleared = isCompleted(meta.level);
              const isCurrent = meta.level === currentLevel;
              const earnedStars = levelStars[String(meta.level)] ?? (cleared ? 1 : 0);

              return (
                <button
                  key={meta.level}
                  onClick={() => handleCardAction(meta)}
                  className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    isCurrent
                      ? 'border-fuchsia-500 bg-fuchsia-50/70 dark:bg-fuchsia-950/30 shadow-sm'
                      : unlocked
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 hover:border-blue-400 dark:hover:border-blue-500'
                      : 'border-slate-200/80 dark:border-slate-800/80 bg-slate-100/40 dark:bg-slate-900/30 hover:border-amber-400 dark:hover:border-amber-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono-tabular text-sm font-extrabold text-slate-900 dark:text-slate-100">
                        {t.level} {meta.level}
                      </span>
                      <p className="mt-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                        {meta.shapeName}
                      </p>
                    </div>
                    {cleared ? (
                      <div className="flex items-center gap-0.5 shrink-0" aria-label={`${earnedStars}/3`}>
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              s <= earnedStars
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-200 dark:text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    ) : unlocked ? (
                      <Sparkles className="h-4 w-4 text-fuchsia-500 shrink-0" />
                    ) : (
                      <Lock className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[11px]">
                    <span className={`font-bold ${tierAccent(meta.difficulty)}`}>
                      {meta.difficulty}
                    </span>
                    <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                      {meta.gridSummary}
                    </span>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between text-xs font-semibold">
                    {unlocked ? (
                      <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>{t.playNow}</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-mono-tabular">
                        <Coins className="h-3.5 w-3.5" />
                        <span>{meta.unlockCost}</span>
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                      {cleared && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                      <span>{cleared ? t.completedBadge : unlocked ? t.unlockedBadge : t.unlockLevel}</span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Load +20 more unlimited levels */}
          {(worldFilter === 'all' || worldFilter === 'w4') && (
            <button
              onClick={() => setMaxVisible((n) => n + 20)}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{t.loadMoreLevels}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
