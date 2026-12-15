import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Play, PlusCircle, RotateCcw, Sparkles, Trophy, Undo2 } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { stereoArcadeAudio, type BgmTrackId } from './RoarStereoArcadeAudio';
import { StereoBgmBar } from './StereoBgmBar';
import { FireworksOverlay } from './FireworksOverlay';

interface RoarNutSortGameProps {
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

type DifficultyKey = 'easy' | 'normal' | 'pro' | 'master';

const DIFF_START_COLORS: Record<DifficultyKey, { labelVi: string; labelEn: string; startColors: number; emptyJars: number; mult: number }> = {
  easy: { labelVi: 'Dễ · Nhập Môn', labelEn: 'Easy', startColors: 3, emptyJars: 2, mult: 1.0 },
  normal: { labelVi: 'Thường', labelEn: 'Normal', startColors: 4, emptyJars: 2, mult: 1.25 },
  pro: { labelVi: 'Cao Thủ', labelEn: 'Pro', startColors: 5, emptyJars: 2, mult: 1.55 },
  master: { labelVi: 'Đại Sư', labelEn: 'Master', startColors: 6, emptyJars: 2, mult: 1.9 },
};

interface IngredientColor {
  id: string;
  nameVi: string;
  nameEn: string;
  emoji: string;
  bg: string;
  rim: string;
  text: string;
}

const INGREDIENTS: IngredientColor[] = [
  { id: 'coffee', nameVi: 'Cà phê Rang', nameEn: 'Roasted Coffee', emoji: '☕', bg: 'linear-gradient(135deg, #78350F, #451A03)', rim: '#D97706', text: '#FEF3C7' },
  { id: 'cashew', nameVi: 'Điều Rang Muối', nameEn: 'Salted Cashew', emoji: '🥜', bg: 'linear-gradient(135deg, #FDBA74, #EA580C)', rim: '#FFEDD5', text: '#431407' },
  { id: 'mango', nameVi: 'Xoài Sấy Dẻo', nameEn: 'Dried Mango', emoji: '🥭', bg: 'linear-gradient(135deg, #FDE047, #CA8A04)', rim: '#FEF9C3', text: '#422006' },
  { id: 'pumpkin', nameVi: 'Hạt Bí Xanh', nameEn: 'Pumpkin Seed', emoji: '🌱', bg: 'linear-gradient(135deg, #4ADE80, #15803D)', rim: '#DCFCE7', text: '#052E16' },
  { id: 'walnut', nameVi: 'Óc Chó Ruby', nameEn: 'Ruby Walnut', emoji: '🌰', bg: 'linear-gradient(135deg, #FB7185, #9F1239)', rim: '#FFE4E6', text: '#FFF1F2' },
  { id: 'macadamia', nameVi: 'Mắc Ca Kem', nameEn: 'Macadamia', emoji: '⚪', bg: 'linear-gradient(135deg, #FFFBEB, #D6D3D1)', rim: '#FFFFFF', text: '#292524' },
  { id: 'cacao', nameVi: 'Cacao Đắk Lắk', nameEn: 'Pure Cacao', emoji: '🍫', bg: 'linear-gradient(135deg, #A855F7, #581C87)', rim: '#F3E8FF', text: '#FAF5FF' },
  { id: 'skyberry', nameVi: 'Nho Khô Vàng', nameEn: 'Golden Raisin', emoji: '🍇', bg: 'linear-gradient(135deg, #38BDF8, #0369A1)', rim: '#E0F2FE', text: '#F0F9FF' },
];

const CAPACITY = 4;

function isJarComplete(jar: number[]): boolean {
  return jar.length === CAPACITY && jar.every((v) => v === jar[0]);
}

function generateSolvableStage(numColors: number, emptyJars: number): number[][] {
  // Start from solved state and perform valid reverse shuffles, then ensure mixed enough
  const pool: number[] = [];
  for (let c = 0; c < numColors; c++) {
    for (let k = 0; k < CAPACITY; k++) pool.push(c);
  }
  // Fisher-Yates shuffle ensuring no jar starts already solved
  for (let attempt = 0; attempt < 25; attempt++) {
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const jars: number[][] = [];
    for (let c = 0; c < numColors; c++) {
      jars.push(pool.slice(c * CAPACITY, (c + 1) * CAPACITY));
    }
    if (!jars.some((j) => isJarComplete(j))) {
      for (let e = 0; e < emptyJars; e++) jars.push([]);
      return jars;
    }
  }
  const fallback: number[][] = [];
  for (let c = 0; c < numColors; c++) fallback.push(pool.slice(c * CAPACITY, (c + 1) * CAPACITY));
  for (let e = 0; e < emptyJars; e++) fallback.push([]);
  return fallback;
}

export const RoarNutSortGame: React.FC<RoarNutSortGameProps> = ({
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
  const isVi = lang !== 'en';
  const minScoreToWin = Number(config?.min_score_to_win || 240);
  const extraCost = Number(config?.extra_play_cost_points || 20);

  const [difficulty, setDifficulty] = useState<DifficultyKey>('easy');
  const [phase, setPhase] = useState<'ready' | 'playing' | 'stageclear'>('ready');
  const [stage, setStage] = useState(1);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => Number(savedProgress?.best_score || 0));
  const [moves, setMoves] = useState(0);
  const [jars, setJars] = useState<number[][]>([]);
  const [initialJars, setInitialJars] = useState<number[][]>([]);
  const [history, setHistory] = useState<number[][][]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [pouringTo, setPouringTo] = useState<number | null>(null);
  const [extraJarUsed, setExtraJarUsed] = useState(false);
  const [bgmTrack, setBgmTrack] = useState<BgmTrackId>('lofi');
  const [muted, setMuted] = useState(() => stereoArcadeAudio.isMuted());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showFx, setShowFx] = useState(false);
  const [banner, setBanner] = useState('');

