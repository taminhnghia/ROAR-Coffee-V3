import React, { useCallback, useEffect, useState } from 'react';
import { Calculator, CheckCircle2, Gift, Lightbulb, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';

interface GameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface MathPuzzle {
  solution: number[]; // 16 numbers (1..9)
  fixed: boolean[]; // true = given clue
  rowTargets: number[];
  colTargets: number[];
}

function generateMathStage(stageNum: number): MathPuzzle {
  const solution = Array.from({ length: 16 }, () => Math.floor(Math.random() * 9) + 1);
  const blanksCount = stageNum === 1 ? 4 : stageNum === 2 ? 6 : 8;
  const indices = Array.from({ length: 16 }, (_, i) => i).sort(() => Math.random() - 0.5);
  const blankSet = new Set(indices.slice(0, blanksCount));
  const fixed = solution.map((_, i) => !blankSet.has(i));

  const rowTargets = [0, 1, 2, 3].map((r) => solution[r * 4] + solution[r * 4 + 1] + solution[r * 4 + 2] + solution[r * 4 + 3]);
  const colTargets = [0, 1, 2, 3].map((c) => solution[c] + solution[4 + c] + solution[8 + c] + solution[12 + c]);

  return { solution, fixed, rowTargets, colTargets };
}

function playGridTone(freq: number, muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
    window.setTimeout(() => ctx.close().catch(() => {}), 160);
  } catch {}
}

