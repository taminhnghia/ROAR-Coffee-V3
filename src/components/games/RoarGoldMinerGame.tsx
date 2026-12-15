import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  Coins,
  Flame,
  Gift,
  Music,
  Pickaxe,
  Play,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { StageProgressBar } from './StageProgressUI';
import { gameSound } from './RoarGamesSound';
import {
  applyJuiceShake,
  createJuiceState,
  drawChillAtmosphere,
  drawJuiceOverlay,
  getPraiseByTier,
  stepJuice,
  triggerBombExplosion,
  triggerPraise,
} from './roarGameJuice';

interface RoarGoldMinerGameProps {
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
const PIVOT_X = W / 2;
const PIVOT_Y = 98;
const MAX_ROPE = 415;

type OreKind = 'gold_big' | 'gold_med' | 'gold_small' | 'diamond' | 'rock' | 'bag' | 'tnt' | 'mole';

interface MineItem {
  id: number;
  kind: OreKind;
  x: number;
  y: number;
  r: number;
  value: number;
  weight: number; // higher = heavier reel pull
  vx?: number;
  caught?: boolean;
}

function generateMineLevel(stageNum: number, diamondPolish: boolean, luckyClover: boolean): MineItem[] {
  const items: MineItem[] = [];
  let id = 1;
  const place = (kind: OreKind, r: number, value: number, weight: number, minY: number, maxY: number, vx = 0) => {
    for (let attempt = 0; attempt < 35; attempt++) {
      const x = 42 + Math.random() * (W - 84);
      const y = minY + Math.random() * (maxY - minY);
      const overlaps = items.some((it) => Math.hypot(it.x - x, it.y - y) < it.r + r + 14);
      if (!overlaps) {
        items.push({ id: id++, kind, x, y, r, value, weight, vx });
        return;
      }
    }
  };

  // Rich giant golden nuggets at deeper strata
  const bigGoldCount = Math.min(4, 2 + Math.floor(stageNum / 3));
  for (let i = 0; i < bigGoldCount; i++) place('gold_big', 28, 500, 4.3, 315, 470);

  // Sparkling Highland Diamonds (fast & high value!)
  const diamondCount = Math.min(5, 2 + Math.floor(stageNum * 0.6));
  const dVal = diamondPolish ? 900 : 650;
  for (let i = 0; i < diamondCount; i++) place('diamond', 13, dVal, 1.15, 230, 468);

  // Medium & small gold nuggets
  for (let i = 0; i < 4; i++) place('gold_med', 19, 250, 2.5, 195, 430);
  for (let i = 0; i < 3; i++) place('gold_small', 13, 120, 1.5, 175, 360);

  // Mystery Lucky Bags
  for (let i = 0; i < 2; i++) {
    const val = luckyClover ? 480 : 180 + Math.floor(Math.random() * 280);
    place('bag', 16, val, 1.7, 210, 420);
  }

  // Scurrying Treasure Moles on Stage 2+
  if (stageNum >= 2) {
    const moles = Math.min(3, Math.floor(stageNum / 2));
    for (let i = 0; i < moles; i++) {
      place('mole', 15, 380, 1.35, 230, 405, (i % 2 === 0 ? 1 : -1) * (1.1 + stageNum * 0.12));
    }
  }

  // Explosive TNT Barrels near clusters
  const tntCount = Math.min(3, 1 + Math.floor(stageNum / 3));
  for (let i = 0; i < tntCount; i++) place('tnt', 17, 0, 1.2, 235, 415);

  // Heavy basalt rocks
  const rockCount = Math.min(6, 3 + Math.floor(stageNum * 0.6));
  for (let i = 0; i < rockCount; i++) place('rock', 22, 35, 4.8, 190, 430);

  return items;
}

export const RoarGoldMinerGame: React.FC<RoarGoldMinerGameProps> = ({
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
  const minScoreToWin = config?.min_score_to_win ?? 650;
  const extraCost = config?.extra_play_cost_points ?? 20;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(W, H, 20));
  const itemsRef = useRef<MineItem[]>([]);

  const [stage, setStage] = useState(Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState(Math.max(1, savedProgress?.max_level || 1));
  const [gold, setGold] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [goalGold, setGoalGold] = useState(650);
  const [timeLeft, setTimeLeft] = useState(45);
  const [dynamite, setDynamite] = useState(1);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'shop' | 'gameover'>('ready');
  const [soundOn, setSoundOn] = useState(true);
  const [bgmOn, setBgmOn] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  // Shop upgrades for next stage
  const [hasStrength, setHasStrength] = useState(false);
  const [hasPolish, setHasPolish] = useState(false);
  const [hasClover, setHasClover] = useState(false);

  const stageRef = useRef(stage);
  const goldRef = useRef(0);
  const goalRef = useRef(650);
  const timeRef = useRef(45);
  const dynamiteRef = useRef(1);
  const phaseRef = useRef<'ready' | 'playing' | 'shop' | 'gameover'>('ready');
  const soundRef = useRef(true);
  const strengthRef = useRef(false);

  const clawRef = useRef<{
    angle: number;
    angleDir: number;
    len: number;
    state: 'swing' | 'extend' | 'retract';
    grabbed: MineItem | null;
  }>({
    angle: 0,
    angleDir: 1,
    len: 42,
    state: 'swing',
    grabbed: null,
  });

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    return () => {
      if (gameSound.getActiveBgmTrack() === 'miner') {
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
    const resolvedBest = Math.max(bestScore, gold);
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
  }, [stage, maxStage, bestScore, gold]);

  const ensureBgm = useCallback(() => {
    if (soundRef.current && gameSound.getActiveBgmTrack() !== 'miner') {
      const ok = gameSound.startGameBgm('miner');
      if (ok) setBgmOn(true);
    }
  }, []);

  const setupStage = useCallback(
    (stageNum: number, resetRun = false, autoStart = true, polish = false, clover = false, strength = false) => {
      stageRef.current = stageNum;
      setStage(stageNum);
      setMaxStage((m) => Math.max(m, stageNum));
      if (resetRun) {
        goldRef.current = 0;
        setGold(0);
        setClaimed(false);
        dynamiteRef.current = 1;
        setDynamite(1);
        setHasStrength(false);
        setHasPolish(false);
        setHasClover(false);
        strengthRef.current = false;
      } else {
        strengthRef.current = strength;
      }

      const target = resetRun
        ? 650
        : goldRef.current + 650 + stageNum * 260;
      goalRef.current = target;
      setGoalGold(target);
      timeRef.current = 45;
      setTimeLeft(45);
      itemsRef.current = generateMineLevel(stageNum, polish, clover);
      clawRef.current = { angle: 0, angleDir: 1, len: 42, state: 'swing', grabbed: null };

      const nextP = autoStart ? 'playing' : 'ready';
      phaseRef.current = nextP;
      setPhase(nextP);
    },
    []
  );

  useEffect(() => {
    setupStage(Math.max(1, savedProgress?.current_level || 1), true, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const launchOrBlast = useCallback(() => {
    if (phaseRef.current === 'ready') {
      ensureBgm();
      phaseRef.current = 'playing';
      setPhase('playing');
      return;
    }
    if (phaseRef.current !== 'playing') return;
    ensureBgm();
    const claw = clawRef.current;

    if (claw.state === 'swing') {
      claw.state = 'extend';
      if (soundRef.current) gameSound.minerLaunch();
    } else if (claw.state === 'retract' && claw.grabbed && dynamiteRef.current > 0) {
      // Throw dynamite to blow up heavy unwanted rock!
      const tipX = PIVOT_X + Math.sin(claw.angle) * claw.len;
      const tipY = PIVOT_Y + Math.cos(claw.angle) * claw.len;
      dynamiteRef.current -= 1;
      setDynamite(dynamiteRef.current);
      claw.grabbed = null;
      triggerBombExplosion(juiceRef.current, tipX, tipY, 'mega', '#FB923C');
      triggerPraise(juiceRef.current, 'BOOM!', tipX, tipY - 18, 'fire');
      if (soundRef.current) gameSound.megaBombBlast();
    }
  }, [ensureBgm]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowDown') {
        e.preventDefault();
        launchOrBlast();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [launchOrBlast]);

  // Countdown timer
  useEffect(() => {
    const iv = window.setInterval(() => {
      if (phaseRef.current !== 'playing') return;
      timeRef.current = Math.max(0, timeRef.current - 1);
      setTimeLeft(timeRef.current);
      if (timeRef.current <= 0) {
        if (goldRef.current >= goalRef.current) {
          phaseRef.current = 'shop';
          setPhase('shop');
          setHasStrength(false);
          setHasPolish(false);
          setHasClover(false);
          setShowFireworks(true);
          window.setTimeout(() => setShowFireworks(false), 2600);
          if (soundRef.current) gameSound.victoryFanfare();
        } else {
          phaseRef.current = 'gameover';
          setPhase('gameover');
          if (soundRef.current) gameSound.gameOver();
        }
      }
    }, 1000);
    return () => window.clearInterval(iv);
  }, []);

  // Main 60fps loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;

    const loop = () => {
      const juice = juiceRef.current;
      const claw = clawRef.current;
      const items = itemsRef.current;

      if (phaseRef.current === 'playing') {
        // Scurrying treasure moles walk horizontally
        for (const it of items) {
          if (it.kind === 'mole' && it.vx) {
            it.x += it.vx;
            if (it.x < 34 || it.x > W - 34) it.vx *= -1;
          }
        }

        // Claw state machine
        if (claw.state === 'swing') {
          claw.angle += claw.angleDir * 0.024;
          if (claw.angle > 1.24) {
            claw.angle = 1.24;
            claw.angleDir = -1;
          } else if (claw.angle < -1.24) {
            claw.angle = -1.24;
            claw.angleDir = 1;
          }
        } else if (claw.state === 'extend') {
          claw.len += 7.6;
          const tipX = PIVOT_X + Math.sin(claw.angle) * claw.len;
          const tipY = PIVOT_Y + Math.cos(claw.angle) * claw.len;

          if (tipX < 14 || tipX > W - 14 || tipY > H - 14 || claw.len >= MAX_ROPE) {
            claw.state = 'retract';
          } else {
            // Check item grab
            for (let i = 0; i < items.length; i++) {
              const it = items[i];
              if (Math.hypot(tipX - it.x, tipY - it.y) < it.r + 10) {
                items.splice(i, 1);
                if (it.kind === 'tnt') {
                  // TNT chain blast converts nearby rocks & grants bonus gold!
                  triggerBombExplosion(juice, it.x, it.y, 'mega', '#FB923C');
                  if (soundRef.current) gameSound.minerGrab('tnt');
                  let blastedBonus = 0;
                  for (let j = items.length - 1; j >= 0; j--) {
                    if (Math.hypot(items[j].x - it.x, items[j].y - it.y) < 105) {
                      blastedBonus += items[j].kind === 'rock' ? 90 : Math.round(items[j].value * 0.65);
                      items.splice(j, 1);
                    }
                  }
                  if (blastedBonus > 0) {
                    goldRef.current += blastedBonus;
                    setGold(goldRef.current);
                    setBestScore((b) => Math.max(b, goldRef.current));
                    triggerPraise(juice, `TNT +$${blastedBonus}!`, it.x, it.y - 20, 'fire');
                  }
                  claw.grabbed = null;
                  claw.state = 'retract';
                } else {
                  claw.grabbed = it;
                  claw.state = 'retract';
                  const sKind =
                    it.kind === 'diamond'
                      ? 'diamond'
                      : it.kind === 'rock'
                      ? 'rock'
                      : it.kind === 'bag'
                      ? 'bag'
                      : 'gold';
                  if (soundRef.current) gameSound.minerGrab(sKind);
                }
                break;
              }
            }
          }
        } else if (claw.state === 'retract') {
          const boost = strengthRef.current ? 1.85 : 1;
          const speed = claw.grabbed ? (8.6 * boost) / claw.grabbed.weight : 10.5;
          claw.len -= speed;
          if (claw.len <= 42) {
            claw.len = 42;
            claw.state = 'swing';
            if (claw.grabbed) {
              const val = claw.grabbed.value;
              goldRef.current += val;
              setGold(goldRef.current);
              setBestScore((b) => Math.max(b, goldRef.current));
              if (soundRef.current) gameSound.minerCashIn();
              if (val >= 500) {
                const praise = getPraiseByTier(val >= 650 ? 4 : 3, isVi);
                triggerPraise(juice, praise.text, PIVOT_X, PIVOT_Y + 42, 'gold', `+$${val}`);
              } else {
                triggerPraise(juice, `+$${val}`, PIVOT_X, PIVOT_Y + 42, 'emerald');
              }
              claw.grabbed = null;

              // Early clear if all treasure mined and quota met
              const valuableLeft = items.some((x) => x.kind !== 'rock' && x.kind !== 'tnt');
              if (!valuableLeft && goldRef.current >= goalRef.current) {
                const timeBonus = timeRef.current * 15;
                goldRef.current += timeBonus;
                setGold(goldRef.current);
                setBestScore((b) => Math.max(b, goldRef.current));
                phaseRef.current = 'shop';
                setPhase('shop');
                setHasStrength(false);
                setHasPolish(false);
                setHasClover(false);
                setShowFireworks(true);
                window.setTimeout(() => setShowFireworks(false), 2600);
                if (soundRef.current) gameSound.victoryFanfare();
              }
            }
          }
        }
      }

      stepJuice(juice, W, H);

      // --- RENDER HIGHLAND MINE ---
      ctx.save();
      // Sunset Dak Lak sky above ground
      const skyG = ctx.createLinearGradient(0, 0, 0, 118);
      skyG.addColorStop(0, '#0F2E22');
      skyG.addColorStop(0.6, '#1E4631');
      skyG.addColorStop(1, '#784421');
      ctx.fillStyle = skyG;
      ctx.fillRect(0, 0, W, 118);

      // Subterranean basalt soil strata
      const earthG = ctx.createLinearGradient(0, 118, 0, H);
      earthG.addColorStop(0, '#4E2C18');
      earthG.addColorStop(0.35, '#331B0E');
      earthG.addColorStop(0.75, '#211108');
      earthG.addColorStop(1, '#120904');
      ctx.fillStyle = earthG;
      ctx.fillRect(0, 118, W, H - 118);

      // Grass/basalt surface rim
      ctx.fillStyle = '#C6A667';
      ctx.fillRect(0, 114, W, 5);

      drawChillAtmosphere(ctx, juice, W, H);
      applyJuiceShake(ctx, juice, W, H);

      // Wooden Mining Hoist Rig at top center
      ctx.save();
      ctx.fillStyle = '#6B3E1E';
      ctx.fillRect(PIVOT_X - 42, 62, 84, 52);
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 2;
      ctx.strokeRect(PIVOT_X - 42, 62, 84, 52);
      // Spinning brass pulley wheel
      ctx.translate(PIVOT_X, PIVOT_Y - 12);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#29150A';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☕', 0, 1);
      ctx.restore();

      const drawOre = (it: MineItem, ox = it.x, oy = it.y) => {
        ctx.save();
        ctx.translate(ox, oy);
        if (it.kind === 'gold_big' || it.kind === 'gold_med' || it.kind === 'gold_small') {
          const g = ctx.createRadialGradient(-it.r * 0.3, -it.r * 0.3, 2, 0, 0, it.r);
          g.addColorStop(0, '#FEF9C3');
          g.addColorStop(0.45, '#FACC15');
          g.addColorStop(1, '#A16207');
          ctx.fillStyle = g;
          ctx.shadowColor = 'rgba(250, 204, 21, 0.45)';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.ellipse(0, 0, it.r, it.r * 0.82, 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#713F12';
          ctx.font = `900 ${Math.max(10, Math.round(it.r * 0.55))}px monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('$', 0, 1);
        } else if (it.kind === 'diamond') {
          ctx.shadowColor = '#38BDF8';
          ctx.shadowBlur = 14;
          const dg = ctx.createLinearGradient(-it.r, -it.r, it.r, it.r);
          dg.addColorStop(0, '#FFFFFF');
          dg.addColorStop(0.45, '#7DD3FC');
          dg.addColorStop(1, '#0284C7');
          ctx.fillStyle = dg;
          ctx.beginPath();
          ctx.moveTo(0, -it.r);
          ctx.lineTo(it.r * 0.95, -it.r * 0.15);
          ctx.lineTo(0, it.r);
          ctx.lineTo(-it.r * 0.95, -it.r * 0.15);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (it.kind === 'rock') {
          const rg = ctx.createRadialGradient(-5, -5, 2, 0, 0, it.r);
          rg.addColorStop(0, '#78716C');
          rg.addColorStop(1, '#292524');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.arc(0, 0, it.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#57534E';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (it.kind === 'tnt') {
          ctx.fillStyle = '#DC2626';
          ctx.beginPath();
          ctx.roundRect(-14, -16, 28, 32, 5);
          ctx.fill();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.font = '900 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('TNT', 0, 1);
        } else if (it.kind === 'bag') {
          ctx.fillStyle = '#B45309';
          ctx.beginPath();
          ctx.arc(0, 2, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FDE68A';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.font = '900 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('?', 0, 2);
        } else if (it.kind === 'mole') {
          ctx.fillStyle = '#A855F7';
          ctx.beginPath();
          ctx.ellipse(0, 0, 16, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FDE047';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('💎', 0, 1);
        }
        ctx.restore();
      };

      for (const it of items) drawOre(it);

      // Draw Grapple Rope & Brass Claw
      const tipX = PIVOT_X + Math.sin(claw.angle) * claw.len;
      const tipY = PIVOT_Y + Math.cos(claw.angle) * claw.len;

      ctx.save();
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(PIVOT_X, PIVOT_Y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Claw prongs
      ctx.translate(tipX, tipY);
      ctx.rotate(-claw.angle);
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      const spread = claw.grabbed ? 0.3 : 0.65;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-14 * spread, 15);
      ctx.lineTo(-8 * spread, 23);
      ctx.moveTo(0, 0);
      ctx.lineTo(14 * spread, 15);
      ctx.lineTo(8 * spread, 23);
      ctx.stroke();
      ctx.restore();

      if (claw.grabbed) {
        drawOre(claw.grabbed, tipX + Math.sin(claw.angle) * 14, tipY + Math.cos(claw.angle) * 14);
      }

      drawJuiceOverlay(ctx, juice, W, H);
      ctx.restore();

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [isVi]);

  const buyUpgrade = (cost: number, kind: 'strength' | 'polish' | 'clover' | 'dynamite') => {
    if (goldRef.current < cost) return;
    goldRef.current -= cost;
    setGold(goldRef.current);
    if (kind === 'strength') setHasStrength(true);
    if (kind === 'polish') setHasPolish(true);
    if (kind === 'clover') setHasClover(true);
    if (kind === 'dynamite') {
      dynamiteRef.current += 1;
      setDynamite(dynamiteRef.current);
    }
    if (soundRef.current) gameSound.minerCashIn();
  };

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(useExtra, goldRef.current);
      if (res?.won) setClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const canClaimReal = gold >= minScoreToWin && !claimed;

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0A2218] via-[#071710] to-[#040D09] p-3.5 sm:p-5 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-serif text-base sm:text-lg font-bold text-[#FDE68A]">
            {isVi ? 'ROAR Đào Vàng · Mỏ Bazan Tây Nguyên' : 'ROAR Gold Miner · Highland Dig'}
          </h2>
          <p className="text-[11px] text-white/65">
            {isVi
              ? 'Chạm / Space thả móc gắp Vàng & Kim Cương · Chạm khi đang kéo đá để ném mìn TNT!'
              : 'Tap / Space to launch grapple claw · Tap while reeling heavy rock to toss Dynamite!'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const active = gameSound.toggleGameBgm('miner');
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

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={gold}
        progressTarget={goalGold}
        unitLabel="$"
        challengeNote={isVi ? 'Đạt chỉ tiêu để mở Shop nâng cấp' : 'Beat quota to unlock Upgrade Shop'}
        isVi={isVi}
        onSelectStage={(s) => setupStage(s, false, true)}
      />

      <div className="mb-3 grid grid-cols-4 gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-center">
        <div>
          <div className="text-[10px] text-white/55 flex items-center justify-center gap-0.5">
            <Coins className="h-3 w-3 text-amber-300" /> {isVi ? 'Tiền Vàng' : 'Gold'}
          </div>
          <div className="font-mono text-sm sm:text-base font-black text-amber-300 tabular-nums">${gold.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[10px] text-white/55 flex items-center justify-center gap-0.5">
            <Clock className="h-3 w-3 text-sky-300" /> {isVi ? 'Còn lại' : 'Time'}
          </div>
          <div className={`font-mono text-sm sm:text-base font-black tabular-nums ${timeLeft <= 10 ? 'text-rose-400' : 'text-sky-300'}`}>
            {timeLeft}s
          </div>
        </div>
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Mìn TNT' : 'TNT'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-orange-300 tabular-nums">🧨 x{dynamite}</div>
        </div>
        <div>
          <div className="text-[10px] text-white/55">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-sm sm:text-base font-black text-emerald-300 tabular-nums">${bestScore.toLocaleString()}</div>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#C6A667]/35 bg-[#120904]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={() => launchOrBlast()}
          className="block w-full h-auto touch-none cursor-pointer select-none"
        />

        {phase === 'ready' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/74 p-6 text-center backdrop-blur-[2px]">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-yellow-600 text-[#1b1202] shadow-lg">
              <Pickaxe className="h-7 w-7" />
            </div>
            <h3 className="font-serif text-2xl font-black text-[#FDE68A]">ROAR Đào Vàng</h3>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-white/80">
              {isVi
                ? 'Canh góc móc kéo Vàng Khối, Kim Cương & Chuột Kho Báu đạt chỉ tiêu trước khi hết giờ. Qua màn vào Shop mua Tăng Lực & Mìn!'
                : 'Time your swinging grapple to haul Giant Gold, Diamonds & Treasure Moles before time runs out. Visit the Upgrade Shop between mines!'}
            </p>
            <button
              type="button"
              onClick={() => {
                ensureBgm();
                phaseRef.current = 'playing';
                setPhase('playing');
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-3 text-sm font-black text-[#1c1303] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Đào Mỏ Màn ${stage}` : `Start Mine ${stage}`}
            </button>
          </div>
        )}

        {/* Between-Stage Upgrade Shop */}
        {phase === 'shop' && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/84 p-4 backdrop-blur-sm">
            <div className="mb-2 text-center">
              <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                <ShoppingBag className="h-4 w-4" />
                {isVi ? `QUA MÀN ${stage}! · CỬA HÀNG THỢ MỎ` : `STAGE ${stage} CLEARED! · MINER SHOP`}
              </div>
              <div className="font-mono text-base font-black text-amber-300 mt-0.5">
                {isVi ? `Ngân sách: $${gold.toLocaleString()}` : `Balance: $${gold.toLocaleString()}`}
              </div>
            </div>

            <div className="w-full max-w-xs grid grid-cols-2 gap-2 my-2">
              <button
                type="button"
                disabled={hasStrength || gold < 220}
                onClick={() => buyUpgrade(220, 'strength')}
                className="rounded-xl border border-amber-400/35 bg-[#152f22] p-2.5 text-left disabled:opacity-45 hover:bg-[#1c3e2d] cursor-pointer"
              >
                <div className="text-base">☕</div>
                <div className="text-xs font-black text-amber-200">{isVi ? 'Espresso Tăng Lực' : 'Espresso Tonic'}</div>
                <div className="text-[10px] text-white/70">{isVi ? 'Kéo vàng siêu nhanh' : '2x faster reel'}</div>
                <div className="mt-1 font-mono text-xs font-bold text-emerald-300">{hasStrength ? '✓ OWNED' : '$220'}</div>
              </button>

              <button
                type="button"
                disabled={hasPolish || gold < 260}
                onClick={() => buyUpgrade(260, 'polish')}
                className="rounded-xl border border-sky-400/35 bg-[#152f22] p-2.5 text-left disabled:opacity-45 hover:bg-[#1c3e2d] cursor-pointer"
              >
                <div className="text-base">💎</div>
                <div className="text-xs font-black text-sky-200">{isVi ? 'Đánh Bóng Kim Cương' : 'Diamond Polish'}</div>
                <div className="text-[10px] text-white/70">{isVi ? 'Kim cương giá $900' : 'Diamonds worth $900'}</div>
                <div className="mt-1 font-mono text-xs font-bold text-emerald-300">{hasPolish ? '✓ OWNED' : '$260'}</div>
              </button>

              <button
                type="button"
                disabled={hasClover || gold < 180}
                onClick={() => buyUpgrade(180, 'clover')}
                className="rounded-xl border border-emerald-400/35 bg-[#152f22] p-2.5 text-left disabled:opacity-45 hover:bg-[#1c3e2d] cursor-pointer"
              >
                <div className="text-base">🍀</div>
                <div className="text-xs font-black text-emerald-200">{isVi ? 'Cỏ 4 Lá May Mắn' : 'Lucky Clover'}</div>
                <div className="text-[10px] text-white/70">{isVi ? 'Túi bí ẩn luôn $480' : 'Mystery bags = $480'}</div>
                <div className="mt-1 font-mono text-xs font-bold text-emerald-300">{hasClover ? '✓ OWNED' : '$180'}</div>
              </button>

              <button
                type="button"
                disabled={gold < 150}
                onClick={() => buyUpgrade(150, 'dynamite')}
                className="rounded-xl border border-orange-400/35 bg-[#152f22] p-2.5 text-left disabled:opacity-45 hover:bg-[#1c3e2d] cursor-pointer"
              >
                <div className="text-base">🧨</div>
                <div className="text-xs font-black text-orange-200">{isVi ? '+1 Mìn Phá Đá' : '+1 Dynamite'}</div>
                <div className="text-[10px] text-white/70">{isVi ? `Đang có: x${dynamite}` : `Stock: x${dynamite}`}</div>
                <div className="mt-1 font-mono text-xs font-bold text-emerald-300">$150</div>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setupStage(stage + 1, false, true, hasPolish, hasClover, hasStrength)}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#1c1303] shadow-lg cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {isVi ? `Xuống Mỏ Màn ${stage + 1} →` : `Enter Mine ${stage + 1} →`}
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/82 p-6 text-center backdrop-blur-sm">
            <Trophy className="mb-2 h-11 w-11 text-amber-300" />
            <h3 className="text-2xl font-black text-white">{isVi ? 'Chưa Đủ Chỉ Tiêu Mỏ!' : 'Quota Not Reached!'}</h3>
            <p className="mt-1 font-mono text-lg font-extrabold text-amber-300">
              ${gold.toLocaleString()} / ${goalGold.toLocaleString()}
            </p>
            <button
              type="button"
              onClick={() => setupStage(1, true, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-5 py-2.5 text-sm font-black text-[#1c1303] shadow-lg cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              {isVi ? 'Đào Lại Từ Màn 1' : 'Dig Again'}
            </button>
          </div>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C6A667]/25 bg-black/30 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-white/80">
          <Flame className="h-4 w-4 text-amber-400 shrink-0" />
          <span>
            {isVi
              ? `Đạt $${minScoreToWin} vàng để nhận quà ROAR (${remainingFreeToday} lượt miễn phí)`
              : `Reach $${minScoreToWin} gold to claim a ROAR reward (${remainingFreeToday} free left)`}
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
              onClick={() => rewards.length > 0 && onDemoResult(rewards[Math.floor(Math.random() * rewards.length)])}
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
