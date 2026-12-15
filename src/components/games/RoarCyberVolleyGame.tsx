import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Pause, Play, RotateCcw, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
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

const W = 760;
const H = 420;
const FLOOR_Y = 372;
const NET_X = W / 2;
const NET_H = 128;
const WIN_POINTS = 7;

export const RoarCyberVolleyGame: React.FC<GameProps> = ({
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
    pPts: 0,
    aiPts: 0,
    score: 0,
    rally: 0,
    overdrive: 0,
    round: 1,
    victory: false,
  });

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
    (kind: 'hit' | 'spike' | 'jump' | 'score' | 'miss' | 'win' | 'charge') => {
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (kind === 'hit') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.08);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now);
        osc.stop(now + 0.12);
      } else if (kind === 'spike') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(62, now + 0.28);
        gain.gain.setValueAtTime(0.28, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.31);

        const hi = ctx.createOscillator();
        const hg = ctx.createGain();
        hi.type = 'square';
        hi.frequency.setValueAtTime(1120, now);
        hi.frequency.exponentialRampToValueAtTime(420, now + 0.18);
        hg.gain.setValueAtTime(0.13, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        hi.connect(hg);
        hg.connect(ctx.destination);
        hi.start(now);
        hi.stop(now + 0.21);
      } else if (kind === 'jump') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.11);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.13);
      } else if (kind === 'charge') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(1040, now + 0.18);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.21);
      } else if (kind === 'score' || kind === 'win') {
        const notes = kind === 'win' ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
        notes.forEach((n, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(n, now + idx * 0.08);
          g.gain.setValueAtTime(0.16, now + idx * 0.08);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.24);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + idx * 0.08);
          o.stop(now + idx * 0.08 + 0.25);
        });
      } else if (kind === 'miss') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(185, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.24);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        osc.start(now);
        osc.stop(now + 0.27);
      }
    },
    [ensureAudio]
  );

  const stateRef = useRef({
    px: 170,
    py: FLOOR_Y - 34,
    pvx: 0,
    pvy: 0,
    pSpikeCd: 0,
    aix: W - 170,
    aiy: FLOOR_Y - 34,
    aivx: 0,
    aivy: 0,
    bx: 190,
    by: 170,
    bvx: 2.2,
    bvy: -2.8,
    meteor: false,
    trail: [] as Array<{ x: number; y: number; meteor: boolean }>,
    pPts: 0,
    aiPts: 0,
    score: 0,
    rally: 0,
    overdrive: 35,
    round: 1,
    servePause: 45,
    hitStop: 0,
    t: 0,
    juice: createJuiceState(W, H, 26),
  });

  const syncHud = useCallback((victory = false) => {
    const s = stateRef.current;
    setHud({
      pPts: s.pPts,
      aiPts: s.aiPts,
      score: Math.round(s.score),
      rally: s.rally,
      overdrive: Math.min(100, Math.round(s.overdrive)),
      round: s.round,
      victory,
    });
  }, []);

  const resetRally = useCallback((server: 'player' | 'ai') => {
    const s = stateRef.current;
    s.px = 170;
    s.py = FLOOR_Y - 34;
    s.pvx = 0;
    s.pvy = 0;
    s.aix = W - 170;
    s.aiy = FLOOR_Y - 34;
    s.aivx = 0;
    s.aivy = 0;
    s.bx = server === 'player' ? 185 : W - 185;
    s.by = 155;
    s.bvx = server === 'player' ? 2.1 : -2.1;
    s.bvy = -2.2;
    s.meteor = false;
    s.trail = [];
    s.rally = 0;
    s.servePause = 42;
  }, []);

  const triggerSpike = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    const s = stateRef.current;
    if (s.pSpikeCd > 0) return;
    s.pSpikeCd = 20;
    const dx = s.bx - s.px;
    const dy = s.by - (s.py - 8);
    const dist = Math.hypot(dx, dy);
    if (dist < 94) {
      const superSpike = s.overdrive >= 100;
      s.bvx = superSpike ? 13.8 : 10.6;
      s.bvy = superSpike ? 5.2 : 3.2;
      s.meteor = true;
      s.rally += 1;
      s.score += superSpike ? 95 : 40;
      if (superSpike) {
        s.overdrive = 0;
        s.hitStop = 6;
        triggerLightning(s.juice, s.px, s.py - 24, s.bx + 120, s.by + 60, '#FEF08A', true);
        triggerBombExplosion(s.juice, s.bx, s.by, 'mega', '#F97316');
        triggerPraise(s.juice, isVi ? 'METEOR SPIKE!!' : 'METEOR SPIKE!!', NET_X, 110, 'fire', '+95 PTS');
      } else {
        s.overdrive = Math.min(100, s.overdrive + 28);
        triggerBombExplosion(s.juice, s.bx, s.by, 'medium', '#22D3EE');
        triggerPraise(s.juice, isVi ? 'ĐẬP PLASMA!' : 'PLASMA SPIKE!', s.bx, s.by - 28, 'lightning');
      }
      playSfx('spike');
      syncHud(false);
    } else {
      // Quick dive dash forward
      s.pvx = keysRef.current['arrowleft'] || keysRef.current['a'] ? -9.5 : 9.5;
      playSfx('jump');
    }
  }, [isVi, playSfx, syncHud]);

  const doJump = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    const s = stateRef.current;
    if (s.py >= FLOOR_Y - 36) {
      s.pvy = -12.6;
      playSfx('jump');
    }
  }, [playSfx]);

  const startGame = useCallback(() => {
    ensureAudio();
    const s = stateRef.current;
    s.pPts = 0;
    s.aiPts = 0;
    s.score = 0;
    s.overdrive = 40;
    s.round = 1;
    s.hitStop = 0;
    s.juice = createJuiceState(W, H, 26);
    resetRally('player');
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
    setShowFx(false);
    syncHud(false);
    playSfx('charge');
  }, [ensureAudio, playSfx, resetRally, syncHud]);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (phaseRef.current === 'PLAYING') {
        if (k === 'w' || k === 'arrowup' || k === ' ') doJump();
        if (k === 'shift' || k === 'e' || k === 'f') triggerSpike();
      }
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
  }, [doJump, triggerSpike]);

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

      if (phaseRef.current === 'PLAYING') {
        if (s.hitStop > 0) {
          s.hitStop -= 1;
        } else {
          if (s.pSpikeCd > 0) s.pSpikeCd -= 1;

          // Player horizontal movement
          const moveL = keysRef.current['arrowleft'] || keysRef.current['a'];
          const moveR = keysRef.current['arrowright'] || keysRef.current['d'];
          if (moveL) s.pvx = Math.max(-7.2, s.pvx - 1.45);
          else if (moveR) s.pvx = Math.min(7.2, s.pvx + 1.45);
          else s.pvx *= 0.8;

          s.px = Math.max(36, Math.min(NET_X - 36, s.px + s.pvx));
          s.pvy += 0.62;
          s.py += s.pvy;
          if (s.py >= FLOOR_Y - 34) {
            s.py = FLOOR_Y - 34;
            s.pvy = 0;
          }

          // Smart escalating AI opponent
          const aiSpeed = 4.2 + s.round * 0.65;
          const targetX = s.bx > NET_X - 20 ? Math.min(W - 40, Math.max(NET_X + 42, s.bx + 14)) : W - 165;
          const diffAi = targetX - s.aix;
          if (Math.abs(diffAi) > 8) {
            s.aivx = Math.sign(diffAi) * Math.min(aiSpeed, Math.abs(diffAi) * 0.25);
          } else {
            s.aivx *= 0.8;
          }
          s.aix = Math.max(NET_X + 38, Math.min(W - 36, s.aix + s.aivx));
          if (s.bx > NET_X + 10 && Math.abs(s.bx - s.aix) < 58 && s.by < FLOOR_Y - 88 && s.aiy >= FLOOR_Y - 35) {
            s.aivy = -11.4;
          }
          s.aivy += 0.62;
          s.aiy += s.aivy;
          if (s.aiy >= FLOOR_Y - 34) {
            s.aiy = FLOOR_Y - 34;
            s.aivy = 0;
          }

          if (s.servePause > 0) {
            s.servePause -= 1;
          } else {
            // Ball physics
            s.bvy += s.meteor ? 0.36 : 0.32;
            s.bx += s.bvx;
            s.by += s.bvy;

            // Walls & ceiling
            if (s.bx < 18) {
              s.bx = 18;
              s.bvx = Math.abs(s.bvx) * 0.9;
            }
            if (s.bx > W - 18) {
              s.bx = W - 18;
              s.bvx = -Math.abs(s.bvx) * 0.9;
            }
            if (s.by < 18) {
              s.by = 18;
              s.bvy = Math.abs(s.bvy) * 0.85;
            }

            // Net collision
            const netTop = FLOOR_Y - NET_H;
            if (Math.abs(s.bx - NET_X) < 22 && s.by > netTop - 16) {
              if (s.by < netTop + 10 && s.bvy > 0) {
                s.by = netTop - 16;
                s.bvy = -Math.abs(s.bvy) * 0.78;
                s.bvx += s.bx < NET_X ? -1.5 : 1.5;
              } else {
                s.bvx = s.bx < NET_X ? -Math.abs(s.bvx) * 0.85 : Math.abs(s.bvx) * 0.85;
                s.bx = s.bx < NET_X ? NET_X - 23 : NET_X + 23;
              }
              triggerLightning(s.juice, NET_X, netTop, NET_X, FLOOR_Y, '#34D399', false);
            }

            // Player collision (capsule circle)
            const pdx = s.bx - s.px;
            const pdy = s.by - (s.py - 4);
            const pDist = Math.hypot(pdx, pdy);
            if (pDist < 52 && pDist > 0.01) {
              const nx = pdx / pDist;
              const ny = pdy / pDist;
              s.bx = s.px + nx * 53;
              s.by = s.py - 4 + ny * 53;
              const inAir = s.py < FLOOR_Y - 56;
              const speed = inAir ? 10.6 : 9.1;
              s.bvx = nx * speed + s.pvx * 0.35 + (inAir ? 2.4 : 0.8);
              s.bvy = Math.min(-5.8, ny * speed - (inAir ? 1.2 : 2.8));
              s.meteor = inAir && Math.abs(s.bvx) > 9.5;
              s.rally += 1;
              s.overdrive = Math.min(100, s.overdrive + (inAir ? 24 : 15));
              s.score += 18 + s.rally * 4;
              playSfx(s.meteor ? 'spike' : 'hit');
              if (s.overdrive >= 100) {
                playSfx('charge');
              }
              syncHud(false);
            }

            // AI collision
            const adx = s.bx - s.aix;
            const ady = s.by - (s.aiy - 4);
            const aDist = Math.hypot(adx, ady);
            if (aDist < 52 && aDist > 0.01) {
              const nx = adx / aDist;
              const ny = ady / aDist;
              s.bx = s.aix + nx * 53;
              s.by = s.aiy - 4 + ny * 53;
              const aiSpiking = s.aiy < FLOOR_Y - 58;
              s.bvx = -Math.abs(nx * 8.4 + (aiSpiking ? 2.2 : 1.1));
              s.bvy = Math.min(-5.6, ny * 8.8 - 2.4);
              s.meteor = false;
              s.rally += 1;
              playSfx('hit');
              syncHud(false);
            }

            // Ball trail
            s.trail.push({ x: s.bx, y: s.by, meteor: s.meteor });
            if (s.trail.length > 18) s.trail.shift();

            // Floor score check
            if (s.by >= FLOOR_Y - 16) {
              const playerScored = s.bx >= NET_X;
              if (playerScored) {
                s.pPts += 1;
                s.score += 85 + s.rally * 15 + (s.meteor ? 60 : 0);
                triggerBombExplosion(s.juice, s.bx, FLOOR_Y - 10, s.meteor ? 'mega' : 'medium', '#C6A667');
                triggerPraise(
                  s.juice,
                  s.meteor ? (isVi ? 'SIÊU PHẨM!!' : 'ACE METEOR!!') : isVi ? '+1 ĐIỂM!' : 'POINT!',
                  s.bx,
                  FLOOR_Y - 70,
                  s.meteor ? 'fire' : 'gold',
                  `+${85 + s.rally * 15}`
                );
                playSfx('score');
              } else {
                s.aiPts += 1;
                triggerBombExplosion(s.juice, s.bx, FLOOR_Y - 10, 'medium', '#F43F5E');
                playSfx('miss');
              }

              if (s.pPts >= WIN_POINTS || s.aiPts >= WIN_POINTS) {
                const victory = s.pPts >= WIN_POINTS;
                if (victory) {
                  s.score += 220;
                  setShowFx(true);
                  playSfx('win');
                }
                phaseRef.current = 'GAME_OVER';
                setPhase('GAME_OVER');
                syncHud(victory);
                onSaveProgress?.({
                  currentLevel: s.round,
                  maxLevel: Math.max(savedProgress?.max_level || 1, victory ? s.round + 1 : s.round),
                  bestScore: Math.max(savedProgress?.best_score || 0, Math.round(s.score)),
                  incrementPlay: true,
                });
              } else {
                s.round = Math.min(3, 1 + Math.floor((s.pPts + s.aiPts) / 4));
                resetRally(playerScored ? 'player' : 'ai');
                syncHud(false);
              }
            }
          }
        }
      }

      // === RENDER 60FPS NEON CYBER VOLLEY ARENA ===
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);

      // Deep emerald-obsidian arena sky gradient
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#04120D');
      bg.addColorStop(0.65, '#072219');
      bg.addColorStop(1, '#030B08');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Sweeping concert stage spotlights
      for (let i = 0; i < 3; i++) {
        const sx = W * (0.2 + i * 0.3);
        const angle = Math.sin(s.t * 0.018 + i * 2.1) * 0.35;
        ctx.save();
        ctx.translate(sx, -10);
        ctx.rotate(angle);
        const beam = ctx.createLinearGradient(0, 0, 0, H);
        beam.addColorStop(0, i === 1 ? 'rgba(198,166,103,0.16)' : 'rgba(52,211,153,0.12)');
        beam.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.lineTo(130, H);
        ctx.lineTo(-130, H);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      drawChillAtmosphere(ctx, s.juice, W, H);

      // Neon synthwave horizon grid floor
      ctx.fillStyle = '#051A12';
      ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.strokeStyle = 'rgba(198, 166, 103, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, FLOOR_Y);
      ctx.lineTo(W, FLOOR_Y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(52, 211, 153, 0.22)';
      ctx.lineWidth = 1;
      for (let gx = -80; gx <= W + 80; gx += 58) {
        ctx.beginPath();
        ctx.moveTo(gx, FLOOR_Y);
        ctx.lineTo(NET_X + (gx - NET_X) * 1.35, H);
        ctx.stroke();
      }

      // Holographic Scoreboard on background wall
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.font = '900 84px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${s.pPts}  :  ${s.aiPts}`, NET_X, 145);
      ctx.restore();

      // Glowing Plasma Net
      const netTop = FLOOR_Y - NET_H;
      ctx.save();
      ctx.shadowColor = '#34D399';
      ctx.shadowBlur = 16;
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(NET_X, netTop);
      ctx.lineTo(NET_X, FLOOR_Y);
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(NET_X, netTop, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Draw Athlete Avatar helper
      const drawAthlete = (x: number, y: number, primary: string, glow: string, facing: number, charged: boolean) => {
        ctx.save();
        // Ground shadow
        const shadowScale = Math.max(0.35, 1 - (FLOOR_Y - 34 - y) / 210);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(x, FLOOR_Y + 4, 28 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        if (charged) {
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2.5;
          ctx.shadowColor = '#F59E0B';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(x, y, 36 + Math.sin(s.t * 0.25) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Cyber dome body
        ctx.shadowColor = glow;
        ctx.shadowBlur = 20;
        const grad = ctx.createRadialGradient(x - 6 * facing, y - 10, 4, x, y, 34);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.28, glow);
        grad.addColorStop(1, primary);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, 31, Math.PI, 0);
        ctx.lineTo(x + 31, y + 32);
        ctx.quadraticCurveTo(x, y + 38, x - 31, y + 32);
        ctx.closePath();
        ctx.fill();

        // Neon Visor
        ctx.fillStyle = '#04120D';
        ctx.fillRect(facing > 0 ? x + 2 : x - 24, y - 12, 22, 9);
        ctx.fillStyle = charged ? '#FEF08A' : '#38BDF8';
        ctx.fillRect(facing > 0 ? x + 5 : x - 21, y - 10, 16, 5);
        ctx.restore();
      };

      drawAthlete(s.px, s.py, '#00552B', '#34D399', 1, s.overdrive >= 100);
      drawAthlete(s.aix, s.aiy, '#7F1D1D', '#FB7185', -1, false);

      // Ball luminous comet trail
      for (let i = 0; i < s.trail.length; i++) {
        const pt = s.trail[i];
        const ratio = (i + 1) / s.trail.length;
        ctx.save();
        ctx.globalAlpha = ratio * (pt.meteor ? 0.65 : 0.35);
        ctx.fillStyle = pt.meteor ? '#F97316' : '#C6A667';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 16 * ratio, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Glowing Neon Plasma Espresso Ball
      ctx.save();
      ctx.shadowColor = s.meteor ? '#F97316' : '#FEF08A';
      ctx.shadowBlur = s.meteor ? 28 : 18;
      const bGrad = ctx.createRadialGradient(s.bx - 5, s.by - 5, 2, s.bx, s.by, 18);
      bGrad.addColorStop(0, '#FFFFFF');
      bGrad.addColorStop(0.45, s.meteor ? '#FEF08A' : '#E9D29A');
      bGrad.addColorStop(1, s.meteor ? '#EA580C' : '#C6A667');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(s.bx, s.by, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,40,22,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.bx, s.by, 11, s.t * 0.12, s.t * 0.12 + Math.PI);
      ctx.stroke();
      ctx.restore();

      drawJuiceOverlay(ctx, s.juice, W, H);
      ctx.restore();
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [isVi, onSaveProgress, playSfx, resetRally, savedProgress?.best_score, savedProgress?.max_level, syncHud]);

  const minWinScore = config?.min_score_to_win || 350;

  return (
    <div className="rounded-2xl bg-[#07140F] text-[#F4F1EA] border border-[#C6A667]/30 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-[#040C09] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-black text-[#34D399]">ROAR {hud.pPts}</span>
          <span className="text-white/40">vs</span>
          <span className="font-black text-rose-400">AI {hud.aiPts}</span>
          <span className="text-[#C6A667] font-bold">
            {isVi ? 'ĐIỂM:' : 'SCORE:'} {hud.score}
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
            <Flame className="w-3.5 h-3.5" />
            {hud.overdrive >= 100 ? (isVi ? 'METEOR SẴN SÀNG!' : 'METEOR READY!') : `OVERDRIVE ${hud.overdrive}%`}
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
            aria-label="Toggle Sound"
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
        <canvas ref={canvasRef} width={W} height={H} className="w-full max-w-[760px] aspect-[760/420] rounded-xl border border-white/10" />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#040C09]/90 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
              {isVi ? 'BÓNG CHUYỀN NEON 1V1 · CHẠM 7 ĐIỂM · METEOR SPIKE' : '1V1 NEON VOLLEYBALL · FIRST TO 7 · METEOR SPIKE'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
              {isVi ? 'ROAR Cyber Volley · Bóng Chuyền Plasma' : 'ROAR Cyber Volley · Plasma Arena'}
            </h3>
            <p className="text-xs sm:text-sm text-white/75 max-w-md">
              {isVi
                ? 'Di chuyển A/D hoặc Trái/Phải, Nhảy (W / Space), và bấm ĐẬP SPIKE (Shift / E) khi đầy thanh Overdrive để tung cú Đập Thiên Thạch sấm sét!'
                : 'Move with A/D or Arrows, Jump (W/Space), and slam SPIKE (Shift/E) at 100% Overdrive to unleash a lightning Meteor Spike!'}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-7 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Zap className="w-4 h-4 text-[#C6A667]" />
              <span>{isVi ? 'Vào Sân Thi Đấu' : 'Enter Arena'}</span>
            </button>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-[#040C09]/92 flex flex-col items-center justify-center p-5 text-center space-y-3.5">
            <Trophy className={`w-12 h-12 ${hud.victory ? 'text-[#C6A667]' : 'text-white/40'}`} />
            <h3 className="text-2xl font-bold text-white">
              {hud.victory ? (isVi ? 'Vô Địch Sân Bóng Plasma!' : 'Plasma Court Champion!') : isVi ? `Tỉ số ${hud.pPts} - ${hud.aiPts}` : `Final ${hud.pPts} - ${hud.aiPts}`}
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
                <span>{isVi ? 'Đấu Lại' : 'Rematch'}</span>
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

      {/* Touch Arcade Controls */}
      <div className="px-3 sm:px-4 py-2.5 bg-[#06110C] border-t border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => { keysRef.current['arrowleft'] = true; }}
            onPointerUp={() => { keysRef.current['arrowleft'] = false; }}
            onPointerLeave={() => { keysRef.current['arrowleft'] = false; }}
            className="w-12 h-11 rounded-lg bg-white/10 active:bg-[#C6A667] active:text-[#111111] font-bold text-base cursor-pointer select-none"
          >
            ←
          </button>
          <button
            type="button"
            onPointerDown={() => { keysRef.current['arrowright'] = true; }}
            onPointerUp={() => { keysRef.current['arrowright'] = false; }}
            onPointerLeave={() => { keysRef.current['arrowright'] = false; }}
            className="w-12 h-11 rounded-lg bg-white/10 active:bg-[#C6A667] active:text-[#111111] font-bold text-base cursor-pointer select-none"
          >
            →
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={doJump}
            className="px-4 h-11 rounded-lg bg-emerald-600 active:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer select-none"
          >
            {isVi ? 'NHẢY (W)' : 'JUMP'}
          </button>
          <button
            type="button"
            onPointerDown={triggerSpike}
            className={`px-4 h-11 rounded-lg text-xs font-extrabold cursor-pointer select-none ${
              hud.overdrive >= 100
                ? 'bg-amber-400 text-[#111111] animate-pulse'
                : 'bg-[#C6A667] text-[#111111]'
            }`}
          >
            {isVi ? '⚡ ĐẬP SPIKE' : '⚡ SPIKE'}
          </button>
        </div>
      </div>
    </div>
  );
};
