import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FastForward,
  Flame,
  Gift,
  Heart,
  Music,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  TrendingUp,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar, getDifficultyTier } from './StageProgressUI';
import { gameSound } from './RoarGamesSound';
import {
  createJuiceState,
  drawChillAtmosphere,
  drawJuiceOverlay,
  stepJuice,
  triggerBombExplosion,
  triggerPraise,
} from './roarGameJuice';

interface RoarTowerGameProps {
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

const W = 520;
const H = 340;

type TowerKind = 'espresso' | 'coldbrew' | 'phin' | 'matcha';

const TOWER_SPECS: Record<
  TowerKind,
  {
    nameVi: string;
    nameEn: string;
    cost: number;
    range: number;
    damage: number;
    cooldown: number;
    color: string;
    emoji: string;
    roleVi: string;
    roleEn: string;
  }
> = {
  espresso: { nameVi: 'Espresso', nameEn: 'Espresso', cost: 45, range: 112, damage: 18, cooldown: 19, color: '#D97706', emoji: '☕', roleVi: 'Bắn nhanh', roleEn: 'Rapid' },
  coldbrew: { nameVi: 'Cold Brew', nameEn: 'Cold Brew', cost: 65, range: 108, damage: 13, cooldown: 26, color: '#38BDF8', emoji: '🧊', roleVi: 'Làm chậm', roleEn: 'Slow' },
  phin: { nameVi: 'Phin Pháo', nameEn: 'Phin Cannon', cost: 85, range: 120, damage: 42, cooldown: 48, color: '#F59E0B', emoji: '💥', roleVi: 'Nổ diện rộng', roleEn: 'Splash AoE' },
  matcha: { nameVi: 'Matcha Tia', nameEn: 'Matcha Laser', cost: 115, range: 145, damage: 34, cooldown: 22, color: '#34D399', emoji: '🍵', roleVi: 'Xuyên giáp', roleEn: 'Armor Pierce' },
};

interface MapLayout {
  nameVi: string;
  nameEn: string;
  bgTop: string;
  bgBottom: string;
  roadColor: string;
  waypoints: Array<[number, number]>;
  pads: Array<{ id: number; x: number; y: number }>;
}

const MAPS: MapLayout[] = [
  {
    nameVi: 'Đường Đèo Ban Mê',
    nameEn: 'Ban Me Ridge Road',
    bgTop: '#0C3422',
    bgBottom: '#082316',
    roadColor: '#4A3121',
    waypoints: [
      [0, 88],
      [148, 88],
      [148, 252],
      [338, 252],
      [338, 108],
      [520, 108],
    ],
    pads: [
      { id: 1, x: 86, y: 152 },
      { id: 2, x: 215, y: 122 },
      { id: 3, x: 215, y: 194 },
      { id: 4, x: 278, y: 188 },
      { id: 5, x: 398, y: 176 },
      { id: 6, x: 408, y: 54 },
      { id: 7, x: 96, y: 274 },
      { id: 8, x: 274, y: 302 },
    ],
  },
  {
    nameVi: 'Hẻm Chữ S Đà Lạt',
    nameEn: 'Da Lat S-Curve Canyon',
    bgTop: '#0B2D36',
    bgBottom: '#071D26',
    roadColor: '#3F3229',
    waypoints: [
      [0, 62],
      [405, 62],
      [405, 170],
      [115, 170],
      [115, 282],
      [520, 282],
    ],
    pads: [
      { id: 1, x: 118, y: 114 },
      { id: 2, x: 235, y: 114 },
      { id: 3, x: 342, y: 114 },
      { id: 4, x: 188, y: 224 },
      { id: 5, x: 308, y: 224 },
      { id: 6, x: 458, y: 118 },
      { id: 7, x: 458, y: 224 },
      { id: 8, x: 56, y: 224 },
    ],
  },
  {
    nameVi: 'Chốt Bazan Đắk Lắk',
    nameEn: 'Dak Lak Basalt Switchback',
    bgTop: '#241812',
    bgBottom: '#140C09',
    roadColor: '#5C3A21',
    waypoints: [
      [0, 270],
      [112, 270],
      [112, 74],
      [256, 74],
      [256, 266],
      [396, 266],
      [396, 110],
      [520, 110],
    ],
    pads: [
      { id: 1, x: 58, y: 186 },
      { id: 2, x: 184, y: 138 },
      { id: 3, x: 184, y: 222 },
      { id: 4, x: 326, y: 138 },
      { id: 5, x: 326, y: 212 },
      { id: 6, x: 454, y: 182 },
      { id: 7, x: 184, y: 298 },
      { id: 8, x: 326, y: 54 },
    ],
  },
  {
    nameVi: 'Thành Cổ Sêrêpốk',
    nameEn: 'Serepok Spiral Fortress',
    bgTop: '#16112B',
    bgBottom: '#0B091A',
    roadColor: '#47362A',
    waypoints: [
      [0, 56],
      [450, 56],
      [450, 292],
      [78, 292],
      [78, 134],
      [352, 134],
      [352, 218],
      [520, 218],
    ],
    pads: [
      { id: 1, x: 175, y: 95 },
      { id: 2, x: 295, y: 95 },
      { id: 3, x: 400, y: 112 },
      { id: 4, x: 155, y: 188 },
      { id: 5, x: 255, y: 188 },
      { id: 6, x: 255, y: 248 },
      { id: 7, x: 400, y: 256 },
      { id: 8, x: 155, y: 248 },
    ],
  },
];

interface TowerStageConfig {
  stage: number;
  map: MapLayout;
  totalWaves: number;
  startGold: number;
  startLives: number;
  hpScale: number;
  speedScale: number;
  noteVi: string;
  noteEn: string;
}

function getTowerStage(stage: number): TowerStageConfig {
  const map = MAPS[(stage - 1) % MAPS.length];
  const totalWaves = Math.min(10, 4 + Math.floor((stage - 1) * 0.6));
  const startGold = 155 + Math.min(90, (stage - 1) * 8);
  const startLives = Math.max(8, 14 - Math.floor((stage - 1) / 3));
  const hpScale = 1 + (stage - 1) * 0.24;
  const speedScale = 1 + Math.min(0.45, (stage - 1) * 0.04);
  const noteVi = `${map.nameVi} · ${totalWaves} đợt`;
  const noteEn = `${map.nameEn} · ${totalWaves} waves`;
  return { stage, map, totalWaves, startGold, startLives, hpScale, speedScale, noteVi, noteEn };
}

type EnemyKind = 'walker' | 'runner' | 'tank' | 'healer' | 'boss';

interface TowerObj {
  padId: number;
  x: number;
  y: number;
  kind: TowerKind;
  level: number;
  cd: number;
  totalSpent: number;
}

interface EnemyObj {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  wpIdx: number;
  hp: number;
  maxHp: number;
  armor: number;
  speed: number;
  slowTimer: number;
  stunTimer: number;
  reward: number;
  lifeDamage: number;
}

interface BulletObj {
  x: number;
  y: number;
  tx: number;
  ty: number;
  targetId: number;
  damage: number;
  kind: TowerKind;
  color: string;
}

interface BeamEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  ttl: number;
}

