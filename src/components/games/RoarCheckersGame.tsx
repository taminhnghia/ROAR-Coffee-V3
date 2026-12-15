import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Gift, Play, RotateCcw, Sparkles, Trophy, Volume2, VolumeX } from 'lucide-react';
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

type Owner = 'player' | 'bot';
interface Piece {
  owner: Owner;
  king: boolean;
}
type BoardGrid = Array<Array<Piece | null>>;

interface Move {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  capture?: { r: number; c: number };
}

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

function createInitialBoard(): BoardGrid {
  const grid: BoardGrid = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) grid[r][c] = { owner: 'bot', king: false };
        else if (r > 4) grid[r][c] = { owner: 'player', king: false };
      }
    }
  }
  return grid;
}

function getPieceMoves(board: BoardGrid, r: number, c: number): Move[] {
  const piece = board[r][c];
  if (!piece) return [];
  const dirs: number[] = piece.king ? [-1, 1] : piece.owner === 'player' ? [-1] : [1];
  const jumps: Move[] = [];
  const steps: Move[] = [];

  for (const dr of dirs) {
    for (const dc of [-1, 1]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      if (!board[nr][nc]) {
        steps.push({ fromR: r, fromC: c, toR: nr, toC: nc });
      } else if (board[nr][nc]?.owner !== piece.owner) {
        const jr = nr + dr;
        const jc = nc + dc;
        if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && !board[jr][jc]) {
          jumps.push({ fromR: r, fromC: c, toR: jr, toC: jc, capture: { r: nr, c: nc } });
        }
      }
    }
  }
  return jumps.length > 0 ? jumps : steps;
}

function getAllMovesForOwner(board: BoardGrid, owner: Owner): Move[] {
  const allJumps: Move[] = [];
  const allSteps: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.owner !== owner) continue;
      const moves = getPieceMoves(board, r, c);
      for (const m of moves) {
        if (m.capture) allJumps.push(m);
        else allSteps.push(m);
      }
    }
  }
  // Mandatory capture rule
  return allJumps.length > 0 ? allJumps : allSteps;
}

function applyMove(board: BoardGrid, move: Move): { nextBoard: BoardGrid; promoted: boolean } {
  const nextBoard = board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  const moving = nextBoard[move.fromR][move.fromC]!;
  nextBoard[move.fromR][move.fromC] = null;
  if (move.capture) {
    nextBoard[move.capture.r][move.capture.c] = null;
  }
  let promoted = false;
  if (!moving.king && ((moving.owner === 'player' && move.toR === 0) || (moving.owner === 'bot' && move.toR === 7))) {
    moving.king = true;
    promoted = true;
  }
  nextBoard[move.toR][move.toC] = moving;
  return { nextBoard, promoted };
}

function countPieces(board: BoardGrid): { player: number; bot: number; playerKings: number } {
  let player = 0;
  let bot = 0;
  let playerKings = 0;
  for (const row of board) {
    for (const cell of row) {
      if (!cell) continue;
      if (cell.owner === 'player') {
        player++;
        if (cell.king) playerKings++;
      } else {
        bot++;
      }
    }
  }
  return { player, bot, playerKings };
}

function beep(freq: number, dur = 0.08, muted = false) {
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
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
    window.setTimeout(() => ctx.close().catch(() => {}), (dur + 0.05) * 1000);
  } catch {}
}

