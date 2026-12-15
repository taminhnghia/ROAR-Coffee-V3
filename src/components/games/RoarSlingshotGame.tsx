import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Gift, Music, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { StageClearModal, StageProgressBar } from './StageProgressUI';
import {
  applyJuiceShake,
  createJuiceState,
  drawJuiceOverlay,
  stepJuice,
  triggerBombExplosion,
  triggerLightning,
  triggerPraise,
} from './roarGameJuice';

interface RoarSlingshotGameProps {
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

type OrbKind = 'tiger' | 'fox' | 'eagle' | 'dragon';
type BlockMat = 'wood' | 'glass' | 'stone' | 'tnt';

interface Block {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  mat: BlockMat;
  destroyed: boolean;
}

interface Bandit {
  id: number;
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  boss?: boolean;
  defeated: boolean;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: OrbKind;
  skillUsed: boolean;
  active: boolean;
  life: number;
  trail: Array<{ x: number; y: number }>;
}

const W = 780;
const H = 430;
const GROUND_Y = 372;
const SLING_X = 132;
const SLING_Y = 276;
const GRAVITY = 0.27;
const MAX_STRETCH = 96;

const ORB_META: Record<
  OrbKind,
  { nameVi: string; nameEn: string; skillVi: string; skillEn: string; color: string; rim: string; emoji: string; r: number }
> = {
  tiger: {
    nameVi: 'Hổ Sấm Sét',
    nameEn: 'Thunder Tiger',
    skillVi: 'Nặng phá đá cực mạnh',
    skillEn: 'Heavy stone crusher',
    color: '#F59E0B',
    rim: '#FEF08A',
    emoji: '🐯',
    r: 17,
  },
  fox: {
    nameVi: 'Cáo Tam Phân',
    nameEn: 'Triple Fox',
    skillVi: 'Chạm giữa trời tách 3 cầu!',
    skillEn: 'Tap mid-air to split into 3!',
    color: '#EA580C',
    rim: '#FDBA74',
    emoji: '🦊',
    r: 14,
  },
  eagle: {
    nameVi: 'Đại Bàng Lao Đỉnh',
    nameEn: 'Dive Eagle',
    skillVi: 'Chạm giữa trời lao siêu thanh!',
    skillEn: 'Tap mid-air for supersonic dive!',
    color: '#0284C7',
    rim: '#7DD3FC',
    emoji: '🦅',
    r: 15,
  },
  dragon: {
    nameVi: 'Rồng Thăng Long',
    nameEn: 'Imperial Dragon',
    skillVi: 'Chạm giữa trời kích nổ Long Hỏa!',
    skillEn: 'Tap mid-air for Dragon Nova blast!',
    color: '#10B981',
    rim: '#FDE047',
    emoji: '🐉',
    r: 18,
  },
};

function buildFortress(stage: number): { blocks: Block[]; bandits: Bandit[]; queue: OrbKind[]; titleVi: string; titleEn: string } {
  const blocks: Block[] = [];
  const bandits: Bandit[] = [];
  let bid = 1;
  let eid = 1;

  const addBlock = (x: number, y: number, w: number, h: number, mat: BlockMat) => {
    const hpMap: Record<BlockMat, number> = { glass: 26, wood: 52, stone: 95, tnt: 22 };
    blocks.push({ id: bid++, x, y, w, h, vx: 0, vy: 0, hp: hpMap[mat], maxHp: hpMap[mat], mat, destroyed: false });
  };
  const addBandit = (x: number, y: number, boss = false) => {
    bandits.push({
      id: eid++,
      x,
      y,
      r: boss ? 21 : 15,
      vx: 0,
      vy: 0,
      hp: boss ? 72 : 34,
      maxHp: boss ? 72 : 34,
      boss,
      defeated: false,
    });
  };

  const base = GROUND_Y;
  const idx = ((stage - 1) % 6) + 1;

  if (idx === 1) {
    // Timber Watchtower + TNT keg
    addBlock(510, base - 74, 18, 74, 'wood');
    addBlock(615, base - 74, 18, 74, 'wood');
    addBlock(502, base - 92, 140, 18, 'wood');
    addBlock(556, base - 34, 34, 34, 'tnt');
    addBlock(528, base - 150, 16, 58, 'glass');
    addBlock(602, base - 150, 16, 58, 'glass');
    addBlock(520, base - 166, 106, 16, 'wood');
    addBandit(572, base - 108, false);
    addBandit(572, base - 182, false);
    return { blocks, bandits, queue: ['tiger', 'fox', 'dragon', 'eagle'], titleVi: 'Tháp Gỗ Đồi Cà Phê', titleEn: 'Coffee Timber Tower' };
  }
  if (idx === 2) {
    // Glass Greenhouse & Stone Bunker
    addBlock(455, base - 68, 18, 68, 'glass');
    addBlock(535, base - 68, 18, 68, 'glass');
    addBlock(448, base - 84, 112, 16, 'glass');
    addBlock(585, base - 82, 22, 82, 'stone');
    addBlock(685, base - 82, 22, 82, 'stone');
    addBlock(578, base - 100, 136, 18, 'stone');
    addBlock(625, base - 34, 34, 34, 'tnt');
    addBandit(502, base - 16, false);
    addBandit(642, base - 118, true);
    addBandit(502, base - 100, false);
    return { blocks, bandits, queue: ['fox', 'eagle', 'dragon', 'tiger', 'fox'], titleVi: 'Nhà Kính Pha Lê', titleEn: 'Crystal Roastery' };
  }
  if (idx === 3) {
    // Twin Bastion with central TNT Vault
    addBlock(440, base - 76, 20, 76, 'stone');
    addBlock(525, base - 76, 18, 76, 'wood');
    addBlock(435, base - 94, 114, 18, 'wood');
    addBlock(562, base - 34, 36, 34, 'tnt');
    addBlock(605, base - 76, 18, 76, 'wood');
    addBlock(695, base - 76, 20, 76, 'stone');
    addBlock(600, base - 94, 120, 18, 'wood');
    addBlock(460, base - 154, 16, 60, 'glass');
    addBlock(668, base - 154, 16, 60, 'glass');
    addBandit(488, base - 16, false);
    addBandit(652, base - 16, false);
    addBandit(492, base - 110, false);
    addBandit(656, base - 115, true);
    return { blocks, bandits, queue: ['fox', 'dragon', 'eagle', 'tiger', 'dragon'], titleVi: 'Song Thành Bazan', titleEn: 'Twin Basalt Bastion' };
  }
  // Stage 4–6+: Imperial Grand Citadel
  addBlock(425, base - 80, 20, 80, 'stone');
  addBlock(515, base - 80, 18, 80, 'wood');
  addBlock(605, base - 80, 18, 80, 'wood');
  addBlock(695, base - 80, 22, 80, 'stone');
  addBlock(420, base - 98, 120, 18, 'stone');
  addBlock(598, base - 98, 124, 18, 'stone');
  addBlock(548, base - 34, 36, 34, 'tnt');
  addBlock(475, base - 166, 16, 68, 'glass');
  addBlock(645, base - 166, 16, 68, 'glass');
  addBlock(465, base - 184, 206, 18, 'wood');
  addBlock(550, base - 218, 34, 34, 'tnt');
  addBandit(475, base - 16, false);
  addBandit(650, base - 16, false);
  addBandit(566, base - 116, true);
  addBandit(566, base - 236, stage >= 5);
  return {
    blocks,
    bandits,
    queue: ['dragon', 'fox', 'eagle', 'tiger', 'dragon'],
    titleVi: `Đại Thành Sương Mù · Ải ${stage}`,
    titleEn: `Highland Citadel · Stage ${stage}`,
  };
}

export const RoarSlingshotGame: React.FC<RoarSlingshotGameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isVi = lang === 'vi';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const juiceRef = useRef(createJuiceState(W, H, 18));

