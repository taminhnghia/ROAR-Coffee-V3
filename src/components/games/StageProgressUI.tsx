import React from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Sparkles, Star, Trophy } from 'lucide-react';

export interface DifficultyTier {
  labelVi: string;
  labelEn: string;
  textClass: string;
  barClass: string;
}

export function getDifficultyTier(stage: number): DifficultyTier {
  if (stage <= 2) {
    return {
      labelVi: 'Khởi Động',
      labelEn: 'Warm-Up',
      textClass: 'text-emerald-400',
      barClass: 'from-emerald-400 to-teal-300',
    };
  }
  if (stage <= 4) {
    return {
      labelVi: 'Tăng Tốc',
      labelEn: 'Rising',
      textClass: 'text-sky-400',
      barClass: 'from-sky-400 to-cyan-300',
    };
  }
  if (stage <= 7) {
    return {
      labelVi: 'Thử Thách',
      labelEn: 'Hard',
      textClass: 'text-amber-400',
      barClass: 'from-amber-400 to-yellow-300',
    };
  }
  if (stage <= 11) {
    return {
      labelVi: 'Cao Thủ',
      labelEn: 'Expert',
      textClass: 'text-orange-400',
      barClass: 'from-orange-500 to-amber-300',
    };
  }
  return {
    labelVi: 'Huyền Thoại',
    labelEn: 'Master',
    textClass: 'text-rose-400',
    barClass: 'from-rose-500 via-amber-400 to-yellow-300',
  };
}

interface StageProgressBarProps {
  stage: number;
  maxStage: number;
  progressCurrent: number;
  progressTarget: number;
  unitLabel?: string;
  challengeNote?: string;
  combo?: number;
  feverActive?: boolean;
  isVi: boolean;
  onSelectStage?: (nextStage: number) => void;
  disabledSwitch?: boolean;
}

