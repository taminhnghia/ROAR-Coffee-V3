import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Coffee, Eye, Flame, Gift, Leaf, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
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

type Phase = 'TITLE_MENU' | 'WATCHING' | 'INPUT' | 'GAME_OVER';

interface AromaPad {
  id: number;
  code: string;
  keyHint: string;
  labelVi: string;
  labelEn: string;
  noteVi: string;
  noteEn: string;
  freq: number;
  idleCls: string;
  litCls: string;
}

const AROMA_PADS: AromaPad[] = [
  {
    id: 0,
    code: 'ESPRESSO',
    keyHint: '1',
    labelVi: 'Espresso Đậm',
    labelEn: 'Bold Espresso',
    noteVi: 'Sô-cô-la Đen',
    noteEn: 'Dark Cocoa',
    freq: 392.0, // G4
    idleCls: 'bg-[#3B2314]/85 border-[#A16207]/50 text-[#F8E7C8]',
    litCls: 'bg-[#D97706] border-[#FEF3C7] text-white scale-[1.03] shadow-[0_0_28px_rgba(217,119,6,0.75)]',
  },
  {
    id: 1,
    code: 'ARABICA',
    keyHint: '2',
    labelVi: 'Arabica Cầu Đất',
    labelEn: 'Cau Dat Arabica',
    noteVi: 'Hoa Cam & Đào',
    noteEn: 'Citrus Blossom',
    freq: 523.25, // C5
    idleCls: 'bg-[#064E3B]/85 border-[#34D399]/40 text-[#D1FAE5]',
    litCls: 'bg-[#10B981] border-[#ECFDF5] text-[#022C22] scale-[1.03] shadow-[0_0_28px_rgba(16,185,129,0.75)]',
  },
  {
    id: 2,
    code: 'CARAMEL',
    keyHint: '3',
    labelVi: 'Kem Muối Caramel',
    labelEn: 'Salted Caramel',
    noteVi: 'Bơ Nâu & Muối Biển',
    noteEn: 'Brown Butter',
    freq: 587.33, // D5
    idleCls: 'bg-[#78350F]/85 border-[#FBBF24]/45 text-[#FEF3C7]',
    litCls: 'bg-[#F59E0B] border-white text-[#1C1207] scale-[1.03] shadow-[0_0_28px_rgba(245,158,11,0.78)]',
  },
  {
    id: 3,
    code: 'BERRY',
    keyHint: '4',
    labelVi: 'Honey Quả Mọng',
    labelEn: 'Berry Honey',
    noteVi: 'Mật Ong Rừng',
    noteEn: 'Wild Berry Honey',
    freq: 659.25, // E5
    idleCls: 'bg-[#4C1D3D]/85 border-[#F472B6]/45 text-[#FCE7F3]',
    litCls: 'bg-[#EC4899] border-white text-white scale-[1.03] shadow-[0_0_28px_rgba(236,72,153,0.75)]',
  },
];

function playPadTone(freq: number, duration = 0.22, muted = false, wave: OscillatorType = 'sine') {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    window.setTimeout(() => ctx.close().catch(() => {}), (duration + 0.08) * 1000);
  } catch {}
}

