import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Flame, PackageCheck, Plus, RefreshCw, Sparkles, Timer } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';

interface FefoLot {
  id: number;
  lot_code: string;
  sku: string;
  product_name: string;
  roast_date: string;
  initial_kg: number;
  remaining_kg: number;
  warehouse_zone: string;
  promo_pushed: number;
  notes: string;
}

function daysSinceRoast(roastDate: string): number {
  const dt = new Date(roastDate);
  if (Number.isNaN(dt.getTime())) return 10;
  return Math.max(0, Math.floor((Date.now() - dt.getTime()) / 86400000));
}

function classifyFreshness(days: number): 'degassing' | 'peak' | 'flash' {
  if (days <= 5) return 'degassing';
  if (days <= 30) return 'peak';
  return 'flash';
}

export const AdminFefoWarehouseBoard: React.FC = () => {
  const { t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [lots, setLots] = useState<FefoLot[]>([]);
  const [filter, setFilter] = useState<'all' | 'degassing' | 'peak' | 'flash'>('all');
  const [sku, setSku] = useState('');
  const [productName, setProductName] = useState('');
  const [initialKg, setInitialKg] = useState(80);
  const [zone, setZone] = useState('Kho Rang Chính · Kệ A1');

  const loadLots = async () => {
    const res = await apiFetch('/api/specialty/fefo-lots');
    if (res.ok) {
      const d = await res.json();
      setLots(Array.isArray(d.lots) ? d.lots : []);
    }
  };

  useEffect(() => {
    void loadLots();
  }, []);

  const enriched = useMemo(() => {
    return lots
      .map((l) => {
        const ageDays = daysSinceRoast(l.roast_date);
        const stage = classifyFreshness(ageDays);
        return { ...l, ageDays, stage };
      })
      .sort((a, b) => b.ageDays - a.ageDays); // FEFO: oldest roasted first!
  }, [lots]);

  const counts = useMemo(
    () => ({
      degassing: enriched.filter((l) => l.stage === 'degassing' && l.remaining_kg > 0).length,
      peak: enriched.filter((l) => l.stage === 'peak' && l.remaining_kg > 0).length,
      flash: enriched.filter((l) => l.stage === 'flash' && l.remaining_kg > 0).length,
      totalKg: Number(enriched.reduce((s, l) => s + Number(l.remaining_kg || 0), 0).toFixed(1)),
    }),
    [enriched]
  );

  const visible = enriched.filter((l) => (filter === 'all' ? true : l.stage === filter));

  const handleAddLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !productName.trim()) return;
    const res = await apiFetch('/api/specialty/fefo-lots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sku: sku.trim().toUpperCase(),
        product_name: productName.trim(),
        initial_kg: initialKg,
        warehouse_zone: zone.trim(),
      }),
    });
    if (res.ok) {
      setSku('');
      setProductName('');
      showToast(t('Đã nhập lô rang mới vào bảng FEFO!', 'Added new roast lot to FEFO board!'));
      void loadLots();
    }
  };

  const handleDispatch = async (lot: FefoLot, kg: number) => {
    const res = await apiFetch(`/api/specialty/fefo-lots/${lot.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dispatch_kg: kg }),
    });
    if (res.ok) {
      showToast(t(`Đã xuất kho ${kg}kg từ lô ${lot.lot_code} theo chuẩn FEFO.`, `Dispatched ${kg}kg from ${lot.lot_code}.`));
      void loadLots();
    }
  };

  const handlePushFlash = async (lot: FefoLot) => {
    const res = await apiFetch(`/api/specialty/fefo-lots/${lot.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ promo_pushed: true, notes: `${lot.notes} · Đã đẩy Flash Combo xả kho đỉnh hương` }),
    });
    if (res.ok) {
      showToast(t(`Đã đẩy lô ${lot.lot_code} sang danh sách ưu đãi Flash Combo!`, `Pushed ${lot.lot_code} to Flash Combo!`));
      void loadLots();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold inline-flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5" />
            <span>ROAST FRESHNESS & FEFO WAREHOUSE DISPATCH</span>
          </p>
          <h2 className="text-xl font-bold">{t('Bảng Độ Tươi Mẻ Rang & Điều Phối Xuất Kho FEFO', 'Roast Freshness & FEFO Dispatch Board')}</h2>
        </div>
        <button
          type="button"
          onClick={() => void loadLots()}
          className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> {t('Làm mới', 'Refresh')}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-4 rounded-xl bg-[#003D25] text-white border border-[#C6A667]/35">
          <p className="text-[10px] font-mono uppercase text-[#E6C987]">{t('TỔNG TỒN HẠT RANG', 'TOTAL ROASTED STOCK')}</p>
          <p className="text-2xl font-bold font-mono mt-1">{counts.totalKg} kg</p>
        </div>
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
          <p className="text-[10px] font-mono uppercase font-bold text-amber-700 dark:text-amber-300">DEGAS (1–5 NGÀY)</p>
          <p className="text-2xl font-bold font-mono mt-1">{counts.degassing} {t('lô', 'lots')}</p>
        </div>
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
          <p className="text-[10px] font-mono uppercase font-bold text-emerald-700 dark:text-emerald-300">ĐỈNH HƯƠNG (6–30 NGÀY)</p>
          <p className="text-2xl font-bold font-mono mt-1">{counts.peak} {t('lô', 'lots')}</p>
        </div>
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30">
          <p className="text-[10px] font-mono uppercase font-bold text-red-700 dark:text-red-300">CẦN XẢ GẤP (31+ NGÀY)</p>
          <p className="text-2xl font-bold font-mono mt-1">{counts.flash} {t('lô', 'lots')}</p>
        </div>
      </div>

      {/* Add New Roast Lot */}
      <form onSubmit={handleAddLot} className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
        <input type="text" required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU (VD: ROAR-ESP-1K)" className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
        <input type="text" required value={productName} onChange={(e) => setProductName(e.target.value)} placeholder={t('Tên sản phẩm mẻ rang mới *', 'Roasted product name *')} className="sm:col-span-4 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
        <input type="number" min={1} value={initialKg} onChange={(e) => setInitialKg(Math.max(1, Number(e.target.value) || 50))} placeholder="Kg" className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
        <input type="text" value={zone} onChange={(e) => setZone(e.target.value)} placeholder={t('Vị trí kệ kho', 'Warehouse shelf')} className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
        <button type="submit" className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#00552B] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> {t('Nhập lô rang', 'Add Lot')}
        </button>
      </form>

      {/* Filter & FEFO Queue */}
      <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden">
        <div className="px-4 py-3 border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-bold">{t('Thứ Tự Ưu Tiên Xuất Kho FEFO (Lô cũ xuất trước)', 'FEFO Priority Queue (Oldest Roast First)')}</p>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: t('Tất cả', 'All') },
                { id: 'flash', label: t('Cần xả gấp (>30d)', 'Flash (>30d)') },
                { id: 'peak', label: t('Đỉnh hương (6–30d)', 'Peak (6–30d)') },
                { id: 'degassing', label: t('Đang Degas (1–5d)', 'Degassing (1–5d)') },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  filter === f.id ? 'bg-[#00552B] text-white' : 'bg-[#F8F5EF] dark:bg-[#0E1512]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
          {visible.map((lot, idx) => (
            <div key={lot.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#E6C987]">#{idx + 1} · {lot.lot_code}</span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#0E1512]">{lot.sku}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                      lot.stage === 'flash'
                        ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                        : lot.stage === 'peak'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {lot.stage === 'flash' ? <AlertTriangle className="w-3 h-3" /> : <Flame className="w-3 h-3" />}
                    {lot.ageDays} {t('ngày sau rang', 'days post-roast')} ·{' '}
                    {lot.stage === 'flash'
                      ? t('Cần ưu tiên xả', 'Flash Priority')
                      : lot.stage === 'peak'
                        ? t('Đỉnh hương FEFO', 'Peak Flavor')
                        : t('Đang Degas', 'Degassing')}
                  </span>
                  {lot.promo_pushed === 1 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C6A667]/25 text-[#003D25] dark:text-[#E6C987]">
                      FLASH COMBO ACTIVE
                    </span>
                  )}
                </div>
                <p className="font-bold text-sm">{lot.product_name}</p>
                <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {lot.warehouse_zone} · {t('Ngày rang:', 'Roast Date:')} <strong className="font-mono">{lot.roast_date}</strong> · {t('Còn lại:', 'Remaining:')}{' '}
                  <strong className="font-mono text-[#00552B] dark:text-[#E6C987]">{lot.remaining_kg} / {lot.initial_kg} kg</strong>
                </p>
                {lot.notes && <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">{lot.notes}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={lot.remaining_kg <= 0}
                  onClick={() => void handleDispatch(lot, 10)}
                  className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-40 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <PackageCheck className="w-3.5 h-3.5" /> {t('Xuất -10kg', 'Dispatch -10kg')}
                </button>
                {lot.stage === 'flash' && lot.promo_pushed === 0 && (
                  <button
                    type="button"
                    onClick={() => void handlePushFlash(lot)}
                    className="px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#b89552] text-[#111111] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> {t('Đẩy Flash Sale', 'Push Flash Sale')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
