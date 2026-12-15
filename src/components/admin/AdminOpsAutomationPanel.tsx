import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Cloud,
  Copy,
  KeyRound,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';

interface AutomationPayload {
  webhook: {
    endpointUrl: string;
    provider: string;
    hasSecret: boolean;
    secretSource: string;
    secretPreview: string;
    autoApproveWallet: boolean;
    autoApproveOrders: boolean;
  };
  alerts: {
    telegramConfigured: boolean;
    telegramSource: string;
    telegramChatId: string;
    customWebhookUrl: string;
    events: Record<string, boolean>;
  };
  reconcileLogs: Array<{
    id: number;
    provider: string;
    external_tx_id: string;
    raw_content: string;
    matched_ref: string;
    match_type: string;
    amount_vnd: number;
    status: string;
    note: string;
    created_at: string;
  }>;
  alertLogs: Array<{
    id: number;
    event_type: string;
    channel: string;
    title: string;
    message: string;
    status: string;
    detail: string;
    created_at: string;
  }>;
  pendingTopups: Array<{
    id: number;
    reference_code: string;
    amount_vnd: number;
    total_credit_vnd: number;
    full_name: string;
    email: string;
    created_at: string;
  }>;
  unpaidOrders: Array<{
    id: number;
    order_number: string;
    customer_name: string;
    total: number;
    payment_method: string;
    payment_status: string;
    created_at: string;
  }>;
}

