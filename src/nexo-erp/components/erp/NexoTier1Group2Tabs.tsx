import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Code2,
  Copy,
  Factory,
  Gauge,
  KeyRound,
  Pause,
  Play,
  Plus,
  Repeat,
  Send,
  ShoppingBag,
  Trash2,
  Webhook,
} from 'lucide-react';
import type { NexoTier1State } from '../../types/nexoTier1';

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

interface Tier1TabProps {
  state: NexoTier1State;
  busy: boolean;
  onApiPost: (
    url: string,
    payload?: Record<string, unknown>,
    method?: 'POST' | 'PATCH' | 'DELETE',
    okMsg?: string
  ) => Promise<Record<string, unknown> | void>;
}

export const Tier1ShopFloorMrpTab: React.FC<Tier1TabProps> = ({ state, busy, onApiPost }) => {
  return (
    <div className="space-y-6">
      {/* Work Center OEE Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {state.workCenters.map((wc) => (
          <div
            key={wc.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono-num text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  {wc.code}
                </div>
                <div className="font-bold text-slate-900 dark:text-white text-sm">{wc.name}</div>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  wc.status === 'running'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {wc.status === 'running' ? 'Đang chạy' : 'Sẵn sàng'}
              </span>
            </div>

            <div className="flex items-baseline justify-between pt-1">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Gauge className="w-3.5 h-3.5" /> Hiệu suất OEE
              </span>
              <span className="font-display font-mono-num text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {wc.oeePct}%
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 font-mono-num text-[11px] text-slate-500">
              <div>Sẵn sàng: <strong className="text-slate-800 dark:text-slate-200">{wc.availabilityPct}%</strong></div>
              <div>Tốc độ: <strong className="text-slate-800 dark:text-slate-200">{wc.performancePct}%</strong></div>
              <div>Chất lượng: <strong className="text-slate-800 dark:text-slate-200">{wc.qualityPct}%</strong></div>
            </div>
          </div>
        ))}
      </div>

      {/* Shop-Floor Tablet Kiosk Operations */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Factory className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span>Màn hình Xưởng (Shop-Floor Kiosk) · Công đoạn & Giá thành Thực tế vs. Định mức</span>
        </div>

        <div className="space-y-3">
          {state.shopFloorOps.map((op) => {
            const pct = Math.min(100, Math.round((op.completedQty / Math.max(1, op.plannedQty)) * 100));
            const costDiff = op.actualCostVnd - op.standardCostVnd;
            return (
              <div
                key={op.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                        {op.moCode}
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-500">
                        {op.workCenterCode} · {op.operatorName}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                      {op.productName}
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">{op.operationName}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {op.status !== 'done' && (
                      <>
                        {op.status !== 'running' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onApiPost(
                                `/api/nexo-tier1/shop-floor/${op.id}/action`,
                                { action: 'start' },
                                'POST',
                                `Đã kích hoạt chạy máy ${op.workCenterCode} cho ${op.moCode}.`
                              )
                            }
                            className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3" /> Bắt đầu
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onApiPost(
                                `/api/nexo-tier1/shop-floor/${op.id}/action`,
                                { action: 'pause' },
                                'POST',
                                `Đã tạm dừng ${op.moCode}.`
                              )
                            }
                            className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pause className="w-3 h-3" /> Tạm dừng
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onApiPost(
                              `/api/nexo-tier1/shop-floor/${op.id}/action`,
                              { action: 'log_output', qtyDelta: 100, scrapDelta: 1 },
                              'POST',
                              `Đã báo sản lượng +100 đạt & 1 phế phẩm cho ${op.moCode}.`
                            )
                          }
                          className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                        >
                          +100 SP đạt (1 lỗi)
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onApiPost(
                              `/api/nexo-tier1/shop-floor/${op.id}/action`,
                              { action: 'complete' },
                              'POST',
                              `Đã hoàn tất lệnh sản xuất ${op.moCode}.`
                            )
                          }
                          className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold cursor-pointer"
                        >
                          Hoàn tất công đoạn
                        </button>
                      </>
                    )}
                    {op.status === 'done' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Đã hoàn tất
                      </span>
                    )}
                  </div>
                </div>

                {/* Progress + Cost Variance */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-1">
                  <div className="sm:col-span-7 space-y-1">
                    <div className="flex justify-between font-mono-num text-[11px]">
                      <span>
                        Đạt: <strong>{op.completedQty.toLocaleString('vi-VN')}</strong> /{' '}
                        {op.plannedQty.toLocaleString('vi-VN')} · Phế phẩm:{' '}
                        <strong className="text-rose-600">{op.scrapQty}</strong>
                      </span>
                      <strong>{pct}%</strong>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-5 flex flex-wrap justify-between gap-2 font-mono-num text-[11px] sm:border-l sm:border-slate-200 dark:sm:border-slate-800 sm:pl-4">
                    <div>
                      <div className="text-slate-500">Định mức</div>
                      <div className="font-bold text-slate-900 dark:text-white">{fmtVnd(op.standardCostVnd)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Thực tế</div>
                      <div className="font-bold text-slate-900 dark:text-white">{fmtVnd(op.actualCostVnd)}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Chênh lệch</div>
                      <div className={`font-bold ${costDiff > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                        {op.actualCostVnd > 0 ? `${costDiff > 0 ? '+' : ''}${fmtVnd(costDiff)}` : '—'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const Tier1EcommerceApiTab: React.FC<Tier1TabProps> = ({ state, busy, onApiPost }) => {
  const [keyName, setKeyName] = useState('');
  const [freshSecret, setFreshSecret] = useState('');
  const [whUrl, setWhUrl] = useState('https://');
  const [whEvent, setWhEvent] = useState<'order.created' | 'stock.low' | 'invoice.issued' | 'payment.vietqr'>('order.created');

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onApiPost(
      '/api/nexo-tier1/api-keys',
      { name: keyName, scopes: ['orders:read', 'orders:write', 'inventory:sync'] },
      'POST',
      'Đã tạo khóa API mới. Hãy sao chép ngay vì hệ thống chỉ hiển thị 1 lần.'
    );
    if (res && typeof res.generatedSecretOnce === 'string') {
      setFreshSecret(res.generatedSecretOnce);
    }
    setKeyName('');
  };

  const handleAddWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    await onApiPost(
      '/api/nexo-tier1/webhooks',
      { url: whUrl, event: whEvent },
      'POST',
      'Đã đăng ký Webhook endpoint mới.'
    );
    setWhUrl('https://');
  };

  return (
    <div className="space-y-6">
      {/* 1. E-Commerce & COD Reconciliation */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Đối soát Sàn TMĐT (Shopee · TikTok Shop · Lazada) & Tiền thu hộ COD
            </h3>
            <p className="text-xs text-slate-500">
              Bóc tách phí sàn, trợ giá vận chuyển, hoàn hủy và hạch toán tiền thực nhận thẳng về báo cáo P&L.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Kênh / Đợt đối soát</th>
                <th className="px-4 py-2.5 text-right font-semibold">Số đơn</th>
                <th className="px-4 py-2.5 text-right font-semibold">Doanh số gộp</th>
                <th className="px-4 py-2.5 text-right font-semibold">Phí sàn & VC</th>
                <th className="px-4 py-2.5 text-right font-semibold">Hoàn hủy</th>
                <th className="px-4 py-2.5 text-right font-semibold">Thực nhận (Net)</th>
                <th className="px-4 py-2.5 font-semibold">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {state.marketplaceSettlements.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900 dark:text-white">{s.channel}</div>
                    <div className="font-mono-num text-[11px] text-slate-500">
                      {s.batchCode} · Kỳ {s.period}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums">{s.ordersCount.toLocaleString('vi-VN')}</td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums">{fmtVnd(s.grossSalesVnd)}</td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums text-rose-600 dark:text-rose-400">
                    -{fmtVnd(s.platformFeeVnd + s.shippingVoucherVnd)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums text-amber-600 dark:text-amber-400">
                    -{fmtVnd(s.returnDeductionVnd)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums font-extrabold text-emerald-600 dark:text-emerald-400">
                    {fmtVnd(s.netPayoutVnd)}
                  </td>
                  <td className="px-4 py-3">
                    {s.status === 'reconciled' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold text-[11px]">
                        <CheckCircle2 className="w-3 h-3" /> Đã khớp sổ quỹ
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onApiPost(
                            `/api/nexo-tier1/settlements/${s.id}/reconcile`,
                            {},
                            'POST',
                            `Đã đối soát & hạch toán ${fmtVnd(s.netPayoutVnd)} từ ${s.channel} vào Sổ quỹ P&L.`
                          )
                        }
                        className="h-7 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                      >
                        Khớp sổ & Ghi P&L
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. NEXO Developer Open API Keys & Webhooks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* API Keys */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <KeyRound className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>NEXO Open REST API Keys (nexoerp.asia/api/v1)</span>
          </div>

          {freshSecret && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-3 space-y-1">
              <div className="font-bold text-emerald-800 dark:text-emerald-200">
                API Key mới (chỉ hiển thị 1 lần):
              </div>
              <div className="flex items-center justify-between gap-2 font-mono-num text-[11px] bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded border border-emerald-200 dark:border-emerald-800">
                <span className="truncate">{freshSecret}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(freshSecret)}
                  className="text-indigo-600 font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Copy className="w-3 h-3" /> Chép
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleCreateKey} className="flex gap-2">
            <input
              required
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="Tên ứng dụng kết nối (VD: ERP Connector / App Mobile)"
              className="flex-1 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" /> Tạo API Key
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.apiKeys.map((k) => (
              <div key={k.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{k.name}</div>
                  <div className="font-mono-num text-[11px] text-slate-500">
                    {k.keyPrefix} · {k.scopes.join(', ')}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onApiPost(`/api/nexo-tier1/api-keys/${k.id}`, undefined, 'DELETE', `Đã thu hồi khóa ${k.name}.`)
                  }
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  aria-label={`Thu hồi ${k.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Webhooks */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Webhook className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Webhooks Sự kiện Thời gian thực (Real-Time Event Bus)</span>
          </div>

          <form onSubmit={handleAddWebhook} className="flex flex-wrap gap-2">
            <select
              value={whEvent}
              onChange={(e) => setWhEvent(e.target.value as typeof whEvent)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 font-mono-num"
            >
              <option value="order.created">order.created</option>
              <option value="stock.low">stock.low</option>
              <option value="invoice.issued">invoice.issued</option>
              <option value="payment.vietqr">payment.vietqr</option>
            </select>
            <input
              required
              type="url"
              value={whUrl}
              onChange={(e) => setWhUrl(e.target.value)}
              placeholder="https://api.congtyban.vn/nexo-webhook"
              className="flex-1 min-w-[180px] h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3"
            />
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
            >
              Đăng ký
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {state.webhooks.map((w) => (
              <div key={w.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-mono-num font-bold text-[10px]">
                      {w.event}
                    </span>
                    <span className="font-mono-num text-[11px] text-emerald-600 font-bold">
                      HTTP {w.lastStatus || 200}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                    {w.url}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onApiPost(
                      `/api/nexo-tier1/webhooks/${w.id}/test`,
                      {},
                      'POST',
                      `Đã bắn sự kiện thử nghiệm ${w.event} → nhận phản hồi HTTP 200 OK.`
                    )
                  }
                  className="h-7 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Send className="w-3 h-3" /> Bắn thử
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const Tier1RecurringProjectsTab: React.FC<Tier1TabProps> = ({ state, busy, onApiPost }) => {
  return (
    <div className="space-y-6">
      {/* 1. Recurring Billing Contracts */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <Repeat className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Hợp đồng Thu phí Định kỳ (Recurring Billing & Renewal Alerts)
            </h3>
            <p className="text-xs text-slate-500">
              Tự động sinh hóa đơn theo chu kỳ Tháng / Quý / Năm cho dịch vụ B2B, thuê kho 3PL và gói bảo trì SLA.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Hợp đồng / Khách hàng</th>
                <th className="px-4 py-2.5 font-semibold">Chu kỳ</th>
                <th className="px-4 py-2.5 text-right font-semibold">Giá trị kỳ</th>
                <th className="px-4 py-2.5 font-semibold">Kỳ xuất kế tiếp</th>
                <th className="px-4 py-2.5 text-right font-semibold">Đã xuất</th>
                <th className="px-4 py-2.5 font-semibold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {state.recurringContracts.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900 dark:text-white">
                      <span className="font-mono-num text-indigo-600 dark:text-indigo-400 mr-1.5">{c.code}</span>
                      {c.customerName}
                    </div>
                    <div className="text-[11px] text-slate-500">{c.planTitle}</div>
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {c.billingCycle === 'monthly' ? 'Hàng tháng' : c.billingCycle === 'quarterly' ? 'Hàng quý' : 'Hàng năm'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                    {fmtVnd(c.amountVnd)}
                  </td>
                  <td className="px-4 py-3 font-mono-num">
                    <span
                      className={
                        c.status === 'renewal_due'
                          ? 'text-amber-600 dark:text-amber-400 font-bold'
                          : 'text-slate-600 dark:text-slate-300'
                      }
                    >
                      {c.nextInvoiceDate}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono-num tabular-nums">{c.invoicesIssued} kỳ</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onApiPost(
                          `/api/nexo-tier1/contracts/${c.id}/issue-invoice`,
                          {},
                          'POST',
                          `Đã phát hành hóa đơn định kỳ ${fmtVnd(c.amountVnd)} cho ${c.customerName} & tự đẩy kỳ tiếp theo.`
                        )
                      }
                      className="h-7 px-3 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                    >
                      Xuất hóa đơn kỳ này
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Project Profitability & Timesheets */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span>Quản trị Lãi lỗ theo Dự án (Project P&L & Timesheets)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.projects.map((pj) => {
            const totalCost = pj.laborCostVnd + pj.directExpenseVnd;
            const estProfit = pj.budgetRevenueVnd - totalCost;
            const marginPct = Math.round((estProfit / Math.max(1, pj.budgetRevenueVnd)) * 100);
            return (
              <div
                key={pj.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono-num text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                      {pj.code} · {pj.clientName}
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{pj.name}</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      pj.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : pj.status === 'at_risk'
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    }`}
                  >
                    {pj.status === 'completed' ? 'Hoàn thành' : pj.status === 'at_risk' ? 'Cảnh báo biên lãi' : 'Đang triển khai'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 font-mono-num text-[11px] bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                  <div>
                    <div className="text-slate-500">Hợp đồng</div>
                    <div className="font-bold text-slate-900 dark:text-white">{fmtVnd(pj.budgetRevenueVnd)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Chi phí ({pj.laborHoursLogged}h)</div>
                    <div className="font-bold text-amber-600 dark:text-amber-400">{fmtVnd(totalCost)}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Lãi ròng dự kiến</div>
                    <div className={`font-bold ${marginPct < 20 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {fmtVnd(estProfit)} ({marginPct}%)
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono-num">
                    <span>Tiến độ bàn giao</span>
                    <strong>{pj.progressPct}%</strong>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pj.progressPct}%` }} />
                  </div>
                </div>

                {pj.status !== 'completed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onApiPost(
                        `/api/nexo-tier1/projects/${pj.id}/log-work`,
                        { hours: 16, expenseVnd: 8_500_000, progressDelta: 8 },
                        'POST',
                        `Đã ghi nhận +16 giờ công & chi phí triển khai cho dự án ${pj.code}.`
                      )
                    }
                    className="h-8 px-3 rounded-lg bg-slate-900 dark:bg-indigo-600 text-white font-bold cursor-pointer"
                  >
                    + Ghi nhận 16h Công & Tiến độ (+8%)
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
