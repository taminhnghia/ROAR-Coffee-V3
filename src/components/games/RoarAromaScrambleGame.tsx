import React, { useCallback, useEffect, useState } from 'react';
import { Brain, Gift, Lightbulb, Play, RotateCcw, Shuffle, Trophy, Zap } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';
import { gameSound } from './RoarGamesSound';
import { StageClearModal, StageProgressBar } from './StageProgressUI';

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

interface WordEntry {
  word: string;
  clueVi: string;
  clueEn: string;
}

const STAGE_BANKS: Array<{
  nameVi: string;
  nameEn: string;
  words: WordEntry[];
  timeSec: number;
  noteVi: string;
  noteEn: string;
}> = [
  {
    nameVi: 'Tầng 1 · Nốt Hương Cơ Bản',
    nameEn: 'Tier 1 · Core Brew Terms',
    timeSec: 65,
    noteVi: 'Ghép đúng 4 từ khóa cà phê (4–5 chữ cái) trước khi hết giờ',
    noteEn: 'Unscramble 4 foundational coffee terms before time expires',
    words: [
      { word: 'PHIN', clueVi: 'Dụng cụ pha cà phê truyền thống Việt Nam', clueEn: 'Traditional Vietnamese metal dripper' },
      { word: 'ROAR', clueVi: 'Thương hiệu cà phê rang mộc chuẩn bản lĩnh', clueEn: 'Bold highland specialty coffee brand' },
      { word: 'CREMA', clueVi: 'Lớp bọt vàng nâu mịn trên tách Espresso', clueEn: 'Golden foam layer atop espresso' },
      { word: 'LATTE', clueVi: 'Cà phê Espresso kết hợp nhiều sữa tươi đánh bọt', clueEn: 'Espresso paired with velvety steamed milk' },
    ],
  },
  {
    nameVi: 'Tầng 2 · Chế Biến & Vùng Trồng',
    nameEn: 'Tier 2 · Origins & Process',
    timeSec: 70,
    noteVi: '4 từ khóa về vùng trồng & chế biến đặc sản Tây Nguyên',
    noteEn: '4 terms from Vietnamese highland origins & processing',
    words: [
      { word: 'HONEY', clueVi: 'Phương pháp sơ chế giữ lớp chất nhầy ngọt thanh', clueEn: 'Mucilage-retained sweet coffee process' },
      { word: 'DAKLAK', clueVi: 'Thủ phủ cà phê Robusta lừng danh Tây Nguyên', clueEn: 'Famed Robusta capital of Central Highlands' },
      { word: 'CAUDAT', clueVi: 'Vùng trồng Arabica độ cao 1.500m tại Đà Lạt', clueEn: '1,500m high-altitude Arabica region in Da Lat' },
      { word: 'CACAO', clueVi: 'Nốt hương sô-cô-la nguyên chất từ Tây Nguyên', clueEn: 'Pure highland chocolate note & powder' },
    ],
  },
  {
    nameVi: 'Tầng 3 · Quầy Bar Barista',
    nameEn: 'Tier 3 · Barista Vocabulary',
    timeSec: 75,
    noteVi: 'Giải mã 4 thuật ngữ pha chế & hương vị 6–7 chữ cái',
    noteEn: 'Decode 4 barista & tasting words (6–7 letters)',
    words: [
      { word: 'ROBUSTA', clueVi: 'Giống hạt đậm vị, hàm lượng caffeine cao của Việt Nam', clueEn: 'Bold high-caffeine Vietnamese coffee species' },
      { word: 'ARABICA', clueVi: 'Giống hạt thơm hương hoa quả, vị chua thanh tinh tế', clueEn: 'Aromatic floral high-altitude coffee species' },
      { word: 'CARAMEL', clueVi: 'Hương đường thắng ngọt dịu sinh ra khi rang hạt', clueEn: 'Sweet browned-sugar aroma developed in roasting' },
      { word: 'BARISTA', clueVi: 'Nghệ nhân pha chế cà phê chuyên nghiệp tại quầy', clueEn: 'Skilled espresso & specialty brew artist' },
    ],
  },
  {
    nameVi: 'Tầng 4 · Khoa Học Rang Xay',
    nameEn: 'Tier 4 · Roastery Science',
    timeSec: 80,
    noteVi: '4 thuật ngữ chuyên sâu về máy pha & kỹ thuật chiết xuất',
    noteEn: '4 advanced extraction & roastery terms',
    words: [
      { word: 'ESPRESSO', clueVi: 'Cà phê chiết xuất áp suất 9-bar đậm đặc chuẩn Ý', clueEn: '9-bar pressurized concentrated coffee shot' },
      { word: 'COLDBREW', clueVi: 'Cà phê ủ lạnh 14–18 giờ êm dịu, ít chua đắng', clueEn: 'Smooth slow cold-steeped coffee' },
      { word: 'ROASTERY', clueVi: 'Xưởng rang hạt cà phê mộc chuẩn mẻ tươi', clueEn: 'Craft coffee roasting workshop' },
      { word: 'MACCHIATO', clueVi: 'Espresso chấm thêm một lớp bọt sữa béo nhẹ', clueEn: 'Espresso marked with a dollop of milk foam' },
    ],
  },
  {
    nameVi: 'Tầng 5 · Bậc Thầy Q-Grader',
    nameEn: 'Tier 5 · Q-Grader Master',
    timeSec: 85,
    noteVi: 'Chặng cuối chuyên gia · Giải trọn 4 từ khóa đỉnh cao!',
    noteEn: 'Final expert tier · Unscramble all 4 grand coffee words!',
    words: [
      { word: 'MAILLARD', clueVi: 'Phản ứng hóa học tạo hương thơm nâu vàng lúc rang', clueEn: 'Browning reaction building roasted aroma' },
      { word: 'SPECIALTY', clueVi: 'Cà phê đặc sản đạt từ 80 điểm SCA trở lên', clueEn: 'Coffee graded 80+ points under SCA standards' },
      { word: 'POUROVER', clueVi: 'Kỹ thuật rót tay qua phễu lọc giấy V60 trong trẻo', clueEn: 'Manual gooseneck filter brewing method' },
      { word: 'SIGNATURE', clueVi: 'Dòng sản phẩm độc bản thượng hạng của ROAR COFFEE', clueEn: 'Flagship house reserve line of ROAR COFFEE' },
    ],
  },
];

