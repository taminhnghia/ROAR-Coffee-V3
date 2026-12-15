import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Play, RotateCcw, Sparkles, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarSmashCourtGameProps {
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

const W = 440;
const H = 560;
const COURT_L = 42;
const COURT_R = W - 42;
const COURT_T = 56;
const COURT_B = H - 48;
const NET_Y = (COURT_T + COURT_B) / 2;
const TARGET_WIN_POINTS = 7;

type AiLevel = 'rookie' | 'pro' | 'master';

const AI_CONFIG: Record<AiLevel, { speed: number; error: number; smashRate: number; bonus: number; labelVi: string; labelEn: string }> = {
  rookie: { speed: 235, error: 28, smashRate: 0.14, bonus: 1, labelVi: 'Tân Binh', labelEn: 'Rookie' },
  pro: { speed: 305, error: 15, smashRate: 0.28, bonus: 1.35, labelVi: 'Cao Thủ', labelEn: 'Pro' },
  master: { speed: 375, error: 7, smashRate: 0.42, bonus: 1.75, labelVi: 'Kiện Tướng', labelEn: 'Master' },
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface FloatPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export const RoarSmashCourtGame: React.FC<RoarSmashCourtGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 480);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [aiLevel, setAiLevel] = useState<AiLevel>('pro');
  const [playerPts, setPlayerPts] = useState(0);
  const [aiPts, setAiPts] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [rally, setRally] = useState(0);
  const [smashCharge, setSmashCharge] = useState(40);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('tropical');
  const [muted, setMuted] = useState(() => stereoArcadeAudio.isMuted());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const aiLevelRef = useRef(aiLevel);
  aiLevelRef.current = aiLevel;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    playerX: W / 2,
    playerY: COURT_B - 46,
    playerTargetX: W / 2,
    playerTargetY: COURT_B - 46,
    playerSwing: 0,
    aiX: W / 2,
    aiY: COURT_T + 46,
    aiSwing: 0,
    // Ball 3D
    bx: W / 2,
    by: NET_Y + 70,
    bz: 28, // height above court
    bvx: 0,
    bvy: 0,
    bvz: 0,
    isSmashBall: false,
    lastHitBy: 'none' as 'player' | 'ai' | 'none',
    servePause: 0,
    // Match metrics
    playerPts: 0,
    aiPts: 0,
    score: 0,
    rally: 0,
    smashCharge: 40,
    smashArmed: false,
    // Bonus golden ring on AI side
    ringX: W / 2,
    ringY: COURT_T + 96,
    ringActive: true,
    // Juice
    shake: 0,
    elapsed: 0,
    keys: { left: false, right: false, up: false, down: false },
    pointerDown: false,
    trail: [] as Array<{ x: number; y: number; z: number; alpha: number; smash: boolean }>,
    particles: [] as Particle[],
    popups: [] as FloatPopup[],
  });

  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

  const spawnBurst = (x: number, y: number, color: string, count = 16, spd = 190) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const v = spd * (0.45 + Math.random() * 0.7);
      s.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        color,
        size: 2.5 + Math.random() * 3,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  };

  const resetServe = useCallback((toPlayer: boolean) => {
    const s = stateRef.current;
    s.bx = W / 2;
    s.by = toPlayer ? NET_Y + 60 : NET_Y - 60;
    s.bz = 46;
    s.bvx = (Math.random() - 0.5) * 95;
    s.bvy = toPlayer ? 175 : -175;
    s.bvz = 110;
    s.isSmashBall = false;
    s.lastHitBy = toPlayer ? 'ai' : 'player';
    s.servePause = 0.45;
    s.rally = 0;
    s.trail = [];
    s.ringX = COURT_L + 65 + Math.random() * (COURT_R - COURT_L - 130);
    s.ringY = COURT_T + 46 + Math.random() * 115;
    s.ringActive = true;
    setRally(0);
  }, []);

  const finishMatch = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'gameover') return;
    s.phase = 'gameover';
    // Match victory bonus
    if (s.playerPts >= TARGET_WIN_POINTS) {
      const bonus = Math.round(180 * AI_CONFIG[aiLevelRef.current].bonus);
      s.score += bonus;
      setScore(s.score);
    }
    setPhase('gameover');
    stereoArcadeAudio.setIntensity(0);
    stereoArcadeAudio.stopBgm();
    if (s.score >= minScoreToWin || s.playerPts >= TARGET_WIN_POINTS) {
      stereoArcadeAudio.victoryFanfare();
      setShowFx(true);
    } else {
      stereoArcadeAudio.gameOverTone();
    }
    if (s.score > bestRef.current) {
      setBestScore(s.score);
      bestRef.current = s.score;
      onSaveRef.current?.({
        currentLevel: aiLevelRef.current === 'master' ? 3 : aiLevelRef.current === 'pro' ? 2 : 1,
        maxLevel: 3,
        bestScore: s.score,
      });
    }
  }, [minScoreToWin]);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.playerX = W / 2;
    s.playerY = COURT_B - 46;
    s.playerTargetX = W / 2;
    s.playerTargetY = COURT_B - 46;
    s.aiX = W / 2;
    s.aiY = COURT_T + 46;
    s.playerPts = 0;
    s.aiPts = 0;
    s.score = 0;
    s.rally = 0;
    s.smashCharge = 50;
    s.smashArmed = false;
    s.particles = [];
    s.popups = [];
    s.shake = 0;
    resetServe(true);

    setPhase('playing');
    setPlayerPts(0);
    setAiPts(0);
    setScore(0);
    setRally(0);
    setSmashCharge(50);
    setClaimed(false);
    setClaimError('');
    setShowFx(false);

    stereoArcadeAudio.setIntensity(0.2);
    stereoArcadeAudio.startBgm(bgmTrack);
  }, [bgmTrack, resetServe]);

  const triggerPowerSmash = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.smashCharge < 40) return;
    s.smashArmed = true;
    s.popups.push({ x: s.playerX, y: s.playerY - 26, text: '⚡ SMASH READY!', color: '#FDE047', life: 0.7 });
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') s.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') s.keys.right = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') s.keys.up = true;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') s.keys.down = true;
      if (e.code === 'Space' && s.phase === 'playing') {
        e.preventDefault();
        triggerPowerSmash();
      }
    };
    const up = (e: KeyboardEvent) => {
      const s = stateRef.current;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') s.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') s.keys.right = false;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') s.keys.up = false;
      if (e.code === 'ArrowDown' || e.code === 'KeyS') s.keys.down = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [triggerPowerSmash]);

  const movePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    s.playerTargetX = Math.max(COURT_L + 16, Math.min(COURT_R - 16, x));
    s.playerTargetY = Math.max(NET_Y + 34, Math.min(COURT_B - 14, y));
  };

  // Main 60fps loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let lastTs = performance.now();

    const awardPoint = (winner: 'player' | 'ai', reason: string) => {
      const s = stateRef.current;
      if (winner === 'player') {
        s.playerPts += 1;
        const ptsGain = Math.round((75 + s.rally * 12) * AI_CONFIG[aiLevelRef.current].bonus);
        s.score += ptsGain;
        setPlayerPts(s.playerPts);
        setScore(s.score);
        stereoArcadeAudio.smashPoint(true);
        spawnBurst(s.bx, Math.max(COURT_T, Math.min(COURT_B, s.by)), '#FDE047', 24, 240);
        s.popups.push({ x: W / 2, y: NET_Y - 12, text: `${reason} +${ptsGain}`, color: '#FDE047', life: 1.05 });
      } else {
        s.aiPts += 1;
        setAiPts(s.aiPts);
        stereoArcadeAudio.smashPoint(false);
        s.popups.push({ x: W / 2, y: NET_Y + 24, text: reason, color: '#FB7185', life: 0.95 });
      }

      if (s.playerPts >= TARGET_WIN_POINTS || s.aiPts >= TARGET_WIN_POINTS) {
        finishMatch();
      } else {
        resetServe(winner !== 'player');
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - lastTs) / 1000);
      lastTs = now;
      const s = stateRef.current;
      s.elapsed += dt;

      if (s.phase === 'playing') {
        // Player movement (keyboard + smooth pointer follow)
        const moveSpd = 380;
        if (s.keys.left) s.playerTargetX = Math.max(COURT_L + 16, s.playerTargetX - moveSpd * dt);
        if (s.keys.right) s.playerTargetX = Math.min(COURT_R - 16, s.playerTargetX + moveSpd * dt);
        if (s.keys.up) s.playerTargetY = Math.max(NET_Y + 34, s.playerTargetY - moveSpd * dt);
        if (s.keys.down) s.playerTargetY = Math.min(COURT_B - 14, s.playerTargetY + moveSpd * dt);

        s.playerX += (s.playerTargetX - s.playerX) * Math.min(1, dt * 16);
        s.playerY += (s.playerTargetY - s.playerY) * Math.min(1, dt * 16);

        // AI tracking
        const aiCfg = AI_CONFIG[aiLevelRef.current];
        const desiredAiX = s.bvy < 0 ? s.bx + Math.sin(s.elapsed * 3.2) * aiCfg.error : W / 2;
        const desiredAiY = s.bvy < 0 ? Math.max(COURT_T + 24, Math.min(NET_Y - 40, s.by - 22)) : COURT_T + 56;
        const dxAi = desiredAiX - s.aiX;
        const dyAi = desiredAiY - s.aiY;
        const dAi = Math.hypot(dxAi, dyAi);
        if (dAi > 2) {
          const step = Math.min(dAi, aiCfg.speed * dt);
          s.aiX += (dxAi / dAi) * step;
          s.aiY += (dyAi / dAi) * step;
        }
        s.aiX = Math.max(COURT_L + 22, Math.min(COURT_R - 22, s.aiX));

        if (s.servePause > 0) {
          s.servePause -= dt;
        } else {
          // Ball physics
          s.bx += s.bvx * dt;
          s.by += s.bvy * dt;
          s.bvz -= 480 * dt;
          s.bz += s.bvz * dt;

          if (s.bz <= 0) {
            s.bz = 0;
            s.bvz = Math.abs(s.bvz) * 0.72;
            const pan = (s.bx - W / 2) / (W / 2);
            stereoArcadeAudio.smashBounce(pan);
            // Check golden target ring hit on AI side!
            if (s.ringActive && s.lastHitBy === 'player' && Math.hypot(s.bx - s.ringX, s.by - s.ringY) < 34) {
              s.ringActive = false;
              const ringPts = 80;
              s.score += ringPts;
              s.smashCharge = Math.min(100, s.smashCharge + 35);
              setScore(s.score);
              setSmashCharge(Math.round(s.smashCharge));
              spawnBurst(s.ringX, s.ringY, '#FDE047', 22, 220);
              s.popups.push({ x: s.ringX, y: s.ringY - 12, text: `BULLSEYE +${ringPts}`, color: '#FDE047', life: 0.95 });
            }
          }

          // Side wall soft cushion
          if (s.bx < COURT_L + 8) {
            s.bx = COURT_L + 8;
            s.bvx = Math.abs(s.bvx) * 0.92;
          } else if (s.bx > COURT_R - 8) {
            s.bx = COURT_R - 8;
            s.bvx = -Math.abs(s.bvx) * 0.92;
          }

          // Trail
          s.trail.push({ x: s.bx, y: s.by, z: s.bz, alpha: 0.7, smash: s.isSmashBall });
          if (s.trail.length > 16) s.trail.shift();

          // Player Paddle Hit
          const distP = Math.hypot(s.bx - s.playerX, s.by - s.playerY);
          if (s.bvy > 0 && distP < 42 && s.lastHitBy !== 'player') {
            const isSmash = s.smashArmed && s.smashCharge >= 40;
            if (isSmash) {
              s.smashCharge = Math.max(0, s.smashCharge - 40);
              s.smashArmed = false;
            } else {
              s.smashCharge = Math.min(100, s.smashCharge + 18);
            }
            setSmashCharge(Math.round(s.smashCharge));

            const aimOffset = (s.bx - s.playerX) / 42;
            const spd = isSmash ? 515 : 335 + Math.min(110, s.rally * 10);
            s.bvx = aimOffset * 260 + (s.playerTargetX - s.playerX) * 2.5;
            s.bvy = -spd;
            s.bvz = isSmash ? 145 : 220;
            s.isSmashBall = isSmash;
            s.lastHitBy = 'player';
            s.playerSwing = 1;
            s.rally += 1;
            s.score += isSmash ? 30 : 12;
            s.shake = isSmash ? 8 : 3;
            setRally(s.rally);
            setScore(s.score);

            const pan = (s.playerX - W / 2) / (W / 2);
            stereoArcadeAudio.smashPaddle(pan, isSmash);
            stereoArcadeAudio.setIntensity(Math.min(1, 0.2 + s.rally * 0.1));
            spawnBurst(s.bx, s.by - s.bz * 0.4, isSmash ? '#FDE047' : '#34D399', isSmash ? 20 : 10, isSmash ? 240 : 140);
            if (isSmash) {
              s.popups.push({ x: s.playerX, y: s.playerY - 34, text: '🔥 POWER SMASH!', color: '#FDE047', life: 0.75 });
            }
          }

          // AI Paddle Hit
          const distA = Math.hypot(s.bx - s.aiX, s.by - s.aiY);
          if (s.bvy < 0 && distA < 38 && s.lastHitBy !== 'ai') {
            const aiSmash = !s.isSmashBall && Math.random() < aiCfg.smashRate;
            const aimX = (Math.random() - 0.5) * 240;
            const spd = aiSmash ? 420 : 300 + Math.min(95, s.rally * 9);
            s.bvx = aimX;
            s.bvy = spd;
            s.bvz = aiSmash ? 150 : 210;
            s.isSmashBall = aiSmash;
            s.lastHitBy = 'ai';
            s.aiSwing = 1;
            s.rally += 1;
            setRally(s.rally);
            const pan = (s.aiX - W / 2) / (W / 2);
            stereoArcadeAudio.smashPaddle(pan, aiSmash);
            spawnBurst(s.bx, s.by - s.bz * 0.4, aiSmash ? '#FB7185' : '#38BDF8', 10, 140);
          }

          // Out of baseline -> point scored!
          if (s.by < COURT_T - 26) {
            awardPoint('player', s.isSmashBall ? '🔥 SMASH WINNER!' : 'ACE POINT!');
          } else if (s.by > COURT_B + 26) {
            awardPoint('ai', isVi ? 'AI GHI ĐIỂM!' : 'AI SCORES!');
          }
        }
      }

      // Decay VFX
      s.playerSwing = Math.max(0, s.playerSwing - dt * 5);
      s.aiSwing = Math.max(0, s.aiSwing - dt * 5);
      s.shake = Math.max(0, s.shake - dt * 24);
      for (const t of s.trail) t.alpha -= dt * 3.2;
      s.trail = s.trail.filter((t) => t.alpha > 0);
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.popups.length - 1; i >= 0; i--) {
        const f = s.popups[i];
        f.y -= 36 * dt;
        f.life -= dt;
        if (f.life <= 0) s.popups.splice(i, 1);
      }

      // ===== RENDER =====
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // Outer Stadium Apron
      ctx.fillStyle = '#062117';
      ctx.fillRect(0, 0, W, H);

      // Emerald Pro Pickleball Court Surface
      const courtGrad = ctx.createLinearGradient(0, COURT_T, 0, COURT_B);
      courtGrad.addColorStop(0, '#046A38');
      courtGrad.addColorStop(0.5, '#00552B');
      courtGrad.addColorStop(1, '#046A38');
      ctx.fillStyle = courtGrad;
      ctx.fillRect(COURT_L, COURT_T, COURT_R - COURT_L, COURT_B - COURT_T);

      // Non-Volley "Kitchen" Zone tint
      ctx.fillStyle = 'rgba(198,166,103,0.16)';
      ctx.fillRect(COURT_L, NET_Y - 56, COURT_R - COURT_L, 112);

      // Court Lines (Champagne White)
      ctx.strokeStyle = 'rgba(255,255,255,0.86)';
      ctx.lineWidth = 3;
      ctx.strokeRect(COURT_L, COURT_T, COURT_R - COURT_L, COURT_B - COURT_T);
      // Kitchen lines
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(COURT_L, NET_Y - 56);
      ctx.lineTo(COURT_R, NET_Y - 56);
      ctx.moveTo(COURT_L, NET_Y + 56);
      ctx.lineTo(COURT_R, NET_Y + 56);
      // Center service lines
      ctx.moveTo(W / 2, COURT_T);
      ctx.lineTo(W / 2, NET_Y - 56);
      ctx.moveTo(W / 2, NET_Y + 56);
      ctx.lineTo(W / 2, COURT_B);
      ctx.stroke();

      // Golden Bonus Target Ring on AI half
      if (s.ringActive) {
        const pulse = 1 + Math.sin(s.elapsed * 5) * 0.1;
        ctx.save();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(s.ringX, s.ringY, 24 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(253,224,71,0.15)';
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.font = '900 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('+80', s.ringX, s.ringY);
        ctx.restore();
      }

      // Center Mesh Net
      ctx.fillStyle = 'rgba(15,23,42,0.45)';
      ctx.fillRect(COURT_L - 8, NET_Y - 4, COURT_R - COURT_L + 16, 10);
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(COURT_L - 10, NET_Y);
      ctx.lineTo(COURT_R + 10, NET_Y);
      ctx.stroke();

      // Draw Paddle Helper
      const drawPaddle = (x: number, y: number, color: string, accent: string, swing: number, isPlayer: boolean) => {
        ctx.save();
        ctx.translate(x, y);
        const tilt = (isPlayer ? -1 : 1) * swing * 0.45;
        ctx.rotate(tilt);

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 14, 24, 9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Armed smash halo
        if (isPlayer && s.smashArmed) {
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 32 + Math.sin(s.elapsed * 16) * 3, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Handle
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-4, isPlayer ? 14 : -28, 8, 14);

        // Paddle face
        ctx.fillStyle = color;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-24, -14, 48, 28, 11);
        ctx.fill();
        ctx.stroke();

        // Center emblem
        ctx.fillStyle = accent;
        ctx.font = '900 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isPlayer ? 'ROAR' : 'AI', 0, 0);
        ctx.restore();
      };

      drawPaddle(s.aiX, s.aiY, '#0F172A', '#38BDF8', s.aiSwing, false);
      drawPaddle(s.playerX, s.playerY, '#14532D', '#FDE047', s.playerSwing, true);

      // Ball Trail
      for (const t of s.trail) {
        const ty = t.y - t.z * 0.48;
        ctx.save();
        ctx.globalAlpha = Math.max(0, t.alpha * 0.55);
        ctx.fillStyle = t.smash ? '#F97316' : '#BEF264';
        ctx.beginPath();
        ctx.arc(t.x, ty, t.smash ? 10 : 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ball Shadow + 3D Elevated Pickleball
      const ballDrawY = s.by - s.bz * 0.48;
      const ballR = 9.5 + s.bz * 0.06;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(s.bx, s.by + 5, Math.max(5, 11 - s.bz * 0.05), 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (s.isSmashBall) {
        ctx.shadowColor = '#F97316';
        ctx.shadowBlur = 18;
      }
      ctx.fillStyle = s.isSmashBall ? '#FDE047' : '#D9F99D';
      ctx.strokeStyle = s.isSmashBall ? '#EA580C' : '#65A30D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.bx, ballDrawY, ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Pickleball signature airflow holes
      ctx.fillStyle = 'rgba(20,83,45,0.45)';
      ctx.beginPath();
      ctx.arc(s.bx - 3, ballDrawY - 2, 1.5, 0, Math.PI * 2);
      ctx.arc(s.bx + 3, ballDrawY + 1, 1.5, 0, Math.PI * 2);
      ctx.arc(s.bx, ballDrawY + 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Particles
      for (const p of s.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Popups
      for (const f of s.popups) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.2));
        ctx.font = '900 15px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#041A12';
        ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // Scoreboard Top Overlay Strip (subtle, unobtrusive above baseline)
      ctx.fillStyle = 'rgba(4,26,18,0.85)';
      ctx.fillRect(COURT_L, 12, COURT_R - COURT_L, 32);
      ctx.strokeStyle = 'rgba(198,166,103,0.4)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(COURT_L, 12, COURT_R - COURT_L, 32);
      ctx.font = '900 13px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#38BDF8';
      ctx.fillText(`AI ${s.aiPts}`, COURT_L + 64, 28);
      ctx.fillStyle = '#C6A667';
      ctx.fillText(`FIRST TO ${TARGET_WIN_POINTS}`, W / 2, 28);
      ctx.fillStyle = '#FDE047';
      ctx.fillText(`YOU ${s.playerPts}`, COURT_R - 64, 28);

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [finishMatch, isVi, resetServe]);

  const handleSelectTrack = (tId: BgmTrackId) => {
    setBgmTrack(tId);
    stereoArcadeAudio.switchTrack(tId);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    stereoArcadeAudio.setMuted(next);
  };

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      await onPlayReal(useExtra, score);
      setClaimed(true);
      setShowFx(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Unable to claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoPrize = () => {
    if (!rewards.length) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
  };

  const qualified = score >= minScoreToWin;

  return (
    <div className="relative flex flex-col items-center gap-2.5 w-full max-w-[460px] mx-auto select-none">
      <FireworksOverlay active={showFx} />

      <StereoBgmBar
        isVi={isVi}
        track={bgmTrack}
        muted={muted}
        onSelectTrack={handleSelectTrack}
        onToggleMute={handleToggleMute}
      />

      {/* HUD */}
      <div className="w-full grid grid-cols-4 gap-1.5 bg-[#041C12] border border-[#C6A667]/30 rounded-xl p-2 text-white">
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-sm font-black text-[#FDE047] tabular-nums">{score}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Tỷ số' : 'Set'}</div>
          <div className="font-mono text-sm font-black text-emerald-400 tabular-nums">
            {playerPts} - {aiPts}
          </div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">Rally</div>
          <div className="font-mono text-sm font-black text-sky-400 tabular-nums">{rally}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-2 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm font-black text-[#C6A667] tabular-nums">{bestScore}</div>
        </div>
      </div>

      {/* Smash Charge & Action Bar */}
      <div className="w-full flex items-center gap-2">
        <div className="flex-1 bg-[#041C12] border border-white/10 rounded-full h-3.5 overflow-hidden relative">
          <div
            className="h-full transition-all duration-150 rounded-full"
            style={{
              width: `${smashCharge}%`,
              background: smashCharge >= 40 ? 'linear-gradient(90deg,#10B981,#FDE047,#F97316)' : '#475569',
            }}
          />
          <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black tracking-wider text-white">
            SMASH {smashCharge}%
          </span>
        </div>
        <button
          type="button"
          onClick={triggerPowerSmash}
          disabled={phase !== 'playing' || smashCharge < 40}
          className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 text-[#09120E] text-xs font-black inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Zap className="w-3.5 h-3.5" />
          SMASH
        </button>
      </div>

      {/* Court Canvas */}
      <div className="relative w-full aspect-[440/560] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#062117]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            stateRef.current.pointerDown = true;
            movePointer(e);
          }}
          onPointerMove={(e) => {
            if (stateRef.current.pointerDown || e.pointerType === 'mouse') movePointer(e);
          }}
          onPointerUp={() => {
            stateRef.current.pointerDown = false;
          }}
          className="w-full h-full block touch-none cursor-none"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/84 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-lime-400 flex items-center justify-center shadow-lg mb-3">
              <Flame className="w-7 h-7 text-[#041A12]" />
            </div>
            <h3 className="text-xl font-black tracking-tight text-[#FDE68A]">ROAR SMASH COURT · PICKLEBALL</h3>
            <p className="text-xs text-white/80 mt-2 max-w-[310px] leading-relaxed">
              {isVi
                ? `Di chuyển vợt bằng chuột/chạm tay, đánh bóng trúng vòng vàng +80 điểm & nhấn SMASH tung cú đập sấm sét! Chạm 7 bàn thắng trước để vô địch.`
                : `Slide your paddle with touch or mouse, hit golden court rings for +80 pts & fire POWER SMASH! First to 7 points wins the championship.`}
            </p>
            {/* AI Difficulty Picker */}
            <div className="mt-4 flex items-center gap-1.5 bg-black/45 p-1 rounded-xl border border-white/10">
              {(['rookie', 'pro', 'master'] as AiLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setAiLevel(lvl)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    aiLevel === lvl ? 'bg-[#C6A667] text-[#09120E]' : 'text-white/75 hover:text-white'
                  }`}
                >
                  {isVi ? AI_CONFIG[lvl].labelVi : AI_CONFIG[lvl].labelEn}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={startGame}
              className="mt-4 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Vào sân thi đấu' : 'Start Match'}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${playerPts >= TARGET_WIN_POINTS ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {playerPts >= TARGET_WIN_POINTS
                ? isVi ? 'VÔ ĐỊCH SÂN PICKLEBALL!' : 'COURT CHAMPION!'
                : isVi ? 'KẾT THÚC TRẬN ĐẤU' : 'MATCH COMPLETE'}
            </h4>
            <div className="mt-1.5 font-mono text-lg font-bold text-emerald-300">
              {playerPts} – {aiPts}
            </div>
            <div className="mt-1 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi
                  ? `Đạt mốc ${minScoreToWin} điểm — Mở hộp quà ROAR ngay!`
                  : `Cleared ${minScoreToWin} pts — Claim your ROAR prize!`
                : isVi
                  ? `Cần tối thiểu ${minScoreToWin} điểm để nhận quà thật.`
                  : `Reach at least ${minScoreToWin} pts to claim a real reward.`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#111111] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost} điểm nhận quà` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={handleDemoPrize}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isVi ? 'Đấu lại' : 'Rematch'}
              </button>
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
