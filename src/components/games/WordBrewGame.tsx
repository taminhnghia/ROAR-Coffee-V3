import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Delete,
  Flame,
  Gift,
  Lightbulb,
  Music,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';

interface WordBrewGameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; stateJson?: any }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

interface WordEntry {
  word: string; // 5 uppercase ASCII letters
  displayVi: string;
  clueVi: string;
  clueEn: string;
  factVi: string;
  factEn: string;
}

const COFFEE_WORD_BANK: WordEntry[] = [
  {
    word: 'CREMA',
    displayVi: 'CREMA',
    clueVi: 'Lớp bọt vàng nâu mịn trên mặt ly Espresso chuẩn',
    clueEn: 'Velvety golden foam layer crowning a fresh Espresso shot',
    factVi: 'Crema dày và màu hổ phách là dấu hiệu của hạt rang mới & chiết xuất chuẩn áp suất 9 bar.',
    factEn: 'Thick amber crema signals freshly roasted beans extracted at proper 9-bar pressure.',
  },
  {
    word: 'LATTE',
    displayVi: 'LATTE',
    clueVi: 'Thức uống Espresso kết hợp nhiều sữa tươi đánh bọt mịn',
    clueEn: 'Silky espresso beverage topped with steamed microfoam milk',
    factVi: 'Tỷ lệ vàng của Latte thường là 1 phần Espresso, 3 phần sữa nóng và lớp bọt mỏng nghệ thuật.',
    factEn: 'Classic Latte balances 1 part espresso with steamed milk and a thin microfoam art layer.',
  },
  {
    word: 'ROAST',
    displayVi: 'ROAST',
    clueVi: 'Công đoạn rang hạt quyết định 80% hương vị tách cà phê',
    clueEn: 'Thermal transformation turning green beans into aromatic coffee',
    factVi: 'Từ Light đến Dark Roast, mỗi bậc nhiệt độ mở khóa tầng hương hoa, caramel hay socola khác nhau.',
    factEn: 'From Light to Dark, each roast curve unlocks distinct floral, caramel, or dark cocoa notes.',
  },
  {
    word: 'AROMA',
    displayVi: 'AROMA',
    clueVi: 'Hương thơm quyến rũ lan tỏa ngay khi châm nước nóng vào phin',
    clueEn: 'Captivating fragrance released the moment hot water meets coffee',
    factVi: 'Cà phê rang mộc chứa hơn 800 hợp chất hương thơm tự nhiên, nhiều hơn cả rượu vang đỏ.',
    factEn: 'Freshly roasted coffee holds over 800 volatile aromatic compounds—more than fine wine.',
  },
  {
    word: 'MOCHA',
    displayVi: 'MOCHA',
    clueVi: 'Sự hòa quyện ngọt ngào giữa Espresso và Socola nóng',
    clueEn: 'Rich marriage of dark Espresso and velvety chocolate',
    factVi: 'Tên gọi Mocha bắt nguồn từ cảng biển Al-Mokha (Yemen) — cửa ngõ giao thương cà phê đầu tiên.',
    factEn: 'Named after the historic port of Mokha, where chocolate-toned beans first shipped globally.',
  },
  {
    word: 'BLEND',
    displayVi: 'BLEND',
    clueVi: 'Nghệ thuật phối trộn Robusta & Arabica tạo gu cân bằng',
    clueEn: 'Artful combination of Robusta & Arabica origins for balance',
    factVi: 'Phối trộn Robusta Cư M\'gar với Arabica Cầu Đất tạo nên hậu vị dày dặn và hương thơm thanh lịch.',
    factEn: 'Blending Cu M\'gar Robusta with Cau Dat Arabica yields rich body and bright aromatics.',
  },
  {
    word: 'BLOOM',
    displayVi: 'BLOOM',
    clueVi: 'Bước ủ nở bột cà phê 30 giây đầu tiên để thoát khí CO2',
    clueEn: 'First 30-second hot-water pre-infusion releasing trapped CO2',
    factVi: 'Ủ Bloom đúng chuẩn giúp nước thấm đều vào bột cà phê, tránh vị chát và làm ngọt hậu vị.',
    factEn: 'A proper bloom degasses fresh grounds so extraction runs evenly and tastes sweeter.',
  },
  {
    word: 'GRIND',
    displayVi: 'GRIND',
    clueVi: 'Độ mịn khi xay hạt (mịn cho máy, vừa cho Phin, thô cho Cold Brew)',
    clueEn: 'Particle size adjustment tailored for Espresso, Phin, or Cold Brew',
    factVi: 'Cỡ xay đồng đều quyết định tốc độ nhỏ giọt của Phin và hạn chế cặn đắng trong tách.',
    factEn: 'Uniform grind size governs drip cadence and prevents bitter over-extraction.',
  },
  {
    word: 'BAZAN',
    displayVi: 'BAZAN (Đất Đỏ)',
    clueVi: 'Loại đất đỏ trù phú ở Đắk Lắk nuôi dưỡng hạt Robusta ROAR',
    clueEn: 'Volcanic red basalt soil in Dak Lak nourishing ROAR Robusta',
    factVi: 'Đất đỏ Bazan Tây Nguyên giàu khoáng chất và tơi xốp, cho trái cà phê chín mọng đậm vị.',
    factEn: 'Mineral-rich volcanic basalt in Vietnam\'s Central Highlands produces bold, full-bodied beans.',
  },
  {
    word: 'CAPHE',
    displayVi: 'CÀ PHÊ',
    clueVi: 'Thức uống tỉnh táo không thể thiếu mỗi sáng của người Việt',
    clueEn: 'Vietnam\'s beloved morning ritual written without accents',
    factVi: 'Việt Nam là quốc gia xuất khẩu Robusta hàng đầu thế giới với văn hóa Phin độc bản.',
    factEn: 'Vietnam leads global Robusta cultivation and is renowned for its iconic Phin brewing culture.',
  },
  {
    word: 'SUADA',
    displayVi: 'SỮA ĐÁ',
    clueVi: 'Bộ đôi huyền thoại kết hợp cùng cà phê phin Việt Nam',
    clueEn: 'Iced condensed milk companion to Vietnamese Phin coffee',
    factVi: 'Cà phê Sữa Đá Việt Nam nhiều lần được báo chí quốc tế vinh danh top thức uống ngon nhất thế giới.',
    factEn: 'Vietnamese Iced Milk Coffee (Ca Phe Sua Da) consistently ranks among the world\'s best brews.',
  },
  {
    word: 'HONEY',
    displayVi: 'HONEY',
    clueVi: 'Phương pháp sơ chế giữ lớp chất nhầy giúp hạt ngọt như mật ong',
    clueEn: 'Processing method retaining mucilage for natural honey sweetness',
    factVi: 'Robusta Honey Process của ROAR có vị ngọt hậu mượt mà và ít gắt hơn sơ chế khô truyền thống.',
    factEn: 'Honey-processed Robusta develops syrupy sweetness and cleaner balance than natural lots.',
  },
  {
    word: 'COCOA',
    displayVi: 'COCOA',
    clueVi: 'Nốt hương socola đậm đặc trưng trong dòng rang mộc Cư M\'gar',
    clueEn: 'Signature dark chocolate tasting note in Cu M\'gar roasted beans',
    factVi: 'Khi rang ở ngưỡng Medium-Dark, đường tự nhiên trong hạt caramel hóa tạo nốt hương Cocoa rõ nét.',
    factEn: 'Caramelization during Medium-Dark roasting unlocks unmistakable dark cocoa notes.',
  },
  {
    word: 'BEANS',
    displayVi: 'BEANS',
    clueVi: 'Hạt nhân xanh trước khi đưa vào trống rang',
    clueEn: 'Coffee seeds roasted to craft every cup',
    factVi: 'Hạt cà phê thực chất là nhân bên trong quả cà phê chín đỏ mọng như trái anh đào.',
    factEn: 'Coffee beans are actually the paired seeds nestled inside ripe red coffee cherries.',
  },
  {
    word: 'BANME',
    displayVi: 'BAN MÊ',
    clueVi: 'Tên gọi thân thương của thủ phủ cà phê Buôn Ma Thuột',
    clueEn: 'Affectionate name for Buon Ma Thuot, Vietnam\'s coffee capital',
    factVi: 'Cao nguyên Buôn Ma Thuột với khí hậu nắng gió đặc trưng là cái nôi của những hạt Robusta hảo hạng.',
    factEn: 'Sun-drenched Buon Ma Thuot sits at the heart of Vietnam\'s finest Robusta highlands.',
  },
  {
    word: 'STEAM',
    displayVi: 'STEAM',
    clueVi: 'Đánh nóng và tạo xoáy sữa bằng vòi hơi áp suất máy Espresso',
    clueEn: 'Pressurized vapor wand action that creates silky microfoam',
    factVi: 'Nhiệt độ đánh sữa lý tưởng là 60–65°C để vị ngọt lactose trong sữa đạt đỉnh.',
    factEn: 'Steaming milk to 60–65°C maximizes natural lactose sweetness without scalding.',
  },
];

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'DEL'],
];

