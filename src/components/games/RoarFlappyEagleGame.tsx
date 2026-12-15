import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Gift,
  Music,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';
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

interface RoarFlappyEagleGameProps {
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
const H = 520;
const GROUND_H = 56;
const EAGLE_X = 112;
const EAGLE_R = 16;
const GRAVITY = 0.42;
const FLAP_VY = -7.6;

interface Pillar {
  x: number;
  baseGapY: number;
  gapY: number;
  gapH: number;
  w: number;
  passed: boolean;
  smashed?: boolean;
  oscAmp: number;
  oscSpeed: number;
  oscPhase: number;
}

interface FlappyStageSpec {
  stage: number;
  targetGates: number;
  baseSpeed: number;
  gapH: number;
  pillarSpacing: number;
  movingGates: boolean;
  oscAmp: number;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  noteVi: string;
  noteEn: string;
}

const SKY_BIOMES = [
  { top: '#041811', mid: '#0B3323', bot: '#1A4B33' },
  { top: '#0C2438', mid: '#14445B', bot: '#2A6A6E' },
  { top: '#27121E', mid: '#56212C', bot: '#9A4326' },
  { top: '#11112E', mid: '#231D54', bot: '#3E2E7A' },
  { top: '#1A0B1E', mid: '#3A1137', bot: '#73213D' },
];

function getFlappyStageSpec(stage: number): FlappyStageSpec {
  const s = Math.max(1, stage);
  const biome = SKY_BIOMES[(s - 1) % SKY_BIOMES.length];
  const movingGates = s >= 3;
  return {
    stage: s,
    targetGates: 6 + (s - 1) * 2,
    baseSpeed: Math.min(5.2, 2.55 + (s - 1) * 0.24),
    gapH: Math.max(102, 152 - (s - 1) * 5.5),
    pillarSpacing: Math.max(158, 206 - (s - 1) * 5),
    movingGates,
    oscAmp: movingGates ? Math.min(48, 16 + (s - 2) * 5) : 0,
    skyTop: biome.top,
    skyMid: biome.mid,
    skyBot: biome.bot,
    noteVi: movingGates
      ? `Cột di chuyển · Khe ${Math.round(Math.max(102, 152 - (s - 1) * 5.5))}px`
      : `Tốc độ ${(2.55 + (s - 1) * 0.24).toFixed(1)}x`,
    noteEn: movingGates
      ? `Moving gates · ${Math.round(Math.max(102, 152 - (s - 1) * 5.5))}px gap`
      : `Speed ${(2.55 + (s - 1) * 0.24).toFixed(1)}x`,
  };
}

interface CherryCoin {
  x: number;
  y: number;
  taken: boolean;
  bob: number;
}

interface FeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
}

