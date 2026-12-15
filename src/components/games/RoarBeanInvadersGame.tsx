import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Crosshair, Gift, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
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

const W = 500;
const H = 380;

interface Invader {
  x: number;
  y: number;
  hp: number;
  kind: 'bug' | 'moth' | 'boss';
  alive: boolean;
}

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromEnemy: boolean;
}

interface DropItem {
  x: number;
  y: number;
  kind: 'triple' | 'heal';
}

interface WaveSpec {
  nameVi: string;
  nameEn: string;
  rows: number;
  cols: number;
  speed: number;
  fireRate: number;
  noteVi: string;
  noteEn: string;
}

const WAVES: WaveSpec[] = [
  { nameVi: 'Đợt 1 · Bọ Sâu Vườn Trẻ', nameEn: 'Wave 1 · Orchard Scout', rows: 3, cols: 7, speed: 0.9, fireRate: 0.012, noteVi: 'Tiêu diệt 21 sâu hạt bảo vệ kho rang', noteEn: 'Clear 21 coffee borers defending the roastery' },
  { nameVi: 'Đợt 2 · Bướm Đêm Cao Nguyên', nameEn: 'Wave 2 · Highland Moths', rows: 3, cols: 8, speed: 1.15, fireRate: 0.018, noteVi: 'Bướm hàng trên chịu 2 phát bắn · Nhặt tia 3 nòng!', noteEn: 'Top-row moths take 2 hits · Catch Triple-Beam drops!' },
  { nameVi: 'Đợt 3 · Bão Côn Trùng', nameEn: 'Wave 3 · Swarm Front', rows: 4, cols: 8, speed: 1.32, fireRate: 0.024, noteVi: '32 mục tiêu di chuyển nhanh · Tận dụng khiên Phin', noteEn: '32 fast invaders · Use your Phin shields wisely' },
  { nameVi: 'Đợt 4 · Đội Quân Giáp Sắt', nameEn: 'Wave 4 · Iron Carapace', rows: 4, cols: 8, speed: 1.5, fireRate: 0.03, noteVi: 'Nhiều quái 2 máu · Ăn đạn 3 tia để quét gọn', noteEn: 'Armored swarm · Chain Triple-Shot bursts' },
  { nameVi: 'Đợt 5 · Trùm Sâu Chúa Bazan', nameEn: 'Wave 5 · Basalt Moth Queen', rows: 4, cols: 9, speed: 1.7, fireRate: 0.036, noteVi: 'Trận chiến cuối · Quét sạch đội hình nhận đại thưởng!', noteEn: 'Final battle · Wipe out the elite armada!' },
];

function createInvaders(waveIdx: number): Invader[] {
  const spec = WAVES[waveIdx];
  const list: Invader[] = [];
  const gapX = 46;
  const startX = (W - (spec.cols - 1) * gapX) / 2;
  for (let r = 0; r < spec.rows; r++) {
    for (let c = 0; c < spec.cols; c++) {
      const isBossRow = r === 0 && waveIdx >= 3;
      const isMoth = r === 0 || (waveIdx >= 2 && r === 1);
      list.push({
        x: startX + c * gapX,
        y: 44 + r * 36,
        hp: isBossRow ? 3 : isMoth ? 2 : 1,
        kind: isBossRow ? 'boss' : isMoth ? 'moth' : 'bug',
        alive: true,
      });
    }
  }
  return list;
}

