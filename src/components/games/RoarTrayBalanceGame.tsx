import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Gift, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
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
const H = 370;

interface FallingItem {
  x: number;
  y: number;
  vy: number;
  kind: 'espresso' | 'croissant' | 'matcha' | 'gold' | 'spill';
}

interface ShiftSpec {
  nameVi: string;
  nameEn: string;
  targetStack: number;
  speed: number;
  spawnEvery: number;
  noteVi: string;
  noteEn: string;
}

const SHIFTS: ShiftSpec[] = [
  { nameVi: 'Bàn Sáng Sân Vườn', nameEn: 'Garden Morning Tray', targetStack: 10, speed: 3.1, spawnEvery: 42, noteVi: 'Hứng 10 món bánh & cà phê lên khay, né vũng nước đá', noteEn: 'Catch 10 pastries & cups on your tray, dodge spills' },
  { nameVi: 'Quầy Bánh Pháp', nameEn: 'French Bakery Rush', targetStack: 12, speed: 3.7, spawnEvery: 36, noteVi: 'Tháp càng cao càng dễ nghiêng · Giữ nhịp di chuyển êm', noteEn: 'Higher stacks sway faster · Move smoothly to balance' },
  { nameVi: 'Tiệc Trà Chiều ROAR', nameEn: 'ROAR High Tea', targetStack: 14, speed: 4.3, spawnEvery: 31, noteVi: 'Hứng Ly Vàng nhận +80 điểm & giữ thăng bằng khay', noteEn: 'Catch Golden Cups for +80 pts & stability boost' },
  { nameVi: 'Giờ Vàng Cuối Tuần', nameEn: 'Weekend Peak Café', targetStack: 16, speed: 4.9, spawnEvery: 26, noteVi: 'Tốc độ rơi nhanh · Né bom đá đổ làm rơi tháp!', noteEn: 'Fast drops · Avoid ice splashes that shake your tray!' },
  { nameVi: 'Siêu Phục Vụ Hoàng Gia', nameEn: 'Royal Barista Finale', targetStack: 18, speed: 5.5, spawnEvery: 22, noteVi: '18 tầng bánh & Espresso — Chinh phục đỉnh cao!', noteEn: '18-tier ultimate stack — Master server challenge!' },
];

