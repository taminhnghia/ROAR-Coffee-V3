import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Copy,
  FilePlus2,
  LifeBuoy,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  Truck,
  Users,
} from 'lucide-react';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

export type Wave3TabId = 'inventory' | 'quotes' | 'rma' | 'subs' | 'c360' | 'carriers';

interface ErpOpsWave3TabsProps {
  tab: Wave3TabId;
  isManager: boolean;
  recentOrders: Array<{ code: string; customerName: string }>;
  onNotice: (msg: string) => void;
  onError: (msg: string) => void;
  onRefreshErpState: () => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const escHtml = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function printThermalLabel(d: {
  orderCode: string;
  carrier: string;
  trackingCode: string;
  recipientName: string;
  recipientPhoneMasked: string;
  deliveryAddress: string;
  weightGrams: number;
  codVnd: number;
}) {
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Nhãn ${escHtml(d.trackingCode)}</title></head>
  <body style="font-family:Arial,sans-serif;width:320px;margin:12px auto;padding:12px;border:2px solid #111;color:#111">
    <div style="display:flex;justify-content:space-between;font-weight:bold;border-bottom:1px solid #111;padding-bottom:6px">
      <span>ROAR COFFEE®</span><span>${escHtml(d.carrier)}</span>
    </div>
    <div style="font-size:18px;font-weight:bold;letter-spacing:1px;text-align:center;margin:10px 0">${escHtml(d.trackingCode)}</div>
    <div style="font-size:12px;line-height:1.5">
      <div><strong>Đơn hàng:</strong> ${escHtml(d.orderCode)}</div>
      <div><strong>Người nhận:</strong> ${escHtml(d.recipientName)} (${escHtml(d.recipientPhoneMasked)})</div>
      <div><strong>Địa chỉ:</strong> ${escHtml(d.deliveryAddress || 'Theo thỏa thuận')}</div>
      <div><strong>Khối lượng:</strong> ${escHtml(d.weightGrams)}g · <strong>COD:</strong> ${escHtml(fmtVnd(d.codVnd))}</div>
    </div>
  </body></html>`;
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.srcdoc = html;
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => iframe.remove(), 1200);
    }
  };
  document.body.appendChild(iframe);
}

export const ErpOpsWave3Tabs: React.FC<ErpOpsWave3TabsProps> = ({
  tab,
  isManager,
  recentOrders,
  onNotice,
  onError,
  onRefreshErpState,
}) => {
  const [busy, setBusy] = useState(false);

  // Inventory
  const [liveItems, setLiveItems] = useState<Array<{ sku: string; name: string; qtyAvailable: number; minStockQty: number; stockState: string }>>([]);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);

  // Quotes
  const [quotes, setQuotes] = useState<Array<{ id: string; code: string; customerName: string; totalVnd: number; validUntil: string; status: string; shareUrl: string; acceptedOrderCode?: string }>>([]);
  const [qName, setQName] = useState('');
  const [qPhone, setQPhone] = useState('');
  const [qSku, setQSku] = useState('');
  const [qQty, setQQty] = useState('5');
  const [qDisc, setQDisc] = useState('5');
  const [qDays, setQDays] = useState('7');
  const [qNote, setQNote] = useState('');

  // RMA
  const [tickets, setTickets] = useState<Array<{ id: string; code: string; orderCode: string; customerName: string; phoneMasked: string; reason: string; description: string; imageDataUrl?: string; status: string; resolutionNote?: string; slaDueAt: string }>>([]);
  const [rmaNotes, setRmaNotes] = useState<Record<string, string>>({});

  // Subscriptions
  const [subs, setSubs] = useState<Array<{ id: number; customerName: string; phoneMasked: string; productName: string; variantLabel: string; grindType: string; quantity: number; frequencyDays: number; unitPriceVnd: number; nextDeliveryDate: string }>>([]);

  // Customer 360
  const [profiles, setProfiles] = useState<Array<{ phoneMasked: string; phoneKey: string; name: string; channels: string[]; ordersCount: number; totalSpentVnd: number; openArVnd: number; openRmaCount: number; daysSinceLast: number; lastOrderCode: string; segment: string }>>([]);

  // Carriers & Retry Queue
  const [carrierCfg, setCarrierCfg] = useState({ ghnConfigured: false, ghtkConfigured: false, vtpConfigured: false });
  const [dispatches, setDispatches] = useState<Array<{ id: string; orderCode: string; carrier: string; trackingCode: string; recipientName: string; recipientPhoneMasked: string; deliveryAddress: string; weightGrams: number; codVnd: number; createdAt: string }>>([]);
  const [queue, setQueue] = useState<Array<{ id: string; channel: string; referenceCode: string; summary: string; lastError: string; attempts: number; status: string }>>([]);
  const [shipOrderCode, setShipOrderCode] = useState('');
  const [shipCarrier, setShipCarrier] = useState<'GHN' | 'GHTK' | 'ViettelPost' | 'NoiBo'>('GHN');
  const [shipTracking, setShipTracking] = useState('');
  const [shipWeight, setShipWeight] = useState('1000');

  const loadActiveTab = useCallback(async () => {
    setBusy(true);
    try {
      if (tab === 'inventory') {
        const res = await fetch('/api/public/inventory/live');
        const d = await res.json().catch(() => ({}));
        setLiveItems(Array.isArray(d?.items) ? d.items : []);
        setLastSyncAt(d?.syncedAt || null);
      } else if (tab === 'quotes') {
        const [qRes, iRes] = await Promise.all([
          memberAuthFetch('/api/erp/ops3/quotes'),
          fetch('/api/public/inventory/live'),
        ]);
        const qd = await safeReadApiJson<Record<string, unknown>>(qRes);
        const id = await iRes.json().catch(() => ({}));
        setQuotes(Array.isArray(qd.data?.quotes) ? (qd.data!.quotes as typeof quotes) : []);
        const items = Array.isArray(id?.items) ? (id.items as typeof liveItems) : [];
        setLiveItems(items);
        if (!qSku && items[0]?.sku) setQSku(items[0].sku);
      } else if (tab === 'rma') {
        const res = await memberAuthFetch('/api/erp/ops3/rma/tickets');
        const d = await safeReadApiJson<Record<string, unknown>>(res);
        setTickets(Array.isArray(d.data?.tickets) ? (d.data!.tickets as typeof tickets) : []);
      } else if (tab === 'subs') {
        const res = await memberAuthFetch('/api/erp/ops3/subscriptions/upcoming');
        const d = await safeReadApiJson<Record<string, unknown>>(res);
        setSubs(Array.isArray(d.data?.subscriptions) ? (d.data!.subscriptions as typeof subs) : []);
      } else if (tab === 'c360') {
        const res = await memberAuthFetch('/api/erp/ops3/customers/360');
        const d = await safeReadApiJson<Record<string, unknown>>(res);
        setProfiles(Array.isArray(d.data?.profiles) ? (d.data!.profiles as typeof profiles) : []);
      } else if (tab === 'carriers') {
        const [cRes, qRes] = await Promise.all([
          memberAuthFetch('/api/erp/ops3/carriers/status'),
          memberAuthFetch('/api/erp/ops3/sync-queue'),
        ]);
        const cd = await safeReadApiJson<Record<string, unknown>>(cRes);
        const qd = await safeReadApiJson<Record<string, unknown>>(qRes);
        if (cd.data?.config) setCarrierCfg(cd.data.config as typeof carrierCfg);
        setDispatches(Array.isArray(cd.data?.dispatches) ? (cd.data!.dispatches as typeof dispatches) : []);
        setQueue(Array.isArray(qd.data?.queue) ? (qd.data!.queue as typeof queue) : []);
        if (!shipOrderCode && recentOrders[0]?.code) setShipOrderCode(recentOrders[0].code);
      }
    } finally {
      setBusy(false);
    }
  }, [tab, qSku, shipOrderCode, recentOrders]);

  useEffect(() => {
    void loadActiveTab();
  }, [loadActiveTab]);

  const copyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      onNotice(`Đã sao chép ${label}`);
    } catch {
      onError('Không thể tự sao chép.');
    }
  };

  if (tab === 'inventory') {
    const lowCount = liveItems.filter((i) => i.stockState !== 'in_stock').length;
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/50">
          <div>
            <div className="font-bold text-slate-900 dark:text-white">
              Đồng bộ tồn kho 2 chiều ERP → Website ({liveItems.length} SKU · {lowCount} cảnh báo thấp)
            </div>
            <div className="text-[11px] text-slate-500">
              Lần đồng bộ gần nhất: {lastSyncAt ? new Date(lastSyncAt).toLocaleString('vi-VN') : 'Chưa đồng bộ'}
            </div>
          </div>
          {isManager && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const res = await memberAuthFetch('/api/erp/ops3/inventory/sync', { method: 'POST' });
                const d = await safeReadApiJson<Record<string, unknown>>(res);
                setBusy(false);
                if (!res.ok || !d.data?.ok) {
                  onError(d.errorText || String(d.data?.error || 'Đồng bộ tồn kho thất bại.'));
                  return;
                }
                onNotice(`Đã đồng bộ ${String(d.data.updatedWebCount || 0)} SKU sang Web & tạo ${String(d.data.createdReminders || 0)} nhắc rang bù!`);
                onRefreshErpState();
                await loadActiveTab();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
              <span>Đồng bộ tồn kho sang Web</span>
            </button>
          )}
        </div>

        <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">Sản phẩm</th>
                <th className="px-3 py-2 text-right">Tồn ERP</th>
                <th className="px-3 py-2 text-right">Định mức</th>
                <th className="px-3 py-2 text-right">Trạng thái Web</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {liveItems.map((it) => (
                <tr key={it.sku}>
                  <td className="px-3 py-1.5 font-mono font-semibold">{it.sku}</td>
                  <td className="px-3 py-1.5">{it.name}</td>
                  <td className="px-3 py-1.5 text-right font-bold">{it.qtyAvailable}</td>
                  <td className="px-3 py-1.5 text-right text-slate-500">{it.minStockQty}</td>
                  <td className="px-3 py-1.5 text-right">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        it.stockState === 'in_stock'
                          ? 'bg-emerald-100 text-emerald-800'
                          : it.stockState === 'low_stock'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {it.stockState === 'in_stock' ? 'Còn hàng' : it.stockState === 'low_stock' ? 'Sắp hết' : 'Đặt trước'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (tab === 'quotes') {
    return (
      <div className="space-y-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const res = await memberAuthFetch('/api/erp/ops3/quotes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                customerName: qName.trim(),
                customerPhone: qPhone.trim(),
                discountPct: Number(qDisc || 0),
                validDays: Number(qDays || 7),
                note: qNote.trim(),
                items: [{ sku: qSku.trim(), qty: Number(qQty || 1) }],
              }),
            });
            const d = await safeReadApiJson<Record<string, unknown>>(res);
            setBusy(false);
            if (!res.ok || !d.data?.ok) {
              onError(d.errorText || String(d.data?.error || 'Không tạo được báo giá.'));
              return;
            }
            const created = d.data.quote as { code?: string; shareUrl?: string };
            onNotice(`Đã tạo báo giá ${created?.code || ''} kèm link VietQR!`);
            if (created?.shareUrl) void copyText(created.shareUrl, 'link báo giá');
            setQName('');
            setQPhone('');
            setQNote('');
            await loadActiveTab();
          }}
          className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/50"
        >
          <div className="font-bold text-slate-900 dark:text-white">Tạo Link Báo giá B2B + Mã VietQR 1 chạm</div>
          <div className="grid gap-2 sm:grid-cols-3">
            <input value={qName} onChange={(e) => setQName(e.target.value)} placeholder="Tên quán / khách sỉ *" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" required />
            <input value={qPhone} onChange={(e) => setQPhone(e.target.value)} placeholder="SĐT / Zalo *" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" required />
            <select value={qSku} onChange={(e) => setQSku(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900">
              {liveItems.slice(0, 60).map((it) => (
                <option key={it.sku} value={it.sku}>{it.sku} — {it.name}</option>
              ))}
            </select>
            <input type="number" min={1} value={qQty} onChange={(e) => setQQty(e.target.value)} placeholder="Số lượng" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
            <input type="number" min={0} max={40} value={qDisc} onChange={(e) => setQDisc(e.target.value)} placeholder="Chiết khấu %" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
            <input type="number" min={1} max={30} value={qDays} onChange={(e) => setQDays(e.target.value)} placeholder="Hiệu lực (ngày)" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
          </div>
          <input value={qNote} onChange={(e) => setQNote(e.target.value)} placeholder="Ghi chú báo giá (giao miễn phí nội thành, cỡ xay...)" className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 cursor-pointer">
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Tạo &amp; copy link gửi Zalo</span>
          </button>
        </form>

        <div className="space-y-2">
          {quotes.map((q) => (
            <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">{q.code} — {q.customerName} ({fmtVnd(q.totalVnd)})</div>
                <div className="text-[11px] text-slate-500">
                  Hạn: {new Date(q.validUntil).toLocaleDateString('vi-VN')} · TT: <strong>{q.status === 'accepted' ? `Đã chốt (${q.acceptedOrderCode})` : q.status === 'expired' ? 'Hết hạn' : 'Chờ khách chốt'}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void copyText(q.shareUrl, `link báo giá ${q.code}`)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-100 cursor-pointer dark:border-slate-700"
              >
                <Copy className="h-3 w-3" />
                <span>Copy Link</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'rma') {
    return (
      <div className="space-y-3">
        {tickets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700">
            Chưa có phiếu đổi trả / khiếu nại nào từ khách hàng.
          </div>
        ) : (
          tickets.map((tk) => (
            <div key={tk.id} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <LifeBuoy className="h-4 w-4 text-amber-500" />
                  <span>{tk.code} · Đơn {tk.orderCode} ({tk.customerName} — {tk.phoneMasked})</span>
                </div>
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  {tk.status} · SLA {new Date(tk.slaDueAt).toLocaleString('vi-VN')}
                </span>
              </div>
              <div className="text-slate-700 dark:text-slate-300">
                <strong>[{tk.reason}]</strong> {tk.description}
              </div>
              {tk.imageDataUrl && (
                <img src={tk.imageDataUrl} alt="Ảnh bằng chứng RMA" className="h-24 w-auto rounded-lg border border-slate-200 object-cover" />
              )}
              {isManager && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    value={rmaNotes[tk.id] ?? tk.resolutionNote ?? ''}
                    onChange={(e) => setRmaNotes((p) => ({ ...p, [tk.id]: e.target.value }))}
                    placeholder="Ghi chú hướng xử lý cho khách..."
                    className="flex-1 min-w-[180px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 dark:border-slate-700 dark:bg-slate-900"
                  />
                  {(['approved_replace', 'resolved'] as const).map((nextSt) => (
                    <button
                      key={nextSt}
                      type="button"
                      onClick={async () => {
                        const res = await memberAuthFetch(`/api/erp/ops3/rma/tickets/${encodeURIComponent(tk.id)}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ status: nextSt, resolutionNote: rmaNotes[tk.id] ?? tk.resolutionNote ?? '' }),
                        });
                        if (res.ok) {
                          onNotice(`Đã cập nhật phiếu ${tk.code} → ${nextSt}`);
                          await loadActiveTab();
                        }
                      }}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      {nextSt === 'approved_replace' ? 'Duyệt đổi mới' : 'Hoàn tất'}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    );
  }

  if (tab === 'subs') {
    return (
      <div className="space-y-3">
        {subs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700">
            Chưa có lịch giao hàng định kỳ nào đang hoạt động trên website (/subscriptions).
          </div>
        ) : (
          subs.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <CalendarClock className="h-4 w-4 text-sky-500" />
                  <span>{s.customerName} ({s.phoneMasked}) — {s.productName} ×{s.quantity}</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {s.variantLabel} · {s.grindType} · Chu kỳ {s.frequencyDays} ngày · Giao kế tiếp: <strong>{s.nextDeliveryDate}</strong>
                </div>
              </div>
              {isManager && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await memberAuthFetch('/api/erp/ops3/subscriptions/generate-draft-so', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ subscriptionId: s.id }),
                    });
                    const d = await safeReadApiJson<Record<string, unknown>>(res);
                    if (res.ok && d.data?.ok) {
                      onNotice(`Đã tạo đơn nháp rang xay ${String(d.data.orderCode || '')}!`);
                      onRefreshErpState();
                    } else {
                      onError(d.errorText || String(d.data?.error || 'Không tạo được đơn nháp.'));
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 font-semibold text-white hover:bg-sky-700 cursor-pointer"
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Tạo đơn rang/SO nháp</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    );
  }

  if (tab === 'c360') {
    return (
      <div className="space-y-2.5">
        {profiles.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
            Chưa có dữ liệu khách hàng để tổng hợp 360°.
          </div>
        ) : (
          profiles.map((p) => (
            <div key={p.phoneKey} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <Users className="h-4 w-4 text-indigo-500" />
                  <span>{p.name} ({p.phoneMasked})</span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                      p.segment === 'VIP'
                        ? 'bg-amber-100 text-amber-800'
                        : p.segment === 'Cần chăm sóc lại'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {p.segment}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {p.channels.join(' + ')} · {p.ordersCount} đơn · Tổng chi: <strong>{fmtVnd(p.totalSpentVnd)}</strong> · Nợ AR: {fmtVnd(p.openArVnd)} · Mua gần nhất: {p.daysSinceLast} ngày trước ({p.lastOrderCode})
                  {p.openRmaCount > 0 ? ` · ${p.openRmaCount} RMA đang mở` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await memberAuthFetch('/api/erp/ops3/customers/360/remind', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      customerName: p.name,
                      orderCode: p.lastOrderCode,
                      reason: p.segment === 'Cần chăm sóc lại' ? 'Đã lâu chưa đặt lại — mời dùng mẻ rang mới' : 'Hỏi thăm chất lượng cà phê sau giao hàng',
                    }),
                  });
                  if (res.ok) {
                    onNotice(`Đã tạo lịch nhắc chăm sóc ${p.name} trong ERP!`);
                    onRefreshErpState();
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300"
              >
                <Send className="h-3 w-3" />
                <span>Nhắc chăm sóc</span>
              </button>
            </div>
          ))
        )}
      </div>
    );
  }

  // carriers + retry queue
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-[11px]">
        <span className={`rounded px-2 py-0.5 font-semibold ${carrierCfg.ghnConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
          GHN: {carrierCfg.ghnConfigured ? 'Live API' : 'In nhãn thủ công'}
        </span>
        <span className={`rounded px-2 py-0.5 font-semibold ${carrierCfg.ghtkConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
          GHTK: {carrierCfg.ghtkConfigured ? 'Live API' : 'In nhãn thủ công'}
        </span>
        <span className={`rounded px-2 py-0.5 font-semibold ${carrierCfg.vtpConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
          ViettelPost: {carrierCfg.vtpConfigured ? 'Live API' : 'In nhãn thủ công'}
        </span>
      </div>

      {isManager && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await memberAuthFetch('/api/erp/ops3/carriers/dispatch', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderCode: shipOrderCode.trim(),
                carrier: shipCarrier,
                trackingCode: shipTracking.trim(),
                weightGrams: Number(shipWeight || 1000),
              }),
            });
            const d = await safeReadApiJson<Record<string, unknown>>(res);
            if (!res.ok || !d.data?.ok) {
              onError(d.errorText || String(d.data?.error || 'Không tạo được vận đơn.'));
              return;
            }
            const disp = d.data.dispatch as { trackingCode?: string };
            onNotice(`Đã tạo vận đơn ${disp?.trackingCode || ''} & đồng bộ về /orders/track!`);
            setShipTracking('');
            onRefreshErpState();
            await loadActiveTab();
          }}
          className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-5 dark:border-slate-800 dark:bg-slate-950/50"
        >
          <input value={shipOrderCode} onChange={(e) => setShipOrderCode(e.target.value)} placeholder="Mã đơn" list="ops3-orders-list" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" required />
          <datalist id="ops3-orders-list">
            {recentOrders.map((o) => <option key={o.code} value={o.code}>{o.customerName}</option>)}
          </datalist>
          <select value={shipCarrier} onChange={(e) => setShipCarrier(e.target.value as typeof shipCarrier)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900">
            <option value="GHN">GHN</option>
            <option value="GHTK">GHTK</option>
            <option value="ViettelPost">Viettel Post</option>
            <option value="NoiBo">Giao nội bộ</option>
          </select>
          <input value={shipTracking} onChange={(e) => setShipTracking(e.target.value)} placeholder="Mã vận đơn (tự sinh nếu trống)" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
          <input type="number" min={100} value={shipWeight} onChange={(e) => setShipWeight(e.target.value)} placeholder="Gram" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
          <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 cursor-pointer">
            <Truck className="h-3.5 w-3.5" />
            <span>Tạo vận đơn</span>
          </button>
        </form>
      )}

      <div className="space-y-2">
        {dispatches.map((dp) => (
          <div key={dp.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
            <div>
              <div className="font-bold text-slate-900 dark:text-white">{dp.trackingCode} ({dp.carrier}) · Đơn {dp.orderCode}</div>
              <div className="text-[11px] text-slate-500">{dp.recipientName} ({dp.recipientPhoneMasked}) · {dp.weightGrams}g · COD {fmtVnd(dp.codVnd)}</div>
            </div>
            <button
              type="button"
              onClick={() => printThermalLabel(dp)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-100 cursor-pointer dark:border-slate-700"
            >
              <Printer className="h-3 w-3" />
              <span>In nhãn</span>
            </button>
          </div>
        ))}
      </div>

      {/* Sync Retry Queue */}
      <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <span>Hàng đợi đồng bộ lỗi / Gửi lại ({queue.length})</span>
        </div>
        {queue.length === 0 ? (
          <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>Tất cả luồng đồng bộ đang hoạt động ổn định, không có mục kẹt.</span>
          </div>
        ) : (
          queue.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
              <div>
                <div className="font-semibold">{item.channel} · {item.referenceCode} — {item.summary}</div>
                <div className="text-[11px] text-slate-500">Lần thử: {item.attempts} · {item.lastError}</div>
              </div>
              {isManager && item.status !== 'resolved' && item.status !== 'resolved_manual' && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await memberAuthFetch(`/api/erp/ops3/sync-queue/${encodeURIComponent(item.id)}/retry`, { method: 'POST' });
                    if (res.ok) {
                      onNotice(`Đã xử lý lại mục ${item.referenceCode}!`);
                      await loadActiveTab();
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Gửi lại</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
