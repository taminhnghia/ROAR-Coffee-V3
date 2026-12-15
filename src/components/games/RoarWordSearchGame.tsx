import React, { useCallback, useMemo, useState } from 'react';
import { Check, Gift, Lightbulb, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarWordSearchGameProps {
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

interface PlacedWord {
  word: string;
  cells: Array<[number, number]>;
  dirLabelVi: string;
  dirLabelEn: string;
}

interface PuzzleStage {
  titleVi: string;
  titleEn: string;
  words: string[];
}

const PUZZLE_STAGES: PuzzleStage[] = [
  {
    titleVi: 'Chủ đề 1 · Hạt & Vùng Trồng Việt Nam',
    titleEn: 'Theme 1 · Vietnam Coffee Origins',
    words: ['ROBUSTA', 'ARABICA', 'DAKLAK', 'CAUDAT', 'CULI', 'PHIN'],
  },
  {
    titleVi: 'Chủ đề 2 · Hương Vị Đặc Sản ROAR',
    titleEn: 'Theme 2 · Specialty Tasting Notes',
    words: ['ESPRESSO', 'AROMA', 'HONEY', 'CACAO', 'ROAST', 'CREMA'],
  },
  {
    titleVi: 'Chủ đề 3 · 8 Linh Vật Bản Lĩnh',
    titleEn: 'Theme 3 · ROAR 8 Spirits',
    words: ['DRAGON', 'TIGER', 'EAGLE', 'WOLF', 'STAG', 'ROAR'],
  },
];

const GRID_N = 8;
const DIRS: Array<{ dr: number; dc: number; vi: string; en: string }> = [
  { dr: 0, dc: 1, vi: 'Hàng ngang →', en: 'Horizontal →' },
  { dr: 1, dc: 0, vi: 'Hàng dọc ↓', en: 'Vertical ↓' },
  { dr: 1, dc: 1, vi: 'Đường chéo ↘', en: 'Diagonal ↘' },
];

function buildWordGrid(words: string[]): { grid: string[][]; placed: PlacedWord[] } {
  const grid: string[][] = Array.from({ length: GRID_N }, () => Array<string>(GRID_N).fill(''));
  const placed: PlacedWord[] = [];
  const sorted = [...words].sort((a, b) => b.length - a.length);

  for (const w of sorted) {
    let ok = false;
    for (let attempt = 0; attempt < 180 && !ok; attempt++) {
      const dir = DIRS[attempt % DIRS.length];
      const maxR = dir.dr === 1 ? GRID_N - w.length : GRID_N - 1;
      const maxC = dir.dc === 1 ? GRID_N - w.length : GRID_N - 1;
      const r0 = Math.floor(Math.random() * (maxR + 1));
      const c0 = Math.floor(Math.random() * (maxC + 1));
      let fits = true;
      const cells: Array<[number, number]> = [];
      for (let i = 0; i < w.length; i++) {
        const r = r0 + dir.dr * i;
        const c = c0 + dir.dc * i;
        if (grid[r][c] !== '' && grid[r][c] !== w[i]) {
          fits = false;
          break;
        }
        cells.push([r, c]);
      }
      if (fits) {
        cells.forEach(([r, c], idx) => {
          grid[r][c] = w[idx];
        });
        placed.push({ word: w, cells, dirLabelVi: dir.vi, dirLabelEn: dir.en });
        ok = true;
      }
    }
  }

  const alphabet = 'ABCDEGHIKLMNOPRSTUV';
  for (let r = 0; r < GRID_N; r++) {
    for (let c = 0; c < GRID_N; c++) {
      if (!grid[r][c]) grid[r][c] = alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return { grid, placed };
}

function getLineCells(a: [number, number], b: [number, number]): Array<[number, number]> | null {
  const dr = b[0] - a[0];
  const dc = b[1] - a[1];
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  if (steps === 0) return [a];
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const sr = dr === 0 ? 0 : dr / Math.abs(dr);
  const sc = dc === 0 ? 0 : dc / Math.abs(dc);
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i++) out.push([a[0] + sr * i, a[1] + sc * i]);
  return out;
}

export const RoarWordSearchGame: React.FC<RoarWordSearchGameProps> = ({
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
  const [stageIdx, setStageIdx] = useState(0);
  const [puzzle, setPuzzle] = useState(() => buildWordGrid(PUZZLE_STAGES[0].words));
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<[number, number] | null>(null);
  const [hintTier, setHintTier] = useState<0 | 1 | 2>(0);
  const [hintTargetWord, setHintTargetWord] = useState<string | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(Number(savedProgress?.best_score || 0));
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);

  const stage = PUZZLE_STAGES[stageIdx];

  const foundCellSet = useMemo(() => {
    const s = new Set<string>();
    for (const pw of puzzle.placed) {
      if (foundWords.includes(pw.word)) {
        for (const [r, c] of pw.cells) s.add(`${r}-${c}`);
      }
    }
    return s;
  }, [puzzle.placed, foundWords]);

  const hintFirstCell = useMemo(() => {
    if (!hintTargetWord || hintTier === 0) return null;
    const pw = puzzle.placed.find((x) => x.word === hintTargetWord);
    return pw ? pw.cells[0] : null;
  }, [hintTargetWord, hintTier, puzzle.placed]);

  const startStage = useCallback(
    (idx = stageIdx) => {
      ensureLoudspeakerAudioSession();
      setStageIdx(idx);
      setPuzzle(buildWordGrid(PUZZLE_STAGES[idx].words));
      setFoundWords([]);
      setAnchor(null);
      setHintTier(0);
      setHintTargetWord(null);
      setHintsUsed(0);
      setScore(0);
      setClaimed(false);
      setPhase('PLAYING');
      gameSound.playClick?.();
    },
    [stageIdx]
  );

  const handleCellTap = (r: number, c: number) => {
    if (phase !== 'PLAYING') return;
    gameSound.playClick?.();
    if (!anchor) {
      setAnchor([r, c]);
      return;
    }
    if (anchor[0] === r && anchor[1] === c) {
      setAnchor(null);
      return;
    }
    const line = getLineCells(anchor, [r, c]);
    if (!line) {
      setAnchor([r, c]);
      return;
    }
    const str = line.map(([lr, lc]) => puzzle.grid[lr][lc]).join('');
    const rev = str.split('').reverse().join('');
    const match = puzzle.placed.find(
      (pw) => !foundWords.includes(pw.word) && (pw.word === str || pw.word === rev)
    );
    if (match) {
      const nextFound = [...foundWords, match.word];
      setFoundWords(nextFound);
      setAnchor(null);
      if (hintTargetWord === match.word) {
        setHintTargetWord(null);
        setHintTier(0);
      }
      const nextScore = score + match.word.length * 22;
      setScore(nextScore);
      gameSound.playCorrect?.();

      if (nextFound.length >= puzzle.placed.length) {
        const total = Math.max(180, nextScore + 160 - hintsUsed * 20);
        setScore(total);
        const nextBest = Math.max(bestScore, total);
        setBestScore(nextBest);
        onSaveProgress?.({
          currentLevel: stageIdx + 1,
          maxLevel: Math.max(savedProgress?.max_level || 1, Math.min(PUZZLE_STAGES.length, stageIdx + 2)),
          bestScore: nextBest,
          incrementPlay: true,
        });
        setPhase('GAME_OVER');
        gameSound.playWin?.();
      }
    } else {
      setAnchor([r, c]);
    }
  };

  const handleTierHint = () => {
    const remaining = puzzle.placed.filter((pw) => !foundWords.includes(pw.word));
    if (remaining.length === 0) return;
    const target = remaining.find((x) => x.word === hintTargetWord) || remaining[0];
    setHintTargetWord(target.word);
    setHintsUsed((h) => h + 1);
    if (hintTargetWord !== target.word || hintTier === 0) {
      setHintTier(1);
    } else if (hintTier === 1) {
      setHintTier(2);
    } else {
      // Tier 3: reveal the word directly
      const nextFound = [...foundWords, target.word];
      setFoundWords(nextFound);
      setHintTargetWord(null);
      setHintTier(0);
      if (nextFound.length >= puzzle.placed.length) {
        const total = Math.max(160, score + 100);
        setScore(total);
        setPhase('GAME_OVER');
      }
    }
    gameSound.playClick?.();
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

  const hintInfo = hintTargetWord ? puzzle.placed.find((x) => x.word === hintTargetWord) : null;

  return (
    <div className="rounded-2xl bg-[#F8F5EF] dark:bg-[#122019] text-[#18221D] dark:text-[#F8F5EF] border border-[#C6A667]/40 overflow-hidden relative">
      {phase === 'GAME_OVER' && <FireworksOverlay active />}

      {/* High-contrast HUD */}
      <div className="px-4 py-3 bg-[#0B2318] text-[#F8F5EF] border-b border-[#C6A667]/25 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-serif font-bold text-sm text-[#E6C987]">
            {isVi ? 'ROAR Ô Chữ Cà Phê · Word Search' : 'ROAR Coffee Word Search'}
          </span>
          <span className="text-white/75">{isVi ? stage.titleVi : stage.titleEn}</span>
        </div>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>{foundWords.length}/{puzzle.placed.length} {isVi ? 'từ' : 'words'}</span>
          <span className="text-[#E6C987] font-bold">{score} pts</span>
        </div>
      </div>

      {phase === 'TITLE_MENU' ? (
        <div className="p-6 sm:p-8 text-center space-y-5 max-w-lg mx-auto">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#E6C987]">
              {isVi ? 'Ô Chữ Cỡ Lớn · Dễ Nhìn · Gợi Ý 3 Tầng' : 'Large-Type Accessible Grid · 3-Tier Hints'}
            </p>
            <h3 className="font-serif text-2xl font-bold">
              {isVi ? 'Tìm Từ Khóa Cà Phê Cao Nguyên' : 'Find Highland Coffee Words'}
            </h3>
            <p className="text-xs opacity-80 leading-relaxed">
              {isVi
                ? 'Chạm chữ cái ĐẦU rồi chạm chữ cái CUỐI của từ cần tìm (hàng ngang, hàng dọc hoặc đường chéo). Không áp lực đồng hồ — thư giãn rèn trí nhớ và nhận quà ROAR.'
                : 'Tap the FIRST letter and then the LAST letter of each hidden word (horizontal, vertical, or diagonal). Relaxed pace with 3-tier hints.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {PUZZLE_STAGES.map((st, idx) => (
              <button
                key={st.titleEn}
                type="button"
                onClick={() => setStageIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  stageIdx === idx
                    ? 'bg-[#00552B] text-white'
                    : 'border border-[#202020]/15 dark:border-white/15'
                }`}
              >
                {isVi ? st.titleVi : st.titleEn}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => startStage(stageIdx)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold cursor-pointer"
          >
            <Play className="w-4 h-4 text-[#E6C987]" />
            <span>{isVi ? 'Bắt Đầu Giải Ô Chữ' : 'Start Word Search'}</span>
          </button>
        </div>
      ) : (
        <div className="p-4 sm:p-5 grid md:grid-cols-12 gap-5 items-start">
          {/* Accessible Large 8x8 Grid */}
          <div className="md:col-span-7">
            <div className="w-full max-w-[420px] mx-auto grid grid-cols-8 gap-1.5">
              {puzzle.grid.map((row, r) =>
                row.map((ch, c) => {
                  const isAnchor = anchor && anchor[0] === r && anchor[1] === c;
                  const isFound = foundCellSet.has(`${r}-${c}`);
                  const isHint = hintFirstCell && hintFirstCell[0] === r && hintFirstCell[1] === c;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleCellTap(r, c)}
                      className={`aspect-square min-h-[40px] rounded-lg font-sans text-lg sm:text-xl font-bold flex items-center justify-center transition-all cursor-pointer select-none border ${
                        isAnchor
                          ? 'bg-[#C6A667] text-[#141414] border-[#8E6F32] scale-105 shadow-md'
                          : isFound
                            ? 'bg-[#00552B] text-white border-[#00552B]'
                            : isHint
                              ? 'bg-amber-200 dark:bg-amber-600/40 text-[#141414] dark:text-white border-amber-500 ring-2 ring-amber-400'
                              : 'bg-white dark:bg-[#192B22] border-[#202020]/15 dark:border-white/15 hover:border-[#C6A667]'
                      }`}
                    >
                      {ch}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Word Checklist & 3-Tier Hint Panel */}
          <div className="md:col-span-5 space-y-4">
            <div className="rounded-xl bg-white dark:bg-[#192B22] border border-[#202020]/10 dark:border-white/10 p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#00552B] dark:text-[#E6C987]">
                {isVi ? 'Danh Sách Từ Cần Tìm' : 'Words to Find'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {puzzle.placed.map((pw) => {
                  const done = foundWords.includes(pw.word);
                  return (
                    <div
                      key={pw.word}
                      className={`px-3 py-2 rounded-lg text-sm font-mono font-bold flex items-center justify-between ${
                        done
                          ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A8] line-through'
                          : 'bg-black/[0.03] dark:bg-white/[0.04]'
                      }`}
                    >
                      <span>{pw.word}</span>
                      {done && <Check className="w-4 h-4 shrink-0" />}
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] opacity-70 pt-1">
                {anchor
                  ? isVi
                    ? `Đã chọn điểm đầu (${puzzle.grid[anchor[0]][anchor[1]]}) — hãy chạm vào chữ cái CUỐI của từ.`
                    : `Start letter (${puzzle.grid[anchor[0]][anchor[1]]}) selected — now tap the END letter.`
                  : isVi
                    ? 'Chạm chữ cái đầu tiên, sau đó chạm chữ cái cuối cùng của từ.'
                    : 'Tap the first letter, then tap the last letter of the word.'}
              </p>
            </div>

            {hintInfo && hintTier > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs space-y-1">
                <p className="font-bold text-amber-800 dark:text-amber-300">
                  {isVi ? `Gợi ý tầng ${hintTier} cho từ "${hintInfo.word}":` : `Tier ${hintTier} Hint for "${hintInfo.word}":`}
                </p>
                <p>
                  {hintTier === 1
                    ? isVi
                      ? `Chữ cái đầu tiên được tô sáng vàng ở Hàng ${hintInfo.cells[0][0] + 1}, Cột ${hintInfo.cells[0][1] + 1}.`
                      : `First letter highlighted at Row ${hintInfo.cells[0][0] + 1}, Col ${hintInfo.cells[0][1] + 1}.`
                    : isVi
                      ? `Bắt đầu tại Hàng ${hintInfo.cells[0][0] + 1}, Cột ${hintInfo.cells[0][1] + 1} · Hướng: ${hintInfo.dirLabelVi}`
                      : `Starts at Row ${hintInfo.cells[0][0] + 1}, Col ${hintInfo.cells[0][1] + 1} · Direction: ${hintInfo.dirLabelEn}`}
                </p>
              </div>
            )}

            {phase === 'PLAYING' ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleTierHint}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-bold cursor-pointer"
                >
                  <Lightbulb className="w-4 h-4" />
                  <span>{isVi ? 'Gợi Ý 3 Tầng' : '3-Tier Hint'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => startStage(stageIdx)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> {isVi ? 'Xáo lại' : 'Reset'}
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-[#0B2318] text-[#F8F5EF] p-4 text-center space-y-3">
                <div className="flex items-center justify-center gap-2 text-[#E6C987]">
                  <Trophy className="w-5 h-5" />
                  <h4 className="font-serif text-base font-bold">
                    {isVi ? 'Xuất Sắc! Bạn Đã Tìm Hết Ô Chữ!' : 'All Words Found!'}
                  </h4>
                </div>
                <p className="font-mono text-sm font-bold text-[#E6C987] tabular-nums">{score} pts</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {!claimed && (
                    <button
                      type="button"
                      disabled={claiming}
                      onClick={() => handleClaim(remainingFreeToday <= 0)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C6A667] text-[#141414] text-xs font-bold cursor-pointer"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      {remainingFreeToday > 0
                        ? isVi ? 'Nhận Quà ROAR' : 'Claim Free Prize'
                        : isVi ? `Đổi 20đ (${userPoints})` : 'Use 20 pts'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => rewards.length > 0 && onDemoResult(rewards[Math.floor(Math.random() * rewards.length)])}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" /> Demo
                  </button>
                  <button
                    type="button"
                    onClick={() => startStage((stageIdx + 1) % PUZZLE_STAGES.length)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> {isVi ? 'Chủ Đề Tiếp' : 'Next Theme'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
