import React, { useCallback, useEffect, useState } from 'react';
import { Delete, Gift, Lightbulb, Play, RotateCcw, Sparkles, Trophy, Type, Volume2, VolumeX } from 'lucide-react';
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
type LetterState = 'empty' | 'absent' | 'present' | 'correct';

interface WordEntry {
  word: string;
  clueVi: string;
  clueEn: string;
}

const COFFEE_WORDS: WordEntry[] = [
  { word: 'ROAST', clueVi: 'Công đoạn biến hạt xanh thành hạt nâu thơm lừng trong trống nhiệt.', clueEn: 'Turning green coffee seeds into fragrant brown beans.' },
  { word: 'CREMA', clueVi: 'Lớp bọt mịn màu hổ phách nổi trên mặt ly Espresso chuẩn 9-bar.', clueEn: 'Golden-amber foam crowning a fresh 9-bar espresso shot.' },
  { word: 'LATTE', clueVi: 'Thức uống kết hợp Espresso cùng sữa tươi đánh nóng siêu mịn.', clueEn: 'Espresso paired with velvety steamed milk.' },
  { word: 'MOCHA', clueVi: 'Sự hòa quyện giữa cà phê đậm đà và sô-cô-la ngọt ngào.', clueEn: 'Rich chocolate meets bold espresso in one cup.' },
  { word: 'AROMA', clueVi: 'Hương thơm lan tỏa ngay khi vừa mở túi hạt mới rang.', clueEn: 'The captivating fragrance rising from freshly ground coffee.' },
  { word: 'BEANS', clueVi: 'Nguyên liệu cốt lõi được thu hoạch từ cao nguyên Tây Nguyên.', clueEn: 'Roasted seeds harvested from highland coffee cherries.' },
  { word: 'GRIND', clueVi: 'Thao tác xay hạt mịn cho Espresso hoặc thô cho Cold Brew.', clueEn: 'Crushing whole coffee into fine or coarse grounds.' },
  { word: 'BLEND', clueVi: 'Công thức phối trộn hài hòa giữa Arabica và Robusta.', clueEn: 'Artfully combining origins like Arabica and Robusta.' },
  { word: 'STEAM', clueVi: 'Hơi nước áp suất cao dùng để đánh bọt sữa microfoam.', clueEn: 'Pressurized vapor used to texture silky milk microfoam.' },
  { word: 'HONEY', clueVi: 'Phương pháp sơ chế giữ lại lớp chất nhầy ngọt như mật quanh hạt.', clueEn: 'Sweet coffee processing that dries beans in fruit mucilage.' },
  { word: 'CACAO', clueVi: 'Nốt vị sô-cô-la tự nhiên đặc trưng của Fine Robusta Đắk Lắk.', clueEn: 'Deep dark-chocolate tasting note found in Fine Robusta.' },
  { word: 'FROTH', clueVi: 'Lớp bọt sữa bồng bềnh trên mặt ly Cappuccino nóng.', clueEn: 'Airy milk foam spooned atop a hot cappuccino.' },
  { word: 'SYRUP', clueVi: 'Sốt ngọt hương caramel hoặc vani thêm vào món đá xay.', clueEn: 'Sweet caramel or vanilla liquid added to specialty drinks.' },
  { word: 'PRESS', clueVi: 'Dụng cụ pha kiểu Pháp (French ...) dùng pittông ép lưới kim loại.', clueEn: 'French immersion brewer using a metal mesh plunger.' },
  { word: 'SCALE', clueVi: 'Chiếc cân điện tử độ chính xác 0.1g không thể thiếu của Barista.', clueEn: 'Essential 0.1g digital instrument for pour-over precision.' },
  { word: 'BERRY', clueVi: 'Nốt hương quả mọng chua thanh của Arabica Cầu Đất sơ chế Natural.', clueEn: 'Bright fruity tasting note in Natural-processed Arabica.' },
  { word: 'NUTTY', clueVi: 'Hậu vị bùi béo tựa hạt dẻ, hạnh nhân khi rang mức Medium.', clueEn: 'Warm roasted hazelnut and almond flavor profile.' },
  { word: 'SWEET', clueVi: 'Hậu vị ngọt dịu lưu luyến nơi cổ họng sau mỗi ngụm cà phê sạch.', clueEn: 'Pleasant lingering caramel sweetness in a clean cup.' },
];

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const MAX_ROWS = 6;

function evaluateGuess(guess: string, target: string): LetterState[] {
  const result: LetterState[] = Array(5).fill('absent');
  const counts: Record<string, number> = {};
  for (let i = 0; i < 5; i++) {
    if (guess[i] === target[i]) {
      result[i] = 'correct';
    } else {
      counts[target[i]] = (counts[target[i]] || 0) + 1;
    }
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct') continue;
    const ch = guess[i];
    if (counts[ch] > 0) {
      result[i] = 'present';
      counts[ch] -= 1;
    }
  }
  return result;
}

function playKeyTone(freq: number, muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
    window.setTimeout(() => ctx.close().catch(() => {}), 140);
  } catch {}
}

