import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  Gift,
  Layers,
  Music,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

interface PhinStackGameProps {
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

interface TierBlock {
  x: number;
  w: number;
  tier: number;
  color: string;
  rimColor: string;
  perfect?: boolean;
}

interface FallingSlice {
  x: number;
  y: number;
  w: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  color: string;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const W = 360;
const H = 480;
const BLOCK_H = 26;
const BASE_W = 164;
const GUEST_STORAGE_KEY = 'roar_phinstack_best_v1';

interface StackStageSpec {
  targetTiers: number;
  baseWidth: number;
  baseSpeed: number;
  speedStep: number;
  perfectTol: number;
  noteVi: string;
  noteEn: string;
}

function getStackStageSpec(stage: number): StackStageSpec {
  const s = Math.max(1, stage);
  return {
    targetTiers: 8 + (s - 1) * 3,
    baseWidth: Math.max(96, BASE_W - (s - 1) * 7),
    baseSpeed: Math.min(295, 148 + (s - 1) * 20),
    speedStep: 7 + s * 1.1,
    perfectTol: Math.max(3.8, 6.8 - (s - 1) * 0.3),
    noteVi: s >= 4 ? 'Bệ hẹp · Trượt siêu nhanh' : s >= 2 ? 'Tầng cao hơn · Nhanh hơn' : 'Khởi động xếp phin',
    noteEn: s >= 4 ? 'Narrow base · High speed' : s >= 2 ? 'Taller tower · Faster' : 'Tower warm-up',
  };
}

const TIER_PALETTE: Array<[string, string]> = [
  ['#00552B', '#C6A667'],
  ['#1A4731', '#E2C686'],
  ['#5C341A', '#E8B878'],
  ['#7C4520', '#FDE68A'],
  ['#2B4D38', '#C6A667'],
  ['#9E682B', '#FEF3C7'],
];

export const PhinStackGame: React.FC<PhinStackGameProps> = ({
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
  const isEn = lang === 'en';
  const minScore = Number(config?.min_score_to_win || 160);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const initialStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState(initialStage);
  const [maxStage, setMaxStage] = useState(Math.max(initialStage, Number(savedProgress?.max_level || 1)));
  const [stageClearBonus, setStageClearBonus] = useState(0);
  const [stageClearStars, setStageClearStars] = useState<1 | 2 | 3>(3);

  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'ended'>('ready');
  const [score, setScore] = useState(0);
  const [heightTiers, setHeightTiers] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bannerMsg, setBannerMsg] = useState('');
  const [bestScore, setBestScore] = useState<number>(() => {
    const remote = Number(savedProgress?.best_score || 0);
    try {
      return Math.max(remote, Number(localStorage.getItem(GUEST_STORAGE_KEY) || 0));
    } catch {
      return remote;
    }
  });
  const [muted, setMuted] = useState(gameSound.muted);
  const [lofiOn, setLofiOn] = useState(gameSound.lofiActive);
  const [submitting, setSubmitting] = useState(false);
  const [claimedThisRun, setClaimedThisRun] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const phaseRef = useRef<'ready' | 'playing' | 'stageclear' | 'ended'>('ready');
  const stageRef = useRef(initialStage);
  const maxStageRef = useRef(Math.max(initialStage, Number(savedProgress?.max_level || 1)));
  const perfectCountRef = useRef(0);

  const stackRef = useRef<TierBlock[]>([]);
  const movingRef = useRef<{ x: number; w: number; dir: number; speed: number; tier: number }>({
    x: 98,
    w: BASE_W,
    dir: 1,
    speed: 145,
    tier: 1,
  });
  const slicesRef = useRef<FallingSlice[]>([]);
  const sparksRef = useRef<Spark[]>([]);
  const cameraYRef = useRef(0);
  const targetCameraYRef = useRef(0);
  const scoreRef = useRef(0);
  const streakRef = useRef(0);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const drawScene = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== W * dpr || canvas.height !== H * dpr) {
      canvas.width = W * dpr;
      canvas.height = H * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Altitude-shifting highland sky gradient
    const progress = Math.min(1, stackRef.current.length / 26);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (progress < 0.5) {
      sky.addColorStop(0, '#072215');
      sky.addColorStop(1, '#123A26');
    } else {
      sky.addColorStop(0, '#090F1E');
      sky.addColorStop(0.6, '#1E2D24');
      sky.addColorStop(1, '#3B2614');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Subtle stars at high altitude
    if (progress > 0.35) {
      ctx.fillStyle = `rgba(253, 230, 138, ${Math.min(0.6, (progress - 0.35) * 0.9)})`;
      for (let i = 0; i < 18; i++) {
        const sx = (i * 73 + 29) % W;
        const sy = ((i * 47 + 19) % 210);
        ctx.fillRect(sx, sy, 2, 2);
      }
    }

    const baseGroundY = H - 56;
    const camY = cameraYRef.current;

    // Ground marble table
    const tableY = baseGroundY + camY;
    if (tableY < H + 40) {
      ctx.fillStyle = '#1B140E';
      ctx.fillRect(0, tableY, W, H - tableY + 40);
      ctx.fillStyle = '#C6A667';
      ctx.fillRect(0, tableY, W, 2);
    }

    // Stacked Phin blocks
    for (const blk of stackRef.current) {
      const y = baseGroundY - (blk.tier + 1) * BLOCK_H + camY;
      if (y > H + 40 || y < -50) continue;

      const grad = ctx.createLinearGradient(blk.x, y, blk.x + blk.w, y);
      grad.addColorStop(0, blk.color);
      grad.addColorStop(0.5, blk.perfect ? '#D4AF37' : blk.color);
      grad.addColorStop(1, '#091810');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(blk.x, y + 1, blk.w, BLOCK_H - 2, 5);
      ctx.fill();

      // Golden Phin rim highlight
      ctx.fillStyle = blk.rimColor;
      ctx.fillRect(blk.x + 3, y + 2, Math.max(0, blk.w - 6), 3);

      // Subtle phin steam dots
      if (blk.w >= 44) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        const midX = blk.x + blk.w / 2;
        ctx.fillRect(midX - 10, y + 12, 4, 3);
        ctx.fillRect(midX - 2, y + 12, 4, 3);
        ctx.fillRect(midX + 6, y + 12, 4, 3);
      }
    }

    // Active swinging block
    if (phaseRef.current === 'playing') {
      const mv = movingRef.current;
      const y = baseGroundY - (mv.tier + 1) * BLOCK_H + camY;
      const [col, rim] = TIER_PALETTE[mv.tier % TIER_PALETTE.length];
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(mv.x, y + 1, mv.w, BLOCK_H - 2, 5);
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = rim;
      ctx.fillRect(mv.x + 4, y + 2, Math.max(0, mv.w - 8), 3);
    }

    // Falling overhang slices
    for (const sl of slicesRef.current) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sl.alpha);
      ctx.translate(sl.x + sl.w / 2, sl.y + BLOCK_H / 2 + camY);
      ctx.rotate(sl.rot);
      ctx.fillStyle = sl.color;
      ctx.fillRect(-sl.w / 2, -BLOCK_H / 2, sl.w, BLOCK_H - 2);
      ctx.restore();
    }

