import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  Clock,
  Gift,
  Hash,
  Lightbulb,
  Music,
  Play,
  RotateCcw,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar, getDifficultyTier } from './StageProgressUI';
import { gameSound } from './RoarGamesSound';

interface RoarChessGameProps {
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

const SIZE = 13;
const COL_LABELS = 'ABCDEFGHIJKLM'.split('');
// 0 empty, 1 player (dark espresso), 2 AI (cream/gold), 3 basalt coffee obstacle
type Cell = 0 | 1 | 2 | 3;

interface ChessStageConfig {
  rivalVi: string;
  rivalEn: string;
  elo: number;
  aiDepth: 1 | 2;
  defWeight: number;
  jitter: number;
  aiFirst: boolean;
  turnClockSec: number; // 0 = no clock
  undos: number;
  hints: number;
  obstacles: Array<[number, number]>;
  noteVi: string;
  noteEn: string;
}

const CHESS_STAGES: ChessStageConfig[] = [
  {
    rivalVi: 'Tân Binh Pha Phin',
    rivalEn: 'Phin Apprentice',
    elo: 800,
    aiDepth: 1,
    defWeight: 0.72,
    jitter: 190,
    aiFirst: false,
    turnClockSec: 0,
    undos: 4,
    hints: 3,
    obstacles: [],
    noteVi: 'Bàn trống · Khởi động nhẹ',
    noteEn: 'Open board · Warm-up',
  },
  {
    rivalVi: 'Nghệ Nhân Rang Xay',
    rivalEn: 'Roastery Artisan',
    elo: 960,
    aiDepth: 1,
    defWeight: 0.88,
    jitter: 110,
    aiFirst: false,
    turnClockSec: 0,
    undos: 3,
    hints: 3,
    obstacles: [],
    noteVi: 'AI chặn nước tốt hơn',
    noteEn: 'Sharper defensive blocks',
  },
  {
    rivalVi: 'Barista Espresso',
    rivalEn: 'Espresso Barista',
    elo: 1120,
    aiDepth: 1,
    defWeight: 1.0,
    jitter: 55,
    aiFirst: false,
    turnClockSec: 0,
    undos: 3,
    hints: 2,
    obstacles: [[6, 6]],
    noteVi: 'Đá Bazan chặn tâm bàn',
    noteEn: 'Center basalt stone',
  },
  {
    rivalVi: 'Chiến Thuật Sương Mù',
    rivalEn: 'Misty Tactician',
    elo: 1260,
    aiDepth: 1,
    defWeight: 1.08,
    jitter: 24,
    aiFirst: false,
    turnClockSec: 35,
    undos: 2,
    hints: 2,
    obstacles: [[4, 4], [8, 8]],
    noteVi: '2 Đá Bazan · Đồng hồ 35s',
    noteEn: '2 Stones · 35s turn clock',
  },
  {
    rivalVi: 'Quân Sư Ban Mê',
    rivalEn: 'Ban Me Strategist',
    elo: 1400,
    aiDepth: 1,
    defWeight: 1.15,
    jitter: 10,
    aiFirst: true,
    turnClockSec: 32,
    undos: 2,
    hints: 2,
    obstacles: [[3, 6], [9, 6]],
    noteVi: 'AI đi trước · Công thủ sắc',
    noteEn: 'AI moves first · Sharp play',
  },
  {
    rivalVi: 'Cao Thủ Cold Brew',
    rivalEn: 'Cold Brew Pro',
    elo: 1550,
    aiDepth: 1,
    defWeight: 1.22,
    jitter: 0,
    aiFirst: false,
    turnClockSec: 28,
    undos: 2,
    hints: 2,
    obstacles: [[4, 4], [4, 8], [8, 4], [8, 8]],
    noteVi: '4 Trụ Bazan · 28s/nước',
    noteEn: '4 Basalt Pillars · 28s/turn',
  },
  {
    rivalVi: 'Kiện Tướng Đà Lạt',
    rivalEn: 'Da Lat Master',
    elo: 1700,
    aiDepth: 2,
    defWeight: 1.18,
    jitter: 18,
    aiFirst: false,
    turnClockSec: 26,
    undos: 2,
    hints: 1,
    obstacles: [[5, 5], [7, 7]],
    noteVi: 'AI tính sâu 2 nước!',
    noteEn: '2-ply lookahead AI!',
  },
  {
    rivalVi: 'Bậc Thầy Sêrêpốk',
    rivalEn: 'Serepok Tactician',
    elo: 1820,
    aiDepth: 2,
    defWeight: 1.22,
    jitter: 8,
    aiFirst: true,
    turnClockSec: 24,
    undos: 1,
    hints: 1,
    obstacles: [[3, 3], [9, 9], [3, 9], [9, 3]],
    noteVi: 'AI đi trước + 2-ply tìm bẫy',
    noteEn: 'AI first + 2-ply fork search',
  },
  {
    rivalVi: 'Trạng Cờ Cao Nguyên',
    rivalEn: 'Highland Champion',
    elo: 1940,
    aiDepth: 2,
    defWeight: 1.26,
    jitter: 0,
    aiFirst: false,
    turnClockSec: 22,
    undos: 1,
    hints: 1,
    obstacles: [[6, 3], [6, 9], [3, 6], [9, 6]],
    noteVi: 'Tứ trụ chặn trục · 22s',
    noteEn: 'Cross pillars · 22s clock',
  },
  {
    rivalVi: 'Đại Sư Arabica',
    rivalEn: 'Arabica Grandmaster',
    elo: 2060,
    aiDepth: 2,
    defWeight: 1.3,
    jitter: 0,
    aiFirst: true,
    turnClockSec: 20,
    undos: 1,
    hints: 1,
    obstacles: [[5, 4], [7, 8], [4, 7], [8, 5]],
    noteVi: 'AI đi trước · Ép thế cờ đôi',
    noteEn: 'AI tempo · Fork attacks',
  },
  {
    rivalVi: 'Huyền Thoại Phin Vàng',
    rivalEn: 'Golden Phin Legend',
    elo: 2180,
    aiDepth: 2,
    defWeight: 1.34,
    jitter: 0,
    aiFirst: true,
    turnClockSec: 18,
    undos: 0,
    hints: 1,
    obstacles: [[4, 4], [8, 8], [4, 8], [8, 4], [6, 6]],
    noteVi: 'Không hoàn tác · 18s Blitz',
    noteEn: 'No Undo · 18s Blitz',
  },
  {
    rivalVi: 'Tối Thượng ROAR Reserve',
    rivalEn: 'ROAR Reserve Supreme',
    elo: 2350,
    aiDepth: 2,
    defWeight: 1.38,
    jitter: 0,
    aiFirst: true,
    turnClockSec: 15,
    undos: 0,
    hints: 1,
    obstacles: [[3, 6], [9, 6], [6, 3], [6, 9], [5, 5], [7, 7]],
    noteVi: 'Siêu cờ chớp 15s · Đỉnh cao',
    noteEn: '15s Super Blitz · Apex AI',
  },
];

function getChessStage(stage: number): ChessStageConfig {
  if (stage <= CHESS_STAGES.length) return CHESS_STAGES[stage - 1];
  const base = CHESS_STAGES[(stage - 1) % CHESS_STAGES.length];
  const extra = stage - CHESS_STAGES.length;
  return {
    ...base,
    rivalVi: `${base.rivalVi} +${extra}`,
    rivalEn: `${base.rivalEn} +${extra}`,
    elo: 2350 + extra * 80,
    aiDepth: 2,
    defWeight: 1.38,
    jitter: 0,
    aiFirst: true,
    turnClockSec: Math.max(12, 15 - Math.floor(extra / 2)),
    undos: 0,
    hints: 1,
  };
}

const DIRS: Array<[number, number]> = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];

