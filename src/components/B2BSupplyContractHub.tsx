import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock, Plus, Printer, ShieldCheck, TrendingDown } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';

interface SupplyContract {
  id: number;
  contract_code: string;
  partner_name: string;
  tax_id: string;
  contact_name: string;
  contact_phone: string;
  product_line: string;
  duration_months: number;
  start_date: string;
  end_date: string;
  locked_price_vnd: number;
  market_ref_price_vnd: number;
  committed_kg: number;
  drawn_kg: number;
  status: string;
  notes: string;
}

export const B2BSupplyContractHub: React.FC<{ adminMode?: boolean }> = ({ adminMode = false }) => {
  const { t } = useI18n();
  const { apiFetch, formatPrice, showToast } = useStore();

  const [contracts, setContracts] = useState<SupplyContract[]>([]);
  const [partnerName, setPartnerName] = useState('');
  const [productLine, setProductLine] = useState('House Espresso Blend 70A/30R (Rang Medium-Dark)');
  const [durationMonths, setDurationMonths] = useState(6);
  const [lockedPrice, setLockedPrice] = useState(248000);
  const [marketRef, setMarketRef] = useState(275000);
  const [committedKg, setCommittedKg] = useState(600);
  const [drawInput, setDrawInput] = useState<Record<number, number>>({});

  const loadContracts = async () => {
    const res = await apiFetch('/api/specialty/contracts');
    if (res.ok) {
      const d = await res.json();
      setContracts(Array.isArray(d.contracts) ? d.contracts : []);
    }
  };

  useEffect(() => {
    void loadContracts();
  }, []);

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim() || !productLine.trim()) return;
    const res = await apiFetch('/api/specialty/contracts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        partner_name: partnerName.trim(),
        product_line: productLine.trim(),
        duration_months: durationMonths,
        locked_price_vnd: lockedPrice,
        market_ref_price_vnd: marketRef,
        committed_kg: committedKg,
      }),
    });
    if (res.ok) {
      setPartnerName('');
      showToast(t('Đã phát hành Hợp đồng Nguyên tắc & Khóa Giá Hạt mới!', 'New Supply Contract & Price Lock issued!'));
      void loadContracts();
    }
  };

  const handleLogDrawdown = async (c: SupplyContract) => {
    const kg = Math.max(5, Number(drawInput[c.id]) || 30);
    const res = await apiFetch(`/api/specialty/contracts/${c.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ add_drawn_kg: kg }),
    });
    if (res.ok) {
      showToast(t(`Đã ghi nhận rút hàng +${kg}kg cho hợp đồng ${c.contract_code}.`, `Logged +${kg}kg drawdown for ${c.contract_code}.`));
      void loadContracts();
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
              B2B SUPPLY CONTRACT & GREEN BEAN PRICE LOCK
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold">
            {t('Hợp Đồng Nguyên Tắc & Bảo Chứng Khóa Giá Hạt Theo Mùa (3–12 Tháng)', 'B2B Supply Contracts & Seasonal Bean Price Lock')}
          </h2>
          <p className="text-xs text-[#F8F5EF]/80 max-w-2xl">
            {t(
              'Chống rủi ro biến động giá sàn Robusta London / Arabica New York cho chuỗi quán và đại lý: khóa giá trần cố định, theo dõi sản lượng rút hàng thực tế và cảnh báo gia hạn tự động.',
              'Hedge green coffee volatility with 3–12 month locked wholesale rates, live committed-vs-drawn kg tracking, and automated renewal alerts.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="print:hidden px-4 py-2 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> {t('In Tổng Hợp Hợp Đồng', 'Print Contract Ledger')}
        </button>
      </div>

      {adminMode && (
        <form onSubmit={handleCreateContract} className="print:hidden bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3 text-xs">
          <p className="text-sm font-bold inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Lập Hợp Đồng Khóa Giá Nguyên Liệu Mới', 'Issue New Price-Locked Supply Contract')}</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" required value={partnerName} onChange={(e) => setPartnerName(e.target.value)} placeholder={t('Tên Chuỗi Quán / Doanh Nghiệp *', 'Partner / Chain Name *')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="text" required value={productLine} onChange={(e) => setProductLine(e.target.value)} placeholder={t('Dòng hạt cam kết *', 'Committed Coffee Line *')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <select value={durationMonths} onChange={(e) => setDurationMonths(Number(e.target.value))} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]">
              <option value={3}>3 {t('tháng', 'months')}</option>
              <option value={6}>6 {t('tháng', 'months')}</option>
              <option value={12}>12 {t('tháng', 'months')}</option>
            </select>
            <div>
              <label className="block text-[11px] font-semibold mb-0.5">{t('Giá khóa hợp đồng (₫/kg)', 'Locked Price (VND/kg)')}</label>
              <input type="number" step={1000} value={lockedPrice} onChange={(e) => setLockedPrice(Number(e.target.value) || 240000)} className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-0.5">{t('Giá tham chiếu thị trường (₫/kg)', 'Market Reference (VND/kg)')}</label>
              <input type="number" step={1000} value={marketRef} onChange={(e) => setMarketRef(Number(e.target.value) || 270000)} className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-0.5">{t('Tổng sản lượng cam kết (kg)', 'Total Committed Volume (kg)')}</label>
              <input type="number" min={30} value={committedKg} onChange={(e) => setCommittedKg(Number(e.target.value) || 300)} className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#00552B] text-white font-bold cursor-pointer">
            {t('Phát Hành Hợp Đồng Khóa Giá', 'Issue Price Lock Contract')}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {contracts.map((c) => {
          const pct = Math.min(100, Math.round((c.drawn_kg / Math.max(1, c.committed_kg)) * 100));
          const savingsPerKg = Math.max(0, c.market_ref_price_vnd - c.locked_price_vnd);
          const totalSaved = Math.round(savingsPerKg * c.drawn_kg);
          return (
            <div key={c.id} className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#00552B] dark:text-[#E6C987]">{c.contract_code}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                        c.status === 'expiring'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : c.status === 'completed'
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {c.status === 'expiring' ? <AlertCircle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                      {c.status === 'expiring' ? t('Sắp đến hạn gia hạn', 'Renewal Due Soon') : c.status === 'completed' ? t('Hoàn thành sản lượng', 'Completed') : t('Đang khóa giá', 'Price Locked Active')}
                    </span>
                  </div>
                  <h3 className="text-base font-bold mt-1">{c.partner_name}</h3>
                  <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">{c.product_line}</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#003D25] text-[#E6C987] font-mono font-bold shrink-0 inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> {c.duration_months}M
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Giá Khóa Trần', 'Locked Rate')}</p>
                  <p className="font-mono font-bold text-sm text-[#00552B] dark:text-[#E6C987]">{formatPrice(c.locked_price_vnd)}/kg</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Giá Thị Trường', 'Market Ref')}</p>
                  <p className="font-mono font-semibold text-sm line-through opacity-70">{formatPrice(c.market_ref_price_vnd)}/kg</p>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <p className="text-[10px] text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-0.5">
                    <TrendingDown className="w-3 h-3" /> {t('Tiết Kiệm Đã Đạt', 'Realized Savings')}
                  </p>
                  <p className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-300">{formatPrice(totalSaved)}</p>
                </div>
              </div>

              {/* Drawdown Progress */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-semibold">
                  <span>{t('Tiến độ rút hàng thực tế:', 'Volume Drawdown Progress:')}</span>
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#E6C987]">
                    {c.drawn_kg} / {c.committed_kg} kg ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-[#00552B] to-[#C6A667]" style={{ width: `${pct}%` }} />
                </div>
                <p className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {t('Hiệu lực:', 'Term:')} {c.start_date} → {c.end_date}
                </p>
              </div>

              {c.notes && <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">{c.notes}</p>}

              {adminMode && (
                <div className="print:hidden flex items-center gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                  <input
                    type="number"
                    min={5}
                    value={drawInput[c.id] ?? 30}
                    onChange={(e) => setDrawInput((prev) => ({ ...prev, [c.id]: Math.max(5, Number(e.target.value) || 10) }))}
                    className="w-24 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
                  />
                  <span className="text-[11px] font-mono">kg</span>
                  <button
                    type="button"
                    onClick={() => void handleLogDrawdown(c)}
                    className="ml-auto px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> {t('Ghi nhận rút hàng', 'Log Drawdown')}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
