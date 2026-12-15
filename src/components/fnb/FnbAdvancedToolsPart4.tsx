import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  Flame,
  Percent,
  Plus,
  Printer,
  RotateCcw,
  Scissors,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PoweredByRoarFooter } from './FnbOpsToolsPart1';
import { printThermalFifoLabels, VndNumberInput } from './fnbPrintUtils';

function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// TOOL 9: MENU ENGINEERING MATRIX (STAR / PLOWHORSE / PUZZLE / DOG) (/ma-tran-menu)
// ============================================================================
const MENU_ENG_STORAGE_KEY = 'roar_fnb_menu_engineering_v1';

interface MenuEngItem {
  id: string;
  name: string;
  category: string;
  sold: number;
  price: number;
  cost: number;
}

type MenuQuadrant = 'star' | 'plowhorse' | 'puzzle' | 'dog';

const DEFAULT_MENU_ENG_ITEMS: MenuEngItem[] = [
  { id: 'm1', name: 'Cà phê Muối ROAR', category: 'Signature', sold: 620, price: 42000, cost: 10500 },
  { id: 'm2', name: 'Cà phê Sữa Đá Phin', category: 'Cà phê Việt', sold: 840, price: 32000, cost: 9200 },
  { id: 'm3', name: 'Bạc Xỉu 3 Tầng', category: 'Cà phê Việt', sold: 510, price: 36000, cost: 11200 },
  { id: 'm4', name: 'Cold Brew Cam Sả', category: 'Cold Brew', sold: 230, price: 52000, cost: 12800 },
  { id: 'm5', name: 'Latte Nóng / Đá', category: 'Espresso', sold: 390, price: 48000, cost: 15500 },
  { id: 'm6', name: 'Matcha Kem Cheese', category: 'Trà & Non-Coffee', sold: 145, price: 54000, cost: 17000 },
  { id: 'm7', name: 'Trà Đào Cam Sả', category: 'Trà trái cây', sold: 460, price: 40000, cost: 16200 },
  { id: 'm8', name: 'Sinh Tố Xoài Sữa Chua', category: 'Đá xay', sold: 85, price: 45000, cost: 22000 },
];

const QUADRANT_META: Record<
  MenuQuadrant,
  { label: string; short: string; badgeClass: string; dotColor: string; action: string }
> = {
  star: {
    label: 'Ngôi sao (Star)',
    short: 'Bán chạy · Lãi cao',
    badgeClass: 'text-[#00552B] dark:text-[#7CE0A3]',
    dotColor: '#00552B',
    action: 'Giữ chuẩn công thức, đưa lên vị trí nổi bật nhất menu & dùng làm món chủ lực kéo khách.',
  },
  plowhorse: {
    label: 'Ngựa thồ (Plowhorse)',
    short: 'Bán chạy · Lãi thấp',
    badgeClass: 'text-amber-700 dark:text-amber-300',
    dotColor: '#D97706',
    action: 'Tăng giá nhẹ 2–5K, tối ưu định lượng topping hoặc bán kèm bánh/hạt để kéo biên lãi.',
  },
  puzzle: {
    label: 'Ẩn số (Puzzle)',
    short: 'Bán ít · Lãi cao',
    badgeClass: 'text-sky-700 dark:text-sky-300',
    dotColor: '#0284C7',
    action: 'Đổi tên hấp dẫn hơn, thêm ảnh đẹp, đặt làm món gợi ý nhân viên upsell hoặc ghép combo.',
  },
  dog: {
    label: 'Cần tinh gọn (Dog)',
    short: 'Bán ít · Lãi thấp',
    badgeClass: 'text-rose-700 dark:text-rose-300',
    dotColor: '#E11D48',
    action: 'Cân nhắc loại khỏi menu để giảm tồn kho nguyên liệu ế và rút gọn thời gian pha chế.',
  },
};

