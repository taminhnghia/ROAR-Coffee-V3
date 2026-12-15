import React, { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Copy, TrendingDown, TrendingUp } from 'lucide-react';

interface SocialFlowProfitRoasSimulatorProps {
  products: any[];
  promotions?: any[];
  showToast: (msg: string) => void;
}

const CHANNEL_PRESETS = [
  { id: 'website', label: 'Website ROAR (0%)', platformFeePct: 0, paymentFeePct: 1.5, defaultCpa: 32000 },
  { id: 'shopee', label: 'Shopee (11.5%)', platformFeePct: 11.5, paymentFeePct: 2.0, defaultCpa: 26000 },
  { id: 'tiktok', label: 'TikTok Shop (9.5%)', platformFeePct: 9.5, paymentFeePct: 1.8, defaultCpa: 29000 },
  { id: 'fb_ads', label: 'Facebook / Zalo Ads', platformFeePct: 0, paymentFeePct: 0, defaultCpa: 45000 },
];

const B2B_TIERS = [
  { kg: 10, label: 'Quán nhỏ 10kg/tháng', discountPct: 18, cogsRatio: 0.46 },
  { kg: 30, label: 'Quán ổn định 30kg/tháng', discountPct: 26, cogsRatio: 0.44 },
  { kg: 100, label: 'Chuỗi / Đại lý 100kg/tháng', discountPct: 34, cogsRatio: 0.41 },
];

function formatVnd(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')}đ`;
}

