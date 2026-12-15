import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BellRing, Check, Copy, ExternalLink, RefreshCw, Repeat, Search } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';

interface RestockCandidate {
  customerKey: string;
  customerName: string;
  phone: string;
  email: string;
  lastOrderCode: string;
  lastOrderDate: string;
  lastProductName: string;
  estimatedWeightGrams: number;
  estimatedCycleDays: number;
  daysSinceOrder: number;
  daysRemaining: number;
  status: 'overdue' | 'due_soon' | 'stocked';
  totalOrders: number;
  totalSpentVnd: number;
}

function estimateGramsFromOrder(order: any): { grams: number; productName: string } {
  const items = Array.isArray(order.items) ? order.items : [];
  let grams = 0;
  let firstName = 'Cà phê rang mộc ROAR';

  if (items.length > 0) {
    firstName = String(items[0].product_name || items[0].name || firstName);
    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity || 1));
      const label = `${item.variant_label || ''} ${item.product_name || ''} ${item.name || ''}`.toLowerCase();
      if (label.includes('1kg') || label.includes('1000g')) grams += 1000 * qty;
      else if (label.includes('500g')) grams += 500 * qty;
      else if (label.includes('250g')) grams += 250 * qty;
      else if (label.includes('200g')) grams += 200 * qty;
      else grams += 500 * qty;
    }
  } else {
    const total = Number(order.total_vnd || 0);
    grams = total >= 1200000 ? 3000 : total >= 400000 ? 1000 : 500;
  }

  return { grams: Math.max(200, grams), productName: firstName };
}

function estimateCycleDays(grams: number): number {
  // B2B / heavy buyers (>= 3kg) typically reorder every ~14–18 days
  if (grams >= 3000) return 15;
  if (grams >= 1000) return 38;
  if (grams >= 500) return 22;
  return 12;
}

