import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Building2,
  Camera,
  Check,
  Coffee,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  Gamepad2,
  Heart,
  Loader2,
  LogOut,
  Package,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  Trophy,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import {
  ROAR_MEMBERSHIP_TIERS,
  resolveEffectiveMembershipTier,
  type CanonicalTierName,
} from '../lib/membershipTiers';
import type { AmbassadorShopData } from '../lib/staticAffiliateRuntime';
import {
  DEFAULT_TASTE_DNA,
  clearVatProfile,
  readSavedVatProfile,
  readTasteDna,
  saveTasteDna,
  saveVatProfile,
  type TasteDnaProfile,
} from '../lib/memberPreferences';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';
import {
  ACHIEVEMENTS_SYNC_EVENT,
  getAvatarFrameById,
  getMemberTitleById,
  loadEquippedCosmetics,
} from '../lib/achievementsEngine';

import { compressImageFileToDataUrl } from './MemberAvatar';

/* ============================================================================
 * 1. DIGITAL VIP MEMBER PASS (Header Banner + QR Pass Modal + Tier Progress)
 * ============================================================================ */
interface MemberVipDigitalPassProps {
  user: {
    id: number;
    fullName: string;
    email: string;
    memberCode: string;
    avatarUrl?: string;
    emailVerified?: boolean;
    role?: string;
    adminRole?: string;
  };
  activeTierName: CanonicalTierName;
  activeTierDisplay: string;
  availablePoints: number;
  accumulatedPoints: number;
  lifetimeSpendVnd: number;
  walletBalanceVnd: number;
  onVerifyEmail: () => void;
  onLogout: () => void;
  onOpenWallet: () => void;
  onOpenRewards: () => void;
}

/** Deterministic decorative QR matrix based on memberCode for instant offline rendering */
function buildDeterministicQrCells(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = isBorder || isCenter;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 8 && c < 8;
      const inTopRight = r < 8 && c >= size - 8;
      const inBottomLeft = r >= size - 8 && c < 8;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash ^= (r * 31 + c * 17 + 7);
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 0) % 100 < 48;
    }
  }
  return grid;
}

