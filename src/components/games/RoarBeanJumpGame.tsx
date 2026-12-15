import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, Gift, Mountain, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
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

interface Platform {
  x: number;
  y: number;
  w: number;
  kind: 'normal' | 'spring' | 'moving' | 'fragile';
  vx: number;
  broken?: boolean;
  star?: boolean;
  jetpack?: boolean;
}

const W = 400;
const H = 480;
const MAX_STAGES = 5;
const ZONE_NAMES_VI = ['Đắk Lắk 600m', 'Di Linh 1.000m', 'Cầu Đất 1.500m', 'Lang Biang 2.167m', 'Đỉnh Mây Huyền Thoại'];
const ZONE_NAMES_EN = ['Dak Lak 600m', 'Di Linh 1,000m', 'Cau Dat 1,500m', 'Lang Biang 2,167m', 'Mythic Cloud Peak'];

export const RoarBeanJumpGame: React.FC<GameProps> = ({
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
  const [altitude, setAltitude] = useState(0);
  const [targetAlt, setTargetAlt] = useState(700);
  const [combo, setCombo] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const inputRef = useRef({ left: false, right: false, pointerX: null as number | null });

  const stateRef = useRef({
    stage: 1,
    score: 0,
    alt: 0,
    targetAlt: 700,
    combo: 0,
    px: W / 2,
    py: H - 80,
    vx: 0,
    vy: -9.5,
    jetTimer: 0,
    platforms: [] as Platform[],
    juice: createJuiceState(W, H, 22),
  });

  const makePlatforms = (st: number): Platform[] => {
    const list: Platform[] = [{ x: W / 2 - 48, y: H - 36, w: 96, kind: 'normal', vx: 0 }];
    for (let i = 1; i <= 14; i++) {
      const r = Math.random();
      const kind: Platform['kind'] =
        r < 0.16 ? 'spring' : r < 0.22 + st * 0.08 ? 'moving' : r < 0.3 + st * 0.09 ? 'fragile' : 'normal';
      const w = Math.max(58, 82 - st * 4);
      list.push({
        x: 20 + Math.random() * (W - w - 40),
        y: H - 36 - i * 48,
        w,
        kind,
        vx: kind === 'moving' ? (Math.random() < 0.5 ? 1 : -1) * (1.2 + st * 0.32) : 0,
        star: Math.random() < 0.34,
        jetpack: Math.random() < 0.07,
      });
    }
    return list;
  };

  const startStage = (st: number, resetScore: boolean) => {
    const s = stateRef.current;
    s.stage = st;
    s.alt = 0;
    s.targetAlt = 650 + st * 220;
    s.px = W / 2;
    s.py = H - 78;
    s.vx = 0;
    s.vy = -10.5;
    s.jetTimer = 0;
    s.combo = 0;
    s.platforms = makePlatforms(st);
    if (resetScore) {
      s.score = 0;
      s.juice = createJuiceState(W, H, 22);
      setScore(0);
      setShowFireworks(false);
    }
    setStage(st);
    setAltitude(0);
    setTargetAlt(s.targetAlt);
    setCombo(0);
    setPhase('PLAYING');
    gameSound.dashJump();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') inputRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') inputRef.current.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') inputRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') inputRef.current.right = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let raf = 0;
    let frame = 0;

    const tick = () => {
      frame += 1;
      const s = stateRef.current;
      const inp = inputRef.current;

      if (inp.pointerX !== null) {
        const diff = inp.pointerX - s.px;
        s.vx = Math.max(-6.8, Math.min(6.8, diff * 0.16));
      } else {
        if (inp.left) s.vx = Math.max(-6.4, s.vx - 0.85);
        else if (inp.right) s.vx = Math.min(6.4, s.vx + 0.85);
        else s.vx *= 0.84;
      }

      s.px += s.vx;
      if (s.px < -14) s.px = W + 14;
      if (s.px > W + 14) s.px = -14;

      if (s.jetTimer > 0) {
        s.jetTimer -= 1;
        s.vy = -12.5;
      } else {
        s.vy += 0.34;
      }
      s.py += s.vy;

      // Move platforms & check landings
      for (const pl of s.platforms) {
        if (pl.kind === 'moving') {
          pl.x += pl.vx;
          if (pl.x < 10 || pl.x + pl.w > W - 10) pl.vx *= -1;
        }
        // Star pickup
        if (pl.star && Math.hypot(s.px - (pl.x + pl.w / 2), s.py - (pl.y - 16)) < 26) {
          pl.star = false;
          s.combo += 1;
          s.score += 50 + s.combo * 15;
          gameSound.perfectTimingHit(s.combo);
          triggerPraise(s.juice, `+${50 + s.combo * 15}`, pl.x + pl.w / 2, pl.y - 24, 'gold');
        }
        // Jetpack pickup
        if (pl.jetpack && Math.hypot(s.px - (pl.x + pl.w / 2), s.py - (pl.y - 18)) < 28) {
          pl.jetpack = false;
          s.jetTimer = 95;
          s.score += 180;
          gameSound.feverActivate();
          triggerLightning(s.juice, s.px, s.py, s.px, 20, '#FDE047', true);
          triggerPraise(s.juice, isVi ? 'TÊN LỬA ESPRESSO!!' : 'ESPRESSO JETPACK!!', s.px, s.py - 28, 'fire');
        }
        // Landing while falling
        if (
          !pl.broken &&
          s.vy > 0 &&
          s.px >= pl.x - 10 &&
          s.px <= pl.x + pl.w + 10 &&
          s.py + 14 >= pl.y &&
          s.py + 14 <= pl.y + 16
        ) {
          if (pl.kind === 'spring') {
            s.vy = -15.5;
            s.score += 45;
            gameSound.powerupCollect();
            triggerBombExplosion(s.juice, s.px, pl.y, 'medium', '#34D399');
          } else {
            s.vy = -10.2;
            gameSound.dashJump();
          }
          if (pl.kind === 'fragile') {
            pl.broken = true;
            gameSound.woodFall();
          }
        }
      }

      // Scroll camera upward
      if (s.py < H * 0.42) {
        const shift = H * 0.42 - s.py;
        s.py = H * 0.42;
        s.alt += shift * 0.55;
        s.score += Math.round(shift * 0.25);
        for (const pl of s.platforms) {
          pl.y += shift;
        }
        // Recycle platforms
        let minY = Math.min(...s.platforms.map((p) => p.y));
        for (const pl of s.platforms) {
          if (pl.y > H + 20) {
            minY -= 44 + Math.random() * 16;
            const r = Math.random();
            pl.y = minY;
            pl.w = Math.max(56, 82 - s.stage * 4);
            pl.x = 18 + Math.random() * (W - pl.w - 36);
            pl.kind = r < 0.16 ? 'spring' : r < 0.24 + s.stage * 0.08 ? 'moving' : r < 0.34 + s.stage * 0.08 ? 'fragile' : 'normal';
            pl.vx = pl.kind === 'moving' ? (Math.random() < 0.5 ? 1 : -1) * (1.3 + s.stage * 0.35) : 0;
            pl.broken = false;
            pl.star = Math.random() < 0.36;
            pl.jetpack = Math.random() < 0.075;
          }
        }
      }

      if (frame % 5 === 0) {
        setAltitude(Math.floor(s.alt));
        setScore(s.score);
        setCombo(s.combo);
      }

      // Stage Clear check
      if (s.alt >= s.targetAlt) {
        s.score += s.stage * 260;
        setScore(s.score);
        setAltitude(s.targetAlt);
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

      // Fall off bottom -> Game Over
      if (s.py > H + 36) {
        setScore(s.score);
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

      // Draw
      stepJuice(s.juice, W, H);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.save();
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#071B2A');
        grad.addColorStop(1, '#082115');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
        drawChillAtmosphere(ctx, s.juice, W, H);
        applyJuiceShake(ctx, s.juice, W, H);

        // Platforms
        for (const pl of s.platforms) {
          if (pl.broken) continue;
          ctx.save();
          ctx.fillStyle =
            pl.kind === 'spring'
              ? '#34D399'
              : pl.kind === 'moving'
              ? '#38BDF8'
              : pl.kind === 'fragile'
              ? '#FB7185'
              : '#C6A667';
          ctx.beginPath();
          ctx.roundRect(pl.x, pl.y, pl.w, 12, 6);
          ctx.fill();
          if (pl.star) {
            ctx.fillStyle = '#FDE047';
            ctx.shadowColor = '#FDE047';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.arc(pl.x + pl.w / 2, pl.y - 16, 7, 0, Math.PI * 2);
            ctx.fill();
          }
          if (pl.jetpack) {
            ctx.fillStyle = '#F97316';
            ctx.shadowColor = '#F97316';
            ctx.shadowBlur = 12;
            ctx.fillRect(pl.x + pl.w / 2 - 7, pl.y - 26, 14, 18);
          }
          ctx.restore();
        }

        // Player Golden Coffee Bean Hero
        ctx.save();
        ctx.translate(s.px, s.py);
        if (s.jetTimer > 0) {
          ctx.fillStyle = '#F97316';
          ctx.beginPath();
          ctx.arc(0, 18, 8 + Math.random() * 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#F59E0B';
        ctx.shadowColor = '#FDE047';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#3B1E08';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.quadraticCurveTo(4, 0, 0, 12);
        ctx.stroke();
        ctx.restore();

        drawJuiceOverlay(ctx, s.juice, W, H);
        ctx.restore();
      }

      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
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
    <div className="relative rounded-2xl border border-[#C6A667]/30 bg-[#081A12] p-4 sm:p-5 text-white space-y-3 overflow-hidden">
      <FireworksOverlay active={showFireworks} />

      <StageProgressBar
        stage={stage}
        maxStage={MAX_STAGES}
        progressCurrent={altitude}
        progressTarget={targetAlt}
        unitLabel="m"
        challengeNote={isVi ? ZONE_NAMES_VI[stage - 1] : ZONE_NAMES_EN[stage - 1]}
        isVi={isVi}
      />

      <div className="flex items-center justify-between text-xs font-mono tabular-nums bg-black/30 rounded-xl px-3.5 py-2 border border-white/10">
        <span className="text-amber-300 font-bold">{isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}</span>
        <span className="text-emerald-300 font-bold">{isVi ? 'Độ cao:' : 'Alt:'} {altitude}/{targetAlt}m</span>
        <span className="text-pink-300 font-bold inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5" /> ×{Math.max(1, combo)}</span>
      </div>

      <div className="relative mx-auto max-w-[400px] rounded-xl overflow-hidden border border-[#C6A667]/25 bg-[#05120C]">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerMove={(e) => {
            if (e.buttons === 0 && e.pointerType === 'mouse') return;
            const rect = e.currentTarget.getBoundingClientRect();
            inputRef.current.pointerX = ((e.clientX - rect.left) / rect.width) * W;
          }}
          onPointerDown={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            inputRef.current.pointerX = ((e.clientX - rect.left) / rect.width) * W;
          }}
          onPointerUp={() => {
            inputRef.current.pointerX = null;
          }}
          className="w-full h-auto block touch-none cursor-grab"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center p-5 text-center space-y-3">
            <Mountain className="w-10 h-10 text-emerald-300" />
            <h3 className="text-xl font-serif font-bold">
              {isVi ? 'ROAR Vượt Thác Cao Nguyên' : 'ROAR Highland Sky Jump'}
            </h3>
            <p className="text-xs text-white/80">
              {isVi
                ? 'Kéo ngón tay hoặc bấm ←/→ để nhảy qua 5 đỉnh cao nguyên (600m → 2.167m), săn sao vàng & Tên Lửa Espresso!'
                : 'Drag or press ←/→ to climb 5 highland peaks with spring pads, stars & Espresso Jetpacks!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d7b97c] text-[#0D1A13] font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{isVi ? 'Leo Đỉnh Màn 1' : 'Start Climb'}</span>
            </button>
          </div>
        )}

        {phase === 'STAGE_CLEAR' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={combo >= 5 ? 3 : combo >= 2 ? 2 : 1}
            bonusText={`+${stage * 260} pts`}
            nextPreview={isVi ? ZONE_NAMES_VI[stage] : ZONE_NAMES_EN[stage]}
            isVi={isVi}
            onReplayStage={() => startStage(stage, false)}
            onNextStage={() => startStage(stage + 1, false)}
          />
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center space-y-3">
            <Trophy className="w-10 h-10 text-amber-300" />
            <h3 className="text-lg font-bold">
              {stage >= MAX_STAGES && altitude >= targetAlt
                ? isVi ? 'CHINH PHỤC ĐỈNH MÂY HUYỀN THOẠI!' : 'PEAK CONQUERED!'
                : isVi ? 'HỤT CHÂN CAO NGUYÊN!' : 'FALL DETECTED!'}
            </h3>
            <p className="text-sm font-mono text-amber-200 tabular-nums">
              {isVi ? `Điểm: ${score.toLocaleString()} · Màn ${stage}/${MAX_STAGES}` : `Score: ${score.toLocaleString()} · Stage ${stage}/${MAX_STAGES}`}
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

      {/* Touch quick buttons */}
      <div className="flex items-center justify-center gap-4 max-w-[400px] mx-auto">
        <button
          type="button"
          onPointerDown={() => { inputRef.current.left = true; }}
          onPointerUp={() => { inputRef.current.left = false; }}
          onPointerLeave={() => { inputRef.current.left = false; }}
          className="flex-1 py-2.5 rounded-xl bg-white/10 active:bg-[#C6A667] active:text-[#0D1A13] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer select-none"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isVi ? 'Sang Trái' : 'Left'}</span>
        </button>
        <button
          type="button"
          onPointerDown={() => { inputRef.current.right = true; }}
          onPointerUp={() => { inputRef.current.right = false; }}
          onPointerLeave={() => { inputRef.current.right = false; }}
          className="flex-1 py-2.5 rounded-xl bg-white/10 active:bg-[#C6A667] active:text-[#0D1A13] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer select-none"
        >
          <span>{isVi ? 'Sang Phải' : 'Right'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
