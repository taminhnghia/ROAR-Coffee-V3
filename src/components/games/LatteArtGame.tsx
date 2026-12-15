import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Download,
  Gift,
  Music,
  Play,
  RotateCcw,
  Share2,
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

interface LatteArtGameProps {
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

interface Pt {
  x: number;
  y: number;
}

interface PatternSpec {
  id: 'heart' | 'rosetta' | 'swan' | 'lion';
  nameVi: string;
  nameEn: string;
  difficultyVi: string;
  difficultyEn: string;
  bonusPts: number;
  tolerance: number;
  points: Pt[];
}

function samplePath(pts: Pt[], count = 72): Pt[] {
  if (pts.length < 2) return pts;
  const dists: number[] = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    dists.push(total);
  }
  const out: Pt[] = [];
  for (let s = 0; s < count; s++) {
    const target = (s / (count - 1)) * total;
    let idx = 0;
    while (idx < dists.length - 2 && dists[idx + 1] < target) idx++;
    const segLen = Math.max(0.0001, dists[idx + 1] - dists[idx]);
    const t = (target - dists[idx]) / segLen;
    out.push({
      x: pts[idx].x + (pts[idx + 1].x - pts[idx].x) * t,
      y: pts[idx].y + (pts[idx + 1].y - pts[idx].y) * t,
    });
  }
  return out;
}

