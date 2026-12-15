import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Droplets, FlaskConical, ShieldCheck, Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { AdaptiveLogo } from './AdaptiveLogo';

type BrewMethod = 'espresso' | 'filter';

const WATER_PRESETS = [
  { id: 'hcm_tap', labelVi: 'Nước máy TP.HCM (Trung bình)', labelEn: 'HCMC Tap Water', tds: 110, gh: 55, kh: 42, ph: 7.1 },
  { id: 'hn_tap', labelVi: 'Nước máy Hà Nội (Cứng, dễ đóng cặn)', labelEn: 'Hanoi Hard Tap Water', tds: 245, gh: 148, kh: 115, ph: 7.7 },
  { id: 'dalat', labelVi: 'Nước cao nguyên Đà Lạt (Mềm)', labelEn: 'Da Lat Soft Water', tds: 42, gh: 18, kh: 14, ph: 6.4 },
  { id: 'ro_pure', labelVi: 'Nước lọc RO tinh khiết (Cần bù khoáng)', labelEn: 'Pure RO Water (Needs Minerals)', tds: 12, gh: 4, kh: 3, ph: 6.2 },
];

export const BrewWaterChemistryLab: React.FC = () => {
  const { t } = useI18n();

  const [method, setMethod] = useState<BrewMethod>('espresso');
  const [tds, setTds] = useState(110);
  const [gh, setGh] = useState(55);
  const [kh, setKh] = useState(42);
  const [ph, setPh] = useState(7.1);
  const [tankLiters, setTankLiters] = useState(20);

  const targets = useMemo(
    () =>
      method === 'espresso'
        ? { tdsMin: 75, tdsMax: 150, ghMin: 50, ghMax: 90, khMin: 35, khMax: 55, phMin: 6.8, phMax: 7.5, targetGh: 68, targetKh: 40 }
        : { tdsMin: 60, tdsMax: 130, ghMin: 40, ghMax: 75, khMin: 20, khMax: 45, phMin: 6.6, phMax: 7.4, targetGh: 55, targetKh: 30 },
    [method]
  );

  const diagnostics = useMemo(() => {
    const items: { status: 'ok' | 'warn' | 'danger'; titleVi: string; titleEn: string; detailVi: string; detailEn: string }[] = [];

    if (kh > targets.khMax) {
      items.push({
        status: 'danger',
        titleVi: 'Độ kiềm KH quá cao — Nguy cơ đóng cặn nồi hơi & triệt tiêu hương vị',
        titleEn: 'High Alkalinity (KH) — Boiler Scale Risk & Muted Acidity',
        detailVi: 'KH cao trung hòa toàn bộ acid trái cây tự nhiên của Arabica khiến tách cà phê bị phẳng, nhạt vị và đóng cặn canxi trong nồi hơi máy Espresso. Cần gắn lõi lọc làm mềm (Resin) hoặc pha trộn nước RO.',
        detailEn: 'Excess KH buffers desirable fruit acidity leaving coffee flat and accelerates boiler scale. Install an ion-exchange softener or blend with RO water.',
      });
    } else if (kh < targets.khMin) {
      items.push({
        status: 'warn',
        titleVi: 'Độ kiềm KH thấp — Vị chiết xuất dễ bị chua gắt & ăn mòn đường ống',
        titleEn: 'Low Alkalinity (KH) — Sharp Sourness & Corrosion Risk',
        detailVi: 'Nước thiếu đệm bicarbonate khiến cà phê chua sắc thiếu độ tròn vị. Hãy bổ sung Sodium Bicarbonate theo định lượng khoáng bên cạnh.',
        detailEn: 'Insufficient carbonate buffer produces sharp sourness. Dose Sodium Bicarbonate per the remineralization formula.',
      });
    } else {
      items.push({
        status: 'ok',
        titleVi: 'Độ kiềm KH đạt chuẩn vàng SCA',
        titleEn: 'Alkalinity (KH) Within SCA Target',
        detailVi: 'Độ đệm lý tưởng giữ cân bằng giữa độ chua thanh và hậu ngọt caramel.',
        detailEn: 'Ideal buffer preserving bright acidity and caramel sweetness.',
      });
    }

    if (gh < targets.ghMin) {
      items.push({
        status: 'warn',
        titleVi: 'Độ cứng tổng GH thấp — Chiết xuất thiếu body & hương thơm yếu',
        titleEn: 'Low General Hardness (GH) — Weak Body & Under-Extraction',
        detailVi: 'Ion Magie (Mg²⁺) đóng vai trò bám giữ phân tử hương trái cây/hoa cỏ. Nên bù muối Epsom (MgSO₄·7H₂O) để tăng độ dày và ngọt hậu.',
        detailEn: 'Magnesium ions bind aromatic compounds. Add food-grade Epsom salt (MgSO₄·7H₂O) to unlock sweetness and body.',
      });
    } else if (gh > targets.ghMax) {
      items.push({
        status: 'danger',
        titleVi: 'Độ cứng GH cao — Dễ gây vị đắng chát & đóng cặn',
        titleEn: 'High Hardness (GH) — Chalky Finish & Scale Buildup',
        detailVi: 'Nước quá cứng làm chiết xuất quá mức nhóm vị đắng chát. Đề xuất lắp bộ lọc RO + van pha khoáng bypass.',
        detailEn: 'Excess hardness over-extracts bitter notes and forms limescale. Use RO filtration with controlled remineralization.',
      });
    } else {
      items.push({
        status: 'ok',
        titleVi: 'Độ cứng tổng GH lý tưởng cho chiết xuất Specialty',
        titleEn: 'Optimal General Hardness (GH)',
        detailVi: 'Hàm lượng khoáng giúp chiết xuất tối đa hương thơm và crema ổn định.',
        detailEn: 'Balanced mineral load for crisp extraction and stable crema.',
      });
    }

    const okCount = items.filter((i) => i.status === 'ok').length;
    const score = Math.round(
      ((tds >= targets.tdsMin && tds <= targets.tdsMax ? 25 : 10) +
        (gh >= targets.ghMin && gh <= targets.ghMax ? 30 : 12) +
        (kh >= targets.khMin && kh <= targets.khMax ? 30 : 10) +
        (ph >= targets.phMin && ph <= targets.phMax ? 15 : 6))
    );

    return { items, score, okCount };
  }, [tds, gh, kh, ph, targets]);

  // Remineralization Formula (for RO / soft water up to target GH & KH)
  const remineralization = useMemo(() => {
    const neededGh = Math.max(0, targets.targetGh - gh);
    const neededKh = Math.max(0, targets.targetKh - kh);
    // 1 ppm GH (as CaCO3) from MgSO4·7H2O requires ~2.46 mg/L
    const epsomGrams = Number(((neededGh * 2.46 * tankLiters) / 1000).toFixed(2));
    // 1 ppm KH (as CaCO3) from NaHCO3 requires ~1.68 mg/L
    const bakingSodaGrams = Number(((neededKh * 1.68 * tankLiters) / 1000).toFixed(2));
    // Dilution advice if too hard: blend ratio with pure RO water (10 ppm)
    const khDilution = kh > targets.khMax ? 1 - targets.targetKh / Math.max(1, kh) : 0;
    const ghDilution = gh > targets.ghMax ? 1 - targets.targetGh / Math.max(1, gh) : 0;
    const maxDilution = Math.max(khDilution, ghDilution);
    const roBlendPct =
      maxDilution > 0
        ? Math.min(85, Math.max(20, Math.round(maxDilution * 100)))
        : 0;
    return { epsomGrams, bakingSodaGrams, roBlendPct, neededGh, neededKh };
  }, [gh, kh, tankLiters, targets]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-[#003D25] via-[#0B3521] to-[#111B16] text-[#F8F5EF] border border-[#C6A667]/35 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
              SCA BREW WATER CHEMISTRY LAB
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold">
            {t('Kiểm Định Nước Pha Chế Chuẩn SCA & Tính Công Thức Bù Khoáng', 'SCA Brew Water Chemistry & Mineral Dosing Calculator')}
          </h2>
          <p className="text-xs text-[#F8F5EF]/80 max-w-2xl">
            {t(
              'Nước chiếm tới 98.5% tách cà phê Filter và 90% tách Espresso. Đo TDS, GH, KH để bảo vệ nồi hơi máy pha và mở khóa trọn vẹn vị ngọt hậu của hạt rang mộc.',
              'Water makes up 98.5% of filter coffee and 90% of espresso. Dial TDS, GH, and KH to prevent boiler scale and maximize sweetness.'
            )}
          </p>
        </div>
        <div className="rounded-xl bg-black/30 border border-[#C6A667]/35 px-5 py-3 text-center shrink-0">
          <p className="text-[10px] font-mono uppercase text-[#E6C987]">{t('ĐIỂM NƯỚC SCA', 'SCA WATER SCORE')}</p>
          <p className="text-3xl font-extrabold font-mono text-white">{diagnostics.score}<span className="text-sm text-white/60">/100</span></p>
        </div>
      </div>

      {/* Presets & Method Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {WATER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setTds(p.tds);
                setGh(p.gh);
                setKh(p.kh);
                setPh(p.ph);
              }}
              className="px-3 py-1.5 rounded-lg border border-[#202020]/12 dark:border-white/12 bg-white dark:bg-[#16221C] hover:border-[#00552B] font-semibold cursor-pointer"
            >
              {t(p.labelVi, p.labelEn)}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-xl border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] p-1 text-xs">
          {(['espresso', 'filter'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                method === m ? 'bg-[#00552B] text-white' : 'text-[#202020]/70 dark:text-[#F1EFEA]/70'
              }`}
            >
              {m === 'espresso' ? 'Espresso Machine' : 'Pour-Over / Filter'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Sliders Panel */}
        <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-4 text-xs">
          <h3 className="text-sm font-bold inline-flex items-center gap-1.5">
            <Droplets className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Nhập Chỉ Số Đo Nguồn Nước Tại Quán', 'Enter Source Water Measurements')}</span>
          </h3>

          {[
            { label: 'TDS (Tổng chất rắn hòa tan)', val: tds, set: setTds, min: 5, max: 350, step: 1, unit: 'ppm', ideal: `${targets.tdsMin}–${targets.tdsMax} ppm` },
            { label: 'GH (Độ cứng tổng · Ca²⁺/Mg²⁺)', val: gh, set: setGh, min: 0, max: 220, step: 1, unit: 'ppm', ideal: `${targets.ghMin}–${targets.ghMax} ppm` },
            { label: 'KH (Độ kiềm đệm · Bicarbonate)', val: kh, set: setKh, min: 0, max: 180, step: 1, unit: 'ppm', ideal: `${targets.khMin}–${targets.khMax} ppm` },
            { label: 'Độ pH', val: ph, set: setPh, min: 5.5, max: 8.5, step: 0.1, unit: 'pH', ideal: `${targets.phMin}–${targets.phMax}` },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-semibold">{row.label}</span>
                <span className="font-mono font-bold text-[#00552B] dark:text-[#E6C987]">
                  {row.val} {row.unit} <span className="text-[10px] text-[#202020]/50 dark:text-[#F1EFEA]/50">(Chuẩn: {row.ideal})</span>
                </span>
              </div>
              <input
                type="range"
                min={row.min}
                max={row.max}
                step={row.step}
                value={row.val}
                onChange={(e) => row.set(Number(e.target.value))}
                className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
              />
            </div>
          ))}

          <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-3">
            <label className="font-semibold">{t('Dung tích bình pha khoáng (Lít):', 'Remineralization Batch Volume (L):')}</label>
            <input
              type="number"
              min={1}
              max={500}
              value={tankLiters}
              onChange={(e) => setTankLiters(Math.max(1, Number(e.target.value) || 10))}
              className="w-24 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold text-right"
            />
          </div>
        </div>

        {/* Diagnostics + Mineral Recipe */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3">
            <h3 className="text-sm font-bold inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Chẩn Đoán Chiết Xuất & Bảo Vệ Nồi Hơi', 'Extraction & Boiler Scale Diagnostics')}</span>
            </h3>
            {diagnostics.items.map((d, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  d.status === 'ok'
                    ? 'bg-emerald-500/8 border-emerald-500/25'
                    : d.status === 'warn'
                      ? 'bg-amber-500/10 border-amber-500/30'
                      : 'bg-red-500/10 border-red-500/30'
                }`}
              >
                <p className="font-bold flex items-center gap-1.5">
                  {d.status === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className={`w-4 h-4 shrink-0 ${d.status === 'danger' ? 'text-red-500' : 'text-amber-500'}`} />
                  )}
                  <span>{t(d.titleVi, d.titleEn)}</span>
                </p>
                <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">{t(d.detailVi, d.detailEn)}</p>
              </div>
            ))}
          </div>

          <div className="bg-[#003D25] text-[#F8F5EF] rounded-2xl border border-[#C6A667]/40 p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold inline-flex items-center gap-1.5 text-[#E6C987]">
              <FlaskConical className="w-4 h-4" />
              <span>{t(`Công Thức Xử Lý Nước Cho Bình ${tankLiters} Lít`, `Water Recipe for ${tankLiters}L Batch`)}</span>
            </h3>
            {remineralization.roBlendPct > 0 ? (
              <div className="p-3 rounded-xl bg-black/25 border border-[#C6A667]/30 space-y-1">
                <p className="font-bold text-[#F3D79B]">
                  {t(`Pha loãng ${remineralization.roBlendPct}% nước RO + ${100 - remineralization.roBlendPct}% nước nguồn`, `Blend ${remineralization.roBlendPct}% RO + ${100 - remineralization.roBlendPct}% source water`)}
                </p>
                <p className="text-white/80">
                  {t(
                    'Nguồn nước hiện tại vượt ngưỡng độ cứng/kiềm SCA. Dùng van bypass pha nước RO giúp hạ KH về mức ~40 ppm ngay lập tức, ngăn đóng cặn nồi hơi.',
                    'Source water exceeds SCA hardness/alkalinity limits. Blending with RO immediately lowers KH to ~40 ppm and protects boilers.'
                  )}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-black/25 border border-white/15">
                  <p className="text-[10px] font-mono uppercase text-[#E6C987]">Epsom Salt (MgSO₄·7H₂O)</p>
                  <p className="text-xl font-extrabold font-mono mt-1">{remineralization.epsomGrams} g</p>
                  <p className="text-[11px] text-white/70">+{remineralization.neededGh} ppm GH</p>
                </div>
                <div className="p-3 rounded-xl bg-black/25 border border-white/15">
                  <p className="text-[10px] font-mono uppercase text-[#E6C987]">Baking Soda (NaHCO₃)</p>
                  <p className="text-xl font-extrabold font-mono mt-1">{remineralization.bakingSodaGrams} g</p>
                  <p className="text-[11px] text-white/70">+{remineralization.neededKh} ppm KH</p>
                </div>
              </div>
            )}
            <p className="text-[11px] text-white/70 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" />
              <span>{t('Dùng muối khoáng thực phẩm (Food-grade) hòa tan đều trước khi đưa vào bình chứa máy pha.', 'Use food-grade minerals dissolved fully before pouring into the machine tank.')}</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
