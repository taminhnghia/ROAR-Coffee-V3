import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FastForward, Flame, Gift, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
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

type Phase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface Brick {
  col: number;
  row: number;
  hp: number;
  maxHp: number;
  kind: 'normal' | 'bomb' | 'laser';
  flash: number;
}

interface PlusOrb {
  col: number;
  row: number;
  taken?: boolean;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  active: boolean;
}

const W = 540;
const H = 560;
const COLS = 7;
const CELL_W = (W - 28) / COLS;
const CELL_H = 44;
const TOP_OFFSET = 46;
const FLOOR_Y = H - 34;

export const RoarPlasmaBallzGame: React.FC<GameProps> = ({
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
    score: 0,
    wave: 1,
    ballCount: 4,
    shooting: false,
    combo: 0,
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
    (kind: 'ping' | 'break' | 'bomb' | 'plus' | 'over', pitchStep = 0) => {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const scale = [329.63, 369.99, 440, 493.88, 554.37, 659.25, 739.99, 880, 987.77, 1108.73];
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g);
      g.connect(ctx.destination);
      if (kind === 'ping') {
        const freq = scale[pitchStep % scale.length];
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.085, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        o.start(now);
        o.stop(now + 0.07);
      } else if (kind === 'break') {
        o.type = 'triangle';
        o.frequency.setValueAtTime(520 + (pitchStep % 8) * 55, now);
        o.frequency.exponentialRampToValueAtTime(240, now + 0.09);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        o.start(now);
        o.stop(now + 0.11);
      } else if (kind === 'bomb') {
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(210, now);
        o.frequency.exponentialRampToValueAtTime(52, now + 0.25);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
        o.start(now);
        o.stop(now + 0.28);
      } else if (kind === 'plus') {
        o.type = 'sine';
        o.frequency.setValueAtTime(587.33, now);
        o.frequency.exponentialRampToValueAtTime(1174.66, now + 0.12);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        o.start(now);
        o.stop(now + 0.15);
      } else {
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(180, now);
        o.frequency.exponentialRampToValueAtTime(65, now + 0.35);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        o.start(now);
        o.stop(now + 0.37);
      }
    },
    [ensureAudio]
  );

  const stateRef = useRef({
    wave: 1,
    score: 0,
    ballCount: 4,
    pendingExtraBalls: 0,
    launchX: W / 2,
    nextLaunchX: null as number | null,
    aimAngle: -Math.PI / 2,
    aiming: false,
    shooting: false,
    spawnQueue: 0,
    spawnTimer: 0,
    launchDirX: 0,
    launchDirY: -1,
    speedMult: 1,
    turnHits: 0,
    bricks: [] as Brick[],
    plusOrbs: [] as PlusOrb[],
    balls: [] as Ball[],
    t: 0,
    juice: createJuiceState(W, H, 20),
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      score: Math.round(s.score),
      wave: s.wave,
      ballCount: s.ballCount,
      shooting: s.shooting,
      combo: s.turnHits,
    });
  }, []);

  const spawnRow = useCallback((waveNum: number) => {
    const s = stateRef.current;
    for (const b of s.bricks) b.row += 1;
    for (const o of s.plusOrbs) o.row += 1;

    // Check if any brick hit danger bottom row
    const danger = s.bricks.some((b) => b.row >= 9);
    if (danger) {
      phaseRef.current = 'GAME_OVER';
      setPhase('GAME_OVER');
      setShowFx(s.score >= (config?.min_score_to_win || 350));
      playSfx('over');
      onSaveProgress?.({
        currentLevel: s.wave,
        maxLevel: Math.max(savedProgress?.max_level || 1, s.wave),
        bestScore: Math.max(savedProgress?.best_score || 0, Math.round(s.score)),
        incrementPlay: true,
      });
      syncHud();
      return;
    }

    // Place 1 guaranteed +1 ball orb
    const plusCol = Math.floor(Math.random() * COLS);
    s.plusOrbs.push({ col: plusCol, row: 0 });

    const count = Math.min(COLS - 1, 3 + Math.floor(Math.random() * 3));
    const used = new Set<number>([plusCol]);
    for (let i = 0; i < count; i++) {
      let col = Math.floor(Math.random() * COLS);
      let tries = 0;
      while (used.has(col) && tries < 12) {
        col = (col + 1) % COLS;
        tries++;
      }
      if (used.has(col)) continue;
      used.add(col);
      const roll = Math.random();
      const kind: 'normal' | 'bomb' | 'laser' = roll < 0.11 ? 'bomb' : roll < 0.2 ? 'laser' : 'normal';
      const baseHp = Math.max(1, Math.round(waveNum * (0.95 + Math.random() * 0.75)));
      s.bricks.push({
        col,
        row: 0,
        hp: kind === 'normal' ? baseHp : Math.max(1, Math.round(baseHp * 0.75)),
        maxHp: baseHp,
        kind,
        flash: 0,
      });
    }
    s.plusOrbs = s.plusOrbs.filter((o) => o.row < 9 && !o.taken);
  }, [config?.min_score_to_win, onSaveProgress, playSfx, savedProgress?.best_score, savedProgress?.max_level, syncHud]);

  const startGame = useCallback(() => {
    ensureAudio();
    const s = stateRef.current;
    s.wave = 1;
    s.score = 0;
    s.ballCount = 4;
    s.pendingExtraBalls = 0;
    s.launchX = W / 2;
    s.nextLaunchX = null;
    s.aimAngle = -Math.PI / 2;
    s.aiming = false;
    s.shooting = false;
    s.spawnQueue = 0;
    s.speedMult = 1;
    s.turnHits = 0;
    s.bricks = [];
    s.plusOrbs = [];
    s.balls = [];
    s.juice = createJuiceState(W, H, 20);
    spawnRow(1);
    spawnRow(2);
    s.wave = 2;
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
    setShowFx(false);
    syncHud();
  }, [ensureAudio, spawnRow, syncHud]);

  const fireVolley = useCallback(() => {
    const s = stateRef.current;
    if (phaseRef.current !== 'PLAYING' || s.shooting) return;
    ensureAudio();
    s.shooting = true;
    s.turnHits = 0;
    s.speedMult = 1;
    s.nextLaunchX = null;
    s.spawnQueue = s.ballCount;
    s.spawnTimer = 0;
    s.launchDirX = Math.cos(s.aimAngle);
    s.launchDirY = Math.sin(s.aimAngle);
    syncHud();
  }, [ensureAudio, syncHud]);

  const recallBalls = useCallback(() => {
    const s = stateRef.current;
    if (!s.shooting) return;
    s.speedMult = 3.2;
    s.spawnQueue = 0;
    for (const b of s.balls) {
      if (b.active) {
        const dx = s.launchX - b.x;
        const dy = FLOOR_Y - b.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        b.vx = (dx / d) * 16;
        b.vy = (dy / d) * 16;
      }
    }
  }, []);

  useEffect(() => {
    let raf = 0;
    const brickRect = (col: number, row: number) => ({
      x: 14 + col * CELL_W + 3,
      y: TOP_OFFSET + row * CELL_H + 3,
      w: CELL_W - 6,
      h: CELL_H - 6,
    });

    const explodeBrick = (b: Brick) => {
      const s = stateRef.current;
      const r = brickRect(b.col, b.row);
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2;
      if (b.kind === 'bomb') {
        triggerBombExplosion(s.juice, cx, cy, 'mega', '#F97316');
        triggerPraise(s.juice, isVi ? 'BOM PLASMA!' : 'PLASMA BLAST!', cx, cy - 20, 'fire');
        playSfx('bomb');
        for (const other of s.bricks) {
          if (other !== b && other.hp > 0 && Math.abs(other.col - b.col) <= 1 && Math.abs(other.row - b.row) <= 1) {
            other.hp = Math.max(0, other.hp - Math.max(3, Math.ceil(s.wave * 0.8)));
            other.flash = 8;
            s.score += 18;
          }
        }
      } else if (b.kind === 'laser') {
        triggerLightning(s.juice, 14, cy, W - 14, cy, '#38BDF8', true);
        triggerPraise(s.juice, isVi ? 'TIA LASER QUÉT HÀNG!' : 'ROW LASER!', W / 2, cy - 18, 'lightning');
        playSfx('bomb');
        for (const other of s.bricks) {
          if (other !== b && other.hp > 0 && other.row === b.row) {
            other.hp = Math.max(0, other.hp - Math.max(3, Math.ceil(s.wave * 0.9)));
            other.flash = 8;
            s.score += 22;
          }
        }
      }
    };

    const loop = () => {
      raf = window.requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;
      s.t += 1;
      stepJuice(s.juice, W, H);

      if (phaseRef.current === 'PLAYING') {
        for (const b of s.bricks) {
          if (b.flash > 0) b.flash -= 1;
        }

        if (s.shooting) {
          // Stream balls
          if (s.spawnQueue > 0) {
            s.spawnTimer -= 1;
            if (s.spawnTimer <= 0) {
              s.balls.push({
                x: s.launchX,
                y: FLOOR_Y - 8,
                vx: s.launchDirX * 10.2,
                vy: s.launchDirY * 10.2,
                active: true,
              });
              s.spawnQueue -= 1;
              s.spawnTimer = 4;
            }
          }

          const subSteps = s.speedMult > 1 ? 3 : 2;
          for (let step = 0; step < subSteps; step++) {
            for (const ball of s.balls) {
              if (!ball.active) continue;
              ball.x += (ball.vx * (s.speedMult > 1 ? 1.15 : 0.62));
              ball.y += (ball.vy * (s.speedMult > 1 ? 1.15 : 0.62));

              // Wall bounce
              if (ball.x < 10) {
                ball.x = 10;
                ball.vx = Math.abs(ball.vx);
              } else if (ball.x > W - 10) {
                ball.x = W - 10;
                ball.vx = -Math.abs(ball.vx);
              }
              if (ball.y < TOP_OFFSET - 8) {
                ball.y = TOP_OFFSET - 8;
                ball.vy = Math.abs(ball.vy);
              }

              // Floor land
              if (ball.y >= FLOOR_Y) {
                ball.active = false;
                if (s.nextLaunchX === null) {
                  s.nextLaunchX = Math.max(32, Math.min(W - 32, ball.x));
                }
                continue;
              }

              // Collect +1 orbs
              for (const o of s.plusOrbs) {
                if (o.taken) continue;
                const ox = 14 + o.col * CELL_W + CELL_W / 2;
                const oy = TOP_OFFSET + o.row * CELL_H + CELL_H / 2;
                if (Math.hypot(ball.x - ox, ball.y - oy) < 18) {
                  o.taken = true;
                  s.pendingExtraBalls += 1;
                  s.score += 20;
                  playSfx('plus');
                }
              }

              // Brick collision
              for (const b of s.bricks) {
                if (b.hp <= 0) continue;
                const r = brickRect(b.col, b.row);
                const closestX = Math.max(r.x, Math.min(ball.x, r.x + r.w));
                const closestY = Math.max(r.y, Math.min(ball.y, r.y + r.h));
                const dx = ball.x - closestX;
                const dy = ball.y - closestY;
                if (dx * dx + dy * dy < 64) {
                  if (Math.abs(dx) > Math.abs(dy)) ball.vx = -ball.vx;
                  else ball.vy = -ball.vy;
                  b.hp -= 1;
                  b.flash = 6;
                  s.turnHits += 1;
                  s.score += 6 + Math.min(18, Math.floor(s.turnHits / 4));
                  if (b.hp <= 0) {
                    s.score += 24;
                    playSfx('break', s.turnHits);
                    explodeBrick(b);
                  } else if (s.turnHits % 2 === 0) {
                    playSfx('ping', s.turnHits);
                  }
                  break;
                }
              }
            }
          }

          s.bricks = s.bricks.filter((b) => b.hp > 0);
          s.plusOrbs = s.plusOrbs.filter((o) => !o.taken);

          const stillActive = s.balls.some((b) => b.active);
          if (!stillActive && s.spawnQueue === 0) {
            // End of volley turn
            if (s.turnHits >= 25) {
              triggerPraise(s.juice, isVi ? `CHUỖI ${s.turnHits} VA CHẠM!` : `${s.turnHits}x CHAIN!`, W / 2, H / 2, 'gold');
            }
            s.shooting = false;
            s.balls = [];
            s.ballCount = Math.min(48, s.ballCount + s.pendingExtraBalls);
            s.pendingExtraBalls = 0;
            if (s.nextLaunchX !== null) s.launchX = s.nextLaunchX;
            s.wave += 1;
            spawnRow(s.wave);
            syncHud();
          }
        }
      }

      // === RENDER PLASMA BALLZ ARENA ===
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#04120D');
      bg.addColorStop(1, '#082118');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      drawChillAtmosphere(ctx, s.juice, W, H);

      // Danger line
      ctx.strokeStyle = 'rgba(244,63,94,0.38)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(14, TOP_OFFSET + 9 * CELL_H);
      ctx.lineTo(W - 14, TOP_OFFSET + 9 * CELL_H);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Bricks
      for (const b of s.bricks) {
        const r = brickRect(b.col, b.row);
        ctx.save();
        const hue = b.kind === 'bomb' ? '#EA580C' : b.kind === 'laser' ? '#0284C7' : b.hp > 18 ? '#BE123C' : b.hp > 9 ? '#D97706' : '#059669';
        ctx.fillStyle = b.flash > 0 ? '#FFFFFF' : hue;
        ctx.shadowColor = hue;
        ctx.shadowBlur = b.kind !== 'normal' ? 14 : 6;
        ctx.beginPath();
        ctx.roundRect(r.x, r.y, r.w, r.h, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = b.flash > 0 ? '#111111' : '#FFFFFF';
        ctx.font = '900 15px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const prefix = b.kind === 'bomb' ? '💣' : b.kind === 'laser' ? '⚡' : '';
        ctx.fillText(`${prefix}${b.hp}`, r.x + r.w / 2, r.y + r.h / 2);
        ctx.restore();
      }

      // Draw +1 Ball Orbs
      for (const o of s.plusOrbs) {
        const ox = 14 + o.col * CELL_W + CELL_W / 2;
        const oy = TOP_OFFSET + o.row * CELL_H + CELL_H / 2;
        ctx.save();
        ctx.strokeStyle = '#FEF08A';
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ox, oy, 11 + Math.sin(s.t * 0.14) * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FEF08A';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+1', ox, oy);
        ctx.restore();
      }

      // Dotted Laser Aim Line
      if (phaseRef.current === 'PLAYING' && !s.shooting) {
        ctx.save();
        ctx.strokeStyle = '#FEF08A';
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(s.launchX, FLOOR_Y - 8);
        ctx.lineTo(s.launchX + Math.cos(s.aimAngle) * 320, FLOOR_Y - 8 + Math.sin(s.aimAngle) * 320);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Launcher cannon orb
      ctx.save();
      ctx.fillStyle = '#FEF08A';
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(s.launchX, FLOOR_Y - 8, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C6A667';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`x${s.ballCount}`, s.launchX, FLOOR_Y + 18);
      ctx.restore();

      // Active Plasma Balls
      for (const ball of s.balls) {
        if (!ball.active) continue;
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = '#34D399';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawJuiceOverlay(ctx, s.juice, W, H);
      ctx.restore();
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [isVi, playSfx, spawnRow, syncHud]);

  const updateAimFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (phaseRef.current !== 'PLAYING' || s.shooting) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    let ang = Math.atan2(y - (FLOOR_Y - 8), x - s.launchX);
    if (ang > -0.18) ang = -0.18;
    if (ang < -Math.PI + 0.18) ang = -Math.PI + 0.18;
    s.aimAngle = ang;
  };

  const minWinScore = config?.min_score_to_win || 350;

  return (
    <div className="rounded-2xl bg-[#07140F] text-[#F4F1EA] border border-[#C6A667]/30 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-[#040C09] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-[#C6A667]">{isVi ? 'ĐIỂM:' : 'SCORE:'} {hud.score}</span>
          <span className="text-emerald-400 font-bold">{isVi ? `TẦNG ${hud.wave}` : `WAVE ${hud.wave}`}</span>
          <span className="text-amber-300 font-bold inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" /> {hud.ballCount} {isVi ? 'BI PLASMA' : 'ORBS'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {hud.shooting && (
            <button
              type="button"
              onClick={recallBalls}
              className="px-2.5 py-1 rounded bg-amber-400 text-[#111111] font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <FastForward className="w-3 h-3" /> {isVi ? 'Thu x3' : 'Recall'}
            </button>
          )}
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
            <>
              <button
                type="button"
                onClick={() => {
                  const next = phase === 'PLAYING' ? 'PAUSED' : 'PLAYING';
                  phaseRef.current = next;
                  setPhase(next);
                }}
                className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                {phase === 'PLAYING' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button type="button" onClick={startGame} className="p-1.5 rounded bg-white/10 hover:bg-white/20 cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Viewport */}
      <div className="relative flex justify-center bg-[#040C09] p-2 sm:p-3">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={(e) => {
            stateRef.current.aiming = true;
            updateAimFromEvent(e);
          }}
          onPointerMove={(e) => {
            if (stateRef.current.aiming || e.pointerType === 'mouse') updateAimFromEvent(e);
          }}
          onPointerUp={() => {
            if (stateRef.current.aiming) {
              stateRef.current.aiming = false;
              fireVolley();
            }
          }}
          className="w-full max-w-[460px] aspect-[540/560] rounded-xl border border-white/10 touch-none cursor-crosshair"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#040C09]/90 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
              {isVi ? 'BẮN CHUỖI 40+ BI PLASMA · BOM NỔ 3×3 · LASER QUÉT HÀNG' : '40+ PLASMA ORBS · 3x3 BLASTS · ROW LASERS'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
              {isVi ? 'ROAR Plasma Ballz · Phá Gạch Nảy Chuỗi' : 'ROAR Plasma Ballz · Chain Breaker'}
            </h3>
            <p className="text-xs sm:text-sm text-white/75 max-w-md">
              {isVi
                ? 'Kéo ngắm tia laser rồi thả tay bắn hàng chục bi plasma nảy liên hoàn siêu đã tai! Ăn vòng +1 tăng số bi và kích nổ gạch Bom 💣 & Laser ⚡!'
                : 'Drag to aim the laser sight and release a relentless volley of plasma orbs! Grab +1 orbs and detonate 💣 Bomb & ⚡ Laser bricks!'}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-7 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-[#C6A667]" />
              <span>{isVi ? 'Khai Hỏa Ngay' : 'Fire Volley'}</span>
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#040C09]/92 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <Trophy className={`w-12 h-12 ${hud.score >= minWinScore ? 'text-[#C6A667]' : 'text-white/40'}`} />
            <h3 className="text-2xl font-bold text-white">
              {isVi ? `Chinh phục Tầng ${hud.wave} · ${hud.ballCount} Bi Plasma!` : `Reached Wave ${hud.wave} · ${hud.ballCount} Orbs!`}
            </h3>
            <p className="text-sm font-mono text-[#C6A667]">{isVi ? `Tổng điểm: ${hud.score}` : `Score: ${hud.score}`}</p>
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
                <span>{isVi ? 'Chơi Lại' : 'Play Again'}</span>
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

      <div className="px-4 py-2 bg-[#06110C] border-t border-white/10 text-center text-[11px] text-white/65">
        {isVi
          ? 'Kéo ngắm góc bắn tia Laser trên màn hình rồi thả tay để khai hỏa chuỗi bi plasma!'
          : 'Drag to aim the laser line on canvas, then release to launch your plasma volley!'}
      </div>
    </div>
  );
};
