import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { ensureLoudspeakerAudioSession, registerLoudspeakerContext } from '../../lib/mobileLoudspeakerAudio';
import { FireworksOverlay } from './FireworksOverlay';
import {
  applyJuiceShake,
  createJuiceState,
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

interface CityProp {
  id: number;
  x: number;
  y: number;
  size: number;
  tier: 1 | 2 | 3 | 4;
  color: string;
  accent: string;
  label: string;
  pts: number;
  falling: number; // 0 = intact, >0 spiraling into hole
}

interface RivalHole {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  color: string;
  name: string;
}

const W = 760;
const H = 430;
const WORLD = 1600;
const MATCH_SECONDS = 60;

const PROP_TEMPLATES: Array<{ tier: 1 | 2 | 3 | 4; size: number; color: string; accent: string; label: string; pts: number }> = [
  { tier: 1, size: 10, color: '#92400E', accent: '#FDE68A', label: 'Bean', pts: 12 },
  { tier: 1, size: 13, color: '#D97706', accent: '#FEF3C7', label: 'Cup', pts: 16 },
  { tier: 1, size: 15, color: '#10B981', accent: '#A7F3D0', label: 'Nut', pts: 18 },
  { tier: 2, size: 22, color: '#059669', accent: '#C6A667', label: 'Bag', pts: 34 },
  { tier: 2, size: 27, color: '#2563EB', accent: '#93C5FD', label: 'Bike', pts: 45 },
  { tier: 3, size: 36, color: '#7C3AED', accent: '#DDD6FE', label: 'Kiosk', pts: 75 },
  { tier: 3, size: 42, color: '#EA580C', accent: '#FDBA74', label: 'Van', pts: 92 },
  { tier: 4, size: 54, color: '#00552B', accent: '#FEF08A', label: 'ROAR', pts: 150 },
  { tier: 4, size: 64, color: '#B45309', accent: '#FDE047', label: 'Tower', pts: 220 },
];

export const RoarBlackHoleGame: React.FC<GameProps> = ({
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
    radius: 22,
    combo: 1,
    timeLeft: MATCH_SECONDS,
    swallowed: 0,
    rank: 1,
  });

  const pointerRef = useRef<{ active: boolean; dx: number; dy: number }>({ active: false, dx: 0, dy: 0 });
  const keysRef = useRef<Record<string, boolean>>({});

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
    (kind: 'gulp' | 'big' | 'rival' | 'finish', combo = 1) => {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];
      if (kind === 'gulp') {
        const freq = scale[(combo - 1) % scale.length];
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq * 1.18, now);
        o.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.09);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.12);
      } else if (kind === 'big' || kind === 'rival') {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(kind === 'rival' ? 210 : 150, now);
        o.frequency.exponentialRampToValueAtTime(52, now + 0.28);
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.31);
      } else if (kind === 'finish') {
        [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(n, now + idx * 0.08);
          g.gain.setValueAtTime(0.15, now + idx * 0.08);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + idx * 0.08);
          o.stop(now + idx * 0.08 + 0.26);
        });
      }
    },
    [ensureAudio]
  );

  const spawnProps = useCallback((): CityProp[] => {
    const props: CityProp[] = [];
    for (let i = 0; i < 155; i++) {
      const roll = Math.random();
      const pool =
        roll < 0.45
          ? PROP_TEMPLATES.filter((p) => p.tier === 1)
          : roll < 0.75
            ? PROP_TEMPLATES.filter((p) => p.tier === 2)
            : roll < 0.92
              ? PROP_TEMPLATES.filter((p) => p.tier === 3)
              : PROP_TEMPLATES.filter((p) => p.tier === 4);
      const tpl = pool[Math.floor(Math.random() * pool.length)];
      props.push({
        id: i + 1,
        x: 70 + Math.random() * (WORLD - 140),
        y: 70 + Math.random() * (WORLD - 140),
        size: tpl.size,
        tier: tpl.tier,
        color: tpl.color,
        accent: tpl.accent,
        label: tpl.label,
        pts: tpl.pts,
        falling: 0,
      });
    }
    return props;
  }, []);

  const stateRef = useRef({
    hx: WORLD / 2,
    hy: WORLD / 2,
    hr: 22,
    camZoom: 1,
    score: 0,
    combo: 1,
    comboTimer: 0,
    swallowed: 0,
    timeLeft: MATCH_SECONDS,
    lastSecTick: 0,
    props: [] as CityProp[],
    rivals: [] as RivalHole[],
    t: 0,
    juice: createJuiceState(W, H, 18),
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    const rank = 1 + s.rivals.filter((r) => r.r > s.hr).length;
    setHud({
      score: Math.round(s.score),
      radius: Math.round(s.hr),
      combo: s.combo,
      timeLeft: Math.max(0, Math.ceil(s.timeLeft)),
      swallowed: s.swallowed,
      rank,
    });
  }, []);

  const startGame = useCallback(() => {
    ensureAudio();
    const s = stateRef.current;
    s.hx = WORLD / 2;
    s.hy = WORLD / 2;
    s.hr = 22;
    s.camZoom = 1;
    s.score = 0;
    s.combo = 1;
    s.comboTimer = 0;
    s.swallowed = 0;
    s.timeLeft = MATCH_SECONDS;
    s.lastSecTick = performance.now();
    s.props = spawnProps();
    s.rivals = [
      { x: 340, y: 380, r: 21, vx: 1.8, vy: 1.4, color: '#F43F5E', name: 'CYBER-X' },
      { x: WORLD - 340, y: WORLD - 380, r: 24, vx: -1.7, vy: -1.3, color: '#38BDF8', name: 'NOVA-9' },
    ];
    s.juice = createJuiceState(W, H, 18);
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
    setShowFx(false);
    syncHud();
  }, [ensureAudio, spawnProps, syncHud]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const loop = (now: number) => {
      raf = window.requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const s = stateRef.current;
      s.t += 1;
      stepJuice(s.juice, W, H);

      if (phaseRef.current === 'PLAYING') {
        const dt = Math.min(0.05, (now - (s.lastSecTick || now)) / 1000);
        s.lastSecTick = now;
        s.timeLeft -= dt;

        if (s.comboTimer > 0) {
          s.comboTimer -= 1;
          if (s.comboTimer <= 0) s.combo = 1;
        }

        // Steering velocity
        let mx = 0;
        let my = 0;
        if (keysRef.current['arrowleft'] || keysRef.current['a']) mx -= 1;
        if (keysRef.current['arrowright'] || keysRef.current['d']) mx += 1;
        if (keysRef.current['arrowup'] || keysRef.current['w']) my -= 1;
        if (keysRef.current['arrowdown'] || keysRef.current['s']) my += 1;
        if (pointerRef.current.active) {
          mx = pointerRef.current.dx;
          my = pointerRef.current.dy;
        }
        const mag = Math.hypot(mx, my);
        if (mag > 0.08) {
          const speed = Math.min(6.4, 4.3 + s.hr * 0.02);
          s.hx = Math.max(s.hr, Math.min(WORLD - s.hr, s.hx + (mx / mag) * speed));
          s.hy = Math.max(s.hr, Math.min(WORLD - s.hr, s.hy + (my / mag) * speed));
        }

        // Smooth camera zoom out as vortex grows massive
        const targetZoom = Math.max(0.52, Math.min(1.05, 24 / (s.hr * 0.55 + 11)));
        s.camZoom += (targetZoom - s.camZoom) * 0.05;

        // Swallow city props
        for (const p of s.props) {
          if (p.falling >= 1) continue;
          const dx = s.hx - p.x;
          const dy = s.hy - p.y;
          const dist = Math.hypot(dx, dy);
          if (p.falling > 0) {
            p.x += dx * 0.22;
            p.y += dy * 0.22;
            p.falling += 0.14;
            if (p.falling >= 1) {
              s.swallowed += 1;
              s.combo = Math.min(8, s.combo + 1);
              s.comboTimer = 85;
              const mult = 1 + (s.combo - 1) * 0.18;
              s.score += p.pts * mult;
              s.hr = Math.min(118, s.hr + p.size * 0.048);
              playSfx(p.tier >= 3 ? 'big' : 'gulp', s.combo);
              if (p.tier >= 3) {
                triggerBombExplosion(s.juice, W / 2, H / 2, p.tier === 4 ? 'mega' : 'medium', '#C6A667');
                triggerPraise(
                  s.juice,
                  p.tier === 4 ? (isVi ? 'NUỐT CHỬNG THÁP!!' : 'TOWER ABSORBED!!') : isVi ? `COMBO x${s.combo}!` : `COMBO x${s.combo}!`,
                  W / 2,
                  H / 2 - 58,
                  p.tier === 4 ? 'fire' : 'gold',
                  `+${Math.round(p.pts * mult)}`
                );
              }
            }
          } else if (dist < s.hr * 1.15 && s.hr >= p.size * 1.02) {
            // Pull into vortex!
            p.falling = 0.08;
          } else if (dist < s.hr * 1.65 && s.hr >= p.size * 1.02) {
            // Gentle gravity suction preview
            p.x += (dx / Math.max(1, dist)) * 1.6;
            p.y += (dy / Math.max(1, dist)) * 1.6;
          }
        }

        // Respawn extra props if cleared
        const aliveCount = s.props.filter((p) => p.falling < 1).length;
        if (aliveCount < 70) {
          const extra = spawnProps().slice(0, 45);
          s.props.push(...extra);
        }

        // Update Rival AI Holes
        for (let i = s.rivals.length - 1; i >= 0; i--) {
          const r = s.rivals[i];
          r.x += r.vx;
          r.y += r.vy;
          if (r.x < 80 || r.x > WORLD - 80) r.vx *= -1;
          if (r.y < 80 || r.y > WORLD - 80) r.vy *= -1;
          r.r = Math.min(68, r.r + 0.008);
          const dist = Math.hypot(s.hx - r.x, s.hy - r.y);
          if (dist < s.hr * 0.9 && s.hr > r.r * 1.14) {
            // Player absorbs Rival Hole!
            s.score += 360;
            s.hr = Math.min(118, s.hr + 11);
            triggerLightning(s.juice, W / 2 - 140, 40, W / 2 + 140, H - 40, '#FEF08A', true);
            triggerBombExplosion(s.juice, W / 2, H / 2, 'mega', '#34D399');
            triggerPraise(s.juice, isVi ? 'NUỐT ĐỐI THỦ +360!' : 'RIVAL ABSORBED +360!', W / 2, H / 2 - 64, 'lightning');
            playSfx('rival');
            s.rivals.splice(i, 1);
          }
        }

        if (s.t % 8 === 0) syncHud();

        if (s.timeLeft <= 0) {
          phaseRef.current = 'GAME_OVER';
          setPhase('GAME_OVER');
          setShowFx(s.score >= (config?.min_score_to_win || 420));
          playSfx('finish');
          syncHud();
          onSaveProgress?.({
            currentLevel: Math.max(1, Math.floor(s.hr / 25)),
            maxLevel: Math.max(savedProgress?.max_level || 1, Math.floor(s.hr / 25)),
            bestScore: Math.max(savedProgress?.best_score || 0, Math.round(s.score)),
            incrementPlay: true,
          });
        }
      }

      // === RENDER 60FPS ESPRESSO VORTEX WORLD ===
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);
      ctx.fillStyle = '#06150F';
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(s.camZoom, s.camZoom);
      ctx.translate(-s.hx, -s.hy);

      // City grid floor
      ctx.fillStyle = '#0B1F17';
      ctx.fillRect(0, 0, WORLD, WORLD);
      ctx.strokeStyle = 'rgba(198,166,103,0.12)';
      ctx.lineWidth = 2;
      for (let g = 0; g <= WORLD; g += 100) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, WORLD);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, g);
        ctx.lineTo(WORLD, g);
        ctx.stroke();
      }
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 6;
      ctx.strokeRect(0, 0, WORLD, WORLD);

      // Draw Rival Holes
      for (const r of s.rivals) {
        ctx.save();
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#020604';
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(r.name, r.x, r.y - r.r - 8);
        ctx.restore();
      }

      // Draw Player Glowing Accretion Vortex
      ctx.save();
      const pulse = Math.sin(s.t * 0.14) * 3;
      const fever = s.combo >= 4;
      const ringGrad = ctx.createRadialGradient(s.hx, s.hy, s.hr * 0.65, s.hx, s.hy, s.hr + 18 + pulse);
      ringGrad.addColorStop(0, '#010503');
      ringGrad.addColorStop(0.7, fever ? 'rgba(250,204,21,0.85)' : 'rgba(52,211,153,0.72)');
      ringGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ringGrad;
      ctx.beginPath();
      ctx.arc(s.hx, s.hy, s.hr + 18 + pulse, 0, Math.PI * 2);
      ctx.fill();

      // Core singularity
      ctx.fillStyle = '#010503';
      ctx.beginPath();
      ctx.arc(s.hx, s.hy, s.hr, 0, Math.PI * 2);
      ctx.fill();

      // Spinning vortex arcs
      ctx.strokeStyle = fever ? '#FEF08A' : '#C6A667';
      ctx.lineWidth = 3;
      for (let a = 0; a < 3; a++) {
        const ang = s.t * 0.09 + (a * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(s.hx, s.hy, s.hr - 4, ang, ang + 1.15);
        ctx.stroke();
      }
      ctx.restore();

      // Draw City Props
      for (const p of s.props) {
        if (p.falling >= 1) continue;
        const sc = 1 - p.falling * 0.85;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.falling * 5);
        ctx.scale(sc, sc);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 2;
        if (p.tier === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillRect(-p.size * 0.78, -p.size * 0.78, p.size * 1.56, p.size * 1.56);
          ctx.strokeRect(-p.size * 0.78, -p.size * 0.78, p.size * 1.56, p.size * 1.56);
          if (p.tier >= 3) {
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `900 ${Math.max(10, Math.round(p.size * 0.3))}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(p.label, 0, 0);
          }
        }
        ctx.restore();
      }

      ctx.restore(); // end camera
      drawJuiceOverlay(ctx, s.juice, W, H);
      ctx.restore();
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [config?.min_score_to_win, isVi, onSaveProgress, playSfx, savedProgress?.best_score, savedProgress?.max_level, spawnProps, syncHud]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>, active: boolean) => {
    if (!active) {
      pointerRef.current.active = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    pointerRef.current = {
      active: true,
      dx: e.clientX - cx,
      dy: e.clientY - cy,
    };
  };

  const minWinScore = config?.min_score_to_win || 420;

  return (
    <div className="rounded-2xl bg-[#07140F] text-[#F4F1EA] border border-[#C6A667]/30 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-[#040C09] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-[#C6A667]">{isVi ? 'ĐIỂM:' : 'SCORE:'} {hud.score}</span>
          <span className="text-emerald-400 font-bold">{isVi ? 'KÍCH THƯỚC:' : 'SIZE:'} {hud.radius}m</span>
          <span className="text-amber-300 font-bold inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" /> x{hud.combo}
          </span>
          <span className={`font-black ${hud.timeLeft <= 10 ? 'text-rose-400 animate-pulse' : 'text-sky-300'}`}>
            ⏱ {hud.timeLeft}s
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
            <>
              <button
                type="button"
                onClick={() => {
                  const next = phase === 'PLAYING' ? 'PAUSED' : 'PLAYING';
                  phaseRef.current = next;
                  stateRef.current.lastSecTick = performance.now();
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
          onPointerDown={(e) => handlePointer(e, true)}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') handlePointer(e, true);
          }}
          onPointerUp={(e) => handlePointer(e, false)}
          onPointerLeave={(e) => handlePointer(e, false)}
          className="w-full max-w-[760px] aspect-[760/430] rounded-xl border border-white/10 touch-none cursor-crosshair"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#040C09]/90 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
              {isVi ? 'HỐ ĐEN NUỐT CHỬNG 360° · 60 GIÂY · COMBO x8' : '360° VORTEX ABSORBER · 60 SECONDS · x8 FEVER'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
              {isVi ? 'ROAR Espresso Vortex · Hố Đen Thành Phố' : 'ROAR Espresso Vortex · Hole.io Arena'}
            </h3>
            <p className="text-xs sm:text-sm text-white/75 max-w-md">
              {isVi
                ? 'Chạm kéo trên màn hình (hoặc dùng WASD / Mũi tên) lái Hố Đen Espresso nuốt từ Hạt Cà Phê, Xe Giao Hàng, Quầy Café đến cả Tháp Rang & Hố Đen đối thủ!'
                : 'Drag anywhere (or use WASD/Arrows) to steer your Espresso Vortex — swallow beans, scooters, kiosks, roastery towers, and rival vortexes!'}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-7 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-[#C6A667]" />
              <span>{isVi ? 'Kích Hoạt Hố Đen' : 'Unleash Vortex'}</span>
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#040C09]/92 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <Trophy className={`w-12 h-12 ${hud.score >= minWinScore ? 'text-[#C6A667]' : 'text-white/40'}`} />
            <h3 className="text-2xl font-bold text-white">
              {isVi ? `Hố Đen Khổng Lồ ${hud.radius}m · Hạng #${hud.rank}!` : `Colossal ${hud.radius}m Vortex · Rank #${hud.rank}!`}
            </h3>
            <p className="text-sm font-mono text-[#C6A667]">
              {isVi ? `Tổng điểm: ${hud.score} · Đã nuốt ${hud.swallowed} mục tiêu` : `Score: ${hud.score} · Absorbed ${hud.swallowed} targets`}
            </p>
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
          ? 'Mẹo: Chạm giữ & di chuyển ngón tay (hoặc chuột / WASD) để điều khiển Hố Đen 360° — nuốt liên tiếp để lên Combo x8!'
          : 'Tip: Touch & drag (or mouse / WASD) to steer your 360° Vortex — chain swallows for x8 Fever!'}
      </div>
    </div>
  );
};