export const RoarTowerGame: React.FC<RoarTowerGameProps> = ({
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
  const minScore = Number(config?.min_score_to_win || 350);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const initialStage = Math.max(1, savedProgress?.current_level || 1);
  const [stage, setStage] = useState(initialStage);
  const [maxStage, setMaxStage] = useState(() => Math.max(initialStage, savedProgress?.max_level || 1));
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stage_clear' | 'lost'>('ready');
  const [selectedTool, setSelectedTool] = useState<TowerKind>('espresso');
  const [inspectedPadId, setInspectedPadId] = useState<number | null>(null);
  const [speedMult, setSpeedMult] = useState<1 | 2>(1);
  const [overdriveCd, setOverdriveCd] = useState(0); // 0 = ready
  const [overdriveActive, setOverdriveActive] = useState(false);
  const [beansGold, setBeansGold] = useState(() => getTowerStage(initialStage).startGold);
  const [lives, setLives] = useState(() => getTowerStage(initialStage).startLives);
  const [wave, setWave] = useState(1);
  const [score, setScore] = useState(0);
  const [clearStars, setClearStars] = useState<1 | 2 | 3>(3);
  const [clearBonus, setClearBonus] = useState(0);
  const [bestScore, setBestScore] = useState(() => Math.max(0, savedProgress?.best_score || 0));
  const [muted, setMuted] = useState(gameSound.muted);
  const [bgmOn, setBgmOn] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimMessage, setClaimMessage] = useState<string | null>(null);
  const [showFireworks, setShowFireworks] = useState(false);
  const [hudTick, setHudTick] = useState(0);

  const stageCfg = useMemo(() => getTowerStage(stage), [stage]);
  const nextStageCfg = useMemo(() => getTowerStage(stage + 1), [stage]);

  const simRef = useRef({
    stageCfg: getTowerStage(initialStage),
    phase: 'ready' as 'ready' | 'playing' | 'stage_clear' | 'lost',
    gold: getTowerStage(initialStage).startGold,
    lives: getTowerStage(initialStage).startLives,
    wave: 1,
    score: 0,
    speedMult: 1 as 1 | 2,
    overdriveTimer: 0,
    overdriveCooldown: 0,
    inspectedPadId: null as number | null,
    towers: [] as TowerObj[],
    enemies: [] as EnemyObj[],
    bullets: [] as BulletObj[],
    beams: [] as BeamEffect[],
    spawnQueue: [] as EnemyKind[],
    spawnTimer: 0,
    wavePause: 0,
    enemyId: 1,
    juice: createJuiceState(W, H, 16),
  });

  useEffect(() => {
    simRef.current.speedMult = speedMult;
  }, [speedMult]);

  useEffect(() => {
    simRef.current.inspectedPadId = inspectedPadId;
  }, [inspectedPadId]);

  useEffect(() => {
    return () => {
      if (gameSound.getActiveBgmTrack() === 'tower') gameSound.stopGameBgm();
    };
  }, []);

  const buildWaveQueue = (w: number, cfg: TowerStageConfig): EnemyKind[] => {
    const q: EnemyKind[] = [];
    const count = 6 + w * 2 + Math.floor(cfg.stage * 0.6);
    for (let i = 0; i < count; i++) {
      if (w >= 2 && i % 4 === 1) q.push('runner');
      else if (w >= 3 && i % 5 === 2) q.push('tank');
      else if (cfg.stage >= 3 && w >= 4 && i % 6 === 3) q.push('healer');
      else q.push('walker');
    }
    if (w === cfg.totalWaves || (cfg.stage >= 4 && w >= 3 && w % 3 === 0)) {
      q.push('boss');
    }
    return q;
  };

  const startStage = useCallback((targetStage: number, keepScore = false) => {
    const cfg = getTowerStage(targetStage);
    const s = simRef.current;
    s.stageCfg = cfg;
    s.phase = 'playing';
    s.gold = cfg.startGold;
    s.lives = cfg.startLives;
    s.wave = 1;
    if (!keepScore) s.score = 0;
    s.overdriveTimer = 0;
    s.overdriveCooldown = 0;
    s.inspectedPadId = null;
    s.towers = [];
    s.enemies = [];
    s.bullets = [];
    s.beams = [];
    s.spawnQueue = buildWaveQueue(1, cfg);
    s.spawnTimer = 28;
    s.wavePause = 0;
    s.enemyId = 1;
    s.juice = createJuiceState(W, H, 16);

    setStage(targetStage);
    setPhase('playing');
    setInspectedPadId(null);
    setBeansGold(cfg.startGold);
    setLives(cfg.startLives);
    setWave(1);
    setScore(s.score);
    setOverdriveCd(0);
    setOverdriveActive(false);
    setClaimMessage(null);
    setShowFireworks(false);
    gameSound.towerPlace();
  }, []);

  const triggerOverdrive = () => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.overdriveCooldown > 0) return;
    s.overdriveTimer = 300; // 5s at 60fps
    s.overdriveCooldown = 900; // 15s cooldown
    // Shockwave burst: stun + damage all enemies slightly
    for (const en of s.enemies) {
      en.hp -= 25 + s.stageCfg.stage * 6;
      en.stunTimer = 65;
    }
    triggerBombExplosion(s.juice, W / 2, H / 2, 'mega', '#FACC15');
    triggerPraise(s.juice, '⚡ ESPRESSO OVERDRIVE!', W / 2, 110, 'gold');
    gameSound.survivorLevelUp();
    setOverdriveActive(true);
    setOverdriveCd(15);
  };

  const callNextWaveEarly = () => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.spawnQueue.length > 0 || s.wave >= s.stageCfg.totalWaves) return;
    s.wave += 1;
    s.wavePause = 0;
    const bonusGold = 35 + s.stageCfg.stage * 3;
    s.gold += bonusGold;
    s.spawnQueue = buildWaveQueue(s.wave, s.stageCfg);
    s.spawnTimer = 15;
    setWave(s.wave);
    setBeansGold(s.gold);
    triggerPraise(s.juice, `WAVE ${s.wave} · +${bonusGold}🫘`, W / 2, 118, 'gold');
    gameSound.praiseChime(s.wave);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * W;
    const cy = ((e.clientY - rect.top) / rect.height) * H;

    for (const pad of s.stageCfg.map.pads) {
      if (Math.hypot(cx - pad.x, cy - pad.y) <= 24) {
        const existing = s.towers.find((t) => t.padId === pad.id);
        if (existing) {
          setInspectedPadId(pad.id);
          gameSound.tick();
          return;
        }
        const spec = TOWER_SPECS[selectedTool];
        if (s.gold >= spec.cost) {
          s.gold -= spec.cost;
          s.towers.push({
            padId: pad.id,
            x: pad.x,
            y: pad.y,
            kind: selectedTool,
            level: 1,
            cd: 0,
            totalSpent: spec.cost,
          });
          setBeansGold(s.gold);
          setInspectedPadId(pad.id);
          setHudTick((t) => t + 1);
          gameSound.towerPlace();
        } else {
          gameSound.cubeBlocked();
        }
        return;
      }
    }
    setInspectedPadId(null);
  };

  const upgradeInspectedTower = () => {
    const s = simRef.current;
    if (inspectedPadId == null) return;
    const tw = s.towers.find((t) => t.padId === inspectedPadId);
    if (!tw || tw.level >= 4) return;
    const cost = Math.round(TOWER_SPECS[tw.kind].cost * 0.85 * tw.level);
    if (s.gold < cost) {
      gameSound.cubeBlocked();
      return;
    }
    s.gold -= cost;
    tw.level += 1;
    tw.totalSpent += cost;
    setBeansGold(s.gold);
    setHudTick((t) => t + 1);
    gameSound.survivorLevelUp();
    triggerPraise(s.juice, `LV.${tw.level}!`, tw.x, tw.y - 16, 'gold');
  };

  const sellInspectedTower = () => {
    const s = simRef.current;
    if (inspectedPadId == null) return;
    const idx = s.towers.findIndex((t) => t.padId === inspectedPadId);
    if (idx === -1) return;
    const refund = Math.round(s.towers[idx].totalSpent * 0.72);
    s.gold += refund;
    s.towers.splice(idx, 1);
    setBeansGold(s.gold);
    setInspectedPadId(null);
    setHudTick((t) => t + 1);
    gameSound.coinClink();
  };

  useEffect(() => {
    let raf = 0;
    let tick = 0;

    const stepSimulation = () => {
      const s = simRef.current;
      const cfg = s.stageCfg;
      const waypoints = cfg.map.waypoints;

      if (s.overdriveTimer > 0) s.overdriveTimer--;
      if (s.overdriveCooldown > 0) s.overdriveCooldown--;

      // Spawn enemies
      if (s.spawnQueue.length > 0) {
        s.spawnTimer--;
        if (s.spawnTimer <= 0) {
          const kind = s.spawnQueue.shift()!;
          const baseHp = (46 + s.wave * 24) * cfg.hpScale;
          const stats: Record<EnemyKind, { hp: number; spd: number; armor: number; rew: number; dmg: number }> = {
            walker: { hp: baseHp, spd: 1.02 * cfg.speedScale, armor: 0, rew: 16, dmg: 1 },
            runner: { hp: baseHp * 0.65, spd: 1.62 * cfg.speedScale, armor: 0, rew: 18, dmg: 1 },
            tank: { hp: baseHp * 2.15, spd: 0.7 * cfg.speedScale, armor: 6, rew: 26, dmg: 2 },
            healer: { hp: baseHp * 1.15, spd: 0.96 * cfg.speedScale, armor: 2, rew: 24, dmg: 1 },
            boss: { hp: baseHp * 4.4, spd: 0.64 * cfg.speedScale, armor: 8, rew: 75, dmg: 4 },
          };
          const st = stats[kind];
          s.enemies.push({
            id: s.enemyId++,
            kind,
            x: waypoints[0][0],
            y: waypoints[0][1],
            wpIdx: 1,
            hp: st.hp,
            maxHp: st.hp,
            armor: st.armor,
            speed: st.spd,
            slowTimer: 0,
            stunTimer: 0,
            reward: st.rew,
            lifeDamage: st.dmg,
          });
          s.spawnTimer = Math.max(20, 48 - s.wave * 3 - cfg.stage);
        }
      } else if (s.enemies.length === 0) {
        if (s.wave >= cfg.totalWaves) {
          s.phase = 'stage_clear';
          const bonus = 140 + cfg.stage * 45 + s.lives * 22;
          s.score += bonus;
          const lifeRatio = s.lives / cfg.startLives;
          const stars: 1 | 2 | 3 = lifeRatio >= 0.85 ? 3 : lifeRatio >= 0.5 ? 2 : 1;
          setClearBonus(bonus);
          setClearStars(stars);
          setScore(s.score);
          setPhase('stage_clear');
          setShowFireworks(true);
          gameSound.victoryFanfare();

          const nextMax = Math.max(maxStage, cfg.stage + 1);
          const nextBest = Math.max(bestScore, s.score);
          setMaxStage(nextMax);
          setBestScore(nextBest);
          onSaveProgress?.({
            currentLevel: cfg.stage + 1,
            maxLevel: nextMax,
            bestScore: nextBest,
          });
          return;
        } else {
          s.wavePause++;
          if (s.wavePause > 72) {
            s.wave += 1;
            s.wavePause = 0;
            s.gold += 35 + cfg.stage * 3;
            s.spawnQueue = buildWaveQueue(s.wave, cfg);
            s.spawnTimer = 18;
            setWave(s.wave);
            setBeansGold(s.gold);
            triggerPraise(s.juice, `WAVE ${s.wave}/${cfg.totalWaves}!`, W / 2, 118, 'gold');
            gameSound.praiseChime(s.wave);
          }
        }
      }

      // Healer aura tick
      if (tick % 45 === 0) {
        for (const h of s.enemies) {
          if (h.kind !== 'healer') continue;
          for (const ally of s.enemies) {
            if (Math.hypot(ally.x - h.x, ally.y - h.y) <= 58) {
              ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.05);
            }
          }
        }
      }

      // Move enemies
      for (let i = s.enemies.length - 1; i >= 0; i--) {
        const en = s.enemies[i];
        if (en.slowTimer > 0) en.slowTimer--;
        if (en.stunTimer > 0) {
          en.stunTimer--;
          continue;
        }
        const target = waypoints[en.wpIdx];
        if (!target) {
          s.enemies.splice(i, 1);
          s.lives = Math.max(0, s.lives - en.lifeDamage);
          setLives(s.lives);
          gameSound.catchBad();
          if (s.lives <= 0) {
            s.phase = 'lost';
            setPhase('lost');
            gameSound.gameOver();
            if (s.score > bestScore) {
              setBestScore(s.score);
              onSaveProgress?.({ currentLevel: cfg.stage, maxLevel: Math.max(maxStage, cfg.stage), bestScore: s.score });
            }
            return;
          }
          continue;
        }
        const dx = target[0] - en.x;
        const dy = target[1] - en.y;
        const dist = Math.hypot(dx, dy);
        const spd = en.speed * (en.slowTimer > 0 ? 0.5 : 1);
        if (dist <= spd) {
          en.x = target[0];
          en.y = target[1];
          en.wpIdx++;
        } else {
          en.x += (dx / dist) * spd;
          en.y += (dy / dist) * spd;
        }
      }

      // Towers fire
      const fireRateBoost = s.overdriveTimer > 0 ? 0.55 : 1;
      for (const tw of s.towers) {
        if (tw.cd > 0) {
          tw.cd--;
          continue;
        }
        const spec = TOWER_SPECS[tw.kind];
        const range = spec.range + (tw.level - 1) * 16;
        let bestTarget: EnemyObj | null = null;
        let maxProgress = -1;
        for (const en of s.enemies) {
          if (Math.hypot(en.x - tw.x, en.y - tw.y) <= range) {
            const prog = en.wpIdx * 1000 - Math.hypot((waypoints[en.wpIdx]?.[0] || W) - en.x, (waypoints[en.wpIdx]?.[1] || H) - en.y);
            if (prog > maxProgress) {
              maxProgress = prog;
              bestTarget = en;
            }
          }
        }
        if (bestTarget) {
          tw.cd = Math.max(7, Math.round(spec.cooldown * (1 - (tw.level - 1) * 0.13) * fireRateBoost));
          const dmg = Math.round(spec.damage * (1 + (tw.level - 1) * 0.48) * (s.overdriveTimer > 0 ? 1.25 : 1));
          if (tw.kind === 'matcha') {
            // Instant armor-piercing laser beam!
            bestTarget.hp -= dmg;
            s.beams.push({ x1: tw.x, y1: tw.y - 6, x2: bestTarget.x, y2: bestTarget.y, color: '#34D399', ttl: 8 });
          } else {
            s.bullets.push({
              x: tw.x,
              y: tw.y - 6,
              tx: bestTarget.x,
              ty: bestTarget.y,
              targetId: bestTarget.id,
              damage: dmg,
              kind: tw.kind,
              color: spec.color,
            });
          }
          gameSound.towerShoot(tw.kind);
        }
      }

      // Fade beams
      for (let i = s.beams.length - 1; i >= 0; i--) {
        s.beams[i].ttl--;
        if (s.beams[i].ttl <= 0) s.beams.splice(i, 1);
      }

      // Move bullets
      for (let i = s.bullets.length - 1; i >= 0; i--) {
        const b = s.bullets[i];
        const target = s.enemies.find((en) => en.id === b.targetId);
        if (target) {
          b.tx = target.x;
          b.ty = target.y;
        }
        const dx = b.tx - b.x;
        const dy = b.ty - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 10) {
          if (b.kind === 'phin') {
            triggerBombExplosion(s.juice, b.tx, b.ty, 'medium', '#F59E0B');
            for (const en of s.enemies) {
              if (Math.hypot(en.x - b.tx, en.y - b.ty) <= 48) {
                en.hp -= Math.max(4, b.damage - en.armor * 0.5);
              }
            }
          } else if (target) {
            target.hp -= Math.max(4, b.damage - target.armor);
            if (b.kind === 'coldbrew') target.slowTimer = 105;
          }
          s.bullets.splice(i, 1);
        } else {
          b.x += (dx / dist) * 8;
          b.y += (dy / dist) * 8;
        }
      }

      // Remove defeated enemies
      let earnedScore = 0;
      let earnedGold = 0;
      for (let i = s.enemies.length - 1; i >= 0; i--) {
        if (s.enemies[i].hp <= 0) {
          const dead = s.enemies[i];
          earnedGold += dead.reward;
          earnedScore += dead.kind === 'boss' ? 180 : dead.kind === 'tank' ? 55 : 35;
          s.enemies.splice(i, 1);
        }
      }
      if (earnedScore > 0) {
        s.gold += earnedGold;
        s.score += earnedScore;
        setBeansGold(s.gold);
        setScore(s.score);
        if (tick % 2 === 0) gameSound.coinClink();
      }
    };

    const loop = () => {
      const s = simRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      stepJuice(s.juice, W, H);
      tick++;

      if (s.phase === 'playing') {
        const steps = s.speedMult;
        for (let k = 0; k < steps; k++) {
          if (s.phase === 'playing') stepSimulation();
        }
        if (tick % 12 === 0) {
          setOverdriveCd(Math.ceil(s.overdriveCooldown / 60));
          setOverdriveActive(s.overdriveTimer > 0);
        }
      }

      if (ctx) {
        const map = s.stageCfg.map;
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, map.bgTop);
        bg.addColorStop(1, map.bgBottom);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        drawChillAtmosphere(ctx, s.juice, W, H);

        // Winding Basalt Trail
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = map.roadColor;
        ctx.lineWidth = 34;
        ctx.beginPath();
        map.waypoints.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();

        ctx.strokeStyle = '#C6A667';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        map.waypoints.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();
        ctx.setLineDash([]);

        // ROAR Roastery Base at final waypoint
        const lastWp = map.waypoints[map.waypoints.length - 1];
        ctx.fillStyle = '#00552B';
        ctx.beginPath();
        ctx.roundRect(W - 44, Math.max(12, Math.min(H - 68, lastWp[1] - 30)), 40, 60, 10);
        ctx.fill();
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🏰', W - 24, Math.max(46, Math.min(H - 30, lastWp[1] + 6)));

        // Range circle preview for inspected tower
        if (s.inspectedPadId != null) {
          const tw = s.towers.find((t) => t.padId === s.inspectedPadId);
          if (tw) {
            const spec = TOWER_SPECS[tw.kind];
            const range = spec.range + (tw.level - 1) * 16;
            ctx.fillStyle = 'rgba(253, 230, 138, 0.08)';
            ctx.beginPath();
            ctx.arc(tw.x, tw.y, range, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 5]);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        // Build Pads & Towers
        for (const pad of map.pads) {
          const tw = s.towers.find((t) => t.padId === pad.id);
          if (!tw) {
            ctx.fillStyle = 'rgba(198, 166, 103, 0.16)';
            ctx.beginPath();
            ctx.arc(pad.x, pad.y, 17, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(253, 230, 138, 0.55)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(253, 230, 138, 0.78)';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('+', pad.x, pad.y + 5);
          } else {
            const spec = TOWER_SPECS[tw.kind];
            const selected = s.inspectedPadId === pad.id;
            ctx.fillStyle = '#112E20';
            ctx.beginPath();
            ctx.arc(tw.x, tw.y, 19, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = s.overdriveTimer > 0 ? '#FACC15' : selected ? '#FFFFFF' : spec.color;
            ctx.lineWidth = selected ? 3.5 : 2.8;
            ctx.stroke();
            ctx.font = '17px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(spec.emoji, tw.x, tw.y + 6);
            for (let lv = 0; lv < tw.level; lv++) {
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.arc(tw.x - ((tw.level - 1) * 4) + lv * 8, tw.y - 23, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Matcha Laser Beams
        for (const bm of s.beams) {
          ctx.strokeStyle = bm.color;
          ctx.lineWidth = 3;
          ctx.globalAlpha = bm.ttl / 8;
          ctx.beginPath();
          ctx.moveTo(bm.x1, bm.y1);
          ctx.lineTo(bm.x2, bm.y2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Enemies (5 archetypes)
        for (const en of s.enemies) {
          const r = en.kind === 'boss' ? 18 : en.kind === 'tank' ? 14 : en.kind === 'runner' ? 10 : 12;
          const color =
            en.stunTimer > 0
              ? '#FACC15'
              : en.slowTimer > 0
              ? '#38BDF8'
              : en.kind === 'boss'
              ? '#DC2626'
              : en.kind === 'tank'
              ? '#475569'
              : en.kind === 'runner'
              ? '#EA580C'
              : en.kind === 'healer'
              ? '#10B981'
              : '#7C3AED';
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(en.x, en.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FEF3C7';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.font = en.kind === 'boss' ? '16px sans-serif' : '11px sans-serif';
          ctx.textAlign = 'center';
          const icon =
            en.kind === 'boss'
              ? '👹'
              : en.kind === 'tank'
              ? '🛡️'
              : en.kind === 'runner'
              ? '💨'
              : en.kind === 'healer'
              ? '💚'
              : '😴';
          ctx.fillText(icon, en.x, en.y + 4);

          const pct = Math.max(0, en.hp / en.maxHp);
          ctx.fillStyle = 'rgba(0,0,0,0.65)';
          ctx.fillRect(en.x - r, en.y - r - 8, r * 2, 4);
          ctx.fillStyle = pct > 0.5 ? '#34D399' : '#F59E0B';
          ctx.fillRect(en.x - r, en.y - r - 8, r * 2 * pct, 4);
        }

        // Projectiles
        for (const b of s.bullets) {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.kind === 'phin' ? 6 : 4, 0, Math.PI * 2);
          ctx.fill();
        }

        drawJuiceOverlay(ctx, s.juice, W, H);
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [bestScore, maxStage, onSaveProgress]);

  const handleClaimReward = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimMessage(null);
    try {
      const res = await onPlayReal(useExtra, score);
      if (res?.won) {
        setShowFireworks(true);
        gameSound.victoryFanfare();
      } else if (res?.error) {
        setClaimMessage(res.error);
      }
    } catch (e: any) {
      setClaimMessage(e?.message || (isVi ? 'Không thể nhận quà lúc này.' : 'Unable to claim reward.'));
    } finally {
      setClaiming(false);
    }
  };

  const inspectedTower = useMemo(() => {
    void hudTick;
    if (inspectedPadId == null) return null;
    return simRef.current.towers.find((t) => t.padId === inspectedPadId) || null;
  }, [inspectedPadId, hudTick]);

  const tier = getDifficultyTier(stage);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-[#092518] text-[#F8F5EF] border border-[#C6A667]/30 shadow-lg">
      <FireworksOverlay active={showFireworks} />

      {/* Top HUD */}
      <div className="px-4 py-2.5 bg-black/30 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 font-bold text-[#FDE68A]">
            <Trophy className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums">{score.toLocaleString()}</span>
            <span className="text-white/50 font-normal">/ {minScore}</span>
          </span>
          <span className="font-mono font-bold text-amber-300 tabular-nums">🫘 {beansGold}</span>
          <span className="inline-flex items-center gap-1 text-rose-300 font-bold tabular-nums">
            <Heart className="w-3.5 h-3.5 fill-current" />
            {lives}
          </span>
          <span className="inline-flex items-center gap-1 text-emerald-300 font-bold tabular-nums">
            <Shield className="w-3.5 h-3.5" />
            {wave}/{stageCfg.totalWaves}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {phase === 'playing' && (
            <>
              <button
                type="button"
                onClick={triggerOverdrive}
                disabled={overdriveCd > 0}
                className={`px-2 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 border cursor-pointer transition disabled:opacity-45 ${
                  overdriveActive
                    ? 'bg-amber-400 text-[#111111] border-yellow-200 animate-pulse'
                    : 'bg-amber-500/20 text-amber-200 border-amber-400/40 hover:bg-amber-500/35'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{overdriveCd > 0 ? `${overdriveCd}s` : 'Overdrive'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSpeedMult((m) => (m === 1 ? 2 : 1))}
                className={`px-2 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 border cursor-pointer ${
                  speedMult === 2 ? 'bg-sky-400 text-[#082F49] border-sky-200' : 'bg-white/10 text-white border-white/15'
                }`}
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>{speedMult}x</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              const on = gameSound.toggleGameBgm('tower');
              setBgmOn(on);
              setMuted(gameSound.muted);
            }}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 border cursor-pointer ${
              bgmOn ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !muted;
              setMuted(!muted);
              if (!muted) {
                gameSound.stopGameBgm();
                setBgmOn(false);
              }
            }}
            className="w-8 h-7 rounded-lg bg-white/10 border border-white/15 inline-flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      <div className="px-4 pt-2.5">
        <StageProgressBar
          stage={stage}
          maxStage={maxStage}
          progressCurrent={wave}
          progressTarget={stageCfg.totalWaves}
          unitLabel="wave"
          challengeNote={isVi ? stageCfg.noteVi : stageCfg.noteEn}
          isVi={isVi}
          onSelectStage={(s) => startStage(s, false)}
        />
      </div>

      {/* Arena Canvas */}
      <div className="relative w-full aspect-[520/340] max-h-[380px] mx-auto select-none">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onClick={handleCanvasClick}
          className="w-full h-full block cursor-pointer"
        />

        {/* Quick Send Next Wave button when wave spawning finished */}
        {phase === 'playing' && simRef.current.spawnQueue.length === 0 && wave < stageCfg.totalWaves && (
          <button
            type="button"
            onClick={callNextWaveEarly}
            className="absolute top-2.5 left-2.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#111111] font-extrabold text-[11px] shadow-lg cursor-pointer inline-flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isVi ? `Gọi Wave ${wave + 1} (+🫘)` : `Call Wave ${wave + 1} (+🫘)`}</span>
          </button>
        )}

        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#071D13]/88 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center space-y-2.5">
            <Flame className="w-8 h-8 text-[#FDE68A]" />
            <div className="text-xs font-bold text-emerald-300">
              {isVi ? `Màn ${stage} · ${stageCfg.map.nameVi} (${tier.labelVi})` : `Stage ${stage} · ${stageCfg.map.nameEn} (${tier.labelEn})`}
            </div>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#FDE68A]">
              {isVi ? 'ROAR Thủ Thành · 12+ Màn Chiến Thuật' : 'ROAR Tower Defense · 12+ Stages'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md">
              {isVi
                ? `Bảo vệ Xưởng Rang qua ${stageCfg.totalWaves} đợt quái (Chạy nhanh, Giáp sắt, Hồi máu & Boss). Chạm tháp để nâng Lv.4, bán hoàn tiền 72% và kích hoạt Espresso Overdrive!`
                : `Defend the Roastery across ${stageCfg.totalWaves} waves of Runners, Armored Tanks, Healers & Bosses. Tap towers to upgrade to Lv.4 or sell, and trigger Espresso Overdrive!`}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, false)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D9BA7B] text-[#111111] font-extrabold text-sm cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isVi ? `Thủ thành Màn ${stage}` : `Defend Stage ${stage}`}</span>
            </button>
          </div>
        )}

        {phase === 'stage_clear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={clearStars}
            bonusText={`+${clearBonus.toLocaleString()}đ`}
            nextPreview={`${isVi ? nextStageCfg.map.nameVi : nextStageCfg.map.nameEn} (${nextStageCfg.totalWaves} wave)`}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, true)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'lost' && (
          <div className="absolute inset-0 bg-[#071D13]/92 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center space-y-3">
            <Trophy className="w-9 h-9 text-rose-400" />
            <h3 className="font-serif text-2xl font-bold text-[#FDE68A]">
              {isVi ? `Xưởng Rang thất thủ tại Màn ${stage}!` : `Roastery Overrun on Stage ${stage}!`}
            </h3>
            <p className="text-sm text-emerald-200 font-semibold tabular-nums">
              {isVi
                ? `Điểm: ${score.toLocaleString()} · Đạt Wave ${wave}/${stageCfg.totalWaves} · Kỷ lục: ${bestScore.toLocaleString()}`
                : `Score: ${score.toLocaleString()} · Wave ${wave}/${stageCfg.totalWaves} · Best: ${bestScore.toLocaleString()}`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => startStage(stage, false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-extrabold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isVi ? `Thủ lại Màn ${stage}` : `Retry Stage ${stage}`}</span>
              </button>
              {score >= minScore && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaimReward(remainingFreeToday <= 0)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-[#071E14] text-xs font-extrabold cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>{isSignedIn ? (isVi ? 'Nhận quà thật' : 'Claim Reward') : isVi ? 'Đăng nhập' : 'Sign in'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const activeRewards = rewards.filter((r) => r.active);
                  if (activeRewards.length) onDemoResult(activeRewards[Math.floor(Math.random() * activeRewards.length)]);
                }}
                className="px-3.5 py-2 rounded-xl border border-white/25 text-xs font-semibold hover:bg-white/10 cursor-pointer"
              >
                {isVi ? 'Quà Demo' : 'Demo Prize'}
              </button>
            </div>
            {claimMessage && <p className="text-xs text-amber-300">{claimMessage}</p>}
          </div>
        )}
      </div>

      {/* Inline Tower Inspector Bar when a built tower is tapped */}
      {inspectedTower && phase === 'playing' && (
        <div className="px-3 py-2 bg-[#123B28] border-t border-[#C6A667]/35 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-base">{TOWER_SPECS[inspectedTower.kind].emoji}</span>
            <span className="font-bold text-[#FDE68A]">
              {isVi ? TOWER_SPECS[inspectedTower.kind].nameVi : TOWER_SPECS[inspectedTower.kind].nameEn} Lv.{inspectedTower.level}
            </span>
            <span className="text-white/65 hidden sm:inline">
              ({isVi ? TOWER_SPECS[inspectedTower.kind].roleVi : TOWER_SPECS[inspectedTower.kind].roleEn})
            </span>
          </div>
          <div className="flex items-center gap-2">
            {inspectedTower.level < 4 ? (
              <button
                type="button"
                onClick={upgradeInspectedTower}
                disabled={beansGold < Math.round(TOWER_SPECS[inspectedTower.kind].cost * 0.85 * inspectedTower.level)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#111111] font-extrabold cursor-pointer disabled:opacity-40"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>
                  {isVi ? 'Nâng cấp' : 'Upgrade'} 🫘{Math.round(TOWER_SPECS[inspectedTower.kind].cost * 0.85 * inspectedTower.level)}
                </span>
              </button>
            ) : (
              <span className="text-emerald-300 font-bold">MAX LV.4</span>
            )}
            <button
              type="button"
              onClick={sellInspectedTower}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 font-bold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>+🫘{Math.round(inspectedTower.totalSpent * 0.72)}</span>
            </button>
          </div>
        </div>
      )}

      {/* 4-Tower Builder Dock */}
      <div className="p-2.5 bg-black/30 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(Object.keys(TOWER_SPECS) as TowerKind[]).map((kind) => {
          const spec = TOWER_SPECS[kind];
          const active = selectedTool === kind;
          const canAfford = beansGold >= spec.cost;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => {
                setSelectedTool(kind);
                setInspectedPadId(null);
                gameSound.tick();
              }}
              className={`px-2.5 py-2 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-1.5 ${
                active
                  ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A] font-extrabold'
                  : 'bg-white/8 text-white border-white/15 hover:bg-white/15'
              } ${!canAfford && !active ? 'opacity-55' : ''}`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="text-base shrink-0">{spec.emoji}</span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold truncate leading-tight">
                    {isVi ? spec.nameVi : spec.nameEn}
                  </span>
                  <span className={`block text-[9px] truncate ${active ? 'text-[#111111]/70' : 'text-white/55'}`}>
                    {isVi ? spec.roleVi : spec.roleEn}
                  </span>
                </span>
              </span>
              <span className="text-[11px] font-mono font-extrabold shrink-0 tabular-nums">🫘{spec.cost}</span>
            </button>
          );
        })}
      </div>

      <div className="px-3 pb-2 bg-black/30 flex items-center justify-between text-[10px] text-white/55 tabular-nums">
        <span>
          {isVi ? `Bản đồ: ${stageCfg.map.nameVi} · Chạm tháp để xem tầm bắn & nâng cấp` : `Map: ${stageCfg.map.nameEn} · Tap tower to inspect/upgrade`}
        </span>
        {score >= minScore && phase === 'playing' ? (
          <button
            type="button"
            disabled={claiming}
            onClick={() => handleClaimReward(remainingFreeToday <= 0)}
            className="text-emerald-300 font-bold hover:underline cursor-pointer"
          >
            {isVi ? 'Đổi quà thật ngay →' : 'Claim Reward →'}
          </button>
        ) : (
          isSignedIn && <span>{userPoints.toLocaleString()} pts</span>
        )}
      </div>
    </div>
  );
};
