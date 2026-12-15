import React, { useCallback, useEffect, useState } from 'react';
import { Dices, Gift, Lock, Play, RotateCcw, Sparkles, Trophy, Unlock, Volume2, VolumeX } from 'lucide-react';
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
type CatKey = 'threeKind' | 'fourKind' | 'fullHouse' | 'smallStraight' | 'largeStraight' | 'chance' | 'yatzy';

interface CategorySpec {
  key: CatKey;
  labelVi: string;
  labelEn: string;
  hintVi: string;
  hintEn: string;
  calc: (dice: number[]) => number;
}

function getCounts(dice: number[]): number[] {
  const c = [0, 0, 0, 0, 0, 0, 0];
  dice.forEach((d) => {
    c[d] += 1;
  });
  return c;
}

const CATEGORIES: CategorySpec[] = [
  {
    key: 'threeKind',
    labelVi: 'Bộ Ba Hạt (3-of-a-Kind)',
    labelEn: 'Three of a Kind',
    hintVi: '3 viên giống nhau → Tổng 5 viên',
    hintEn: '3 matching dice → Sum of all 5',
    calc: (d) => (getCounts(d).some((v) => v >= 3) ? d.reduce((a, b) => a + b, 0) : 0),
  },
  {
    key: 'fourKind',
    labelVi: 'Tứ Quý Hạt (4-of-a-Kind)',
    labelEn: 'Four of a Kind',
    hintVi: '4 viên giống nhau → Tổng 5 viên',
    hintEn: '4 matching dice → Sum of all 5',
    calc: (d) => (getCounts(d).some((v) => v >= 4) ? d.reduce((a, b) => a + b, 0) : 0),
  },
  {
    key: 'fullHouse',
    labelVi: 'Cù Lũ Rang (Full House)',
    labelEn: 'Full House',
    hintVi: '3 giống + 2 giống → 25 điểm',
    hintEn: '3 of one + 2 of another → 25 pts',
    calc: (d) => {
      const vals = getCounts(d).filter((v) => v > 0);
      return (vals.includes(3) && vals.includes(2)) || vals.includes(5) ? 25 : 0;
    },
  },
  {
    key: 'smallStraight',
    labelVi: 'Sảnh Nhỏ (4 Liên Tiếp)',
    labelEn: 'Small Straight',
    hintVi: '1-2-3-4 / 2-3-4-5 / 3-4-5-6 → 30đ',
    hintEn: '4 sequential numbers → 30 pts',
    calc: (d) => {
      const s = new Set(d);
      const ok =
        (s.has(1) && s.has(2) && s.has(3) && s.has(4)) ||
        (s.has(2) && s.has(3) && s.has(4) && s.has(5)) ||
        (s.has(3) && s.has(4) && s.has(5) && s.has(6));
      return ok ? 30 : 0;
    },
  },
  {
    key: 'largeStraight',
    labelVi: 'Sảnh Lớn (5 Liên Tiếp)',
    labelEn: 'Large Straight',
    hintVi: '1-2-3-4-5 hoặc 2-3-4-5-6 → 40đ',
    hintEn: '5 sequential numbers → 40 pts',
    calc: (d) => {
      const s = new Set(d);
      const ok = (s.has(1) && s.has(2) && s.has(3) && s.has(4) && s.has(5)) || (s.has(2) && s.has(3) && s.has(4) && s.has(5) && s.has(6));
      return ok ? 40 : 0;
    },
  },
  {
    key: 'chance',
    labelVi: 'Tự Do (Chance)',
    labelEn: 'Chance',
    hintVi: 'Cộng tổng 5 viên bất kỳ',
    hintEn: 'Sum of any 5 dice',
    calc: (d) => d.reduce((a, b) => a + b, 0),
  },
  {
    key: 'yatzy',
    labelVi: 'ROAR YATZY (Ngũ Quý)',
    labelEn: 'ROAR Yatzy (5-of-a-Kind)',
    hintVi: '5 viên giống hệt nhau → 50 điểm!',
    hintEn: 'All 5 identical → 50 pts!',
    calc: (d) => (getCounts(d).some((v) => v === 5) ? 50 : 0),
  },
];

function playDiceTone(freq: number, muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
    window.setTimeout(() => ctx.close().catch(() => {}), 140);
  } catch {}
}

function randomDice(prev: number[], held: boolean[]): number[] {
  return prev.map((v, i) => (held[i] ? v : Math.floor(Math.random() * 6) + 1));
}