function buildPatterns(): PatternSpec[] {
  // Normalized coordinates inside cup center (0.5, 0.5), radius ~0.36
  const heartRaw: Pt[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    heartRaw.push({ x: 0.5 + hx * 0.0155, y: 0.49 + hy * 0.0155 });
  }

  const rosettaRaw: Pt[] = [];
  // Stem + undulating leaf fronds
  for (let i = 0; i <= 44; i++) {
    const u = i / 44;
    const y = 0.77 - u * 0.54;
    const amp = Math.sin(u * Math.PI) * 0.19;
    const x = 0.5 + Math.sin(u * Math.PI * 7) * amp;
    rosettaRaw.push({ x, y });
  }
  rosettaRaw.push({ x: 0.5, y: 0.22 });
  rosettaRaw.push({ x: 0.5, y: 0.78 });

  const swanRaw: Pt[] = [
    { x: 0.32, y: 0.66 },
    { x: 0.42, y: 0.74 },
    { x: 0.58, y: 0.72 },
    { x: 0.69, y: 0.60 },
    { x: 0.64, y: 0.48 },
    { x: 0.50, y: 0.52 },
    { x: 0.41, y: 0.44 },
    { x: 0.40, y: 0.30 },
    { x: 0.49, y: 0.23 },
    { x: 0.57, y: 0.27 },
    { x: 0.55, y: 0.34 },
  ];

  const lionRaw: Pt[] = [];
  // ROAR Lion mane sunburst + crown
  const petals = 10;
  for (let i = 0; i <= petals * 4; i++) {
    const a = (i / (petals * 4)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.27 : 0.20;
    lionRaw.push({ x: 0.5 + Math.cos(a) * r, y: 0.5 + Math.sin(a) * r });
  }

  return [
    {
      id: 'heart',
      nameVi: 'Trái Tim Crema',
      nameEn: 'Classic Crema Heart',
      difficultyVi: 'Cơ bản',
      difficultyEn: 'Classic',
      bonusPts: 100,
      tolerance: 0.085,
      points: samplePath(heartRaw, 64),
    },
    {
      id: 'rosetta',
      nameVi: 'Lá Dương Xỉ Rosetta',
      nameEn: 'Rosetta Fern Leaf',
      difficultyVi: 'Barista',
      difficultyEn: 'Barista',
      bonusPts: 120,
      tolerance: 0.09,
      points: samplePath(rosettaRaw, 72),
    },
    {
      id: 'swan',
      nameVi: 'Thiên Nga Lụa',
      nameEn: 'Velvet Swan',
      difficultyVi: 'Nghệ nhân',
      difficultyEn: 'Artisan',
      bonusPts: 135,
      tolerance: 0.09,
      points: samplePath(swanRaw, 68),
    },
    {
      id: 'lion',
      nameVi: 'Bờm Sư Tử ROAR',
      nameEn: 'ROAR Lion Crest',
      difficultyVi: 'Master',
      difficultyEn: 'Master',
      bonusPts: 150,
      tolerance: 0.095,
      points: samplePath(lionRaw, 76),
    },
  ];
}

const GUEST_STORAGE_KEY = 'roar_latteart_best_v1';
const CANVAS_SIZE = 340;

function getLatteStageSpec(stage: number) {
  const cupsInStage = Math.min(5, 2 + Math.floor((stage + 1) / 2));
  const toleranceScale = Math.max(0.62, 1 - (stage - 1) * 0.06);
  const milkDrain = Math.min(0.95, 0.55 + (stage - 1) * 0.065);
  const minAvgAccuracy = Math.min(82, 50 + (stage - 1) * 4);
  return {
    cupsInStage,
    toleranceScale,
    milkDrain,
    minAvgAccuracy,
    noteVi: `${cupsInStage} tách · Chuẩn ≥${minAvgAccuracy}% · Nét x${toleranceScale.toFixed(2)}`,
    noteEn: `${cupsInStage} cups · Min ${minAvgAccuracy}% · ${Math.round(toleranceScale * 100)}% tolerance`,
  };
}

export const LatteArtGame: React.FC<LatteArtGameProps> = ({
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
  const minScore = Number(config?.min_score_to_win || 180);
  const extraCost = Number(config?.extra_play_cost_points || 20);
  const patterns = useMemo(() => buildPatterns(), []);

  const initialStage = Math.max(1, Number(savedProgress?.current_level || 1));
  const [stage, setStage] = useState(initialStage);
  const [maxStage, setMaxStage] = useState(Math.max(initialStage, Number(savedProgress?.max_level || 1)));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'cup_review' | 'stageclear' | 'ended'>('ready');
  const [cupIndex, setCupIndex] = useState(0);
  const [selectedPatternIdx, setSelectedPatternIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [lastStageAvg, setLastStageAvg] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    const remote = Number(savedProgress?.best_score || 0);
    try {
      const local = Number(localStorage.getItem(GUEST_STORAGE_KEY) || 0);
      return Math.max(remote, local);
    } catch {
      return remote;
    }
  });
  const [liveAccuracy, setLiveAccuracy] = useState(0);
  const [liveCoverage, setLiveCoverage] = useState(0);
  const [milkLeft, setMilkLeft] = useState(100);
  const [lastCupStats, setLastCupStats] = useState<{
    grade: 'S' | 'A' | 'B' | 'C';
    accuracy: number;
    cupScore: number;
    patternName: string;
  } | null>(null);
  const [muted, setMuted] = useState(gameSound.muted);
  const [lofiOn, setLofiOn] = useState(gameSound.lofiActive);
  const [submitting, setSubmitting] = useState(false);
  const [claimedThisRun, setClaimedThisRun] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Array<Array<{ x: number; y: number; r: number }>>>([]);
  const isPouringRef = useRef(false);
  const hitGuideRef = useRef<boolean[]>([]);
  const totalSamplesRef = useRef(0);
  const onPathSamplesRef = useRef(0);
  const lastSoundAtRef = useRef(0);
  const milkLeftRef = useRef(100);
  const stageAccSumRef = useRef(0);

  const stageSpec = getLatteStageSpec(stage);
  const currentPattern = patterns[selectedPatternIdx % patterns.length];

  useEffect(() => {
    if (savedProgress?.best_score && savedProgress.best_score > bestScore) {
      setBestScore(savedProgress.best_score);
    }
  }, [savedProgress, bestScore]);

  const drawCupCanvas = useCallback(
    (showGuide: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== CANVAS_SIZE * dpr || canvas.height !== CANVAS_SIZE * dpr) {
        canvas.width = CANVAS_SIZE * dpr;
        canvas.height = CANVAS_SIZE * dpr;
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      const cx = CANVAS_SIZE / 2;
      const cy = CANVAS_SIZE / 2;

      // Wooden cafe table subtle halo
      const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 175);
      bgGrad.addColorStop(0, '#1B3326');
      bgGrad.addColorStop(1, '#08150E');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      // Ceramic saucer shadow
      ctx.beginPath();
      ctx.arc(cx, cy + 5, 152, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fill();

      // Cup handle on right
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(cx + 122, cy - 20, 36, 40, 16);
      ctx.strokeStyle = '#EFE9DD';
      ctx.lineWidth = 11;
      ctx.stroke();
      ctx.restore();

      // Ceramic outer rim
      const rimGrad = ctx.createLinearGradient(cx - 140, cy - 140, cx + 140, cy + 140);
      rimGrad.addColorStop(0, '#FAF6EE');
      rimGrad.addColorStop(0.5, '#E4DAC9');
      rimGrad.addColorStop(1, '#B8AB94');
      ctx.beginPath();
      ctx.arc(cx, cy, 138, 0, Math.PI * 2);
      ctx.fillStyle = rimGrad;
      ctx.fill();

      // Gold accent inner lip
      ctx.beginPath();
      ctx.arc(cx, cy, 126, 0, Math.PI * 2);
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Rich Golden-Brown Espresso Crema surface
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 123, 0, Math.PI * 2);
      ctx.clip();

      const cremaGrad = ctx.createRadialGradient(cx - 24, cy - 28, 12, cx, cy, 130);
      cremaGrad.addColorStop(0, '#B9783B');
      cremaGrad.addColorStop(0.45, '#8B4F22');
      cremaGrad.addColorStop(0.85, '#592D12');
      cremaGrad.addColorStop(1, '#3B1C09');
      ctx.fillStyle = cremaGrad;
      ctx.fillRect(cx - 125, cy - 125, 250, 250);

      // Subtle espresso tiger-stripe rings
      ctx.strokeStyle = 'rgba(246, 206, 145, 0.14)';
      ctx.lineWidth = 2;
      for (let r = 34; r <= 108; r += 26) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Guide curve (dashed champagne glow)
      if (showGuide && currentPattern.points.length > 1) {
        ctx.save();
        ctx.beginPath();
        currentPattern.points.forEach((p, idx) => {
          const px = p.x * CANVAS_SIZE;
          const py = p.y * CANVAS_SIZE;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.strokeStyle = 'rgba(253, 230, 138, 0.42)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.setLineDash([7, 10]);
        ctx.stroke();

        // Highlight already-covered guide checkpoints
        currentPattern.points.forEach((p, idx) => {
          if (hitGuideRef.current[idx]) {
            ctx.beginPath();
            ctx.arc(p.x * CANVAS_SIZE, p.y * CANVAS_SIZE, 3.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(52, 211, 153, 0.8)';
            ctx.fill();
          }
        });
        ctx.restore();
      }

      // Render velvety milk microfoam strokes
      for (const stroke of strokesRef.current) {
        if (stroke.length === 0) continue;
        // Soft creamy outer halo
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < stroke.length; i++) {
          const pt = stroke[i];
          const foamGrad = ctx.createRadialGradient(pt.x, pt.y, pt.r * 0.15, pt.x, pt.y, pt.r * 1.25);
          foamGrad.addColorStop(0, 'rgba(255, 252, 245, 0.96)');
          foamGrad.addColorStop(0.68, 'rgba(247, 238, 222, 0.88)');
          foamGrad.addColorStop(1, 'rgba(218, 179, 126, 0)');
          ctx.fillStyle = foamGrad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * 1.25, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Glossy top-left studio highlight
      const glossGrad = ctx.createLinearGradient(cx - 100, cy - 110, cx + 20, cy + 10);
      glossGrad.addColorStop(0, 'rgba(255,255,255,0.13)');
      glossGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glossGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 122, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      ctx.restore();
    },
    [currentPattern]
  );

  useEffect(() => {
    drawCupCanvas(phase === 'playing');
  }, [drawCupCanvas, phase, selectedPatternIdx]);

  const resetCupBuffer = useCallback(
    (patternIdx: number) => {
      const pat = patterns[patternIdx % patterns.length];
      strokesRef.current = [];
      hitGuideRef.current = new Array(pat.points.length).fill(false);
      totalSamplesRef.current = 0;
      onPathSamplesRef.current = 0;
      milkLeftRef.current = 100;
      setMilkLeft(100);
      setLiveAccuracy(0);
      setLiveCoverage(0);
      setSelectedPatternIdx(patternIdx);
    },
    [patterns]
  );

  const startShift = useCallback(() => {
    setScore(0);
    setCupIndex(0);
    stageAccSumRef.current = 0;
    setClaimedThisRun(false);
    setShowFireworks(false);
    setLastCupStats(null);
    resetCupBuffer((stage - 1) % patterns.length);
    setPhase('playing');
    gameSound.tick();
  }, [patterns.length, resetCupBuffer, stage]);

  const computeMetrics = useCallback(() => {
    const totalPts = Math.max(1, hitGuideRef.current.length);
    const covered = hitGuideRef.current.filter(Boolean).length;
    const coveragePct = Math.round((covered / totalPts) * 100);
    const precisionPct =
      totalSamplesRef.current > 0
        ? Math.round((onPathSamplesRef.current / totalSamplesRef.current) * 100)
        : 0;
    const blended = Math.min(100, Math.round(coveragePct * 0.65 + precisionPct * 0.35));
    return { coveragePct, precisionPct, blended };
  }, []);

  const addFoamPoint = useCallback(
    (clientX: number, clientY: number) => {
      if (phase !== 'playing' || milkLeftRef.current <= 0) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * CANVAS_SIZE;
      const y = ((clientY - rect.top) / rect.height) * CANVAS_SIZE;

      // Restrict inside crema radius
      const dx = x - CANVAS_SIZE / 2;
      const dy = y - CANVAS_SIZE / 2;
      if (Math.hypot(dx, dy) > 116) return;

      const currentStroke = strokesRef.current[strokesRef.current.length - 1];
      if (!currentStroke) return;

      const prev = currentStroke[currentStroke.length - 1];
      if (prev && Math.hypot(x - prev.x, y - prev.y) < 3.2) return;

      const radius = 8.5 + Math.random() * 2.5;
      currentStroke.push({ x, y, r: radius });

      milkLeftRef.current = Math.max(0, milkLeftRef.current - stageSpec.milkDrain);
      setMilkLeft(Math.round(milkLeftRef.current));

      // Check proximity to guide points (tolerance tightens on higher stages)
      const nx = x / CANVAS_SIZE;
      const ny = y / CANVAS_SIZE;
      let nearest = Infinity;
      const pts = currentPattern.points;
      const effectiveTol = currentPattern.tolerance * stageSpec.toleranceScale;
      for (let i = 0; i < pts.length; i++) {
        const d = Math.hypot(nx - pts[i].x, ny - pts[i].y);
        if (d < nearest) nearest = d;
        if (d <= effectiveTol) {
          hitGuideRef.current[i] = true;
        }
      }
      totalSamplesRef.current += 1;
      if (nearest <= effectiveTol * 1.15) {
        onPathSamplesRef.current += 1;
      }

      const now = performance.now();
      if (now - lastSoundAtRef.current > 130) {
        lastSoundAtRef.current = now;
        gameSound.lattePour();
      }

      const { coveragePct, blended } = computeMetrics();
      setLiveCoverage(coveragePct);
      setLiveAccuracy(blended);
      drawCupCanvas(true);
    },
    [phase, currentPattern, stageSpec.milkDrain, stageSpec.toleranceScale, computeMetrics, drawCupCanvas]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isPouringRef.current = true;
    strokesRef.current.push([]);
    addFoamPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPouringRef.current || phase !== 'playing') return;
    addFoamPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    isPouringRef.current = false;
  };

  const finishCurrentCup = useCallback(() => {
    const { blended } = computeMetrics();
    const grade: 'S' | 'A' | 'B' | 'C' =
      blended >= 88 ? 'S' : blended >= 74 ? 'A' : blended >= 55 ? 'B' : 'C';
    const multiplier = grade === 'S' ? 1.25 : grade === 'A' ? 1.0 : grade === 'B' ? 0.75 : 0.45;
    const cupScore = Math.round(currentPattern.bonusPts * (blended / 100) * multiplier);
    const nextTotal = score + cupScore;
    stageAccSumRef.current += blended;
    setScore(nextTotal);
    setLastCupStats({
      grade,
      accuracy: blended,
      cupScore,
      patternName: isEn ? currentPattern.nameEn : currentPattern.nameVi,
    });
    drawCupCanvas(false);
    if (grade === 'S' || grade === 'A') {
      gameSound.baristaServe(grade === 'S' ? 2 : 1);
    } else {
      gameSound.match();
    }

    if (cupIndex + 1 >= stageSpec.cupsInStage) {
      const avgAcc = Math.round(stageAccSumRef.current / Math.max(1, stageSpec.cupsInStage));
      setLastStageAvg(avgAcc);
      const passedStage = avgAcc >= stageSpec.minAvgAccuracy;
      const stageBonus = passedStage ? 40 + stage * 20 : 0;
      const finalScore = nextTotal + stageBonus;
      setScore(finalScore);
      const updatedBest = Math.max(bestScore, finalScore);
      setBestScore(updatedBest);
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, String(updatedBest));
      } catch {
        // ignore
      }
      const nextMax = passedStage ? Math.max(maxStage, stage + 1) : maxStage;
      if (passedStage) setMaxStage(nextMax);
      onSaveProgress?.({
        currentLevel: passedStage ? stage + 1 : stage,
        maxLevel: nextMax,
        bestScore: updatedBest,
      });
      if (passedStage) {
        setShowFireworks(true);
        gameSound.victoryFanfare();
        setPhase('stageclear');
      } else {
        if (finalScore >= minScore) {
          setShowFireworks(true);
          gameSound.victoryFanfare();
        }
        setPhase('ended');
      }
    } else {
      setPhase('cup_review');
    }
  }, [computeMetrics, currentPattern, score, isEn, drawCupCanvas, cupIndex, stageSpec.cupsInStage, stageSpec.minAvgAccuracy, stage, maxStage, bestScore, onSaveProgress, minScore]);

  const startStageRun = useCallback(
    (targetStage: number, keepScore: boolean) => {
      setStage(targetStage);
      setMaxStage((m) => Math.max(m, targetStage));
      setCupIndex(0);
      stageAccSumRef.current = 0;
      if (!keepScore) {
        setScore(0);
        setClaimedThisRun(false);
      }
      setLastCupStats(null);
      setShowFireworks(false);
      resetCupBuffer((targetStage - 1) % patterns.length);
      setPhase('playing');
      gameSound.tick();
    },
    [patterns.length, resetCupBuffer]
  );

  const handleNextCup = () => {
    const nextIdx = cupIndex + 1;
    setCupIndex(nextIdx);
    resetCupBuffer((stage - 1 + nextIdx) % patterns.length);
    setPhase('playing');
    gameSound.tick();
  };

  const handleDownloadArtwork = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawCupCanvas(false);
    const link = document.createElement('a');
    link.download = `roar-latte-art-${currentPattern.id}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyArtScore = () => {
    const shareText = isEn
      ? `☕ I scored ${score} pts in ROAR Latte Art Studio! Try pouring yours: ${window.location.origin}/play/latte-art`
      : `☕ Mình vừa đạt ${score} điểm vẽ bọt sữa tại ROAR Latte Art Studio! Thử tay nghề ngay: ${window.location.origin}/play/latte-art`;
    navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleClaimReward = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setSubmitting(true);
    try {
      const res = await onPlayReal(useExtra, score);
      if (res?.won) {
        setClaimedThisRun(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoPlay = () => {
    if (rewards.length === 0) return;
    const pick = rewards[Math.floor(Math.random() * rewards.length)];
    onDemoResult(pick);
  };

  const reachedTarget = score >= minScore;

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#071A11] via-[#0B2217] to-[#050E0A] text-white border border-[#C6A667]/25 shadow-xl">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Top HUD */}
      <div className="px-4 py-3 border-b border-white/10 bg-black/30 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <AdaptiveLogo className="h-6 w-auto" />
          <div>
            <div className="text-xs font-bold tracking-wider uppercase text-[#C6A667]">
              ROAR Latte Art Studio
            </div>
            <div className="text-[11px] text-white/70">
              {isEn
                ? `Stage ${stage} · Cup ${Math.min(cupIndex + 1, stageSpec.cupsInStage)}/${stageSpec.cupsInStage} · Goal ${minScore} pts`
                : `Màn ${stage} · Tách ${Math.min(cupIndex + 1, stageSpec.cupsInStage)}/${stageSpec.cupsInStage} · Mốc quà ${minScore} điểm`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {reachedTarget && !claimedThisRun && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => (isSignedIn ? handleClaimReward(remainingFreeToday <= 0) : handleDemoPlay())}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#071A11] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{isEn ? 'Claim' : 'Nhận Quà'}</span>
            </button>
          )}
          <div className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-mono font-bold tabular-nums">
            <span className="text-[#C6A667] mr-1">{isEn ? 'PTS' : 'ĐIỂM'}</span>
            {score}
          </div>
          <button
            type="button"
            onClick={() => {
              const next = gameSound.toggleLofi();
              setLofiOn(next);
            }}
            className={`p-1.5 rounded-lg border text-xs cursor-pointer transition ${
              lofiOn
                ? 'bg-[#C6A667] text-[#111] border-[#C6A667]'
                : 'bg-white/10 text-white/80 border-white/15 hover:bg-white/20'
            }`}
            title="Lo-Fi Cafe"
          >
            <Music className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !muted;
              setMuted(gameSound.muted);
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Multi-Stage Campaign Progress */}
      <div className="px-4 pt-3">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={phase === 'stageclear' ? stageSpec.cupsInStage : cupIndex}
          progressTarget={stageSpec.cupsInStage}
          unitLabel={isEn ? 'cups' : 'tách'}
          challengeNote={isEn ? stageSpec.noteEn : stageSpec.noteVi}
          isVi={!isEn}
          disabledSwitch={phase === 'playing'}
          onSelectStage={(nextStage) => startStageRun(nextStage, false)}
        />
      </div>

      {/* Main Studio Stage */}
      <div className="p-4 sm:p-5 pt-1 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* Left: Interactive Ceramic Cup Canvas */}
        <div className="md:col-span-7 flex flex-col items-center">
          <div className="relative rounded-2xl p-2 bg-black/35 border border-[#C6A667]/25 shadow-inner">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ width: CANVAS_SIZE, height: CANVAS_SIZE, maxWidth: '100%', touchAction: 'none' }}
              className="rounded-xl cursor-crosshair block"
            />
            {phase === 'ready' && (
              <div className="absolute inset-0 rounded-2xl bg-black/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center space-y-3">
                <Sparkles className="w-9 h-9 text-[#C6A667]" />
                <h3 className="text-lg font-bold text-white">
                  {isEn ? 'Pour Silky Microfoam' : 'Rót Bọt Sữa Nghệ Thuật'}
                </h3>
                <p className="text-xs text-white/80 max-w-[260px] leading-relaxed">
                  {isEn
                    ? 'Hold & drag across the golden crema following the glowing guide line. Complete 3 cups to unlock ROAR gifts!'
                    : 'Giữ và kéo ngón tay (hoặc chuột) theo đường nét phát sáng trên nền Crema vàng óng. Hoàn thành 3 tách để săn quà!'}
                </p>
                <button
                  type="button"
                  onClick={startShift}
                  className="px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d4b679] text-[#111111] font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{isEn ? 'Start Pouring' : 'Bắt Đầu Rót Sữa'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Live Precision & Milk Pitcher Gauges */}
          {phase === 'playing' && (
            <div className="w-full max-w-[340px] mt-3 grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center justify-between text-[11px] text-white/70">
                  <span>{isEn ? 'Art Accuracy' : 'Độ chuẩn nét'}</span>
                  <span className="font-mono font-bold text-emerald-300">{liveAccuracy}%</span>
                </div>
                <div className="h-1.5 mt-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#C6A667] to-emerald-400 transition-all"
                    style={{ width: `${liveAccuracy}%` }}
                  />
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="flex items-center justify-between text-[11px] text-white/70">
                  <span>{isEn ? 'Milk Pitcher' : 'Sữa trong ca'}</span>
                  <span className="font-mono font-bold text-[#FDE68A]">{milkLeft}%</span>
                </div>
                <div className="h-1.5 mt-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#FAF6EE] transition-all"
                    style={{ width: `${milkLeft}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Pattern Selector & Controls */}
        <div className="md:col-span-5 space-y-3.5">
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#C6A667]">
                {isEn ? 'Current Order' : 'Mẫu Latte Yêu Cầu'}
              </span>
              <span className="text-[11px] font-semibold text-emerald-300">
                {isEn ? currentPattern.difficultyEn : currentPattern.difficultyVi} · +{currentPattern.bonusPts}
              </span>
            </div>
            <div className="text-base font-bold text-white">
              {isEn ? currentPattern.nameEn : currentPattern.nameVi}
            </div>
            <p className="text-xs text-white/70">
              {isEn
                ? `Path covered: ${liveCoverage}%. Trace smoothly and click Finish Cup when happy with your pour.`
                : `Độ phủ nét: ${liveCoverage}%. Kéo thật đều tay rồi bấm "Hoàn thành tách" để chấm điểm S/A/B.`}
            </p>
          </div>

          {/* Quick pattern switcher */}
          <div className="grid grid-cols-2 gap-2">
            {patterns.map((p, idx) => {
              const active = idx === selectedPatternIdx;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={phase === 'ended'}
                  onClick={() => {
                    resetCupBuffer(idx);
                    if (phase === 'ready') setPhase('playing');
                  }}
                  className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-[#00552B] border-[#C6A667] text-white'
                      : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                  }`}
                >
                  <div className="text-xs font-bold truncate">{isEn ? p.nameEn : p.nameVi}</div>
                  <div className="text-[10px] text-[#C6A667] mt-0.5">
                    {isEn ? p.difficultyEn : p.difficultyVi}
                  </div>
                </button>
              );
            })}
          </div>

          {phase === 'playing' && (
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => resetCupBuffer(selectedPatternIdx)}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEn ? 'Repour' : 'Rót lại'}</span>
              </button>
              <button
                type="button"
                disabled={liveCoverage < 10}
                onClick={finishCurrentCup}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d6b676] disabled:opacity-45 text-[#111111] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{isEn ? 'Serve & Grade Cup' : 'Chấm Điểm Tách Này'}</span>
              </button>
            </div>
          )}

          {phase === 'cup_review' && lastCupStats && (
            <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-400/40 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-emerald-300 font-semibold">{lastCupStats.patternName}</div>
                  <div className="text-lg font-black text-white">
                    {isEn ? `Rank ${lastCupStats.grade}` : `Xếp hạng ${lastCupStats.grade}`} · +{lastCupStats.cupScore} {isEn ? 'pts' : 'điểm'}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-[#C6A667] text-[#111111] font-black text-xl flex items-center justify-center">
                  {lastCupStats.grade}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadArtwork}
                  className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Save PNG' : 'Lưu Ảnh'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextCup}
                  className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#071A11] font-extrabold text-xs cursor-pointer"
                >
                  {isEn ? `Next Cup (${cupIndex + 2}/${stageSpec.cupsInStage}) →` : `Tách Tiếp Theo (${cupIndex + 2}/${stageSpec.cupsInStage}) →`}
                </button>
              </div>
            </div>
          )}

          <div className="text-[11px] text-white/55 flex items-center justify-between pt-1 border-t border-white/10">
            <span>{isEn ? 'Personal Best' : 'Kỷ lục cá nhân'}</span>
            <span className="font-mono font-bold text-[#C6A667]">{Math.max(bestScore, score)} pts</span>
          </div>
        </div>
      </div>

      {/* Shift Complete Modal */}
      {phase === 'ended' && (
        <div className="absolute inset-0 z-30 bg-black/84 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center space-y-4">
          <Trophy className="w-11 h-11 text-[#FDE047]" />
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#C6A667]">
              {isEn ? 'Latte Art Showcase Complete!' : 'Hoàn Thành 3 Tách Latte Art!'}
            </div>
            <div className="text-3xl font-black text-white mt-1 tabular-nums">{score}</div>
            <div className="text-xs text-white/75 mt-1">
              {isEn ? `Best ${Math.max(bestScore, score)} · Last Rank ${lastCupStats?.grade || 'A'}` : `Kỷ lục ${Math.max(bestScore, score)} · Hạng tách cuối ${lastCupStats?.grade || 'A'}`}
            </div>
          </div>

          <div className="w-full max-w-[280px] space-y-2">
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
                  ? `Score ${minScore}+ pts across 3 cups to unlock real ROAR gifts!`
                  : `Đạt từ ${minScore} điểm qua 3 tách để mở khóa quà tặng ROAR nhé!`}
              </p>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadArtwork}
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isEn ? 'Save Cup' : 'Lưu Ảnh'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyArtScore}
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{copiedShare ? (isEn ? 'Copied!' : 'Đã chép!') : (isEn ? 'Share' : 'Khoe Điểm')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={startShift}
              className="w-full py-2.5 px-4 rounded-xl bg-white text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Pour New Set' : 'Vẽ Bộ Tách Mới'}</span>
            </button>
          </div>
        </div>
      )}
      {/* Stage Clear Celebration */}
      {phase === 'stageclear' && (
        <StageClearModal
          stage={stage}
          score={score}
          stars={lastStageAvg >= 84 ? 3 : lastStageAvg >= 68 ? 2 : 1}
          bonusText={`+${40 + stage * 20}đ · TB ${lastStageAvg}%`}
          nextPreview={isEn ? getLatteStageSpec(stage + 1).noteEn : getLatteStageSpec(stage + 1).noteVi}
          isVi={!isEn}
          onNextStage={() => startStageRun(stage + 1, true)}
          onReplayStage={() => startStageRun(stage, false)}
        />
      )}
    </div>
  );
};
