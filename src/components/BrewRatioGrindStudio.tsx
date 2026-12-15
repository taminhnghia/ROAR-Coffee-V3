import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calculator, Coffee, Droplets, Gauge, ShoppingBag, Sliders, Sparkles, TrendingDown } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { formatVndNumber } from '../lib/currencyFormat';

interface GrindPreset {
  id: string;
  microns: number;
  labelVi: string;
  labelEn: string;
  textureVi: string;
  textureEn: string;
  timemore: string;
  comandante: string;
  oneZpresso: string;
  commercial: string;
  shopHintVi: string;
  shopHintEn: string;
}

const GRIND_PRESETS: GrindPreset[] = [
  {
    id: 'espresso',
    microns: 280,
    labelVi: 'Espresso Máy 9 Bar',
    labelEn: '9-Bar Espresso',
    textureVi: 'Mịn như muối tinh · Crema dày',
    textureEn: 'Fine table salt · Thick crema',
    timemore: '10–13 clicks',
    comandante: '10–14 clicks',
    oneZpresso: '32–42 clicks',
    commercial: '1.5 – 2.2',
    shopHintVi: 'Nên chọn Hạt Rang Nguyên Hạt hoặc Xay Máy Espresso',
    shopHintEn: 'Recommended: Whole Bean or Espresso Fine Grind',
  },
  {
    id: 'moka',
    microns: 440,
    labelVi: 'Moka Pot / Bialetti',
    labelEn: 'Moka Pot / Stovetop',
    textureVi: 'Mịn vừa · Giữa Espresso & Phin',
    textureEn: 'Medium-fine · Between Espresso & Phin',
    timemore: '14–16 clicks',
    comandante: '16–19 clicks',
    oneZpresso: '48–56 clicks',
    commercial: '2.6 – 3.2',
    shopHintVi: 'Hợp Robusta Honey & Arabica Cầu Đất rang vừa',
    shopHintEn: 'Ideal with Medium Roast Arabica or Robusta Honey',
  },
  {
    id: 'phin',
    microns: 620,
    labelVi: 'Phin Việt Nam Chuẩn',
    labelEn: 'Vietnamese Phin',
    textureVi: 'Cỡ đường cát vàng · Nhỏ giọt 4–6 phút',
    textureEn: 'Raw cane sugar · 4–6 min slow drip',
    timemore: '17–20 clicks',
    comandante: '20–24 clicks',
    oneZpresso: '60–70 clicks',
    commercial: '3.5 – 4.4',
    shopHintVi: 'Chọn ngay dòng Rang Xay Phin ROAR (đã xay chuẩn sẵn)',
    shopHintEn: 'Pick pre-ground ROAR Phin Specialty blends',
  },
  {
    id: 'v60',
    microns: 780,
    labelVi: 'Pour-Over V60 / Kalita',
    labelEn: 'Pour-Over V60 / Filter',
    textureVi: 'Trung bình · Tách tầng hương hoa trái',
    textureEn: 'Medium · Clean floral & fruit clarity',
    timemore: '21–24 clicks',
    comandante: '24–28 clicks',
    oneZpresso: '72–82 clicks',
    commercial: '5.0 – 6.0',
    shopHintVi: 'Cực hợp Arabica Cầu Đất Specialty hoặc Phin Giấy',
    shopHintEn: 'Best with Cau Dat Specialty Arabica or Drip Bags',
  },
  {
    id: 'coldbrew',
    microns: 1120,
    labelVi: 'Cold Brew / French Press',
    labelEn: 'Cold Brew / Immersion',
    textureVi: 'Thô như muối hạt · Ủ lạnh 12–16 giờ',
    textureEn: 'Coarse sea salt · 12–16h cold steep',
    timemore: '26–30 clicks',
    comandante: '30–36 clicks',
    oneZpresso: '88–102 clicks',
    commercial: '7.5 – 9.0',
    shopHintVi: 'Chọn Hạt Rang Nguyên Hạt xay thô để nước trong ngọt hậu',
    shopHintEn: 'Use coarse-ground Whole Beans for sweet clarity',
  },
];

interface BrewRecipe {
  id: string;
  nameVi: string;
  nameEn: string;
  coffeeGPerCup: number;
  waterMlPerCup: number;
  milkOrCreamMl: number;
  milkLabelVi: string;
  milkLabelEn: string;
  iceGPerCup: number;
  temp: string;
  cafeRefVnd: number;
}

