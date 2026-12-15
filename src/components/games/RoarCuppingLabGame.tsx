import React, { useCallback, useEffect, useState } from 'react';
import { Check, Coffee, Gift, Play, RotateCcw, Sparkles, Timer, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarCuppingLabGameProps {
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

interface FlavorNote {
  id: string;
  vi: string;
  en: string;
  swatch: string;
}

const FLAVOR_NOTES: FlavorNote[] = [
  { id: 'jasmine', vi: 'Hoa Nhài', en: 'Jasmine', swatch: '#FDE68A' },
  { id: 'citrus', vi: 'Cam Chanh', en: 'Citrus', swatch: '#FB923C' },
  { id: 'honey', vi: 'Mật Ong', en: 'Wild Honey', swatch: '#F59E0B' },
  { id: 'dark_choc', vi: 'Sô-cô-la Đen', en: 'Dark Chocolate', swatch: '#5C3A21' },
  { id: 'hazelnut', vi: 'Hạt Dẻ Rang', en: 'Hazelnut', swatch: '#B45309' },
  { id: 'caramel', vi: 'Caramel Cháy', en: 'Caramel', swatch: '#D97706' },
  { id: 'berry', vi: 'Quả Mọng Đỏ', en: 'Red Berry', swatch: '#E11D48' },
  { id: 'pepper', vi: 'Tiêu Đen Đắk Lắk', en: 'Black Pepper', swatch: '#374151' },
  { id: 'salted_cream', vi: 'Kem Muối Béo', en: 'Salted Cream', swatch: '#E2E8F0' },
];

interface CuppingLot {
  nameVi: string;
  nameEn: string;
  originVi: string;
  originEn: string;
  clueVi: string;
  clueEn: string;
  acidity: number;
  body: number;
  sweetness: number;
  roast: number;
  notes: [string, string, string];
}

const CUPPING_LOTS: CuppingLot[] = [
  {
    nameVi: 'Arabica Cầu Đất Washed 1.650m',
    nameEn: 'Cau Dat Washed Arabica 1,650m',
    originVi: 'Đà Lạt · Rang Sáng',
    originEn: 'Da Lat · Light Roast',
    clueVi: 'Hương hoa trắng thanh tao, vị chua sáng dịu như vỏ cam chín cùng hậu ngọt mật ong rừng.',
    clueEn: 'Delicate white floral perfume, bright citrus sparkle, and lingering wild honey finish.',
    acidity: 88,
    body: 58,
    sweetness: 84,
    roast: 32,
    notes: ['jasmine', 'citrus', 'honey'],
  },
  {
    nameVi: 'Fine Robusta Đắk Lắk Honey',
    nameEn: 'Dak Lak Fine Robusta Honey',
    originVi: 'Buôn Ma Thuột · Rang Vừa Đậm',
    originEn: 'Buon Ma Thuot · Medium-Dark',
    clueVi: 'Thể chất dày sánh mịn, đậm vị ca cao đắng quyện hạt dẻ nướng và chút cay nồng tiêu Tây Nguyên.',
    clueEn: 'Syrupy dense body with dark cocoa depth, toasted hazelnut, and subtle highland black pepper spice.',
    acidity: 34,
    body: 94,
    sweetness: 72,
    roast: 74,
    notes: ['dark_choc', 'hazelnut', 'pepper'],
  },
  {
    nameVi: 'Culi Reserve Natural Lot #08',
    nameEn: 'Peaberry Reserve Natural #08',
    originVi: 'Lâm Đồng · Rang Vừa',
    originEn: 'Lam Dong · Medium Roast',
    clueVi: 'Phơi nguyên trái tạo mùi quả mọng chín đỏ bùng nổ, nền đường caramel ngọt sâu và sô-cô-la đen.',
    clueEn: 'Natural sun-dried red berry jamminess layered over rich burnt caramel and dark chocolate.',
    acidity: 70,
    body: 82,
    sweetness: 92,
    roast: 56,
    notes: ['berry', 'caramel', 'dark_choc'],
  },
  {
    nameVi: 'Phin Kem Muối Di Sản Huế',
    nameEn: 'Hue Heritage Salted Phin',
    originVi: 'Signature Blend · Rang Đậm',
    originEn: 'Signature Blend · Dark Roast',
    clueVi: 'Nền cà phê phin sô-cô-la caramel đậm đà cân bằng hoàn hảo bởi lớp kem muối béo mặn nhẹ.',
    clueEn: 'Bold chocolate-caramel phin base balanced by velvety salted cream.',
    acidity: 25,
    body: 96,
    sweetness: 88,
    roast: 82,
    notes: ['salted_cream', 'caramel', 'dark_choc'],
  },
  {
    nameVi: 'Moka Hoàng Hôn Cầu Đất',
    nameEn: 'Cau Dat Sunset Moka',
    originVi: 'Single Estate · Rang Vừa Sáng',
    originEn: 'Single Estate · Medium-Light',
    clueVi: 'Quý phái với hương hoa nhài, hậu quả mọng đỏ thanh thoát và vị ngọt mật ong kéo dài.',
    clueEn: 'Noble floral jasmine aroma paired with bright red berry notes and silky wild honey sweetness.',
    acidity: 84,
    body: 66,
    sweetness: 90,
    roast: 44,
    notes: ['jasmine', 'berry', 'honey'],
  },
];

export const RoarCuppingLabGame: React.FC<RoarCuppingLabGameProps> = ({
  lang,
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
  const [phase, setPhase] = useState<'TITLE_MENU' | 'PLAYING' | 'GAME_OVER'>('TITLE_MENU');
  const [lotIdx, setLotIdx] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [timeLeft, setTimeLeft] = useState(65);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<'correct' | 'partial' | null>(null);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);

  const currentLot = CUPPING_LOTS[lotIdx];

  const finishGame = useCallback(
    (finalScore: number, reachedLot: number) => {
      setPhase('GAME_OVER');
      const nextBest = Math.max(bestScore, finalScore);
      setBestScore(nextBest);
      onSaveProgress?.({
        currentLevel: reachedLot + 1,
        maxLevel: Math.max(savedProgress?.max_level || 1, reachedLot + 1),
        bestScore: nextBest,
        incrementPlay: true,
      });
      if (finalScore >= 400) gameSound.playWin?.();
      else gameSound.playClick?.();
    },
    [bestScore, onSaveProgress, savedProgress?.max_level]
  );

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          finishGame(score, lotIdx);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, score, lotIdx, finishGame]);

  const startGame = () => {
    ensureLoudspeakerAudioSession();
    setLotIdx(0);
    setSelected([]);
    setTimeLeft(65);
    setScore(0);
    setStreak(0);
    setFeedback(null);
    setClaimed(false);
    setPhase('PLAYING');
    gameSound.playClick?.();
  };

  const toggleNote = (id: string) => {
    if (phase !== 'PLAYING' || feedback) return;
    gameSound.playClick?.();
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const submitFlight = () => {
    if (selected.length !== 3 || feedback) return;
    const hits = selected.filter((n) => currentLot.notes.includes(n)).length;
    const perfect = hits === 3;
    const nextStreak = perfect ? streak + 1 : 0;
    const gained = hits * 55 + (perfect ? 90 + nextStreak * 25 : 0);
    const nextScore = score + gained;
    setScore(nextScore);
    setStreak(nextStreak);
    setFeedback(perfect ? 'correct' : 'partial');
    if (perfect) gameSound.playWin?.();
    else gameSound.playClick?.();

    window.setTimeout(() => {
      setFeedback(null);
      setSelected([]);
      if (lotIdx + 1 >= CUPPING_LOTS.length) {
        finishGame(nextScore + timeLeft * 4, CUPPING_LOTS.length - 1);
      } else {
        setLotIdx((i) => i + 1);
      }
    }, 850);
  };

  const handleClaim = async (useExtra = false) => {
    if (claiming || claimed) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(useExtra, Math.max(120, score));
      setClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#131C18] text-[#F8F5EF] border border-[#C6A667]/30 overflow-hidden relative">
      {phase === 'GAME_OVER' && score >= 420 && <FireworksOverlay active />}

      {/* HUD */}
      <div className="px-4 py-3 bg-[#0C1410] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-serif font-bold text-sm text-[#E6C987]">
            {isVi ? 'ROAR Cupping Master · Phòng Thử Nếm' : 'ROAR Q-Grader Cupping Lab'}
          </span>
          <span className="text-white/65 tabular-nums">
            {isVi ? `Mẻ ${lotIdx + 1}/${CUPPING_LOTS.length}` : `Lot ${lotIdx + 1}/${CUPPING_LOTS.length}`}
          </span>
        </div>
        <div className="flex items-center gap-4 font-mono tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Timer className="w-3.5 h-3.5 text-[#E6C987]" /> {timeLeft}s
          </span>
          <span className="text-[#E6C987] font-bold">{score} pts</span>
        </div>
      </div>

      {phase === 'TITLE_MENU' ? (
        <div className="p-6 sm:p-8 text-center space-y-5 max-w-lg mx-auto">
          <Coffee className="w-11 h-11 text-[#E6C987] mx-auto" />
          <div className="space-y-1.5">
            <h3 className="font-serif text-2xl font-bold">
              {isVi ? 'Thử Nếm 5 Mẻ Cà Phê Đặc Sản ROAR' : 'Cup & Decode 5 Specialty ROAR Lots'}
            </h3>
            <p className="text-xs text-white/75 leading-relaxed">
              {isVi
                ? 'Đọc biểu đồ cảm quan (Độ chua, Thể chất, Độ ngọt, Mức rang) và mô tả hương để chọn đúng 3 nốt hương vị trên bánh xe Flavor Wheel cho từng mẻ rang.'
                : 'Read the sensory telemetry (Acidity, Body, Sweetness, Roast) and aroma description to pick the 3 matching tasting notes on the Flavor Wheel.'}
            </p>
          </div>
          <button
            type="button"
            onClick={startGame}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#006936] text-white text-sm font-bold cursor-pointer"
          >
            <Play className="w-4 h-4 text-[#E6C987]" />
            <span>{isVi ? 'Bắt Đầu Thử Nếm (Q-Grader)' : 'Start Cupping Session'}</span>
          </button>
        </div>
      ) : phase === 'PLAYING' ? (
        <div className="p-4 sm:p-6 space-y-5">
          {/* Mystery Lot Sensory Card */}
          <div className="rounded-xl bg-[#0C1410] border border-[#C6A667]/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] text-[#E6C987] font-semibold">
                  {isVi ? currentLot.originVi : currentLot.originEn}
                </p>
                <h4 className="font-serif text-lg font-bold">
                  {isVi ? currentLot.nameVi : currentLot.nameEn}
                </h4>
              </div>
              {streak > 0 && (
                <span className="font-mono text-xs font-bold text-emerald-400">
                  Streak ×{streak}
                </span>
              )}
            </div>
            <p className="text-xs text-white/85 leading-relaxed">
              “{isVi ? currentLot.clueVi : currentLot.clueEn}”
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              {[
                { label: isVi ? 'Độ chua' : 'Acidity', val: currentLot.acidity },
                { label: isVi ? 'Thể chất' : 'Body', val: currentLot.body },
                { label: isVi ? 'Độ ngọt' : 'Sweetness', val: currentLot.sweetness },
                { label: isVi ? 'Mức rang' : 'Roast', val: currentLot.roast },
              ].map((m) => (
                <div key={m.label} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="opacity-70">{m.label}</span>
                    <span className="font-mono tabular-nums text-[#E6C987]">{m.val}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-[#C6A667] rounded-full" style={{ width: `${m.val}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 9-Note Flavor Wheel Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="opacity-80">
                {isVi ? 'Chọn đúng 3 nốt hương vị của mẻ này:' : 'Select 3 matching flavor notes:'}
              </span>
              <span className="font-mono font-bold text-[#E6C987] tabular-nums">{selected.length} / 3</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FLAVOR_NOTES.map((note) => {
                const isPicked = selected.includes(note.id);
                const isCorrectAnswer = feedback !== null && currentLot.notes.includes(note.id);
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => toggleNote(note.id)}
                    className={`px-3 py-3 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                      isCorrectAnswer
                        ? 'bg-emerald-600/30 border-emerald-400 text-white'
                        : isPicked
                          ? 'bg-[#C6A667] text-[#141414] border-[#E6C987]'
                          : 'bg-white/[0.04] border-white/10 hover:border-[#C6A667]/50'
                    }`}
                  >
                    <span className="w-3 h-3 rounded-full shrink-0 border border-black/20" style={{ backgroundColor: note.swatch }} />
                    <span className="truncate">{isVi ? note.vi : note.en}</span>
                    {isPicked && <Check className="w-3.5 h-3.5 ml-auto shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs">
              {feedback === 'correct' && (
                <span className="text-emerald-400 font-bold">{isVi ? 'Chuẩn xác 3/3! Vị giác Q-Grader!' : 'Perfect 3/3 Q-Grader palate!'}</span>
              )}
              {feedback === 'partial' && (
                <span className="text-amber-300 font-bold">{isVi ? 'Gần đúng! Xem các ô viền xanh lục.' : 'Close! Green highlights show exact notes.'}</span>
              )}
            </p>
            <button
              type="button"
              disabled={selected.length !== 3 || feedback !== null}
              onClick={submitFlight}
              className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006936] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              {isVi ? 'Chấm Điểm Mẻ Này' : 'Score This Cup'}
            </button>
          </div>
        </div>
      ) : (
        <div className="p-6 text-center space-y-4">
          <Trophy className="w-10 h-10 text-[#E6C987] mx-auto" />
          <h4 className="font-serif text-2xl font-bold">
            {isVi ? 'Hoàn Thành Phiên Thử Nếm ROAR!' : 'Cupping Session Complete!'}
          </h4>
          <p className="font-mono text-lg font-bold text-[#E6C987] tabular-nums">
            {score} pts · {isVi ? `Kỷ lục: ${bestScore}` : `Best: ${bestScore}`}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!claimed && (
              <button
                type="button"
                disabled={claiming}
                onClick={() => handleClaim(remainingFreeToday <= 0)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] text-[#141414] text-xs font-bold cursor-pointer"
              >
                <Gift className="w-3.5 h-3.5" />
                {remainingFreeToday > 0
                  ? isVi ? 'Nhận Quà ROAR Miễn Phí' : 'Claim Free Reward'
                  : isVi ? `Đổi 20 điểm nhận quà (${userPoints})` : 'Use 20 pts to Claim'}
              </button>
            )}
            <button
              type="button"
              onClick={() => rewards.length > 0 && onDemoResult(rewards[Math.floor(Math.random() * rewards.length)])}
              className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-xl bg-white/10 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" /> {isVi ? 'Thử Quà Demo' : 'Demo Prize'}
            </button>
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00552B] text-white text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> {isVi ? 'Thử Nếm Lại' : 'Play Again'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