    // Golden Crema Sparks
    for (const sp of sparksRef.current) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y + camY, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startLoop = useCallback(() => {
    stopLoop();
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      if (phaseRef.current === 'playing') {
        const mv = movingRef.current;
        mv.x += mv.dir * mv.speed * dt;
        if (mv.x <= 12) {
          mv.x = 12;
          mv.dir = 1;
        } else if (mv.x + mv.w >= W - 12) {
          mv.x = W - 12 - mv.w;
          mv.dir = -1;
        }
      }

      // Smooth camera follow
      cameraYRef.current += (targetCameraYRef.current - cameraYRef.current) * Math.min(1, dt * 7);

      // Update slices
      slicesRef.current = slicesRef.current
        .map((s) => ({
          ...s,
          x: s.x + s.vx * dt,
          y: s.y + s.vy * dt,
          vy: s.vy + 680 * dt,
          rot: s.rot + s.vrot * dt,
          alpha: s.alpha - dt * 1.1,
        }))
        .filter((s) => s.alpha > 0);

      // Update sparks
      sparksRef.current = sparksRef.current
        .map((sp) => ({
          ...sp,
          x: sp.x + sp.vx * dt,
          y: sp.y + sp.vy * dt,
          vy: sp.vy + 240 * dt,
          life: sp.life - dt * 1.6,
        }))
        .filter((sp) => sp.life > 0);

      drawScene();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [drawScene, stopLoop]);

  const startStage = useCallback((targetStage: number, keepScore: boolean) => {
    const safeStage = Math.max(1, targetStage);
    const spec = getStackStageSpec(safeStage);
    stageRef.current = safeStage;
    setStage(safeStage);
    const base: TierBlock = {
      x: (W - spec.baseWidth) / 2,
      w: spec.baseWidth,
      tier: 0,
      color: '#00552B',
      rimColor: '#C6A667',
    };
    stackRef.current = [base];
    movingRef.current = { x: 20, w: spec.baseWidth, dir: 1, speed: spec.baseSpeed, tier: 1 };
    slicesRef.current = [];
    sparksRef.current = [];
    cameraYRef.current = 0;
    targetCameraYRef.current = 0;
    perfectCountRef.current = 0;
    streakRef.current = 0;
    if (!keepScore) {
      scoreRef.current = 0;
      setScore(0);
      setClaimedThisRun(false);
    }
    setHeightTiers(0);
    setStreak(0);
    setBannerMsg('');
    setShowFireworks(false);
    setPhase('playing');
    phaseRef.current = 'playing';
    gameSound.tick();
    startLoop();
  }, [startLoop]);

  const startGame = useCallback(() => {
    startStage(stageRef.current, false);
  }, [startStage]);

  const endGame = useCallback(() => {
    setPhase('ended');
    phaseRef.current = 'ended';
    const finalScore = scoreRef.current;
    const nextBest = Math.max(bestScore, finalScore);
    setBestScore(nextBest);
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, String(nextBest));
    } catch {
      // ignore
    }
    onSaveProgress?.({
      currentLevel: stageRef.current,
      maxLevel: maxStageRef.current,
      bestScore: nextBest,
    });
    if (finalScore >= minScore) {
      setShowFireworks(true);
      gameSound.victoryFanfare();
    } else {
      gameSound.gameOver();
    }
  }, [bestScore, minScore, onSaveProgress]);

  const dropBlock = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const prev = stackRef.current[stackRef.current.length - 1];
    const mv = movingRef.current;
    const [col, rim] = TIER_PALETTE[mv.tier % TIER_PALETTE.length];
    const delta = mv.x - prev.x;
    const blockY = H - 56 - (mv.tier + 1) * BLOCK_H;

    // Missed completely
    if (Math.abs(delta) >= mv.w) {
      slicesRef.current.push({
        x: mv.x,
        y: blockY,
        w: mv.w,
        vx: delta > 0 ? 50 : -50,
        vy: -30,
        rot: 0,
        vrot: delta > 0 ? 2.5 : -2.5,
        color: col,
        alpha: 1,
      });
      endGame();
      return;
    }

    const spec = getStackStageSpec(stageRef.current);

    let placedX = mv.x;
    let placedW = mv.w;
    let isPerfect = false;

    if (Math.abs(delta) <= spec.perfectTol) {
      // Snap cleanly!
      placedX = prev.x;
      placedW = prev.w;
      isPerfect = true;
      streakRef.current += 1;
      perfectCountRef.current += 1;
      setStreak(streakRef.current);

      // Golden Crema Expansion on 5x streak!
      if (streakRef.current >= 5 && placedW < spec.baseWidth) {
        const bonusW = Math.min(spec.baseWidth - placedW, 18);
        placedW += bonusW;
        placedX = Math.max(18, Math.min(W - 18 - placedW, placedX - bonusW / 2));
        setBannerMsg(isEn ? 'GOLDEN CREMA EXPAND! ✨' : 'GOLDEN CREMA MỞ RỘNG THÁP! ✨');
      } else {
        setBannerMsg(isEn ? `PERFECT x${streakRef.current}!` : `CHUẨN PERFECT x${streakRef.current}!`);
      }

      const ptsGain = 18 + Math.min(streakRef.current, 6) * 5;
      scoreRef.current += ptsGain;
      gameSound.stackPerfect(streakRef.current);

      for (let i = 0; i < 14; i++) {
        sparksRef.current.push({
          x: placedX + Math.random() * placedW,
          y: blockY + BLOCK_H / 2,
          vx: (Math.random() - 0.5) * 180,
          vy: -60 - Math.random() * 140,
          life: 1,
          color: i % 2 === 0 ? '#FDE68A' : '#34D399',
        });
      }
    } else {
      // Slice overhang
      streakRef.current = 0;
      setStreak(0);
      setBannerMsg('');
      const overlapStart = Math.max(prev.x, mv.x);
      const overlapEnd = Math.min(prev.x + prev.w, mv.x + mv.w);
      placedX = overlapStart;
      placedW = overlapEnd - overlapStart;

      const cutW = mv.w - placedW;
      const cutX = delta > 0 ? overlapEnd : mv.x;
      slicesRef.current.push({
        x: cutX,
        y: blockY,
        w: cutW,
        vx: delta > 0 ? 75 : -75,
        vy: -20,
        rot: 0,
        vrot: delta > 0 ? 3.2 : -3.2,
        color: col,
        alpha: 1,
      });

      scoreRef.current += 10;
      gameSound.stackLand();
    }

    stackRef.current.push({
      x: placedX,
      w: placedW,
      tier: mv.tier,
      color: col,
      rimColor: rim,
      perfect: isPerfect,
    });

    const newHeight = stackRef.current.length - 1;
    setHeightTiers(newHeight);
    setScore(scoreRef.current);

    if (newHeight > 8) {
      targetCameraYRef.current = (newHeight - 8) * BLOCK_H;
    }

    // Check stage completion!
    if (newHeight >= spec.targetTiers) {
      const curStage = stageRef.current;
      const bonus = curStage * 80 + perfectCountRef.current * 10;
      scoreRef.current += bonus;
      const finalScore = scoreRef.current;
      setScore(finalScore);
      setStageClearBonus(bonus);
      const ratio = perfectCountRef.current / Math.max(1, spec.targetTiers);
      setStageClearStars(ratio >= 0.45 ? 3 : ratio >= 0.2 ? 2 : 1);
      const nextMax = Math.max(maxStageRef.current, curStage + 1);
      maxStageRef.current = nextMax;
      setMaxStage(nextMax);
      const nextBest = Math.max(bestScore, finalScore);
      setBestScore(nextBest);
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, String(nextBest));
      } catch {
        // ignore
      }
      onSaveProgress?.({
        currentLevel: curStage + 1,
        maxLevel: nextMax,
        bestScore: nextBest,
      });
      phaseRef.current = 'stageclear';
      setPhase('stageclear');
      setShowFireworks(true);
      gameSound.victoryFanfare();
      return;
    }

    const nextTier = mv.tier + 1;
    const nextSpeed = Math.min(390, spec.baseSpeed + nextTier * spec.speedStep);
    const startLeft = nextTier % 2 === 0;
    movingRef.current = {
      x: startLeft ? 16 : W - 16 - placedW,
      w: placedW,
      dir: startLeft ? 1 : -1,
      speed: nextSpeed,
      tier: nextTier,
    };
  }, [bestScore, endGame, isEn, onSaveProgress]);

  useEffect(() => {
    drawScene();
    return () => stopLoop();
  }, [drawScene, stopLoop]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowDown') {
        if (phaseRef.current === 'playing') {
          e.preventDefault();
          dropBlock();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dropBlock]);

  const handleClaimReward = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setSubmitting(true);
    try {
      const res = await onPlayReal(useExtra, score);
      if (res?.won) setClaimedThisRun(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoPlay = () => {
    if (rewards.length === 0) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
  };

  const reachedTarget = score >= minScore;
  const stageSpec = getStackStageSpec(stage);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#071A11] to-[#040D09] text-white border border-[#C6A667]/25 shadow-xl">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Top HUD */}
      <div className="px-4 py-3 border-b border-white/10 bg-black/30 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <AdaptiveLogo className="h-6 w-auto" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#C6A667]">
              Phin Stack Tower
            </div>
            <div className="text-[11px] text-white/70">
              {isEn ? `Tiers: ${heightTiers} · Target ${minScore} pts` : `Tầng phin: ${heightTiers} · Mốc quà ${minScore} điểm`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-mono font-bold tabular-nums">
            <span className="text-[#C6A667] mr-1">{isEn ? 'PTS' : 'ĐIỂM'}</span>
            {score}
          </div>
          {streak > 0 && (
            <div className="px-2 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-bold">
              🔥 x{streak}
            </div>
          )}
          <button
            type="button"
            onClick={() => setLofiOn(gameSound.toggleLofi())}
            className={`p-1.5 rounded-lg border cursor-pointer ${
              lofiOn ? 'bg-[#C6A667] text-[#111] border-[#C6A667]' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !muted;
              setMuted(gameSound.muted);
            }}
            className="p-1.5 rounded-lg bg-white/10 border border-white/15 text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Stage Progress Bar */}
      <div className="px-4 pt-3 max-w-[392px] mx-auto">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={heightTiers}
          progressTarget={stageSpec.targetTiers}
          unitLabel={isEn ? 'tiers' : 'tầng'}
          challengeNote={isEn ? stageSpec.noteEn : stageSpec.noteVi}
          isVi={!isEn}
          disabledSwitch={phase === 'playing'}
          onSelectStage={(next) => {
            setStage(next);
            stageRef.current = next;
            setHeightTiers(0);
            setPhase('ready');
            phaseRef.current = 'ready';
          }}
        />
      </div>

      {/* Interactive Canvas */}
      <div className="px-4 pb-4 flex flex-col items-center">
        <div className="relative rounded-2xl overflow-hidden border border-[#C6A667]/25 shadow-2xl">
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              e.preventDefault();
              if (phase === 'playing') dropBlock();
            }}
            style={{ width: W, height: H, maxWidth: '100%', touchAction: 'manipulation' }}
            className="block cursor-pointer select-none"
          />

          {bannerMsg && phase === 'playing' && (
            <div className="absolute top-3 inset-x-0 flex justify-center pointer-events-none">
              <span className="px-3 py-1 rounded-full bg-black/65 border border-[#FDE68A]/50 text-[#FDE68A] text-xs font-extrabold tracking-wide">
                {bannerMsg}
              </span>
            </div>
          )}

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center space-y-3.5">
              <Layers className="w-10 h-10 text-[#C6A667]" />
              <h3 className="text-xl font-black text-white">
                {isEn ? `Stage ${stage} · Stack ${stageSpec.targetTiers} Tiers` : `Màn ${stage} · Xếp Đủ ${stageSpec.targetTiers} Tầng Phin`}
              </h3>
              <p className="text-xs text-white/80 max-w-[260px] leading-relaxed">
                {isEn
                  ? 'Tap (or Space) right as the sliding Phin aligns. Higher stages shrink the base & speed up the slider!'
                  : 'Chạm (hoặc phím Space) đúng lúc tầng phin khớp nhau. Màn càng cao bệ phin càng hẹp và trượt càng nhanh!'}
              </p>
              <button
                type="button"
                onClick={startGame}
                className="px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8ba7c] text-[#111111] font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isEn ? `Start Stage ${stage}` : `Bắt Đầu Màn ${stage}`}</span>
              </button>
            </div>
          )}
        </div>

        <div className="w-full max-w-[360px] mt-3 flex items-center justify-between text-xs text-white/65">
          <span className="inline-flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
            {isEn ? 'Tap canvas or Space to drop' : 'Chạm khung hình hoặc Space để thả'}
          </span>
          <span className="font-mono font-bold text-[#C6A667]">
            {isEn ? 'Best' : 'Kỷ lục'}: {Math.max(bestScore, score)}
          </span>
        </div>
      </div>

      {/* Stage Clear Celebration */}
      {phase === 'stageclear' && (
        <StageClearModal
          stage={stage}
          score={score}
          stars={stageClearStars}
          bonusText={`+${stageClearBonus} pts`}
          nextPreview={
            isEn
              ? `${getStackStageSpec(stage + 1).targetTiers} tiers · ${getStackStageSpec(stage + 1).noteEn}`
              : `${getStackStageSpec(stage + 1).targetTiers} tầng · ${getStackStageSpec(stage + 1).noteVi}`
          }
          isVi={!isEn}
          onNextStage={() => startStage(stage + 1, true)}
          onReplayStage={() => startStage(stage, false)}
        />
      )}

      {/* Ended Overlay */}
      {phase === 'ended' && (
        <div className="absolute inset-0 z-30 bg-black/82 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center space-y-4">
          <Trophy className="w-11 h-11 text-[#FDE047]" />
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#C6A667]">
              {isEn ? 'Tower Complete!' : 'Tháp Phin Hoàn Thành!'}
            </div>
            <div className="text-3xl font-black text-white mt-1 tabular-nums">{score}</div>
            <div className="text-xs text-white/75 mt-1">
              {isEn
                ? `${heightTiers} Tiers Stacked · Best ${Math.max(bestScore, score)}`
                : `Đạt ${heightTiers} tầng phin · Kỷ lục ${Math.max(bestScore, score)}`}
            </div>
          </div>

          <div className="w-full max-w-[270px] space-y-2">
            {reachedTarget && !claimedThisRun ? (
              <>
                {isSignedIn ? (
                  remainingFreeToday > 0 ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleClaimReward(false)}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#0B1F14] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>
                        {submitting
                          ? isEn ? 'Claiming...' : 'Đang nhận...'
                          : isEn ? `Claim Free Reward (${remainingFreeToday})` : `Nhận Quà Miễn Phí (${remainingFreeToday})`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting || userPoints < extraCost}
                      onClick={() => handleClaimReward(true)}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Coins className="w-4 h-4" />
                      <span>{isEn ? `Use ${extraCost} pts to Claim` : `Đổi ${extraCost} điểm Nhận Quà`}</span>
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={onRequireLogin}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] text-[#111111] font-extrabold text-xs cursor-pointer"
                  >
                    {isEn ? 'Sign In to Claim Gift' : 'Đăng Nhập Nhận Quà'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemoPlay}
                  className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                >
                  {isEn ? 'Preview Reward Draw' : 'Xem Thử Quà'}
                </button>
              </>
            ) : !reachedTarget ? (
              <p className="text-xs text-amber-200/85">
                {isEn
                  ? `Reach ${minScore} points to unlock real ROAR gifts!`
                  : `Cần đạt ${minScore} điểm để mở khóa nhận quà ROAR nhé!`}
              </p>
            ) : null}

            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 px-4 rounded-xl bg-white text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Stack Again' : 'Xếp Tháp Mới'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