export const StageProgressBar: React.FC<StageProgressBarProps> = ({
  stage,
  maxStage,
  progressCurrent,
  progressTarget,
  unitLabel = '',
  challengeNote,
  combo,
  feverActive = false,
  isVi,
  onSelectStage,
  disabledSwitch = false,
}) => {
  const tier = getDifficultyTier(stage);
  const pct = Math.min(100, Math.max(0, Math.round((progressCurrent / Math.max(1, progressTarget)) * 100)));

  return (
    <div
      className={`mb-3 rounded-xl border px-3.5 py-2.5 text-white transition-colors ${
        feverActive
          ? 'border-amber-300/70 bg-gradient-to-r from-[#241c05]/95 via-[#0f291c]/95 to-[#2b1022]/95 shadow-[0_0_20px_rgba(251,191,36,0.22)]'
          : 'border-white/10 bg-[#0b1f16]/85'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          {onSelectStage && (
            <button
              type="button"
              disabled={disabledSwitch || stage <= 1}
              onClick={() => onSelectStage(Math.max(1, stage - 1))}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30"
              aria-label={isVi ? 'Màn trước' : 'Previous stage'}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="font-bold tracking-tight text-amber-200 whitespace-nowrap tabular-nums">
            {isVi ? `Màn ${stage}` : `Stage ${stage}`}
          </span>
          {onSelectStage && (
            <button
              type="button"
              disabled={disabledSwitch || stage >= maxStage}
              onClick={() => onSelectStage(Math.min(maxStage, stage + 1))}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30"
              aria-label={isVi ? 'Màn kế tiếp' : 'Next stage'}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="text-white/30" aria-hidden="true">·</span>
          <span className={`font-semibold whitespace-nowrap ${tier.textClass}`}>
            {isVi ? tier.labelVi : tier.labelEn}
          </span>
          {typeof combo === 'number' && combo >= 2 && (
            <>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="font-mono font-bold text-amber-300 tabular-nums whitespace-nowrap">
                {combo}× Combo
              </span>
            </>
          )}
          {feverActive && (
            <>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span className="font-black text-yellow-300 animate-pulse whitespace-nowrap">
                ⚡ FEVER x2
              </span>
            </>
          )}
          {challengeNote && (
            <>
              <span className="hidden sm:inline text-white/30" aria-hidden="true">·</span>
              <span className="hidden sm:inline text-[11px] text-white/70 truncate max-w-[200px]">
                {challengeNote}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-white/85">
          <span>
            {Math.min(progressCurrent, progressTarget)} / {progressTarget}
            {unitLabel ? ` ${unitLabel}` : ''}
          </span>
          <span className="text-white/35">({pct}%)</span>
        </div>
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${
            feverActive ? 'from-amber-300 via-pink-400 to-cyan-300' : tier.barClass
          } transition-all duration-200`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

interface StageClearModalProps {
  stage: number;
  score: number;
  stars?: 1 | 2 | 3;
  bonusText?: string;
  nextPreview?: string;
  isVi: boolean;
  onNextStage: () => void;
  onReplayStage: () => void;
}

const CONFETTI_SPECS = [
  { left: '10%', bg: '#FBBF24', delay: '0ms', dur: '1.8s' },
  { left: '22%', bg: '#34D399', delay: '120ms', dur: '2.1s' },
  { left: '36%', bg: '#38BDF8', delay: '60ms', dur: '1.9s' },
  { left: '52%', bg: '#FB7185', delay: '180ms', dur: '2.2s' },
  { left: '66%', bg: '#FDE047', delay: '90ms', dur: '1.7s' },
  { left: '80%', bg: '#A78BFA', delay: '150ms', dur: '2.0s' },
  { left: '90%', bg: '#F97316', delay: '40ms', dur: '1.9s' },
];

export const StageClearModal: React.FC<StageClearModalProps> = ({
  stage,
  score,
  stars = 3,
  bonusText,
  nextPreview,
  isVi,
  onNextStage,
  onReplayStage,
}) => {
  const nextTier = getDifficultyTier(stage + 1);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-hidden rounded-2xl bg-black/78 p-4 backdrop-blur-sm">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="animate-ac-sunburst absolute left-1/2 top-1/2 h-[540px] w-[540px] -translate-x-1/2 -translate-y-1/2 opacity-25"
          style={{
            background:
              'repeating-conic-gradient(from 0deg, rgba(251,191,36,0.55) 0deg 14deg, transparent 14deg 30deg)',
          }}
        />
        {CONFETTI_SPECS.map((c, idx) => (
          <span
            key={idx}
            className="animate-ac-confetti absolute top-0 h-3 w-2 rounded-sm"
            style={{
              left: c.left,
              backgroundColor: c.bg,
              animationDelay: c.delay,
              animationDuration: c.dur,
            }}
          />
        ))}
      </div>

      <div className="relative w-full max-w-sm rounded-2xl border border-amber-400/45 bg-gradient-to-b from-[#173a29] via-[#10291d] to-[#081710] p-6 text-center text-white shadow-2xl">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 text-[#1b1202] shadow-lg shadow-amber-500/35">
          <Trophy className="h-7 w-7" />
        </div>

        <p className="text-xs font-semibold text-amber-300">
          {isVi ? `Hoàn thành Màn ${stage}` : `Stage ${stage} Cleared`}
        </p>
        <h3 className="mt-1 text-2xl font-black tracking-tight text-white">
          {isVi ? 'Qua Màn Rực Rỡ!' : 'Stage Clear!'}
        </h3>

        <div className="mt-3 flex items-center justify-center gap-2">
          {[1, 2, 3].map((i) => (
            <Star
              key={i}
              className={`h-7 w-7 transition-transform ${
                i <= stars
                  ? 'animate-ac-star-bounce fill-amber-300 text-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.75)]'
                  : 'text-white/20'
              }`}
              style={{ animationDelay: `${(i - 1) * 140}ms` }}
            />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-center gap-4 border-y border-white/10 py-3 text-sm">
          <div>
            <div className="text-[11px] text-white/60">{isVi ? 'Điểm hiện tại' : 'Score'}</div>
            <div className="font-mono text-lg font-extrabold tabular-nums text-amber-300">
              {score.toLocaleString()}
            </div>
          </div>
          {bonusText && (
            <>
              <div className="h-7 w-px bg-white/15" />
              <div>
                <div className="text-[11px] text-white/60">{isVi ? 'Thưởng qua màn' : 'Stage Bonus'}</div>
                <div className="font-mono text-sm font-bold text-emerald-300">{bonusText}</div>
              </div>
            </>
          )}
        </div>

        {nextPreview && (
          <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-white/80">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              {isVi ? `Màn ${stage + 1} (${nextTier.labelVi}): ` : `Stage ${stage + 1} (${nextTier.labelEn}): `}
              <strong className="text-amber-200">{nextPreview}</strong>
            </span>
          </div>
        )}

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onReplayStage}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/15 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isVi ? 'Chơi lại' : 'Replay'}
          </button>
          <button
            type="button"
            onClick={onNextStage}
            className="animate-ac-shimmer flex-1 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-4 py-2.5 text-sm font-black text-[#1c1303] shadow-lg shadow-amber-500/30 transition hover:brightness-105 active:scale-[0.98] whitespace-nowrap"
          >
            {isVi ? `Qua Màn ${stage + 1} →` : `Next Stage ${stage + 1} →`}
          </button>
        </div>
      </div>
    </div>
  );
};
