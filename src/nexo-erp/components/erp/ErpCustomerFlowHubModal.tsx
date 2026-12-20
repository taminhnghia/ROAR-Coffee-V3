import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Copy,
  ExternalLink,
  FilePlus2,
  LifeBuoy,
  Link2,
  MessageSquare,
  Package,
  PhoneCall,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { ErpOpsWave3Tabs, type Wave3TabId } from './ErpOpsWave3Tabs';

interface OverviewResponse {
  ok: boolean;
  notifications: Array<{
    id: string;
    orderCode: string;
    customerName: string;
    customerPhoneMasked: string;
    customerEmail?: string;
    channel: string;
    eventLabel: string;
    messageText: string;
    trackingUrl: string;
    status: 'sent' | 'queued_manual' | 'failed';
    providerNote: string;
    actorName: string;
    createdAt: string;
  }>;
  reconciledPayments: Array<{
    id: string;
    referenceCode: string;
    orderCode: string;
    orderSource: string;
    amountVnd: number;
    gateway: string;
    transferContent: string;
    matchedCustomerName?: string;
    status: string;
    mode: string;
    actorName: string;
    createdAt: string;
  }>;
  webLeads: Array<{
    id: string;
    source: string;
    customerName: string;
    phone: string;
    companyName?: string;
    itemsSummary: string;
    estimatedTotalVnd: number;
    erpLeadCode?: string;
    createdAt: string;
  }>;
  config: {
    vietqrWebhookConfigured: boolean;
    zaloConfigured: boolean;
    emailConfigured: boolean;
  };
  stats: {
    totalNotifications: number;
    totalReconciled: number;
    totalReconciledVnd: number;
    totalWebLeads: number;
    openWebTasks: number;
  };
  recentSalesOrders: Array<{
    id: string;
    code: string;
    customerName: string;
    customerPhone: string;
    totalVnd: number;
    status: string;
    deliveryStatus: string;
    paymentStatus: string;
  }>;
}

interface ErpCustomerFlowHubModalProps {
  open: boolean;
  onClose: () => void;
  isManager: boolean;
  onRefreshErpState: () => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export const ErpCustomerFlowHubModal: React.FC<ErpCustomerFlowHubModalProps> = ({
  open,
  onClose,
  isManager,
  onRefreshErpState,
}) => {
  const [tab, setTab] = useState<'leads' | 'notify' | 'vietqr' | 'portal' | Wave3TabId>('leads');
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string>('');
  const [errMsg, setErrMsg] = useState<string>('');

  // Notify composer
  const [ntfOrderCode, setNtfOrderCode] = useState('');
  const [ntfChannel, setNtfChannel] = useState<'zalo' | 'email' | 'both'>('zalo');
  const [ntfEvent, setNtfEvent] = useState('Đang rang & đóng gói mẻ mới');
  const [ntfNote, setNtfNote] = useState('');
  const [ntfBusy, setNtfBusy] = useState(false);

  // Manual VietQR reconcile
  const [vqrContent, setVqrContent] = useState('');
  const [vqrAmount, setVqrAmount] = useState('');
  const [vqrRef, setVqrRef] = useState('');
  const [vqrGateway, setVqrGateway] = useState('VietQR/VCB');
  const [vqrBusy, setVqrBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrMsg('');
    try {
      const res = await memberAuthFetch('/api/erp/customer-flows/overview');
      const parsed = await safeReadApiJson<Record<string, unknown>>(res);
      const payload = parsed.data as unknown as (OverviewResponse & { error?: string }) | null;
      if (!res.ok || parsed.errorText || !payload?.ok) {
        setErrMsg(parsed.errorText || payload?.error || 'Không tải được dữ liệu tương tác khách hàng.');
        return;
      }
      setData(payload);
      if (!ntfOrderCode && payload.recentSalesOrders?.[0]?.code) {
        setNtfOrderCode(payload.recentSalesOrders[0].code);
      }
    } catch {
      setErrMsg('Lỗi kết nối máy chủ ERP.');
    } finally {
      setLoading(false);
    }
  }, [ntfOrderCode]);

