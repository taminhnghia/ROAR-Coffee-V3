import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Pause, Play, RotateCcw, Shield, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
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

interface LaserGate {
  x: number;
  lane: 'top' | 'bottom' | 'mid';
  w: number;
  h: number;
  kind: 'laser' | 'crystal';
  broken?: boolean;
}

interface BeanOrb {
  x: number;
  y: number;
  collected?: boolean;
}

const W = 760;
const H = 390;
const CEIL_Y = 58;
const FLOOR_Y = H - 58;

export const RoarGravityDashGame: React.FC<GameProps> = ({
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
    distance: 0,
    speedTier: 1,
    shield: false,
    beans: 0,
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
    (kind: 'flip' | 'bean' | 'shatter' | 'crash' | 'shield') => {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g);
      g.connect(ctx.destination);
      if (kind === 'flip') {
        o.type = 'triangle';
        o.frequency.setValueAtTime(280, now);
        o.frequency.exponentialRampToValueAtTime(760, now + 0.09);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        o.start(now);
        o.stop(now + 0.12);
      } else if (kind === 'bean') {
        o.type = 'sine';
        o.frequency.setValueAtTime(660, now);
        o.frequency.exponentialRampToValueAtTime(990, now + 0.08);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        o.start(now);
        o.stop(now + 0.11);
      } else if (kind === 'shield') {
        [523.25, 783.99, 1046.5].forEach((n, idx) => {
          const osc = ctx.createOscillator();
          const gn = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(n, now + idx * 0.06);
          gn.gain.setValueAtTime(0.13, now + idx * 0.06);
          gn.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.2);
          osc.connect(gn);
          gn.connect(ctx.destination);
          osc.start(now + idx * 0.06);
          osc.stop(now + idx * 0.06 + 0.21);
        });
      } else if (kind === 'shatter') {
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(340, now);
        o.frequency.exponentialRampToValueAtTime(72, now + 0.22);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        o.start(now);
        o.stop(now + 0.25);
      } else if (kind === 'crash') {
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(190, now);
        o.frequency.exponentialRampToValueAtTime(48, now + 0.34);
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        o.start(now);
        o.stop(now + 0.37);
      }
    },
    [ensureAudio]
  );

  const stateRef = useRef({
    px: 150,
    py: FLOOR_Y - 18,
    pvy: 0,
    gravityDir: 1 as 1 | -1,
    rot: 0,
    speed: 6.2,
    distance: 0,
    score: 0,
    beans: 0,
    shield: true,
    shieldCharge: 0,
    invuln: 0,
    spawnCd: 30,
    gates: [] as LaserGate[],
    orbs: [] as BeanOrb[],
    ribbon: [] as Array<{ x: number; y: number }>,
    t: 0,
    juice: createJuiceState(W, H, 28),
  });

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      score: Math.round(s.score),
      distance: Math.round(s.distance),
      speedTier: Math.min(5, 1 + Math.floor(s.distance / 320)),
      shield: s.shield,
      beans: s.beans,
    });
  }, []);

  const flipGravity = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    const s = stateRef.current;
    s.gravityDir = s.gravityDir === 1 ? -1 : 1;
    s.pvy = s.gravityDir * 5.2;
    playSfx('flip');
    triggerLightning(s.juice, s.px - 22, s.py, s.px + 10, s.py - s.gravityDir * 24, '#38BDF8', false);
  }, [playSfx]);

  const startGame = useCallback(() => {
    ensureAudio();
    const s = stateRef.current;
    s.py = FLOOR_Y - 18;
    s.pvy = 0;
    s.gravityDir = 1;
    s.rot = 0;
    s.speed = 6.2;
    s.distance = 0;
    s.score = 0;
    s.beans = 0;
    s.shield = true;
    s.shieldCharge = 0;
    s.invuln = 0;
    s.spawnCd = 38;
    s.gates = [];
    s.orbs = [];
    s.ribbon = [];
    s.juice = createJuiceState(W, H, 28);
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
    setShowFx(false);
    syncHud();
    playSfx('shield');
  }, [ensureAudio, playSfx, syncHud]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        if (phaseRef.current === 'PLAYING') flipGravity();
        else if (phaseRef.current === 'TITLE_MENU') startGame();
      }
    };
    window.addEventListener('keydown', onDown);
    return () => window.removeEventListener('keydown', onDown);
  }, [flipGravity, startGame]);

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

      const zoneIndex = Math.min(3, Math.floor(s.distance / 320));
      const zoneColors = ['#34D399', '#FACC15', '#38BDF8', '#F472B6'];
      const neon = zoneColors[zoneIndex];

      if (phaseRef.current === 'PLAYING') {
        s.speed = Math.min(12.2, 6.2 + s.distance * 0.0038);
        s.distance += s.speed * 0.14;
        s.score += s.speed * 0.095;
        if (s.invuln > 0) s.invuln -= 1;

        // Gravity physics
        s.pvy += s.gravityDir * 1.18;
        s.py += s.pvy;
        if (s.py > FLOOR_Y - 18) {
          s.py = FLOOR_Y - 18;
          s.pvy = 0;
        }
        if (s.py < CEIL_Y + 18) {
          s.py = CEIL_Y + 18;
          s.pvy = 0;
        }
        s.rot += s.gravityDir * 0.14;

        // Luminous ribbon trail
        s.ribbon.push({ x: s.px, y: s.py });
        for (const r of s.ribbon) r.x -= s.speed;
        if (s.ribbon.length > 26) s.ribbon.shift();

        // Spawn obstacles & golden coffee bean arcs
        s.spawnCd -= 1;
        if (s.spawnCd <= 0) {
          const laneRoll = Math.random();
          const lane: 'top' | 'bottom' | 'mid' = laneRoll < 0.42 ? 'bottom' : laneRoll < 0.84 ? 'top' : 'mid';
          const isCrystal = Math.random() < 0.25;
          const h = lane === 'mid' ? 66 : 74 + Math.random() * 44;
          s.gates.push({
            x: W + 40,
            lane,
            w: isCrystal ? 26 : 22,
            h,
            kind: isCrystal ? 'crystal' : 'laser',
          });

          // Bean arc on safe lane
          const safeY = lane === 'bottom' ? CEIL_Y + 42 : lane === 'top' ? FLOOR_Y - 42 : FLOOR_Y - 38;
          for (let i = 0; i < 3; i++) {
            s.orbs.push({ x: W + 40 + i * 32, y: safeY });
          }
          s.spawnCd = Math.max(26, Math.round(62 - s.speed * 2.5));
        }

        // Update beans
        for (const orb of s.orbs) {
          orb.x -= s.speed;
          if (!orb.collected && Math.hypot(orb.x - s.px, orb.y - s.py) < 28) {
            orb.collected = true;
            s.beans += 1;
            s.score += 25;
            s.shieldCharge += 1;
            playSfx('bean');
            if (!s.shield && s.shieldCharge >= 8) {
              s.shield = true;
              s.shieldCharge = 0;
              playSfx('shield');
              triggerPraise(s.juice, isVi ? 'KHIÊN ESPRESSO!' : 'SHIELD ONLINE!', s.px + 60, s.py - 30, 'emerald');
            }
          }
        }
        s.orbs = s.orbs.filter((o) => o.x > -30 && !o.collected);

        // Update laser gates & collisions
        for (const g of s.gates) {
          g.x -= s.speed;
          if (g.broken) continue;
          const gy = g.lane === 'top' ? CEIL_Y : g.lane === 'bottom' ? FLOOR_Y - g.h : (CEIL_Y + FLOOR_Y) / 2 - g.h / 2;
          const hitX = s.px + 13 > g.x && s.px - 13 < g.x + g.w;
          const hitY = s.py + 13 > gy && s.py - 13 < gy + g.h;
          if (hitX && hitY && s.invuln <= 0) {
            if (s.shield || g.kind === 'crystal') {
              g.broken = true;
              if (g.kind !== 'crystal') {
                s.shield = false;
                s.shieldCharge = 0;
              }
              s.invuln = 24;
              s.score += 120;
              triggerBombExplosion(s.juice, g.x + g.w / 2, s.py, 'mega', '#FEF08A');
              triggerLightning(s.juice, s.px, s.py, g.x + 80, gy, neon, true);
              triggerPraise(s.juice, isVi ? 'PHÁ RÀO +120!' : 'SHATTER +120!', s.px + 75, s.py - 35, 'fire');
              playSfx('shatter');
            } else {
              triggerBombExplosion(s.juice, s.px, s.py, 'mega', '#F43F5E');
              playSfx('crash');
              phaseRef.current = 'GAME_OVER';
              setPhase('GAME_OVER');
              setShowFx(s.score >= (config?.min_score_to_win || 360));
              syncHud();
              onSaveProgress?.({
                currentLevel: zoneIndex + 1,
                maxLevel: Math.max(savedProgress?.max_level || 1, zoneIndex + 1),
                bestScore: Math.max(savedProgress?.best_score || 0, Math.round(s.score)),
                incrementPlay: true,
              });
            }
          }
        }
        s.gates = s.gates.filter((g) => g.x > -50);

        if (s.t % 6 === 0) syncHud();
      }

      // === RENDER 60FPS GRAVITY DASH TUNNEL ===
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);

      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#040F0B');
      bg.addColorStop(0.5, '#071E17');
      bg.addColorStop(1, '#040B08');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Parallax cyber speed stripes
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1.5;
      const offset = (s.t * s.speed) % 64;
      for (let x = -offset; x < W + 64; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, CEIL_Y);
        ctx.lineTo(x - 24, FLOOR_Y);
        ctx.stroke();
      }

      drawChillAtmosphere(ctx, s.juice, W, H);

      // Glowing Ceiling & Floor Rails
      ctx.save();
      ctx.fillStyle = '#030A07';
      ctx.fillRect(0, 0, W, CEIL_Y);
      ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.shadowColor = neon;
      ctx.shadowBlur = 16;
      ctx.strokeStyle = neon;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, CEIL_Y);
      ctx.lineTo(W, CEIL_Y);
      ctx.moveTo(0, FLOOR_Y);
      ctx.lineTo(W, FLOOR_Y);
      ctx.stroke();
      ctx.restore();

      // Luminous Ribbon Trail
      if (s.ribbon.length > 2) {
        ctx.save();
        ctx.shadowColor = neon;
        ctx.shadowBlur = 16;
        ctx.strokeStyle = neon;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        s.ribbon.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      // Golden Bean Orbs
      for (const o of s.orbs) {
        ctx.save();
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(o.x, o.y, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Laser & Crystal Obstacles
      for (const g of s.gates) {
        if (g.broken) continue;
        const gy = g.lane === 'top' ? CEIL_Y : g.lane === 'bottom' ? FLOOR_Y - g.h : (CEIL_Y + FLOOR_Y) / 2 - g.h / 2;
        ctx.save();
        const col = g.kind === 'crystal' ? '#38BDF8' : '#F43F5E';
        ctx.shadowColor = col;
        ctx.shadowBlur = 16;
        ctx.fillStyle = col;
        ctx.fillRect(g.x, gy, g.w, g.h);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(g.x + g.w * 0.35, gy + 4, g.w * 0.3, g.h - 8);
        ctx.restore();
      }

      // Player Neon Diamond Core
      ctx.save();
      ctx.translate(s.px, s.py);
      if (s.shield) {
        ctx.strokeStyle = '#FEF08A';
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.rotate(s.rot);
      ctx.shadowColor = neon;
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = neon;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.lineTo(17, 0);
      ctx.lineTo(0, 17);
      ctx.lineTo(-17, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawJuiceOverlay(ctx, s.juice, W, H);
      ctx.restore();
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [config?.min_score_to_win, isVi, onSaveProgress, playSfx, savedProgress?.best_score, savedProgress?.max_level, syncHud]);

  const minWinScore = config?.min_score_to_win || 360;

  return (
    <div className="rounded-2xl bg-[#07140F] text-[#F4F1EA] border border-[#C6A667]/30 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-[#040C09] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-bold text-[#C6A667]">{isVi ? 'ĐIỂM:' : 'SCORE:'} {hud.score}</span>
          <span className="text-emerald-400 font-bold">{hud.distance}m</span>
          <span className="text-sky-300 font-bold">SPEED x{hud.speedTier}</span>
          <span className={`inline-flex items-center gap-1 font-bold ${hud.shield ? 'text-amber-300' : 'text-white/40'}`}>
            <Shield className="w-3.5 h-3.5" /> {hud.shield ? (isVi ? 'KHIÊN BẬT' : 'SHIELD ON') : (isVi ? 'ĐANG NẠP' : 'CHARGING')}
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
          onPointerDown={() => {
            if (phaseRef.current === 'PLAYING') flipGravity();
          }}
          className="w-full max-w-[760px] aspect-[760/390] rounded-xl border border-white/10 touch-none cursor-pointer"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#040C09]/90 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
              {isVi ? '1 CHẠM ĐẢO TRỌNG LỰC · PHÁ TƯỜNG PHA LÊ · TỐC ĐỘ ÁNH SÁNG' : '1-TAP GRAVITY FLIP · SHATTER CRYSTALS · HYPER SPEED'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
              {isVi ? 'ROAR Gravity Dash · Đảo Trọng Lực Neon' : 'ROAR Gravity Dash · Neon Light Runner'}
            </h3>
            <p className="text-xs sm:text-sm text-white/75 max-w-md">
              {isVi
                ? 'Chạm màn hình (hoặc bấm Space) để đảo trọng lực tức thì giữa trần & sàn, né cổng laser đỏ, đâm vỡ tường pha lê xanh và gom hạt cà phê nạp Khiên Espresso!'
                : 'Tap anywhere (or press Space) to flip gravity between floor & ceiling, dodge crimson lasers, smash cyan crystals, and charge your Espresso Shield!'}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-7 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-[#C6A667]" />
              <span>{isVi ? 'Phóng Tốc Ngay' : 'Launch Dash'}</span>
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#040C09]/92 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <Trophy className={`w-12 h-12 ${hud.score >= minWinScore ? 'text-[#C6A667]' : 'text-white/40'}`} />
            <h3 className="text-2xl font-bold text-white">
              {isVi ? `Cán mốc ${hud.distance}m · Tốc độ x${hud.speedTier}!` : `Reached ${hud.distance}m · Speed x${hud.speedTier}!`}
            </h3>
            <p className="text-sm font-mono text-[#C6A667]">
              {isVi ? `Tổng điểm: ${hud.score} · Hạt đã gom: ${hud.beans}` : `Score: ${hud.score} · Beans: ${hud.beans}`}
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
                <span>{isVi ? 'Chạy Lại' : 'Run Again'}</span>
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

      <div className="px-4 py-2.5 bg-[#06110C] border-t border-white/10 flex items-center justify-center">
        <button
          type="button"
          onPointerDown={() => {
            if (phaseRef.current === 'PLAYING') flipGravity();
            else if (phaseRef.current === 'TITLE_MENU') startGame();
          }}
          className="w-full max-w-sm h-11 rounded-xl bg-[#C6A667] active:bg-amber-300 text-[#111111] font-extrabold text-xs tracking-wide cursor-pointer select-none"
        >
          {isVi ? '⚡ CHẠM ĐẢO TRỌNG LỰC (SPACE)' : '⚡ TAP TO FLIP GRAVITY (SPACE)'}
        </button>
      </div>
    </div>
  );
};
