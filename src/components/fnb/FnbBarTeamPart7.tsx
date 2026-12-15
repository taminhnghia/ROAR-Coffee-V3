import React, { useEffect, useMemo, useState } from 'react';
import {
  Beaker,
  CheckCircle2,
  Clock,
  Download,
  KeyRound,
  LogIn,
  LogOut,
  Plus,
  Printer,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  formatDotNumber,
  printIsolatedHtml,
  printThermalOrderReceipt,
  type ThermalPaperFormat,
  VndNumberInput,
} from './fnbPrintUtils';

// ============================================================================
// TOOL 17: BATCH RECIPE SCALER & LAMINATED A4 BAR SOP SHEET
// ============================================================================
interface RecipeIngredient {
  id: string;
  name: string;
  baseQty: number;
  unit: 'g' | 'ml' | 'trái' | 'gói';
  unitCostVnd: number; // cost per 1000g/ml or per unit
  costBasis: 1000 | 1;
}

interface BarMasterRecipe {
  id: string;
  name: string;
  baseYieldLabel: string;
  baseServings: number;
  shelfLife: string;
  storage: string;
  steps: string;
  ingredients: RecipeIngredient[];
}

const DEFAULT_RECIPES: BarMasterRecipe[] = [
  {
    id: 'rc-phin-cot',
    name: 'Cốt Phin Truyền Thống ROAR (Mẻ Phin Đại)',
    baseYieldLabel: '1 mẻ (~400ml cốt · 10 ly)',
    baseServings: 10,
    shelfLife: '24 giờ trong ngăn mát',
    storage: 'Chai thủy tinh đậy kín 2–5°C',
    steps:
      '1. Tráng phin lớn bằng nước sôi 95°C.\n2. Cho bột cà phê rang mộc ROAR, lắc phẳng bề mặt, nén nhẹ.\n3. Ủ 200ml nước 94°C trong 2 phút cho nở đều.\n4. Châm nốt nước sôi còn lại, chiết xuất 12–15 phút, để nguội rồi đóng chai.',
    ingredients: [
      { id: 'i1', name: 'Cà phê Rang Mộc ROAR (Cỡ xay Phin)', baseQty: 200, unit: 'g', unitCostVnd: 260000, costBasis: 1000 },
      { id: 'i2', name: 'Nước tinh khiết 94°C (ủ + chiết)', baseQty: 650, unit: 'ml', unitCostVnd: 2000, costBasis: 1000 },
      { id: 'i3', name: 'Muối tinh luyện (cân hậu vị)', baseQty: 1, unit: 'g', unitCostVnd: 15000, costBasis: 1000 },
    ],
  },
  {
    id: 'rc-coldbrew',
    name: 'Cold Brew Arabica Cầu Đất Ủ Lạnh 16h',
    baseYieldLabel: '1 mẻ (1 Lít cốt · 8 ly)',
    baseServings: 8,
    shelfLife: '5 ngày ngăn mát',
    storage: 'Bình kín khí 2–4°C',
    steps:
      '1. Xay hạt Arabica thô (như muối biển hột).\n2. Đổ nước lọc lạnh theo tỷ lệ 1:10, khuấy ướt đều toàn bộ bột.\n3. Đậy kín ủ mát 16 giờ ở 4°C.\n4. Lọc qua giấy lọc V60 / túi vải mịn, đóng chai dán tem FIFO.',
    ingredients: [
      { id: 'c1', name: 'Arabica Cầu Đất ROAR (Xay thô)', baseQty: 110, unit: 'g', unitCostVnd: 340000, costBasis: 1000 },
      { id: 'c2', name: 'Nước lọc tinh khiết TDS 60–90ppm', baseQty: 1100, unit: 'ml', unitCostVnd: 2000, costBasis: 1000 },
    ],
  },
  {
    id: 'rc-kem-muoi',
    name: 'Kem Muối Biển Mịn Phủ Cà Phê',
    baseYieldLabel: '1 mẻ (~750ml · 25 ly)',
    baseServings: 25,
    shelfLife: '48 giờ ngăn mát',
    storage: 'Bình kín 2–5°C, khuấy nhẹ trước khi rót',
    steps:
      '1. Làm lạnh âu đánh kem 10 phút.\n2. Cho Rich lùn, kem béo thực vật, sữa tươi và muối hồng vào âu.\n3. Đánh tốc độ trung bình 2–3 phút tới khi sánh mịn như sữa chua uống (không đánh bông cứng).',
    ingredients: [
      { id: 'k1', name: 'Kem béo Rich’s (Rich lùn)', baseQty: 400, unit: 'ml', unitCostVnd: 78000, costBasis: 1000 },
      { id: 'k2', name: 'Whipping Cream động vật', baseQty: 200, unit: 'ml', unitCostVnd: 165000, costBasis: 1000 },
      { id: 'k3', name: 'Sữa tươi không đường lạnh', baseQty: 150, unit: 'ml', unitCostVnd: 36000, costBasis: 1000 },
      { id: 'k4', name: 'Muối hồng Himalaya mịn', baseQty: 4, unit: 'g', unitCostVnd: 95000, costBasis: 1000 },
    ],
  },
  {
    id: 'rc-sot-cacao',
    name: 'Sốt Cacao Đắk Lắk Đậm Vị',
    baseYieldLabel: '1 mẻ (~600ml · 20 ly)',
    baseServings: 20,
    shelfLife: '7 ngày ngăn mát',
    storage: 'Chai bóp sạch 2–5°C',
    steps:
      '1. Rây mịn bột cacao nguyên chất tránh vón cục.\n2. Đổ nước nóng 85°C đánh tan sệt hoàn toàn.\n3. Trộn đều sữa đặc và đường cát trắng, để nguội trước khi cho vào chai bóp.',
    ingredients: [
      { id: 's1', name: 'Bột Cacao Đắk Lắk ROAR', baseQty: 120, unit: 'g', unitCostVnd: 290000, costBasis: 1000 },
      { id: 's2', name: 'Nước nóng 85°C', baseQty: 220, unit: 'ml', unitCostVnd: 2000, costBasis: 1000 },
      { id: 's3', name: 'Sữa đặc có đường', baseQty: 260, unit: 'g', unitCostVnd: 62000, costBasis: 1000 },
    ],
  },
  {
    id: 'rc-tra-dao',
    name: 'Cốt Trà Đen Ủ Mẻ Pha Trà Đào / Trà Vải',
    baseYieldLabel: '1 mẻ (2 Lít cốt · 16 ly)',
    baseServings: 16,
    shelfLife: '24 giờ nhiệt độ mát',
    storage: 'Bình ủ giữ nhiệt / ngăn mát 4°C',
    steps:
      '1. Ủ trà đen trong túi lọc với nước 92°C đúng 12 phút (không vắt mạnh làm chát).\n2. Nhấc túi trà, cho đá bi vào sốc lạnh giữ hương thơm trà.\n3. Bảo quản bình sạch, dán tem giờ ủ.',
    ingredients: [
      { id: 't1', name: 'Trà Đen Lá Rời Nguyên Bản', baseQty: 50, unit: 'g', unitCostVnd: 240000, costBasis: 1000 },
      { id: 't2', name: 'Nước nóng 92°C', baseQty: 1400, unit: 'ml', unitCostVnd: 2000, costBasis: 1000 },
      { id: 't3', name: 'Đá bi sốc lạnh', baseQty: 600, unit: 'g', unitCostVnd: 5000, costBasis: 1000 },
    ],
  },
];