  useEffect(() => {
    if (open) {
      void loadOverview();
    }
  }, [open, loadOverview]);

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3500);
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showNotice(`Đã sao chép ${label}`);
    } catch {
      showNotice('Không thể tự sao chép, vui lòng copy thủ công.');
    }
  };

  const handleSendNotify = async (e: React.FormEvent) => {
    e.preventDefault();
    setNtfBusy(true);
    setErrMsg('');
    try {
      const res = await memberAuthFetch('/api/erp/customer-flows/notifications/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderCode: ntfOrderCode.trim(),
          channel: ntfChannel,
          eventLabel: ntfEvent.trim(),
          extraNote: ntfNote.trim(),
        }),
      });
      const parsed = await safeReadApiJson<{ ok?: boolean; error?: string; notification?: { status?: string } }>(res);
      if (!res.ok || !parsed.data?.ok) {
        setErrMsg(parsed.errorText || parsed.data?.error || 'Không gửi được thông báo.');
        return;
      }
      showNotice(
        parsed.data.notification?.status === 'sent'
          ? 'Đã gửi thông báo trạng thái đơn tới khách!'
          : 'Đã soạn & lưu tin nhắn (sẵn sàng sao chép gửi Zalo/Email).'
      );
      setNtfNote('');
      await loadOverview();
    } finally {
      setNtfBusy(false);
    }
  };

  const handleQuickOrderStage = async (orderCode: string, deliveryStatus: 'confirmed' | 'dispatched' | 'delivered') => {
    if (!isManager) {
      setErrMsg('Thao tác cập nhật trạng thái đơn yêu cầu quyền Quản trị.');
      return;
    }
    setErrMsg('');
    const res = await memberAuthFetch('/api/erp/customer-flows/order-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderCode, deliveryStatus, notify: true }),
    });
    const parsed = await safeReadApiJson<{ ok?: boolean; error?: string }>(res);
    if (!res.ok || !parsed.data?.ok) {
      setErrMsg(parsed.errorText || parsed.data?.error || 'Không cập nhật được trạng thái đơn.');
      return;
    }
    showNotice(`Đã cập nhật ${orderCode} & tạo thông báo khách hàng!`);
    onRefreshErpState();
    await loadOverview();
  };

  const handleReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    setVqrBusy(true);
    setErrMsg('');
    try {
      const res = await memberAuthFetch('/api/erp/customer-flows/reconcile/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transferContent: vqrContent.trim(),
          amountVnd: Number(vqrAmount || 0),
          referenceCode: vqrRef.trim(),
          gateway: vqrGateway.trim(),
        }),
      });
      const parsed = await safeReadApiJson<{
        ok?: boolean;
        duplicate?: boolean;
        error?: string;
        record?: { status?: string; orderCode?: string };
      }>(res);
      if (!res.ok || !parsed.data?.ok) {
        setErrMsg(parsed.errorText || parsed.data?.error || 'Đối soát thất bại.');
        return;
      }
      if (parsed.data.duplicate) {
        showNotice('Mã giao dịch này đã được đối soát trước đó (chống ghi trùng).');
      } else if (parsed.data.record?.status === 'reconciled') {
        showNotice(`Đối soát thành công đơn ${parsed.data.record.orderCode}!`);
        onRefreshErpState();
        setVqrContent('');
        setVqrAmount('');
        setVqrRef('');
      } else {
        showNotice(`Đã lưu đối soát (${parsed.data.record?.status || 'kiểm tra lại'}).`);
      }
      await loadOverview();
    } finally {
      setVqrBusy(false);
    }
  };

  if (!open) return null;

  const portalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/orders/track` : 'https://roarcoffee.vn/orders/track';

  return (
    <div
      className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Trung tâm Tương tác Khách hàng &amp; Web ↔ ERP</span>
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Lead Web · Nhắc việc B2B · Thông báo Zalo/Email · Đối soát VietQR tự động · Cổng tra cứu đơn
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Làm mới"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Đóng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[10px] font-medium text-slate-500">Lead Web &amp; Giỏ bỏ quên</div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">{data?.stats.totalWebLeads ?? 0}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[10px] font-medium text-slate-500">Nhắc gọi lại đang mở</div>
            <div className="text-sm font-bold text-amber-600 dark:text-amber-400">{data?.stats.openWebTasks ?? 0}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[10px] font-medium text-slate-500">Thông báo Zalo/Email</div>
            <div className="text-sm font-bold text-sky-600 dark:text-sky-400">{data?.stats.totalNotifications ?? 0}</div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[10px] font-medium text-slate-500">Đã đối soát VietQR</div>
            <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
              {fmtVnd(data?.stats.totalReconciledVnd ?? 0)}
            </div>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-5 pt-2.5 dark:border-slate-800">
          {[
            { id: 'leads' as const, label: 'Lead Web', icon: PhoneCall },
            { id: 'inventory' as const, label: 'Tồn kho 2 chiều', icon: Package },
            { id: 'quotes' as const, label: 'Báo giá VietQR', icon: FilePlus2 },
            { id: 'rma' as const, label: 'Đổi trả RMA', icon: LifeBuoy },
            { id: 'subs' as const, label: 'Định kỳ', icon: CalendarClock },
            { id: 'c360' as const, label: 'KH 360°', icon: Users },
            { id: 'carriers' as const, label: 'Vận đơn & Hàng đợi', icon: Truck },
            { id: 'notify' as const, label: 'Zalo / Email', icon: MessageSquare },
            { id: 'vietqr' as const, label: 'Đối soát QR', icon: QrCode },
            { id: 'portal' as const, label: 'Cổng KH', icon: Link2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-600 text-emerald-700 dark:border-emerald-400 dark:text-emerald-300'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Banners */}
        {(toast || errMsg) && (
          <div className="space-y-1.5 px-5 pt-3">
            {toast && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{toast}</span>
              </div>
            )}
            {errMsg && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {errMsg}
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {tab === 'leads' && (
            <div className="space-y-3">
              {(data?.webLeads || []).length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-700">
                  Chưa có yêu cầu giỏ hàng bỏ quên hoặc báo giá B2B nào từ website. Khi khách gửi form ở giỏ hàng hoặc trang Tra cứu đơn, nhắc gọi lại sẽ xuất hiện ngay tại đây và trong mục Công việc ERP.
                </div>
              ) : (
                data!.webLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {lead.customerName} {lead.companyName ? `— ${lead.companyName}` : ''}
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                        {lead.erpLeadCode || lead.source}
                      </span>
                    </div>
                    <div className="mt-1 text-slate-600 dark:text-slate-300">
                      SĐT: {lead.phone} · {lead.itemsSummary}
                      {lead.estimatedTotalVnd > 0 ? ` · Ước tính ${fmtVnd(lead.estimatedTotalVnd)}` : ''}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {new Date(lead.createdAt).toLocaleString('vi-VN')} · Đã tự tạo lịch nhắc gọi lại cho Phòng Kinh doanh B2B
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'notify' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className={`rounded-md px-2 py-0.5 font-semibold ${data?.config.zaloConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  Zalo ZNS: {data?.config.zaloConfigured ? 'Đã kết nối tự động' : 'Chế độ sao chép thủ công'}
                </span>
                <span className={`rounded-md px-2 py-0.5 font-semibold ${data?.config.emailConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  Email Resend: {data?.config.emailConfigured ? 'Đã kết nối tự động' : 'Chế độ sao chép thủ công'}
                </span>
              </div>

              <form onSubmit={handleSendNotify} className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                <div className="font-semibold text-slate-900 dark:text-white">Gửi cập nhật trạng thái đơn cho khách</div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    value={ntfOrderCode}
                    onChange={(e) => setNtfOrderCode(e.target.value)}
                    list="erp-so-codes-datalist"
                    placeholder="Mã đơn (VD: SO-...)"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                    required
                  />
                  <datalist id="erp-so-codes-datalist">
                    {(data?.recentSalesOrders || []).map((o) => (
                      <option key={o.id} value={o.code}>{o.customerName}</option>
                    ))}
                  </datalist>
                  <select
                    value={ntfChannel}
                    onChange={(e) => setNtfChannel(e.target.value as 'zalo' | 'email' | 'both')}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="zalo">Zalo ZNS / Zalo</option>
                    <option value="email">Email</option>
                    <option value="both">Cả Zalo &amp; Email</option>
                  </select>
                  <input
                    value={ntfEvent}
                    onChange={(e) => setNtfEvent(e.target.value)}
                    placeholder="Nội dung trạng thái"
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                    required
                  />
                </div>
                <input
                  value={ntfNote}
                  onChange={(e) => setNtfNote(e.target.value)}
                  placeholder="Ghi chú thêm (mã vận đơn, giờ giao dự kiến...)"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={ntfBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>{ntfBusy ? 'Đang xử lý...' : 'Tạo & Gửi thông báo'}</span>
                  </button>
                  {isManager && ntfOrderCode && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleQuickOrderStage(ntfOrderCode, 'dispatched')}
                        className="rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1.5 font-semibold text-sky-700 hover:bg-sky-100 cursor-pointer dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                      >
                        Chuyển Đang giao + Báo khách
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleQuickOrderStage(ntfOrderCode, 'delivered')}
                        className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                      >
                        Đã giao xong + Báo khách
                      </button>
                    </>
                  )}
                </div>
              </form>

              <div className="space-y-2">
                {(data?.notifications || []).map((n) => (
                  <div
                    key={n.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {n.orderCode} · {n.customerName} ({n.customerPhoneMasked || n.customerEmail || '—'})
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            n.status === 'sent'
                              ? 'bg-emerald-100 text-emerald-800'
                              : n.status === 'failed'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {n.status === 'sent' ? 'Đã gửi tự động' : n.status === 'failed' ? 'Lỗi gửi' : 'Chờ gửi thủ công'}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleCopy(n.messageText, `nội dung đơn ${n.orderCode}`)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] hover:bg-slate-100 cursor-pointer dark:border-slate-700"
                        >
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </button>
                      </div>
                    </div>
                    <pre className="mt-1.5 whitespace-pre-wrap rounded bg-slate-50 p-2 font-sans text-[11px] text-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      {n.messageText}
                    </pre>
                    <div className="mt-1 text-[10px] text-slate-400">
                      {n.providerNote} · {new Date(n.createdAt).toLocaleString('vi-VN')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'vietqr' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50">
                <div className="flex items-center gap-2">
                  <ShieldCheck className={`h-4 w-4 ${data?.config.vietqrWebhookConfigured ? 'text-emerald-600' : 'text-amber-500'}`} />
                  <span>
                    Webhook tự động <code>/api/webhooks/vietqr</code>:{' '}
                    <strong>{data?.config.vietqrWebhookConfigured ? 'Đang bật (xác thực secret)' : 'Chưa đặt ROAR_VIETQR_WEBHOOK_SECRET'}</strong>
                  </span>
                </div>
              </div>

              {isManager ? (
                <form onSubmit={handleReconcile} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Đối soát nhanh giao dịch VietQR / Biến động số dư
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={vqrContent}
                      onChange={(e) => setVqrContent(e.target.value)}
                      placeholder="Nội dung CK (VD: ROAR thanh toan SO-ABC12)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                      required
                    />
                    <input
                      type="number"
                      min={1}
                      value={vqrAmount}
                      onChange={(e) => setVqrAmount(e.target.value)}
                      placeholder="Số tiền VND"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                      required
                    />
                    <input
                      value={vqrRef}
                      onChange={(e) => setVqrRef(e.target.value)}
                      placeholder="Mã giao dịch NH (chống đối soát trùng)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <input
                      value={vqrGateway}
                      onChange={(e) => setVqrGateway(e.target.value)}
                      placeholder="Ngân hàng / Cổng (VD: VCB / SePay)"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={vqrBusy}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>{vqrBusy ? 'Đang đối soát...' : 'Khớp lệnh & Ghi sổ quỹ 112'}</span>
                  </button>
                </form>
              ) : (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
                  Chỉ Quản trị / Kế toán trưởng mới có quyền đối soát VietQR thủ công.
                </div>
              )}

              <div className="space-y-2">
                {(data?.reconciledPayments || []).length === 0 ? (
                  <div className="py-6 text-center text-slate-400">Chưa có lịch sử đối soát VietQR.</div>
                ) : (
                  data!.reconciledPayments.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
                    >
                      <div>
                        <div className="font-bold text-slate-900 dark:text-white">
                          {r.orderCode} · {fmtVnd(r.amountVnd)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Ref: {r.referenceCode} · {r.gateway} ({r.mode}) · {r.matchedCustomerName || r.transferContent}
                        </div>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          r.status === 'reconciled'
                            ? 'bg-emerald-100 text-emerald-800'
                            : r.status === 'already_paid'
                              ? 'bg-sky-100 text-sky-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.status === 'reconciled'
                          ? 'Đã khớp & gạch nợ'
                          : r.status === 'already_paid'
                            ? 'Đã thanh toán trước'
                            : r.status === 'amount_insufficient'
                              ? 'Thiếu tiền'
                              : 'Chưa khớp mã đơn'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'portal' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  Cổng Tra cứu Đơn &amp; Đặt lại hàng B2B cho Khách hàng
                </div>
                <p className="mt-1 text-slate-600 dark:text-slate-300">
                  Gửi đường dẫn này qua Zalo/Email để khách lẻ &amp; đại lý tự theo dõi hành trình rang xay, in biên nhận và đặt lại đơn cũ đẩy thẳng vào ERP:
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <code className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-emerald-400">
                    {portalUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopy(portalUrl, 'link cổng tra cứu đơn')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>Sao chép link</span>
                  </button>
                  <a
                    href="/orders/track"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Mở xem thử</span>
                  </a>
                </div>
              </div>
            </div>
          )}

          {(tab === 'inventory' ||
            tab === 'quotes' ||
            tab === 'rma' ||
            tab === 'subs' ||
            tab === 'c360' ||
            tab === 'carriers') && (
            <ErpOpsWave3Tabs
              tab={tab}
              isManager={isManager}
              recentOrders={(data?.recentSalesOrders || []).map((o) => ({
                code: o.code,
                customerName: o.customerName,
              }))}
              onNotice={showNotice}
              onError={setErrMsg}
              onRefreshErpState={onRefreshErpState}
            />
          )}
        </div>
      </div>
    </div>
  );
};
