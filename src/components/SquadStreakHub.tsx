import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck2, Check, Copy, Crown, Flame, Gift, Plus, Share2, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';

interface SquadMember {
  userId: number;
  displayName: string;
  isLeader: boolean;
  checkedInToday: boolean;
}

interface SquadData {
  id: number;
  code: string;
  name: string;
  streakDays: number;
  cycleProgress: number;
  checkedInTodayCount: number;
  maxMembers: number;
  myCheckedInToday: boolean;
  chestAvailable: boolean;
  members: SquadMember[];
}

export const SquadStreakHub: React.FC = () => {
  const { t, localePath } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const { apiFetch, user, showToast, refreshUser, setPendingVoucherCode } = useStore();

  const [mySquad, setMySquad] = useState<SquadData | null>(null);
  const [invitedSquad, setInvitedSquad] = useState<SquadData | null>(null);
  const [loading, setLoading] = useState(true);
  const [newSquadName, setNewSquadName] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState(searchParams.get('squad') || '');
  const [busy, setBusy] = useState(false);

  const inviteParam = searchParams.get('squad') || '';

  const loadSquad = useCallback(async () => {
    try {
      const qs = inviteParam ? `?code=${encodeURIComponent(inviteParam)}` : '';
      const res = await apiFetch(`/api/viral/squad${qs}`);
      if (res.ok) {
        const d = await res.json();
        setMySquad(d.mySquad || null);
        setInvitedSquad(d.invitedSquad || null);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, inviteParam]);

  useEffect(() => {
    void loadSquad();
  }, [loadSquad, user?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast(t('Vui lòng đăng nhập để lập Tổ Đội Điểm Danh!', 'Please sign in to create a Squad!'));
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/api/viral/squad/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newSquadName.trim() }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể tạo tổ đội.', 'Could not create squad.'));
        return;
      }
      setMySquad(d.squad);
      setNewSquadName('');
      showToast(t(`Đã lập Tổ Đội "${d.squad.name}" (${d.squad.code})! Gửi mã cho 2–4 người bạn cùng điểm danh nhé.`, `Created Squad "${d.squad.name}" (${d.squad.code})!`));
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (codeOverride?: string) => {
    if (!user) {
      showToast(t('Vui lòng đăng nhập để gia nhập Tổ Đội!', 'Sign in to join this Squad!'));
      return;
    }
    const code = (codeOverride || joinCodeInput).trim().toUpperCase();
    if (!code) return;
    setBusy(true);
    try {
      const res = await apiFetch('/api/viral/squad/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể gia nhập tổ đội.', 'Could not join squad.'));
        return;
      }
      setMySquad(d.squad);
      setInvitedSquad(null);
      const next = new URLSearchParams(searchParams);
      next.delete('squad');
      setSearchParams(next, { replace: true });
      showToast(t(`Gia nhập thành công Tổ Đội "${d.squad.name}"!`, `Joined Squad "${d.squad.name}"!`));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckin = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const res = await apiFetch('/api/viral/squad/checkin', { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể điểm danh lúc này.', 'Could not check in.'));
        return;
      }
      setMySquad(d.squad);
      showToast(t(`Điểm danh Tổ Đội thành công: +${d.pointsAwarded} điểm ROAR!`, `Squad check-in complete: +${d.pointsAwarded} ROAR pts!`));
      await refreshUser();
    } finally {
      setBusy(false);
    }
  };

  const handleClaimChest = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const res = await apiFetch('/api/viral/squad/claim-chest', { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Chưa đủ 7 ngày mở Rương.', 'Need a 7-day streak to open chest.'));
        return;
      }
      setMySquad(d.squad);
      if (d.voucherCode) setPendingVoucherCode(d.voucherCode);
      showToast(t(`Mở Rương Tổ Đội thành công: +100 điểm & mã Freeship ${d.voucherCode}!`, `Opened Squad Chest: +100 pts & Freeship ${d.voucherCode}!`));
      await refreshUser();
    } finally {
      setBusy(false);
    }
  };

  const shareInviteLink = async (sq: SquadData) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const url = `${origin}${localePath('/to-doi-diem-danh')}?squad=${encodeURIComponent(sq.code)}`;
    const text = t(
      `Vào Tổ Đội Điểm Danh "${sq.name}" (Mã: ${sq.code}) cùng mình trên ROAR COFFEE® để nhận +100 điểm & Freeship nhóm 7 ngày: ${url}`,
      `Join my ROAR COFFEE® Squad "${sq.name}" (Code: ${sq.code}) for 7-day x2 chest rewards: ${url}`
    );
    await copyShareText(text);
    showToast(t('Đã sao chép lời mời & link Tổ Đội! Gửi ngay vào nhóm Zalo/Messenger.', 'Squad invite link copied! Share to your group chat.'));
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#131F19] p-6 text-center text-xs">
        {t('Đang tải Tổ Đội Điểm Danh...', 'Loading Squad Streak...')}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Incoming Squad Invite */}
      {invitedSquad && !mySquad && (
        <div className="rounded-2xl bg-[#003D25] text-white p-5 border border-[#C6A667]/50 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE047]">
              {t('Lời Mời Gia Nhập Tổ Đội ROAR', 'Squad Streak Invitation')}
            </p>
            <h4 className="text-lg font-black">
              {invitedSquad.name} ({invitedSquad.members.length}/{invitedSquad.maxMembers} {t('thành viên', 'members')})
            </h4>
            <p className="text-xs text-white/75">
              {t(`Chuỗi hiện tại: ${invitedSquad.streakDays} ngày · Điểm danh mỗi sáng nhận +15đ & Rương x2 ngày thứ 7!`, `Current streak: ${invitedSquad.streakDays} days · Daily +15 pts & Day-7 x2 Chest!`)}
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleJoin(invitedSquad.code)}
            className="px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] text-xs font-black cursor-pointer"
          >
            {t('Gia nhập Tổ Đội ngay', 'Join Squad Now')}
          </button>
        </div>
      )}

      {/* Active Squad Dashboard */}
      {mySquad ? (
        <div className="rounded-2xl border border-[#C6A667]/35 bg-gradient-to-br from-[#0A251A] via-[#0E2F21] to-[#061811] text-white p-5 sm:p-6 space-y-5 shadow-xl">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E6C987] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>{t(`TỔ ĐỘI ĐIỂM DANH · MÃ ${mySquad.code}`, `SQUAD STREAK · CODE ${mySquad.code}`)}</span>
              </div>
              <h3 className="mt-1 text-xl sm:text-2xl font-black">{mySquad.name}</h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shareInviteLink(mySquad)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#E6C987]" />
                {t('Rủ bạn / Nhắc điểm danh', 'Invite / Nudge Squad')}
              </button>
            </div>
          </div>

          {/* 7-Day Streak Progress Tracker */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold flex items-center gap-1.5 text-[#FDE047]">
                <Flame className="w-4 h-4" />
                {t(`Chuỗi Tổ Đội: ${mySquad.streakDays} ngày liên tiếp`, `Squad Streak: ${mySquad.streakDays} consecutive days`)}
              </span>
              <span className="text-white/75">
                {t('Đủ 7 ngày → Mở Rương +100 điểm & Mã Freeship cho cả đội', 'Day 7 → Unlock +100 pts & Freeship Chest for everyone')}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {[1, 2, 3, 4, 5, 6, 7].map((day) => {
                const done = mySquad.cycleProgress >= day;
                const isChest = day === 7;
                return (
                  <div
                    key={day}
                    className={`rounded-xl py-2.5 text-center border transition ${
                      done
                        ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                        : isChest
                          ? 'bg-[#C6A667]/15 border-[#C6A667]/50 text-[#FDE047]'
                          : 'bg-white/5 border-white/10 text-white/55'
                    }`}
                  >
                    <div className="text-[10px] font-bold">{t(`N${day}`, `D${day}`)}</div>
                    <div className="mt-1 flex justify-center">
                      {isChest ? (
                        <Gift className="w-4 h-4" />
                      ) : done ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <span className="text-[11px] font-mono">+15</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Teammate Roster */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-white/80">
              {t(
                `Thành viên (${mySquad.members.length}/${mySquad.maxMembers}) · Hôm nay đã điểm danh: ${mySquad.checkedInTodayCount}/${mySquad.members.length}`,
                `Members (${mySquad.members.length}/${mySquad.maxMembers}) · Checked in today: ${mySquad.checkedInTodayCount}/${mySquad.members.length}`
              )}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {mySquad.members.map((m) => (
                <div
                  key={m.userId}
                  className="rounded-xl bg-black/25 border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#C6A667]/20 border border-[#C6A667]/40 flex items-center justify-center text-xs font-black text-[#FDE047] shrink-0">
                      {m.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate flex items-center gap-1">
                        {m.displayName}
                        {m.isLeader && <Crown className="w-3 h-3 text-[#FDE047] shrink-0" />}
                      </p>
                      <p className={`text-[10px] font-semibold ${m.checkedInToday ? 'text-emerald-300' : 'text-amber-300/80'}`}>
                        {m.checkedInToday ? t('Đã điểm danh hôm nay', 'Checked in today') : t('Chưa điểm danh', 'Pending today')}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={busy || mySquad.myCheckedInToday}
              onClick={handleCheckin}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                mySquad.myCheckedInToday
                  ? 'bg-emerald-500/20 text-emerald-200 cursor-default'
                  : 'bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] shadow-lg'
              }`}
            >
              <CalendarCheck2 className="w-4 h-4" />
              <span>
                {mySquad.myCheckedInToday
                  ? t('Đã điểm danh hôm nay (+15đ)', 'Checked In Today (+15 pts)')
                  : t('Điểm Danh Cùng Đội (+15 điểm ROAR)', 'Squad Check-In (+15 ROAR pts)')}
              </span>
            </button>

            {mySquad.chestAvailable && (
              <button
                type="button"
                disabled={busy}
                onClick={handleClaimChest}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#05140E] text-xs sm:text-sm font-black shadow-lg cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                {t('Mở Rương 7 Ngày (+100đ & Freeship)', 'Open Day-7 Chest (+100 pts & Freeship)')}
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                await copyShareText(mySquad.code);
                showToast(t(`Đã sao chép mã Tổ Đội: ${mySquad.code}`, `Copied Squad code: ${mySquad.code}`));
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              {mySquad.code}
            </button>
          </div>
        </div>
      ) : (
        /* Create or Join Squad */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#131F19] p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              <Plus className="w-4 h-4" />
              <span>{t('Lập Tổ Đội Mới (3–5 Người)', 'Create New Squad (3–5 Members)')}</span>
            </div>
            <h4 className="text-base font-black text-[#202020] dark:text-white">
              {t('Tạo Đội Cà Phê Sáng — Nhận Rương x2 Ngày Thứ 7', 'Start a Morning Coffee Squad — Unlock Day-7 x2 Chest')}
            </h4>
            <p className="text-xs text-[#202020]/70 dark:text-white/70">
              {t(
                'Mỗi sáng điểm danh nhận ngay +15 điểm ROAR. Cả nhóm giữ chuỗi 7 ngày mở ngay Rương +100 điểm & Mã Freeship cho từng thành viên.',
                'Check in each morning for +15 ROAR pts. Maintain a 7-day squad streak to unlock +100 pts & Freeship for every member.'
              )}
            </p>
            <input
              type="text"
              maxLength={42}
              value={newSquadName}
              onChange={(e) => setNewSquadName(e.target.value)}
              placeholder={t('VD: Team Robusta Quận 1...', 'e.g. Morning Espresso Crew...')}
              className="w-full rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-black cursor-pointer transition"
            >
              {busy ? t('Đang tạo...', 'Creating...') : t('Lập Tổ Đội Ngay', 'Create Squad')}
            </button>
          </form>

          <div className="rounded-2xl border border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#131F19] p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              <Users className="w-4 h-4" />
              <span>{t('Gia Nhập Bằng Mã Tổ Đội', 'Join By Squad Code')}</span>
            </div>
            <h4 className="text-base font-black text-[#202020] dark:text-white">
              {t('Đã Có Mã Từ Đồng Nghiệp / Bạn Thân?', 'Have a Code From Friends?')}
            </h4>
            <p className="text-xs text-[#202020]/70 dark:text-white/70">
              {t(
                'Nhập mã Tổ Đội (dạng SQ-XXXXX) để gia nhập ngay và cùng kéo chuỗi 7 ngày.',
                'Enter your friend’s Squad Code (SQ-XXXXX) to join immediately.'
              )}
            </p>
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="SQ-XXXXX"
              className="w-full rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-3.5 py-2.5 text-sm font-mono uppercase"
            />
            <button
              type="button"
              disabled={busy || !joinCodeInput.trim()}
              onClick={() => handleJoin()}
              className="w-full py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] text-xs font-black cursor-pointer disabled:opacity-50 transition"
            >
              {t('Gia Nhập Tổ Đội', 'Join Squad')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SquadStreakHub;
