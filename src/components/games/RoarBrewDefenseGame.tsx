import React, { useEffect, useRef, useState } from 'react';
import { Flame, Gift, Play, RotateCcw, Shield, Sparkles, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';
import {
  applyJuiceShake,
  createJuiceState,
  drawChillAtmosphere,
  drawJuiceOverlay,
  stepJuice,
  triggerBombExplosion,
  triggerLightning,
  triggerPraise,
} from './roarGameJuice';

interface GameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type TowerType = 'phin' | 'ice' | 'laser';

interface TowerNode {
  slotIdx: number;
  x: number;
  y: number;
  type: TowerType;
  level: number;
  cooldown: number;
}

interface EnemyUnit {
  id: number;
  pathDist: number;
  hp: number;
  maxHp: number;
  speed: number;
  slowTimer: number;
  kind: 'bug' | 'mold' | 'boss';
  reward: number;
}

interface Projectile {
  x: number;
  y: number;
  tx: number;
  ty: number;
  targetId: number;
  damage: number;
  type: TowerType;
  speed: number;
}

const W = 560;
const H = 360;

const WAYPOINTS = [
  { x: 0, y: 78 },
  { x: 165, y: 78 },
  { x: 165, y: 270 },
  { x: 385, y: 270 },
  { x: 385, y: 112 },
  { x: W, y: 112 },
];

const TOWER_SLOTS = [
  { x: 90, y: 146 },
  { x: 245, y: 120 },
  { x: 245, y: 205 },
  { x: 315, y: 205 },
  { x: 465, y: 185 },
  { x: 315, y: 115 },
];

const TOWER_META: Record<TowerType, { cost: number; range: number; damage: number; rate: number; color: string; nameVi: string; nameEn: string }> = {
  phin: { cost: 60, range: 125, damage: 22, rate: 26, color: '#F59E0B', nameVi: 'Tháp Phin', nameEn: 'Phin Cannon' },
  ice: { cost: 80, range: 135, damage: 14, rate: 32, color: '#38BDF8', nameVi: 'Tháp Sữa Đá', nameEn: 'Iced Slow' },
  laser: { cost: 115, range: 165, damage: 42, rate: 42, color: '#F472B6', nameVi: 'Espresso Tia', nameEn: 'Espresso Laser' },
};

function pointAlongPath(dist: number): { x: number; y: number; done: boolean } {
  let rem = dist;
  for (let i = 0; i < WAYPOINTS.length - 1; i++) {
    const a = WAYPOINTS[i];
    const b = WAYPOINTS[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (rem <= segLen) {
      const t = segLen > 0 ? rem / segLen : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, done: false };
    }
    rem -= segLen;
  }
  const last = WAYPOINTS[WAYPOINTS.length - 1];
  return { x: last.x, y: last.y, done: true };
}

const MAX_STAGES = 5;

export const RoarBrewDefenseGame: React.FC<GameProps> = ({
  lang,
  rewards,
  remainingFreeToday,
  isSignedIn,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isVi = lang !== 'en';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'TITLE_MENU' | 'PLAYING' | 'STAGE_CLEAR' | 'GAME_OVER'>('TITLE_MENU');
  const [stage, setStage] = useState(1);
  const [score, setScore] = useState(0);
  const [beansGold, setBeansGold] = useState(170);
  const [baseHp, setBaseHp] = useState(10);
  const [defeatedInWave, setDefeatedInWave] = useState(0);
  const [waveTotal, setWaveTotal] = useState(8);
  const [selectedTower, setSelectedTower] = useState<TowerType>('phin');
  const [fastSpeed, setFastSpeed] = useState(false);
  const [feverReady, setFeverReady] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const stateRef = useRef({
    stage: 1,
    score: 0,
    gold: 170,
    hp: 10,
    towers: [] as TowerNode[],
    enemies: [] as EnemyUnit[],
    projectiles: [] as Projectile[],
    spawnQueue: [] as Array<'bug' | 'mold' | 'boss'>,
    spawnTimer: 0,
    defeated: 0,
    waveTarget: 8,
    enemyIdSeq: 1,
    feverCharge: 0,
    selectedTower: 'phin' as TowerType,
    fast: false,
    juice: createJuiceState(W, H, 20),
  });

  useEffect(() => {
    stateRef.current.selectedTower = selectedTower;
  }, [selectedTower]);

  useEffect(() => {
    stateRef.current.fast = fastSpeed;
  }, [fastSpeed]);

  const buildWaveQueue = (st: number): Array<'bug' | 'mold' | 'boss'> => {
    const q: Array<'bug' | 'mold' | 'boss'> = [];
    const total = 6 + st * 3;
    for (let i = 0; i < total; i++) {
      q.push(i % 3 === 2 && st >= 2 ? 'mold' : 'bug');
    }
    if (st === 3 || st === MAX_STAGES) {
      q.push('boss');
    }
    return q;
  };

  const setupStage = (st: number, resetAll: boolean) => {
    const s = stateRef.current;
    const queue = buildWaveQueue(st);
    s.stage = st;
    s.spawnQueue = queue;
    s.enemies = [];
    s.projectiles = [];
    s.spawnTimer = 20;
    s.defeated = 0;
    s.waveTarget = queue.length;
    if (resetAll) {
      s.score = 0;
      s.gold = 185;
      s.hp = 10;
      s.towers = [];
      s.feverCharge = 0;
      s.juice = createJuiceState(W, H, 20);
      setScore(0);
      setBeansGold(185);
      setBaseHp(10);
      setFeverReady(false);
      setShowFireworks(false);
    } else {
      s.gold += 95;
      setBeansGold(s.gold);
    }
    setStage(st);
    setDefeatedInWave(0);
    setWaveTotal(queue.length);
    setPhase('PLAYING');
    if (st === 3 || st === MAX_STAGES) {
      gameSound.bossAlertSiren();
    } else {
      gameSound.playClick();
    }
  };

  const handleCanvasTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;

    const s = stateRef.current;
    const slotIdx = TOWER_SLOTS.findIndex((sl) => Math.hypot(sl.x - x, sl.y - y) <= 28);
    if (slotIdx < 0) return;

    const existing = s.towers.find((tw) => tw.slotIdx === slotIdx);
    if (existing) {
      const upgCost = 55 * existing.level;
      if (existing.level < 3 && s.gold >= upgCost) {
        s.gold -= upgCost;
        existing.level += 1;
        setBeansGold(s.gold);
        gameSound.powerupCollect();
        triggerPraise(s.juice, `LV.${existing.level}!`, existing.x, existing.y - 18, 'gold');
      } else {
        gameSound.cubeBlocked();
      }
      return;
    }

    const meta = TOWER_META[s.selectedTower];
    if (s.gold < meta.cost) {
      gameSound.cubeBlocked();
      return;
    }
    s.gold -= meta.cost;
    setBeansGold(s.gold);
    s.towers.push({
      slotIdx,
      x: TOWER_SLOTS[slotIdx].x,
      y: TOWER_SLOTS[slotIdx].y,
      type: s.selectedTower,
      level: 1,
      cooldown: 0,
    });
    gameSound.placeBlock(3);
    triggerPraise(s.juice, isVi ? meta.nameVi : meta.nameEn, TOWER_SLOTS[slotIdx].x, TOWER_SLOTS[slotIdx].y - 18, 'emerald');
  };

  const triggerRoastMeteor = () => {
    const s = stateRef.current;
    if (s.feverCharge < 100 || phase !== 'PLAYING') return;
    s.feverCharge = 0;
    setFeverReady(false);
    gameSound.feverActivate();
    for (const en of s.enemies) {
      const pt = pointAlongPath(en.pathDist);
      en.hp -= en.kind === 'boss' ? 140 : 999;
      triggerLightning(s.juice, W * 0.5, 16, pt.x, pt.y, '#FDE047', false);
      triggerBombExplosion(s.juice, pt.x, pt.y, 'medium', '#F59E0B');
    }
    triggerPraise(s.juice, isVi ? 'MƯA LỬA RANG MỘC!!' : 'ROAST METEOR STORM!!', W / 2, H / 2 - 20, 'fire');
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let raf = 0;
    let tickCount = 0;

    const loop = () => {
      const s = stateRef.current;
      const steps = s.fast ? 2 : 1;

      for (let step = 0; step < steps; step++) {
        tickCount += 1;
        // Spawn enemies
        if (s.spawnQueue.length > 0) {
          s.spawnTimer -= 1;
          if (s.spawnTimer <= 0) {
            const kind = s.spawnQueue.shift()!;
            const hpScale = 1 + (s.stage - 1) * 0.35;
            const maxHp = kind === 'boss' ? Math.round(360 * hpScale) : kind === 'mold' ? Math.round(78 * hpScale) : Math.round(44 * hpScale);
            s.enemies.push({
              id: s.enemyIdSeq++,
              pathDist: 0,
              hp: maxHp,
              maxHp,
              speed: kind === 'boss' ? 0.62 : kind === 'mold' ? 0.85 : 1.15 + s.stage * 0.08,
              slowTimer: 0,
              kind,
              reward: kind === 'boss' ? 95 : kind === 'mold' ? 24 : 16,
            });
            s.spawnTimer = kind === 'boss' ? 90 : Math.max(24, 52 - s.stage * 5);
          }
        }

        // Move enemies
        for (let i = s.enemies.length - 1; i >= 0; i--) {
          const en = s.enemies[i];
          if (en.hp <= 0) {
            const pos = pointAlongPath(en.pathDist);
            s.gold += en.reward;
            s.score += en.kind === 'boss' ? 450 : en.kind === 'mold' ? 110 : 65;
            s.defeated += 1;
            s.feverCharge = Math.min(100, s.feverCharge + (en.kind === 'boss' ? 50 : 16));
            triggerBombExplosion(s.juice, pos.x, pos.y, en.kind === 'boss' ? 'mega' : 'medium', en.kind === 'boss' ? '#F43F5E' : '#F59E0B');
            if (en.kind === 'boss') {
              gameSound.blockBombBlast();
              triggerPraise(s.juice, isVi ? 'HẠ BOSS +450!' : 'BOSS DOWN +450!', pos.x, pos.y - 20, 'lightning');
            } else {
              gameSound.catchGood();
            }
            s.enemies.splice(i, 1);
            continue;
          }
          if (en.slowTimer > 0) en.slowTimer -= 1;
          en.pathDist += en.slowTimer > 0 ? en.speed * 0.45 : en.speed;
          const pos = pointAlongPath(en.pathDist);
          if (pos.done) {
            s.hp = Math.max(0, s.hp - (en.kind === 'boss' ? 3 : 1));
            s.defeated += 1;
            gameSound.catchBad();
            s.enemies.splice(i, 1);
          }
        }

        // Towers fire
        for (const tw of s.towers) {
          if (tw.cooldown > 0) {
            tw.cooldown -= 1;
            continue;
          }
          const meta = TOWER_META[tw.type];
          const range = meta.range + (tw.level - 1) * 18;
          let target: EnemyUnit | null = null;
          let bestDist = -1;
          for (const en of s.enemies) {
            const p = pointAlongPath(en.pathDist);
            if (Math.hypot(p.x - tw.x, p.y - tw.y) <= range && en.pathDist > bestDist) {
              bestDist = en.pathDist;
              target = en;
            }
          }
          if (target) {
            const p = pointAlongPath(target.pathDist);
            const dmg = Math.round(meta.damage * (1 + (tw.level - 1) * 0.48));
            if (tw.type === 'laser') {
              target.hp -= dmg;
              triggerLightning(s.juice, tw.x, tw.y, p.x, p.y, '#F472B6', false);
              gameSound.dragonPlasma(tw.level >= 2);
            } else {
              s.projectiles.push({
                x: tw.x,
                y: tw.y,
                tx: p.x,
                ty: p.y,
                targetId: target.id,
                damage: dmg,
                type: tw.type,
                speed: 7.5,
              });
              gameSound.tick();
            }
            tw.cooldown = Math.max(12, meta.rate - (tw.level - 1) * 4);
          }
        }

        // Move projectiles
        for (let i = s.projectiles.length - 1; i >= 0; i--) {
          const pr = s.projectiles[i];
          const target = s.enemies.find((e) => e.id === pr.targetId);
          if (target) {
            const tp = pointAlongPath(target.pathDist);
            pr.tx = tp.x;
            pr.ty = tp.y;
          }
          const dx = pr.tx - pr.x;
          const dy = pr.ty - pr.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= pr.speed + 4) {
            if (target) {
              target.hp -= pr.damage;
              if (pr.type === 'ice') target.slowTimer = 95;
            }
            s.projectiles.splice(i, 1);
          } else {
            pr.x += (dx / dist) * pr.speed;
            pr.y += (dy / dist) * pr.speed;
          }
        }
      }

      if (tickCount % 6 === 0) {
        setScore(s.score);
        setBeansGold(s.gold);
        setBaseHp(s.hp);
        setDefeatedInWave(s.defeated);
        setFeverReady(s.feverCharge >= 100);
      }

      // Check win / lose
      if (s.hp <= 0) {
        setBaseHp(0);
        setScore(s.score);
        setPhase('GAME_OVER');
        gameSound.gameOver();
        onSaveProgress?.({
          currentLevel: s.stage,
          maxLevel: Math.max(savedProgress?.max_level || 1, s.stage),
          bestScore: Math.max(savedProgress?.best_score || 0, s.score),
          incrementPlay: true,
        });
        return;
      }

      if (s.spawnQueue.length === 0 && s.enemies.length === 0) {
        s.score += s.stage * 220 + s.hp * 25;
        setScore(s.score);
        setDefeatedInWave(s.waveTarget);
        onSaveProgress?.({
          currentLevel: s.stage,
          maxLevel: Math.max(savedProgress?.max_level || 1, s.stage),
          bestScore: Math.max(savedProgress?.best_score || 0, s.score),
          incrementPlay: s.stage === MAX_STAGES,
        });
        if (s.stage >= MAX_STAGES) {
          setShowFireworks(true);
          gameSound.victoryFanfare();
          setPhase('GAME_OVER');
        } else {
          gameSound.stageClearFanfare(s.stage);
          setPhase('STAGE_CLEAR');
        }
        return;
      }

      // Render 60fps canvas
      stepJuice(s.juice, W, H);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.fillStyle = '#071B12';
        ctx.fillRect(0, 0, W, H);
        drawChillAtmosphere(ctx, s.juice, W, H);
        applyJuiceShake(ctx, s.juice, W, H);

        // Path road
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(198,166,103,0.18)';
        ctx.lineWidth = 34;
        ctx.beginPath();
        WAYPOINTS.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();

        ctx.strokeStyle = '#C6A667';
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        // Tower slots
        TOWER_SLOTS.forEach((sl, idx) => {
          const placed = s.towers.find((t) => t.slotIdx === idx);
          ctx.save();
          if (!placed) {
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(sl.x, sl.y, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.55)';
            ctx.font = 'bold 14px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('+', sl.x, sl.y);
          } else {
            const meta = TOWER_META[placed.type];
            ctx.fillStyle = meta.color;
            ctx.shadowColor = meta.color;
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(sl.x, sl.y, 17 + placed.level * 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#071710';
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`L${placed.level}`, sl.x, sl.y);
          }
          ctx.restore();
        });

        // Enemies
        for (const en of s.enemies) {
          const p = pointAlongPath(en.pathDist);
          const r = en.kind === 'boss' ? 19 : en.kind === 'mold' ? 13 : 10;
          ctx.save();
          ctx.fillStyle = en.slowTimer > 0 ? '#38BDF8' : en.kind === 'boss' ? '#EF4444' : en.kind === 'mold' ? '#A855F7' : '#FB923C';
          ctx.shadowColor = ctx.fillStyle;
          ctx.shadowBlur = en.kind === 'boss' ? 16 : 8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          // HP bar
          const bw = r * 2.2;
          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          ctx.fillRect(p.x - bw / 2, p.y - r - 8, bw, 4);
          ctx.fillStyle = '#34D399';
          ctx.fillRect(p.x - bw / 2, p.y - r - 8, bw * Math.max(0, en.hp / en.maxHp), 4);
          ctx.restore();
        }

        // Projectiles
        for (const pr of s.projectiles) {
          ctx.save();
          ctx.fillStyle = pr.type === 'ice' ? '#7DD3FC' : '#FDE047';
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        drawJuiceOverlay(ctx, s.juice, W, H);
        ctx.restore();
      }

      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [phase, isVi, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level]);

  const handleClaim = async () => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, stateRef.current.score);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-[#081A12] p-4 sm:p-5 text-white space-y-3.5 overflow-hidden">
      <FireworksOverlay active={showFireworks} />

      <StageProgressBar
        stage={stage}
        maxStage={MAX_STAGES}
        progressCurrent={defeatedInWave}
        progressTarget={waveTotal}
        unitLabel={isVi ? 'địch' : 'foes'}
        challengeNote={stage === 3 || stage === 5 ? (isVi ? 'Có Boss Vua Cà Phê Tẩm!' : 'Boss Wave Incoming!') : (isVi ? 'Đặt & nâng cấp 3 loại tháp' : 'Place & upgrade 3 towers')}
        isVi={isVi}
      />

      {/* HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums bg-black/30 rounded-xl px-3.5 py-2 border border-white/10">
        <div className="flex items-center gap-3">
          <span className="text-amber-300 font-bold">{isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}</span>
          <span className="text-white/30">·</span>
          <span className="text-emerald-300 font-bold">{isVi ? 'Hạt Vàng:' : 'Gold:'} {beansGold}</span>
          <span className="text-white/30">·</span>
          <span className="text-rose-300 font-bold">HP: {baseHp}/10</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFastSpeed((f) => !f)}
            className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition ${fastSpeed ? 'bg-amber-400 text-[#120D04]' : 'bg-white/10 text-white/80 hover:bg-white/15'}`}
          >
            {fastSpeed ? '2× ON' : '1×'}
          </button>
          <button
            type="button"
            disabled={!feverReady || phase !== 'PLAYING'}
            onClick={triggerRoastMeteor}
            className={`px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer transition ${
              feverReady ? 'bg-gradient-to-r from-rose-500 to-amber-400 text-white animate-pulse' : 'bg-white/10 text-white/40'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{isVi ? 'Mưa Lửa' : 'Meteor'}</span>
          </button>
        </div>
      </div>

      {/* Tower selector */}
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(TOWER_META) as TowerType[]).map((tk) => {
          const m = TOWER_META[tk];
          const active = selectedTower === tk;
          return (
            <button
              key={tk}
              type="button"
              onClick={() => setSelectedTower(tk)}
              className={`rounded-xl px-2.5 py-2 text-left border transition cursor-pointer ${
                active ? 'border-[#C6A667] bg-[#00552B]/65' : 'border-white/10 bg-white/5 hover:bg-white/10'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span style={{ color: m.color }}>{isVi ? m.nameVi : m.nameEn}</span>
                <span className="font-mono text-amber-200">{m.cost}g</span>
              </div>
              <p className="text-[10px] text-white/65 mt-0.5 truncate">
                {tk === 'phin'
                  ? isVi ? 'Bắn nhanh sát thương đều' : 'Fast balanced cannon'
                  : tk === 'ice'
                  ? isVi ? 'Làm chậm 55% diện rộng' : 'Slows foes by 55%'
                  : isVi ? 'Tia sét xuyên giáp Boss' : 'High-damage Boss laser'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Arena Canvas */}
      <div className="relative rounded-xl overflow-hidden border border-[#C6A667]/25 bg-[#05120C]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handleCanvasTap}
          className="w-full h-auto block cursor-pointer touch-none"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center space-y-3">
            <Shield className="w-10 h-10 text-amber-300" />
            <h3 className="text-xl sm:text-2xl font-serif font-bold">
              {isVi ? 'ROAR Thủ Thành Pháo Đài Phin' : 'ROAR Highland Brew Defense'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md">
              {isVi
                ? 'Chạm vào các ô dấu (+) để đặt Tháp Phin, Sữa Đá, Espresso Tia — chạm lại vào tháp để nâng cấp L2/L3. Bảo vệ kho hạt qua 5 đợt tấn công & hạ Boss!'
                : 'Tap (+) pads to build & upgrade 3 coffee towers across 5 escalating waves including Boss Raids!'}
            </p>
            <button
              type="button"
              onClick={() => setupStage(1, true)}
              className="px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d7b97c] text-[#0D1A13] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{isVi ? 'Bắt đầu Màn 1' : 'Start Wave 1'}</span>
            </button>
          </div>
        )}

        {phase === 'STAGE_CLEAR' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={baseHp >= 8 ? 3 : baseHp >= 5 ? 2 : 1}
            bonusText={`+${stage * 220} pts`}
            nextPreview={stage + 1 === 3 || stage + 1 === 5 ? (isVi ? 'Boss Vua Cà Phê Tẩm xuất hiện!' : 'Boss Raid Wave!') : (isVi ? 'Đợt địch đông & nhanh hơn' : 'Faster armored wave')}
            isVi={isVi}
            onReplayStage={() => setupStage(stage, false)}
            onNextStage={() => setupStage(stage + 1, false)}
          />
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center space-y-3">
            <Trophy className="w-10 h-10 text-amber-300" />
            <h3 className="text-xl font-bold">
              {baseHp > 0
                ? isVi ? 'CHIẾN THẮNG PHÁO ĐÀI CAO NGUYÊN!' : 'HIGHLAND CITADEL DEFENDED!'
                : isVi ? 'KHO HẠT THẤT THỦ — THỬ LẠI NHÉ!' : 'CITADEL BREACHED — TRY AGAIN!'}
            </h3>
            <p className="text-sm font-mono text-amber-200 tabular-nums">
              {isVi ? `Điểm tổng: ${score.toLocaleString()} · Đạt Màn ${stage}/${MAX_STAGES}` : `Final Score: ${score.toLocaleString()} · Stage ${stage}/${MAX_STAGES}`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setupStage(1, true)}
                className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chơi lại từ Màn 1' : 'Play Again'}</span>
              </button>
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-4 py-2 rounded-xl bg-[#C6A667] hover:bg-[#d7b97c] text-[#0D1A13] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{claiming ? '...' : isVi ? 'Nhận thưởng ROAR' : 'Claim ROAR Reward'}</span>
              </button>
              {!isSignedIn && rewards[0] && (
                <button
                  type="button"
                  onClick={() => onDemoResult(rewards[0])}
                  className="px-3.5 py-2 rounded-xl border border-amber-300/40 text-amber-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Mở quà thử' : 'Demo Prize'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
