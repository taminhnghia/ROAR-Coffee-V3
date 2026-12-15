import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Droplets, Gift, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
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

type Phase = 'TITLE_MENU' | 'PLAYING' | 'ROUND_RESULT' | 'GAME_OVER';

interface PourStage {
  nameVi: string;
  nameEn: string;
  targetGrams: number;
  maxScale: number;
  baseRate: number; // g/s
  perfectBand: number; // ±g
  goodBand: number; // ±g
  tempLabel: string;
}

const POUR_STAGES: PourStage[] = [
  { nameVi: 'Giai đoạn 1: Ủ Bloom', nameEn: 'Stage 1: V60 Bloom', targetGrams: 45, maxScale: 90, baseRate: 28, perfectBand: 2.2, goodBand: 6, tempLabel: '93°C' },
  { nameVi: 'Giai đoạn 2: Rót Vòng Đầu', nameEn: 'Stage 2: First Spiral', targetGrams: 115, maxScale: 190, baseRate: 46, perfectBand: 3.0, goodBand: 8, tempLabel: '93°C' },
  { nameVi: 'Giai đoạn 3: Chiết Xuất Ngọt', nameEn: 'Stage 3: Sweet Spot', targetGrams: 185, maxScale: 270, baseRate: 62, perfectBand: 3.5, goodBand: 9, tempLabel: '92°C' },
  { nameVi: 'Giai đoạn 4: V60 Cầu Đất', nameEn: 'Stage 4: Cau Dat V60', targetGrams: 240, maxScale: 340, baseRate: 76, perfectBand: 4.0, goodBand: 11, tempLabel: '92°C' },
  { nameVi: 'Giai đoạn 5: Bình Chemex', nameEn: 'Stage 5: Chemex Pour', targetGrams: 310, maxScale: 420, baseRate: 92, perfectBand: 4.5, goodBand: 12, tempLabel: '91°C' },
  { nameVi: 'Giai đoạn 6: Bình Tiệc ROAR', nameEn: 'Stage 6: Signature Carafe', targetGrams: 360, maxScale: 480, baseRate: 108, perfectBand: 5.0, goodBand: 14, tempLabel: '90°C' },
];

function playPourChime(freq: number, duration = 0.14, muted = false, wave: OscillatorType = 'sine') {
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
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    window.setTimeout(() => ctx.close().catch(() => {}), (duration + 0.08) * 1000);
  } catch {}
}

