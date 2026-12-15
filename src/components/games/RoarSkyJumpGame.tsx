import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, Gift, Mountain, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarSkyJumpGameProps {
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

const W = 360;
const H = 520;
const GRAVITY = 1280;
const BASE_JUMP = -590;
const SPRING_JUMP = -910;

type PlatKind = 'solid' | 'moving' | 'fragile' | 'spring';

interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatKind;
  vx: number;
  broken?: boolean;
  springAnim?: number;
}

interface BeanPickup {
  x: number;
  y: number;
  rocket: boolean;
  taken: boolean;
  bob: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

export const RoarSkyJumpGame: React.FC<RoarSkyJumpGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 350);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'ended'>('ready');
  const [liveScore, setLiveScore] = useState(0);
  const [altitudeM, setAltitudeM] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [showFireworks, setShowFireworks] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimedResult, setClaimedResult] = useState<{ won: boolean; text: string } | null>(null);

  const inputRef = useRef({
    left: false,
    right: false,
    pointerActive: false,
    pointerX: W / 2,
  });

  const gameRef = useRef({
    running: false,
    player: { x: W / 2, y: H - 90, vx: 0, vy: 0, facing: 1, squash: 0, jetpack: 0 },
    cameraY: 0,
    highestY: H - 90,
    bonusPts: 0,
    score: 0,
    platforms: [] as Platform[],
    pickups: [] as BeanPickup[],
    particles: [] as Particle[],
    highestPlatformY: H - 40,
  });

  const spawnBurst = (x: number, y: number, color: string, count = 10) => {
    const g = gameRef.current;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      g.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.4 + Math.random() * 0.25,
        color,
        size: 2 + Math.random() * 2.5,
      });
    }
  };

  const generatePlatformAt = (y: number, altitude: number): Platform => {
    const roll = Math.random();
    const diffScale = Math.min(1, altitude / 2600);
    let kind: PlatKind = 'solid';
    if (roll < 0.13) kind = 'spring';
    else if (roll < 0.28 + diffScale * 0.14) kind = 'moving';
    else if (roll < 0.4 + diffScale * 0.16) kind = 'fragile';

    const w = kind === 'spring' ? 70 : Math.max(58, 76 - diffScale * 14);
    const x = 14 + Math.random() * (W - w - 28);
    const speed = kind === 'moving' ? (62 + diffScale * 72) * (Math.random() < 0.5 ? 1 : -1) : 0;
    return { x, y, w, h: 13, kind, vx: speed, springAnim: 0 };
  };

  const initWorld = () => {
    const g = gameRef.current;
    g.player = { x: W / 2, y: H - 90, vx: 0, vy: BASE_JUMP, facing: 1, squash: 0, jetpack: 0 };
    g.cameraY = 0;
    g.highestY = H - 90;
    g.bonusPts = 0;
    g.score = 0;
    g.particles = [];
    g.pickups = [];
    g.platforms = [
      { x: W / 2 - 58, y: H - 46, w: 116, h: 14, kind: 'solid', vx: 0 },
    ];
    let curY = H - 108;
    for (let i = 0; i < 14; i++) {
      const p = generatePlatformAt(curY, i * 65);
      g.platforms.push(p);
      if (i > 1 && Math.random() < 0.28) {
        g.pickups.push({
          x: p.x + p.w / 2,
          y: p.y - 24,
          rocket: Math.random() < 0.12,
          taken: false,
          bob: Math.random() * Math.PI * 2,
        });
      }
      curY -= 58 + Math.random() * 24;
    }
    g.highestPlatformY = curY;
  };

  const startGame = useCallback(() => {
    initWorld();
    gameRef.current.running = true;
    setLiveScore(0);
    setAltitudeM(0);
    setShowFireworks(false);
    setClaimedResult(null);
    setPhase('playing');
    gameSound.playClick();
  }, []);

  const finishGame = useCallback(
    (finalPts: number, alt: number) => {
      const won = finalPts >= minScoreToWin;
      setLiveScore(finalPts);
      setAltitudeM(alt);
      setPhase('ended');
      const nextBest = Math.max(bestScore, finalPts);
      setBestScore(nextBest);
      if (won) {
        setShowFireworks(true);
        gameSound.victoryFanfare();
      } else {
        gameSound.gameOver();
      }
      onSaveProgress?.({
        currentLevel: Math.max(1, Math.floor(alt / 50)),
        maxLevel: Math.max(Number(savedProgress?.max_level || 1), Math.floor(alt / 50)),
        bestScore: nextBest,
        stateJson: { altitude: alt, lastScore: finalPts },
      });
    },
    [bestScore, minScoreToWin, onSaveProgress, savedProgress?.max_level]
  );

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') inputRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') inputRef.current.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') inputRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') inputRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initWorld();

    let raf = 0;
    let lastTs = performance.now();
    let hudSyncAcc = 0;

    const drawScene = (now: number) => {
      const g = gameRef.current;
      const climb = Math.max(0, Math.round((H - 90 - g.highestY) / 10));
      const skyProgress = Math.min(1, climb / 450);

      // Sky gradient shifts from Highland Emerald-Dawn -> Sunset Gold -> Deep Starry Cosmos
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      if (skyProgress < 0.5) {
        sky.addColorStop(0, '#0B3529');
        sky.addColorStop(0.55, '#14533E');
        sky.addColorStop(1, '#1F6A4F');
      } else {
        sky.addColorStop(0, '#071324');
        sky.addColorStop(0.55, '#102A3A');
        sky.addColorStop(1, '#1A4035');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Parallax stars & highland mist bands
      ctx.fillStyle = `rgba(254, 240, 138, ${0.22 + skyProgress * 0.5})`;
      for (let i = 0; i < 22; i++) {
        const sx = (i * 73 + 19) % W;
        const sy = ((i * 97 - g.cameraY * 0.16) % H + H) % H;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 3 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle cloud wisps
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 115 + now * 0.012) % (W + 100)) - 50;
        const cy = ((i * 140 - g.cameraY * 0.3) % H + H) % H;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 48, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw platforms
      for (const p of g.platforms) {
        if (p.broken) continue;
        const sy = p.y - g.cameraY;
        if (sy < -30 || sy > H + 30) continue;

        ctx.save();
        if (p.kind === 'solid') {
          ctx.fillStyle = '#15803D';
          ctx.strokeStyle = '#86EFAC';
        } else if (p.kind === 'moving') {
          ctx.fillStyle = '#0284C7';
          ctx.strokeStyle = '#BAE6FD';
        } else if (p.kind === 'fragile') {
          ctx.fillStyle = '#92400E';
          ctx.strokeStyle = '#FCD34D';
        } else {
          ctx.fillStyle = '#B45309';
          ctx.strokeStyle = '#FEF08A';
        }
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(p.x, sy, p.w, p.h, 6);
        ctx.fill();
        ctx.stroke();

        // Top gloss highlight
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(p.x + 6, sy + 2, p.w - 12, 3);

        // Fragile crack marks
        if (p.kind === 'fragile') {
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.x + p.w * 0.45, sy + 2);
          ctx.lineTo(p.x + p.w * 0.52, sy + p.h - 2);
          ctx.stroke();
        }

        // Golden Spring Pad coil
        if (p.kind === 'spring') {
          const lift = (p.springAnim || 0) * 10;
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.roundRect(p.x + p.w / 2 - 14, sy - 8 - lift, 28, 8, 4);
          ctx.fill();
          ctx.strokeStyle = '#FEF9C3';
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw pickups (Golden Coffee Beans & Espresso Rockets)
      for (const pk of g.pickups) {
        if (pk.taken) continue;
        const sy = pk.y - g.cameraY + Math.sin(now * 0.005 + pk.bob) * 4;
        if (sy < -30 || sy > H + 30) continue;

        ctx.save();
        if (pk.rocket) {
          ctx.shadowColor = '#FB923C';
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.roundRect(pk.x - 9, sy - 12, 18, 24, 8);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(pk.x, sy - 2, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.shadowColor = '#FACC15';
          ctx.shadowBlur = 10;
          ctx.fillStyle = '#EAB308';
          ctx.beginPath();
          ctx.ellipse(pk.x, sy, 8, 10.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#713F12';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(pk.x - 2, sy - 7);
          ctx.quadraticCurveTo(pk.x + 2, sy, pk.x - 2, sy + 7);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw particles
      for (const pt of g.particles) {
        const sy = pt.y - g.cameraY;
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.life * 2));
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, sy, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw ROAR Golden Explorer Mascot
      const pl = g.player;
      const py = pl.y - g.cameraY;
      ctx.save();
      ctx.translate(pl.x, py);
      const sx = 1 + pl.squash * 0.18;
      const syScale = 1 - pl.squash * 0.16;
      ctx.scale(pl.facing * sx, syScale);

      // Jetpack flame if boosted
      if (pl.jetpack > 0) {
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.moveTo(-10, 14);
        ctx.lineTo(0, 34 + Math.random() * 12);
        ctx.lineTo(10, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(-5, 14);
        ctx.lineTo(0, 26 + Math.random() * 8);
        ctx.lineTo(5, 14);
        ctx.closePath();
        ctx.fill();
      }

      // Golden Mane ring
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(0, -2, 18, 0, Math.PI * 2);
      ctx.fill();

      // Face
      ctx.fillStyle = '#FCD34D';
      ctx.beginPath();
      ctx.arc(0, -2, 14, 0, Math.PI * 2);
      ctx.fill();

      // Ears
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(-10, -13, 5, 0, Math.PI * 2);
      ctx.arc(10, -13, 5, 0, Math.PI * 2);
      ctx.fill();

      // Emerald explorer scarf
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.roundRect(-12, 8, 24, 7, 3);
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#071D15';
      ctx.beginPath();
      ctx.arc(-4.5, -4, 2.2, 0, Math.PI * 2);
      ctx.arc(5.5, -4, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-3.8, -4.7, 0.8, 0, Math.PI * 2);
      ctx.arc(6.2, -4.7, 0.8, 0, Math.PI * 2);
      ctx.fill();

      // Happy nose/smile
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(0.5, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const step = (now: number) => {
      const dt = Math.min(0.032, (now - lastTs) / 1000);
      lastTs = now;
      const g = gameRef.current;

      // Update particles
      for (let i = g.particles.length - 1; i >= 0; i--) {
        const pt = g.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 280 * dt;
        pt.life -= dt;
        if (pt.life <= 0) g.particles.splice(i, 1);
      }

      if (g.running) {
        const pl = g.player;
        const inp = inputRef.current;

        // Horizontal movement: pointer drag OR buttons/keyboard
        let targetVx = 0;
        if (inp.pointerActive) {
          const diffX = inp.pointerX - pl.x;
          targetVx = Math.max(-360, Math.min(360, diffX * 7.5));
        } else if (inp.left && !inp.right) {
          targetVx = -295;
        } else if (inp.right && !inp.left) {
          targetVx = 295;
        }
        pl.vx += (targetVx - pl.vx) * Math.min(1, dt * 16);
        if (Math.abs(pl.vx) > 25) pl.facing = pl.vx > 0 ? 1 : -1;

        pl.x += pl.vx * dt;
        // Seamless horizontal wrap-around
        if (pl.x < -16) pl.x = W + 16;
        if (pl.x > W + 16) pl.x = -16;

        // Vertical physics / Jetpack boost
        if (pl.jetpack > 0) {
          pl.jetpack = Math.max(0, pl.jetpack - dt);
          pl.vy = -780;
          if (Math.random() < 0.65) {
            g.particles.push({
              x: pl.x + (Math.random() - 0.5) * 10,
              y: pl.y + 18,
              vx: (Math.random() - 0.5) * 40,
              vy: 140 + Math.random() * 80,
              life: 0.3,
              color: '#FDE047',
              size: 3,
            });
          }
        } else {
          pl.vy += GRAVITY * dt;
        }
        const prevBottom = pl.y + 16;
        pl.y += pl.vy * dt;
        const curBottom = pl.y + 16;
        pl.squash = Math.max(0, pl.squash - dt * 5);

        // Update platforms & check landing while descending
        for (const p of g.platforms) {
          if (p.kind === 'moving') {
            p.x += p.vx * dt;
            if (p.x < 10) {
              p.x = 10;
              p.vx = Math.abs(p.vx);
            } else if (p.x + p.w > W - 10) {
              p.x = W - 10 - p.w;
              p.vx = -Math.abs(p.vx);
            }
          }
          if (p.springAnim && p.springAnim > 0) {
            p.springAnim = Math.max(0, p.springAnim - dt * 4);
          }

          if (
            !p.broken &&
            pl.vy > 0 &&
            pl.x + 12 > p.x &&
            pl.x - 12 < p.x + p.w &&
            prevBottom <= p.y + 8 &&
            curBottom >= p.y
          ) {
            pl.y = p.y - 16;
            pl.squash = 1;
            if (p.kind === 'spring') {
              pl.vy = SPRING_JUMP;
              p.springAnim = 1;
              spawnBurst(pl.x, p.y, '#FDE047', 16);
              gameSound.catchGolden();
            } else if (p.kind === 'fragile') {
              pl.vy = BASE_JUMP * 0.96;
              p.broken = true;
              spawnBurst(p.x + p.w / 2, p.y, '#D97706', 14);
              gameSound.blockSnap();
            } else {
              pl.vy = BASE_JUMP;
              spawnBurst(pl.x, p.y, '#6EE7B7', 7);
              gameSound.tick();
            }
          }
        }

        // Check bean & rocket pickups
        for (const pk of g.pickups) {
          if (pk.taken) continue;
          if (Math.hypot(pl.x - pk.x, pl.y - pk.y) < 28) {
            pk.taken = true;
            if (pk.rocket) {
              pl.jetpack = 1.65;
              g.bonusPts += 100;
              spawnBurst(pk.x, pk.y, '#FB923C', 20);
              gameSound.playCorrect();
            } else {
              g.bonusPts += 40;
              spawnBurst(pk.x, pk.y, '#FDE047', 12);
              gameSound.coinClink();
            }
          }
        }

        // Follow highest altitude upward
        if (pl.y < g.highestY) {
          g.highestY = pl.y;
        }
        const targetCam = Math.min(g.cameraY, pl.y - H * 0.42);
        g.cameraY += (targetCam - g.cameraY) * Math.min(1, dt * 10);

        const climbM = Math.max(0, Math.round((H - 90 - g.highestY) / 10));
        g.score = climbM * 2 + g.bonusPts;

        // Spawn higher platforms endlessly
        while (g.highestPlatformY > g.cameraY - 120) {
          const gap = 58 + Math.random() * Math.min(34, 20 + climbM * 0.04);
          g.highestPlatformY -= gap;
          const p = generatePlatformAt(g.highestPlatformY, climbM * 10);
          g.platforms.push(p);
          if (Math.random() < 0.28) {
            g.pickups.push({
              x: p.x + p.w / 2,
              y: p.y - 24,
              rocket: Math.random() < 0.13,
              taken: false,
              bob: Math.random() * Math.PI * 2,
            });
          }
        }

        // Cull off-screen bottom items
        g.platforms = g.platforms.filter((p) => p.y < g.cameraY + H + 80);
        g.pickups = g.pickups.filter((pk) => !pk.taken && pk.y < g.cameraY + H + 80);

        hudSyncAcc += dt;
        if (hudSyncAcc > 0.08) {
          hudSyncAcc = 0;
          setLiveScore(g.score);
          setAltitudeM(climbM);
        }

        // Fell below camera -> game over
        if (pl.y - g.cameraY > H + 42) {
          g.running = false;
          finishGame(g.score, climbM);
        }
      }

      drawScene(now);
      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [finishGame]);

  const handlePointerCanvas = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    inputRef.current.pointerX = ((clientX - rect.left) / rect.width) * W;
  };

  const handleClaimReward = async () => {
    if (claiming) return;
    if (!isSignedIn) {
      if (rewards.length > 0 && liveScore >= minScoreToWin) {
        onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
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
          ? `Bạn cần ${extraCost} điểm ROAR để nhận thưởng thêm lượt.`
          : `You need ${extraCost} ROAR points for an extra reward claim.`,
      });
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, liveScore);
      if (res?.won) {
        setClaimedResult({
          won: true,
          text: isVi
            ? `Đã nhận quà: ${res.reward?.label_vi || 'Điểm thưởng ROAR'}!`
            : `Claimed: ${res.reward?.label_en || 'ROAR Reward'}!`,
        });
      } else {
        setClaimedResult({
          won: false,
          text: isVi
            ? `Đạt tối thiểu ${minScoreToWin} điểm để mở khóa phần thưởng.`
            : `Reach at least ${minScoreToWin} points to unlock rewards.`,
        });
      }
    } finally {
      setClaiming(false);
    }
  };

  const reachedGoal = liveScore >= minScoreToWin;

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0A251B] via-[#071A13] to-[#04110C] p-4 sm:p-6 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
            {isVi ? 'HÀNH ĐỘNG LEO THÁP · ENDLESS SKY JUMP' : 'VERTICAL ACTION · ENDLESS SKY JUMP'}
          </div>
          <h3 className="mt-0.5 text-lg sm:text-xl font-black tracking-tight text-white">
            {isVi ? 'ROAR Nhảy Bậc Đỉnh Cao' : 'ROAR Highland Sky Jump'}
          </h3>
        </div>
        <button
          type="button"
          onClick={startGame}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white hover:bg-white/15 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {isVi ? 'Chơi lại' : 'Restart'}
        </button>
      </div>

      {/* Telemetry HUD */}
      <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/60">
            {isVi ? 'Điểm số' : 'Score'}
          </div>
          <div className="mt-0.5 text-lg font-black tabular-nums text-[#FDE047]">{liveScore}</div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/60">
            <Mountain className="w-3 h-3 text-emerald-300" />
            {isVi ? 'Độ cao' : 'Altitude'}
          </div>
          <div className="mt-0.5 text-lg font-black tabular-nums text-emerald-300">{altitudeM}m</div>
        </div>
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2">
          <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/60">
            <Trophy className="w-3 h-3 text-[#C6A667]" />
            {isVi ? 'Kỷ lục' : 'Best'}
          </div>
          <div className="mt-0.5 text-lg font-black tabular-nums text-[#E6C987]">{bestScore}</div>
        </div>
      </div>

      {/* Canvas Viewport */}
      <div className="relative mt-4 flex justify-center">
        <div className="relative w-full max-w-[360px] aspect-[360/520] rounded-2xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.6)] ring-1 ring-[#C6A667]/40">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              inputRef.current.pointerActive = true;
              handlePointerCanvas(e.clientX);
            }}
            onPointerMove={(e) => {
              if (inputRef.current.pointerActive) handlePointerCanvas(e.clientX);
            }}
            onPointerUp={() => {
              inputRef.current.pointerActive = false;
            }}
            onPointerCancel={() => {
              inputRef.current.pointerActive = false;
            }}
            className="h-full w-full block touch-none select-none"
          />

          {/* Ready Overlay */}
          {phase === 'ready' && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#04110C]/82 backdrop-blur-sm p-5">
              <div className="text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C6A667]/20 border border-[#C6A667]/40 text-[#FDE047]">
                  <Mountain className="w-7 h-7" />
                </div>
                <h4 className="text-lg font-black text-white">
                  {isVi ? 'Chinh Phục Đỉnh Tây Nguyên!' : 'Climb to the Sky Summit!'}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                  {isVi
                    ? 'Kéo tay trên màn hình, dùng nút Trái/Phải hoặc phím mũi tên. Đạp Lò Xo Vàng & ăn Tên Lửa Espresso để bay vút lên mây!'
                    : 'Drag on canvas, hold Left/Right buttons, or use arrow keys. Hit Golden Springs & Espresso Rockets to blast skyward!'}
                </p>
                <button
                  type="button"
                  onClick={startGame}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#C6A667] px-5 py-2.5 text-sm font-black text-[#071D15] shadow-lg hover:bg-[#D8B978] transition"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {isVi ? 'Bắt đầu nhảy' : 'Start Jumping'}
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {phase === 'ended' && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#04110C]/86 backdrop-blur-sm p-4">
              <div className="w-full max-w-[290px] rounded-2xl border border-[#C6A667]/40 bg-[#0A251B] p-5 text-center shadow-2xl">
                <div
                  className={`mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl ${
                    reachedGoal ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {reachedGoal ? <Trophy className="w-6 h-6" /> : <Flame className="w-6 h-6" />}
                </div>
                <h4 className="text-lg font-black text-white">
                  {reachedGoal
                    ? isVi
                      ? 'Vượt Ngưỡng Nhận Quà!'
                      : 'Reward Threshold Reached!'
                    : isVi
                    ? 'Kết Thúc Hành Trình'
                    : 'Run Complete'}
                </h4>
                <p className="mt-1 text-xs text-white/80">
                  {isVi
                    ? `Điểm: ${liveScore} · Độ cao: ${altitudeM}m (Mục tiêu ≥ ${minScoreToWin}đ)`
                    : `Score: ${liveScore} · Altitude: ${altitudeM}m (Goal: ${minScoreToWin}+)`}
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
                  {reachedGoal && !claimedResult?.won && (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={handleClaimReward}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#E6C987] px-4 py-2.5 text-xs font-black text-[#071D15] shadow-lg hover:brightness-105 disabled:opacity-60 transition"
                    >
                      <Gift className="w-4 h-4" />
                      {claiming
                        ? isVi
                          ? 'Đang nhận quà...'
                          : 'Claiming...'
                        : remainingFreeToday > 0
                        ? isVi
                          ? `Nhận Quà ROAR (${remainingFreeToday} lượt free)`
                          : `Claim Reward (${remainingFreeToday} free)`
                        : isVi
                        ? `Đổi ${extraCost} điểm nhận quà`
                        : `Use ${extraCost} pts to claim`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={startGame}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 transition"
                  >
                    <Sparkles className="w-4 h-4" />
                    {isVi ? 'Nhảy ván mới' : 'Jump Again'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Ergonomic Mobile Thumb Controls */}
      <div className="mx-auto mt-3.5 grid max-w-[360px] grid-cols-2 gap-3 select-none">
        <button
          type="button"
          onPointerDown={() => {
            inputRef.current.left = true;
          }}
          onPointerUp={() => {
            inputRef.current.left = false;
          }}
          onPointerLeave={() => {
            inputRef.current.left = false;
          }}
          onPointerCancel={() => {
            inputRef.current.left = false;
          }}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 text-sm font-black text-white active:bg-[#C6A667] active:text-[#071D15] touch-none transition"
        >
          <ArrowLeft className="w-5 h-5" />
          {isVi ? 'TRÁI' : 'LEFT'}
        </button>
        <button
          type="button"
          onPointerDown={() => {
            inputRef.current.right = true;
          }}
          onPointerUp={() => {
            inputRef.current.right = false;
          }}
          onPointerLeave={() => {
            inputRef.current.right = false;
          }}
          onPointerCancel={() => {
            inputRef.current.right = false;
          }}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 text-sm font-black text-white active:bg-[#C6A667] active:text-[#071D15] touch-none transition"
        >
          {isVi ? 'PHẢI' : 'RIGHT'}
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};

export default RoarSkyJumpGame;
