import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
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

const W = 520;
const H = 340;
const PADDLE_H = 74;
const PADDLE_W = 12;
const WIN_POINTS = 5;

interface RivalSpec {
  nameVi: string;
  nameEn: string;
  aiSpeed: number;
  ballSpeed: number;
  noteVi: string;
  noteEn: string;
}

const RIVALS: RivalSpec[] = [
  { nameVi: 'Học Việc Barista', nameEn: 'Apprentice Barista', aiSpeed: 3.1, ballSpeed: 5.0, noteVi: 'Chạm 5 điểm trước để thắng set!', noteEn: 'First to 5 points wins the match!' },
  { nameVi: 'Cáo Đỏ Cầu Đất', nameEn: 'Cau Dat Red Fox', aiSpeed: 3.9, ballSpeed: 5.7, noteVi: 'Đánh rìa vợt tạo xoáy bóng đổi góc cực gắt', noteEn: 'Hit paddle edges for sharp spin bank shots' },
  { nameVi: 'Sói Bạc Tây Nguyên', nameEn: 'Highland Silver Wolf', aiSpeed: 4.7, ballSpeed: 6.4, noteVi: 'Rally dài 5+ nhịp kích hoạt Bóng Lửa +50đ', noteEn: '5+ rally streak ignites Fireball Smash (+50)' },
  { nameVi: 'Hổ Vàng Phố Núi', nameEn: 'Golden Mountain Tiger', aiSpeed: 5.4, ballSpeed: 7.1, noteVi: 'AI tốc độ cao · Canh góc chéo ghi điểm', noteEn: 'Fast AI rival · Aim tight diagonal winners' },
  { nameVi: 'Rồng Thăng Long VIP', nameEn: 'Imperial Dragon Master', aiSpeed: 6.2, ballSpeed: 7.8, noteVi: 'Chung kết bóng bàn ROAR · Vinh quang tối thượng!', noteEn: 'ROAR Ping-Pong Final · Championship velocity!' },
];

