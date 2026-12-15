import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, RotateCcw, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { ensureLoudspeakerAudioSession, registerLoudspeakerContext } from '../../lib/mobileLoudspeakerAudio';
import { FireworksOverlay } from './FireworksOverlay';
import {
  applyJuiceShake,
  createJuiceState,
  drawChillAtmosphere,
  drawJuiceOverlay,
  stepJuice,
  triggerBombExplosion,
  triggerLightning,
  triggerPraise,
} from './roarGameJuice';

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
type Dir = 0 | 1 | 2 | 3; // 0=R, 1=D, 2=L, 3=U
type CellKind = 'empty' | 'emitter' | 'target' | 'mirror' | 'splitter' | 'wall';

interface Cell {
  kind: CellKind;
  rot: number; // for mirror: 0='/', 1='\'; for emitter: Dir; for splitter: 0=horiz-split, 1=vert-split
  lit?: boolean;
}

interface LevelDef {
  titleVi: string;
  titleEn: string;
  cells: Array<{ r: number; c: number; kind: CellKind; rot?: number }>;
}

const ROWS = 6;
const COLS = 8;
const TILE = 66;
const W = COLS * TILE + 40;
const H = ROWS * TILE + 40;
const OX = 20;
const OY = 20;

const LEVELS: LevelDef[] = [
  {
    titleVi: 'Khúc Xạ Đầu Tiên',
    titleEn: 'First Reflection',
    cells: [
      { r: 1, c: 0, kind: 'emitter', rot: 0 },
      { r: 1, c: 5, kind: 'mirror', rot: 0 },
      { r: 4, c: 5, kind: 'target' },
    ],
  },
  {
    titleVi: 'Gương Chữ Z Tây Nguyên',
    titleEn: 'Highland Z-Bounce',
    cells: [
      { r: 0, c: 0, kind: 'emitter', rot: 0 },
      { r: 0, c: 4, kind: 'mirror', rot: 0 },
      { r: 3, c: 4, kind: 'mirror', rot: 0 },
      { r: 3, c: 7, kind: 'target' },
      { r: 1, c: 2, kind: 'wall' },
    ],
  },
  {
    titleVi: 'Tách Chùm Lăng Kính',
    titleEn: 'Prism Beam Splitter',
    cells: [
      { r: 2, c: 0, kind: 'emitter', rot: 0 },
      { r: 2, c: 3, kind: 'splitter', rot: 1 },
      { r: 0, c: 3, kind: 'target' },
      { r: 5, c: 3, kind: 'target' },
    ],
  },
  {
    titleVi: 'Mê Cung Pha Lê Đôi',
    titleEn: 'Twin Crystal Maze',
    cells: [
      { r: 2, c: 0, kind: 'emitter', rot: 0 },
      { r: 2, c: 3, kind: 'splitter', rot: 1 },
      { r: 0, c: 3, kind: 'mirror', rot: 1 },
      { r: 0, c: 6, kind: 'target' },
      { r: 5, c: 3, kind: 'mirror', rot: 0 },
      { r: 5, c: 6, kind: 'target' },
      { r: 2, c: 5, kind: 'wall' },
    ],
  },
  {
    titleVi: 'Tam Giác Quang Năng',
    titleEn: 'Optic Energy Triangle',
    cells: [
      { r: 5, c: 1, kind: 'emitter', rot: 3 },
      { r: 1, c: 1, kind: 'mirror', rot: 1 },
      { r: 1, c: 4, kind: 'splitter', rot: 0 },
      { r: 4, c: 4, kind: 'target' },
      { r: 1, c: 7, kind: 'mirror', rot: 0 },
      { r: 4, c: 7, kind: 'target' },
    ],
  },
  {
    titleVi: 'Hội Tụ Lõi ROAR Master',
    titleEn: 'ROAR Master Convergence',
    cells: [
      { r: 3, c: 0, kind: 'emitter', rot: 0 },
      { r: 3, c: 2, kind: 'splitter', rot: 1 },
      { r: 0, c: 2, kind: 'mirror', rot: 1 },
      { r: 0, c: 6, kind: 'splitter', rot: 0 },
      { r: 0, c: 7, kind: 'target' },
      { r: 2, c: 6, kind: 'target' },
      { r: 5, c: 2, kind: 'mirror', rot: 0 },
      { r: 5, c: 6, kind: 'mirror', rot: 1 },
      { r: 4, c: 6, kind: 'target' },
      { r: 3, c: 4, kind: 'wall' },
    ],
  },
];

