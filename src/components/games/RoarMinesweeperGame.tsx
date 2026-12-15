import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bomb, Flag, Gift, Pickaxe, Play, RotateCcw, ShieldCheck, Sparkles, Timer, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarMinesweeperGameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; stateJson?: any }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type DiffKey = 'easy' | 'medium' | 'hard';

interface DiffSpec {
  rows: number;
  cols: number;
  mines: number;
  baseWinScore: number;
  labelVi: string;
  labelEn: string;
}

const DIFFS: Record<DiffKey, DiffSpec> = {
  easy: { rows: 9, cols: 9, mines: 10, baseWinScore: 420, labelVi: 'Dễ 9×9', labelEn: 'Easy 9×9' },
  medium: { rows: 11, cols: 11, mines: 18, baseWinScore: 680, labelVi: 'Vừa 11×11', labelEn: 'Medium 11×11' },
  hard: { rows: 12, cols: 12, mines: 24, baseWinScore: 980, labelVi: 'Khó 12×12', labelEn: 'Hard 12×12' },
};

interface Cell {
  r: number;
  c: number;
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
  exploded?: boolean;
}

const NUM_COLORS: Record<number, string> = {
  1: 'text-[#0D6E48]',
  2: 'text-[#1D4ED8]',
  3: 'text-[#C2410C]',
  4: 'text-[#6D28D9]',
  5: 'text-[#991B1B]',
  6: 'text-[#0F766E]',
  7: 'text-[#1F2937]',
  8: 'text-[#78350F]',
};

function createEmptyBoard(rows: number, cols: number): Cell[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => ({
      r,
      c,
      mine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    }))
  );
}

function getNeighbors(r: number, c: number, rows: number, cols: number): Array<[number, number]> {
  const res: Array<[number, number]> = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) res.push([nr, nc]);
    }
  }
  return res;
}

function populateMines(board: Cell[][], safeR: number, safeC: number, mineCount: number): Cell[][] {
  const rows = board.length;
  const cols = board[0].length;
  const next = board.map((row) => row.map((cell) => ({ ...cell })));
  const candidates: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      candidates.push([r, c]);
    }
  }
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }
  const placed = Math.min(mineCount, candidates.length);
  for (let i = 0; i < placed; i++) {
    const [mr, mc] = candidates[i];
    next[mr][mc].mine = true;
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (next[r][c].mine) continue;
      let count = 0;
      for (const [nr, nc] of getNeighbors(r, c, rows, cols)) {
        if (next[nr][nc].mine) count += 1;
      }
      next[r][c].adjacent = count;
    }
  }
  return next;
}

function floodReveal(board: Cell[][], startR: number, startC: number): number {
  const rows = board.length;
  const cols = board[0].length;
  const queue: Array<[number, number]> = [[startR, startC]];
  let revealedCount = 0;
  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const cell = board[r][c];
    if (cell.revealed || cell.flagged) continue;
    cell.revealed = true;
    revealedCount += 1;
    if (!cell.mine && cell.adjacent === 0) {
      for (const [nr, nc] of getNeighbors(r, c, rows, cols)) {
        const nb = board[nr][nc];
        if (!nb.revealed && !nb.flagged && !nb.mine) {
          queue.push([nr, nc]);
        }
      }
    }
  }
  return revealedCount;
}

