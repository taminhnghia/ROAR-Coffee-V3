import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Flame, Package, RefreshCw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { RoastCoopPoolHub } from '../components/RoastCoopPoolHub';

interface RoastSlot {
  id: number;
  slot_code: string;
  roast_day_label: string;
  roast_date: string;
  product_name_vi: string;
  product_slug: string;
  origin_region: string;
  roast_profile: string;
  tasting_notes: string;
  capacity_kg: number;
  reserved_kg: number;
  remaining_kg: number;
  fill_percent: number;
  price_per_kg_vnd: number;
  status: string;
}

const GRIND_OPTIONS = [
  'Nguyên hạt (Whole Bean)',
  'Xay Pha Máy Espresso',
  'Xay Phin Truyền Thống',
  'Xay Pour-Over / V60',
  'Xay Cold Brew (Thô)',
];

function fmtVnd(v: number): string {
  return `${Math.round(v || 0).toLocaleString('vi-VN')} ₫`;
}

export function RoastSchedulePage() {
  const { user, apiFetch, showToast } = useStore();
  const { t } = useI18n();
  const [slots, setSlots] = useState<RoastSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSlot, setSelectedSlot] = useState<RoastSlot | null>(null);

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [quantityKg, setQuantityKg] = useState(2);
  const [grindOption, setGrindOption] = useState(GRIND_OPTIONS[0]);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    preorderCode: string;
    roastDayLabel: string;
    roastDate: string;
    productNameVi: string;
    quantityKg: number;
    grindOption: string;
    totalVnd: number;
  } | null>(null);

  const loadSlots = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/roast-schedule');
      const data = await res.json();
      if (res.ok && data.ok) {
        setSlots(data.slots || []);
        setSelectedSlot((prev) => {
          if (prev) {
            const match = (data.slots || []).find((s: RoastSlot) => s.id === prev.id);
            if (match) return match;
          }
          return data.slots?.[0] || null;
        });
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const handleSubmitPreorder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/roast-schedule/${selectedSlot.id}/preorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          quantityKg,
          grindOption,
          deliveryAddress,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể giữ suất mẻ rang.');
        return;
      }
      setConfirmed(data.preorder);
      showToast(`Đã khóa suất ${data.preorder.preorderCode} — giao trong 24h sau hạ mẻ.`);
      await loadSlots();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
            ROAR Roastery Schedule · Fresh-off-the-Roaster 24h
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA] text-balance">
            {t('Lịch Rang Tuần Này & Đặt Trước Mẻ Rang Mới', 'Weekly Roast Calendar & Fresh Batch Pre-Order')}
          </h1>
          <p className="text-sm text-[#202020]/70 dark:text-[#F4F1EA]/70">
            {t(
              'Chọn đúng ngày rang của từng dòng hạt để khóa khối lượng trước khi lên trống rang — đóng gói túi van 1 chiều và gửi đi trong vòng 24 giờ sau khi hạ mẻ.',
              'Reserve your exact kg quota before the drum fires — sealed in one-way degassing valve bags and dispatched within 24 hours of roast.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={loadSlots}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Cập nhật hạn mức mẻ
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((k) => (
            <div key={k} className="h-44 rounded-xl border border-[#202020]/10 dark:border-white/10 animate-pulse bg-[#202020]/5" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Roast Slots Grid */}
          <div className="lg:col-span-7 space-y-4">
            {slots.map((slot) => {
              const active = selectedSlot?.id === slot.id;
              const soldOut = slot.remaining_kg <= 0;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    setSelectedSlot(slot);
                    setConfirmed(null);
                  }}
                  className={`w-full text-left rounded-xl border p-5 transition-colors cursor-pointer space-y-3 ${
                    active
                      ? 'border-[#00552B] bg-[#F8F6F0] dark:bg-[#14221B]'
                      : 'border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] hover:border-[#00552B]/50'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#00552B] dark:text-[#C6A667]">
                      <Calendar className="w-3.5 h-3.5" />
                      {slot.roast_day_label} ({slot.roast_date})
                    </span>
                    <span className="font-mono">{slot.slot_code}</span>
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-base sm:text-lg font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                      {slot.product_name_vi}
                    </h2>
                    <span className="text-sm font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                      {fmtVnd(slot.price_per_kg_vnd)} / kg
                    </span>
                  </div>

                  <p className="text-xs text-[#202020]/70 dark:text-[#F4F1EA]/70">
                    {slot.origin_region} · {slot.roast_profile}
                  </p>
                  <p className="text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60">
                    Hương vị: {slot.tasting_notes}
                  </p>

                  {/* Capacity progress */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-[#202020]/65 dark:text-[#F4F1EA]/65">
                        Đã giữ {slot.reserved_kg} / {slot.capacity_kg} kg
                      </span>
                      <span
                        className={`font-semibold ${
                          soldOut
                            ? 'text-red-600 dark:text-red-400'
                            : slot.remaining_kg <= 10
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-[#00552B] dark:text-[#7CE0AD]'
                        }`}
                      >
                        {soldOut ? 'Đã kín mẻ' : `Còn nhận ${slot.remaining_kg} kg`}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#00552B] dark:bg-[#C6A667] transition-all"
                        style={{ width: `${slot.fill_percent}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pre-Order Form */}
          <div className="lg:col-span-5 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-5">
            {confirmed ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-[#00552B] dark:text-[#7CE0AD]">
                  <CheckCircle2 className="w-5 h-5" />
                  <h3 className="text-base font-bold">Đã Khóa Suất Mẻ Rang Thành Công</h3>
                </div>
                <div className="rounded-lg bg-[#F7F5F0] dark:bg-[#0D1511] p-4 space-y-2 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-[#202020]/60 dark:text-white/60">Mã giữ suất</span>
                    <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{confirmed.preorderCode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#202020]/60 dark:text-white/60">Dòng hạt</span>
                    <span className="font-semibold text-right">{confirmed.productNameVi}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#202020]/60 dark:text-white/60">Lịch rang</span>
                    <span>{confirmed.roastDayLabel} ({confirmed.roastDate})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#202020]/60 dark:text-white/60">Khối lượng &amp; Cỡ xay</span>
                    <span>{confirmed.quantityKg} kg · {confirmed.grindOption}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#202020]/10 dark:border-white/10 font-bold text-sm">
                    <span>Tạm tính</span>
                    <span className="text-[#00552B] dark:text-[#C6A667]">{fmtVnd(confirmed.totalVnd)}</span>
                  </div>
                </div>
                <p className="text-xs text-[#202020]/65 dark:text-[#F4F1EA]/65">
                  Xưởng rang ROAR sẽ xác nhận qua Zalo/SĐT trước khi lên trống rang và gửi vận đơn trong 24h sau khi hạ mẻ.
                </p>
                <button
                  type="button"
                  onClick={() => setConfirmed(null)}
                  className="w-full py-2.5 rounded-lg border border-[#00552B] text-[#00552B] dark:text-[#C6A667] text-xs font-semibold cursor-pointer"
                >
                  Đặt thêm suất mẻ rang khác
                </button>
              </div>
            ) : selectedSlot ? (
              <form onSubmit={handleSubmitPreorder} className="space-y-4">
                <div className="space-y-1 border-b border-[#202020]/10 dark:border-white/10 pb-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                    <Flame className="w-3.5 h-3.5" />
                    Đặt trước suất rang — {selectedSlot.roast_day_label}
                  </div>
                  <h3 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                    {selectedSlot.product_name_vi}
                  </h3>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                      Khối lượng đặt (kg)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max={Math.max(0.5, selectedSlot.remaining_kg)}
                      value={quantityKg}
                      onChange={(e) => setQuantityKg(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                      Quy cách xay
                    </label>
                    <select
                      value={grindOption}
                      onChange={(e) => setGrindOption(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-xs"
                    >
                      {GRIND_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-3 text-sm">
                  <div>
                    <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                      Họ tên / Tên quán *
                    </label>
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                        SĐT / Zalo *
                      </label>
                      <input
                        required
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="0909 123 456"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                        Email (tùy chọn)
                      </label>
                      <input
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="email@domain.com"
                        className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                      Địa chỉ nhận hàng
                    </label>
                    <input
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Địa chỉ nhận hàng trong 24h sau rang"
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                      Ghi chú thêm (VD: chia túi 500g)
                    </label>
                    <input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between text-sm">
                  <span className="text-[#202020]/70 dark:text-white/70">Tạm tính suất rang</span>
                  <span className="text-lg font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                    {fmtVnd(selectedSlot.price_per_kg_vnd * quantityKg)}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || selectedSlot.remaining_kg <= 0}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  <Package className="w-4 h-4" />
                  {submitting
                    ? 'Đang khóa suất mẻ rang...'
                    : selectedSlot.remaining_kg <= 0
                    ? 'Mẻ rang này đã hết suất'
                    : 'Khóa Suất Mẻ Rang Ngay'}
                </button>
              </form>
            ) : null}
          </div>
        </div>
      )}

      {/* B2B Micro-Roast Co-Op 30kg-50kg Shared Wholesale Pool */}
      <RoastCoopPoolHub />
    </div>
  );
}