export const RoarCheckersGame: React.FC<GameProps> = ({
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

  const [board, setBoard] = useState<BoardGrid>(() => createInitialBoard());
  const [turn, setTurn] = useState<Owner>('player');
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [chainLock, setChainLock] = useState<{ r: number; c: number } | null>(null);
  const [capturesByPlayer, setCapturesByPlayer] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [winner, setWinner] = useState<Owner | null>(null);
  const [score, setScore] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const botTimerRef = useRef<number | null>(null);
  const minWin = config?.min_score_to_win ?? 300;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, score);

  useEffect(() => () => {
    if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
  }, []);

  const legalPlayerMoves = useMemo(() => {
    if (phase !== 'PLAYING' || turn !== 'player') return [];
    if (chainLock) {
      return getPieceMoves(board, chainLock.r, chainLock.c).filter((m) => Boolean(m.capture));
    }
    return getAllMovesForOwner(board, 'player');
  }, [board, phase, turn, chainLock]);

  const selectedMoves = useMemo(() => {
    if (!selected) return [];
    return legalPlayerMoves.filter((m) => m.fromR === selected.r && m.fromC === selected.c);
  }, [legalPlayerMoves, selected]);

  const finishMatch = useCallback(
    (winOwner: Owner, finalBoard: BoardGrid, playerCaps: number) => {
      if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
      const counts = countPieces(finalBoard);
      const finalScore =
        winOwner === 'player'
          ? 360 + playerCaps * 30 + counts.player * 15 + counts.playerKings * 40
          : Math.max(70, playerCaps * 25 + counts.player * 10);

      setWinner(winOwner);
      setScore(finalScore);
      setPhase('GAME_OVER');
      if (winOwner === 'player') {
        setShowFireworks(true);
        beep(659, 0.14, muted);
        window.setTimeout(() => beep(880, 0.2, muted), 130);
      } else {
        beep(210, 0.22, muted);
      }
      onSaveProgress?.({
        currentLevel: 1,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, winOwner === 'player' ? 2 : 1),
        bestScore: Math.max(savedProgress?.best_score ?? 0, finalScore),
        incrementPlay: true,
      });
    },
    [muted, onSaveProgress, savedProgress]
  );

  const startGame = (playMode: 'demo' | 'real') => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
    setMode(playMode);
    setBoard(createInitialBoard());
    setTurn('player');
    setSelected(null);
    setChainLock(null);
    setCapturesByPlayer(0);
    setWinner(null);
    setScore(0);
    setRewardClaimed(false);
    setShowFireworks(false);
    setStatusMsg(vi ? 'Lượt của bạn (Hạt Vàng) — chạm quân để đi chéo!' : 'Your turn (Golden Beans) — tap a piece to move!');
    setPhase('PLAYING');
    beep(440, 0.08, muted);
  };

  const handleCellClick = (r: number, c: number) => {
    if (phase !== 'PLAYING' || turn !== 'player') return;

    // If clicking a valid destination for currently selected piece
    const destMove = selectedMoves.find((m) => m.toR === r && m.toC === c);
    if (destMove) {
      const { nextBoard, promoted } = applyMove(board, destMove);
      const nextCaps = destMove.capture ? capturesByPlayer + 1 : capturesByPlayer;
      setBoard(nextBoard);
      setCapturesByPlayer(nextCaps);
      beep(destMove.capture ? 620 : 460, 0.09, muted);

      // Multi-jump check if captured and did not just promote
      if (destMove.capture && !promoted) {
        const followUps = getPieceMoves(nextBoard, destMove.toR, destMove.toC).filter((m) => Boolean(m.capture));
        if (followUps.length > 0) {
          setChainLock({ r: destMove.toR, c: destMove.toC });
          setSelected({ r: destMove.toR, c: destMove.toC });
          setStatusMsg(vi ? 'Ăn liên hoàn! Tiếp tục nhảy bắt quân!' : 'Double jump! Continue capturing!');
          return;
        }
      }

      setChainLock(null);
      setSelected(null);

      const botMoves = getAllMovesForOwner(nextBoard, 'bot');
      if (botMoves.length === 0) {
        finishMatch('player', nextBoard, nextCaps);
        return;
      }

      setTurn('bot');
      setStatusMsg(vi ? 'Hạt Rang Đen (AI) đang suy nghĩ...' : 'Dark Roast AI is thinking...');
      return;
    }

    // Otherwise select own movable piece
    if (chainLock) return;
    const hasMoves = legalPlayerMoves.some((m) => m.fromR === r && m.fromC === c);
    if (hasMoves) {
      setSelected({ r, c });
      beep(380, 0.05, muted);
    }
  };

  // Bot turn
  useEffect(() => {
    if (phase !== 'PLAYING' || turn !== 'bot') return;
    botTimerRef.current = window.setTimeout(() => {
      let current = board;
      let moves = getAllMovesForOwner(current, 'bot');
      if (moves.length === 0) {
        finishMatch('player', current, capturesByPlayer);
        return;
      }

      // Score moves heuristically
      const pickBest = (list: Move[]) => {
        const scored = list.map((m) => {
          let w = Math.random() * 4;
          if (m.capture) w += 40;
          if (m.toR === 7) w += 25; // King promotion
          if (m.toC === 0 || m.toC === 7) w += 6; // Edge safety
          if (m.toR >= 2 && m.toR <= 5 && m.toC >= 2 && m.toC <= 5) w += 5; // Center control
          return { m, w };
        });
        scored.sort((a, b) => b.w - a.w);
        return scored[0].m;
      };

      let chosen = pickBest(moves);
      let { nextBoard, promoted } = applyMove(current, chosen);
      current = nextBoard;

      // Resolve bot multi-jumps
      while (chosen.capture && !promoted) {
        const followUps = getPieceMoves(current, chosen.toR, chosen.toC).filter((m) => Boolean(m.capture));
        if (followUps.length === 0) break;
        chosen = pickBest(followUps);
        const res = applyMove(current, chosen);
        current = res.nextBoard;
        promoted = res.promoted;
      }

      beep(chosen.capture ? 320 : 390, 0.09, muted);
      setBoard(current);

      const playerMoves = getAllMovesForOwner(current, 'player');
      if (playerMoves.length === 0) {
        finishMatch('bot', current, capturesByPlayer);
        return;
      }

      const mustJump = playerMoves.some((m) => Boolean(m.capture));
      setTurn('player');
      setStatusMsg(
        mustJump
          ? vi
            ? 'Cơ hội ăn quân! Luật bắt buộc nhảy bắt quân đối phương.'
            : 'Capture available! Mandatory jump rule active.'
          : vi
            ? 'Đến lượt bạn (Hạt Vàng)!'
            : 'Your turn (Golden Beans)!'
      );
    }, 560);

    return () => {
      if (botTimerRef.current !== null) window.clearTimeout(botTimerRef.current);
    };
  }, [phase, turn, board, capturesByPlayer, finishMatch, muted, vi]);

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

  const counts = countPieces(board);
  const movableOriginSet = useMemo(() => {
    const set = new Set<string>();
    for (const m of legalPlayerMoves) set.add(`${m.fromR}-${m.fromC}`);
    return set;
  }, [legalPlayerMoves]);

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#17120E] via-[#241A13] to-[#120D0A] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#E3B873]">
            {vi ? 'HIGHLAND CHECKERS 8×8 · VUA HẠT VÀNG' : 'HIGHLAND CHECKERS 8×8 · GOLDEN KING'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Cờ Đam Cao Nguyên' : 'ROAR Highland Checkers'}
          </h3>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Bạn' : 'You'}: <strong className="text-[#E3B873]">{counts.player}</strong> · AI:{' '}
            <strong className="text-emerald-400">{counts.bot}</strong>
          </div>
          <div className="px-2.5 py-1.5 rounded-lg bg-white/8 border border-white/10">
            {vi ? 'Kỷ lục' : 'Best'}: <strong className="text-[#E3B873]">{bestScore}</strong>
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
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#F3D79B] via-[#C6A667] to-[#8C6D2F] border-2 border-[#FFF3D1] shadow-xl flex items-center justify-center">
              <Crown className="w-6 h-6 text-[#241811]" />
            </div>
            <span className="text-sm font-mono font-bold text-white/60">VS</span>
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#0F5132] via-[#06331F] to-[#021A0F] border-2 border-emerald-400/70 shadow-xl flex items-center justify-center">
              <Crown className="w-6 h-6 text-emerald-300" />
            </div>
          </div>
          <div className="max-w-md space-y-1.5">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Chiến Thuật Cờ Đam 8×8 · Phong Vua & Ăn Liên Hoàn' : '8×8 Tactical Checkers · King Promotion & Multi-Jumps'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? `Đi chéo ăn sạch quân đối thủ, phong Vua Hạt Vàng ở hàng cuối để di chuyển 4 hướng. Đạt ${minWin}+ điểm để mở quà ROAR!`
                : `Jump rival pieces diagonally, crown Kings on the far row for 4-way movement, and clear the board. Score ${minWin}+ to unlock ROAR rewards!`}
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

      {phase === 'PLAYING' && (
        <div className="flex-1 flex flex-col items-center gap-3">
          <div className="w-full max-w-[420px] flex items-center justify-between text-xs px-1">
            <span className="font-semibold text-[#F3D79B]">{statusMsg}</span>
            <span className="font-mono text-white/70 tabular-nums shrink-0">
              {vi ? 'Đã ăn' : 'Captures'}: <strong>{capturesByPlayer}</strong>
            </span>
          </div>

          <div className="w-full max-w-[420px] aspect-square grid grid-cols-8 grid-rows-8 rounded-xl overflow-hidden border-2 border-[#C6A667]/50 shadow-2xl">
            {board.map((row, r) =>
              row.map((cell, c) => {
                const isDark = (r + c) % 2 === 1;
                const isSelected = selected?.r === r && selected?.c === c;
                const targetMove = selectedMoves.find((m) => m.toR === r && m.toC === c);
                const isMovableOrigin = turn === 'player' && movableOriginSet.has(`${r}-${c}`);
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleCellClick(r, c)}
                    className={`relative flex items-center justify-center transition-colors ${
                      isDark ? 'bg-[#1D3A2B]' : 'bg-[#EADBC0]'
                    } ${targetMove ? 'cursor-pointer' : isMovableOrigin ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    {targetMove && (
                      <span
                        className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 ${
                          targetMove.capture
                            ? 'bg-amber-400/80 border-white animate-pulse'
                            : 'bg-emerald-300/65 border-white/90'
                        }`}
                      />
                    )}
                    {cell && (
                      <span
                        className={`w-[78%] h-[78%] rounded-full flex items-center justify-center shadow-md border-2 transition-transform ${
                          cell.owner === 'player'
                            ? 'bg-gradient-to-br from-[#F6DC9D] via-[#C6A667] to-[#8C6A29] border-[#FFF5D6]'
                            : 'bg-gradient-to-br from-[#2B1D14] via-[#1B120C] to-[#0B0705] border-[#8A6D4B]'
                        } ${isSelected ? 'scale-110 ring-2 ring-white' : isMovableOrigin ? 'ring-1 ring-[#F6DC9D]/70' : ''}`}
                      >
                        {cell.king && (
                          <Crown
                            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                              cell.owner === 'player' ? 'text-[#2A1A0A]' : 'text-[#E3B873]'
                            }`}
                          />
                        )}
                      </span>
                    )}
                  </button>
                );
              })
            )}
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
              {winner === 'player'
                ? vi
                  ? 'Chiến Thắng Cờ Đam Cao Nguyên!'
                  : 'Highland Checkers Victory!'
                : vi
                  ? 'Hạt Rang Đen (AI) Thắng Trận Này'
                  : 'Dark Roast AI Won'}
            </h4>
            <p className="text-sm text-white/80">
              {vi
                ? `Bạn ăn được ${capturesByPlayer} quân · Điểm tổng kết: ${score}`
                : `Captures: ${capturesByPlayer} · Final Score: ${score}`}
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
              <span>{vi ? 'Đánh Ván Mới' : 'Play Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