export const RoarTrayBalanceGame: React.FC<GameProps> = ({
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
  const keysRef = useRef({ left: false, right: false });

  const [phase, setPhase] = useState<'idle' | 'playing' | 'stageClear' | 'ended'>('idle');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [stackedCount, setStackedCount] = useState(0);
  const [hp, setHp] = useState(3);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const stateRef = useRef({
    trayX: W / 2,
    prevTrayX: W / 2,
    sway: 0,
    stack: [] as string[],
    items: [] as FallingItem[],
    score: 0,
    hp: 3,
    stage: 1,
    tick: 0,
    active: false,
    juice: createJuiceState(W, H),
  });

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = SHIFTS[Math.min(SHIFTS.length - 1, Math.max(0, stage - 1))];

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(SHIFTS.length, targetStage));
    const s = stateRef.current;
    s.trayX = W / 2;
    s.prevTrayX = W / 2;
    s.sway = 0;
    s.stack = [];
    s.items = [];
    s.hp = 3;
    s.stage = clamped;
    s.tick = 0;
    s.active = true;
    if (resetScore) {
      s.score = 0;
      setScore(0);
    }
    setStage(clamped);
    setStackedCount(0);
    setHp(3);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = true;
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keysRef.current.right = false;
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
      const st = SHIFTS[s.stage - 1];

      if (keysRef.current.left) s.trayX = Math.max(58, s.trayX - 6);
      if (keysRef.current.right) s.trayX = Math.min(W - 58, s.trayX + 6);

      const vx = s.trayX - s.prevTrayX;
      s.prevTrayX = s.trayX;
      s.sway = s.sway * 0.88 - vx * 0.45;

      if (s.tick % st.spawnEvery === 0) {
        const r = Math.random();
        const kind: FallingItem['kind'] =
          r < 0.27 ? 'espresso' : r < 0.52 ? 'croissant' : r < 0.72 ? 'matcha' : r < 0.82 ? 'gold' : 'spill';
        s.items.push({
          x: 48 + Math.random() * (W - 96),
          y: -24,
          vy: st.speed + Math.random() * 1.1,
          kind,
        });
      }

      const catchY = H - 48 - Math.min(s.stack.length, 8) * 16;
      const catchX = s.trayX + s.sway * Math.min(s.stack.length, 8) * 0.35;

      for (let i = s.items.length - 1; i >= 0; i--) {
        const it = s.items[i];
        it.y += it.vy;

        if (Math.abs(it.y - catchY) < 22 && Math.abs(it.x - catchX) < 52) {
          if (it.kind === 'spill') {
            s.hp -= 1;
            setHp(s.hp);
            if (s.stack.length > 0) {
              s.stack.pop();
              setStackedCount(s.stack.length);
            }
            triggerBombExplosion(s.juice, it.x, it.y, 'medium', '#EF4444');
            triggerPraise(s.juice, 'SPILL!', it.x, it.y - 14, 'fire');
            gameSound.catchBad();
            if (s.hp <= 0) {
              s.active = false;
              const newBest = Math.max(bestScore, s.score);
              setBestScore(newBest);
              onSaveProgress?.({ currentLevel: s.stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
              setPhase('ended');
              return;
            }
          } else {
            const emoji = it.kind === 'gold' ? '🏆' : it.kind === 'croissant' ? '🥐' : it.kind === 'matcha' ? '🍵' : '☕';
            s.stack.push(emoji);
            const pts = it.kind === 'gold' ? 80 : 35 + s.stack.length * 4;
            s.score += pts;
            setStackedCount(s.stack.length);
            setScore(s.score);
            gameSound.coin();
            triggerPraise(s.juice, `+${pts}`, it.x, it.y - 16, it.kind === 'gold' ? 'gold' : 'emerald');
            if (s.stack.length >= st.targetStack) {
              s.active = false;
              const bonus = s.hp * 65 + s.stage * 85;
              s.score += bonus;
              setScore(s.score);
              const nextMax = Math.max(maxStage, Math.min(SHIFTS.length, s.stage + 1));
              setMaxStage(nextMax);
              const newBest = Math.max(bestScore, s.score);
              setBestScore(newBest);
              onSaveProgress?.({
                currentLevel: Math.min(SHIFTS.length, s.stage + 1),
                maxLevel: nextMax,
                bestScore: newBest,
                incrementPlay: true,
              });
              gameSound.stageClearFanfare(s.stage);
              setPhase(s.stage >= SHIFTS.length ? 'ended' : 'stageClear');
              return;
            }
          }
          s.items.splice(i, 1);
          continue;
        }
        if (it.y > H + 30) s.items.splice(i, 1);
      }

      stepJuice(s.juice, W, H);

      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);
      drawChillAtmosphere(ctx, s.juice, W, H);

      // Falling items
      for (const it of s.items) {
        ctx.fillStyle =
          it.kind === 'spill'
            ? '#EF4444'
            : it.kind === 'gold'
              ? '#FACC15'
              : it.kind === 'matcha'
                ? '#34D399'
                : '#D97706';
        ctx.beginPath();
        ctx.arc(it.x, it.y, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '17px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const icon = it.kind === 'spill' ? '💣' : it.kind === 'gold' ? '🏆' : it.kind === 'croissant' ? '🥐' : it.kind === 'matcha' ? '🍵' : '☕';
        ctx.fillText(icon, it.x, it.y + 1);
      }

      // Tray base
      ctx.fillStyle = '#C6A667';
      ctx.beginPath();
      ctx.roundRect(s.trayX - 52, H - 36, 104, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.fillRect(s.trayX - 10, H - 22, 20, 14);

      // Stacked items swaying smoothly
      const visibleStack = s.stack.slice(-8);
      visibleStack.forEach((em, idx) => {
        const sx = s.trayX + s.sway * (idx + 1) * 0.35;
        const sy = H - 48 - idx * 16;
        ctx.font = '20px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(em, sx, sy);
      });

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

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#17120c] to-[#0a0805] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={stackedCount}
        progressTarget={spec.targetStack}
        unitLabel={isVi ? 'tầng' : 'tiers'}
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <span className="font-mono font-bold text-amber-300">
          {isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}
        </span>
        <div className="flex items-center gap-3">
          <span className="text-rose-300">{'❤'.repeat(Math.max(0, hp))}</span>
          <span className="text-white/60">
            {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      <div className="relative mx-auto max-w-[500px] overflow-hidden rounded-xl border border-white/10 bg-[#0d0a07]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="block w-full h-auto touch-none select-none cursor-ew-resize"
          onPointerMove={(e) => {
            if (phase !== 'playing') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * W;
            stateRef.current.trayX = Math.max(58, Math.min(W - 58, relX));
          }}
        />

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#1a1004] shadow-lg text-2xl">
              🥐
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Xếp Tầng Bánh & Trà' : 'ROAR Café Tray Catcher'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Di chuyển khay Barista hứng Espresso, Croissant, Matcha & Cúp Vàng xếp thành tháp cao qua 5 ca phục vụ!'
                : 'Steer your Barista tray to catch Espresso, Croissants, Matcha & Golden Cups into a tall stack across 5 shifts!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Mở Khay Ca ${stage}` : `Start Shift ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={hp >= 3 ? 3 : hp === 2 ? 2 : 1}
            bonusText={`+${hp * 65 + stage * 85} pts`}
            nextPreview={isVi ? SHIFTS[stage]?.nameVi : SHIFTS[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/82 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {hp > 0 ? (isVi ? 'Siêu Phục Vụ ROAR!' : 'Master Tray Server!') : isVi ? 'Đổ Khay Mất Rồi!' : 'Tray Spilled!'}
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
              {isVi ? 'Chơi lại Ca 1' : 'Replay Shift 1'}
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
          {isVi ? 'Trái (A)' : 'Left (A)'}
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
          {isVi ? 'Phải (D)' : 'Right (D)'}
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};

export default RoarTrayBalanceGame;
