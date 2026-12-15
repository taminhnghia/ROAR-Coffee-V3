import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, Flame, Gift, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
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

interface TargetCup {
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  vx: number;
  golden: boolean;
}

interface ShotBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounces: number;
  active: boolean;
}

const W = 520;
const H = 380;
const CANNON_X = W / 2;
const CANNON_Y = H - 26;
const MAX_STAGES = 5;

export const RoarEspressoRicochetGame: React.FC<GameProps> = ({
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
  const [shotsLeft, setShotsLeft] = useState(8);
  const [clearedTargets, setClearedTargets] = useState(0);
  const [totalTargets, setTotalTargets] = useState(6);
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const stateRef = useRef({
    stage: 1,
    score: 0,
    shotsLeft: 8,
    aimAngle: -Math.PI / 2,
    ball: null as ShotBall | null,
    targets: [] as TargetCup[],
    bumpers: [] as Array<{ x: number; y: number; r: number }>,
    initialTargets: 6,
    shotHits: 0,
    juice: createJuiceState(W, H, 18),
  });

  const buildStageTargets = (st: number): { targets: TargetCup[]; bumpers: Array<{ x: number; y: number; r: number }> } => {
    const targets: TargetCup[] = [];
    const count = 5 + st * 2;
    for (let i = 0; i < count; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const golden = i === count - 1 || (st >= 3 && i === 1);
      targets.push({
        x: 95 + col * 108 + (row % 2 === 1 ? 30 : 0),
        y: 66 + row * 62,
        r: golden ? 20 : 17,
        hp: golden ? 2 : st >= 4 && i % 3 === 0 ? 2 : 1,
        maxHp: golden ? 2 : st >= 4 && i % 3 === 0 ? 2 : 1,
        vx: st >= 2 && row === 0 ? (i % 2 === 0 ? 1 : -1) * (0.9 + st * 0.25) : 0,
        golden,
      });
    }
    const bumpers =
      st >= 2
        ? [
            { x: 145, y: 235, r: 18 },
            { x: 375, y: 235, r: 18 },
            ...(st >= 4 ? [{ x: 260, y: 190, r: 16 }] : []),
          ]
        : [{ x: 260, y: 228, r: 18 }];
    return { targets, bumpers };
  };

  const startStage = (st: number, resetScore: boolean) => {
    const s = stateRef.current;
    const built = buildStageTargets(st);
    s.stage = st;
    s.targets = built.targets;
    s.bumpers = built.bumpers;
    s.initialTargets = built.targets.length;
    s.shotsLeft = 7 + st;
    s.ball = null;
    s.shotHits = 0;
    if (resetScore) {
      s.score = 0;
      s.juice = createJuiceState(W, H, 18);
      setScore(0);
      setShowFireworks(false);
    }
    setStage(st);
    setShotsLeft(s.shotsLeft);
    setClearedTargets(0);
    setTotalTargets(built.targets.length);
    setPhase('PLAYING');
    gameSound.playClick();
  };

  const updateAim = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    let ang = Math.atan2(y - CANNON_Y, x - CANNON_X);
    if (ang > -0.18) ang = -0.18;
    if (ang < -Math.PI + 0.18) ang = -Math.PI + 0.18;
    stateRef.current.aimAngle = ang;
  };

  const fireShot = () => {
    const s = stateRef.current;
    if (phase !== 'PLAYING' || s.ball || s.shotsLeft <= 0) return;
    s.shotsLeft -= 1;
    s.shotHits = 0;
    setShotsLeft(s.shotsLeft);
    const spd = 9.8;
    s.ball = {
      x: CANNON_X,
      y: CANNON_Y - 12,
      vx: Math.cos(s.aimAngle) * spd,
      vy: Math.sin(s.aimAngle) * spd,
      bounces: 0,
      active: true,
    };
    gameSound.pinballLaunch();
  };

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let raf = 0;

    const tick = () => {
      const s = stateRef.current;

      // Move moving targets
      for (const tg of s.targets) {
        if (tg.vx !== 0) {
          tg.x += tg.vx;
          if (tg.x < 45 || tg.x > W - 45) tg.vx *= -1;
        }
      }

      // Move active espresso ball
      if (s.ball) {
        const b = s.ball;
        b.x += b.vx;
        b.y += b.vy;

        // Wall ricochet
        if (b.x < 10) {
          b.x = 10;
          b.vx = Math.abs(b.vx);
          b.bounces += 1;
          gameSound.pinballBumper(b.bounces);
        } else if (b.x > W - 10) {
          b.x = W - 10;
          b.vx = -Math.abs(b.vx);
          b.bounces += 1;
          gameSound.pinballBumper(b.bounces);
        }
        if (b.y < 10) {
          b.y = 10;
          b.vy = Math.abs(b.vy);
          b.bounces += 1;
          gameSound.pinballBumper(b.bounces);
        }

        // Copper bumpers
        for (const bmp of s.bumpers) {
          const dx = b.x - bmp.x;
          const dy = b.y - bmp.y;
          const d = Math.hypot(dx, dy);
          if (d < bmp.r + 9) {
            const nx = dx / (d || 1);
            const ny = dy / (d || 1);
            const dot = b.vx * nx + b.vy * ny;
            b.vx = (b.vx - 2 * dot * nx) * 1.03;
            b.vy = (b.vy - 2 * dot * ny) * 1.03;
            b.x = bmp.x + nx * (bmp.r + 10);
            b.y = bmp.y + ny * (bmp.r + 10);
            b.bounces += 1;
            gameSound.pinballBumper(b.bounces + 2);
            triggerBombExplosion(s.juice, bmp.x, bmp.y, 'medium', '#C6A667');
          }
        }

        // Hit targets
        for (let i = s.targets.length - 1; i >= 0; i--) {
          const tg = s.targets[i];
          const dx = b.x - tg.x;
          const dy = b.y - tg.y;
          const d = Math.hypot(dx, dy);
          if (d < tg.r + 9) {
            const nx = dx / (d || 1);
            const ny = dy / (d || 1);
            const dot = b.vx * nx + b.vy * ny;
            b.vx -= 2 * dot * nx;
            b.vy -= 2 * dot * ny;
            tg.hp -= 1;
            s.shotHits += 1;
            const bonus = (tg.golden ? 160 : 85) * Math.max(1, b.bounces + s.shotHits);
            s.score += bonus;
            setScore(s.score);
            if (tg.hp <= 0) {
              triggerBombExplosion(s.juice, tg.x, tg.y, tg.golden ? 'mega' : 'medium', tg.golden ? '#FDE047' : '#34D399');
              if (b.bounces >= 2 || s.shotHits >= 2) {
                triggerLightning(s.juice, CANNON_X, CANNON_Y, tg.x, tg.y, '#38BDF8', false);
                triggerPraise(s.juice, `BANK ×${b.bounces + s.shotHits} +${bonus}!`, tg.x, tg.y - 16, 'lightning');
                gameSound.perfectTimingHit(b.bounces + s.shotHits);
              } else {
                triggerPraise(s.juice, `+${bonus}`, tg.x, tg.y - 14, 'gold');
                gameSound.catchGolden();
              }
              s.targets.splice(i, 1);
              setClearedTargets(s.initialTargets - s.targets.length);
            } else {
              gameSound.shieldDeflect();
            }
          }
        }

        // Ball finished
        if (b.y > H + 12 || b.bounces > 11) {
          s.ball = null;
          if (s.targets.length === 0) {
            s.score += s.shotsLeft * 120 + s.stage * 200;
            setScore(s.score);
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
          } else if (s.shotsLeft <= 0) {
            gameSound.gameOver();
            setPhase('GAME_OVER');
            onSaveProgress?.({
              currentLevel: s.stage,
              maxLevel: Math.max(savedProgress?.max_level || 1, s.stage),
              bestScore: Math.max(savedProgress?.best_score || 0, s.score),
              incrementPlay: true,
            });
            return;
          }
        }
      }

      // Draw
      stepJuice(s.juice, W, H);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.fillStyle = '#071B14';
        ctx.fillRect(0, 0, W, H);
        drawChillAtmosphere(ctx, s.juice, W, H);
        applyJuiceShake(ctx, s.juice, W, H);

        // Dotted aim guide
        if (!s.ball) {
          ctx.save();
          ctx.strokeStyle = 'rgba(253,224,71,0.55)';
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(CANNON_X, CANNON_Y - 10);
          ctx.lineTo(CANNON_X + Math.cos(s.aimAngle) * 185, CANNON_Y - 10 + Math.sin(s.aimAngle) * 185);
          ctx.stroke();
          ctx.restore();
        }

        // Bumpers
        for (const bmp of s.bumpers) {
          ctx.save();
          ctx.fillStyle = '#C6A667';
          ctx.shadowColor = '#C6A667';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(bmp.x, bmp.y, bmp.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFF';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }

        // Target Cups
        for (const tg of s.targets) {
          ctx.save();
          ctx.fillStyle = tg.golden ? '#FDE047' : tg.hp > 1 ? '#F472B6' : '#34D399';
          ctx.shadowColor = ctx.fillStyle;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#081A12';
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tg.golden ? '★' : `${tg.hp}`, tg.x, tg.y);
          ctx.restore();
        }

        // Cannon
        ctx.save();
        ctx.translate(CANNON_X, CANNON_Y);
        ctx.rotate(s.aimAngle + Math.PI / 2);
        ctx.fillStyle = '#C6A667';
        ctx.fillRect(-8, -24, 16, 26);
        ctx.restore();
        ctx.fillStyle = '#00552B';
        ctx.beginPath();
        ctx.arc(CANNON_X, CANNON_Y, 16, 0, Math.PI * 2);
        ctx.fill();

        // Active Ball
        if (s.ball) {
          ctx.save();
          ctx.fillStyle = '#FEF08A';
          ctx.shadowColor = '#F59E0B';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.arc(s.ball.x, s.ball.y, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        drawJuiceOverlay(ctx, s.juice, W, H);
        ctx.restore();
      }

      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [phase, onSaveProgress, savedProgress?.best_score, savedProgress?.max_level]);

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
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-[#081A12] p-4 sm:p-5 text-white space-y-3 overflow-hidden">
      <FireworksOverlay active={showFireworks} />

      <StageProgressBar
        stage={stage}
        maxStage={MAX_STAGES}
        progressCurrent={clearedTargets}
        progressTarget={totalTargets}
        unitLabel={isVi ? 'mục tiêu' : 'targets'}
        challengeNote={isVi ? 'Bắn dội tường để nhân điểm Bank Shot' : 'Ricochet off walls for Bank Shot multipliers'}
        isVi={isVi}
      />

      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-black/30 rounded-xl px-3.5 py-2 border border-white/10">
        <span className="text-amber-300 font-bold">{isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}</span>
        <span className="text-sky-300 font-bold">{isVi ? 'Lượt bắn:' : 'Shots:'} {shotsLeft}</span>
        <span className="text-emerald-300 font-bold">{clearedTargets}/{totalTargets}</span>
      </div>

      <div className="relative rounded-xl overflow-hidden border border-[#C6A667]/25 bg-[#05120C]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerMove={(e) => updateAim(e.clientX, e.clientY)}
          onPointerDown={(e) => {
            updateAim(e.clientX, e.clientY);
            fireShot();
          }}
          className="w-full h-auto block cursor-crosshair touch-none"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center space-y-3">
            <Crosshair className="w-10 h-10 text-amber-300" />
            <h3 className="text-xl font-serif font-bold">
              {isVi ? 'ROAR Xạ Thủ Bọt Sữa Ricochet' : 'ROAR Espresso Ricochet Cannon'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md">
              {isVi
                ? 'Ngắm góc bắn bi Espresso bật qua trụ đồng & thành bàn để hạ hết tách mục tiêu qua 5 màn đấu. Dội càng nhiều nhân điểm càng lớn!'
                : 'Aim and bank espresso shots off copper bumpers to clear all target cups across 5 arenas!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d7b97c] text-[#0D1A13] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{isVi ? 'Bắt đầu Màn 1' : 'Start Stage 1'}</span>
            </button>
          </div>
        )}

        {phase === 'STAGE_CLEAR' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={shotsLeft >= 3 ? 3 : shotsLeft >= 1 ? 2 : 1}
            bonusText={`+${shotsLeft * 120 + stage * 200} pts`}
            nextPreview={isVi ? 'Mục tiêu di chuyển & thêm trụ đồng' : 'Moving targets & extra bumpers'}
            isVi={isVi}
            onReplayStage={() => startStage(stage, false)}
            onNextStage={() => startStage(stage + 1, false)}
          />
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center space-y-3">
            <Trophy className="w-10 h-10 text-amber-300" />
            <h3 className="text-lg font-bold">
              {clearedTargets >= totalTargets
                ? isVi ? 'XẠ THỦ ESPRESSO HUYỀN THOẠI!' : 'MASTER RICOCHET CHAMPION!'
                : isVi ? 'HẾT ĐẠN ESPRESSO!' : 'OUT OF SHOTS!'}
            </h3>
            <p className="text-sm font-mono text-amber-200 tabular-nums">
              {isVi ? `Điểm tổng: ${score.toLocaleString()} · Màn ${stage}/${MAX_STAGES}` : `Score: ${score.toLocaleString()} · Stage ${stage}/${MAX_STAGES}`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => startStage(1, true)}
                className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chơi lại' : 'Play Again'}</span>
              </button>
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-4 py-2 rounded-xl bg-[#C6A667] text-[#0D1A13] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>{claiming ? '...' : isVi ? 'Nhận thưởng ROAR' : 'Claim Reward'}</span>
              </button>
              {!isSignedIn && rewards[0] && (
                <button
                  type="button"
                  onClick={() => onDemoResult(rewards[0])}
                  className="px-3.5 py-2 rounded-xl border border-amber-300/40 text-amber-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Mở quà thử' : 'Demo'}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
