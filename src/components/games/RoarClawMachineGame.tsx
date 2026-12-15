import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Gift,
  Hand,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface RoarClawMachineGameProps {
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

interface PrizeCapsule {
  id: number;
  nameVi: string;
  nameEn: string;
  emoji: string;
  points: number;
  topColor: string;
  botColor: string;
  ring: string;
  weight: number; // higher = heavier / harder to hold off-center
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  radius: number;
  caught: boolean;
  inChute: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const W = 480;
const H = 430;
const RAIL_Y = 58;
const FLOOR_Y = 382;
const CHUTE_RIGHT = 114;
const CHUTE_WALL_TOP = 266;
const CHUTE_CENTER_X = 60;
const TOKENS_PER_ROUND = 5;

const PRIZE_TEMPLATES = [
  { nameVi: 'Báo Đen Reserve', nameEn: 'Black Panther', emoji: '🐆', points: 220, topColor: '#18181B', botColor: '#C6A667', ring: '#FEF08A', weight: 1.15 },
  { nameVi: 'Hộp Quà Reserve', nameEn: 'Reserve Gift Box', emoji: '🎁', points: 250, topColor: '#065F46', botColor: '#D97706', ring: '#FDE68A', weight: 1.2 },
  { nameVi: 'Đại Bàng Gold', nameEn: 'Golden Eagle', emoji: '🦅', points: 150, topColor: '#1D4ED8', botColor: '#F59E0B', ring: '#BFDBFE', weight: 1.0 },
  { nameVi: 'Hổ Robusta Đậm', nameEn: 'Bold Tiger', emoji: '🐯', points: 130, topColor: '#C2410C', botColor: '#FDE68A', ring: '#FED7AA', weight: 1.0 },
  { nameVi: 'Sư Tử Phin Việt', nameEn: 'Heritage Lion', emoji: '🦁', points: 130, topColor: '#B45309', botColor: '#FEF3C7', ring: '#FDE68A', weight: 1.0 },
  { nameVi: 'Cú Đêm Arabica', nameEn: 'Arabica Owl', emoji: '🦉', points: 120, topColor: '#5B21B6', botColor: '#E9D5FF', ring: '#DDD6FE', weight: 0.9 },
  { nameVi: 'Cáo Espresso', nameEn: 'Espresso Fox', emoji: '🦊', points: 110, topColor: '#EA580C', botColor: '#FFF7ED', ring: '#FDBA74', weight: 0.9 },
  { nameVi: 'Sói Cao Nguyên', nameEn: 'Highland Wolf', emoji: '🐺', points: 110, topColor: '#334155', botColor: '#E2E8F0', ring: '#CBD5E1', weight: 0.9 },
  { nameVi: 'Hạt Culi Vàng', nameEn: 'Golden Culi Bean', emoji: '☕', points: 160, topColor: '#78350F', botColor: '#F59E0B', ring: '#FEF08A', weight: 0.95 },
];

interface ClawStageSpec {
  stage: number;
  targetScore: number;
  tokens: number;
  weightMult: number;
  swingMult: number;
  driftSpeed: number;
  noteVi: string;
  noteEn: string;
}

function getClawStageSpec(stage: number): ClawStageSpec {
  const s = Math.max(1, stage);
  const tokens = Math.max(4, 6 - Math.floor((s - 1) / 3));
  const driftSpeed = s >= 2 ? Math.min(0.62, 0.18 + (s - 2) * 0.08) : 0;
  return {
    stage: s,
    targetScore: 200 + (s - 1) * 95,
    tokens,
    weightMult: 1 + Math.min(0.45, (s - 1) * 0.06),
    swingMult: 1 + Math.min(0.55, (s - 1) * 0.07),
    driftSpeed,
    noteVi: driftSpeed > 0 ? `${tokens} xu · Băng chuyền rung lắc` : `${tokens} xu · Bóng chuẩn`,
    noteEn: driftSpeed > 0 ? `${tokens} credits · Moving tray` : `${tokens} credits · Standard`,
  };
}

function createCapsulePile(stage = 1): PrizeCapsule[] {
  const spec = getClawStageSpec(stage);
  const shuffled = [...PRIZE_TEMPLATES].sort(() => Math.random() - 0.5);
  return shuffled.map((tpl, idx) => {
    const col = idx % 5;
    const row = Math.floor(idx / 5);
    const x = CHUTE_RIGHT + 42 + col * 66 + (row === 1 ? 26 : 0) + (Math.random() - 0.5) * 14;
    const y = FLOOR_Y - 26 - row * 48 - Math.random() * 20;
    return {
      id: idx + 1,
      ...tpl,
      weight: tpl.weight * spec.weightMult,
      points: Math.round(tpl.points * (1 + (stage - 1) * 0.1)),
      x: Math.max(CHUTE_RIGHT + 30, Math.min(W - 36, x)),
      y,
      vx: 0,
      vy: 0,
      angle: (Math.random() - 0.5) * 0.4,
      vAngle: 0,
      radius: 23.5,
      caught: false,
      inChute: false,
    };
  });
}

type ClawPhase = 'idle' | 'descending' | 'clamping' | 'ascending' | 'returning' | 'releasing';

export const RoarClawMachineGame: React.FC<RoarClawMachineGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 220;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const initStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState<number>(initStage);
  const [maxStage, setMaxStage] = useState<number>(Math.max(initStage, Number(savedProgress?.max_level || 1)));
  const [stageCleared, setStageCleared] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const capsulesRef = useRef<PrizeCapsule[]>(createCapsulePile(initStage));
  const sparksRef = useRef<Spark[]>([]);

  // Real physical gantry + pendulum claw state
  const trolleyXRef = useRef<number>(280);
  const trolleyVxRef = useRef<number>(0);
  const cableLenRef = useRef<number>(46);
  const swingAngleRef = useRef<number>(0);
  const swingVelRef = useRef<number>(0);
  const clawOpenRef = useRef<number>(1); // 1 open -> 0.12 tight clamp
  const phaseRef = useRef<ClawPhase>('idle');
  const moveDirRef = useRef<number>(0);
  const grabbedRef = useRef<{ capsule: PrizeCapsule; gripStrength: number; slipTimer: number } | null>(null);
  const timerRef = useRef<number>(0);
  const chuteFlapRef = useRef<number>(0);

  const initTokens = getClawStageSpec(initStage).tokens;
  const [joystickTilt, setJoystickTilt] = useState<number>(0);
  const [tokensLeft, setTokensLeft] = useState<number>(initTokens);
  const [score, setScore] = useState<number>(0);
  const [stageScore, setStageScore] = useState<number>(0);
  const [bestScore, setBestScore] = useState<number>(Number(savedProgress?.best_score || 0));
  const [caughtNames, setCaughtNames] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [roundDone, setRoundDone] = useState<boolean>(false);
  const [claimedRound, setClaimedRound] = useState<boolean>(false);
  const [claiming, setClaiming] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [showFireworks, setShowFireworks] = useState<boolean>(false);

  const stageRef = useRef(initStage);
  const tokensRef = useRef(initTokens);
  const scoreRef = useRef(0);
  const stageScoreRef = useRef(0);
  const soundRef = useRef(true);
  const isViRef = useRef(isVi);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    isViRef.current = isVi;
  }, [isVi]);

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
  }, [score, bestScore, stage, maxStage]);

  const setMoveDir = useCallback((dir: number) => {
    moveDirRef.current = dir;
    setJoystickTilt(dir);
  }, []);

  const triggerDrop = useCallback(() => {
    if (phaseRef.current !== 'idle' || tokensRef.current <= 0) return;
    tokensRef.current -= 1;
    setTokensLeft(tokensRef.current);
    phaseRef.current = 'descending';
    clawOpenRef.current = 1;
    grabbedRef.current = null;
    setMoveDir(0);
    setStatusMsg('');
    if (soundRef.current) gameSound.pinballLaunch();
  }, [setMoveDir]);

  const startStageRound = useCallback((targetStage: number, keepTotal = false) => {
    const s = Math.max(1, targetStage);
    const spec = getClawStageSpec(s);
    stageRef.current = s;
    setStage(s);
    capsulesRef.current = createCapsulePile(s);
    sparksRef.current = [];
    trolleyXRef.current = 280;
    trolleyVxRef.current = 0;
    cableLenRef.current = 46;
    swingAngleRef.current = 0;
    swingVelRef.current = 0;
    clawOpenRef.current = 1;
    phaseRef.current = 'idle';
    grabbedRef.current = null;
    tokensRef.current = spec.tokens;
    stageScoreRef.current = 0;
    setTokensLeft(spec.tokens);
    setStageScore(0);
    if (!keepTotal) {
      scoreRef.current = 0;
      setScore(0);
      setClaimedRound(false);
    }
    setCaughtNames([]);
    setStatusMsg('');
    setStageCleared(false);
    setRoundDone(false);
    setShowFireworks(false);
  }, []);

  const resetRound = useCallback(() => {
    startStageRound(stageRef.current, false);
  }, [startStageRound]);

  // Keyboard controls
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setMoveDir(-1);
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setMoveDir(1);
      if (e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        triggerDrop();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'a', 'A', 'd', 'D'].includes(e.key)) {
        setMoveDir(0);
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [triggerDrop, setMoveDir]);

  // 60fps Authentic UFO Catcher Physics & Cabinet Renderer
  useEffect(() => {
    let rafId = 0;
    let frameCount = 0;

    const scoreCapsuleWin = (c: PrizeCapsule) => {
      if (c.caught) return;
      c.caught = true;
      chuteFlapRef.current = 1;
      scoreRef.current += c.points;
      stageScoreRef.current += c.points;
      setScore(scoreRef.current);
      setStageScore(stageScoreRef.current);
      setBestScore((prev) => Math.max(prev, scoreRef.current));
      const label = isViRef.current ? c.nameVi : c.nameEn;
      setCaughtNames((prev) => [...prev, `${c.emoji} ${label} (+${c.points})`]);
      setStatusMsg(isViRef.current ? `Gắp trúng ${label} (+${c.points} điểm)!` : `Won ${label} (+${c.points} pts)!`);
      if (soundRef.current) gameSound.clawChuteDrop();
      const spec = getClawStageSpec(stageRef.current);
      if (stageScoreRef.current >= spec.targetScore) {
        setMaxStage((m) => Math.max(m, stageRef.current + 1));
        setStageCleared(true);
        setShowFireworks(true);
        if (soundRef.current) gameSound.victoryFanfare();
      }

      for (let i = 0; i < 20; i++) {
        sparksRef.current.push({
          x: CHUTE_CENTER_X,
          y: FLOOR_Y - 40,
          vx: (Math.random() - 0.5) * 6,
          vy: -Math.random() * 6 - 1.5,
          life: 1,
          color: i % 2 === 0 ? '#FDE68A' : '#34D399',
        });
      }
    };

    const frame = () => {
      frameCount += 1;
      const canvas = canvasRef.current;
      if (!canvas) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
        canvas.width = W * dpr;
        canvas.height = H * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      if (chuteFlapRef.current > 0) chuteFlapRef.current = Math.max(0, chuteFlapRef.current - 0.04);

      const prevTrolleyVx = trolleyVxRef.current;
      const phase = phaseRef.current;

      // 1. Gantry + Claw Phase Machine
      if (phase === 'idle') {
        const targetVx = moveDirRef.current * 3.8;
        trolleyVxRef.current += (targetVx - trolleyVxRef.current) * 0.25;
        trolleyXRef.current = Math.max(CHUTE_RIGHT + 24, Math.min(W - 42, trolleyXRef.current + trolleyVxRef.current));
        if (Math.abs(moveDirRef.current) > 0 && frameCount % 8 === 0 && soundRef.current) {
          gameSound.clawServoStep();
        }
      } else if (phase === 'descending') {
        trolleyVxRef.current *= 0.8;
        cableLenRef.current += 4.3;
        const headX = trolleyXRef.current + Math.sin(swingAngleRef.current) * cableLenRef.current;
        const headY = RAIL_Y + Math.cos(swingAngleRef.current) * cableLenRef.current;

        // Check contact with top of any capsule
        let hit: PrizeCapsule | null = null;
        for (const c of capsulesRef.current) {
          if (c.caught || c.inChute) continue;
          const dist = Math.hypot(headX - c.x, headY + 30 - c.y);
          if (dist < c.radius + 13) {
            hit = c;
            break;
          }
        }
        if (hit || headY >= FLOOR_Y - 46) {
          phaseRef.current = 'clamping';
          timerRef.current = 24;
          if (soundRef.current) gameSound.clawClamp();

          if (hit) {
            const dx = Math.abs(headX - hit.x);
            // Realistic arcade grip: dead-center grab = ultra-strong grip, grazing side = nudges capsule!
            if (dx <= 15) {
              const gripStrength = Math.max(0.35, 1 - dx / 22) / hit.weight;
              const willSlip = gripStrength < 0.62 && Math.random() > gripStrength + 0.22;
              grabbedRef.current = {
                capsule: hit,
                gripStrength,
                slipTimer: willSlip ? 38 + Math.floor(Math.random() * 48) : 9999,
              };
            } else {
              // Realistic graze: knocks the capsule sideways!
              hit.vx += Math.sign(hit.x - headX) * 2.8;
              hit.vy -= 1.8;
              hit.vAngle += (Math.random() - 0.5) * 0.2;
              setStatusMsg(isViRef.current ? 'Lệch tâm — Càng chỉ đẩy nhẹ viên bóng!' : 'Off-center — Claw nudged the capsule!');
            }
          }
        }
      } else if (phase === 'clamping') {
        clawOpenRef.current = Math.max(0.14, clawOpenRef.current - 0.065);
        timerRef.current -= 1;
        if (timerRef.current <= 0) {
          phaseRef.current = 'ascending';
        }
      } else if (phase === 'ascending') {
        cableLenRef.current = Math.max(46, cableLenRef.current - 3.2);
        if (grabbedRef.current) {
          grabbedRef.current.slipTimer -= 1;
          if (grabbedRef.current.slipTimer <= 0) {
            // Dramatic UFO Catcher mid-air slip!
            const dropped = grabbedRef.current.capsule;
            dropped.vx = swingVelRef.current * 45 + (Math.random() - 0.5) * 1.4;
            dropped.vy = 0.5;
            dropped.vAngle = (Math.random() - 0.5) * 0.25;
            grabbedRef.current = null;
            clawOpenRef.current = 0.55;
            setStatusMsg(isViRef.current ? 'Ối! Bóng hơi nặng nên tuột khỏi càng!' : 'Whoa! It slipped from the claw!');
            if (soundRef.current) gameSound.clawSlip();
          }
        }
        if (cableLenRef.current <= 46) {
          phaseRef.current = grabbedRef.current ? 'returning' : 'releasing';
          timerRef.current = 18;
        }
      } else if (phase === 'returning') {
        const diff = CHUTE_CENTER_X - trolleyXRef.current;
        if (Math.abs(diff) <= 3.6) {
          trolleyXRef.current = CHUTE_CENTER_X;
          trolleyVxRef.current = 0;
          phaseRef.current = 'releasing';
          timerRef.current = 30;
          if (grabbedRef.current) {
            const cap = grabbedRef.current.capsule;
            cap.inChute = true;
            cap.vx = (Math.random() - 0.5) * 0.8;
            cap.vy = 1.2;
            grabbedRef.current = null;
          }
        } else {
          trolleyVxRef.current = Math.sign(diff) * 3.5;
          trolleyXRef.current += trolleyVxRef.current;
        }
      } else if (phase === 'releasing') {
        clawOpenRef.current = Math.min(1, clawOpenRef.current + 0.08);
        timerRef.current -= 1;
        if (timerRef.current <= 0) {
          // Return trolley back over prize pile if sitting over chute
          if (trolleyXRef.current < CHUTE_RIGHT + 36) {
            trolleyXRef.current += 4.2;
          } else {
            phaseRef.current = 'idle';
            if (tokensRef.current <= 0 || capsulesRef.current.every((c) => c.caught)) {
              setRoundDone(true);
              if (scoreRef.current >= minScoreToWin) {
                setShowFireworks(true);
                if (soundRef.current) gameSound.victoryFanfare();
              }
            }
          }
        }
      }

      // 2. Real Pendulum Swing Physics driven by trolley acceleration (stronger inertia at higher stages!)
      const stageSpec = getClawStageSpec(stageRef.current);
      const accelX = trolleyVxRef.current - prevTrolleyVx;
      const effLen = Math.max(46, cableLenRef.current);
      const gravityRestore = -(0.38 / (effLen * 0.08)) * Math.sin(swingAngleRef.current);
      swingVelRef.current += gravityRestore - accelX * 0.016 * stageSpec.swingMult;
      swingVelRef.current *= 0.945;
      swingAngleRef.current = Math.max(-0.48, Math.min(0.48, swingAngleRef.current + swingVelRef.current));

      const clawHeadX = trolleyXRef.current + Math.sin(swingAngleRef.current) * cableLenRef.current;
      const clawHeadY = RAIL_Y + Math.cos(swingAngleRef.current) * cableLenRef.current;

      // Lock grabbed capsule inside pincers with subtle tension wobble
      if (grabbedRef.current) {
        const cap = grabbedRef.current.capsule;
        const wobble = grabbedRef.current.slipTimer < 25 ? Math.sin(frameCount * 1.4) * 2.4 : 0;
        cap.x = clawHeadX + Math.sin(swingAngleRef.current) * 32 + wobble;
        cap.y = clawHeadY + Math.cos(swingAngleRef.current) * 32;
        cap.vx = 0;
        cap.vy = 0;
        cap.angle = swingAngleRef.current * 0.8;
      }

      // 3. Live Physics Simulation for Capsule Pile (gravity + pile stacking + stage 2+ tray drift!)
      const capsules = capsulesRef.current;
      const trayNudge = stageSpec.driftSpeed > 0 ? Math.sin(frameCount * 0.028) * stageSpec.driftSpeed : 0;
      for (const c of capsules) {
        if (c.caught || grabbedRef.current?.capsule.id === c.id) continue;
        c.vy += 0.34;
        c.vx *= 0.985;
        if (!c.inChute && c.y >= FLOOR_Y - c.radius - 4) {
          c.vx += trayNudge * 0.06;
        }
        c.x += c.vx;
        c.y += c.vy;
        c.angle += c.vAngle;
        c.vAngle *= 0.95;

        // Check if capsule fell inside the Prize Chute!
        if (c.x < CHUTE_RIGHT - 4 && c.y > CHUTE_WALL_TOP + 28) {
          c.inChute = true;
          if (c.y >= FLOOR_Y - 12) {
            scoreCapsuleWin(c);
            continue;
          }
          // Chute side walls
          if (c.x < 22 + c.radius) {
            c.x = 22 + c.radius;
            c.vx = Math.abs(c.vx) * 0.4;
          }
          if (c.x > CHUTE_RIGHT - c.radius) {
            c.x = CHUTE_RIGHT - c.radius;
            c.vx = -Math.abs(c.vx) * 0.4;
          }
          continue;
        }

        // Main floor & right cabinet wall
        if (c.y > FLOOR_Y - c.radius) {
          c.y = FLOOR_Y - c.radius;
          if (Math.abs(c.vy) > 1.2) {
            c.vy = -c.vy * 0.32;
          } else {
            c.vy = 0;
          }
          c.vx *= 0.88;
        }
        if (c.x > W - 22 - c.radius) {
          c.x = W - 22 - c.radius;
          c.vx = -Math.abs(c.vx) * 0.45;
        }
        // Plexiglas chute divider wall collision (below CHUTE_WALL_TOP)
        if (c.y > CHUTE_WALL_TOP - c.radius && c.x < CHUTE_RIGHT + c.radius + 3 && c.x >= CHUTE_RIGHT - 6) {
          if (c.y < CHUTE_WALL_TOP + 6) {
            // Top rim of divider — can tip into chute or bounce back!
            c.y = CHUTE_WALL_TOP - c.radius;
            c.vy = -Math.abs(c.vy) * 0.35;
            c.vx += c.x < CHUTE_RIGHT ? -0.8 : 0.6;
          } else {
            c.x = CHUTE_RIGHT + c.radius + 3;
            c.vx = Math.abs(c.vx) * 0.4;
          }
        }
        if (c.x < 22 + c.radius) {
          c.x = 22 + c.radius;
          c.vx = Math.abs(c.vx) * 0.45;
        }
      }

      // Circle-circle capsule pile stacking collisions (2 passes for crisp stability)
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < capsules.length; i++) {
          const a = capsules[i];
          if (a.caught || a.inChute || grabbedRef.current?.capsule.id === a.id) continue;
          for (let j = i + 1; j < capsules.length; j++) {
            const b = capsules[j];
            if (b.caught || b.inChute || grabbedRef.current?.capsule.id === b.id) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const distSq = dx * dx + dy * dy;
            const minDist = a.radius + b.radius;
            if (distSq < minDist * minDist && distSq > 0.001) {
              const dist = Math.sqrt(distSq);
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minDist - dist) * 0.5;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;
              const rvx = b.vx - a.vx;
              const rvy = b.vy - a.vy;
              const velAlong = rvx * nx + rvy * ny;
              if (velAlong < 0) {
                const jImp = -velAlong * 0.42;
                a.vx -= jImp * nx;
                a.vy -= jImp * ny;
                b.vx += jImp * nx;
                b.vy += jImp * ny;
              }
            }
          }
        }
      }

      // Update sparks
      for (const s of sparksRef.current) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.16;
        s.life -= 0.035;
      }
      sparksRef.current = sparksRef.current.filter((s) => s.life > 0);

      // --- RENDER AUTHENTIC JAPANESE UFO CATCHER CABINET ---
      ctx.save();
      ctx.scale(dpr, dpr);

      // Cabinet back wall + subtle vertical booth paneling
      const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
      wallGrad.addColorStop(0, '#0B3523');
      wallGrad.addColorStop(0.55, '#072217');
      wallGrad.addColorStop(1, '#04140D');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, W, H);

      // Twin warm interior ceiling spotlight cones
      for (const sx of [190, 355]) {
        const cone = ctx.createLinearGradient(sx, 48, sx, FLOOR_Y);
        cone.addColorStop(0, 'rgba(253, 230, 138, 0.14)');
        cone.addColorStop(1, 'rgba(253, 230, 138, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(sx - 18, 48);
        ctx.lineTo(sx + 18, 48);
        ctx.lineTo(sx + 92, FLOOR_Y);
        ctx.lineTo(sx - 92, FLOOR_Y);
        ctx.closePath();
        ctx.fill();
      }

      // Top Illuminated Marquee Header Bar
      const marqGrad = ctx.createLinearGradient(0, 0, 0, 44);
      marqGrad.addColorStop(0, '#14442E');
      marqGrad.addColorStop(1, '#082518');
      ctx.fillStyle = marqGrad;
      ctx.fillRect(0, 0, W, 44);
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 44);
      ctx.lineTo(W, 44);
      ctx.stroke();

      // Marquee chase LED bulbs
      const ledStep = Math.floor(frameCount / 10);
      for (let i = 0; i < 19; i++) {
        const lx = 18 + i * 24.5;
        const on = (i + ledStep) % 3 !== 0;
        ctx.beginPath();
        ctx.arc(lx, 10, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = on ? '#FEF08A' : 'rgba(198,166,103,0.22)';
        ctx.fill();
      }

      ctx.fillStyle = '#FDE68A';
      ctx.font = '900 13px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR UFO CATCHER · 8 LINH VẬT', W / 2, 31);

      // Chrome Horizontal Gantry Rail
      const railGrad = ctx.createLinearGradient(0, RAIL_Y - 7, 0, RAIL_Y + 7);
      railGrad.addColorStop(0, '#CBD5E1');
      railGrad.addColorStop(0.5, '#F8FAFC');
      railGrad.addColorStop(1, '#64748B');
      ctx.fillStyle = railGrad;
      ctx.fillRect(14, RAIL_Y - 5, W - 28, 10);

      // Prize Pit Floor (plush emerald felt deck)
      ctx.fillStyle = '#0D3322';
      ctx.fillRect(CHUTE_RIGHT, FLOOR_Y, W - CHUTE_RIGHT - 14, H - FLOOR_Y - 12);
      ctx.strokeStyle = 'rgba(198,166,103,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CHUTE_RIGHT, FLOOR_Y);
      ctx.lineTo(W - 14, FLOOR_Y);
      ctx.stroke();

      // Prize Chute Well (left side)
      ctx.fillStyle = '#030E09';
      ctx.fillRect(14, CHUTE_WALL_TOP, CHUTE_RIGHT - 14, H - CHUTE_WALL_TOP - 12);
      ctx.strokeStyle = 'rgba(198,166,103,0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(14, CHUTE_WALL_TOP, CHUTE_RIGHT - 14, H - CHUTE_WALL_TOP - 12);

      // Swinging Prize Chute Flap & Label
      ctx.save();
      ctx.translate(18, FLOOR_Y - 30);
      ctx.rotate(chuteFlapRef.current * 0.45);
      ctx.fillStyle = 'rgba(198,166,103,0.22)';
      ctx.fillRect(0, 0, CHUTE_RIGHT - 24, 6);
      ctx.restore();

      ctx.fillStyle = '#FDE68A';
      ctx.font = '800 10px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isViRef.current ? 'CỬA RƠI QUÀ' : 'PRIZE CHUTE', CHUTE_CENTER_X, FLOOR_Y - 54);
      ctx.fillStyle = 'rgba(253,230,138,0.55)';
      ctx.font = '700 16px sans-serif';
      ctx.fillText('▼', CHUTE_CENTER_X, FLOOR_Y - 32);

      // Aim drop guide laser while idle
      if (phaseRef.current === 'idle' && tokensRef.current > 0) {
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(clawHeadX, clawHeadY + 34);
        ctx.lineTo(clawHeadX, FLOOR_Y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw 3D Gachapon Capsules (Two-tone shell + gloss dome + mascot + score tag)
      for (const c of capsulesRef.current) {
        if (c.caught) continue;
        ctx.save();
        ctx.translate(c.x, c.y);

        // Soft cast shadow on floor
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(2, c.radius * 0.72, c.radius * 0.85, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(c.angle);

        // Bottom colored hemisphere
        ctx.beginPath();
        ctx.arc(0, 0, c.radius, 0, Math.PI, false);
        ctx.fillStyle = c.botColor;
        ctx.fill();

        // Top clear/tinted dome
        ctx.beginPath();
        ctx.arc(0, 0, c.radius, Math.PI, Math.PI * 2, false);
        ctx.fillStyle = c.topColor;
        ctx.fill();

        // Capsule equator seam ring
        ctx.strokeStyle = c.ring;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-c.radius, 0);
        ctx.lineTo(c.radius, 0);
        ctx.stroke();

        // Outer rim
        ctx.beginPath();
        ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
        ctx.strokeStyle = c.ring;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Specular plastic dome highlight
        ctx.beginPath();
        ctx.ellipse(-7, -10, 7, 4, -0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fill();

        // Mascot icon & point badge
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.emoji, 0, -2);

        ctx.font = '900 9px ui-monospace, monospace';
        ctx.fillStyle = '#111111';
        ctx.fillText(`+${c.points}`, 0.5, 14.5);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(`+${c.points}`, 0, 14);
        ctx.restore();
      }

      // Plexiglas Chute Divider Wall (semi-transparent acrylic pane with chrome top trim)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(CHUTE_RIGHT - 3, CHUTE_WALL_TOP, 6, FLOOR_Y - CHUTE_WALL_TOP);
      ctx.fillStyle = '#C6A667';
      ctx.fillRect(CHUTE_RIGHT - 4, CHUTE_WALL_TOP - 3, 8, 6);

      // Motorized Overhead Trolley Carriage
      const tx = trolleyXRef.current;
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(tx - 22, RAIL_Y - 11, 44, 22, 5);
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Status LED on trolley
      ctx.beginPath();
      ctx.arc(tx, RAIL_Y, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = phase === 'idle' ? '#34D399' : '#F59E0B';
      ctx.fill();

      // Steel Braided Cable (swings with pendulum angle!)
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(tx, RAIL_Y + 11);
      ctx.lineTo(clawHeadX, clawHeadY);
      ctx.stroke();

      // Articulated 3-Prong Chrome UFO Claw
      ctx.save();
      ctx.translate(clawHeadX, clawHeadY);
      ctx.rotate(-swingAngleRef.current * 0.9);

      // Piston cylinder housing
      const cylGrad = ctx.createLinearGradient(-11, 0, 11, 0);
      cylGrad.addColorStop(0, '#94A3B8');
      cylGrad.addColorStop(0.5, '#F8FAFC');
      cylGrad.addColorStop(1, '#475569');
      ctx.fillStyle = cylGrad;
      ctx.beginPath();
      ctx.roundRect(-11, -4, 22, 16, 4);
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Back center stabilizing prong
      ctx.strokeStyle = 'rgba(203,213,225,0.5)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(0, 32);
      ctx.stroke();

      // Articulated Left & Right Chrome Jaws
      const openAmt = clawOpenRef.current; // 0.14 .. 1.0
      const elbowX = 11 + openAmt * 18;
      const elbowY = 23 + (1 - openAmt) * 4;
      const tipX = 7 + openAmt * 15;
      const tipY = 41 + (1 - openAmt) * 2;

      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Left jaw
      ctx.beginPath();
      ctx.moveTo(-8, 10);
      ctx.lineTo(-elbowX, elbowY);
      ctx.lineTo(-tipX, tipY);
      ctx.stroke();
      // Right jaw
      ctx.beginPath();
      ctx.moveTo(8, 10);
      ctx.lineTo(elbowX, elbowY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Rubberized gold grip pads on jaw tips
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(-tipX, tipY, 3.2, 0, Math.PI * 2);
      ctx.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Sparks
      for (const s of sparksRef.current) {
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Realistic Cabinet Front Glass Specular Reflection Overlay
      const glassGrad = ctx.createLinearGradient(0, 44, W * 0.75, H);
      glassGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
      glassGrad.addColorStop(0.28, 'rgba(255,255,255,0.015)');
      glassGrad.addColorStop(0.32, 'rgba(255,255,255,0.075)');
      glassGrad.addColorStop(0.42, 'rgba(255,255,255,0)');
      glassGrad.addColorStop(1, 'rgba(255,255,255,0.02)');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(0, 44, W, H - 44);

      // Outer brushed-metal cabinet vertical corner rails
      ctx.fillStyle = 'rgba(198,166,103,0.32)';
      ctx.fillRect(0, 44, 12, H - 44);
      ctx.fillRect(W - 12, 44, 12, H - 44);

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [minScoreToWin]);

  const handleClaimPrize = async (useExtra = false) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, Math.max(score, minScoreToWin));
      if (res?.ok) setClaimedRound(true);
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoClaim = () => {
    if (rewards.length === 0) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
    setClaimedRound(true);
  };

  const canWin = score >= minScoreToWin;

  return (
    <div className="relative rounded-2xl bg-[#071E14] text-white border border-[#C6A667]/35 p-3 sm:p-4 space-y-3 overflow-hidden">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-3 text-xs">
          <div>
            <span className="text-white/60">{isVi ? 'Điểm gắp' : 'Score'}: </span>
            <span className="font-mono font-extrabold text-sm text-[#FDE68A] tabular-nums">{score}</span>
          </div>
          <span className="text-white/25">·</span>
          <div>
            <span className="text-white/60">{isVi ? 'Mục tiêu' : 'Target'}: </span>
            <span className="font-mono font-bold text-emerald-300 tabular-nums">{minScoreToWin}</span>
          </div>
          <span className="text-white/25 hidden sm:inline">·</span>
          <div className="hidden sm:block">
            <span className="text-white/60">{isVi ? 'Kỷ lục' : 'Best'}: </span>
            <span className="font-mono font-bold tabular-nums">{bestScore}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-[#C6A667] tabular-nums">
            {isVi ? `XU: ${tokensLeft}/${getClawStageSpec(stage).tokens}` : `CREDITS: ${tokensLeft}/${getClawStageSpec(stage).tokens}`}
          </span>
          <button
            type="button"
            onClick={() => setSoundOn((s) => !s)}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-[#C6A667]" /> : <VolumeX className="w-4 h-4 text-white/50" />}
          </button>
        </div>
      </div>

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={stageScore}
        progressTarget={getClawStageSpec(stage).targetScore}
        unitLabel={isVi ? 'đ' : 'pts'}
        challengeNote={isVi ? getClawStageSpec(stage).noteVi : getClawStageSpec(stage).noteEn}
        isVi={isVi}
        onSelectStage={(nextS) => startStageRound(nextS, false)}
      />

      <div className="relative flex flex-col items-center gap-3">
        <canvas
          ref={canvasRef}
          className="w-full max-w-[480px] aspect-[480/430] rounded-t-2xl rounded-b-md border-2 border-[#C6A667]/50 bg-[#04140D] shadow-2xl touch-none"
        />

        {stageCleared && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={tokensLeft >= 2 ? 3 : 2}
            bonusText={`${caughtNames.length} ${isVi ? 'bóng' : 'prizes'}`}
            nextPreview={
              isVi
                ? getClawStageSpec(stage + 1).noteVi
                : getClawStageSpec(stage + 1).noteEn
            }
            isVi={isVi}
            onNextStage={() => startStageRound(stage + 1, true)}
            onReplayStage={() => startStageRound(stage, false)}
          />
        )}

        {/* Physical Arcade Control Deck (Tilting Joystick + Big Illuminated Drop Button) */}
        <div className="w-full max-w-[480px] -mt-2 rounded-b-2xl rounded-t-md bg-gradient-to-b from-[#133525] to-[#0A1F15] border-x-2 border-b-2 border-[#C6A667]/45 px-3 py-3 flex items-center justify-between gap-3">
          {/* Left: Physical Joystick + Directional Pads */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => setMoveDir(-1)}
              onPointerUp={() => setMoveDir(0)}
              onPointerLeave={() => setMoveDir(0)}
              onPointerCancel={() => setMoveDir(0)}
              aria-label={isVi ? 'Di chuyển trái' : 'Move Left'}
              className="h-12 w-12 rounded-xl bg-black/40 hover:bg-black/60 active:scale-95 border border-[#C6A667]/40 inline-flex items-center justify-center cursor-pointer select-none touch-none"
            >
              <ChevronLeft className="w-6 h-6 text-[#FDE68A]" />
            </button>

            {/* Visual Arcade Ball-Top Joystick */}
            <div className="hidden sm:flex flex-col items-center justify-center w-11 h-12 select-none" aria-hidden="true">
              <div
                className="w-6 h-6 rounded-full bg-gradient-to-br from-red-400 via-red-600 to-red-900 border border-red-300/60 shadow-md transition-transform duration-100"
                style={{ transform: `translateX(${joystickTilt * 7}px) rotate(${joystickTilt * 16}deg)` }}
              />
              <div className="w-2 h-3 bg-slate-300 -mt-0.5 rounded-b" />
              <div className="w-8 h-2 rounded-full bg-black/70 border border-white/15 -mt-0.5" />
            </div>

            <button
              type="button"
              onPointerDown={() => setMoveDir(1)}
              onPointerUp={() => setMoveDir(0)}
              onPointerLeave={() => setMoveDir(0)}
              onPointerCancel={() => setMoveDir(0)}
              aria-label={isVi ? 'Di chuyển phải' : 'Move Right'}
              className="h-12 w-12 rounded-xl bg-black/40 hover:bg-black/60 active:scale-95 border border-[#C6A667]/40 inline-flex items-center justify-center cursor-pointer select-none touch-none"
            >
              <ChevronRight className="w-6 h-6 text-[#FDE68A]" />
            </button>
          </div>

          {/* Right: Big Illuminated Arcade Drop Button */}
          {!roundDone ? (
            <button
              type="button"
              disabled={tokensLeft <= 0}
              onClick={triggerDrop}
              className="flex-1 h-12 px-4 rounded-xl bg-gradient-to-b from-[#E7C87E] to-[#B0893E] hover:from-[#F4D996] hover:to-[#C6A667] disabled:opacity-50 text-[#111111] font-black text-sm shadow-[0_4px_0_#6B4E16] active:translate-y-0.5 active:shadow-none inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Hand className="w-4 h-4" />
              <span>{isVi ? `THẢ CÀNG (${tokensLeft})` : `DROP CLAW (${tokensLeft})`}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={resetRound}
              className="flex-1 h-12 px-4 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isVi ? 'Nạp 5 xu chơi lại' : 'Insert 5 Credits Again'}</span>
            </button>
          )}
        </div>

        {statusMsg && (
          <p className="text-xs font-bold text-[#FDE68A] text-center">{statusMsg}</p>
        )}

        {caughtNames.length > 0 && (
          <div className="w-full max-w-[480px] text-[11px] text-white/80 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[#C6A667] font-semibold">{isVi ? 'Đã gắp:' : 'Caught:'}</span>
            <span>{caughtNames.join(' · ')}</span>
          </div>
        )}

        <p className="text-[11px] text-white/55 text-center">
          {isVi
            ? 'Mẹo UFO Catcher thật: Càng gắp lắc theo quán tính khi di chuyển — hãy chờ càng dừng lắc ngay tâm bóng trước khi bấm Thả Càng!'
            : 'Real UFO Catcher physics: the claw swings as it moves — stabilize dead-center over a capsule before dropping!'}
        </p>

        {roundDone && (
          <div className="w-full max-w-[480px] rounded-xl bg-[#0D2E20] border border-[#C6A667]/40 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#FDE68A] shrink-0" />
              <span className="text-sm font-bold">
                {canWin
                  ? isVi
                    ? `Quá đỉnh! Đạt ${score} điểm — Đủ điều kiện mở quà thật!`
                    : `Awesome catch! ${score} pts — Real prize draw unlocked!`
                  : isVi
                    ? `Đạt ${score}/${minScoreToWin} điểm — Thử căn chuẩn giữa bóng Báo Đen & Hộp Quà nhé!`
                    : `Scored ${score}/${minScoreToWin} pts — Aim dead-center for the Panther & Gift Box!`}
              </span>
            </div>

            {canWin && !claimedRound && (
              <div className="flex flex-wrap gap-2">
                {isSignedIn ? (
                  remainingFreeToday > 0 ? (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={() => handleClaimPrize(false)}
                      className="flex-1 h-10 px-4 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{claiming ? (isVi ? 'Đang mở quà...' : 'Claiming...') : isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={claiming || userPoints < extraCost}
                      onClick={() => handleClaimPrize(true)}
                      className="flex-1 h-10 px-4 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] disabled:opacity-50 text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Coins className="w-4 h-4" />
                      <span>{isVi ? `Đổi ${extraCost} điểm mở quà` : `Use ${extraCost} pts to Claim`}</span>
                    </button>
                  )
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onRequireLogin}
                      className="flex-1 h-10 px-4 rounded-lg bg-[#C6A667] hover:bg-[#d8b874] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>{isVi ? 'Đăng nhập nhận quà thật' : 'Sign In to Claim Prize'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDemoClaim}
                      className="h-10 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                      <span>{isVi ? 'Thử mở quà' : 'Demo Prize'}</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