const DR = [0, 1, 0, -1];
const DC = [1, 0, -1, 0];

export const RoarLaserPrismGame: React.FC<GameProps> = ({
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const phaseRef = useRef<Phase>('TITLE_MENU');
  const [claiming, setClaiming] = useState(false);
  const [showFx, setShowFx] = useState(false);

  const [hud, setHud] = useState({
    level: 1,
    score: 0,
    moves: 0,
    litTargets: 0,
    totalTargets: 1,
    victory: false,
  });

  const ensureAudio = useCallback(() => {
    if (mutedRef.current) return null;
    ensureLoudspeakerAudioSession();
    if (!audioRef.current) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (Ctx) {
        audioRef.current = new Ctx();
        registerLoudspeakerContext(audioRef.current);
      }
    }
    if (audioRef.current && audioRef.current.state === 'suspended') {
      audioRef.current.resume().catch(() => {});
    }
    return audioRef.current;
  }, []);

  const playSfx = useCallback(
    (kind: 'rotate' | 'clear' | 'win') => {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      if (kind === 'rotate') {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(620, now);
        o.frequency.exponentialRampToValueAtTime(920, now + 0.06);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.09);
      } else {
        const notes = kind === 'win' ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [587.33, 880, 1174.66];
        notes.forEach((n, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(n, now + idx * 0.075);
          g.gain.setValueAtTime(0.15, now + idx * 0.075);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.28);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + idx * 0.075);
          o.stop(now + idx * 0.075 + 0.3);
        });
      }
    },
    [ensureAudio]
  );

  const stateRef = useRef({
    levelIdx: 0,
    score: 0,
    moves: 0,
    clearDelay: 0,
    grid: [] as Cell[][],
    segments: [] as Array<{ x1: number; y1: number; x2: number; y2: number }>,
    t: 0,
    juice: createJuiceState(W, H, 22),
  });

  const traceBeams = useCallback(() => {
    const s = stateRef.current;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        s.grid[r][c].lit = false;
      }
    }
    const segs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const queue: Array<{ r: number; c: number; dir: Dir }> = [];
    const visited = new Set<string>();

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (s.grid[r][c].kind === 'emitter') {
          queue.push({ r, c, dir: (s.grid[r][c].rot % 4) as Dir });
        }
      }
    }

    const center = (r: number, c: number) => ({
      x: OX + c * TILE + TILE / 2,
      y: OY + r * TILE + TILE / 2,
    });

    while (queue.length > 0 && segs.length < 180) {
      const ray = queue.shift()!;
      let r = ray.r;
      let c = ray.c;
      const dir = ray.dir;
      const startPt = center(r, c);
      let endPt = startPt;

      for (let step = 0; step < 24; step++) {
        const nr = r + DR[dir];
        const nc = c + DC[dir];
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) {
          endPt = {
            x: startPt.x + DC[dir] * (step * TILE + TILE * 0.5),
            y: startPt.y + DR[dir] * (step * TILE + TILE * 0.5),
          };
          break;
        }
        r = nr;
        c = nc;
        endPt = center(r, c);
        const cell = s.grid[r][c];
        if (cell.kind === 'wall' || cell.kind === 'emitter') break;

        if (cell.kind === 'target') {
          cell.lit = true;
          continue;
        }

        const key = `${r},${c},${dir}`;
        if (visited.has(key)) break;
        visited.add(key);

        if (cell.kind === 'mirror') {
          // rot 0 = '/', rot 1 = '\'
          const slashMap: Record<Dir, Dir> = { 0: 3, 1: 2, 2: 1, 3: 0 };
          const backMap: Record<Dir, Dir> = { 0: 1, 1: 0, 2: 3, 3: 2 };
          const nextDir = cell.rot % 2 === 0 ? slashMap[dir] : backMap[dir];
          queue.push({ r, c, dir: nextDir });
          break;
        }
        if (cell.kind === 'splitter') {
          // Splits perpendicular + passes through if aligned
          if (cell.rot % 2 === 0) {
            // Horizontal crystal: splits into Up + Down + continues
            if (dir === 0 || dir === 2) {
              queue.push({ r, c, dir: 3 }, { r, c, dir: 1 }, { r, c, dir });
            } else {
              queue.push({ r, c, dir: 0 }, { r, c, dir: 2 });
            }
          } else {
            // Vertical crystal: splits into Left + Right + continues
            if (dir === 1 || dir === 3) {
              queue.push({ r, c, dir: 0 }, { r, c, dir: 2 }, { r, c, dir });
            } else {
              queue.push({ r, c, dir: 3 }, { r, c, dir: 1 });
            }
          }
          break;
        }
      }
      segs.push({ x1: startPt.x, y1: startPt.y, x2: endPt.x, y2: endPt.y });
    }

    s.segments = segs;
    let totalTargets = 0;
    let litTargets = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (s.grid[r][c].kind === 'target') {
          totalTargets += 1;
          if (s.grid[r][c].lit) litTargets += 1;
        }
      }
    }
    setHud((prev) => ({
      ...prev,
      level: s.levelIdx + 1,
      score: Math.round(s.score),
      moves: s.moves,
      litTargets,
      totalTargets,
    }));
    return totalTargets > 0 && litTargets === totalTargets;
  }, []);

  const loadLevel = useCallback(
    (idx: number) => {
      const s = stateRef.current;
      s.levelIdx = idx;
      s.moves = 0;
      s.clearDelay = 0;
      const grid: Cell[][] = Array.from({ length: ROWS }, () =>
        Array.from({ length: COLS }, () => ({ kind: 'empty', rot: 0 }))
      );
      const def = LEVELS[idx];
      for (const item of def.cells) {
        grid[item.r][item.c] = { kind: item.kind, rot: item.rot ?? 0 };
      }
      s.grid = grid;
      traceBeams();
    },
    [traceBeams]
  );

  const startGame = useCallback(() => {
    ensureAudio();
    const s = stateRef.current;
    s.score = 0;
    s.juice = createJuiceState(W, H, 22);
    loadLevel(0);
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
    setShowFx(false);
  }, [ensureAudio, loadLevel]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (phaseRef.current !== 'PLAYING' || s.clearDelay > 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const c = Math.floor((x - OX) / TILE);
    const r = Math.floor((y - OY) / TILE);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
    const cell = s.grid[r][c];
    if (cell.kind !== 'mirror' && cell.kind !== 'splitter') return;

    cell.rot = (cell.rot + 1) % 2;
    s.moves += 1;
    playSfx('rotate');
    const solved = traceBeams();
    if (solved) {
      const lvlBonus = Math.max(80, 170 - s.moves * 10);
      s.score += lvlBonus;
      s.clearDelay = 52;
      triggerBombExplosion(s.juice, W / 2, H / 2, 'mega', '#34D399');
      triggerLightning(s.juice, 30, 30, W - 30, H - 30, '#FEF08A', true);
      triggerPraise(
        s.juice,
        isVi ? `MÀN ${s.levelIdx + 1} HOÀN HẢO!` : `STAGE ${s.levelIdx + 1} CLEAR!`,
        W / 2,
        H / 2 - 20,
        'gold',
        `+${lvlBonus} PTS`
      );
      playSfx(s.levelIdx + 1 >= LEVELS.length ? 'win' : 'clear');
    }
  };

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = window.requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;
      s.t += 1;
      stepJuice(s.juice, W, H);

      if (phaseRef.current === 'PLAYING' && s.clearDelay > 0) {
        s.clearDelay -= 1;
        if (s.clearDelay === 0) {
          if (s.levelIdx + 1 < LEVELS.length) {
            loadLevel(s.levelIdx + 1);
          } else {
            phaseRef.current = 'GAME_OVER';
            setPhase('GAME_OVER');
            setShowFx(true);
            setHud((prev) => ({ ...prev, score: Math.round(s.score), victory: true }));
            onSaveProgress?.({
              currentLevel: LEVELS.length,
              maxLevel: Math.max(savedProgress?.max_level || 1, LEVELS.length),
              bestScore: Math.max(savedProgress?.best_score || 0, Math.round(s.score)),
              incrementPlay: true,
            });
          }
        }
      }

      // === RENDER LASER PRISM LAB ===
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);

      ctx.fillStyle = '#04110C';
      ctx.fillRect(0, 0, W, H);
      drawChillAtmosphere(ctx, s.juice, W, H);

      // Grid cells
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = OX + c * TILE;
          const y = OY + r * TILE;
          ctx.fillStyle = 'rgba(255,255,255,0.03)';
          ctx.strokeStyle = 'rgba(198,166,103,0.16)';
          ctx.lineWidth = 1;
          ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
          ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
        }
      }

      // Volumetric Glowing Laser Beams
      if (s.segments.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const seg of s.segments) {
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
          ctx.shadowColor = '#34D399';
          ctx.shadowBlur = 22;
          ctx.lineWidth = 10 + Math.sin(s.t * 0.25) * 1.6;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();

          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Optical Components
      if (s.grid.length === ROWS) {
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            const cell = s.grid[r][c];
            if (cell.kind === 'empty') continue;
            const cx = OX + c * TILE + TILE / 2;
            const cy = OY + r * TILE + TILE / 2;
            ctx.save();
            ctx.translate(cx, cy);

            if (cell.kind === 'wall') {
              ctx.fillStyle = '#1F2937';
              ctx.strokeStyle = '#4B5563';
              ctx.lineWidth = 2;
              ctx.fillRect(-24, -24, 48, 48);
              ctx.strokeRect(-24, -24, 48, 48);
            } else if (cell.kind === 'emitter') {
              ctx.fillStyle = '#00552B';
              ctx.strokeStyle = '#FEF08A';
              ctx.shadowColor = '#34D399';
              ctx.shadowBlur = 14;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(0, 0, 21, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#FEF08A';
              ctx.font = '900 11px monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('LASER', 0, 0);
            } else if (cell.kind === 'target') {
              ctx.shadowColor = cell.lit ? '#FEF08A' : '#38BDF8';
              ctx.shadowBlur = cell.lit ? 26 : 8;
              ctx.fillStyle = cell.lit ? '#FEF08A' : '#0F2E23';
              ctx.strokeStyle = cell.lit ? '#FFFFFF' : '#34D399';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(0, -21);
              ctx.lineTo(18, 0);
              ctx.lineTo(0, 21);
              ctx.lineTo(-18, 0);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else if (cell.kind === 'mirror') {
              ctx.strokeStyle = '#C6A667';
              ctx.fillStyle = 'rgba(198,166,103,0.12)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(0, 0, 25, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              ctx.rotate(cell.rot % 2 === 0 ? -Math.PI / 4 : Math.PI / 4);
              ctx.shadowColor = '#FEF08A';
              ctx.shadowBlur = 12;
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.moveTo(-20, 0);
              ctx.lineTo(20, 0);
              ctx.stroke();
            } else if (cell.kind === 'splitter') {
              ctx.shadowColor = '#38BDF8';
              ctx.shadowBlur = 14;
              ctx.fillStyle = 'rgba(56,189,248,0.22)';
              ctx.strokeStyle = '#38BDF8';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.moveTo(0, -22);
              ctx.lineTo(22, 0);
              ctx.lineTo(0, 22);
              ctx.lineTo(-22, 0);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 3;
              ctx.beginPath();
              if (cell.rot % 2 === 0) {
                ctx.moveTo(-16, 0);
                ctx.lineTo(16, 0);
              } else {
                ctx.moveTo(0, -16);
                ctx.lineTo(0, 16);
              }
              ctx.stroke();
            }

            ctx.restore();
          }
        }
      }

      drawJuiceOverlay(ctx, s.juice, W, H);
      ctx.restore();
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [loadLevel, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level]);

  const minWinScore = config?.min_score_to_win || 320;
  const activeLevelMeta = LEVELS[Math.max(0, hud.level - 1)] || LEVELS[0];

  return (
    <div className="rounded-2xl bg-[#07140F] text-[#F4F1EA] border border-[#C6A667]/30 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-[#040C09] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-[#C6A667]">
            {isVi ? `MÀN ${hud.level}/${LEVELS.length}` : `STAGE ${hud.level}/${LEVELS.length}`}
          </span>
          <span className="text-emerald-400 font-bold">
            {isVi ? 'ĐIỂM:' : 'SCORE:'} {hud.score}
          </span>
          <span className="text-sky-300 font-bold inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" /> {hud.litTargets}/{hud.totalTargets} {isVi ? 'PHA LÊ' : 'CRYSTALS'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              mutedRef.current = !mutedRef.current;
              setMuted(mutedRef.current);
            }}
            className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#C6A667]" />}
          </button>
          {phase !== 'TITLE_MENU' && (
            <button type="button" onClick={startGame} className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Viewport */}
      <div className="relative flex justify-center bg-[#040C09] p-2 sm:p-3">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onClick={handleCanvasClick}
          className="w-full max-w-[568px] aspect-[568/436] rounded-xl border border-white/10 cursor-pointer"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#040C09]/92 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
              {isVi ? 'TRÍ TUỆ QUANG HỌC · 6 MÀN LĂNG KÍNH · TIA LASER THỰC' : 'OPTIC PUZZLE · 6 PRISM STAGES · LIVE RAYCASTING'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
              {isVi ? 'ROAR Laser Prism · Quang Học Pha Lê' : 'ROAR Laser Prism · Crystal Optics'}
            </h3>
            <p className="text-xs sm:text-sm text-white/75 max-w-md">
              {isVi
                ? 'Chạm vào Gương Hoàng Kim (vòng tròn) & Lăng Kính Tách Tia (kim cương xanh) để xoay góc phản xạ, thắp sáng toàn bộ Pha Lê Rang Xay trên bàn!'
                : 'Tap Golden Mirrors (circles) & Beam Splitters (cyan diamonds) to rotate reflections and illuminate every Roast Crystal!'}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-7 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-[#C6A667]" />
              <span>{isVi ? 'Bật Tia Laser Ngay' : 'Activate Laser'}</span>
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#040C09]/92 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <Trophy className="w-12 h-12 text-[#C6A667]" />
            <h3 className="text-2xl font-bold text-white">
              {isVi ? 'Giải Mã Toàn Bộ 6 Màn Lăng Kính!' : 'All 6 Prism Stages Mastered!'}
            </h3>
            <p className="text-sm font-mono text-[#C6A667]">{isVi ? `Tổng điểm: ${hud.score}` : `Total Score: ${hud.score}`}</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {hud.score >= minWinScore && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={async () => {
                    if (!isSignedIn) {
                      onRequireLogin();
                      return;
                    }
                    setClaiming(true);
                    try {
                      await onPlayReal(remainingFreeToday <= 0, hud.score);
                    } finally {
                      setClaiming(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#C6A667] text-[#111111] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  <span>{claiming ? '...' : remainingFreeToday > 0 ? (isVi ? 'Nhận Quà Thật' : 'Claim Prize') : isVi ? `Đổi Quà (${config?.extra_play_cost_points || 20}đ)` : 'Redeem'}</span>
                </button>
              )}
              {rewards.length > 0 && !isSignedIn && (
                <button type="button" onClick={() => onDemoResult(rewards[0])} className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer">
                  {isVi ? 'Quà Demo' : 'Demo'}
                </button>
              )}
              <button type="button" onClick={startGame} className="px-5 py-2.5 rounded-xl bg-[#00552B] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer">
                <RotateCcw className="w-4 h-4" />
                <span>{isVi ? 'Chơi Lại' : 'Replay All'}</span>
              </button>
            </div>
            {!isSignedIn && (
              <p className="text-[11px] text-white/55">
                {isVi ? `Điểm hiện có: ${userPoints} · Đăng nhập để nhận thưởng thật.` : 'Sign in to claim real rewards.'}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="px-4 py-2 bg-[#06110C] border-t border-white/10 text-center text-[11px] text-white/70">
        {isVi
          ? `Màn ${hud.level}: ${activeLevelMeta.titleVi} — Chạm trực tiếp vào Gương hoặc Lăng Kính để xoay 90°`
          : `Stage ${hud.level}: ${activeLevelMeta.titleEn} — Tap Mirrors or Splitters to rotate 90°`}
      </div>
    </div>
  );
};