const BATCH_STORAGE_KEY = 'roar_fnb_batch_recipes_v1';

export const BatchRecipeScalerTool: React.FC = () => {
  const [shopName, setShopName] = useState('ROAR COFFEE BAR');
  const [recipes, setRecipes] = useState<BarMasterRecipe[]>(DEFAULT_RECIPES);
  const [activeId, setActiveId] = useState<string>(DEFAULT_RECIPES[0].id);
  const [scale, setScale] = useState<number>(1);
  const [newIngName, setNewIngName] = useState('');
  const [newIngQty, setNewIngQty] = useState(50);
  const [newIngUnit, setNewIngUnit] = useState<RecipeIngredient['unit']>('g');
  const [newIngCost, setNewIngCost] = useState(120000);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(BATCH_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.shopName) setShopName(parsed.shopName);
      if (Array.isArray(parsed.recipes) && parsed.recipes.length > 0) setRecipes(parsed.recipes);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify({ shopName, recipes }));
    } catch {
      // ignore
    }
  }, [shopName, recipes]);

  const activeRecipe = useMemo(
    () => recipes.find((r) => r.id === activeId) || recipes[0],
    [recipes, activeId]
  );

  const scaledServings = Math.max(1, Math.round(activeRecipe.baseServings * scale));

  const scaledIngredients = useMemo(() => {
    return activeRecipe.ingredients.map((ing) => {
      const qty = Math.round(ing.baseQty * scale * 10) / 10;
      const cost = (qty / ing.costBasis) * ing.unitCostVnd;
      return { ...ing, scaledQty: qty, scaledCost: cost };
    });
  }, [activeRecipe, scale]);

  const totalBatchCost = useMemo(
    () => scaledIngredients.reduce((s, i) => s + i.scaledCost, 0),
    [scaledIngredients]
  );
  const costPerServing = totalBatchCost / scaledServings;

  const updateActiveRecipe = (patch: Partial<BarMasterRecipe>) => {
    setRecipes((prev) => prev.map((r) => (r.id === activeRecipe.id ? { ...r, ...patch } : r)));
  };

  const addIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIngName.trim()) return;
    const ing: RecipeIngredient = {
      id: `ing-${Date.now()}`,
      name: newIngName.trim(),
      baseQty: Math.max(1, newIngQty),
      unit: newIngUnit,
      unitCostVnd: Math.max(0, newIngCost),
      costBasis: newIngUnit === 'g' || newIngUnit === 'ml' ? 1000 : 1,
    };
    updateActiveRecipe({ ingredients: [...activeRecipe.ingredients, ing] });
    setNewIngName('');
  };

  const handleCreateBlankRecipe = () => {
    const id = `rc-${Date.now()}`;
    const blank: BarMasterRecipe = {
      id,
      name: 'Công thức mẻ mới của quán',
      baseYieldLabel: '1 mẻ chuẩn (10 ly)',
      baseServings: 10,
      shelfLife: '48 giờ ngăn mát',
      storage: 'Bình sạch đậy kín 2–5°C',
      steps: '1. Cân định lượng chính xác các nguyên liệu.\n2. Pha chế theo đúng nhiệt độ & thời gian.\n3. Dán tem FIFO ghi rõ ngày giờ ủ.',
      ingredients: [
        { id: `i-${Date.now()}`, name: 'Nguyên liệu chính', baseQty: 100, unit: 'g', unitCostVnd: 200000, costBasis: 1000 },
      ],
    };
    setRecipes((prev) => [blank, ...prev]);
    setActiveId(id);
    setScale(1);
  };

  const handlePrintA4Sop = () => {
    const esc = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const rows = scaledIngredients
      .map(
        (ing, idx) => `
      <tr>
        <td style="padding:9px 8px;border-bottom:1px solid #ddd;text-align:center;font-weight:700;">${idx + 1}</td>
        <td style="padding:9px 8px;border-bottom:1px solid #ddd;font-weight:700;">${esc(ing.name)}</td>
        <td style="padding:9px 8px;border-bottom:1px solid #ddd;text-align:right;font-family:monospace;font-size:15px;font-weight:800;color:#004A25;">
          ${ing.scaledQty} ${esc(ing.unit)}
        </td>
        <td style="padding:9px 8px;border-bottom:1px solid #ddd;text-align:right;font-family:monospace;">
          ${formatDotNumber(ing.scaledCost)} đ
        </td>
      </tr>`
      )
      .join('');

    const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>SOP Quầy Bar — ${esc(activeRecipe.name)}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; font-family: "Be Vietnam Pro", "Plus Jakarta Sans", sans-serif; color: #111; background: #fff; }
  </style>
</head>
<body>
  <div style="border:2px solid #00552B;border-radius:12px;padding:18px 22px;">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #00552B;padding-bottom:12px;margin-bottom:16px;">
      <div>
        <div style="font-size:11px;font-weight:800;letter-spacing:0.12em;color:#00552B;text-transform:uppercase;">${esc(shopName)} · BẢNG CÔNG THỨC SOP QUẦY BAR</div>
        <h1 style="margin:4px 0 0;font-size:21px;color:#111;">${esc(activeRecipe.name)}</h1>
      </div>
      <div style="text-align:right;background:#003D25;color:#fff;padding:8px 14px;border-radius:8px;">
        <div style="font-size:10px;color:#E6C987;font-weight:700;">HỆ SỐ MẺ</div>
        <div style="font-size:20px;font-family:monospace;font-weight:800;">x${scale} (${scaledServings} ly)</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;font-size:12px;">
      <div style="padding:10px;border:1px solid #ddd;border-radius:8px;background:#F8F5EF;">
        <div style="color:#666;font-size:10px;font-weight:700;text-transform:uppercase;">Hạn sử dụng</div>
        <div style="font-weight:800;margin-top:2px;">${esc(activeRecipe.shelfLife)}</div>
      </div>
      <div style="padding:10px;border:1px solid #ddd;border-radius:8px;background:#F8F5EF;">
        <div style="color:#666;font-size:10px;font-weight:700;text-transform:uppercase;">Bảo quản chuẩn</div>
        <div style="font-weight:800;margin-top:2px;">${esc(activeRecipe.storage)}</div>
      </div>
      <div style="padding:10px;border:1px solid #ddd;border-radius:8px;background:#F8F5EF;">
        <div style="color:#666;font-size:10px;font-weight:700;text-transform:uppercase;">Giá vốn ước tính</div>
        <div style="font-weight:800;font-family:monospace;color:#004A25;margin-top:2px;">${formatDotNumber(totalBatchCost)}đ (~${formatDotNumber(costPerServing)}đ/ly)</div>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:18px;">
      <thead>
        <tr style="background:#00552B;color:#fff;">
          <th style="padding:9px 8px;width:44px;">STT</th>
          <th style="padding:9px 8px;text-align:left;">Nguyên liệu</th>
          <th style="padding:9px 8px;text-align:right;">Định lượng mẻ (x${scale})</th>
          <th style="padding:9px 8px;text-align:right;">Giá vốn</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div style="border:1.5px dashed #00552B;border-radius:10px;padding:14px;background:#FAFAF7;">
      <div style="font-size:12px;font-weight:800;color:#00552B;text-transform:uppercase;margin-bottom:6px;">Quy trình thực hiện chuẩn (SOP)</div>
      <div style="font-size:13px;line-height:1.7;white-space:pre-line;">${esc(activeRecipe.steps)}</div>
    </div>

    <div style="margin-top:16px;text-align:center;font-size:10px;color:#555;">
      POWERED BY ROAR COFFEE® · Bản in chuẩn A4 ép nhựa treo tường quầy Bar · roarcoffee.vn
    </div>
  </div>
</body>
</html>`;
    printIsolatedHtml(html);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-2">
              <Beaker className="w-4 h-4" />
              Quy Đổi Công Thức Mẻ Lớn &amp; Bảng SOP Treo Quầy Bar
            </h2>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              Nhân tỷ lệ chính xác theo từng gram/ml cho cốt phin, Cold Brew, kem muối, trà ủ và in bảng A4 ép nhựa treo tường.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCreateBlankRecipe}
              className="px-3 py-2 rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/35 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00552B]/8 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Tạo công thức mới
            </button>
            <button
              type="button"
              onClick={handlePrintA4Sop}
              className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#E6C987]" /> In Bảng SOP A4 Treo Quầy
            </button>
          </div>
        </div>

        {/* Recipe Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {recipes.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setActiveId(r.id);
                setScale(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                r.id === activeRecipe.id
                  ? 'bg-[#00552B] text-white'
                  : 'bg-[#F8F5EF] dark:bg-white/8 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:bg-[#00552B]/12'
              }`}
            >
              {r.name}
            </button>
          ))}
        </div>

        {/* Multiplier Control */}
        <div className="p-4 rounded-xl bg-[#003D25] text-white grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-7 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#E6C987] font-semibold">CHỌN QUY MÔ MẺ PHA CHẾ</span>
              <span className="font-mono font-bold">
                x{scale} mẻ · ~{scaledServings} ly thành phẩm
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={10}
              step={0.5}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
              className="w-full accent-[#C6A667] cursor-pointer"
            />
            <div className="flex flex-wrap gap-1.5">
              {[0.5, 1, 2, 3, 5, 10].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setScale(m)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold cursor-pointer ${
                    scale === m
                      ? 'bg-[#C6A667] text-[#111111]'
                      : 'bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  x{m} ({Math.round(activeRecipe.baseServings * m)} ly)
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-2 text-center">
            <div className="p-3 rounded-xl bg-white/10">
              <div className="text-[10px] uppercase text-[#E6C987] font-semibold">Tổng vốn mẻ x{scale}</div>
              <div className="text-lg font-mono font-bold tabular-nums mt-0.5">
                {formatDotNumber(totalBatchCost)}đ
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/10">
              <div className="text-[10px] uppercase text-[#E6C987] font-semibold">Giá vốn / 1 ly</div>
              <div className="text-lg font-mono font-bold tabular-nums mt-0.5">
                {formatDotNumber(costPerServing)}đ
              </div>
            </div>
          </div>
        </div>

        {/* Editable Meta + Ingredients Table */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
          <input
            type="text"
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="Tên quán"
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
          <input
            type="text"
            value={activeRecipe.name}
            onChange={(e) => updateActiveRecipe({ name: e.target.value })}
            placeholder="Tên công thức"
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-bold"
          />
          <input
            type="text"
            value={activeRecipe.shelfLife}
            onChange={(e) => updateActiveRecipe({ shelfLife: e.target.value })}
            placeholder="Hạn dùng"
            className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#202020]/12 dark:border-white/12">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F8F5EF] dark:bg-[#0E1512] border-b border-[#202020]/10 dark:border-white/10 text-left">
                <th className="py-2.5 px-3">Nguyên liệu</th>
                <th className="py-2.5 px-3 text-right">Gốc (x1)</th>
                <th className="py-2.5 px-3 text-right text-[#00552B] dark:text-[#E6C987]">Cân mẻ x{scale}</th>
                <th className="py-2.5 px-3 text-right">Đơn giá nhập</th>
                <th className="py-2.5 px-3 text-right">Thành tiền</th>
                <th className="py-2.5 px-2 w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {scaledIngredients.map((ing) => (
                <tr key={ing.id}>
                  <td className="py-2 px-3 font-semibold">{ing.name}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums opacity-75">
                    {ing.baseQty} {ing.unit}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-extrabold text-sm text-[#00552B] dark:text-[#6EE7A8] tabular-nums">
                    {ing.scaledQty} {ing.unit}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums opacity-75">
                    {formatDotNumber(ing.unitCostVnd)}đ/{ing.costBasis === 1000 ? 'kg/L' : ing.unit}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                    {formatDotNumber(ing.scaledCost)}đ
                  </td>
                  <td className="py-2 px-2 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveRecipe({
                          ingredients: activeRecipe.ingredients.filter((x) => x.id !== ing.id),
                        })
                      }
                      className="p-1 opacity-45 hover:opacity-100 hover:text-red-500 cursor-pointer"
                      aria-label="Xóa nguyên liệu"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add Ingredient Row */}
        <form onSubmit={addIngredient} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
          <input
            type="text"
            value={newIngName}
            onChange={(e) => setNewIngName(e.target.value)}
            placeholder="Thêm nguyên liệu mới..."
            className="col-span-2 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
          <input
            type="number"
            min={1}
            value={newIngQty}
            onChange={(e) => setNewIngQty(Number(e.target.value))}
            placeholder="Lượng gốc"
            className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
          />
          <select
            value={newIngUnit}
            onChange={(e) => setNewIngUnit(e.target.value as RecipeIngredient['unit'])}
            className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          >
            <option value="g">gram (g)</option>
            <option value="ml">mililit (ml)</option>
            <option value="trái">trái</option>
            <option value="gói">gói</option>
          </select>
          <VndNumberInput
            value={newIngCost}
            onChangeValue={setNewIngCost}
            placeholder="Giá/kg hoặc /đv"
            className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-lg bg-[#00552B] text-white font-bold hover:bg-[#003D25] cursor-pointer"
          >
            + Thêm
          </button>
        </form>

        {/* SOP Instructions */}
        <div className="space-y-1.5 text-xs">
          <label className="font-bold text-[#003D25] dark:text-[#E6C987]">Quy trình thao tác chuẩn (in trên tờ A4 treo quầy)</label>
          <textarea
            rows={4}
            value={activeRecipe.steps}
            onChange={(e) => updateActiveRecipe({ steps: e.target.value })}
            className="w-full p-3 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] leading-relaxed"
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 18: BARISTA PIN CLOCK-IN / CLOCK-OUT ATTENDANCE TERMINAL
// ============================================================================
interface PinStaffMember {
  id: string;
  name: string;
  role: string;
  pin: string;
  hourlyRate: number;
}

interface AttendanceLog {
  id: string;
  staffId: string;
  staffName: string;
  role: string;
  date: string;
  clockInTs: number;
  clockOutTs: number | null;
  hourlyRate: number;
}

const DEFAULT_PIN_STAFF: PinStaffMember[] = [
  { id: 'st-1', name: 'Nguyễn Minh Anh', role: 'Barista Trưởng', pin: '1111', hourlyRate: 35000 },
  { id: 'st-2', name: 'Trần Quốc Bảo', role: 'Pha chế Ca Sáng', pin: '2222', hourlyRate: 28000 },
  { id: 'st-3', name: 'Lê Thảo Vy', role: 'Thu ngân / Phục vụ', pin: '3333', hourlyRate: 26000 },
];

const CLOCK_STORAGE_KEY = 'roar_fnb_pin_clock_v1';

export const BaristaPinClockTool: React.FC = () => {
  const [shopName, setShopName] = useState('ROAR COFFEE CORNER');
  const [staff, setStaff] = useState<PinStaffMember[]>(DEFAULT_PIN_STAFF);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [pinInput, setPinInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [paper, setPaper] = useState<ThermalPaperFormat>('a4');

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Barista');
  const [newPin, setNewPin] = useState('');
  const [newRate, setNewRate] = useState(28000);
  const [tipPoolVnd, setTipPoolVnd] = useState<number>(250000);
  const [tipSplitMode, setTipSplitMode] = useState<'hours' | 'equal'>('hours');

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CLOCK_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.shopName) setShopName(parsed.shopName);
      if (Array.isArray(parsed.staff) && parsed.staff.length > 0) setStaff(parsed.staff);
      if (Array.isArray(parsed.logs)) setLogs(parsed.logs);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CLOCK_STORAGE_KEY, JSON.stringify({ shopName, staff, logs: logs.slice(0, 120) }));
    } catch {
      // ignore
    }
  }, [shopName, staff, logs]);

  const activeLogs = useMemo(() => logs.filter((l) => l.clockOutTs === null), [logs]);

  const handleClockAction = (action: 'in' | 'out') => {
    const cleanPin = pinInput.trim();
    const member = staff.find((s) => s.pin === cleanPin);
    if (!member) {
      setStatusMsg({ ok: false, text: 'Mã PIN không khớp với nhân viên nào. Vui lòng kiểm tra lại (vd: 1111, 2222, 3333).' });
      return;
    }

    const existingOpen = logs.find((l) => l.staffId === member.id && l.clockOutTs === null);
    if (action === 'in') {
      if (existingOpen) {
        setStatusMsg({ ok: false, text: `${member.name} đang trong ca từ ${new Date(existingOpen.clockInTs).toLocaleTimeString('vi-VN')}. Hãy bấm Ra Ca trước.` });
        return;
      }
      const now = Date.now();
      const entry: AttendanceLog = {
        id: `att-${now}`,
        staffId: member.id,
        staffName: member.name,
        role: member.role,
        date: new Date(now).toISOString().slice(0, 10),
        clockInTs: now,
        clockOutTs: null,
        hourlyRate: member.hourlyRate,
      };
      setLogs((prev) => [entry, ...prev]);
      setPinInput('');
      setStatusMsg({ ok: true, text: `Chào ${member.name}! Đã ghi nhận VÀO CA lúc ${new Date(now).toLocaleTimeString('vi-VN')}.` });
    } else {
      if (!existingOpen) {
        setStatusMsg({ ok: false, text: `${member.name} chưa bấm Vào Ca nên chưa thể Ra Ca.` });
        return;
      }
      const now = Date.now();
      const hrs = Math.max(0.05, (now - existingOpen.clockInTs) / 3600000);
      setLogs((prev) => prev.map((l) => (l.id === existingOpen.id ? { ...l, clockOutTs: now } : l)));
      setPinInput('');
      setStatusMsg({
        ok: true,
        text: `${member.name} đã RA CA lúc ${new Date(now).toLocaleTimeString('vi-VN')} · Tổng ${hrs.toFixed(2)} giờ (~${formatDotNumber(hrs * member.hourlyRate)}đ).`,
      });
    }
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !/^\d{4}$/.test(newPin.trim())) {
      setStatusMsg({ ok: false, text: 'Vui lòng nhập tên nhân viên và mã PIN đúng 4 chữ số.' });
      return;
    }
    if (staff.some((s) => s.pin === newPin.trim())) {
      setStatusMsg({ ok: false, text: 'Mã PIN này đã được dùng cho nhân viên khác.' });
      return;
    }
    setStaff((prev) => [
      ...prev,
      { id: `st-${Date.now()}`, name: newName.trim(), role: newRole.trim() || 'Barista', pin: newPin.trim(), hourlyRate: Math.max(15000, newRate) },
    ]);
    setNewName('');
    setNewPin('');
    setStatusMsg({ ok: true, text: 'Đã thêm nhân viên mới vào máy chấm công PIN!' });
  };

  const summaryByStaff = useMemo(() => {
    const base = staff.map((s) => {
      const myLogs = logs.filter((l) => l.staffId === s.id);
      const totalHours = myLogs.reduce((acc, l) => {
        const end = l.clockOutTs ?? nowTick;
        return acc + Math.max(0, (end - l.clockInTs) / 3600000);
      }, 0);
      const estPay = totalHours * s.hourlyRate;
      const isWorking = myLogs.some((l) => l.clockOutTs === null);
      return { ...s, shifts: myLogs.length, totalHours, estPay, isWorking };
    });
    const sumHours = base.reduce((acc, r) => acc + r.totalHours, 0);
    const activeCount = Math.max(1, base.length);
    return base.map((r) => {
      const tipShare =
        tipPoolVnd <= 0
          ? 0
          : tipSplitMode === 'hours' && sumHours > 0
            ? Math.round((r.totalHours / sumHours) * tipPoolVnd)
            : Math.round(tipPoolVnd / activeCount);
      return { ...r, tipShare, totalTakeHome: Math.round(r.estPay + tipShare) };
    });
  }, [staff, logs, nowTick, tipPoolVnd, tipSplitMode]);

  const handleExportCsv = () => {
    const header = 'Ngay,NhanVien,VaiTro,VaoCa,RaCa,SoGio,LuongGio,TamTinhVND';
    const rows = logs.map((l) => {
      const end = l.clockOutTs ?? Date.now();
      const hrs = Math.max(0, (end - l.clockInTs) / 3600000);
      const pay = Math.round(hrs * l.hourlyRate);
      return [
        l.date,
        `"${l.staffName}"`,
        `"${l.role}"`,
        new Date(l.clockInTs).toLocaleTimeString('vi-VN'),
        l.clockOutTs ? new Date(l.clockOutTs).toLocaleTimeString('vi-VN') : 'Dang lam',
        hrs.toFixed(2),
        l.hourlyRate,
        pay,
      ].join(',');
    });
    const blob = new Blob(['\uFEFF' + [header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cham-cong-roar-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handlePrintTimesheet = () => {
    const grandTotal = summaryByStaff.reduce((s, r) => s + r.estPay, 0);
    printThermalOrderReceipt({
      format: paper,
      shopName: shopName.trim() || 'ROAR COFFEE',
      docTitle: 'BẢNG TỔNG HỢP CHẤM CÔNG PIN',
      metaLines: [
        { label: 'Tổng nhân sự', value: `${staff.length} người` },
        { label: 'Tổng lượt chấm công', value: `${logs.length} ca` },
      ],
      items: summaryByStaff.map((r) => ({
        name: `${r.name} (${r.role})`,
        qtyText: `${r.totalHours.toFixed(1)}h`,
        totalText: `${formatDotNumber(r.estPay)}đ`,
        note: `${r.shifts} ca · ${formatDotNumber(r.hourlyRate)}đ/h`,
      })),
      totalLabel: 'TỔNG LƯƠNG TẠM TÍNH',
      totalValue: `${formatDotNumber(grandTotal)}đ`,
      footerNote: 'Xuất từ Máy Chấm Công PIN Quầy Bar · ROAR F&B Suite',
    });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Tactile PIN Terminal */}
        <div className="lg:col-span-5 rounded-2xl bg-[#003D25] text-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E6C987]">
                MÁY CHẤM CÔNG QUẦY BAR
              </p>
              <h2 className="text-base font-bold mt-0.5 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-[#E6C987]" /> Chấm Công Bằng Mã PIN
              </h2>
            </div>
            <div className="text-right font-mono">
              <div className="text-lg font-bold tabular-nums leading-none">
                {new Date(nowTick).toLocaleTimeString('vi-VN')}
              </div>
              <div className="text-[10px] text-white/70 mt-0.5">
                {new Date(nowTick).toLocaleDateString('vi-VN')}
              </div>
            </div>
          </div>

          {/* PIN Display */}
          <div className="p-3 rounded-xl bg-black/25 border border-white/15 text-center">
            <div className="text-[10px] text-white/65 mb-1">Nhập mã PIN 4 số của bạn (mẫu: 1111, 2222, 3333)</div>
            <div className="flex items-center justify-center gap-3 py-1">
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center font-mono text-lg font-bold ${
                    pinInput[idx]
                      ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                      : 'bg-white/5 text-white/30 border-white/20'
                  }`}
                >
                  {pinInput[idx] ? '●' : '·'}
                </span>
              ))}
            </div>
          </div>

          {/* Keypad */}
          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Xóa', '0', '←'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  if (k === 'Xóa') setPinInput('');
                  else if (k === '←') setPinInput((p) => p.slice(0, -1));
                  else if (pinInput.length < 4) setPinInput((p) => p + k);
                }}
                className="h-12 rounded-xl bg-white/10 hover:bg-white/20 font-mono text-base font-bold transition-colors cursor-pointer"
              >
                {k}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => handleClockAction('in')}
              className="py-3 rounded-xl bg-[#C6A667] hover:bg-[#d4b67a] text-[#111111] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-4 h-4" /> VÀO CA (Clock-In)
            </button>
            <button
              type="button"
              onClick={() => handleClockAction('out')}
              className="py-3 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 border border-white/20 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> RA CA (Clock-Out)
            </button>
          </div>

          {statusMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-medium flex items-start gap-2 ${
                statusMsg.ok
                  ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-100'
                  : 'bg-red-500/20 border border-red-400/40 text-red-100'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>

        {/* Right: On-Shift Status + Staff Summary & Management */}
        <div className="lg:col-span-7 space-y-4">
          {/* Active On-Shift */}
          <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Đang Trong Ca ({activeLogs.length})
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={paper}
                  onChange={(e) => setPaper(e.target.value as ThermalPaperFormat)}
                  className="px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                >
                  <option value="a4">In A4</option>
                  <option value="k80">Nhiệt K80</option>
                  <option value="k58">Nhiệt K58</option>
                </select>
                <button
                  type="button"
                  onClick={handlePrintTimesheet}
                  className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> In bảng công
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              </div>
            </div>

            {activeLogs.length === 0 ? (
              <p className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 py-2">
                Hiện chưa có nhân viên nào bấm Vào Ca. Nhập PIN bên trái (vd: 1111) để thử chấm công ngay.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeLogs.map((l) => {
                  const mins = Math.max(0, Math.floor((nowTick - l.clockInTs) / 60000));
                  const hh = Math.floor(mins / 60);
                  const mm = mins % 60;
                  return (
                    <div
                      key={l.id}
                      className="p-3 rounded-xl bg-[#00552B]/8 dark:bg-[#00552B]/25 border border-[#00552B]/25 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#003D25] dark:text-[#E6C987]">{l.staffName}</div>
                        <div className="text-[11px] opacity-75">
                          {l.role} · Vào {new Date(l.clockInTs).toLocaleTimeString('vi-VN')}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-[#00552B] dark:text-[#6EE7A8] tabular-nums">
                        {hh}h{String(mm).padStart(2, '0')}m
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Staff Summary & Add Staff */}
          <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-2">
                <Users className="w-4 h-4" /> Danh Sách Nhân Sự &amp; Giờ Công Tạm Tính
              </h3>
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="w-40 px-2.5 py-1 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#202020]/10 dark:border-white/10 text-left opacity-65">
                    <th className="py-2 pr-2">Nhân viên</th>
                    <th className="py-2 pr-2">PIN</th>
                    <th className="py-2 pr-2 text-right">Lương/h</th>
                    <th className="py-2 pr-2 text-right">Giờ công</th>
                    <th className="py-2 text-right">Tạm tính</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                  {summaryByStaff.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-2">
                        <div className="font-bold">{s.name}</div>
                        <div className="text-[10px] opacity-65">{s.role}</div>
                      </td>
                      <td className="py-2 pr-2 font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{s.pin}</td>
                      <td className="py-2 pr-2 text-right font-mono tabular-nums">{formatDotNumber(s.hourlyRate)}đ</td>
                      <td className="py-2 pr-2 text-right font-mono tabular-nums">{s.totalHours.toFixed(2)}h</td>
                      <td className="py-2 text-right font-mono font-bold tabular-nums">{formatDotNumber(s.estPay)}đ</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleAddStaff} className="pt-2 border-t border-[#202020]/10 dark:border-white/10 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Tên nhân viên mới"
                className="col-span-2 sm:col-span-1 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <input
                type="text"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                placeholder="Vị trí (Barista)"
                className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="PIN 4 số"
                className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
              />
              <VndNumberInput
                value={newRate}
                onChangeValue={setNewRate}
                placeholder="Lương/giờ"
                className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-[#00552B] text-white font-bold inline-flex items-center justify-center gap-1 hover:bg-[#003D25] cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" /> Thêm NV
              </button>
            </form>
          </div>

          {/* Shift Tip Pool Transparent Splitter */}
          <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#C6A667]/35 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#003D25] dark:text-[#E6C987]">
                  Quỹ Tip Ca &amp; Chia Thưởng Barista Minh Bạch
                </h3>
                <p className="text-[11px] opacity-70">
                  Nhập tổng hũ tip trong ca để tự động chia theo giờ công thực tế hoặc chia đều toàn đội.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTipSplitMode('hours')}
                  className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                    tipSplitMode === 'hours'
                      ? 'bg-[#00552B] text-white'
                      : 'border border-[#202020]/15 dark:border-white/15'
                  }`}
                >
                  Theo giờ công
                </button>
                <button
                  type="button"
                  onClick={() => setTipSplitMode('equal')}
                  className={`px-2.5 py-1.5 rounded-lg font-bold cursor-pointer ${
                    tipSplitMode === 'equal'
                      ? 'bg-[#00552B] text-white'
                      : 'border border-[#202020]/15 dark:border-white/15'
                  }`}
                >
                  Chia đều
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-2 font-semibold">
                <span>Tổng hũ Tip (VNĐ):</span>
                <VndNumberInput
                  value={tipPoolVnd}
                  onChangeValue={setTipPoolVnd}
                  className="w-36 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  const grandTakeHome = summaryByStaff.reduce((s, r) => s + r.totalTakeHome, 0);
                  printThermalOrderReceipt({
                    format: paper,
                    shopName: shopName.trim() || 'ROAR COFFEE',
                    docTitle: 'PHIẾU CHIA TIP & LƯƠNG CA BARISTA',
                    metaLines: [
                      { label: 'Tổng quỹ Tip', value: `${formatDotNumber(tipPoolVnd)}đ` },
                      { label: 'Cách chia', value: tipSplitMode === 'hours' ? 'Theo giờ công' : 'Chia đều' },
                    ],
                    items: summaryByStaff.map((r) => ({
                      name: `${r.name} (${r.role})`,
                      qtyText: `Tip ${formatDotNumber(r.tipShare)}đ`,
                      totalText: `${formatDotNumber(r.totalTakeHome)}đ`,
                      note: `Lương ${formatDotNumber(r.estPay)}đ (${r.totalHours.toFixed(1)}h)`,
                    })),
                    totalLabel: 'TỔNG LƯƠNG + TIP',
                    totalValue: `${formatDotNumber(grandTakeHome)}đ`,
                    footerNote: 'ROAR F&B Suite · Minh Bạch Quỹ Tip Ca',
                  });
                }}
                className="px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold cursor-pointer"
              >
                In phiếu chia Tip + Lương
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              {summaryByStaff.map((s) => (
                <div
                  key={`tip-${s.id}`}
                  className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-1"
                >
                  <p className="font-bold text-[#202020] dark:text-[#F1EFEA] truncate">{s.name}</p>
                  <p className="font-mono text-[#00552B] dark:text-[#C6A667] font-bold tabular-nums">
                    + Tip: {formatDotNumber(s.tipShare)}đ
                  </p>
                  <p className="text-[11px] font-mono opacity-75 tabular-nums">
                    Tổng nhận: {formatDotNumber(s.totalTakeHome)}đ
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