  const bestRef = useRef(bestScore);
  bestRef.current = bestScore;
  const onSaveRef = useRef(onSaveProgress);
  onSaveRef.current = onSaveProgress;

  const setupStage = useCallback(
    (nextStage: number, resetScore: boolean, chosenDiff?: DifficultyKey) => {
      const activeDiff = chosenDiff || difficulty;
      if (chosenDiff) setDifficulty(chosenDiff);
      const spec = DIFF_START_COLORS[activeDiff];
      // Smooth progressive curve: increases color count every 2 stages up to 8 colors
      const numColors = Math.min(INGREDIENTS.length, spec.startColors + Math.floor((nextStage - 1) / 2));
      const fresh = generateSolvableStage(numColors, spec.emptyJars);

      setJars(fresh);
      setInitialJars(fresh.map((j) => [...j]));
      setHistory([]);
      setSelectedIdx(null);
      setPouringTo(null);
      setMoves(0);
      setExtraJarUsed(false);
      setStage(nextStage);
      if (resetScore) {
        setScore(0);
        setClaimed(false);
      }
      setPhase('playing');
      setShowFx(false);
      setBanner('');
      setClaimError('');

      stereoArcadeAudio.unlock();
      stereoArcadeAudio.uiClick();
      stereoArcadeAudio.startBgm(bgmTrack);
    },
    [bgmTrack, difficulty],
  );

  useEffect(() => {
    return () => {
      stereoArcadeAudio.stopBgm();
    };
  }, []);

  const canPour = (fromJar: number[], toJar: number[]) => {
    if (fromJar.length === 0 || toJar.length >= CAPACITY) return false;
    if (toJar.length === 0) return true;
    return fromJar[fromJar.length - 1] === toJar[toJar.length - 1];
  };

