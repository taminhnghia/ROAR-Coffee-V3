import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Gift,
  Share2,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { gameSound } from './RoarGamesSound';

interface CommunityReferralHubProps {
  lang: string;
  user: any | null;
  activeGameTitle: string;
  activeGameSlug: string;
  apiFetch: (path: string, init?: RequestInit) => Promise<Response>;
  onRequireLogin: () => void;
  onNotify?: (msg: string) => void;
  onReferralBonusClaimed?: () => void;
}

interface ReferralInfo {
  referralCode: string;
  totalInvited: number;
  rewardedCount: number;
  totalEarnedVnd: number;
}

interface LeaderboardEntry {
  rank: number;
  name: string;
  invites: number;
  badgeVi: string;
  badgeEn: string;
}

const MILESTONES = [
  { target: 1, rewardVi: 'Voucher 25.000₫ + 2 Lượt Bonus', rewardEn: '25,000₫ Voucher + 2 Bonus Plays', badgeVi: 'Người Kết Nối', badgeEn: 'Connector' },
  { target: 3, rewardVi: '+150 Điểm ROAR + Huy hiệu', rewardEn: '+150 ROAR Points + Badge', badgeVi: 'Đại Sứ Cà Phê', badgeEn: 'Coffee Ambassador' },
  { target: 5, rewardVi: 'Freeship Toàn Quốc + Rương Chill', rewardEn: 'Nationwide Freeship + Chill Chest', badgeVi: 'Thủ Lĩnh Cộng Đồng', badgeEn: 'Squad Captain' },
  { target: 10, rewardVi: 'Tặng Gói Đặc Sản 250g (150K)', rewardEn: 'Free 250g Specialty Bag (150K)', badgeVi: 'Huyền Thoại ROAR', badgeEn: 'ROAR Legend' },
];

function getOrCreateGuestCode(): string {
  try {
    const existing = window.localStorage.getItem('roar_guest_ref_code');
    if (existing) return existing;
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    const code = `ROAR-G${rand}`;
    window.localStorage.setItem('roar_guest_ref_code', code);
    return code;
  } catch {
    return 'ROAR-CLUB';
  }
}

