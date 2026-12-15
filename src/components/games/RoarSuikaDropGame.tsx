import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Play, RotateCcw, Sparkles, Trophy, Wand2 } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarSuikaDropGameProps {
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

interface DifficultySpec {
  key: DifficultyKey;
  labelVi: string;
  labelEn: string;
  jarMargin: number;
  gravity: number;
  overflowGraceSec: number;
  scoreMult: number;
  maxSpawnTier: number;
  shakeCharges: number;
}

const DIFFICULTIES: Record<DifficultyKey, DifficultySpec> = {
  easy: {
    key: 'easy',
    labelVi: 'Dễ · Nhập Môn',
    labelEn: 'Easy · Relaxed',
    jarMargin: 24,
    gravity: 1080,
    overflowGraceSec: 4.5,
    scoreMult: 1.0,
    maxSpawnTier: 3,
    shakeCharges: 3,
  },
  normal: {
    key: 'normal',
    labelVi: 'Thường',
    labelEn: 'Normal',
    jarMargin: 44,
    gravity: 1260,
    overflowGraceSec: 3.0,
    scoreMult: 1.25,
    maxSpawnTier: 4,
    shakeCharges: 2,
  },
  pro: {
    key: 'pro',
    labelVi: 'Cao Thủ',
    labelEn: 'Pro',
    jarMargin: 58,
    gravity: 1380,
    overflowGraceSec: 2.3,
    scoreMult: 1.5,
    maxSpawnTier: 4,
    shakeCharges: 1,
  },
  master: {
    key: 'master',
    labelVi: 'Đại Sư',
    labelEn: 'Master',
    jarMargin: 70,
    gravity: 1520,
    overflowGraceSec: 1.7,
    scoreMult: 1.85,
    maxSpawnTier: 5,
    shakeCharges: 1,
  },
};

const STAGE_TARGETS = [260, 720, 1500, 2600, 4200, 6500];

interface NutTier {
  id: number;
  r: number;
  points: number;
  nameVi: string;
  nameEn: string;
  shortVi: string;
  c1: string;
  c2: string;
  rim: string;
  accent: string;
  emoji: string;
}

const NUT_TIERS: NutTier[] = [
  { id: 0, r: 17, points: 10, nameVi: 'Hạt Bí Xanh', nameEn: 'Pumpkin Seed', shortVi: 'Bí', c1: '#4ADE80', c2: '#15803D', rim: '#BBF7D0', accent: '#14532D', emoji: '🌱' },
  { id: 1, r: 22, points: 22, nameVi: 'Hạnh Nhân', nameEn: 'Almond', shortVi: 'H.Nhân', c1: '#FBBF24', c2: '#92400E', rim: '#FDE68A', accent: '#78350F', emoji: '🥜' },
  { id: 2, r: 28, points: 45, nameVi: 'Điều Rang Muối', nameEn: 'Salted Cashew', shortVi: 'Điều', c1: '#FDBA74', c2: '#C2410C', rim: '#FFEDD5', accent: '#7C2D12', emoji: '🥐' },
  { id: 3, r: 34, points: 80, nameVi: 'Mắc Ca Tây Nguyên', nameEn: 'Macadamia', shortVi: 'Mắc Ca', c1: '#FEF3C7', c2: '#B45309', rim: '#FFFBEB', accent: '#78350F', emoji: '⚪' },
  { id: 4, r: 41, points: 130, nameVi: 'Óc Chó Ruby', nameEn: 'Ruby Walnut', shortVi: 'Óc Chó', c1: '#FB7185', c2: '#881337', rim: '#FFE4E6', accent: '#4C0519', emoji: '🌰' },
  { id: 5, r: 49, points: 210, nameVi: 'Trái Cacao Đắk Lắk', nameEn: 'Cacao Pod', shortVi: 'Cacao', c1: '#D97706', c2: '#451A03', rim: '#FDE68A', accent: '#291002', emoji: '🍫' },
  { id: 6, r: 58, points: 340, nameVi: 'Quả Cà Phê Đỏ', nameEn: 'Coffee Cherry', shortVi: 'Cherry', c1: '#EF4444', c2: '#7F1D1D', rim: '#FECACA', accent: '#450A0A', emoji: '🍒' },
  { id: 7, r: 68, points: 520, nameVi: 'Ly Espresso Vàng', nameEn: 'Golden Espresso', shortVi: 'Espresso', c1: '#FDE047', c2: '#A16207', rim: '#FEF9C3', accent: '#422006', emoji: '☕' },
  { id: 8, r: 80, points: 900, nameVi: 'Trống Rang Hoàng Kim', nameEn: 'Imperial Roaster', shortVi: 'ROAR', c1: '#C6A667', c2: '#00552B', rim: '#FEF08A', accent: '#042214', emoji: '👑' },
];

const W = 460;
const H = 600;
const JAR_TOP = 112;
const JAR_BOTTOM = 576;
const DANGER_Y = 148;

interface Body {
  id: number;
  tier: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  age: number;
  scalePop: number;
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

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  scale: number;
}

export const RoarSuikaDropGame: React.FC<RoarSuikaDropGameProps> = ({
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
  const minScoreToWin = Number(config?.min_score_to_win || 350);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyKey>('easy');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [stage, setStage] = useState(1);
  const [combo, setCombo] = useState(0);
  const [highestTier, setHighestTier] = useState(0);
  const [nextTiers, setNextTiers] = useState<[number, number]>([0, 1]);
  const [shakeLeft, setShakeLeft] = useState(DIFFICULTIES.easy.shakeCharges);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('tropical');
  const [muted, setMuted] = useState(() => stereoArcadeAudio.isMuted());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);
  const [stageBanner, setStageBanner] = useState('');

  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;
  const diffRef = useRef(DIFFICULTIES[difficulty]);
  diffRef.current = DIFFICULTIES[difficulty];

  const simRef = useRef({
    phase: 'ready' as 'ready' | 'playing' | 'gameover',
    nextBodyId: 1,
    bodies: [] as Body[],
    sparks: [] as Spark[],
    floats: [] as FloatText[],
    aimX: W / 2,
    currentTier: 0,
    queue: [1, 0] as [number, number],
    dropCooldown: 0,
    score: 0,
    stage: 1,
    combo: 0,
    comboTimer: 0,
    highestTier: 0,
    dangerTimer: 0,
    feverTimer: 0,
    shakeOffset: 0,
    shakeRemaining: 3,
    isPointerDown: false,
  });

  const pickRandomTier = useCallback((maxTier: number) => {
    // Weighted towards lower tiers so merges stay lively and strategic
    const weights = [34, 28, 20, 12, 6, 3].slice(0, maxTier + 1);
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  }, []);

  const syncMusic = useCallback((track: BgmTrackId) => {
    setBgmTrack(track);
    if (simRef.current.phase === 'playing') {
      stereoArcadeAudio.startBgm(track);
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !stereoArcadeAudio.isMuted();
    stereoArcadeAudio.setMuted(next);
    setMuted(next);
  }, []);

  const startGame = useCallback(
    (chosenDiff?: DifficultyKey) => {
      const activeKey = chosenDiff || difficulty;
      const spec = DIFFICULTIES[activeKey];
      diffRef.current = spec;
      if (chosenDiff) setDifficulty(chosenDiff);

      const first = pickRandomTier(Math.min(2, spec.maxSpawnTier));
      const q1 = pickRandomTier(Math.min(2, spec.maxSpawnTier));
      const q2 = pickRandomTier(spec.maxSpawnTier);

      const s = simRef.current;
      s.phase = 'playing';
      s.nextBodyId = 1;
      s.bodies = [];
      s.sparks = [];
      s.floats = [];
      s.aimX = W / 2;
      s.currentTier = first;
      s.queue = [q1, q2];
      s.dropCooldown = 0.15;
      s.score = 0;
      s.stage = 1;
      s.combo = 0;
      s.comboTimer = 0;
      s.highestTier = first;
      s.dangerTimer = 0;
      s.feverTimer = 0;
      s.shakeOffset = 0;
      s.shakeRemaining = spec.shakeCharges;

      setPhase('playing');
      setScore(0);
      setStage(1);
      setCombo(0);
      setHighestTier(first);
      setNextTiers([q1, q2]);
      setShakeLeft(spec.shakeCharges);
      setClaimed(false);
      setClaimError('');
      setShowFx(false);
      setStageBanner('');

      stereoArcadeAudio.unlock();
      stereoArcadeAudio.uiClick();
      stereoArcadeAudio.startBgm(bgmTrack);
    },
    [difficulty, bgmTrack, pickRandomTier],
  );

  const dropCurrentNut = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.dropCooldown > 0) return;

    const spec = diffRef.current;
    const tier = NUT_TIERS[s.currentTier];
    const leftWall = spec.jarMargin + tier.r + 4;
    const rightWall = W - spec.jarMargin - tier.r - 4;
    const spawnX = Math.max(leftWall, Math.min(rightWall, s.aimX));

    s.bodies.push({
      id: s.nextBodyId++,
      tier: s.currentTier,
      x: spawnX,
      y: JAR_TOP - 8,
      vx: (Math.random() - 0.5) * 14,
      vy: 30,
      rot: (Math.random() - 0.5) * 0.4,
      vrot: (Math.random() - 0.5) * 1.4,
      age: 0,
      scalePop: 1.15,
    });

    const pan = Math.max(-0.85, Math.min(0.85, ((spawnX - W / 2) / (W / 2)) * 0.9));
    stereoArcadeAudio.suikaDrop(pan);

    s.currentTier = s.queue[0];
    const nextQ = pickRandomTier(spec.maxSpawnTier);
    s.queue = [s.queue[1], nextQ];
    setNextTiers([s.queue[0], s.queue[1]]);
    s.dropCooldown = 0.34;
  }, [pickRandomTier]);

  const triggerShakeJar = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.shakeRemaining <= 0) return;
    s.shakeRemaining -= 1;
    setShakeLeft(s.shakeRemaining);
    s.shakeOffset = 14;
    stereoArcadeAudio.suikaFever();
    for (const b of s.bodies) {
      b.vy -= 210 + Math.random() * 140;
      b.vx += (Math.random() - 0.5) * 280;
    }
    s.floats.push({
      x: W / 2,
      y: JAR_TOP + 90,
      text: isVi ? 'LẮC HŨ ĐẢO HẠT!' : 'JAR SHAKE!',
      color: '#FDE047',
      life: 1.0,
      scale: 1.2,
    });
  }, [isVi]);

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const s = simRef.current;
      if (s.phase !== 'playing') return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        s.aimX = Math.max(diffRef.current.jarMargin + 20, s.aimX - 24);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        s.aimX = Math.min(W - diffRef.current.jarMargin - 20, s.aimX + 24);
      } else if (e.key === ' ' || e.key === 'ArrowDown' || e.key === 'Enter') {
        e.preventDefault();
        dropCurrentNut();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dropCurrentNut]);

  // Stop BGM on unmount
  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

  // Main 60fps physics & render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();

    const spawnBurst = (x: number, y: number, color: string, count: number) => {
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 70 + Math.random() * 210;
        s.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          life: 0.48 + Math.random() * 0.35,
          maxLife: 0.85,
          color,
          size: 2.5 + Math.random() * 4.5,
        });
      }
    };

    const drawNutOrb = (x: number, y: number, tierIdx: number, rot: number, scale = 1, alpha = 1) => {
      const t = NUT_TIERS[tierIdx];
      const r = t.r * scale;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot);

      // Soft shadow
      ctx.beginPath();
      ctx.arc(0, 3, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fill();

      // Main 3D radial sphere
      const grad = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.12, 0, 0, r);
      grad.addColorStop(0, t.rim);
      grad.addColorStop(0.28, t.c1);
      grad.addColorStop(1, t.c2);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Crisp metallic border
      ctx.lineWidth = Math.max(1.5, r * 0.065);
      ctx.strokeStyle = t.rim;
      ctx.stroke();

      // Inner decorative ring for higher ROAR tiers
      if (tierIdx >= 5) {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Specular glass gloss
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.35, r * 0.34, r * 0.17, -0.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.fill();

      // Crisp emoji + mini badge
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `${Math.round(r * 0.86)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.emoji, 0, tierIdx >= 3 ? -r * 0.08 : 1);

      if (r >= 26) {
        ctx.font = `800 ${Math.max(9, Math.round(r * 0.27))}px system-ui, sans-serif`;
        ctx.fillStyle = '#FFFDF5';
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 2.5;
        ctx.strokeText(t.shortVi, 0, r * 0.48);
        ctx.fillText(t.shortVi, 0, r * 0.48);
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - lastTs) / 1000);
      lastTs = now;

      const s = simRef.current;
      const spec = diffRef.current;
      const jarLeft = spec.jarMargin;
      const jarRight = W - spec.jarMargin;

      if (s.phase === 'playing') {
        if (s.dropCooldown > 0) s.dropCooldown = Math.max(0, s.dropCooldown - dt);
        if (s.comboTimer > 0) {
          s.comboTimer -= dt;
          if (s.comboTimer <= 0) {
            s.combo = 0;
            setCombo(0);
          }
        }
        if (s.feverTimer > 0) s.feverTimer = Math.max(0, s.feverTimer - dt);
        if (s.shakeOffset > 0.2) s.shakeOffset *= 0.86;
        else s.shakeOffset = 0;

        // Multi-substep physics for rock-solid zero-jitter stacking
        const substeps = 5;
        const subDt = dt / substeps;

        for (let step = 0; step < substeps; step++) {
          for (const b of s.bodies) {
            b.age += subDt;
            if (b.scalePop > 1) b.scalePop = Math.max(1, b.scalePop - subDt * 3.5);
            b.vy += spec.gravity * subDt;
            b.vx *= 0.996;
            b.vy *= 0.998;
            b.x += b.vx * subDt;
            b.y += b.vy * subDt;
            b.rot += b.vrot * subDt;
            b.vrot *= 0.985;

            const r = NUT_TIERS[b.tier].r;
            if (b.x - r < jarLeft) {
              b.x = jarLeft + r;
              b.vx = Math.abs(b.vx) * 0.38;
              b.vrot += b.vy * 0.002;
            } else if (b.x + r > jarRight) {
              b.x = jarRight - r;
              b.vx = -Math.abs(b.vx) * 0.38;
              b.vrot -= b.vy * 0.002;
            }
            if (b.y + r > JAR_BOTTOM) {
              b.y = JAR_BOTTOM - r;
              b.vy = -Math.abs(b.vy) * 0.24;
              b.vx *= 0.9;
              b.vrot = b.vx / Math.max(18, r);
            }
          }

          // Circle-circle collision + merge detection
          const removedIds = new Set<number>();
          const newlyMerged: Body[] = [];

          for (let i = 0; i < s.bodies.length; i++) {
            const a = s.bodies[i];
            if (removedIds.has(a.id)) continue;
            const ra = NUT_TIERS[a.tier].r;

            for (let j = i + 1; j < s.bodies.length; j++) {
              const b = s.bodies[j];
              if (removedIds.has(b.id)) continue;
              const rb = NUT_TIERS[b.tier].r;

              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const distSq = dx * dx + dy * dy;
              const minDist = ra + rb;

              if (distSq < minDist * minDist) {
                // Same tier -> MERGE!
                if (a.tier === b.tier && a.tier < NUT_TIERS.length - 1) {
                  removedIds.add(a.id);
                  removedIds.add(b.id);
                  const nextTier = a.tier + 1;
                  const mx = (a.x + b.x) / 2;
                  const my = (a.y + b.y) / 2;

                  newlyMerged.push({
                    id: s.nextBodyId++,
                    tier: nextTier,
                    x: mx,
                    y: my,
                    vx: (a.vx + b.vx) * 0.35,
                    vy: Math.min(-110, (a.vy + b.vy) * 0.35 - 80),
                    rot: 0,
                    vrot: (Math.random() - 0.5) * 2.5,
                    age: 0.4,
                    scalePop: 1.32,
                  });

                  s.combo += 1;
                  s.comboTimer = 2.6;
                  setCombo(s.combo);

                  if (s.combo >= 3) {
                    s.feverTimer = 6.0;
                    stereoArcadeAudio.suikaFever();
                  }

                  const feverMult = s.feverTimer > 0 ? 2 : 1;
                  const gained = Math.round(
                    NUT_TIERS[nextTier].points * (1 + Math.min(s.combo - 1, 5) * 0.25) * spec.scoreMult * feverMult,
                  );
                  s.score += gained;
                  setScore(s.score);

                  if (nextTier > s.highestTier) {
                    s.highestTier = nextTier;
                    setHighestTier(nextTier);
                  }

                  // Stage progression check
                  const nextTarget = STAGE_TARGETS[s.stage - 1] || STAGE_TARGETS[STAGE_TARGETS.length - 1] + (s.stage - STAGE_TARGETS.length) * 2400;
                  if (s.score >= nextTarget) {
                    s.stage += 1;
                    setStage(s.stage);
                    s.shakeRemaining = Math.min(3, s.shakeRemaining + 1);
                    setShakeLeft(s.shakeRemaining);
                    stereoArcadeAudio.victoryFanfare();
                    setStageBanner(isVi ? `VƯỢT MÀN ${s.stage - 1} · +1 LẮC HŨ!` : `STAGE ${s.stage - 1} CLEAR · +1 SHAKE!`);
                    window.setTimeout(() => setStageBanner(''), 2400);
                  }

                  const pan = Math.max(-0.85, Math.min(0.85, ((mx - W / 2) / (W / 2)) * 0.9));
                  stereoArcadeAudio.suikaMerge(nextTier, s.combo, pan);
                  spawnBurst(mx, my, NUT_TIERS[nextTier].c1, nextTier >= 5 ? 20 : 12);
                  s.floats.push({
                    x: mx,
                    y: my - 12,
                    text: `+${gained}${s.combo >= 2 ? ` x${s.combo}` : ''}`,
                    color: s.feverTimer > 0 ? '#FDE047' : NUT_TIERS[nextTier].rim,
                    life: 1.0,
                    scale: Math.min(1.45, 0.95 + nextTier * 0.07),
                  });
                  break;
                }

                // Elastic positional correction + impulse
                const dist = Math.sqrt(distSq) || 0.001;
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = minDist - dist;
                const massA = ra * ra;
                const massB = rb * rb;
                const totalMass = massA + massB;

                a.x -= nx * overlap * (massB / totalMass);
                a.y -= ny * overlap * (massB / totalMass);
                b.x += nx * overlap * (massA / totalMass);
                b.y += ny * overlap * (massA / totalMass);

                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const velAlongNormal = rvx * nx + rvy * ny;
                if (velAlongNormal < 0) {
                  const restitution = 0.22;
                  const jImp = (-(1 + restitution) * velAlongNormal) / (1 / massA + 1 / massB);
                  a.vx -= (jImp * nx) / massA;
                  a.vy -= (jImp * ny) / massA;
                  b.vx += (jImp * nx) / massB;
                  b.vy += (jImp * ny) / massB;
                }
              }
            }
          }

          if (removedIds.size > 0) {
            s.bodies = s.bodies.filter((b) => !removedIds.has(b.id));
            s.bodies.push(...newlyMerged);
          }
        }

        // Danger line overflow check (only settled bodies older than 1.2s)
        const hasOverflow = s.bodies.some((b) => b.age > 1.25 && b.y - NUT_TIERS[b.tier].r < DANGER_Y);
        if (hasOverflow) {
          s.dangerTimer += dt;
          if (s.dangerTimer >= spec.overflowGraceSec) {
            s.phase = 'gameover';
            setPhase('gameover');
            stereoArcadeAudio.stopBgm();
            if (s.score >= minScoreToWin) {
              stereoArcadeAudio.victoryFanfare();
              setShowFx(true);
            } else {
              stereoArcadeAudio.gameOverTone();
            }
            const nextBest = Math.max(bestRef.current, s.score);
            setBestScore(nextBest);
            onSaveRef.current?.({
              currentLevel: s.stage,
              maxLevel: Math.max(Number(savedProgress?.max_level || 1), s.stage),
              bestScore: nextBest,
            });
          }
        } else {
          s.dangerTimer = Math.max(0, s.dangerTimer - dt * 2.2);
        }
      }

      // Update particles & floating labels
      for (const sp of s.sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 420 * dt;
        sp.life -= dt;
      }
      s.sparks = s.sparks.filter((sp) => sp.life > 0);

      for (const fl of s.floats) {
        fl.y -= 42 * dt;
        fl.life -= dt * 1.15;
      }
      s.floats = s.floats.filter((fl) => fl.life > 0);

      // ===== RENDER =====
      ctx.save();
      if (s.shakeOffset > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shakeOffset, (Math.random() - 0.5) * s.shakeOffset * 0.5);
      }

      // Rich ROAR roasting house backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#072217');
      bg.addColorStop(0.55, '#04140D');
      bg.addColorStop(1, '#020B07');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Ambient gold radial glow
      const glow = ctx.createRadialGradient(W / 2, 160, 20, W / 2, 260, 290);
      glow.addColorStop(0, s.feverTimer > 0 ? 'rgba(253, 224, 71, 0.22)' : 'rgba(198, 166, 103, 0.14)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // Luxury ROAR Glass Jar container
      const jarW = jarRight - jarLeft;
      const jarH = JAR_BOTTOM - JAR_TOP;
      const jarGrad = ctx.createLinearGradient(jarLeft, JAR_TOP, jarRight, JAR_BOTTOM);
      jarGrad.addColorStop(0, 'rgba(255, 250, 235, 0.08)');
      jarGrad.addColorStop(0.5, 'rgba(0, 85, 43, 0.14)');
      jarGrad.addColorStop(1, 'rgba(198, 166, 103, 0.10)');
      ctx.fillStyle = jarGrad;
      ctx.beginPath();
      ctx.roundRect(jarLeft, JAR_TOP, jarW, jarH, [8, 8, 22, 22]);
      ctx.fill();

      // Subtle ROAR watermark inside jar
      ctx.save();
      ctx.fillStyle = 'rgba(198, 166, 103, 0.09)';
      ctx.font = '900 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR COFFEE', W / 2, JAR_TOP + jarH * 0.52);
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText('HIGHLANDS NUTS & CACAO', W / 2, JAR_TOP + jarH * 0.57);
      ctx.restore();

      // Danger line with pulsing warning when close
      const dangerRatio = Math.min(1, s.dangerTimer / spec.overflowGraceSec);
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash([7, 7]);
      ctx.moveTo(jarLeft + 6, DANGER_Y);
      ctx.lineTo(jarRight - 6, DANGER_Y);
      ctx.strokeStyle = dangerRatio > 0 ? `rgba(244, 63, 94, ${0.55 + Math.sin(now * 0.018) * 0.35})` : 'rgba(198, 166, 103, 0.35)';
      ctx.lineWidth = dangerRatio > 0 ? 2.5 : 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
      if (dangerRatio > 0.05) {
        ctx.fillStyle = '#FB7185';
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${isVi ? 'SẮP TRÀN HŨ' : 'OVERFLOW'} ${(spec.overflowGraceSec - s.dangerTimer).toFixed(1)}s`,
          W / 2,
          DANGER_Y - 7,
        );
      }
      ctx.restore();

      // Aiming laser guide & floating nut preview
      if (s.phase === 'playing') {
        const curTier = NUT_TIERS[s.currentTier];
        const clampedAim = Math.max(jarLeft + curTier.r + 4, Math.min(jarRight - curTier.r - 4, s.aimX));

        ctx.save();
        const lineGrad = ctx.createLinearGradient(clampedAim, JAR_TOP - 14, clampedAim, JAR_BOTTOM);
        lineGrad.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
        lineGrad.addColorStop(1, 'rgba(253, 224, 71, 0.06)');
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(clampedAim, JAR_TOP - 8);
        ctx.lineTo(clampedAim, JAR_BOTTOM - 8);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        if (s.dropCooldown <= 0.05) {
          drawNutOrb(clampedAim, JAR_TOP - 28, s.currentTier, Math.sin(now * 0.003) * 0.12, 1, 0.98);
        }
      }

      // Draw all settled/falling nuts
      for (const b of s.bodies) {
        drawNutOrb(b.x, b.y, b.tier, b.rot, b.scalePop, 1);
      }

      // Jar brass rim border on top
      ctx.strokeStyle = s.feverTimer > 0 ? '#FDE047' : '#C6A667';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(jarLeft, JAR_TOP, jarW, jarH, [8, 8, 22, 22]);
      ctx.stroke();

      // Glass reflection highlight along left side of jar
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(jarLeft + 6, JAR_TOP + 12, 8, jarH - 36);

      // Sparks
      for (const sp of s.sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating score labels
      for (const fl of s.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, fl.life));
        ctx.font = `900 ${Math.round(17 * fl.scale)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.lineWidth = 4;
        ctx.strokeText(fl.text, fl.x, fl.y);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, fl.x, fl.y);
        ctx.restore();
      }

      // Top HUD inside canvas: Stage progress bar + Fever tag
      const stageTarget = STAGE_TARGETS[s.stage - 1] || STAGE_TARGETS[STAGE_TARGETS.length - 1] + (s.stage - STAGE_TARGETS.length) * 2400;
      const prevTarget = s.stage === 1 ? 0 : STAGE_TARGETS[s.stage - 2] || 0;
      const pct = Math.max(0, Math.min(1, (s.score - prevTarget) / Math.max(1, stageTarget - prevTarget)));

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.roundRect(14, 10, W - 28, 30, 10);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(112, 20, W - 216, 10, 5);
      ctx.fill();

      const barGrad = ctx.createLinearGradient(112, 20, W - 104, 20);
      barGrad.addColorStop(0, '#C6A667');
      barGrad.addColorStop(1, '#FDE047');
      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.roundRect(112, 20, Math.max(6, (W - 216) * pct), 10, 5);
      ctx.fill();

      ctx.fillStyle = '#FDE68A';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${isVi ? 'MÀN' : 'STAGE'} ${s.stage}`, 24, 29);

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'right';
      ctx.fillText(`${s.score}/${stageTarget}`, W - 22, 29);

      if (s.feverTimer > 0) {
        ctx.fillStyle = '#FDE047';
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🔥 FEVER x2 (${s.feverTimer.toFixed(1)}s)`, W / 2, 58);
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isVi, minScoreToWin, savedProgress?.max_level]);

  const updatePointerX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const x = (clientX - rect.left) * scaleX;
    simRef.current.aimX = Math.max(diffRef.current.jarMargin + 16, Math.min(W - diffRef.current.jarMargin - 16, x));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (simRef.current.phase !== 'playing') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    simRef.current.isPointerDown = true;
    updatePointerX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (simRef.current.phase !== 'playing') return;
    updatePointerX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (simRef.current.phase !== 'playing' || !simRef.current.isPointerDown) return;
    simRef.current.isPointerDown = false;
    updatePointerX(e.clientX);
    dropCurrentNut();
  };

  const qualified = score >= minScoreToWin;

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
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này' : 'Could not claim reward'));
    } finally {
      setClaiming(false);
    }
  };

  const handleDemoPrize = () => {
    if (!rewards.length) return;
    const sorted = [...rewards].sort((a, b) => Number(b.weight || 1) - Number(a.weight || 1));
    onDemoResult(sorted[0]);
  };

  return (
    <div className="w-full max-w-[660px] mx-auto flex flex-col items-center gap-2.5 select-none">
      <StereoBgmBar
        isVi={isVi}
        track={bgmTrack}
        muted={muted}
        onSelectTrack={syncMusic}
        onToggleMute={handleToggleMute}
      />

      {/* Compact Top Telemetry Strip */}
      <div className="w-full grid grid-cols-4 gap-1.5 sm:gap-2">
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-[#FDE68A] tabular-nums">{score}</div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">{isVi ? 'Màn / Kỷ lục' : 'Stage / Best'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-emerald-300 tabular-nums">
            M{stage} · {Math.max(bestScore, score)}
          </div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">{isVi ? 'Tiếp theo' : 'Next'}</div>
          <div className="text-base leading-6 flex items-center justify-center gap-1">
            <span title={isVi ? NUT_TIERS[nextTiers[0]].nameVi : NUT_TIERS[nextTiers[0]].nameEn}>{NUT_TIERS[nextTiers[0]].emoji}</span>
            <span className="text-white/30 text-xs">→</span>
            <span className="opacity-70 text-sm">{NUT_TIERS[nextTiers[1]].emoji}</span>
          </div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/55">{isVi ? 'Combo' : 'Combo'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-amber-300 tabular-nums inline-flex items-center gap-1">
            {combo >= 2 && <Flame className="w-3.5 h-3.5 text-amber-400" />}
            x{Math.max(1, combo)}
          </div>
        </div>
      </div>

      {/* Main Responsive Stage Canvas */}
      <div className="relative w-full rounded-2xl overflow-hidden border-2 border-[#C6A667]/40 bg-[#03120B] shadow-2xl">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="w-full h-auto max-h-[72dvh] object-contain block touch-none cursor-crosshair mx-auto"
        />

        {showFx && <FireworksOverlay active={showFx} />}

        {stageBanner && (
          <div className="pointer-events-none absolute top-14 inset-x-4 flex justify-center">
            <div className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#0A1F14] font-black text-xs sm:text-sm shadow-xl animate-bounce">
              {stageBanner}
            </div>
          </div>
        )}

        {/* Ready Overlay with Easy-First Difficulty Selector */}
        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6 text-center text-white">
            <div className="text-3xl mb-1.5">🥜 🍫 ☕ 👑</div>
            <h3 className="text-xl sm:text-2xl font-black text-[#FDE68A] tracking-tight">
              {isVi ? 'ROAR SUIKA DROP · GHÉP HẠT TÂY NGUYÊN' : 'ROAR SUIKA DROP · HIGHLANDS MERGE'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md mt-1.5 leading-relaxed">
              {isVi
                ? 'Thả & ghép 2 hạt giống nhau để nâng cấp từ Hạt Bí → Điều → Mắc Ca → Cacao → Trống Rang Hoàng Kim! Đạt từ '
                : 'Drop & merge matching nuts from Pumpkin Seed → Cashew → Macadamia → Cacao → Imperial Roaster! Reach '}
              <span className="font-bold text-[#FDE047]">{minScoreToWin} {isVi ? 'điểm' : 'pts'}</span>
              {isVi ? ' để mở quà ROAR.' : ' to claim ROAR rewards.'}
            </p>

            {/* Difficulty selector — defaults to EASY */}
            <div className="mt-4 w-full max-w-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C6A667] mb-1.5">
                {isVi ? 'Chọn cấp độ (Mặc định: Dễ)' : 'Select Difficulty (Default: Easy)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(Object.keys(DIFFICULTIES) as DifficultyKey[]).map((key) => {
                  const d = DIFFICULTIES[key];
                  const active = difficulty === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDifficulty(key)}
                      className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-[#C6A667] text-[#0A1D13] border-[#FDE68A] shadow-md'
                          : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      {isVi ? d.labelVi : d.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => startGame()}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] hover:brightness-105 text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'BẮT ĐẦU GHÉP HẠT' : 'START MERGING'}
            </button>
          </div>
        )}

        {/* Game Over Overlay */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 bg-[#02120B]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className={`w-11 h-11 mb-2 ${qualified ? 'text-[#FDE047]' : 'text-white/50'}`} />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {qualified ? (isVi ? 'BẬC THẦY GHÉP HẠT ROAR!' : 'ROAR MERGE MASTER!') : (isVi ? 'HŨ ĐÃ ĐẦY RỒI!' : 'JAR OVERFLOW!')}
            </h4>
            <div className="mt-1.5 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/80 mt-1">
              {isVi ? `Màn ${stage} · Cao nhất: ` : `Stage ${stage} · Best Nut: `}
              <span className="font-bold text-[#FDE68A]">
                {NUT_TIERS[highestTier].emoji} {isVi ? NUT_TIERS[highestTier].nameVi : NUT_TIERS[highestTier].nameEn}
              </span>
            </p>
            <p className="text-xs text-white/70 mt-1">
              {qualified
                ? isVi
                  ? 'Đủ điểm nhận quà thật từ ROAR COFFEE®!'
                  : 'Score qualified to claim a real ROAR reward!'
                : isVi
                  ? `Cần tối thiểu ${minScoreToWin} điểm để mở quà.`
                  : `Reach at least ${minScoreToWin} pts to claim a reward.`}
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
                onClick={() => startGame()}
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

      {/* Bottom Evolution Legend + Shake Booster */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-[#041C12] border border-[#C6A667]/20 rounded-xl px-3 py-2">
        <div className="flex items-center gap-1 overflow-x-auto text-sm" title={isVi ? 'Chuỗi tiến hóa hạt ROAR' : 'ROAR Merge Evolution'}>
          {NUT_TIERS.map((t, i) => (
            <span
              key={t.id}
              className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs ${
                i <= highestTier ? 'bg-[#C6A667]/25 ring-1 ring-[#C6A667]/60' : 'opacity-45'
              }`}
              title={isVi ? t.nameVi : t.nameEn}
            >
              {t.emoji}
            </span>
          ))}
        </div>
        <button
          type="button"
          disabled={phase !== 'playing' || shakeLeft <= 0}
          onClick={triggerShakeJar}
          className="px-3 py-1.5 rounded-xl bg-[#C6A667] hover:bg-[#D4B77A] disabled:opacity-40 text-[#0A1E14] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Wand2 className="w-3.5 h-3.5" />
          {isVi ? `Lắc hũ (${shakeLeft})` : `Shake (${shakeLeft})`}
        </button>
      </div>
    </div>
  );
};
