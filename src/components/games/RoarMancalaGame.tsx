import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Coffee, Crown, Gift, Lightbulb, Play, RotateCcw, Sparkles, Trophy, Undo2, Volume2, VolumeX } from 'lucide-react';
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
type Turn = 'player' | 'bot';
type MancalaDifficulty = 'apprentice' | 'pro' | 'grandmaster';

const DIFFICULTY_SPEC: Record<
  MancalaDifficulty,
  { labelVi: string; labelEn: string; depth: number; multiplier: number }
> = {
  apprentice: { labelVi: 'Tập Sự', labelEn: 'Apprentice', depth: 1, multiplier: 1.0 },
  pro: { labelVi: 'Chuyên Gia', labelEn: 'Expert', depth: 3, multiplier: 1.35 },
  grandmaster: { labelVi: 'Đại Kiện Tướng', labelEn: 'Grandmaster', depth: 5, multiplier: 1.75 },
};

const INITIAL_PITS = [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0];

function playWoodTone(freq: number, duration = 0.1, muted = false, wave: OscillatorType = 'triangle') {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    window.setTimeout(() => ctx.close().catch(() => {}), (duration + 0.06) * 1000);
  } catch {}
}

function simulateMove(board: number[], pitIdx: number, side: Turn) {
  const next = [...board];
  let stones = next[pitIdx];
  next[pitIdx] = 0;
  let cur = pitIdx;
  const skipStore = side === 'player' ? 13 : 6;
  const ownStore = side === 'player' ? 6 : 13;
  const path: number[] = [];

  while (stones > 0) {
    cur = (cur + 1) % 14;
    if (cur === skipStore) continue;
    next[cur] += 1;
    path.push(cur);
    stones -= 1;
  }

  let captured = 0;
  const isOwnPit = side === 'player' ? cur >= 0 && cur <= 5 : cur >= 7 && cur <= 12;
  if (isOwnPit && next[cur] === 1) {
    const opposite = 12 - cur;
    if (next[opposite] > 0) {
      captured = next[opposite] + 1;
      next[ownStore] += captured;
      next[opposite] = 0;
      next[cur] = 0;
    }
  }

  const extraTurn = cur === ownStore;
  const playerSideEmpty = next.slice(0, 6).every((v) => v === 0);
  const botSideEmpty = next.slice(7, 13).every((v) => v === 0);
  const finished = playerSideEmpty || botSideEmpty;

  if (finished) {
    for (let i = 0; i < 6; i++) {
      next[6] += next[i];
      next[i] = 0;
    }
    for (let i = 7; i < 13; i++) {
      next[13] += next[i];
      next[i] = 0;
    }
  }

  return { next, path, lastPit: cur, extraTurn, captured, finished };
}

function evaluateBoardFor(board: number[], maximizingSide: Turn): number {
  const pStore = board[6];
  const bStore = board[13];
  const pSide = board[0] + board[1] + board[2] + board[3] + board[4] + board[5];
  const bSide = board[7] + board[8] + board[9] + board[10] + board[11] + board[12];
  const diff = (bStore - pStore) * 14 + (bSide - pSide) * 2;
  return maximizingSide === 'bot' ? diff : -diff;
}