function checkWin(board: Cell[][], r: number, c: number, who: Cell): Array<[number, number]> | null {
  for (const [dr, dc] of DIRS) {
    const line: Array<[number, number]> = [[r, c]];
    for (let step = 1; step < 5; step++) {
      const nr = r + dr * step;
      const nc = c + dc * step;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc] === who) line.push([nr, nc]);
      else break;
    }
    for (let step = 1; step < 5; step++) {
      const nr = r - dr * step;
      const nc = c - dc * step;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && board[nr][nc] === who) line.push([nr, nc]);
      else break;
    }
    if (line.length >= 5) return line;
  }
  return null;
}

function evaluateCell(board: Cell[][], r: number, c: number, who: Cell): number {
  let total = 0;
  let openThrees = 0;
  let fours = 0;
  for (const [dr, dc] of DIRS) {
    let count = 1;
    let openEnds = 0;
    for (const dir of [1, -1]) {
      let step = 1;
      while (step < 5) {
        const nr = r + dr * step * dir;
        const nc = c + dc * step * dir;
        if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) break;
        if (board[nr][nc] === who) {
          count++;
          step++;
        } else if (board[nr][nc] === 0) {
          openEnds++;
          break;
        } else {
          break;
        }
      }
    }
    if (count >= 5) total += 200000;
    else if (count === 4 && openEnds === 2) {
      total += 32000;
      fours++;
    } else if (count === 4 && openEnds === 1) {
      total += 5200;
      fours++;
    } else if (count === 3 && openEnds === 2) {
      total += 2800;
      openThrees++;
    } else if (count === 3 && openEnds === 1) total += 340;
    else if (count === 2 && openEnds === 2) total += 210;
    else if (count === 2 && openEnds === 1) total += 35;
    else total += 4;
  }
  // Fork bonus (double-three or four-three is unstoppable!)
  if (fours >= 2 || (fours >= 1 && openThrees >= 1)) total += 22000;
  else if (openThrees >= 2) total += 11000;
  return total;
}