export const RoarPourOverBalanceGame: React.FC<GameProps> = ({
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

  const [stageIdx, setStageIdx] = useState(0);
  const [grams, setGrams] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const [hasPouredThisStage, setHasPouredThisStage] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [stageFeedback, setStageFeedback] = useState<{ label: string; delta: number; pts: number; tier: 'perfect' | 'good' | 'miss' } | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);
  const gramsRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const pouringRef = useRef<boolean>(false);
  const phaseRef = useRef<Phase>('TITLE_MENU');

  const minWin = config?.min_score_to_win ?? 420;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const stage = POUR_STAGES[stageIdx] ?? POUR_STAGES[0];
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => () => stopLoop(), [stopLoop]);

  const evaluatePour = useCallback(
    (finalGrams: number, currentStageIdx: number, currentScore: number, currentStreak: number) => {
      stopLoop();
      const st = POUR_STAGES[currentStageIdx];
      const diff = Math.abs(finalGrams - st.targetGrams);
      let pts = 0;
      let nextStreak = 0;
      let tier: 'perfect' | 'good' | 'miss' = 'miss';
      let label = '';

      if (diff <= st.perfectBand) {
        nextStreak = currentStreak + 1;
        pts = 115 + nextStreak * 15;
        tier = 'perfect';
        label = vi ? `CHUẨN BARISTA! (±${diff.toFixed(1)}g)` : `BARISTA PERFECT! (±${diff.toFixed(1)}g)`;
        playPourChime(660, 0.16, muted, 'triangle');
        window.setTimeout(() => playPourChime(880, 0.2, muted, 'triangle'), 110);
      } else if (diff <= st.goodBand) {
        nextStreak = currentStreak + 1;
        pts = 75 + nextStreak * 8;
        tier = 'good';
        label = vi ? `RẤT CHUẨN! (±${diff.toFixed(1)}g)` : `GREAT POUR! (±${diff.toFixed(1)}g)`;
        playPourChime(523, 0.16, muted, 'sine');
      } else if (diff <= st.goodBand * 2) {
        nextStreak = 0;
        pts = 35;
        tier = 'good';
        label = vi ? `Khá ổn (±${diff.toFixed(1)}g)` : `Decent (±${diff.toFixed(1)}g)`;
        playPourChime(392, 0.14, muted, 'sine');
      } else {
        nextStreak = 0;
        pts = 10;
        tier = 'miss';
        label =
          finalGrams > st.targetGrams
            ? vi
              ? `Quá tay +${(finalGrams - st.targetGrams).toFixed(1)}g!`
              : `Over-poured +${(finalGrams - st.targetGrams).toFixed(1)}g!`
            : vi
              ? `Thiếu nước -${(st.targetGrams - finalGrams).toFixed(1)}g!`
              : `Under-poured -${(st.targetGrams - finalGrams).toFixed(1)}g!`;
        playPourChime(210, 0.22, muted, 'sawtooth');
      }

      const nextScore = currentScore + pts;
      setScore(nextScore);
      setStreak(nextStreak);
      setStageFeedback({ label, delta: finalGrams - st.targetGrams, pts, tier });
      setPhase('ROUND_RESULT');

      if (currentStageIdx >= POUR_STAGES.length - 1) {
        window.setTimeout(() => {
          setPhase('GAME_OVER');
          if (nextScore >= minWin) setShowFireworks(true);
          onSaveProgress?.({
            currentLevel: POUR_STAGES.length,
            maxLevel: POUR_STAGES.length,
            bestScore: Math.max(savedProgress?.best_score ?? 0, nextScore),
            incrementPlay: true,
          });
        }, 1250);
      }
    },
    [stopLoop, vi, muted, minWin, onSaveProgress, savedProgress]
  );

  const startPour = useCallback(() => {
    if (phaseRef.current !== 'PLAYING' || pouringRef.current) return;
    pouringRef.current = true;
    setIsPouring(true);
    setHasPouredThisStage(true);
    lastFrameRef.current = performance.now();
    playPourChime(340, 0.08, muted, 'sine');

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;
      const st = POUR_STAGES[stageIdx];

      if (pouringRef.current) {
        // Gentle gooseneck acceleration up to baseRate
        velocityRef.current = Math.min(st.baseRate * 1.18, velocityRef.current + st.baseRate * 2.8 * dt);
      } else {
        // Residual drip inertia after releasing kettle
        velocityRef.current = Math.max(0, velocityRef.current - st.baseRate * 6.5 * dt);
      }

      gramsRef.current = Math.min(st.maxScale, gramsRef.current + velocityRef.current * dt);
      setGrams(gramsRef.current);

      if (gramsRef.current >= st.maxScale) {
        pouringRef.current = false;
        setIsPouring(false);
        evaluatePour(gramsRef.current, stageIdx, score, streak);
        return;
      }

      if (!pouringRef.current && velocityRef.current <= 0.5) {
        evaluatePour(gramsRef.current, stageIdx, score, streak);
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [stageIdx, score, streak, muted, evaluatePour]);

  const stopPour = useCallback(() => {
    if (!pouringRef.current) return;
    pouringRef.current = false;
    setIsPouring(false);
  }, []);

  // Spacebar hold-to-pour support
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && phaseRef.current === 'PLAYING') {
        e.preventDefault();
        startPour();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        stopPour();
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [startPour, stopPour]);

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    stopLoop();
    pouringRef.current = false;
    gramsRef.current = 0;
    velocityRef.current = 0;
    setMode(playMode);
    setStageIdx(0);
    setGrams(0);
    setIsPouring(false);
    setHasPouredThisStage(false);
    setScore(0);
    setStreak(0);
    setStageFeedback(null);
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
  };

  const nextStage = () => {
    stopLoop();
    pouringRef.current = false;
    gramsRef.current = 0;
    velocityRef.current = 0;
    setStageIdx((s) => s + 1);
    setGrams(0);
    setIsPouring(false);
    setHasPouredThisStage(false);
    setStageFeedback(null);
    setPhase('PLAYING');
  };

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

  const fillPct = Math.min(100, (grams / stage.maxScale) * 100);
  const targetPct = Math.min(100, (stage.targetGrams / stage.maxScale) * 100);
  const bandWidthPct = Math.max(2, ((stage.perfectBand * 2) / stage.maxScale) * 100);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#13191D] via-[#192329] to-[#0B1013] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[520px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi ? 'Kỹ Thuật Barista · Ấm Cổ Ngỗng & Cân Điện Tử V60' : 'Barista Craft · Gooseneck Kettle & V60 Scale'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Cân V60 Chuẩn Vị (Pour-Over Precision)' : 'ROAR V60 Pour-Over Precision'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span>
            {vi ? 'Ly' : 'Pour'}: <strong className="text-[#C6A667]">{stageIdx + 1}/{POUR_STAGES.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Điểm' : 'Score'}: <strong className="text-white">{score}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Kỷ lục' : 'Best'}: <strong className="text-emerald-300">{bestScore}</strong>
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
            <Droplets className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-lg space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Nhấn Giữ Rót Nước 93°C Đúng Chuẩn Gram Trên Cân V60' : 'Hold to Pour 93°C Water to Exact V60 Scale Weight'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Nhấn giữ nút "Giữ Để Rót" (hoặc phím Space) để nghiêng ấm cổ ngỗng, thả tay ngay trước vạch mục tiêu vì nước còn rơi theo quán tính! Hoàn thành 6 công thức & đạt ${minWin}+ điểm để mở quà ROAR.`
                : `Press & hold "Hold to Pour" (or Spacebar) to tilt the gooseneck kettle and release just before the target mark to account for residual drip inertia! Score ${minWin}+ across 6 recipes to unlock rewards.`}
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

      {(phase === 'PLAYING' || phase === 'ROUND_RESULT') && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <div className="w-full max-w-lg flex items-center justify-between text-xs">
            <span className="font-bold text-[#F3D79B]">
              {vi ? stage.nameVi : stage.nameEn} · {stage.tempLabel}
            </span>
            <span className="font-mono tabular-nums text-white/80">
              {vi ? 'Mục tiêu' : 'Target'}: <strong className="text-emerald-300">{stage.targetGrams}.0g</strong> (±{stage.perfectBand}g)
            </span>
          </div>

          {/* Interactive Visual V60 Carafe + Gooseneck SVG */}
          <div className="w-full max-w-lg rounded-2xl bg-[#0D1317] border border-white/12 p-5 flex flex-col items-center gap-4">
            <svg viewBox="0 0 260 155" className="w-full max-w-[260px] h-auto" aria-label="V60 Pour-over station">
              {/* Gooseneck Kettle */}
              <g
                transform={isPouring ? 'translate(148, 12) rotate(-26 25 25)' : 'translate(158, 8) rotate(-4 25 25)'}
                style={{ transition: 'transform 160ms ease-out' }}
              >
                <rect x="26" y="14" width="46" height="36" rx="6" fill="#2A343B" stroke="#C6A667" strokeWidth="2" />
                <path d="M 26 42 C 8 42, 6 20, -6 16" fill="none" stroke="#C6A667" strokeWidth="4" strokeLinecap="round" />
                <path d="M 72 18 C 86 18, 86 44, 72 44" fill="none" stroke="#94A3B8" strokeWidth="3.5" strokeLinecap="round" />
                <line x1="36" y1="10" x2="62" y2="10" stroke="#C6A667" strokeWidth="3" strokeLinecap="round" />
              </g>

              {/* Water Stream when pouring */}
              {isPouring && (
                <path
                  d="M 130 34 Q 126 62 128 96"
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray="6 4"
                />
              )}

              {/* V60 Glass Dripper */}
              <polygon points="96,74 160,74 138,104 118,104" fill="#1E293B" stroke="#E2E8F0" strokeWidth="2" />
              {/* Coffee Bed inside V60 */}
              <polygon points="108,86 148,86 138,102 118,102" fill="#5C3116" />

              {/* Glass Carafe */}
              <path d="M 104 104 L 152 104 L 164 142 Q 165 148 156 148 L 100 148 Q 91 148 92 142 Z" fill="#0F172A" stroke="#CBD5E1" strokeWidth="2" />
              {/* Amber Brew Level */}
              <clipPath id="carafeClip">
                <path d="M 104 106 L 152 106 L 162 142 Q 163 146 156 146 L 100 146 Q 93 146 94 142 Z" />
              </clipPath>
              <rect
                x="90"
                y={146 - (fillPct / 100) * 40}
                width="78"
                height={(fillPct / 100) * 40 + 4}
                fill="#B45309"
                clipPath="url(#carafeClip)"
              />
            </svg>

            {/* Precision Scale Gauge */}
            <div className="w-full space-y-2">
              <div className="relative h-5 rounded-full bg-white/10 overflow-hidden">
                {/* Sweet Spot Target Zone */}
                <div
                  className="absolute top-0 bottom-0 bg-emerald-400/35 border-x border-emerald-300"
                  style={{
                    left: `${Math.max(0, targetPct - bandWidthPct / 2)}%`,
                    width: `${bandWidthPct}%`,
                  }}
                />
                {/* Live Pour Bar */}
                <div
                  className="h-full bg-gradient-to-r from-[#C6A667] to-[#F59E0B] transition-none"
                  style={{ width: `${fillPct}%` }}
                />
              </div>

              {/* Digital Scale Display */}
              <div className="flex items-center justify-between rounded-xl bg-black/55 border border-white/10 px-4 py-2.5 font-mono tabular-nums">
                <div>
                  <div className="text-[10px] text-white/50">{vi ? 'CÂN ĐIỆN TỬ ROAR' : 'ROAR DIGITAL SCALE'}</div>
                  <div className="text-2xl font-extrabold text-[#F3D79B]">{grams.toFixed(1)} g</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-white/50">{vi ? 'MỤC TIÊU' : 'TARGET'}</div>
                  <div className="text-lg font-bold text-emerald-300">{stage.targetGrams}.0 g</div>
                </div>
              </div>
            </div>

            {phase === 'PLAYING' ? (
              <button
                type="button"
                disabled={hasPouredThisStage && !isPouring}
                onMouseDown={startPour}
                onMouseUp={stopPour}
                onMouseLeave={stopPour}
                onTouchStart={(e) => {
                  e.preventDefault();
                  startPour();
                }}
                onTouchEnd={(e) => {
                  e.preventDefault();
                  stopPour();
                }}
                className={`w-full py-4 rounded-xl font-bold text-sm select-none transition-transform cursor-pointer ${
                  isPouring
                    ? 'bg-amber-500 text-[#111] scale-[0.98] shadow-[0_0_24px_rgba(245,158,11,0.5)]'
                    : 'bg-[#C6A667] hover:bg-[#d8b878] text-[#111]'
                }`}
              >
                {isPouring
                  ? vi
                    ? 'Đang Rót 93°C — Thả Tay Để Dừng!'
                    : 'Pouring 93°C — Release to Stop!'
                  : vi
                    ? 'Nhấn Giữ Để Rót Nước (Hoặc Giữ Phím Space)'
                    : 'Press & Hold to Pour (or Hold Spacebar)'}
              </button>
            ) : (
              stageFeedback && (
                <div className="w-full flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/8 border border-white/15 px-4 py-3">
                  <div>
                    <div
                      className={`text-sm font-bold ${
                        stageFeedback.tier === 'perfect'
                          ? 'text-emerald-300'
                          : stageFeedback.tier === 'good'
                            ? 'text-[#F3D79B]'
                            : 'text-rose-300'
                      }`}
                    >
                      {stageFeedback.label}
                    </div>
                    <div className="text-xs font-mono text-white/75">+{stageFeedback.pts} {vi ? 'điểm' : 'pts'}</div>
                  </div>
                  {stageIdx < POUR_STAGES.length - 1 && (
                    <button
                      type="button"
                      onClick={nextStage}
                      className="px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-xs cursor-pointer"
                    >
                      {vi ? 'Công Thức Tiếp →' : 'Next Recipe →'}
                    </button>
                  )}
                </div>
              )
            )}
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
              {score >= minWin
                ? vi
                  ? 'Bàn Tay Vàng Pour-Over V60!'
                  : 'Golden V60 Pour-Over Hands!'
                : vi
                  ? 'Hoàn Thành 6 Công Thức Rót'
                  : '6-Recipe Brew Complete'}
            </h4>
            <p className="text-lg font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Tổng điểm' : 'Total Score'}: {score} ({vi ? `Mục tiêu ${minWin}đ` : `Target ${minWin}`})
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
              <span>{vi ? 'Rót Lại Từ Đầu' : 'Pour Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
