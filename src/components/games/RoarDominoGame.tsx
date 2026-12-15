import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gift, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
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

interface DominoTile {
  id: string;
  a: number;
  b: number;
}

interface BoardTile {
  id: string;
  left: number;
  right: number;
}

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[1, 1]],
  2: [
    [0, 0],
    [2, 2],
  ],
  3: [
    [0, 0],
    [1, 1],
    [2, 2],
  ],
  4: [
    [0, 0],
    [0, 2],
    [2, 0],
    [2, 2],
  ],
  5: [
    [0, 0],
    [0, 2],
    [1, 1],
    [2, 0],
    [2, 2],
  ],
  6: [
    [0, 0],
    [0, 1],
    [0, 2],
    [2, 0],
    [2, 1],
    [2, 2],
  ],
};

function createDeck(): DominoTile[] {
  const deck: DominoTile[] = [];
  for (let i = 0; i <= 6; i++) {
    for (let j = i; j <= 6; j++) {
      deck.push({ id: `${i}-${j}`, a: i, b: j });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[k]] = [deck[k], deck[i]];
  }
  return deck;
}

function pipSum(tiles: DominoTile[]): number {
  return tiles.reduce((acc, tile) => acc + tile.a + tile.b, 0);
}

function playTone(freq: number, duration = 0.08, type: OscillatorType = 'triangle', muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    window.setTimeout(() => ctx.close().catch(() => {}), (duration + 0.05) * 1000);
  } catch {
    // Ignore audio context restriction errors
  }
}

const PipHalf: React.FC<{ value: number; compact?: boolean }> = ({ value, compact = false }) => {
  const coords = PIP_LAYOUTS[value] || [];
  return (
    <div
      className={`grid grid-cols-3 grid-rows-3 place-items-center ${
        compact ? 'w-7 h-7 p-1' : 'w-9 h-9 p-1.5'
      }`}
    >
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => {
          const active = coords.some(([pr, pc]) => pr === r && pc === c);
          return (
            <span
              key={`${r}-${c}`}
              className={`rounded-full transition-opacity ${
                compact ? 'w-1.5 h-1.5' : 'w-2 h-2'
              } ${active ? 'bg-[#3B2314] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]' : 'opacity-0'}`}
            />
          );
        })
      )}
    </div>
  );
};