export const AdminOpsAutomationPanel: React.FC<{
  onOpenCloudVault?: () => void;
  onDataUpdated?: () => void;
}> = ({ onOpenCloudVault, onDataUpdated }) => {
  const { t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AutomationPayload | null>(null);
  const [saving, setSaving] = useState(false);

  const [provider, setProvider] = useState('sepay');
  const [newWebhookSecret, setNewWebhookSecret] = useState('');
  const [autoApproveWallet, setAutoApproveWallet] = useState(true);
  const [autoApproveOrders, setAutoApproveOrders] = useState(true);
  const [telegramBotToken, setTelegramBotToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [customWebhookUrl, setCustomWebhookUrl] = useState('');
  const [events, setEvents] = useState<Record<string, boolean>>({
    new_order: true,
    wallet_topup: true,
    low_stock: true,
    cancel_return: true,
  });

  // Live Webhook Simulator state
  const [simContent, setSimContent] = useState('');
  const [simAmount, setSimAmount] = useState('500000');
  const [simRunning, setSimRunning] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);

  const loadAutomation = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/ops/automation');
      if (res.ok) {
        const d = (await res.json()) as AutomationPayload;
        setData(d);
        setProvider(d.webhook.provider || 'sepay');
        setAutoApproveWallet(d.webhook.autoApproveWallet);
        setAutoApproveOrders(d.webhook.autoApproveOrders);
        setTelegramChatId(d.alerts.telegramChatId || '');
        setCustomWebhookUrl(d.alerts.customWebhookUrl || '');
        setEvents(d.alerts.events || { new_order: true, wallet_topup: true, low_stock: true, cancel_return: true });
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadAutomation();
  }, [loadAutomation]);

  const generateRandomSecret = () => {
    const bytes = new Uint8Array(18);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    setNewWebhookSecret(`roar_vqr_${hex}`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/api/admin/ops/automation', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          webhookSecret: newWebhookSecret.trim() || undefined,
          autoApproveWallet,
          autoApproveOrders,
          telegramBotToken: telegramBotToken.trim() || undefined,
          telegramChatId,
          customWebhookUrl,
          events,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        showToast(d.error || t('Không thể lưu cấu hình tự động hóa.', 'Failed to save automation config.'));
        return;
      }
      setNewWebhookSecret('');
      setTelegramBotToken('');
      showToast(t('Đã lưu cấu hình Đối Soát VietQR & Cảnh Báo Vận Hành!', 'Saved VietQR & Ops Alerts settings!'));
      await loadAutomation();
    } finally {
      setSaving(false);
    }
  };

  const handleSimulate = async () => {
    if (!simContent.trim() || Number(simAmount) <= 0) {
      showToast(t('Nhập nội dung chuyển khoản và số tiền hợp lệ để giả lập.', 'Enter transfer content and valid amount.'));
      return;
    }
    setSimRunning(true);
    try {
      const res = await apiFetch('/api/admin/ops/webhook-simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          content: simContent.trim(),
          amountVnd: Math.round(Number(simAmount)),
        }),
      });
      const d = await res.json();
      if (res.ok) {
        showToast(d.result?.note || t('Đã chạy giả lập đối soát.', 'Simulation executed.'));
        await loadAutomation();
        onDataUpdated?.();
      } else {
        showToast(d.error || t('Lỗi chạy giả lập.', 'Simulation failed.'));
      }
    } finally {
      setSimRunning(false);
    }
  };

  const handleTestAlert = async () => {
    setTestingAlert(true);
    try {
      const res = await apiFetch('/api/admin/ops/alert-test', { method: 'POST' });
      const d = await res.json();
      if (res.ok) {
        const ch = Array.isArray(d.sentChannels) && d.sentChannels.length > 0 ? d.sentChannels.join(', ') : 'Nhật ký nội bộ';
        showToast(t(`Đã gửi cảnh báo kiểm thử (${ch})!`, `Test alert dispatched (${ch})!`));
        await loadAutomation();
      }
    } finally {
      setTestingAlert(false);
    }
  };

  const copyText = (val: string, label: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    showToast(t(`Đã sao chép ${label}`, `Copied ${label}`));
  };

  if (loading && !data) {
    return (
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-8 text-center text-xs text-slate-500">
        {t('Đang tải trung tâm tự động hóa VietQR & Cảnh báo...', 'Loading VietQR & Ops Automation Hub...')}
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 text-xs">
      {/* Header + Firestore Cloud Vault Shortcut */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Webhook className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
            {t('Tự Động Đối Soát VietQR & Cảnh Báo Vận Hành Tức Thì', 'VietQR Auto-Reconciliation & Instant Ops Alerts')}
          </h2>
          <p className="text-slate-500 dark:text-slate-400">
            {t(
              'Kết nối SePay / Casso / PayOS để tự động duyệt Nạp Ví ROAR & xác nhận đơn chuyển khoản 24/7, kèm cảnh báo Telegram / Webhook.',
              'Connect SePay / Casso / PayOS to auto-approve ROAR Wallet top-ups and settle bank-transfer orders 24/7.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenCloudVault && (
            <button
              type="button"
              onClick={onOpenCloudVault}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#3E5C4E] hover:border-[#00552B] text-slate-800 dark:text-slate-100 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
              {t('Kho Sao Lưu Cloud Firestore', 'Firestore Cloud Vault')}
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadAutomation()}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#22342C] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t('Làm mới', 'Refresh')}
          </button>
        </div>
      </div>

      {/* Main 2-column configuration form */}
      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: VietQR Webhook Setup */}
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
              {t('1. Webhook Tự Động Đối Soát VietQR', '1. VietQR Auto-Settlement Webhook')}
            </h3>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                data?.webhook.hasSecret
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {data?.webhook.hasSecret ? t('Đã bảo vệ Secret', 'Secret Protected') : t('Chưa đặt Secret', 'Secret Needed')}
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-slate-700 dark:text-slate-200">
              {t('Endpoint nhận Webhook (POST)', 'Webhook Endpoint URL (POST)')}
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                readOnly
                value={data?.webhook.endpointUrl || '/api/webhooks/vietqr'}
                className="flex-1 bg-slate-50 dark:bg-[#0E1512] border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => copyText(data?.webhook.endpointUrl || '', 'Webhook URL')}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#22342C] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              {t(
                'Header xác thực hỗ trợ: Authorization: Bearer <SECRET>, Apikey <SECRET>, hoặc X-Webhook-Secret.',
                'Supported auth headers: Authorization: Bearer <SECRET>, Apikey <SECRET>, or X-Webhook-Secret.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Cổng trung gian', 'Provider')}
              </label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full border border-slate-200 dark:border-[#2C4238] dark:bg-[#0E1512] rounded-lg px-3 py-2"
              >
                <option value="sepay">SePay</option>
                <option value="casso">Casso</option>
                <option value="payos">PayOS</option>
                <option value="custom">Custom Bank Webhook</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {t('Khóa bí mật mới (để trống nếu giữ nguyên)', 'New Webhook Secret')}
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newWebhookSecret}
                  onChange={(e) => setNewWebhookSecret(e.target.value)}
                  placeholder={data?.webhook.secretPreview || 'roar_vqr_...'}
                  className="flex-1 min-w-0 border border-slate-200 dark:border-[#2C4238] dark:bg-[#0E1512] rounded-lg px-2.5 py-2 font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={generateRandomSecret}
                  title={t('Tạo khóa ngẫu nhiên', 'Generate random secret')}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#22342C] cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoApproveWallet}
                onChange={(e) => setAutoApproveWallet(e.target.checked)}
                className="accent-[#00552B]"
              />
              <span>{t('Tự động duyệt & cộng tiền + điểm khi khớp mã Nạp Ví ROAR', 'Auto-approve & credit ROAR Wallet top-ups on exact match')}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoApproveOrders}
                onChange={(e) => setAutoApproveOrders(e.target.checked)}
                className="accent-[#00552B]"
              />
              <span>{t('Tự động xác nhận Đã Thanh Toán & kích hoạt Gift Voucher khi khớp mã đơn RC-...', 'Auto-confirm paid orders & activate Gift Vouchers on RC-... match')}</span>
            </label>
          </div>
        </div>

        {/* Card 2: Instant Operational Alerts */}
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
              {t('2. Cảnh Báo Vận Hành Tức Thì (Telegram / Webhook)', '2. Instant Operational Alerts')}
            </h3>
            <button
              type="button"
              disabled={testingAlert}
              onClick={handleTestAlert}
              className="px-2.5 py-1 rounded-lg border border-[#00552B]/30 text-[#00552B] dark:text-[#6EE7A8] font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-[#00552B]/5"
            >
              <Send className="w-3 h-3" />
              {testingAlert ? t('Đang gửi...', 'Sending...') : t('Gửi tin thử', 'Send Test')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Telegram Bot Token
              </label>
              <input
                type="password"
                value={telegramBotToken}
                onChange={(e) => setTelegramBotToken(e.target.value)}
                placeholder={data?.alerts.telegramConfigured ? '•••••••• (Đã kết nối)' : '123456:ABC-DEF...'}
                className="w-full border border-slate-200 dark:border-[#2C4238] dark:bg-[#0E1512] rounded-lg px-3 py-2 font-mono text-[11px]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Telegram Chat / Group ID
              </label>
              <input
                type="text"
                value={telegramChatId}
                onChange={(e) => setTelegramChatId(e.target.value)}
                placeholder="-1001234567890"
                className="w-full border border-slate-200 dark:border-[#2C4238] dark:bg-[#0E1512] rounded-lg px-3 py-2 font-mono text-[11px]"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t('URL Webhook tùy chỉnh (Zalo OA / Slack / Make / n8n — chỉ HTTPS)', 'Custom Alert Webhook URL (HTTPS only)')}
            </label>
            <input
              type="url"
              value={customWebhookUrl}
              onChange={(e) => setCustomWebhookUrl(e.target.value)}
              placeholder="https://hooks.slack.com/services/..."
              className="w-full border border-slate-200 dark:border-[#2C4238] dark:bg-[#0E1512] rounded-lg px-3 py-2 font-mono text-[11px]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            {[
              { key: 'new_order', vi: 'Đơn hàng mới', en: 'New orders' },
              { key: 'wallet_topup', vi: 'Yêu cầu nạp Ví mới', en: 'Wallet top-up requests' },
              { key: 'low_stock', vi: 'Cảnh báo sắp hết kho', en: 'Low stock warnings' },
              { key: 'cancel_return', vi: 'Hủy đơn / Yêu cầu trả hàng', en: 'Cancel / Return requests' },
            ].map((ev) => (
              <label key={ev.key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={events[ev.key] !== false}
                  onChange={(e) => setEvents((prev) => ({ ...prev, [ev.key]: e.target.checked }))}
                  className="accent-[#00552B]"
                />
                <span>{t(ev.vi, ev.en)}</span>
              </label>
            ))}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? t('Đang lưu...', 'Saving...') : t('Lưu toàn bộ cấu hình', 'Save Automation Settings')}
            </button>
          </div>
        </div>
      </form>

      {/* Live VietQR Simulator against Real Pending Top-ups & Unpaid Orders */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
            <Play className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
            {t('Kiểm Thử Trực Tiếp Bộ Đối Soát VietQR (Chạy Giao Dịch Thật)', 'Live VietQR Reconciliation Tester')}
          </h3>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            {t(
              'Chọn nhanh 1 yêu cầu nạp Ví hoặc đơn hàng chưa thanh toán bên dưới để chạy thử luồng đối soát tự động ngay lập tức.',
              'Pick a pending top-up or unpaid order below to test the exact auto-settlement flow.'
            )}
          </p>
        </div>

        {(data?.pendingTopups?.length || 0) > 0 && (
          <div className="space-y-1.5">
            <p className="font-semibold text-slate-700 dark:text-slate-200">
              {t('Yêu cầu Nạp Ví đang chờ duyệt:', 'Pending Wallet Top-ups:')}
            </p>
            <div className="flex flex-wrap gap-2">
              {data!.pendingTopups.map((tp) => (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => {
                    setSimContent(`VIETQR ${tp.reference_code} ${tp.full_name}`);
                    setSimAmount(String(tp.amount_vnd));
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-mono text-[11px] cursor-pointer hover:border-[#00552B]"
                >
                  {tp.reference_code} · {Number(tp.amount_vnd).toLocaleString('vi-VN')}₫
                </button>
              ))}
            </div>
          </div>
        )}

        {(data?.unpaidOrders?.length || 0) > 0 && (
          <div className="space-y-1.5">
            <p className="font-semibold text-slate-700 dark:text-slate-200">
              {t('Đơn hàng chờ thanh toán:', 'Unpaid Orders:')}
            </p>
            <div className="flex flex-wrap gap-2">
              {data!.unpaidOrders.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => {
                    setSimContent(`TT DON HANG ${ord.order_number}`);
                    setSimAmount(String(ord.total));
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-sky-300 dark:border-sky-700/60 bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 font-mono text-[11px] cursor-pointer hover:border-[#00552B]"
                >
                  {ord.order_number} · {Number(ord.total).toLocaleString('vi-VN')}₫
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t('Nội dung chuyển khoản ngân hàng', 'Bank Transfer Memo')}
            </label>
            <input
              type="text"
              value={simContent}
              onChange={(e) => setSimContent(e.target.value)}
              placeholder="VIETQR ROAR-MEM-1234 hoặc RC-2026..."
              className="w-full border border-slate-200 dark:border-[#2C4238] dark:bg-[#0E1512] rounded-lg px-3 py-2 font-mono"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t('Số tiền nhận (VNĐ)', 'Received Amount (VND)')}
            </label>
            <input
              type="number"
              min={1000}
              value={simAmount}
              onChange={(e) => setSimAmount(e.target.value)}
              className="w-full border border-slate-200 dark:border-[#2C4238] dark:bg-[#0E1512] rounded-lg px-3 py-2 font-mono tabular-nums"
            />
          </div>
          <div className="md:col-span-3">
            <button
              type="button"
              disabled={simRunning}
              onClick={handleSimulate}
              className="w-full px-4 py-2 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              {simRunning ? t('Đang đối soát...', 'Running...') : t('Chạy đối soát ngay', 'Run Reconciliation')}
            </button>
          </div>
        </div>
      </div>

      {/* Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            {t('Nhật ký Đối Soát VietQR gần đây', 'Recent VietQR Reconciliation Logs')}
          </h3>
          {(data?.reconcileLogs?.length || 0) === 0 ? (
            <p className="text-slate-500">{t('Chưa có giao dịch webhook nào được ghi nhận.', 'No webhook events recorded yet.')}</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {data!.reconcileLogs.map((log) => (
                <div key={log.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0E1512] border border-slate-200/70 dark:border-[#2C4238] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-50">
                      {log.matched_ref || log.external_tx_id}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                        log.status === 'matched'
                          ? 'bg-emerald-100 text-emerald-800'
                          : log.status === 'amount_mismatch'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">{log.note}</p>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span>{Number(log.amount_vnd || 0).toLocaleString('vi-VN')}₫ · {log.provider}</span>
                    <span>{String(log.created_at || '').slice(0, 16)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            {t('Nhật ký Cảnh Báo Vận Hành', 'Operational Alert Dispatch Log')}
          </h3>
          {(data?.alertLogs?.length || 0) === 0 ? (
            <p className="text-slate-500">{t('Chưa có cảnh báo nào được phát đi.', 'No alerts dispatched yet.')}</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {data!.alertLogs.map((al) => (
                <div key={al.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0E1512] border border-slate-200/70 dark:border-[#2C4238] space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-50 truncate">{al.title}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-[#22342C] text-[10px] font-mono uppercase">
                      {al.channel} · {al.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{al.message}</p>
                  <p className="text-[10px] text-slate-400 font-mono">{String(al.created_at || '').slice(0, 16)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
