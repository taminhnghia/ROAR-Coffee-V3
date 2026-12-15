import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Gift, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarOAnQuanGameProps {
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

type AiLevel = 'easy' | 'normal' | 'master';

interface PitState {
  beans: number;
  hasQuan: boolean; // True only on index 0 (Left Quan) and index 6 (Right Quan)
}

interface SimResult {
  nextBoard: PitState[];
  capturedPoints: number;
  capturedQuan: number;
  chainCount: number;
  steps: Array<{ pit: number; kind: 'drop' | 'pickup' | 'capture'; delta?: number }>;
}

const QUAN_VALUE = 10;
const PLAYER_PITS = [11, 10, 9, 8, 7] as const; // Left-to-right on bottom row
const AI_PITS = [1, 2, 3, 4, 5] as const; // Left-to-right on top row

const AI_META: Record<AiLevel, { labelVi: string; labelEn: string; mult: number; descVi: string; descEn: string }> = {
  easy: {
    labelVi: 'Dễ · Làng Cà Phê',
    labelEn: 'Easy · Village',
    mult: 1.0,
    descVi: 'AI rải hạt tự do, dễ luyện ăn chuỗi',
    descEn: 'Relaxed AI ideal for learning chain captures',
  },
  normal: {
    labelVi: 'Vừa · Chủ Đồn Điền',
    labelEn: 'Normal · Planter',
    mult: 1.25,
    descVi: 'AI tính nước ăn điểm cao nhất',
    descEn: 'Greedy tactical AI hunting high-value captures',
  },
  master: {
    labelVi: 'Cao Thủ · Già Làng',
    labelEn: 'Master · Elder',
    mult: 1.6,
    descVi: 'AI nhìn trước 2 lượt & săn Quan Bazan',
    descEn: '2-ply lookahead AI protecting Golden Quan stones',
  },
};

function createInitialBoard(): PitState[] {
  return Array.from({ length: 12 }, (_, idx) => {
    if (idx === 0 || idx === 6) {
      return { beans: 0, hasQuan: true };
    }
    return { beans: 5, hasQuan: false };
  });
}

function cloneBoard(b: PitState[]): PitState[] {
  return b.map((p) => ({ beans: p.beans, hasQuan: p.hasQuan }));
}

function isQuanIndex(idx: number): boolean {
  return idx === 0 || idx === 6;
}

function pitValue(p: PitState): number {
  return p.beans + (p.hasQuan ? QUAN_VALUE : 0);
}

function isPitEmpty(p: PitState): boolean {
  return p.beans === 0 && !p.hasQuan;
}

function isGameOverBoard(board: PitState[]): boolean {
  return isPitEmpty(board[0]) && isPitEmpty(board[6]);
}

/**
 * Pure authentic Vietnamese Ô Ăn Quan move simulator.
 * dir = +1 (clockwise: bottom moves left -> Left Quan -> top moves right)
 * dir = -1 (counter-clockwise: bottom moves right -> Right Quan -> top moves left)
 */
function simulateMove(boardInput: PitState[], startPit: number, dir: 1 | -1): SimResult {
  const board = cloneBoard(boardInput);
  const steps: SimResult['steps'] = [];
  let capturedPoints = 0;
  let capturedQuan = 0;
  let chainCount = 0;

  let cur = startPit;
  let hand = board[cur].beans;
  board[cur].beans = 0;
  steps.push({ pit: cur, kind: 'pickup' });

  let safety = 0;
  while (safety < 240) {
    safety++;
    // Sow beans in hand one-by-one
    while (hand > 0) {
      cur = (cur + dir + 12) % 12;
      board[cur].beans += 1;
      hand -= 1;
      steps.push({ pit: cur, kind: 'drop' });
    }

    const nextIdx = (cur + dir + 12) % 12;

    // If next pit is a Quan -> turn ends (cannot pick up Quan to keep sowing)
    if (isQuanIndex(nextIdx)) {
      break;
    }

    // If next pit has beans -> pick up and continue sowing!
    if (board[nextIdx].beans > 0) {
      hand = board[nextIdx].beans;
      board[nextIdx].beans = 0;
      cur = nextIdx;
      steps.push({ pit: cur, kind: 'pickup' });
      continue;
    }

    // Next pit is empty -> check chain captures!
    let checkEmpty = nextIdx;
    while (safety < 240) {
      safety++;
      if (!isPitEmpty(board[checkEmpty])) break;
      const targetIdx = (checkEmpty + dir + 12) % 12;
      if (isPitEmpty(board[targetIdx])) {
        // Two consecutive empty pits -> turn ends
        break;
      }
      // Capture target pit!
      const gained = pitValue(board[targetIdx]);
      if (board[targetIdx].hasQuan) capturedQuan += 1;
      capturedPoints += gained;
      chainCount += 1;
      board[targetIdx].beans = 0;
      board[targetIdx].hasQuan = false;
      steps.push({ pit: targetIdx, kind: 'capture', delta: gained });

      // Continue chain if pit after captured pit is ALSO empty
      checkEmpty = (targetIdx + dir + 12) % 12;
    }
    break;
  }

  return { nextBoard: board, capturedPoints, capturedQuan, chainCount, steps };
}

function getValidMoves(board: PitState[], side: 'player' | 'ai'): Array<{ pit: number; dir: 1 | -1 }> {
  const pits = side === 'player' ? PLAYER_PITS : AI_PITS;
  const list: Array<{ pit: number; dir: 1 | -1 }> = [];
  for (const pit of pits) {
    if (board[pit].beans > 0) {
      list.push({ pit, dir: 1 }, { pit, dir: -1 });
    }
  }
  return list;
}

function chooseAiMove(board: PitState[], level: AiLevel): { pit: number; dir: 1 | -1 } | null {
  const moves = getValidMoves(board, 'ai');
  if (moves.length === 0) return null;

  if (level === 'easy') {
    const scored = moves.map((m) => {
      const res = simulateMove(board, m.pit, m.dir);
      return { m, val: res.capturedPoints * 0.4 + Math.random() * 6 };
    });
    scored.sort((a, b) => b.val - a.val);
    return scored[0].m;
  }

  if (level === 'normal') {
    const scored = moves.map((m) => {
      const res = simulateMove(board, m.pit, m.dir);
      return { m, val: res.capturedPoints + res.capturedQuan * 5 + Math.random() * 0.5 };
    });
    scored.sort((a, b) => b.val - a.val);
    return scored[0].m;
  }

  // Master: 2-ply minimax (AI gain - best player reply)
  let bestMove = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const aiRes = simulateMove(board, m.pit, m.dir);
    let worstReply = 0;
    if (!isGameOverBoard(aiRes.nextBoard)) {
      const pMoves = getValidMoves(aiRes.nextBoard, 'player');
      for (const pm of pMoves) {
        const pRes = simulateMove(aiRes.nextBoard, pm.pit, pm.dir);
        const replyVal = pRes.capturedPoints + pRes.capturedQuan * 4;
        if (replyVal > worstReply) worstReply = replyVal;
      }
    }
    const net = aiRes.capturedPoints + aiRes.capturedQuan * 6 - worstReply * 0.85 + Math.random() * 0.25;
    if (net > bestScore) {
      bestScore = net;
      bestMove = m;
    }
  }
  return bestMove;
}

