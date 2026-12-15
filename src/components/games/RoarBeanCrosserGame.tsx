import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gift, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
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

const COLS = 11;
const ROWS = 10;
const CELL = 44;
const W = COLS * CELL; // 484
const H = ROWS * CELL; // 440

interface LaneEntity {
  x: number;
  w: number;
  color: string;
  label: string;
}

interface LaneDef {
  row: number;
  type: 'goal' | 'river' | 'safe' | 'road' | 'start';
  speed: number;
  entities: LaneEntity[];
}

interface StageSpec {
  nameVi: string;
  nameEn: string;
  speedMul: number;
  deliveriesNeeded: number;
  noteVi: string;
  noteEn: string;
}

const STAGES: StageSpec[] = [
  { nameVi: 'Phố Núi Buôn Ma Thuột', nameEn: 'Buon Ma Thuot Morning', speedMul: 1.0, deliveriesNeeded: 3, noteVi: 'Đưa 3 ly cà phê qua đường & sông tới quán ROAR', noteEn: 'Deliver 3 cups across road & river to ROAR cafes' },
  { nameVi: 'Ngã Tư Chợ Đà Lạt', nameEn: 'Da Lat Market Crossing', speedMul: 1.22, deliveriesNeeded: 3, noteVi: 'Xe đông hơn · Nhảy lên khúc gỗ trôi qua suối', noteEn: 'Busier streets · Ride floating logs over the stream' },
  { nameVi: 'Cao Tốc Bảo Lộc', nameEn: 'Bao Loc Highway', speedMul: 1.44, deliveriesNeeded: 3, noteVi: 'Gom Hạt Vàng trên đường nhận +50 điểm thưởng', noteEn: 'Grab Golden Beans mid-crossing for +50 bonus' },
  { nameVi: 'Đêm Hội Sài Gòn', nameEn: 'Saigon Rush Hour', speedMul: 1.65, deliveriesNeeded: 4, noteVi: '4 đơn hỏa tốc · Nhịp giao thông siêu nhanh', noteEn: '4 express deliveries · High-speed traffic flow' },
  { nameVi: 'Đại Lộ Hoàng Kim ROAR', nameEn: 'ROAR Grand Boulevard', speedMul: 1.88, deliveriesNeeded: 4, noteVi: 'Chặng cuối · Tốc độ tối đa chinh phục kỷ lục!', noteEn: 'Final crossing · Peak traffic & river rapids!' },
];

function buildLanes(speedMul: number): LaneDef[] {
  const lanes: LaneDef[] = [];
  lanes.push({ row: 0, type: 'goal', speed: 0, entities: [] });
  lanes.push({
    row: 1,
    type: 'river',
    speed: 1.45 * speedMul,
    entities: [
      { x: 20, w: 120, color: '#92400E', label: '🪵' },
      { x: 220, w: 110, color: '#92400E', label: '🪵' },
      { x: 390, w: 110, color: '#92400E', label: '🪵' },
    ],
  });
  lanes.push({
    row: 2,
    type: 'river',
    speed: -1.75 * speedMul,
    entities: [
      { x: 40, w: 105, color: '#78350F', label: '🪵' },
      { x: 240, w: 120, color: '#78350F', label: '🪵' },
    ],
  });
  lanes.push({
    row: 3,
    type: 'river',
    speed: 1.3 * speedMul,
    entities: [
      { x: 0, w: 115, color: '#B45309', label: '🪵' },
      { x: 185, w: 105, color: '#B45309', label: '🪵' },
      { x: 360, w: 115, color: '#B45309', label: '🪵' },
    ],
  });
  lanes.push({ row: 4, type: 'safe', speed: 0, entities: [] });
  lanes.push({
    row: 5,
    type: 'road',
    speed: -2.1 * speedMul,
    entities: [
      { x: 40, w: 72, color: '#EF4444', label: '🚚' },
      { x: 255, w: 72, color: '#F97316', label: '🚚' },
    ],
  });
  lanes.push({
    row: 6,
    type: 'road',
    speed: 1.75 * speedMul,
    entities: [
      { x: 10, w: 54, color: '#38BDF8', label: '🛵' },
      { x: 185, w: 54, color: '#34D399', label: '🛵' },
      { x: 360, w: 54, color: '#FBBF24', label: '🛵' },
    ],
  });
  lanes.push({
    row: 7,
    type: 'road',
    speed: -1.55 * speedMul,
    entities: [
      { x: 60, w: 66, color: '#A855F7', label: '🚐' },
      { x: 280, w: 66, color: '#EC4899', label: '🚐' },
    ],
  });
  lanes.push({
    row: 8,
    type: 'road',
    speed: 1.35 * speedMul,
    entities: [
      { x: 20, w: 52, color: '#F59E0B', label: '🚕' },
      { x: 230, w: 52, color: '#22C55E', label: '🚕' },
    ],
  });
  lanes.push({ row: 9, type: 'start', speed: 0, entities: [] });
  return lanes;
}