export const RoarMinesweeperGame: React.FC<RoarMinesweeperGameProps> = ({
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
  const isVi = lang === 'vi';
  const minScoreToWin = Number(config?.min_score_to_win || 300);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const [diff, setDiff] = useState<DiffKey>('easy');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [board, setBoard] = useState<Cell[][]>(() => createEmptyBoard(DIFFS.easy.rows, DIFFS.easy.cols));
  const [minesGenerated, setMinesGenerated] = useState(false);
  const [mode, setMode] = useState<'dig' | 'flag'>('dig');
  const [seconds, setSeconds] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [winsCount, setWinsCount] = useState(Number(savedProgress?.max_level || 0));
  const [shakeBoard, setShakeBoard] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimedResult, setClaimedResult] = useState<{ won: boolean; text: string } | null>(null);
  const timerRef = useRef<number | null>(null);

  const spec = DIFFS[diff];

  useEffect(() => {
    if (phase === 'playing' && minesGenerated) {
      timerRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [phase, minesGenerated]);

  const stats = useMemo(() => {
    let flagged = 0;
    let revealedSafe = 0;
    const totalSafe = spec.rows * spec.cols - spec.mines;
    for (const row of board) {
      for (const cell of row) {
        if (cell.flagged) flagged += 1;
        if (cell.revealed && !cell.mine) revealedSafe += 1;
      }
    }
    return {
      flagged,
      minesLeft: spec.mines - flagged,
      revealedSafe,
      totalSafe,
      progressPct: totalSafe > 0 ? Math.round((revealedSafe / totalSafe) * 100) : 0,
    };
  }, [board, spec]);

  const startNewGame = useCallback(
    (nextDiff: DiffKey = diff) => {
      const s = DIFFS[nextDiff];
      setDiff(nextDiff);
      setBoard(createEmptyBoard(s.rows, s.cols));
      setMinesGenerated(false);
      setMode('dig');
      setSeconds(0);
      setScore(0);
      setPhase('playing');
      setShowFireworks(false);
      setClaimedResult(null);
      gameSound.playClick();
    },
    [diff]
  );

  const finalizeRound = useCallback(
    (won: boolean, finalScore: number) => {
      setScore(finalScore);
      setPhase(won ? 'won' : 'lost');
      const nextBest = Math.max(bestScore, finalScore);
      const nextWins = won ? winsCount + 1 : winsCount;
      setBestScore(nextBest);
      if (won) {
        setWinsCount(nextWins);
        setShowFireworks(true);
        gameSound.victoryFanfare();
      } else {
        setShakeBoard(true);
        window.setTimeout(() => setShakeBoard(false), 450);
        gameSound.blockBombBlast();
      }
      onSaveProgress?.({
        currentLevel: nextWins,
        maxLevel: nextWins,
        bestScore: nextBest,
        stateJson: { diff, won, lastScore: finalScore },
      });
    },
    [bestScore, diff, onSaveProgress, winsCount]
  );

  const toggleFlag = useCallback(
    (r: number, c: number) => {
      if (phase !== 'playing') return;
      setBoard((prev) => {
        const cell = prev[r]?.[c];
        if (!cell || cell.revealed) return prev;
        const next = prev.map((row) => row.map((item) => ({ ...item })));
        next[r][c].flagged = !next[r][c].flagged;
        return next;
      });
      gameSound.tick();
    },
    [phase]
  );

  const revealCell = useCallback(
    (r: number, c: number) => {
      if (phase !== 'playing') return;

      let working = board.map((row) => row.map((item) => ({ ...item })));
      let generatedNow = minesGenerated;
      if (!generatedNow) {
        working = populateMines(working, r, c, spec.mines);
        setMinesGenerated(true);
        generatedNow = true;
      }

      const target = working[r][c];
      if (target.flagged) return;

      // Chord reveal when clicking an already revealed numbered cell
      if (target.revealed) {
        if (target.adjacent <= 0) return;
        const nbs = getNeighbors(r, c, spec.rows, spec.cols);
        const adjFlags = nbs.filter(([nr, nc]) => working[nr][nc].flagged).length;
        if (adjFlags !== target.adjacent) return;

        let hitMine = false;
        let openedAny = false;
        for (const [nr, nc] of nbs) {
          const nb = working[nr][nc];
          if (nb.revealed || nb.flagged) continue;
          if (nb.mine) {
            nb.revealed = true;
            nb.exploded = true;
            hitMine = true;
          } else {
            const count = floodReveal(working, nr, nc);
            if (count > 0) openedAny = true;
          }
        }
        if (hitMine) {
          for (const row of working) {
            for (const cell of row) {
              if (cell.mine) cell.revealed = true;
            }
          }
          setBoard(working);
          let safeOpened = 0;
          for (const row of working) {
            for (const cell of row) {
              if (cell.revealed && !cell.mine) safeOpened += 1;
            }
          }
          const partialScore = Math.round((safeOpened / Math.max(1, spec.rows * spec.cols - spec.mines)) * 260);
          finalizeRound(false, partialScore);
          return;
        }
        if (!openedAny) return;
      } else if (target.mine) {
        target.revealed = true;
        target.exploded = true;
        for (const row of working) {
          for (const cell of row) {
            if (cell.mine) cell.revealed = true;
          }
        }
        setBoard(working);
        let safeOpened = 0;
        for (const row of working) {
          for (const cell of row) {
            if (cell.revealed && !cell.mine) safeOpened += 1;
          }
        }
        const partialScore = Math.round((safeOpened / Math.max(1, spec.rows * spec.cols - spec.mines)) * 260);
        finalizeRound(false, partialScore);
        return;
      } else {
        floodReveal(working, r, c);
      }

      let safeOpened = 0;
      const totalSafe = spec.rows * spec.cols - spec.mines;
      for (const row of working) {
        for (const cell of row) {
          if (cell.revealed && !cell.mine) safeOpened += 1;
        }
      }

      const liveScore = Math.round((safeOpened / Math.max(1, totalSafe)) * 280);
      setScore(liveScore);

      if (safeOpened >= totalSafe) {
        for (const row of working) {
          for (const cell of row) {
            if (cell.mine) cell.flagged = true;
          }
        }
        setBoard(working);
        const speedBonus = Math.max(40, 320 - seconds * 2);
        const finalScore = spec.baseWinScore + speedBonus;
        finalizeRound(true, finalScore);
      } else {
        setBoard(working);
        gameSound.blockSnap();
      }
    },
    [board, finalizeRound, minesGenerated, phase, seconds, spec]
  );

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'playing') return;
    const cell = board[r][c];
    if (mode === 'flag' && !cell.revealed) {
      toggleFlag(r, c);
    } else {
      revealCell(r, c);
    }
  };

  const handleClaimReward = async () => {
    if (claiming) return;
    const finalScore = Math.max(score, phase === 'won' ? minScoreToWin : score);
    if (!isSignedIn) {
      if (rewards.length > 0 && finalScore >= minScoreToWin) {
        const picked = rewards[Math.floor(Math.random() * rewards.length)];
        onDemoResult(picked);
      } else {
        onRequireLogin();
      }
      return;
    }
    const useExtra = remainingFreeToday <= 0;
    if (useExtra && userPoints < extraCost) {
      setClaimedResult({
        won: false,
        text: isVi
          ? `Bạn cần ${extraCost} điểm ROAR để nhận thưởng thêm lượt hôm nay.`
          : `You need ${extraCost} ROAR points for an extra reward play today.`,
      });
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, finalScore);
      if (res?.won) {
        setClaimedResult({
          won: true,
          text: isVi
            ? `Đã nhận quà: ${res.reward?.label_vi || 'Điểm thưởng ROAR'}!`
            : `Reward claimed: ${res.reward?.label_en || 'ROAR Reward'}!`,
        });
      } else {
        setClaimedResult({
          won: false,
          text: isVi
            ? `Cần tối thiểu ${minScoreToWin} điểm (gỡ sạch mìn) để mở khóa quà.`
            : `Reach ${minScoreToWin} points (clear the field) to unlock rewards.`,
        });
      }
    } finally {
      setClaiming(false);
    }
  };

  const formatTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0A261B] via-[#071D15] to-[#05140E] p-4 sm:p-6 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Top Header & Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
            {isVi ? 'TRÍ TUỆ CAO NGUYÊN · MINESWEEPER PRO' : 'HIGHLAND LOGIC · MINESWEEPER PRO'}
          </div>
          <h3 className="mt-0.5 text-lg sm:text-xl font-black tracking-tight text-white">
            {isVi ? 'ROAR Dò Mìn Cao Nguyên' : 'ROAR Highland Minesweeper'}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl bg-white/5 p-1 border border-white/10">
          {(Object.keys(DIFFS) as DiffKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => startNewGame(key)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                diff === key
                  ? 'bg-[#C6A667] text-[#071D15] shadow'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              {isVi ? DIFFS[key].labelVi : DIFFS[key].labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Live Telemetry Bar */}
      <div className="mt-3.5 grid grid-cols-4 gap-2 text-center">
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/60">
            <Bomb className="w-3 h-3 text-[#F59E0B]" />
            {isVi ? 'Mìn còn' : 'Mines'}
          </div>
          <div className="mt-0.5 text-base font-black tabular-nums text-[#FDE68A]">{stats.minesLeft}</div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/60">
            <Timer className="w-3 h-3 text-emerald-300" />
            {isVi ? 'Thời gian' : 'Time'}
          </div>
          <div className="mt-0.5 text-base font-black tabular-nums text-white">{formatTime(seconds)}</div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/60">
            <ShieldCheck className="w-3 h-3 text-sky-300" />
            {isVi ? 'Tiến độ' : 'Clear'}
          </div>
          <div className="mt-0.5 text-base font-black tabular-nums text-emerald-300">{stats.progressPct}%</div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-white/60">
            <Trophy className="w-3 h-3 text-[#C6A667]" />
            {isVi ? 'Kỷ lục' : 'Best'}
          </div>
          <div className="mt-0.5 text-base font-black tabular-nums text-[#E6C987]">{bestScore}</div>
        </div>
      </div>

      {/* Tool Controls: Dig / Flag + Restart */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('dig');
              gameSound.tick();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
              mode === 'dig'
                ? 'bg-emerald-500 text-[#05140E] shadow-lg shadow-emerald-500/25'
                : 'bg-white/10 text-white/80 hover:bg-white/15'
            }`}
          >
            <Pickaxe className="w-4 h-4" />
            {isVi ? 'Chế độ Mở Ô' : 'Dig Mode'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('flag');
              gameSound.tick();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
              mode === 'flag'
                ? 'bg-[#C6A667] text-[#05140E] shadow-lg shadow-[#C6A667]/25'
                : 'bg-white/10 text-white/80 hover:bg-white/15'
            }`}
          >
            <Flag className="w-4 h-4" />
            {isVi ? 'Cắm Cờ Mìn' : 'Flag Mine'}
          </button>
        </div>

        <button
          type="button"
          onClick={() => startNewGame(diff)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white/90 hover:bg-white/15 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {isVi ? 'Ván mới' : 'New Field'}
        </button>
      </div>

      {/* Minefield Grid */}
      <div className="relative mt-4 flex justify-center">
        <div
          className={`w-full max-w-[440px] rounded-2xl border border-[#C6A667]/35 bg-[#122E23] p-2 sm:p-2.5 shadow-inner transition-transform ${
            shakeBoard ? 'translate-x-1' : ''
          }`}
        >
          <div
            className="grid gap-1 select-none"
            style={{ gridTemplateColumns: `repeat(${spec.cols}, minmax(0, 1fr))` }}
          >
            {board.map((row) =>
              row.map((cell) => {
                const key = `${cell.r}-${cell.c}`;
                if (!cell.revealed) {
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleCellClick(cell.r, cell.c)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        toggleFlag(cell.r, cell.c);
                      }}
                      disabled={phase !== 'playing'}
                      aria-label={`Cell ${cell.r + 1}-${cell.c + 1}`}
                      className={`aspect-square rounded-md sm:rounded-lg flex items-center justify-center font-black transition active:scale-95 ${
                        cell.flagged
                          ? 'bg-gradient-to-b from-[#E3C685] to-[#B59048] text-[#0A261B] shadow-sm border border-[#F5E0AC]/60'
                          : 'bg-gradient-to-b from-[#1D5942] to-[#113A2A] hover:from-[#246C51] hover:to-[#164A36] border border-[#348564]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]'
                      }`}
                    >
                      {cell.flagged ? <Flag className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" /> : null}
                    </button>
                  );
                }

                if (cell.mine) {
                  return (
                    <div
                      key={key}
                      className={`aspect-square rounded-md sm:rounded-lg flex items-center justify-center border ${
                        cell.exploded
                          ? 'bg-rose-600 border-rose-300 text-white shadow-lg shadow-rose-600/40'
                          : 'bg-[#3C1C1C] border-rose-500/40 text-rose-200'
                      }`}
                    >
                      <Bomb className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>
                  );
                }

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => revealCell(cell.r, cell.c)}
                    className={`aspect-square rounded-md sm:rounded-lg flex items-center justify-center font-black text-xs sm:text-sm bg-[#F5F1E8] border border-[#DED5C4] shadow-inner ${
                      cell.adjacent > 0 ? NUM_COLORS[cell.adjacent] || 'text-slate-800' : ''
                    }`}
                  >
                    {cell.adjacent > 0 ? cell.adjacent : ''}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-[#04110C]/82 backdrop-blur-sm p-5">
            <div className="max-w-xs text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C6A667]/20 border border-[#C6A667]/40 text-[#E6C987]">
                <Bomb className="w-7 h-7" />
              </div>
              <h4 className="text-lg font-black text-white">
                {isVi ? 'Giải Phóng Đồi Cà Phê!' : 'Clear the Highland Field!'}
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                {isVi
                  ? 'Cú chạm đầu tiên luôn an toàn 100%. Chạm ô số đã đủ cờ để mở nhanh xung quanh. Chuột phải hoặc bật Cờ để đánh dấu mìn.'
                  : 'Your first tap is always 100% safe. Tap a satisfied number to chord-reveal neighbors. Right-click or use Flag mode to mark mines.'}
              </p>
              <button
                type="button"
                onClick={() => startNewGame(diff)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#C6A667] px-5 py-2.5 text-sm font-black text-[#071D15] shadow-lg hover:bg-[#D8B978] transition"
              >
                <Play className="w-4 h-4 fill-current" />
                {isVi ? 'Bắt đầu dò mìn' : 'Start Sweeping'}
              </button>
            </div>
          </div>
        )}

        {/* Win / Loss Overlay */}
        {(phase === 'won' || phase === 'lost') && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-[#04110C]/85 backdrop-blur-sm p-4">
            <div className="w-full max-w-xs rounded-2xl border border-[#C6A667]/40 bg-[#0A261B] p-5 text-center shadow-2xl">
              <div
                className={`mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl ${
                  phase === 'won' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {phase === 'won' ? <Trophy className="w-6 h-6" /> : <Bomb className="w-6 h-6" />}
              </div>
              <h4 className="text-lg font-black text-white">
                {phase === 'won'
                  ? isVi
                    ? 'Phá Đảo Bãi Mìn!'
                    : 'Field Cleared!'
                  : isVi
                  ? 'Chạm Mìn Rồi!'
                  : 'Boom! Hit a Mine'}
              </h4>
              <p className="mt-1 text-xs text-white/75">
                {isVi
                  ? `Điểm: ${score} · Thời gian: ${formatTime(seconds)} · Đã mở ${stats.progressPct}%`
                  : `Score: ${score} · Time: ${formatTime(seconds)} · Cleared ${stats.progressPct}%`}
              </p>

              {claimedResult && (
                <div
                  className={`mt-3 rounded-xl px-3 py-2 text-xs font-bold ${
                    claimedResult.won ? 'bg-emerald-500/20 text-emerald-200' : 'bg-amber-500/20 text-amber-200'
                  }`}
                >
                  {claimedResult.text}
                </div>
              )}

              <div className="mt-4 flex flex-col gap-2">
                {phase === 'won' && !claimedResult?.won && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={handleClaimReward}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#E6C987] px-4 py-2.5 text-xs font-black text-[#071D15] shadow-lg hover:brightness-105 disabled:opacity-60 transition"
                  >
                    <Gift className="w-4 h-4" />
                    {claiming
                      ? isVi
                        ? 'Đang mở quà...'
                        : 'Claiming...'
                      : remainingFreeToday > 0
                      ? isVi
                        ? `Nhận Quà ROAR (Còn ${remainingFreeToday} lượt free)`
                        : `Claim Reward (${remainingFreeToday} free left)`
                      : isVi
                      ? `Đổi ${extraCost} điểm nhận quà`
                      : `Use ${extraCost} pts to claim`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startNewGame(diff)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
                >
                  <Sparkles className="w-4 h-4" />
                  {isVi ? 'Chơi ván mới' : 'Play Again'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tip Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/60">
        <span>
          {isVi
            ? 'Mẹo: Chạm vào ô số đã cắm đủ cờ để mở nhanh các ô lân cận.'
            : 'Tip: Tap a number with matching flags around it for instant chord reveal.'}
        </span>
        <span className="font-semibold text-[#E6C987]">
          {isVi ? `Đạt ≥ ${minScoreToWin}đ (thắng ván) để nhận quà` : `Win (${minScoreToWin}+ pts) to claim`}
        </span>
      </div>
    </div>
  );
};

export default RoarMinesweeperGame;