export const SocialFlowProfitRoasSimulator: React.FC<SocialFlowProfitRoasSimulatorProps> = ({
  products,
  showToast,
}) => {
  const firstProduct = products?.[0];
  const [selectedProductId, setSelectedProductId] = useState<string>(
    firstProduct ? String(firstProduct.id) : ''
  );
  const [channelId, setChannelId] = useState<string>('website');
  const [sellingPrice, setSellingPrice] = useState<number>(Number(firstProduct?.price || 245000));
  const [cogs, setCogs] = useState<number>(Math.round(Number(firstProduct?.price || 245000) * 0.46));
  const [packagingShip, setPackagingShip] = useState<number>(24000);
  const [voucherSubsidy, setVoucherSubsidy] = useState<number>(15000);
  const [platformFeePct, setPlatformFeePct] = useState<number>(0);
  const [paymentFeePct, setPaymentFeePct] = useState<number>(1.5);
  const [adCpa, setAdCpa] = useState<number>(32000);

  const handleSelectProduct = (id: string) => {
    setSelectedProductId(id);
    const prod = products.find((p) => String(p.id) === id);
    if (!prod) return;
    const price = Number(prod.price || 245000);
    setSellingPrice(price);
    setCogs(Math.round(price * 0.46));
  };

  const handleSelectChannel = (id: string) => {
    setChannelId(id);
    const preset = CHANNEL_PRESETS.find((c) => c.id === id);
    if (!preset) return;
    setPlatformFeePct(preset.platformFeePct);
    setPaymentFeePct(preset.paymentFeePct);
    setAdCpa(preset.defaultCpa);
  };

  const metrics = useMemo(() => {
    const netRevenue = Math.max(0, sellingPrice - voucherSubsidy);
    const totalFeePct = (platformFeePct + paymentFeePct) / 100;
    const platformFees = netRevenue * totalFeePct;
    const preAdMargin = netRevenue - cogs - packagingShip - platformFees;
    const netProfit = preAdMargin - adCpa;
    const marginPct = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;
    const maxBreakEvenCpa = Math.max(0, preAdMargin);
    const breakEvenRoas = preAdMargin > 0 ? netRevenue / preAdMargin : 0;
    const currentRoas = adCpa > 0 ? netRevenue / adCpa : 0;

    let status: 'healthy' | 'thin' | 'loss' = 'healthy';
    let verdict = 'Lãi khỏe — đủ biên độ mở rộng ngân sách quảng cáo';
    if (netProfit <= 0) {
      status = 'loss';
      verdict = 'Đang lỗ — cần tăng giá trị đơn (Combo 2 túi) hoặc tối ưu CPA';
    } else if (marginPct < 15) {
      status = 'thin';
      verdict = 'Biên mỏng (<15%) — nên upsell gói 1kg hoặc giảm trợ giá sàn';
    }

    return {
      netRevenue,
      platformFees,
      preAdMargin,
      netProfit,
      marginPct,
      maxBreakEvenCpa,
      breakEvenRoas,
      currentRoas,
      status,
      verdict,
    };
  }, [sellingPrice, voucherSubsidy, platformFeePct, paymentFeePct, cogs, packagingShip, adCpa]);

  const b2bRows = useMemo(() => {
    // Normalize base retail per kg estimate
    const basePerKg = sellingPrice < 260000 ? sellingPrice * 2 : sellingPrice;
    return B2B_TIERS.map((tier) => {
      const wholesalePerKg = Math.round(basePerKg * (1 - tier.discountPct / 100));
      const estCogsPerKg = Math.round(basePerKg * tier.cogsRatio);
      const shippingPerKg = 6000;
      const netPerKg = wholesalePerKg - estCogsPerKg - shippingPerKg;
      const monthlyNet = netPerKg * tier.kg;
      return {
        ...tier,
        wholesalePerKg,
        netPerKg,
        monthlyNet,
      };
    });
  }, [sellingPrice]);

  const copySummary = () => {
    const activeChannel = CHANNEL_PRESETS.find((c) => c.id === channelId)?.label || channelId;
    const text = [
      `[ROAR Profit & ROAS Simulation · ${activeChannel}]`,
      `Giá bán: ${formatVnd(sellingPrice)} | Trợ giá: ${formatVnd(voucherSubsidy)} | Giá vốn: ${formatVnd(cogs)}`,
      `Phí sàn + TT: ${formatVnd(metrics.platformFees)} | Đóng gói/Ship: ${formatVnd(packagingShip)} | CPA Ads: ${formatVnd(adCpa)}`,
      `→ Lãi ròng/đơn: ${formatVnd(metrics.netProfit)} (${metrics.marginPct.toFixed(1)}%)`,
      `→ ROAS hòa vốn: ${metrics.breakEvenRoas > 0 ? `${metrics.breakEvenRoas.toFixed(2)}x` : 'N/A'} | CPA hòa vốn tối đa: ${formatVnd(metrics.maxBreakEvenCpa)}`,
    ].join('\n');
    navigator.clipboard?.writeText(text);
    showToast('Đã sao chép bảng tính Lợi nhuận & ROAS hòa vốn!');
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Bộ Tính Lợi Nhuận Sàn E-Com & ROAS Hòa Vốn
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kiểm tra lãi ròng từng đơn hàng trước khi chạy Ads hoặc mở chiến dịch Flash Sale trên Website / Shopee / TikTok Shop.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={copySummary}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
        >
          <Copy className="w-3.5 h-3.5" />
          Sao chép báo cáo
        </button>
      </div>

      {/* Product + Channel Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Sản phẩm ROAR thực tế</label>
          <select
            value={selectedProductId}
            onChange={(e) => handleSelectProduct(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-semibold"
          >
            {products.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name} — {formatVnd(Number(p.price || 0))}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-7 space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Kênh bán & Cấu trúc phí sàn</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CHANNEL_PRESETS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleSelectChannel(ch.id)}
                className={`rounded-xl border px-2.5 py-2 text-xs font-bold whitespace-nowrap transition ${
                  channelId === ch.id
                    ? 'border-[#00552B] bg-[#00552B] text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Numeric Inputs */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Giá bán (đ)', value: sellingPrice, set: setSellingPrice, step: 5000 },
          { label: 'Giá vốn hạt (đ)', value: cogs, set: setCogs, step: 5000 },
          { label: 'Đóng gói & Ship (đ)', value: packagingShip, set: setPackagingShip, step: 2000 },
          { label: 'Trợ giá Voucher (đ)', value: voucherSubsidy, set: setVoucherSubsidy, step: 5000 },
          { label: 'Phí sàn (%)', value: platformFeePct, set: setPlatformFeePct, step: 0.5 },
          { label: 'Chi phí Ads / đơn (đ)', value: adCpa, set: setAdCpa, step: 5000 },
        ].map((field) => (
          <div key={field.label} className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{field.label}</label>
            <input
              type="number"
              min={0}
              step={field.step}
              value={field.value}
              onChange={(e) => field.set(Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono font-bold tabular-nums"
            />
          </div>
        ))}
      </div>

      {/* KPI Results Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">Lãi ròng / đơn</div>
          <div
            className={`mt-1 text-lg font-extrabold font-mono tabular-nums ${
              metrics.netProfit > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatVnd(metrics.netProfit)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Biên ròng: <strong>{metrics.marginPct.toFixed(1)}%</strong>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">ROAS Hòa Vốn</div>
          <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.breakEvenRoas > 0 ? `${metrics.breakEvenRoas.toFixed(2)}x` : 'Không khả thi'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            ROAS hiện tại: <strong>{metrics.currentRoas > 0 ? `${metrics.currentRoas.toFixed(2)}x` : '—'}</strong>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-3.5">
          <div className="text-[11px] font-semibold text-slate-500">CPA Tối Đa (Hòa Vốn)</div>
          <div className="mt-1 text-lg font-extrabold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
            {formatVnd(metrics.maxBreakEvenCpa)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            Phí sàn & TT: <strong>{formatVnd(metrics.platformFees)}</strong>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-3.5 flex flex-col justify-between">
          <div className="text-[11px] font-semibold text-slate-500">Đánh giá biên độ</div>
          <div
            className={`mt-1 flex items-start gap-1.5 text-xs font-bold leading-snug ${
              metrics.status === 'healthy'
                ? 'text-emerald-700 dark:text-emerald-400'
                : metrics.status === 'thin'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {metrics.status === 'healthy' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : metrics.status === 'thin' ? (
              <TrendingUp className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <TrendingDown className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{metrics.verdict}</span>
          </div>
        </div>
      </div>

      {/* B2B Wholesale Margin Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
            So sánh Biên Lợi Nhuận Sỉ B2B (Quy đổi theo 1kg / Tài khoản quán định kỳ)
          </h4>
          <span className="text-[11px] text-slate-500">Ước tính không tốn CPA sàn định kỳ</span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-[#0E1512] text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Phân khúc đối tác B2B</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Chiết khấu</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Giá sỉ / kg</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Lãi ròng / kg</th>
                <th className="px-3.5 py-2.5 font-semibold text-right">Lãi ròng / tháng (1 quán)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {b2bRows.map((row) => (
                <tr key={row.kg} className="bg-white dark:bg-[#16221D]">
                  <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">{row.label}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-300">
                    -{row.discountPct}%
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {formatVnd(row.wholesalePerKg)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
                    {formatVnd(row.netPerKg)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-extrabold text-[#00552B] dark:text-[#C6A667]">
                    {formatVnd(row.monthlyNet)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
