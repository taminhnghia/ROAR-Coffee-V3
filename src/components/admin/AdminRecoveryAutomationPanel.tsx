import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  RefreshCw,
  Save,
  Send,
  Webhook,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { formatVndNumber } from '../../lib/currencyFormat';

interface RecoveryOverviewPayload {
  config: {
    webhookUrl: string;
    hasWebhookSecret: boolean;
    zaloOaUrl: string;
    voucherCode: string;
    delayMinutes: number;
    messageTemplate: string;
  };
  stats: {
    unpaidOrderCount: number;
    unpaidTotalVnd: number;
    abandonedCartCount: number;
    abandonedTotalVnd: number;
    totalDispatched: number;
  };
  unpaidOrders: Array<{
    id: number;
    order_code: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    total_vnd: number;
    payment_method: string;
    created_at: string;
  }>;
  abandonedCarts: Array<{
    session_key: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    item_count: number;
    subtotal_vnd: number;
    reminder_count: number;
    updated_at: string;
  }>;
  logs: Array<{
    id: number;
    target_type: string;
    target_ref: string;
    customer_name: string;
    customer_contact: string;
    delivery_status: string;
    response_note: string;
    created_at: string;
  }>;
}

export function AdminRecoveryAutomationPanel() {
  const { t } = useI18n();
  const [data, setData] = useState<RecoveryOverviewPayload | null>(null);
  const [loading, setLoading] = useState(false);

  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [voucherCode, setVoucherCode] = useState('ROAR10');
  const [delayMinutes, setDelayMinutes] = useState(30);
  const [messageTemplate, setMessageTemplate] = useState('');

  const [saving, setSaving] = useState(false);
  const [dispatchingRef, setDispatchingRef] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/recovery/overview', { credentials: 'include' });
      if (res.ok) {
        const payload = (await res.json()) as RecoveryOverviewPayload;
        setData(payload);
        setWebhookUrl(payload.config.webhookUrl || '');
        setVoucherCode(payload.config.voucherCode || 'ROAR10');
        setDelayMinutes(payload.config.delayMinutes || 30);
        setMessageTemplate(payload.config.messageTemplate || '');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/recovery/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          webhookUrl: webhookUrl.trim(),
          webhookSecret: webhookSecret.trim() || undefined,
          voucherCode: voucherCode.trim(),
          delayMinutes,
          messageTemplate,
        }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: out.error || t('Không thể lưu cấu hình.', 'Failed to save config.') });
        return;
      }
      setWebhookSecret('');
      await loadOverview();
      setNotice({
        type: 'ok',
        text: t(
          'Đã lưu cấu hình Webhook Zalo OA / Email & kịch bản khôi phục đơn.',
          'Saved recovery webhook & messaging configuration.'
        ),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDispatch = async (targetType: 'unpaid_order' | 'abandoned_cart' | 'test_ping', targetRef: string) => {
    setDispatchingRef(targetRef);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/recovery/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ targetType, targetRef }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'err', text: out.error || t('Gửi nhắc thất bại.', 'Dispatch failed.') });
        return;
      }
      setNotice({
        type: 'ok',
        text: `${targetRef}: ${out.responseNote || t('Đã gửi thông báo khôi phục.', 'Recovery dispatched.')}`,
      });
      await loadOverview();
    } finally {
      setDispatchingRef(null);
    }
  };

  const handleCopyZaloMessage = async (ref: string, name: string, amountVnd: number) => {
    const msg = (messageTemplate || 'Chào {{name}}, đơn {{ref}} ({{amount}}) vẫn đang chờ bạn tại ROAR COFFEE®! Dùng mã {{voucher}} nhé.')
      .replace(/\{\{name\}\}/g, name || 'bạn')
      .replace(/\{\{ref\}\}/g, ref)
      .replace(/\{\{amount\}\}/g, `${formatVndNumber(amountVnd)} ₫`)
      .replace(/\{\{voucher\}\}/g, voucherCode || 'ROAR10');
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedRef(ref);
      setTimeout(() => setCopiedRef((prev) => (prev === ref ? null : prev)), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6 max-w-5xl text-xs">
      {/* Header & KPI Strip */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100 dark:border-[#24382F]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#005B45] dark:text-[#6EE7B7] font-semibold">
              {t('Tự Động Hóa Chăm Sóc & Khôi Phục Doanh Thu', 'Revenue Recovery Automation')}
            </p>
            <h2 className="mt-1 font-serif text-xl sm:text-2xl text-slate-900 dark:text-slate-50">
              {t('Khôi Phục Đơn VietQR & Giỏ Hàng Bỏ Quên', 'Abandoned Cart & VietQR Recovery Hub')}
            </h2>
            <p className="mt-1 text-slate-500 dark:text-slate-400 max-w-2xl">
              {t(
                'Theo dõi đơn VietQR chưa thanh toán và giỏ hàng rời trang; gửi thông báo nhắc tự động qua Webhook (Zalo OA / n8n / Make / Email) hoặc sao chép nhanh tin nhắn Zalo.',
                'Monitor unpaid VietQR orders & abandoned carts and trigger instant Zalo OA / n8n / Email recovery webhooks.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27] font-medium"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('Làm mới', 'Refresh')}
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
          <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-[#101A16] border border-slate-100 dark:border-[#24382F]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('Đơn chờ chuyển khoản', 'Unpaid Orders')}
            </div>
            <div className="mt-1 font-serif text-2xl text-slate-900 dark:text-slate-50 tabular-nums">
              {data?.stats.unpaidOrderCount ?? '—'}
            </div>
            <div className="text-[11px] text-[#005B45] dark:text-[#6EE7B7] tabular-nums">
              {data ? `${formatVndNumber(data.stats.unpaidTotalVnd)} ₫` : ''}
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-[#101A16] border border-slate-100 dark:border-[#24382F]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('Giỏ hàng bỏ quên', 'Abandoned Carts')}
            </div>
            <div className="mt-1 font-serif text-2xl text-slate-900 dark:text-slate-50 tabular-nums">
              {data?.stats.abandonedCartCount ?? '—'}
            </div>
            <div className="text-[11px] text-[#005B45] dark:text-[#6EE7B7] tabular-nums">
              {data ? `${formatVndNumber(data.stats.abandonedTotalVnd)} ₫` : ''}
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-[#101A16] border border-slate-100 dark:border-[#24382F]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('Webhook Zalo / Email', 'Webhook Status')}
            </div>
            <div className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-50">
              {data?.config.webhookUrl ? t('Đã kết nối HTTPS', 'HTTPS Connected') : t('Chế độ Zalo / In-App', 'Zalo / In-App Mode')}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('Hỗ trợ n8n, Make, Zalo OA', 'n8n · Make · Zalo OA')}
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-[#101A16] border border-slate-100 dark:border-[#24382F]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('Lượt nhắc đã gửi', 'Reminders Sent')}
            </div>
            <div className="mt-1 font-serif text-2xl text-slate-900 dark:text-slate-50 tabular-nums">
              {data?.stats.totalDispatched ?? '—'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('Mã ưu đãi:', 'Voucher:')} {voucherCode}
            </div>
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs ${
            notice.type === 'ok'
              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Webhook & Template Form */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Webhook className="w-4 h-4 text-[#005B45] dark:text-[#6EE7B7]" />
          <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-50">
            {t('Kết nối Webhook Zalo OA / Email / n8n', 'Connect Zalo OA / Email / n8n Webhook')}
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              HTTPS Webhook Endpoint (n8n / Make / Zalo OA Relay)
            </label>
            <input
              type="url"
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://hook.eu2.make.com/..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#101A16] font-mono text-xs"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t('Bearer Secret Token (tùy chọn)', 'Bearer Secret Token (optional)')}
              {data?.config.hasWebhookSecret && (
                <span className="ml-2 text-emerald-600 font-normal">{t('• Đã lưu bảo mật', '• Stored securely')}</span>
              )}
            </label>
            <input
              type="password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder={data?.config.hasWebhookSecret ? '•••••••• (nhập mới để thay đổi)' : 'secret-token'}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#101A16] font-mono text-xs"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t('Mã giảm giá đính kèm khi nhắc', 'Recovery Incentive Voucher')}
            </label>
            <input
              type="text"
              value={voucherCode}
              onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#101A16] font-mono text-xs"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t('Ngưỡng thời gian nhắc (phút)', 'Trigger Delay (minutes)')}
            </label>
            <input
              type="number"
              min={5}
              max={1440}
              value={delayMinutes}
              onChange={(e) => setDelayMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#101A16] tabular-nums"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t('Mẫu tin nhắn nhắc khách (hỗ trợ {{name}}, {{ref}}, {{amount}}, {{voucher}})', 'Reminder Message Template')}
            </label>
            <textarea
              rows={2}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#101A16]"
            />
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={dispatchingRef === 'TEST-PING'}
            onClick={() => handleDispatch('test_ping', 'TEST-PING')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27] font-semibold"
          >
            <Send className="w-3.5 h-3.5" />
            {t('Gửi tín hiệu thử Webhook', 'Test Webhook Ping')}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#005B45] hover:bg-[#004635] text-white font-semibold disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? t('Đang lưu...', 'Saving...') : t('Lưu cấu hình', 'Save Config')}
          </button>
        </div>
      </form>

      {/* Unpaid VietQR Orders Table */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 sm:p-6">
        <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-50 mb-3">
          {t('Đơn hàng chờ thanh toán VietQR / Chuyển khoản', 'Pending VietQR / Bank Transfer Orders')}
        </h3>
        {!data?.unpaidOrders?.length ? (
          <p className="text-slate-500 dark:text-slate-400 py-4">
            {t('Hiện không có đơn hàng nào bị treo thanh toán.', 'No pending unpaid orders right now.')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#24382F]">
            {data.unpaidOrders.slice(0, 15).map((order) => (
              <div key={order.order_code} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    #{order.order_code} · {order.customer_name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {order.customer_phone || order.customer_email} ·{' '}
                    <strong className="text-[#005B45] dark:text-[#6EE7B7]">
                      {formatVndNumber(order.total_vnd)} ₫
                    </strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyZaloMessage(order.order_code, order.customer_name, order.total_vnd)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27]"
                  >
                    {copiedRef === order.order_code ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedRef === order.order_code ? t('Đã chép', 'Copied') : t('Chép Zalo', 'Copy Zalo')}
                  </button>
                  <button
                    type="button"
                    disabled={dispatchingRef === order.order_code}
                    onClick={() => handleDispatch('unpaid_order', order.order_code)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#005B45] hover:bg-[#004635] text-white font-semibold disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {t('Nhắc ngay', 'Send Reminder')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Abandoned Carts */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 sm:p-6">
        <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-50 mb-3">
          {t('Giỏ hàng chưa hoàn tất đơn', 'Active Unfinished Carts')}
        </h3>
        {!data?.abandonedCarts?.length ? (
          <p className="text-slate-500 dark:text-slate-400 py-4">
            {t('Chưa ghi nhận giỏ hàng bỏ quên nào. Khi khách thêm sản phẩm vào giỏ, phiên sẽ tự động đồng bộ về đây.', 'No unfinished carts recorded yet.')}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-[#24382F]">
            {data.abandonedCarts.slice(0, 15).map((cart) => (
              <div key={cart.session_key} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {cart.customer_name || t('Khách đang chọn hàng', 'Active Shopper')} ({cart.item_count}{' '}
                    {t('món', 'items')})
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {cart.customer_phone || cart.customer_email || cart.session_key.slice(0, 14)} ·{' '}
                    <strong className="text-[#005B45] dark:text-[#6EE7B7]">
                      {formatVndNumber(cart.subtotal_vnd)} ₫
                    </strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyZaloMessage(cart.session_key.slice(0, 10), cart.customer_name, cart.subtotal_vnd)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200"
                  >
                    {copiedRef === cart.session_key.slice(0, 10) ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {t('Chép Zalo', 'Copy Zalo')}
                  </button>
                  <button
                    type="button"
                    disabled={dispatchingRef === cart.session_key}
                    onClick={() => handleDispatch('abandoned_cart', cart.session_key)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#005B45] hover:bg-[#004635] text-white font-semibold disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {t('Gửi nhắc', 'Remind')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
