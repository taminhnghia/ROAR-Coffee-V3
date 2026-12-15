import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Download,
  HeartHandshake,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';

interface AdminCustomerRfmPanelProps {
  customers: any[];
  orders: any[];
  showToast: (msg: string) => void;
}

type RfmTier = 'all' | 'vip' | 'dormant' | 'new_potential' | 'active';

interface EnrichedCustomerRfm {
  id: string;
  name: string;
  email: string;
  phone: string;
  orderCount: number;
  totalSpentVnd: number;
  daysSinceLastOrder: number | null;
  tier: Exclude<RfmTier, 'all'>;
  voucherCode: string;
  discountLabel: string;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')}₫`;

function parseDateMs(raw: any): number {
  if (!raw) return 0;
  if (typeof raw === 'number') return raw > 1e12 ? raw : raw * 1000;
  if (typeof raw === 'object' && typeof raw.seconds === 'number') return raw.seconds * 1000;
  const parsed = Date.parse(String(raw));
  return Number.isFinite(parsed) ? parsed : 0;
}

export const AdminCustomerRfmPanel: React.FC<AdminCustomerRfmPanelProps> = ({
  customers,
  orders,
  showToast,
}) => {
  const { t } = useI18n();
  const [selectedTier, setSelectedTier] = useState<RfmTier>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const enriched = useMemo<EnrichedCustomerRfm[]>(() => {
    const now = Date.now();
    const msDay = 24 * 60 * 60 * 1000;

    // Build order aggregates keyed by normalized email and user_id
    const byEmail = new Map<string, { count: number; spent: number; lastMs: number }>();
    const byUserId = new Map<string, { count: number; spent: number; lastMs: number }>();

    for (const o of orders || []) {
      const st = String(o?.order_status || o?.status || '').toLowerCase();
      if (st.includes('cancel') || st.includes('hủy') || st.includes('huy')) continue;

      const amount = Number(o?.total_vnd ?? o?.total_amount_vnd ?? o?.total ?? 0) || 0;
      const ts = parseDateMs(o?.created_at || o?.createdAt || o?.order_date);

      const emailKey = String(o?.customer_email || o?.email || '').trim().toLowerCase();
      if (emailKey) {
        const cur = byEmail.get(emailKey) || { count: 0, spent: 0, lastMs: 0 };
        cur.count += 1;
        cur.spent += amount;
        if (ts > cur.lastMs) cur.lastMs = ts;
        byEmail.set(emailKey, cur);
      }

      const uidKey = o?.user_id != null ? String(o.user_id) : '';
      if (uidKey) {
        const cur = byUserId.get(uidKey) || { count: 0, spent: 0, lastMs: 0 };
        cur.count += 1;
        cur.spent += amount;
        if (ts > cur.lastMs) cur.lastMs = ts;
        byUserId.set(uidKey, cur);
      }
    }

    return (customers || [])
      .map((c, idx) => {
        const email = String(c?.email || '').trim();
        const emailLower = email.toLowerCase();
        const idStr = String(c?.id ?? c?.uid ?? idx);
        const agg = byEmail.get(emailLower) || byUserId.get(idStr);

        const orderCount = Math.max(
          agg?.count || 0,
          Number(c?.orders_count ?? c?.order_count ?? 0) || 0
        );
        const totalSpentVnd = Math.max(
          agg?.spent || 0,
          Number(c?.total_spent_vnd ?? c?.total_spent ?? 0) || 0
        );

        const lastOrderMs =
          agg?.lastMs ||
          parseDateMs(c?.last_order_at || c?.lastOrderAt || (orderCount > 0 ? c?.updated_at : 0));
        const joinedMs = parseDateMs(c?.created_at || c?.createdAt);

        const daysSinceLastOrder =
          lastOrderMs > 0 ? Math.max(0, Math.floor((now - lastOrderMs) / msDay)) : null;
        const daysSinceJoined =
          joinedMs > 0 ? Math.max(0, Math.floor((now - joinedMs) / msDay)) : 0;

        let tier: Exclude<RfmTier, 'all'> = 'active';
        let voucherCode = 'ROARLOYAL8';
        let discountLabel = '-8%';

        if (orderCount >= 1 && daysSinceLastOrder !== null && daysSinceLastOrder >= 45) {
          tier = 'dormant';
          voucherCode = 'ROARCOMEBACK12';
          discountLabel = '-12%';
        } else if (totalSpentVnd >= 1_500_000 || orderCount >= 3) {
          tier = 'vip';
          voucherCode = 'ROARVIP15';
          discountLabel = '-15%';
        } else if (orderCount === 0 || (orderCount === 1 && daysSinceJoined <= 30)) {
          tier = 'new_potential';
          voucherCode = 'ROARWELCOME10';
          discountLabel = '-10%';
        }

        return {
          id: idStr,
          name: String(c?.full_name || c?.name || c?.display_name || email.split('@')[0] || 'Khách hàng'),
          email,
          phone: String(c?.phone || c?.phone_number || ''),
          orderCount,
          totalSpentVnd,
          daysSinceLastOrder,
          tier,
          voucherCode,
          discountLabel,
        };
      })
      .sort((a, b) => b.totalSpentVnd - a.totalSpentVnd || b.orderCount - a.orderCount);
  }, [customers, orders]);

  const summary = useMemo(() => {
    const counts = { all: enriched.length, vip: 0, dormant: 0, new_potential: 0, active: 0 };
    const value = { all: 0, vip: 0, dormant: 0, new_potential: 0, active: 0 };
    for (const c of enriched) {
      counts[c.tier] += 1;
      value[c.tier] += c.totalSpentVnd;
      value.all += c.totalSpentVnd;
    }
    return { counts, value };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enriched.filter((c) => {
      if (selectedTier !== 'all' && c.tier !== selectedTier) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    });
  }, [enriched, selectedTier, searchQuery]);

  const buildPersonalizedMessage = (c: EnrichedCustomerRfm) => {
    if (c.tier === 'dormant') {
      return `Chào ${c.name}, ROAR Coffee nhớ gu cà phê của bạn! Đã ${
        c.daysSinceLastOrder ?? 45
      } ngày từ mẻ rang gần nhất — xưởng vừa ra lò lô Arabica Cầu Đất & Fine Robusta mới rang hôm nay. Tặng riêng bạn mã ${
        c.voucherCode
      } (${c.discountLabel}) khi đặt lại trong tuần này tại roarcoffee.vn nhé!`;
    }
    if (c.tier === 'vip') {
      return `Chào ${c.name}, cảm ơn bạn đã đồng hành cùng ROAR Coffee (${
        c.orderCount
      } đơn · ${fmtVnd(c.totalSpentVnd)}). Xưởng gửi tặng đặc quyền VIP mã ${
        c.voucherCode
      } (${c.discountLabel}) + ưu tiên suất thử mẻ Specialty Micro-lot mới nhất trong tháng này ạ!`;
    }
    if (c.tier === 'new_potential') {
      return `Chào ${c.name}, chào mừng bạn gia nhập cộng đồng ROAR Coffee! Nếu cần tư vấn gu hạt (Phin đậm, Espresso hay Pour-over thanh), nhắn xưởng hỗ trợ ngay nhé. Tặng bạn mã làm quen ${c.voucherCode} (${c.discountLabel}) cho đơn hạt rang mới tại roarcoffee.vn!`;
    }
    return `Chào ${c.name}, mẻ cà phê ở nhà bạn sắp hết chưa? ROAR Coffee vừa rang lô mới sáng nay — tặng riêng bạn mã tri ân ${c.voucherCode} (${c.discountLabel}) để tiếp năng lượng chuẩn vị Specialty nhé!`;
  };

  const handleCopyMessage = async (c: EnrichedCustomerRfm) => {
    try {
      await navigator.clipboard.writeText(buildPersonalizedMessage(c));
      setCopiedId(c.id);
      showToast(
        t(
          `Đã chép tin nhắn chăm sóc kèm mã ${c.voucherCode} cho ${c.name}!`,
          `Copied personalized win-back message (${c.voucherCode}) for ${c.name}!`
        )
      );
      window.setTimeout(() => setCopiedId((prev) => (prev === c.id ? null : prev)), 2200);
    } catch {
      showToast(t('Không thể truy cập clipboard.', 'Unable to access clipboard.'));
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      showToast(t('Không có khách hàng nào trong phân khúc này để xuất.', 'No customers in this segment to export.'));
      return;
    }
    const headers = ['Name', 'Email', 'Phone', 'RFM_Tier', 'Orders', 'Total_Spent_VND', 'Days_Since_Last_Order', 'Suggested_Voucher'];
    const rows = filtered.map((c) => [
      `"${c.name.replace(/"/g, '""')}"`,
      `"${c.email.replace(/"/g, '""')}"`,
      `"${c.phone.replace(/"/g, '""')}"`,
      c.tier,
      String(c.orderCount),
      String(Math.round(c.totalSpentVnd)),
      c.daysSinceLastOrder != null ? String(c.daysSinceLastOrder) : '',
      c.voucherCode,
    ]);
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `roar-rfm-${selectedTier}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(
      t(
        `Đã xuất ${filtered.length} khách hàng phân khúc "${selectedTier}" ra file CSV!`,
        `Exported ${filtered.length} customers in "${selectedTier}" segment to CSV!`
      )
    );
  };

  const tierCards: Array<{
    id: Exclude<RfmTier, 'all'>;
    label: string;
    desc: string;
    icon: React.ReactNode;
    accentClass: string;
    badgeClass: string;
  }> = [
    {
      id: 'vip',
      label: t('VIP / Champions', 'VIP / Champions'),
      desc: t('≥3 đơn hoặc ≥1,5tr', '≥3 orders or ≥1.5M₫'),
      icon: <Crown className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
      accentClass: 'border-amber-200 dark:border-amber-900/60',
      badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
    },
    {
      id: 'dormant',
      label: t('Ngủ Đông >45 Ngày', 'At-Risk (>45d)'),
      desc: t('Cần gửi mã gọi lại', 'Win-back needed'),
      icon: <Clock className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
      accentClass: 'border-rose-200 dark:border-rose-900/60',
      badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
    },
    {
      id: 'new_potential',
      label: t('Khách Mới Tiềm Năng', 'New Potential'),
      desc: t('Chưa mua / mới gia nhập', '0 orders / recent join'),
      icon: <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />,
      accentClass: 'border-blue-200 dark:border-blue-900/60',
      badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
    },
    {
      id: 'active',
      label: t('Thân Thiết Hoạt Động', 'Active Loyal'),
      desc: t('Mua đều trong 45 ngày', 'Active within 45d'),
      icon: <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
      accentClass: 'border-emerald-200 dark:border-emerald-900/60',
      badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
    },
  ];

  const tierMetaMap = Object.fromEntries(tierCards.map((c) => [c.id, c]));

  return (
    <section className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#00552B]/10 dark:bg-emerald-950/70 text-[#00552B] dark:text-emerald-300 flex items-center justify-center">
            <HeartHandshake className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
              {t('Phân Khúc Khách Hàng RFM & Kịch Bản Win-Back Tự Động', 'RFM Customer Segmentation & Automated Win-Back')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(
                'Tự động phân nhóm theo Tần suất, Chi tiêu & Độ gần đơn hàng — 1 chạm sao chép tin nhắn Zalo kèm mã ưu đãi cá nhân hóa.',
                'Auto-grouped by Recency, Frequency & Monetary value — 1-click copy personalized Zalo/Email messages with targeted vouchers.'
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          {t('Xuất CSV Phân Khúc', 'Export Segment CSV')}
        </button>
      </div>

      {/* 4 RFM Segment Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {tierCards.map((card) => {
          const isSelected = selectedTier === card.id;
          const count = summary.counts[card.id];
          const val = summary.value[card.id];
          const pct = summary.counts.all > 0 ? Math.round((count / summary.counts.all) * 100) : 0;

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setSelectedTier(isSelected ? 'all' : card.id)}
              className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? 'ring-2 ring-[#00552B] bg-emerald-50/50 dark:bg-[#1E332A] border-[#00552B]'
                  : `bg-slate-50/70 dark:bg-[#1B2B24] hover:bg-white dark:hover:bg-[#20332B] ${card.accentClass}`
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{card.label}</span>
                {card.icon}
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                  {count}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  ({pct}%)
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{card.desc}</span>
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                  {fmtVnd(val)}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSelectedTier('all')}
            className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
              selectedTier === 'all'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#23362E] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#2C4238]'
            }`}
          >
            {t('Tất cả', 'All')} ({summary.counts.all})
          </button>
          {tierCards.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedTier(c.id)}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                selectedTier === c.id
                  ? 'bg-[#00552B] text-white'
                  : 'bg-slate-100 dark:bg-[#23362E] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-[#2C4238]'
              }`}
            >
              {c.label} ({summary.counts[c.id]})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Lọc tên, email, SĐT...', 'Filter name, email, phone...')}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#00552B]"
          />
        </div>
      </div>

