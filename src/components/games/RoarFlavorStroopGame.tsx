import React, { useCallback, useEffect, useState } from 'react';
import { Brain, Clock, Gift, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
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
type RuleMode = 'INK' | 'WORD';

interface FlavorColor {
  id: number;
  wordVi: string;
  wordEn: string;
  inkNameVi: string;
  inkNameEn: string;
  textColorCls: string;
  swatchCls: string;
  shape: string;
}

const FLAVORS: FlavorColor[] = [
  { id: 0, wordVi: 'MATCHA XANH', wordEn: 'GREEN MATCHA', inkNameVi: 'Xanh Lá', inkNameEn: 'Green', textColorCls: 'text-emerald-400', swatchCls: 'bg-emerald-500', shape: '▲' },
  { id: 1, wordVi: 'CARAMEL VÀNG', wordEn: 'GOLD CARAMEL', inkNameVi: 'Vàng Kem', inkNameEn: 'Amber', textColorCls: 'text-amber-400', swatchCls: 'bg-amber-400', shape: '●' },
  { id: 2, wordVi: 'QUẢ MỌNG ĐỎ', wordEn: 'RED BERRY', inkNameVi: 'Đỏ Mọng', inkNameEn: 'Crimson', textColorCls: 'text-rose-400', swatchCls: 'bg-rose-500', shape: '■' },
  { id: 3, wordVi: 'ĐÁ LẠNH LAM', wordEn: 'ICE BLUE', inkNameVi: 'Xanh Lam', inkNameEn: 'Sky Blue', textColorCls: 'text-sky-400', swatchCls: 'bg-sky-400', shape: '◆' },
];

interface PromptCard {
  wordId: number;
  inkId: number;
  rule: RuleMode;
}

function nextPrompt(roundNum: number): PromptCard {
  const wordId = Math.floor(Math.random() * 4);
  // 80% incongruent Stroop conflict for fun challenge!
  let inkId = Math.floor(Math.random() * 4);
  if (Math.random() < 0.8 && inkId === wordId) {
    inkId = (wordId + 1 + Math.floor(Math.random() * 3)) % 4;
  }
  const rule: RuleMode = roundNum < 3 ? 'INK' : Math.random() < 0.58 ? 'INK' : 'WORD';
  return { wordId, inkId, rule };
}

function playStroopTone(freq: number, muted: boolean, wave: OscillatorType = 'triangle') {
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
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.11);
    window.setTimeout(() => ctx.close().catch(() => {}), 160);
  } catch {}
}

