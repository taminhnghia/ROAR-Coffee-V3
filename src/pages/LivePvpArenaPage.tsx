import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Crown,
  Flame,
  Gamepad2,
  History,
  LogIn,
  Plus,
  RefreshCw,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import {
  signInWithGoogleSmart,
  subscribeFirebaseAuth,
} from '../lib/firebaseClient';
import {
  appendLocalPvpHistory,
  applyMiniChessMove,
  checkCaroWinner,
  checkConnect4Winner,
  commitPvpMove,
  createInitialBoard,
  createPvpRoom,
  dropConnect4Piece,
  getMiniChessLegalMoves,
  getSeededQuizQuestions,
  isGuestPiece,
  isHostPiece,
  joinPvpRoom,
  readLocalPvpHistory,
  requestPvpRematch,
  sendPvpReaction,
  subscribePvpRoom,
  subscribeWaitingPvpRooms,
  type LocalPvpHistoryEntry,
  type PvpGameType,
  type PvpRoomDoc,
  type PvpRoomStatus,
  type PvpTurn,
  type PvpWinner,
} from '../lib/pvpRealtimeService';

const GAME_CATALOG: Array<{
  id: PvpGameType;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  metaVi: string;
  metaEn: string;
}> = [
  {
    id: 'caro',
    titleVi: 'Cờ Caro 15×15',
    titleEn: 'Gomoku Caro 15×15',
    descVi: 'Nối 5 quân liên tiếp theo hàng ngang, dọc hoặc chéo để thắng ngay lập tức.',
    descEn: 'Connect 5 marks in a row horizontally, vertically, or diagonally to win.',
    metaVi: '2 người · 3–5 phút',
    metaEn: '2 players · 3–5 min',
  },
  {
    id: 'connect4',
    titleVi: 'Nối 4 Hạt Cà Phê',
    titleEn: 'Connect 4 Coffee Drops',
    descVi: 'Thả hạt theo trọng lực trên bảng 7×6 — nhanh, gay cấn và giàu chiến thuật chặn.',
    descEn: 'Gravity-drop strategy on a 7×6 rack — fast, sharp, and tactical.',
    metaVi: '2 người · 2–3 phút',
    metaEn: '2 players · 2–3 min',
  },
  {
    id: 'minichess',
    titleVi: 'Cờ Vua Chiến Thuật 6×6',
    titleEn: 'Tactical Mini-Chess 6×6',
    descVi: 'Bàn cờ Los Alamos 6×6 siêu tốc: ăn Vua đối phương hoặc phong Hậu để kết liễu.',
    descEn: 'Fast 6×6 Los Alamos chess: capture the rival King or promote pawns to Queen.',
    metaVi: '2 người · 4–7 phút',
    metaEn: '2 players · 4–7 min',
  },
  {
    id: 'quiz',
    titleVi: 'Đấu Trí Cà Phê 1v1',
    titleEn: 'Coffee Trivia Duel 1v1',
    descVi: '8 câu hỏi chuyên môn rang xay & pha chế — trả lời đúng lượt của mình để vượt điểm.',
    descEn: '8 specialty roasting & brewing questions — answer accurately on your turn to outscore.',
    metaVi: '2 người · 8 lượt',
    metaEn: '2 players · 8 turns',
  },
];

const REACTION_CHIPS = [
  { id: 'gg', labelVi: 'Nước đi hay!', labelEn: 'Great move!' },
  { id: 'coffee', labelVi: 'Làm ngụm cà phê đã', labelEn: 'Coffee sip break' },
  { id: 'think', labelVi: 'Đang tính nước...', labelEn: 'Thinking...' },
  { id: 'fire', labelVi: 'Căng đấy!', labelEn: 'Intense match!' },
];

const CHESS_GLYPHS: Record<string, string> = {
  K: '♔', Q: '♕', R: '♖', N: '♘', P: '♙',
  k: '♚', q: '♛', r: '♜', n: '♞', p: '♟',
};

