import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Play, RotateCcw, Sparkles, Target, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { nextGenAudio } from './RoarNextGenAudio';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarNeonBowlingGameProps {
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

const W = 400;
const H = 560;
const TOTAL_FRAMES = 5;

interface Pin {
  id: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  standing: boolean;
  knockedNow: boolean;
  tilt: number;
  spin: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface Shockwave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
}

function createPinDeck(): Pin[] {
  const pins: Pin[] = [];
  let id = 1;
  for (let row = 0; row < 4; row++) {
    const count = row + 1;
    const z = 0.8 + row * 0.045;
    for (let col = 0; col < count; col++) {
      const x = (col - (count - 1) / 2) * 0.25;
      pins.push({
        id: id++,
        x,
        z,
        vx: 0,
        vz: 0,
        standing: true,
        knockedNow: false,
        tilt: 0,
        spin: 0,
      });
    }
  }
  return pins;
}

export const RoarNeonBowlingGame: React.FC<RoarNeonBowlingGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 55);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [frameIdx, setFrameIdx] = useState(1);
  const [rollIdx, setRollIdx] = useState(1);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [spinVal, setSpinVal] = useState(0);
  const [banner, setBanner] = useState('');
  const [frameLog, setFrameLog] = useState<string[]>(Array(TOTAL_FRAMES).fill('—'));
  const [muted, setMuted] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);

  const stateRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    frame: 1,
    roll: 1,
    score: 0,
    streakStrikes: 0,
    frameStandingBeforeRoll: 10,
    pins: createPinDeck(),
    ball: { x: 0, z: 0.04, vx: 0, vz: 0, spin: 0, rolling: false, angle: 0 },
    trail: [] as Array<{ x: number; z: number }>,
    spinVal: 0,
    settleTimer: 0,
    sweepProgress: 0, // 0..1 animated pinsetter bar sweep!
    sweepActive: false,
    aiming: false,
    aimStartX: 0,
    aimStartY: 0,
    aimCurX: 0,
    aimCurY: 0,
    sparks: [] as Spark[],
    shockwaves: [] as Shockwave[],
    shake: 0,
    flash: 0,
    hitstop: 0,
    elapsed: 0,
    impacted: false,
  });

  // Keep React callbacks & mutable values in refs so RAF loop mounts ONCE (fixes spin slider blanking bug!)
  const bestScoreRef = useRef(bestScore);
  bestScoreRef.current = bestScore;
  const isViRef = useRef(isVi);
  isViRef.current = isVi;
  const onSaveProgressRef = useRef(onSaveProgress);
  onSaveProgressRef.current = onSaveProgress;
  const savedMaxLevelRef = useRef(Number(savedProgress?.max_level || 1));
  savedMaxLevelRef.current = Number(savedProgress?.max_level || 1);

  const projectLane = (lx: number, z: number) => {
    const p = Math.pow(1 - z, 1.38);
    const y = 122 + p * (H - 160);
    const halfW = 54 + p * 124;
    const x = W / 2 + lx * halfW;
    const scale = 0.32 + p * 0.78;
    return { x, y, halfW, scale };
  };

  const finishMatch = useCallback(
    (finalScore: number) => {
      const s = stateRef.current;
      s.phase = 'gameover';
      setPhase('gameover');
      setScore(finalScore);
      const newBest = Math.max(bestScoreRef.current, finalScore);
      setBestScore(newBest);
      onSaveProgressRef.current?.({
        currentLevel: TOTAL_FRAMES,
        maxLevel: Math.max(savedMaxLevelRef.current, TOTAL_FRAMES),
        bestScore: newBest,
      });
      if (finalScore >= minScoreToWin) {
        nextGenAudio.bowlingStrikeFanfare();
        setShowFx(true);
        window.setTimeout(() => setShowFx(false), 3200);
      }
    },
    [minScoreToWin]
  );

  const finishMatchRef = useRef(finishMatch);
  finishMatchRef.current = finishMatch;

  const resetBall = () => {
    const s = stateRef.current;
    s.ball = { x: 0, z: 0.04, vx: 0, vz: 0, spin: 0, rolling: false, angle: 0 };
    s.trail = [];
    s.impacted = false;
  };

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.frame = 1;
    s.roll = 1;
    s.score = 0;
    s.streakStrikes = 0;
    s.frameStandingBeforeRoll = 10;
    s.pins = createPinDeck();
    s.sparks = [];
    s.shockwaves = [];
    s.settleTimer = 0;
    s.sweepActive = false;
    s.sweepProgress = 0;
    s.shake = 0;
    s.flash = 0;
    s.hitstop = 0;
    s.spinVal = 0;
    resetBall();
    setPhase('playing');
    setFrameIdx(1);
    setRollIdx(1);
    setScore(0);
    setSpinVal(0);
    setBanner('');
    setFrameLog(Array(TOTAL_FRAMES).fill('—'));
    setClaimed(false);
    setClaimError('');
    nextGenAudio.coin(2);
  }, []);

  const spawnImpactSparks = (x: number, y: number, color: string, count = 20, speedMul = 1) => {
    const s = stateRef.current;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (50 + Math.random() * 195) * speedMul;
      s.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        life: 0.48 + Math.random() * 0.35,
        maxLife: 0.83,
        color,
        size: 2.2 + Math.random() * 3.4,
      });
    }
  };

  const launchBall = useCallback((aimVx: number, powerZ: number) => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.ball.rolling || s.settleTimer > 0) return;
    s.ball.rolling = true;
    s.ball.vx = Math.max(-0.95, Math.min(0.95, aimVx));
    s.ball.vz = Math.max(0.76, Math.min(1.38, powerZ));
    s.ball.spin = s.spinVal * 0.72;
    s.trail = [];
    s.impacted = false;
    setBanner('');
    nextGenAudio.bowlingRoll();
  }, []);

  // Main 60fps 3D Neon Bowling Lounge Loop — mounts ONCE!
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

    const tick = (now: number) => {
      const rawDt = Math.min(0.036, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const s = stateRef.current;
      if (s.hitstop > 0) s.hitstop = Math.max(0, s.hitstop - rawDt);
      const dt = s.hitstop > 0 ? rawDt * 0.14 : rawDt;
      s.elapsed += dt;

      if (s.phase === 'playing') {
        if (s.ball.rolling) {
          s.ball.z += s.ball.vz * dt;
          if (s.ball.z > 0.28) {
            s.ball.vx += s.ball.spin * dt * 1.45;
          }
          s.ball.x += s.ball.vx * dt;
          s.ball.angle += s.ball.vz * dt * 19;

          s.trail.push({ x: s.ball.x, z: s.ball.z });
          if (s.trail.length > 22) s.trail.shift();

          // Subtle hook spin sparks on oiled lane
          if (Math.abs(s.ball.spin) > 0.18 && s.ball.z > 0.25 && s.ball.z < 0.85 && Math.random() < 0.55) {
            const bp = projectLane(s.ball.x, s.ball.z);
            s.sparks.push({
              x: bp.x + (Math.random() - 0.5) * 10,
              y: bp.y + 4,
              vx: -s.ball.spin * 60 + (Math.random() - 0.5) * 24,
              vy: 30 + Math.random() * 40,
              life: 0.25,
              maxLife: 0.25,
              color: '#38BDF8',
              size: 2,
            });
          }

          if (Math.abs(s.ball.x) > 1.03) {
            s.ball.x = Math.sign(s.ball.x) * 1.08;
            s.ball.vx = 0;
            s.ball.spin = 0;
          }

          // Ball-to-pin collisions
          let newlyKnocked = 0;
          for (const pin of s.pins) {
            if (!pin.standing) continue;
            const dx = pin.x - s.ball.x;
            const dz = pin.z - s.ball.z;
            const dist = Math.hypot(dx, dz * 2.1);
            if (dist < 0.23) {
              pin.standing = false;
              pin.knockedNow = true;
              const push = Math.max(0.55, s.ball.vz * 1.25);
              pin.vx = (dx / (dist || 0.05)) * push * 1.5 + (Math.random() - 0.5) * 0.65;
              pin.vz = push * 1.2 + Math.random() * 0.45;
              pin.spin = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 7);
              newlyKnocked += 1;
            }
          }

          if (newlyKnocked > 0) {
            if (!s.impacted) {
              s.impacted = true;
              s.shake = 9;
              s.hitstop = 0.04;
              s.flash = 0.22;
              const p = projectLane(s.ball.x, Math.min(0.95, s.ball.z));
              spawnImpactSparks(p.x, p.y, '#FDE047', 26, 1.25);
              s.shockwaves.push({ x: p.x, y: p.y, r: 8, maxR: 88, life: 0.38, maxLife: 0.38, color: '#FDE047' });
              nextGenAudio.bowlingPinCrash(newlyKnocked + 3);
            }
            // Pin-to-pin cascading chain reaction!
            for (let pass = 0; pass < 3; pass++) {
              for (const fallen of s.pins) {
                if (fallen.standing) continue;
                for (const other of s.pins) {
                  if (!other.standing) continue;
                  const d = Math.hypot(other.x - fallen.x, (other.z - fallen.z) * 1.9);
                  if (d < 0.3) {
                    other.standing = false;
                    other.knockedNow = true;
                    other.vx = (other.x - fallen.x) * 3.8 + (Math.random() - 0.5) * 0.65;
                    other.vz = 0.95 + Math.random() * 0.55;
                    other.spin = (Math.random() > 0.5 ? 1 : -1) * 10;
                  }
                }
              }
            }
          }

          if (s.ball.z > 1.07) {
            s.ball.rolling = false;
            s.settleTimer = 1.2;
            s.sweepActive = false;
            s.sweepProgress = 0;

            const remaining = s.pins.filter((p) => p.standing).length;
            const knocked = s.frameStandingBeforeRoll - remaining;
            const isStrike = s.roll === 1 && remaining === 0;
            const isSpare = s.roll === 2 && remaining === 0;

            let gained = knocked;
            if (isStrike) {
              s.streakStrikes += 1;
              gained = 20 + (s.streakStrikes - 1) * 10;
              const label = s.streakStrikes >= 3 ? 'TURKEY!! +40' : s.streakStrikes === 2 ? 'DOUBLE STRIKE! +30' : 'STRIKE!! +20';
              setBanner(label);
              s.shake = 13;
              s.flash = 0.34;
              const pDeck = projectLane(0, 0.86);
              spawnImpactSparks(pDeck.x, pDeck.y, '#FDE047', 40, 1.45);
              s.shockwaves.push({ x: pDeck.x, y: pDeck.y, r: 10, maxR: 120, life: 0.45, maxLife: 0.45, color: '#34D399' });
              nextGenAudio.bowlingStrikeFanfare();
            } else if (isSpare) {
              s.streakStrikes = 0;
              gained = knocked + 6;
              setBanner(`SPARE! +${gained}`);
              const pDeck = projectLane(0, 0.86);
              spawnImpactSparks(pDeck.x, pDeck.y, '#38BDF8', 26, 1.15);
              nextGenAudio.coin(5);
            } else {
              if (s.roll === 2) s.streakStrikes = 0;
              setBanner(
                knocked === 0
                  ? isViRef.current ? 'LỌT RÃNH!' : 'GUTTER!'
                  : `${knocked} ${isViRef.current ? 'PIN ĐỔ!' : 'PINS!'}`
              );
            }

            s.score += gained;
            setScore(s.score);

            const fIdx = s.frame - 1;
            setFrameLog((prev) => {
              const next = [...prev];
              if (isStrike) next[fIdx] = 'X';
              else if (isSpare) next[fIdx] = '/';
              else if (s.roll === 1) next[fIdx] = `${knocked}`;
              else next[fIdx] = `${10 - remaining}`;
              return next;
            });
          }
        }

        // Update tumbling pins
        for (const pin of s.pins) {
          if (!pin.standing) {
            pin.x += pin.vx * dt;
            pin.z += pin.vz * dt;
            pin.tilt += pin.spin * dt;
            pin.vx *= 0.96;
            pin.vz *= 0.96;
          }
        }

        // Pinsetter sweep animation & frame progression
        if (s.settleTimer > 0) {
          s.settleTimer -= dt;
          if (s.settleTimer < 0.55) {
            s.sweepActive = true;
            s.sweepProgress = Math.min(1, (0.55 - s.settleTimer) / 0.55);
          }
          if (s.settleTimer <= 0) {
            s.sweepActive = false;
            s.sweepProgress = 0;
            const remaining = s.pins.filter((p) => p.standing).length;
            if (remaining === 0 || s.roll === 2) {
              if (s.frame >= TOTAL_FRAMES) {
                finishMatchRef.current(s.score);
              } else {
                s.frame += 1;
                s.roll = 1;
                s.frameStandingBeforeRoll = 10;
                s.pins = createPinDeck();
                resetBall();
                setFrameIdx(s.frame);
                setRollIdx(1);
              }
            } else {
              s.roll = 2;
              s.frameStandingBeforeRoll = remaining;
              s.pins = s.pins.filter((p) => p.standing);
              resetBall();
              setRollIdx(2);
            }
          }
        }
      }

      // Sparks & shockwaves
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 320 * dt;
        sp.life -= dt;
        if (sp.life <= 0) s.sparks.splice(i, 1);
      }
      for (let i = s.shockwaves.length - 1; i >= 0; i--) {
        const sw = s.shockwaves[i];
        sw.life -= dt;
        const t = 1 - Math.max(0, sw.life / sw.maxLife);
        sw.r = 8 + (sw.maxR - 8) * (1 - Math.pow(1 - t, 3));
        if (sw.life <= 0) s.shockwaves.splice(i, 1);
      }
      s.shake = Math.max(0, s.shake - dt * 28);
      s.flash = Math.max(0, s.flash - dt * 2.2);

      // ======================== AAA BOWLING LOUNGE RENDER ========================
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake * 0.6);
      }

      // 1. Luxury Neon Bowling Hall Backdrop
      const hallGrad = ctx.createLinearGradient(0, 0, 0, H);
      hallGrad.addColorStop(0, '#020B07');
      hallGrad.addColorStop(0.24, '#05281A');
      hallGrad.addColorStop(1, '#020A07');
      ctx.fillStyle = hallGrad;
      ctx.fillRect(0, 0, W, H);

      // Overhead Neon Ceiling Light Ribbons
      for (let k = 0; k < 4; k++) {
        const ly = 16 + k * 21;
        const pulse = 0.35 + 0.25 * Math.sin(s.elapsed * 3 + k * 0.9);
        ctx.strokeStyle = k % 2 === 0 ? `rgba(198,166,103,${pulse})` : `rgba(52,211,153,${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(45 + k * 14, ly);
        ctx.lineTo(W - 45 - k * 14, ly);
        ctx.stroke();
      }

      // Illuminated Pin Deck Archway & ROAR Signboard
      const topL = projectLane(-1, 1);
      const topR = projectLane(1, 1);
      const botL = projectLane(-1, 0);
      const botR = projectLane(1, 0);

      const archGrad = ctx.createLinearGradient(0, 44, 0, topL.y + 8);
      archGrad.addColorStop(0, '#072C1D');
      archGrad.addColorStop(1, '#020C08');
      ctx.fillStyle = archGrad;
      ctx.beginPath();
      ctx.roundRect(topL.x - 24, 48, topR.x - topL.x + 48, topL.y - 44, 10);
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#FDE68A';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR VIP LANE 01', W / 2, 70);

      // 2. Dark Side Gutters + Glowing Neon Emerald Rails
      ctx.fillStyle = '#030A07';
      ctx.beginPath();
      ctx.moveTo(topL.x - 16, topL.y);
      ctx.lineTo(topL.x, topL.y);
      ctx.lineTo(botL.x, botL.y + 40);
      ctx.lineTo(botL.x - 28, botL.y + 40);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(topR.x, topR.y);
      ctx.lineTo(topR.x + 16, topR.y);
      ctx.lineTo(botR.x + 28, botR.y + 40);
      ctx.lineTo(botR.x, botR.y + 40);
      ctx.closePath();
      ctx.fill();

      // 3. Oiled Maple Hardwood Lane + Specular Oil Reflection
      const laneGrad = ctx.createLinearGradient(0, topL.y, 0, botL.y + 40);
      laneGrad.addColorStop(0, '#784418');
      laneGrad.addColorStop(0.45, '#B46F2D');
      laneGrad.addColorStop(1, '#8C521D');
      ctx.fillStyle = laneGrad;
      ctx.beginPath();
      ctx.moveTo(topL.x, topL.y);
      ctx.lineTo(topR.x, topR.y);
      ctx.lineTo(botR.x, botR.y + 40);
      ctx.lineTo(botL.x, botL.y + 40);
      ctx.closePath();
      ctx.fill();

      // Glossy center oil sheen
      const sheenGrad = ctx.createLinearGradient(0, topL.y, 0, botL.y);
      sheenGrad.addColorStop(0, 'rgba(254,240,138,0.28)');
      sheenGrad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
      sheenGrad.addColorStop(1, 'rgba(254,240,138,0.02)');
      ctx.fillStyle = sheenGrad;
      ctx.beginPath();
      ctx.moveTo(topL.x + 16, topL.y);
      ctx.lineTo(topR.x - 16, topR.y);
      ctx.lineTo(botR.x - 42, botR.y);
      ctx.lineTo(botL.x + 42, botL.y);
      ctx.closePath();
      ctx.fill();

      // Maple plank grain lines
      ctx.strokeStyle = 'rgba(54,24,6,0.22)';
      ctx.lineWidth = 1;
      for (let b = -4; b <= 4; b++) {
        const frac = b / 5;
        const pTop = projectLane(frac, 1);
        const pBot = projectLane(frac, 0);
        ctx.beginPath();
        ctx.moveTo(pTop.x, pTop.y);
        ctx.lineTo(pBot.x, pBot.y + 40);
        ctx.stroke();
      }

      // Neon Emerald Guard Strips
      ctx.save();
      ctx.shadowColor = '#10B981';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(topL.x, topL.y);
      ctx.lineTo(botL.x, botL.y + 40);
      ctx.moveTo(topR.x, topR.y);
      ctx.lineTo(botR.x, botR.y + 40);
      ctx.stroke();
      ctx.restore();

      // Targeting Chevron Arrows on Lane
      for (let a = -2; a <= 2; a++) {
        const ap = projectLane(a * 0.25, 0.28);
        ctx.fillStyle = 'rgba(253,224,71,0.75)';
        ctx.beginPath();
        ctx.moveTo(ap.x, ap.y - 7);
        ctx.lineTo(ap.x - 4.5, ap.y + 4);
        ctx.lineTo(ap.x + 4.5, ap.y + 4);
        ctx.closePath();
        ctx.fill();
      }

      // Foul Line
      const foulL = projectLane(-1, 0.08);
      const foulR = projectLane(1, 0.08);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(foulL.x, foulL.y);
      ctx.lineTo(foulR.x, foulR.y);
      ctx.stroke();

      // 4. Curved Hook Aim Trajectory Ribbon (when aiming)
      if (s.phase === 'playing' && !s.ball.rolling && s.settleTimer <= 0) {
        const swipeDx = s.aiming ? (s.aimCurX - s.aimStartX) / 145 : 0;
        const swipeDy = s.aiming ? Math.max(0, s.aimStartY - s.aimCurY) : 0;
        const powerRatio = s.aiming ? Math.min(1, swipeDy / 150) : 0.45;

        ctx.save();
        ctx.strokeStyle = s.aiming ? '#FDE047' : 'rgba(253,224,71,0.5)';
        ctx.lineWidth = s.aiming ? 3.2 : 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        let simX = s.ball.x;
        let simVx = swipeDx * 0.9;
        const simSpin = s.spinVal * 0.72;
        for (let step = 0; step <= 20; step++) {
          const z = 0.04 + (step / 20) * (0.42 + powerRatio * 0.46);
          if (z > 0.28) simVx += simSpin * 0.042;
          simX += simVx * 0.042;
          const pt = projectLane(Math.max(-1.05, Math.min(1.05, simX)), z);
          if (step === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.restore();

        // Live power gauge next to ball when swiping upward
        if (s.aiming && swipeDy > 14) {
          const bp = projectLane(s.ball.x, 0.04);
          const barH = 56;
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.beginPath();
          ctx.roundRect(bp.x + 32, bp.y - barH / 2, 10, barH, 5);
          ctx.fill();
          const fillH = barH * powerRatio;
          ctx.fillStyle = powerRatio > 0.75 ? '#FDE047' : '#34D399';
          ctx.beginPath();
          ctx.roundRect(bp.x + 32, bp.y + barH / 2 - fillH, 10, fillH, 5);
          ctx.fill();
        }
      }

      // 5. Render 10 Bowling Pins (back to front)
      const sortedPins = [...s.pins].sort((a, b) => b.z - a.z);
      for (const pin of sortedPins) {
        if (pin.z > 1.24 || Math.abs(pin.x) > 1.8) continue;
        const p = projectLane(pin.x, Math.min(1.06, pin.z));
        const ph = 38 * p.scale;
        const pw = 12.5 * p.scale;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(pin.tilt);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.ellipse(0, 2, pw * 0.9, pw * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        // Sculpted glossy ivory pin silhouette
        const pg = ctx.createLinearGradient(-pw / 2, -ph, pw / 2, 0);
        pg.addColorStop(0, '#FFFFFF');
        pg.addColorStop(0.65, '#F1F5F9');
        pg.addColorStop(1, '#CBD5E1');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(0, -ph * 0.34, pw * 0.56, ph * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, -ph * 0.8, pw * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-pw * 0.23, -ph * 0.75, pw * 0.46, ph * 0.26);

        // Twin ROAR Gold & Crimson Neck Stripes
        ctx.fillStyle = '#00552B';
        ctx.fillRect(-pw * 0.32, -ph * 0.65, pw * 0.64, Math.max(2, ph * 0.08));
        ctx.fillStyle = '#C6A667';
        ctx.fillRect(-pw * 0.32, -ph * 0.55, pw * 0.64, Math.max(1.5, ph * 0.06));
        ctx.restore();
      }

      // 6. Animated Pinsetter Sweep Bar between rolls
      if (s.sweepActive) {
        const sweepY = topL.y - 30 + Math.sin(s.sweepProgress * Math.PI) * 56;
        const barG = ctx.createLinearGradient(0, sweepY, 0, sweepY + 12);
        barG.addColorStop(0, '#1E293B');
        barG.addColorStop(0.5, '#C6A667');
        barG.addColorStop(1, '#0F172A');
        ctx.fillStyle = barG;
        ctx.fillRect(topL.x - 14, sweepY, topR.x - topL.x + 28, 12);
      }

      // 7. Rolling Motion Trail Ribbon behind Ball
      for (let i = 0; i < s.trail.length; i++) {
        const t = s.trail[i];
        const frac = (i + 1) / s.trail.length;
        const tp = projectLane(t.x, Math.min(1.04, t.z));
        ctx.fillStyle = `rgba(52, 211, 153, ${frac * 0.35})`;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y - 8 * tp.scale, 18 * tp.scale * frac, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. Glossy ROAR Emerald Bowling Ball
      const bp = projectLane(s.ball.x, Math.min(1.04, s.ball.z));
      const br = 24 * bp.scale;
      ctx.save();
      ctx.translate(bp.x, bp.y - br * 0.4);
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.beginPath();
      ctx.ellipse(0, br * 0.72, br * 0.92, br * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = '#10B981';
      ctx.shadowBlur = 16;
      const bg = ctx.createRadialGradient(-br * 0.32, -br * 0.34, br * 0.1, 0, 0, br);
      bg.addColorStop(0, '#6EE7B7');
      bg.addColorStop(0.45, '#00552B');
      bg.addColorStop(1, '#021A10');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Specular highlight & rotating finger holes
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(-br * 0.3, -br * 0.36, br * 0.26, br * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(s.ball.angle);
      ctx.fillStyle = '#FDE68A';
      for (const [hx, hy] of [[-br * 0.2, -br * 0.18], [br * 0.16, -br * 0.22], [0, br * 0.08]]) {
        ctx.beginPath();
        ctx.arc(hx, hy, Math.max(1.8, br * 0.11), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 9. Top-Right Mini 10-Pin Status HUD
      ctx.save();
      ctx.fillStyle = 'rgba(2,15,10,0.75)';
      ctx.strokeStyle = 'rgba(198,166,103,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(W - 64, 14, 52, 46, 8);
      ctx.fill();
      ctx.stroke();
      for (const pin of s.pins) {
        const mx = W - 38 + pin.x * 38;
        const my = 50 - (pin.z - 0.8) * 190;
        ctx.fillStyle = pin.standing ? '#FDE047' : 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.arc(mx, my, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 10. Shockwaves, Sparks & Impact Flash
      for (const sw of s.shockwaves) {
        const a = Math.max(0, sw.life / sw.maxLife);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3.5 * a;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (const sp of s.sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.shadowColor = sp.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (s.flash > 0.01) {
        ctx.fillStyle = `rgba(254,240,138,${s.flash})`;
        ctx.fillRect(0, 0, W, H);
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.ball.rolling || s.settleTimer > 0) return;
    const pt = toCanvasCoords(e);
    s.aiming = true;
    s.aimStartX = pt.x;
    s.aimStartY = pt.y;
    s.aimCurX = pt.x;
    s.aimCurY = pt.y;
    // Allow smoothly positioning ball horizontally if clicking near the bottom approach
    if (pt.y > H - 150) {
      s.ball.x = Math.max(-0.78, Math.min(0.78, (pt.x - W / 2) / 145));
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (!s.aiming) return;
    const pt = toCanvasCoords(e);
    s.aimCurX = pt.x;
    s.aimCurY = pt.y;
    // Before swiping upward, horizontal slide moves ball smoothly along foul line
    if (s.aimStartY - pt.y < 18) {
      s.ball.x = Math.max(-0.78, Math.min(0.78, (pt.x - W / 2) / 145));
    }
  };

  const handlePointerUp = () => {
    const s = stateRef.current;
    if (!s.aiming) return;
    s.aiming = false;
    const dy = s.aimStartY - s.aimCurY;
    const dx = s.aimCurX - s.aimStartX;
    if (dy > 26) {
      const power = 0.78 + Math.min(0.6, dy / 230);
      launchBall(dx / 150, power);
    }
  };

  const handleSpinChange = (val: number) => {
    setSpinVal(val);
    stateRef.current.spinVal = val;
  };

  const handleClaim = async (useExtra = false) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      const res = await onPlayReal(useExtra, score);
      if (res?.ok !== false) setClaimed(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Could not claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const toggleMute = () => {
    nextGenAudio.muted = !muted;
    setMuted(!muted);
  };

  const qualified = score >= minScoreToWin;

  return (
    <div className="relative flex flex-col items-center gap-3 w-full max-w-[430px] mx-auto select-none">
      <FireworksOverlay active={showFx} />

      {/* Scoreboard Frames */}
      <div className="w-full bg-[#041C12] border border-[#C6A667]/30 rounded-xl p-2 text-white space-y-1.5">
        <div className="grid grid-cols-5 gap-1">
          {frameLog.map((val, idx) => (
            <div
              key={idx}
              className={`rounded-md py-1 text-center border ${
                frameIdx === idx + 1 && phase === 'playing'
                  ? 'bg-[#C6A667]/25 border-[#FDE047]'
                  : 'bg-black/35 border-white/10'
              }`}
            >
              <div className="text-[9px] text-white/55 font-bold">F{idx + 1}</div>
              <div className="font-mono text-xs font-black text-[#FDE047]">{val}</div>
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between text-xs px-1">
          <span>
            {isVi ? `Lượt ${rollIdx}/2` : `Roll ${rollIdx}/2`} ·{' '}
            <strong className="text-[#FDE047] font-mono">{score} {isVi ? 'điểm' : 'pts'}</strong>
          </span>
          <span className="text-white/70">
            {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-[#C6A667] font-mono">{bestScore}</strong>
          </span>
        </div>
      </div>

      {/* Hook Spin Control + Quick Throw */}
      <div className="w-full flex items-center gap-2 bg-[#041C12] border border-white/10 rounded-xl px-2.5 py-1.5 text-white">
        <span className="text-[11px] font-bold text-[#C6A667] shrink-0">{isVi ? 'Độ xoáy:' : 'Hook:'}</span>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.1}
          value={spinVal}
          onChange={(e) => handleSpinChange(Number(e.target.value))}
          className="flex-1 accent-[#C6A667] cursor-pointer"
        />
        <span className="font-mono text-[11px] w-10 text-right tabular-nums">
          {spinVal === 0 ? '0' : spinVal > 0 ? `R+${spinVal.toFixed(1)}` : `L${spinVal.toFixed(1)}`}
        </span>
        <button
          type="button"
          onClick={() => launchBall(0, 1.15)}
          disabled={phase !== 'playing'}
          className="px-2.5 py-1 rounded-lg bg-[#C6A667] text-[#111111] text-[11px] font-black cursor-pointer disabled:opacity-40"
        >
          {isVi ? 'Ném nhanh' : 'Throw'}
        </button>
        <button
          type="button"
          onClick={toggleMute}
          aria-label="Toggle sound"
          className="p-1 rounded-lg bg-white/10 text-white/80 hover:text-white cursor-pointer"
        >
          {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* 3D Bowling Lane Canvas */}
      <div className="relative w-full aspect-[400/560] rounded-2xl overflow-hidden border-2 border-[#C6A667]/45 shadow-2xl bg-[#020A07]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block touch-none cursor-grab active:cursor-grabbing"
        />

        {banner && phase === 'playing' && (
          <div className="pointer-events-none absolute top-24 inset-x-0 flex justify-center">
            <div className="px-4 py-1.5 rounded-full bg-[#041C12]/90 border border-[#FDE047] text-[#FDE047] font-black text-sm shadow-xl animate-bounce">
              {banner}
            </div>
          </div>
        )}

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/82 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#C6A667] to-[#00552B] flex items-center justify-center shadow-lg mb-3">
              <Target className="w-7 h-7 text-white" />
            </div>
            <h3 className="text-xl font-black text-[#FDE68A]">ROAR NEON BOWLING 3D</h3>
            <p className="text-xs text-white/80 mt-2 max-w-[300px] leading-relaxed">
              {isVi
                ? `Trượt ngang để chỉnh vị trí bóng, kéo thanh Độ xoáy (Hook) rồi vuốt mạnh lên trên để ném Strike! Chơi 5 lượt đạt ${minScoreToWin} điểm để mở quà.`
                : `Slide horizontally to position, dial in Hook Spin, then swipe upward to bowl a Strike! Score ${minScoreToWin}+ pts across 5 frames for rewards.`}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="mt-5 px-6 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] text-[#111111] font-black text-sm inline-flex items-center gap-2 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'BẮT ĐẦU NÉM BOWLING' : 'START BOWLING'}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? 'HOÀN THÀNH 5 LƯỢT BOWLING!' : '5 FRAMES COMPLETED!'}
            </h4>
            <div className="mt-2 font-mono text-3xl font-black text-white tabular-nums">{score} {isVi ? 'điểm' : 'pts'}</div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi ? `Tuyệt vời! Bạn vượt mốc ${minScoreToWin} điểm!` : `Awesome! Cleared ${minScoreToWin} pts!`
                : isVi ? `Cần đạt ${minScoreToWin} điểm để nhận quà thật.` : `Score ${minScoreToWin}+ pts to claim a reward.`}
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
              {qualified && !isSignedIn && rewards.length > 0 && (
                <button
                  type="button"
                  onClick={() => onDemoResult(rewards[Math.floor(Math.random() * rewards.length)])}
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
    </div>
  );
};