function scrambleWord(word: string): Array<{ id: number; ch: string }> {
  const arr = word.split('').map((ch, idx) => ({ id: idx, ch }));
  for (let attempt = 0; attempt < 10; attempt++) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.map((a) => a.ch).join('') !== word) break;
  }
  return arr;
}

export const RoarAromaScrambleGame: React.FC<GameProps> = ({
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
  const isVi = lang === 'vi';
  const [phase, setPhase] = useState<'idle' | 'playing' | 'stageClear' | 'ended'>('idle');
  const [stage, setStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.current_level || 1)));
  const [maxStage, setMaxStage] = useState<number>(() => Math.max(1, Math.min(5, savedProgress?.max_level || 1)));
  const [wordIdx, setWordIdx] = useState(0);
  const [tiles, setTiles] = useState<Array<{ id: number; ch: string }>>(() => scrambleWord(STAGE_BANKS[0].words[0].word));
  const [pickedIds, setPickedIds] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(STAGE_BANKS[0].timeSec);
  const [hintsLeft, setHintsLeft] = useState(2);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = STAGE_BANKS[Math.min(STAGE_BANKS.length - 1, Math.max(0, stage - 1))];
  const activeEntry = spec.words[Math.min(spec.words.length - 1, wordIdx)];

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(STAGE_BANKS.length, targetStage));
    const st = STAGE_BANKS[clamped - 1];
    setStage(clamped);
    setWordIdx(0);
    setTiles(scrambleWord(st.words[0].word));
    setPickedIds([]);
    setTimeLeft(st.timeSec);
    setHintsLeft(2);
    setWrongFlash(false);
    if (resetScore) setScore(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          const newBest = Math.max(bestScore, score);
          setBestScore(newBest);
          onSaveProgress?.({ currentLevel: stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
          gameSound.catchBad();
          setPhase('ended');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, bestScore, score, stage, maxStage, onSaveProgress]);

  const checkAnswer = (nextPicked: number[]) => {
    const guess = nextPicked.map((id) => tiles.find((t) => t.id === id)?.ch || '').join('');
    if (guess.length < activeEntry.word.length) return;

    if (guess === activeEntry.word) {
      const pts = 110 + activeEntry.word.length * 15 + stage * 20;
      const nextScore = score + pts;
      setScore(nextScore);
      gameSound.coin();

      const nextWordIdx = wordIdx + 1;
      if (nextWordIdx >= spec.words.length) {
        const bonus = timeLeft * 4 + stage * 80;
        const grand = nextScore + bonus;
        setScore(grand);
        setWordIdx(nextWordIdx);
        const nextMax = Math.max(maxStage, Math.min(STAGE_BANKS.length, stage + 1));
        setMaxStage(nextMax);
        const newBest = Math.max(bestScore, grand);
        setBestScore(newBest);
        onSaveProgress?.({
          currentLevel: Math.min(STAGE_BANKS.length, stage + 1),
          maxLevel: nextMax,
          bestScore: newBest,
          incrementPlay: true,
        });
        gameSound.stageClearFanfare(stage);
        setPhase(stage >= STAGE_BANKS.length ? 'ended' : 'stageClear');
      } else {
        setWordIdx(nextWordIdx);
        setTiles(scrambleWord(spec.words[nextWordIdx].word));
        setPickedIds([]);
      }
    } else {
      setWrongFlash(true);
      gameSound.catchBad();
      window.setTimeout(() => {
        setWrongFlash(false);
        setPickedIds([]);
      }, 420);
    }
  };

  const handleTileTap = (tileId: number) => {
    if (phase !== 'playing' || pickedIds.includes(tileId)) return;
    gameSound.tick();
    const next = [...pickedIds, tileId];
    setPickedIds(next);
    checkAnswer(next);
  };

  const handleRemoveSlot = (slotIdx: number) => {
    if (phase !== 'playing') return;
    setPickedIds((prev) => prev.filter((_, i) => i !== slotIdx));
    gameSound.tick();
  };

  const handleUseHint = () => {
    if (phase !== 'playing' || hintsLeft <= 0) return;
    const nextPos = pickedIds.length;
    if (nextPos >= activeEntry.word.length) return;
    const neededChar = activeEntry.word[nextPos];
    const matchTile = tiles.find((t) => t.ch === neededChar && !pickedIds.includes(t.id));
    if (!matchTile) return;
    setHintsLeft((h) => h - 1);
    const next = [...pickedIds, matchTile.id];
    setPickedIds(next);
    gameSound.powerupCollect();
    checkAnswer(next);
  };

  const handleShuffle = () => {
    if (phase !== 'playing') return;
    setTiles((prev) => [...prev].sort(() => Math.random() - 0.5));
    gameSound.tick();
  };

  const handleClaim = async (usePoints: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      const res = await onPlayReal(usePoints, score);
      if (res?.reward) {
        setWonReward(res.reward);
        gameSound.win();
      }
    } finally {
      setClaiming(false);
    }
  };

  const handleDemo = () => {
    if (rewards.length === 0) return;
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1800) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#0d1a26] to-[#060e16] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={wordIdx}
        progressTarget={spec.words.length}
        unitLabel={isVi ? 'từ' : 'words'}
        challengeNote={isVi ? spec.noteVi : spec.noteEn}
        isVi={isVi}
        onSelectStage={phase !== 'playing' ? (n) => startStage(n, true) : undefined}
        disabledSwitch={phase === 'playing'}
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
        <div className="flex items-center gap-3">
          <span className="font-mono font-bold text-amber-300">
            {isVi ? 'Điểm:' : 'Score:'} {score.toLocaleString()}
          </span>
          <span className={`font-mono font-bold ${timeLeft <= 12 ? 'text-rose-400' : 'text-sky-300'}`}>
            ⏱ {timeLeft}s
          </span>
        </div>
        <span className="text-white/60">
          {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
        </span>
      </div>

      <div className="relative mx-auto max-w-[480px] rounded-2xl border border-white/10 bg-[#08131d] p-5 space-y-5 overflow-hidden text-center">
        <div>
          <p className="text-[11px] font-semibold text-sky-300/80">
            {isVi ? `Gợi ý từ #${Math.min(spec.words.length, wordIdx + 1)}/${spec.words.length}` : `Clue #${Math.min(spec.words.length, wordIdx + 1)}/${spec.words.length}`}
          </p>
          <p className="mt-1 text-sm font-bold text-white leading-snug">
            {isVi ? activeEntry.clueVi : activeEntry.clueEn}
          </p>
        </div>

        {/* Answer Slots */}
        <div className="flex flex-wrap justify-center gap-1.5">
          {activeEntry.word.split('').map((_, idx) => {
            const tileId = pickedIds[idx];
            const ch = tileId !== undefined ? tiles.find((t) => t.id === tileId)?.ch : '';
            return (
              <button
                key={idx}
                type="button"
                disabled={!ch || phase !== 'playing'}
                onClick={() => handleRemoveSlot(idx)}
                className={`w-10 h-11 sm:w-11 sm:h-12 rounded-xl border-2 text-lg font-mono font-black flex items-center justify-center transition-all cursor-pointer ${
                  wrongFlash
                    ? 'border-rose-500 bg-rose-500/25 text-rose-200'
                    : ch
                      ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                      : 'border-white/20 bg-white/5 text-white/30'
                }`}
              >
                {ch || '_'}
              </button>
            );
          })}
        </div>

        {/* Scrambled Letter Tiles */}
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {tiles.map((tile) => {
            const used = pickedIds.includes(tile.id);
            return (
              <button
                key={tile.id}
                type="button"
                disabled={used || phase !== 'playing'}
                onClick={() => handleTileTap(tile.id)}
                className={`w-11 h-12 rounded-xl border text-lg font-mono font-black transition-all active:scale-90 cursor-pointer ${
                  used
                    ? 'opacity-20 border-white/10 bg-white/5 text-white/30'
                    : 'border-amber-300/60 bg-gradient-to-b from-[#C6A667] to-[#987537] text-[#1a1104] shadow-md hover:brightness-110'
                }`}
              >
                {tile.ch}
              </button>
            );
          })}
        </div>

        {/* Action Helpers */}
        <div className="flex items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={phase !== 'playing'}
            onClick={handleShuffle}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer disabled:opacity-40"
          >
            <Shuffle className="w-3.5 h-3.5" />
            {isVi ? 'Đảo chữ' : 'Shuffle'}
          </button>
          <button
            type="button"
            disabled={phase !== 'playing' || hintsLeft <= 0}
            onClick={handleUseHint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-400/40 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 text-xs font-semibold cursor-pointer disabled:opacity-40"
          >
            <Lightbulb className="w-3.5 h-3.5" />
            {isVi ? `Mở 1 chữ (${hintsLeft})` : `Hint (${hintsLeft})`}
          </button>
          <button
            type="button"
            disabled={phase !== 'playing' || pickedIds.length === 0}
            onClick={() => setPickedIds([])}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer disabled:opacity-40"
          >
            {isVi ? 'Xóa nhập' : 'Clear'}
          </button>
        </div>

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/78 p-6 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-amber-400 text-[#0b131d] shadow-lg">
              <Brain className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Giải Mã Nốt Hương' : 'ROAR Coffee Anagram Blitz'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Chạm sắp xếp các chữ cái xáo trộn theo gợi ý để giải mã 20 từ khóa cà phê đặc sản qua 5 tầng thử thách!'
                : 'Tap scrambled golden letter tiles using Barista clues to decode 20 specialty coffee words across 5 tiers!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Giải Mã Tầng ${stage}` : `Start Tier ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={timeLeft >= 30 ? 3 : timeLeft >= 15 ? 2 : 1}
            bonusText={`+${timeLeft * 4 + stage * 80} pts`}
            nextPreview={isVi ? STAGE_BANKS[stage]?.nameVi : STAGE_BANKS[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/84 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {timeLeft > 0 ? (isVi ? 'Bậc Thầy Từ Vựng Cà Phê!' : 'Master Coffee Decoder!') : isVi ? 'Hết Thời Gian!' : 'Time Up!'}
            </h3>
            <p className="mt-1 font-mono text-base font-bold text-amber-300">{score.toLocaleString()} pts</p>

            {wonReward ? (
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-200">
                {isVi ? wonReward.label_vi : wonReward.label_en}
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {remainingFreeToday > 0 ? (
                  <button
                    type="button"
                    disabled={claiming}
                    onClick={() => handleClaim(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-[#1a1304] cursor-pointer"
                  >
                    <Gift className="h-4 w-4" />
                    {isVi ? `Nhận thưởng (${remainingFreeToday})` : `Claim Free (${remainingFreeToday})`}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={claiming || userPoints < extraCost}
                    onClick={() => handleClaim(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-black text-[#081a12] disabled:opacity-40 cursor-pointer"
                  >
                    <Zap className="h-4 w-4" />
                    {isVi ? `Đổi ${extraCost} điểm` : `Claim (${extraCost} pts)`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDemo}
                  className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {isVi ? 'Thử quà Demo' : 'Demo'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => startStage(1, true)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/75 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isVi ? 'Chơi lại Tầng 1' : 'Replay Tier 1'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoarAromaScrambleGame;
