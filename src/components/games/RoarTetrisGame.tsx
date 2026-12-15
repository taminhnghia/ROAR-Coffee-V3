import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronsDown,
  Gift,
  Layers,
  Music,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { StageProgressBar } from './StageProgressUI';
import {
  applyJuiceShake,
  createJuiceState,
  drawChillAtmosphere,
  drawJuiceOverlay,
  getPraiseByTier,
  stepJuice,
  triggerBombExplosion,
  triggerLightning,
  triggerPraise,
} from './roarGameJuice';

interface RoarTetrisGameProps {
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

const COLS = 10;
const ROWS = 20;
const CELL = 26;
const BOARD_W = COLS * CELL;
const BOARD_H = ROWS * CELL;

type PieceKey = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

const SHAPES: Record<PieceKey, number[][]> = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0],
  ],
};

const PIECE_COLORS: Record<PieceKey, { main: string; light: string; dark: string }> = {
  I: { main: '#06B6D4', light: '#A5F3FC', dark: '#0E7490' }, // Sapphire Coldbrew
  O: { main: '#EAB308', light: '#FEF08A', dark: '#A16207' }, // Imperial Gold Arabica
  T: { main: '#A855F7', light: '#E9D5FF', dark: '#6B21A8' }, // Amethyst Gesha
  S: { main: '#10B981', light: '#A7F3D0', dark: '#047857' }, // Emerald Matcha
  Z: { main: '#EF4444', light: '#FECACA', dark: '#991B1B' }, // Ruby Cherry
  J: { main: '#3B82F6', light: '#BFDBFE', dark: '#1D4ED8' }, // Cobalt Peaberry
  L: { main: '#F97316', light: '#FED7AA', dark: '#C2410C' }, // Amber Honey
};

const ALL_KEYS: PieceKey[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

function makeBag(): PieceKey[] {
  const arr = [...ALL_KEYS];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function rotateCW(matrix: number[][]): number[][] {
  const n = matrix.length;
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => matrix[n - 1 - c][r]));
}

function createEmptyGrid(): (PieceKey | null)[][] {
  return Array.from({ length: ROWS }, () => Array<PieceKey | null>(COLS).fill(null));
}

