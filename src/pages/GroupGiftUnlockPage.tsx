import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  QrCode,
  Share2,
  Sparkles,
  Ticket,
  UserPlus,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface GroupUnlockRoom {
  roomId: string;
  hostName: string;
  perkId: 'voucher50k' | 'drip10free';
  supporters: string[];
  createdAt: string;
}

const STORAGE_KEY = 'roar_group_unlock_rooms_v1';

const PERK_OPTIONS = {
  voucher50k: {
    code: 'ROARNHOM50',
    titleVi: 'Mã Giảm 50.000₫ (Áp dụng cho cả 3 người)',
    titleEn: '50,000 VND Off Voucher (For All 3 Friends)',
    descVi: 'Áp dụng cho đơn cà phê rang mộc / Combo từ 350.000₫ tại ROAR COFFEE®.',
    descEn: 'Valid on pure-roasted coffee or bundles from 350,000 VND.',
  },
  drip10free: {
    code: 'ROARPHINGIAY0D',
    titleVi: 'Tặng Hộp 10 Phin Giấy 0₫ Kèm Đơn (Cả 3 người)',
    titleEn: 'Free 10-Pack Drip Bag Box With Order (All 3)',
    descVi: 'Tặng miễn phí hộp 10 Phin Giấy ROAR trị giá 119.000₫ khi đặt Combo từ 490.000₫.',
    descEn: 'Complimentary 10-pack ROAR Drip Bag box (119K value) with orders from 490,000 VND.',
  },
} as const;

function readRooms(): Record<string, GroupUnlockRoom> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, GroupUnlockRoom>) : {};
  } catch {
    return {};
  }
}