export const CommunityReferralHub: React.FC<CommunityReferralHubProps> = ({
  lang,
  user,
  activeGameTitle,
  activeGameSlug,
  apiFetch,
  onRequireLogin,
  onNotify,
  onReferralBonusClaimed,
}) => {
  const isVi = lang !== 'en';
  const [info, setInfo] = useState<ReferralInfo>(() => ({
    referralCode: user?.referral_code || getOrCreateGuestCode(),
    totalInvited: 0,
    rewardedCount: 0,
    totalEarnedVnd: 0,
  }));
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [incomingRef, setIncomingRef] = useState<{ code: string; referrerName: string } | null>(null);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [applyingCode, setApplyingCode] = useState(false);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  const loadReferralData = useCallback(async () => {
    try {
      const lbRes = await fetch('/api/games/referral-leaderboard');
      if (lbRes.ok) {
        const lbData = await lbRes.json();
        if (Array.isArray(lbData.leaderboard)) setLeaderboard(lbData.leaderboard);
      }
    } catch {
      // keep silent
    }

    if (user) {
      try {
        const res = await apiFetch('/api/account/referral');
        if (res.ok) {
          const data = await res.json();
          setInfo({
            referralCode: data.referralCode || user.referral_code || getOrCreateGuestCode(),
            totalInvited: Number(data.totalInvited || 0),
            rewardedCount: Number(data.rewardedCount || 0),
            totalEarnedVnd: Number(data.totalEarnedVnd || 0),
          });
        }
      } catch {
        // fallback to user code
      }
    }
  }, [user, apiFetch]);

  useEffect(() => {
    void loadReferralData();
  }, [loadReferralData]);

  // Detect ?ref=CODE when arriving from a friend's invite link
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const refParam = (params.get('ref') || window.localStorage.getItem('roar_pending_ref') || '').trim().toUpperCase();
      if (!refParam || refParam === info.referralCode) return;
      window.localStorage.setItem('roar_pending_ref', refParam);
      fetch(`/api/referrals/validate/${encodeURIComponent(refParam)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.valid) {
            setIncomingRef({ code: data.referralCode, referrerName: data.referrerName });
          } else if (params.get('ref')) {
            setIncomingRef({ code: refParam, referrerName: isVi ? 'Bạn thân ROAR' : 'ROAR Friend' });
          }
        })
        .catch(() => {});
    } catch {
      // ignore
    }
  }, [info.referralCode, isVi]);

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${lang === 'en' ? '/en' : ''}/games/${activeGameSlug}?ref=${encodeURIComponent(info.referralCode)}`
      : `https://roarcoffee.vn/games/${activeGameSlug}?ref=${encodeURIComponent(info.referralCode)}`;

  const handleCopy = async (text: string, which: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // fallback
    }
    gameSound.referralCelebrate();
    if (which === 'code') {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
      onNotify?.(isVi ? `Đã sao chép mã giới thiệu ${info.referralCode}!` : `Copied referral code ${info.referralCode}!`);
    } else {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
      onNotify?.(isVi ? 'Đã sao chép link mời bạn chơi game nhận quà!' : 'Copied community game invite link!');
    }
  };

  const handleChallengeShare = async () => {
    const shareText = isVi
      ? `Vào chơi "${activeGameTitle}" cùng mình trên ROAR COFFEE®! Dùng mã ${info.referralCode} nhận ngay Voucher 50.000₫ (ROARREF50K) + lượt chơi săn quà miễn phí:`
      : `Join me playing "${activeGameTitle}" on ROAR COFFEE®! Use code ${info.referralCode} for an instant 50,000 VND voucher + bonus reward plays:`;
    gameSound.referralCelebrate();
    if (navigator.share) {
      try {
        await navigator.share({
          title: `ROAR Games — ${activeGameTitle}`,
          text: shareText,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await handleCopy(`${shareText} ${inviteUrl}`, 'link');
  };

  const handleApplyFriendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = friendCodeInput.trim().toUpperCase();
    if (!clean) return;
    if (clean === info.referralCode) {
      setAppliedMsg(isVi ? 'Bạn không thể tự nhập mã của chính mình nhé!' : 'You cannot apply your own referral code.');
      return;
    }
    setApplyingCode(true);
    setAppliedMsg(null);
    try {
      const res = await apiFetch('/api/games/referral-boost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referralCode: clean }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        gameSound.referralCelebrate();
        window.localStorage.setItem('roar_pending_ref', clean);
        setAppliedMsg(
          data.message ||
            (isVi
              ? `Áp dụng thành công mã ${clean}! Bạn nhận Voucher 50.000₫ (ROARREF50K) & cộng thưởng lượt chơi!`
              : `Code ${clean} applied! Unlocked 50,000 VND voucher (ROARREF50K) & bonus points!`)
        );
        setFriendCodeInput('');
        onReferralBonusClaimed?.();
        void loadReferralData();
      } else {
        setAppliedMsg(data.error || (isVi ? 'Mã giới thiệu chưa hợp lệ.' : 'Invalid referral code.'));
      }
    } catch {
      setAppliedMsg(isVi ? 'Không thể kết nối máy chủ lúc này.' : 'Unable to connect right now.');
    } finally {
      setApplyingCode(false);
    }
  };

  const progressPct = Math.min(100, Math.round((info.totalInvited / 10) * 100));

  return (
    <section className="rounded-2xl bg-gradient-to-br from-[#0A2F1F] via-[#0F3F2A] to-[#1A2E23] text-[#F8F5EF] border border-[#C6A667]/35 p-4 sm:p-5 shadow-md space-y-4">
      {/* Incoming Friend Invite Banner */}
      {incomingRef && (
        <div className="rounded-xl bg-[#C6A667]/20 border border-[#FDE68A]/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <Gift className="w-4 h-4 text-[#FDE68A] shrink-0" />
            <span>
              {isVi ? (
                <>
                  Bạn được <strong className="text-[#FDE68A]">{incomingRef.referrerName}</strong> mời tham gia ROAR Games! Mã quà tặng{' '}
                  <strong className="font-mono text-[#FDE68A]">ROARREF50K</strong> (-50.000₫) đã sẵn sàng.
                </>
              ) : (
                <>
                  Invited by <strong className="text-[#FDE68A]">{incomingRef.referrerName}</strong>! Gift voucher{' '}
                  <strong className="font-mono text-[#FDE68A]">ROARREF50K</strong> (50,000 VND OFF) unlocked.
                </>
              )}
            </span>
          </div>
          {!user && (
            <button
              type="button"
              onClick={onRequireLogin}
              className="px-3 py-1 rounded-lg bg-[#C6A667] text-[#111111] text-[11px] font-extrabold cursor-pointer hover:bg-[#D9BA7B]"
            >
              {isVi ? 'Đăng ký nhận thưởng' : 'Sign Up & Claim'}
            </button>
          )}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FDE68A]">
            <Users className="w-4 h-4" />
            <span>{isVi ? 'Mời Bạn Chơi Game · Mở Rộng Cộng Đồng ROAR' : 'Invite Friends · Grow the ROAR Community'}</span>
          </div>
          <p className="text-xs text-white/75 leading-relaxed">
            {isVi
              ? 'Chia sẻ link game có gắn mã giới thiệu riêng của bạn — bạn bè được giảm ngay 50.000₫ (ROARREF50K) + bạn tích mốc nhận quà cà phê đặc sản & điểm ROAR!'
              : 'Share your personal game invite link — friends get 50,000 VND OFF (ROARREF50K) and you climb the Ambassador Ladder for specialty coffee & ROAR points!'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="px-3 py-1.5 rounded-xl bg-black/30 border border-[#C6A667]/35 text-center">
            <div className="text-[10px] text-white/60 uppercase">{isVi ? 'Đã mời' : 'Invited'}</div>
            <div className="text-sm font-mono font-extrabold text-[#FDE68A]">{info.totalInvited}</div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-black/30 border border-emerald-400/30 text-center">
            <div className="text-[10px] text-white/60 uppercase">{isVi ? 'Quà tích lũy' : 'Earned'}</div>
            <div className="text-sm font-mono font-extrabold text-emerald-300">
              {(info.totalEarnedVnd / 1000).toFixed(0)}K₫
            </div>
          </div>
        </div>
      </div>

      {/* Personal Referral Link & Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-2.5 items-center bg-black/25 rounded-xl p-3 border border-white/10">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-[11px] text-white/70">
            <span>{isVi ? 'Mã giới thiệu của bạn:' : 'Your referral code:'}</span>
            <button
              type="button"
              onClick={() => handleCopy(info.referralCode, 'code')}
              className="inline-flex items-center gap-1 font-mono font-extrabold text-[#FDE68A] hover:underline cursor-pointer"
            >
              <span>{info.referralCode}</span>
              {copiedCode ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
            </button>
          </div>
          <div className="text-[11px] font-mono text-emerald-200/90 truncate">{inviteUrl}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy(inviteUrl, 'link')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/12 hover:bg-white/20 border border-white/15 text-xs font-bold cursor-pointer transition"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5 text-[#FDE68A]" />}
            <span>{copiedLink ? (isVi ? 'Đã copy link' : 'Link Copied') : isVi ? 'Copy link mời' : 'Copy Invite Link'}</span>
          </button>
          <button
            type="button"
            onClick={handleChallengeShare}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#D9BA7B] text-[#111111] text-xs font-extrabold cursor-pointer transition shadow"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{isVi ? 'Thách đấu bạn bè' : 'Challenge Friends'}</span>
          </button>
        </div>
      </div>

      {/* 4-Tier Ambassador Milestone Ladder */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-white/85 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-[#FDE68A]" />
            <span>{isVi ? 'Lộ trình Quà Đại Sứ Cộng Đồng (Mục tiêu 10 bạn)' : 'Community Ambassador Ladder (Goal: 10 Friends)'}</span>
          </span>
          <span className="font-mono text-[#FDE68A] font-bold">{info.totalInvited}/10</span>
        </div>
        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#C6A667] via-emerald-400 to-[#FDE68A] transition-all duration-500"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
          {MILESTONES.map((m) => {
            const unlocked = info.totalInvited >= m.target;
            return (
              <div
                key={m.target}
                className={`rounded-xl p-2.5 border text-left transition ${
                  unlocked
                    ? 'bg-emerald-500/20 border-emerald-400/50'
                    : 'bg-white/[0.05] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-extrabold">
                  <span className={unlocked ? 'text-emerald-300' : 'text-[#FDE68A]'}>
                    {isVi ? `Mốc ${m.target} bạn` : `${m.target} Friends`}
                  </span>
                  {unlocked && <Check className="w-3.5 h-3.5 text-emerald-300" />}
                </div>
                <p className="text-[11px] text-white/85 mt-1 leading-snug">
                  {isVi ? m.rewardVi : m.rewardEn}
                </p>
                <p className="text-[10px] text-white/55 mt-0.5">{isVi ? m.badgeVi : m.badgeEn}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Row: Enter Friend Code + Live Community Squad Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
        <form onSubmit={handleApplyFriendCode} className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#FDE68A]">
            <UserPlus className="w-3.5 h-3.5" />
            <span>{isVi ? 'Nhập mã giới thiệu từ bạn bè (+25 Điểm & Voucher 50K)' : 'Enter Friend Code (+25 Pts & 50K Voucher)'}</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={friendCodeInput}
              onChange={(e) => setFriendCodeInput(e.target.value.toUpperCase())}
              placeholder={isVi ? 'VD: ROAR-AB12CD' : 'e.g. ROAR-AB12CD'}
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-xs font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-[#C6A667]"
            />
            <button
              type="submit"
              disabled={applyingCode || !friendCodeInput.trim()}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#071E14] text-xs font-extrabold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {applyingCode ? '...' : isVi ? 'Áp dụng' : 'Apply'}
            </button>
          </div>
          {appliedMsg && <p className="text-[11px] text-emerald-300 leading-snug">{appliedMsg}</p>}
        </form>

        <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-[#FDE68A]">
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              <span>{isVi ? 'Top Đại Sứ Cộng Đồng ROAR' : 'Top ROAR Community Ambassadors'}</span>
            </span>
            <Sparkles className="w-3.5 h-3.5 opacity-70" />
          </div>
          {leaderboard.length > 0 ? (
            <div className="space-y-1.5">
              {leaderboard.slice(0, 3).map((row) => (
                <div key={row.rank} className="flex items-center justify-between text-xs bg-white/[0.05] rounded-lg px-2.5 py-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-extrabold text-[#FDE68A] w-4">#{row.rank}</span>
                    <span className="font-semibold truncate">{row.name}</span>
                  </div>
                  <span className="font-mono text-emerald-300 font-bold shrink-0">
                    {row.invites} {isVi ? 'bạn' : 'invites'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-white/65">
              {isVi
                ? 'Hãy là người đầu tiên mời bạn bè tuần này để lên Bảng Vàng Đại Sứ ROAR!'
                : 'Be the first to invite friends this week and lead the ROAR Ambassador Board!'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
