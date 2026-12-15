import React, { useState } from 'react';
import { Coffee, Droplets, Scale, Thermometer } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export const CoffeeConverterPage: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  // 1. Mass & Scoop Converter
  const [grams, setGrams] = useState(25);
  const tbsp = Number((grams / 7.5).toFixed(2));
  const oz = Number((grams / 28.3495).toFixed(2));

  // 2. Temp Converter
  const [tempC, setTempC] = useState(93);
  const tempF = Number(((tempC * 9) / 5 + 32).toFixed(1));

  // 3. Cold Brew Concentrate Dilution
  const [concentrateRatio, setConcentrateRatio] = useState(5); // 1:5
  const [cupMl, setCupMl] = useState(320);
  const [icePct, setIcePct] = useState(35);
  const [mixerType, setMixerType] = useState<'water' | 'milk' | 'oat'>('water');

  const iceMl = Math.round((cupMl * icePct) / 100);
  const liquidMl = Math.max(40, cupMl - iceMl);
  // Stronger concentrates (1:4 / 1:5) need 1:1.2 to 1:1.5 dilution
  const concentrateShare = concentrateRatio <= 4 ? 0.38 : concentrateRatio <= 5 ? 0.45 : concentrateRatio <= 7 ? 0.58 : 0.68;
  const concentrateMl = Math.round(liquidMl * concentrateShare);
  const mixerMl = Math.max(0, liquidMl - concentrateMl);

  // 4. Bag Yield & Cost per Cup
  const [bagSizeG, setBagSizeG] = useState(500);
  const [bagPriceVnd, setBagPriceVnd] = useState(245000);
  const [dosePerCupG, setDosePerCupG] = useState(20);
  const [cupsPerDay, setCupsPerDay] = useState(2);

  const totalCups = dosePerCupG > 0 ? Math.floor(bagSizeG / dosePerCupG) : 0;
  const costPerCup = totalCups > 0 ? Math.round(bagPriceVnd / totalCups) : 0;
  const daysSupply = cupsPerDay > 0 ? Math.round(totalCups / cupsPerDay) : 0;

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0A0F0C] text-[#1A1F1C] dark:text-[#F4F1EA] pb-20">
      <section className="bg-gradient-to-br from-[#003D25] via-[#00552B] to-[#0E241A] text-white py-10 px-4">
        <div className="max-w-6xl mx-auto space-y-2">
          <p className="text-xs font-mono text-[#E6C57F]">
            {vi ? 'COFFEE UNIT & COLD BREW CONVERTER' : 'COFFEE UNIT & COLD BREW CONVERTER'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold">
            {vi ? 'Bộ Quy Đổi Pha Chế & Pha Loãng Cold Brew Tức Thì' : 'Instant Coffee Unit & Cold Brew Dilution Converter'}
          </h1>
          <p className="text-sm text-white/80 max-w-2xl">
            {vi
              ? 'Quy đổi 2 chiều gram ↔ muỗng ↔ oz, nhiệt độ °C ↔ °F, tính ml cốt Cold Brew với đá/sữa và ước tính chính xác số ly pha được từ mỗi túi hạt ROAR.'
              : 'Convert grams, scoops & ounces, °C to °F, calculate Cold Brew concentrate dilutions, and estimate total cups & cost per bag.'}
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Mass & Scoop */}
        <section className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            <h2 className="font-serif text-xl font-bold">{vi ? '1. Quy Đổi Khối Lượng & Muỗng (1 muỗng ≈ 7.5g)' : '1. Mass, Scoops & Ounces'}</h2>
          </div>
          <div className="grid grid-cols-3 gap-3 font-mono tabular-nums">
            <div>
              <label className="block text-xs font-semibold mb-1">Gram (g)</label>
              <input
                type="number"
                min="1"
                max="5000"
                value={grams}
                onChange={(e) => setGrams(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-base font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{vi ? 'Muỗng (Tbsp)' : 'Scoops (Tbsp)'}</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={tbsp}
                onChange={(e) => setGrams(Math.round(Math.max(0, Number(e.target.value)) * 7.5))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-base font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Ounce (oz)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={oz}
                onChange={(e) => setGrams(Math.round(Math.max(0, Number(e.target.value)) * 28.3495))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-base font-bold"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {[15, 18, 25, 100, 250, 500].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setGrams(preset)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                  grams === preset ? 'bg-[#00552B] text-white' : 'bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/12 dark:border-white/12'
                }`}
              >
                {preset}g
              </button>
            ))}
          </div>
        </section>

        {/* Card 2: Water Temperature */}
        <section className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Thermometer className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            <h2 className="font-serif text-xl font-bold">{vi ? '2. Quy Đổi Nhiệt Độ Nước Pha (°C ↔ °F)' : '2. Brewing Temperature (°C ↔ °F)'}</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 font-mono tabular-nums">
            <div>
              <label className="block text-xs font-semibold mb-1">Độ C (°C)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={tempC}
                onChange={(e) => setTempC(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-base font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Độ F (°F)</label>
              <input
                type="number"
                min="32"
                max="212"
                value={tempF}
                onChange={(e) => setTempC(Number((((Number(e.target.value) - 32) * 5) / 9).toFixed(1)))}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-base font-bold"
              />
            </div>
          </div>
          <p className="text-xs text-[#202020]/75 dark:text-[#F4F1EA]/75 bg-[#FAF8F4] dark:bg-[#0D1511] rounded-xl p-3 border border-[#202020]/8 dark:border-white/8">
            {tempC <= 12
              ? vi
                ? 'Ngưỡng 4–12°C: Lý tưởng ủ lạnh Cold Brew 14–18 giờ cho hậu vị mượt ngọt.'
                : '4–12°C: Ideal Cold Brew steeping range (14–18 hours).'
              : tempC < 88
                ? vi
                  ? 'Ngưỡng 80–87°C: Hợp với hạt Rang Đậm (Dark Roast) để tránh vị đắng khét.'
                  : '80–87°C: Best for Dark Roasts to avoid bitter scorching.'
                : tempC <= 94
                  ? vi
                    ? 'Ngưỡng Vàng 88–94°C: Chuẩn nhất cho Phin Việt Nam, Espresso và V60 Medium Roast!'
                    : 'Golden 88–94°C: Optimal for Vietnamese Phin, Espresso & Medium V60!'
                  : vi
                    ? 'Ngưỡng 95–98°C: Chỉ nên dùng cho Arabica Rang Sáng (Light Roast) vùng cao.'
                    : '95–98°C: Reserve for high-altitude Light Roast Arabica.'}
          </p>
        </section>

        {/* Card 3: Cold Brew Concentrate Dilution */}
        <section className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Droplets className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            <h2 className="font-serif text-xl font-bold">{vi ? '3. Tính Pha Loãng Cốt Cold Brew Chuẩn Vị' : '3. Cold Brew Concentrate Diluter'}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Tỷ lệ cốt đã ủ' : 'Concentrate Ratio'}</label>
              <select
                value={concentrateRatio}
                onChange={(e) => setConcentrateRatio(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono"
              >
                <option value={4}>1:4 ({vi ? 'Siêu đậm' : 'Extra strong'})</option>
                <option value={5}>1:5 ({vi ? 'Cốt chuẩn' : 'Classic'})</option>
                <option value={7}>1:7 ({vi ? 'Vừa' : 'Medium'})</option>
                <option value={8}>1:8 ({vi ? 'Nhẹ' : 'Light'})</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Dung tích ly (ml)' : 'Cup Size (ml)'}</label>
              <input
                type="number"
                step="20"
                min="150"
                max="1000"
                value={cupMl}
                onChange={(e) => setCupMl(Math.max(150, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Pha cùng' : 'Mixer'}</label>
              <select
                value={mixerType}
                onChange={(e) => setMixerType(e.target.value as 'water' | 'milk' | 'oat')}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                <option value="water">{vi ? 'Nước lọc / Tonic' : 'Filtered Water / Tonic'}</option>
                <option value="milk">{vi ? 'Sữa tươi không đường' : 'Fresh Milk'}</option>
                <option value="oat">{vi ? 'Sữa yến mạch (Oat Milk)' : 'Oat Milk'}</option>
              </select>
            </div>
          </div>

          <label className="block text-xs space-y-1">
            <span>{vi ? `Lượng đá viên trong ly: ${icePct}% (${iceMl}ml)` : `Ice Volume: ${icePct}% (${iceMl}ml)`}</span>
            <input type="range" min="0" max="55" step="5" value={icePct} onChange={(e) => setIcePct(Number(e.target.value))} className="w-full accent-[#00552B]" />
          </label>

          <div className="grid grid-cols-3 gap-2.5 text-center font-mono tabular-nums">
            <div className="rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 p-3">
              <div className="text-[11px] opacity-70">{vi ? 'Cốt Cold Brew' : 'Concentrate'}</div>
              <div className="text-xl font-extrabold text-[#00552B] dark:text-[#C6A667]">{concentrateMl}ml</div>
            </div>
            <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3">
              <div className="text-[11px] opacity-70">
                {mixerType === 'water' ? (vi ? 'Nước/Tonic' : 'Water') : mixerType === 'milk' ? (vi ? 'Sữa tươi' : 'Milk') : 'Oat Milk'}
              </div>
              <div className="text-xl font-extrabold">{mixerMl}ml</div>
            </div>
            <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3">
              <div className="text-[11px] opacity-70">{vi ? 'Đá viên' : 'Ice'}</div>
              <div className="text-xl font-extrabold">{iceMl}ml</div>
            </div>
          </div>
        </section>

        {/* Card 4: Bag Yield & Cost */}
        <section className="rounded-2xl bg-white dark:bg-[#131C17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Coffee className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            <h2 className="font-serif text-xl font-bold">{vi ? '4. Tính Số Ly & Chi Phí Từ 1 Túi Hạt ROAR' : '4. Coffee Bag Yield & Cost per Cup'}</h2>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Trọng lượng túi' : 'Bag Weight'}</label>
              <select
                value={bagSizeG}
                onChange={(e) => setBagSizeG(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                <option value={250}>250g</option>
                <option value={500}>500g</option>
                <option value={1000}>1.000g (1kg)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Giá túi (VNĐ)' : 'Bag Price (VND)'}</label>
              <input
                type="number"
                step="5000"
                min="30000"
                value={bagPriceVnd}
                onChange={(e) => setBagPriceVnd(Math.max(1000, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Liều pha (g/ly)' : 'Dose (g/cup)'}</label>
              <input
                type="number"
                min="8"
                max="50"
                value={dosePerCupG}
                onChange={(e) => setDosePerCupG(Math.max(5, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{vi ? 'Số ly / ngày' : 'Cups / Day'}</label>
              <input
                type="number"
                min="1"
                max="15"
                value={cupsPerDay}
                onChange={(e) => setCupsPerDay(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center font-mono tabular-nums">
            <div className="rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 p-3">
              <div className="text-[11px] opacity-70">{vi ? 'Pha được' : 'Total Cups'}</div>
              <div className="text-xl font-extrabold text-[#00552B] dark:text-[#C6A667]">{totalCups} {vi ? 'ly' : 'cups'}</div>
            </div>
            <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3">
              <div className="text-[11px] opacity-70">{vi ? 'Giá / ly' : 'Cost / Cup'}</div>
              <div className="text-lg font-extrabold">{costPerCup.toLocaleString('vi-VN')}₫</div>
            </div>
            <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/10 dark:border-white/10 p-3">
              <div className="text-[11px] opacity-70">{vi ? 'Uống đủ' : 'Lasts'}</div>
              <div className="text-xl font-extrabold">{daysSupply} {vi ? 'ngày' : 'days'}</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