export const AdminSmartRestockRadar: React.FC = () => {
  const { t } = useI18n();
  const { apiFetch, showToast, formatPrice } = useStore();

  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'due_soon' | 'overdue'>('all');
  const [search, setSearch] = useState('');
  const [voucherCode, setVoucherCode] = useState('ROARBACK10');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/orders');
      if (res.ok) {
        const data = await res.json();
        setOrders(Array.isArray(data?.orders) ? data.orders : Array.isArray(data) ? data : []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const candidates = useMemo<RestockCandidate[]>(() => {
    const map = new Map<string, RestockCandidate>();
    const nowMs = Date.now();

    const validOrders = orders
      .filter((o) => String(o.status || '').toLowerCase() !== 'cancelled')
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

    for (const order of validOrders) {
      const phone = String(order.customer_phone || order.phone || '').trim();
      const email = String(order.customer_email || order.email || '').trim();
      const name = String(order.customer_name || order.full_name || 'Khách ROAR').trim();
      const key = phone || email.toLowerCase() || name.toLowerCase();
      if (!key) continue;

      const existing = map.get(key);
      if (existing) {
        existing.totalOrders += 1;
        existing.totalSpentVnd += Number(order.total_vnd || 0);
        continue;
      }

      const { grams, productName } = estimateGramsFromOrder(order);
      const cycle = estimateCycleDays(grams);
      const orderTime = new Date(order.created_at || Date.now()).getTime();
      const daysSince = Math.max(0, Math.floor((nowMs - orderTime) / 86400000));
      const daysRemaining = cycle - daysSince;
      const status: RestockCandidate['status'] =
        daysRemaining < 0 ? 'overdue' : daysRemaining <= 7 ? 'due_soon' : 'stocked';

      map.set(key, {
        customerKey: key,
        customerName: name,
        phone,
        email,
        lastOrderCode: String(order.order_code || `#${order.id}`),
        lastOrderDate: String(order.created_at || '').slice(0, 10),
        lastProductName: productName,
        estimatedWeightGrams: grams,
        estimatedCycleDays: cycle,
        daysSinceOrder: daysSince,
        daysRemaining,
        status,
        totalOrders: 1,
        totalSpentVnd: Number(order.total_vnd || 0),
      });
    }

    return Array.from(map.values()).sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (filter === 'due_soon' && c.status !== 'due_soon') return false;
      if (filter === 'overdue' && c.status !== 'overdue') return false;
      if (!q) return true;
      return (
        c.customerName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.lastProductName.toLowerCase().includes(q)
      );
    });
  }, [candidates, filter, search]);

  const counts = useMemo(() => {
    return {
      dueSoon: candidates.filter((c) => c.status === 'due_soon').length,
      overdue: candidates.filter((c) => c.status === 'overdue').length,
      total: candidates.length,
    };
  }, [candidates]);

  const buildPersonalizedMessage = (c: RestockCandidate) => {
    return [
      `Chào anh/chị ${c.customerName} ạ!`,
      `ROAR COFFEE® thấy anh/chị đã đặt "${c.lastProductName}" cách đây ${c.daysSinceOrder} ngày — tầm này chắc mẻ rang cũ ở nhà/quán cũng sắp vơi rồi đúng không ạ?`,
      `Tuần này xưởng vừa xuất lò mẻ rang mộc mới thơm lắm, ROAR gửi tặng riêng anh/chị mã ${voucherCode.trim().toUpperCase() || 'ROARBACK10'} khi đặt lại tại roarcoffee.vn/shop hoặc nhắn trực tiếp em lên đơn giao nhanh luôn nhé!`,
    ].join('\n');
  };

  const handleCopyMessage = (c: RestockCandidate) => {
    const msg = buildPersonalizedMessage(c);
    navigator.clipboard?.writeText(msg);
    setCopiedKey(c.customerKey);
    setTimeout(() => setCopiedKey(null), 1800);
    showToast(t(`Đã sao chép tin nhắn nhắc mua lại cho ${c.customerName}!`, `Copied restock message for ${c.customerName}!`));
  };

  return (
    <div className="space-y-4">
      {/* Top KPI & Controls */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Repeat className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              {t('Radar Nhắc Mua Lại Thông Minh (Theo Chu Kỳ Tiêu Thụ Hạt)', 'Smart Coffee Restock & Re-Order Radar')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t(
                'Tự động tính chu kỳ uống hết cà phê từ lịch sử đơn hàng thật (250g ≈ 12 ngày, 500g ≈ 22 ngày, 1kg ≈ 38 ngày, sỉ ≥3kg ≈ 15 ngày) để nhắc khách đúng thời điểm vàng.',
                'Estimates depletion cycles from live order weights so you can re-engage customers right before they run out of coffee.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] px-3 py-1.5 text-xs">
              <span className="text-slate-500 font-semibold">Mã tặng kèm:</span>
              <input
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                className="w-28 bg-transparent font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={loadOrders}
              className="p-2 rounded-xl border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#1E2E27] cursor-pointer"
              aria-label="Refresh restock radar"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-3.5">
            <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">Sắp hết cà phê (≤ 7 ngày tới)</div>
            <div className="text-2xl font-mono font-extrabold tabular-nums text-amber-700 dark:text-amber-300 mt-0.5">
              {counts.dueSoon}
            </div>
          </div>
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/70 dark:bg-rose-950/20 p-3.5">
            <div className="text-[11px] font-semibold text-rose-800 dark:text-rose-300">Đã quá chu kỳ mua lại</div>
            <div className="text-2xl font-mono font-extrabold tabular-nums text-rose-700 dark:text-rose-300 mt-0.5">
              {counts.overdue}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#0E1512] p-3.5">
            <div className="text-[11px] font-semibold text-slate-500">Tổng khách đang theo dõi</div>
            <div className="text-2xl font-mono font-extrabold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {counts.total}
            </div>
          </div>
        </div>

        {/* Filter & Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all' as const, label: `Tất cả (${counts.total})` },
              { id: 'due_soon' as const, label: `Sắp hết tuần này (${counts.dueSoon})` },
              { id: 'overdue' as const, label: `Quá hạn đặt lại (${counts.overdue})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[#00552B] text-white'
                    : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên khách, SĐT, dòng hạt..."
              className="w-full rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#0E1512] pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Customer List */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Đang phân tích chu kỳ đơn hàng...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            Chưa có khách hàng nào trong nhóm lọc này.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-[#2C4238]">
            {filtered.slice(0, 30).map((c) => {
              const cleanPhone = c.phone.replace(/[^0-9]/g, '');
              return (
                <div
                  key={c.customerKey}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-[#1C2C25] transition"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{c.customerName}</span>
                      <span className="text-xs font-mono text-slate-500">{c.phone || c.email}</span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                          c.status === 'overdue'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : c.status === 'due_soon'
                            ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {c.status === 'overdue'
                          ? `Quá hạn ${Math.abs(c.daysRemaining)} ngày`
                          : c.status === 'due_soon'
                          ? `Còn ~${c.daysRemaining} ngày hết hạt`
                          : `Còn ~${c.daysRemaining} ngày`}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      Đơn gần nhất: <strong>{c.lastProductName}</strong> ({c.estimatedWeightGrams}g · chu kỳ ~{c.estimatedCycleDays} ngày) · Đặt ngày {c.lastOrderDate} ({c.daysSinceOrder} ngày trước)
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {c.totalOrders} đơn · Tổng chi tiêu {formatPrice(c.totalSpentVnd)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyMessage(c)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
                    >
                      {copiedKey === c.customerKey ? (
                        <Check className="w-3.5 h-3.5 text-[#C6A667]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[#C6A667]" />
                      )}
                      Chép tin nhắc mua lại
                    </button>
                    {cleanPhone.length >= 9 && (
                      <a
                        href={`https://zalo.me/${cleanPhone}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-[#2C4238] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#00552B] whitespace-nowrap"
                      >
                        <BellRing className="w-3.5 h-3.5 text-sky-500" />
                        Mở Zalo
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
