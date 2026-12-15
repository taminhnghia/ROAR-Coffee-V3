import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarDunkRushGameProps {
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
const GRAVITY = 1280;
const BALL_START_Y = 472;
const BALL_BASE_R = 26;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatLabel {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  scale: number;
}

export const RoarDunkRushGame: React.FC<RoarDunkRushGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 420);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [timeLeft, setTimeLeft] = useState(60);
  const [streak, setStreak] = useState(0);
  const [makes, setMakes] = useState(0);
  const [round, setRound] = useState(1);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('funk');
  const [muted, setMuted] = useState(() => stereoArcadeAudio.isMuted());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    score: 0,
    timeLeft: 60,
    streak: 0,
    makes: 0,
    round: 1,
    shotIndex: 0,
    // Hoop
    hoopX: W / 2,
    hoopY: 168,
    hoopDir: 1,
    hoopSpeed: 0,
    rimHalfW: 42,
    netWave: 0,
    backboardFlash: 0,
    // Ball
    ballX: W / 2,
    ballY: BALL_START_Y,
    ballVx: 0,
    ballVy: 0,
    ballZ: 0, // 0 = near camera, 1 = hoop plane
    ballRot: 0,
    ballSpin: 0,
    inFlight: false,
    passedPeak: false,
    touchedRim: false,
    scoredThisShot: false,
    isMoneyBall: false,
    // Drag aim
    dragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragCurX: 0,
    dragCurY: 0,
    // Juice
    shake: 0,
    elapsed: 0,
    particles: [] as Particle[],
    floats: [] as FloatLabel[],
    trail: [] as Array<{ x: number; y: number; r: number; alpha: number; fire: boolean }>,
  });

  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

  const resetBall = useCallback((nextIdx: number) => {
    const s = stateRef.current;
    // Slight varied horizontal spawn positions after 3 makes for thrilling angles
    const offset = nextIdx < 2 ? 0 : (Math.random() - 0.5) * 165;
    s.ballX = W / 2 + offset;
    s.ballY = BALL_START_Y;
    s.ballVx = 0;
    s.ballVy = 0;
    s.ballZ = 0;
    s.ballRot = 0;
    s.ballSpin = 0;
    s.inFlight = false;
    s.passedPeak = false;
    s.touchedRim = false;
    s.scoredThisShot = false;
    s.isMoneyBall = nextIdx > 0 && nextIdx % 4 === 0;
  }, []);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.score = 0;
    s.timeLeft = 60;
    s.streak = 0;
    s.makes = 0;
    s.round = 1;
    s.shotIndex = 0;
    s.hoopX = W / 2;
    s.hoopY = 168;
    s.hoopDir = 1;
    s.hoopSpeed = 0;
    s.netWave = 0;
    s.backboardFlash = 0;
    s.shake = 0;
    s.particles = [];
    s.floats = [];
    s.trail = [];
    s.dragging = false;
    resetBall(0);

    setPhase('playing');
    setScore(0);
    setTimeLeft(60);
    setStreak(0);
    setMakes(0);
    setRound(1);
    setClaimed(false);
    setClaimError('');
    setShowFx(false);

    stereoArcadeAudio.setIntensity(0.15);
    stereoArcadeAudio.startBgm(bgmTrack);
  }, [bgmTrack, resetBall]);

  const finishGame = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === 'gameover') return;
    s.phase = 'gameover';
    setPhase('gameover');
    stereoArcadeAudio.setIntensity(0);
    stereoArcadeAudio.stopBgm();
    if (s.score >= minScoreToWin) {
      stereoArcadeAudio.victoryFanfare();
      setShowFx(true);
    } else {
      stereoArcadeAudio.gameOverTone();
    }
    if (s.score > bestRef.current) {
      setBestScore(s.score);
      bestRef.current = s.score;
      onSaveRef.current?.({
        currentLevel: Math.max(1, Math.floor(s.makes / 3) + 1),
        maxLevel: Math.max(1, Math.floor(s.makes / 3) + 1),
        bestScore: s.score,
      });
    }
  }, [minScoreToWin]);

  const emitBurst = (x: number, y: number, color: string, count = 18, speed = 220) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.75);
      s.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        life: 0.5 + Math.random() * 0.35,
        maxLife: 0.85,
        color,
        size: 2.5 + Math.random() * 3.5,
      });
    }
  };

  const launchShot = useCallback((dx: number, dy: number) => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.inFlight) return;
    // Require upward flick
    if (dy > -22) return;
    const clampedDy = Math.max(-230, Math.min(-45, dy));
    const powerNorm = Math.min(1, Math.abs(clampedDy) / 185);
    s.ballVx = Math.max(-360, Math.min(360, dx * 2.45));
    s.ballVy = -(680 + powerNorm * 355);
    s.ballSpin = (s.ballVx / 160) * 6 + (Math.random() > 0.5 ? 5 : -5);
    s.inFlight = true;
    s.passedPeak = false;
    s.touchedRim = false;
    s.scoredThisShot = false;
    const pan = (s.ballX - W / 2) / (W / 2);
    stereoArcadeAudio.basketShoot(pan);
  }, []);

  // Quick shoot helper (for Space / Enter or mobile Quick-Shoot button)
  const triggerQuickShoot = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.inFlight) return;
    const leadX = s.hoopX + s.hoopDir * s.hoopSpeed * 0.52;
    const aimDx = (leadX - s.ballX) / 2.45 + (Math.random() - 0.5) * 14;
    launchShot(aimDx, -148);
  }, [launchShot]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') return;
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        triggerQuickShoot();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerQuickShoot]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.inFlight) return;
    const pt = toCanvasCoords(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    s.dragging = true;
    s.dragStartX = pt.x;
    s.dragStartY = pt.y;
    s.dragCurX = pt.x;
    s.dragCurY = pt.y;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.dragging) return;
    const pt = toCanvasCoords(e);
    s.dragCurX = pt.x;
    s.dragCurY = pt.y;
  };

  const handlePointerUp = () => {
    const s = stateRef.current;
    if (!s.dragging) return;
    s.dragging = false;
    const dx = s.dragCurX - s.dragStartX;
    const dy = s.dragCurY - s.dragStartY;
    launchShot(dx, dy);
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
    let hudTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - lastTs) / 1000);
      lastTs = now;
      const s = stateRef.current;
      s.elapsed += dt;

      if (s.phase === 'playing') {
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        if (s.timeLeft <= 0 && !s.inFlight) {
          finishGame();
        }

        // Dynamic hoop motion scales up with makes
        if (s.makes >= 3) {
          s.hoopSpeed = Math.min(148, 42 + (s.makes - 2) * 11);
          s.hoopX += s.hoopDir * s.hoopSpeed * dt;
          if (s.hoopX > W - 88) {
            s.hoopX = W - 88;
            s.hoopDir = -1;
          } else if (s.hoopX < 88) {
            s.hoopX = 88;
            s.hoopDir = 1;
          }
        }
        if (s.makes >= 8) {
          s.hoopY = 168 + Math.sin(s.elapsed * 2.1) * 18;
        }

        // Ball flight physics
        if (s.inFlight) {
          const prevY = s.ballY;
          s.ballVy += GRAVITY * dt;
          s.ballX += s.ballVx * dt;
          s.ballY += s.ballVy * dt;
          s.ballRot += s.ballSpin * dt;
          s.ballZ = Math.min(1, s.ballZ + dt * 1.45);
          if (s.ballVy > 0) s.passedPeak = true;

          // Side walls bounce
          if (s.ballX < 24) {
            s.ballX = 24;
            s.ballVx = Math.abs(s.ballVx) * 0.65;
          } else if (s.ballX > W - 24) {
            s.ballX = W - 24;
            s.ballVx = -Math.abs(s.ballVx) * 0.65;
          }

          // Trail
          const onFire = s.streak >= 3;
          s.trail.push({
            x: s.ballX,
            y: s.ballY,
            r: BALL_BASE_R * (1 - s.ballZ * 0.34),
            alpha: 0.72,
            fire: onFire || s.isMoneyBall,
          });
          if (onFire && Math.random() < 0.7) {
            s.particles.push({
              x: s.ballX + (Math.random() - 0.5) * 14,
              y: s.ballY + (Math.random() - 0.5) * 14,
              vx: (Math.random() - 0.5) * 55,
              vy: -40 - Math.random() * 60,
              life: 0.3,
              maxLife: 0.3,
              color: Math.random() > 0.5 ? '#F97316' : '#FDE047',
              size: 3 + Math.random() * 3,
            });
          }

          // Rim collisions once descending near hoop depth
          if (s.passedPeak && s.ballZ > 0.52) {
            const ballR = BALL_BASE_R * (1 - s.ballZ * 0.34);
            const leftRimX = s.hoopX - s.rimHalfW;
            const rightRimX = s.hoopX + s.rimHalfW;
            const rimY = s.hoopY;

            for (const rx of [leftRimX, rightRimX]) {
              const dx = s.ballX - rx;
              const dy = s.ballY - rimY;
              const dist = Math.hypot(dx, dy);
              const minD = ballR + 5;
              if (dist < minD && dist > 0.01) {
                const nx = dx / dist;
                const ny = dy / dist;
                s.ballX = rx + nx * minD;
                s.ballY = rimY + ny * minD;
                const dot = s.ballVx * nx + s.ballVy * ny;
                s.ballVx = (s.ballVx - 1.65 * dot * nx) * 0.74;
                s.ballVy = (s.ballVy - 1.65 * dot * ny) * 0.74;
                s.touchedRim = true;
                s.backboardFlash = 0.5;
                s.shake = Math.max(s.shake, 4);
                stereoArcadeAudio.basketRim((rx - W / 2) / (W / 2), 0.75);
                emitBurst(rx, rimY, '#FDE047', 6, 110);
              }
            }

            // Score detection: crosses hoop plane downward inside rim
            if (!s.scoredThisShot && prevY <= rimY + 6 && s.ballY > rimY + 6) {
              if (Math.abs(s.ballX - s.hoopX) < s.rimHalfW - 6) {
                s.scoredThisShot = true;
                s.makes += 1;
                s.streak += 1;
                s.netWave = 1;
                s.backboardFlash = 1;
                const isSwish = !s.touchedRim;
                const mult = Math.min(4, 1 + Math.floor(s.streak / 3)) * (s.isMoneyBall ? 2 : 1);
                const basePts = isSwish ? 35 : 22;
                const earned = basePts * mult;
                s.score += earned;
                if (isSwish) {
                  s.timeLeft = Math.min(60, s.timeLeft + 2);
                }
                s.shake = isSwish ? 7 : 4;

                const pan = (s.hoopX - W / 2) / (W / 2);
                stereoArcadeAudio.basketSwish(pan, s.streak);
                stereoArcadeAudio.setIntensity(Math.min(1, 0.2 + s.streak * 0.16));

                emitBurst(s.hoopX, s.hoopY + 20, s.isMoneyBall ? '#FDE047' : isSwish ? '#10B981' : '#C6A667', isSwish ? 26 : 16, 260);
                s.floats.push({
                  x: s.hoopX,
                  y: s.hoopY - 18,
                  text: isSwish
                    ? `${s.streak >= 3 ? '🔥 ' : ''}SWISH! +${earned}`
                    : `+${earned}`,
                  color: s.isMoneyBall ? '#FDE047' : isSwish ? '#34D399' : '#FDE68A',
                  life: 1.05,
                  scale: isSwish ? 1.25 : 1,
                });
                if (isSwish) {
                  s.floats.push({
                    x: s.hoopX,
                    y: s.hoopY + 12,
                    text: '+2s BONUS',
                    color: '#38BDF8',
                    life: 0.9,
                    scale: 0.9,
                  });
                }
                // Tournament Round Clear milestone every 4 baskets!
                const nextRound = Math.floor(s.makes / 4) + 1;
                if (nextRound > s.round) {
                  s.round = nextRound;
                  const roundBonus = 100 * (nextRound - 1);
                  s.score += roundBonus;
                  s.timeLeft = Math.min(75, s.timeLeft + 8);
                  setRound(s.round);
                  stereoArcadeAudio.victoryFanfare();
                  emitBurst(W / 2, 130, '#FDE047', 30, 290);
                  s.floats.push({
                    x: W / 2,
                    y: 120,
                    text: `ROUND ${s.round}! +${roundBonus} · +8s`,
                    color: '#FDE047',
                    life: 1.4,
                    scale: 1.15,
                  });
                }
                setScore(s.score);
                setStreak(s.streak);
                setMakes(s.makes);
              }
            }
          }

          // Out of bounds -> next ball
          if (s.ballY > H + 48 || s.ballY < -140) {
            if (!s.scoredThisShot) {
              s.streak = 0;
              setStreak(0);
              stereoArcadeAudio.setIntensity(0.15);
            }
            s.shotIndex += 1;
            if (s.timeLeft <= 0) {
              s.inFlight = false;
              finishGame();
            } else {
              resetBall(s.shotIndex);
            }
          }
        }

        hudTimer += dt;
        if (hudTimer >= 0.12) {
          hudTimer = 0;
          setTimeLeft(Math.ceil(s.timeLeft));
        }
      }

      // Decay VFX
      s.netWave = Math.max(0, s.netWave - dt * 2.4);
      s.backboardFlash = Math.max(0, s.backboardFlash - dt * 2.8);
      s.shake = Math.max(0, s.shake - dt * 22);

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }
      for (let i = s.floats.length - 1; i >= 0; i--) {
        const f = s.floats[i];
        f.y -= 42 * dt;
        f.life -= dt;
        if (f.life <= 0) s.floats.splice(i, 1);
      }
      for (let i = s.trail.length - 1; i >= 0; i--) {
        s.trail[i].alpha -= dt * 3.1;
        if (s.trail[i].alpha <= 0) s.trail.splice(i, 1);
      }

      // ===== RENDER =====
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // Arena Backdrop Gradient
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#041A12');
      bg.addColorStop(0.55, '#0A2E20');
      bg.addColorStop(1, '#1A1410');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Animated Stadium Spotlights
      for (let i = 0; i < 3; i++) {
        const sx = 80 + i * 140 + Math.sin(s.elapsed * 0.9 + i * 1.7) * 35;
        const beam = ctx.createLinearGradient(sx, 0, sx + (i - 1) * 60, 340);
        beam.addColorStop(0, 'rgba(198,166,103,0.18)');
        beam.addColorStop(1, 'rgba(198,166,103,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(sx - 18, 0);
        ctx.lineTo(sx + 18, 0);
        ctx.lineTo(sx + 92, 350);
        ctx.lineTo(sx - 92, 350);
        ctx.closePath();
        ctx.fill();
      }

      // Polished Hardwood Court Floor Perspective
      const floorGrad = ctx.createLinearGradient(0, 355, 0, H);
      floorGrad.addColorStop(0, '#3D2614');
      floorGrad.addColorStop(1, '#6B4223');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 355, W, H - 355);

      ctx.strokeStyle = 'rgba(253,230,138,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 355);
      ctx.lineTo(W, 355);
      ctx.stroke();

      // Court 3-point arc
      ctx.strokeStyle = 'rgba(253,230,138,0.28)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(W / 2, 358, 175, 76, 0, 0, Math.PI);
      ctx.stroke();

      // Backboard + Rim
      const hx = s.hoopX;
      const hy = s.hoopY;

      // Support pole
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(hx - 7, 0, 14, hy - 54);

      // Tempered Glass Backboard
      ctx.save();
      ctx.fillStyle = `rgba(255,255,255,${0.12 + s.backboardFlash * 0.16})`;
      ctx.strokeStyle = s.backboardFlash > 0.2 ? '#FDE047' : '#C6A667';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(hx - 76, hy - 84, 152, 92, 10);
      ctx.fill();
      ctx.stroke();

      // Inner shooter square
      ctx.strokeStyle = s.streak >= 3 ? '#F97316' : 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(hx - 30, hy - 44, 60, 42);
      ctx.restore();

      // Draw Ball BEHIND rim if falling through hoop or behind plane
      const drawBall = () => {
        const scale = 1 - s.ballZ * 0.34;
        const r = BALL_BASE_R * scale;

        // Ball floor shadow when near ground
        if (!s.inFlight) {
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.ellipse(s.ballX, BALL_START_Y + BALL_BASE_R + 6, BALL_BASE_R * 0.95, 8, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Motion trail
        for (const tr of s.trail) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, tr.alpha * 0.45);
          ctx.fillStyle = tr.fire ? '#F97316' : '#C6A667';
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, tr.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(s.ballX, s.ballY);
        ctx.rotate(s.ballRot);

        // On-Fire or Money-Ball outer aura
        if (s.streak >= 3 || s.isMoneyBall) {
          ctx.shadowColor = s.isMoneyBall ? '#FDE047' : '#F97316';
          ctx.shadowBlur = 18;
        }

        const ballGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.32, r * 0.15, 0, 0, r);
        if (s.isMoneyBall) {
          ballGrad.addColorStop(0, '#FEF08A');
          ballGrad.addColorStop(0.55, '#EAB308');
          ballGrad.addColorStop(1, '#92400E');
        } else {
          ballGrad.addColorStop(0, '#FB923C');
          ballGrad.addColorStop(0.6, '#EA580C');
          ballGrad.addColorStop(1, '#7C2D12');
        }
        ctx.fillStyle = ballGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // Basketball seams
        ctx.strokeStyle = 'rgba(20,10,4,0.68)';
        ctx.lineWidth = Math.max(1.4, r * 0.08);
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.moveTo(0, -r);
        ctx.lineTo(0, r);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-r * 0.65, 0, r * 0.65, -0.95, 0.95);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(r * 0.65, 0, r * 0.65, Math.PI - 0.95, Math.PI + 0.95);
        ctx.stroke();

        if (s.isMoneyBall) {
          ctx.fillStyle = '#041A12';
          ctx.font = `900 ${Math.round(r * 0.55)}px ui-monospace, monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('2X', 0, 1);
        }
        ctx.restore();
      };

      const drawNetAndRim = () => {
        // Animated Rope Net
        const sway = Math.sin(s.elapsed * 22) * s.netWave * 11;
        const rimW = s.rimHalfW;
        const netH = 54 + s.netWave * 8;
        ctx.strokeStyle = 'rgba(248,250,252,0.88)';
        ctx.lineWidth = 2;
        const topPts = 7;
        for (let i = 0; i <= topPts; i++) {
          const t = i / topPts;
          const xTop = hx - rimW + t * rimW * 2;
          const xBot = hx - rimW * 0.56 + t * rimW * 1.12 + sway;
          ctx.beginPath();
          ctx.moveTo(xTop, hy + 2);
          ctx.quadraticCurveTo((xTop + xBot) / 2 + sway * 0.5, hy + netH * 0.55, xBot, hy + netH);
          ctx.stroke();
        }
        // Horizontal diamond mesh rings
        for (let r = 1; r <= 3; r++) {
          const f = r / 4;
          const half = rimW * (1 - f * 0.42);
          ctx.beginPath();
          ctx.moveTo(hx - half + sway * f, hy + netH * f);
          ctx.lineTo(hx + half + sway * f, hy + netH * f);
          ctx.stroke();
        }

        // Front Metallic Rim
        ctx.strokeStyle = s.streak >= 3 ? '#FDE047' : '#F97316';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(hx - rimW, hy);
        ctx.lineTo(hx + rimW, hy);
        ctx.stroke();
      };

      // Proper Z-order: rising ball in front of net; descending near hoop behind front rim!
      if (s.inFlight && s.passedPeak && s.ballZ > 0.6) {
        drawBall();
        drawNetAndRim();
      } else {
        drawNetAndRim();
        drawBall();
      }

      // Aiming Trajectory Preview Dots when dragging
      if (s.dragging && !s.inFlight && s.dragCurY - s.dragStartY < -18) {
        const dx = s.dragCurX - s.dragStartX;
        const dy = Math.max(-230, Math.min(-45, s.dragCurY - s.dragStartY));
        const powerNorm = Math.min(1, Math.abs(dy) / 185);
        const vx = Math.max(-360, Math.min(360, dx * 2.45));
        const vy = -(680 + powerNorm * 355);
        for (let i = 1; i <= 9; i++) {
          const t = i * 0.055;
          const px = s.ballX + vx * t;
          const py = s.ballY + vy * t + 0.5 * GRAVITY * t * t;
          ctx.fillStyle = `rgba(253,230,138,${0.85 - i * 0.08})`;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(2, 5.2 - i * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
      }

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

      // Floating Score Callouts
      for (const f of s.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
        ctx.font = `900 ${Math.round(18 * f.scale)}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#041A12';
        ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }

      // ON FIRE banner inside canvas top
      if (s.phase === 'playing' && s.streak >= 3) {
        ctx.save();
        ctx.fillStyle = 'rgba(249,115,22,0.22)';
        ctx.fillRect(0, 0, W, 28);
        ctx.font = '900 12px ui-monospace, monospace';
        ctx.fillStyle = '#FDE047';
        ctx.textAlign = 'center';
        ctx.fillText(`🔥 ON FIRE STREAK x${s.streak} · MULTIPLIER BOOST!`, W / 2, 18);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [finishGame, resetBall]);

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
    const pick = rewards[Math.floor(Math.random() * rewards.length)];
    onDemoResult(pick);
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

      {/* Telemetry HUD */}
      <div className="w-full grid grid-cols-5 gap-1.5 bg-[#041C12] border border-[#C6A667]/30 rounded-xl p-2 text-white">
        <div className="bg-black/35 rounded-lg px-1.5 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Vòng' : 'Round'}</div>
          <div className="font-mono text-sm font-black text-sky-300 tabular-nums">R{round}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-1.5 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-sm font-black text-[#FDE047] tabular-nums">{score}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-1.5 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Giờ' : 'Time'}</div>
          <div className={`font-mono text-sm font-black tabular-nums ${timeLeft <= 10 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {timeLeft}s
          </div>
        </div>
        <div className="bg-black/35 rounded-lg px-1.5 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Chuỗi' : 'Streak'}</div>
          <div className="font-mono text-sm font-black text-orange-400 tabular-nums">{streak}</div>
        </div>
        <div className="bg-black/35 rounded-lg px-1.5 py-1.5 text-center">
          <div className="text-[10px] text-white/60 font-semibold">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm font-black text-[#C6A667] tabular-nums">{bestScore}</div>
        </div>
      </div>

      {/* Arena Canvas */}
      <div className="relative w-full aspect-[440/560] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#041A12]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/82 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500 to-[#C6A667] flex items-center justify-center shadow-lg mb-3">
              <Flame className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-xl font-black tracking-tight text-[#FDE68A]">ROAR DUNK RUSH 3D</h3>
            <p className="text-xs text-white/80 mt-2 max-w-[310px] leading-relaxed">
              {isVi
                ? `Vuốt lên để ném bóng vào rổ! Ghi Swish không chạm vành nhận +2s thưởng giờ, chuỗi 3 quả bật Bóng Lửa ON FIRE & Bóng Vàng 2X. Đạt ${minScoreToWin} điểm mở kho quà!`
                : `Flick upward to sink swishes! Clean swishes add +2s time bonus, 3x streak ignites ON FIRE mode & Gold Money Balls pay 2X. Hit ${minScoreToWin} pts to claim prizes!`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'Bắt đầu ném rổ' : 'Start Shooting'}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {qualified ? (isVi ? 'XẠ THỦ BÓNG RỔ ROAR!' : 'CHAMPION SHOOTER!') : (isVi ? 'HẾT GIỜ THI ĐẤU' : 'BUZZER BEATER')}
            </h4>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi
                  ? `Ghi ${makes} quả thành công · Mở quà ROAR ngay!`
                  : `${makes} baskets made · Claim your ROAR prize!`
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
                {isVi ? 'Chơi lại' : 'Play Again'}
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

      {/* Bottom Assist Bar */}
      <div className="w-full flex items-center justify-between gap-2 text-xs">
        <span className="text-slate-600 dark:text-slate-300 text-[11px]">
          {isVi ? 'Mẹo: Vuốt lên ngắm đường chấm vàng hoặc nhấn Space' : 'Tip: Flick up along the golden arc or press Space'}
        </span>
        <button
          type="button"
          disabled={phase !== 'playing'}
          onClick={triggerQuickShoot}
          className="px-3.5 py-2 rounded-xl bg-[#00552B] hover:bg-[#006B37] disabled:opacity-40 text-white font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
        >
          {isVi ? 'Ném nhanh' : 'Quick Shot'}
        </button>
      </div>
    </div>
  );
};
