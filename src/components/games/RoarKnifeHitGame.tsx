import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Gift,
  Music,
  Play,
  RotateCcw,
  Target,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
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

interface RoarKnifeHitGameProps {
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
const H = 540;
const TARGET_X = W / 2;
const TARGET_Y = 192;
const TARGET_R = 76;
const KNIFE_START_Y = H - 92;
const KNIFE_LEN = 66;

interface FlyingKnife {
  y: number;
  vy: number;
  ricochet?: { x: number; y: number; vx: number; vy: number; rot: number; vRot: number };
}

interface OrbitCherry {
  angle: number;
  sliced: boolean;
}

interface WoodSplinter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  w: number;
  h: number;
  color: string;
  life: number;
}

function normalizeAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r;
}

function angularDist(a: number, b: number): number {
  const diff = Math.abs(normalizeAngle(a) - normalizeAngle(b));
  return Math.min(diff, Math.PI * 2 - diff);
}

const BOSS_NAMES_VI = ['Thùng Gỗ Sồi Cư M\'gar', 'Trống Rang Reserve', 'Lõi Báo Đen Huyền Thoại'];
const BOSS_NAMES_EN = ['Cu M\'gar Oak Barrel', 'Reserve Roaster Drum', 'Black Panther Core'];

export const RoarKnifeHitGame: React.FC<RoarKnifeHitGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 250;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(W, H, 24));
  const wheelAngleRef = useRef<number>(0);
  const wheelPulseRef = useRef<number>(0);
  const embeddedRef = useRef<number[]>([]); // angles relative to wheel
  const cherriesRef = useRef<OrbitCherry[]>([]);
  const flyingRef = useRef<FlyingKnife | null>(null);
  const splintersRef = useRef<WoodSplinter[]>([]);
  const shatterDelayRef = useRef<number>(0);

  const [stage, setStage] = useState<number>(1);
  const [maxStage, setMaxStage] = useState<number>(Math.max(1, savedProgress?.max_level || 1));
  const [knivesLeft, setKnivesLeft] = useState<number>(7);
  const [knivesTotal, setKnivesTotal] = useState<number>(7);
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [phase, setPhase] = useState<'playing' | 'shattering' | 'gameover'>('playing');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [lofiOn, setLofiOn] = useState<boolean>(false);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimed, setClaimed] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const stageRef = useRef<number>(1);
  const knivesLeftRef = useRef<number>(7);
  const scoreRef = useRef<number>(0);
  const phaseRef = useRef<'playing' | 'shattering' | 'gameover'>('playing');
  const soundRef = useRef<boolean>(true);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  const onSaveProgressRef = useRef(onSaveProgress);
  const lastSavedKeyRef = useRef('');
  useEffect(() => {
    onSaveProgressRef.current = onSaveProgress;
  }, [onSaveProgress]);

  useEffect(() => {
    const resolvedBest = Math.max(bestScore, score);
    const resolvedMax = Math.max(maxStage, stage);
    if (resolvedBest <= 0 && resolvedMax <= 1) return;
    const key = `${stage}:${resolvedMax}:${resolvedBest}`;
    if (lastSavedKeyRef.current === key) return;
    lastSavedKeyRef.current = key;
    onSaveProgressRef.current?.({
      currentLevel: stage,
      maxLevel: resolvedMax,
      bestScore: resolvedBest,
      stateJson: { stage, bestScore: resolvedBest },
    });
  }, [stage, maxStage, bestScore, score]);

  const setupStage = useCallback((stageNum: number, resetScore = false) => {
    stageRef.current = stageNum;
    setStage(stageNum);
    setMaxStage((m) => Math.max(m, stageNum));
    if (resetScore) {
      scoreRef.current = 0;
      setScore(0);
      setClaimed(false);
    }

    const isBoss = stageNum % 3 === 0;
    const needed = Math.min(11, 6 + Math.floor(stageNum * 0.7) + (isBoss ? 2 : 0));
    knivesLeftRef.current = needed;
    setKnivesLeft(needed);
    setKnivesTotal(needed);

    // Pre-embedded obstacle blades on stage 2+
    const preCount = stageNum === 1 ? 0 : Math.min(4, 1 + Math.floor(stageNum / 2));
    const embedded: number[] = [];
    for (let i = 0; i < preCount; i++) {
      embedded.push((Math.PI * 2 * i) / preCount + 0.35);
    }
    embeddedRef.current = embedded;

    // Place 2–3 golden coffee cherries on open rim spots
    const cherries: OrbitCherry[] = [];
    const cCount = isBoss ? 3 : 2;
    for (let i = 0; i < cCount; i++) {
      const candidate = (Math.PI * 2 * i) / cCount + 0.85;
      if (embedded.every((e) => angularDist(e, candidate) > 0.32)) {
        cherries.push({ angle: candidate, sliced: false });
      }
    }
    cherriesRef.current = cherries;
    flyingRef.current = null;
    shatterDelayRef.current = 0;
    phaseRef.current = 'playing';
    setPhase('playing');
  }, []);

  useEffect(() => {
    setupStage(1, true);
  }, [setupStage]);

  const spawnSplinters = useCallback((x: number, y: number, count: number, big = false) => {
    const colors = ['#C6A667', '#8B5A2B', '#5C3A18', '#FEF08A', '#D97706'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (big ? 3.2 : 1.8) + Math.random() * (big ? 6.5 : 3.5);
      splintersRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (big ? 2.5 : 0.8),
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.35,
        w: big ? 10 + Math.random() * 14 : 4 + Math.random() * 6,
        h: big ? 6 + Math.random() * 10 : 3 + Math.random() * 4,
        color: colors[i % colors.length],
        life: 1,
      });
    }
  }, []);

  const throwKnife = useCallback(() => {
    if (phaseRef.current !== 'playing' || flyingRef.current || knivesLeftRef.current <= 0) return;
    flyingRef.current = { y: KNIFE_START_Y, vy: -34 };
    if (soundRef.current) gameSound.knifeThrow();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (phaseRef.current === 'gameover') setupStage(1, true);
        else throwKnife();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setupStage, throwKnife]);

  useEffect(() => {
    let rafId = 0;
    let t = 0;

    const drawKnifeSprite = (ctx: CanvasRenderingContext2D, x: number, y: number, rot = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      // Blade tip pointing UP (-Y)
      const bladeGrad = ctx.createLinearGradient(-5, -KNIFE_LEN / 2, 5, 0);
      bladeGrad.addColorStop(0, '#F8FAFC');
      bladeGrad.addColorStop(0.5, '#CBD5E1');
      bladeGrad.addColorStop(1, '#64748B');
      ctx.fillStyle = bladeGrad;
      ctx.beginPath();
      ctx.moveTo(0, -KNIFE_LEN * 0.55);
      ctx.lineTo(6.5, -6);
      ctx.lineTo(4.5, 8);
      ctx.lineTo(-4.5, 8);
      ctx.lineTo(-6.5, -6);
      ctx.closePath();
      ctx.fill();

      // Gold bolster guard
      ctx.fillStyle = '#C6A667';
      ctx.fillRect(-9, 6, 18, 5);

      // Walnut espresso handle
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.roundRect(-5, 11, 10, 22, 3);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.arc(0, 22, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const loop = () => {
      t += 0.016;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const st = stageRef.current;
          const isBoss = st % 3 === 0;

          // Authentic dynamic Ketchapp rotation curves!
          if (phaseRef.current === 'playing') {
            let omega = 0.032 + Math.min(0.03, st * 0.004);
            if (isBoss) {
              // Boss: rapid burst + sudden pause & reverse!
              const cycle = Math.sin(t * 1.65) + Math.sin(t * 3.1) * 0.55;
              omega = cycle * 0.056;
            } else if (st % 2 === 0) {
              // Oscillating speed & reversal
              omega = Math.sin(t * 1.15) * (0.044 + st * 0.0025);
            } else if (st >= 5) {
              omega = (0.025 + Math.sin(t * 2.2) * 0.028) * (st % 4 === 1 ? 1 : -1);
            }
            wheelAngleRef.current = normalizeAngle(wheelAngleRef.current + omega);
          }

          if (wheelPulseRef.current > 0) wheelPulseRef.current *= 0.8;
          stepJuice(juiceRef.current, W, H);

          // Shatter transition delay
          if (phaseRef.current === 'shattering') {
            shatterDelayRef.current -= 1;
            if (shatterDelayRef.current <= 0) {
              setupStage(stageRef.current + 1, false);
            }
          }

          // Flying knife physics
          const fk = flyingRef.current;
          if (fk) {
            if (fk.ricochet) {
              fk.ricochet.x += fk.ricochet.vx;
              fk.ricochet.y += fk.ricochet.vy;
              fk.ricochet.vy += 0.65;
              fk.ricochet.rot += fk.ricochet.vRot;
              if (fk.ricochet.y > H + 80) {
                flyingRef.current = null;
              }
            } else {
              fk.y += fk.vy;
              if (fk.y - KNIFE_LEN * 0.45 <= TARGET_Y + TARGET_R) {
                // Impact at bottom of wheel (world angle = +PI/2)
                const hitLocalAngle = normalizeAngle(Math.PI / 2 - wheelAngleRef.current);
                const clashed = embeddedRef.current.some((ang) => angularDist(ang, hitLocalAngle) < 0.21);

                if (clashed) {
                  // Clang ricochet -> Game Over!
                  fk.ricochet = {
                    x: TARGET_X,
                    y: TARGET_Y + TARGET_R + 18,
                    vx: (Math.random() > 0.5 ? 1 : -1) * 7.5,
                    vy: 5,
                    rot: 0,
                    vRot: 0.35,
                  };
                  triggerBombExplosion(juiceRef.current, TARGET_X, TARGET_Y + TARGET_R, 'medium', '#F87171');
                  spawnSplinters(TARGET_X, TARGET_Y + TARGET_R, 14, false);
                  phaseRef.current = 'gameover';
                  setPhase('gameover');
                  if (soundRef.current) {
                    gameSound.knifeClash();
                    gameSound.megaBombBlast();
                  }
                } else {
                  // Stick cleanly into barrel!
                  embeddedRef.current.push(hitLocalAngle);
                  flyingRef.current = null;
                  wheelPulseRef.current = 9;
                  juiceRef.current.shakeTrauma = Math.min(14, juiceRef.current.shakeTrauma + 4.2);
                  spawnSplinters(TARGET_X, TARGET_Y + TARGET_R, 10, false);

                  // Check if we sliced a golden cherry!
                  let bonus = 0;
                  for (const ch of cherriesRef.current) {
                    if (!ch.sliced && angularDist(ch.angle, hitLocalAngle) < 0.26) {
                      ch.sliced = true;
                      bonus += 30;
                      spawnSplinters(TARGET_X, TARGET_Y + TARGET_R + 6, 14, false);
                      triggerLightning(juiceRef.current, TARGET_X, 14, TARGET_X, TARGET_Y + TARGET_R, '#FEF08A', true);
                      triggerPraise(
                        juiceRef.current,
                        isVi ? 'CHÉM CHUẨN +30!' : 'CHERRY SLICE +30!',
                        W / 2,
                        108,
                        'gold'
                      );
                      if (soundRef.current) {
                        gameSound.catchGolden();
                        gameSound.lightningStrike();
                      }
                    }
                  }

                  knivesLeftRef.current -= 1;
                  setKnivesLeft(knivesLeftRef.current);
                  const pts = 18 + bonus;
                  scoreRef.current += pts;
                  setScore(scoreRef.current);
                  setBestScore((b) => Math.max(b, scoreRef.current));
                  if (soundRef.current) gameSound.knifeStick(embeddedRef.current.length);

                  if (embeddedRef.current.length % 4 === 0 && knivesLeftRef.current > 0) {
                    const tier = Math.min(5, Math.floor(embeddedRef.current.length / 4) + 1);
                    const pr = getPraiseByTier(tier, isVi);
                    triggerPraise(juiceRef.current, pr.text, W / 2, 92, pr.tone);
                    if (soundRef.current) gameSound.praiseChime(tier);
                  }

                  // Stage Clear -> Barrel Shatter!
                  if (knivesLeftRef.current <= 0) {
                    scoreRef.current += isBoss ? 120 : 60;
                    setScore(scoreRef.current);
                    setBestScore((b) => Math.max(b, scoreRef.current));
                    spawnSplinters(TARGET_X, TARGET_Y, 42, true);
                    triggerBombExplosion(juiceRef.current, TARGET_X, TARGET_Y, 'mega', '#FACC15');
                    triggerLightning(juiceRef.current, TARGET_X - 95, 14, TARGET_X, TARGET_Y, '#FEF08A', true);
                    triggerLightning(juiceRef.current, TARGET_X + 95, 14, TARGET_X, TARGET_Y, '#7DD3FC', false);
                    triggerPraise(
                      juiceRef.current,
                      isBoss
                        ? isVi
                          ? 'HẠ BOSS ĐỈNH CAO!!'
                          : 'BOSS SHATTERED!!'
                        : isVi
                        ? 'PHÁ THÙNG XUẤT SẮC!'
                        : 'BARREL SHATTERED!',
                      W / 2,
                      130,
                      isBoss ? 'lightning' : 'fire',
                      isBoss ? '+120 PTS' : '+60 PTS'
                    );
                    phaseRef.current = 'shattering';
                    setPhase('shattering');
                    shatterDelayRef.current = 46;
                    if (soundRef.current) {
                      gameSound.barrelShatter();
                      gameSound.megaBombBlast();
                      gameSound.lightningStrike();
                      gameSound.praiseChime(isBoss ? 5 : 3);
                    }
                    if (isBoss || scoreRef.current >= minScoreToWin) {
                      setShowFireworks(true);
                      window.setTimeout(() => setShowFireworks(false), 2400);
                    }
                  }
                }
              }
            }
          }

          // Splinters
          for (const sp of splintersRef.current) {
            sp.x += sp.vx;
            sp.y += sp.vy;
            sp.vy += 0.28;
            sp.rot += sp.vRot;
            sp.life -= 0.024;
          }
          splintersRef.current = splintersRef.current.filter((sp) => sp.life > 0);

          // --- RENDER ---
          ctx.save();
          applyJuiceShake(ctx, juiceRef.current, W, H);

          const bg = ctx.createRadialGradient(TARGET_X, TARGET_Y, 20, TARGET_X, TARGET_Y, 420);
          bg.addColorStop(0, isBoss ? '#29120A' : '#0D2E20');
          bg.addColorStop(1, '#04120C');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, W, H);
          drawChillAtmosphere(ctx, juiceRef.current, W, H);

          // Stage banner
          ctx.fillStyle = isBoss ? '#FDE68A' : 'rgba(255,255,255,0.85)';
          ctx.font = '800 14px sans-serif';
          ctx.textAlign = 'center';
          const bossLabel = isVi
            ? `BOSS · ${BOSS_NAMES_VI[(Math.floor(st / 3) - 1) % BOSS_NAMES_VI.length]}`
            : `BOSS · ${BOSS_NAMES_EN[(Math.floor(st / 3) - 1) % BOSS_NAMES_EN.length]}`;
          ctx.fillText(isBoss ? bossLabel : `${isVi ? 'MÀN' : 'STAGE'} ${st}`, W / 2, 34);

          if (phaseRef.current !== 'shattering') {
            const ty = TARGET_Y - wheelPulseRef.current;

            // Embedded knives rotating with barrel
            for (const localAng of embeddedRef.current) {
              const worldAng = localAng + wheelAngleRef.current;
              const kx = TARGET_X + Math.cos(worldAng) * (TARGET_R + 24);
              const ky = ty + Math.sin(worldAng) * (TARGET_R + 24);
              drawKnifeSprite(ctx, kx, ky, worldAng - Math.PI / 2);
            }

            // Orbiting golden coffee cherries
            for (const ch of cherriesRef.current) {
              if (ch.sliced) continue;
              const worldAng = ch.angle + wheelAngleRef.current;
              const cx = TARGET_X + Math.cos(worldAng) * (TARGET_R + 12);
              const cy = ty + Math.sin(worldAng) * (TARGET_R + 12);
              ctx.save();
              ctx.fillStyle = '#EF4444';
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(cx, cy, 10, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#FEF9C3';
              ctx.beginPath();
              ctx.arc(cx - 3, cy - 3, 2.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            // Oak Coffee Roaster Barrel Wheel
            ctx.save();
            ctx.translate(TARGET_X, ty);
            ctx.rotate(wheelAngleRef.current);

            const wood = ctx.createRadialGradient(0, 0, 8, 0, 0, TARGET_R);
            if (isBoss) {
              wood.addColorStop(0, '#F59E0B');
              wood.addColorStop(0.55, '#92400E');
              wood.addColorStop(1, '#451A03');
            } else {
              wood.addColorStop(0, '#D9A76A');
              wood.addColorStop(0.65, '#8B5A2B');
              wood.addColorStop(1, '#4E2C12');
            }
            ctx.fillStyle = wood;
            ctx.beginPath();
            ctx.arc(0, 0, TARGET_R, 0, Math.PI * 2);
            ctx.fill();

            // Wood grain rings
            ctx.strokeStyle = 'rgba(255,255,255,0.14)';
            ctx.lineWidth = 2;
            [26, 46, 62].forEach((rr) => {
              ctx.beginPath();
              ctx.arc(0, 0, rr, 0, Math.PI * 2);
              ctx.stroke();
            });

            // Brass barrel hoop & forged rivets
            ctx.strokeStyle = isBoss ? '#FEF08A' : '#C6A667';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(0, 0, TARGET_R - 2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#FEF9C3';
            for (let rv = 0; rv < 8; rv++) {
              const ra = (Math.PI * 2 * rv) / 8;
              ctx.beginPath();
              ctx.arc(Math.cos(ra) * (TARGET_R - 2), Math.sin(ra) * (TARGET_R - 2), 2.1, 0, Math.PI * 2);
              ctx.fill();
            }

            // Center ROAR medallion
            ctx.fillStyle = '#071E14';
            ctx.beginPath();
            ctx.arc(0, 0, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#C6A667';
            ctx.font = '900 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('ROAR', 0, 1);

            ctx.restore();
          }

          // Active flying / ricocheting knife or ready knife at bottom
          if (flyingRef.current) {
            if (flyingRef.current.ricochet) {
              const r = flyingRef.current.ricochet;
              drawKnifeSprite(ctx, r.x, r.y, r.rot);
            } else {
              drawKnifeSprite(ctx, TARGET_X, flyingRef.current.y, 0);
            }
          } else if (phaseRef.current === 'playing' && knivesLeftRef.current > 0) {
            drawKnifeSprite(ctx, TARGET_X, KNIFE_START_Y, 0);
          }

          // Remaining knife silhouettes on left rail
          for (let i = 0; i < knivesTotal; i++) {
            const used = i >= knivesLeftRef.current;
            ctx.fillStyle = used ? 'rgba(255,255,255,0.14)' : '#FDE68A';
            ctx.beginPath();
            ctx.roundRect(20, H - 46 - i * 16, 18, 6, 3);
            ctx.fill();
          }

          // Splinters
          for (const sp of splintersRef.current) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, sp.life);
            ctx.translate(sp.x, sp.y);
            ctx.rotate(sp.rot);
            ctx.fillStyle = sp.color;
            ctx.fillRect(-sp.w / 2, -sp.h / 2, sp.w, sp.h);
            ctx.restore();
          }

          drawJuiceOverlay(ctx, juiceRef.current, W, H);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isVi, knivesTotal, minScoreToWin, setupStage, spawnSplinters]);

  const handleClaim = async (useExtra: boolean) => {
    if (claiming) return;
    if (!isSignedIn) {
      if (rewards.length > 0) {
        onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
        setClaimed(true);
      } else {
        onRequireLogin();
      }
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, scoreRef.current);
      if (res?.won) setClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const canWin = score >= minScoreToWin;

  return (
    <div className="relative rounded-2xl bg-[#071E14] text-white border border-[#C6A667]/30 overflow-hidden shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#05160E] border-b border-white/10">
        <div className="flex items-center gap-4 text-xs sm:text-sm font-mono tabular-nums">
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Màn' : 'Stage'}</span>
            <span className="font-bold">{stage}</span>
          </div>
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Điểm' : 'Score'}</span>
            <span className="font-bold text-[#FEF08A]">{score}</span>
          </div>
          <div>
            <span className="text-white/50 mr-1.5">{isVi ? 'Dao còn' : 'Left'}</span>
            <span className="font-bold text-amber-300">{knivesLeft}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLofiOn(gameSound.toggleLofi())}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              lofiOn
                ? 'bg-[#C6A667]/25 text-[#FEF08A] border border-[#C6A667]/50'
                : 'bg-white/10 hover:bg-white/15 text-white/75'
            }`}
            aria-label="Toggle Chill Lo-Fi"
          >
            <Music className="w-3.5 h-3.5" />
            <span>Chill</span>
          </button>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/80"
            aria-label="Toggle sound"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setupStage(1, true)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/80"
            aria-label="Restart"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="relative flex justify-center bg-[#04120C] p-2 sm:p-3">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={() => throwKnife()}
          className="w-full max-w-[440px] aspect-[440/540] rounded-xl border border-[#C6A667]/25 cursor-pointer touch-none select-none"
        />

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#092318] border border-[#C6A667]/40 p-5 text-center shadow-2xl">
              <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#C6A667]/20 text-[#FDE68A] flex items-center justify-center">
                {stage >= 3 ? <Trophy className="w-6 h-6" /> : <Target className="w-6 h-6" />}
              </div>
              <h3 className="text-xl font-bold text-white">
                {isVi ? `Dừng ở Màn ${stage}!` : `Stopped at Stage ${stage}!`}
              </h3>
              <p className="mt-1 text-sm text-white/75 font-mono tabular-nums">
                {isVi ? 'Điểm:' : 'Score:'} <span className="text-[#FEF08A] font-bold">{score}</span> ·{' '}
                {isVi ? `Kỷ lục: ${bestScore}` : `Best: ${bestScore}`}
              </p>
              <p className="mt-0.5 text-xs text-white/55">
                {isVi ? `Mốc nhận quà thật: ${minScoreToWin} điểm` : `Reward goal: ${minScoreToWin} pts`}
              </p>

              <div className="mt-4 flex flex-col gap-2">
                {canWin && !claimed && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(remainingFreeToday <= 0)}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Gift className="w-4 h-4" />
                    {claiming
                      ? isVi
                        ? 'Đang nhận quà...'
                        : 'Claiming...'
                      : !isSignedIn
                      ? isVi
                        ? 'Nhận Quà Dùng Thử'
                        : 'Claim Demo Prize'
                      : remainingFreeToday > 0
                      ? isVi
                        ? 'Nhận Quà Thật ROAR'
                        : 'Claim Real Gift'
                      : isVi
                      ? `Đổi ${extraCost}đ Nhận Quà (${userPoints}đ)`
                      : `Use ${extraCost} pts to Claim`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setupStage(1, true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d4b679] text-[#071E14] font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  {isVi ? 'Phóng Lại Ngay' : 'Throw Again'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-3 bg-[#05160E] border-t border-white/10 text-xs text-white/70 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5 text-amber-400" />
          {isVi
            ? 'Chạm hoặc Space để phóng dao · Chém Trái Cà Phê Đỏ +30đ · Gặp BOSS mỗi 3 màn!'
            : 'Tap or Space to throw · Slice Red Cherries +30 pts · Boss Barrel every 3 stages!'}
        </span>
      </div>
    </div>
  );
};