export const RoarCoffeePongGame: React.FC<GameProps> = ({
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
  const [playerPts, setPlayerPts] = useState(0);
  const [aiPts, setAiPts] = useState(0);
  const [rally, setRally] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const stateRef = useRef({
    py: H / 2,
    ay: H / 2,
    bx: W / 2,
    by: H / 2,
    vx: 5,
    vy: 2.2,
    pPts: 0,
    aPts: 0,
    rally: 0,
    score: 0,
    stage: 1,
    active: false,
    servePause: 0,
    juice: createJuiceState(W, H),
  });

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = RIVALS[Math.min(RIVALS.length - 1, Math.max(0, stage - 1))];

  const resetBall = (towardsPlayer: boolean, baseSpeed: number) => {
    const s = stateRef.current;
    s.bx = W / 2;
    s.by = H / 2;
    const angle = (Math.random() - 0.5) * 0.85;
    s.vx = (towardsPlayer ? -1 : 1) * baseSpeed * Math.cos(angle);
    s.vy = baseSpeed * Math.sin(angle);
    s.rally = 0;
    s.servePause = 28;
    setRally(0);
  };

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(RIVALS.length, targetStage));
    const st = RIVALS[clamped - 1];
    const s = stateRef.current;
    s.py = H / 2;
    s.ay = H / 2;
    s.pPts = 0;
    s.aPts = 0;
    s.stage = clamped;
    s.active = true;
    if (resetScore) {
      s.score = 0;
      setScore(0);
    }
    resetBall(false, st.ballSpeed);
    setStage(clamped);
    setPlayerPts(0);
    setAiPts(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stateRef.current.active) return;
      if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        stateRef.current.py = Math.max(PADDLE_H / 2 + 6, stateRef.current.py - 28);
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        stateRef.current.py = Math.min(H - PADDLE_H / 2 - 6, stateRef.current.py + 28);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
      const rival = RIVALS[s.stage - 1];

      // AI tracking
      const targetY = s.vx > 0 ? s.by : H / 2;
      const diff = targetY - s.ay;
      if (Math.abs(diff) > 6) {
        s.ay += Math.sign(diff) * Math.min(Math.abs(diff), rival.aiSpeed);
      }
      s.ay = Math.max(PADDLE_H / 2 + 6, Math.min(H - PADDLE_H / 2 - 6, s.ay));

      if (s.servePause > 0) {
        s.servePause -= 1;
      } else {
        s.bx += s.vx;
        s.by += s.vy;

        if (s.by < 10 || s.by > H - 10) {
          s.vy *= -1;
          s.by = Math.max(10, Math.min(H - 10, s.by));
          gameSound.tick();
        }

        // Player paddle (left)
        if (s.vx < 0 && s.bx - 9 <= 30 + PADDLE_W && s.bx >= 22 && Math.abs(s.by - s.py) <= PADDLE_H / 2 + 9) {
          const hitPos = (s.by - s.py) / (PADDLE_H / 2);
          const speed = Math.min(11.5, Math.hypot(s.vx, s.vy) * 1.05);
          const ang = hitPos * 0.95;
          s.vx = Math.abs(Math.cos(ang) * speed);
          s.vy = Math.sin(ang) * speed;
          s.rally += 1;
          setRally(s.rally);
          s.score += s.rally >= 5 ? 25 : 10;
          setScore(s.score);
          gameSound.catchGood();
          if (s.rally === 5) triggerPraise(s.juice, 'FIREBALL RALLY!', s.bx + 20, s.by - 12, 'fire');
        }

        // AI paddle (right)
        if (s.vx > 0 && s.bx + 9 >= W - 30 - PADDLE_W && s.bx <= W - 22 && Math.abs(s.by - s.ay) <= PADDLE_H / 2 + 9) {
          const hitPos = (s.by - s.ay) / (PADDLE_H / 2);
          const speed = Math.min(11.5, Math.hypot(s.vx, s.vy) * 1.04);
          const ang = hitPos * 0.92;
          s.vx = -Math.abs(Math.cos(ang) * speed);
          s.vy = Math.sin(ang) * speed;
          s.rally += 1;
          setRally(s.rally);
          gameSound.tick();
        }

        // Scoring
        if (s.bx > W + 12) {
          s.pPts += 1;
          s.score += 80 + s.rally * 10;
          setPlayerPts(s.pPts);
          setScore(s.score);
          gameSound.coin();
          triggerPraise(s.juice, 'ACE +80', W * 0.65, H / 2, 'gold');
          if (s.pPts >= WIN_POINTS) {
            s.active = false;
            const bonus = (WIN_POINTS - s.aPts) * 45 + s.stage * 80;
            s.score += bonus;
            setScore(s.score);
            const nextMax = Math.max(maxStage, Math.min(RIVALS.length, s.stage + 1));
            setMaxStage(nextMax);
            const newBest = Math.max(bestScore, s.score);
            setBestScore(newBest);
            onSaveProgress?.({
              currentLevel: Math.min(RIVALS.length, s.stage + 1),
              maxLevel: nextMax,
              bestScore: newBest,
              incrementPlay: true,
            });
            gameSound.stageClearFanfare(s.stage);
            setPhase(s.stage >= RIVALS.length ? 'ended' : 'stageClear');
            return;
          }
          resetBall(true, rival.ballSpeed);
        } else if (s.bx < -12) {
          s.aPts += 1;
          setAiPts(s.aPts);
          gameSound.catchBad();
          if (s.aPts >= WIN_POINTS) {
            s.active = false;
            const newBest = Math.max(bestScore, s.score);
            setBestScore(newBest);
            onSaveProgress?.({ currentLevel: s.stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
            setPhase('ended');
            return;
          }
          resetBall(false, rival.ballSpeed);
        }
      }

      stepJuice(s.juice, W, H);

      // Draw court
      ctx.save();
      applyJuiceShake(ctx, s.juice, W, H);
      drawChillAtmosphere(ctx, s.juice, W, H);

      ctx.fillStyle = '#064E3B';
      ctx.fillRect(14, 10, W - 28, H - 20);
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 3;
      ctx.strokeRect(14, 10, W - 28, H - 20);

      // Center net
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(W / 2, 10);
      ctx.lineTo(W / 2, H - 10);
      ctx.stroke();
      ctx.setLineDash([]);

      // Big subtle score
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.font = '900 52px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(s.pPts), W * 0.28, 76);
      ctx.fillText(String(s.aPts), W * 0.72, 76);

      // Player paddle
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.roundRect(30, s.py - PADDLE_H / 2, PADDLE_W, PADDLE_H, 6);
      ctx.fill();

      // AI paddle
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.roundRect(W - 30 - PADDLE_W, s.ay - PADDLE_H / 2, PADDLE_W, PADDLE_H, 6);
      ctx.fill();

      // Ball
      const isFire = s.rally >= 5;
      ctx.fillStyle = isFire ? '#F97316' : '#FFFBEB';
      ctx.shadowColor = isFire ? '#F97316' : '#FDE047';
      ctx.shadowBlur = isFire ? 18 : 10;
      ctx.beginPath();
      ctx.arc(s.bx, s.by, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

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
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1200) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#092017] to-[#05100b] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={playerPts}
        progressTarget={WIN_POINTS}
        unitLabel="pts"
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold text-amber-300">
            {isVi ? 'Tổng điểm:' : 'Score:'} {score.toLocaleString()}
          </span>
          <span className="font-bold text-emerald-300">
            {isVi ? 'Tỉ số:' : 'Set:'} {playerPts} – {aiPts}
          </span>
          {rally >= 3 && <span className="font-bold text-orange-300">Rally x{rally}</span>}
        </div>
        <span className="text-white/60">
          {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
        </span>
      </div>

      <div className="relative mx-auto max-w-[520px] overflow-hidden rounded-xl border border-white/10 bg-[#05120d]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          className="block w-full h-auto touch-none select-none cursor-ns-resize"
          onPointerMove={(e) => {
            if (phase !== 'playing') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relY = ((e.clientY - rect.top) / rect.height) * H;
            stateRef.current.py = Math.max(PADDLE_H / 2 + 6, Math.min(H - PADDLE_H / 2 - 6, relY));
          }}
        />

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-emerald-400 text-[#0c140e] shadow-lg text-2xl">
              🏓
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Bóng Bàn Cao Nguyên' : 'ROAR Highland Ping-Pong'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Di chuyển chuột hoặc vuốt dọc trên bàn để đánh xoáy, thắng 5 điểm trước 5 cao thủ ROAR!'
                : 'Slide vertically to curve spin shots and be the first to 5 points against 5 escalating ROAR Masters!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Thi Đấu Vòng ${stage}` : `Play Match ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={aiPts <= 1 ? 3 : aiPts <= 3 ? 2 : 1}
            bonusText={`+${(WIN_POINTS - aiPts) * 45 + stage * 80} pts`}
            nextPreview={isVi ? RIVALS[stage]?.nameVi : RIVALS[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/82 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {playerPts >= WIN_POINTS ? (isVi ? 'Vô Địch Bóng Bàn ROAR!' : 'ROAR Ping-Pong Champion!') : isVi ? 'Đối Thủ Ghi Điểm Quyết Định!' : 'Match Ended!'}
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
              {isVi ? 'Đấu lại Vòng 1' : 'Replay from Match 1'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoarCoffeePongGame;