export const RoarMathGridGame: React.FC<GameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  userPoints,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const vi = lang === 'vi';
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [mode, setMode] = useState<'demo' | 'real'>('demo');
  const [muted, setMuted] = useState(false);

  const [stage, setStage] = useState(1);
  const [puzzle, setPuzzle] = useState<MathPuzzle>(() => generateMathStage(1));
  const [values, setValues] = useState<(number | null)[]>(Array(16).fill(null));
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [score, setScore] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const minWin = config?.min_score_to_win ?? 400;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  const loadStage = useCallback((stageNum: number) => {
    const p = generateMathStage(stageNum);
    setPuzzle(p);
    setValues(p.solution.map((v, i) => (p.fixed[i] ? v : null)));
    const firstEmpty = p.fixed.findIndex((f) => !f);
    setSelectedCell(firstEmpty >= 0 ? firstEmpty : null);
  }, []);

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    setMode(playMode);
    setStage(1);
    setScore(0);
    setHintsLeft(2);
    setRewardClaimed(false);
    setShowFireworks(false);
    loadStage(1);
    setPhase('PLAYING');
  };

  const checkSolved = useCallback(
    (gridVals: (number | null)[], curPuzzle: MathPuzzle) => {
      if (gridVals.some((v) => v === null)) return false;
      const nums = gridVals as number[];
      for (let r = 0; r < 4; r++) {
        const s = nums[r * 4] + nums[r * 4 + 1] + nums[r * 4 + 2] + nums[r * 4 + 3];
        if (s !== curPuzzle.rowTargets[r]) return false;
      }
      for (let c = 0; c < 4; c++) {
        const s = nums[c] + nums[4 + c] + nums[8 + c] + nums[12 + c];
        if (s !== curPuzzle.colTargets[c]) return false;
      }
      return true;
    },
    []
  );

  const assignDigit = useCallback(
    (digit: number | null) => {
      if (phase !== 'PLAYING' || selectedCell === null || puzzle.fixed[selectedCell]) return;
      const next = [...values];
      next[selectedCell] = digit;
      setValues(next);
      playGridTone(digit ? 400 + digit * 28 : 260, muted);

      if (checkSolved(next, puzzle)) {
        const stageBonus = stage === 1 ? 150 : stage === 2 ? 200 : 280;
        const nextScore = score + stageBonus;
        setScore(nextScore);
        playGridTone(740, muted);

        if (stage >= 3) {
          setPhase('GAME_OVER');
          setShowFireworks(true);
          onSaveProgress?.({
            currentLevel: 3,
            maxLevel: 3,
            bestScore: Math.max(savedProgress?.best_score ?? 0, nextScore),
            incrementPlay: true,
          });
        } else {
          const nextSt = stage + 1;
          setStage(nextSt);
          window.setTimeout(() => loadStage(nextSt), 450);
        }
      } else if (digit !== null) {
        // Advance selection to next empty cell automatically
        const nextEmpty = next.findIndex((v, i) => i > selectedCell && v === null);
        const wrapEmpty = next.findIndex((v) => v === null);
        if (nextEmpty >= 0) setSelectedCell(nextEmpty);
        else if (wrapEmpty >= 0) setSelectedCell(wrapEmpty);
      }
    },
    [phase, selectedCell, puzzle, values, muted, checkSolved, stage, score, onSaveProgress, savedProgress, loadStage]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      if (e.key >= '1' && e.key <= '9') {
        assignDigit(parseInt(e.key, 10));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        assignDigit(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, assignDigit]);

  const handleUseHint = () => {
    if (phase !== 'PLAYING' || hintsLeft <= 0) return;
    const targetIdx =
      selectedCell !== null && !puzzle.fixed[selectedCell] && values[selectedCell] !== puzzle.solution[selectedCell]
        ? selectedCell
        : values.findIndex((v, i) => !puzzle.fixed[i] && v !== puzzle.solution[i]);
    if (targetIdx < 0) return;
    setSelectedCell(targetIdx);
    setHintsLeft((h) => h - 1);
    const next = [...values];
    next[targetIdx] = puzzle.solution[targetIdx];
    setValues(next);
    playGridTone(640, muted);
    if (checkSolved(next, puzzle)) {
      const stageBonus = stage === 1 ? 150 : stage === 2 ? 200 : 280;
      const nextScore = score + stageBonus;
      setScore(nextScore);
      if (stage >= 3) {
        setPhase('GAME_OVER');
        setShowFireworks(true);
        onSaveProgress?.({
          currentLevel: 3,
          maxLevel: 3,
          bestScore: Math.max(savedProgress?.best_score ?? 0, nextScore),
          incrementPlay: true,
        });
      } else {
        const nextSt = stage + 1;
        setStage(nextSt);
        window.setTimeout(() => loadStage(nextSt), 450);
      }
    }
  };

  const handleClaimReward = async () => {
    if (claiming || rewardClaimed) return;
    if (mode === 'demo') {
      const sample = rewards[Math.floor(Math.random() * Math.max(1, rewards.length))];
      if (sample) onDemoResult(sample);
      setRewardClaimed(true);
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, score);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const rowSums = [0, 1, 2, 3].map((r) =>
    (values[r * 4] ?? 0) + (values[r * 4 + 1] ?? 0) + (values[r * 4 + 2] ?? 0) + (values[r * 4 + 3] ?? 0)
  );
  const colSums = [0, 1, 2, 3].map((c) => (values[c] ?? 0) + (values[4 + c] ?? 0) + (values[8 + c] ?? 0) + (values[12 + c] ?? 0));

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#17130E] via-[#211B13] to-[#0E0B08] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi ? 'Logic Định Lượng · Cân Tổng Hàng & Cột 4×4 (Kakuro)' : 'Arithmetic Logic · 4×4 Brew Sum Cross-Totals'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Ma Trận Pha Chế (Brew Sum 4×4)' : 'ROAR Brew Sum 4×4'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span>
            {vi ? 'Màn' : 'Stage'}: <strong className="text-[#C6A667]">{stage}/3</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Điểm' : 'Score'}: <strong className="text-white">{score}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Kỷ lục' : 'Best'}: <strong className="text-emerald-300">{bestScore}</strong>
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {phase === 'TITLE_MENU' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-6">
          <div className="w-16 h-16 rounded-2xl bg-[#C6A667]/15 border border-[#C6A667]/50 flex items-center justify-center">
            <Calculator className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-lg space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Điền Số Gram (1–9) Khớp Chính Xác Tổng Mọi Hàng & Cột' : 'Fill Missing Grams (1–9) to Match Every Row & Column Sum'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? 'Vượt qua 3 màn cân công thức (4 → 6 → 8 ô trống). Bấm trực tiếp phím số 1–9 hoặc chạm bảng số bên dưới. Hoàn thành 3 màn nhận ngay 630 điểm & quà ROAR!'
                : 'Clear 3 progressive coffee formula grids (4 → 6 → 8 missing cells). Use number keys 1–9 or tap the keypad below. Finish all 3 stages for 630 pts & rewards!'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame('real')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer shadow-lg whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {remainingFreeToday > 0
                  ? vi
                    ? `Chơi Săn Quà (Còn ${remainingFreeToday} lượt)`
                    : `Play for Rewards (${remainingFreeToday} free)`
                  : vi
                    ? `Chơi Săn Quà (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Play for Rewards (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startGame('demo')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Chơi Thử Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'PLAYING' && (
        <div className="flex-1 flex flex-col items-center justify-between gap-4">
          <div className="w-full max-w-md flex items-center justify-between text-xs">
            <span className="text-white/80">
              {vi ? 'Chạm ô trống rồi nhập số 1–9 khớp tổng hàng & cột' : 'Select an empty cell and enter 1–9 to balance sums'}
            </span>
            <button
              type="button"
              disabled={hintsLeft <= 0}
              onClick={handleUseHint}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/35 disabled:opacity-40 border border-[#C6A667]/40 text-[#F3D79B] font-semibold cursor-pointer shrink-0"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{vi ? `Điền gợi ý (${hintsLeft})` : `Hint (${hintsLeft})`}</span>
            </button>
          </div>

          {/* 5x5 Layout: 4x4 Grid + Row/Col Sum Indicators */}
          <div className="w-full max-w-[340px] grid grid-cols-5 gap-1.5 font-mono tabular-nums">
            {[0, 1, 2, 3].map((r) => (
              <React.Fragment key={r}>
                {[0, 1, 2, 3].map((c) => {
                  const idx = r * 4 + c;
                  const isFixed = puzzle.fixed[idx];
                  const isSelected = selectedCell === idx;
                  const val = values[idx];
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isFixed}
                      onClick={() => setSelectedCell(idx)}
                      className={`h-12 sm:h-14 rounded-xl border-2 text-lg font-extrabold flex items-center justify-center transition-colors ${
                        isFixed
                          ? 'bg-white/[0.06] border-white/10 text-white/70 cursor-default'
                          : isSelected
                            ? 'bg-[#C6A667]/30 border-[#F3D79B] text-white cursor-pointer'
                            : 'bg-[#120E0A] hover:bg-white/12 border-[#C6A667]/45 text-[#F3D79B] cursor-pointer'
                      }`}
                    >
                      {val ?? ''}
                    </button>
                  );
                })}
                {/* Row Target Sum */}
                <div
                  className={`h-12 sm:h-14 rounded-xl border flex flex-col items-center justify-center text-xs ${
                    rowSums[r] === puzzle.rowTargets[r]
                      ? 'bg-emerald-900/45 border-emerald-400 text-emerald-200'
                      : 'bg-white/[0.04] border-white/10 text-white/75'
                  }`}
                >
                  <span className="font-bold text-sm">{puzzle.rowTargets[r]}</span>
                  <span className="text-[10px] opacity-75">{rowSums[r] === puzzle.rowTargets[r] ? '✓' : rowSums[r]}</span>
                </div>
              </React.Fragment>
            ))}

            {/* Bottom Row: Col Target Sums */}
            {[0, 1, 2, 3].map((c) => (
              <div
                key={`col-${c}`}
                className={`h-12 rounded-xl border flex flex-col items-center justify-center text-xs ${
                  colSums[c] === puzzle.colTargets[c]
                    ? 'bg-emerald-900/45 border-emerald-400 text-emerald-200'
                    : 'bg-white/[0.04] border-white/10 text-white/75'
                }`}
              >
                <span className="font-bold text-sm">{puzzle.colTargets[c]}</span>
                <span className="text-[10px] opacity-75">{colSums[c] === puzzle.colTargets[c] ? '✓' : colSums[c]}</span>
              </div>
            ))}
            <div className="h-12 rounded-xl bg-[#C6A667]/15 border border-[#C6A667]/35 flex items-center justify-center text-[#C6A667]">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          {/* 1..9 Keypad */}
          <div className="w-full max-w-md grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => assignDigit(n)}
                className="h-10 rounded-lg bg-white/10 hover:bg-[#C6A667] hover:text-[#111] font-mono font-bold text-sm cursor-pointer active:scale-95 transition-colors"
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              onClick={() => assignDigit(null)}
              className="h-10 rounded-lg bg-rose-900/45 hover:bg-rose-700/60 font-mono font-bold text-xs cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            <Trophy className="w-7 h-7 text-[#C6A667]" />
          </div>
          <div className="space-y-1">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {vi ? 'Hoàn Hảo! Giải Sạch 3 Ma Trận Pha Chế!' : 'Master Brewer! All 3 Grids Balanced!'}
            </h4>
            <p className="text-lg font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Tổng điểm' : 'Total Score'}: {score} ({vi ? `Mục tiêu ${minWin}đ` : `Target ${minWin}`})
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {score >= minWin && !rewardClaimed && (
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaimReward}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (vi ? 'Đang mở quà...' : 'Claiming...') : vi ? 'Nhận Thưởng ROAR' : 'Claim Reward'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startGame(mode)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer border border-white/15"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{vi ? 'Chơi Ma Trận Mới' : 'New Puzzles'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