const BREW_RECIPES: BrewRecipe[] = [
  { id: 'phin_den', nameVi: 'Phin Đen Đá', nameEn: 'Iced Phin Black', coffeeGPerCup: 25, waterMlPerCup: 95, milkOrCreamMl: 0, milkLabelVi: 'Sữa/Kem', milkLabelEn: 'Milk/Cream', iceGPerCup: 140, temp: '93°C', cafeRefVnd: 35000 },
  { id: 'phin_sua', nameVi: 'Cà Phê Sữa Đá', nameEn: 'Vietnamese Iced Milk', coffeeGPerCup: 25, waterMlPerCup: 90, milkOrCreamMl: 30, milkLabelVi: 'Sữa đặc', milkLabelEn: 'Condensed Milk', iceGPerCup: 150, temp: '93°C', cafeRefVnd: 42000 },
  { id: 'muoi', nameVi: 'Cà Phê Kem Muối', nameEn: 'Salted Cream Coffee', coffeeGPerCup: 25, waterMlPerCup: 85, milkOrCreamMl: 45, milkLabelVi: 'Kem muối béo', milkLabelEn: 'Salted Cream', iceGPerCup: 140, temp: '92°C', cafeRefVnd: 49000 },
  { id: 'espresso', nameVi: 'Espresso / Americano', nameEn: 'Espresso / Americano', coffeeGPerCup: 18, waterMlPerCup: 140, milkOrCreamMl: 0, milkLabelVi: 'Sữa tươi', milkLabelEn: 'Fresh Milk', iceGPerCup: 130, temp: '92°C', cafeRefVnd: 48000 },
  { id: 'v60', nameVi: 'Pour-Over V60', nameEn: 'Pour-Over V60', coffeeGPerCup: 15, waterMlPerCup: 240, milkOrCreamMl: 0, milkLabelVi: 'Sữa/Kem', milkLabelEn: 'Milk/Cream', iceGPerCup: 0, temp: '91°C', cafeRefVnd: 65000 },
  { id: 'coldbrew', nameVi: 'Cold Brew Ủ Lạnh', nameEn: 'Cold Brew Concentrate', coffeeGPerCup: 22, waterMlPerCup: 200, milkOrCreamMl: 0, milkLabelVi: 'Cam/Sả', milkLabelEn: 'Citrus', iceGPerCup: 120, temp: '4°C (14h)', cafeRefVnd: 55000 },
];

function parseWeightGrams(label: string, category: string): number {
  const lower = (label || '').toLowerCase();
  const kg = lower.match(/(\d+(?:\.\d+)?)\s*kg/);
  if (kg) return Math.round(Number(kg[1]) * 1000);
  const g = lower.match(/(\d+(?:\.\d+)?)\s*g/);
  if (g) return Math.round(Number(g[1]));
  return category === 'roasted_beans' ? 1000 : 250;
}

