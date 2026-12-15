import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Globe2, Leaf, Printer, Sprout, TreePine } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';

interface EsgReport {
  id: number;
  cert_code: string;
  company_name: string;
  period_label: string;
  coffee_kg: number;
  direct_trade_pct: number;
  farmer_premium_vnd: number;
  co2_saved_kg: number;
  trees_supported: number;
  origin_mix: string;
  issued_by: string;
}

export const EsgImpactCertificateHub: React.FC<{ adminMode?: boolean }> = () => {
  const { t } = useI18n();
  const { apiFetch, formatPrice, showToast } = useStore();

  const [reports, setReports] = useState<EsgReport[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  // Interactive ESG Calculator & Issuer
  const [companyName, setCompanyName] = useState('');
  const [periodLabel, setPeriodLabel] = useState('Năm 2026');
  const [coffeeKg, setCoffeeKg] = useState(300);
  const [directTradePct, setDirectTradePct] = useState(90);
  const [originMix, setOriginMix] = useState('Cầu Đất Arabica Washed (70%) · Fine Robusta Honey Đắk Lắk (30%)');

  const loadReports = async () => {
    const res = await apiFetch('/api/specialty/esg-reports');
    if (res.ok) {
      const d = await res.json();
      const list: EsgReport[] = Array.isArray(d.reports) ? d.reports : [];
      setReports(list);
      if (list.length > 0 && selectedId === null) setSelectedId(list[0].id);
    }
  };

  useEffect(() => {
    void loadReports();
  }, []);

  const activeCert = reports.find((r) => r.id === selectedId) || reports[0] || null;

  const previewPremiumVnd = Math.round(coffeeKg * 64000);
  const previewCo2Saved = Number((coffeeKg * 1.6).toFixed(1));
  const previewTrees = Math.max(1, Math.round(coffeeKg / 5));

  const handleIssueCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim()) {
      showToast(t('Vui lòng nhập tên Doanh nghiệp / Tổ chức.', 'Please enter your company or organization name.'));
      return;
    }
    const res = await apiFetch('/api/specialty/esg-reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company_name: companyName.trim(),
        period_label: periodLabel.trim(),
        coffee_kg: coffeeKg,
        direct_trade_pct: directTradePct,
        origin_mix: originMix.trim(),
      }),
    });
    if (res.ok) {
      const d = await res.json();
      setReports((prev) => [d.report, ...prev]);
      setSelectedId(d.report.id);
      setCompanyName('');
      showToast(t(`Đã cấp Chứng Nhận Bền Vững ESG ${d.report.cert_code}!`, `Issued ESG Certificate ${d.report.cert_code}!`));
    }
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden rounded-2xl bg-gradient-to-br from-[#003D25] via-[#0B3D28] to-[#10241B] text-[#F8F5EF] border border-[#C6A667]/35 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
              ESG SUSTAINABILITY & DIRECT TRADE IMPACT LEDGER
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold">
            {t('Chứng Nhận Cà Phê Bền Vững ESG & Minh Bạch Dấu Chân Carbon', 'Corporate ESG Sustainability & Direct Trade Impact Certificate')}
          </h2>
          <p className="text-xs text-[#F8F5EF]/80 max-w-2xl">
            {t(
              'Dành cho Doanh nghiệp đặt cà phê văn phòng, Quà tặng CSR và Chuỗi khách sạn: định lượng thu nhập tăng thêm về nông hộ Tây Nguyên, lượng CO₂ tiết giảm và xuất Chứng nhận ESG PDF chuẩn báo cáo thường niên.',
              'For corporate offices, CSR gifting, and hospitality partners: quantify Direct Trade farmer premiums, CO₂e footprint savings, and generate printable ESG Impact Certificates.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="px-4 py-2 rounded-xl bg-[#C6A667] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" /> {t('In / Lưu Chứng Nhận ESG PDF', 'Print / Save ESG Certificate')}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Calculator & Issue Form (Hidden on Print) */}
        <div className="lg:col-span-5 print:hidden space-y-4 text-xs">
          <form onSubmit={handleIssueCert} className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3.5">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Leaf className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Tính Tác Động ESG & Cấp Chứng Nhận Doanh Nghiệp', 'Calculate & Issue Corporate ESG Certificate')}</span>
            </h3>
            <input type="text" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder={t('Tên Doanh Nghiệp / Tập Đoàn *', 'Company / Organization Name *')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">{t('Kỳ báo cáo', 'Reporting Period')}</label>
                <input type="text" value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
              </div>
              <div>
                <label className="block font-semibold mb-1">{t('Sản lượng tiêu thụ (kg)', 'Annual Volume (kg)')}</label>
                <input type="number" min={5} step={10} value={coffeeKg} onChange={(e) => setCoffeeKg(Math.max(5, Number(e.target.value) || 50))} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold" />
              </div>
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="font-semibold">{t('Tỷ lệ thu mua trực tiếp Nông hộ (Direct Trade)', 'Direct Trade Farm Ratio')}</span>
                <span className="font-mono font-bold text-[#00552B] dark:text-[#E6C987]">{directTradePct}%</span>
              </div>
              <input type="range" min={60} max={100} value={directTradePct} onChange={(e) => setDirectTradePct(Number(e.target.value))} className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer" />
            </div>
            <input type="text" value={originMix} onChange={(e) => setOriginMix(e.target.value)} placeholder={t('Vùng nguyên liệu sử dụng', 'Origin Mix')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />

            {/* Live Preview Metrics */}
            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <p className="text-[10px] text-emerald-700 dark:text-emerald-300">{t('Thặng dư Nông hộ', 'Farmer Premium')}</p>
                <p className="font-mono font-bold text-xs mt-0.5">{formatPrice(previewPremiumVnd)}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <p className="text-[10px] text-emerald-700 dark:text-emerald-300">{t('CO₂ Tiết Giảm', 'CO₂e Saved')}</p>
                <p className="font-mono font-bold text-xs mt-0.5">{previewCo2Saved} kg</p>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <p className="text-[10px] text-emerald-700 dark:text-emerald-300">{t('Cây Che Bóng', 'Shade Trees')}</p>
                <p className="font-mono font-bold text-xs mt-0.5">{previewTrees} {t('cây', 'trees')}</p>
              </div>
            </div>

            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold cursor-pointer">
              {t('Phát Hành Chứng Nhận ESG Chính Thức', 'Issue Official ESG Certificate')}
            </button>
          </form>

          {/* Issued Ledger List */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-4 space-y-2">
            <p className="font-bold text-xs uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              {t('Sổ Chứng Nhận ESG Đã Cấp', 'Issued ESG Registry')}
            </p>
            {reports.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  activeCert?.id === r.id
                    ? 'border-[#00552B] bg-[#00552B]/8 dark:border-[#C6A667] dark:bg-[#C6A667]/12'
                    : 'border-[#202020]/10 dark:border-white/10'
                }`}
              >
                <p className="font-mono font-bold text-[11px] text-[#00552B] dark:text-[#E6C987]">{r.cert_code} · {r.period_label}</p>
                <p className="font-bold">{r.company_name}</p>
                <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{r.coffee_kg} kg · -{r.co2_saved_kg} kg CO₂e</p>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Printable Official ESG Certificate */}
        {activeCert && (
          <div className="lg:col-span-7">
            <article className="rounded-2xl bg-[#FCFBF8] text-[#17211B] border-2 border-[#C6A667] shadow-lg overflow-hidden">
              <div className="bg-[#003D25] text-[#F8F5EF] p-6 sm:p-8 border-b-4 border-[#C6A667] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="xs" />
                  <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#E6C987]">
                    CERTIFICATE OF SUSTAINABLE COFFEE IMPACT
                  </p>
                </div>
                <div className="text-left sm:text-right font-mono text-xs">
                  <p className="text-[#E6C987] font-bold">{activeCert.cert_code}</p>
                  <p className="text-white/75 text-[11px]">{activeCert.period_label}</p>
                </div>
              </div>

              <div className="p-6 sm:p-8 space-y-6">
                <div className="text-center space-y-2 border-b border-[#003D25]/15 pb-5">
                  <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#00552B] font-bold">
                    {t('TRÂN TRỌNG CHỨNG NHẬN ĐƠN VỊ', 'PROUDLY AWARDED TO')}
                  </p>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#003D25]">{activeCert.company_name}</h3>
                  <p className="text-xs text-[#202020]/75 max-w-lg mx-auto leading-relaxed">
                    {t(
                      `Đã đồng hành cùng ROAR COFFEE® tiêu thụ ${activeCert.coffee_kg} kg cà phê rang mộc canh tác bền vững (${activeCert.origin_mix}), đóng góp trực tiếp vào sinh kế nông hộ Tây Nguyên và bảo vệ hệ sinh thái rừng cao nguyên.`,
                      `In recognition of sourcing ${activeCert.coffee_kg} kg of sustainably grown Direct Trade coffee (${activeCert.origin_mix}) with ROAR COFFEE®, advancing highland farmer livelihoods and carbon reduction.`
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3.5 rounded-xl bg-white border border-[#C6A667]/40">
                    <Globe2 className="w-5 h-5 text-[#00552B] mx-auto mb-1" />
                    <p className="text-[10px] font-mono uppercase text-[#202020]/60">Direct Trade</p>
                    <p className="text-xl font-extrabold font-mono text-[#003D25]">{activeCert.direct_trade_pct}%</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white border border-[#C6A667]/40">
                    <Sprout className="w-5 h-5 text-[#00552B] mx-auto mb-1" />
                    <p className="text-[10px] font-mono uppercase text-[#202020]/60">{t('Về Nông Hộ', 'Farmer Bonus')}</p>
                    <p className="text-base font-extrabold font-mono text-[#003D25]">{formatPrice(activeCert.farmer_premium_vnd)}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white border border-[#C6A667]/40">
                    <Leaf className="w-5 h-5 text-[#00552B] mx-auto mb-1" />
                    <p className="text-[10px] font-mono uppercase text-[#202020]/60">{t('CO₂ Tiết Giảm', 'CO₂e Saved')}</p>
                    <p className="text-xl font-extrabold font-mono text-[#003D25]">{activeCert.co2_saved_kg} kg</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white border border-[#C6A667]/40">
                    <TreePine className="w-5 h-5 text-[#00552B] mx-auto mb-1" />
                    <p className="text-[10px] font-mono uppercase text-[#202020]/60">{t('Cây Che Bóng', 'Shade Trees')}</p>
                    <p className="text-xl font-extrabold font-mono text-[#003D25]">{activeCert.trees_supported}</p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-4 border-t border-[#003D25]/15 text-xs">
                  <div className="space-y-1">
                    <p className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4" /> {t('Xác Thực Truy Xuất Nông Trại ROAR Direct Trade', 'Verified ROAR Direct Trade Traceability')}
                    </p>
                    <p className="text-[11px] text-[#202020]/65">
                      {activeCert.issued_by} · roarcoffee.vn/chung-nhan-esg
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#003D25] text-[#E6C987] font-mono text-[10px] font-bold">
                      <Award className="w-3.5 h-3.5" /> VERIFIED ESG SEAL · {activeCert.cert_code}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        )}
      </div>
    </div>
  );
};
