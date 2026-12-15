import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flame,
  Gift,
  Music,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar } from './StageProgressUI';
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

interface RoarZumaGameProps {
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

const W = 460;
const H = 520;
const CANNON_X = W / 2;
const CANNON_Y = H / 2 + 12;
const ORB_R = 14.5;
const ORB_SPACING = ORB_R * 2.02;

interface OrbPalette {
  id: number;
  base: string;
  light: string;
  dark: string;
  glow: string;
  symbol: string;
}

const ORB_COLORS: OrbPalette[] = [
  { id: 0, base: '#EF4444', light: '#FCA5A5', dark: '#7F1D1D', glow: '#F87171', symbol: '🍒' }, // Red Cherry
  { id: 1, base: '#10B981', light: '#6EE7B7', dark: '#064E3B', glow: '#34D399', symbol: '🍃' }, // Highland Jade
  { id: 2, base: '#F59E0B', light: '#FDE68A', dark: '#78350F', glow: '#FBBF24', symbol: '☀' }, // Golden Crema
  { id: 3, base: '#3B82F6', light: '#93C5FD', dark: '#1E3A8A', glow: '#60A5FA', symbol: '💧' }, // Blue Mist
  { id: 4, base: '#A855F7', light: '#D8B4FE', dark: '#4C1D95', glow: '#C084FC', symbol: '✦' }, // Reserve Violet
];

type SpecialOrbKind = 'normal' | 'bomb' | 'freeze' | 'reverse';

interface TrackOrb {
  uid: number;
  color: number;
  dist: number;
  special: SpecialOrbKind;
  popScale?: number;
}

interface ShotOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  special: SpecialOrbKind;
}

interface BonusCoin {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  pulse: number;
}

interface PathSample {
  x: number;
  y: number;
  dist: number;
  angle: number;
}

function buildTemplePath(stageNum: number): PathSample[] {
  const variant = (stageNum - 1) % 3;
  const rawPts: Array<{ x: number; y: number }> = [];
  const totalSteps = 560;

  if (variant === 0) {
    // Classic Highland Spiral inward around central brass cannon
    for (let i = 0; i <= totalSteps; i++) {
      const t = i / totalSteps;
      const theta = -Math.PI * 0.65 + t * Math.PI * 4.35;
      const rx = 205 - t * 126;
      const ry = 225 - t * 142;
      rawPts.push({
        x: CANNON_X + Math.cos(theta) * rx,
        y: CANNON_Y + Math.sin(theta) * ry,
      });
    }
  } else if (variant === 1) {
    // Twin-Wave Canyon S-Spiral
    for (let i = 0; i <= totalSteps; i++) {
      const t = i / totalSteps;
      const theta = -Math.PI * 0.5 + t * Math.PI * 4.1;
      const wave = Math.sin(t * Math.PI * 10) * 14 * (1 - t * 0.45);
      const rx = 200 - t * 122 + wave;
      const ry = 222 - t * 138;
      rawPts.push({
        x: CANNON_X + Math.cos(theta) * rx,
        y: CANNON_Y + Math.sin(theta) * ry,
      });
    }
  } else {
    // Diamond Temple Perimeter -> Inner Sanctum
    for (let i = 0; i <= totalSteps; i++) {
      const t = i / totalSteps;
      const theta = Math.PI * 0.25 + t * Math.PI * 4.25;
      const sq = 1 / (Math.max(Math.abs(Math.cos(theta)), Math.abs(Math.sin(theta))) * 0.55 + 0.45);
      const scale = (1 - t * 0.64) * 185;
      rawPts.push({
        x: CANNON_X + Math.cos(theta) * scale * sq * 0.94,
        y: CANNON_Y + Math.sin(theta) * scale * sq * 1.04,
      });
    }
  }

  // Arc-length re-sampling for uniform marble spacing
  const samples: PathSample[] = [];
  let acc = 0;
  for (let i = 0; i < rawPts.length; i++) {
    const p = rawPts[i];
    if (i > 0) {
      acc += Math.hypot(p.x - rawPts[i - 1].x, p.y - rawPts[i - 1].y);
    }
    const next = rawPts[Math.min(rawPts.length - 1, i + 1)];
    const prev = rawPts[Math.max(0, i - 1)];
    const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    samples.push({ x: p.x, y: p.y, dist: acc, angle });
  }
  return samples;
}