export const RoarSimonBrewGame: React.FC<GameProps> = ({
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

  const [sequence, setSequence] = useState<number[]>([]);
  const [inputIndex, setInputIndex] = useState(0);
  const [litPad, setLitPad] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [replaysLeft, setReplaysLeft] = useState(1);
  const [statusMsg, setStatusMsg] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const timersRef = useRef<number[]>([]);
  const minWin = config?.min_score_to_win ?? 300;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const playSequence = useCallback(
    (seq: number[]) => {
      clearTimers();
      setPhase('WATCHING');
      setInputIndex(0);
      setStatusMsg(vi ? `Ghi nhớ chuỗi ${seq.length} nốt hương...` : `Watch the ${seq.length}-note aroma sequence...`);
      const stepMs = Math.max(360, 620 - seq.length * 22);
      const litMs = Math.max(220, stepMs - 140);

      seq.forEach((padId, idx) => {
        const startT = 420 + idx * stepMs;
        timersRef.current.push(
          window.setTimeout(() => {
            setLitPad(padId);
            playPadTone(AROMA_PADS[padId].freq, litMs / 1000, muted, 'triangle');
          }, startT)
        );
        timersRef.current.push(
          window.setTimeout(() => {
            setLitPad(null);
          }, startT + litMs)
        );
      });

      timersRef.current.push(
        window.setTimeout(() => {
          setLitPad(null);
          setPhase('INPUT');
          setStatusMsg(vi ? 'Lặp lại chính xác chuỗi hương vừa nghe!' : 'Repeat the aroma sequence!');
        }, 480 + seq.length * stepMs)
      );
    },
    [clearTimers, muted, vi]
  );

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    clearTimers();
    const firstSeq = [Math.floor(Math.random() * 4), Math.floor(Math.random() * 4)];
    setMode(playMode);
    setSequence(firstSeq);
    setRound(1);
    setScore(0);
    setReplaysLeft(1);
    setRewardClaimed(false);
    setShowFireworks(false);
    playSequence(firstSeq);
  };

  const endGame = useCallback(
    (finalScore: number, reachedRound: number, reason: string) => {
      clearTimers();
      setPhase('GAME_OVER');
      setStatusMsg(reason);
      if (finalScore >= minWin) {
        setShowFireworks(true);
        playPadTone(659, 0.16, muted, 'triangle');
        window.setTimeout(() => playPadTone(880, 0.25, muted, 'triangle'), 140);
      } else {
        playPadTone(185, 0.28, muted, 'sawtooth');
      }
      onSaveProgress?.({
        currentLevel: reachedRound,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, reachedRound),
        bestScore: Math.max(savedProgress?.best_score ?? 0, finalScore),
        incrementPlay: true,
      });
    },
    [clearTimers, minWin, muted, onSaveProgress, savedProgress]
  );

  const handlePadPress = useCallback(
    (padId: number) => {
      if (phase !== 'INPUT') return;
      setLitPad(padId);
      playPadTone(AROMA_PADS[padId].freq, 0.18, muted, 'triangle');
      timersRef.current.push(window.setTimeout(() => setLitPad(null), 170));

      const expected = sequence[inputIndex];
      if (padId !== expected) {
        endGame(
          score,
          round,
          vi
            ? `Nhầm nốt ở vòng ${round}! Đúng phải là "${AROMA_PADS[expected].labelVi}".`
            : `Wrong note on Round ${round}! Expected "${AROMA_PADS[expected].labelEn}".`
        );
        return;
      }

      const nextIdx = inputIndex + 1;
      const stepBonus = 20 + round * 5;
      const nextScore = score + stepBonus;
      setScore(nextScore);
      setInputIndex(nextIdx);

      if (nextIdx >= sequence.length) {
        const roundClearBonus = 50 + round * 25;
        const clearedScore = nextScore + roundClearBonus;
        setScore(clearedScore);

        if (round >= 10) {
          endGame(
            clearedScore + 200,
            round,
            vi ? 'Xuất sắc! Bạn đã chinh phục trọn vẹn 10 vòng Khứu Giác Bậc Thầy!' : 'Master Q-Grader! Cleared all 10 aroma rounds!'
          );
          return;
        }

        const nextRound = round + 1;
        const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
        setRound(nextRound);
        setSequence(nextSeq);
        setPhase('WATCHING');
        setStatusMsg(vi ? `Chuẩn vị! Sang vòng ${nextRound} (+${roundClearBonus}đ)...` : `Perfect! Entering Round ${nextRound} (+${roundClearBonus} pts)...`);
        timersRef.current.push(window.setTimeout(() => playSequence(nextSeq), 680));
      }
    },
    [phase, sequence, inputIndex, score, round, muted, endGame, playSequence, vi]
  );

  // Keyboard support 1-4
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'INPUT') return;
      if (e.key === '1' || e.key.toLowerCase() === 'q') handlePadPress(0);
      else if (e.key === '2' || e.key.toLowerCase() === 'w') handlePadPress(1);
      else if (e.key === '3' || e.key.toLowerCase() === 'a') handlePadPress(2);
      else if (e.key === '4' || e.key.toLowerCase() === 's') handlePadPress(3);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handlePadPress]);

  const handleUseReplay = () => {
    if (phase !== 'INPUT' || replaysLeft <= 0) return;
    setReplaysLeft((r) => r - 1);
    playSequence(sequence);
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

  const padIcon = (id: number) => {
    if (id === 0) return <Coffee className="w-6 h-6" />;
    if (id === 1) return <Leaf className="w-6 h-6" />;
    if (id === 2) return <Flame className="w-6 h-6" />;
    return <Sparkles className="w-6 h-6" />;
  };

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#0C1D16] via-[#12281F] to-[#08130E] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[520px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C6A667]">
            {vi ? 'AROMA MEMORY · LUYỆN TRÍ NHỚ ÂM THANH & HƯƠNG VỊ' : 'AROMA SIMON · SENSORY MEMORY'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Chuỗi Hương Vị (Aroma Simon)' : 'ROAR Aroma Simon'}
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Vòng' : 'Round'}: <strong className="text-[#C6A667]">{round}/10</strong>
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Điểm' : 'Score'}: <strong className="text-[#C6A667]">{score}</strong>
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Kỷ lục' : 'Best'}: <strong className="text-emerald-300">{bestScore}</strong>
          </div>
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
          <div className="grid grid-cols-2 gap-2.5 w-36">
            {AROMA_PADS.map((p) => (
              <div
                key={p.id}
                className={`h-14 rounded-xl border flex items-center justify-center ${p.idleCls}`}
              >
                {padIcon(p.id)}
              </div>
            ))}
          </div>
          <div className="max-w-md space-y-1.5">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Ghi Nhớ & Chạm Lại Chuỗi 4 Nốt Hương Cà Phê' : 'Memorize & Replay the 4 Coffee Aroma Chimes'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Mỗi vòng thêm 1 nốt hương phát sáng kèm giai điệu ngũ cung. Chạm (hoặc nhấn phím 1-4) lặp lại chuẩn xác. Đạt ${minWin}+ điểm mở thưởng ROAR!`
                : `Each round adds a new glowing aroma chime. Tap pads (or press keys 1–4) in exact order. Score ${minWin}+ to unlock ROAR rewards!`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame('real')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer shadow-lg"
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
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Chơi Thử Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {(phase === 'WATCHING' || phase === 'INPUT') && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <div className="w-full max-w-md flex items-center justify-between gap-2 text-xs px-1">
            <span className="font-bold text-[#F3D79B]">{statusMsg}</span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-white/75 tabular-nums">
                {inputIndex}/{sequence.length}
              </span>
              {phase === 'INPUT' && replaysLeft > 0 && (
                <button
                  type="button"
                  onClick={handleUseReplay}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/12 hover:bg-white/20 text-white text-[11px] font-semibold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#C6A667]" />
                  <span>{vi ? 'Xem lại (1)' : 'Replay (1)'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="w-full max-w-md grid grid-cols-2 gap-3 sm:gap-4">
            {AROMA_PADS.map((pad) => {
              const isLit = litPad === pad.id;
              return (
                <button
                  key={pad.id}
                  type="button"
                  disabled={phase !== 'INPUT'}
                  onClick={() => handlePadPress(pad.id)}
                  className={`min-h-[124px] sm:min-h-[144px] rounded-2xl border-2 p-4 flex flex-col items-center justify-center gap-1.5 transition-all duration-150 ${
                    isLit ? pad.litCls : pad.idleCls
                  } ${phase === 'INPUT' ? 'cursor-pointer active:scale-95 hover:brightness-110' : 'cursor-default'}`}
                >
                  <div className="flex items-center justify-between w-full text-[10px] font-mono opacity-75">
                    <span>{pad.code}</span>
                    <span>[{pad.keyHint}]</span>
                  </div>
                  <div className="my-1">{padIcon(pad.id)}</div>
                  <span className="text-sm font-bold leading-tight">{vi ? pad.labelVi : pad.labelEn}</span>
                  <span className="text-[11px] opacity-80">{vi ? pad.noteVi : pad.noteEn}</span>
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
              {score >= minWin
                ? vi
                  ? 'Khứu Giác Cà Phê Đỉnh Cao!'
                  : 'Sensory Memory Cleared!'
                : vi
                  ? 'Kết Thúc Phiên Thử Nếm'
                  : 'Tasting Session Ended'}
            </h4>
            <p className="text-sm text-white/80">{statusMsg}</p>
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
              <span>{vi ? 'Chơi Lại Ngay' : 'Play Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