      {/* Actionable Customer List (Top 12) */}
      {filtered.length === 0 ? (
        <div className="text-center py-6 text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-[#2C4238] rounded-lg">
          {t('Chưa có khách hàng phù hợp với bộ lọc RFM hiện tại.', 'No customers match the current RFM filter.')}
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 dark:border-[#2C4238] rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#1B2B24] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#2C4238]">
              <tr>
                <th className="py-2.5 px-3 font-semibold">{t('Khách hàng', 'Customer')}</th>
                <th className="py-2.5 px-3 font-semibold">{t('Phân khúc RFM', 'RFM Tier')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{t('Đơn / Chi tiêu', 'Orders / LTV')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{t('Lần mua cuối', 'Recency')}</th>
                <th className="py-2.5 px-3 font-semibold text-right">{t('Hành động nhanh', 'Quick Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#243830]">
              {filtered.slice(0, 12).map((c) => {
                const meta = tierMetaMap[c.tier];
                const isCopied = copiedId === c.id;
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-[#1B2B24]/60">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{c.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {c.email || c.phone || '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        {c.voucherCode} ({c.discountLabel})
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {fmtVnd(c.totalSpentVnd)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {c.orderCount} {t('đơn', 'orders')}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {c.daysSinceLastOrder != null
                        ? `${c.daysSinceLastOrder} ${t('ngày trước', 'd ago')}`
                        : t('Chưa có đơn', 'No orders')}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(c)}
                        className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                          isCopied
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#00552B]/10 hover:bg-[#00552B] text-[#00552B] hover:text-white dark:bg-emerald-950/70 dark:text-emerald-300 dark:hover:bg-emerald-700 dark:hover:text-white'
                        }`}
                      >
                        {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {isCopied ? t('Đã chép tin', 'Copied') : t('Chép Tin Zalo', 'Copy Zalo Msg')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length > 12 && (
            <div className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#1B2B24] border-t border-slate-200 dark:border-[#2C4238]">
              {t(
                `Đang hiển thị 12 / ${filtered.length} khách hàng chi tiêu cao nhất trong nhóm — dùng "Xuất CSV Phân Khúc" để tải toàn bộ.`,
                `Showing top 12 of ${filtered.length} customers in this segment — use "Export Segment CSV" for the full list.`
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