function samplePointAtDist(path: PathSample[], dist: number): PathSample {
  if (dist <= 0) return path[0];
  const last = path[path.length - 1];
  if (dist >= last.dist) return last;
  let lo = 0;
  let hi = path.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (path[mid].dist < dist) lo = mid + 1;
    else hi = mid;
  }
  const b = path[lo];
  const a = path[Math.max(0, lo - 1)];
  const span = Math.max(0.0001, b.dist - a.dist);
  const f = (dist - a.dist) / span;
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    dist,
    angle: b.angle,
  };
}

export const RoarZumaGame: React.FC<RoarZumaGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 320;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(W, H, 22));
  const pathRef = useRef<PathSample[]>(buildTemplePath(1));
  const chainRef = useRef<TrackOrb[]>([]);
  const shotsRef = useRef<ShotOrb[]>([]);
  const bonusCoinRef = useRef<BonusCoin | null>(null);
  const uidCounterRef = useRef(1);

  const [stage, setStage] = useState(Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState(Math.max(1, savedProgress?.max_level || 1));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [combo, setCombo] = useState(0);
  const [clearedCount, setClearedCount] = useState(0);
  const [stageTarget, setStageTarget] = useState(26);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const [soundOn, setSoundOn] = useState(true);
  const [bgmOn, setBgmOn] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const stageRef = useRef(stage);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const clearedRef = useRef(0);
  const targetRef = useRef(26);
  const phaseRef = useRef<'ready' | 'playing' | 'stageclear' | 'gameover'>('ready');
  const soundRef = useRef(true);
  const aimAngleRef = useRef(-Math.PI / 2);
  const currentOrbRef = useRef<{ color: number; special: SpecialOrbKind }>({ color: 0, special: 'normal' });
  const nextOrbRef = useRef<{ color: number; special: SpecialOrbKind }>({ color: 1, special: 'normal' });
  const spawnedCountRef = useRef(0);
  const totalToSpawnRef = useRef(26);
  const freezeTimerRef = useRef(0);
  const reverseTimerRef = useRef(0);
  const recoilRef = useRef(0);
  const coinSpawnTimerRef = useRef(360);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    return () => {
      if (gameSound.getActiveBgmTrack() === 'zuma') {
        gameSound.stopGameBgm();
      }
    };
  }, []);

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

  const pickColorForChain = useCallback((stageNum: number): number => {
    const colorPool = Math.min(5, 3 + Math.floor((stageNum - 1) / 2));
    const existing = chainRef.current;
    if (existing.length > 0 && Math.random() < 0.85) {
      const uniq = Array.from(new Set(existing.map((o) => o.color)));
      return uniq[Math.floor(Math.random() * uniq.length)];
    }
    return Math.floor(Math.random() * colorPool);
  }, []);

  const makeShooterOrb = useCallback(
    (stageNum: number): { color: number; special: SpecialOrbKind } => {
      const roll = Math.random();
      const special: SpecialOrbKind =
        roll < 0.09 ? 'bomb' : roll < 0.14 ? 'freeze' : roll < 0.18 ? 'reverse' : 'normal';
      return { color: pickColorForChain(stageNum), special };
    },
    [pickColorForChain]
  );

  const setupStage = useCallback(
    (stageNum: number, resetScore = false, autoStart = true) => {
      stageRef.current = stageNum;
      setStage(stageNum);
      setMaxStage((m) => Math.max(m, stageNum));
      if (resetScore) {
        scoreRef.current = 0;
        setScore(0);
        setClaimed(false);
      }

      const path = buildTemplePath(stageNum);
      pathRef.current = path;
      shotsRef.current = [];
      bonusCoinRef.current = null;
      freezeTimerRef.current = 0;
      reverseTimerRef.current = 0;
      comboRef.current = 0;
      setCombo(0);

      const totalOrbs = Math.min(62, 24 + stageNum * 4);
      totalToSpawnRef.current = totalOrbs;
      targetRef.current = totalOrbs;
      setStageTarget(totalOrbs);
      clearedRef.current = 0;
      setClearedCount(0);

      // Seed initial rolling train with tasteful mini-clusters (pairs)
      const colorPool = Math.min(5, 3 + Math.floor((stageNum - 1) / 2));
      const initialCount = Math.min(18, 12 + stageNum);
      const train: TrackOrb[] = [];
      let prevColor = Math.floor(Math.random() * colorPool);
      for (let i = 0; i < initialCount; i++) {
        const c = Math.random() < 0.42 ? prevColor : Math.floor(Math.random() * colorPool);
        prevColor = c;
        const roll = Math.random();
        const special: SpecialOrbKind =
          i > 3 && roll < 0.08 ? 'bomb' : i > 3 && roll < 0.13 ? 'freeze' : 'normal';
        train.push({
          uid: uidCounterRef.current++,
          color: c,
          dist: (initialCount - 1 - i) * ORB_SPACING + 22,
          special,
        });
      }
      // Sort descending so index 0 is the front-most orb closest to totem
      train.sort((a, b) => b.dist - a.dist);
      chainRef.current = train;
      spawnedCountRef.current = initialCount;

      currentOrbRef.current = { color: pickColorForChain(stageNum), special: 'normal' };
      nextOrbRef.current = { color: pickColorForChain(stageNum), special: 'normal' };

      const nextPhase = autoStart ? 'playing' : 'ready';
      phaseRef.current = nextPhase;
      setPhase(nextPhase);
    },
    [pickColorForChain]
  );

  useEffect(() => {
    setupStage(Math.max(1, savedProgress?.current_level || 1), true, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ensureAudioOnInteraction = useCallback(() => {
    if (soundRef.current && gameSound.getActiveBgmTrack() !== 'zuma') {
      const started = gameSound.startGameBgm('zuma');
      if (started) setBgmOn(true);
    }
  }, []);

  const swapOrbs = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const tmp = currentOrbRef.current;
    currentOrbRef.current = nextOrbRef.current;
    nextOrbRef.current = tmp;
    if (soundRef.current) gameSound.zumaSwap();
  }, []);

  const fireOrb = useCallback(() => {
    if (phaseRef.current === 'ready') {
      ensureAudioOnInteraction();
      phaseRef.current = 'playing';
      setPhase('playing');
      return;
    }
    if (phaseRef.current !== 'playing') return;
    if (shotsRef.current.length >= 2) return;
    ensureAudioOnInteraction();

    const angle = aimAngleRef.current;
    const speed = 13.5;
    const loaded = currentOrbRef.current;
    shotsRef.current.push({
      x: CANNON_X + Math.cos(angle) * 28,
      y: CANNON_Y + Math.sin(angle) * 28,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color: loaded.color,
      special: loaded.special,
    });
    recoilRef.current = 9;
    currentOrbRef.current = nextOrbRef.current;
    nextOrbRef.current = makeShooterOrb(stageRef.current);
    if (soundRef.current) gameSound.zumaShoot();
  }, [ensureAudioOnInteraction, makeShooterOrb]);

  // Resolve 3+ color matches & chain rollbacks
  const resolveMatchAt = useCallback(
    (insertIdx: number, chainDepth = 1) => {
      const chain = chainRef.current;
      if (insertIdx < 0 || insertIdx >= chain.length) return;
      const targetColor = chain[insertIdx].color;
      let left = insertIdx;
      let right = insertIdx;
      while (left > 0 && chain[left - 1].color === targetColor) left--;
      while (right < chain.length - 1 && chain[right + 1].color === targetColor) right++;

      const matchLen = right - left + 1;
      if (matchLen < 3) {
        if (chainDepth === 1) {
          comboRef.current = 0;
          setCombo(0);
        }
        return;
      }

      // Gather special triggers inside matched segment
      let hasBomb = false;
      let hasFreeze = false;
      let hasReverse = false;
      for (let i = left; i <= right; i++) {
        if (chain[i].special === 'bomb') hasBomb = true;
        if (chain[i].special === 'freeze') hasFreeze = true;
        if (chain[i].special === 'reverse') hasReverse = true;
      }

      let popLeft = left;
      let popRight = right;
      if (hasBomb) {
        popLeft = Math.max(0, left - 2);
        popRight = Math.min(chain.length - 1, right + 2);
      }

      const removed = chain.splice(popLeft, popRight - popLeft + 1);
      const midOrb = removed[Math.floor(removed.length / 2)];
      const midPt = samplePointAtDist(pathRef.current, midOrb.dist);

      comboRef.current = chainDepth;
      setCombo(chainDepth);

      const pts = removed.length * 25 * chainDepth + (hasBomb ? 90 : 0);
      scoreRef.current += pts;
      setScore(scoreRef.current);
      setBestScore((b) => Math.max(b, scoreRef.current));

      clearedRef.current = Math.min(targetRef.current, clearedRef.current + removed.length);
      setClearedCount(clearedRef.current);

      const col = ORB_COLORS[targetColor];
      if (hasBomb) {
        triggerBombExplosion(juiceRef.current, midPt.x, midPt.y, 'mega', col.glow);
        if (soundRef.current) gameSound.megaBombBlast();
      } else {
        triggerBombExplosion(juiceRef.current, midPt.x, midPt.y, 'medium', col.glow);
        if (soundRef.current) gameSound.zumaChain(chainDepth);
      }

      if (hasFreeze) {
        freezeTimerRef.current = 240;
        triggerPraise(juiceRef.current, isVi ? 'ĐÓNG BĂNG!' : 'TIME FREEZE!', midPt.x, midPt.y - 24, 'lightning');
        if (soundRef.current) gameSound.ninjaFreeze();
      }
      if (hasReverse) {
        reverseTimerRef.current = 150;
        triggerPraise(juiceRef.current, isVi ? 'ĐẢO NGƯỢC!' : 'REVERSE!', midPt.x, midPt.y - 24, 'emerald');
      }
      if (chainDepth >= 2 || removed.length >= 5) {
        const praise = getPraiseByTier(Math.min(5, chainDepth + (removed.length >= 5 ? 1 : 0)), isVi);
        triggerPraise(
          juiceRef.current,
          praise.text,
          midPt.x,
          Math.max(70, midPt.y - 16),
          praise.tone,
          `+${pts} · CHAIN x${chainDepth}`
        );
        if (chainDepth >= 3) {
          triggerLightning(juiceRef.current, CANNON_X, CANNON_Y, midPt.x, midPt.y, '#FEF08A', true);
          if (soundRef.current) gameSound.lightningStrike();
        }
      }

      // Check immediate magnetic rollback combo if adjacent gap colors match!
      if (popLeft > 0 && popLeft < chain.length && chain[popLeft - 1].color === chain[popLeft].color) {
        // Pull front segment slightly back to snap & trigger cascade!
        const gapDist = chain[popLeft - 1].dist - chain[popLeft].dist;
        if (gapDist > ORB_SPACING) {
          for (let i = 0; i < popLeft; i++) {
            chain[i].dist = Math.max(chain[popLeft].dist + ORB_SPACING * (popLeft - i), chain[i].dist - gapDist * 0.72);
          }
        }
        window.setTimeout(() => {
          if (phaseRef.current === 'playing' && popLeft < chainRef.current.length) {
            resolveMatchAt(popLeft, chainDepth + 1);
          }
        }, 160);
      }
    },
    [isVi]
  );

  // Main 60fps loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;

    const loop = () => {
      const juice = juiceRef.current;
      const path = pathRef.current;
      const totalPathLen = path[path.length - 1].dist;

      if (phaseRef.current === 'playing') {
        if (recoilRef.current > 0) recoilRef.current *= 0.8;
        if (freezeTimerRef.current > 0) freezeTimerRef.current--;
        if (reverseTimerRef.current > 0) reverseTimerRef.current--;

        const chain = chainRef.current;
        const baseSpeed = (0.48 + stageRef.current * 0.065) * (freezeTimerRef.current > 0 ? 0.25 : 1);
        const moveStep = reverseTimerRef.current > 0 ? -baseSpeed * 2.1 : baseSpeed;

        // Spawn remaining orbs at trail tail
        if (spawnedCountRef.current < totalToSpawnRef.current) {
          const tail = chain[chain.length - 1];
          if (!tail || tail.dist >= ORB_SPACING) {
            const colorPool = Math.min(5, 3 + Math.floor((stageRef.current - 1) / 2));
            const prevCol = tail ? tail.color : 0;
            const c = Math.random() < 0.36 ? prevCol : Math.floor(Math.random() * colorPool);
            const roll = Math.random();
            const special: SpecialOrbKind =
              roll < 0.07 ? 'bomb' : roll < 0.12 ? 'freeze' : roll < 0.16 ? 'reverse' : 'normal';
            chain.push({
              uid: uidCounterRef.current++,
              color: c,
              dist: 0,
              special,
            });
            spawnedCountRef.current += 1;
          }
        }

        // Advance train from tail forward so orbs push smoothly without overlapping
        if (chain.length > 0) {
          if (moveStep >= 0) {
            chain[chain.length - 1].dist += moveStep;
            for (let i = chain.length - 2; i >= 0; i--) {
              const minDist = chain[i + 1].dist + ORB_SPACING;
              if (chain[i].dist < minDist) {
                chain[i].dist = minDist;
              } else {
                // Close small gaps naturally with gentle creep
                chain[i].dist += moveStep * 0.15;
              }
            }
          } else {
            // Reversing backward
            for (let i = 0; i < chain.length; i++) {
              chain[i].dist = Math.max(ORB_SPACING * (chain.length - 1 - i), chain[i].dist + moveStep);
            }
          }

          // Check Totem Mouth defeat
          if (chain[0].dist >= totalPathLen - 14) {
            phaseRef.current = 'gameover';
            setPhase('gameover');
            if (soundRef.current) gameSound.gameOver();
            triggerBombExplosion(juice, path[path.length - 1].x, path[path.length - 1].y, 'mega', '#EF4444');
          }
        }

        // Check Stage Clear (all spawned + chain empty)
        if (chain.length === 0 && spawnedCountRef.current >= totalToSpawnRef.current) {
          const stageBonus = 150 + stageRef.current * 45;
          scoreRef.current += stageBonus;
          setScore(scoreRef.current);
          setBestScore((b) => Math.max(b, scoreRef.current));
          setClearedCount(targetRef.current);
          phaseRef.current = 'stageclear';
          setPhase('stageclear');
          setShowFireworks(true);
          window.setTimeout(() => setShowFireworks(false), 3200);
          if (soundRef.current) gameSound.victoryFanfare();
        }

        // Periodic Golden Bonus Coin
        coinSpawnTimerRef.current--;
        if (coinSpawnTimerRef.current <= 0 && !bonusCoinRef.current) {
          const ang = Math.random() * Math.PI * 2;
          bonusCoinRef.current = {
            x: CANNON_X + Math.cos(ang) * (88 + Math.random() * 55),
            y: CANNON_Y + Math.sin(ang) * (88 + Math.random() * 55),
            life: 320,
            maxLife: 320,
            pulse: 0,
          };
          coinSpawnTimerRef.current = 420;
        }
        if (bonusCoinRef.current) {
          bonusCoinRef.current.life--;
          bonusCoinRef.current.pulse += 0.12;
          if (bonusCoinRef.current.life <= 0) bonusCoinRef.current = null;
        }

        // Update flying shots + collisions
        for (let sIdx = shotsRef.current.length - 1; sIdx >= 0; sIdx--) {
          const shot = shotsRef.current[sIdx];
          shot.x += shot.vx;
          shot.y += shot.vy;

          // Hit Bonus Coin?
          if (bonusCoinRef.current) {
            const dCoin = Math.hypot(shot.x - bonusCoinRef.current.x, shot.y - bonusCoinRef.current.y);
            if (dCoin < ORB_R + 18) {
              scoreRef.current += 120;
              setScore(scoreRef.current);
              setBestScore((b) => Math.max(b, scoreRef.current));
              triggerBombExplosion(juice, bonusCoinRef.current.x, bonusCoinRef.current.y, 'medium', '#FDE047');
              triggerPraise(juice, '+120 GOLD!', bonusCoinRef.current.x, bonusCoinRef.current.y - 12, 'gold');
              if (soundRef.current) gameSound.catchGolden();
              bonusCoinRef.current = null;
            }
          }

          // Out of bounds
          if (shot.x < -30 || shot.x > W + 30 || shot.y < -30 || shot.y > H + 30) {
            shotsRef.current.splice(sIdx, 1);
            continue;
          }

          // Collide with chain
          let hitIdx = -1;
          let minD = ORB_R * 2.02;
          for (let i = 0; i < chain.length; i++) {
            const pt = samplePointAtDist(path, chain[i].dist);
            const d = Math.hypot(shot.x - pt.x, shot.y - pt.y);
            if (d < minD) {
              minD = d;
              hitIdx = i;
            }
          }

          if (hitIdx >= 0) {
            shotsRef.current.splice(sIdx, 1);
            const hitOrb = chain[hitIdx];
            const hitPt = samplePointAtDist(path, hitOrb.dist);

            // Bomb Shot explodes radius directly!
            if (shot.special === 'bomb') {
              const popStart = Math.max(0, hitIdx - 2);
              const popEnd = Math.min(chain.length - 1, hitIdx + 2);
              const removed = chain.splice(popStart, popEnd - popStart + 1);
              scoreRef.current += removed.length * 45 + 60;
              setScore(scoreRef.current);
              setBestScore((b) => Math.max(b, scoreRef.current));
              clearedRef.current = Math.min(targetRef.current, clearedRef.current + removed.length);
              setClearedCount(clearedRef.current);
              triggerBombExplosion(juice, hitPt.x, hitPt.y, 'mega', '#FB923C');
              triggerPraise(juice, isVi ? 'NỔ BOM ROAR!' : 'ROAR BOMB!', hitPt.x, hitPt.y - 18, 'fire');
              if (soundRef.current) gameSound.megaBombBlast();
              continue;
            }

            // Decide whether to insert ahead or behind hitOrb along path tangent
            const tx = Math.cos(hitPt.angle);
            const ty = Math.sin(hitPt.angle);
            const dot = (shot.x - hitPt.x) * tx + (shot.y - hitPt.y) * ty;
            const insertIdx = dot >= 0 ? hitIdx : hitIdx + 1;
            const newDist = dot >= 0 ? hitOrb.dist + ORB_SPACING * 0.5 : Math.max(0, hitOrb.dist - ORB_SPACING * 0.5);

            chain.splice(insertIdx, 0, {
              uid: uidCounterRef.current++,
              color: shot.color,
              dist: newDist,
              special: shot.special,
            });

            // Make space cleanly in front
            for (let i = insertIdx - 1; i >= 0; i--) {
              if (chain[i].dist < chain[i + 1].dist + ORB_SPACING) {
                chain[i].dist = chain[i + 1].dist + ORB_SPACING;
              }
            }
            if (soundRef.current) gameSound.zumaInsert();
            resolveMatchAt(insertIdx, 1);
          }
        }
      }

      stepJuice(juice, W, H);

      // --- RENDER SCENE ---
      ctx.save();
      // Deep ancient basalt temple floor gradient
      const bg = ctx.createRadialGradient(CANNON_X, CANNON_Y, 20, CANNON_X, CANNON_Y, 340);
      bg.addColorStop(0, '#133728');
      bg.addColorStop(0.55, '#0A2117');
      bg.addColorStop(1, '#040E09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle carved temple concentric rings
      ctx.save();
      ctx.strokeStyle = 'rgba(198,166,103,0.08)';
      ctx.lineWidth = 1.2;
      for (const r of [75, 138, 195, 245]) {
        ctx.beginPath();
        ctx.arc(CANNON_X, CANNON_Y, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      drawChillAtmosphere(ctx, juice, W, H);
      applyJuiceShake(ctx, juice, W, H);

      // Carved stone rail track (outer gold rim + recessed dark channel)
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      path.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = 'rgba(198,166,103,0.34)';
      ctx.lineWidth = ORB_R * 2.45;
      ctx.stroke();

      ctx.strokeStyle = '#07140E';
      ctx.lineWidth = ORB_R * 2.02;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 10]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Golden Totem Mouth at path end
      const endPt = path[path.length - 1];
      const dangerRatio = chainRef.current.length > 0 ? chainRef.current[0].dist / totalPathLen : 0;
      ctx.save();
      ctx.translate(endPt.x, endPt.y);
      const pulse = 1 + Math.sin(performance.now() * 0.009) * (dangerRatio > 0.72 ? 0.14 : 0.05);
      ctx.scale(pulse, pulse);
      const mouthG = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
      mouthG.addColorStop(0, dangerRatio > 0.72 ? '#EF4444' : '#F59E0B');
      mouthG.addColorStop(0.55, '#78350F');
      mouthG.addColorStop(1, '#1C1917');
      ctx.fillStyle = mouthG;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#050806';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☕', 0, 1);
      ctx.restore();

      // Bonus floating gold coin
      if (bonusCoinRef.current) {
        const bc = bonusCoinRef.current;
        const sc = 1 + Math.sin(bc.pulse) * 0.1;
        ctx.save();
        ctx.translate(bc.x, bc.y);
        ctx.scale(sc, sc);
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 16;
        const cg = ctx.createRadialGradient(-4, -4, 2, 0, 0, 15);
        cg.addColorStop(0, '#FEF9C3');
        cg.addColorStop(0.6, '#F59E0B');
        cg.addColorStop(1, '#92400E');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#451A03';
        ctx.font = '900 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
        ctx.restore();
      }

      // Draw dotted aim sightline
      if (phaseRef.current === 'playing') {
        const aim = aimAngleRef.current;
        const loadCol = ORB_COLORS[currentOrbRef.current.color];
        ctx.save();
        ctx.strokeStyle = currentOrbRef.current.special === 'bomb' ? '#FB923C' : loadCol.glow;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 7]);
        ctx.beginPath();
        ctx.moveTo(CANNON_X + Math.cos(aim) * 34, CANNON_Y + Math.sin(aim) * 34);
        ctx.lineTo(CANNON_X + Math.cos(aim) * 195, CANNON_Y + Math.sin(aim) * 195);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Helper to render a glossy 3D orb
      const drawOrb = (x: number, y: number, colorIdx: number, special: SpecialOrbKind, r = ORB_R) => {
        const pal = ORB_COLORS[colorIdx % ORB_COLORS.length];
        ctx.save();
        ctx.translate(x, y);
        // Drop shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.arc(2, 3.5, r, 0, Math.PI * 2);
        ctx.fill();

        // Main glossy sphere
        const grad = ctx.createRadialGradient(-r * 0.35, -r * 0.38, r * 0.12, 0, 0, r);
        if (special === 'bomb') {
          grad.addColorStop(0, '#FEF08A');
          grad.addColorStop(0.45, '#F97316');
          grad.addColorStop(1, '#1C1917');
        } else {
          grad.addColorStop(0, '#FFFFFF');
          grad.addColorStop(0.24, pal.light);
          grad.addColorStop(0.68, pal.base);
          grad.addColorStop(1, pal.dark);
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // Subtle rim + inner crest
        ctx.strokeStyle = special === 'freeze' ? '#7DD3FC' : special === 'reverse' ? '#6EE7B7' : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = special !== 'normal' ? 2.2 : 1.1;
        ctx.stroke();

        // Specular crescent highlight
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
        ctx.fill();

        if (special !== 'normal') {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(special === 'bomb' ? '💣' : special === 'freeze' ? '❄' : '⏪', 0, 1);
        }
        ctx.restore();
      };

      // Draw rolling marble chain
      for (let i = chainRef.current.length - 1; i >= 0; i--) {
        const orb = chainRef.current[i];
        const pt = samplePointAtDist(path, orb.dist);
        drawOrb(pt.x, pt.y, orb.color, orb.special);
      }

      // Draw flying shot orbs
      for (const shot of shotsRef.current) {
        drawOrb(shot.x, shot.y, shot.color, shot.special, ORB_R * 0.96);
      }

      // Draw central ROAR Golden Brass Turntable Cannon
      ctx.save();
      ctx.translate(CANNON_X, CANNON_Y);
      ctx.rotate(aimAngleRef.current);
      ctx.translate(-recoilRef.current * 0.65, 0);

      // Brass pedestal base
      const pedG = ctx.createRadialGradient(-8, -8, 4, 0, 0, 32);
      pedG.addColorStop(0, '#FDE68A');
      pedG.addColorStop(0.5, '#C6A667');
      pedG.addColorStop(1, '#5C4217');
      ctx.fillStyle = pedG;
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Cannon barrel snout
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(10, -11, 24, 22, 6);
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Current orb loaded in mouth
      drawOrb(22, 0, currentOrbRef.current.color, currentOrbRef.current.special, 11.5);
      // Next orb preview on back crest
      drawOrb(-10, 0, nextOrbRef.current.color, nextOrbRef.current.special, 7.5);
      ctx.restore();

      // Freeze frost tint overlay
      if (freezeTimerRef.current > 0) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.fillRect(0, 0, W, H);
      }

      drawJuiceOverlay(ctx, juice, W, H);
      ctx.restore();

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [resolveMatchAt]);

  // Pointer & keyboard controls
  const updateAimFromClient = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    aimAngleRef.current = Math.atan2(y - CANNON_Y, x - CANNON_X);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        swapOrbs();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [swapOrbs]);

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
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

  const handleDemoClaim = () => {
    if (rewards.length === 0) return;
    const rw = rewards[Math.floor(Math.random() * rewards.length)];
    onDemoResult(rw);
  };

  const canClaimReal = score >= minScoreToWin && !claimed;

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0A2218] via-[#071710] to-[#040D09] p-3.5 sm:p-5 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div>
            <h2 className="font-serif text-base sm:text-lg font-bold text-[#FDE68A]">
              {isVi ? 'ROAR Zuma Temple · Bắn Bi Cổ Tự' : 'ROAR Zuma Temple · Marble Chain'}
            </h2>
            <p className="text-[11px] text-white/65">
              {isVi
                ? 'Chạm để bắn ghép 3+ bi cùng màu · Space/Đổi Bi để đảo màu'
                : 'Tap to shoot & match 3+ orbs · Press Space or Swap to switch orb'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={swapOrbs}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-400/15 px-2.5 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-400/25 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {isVi ? 'Đổi Bi' : 'Swap'}
          </button>
          <button
            type="button"
            onClick={() => {
              const active = gameSound.toggleGameBgm('zuma');
              setBgmOn(active);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
              bgmOn
                ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-200'
                : 'border-white/15 bg-white/10 text-white/80 hover:bg-white/15'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
            {bgmOn ? 'BGM ON' : 'BGM'}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = !soundOn;
              setSoundOn(next);
              gameSound.muted = !next;
              if (!next) {
                gameSound.stopGameBgm();
                setBgmOn(false);
              }
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            aria-label="Toggle sound"
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-rose-300" />}
          </button>
        </div>
      </div>

      {/* Stage Progression Bar */}
      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={clearedCount}
        progressTarget={stageTarget}
        unitLabel={isVi ? 'bi' : 'orbs'}
        challengeNote={isVi ? 'Tốc độ xoắn tăng & thêm màu bi mới' : 'Faster spiral & new gem colors'}
        isVi={isVi}
        onSelectStage={(s) => setupStage(s, false, true)}
      />

      {/* Live Metric Strip */}
      <div className="mb-3 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center">
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Điểm số' : 'Score'}</div>
          <div className="font-mono text-base font-black text-amber-300 tabular-nums">{score.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Chuỗi Combo' : 'Chain'}</div>
          <div className="font-mono text-base font-black text-emerald-300 tabular-nums">
            {combo > 1 ? `x${combo} 🔥` : 'x1'}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-base font-black text-sky-300 tabular-nums">{bestScore.toLocaleString()}</div>
        </div>
      </div>

      {/* Canvas Arena */}
      <div className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#C6A667]/35 bg-[#040E09] shadow-inner">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerMove={(e) => updateAimFromClient(e.clientX, e.clientY)}
          onPointerDown={(e) => {
            if (e.button === 2) {
              swapOrbs();
              return;
            }
            updateAimFromClient(e.clientX, e.clientY);
            fireOrb();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            swapOrbs();
          }}
          className="block w-full h-auto touch-none cursor-crosshair select-none"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/72 p-6 text-center backdrop-blur-[2px]">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-600 text-[#1b1202] shadow-lg shadow-amber-500/35">
              <Sparkles className="h-7 w-7" />
            </div>
            <h3 className="font-serif text-2xl font-black text-[#FDE68A]">ROAR Zuma Temple</h3>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-white/80">
              {isVi
                ? 'Ngắm bắn tạo chuỗi 3+ viên bi cùng màu trước khi đoàn bi chạm miệng Phin Vàng. Ăn Bom Nổ, Băng Giá & Đảo Ngược để tạo Chain x5!'
                : 'Shoot orbs to match 3+ of the same color before the chain reaches the Golden Phin Totem. Trigger Bomb, Freeze & Reverse orbs!'}
            </p>
            <button
              type="button"
              onClick={() => {
                ensureAudioOnInteraction();
                phaseRef.current = 'playing';
                setPhase('playing');
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-3 text-sm font-black text-[#1c1303] shadow-lg shadow-amber-500/30 hover:brightness-105 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Bắt Đầu Màn ${stage}` : `Start Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageclear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={combo >= 3 ? 3 : 2}
            bonusText={`+${150 + stage * 45} pts`}
            nextPreview={
              isVi
                ? 'Đường ray cổ tự mới · Tốc độ cao hơn'
                : 'New temple spiral track · Faster chain'
            }
            isVi={isVi}
            onNextStage={() => setupStage(stage + 1, false, true)}
            onReplayStage={() => setupStage(stage, false, true)}
          />
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 p-6 text-center backdrop-blur-sm">
            <Trophy className="mb-2 h-11 w-11 text-amber-300" />
            <h3 className="text-2xl font-black text-white">
              {isVi ? 'Đoàn Bi Đã Chạm Đích!' : 'The Chain Reached the Totem!'}
            </h3>
            <p className="mt-1 font-mono text-lg font-extrabold text-amber-300">
              {score.toLocaleString()} {isVi ? 'điểm' : 'pts'}
            </p>
            <button
              type="button"
              onClick={() => setupStage(stage, true, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-5 py-2.5 text-sm font-black text-[#1c1303] shadow-lg cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              {isVi ? 'Chơi Lại Ngay' : 'Play Again'}
            </button>
          </div>
        )}
      </div>

      {/* Reward Claim Footer */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C6A667]/25 bg-black/30 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-white/80">
          <Flame className="h-4 w-4 text-amber-400 shrink-0" />
          <span>
            {isVi
              ? `Đạt ${minScoreToWin} điểm để nhận quà ROAR (${remainingFreeToday} lượt miễn phí)`
              : `Reach ${minScoreToWin} pts to claim a ROAR reward (${remainingFreeToday} free left)`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {canClaimReal ? (
            <button
              type="button"
              disabled={claiming}
              onClick={() => handleClaim(remainingFreeToday <= 0)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#C6A667] px-3.5 py-2 font-black text-[#111111] hover:bg-[#d8b878] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Gift className="h-3.5 w-3.5" />
              {remainingFreeToday > 0
                ? isVi
                  ? 'Nhận Quà Miễn Phí'
                  : 'Claim Free Gift'
                : isVi
                ? `Đổi ${extraCost}đ Nhận Quà`
                : `Claim (${extraCost} pts)`}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDemoClaim}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 font-bold text-white/85 hover:bg-white/15 cursor-pointer whitespace-nowrap"
            >
              <Gift className="h-3.5 w-3.5 text-amber-300" />
              {isVi ? 'Xem Quà Thử' : 'Preview Gift'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