export const RoarBeanYatzyGame: React.FC<GameProps> = ({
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

  const [dice, setDice] = useState<number[]>([1, 2, 3, 4, 5]);
  const [held, setHeld] = useState<boolean[]>([false, false, false, false, false]);
  const [rollsLeft, setRollsLeft] = useState(3);
  const [rolling, setRolling] = useState(false);
  const [scores, setScores] = useState<Partial<Record<CatKey, number>>>({});
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const minWin = config?.min_score_to_win ?? 420;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const rawTotal = Object.values(scores).reduce((sum, v) => sum + (v ?? 0), 0);
  const roarScore = rawTotal * 4;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, roarScore);
  const filledCount = Object.keys(scores).length;

  const rollDice = useCallback(
    (curDice: number[], curHeld: boolean[], curRolls: number) => {
      if (curRolls <= 0 || rolling) return;
      setRolling(true);
      playDiceTone(360, muted);
      window.setTimeout(() => playDiceTone(480, muted), 70);
      window.setTimeout(() => {
        setDice(randomDice(curDice, curHeld));
        setRollsLeft(curRolls - 1);
        setRolling(false);
      }, 220);
    },
    [rolling, muted]
  );

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    const initDice = randomDice([1, 2, 3, 4, 5], [false, false, false, false, false]);
    setMode(playMode);
    setDice(initDice);
    setHeld([false, false, false, false, false]);
    setRollsLeft(2);
    setScores({});
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
    playDiceTone(440, muted);
  };

  const toggleHold = useCallback(
    (idx: number) => {
      if (phase !== 'PLAYING' || rolling || rollsLeft === 3) return;
      setHeld((h) => h.map((v, i) => (i === idx ? !v : v)));
      playDiceTone(520, muted);
    },
    [phase, rolling, rollsLeft, muted]
  );

  const selectCategory = (cat: CategorySpec) => {
    if (phase !== 'PLAYING' || rolling || scores[cat.key] !== undefined) return;
    const pts = cat.calc(dice);
    const nextScores = { ...scores, [cat.key]: pts };
    setScores(nextScores);
    playDiceTone(pts > 0 ? 660 : 240, muted);

    if (Object.keys(nextScores).length >= CATEGORIES.length) {
      const finalRoar = Object.values(nextScores).reduce((a, b) => a + (b ?? 0), 0) * 4;
      setPhase('GAME_OVER');
      if (finalRoar >= minWin) {
        setShowFireworks(true);
        window.setTimeout(() => playDiceTone(880, muted), 130);
      }
      onSaveProgress?.({
        currentLevel: 1,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, finalRoar >= minWin ? 2 : 1),
        bestScore: Math.max(savedProgress?.best_score ?? 0, finalRoar),
        incrementPlay: true,
      });
      return;
    }

    // Auto roll fresh turn
    const fresh = randomDice(dice, [false, false, false, false, false]);
    setDice(fresh);
    setHeld([false, false, false, false, false]);
    setRollsLeft(2);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      if (e.code === 'Space') {
        e.preventDefault();
        rollDice(dice, held, rollsLeft);
      } else {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= 5) toggleHold(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, dice, held, rollsLeft, rollDice, toggleHold]);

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
      await onPlayReal(remainingFreeToday <= 0, roarScore);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const renderPips = (val: number) => {
    const map: Record<number, number[]> = {
      1: [4],
      2: [0, 8],
      3: [0, 4, 8],
      4: [0, 2, 6, 8],
      5: [0, 2, 4, 6, 8],
      6: [0, 2, 3, 5, 6, 8],
    };
    const active = new Set(map[val] || []);
    return (
      <div className="grid grid-cols-3 gap-1 w-9 h-9 p-1">
        {Array.from({ length: 9 }).map((_, idx) => (
          <span key={idx} className={`rounded-full ${active.has(idx) ? 'bg-[#1F130B]' : 'bg-transparent'}`} />
        ))}
      </div>
    );
  };

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#0E2419] via-[#133324] to-[#081710] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi ? 'Xúc Xắc Chiến Thuật · 5 Viên & 7 Hạng Mục Ghi Điểm' : 'Strategic Dice Table · 5 Dice & 7 Scoring Combos'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Xúc Xắc Hạt Rang (Coffee Yatzy)' : 'ROAR Coffee Yatzy'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span>
            {vi ? 'Lượt' : 'Turn'}: <strong className="text-[#C6A667]">{filledCount}/{CATEGORIES.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Điểm ROAR' : 'Score'}: <strong className="text-white">{roarScore}</strong>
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
            <Dices className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-lg space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Tung 5 Viên Xúc Xắc Vàng Săn Sảnh Lớn, Cù Lũ & Ngũ Quý ROAR' : 'Roll 5 Golden Dice for Straights, Full House & ROAR Yatzy'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Mỗi lượt được tung tối đa 3 lần — chạm viên xúc xắc (hoặc phím 1–5) để khóa giữ lại, nhấn Space để tung tiếp rồi chọn 1 trong 7 hạng mục ghi điểm. Đạt ${minWin}+ điểm ROAR nhận quà ngay!`
                : `Roll up to 3 times per turn — tap dice (or keys 1–5) to hold keepers, press Space to roll again, then pick 1 of 7 scoring combos. Hit ${minWin}+ ROAR pts to unlock rewards!`}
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
        <div className="flex-1 flex flex-col justify-between gap-4">
          {/* 5 Dice Tray */}
          <div className="rounded-2xl bg-[#0A1C13] border border-[#C6A667]/35 p-4 flex flex-col items-center gap-4">
            <div className="flex flex-wrap items-center justify-center gap-3">
              {dice.map((val, idx) => {
                const isHeld = held[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleHold(idx)}
                    className={`flex flex-col items-center gap-1.5 p-2 rounded-2xl border-2 transition-transform cursor-pointer ${
                      rolling && !isHeld ? 'scale-90 rotate-12 opacity-70' : ''
                    } ${
                      isHeld
                        ? 'bg-[#F3D79B] border-white shadow-[0_0_20px_rgba(243,215,155,0.5)] -translate-y-1'
                        : 'bg-[#FFFDF7] border-[#C6A667]/60 hover:-translate-y-0.5'
                    }`}
                  >
                    {renderPips(val)}
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-[#1F130B]">
                      {isHeld ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 opacity-45" />}
                      <span>{isHeld ? (vi ? 'GIỮ' : 'HOLD') : `[${idx + 1}]`}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={rollsLeft <= 0 || rolling}
              onClick={() => rollDice(dice, held, rollsLeft)}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] disabled:opacity-45 text-[#111] font-bold text-sm cursor-pointer"
            >
              <Dices className="w-4 h-4" />
              <span>
                {rollsLeft > 0
                  ? vi
                    ? `Tung Lại Xúc Xắc (Còn ${rollsLeft} lần · Space)`
                    : `Roll Dice (${rollsLeft} rolls left · Space)`
                  : vi
                    ? 'Hết lượt tung — Chọn 1 dòng bên dưới để chốt điểm!'
                    : 'No rolls left — Pick a category below to score!'}
              </span>
            </button>
          </div>

          {/* 7 Scoring Categories */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CATEGORIES.map((cat) => {
              const locked = scores[cat.key] !== undefined;
              const preview = cat.calc(dice);
              return (
                <button
                  key={cat.key}
                  type="button"
                  disabled={locked || rolling}
                  onClick={() => selectCategory(cat)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                    locked
                      ? 'bg-white/[0.03] border-white/10 opacity-60 cursor-default'
                      : preview > 0
                        ? 'bg-emerald-900/35 hover:bg-emerald-800/50 border-emerald-400/45 cursor-pointer'
                        : 'bg-white/[0.06] hover:bg-white/12 border-white/12 cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{vi ? cat.labelVi : cat.labelEn}</div>
                    <div className="text-[11px] text-white/60 truncate">{vi ? cat.hintVi : cat.hintEn}</div>
                  </div>
                  <div className="font-mono font-extrabold tabular-nums text-sm shrink-0">
                    {locked ? (
                      <span className="text-[#C6A667]">{scores[cat.key]}</span>
                    ) : (
                      <span className={preview > 0 ? 'text-emerald-300' : 'text-white/40'}>+{preview}</span>
                    )}
                  </div>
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
              {roarScore >= minWin ? (vi ? 'Bàn Tay Vàng Xúc Xắc ROAR!' : 'Golden Yatzy Roll!') : vi ? 'Hoàn Thành 7 Lượt Xúc Xắc' : 'Match Complete'}
            </h4>
            <p className="text-sm text-white/80 font-mono tabular-nums">
              {vi ? 'Tổng bảng Yatzy' : 'Yatzy Total'}: {rawTotal} × 4 = <strong className="text-[#C6A667]">{roarScore}đ</strong> ({vi ? `Mục tiêu ${minWin}đ` : `Target ${minWin}`})
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {roarScore >= minWin && !rewardClaimed && (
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
              <span>{vi ? 'Tung Ván Mới' : 'Roll Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