const MiniPiecePreview: React.FC<{ piece: PieceKey | null; label: string }> = ({ piece, label }) => {
  const mat = piece ? SHAPES[piece] : null;
  const col = piece ? PIECE_COLORS[piece] : null;
  return (
    <div className="rounded-xl border border-white/10 bg-[#081A12]/90 p-2.5 text-center">
      <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-200/75">{label}</div>
      <div className="mx-auto flex h-12 w-16 items-center justify-center">
        {mat && col ? (
          <div className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${mat[0].length}, 12px)` }}>
            {mat.flatMap((row, r) =>
              row.map((v, c) => (
                <div
                  key={`${r}-${c}`}
                  className="h-3 w-3 rounded-[2px]"
                  style={
                    v
                      ? {
                          backgroundColor: col.main,
                          boxShadow: `inset 2px 2px 0 ${col.light}, inset -2px -2px 0 ${col.dark}`,
                        }
                      : undefined
                  }
                />
              ))
            )}
          </div>
        ) : (
          <span className="text-[10px] text-white/25">—</span>
        )}
      </div>
    </div>
  );
};

export const RoarTetrisGame: React.FC<RoarTetrisGameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isVi = lang === 'vi';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(BOARD_W, BOARD_H, 16));

  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => savedProgress?.best_score || 0);
  const [level, setLevel] = useState(1);
  const [lines, setLines] = useState(0);
  const [combo, setCombo] = useState(0);
  const [holdKey, setHoldKey] = useState<PieceKey | null>(null);
  const [nextQueue, setNextQueue] = useState<PieceKey[]>(['T', 'I', 'O']);
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const [claimedReward, setClaimedReward] = useState<GameRewardRecord | null>(null);
  const [claiming, setClaiming] = useState(false);

  const stRef = useRef({
    grid: createEmptyGrid(),
    bag: makeBag(),
    curKey: 'T' as PieceKey,
    curMat: SHAPES.T.map((r) => [...r]),
    curX: 3,
    curY: 0,
    hold: null as PieceKey | null,
    holdUsed: false,
    score: 0,
    lines: 0,
    level: 1,
    combo: 0,
    lastDropTime: 0,
    phase: 'title' as 'title' | 'playing' | 'gameover',
  });

  const popNextKey = () => {
    const st = stRef.current;
    if (st.bag.length < 5) st.bag.push(...makeBag());
    const next = st.bag.shift()!;
    setNextQueue(st.bag.slice(0, 3));
    return next;
  };

  const collides = (grid: (PieceKey | null)[][], mat: number[][], ox: number, oy: number) => {
    for (let r = 0; r < mat.length; r++) {
      for (let c = 0; c < mat[r].length; c++) {
        if (!mat[r][c]) continue;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && grid[ny][nx]) return true;
      }
    }
    return false;
  };

  const spawnPiece = useCallback((forcedKey?: PieceKey) => {
    const st = stRef.current;
    const key = forcedKey || popNextKey();
    const mat = SHAPES[key].map((r) => [...r]);
    const sx = Math.floor((COLS - mat[0].length) / 2);
    const sy = key === 'I' ? -1 : 0;
    st.curKey = key;
    st.curMat = mat;
    st.curX = sx;
    st.curY = sy;
    if (collides(st.grid, mat, sx, sy)) {
      st.phase = 'gameover';
      setPhase('gameover');
      const nextBest = Math.max(bestScore, st.score);
      setBestScore(nextBest);
      onSaveProgress?.({
        currentLevel: st.level,
        maxLevel: Math.max(savedProgress?.max_level || 1, st.level),
        bestScore: nextBest,
      });
      gameSound.playFail();
    }
  }, [bestScore, onSaveProgress, savedProgress?.max_level]);

  const startNewGame = useCallback(() => {
    const st = stRef.current;
    st.grid = createEmptyGrid();
    st.bag = [...makeBag(), ...makeBag()];
    st.hold = null;
    st.holdUsed = false;
    st.score = 0;
    st.lines = 0;
    st.level = 1;
    st.combo = 0;
    st.phase = 'playing';
    st.lastDropTime = performance.now();
    setHoldKey(null);
    setScore(0);
    setLines(0);
    setLevel(1);
    setCombo(0);
    setShowFireworks(false);
    setClaimedReward(null);
    setPhase('playing');
    spawnPiece();
  }, [spawnPiece]);

  const lockPiece = useCallback(() => {
    const st = stRef.current;
    for (let r = 0; r < st.curMat.length; r++) {
      for (let c = 0; c < st.curMat[r].length; c++) {
        if (!st.curMat[r][c]) continue;
        const gy = st.curY + r;
        const gx = st.curX + c;
        if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
          st.grid[gy][gx] = st.curKey;
        }
      }
    }

    // Clear full rows
    const clearedRows: number[] = [];
    for (let r = ROWS - 1; r >= 0; r--) {
      if (st.grid[r].every((cell) => cell !== null)) {
        clearedRows.push(r);
      }
    }

    if (clearedRows.length > 0) {
      const remaining = st.grid.filter((_, idx) => !clearedRows.includes(idx));
      while (remaining.length < ROWS) {
        remaining.unshift(Array<PieceKey | null>(COLS).fill(null));
      }
      st.grid = remaining;
      st.combo += 1;
      const basePts = [0, 120, 320, 620, 1200][clearedRows.length] || 1200;
      const gain = basePts * st.level + st.combo * 60;
      st.score += gain;
      st.lines += clearedRows.length;
      const nextLv = Math.floor(st.lines / 8) + 1;
      st.level = nextLv;

      setScore(st.score);
      setLines(st.lines);
      setLevel(nextLv);
      setCombo(st.combo);

      gameSound.tetrisLineClear(clearedRows.length, st.combo);
      const midY = clearedRows[0] * CELL + CELL / 2;
      if (clearedRows.length >= 4) {
        triggerLightning(juiceRef.current, 0, midY, BOARD_W, midY, '#FEF08A', true);
        triggerBombExplosion(juiceRef.current, BOARD_W / 2, midY, 'mega', '#FACC15');
        triggerPraise(juiceRef.current, 'ROAR TETRIX!!', BOARD_W / 2, midY - 12, 'lightning', `+${gain}`);
      } else {
        triggerBombExplosion(juiceRef.current, BOARD_W / 2, midY, 'medium', '#34D399');
        const pr = getPraiseByTier(Math.min(5, clearedRows.length + (st.combo >= 2 ? 1 : 0)), isVi);
        triggerPraise(juiceRef.current, pr.text, BOARD_W / 2, midY - 10, pr.tone, `+${gain}`);
      }
    } else {
      st.combo = 0;
      setCombo(0);
    }

    st.holdUsed = false;
    spawnPiece();
  }, [isVi, spawnPiece]);

  const moveX = useCallback((dx: number) => {
    const st = stRef.current;
    if (st.phase !== 'playing') return;
    if (!collides(st.grid, st.curMat, st.curX + dx, st.curY)) {
      st.curX += dx;
      gameSound.tetrisMove();
    }
  }, []);

  const rotatePiece = useCallback(() => {
    const st = stRef.current;
    if (st.phase !== 'playing') return;
    const rotated = rotateCW(st.curMat);
    // SRS-style wall kick offsets
    for (const kickX of [0, -1, 1, -2, 2]) {
      if (!collides(st.grid, rotated, st.curX + kickX, st.curY)) {
        st.curMat = rotated;
        st.curX += kickX;
        gameSound.tetrisRotate();
        return;
      }
    }
  }, []);

  const softDrop = useCallback(() => {
    const st = stRef.current;
    if (st.phase !== 'playing') return;
    if (!collides(st.grid, st.curMat, st.curX, st.curY + 1)) {
      st.curY += 1;
      st.score += 2;
      setScore(st.score);
    } else {
      lockPiece();
    }
  }, [lockPiece]);

  const hardDrop = useCallback(() => {
    const st = stRef.current;
    if (st.phase !== 'playing') return;
    let dropped = 0;
    while (!collides(st.grid, st.curMat, st.curX, st.curY + 1)) {
      st.curY += 1;
      dropped += 1;
    }
    st.score += dropped * 4;
    setScore(st.score);
    gameSound.tetrisDrop();
    juiceRef.current.shakeTrauma = Math.min(8, juiceRef.current.shakeTrauma + 4.5);
    lockPiece();
  }, [lockPiece]);

  const holdPiece = useCallback(() => {
    const st = stRef.current;
    if (st.phase !== 'playing' || st.holdUsed) return;
    st.holdUsed = true;
    const prevHold = st.hold;
    st.hold = st.curKey;
    setHoldKey(st.curKey);
    gameSound.tetrisRotate();
    if (prevHold) {
      spawnPiece(prevHold);
    } else {
      spawnPiece();
    }
  }, [spawnPiece]);

  // Keyboard Controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (stRef.current.phase !== 'playing') return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') moveX(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') moveX(1);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyX') rotatePiece();
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') softDrop();
      else if (e.code === 'Space') hardDrop();
      else if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') holdPiece();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      gameSound.stopGameBgm();
    };
  }, [hardDrop, holdPiece, moveX, rotatePiece, softDrop]);

  // 60fps Canvas Loop
  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = BOARD_W * dpr;
    canvas.height = BOARD_H * dpr;

    const drawGemCell = (x: number, y: number, key: PieceKey, alpha = 1) => {
      const col = PIECE_COLORS[key];
      const px = x * CELL;
      const py = y * CELL;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = col.main;
      ctx.beginPath();
      ctx.roundRect(px + 1, py + 1, CELL - 2, CELL - 2, 4);
      ctx.fill();

      // Top-left bevel highlight
      ctx.fillStyle = col.light;
      ctx.globalAlpha = alpha * 0.55;
      ctx.fillRect(px + 2, py + 2, CELL - 4, 3.5);
      ctx.fillRect(px + 2, py + 2, 3.5, CELL - 4);

      // Bottom-right bevel depth
      ctx.fillStyle = col.dark;
      ctx.globalAlpha = alpha * 0.65;
      ctx.fillRect(px + 2, py + CELL - 5.5, CELL - 4, 3.5);
      ctx.fillRect(px + CELL - 5.5, py + 2, 3.5, CELL - 4);

      // Center gem shine
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = alpha * 0.28;
      ctx.beginPath();
      ctx.arc(px + 8, py + 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const tick = (now: number) => {
      const st = stRef.current;
      if (st.phase === 'playing') {
        const dropInterval = Math.max(95, 760 - (st.level - 1) * 68);
        if (now - st.lastDropTime >= dropInterval) {
          st.lastDropTime = now;
          if (!collides(st.grid, st.curMat, st.curX, st.curY + 1)) {
            st.curY += 1;
          } else {
            lockPiece();
          }
        }
      }

      stepJuice(juiceRef.current, BOARD_W, BOARD_H);

      ctx.save();
      ctx.scale(dpr, dpr);
      applyJuiceShake(ctx, juiceRef.current, BOARD_W, BOARD_H);

      // Obsidian Emerald Grid Backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, BOARD_H);
      bg.addColorStop(0, '#071710');
      bg.addColorStop(1, '#040C08');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, BOARD_W, BOARD_H);

      drawChillAtmosphere(ctx, juiceRef.current, BOARD_W, BOARD_H);

      // Hairline Grid
      ctx.strokeStyle = 'rgba(198, 166, 103, 0.08)';
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c++) {
        ctx.beginPath();
        ctx.moveTo(c * CELL, 0);
        ctx.lineTo(c * CELL, BOARD_H);
        ctx.stroke();
      }
      for (let r = 1; r < ROWS; r++) {
        ctx.beginPath();
        ctx.moveTo(0, r * CELL);
        ctx.lineTo(BOARD_W, r * CELL);
        ctx.stroke();
      }

      // Placed blocks
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = st.grid[r][c];
          if (cell) drawGemCell(c, r, cell, 1);
        }
      }

      // Ghost Piece + Active Piece
      if (st.phase === 'playing') {
        let ghostY = st.curY;
        while (!collides(st.grid, st.curMat, st.curX, ghostY + 1)) {
          ghostY += 1;
        }
        for (let r = 0; r < st.curMat.length; r++) {
          for (let c = 0; c < st.curMat[r].length; c++) {
            if (!st.curMat[r][c]) continue;
            if (ghostY + r >= 0) {
              ctx.save();
              ctx.strokeStyle = PIECE_COLORS[st.curKey].light;
              ctx.globalAlpha = 0.35;
              ctx.lineWidth = 1.6;
              ctx.strokeRect((st.curX + c) * CELL + 2, (ghostY + r) * CELL + 2, CELL - 4, CELL - 4);
              ctx.restore();
            }
            if (st.curY + r >= 0) {
              drawGemCell(st.curX + c, st.curY + r, st.curKey, 1);
            }
          }
        }
      }

      drawJuiceOverlay(ctx, juiceRef.current, BOARD_W, BOARD_H);
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [lockPiece]);

  const handleClaim = async () => {
    if (!isSignedIn) {
      const pick = rewards[0];
      if (pick) {
        setClaimedReward(pick);
        onDemoResult(pick);
      }
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(remainingFreeToday <= 0, score);
      if (res?.reward) {
        setClaimedReward(res.reward);
        setShowFireworks(true);
        gameSound.victoryFanfare();
      }
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0A1E15] via-[#06140E] to-[#040B07] p-4 sm:p-5 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-amber-400 to-emerald-500 text-[#07140D] shadow-lg">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-amber-100">
              {isVi ? 'ROAR Xếp Gạch Hoàng Kim' : 'ROAR Imperial Coffee Tetrix'}
            </h3>
            <p className="text-[11px] text-emerald-200/75">
              {isVi ? 'Phím mũi tên di chuyển · Space thả nhanh · C giữ gạch' : 'Arrows move/rotate · Space hard drop · C hold piece'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBgmOn(gameSound.toggleGameBgm('tetris'))}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
              bgmOn ? 'border-amber-400/60 bg-amber-400/20 text-amber-300' : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10'
            }`}
          >
            <Music className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const n = !muted;
              setMuted(n);
              gameSound.setMuted(n);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={startNewGame}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-bold text-white/90 hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Ván mới' : 'New'}</span>
          </button>
        </div>
      </div>

      <StageProgressBar
        stage={level}
        maxStage={Math.max(level, savedProgress?.max_level || 1)}
        progressCurrent={lines % 8}
        progressTarget={8}
        unitLabel={isVi ? 'hàng' : 'lines'}
        challengeNote={combo >= 2 ? `Combo x${combo}` : undefined}
        isVi={isVi}
      />

      {/* Arena Layout */}
      <div className="mx-auto grid max-w-2xl grid-cols-1 gap-4 sm:grid-cols-[120px_auto_130px] items-start justify-items-center">
        {/* Left: Hold & Stats */}
        <div className="flex w-full flex-row sm:flex-col justify-center gap-2.5">
          <MiniPiecePreview piece={holdKey} label={isVi ? 'Giữ (C)' : 'Hold (C)'} />
          <div className="rounded-xl border border-white/10 bg-[#081A12]/90 p-2.5 text-center flex-1 sm:flex-none">
            <div className="text-[10px] uppercase tracking-wider text-white/55">{isVi ? 'Điểm' : 'Score'}</div>
            <div className="font-mono text-base font-black text-amber-300 tabular-nums">{score.toLocaleString()}</div>
            <div className="mt-1 text-[10px] text-white/50">
              {isVi ? `Hàng: ${lines}` : `Lines: ${lines}`}
            </div>
          </div>
        </div>

        {/* Center: Tetrix Board */}
        <div className="relative overflow-hidden rounded-2xl border-2 border-[#C6A667]/45 bg-[#040B07] shadow-[0_0_40px_rgba(16,185,129,0.18)]">
          <canvas ref={canvasRef} className="block w-[260px] h-[520px] select-none" />

          {phase === 'title' && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/78 p-4 text-center backdrop-blur-sm">
              <Trophy className="mb-2 h-11 w-11 text-amber-300" />
              <h4 className="text-xl font-black text-white">{isVi ? 'Xếp Gạch Hoàng Kim' : 'Imperial Tetrix'}</h4>
              <p className="mt-1.5 text-xs text-white/75">
                {isVi ? 'Xếp kín 4 hàng cùng lúc để kích hoạt tia sét ROAR TETRIX x1200!' : 'Clear 4 lines at once for ROAR TETRIX lightning bonus!'}
              </p>
              <button
                type="button"
                onClick={startNewGame}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 px-5 py-2.5 text-sm font-black text-[#121604] shadow-lg transition hover:brightness-105 whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                {isVi ? 'Bắt Đầu Ngay' : 'Play Now'}
              </button>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/82 p-3 backdrop-blur-sm">
              <div className="w-full rounded-xl border border-amber-400/40 bg-[#0B2016] p-4 text-center">
                <Trophy className="mx-auto h-9 w-9 text-amber-300" />
                <h4 className="mt-1.5 text-lg font-black">{isVi ? 'Kết Thúc Ván!' : 'Game Over!'}</h4>
                <p className="mt-1 text-xs text-white/75">
                  {score.toLocaleString()} {isVi ? 'điểm' : 'pts'} · {lines} {isVi ? 'hàng' : 'lines'}
                </p>
                {claimedReward && (
                  <div className="mt-2.5 rounded-lg border border-emerald-400/40 bg-emerald-950/70 p-2 text-xs text-emerald-200">
                    <Sparkles className="mx-auto mb-1 h-4 w-4 text-amber-300" />
                    <strong>{isVi ? claimedReward.label_vi : claimedReward.label_en}</strong>
                  </div>
                )}
                <div className="mt-3 flex flex-col gap-2">
                  {!claimedReward && (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={handleClaim}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-3 py-2 text-xs font-black text-[#1B1202]"
                    >
                      <Gift className="h-3.5 w-3.5" />
                      {isSignedIn
                        ? remainingFreeToday > 0
                          ? isVi
                            ? `Nhận Quà (${remainingFreeToday})`
                            : `Claim (${remainingFreeToday})`
                          : isVi
                            ? `Đổi ${config?.extra_play_cost_points || 15}đ`
                            : `Spend ${config?.extra_play_cost_points || 15}pts`
                        : isVi
                          ? 'Mở Quà Demo'
                          : 'Demo Reward'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={startNewGame}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {isVi ? 'Chơi Lại' : 'Play Again'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Next Queue & Best */}
        <div className="flex w-full flex-row sm:flex-col justify-center gap-2">
          {nextQueue.slice(0, 3).map((k, idx) => (
            <MiniPiecePreview key={idx} piece={k} label={idx === 0 ? (isVi ? 'Kế tiếp' : 'Next') : `#${idx + 1}`} />
          ))}
        </div>
      </div>

      {/* Tactile Mobile + Desktop Touch Controls */}
      <div className="mx-auto mt-4 flex max-w-md flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => moveX(-1)}
          className="flex h-11 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white active:scale-95 hover:bg-white/15"
          aria-label="Left"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={softDrop}
          className="flex h-11 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white active:scale-95 hover:bg-white/15"
          aria-label="Soft Drop"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => moveX(1)}
          className="flex h-11 w-12 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white active:scale-95 hover:bg-white/15"
          aria-label="Right"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={rotatePiece}
          className="flex h-11 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/20 px-3.5 text-xs font-bold text-amber-200 active:scale-95 hover:bg-amber-400/30 whitespace-nowrap"
        >
          <RotateCw className="h-4 w-4" />
          {isVi ? 'Xoay' : 'Rotate'}
        </button>
        <button
          type="button"
          onClick={hardDrop}
          className="flex h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-3.5 text-xs font-black text-[#04180F] active:scale-95 whitespace-nowrap"
        >
          <ChevronsDown className="h-4 w-4" />
          {isVi ? 'Thả Ngay' : 'Drop'}
        </button>
        <button
          type="button"
          onClick={holdPiece}
          className="flex h-11 items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold text-white/90 active:scale-95 whitespace-nowrap"
        >
          <Repeat className="h-3.5 w-3.5" />
          {isVi ? 'Giữ' : 'Hold'}
        </button>
      </div>
      {!isSignedIn && (
        <div className="mt-2 text-center">
          <button type="button" onClick={onRequireLogin} className="text-[11px] font-bold text-amber-300 hover:underline">
            {isVi ? 'Đăng nhập để lưu kỷ lục & nhận thưởng ROAR' : 'Sign in to save high score & claim rewards'}
          </button>
        </div>
      )}
    </div>
  );
};

export default RoarTetrisGame;