export const RoarDominoGame: React.FC<GameProps> = ({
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
  const [soundMuted, setSoundMuted] = useState(false);

  const [playerHand, setPlayerHand] = useState<DominoTile[]>([]);
  const [botHand, setBotHand] = useState<DominoTile[]>([]);
  const [boneyard, setBoneyard] = useState<DominoTile[]>([]);
  const [board, setBoard] = useState<BoardTile[]>([]);
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [consecutivePasses, setConsecutivePasses] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [score, setScore] = useState(0);
  const [winner, setWinner] = useState<'player' | 'bot' | 'draw' | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const botTimerRef = useRef<number | null>(null);
  const minWin = config?.min_score_to_win ?? 250;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  const leftEnd = board.length > 0 ? board[0].left : null;
  const rightEnd = board.length > 0 ? board[board.length - 1].right : null;

  const canTileFitSide = useCallback(
    (tile: DominoTile, side: 'left' | 'right'): boolean => {
      if (board.length === 0) return true;
      const target = side === 'left' ? leftEnd : rightEnd;
      return tile.a === target || tile.b === target;
    },
    [board.length, leftEnd, rightEnd]
  );

  const playableIds = useMemo(() => {
    const set = new Set<string>();
    for (const tile of playerHand) {
      if (canTileFitSide(tile, 'left') || canTileFitSide(tile, 'right')) {
        set.add(tile.id);
      }
    }
    return set;
  }, [playerHand, canTileFitSide]);

  const clearBotTimer = () => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  };

  useEffect(() => () => clearBotTimer(), []);

  const finishMatch = useCallback(
    (result: 'player' | 'bot' | 'draw', pHand: DominoTile[], bHand: DominoTile[], reason: string) => {
      clearBotTimer();
      const playerPips = pipSum(pHand);
      const botPips = pipSum(bHand);
      const finalScore =
        result === 'player'
          ? 320 + botPips * 12 + Math.max(0, 7 - pHand.length) * 20
          : result === 'draw'
            ? 180
            : Math.max(60, 140 - playerPips * 2);

      setWinner(result);
      setScore(finalScore);
      setStatusMsg(reason);
      setPhase('GAME_OVER');
      if (result === 'player') {
        setShowFireworks(true);
        playTone(587, 0.14, 'triangle', soundMuted);
        window.setTimeout(() => playTone(784, 0.22, 'triangle', soundMuted), 130);
      } else {
        playTone(220, 0.2, 'sawtooth', soundMuted);
      }
      onSaveProgress?.({
        currentLevel: 1,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, result === 'player' ? 2 : 1),
        bestScore: Math.max(savedProgress?.best_score ?? 0, finalScore),
        incrementPlay: true,
      });
    },
    [onSaveProgress, savedProgress, soundMuted]
  );

  const startNewGame = (playMode: 'demo' | 'real') => {
    clearBotTimer();
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    const deck = createDeck();
    const pHand = deck.slice(0, 7);
    const bHand = deck.slice(7, 14);
    const yard = deck.slice(14);
    setMode(playMode);
    setPlayerHand(pHand);
    setBotHand(bHand);
    setBoneyard(yard);
    setBoard([]);
    setTurn('player');
    setSelectedTileId(null);
    setConsecutivePasses(0);
    setScore(0);
    setWinner(null);
    setRewardClaimed(false);
    setShowFireworks(false);
    setStatusMsg(vi ? 'Lượt của bạn — chọn quân Đô-mi-nô đầu tiên!' : 'Your turn — place the opening domino!');
    setPhase('PLAYING');
    playTone(440, 0.08, 'triangle', soundMuted);
  };

  const placeOnBoard = (currentBoard: BoardTile[], tile: DominoTile, side: 'left' | 'right'): BoardTile[] => {
    if (currentBoard.length === 0) {
      return [{ id: tile.id, left: tile.a, right: tile.b }];
    }
    if (side === 'left') {
      const target = currentBoard[0].left;
      const oriented: BoardTile =
        tile.b === target ? { id: tile.id, left: tile.a, right: tile.b } : { id: tile.id, left: tile.b, right: tile.a };
      return [oriented, ...currentBoard];
    }
    const target = currentBoard[currentBoard.length - 1].right;
    const oriented: BoardTile =
      tile.a === target ? { id: tile.id, left: tile.a, right: tile.b } : { id: tile.id, left: tile.b, right: tile.a };
    return [...currentBoard, oriented];
  };

  const handlePlayerPlace = (tile: DominoTile, forcedSide?: 'left' | 'right') => {
    if (phase !== 'PLAYING' || turn !== 'player') return;
    const fitsLeft = canTileFitSide(tile, 'left');
    const fitsRight = canTileFitSide(tile, 'right');
    if (!fitsLeft && !fitsRight) return;

    if (!forcedSide && board.length > 0 && fitsLeft && fitsRight && leftEnd !== rightEnd) {
      setSelectedTileId(tile.id);
      setStatusMsg(vi ? 'Quân này khớp cả 2 đầu! Chọn đầu Trái hoặc Phải.' : 'Fits both ends! Pick Left or Right.');
      return;
    }

    const side: 'left' | 'right' = forcedSide || (fitsLeft ? 'left' : 'right');
    const nextBoard = placeOnBoard(board, tile, side);
    const nextPlayerHand = playerHand.filter((t) => t.id !== tile.id);

    playTone(520, 0.07, 'triangle', soundMuted);
    setBoard(nextBoard);
    setPlayerHand(nextPlayerHand);
    setSelectedTileId(null);
    setConsecutivePasses(0);

    if (nextPlayerHand.length === 0) {
      finishMatch(
        'player',
        nextPlayerHand,
        botHand,
        vi ? 'Hết bài trước! Bạn thắng tuyệt đối!' : 'Domino! You cleared your hand first!'
      );
      return;
    }

    setTurn('bot');
    setStatusMsg(vi ? 'Barista AI đang tính nước đi...' : 'Barista AI is thinking...');
  };

  const handlePlayerDrawOrPass = () => {
    if (phase !== 'PLAYING' || turn !== 'player') return;
    if (playableIds.size > 0) return;

    if (boneyard.length > 0) {
      const [drawn, ...rest] = boneyard;
      const nextHand = [...playerHand, drawn];
      setPlayerHand(nextHand);
      setBoneyard(rest);
      playTone(340, 0.06, 'sine', soundMuted);
      setStatusMsg(
        vi
          ? `Bạn vừa rút quân [${drawn.a}|${drawn.b}] từ kho hạt.`
          : `You drew [${drawn.a}|${drawn.b}] from the boneyard.`
      );
      return;
    }

    const nextPasses = consecutivePasses + 1;
    setConsecutivePasses(nextPasses);
    if (nextPasses >= 2) {
      const pSum = pipSum(playerHand);
      const bSum = pipSum(botHand);
      const res: 'player' | 'bot' | 'draw' = pSum < bSum ? 'player' : pSum > bSum ? 'bot' : 'draw';
      finishMatch(
        res,
        playerHand,
        botHand,
        vi
          ? `Cả hai bên hết nước! So nút: Bạn ${pSum} vs AI ${bSum}.`
          : `Blocked board! Pip count: You ${pSum} vs AI ${bSum}.`
      );
      return;
    }

    setTurn('bot');
    setStatusMsg(vi ? 'Bạn bỏ lượt · Đến lượt Barista AI...' : 'You passed · Barista AI turn...');
  };

  // Bot turn logic
  useEffect(() => {
    if (phase !== 'PLAYING' || turn !== 'bot') return;
    clearBotTimer();
    botTimerRef.current = window.setTimeout(() => {
      let currentBotHand = [...botHand];
      let currentYard = [...boneyard];
      const lEnd = board.length > 0 ? board[0].left : null;
      const rEnd = board.length > 0 ? board[board.length - 1].right : null;

      const findBestMove = (hand: DominoTile[]) => {
        const candidates: Array<{ tile: DominoTile; side: 'left' | 'right'; weight: number }> = [];
        for (const tile of hand) {
          const fitL = board.length === 0 || tile.a === lEnd || tile.b === lEnd;
          const fitR = board.length === 0 || tile.a === rEnd || tile.b === rEnd;
          const baseWeight = tile.a + tile.b + (tile.a === tile.b ? 3 : 0);
          if (fitL) candidates.push({ tile, side: 'left', weight: baseWeight });
          if (fitR && board.length > 0) candidates.push({ tile, side: 'right', weight: baseWeight });
        }
        candidates.sort((x, y) => y.weight - x.weight);
        return candidates[0] || null;
      };

      let best = findBestMove(currentBotHand);
      let drewCount = 0;
      while (!best && currentYard.length > 0) {
        const nextTile = currentYard.shift()!;
        currentBotHand.push(nextTile);
        drewCount++;
        best = findBestMove(currentBotHand);
      }

      if (!best) {
        const nextPasses = consecutivePasses + 1;
        setBotHand(currentBotHand);
        setBoneyard(currentYard);
        setConsecutivePasses(nextPasses);
        if (nextPasses >= 2) {
          const pSum = pipSum(playerHand);
          const bSum = pipSum(currentBotHand);
          const res: 'player' | 'bot' | 'draw' = pSum < bSum ? 'player' : pSum > bSum ? 'bot' : 'draw';
          finishMatch(
            res,
            playerHand,
            currentBotHand,
            vi
              ? `Bàn khóa! So tổng nút: Bạn ${pSum} vs AI ${bSum}.`
              : `Board locked! Pips: You ${pSum} vs AI ${bSum}.`
          );
          return;
        }
        setTurn('player');
        setStatusMsg(vi ? 'Barista AI không có quân đi · Đến lượt bạn!' : 'AI passed · Your turn!');
        return;
      }

      const nextBoard = placeOnBoard(board, best.tile, best.side);
      const nextBotHand = currentBotHand.filter((t) => t.id !== best!.tile.id);
      playTone(400, 0.08, 'triangle', soundMuted);
      setBoard(nextBoard);
      setBotHand(nextBotHand);
      setBoneyard(currentYard);
      setConsecutivePasses(0);

      if (nextBotHand.length === 0) {
        finishMatch(
          'bot',
          playerHand,
          nextBotHand,
          vi ? 'Barista AI đã đánh hết bài trước. Thử phục thù nhé!' : 'Barista AI cleared their hand first. Rematch?'
        );
        return;
      }

      setTurn('player');
      setStatusMsg(
        vi
          ? `Barista AI${drewCount > 0 ? ` rút ${drewCount} quân và` : ''} đánh [${best.tile.a}|${best.tile.b}]. Đến lượt bạn!`
          : `AI${drewCount > 0 ? ` drew ${drewCount} and` : ''} played [${best.tile.a}|${best.tile.b}]. Your turn!`
      );
    }, 620);

    return () => clearBotTimer();
  }, [phase, turn, botHand, boneyard, board, consecutivePasses, playerHand, finishMatch, soundMuted, vi]);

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
      const useExtra = remainingFreeToday <= 0;
      await onPlayReal(useExtra, score);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const selectedTile = playerHand.find((t) => t.id === selectedTileId) || null;

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#0A2217] via-[#0F2F21] to-[#081710] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[520px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      {/* Header HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C6A667]">
            {vi ? 'ROAR BOARD ARENA · 28 QUÂN HẠT RANG' : 'ROAR BOARD ARENA · 28 ROASTED TILES'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Cờ Đô-mi-nô Cà Phê' : 'ROAR Coffee Dominoes'}
          </h3>
        </div>
        <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums">
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Kỷ lục' : 'Best'}: <strong className="text-[#C6A667]">{bestScore}</strong>
          </div>
          {phase === 'PLAYING' && (
            <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
              {vi ? 'Kho rút' : 'Yard'}: <strong className="text-[#C6A667]">{boneyard.length}</strong>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSoundMuted((m) => !m)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* TITLE MENU */}
      {phase === 'TITLE_MENU' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-6">
          <div className="flex items-center gap-2.5">
            {[
              [6, 6],
              [6, 4],
              [4, 2],
            ].map(([a, b], i) => (
              <div
                key={i}
                className="flex items-center bg-[#FAF5E8] rounded-xl border-2 border-[#C6A667] shadow-lg divide-x divide-[#3B2314]/30"
              >
                <PipHalf value={a} compact />
                <PipHalf value={b} compact />
              </div>
            ))}
          </div>
          <div className="max-w-md space-y-1.5">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Đấu Đô-mi-nô Hạt Rang 1v1 vs Barista AI' : '1v1 Roasted Bean Dominoes vs Barista AI'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Mỗi bên chia 7 quân cờ. Ghép khớp nút ở 2 đầu bàn để đánh hết bài trước Barista AI. Đạt từ ${minWin} điểm để mở thưởng ROAR!`
                : `Each side starts with 7 tiles. Match either board end to empty your hand before Barista AI. Score ${minWin}+ to unlock ROAR rewards!`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startNewGame('real')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold text-sm cursor-pointer shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {remainingFreeToday > 0
                  ? vi
                    ? `Chơi Săn Quà (Còn ${remainingFreeToday} lượt miễn phí)`
                    : `Play for Rewards (${remainingFreeToday} free left)`
                  : vi
                    ? `Chơi Săn Quà (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Play for Rewards (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startNewGame('demo')}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Chơi Thử Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {/* PLAYING */}
      {phase === 'PLAYING' && (
        <div className="flex-1 flex flex-col justify-between gap-4">
          {/* Bot Hand Summary */}
          <div className="flex items-center justify-between gap-3 bg-black/25 rounded-xl px-3.5 py-2.5 border border-white/10">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#F3D79B]">Barista AI</span>
              <span className="text-xs font-mono text-white/75 tabular-nums">
                ({botHand.length} {vi ? 'quân' : 'tiles'})
              </span>
            </div>
            <div className="flex items-center gap-1 overflow-hidden">
              {botHand.slice(0, 10).map((t) => (
                <div
                  key={t.id}
                  className="w-4 h-7 rounded bg-gradient-to-b from-[#3B2314] to-[#23140A] border border-[#C6A667]/50"
                />
              ))}
            </div>
          </div>

          {/* Board Table */}
          <div className="rounded-2xl bg-[#0B3522] border-2 border-[#C6A667]/30 p-3.5 sm:p-4 space-y-3 shadow-inner">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#F3D79B]">{statusMsg}</span>
              {board.length > 0 && (
                <span className="font-mono text-white/80 tabular-nums shrink-0">
                  {vi ? '2 đầu' : 'Ends'}: <strong>{leftEnd}</strong> · <strong>{rightEnd}</strong>
                </span>
              )}
            </div>

            <div className="min-h-[96px] flex items-center gap-1.5 overflow-x-auto pb-2 pt-1 px-1">
              {board.length === 0 ? (
                <div className="w-full text-center text-xs text-white/50 py-6 border border-dashed border-white/15 rounded-xl">
                  {vi ? 'Chọn 1 quân cờ bên dưới để mở bàn Đô-mi-nô' : 'Tap any domino below to open the table'}
                </div>
              ) : (
                board.map((bt) => (
                  <div
                    key={bt.id}
                    className="shrink-0 flex items-center bg-[#FAF5E8] rounded-lg border border-[#C6A667] shadow-md divide-x divide-[#3B2314]/30"
                  >
                    <PipHalf value={bt.left} compact />
                    <PipHalf value={bt.right} compact />
                  </div>
                ))
              )}
            </div>

            {selectedTile && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handlePlayerPlace(selectedTile, 'left')}
                  className="px-4 py-2 rounded-lg bg-[#C6A667] text-[#111] font-bold text-xs cursor-pointer hover:bg-[#d8b878]"
                >
                  ← {vi ? `Đặt Đầu Trái (${leftEnd})` : `Place Left (${leftEnd})`}
                </button>
                <button
                  type="button"
                  onClick={() => handlePlayerPlace(selectedTile, 'right')}
                  className="px-4 py-2 rounded-lg bg-[#C6A667] text-[#111] font-bold text-xs cursor-pointer hover:bg-[#d8b878]"
                >
                  {vi ? `Đặt Đầu Phải (${rightEnd})` : `Place Right (${rightEnd})`} →
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTileId(null)}
                  className="px-3 py-2 rounded-lg bg-white/10 text-white text-xs cursor-pointer"
                >
                  {vi ? 'Hủy' : 'Cancel'}
                </button>
              </div>
            )}
          </div>

          {/* Player Hand + Action Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white/90">
                {vi ? `Bài của bạn (${playerHand.length} quân)` : `Your Hand (${playerHand.length} tiles)`}
              </span>
              {turn === 'player' && playableIds.size === 0 && (
                <button
                  type="button"
                  onClick={handlePlayerDrawOrPass}
                  className="px-4 py-2 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-white text-xs font-bold cursor-pointer animate-pulse"
                >
                  {boneyard.length > 0
                    ? vi
                      ? `Rút thêm 1 quân (${boneyard.length} còn lại)`
                      : `Draw Tile (${boneyard.length} left)`
                    : vi
                      ? 'Không có nước đi · Bỏ lượt'
                      : 'No Moves · Pass Turn'}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {playerHand.map((tile) => {
                const playable = turn === 'player' && playableIds.has(tile.id);
                const isSelected = selectedTileId === tile.id;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={!playable}
                    onClick={() => handlePlayerPlace(tile)}
                    className={`flex flex-col items-center bg-[#FAF5E8] rounded-xl border-2 divide-y divide-[#3B2314]/30 transition-transform min-w-[44px] min-h-[84px] ${
                      isSelected
                        ? 'border-[#F59E0B] -translate-y-2 ring-2 ring-[#F59E0B]/70 cursor-pointer'
                        : playable
                          ? 'border-[#C6A667] hover:-translate-y-1.5 shadow-lg cursor-pointer'
                          : 'border-white/15 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <PipHalf value={tile.a} />
                    <PipHalf value={tile.b} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER */}
      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            <Trophy className="w-7 h-7 text-[#C6A667]" />
          </div>
          <div className="space-y-1">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {winner === 'player'
                ? vi
                  ? 'Chiến Thắng Tuyệt Đối!'
                  : 'Domino Victory!'
                : winner === 'draw'
                  ? vi
                    ? 'Hòa Điểm Bất Phân Thắng Bại!'
                    : 'Tie Game!'
                  : vi
                    ? 'Barista AI Thắng Ván Này'
                    : 'Barista AI Won This Round'}
            </h4>
            <p className="text-sm text-white/80">{statusMsg}</p>
            <p className="text-lg font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Điểm ván đấu' : 'Match Score'}: {score}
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
                <span>
                  {claiming
                    ? vi
                      ? 'Đang mở quà...'
                      : 'Opening reward...'
                    : vi
                      ? 'Nhận Thưởng ROAR Ngay'
                      : 'Claim ROAR Reward'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startNewGame(mode)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer border border-white/15"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{vi ? 'Đánh Ván Mới' : 'Play Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
