import React, { useCallback, useState } from 'react';
import { Gift, Package, Play, RotateCcw, Trophy, Zap } from 'lucide-react';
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

const ITEMS = [
  { id: 'robusta', emoji: '🫘', label: 'Robusta', bg: 'bg-amber-900/90 border-amber-500/60' },
  { id: 'phin', emoji: '☕', label: 'Phin', bg: 'bg-emerald-900/90 border-emerald-500/60' },
  { id: 'matcha', emoji: '🍵', label: 'Matcha', bg: 'bg-lime-900/90 border-lime-400/60' },
  { id: 'croissant', emoji: '🥐', label: 'Bánh', bg: 'bg-orange-900/90 border-orange-400/60' },
  { id: 'cacao', emoji: '🍫', label: 'Cacao', bg: 'bg-rose-900/90 border-rose-400/60' },
  { id: 'milk', emoji: '🥛', label: 'Sữa', bg: 'bg-sky-900/90 border-sky-400/60' },
  { id: 'honey', emoji: '🍯', label: 'Honey', bg: 'bg-yellow-900/90 border-yellow-400/60' },
  { id: 'cookie', emoji: '🍪', label: 'Cookie', bg: 'bg-purple-900/90 border-purple-400/60' },
];

interface StageSpec {
  nameVi: string;
  nameEn: string;
  itemTypes: number;
  shelves: number;
  maxMoves: number;
  noteVi: string;
  noteEn: string;
}

const STAGES: StageSpec[] = [
  { nameVi: 'Kệ Nhỏ Khai Trương', nameEn: 'Opening Shelf', itemTypes: 4, shelves: 6, maxMoves: 22, noteVi: 'Chạm chuyển món giữa các kệ · Gom 3 món giống nhau trên 1 kệ để dọn!', noteEn: 'Move items across shelves · Match 3 identical items on one shelf to clear!' },
  { nameVi: 'Tủ Trưng Bày Quầy Bar', nameEn: 'Barista Display Case', itemTypes: 5, shelves: 7, maxMoves: 28, noteVi: '5 dòng sản phẩm · Tận dụng 2 kệ trống để xoay tua nhanh', noteEn: '5 product lines · Use empty shelves strategically' },
  { nameVi: 'Kho Rang Tây Nguyên', nameEn: 'Highland Roastery Rack', itemTypes: 6, shelves: 8, maxMoves: 34, noteVi: '6 dòng sản phẩm · Dọn liên tiếp nhận Combo x2!', noteEn: '6 product lines · Consecutive shelf clears boost combos!' },
  { nameVi: 'Siêu Thị ROAR Signature', nameEn: 'ROAR Flagship Showcase', itemTypes: 7, shelves: 9, maxMoves: 40, noteVi: '7 loại sản phẩm · Quy hoạch kệ trống thông minh', noteEn: '7 item types · Smart space management needed' },
  { nameVi: 'Tổng Kho Hoàng Kim', nameEn: 'Imperial Grand Vault', itemTypes: 8, shelves: 10, maxMoves: 48, noteVi: 'Trọn bộ 8 dòng sản phẩm · Quét sạch tủ kệ lập kỷ lục!', noteEn: 'All 8 product lines · Clear every shelf to win big!' },
];

type Shelf = (string | null)[];

function generateShelves(itemTypes: number, shelfCount: number): Shelf[] {
  const pool: string[] = [];
  for (let i = 0; i < itemTypes; i++) {
    pool.push(ITEMS[i].id, ITEMS[i].id, ITEMS[i].id);
  }
  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const shelves: Shelf[] = Array.from({ length: shelfCount }, () => [null, null, null]);
  // Fill non-empty shelves leaving at least 2 shelves partially/fully open, ensuring no pre-solved shelf
  let ptr = 0;
  for (let s = 0; s < shelfCount - 1 && ptr < pool.length; s++) {
    for (let slot = 0; slot < 3 && ptr < pool.length; slot++) {
      if (s === shelfCount - 2 && slot >= 1) break;
      shelves[s][slot] = pool[ptr++];
    }
  }
  // Put any leftover items in open slots
  for (let s = 0; s < shelfCount && ptr < pool.length; s++) {
    for (let slot = 0; slot < 3 && ptr < pool.length; slot++) {
      if (shelves[s][slot] === null) shelves[s][slot] = pool[ptr++];
    }
  }
  // Break any accidental triple on start
  for (let s = 0; s < shelfCount; s++) {
    const [a, b, c] = shelves[s];
    if (a && a === b && b === c) {
      const other = shelves.findIndex((sh, idx) => idx !== s && sh[0] && sh[0] !== a);
      if (other >= 0) {
        const tmp = shelves[s][2];
        shelves[s][2] = shelves[other][0];
        shelves[other][0] = tmp;
      }
    }
  }
  return shelves;
}