export const MemberVipDigitalPass: React.FC<MemberVipDigitalPassProps> = ({
  user,
  activeTierName,
  activeTierDisplay,
  availablePoints,
  accumulatedPoints,
  lifetimeSpendVnd,
  walletBalanceVnd,
  onVerifyEmail,
  onLogout,
  onOpenWallet,
  onOpenRewards,
}) => {
  const { lang, t } = useI18n();
  const { formatPrice, showToast, apiFetch, refreshUser } = useStore();
  const [qrOpen, setQrOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [cosmetics, setCosmetics] = useState(() => loadEquippedCosmetics());

  const handleQuickAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || avatarUploading) return;
    setAvatarUploading(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, {
        maxSide: 512,
        squareCrop: true,
        quality: 0.88,
      });
      const res = await apiFetch('/api/account/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl: dataUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể tải ảnh đại diện.', 'Could not upload avatar.'));
        return;
      }
      await refreshUser();
      showToast(t('Đã cập nhật ảnh đại diện thành viên!', 'Member avatar updated!'));
    } catch {
      showToast(t('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.', 'Only JPG, PNG, or WebP images are supported.'));
    } finally {
      setAvatarUploading(false);
    }
  };

  useEffect(() => {
    const syncCosmetics = () => setCosmetics(loadEquippedCosmetics());
    window.addEventListener(ACHIEVEMENTS_SYNC_EVENT, syncCosmetics);
    window.addEventListener('storage', syncCosmetics);
    return () => {
      window.removeEventListener(ACHIEVEMENTS_SYNC_EVENT, syncCosmetics);
      window.removeEventListener('storage', syncCosmetics);
    };
  }, []);

  const activeFrame = useMemo(() => getAvatarFrameById(cosmetics.frameId), [cosmetics.frameId]);
  const activeTitle = useMemo(() => getMemberTitleById(cosmetics.titleId), [cosmetics.titleId]);
  const memberInitials = useMemo(() => {
    const parts = (user.fullName || 'R').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return (parts[0] || 'R').slice(0, 2).toUpperCase();
  }, [user.fullName]);

  const tierInfo = useMemo(
    () =>
      resolveEffectiveMembershipTier({
        currentTierName: activeTierName,
        lifetimeSpendVnd,
        lifetimePoints: accumulatedPoints,
      }),
    [activeTierName, lifetimeSpendVnd, accumulatedPoints]
  );

  const progressStats = useMemo(() => {
    const next = tierInfo.nextTier;
    if (!next) {
      return {
        pct: 100,
        nextLabel: '',
        remainPoints: 0,
        remainSpendVnd: 0,
        isMax: true,
      };
    }
    const ptsPct = next.minPoints > 0 ? Math.min(100, Math.round((accumulatedPoints / next.minPoints) * 100)) : 0;
    const spendPct = next.minSpendVnd > 0 ? Math.min(100, Math.round((lifetimeSpendVnd / next.minSpendVnd) * 100)) : 0;
    const pct = Math.max(ptsPct, spendPct);
    return {
      pct,
      nextLabel: lang === 'en' ? next.shortEn : next.shortVi,
      remainPoints: Math.max(0, next.minPoints - accumulatedPoints),
      remainSpendVnd: Math.max(0, next.minSpendVnd - lifetimeSpendVnd),
      isMax: false,
    };
  }, [tierInfo, accumulatedPoints, lifetimeSpendVnd, lang]);

  const qrCells = useMemo(
    () => buildDeterministicQrCells(`ROAR:${user.memberCode}:${user.id}`),
    [user.memberCode, user.id]
  );

  const handleCopyMemberCode = () => {
    navigator.clipboard?.writeText(user.memberCode).catch(() => {});
    setCopiedCode(true);
    showToast(t(`Đã sao chép mã thẻ ${user.memberCode}`, `Copied member code ${user.memberCode}`));
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <>
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#004427] via-[#00311D] to-[#081A12] text-white border border-[#C6A667]/30 shadow-sm">
        {/* Subtle Champagne Metallic Accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#C6A667]/12 blur-3xl"
        />

        <div className="relative p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Left Identity */}
            <div className="flex items-start gap-3.5 min-w-0">
              <label
                className="relative shrink-0 mt-0.5 cursor-pointer group"
                title={t('Nhấn để tải ảnh đại diện mới', 'Click to upload a new avatar')}
              >
                <div
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full overflow-hidden flex items-center justify-center font-extrabold text-sm sm:text-base tracking-wide ${activeFrame.badgeBg} ${activeFrame.badgeText} ${activeFrame.ringClass}`}
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    memberInitials
                  )}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#C6A667] text-[#111111] border border-[#00311D] flex items-center justify-center shadow group-hover:scale-110 transition-transform">
                  {avatarUploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Camera className="w-3 h-3" />}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleQuickAvatarUpload}
                  className="hidden"
                />
              </label>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-bold uppercase tracking-[0.14em] text-[#E6C987]">
                    <Crown className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{activeTierDisplay}</span>
                  </span>
                  <span className="text-white/30">·</span>
                  <span className="font-mono text-[#F8F5EF]/85">{tierInfo.tier.multiplierLabel} {t('tích điểm', 'pts')}</span>
                  <span className="text-white/30">·</span>
                  <button
                    type="button"
                    onClick={handleCopyMemberCode}
                    className="inline-flex items-center gap-1 font-mono text-[#E6C987] hover:text-white cursor-pointer"
                    title={t('Sao chép mã thành viên', 'Copy member code')}
                  >
                    <span>{user.memberCode}</span>
                    {copiedCode ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3 opacity-75" />}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold leading-tight tracking-tight truncate">
                    {t('Xin chào,', 'Welcome back,')} {user.fullName}
                  </h1>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${activeTitle.pillClass}`}
                    title={lang === 'en' ? activeTitle.descEn : activeTitle.descVi}
                  >
                    <Award className="w-3 h-3 shrink-0" />
                    <span>{lang === 'en' ? activeTitle.titleEn : activeTitle.titleVi}</span>
                  </span>
                  {user.role === 'admin' && (
                    <span className="px-2 py-0.5 rounded bg-[#C6A667] text-[#101C16] text-[10px] font-extrabold uppercase tracking-wider">
                      {user.adminRole === 'super_admin' || !user.adminRole ? 'Super Admin' : 'Admin'}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#F8F5EF]/75">
                  <span>{user.email}</span>
                  {user.emailVerified ? (
                    <span className="inline-flex items-center gap-1 text-[#E6C987]">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{t('Đã xác thực', 'Verified')}</span>
                    </span>
                  ) : (
                    <button type="button" onClick={onVerifyEmail} className="underline text-[#E6C987] cursor-pointer">
                      {t('Xác thực email ngay', 'Verify Email Now')}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Right KPI Tiles & Actions */}
            <div className="flex flex-wrap items-stretch gap-2">
              <button
                type="button"
                onClick={onOpenWallet}
                className="text-left bg-white/10 hover:bg-white/15 px-3.5 py-2 rounded-xl border border-white/15 transition-colors cursor-pointer min-w-[122px]"
              >
                <span className="text-[10px] uppercase tracking-wider text-[#E6C987] flex items-center gap-1">
                  <Wallet className="w-3 h-3" /> {t('Ví ROAR', 'ROAR Wallet')}
                </span>
                <span className="text-base sm:text-lg font-bold font-mono tabular-nums block mt-0.5">
                  {formatPrice(walletBalanceVnd)}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenRewards}
                className="text-left bg-white/10 hover:bg-white/15 px-3.5 py-2 rounded-xl border border-white/15 transition-colors cursor-pointer min-w-[104px]"
              >
                <span className="text-[10px] uppercase tracking-wider text-[#E6C987] flex items-center gap-1">
                  <Award className="w-3 h-3" /> {t('Điểm thưởng', 'Points')}
                </span>
                <span className="text-base sm:text-lg font-bold font-mono tabular-nums block mt-0.5">
                  {availablePoints.toLocaleString('vi-VN')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="inline-flex flex-col items-center justify-center gap-0.5 px-3 py-2 rounded-xl bg-[#C6A667] hover:bg-[#D4B678] text-[#0D1E16] font-bold text-[11px] transition-colors cursor-pointer"
                title={t('Mở Thẻ Thành Viên QR', 'Open Digital QR Pass')}
              >
                <QrCode className="w-4 h-4" />
                <span>{t('Thẻ QR', 'QR Pass')}</span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-white/20 rounded-xl text-xs font-medium text-white/90 hover:bg-white/10 cursor-pointer"
                title={t('Đăng xuất', 'Sign Out')}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('Đăng xuất', 'Sign Out')}</span>
              </button>
            </div>
          </div>

          {/* Integrated Slim Tier Progress Bar */}
          <div className="pt-2.5 border-t border-white/12 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/80 font-medium">
                  {progressStats.isMax
                    ? t(
                        'Bạn đã đạt hạng cao nhất ROAR Reserve · Đặc quyền nhân 2.0x điểm thưởng!',
                        'Top tier ROAR Reserve unlocked · Maximum 2.0x points multiplier!'
                      )
                    : t(
                        `Tiến trình lên hạng ROAR ${progressStats.nextLabel}: còn ${progressStats.remainPoints.toLocaleString('vi-VN')} điểm hoặc ${formatPrice(progressStats.remainSpendVnd)} chi tiêu`,
                        `Next tier ROAR ${progressStats.nextLabel}: ${progressStats.remainPoints.toLocaleString('vi-VN')} pts or ${formatPrice(progressStats.remainSpendVnd)} spend remaining`
                      )}
                </span>
                <span className="font-mono font-bold text-[#E6C987] tabular-nums ml-2 shrink-0">
                  {progressStats.pct}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#C6A667] via-[#EBD197] to-[#7CE0A8] transition-all duration-500"
                  style={{ width: `${Math.max(4, progressStats.pct)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[10.5px] font-mono shrink-0">
              {ROAR_MEMBERSHIP_TIERS.map((tr, i) => (
                <span
                  key={tr.key}
                  className={`px-1.5 py-0.5 rounded ${
                    i <= tierInfo.activeIdx
                      ? 'bg-[#C6A667]/25 text-[#FDE68A] font-bold'
                      : 'text-white/40'
                  }`}
                >
                  {lang === 'en' ? tr.shortEn : tr.shortVi}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Digital VIP QR Pass Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="w-full max-w-[360px] rounded-2xl overflow-hidden bg-gradient-to-b from-[#004427] via-[#072619] to-[#0B1712] text-white border border-[#C6A667]/45 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#C6A667]" />
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#E6C987]">
                  ROAR VIP DIGITAL PASS
                </span>
              </div>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-white/75 cursor-pointer"
                aria-label={t('Đóng thẻ QR', 'Close QR Pass')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col items-center text-center space-y-4">
              <div>
                <p className="text-lg font-bold">{user.fullName}</p>
                <p className="text-xs text-[#E6C987] font-semibold">{activeTierDisplay} · {tierInfo.tier.multiplierLabel}</p>
              </div>

              <div className="p-3.5 bg-white rounded-2xl shadow-inner">
                <svg
                  viewBox="0 0 21 21"
                  className="w-44 h-44"
                  role="img"
                  aria-label={`QR ${user.memberCode}`}
                >
                  <rect width="21" height="21" fill="#FFFFFF" />
                  {qrCells.map((row, r) =>
                    row.map((cell, c) =>
                      cell ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#082317" /> : null
                    )
                  )}
                </svg>
              </div>

              <div className="w-full space-y-2">
                <button
                  type="button"
                  onClick={handleCopyMemberCode}
                  className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 font-mono font-bold text-sm tracking-widest text-[#FDE68A] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{user.memberCode}</span>
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-white/8">
                    <span className="text-[10px] text-white/60 block">{t('Ví ROAR', 'Wallet')}</span>
                    <span className="font-mono font-bold">{formatPrice(walletBalanceVnd)}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-white/8">
                    <span className="text-[10px] text-white/60 block">{t('Điểm khả dụng', 'Points')}</span>
                    <span className="font-mono font-bold text-[#E6C987]">{availablePoints.toLocaleString('vi-VN')}</span>
                  </div>
                </div>
                <p className="text-[11px] text-white/65 leading-relaxed pt-1">
                  {t(
                    'Đưa mã QR này tại showroom hoặc sự kiện ROAR COFFEE để tích điểm nhanh và nhận đặc quyền hạng thành viên.',
                    'Present this QR pass at any ROAR COFFEE tasting bar or event for instant points and VIP privileges.'
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/* ============================================================================
 * 2. ADMIN QUICK COMMAND BAR (Shown exclusively for Admin users on /account)
 * ============================================================================ */
export const AdminQuickCommandBar: React.FC<{ adminRole?: string }> = ({ adminRole }) => {
  const { t, localePath } = useI18n();
  const { apiFetch, formatPrice } = useStore();
  const [stats, setStats] = useState<{
    pendingOrders: number;
    pendingTopups: number;
    lowStockCount: number;
    revenue: number;
    loaded: boolean;
  }>({
    pendingOrders: 0,
    pendingTopups: 0,
    lowStockCount: 0,
    revenue: 0,
    loaded: false,
  });

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch('/api/admin/overview').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      apiFetch('/api/admin/wallet/requests').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([ov, wr]) => {
      if (!active) return;
      const pendingTopups = Array.isArray(wr?.requests)
        ? wr.requests.filter((x: any) => String(x.status || '').toLowerCase() === 'pending').length
        : 0;
      setStats({
        pendingOrders: Number(ov?.metrics?.pendingOrders || 0),
        pendingTopups,
        lowStockCount: Array.isArray(ov?.lowStockProducts) ? ov.lowStockProducts.length : 0,
        revenue: Number(ov?.metrics?.revenue || ov?.metrics?.grossRevenueVnd || 0),
        loaded: true,
      });
    });
    return () => {
      active = false;
    };
  }, [apiFetch]);

  return (
    <div className="rounded-xl bg-[#101C16] dark:bg-[#0B1510] text-[#F8F5EF] border border-[#C6A667]/40 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-[#C6A667]/20 border border-[#C6A667]/40 text-[#E6C987] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10.5px] font-mono font-bold uppercase tracking-[0.16em] text-[#C6A667]">
            {t('Điều Hành Nhanh · Admin Command', 'Admin Quick Command')} · {adminRole === 'super_admin' || !adminRole ? 'Super Admin' : adminRole}
          </p>
          <p className="text-xs text-white/75 truncate">
            {t(
              'Theo dõi trực tiếp đơn chờ, yêu cầu nạp Ví & cảnh báo tồn kho ngay từ tài khoản.',
              'Live operational pulse for pending orders, wallet requests, and low-stock alerts.'
            )}
          </p>
        </div>
      </div>

      {/* Live 4 Mini Operational Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <Link
          to={localePath('/admin?tab=orders')}
          className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 transition-colors"
        >
          <span className="text-[10px] text-white/60 flex items-center gap-1">
            <ShoppingBag className="w-3 h-3 text-[#C6A667]" /> {t('Đơn chờ xử lý', 'Pending Orders')}
          </span>
          <span className="font-mono font-bold text-sm tabular-nums text-white block mt-0.5">
            {stats.loaded ? stats.pendingOrders : '—'}
          </span>
        </Link>

        <Link
          to={localePath('/admin?tab=wallets')}
          className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 transition-colors"
        >
          <span className="text-[10px] text-white/60 flex items-center gap-1">
            <Wallet className="w-3 h-3 text-emerald-300" /> {t('Duyệt nạp Ví', 'Wallet Top-ups')}
          </span>
          <span className={`font-mono font-bold text-sm tabular-nums block mt-0.5 ${stats.pendingTopups > 0 ? 'text-amber-300' : 'text-white'}`}>
            {stats.loaded ? stats.pendingTopups : '—'}
          </span>
        </Link>

        <Link
          to={localePath('/admin?tab=inventory')}
          className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 transition-colors"
        >
          <span className="text-[10px] text-white/60 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3 text-amber-300" /> {t('Tồn kho thấp', 'Low Stock')}
          </span>
          <span className={`font-mono font-bold text-sm tabular-nums block mt-0.5 ${stats.lowStockCount > 0 ? 'text-amber-300' : 'text-white'}`}>
            {stats.loaded ? stats.lowStockCount : '—'}
          </span>
        </Link>

        <Link
          to={localePath('/admin')}
          className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 border border-white/10 transition-colors"
        >
          <span className="text-[10px] text-white/60 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-[#7CE0A8]" /> {t('Tổng doanh thu', 'Gross Revenue')}
          </span>
          <span className="font-mono font-bold text-sm tabular-nums text-[#7CE0A8] block mt-0.5 truncate">
            {stats.loaded ? formatPrice(stats.revenue) : '—'}
          </span>
        </Link>
      </div>

      {/* 1-Click CMS CTAs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <Link
          to={localePath('/admin?section=customers')}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[#F8F5EF] font-semibold text-xs shrink-0 transition-colors"
        >
          <span>{t('Thành viên & Cấp MK', 'Members & Passwords')}</span>
        </Link>
        <Link
          to={localePath('/admin')}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D5B77B] text-[#0F1B15] font-bold text-xs shrink-0 transition-colors"
        >
          <span>{t('Vào Quản trị CMS', 'Open Admin CMS')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. AFFILIATE 8% & AMBASSADOR TAB (Live /api/affiliate/me + Convert to Wallet)
 * ============================================================================ */
export const AffiliateAmbassadorTab: React.FC<{
  referralHub: any;
  onWalletUpdated: () => void;
}> = ({ referralHub, onWalletUpdated }) => {
  const { t, localePath } = useI18n();
  const { apiFetch, formatPrice, showToast } = useStore();
  const [loading, setLoading] = useState(true);
  const [shop, setShop] = useState<AmbassadorShopData | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [converting, setConverting] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch('/api/affiliate/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        if (d?.shop) {
          setShop(d.shop);
          setOrders(Array.isArray(d.recentOrders) ? d.recentOrders : []);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiFetch]);

  const shareUrl = useMemo(() => {
    const handle = shop?.handle || 'ROAROFFICIAL';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    return `${origin}${localePath(`/dai-su/${handle}`)}`;
  }, [shop?.handle, localePath]);

  const handleConvert = async () => {
    if (converting) return;
    setConverting(true);
    try {
      const res = await apiFetch('/api/affiliate/convert-wallet', { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Cần tối thiểu 10.000₫ hoa hồng chờ rút.', 'Minimum 10,000 VND pending commission required.'));
        return;
      }
      setShop((prev) =>
        prev
          ? {
              ...prev,
              pendingCommissionVnd: 0,
              withdrawnCommissionVnd: Number(prev.withdrawnCommissionVnd || 0) + Number(d.transferredVnd || 0),
            }
          : prev
      );
      showToast(
        t(
          `Đã chuyển +${formatPrice(Number(d.transferredVnd || 0))} hoa hồng vào Ví ROAR!`,
          `Transferred +${formatPrice(Number(d.transferredVnd || 0))} commission to your ROAR Wallet!`
        )
      );
      onWalletUpdated();
    } finally {
      setConverting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
        {t('Đang tải dữ liệu Đại Sứ & Hoa hồng 8%...', 'Loading Ambassador & 8% Affiliate hub...')}
      </div>
    );
  }

  const pendingVnd = Number(shop?.pendingCommissionVnd || 0);
  const withdrawnVnd = Number(shop?.withdrawnCommissionVnd || 0);

  return (
    <div className="space-y-5">
      {/* Compact Hero + Share Bar */}
      <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold">
              {t('Đại Sứ ROAR COFFEE · Hoa Hồng 8% + F1/F2', 'ROAR Ambassador · 8% Affiliate + F1/F2')}
            </p>
            <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
              {shop?.displayName || t('Gian Hàng Gu Cà Phê Của Bạn', 'Your Curated Coffee Mini-Shop')}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={localePath(`/dai-su/${shop?.handle || 'ROAROFFICIAL'}`)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t('Xem gian hàng', 'View Storefront')}</span>
            </Link>
            <Link
              to={localePath('/dai-su')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold"
            >
              <Store className="w-3.5 h-3.5" />
              <span>{t('Tùy chỉnh 3 món đề xuất', 'Edit Top 3 Picks')}</span>
            </Link>
          </div>
        </div>

        {/* Share Link Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10">
          <span className="font-mono text-xs text-[#00552B] dark:text-[#C6A667] flex-1 truncate px-1">
            {shareUrl}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl).catch(() => {});
                showToast(t('Đã sao chép link Gian hàng Đại Sứ!', 'Copied Ambassador link!'));
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t('Sao chép link kiếm 8%', 'Copy 8% Link')}</span>
            </button>
          </div>
        </div>

        {/* 4 KPIs + Payout Action */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/15 dark:border-[#C6A667]/25">
            <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Hoa hồng chờ rút (8%)', 'Pending (8%)')}</span>
            <p className="text-lg font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667] mt-0.5">
              {formatPrice(pendingVnd)}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
            <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Đã rút về Ví ROAR', 'Transferred to Wallet')}</span>
            <p className="text-lg font-bold font-mono tabular-nums mt-0.5">{formatPrice(withdrawnVnd)}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
            <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Lượt ghé gian hàng', 'Mini-Shop Visits')}</span>
            <p className="text-lg font-bold font-mono tabular-nums mt-0.5">{Number(shop?.clicks || 0).toLocaleString('vi-VN')}</p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
            <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Đơn qua link / F1+F2', 'Orders / F1+F2')}</span>
            <p className="text-lg font-bold font-mono tabular-nums mt-0.5">
              {Number(shop?.ordersCount || 0)} · {Number(referralHub?.totalF1Invited || 0)} F1
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {t(
              'Rút trực tiếp hoa hồng Đại Sứ về Ví ROAR (tối thiểu 10.000₫) để mua cà phê hoặc thanh toán đơn hàng ngay lập tức.',
              'Convert pending Affiliate commission directly into your ROAR Wallet (min 10,000 VND) for instant checkout.'
            )}
          </p>
          <button
            type="button"
            disabled={converting || pendingVnd < 10000}
            onClick={handleConvert}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#D5B77B] text-[#111111] font-bold text-xs cursor-pointer disabled:opacity-45 shrink-0"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>
              {converting
                ? t('Đang chuyển...', 'Transferring...')
                : t('Rút hoa hồng về Ví ROAR', 'Convert to ROAR Wallet')}
            </span>
          </button>
        </div>
      </div>

      {/* Recent Commission Orders */}
      <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">{t('Lịch sử đơn hàng phát sinh hoa hồng', 'Recent Commission Orders')}</h3>
          <span className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
            {t('Tỷ lệ hiện tại:', 'Current rate:')} {shop?.commissionRatePct || 8}%
          </span>
        </div>
        {orders.length === 0 ? (
          <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 py-2">
            {t(
              'Chưa có đơn hàng nào từ link Gian hàng Đại Sứ. Chia sẻ link lên Zalo / Facebook để nhận ngay 8% mỗi đơn thành công!',
              'No orders via your Ambassador link yet. Share your link to earn 8% on every completed order!'
            )}
          </p>
        ) : (
          <div className="divide-y divide-[#202020]/8 dark:divide-white/8 text-xs">
            {orders.slice(0, 8).map((ord: any) => (
              <div key={ord.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                    {ord.order_number} · <span className="font-sans text-[#202020] dark:text-[#F1EFEA]">{ord.buyer_label}</span>
                  </p>
                  <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {ord.created_at} · {t('Giá trị đơn:', 'Subtotal:')} {formatPrice(Number(ord.order_subtotal_vnd || 0))}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    +{formatPrice(Number(ord.commission_vnd || 0))}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. TASTE DNA & ROAR PLAY GAME BADGES CARD (Persisted Per-User Preferences)
 * ============================================================================ */
export const TasteDnaAndGameBadgesCard: React.FC<{
  userId: number;
  pointsTotal: number;
  ordersCount: number;
  referralCount: number;
}> = ({ userId, pointsTotal, ordersCount, referralCount }) => {
  const { t, localePath } = useI18n();
  const { showToast } = useStore();

  const [dna, setDna] = useState<TasteDnaProfile>(() => readTasteDna(userId) || DEFAULT_TASTE_DNA);

  const updateDna = (patch: Partial<TasteDnaProfile>) => {
    setDna((prev) => {
      const next = saveTasteDna(userId, { ...prev, ...patch });
      return next;
    });
    showToast(t('Đã lưu Hồ sơ Khẩu vị ROAR & tự áp dụng ngoài Cửa hàng!', 'ROAR Taste DNA saved & synced to Shop!'));
  };

  // Detect locally played games across the 59-game arcade for real achievement badges
  const arcadeStats = useMemo(() => {
    let savedGames = 0;
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i) || '';
        if (k.startsWith('roar_game_') || k.startsWith('roar_arcade_') || k.includes('cube_save')) {
          savedGames += 1;
        }
      }
    } catch {
      // ignore
    }
    return { savedGames };
  }, []);

  const badges = useMemo(
    () => [
      {
        id: 'member',
        icon: Sparkles,
        titleVi: 'Khởi Hành ROAR',
        titleEn: 'ROAR Pioneer',
        descVi: 'Thành viên chính thức',
        descEn: 'Verified Member',
        unlocked: true,
      },
      {
        id: 'gamer',
        icon: Gamepad2,
        titleVi: 'Chiến Thần Mini-Game',
        titleEn: 'Arcade Challenger',
        descVi: arcadeStats.savedGames > 0 ? `${arcadeStats.savedGames} dữ liệu game` : 'Thử sức 59 games',
        descEn: arcadeStats.savedGames > 0 ? `${arcadeStats.savedGames} game saves` : 'Play 59 games',
        unlocked: arcadeStats.savedGames > 0 || pointsTotal >= 100,
      },
      {
        id: 'taster',
        icon: Coffee,
        titleVi: 'Tín Đồ Cà Phê Mộc',
        titleEn: 'Roast Connoisseur',
        descVi: ordersCount > 0 ? `${ordersCount} đơn đã đặt` : 'Đặt đơn đầu tiên',
        descEn: ordersCount > 0 ? `${ordersCount} orders placed` : 'Place 1st order',
        unlocked: ordersCount > 0,
      },
      {
        id: 'points',
        icon: Trophy,
        titleVi: 'Thợ Săn Điểm ROAR',
        titleEn: 'Points Hunter',
        descVi: `${pointsTotal.toLocaleString('vi-VN')} điểm tích lũy`,
        descEn: `${pointsTotal.toLocaleString('vi-VN')} pts earned`,
        unlocked: pointsTotal >= 250,
      },
      {
        id: 'ambassador',
        icon: Flame,
        titleVi: 'Đại Sứ Lan Tỏa',
        titleEn: 'ROAR Ambassador',
        descVi: referralCount > 0 ? `${referralCount} bạn F1` : 'Mời 1 bạn bè F1',
        descEn: referralCount > 0 ? `${referralCount} F1 friends` : 'Invite 1 friend',
        unlocked: referralCount > 0,
      },
    ],
    [arcadeStats.savedGames, ordersCount, pointsTotal, referralCount]
  );

  const recommendedMatch =
    dna.roastProfile === 'bright_arabica'
      ? {
          nameVi: 'Arabica Cầu Đất S18 · Hương hoa & trái cây chín',
          nameEn: 'Cau Dat Arabica S18 · Floral & Stone Fruit',
          url: '/coffee/roasted-beans',
        }
      : dna.roastProfile === 'balanced_blend'
      ? {
          nameVi: 'Signature Reserve Blend · Cân bằng tinh tế',
          nameEn: 'Signature Reserve Blend · Refined Balance',
          url: '/product/signature-reserve',
        }
      : {
          nameVi: 'Robusta House Blend / Sư Tử · Đậm vị socola đen',
          nameEn: 'Robusta House Blend · Bold Dark Chocolate',
          url: '/coffee/roasted',
        };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Taste DNA Selector */}
      <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" />
              <span>{t('Hồ Sơ Khẩu Vị · Taste DNA', 'Coffee Taste DNA')}</span>
            </p>
            <h2 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
              {t('Lưu Gu Pha & Độ Xay Mặc Định', 'Saved Brew Style & Grind Default')}
            </h2>
          </div>
          <Package className="w-4 h-4 text-[#C6A667] shrink-0 mt-1" />
        </div>

        <div className="space-y-2.5 text-xs">
          <div>
            <span className="text-[11px] font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65 block mb-1.5">
              {t('1. Dụng cụ pha chính:', '1. Primary brew method:')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'phin', vi: 'Phin Việt Nam', en: 'Vietnamese Phin' },
                { id: 'espresso', vi: 'Espresso Máy', en: 'Espresso' },
                { id: 'pourover', vi: 'Pour-Over / V60', en: 'Pour-Over' },
                { id: 'coldbrew', vi: 'Cold Brew', en: 'Cold Brew' },
                { id: 'dripbag', vi: 'Phin Giấy', en: 'Drip Bag' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateDna({ brewMethod: opt.id as TasteDnaProfile['brewMethod'] })}
                  className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                    dna.brewMethod === opt.id
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:bg-[#00552B]/10'
                  }`}
                >
                  {t(opt.vi, opt.en)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <span className="text-[11px] font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65 block mb-1">
                {t('2. Độ xay ưu tiên:', '2. Preferred grind:')}
              </span>
              <select
                value={dna.grindDefault}
                onChange={(e) => updateDna({ grindDefault: e.target.value as TasteDnaProfile['grindDefault'] })}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="whole_bean">{t('Nguyên hạt (Tự xay tại nhà)', 'Whole Bean')}</option>
                <option value="phin">{t('Xay Phin Truyền Thống', 'Phin Medium-Coarse')}</option>
                <option value="espresso">{t('Xay Mịn Pha Máy Espresso', 'Espresso Fine')}</option>
                <option value="pourover">{t('Xay Vừa Pour-Over / V60', 'Pour-Over Medium')}</option>
              </select>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-[#202020]/65 dark:text-[#F1EFEA]/65 block mb-1">
                {t('3. Gu vị yêu thích:', '3. Roast & flavor profile:')}
              </span>
              <select
                value={dna.roastProfile}
                onChange={(e) => updateDna({ roastProfile: e.target.value as TasteDnaProfile['roastProfile'] })}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="bold_robusta">{t('Đậm đắng · Socola đen (Robusta)', 'Bold & Dark Chocolate (Robusta)')}</option>
                <option value="balanced_blend">{t('Cân bằng · Hậu ngọt (Blend)', 'Balanced & Sweet (Blend)')}</option>
                <option value="bright_arabica">{t('Thơm thanh · Hoa quả (Arabica)', 'Bright & Floral (Arabica)')}</option>
              </select>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/15 dark:border-[#C6A667]/25 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold block">
                {t('Gợi ý chuẩn gu của bạn', 'Matched To Your Taste DNA')}
              </span>
              <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
                {t(recommendedMatch.nameVi, recommendedMatch.nameEn)}
              </span>
            </div>
            <Link
              to={localePath(recommendedMatch.url)}
              className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold text-[11px] hover:bg-[#003D25] shrink-0"
            >
              {t('Xem ngay →', 'Explore →')}
            </Link>
          </div>
        </div>
      </div>

      {/* ROAR Play Achievements & Badges */}
      <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              <span>{t('Thành Tích & Huy Hiệu ROAR Play', 'ROAR Play Achievements & Badges')}</span>
            </p>
            <h2 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
              {badges.filter((b) => b.unlocked).length}/{badges.length} {t('Huy hiệu đã mở khóa', 'Badges Unlocked')}
            </h2>
          </div>
          <Link
            to={localePath('/play')}
            className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline shrink-0"
          >
            {t('Chơi 59 Games →', 'Play 59 Games →')}
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {badges.map((b) => {
            const Icon = b.icon;
            return (
              <div
                key={b.id}
                className={`p-2.5 rounded-xl border text-xs transition-colors ${
                  b.unlocked
                    ? 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#C6A667]/45'
                    : 'bg-black/[0.02] dark:bg-white/[0.02] border-[#202020]/8 dark:border-white/8 opacity-55'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      b.unlocked
                        ? 'bg-[#00552B] text-[#E6C987]'
                        : 'bg-[#202020]/10 dark:bg-white/10 text-[#202020]/45 dark:text-white/45'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-[11.5px] leading-tight truncate">{t(b.titleVi, b.titleEn)}</p>
                    <p className="text-[10px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">{t(b.descVi, b.descEn)}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. SAVED WISHLIST TAB (Heart Items + 1-Tap Add All to Cart)
 * ============================================================================ */
export const SavedWishlistTab: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { wishlist, toggleWishlist, addToCart, setCartOpen, formatPrice, showToast } = useStore();
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setCatalog(Array.isArray(list) ? list : []))
      .finally(() => setLoading(false));
  }, []);

  const savedProducts = useMemo(
    () => catalog.filter((p) => wishlist.includes(p.slug)),
    [catalog, wishlist]
  );

  const handleAddAllToCart = () => {
    if (savedProducts.length === 0) return;
    for (const p of savedProducts) {
      const v = p.variants?.[0];
      const priceVnd = v?.priceVnd || p.price_vnd;
      const priceUsd = v?.priceUsd || p.price_usd;
      addToCart({
        productId: p.id,
        slug: p.slug,
        sku: v?.sku || p.sku,
        nameVi: p.name_vi,
        nameEn: p.name_en,
        variantLabel: v?.label || '250g',
        unitPriceVnd: priceVnd,
        unitPriceUsd: priceUsd,
        baseUnitPriceVnd: priceVnd,
        baseUnitPriceUsd: priceUsd,
        category: p.category,
        quantity: 1,
        imageKey: v?.imageKey || p.image_key,
      });
    }
    showToast(
      t(
        `Đã thêm toàn bộ ${savedProducts.length} sản phẩm yêu thích vào giỏ hàng!`,
        `Added all ${savedProducts.length} saved items to your cart!`
      )
    );
    setCartOpen(true);
  };

  const handleCopyShareWishlist = () => {
    if (savedProducts.length === 0 || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}${localePath('/shop')}?wishlist=${encodeURIComponent(
      savedProducts.map((p) => p.slug).join(',')
    )}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    showToast(
      t(
        'Đã sao chép link Danh sách Yêu Thích! Gửi cho bạn bè hoặc đồng nghiệp để xem chung.',
        'Copied shareable Wishlist link!'
      )
    );
  };

  return (
    <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 fill-current" />
            <span>{t('Sản Phẩm Yêu Thích · Wishlist', 'Saved Favorites · Wishlist')}</span>
          </p>
          <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
            {savedProducts.length} {t('sản phẩm bạn đã thả tim lưu lại', 'saved ROAR items')}
          </h2>
        </div>

        {savedProducts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyShareWishlist}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/8 text-xs font-semibold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t('Chia sẻ danh sách', 'Share Wishlist')}</span>
            </button>
            <button
              type="button"
              onClick={handleAddAllToCart}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{t(`Thêm tất cả (${savedProducts.length}) vào giỏ`, `Add All (${savedProducts.length}) to Cart`)}</span>
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 py-6 text-center">
          {t('Đang tải danh sách yêu thích...', 'Loading your saved items...')}
        </p>
      ) : savedProducts.length === 0 ? (
        <div className="py-8 text-center space-y-3">
          <Heart className="w-8 h-8 mx-auto text-[#202020]/20 dark:text-white/20" />
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {t(
              'Bạn chưa thả tim lưu sản phẩm nào. Nhấn biểu tượng trái tim trên bất kỳ sản phẩm cà phê nào để lưu mua sau nhé!',
              'No saved products yet. Tap the heart icon on any ROAR coffee to bookmark it here!'
            )}
          </p>
          <Link
            to={localePath('/shop')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold"
          >
            <span>{t('Khám phá Cửa hàng ROAR', 'Browse ROAR Shop')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {savedProducts.map((p) => {
            const firstVar = p.variants?.[0];
            const priceVnd = firstVar?.priceVnd || p.price_vnd;
            return (
              <div
                key={p.slug}
                className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/70 dark:bg-[#0E1512] p-3 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <Link
                    to={localePath(`/product/${p.slug}`)}
                    className="w-16 h-16 rounded-lg overflow-hidden border border-[#202020]/10 shrink-0"
                  >
                    <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={localePath(`/product/${p.slug}`)}
                      className="text-xs sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-2"
                    >
                      {lang === 'vi' ? p.name_vi : p.name_en}
                    </Link>
                    <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] mt-1 tabular-nums">
                      {formatPrice(priceVnd)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(p.slug)}
                    aria-label={t('Bỏ lưu', 'Remove from wishlist')}
                    className="p-1 text-rose-500 hover:bg-rose-500/10 rounded cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      addToCart({
                        productId: p.id,
                        slug: p.slug,
                        sku: p.sku,
                        nameVi: p.name_vi,
                        nameEn: p.name_en,
                        variantLabel: firstVar?.label || '250g',
                        unitPriceVnd: priceVnd,
                        unitPriceUsd: firstVar?.priceUsd || p.price_usd,
                        quantity: 1,
                        imageKey: p.image_key,
                      });
                      showToast(t('Đã thêm vào giỏ hàng!', 'Added to cart!'));
                      setCartOpen(true);
                    }}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
                  >
                    {t('Thêm vào giỏ', 'Add to Cart')}
                  </button>
                  <Link
                    to={localePath(`/product/${p.slug}`)}
                    className="py-1.5 px-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    {t('Xem', 'View')}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 6. SAVED VAT INVOICE PROFILE CARD (Account Profile -> Auto-fill Checkout)
 * ============================================================================ */
export const SavedVatProfileCard: React.FC<{
  userId: number;
  defaultEmail?: string;
  defaultCompany?: string;
}> = ({ userId, defaultEmail = '', defaultCompany = '' }) => {
  const { t } = useI18n();
  const { showToast } = useStore();
  const initial = useMemo(() => readSavedVatProfile(userId), [userId]);

  const [companyName, setCompanyName] = useState(initial?.companyName || defaultCompany || '');
  const [taxId, setTaxId] = useState(initial?.taxId || '');
  const [companyAddress, setCompanyAddress] = useState(initial?.companyAddress || '');
  const [invoiceEmail, setInvoiceEmail] = useState(initial?.invoiceEmail || defaultEmail || '');
  const [hasSaved, setHasSaved] = useState(Boolean(initial));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !taxId.trim()) {
      showToast(t('Vui lòng nhập Tên công ty và Mã số thuế (MST).', 'Please enter Company Name and Tax ID.'));
      return;
    }
    saveVatProfile(userId, {
      companyName,
      taxId,
      companyAddress,
      invoiceEmail: invoiceEmail || defaultEmail,
    });
    setHasSaved(true);
    showToast(
      t(
        'Đã lưu Hồ sơ Xuất Hóa Đơn VAT — tự động điền sẵn khi bạn đặt hàng!',
        'Saved VAT Invoice Profile — auto-fills at Checkout!'
      )
    );
  };

  const handleClear = () => {
    clearVatProfile(userId);
    setCompanyName('');
    setTaxId('');
    setCompanyAddress('');
    setInvoiceEmail(defaultEmail);
    setHasSaved(false);
    showToast(t('Đã xóa hồ sơ VAT đã lưu.', 'Cleared saved VAT profile.'));
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4 text-sm lg:col-span-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Hồ Sơ Xuất Hóa Đơn Công Ty (VAT Tự Động)', 'Saved Company VAT Invoice Profile')}</span>
          </h2>
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
            {t(
              'Lưu sẵn Mã số thuế & thông tin pháp nhân 1 lần duy nhất — tự động điền nhanh khi tick "Xuất hóa đơn VAT" tại bước Thanh toán.',
              'Save your corporate tax ID and billing address once to auto-fill VAT invoices at checkout in one click.'
            )}
          </p>
        </div>
        {hasSaved && (
          <span className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            {t('Đã lưu sẵn ✓', 'Saved ✓')}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="sm:col-span-2">
          <label className="block font-medium mb-1">{t('Tên công ty / Đơn vị *', 'Company / Organization Name *')}</label>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder={t('VD: Công ty TNHH Thương Mại Dịch Vụ ABC', 'e.g. ABC Trading Co., Ltd.')}
            className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded-lg px-3 py-2"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">{t('Mã số thuế (MST) *', 'Tax ID (MST) *')}</label>
          <input
            type="text"
            value={taxId}
            onChange={(e) => setTaxId(e.target.value)}
            placeholder="0312345678"
            className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded-lg px-3 py-2 font-mono"
          />
        </div>
        <div>
          <label className="block font-medium mb-1">{t('Email nhận Hóa đơn điện tử', 'E-Invoice Email')}</label>
          <input
            type="email"
            value={invoiceEmail}
            onChange={(e) => setInvoiceEmail(e.target.value)}
            placeholder="ketoan@congty.vn"
            className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded-lg px-3 py-2"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block font-medium mb-1">{t('Địa chỉ trên Giấy phép kinh doanh', 'Registered Business Address')}</label>
          <input
            type="text"
            value={companyAddress}
            onChange={(e) => setCompanyAddress(e.target.value)}
            placeholder={t('Số nhà, Đường, Phường/Xã, Quận/Huyện, Tỉnh/TP', 'Street, Ward, District, City')}
            className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded-lg px-3 py-2"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
        >
          {t('Lưu Hồ Sơ VAT', 'Save VAT Profile')}
        </button>
        {hasSaved && (
          <button
            type="button"
            onClick={handleClear}
            className="px-3.5 py-2 rounded-lg border border-red-400/35 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-500/10 cursor-pointer"
          >
            {t('Xóa hồ sơ đã lưu', 'Clear Saved')}
          </button>
        )}
      </div>
    </form>
  );
};