function saveRoom(room: GroupUnlockRoom) {
  try {
    const all = readRooms();
    all[room.roomId] = room;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'ROAR';
  for (let i = 0; i < 4; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export const GroupGiftUnlockPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { showToast, setPendingVoucherCode } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlRoomId = searchParams.get('room')?.trim().toUpperCase() || '';
  const urlHost = searchParams.get('host')?.trim() || '';
  const urlPerk = (searchParams.get('perk') === 'drip10free' ? 'drip10free' : 'voucher50k') as
    | 'voucher50k'
    | 'drip10free';

  const [hostNameInput, setHostNameInput] = useState('');
  const [selectedPerk, setSelectedPerk] = useState<'voucher50k' | 'drip10free'>(urlPerk);
  const [supporterNameInput, setSupporterNameInput] = useState('');
  const [activeRoom, setActiveRoom] = useState<GroupUnlockRoom | null>(() => {
    const all = readRooms();
    if (urlRoomId) {
      if (all[urlRoomId]) return all[urlRoomId];
      const hydrated: GroupUnlockRoom = {
        roomId: urlRoomId,
        hostName: urlHost || 'Bạn của bạn',
        perkId: urlPerk,
        supporters: [],
        createdAt: new Date().toISOString(),
      };
      saveRoom(hydrated);
      return hydrated;
    }
    const existingList = Object.values(all);
    return existingList.length > 0 ? existingList[existingList.length - 1] : null;
  });
  const [qrUrl, setQrUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const shareLink = useMemo(() => {
    if (!activeRoom) return 'https://roarcoffee.vn/mo-khoa-qua-nhom';
    const params = new URLSearchParams({
      room: activeRoom.roomId,
      host: activeRoom.hostName,
      perk: activeRoom.perkId,
      utm_source: 'group_unlock',
      utm_medium: 'viral_3friend',
    });
    return `https://roarcoffee.vn/mo-khoa-qua-nhom?${params.toString()}`;
  }, [activeRoom]);

  useEffect(() => {
    if (!activeRoom) return;
    let cancelled = false;
    QRCode.toDataURL(shareLink, {
      width: 280,
      margin: 2,
      color: { dark: '#003D25', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeRoom, shareLink]);

  const perkMeta = activeRoom ? PERK_OPTIONS[activeRoom.perkId] : PERK_OPTIONS[selectedPerk];
  const totalSlots = 3;
  const filledSlots = activeRoom ? Math.min(totalSlots, 1 + activeRoom.supporters.length) : 0;
  const isUnlocked = filledSlots >= totalSlots;

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHost = hostNameInput.trim() || 'Thành viên ROAR';
    const nextRoom: GroupUnlockRoom = {
      roomId: generateRoomCode(),
      hostName: cleanHost,
      perkId: selectedPerk,
      supporters: [],
      createdAt: new Date().toISOString(),
    };
    saveRoom(nextRoom);
    setActiveRoom(nextRoom);
    setSearchParams({ room: nextRoom.roomId, host: nextRoom.hostName, perk: nextRoom.perkId });
    showToast(t('Đã mở Hộp Quà Nhóm 3 Người — gửi link cho 2 người bạn ngay!', '3-Friend Gift Box created — invite 2 friends now!'));
  };

  const handleSupportRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom) return;
    const friendName = supporterNameInput.trim() || `Đồng đội #${activeRoom.supporters.length + 1}`;
    if (activeRoom.supporters.length >= 2) {
      setPendingVoucherCode(perkMeta.code);
      showToast(t(`Hộp quà đã mở khóa! Đã lưu mã ${perkMeta.code}.`, `Unlocked! Code ${perkMeta.code} saved.`));
      return;
    }
    const updated: GroupUnlockRoom = {
      ...activeRoom,
      supporters: [...activeRoom.supporters, friendName],
    };
    saveRoom(updated);
    setActiveRoom(updated);
    setSupporterNameInput('');
    if (updated.supporters.length >= 2) {
      setPendingVoucherCode(perkMeta.code);
      showToast(
        t(
          `🎉 CHÚC MỪNG! Đủ 3/3 người — đã mở khóa mã ${perkMeta.code} cho cả nhóm!`,
          `🎉 UNLOCKED 3/3! Code ${perkMeta.code} is now active for your group!`
        )
      );
    } else {
      showToast(
        t(
          `Đã tiếp sức thành công (2/3)! Chỉ cần thêm 1 người bạn nữa để mở khóa ${perkMeta.code}!`,
          `Joined (2/3)! Just 1 more friend needed to unlock ${perkMeta.code}!`
        )
      );
    }
  };

  const handleCopyInvite = async () => {
    const inviteMsg = `☕️ Bấm tiếp sức giúp ${activeRoom?.hostName || 'mình'} mở khóa ${perkMeta.titleVi} của ROAR COFFEE nhé (chỉ cần đủ 3 người, cả 3 cùng nhận quà):\n👉 ${shareLink}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Mở Khóa Hộp Quà 3 Người — ROAR COFFEE®', text: inviteMsg, url: shareLink });
        return;
      }
      await navigator.clipboard.writeText(inviteMsg);
      setCopiedLink(true);
      showToast(t('Đã chép lời mời kèm link — dán vào Zalo / Messenger nhóm ngay!', 'Invite message copied!'));
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // dismissed
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      {/* Header */}
      <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-8 border border-[#C6A667]/35 space-y-2.5">
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667] font-bold flex items-center gap-1.5">
          <Gift className="w-3.5 h-3.5" />
          ROAR VIRAL GROUP UNLOCK · RỦ 2 BẠN — CẢ 3 CÙNG NHẬN QUÀ
        </p>
        <h1 className="text-2xl sm:text-4xl font-serif font-bold">
          {t('Mở Khóa Hộp Quà Nhóm 3 Người — Nhận Mã 50K hoặc Phin Giấy 0₫', '3-Friend Gift Unlock — Get 50K Off or Free Drip Bags')}
        </h1>
        <p className="text-xs sm:text-sm text-emerald-100/90 max-w-2xl leading-relaxed">
          {t(
            'Mở một phòng quà trong 5 giây và gửi link cho 2 đồng nghiệp hoặc bạn thân. Khi đủ 3/3 người xác nhận, mã ưu đãi độc quyền sẽ tự động mở khóa cho cả nhóm.',
            'Start a gift box in 5 seconds and share with 2 friends or coworkers. Once 3/3 slots fill, everyone unlocks the exclusive ROAR reward.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Create Room or Active Room Board */}
        <div className="lg:col-span-7 space-y-5">
          {activeRoom ? (
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
                    {t('PHÒNG QUÀ MÃ', 'GIFT ROOM')} · {activeRoom.roomId}
                  </p>
                  <h2 className="text-lg sm:text-xl font-serif font-bold text-[#202020] dark:text-white">
                    {lang === 'en' ? perkMeta.titleEn : perkMeta.titleVi}
                  </h2>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                    {lang === 'en' ? perkMeta.descEn : perkMeta.descVi}
                  </p>
                </div>
                <span
                  className={`px-3 py-1.5 rounded-xl font-mono text-xs font-extrabold tabular-nums ${
                    isUnlocked
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300'
                  }`}
                >
                  {filledSlots} / {totalSlots} {t('người', 'friends')}
                </span>
              </div>

              {/* 3 Visual Progress Slots */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { idx: 1, name: activeRoom.hostName, roleVi: 'Chủ phòng', filled: true },
                  {
                    idx: 2,
                    name: activeRoom.supporters[0] || t('Đang chờ bạn #1', 'Waiting Friend #1'),
                    roleVi: 'Tiếp sức #1',
                    filled: Boolean(activeRoom.supporters[0]),
                  },
                  {
                    idx: 3,
                    name: activeRoom.supporters[1] || t('Đang chờ bạn #2', 'Waiting Friend #2'),
                    roleVi: 'Tiếp sức #2',
                    filled: Boolean(activeRoom.supporters[1]),
                  },
                ].map((slot) => (
                  <div
                    key={slot.idx}
                    className={`rounded-2xl p-3.5 text-center border space-y-1.5 ${
                      slot.filled
                        ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-400/60'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-dashed border-[#202020]/20 dark:border-white/20'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 mx-auto rounded-full flex items-center justify-center font-bold text-sm ${
                        slot.filled
                          ? 'bg-[#00552B] text-white'
                          : 'bg-[#202020]/10 dark:bg-white/10 text-[#202020]/45 dark:text-[#F1EFEA]/45'
                      }`}
                    >
                      {slot.filled ? <CheckCircle2 className="w-5 h-5 text-[#C6A667]" /> : <UserPlus className="w-4 h-4" />}
                    </div>
                    <p className="text-xs font-bold text-[#202020] dark:text-white truncate">{slot.name}</p>
                    <p className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{slot.roleVi}</p>
                  </div>
                ))}
              </div>

              {/* Unlocked Reward Box OR Support Join Form */}
              {isUnlocked ? (
                <div className="rounded-2xl bg-[#003D25] text-white p-5 border border-[#C6A667]/45 space-y-3">
                  <p className="text-xs font-mono uppercase tracking-wider text-[#C6A667] font-bold flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    {t('ĐÃ MỞ KHÓA THÀNH CÔNG CHO CẢ 3 NGƯỜI!', 'UNLOCKED FOR ALL 3 MEMBERS!')}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-black/25 rounded-xl p-3.5 border border-white/15">
                    <div>
                      <p className="text-[10.5px] text-emerald-100/75">{t('Mã ưu đãi độc quyền nhóm', 'Group Exclusive Code')}</p>
                      <p className="text-2xl font-mono font-extrabold text-[#E5C98B] tracking-wider">{perkMeta.code}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPendingVoucherCode(perkMeta.code);
                          navigator.clipboard?.writeText(perkMeta.code).catch(() => {});
                          showToast(t(`Đã lưu & copy mã ${perkMeta.code}!`, `Saved & copied ${perkMeta.code}!`));
                        }}
                        className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <Copy className="w-3.5 h-3.5" /> {t('Lưu & Copy mã', 'Save Code')}
                      </button>
                      <Link
                        to={localePath('/mua-ngay')}
                        className="px-4 py-2 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        {t('Đặt hàng áp mã ngay', 'Redeem Now')} <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSupportRoom} className="rounded-2xl bg-[#F8F5EF] dark:bg-[#0E1512] p-4 border border-[#202020]/10 dark:border-white/10 space-y-3">
                  <p className="text-xs font-bold text-[#003D25] dark:text-[#C6A667]">
                    {t(
                      `Còn thiếu ${totalSlots - filledSlots} người tiếp sức nữa! (Bạn bè nhận link nhập tên bên dưới để cùng nhận mã)`,
                      `${totalSlots - filledSlots} more friend(s) needed! Enter your name below to help unlock:`
                    )}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={supporterNameInput}
                      onChange={(e) => setSupporterNameInput(e.target.value)}
                      placeholder={t('Nhập tên bạn hoặc đồng nghiệp...', 'Enter friend or coworker name...')}
                      className="flex-1 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 px-3.5 py-2.5 text-xs sm:text-sm"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer shrink-0 inline-flex items-center justify-center gap-1.5"
                    >
                      <Users className="w-4 h-4 text-[#C6A667]" />
                      <span>{t('Bấm Tiếp Sức Mở Khóa', 'Join & Help Unlock')}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Share Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-bold cursor-pointer"
                >
                  {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                  <span>{copiedLink ? t('Đã copy lời mời!', 'Invite Copied!') : t('Gửi Link Rủ Bạn Qua Zalo / Messenger', 'Send Invite to Zalo / Friends')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoom(null);
                    setSearchParams({});
                  }}
                  className="text-xs font-semibold text-[#202020]/60 dark:text-[#F1EFEA]/60 hover:text-[#00552B] underline cursor-pointer"
                >
                  {t('Tạo phòng quà mới của riêng bạn', 'Create your own new gift room')}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleCreateRoom}
              className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-sm"
            >
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
                  {t('BƯỚC 1 · CHỌN QUÀ & MỞ PHÒNG', 'STEP 1 · PICK REWARD & OPEN ROOM')}
                </p>
                <h2 className="text-lg font-serif font-bold text-[#202020] dark:text-white">
                  {t('Mở Hộp Quà 3 Người Của Bạn', 'Open Your 3-Friend Gift Box')}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['voucher50k', 'drip10free'] as const).map((key) => {
                  const meta = PERK_OPTIONS[key];
                  const active = selectedPerk === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedPerk(key)}
                      className={`text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                        active
                          ? 'bg-[#003D25] text-white border-[#C6A667]'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/12'
                      }`}
                    >
                      <p className={`text-[10.5px] font-mono font-bold ${active ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                        {meta.code}
                      </p>
                      <p className="text-xs sm:text-sm font-bold leading-snug">
                        {lang === 'en' ? meta.titleEn : meta.titleVi}
                      </p>
                      <p className={`text-[11px] ${active ? 'text-emerald-100/80' : 'text-[#202020]/65 dark:text-[#F1EFEA]/65'}`}>
                        {lang === 'en' ? meta.descEn : meta.descVi}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#202020] dark:text-white">
                  {t('Tên hiển thị của bạn (để bạn bè nhận ra khi mở link)', 'Your Display Name')}
                </label>
                <input
                  type="text"
                  required
                  value={hostNameInput}
                  onChange={(e) => setHostNameInput(e.target.value)}
                  placeholder={t('VD: Minh Anh · Team Marketing', 'e.g., Alex · Product Team')}
                  className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3.5 py-2.5 text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Ticket className="w-4 h-4 text-[#C6A667]" />
                <span>{t('Tạo Link Mời 2 Người Bạn Ngay', 'Create 2-Friend Invite Link Now')}</span>
              </button>
            </form>
          )}
        </div>

        {/* Right: Scannable Office QR + How It Works */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-[#003D25] text-white p-5 border border-[#C6A667]/30 flex flex-col items-center text-center space-y-3">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#C6A667] font-bold flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5" />
              {t('QUÉT QR TẠI VĂN PHÒNG / QUÁN', 'SCAN AT OFFICE OR CAFÉ')}
            </p>
            {qrUrl ? (
              <img src={qrUrl} alt="QR Mở Khóa Quà Nhóm ROAR" className="w-44 h-44 rounded-2xl bg-white p-2 shadow-lg" />
            ) : (
              <div className="w-44 h-44 rounded-2xl bg-white/10 flex items-center justify-center">
                <QrCode className="w-12 h-12 text-[#C6A667]" />
              </div>
            )}
            <p className="text-xs text-emerald-100/85 max-w-xs leading-relaxed">
              {t(
                'Đưa mã QR này cho 2 đồng nghiệp bên cạnh quét bằng camera điện thoại — đủ 3/3 người là mở khóa quà ngay lập tức.',
                'Let 2 coworkers scan this QR with their phone camera to fill all 3 slots instantly.'
              )}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-2.5 text-xs">
            <p className="font-bold text-[#003D25] dark:text-[#C6A667] uppercase tracking-wider text-[11px]">
              {t('Thể lệ siêu đơn giản', 'How It Works')}
            </p>
            <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80">1. {t('Chọn ưu đãi muốn mở khóa (Giảm 50K hoặc Tặng hộp 10 Phin Giấy 0₫).', 'Pick your reward (50K off or Free 10-Pack Drip Bags).')}</p>
            <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80">2. {t('Gửi link vào nhóm Zalo / Messenger hoặc đưa mã QR cho 2 người bạn quét.', 'Share the link or QR with 2 friends.')}</p>
            <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80">3. {t('Đủ 3/3 người: Mã ưu đãi tự động lưu vào giỏ hàng của cả 3 thành viên.', 'At 3/3, the exclusive voucher unlocks for all 3 members.')}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