export const RoarFlappyEagleGame: React.FC<RoarFlappyEagleGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 200;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const eagleYRef = useRef<number>(H * 0.42);
  const eagleVyRef = useRef<number>(0);
  const wingPhaseRef = useRef<number>(0);
  const pillarsRef = useRef<Pillar[]>([]);
  const cherriesRef = useRef<CherryCoin[]>([]);
  const particlesRef = useRef<FeatherParticle[]>([]);
  const scrollXRef = useRef<number>(0);
  const juiceRef = useRef(createJuiceState(W, H, 22));
  const [lofiOn, setLofiOn] = useState<boolean>(gameSound.lofiActive);
  const shieldRef = useRef<boolean>(false);
  const cherryStreakRef = useRef<number>(0);
  const gatesPassedRef = useRef<number>(0);

  const initStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState<number>(initStage);
  const [maxStage, setMaxStage] = useState<number>(Math.max(initStage, Number(savedProgress?.max_level || 1)));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const [score, setScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [gatesPassed, setGatesPassed] = useState<number>(0);
  const [hasShield, setHasShield] = useState<boolean>(false);
  const [cherryCharge, setCherryCharge] = useState<number>(0);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [claimed, setClaimed] = useState<boolean>(false);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const stageRef = useRef<number>(initStage);
  const phaseRef = useRef<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const scoreRef = useRef<number>(0);
  const soundRef = useRef<boolean>(true);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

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
      stateJson: { bestScore: resolvedBest, stage, maxStage: resolvedMax },
    });
  }, [bestScore, score, stage, maxStage]);

  const startStage = useCallback((targetStage: number, keepScore = false) => {
    const s = Math.max(1, targetStage);
    stageRef.current = s;
    setStage(s);
    eagleYRef.current = H * 0.42;
    eagleVyRef.current = 0;
    pillarsRef.current = [];
    cherriesRef.current = [];
    particlesRef.current = [];
    if (!keepScore) {
      shieldRef.current = false;
      cherryStreakRef.current = 0;
      scoreRef.current = 0;
      setScore(0);
      setHasShield(false);
      setCherryCharge(0);
      setClaimed(false);
    }
    gatesPassedRef.current = 0;
    setGatesPassed(0);
    setShowFireworks(false);
    phaseRef.current = 'ready';
    setPhase('ready');
  }, []);

  const resetGame = useCallback(() => {
    startStage(stageRef.current, false);
  }, [startStage]);

  const spawnFeathers = useCallback((x: number, y: number, color: string, count = 8) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 3.8;
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * spd - 1.2,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3.5,
        color,
        life: 1,
      });
    }
  }, []);

  const flap = useCallback(() => {
    if (phaseRef.current === 'gameover' || phaseRef.current === 'stageclear') return;
    if (phaseRef.current === 'ready') {
      phaseRef.current = 'playing';
      setPhase('playing');
    }
    eagleVyRef.current = FLAP_VY;
    wingPhaseRef.current = 1;
    spawnFeathers(EAGLE_X - 10, eagleYRef.current + 4, '#FDE68A', 4);
    if (soundRef.current) gameSound.eagleFlap();
  }, [spawnFeathers]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (phaseRef.current === 'stageclear') {
          startStage(stageRef.current + 1, true);
        } else if (phaseRef.current === 'gameover') {
          resetGame();
        } else {
          flap();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flap, resetGame, startStage]);

  useEffect(() => {
    let rafId = 0;
    let tickNum = 0;

    const loop = () => {
      tickNum += 1;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const spec = getFlappyStageSpec(stageRef.current);
          const speed = Math.min(5.8, spec.baseSpeed + gatesPassedRef.current * 0.045);

          if (phaseRef.current === 'ready') {
            scrollXRef.current += 1.4;
            eagleYRef.current = H * 0.42 + Math.sin(tickNum * 0.07) * 9;
          } else if (phaseRef.current === 'playing') {
            scrollXRef.current += speed;
            eagleVyRef.current = Math.min(9.5, eagleVyRef.current + GRAVITY);
            eagleYRef.current += eagleVyRef.current;

            // Spawn pillars scaled by stage difficulty
            const lastPillar = pillarsRef.current[pillarsRef.current.length - 1];
            if (!lastPillar || lastPillar.x < W - spec.pillarSpacing) {
              const gapH = Math.max(96, spec.gapH - gatesPassedRef.current * 0.8);
              const padOsc = spec.oscAmp;
              const minCenter = 86 + gapH / 2 + padOsc;
              const maxCenter = Math.max(minCenter + 12, H - GROUND_H - 68 - gapH / 2 - padOsc);
              const gapY = minCenter + Math.random() * (maxCenter - minCenter);
              const shouldMove = spec.movingGates && (stageRef.current >= 5 || Math.random() < 0.65);
              pillarsRef.current.push({
                x: W + 44,
                baseGapY: gapY,
                gapY,
                gapH,
                w: 58,
                passed: false,
                oscAmp: shouldMove ? spec.oscAmp : 0,
                oscSpeed: 0.025 + Math.min(0.035, stageRef.current * 0.004),
                oscPhase: Math.random() * Math.PI * 2,
              });
              // Place a golden Robusta cherry coin in 72% of gaps
              if (Math.random() < 0.72) {
                cherriesRef.current.push({
                  x: W + 44 + 29,
                  y: gapY + (Math.random() - 0.5) * (gapH * 0.44),
                  taken: false,
                  bob: Math.random() * Math.PI * 2,
                });
              }
            }

            // Update pillars & check collision
            for (const p of pillarsRef.current) {
              p.x -= speed;
              if (p.oscAmp > 0) {
                p.oscPhase += p.oscSpeed;
                p.gapY = p.baseGapY + Math.sin(p.oscPhase) * p.oscAmp;
              }
              if (!p.passed && p.x + p.w < EAGLE_X) {
                p.passed = true;
                gatesPassedRef.current += 1;
                setGatesPassed(gatesPassedRef.current);
                scoreRef.current += 20 + stageRef.current * 4;
                setScore(scoreRef.current);
                setBestScore((b) => Math.max(b, scoreRef.current));
                if (soundRef.current) gameSound.eagleScore();

                // Check stage completion!
                if (gatesPassedRef.current >= spec.targetGates) {
                  const stageBonus = stageRef.current * 60;
                  scoreRef.current += stageBonus;
                  setScore(scoreRef.current);
                  setBestScore((b) => Math.max(b, scoreRef.current));
                  setMaxStage((m) => Math.max(m, stageRef.current + 1));
                  phaseRef.current = 'stageclear';
                  setPhase('stageclear');
                  setShowFireworks(true);
                  if (soundRef.current) gameSound.victoryFanfare();
                  break;
                }

                if (gatesPassedRef.current % 4 === 0) {
                  const tier = Math.min(5, Math.floor(gatesPassedRef.current / 4));
                  const pr = getPraiseByTier(tier, isVi);
                  triggerLightning(juiceRef.current, EAGLE_X + 40, 12, EAGLE_X + 10, eagleYRef.current, '#FEF08A', true);
                  triggerPraise(
                    juiceRef.current,
                    pr.text,
                    W / 2,
                    148,
                    pr.tone,
                    `${gatesPassedRef.current}/${spec.targetGates} ${isVi ? 'CỔNG!' : 'GATES!'}`
                  );
                  if (soundRef.current) {
                    gameSound.praiseChime(tier);
                    gameSound.lightningStrike();
                  }
                }
                if (scoreRef.current >= minScoreToWin && scoreRef.current - 24 < minScoreToWin) {
                  setShowFireworks(true);
                  window.setTimeout(() => setShowFireworks(false), 2600);
                }
              }

              if (!p.smashed) {
                const hitX = EAGLE_X + EAGLE_R - 4 > p.x && EAGLE_X - EAGLE_R + 4 < p.x + p.w;
                const topLimit = p.gapY - p.gapH / 2;
                const botLimit = p.gapY + p.gapH / 2;
                if (hitX && (eagleYRef.current - EAGLE_R + 4 < topLimit || eagleYRef.current + EAGLE_R - 4 > botLimit)) {
                  if (shieldRef.current) {
                    // Shield smashes through pillar with MEGA explosion + lightning!
                    shieldRef.current = false;
                    setHasShield(false);
                    p.smashed = true;
                    triggerBombExplosion(juiceRef.current, p.x + p.w / 2, eagleYRef.current, 'mega', '#FACC15');
                    triggerLightning(juiceRef.current, p.x + p.w / 2, 10, p.x + p.w / 2, H - GROUND_H, '#FEF08A', true);
                    triggerPraise(
                      juiceRef.current,
                      isVi ? 'PHÁ CỘT ĐỈNH CAO!' : 'PILLAR SMASH!!',
                      W / 2,
                      eagleYRef.current - 24,
                      'fire'
                    );
                    spawnFeathers(EAGLE_X + 12, eagleYRef.current, '#FACC15', 22);
                    if (soundRef.current) {
                      gameSound.megaBombBlast();
                      gameSound.lightningStrike();
                    }
                  } else {
                    phaseRef.current = 'gameover';
                    setPhase('gameover');
                    triggerBombExplosion(juiceRef.current, EAGLE_X, eagleYRef.current, 'medium', '#F87171');
                    spawnFeathers(EAGLE_X, eagleYRef.current, '#F87171', 18);
                    if (soundRef.current) gameSound.gameOver();
                  }
                }
              }
            }
            pillarsRef.current = pillarsRef.current.filter((p) => p.x + p.w > -40);

            // Cherries
            for (const c of cherriesRef.current) {
              c.x -= speed;
              c.bob += 0.09;
              if (!c.taken && Math.hypot(c.x - EAGLE_X, c.y + Math.sin(c.bob) * 5 - eagleYRef.current) < EAGLE_R + 14) {
                c.taken = true;
                scoreRef.current += 25;
                setScore(scoreRef.current);
                setBestScore((b) => Math.max(b, scoreRef.current));
                spawnFeathers(c.x, c.y, '#FEF08A', 12);
                if (soundRef.current) gameSound.catchGolden();
                if (!shieldRef.current) {
                  cherryStreakRef.current += 1;
                  if (cherryStreakRef.current >= 4) {
                    cherryStreakRef.current = 0;
                    shieldRef.current = true;
                    setHasShield(true);
                    triggerLightning(juiceRef.current, EAGLE_X, 16, EAGLE_X, eagleYRef.current, '#FEF08A', true);
                    triggerPraise(
                      juiceRef.current,
                      isVi ? 'BẬT KHIÊN SẤM SÉT!' : 'LIGHTNING SHIELD ON!',
                      W / 2,
                      Math.max(115, eagleYRef.current - 30),
                      'lightning'
                    );
                    if (soundRef.current) {
                      gameSound.blockBombReady();
                      gameSound.lightningStrike();
                    }
                  }
                  setCherryCharge(cherryStreakRef.current);
                }
              }
            }
            cherriesRef.current = cherriesRef.current.filter((c) => !c.taken && c.x > -30);

            // Ground / ceiling bounds
            if (eagleYRef.current + EAGLE_R >= H - GROUND_H) {
              eagleYRef.current = H - GROUND_H - EAGLE_R;
              phaseRef.current = 'gameover';
              setPhase('gameover');
              triggerBombExplosion(juiceRef.current, EAGLE_X, eagleYRef.current, 'medium', '#F87171');
              if (soundRef.current) gameSound.gameOver();
            } else if (eagleYRef.current < EAGLE_R) {
              eagleYRef.current = EAGLE_R;
              eagleVyRef.current = 0;
            }
          }

          // Particles
          for (const pt of particlesRef.current) {
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.vy += 0.12;
            pt.life -= 0.032;
          }
          particlesRef.current = particlesRef.current.filter((pt) => pt.life > 0);
          if (wingPhaseRef.current > 0) wingPhaseRef.current = Math.max(0, wingPhaseRef.current - 0.08);
          stepJuice(juiceRef.current, W, H);

          // --- RENDER ---
          ctx.save();
          applyJuiceShake(ctx, juiceRef.current, W, H);

          // Stage-themed highland sky biome
          const sky = ctx.createLinearGradient(0, 0, 0, H - GROUND_H);
          sky.addColorStop(0, spec.skyTop);
          sky.addColorStop(0.55, spec.skyMid);
          sky.addColorStop(1, spec.skyBot);
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, W, H);
          drawChillAtmosphere(ctx, juiceRef.current, W, H);

          // Soft drifting chill highland clouds
          ctx.fillStyle = 'rgba(255, 250, 235, 0.06)';
          for (let ci = 0; ci < 4; ci++) {
            const cx = ((ci * 145 - scrollXRef.current * 0.14) % (W + 140) + (W + 140)) % (W + 140) - 70;
            const cy = 62 + (ci % 3) * 44;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 48, 15, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + 22, cy - 6, 30, 12, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Glowing golden sun behind highland peaks
          const sunGrad = ctx.createRadialGradient(W * 0.72, 125, 8, W * 0.72, 125, 84);
          sunGrad.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
          sunGrad.addColorStop(0.45, 'rgba(198, 166, 103, 0.25)');
          sunGrad.addColorStop(1, 'rgba(198, 166, 103, 0)');
          ctx.fillStyle = sunGrad;
          ctx.beginPath();
          ctx.arc(W * 0.72, 125, 84, 0, Math.PI * 2);
          ctx.fill();

          // Parallax mountain ridges
          const drawRidge = (offsetSpeed: number, baseH: number, amp: number, color: string) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(0, H - GROUND_H);
            for (let x = 0; x <= W + 20; x += 20) {
              const wx = x + scrollXRef.current * offsetSpeed;
              const y = baseH - Math.sin(wx * 0.008) * amp - Math.cos(wx * 0.019) * (amp * 0.45);
              ctx.lineTo(x, y);
            }
            ctx.lineTo(W, H - GROUND_H);
            ctx.closePath();
            ctx.fill();
          };
          drawRidge(0.18, H - GROUND_H - 96, 36, 'rgba(6, 32, 22, 0.75)');
          drawRidge(0.42, H - GROUND_H - 48, 22, 'rgba(4, 22, 15, 0.92)');

          // Copper-Phin Pillars
          for (const p of pillarsRef.current) {
            if (p.smashed) continue;
            const topH = Math.max(0, p.gapY - p.gapH / 2);
            const botY = p.gapY + p.gapH / 2;
            const botH = Math.max(0, H - GROUND_H - botY);

            const drawColumn = (y: number, h: number, capAtBottom: boolean) => {
              const g = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
              g.addColorStop(0, '#5C4319');
              g.addColorStop(0.35, '#D8BA7A');
              g.addColorStop(0.75, '#9A7837');
              g.addColorStop(1, '#4A3411');
              ctx.fillStyle = g;
              ctx.fillRect(p.x + 4, y, p.w - 8, h);
              // Decorative copper phin cap
              const capY = capAtBottom ? y + h - 22 : y;
              ctx.fillStyle = '#E8CC8C';
              ctx.beginPath();
              ctx.roundRect(p.x, capY, p.w, 22, 4);
              ctx.fill();
              ctx.strokeStyle = '#4A3411';
              ctx.lineWidth = 2;
              ctx.stroke();
            };

            drawColumn(0, topH, true);
            drawColumn(botY, botH, false);
          }

          // Golden Cherries
          for (const c of cherriesRef.current) {
            const cy = c.y + Math.sin(c.bob) * 5;
            ctx.save();
            ctx.shadowColor = '#FACC15';
            ctx.shadowBlur = 12;
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.arc(c.x, cy, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FEF9C3';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#071E14';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('★', c.x, cy + 0.5);
            ctx.restore();
          }

          // Ground strip
          ctx.fillStyle = '#092418';
          ctx.fillRect(0, H - GROUND_H, W, GROUND_H);
          ctx.fillStyle = '#C6A667';
          ctx.fillRect(0, H - GROUND_H, W, 4);
          // Moving ground chevron notches
          ctx.fillStyle = 'rgba(198,166,103,0.22)';
          const notchOffset = -(scrollXRef.current % 36);
          for (let gx = notchOffset; gx < W + 36; gx += 36) {
            ctx.fillRect(gx, H - GROUND_H + 14, 18, 5);
          }

          // ROAR Highland Eagle Sprite
          ctx.save();
          ctx.translate(EAGLE_X, eagleYRef.current);
          const pitch = Math.max(-0.48, Math.min(0.85, eagleVyRef.current * 0.08));
          ctx.rotate(pitch);

          // Fever shield aura
          if (shieldRef.current) {
            ctx.strokeStyle = '#FEF08A';
            ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, EAGLE_R + 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Tail feathers
          ctx.fillStyle = '#78350F';
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.lineTo(-26, -7);
          ctx.lineTo(-22, 6);
          ctx.closePath();
          ctx.fill();

          // Body
          ctx.fillStyle = '#92400E';
          ctx.beginPath();
          ctx.ellipse(0, 1, 18, 13, 0, 0, Math.PI * 2);
          ctx.fill();

          // Flapping golden wing
          const wingY = wingPhaseRef.current > 0.3 ? -14 : 4;
          ctx.fillStyle = '#C6A667';
          ctx.beginPath();
          ctx.moveTo(-6, -2);
          ctx.quadraticCurveTo(-4, wingY - 8, 8, wingY);
          ctx.lineTo(4, 4);
          ctx.closePath();
          ctx.fill();

          // White eagle head
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(11, -5, 9, 0, Math.PI * 2);
          ctx.fill();

          // Hooked golden beak
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.moveTo(18, -7);
          ctx.lineTo(27, -3);
          ctx.lineTo(18, 0);
          ctx.closePath();
          ctx.fill();

          // Sharp eye
          ctx.fillStyle = '#071E14';
          ctx.beginPath();
          ctx.arc(13, -6, 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.restore();

          // Particles
          for (const pt of particlesRef.current) {
            ctx.save();
            ctx.globalAlpha = Math.max(0, pt.life);
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Live floating big score
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.font = '800 32px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(String(scoreRef.current), W / 2, 48);

          if (phaseRef.current === 'ready') {
            ctx.fillStyle = 'rgba(254, 240, 138, 0.95)';
            ctx.font = 'bold 15px sans-serif';
            ctx.fillText(
              isVi ? 'CHẠM MÀN HÌNH HOẶC PHÍM SPACE ĐỂ BAY' : 'TAP OR PRESS SPACE TO SOAR',
              W / 2,
              H * 0.68
            );
          }

          drawJuiceOverlay(ctx, juiceRef.current, W, H);
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [isVi, minScoreToWin, spawnFeathers]);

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
  const medalLabel =
    score >= 450
      ? isVi
        ? 'Huy chương Reserve'
        : 'Reserve Medal'
      : score >= 250
      ? isVi
        ? 'Huy chương Vàng'
        : 'Gold Medal'
      : score >= 120
      ? isVi
        ? 'Huy chương Bạc'
        : 'Silver Medal'
      : isVi
      ? 'Huy chương Đồng'
      : 'Bronze Medal';

  return (
    <div className="relative rounded-2xl bg-[#071E14] text-white border border-[#C6A667]/30 overflow-hidden shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#05160E] border-b border-white/10">
        <div className="flex items-center gap-4 text-xs sm:text-sm font-mono tabular-nums">
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Cổng' : 'Gates'}</span>
            <span className="font-bold">{gatesPassed}</span>
          </div>
          <div>
            <span className="text-[#C6A667]/80 mr-1.5">{isVi ? 'Điểm' : 'Score'}</span>
            <span className="font-bold text-[#FEF08A]">{score}</span>
          </div>
          <div>
            <span className="text-white/50 mr-1.5">{isVi ? 'Kỷ lục' : 'Best'}</span>
            <span className="font-semibold">{bestScore}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono text-amber-300">
            <Shield className={`w-3.5 h-3.5 ${hasShield ? 'text-yellow-300 fill-yellow-300/30' : 'text-white/40'}`} />
            <span>{hasShield ? (isVi ? 'Khiên Sẵn' : 'Shield ON') : `${cherryCharge}/4`}</span>
          </div>
          <button
            type="button"
            onClick={() => setLofiOn(gameSound.toggleLofi())}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              lofiOn ? 'bg-[#C6A667] text-[#071E14]' : 'bg-white/10 hover:bg-white/15 text-white/80'
            }`}
            aria-label="Toggle Chill Lo-Fi"
          >
            <Music className="w-3.5 h-3.5" />
            Chill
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
            onClick={resetGame}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-white/80"
            aria-label="Restart"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-3 pt-3 bg-[#04140D]">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={gatesPassed}
          progressTarget={getFlappyStageSpec(stage).targetGates}
          unitLabel={isVi ? 'cổng' : 'gates'}
          challengeNote={isVi ? getFlappyStageSpec(stage).noteVi : getFlappyStageSpec(stage).noteEn}
          isVi={isVi}
          disabledSwitch={phase === 'playing'}
          onSelectStage={(nextS) => startStage(nextS, false)}
        />
      </div>

      <div className="relative flex justify-center bg-[#04140D] px-2 pb-3 sm:px-3">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={() => flap()}
          className="w-full max-w-[440px] aspect-[440/520] rounded-xl border border-[#C6A667]/25 cursor-pointer touch-none select-none"
        />

        {phase === 'stageclear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={hasShield ? 3 : 2}
            bonusText={`+${stage * 60} pts`}
            nextPreview={
              isVi
                ? getFlappyStageSpec(stage + 1).noteVi
                : getFlappyStageSpec(stage + 1).noteEn
            }
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, true)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl bg-[#092318] border border-[#C6A667]/40 p-5 text-center shadow-2xl">
              <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#C6A667]/20 text-[#FDE68A] flex items-center justify-center">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white">{medalLabel}</h3>
              <p className="mt-1 text-sm text-white/75 font-mono tabular-nums">
                {isVi ? 'Điểm:' : 'Score:'} <span className="text-[#FEF08A] font-bold">{score}</span> ·{' '}
                {isVi ? `Cổng vượt: ${gatesPassed}` : `Gates: ${gatesPassed}`}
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
                  onClick={resetGame}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d4b679] text-[#071E14] font-bold text-sm"
                >
                  {isVi ? 'Bay Lại Ngay' : 'Fly Again'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="px-4 py-3 bg-[#05160E] border-t border-white/10 text-xs text-white/70 flex flex-wrap items-center justify-between gap-2">
        <span>
          {isVi
            ? 'Ăn 4 Hạt Vàng để bật Khiên Phá Cột · Mỗi cổng +20đ, Hạt Vàng +25đ'
            : 'Collect 4 Golden Cherries for a Pillar-Smash Shield · +20/gate, +25/cherry'}
        </span>
      </div>
    </div>
  );
};