function minimaxAlphaBeta(
  board: number[],
  depth: number,
  alpha: number,
  beta: number,
  currentSide: Turn,
  maximizingSide: Turn
): number {
  const valid =
    currentSide === 'bot'
      ? [7, 8, 9, 10, 11, 12].filter((i) => board[i] > 0)
      : [0, 1, 2, 3, 4, 5].filter((i) => board[i] > 0);
  if (depth <= 0 || valid.length === 0) {
    return evaluateBoardFor(board, maximizingSide);
  }

  const isMax = currentSide === maximizingSide;
  if (isMax) {
    let best = -99999;
    for (const pit of valid) {
      const res = simulateMove(board, pit, currentSide);
      const nextSide: Turn = res.extraTurn ? currentSide : currentSide === 'bot' ? 'player' : 'bot';
      const val =
        res.finished
          ? evaluateBoardFor(res.next, maximizingSide) + (res.next[maximizingSide === 'bot' ? 13 : 6] > 24 ? 500 : -500)
          : minimaxAlphaBeta(res.next, res.extraTurn ? depth : depth - 1, alpha, beta, nextSide, maximizingSide);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = 99999;
    for (const pit of valid) {
      const res = simulateMove(board, pit, currentSide);
      const nextSide: Turn = res.extraTurn ? currentSide : currentSide === 'bot' ? 'player' : 'bot';
      const val =
        res.finished
          ? evaluateBoardFor(res.next, maximizingSide) + (res.next[maximizingSide === 'bot' ? 13 : 6] > 24 ? 500 : -500)
          : minimaxAlphaBeta(res.next, res.extraTurn ? depth : depth - 1, alpha, beta, nextSide, maximizingSide);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickOptimalPit(board: number[], side: Turn, depth: number): number | null {
  const valid =
    side === 'bot'
      ? [7, 8, 9, 10, 11, 12].filter((i) => board[i] > 0)
      : [0, 1, 2, 3, 4, 5].filter((i) => board[i] > 0);
  if (valid.length === 0) return null;

  let bestPit = valid[0];
  let bestVal = -999999;

  for (const pit of valid) {
    const res = simulateMove(board, pit, side);
    const nextSide: Turn = res.extraTurn ? side : side === 'bot' ? 'player' : 'bot';
    const val =
      res.finished
        ? evaluateBoardFor(res.next, side) + (res.next[side === 'bot' ? 13 : 6] > 24 ? 500 : -500)
        : minimaxAlphaBeta(res.next, Math.max(0, depth - 1), -999999, 999999, nextSide, side) +
          (res.extraTurn ? 18 : 0) +
          res.captured * 8;
    if (val > bestVal) {
      bestVal = val;
      bestPit = pit;
    }
  }
  return bestPit;
}

export const RoarMancalaGame: React.FC<GameProps> = ({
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
  const [difficulty, setDifficulty] = useState<MancalaDifficulty>('pro');
  const [muted, setMuted] = useState(false);

  const [pits, setPits] = useState<number[]>(INITIAL_PITS);
  const [turn, setTurn] = useState<Turn>('player');
  const [animating, setAnimating] = useState(false);
  const [activePit, setActivePit] = useState<number | null>(null);
  const [hoverPit, setHoverPit] = useState<number | null>(null);
  const [hintPit, setHintPit] = useState<number | null>(null);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [undoSnapshot, setUndoSnapshot] = useState<{ pits: number[]; captures: number; extraTurns: number } | null>(null);
  const [undoLeft, setUndoLeft] = useState(1);
  const [captures, setCaptures] = useState(0);
  const [extraTurns, setExtraTurns] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [finalScore, setFinalScore] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const timersRef = useRef<number[]>([]);
  const minWin = config?.min_score_to_win ?? 420;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const diffSpec = DIFFICULTY_SPEC[difficulty];
  const liveScore = Math.round((pits[6] * 20 + captures * 35 + extraTurns * 20) * diffSpec.multiplier);
  const bestScore = Math.max(savedProgress?.best_score ?? 0, finalScore || liveScore);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  // Live tactical preview when hovering any player pit
  const hoverPreview = useMemo(() => {
    if (hoverPit === null || phase !== 'PLAYING' || turn !== 'player' || animating || pits[hoverPit] <= 0) {
      return null;
    }
    return simulateMove(pits, hoverPit, 'player');
  }, [hoverPit, phase, turn, animating, pits]);

  const finishMatch = useCallback(
    (finalBoard: number[], totalCaptures: number, totalExtra: number) => {
      const pStore = finalBoard[6];
      const bStore = finalBoard[13];
      const won = pStore > bStore;
      const draw = pStore === bStore;
      const raw = pStore * 20 + totalCaptures * 40 + totalExtra * 25 + (won ? 240 : draw ? 110 : 0);
      const computed = Math.round(raw * DIFFICULTY_SPEC[difficulty].multiplier);
      setFinalScore(computed);
      setPhase('GAME_OVER');
      setAnimating(false);
      setActivePit(null);
      setHoverPit(null);
      setHintPit(null);
      setStatusMsg(
        won
          ? vi
            ? `Thắng ${DIFFICULTY_SPEC[difficulty].labelVi} AI với tỷ số ${pStore} – ${bStore} hạt!`
            : `Defeated ${DIFFICULTY_SPEC[difficulty].labelEn} AI ${pStore} – ${bStore} beans!`
          : draw
          ? vi
            ? `Hòa cân não ${pStore} – ${bStore} hạt!`
            : `Dramatic ${pStore} – ${bStore} tie!`
          : vi
            ? `AI dẫn trước ${bStore} – ${pStore}. Thử phản công ở ván mới!`
            : `AI won ${bStore} – ${pStore}. Try a sharper opening!`
      );
      if (computed >= minWin) {
        setShowFireworks(true);
        playWoodTone(587, 0.16, muted);
        timersRef.current.push(window.setTimeout(() => playWoodTone(880, 0.25, muted), 130));
      } else {
        playWoodTone(220, 0.22, muted, 'sawtooth');
      }
      onSaveProgress?.({
        currentLevel: won ? (difficulty === 'grandmaster' ? 4 : difficulty === 'pro' ? 3 : 2) : 1,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, won ? (difficulty === 'grandmaster' ? 4 : 3) : 1),
        bestScore: Math.max(savedProgress?.best_score ?? 0, computed),
        incrementPlay: true,
      });
    },
    [difficulty, minWin, muted, onSaveProgress, savedProgress, vi]
  );

  const executeSow = useCallback(
    (pitIdx: number, side: Turn, currentBoard: number[], curCaps: number, curExtras: number) => {
      if (currentBoard[pitIdx] <= 0) return;
      if (side === 'player') {
        setUndoSnapshot({ pits: [...currentBoard], captures: curCaps, extraTurns: curExtras });
      }
      setHintPit(null);
      setHoverPit(null);
      setAnimating(true);
      setActivePit(pitIdx);
      const { next, path, extraTurn, captured, finished } = simulateMove(currentBoard, pitIdx, side);

      const stepBoard = [...currentBoard];
      stepBoard[pitIdx] = 0;
      setPits([...stepBoard]);

      path.forEach((targetIdx, idx) => {
        timersRef.current.push(
          window.setTimeout(() => {
            stepBoard[targetIdx] += 1;
            setActivePit(targetIdx);
            setPits([...stepBoard]);
            playWoodTone(320 + idx * 24, 0.08, muted, 'triangle');
          }, (idx + 1) * 130)
        );
      });

      const endDelay = (path.length + 1) * 130 + 90;
      timersRef.current.push(
        window.setTimeout(() => {
          setPits(next);
          setActivePit(null);

          const nextCaps = side === 'player' && captured > 0 ? curCaps + 1 : curCaps;
          const nextExtras = side === 'player' && extraTurn ? curExtras + 1 : curExtras;
          if (side === 'player' && captured > 0) setCaptures(nextCaps);
          if (side === 'player' && extraTurn) setExtraTurns(nextExtras);

          if (captured > 0) {
            playWoodTone(660, 0.18, muted, 'sine');
          }

          if (finished) {
            finishMatch(next, nextCaps, nextExtras);
            return;
          }

          if (extraTurn) {
            setStatusMsg(
              side === 'player'
                ? vi
                  ? 'Rơi đúng Khay Rang ROAR! Bạn được đi thêm 1 lượt liên tiếp!'
                  : 'Landed in your ROAR Store! Bonus extra turn!'
                : vi
                  ? 'AI rơi đúng Khay Rang và tiếp tục tính nước đi thêm...'
                  : 'AI landed in its store and plays again...'
            );
            setAnimating(false);
            if (side === 'bot') {
              timersRef.current.push(
                window.setTimeout(() => {
                  const aiPit = pickOptimalPit(next, 'bot', DIFFICULTY_SPEC[difficulty].depth);
                  if (aiPit !== null) executeSow(aiPit, 'bot', next, nextCaps, nextExtras);
                }, 480)
              );
            }
            return;
          }

          const nextTurn: Turn = side === 'player' ? 'bot' : 'player';
          setTurn(nextTurn);
          if (nextTurn === 'bot') {
            setStatusMsg(
              captured > 0
                ? vi
                  ? `Tóm gọn +${captured} hạt đối phương! AI đang phân tích phản công...`
                  : `Captured +${captured} beans! AI calculating counter-move...`
                : vi
                  ? `AI ${DIFFICULTY_SPEC[difficulty].labelVi} đang tính nước Minimax...`
                  : `${DIFFICULTY_SPEC[difficulty].labelEn} AI calculating...`
            );
            timersRef.current.push(
              window.setTimeout(() => {
                const aiPit = pickOptimalPit(next, 'bot', DIFFICULTY_SPEC[difficulty].depth);
                if (aiPit !== null) {
                  executeSow(aiPit, 'bot', next, nextCaps, nextExtras);
                } else {
                  setTurn('player');
                  setAnimating(false);
                }
              }, 540)
            );
          } else {
            setStatusMsg(
              captured > 0
                ? vi
                  ? `AI vừa bắt +${captured} hạt! Lượt của bạn — di chuột lên hũ để soi điểm rơi.`
                  : `AI captured +${captured} beans! Your turn — hover any pit to preview.`
                : vi
                  ? 'Lượt của bạn — di chuột lên hũ để xem trước điểm rơi & bắt hạt.'
                  : 'Your turn — hover any pit to preview landing & capture bonuses.'
            );
            setAnimating(false);
          }
        }, endDelay)
      );
    },
    [difficulty, finishMatch, muted, vi]
  );

  const startGame = (playMode: 'demo' | 'real', selectedDiff = difficulty) => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    clearTimers();
    setMode(playMode);
    setDifficulty(selectedDiff);
    setPits([...INITIAL_PITS]);
    setTurn('player');
    setAnimating(false);
    setActivePit(null);
    setHoverPit(null);
    setHintPit(null);
    setHintsLeft(2);
    setUndoLeft(1);
    setUndoSnapshot(null);
    setCaptures(0);
    setExtraTurns(0);
    setFinalScore(0);
    setRewardClaimed(false);
    setShowFireworks(false);
    setStatusMsg(
      vi
        ? `Cấp ${DIFFICULTY_SPEC[selectedDiff].labelVi} (×${DIFFICULTY_SPEC[selectedDiff].multiplier}): Di chuột lên hũ 1–6 để soi điểm rơi trước khi gieo!`
        : `${DIFFICULTY_SPEC[selectedDiff].labelEn} (×${DIFFICULTY_SPEC[selectedDiff].multiplier}): Hover pits 1–6 to preview exact landings!`
    );
    setPhase('PLAYING');
  };

  const handleUseHint = () => {
    if (phase !== 'PLAYING' || turn !== 'player' || animating || hintsLeft <= 0) return;
    const best = pickOptimalPit(pits, 'player', 4);
    if (best !== null) {
      setHintPit(best);
      setHintsLeft((h) => h - 1);
      setStatusMsg(
        vi
          ? `Gợi ý chiến thuật: Chọn hũ [${best + 1}] là nước tối ưu nhất lúc này!`
          : `AI Coach suggests pit [${best + 1}] as your strongest move!`
      );
      playWoodTone(720, 0.12, muted, 'sine');
    }
  };

  const handleUseUndo = () => {
    if (phase !== 'PLAYING' || turn !== 'player' || animating || undoLeft <= 0 || !undoSnapshot) return;
    setPits([...undoSnapshot.pits]);
    setCaptures(undoSnapshot.captures);
    setExtraTurns(undoSnapshot.extraTurns);
    setUndoSnapshot(null);
    setUndoLeft((u) => u - 1);
    setHintPit(null);
    setStatusMsg(vi ? 'Đã hoàn tác về nước trước!' : 'Reverted to your previous turn!');
    playWoodTone(400, 0.1, muted, 'triangle');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING' || turn !== 'player' || animating) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 6) {
        const idx = num - 1;
        if (pits[idx] > 0) executeSow(idx, 'player', pits, captures, extraTurns);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, turn, animating, pits, captures, extraTurns, executeSow]);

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
      await onPlayReal(remainingFreeToday <= 0, finalScore);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const renderBeanDots = (count: number, isGolden: boolean) => {
    const visible = Math.min(count, 12);
    return (
      <div className="flex flex-wrap items-center justify-center gap-1 max-w-[60px]">
        {Array.from({ length: visible }).map((_, i) => (
          <span
            key={i}
            className={`w-2 h-2.5 rounded-full rotate-12 ${
              isGolden ? 'bg-[#E6C57F] shadow-[0_1px_2px_rgba(0,0,0,0.6)]' : 'bg-[#A16207] border border-[#FDE68A]/50'
            }`}
          />
        ))}
      </div>
    );
  };

  const totalCapturedBoth = Math.max(1, pits[6] + pits[13]);
  const playerSharePct = Math.round((pits[6] / totalCapturedBoth) * 100);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#1B120C] via-[#271910] to-[#120B07] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi
              ? `Chiến Thuật Minimax Alpha-Beta · 3 Cấp AI · Soi Điểm Rơi`
              : `Alpha-Beta Minimax Strategy · 3 AI Tiers · Move Analyzer`}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Gieo Hạt Đại Kiện Tướng (Mancala Pro)' : 'ROAR Grandmaster Coffee Mancala'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span>
            {vi ? 'Khay Bạn' : 'You'}: <strong className="text-[#C6A667]">{pits[6]}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            AI: <strong className="text-rose-300">{pits[13]}</strong>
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
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-4">
          <div className="w-16 h-16 rounded-2xl bg-[#C6A667]/15 border border-[#C6A667]/50 flex items-center justify-center">
            <Coffee className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-xl space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Đấu Trí 1v1 Vs AI Minimax 3 Cấp Độ & Phân Tích Nước Đi' : '1v1 vs 3-Tier Alpha-Beta AI with Live Tactical Move Preview'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Di chuột lên từng hũ để xem trước chính xác ô cuối rơi, lượt đi thêm hay pha bắt hạt đối diện! Trang bị 2 lần Gợi Ý Chiến Thuật AI & 1 lần Hoàn Tác. Đạt ${minWin}+ điểm nhận quà!`
                : `Hover any pit to preview exact landing squares, bonus turns, and opposite captures! Includes 2 AI Coach Hints & 1 Undo. Score ${minWin}+ to claim rewards!`}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {(['apprentice', 'pro', 'grandmaster'] as MancalaDifficulty[]).map((d) => {
              const spec = DIFFICULTY_SPEC[d];
              const active = difficulty === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#C6A667] text-[#111] border-[#FDE68A]'
                      : 'bg-white/8 hover:bg-white/15 text-white border-white/15'
                  }`}
                >
                  {vi ? spec.labelVi : spec.labelEn} · ×{spec.multiplier}
                </button>
              );
            })}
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
                    ? `Đấu Trí Săn Quà (Còn ${remainingFreeToday} lượt)`
                    : `Play for Rewards (${remainingFreeToday} free)`
                  : vi
                    ? `Đấu Trí Săn Quà (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Play for Rewards (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startGame('demo')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Luyện Chiến Thuật' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'PLAYING' && (
        <div className="flex-1 flex flex-col justify-center gap-3.5">
          {/* Board Dominance Bar + Tactical Hint/Undo Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#F3D79B]">
              {hoverPreview
                ? hoverPreview.extraTurn
                  ? vi
                    ? '★ Nước này rơi đúng Khay ROAR — BẠN ĐƯỢC ĐI THÊM LƯỢT!'
                    : '★ Lands right in ROAR Store — BONUS EXTRA TURN!'
                  : hoverPreview.captured > 0
                  ? vi
                    ? `⚡ Nước này bắt trọn +${hoverPreview.captured} hạt đối diện!`
                    : `⚡ Captures +${hoverPreview.captured} opposite beans!`
                  : statusMsg
                : statusMsg}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={turn !== 'player' || animating || hintsLeft <= 0}
                onClick={handleUseHint}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/30 disabled:opacity-35 border border-[#C6A667]/40 text-[#FDE68A] font-semibold cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{vi ? `Gợi ý (${hintsLeft})` : `Hint (${hintsLeft})`}</span>
              </button>
              <button
                type="button"
                disabled={turn !== 'player' || animating || undoLeft <= 0 || !undoSnapshot}
                onClick={handleUseUndo}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 border border-white/15 text-white font-semibold cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>{vi ? `Hoàn tác (${undoLeft})` : `Undo (${undoLeft})`}</span>
              </button>
            </div>
          </div>

          {/* Live Advantage Gauge */}
          <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-white/70">
            <span className="text-[#F3D79B]">{vi ? 'Bạn' : 'You'} {pits[6]}</span>
            <div className="flex-1 h-1.5 rounded-full bg-rose-500/40 overflow-hidden">
              <div
                className="h-full bg-[#C6A667] transition-all duration-300"
                style={{ width: `${pits[6] + pits[13] === 0 ? 50 : playerSharePct}%` }}
              />
            </div>
            <span className="text-rose-300">AI {pits[13]}</span>
          </div>

          {/* Mahogany Mancala Board */}
          <div className="rounded-2xl bg-[#3A2314] border-2 border-[#C6A667]/45 p-3 sm:p-5 shadow-inner">
            <div className="grid grid-cols-[64px_1fr_64px] sm:grid-cols-[84px_1fr_84px] gap-2.5 sm:gap-4 items-stretch">
              {/* Left: AI Store (index 13) */}
              <div
                className={`rounded-2xl border-2 p-2 flex flex-col items-center justify-between transition-all ${
                  activePit === 13
                    ? 'bg-rose-900/50 border-rose-300 scale-[1.03]'
                    : 'bg-[#22130A] border-white/15'
                }`}
              >
                <span className="text-[11px] font-semibold text-rose-200">AI</span>
                {renderBeanDots(pits[13], false)}
                <span className="text-xl font-mono font-bold tabular-nums text-rose-200">{pits[13]}</span>
              </div>

              {/* Center 2 rows x 6 pits */}
              <div className="flex flex-col gap-3">
                {/* Top Row: AI Pits (12 down to 7) */}
                <div className="grid grid-cols-6 gap-1.5 sm:gap-2.5">
                  {[12, 11, 10, 9, 8, 7].map((idx) => {
                    const isPreviewLanding = hoverPreview?.lastPit === idx;
                    return (
                      <div
                        key={idx}
                        className={`min-h-[78px] sm:min-h-[90px] rounded-xl border p-1.5 flex flex-col items-center justify-between transition-all ${
                          activePit === idx
                            ? 'bg-rose-800/50 border-rose-300 scale-105'
                            : isPreviewLanding
                            ? 'bg-amber-700/35 border-amber-300'
                            : 'bg-[#23140B] border-white/10'
                        }`}
                      >
                        <span className="text-[10px] font-mono text-white/40">AI</span>
                        {renderBeanDots(pits[idx], false)}
                        <span className="text-sm font-mono font-bold tabular-nums text-white/85">{pits[idx]}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Row: Player Pits (0 to 5) */}
                <div className="grid grid-cols-6 gap-1.5 sm:gap-2.5">
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const playable = turn === 'player' && !animating && pits[idx] > 0;
                    const isHinted = hintPit === idx;
                    const isPreviewLanding = hoverPreview?.lastPit === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={!playable}
                        onMouseEnter={() => playable && setHoverPit(idx)}
                        onMouseLeave={() => setHoverPit((cur) => (cur === idx ? null : cur))}
                        onClick={() => executeSow(idx, 'player', pits, captures, extraTurns)}
                        className={`min-h-[78px] sm:min-h-[90px] rounded-xl border-2 p-1.5 flex flex-col items-center justify-between transition-all ${
                          activePit === idx
                            ? 'bg-[#C6A667]/35 border-[#FEF3C7] scale-105'
                            : isHinted
                            ? 'bg-emerald-600/30 border-emerald-300 ring-2 ring-emerald-300/70 cursor-pointer'
                            : isPreviewLanding
                            ? 'bg-amber-600/30 border-amber-300'
                            : playable
                              ? 'bg-[#2D1A0E] border-[#C6A667]/50 hover:border-[#F3D79B] hover:bg-[#3F2414] cursor-pointer active:scale-95'
                              : 'bg-[#1D1109] border-white/10 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <span className="text-[10px] font-mono text-[#C6A667]/85">[{idx + 1}]</span>
                        {renderBeanDots(pits[idx], true)}
                        <span className="text-sm font-mono font-bold tabular-nums text-[#F3D79B]">{pits[idx]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Player ROAR Store (index 6) */}
              <div
                className={`rounded-2xl border-2 p-2 flex flex-col items-center justify-between transition-all ${
                  activePit === 6 || hoverPreview?.lastPit === 6
                    ? 'bg-[#C6A667]/35 border-[#FEF3C7] scale-[1.03]'
                    : 'bg-[#22130A] border-[#C6A667]/50'
                }`}
              >
                <span className="text-[11px] font-semibold text-[#F3D79B]">ROAR</span>
                {renderBeanDots(pits[6], true)}
                <span className="text-xl font-mono font-bold tabular-nums text-[#F3D79B]">{pits[6]}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-white/65 font-mono tabular-nums">
            <span>
              {vi ? `Cấp ${diffSpec.labelVi} (×${diffSpec.multiplier})` : `${diffSpec.labelEn} (×${diffSpec.multiplier})`} ·{' '}
              {vi ? 'Điểm tạm' : 'Est.'}: {liveScore}
            </span>
            <button
              type="button"
              onClick={() => startGame(mode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-sans font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{vi ? 'Chơi lại' : 'Restart'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            {pits[6] >= pits[13] ? <Crown className="w-7 h-7 text-[#C6A667]" /> : <Trophy className="w-7 h-7 text-[#C6A667]" />}
          </div>
          <div className="space-y-1">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {finalScore >= minWin
                ? vi
                  ? 'Đại Kiện Tướng Gieo Hạt Cao Nguyên!'
                  : 'Highland Mancala Grandmaster!'
                : vi
                  ? 'Ván Đấu Kết Thúc'
                  : 'Match Finished'}
            </h4>
            <p className="text-sm text-white/80">{statusMsg}</p>
            <p className="text-lg font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Tổng điểm' : 'Final Score'}: {finalScore} ({vi ? `Mục tiêu ${minWin}đ` : `Target ${minWin}`})
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {finalScore >= minWin && !rewardClaimed && (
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
              <span>{vi ? 'Chơi Lại Ngay' : 'Play Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
