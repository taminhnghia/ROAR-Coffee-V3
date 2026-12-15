import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  Copy,
  Crown,
  Gamepad2,
  Maximize2,
  Minimize2,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  StopCircle,
  Trophy,
  Tv,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface ArenaRoom {
  id: number;
  code: string;
  title: string;
  cafe_name: string;
  game_key: string;
  host_user_id: number;
  host_name: string;
  prize_top1_vi: string;
  prize_top2_vi: string;
  prize_top3_vi: string;
  duration_minutes: number;
  status: 'active' | 'ended';
  starts_at: string;
  ends_at: string;
  player_count?: number;
  top_score?: number;
}

interface ArenaScore {
  id: number;
  player_name: string;
  score: number;
  user_id?: number | null;
  updated_at: string;
}

const ARENA_GAMES = [
  { key: 'roarfrogger', labelVi: 'ROAR Hạt Qua Phố — Highland Crossing 5 Màn', labelEn: 'ROAR Highland Crossing', badge: 'NEW' },
  { key: 'roarinvaders', labelVi: 'ROAR Đại Chiến Sâu Hạt — Roast Invaders 5 Đợt', labelEn: 'ROAR Roast Invaders', badge: 'NEW' },
  { key: 'roarsnakegrid', labelVi: 'ROAR Rắn Hạt Cổ Điển — Espresso Snake 5 Bản Đồ', labelEn: 'ROAR Classic Espresso Snake', badge: 'NEW' },
  { key: 'roarbreakmatch', labelVi: 'ROAR Bóng Bàn Cao Nguyên — Highland Ping-Pong', labelEn: 'ROAR Highland Ping-Pong', badge: 'NEW' },
  { key: 'roartapbrew', labelVi: 'ROAR Nén Cà Phê 15kg — Barista Tamp Pro', labelEn: 'ROAR Barista Tamp Pro', badge: 'NEW' },
  { key: 'roarlattepour', labelVi: 'ROAR Xếp Tầng Bánh & Trà — Café Tray Catcher', labelEn: 'ROAR Café Tray Catcher', badge: 'NEW' },
  { key: 'roarfloodfill', labelVi: 'ROAR Lan Tỏa Hương Vị — Aroma Flood 10×10', labelEn: 'ROAR Aroma Flood 10×10', badge: 'NEW' },
  { key: 'roarmatchpair', labelVi: 'ROAR Xếp Tủ Cà Phê — Café Shelf Sort', labelEn: 'ROAR Café Shelf Sort', badge: 'NEW' },
  { key: 'roarwarcard', labelVi: 'ROAR Đại Chiến Linh Vật — Mascot Card Clash', labelEn: 'ROAR Mascot Card Clash', badge: 'NEW' },
  { key: 'roardecoder', labelVi: 'ROAR Giải Mã Nốt Hương — Coffee Anagram Blitz', labelEn: 'ROAR Coffee Anagram Blitz', badge: 'NEW' },
  { key: 'roarbrewdef', labelVi: 'ROAR Thủ Thành Cao Nguyên — Brew Defense 5 Vòng', labelEn: 'ROAR Highland Brew Defense', badge: 'NEW' },
  { key: 'roarcafejump', labelVi: 'ROAR Hạt Nhảy Tầng Mây — Sky Bean Jump 5 Tầng', labelEn: 'ROAR Highland Sky Jump', badge: 'NEW' },
  { key: 'roarespressoshot', labelVi: 'ROAR Pháo Đạn Espresso — Ricochet 5 Màn', labelEn: 'ROAR Espresso Ricochet', badge: 'NEW' },
  { key: 'roarmusicbeat', labelVi: 'ROAR DJ Nhịp Điệu Rang — Beat Rush 5 Sàn', labelEn: 'ROAR DJ Beat Rush', badge: 'NEW' },
  { key: 'roarflipsaga', labelVi: 'ROAR Nổ Chuỗi Hạt Vàng — Bean Chain Pop 6×6', labelEn: 'ROAR Golden Bean Chain Pop', badge: 'NEW' },
  { key: 'roarsprintcup', labelVi: 'ROAR Shipper Siêu Tốc — Barista Sprint 5 Chặng', labelEn: 'ROAR Barista Sprint', badge: 'NEW' },
  { key: 'roarblackjack', labelVi: 'ROAR Xì Dách Hoàng Gia — Đấu Bài 21 (5 Ván)', labelEn: 'ROAR Royal Blackjack 21', badge: 'NEW' },
  { key: 'roarnonogram', labelVi: 'ROAR Picross Hạt Vàng — Logic Ô Số 6×6', labelEn: 'ROAR Bean Picross 6×6', badge: 'NEW' },
  { key: 'roarpinpoint', labelVi: 'ROAR Săn Đỉnh Espresso — Áp Suất 9-Bar', labelEn: 'ROAR 9-Bar Espresso Dial', badge: 'NEW' },
  { key: 'roarflipcard', labelVi: 'ROAR Đảo Đèn Pha Lê — Lights Out 5×5', labelEn: 'ROAR Highland Lights Out', badge: 'NEW' },
  { key: 'roarmole', labelVi: 'ROAR Bảo Vệ Vườn Cà Phê — Phản Xạ 40s', labelEn: 'ROAR Highland Farm Guard', badge: 'NEW' },
  { key: 'roarvault', labelVi: 'ROAR Giải Mã Két Rang — Mastermind 4 Hạt', labelEn: 'ROAR Mastermind Roast Code', badge: 'NEW' },
  { key: 'roarcybervolley', labelVi: 'ROAR Cyber Volley — Bóng Chuyền Plasma 1v1', labelEn: 'ROAR Cyber Volley Neon 1v1', badge: 'HOT' },
  { key: 'roarholeio', labelVi: 'ROAR Espresso Vortex — Hố Đen Thành Phố 360°', labelEn: 'ROAR Espresso Vortex 360°', badge: 'HOT' },
  { key: 'roargravitydash', labelVi: 'ROAR Gravity Dash — Đảo Trọng Lực Ánh Sáng', labelEn: 'ROAR Gravity Dash Neon', badge: 'HOT' },
  { key: 'roarblockcrush', labelVi: 'ROAR Plasma Ballz — Phá Gạch Nảy Chuỗi 40+ Bi', labelEn: 'ROAR Plasma Ballz Chain', badge: 'HOT' },
  { key: 'roarrhythmbeat', labelVi: 'ROAR Cyber Taiko — Trống Hội Tây Nguyên 3 BPM', labelEn: 'ROAR Cyber Taiko Rhythm', badge: 'BPM' },
  { key: 'roarlasercore', labelVi: 'ROAR Laser Prism — Quang Học Pha Lê 6 Màn', labelEn: 'ROAR Laser Prism Optics', badge: 'IQ' },
  { key: 'roarroasterytycoon', labelVi: 'ROAR Empire — Đế Chế Xưởng Rang 30 Ngày (FULL)', labelEn: 'ROAR Empire Roastery Tycoon (FULL)', badge: 'FULL' },
  { key: 'roarroguedeck', labelVi: 'ROAR Highlands — Chiến Thần Thẻ Bài Roguelike (FULL)', labelEn: 'ROAR Roguelike Deckbuilder (FULL)', badge: 'FULL' },
  { key: 'roardungeonrpg', labelVi: 'ROAR Chronicles — Hầm Ngục Đại Ngàn Action RPG (FULL)', labelEn: 'ROAR Dungeon Action RPG (FULL)', badge: 'FULL' },
  { key: 'roartacticsgrid', labelVi: 'ROAR Tactics — Chiến Thuật 8 Linh Vật 8×6 (FULL)', labelEn: 'ROAR Spirits Tactics RPG (FULL)', badge: 'FULL' },
  { key: 'roarmetroidrun', labelVi: 'ROAR Cyber Express — Hành Động Boss Rush 60fps (FULL)', labelEn: 'ROAR Cyber Express Platformer (FULL)', badge: 'FULL' },
  { key: 'roarcaromaster', labelVi: 'ROAR Cờ Caro Cao Nguyên — Gomoku 13×13 AI', labelEn: 'ROAR Highland Gomoku 13×13', badge: 'NEW' },
  { key: 'roarbaucuatet', labelVi: 'ROAR Bầu Cua Cao Nguyên — Lắc Bát Gốm 3 Xúc Xắc', labelEn: 'ROAR Highland Bầu Cua', badge: 'NEW' },
  { key: 'roarcuppinglab', labelVi: 'ROAR Cupping Master — Thử Nếm Đặc Sản Q-Grader', labelEn: 'ROAR Specialty Cupping Lab', badge: 'NEW' },
  { key: 'roarroastcurve', labelVi: 'ROAR Nhịp Rang 210°C — Trống Rang Thủ Công', labelEn: 'ROAR 210°C Roast Curve Pro', badge: 'NEW' },
  { key: 'roarwordsearch', labelVi: 'ROAR Ô Chữ Cà Phê — Tìm Từ 8×8 Dễ Đọc', labelEn: 'ROAR Coffee Word Search', badge: 'NEW' },
  { key: 'roaroanquan', labelVi: 'ROAR Ô Ăn Quan Cao Nguyên — Dân Gian AI', labelEn: 'ROAR Highland Mancala', badge: 'NEW' },
  { key: 'roarludo', labelVi: 'ROAR Cờ Cá Ngựa Hoàng Gia — Ludo 4 Linh Vật', labelEn: 'ROAR Royal Ludo', badge: 'NEW' },
  { key: 'roardripdraw', labelVi: 'ROAR Drip Draw — Vẽ Đường Dẫn Cốt Phin', labelEn: 'ROAR Drip Draw', badge: 'NEW' },
  { key: 'roarespressopipe', labelVi: 'ROAR Espresso Pipe — Nối Ống Chiết Xuất', labelEn: 'ROAR Espresso Pipe', badge: 'NEW' },
  { key: 'roarothello', labelVi: 'ROAR Cờ Lật Bazan — Othello 8×8', labelEn: 'ROAR Basalt Othello', badge: 'NEW' },
  { key: 'roarsuika', labelVi: 'ROAR Suika Drop — Hợp Hạt Cà Phê', labelEn: 'ROAR Suika Drop', badge: 'HOT' },
  { key: 'roarpenalty', labelVi: 'ROAR Penalty King 3D — Sút Luân Lưu', labelEn: 'ROAR Penalty King 3D', badge: '3D' },
  { key: 'roarnutsort', labelVi: 'ROAR Nut & Cacao Sort — Phân Loại Hạt', labelEn: 'ROAR Nut & Cacao Sort', badge: 'ASMR' },
  { key: 'roardarts', labelVi: 'ROAR Dart Master 501 — Phi Tiêu Quán', labelEn: 'ROAR Dart Master 501', badge: 'PUB' },
  { key: 'roarrhythmchef', labelVi: 'ROAR Rhythm Barista Chef — Phục Vụ Nhạc', labelEn: 'ROAR Rhythm Barista Chef', badge: 'MUSIC' },
  { key: 'neonsaber', labelVi: 'Neon Saber Beat — Chém Nhịp Điệu', labelEn: 'Neon Saber Beat', badge: 'PRO' },
  { key: 'piano', labelVi: 'ROAR Piano Tiles — Đàn Piano Nhịp Điệu', labelEn: 'ROAR Piano Tiles', badge: 'CLASSIC' },
  { key: 'stack', labelVi: 'ROAR Coffee Stack — Xếp Tháp Ly', labelEn: 'ROAR Coffee Stack', badge: 'QUICK' },
];

