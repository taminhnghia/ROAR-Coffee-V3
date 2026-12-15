import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coffee,
  CreditCard,
  MapPin,
  RefreshCw,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface VerifiedCardPayload {
  id: number;
  card_type: 'roar_club' | 'roar_neighbor';
  card_number: string;
  holder_name: string;
  tier_name: string;
  neighborhood_area?: string;
  favorite_drink?: string;
  status: string;
  issued_at?: string;
}

interface RecentCheckinRow {
  id: number;
  card_number: string;
  card_type: string;
  holder_name: string;
  location_name: string;
  redeemed_free_cup: number;
  points_awarded: number;
  note?: string;
  created_at: string;
}

const POS_LOCATIONS = [
  'ROAR Flagship Q.1 (42 Lý Tự Trọng)',
  'ROAR Barista Lab Thảo Điền',
  'ROAR Lounge Phú Mỹ Hưng Q.7',
  'ROAR Heritage House Hoàn Kiếm',
  'ROAR Cầu Đất Origin Lab',
];

export const PosMemberCardCheckinPanel: React.FC = () => {
  const { apiFetch, showToast } = useStore();

  const [cardInput, setCardInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [verifiedCard, setVerifiedCard] = useState<VerifiedCardPayload | null>(null);
  const [checkinsCount, setCheckinsCount] = useState(0);
  const [monthlyCupRedeemed, setMonthlyCupRedeemed] = useState(false);
  const [verifyError, setVerifyError] = useState('');

  const [locationName, setLocationName] = useState(POS_LOCATIONS[0]);
  const [redeemFreeCup, setRedeemFreeCup] = useState(false);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [recent, setRecent] = useState<RecentCheckinRow[]>([]);
  const [todayCount, setTodayCount] = useState(0);
  const [freeCupsToday, setFreeCupsToday] = useState(0);
  const [loadingFeed, setLoadingFeed] = useState(false);

  const loadRecentCheckins = useCallback(async () => {
    setLoadingFeed(true);
    try {
      const res = await apiFetch('/api/ops/cards/checkins');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.ok) {
        setRecent(Array.isArray(data.recent) ? data.recent : []);
        setTodayCount(Number(data.todayCount || 0));
        setFreeCupsToday(Number(data.freeCupsToday || 0));
      }
    } finally {
      setLoadingFeed(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadRecentCheckins();
  }, [loadRecentCheckins]);

  const handleLookupCard = async (e?: React.FormEvent, explicitCode?: string) => {
    e?.preventDefault();
    const raw = (explicitCode ?? cardInput).trim().toUpperCase();
    if (!raw) return;
    setSearching(true);
    setVerifyError('');
    try {
      const res = await apiFetch(`/api/farm-membership/cards/verify/${encodeURIComponent(raw)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.card) {
        setVerifiedCard(null);
        setVerifyError(data?.error || 'Không tìm thấy số thẻ trên hệ thống ROAR COFFEE®.');
        return;
      }
      setVerifiedCard(data.card);
      setCheckinsCount(Number(data.checkinsCount || 0));
      setMonthlyCupRedeemed(Boolean(data.monthlyFreeCupRedeemed));
      setRedeemFreeCup(false);
    } finally {
      setSearching(false);
    }
  };

  const handleConfirmCheckin = async () => {
    if (!verifiedCard) return;
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/ops/cards/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardNumber: verifiedCard.card_number,
          redeemFreeCup,
          locationName,
          note: note.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        showToast(data?.error || 'Không thể ghi nhận check-in thẻ.');
        return;
      }
      showToast(
        `Check-in thành công ${verifiedCard.holder_name}! +${data.pointsAwarded ?? 25} điểm ROAR${
          redeemFreeCup ? ' · Đã đổi ly cà phê thử nếm tháng này' : ''
        }.`
      );
      setNote('');
      setRedeemFreeCup(false);
      setCheckinsCount((c) => c + 1);
      if (redeemFreeCup) setMonthlyCupRedeemed(true);
      await loadRecentCheckins();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">Lượt quét thẻ hôm nay</p>
            <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] mt-0.5 tabular-nums">{todayCount}</p>
          </div>
          <ScanLine className="w-6 h-6 text-[#00552B]/60 dark:text-[#C6A667]/70" />
        </div>
        <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">Ly miễn phí / Cupping hôm nay</p>
            <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] mt-0.5 tabular-nums">{freeCupsToday}</p>
          </div>
          <Coffee className="w-6 h-6 text-[#C6A667]" />
        </div>
        <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">Điểm cộng mỗi lượt check-in</p>
            <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] mt-0.5">+25 pts</p>
          </div>
          <Sparkles className="w-6 h-6 text-[#00552B]/60 dark:text-[#C6A667]/70" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: POS Card Scanner / Lookup */}
        <div className="lg:col-span-6 bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-bold">POS Quét Thẻ ROAR Club & Hàng Xóm ROAR</h2>
              <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
                Nhập hoặc quét barcode/QR số thẻ (VD: RC-..., RN-...) để xác thực hạng thẻ & đặc quyền tại quầy.
              </p>
            </div>
            <CreditCard className="w-5 h-5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          </div>

          <form onSubmit={handleLookupCard} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#202020]/40 dark:text-[#F1EFEA]/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={cardInput}
                onChange={(e) => setCardInput(e.target.value.toUpperCase())}
                placeholder="Nhập mã thẻ (VD: ROAR-CLB-... hoặc ROAR-NBR-...)"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 font-mono text-sm uppercase focus:outline-none focus:border-[#00552B]"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2.5 rounded-lg bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25] cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {searching ? 'Đang tra...' : 'Kiểm tra thẻ'}
            </button>
          </form>

          {verifyError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-700 dark:text-red-300 font-medium">
              {verifyError}
            </div>
          )}

          {verifiedCard && (
            <div className="space-y-4 pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <div
                className={`rounded-xl p-4 border ${
                  verifiedCard.card_type === 'roar_neighbor'
                    ? 'bg-[#2A1D15] text-[#F8F5EF] border-[#E3B873]/50'
                    : 'bg-[#003D25] text-[#F8F5EF] border-[#C6A667]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-widest text-[#E3B873] font-bold">
                      {verifiedCard.card_type === 'roar_neighbor' ? 'THẺ HÀNG XÓM ROAR (-12% · 0Đ SHIP)' : 'THẺ THÀNH VIÊN ROAR CLUB'}
                    </p>
                    <p className="font-serif text-xl font-bold mt-0.5">{verifiedCard.holder_name}</p>
                    <p className="font-mono text-xs text-[#F8F5EF]/80 mt-0.5">
                      {verifiedCard.card_number} · {verifiedCard.tier_name}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                      verifiedCard.status === 'active' ? 'bg-emerald-500/25 text-emerald-200' : 'bg-red-500/30 text-red-200'
                    }`}
                  >
                    {verifiedCard.status}
                  </span>
                </div>

                <div className="mt-3 pt-2.5 border-t border-white/15 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#F8F5EF]/80">
                  {verifiedCard.neighborhood_area && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#E3B873]" />
                      {verifiedCard.neighborhood_area}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Coffee className="w-3 h-3 text-[#E3B873]" />
                    Gu: {verifiedCard.favorite_drink || 'Phin Sữa Đá'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono">
                    <ShieldCheck className="w-3 h-3 text-[#E3B873]" />
                    Đã check-in: {checkinsCount} lượt
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Chi nhánh / Điểm quét POS</label>
                  <select
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs"
                  >
                    {POS_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <label
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs cursor-pointer ${
                    monthlyCupRedeemed
                      ? 'bg-[#202020]/5 dark:bg-white/5 border-[#202020]/10 dark:border-white/10 opacity-65'
                      : 'bg-[#00552B]/8 dark:bg-[#C6A667]/12 border-[#00552B]/25 dark:border-[#C6A667]/30 font-semibold'
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={monthlyCupRedeemed}
                    checked={redeemFreeCup}
                    onChange={(e) => setRedeemFreeCup(e.target.checked)}
                    className="accent-[#00552B] w-4 h-4"
                  />
                  <span>
                    {monthlyCupRedeemed
                      ? 'Chủ thẻ đã sử dụng ly miễn phí / Cupping đặc quyền trong tháng này.'
                      : 'Đánh dấu đổi 01 ly thử nếm miễn phí tháng này (Đặc quyền Chủ Thẻ)'}
                  </span>
                </label>

                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ghi chú quầy bar (VD: Đã áp -12% hóa đơn tại quầy, khách mua thêm 2 gói Phin)..."
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs"
                />

                <button
                  type="button"
                  disabled={submitting || verifiedCard.status !== 'active'}
                  onClick={handleConfirmCheckin}
                  className="w-full py-2.5 rounded-xl bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25] transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#C6A667]" />
                  <span>{submitting ? 'Đang ghi nhận...' : 'Xác Nhận Check-in & Cộng +25 Điểm ROAR'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Recent POS Check-in Feed */}
        <div className="lg:col-span-6 bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-bold">Nhật Ký Quét Thẻ Gần Nhất</h3>
              <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">Tự động đồng bộ điểm thưởng vào ví thành viên.</p>
            </div>
            <button
              type="button"
              onClick={loadRecentCheckins}
              disabled={loadingFeed}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:border-[#00552B] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
              <span>Làm mới</span>
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 space-y-2">
              <UserCheck className="w-8 h-8 mx-auto opacity-30" />
              <p>Chưa có lượt check-in thẻ nào được ghi nhận hôm nay.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#202020]/8 dark:divide-white/8 max-h-[460px] overflow-y-auto pr-1">
              {recent.map((row) => (
                <div key={row.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-[#202020] dark:text-[#F1EFEA]">{row.holder_name}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCardInput(row.card_number);
                          handleLookupCard(undefined, row.card_number);
                        }}
                        className="font-mono text-[11px] text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                      >
                        {row.card_number}
                      </button>
                      {row.redeemed_free_cup === 1 && (
                        <span className="px-1.5 py-0.5 rounded bg-[#C6A667]/20 text-[#7A5B1F] dark:text-[#F0D59B] text-[10px] font-bold">
                          Free Cup
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                      {row.location_name} {row.note ? `· ${row.note}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">+{row.points_awarded} pts</p>
                    <p className="text-[10px] font-mono text-[#202020]/45 dark:text-[#F1EFEA]/45">
                      {row.created_at ? new Date(row.created_at.replace(' ', 'T') + 'Z').toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