export const MenuEngineeringMatrixTool: React.FC = () => {
  const { showToast, formatPrice } = useStore();
  const [cafeName, setCafeName] = useState('ROAR Partner Café');
  const [items, setItems] = useState<MenuEngItem[]>(() => {
    try {
      const raw = localStorage.getItem(MENU_ENG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.items) && parsed.items.length > 0) return parsed.items;
      }
    } catch {
      // ignore
    }
    return DEFAULT_MENU_ENG_ITEMS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(MENU_ENG_STORAGE_KEY, JSON.stringify({ cafeName, items }));
    } catch {
      // ignore
    }
  }, [cafeName, items]);

  const analysis = useMemo(() => {
    const totalSold = items.reduce((s, i) => s + Math.max(0, i.sold), 0);
    const totalRevenue = items.reduce((s, i) => s + Math.max(0, i.sold) * Math.max(0, i.price), 0);
    const totalProfit = items.reduce(
      (s, i) => s + Math.max(0, i.sold) * Math.max(0, i.price - i.cost),
      0
    );
    const avgUnitMargin = totalSold > 0 ? totalProfit / totalSold : 0;
    // Kasavana & Smith standard popularity threshold: 70% of equal share (100% / N)
    const popularityThresholdPct = items.length > 0 ? (100 / items.length) * 0.7 : 0;

    const rows = items.map((item) => {
      const unitMargin = item.price - item.cost;
      const foodCostPct = item.price > 0 ? (item.cost / item.price) * 100 : 0;
      const mixPct = totalSold > 0 ? (item.sold / totalSold) * 100 : 0;
      const itemProfit = item.sold * unitMargin;
      const highPop = mixPct >= popularityThresholdPct;
      const highProfit = unitMargin >= avgUnitMargin;
      const quadrant: MenuQuadrant =
        highPop && highProfit
          ? 'star'
          : highPop && !highProfit
            ? 'plowhorse'
            : !highPop && highProfit
              ? 'puzzle'
              : 'dog';
      return { ...item, unitMargin, foodCostPct, mixPct, itemProfit, quadrant };
    });

    const counts: Record<MenuQuadrant, number> = { star: 0, plowhorse: 0, puzzle: 0, dog: 0 };
    rows.forEach((r) => {
      counts[r.quadrant] += 1;
    });

    const maxMix = Math.max(popularityThresholdPct * 2, ...rows.map((r) => r.mixPct), 15);
    const maxMargin = Math.max(avgUnitMargin * 1.8, ...rows.map((r) => r.unitMargin), 30000);

    return {
      totalSold,
      totalRevenue,
      totalProfit,
      avgUnitMargin,
      popularityThresholdPct,
      rows,
      counts,
      maxMix,
      maxMargin,
    };
  }, [items]);

  const updateItem = (id: string, patch: Partial<MenuEngItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        name: 'Món mới',
        category: 'Khác',
        sold: 150,
        price: 45000,
        cost: 14000,
      },
    ]);
  };

  const handleExportCsv = () => {
    downloadCsv('roar-menu-engineering.csv', [
      ['Món', 'Nhóm', 'SL Bán/Tháng', 'Giá bán', 'Giá vốn (COGS)', 'Lãi gộp/ly', '% Cost', 'Tỷ trọng bán %', 'Phân loại', 'Hành động đề xuất'],
      ...analysis.rows.map((r) => [
        r.name,
        r.category,
        r.sold,
        r.price,
        r.cost,
        r.unitMargin,
        `${r.foodCostPct.toFixed(1)}%`,
        `${r.mixPct.toFixed(1)}%`,
        QUADRANT_META[r.quadrant].label,
        QUADRANT_META[r.quadrant].action,
      ]),
    ]);
    showToast('Đã xuất file CSV Ma trận Tối ưu Menu!');
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#00552B] dark:text-[#C6A667]">
              Kasavana &amp; Smith Menu Engineering
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-white">
              Ma Trận Tối Ưu Thực Đơn (4 Góc Phần Tư)
            </h2>
            <p className="text-xs sm:text-sm text-[#202020]/65 dark:text-white/65 max-w-2xl">
              Nhập số ly bán ra theo tháng, giá bán và giá vốn (COGS) từng món để biết chính xác món nào là{' '}
              <strong>Ngôi sao</strong> cần đẩy mạnh, món nào cần tăng giá và món nào nên cắt bỏ.
            </p>
          </div>
          <div className="print:hidden flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00552B]/5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Xuất CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#004422] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> In Báo Cáo PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setItems(DEFAULT_MENU_ENG_ITEMS);
                showToast('Đã khôi phục menu mẫu.');
              }}
              className="px-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1 hover:bg-[#202020]/5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Mẫu
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-3.5">
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Tổng sản lượng / tháng</p>
            <p className="text-lg sm:text-xl font-bold tabular-nums text-[#202020] dark:text-white mt-0.5">
              {analysis.totalSold.toLocaleString('vi-VN')} ly
            </p>
            <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-0.5 tabular-nums">
              Ngưỡng bán chạy: ≥ {analysis.popularityThresholdPct.toFixed(1)}%
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-3.5">
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Lãi gộp trung bình / ly</p>
            <p className="text-lg sm:text-xl font-bold tabular-nums text-[#00552B] dark:text-[#7CE0A3] mt-0.5">
              {formatPrice(Math.round(analysis.avgUnitMargin))}
            </p>
            <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-0.5 tabular-nums">
              Tổng lãi gộp: {formatPrice(analysis.totalProfit)}
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-3.5">
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Ngôi sao &amp; Ẩn số (Lãi cao)</p>
            <p className="text-lg sm:text-xl font-bold tabular-nums text-[#00552B] dark:text-[#EAD092] mt-0.5">
              {analysis.counts.star} Star · {analysis.counts.puzzle} Puzzle
            </p>
            <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-0.5">
              Cần giữ vị trí VIP &amp; đẩy upsell
            </p>
          </div>
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1813] border border-[#202020]/8 dark:border-white/8 p-3.5">
            <p className="text-[11px] text-[#202020]/60 dark:text-white/60">Ngựa thồ &amp; Cần tinh gọn</p>
            <p className="text-lg sm:text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300 mt-0.5">
              {analysis.counts.plowhorse} Plow · {analysis.counts.dog} Dog
            </p>
            <p className="text-[11px] text-[#202020]/55 dark:text-white/55 mt-0.5">
              Cần chỉnh giá/cost hoặc loại bớt
            </p>
          </div>
        </div>

        {/* Visual 4-Quadrant Scatter Chart + Legend */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FCFBF8] dark:bg-[#0E1713] p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#202020] dark:text-white">
                Biểu Đồ 4 Góc Phần Tư — {cafeName}
              </span>
              <span className="text-[11px] text-[#202020]/55 dark:text-white/55">
                Trục ngang: Lãi gộp/ly · Trục dọc: Tỷ trọng bán (%)
              </span>
            </div>
            <svg viewBox="0 0 540 300" className="w-full h-auto select-none">
              {/* Background Quadrant Tints */}
              {(() => {
                const padL = 46;
                const padR = 16;
                const padT = 18;
                const padB = 34;
                const w = 540 - padL - padR;
                const h = 300 - padT - padB;
                const splitX = padL + (analysis.avgUnitMargin / analysis.maxMargin) * w;
                const splitY = padT + h - (analysis.popularityThresholdPct / analysis.maxMix) * h;

                return (
                  <>
                    {/* Top-Left: Plowhorse */}
                    <rect x={padL} y={padT} width={Math.max(0, splitX - padL)} height={Math.max(0, splitY - padT)} fill="#D97706" fillOpacity="0.07" />
                    {/* Top-Right: Star */}
                    <rect x={splitX} y={padT} width={Math.max(0, padL + w - splitX)} height={Math.max(0, splitY - padT)} fill="#00552B" fillOpacity="0.09" />
                    {/* Bottom-Left: Dog */}
                    <rect x={padL} y={splitY} width={Math.max(0, splitX - padL)} height={Math.max(0, padT + h - splitY)} fill="#E11D48" fillOpacity="0.06" />
                    {/* Bottom-Right: Puzzle */}
                    <rect x={splitX} y={splitY} width={Math.max(0, padL + w - splitX)} height={Math.max(0, padT + h - splitY)} fill="#0284C7" fillOpacity="0.07" />

                    {/* Border & Threshold Lines */}
                    <rect x={padL} y={padT} width={w} height={h} fill="none" stroke="currentColor" strokeOpacity="0.18" />
                    <line x1={splitX} y1={padT} x2={splitX} y2={padT + h} stroke="#C6A667" strokeWidth="1.5" strokeDasharray="4 4" />
                    <line x1={padL} y1={splitY} x2={padL + w} y2={splitY} stroke="#C6A667" strokeWidth="1.5" strokeDasharray="4 4" />

                    {/* Quadrant Labels */}
                    <text x={padL + 8} y={padT + 14} fontSize="10" fontWeight="700" fill="#B45309">NGỰA THỒ (Bán chạy · Lãi thấp)</text>
                    <text x={padL + w - 8} y={padT + 14} fontSize="10" fontWeight="700" fill="#00552B" textAnchor="end">NGÔI SAO (Bán chạy · Lãi cao)</text>
                    <text x={padL + 8} y={padT + h - 8} fontSize="10" fontWeight="700" fill="#BE123C">CẦN TINH GỌN (Bán ít · Lãi thấp)</text>
                    <text x={padL + w - 8} y={padT + h - 8} fontSize="10" fontWeight="700" fill="#0369A1" textAnchor="end">ẨN SỐ (Bán ít · Lãi cao)</text>

                    {/* Axis Titles */}
                    <text x={padL + w / 2} y={292} fontSize="10" fill="currentColor" fillOpacity="0.6" textAnchor="middle">
                      Lãi gộp mỗi ly (TB: {Math.round(analysis.avgUnitMargin / 1000)}K) →
                    </text>
                    <text x={14} y={padT + h / 2} fontSize="10" fill="currentColor" fillOpacity="0.6" textAnchor="middle" transform={`rotate(-90 14 ${padT + h / 2})`}>
                      Tỷ trọng bán (%) →
                    </text>

                    {/* Data Points */}
                    {analysis.rows.map((r, idx) => {
                      const cx = Math.min(padL + w - 10, Math.max(padL + 10, padL + (Math.max(0, r.unitMargin) / analysis.maxMargin) * w));
                      const cy = Math.min(padT + h - 10, Math.max(padT + 10, padT + h - (r.mixPct / analysis.maxMix) * h));
                      const meta = QUADRANT_META[r.quadrant];
                      return (
                        <g key={r.id}>
                          <circle cx={cx} cy={cy} r={8} fill={meta.dotColor} fillOpacity="0.88" stroke="#FFFFFF" strokeWidth="1.5" />
                          <text x={cx} y={cy + 3.5} fontSize="9" fontWeight="700" fill="#FFFFFF" textAnchor="middle">
                            {idx + 1}
                          </text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
          </div>

          {/* 4-Quadrant Action Playbook */}
          <div className="lg:col-span-5 space-y-2.5">
            <div className="print:hidden">
              <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">
                Tên quán hiển thị trên báo cáo
              </label>
              <input
                type="text"
                value={cafeName}
                onChange={(e) => setCafeName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] text-xs font-medium"
              />
            </div>
            {(['star', 'plowhorse', 'puzzle', 'dog'] as MenuQuadrant[]).map((q) => {
              const meta = QUADRANT_META[q];
              const list = analysis.rows.filter((r) => r.quadrant === q);
              return (
                <div
                  key={q}
                  className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3 bg-[#FCFBF8] dark:bg-[#0E1813]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold ${meta.badgeClass}`}>{meta.label}</span>
                    <span className="text-[11px] font-mono tabular-nums text-[#202020]/55 dark:text-white/55">
                      {list.length} món
                    </span>
                  </div>
                  <p className="text-[11px] text-[#202020]/70 dark:text-white/70 mt-1">{meta.action}</p>
                  {list.length > 0 && (
                    <p className="text-[11px] font-semibold text-[#202020] dark:text-white mt-1.5">
                      {list.map((x) => x.name).join(' · ')}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Editable Menu Data Table */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#202020] dark:text-white">
              Bảng Dữ Liệu Từng Món ({items.length})
            </h3>
            <button
              type="button"
              onClick={addItem}
              className="print:hidden px-3 py-1.5 rounded-lg bg-[#00552B]/10 text-[#00552B] dark:bg-[#C6A667]/15 dark:text-[#EAD092] text-xs font-semibold inline-flex items-center gap-1 hover:opacity-85 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm món
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-[#202020]/10 dark:border-white/10">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F8F5EF] dark:bg-[#0E1813] border-b border-[#202020]/10 dark:border-white/10 text-left text-[11px] text-[#202020]/65 dark:text-white/65">
                  <th className="p-2.5">#</th>
                  <th className="p-2.5">Tên món</th>
                  <th className="p-2.5 text-right">Bán / tháng</th>
                  <th className="p-2.5 text-right">Giá bán (đ)</th>
                  <th className="p-2.5 text-right">Giá vốn (đ)</th>
                  <th className="p-2.5 text-right">Lãi / ly</th>
                  <th className="p-2.5 text-right">% Cost</th>
                  <th className="p-2.5">Phân loại</th>
                  <th className="p-2.5 print:hidden" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                {analysis.rows.map((r, idx) => {
                  const meta = QUADRANT_META[r.quadrant];
                  return (
                    <tr key={r.id}>
                      <td className="p-2.5 font-mono font-bold text-[#202020]/55 dark:text-white/55">{idx + 1}</td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={r.name}
                          onChange={(e) => updateItem(r.id, { name: e.target.value })}
                          className="w-full min-w-[140px] px-2 py-1 rounded border border-transparent hover:border-[#202020]/15 focus:border-[#00552B] bg-transparent font-semibold"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <VndNumberInput
                          value={r.sold}
                          onChangeValue={(next) => updateItem(r.id, { sold: next })}
                          className="w-20 text-right px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <VndNumberInput
                          value={r.price}
                          onChangeValue={(next) => updateItem(r.id, { price: next })}
                          className="w-24 text-right px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-2 text-right">
                        <VndNumberInput
                          value={r.cost}
                          onChangeValue={(next) => updateItem(r.id, { cost: next })}
                          className="w-24 text-right px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-2.5 text-right font-mono tabular-nums font-bold text-[#00552B] dark:text-[#7CE0A3]">
                        {formatPrice(r.unitMargin)}
                      </td>
                      <td className="p-2.5 text-right font-mono tabular-nums">
                        <span className={r.foodCostPct > 35 ? 'text-rose-600 font-bold' : ''}>
                          {r.foodCostPct.toFixed(1)}%
                        </span>
                      </td>
                      <td className="p-2.5">
                        <div className={`font-bold ${meta.badgeClass}`}>{meta.label}</div>
                        <div className="text-[10px] text-[#202020]/55 dark:text-white/55">{r.mixPct.toFixed(1)}% tổng ly</div>
                      </td>
                      <td className="p-2 text-right print:hidden">
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((x) => x.id !== r.id))}
                          className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          aria-label="Xóa món"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <PoweredByRoarFooter />
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 10: FIFO & SHELF-LIFE BAR LABEL PRINTER (/tem-han-dung-quay-bar)
// ============================================================================
const FIFO_STORAGE_KEY = 'roar_fnb_fifo_labels_v1';

interface ShelfLifePreset {
  id: string;
  name: string;
  storage: string;
  hours: number;
}

const SHELF_LIFE_PRESETS: ShelfLifePreset[] = [
  { id: 'fresh_milk', name: 'Sữa tươi thanh trùng mở hộp', storage: 'Tủ mát 2–4°C', hours: 72 },
  { id: 'condensed_milk', name: 'Sữa đặc đã khui bình', storage: 'Tủ mát 2–4°C', hours: 168 },
  { id: 'cold_brew', name: 'Cold Brew cốt ủ lạnh', storage: 'Tủ mát 2–4°C', hours: 72 },
  { id: 'salted_cream', name: 'Kem muối đánh sẵn', storage: 'Tủ mát 2–4°C', hours: 24 },
  { id: 'brewed_tea', name: 'Cốt trà ủ nóng / lạnh', storage: 'Bình giữ nhiệt / Mát', hours: 12 },
  { id: 'whipping', name: 'Whipping Cream đã mở', storage: 'Tủ mát 2–4°C', hours: 48 },
  { id: 'roast_beans', name: 'Hạt cà phê mở túi / phễu xay', storage: 'Kín khí · Thoáng mát', hours: 336 },
  { id: 'syrup', name: 'Syrup / Sốt mở nắp', storage: 'Nhiệt độ phòng / Mát', hours: 720 },
  { id: 'fruit_jam', name: 'Mứt trái cây / Đào ngâm', storage: 'Tủ mát 2–4°C', hours: 168 },
];

interface FifoLabelItem {
  id: string;
  itemName: string;
  storage: string;
  openedAt: string; // ISO local datetime-local string
  shelfHours: number;
  staff: string;
  copies: number;
  note: string;
}

function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatShortDt(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export const FifoShelfLifeLabelTool: React.FC = () => {
  const { showToast } = useStore();
  const [cafeName, setCafeName] = useState('ROAR Partner Bar');
  const [staffDefault, setStaffDefault] = useState('Barista Ca Sáng');
  const [labels, setLabels] = useState<FifoLabelItem[]>(() => {
    try {
      const raw = localStorage.getItem(FIFO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    const now = toLocalDateTimeInput(new Date());
    return [
      { id: 'f1', itemName: 'Sữa tươi thanh trùng mở hộp', storage: 'Tủ mát 2–4°C', openedAt: now, shelfHours: 72, staff: 'Ca Sáng', copies: 2, note: 'Kiểm tra mùi trước khi đánh foam' },
      { id: 'f2', itemName: 'Kem muối đánh sẵn', storage: 'Tủ mát 2–4°C', openedAt: now, shelfHours: 24, staff: 'Ca Sáng', copies: 2, note: 'Đậy nắp kín sau mỗi lần múc' },
      { id: 'f3', itemName: 'Cold Brew cốt ủ lạnh', storage: 'Tủ mát 2–4°C', openedAt: now, shelfHours: 72, staff: 'Ca Sáng', copies: 2, note: 'Tỷ lệ ủ 1:8 ROAR Arabica Cầu Đất' },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(FIFO_STORAGE_KEY, JSON.stringify(labels));
    } catch {
      // ignore
    }
  }, [labels]);

  const addFromPreset = (preset: ShelfLifePreset) => {
    setLabels((prev) => [
      {
        id: `fifo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemName: preset.name,
        storage: preset.storage,
        openedAt: toLocalDateTimeInput(new Date()),
        shelfHours: preset.hours,
        staff: staffDefault,
        copies: 1,
        note: '',
      },
      ...prev,
    ]);
    showToast(`Đã thêm tem "${preset.name}" vào danh sách in.`);
  };

  const expandedPrintLabels = useMemo(() => {
    const out: Array<FifoLabelItem & { copyIdx: number; expiryDate: Date; hoursLeft: number }> = [];
    const nowMs = Date.now();
    labels.forEach((lbl) => {
      const startMs = new Date(lbl.openedAt).getTime() || nowMs;
      const expiryMs = startMs + Math.max(1, lbl.shelfHours) * 3600 * 1000;
      const hoursLeft = (expiryMs - nowMs) / (3600 * 1000);
      const count = Math.min(12, Math.max(1, lbl.copies || 1));
      for (let i = 0; i < count; i += 1) {
        out.push({ ...lbl, copyIdx: i + 1, expiryDate: new Date(expiryMs), hoursLeft });
      }
    });
    return out;
  }, [labels]);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#00552B] dark:text-[#C6A667]">
              ATTP · HACCP Bar Control
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-white">
              Trình Tạo Tem Hạn Dùng Quầy Bar &amp; Kiểm Soát FIFO
            </h2>
            <p className="text-xs sm:text-sm text-[#202020]/65 dark:text-white/65 max-w-2xl">
              Bấm chọn nhanh nguyên liệu chuẩn quầy bar để tự tính giờ hết hạn chính xác, theo dõi lô sắp quá hạn
              và in ngay trang tem nhãn A4 cắt dán lên bình/hộp.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                printThermalFifoLabels({
                  format: 'a4',
                  cafeName,
                  labels: expandedPrintLabels.map((lbl) => ({
                    itemName: lbl.itemName,
                    storage: lbl.storage,
                    openedText: formatShortDt(new Date(lbl.openedAt)),
                    expiryText: formatShortDt(lbl.expiryDate),
                    staff: lbl.staff,
                  })),
                })
              }
              className="px-3.5 py-2 rounded-xl bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#004422] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> In Khổ A4 ({expandedPrintLabels.length} tem)
            </button>
            <button
              type="button"
              onClick={() =>
                printThermalFifoLabels({
                  format: 'label50x30',
                  cafeName,
                  labels: expandedPrintLabels.map((lbl) => ({
                    itemName: lbl.itemName,
                    storage: lbl.storage,
                    openedText: formatShortDt(new Date(lbl.openedAt)),
                    expiryText: formatShortDt(lbl.expiryDate),
                    staff: lbl.staff,
                  })),
                })
              }
              className="px-3.5 py-2 rounded-xl border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#EAD092] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#00552B]/5 cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" /> In Máy Tem Nhiệt 50×30mm
            </button>
          </div>
        </div>

        {/* Quick Bar Presets */}
        <div className="print:hidden space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">
                Tên quán / Quầy bar
              </label>
              <input
                type="text"
                value={cafeName}
                onChange={(e) => setCafeName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] text-xs font-medium"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-1">
                Nhân sự mở nắp mặc định
              </label>
              <input
                type="text"
                value={staffDefault}
                onChange={(e) => setStaffDefault(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1813] text-xs font-medium"
              />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-[#202020]/65 dark:text-white/65 mb-2">
              Thêm nhanh nguyên liệu quầy bar chuẩn ATTP:
            </p>
            <div className="flex flex-wrap gap-2">
              {SHELF_LIFE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addFromPreset(p)}
                  className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1813] text-xs font-medium hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors cursor-pointer"
                >
                  + {p.name} ({p.hours >= 24 ? `${Math.round(p.hours / 24)} ngày` : `${p.hours}h`})
                </button>
              ))}
            </div>
          </div>

          {/* Editable Queue */}
          <div className="space-y-2.5">
            {labels.map((lbl) => {
              const exp = new Date((new Date(lbl.openedAt).getTime() || Date.now()) + lbl.shelfHours * 3600000);
              const hoursLeft = (exp.getTime() - Date.now()) / 3600000;
              return (
                <div
                  key={lbl.id}
                  className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3 bg-[#FCFBF8] dark:bg-[#0E1813] grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="md:col-span-3">
                    <input
                      type="text"
                      value={lbl.itemName}
                      onChange={(e) =>
                        setLabels((prev) => prev.map((x) => (x.id === lbl.id ? { ...x, itemName: e.target.value } : x)))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-bold"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <input
                      type="datetime-local"
                      value={lbl.openedAt}
                      onChange={(e) =>
                        setLabels((prev) => prev.map((x) => (x.id === lbl.id ? { ...x, openedAt: e.target.value } : x)))
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      value={lbl.shelfHours}
                      onChange={(e) =>
                        setLabels((prev) =>
                          prev.map((x) => (x.id === lbl.id ? { ...x, shelfHours: Math.max(1, Number(e.target.value) || 1) } : x))
                        )
                      }
                      className="w-16 px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono text-right"
                    />
                    <span className="text-[11px] text-[#202020]/60 dark:text-white/60">giờ</span>
                  </div>
                  <div className="md:col-span-2 flex items-center gap-1.5">
                    <span className="text-[11px] text-[#202020]/60 dark:text-white/60">SL tem:</span>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={lbl.copies}
                      onChange={(e) =>
                        setLabels((prev) =>
                          prev.map((x) => (x.id === lbl.id ? { ...x, copies: Math.min(12, Math.max(1, Number(e.target.value) || 1)) } : x))
                        )
                      }
                      className="w-14 px-2 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono text-right"
                    />
                  </div>
                  <div className="md:col-span-2 flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-semibold ${
                        hoursLeft <= 0
                          ? 'text-rose-600'
                          : hoursLeft <= 6
                            ? 'text-amber-600'
                            : 'text-[#00552B] dark:text-[#7CE0A3]'
                      }`}
                    >
                      {hoursLeft <= 0 ? 'Đã hết hạn' : hoursLeft <= 6 ? `Còn ${Math.ceil(hoursLeft)}h` : 'An toàn'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLabels((prev) => prev.filter((x) => x.id !== lbl.id))}
                      className="p-1.5 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Printable Cut-Sheet Preview */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#202020]/65 dark:text-white/65">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#202020] dark:text-white">
              <Scissors className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              Bản Xem Trước Trang Tem Cắt Dán Quầy Bar (FIFO)
            </span>
            <span>Cắt theo đường nét đứt · Dán trực tiếp lên bình/hộp</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {expandedPrintLabels.map((lbl) => (
              <div
                key={`${lbl.id}-${lbl.copyIdx}`}
                className="rounded-xl border-2 border-dashed border-[#00552B]/40 dark:border-[#C6A667]/40 bg-[#FFFDF9] text-[#202020] p-3.5 space-y-2 break-inside-avoid"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#202020]/10 pb-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <img src="/favicon.svg" alt="ROAR" className="w-4 h-4 rounded-xs shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#00552B] truncate">
                      {cafeName}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-[#7A6234]">FIFO · ATTP</span>
                </div>
                <div>
                  <p className="text-sm font-extrabold leading-snug text-[#111111]">{lbl.itemName}</p>
                  <p className="text-[11px] text-[#202020]/65 mt-0.5">{lbl.storage}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                  <div className="rounded-lg bg-[#F5F1E8] p-2">
                    <div className="text-[9px] uppercase tracking-wider text-[#202020]/55 font-semibold">Mở nắp / Pha lúc</div>
                    <div className="font-mono font-bold text-[#202020] mt-0.5">
                      {formatShortDt(new Date(lbl.openedAt))}
                    </div>
                  </div>
                  <div className="rounded-lg bg-rose-50 border border-rose-200 p-2">
                    <div className="text-[9px] uppercase tracking-wider text-rose-700 font-bold">Hạn dùng (Hủy sau)</div>
                    <div className="font-mono font-extrabold text-rose-700 mt-0.5">
                      {formatShortDt(lbl.expiryDate)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#202020]/60 pt-1 border-t border-[#202020]/8">
                  <span>NV: <strong className="text-[#202020]">{lbl.staff}</strong></span>
                  <span className="font-semibold text-[#00552B]">ROAR COFFEE®</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <PoweredByRoarFooter />
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 11: PROMO, HAPPY HOUR & COMBO UPSELL SIMULATOR (/mo-phong-khuyen-mai)
// ============================================================================
interface PromoPreset {
  id: string;
  label: string;
  mode: 'percent' | 'bogo' | 'fixed_off' | 'bundle';
  regularPrice: number;
  unitCost: number;
  discountPct: number;
  fixedOff: number;
  bundleExtraCost: number;
  bundlePrice: number;
}

const PROMO_PRESETS: PromoPreset[] = [
  {
    id: 'happy_hour_20',
    label: 'Giờ vàng 14h–17h (Giảm 20%)',
    mode: 'percent',
    regularPrice: 45000,
    unitCost: 13500,
    discountPct: 20,
    fixedOff: 0,
    bundleExtraCost: 0,
    bundlePrice: 45000,
  },
  {
    id: 'bogo',
    label: 'Mua 1 Tặng 1 (BOGO)',
    mode: 'bogo',
    regularPrice: 45000,
    unitCost: 13500,
    discountPct: 50,
    fixedOff: 0,
    bundleExtraCost: 0,
    bundlePrice: 45000,
  },
  {
    id: 'combo_morning',
    label: 'Combo Cà phê + Bánh/Hạt ROAR',
    mode: 'bundle',
    regularPrice: 45000,
    unitCost: 13500,
    discountPct: 0,
    fixedOff: 0,
    bundleExtraCost: 16000,
    bundlePrice: 69000,
  },
  {
    id: 'voucher_10k',
    label: 'Tặng Voucher Giảm 10K / Ly',
    mode: 'fixed_off',
    regularPrice: 45000,
    unitCost: 13500,
    discountPct: 0,
    fixedOff: 10000,
    bundleExtraCost: 0,
    bundlePrice: 45000,
  },
];

export const PromoHappyHourSimulatorTool: React.FC = () => {
  const { formatPrice } = useStore();
  const [mode, setMode] = useState<'percent' | 'bogo' | 'fixed_off' | 'bundle'>('percent');
  const [regularPrice, setRegularPrice] = useState(45000);
  const [unitCost, setUnitCost] = useState(13500);
  const [baselineOrdersPerDay, setBaselineOrdersPerDay] = useState(40);
  const [discountPct, setDiscountPct] = useState(20);
  const [fixedOff, setFixedOff] = useState(10000);
  const [bundlePrice, setBundlePrice] = useState(69000);
  const [bundleExtraCost, setBundleExtraCost] = useState(16000);
  const [adCostPerDay, setAdCostPerDay] = useState(150000);

  const applyPreset = (p: PromoPreset) => {
    setMode(p.mode);
    setRegularPrice(p.regularPrice);
    setUnitCost(p.unitCost);
    setDiscountPct(p.discountPct);
    setFixedOff(p.fixedOff);
    setBundlePrice(p.bundlePrice);
    setBundleExtraCost(p.bundleExtraCost);
  };

  const sim = useMemo(() => {
    const baseMargin = regularPrice - unitCost;
    const baseDailyProfit = baseMargin * baselineOrdersPerDay;

    let promoPrice = regularPrice;
    let promoCost = unitCost;

    if (mode === 'percent') {
      promoPrice = Math.round(regularPrice * (1 - discountPct / 100));
    } else if (mode === 'bogo') {
      // 1 paid price gives 2 cups
      promoPrice = regularPrice;
      promoCost = unitCost * 2;
    } else if (mode === 'fixed_off') {
      promoPrice = Math.max(0, regularPrice - fixedOff);
    } else if (mode === 'bundle') {
      promoPrice = bundlePrice;
      promoCost = unitCost + bundleExtraCost;
    }

    const promoMargin = promoPrice - promoCost;
    const isLosingPerOrder = promoMargin <= 0;
    const targetProfit = baseDailyProfit + adCostPerDay;
    const requiredOrders = isLosingPerOrder ? Infinity : Math.ceil(targetProfit / promoMargin);
    const extraOrdersNeeded = isLosingPerOrder ? Infinity : Math.max(0, requiredOrders - baselineOrdersPerDay);
    const liftPctNeeded =
      isLosingPerOrder || baselineOrdersPerDay <= 0
        ? Infinity
        : ((requiredOrders - baselineOrdersPerDay) / baselineOrdersPerDay) * 100;

    const scenarios = [20, 40, 60, 100].map((lift) => {
      const orders = Math.round(baselineOrdersPerDay * (1 + lift / 100));
      const netProfit = orders * promoMargin - adCostPerDay;
      const delta = netProfit - baseDailyProfit;
      return { lift, orders, netProfit, delta };
    });

    return {
      baseMargin,
      baseDailyProfit,
      promoPrice,
      promoCost,
      promoMargin,
      isLosingPerOrder,
      requiredOrders,
      extraOrdersNeeded,
      liftPctNeeded,
      scenarios,
    };
  }, [mode, regularPrice, unitCost, baselineOrdersPerDay, discountPct, fixedOff, bundlePrice, bundleExtraCost, adCostPerDay]);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#00552B] dark:text-[#C6A667]">
              Promo Profit Protection
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-white">
              Mô Phỏng Lãi/Lỗ Khuyến Mãi &amp; Combo Giờ Vàng
            </h2>
            <p className="text-xs sm:text-sm text-[#202020]/65 dark:text-white/65 max-w-2xl">
              Kiểm tra trước khi chạy Mua 1 Tặng 1, Giảm % giờ vàng hay Combo Upsell: biết ngay phải tăng thêm
              bao nhiêu đơn mỗi ngày để lợi nhuận ròng thực sự tăng thay vì càng bán càng lỗ.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="print:hidden px-3.5 py-2 rounded-xl bg-[#00552B] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#004422] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> In Bảng Mô Phỏng
          </button>
        </div>

        {/* Preset Strip */}
        <div className="print:hidden flex flex-wrap gap-2">
          {PROMO_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                mode === p.mode
                  ? 'bg-[#00552B] text-white border-[#00552B]'
                  : 'bg-[#F8F5EF] dark:bg-[#0E1813] border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Inputs */}
          <div className="lg:col-span-5 space-y-3 rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 bg-[#FCFBF8] dark:bg-[#0E1813]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              Thông Số Chương Trình
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#202020]/65 dark:text-white/65 mb-1">Giá bán gốc (đ)</label>
                <VndNumberInput
                  value={regularPrice}
                  onChangeValue={setRegularPrice}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono tabular-nums text-right"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#202020]/65 dark:text-white/65 mb-1">Giá vốn 1 ly (đ)</label>
                <VndNumberInput
                  value={unitCost}
                  onChangeValue={setUnitCost}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono tabular-nums text-right"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#202020]/65 dark:text-white/65 mb-1">Số đơn gốc / ngày</label>
                <VndNumberInput
                  min={1}
                  value={baselineOrdersPerDay}
                  onChangeValue={setBaselineOrdersPerDay}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono tabular-nums text-right"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#202020]/65 dark:text-white/65 mb-1">Chi phí Ads / ngày (đ)</label>
                <VndNumberInput
                  value={adCostPerDay}
                  onChangeValue={setAdCostPerDay}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono tabular-nums text-right"
                />
              </div>
            </div>

            {mode === 'percent' && (
              <div>
                <label className="flex justify-between text-[11px] font-semibold mb-1">
                  <span>Mức giảm giá (%)</span>
                  <span className="font-mono text-[#00552B] dark:text-[#C6A667]">{discountPct}%</span>
                </label>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={5}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
            )}

            {mode === 'fixed_off' && (
              <div>
                <label className="block text-[11px] text-[#202020]/65 dark:text-white/65 mb-1">Giảm trực tiếp (đ/đơn)</label>
                <VndNumberInput
                  value={fixedOff}
                  onChangeValue={setFixedOff}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono tabular-nums text-right"
                />
              </div>
            )}

            {mode === 'bundle' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#202020]/65 dark:text-white/65 mb-1">Giá bán Combo (đ)</label>
                  <VndNumberInput
                    value={bundlePrice}
                    onChangeValue={setBundlePrice}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono tabular-nums text-right"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#202020]/65 dark:text-white/65 mb-1">Cost món tặng kèm (đ)</label>
                  <VndNumberInput
                    value={bundleExtraCost}
                    onChangeValue={setBundleExtraCost}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-mono tabular-nums text-right"
                  />
                </div>
              </div>
            )}

            {mode === 'bogo' && (
              <p className="text-xs text-[#202020]/70 dark:text-white/70 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 rounded-lg p-2.5">
                <strong>Mua 1 Tặng 1:</strong> Khách trả {formatPrice(regularPrice)} nhận 2 ly → tổng giá vốn 1 đơn là{' '}
                <strong>{formatPrice(unitCost * 2)}</strong>.
              </p>
            )}
          </div>

          {/* Verdict & Scenarios */}
          <div className="lg:col-span-7 space-y-4">
            <div
              className={`rounded-xl border p-4 ${
                sim.isLosingPerOrder
                  ? 'bg-rose-50 dark:bg-rose-950/25 border-rose-200 dark:border-rose-800/40'
                  : sim.liftPctNeeded > 80
                    ? 'bg-amber-50 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/40'
                    : 'bg-[#00552B]/6 dark:bg-[#00552B]/20 border-[#00552B]/25'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {sim.isLosingPerOrder || sim.liftPctNeeded > 80 ? (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-[#00552B] dark:text-[#7CE0A3] shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#202020] dark:text-white">
                    {sim.isLosingPerOrder
                      ? 'Cảnh báo đỏ: Lãi gộp mỗi đơn đang âm — càng bán càng lỗ!'
                      : sim.liftPctNeeded <= 0
                        ? 'Kèo cực ngon: Lãi mỗi đơn cao hơn giá gốc — bán bằng số đơn cũ đã lãi thêm!'
                        : `Cần tăng thêm +${Math.ceil(sim.liftPctNeeded)}% sản lượng (+${sim.extraOrdersNeeded} đơn/ngày) để hòa lãi cũ`}
                  </p>
                  <p className="text-xs text-[#202020]/70 dark:text-white/70 tabular-nums">
                    Lãi gộp gốc: <strong>{formatPrice(sim.baseMargin)}/đơn</strong> → Khi chạy Promo:{' '}
                    <strong>{formatPrice(sim.promoMargin)}/đơn</strong> (Đạt {sim.requiredOrders === Infinity ? '∞' : sim.requiredOrders} đơn/ngày để bù chiết khấu + Ads).
                  </p>
                </div>
              </div>
            </div>

            {/* Sensitivity Table */}
            <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F8F5EF] dark:bg-[#0E1813] border-b border-[#202020]/10 dark:border-white/10 text-left text-[11px] text-[#202020]/65 dark:text-white/65">
                    <th className="p-3">Kịch bản tăng khách</th>
                    <th className="p-3 text-right">Tổng đơn / ngày</th>
                    <th className="p-3 text-right">Lãi ròng Promo / ngày</th>
                    <th className="p-3 text-right">Chênh lệch so với ngày thường</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                  {sim.scenarios.map((s) => (
                    <tr key={s.lift}>
                      <td className="p-3 font-semibold">Khách tăng +{s.lift}%</td>
                      <td className="p-3 text-right font-mono tabular-nums">{s.orders} đơn</td>
                      <td className="p-3 text-right font-mono tabular-nums font-bold">
                        {formatPrice(s.netProfit)}
                      </td>
                      <td
                        className={`p-3 text-right font-mono tabular-nums font-bold ${
                          s.delta >= 0 ? 'text-[#00552B] dark:text-[#7CE0A3]' : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {s.delta >= 0 ? '+' : ''}
                        {formatPrice(s.delta)} / ngày
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <PoweredByRoarFooter />
      </div>
    </div>
  );
};
