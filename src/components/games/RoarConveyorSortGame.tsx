import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Flame, Gift, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';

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

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type BeanKind = 'arabica' | 'golden' | 'stone';

interface BeltItem {
  id: number;
  lane: number; // 0, 1, 2
  y: number;
  speed: number;
  kind: BeanKind;
}

interface FloatText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const CANVAS_W = 420;
const CANVAS_H = 340;
const GATE_Y = 286;

function playConveyorTone(freq: number, muted: boolean, wave: OscillatorType = 'triangle') {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
    window.setTimeout(() => ctx.close().catch(() => {}), 150);
  } catch {}
}

export const RoarConveyorSortGame: React.FC<GameProps> = ({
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
  const vi = lang === 'vi';
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [mode, setMode] = useState<'demo' | 'real'>('demo');
  const [muted, setMuted] = useState(false);

  const [timeLeft, setTimeLeft] = useState(50);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [gates, setGates] = useState<[boolean, boolean, boolean]>([true, true, true]); // true = COLLECT, false = EJECT
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const itemsRef = useRef<BeltItem[]>([]);
  const floatsRef = useRef<FloatText[]>([]);
  const gatesRef = useRef<[boolean, boolean, boolean]>([true, true, true]);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const nextIdRef = useRef(1);
  const spawnTimerRef = useRef(0);
  const beltOffsetRef = useRef(0);
  const mutedRef = useRef(false);

  const minWin = config?.min_score_to_win ?? 450;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const toggleGate = useCallback((lane: number) => {
    setGates((prev) => {
      const next: [boolean, boolean, boolean] = [...prev] as [boolean, boolean, boolean];
      next[lane] = !next[lane];
      gatesRef.current = next;
      playConveyorTone(next[lane] ? 460 : 310, mutedRef.current, 'sine');
      return next;
    });
  }, []);

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    itemsRef.current = [];
    floatsRef.current = [];
    gatesRef.current = [true, true, true];
    scoreRef.current = 0;
    comboRef.current = 0;
    spawnTimerRef.current = 0;
    setMode(playMode);
    setGates([true, true, true]);
    setTimeLeft(50);
    setScore(0);
    setCombo(0);
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
  };

  // Timer countdown
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          setPhase('GAME_OVER');
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  // Save on game over
  useEffect(() => {
    if (phase !== 'GAME_OVER') return;
    const finalPts = scoreRef.current;
    if (finalPts >= minWin) {
      setShowFireworks(true);
      playConveyorTone(740, mutedRef.current);
    }
    onSaveProgress?.({
      currentLevel: Math.max(1, Math.floor(finalPts / 200) + 1),
      maxLevel: Math.max(savedProgress?.max_level ?? 1, Math.floor(finalPts / 200) + 1),
      bestScore: Math.max(savedProgress?.best_score ?? 0, finalPts),
      incrementPlay: true,
    });
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard A/S/D or 1/2/3 to flip lane gates
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      const k = e.key.toLowerCase();
      if (k === 'a' || k === '1') toggleGate(0);
      else if (k === 's' || k === '2') toggleGate(1);
      else if (k === 'd' || k === '3') toggleGate(2);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, toggleGate]);

  // 60fps Canvas Loop
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    let rafId = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const elapsedFactor = 1 + Math.min(0.85, scoreRef.current / 900);
      spawnTimerRef.current -= dt;
      if (spawnTimerRef.current <= 0) {
        const lane = Math.floor(Math.random() * 3);
        const r = Math.random();
        const kind: BeanKind = r < 0.14 ? 'golden' : r < 0.56 ? 'arabica' : 'stone';
        itemsRef.current.push({
          id: nextIdRef.current++,
          lane,
          y: -18,
          speed: (118 + Math.random() * 32) * elapsedFactor,
          kind,
        });
        spawnTimerRef.current = Math.max(0.42, 0.88 - scoreRef.current / 1800);
      }

      beltOffsetRef.current = (beltOffsetRef.current + 125 * elapsedFactor * dt) % 28;

      const remaining: BeltItem[] = [];
      for (const item of itemsRef.current) {
        item.y += item.speed * dt;
        if (item.y >= GATE_Y) {
          const isCollect = gatesRef.current[item.lane];
          const laneX = item.lane * (CANVAS_W / 3) + CANVAS_W / 6;

          if (item.kind === 'stone') {
            if (!isCollect) {
              // Successfully ejected defect stone!
              comboRef.current += 1;
              const pts = 20 + Math.min(30, comboRef.current * 3);
              scoreRef.current += pts;
              floatsRef.current.push({ id: nextIdRef.current++, x: laneX, y: GATE_Y - 12, text: `LOẠI +${pts}`, color: '#34D399', life: 0.7 });
              playConveyorTone(540, mutedRef.current);
            } else {
              // Bad stone entered grinder!
              comboRef.current = 0;
              scoreRef.current = Math.max(0, scoreRef.current - 25);
              floatsRef.current.push({ id: nextIdRef.current++, x: laneX, y: GATE_Y - 12, text: '-25 ĐÁ!', color: '#FB7185', life: 0.8 });
              playConveyorTone(165, mutedRef.current, 'sawtooth');
            }
          } else {
            if (isCollect) {
              comboRef.current += 1;
              const base = item.kind === 'golden' ? 60 : 25;
              const pts = base + Math.min(40, comboRef.current * 4);
              scoreRef.current += pts;
              floatsRef.current.push({
                id: nextIdRef.current++,
                x: laneX,
                y: GATE_Y - 12,
                text: item.kind === 'golden' ? `GOLD +${pts}` : `+${pts}`,
                color: item.kind === 'golden' ? '#FDE047' : '#F3D79B',
                life: 0.75,
              });
              playConveyorTone(item.kind === 'golden' ? 784 : 587, mutedRef.current);
            } else {
              // Accidentally ejected good bean
              comboRef.current = 0;
              floatsRef.current.push({ id: nextIdRef.current++, x: laneX, y: GATE_Y - 12, text: 'LỠ HẠT!', color: '#FDBA74', life: 0.7 });
              playConveyorTone(230, mutedRef.current, 'sine');
            }
          }
          setScore(scoreRef.current);
          setCombo(comboRef.current);
        } else {
          remaining.push(item);
        }
      }
      itemsRef.current = remaining;

      floatsRef.current = floatsRef.current
        .map((f) => ({ ...f, y: f.y - 38 * dt, life: f.life - dt }))
        .filter((f) => f.life > 0);

      // Draw frame
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
          ctx.fillStyle = '#0D1318';
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          const laneW = CANVAS_W / 3;
          for (let l = 0; l < 3; l++) {
            const x0 = l * laneW;
            ctx.fillStyle = l % 2 === 0 ? '#141D24' : '#18222B';
            ctx.fillRect(x0 + 4, 0, laneW - 8, CANVAS_H);

            // Moving conveyor slats
            ctx.strokeStyle = 'rgba(255,255,255,0.07)';
            ctx.lineWidth = 2;
            for (let y = beltOffsetRef.current - 28; y < GATE_Y; y += 28) {
              ctx.beginPath();
              ctx.moveTo(x0 + 10, y);
              ctx.lineTo(x0 + laneW - 10, y);
              ctx.stroke();
            }

            // Gate indicator bar at bottom
            const isCollect = gatesRef.current[l];
            ctx.fillStyle = isCollect ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.28)';
            ctx.fillRect(x0 + 6, GATE_Y - 6, laneW - 12, 46);
            ctx.strokeStyle = isCollect ? '#34D399' : '#FB7185';
            ctx.lineWidth = 2;
            ctx.strokeRect(x0 + 6, GATE_Y - 6, laneW - 12, 46);

            ctx.fillStyle = isCollect ? '#A7F3D0' : '#FECDD3';
            ctx.font = 'bold 12px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(isCollect ? 'THU HẠT' : 'LOẠI ĐÁ', x0 + laneW / 2, GATE_Y + 21);
          }

          // Draw items
          for (const item of itemsRef.current) {
            const cx = item.lane * laneW + laneW / 2;
            ctx.save();
            ctx.translate(cx, item.y);
            if (item.kind === 'arabica') {
              ctx.fillStyle = '#854D0E';
              ctx.beginPath();
              ctx.ellipse(0, 0, 15, 19, 0.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#FDE68A';
              ctx.lineWidth = 1.6;
              ctx.stroke();
              ctx.beginPath();
              ctx.moveTo(-2, -13);
              ctx.quadraticCurveTo(4, 0, -2, 13);
              ctx.strokeStyle = '#3B1D0A';
              ctx.lineWidth = 2.5;
              ctx.stroke();
            } else if (item.kind === 'golden') {
              ctx.fillStyle = '#FACC15';
              ctx.shadowColor = '#FDE047';
              ctx.shadowBlur = 12;
              ctx.beginPath();
              ctx.ellipse(0, 0, 16, 20, -0.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.shadowBlur = 0;
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2;
              ctx.stroke();
            } else {
              // Jagged dark defect stone
              ctx.fillStyle = '#475569';
              ctx.beginPath();
              ctx.moveTo(-14, -8);
              ctx.lineTo(2, -16);
              ctx.lineTo(15, -4);
              ctx.lineTo(11, 13);
              ctx.lineTo(-9, 14);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = '#F43F5E';
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.fillStyle = '#FECDD3';
              ctx.font = 'bold 12px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('✕', 0, 4);
            }
            ctx.restore();
          }

          // Floating texts
          for (const f of floatsRef.current) {
            ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
            ctx.fillStyle = f.color;
            ctx.font = 'bold 13px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(f.text, f.x, f.y);
            ctx.globalAlpha = 1;
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase]);

  const handleClaimReward = async () => {
    if (claiming || rewardClaimed) return;
    if (mode === 'demo') {
      const sample = rewards[Math.floor(Math.random() * Math.max(1, rewards.length))];
      if (sample) onDemoResult(sample);
      setRewardClaimed(true);
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, score);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#0E151B] via-[#131E27] to-[#080D12] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi ? 'Arcade 60fps · Băng Chuyền 3 Làn Sàng Lọc Hạt Rang' : '60fps Arcade · 3-Lane Roastery Sorter Conveyor'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Dây Chuyền Rang Xay (Bean Conveyor 50s)' : 'ROAR Bean Conveyor 50s'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span className="inline-flex items-center gap-1">
            <Clock className={`w-3.5 h-3.5 ${timeLeft <= 10 ? 'text-rose-400' : 'text-[#C6A667]'}`} />
            <strong className={timeLeft <= 10 ? 'text-rose-300' : 'text-white'}>{timeLeft}s</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Điểm' : 'Score'}: <strong className="text-[#C6A667]">{score}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Combo: <strong className="text-emerald-300">{combo}</strong>
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {phase === 'TITLE_MENU' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-6">
          <div className="w-16 h-16 rounded-2xl bg-[#C6A667]/15 border border-[#C6A667]/50 flex items-center justify-center">
            <Flame className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-lg space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Điều Khiển 3 Cửa Gạt Khí Nén: Thu Hạt Arabica & Đẩy Đá Xấu!' : 'Flip 3 Pneumatic Gates: Collect Roast Beans & Eject Stones!'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Chạm 3 nút cửa (hoặc nhấn phím A / S / D hoặc 1 / 2 / 3) để chuyển nhanh giữa "THU HẠT" (hạt nâu & hạt vàng +60đ) và "LOẠI ĐÁ" (đẩy cục đá lỗi ✕ ra ngoài). Đạt ${minWin}+ điểm nhận quà ROAR!`
                : `Tap the 3 lane buttons (or press A / S / D or 1 / 2 / 3) to switch between COLLECT (good & golden beans) and EJECT (reject dark ✕ stones). Hit ${minWin}+ pts to win rewards!`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame('real')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer shadow-lg whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {remainingFreeToday > 0
                  ? vi
                    ? `Chơi Săn Quà (Còn ${remainingFreeToday} lượt)`
                    : `Play for Rewards (${remainingFreeToday} free)`
                  : vi
                    ? `Chơi Săn Quà (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Play for Rewards (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startGame('demo')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Chơi Thử Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'PLAYING' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className="w-full max-w-[420px] rounded-2xl border border-white/15 bg-[#0D1318]"
          />

          <div className="w-full max-w-[420px] grid grid-cols-3 gap-2">
            {[0, 1, 2].map((lane) => {
              const isCollect = gates[lane];
              const keyLabel = lane === 0 ? 'A / 1' : lane === 1 ? 'S / 2' : 'D / 3';
              return (
                <button
                  key={lane}
                  type="button"
                  onClick={() => toggleGate(lane)}
                  className={`py-3 px-2 rounded-xl border-2 font-bold text-xs transition-transform active:scale-95 cursor-pointer ${
                    isCollect
                      ? 'bg-emerald-700/50 border-emerald-400 text-emerald-100'
                      : 'bg-rose-700/50 border-rose-400 text-rose-100'
                  }`}
                >
                  <div>{isCollect ? (vi ? 'THU HẠT ✓' : 'COLLECT ✓') : vi ? 'LOẠI ĐÁ ✕' : 'EJECT ✕'}</div>
                  <div className="text-[10px] font-mono opacity-80 mt-0.5">[{keyLabel}]</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            <Trophy className="w-7 h-7 text-[#C6A667]" />
          </div>
          <div className="space-y-1">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {score >= minWin ? (vi ? 'Ca Sàng Lọc Hạt Đỉnh Cao!' : 'Master Roastery Sorter!') : vi ? 'Kết Thúc Ca Băng Chuyền' : 'Conveyor Shift Ended'}
            </h4>
            <p className="text-sm text-white/80 font-mono tabular-nums">
              {vi ? 'Kỷ lục cá nhân' : 'Personal Best'}: {bestScore}
            </p>
            <p className="text-lg font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Điểm đạt được' : 'Score'}: {score} ({vi ? `Mục tiêu ${minWin}đ` : `Target ${minWin}`})
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {score >= minWin && !rewardClaimed && (
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaimReward}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (vi ? 'Đang mở quà...' : 'Claiming...') : vi ? 'Nhận Thưởng ROAR' : 'Claim Reward'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startGame(mode)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer border border-white/15"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{vi ? 'Chạy Lại Băng Chuyền' : 'Run Shift Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