const GOAL_COLS = [1, 4, 7, 9];

export const RoarBeanCrosserGame: React.FC<GameProps> = ({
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
  const [delivered, setDelivered] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const stateRef = useRef({
    px: 5 * CELL + CELL / 2,
    row: 9,
    minRowReached: 9,
    lanes: buildLanes(1),
    filledGoals: [] as number[],
    bonusBeans: [] as Array<{ col: number; row: number; taken: boolean }>,
    score: 0,
    hp: 3,
    stage: 1,
    active: false,
    invuln: 0,
    juice: createJuiceState(W, H),
  });

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = STAGES[Math.min(STAGES.length - 1, Math.max(0, stage - 1))];

  const spawnBonusBeans = () => [
    { col: Math.floor(Math.random() * 9) + 1, row: 4, taken: false },
    { col: Math.floor(Math.random() * 9) + 1, row: 6, taken: false },
    { col: Math.floor(Math.random() * 9) + 1, row: 2, taken: false },
  ];

  const resetPlayerPos = () => {
    const s = stateRef.current;
    s.px = 5 * CELL + CELL / 2;
    s.row = 9;
    s.minRowReached = 9;
  };

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(STAGES.length, targetStage));
    const st = STAGES[clamped - 1];
    const s = stateRef.current;
    s.stage = clamped;
    s.lanes = buildLanes(st.speedMul);
    s.filledGoals = [];
    s.bonusBeans = spawnBonusBeans();
    s.hp = 3;
    s.invuln = 0;
    s.active = true;
    resetPlayerPos();
    if (resetScore) {
      s.score = 0;
      setScore(0);
    }
    setStage(clamped);
    setHp(3);
    setDelivered(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  const movePlayer = useCallback((dx: number, dy: number) => {
    const s = stateRef.current;
    if (!s.active) return;
    const nextRow = Math.max(0, Math.min(ROWS - 1, s.row + dy));
    const nextX = Math.max(CELL / 2, Math.min(W - CELL / 2, s.px + dx * CELL));
    if (nextRow === s.row && nextX === s.px) return;
    s.row = nextRow;
    s.px = nextX;
    gameSound.tick();
    if (dy < 0 && s.row < s.minRowReached) {
      s.minRowReached = s.row;
      s.score += 15;
      setScore(s.score);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current.active) return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        movePlayer(0, -1);
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        movePlayer(0, 1);
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        movePlayer(-1, 0);
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        movePlayer(1, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [movePlayer]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const triggerHit = (reason: string) => {
      const s = stateRef.current;
      if (s.invuln > 0) return;
      s.hp -= 1;
      s.invuln = 45;
      setHp(s.hp);
      triggerBombExplosion(s.juice, s.px, s.row * CELL + CELL / 2, 'medium', '#EF4444');
      triggerPraise(s.juice, reason, s.px, s.row * CELL, 'fire');
      gameSound.catchBad();
      if (s.hp <= 0) {
        s.active = false;
        const newBest = Math.max(bestScore, s.score);
        setBestScore(newBest);
        onSaveProgress?.({ currentLevel: s.stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
        setPhase('ended');
      } else {
        resetPlayerPos();
      }
    };

    const loop = () => {
      const s = stateRef.current;
      if (!s.active) return;
      if (s.invuln > 0) s.invuln -= 1;

      const curSpec = STAGES[s.stage - 1];
      const activeGoals = GOAL_COLS.slice(0, curSpec.deliveriesNeeded);

      // Update lanes
      for (const lane of s.lanes) {
        if (lane.speed === 0) continue;
        for (const ent of lane.entities) {
          ent.x += lane.speed;
          if (lane.speed > 0 && ent.x > W + 30) ent.x = -ent.w - 20;
          if (lane.speed < 0 && ent.x + ent.w < -30) ent.x = W + 20;
        }
      }

      // Bonus bean pickup
      for (const b of s.bonusBeans) {
        if (!b.taken && b.row === s.row && Math.abs(b.col * CELL + CELL / 2 - s.px) < 26) {
          b.taken = true;
          s.score += 50;
          setScore(s.score);
          gameSound.coin();
          triggerPraise(s.juice, 'GOLD +50', s.px, s.row * CELL + 10, 'gold');
        }
      }

      const currentLane = s.lanes[s.row];
      if (currentLane.type === 'road') {
        for (const car of currentLane.entities) {
          if (s.px + 13 > car.x && s.px - 13 < car.x + car.w) {
            triggerHit('CRASH!');
            if (!s.active) return;
            break;
          }
        }
      } else if (currentLane.type === 'river') {
        let onLog = false;
        for (const log of currentLane.entities) {
          if (s.px >= log.x - 6 && s.px <= log.x + log.w + 6) {
            onLog = true;
            s.px += currentLane.speed;
            break;
          }
        }
        if (!onLog || s.px < 8 || s.px > W - 8) {
          triggerHit('SPLASH!');
          if (!s.active) return;
        }
      } else if (currentLane.type === 'goal') {
        const matchedGoal = activeGoals.find(
          (gCol) => !s.filledGoals.includes(gCol) && Math.abs(gCol * CELL + CELL / 2 - s.px) < 30
        );
        if (matchedGoal !== undefined) {
          s.filledGoals.push(matchedGoal);
          s.score += 120 + s.stage * 25;
          setScore(s.score);
          setDelivered(s.filledGoals.length);
          gameSound.match();
          triggerPraise(s.juice, 'DELIVERED!', matchedGoal * CELL + CELL / 2, 24, 'emerald');
          if (s.filledGoals.length >= activeGoals.length) {
            s.active = false;
            const bonus = s.hp * 60 + s.stage * 80;
            s.score += bonus;
            setScore(s.score);
            const nextMax = Math.max(maxStage, Math.min(STAGES.length, s.stage + 1));
            setMaxStage(nextMax);
            const newBest = Math.max(bestScore, s.score);
            setBestScore(newBest);
            onSaveProgress?.({
              currentLevel: Math.min(STAGES.length, s.stage + 1),
              maxLevel: nextMax,
              bestScore: newBest,
              incrementPlay: true,
            });
            gameSound.stageClearFanfare(s.stage);
            setPhase(s.stage >= STAGES.length ? 'ended' : 'stageClear');
            return;
          }
          resetPlayerPos();
        } else {
          triggerHit('BLOCKED!');
          if (!s.active) return;
        }
      }

      stepJuice(s.juice, W, H);

      // Render
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);
      drawChillAtmosphere(ctx, s.juice, W, H);

      for (const lane of s.lanes) {
        const y = lane.row * CELL;
        if (lane.type === 'goal') {
          ctx.fillStyle = '#064E3B';
          ctx.fillRect(0, y, W, CELL);
          for (const gCol of activeGoals) {
            const gx = gCol * CELL + 3;
            const filled = s.filledGoals.includes(gCol);
            ctx.fillStyle = filled ? '#C6A667' : '#022C22';
            ctx.strokeStyle = filled ? '#FEF08A' : '#34D399';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(gx, y + 4, CELL - 6, CELL - 8, 8);
            ctx.fill();
            ctx.stroke();
            ctx.font = '18px system-ui';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(filled ? '☕' : '🏠', gCol * CELL + CELL / 2, y + CELL / 2 + 1);
          }
        } else if (lane.type === 'river') {
          ctx.fillStyle = lane.row % 2 === 0 ? '#0C4A6E' : '#075985';
          ctx.fillRect(0, y, W, CELL);
          ctx.strokeStyle = 'rgba(125,211,252,0.18)';
          ctx.beginPath();
          ctx.moveTo(0, y + CELL / 2);
          ctx.lineTo(W, y + CELL / 2);
          ctx.stroke();
        } else if (lane.type === 'safe' || lane.type === 'start') {
          ctx.fillStyle = lane.type === 'safe' ? '#14532D' : '#1E3A2A';
          ctx.fillRect(0, y, W, CELL);
        } else {
          ctx.fillStyle = '#18181B';
          ctx.fillRect(0, y, W, CELL);
          ctx.strokeStyle = 'rgba(255,255,255,0.14)';
          ctx.setLineDash([14, 14]);
          ctx.beginPath();
          ctx.moveTo(0, y + CELL);
          ctx.lineTo(W, y + CELL);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        for (const ent of lane.entities) {
          ctx.fillStyle = ent.color;
          ctx.beginPath();
          ctx.roundRect(ent.x, y + 6, ent.w, CELL - 12, 8);
          ctx.fill();
          ctx.font = '18px system-ui';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ent.label, ent.x + ent.w / 2, y + CELL / 2 + 1);
        }
      }

      // Bonus beans
      for (const b of s.bonusBeans) {
        if (b.taken) continue;
        const bx = b.col * CELL + CELL / 2;
        const by = b.row * CELL + CELL / 2;
        ctx.fillStyle = '#FACC15';
        ctx.shadowColor = '#FACC15';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(bx, by, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#1c1104';
        ctx.font = 'bold 11px system-ui';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', bx, by + 1);
      }

      // Player bean courier
      const py = s.row * CELL + CELL / 2;
      ctx.save();
      ctx.translate(s.px, py);
      ctx.fillStyle = '#C6A667';
      ctx.shadowColor = '#FDE047';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.font = '17px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☕', 0, 1);
      ctx.restore();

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
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1100) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0b1f16] to-[#06110c] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={delivered}
        progressTarget={spec.deliveriesNeeded}
        unitLabel={isVi ? 'đơn' : 'cups'}
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3 tabular-nums">
          <span className="font-mono font-bold text-amber-300">
            {isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}
          </span>
          <span className="text-emerald-300 font-semibold">
            {isVi ? 'Đã giao:' : 'Delivered:'} {delivered}/{spec.deliveriesNeeded}
          </span>
        </div>
        <div className="flex items-center gap-3 tabular-nums">
          <span className="text-rose-300">{'❤'.repeat(Math.max(0, hp))}</span>
          <span className="text-white/60">
            {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
          </span>
        </div>
      </div>

      <div className="relative mx-auto max-w-[484px] overflow-hidden rounded-xl border border-white/10 bg-[#050d0a]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="block w-full h-auto touch-none select-none"
          onClick={() => phase === 'playing' && movePlayer(0, -1)}
        />

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-emerald-400 text-[#0c140e] shadow-lg text-2xl">
              ☕
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Hạt Qua Phố' : 'ROAR Highland Crossing'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Nhảy vượt phố xe cộ & nhảy lên khúc gỗ qua sông để giao cà phê nóng vào các ô quán ROAR phía trên!'
                : 'Hop past highland traffic and ride wooden logs across the river to deliver hot coffee to each ROAR bay!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Bắt Đầu Màn ${stage}` : `Start Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={hp >= 3 ? 3 : hp === 2 ? 2 : 1}
            bonusText={`+${hp * 60 + stage * 80} pts`}
            nextPreview={isVi ? STAGES[stage]?.nameVi : STAGES[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/82 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {hp > 0 ? (isVi ? 'Vua Giao Hàng Cao Nguyên!' : 'Master Highland Crosser!') : isVi ? 'Hết Lượt An Toàn!' : 'Out of Lives!'}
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
              {isVi ? 'Chơi lại Màn 1' : 'Replay from Stage 1'}
            </button>
          </div>
        )}
      </div>

      {/* Responsive Touch D-Pad */}
      <div className="mt-3 mx-auto max-w-[260px] grid grid-cols-3 gap-2">
        <div />
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            movePlayer(0, -1);
          }}
          aria-label="Up"
          className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 active:scale-95 active:bg-amber-400/30 cursor-pointer"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            movePlayer(-1, 0);
          }}
          aria-label="Left"
          className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 active:scale-95 active:bg-amber-400/30 cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            movePlayer(0, 1);
          }}
          aria-label="Down"
          className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 active:scale-95 active:bg-amber-400/30 cursor-pointer"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            movePlayer(1, 0);
          }}
          aria-label="Right"
          className="flex h-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 active:scale-95 active:bg-amber-400/30 cursor-pointer"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};

export default RoarBeanCrosserGame;