type LetterState = 'correct' | 'present' | 'absent' | 'empty';

const MAX_GUESSES = 6;
const WORD_LEN = 5;
const GUEST_STORAGE_KEY = 'roar_wordbrew_state_v1';

function getTodaySeedIndex(): number {
  const now = new Date();
  const days = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  return ((days % COFFEE_WORD_BANK.length) + COFFEE_WORD_BANK.length) % COFFEE_WORD_BANK.length;
}

function evaluateGuess(guess: string, answer: string): LetterState[] {
  const res: LetterState[] = new Array(WORD_LEN).fill('absent');
  const remaining: Record<string, number> = {};
  for (let i = 0; i < WORD_LEN; i++) {
    if (guess[i] === answer[i]) {
      res[i] = 'correct';
    } else {
      remaining[answer[i]] = (remaining[answer[i]] || 0) + 1;
    }
  }
  for (let i = 0; i < WORD_LEN; i++) {
    if (res[i] === 'correct') continue;
    const ch = guess[i];
    if (remaining[ch] && remaining[ch] > 0) {
      res[i] = 'present';
      remaining[ch] -= 1;
    }
  }
  return res;
}

export const WordBrewGame: React.FC<WordBrewGameProps> = ({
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
  const isEn = lang === 'en';
  const minScore = Number(config?.min_score_to_win || 120);
  const extraCost = Number(config?.extra_play_cost_points || 15);

  const dailyIdx = useMemo(() => getTodaySeedIndex(), []);
  const [mode, setMode] = useState<'daily' | 'practice'>('daily');
  const [wordIdx, setWordIdx] = useState<number>(dailyIdx);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [hintRevealedIdx, setHintRevealedIdx] = useState<number | null>(null);
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState<number>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(GUEST_STORAGE_KEY) || '{}');
      return Number(raw.streak || 0);
    } catch {
      return 0;
    }
  });
  const [bestScore, setBestScore] = useState<number>(() => {
    const remote = Number(savedProgress?.best_score || 0);
    try {
      const raw = JSON.parse(localStorage.getItem(GUEST_STORAGE_KEY) || '{}');
      return Math.max(remote, Number(raw.best || 0));
    } catch {
      return remote;
    }
  });
  const [copiedGrid, setCopiedGrid] = useState(false);
  const [shakeRow, setShakeRow] = useState(false);
  const [muted, setMuted] = useState(gameSound.muted);
  const [lofiOn, setLofiOn] = useState(gameSound.lofiActive);
  const [submitting, setSubmitting] = useState(false);
  const [claimedThisRun, setClaimedThisRun] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const entry = COFFEE_WORD_BANK[wordIdx % COFFEE_WORD_BANK.length];

  const letterStates = useMemo(() => {
    const map: Record<string, LetterState> = {};
    const rank: Record<LetterState, number> = { empty: 0, absent: 1, present: 2, correct: 3 };
    for (const g of guesses) {
      const ev = evaluateGuess(g, entry.word);
      for (let i = 0; i < WORD_LEN; i++) {
        const ch = g[i];
        if (!map[ch] || rank[ev[i]] > rank[map[ch]]) {
          map[ch] = ev[i];
        }
      }
    }
    return map;
  }, [guesses, entry.word]);

  const resetPuzzle = useCallback((nextMode: 'daily' | 'practice', customIdx?: number) => {
    setMode(nextMode);
    setWordIdx(
      customIdx !== undefined
        ? customIdx
        : nextMode === 'daily'
        ? dailyIdx
        : Math.floor(Math.random() * COFFEE_WORD_BANK.length)
    );
    setGuesses([]);
    setCurrentInput('');
    setHintRevealedIdx(null);
    setStatus('playing');
    setScore(0);
    setClaimedThisRun(false);
    setShowFireworks(false);
    setCopiedGrid(false);
    gameSound.tick();
  }, [dailyIdx]);

  const handleSubmitGuess = useCallback(() => {
    if (status !== 'playing') return;
    if (currentInput.length < WORD_LEN) {
      setShakeRow(true);
      gameSound.wordWrong();
      setTimeout(() => setShakeRow(false), 380);
      return;
    }

    const nextGuesses = [...guesses, currentInput];
    setGuesses(nextGuesses);
    setCurrentInput('');

    if (currentInput === entry.word) {
      const basePtsByAttempt = [300, 260, 220, 185, 155, 130];
      const hintPenalty = hintRevealedIdx !== null ? 20 : 0;
      const nextStreak = streak + 1;
      const earned = Math.max(120, (basePtsByAttempt[nextGuesses.length - 1] || 130) - hintPenalty + Math.min(nextStreak, 5) * 10);
      setScore(earned);
      setStreak(nextStreak);
      setStatus('won');
      const nextBest = Math.max(bestScore, earned);
      setBestScore(nextBest);
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ streak: nextStreak, best: nextBest }));
      } catch {
        // ignore
      }
      onSaveProgress?.({
        currentLevel: nextStreak,
        maxLevel: Math.max(savedProgress?.max_level || 1, nextStreak),
        bestScore: nextBest,
      });
      setShowFireworks(true);
      gameSound.victoryFanfare();
    } else if (nextGuesses.length >= MAX_GUESSES) {
      setStatus('lost');
      setStreak(0);
      try {
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify({ streak: 0, best: bestScore }));
      } catch {
        // ignore
      }
      gameSound.gameOver();
    } else {
      gameSound.match();
    }
  }, [status, currentInput, guesses, entry.word, hintRevealedIdx, streak, bestScore, onSaveProgress, savedProgress?.max_level]);

  const handleKeyPress = useCallback(
    (key: string) => {
      if (status !== 'playing') return;
      if (key === 'ENTER') {
        handleSubmitGuess();
      } else if (key === 'DEL' || key === 'BACKSPACE') {
        if (currentInput.length > 0) {
          setCurrentInput((prev) => prev.slice(0, -1));
          gameSound.wordKey();
        }
      } else if (/^[A-Z]$/.test(key) && currentInput.length < WORD_LEN) {
        setCurrentInput((prev) => prev + key);
        gameSound.wordKey();
      }
    },
    [status, handleSubmitGuess, currentInput.length]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (status !== 'playing') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleKeyPress('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyPress('DEL');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        handleKeyPress(e.key.toUpperCase());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [status, handleKeyPress]);

  const handleUseHint = () => {
    if (status !== 'playing' || hintRevealedIdx !== null) return;
    // Find first letter not yet guessed correctly in its slot
    for (let i = 0; i < WORD_LEN; i++) {
      const alreadyFound = guesses.some((g) => g[i] === entry.word[i]);
      if (!alreadyFound) {
        setHintRevealedIdx(i);
        gameSound.hintChime();
        return;
      }
    }
    setHintRevealedIdx(0);
    gameSound.hintChime();
  };

  const handleCopyEmojiGrid = () => {
    const gridLines = guesses.map((g) =>
      evaluateGuess(g, entry.word)
        .map((st) => (st === 'correct' ? '🟩' : st === 'present' ? '🟨' : '⬛'))
        .join('')
    );
    const header = isEn
      ? `☕ ROAR Word Brew (${mode === 'daily' ? 'Daily' : 'Practice'}) ${status === 'won' ? `${guesses.length}/${MAX_GUESSES}` : 'X/6'} · Streak ${streak}`
      : `☕ ROAR Word Brew (${mode === 'daily' ? 'Từ Hôm Nay' : 'Luyện Tập'}) ${status === 'won' ? `${guesses.length}/${MAX_GUESSES}` : 'X/6'} · Chuỗi ${streak}`;
    const shareText = `${header}\n${gridLines.join('\n')}\n${window.location.origin}/play/word-brew`;
    navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopiedGrid(true);
    setTimeout(() => setCopiedGrid(false), 2200);
  };

  const handleClaimReward = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setSubmitting(true);
    try {
      const res = await onPlayReal(useExtra, score);
      if (res?.won) setClaimedThisRun(true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoPlay = () => {
    if (rewards.length === 0) return;
    onDemoResult(rewards[Math.floor(Math.random() * rewards.length)]);
  };

  const reachedTarget = status === 'won' && score >= minScore;

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#071A11] via-[#0B2217] to-[#050E0A] text-white border border-[#C6A667]/25 shadow-xl">
      <FireworksOverlay active={showFireworks} onDone={() => setShowFireworks(false)} />

      {/* Top HUD */}
      <div className="px-4 py-3 border-b border-white/10 bg-black/35 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <AdaptiveLogo className="h-6 w-auto" />
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#C6A667]">
              Word Brew · {mode === 'daily' ? (isEn ? 'Daily Word' : 'Ô Chữ Hôm Nay') : (isEn ? 'Practice' : 'Luyện Tập')}
            </div>
            <div className="text-[11px] text-white/70 inline-flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                <Flame className="w-3 h-3" /> Streak {streak}
              </span>
              <span>· {isEn ? `Best ${bestScore}` : `Kỷ lục ${bestScore}`}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => resetPuzzle('daily', dailyIdx)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
              mode === 'daily' ? 'bg-[#C6A667] text-[#111]' : 'bg-white/10 text-white/80 hover:bg-white/20'
            }`}
          >
            {isEn ? 'Daily' : 'Hôm nay'}
          </button>
          <button
            type="button"
            onClick={() => resetPuzzle('practice', (wordIdx + 1 + Math.floor(Math.random() * 5)) % COFFEE_WORD_BANK.length)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
              mode === 'practice' ? 'bg-[#C6A667] text-[#111]' : 'bg-white/10 text-white/80 hover:bg-white/20'
            }`}
          >
            {isEn ? 'New Word' : 'Từ mới'}
          </button>
          <button
            type="button"
            onClick={() => setLofiOn(gameSound.toggleLofi())}
            className={`p-1.5 rounded-lg border cursor-pointer ${
              lofiOn ? 'bg-[#C6A667] text-[#111] border-[#C6A667]' : 'bg-white/10 text-white border-white/15'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              gameSound.muted = !muted;
              setMuted(gameSound.muted);
            }}
            className="p-1.5 rounded-lg bg-white/10 border border-white/15 text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Word Grid + Clue */}
      <div className="p-4 sm:p-5 max-w-[460px] mx-auto space-y-4">
        {/* Coffee Clue Banner */}
        <div className="p-3 rounded-xl bg-white/6 border border-[#C6A667]/25 flex items-start justify-between gap-2.5">
          <div className="text-xs leading-relaxed">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#C6A667] block mb-0.5">
              {isEn ? 'Coffee Clue (5 Letters)' : 'Gợi ý Từ Khóa Cà Phê (5 Chữ Không Dấu)'}
            </span>
            <span className="text-white/90 font-medium">{isEn ? entry.clueEn : entry.clueVi}</span>
            {hintRevealedIdx !== null && (
              <span className="block mt-1 text-emerald-300 font-bold text-[11px]">
                💡 {isEn ? `Position #${hintRevealedIdx + 1} is "${entry.word[hintRevealedIdx]}"` : `Chữ cái ở ô số ${hintRevealedIdx + 1} là "${entry.word[hintRevealedIdx]}"`}
              </span>
            )}
          </div>
          {status === 'playing' && hintRevealedIdx === null && (
            <button
              type="button"
              onClick={handleUseHint}
              className="px-2.5 py-1.5 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/35 border border-[#C6A667]/40 text-[#FDE68A] text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5" />
              <span>{isEn ? 'Hint' : 'Mở 1 chữ'}</span>
            </button>
          )}
        </div>

        {/* 6x5 Wordle Grid */}
        <div className="space-y-2 flex flex-col items-center">
          {Array.from({ length: MAX_GUESSES }).map((_, rowIdx) => {
            const isPast = rowIdx < guesses.length;
            const isCurrent = rowIdx === guesses.length && status === 'playing';
            const word = isPast ? guesses[rowIdx] : isCurrent ? currentInput : '';
            const evals = isPast ? evaluateGuess(word, entry.word) : null;

            return (
              <div
                key={rowIdx}
                className={`grid grid-cols-5 gap-2 ${isCurrent && shakeRow ? 'animate-pulse' : ''}`}
              >
                {Array.from({ length: WORD_LEN }).map((__, colIdx) => {
                  const ch = word[colIdx] || '';
                  const st: LetterState = evals ? evals[colIdx] : 'empty';
                  const tileCls =
                    st === 'correct'
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : st === 'present'
                      ? 'bg-[#C6A667] border-[#FDE68A] text-[#111111]'
                      : st === 'absent'
                      ? 'bg-white/10 border-white/15 text-white/50'
                      : ch
                      ? 'bg-white/12 border-[#C6A667]/70 text-white'
                      : 'bg-black/35 border-white/15 text-white/35';

                  return (
                    <div
                      key={colIdx}
                      className={`w-12 h-12 sm:w-13 sm:h-13 rounded-xl border-2 flex items-center justify-center text-xl font-black tracking-wide transition-all ${tileCls}`}
                    >
                      {ch || (isCurrent && hintRevealedIdx === colIdx ? (
                        <span className="text-emerald-300/45 text-base">{entry.word[colIdx]}</span>
                      ) : '')}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Result & Cultural Fact Box (Inline when Won/Lost so player sees grid!) */}
        {status !== 'playing' && (
          <div className="p-4 rounded-xl bg-black/55 border border-[#C6A667]/40 space-y-3 text-center">
            <div className="flex items-center justify-center gap-2">
              {status === 'won' ? (
                <Trophy className="w-6 h-6 text-[#FDE047]" />
              ) : (
                <Sparkles className="w-6 h-6 text-[#C6A667]" />
              )}
              <div className="text-base font-black text-white">
                {status === 'won'
                  ? isEn ? `Solved in ${guesses.length}/6! (+${score} pts)` : `Giải mã chuẩn trong ${guesses.length}/6 lượt! (+${score}đ)`
                  : isEn ? `Answer: ${entry.word}` : `Đáp án: ${entry.displayVi} (${entry.word})`}
              </div>
            </div>
            <p className="text-xs text-white/80 leading-relaxed">
              {isEn ? entry.factEn : entry.factVi}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {reachedTarget && !claimedThisRun && (
                isSignedIn ? (
                  remainingFreeToday > 0 ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleClaimReward(false)}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#071A11] font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      <span>
                        {submitting
                          ? isEn ? 'Claiming...' : 'Đang nhận...'
                          : isEn ? `Claim Free Gift (${remainingFreeToday})` : `Nhận Quà Miễn Phí (${remainingFreeToday})`}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting || userPoints < extraCost}
                      onClick={() => handleClaimReward(true)}
                      className="px-4 py-2 rounded-xl bg-[#C6A667] text-[#111111] font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Coins className="w-4 h-4" />
                      <span>{isEn ? `Use ${extraCost} pts` : `Đổi ${extraCost}đ Nhận Quà`}</span>
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={onRequireLogin}
                    className="px-4 py-2 rounded-xl bg-[#C6A667] text-[#111111] font-extrabold text-xs cursor-pointer"
                  >
                    {isEn ? 'Sign In to Claim Gift' : 'Đăng Nhập Nhận Quà'}
                  </button>
                )
              )}

              {reachedTarget && !claimedThisRun && (
                <button
                  type="button"
                  onClick={handleDemoPlay}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                >
                  {isEn ? 'Preview Gift' : 'Xem Thử Quà'}
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyEmojiGrid}
                className="px-3.5 py-2 rounded-xl bg-[#00552B] hover:bg-[#006e37] border border-[#C6A667]/40 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedGrid ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Share2 className="w-3.5 h-3.5 text-[#C6A667]" />}
                <span>{copiedGrid ? (isEn ? 'Copied Grid!' : 'Đã chép ô màu!') : (isEn ? 'Share Grid' : 'Khoe Ô Màu')}</span>
              </button>

              <button
                type="button"
                onClick={() => resetPuzzle('practice', (wordIdx + 1) % COFFEE_WORD_BANK.length)}
                className="px-3.5 py-2 rounded-xl bg-white text-[#111111] font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isEn ? 'Next Word' : 'Chơi Từ Tiếp'}</span>
              </button>
            </div>
          </div>
        )}

        {/* On-Screen QWERTY Keyboard (Touch-friendly) */}
        <div className="space-y-1.5 pt-1 select-none">
          {KEYBOARD_ROWS.map((row, rIdx) => (
            <div key={rIdx} className="flex justify-center gap-1">
              {row.map((key) => {
                const st = letterStates[key];
                const isAction = key === 'ENTER' || key === 'DEL';
                const keyCls =
                  st === 'correct'
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : st === 'present'
                    ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]'
                    : st === 'absent'
                    ? 'bg-white/5 text-white/35 border-white/10'
                    : isAction
                    ? 'bg-[#00552B] text-[#FDE68A] border-[#C6A667]/40'
                    : 'bg-white/12 text-white border-white/15 hover:bg-white/20';

                return (
                  <button
                    key={key}
                    type="button"
                    disabled={status !== 'playing'}
                    onClick={() => handleKeyPress(key)}
                    className={`h-11 rounded-lg border font-bold text-xs flex items-center justify-center transition active:scale-95 cursor-pointer disabled:opacity-45 ${
                      isAction ? 'px-2.5 sm:px-3.5 text-[11px]' : 'flex-1 max-w-[38px]'
                    } ${keyCls}`}
                  >
                    {key === 'DEL' ? <Delete className="w-4 h-4" /> : key === 'ENTER' ? (isEn ? 'GO' : 'GỬI') : key}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
