import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Coffee,
  ImagePlus,
  LifeBuoy,
  Package,
  PhoneCall,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Truck,
} from 'lucide-react';

interface UnifiedTimelineStep {
  key: string;
  label: string;
  done: boolean;
  detail: string;
}

interface UnifiedTrackedOrder {
  code: string;
  customerName: string;
  phoneMasked: string;
  addressMasked: string;
  channel: string;
  status: string;
  deliveryStatus: string;
  paymentStatus: string;
  totalVnd: number;
  expectedDeliveryDate?: string;
  createdAt: string;
  timeline: UnifiedTimelineStep[];
  items: Array<{
    sku: string;
    name: string;
    qty: number;
    unit: string;
    unitPriceVnd: number;
    lineTotalVnd: number;
  }>;
}

interface B2bHistoryOrder {
  id: string;
  code: string;
  customerName: string;
  channel: string;
  warehouseName: string;
  status: string;
  paymentStatus: string;
  deliveryStatus: string;
  totalVnd: number;
  createdAt: string;
  lines: Array<{
    id: string;
    sku: string;
    productName: string;
    unit: string;
    qty: number;
    unitPriceVnd: number;
  }>;
}

const escapeHtml = (val: unknown): string =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} ₫`;

function printSafeReceipt(order: UnifiedTrackedOrder) {
  const rowsHtml = (order.items || [])
    .map(
      (it) =>
        `<tr>
          <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb">${escapeHtml(it.name)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;text-align:center">${escapeHtml(it.qty)} ${escapeHtml(it.unit)}</td>
          <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;text-align:right">${escapeHtml(fmtVnd(it.lineTotalVnd))}</td>
        </tr>`
    )
    .join('');

  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Biên nhận ${escapeHtml(order.code)}</title></head>
  <body style="font-family:Arial,sans-serif;padding:24px;color:#111827;max-width:680px;margin:0 auto">
    <h2 style="margin:0 0 4px;color:#00552B">ROAR COFFEE® — BIÊN NHẬN ĐƠN HÀNG</h2>
    <p style="margin:0 0 16px;font-size:13px;color:#4b5563">Mã đơn: <strong>${escapeHtml(order.code)}</strong> · Ngày: ${escapeHtml(
      order.createdAt ? new Date(order.createdAt).toLocaleString('vi-VN') : ''
    )}</p>
    <p style="margin:4px 0;font-size:13px"><strong>Khách hàng:</strong> ${escapeHtml(order.customerName)} (${escapeHtml(order.phoneMasked)})</p>
    <p style="margin:4px 0 16px;font-size:13px"><strong>Địa chỉ:</strong> ${escapeHtml(order.addressMasked || '—')}</p>
    <table style="width:100%;border-collapse:collapse;font-size:13px">
      <thead><tr style="background:#f3f4f6">
        <th style="padding:8px;text-align:left">Sản phẩm</th>
        <th style="padding:8px;text-align:center">SL</th>
        <th style="padding:8px;text-align:right">Thành tiền</th>
      </tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <p style="text-align:right;font-size:16px;margin-top:16px"><strong>Tổng cộng: ${escapeHtml(fmtVnd(order.totalVnd))}</strong></p>
    <p style="font-size:12px;color:#6b7280;margin-top:20px">Trạng thái thanh toán: ${escapeHtml(order.paymentStatus)} · Giao hàng: ${escapeHtml(order.deliveryStatus)}</p>
  </body></html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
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

export const B2bSelfServiceReorderTab: React.FC = () => {
  const [subMode, setSubMode] = useState<'track' | 'reorder' | 'quote' | 'rma'>('track');
  const [liveStockMap, setLiveStockMap] = useState<Record<string, { qtyAvailable: number; stockState: 'in_stock' | 'low_stock' | 'preorder' }>>({});

  // Order Track state
  const [trackCode, setTrackCode] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackError, setTrackError] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<UnifiedTrackedOrder | null>(null);
  const [trackedSource, setTrackedSource] = useState<string>('');

  // B2B Reorder state
  const [b2bPhone, setB2bPhone] = useState('');
  const [b2bAnchorCode, setB2bAnchorCode] = useState('');
  const [b2bBusy, setB2bBusy] = useState(false);
  const [b2bError, setB2bError] = useState('');
  const [b2bPartner, setB2bPartner] = useState('');
  const [b2bHistory, setB2bHistory] = useState<B2bHistoryOrder[]>([]);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [reorderSuccess, setReorderSuccess] = useState<string>('');

  // Quote Callback state
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadCompany, setLeadCompany] = useState('');
  const [leadNote, setLeadNote] = useState('');
  const [leadBusy, setLeadBusy] = useState(false);
  const [leadResult, setLeadResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // RMA Support Ticket state
  const [rmaOrderCode, setRmaOrderCode] = useState('');
  const [rmaPhone, setRmaPhone] = useState('');
  const [rmaReason, setRmaReason] = useState<'damaged' | 'wrong_item' | 'grind_change' | 'quality' | 'other'>('damaged');
  const [rmaDesc, setRmaDesc] = useState('');
  const [rmaImage, setRmaImage] = useState<string>('');
  const [rmaBusy, setRmaBusy] = useState(false);
  const [rmaMsg, setRmaMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [rmaTickets, setRmaTickets] = useState<Array<{ code: string; orderCode: string; reason: string; status: string; resolutionNote: string; updatedAt: string }>>([]);

  useEffect(() => {
    if (subMode !== 'reorder') return;
    fetch('/api/public/inventory/live')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!Array.isArray(d?.items)) return;
        const next: Record<string, { qtyAvailable: number; stockState: 'in_stock' | 'low_stock' | 'preorder' }> = {};
        for (const it of d.items) {
          if (it?.sku) next[String(it.sku).toUpperCase()] = { qtyAvailable: Number(it.qtyAvailable || 0), stockState: it.stockState };
        }
        setLiveStockMap(next);
      })
      .catch(() => {});
  }, [subMode]);

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackedOrder(null);
    setTrackBusy(true);
    try {
      const res = await fetch('/api/public/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderCode: trackCode.trim(), phone: trackPhone.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.order) {
        setTrackError(data.error || 'Không tìm thấy đơn hàng phù hợp.');
        return;
      }
      setTrackedOrder(data.order as UnifiedTrackedOrder);
      setTrackedSource(data.source === 'erp' ? 'Hệ thống Sỉ/ERP' : 'Đơn hàng Website');
    } catch {
      setTrackError('Lỗi kết nối máy chủ, vui lòng thử lại.');
    } finally {
      setTrackBusy(false);
    }
  };

  const handleB2bLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setB2bError('');
    setReorderSuccess('');
    setB2bBusy(true);
    try {
      const res = await fetch('/api/public/b2b/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: b2bPhone.trim(), orderCode: b2bAnchorCode.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setB2bHistory([]);
        setB2bPartner('');
        setB2bError(data.error || 'Không xác thực được thông tin đối tác.');
        return;
      }
      setB2bPartner(data.partnerName || 'Đối tác B2B');
      setB2bHistory(Array.isArray(data.orders) ? data.orders : []);
    } catch {
      setB2bError('Không kết nối được máy chủ.');
    } finally {
      setB2bBusy(false);
    }
  };

  const handleReorder = async (order: B2bHistoryOrder) => {
    setReorderingId(order.id);
    setB2bError('');
    setReorderSuccess('');
    try {
      const res = await fetch('/api/public/b2b/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: b2bPhone.trim(),
          sourceOrderId: order.id,
          note: `Đặt lại qua cổng khách sỉ từ đơn ${order.code}`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setB2bError(data.error || 'Không tạo được đơn đặt lại.');
        return;
      }
      setReorderSuccess(data.message || `Đã tạo đơn mới ${data.order?.code || ''} thành công!`);
    } catch {
      setB2bError('Lỗi kết nối khi gửi đơn đặt lại.');
    } finally {
      setReorderingId(null);
    }
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadResult(null);
    setLeadBusy(true);
    try {
      const res = await fetch('/api/public/leads/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'b2b_quote',
          customerName: leadName.trim(),
          phone: leadPhone.trim(),
          companyName: leadCompany.trim(),
          note: leadNote.trim(),
          itemsSummary: leadNote.trim().slice(0, 120) || 'Yêu cầu báo giá sỉ / mẫu thử cà phê',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setLeadResult({ ok: false, msg: data.error || 'Không gửi được yêu cầu.' });
        return;
      }
      setLeadResult({ ok: true, msg: data.message || 'Đã ghi nhận yêu cầu báo giá!' });
      setLeadNote('');
    } catch {
      setLeadResult({ ok: false, msg: 'Lỗi kết nối máy chủ.' });
    } finally {
      setLeadBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#EFECE4] p-1 dark:bg-[#16221C]">
        {[
          { id: 'track' as const, label: 'Tra cứu bảo mật (Web & ERP)', icon: Search },
          { id: 'reorder' as const, label: 'Đặt lại đơn sỉ B2B', icon: RefreshCw },
          { id: 'rma' as const, label: 'Đổi trả / Hỗ trợ', icon: LifeBuoy },
          { id: 'quote' as const, label: 'Nhận báo giá sỉ', icon: PhoneCall },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubMode(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#00552B] text-white shadow-xs'
                  : 'text-[#202020]/75 hover:text-[#202020] dark:text-[#F1EFEA]/75 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {subMode === 'track' && (
        <div className="space-y-4 rounded-xl border border-[#202020]/10 bg-white p-4 dark:border-white/10 dark:bg-[#13201A]">
          <div className="flex items-start gap-2 text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#00552B] dark:text-[#C6A667]" />
            <span>
              Nhập mã đơn (Website hoặc mã <strong>SO-...</strong> của kênh sỉ ERP) kèm tối thiểu 4 số cuối SĐT để xem tiến độ rang xay &amp; in biên nhận an toàn.
            </span>
          </div>

          <form onSubmit={handleTrackSubmit} className="grid gap-2.5 sm:grid-cols-[1fr_180px_auto]">
            <input
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder="Mã đơn hàng (VD: ROAR-... hoặc SO-...)"
              className="rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs text-[#202020] focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
              required
            />
            <input
              value={trackPhone}
              onChange={(e) => setTrackPhone(e.target.value)}
              placeholder="4 số cuối / SĐT đặt"
              className="rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs text-[#202020] focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
              required
            />
            <button
              type="submit"
              disabled={trackBusy}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00552B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003D25] disabled:opacity-60 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{trackBusy ? 'Đang tìm...' : 'Tra cứu'}</span>
            </button>
          </form>

          {trackError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {trackError}
            </div>
          )}

          {trackedOrder && (
            <div className="space-y-4 rounded-xl border border-[#00552B]/20 bg-[#F8FAF8] p-4 dark:border-[#C6A667]/25 dark:bg-[#0D1712]">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    {trackedSource}
                  </div>
                  <div className="text-base font-bold text-[#202020] dark:text-white">
                    {trackedOrder.code} — {trackedOrder.customerName}
                  </div>
                  <div className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {trackedOrder.phoneMasked} · {trackedOrder.addressMasked || 'Nhận tại kho / Theo thỏa thuận'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#00552B] dark:text-[#C6A667]">
                    {fmtVnd(trackedOrder.totalVnd)}
                  </span>
                  <button
                    type="button"
                    onClick={() => printSafeReceipt(trackedOrder)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#202020]/15 bg-white px-2.5 py-1.5 text-xs font-medium text-[#202020] hover:border-[#00552B] cursor-pointer dark:border-white/15 dark:bg-[#16221C] dark:text-white"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>In biên nhận</span>
                  </button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-4">
                {trackedOrder.timeline.map((step, i) => (
                  <div
                    key={step.key}
                    className={`rounded-lg border p-2.5 ${
                      step.done
                        ? 'border-[#00552B]/30 bg-white dark:border-[#C6A667]/35 dark:bg-[#16221C]'
                        : 'border-dashed border-[#202020]/15 bg-transparent opacity-60 dark:border-white/15'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#202020] dark:text-white">
                      {i === 0 ? (
                        <ClipboardList className="h-3.5 w-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      ) : i === 1 ? (
                        <Coffee className="h-3.5 w-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      ) : i === 2 ? (
                        <Truck className="h-3.5 w-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      )}
                      <span>{step.label}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      {step.detail}
                    </div>
                  </div>
                ))}
              </div>

              {trackedOrder.items.length > 0 && (
                <div className="divide-y divide-[#202020]/10 rounded-lg border border-[#202020]/10 bg-white text-xs dark:divide-white/10 dark:border-white/10 dark:bg-[#16221C]">
                  {trackedOrder.items.map((it, idx) => (
                    <div key={`${it.sku}_${idx}`} className="flex items-center justify-between gap-2 px-3 py-2">
                      <div className="min-w-0 truncate font-medium text-[#202020] dark:text-white">
                        {it.name} {it.sku ? `(${it.sku})` : ''}
                      </div>
                      <div className="shrink-0 text-[#202020]/70 dark:text-[#F1EFEA]/70">
                        {it.qty} {it.unit} · <strong className="text-[#202020] dark:text-white">{fmtVnd(it.lineTotalVnd)}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {subMode === 'reorder' && (
        <div className="space-y-4 rounded-xl border border-[#202020]/10 bg-white p-4 dark:border-white/10 dark:bg-[#13201A]">
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
            Dành cho quán cà phê, đại lý &amp; đối tác doanh nghiệp: xác thực bằng SĐT và 1 mã đơn sỉ gần nhất để xem lịch sử và bấm <strong>Đặt lại đơn cũ</strong> đẩy thẳng vào hệ thống ERP.
          </p>

          <form onSubmit={handleB2bLookup} className="grid gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
            <input
              value={b2bPhone}
              onChange={(e) => setB2bPhone(e.target.value)}
              placeholder="Số điện thoại đối tác (VD: 090...)"
              className="rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs text-[#202020] focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
              required
            />
            <input
              value={b2bAnchorCode}
              onChange={(e) => setB2bAnchorCode(e.target.value)}
              placeholder="Mã đơn sỉ gần nhất (VD: SO-...)"
              className="rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs text-[#202020] focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
              required
            />
            <button
              type="submit"
              disabled={b2bBusy}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00552B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003D25] disabled:opacity-60 cursor-pointer"
            >
              <Package className="h-3.5 w-3.5" />
              <span>{b2bBusy ? 'Đang tải...' : 'Mở lịch sử'}</span>
            </button>
          </form>

          {b2bError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {b2bError}
            </div>
          )}

          {reorderSuccess && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{reorderSuccess}</span>
            </div>
          )}

          {b2bHistory.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                Đối tác: {b2bPartner} ({b2bHistory.length} đơn gần đây)
              </div>
              {b2bHistory.map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-col gap-2 rounded-lg border border-[#202020]/10 bg-[#FAF9F5] p-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-[#0D1712]"
                >
                  <div className="min-w-0 space-y-0.5 text-xs">
                    <div className="font-bold text-[#202020] dark:text-white">
                      {ord.code} · {fmtVnd(ord.totalVnd)}
                    </div>
                    <div className="text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      {ord.lines.map((l) => `${l.productName} ×${l.qty}`).slice(0, 3).join(', ')}
                      {ord.lines.length > 3 ? ` +${ord.lines.length - 3} món` : ''}
                    </div>
                    <div className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                      {ord.createdAt ? new Date(ord.createdAt).toLocaleDateString('vi-VN') : ''} · TT: {ord.paymentStatus}
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {ord.lines.slice(0, 3).map((l) => {
                        const st = liveStockMap[l.sku.toUpperCase()];
                        if (!st) return null;
                        return (
                          <span
                            key={l.id}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              st.stockState === 'in_stock'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : st.stockState === 'low_stock'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                  : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {l.sku}: {st.stockState === 'in_stock' ? `Còn ${st.qtyAvailable}` : st.stockState === 'low_stock' ? `Sắp hết (${st.qtyAvailable})` : 'Đặt trước mẻ rang'}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={reorderingId === ord.id}
                    onClick={() => handleReorder(ord)}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#C6A667] px-3 py-1.5 text-xs font-bold text-[#111111] hover:bg-[#D5B77B] disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${reorderingId === ord.id ? 'animate-spin' : ''}`} />
                    <span>{reorderingId === ord.id ? 'Đang tạo...' : 'Đặt lại đơn này'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subMode === 'rma' && (
        <div className="space-y-4 rounded-xl border border-[#202020]/10 bg-white p-4 dark:border-white/10 dark:bg-[#13201A]">
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
            Cần đổi trả, báo lỗi vận chuyển/đóng gói hoặc đổi cỡ xay? Yêu cầu nối thẳng vào CSKH ERP (cam kết phản hồi trong 24h).
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setRmaMsg(null);
              setRmaBusy(true);
              try {
                const res = await fetch('/api/public/rma/tickets', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    orderCode: rmaOrderCode.trim(),
                    phone: rmaPhone.trim(),
                    reason: rmaReason,
                    description: rmaDesc.trim(),
                    imageDataUrl: rmaImage || undefined,
                  }),
                });
                const d = await res.json().catch(() => ({}));
                if (!res.ok || !d?.ok) {
                  setRmaMsg({ ok: false, text: d.error || 'Không gửi được yêu cầu hỗ trợ.' });
                  return;
                }
                setRmaMsg({ ok: true, text: d.message || 'Đã tạo phiếu hỗ trợ thành công!' });
                setRmaDesc('');
                setRmaImage('');
              } catch {
                setRmaMsg({ ok: false, text: 'Lỗi kết nối máy chủ.' });
              } finally {
                setRmaBusy(false);
              }
            }}
            className="space-y-2.5"
          >
            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                value={rmaOrderCode}
                onChange={(e) => setRmaOrderCode(e.target.value)}
                placeholder="Mã đơn (ROAR-... / SO-...)"
                className="rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
                required
              />
              <input
                value={rmaPhone}
                onChange={(e) => setRmaPhone(e.target.value)}
                placeholder="SĐT đặt hàng"
                className="rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
                required
              />
              <select
                value={rmaReason}
                onChange={(e) => setRmaReason(e.target.value as typeof rmaReason)}
                className="rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
              >
                <option value="damaged">Hư hỏng / rách bao bì</option>
                <option value="wrong_item">Giao nhầm sản phẩm</option>
                <option value="grind_change">Đổi cỡ xay / quy cách</option>
                <option value="quality">Chất lượng / hương vị</option>
                <option value="other">Hỗ trợ khác</option>
              </select>
            </div>
            <textarea
              value={rmaDesc}
              onChange={(e) => setRmaDesc(e.target.value)}
              rows={2}
              placeholder="Mô tả chi tiết tình trạng đơn hàng..."
              className="w-full rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
              required
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-1.5 text-xs font-medium cursor-pointer hover:border-[#00552B] dark:border-white/15 dark:bg-[#0D1712]">
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{rmaImage ? 'Đã đính kèm ảnh' : 'Đính kèm ảnh (JPG/PNG/WebP ≤1.5MB)'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 1_500_000) {
                      setRmaMsg({ ok: false, text: 'Ảnh tối đa 1.5 MB.' });
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => setRmaImage(String(reader.result || ''));
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              <button
                type="submit"
                disabled={rmaBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#003D25] disabled:opacity-60 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{rmaBusy ? 'Đang gửi...' : 'Gửi phiếu hỗ trợ'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch(
                    `/api/public/rma/tickets/lookup?orderCode=${encodeURIComponent(rmaOrderCode.trim())}&phone=${encodeURIComponent(rmaPhone.trim())}`
                  );
                  const d = await res.json().catch(() => ({}));
                  if (res.ok && Array.isArray(d?.tickets)) {
                    setRmaTickets(d.tickets);
                    if (d.tickets.length === 0) setRmaMsg({ ok: false, text: 'Chưa có phiếu hỗ trợ nào cho đơn này.' });
                  } else {
                    setRmaMsg({ ok: false, text: d.error || 'Nhập mã đơn & SĐT để kiểm tra.' });
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#202020]/15 px-3 py-1.5 text-xs font-medium hover:border-[#00552B] cursor-pointer dark:border-white/15"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Tra tiến độ phiếu</span>
              </button>
            </div>
          </form>
          {rmaMsg && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                rmaMsg.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
              }`}
            >
              {rmaMsg.text}
            </div>
          )}
          {rmaTickets.length > 0 && (
            <div className="space-y-2">
              {rmaTickets.map((tk) => (
                <div key={tk.code} className="rounded-lg border border-[#202020]/10 bg-[#FAF9F5] p-3 text-xs dark:border-white/10 dark:bg-[#0D1712]">
                  <div className="flex items-center justify-between gap-2 font-bold">
                    <span>{tk.code} · Đơn {tk.orderCode}</span>
                    <span className="text-[#00552B] dark:text-[#C6A667]">{tk.status}</span>
                  </div>
                  {tk.resolutionNote && <div className="mt-1 text-[#202020]/70 dark:text-white/70">Phản hồi: {tk.resolutionNote}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subMode === 'quote' && (
        <form
          onSubmit={handleLeadSubmit}
          className="space-y-3 rounded-xl border border-[#202020]/10 bg-white p-4 dark:border-white/10 dark:bg-[#13201A]"
        >
          <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
            Cần bảng giá sỉ theo sản lượng hoặc gửi mẫu thử cà phê rang mộc? Thông tin sẽ được chuyển thẳng thành lịch gọi lại trong hệ thống ERP của ROAR COFFEE.
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              value={leadName}
              onChange={(e) => setLeadName(e.target.value)}
              placeholder="Họ tên người liên hệ *"
              className="rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs text-[#202020] focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
              required
            />
            <input
              value={leadPhone}
              onChange={(e) => setLeadPhone(e.target.value)}
              placeholder="Số điện thoại / Zalo *"
              className="rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs text-[#202020] focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
              required
            />
          </div>
          <input
            value={leadCompany}
            onChange={(e) => setLeadCompany(e.target.value)}
            placeholder="Tên quán / Công ty / Đại lý (tùy chọn)"
            className="w-full rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs text-[#202020] focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
          />
          <textarea
            value={leadNote}
            onChange={(e) => setLeadNote(e.target.value)}
            rows={2}
            placeholder="Nhu cầu dự kiến (số kg/tháng, gu rang espresso/phin, yêu cầu mẫu thử...)"
            className="w-full rounded-lg border border-[#202020]/15 bg-[#FAF9F5] px-3 py-2 text-xs text-[#202020] focus:border-[#00552B] focus:outline-none dark:border-white/15 dark:bg-[#0D1712] dark:text-white"
          />
          {leadResult && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs ${
                leadResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
              }`}
            >
              {leadResult.msg}
            </div>
          )}
          <button
            type="submit"
            disabled={leadBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003D25] disabled:opacity-60 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{leadBusy ? 'Đang gửi...' : 'Gửi yêu cầu báo giá'}</span>
          </button>
        </form>
      )}
    </div>
  );
};
