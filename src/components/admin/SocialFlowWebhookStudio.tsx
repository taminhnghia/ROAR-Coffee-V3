import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  Trash2,
  Webhook,
  Zap,
} from 'lucide-react';
import { SOCIALFLOW_PLATFORMS, type SocialFlowPlatform } from '../../lib/socialflowShared';
import {
  buildInboundWebhookUrl,
  buildMakeComBlueprintJson,
  buildN8nWorkflowJson,
  buildSampleCurlCommand,
  WEBHOOK_PURPOSE_META,
  type InboundWebhookPurpose,
  type SocialFlowInboundWebhook,
  type SocialFlowWebhooksOverview,
} from '../../lib/socialflowWebhooks';

interface SocialFlowWebhookStudioProps {
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
  showToast: (msg: string) => void;
  onRefreshOverview: () => Promise<void>;
}

export const SocialFlowWebhookStudio: React.FC<SocialFlowWebhookStudioProps> = ({
  apiFetch,
  showToast,
  onRefreshOverview,
}) => {
  const [overview, setOverview] = useState<SocialFlowWebhooksOverview | null>(null);
  const [directStatus, setDirectStatus] = useState<{
    journalSyncReady: boolean;
    oneClickCopyReady: boolean;
    facebookPageDirect: boolean;
    telegramDirect: boolean;
  }>({
    journalSyncReady: true,
    oneClickCopyReady: true,
    facebookPageDirect: false,
    telegramDirect: false,
  });
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<number, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [newForm, setNewForm] = useState({
    name: '',
    purpose: 'all_events' as InboundWebhookPurpose,
    platform: 'facebook_page' as SocialFlowPlatform,
    require_signature: false,
  });

  const loadWebhooks = useCallback(async () => {
    setLoading(true);
    try {
      const [res, directRes] = await Promise.all([
        apiFetch('/api/admin/socialflow/webhooks'),
        apiFetch('/api/admin/socialflow/direct-connectors'),
      ]);
      if (res.ok) {
        const json = (await res.json()) as SocialFlowWebhooksOverview;
        setOverview(json);
      }
      if (directRes.ok) {
        const directJson = await directRes.json();
        setDirectStatus(directJson);
      }
    } catch {
      showToast('Không thể tải danh sách ROAR Webhook.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, showToast]);

  useEffect(() => {
    loadWebhooks();
  }, [loadWebhooks]);

  const copyText = (text: string, key: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          setCopiedKey(key);
          showToast(`Đã sao chép ${label}!`);
          window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
        })
        .catch(() => {});
    }
  };

  const downloadJsonFile = (filename: string, content: string, label: string) => {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Đã tải xuống ${label}! Bạn chỉ cần Import file này vào Make.com hoặc n8n.`);
  };

  const handleCreateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    setBusyKey('create');
    try {
      const res = await apiFetch('/api/admin/socialflow/webhooks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || 'Không thể tạo Webhook mới.');
        return;
      }
      setNewForm({ name: '', purpose: 'all_events', platform: 'facebook_page', require_signature: false });
      showToast(`Đã tạo ROAR Webhook "${json.webhook?.name}" sẵn sàng nhận dữ liệu!`);
      await loadWebhooks();
    } finally {
      setBusyKey(null);
    }
  };

  const handlePatchWebhook = async (id: number, patch: Record<string, unknown>, successMsg: string) => {
    setBusyKey(`patch-${id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/webhooks/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        showToast('Không thể cập nhật Webhook.');
        return;
      }
      showToast(successMsg);
      await loadWebhooks();
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteWebhook = async (id: number) => {
    setBusyKey(`del-${id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/webhooks/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        showToast('Không thể xóa Webhook.');
        return;
      }
      setConfirmDeleteId(null);
      showToast('Đã thu hồi Webhook.');
      await loadWebhooks();
    } finally {
      setBusyKey(null);
    }
  };

  const handleSimulateWebhook = async (hook: SocialFlowInboundWebhook, event: 'lead' | 'post') => {
    setBusyKey(`sim-${hook.id}-${event}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/webhooks/${hook.id}/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || 'Không thể bắn thử Webhook.');
        return;
      }
      showToast(json.summary || 'Bắn thử Webhook thành công!');
      await Promise.all([loadWebhooks(), onRefreshOverview()]);
    } finally {
      setBusyKey(null);
    }
  };

  const handleRunDueScheduler = async () => {
    setBusyKey('run-due');
    try {
      const res = await apiFetch('/api/admin/socialflow/scheduler/run-due', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || 'Không thể chạy quét bài đến giờ.');
        return;
      }
      if (Number(json.publishedCount || 0) > 0) {
        showToast(`Đã tự động xuất bản & đẩy Webhook cho ${json.publishedCount} bài đến giờ!`);
      } else {
        showToast('Hiện chưa có bài "Đã lên lịch" nào đến giờ xuất bản.');
      }
      await Promise.all([loadWebhooks(), onRefreshOverview()]);
    } finally {
      setBusyKey(null);
    }
  };

  const firstInboundUrl = overview?.webhooks?.[0]
    ? buildInboundWebhookUrl(overview.webhooks[0].token)
    : undefined;

  return (
    <div className="rounded-2xl border border-[#00552B]/25 dark:border-[#C6A667]/30 bg-white dark:bg-[#16221D] shadow-sm overflow-hidden">
      {/* Studio Top Banner */}
      <div className="bg-[#003D25] text-white p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C6A667]">
              <Webhook className="w-3.5 h-3.5" />
              ROAR BUILT-IN WEBHOOK STUDIO & AUTO-PUBLISHER
            </div>
            <h3 className="mt-1 text-base sm:text-lg font-serif font-bold text-white">
              Hệ thống Webhook Tạo Sẵn Ngay Trong ROAR + Bộ Tự Đăng Bài Theo Giờ
            </h3>
            <p className="mt-1 text-xs text-emerald-100 max-w-2xl">
              ROAR đã tạo sẵn đường dẫn <strong>Inbound Webhook</strong> thật ngay trên máy chủ của bạn để nhận Lead/Tin nhắn/Bài viết từ bên ngoài, kèm bộ <strong>Auto-Publish mỗi 60 giây</strong> và file mẫu <strong>Make.com / n8n (.json)</strong> tải về 1 chạm.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busyKey === 'run-due'}
              onClick={handleRunDueScheduler}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-3.5 py-2 text-xs font-bold transition shadow-sm"
            >
              <Play className="w-3.5 h-3.5" />
              Quét &amp; Đăng bài đến giờ ({overview?.dueScheduledCount || 0})
            </button>
            <button
              type="button"
              onClick={() =>
                downloadJsonFile(
                  'roar-socialflow-make-blueprint.json',
                  buildMakeComBlueprintJson(firstInboundUrl),
                  'Make.com Blueprint (.json)'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3 py-2 text-xs font-semibold transition"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A667]" />
              Make.com (.json)
            </button>
            <button
              type="button"
              onClick={() =>
                downloadJsonFile(
                  'roar-socialflow-n8n-workflow.json',
                  buildN8nWorkflowJson(firstInboundUrl),
                  'n8n Workflow (.json)'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3 py-2 text-xs font-semibold transition"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A667]" />
              n8n (.json)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-emerald-100 border-t border-white/15 pt-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 font-semibold">
            <Clock className="w-3.5 h-3.5 text-[#C6A667]" />
            Auto-Publish Cron: {overview?.autoSchedulerActive ? 'Đang bật (kiểm tra mỗi 60s)' : 'Chế độ thủ công'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C6A667]" />
            Bảo mật Token ngẫu nhiên + Xác thực khóa X-ROAR-Secret / HMAC-SHA256
          </span>
        </div>
      </div>

      {/* Body Content */}
      <div className="p-5 space-y-5">
        {/* Zero-Make / Zero-n8n Direct Native Modes */}
        <div className="rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/30 bg-[#F8F5EF] dark:bg-[#0E1512] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-[#003D25] dark:text-[#C6A667]">
                Không dùng Make.com / n8n? Dùng ngay 4 chế độ trực tiếp của ROAR
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Hoạt động độc lập 100% không cần thuê hay cài thêm dịch vụ trung gian.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-slate-900 dark:text-white">1. Blog ROAR Journal</span>
                <span className="rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold">
                  Sẵn sàng
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ở Tab 3 bấm <strong>Đăng lên Blog ROAR</strong> để xuất bản thẳng bài viết lên website cửa hàng.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-slate-900 dark:text-white">2. Đăng tay 1 chạm</span>
                <span className="rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold">
                  Sẵn sàng
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ở Tab 3 bấm <strong>Copy đăng tay + Mở FB/TikTok/Zalo</strong> rồi dán (Ctrl+V), an toàn 100% không lo checkpoint.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-slate-900 dark:text-white">3. Facebook Page API</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    directStatus.facebookPageDirect
                      ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {directStatus.facebookPageDirect ? 'Đã bật' : 'Tùy chọn'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Thêm <code className="font-mono">ROAR_FB_PAGE_ID</code> &amp; <code className="font-mono">ROAR_FB_PAGE_ACCESS_TOKEN</code> vào Secrets để tự đăng thẳng lên Fanpage.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-slate-900 dark:text-white">4. Telegram Bot nhắc bài</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    directStatus.telegramDirect
                      ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {directStatus.telegramDirect ? 'Đã bật' : 'Tùy chọn'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Dùng chung <code className="font-mono">TELEGRAM_BOT_TOKEN</code> &amp; <code className="font-mono">TELEGRAM_CHAT_ID</code> để nhận bài đến giờ về điện thoại.
              </p>
            </div>
          </div>
        </div>

        {/* Create New ROAR Inbound Webhook Form */}
        <form
          onSubmit={handleCreateWebhook}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0E1512] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              Tạo thêm đường dẫn ROAR Webhook (Host sẵn trên tên miền ứng dụng)
            </h4>
            <button
              type="button"
              onClick={loadWebhooks}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#00552B] dark:text-slate-300"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
            <div className="lg:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tên Webhook *</label>
              <input
                type="text"
                required
                value={newForm.name}
                onChange={(e) => setNewForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="VD: Nhận Lead Facebook Ads / Pancake"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-3 py-2 text-xs"
              />
            </div>
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Mục đích nhận dữ liệu</label>
              <select
                value={newForm.purpose}
                onChange={(e) => setNewForm((p) => ({ ...p, purpose: e.target.value as InboundWebhookPurpose }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-2 text-xs"
              >
                <option value="all_events">Đa năng (Tin nhắn + Bài đăng)</option>
                <option value="inbox_lead">Thu thập Tin nhắn &amp; Hot Lead B2B</option>
                <option value="auto_post_draft">Tạo bài Chờ duyệt tự động</option>
              </select>
            </div>
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Nền tảng nguồn</label>
              <select
                value={newForm.platform}
                onChange={(e) => setNewForm((p) => ({ ...p, platform: e.target.value as SocialFlowPlatform }))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-2 text-xs"
              >
                {SOCIALFLOW_PLATFORMS.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-3 flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={newForm.require_signature}
                  onChange={(e) => setNewForm((p) => ({ ...p, require_signature: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                Bắt buộc Secret
              </label>
              <button
                type="submit"
                disabled={busyKey === 'create'}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-xs py-2 px-3 transition"
              >
                <Zap className="w-3.5 h-3.5 text-[#C6A667]" />
                Tạo Webhook
              </button>
            </div>
          </div>
        </form>

        {/* Active ROAR Built-In Webhooks List */}
        <div className="space-y-3">
          {(overview?.webhooks || []).map((hook) => {
            const fullUrl = buildInboundWebhookUrl(hook.token);
            const meta = WEBHOOK_PURPOSE_META[hook.purpose] || WEBHOOK_PURPOSE_META.all_events;
            const revealed = Boolean(revealedSecrets[hook.id]);
            const isDeleting = confirmDeleteId === hook.id;

            return (
              <div
                key={hook.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1512] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{hook.name}</span>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}>
                        {meta.label}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          hook.enabled
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {hook.enabled ? 'Đang mở' : 'Tạm tắt'}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Đã nhận: <strong>{hook.hits_count}</strong> lượt
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyKey === `patch-${hook.id}`}
                      onClick={() =>
                        handlePatchWebhook(
                          hook.id,
                          { enabled: !hook.enabled },
                          hook.enabled ? 'Đã tạm tắt Webhook.' : 'Đã kích hoạt Webhook.'
                        )
                      }
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#16221D] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#22342C]"
                    >
                      {hook.enabled ? 'Tạm tắt' : 'Bật lại'}
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `patch-${hook.id}`}
                      onClick={() =>
                        handlePatchWebhook(
                          hook.id,
                          { require_signature: !hook.require_signature },
                          hook.require_signature
                            ? 'Đã chuyển sang chế độ nhận trực tiếp qua Token URL.'
                            : 'Đã bật bắt buộc khóa bí mật X-ROAR-Secret / HMAC-SHA256.'
                        )
                      }
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                        hook.require_signature
                          ? 'border-[#00552B] bg-[#00552B]/10 text-[#00552B] dark:border-[#C6A667] dark:text-[#C6A667]'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {hook.require_signature ? 'Bảo mật: Secret Bật' : 'Bảo mật: Token URL'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(isDeleting ? null : hook.id)}
                      className="p-1.5 rounded-lg border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                      title="Xóa Webhook"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline 2-step delete confirmation */}
                {isDeleting && (
                  <div className="rounded-lg border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-red-800 dark:text-red-200">
                      Xác nhận thu hồi vĩnh viễn Webhook &quot;{hook.name}&quot;?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyKey === `del-${hook.id}`}
                        onClick={() => handleDeleteWebhook(hook.id)}
                        className="rounded-lg bg-red-600 hover:bg-red-700 text-white px-3 py-1 font-bold"
                      >
                        Xác nhận thu hồi
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#16221D] px-3 py-1 font-semibold"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                )}

                {/* Endpoint URL & Signing Secret */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16221D] p-2.5 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Đường dẫn POST Webhook (Dán vào Make / n8n / Zapier / Pancake)
                    </div>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] truncate">
                        {fullUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText(fullUrl, `url-${hook.id}`, 'đường dẫn Webhook')}
                        className="inline-flex items-center gap-1 rounded-md bg-[#00552B] hover:bg-[#003D25] text-white px-2.5 py-1 text-[11px] font-semibold shrink-0"
                      >
                        {copiedKey === `url-${hook.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        Sao chép
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16221D] p-2.5 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                      <span>Khóa bí mật (Header: X-ROAR-Secret)</span>
                      <button
                        type="button"
                        onClick={() =>
                          handlePatchWebhook(hook.id, { rotateSecret: true }, 'Đã xoay vòng khóa bí mật mới!')
                        }
                        className="inline-flex items-center gap-1 text-[10px] text-[#00552B] dark:text-[#C6A667] hover:underline"
                      >
                        <KeyRound className="w-3 h-3" />
                        Đổi khóa mới
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 text-[11px] font-mono text-slate-700 dark:text-slate-200 truncate">
                        {revealed ? hook.signing_secret : '••••••••••••••••••••••••••••••••'}
                      </code>
                      <button
                        type="button"
                        onClick={() => setRevealedSecrets((p) => ({ ...p, [hook.id]: !p[hook.id] }))}
                        className="p-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-500"
                        title={revealed ? 'Ẩn khóa' : 'Hiện khóa'}
                      >
                        {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(hook.signing_secret, `sec-${hook.id}`, 'khóa bí mật Webhook')}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#22342C] px-2 py-1 text-[11px] font-semibold"
                      >
                        {copiedKey === `sec-${hook.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        Copy
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Test Fire & cURL Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyKey === `sim-${hook.id}-lead`}
                    onClick={() => handleSimulateWebhook(hook, 'lead')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-1.5 text-xs font-semibold transition"
                  >
                    <Send className="w-3.5 h-3.5 text-[#C6A667]" />
                    Bắn thử nhận Hot Lead B2B → Tab 4
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === `sim-${hook.id}-post`}
                    onClick={() => handleSimulateWebhook(hook, 'post')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-3 py-1.5 text-xs font-bold transition"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Bắn thử tạo Bài chờ duyệt → Tab 3
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        buildSampleCurlCommand(fullUrl, hook.signing_secret, hook.purpose),
                        `curl-${hook.id}`,
                        'lệnh cURL test'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#16221D] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#22342C]"
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    Copy lệnh cURL mẫu
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Recent Webhook Deliveries Log */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              Nhật ký giao dịch Webhook gần đây (Inbound &amp; Outbound)
            </h4>
            <span className="text-[11px] text-slate-500">
              {overview?.deliveries?.length || 0} sự kiện
            </span>
          </div>

          {!overview?.deliveries || overview.deliveries.length === 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
              Chưa có lượt gọi Webhook nào. Hãy bấm <strong>&quot;Bắn thử nhận Hot Lead B2B&quot;</strong> ở trên để kiểm tra luồng nhận dữ liệu thật ngay lập tức!
            </div>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {overview.deliveries.map((d) => (
                <div
                  key={d.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          d.direction === 'inbound'
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                        }`}
                      >
                        {d.direction === 'inbound' ? 'INBOUND' : 'OUTBOUND'}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-mono font-bold ${
                          d.ok
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                        }`}
                      >
                        HTTP {d.status_code}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {d.target_label}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{d.event_type}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">{d.summary}</p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {new Date(d.created_at).toLocaleString('vi-VN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