function getCandidateMoves(board: Cell[][], who: Cell, defWeight: number, jitter: number): Array<{ r: number; c: number; val: number; atk: number; def: number }> {
  const opp: Cell = who === 1 ? 2 : 1;
  const list: Array<{ r: number; c: number; val: number; atk: number; def: number }> = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] !== 0) continue;
      let hasNeighbor = false;
      for (let dr = -2; dr <= 2 && !hasNeighbor; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && (board[nr][nc] === 1 || board[nr][nc] === 2)) {
            hasNeighbor = true;
            break;
          }
        }
      }
      if (!hasNeighbor) continue;
      const atk = evaluateCell(board, r, c, who);
      const def = evaluateCell(board, r, c, opp);
      const centerBonus = 14 - Math.abs(r - 6) - Math.abs(c - 6);
      list.push({
        r,
        c,
        atk,
        def,
        val: atk * 1.15 + def * defWeight + centerBonus + (jitter > 0 ? Math.random() * jitter : 0),
      });
    }
  }
  list.sort((a, b) => b.val - a.val);
  return list;
}

function pickStageMove(board: Cell[][], who: Cell, cfg: ChessStageConfig): [number, number] {
  const opp: Cell = who === 1 ? 2 : 1;
  const candidates = getCandidateMoves(board, who, cfg.defWeight, cfg.jitter);
  if (!candidates.length) {
    if (board[6][6] === 0) return [6, 6];
    return [5, 6];
  }
  // Always take immediate win or block immediate 5-in-a-row
  if (candidates[0].atk >= 180000) return [candidates[0].r, candidates[0].c];
  const urgentBlock = candidates.find((m) => m.def >= 180000);
  if (urgentBlock) return [urgentBlock.r, urgentBlock.c];

  if (cfg.aiDepth === 1) {
    return [candidates[0].r, candidates[0].c];
  }

  // 2-ply tactical lookahead: test top 7 moves and score against opponent's strongest reply
  const top = candidates.slice(0, 7);
  let bestMove = top[0];
  let bestScore = -Infinity;

  for (const m of top) {
    board[m.r][m.c] = who;
    const replies = getCandidateMoves(board, opp, 1.0, 0);
    const worstReply = replies.length ? replies[0].atk : 0;
    // Check if our move leaves a winning threat next turn
    const followUps = getCandidateMoves(board, who, 1.0, 0);
    const nextThreat = followUps.length ? followUps[0].atk : 0;
    board[m.r][m.c] = 0;

    const net = m.val + nextThreat * 0.25 - worstReply * 0.72;
    if (net > bestScore) {
      bestScore = net;
      bestMove = m;
    }
  }

  return [bestMove.r, bestMove.c];
}

function hasThreatFour(board: Cell[][], who: Cell): boolean {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (board[r][c] === 0 && evaluateCell(board, r, c, who) >= 180000) return true;
    }
  }
  return false;
}