export const RoarOAnQuanGame: React.FC<RoarOAnQuanGameProps> = ({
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
  const isVi = lang !== 'en';
  const minScoreToWin = Number(config?.min_score_to_win || 260);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const [aiLevel, setAiLevel] = useState<AiLevel>('normal');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [board, setBoard] = useState<PitState[]>(() => createInitialBoard());
  const [turn, setTurn] = useState<'player' | 'ai'>('player');
  const [playerBeans, setPlayerBeans] = useState(0);
  const [aiBeans, setAiBeans] = useState(0);
  const [selectedPit, setSelectedPit] = useState<number | null>(null);
  const [activePit, setActivePit] = useState<number | null>(null);
  const [captureFlashPit, setCaptureFlashPit] = useState<number | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [maxChain, setMaxChain] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [playerWon, setPlayerWon] = useState(false);
  const [showFx, setShowFx] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');

  const animTimersRef = useRef<number[]>([]);
  const clearAnimTimers = useCallback(() => {
    animTimersRef.current.forEach((id) => window.clearTimeout(id));
    animTimersRef.current = [];
  }, []);

  useEffect(() => () => clearAnimTimers(), [clearAnimTimers]);

  const finishMatch = useCallback(
    (endBoard: PitState[], pScore: number, aScore: number, bestCombo: number) => {
      // Sweep remaining beans on each side
      let pSweep = 0;
      let aSweep = 0;
      const swept = cloneBoard(endBoard);
      PLAYER_PITS.forEach((i) => {
        pSweep += swept[i].beans;
        swept[i].beans = 0;
      });
      AI_PITS.forEach((i) => {
        aSweep += swept[i].beans;
        swept[i].beans = 0;
      });
      const totalP = pScore + pSweep;
      const totalA = aScore + aSweep;
      setBoard(swept);
      setPlayerBeans(totalP);
      setAiBeans(totalA);

      const won = totalP >= totalA;
      setPlayerWon(won);
      const arcadePts = Math.round(
        (totalP * 8 + (won ? 140 : 40) + bestCombo * 35) * AI_META[aiLevel].mult
      );
      setFinalScore(arcadePts);
      setPhase('ended');
      setIsAnimating(false);
      setActivePit(null);

      if (won) {
        setShowFx(true);
        gameSound.victoryFanfare();
        gameSound.emitVfx('victory', 1.4, '#C6A667', isVi ? 'THẮNG Ô ĂN QUAN!' : 'VICTORY!');
      } else {
        gameSound.playFail();
      }

      const nextBest = Math.max(bestScore, arcadePts);
      setBestScore(nextBest);
      onSaveProgress?.({
        currentLevel: aiLevel === 'master' ? 3 : aiLevel === 'normal' ? 2 : 1,
        maxLevel: won ? (aiLevel === 'master' ? 3 : aiLevel === 'normal' ? 2 : 1) : 1,
        bestScore: nextBest,
        incrementPlay: true,
      });
    },
    [aiLevel, bestScore, isVi, onSaveProgress]
  );

  const ensureSideHasBeans = useCallback(
    (curBoard: PitState[], side: 'player' | 'ai', pPts: number, aPts: number) => {
      const pits = side === 'player' ? PLAYER_PITS : AI_PITS;
      const sum = pits.reduce((acc, i) => acc + curBoard[i].beans, 0);
      if (sum > 0 || isGameOverBoard(curBoard)) {
        return { board: curBoard, pPts, aPts, refilled: false };
      }
      const next = cloneBoard(curBoard);
      pits.forEach((i) => {
        next[i].beans = 1;
      });
      const nextP = side === 'player' ? Math.max(0, pPts - 5) : pPts;
      const nextA = side === 'ai' ? Math.max(0, aPts - 5) : aPts;
      return { board: next, pPts: nextP, aPts: nextA, refilled: true };
    },
    []
  );

  const executeAnimatedMove = useCallback(
    (
      curBoard: PitState[],
      pit: number,
      dir: 1 | -1,
      mover: 'player' | 'ai',
      curP: number,
      curA: number,
      curBestChain: number
    ) => {
      ensureLoudspeakerAudioSession(true);
      setIsAnimating(true);
      setSelectedPit(null);

      const sim = simulateMove(curBoard, pit, dir);
      const working = cloneBoard(curBoard);
      let stepIdx = 0;

      const runNextStep = () => {
        if (stepIdx >= sim.steps.length) {
          const nextP = mover === 'player' ? curP + sim.capturedPoints : curP;
          const nextA = mover === 'ai' ? curA + sim.capturedPoints : curA;
          const nextChain = Math.max(curBestChain, sim.chainCount);
          setPlayerBeans(nextP);
          setAiBeans(nextA);
          setMaxChain(nextChain);
          setActivePit(null);
          setCaptureFlashPit(null);

          if (sim.capturedPoints > 0) {
            setStatusMsg(
              mover === 'player'
                ? isVi
                  ? `Bạn ăn +${sim.capturedPoints} hạt${sim.chainCount > 1 ? ` (Chuỗi ×${sim.chainCount}!)` : ''}!`
                  : `You captured +${sim.capturedPoints}${sim.chainCount > 1 ? ` (Chain ×${sim.chainCount}!)` : ''}!`
                : isVi
                  ? `AI ăn +${sim.capturedPoints} hạt${sim.chainCount > 1 ? ` (Chuỗi ×${sim.chainCount})` : ''}`
                  : `AI captured +${sim.capturedPoints}`
            );
          }

          if (isGameOverBoard(sim.nextBoard)) {
            const tId = window.setTimeout(() => {
              finishMatch(sim.nextBoard, nextP, nextA, nextChain);
            }, 420);
            animTimersRef.current.push(tId);
            return;
          }

          const nextTurn: 'player' | 'ai' = mover === 'player' ? 'ai' : 'player';
          const refilled = ensureSideHasBeans(sim.nextBoard, nextTurn, nextP, nextA);
          setBoard(refilled.board);
          setPlayerBeans(refilled.pPts);
          setAiBeans(refilled.aPts);
          if (refilled.refilled) {
            setStatusMsg(
              nextTurn === 'player'
                ? isVi
                  ? 'Rải lại 5 hạt Robusta lên các ô của bạn!'
                  : 'Auto-refilled 5 Robusta beans on your row!'
                : isVi
                  ? 'AI rải lại 5 hạt để tiếp tục ván đấu.'
                  : 'AI refilled 5 beans to continue.'
            );
          }

          setTurn(nextTurn);
          setIsAnimating(false);

          if (nextTurn === 'ai') {
            const aiTimer = window.setTimeout(() => {
              const aiMove = chooseAiMove(refilled.board, aiLevel);
              if (aiMove) {
                executeAnimatedMove(
                  refilled.board,
                  aiMove.pit,
                  aiMove.dir,
                  'ai',
                  refilled.pPts,
                  refilled.aPts,
                  nextChain
                );
              } else {
                finishMatch(refilled.board, refilled.pPts, refilled.aPts, nextChain);
              }
            }, 620);
            animTimersRef.current.push(aiTimer);
          }
          return;
        }

        const st = sim.steps[stepIdx];
        stepIdx++;
        setActivePit(st.pit);

        if (st.kind === 'pickup') {
          working[st.pit].beans = 0;
          gameSound.tick();
        } else if (st.kind === 'drop') {
          working[st.pit].beans += 1;
          // Tactile ASMR roasted-bean wood clack
          gameSound.coinClink();
        } else if (st.kind === 'capture') {
          working[st.pit].beans = 0;
          working[st.pit].hasQuan = false;
          setCaptureFlashPit(st.pit);
          gameSound.comboStreakChime(Math.min(6, (st.delta || 4) >= 10 ? 5 : 2));
          if ((st.delta || 0) >= 10) {
            gameSound.emitVfx('explosion', 1.25, '#F59E0B', isVi ? 'ĂN QUAN BAZAN +10!' : 'GOLDEN QUAN!');
          }
        }
        setBoard(cloneBoard(working));

        const delay = st.kind === 'capture' ? 280 : st.kind === 'pickup' ? 160 : 95;
        const tid = window.setTimeout(runNextStep, delay);
        animTimersRef.current.push(tid);
      };

      runNextStep();
    },
    [aiLevel, ensureSideHasBeans, finishMatch, isVi]
  );

  const startNewGame = useCallback(
    (lvl?: AiLevel) => {
      ensureLoudspeakerAudioSession(true);
      clearAnimTimers();
      if (lvl) setAiLevel(lvl);
      setBoard(createInitialBoard());
      setTurn('player');
      setPlayerBeans(0);
      setAiBeans(0);
      setSelectedPit(null);
      setActivePit(null);
      setCaptureFlashPit(null);
      setIsAnimating(false);
      setMaxChain(0);
      setFinalScore(0);
      setPlayerWon(false);
      setShowFx(false);
      setClaimed(false);
      setClaimError('');
      setStatusMsg(isVi ? 'Chạm 1 ô hạt Robusta hàng dưới rồi chọn hướng rải!' : 'Tap any bottom Robusta pit and choose sowing direction!');
      setPhase('playing');
      gameSound.dojoGong();
    },
    [clearAnimTimers, isVi]
  );

  // Live capture preview for selected pit
  const selectedPreview = useMemo(() => {
    if (selectedPit === null || board[selectedPit].beans <= 0) return null;
    const leftRes = simulateMove(board, selectedPit, 1); // +1 moves left on bottom row
    const rightRes = simulateMove(board, selectedPit, -1); // -1 moves right on bottom row
    return {
      leftGain: leftRes.capturedPoints,
      rightGain: rightRes.capturedPoints,
    };
  }, [board, selectedPit]);

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      await onPlayReal(useExtra, finalScore);
      setClaimed(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này' : 'Failed to claim reward'));
    } finally {
      setClaiming(false);
    }
  };

  const renderBeanDots = (count: number, isQuan: boolean) => {
    const visible = Math.min(count, 14);
    return (
      <div className="flex flex-wrap items-center justify-center gap-0.5 max-w-[68px] mx-auto">
        {isQuan && (
          <span
            title={isVi ? 'Quan Đá Bazan Vàng (10 điểm)' : 'Golden Basalt Quan (10 pts)'}
            className="w-6 h-4 sm:w-7 sm:h-5 rounded-full bg-gradient-to-br from-[#FDE68A] via-[#C6A667] to-[#854D0E] border border-[#FEF08A] shadow-[0_2px_8px_rgba(245,158,11,0.6)] inline-flex items-center justify-center text-[9px] font-black text-[#291404]"
          >
            10
          </span>
        )}
        {Array.from({ length: visible }).map((_, i) => (
          <span
            key={i}
            className="w-2.5 h-1.5 sm:w-3 sm:h-2 rounded-full bg-gradient-to-br from-[#92400E] via-[#5C2607] to-[#280F02] border border-[#D97706]/50 shadow-sm inline-block"
          />
        ))}
        {count > 14 && (
          <span className="text-[9px] font-mono text-[#FDE68A] font-bold">+{count - 14}</span>
        )}
      </div>
    );
  };

  const qualified = finalScore >= minScoreToWin;

  return (
    <div className="w-full max-w-[720px] mx-auto flex flex-col gap-3 select-none">
      {/* Top Scoreboard HUD */}
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#102218] border border-[#C6A667]/25 px-3 py-2.5 text-white">
        <div className="flex flex-col">
          <span className="text-[11px] text-white/65">{isVi ? 'Kho Hạt Bạn' : 'Your Beans'}</span>
          <span className="font-mono text-xl font-black text-[#FDE68A] tabular-nums">{playerBeans}</span>
        </div>
        <div className="flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-semibold text-emerald-300">
            {phase === 'playing'
              ? turn === 'player'
                ? isVi ? 'Lượt của Bạn' : 'Your Turn'
                : isVi ? 'AI đang tính...' : 'AI Thinking...'
              : AI_META[aiLevel][isVi ? 'labelVi' : 'labelEn']}
          </span>
          <span className="text-[11px] text-white/60 tabular-nums">
            {isVi ? `Kỷ lục: ${bestScore}` : `Best: ${bestScore}`}
          </span>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[11px] text-white/65">{isVi ? 'Kho Hạt AI' : 'AI Beans'}</span>
          <span className="font-mono text-xl font-black text-rose-300 tabular-nums">{aiBeans}</span>
        </div>
      </div>

      {/* Main Carved Wooden Highland Board */}
      <div className="relative rounded-2xl border border-[#C6A667]/35 bg-gradient-to-b from-[#2B1B12] via-[#21130C] to-[#160D08] p-3 sm:p-4 shadow-2xl overflow-hidden min-h-[340px] flex flex-col justify-between gap-3">
        <FireworksOverlay active={showFx} />

        {/* Status Message Line */}
        <div className="text-center text-xs font-medium text-[#FDE68A]/90 min-h-[18px]">
          {statusMsg || (isVi ? 'Ô Ăn Quan Cao Nguyên · Hạt Robusta & Đá Bazan Vàng' : 'Highland Mancala · Robusta Beans & Golden Quan')}
        </div>

        {/* 12-Pit Board Grid: [Left Quan] + [5x2 Dan Pits] + [Right Quan] */}
        <div className="grid grid-cols-[64px_1fr_64px] sm:grid-cols-[84px_1fr_84px] gap-2 items-stretch">
          {/* Left Quan (Index 0) */}
          <div
            className={`rounded-l-full rounded-r-xl border-2 flex flex-col items-center justify-center p-2 transition-all ${
              captureFlashPit === 0
                ? 'border-[#FDE047] bg-[#F59E0B]/30 scale-105'
                : activePit === 0
                  ? 'border-[#FDE68A] bg-[#C6A667]/25'
                  : 'border-[#C6A667]/40 bg-[#140B06]/80'
            }`}
          >
            <span className="text-[10px] font-bold text-[#C6A667] mb-1">{isVi ? 'QUAN' : 'QUAN'}</span>
            {renderBeanDots(board[0].beans, board[0].hasQuan)}
            <span className="mt-1.5 font-mono text-xs font-black text-white tabular-nums">
              {pitValue(board[0])}
            </span>
          </div>

          {/* Center 2 Rows x 5 Dân Pits */}
          <div className="flex flex-col gap-2">
            {/* Top Row: AI Pits (1..5 left to right) */}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {AI_PITS.map((pitIdx) => {
                const p = board[pitIdx];
                return (
                  <div
                    key={pitIdx}
                    className={`min-h-[76px] sm:min-h-[86px] rounded-xl border flex flex-col items-center justify-between p-1.5 transition-all ${
                      captureFlashPit === pitIdx
                        ? 'border-rose-400 bg-rose-500/25 scale-105'
                        : activePit === pitIdx
                          ? 'border-[#FDE68A] bg-[#C6A667]/25'
                          : 'border-white/12 bg-[#140B06]/70'
                    }`}
                  >
                    <span className="text-[10px] text-rose-200/60 font-mono">AI</span>
                    {renderBeanDots(p.beans, false)}
                    <span className="font-mono text-xs font-bold text-white/90 tabular-nums">{p.beans}</span>
                  </div>
                );
              })}
            </div>

            {/* Bottom Row: Player Pits (11..7 left to right) */}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {PLAYER_PITS.map((pitIdx) => {
                const p = board[pitIdx];
                const canTap = phase === 'playing' && turn === 'player' && !isAnimating && p.beans > 0;
                const isSelected = selectedPit === pitIdx;
                return (
                  <button
                    key={pitIdx}
                    type="button"
                    disabled={!canTap}
                    onClick={() => {
                      if (!canTap) return;
                      ensureLoudspeakerAudioSession(true);
                      gameSound.tick();
                      setSelectedPit(isSelected ? null : pitIdx);
                    }}
                    className={`min-h-[82px] sm:min-h-[92px] rounded-xl border-2 flex flex-col items-center justify-between p-1.5 transition-all cursor-pointer disabled:cursor-default ${
                      captureFlashPit === pitIdx
                        ? 'border-[#FDE047] bg-[#F59E0B]/30 scale-105'
                        : isSelected
                          ? 'border-[#FDE047] bg-[#00552B]/65 shadow-[0_0_16px_rgba(253,224,71,0.35)] -translate-y-0.5'
                          : activePit === pitIdx
                            ? 'border-[#C6A667] bg-[#C6A667]/20'
                            : canTap
                              ? 'border-[#C6A667]/35 bg-[#0A2618]/70 hover:border-[#FDE68A] active:scale-95'
                              : 'border-white/10 bg-[#140B06]/50 opacity-60'
                    }`}
                  >
                    <span className="text-[10px] text-emerald-300/80 font-semibold">
                      {isSelected ? (isVi ? 'ĐÃ CHỌN' : 'PICKED') : isVi ? 'BẠN' : 'YOU'}
                    </span>
                    {renderBeanDots(p.beans, false)}
                    <span className="font-mono text-xs font-black text-[#FDE68A] tabular-nums">{p.beans}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Quan (Index 6) */}
          <div
            className={`rounded-r-full rounded-l-xl border-2 flex flex-col items-center justify-center p-2 transition-all ${
              captureFlashPit === 6
                ? 'border-[#FDE047] bg-[#F59E0B]/30 scale-105'
                : activePit === 6
                  ? 'border-[#FDE68A] bg-[#C6A667]/25'
                  : 'border-[#C6A667]/40 bg-[#140B06]/80'
            }`}
          >
            <span className="text-[10px] font-bold text-[#C6A667] mb-1">{isVi ? 'QUAN' : 'QUAN'}</span>
            {renderBeanDots(board[6].beans, board[6].hasQuan)}
            <span className="mt-1.5 font-mono text-xs font-black text-white tabular-nums">
              {pitValue(board[6])}
            </span>
          </div>
        </div>

        {/* One-Hand Direction Action Strip */}
        <div className="min-h-[48px] flex items-center justify-center gap-2.5">
          {phase === 'playing' && turn === 'player' && !isAnimating && selectedPit !== null ? (
            <>
              <button
                type="button"
                onClick={() => executeAnimatedMove(board, selectedPit, 1, 'player', playerBeans, aiBeans, maxChain)}
                className="flex-1 max-w-[200px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#111111] font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shadow-lg active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>
                  {isVi ? 'Rải Trái' : 'Sow Left'}
                  {selectedPreview && selectedPreview.leftGain > 0 ? ` (+${selectedPreview.leftGain})` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => executeAnimatedMove(board, selectedPit, -1, 'player', playerBeans, aiBeans, maxChain)}
                className="flex-1 max-w-[200px] py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white border border-[#C6A667]/40 font-black text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 shadow-lg active:scale-95 cursor-pointer"
              >
                <span>
                  {isVi ? 'Rải Phải' : 'Sow Right'}
                  {selectedPreview && selectedPreview.rightGain > 0 ? ` (+${selectedPreview.rightGain})` : ''}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <p className="text-xs text-white/60 text-center">
              {phase === 'playing'
                ? turn === 'player'
                  ? isVi ? 'Chạm vào 1 ô hàng dưới để xem nước ăn chuỗi và rải hạt' : 'Tap any bottom pit to preview captures and sow'
                  : isVi ? 'Đối thủ AI đang rải hạt Robusta...' : 'AI opponent is sowing beans...'
                : ''}
            </p>
          )}
        </div>

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 bg-[#0A1610]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <h4 className="text-xl sm:text-2xl font-black text-[#FDE68A]">
              {isVi ? 'ROAR Ô Ăn Quan Cao Nguyên' : 'ROAR Highland Mancala'}
            </h4>
            <p className="mt-1.5 text-xs text-white/75 max-w-md leading-relaxed">
              {isVi
                ? 'Rải hạt Robusta qua 10 ô dân & 2 ô Quan Đá Bazan Vàng (10 điểm). Ăn chuỗi liên hoàn khi gặp ô trống trước ô có hạt!'
                : 'Sow roasted Robusta beans across 10 village pits & 2 Golden Basalt Quan stones (10 pts each). Chain-capture empty-to-full pits!'}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 w-full max-w-md">
              {(['easy', 'normal', 'master'] as AiLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setAiLevel(lvl)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    aiLevel === lvl
                      ? 'border-[#FDE68A] bg-[#00552B] text-white shadow-md'
                      : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs font-bold">{AI_META[lvl][isVi ? 'labelVi' : 'labelEn']}</div>
                  <div className="text-[10px] opacity-75 mt-0.5">×{AI_META[lvl].mult}</div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => startNewGame()}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer active:scale-95"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Bắt đầu ván đấu' : 'Start Match'}
            </button>
          </div>
        )}

        {/* Match End Overlay */}
        {phase === 'ended' && (
          <div className="absolute inset-0 z-20 bg-[#07150E]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${playerWon ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {playerWon
                ? isVi ? 'CHIẾN THẮNG Ô ĂN QUAN!' : 'MANCALA VICTORY!'
                : isVi ? 'KẾT THÚC VÁN ĐẤU' : 'MATCH COMPLETE'}
            </h4>
            <div className="mt-1 font-mono text-3xl font-black text-white tabular-nums">
              {finalScore} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {isVi
                ? `Tỷ số hạt: Bạn ${playerBeans} – ${aiBeans} AI · Chuỗi ăn tối đa ×${maxChain}`
                : `Final Beans: You ${playerBeans} – ${aiBeans} AI · Max Chain ×${maxChain}`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => startNewGame()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {isVi ? 'Đấu ván mới' : 'Play Again'}
              </button>
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost} điểm` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={() => rewards.length && onDemoResult(rewards[0])}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(['easy', 'normal', 'master'] as AiLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => startNewGame(lvl)}
              className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                aiLevel === lvl
                  ? 'bg-[#00552B] text-white border border-[#C6A667]/50'
                  : 'bg-[#0E1E16] text-white/70 border border-white/10 hover:text-white'
              }`}
            >
              {lvl === 'easy' ? (isVi ? 'Dễ' : 'Easy') : lvl === 'normal' ? (isVi ? 'Vừa' : 'Normal') : (isVi ? 'Cao Thủ' : 'Master')}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => startNewGame()}
          className="px-3.5 py-2 rounded-lg bg-[#0E1E16] hover:bg-[#163024] border border-[#C6A667]/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#C6A667]" />
          {isVi ? 'Chơi lại' : 'Restart'}
        </button>
      </div>
    </div>
  );
};