export const RoarFlavorStroopGame: React.FC<GameProps> = ({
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

  const [timeLeft, setTimeLeft] = useState(45);
  const [prompt, setPrompt] = useState<PromptCard>(() => nextPrompt(0));
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hits, setHits] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const minWin = config?.min_score_to_win ?? 450;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    setMode(playMode);
    setTimeLeft(45);
    setPrompt(nextPrompt(0));
    setScore(0);
    setStreak(0);
    setHits(0);
    setFlash(null);
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
  };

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

  // Save progress when game finishes
  useEffect(() => {
    if (phase !== 'GAME_OVER') return;
    if (score >= minWin) {
      setShowFireworks(true);
      playStroopTone(740, muted);
    }
    onSaveProgress?.({
      currentLevel: Math.max(1, Math.floor(hits / 8) + 1),
      maxLevel: Math.max(savedProgress?.max_level ?? 1, Math.floor(hits / 8) + 1),
      bestScore: Math.max(savedProgress?.best_score ?? 0, score),
      incrementPlay: true,
    });
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePick = useCallback(
    (flavorId: number) => {
      if (phase !== 'PLAYING') return;
      const expected = prompt.rule === 'INK' ? prompt.inkId : prompt.wordId;
      if (flavorId === expected) {
        const nextStreak = streak + 1;
        const mult = Math.min(4, 1 + Math.floor(nextStreak / 4));
        const gained = 20 * mult;
        setScore((s) => s + gained);
        setStreak(nextStreak);
        setHits((h) => h + 1);
        setFlash('ok');
        playStroopTone(480 + Math.min(6, nextStreak) * 45, muted);
        setPrompt(nextPrompt(hits + 1));
      } else {
        setStreak(0);
        setTimeLeft((t) => Math.max(1, t - 2));
        setFlash('bad');
        playStroopTone(180, muted, 'sawtooth');
        setPrompt(nextPrompt(hits));
      }
      window.setTimeout(() => setFlash(null), 170);
    },
    [phase, prompt, streak, hits, muted]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4) handlePick(n - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handlePick]);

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

  const wordObj = FLAVORS[prompt.wordId];
  const inkObj = FLAVORS[prompt.inkId];
  const mult = Math.min(4, 1 + Math.floor(streak / 4));

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#111827] via-[#172133] to-[#0B101B] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[520px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi ? 'Phản Xạ Não Bộ · Hiệu Ứng Stroop Sắc Màu 45 Giây' : 'Cognitive Reflex · 45s Aroma Stroop Challenge'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Bẫy Sắc Màu Hương Vị (Aroma Stroop)' : 'ROAR Aroma Stroop'}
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
            Combo: <strong className="text-emerald-300">×{mult}</strong>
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
            <Brain className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-lg space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Đừng Để Mắt Đánh Lừa Não! Đọc Đúng Luật Trong 45 Giây' : 'Beat the Brain Trap! Match Ink vs Word in 45 Seconds'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Mỗi thẻ sẽ yêu cầu chọn theo MÀU MỰC (Ink Color) hoặc theo Ý NGHĨA CHỮ (Word Meaning). Chọn đúng liên tiếp nhân điểm ×4 (nhấn phím 1–4 siêu nhanh). Đạt ${minWin}+ điểm mở quà ROAR!`
                : `Each prompt asks for either the INK COLOR or the WORD MEANING. Build streaks up to ×4 multiplier (keys 1–4 supported). Score ${minWin}+ to claim rewards!`}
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
        <div className="flex-1 flex flex-col items-center justify-center gap-5 max-w-lg w-full mx-auto">
          <div
            className={`w-full rounded-2xl border-2 p-6 text-center space-y-3 transition-colors duration-150 ${
              flash === 'ok'
                ? 'bg-emerald-900/40 border-emerald-400'
                : flash === 'bad'
                  ? 'bg-rose-900/40 border-rose-400'
                  : 'bg-[#0B1220] border-white/15'
            }`}
          >
            <div className="text-xs font-bold tracking-wide text-[#F3D79B]">
              {prompt.rule === 'INK'
                ? vi
                  ? 'LUẬT HIỆN TẠI: CHỌN THEO MÀU MỰC CỦA CHỮ'
                  : 'ACTIVE RULE: PICK THE INK COLOR'
                : vi
                  ? 'LUẬT HIỆN TẠI: CHỌN THEO Ý NGHĨA CỦA TỪ'
                  : 'ACTIVE RULE: PICK THE WRITTEN WORD'}
            </div>
            <div className={`text-3xl sm:text-4xl font-extrabold tracking-tight py-2 ${inkObj.textColorCls}`}>
              {vi ? wordObj.wordVi : wordObj.wordEn}
            </div>
            <div className="text-xs font-mono text-white/60 tabular-nums">
              {vi ? `Chuỗi đúng: ${streak} · Đã giải: ${hits}` : `Streak: ${streak} · Solved: ${hits}`}
            </div>
          </div>

          <div className="w-full grid grid-cols-2 gap-3">
            {FLAVORS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => handlePick(f.id)}
                className="min-h-[68px] px-4 py-3 rounded-xl bg-white/8 hover:bg-white/16 border border-white/15 flex items-center justify-between gap-2 transition-transform active:scale-95 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`w-4 h-4 rounded-sm ${f.swatchCls} shrink-0`} />
                  <div className="text-left">
                    <div className="text-sm font-bold text-white leading-tight">{vi ? f.inkNameVi : f.inkNameEn}</div>
                    <div className="text-[11px] text-white/60">{f.shape} {vi ? f.wordVi.split(' ')[0] : f.wordEn.split(' ')[1]}</div>
                  </div>
                </div>
                <span className="font-mono text-xs text-[#C6A667]">[{f.id + 1}]</span>
              </button>
            ))}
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
              {score >= minWin ? (vi ? 'Phản Xạ Siêu Việt!' : 'Lightning Cognitive Reflex!') : vi ? 'Hết 45 Giây Thử Thách' : '45s Challenge Complete'}
            </h4>
            <p className="text-sm text-white/80 font-mono tabular-nums">
              {vi ? 'Số lần chuẩn xác' : 'Accurate hits'}: {hits} · {vi ? 'Kỷ lục' : 'Best'}: {bestScore}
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
              <span>{vi ? 'Chơi Lại 45s' : 'Play Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