  const [stage, setStage] = useState(() => Math.max(1, savedProgress?.current_level || 1));
  const [maxStage, setMaxStage] = useState(() => Math.max(1, savedProgress?.max_level || 1));
  const [bestScore, setBestScore] = useState(() => savedProgress?.best_score || 0);
  const [phase, setPhase] = useState<'title' | 'playing' | 'stage_clear' | 'gameover'>('title');
  const [score, setScore] = useState(0);
  const [orbsLeft, setOrbsLeft] = useState<OrbKind[]>(['tiger', 'fox', 'dragon', 'eagle']);
  const [defeatedCount, setDefeatedCount] = useState(0);
  const [totalBandits, setTotalBandits] = useState(2);
  const [stageTitle, setStageTitle] = useState('');
  const [muted, setMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const [claimedReward, setClaimedReward] = useState<GameRewardRecord | null>(null);
  const [claiming, setClaiming] = useState(false);

  const stRef = useRef({
    blocks: [] as Block[],
    bandits: [] as Bandit[],
    queue: [] as OrbKind[],
    projectiles: [] as Projectile[],
    dragging: false,
    pullX: SLING_X,
    pullY: SLING_Y,
    settleTimer: 0,
    score: 0,
    stage: 1,
    phase: 'title' as 'title' | 'playing' | 'stage_clear' | 'gameover',
  });

  const initStage = useCallback(
    (targetStage: number, keepScore = false) => {
      const f = buildFortress(targetStage);
      const nextScore = keepScore ? stRef.current.score : 0;
      stRef.current = {
        blocks: f.blocks,
        bandits: f.bandits,
        queue: [...f.queue],
        projectiles: [],
        dragging: false,
        pullX: SLING_X,
        pullY: SLING_Y,
        settleTimer: 0,
        score: nextScore,
        stage: targetStage,
        phase: 'playing',
      };
      setStage(targetStage);
      setStageTitle(isVi ? f.titleVi : f.titleEn);
      setOrbsLeft([...f.queue]);
      setScore(nextScore);
      setDefeatedCount(0);
      setTotalBandits(f.bandits.length);
      setShowFireworks(false);
      setClaimedReward(null);
      setPhase('playing');
    },
    [isVi]
  );

  useEffect(() => {
    const f = buildFortress(stage);
    stRef.current.blocks = f.blocks;
    stRef.current.bandits = f.bandits;
    stRef.current.queue = [...f.queue];
    setStageTitle(isVi ? f.titleVi : f.titleEn);
    setOrbsLeft([...f.queue]);
    setTotalBandits(f.bandits.length);
    return () => gameSound.stopGameBgm();
  }, []);

  const detonateExplosion = useCallback(
    (cx: number, cy: number, radius: number, power: number) => {
      const st = stRef.current;
      gameSound.slingshotMaterialBreak('tnt');
      triggerBombExplosion(juiceRef.current, cx, cy, 'mega', '#F97316');
      triggerLightning(juiceRef.current, cx - 55, cy - 55, cx + 55, cy + 55, '#FEF08A', false);

      for (const b of st.blocks) {
        if (b.destroyed) continue;
        const bx = b.x + b.w / 2;
        const by = b.y + b.h / 2;
        const d = Math.hypot(bx - cx, by - cy);
        if (d < radius) {
          const falloff = 1 - d / radius;
          const dmg = power * (0.45 + falloff * 0.85);
          b.hp -= dmg;
          const ang = Math.atan2(by - cy, bx - cx);
          b.vx += Math.cos(ang) * falloff * 8;
          b.vy += Math.sin(ang) * falloff * 8 - 3;
          if (b.hp <= 0) {
            b.destroyed = true;
            st.score += b.mat === 'tnt' ? 220 : 120;
            if (b.mat === 'tnt') {
              // Chain reaction!
              setTimeout(() => detonateExplosion(bx, by, 130, 95), 70);
            }
          }
        }
      }

      for (const e of st.bandits) {
        if (e.defeated) continue;
        const d = Math.hypot(e.x - cx, e.y - cy);
        if (d < radius) {
          const falloff = 1 - d / radius;
          e.hp -= power * (0.5 + falloff * 0.9);
          if (e.hp <= 0) {
            e.defeated = true;
            st.score += e.boss ? 650 : 350;
            triggerPraise(juiceRef.current, e.boss ? (isVi ? 'HẠ TRÙM!' : 'BOSS DOWN!') : '+350', e.x, e.y - 18, 'gold');
          }
        }
      }
      setScore(st.score);
      setDefeatedCount(st.bandits.filter((x) => x.defeated).length);
    },
    [isVi]
  );

  const activateMidAirSkill = useCallback(() => {
    const st = stRef.current;
    const activeProj = st.projectiles.find((p) => p.active && !p.skillUsed);
    if (!activeProj) return;
    activeProj.skillUsed = true;

    if (activeProj.kind === 'fox') {
      gameSound.slingshotSkill();
      triggerPraise(juiceRef.current, isVi ? 'TAM PHÂN!' : 'TRIPLE SPLIT!', activeProj.x, activeProj.y - 20, 'fire');
      const baseAngle = Math.atan2(activeProj.vy, activeProj.vx);
      const speed = Math.hypot(activeProj.vx, activeProj.vy) * 1.08;
      [-0.24, 0.24].forEach((offset) => {
        st.projectiles.push({
          x: activeProj.x,
          y: activeProj.y,
          vx: Math.cos(baseAngle + offset) * speed,
          vy: Math.sin(baseAngle + offset) * speed,
          r: activeProj.r * 0.85,
          kind: 'fox',
          skillUsed: true,
          active: true,
          life: 240,
          trail: [],
        });
      });
    } else if (activeProj.kind === 'eagle') {
      gameSound.slingshotSkill();
      activeProj.vx *= 1.35;
      activeProj.vy = Math.max(12, activeProj.vy + 11);
      triggerLightning(juiceRef.current, activeProj.x, activeProj.y - 70, activeProj.x, activeProj.y + 40, '#7DD3FC', false);
      triggerPraise(juiceRef.current, isVi ? 'LAO SIÊU THANH!' : 'SONIC DIVE!', activeProj.x, activeProj.y - 24, 'lightning');
    } else if (activeProj.kind === 'dragon') {
      triggerPraise(juiceRef.current, isVi ? 'LONG HỎA BỘC PHÁ!' : 'DRAGON NOVA!', activeProj.x, activeProj.y - 26, 'emerald');
      detonateExplosion(activeProj.x, activeProj.y, 155, 115);
      activeProj.active = false;
    } else {
      // Tiger heavy boost
      gameSound.slingshotSkill();
      activeProj.vx *= 1.45;
      activeProj.vy *= 0.85;
      triggerPraise(juiceRef.current, isVi ? 'HỔ VỒ!' : 'TIGER SMASH!', activeProj.x, activeProj.y - 20, 'gold');
    }
  }, [detonateExplosion, isVi]);

  // Spacebar activates mid-air skill too
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && stRef.current.phase === 'playing') {
        e.preventDefault();
        activateMidAirSkill();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activateMidAirSkill]);

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return { x: 0, y: 0 };
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stRef.current;
    if (st.phase !== 'playing') return;
    if (st.projectiles.some((p) => p.active)) {
      activateMidAirSkill();
      return;
    }
    if (st.queue.length === 0) return;
    const pt = getPt(e);
    if (Math.hypot(pt.x - SLING_X, pt.y - SLING_Y) < 90) {
      e.currentTarget.setPointerCapture(e.pointerId);
      st.dragging = true;
      st.pullX = pt.x;
      st.pullY = pt.y;
      gameSound.slingshotStretch();
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = stRef.current;
    if (!st.dragging) return;
    const pt = getPt(e);
    const dx = pt.x - SLING_X;
    const dy = pt.y - SLING_Y;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_STRETCH) {
      st.pullX = SLING_X + (dx / dist) * MAX_STRETCH;
      st.pullY = SLING_Y + (dy / dist) * MAX_STRETCH;
    } else {
      st.pullX = pt.x;
      st.pullY = pt.y;
    }
  };

  const onPointerUp = () => {
    const st = stRef.current;
    if (!st.dragging) return;
    st.dragging = false;
    const dx = SLING_X - st.pullX;
    const dy = SLING_Y - st.pullY;
    const stretch = Math.hypot(dx, dy);
    st.pullX = SLING_X;
    st.pullY = SLING_Y;
    if (stretch < 14 || st.queue.length === 0) return;

    const kind = st.queue.shift()!;
    setOrbsLeft([...st.queue]);
    const powerScale = 0.175;
    st.projectiles.push({
      x: SLING_X,
      y: SLING_Y,
      vx: dx * powerScale,
      vy: dy * powerScale,
      r: ORB_META[kind].r,
      kind,
      skillUsed: false,
      active: true,
      life: 280,
      trail: [],
    });
    st.settleTimer = 0;
    gameSound.slingshotLaunch(kind === 'dragon');
  };

  // Main Physics & Parallax Render Loop
  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const step = () => {
      const st = stRef.current;
      if (st.phase !== 'playing') return;

      // Update flying projectiles
      for (const p of st.projectiles) {
        if (!p.active) continue;
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 22) p.trail.shift();

        p.vy += GRAVITY;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 1;

        if (p.y + p.r > GROUND_Y) {
          p.y = GROUND_Y - p.r;
          p.vy = -Math.abs(p.vy) * 0.42;
          p.vx *= 0.72;
          if (Math.hypot(p.vx, p.vy) < 1.3) p.active = false;
        }
        if (p.x > W + 40 || p.x < -40 || p.life <= 0) {
          p.active = false;
        }

        // Collide with blocks
        for (const b of st.blocks) {
          if (b.destroyed) continue;
          const closestX = Math.max(b.x, Math.min(p.x, b.x + b.w));
          const closestY = Math.max(b.y, Math.min(p.y, b.y + b.h));
          const dist = Math.hypot(p.x - closestX, p.y - closestY);
          if (dist < p.r) {
            const speed = Math.hypot(p.vx, p.vy);
            const mult =
              (p.kind === 'tiger' && b.mat === 'stone') || (p.kind === 'fox' && b.mat === 'glass')
                ? 1.9
                : p.kind === 'dragon'
                  ? 1.7
                  : 1.15;
            const dmg = Math.max(18, speed * 5.2 * mult);
            b.hp -= dmg;
            b.vx += p.vx * 0.25;
            b.vy += p.vy * 0.18 - 1.2;

            if (p.kind === 'dragon' && !p.skillUsed) {
              p.skillUsed = true;
              detonateExplosion(p.x, p.y, 145, 110);
              p.active = false;
            } else if (b.hp <= 0) {
              b.destroyed = true;
              st.score += b.mat === 'tnt' ? 220 : 120;
              setScore(st.score);
              if (b.mat === 'tnt') {
                detonateExplosion(b.x + b.w / 2, b.y + b.h / 2, 138, 105);
              } else {
                gameSound.slingshotMaterialBreak(b.mat);
                triggerBombExplosion(
                  juiceRef.current,
                  b.x + b.w / 2,
                  b.y + b.h / 2,
                  'medium',
                  b.mat === 'glass' ? '#7DD3FC' : b.mat === 'stone' ? '#CBD5E1' : '#D97706'
                );
              }
              // Heavy orbs pierce broken weak blocks!
              p.vx *= 0.72;
              p.vy *= 0.78;
            } else {
              gameSound.slingshotMaterialBreak(b.mat);
              p.vx *= -0.45;
              p.vy *= 0.65;
            }
          }
        }

        // Collide with bandits
        for (const e of st.bandits) {
          if (e.defeated) continue;
          const dist = Math.hypot(p.x - e.x, p.y - e.y);
          if (dist < p.r + e.r) {
            const speed = Math.hypot(p.vx, p.vy);
            e.hp -= Math.max(28, speed * 6.5);
            e.vx += p.vx * 0.35;
            e.vy -= 2.5;
            p.vx *= 0.55;
            if (e.hp <= 0) {
              e.defeated = true;
              st.score += e.boss ? 650 : 350;
              setScore(st.score);
              setDefeatedCount(st.bandits.filter((x) => x.defeated).length);
              gameSound.ninjaSlice(3, Boolean(e.boss));
              triggerBombExplosion(juiceRef.current, e.x, e.y, e.boss ? 'mega' : 'medium', '#34D399');
              triggerPraise(juiceRef.current, e.boss ? (isVi ? 'HẠ TRÙM!' : 'BOSS KO!') : '+350', e.x, e.y - 16, 'gold');
            }
          }
        }
      }

      // Gravity settling for blocks & collapse crush damage
      for (const b of st.blocks) {
        if (b.destroyed) continue;
        // Find highest support directly underneath
        let floorY = GROUND_Y;
        for (const other of st.blocks) {
          if (other === b || other.destroyed) continue;
          const overlapX = b.x + b.w - 4 > other.x && b.x + 4 < other.x + other.w;
          if (overlapX && other.y >= b.y + b.h - 10) {
            floorY = Math.min(floorY, other.y);
          }
        }
        if (b.y + b.h < floorY - 1 || b.vy < 0) {
          b.vy += GRAVITY * 0.85;
          b.y += b.vy;
          b.x += b.vx;
          b.vx *= 0.92;
          if (b.y + b.h >= floorY) {
            const impact = Math.abs(b.vy);
            b.y = floorY - b.h;
            b.vy = 0;
            if (impact > 4.2) {
              b.hp -= impact * 5;
              if (b.hp <= 0) {
                b.destroyed = true;
                st.score += 100;
                setScore(st.score);
                gameSound.slingshotMaterialBreak(b.mat);
              }
            }
          }
        } else {
          b.x += b.vx;
          b.vx *= 0.82;
        }
      }

      // Gravity settling for bandits + falling block crush
      for (const e of st.bandits) {
        if (e.defeated) continue;
        let floorY = GROUND_Y;
        for (const b of st.blocks) {
          if (b.destroyed) continue;
          if (e.x + e.r * 0.6 > b.x && e.x - e.r * 0.6 < b.x + b.w && b.y >= e.y + e.r - 10) {
            floorY = Math.min(floorY, b.y);
          }
          // Falling block crushing bandit
          if (b.vy > 2.8 && e.x > b.x - 10 && e.x < b.x + b.w + 10 && Math.abs(b.y + b.h - (e.y - e.r)) < 16) {
            e.hp -= b.vy * 8;
          }
        }
        if (e.y + e.r < floorY - 1 || e.vy < 0) {
          e.vy += GRAVITY * 0.85;
          e.y += e.vy;
          e.x += e.vx;
          e.vx *= 0.9;
          if (e.y + e.r >= floorY) {
            const imp = Math.abs(e.vy);
            e.y = floorY - e.r;
            e.vy = 0;
            if (imp > 4.2) e.hp -= imp * 7.5;
          }
        }
        if (e.hp <= 0) {
          e.defeated = true;
          st.score += e.boss ? 650 : 350;
          setScore(st.score);
          setDefeatedCount(st.bandits.filter((x) => x.defeated).length);
          gameSound.ninjaSlice(2, false);
          triggerBombExplosion(juiceRef.current, e.x, e.y, 'medium', '#34D399');
        }
      }

      // Check stage clear / game over once projectiles settle
      const aliveBandits = st.bandits.filter((e) => !e.defeated);
      if (aliveBandits.length === 0) {
        const bonus = st.queue.length * 400;
        st.score += bonus;
        setScore(st.score);
        const nextBest = Math.max(bestScore, st.score);
        const nextMax = Math.max(maxStage, st.stage + 1);
        setBestScore(nextBest);
        setMaxStage(nextMax);
        onSaveProgress?.({ currentLevel: st.stage + 1, maxLevel: nextMax, bestScore: nextBest });
        st.phase = 'stage_clear';
        setPhase('stage_clear');
        setShowFireworks(true);
        gameSound.victoryFanfare();
        return;
      }

      const anyProjActive = st.projectiles.some((p) => p.active);
      if (!anyProjActive && st.queue.length === 0) {
        st.settleTimer += 1;
        if (st.settleTimer > 75) {
          const nextBest = Math.max(bestScore, st.score);
          setBestScore(nextBest);
          onSaveProgress?.({ currentLevel: st.stage, maxLevel: maxStage, bestScore: nextBest });
          st.phase = 'gameover';
          setPhase('gameover');
          gameSound.playFail();
        }
      }
    };

    const draw = () => {
      ctx.save();
      ctx.scale(dpr, dpr);
      applyJuiceShake(ctx, juiceRef.current, W, H);

      // Highland Golden Hour Sky
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, '#0E2439');
      sky.addColorStop(0.5, '#1F4E5F');
      sky.addColorStop(0.85, '#C97B3A');
      sky.addColorStop(1, '#F6B868');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // Sun Glow
      const sun = ctx.createRadialGradient(610, 115, 10, 610, 115, 120);
      sun.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
      sun.addColorStop(0.3, 'rgba(251, 191, 36, 0.35)');
      sun.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = sun;
      ctx.fillRect(450, 0, 330, 260);

      // Distant Misty Highland Mountains
      ctx.fillStyle = 'rgba(13, 45, 42, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(140, 235);
      ctx.lineTo(290, 295);
      ctx.lineTo(470, 205);
      ctx.lineTo(650, 275);
      ctx.lineTo(W, 215);
      ctx.lineTo(W, GROUND_Y);
      ctx.closePath();
      ctx.fill();

      // Closer Coffee Hills
      ctx.fillStyle = '#0D3525';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      ctx.quadraticCurveTo(180, 305, 370, 345);
      ctx.quadraticCurveTo(580, 298, W, 338);
      ctx.lineTo(W, GROUND_Y);
      ctx.closePath();
      ctx.fill();

      // Basalt Soil & Emerald Turf Ground
      const groundGrad = ctx.createLinearGradient(0, GROUND_Y, 0, H);
      groundGrad.addColorStop(0, '#166534');
      groundGrad.addColorStop(0.18, '#14532D');
      groundGrad.addColorStop(0.24, '#3F2312');
      groundGrad.addColorStop(1, '#1E1008');
      ctx.fillStyle = groundGrad;
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);

      const st = stRef.current;

      // Slingshot Back Fork
      ctx.strokeStyle = '#5C2F14';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(SLING_X, GROUND_Y);
      ctx.lineTo(SLING_X, SLING_Y + 26);
      ctx.lineTo(SLING_X + 14, SLING_Y - 12);
      ctx.stroke();

      // Waiting Orbs Queue on Ground
      st.queue.slice(1).forEach((k, idx) => {
        const meta = ORB_META[k];
        const qx = SLING_X - 46 - idx * 32;
        const qy = GROUND_Y - meta.r;
        ctx.fillStyle = meta.color;
        ctx.beginPath();
        ctx.arc(qx, qy, meta.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.emoji, qx, qy + 1);
      });

      // Elastic band + loaded orb + dotted parabolic trajectory
      const nextKind = st.queue[0];
      const canShowLoaded = nextKind && !st.projectiles.some((p) => p.active);
      if (canShowLoaded) {
        const ox = st.dragging ? st.pullX : SLING_X;
        const oy = st.dragging ? st.pullY : SLING_Y;

        // Back elastic band
        ctx.strokeStyle = '#1E1109';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(SLING_X + 12, SLING_Y - 8);
        ctx.lineTo(ox, oy);
        ctx.stroke();

        // Parabolic Trajectory Preview when dragging
        if (st.dragging) {
          const vx = (SLING_X - st.pullX) * 0.175;
          const vy = (SLING_Y - st.pullY) * 0.175;
          ctx.save();
          for (let t = 4; t <= 48; t += 4) {
            const px = SLING_X + vx * t;
            const py = SLING_Y + vy * t + 0.5 * GRAVITY * t * t;
            if (py > GROUND_Y) break;
            ctx.fillStyle = `rgba(254, 240, 138, ${Math.max(0.15, 0.9 - t / 54)})`;
            ctx.beginPath();
            ctx.arc(px, py, Math.max(2, 4.5 - t * 0.05), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Loaded Mascot Orb
        const meta = ORB_META[nextKind];
        const og = ctx.createRadialGradient(ox - 5, oy - 5, 2, ox, oy, meta.r);
        og.addColorStop(0, meta.rim);
        og.addColorStop(0.55, meta.color);
        og.addColorStop(1, '#0F172A');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(ox, oy, meta.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = meta.rim;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.emoji, ox, oy + 1);

        // Front elastic band
        ctx.strokeStyle = '#311B0D';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(SLING_X - 12, SLING_Y - 8);
        ctx.lineTo(ox, oy);
        ctx.stroke();
      }

      // Slingshot Front Fork
      ctx.strokeStyle = '#783C19';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(SLING_X, SLING_Y + 26);
      ctx.lineTo(SLING_X - 14, SLING_Y - 12);
      ctx.stroke();

      // Fortress Blocks
      for (const b of st.blocks) {
        if (b.destroyed) continue;
        ctx.save();
        const dmgRatio = 1 - b.hp / b.maxHp;
        if (b.mat === 'wood') {
          ctx.fillStyle = '#A16207';
          ctx.strokeStyle = '#422006';
        } else if (b.mat === 'glass') {
          ctx.fillStyle = 'rgba(125, 211, 252, 0.72)';
          ctx.strokeStyle = '#E0F2FE';
        } else if (b.mat === 'stone') {
          ctx.fillStyle = '#64748B';
          ctx.strokeStyle = '#1E293B';
        } else {
          ctx.fillStyle = '#DC2626';
          ctx.strokeStyle = '#FEF08A';
        }
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 4);
        ctx.fill();
        ctx.stroke();

        // Detail markings
        if (b.mat === 'tnt') {
          ctx.fillStyle = '#FEF08A';
          ctx.font = '900 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('TNT', b.x + b.w / 2, b.y + b.h / 2);
        } else if (dmgRatio > 0.35) {
          ctx.strokeStyle = 'rgba(0,0,0,0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(b.x + 3, b.y + 4);
          ctx.lineTo(b.x + b.w * 0.55, b.y + b.h * 0.5);
          ctx.lineTo(b.x + b.w - 4, b.y + b.h - 5);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Highland Coffee Bandits
      for (const e of st.bandits) {
        if (e.defeated) continue;
        ctx.save();
        const g = ctx.createRadialGradient(e.x - 4, e.y - 5, 2, e.x, e.y, e.r);
        g.addColorStop(0, e.boss ? '#FDE047' : '#86EFAC');
        g.addColorStop(0.6, e.boss ? '#B45309' : '#16A34A');
        g.addColorStop(1, '#052E16');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = e.boss ? '#FEF08A' : '#DCFCE7';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Mischievous face
        ctx.fillStyle = '#FFF';
        ctx.beginPath();
        ctx.arc(e.x - 5, e.y - 3, 3.2, 0, Math.PI * 2);
        ctx.arc(e.x + 5, e.y - 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(e.x - 5, e.y - 3, 1.5, 0, Math.PI * 2);
        ctx.arc(e.x + 5, e.y - 3, 1.5, 0, Math.PI * 2);
        ctx.fill();
        // Boss crown
        if (e.boss) {
          ctx.font = '14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('👑', e.x, e.y - e.r - 4);
        }
        ctx.restore();
      }

      // Flying Projectiles + Trails
      for (const p of st.projectiles) {
        if (!p.active) continue;
        const meta = ORB_META[p.kind];
        p.trail.forEach((pt, idx) => {
          ctx.fillStyle = `rgba(254, 240, 138, ${(idx / p.trail.length) * 0.55})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.5 + (idx / p.trail.length) * 4, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.save();
        const pg = ctx.createRadialGradient(p.x - 4, p.y - 4, 2, p.x, p.y, p.r);
        pg.addColorStop(0, meta.rim);
        pg.addColorStop(0.6, meta.color);
        pg.addColorStop(1, '#0F172A');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.emoji, p.x, p.y + 1);
        ctx.restore();
      }

      drawJuiceOverlay(ctx, juiceRef.current, W, H);
      ctx.restore();
    };

    const loop = () => {
      step();
      stepJuice(juiceRef.current, W, H);
      draw();
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [bestScore, detonateExplosion, isVi, maxStage, onSaveProgress]);

  const activeOrb = orbsLeft[0] ? ORB_META[orbsLeft[0]] : null;

  const handleClaim = async () => {
    if (!isSignedIn) {
      const pick = rewards[0];
      if (pick) {
        setClaimedReward(pick);
        onDemoResult(pick);
      }
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(remainingFreeToday <= 0, score);
      if (res?.reward) {
        setClaimedReward(res.reward);
        setShowFireworks(true);
        gameSound.victoryFanfare();
      }
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-gradient-to-b from-[#0E241A] via-[#091811] to-[#050E0A] p-4 sm:p-5 text-white shadow-2xl">
      <FireworksOverlay active={showFireworks} />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 text-[#1A0E03] shadow-lg">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-amber-100">
              {isVi ? 'ROAR Rồng Phá Thành' : 'ROAR Highland Slingshot Siege'}
            </h3>
            <p className="text-[11px] text-amber-200/75">
              {activeOrb
                ? `${activeOrb.emoji} ${isVi ? activeOrb.nameVi : activeOrb.nameEn}: ${isVi ? activeOrb.skillVi : activeOrb.skillEn}`
                : stageTitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-center">
            <div className="text-[10px] uppercase tracking-wider text-white/55">{isVi ? 'Điểm' : 'Score'}</div>
            <div className="font-mono text-sm font-black text-amber-300 tabular-nums">{score.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-center">
            <div className="text-[10px] uppercase tracking-wider text-white/55">{isVi ? 'Linh Vật' : 'Orbs'}</div>
            <div className="font-mono text-sm font-black text-emerald-300 tabular-nums">{orbsLeft.length}</div>
          </div>
          <button
            type="button"
            onClick={() => setBgmOn(gameSound.toggleGameBgm('slingshot'))}
            className={`flex h-9 w-9 items-center justify-center rounded-lg border transition ${
              bgmOn ? 'border-amber-400/60 bg-amber-400/20 text-amber-300' : 'border-white/15 bg-white/5 text-white/70 hover:bg-white/10'
            }`}
          >
            <Music className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const n = !muted;
              setMuted(n);
              gameSound.setMuted(n);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/10"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => initStage(stage, false)}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 text-xs font-bold text-white/90 hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isVi ? 'Chơi lại' : 'Reset'}</span>
          </button>
        </div>
      </div>

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={defeatedCount}
        progressTarget={totalBandits}
        unitLabel={isVi ? 'đối thủ' : 'bandits'}
        challengeNote={stageTitle}
        isVi={isVi}
        onSelectStage={(s) => initStage(s, false)}
      />

      <div className="relative overflow-hidden rounded-2xl border border-[#C6A667]/35 bg-[#08151B] shadow-inner">
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className="block w-full aspect-[780/430] cursor-grab active:cursor-grabbing touch-none select-none"
        />

        {phase === 'title' && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/70 p-5 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-400 via-amber-400 to-emerald-500 text-[#191003] shadow-xl">
              <Zap className="h-8 w-8" />
            </div>
            <h4 className="text-2xl sm:text-3xl font-black text-white">
              {isVi ? 'ROAR Rồng Phá Thành' : 'ROAR Highland Slingshot Siege'}
            </h4>
            <p className="mt-2 max-w-md text-xs sm:text-sm text-amber-100/80 leading-relaxed">
              {isVi
                ? 'Kéo ná bắn 4 Linh Vật (Hổ, Cáo Tam Phân, Đại Bàng Lao Đỉnh, Rồng Thăng Long) phá sập thành gỗ, kính, đá & thùng TNT! Chạm giữa trời hoặc nhấn Space để kích hoạt tuyệt chiêu!'
                : 'Pull the slingshot to launch 4 ROAR Mascots into wood, glass, stone & TNT fortresses! Tap mid-air or press Space to trigger special skills!'}
            </p>
            <button
              type="button"
              onClick={() => initStage(stage, false)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 px-6 py-3 text-sm font-black text-[#1B1202] shadow-lg transition hover:brightness-105 active:scale-95 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Phá Thành · Ải ${stage}` : `Launch Siege · Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stage_clear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={orbsLeft.length >= 2 ? 3 : orbsLeft.length === 1 ? 2 : 1}
            bonusText={`+${orbsLeft.length * 400}`}
            nextPreview={isVi ? 'Pháo đài đá & TNT nhiều tầng hơn' : 'Multi-tier stone & TNT fortress'}
            isVi={isVi}
            onReplayStage={() => initStage(stage, false)}
            onNextStage={() => initStage(stage + 1, true)}
          />
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-amber-400/35 bg-[#0C2117] p-5 text-center shadow-2xl">
              <Trophy className="mx-auto h-10 w-10 text-amber-300" />
              <h4 className="mt-2 text-xl font-black text-white">{isVi ? 'Hết Linh Vật Bắn!' : 'Out of Orbs!'}</h4>
              <p className="mt-1 text-xs text-white/70">
                {isVi ? `Điểm: ${score.toLocaleString()} · Kỷ lục: ${bestScore.toLocaleString()}` : `Score: ${score.toLocaleString()} · Best: ${bestScore.toLocaleString()}`}
              </p>
              {claimedReward && (
                <div className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-950/60 p-3 text-xs text-emerald-200">
                  <Sparkles className="mx-auto mb-1 h-4 w-4 text-amber-300" />
                  <strong>{isVi ? claimedReward.label_vi : claimedReward.label_en}</strong>
                </div>
              )}
              <div className="mt-4 flex flex-col gap-2">
                {!claimedReward && (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={handleClaim}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2.5 text-xs font-black text-[#1B1202] shadow-md transition hover:brightness-105"
                  >
                    <Gift className="h-4 w-4" />
                    {isSignedIn
                      ? remainingFreeToday > 0
                        ? isVi
                          ? `Nhận Quà Miễn Phí (${remainingFreeToday} lượt)`
                          : `Claim Free Reward (${remainingFreeToday} left)`
                        : isVi
                          ? `Đổi ${config?.extra_play_cost_points || 15} điểm nhận quà`
                          : `Spend ${config?.extra_play_cost_points || 15} pts`
                      : isVi
                        ? 'Mở Quà Demo'
                        : 'Open Demo Reward'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => initStage(stage, false)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {isVi ? 'Thử Lại Ải Này' : 'Retry Stage'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/65">
        <span>
          {isVi
            ? 'Điều khiển: Kéo ngược từ ná để bắn · Chạm màn hình hoặc bấm Space khi cầu đang bay để tung chiêu Linh Vật!'
            : 'Controls: Drag slingshot to fire · Tap screen or press Space mid-flight for Mascot Skill!'}
        </span>
        {!isSignedIn && (
          <button type="button" onClick={onRequireLogin} className="font-bold text-amber-300 hover:underline whitespace-nowrap shrink-0">
            {isVi ? 'Đăng nhập để nhận quà thật' : 'Sign in for real rewards'}
          </button>
        )}
      </div>
    </div>
  );
};

export default RoarSlingshotGame;
