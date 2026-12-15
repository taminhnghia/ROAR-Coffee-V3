import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudRain, ShieldCheck, Snowflake, ThermometerSun } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

type BeanForm = 'whole' | 'phin' | 'v60' | 'espresso';
type ClimateZone = 'north_humid' | 'south_hot' | 'ac_office' | 'highland';
type ContainerType = 'roar_valve' | 'vacuum_jar' | 'open_jar';

export const BeanStorageAdvisorPage: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const defaultRoastDate = new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10);
  const [roastDate, setRoastDate] = useState(defaultRoastDate);
  const [beanForm, setBeanForm] = useState<BeanForm>('whole');
  const [climate, setClimate] = useState<ClimateZone>('south_hot');
  const [container, setContainer] = useState<ContainerType>('roar_valve');
  const [dosePerTube, setDosePerTube] = useState(18);
  const [bagWeightG, setBagWeightG] = useState(250);

  const analysis = useMemo(() => {
    const daysSinceRoast = Math.max(
      0,
      Math.floor((Date.now() - new Date(roastDate + 'T00:00:00').getTime()) / 86400000)
    );

    const baseShelfDays: Record<BeanForm, number> = {
      whole: 60,
      phin: 24,
      v60: 18,
      espresso: 12,
    };
    const climateMult: Record<ClimateZone, number> = {
      north_humid: 0.72,
      south_hot: 0.82,
      ac_office: 1.08,
      highland: 1.0,
    };
    const containerMult: Record<ContainerType, number> = {
      roar_valve: 1.0,
      vacuum_jar: 1.25,
      open_jar: 0.55,
    };

    const peakLifeDays = Math.round(baseShelfDays[beanForm] * climateMult[climate] * containerMult[container]);
    const remainingDays = Math.max(0, peakLifeDays - daysSinceRoast);
    const freshnessPct = Math.max(0, Math.min(100, Math.round((remainingDays / Math.max(1, peakLifeDays)) * 100)));

    const humidityRisk: 'high' | 'medium' | 'low' =
      climate === 'north_humid' || container === 'open_jar'
        ? 'high'
        : climate === 'south_hot'
          ? 'medium'
          : 'low';

    const degasReady = daysSinceRoast >= (beanForm === 'espresso' ? 7 : 3);
    const freezeTubes = Math.max(1, Math.floor(bagWeightG / Math.max(10, dosePerTube)));

    return { daysSinceRoast, peakLifeDays, remainingDays, freshnessPct, humidityRisk, degasReady, freezeTubes };
  }, [roastDate, beanForm, climate, container, dosePerTube, bagWeightG]);

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0A0F0C] text-[#1A1F1C] dark:text-[#F4F1EA] pb-20">
      <section className="bg-gradient-to-br from-[#0F2622] via-[#13332C] to-[#081714] text-white py-10 px-4">
        <div className="max-w-6xl mx-auto space-y-2">
          <p className="text-xs font-mono text-[#E6C57F]">
            {vi ? 'BEAN FRESHNESS & CLIMATE STORAGE ADVISOR' : 'BEAN FRESHNESS & CLIMATE STORAGE ADVISOR'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold">
            {vi ? 'Tư Vấn Bảo Quản Hạt Theo Khí Hậu & Trữ Đông Specialty' : 'Climate Bean Storage & Single-Dose Freeze Advisor'}
          </h1>
          <p className="text-sm text-white/80 max-w-2xl">
            {vi
              ? 'Tính tuổi thọ đỉnh hương vị thực tế theo thời tiết Việt Nam (trời nồm miền Bắc, nóng ẩm miền Nam, phòng máy lạnh) và hướng dẫn chia ống trữ đông giữ hương tới 90 ngày.'
              : 'Calculate real peak aroma lifespan for Vietnam’s climate zones and generate a single-dose freezing plan to lock in freshness for 90+ days.'}
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-6">
        {/* Controls */}
        <section className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <h2 className="font-serif text-xl font-bold">{vi ? 'Thông Số Túi Cà Phê Của Bạn' : 'Your Coffee Bag Conditions'}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Ngày rang in trên túi' : 'Roast Date'}</label>
              <input
                type="date"
                value={roastDate}
                onChange={(e) => setRoastDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Trạng thái cà phê' : 'Coffee Form'}</label>
              <select
                value={beanForm}
                onChange={(e) => setBeanForm(e.target.value as BeanForm)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                <option value="whole">{vi ? 'Nguyên hạt (Whole Bean — giữ hương lâu nhất)' : 'Whole Bean (Longest peak)'}</option>
                <option value="phin">{vi ? 'Xay vừa pha Phin' : 'Phin Ground'}</option>
                <option value="v60">{vi ? 'Xay Pour-Over V60' : 'V60 Filter Ground'}</option>
                <option value="espresso">{vi ? 'Xay mịn Espresso (bay hương nhanh nhất)' : 'Fine Espresso Ground'}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Môi trường / Khí hậu bảo quản' : 'Local Climate'}</label>
              <select
                value={climate}
                onChange={(e) => setClimate(e.target.value as ClimateZone)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                <option value="north_humid">{vi ? 'Miền Bắc trời nồm ẩm (>85% RH)' : 'Northern Humid / Drizzle (>85% RH)'}</option>
                <option value="south_hot">{vi ? 'Miền Nam nắng nóng (32–36°C)' : 'Southern Tropical Heat (32–36°C)'}</option>
                <option value="ac_office">{vi ? 'Phòng máy lạnh khô mát (22–25°C)' : 'Air-Conditioned Room (22–25°C)'}</option>
                <option value="highland">{vi ? 'Cao nguyên mát mẻ (Đà Lạt / Buôn Ma Thuột)' : 'Cool Highlands (18–24°C)'}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Bao bì / Hũ đựng hiện tại' : 'Storage Container'}</label>
              <select
                value={container}
                onChange={(e) => setContainer(e.target.value as ContainerType)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                <option value="roar_valve">{vi ? 'Túi zip van 1 chiều chính hãng ROAR' : 'Original ROAR 1-Way Valve Bag'}</option>
                <option value="vacuum_jar">{vi ? 'Hũ hút chân không / Fellow Atmos' : 'Vacuum Canister (Atmos / Airscape)'}</option>
                <option value="open_jar">{vi ? 'Hũ thủy tinh thường / túi kẹp tạm' : 'Regular Glass Jar / Clipped Bag'}</option>
              </select>
            </div>
          </div>

          {/* Single-Dose Freeze Planner */}
          <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#00552B] dark:text-[#C6A667]">
              <Snowflake className="w-4 h-4" />
              <span>{vi ? 'Kế Hoạch Chia Ống Trữ Đông (Single-Dose Freezing)' : 'Single-Dose Freezing Calculator'}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
              <div>
                <label className="block font-semibold mb-1">{vi ? 'Trọng lượng túi (g)' : 'Bag Weight (g)'}</label>
                <select value={bagWeightG} onChange={(e) => setBagWeightG(Number(e.target.value))} className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15">
                  <option value={250}>250g</option>
                  <option value={500}>500g</option>
                  <option value={1000}>1.000g</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">{vi ? 'Mỗi ống / liều (g)' : 'Dose per Tube (g)'}</label>
                <input
                  type="number"
                  min="10"
                  max="50"
                  value={dosePerTube}
                  onChange={(e) => setDosePerTube(Math.max(10, Number(e.target.value)))}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                />
              </div>
            </div>
            <p className="text-xs text-[#202020]/75 dark:text-[#F4F1EA]/75 leading-relaxed">
              {vi
                ? `Chia thành ${analysis.freezeTubes} ống/túi nhỏ (${dosePerTube}g/liều) sau khi hạt nghỉ đủ 7 ngày, ép hết không khí và đặt ngăn đông -18°C. Khi pha lấy đúng 1 ống xay thẳng không cần rã đông để tránh ngưng tụ nước!`
                : `Portion into ${analysis.freezeTubes} airtight single-dose vials (${dosePerTube}g each) after day 7 degas and store at -18°C. Grind straight from frozen—never thaw and refreeze!`}
            </p>
          </div>
        </section>

        {/* Live Diagnosis Result */}
        <section className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold">{vi ? 'Đánh Giá Độ Tươi & Rủi Ro' : 'Freshness & Risk Assessment'}</h2>
              <span className="font-mono text-xs text-[#202020]/60 dark:text-[#F4F1EA]/60 tabular-nums">
                {vi ? `Đã rang ${analysis.daysSinceRoast} ngày` : `Day ${analysis.daysSinceRoast} post-roast`}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center font-mono tabular-nums">
              <div className="rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 p-3.5">
                <div className="text-[11px] opacity-70">{vi ? 'Độ tươi hương' : 'Aroma Peak'}</div>
                <div className="text-2xl font-extrabold text-[#00552B] dark:text-[#C6A667]">{analysis.freshnessPct}%</div>
              </div>
              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3.5">
                <div className="text-[11px] opacity-70">{vi ? 'Còn ngon nhất' : 'Peak Left'}</div>
                <div className="text-2xl font-extrabold">{analysis.remainingDays}d</div>
              </div>
              <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3.5">
                <div className="text-[11px] opacity-70">{vi ? 'Chu kỳ tối ưu' : 'Optimal Life'}</div>
                <div className="text-2xl font-extrabold">{analysis.peakLifeDays}d</div>
              </div>
            </div>

            <div className="h-3 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  analysis.freshnessPct >= 50 ? 'bg-emerald-500' : analysis.freshnessPct >= 20 ? 'bg-amber-500' : 'bg-rose-500'
                }`}
                style={{ width: `${analysis.freshnessPct}%` }}
              />
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-start gap-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] p-3 border border-[#202020]/8 dark:border-white/8">
                {analysis.humidityRisk === 'high' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                ) : analysis.humidityRisk === 'medium' ? (
                  <ThermometerSun className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold">
                    {analysis.humidityRisk === 'high'
                      ? vi
                        ? 'Cảnh báo ẩm & oxy hóa cao!'
                        : 'High Humidity & Oxidation Alert'
                      : analysis.humidityRisk === 'medium'
                        ? vi
                          ? 'Mức rủi ro nhiệt độ trung bình'
                          : 'Moderate Heat Risk'
                        : vi
                          ? 'Điều kiện bảo quản lý tưởng'
                          : 'Ideal Storage Climate'}
                  </div>
                  <p className="text-[#202020]/70 dark:text-[#F4F1EA]/70 mt-0.5">
                    {analysis.humidityRisk === 'high'
                      ? vi
                        ? 'Không để túi cà phê trong tủ lạnh ngăn mát (dễ hút mùi & đọng ẩm mốc). Hãy bóp xẹp khí qua van 1 chiều hoặc chia ống trữ đông ngay.'
                        : 'Avoid the fridge! Squeeze out air via the 1-way valve or switch to airtight single-dose freezing.'
                      : vi
                        ? 'Đặt nơi thoáng mát, tránh ánh nắng trực tiếp và cách xa bếp nấu / máy pha tỏa nhiệt.'
                        : 'Keep away from direct sunlight, ovens, and warm espresso machine tops.'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] p-3 border border-[#202020]/8 dark:border-white/8">
                {analysis.degasReady ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                ) : (
                  <CloudRain className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold">
                    {analysis.degasReady
                      ? vi
                        ? 'Hạt đã xả khí CO₂ (Degas) sẵn sàng pha!'
                        : 'Degas Complete — Peak Brew Ready!'
                      : vi
                        ? 'Hạt siêu mới — nên ủ Bloom kỹ 45s khi pha'
                        : 'Ultra-Fresh Beans — Extend Bloom to 45s'}
                  </div>
                  <p className="text-[#202020]/70 dark:text-[#F4F1EA]/70 mt-0.5">
                    {vi
                      ? 'Cà phê nguyên hạt ROAR giữ trọn hương hoa quả và vị ngọt sâu lâu gấp 3 lần so với bột xay sẵn.'
                      : 'Whole roasted beans preserve delicate aromatics up to 3× longer than pre-ground coffee.'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