export const BrewRatioGrindStudio: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { lang, t, localePath } = useI18n();
  const isVi = lang === 'vi';
  const { addToCart, showToast, setCartOpen } = useStore();

  const [tab, setTab] = useState<'grind' | 'ratio'>('ratio');
  const [microns, setMicrons] = useState(620);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [recipeId, setRecipeId] = useState('phin_sua');
  const [cups, setCups] = useState(2);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<number>(0);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        const coffeeList = (Array.isArray(list) ? list : []).filter(
          (p) => p.status === 'active' && (p.category === 'roasted' || p.category === 'roasted_beans')
        );
        setProducts(coffeeList);
        if (coffeeList.length > 0) setSelectedProductId(coffeeList[0].id);
      })
      .catch(() => {});
  }, []);

  // Draw live 1:1 Coffee Ground Particle Simulation on Canvas
  useEffect(() => {
    if (tab !== 'grind') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#081812';
    ctx.fillRect(0, 0, W, H);

    // Precision millimeter ruler grid
    ctx.strokeStyle = 'rgba(198,166,103,0.16)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Seeded deterministic coffee grind particles scaled by micron size
    const radiusScale = Math.max(1.2, (microns / 1000) * 6.4);
    const count = Math.max(65, Math.min(480, Math.round(46000 / Math.max(180, microns))));
    let seed = microns * 13 + 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const tones = ['#5C3317', '#7A4522', '#4A2611', '#9B5E32', '#C6A667'];

    for (let i = 0; i < count; i++) {
      const px = 16 + rand() * (W - 32);
      const py = 16 + rand() * (H - 32);
      const r = radiusScale * (0.58 + rand() * 0.65);
      ctx.fillStyle = tones[i % tones.length];
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * (0.65 + rand() * 0.45), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scale legend bar (1 mm = 1000 µm)
    ctx.fillStyle = 'rgba(2, 14, 9, 0.84)';
    ctx.fillRect(10, H - 30, 128, 20);
    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, H - 17);
    ctx.lineTo(46, H - 17);
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(`1mm · ~${microns}µm`, 52, H - 14);
  }, [microns, tab]);

  const closestPreset = useMemo(() => {
    return GRIND_PRESETS.reduce((best, cur) =>
      Math.abs(cur.microns - microns) < Math.abs(best.microns - microns) ? cur : best
    );
  }, [microns]);

  const recipe = BREW_RECIPES.find((r) => r.id === recipeId) || BREW_RECIPES[1];
  const activeProduct = products.find((p) => p.id === selectedProductId) || products[0] || null;
  const activeVariant = activeProduct?.variants?.[0] || null;

  const packGrams = activeProduct ? parseWeightGrams(activeVariant?.label || '', activeProduct.category) : 250;
  const packPriceVnd = activeVariant?.priceVnd || activeProduct?.price_vnd || 145000;
  const totalCoffeeG = recipe.coffeeGPerCup * cups;
  const totalWaterMl = recipe.waterMlPerCup * cups;
  const totalMilkMl = recipe.milkOrCreamMl * cups;
  const totalIceG = recipe.iceGPerCup * cups;
  const cupsPerPack = Math.max(1, Math.floor(packGrams / recipe.coffeeGPerCup));
  const coffeeCostPerCup = Math.round((packPriceVnd / packGrams) * recipe.coffeeGPerCup);
  const extraPerCup = recipe.milkOrCreamMl > 0 ? 3200 : 0;
  const realCostPerCup = coffeeCostPerCup + extraPerCup;
  const savingsPerCup = Math.max(0, recipe.cafeRefVnd - realCostPerCup);
  const monthlySavings = savingsPerCup * 30;

  const handleQuickAdd = () => {
    if (!activeProduct) return;
    const v = activeVariant || {
      label: '250g',
      priceVnd: activeProduct.price_vnd,
      priceUsd: activeProduct.price_usd,
      sku: activeProduct.sku,
    };
    addToCart({
      productId: activeProduct.id,
      slug: activeProduct.slug,
      sku: v.sku || activeProduct.sku,
      nameVi: activeProduct.name_vi,
      nameEn: activeProduct.name_en,
      variantLabel: v.label,
      unitPriceVnd: v.priceVnd,
      unitPriceUsd: v.priceUsd,
      category: activeProduct.category,
      imageKey: activeProduct.image_key,
      quantity: 1,
    });
    showToast(t(`Đã thêm ${activeProduct.name_vi} vào giỏ`, `Added ${activeProduct.name_en} to cart`));
    setCartOpen(true);
  };

  return (
    <div className={embedded ? 'space-y-4' : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] min-h-[75vh]'}>
      {!embedded && (
        <div className="bg-[#003D25] text-[#F8F5EF] border-b border-[#C6A667]/25">
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                ROAR BARISTA DIAL-IN · MICRON & RATIO STUDIO
              </p>
              <h1 className="text-lg sm:text-2xl font-bold tracking-tight mt-0.5">
                {t('Thước Cỡ Xay 1:1 & Tính Tỷ Lệ Pha / Chi Phí Mỗi Ly', '1:1 Grind Ruler & Brew Ratio / Cost-per-Cup')}
              </h1>
            </div>
            <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setTab('ratio')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  tab === 'ratio' ? 'bg-[#C6A667] text-[#111111]' : 'text-white/85 hover:text-white'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>{t('Tỷ Lệ & Giá/Ly', 'Ratio & Cost')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('grind')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  tab === 'grind' ? 'bg-[#C6A667] text-[#111111]' : 'text-white/85 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>{t('Thước Cỡ Xay 1:1', 'Grind Ruler 1:1')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className={embedded ? 'space-y-4' : 'max-w-[1120px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4'}>
        {embedded && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('ratio')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                tab === 'ratio' ? 'bg-[#003D25] text-[#C6A667]' : 'bg-white dark:bg-white/5 border border-[#202020]/10 dark:border-white/10'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{t('Tỷ Lệ Pha & Giá Thực Tế/Ly', 'Brew Ratio & Cost/Cup')}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('grind')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                tab === 'grind' ? 'bg-[#003D25] text-[#C6A667]' : 'bg-white dark:bg-white/5 border border-[#202020]/10 dark:border-white/10'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>{t('Thước Cỡ Xay 1:1 & Nấc Click', '1:1 Grind Size Ruler')}</span>
            </button>
          </div>
        )}

        {tab === 'ratio' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Controls */}
            <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#141F1A] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                  1. {t('Chọn kiểu pha chế', 'Select Brew Method')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {BREW_RECIPES.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRecipeId(r.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold text-left cursor-pointer border transition-colors ${
                        recipeId === r.id
                          ? 'bg-[#003D25] text-[#C6A667] border-[#C6A667]/60'
                          : 'bg-[#F8F5EF] dark:bg-white/5 border-transparent hover:border-[#C6A667]/40'
                      }`}
                    >
                      {isVi ? r.nameVi : r.nameEn}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>2. {t('Số ly cần pha', 'Servings')}</span>
                    <span className="font-mono text-[#00552B] dark:text-[#C6A667]">{cups} {t('ly', 'cups')}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={20}
                    value={cups}
                    onChange={(e) => setCups(Number(e.target.value))}
                    className="w-full accent-[#00552B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold block">
                    3. {t('Dòng hạt ROAR tính giá', 'ROAR Coffee Pack')}
                  </label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F5EF] dark:bg-[#0B1410] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {isVi ? p.name_vi : p.name_en} ({formatVndNumber(p.variants?.[0]?.priceVnd || p.price_vnd)}đ)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Exact Recipe Output Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <div className="rounded-xl bg-[#F8F5EF] dark:bg-white/5 p-3 border border-[#202020]/8 dark:border-white/10">
                  <div className="text-[10px] uppercase text-[#202020]/60 dark:text-white/60 inline-flex items-center gap-1">
                    <Coffee className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" /> {t('Cà phê bột', 'Coffee')}
                  </div>
                  <p className="text-xl font-black font-mono tabular-nums mt-0.5">{totalCoffeeG}g</p>
                </div>
                <div className="rounded-xl bg-[#F8F5EF] dark:bg-white/5 p-3 border border-[#202020]/8 dark:border-white/10">
                  <div className="text-[10px] uppercase text-[#202020]/60 dark:text-white/60 inline-flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-sky-500" /> {t('Nước', 'Water')} ({recipe.temp})
                  </div>
                  <p className="text-xl font-black font-mono tabular-nums mt-0.5">{totalWaterMl}ml</p>
                </div>
                <div className="rounded-xl bg-[#F8F5EF] dark:bg-white/5 p-3 border border-[#202020]/8 dark:border-white/10">
                  <div className="text-[10px] uppercase text-[#202020]/60 dark:text-white/60">
                    {isVi ? recipe.milkLabelVi : recipe.milkLabelEn}
                  </div>
                  <p className="text-xl font-black font-mono tabular-nums mt-0.5">
                    {totalMilkMl > 0 ? `${totalMilkMl}ml` : '—'}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F8F5EF] dark:bg-white/5 p-3 border border-[#202020]/8 dark:border-white/10">
                  <div className="text-[10px] uppercase text-[#202020]/60 dark:text-white/60">{t('Đá viên', 'Ice')}</div>
                  <p className="text-xl font-black font-mono tabular-nums mt-0.5">
                    {totalIceG > 0 ? `${totalIceG}g` : t('Nóng', 'Hot')}
                  </p>
                </div>
              </div>
            </div>

            {/* Right Premium Cost-per-Cup & Savings Card */}
            <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#032116] to-[#0B1C15] text-[#F8F5EF] border border-[#C6A667]/40 p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#C6A667]">
                  <TrendingDown className="w-3.5 h-3.5" /> {t('CHI PHÍ THỰC TẾ KHI TỰ PHA ROAR', 'REAL HOME-BREW COST')}
                </div>
                <div className="flex items-baseline justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <p className="text-3xl font-black font-mono text-[#FEF08A] tabular-nums">
                      {formatVndNumber(realCostPerCup)}đ
                      <span className="text-xs font-normal text-white/65"> / {t('ly', 'cup')}</span>
                    </p>
                    <p className="text-xs text-emerald-300 mt-1">
                      {t(
                        `1 túi ${packGrams}g pha được ~${cupsPerPack} ly chuẩn vị`,
                        `One ${packGrams}g bag brews ~${cupsPerPack} craft cups`
                      )}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase text-white/50 block">{t('Ngoài quán', 'Café avg')}</span>
                    <span className="text-sm font-mono line-through text-rose-300">{formatVndNumber(recipe.cafeRefVnd)}đ</span>
                  </div>
                </div>

                <div className="rounded-xl bg-white/8 border border-white/10 p-3 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-white/70">{t('Tiết kiệm mỗi tháng (1 ly/ngày)', 'Monthly Savings (1 cup/day)')}</p>
                    <p className="text-lg font-extrabold text-emerald-300 font-mono tabular-nums">
                      +{formatVndNumber(monthlySavings)}đ
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-black font-mono">
                    -{Math.round((savingsPerCup / Math.max(1, recipe.cafeRefVnd)) * 100)}%
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleQuickAdd}
                className="w-full py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-extrabold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{t('Thêm Gói Này Vào Giỏ Ngay', 'Add This Coffee Pack to Cart')}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Live 1:1 Particle Canvas + Slider */}
            <div className="lg:col-span-6 rounded-2xl bg-[#07150F] text-[#F8F5EF] border border-[#C6A667]/35 p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#C6A667] inline-flex items-center gap-1.5">
                  <Gauge className="w-4 h-4" /> {t('Mô phỏng hạt bột 1:1', '1:1 Grind Particle View')}
                </span>
                <span className="font-mono text-sm font-black text-[#FEF08A] tabular-nums">{microns} µm</span>
              </div>

              <canvas
                ref={canvasRef}
                width={480}
                height={180}
                className="w-full aspect-[480/180] rounded-xl border border-white/15"
              />

              <div className="space-y-1.5">
                <input
                  type="range"
                  min={220}
                  max={1200}
                  step={20}
                  value={microns}
                  onChange={(e) => setMicrons(Number(e.target.value))}
                  className="w-full accent-[#C6A667]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {GRIND_PRESETS.map((gp) => (
                    <button
                      key={gp.id}
                      type="button"
                      onClick={() => setMicrons(gp.microns)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                        closestPreset.id === gp.id
                          ? 'bg-[#C6A667] text-[#111111]'
                          : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {isVi ? gp.labelVi : gp.labelEn}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Grinder Click Conversion Table */}
            <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#141F1A] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    {t('CHẾ ĐỘ KHỚP NHẤT', 'MATCHED PROFILE')}
                  </span>
                  <h3 className="text-lg font-bold mt-0.5">
                    {isVi ? closestPreset.labelVi : closestPreset.labelEn}
                  </h3>
                  <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    {isVi ? closestPreset.textureVi : closestPreset.textureEn}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl bg-[#F8F5EF] dark:bg-white/5 p-3 border border-[#202020]/8 dark:border-white/10">
                    <span className="text-[10px] uppercase text-[#202020]/55 dark:text-white/55">Timemore C2 / C3</span>
                    <p className="text-sm font-black font-mono text-[#00552B] dark:text-[#C6A667] mt-0.5">{closestPreset.timemore}</p>
                  </div>
                  <div className="rounded-xl bg-[#F8F5EF] dark:bg-white/5 p-3 border border-[#202020]/8 dark:border-white/10">
                    <span className="text-[10px] uppercase text-[#202020]/55 dark:text-white/55">Comandante C40</span>
                    <p className="text-sm font-black font-mono text-[#00552B] dark:text-[#C6A667] mt-0.5">{closestPreset.comandante}</p>
                  </div>
                  <div className="rounded-xl bg-[#F8F5EF] dark:bg-white/5 p-3 border border-[#202020]/8 dark:border-white/10">
                    <span className="text-[10px] uppercase text-[#202020]/55 dark:text-white/55">1Zpresso JX / K-Max</span>
                    <p className="text-sm font-black font-mono text-[#00552B] dark:text-[#C6A667] mt-0.5">{closestPreset.oneZpresso}</p>
                  </div>
                  <div className="rounded-xl bg-[#F8F5EF] dark:bg-white/5 p-3 border border-[#202020]/8 dark:border-white/10">
                    <span className="text-[10px] uppercase text-[#202020]/55 dark:text-white/55">Mazzer / Fiorenzato</span>
                    <p className="text-sm font-black font-mono text-[#00552B] dark:text-[#C6A667] mt-0.5">{closestPreset.commercial}</p>
                  </div>
                </div>

                <p className="text-xs text-[#00552B] dark:text-[#C6A667] font-semibold inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{isVi ? closestPreset.shopHintVi : closestPreset.shopHintEn}</span>
                </p>
              </div>

              <Link
                to={localePath(closestPreset.id === 'phin' ? '/shop?category=roasted' : '/shop?category=roasted_beans')}
                className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-xs text-center transition-colors"
              >
                {t('Chọn Mua Dòng Hạt / Bột ROAR Khớp Cỡ Xay Này →', 'Shop ROAR Coffee for This Grind →')}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