export const RoarBeanInvadersGame: React.FC<GameProps> = ({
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
  const isVi = lang === 'vi';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [phase, setPhase] = useState<'idle' | 'playing' | 'stageClear' | 'ended'>('idle');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [hp, setHp] = useState(3);
  const [killed, setKilled] = useState(0);
  const [tripleTicks, setTripleTicks] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const keysRef = useRef({ left: false, right: false, fire: false });
  const stateRef = useRef({
    px: W / 2,
    invaders: createInvaders(0),
    totalInWave: 21,
    dir: 1,
    bullets: [] as Bullet[],
    drops: [] as DropItem[],
    shields: [
      { x: 105, hp: 5 },
      { x: 250, hp: 5 },
      { x: 395, hp: 5 },
    ],
    score: 0,
    hp: 3,
    stage: 1,
    tripleTicks: 0,
    cooldown: 0,
    active: false,
    tick: 0,
    juice: createJuiceState(W, H),
  });

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = WAVES[Math.min(WAVES.length - 1, Math.max(0, stage - 1))];

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(WAVES.length, targetStage));
    const inv = createInvaders(clamped - 1);
    const s = stateRef.current;
    s.px = W / 2;
    s.invaders = inv;
    s.totalInWave = inv.length;
    s.dir = 1;
    s.bullets = [];
    s.drops = [];
    s.shields = [
      { x: 105, hp: 5 },
      { x: 250, hp: 5 },
      { x: 395, hp: 5 },
    ];
    s.hp = 3;
    s.stage = clamped;
    s.tripleTicks = 0;
    s.cooldown = 0;
    s.tick = 0;
    s.active = true;
    if (resetScore) {
      s.score = 0;
      setScore(0);
    }
    setStage(clamped);
    setHp(3);
    setKilled(0);
    setTripleTicks(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = true;
      if (e.key === ' ' || e.key === 'ArrowUp') {
        if (stateRef.current.active) e.preventDefault();
        keysRef.current.fire = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = false;
      if (e.key === ' ' || e.key === 'ArrowUp') keysRef.current.fire = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loop = () => {
      const s = stateRef.current;
      if (!s.active) return;
      s.tick += 1;
      const wSpec = WAVES[s.stage - 1];

      if (keysRef.current.left) s.px = Math.max(28, s.px - 5.2);
      if (keysRef.current.right) s.px = Math.min(W - 28, s.px + 5.2);
      if (s.cooldown > 0) s.cooldown -= 1;
      if (s.tripleTicks > 0) {
        s.tripleTicks -= 1;
        if (s.tick % 10 === 0) setTripleTicks(s.tripleTicks);
      }

      // Auto-fire or space-fire for effortless mobile + desktop play
      if (s.cooldown === 0 && (keysRef.current.fire || s.tick % 14 === 0)) {
        s.cooldown = s.tripleTicks > 0 ? 11 : 14;
        if (s.tripleTicks > 0) {
          s.bullets.push(
            { x: s.px, y: H - 44, vx: 0, vy: -7.5, fromEnemy: false },
            { x: s.px - 8, y: H - 40, vx: -1.4, vy: -7.2, fromEnemy: false },
            { x: s.px + 8, y: H - 40, vx: 1.4, vy: -7.2, fromEnemy: false }
          );
        } else {
          s.bullets.push({ x: s.px, y: H - 44, vx: 0, vy: -7.5, fromEnemy: false });
        }
        gameSound.tick();
      }

      // Move invaders
      const alive = s.invaders.filter((i) => i.alive);
      let hitWall = false;
      const pace = wSpec.speed * (1 + (1 - alive.length / s.totalInWave) * 0.75);
      for (const inv of alive) {
        inv.x += s.dir * pace;
        if (inv.x < 24 || inv.x > W - 24) hitWall = true;
      }
      if (hitWall) {
        s.dir *= -1;
        for (const inv of alive) {
          inv.y += 16;
          if (inv.y >= H - 62) {
            s.active = false;
            const newBest = Math.max(bestScore, s.score);
            setBestScore(newBest);
            onSaveProgress?.({ currentLevel: s.stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
            gameSound.catchBad();
            setPhase('ended');
            return;
          }
        }
      }

      // Enemy shots
      if (alive.length > 0 && Math.random() < wSpec.fireRate) {
        const shooter = alive[Math.floor(Math.random() * alive.length)];
        s.bullets.push({ x: shooter.x, y: shooter.y + 12, vx: 0, vy: 4.1 + s.stage * 0.3, fromEnemy: true });
      }

      // Update drops
      for (let i = s.drops.length - 1; i >= 0; i--) {
        const d = s.drops[i];
        d.y += 2.6;
        if (Math.abs(d.x - s.px) < 28 && Math.abs(d.y - (H - 30)) < 24) {
          if (d.kind === 'triple') {
            s.tripleTicks = 280;
            setTripleTicks(280);
            gameSound.feverActivate();
            triggerPraise(s.juice, 'TRIPLE BEAM!', s.px, H - 56, 'lightning');
          } else {
            s.hp = Math.min(4, s.hp + 1);
            setHp(s.hp);
            gameSound.powerupCollect();
            triggerPraise(s.juice, '+1 HP', s.px, H - 56, 'emerald');
          }
          s.drops.splice(i, 1);
        } else if (d.y > H + 20) {
          s.drops.splice(i, 1);
        }
      }

      // Update bullets
      for (let i = s.bullets.length - 1; i >= 0; i--) {
        const b = s.bullets[i];
        b.x += b.vx;
        b.y += b.vy;
        if (b.y < -15 || b.y > H + 15 || b.x < -15 || b.x > W + 15) {
          s.bullets.splice(i, 1);
          continue;
        }

        // Shield check
        let hitShield = false;
        for (const sh of s.shields) {
          if (sh.hp > 0 && Math.abs(b.x - sh.x) < 28 && Math.abs(b.y - (H - 76)) < 14) {
            if (b.fromEnemy) sh.hp -= 1;
            hitShield = true;
            break;
          }
        }
        if (hitShield) {
          s.bullets.splice(i, 1);
          continue;
        }

        if (b.fromEnemy) {
          if (Math.abs(b.x - s.px) < 22 && Math.abs(b.y - (H - 30)) < 18) {
            s.bullets.splice(i, 1);
            s.hp -= 1;
            setHp(s.hp);
            triggerBombExplosion(s.juice, s.px, H - 30, 'medium', '#EF4444');
            gameSound.catchBad();
            if (s.hp <= 0) {
              s.active = false;
              const newBest = Math.max(bestScore, s.score);
              setBestScore(newBest);
              onSaveProgress?.({ currentLevel: s.stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
              setPhase('ended');
              return;
            }
          }
        } else {
          for (const inv of s.invaders) {
            if (!inv.alive) continue;
            if (Math.abs(b.x - inv.x) < 18 && Math.abs(b.y - inv.y) < 15) {
              s.bullets.splice(i, 1);
              inv.hp -= 1;
              if (inv.hp <= 0) {
                inv.alive = false;
                const pts = inv.kind === 'boss' ? 80 : inv.kind === 'moth' ? 45 : 25;
                s.score += pts;
                setScore(s.score);
                const deadCount = s.invaders.filter((x) => !x.alive).length;
                setKilled(deadCount);
                triggerBombExplosion(s.juice, inv.x, inv.y, inv.kind === 'boss' ? 'mega' : 'medium', '#F59E0B');
                gameSound.coin();
                if (Math.random() < 0.12) {
                  s.drops.push({ x: inv.x, y: inv.y, kind: Math.random() < 0.72 ? 'triple' : 'heal' });
                }
              } else {
                gameSound.catchGood();
              }
              break;
            }
          }
        }
      }

      // Check wave clear
      if (s.invaders.every((inv) => !inv.alive)) {
        s.active = false;
        const bonus = s.hp * 70 + s.stage * 90;
        s.score += bonus;
        setScore(s.score);
        const nextMax = Math.max(maxStage, Math.min(WAVES.length, s.stage + 1));
        setMaxStage(nextMax);
        const newBest = Math.max(bestScore, s.score);
        setBestScore(newBest);
        onSaveProgress?.({
          currentLevel: Math.min(WAVES.length, s.stage + 1),
          maxLevel: nextMax,
          bestScore: newBest,
          incrementPlay: true,
        });
        gameSound.stageClearFanfare(s.stage);
        setPhase(s.stage >= WAVES.length ? 'ended' : 'stageClear');
        return;
      }

      stepJuice(s.juice, W, H);

      // Render
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);
      drawChillAtmosphere(ctx, s.juice, W, H);

      // Shields
      for (const sh of s.shields) {
        if (sh.hp <= 0) continue;
        ctx.fillStyle = `rgba(52, 211, 153, ${0.25 + sh.hp * 0.14})`;
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sh.x - 26, H - 84, 52, 16, 6);
        ctx.fill();
        ctx.stroke();
      }

      // Invaders
      for (const inv of s.invaders) {
        if (!inv.alive) continue;
        ctx.fillStyle = inv.kind === 'boss' ? '#F43F5E' : inv.kind === 'moth' ? '#A855F7' : '#F59E0B';
        ctx.beginPath();
        ctx.roundRect(inv.x - 16, inv.y - 12, 32, 24, 7);
        ctx.fill();
        ctx.font = '15px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(inv.kind === 'boss' ? '👾' : inv.kind === 'moth' ? '🦋' : '🪲', inv.x, inv.y + 1);
      }

      // Drops
      for (const d of s.drops) {
        ctx.fillStyle = d.kind === 'triple' ? '#38BDF8' : '#34D399';
        ctx.beginPath();
        ctx.arc(d.x, d.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#06151f';
        ctx.font = 'bold 12px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.kind === 'triple' ? '⚡' : '❤', d.x, d.y + 1);
      }

      // Bullets
      for (const b of s.bullets) {
        ctx.fillStyle = b.fromEnemy ? '#FB7185' : '#FDE047';
        ctx.shadowColor = b.fromEnemy ? '#FB7185' : '#FDE047';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.roundRect(b.x - 2.5, b.y - 7, 5, 14, 3);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Player Espresso Turret
      ctx.fillStyle = s.tripleTicks > 0 ? '#38BDF8' : '#C6A667';
      ctx.beginPath();
      ctx.moveTo(s.px, H - 48);
      ctx.lineTo(s.px + 22, H - 18);
      ctx.lineTo(s.px - 22, H - 18);
      ctx.closePath();
      ctx.fill();
      ctx.font = '14px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☕', s.px, H - 28);

      drawJuiceOverlay(ctx, s.juice, W, H);
      ctx.restore();

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [phase, bestScore, maxStage, onSaveProgress]);

  const handleClaim = async (usePoints: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(usePoints, score);
      if (res?.reward) {
        setWonReward(res.reward);
        gameSound.win();
      }
    } finally {
      setClaiming(false);
    }
  };

  const handleDemo = () => {
    if (rewards.length === 0) return;
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1300) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  const totalTargets = spec.rows * spec.cols;

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0b1b1e] to-[#060f11] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={killed}
        progressTarget={totalTargets}
        unitLabel={isVi ? 'quái' : 'bugs'}
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold text-amber-300">
            {isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}
          </span>
          {tripleTicks > 0 && <span className="font-bold text-sky-300">TRIPLE BEAM!</span>}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-rose-300">{'❤'.repeat(Math.max(0, hp))}</span>
          <span className="text-white/60">
            {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      <div className="relative mx-auto max-w-[500px] overflow-hidden rounded-xl border border-white/10 bg-[#050c0f]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="block w-full h-auto touch-none select-none"
          onPointerMove={(e) => {
            if (phase !== 'playing') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * W;
            stateRef.current.px = Math.max(28, Math.min(W - 28, relX));
          }}
        />

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-rose-500 text-[#180a06] shadow-lg">
              <Crosshair className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Đại Chiến Sâu Hạt' : 'ROAR Roast Invaders'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Di chuyển pháo Espresso (chuột/chạm/phím A-D) bắn hạ 5 đợt côn trùng bảo vệ kho hạt rang Tây Nguyên!'
                : 'Slide your Espresso Cannon to blast 5 waves of coffee borers & moth bosses while grabbing Triple-Beam power-ups!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Khai Hỏa Đợt ${stage}` : `Launch Wave ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={hp >= 3 ? 3 : hp === 2 ? 2 : 1}
            bonusText={`+${hp * 70 + stage * 90} pts`}
            nextPreview={isVi ? WAVES[stage]?.nameVi : WAVES[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/82 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {hp > 0 ? (isVi ? 'Quét Sạch 5 Đợt Quái!' : 'All 5 Waves Cleared!') : isVi ? 'Kho Rang Bị Công Phá!' : 'Defense Breached!'}
            </h3>
            <p className="mt-1 font-mono text-base font-bold text-amber-300">{score.toLocaleString()} pts</p>

            {wonReward ? (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-200">
                {isVi ? wonReward.label_vi : wonReward.label_en}
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {remainingFreeToday > 0 ? (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#1a1304] cursor-pointer"
                  >
                    <Gift className="h-4 w-4" />
                    {isVi ? `Nhận thưởng (${remainingFreeToday})` : `Claim Free (${remainingFreeToday})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={claiming || userPoints < extraCost}
                    onClick={() => handleClaim(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-[#081a12] disabled:opacity-40 cursor-pointer"
                  >
                    <Zap className="h-4 w-4" />
                    {isVi ? `Đổi ${extraCost} điểm` : `Claim (${extraCost} pts)`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemo}
                  className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {isVi ? 'Thử quà Demo' : 'Demo'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isVi ? 'Chơi lại Đợt 1' : 'Replay from Wave 1'}
            </button>
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onPointerDown={() => {
            keysRef.current.left = true;
          }}
          onPointerUp={() => {
            keysRef.current.left = false;
          }}
          onPointerLeave={() => {
            keysRef.current.left = false;
          }}
          className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-sm font-black active:bg-white/20 cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
          {isVi ? 'Sang Trái' : 'Left'}
        </button>
        <button
          type="button"
          onPointerDown={() => {
            keysRef.current.right = true;
          }}
          onPointerUp={() => {
            keysRef.current.right = false;
          }}
          onPointerLeave={() => {
            keysRef.current.right = false;
          }}
          className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 text-sm font-black active:bg-white/20 cursor-pointer"
        >
          {isVi ? 'Sang Phải' : 'Right'}
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};

export default RoarBeanInvadersGame;