export const RoarShelfSortGame: React.FC<GameProps> = ({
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
  const [shelves, setShelves] = useState<Shelf[]>(() => generateShelves(STAGES[0].itemTypes, STAGES[0].shelves));
  const [selected, setSelected] = useState<{ shelfIdx: number; slotIdx: number } | null>(null);
  const [clearedTriples, setClearedTriples] = useState(0);
  const [movesLeft, setMovesLeft] = useState(STAGES[0].maxMoves);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(savedProgress?.best_score || 0);
  const [claiming, setClaiming] = useState(false);
  const [wonReward, setWonReward] = useState<GameRewardRecord | null>(null);

  const extraCost = config?.extra_play_cost_points || 15;
  const spec = STAGES[Math.min(STAGES.length - 1, Math.max(0, stage - 1))];

  const startStage = useCallback((targetStage: number, resetScore = false) => {
    const clamped = Math.max(1, Math.min(STAGES.length, targetStage));
    const st = STAGES[clamped - 1];
    setStage(clamped);
    setShelves(generateShelves(st.itemTypes, st.shelves));
    setSelected(null);
    setClearedTriples(0);
    setMovesLeft(st.maxMoves);
    setCombo(0);
    if (resetScore) setScore(0);
    setWonReward(null);
    setPhase('playing');
    gameSound.tick();
  }, []);

  const handleSlotTap = (shelfIdx: number, slotIdx: number) => {
    if (phase !== 'playing') return;
    const item = shelves[shelfIdx][slotIdx];

    if (!selected) {
      if (item) {
        setSelected({ shelfIdx, slotIdx });
        gameSound.tick();
      }
      return;
    }

    if (selected.shelfIdx === shelfIdx && selected.slotIdx === slotIdx) {
      setSelected(null);
      return;
    }

    // If tapping another filled item, switch selection
    if (item) {
      setSelected({ shelfIdx, slotIdx });
      gameSound.tick();
      return;
    }

    // Move selected item to empty slot
    const nextShelves = shelves.map((sh) => [...sh]);
    const moving = nextShelves[selected.shelfIdx][selected.slotIdx];
    nextShelves[selected.shelfIdx][selected.slotIdx] = null;
    nextShelves[shelfIdx][slotIdx] = moving;
    setSelected(null);

    const nextMoves = movesLeft - 1;
    let nextCleared = clearedTriples;
    let nextCombo = combo;
    let nextScore = score;

    const targetShelf = nextShelves[shelfIdx];
    if (targetShelf[0] && targetShelf[0] === targetShelf[1] && targetShelf[1] === targetShelf[2]) {
      nextShelves[shelfIdx] = [null, null, null];
      nextCleared += 1;
      nextCombo += 1;
      nextScore += (100 + stage * 20) * Math.min(3, nextCombo);
      gameSound.match();
    } else {
      nextCombo = 0;
      gameSound.tick();
    }

    setShelves(nextShelves);
    setMovesLeft(nextMoves);
    setClearedTriples(nextCleared);
    setCombo(nextCombo);
    setScore(nextScore);

    if (nextCleared >= spec.itemTypes) {
      const bonus = nextMoves * 25 + stage * 85;
      const grand = nextScore + bonus;
      setScore(grand);
      const nextMax = Math.max(maxStage, Math.min(STAGES.length, stage + 1));
      setMaxStage(nextMax);
      const newBest = Math.max(bestScore, grand);
      setBestScore(newBest);
      onSaveProgress?.({
        currentLevel: Math.min(STAGES.length, stage + 1),
        maxLevel: nextMax,
        bestScore: newBest,
        incrementPlay: true,
      });
      gameSound.stageClearFanfare(stage);
      setPhase(stage >= STAGES.length ? 'ended' : 'stageClear');
      return;
    }

    if (nextMoves <= 0) {
      const newBest = Math.max(bestScore, nextScore);
      setBestScore(newBest);
      onSaveProgress?.({ currentLevel: stage, maxLevel: maxStage, bestScore: newBest, incrementPlay: true });
      gameSound.catchBad();
      setPhase('ended');
    }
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
    const pick = rewards[Math.min(rewards.length - 1, Math.floor((score / 1500) * rewards.length))] || rewards[0];
    setWonReward(pick);
    onDemoResult(pick);
    gameSound.win();
  };

  return (
    <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-[#1a140d] to-[#0c0905] p-4 text-white">
      <FireworksOverlay active={Boolean(wonReward)} />

      <StageProgressBar
        stage={stage}
        maxStage={maxStage}
        progressCurrent={clearedTriples}
        progressTarget={spec.itemTypes}
        unitLabel={isVi ? 'kệ' : 'sets'}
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
          <span className="font-bold text-sky-300">
            {isVi ? 'Lượt:' : 'Moves:'} {movesLeft}
          </span>
          {combo >= 2 && <span className="font-bold text-emerald-300">Combo x{combo}!</span>}
        </div>
        <span className="text-white/60">
          {isVi ? 'Kỷ lục:' : 'Best:'} <strong className="text-white">{bestScore.toLocaleString()}</strong>
        </span>
      </div>

      <div className="relative mx-auto max-w-[460px] rounded-2xl border border-amber-500/20 bg-[#120d08] p-3 overflow-hidden">
        <div className="grid grid-cols-2 gap-2.5">
          {shelves.map((shelf, sIdx) => (
            <div
              key={sIdx}
              className="rounded-xl border border-amber-700/40 bg-gradient-to-b from-[#231910] to-[#171009] p-2 shadow-inner"
            >
              <div className="grid grid-cols-3 gap-1.5">
                {shelf.map((itemId, slotIdx) => {
                  const meta = itemId ? ITEMS.find((it) => it.id === itemId) : null;
                  const isSel = selected?.shelfIdx === sIdx && selected?.slotIdx === slotIdx;
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      disabled={phase !== 'playing'}
                      onClick={() => handleSlotTap(sIdx, slotIdx)}
                      className={`h-14 rounded-lg border flex flex-col items-center justify-center transition-all cursor-pointer ${
                        meta
                          ? `${meta.bg} ${isSel ? 'ring-2 ring-yellow-300 -translate-y-1 shadow-lg' : 'hover:brightness-110'}`
                          : selected
                            ? 'border-dashed border-amber-400/50 bg-amber-400/10 hover:bg-amber-400/20'
                            : 'border-white/10 bg-black/25'
                      }`}
                    >
                      {meta ? (
                        <>
                          <span className="text-lg leading-none">{meta.emoji}</span>
                          <span className="text-[9px] font-bold text-white/85 mt-0.5">{meta.label}</span>
                        </>
                      ) : (
                        <span className="text-[10px] text-white/20">+</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-amber-900/70" />
            </div>
          ))}
        </div>

        {phase === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/78 p-5 text-center backdrop-blur-sm">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 text-[#1a1004] shadow-lg">
              <Package className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-black">{isVi ? 'ROAR Xếp Tủ Cà Phê' : 'ROAR Café Shelf Sort'}</h3>
            <p className="mt-1.5 max-w-xs text-xs text-white/75">
              {isVi
                ? 'Chạm chọn sản phẩm rồi chạm ô trống trên kệ khác. Xếp đủ 3 món giống nhau trên cùng 1 kệ để dọn sạch & ăn Combo!'
                : 'Tap an item then tap an empty shelf slot. Group 3 identical coffee goods on one shelf to clear & chain combos!'}
            </p>
            <button
              type="button"
              onClick={() => startStage(stage, true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-6 py-2.5 text-sm font-black text-[#181204] shadow-lg cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {isVi ? `Sắp Xếp Màn ${stage}` : `Start Stage ${stage}`}
            </button>
          </div>
        )}

        {phase === 'stageClear' && (
          <StageClearModal
            stage={stage}
            score={score}
            stars={movesLeft >= 8 ? 3 : movesLeft >= 4 ? 2 : 1}
            bonusText={`+${movesLeft * 25 + stage * 85} pts`}
            nextPreview={isVi ? STAGES[stage]?.nameVi : STAGES[stage]?.nameEn}
            isVi={isVi}
            onNextStage={() => startStage(stage + 1, false)}
            onReplayStage={() => startStage(stage, false)}
          />
        )}

        {phase === 'ended' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/84 p-5 text-center backdrop-blur-sm">
            <Trophy className="h-10 w-10 text-amber-300" />
            <h3 className="mt-2 text-xl font-black">
              {clearedTriples >= spec.itemTypes ? (isVi ? 'Bậc Thầy Xếp Kệ ROAR!' : 'Master Shelf Organizer!') : isVi ? 'Hết Lượt Sắp Xếp!' : 'Out of Moves!'}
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
              {isVi ? 'Chơi lại Màn 1' : 'Replay from Stage 1'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default RoarShelfSortGame;