  const handleJarTap = (idx: number) => {
    if (phase !== 'playing') return;
    const pan = Math.max(-0.85, Math.min(0.85, ((idx / Math.max(1, jars.length - 1)) * 2 - 1) * 0.85));

    if (selectedIdx === null) {
      if (jars[idx].length === 0) return;
      if (isJarComplete(jars[idx])) return;
      setSelectedIdx(idx);
      stereoArcadeAudio.sortPick(pan);
      return;
    }

    if (selectedIdx === idx) {
      setSelectedIdx(null);
      return;
    }

    const fromJar = jars[selectedIdx];
    const toJar = jars[idx];

    if (!canPour(fromJar, toJar)) {
      // Smoothly switch selection if tapping another non-empty jar
      if (jars[idx].length > 0 && !isJarComplete(jars[idx])) {
        setSelectedIdx(idx);
        stereoArcadeAudio.sortPick(pan);
      } else {
        setSelectedIdx(null);
        stereoArcadeAudio.chefMistake();
      }
      return;
    }

    // Pour all contiguous top layers of same ingredient that fit!
    const snapshot = jars.map((j) => [...j]);
    const nextJars = jars.map((j) => [...j]);
    const color = nextJars[selectedIdx][nextJars[selectedIdx].length - 1];
    let pouredCount = 0;
    while (
      nextJars[selectedIdx].length > 0 &&
      nextJars[selectedIdx][nextJars[selectedIdx].length - 1] === color &&
      nextJars[idx].length < CAPACITY
    ) {
      nextJars[selectedIdx].pop();
      nextJars[idx].push(color);
      pouredCount++;
    }

    setHistory((h) => [...h.slice(-24), snapshot]);
    setJars(nextJars);
    setMoves((m) => m + 1);
    setSelectedIdx(null);
    setPouringTo(idx);
    window.setTimeout(() => setPouringTo(null), 260);

    stereoArcadeAudio.sortPour(pan, pouredCount);

    let gained = pouredCount * 8;
    const justCompletedJar = isJarComplete(nextJars[idx]);
    if (justCompletedJar) {
      gained += 45;
      stereoArcadeAudio.sortBottleDone(pan);
      const ing = INGREDIENTS[color];
      setBanner(isVi ? `✨ Đầy hũ ${ing.nameVi}! +${gained}` : `✨ Sealed ${ing.nameEn}! +${gained}`);
      window.setTimeout(() => setBanner(''), 1500);
    }

    const allSolved = nextJars.every((j) => j.length === 0 || isJarComplete(j));
    const mult = DIFF_START_COLORS[difficulty].mult;
    let newScore = score + Math.round(gained * mult);

    if (allSolved) {
      const stageBonus = Math.round((130 + stage * 35) * mult);
      newScore += stageBonus;
      setScore(newScore);
      const nextBest = Math.max(bestRef.current, newScore);
      setBestScore(nextBest);
      onSaveRef.current?.({
        currentLevel: stage,
        maxLevel: Math.max(Number(savedProgress?.max_level || 1), stage + 1),
        bestScore: nextBest,
      });
      setPhase('stageclear');
      setShowFx(true);
      stereoArcadeAudio.victoryFanfare();
    } else {
      setScore(newScore);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || phase !== 'playing') return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setJars(prev);
    setSelectedIdx(null);
    stereoArcadeAudio.uiClick();
  };

  const handleRestartStage = () => {
    if (phase !== 'playing') return;
    setJars(initialJars.map((j) => [...j]));
    setHistory([]);
    setSelectedIdx(null);
    setMoves(0);
    setExtraJarUsed(false);
    stereoArcadeAudio.uiClick();
  };

  const handleAddExtraJar = () => {
    if (extraJarUsed || phase !== 'playing') return;
    setJars((prev) => [...prev, []]);
    setExtraJarUsed(true);
    stereoArcadeAudio.sortBottleDone(0);
    setBanner(isVi ? '+1 HŨ THỦY TINH TRỐNG!' : '+1 EXTRA GLASS JAR!');
    window.setTimeout(() => setBanner(''), 1400);
  };

  const qualified = score >= minScoreToWin;

