import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, Gift, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarDartMasterGameProps {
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

type DifficultyKey = 'easy' | 'normal' | 'pro' | 'master';

const DIFF_SPECS: Record<DifficultyKey, { labelVi: string; labelEn: string; speed: number; sway: number; bullAssist: number; scoreMult: number }> = {
  easy: { labelVi: 'Dễ · Nhập Môn', labelEn: 'Easy', speed: 0.72, sway: 0, bullAssist: 16, scoreMult: 1.0 },
  normal: { labelVi: 'Thường', labelEn: 'Normal', speed: 1.05, sway: 8, bullAssist: 7, scoreMult: 1.25 },
  pro: { labelVi: 'Cao Thủ', labelEn: 'Pro', speed: 1.38, sway: 16, bullAssist: 0, scoreMult: 1.55 },
  master: { labelVi: 'Đại Sư', labelEn: 'Master', speed: 1.72, sway: 24, bullAssist: 0, scoreMult: 1.9 },
};

const STAGES = [
  { stage: 1, titleVi: 'Khởi Động Pub ROAR', titleEn: 'ROAR Pub Warmup', target: 120, darts: 9 },
  { stage: 2, titleVi: 'Vòng Loại 201', titleEn: '201 Qualifier', target: 201, darts: 9 },
  { stage: 3, titleVi: 'Bán Kết 301 Hoàng Gia', titleEn: 'Royal 301 Semi', target: 301, darts: 12 },
  { stage: 4, titleVi: 'Chung Kết 501', titleEn: '501 Championship', target: 501, darts: 15 },
  { stage: 5, titleVi: 'Siêu Cúp Bullseye Blitz', titleEn: 'Bullseye Blitz', target: 650, darts: 15 },
];

// Official clockwise dartboard sector numbers starting from top (12 o'clock)
const SECTOR_NUMS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

const W = 480;
const H = 480;
const CX = W / 2;
const CY = H / 2;
const BOARD_R = 178;

interface StuckDart {
  x: number;
  y: number;
  pts: number;
  label: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

function evaluateDartHit(x: number, y: number): { pts: number; mult: number; label: string; isBull: boolean } {
  const dx = x - CX;
  const dy = y - CY;
  const dist = Math.hypot(dx, dy);

  if (dist <= 13) return { pts: 50, mult: 3, label: 'BULLSEYE 50!', isBull: true };
  if (dist <= 28) return { pts: 25, mult: 2, label: 'OUTER BULL 25', isBull: true };
  if (dist > BOARD_R) return { pts: 0, mult: 0, label: 'MISS', isBull: false };

  // Angle from 12 o'clock clockwise
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (deg < 0) deg += 360;
  const sectorIdx = Math.floor(((deg + 9) % 360) / 18);
  const baseVal = SECTOR_NUMS[sectorIdx];

  // Triple ring: 0.56..0.64 R | Double ring: 0.91..1.0 R
  if (dist >= BOARD_R * 0.54 && dist <= BOARD_R * 0.65) {
    return { pts: baseVal * 3, mult: 3, label: `T${baseVal} (${baseVal * 3})`, isBull: false };
  }
  if (dist >= BOARD_R * 0.89 && dist <= BOARD_R) {
    return { pts: baseVal * 2, mult: 2, label: `D${baseVal} (${baseVal * 2})`, isBull: false };
  }
  return { pts: baseVal, mult: 1, label: `${baseVal}`, isBull: false };
}

export const RoarDartMasterGame: React.FC<RoarDartMasterGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 280);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyKey>('easy');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const [stageIdx, setStageIdx] = useState(0);
  const [stageScore, setStageScore] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [dartsLeft, setDartsLeft] = useState(STAGES[0].darts);
  const [aimStep, setAimStep] = useState<'x' | 'y' | 'flying'>('x');
  const [banner, setBanner] = useState('');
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
  const diffRef = useRef(DIFF_SPECS[difficulty]);
  diffRef.current = DIFF_SPECS[difficulty];

  const simRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'stageclear' | 'gameover',
    stageIdx: 0,
    stageScore: 0,
    totalScore: 0,
    dartsLeft: STAGES[0].darts,
    aimStep: 'x' as 'x' | 'y' | 'flying',
    sweepT: 0,
    cursorX: CX,
    cursorY: CY,
    lockedX: CX,
    // Flying dart animation
    flightT: 0,
    targetX: CX,
    targetY: CY,
    stuckDarts: [] as StuckDart[],
    sparks: [] as Spark[],
    roundPtsSum: 0,
    roundDartCount: 0,
  });

  const startStage = useCallback(
    (idx: number, resetTotal: boolean, chosenDiff?: DifficultyKey) => {
      if (chosenDiff) {
        setDifficulty(chosenDiff);
        diffRef.current = DIFF_SPECS[chosenDiff];
      }
      const st = STAGES[idx] || STAGES[0];
      const s = simRef.current;
      s.phase = 'playing';
      s.stageIdx = idx;
      s.stageScore = 0;
      if (resetTotal) {
        s.totalScore = 0;
        setTotalScore(0);
      }
      s.dartsLeft = st.darts;
      s.aimStep = 'x';
      s.sweepT = 0;
      s.stuckDarts = [];
      s.sparks = [];
      s.roundPtsSum = 0;
      s.roundDartCount = 0;

      setStageIdx(idx);
      setStageScore(0);
      setDartsLeft(st.darts);
      setAimStep('x');
      setPhase('playing');
      setBanner('');
      setShowFx(false);
      setClaimed(false);
      setClaimError('');

      stereoArcadeAudio.unlock();
      stereoArcadeAudio.uiClick();
      stereoArcadeAudio.startBgm(bgmTrack);
    },
    [bgmTrack],
  );

  const triggerAction = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'playing') return;

    if (s.aimStep === 'x') {
      s.lockedX = s.cursorX;
      s.aimStep = 'y';
      s.sweepT = 0;
      setAimStep('y');
      stereoArcadeAudio.uiClick();
      return;
    }

    if (s.aimStep === 'y') {
      const spec = diffRef.current;
      let tx = s.lockedX + (Math.random() - 0.5) * spec.sway;
      let ty = s.cursorY + (Math.random() - 0.5) * spec.sway;
      // Gentle Bullseye / T20 assist on Easy so newcomers hit exhilarating shots!
      if (spec.bullAssist > 0 && Math.hypot(tx - CX, ty - CY) < 28 + spec.bullAssist) {
        tx = CX + (tx - CX) * 0.45;
        ty = CY + (ty - CY) * 0.45;
      }
      s.targetX = tx;
      s.targetY = ty;
      s.aimStep = 'flying';
      s.flightT = 0;
      setAimStep('flying');
      const pan = Math.max(-0.85, Math.min(0.85, ((tx - CX) / BOARD_R) * 0.8));
      stereoArcadeAudio.dartThrow(pan);
    }
  }, []);

  // Keyboard spacebar support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        if (simRef.current.phase === 'playing') {
          e.preventDefault();
          triggerAction();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [triggerAction]);

  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

  // 60fps Dartboard Render & Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTs) / 1000);
      lastTs = now;

      const s = simRef.current;
      const spec = diffRef.current;
      const stageSpeedBoost = 1 + s.stageIdx * 0.12;

      if (s.phase === 'playing') {
        if (s.aimStep === 'x') {
          s.sweepT += dt * 1.9 * spec.speed * stageSpeedBoost;
          s.cursorX = CX + Math.sin(s.sweepT) * (BOARD_R * 0.92);
          s.cursorY = CY;
        } else if (s.aimStep === 'y') {
          s.sweepT += dt * 2.05 * spec.speed * stageSpeedBoost;
          s.cursorX = s.lockedX;
          s.cursorY = CY + Math.sin(s.sweepT) * (BOARD_R * 0.92);
        } else if (s.aimStep === 'flying') {
          s.flightT = Math.min(1, s.flightT + dt * 3.8);
          if (s.flightT >= 1) {
            const hit = evaluateDartHit(s.targetX, s.targetY);
            const scaledPts = Math.round(hit.pts * spec.scoreMult);
            s.stuckDarts.push({ x: s.targetX, y: s.targetY, pts: hit.pts, label: hit.label });
            if (s.stuckDarts.length > 6) s.stuckDarts.shift();

            s.stageScore += hit.pts;
            s.totalScore += scaledPts;
            s.dartsLeft -= 1;
            s.roundPtsSum += hit.pts;
            s.roundDartCount += 1;

            setStageScore(s.stageScore);
            setTotalScore(s.totalScore);
            setDartsLeft(s.dartsLeft);

            const pan = Math.max(-0.85, Math.min(0.85, ((s.targetX - CX) / BOARD_R) * 0.85));
            if (hit.isBull) {
              stereoArcadeAudio.dartBullseye();
            } else if (hit.pts > 0) {
              stereoArcadeAudio.dartStick(pan, hit.mult);
            } else {
              stereoArcadeAudio.dartBust();
            }

            // Sparks
            const spColor = hit.isBull ? '#FDE047' : hit.mult === 3 ? '#4ADE80' : hit.mult === 2 ? '#FB7185' : '#C6A667';
            for (let i = 0; i < (hit.isBull ? 26 : hit.mult >= 2 ? 16 : 8); i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 60 + Math.random() * 170;
              s.sparks.push({
                x: s.targetX,
                y: s.targetY,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                life: 0.45 + Math.random() * 0.35,
                color: spColor,
                size: 2 + Math.random() * 3.5,
              });
            }

            if (s.roundDartCount === 3) {
              if (s.roundPtsSum >= 120) {
                setBanner(`🔥 ${s.roundPtsSum} TON SERIES! (${hit.label})`);
              } else {
                setBanner(hit.label);
              }
              s.roundPtsSum = 0;
              s.roundDartCount = 0;
            } else {
              setBanner(hit.label);
            }

            // Stage completion check
            const st = STAGES[s.stageIdx] || STAGES[0];
            if (s.stageScore >= st.target) {
              const clearBonus = Math.round((80 + s.dartsLeft * 25) * spec.scoreMult);
              s.totalScore += clearBonus;
              setTotalScore(s.totalScore);
              const nextBest = Math.max(bestRef.current, s.totalScore);
              setBestScore(nextBest);
              onSaveRef.current?.({
                currentLevel: s.stageIdx + 1,
                maxLevel: Math.max(Number(savedProgress?.max_level || 1), s.stageIdx + 2),
                bestScore: nextBest,
              });
              stereoArcadeAudio.victoryFanfare();
              setShowFx(true);
              if (s.stageIdx + 1 < STAGES.length) {
                s.phase = 'stageclear';
                setPhase('stageclear');
              } else {
                s.phase = 'gameover';
                setPhase('gameover');
                stereoArcadeAudio.stopBgm();
              }
            } else if (s.dartsLeft <= 0) {
              s.phase = 'gameover';
              setPhase('gameover');
              stereoArcadeAudio.stopBgm();
              const nextBest = Math.max(bestRef.current, s.totalScore);
              setBestScore(nextBest);
              onSaveRef.current?.({
                currentLevel: s.stageIdx + 1,
                maxLevel: Math.max(Number(savedProgress?.max_level || 1), s.stageIdx + 1),
                bestScore: nextBest,
              });
              if (s.totalScore >= minScoreToWin) {
                stereoArcadeAudio.victoryFanfare();
                setShowFx(true);
              } else {
                stereoArcadeAudio.gameOverTone();
              }
            } else {
              s.aimStep = 'x';
              s.sweepT = 0;
              setAimStep('x');
            }
          }
        }
      }

      for (const sp of s.sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
      }
      s.sparks = s.sparks.filter((sp) => sp.life > 0);

      // ===== RENDER LUXURY ROAR PUB DARTBOARD =====
      const wood = ctx.createRadialGradient(CX, CY, 40, CX, CY, 310);
      wood.addColorStop(0, '#2A180D');
      wood.addColorStop(0.65, '#160C07');
      wood.addColorStop(1, '#0A0503');
      ctx.fillStyle = wood;
      ctx.fillRect(0, 0, W, H);

      // Outer mahogany & brass bezel
      ctx.beginPath();
      ctx.arc(CX, CY, BOARD_R + 34, 0, Math.PI * 2);
      ctx.fillStyle = '#0D1310';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#C6A667';
      ctx.stroke();

      // 20 Precision Sectors
      for (let i = 0; i < 20; i++) {
        const startAng = ((i * 18 - 99) * Math.PI) / 180;
        const endAng = (((i + 1) * 18 - 99) * Math.PI) / 180;
        const isEven = i % 2 === 0;

        // Base single wedge
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.arc(CX, CY, BOARD_R, startAng, endAng);
        ctx.closePath();
        ctx.fillStyle = isEven ? '#0E1411' : '#F4EBD6';
        ctx.fill();

        // Double ring (outer)
        ctx.beginPath();
        ctx.arc(CX, CY, BOARD_R, startAng, endAng);
        ctx.arc(CX, CY, BOARD_R * 0.89, endAng, startAng, true);
        ctx.closePath();
        ctx.fillStyle = isEven ? '#DC2626' : '#00552B';
        ctx.fill();

        // Triple ring (inner)
        ctx.beginPath();
        ctx.arc(CX, CY, BOARD_R * 0.65, startAng, endAng);
        ctx.arc(CX, CY, BOARD_R * 0.54, endAng, startAng, true);
        ctx.closePath();
        ctx.fillStyle = isEven ? '#DC2626' : '#00552B';
        ctx.fill();

        // Radial metallic wire
        ctx.strokeStyle = 'rgba(212, 184, 120, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(CX, CY);
        ctx.lineTo(CX + Math.cos(startAng) * BOARD_R, CY + Math.sin(startAng) * BOARD_R);
        ctx.stroke();

        // Sector Number around brass ring
        const midAng = (startAng + endAng) / 2;
        const numR = BOARD_R + 18;
        ctx.fillStyle = SECTOR_NUMS[i] === 20 ? '#FDE047' : '#F5E7C6';
        ctx.font = '800 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(SECTOR_NUMS[i]), CX + Math.cos(midAng) * numR, CY + Math.sin(midAng) * numR);
      }

      // Concentric wire rings
      [BOARD_R, BOARD_R * 0.89, BOARD_R * 0.65, BOARD_R * 0.54].forEach((r) => {
        ctx.beginPath();
        ctx.arc(CX, CY, r, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(212, 184, 120, 0.6)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });

      // Outer Bull (25) & Inner Bullseye (50)
      ctx.beginPath();
      ctx.arc(CX, CY, 28, 0, Math.PI * 2);
      ctx.fillStyle = '#006B37';
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(CX, CY, 13, 0, Math.PI * 2);
      ctx.fillStyle = '#DC2626';
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Stuck Darts
      for (const d of s.stuckDarts) {
        ctx.save();
        ctx.translate(d.x, d.y);
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(4, 5, 6, 3, 0.4, 0, Math.PI * 2);
        ctx.fill();
        // Steel pin + Brass flight
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDE047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(14, -18);
        ctx.stroke();
        // Flight fins
        ctx.fillStyle = '#C6A667';
        ctx.beginPath();
        ctx.moveTo(10, -13);
        ctx.lineTo(22, -16);
        ctx.lineTo(17, -26);
        ctx.lineTo(9, -19);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Dual-axis Aiming Crosshair
      if (s.phase === 'playing' && s.aimStep !== 'flying') {
        ctx.save();
        ctx.strokeStyle = s.aimStep === 'x' ? 'rgba(253, 224, 71, 0.85)' : 'rgba(74, 222, 128, 0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        // Vertical line
        ctx.beginPath();
        ctx.moveTo(s.cursorX, CY - BOARD_R - 8);
        ctx.lineTo(s.cursorX, CY + BOARD_R + 8);
        ctx.stroke();

        // Horizontal line (active during step 'y')
        if (s.aimStep === 'y') {
          ctx.beginPath();
          ctx.moveTo(CX - BOARD_R - 8, s.cursorY);
          ctx.lineTo(CX + BOARD_R + 8, s.cursorY);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Glowing reticle center
        ctx.beginPath();
        ctx.arc(s.cursorX, s.cursorY, 11, 0, Math.PI * 2);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.fill();
        ctx.restore();
      }

      // Flying Dart 3D Zoom-In
      if (s.phase === 'playing' && s.aimStep === 'flying') {
        const u = s.flightT;
        const fx = CX + (s.targetX - CX) * u;
        const fy = H + 30 + (s.targetY - (H + 30)) * u - Math.sin(u * Math.PI) * 70;
        const scale = 2.4 - u * 1.45;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(scale, scale);
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(6, 10);
        ctx.lineTo(0, 6);
        ctx.lineTo(-6, 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Sparks
      for (const sp of s.sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [minScoreToWin, savedProgress?.max_level]);

  const currentStage = STAGES[stageIdx] || STAGES[0];
  const qualified = totalScore >= minScoreToWin;

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      await onPlayReal(useExtra, totalScore);
      setClaimed(true);
      setShowFx(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này' : 'Could not claim reward'));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="w-full max-w-[680px] mx-auto flex flex-col items-center gap-2.5 select-none">
      <StereoBgmBar
        isVi={isVi}
        track={bgmTrack}
        muted={muted}
        onSelectTrack={(t) => {
          setBgmTrack(t);
          if (simRef.current.phase === 'playing') stereoArcadeAudio.startBgm(t);
        }}
        onToggleMute={() => {
          const next = !stereoArcadeAudio.isMuted();
          stereoArcadeAudio.setMuted(next);
          setMuted(next);
        }}
      />

      {/* HUD Strip */}
      <div className="w-full grid grid-cols-4 gap-1.5 sm:gap-2">
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Mục tiêu Màn' : 'Stage Goal'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-emerald-300 tabular-nums">
            {stageScore}/{currentStage.target}
          </div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Tổng Điểm' : 'Total Pts'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-[#FDE68A] tabular-nums">{totalScore}</div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Phi Tiêu Còn' : 'Darts Left'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-amber-300 tabular-nums">🎯 {dartsLeft}</div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Vòng / Kỷ lục' : 'Stage / Best'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-white tabular-nums">
            M{stageIdx + 1} · {Math.max(bestScore, totalScore)}
          </div>
        </div>
      </div>

      {/* Main Dartboard Stage */}
      <div className="relative w-full rounded-2xl overflow-hidden border-2 border-[#C6A667]/40 bg-[#0A0503] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={() => triggerAction()}
          className="w-full h-auto max-h-[68dvh] object-contain block touch-none cursor-crosshair mx-auto"
        />

        {showFx && <FireworksOverlay active={showFx} />}

        {banner && phase === 'playing' && (
          <div className="pointer-events-none absolute top-3 inset-x-4 flex justify-center">
            <div className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs sm:text-sm shadow-xl">
              {banner}
            </div>
          </div>
        )}

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6 text-center text-white">
            <div className="text-3xl mb-1.5">🎯 👑 🏆</div>
            <h3 className="text-xl sm:text-2xl font-black text-[#FDE68A]">
              {isVi ? 'ROAR DART MASTER 501 · PHI TIÊU HOÀNG GIA' : 'ROAR DART MASTER 501'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md mt-1.5">
              {isVi
                ? 'Chạm lần 1 để khóa trục Ngang, chạm lần 2 để khóa trục Dọc & phóng phi tiêu! Ngắm hồng tâm 50đ hoặc vòng Triple x3 để vượt 5 vòng đấu.'
                : 'Tap once to lock Horizontal aim, tap again to lock Vertical & throw! Hit 50pt Bullseye or Triple x3 rings across 5 stages.'}
            </p>

            <div className="mt-4 w-full max-w-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C6A667] mb-1.5">
                {isVi ? 'Chọn cấp độ (Mặc định: Dễ)' : 'Select Difficulty (Default: Easy)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(Object.keys(DIFF_SPECS) as DifficultyKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDifficulty(key)}
                    className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                      difficulty === key
                        ? 'bg-[#C6A667] text-[#081A10] border-[#FDE68A]'
                        : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    {isVi ? DIFF_SPECS[key].labelVi : DIFF_SPECS[key].labelEn}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => startStage(0, true)}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'BẮT ĐẦU PHÓNG PHI TIÊU' : 'START THROWING'}
            </button>
          </div>
        )}

        {/* Stage Clear Overlay */}
        {phase === 'stageclear' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className="w-12 h-12 text-[#FDE047] mb-2" />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? `VƯỢT MÀN ${stageIdx + 1}: ${currentStage.titleVi.toUpperCase()}!` : `STAGE ${stageIdx + 1} CLEARED!`}
            </h4>
            <p className="text-sm text-emerald-300 font-bold mt-1">
              {totalScore} {isVi ? 'điểm tổng' : 'total pts'} · +{dartsLeft * 25} {isVi ? 'thưởng tiêu dư' : 'spare darts bonus'}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => startStage(stageIdx + 1, false)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                {isVi ? `Tiếp Màn ${stageIdx + 2}: ${STAGES[stageIdx + 1].titleVi}` : `Next Stage ${stageIdx + 2}`}
              </button>
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  {isVi ? 'Nhận Quà Ngay' : 'Claim Prize'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Game Over Overlay */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {stageIdx === STAGES.length - 1 && stageScore >= currentStage.target
                ? isVi ? 'HUYỀN THOẠI PHI TIÊU ROAR!' : 'ROAR DART LEGEND!'
                : isVi ? 'HẾT LƯỢT PHI TIÊU' : 'OUT OF DARTS'}
            </h4>
            <div className="mt-1.5 font-mono text-3xl font-black text-white tabular-nums">
              {totalScore} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {qualified
                ? isVi ? 'Thành tích xuất sắc · Mở quà ROAR ngay!' : 'Qualified to claim a real ROAR reward!'
                : isVi ? `Cần tối thiểu ${minScoreToWin} điểm để nhận quà.` : `Reach at least ${minScoreToWin} pts to claim.`}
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
                      : isVi ? `Đổi ${extraCost} điểm` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={() => rewards.length && onDemoResult(rewards[0])}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
              <button
                type="button"
                onClick={() => startStage(0, true)}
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

      {/* Big Tactile Throw Trigger Button */}
      <button
        type="button"
        disabled={phase !== 'playing' || aimStep === 'flying'}
        onClick={triggerAction}
        className={`w-full py-3.5 rounded-xl font-black text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-40 shadow-lg ${
          aimStep === 'x'
            ? 'bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10]'
            : 'bg-gradient-to-r from-emerald-500 to-emerald-400 text-[#04180E]'
        }`}
      >
        <Crosshair className="w-4 h-4" />
        {aimStep === 'x'
          ? isVi ? 'BƯỚC 1: CHẠM KHÓA TRỤC NGANG (SPACE)' : 'STEP 1: LOCK HORIZONTAL (SPACE)'
          : aimStep === 'y'
            ? isVi ? 'BƯỚC 2: CHẠM PHÓNG PHI TIÊU!' : 'STEP 2: LOCK VERTICAL & THROW!'
            : isVi ? 'ĐANG PHÓNG...' : 'FLYING...'}
      </button>
    </div>
  );
};