function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export const CafeArenaPage: React.FC = () => {
  const { code: routeCode } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, showToast } = useStore();

  // Hub state
  const [rooms, setRooms] = useState<ArenaRoom[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Host form state
  const [title, setTitle] = useState('Giải Đấu Quán Cuối Tuần ROAR Cup');
  const [cafeName, setCafeName] = useState('ROAR COFFEE® Showroom');
  const [gameKey, setGameKey] = useState('roarsuika');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [prizeTop1, setPrizeTop1] = useState('1 Ly Cà Phê / Gói Hạt ROAR Miễn Phí');
  const [prizeTop2, setPrizeTop2] = useState('Voucher Giảm 30% Hóa Đơn Tại Quầy');
  const [prizeTop3, setPrizeTop3] = useState('Voucher Giảm 15% + 50 Điểm ROAR');
  const [creating, setCreating] = useState(false);

  // Room detail state
  const [activeRoom, setActiveRoom] = useState<ArenaRoom | null>(null);
  const [scores, setScores] = useState<ArenaScore[]>([]);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [roomError, setRoomError] = useState('');
  const [tvMode, setTvMode] = useState(false);
  const tvContainerRef = useRef<HTMLDivElement | null>(null);

  // Quick score submission state (for walk-in guests)
  const [playerName, setPlayerName] = useState(user?.fullName || '');
  const [manualScore, setManualScore] = useState('');
  const [submittingScore, setSubmittingScore] = useState(false);
  const [closingRoom, setClosingRoom] = useState(false);

  useEffect(() => {
    if (user?.fullName && !playerName) {
      setPlayerName(user.fullName);
    }
  }, [user, playerName]);

  const fetchRoomsList = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const res = await apiFetch('/api/cafe-arena/rooms');
      if (res.ok) {
        const d = await res.json();
        setRooms(Array.isArray(d.rooms) ? d.rooms : []);
      }
    } finally {
      setLoadingRooms(false);
    }
  }, [apiFetch]);

  const fetchRoomDetail = useCallback(
    async (roomCode: string) => {
      try {
        const res = await apiFetch(`/api/cafe-arena/rooms/${encodeURIComponent(roomCode)}`);
        const d = await res.json();
        if (!res.ok) {
          setRoomError(d.error || t('Không tìm thấy phòng đấu QR này.', 'Arena room not found.'));
          setActiveRoom(null);
          return;
        }
        setRoomError('');
        setActiveRoom(d.room);
        setScores(Array.isArray(d.scores) ? d.scores : []);
        setRemainingSeconds(Number(d.remainingSeconds || 0));
      } catch {
        setRoomError(t('Không thể kết nối phòng đấu.', 'Could not connect to arena room.'));
      }
    },
    [apiFetch, t]
  );

  // Hub list load
  useEffect(() => {
    if (!routeCode) {
      setActiveRoom(null);
      void fetchRoomsList();
    }
  }, [routeCode, fetchRoomsList]);

  // Live room polling every 4 seconds
  useEffect(() => {
    if (!routeCode) return;
    void fetchRoomDetail(routeCode);
    const poll = window.setInterval(() => {
      void fetchRoomDetail(routeCode);
    }, 4000);
    return () => window.clearInterval(poll);
  }, [routeCode, fetchRoomDetail]);

  // Smooth 1-second local countdown
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'active' || remainingSeconds <= 0) return;
    const tick = window.setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(tick);
  }, [activeRoom, remainingSeconds]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast(t('Vui lòng đăng nhập để mở Phòng Đấu QR cho quán.', 'Please sign in to host a Live Cafe Arena room.'));
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch('/api/cafe-arena/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          cafeName,
          gameKey,
          durationMinutes,
          prizeTop1Vi: prizeTop1,
          prizeTop2Vi: prizeTop2,
          prizeTop3Vi: prizeTop3,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || t('Không thể tạo phòng đấu.', 'Could not create arena room.'));
        return;
      }
      showToast(t(`Đã mở Phòng Đấu QR #${d.room.code}!`, `Opened QR Arena Room #${d.room.code}!`));
      navigate(localePath(`/cafe-arena/${d.room.code}`));
    } finally {
      setCreating(false);
    }
  };

  const handleManualScoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    const cleanName = playerName.trim();
    if (cleanName.length < 2) {
      showToast(t('Nhập tên hiển thị ít nhất 2 ký tự.', 'Enter a player name (at least 2 chars).'));
      return;
    }
    setSubmittingScore(true);
    try {
      const res = await apiFetch(`/api/cafe-arena/rooms/${encodeURIComponent(activeRoom.code)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerName: cleanName,
          score: Number(manualScore || 0),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || t('Không thể gửi điểm.', 'Failed to submit score.'));
        return;
      }
      setScores(Array.isArray(d.scores) ? d.scores : []);
      setManualScore('');
      showToast(
        t(
          `Đã cập nhật điểm của ${cleanName}! Hạng hiện tại: #${d.rank || 1}`,
          `Updated score for ${cleanName}! Current rank: #${d.rank || 1}`
        )
      );
    } finally {
      setSubmittingScore(false);
    }
  };

  const handleCloseRoom = async () => {
    if (!activeRoom) return;
    setClosingRoom(true);
    try {
      const res = await apiFetch(`/api/cafe-arena/rooms/${encodeURIComponent(activeRoom.code)}/close`, {
        method: 'POST',
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || t('Không thể kết thúc phòng.', 'Could not close room.'));
        return;
      }
      showToast(t('Đã chốt bảng xếp hạng & kết thúc giải đấu!', 'Tournament finalized!'));
      await fetchRoomDetail(activeRoom.code);
    } finally {
      setClosingRoom(false);
    }
  };

  const toggleTvFullscreen = () => {
    const next = !tvMode;
    setTvMode(next);
    if (next && tvContainerRef.current?.requestFullscreen) {
      void tvContainerRef.current.requestFullscreen().catch(() => {});
    } else if (!next && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  };

  const gameMeta = useMemo(
    () => ARENA_GAMES.find((g) => g.key === activeRoom?.game_key) || ARENA_GAMES[0],
    [activeRoom]
  );

  // ---------------- LIVE ROOM VIEW ----------------
  if (routeCode) {
    const roomUrl = typeof window !== 'undefined' ? `${window.location.origin}/cafe-arena/${routeCode.toUpperCase()}` : '';
    const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=8&data=${encodeURIComponent(roomUrl)}`;
    const canHostClose =
      !!user &&
      !!activeRoom &&
      activeRoom.status === 'active' &&
      (Number(user.id) === Number(activeRoom.host_user_id) || user.role === 'admin');

    return (
      <div
        ref={tvContainerRef}
        className={`min-h-screen ${
          tvMode
            ? 'bg-[#08150F] text-white p-6 sm:p-10'
            : 'bg-[#F8F5EF] dark:bg-[#0E1512] py-6 sm:py-8 px-4 sm:px-6'
        }`}
      >
        <div className={tvMode ? 'max-w-[1600px] mx-auto space-y-6' : 'max-w-[1280px] mx-auto space-y-5'}>
          {/* Top bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to={localePath('/cafe-arena')}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:underline ${
                tvMode ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('Tất cả Phòng Đấu QR', 'All Cafe Arena Rooms')}</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(roomUrl);
                  showToast(t('Đã sao chép link mời vào phòng đấu!', 'Copied arena invite link!'));
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  tvMode
                    ? 'border-white/20 text-white hover:bg-white/10'
                    : 'border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]'
                }`}
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t('Chép link mời', 'Copy Invite')}</span>
              </button>

              <button
                type="button"
                onClick={toggleTvFullscreen}
                className="px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111915] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {tvMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Tv className="w-3.5 h-3.5" />}
                <span>{tvMode ? t('Thoát Màn Hình TV', 'Exit TV Mode') : t('Chiếu Màn Hình TV Quán', 'TV Big-Screen Mode')}</span>
              </button>

              {canHostClose && (
                <button
                  type="button"
                  disabled={closingRoom}
                  onClick={handleCloseRoom}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <StopCircle className="w-3.5 h-3.5" />
                  <span>{t('Chốt Giải Ngay', 'End Tournament')}</span>
                </button>
              )}
            </div>
          </div>

          {roomError ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#16221C] border border-red-300 text-center space-y-3">
              <p className="text-sm font-bold text-red-600">{roomError}</p>
              <Link
                to={localePath('/cafe-arena')}
                className="inline-block px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold"
              >
                {t('Quay về Sảnh Phòng Đấu', 'Return to Arena Lobby')}
              </Link>
            </div>
          ) : !activeRoom ? (
            <div className="py-16 text-center text-sm opacity-70">{t('Đang kết nối phòng đấu...', 'Loading live room...')}</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left 4 cols: Room Info + Scannable QR + Prizes + Play CTA */}
              <div
                className={`lg:col-span-4 rounded-2xl p-5 space-y-4 border ${
                  tvMode
                    ? 'bg-[#0F241A] border-[#C6A667]/40'
                    : 'bg-gradient-to-b from-[#003D25] to-[#002818] text-white border-[#C6A667]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                    {activeRoom.cafe_name}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      activeRoom.status === 'active'
                        ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-red-500/20 text-red-200 border border-red-400/40'
                    }`}
                  >
                    {activeRoom.status === 'active' ? t('ĐANG THI ĐẤU LIVE', 'LIVE NOW') : t('ĐÃ KẾT THÚC', 'ENDED')}
                  </span>
                </div>

                <div>
                  <h1 className={`${tvMode ? 'text-2xl' : 'text-xl'} font-bold leading-snug text-white`}>
                    {activeRoom.title}
                  </h1>
                  <p className="text-xs text-[#F3DFB1] mt-1 flex items-center gap-1.5">
                    <Gamepad2 className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? gameMeta.labelVi : gameMeta.labelEn}</span>
                  </p>
                </div>

                {/* Big Countdown + Room Code */}
                <div className="grid grid-cols-2 gap-2.5 text-center">
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                    <p className="text-[10px] uppercase tracking-widest text-white/60">{t('Mã Phòng', 'Room Code')}</p>
                    <p className="text-xl font-mono font-extrabold text-[#C6A667] tracking-widest mt-0.5">
                      {activeRoom.code}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-black/30 border border-white/10">
                    <p className="text-[10px] uppercase tracking-widest text-white/60 flex items-center justify-center gap-1">
                      <Clock className="w-3 h-3" /> {t('Còn lại', 'Timer')}
                    </p>
                    <p className="text-xl font-mono font-extrabold text-white tabular-nums mt-0.5">
                      {activeRoom.status === 'active' ? formatCountdown(remainingSeconds) : '00:00'}
                    </p>
                  </div>
                </div>

                {/* Scannable QR Code */}
                <div className="bg-white rounded-2xl p-4 text-center space-y-2 text-[#111915]">
                  <img
                    src={qrImgUrl}
                    alt={`QR ${activeRoom.code}`}
                    className={`${tvMode ? 'w-56 h-56' : 'w-44 h-44'} mx-auto object-contain`}
                  />
                  <p className="text-xs font-bold text-[#003D25]">
                    {t('Quét QR Bằng Camera Điện Thoại Để Vào Chơi Ngay!', 'Scan QR With Phone Camera To Join Live!')}
                  </p>
                </div>

                {/* Play Game Direct Button */}
                {activeRoom.status === 'active' && (
                  <Link
                    to={localePath(`/play/${activeRoom.game_key}?arena=${activeRoom.code}`)}
                    className="w-full py-3.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111915] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98]"
                  >
                    <Gamepad2 className="w-4 h-4" />
                    <span>{t('Chơi Ngay & Tự Tính Điểm Phòng →', 'Play Now & Sync Room Score →')}</span>
                  </Link>
                )}

                {/* Top 3 Prizes */}
                <div className="space-y-2 pt-2 border-t border-white/15 text-xs">
                  <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C6A667]">
                    {t('Cơ Cấu Giải Thưởng Tại Quán', 'Cafe Tournament Prizes')}
                  </p>
                  <div className="space-y-1.5">
                    <div className="flex items-start gap-2 bg-white/8 rounded-lg p-2">
                      <span className="font-bold text-[#F3DFB1] shrink-0">🥇 Top 1:</span>
                      <span className="text-white/95">{activeRoom.prize_top1_vi}</span>
                    </div>
                    {activeRoom.prize_top2_vi && (
                      <div className="flex items-start gap-2 bg-white/5 rounded-lg p-2">
                        <span className="font-bold text-slate-200 shrink-0">🥈 Top 2:</span>
                        <span className="text-white/85">{activeRoom.prize_top2_vi}</span>
                      </div>
                    )}
                    {activeRoom.prize_top3_vi && (
                      <div className="flex items-start gap-2 bg-white/5 rounded-lg p-2">
                        <span className="font-bold text-amber-300 shrink-0">🥉 Top 3:</span>
                        <span className="text-white/85">{activeRoom.prize_top3_vi}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right 8 cols: Live Auto-Refreshing Leaderboard + Quick Submit */}
              <div className="lg:col-span-8 space-y-4">
                <div
                  className={`rounded-2xl p-5 border ${
                    tvMode
                      ? 'bg-[#0F241A] border-[#C6A667]/35'
                      : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-current/10">
                    <div>
                      <h2 className={`${tvMode ? 'text-2xl' : 'text-lg'} font-bold flex items-center gap-2`}>
                        <Trophy className="w-5 h-5 text-[#C6A667]" />
                        <span>{t('Bảng Xếp Hạng Trực Tiếp (Tự động cập nhật 4s)', 'Live Room Leaderboard (Auto-sync 4s)')}</span>
                      </h2>
                      <p className="text-xs opacity-65 mt-0.5 flex items-center gap-2">
                        <Users className="w-3.5 h-3.5" />
                        <span>
                          {scores.length} {t('người chơi đang thi đấu', 'competitors on board')}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void fetchRoomDetail(activeRoom.code)}
                      className="p-2 rounded-lg border border-current/15 hover:border-[#C6A667] cursor-pointer"
                      title="Refresh"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Top 3 Podium */}
                  {scores.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-4">
                      {scores.slice(0, 3).map((s, idx) => (
                        <div
                          key={s.id}
                          className={`rounded-xl p-4 border text-center space-y-1 ${
                            idx === 0
                              ? 'bg-gradient-to-b from-[#C6A667]/25 to-[#C6A667]/5 border-[#C6A667]'
                              : idx === 1
                                ? 'bg-slate-400/10 border-slate-400/40'
                                : 'bg-amber-600/10 border-amber-600/35'
                          }`}
                        >
                          <div className="text-2xl">{idx === 0 ? '👑' : idx === 1 ? '🥈' : '🥉'}</div>
                          <p className="text-xs font-mono uppercase opacity-70">TOP {idx + 1}</p>
                          <p className={`${tvMode ? 'text-lg' : 'text-sm'} font-extrabold truncate`}>{s.player_name}</p>
                          <p
                            className={`${
                              tvMode ? 'text-3xl' : 'text-2xl'
                            } font-mono font-black text-[#00552B] dark:text-[#C6A667] tabular-nums`}
                          >
                            {Number(s.score || 0).toLocaleString('vi-VN')}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Full Ranking List */}
                  {scores.length === 0 ? (
                    <div className="py-14 text-center space-y-2 opacity-70">
                      <Crown className="w-9 h-9 mx-auto text-[#C6A667]" />
                      <p className="text-sm font-semibold">
                        {t('Chưa có ai ghi điểm! Quét QR và trở thành Top 1 đầu tiên.', 'No scores yet! Scan QR and claim #1 on the leaderboard.')}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-current/10 max-h-[420px] overflow-y-auto">
                      {scores.map((s, idx) => (
                        <div key={s.id} className="py-2.5 px-2 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                                idx === 0
                                  ? 'bg-[#C6A667] text-[#111915]'
                                  : idx === 1
                                    ? 'bg-slate-300 text-slate-900'
                                    : idx === 2
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-current/10'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <span className={`${tvMode ? 'text-base' : 'text-sm'} font-semibold truncate`}>
                              {s.player_name}
                            </span>
                          </div>
                          <span
                            className={`${
                              tvMode ? 'text-xl' : 'text-base'
                            } font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0`}
                          >
                            {Number(s.score || 0).toLocaleString('vi-VN')} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Guest / Referee Score Entry (Hidden in TV mode) */}
                {!tvMode && activeRoom.status === 'active' && (
                  <form
                    onSubmit={handleManualScoreSubmit}
                    className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-end gap-3"
                  >
                    <div className="flex-1 space-y-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                        {t('Tên / Biệt danh khách tại quán', 'Player / Guest Nickname')}
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={32}
                        value={playerName}
                        onChange={(e) => setPlayerName(e.target.value)}
                        placeholder={t('VD: Minh Bàn 04', 'e.g. Alex Table 04')}
                        className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512] text-sm"
                      />
                    </div>
                    <div className="sm:w-40 space-y-1">
                      <label className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                        {t('Điểm ghi nhận', 'Score')}
                      </label>
                      <input
                        type="number"
                        required
                        min={0}
                        max={9999999}
                        value={manualScore}
                        onChange={(e) => setManualScore(e.target.value)}
                        placeholder="1250"
                        className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512] text-sm font-mono tabular-nums"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submittingScore}
                      className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t('Gửi Điểm Lên Bảng', 'Post Score')}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------------- LOBBY & HOST STUDIO VIEW ----------------
  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1512] pb-20">
      {/* Hero Banner */}
      <section className="bg-gradient-to-r from-[#003D25] via-[#00552B] to-[#002818] text-white border-b border-[#C6A667]/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667] flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              <span>{t('ROAR LIVE CAFE ARENA · GIẢI ĐẤU MINI QR TẠI QUÁN', 'ROAR LIVE CAFE ARENA · INSTANT QR TOURNAMENTS')}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight">
              {t('Tạo Phòng Đấu QR Cho Quán Cà Phê & Sự Kiện Trong 10 Giây', 'Launch a Live Cafe QR Mini-Tournament in 10 Seconds')}
            </h1>
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              {t(
                'Chủ quán chọn 1 tựa game ROAR, đặt giải thưởng Top 3 và chiếu mã QR lên TV. Khách ngồi tại quán quét mã bằng điện thoại, chơi trực tiếp và đua bảng xếp hạng thời gian thực!',
                'Hosts pick any flagship ROAR game, set Top-3 cafe prizes, and cast the QR leaderboard to a TV screen. Guests scan, play on mobile, and compete live!'
              )}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = joinCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
                if (clean.length >= 4) navigate(localePath(`/cafe-arena/${clean}`));
              }}
              className="flex items-center gap-2 bg-black/25 p-1.5 rounded-xl border border-white/15"
            >
              <input
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder={t('Nhập mã phòng (6 ký tự)...', 'Room code...')}
                className="bg-transparent px-3 py-2 text-xs font-mono uppercase text-white placeholder:text-white/50 focus:outline-none w-44"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-white text-[#003D25] text-xs font-bold cursor-pointer"
              >
                {t('Vào phòng', 'Join')}
              </button>
            </form>

            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111915] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t('Mở Phòng Đấu QR Mới', 'Create QR Arena Room')}</span>
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Host Create Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreateRoom}
            className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#00552B]/25 dark:border-[#C6A667]/35 p-5 sm:p-6 space-y-4 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-2">
                <Maximize2 className="w-4 h-4" />
                {t('Thiết Lập Phòng Đấu QR Cho Quán / Sự Kiện', 'Configure Live Cafe QR Tournament')}
              </h2>
              {!user && (
                <Link to={localePath('/account')} className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] underline">
                  {t('Đăng nhập để tạo phòng →', 'Sign in to host →')}
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="space-y-1 text-xs lg:col-span-2">
                <span className="font-semibold">{t('Tên Giải Đấu', 'Tournament Title')}</span>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold">{t('Tên Quán / Chi Nhánh', 'Cafe / Venue Name')}</span>
                <input
                  type="text"
                  required
                  value={cafeName}
                  onChange={(e) => setCafeName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold">{t('Thời lượng thi đấu', 'Duration')}</span>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512]"
                >
                  <option value={10}>10 {t('phút (Siêu tốc)', 'min (Blitz)')}</option>
                  <option value={15}>15 {t('phút (Chuẩn quán)', 'min (Standard)')}</option>
                  <option value={30}>30 {t('phút (Mini Cup)', 'min (Mini Cup)')}</option>
                  <option value={60}>60 {t('phút (Giờ vàng)', 'min (Happy Hour)')}</option>
                </select>
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold">{t('Chọn Game Thi Đấu', 'Select Tournament Game')}</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {ARENA_GAMES.map((g) => (
                  <button
                    key={g.key}
                    type="button"
                    onClick={() => setGameKey(g.key)}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-all cursor-pointer ${
                      gameKey === g.key
                        ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/15 font-bold'
                        : 'border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]/50'
                    }`}
                  >
                    <span className="inline-block px-1.5 py-0.5 rounded bg-[#00552B] text-white text-[9px] font-mono mb-1">
                      {g.badge}
                    </span>
                    <p className="leading-snug">{lang === 'vi' ? g.labelVi : g.labelEn}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold">🥇 {t('Giải Top 1', '1st Place Prize')}</span>
                <input
                  type="text"
                  required
                  value={prizeTop1}
                  onChange={(e) => setPrizeTop1(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold">🥈 {t('Giải Top 2', '2nd Place Prize')}</span>
                <input
                  type="text"
                  value={prizeTop2}
                  onChange={(e) => setPrizeTop2(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold">🥉 {t('Giải Top 3', '3rd Place Prize')}</span>
                <input
                  type="text"
                  value={prizeTop3}
                  onChange={(e) => setPrizeTop3(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#FAF9F6] dark:bg-[#0E1512]"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                className="px-4 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
              >
                {t('Đóng', 'Cancel')}
              </button>
              <button
                type="submit"
                disabled={creating || !user}
                className="px-5 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {creating ? t('Đang khởi tạo QR...', 'Generating QR...') : t('Phát Hành Mã QR & Mở Phòng Ngay →', 'Launch QR Room Now →')}
              </button>
            </div>
          </form>
        )}

        {/* Active & Recent Rooms Directory */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Các Phòng Đấu Đang Diễn Ra & Gần Đây', 'Active & Recent Cafe Tournament Rooms')}</span>
            </h2>
            <button
              type="button"
              onClick={() => void fetchRoomsList()}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
              <span>{t('Làm mới', 'Refresh')}</span>
            </button>
          </div>

          {rooms.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-10 text-center space-y-3">
              <QrCode className="w-10 h-10 mx-auto text-[#00552B]/50 dark:text-[#C6A667]/60" />
              <p className="text-sm font-semibold">
                {t('Chưa có phòng đấu QR nào đang mở. Hãy là quán đầu tiên khởi tạo giải đấu!', 'No live QR rooms yet. Create the first cafe tournament above!')}
              </p>
              <button
                type="button"
                onClick={() => setShowCreateForm(true)}
                className="px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold cursor-pointer"
              >
                + {t('Tạo Phòng Đấu QR Đầu Tiên', 'Create First QR Room')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((r) => {
                const gm = ARENA_GAMES.find((g) => g.key === r.game_key);
                return (
                  <Link
                    key={r.code}
                    to={localePath(`/cafe-arena/${r.code}`)}
                    className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B] dark:hover:border-[#C6A667] p-4 space-y-3 transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-extrabold text-[#00552B] dark:text-[#C6A667]">
                          #{r.code}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/35 dark:text-emerald-300'
                              : 'bg-black/8 dark:bg-white/10 opacity-65'
                          }`}
                        >
                          {r.status === 'active' ? t('Đang diễn ra', 'Live') : t('Đã kết thúc', 'Ended')}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-1">{r.title}</h3>
                      <p className="text-xs opacity-70">{r.cafe_name}</p>
                      <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                        🎮 {gm ? (lang === 'vi' ? gm.labelVi : gm.labelEn) : r.game_key}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between text-[11px] opacity-75 tabular-nums">
                      <span>👥 {r.player_count || 0} {t('người chơi', 'players')}</span>
                      <span>🏆 Top: {Number(r.top_score || 0).toLocaleString('vi-VN')}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