  const handleClaim = async (useExtra: boolean) => {
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    setClaimError('');
    try {
      await onPlayReal(useExtra, score);
      setClaimed(true);
      setShowFx(true);
    } catch (err: any) {
      setClaimError(err?.message || (isVi ? 'Không thể nhận quà lúc này' : 'Could not claim reward'));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="w-full max-w-[760px] mx-auto flex flex-col items-center gap-2.5 select-none">
      <StereoBgmBar
        isVi={isVi}
        track={bgmTrack}
        muted={muted}
        onSelectTrack={(t) => {
          setBgmTrack(t);
          if (phase === 'playing') stereoArcadeAudio.startBgm(t);
        }}
        onToggleMute={() => {
          const next = !stereoArcadeAudio.isMuted();
          stereoArcadeAudio.setMuted(next);
          setMuted(next);
        }}
      />

      {/* Stats Strip */}
      <div className="w-full grid grid-cols-4 gap-1.5 sm:gap-2">
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Màn chơi' : 'Stage'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-emerald-300 tabular-nums">#{stage}</div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Điểm' : 'Score'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-[#FDE68A] tabular-nums">{score}</div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Nước rót' : 'Moves'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-white tabular-nums">{moves}</div>
        </div>
        <div className="rounded-xl bg-[#041C12] border border-[#C6A667]/25 px-2.5 py-1.5 text-center">
          <div className="text-[10px] font-bold uppercase text-white/55">{isVi ? 'Kỷ lục' : 'Best'}</div>
          <div className="font-mono text-base sm:text-lg font-black text-amber-300 tabular-nums">{Math.max(bestScore, score)}</div>
        </div>
      </div>

      {/* Main Luxury Boutique Shelf Stage */}
      <div className="relative w-full min-h-[420px] sm:min-h-[470px] rounded-2xl overflow-hidden border-2 border-[#C6A667]/40 bg-gradient-to-b from-[#072619] via-[#04170F] to-[#020C08] shadow-2xl p-4 sm:p-6 flex flex-col items-center justify-center">
        {showFx && <FireworksOverlay active={showFx} />}

        {/* Ambient shelf spotlight */}
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[85%] h-40 bg-[radial-gradient(ellipse_at_top,rgba(198,166,103,0.18),transparent_70%)]" />

        {banner && (
          <div className="pointer-events-none absolute top-3 inset-x-4 z-20 flex justify-center">
            <div className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081C12] font-black text-xs shadow-lg">
              {banner}
            </div>
          </div>
        )}

        {/* Active Glass Jars Grid */}
        {phase !== 'ready' && (
          <div className="relative z-10 w-full flex flex-wrap items-end justify-center gap-x-3.5 gap-y-7 sm:gap-x-5 sm:gap-y-8 py-4">
            {jars.map((jar, idx) => {
              const isSelected = selectedIdx === idx;
              const complete = isJarComplete(jar);
              const isPourTarget = pouringTo === idx;
              const isValidTarget =
                selectedIdx !== null &&
                selectedIdx !== idx &&
                canPour(jars[selectedIdx], jar);

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleJarTap(idx)}
                  aria-label={`${isVi ? 'Hũ' : 'Jar'} ${idx + 1}`}
                  className={`group relative flex flex-col items-center cursor-pointer transition-transform duration-200 focus:outline-none ${
                    isSelected ? '-translate-y-4 scale-105' : isPourTarget ? 'scale-105' : 'hover:-translate-y-1'
                  }`}
                >
                  {/* Cork / Brass Lid when sealed */}
                  <div
                    className={`w-12 sm:w-14 h-2.5 rounded-t-md border transition-all duration-300 ${
                      complete
                        ? 'bg-gradient-to-r from-[#C6A667] via-[#FDE68A] to-[#C6A667] border-[#FEF08A] opacity-100 translate-y-0.5 shadow-md'
                        : 'bg-white/10 border-white/25 opacity-60'
                    }`}
                  />

                  {/* Glass Jar Body */}
                  <div
                    className={`relative w-[62px] sm:w-[74px] h-[168px] sm:h-[192px] rounded-b-[22px] rounded-t-md border-2 p-1.5 flex flex-col-reverse gap-1 transition-all duration-200 overflow-hidden ${
                      isSelected
                        ? 'border-[#FDE047] bg-white/[0.09] shadow-[0_0_24px_rgba(253,224,71,0.35)]'
                        : complete
                          ? 'border-[#C6A667] bg-[#C6A667]/12 shadow-[0_0_18px_rgba(198,166,103,0.35)]'
                          : isValidTarget
                            ? 'border-emerald-400/80 bg-emerald-400/10'
                            : 'border-white/25 bg-white/[0.05]'
                    }`}
                  >
                    {/* Vertical glass reflection */}
                    <div className="pointer-events-none absolute top-2 left-1.5 w-1.5 h-[82%] rounded-full bg-white/15" />

                    {/* Layers from bottom to top */}
                    {jar.map((colorIdx, layerIdx) => {
                      const ing = INGREDIENTS[colorIdx];
                      return (
                        <div
                          key={layerIdx}
                          style={{ background: ing.bg, borderColor: ing.rim }}
                          className="w-full h-[36px] sm:h-[42px] rounded-lg border flex items-center justify-center shadow-inner transition-all duration-200"
                        >
                          <span className="text-base sm:text-lg drop-shadow">{ing.emoji}</span>
                        </div>
                      );
                    })}

                    {/* Sealed Golden Checkmark */}
                    {complete && (
                      <div className="pointer-events-none absolute inset-0 bg-[#C6A667]/10 flex items-center justify-center">
                        <span className="px-1.5 py-0.5 rounded-full bg-[#061C12]/85 border border-[#FDE68A] text-[#FDE68A] text-[10px] font-black shadow">
                          ✓ FULL
                        </span>
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Ready Overlay */}
        {phase === 'ready' && (
          <div className="absolute inset-0 bg-[#02120B]/88 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-6 text-center text-white">
            <div className="text-3xl mb-1.5">☕ 🥜 🥭 🍫</div>
            <h3 className="text-xl sm:text-2xl font-black text-[#FDE68A]">
              {isVi ? 'ROAR NUT & CACAO SORT · RÓT TẦNG HẠT' : 'ROAR NUT & CACAO SORT'}
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-md mt-1.5 leading-relaxed">
              {isVi
                ? 'Chạm chọn hũ rồi chạm hũ đích để rót cùng loại Hạt, Trái cây sấy, Cà phê & Cacao vào chung 1 hũ thủy tinh! Cấp Dễ khởi đầu cực thư giãn với 3 loại hạt.'
                : 'Tap a jar then another to sort matching ROAR Nuts, Dried Fruit, Coffee & Cacao into pure jars! Easy starts super chill with 3 flavors.'}
            </p>

            <div className="mt-4 w-full max-w-sm">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#C6A667] mb-1.5">
                {isVi ? 'Chọn cấp độ (Mặc định: Dễ)' : 'Select Difficulty (Default: Easy)'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(Object.keys(DIFF_START_COLORS) as DifficultyKey[]).map((key) => {
                  const d = DIFF_START_COLORS[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDifficulty(key)}
                      className={`px-2 py-2 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        difficulty === key
                          ? 'bg-[#C6A667] text-[#081A10] border-[#FDE68A]'
                          : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      {isVi ? d.labelVi : d.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setupStage(1, true)}
              className="mt-5 px-7 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {isVi ? 'BẮT ĐẦU RÓT HẠT' : 'START SORTING'}
            </button>
          </div>
        )}

        {/* Stage Clear Overlay */}
        {phase === 'stageclear' && (
          <div className="absolute inset-0 z-20 bg-[#02120B]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 text-center text-white">
            <Trophy className="w-11 h-11 text-[#FDE047] mb-2" />
            <h4 className="text-xl font-black text-[#FDE68A]">
              {isVi ? `HOÀN THÀNH MÀN ${stage}!` : `STAGE ${stage} CLEARED!`}
            </h4>
            <div className="mt-1 font-mono text-3xl font-black text-white tabular-nums">
              {score} {isVi ? 'điểm' : 'pts'}
            </div>
            <p className="text-xs text-white/75 mt-1">
              {isVi
                ? `Hoàn tất sau ${moves} nước rót · ${qualified ? 'Đã đủ điểm mở quà ROAR!' : `Cần ${minScoreToWin} điểm để nhận quà.`}`
                : `Solved in ${moves} moves · ${qualified ? 'Qualified for ROAR reward!' : `Reach ${minScoreToWin} pts to claim.`}`}
            </p>
            {claimError && <p className="mt-2 text-xs text-rose-300 font-semibold">{claimError}</p>}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setupStage(stage + 1, false)}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#FDE68A] text-[#081A10] font-black text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                {isVi ? `Chơi tiếp Màn ${stage + 1}` : `Next Stage ${stage + 1}`}
              </button>
              {qualified && !claimed && (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => handleClaim(remainingFreeToday <= 0)}
                  className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#006B37] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  {claiming
                    ? isVi ? 'Đang mở quà...' : 'Claiming...'
                    : remainingFreeToday > 0
                      ? isVi ? 'Nhận Quà Miễn Phí' : 'Claim Free Reward'
                      : isVi ? `Đổi ${extraCost} điểm` : `Use ${extraCost} pts`}
                </button>
              )}
              {qualified && !isSignedIn && (
                <button
                  type="button"
                  onClick={() => rewards.length && onDemoResult(rewards[0])}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" />
                  {isVi ? 'Mở thử quà' : 'Demo Prize'}
                </button>
              )}
            </div>
            {userPoints > 0 && (
              <p className="mt-2 text-[11px] text-white/55">
                {isVi ? `Điểm ROAR hiện có: ${userPoints.toLocaleString()}` : `ROAR Balance: ${userPoints.toLocaleString()} pts`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom Utility Controls */}
      <div className="w-full grid grid-cols-3 gap-2">
        <button
          type="button"
          disabled={phase !== 'playing' || history.length === 0}
          onClick={handleUndo}
          className="py-2.5 px-3 rounded-xl bg-[#041C12] hover:bg-[#082C1D] disabled:opacity-40 border border-[#C6A667]/25 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5 text-[#C6A667]" />
          {isVi ? `Hoàn tác (${history.length})` : `Undo (${history.length})`}
        </button>
        <button
          type="button"
          disabled={phase !== 'playing' || extraJarUsed}
          onClick={handleAddExtraJar}
          className="py-2.5 px-3 rounded-xl bg-[#C6A667] hover:bg-[#D4B77A] disabled:opacity-40 text-[#081A10] font-black text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          {isVi ? '+1 Hũ trống' : '+1 Empty Jar'}
        </button>
        <button
          type="button"
          disabled={phase !== 'playing'}
          onClick={handleRestartStage}
          className="py-2.5 px-3 rounded-xl bg-[#041C12] hover:bg-[#082C1D] disabled:opacity-40 border border-[#C6A667]/25 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
          {isVi ? 'Xếp lại màn' : 'Reset Stage'}
        </button>
      </div>
    </div>
  );
};