function buildStageBoard(cfg: ChessStageConfig): Cell[][] {
  const b = Array.from({ length: SIZE }, () => Array<Cell>(SIZE).fill(0));
  for (const [r, c] of cfg.obstacles) {
    if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) b[r][c] = 3;
  }
  return b;
}

export const RoarChessGame: React.FC<RoarChessGameProps> = ({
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
  const minScore = Number(config?.min_score_to_win || 300);

  const initialStage = Math.max(1, savedProgress?.current_level || 1);
  const [stage, setStage] = useState(initialStage);
  const [maxStage, setMaxStage] = useState(() => Math.max(initialStage, savedProgress?.max_level || 1));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stage_clear' | 'lost'>('ready');
  const [board, setBoard] = useState<Cell[][]>(() => buildStageBoard(getChessStage(initialStage)));
  const [history, setHistory] = useState<Array<[number, number, Cell]>>([]);
  const [winLine, setWinLine] = useState<Array<[number, number]>>([]);
  const [loseReason, setLoseReason] = useState<'ai' | 'draw' | 'timeout'>('ai');
  const [hintCell, setHintCell] = useState<[number, number] | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [showNumbers, setShowNumbers] = useState(false);
  const [undosLeft, setUndosLeft] = useState(() => getChessStage(initialStage).undos);
  const [hintsLeft, setHintsLeft] = useState(() => getChessStage(initialStage).hints);
  const [undosUsed, setUndosUsed] = useState(0);
  const [turnSecLeft, setTurnSecLeft] = useState(() => getChessStage(initialStage).turnClockSec);
  const [score, setScore] = useState(0);
  const [clearStars, setClearStars] = useState<1 | 2 | 3>(3);
  const [clearBonus, setClearBonus] = useState(0);
  const [bestScore, setBestScore] = useState(() => Math.max(0, savedProgress?.best_score || 0));
  const [muted, setMuted] = useState(gameSound.muted);
  const [bgmOn, setBgmOn] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);
  const aiTimerRef = useRef<number | null>(null);

  const stageCfg = useMemo(() => getChessStage(stage), [stage]);
  const nextStageCfg = useMemo(() => getChessStage(stage + 1), [stage]);
  const aiThreat = useMemo(() => phase === 'playing' && !aiThinking && hasThreatFour(board, 2), [board, phase, aiThinking]);

  useEffect(() => {
    return () => {
      if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
      if (gameSound.getActiveBgmTrack() === 'chess') gameSound.stopGameBgm();
    };
  }, []);

  // Turn Shot Clock for Stage 4+
  useEffect(() => {
    if (phase !== 'playing' || aiThinking || stageCfg.turnClockSec <= 0) return;
    const iv = window.setInterval(() => {
      setTurnSecLeft((prev) => {
        if (prev <= 1) {
          setLoseReason('timeout');
          setPhase('lost');
          gameSound.gameOver();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
  }, [phase, aiThinking, stageCfg.turnClockSec]);

  const startStage = useCallback((targetStage: number, keepScore = false) => {
    if (aiTimerRef.current) window.clearTimeout(aiTimerRef.current);
    const cfg = getChessStage(targetStage);
    const fresh = buildStageBoard(cfg);
    const initHist: Array<[number, number, Cell]> = [];

    if (cfg.aiFirst) {
      const startPos: [number, number] = fresh[6][6] === 0 ? [6, 6] : [5, 6];
      fresh[startPos[0]][startPos[1]] = 2;
      initHist.push([startPos[0], startPos[1], 2]);
    }

    setStage(targetStage);
    setBoard(fresh);
    setHistory(initHist);
    setWinLine([]);
    setHintCell(null);
    setAiThinking(false);
    setUndosLeft(cfg.undos);
    setHintsLeft(cfg.hints);
    setUndosUsed(0);
    setTurnSecLeft(cfg.turnClockSec);
    if (!keepScore) setScore(0);
    setPhase('playing');
    setClaimMessage(null);
    setShowFireworks(false);
    gameSound.gomokuStone(true);
  }, []);

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'playing' || aiThinking || board[r][c] !== 0) return;

    const next = board.map((row) => [...row]);
    next[r][c] = 1;
    const nextHist: Array<[number, number, Cell]> = [...history, [r, c, 1]];
    setBoard(next);
    setHistory(nextHist);
    setHintCell(null);
    setTurnSecLeft(stageCfg.turnClockSec);
    gameSound.gomokuStone(true);

    const playerWin = checkWin(next, r, c, 1);
    if (playerWin) {
      const playerMoves = nextHist.filter((h) => h[2] === 1).length;
      const stageBonus = Math.round(200 + stage * 45 + Math.max(0, 35 - playerMoves) * 8);
      const totalScore = score + stageBonus;
      const stars: 1 | 2 | 3 = playerMoves <= 18 && undosUsed === 0 ? 3 : playerMoves <= 28 ? 2 : 1;

      setWinLine(playerWin);
      setClearBonus(stageBonus);
      setClearStars(stars);
      setScore(totalScore);
      setPhase('stage_clear');
      setShowFireworks(true);
      gameSound.victoryFanfare();

      const nextMax = Math.max(maxStage, stage + 1);
      const nextBest = Math.max(bestScore, totalScore);
      setMaxStage(nextMax);
      setBestScore(nextBest);
      onSaveProgress?.({
        currentLevel: stage + 1,
        maxLevel: nextMax,
        bestScore: nextBest,
      });
      return;
    }

    const totalOccupied = nextHist.length + stageCfg.obstacles.length;
    if (totalOccupied >= SIZE * SIZE) {
      setLoseReason('draw');
      setPhase('lost');
      return;
    }

    setAiThinking(true);
    aiTimerRef.current = window.setTimeout(() => {
      const copy = next.map((row) => [...row]);
      const [ar, ac] = pickStageMove(copy, 2, stageCfg);
      copy[ar][ac] = 2;
      const histAfterAi: Array<[number, number, Cell]> = [...nextHist, [ar, ac, 2]];
      setBoard(copy);
      setHistory(histAfterAi);
      setAiThinking(false);
      setTurnSecLeft(stageCfg.turnClockSec);
      gameSound.gomokuStone(false);

      const aiWin = checkWin(copy, ar, ac, 2);
      if (aiWin) {
        setWinLine(aiWin);
        setLoseReason('ai');
        setPhase('lost');
        gameSound.gameOver();
      } else if (histAfterAi.length + stageCfg.obstacles.length >= SIZE * SIZE) {
        setLoseReason('draw');
        setPhase('lost');
      }
    }, 240);
  };

  const handleUndo = () => {
    if (phase !== 'playing' || aiThinking || undosLeft <= 0 || history.length < 2) return;
    // Don't undo the AI opening stone on aiFirst stages
    const minHist = stageCfg.aiFirst ? 1 : 0;
    if (history.length - 2 < minHist) return;
    const trimmed = history.slice(0, -2);
    const next = buildStageBoard(stageCfg);
    for (const [r, c, who] of trimmed) next[r][c] = who;
    setBoard(next);
    setHistory(trimmed);
    setHintCell(null);
    setUndosLeft((u) => Math.max(0, u - 1));
    setUndosUsed((u) => u + 1);
    setTurnSecLeft(stageCfg.turnClockSec);
    gameSound.flip();
  };

  const handleHint = () => {
    if (phase !== 'playing' || aiThinking || hintsLeft <= 0) return;
    const copy = board.map((row) => [...row]);
    const [hr, hc] = pickStageMove(copy, 1, { ...stageCfg, aiDepth: 2, jitter: 0, defWeight: 1.25 });
    setHintCell([hr, hc]);
    setHintsLeft((h) => Math.max(0, h - 1));
    gameSound.hintChime();
  };

  const handleClaimReward = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimMessage(null);
    try {
      const res = await onPlayReal(useExtra, Math.max(score, minScore));
      if (res?.won) {
        setShowFireworks(true);
        gameSound.victoryFanfare();
      } else if (res?.error) {
        setClaimMessage(res.error);
      }
    } catch (e: any) {
      setClaimMessage(e?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Unable to claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const moveNumberMap = useMemo(() => {
    const map = new Map<string, number>();
    history.forEach(([r, c], idx) => map.set(`${r}-${c}`, idx + 1));
    return map;
  }, [history]);

  const lastMove = history[history.length - 1];
  const winSet = new Set(winLine.map(([r, c]) => `${r}-${c}`));
  const tier = getDifficultyTier(stage);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#2A1C12] via-[#3A2618] to-[#21150D] text-[#F8F5EF] border border-[#C6A667]/35 shadow-lg">
      <FireworksOverlay active={showFireworks} />

      {/* Top Café Lounge Bar */}
      <div className="px-4 py-2.5 bg-black/30 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#FDE68A]">
            <Trophy className="w-4 h-4" />
            <span className="font-mono tabular-nums">{score.toLocaleString()}</span>
            <span className="text-white/50 font-normal">/ {minScore}</span>
          </span>
          <span className="font-mono text-amber-200/90 font-semibold tabular-nums">
            ELO {stageCfg.elo}
          </span>
          {stageCfg.turnClockSec > 0 && phase === 'playing' && (
            <span className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${turnSecLeft <= 6 ? 'text-rose-400 animate-pulse' : 'text-emerald-300'}`}>
              <Clock className="w-3.5 h-3.5" />
              {turnSecLeft}s
            </span>
          )}
          {aiThreat && (
            <span className="inline-flex items-center gap-1 font-bold text-rose-300 animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5" />
              {isVi ? 'Cảnh báo 4 quân!' : '4-in-row threat!'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {score >= minScore && phase === 'playing' && (
            <button
              type="button"
              disabled={claiming}
              onClick={() => handleClaimReward(remainingFreeToday <= 0)}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 text-[#071E14] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{isVi ? 'Nhận quà' : 'Claim'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowNumbers((v) => !v)}
            title={isVi ? 'Hiện số thứ tự nước đi' : 'Toggle move numbers'}
            className={`w-8 h-7 rounded-lg border inline-flex items-center justify-center cursor-pointer ${
              showNumbers ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <Hash className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const on = gameSound.toggleGameBgm('chess');
              setBgmOn(on);
              setMuted(gameSound.muted);
            }}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer ${
              bgmOn ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Jazz Café' : 'Café Jazz'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !muted;
              setMuted(!muted);
              if (!muted) {
                gameSound.stopGameBgm();
                setBgmOn(false);
              }
            }}
            className="w-8 h-7 rounded-lg bg-white/10 border border-white/15 inline-flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="px-4 pt-2.5">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={Math.min(stage, 12)}
          progressTarget={12}
          unitLabel={isVi ? 'đại sư' : 'masters'}
          challengeNote={`${isVi ? stageCfg.rivalVi : stageCfg.rivalEn} · ${isVi ? stageCfg.noteVi : stageCfg.noteEn}`}
          isVi={isVi}
          onSelectStage={(s) => startStage(s, false)}
        />
      </div>

      {/* Wooden Goban Board */}
      <div className="px-3 pb-4 pt-1 flex flex-col items-center">
        <div className="mb-2 flex items-center justify-between w-full max-w-[440px] text-xs">
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-full bg-[#1B120B] border-2 border-[#C6A667] inline-block" />
            <span className="font-bold">{isVi ? 'Bạn (Đen Espresso)' : 'You (Espresso)'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-amber-200 truncate max-w-[190px]">
              {aiThinking
                ? isVi
                  ? 'Đối thủ đang tính...'
                  : 'Rival thinking...'
                : isVi
                ? stageCfg.rivalVi
                : stageCfg.rivalEn}
            </span>
            <span className="w-3.5 h-3.5 rounded-full bg-[#FEF3C7] border-2 border-[#B45309] inline-block shrink-0" />
          </div>
        </div>

        <div className="relative w-full max-w-[440px] aspect-square rounded-2xl p-2 sm:p-3 bg-gradient-to-br from-[#D8A86C] via-[#C69253] to-[#A67439] border-4 border-[#6B4423] shadow-2xl">
          {/* Top Coordinate Labels */}
          <div className="grid grid-cols-13 mb-0.5 pl-3.5 pr-0.5" style={{ gridTemplateColumns: `repeat(${SIZE}, minmax(0, 1fr))` }}>
            {COL_LABELS.map((ch) => (
              <span key={ch} className="text-center text-[8px] font-bold text-[#4A2D15]/75 leading-none select-none">
                {ch}
              </span>
            ))}
          </div>

          <div className="flex w-full h-[calc(100%-12px)]">
            {/* Left Row Numbers */}
            <div className="flex flex-col justify-around pr-1 select-none">
              {Array.from({ length: SIZE }, (_, idx) => (
                <span key={idx} className="text-[8px] font-bold text-[#4A2D15]/75 leading-none w-2.5 text-right">
                  {idx + 1}
                </span>
              ))}
            </div>

            {/* 13x13 Goban Grid */}
            <div
              className="grid flex-1 h-full"
              style={{ gridTemplateColumns: `repeat(${SIZE}, minmax(0, 1fr))` }}
            >
              {board.map((row, r) =>
                row.map((cell, c) => {
                  const isLast = lastMove && lastMove[0] === r && lastMove[1] === c;
                  const isWin = winSet.has(`${r}-${c}`);
                  const isHint = hintCell && hintCell[0] === r && hintCell[1] === c;
                  const isStar = ((r === 3 || r === 9) && (c === 3 || c === 9)) || (r === 6 && c === 6);
                  const moveNum = moveNumberMap.get(`${r}-${c}`);

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleCellClick(r, c)}
                      aria-label={`Row ${r + 1} Col ${COL_LABELS[c]}`}
                      className="relative flex items-center justify-center cursor-pointer group focus-visible:outline-none"
                    >
                      <span className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-[#5C3A1E]/65" />
                      <span className="pointer-events-none absolute inset-y-0 left-1/2 w-[1px] bg-[#5C3A1E]/65" />
                      {isStar && cell === 0 && (
                        <span className="pointer-events-none w-1.5 h-1.5 rounded-full bg-[#5C3A1E]/80 z-0" />
                      )}

                      {cell === 0 && phase === 'playing' && !aiThinking && (
                        <span className="pointer-events-none w-[74%] h-[74%] rounded-full bg-[#1B120B]/0 group-hover:bg-[#1B120B]/30 transition-colors z-10" />
                      )}

                      {isHint && cell === 0 && (
                        <span className="pointer-events-none absolute w-[76%] h-[76%] rounded-full border-2 border-emerald-300 bg-emerald-400/35 animate-ping z-10" />
                      )}

                      {cell === 3 && (
                        <span
                          title={isVi ? 'Đá Bazan chặn ô' : 'Basalt Obstacle'}
                          className="relative z-20 w-[82%] h-[82%] rounded-md bg-gradient-to-br from-[#57534E] via-[#292524] to-[#1C1917] border border-[#A8A29E]/55 shadow flex items-center justify-center text-[9px]"
                        >
                          🪨
                        </span>
                      )}

                      {(cell === 1 || cell === 2) && (
                        <span
                          className={`relative z-20 w-[84%] h-[84%] rounded-full shadow-md flex items-center justify-center transition-transform ${
                            cell === 1
                              ? 'bg-gradient-to-br from-[#3F2A1D] via-[#1C120B] to-[#0A0705] border border-[#C6A667]/65 text-amber-200'
                              : 'bg-gradient-to-br from-[#FFFBEB] via-[#FDE68A] to-[#D97706] border border-[#92400E]/45 text-[#451A03]'
                          } ${isWin ? 'ring-2 ring-emerald-300 scale-110' : isLast ? 'ring-2 ring-amber-300' : ''}`}
                        >
                          <span className="pointer-events-none absolute top-[15%] left-[18%] w-[24%] h-[18%] rounded-full bg-white/35" />
                          {showNumbers && moveNum && (
                            <span className="text-[7px] sm:text-[8px] font-black leading-none z-10 tabular-nums">
                              {moveNum}
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {phase === 'ready' && (
            <div className="absolute inset-0 z-30 bg-[#1B110A]/88 backdrop-blur-[2px] rounded-xl flex flex-col items-center justify-center p-5 text-center space-y-2.5">
              <Brain className="w-8 h-8 text-[#FDE68A]" />
              <div className="text-xs font-bold text-amber-300">
                {isVi
                  ? `Màn ${stage} · ${stageCfg.rivalVi} (ELO ${stageCfg.elo} · ${tier.labelVi})`
                  : `Stage ${stage} · ${stageCfg.rivalEn} (ELO ${stageCfg.elo} · ${tier.labelEn})`}
              </div>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#FDE68A]">
                {isVi ? 'ROAR Cờ Caro · Đấu Trường 12 Đại Sư' : 'ROAR Gomoku · 12-Master Ladder'}
              </h3>
              <p className="text-xs sm:text-sm text-amber-100/80 max-w-sm">
                {isVi
                  ? 'Ghép 5 quân Đen Espresso thẳng hàng để hạ từng Đại Sư ROAR! Càng lên màn cao AI càng tính sâu 2 nước, có Đá Bazan chắn ô và đồng hồ cờ chớp.'
                  : 'Connect 5 Espresso stones to defeat each ROAR Master! Higher stages add 2-ply lookahead AI, basalt obstacle stones, and turn clocks.'}
              </p>
              <button
                type="button"
                onClick={() => startStage(stage, false)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D9BA7B] text-[#111111] font-extrabold text-sm shadow-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isVi ? `Khiêu chiến Màn ${stage}` : `Challenge Stage ${stage}`}</span>
              </button>
            </div>
          )}

          {phase === 'stage_clear' && (
            <StageClearModal
              stage={stage}
              score={score}
              stars={clearStars}
              bonusText={`+${clearBonus.toLocaleString()}đ`}
              nextPreview={`${isVi ? nextStageCfg.rivalVi : nextStageCfg.rivalEn} (ELO ${nextStageCfg.elo})`}
              isVi={isVi}
              onNextStage={() => startStage(stage + 1, true)}
              onReplayStage={() => startStage(stage, false)}
            />
          )}

          {phase === 'lost' && (
            <div className="absolute inset-0 z-30 bg-[#1B110A]/90 backdrop-blur-[2px] rounded-xl flex flex-col items-center justify-center p-5 text-center space-y-3">
              <Brain className="w-9 h-9 text-rose-400" />
              <h3 className="font-serif text-2xl font-bold text-[#FDE68A]">
                {loseReason === 'timeout'
                  ? isVi
                    ? 'Hết giờ suy nghĩ nước đi!'
                    : 'Turn Clock Expired!'
                  : loseReason === 'draw'
                  ? isVi
                    ? 'Hòa cờ bất phân thắng bại!'
                    : 'Draw Match!'
                  : isVi
                  ? `${stageCfg.rivalVi} thắng ván này!`
                  : `${stageCfg.rivalEn} Won This Round!`}
              </h3>
              <p className="text-xs sm:text-sm text-amber-100/85 tabular-nums">
                {isVi ? `Điểm hiện tại: ${score.toLocaleString()}đ · Kỷ lục: ${bestScore.toLocaleString()}đ` : `Score: ${score.toLocaleString()} · Best: ${bestScore.toLocaleString()}`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => startStage(stage, false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-extrabold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isVi ? `Đấu lại Màn ${stage}` : `Rematch Stage ${stage}`}</span>
                </button>
                {score >= minScore && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaimReward(remainingFreeToday <= 0)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-[#071E14] text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>{isSignedIn ? (isVi ? 'Nhận quà thật' : 'Claim Reward') : isVi ? 'Đăng nhập' : 'Sign in'}</span>
                  </button>
                )}
              </div>
              {claimMessage && <p className="text-xs text-amber-300">{claimMessage}</p>}
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        <div className="mt-3 w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={phase !== 'playing' || undosLeft <= 0 || history.length < (stageCfg.aiFirst ? 3 : 2) || aiThinking}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>{isVi ? `Đi lại (${undosLeft})` : `Undo (${undosLeft})`}</span>
            </button>
            <button
              type="button"
              onClick={handleHint}
              disabled={phase !== 'playing' || hintsLeft <= 0 || aiThinking}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#FDE68A]" />
              <span>{isVi ? `Gợi ý (${hintsLeft})` : `Hint (${hintsLeft})`}</span>
            </button>
            <button
              type="button"
              onClick={() => startStage(stage, false)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold cursor-pointer"
              aria-label={isVi ? 'Ván mới' : 'Reset'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-white/70">
            <button
              type="button"
              onClick={() => {
                const activeRewards = rewards.filter((r) => r.active);
                if (activeRewards.length) onDemoResult(activeRewards[Math.floor(Math.random() * activeRewards.length)]);
              }}
              className="px-2.5 py-1 rounded-lg border border-white/20 text-white/80 hover:bg-white/10 cursor-pointer"
            >
              {isVi ? 'Quà Demo' : 'Demo'}
            </button>
            {isSignedIn && <span className="tabular-nums">{userPoints.toLocaleString()} pts</span>}
          </div>
        </div>
        {claimMessage && <p className="mt-1.5 text-xs text-amber-300">{claimMessage}</p>}
      </div>
    </div>
  );
};