export const RoarCoffeeWordleGame: React.FC<GameProps> = ({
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

  const [entry, setEntry] = useState<WordEntry>(COFFEE_WORDS[0]);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [current, setCurrent] = useState('');
  const [showClue, setShowClue] = useState(false);
  const [revealedLetter, setRevealedLetter] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [won, setWon] = useState(false);
  const [score, setScore] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const minWin = config?.min_score_to_win ?? 380;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    const pick = COFFEE_WORDS[Math.floor(Math.random() * COFFEE_WORDS.length)];
    setMode(playMode);
    setEntry(pick);
    setGuesses([]);
    setCurrent('');
    setShowClue(false);
    setRevealedLetter(null);
    setNotice(vi ? 'Nhập từ tiếng Anh 5 chữ cái về cà phê (VD: ROAST, CREMA, LATTE)...' : 'Enter a 5-letter coffee word (e.g. ROAST, CREMA, LATTE)...');
    setWon(false);
    setScore(0);
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
  };

  const finishRound = useCallback(
    (didWin: boolean, attemptsUsed: number, usedHint: boolean) => {
      const pts = didWin ? Math.max(minWin, 700 - (attemptsUsed - 1) * 55 - (usedHint ? 40 : 0)) : 120;
      setWon(didWin);
      setScore(pts);
      setPhase('GAME_OVER');
      if (didWin) {
        setShowFireworks(true);
        playKeyTone(659, muted);
        window.setTimeout(() => playKeyTone(880, muted), 120);
      } else {
        playKeyTone(200, muted);
      }
      onSaveProgress?.({
        currentLevel: didWin ? (savedProgress?.current_level ?? 1) + 1 : savedProgress?.current_level ?? 1,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, didWin ? (savedProgress?.current_level ?? 1) + 1 : 1),
        bestScore: Math.max(savedProgress?.best_score ?? 0, pts),
        incrementPlay: true,
      });
    },
    [minWin, muted, onSaveProgress, savedProgress]
  );

  const handleKey = useCallback(
    (key: string) => {
      if (phase !== 'PLAYING') return;
      if (key === 'BACK' || key === 'BACKSPACE') {
        setCurrent((c) => c.slice(0, -1));
        playKeyTone(280, muted);
        return;
      }
      if (key === 'ENTER') {
        if (current.length < 5) {
          setNotice(vi ? 'Cần đủ 5 chữ cái trước khi gửi!' : 'Need all 5 letters before submitting!');
          playKeyTone(200, muted);
          return;
        }
        const nextGuesses = [...guesses, current];
        setGuesses(nextGuesses);
        setCurrent('');
        if (current === entry.word) {
          setNotice(vi ? `CHÍNH XÁC! Từ bí mật là ${entry.word}!` : `EXACT MATCH! The word was ${entry.word}!`);
          finishRound(true, nextGuesses.length, Boolean(revealedLetter));
        } else if (nextGuesses.length >= MAX_ROWS) {
          setNotice(vi ? `Hết 6 lượt! Đáp án là ${entry.word}.` : `Out of tries! The answer was ${entry.word}.`);
          finishRound(false, nextGuesses.length, Boolean(revealedLetter));
        } else {
          playKeyTone(460, muted);
          setNotice(vi ? `Còn ${MAX_ROWS - nextGuesses.length} lượt đoán.` : `${MAX_ROWS - nextGuesses.length} tries remaining.`);
        }
        return;
      }
      if (/^[A-Z]$/.test(key) && current.length < 5) {
        setCurrent((c) => c + key);
        playKeyTone(380, muted);
      }
    },
    [phase, current, guesses, entry.word, revealedLetter, muted, vi, finishRound]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toUpperCase();
      if (k === 'ENTER' || k === 'BACKSPACE' || /^[A-Z]$/.test(k)) {
        e.preventDefault();
        handleKey(k);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleKey]);

  const handleRevealLetter = () => {
    if (revealedLetter || phase !== 'PLAYING') return;
    const idx = Math.floor(Math.random() * 5);
    setRevealedLetter(`${idx + 1}: "${entry.word[idx]}"`);
    playKeyTone(600, muted);
  };

  // Compute keyboard best status per letter
  const keyStatus: Record<string, LetterState> = {};
  const priority: Record<LetterState, number> = { empty: 0, absent: 1, present: 2, correct: 3 };
  guesses.forEach((g) => {
    const states = evaluateGuess(g, entry.word);
    for (let i = 0; i < 5; i++) {
      const ch = g[i];
      if (priority[states[i]] > priority[keyStatus[ch] || 'empty']) {
        keyStatus[ch] = states[i];
      }
    }
  });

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
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#14171A] via-[#1C2126] to-[#0D1013] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi ? 'Giải Đố Từ Vựng · 6 Lượt Đoán Từ Cà Phê 5 Chữ' : 'Word Deduction · 6-Try 5-Letter Coffee Wordle'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Đoán Từ Cà Phê (Coffee Wordle)' : 'ROAR Coffee Wordle'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span>
            {vi ? 'Lượt' : 'Try'}: <strong className="text-[#C6A667]">{guesses.length}/{MAX_ROWS}</strong>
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
            <Type className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-lg space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Giải Mã Từ Khóa Cà Phê 5 Chữ Cái Trong 6 Lượt' : 'Crack the 5-Letter Coffee Word Within 6 Guesses'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? 'Ô Xanh (✓) là đúng chữ & đúng vị trí · Ô Vàng (↔) là đúng chữ nhưng sai vị trí · Ô Xám (×) là chữ không có. Có sẵn nút Gợi Ý Nghĩa Tiếng Việt cho bạn!'
                : 'Emerald (✓) = right spot · Amber (↔) = in word, wrong spot · Slate (×) = not in word. Includes a Barista Clue toggle anytime!'}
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
        <div className="flex-1 flex flex-col items-center justify-between gap-3">
          <div className="w-full max-w-md flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#F3D79B] font-medium">{notice}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowClue((s) => !s)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/35 border border-[#C6A667]/40 text-[#F3D79B] font-semibold cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>{vi ? 'Gợi ý nghĩa' : 'Clue'}</span>
              </button>
              <button
                type="button"
                disabled={Boolean(revealedLetter)}
                onClick={handleRevealLetter}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white font-semibold cursor-pointer"
              >
                <span>{revealedLetter ? `Ô ${revealedLetter}` : vi ? 'Mở 1 chữ' : 'Reveal 1'}</span>
              </button>
            </div>
          </div>

          {showClue && (
            <div className="w-full max-w-md rounded-xl bg-[#C6A667]/12 border border-[#C6A667]/35 px-3.5 py-2 text-xs text-[#F3D79B]">
              {vi ? entry.clueVi : entry.clueEn}
            </div>
          )}

          {/* 6x5 Wordle Grid */}
          <div className="grid grid-rows-6 gap-1.5 w-full max-w-[290px]">
            {Array.from({ length: MAX_ROWS }).map((_, rIdx) => {
              const submitted = rIdx < guesses.length;
              const isCurrent = rIdx === guesses.length;
              const word = submitted ? guesses[rIdx] : isCurrent ? current : '';
              const states = submitted ? evaluateGuess(word, entry.word) : Array<LetterState>(5).fill('empty');

              return (
                <div key={rIdx} className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: 5 }).map((__, cIdx) => {
                    const ch = word[cIdx] || '';
                    const st = states[cIdx];
                    let cls = 'bg-white/[0.04] border-white/15 text-white';
                    let mark = '';
                    if (st === 'correct') {
                      cls = 'bg-emerald-600 border-emerald-400 text-white';
                      mark = '✓';
                    } else if (st === 'present') {
                      cls = 'bg-amber-600 border-amber-300 text-white';
                      mark = '↔';
                    } else if (st === 'absent') {
                      cls = 'bg-slate-700/80 border-slate-600 text-white/65';
                      mark = '×';
                    } else if (ch) {
                      cls = 'bg-white/12 border-[#C6A667]/70 text-white';
                    }

                    return (
                      <div
                        key={cIdx}
                        className={`relative h-11 sm:h-12 rounded-lg border-2 flex items-center justify-center font-mono font-extrabold text-lg select-none ${cls}`}
                      >
                        {ch}
                        {mark && <span className="absolute top-0.5 right-1 text-[9px] opacity-80">{mark}</span>}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* On-screen QWERTY Keyboard */}
          <div className="w-full max-w-md space-y-1.5 pt-1">
            {KEY_ROWS.map((row, idx) => (
              <div key={idx} className="flex items-center justify-center gap-1">
                {row.map((k) => {
                  const st = keyStatus[k];
                  let bg = 'bg-white/12 hover:bg-white/22 text-white';
                  if (st === 'correct') bg = 'bg-emerald-600 text-white';
                  else if (st === 'present') bg = 'bg-amber-600 text-white';
                  else if (st === 'absent') bg = 'bg-slate-800 text-white/40';
                  const isWide = k === 'ENTER' || k === 'BACK';

                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleKey(k)}
                      className={`h-10 rounded-lg font-mono font-bold text-xs cursor-pointer active:scale-95 transition-transform flex items-center justify-center ${bg} ${
                        isWide ? 'px-2.5 sm:px-3.5 text-[11px]' : 'flex-1 min-w-[26px]'
                      }`}
                    >
                      {k === 'BACK' ? <Delete className="w-4 h-4" /> : k}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            <Trophy className="w-7 h-7 text-[#C6A667]" />
          </div>
          <div className="space-y-1 max-w-md">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {won ? (vi ? `Xuất Sắc! Đáp Án Là "${entry.word}"` : `Solved! "${entry.word}"`) : vi ? `Từ Bí Mật Là "${entry.word}"` : `The Word Was "${entry.word}"`}
            </h4>
            <p className="text-xs sm:text-sm text-white/80">{vi ? entry.clueVi : entry.clueEn}</p>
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
              <span>{vi ? 'Đoán Từ Mới' : 'New Word'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
