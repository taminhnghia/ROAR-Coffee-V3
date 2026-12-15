import React, { useEffect, useState } from 'react';
import { CheckCircle2, Flame, Package, Users } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface CoopBatch {
  id: string;
  batchCode: string;
  titleVi: string;
  titleEn: string;
  originRegion: string;
  roastProfile: string;
  targetKg: number;
  pledgedKg: number;
  remainingKg: number;
  fillPct: number;
  retailPriceKgVnd: number;
  coopPriceKgVnd: number;
  roastDate: string;
  status: string;
  participants: Array<{
    pledgeCode: string;
    cafeName: string;
    kg: number;
    grindType: string;
    createdAt: string;
  }>;
}

const GRIND_CHOICES = [
  'Nguyên hạt (Whole Bean)',
  'Xay Pha Máy Espresso',
  'Xay Phin Truyền Thống',
  'Xay Pour-Over / V60',
];

export const RoastCoopPoolHub: React.FC = () => {
  const { t } = useI18n();
  const { user, formatPrice, showToast } = useStore();

  const [batches, setBatches] = useState<CoopBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string>('');
  const [cafeName, setCafeName] = useState(user?.fullName || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [kg, setKg] = useState(5);
  const [grindType, setGrindType] = useState(GRIND_CHOICES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{
    pledgeCode: string;
    batchTitle: string;
    roastDate: string;
    kg: number;
    totalVnd: number;
    savedVnd: number;
  } | null>(null);

  const loadBatches = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/b2b/roast-coop');
      const data = await res.json();
      if (res.ok && Array.isArray(data.batches)) {
        setBatches(data.batches);
        setActiveId((prev) => (prev && data.batches.some((b: CoopBatch) => b.id === prev) ? prev : data.batches[0]?.id || ''));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBatches();
  }, []);

  const activeBatch = batches.find((b) => b.id === activeId) || batches[0] || null;

  const handlePledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBatch) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/b2b/roast-coop/${encodeURIComponent(activeBatch.id)}/pledge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cafeName: cafeName.trim(),
          contactPhone: contactPhone.trim(),
          kg,
          grindType,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || t('Không thể góp mẻ rang lúc này.', 'Could not pledge to this roast pool.'));
        return;
      }
      setReceipt(data.pledge);
      showToast(
        t(
          `Đã góp ${data.pledge.kg}kg vào mẻ rang sỉ (${data.pledge.pledgeCode}) · Tiết kiệm ${formatPrice(data.pledge.savedVnd)}!`,
          `Pledged ${data.pledge.kg}kg (${data.pledge.pledgeCode}) · Saved ${formatPrice(data.pledge.savedVnd)}!`
        )
      );
      await loadBatches();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            <span>{t('Ghép Mẻ Rang Sỉ Xưởng ROAR · Từ 2kg Vẫn Hưởng Giá Mẻ 50kg', 'ROAR Micro-Roast Co-Op Pool · Wholesale Rate from 2kg')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111111] dark:text-white text-balance">
            {t('Mua Chung Mẻ Rang Tươi 30kg – 50kg Cho Quán Nhỏ & Văn Phòng', 'Shared 30kg–50kg Wholesale Roast Batches for Small Cafés & Offices')}
          </h2>
          <p className="text-sm text-[#202020]/70 dark:text-white/70">
            {t(
              'Không cần ôm tồn kho 50kg một lúc — nhiều chủ quán nhỏ & văn phòng ghép chung 1 mẻ rang tươi để khóa giá sỉ thấp hơn 20–25% so với giá lẻ, giao trong 24h sau hạ mẻ.',
              'Share a single 30kg–50kg fresh roast batch with fellow cafes & offices to unlock 20–25% wholesale savings from just 2kg.'
            )}
          </p>
        </div>
      </div>

      {receipt && (
        <div className="rounded-xl bg-[#003D25] text-[#F8F5EF] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#C6A667] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{t(`Đã xác nhận suất ghép mẻ ${receipt.pledgeCode}`, `Confirmed Co-Op Pledge ${receipt.pledgeCode}`)}</span>
            </p>
            <p className="text-sm font-bold">
              {receipt.batchTitle} · {receipt.kg}kg · {t('Ngày rang:', 'Roast date:')} {receipt.roastDate}
            </p>
            <p className="text-xs text-white/80 font-mono tabular-nums">
              {t('Tổng tạm tính:', 'Estimated total:')} {formatPrice(receipt.totalVnd)} ({t('Tiết kiệm', 'Saved')} {formatPrice(receipt.savedVnd)})
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReceipt(null)}
            className="px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            {t('Đóng thông báo', 'Dismiss')}
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-44 rounded-xl bg-[#202020]/6 dark:bg-white/6" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 3 Active Co-Op Batches */}
          <div className="lg:col-span-7 space-y-3.5">
            {batches.map((b) => {
              const selected = activeBatch?.id === b.id;
              const savePct = Math.round(((b.retailPriceKgVnd - b.coopPriceKgVnd) / Math.max(1, b.retailPriceKgVnd)) * 100);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setActiveId(b.id);
                    setKg((prev) => Math.min(prev, Math.max(2, b.remainingKg)));
                  }}
                  className={`w-full text-left rounded-xl border p-4 sm:p-5 transition cursor-pointer space-y-3 ${
                    selected
                      ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/5 dark:bg-[#C6A667]/10'
                      : 'border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-[#0E1612]'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                        {b.batchCode} · {b.originRegion} · {t('Rang ngày', 'Roast')} {b.roastDate}
                      </p>
                      <h3 className="text-sm sm:text-base font-bold text-[#111111] dark:text-white mt-0.5">
                        {t(b.titleVi, b.titleEn)}
                      </h3>
                      <p className="text-xs text-[#202020]/65 dark:text-white/65">{b.roastProfile}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs line-through text-[#202020]/45 dark:text-white/45 font-mono tabular-nums">
                        {formatPrice(b.retailPriceKgVnd)}/kg
                      </p>
                      <p className="text-base font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                        {formatPrice(b.coopPriceKgVnd)}/kg
                      </p>
                      <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        -{savePct}% {t('giá xưởng', 'factory rate')}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="text-[#202020]/70 dark:text-white/70">
                        {t('Đã ghép:', 'Pooled:')} <strong>{b.pledgedKg}kg</strong> / {b.targetKg}kg ({b.fillPct}%)
                      </span>
                      <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">
                        {b.remainingKg > 0 ? t(`Còn trống ${b.remainingKg}kg`, `${b.remainingKg}kg left`) : t('Đã đủ mẻ ✓', 'Full ✓')}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-500"
                        style={{ width: `${b.fillPct}%` }}
                      />
                    </div>
                  </div>

                  {b.participants.length > 0 && (
                    <div className="pt-2 border-t border-[#202020]/8 dark:border-white/8 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#202020]/65 dark:text-white/65">
                      {b.participants.slice(0, 4).map((p) => (
                        <span key={p.pledgeCode}>
                          {p.cafeName} (<strong className="font-mono">{p.kg}kg</strong>)
                        </span>
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Pledge Form */}
          {activeBatch && (
            <form
              onSubmit={handlePledge}
              className="lg:col-span-5 rounded-2xl border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-[#F8F5EF] dark:bg-[#0E1612] p-5 space-y-4"
            >
              <div className="space-y-1 pb-3 border-b border-[#202020]/10 dark:border-white/10">
                <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{activeBatch.batchCode} · {t('Chốt suất ghép mẻ', 'Join Shared Batch')}</span>
                </p>
                <h3 className="text-base font-bold text-[#111111] dark:text-white">
                  {t(activeBatch.titleVi, activeBatch.titleEn)}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                    {t('Tên quán / Văn phòng *', 'Cafe / Office Name *')}
                  </label>
                  <input
                    required
                    value={cafeName}
                    onChange={(e) => setCafeName(e.target.value)}
                    placeholder="VD: Tiệm Cà Phê Mộc Q.7"
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#14201A]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                    {t('SĐT Zalo nhận lịch giao *', 'Phone / Zalo *')}
                  </label>
                  <input
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="0909 123 456"
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#14201A] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                    {t(`Số kg góp (2–${Math.min(25, Math.max(2, activeBatch.remainingKg))}kg)`, `Pledge Weight (kg)`)}
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={Math.min(25, Math.max(2, activeBatch.remainingKg))}
                    value={kg}
                    onChange={(e) => setKg(Math.max(2, Math.min(25, Number(e.target.value) || 2)))}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#14201A] font-mono font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#202020]/75 dark:text-white/75 mb-1">
                    {t('Quy cách xay / đóng gói', 'Grind Preference')}
                  </label>
                  <select
                    value={grindType}
                    onChange={(e) => setGrindType(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#14201A]"
                  >
                    {GRIND_CHOICES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-white dark:bg-[#14201A] border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#202020]/65 dark:text-white/65">{t('Tạm tính theo giá ghép mẻ:', 'Co-Op Total:')}</span>
                  <span className="font-mono font-bold text-sm text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {formatPrice(kg * activeBatch.coopPriceKgVnd)}
                  </span>
                </div>
                <div className="flex justify-between text-[#00552B] dark:text-emerald-400">
                  <span>{t('Tiết kiệm so với mua lẻ:', 'Savings vs Retail:')}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    -{formatPrice(kg * Math.max(0, activeBatch.retailPriceKgVnd - activeBatch.coopPriceKgVnd))}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || activeBatch.remainingKg <= 0}
                className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Package className="w-4 h-4 text-[#C6A667]" />
                <span>
                  {activeBatch.remainingKg <= 0
                    ? t('Mẻ rang này đã đầy', 'Batch Pool Full')
                    : submitting
                    ? t('Đang giữ suất ghép mẻ...', 'Reserving kg...')
                    : t(`Chốt góp ${kg}kg vào mẻ ${activeBatch.batchCode}`, `Pledge ${kg}kg to ${activeBatch.batchCode}`)}
                </span>
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
};