export default function LivePvpArenaPage() {
  const { roomCode: routeRoomCode } = useParams<{ roomCode?: string }>();
  const navigate = useNavigate();
  const { lang, localePath } = useI18n();
  const { user, apiFetch, showToast } = useStore();
  const isVi = lang === 'vi';

  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  // Lobby state
  const [selectedGame, setSelectedGame] = useState<PvpGameType>('caro');
  const [wagerPoints, setWagerPoints] = useState<number>(25);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [waitingRooms, setWaitingRooms] = useState<PvpRoomDoc[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);

  // Active live room state
  const [activeRoomCode, setActiveRoomCode] = useState<string>(
    routeRoomCode ? routeRoomCode.trim().toUpperCase() : ''
  );
  const [room, setRoom] = useState<PvpRoomDoc | null>(null);
  const [roomError, setRoomError] = useState('');
  const [selectedChessFrom, setSelectedChessFrom] = useState<number | null>(null);

  // Local pass-and-play practice mode (clearly labeled offline local 2P mode)
  const [localMode, setLocalMode] = useState<PvpGameType | null>(null);
  const [localBoard, setLocalBoard] = useState<Array<string | number>>([]);
  const [localTurn, setLocalTurn] = useState<PvpTurn>('host');
  const [localWinner, setLocalWinner] = useState<PvpWinner>('');
  const [localLastMove, setLocalLastMove] = useState<string>('');
  const [localScores, setLocalScores] = useState<{ host: number; guest: number }>({ host: 0, guest: 0 });

  // Match history
  const [history, setHistory] = useState<LocalPvpHistoryEntry[]>(() => readLocalPvpHistory());
  const recordedMatchesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const unsub = subscribeFirebaseAuth((u) => {
      setFbUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (routeRoomCode) {
      setActiveRoomCode(routeRoomCode.trim().toUpperCase());
      setLocalMode(null);
    }
  }, [routeRoomCode]);

  // Load server match history if logged into member account
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      try {
        const res = await apiFetch('/api/pvp/my-history');
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data?.matches) && data.matches.length > 0) {
          const mapped: LocalPvpHistoryEntry[] = data.matches.map((m: Record<string, unknown>) => ({
            id: String(m.id ?? m.room_code ?? Date.now()),
            roomCode: String(m.room_code || ''),
            gameType: (m.game_type as PvpGameType) || 'caro',
            opponentName: String(m.opponent_name || 'Đối thủ'),
            outcome: (m.outcome as 'win' | 'loss' | 'draw') || 'draw',
            wagerPoints: Number(m.wager_points || 0),
            pointsDelta: Number(m.points_delta || 0),
            createdAt: String(m.created_at || ''),
          }));
          setHistory(mapped);
        }
      } catch {
        // local fallback already hydrated
      }
    })();
    return () => {
      active = false;
    };
  }, [user, apiFetch]);

  // Subscribe open waiting rooms in lobby
  useEffect(() => {
    if (!fbUser || activeRoomCode) return;
    const unsub = subscribeWaitingPvpRooms(
      (rooms) => setWaitingRooms(rooms),
      () => setWaitingRooms([])
    );
    return unsub;
  }, [fbUser, activeRoomCode]);

  // Subscribe active room
  useEffect(() => {
    if (!fbUser || !activeRoomCode) {
      setRoom(null);
      return;
    }
    setRoomError('');
    const unsub = subscribePvpRoom(
      activeRoomCode,
      (docData) => {
        setRoom(docData);
        if (!docData) {
          setRoomError(isVi ? 'Không tìm thấy mã phòng này hoặc phòng đã đóng.' : 'Room code not found or closed.');
        }
      },
      (err) => {
        setRoomError(err.message);
      }
    );
    return unsub;
  }, [fbUser, activeRoomCode, isVi]);

  const myRole: PvpTurn | 'spectator' = useMemo(() => {
    if (!room || !fbUser) return 'spectator';
    if (room.hostUid === fbUser.uid) return 'host';
    if (room.guestUid === fbUser.uid) return 'guest';
    return 'spectator';
  }, [room, fbUser]);

  // Record finished live match once per rematch iteration
  useEffect(() => {
    if (!room || room.status !== 'finished' || !room.winner || myRole === 'spectator') return;
    const matchKey = `${room.roomCode}-${room.rematchCount}-${room.winner}`;
    if (recordedMatchesRef.current.has(matchKey)) return;
    recordedMatchesRef.current.add(matchKey);

    const outcome: 'win' | 'loss' | 'draw' =
      room.winner === 'draw' ? 'draw' : room.winner === myRole ? 'win' : 'loss';
    const opponentName = myRole === 'host' ? room.guestName || 'Guest' : room.hostName || 'Host';
    const pointsDelta = outcome === 'win' ? Math.max(15, room.wagerPoints) : outcome === 'draw' ? 5 : 0;

    const entry: LocalPvpHistoryEntry = {
      id: matchKey,
      roomCode: room.roomCode,
      gameType: room.gameType,
      opponentName,
      outcome,
      wagerPoints: room.wagerPoints,
      pointsDelta,
      createdAt: new Date().toISOString(),
    };
    setHistory(appendLocalPvpHistory(entry));

    if (user) {
      apiFetch('/api/pvp/record-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode: room.roomCode,
          gameType: room.gameType,
          opponentName,
          outcome,
          wagerPoints: room.wagerPoints,
          scoreSummary: `${room.hostScore}-${room.guestScore}`,
        }),
      }).catch(() => {
        // local history already persisted
      });
    }
  }, [room, myRole, user, apiFetch]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      const res = await signInWithGoogleSmart();
      if (res.error) showToast(res.error);
    } finally {
      setSigningIn(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!fbUser) {
      await handleGoogleSignIn();
      return;
    }
    setCreatingRoom(true);
    try {
      const displayName = user?.fullName || fbUser.displayName || 'ROAR Player';
      const created = await createPvpRoom({
        gameType: selectedGame,
        hostName: displayName,
        wagerPoints,
      });
      setLocalMode(null);
      setActiveRoomCode(created.roomCode);
      navigate(localePath(`/pvp/${created.roomCode}`), { replace: true });
      showToast(
        isVi
          ? `Đã tạo phòng ${created.roomCode}. Gửi link cho bạn bè để vào đấu ngay!`
          : `Room ${created.roomCode} created. Share the link to start!`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tạo phòng.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinRoomByCode = async (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    if (!fbUser) {
      await handleGoogleSignIn();
      return;
    }
    setJoiningRoom(true);
    try {
      const displayName = user?.fullName || fbUser.displayName || 'Challenger';
      await joinPvpRoom(clean, displayName);
      setLocalMode(null);
      setActiveRoomCode(clean);
      navigate(localePath(`/pvp/${clean}`), { replace: true });
    } catch (err) {
      // Even if already a participant or spectator, open the room view
      setActiveRoomCode(clean);
      navigate(localePath(`/pvp/${clean}`), { replace: true });
      if (err instanceof Error) {
        showToast(isVi ? 'Đã mở phòng đấu.' : 'Opened match room.');
      }
    } finally {
      setJoiningRoom(false);
    }
  };

  const handleCopyInviteLink = async (code: string) => {
    const shareUrl = `${window.location.origin}${localePath(`/pvp/${code}`)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      showToast(isVi ? `Đã sao chép link phòng ${code}` : `Copied invite link for ${code}`);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      showToast(shareUrl);
    }
  };

  const startLocalPractice = (game: PvpGameType) => {
    setActiveRoomCode('');
    setRoom(null);
    setLocalMode(game);
    setLocalBoard(createInitialBoard(game));
    setLocalTurn('host');
    setLocalWinner('');
    setLocalLastMove('');
    setLocalScores({ host: 0, guest: 0 });
    setSelectedChessFrom(null);
  };

  // Unified board state for rendering (live room OR local 2P mode)
  const isLive = Boolean(room && activeRoomCode);
  const currentGame: PvpGameType | null = isLive ? room!.gameType : localMode;
  const currentBoard = isLive ? room!.board : localBoard;
  const currentTurn: PvpTurn = isLive ? room!.turn : localTurn;
  const currentWinner: PvpWinner = isLive ? room!.winner : localWinner;
  const currentStatus: PvpRoomStatus = isLive ? room!.status : localWinner ? 'finished' : 'playing';
  const canInteract = isLive
    ? room!.status === 'playing' && myRole === room!.turn
    : Boolean(localMode && !localWinner);

  const commitUnifiedMove = async (next: {
    board: Array<string | number>;
    turn: PvpTurn;
    lastMove: string;
    hostScore: number;
    guestScore: number;
    winner: PvpWinner;
  }) => {
    if (isLive && room) {
      await commitPvpMove(room.roomCode, {
        ...next,
        status: next.winner ? 'finished' : 'playing',
      });
    } else {
      setLocalBoard(next.board);
      setLocalTurn(next.turn);
      setLocalLastMove(next.lastMove);
      setLocalScores({ host: next.hostScore, guest: next.guestScore });
      setLocalWinner(next.winner);
    }
  };

  // --- Caro Click Handler ---
  const handleCaroCellClick = async (idx: number) => {
    if (!canInteract || Number(currentBoard[idx]) !== 0) return;
    const mark = currentTurn === 'host' ? 1 : 2;
    const nextBoard = currentBoard.map((v) => Number(v));
    nextBoard[idx] = mark;
    const winner = checkCaroWinner(nextBoard, idx);
    const nextTurn: PvpTurn = currentTurn === 'host' ? 'guest' : 'host';
    const hostScore = (isLive ? room!.hostScore : localScores.host) + (winner === 'host' ? 1 : 0);
    const guestScore = (isLive ? room!.guestScore : localScores.guest) + (winner === 'guest' ? 1 : 0);
    await commitUnifiedMove({
      board: nextBoard,
      turn: nextTurn,
      lastMove: String(idx),
      hostScore,
      guestScore,
      winner,
    });
  };

  // --- Connect 4 Column Click Handler ---
  const handleConnect4ColumnClick = async (col: number) => {
    if (!canInteract) return;
    const mark: 1 | 2 = currentTurn === 'host' ? 1 : 2;
    const dropped = dropConnect4Piece(currentBoard, col, mark);
    if (!dropped) return;
    const winner = checkConnect4Winner(dropped.nextBoard, dropped.placedIdx);
    const nextTurn: PvpTurn = currentTurn === 'host' ? 'guest' : 'host';
    const hostScore = (isLive ? room!.hostScore : localScores.host) + (winner === 'host' ? 1 : 0);
    const guestScore = (isLive ? room!.guestScore : localScores.guest) + (winner === 'guest' ? 1 : 0);
    await commitUnifiedMove({
      board: dropped.nextBoard,
      turn: nextTurn,
      lastMove: String(dropped.placedIdx),
      hostScore,
      guestScore,
      winner,
    });
  };

  // --- Tactical Mini-Chess 6x6 Click Handler ---
  const chessLegalTargets = useMemo(() => {
    if (currentGame !== 'minichess' || selectedChessFrom === null) return new Set<number>();
    const strBoard = currentBoard.map((v) => String(v || ''));
    return new Set(getMiniChessLegalMoves(strBoard, selectedChessFrom, currentTurn));
  }, [currentGame, selectedChessFrom, currentBoard, currentTurn]);

  const handleMiniChessSquareClick = async (idx: number) => {
    if (!canInteract) return;
    const strBoard = currentBoard.map((v) => String(v || ''));
    const piece = strBoard[idx] || '';

    if (selectedChessFrom !== null && chessLegalTargets.has(idx)) {
      const { nextBoard, winner } = applyMiniChessMove(strBoard, selectedChessFrom, idx, currentTurn);
      const nextTurn: PvpTurn = currentTurn === 'host' ? 'guest' : 'host';
      const hostScore = (isLive ? room!.hostScore : localScores.host) + (winner === 'host' ? 1 : 0);
      const guestScore = (isLive ? room!.guestScore : localScores.guest) + (winner === 'guest' ? 1 : 0);
      setSelectedChessFrom(null);
      await commitUnifiedMove({
        board: nextBoard,
        turn: nextTurn,
        lastMove: `${selectedChessFrom}->${idx}`,
        hostScore,
        guestScore,
        winner,
      });
      return;
    }

    const ownsPiece = currentTurn === 'host' ? isHostPiece(piece) : isGuestPiece(piece);
    if (ownsPiece) {
      setSelectedChessFrom(idx === selectedChessFrom ? null : idx);
    } else {
      setSelectedChessFrom(null);
    }
  };

  // --- Coffee Quiz Battle 1v1 Handler ---
  const quizQuestions = useMemo(
    () => getSeededQuizQuestions(isLive ? room!.roomCode : 'LOCAL-PRACTICE'),
    [isLive, room]
  );

  const handleQuizOptionClick = async (optionIdx: number) => {
    if (!canInteract) return;
    const qIndex = Math.max(0, Math.min(7, Number(currentBoard[0]) || 0));
    const question = quizQuestions[qIndex];
    if (!question) return;
    const isCorrect = optionIdx === question.answer;
    const nextHostScore = (isLive ? room!.hostScore : localScores.host) + (currentTurn === 'host' && isCorrect ? 100 : 0);
    const nextGuestScore = (isLive ? room!.guestScore : localScores.guest) + (currentTurn === 'guest' && isCorrect ? 100 : 0);

    const nextBoard = currentBoard.map((v) => Number(v));
    nextBoard[qIndex + 1] = optionIdx;
    const nextQIndex = qIndex + 1;
    nextBoard[0] = nextQIndex;

    let winner: PvpWinner = '';
    if (nextQIndex >= 8) {
      winner = nextHostScore > nextGuestScore ? 'host' : nextGuestScore > nextHostScore ? 'guest' : 'draw';
    }
    const nextTurn: PvpTurn = currentTurn === 'host' ? 'guest' : 'host';

    await commitUnifiedMove({
      board: nextBoard,
      turn: nextTurn,
      lastMove: `Q${qIndex + 1}:${isCorrect ? 'OK' : 'X'}`,
      hostScore: nextHostScore,
      guestScore: nextGuestScore,
      winner,
    });
  };

  const handleResign = async () => {
    if (!isLive || !room || myRole === 'spectator' || room.status !== 'playing') return;
    const winner: PvpWinner = myRole === 'host' ? 'guest' : 'host';
    await commitPvpMove(room.roomCode, {
      board: room.board,
      turn: room.turn,
      lastMove: 'RESIGN',
      hostScore: room.hostScore,
      guestScore: room.guestScore,
      status: 'finished',
      winner,
    });
  };

  const currentGameInfo = GAME_CATALOG.find((g) => g.id === currentGame) || GAME_CATALOG[0];

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#17261F] dark:text-[#EDF4EF] pb-16">
      {/* Compact Header Strip */}
      <div className="border-b border-[#E4DDD0] dark:border-[#243830] bg-white/85 dark:bg-[#131F1A]/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-widest text-[#8F6E2E] dark:text-[#C6A667]">
              ROAR LIVE ARENA · 1v1 REAL-TIME PVP
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-1 text-[#00552B] dark:text-[#E7F4EC]">
              {isVi ? 'Đấu Trường Trực Tuyến 1v1' : 'Live 1v1 PvP Arena'}
            </h1>
            <p className="text-sm text-[#4A5E54] dark:text-[#A3B8AE] mt-1">
              {isVi
                ? 'Tạo phòng, gửi link mời bạn bè thi đấu trực tiếp theo thời gian thực và lưu lịch sử vào tài khoản ROAR.'
                : 'Create a room, share an invite link, compete in real time, and record match results to your ROAR account.'}
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {authReady && !fbUser && (
              <button
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap transition-colors"
              >
                <LogIn className="w-4 h-4" />
                {signingIn
                  ? isVi ? 'Đang kết nối...' : 'Connecting...'
                  : isVi ? 'Đăng nhập Google để đấu Online' : 'Sign in with Google for Online PvP'}
              </button>
            )}
            {(activeRoomCode || localMode) && (
              <button
                onClick={() => {
                  setActiveRoomCode('');
                  setRoom(null);
                  setLocalMode(null);
                  setSelectedChessFrom(null);
                  navigate(localePath('/pvp'), { replace: true });
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] text-sm font-medium hover:bg-[#EFEAE0] dark:hover:bg-[#1D2D26] whitespace-nowrap"
              >
                <X className="w-4 h-4" />
                {isVi ? 'Về sảnh phòng' : 'Back to Lobby'}
              </button>
            )}
            <Link
              to={localePath('/tro-choi')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] text-sm font-medium hover:bg-[#EFEAE0] dark:hover:bg-[#1D2D26] whitespace-nowrap"
            >
              <Gamepad2 className="w-4 h-4" />
              {isVi ? 'Kho 140+ Game Solo' : '140+ Solo Games'}
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
        {/* ACTIVE MATCH VIEW (LIVE OR LOCAL 2P) */}
        {(activeRoomCode || localMode) ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Board Column */}
            <div className="lg:col-span-8 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-4 sm:p-6 shadow-sm">
              {/* Match Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFEAE0] dark:border-[#243830]">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667]">
                    {isLive
                      ? `${isVi ? 'PHÒNG LIVE' : 'LIVE ROOM'} · ${room!.roomCode}`
                      : isVi
                        ? 'CHẾ ĐỘ CHƠI 2 NGƯỜI CÙNG MÁY (OFFLINE)'
                        : 'LOCAL PASS-AND-PLAY MODE (OFFLINE)'}
                  </div>
                  <h2 className="text-lg font-bold mt-0.5">
                    {isVi ? currentGameInfo.titleVi : currentGameInfo.titleEn}
                  </h2>
                </div>

                {isLive && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopyInviteLink(room!.roomCode)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                      {copiedLink
                        ? isVi ? 'Đã sao chép' : 'Copied'
                        : isVi ? 'Mời bạn bè' : 'Copy Invite Link'}
                    </button>
                    {room!.status === 'playing' && myRole !== 'spectator' && (
                      <button
                        onClick={handleResign}
                        className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                      >
                        {isVi ? 'Nhận thua' : 'Resign'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Error or Auth Gate for direct /pvp/:roomCode links */}
              {!localMode && !fbUser && (
                <div className="py-12 text-center">
                  <Shield className="w-10 h-10 mx-auto text-[#00552B] dark:text-[#C6A667] mb-3" />
                  <h3 className="text-lg font-bold">
                    {isVi ? `Tham gia phòng ${activeRoomCode}` : `Join Room ${activeRoomCode}`}
                  </h3>
                  <p className="text-sm text-[#4A5E54] dark:text-[#A3B8AE] mt-1 max-w-md mx-auto">
                    {isVi
                      ? 'Đăng nhập bằng Google để kết nối đồng bộ thời gian thực với đối thủ.'
                      : 'Sign in with Google to synchronize live moves with your opponent.'}
                  </p>
                  <button
                    onClick={handleGoogleSignIn}
                    className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold"
                  >
                    <LogIn className="w-4 h-4" />
                    {isVi ? 'Đăng nhập Google & Vào Phòng' : 'Sign in with Google & Join'}
                  </button>
                </div>
              )}

              {roomError && !localMode && fbUser && (
                <div className="my-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-sm text-amber-900 dark:text-amber-200">
                  {roomError}
                </div>
              )}

              {/* Waiting for opponent banner */}
              {isLive && room!.status === 'waiting' && (
                <div className="my-6 p-5 rounded-2xl bg-[#F4EFE6] dark:bg-[#1D2D26] border border-[#E4DDD0] dark:border-[#2C4238] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-[#00552B] dark:text-[#C6A667]">
                      {myRole === 'host'
                        ? isVi
                          ? 'Đang chờ đối thủ vào phòng...'
                          : 'Waiting for an opponent to join...'
                        : isVi
                          ? `${room!.hostName} đang chờ bạn vào trận!`
                          : `${room!.hostName} is waiting for your challenge!`}
                    </div>
                    <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-1">
                      {isVi
                        ? `Mã phòng: ${room!.roomCode} · Thưởng giao hữu: ${room!.wagerPoints} điểm ROAR`
                        : `Room code: ${room!.roomCode} · Friendly stake: ${room!.wagerPoints} ROAR pts`}
                    </p>
                  </div>
                  {myRole === 'host' ? (
                    <button
                      onClick={() => handleCopyInviteLink(room!.roomCode)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap"
                    >
                      <Copy className="w-4 h-4" />
                      {isVi ? 'Sao chép link mời' : 'Copy Invite URL'}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleJoinRoomByCode(room!.roomCode)}
                      disabled={joiningRoom}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap"
                    >
                      <Swords className="w-4 h-4" />
                      {isVi ? 'Nhận lời thách đấu' : 'Accept Challenge'}
                    </button>
                  )}
                </div>
              )}

              {/* Turn & Result Banner */}
              {(localMode || (isLive && room!.status !== 'waiting')) && (
                <div className="my-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26]">
                  <div className="text-sm font-semibold">
                    {currentStatus === 'finished' ? (
                      <span className="inline-flex items-center gap-2 text-[#00552B] dark:text-[#C6A667]">
                        <Trophy className="w-4 h-4" />
                        {currentWinner === 'draw'
                          ? isVi ? 'Trận đấu hòa nhau!' : 'Match ended in a draw!'
                          : currentWinner === 'host'
                            ? isVi
                              ? `${isLive ? room!.hostName : 'Người chơi 1'} chiến thắng!`
                              : `${isLive ? room!.hostName : 'Player 1'} wins!`
                            : isVi
                              ? `${isLive ? room!.guestName : 'Người chơi 2'} chiến thắng!`
                              : `${isLive ? room!.guestName : 'Player 2'} wins!`}
                      </span>
                    ) : (
                      <span>
                        {isVi ? 'Lượt hiện tại: ' : 'Current turn: '}
                        <strong className="text-[#00552B] dark:text-[#C6A667]">
                          {currentTurn === 'host'
                            ? isLive ? `${room!.hostName} (Chủ phòng)` : 'Người chơi 1 (X / Trắng)'
                            : isLive ? `${room!.guestName} (Khách)` : 'Người chơi 2 (O / Đen)'}
                        </strong>
                        {isLive && myRole === currentTurn && (
                          <span className="ml-2 text-xs font-bold text-[#8F6E2E] dark:text-[#E5C98B]">
                            · {isVi ? 'Đến lượt bạn!' : 'Your turn!'}
                          </span>
                        )}
                      </span>
                    )}
                  </div>

                  {currentStatus === 'finished' && (
                    <button
                      onClick={() => {
                        if (isLive && room) {
                          requestPvpRematch(room).catch((e) => showToast(e.message));
                        } else if (localMode) {
                          startLocalPractice(localMode);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {isVi ? 'Đấu lại ván mới' : 'Rematch'}
                    </button>
                  )}
                </div>
              )}

              {/* GAME BOARDS */}
              {(localMode || (isLive && room!.status !== 'waiting')) && currentGame === 'caro' && (
                <div className="overflow-x-auto pb-2">
                  <div
                    className="grid gap-0.5 bg-[#D4CBB9] dark:bg-[#2C4238] p-1 rounded-xl mx-auto"
                    style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', maxWidth: 540, minWidth: 330 }}
                  >
                    {currentBoard.slice(0, 225).map((cell, idx) => {
                      const val = Number(cell);
                      const isLast = (isLive ? room!.lastMove : localLastMove) === String(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!canInteract || val !== 0}
                          onClick={() => handleCaroCellClick(idx)}
                          className={`aspect-square flex items-center justify-center text-xs sm:text-sm font-extrabold rounded-[3px] transition-colors ${
                            isLast
                              ? 'bg-[#F5E6C3] dark:bg-[#3A3522]'
                              : 'bg-[#FAF8F3] dark:bg-[#131F1A] hover:bg-[#EFEAE0] dark:hover:bg-[#1E3129]'
                          } ${val === 1 ? 'text-[#00552B] dark:text-[#57D192]' : val === 2 ? 'text-[#B84A39] dark:text-[#F08A78]' : ''}`}
                        >
                          {val === 1 ? 'X' : val === 2 ? 'O' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {(localMode || (isLive && room!.status !== 'waiting')) && currentGame === 'connect4' && (
                <div className="max-w-md mx-auto">
                  {/* Drop column buttons */}
                  <div className="grid grid-cols-7 gap-2 mb-2">
                    {[0, 1, 2, 3, 4, 5, 6].map((col) => (
                      <button
                        key={col}
                        type="button"
                        disabled={!canInteract || Number(currentBoard[col]) !== 0}
                        onClick={() => handleConnect4ColumnClick(col)}
                        className="py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-30 text-white text-xs font-bold tabular-nums"
                      >
                        ↓ {col + 1}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-2 p-3 rounded-2xl bg-[#1A3327] dark:bg-[#0D1A14] border border-[#2C4238]">
                    {currentBoard.slice(0, 42).map((cell, idx) => {
                      const val = Number(cell);
                      const isLast = (isLive ? room!.lastMove : localLastMove) === String(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleConnect4ColumnClick(idx % 7)}
                          disabled={!canInteract}
                          className={`aspect-square rounded-full border-2 transition-transform ${
                            val === 1
                              ? 'bg-[#C6A667] border-[#F2DCAB]'
                              : val === 2
                                ? 'bg-[#C44536] border-[#F39C8E]'
                                : 'bg-[#0E1E16] border-[#264134]'
                          } ${isLast ? 'ring-2 ring-white scale-105' : ''}`}
                          aria-label={`Row ${Math.floor(idx / 7) + 1} Col ${(idx % 7) + 1}`}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              {(localMode || (isLive && room!.status !== 'waiting')) && currentGame === 'minichess' && (
                <div className="max-w-md mx-auto">
                  <div className="grid grid-cols-6 border-2 border-[#00552B] dark:border-[#C6A667] rounded-xl overflow-hidden">
                    {currentBoard.slice(0, 36).map((cell, idx) => {
                      const piece = String(cell || '');
                      const r = Math.floor(idx / 6);
                      const c = idx % 6;
                      const isDarkSquare = (r + c) % 2 === 1;
                      const isSelected = selectedChessFrom === idx;
                      const isLegal = chessLegalTargets.has(idx);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleMiniChessSquareClick(idx)}
                          className={`aspect-square flex items-center justify-center text-2xl sm:text-3xl relative transition-colors ${
                            isSelected
                              ? 'bg-[#C6A667]/80'
                              : isDarkSquare
                                ? 'bg-[#3C6852] dark:bg-[#234133]'
                                : 'bg-[#EFE9DC] dark:bg-[#3A4D43]'
                          }`}
                        >
                          {isLegal && (
                            <span className="absolute inset-2 rounded-full border-2 border-[#C6A667] pointer-events-none" />
                          )}
                          <span
                            className={
                              isHostPiece(piece)
                                ? 'text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]'
                                : 'text-[#141D18] drop-shadow-[0_1px_1px_rgba(255,255,255,0.4)]'
                            }
                          >
                            {CHESS_GLYPHS[piece] || ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-2 text-center">
                    {isVi
                      ? 'Chạm quân cờ của bạn để hiện ô hợp lệ. Quân Trắng = Chủ phòng (đi trước), Quân Đen = Khách.'
                      : 'Tap your piece to see legal squares. White = Host (first), Black = Guest.'}
                  </p>
                </div>
              )}

              {(localMode || (isLive && room!.status !== 'waiting')) && currentGame === 'quiz' && (() => {
                const qIndex = Math.min(7, Math.max(0, Number(currentBoard[0]) || 0));
                const question = quizQuestions[qIndex];
                const hostPts = isLive ? room!.hostScore : localScores.host;
                const guestPts = isLive ? room!.guestScore : localScores.guest;
                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26] flex items-center justify-between">
                        <span className="text-xs font-semibold truncate">
                          {isLive ? room!.hostName : 'Người chơi 1'}
                        </span>
                        <span className="text-lg font-extrabold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                          {hostPts}
                        </span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26] flex items-center justify-between">
                        <span className="text-xs font-semibold truncate">
                          {isLive ? room!.guestName || 'Guest' : 'Người chơi 2'}
                        </span>
                        <span className="text-lg font-extrabold tabular-nums text-[#B84A39] dark:text-[#F08A78]">
                          {guestPts}
                        </span>
                      </div>
                    </div>

                    {currentStatus !== 'finished' && question && (
                      <div className="p-5 rounded-2xl border border-[#E4DDD0] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18]">
                        <div className="text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667] tabular-nums">
                          {isVi ? `CÂU HỎI ${qIndex + 1} / 8` : `QUESTION ${qIndex + 1} / 8`}
                        </div>
                        <h3 className="text-base sm:text-lg font-bold mt-2">
                          {isVi ? question.qVi : question.qEn}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
                          {(isVi ? question.optionsVi : question.optionsEn).map((opt, idx) => (
                            <button
                              key={idx}
                              type="button"
                              disabled={!canInteract}
                              onClick={() => handleQuizOptionClick(idx)}
                              className="text-left p-3.5 rounded-xl border border-[#D9D0BF] dark:border-[#2C4238] bg-white dark:bg-[#16221D] hover:border-[#00552B] dark:hover:border-[#C6A667] disabled:opacity-50 text-sm font-medium transition-colors"
                            >
                              <span className="font-bold mr-2 text-[#00552B] dark:text-[#C6A667]">
                                {String.fromCharCode(65 + idx)}.
                              </span>
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Right Match Sidebar */}
            <div className="lg:col-span-4 space-y-4">
              {isLive && room && (
                <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5 space-y-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667]">
                    {isVi ? 'BẢNG ĐẤU TRỰC TIẾP' : 'LIVE SCOREBOARD'}
                  </div>
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26]">
                      <div>
                        <div className="text-xs text-[#61756B] dark:text-[#96ACA1]">
                          {isVi ? 'Chủ phòng' : 'Host'}
                        </div>
                        <div className="font-bold text-sm">{room.hostName}</div>
                      </div>
                      <div className="text-lg font-extrabold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                        {room.hostScore}
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-xl bg-[#F4EFE6] dark:bg-[#1D2D26]">
                      <div>
                        <div className="text-xs text-[#61756B] dark:text-[#96ACA1]">
                          {isVi ? 'Đối thủ' : 'Challenger'}
                        </div>
                        <div className="font-bold text-sm">
                          {room.guestName || (isVi ? 'Đang chờ...' : 'Waiting...')}
                        </div>
                      </div>
                      <div className="text-lg font-extrabold tabular-nums text-[#B84A39] dark:text-[#F08A78]">
                        {room.guestScore}
                      </div>
                    </div>
                  </div>

                  {room.lastReaction && (
                    <div className="text-xs px-3 py-2 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#E5C98B] font-medium">
                      {room.lastReaction}
                    </div>
                  )}

                  {myRole !== 'spectator' && (
                    <div>
                      <div className="text-xs font-semibold text-[#61756B] dark:text-[#96ACA1] mb-2">
                        {isVi ? 'Gửi biểu cảm nhanh' : 'Quick Reactions'}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {REACTION_CHIPS.map((chip) => (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() =>
                              sendPvpReaction(
                                room.roomCode,
                                `${myRole === 'host' ? room.hostName : room.guestName}: ${isVi ? chip.labelVi : chip.labelEn}`
                              )
                            }
                            className="px-2.5 py-2 rounded-lg border border-[#E4DDD0] dark:border-[#2C4238] text-xs font-medium hover:bg-[#F4EFE6] dark:hover:bg-[#1D2D26] text-left truncate"
                          >
                            {isVi ? chip.labelVi : chip.labelEn}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Quick Switch Local Mode */}
              <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#8F6E2E] dark:text-[#C6A667]">
                  {isVi ? 'LUYỆN TẬP NHANH' : 'QUICK PRACTICE'}
                </div>
                <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-1">
                  {isVi
                    ? 'Chưa có đối thủ online? Thử ngay chế độ 2 người cùng thiết bị (offline).'
                    : 'No online opponent yet? Try local 2-player pass-and-play immediately.'}
                </p>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  {GAME_CATALOG.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => startLocalPractice(g.id)}
                      className="px-3 py-2 rounded-lg border border-[#E4DDD0] dark:border-[#2C4238] text-xs font-semibold hover:border-[#00552B] dark:hover:border-[#C6A667] text-left truncate"
                    >
                      {isVi ? g.titleVi : g.titleEn}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* LOBBY VIEW */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 8 cols: Create Room + Game Picker + Open Rooms */}
            <div className="lg:col-span-8 space-y-6">
              {/* Game Selector Grid */}
              <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-lg font-bold">
                      {isVi ? 'Chọn Bộ Môn Thi Đấu 1v1' : 'Choose a 1v1 Discipline'}
                    </h2>
                    <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-0.5">
                      {isVi
                        ? 'Tất cả 4 bộ môn hỗ trợ đồng bộ thời gian thực qua Firebase và chế độ 2 người cùng máy.'
                        : 'All 4 disciplines support real-time Firebase sync and local pass-and-play.'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {GAME_CATALOG.map((g) => {
                    const active = selectedGame === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setSelectedGame(g.id)}
                        className={`text-left p-4 rounded-xl border transition-colors ${
                          active
                            ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/5 dark:bg-[#C6A667]/10'
                            : 'border-[#E4DDD0] dark:border-[#2C4238] hover:border-[#00552B]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-[#17261F] dark:text-[#EDF4EF]">
                            {isVi ? g.titleVi : g.titleEn}
                          </span>
                          <span className="text-[11px] font-medium text-[#61756B] dark:text-[#96ACA1]">
                            {isVi ? g.metaVi : g.metaEn}
                          </span>
                        </div>
                        <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-1.5 leading-relaxed">
                          {isVi ? g.descVi : g.descEn}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Room Config + Actions */}
                <div className="mt-5 pt-5 border-t border-[#EFEAE0] dark:border-[#243830] flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A5E54] dark:text-[#A3B8AE] mb-1.5">
                      {isVi ? 'Điểm thưởng giao hữu ROAR (0 – 100 điểm)' : 'Friendly ROAR Points Stake (0 – 100 pts)'}
                    </label>
                    <div className="flex items-center gap-2">
                      {[0, 25, 50, 100].map((pts) => (
                        <button
                          key={pts}
                          type="button"
                          onClick={() => setWagerPoints(pts)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums border ${
                            wagerPoints === pts
                              ? 'bg-[#00552B] text-white border-[#00552B]'
                              : 'border-[#D4CBB9] dark:border-[#2C4238] hover:bg-[#EFEAE0] dark:hover:bg-[#1D2D26]'
                          }`}
                        >
                          {pts === 0 ? (isVi ? 'Giao hữu' : 'Casual') : `${pts} pts`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => startLocalPractice(selectedGame)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-sm font-semibold hover:bg-[#00552B]/5 whitespace-nowrap"
                    >
                      <Users className="w-4 h-4" />
                      {isVi ? 'Chơi 2 người cùng máy' : 'Local 2-Player'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCreateRoom}
                      disabled={creatingRoom}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      {creatingRoom
                        ? isVi ? 'Đang tạo phòng...' : 'Creating...'
                        : isVi ? 'Tạo Phòng Online 1v1' : 'Create Online 1v1 Room'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Open Waiting Rooms */}
              <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 text-[#C6A667]" />
                    <h2 className="text-base font-bold">
                      {isVi ? 'Phòng Đang Mở Chờ Đối Thủ' : 'Open Rooms Waiting for Challengers'}
                    </h2>
                  </div>
                  <span className="text-xs text-[#61756B] dark:text-[#96ACA1] tabular-nums">
                    {waitingRooms.length} {isVi ? 'phòng sẵn sàng' : 'open rooms'}
                  </span>
                </div>

                {!fbUser ? (
                  <div className="py-8 text-center text-sm text-[#4A5E54] dark:text-[#A3B8AE]">
                    {isVi
                      ? 'Đăng nhập Google ở góc trên để xem danh sách phòng đang mở trực tuyến.'
                      : 'Sign in with Google above to browse live open rooms.'}
                  </div>
                ) : waitingRooms.length === 0 ? (
                  <div className="py-8 text-center text-sm text-[#4A5E54] dark:text-[#A3B8AE]">
                    {isVi
                      ? 'Hiện chưa có phòng chờ nào. Hãy tạo phòng mới và gửi link cho bạn bè!'
                      : 'No open waiting rooms right now. Create a room and invite a friend!'}
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFEAE0] dark:divide-[#243830]">
                    {waitingRooms.map((r) => {
                      const gameMeta = GAME_CATALOG.find((g) => g.id === r.gameType);
                      const isMine = fbUser.uid === r.hostUid;
                      return (
                        <div key={r.roomCode} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-bold text-sm">
                              {isVi ? gameMeta?.titleVi : gameMeta?.titleEn} ·{' '}
                              <span className="font-mono text-[#00552B] dark:text-[#C6A667]">{r.roomCode}</span>
                            </div>
                            <div className="text-xs text-[#61756B] dark:text-[#96ACA1] mt-0.5">
                              {isVi ? 'Chủ phòng' : 'Host'}: {r.hostName} · {r.wagerPoints} pts
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              isMine
                                ? (setActiveRoomCode(r.roomCode), navigate(localePath(`/pvp/${r.roomCode}`)))
                                : handleJoinRoomByCode(r.roomCode)
                            }
                            className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
                          >
                            {isMine
                              ? isVi ? 'Vào lại phòng' : 'Re-enter'
                              : isVi ? 'Thách đấu ngay' : 'Challenge Now'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 cols: Join by Code + Match History */}
            <div className="lg:col-span-4 space-y-5">
              {/* Join by Room Code */}
              <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C6A667]" />
                  {isVi ? 'Vào Phòng Bằng Mã' : 'Join by Room Code'}
                </h3>
                <p className="text-xs text-[#4A5E54] dark:text-[#A3B8AE] mt-1">
                  {isVi
                    ? 'Nhập mã do bạn bè gửi (ví dụ: ROAR-8K2P).'
                    : 'Enter a room code shared by a friend (e.g., ROAR-8K2P).'}
                </p>
                <div className="flex gap-2 mt-3">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="ROAR-XXXX"
                    className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[#D4CBB9] dark:border-[#2C4238] bg-[#FAF8F3] dark:bg-[#121D18] text-sm font-mono uppercase focus:outline-none focus:border-[#00552B]"
                  />
                  <button
                    type="button"
                    disabled={!joinCodeInput.trim() || joiningRoom}
                    onClick={() => handleJoinRoomByCode(joinCodeInput)}
                    className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-40 text-white text-sm font-semibold whitespace-nowrap"
                  >
                    {isVi ? 'Vào' : 'Join'}
                  </button>
                </div>
              </div>

              {/* Match History */}
              <div className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <History className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                    {isVi ? 'Lịch Sử Đấu 1v1' : 'Recent 1v1 History'}
                  </h3>
                  <span className="text-xs text-[#61756B] dark:text-[#96ACA1] tabular-nums">
                    {history.length} {isVi ? 'trận' : 'matches'}
                  </span>
                </div>
                {history.length === 0 ? (
                  <p className="text-xs text-[#61756B] dark:text-[#96ACA1] py-4">
                    {isVi
                      ? 'Hoàn tất ván đấu 1v1 đầu tiên để lưu thành tích vào tài khoản ROAR của bạn.'
                      : 'Complete your first 1v1 match to build your ROAR duel record.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#EFEAE0] dark:divide-[#243830]">
                    {history.slice(0, 8).map((item) => (
                      <div key={item.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-semibold truncate">
                            vs {item.opponentName} · {item.gameType.toUpperCase()}
                          </div>
                          <div className="text-[#61756B] dark:text-[#96ACA1] font-mono text-[11px]">
                            {item.roomCode}
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div
                            className={`font-bold ${
                              item.outcome === 'win'
                                ? 'text-[#00552B] dark:text-[#57D192]'
                                : item.outcome === 'loss'
                                  ? 'text-[#B84A39] dark:text-[#F08A78]'
                                  : 'text-[#8F6E2E] dark:text-[#C6A667]'
                            }`}
                          >
                            {item.outcome === 'win'
                              ? isVi ? 'THẮNG' : 'WIN'
                              : item.outcome === 'loss'
                                ? isVi ? 'THUA' : 'LOSS'
                                : isVi ? 'HÒA' : 'DRAW'}
                          </div>
                          {item.pointsDelta > 0 && (
                            <div className="text-[11px] text-[#8F6E2E] dark:text-[#C6A667]">
                              +{item.pointsDelta} pts
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Reward Info */}
              <div className="p-4 rounded-2xl bg-[#00552B] text-white">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#E5C98B]">
                  <Crown className="w-4 h-4" />
                  {isVi ? 'ĐẶC QUYỀN THÀNH VIÊN ROAR' : 'ROAR MEMBER REWARDS'}
                </div>
                <p className="text-xs text-white/85 mt-1.5 leading-relaxed">
                  {isVi
                    ? 'Thành viên đăng nhập tài khoản ROAR khi chiến thắng trận 1v1 sẽ tự động được cộng điểm thưởng vào lịch sử tài khoản để đổi voucher cà phê rang xay.'
                    : 'Signed-in ROAR members automatically earn loyalty points on 1v1 victories, redeemable for roasted coffee vouchers.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
