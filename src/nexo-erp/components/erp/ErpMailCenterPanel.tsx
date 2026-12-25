import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  Clock,
  FileText,
  Forward,
  Inbox,
  Mail,
  Play,
  RefreshCw,
  Reply,
  Search,
  Send,
  Settings2,
  ShieldAlert,
} from 'lucide-react';
import { ROAR_EMAIL_TEMPLATES, type EmailLanguage } from '../../../lib/emailTemplates';

type MailFolder = 'inbox' | 'sent' | 'draft' | 'outbox' | 'archive' | 'spam' | 'failed' | 'templates' | 'settings';

const MAIL_DEPARTMENTS = [
  { key: 'all', label: 'Tất cả phòng ban' },
  { key: 'hello', label: 'hello@' },
  { key: 'sales', label: 'sales@' },
  { key: 'b2b', label: 'b2b@' },
  { key: 'support', label: 'support@' },
  { key: 'orders', label: 'orders@' },
  { key: 'payment', label: 'payment@' },
  { key: 'accounting', label: 'accounting@' },
  { key: 'purchasing', label: 'purchasing@' },
  { key: 'marketing', label: 'marketing@' },
  { key: 'hr', label: 'hr@' },
  { key: 'admin', label: 'admin@' },
] as const;

export const ErpMailCenterPanel: React.FC = () => {
  const [folder, setFolder] = useState<MailFolder>('inbox');
  const [department, setDepartment] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [threads, setThreads] = useState<Array<Record<string, unknown>>>([]);
  const [outboxStats, setOutboxStats] = useState<Array<{ status: string; cnt: number }>>([]);
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [inboundEnabled, setInboundEnabled] = useState(false);
  const [selectedThreadId, setSelectedThreadId] = useState<string>('');
  const [threadDetail, setThreadDetail] = useState<{
    thread: Record<string, unknown>;
    messages: Array<Record<string, unknown>>;
    attachmentsByMsg: Record<string, Array<Record<string, unknown>>>;
  } | null>(null);
  const [templateLang, setTemplateLang] = useState<EmailLanguage>('vi');
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeTemplate, setComposeTemplate] = useState('EM004');
  const [composeDepartment, setComposeDepartment] = useState('support');
  const [composeDraft, setComposeDraft] = useState(false);
  const [composeScheduledAt, setComposeScheduledAt] = useState('');
  const [replyText, setReplyText] = useState('');
  const [forwardTo, setForwardTo] = useState('');
  const [showForward, setShowForward] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [draining, setDraining] = useState(false);

  const loadThreads = useCallback(
    async (targetFolder: MailFolder, deptFilter = department, query = search) => {
      if (targetFolder === 'templates' || targetFolder === 'settings') return;
      setLoading(true);
      try {
        const params = new URLSearchParams({ folder: targetFolder });
        if (deptFilter && deptFilter !== 'all') params.set('department', deptFilter);
        if (query.trim()) params.set('search', query.trim());
        const res = await fetch(`/api/email/messages?${params.toString()}`, {
          credentials: 'include',
        });
        const json = (await res.json()) as {
          ok?: boolean;
          threads?: Array<Record<string, unknown>>;
          outboxStats?: Array<{ status: string; cnt: number }>;
          emailEnabled?: boolean;
          inboundEnabled?: boolean;
          error?: string;
        };
        if (res.ok && json.ok) {
          setThreads(json.threads || []);
          setOutboxStats(json.outboxStats || []);
          setEmailEnabled(Boolean(json.emailEnabled));
          setInboundEnabled(Boolean(json.inboundEnabled));
        } else {
          setStatusMsg(json.error || `Không tải được hộp thư (HTTP ${res.status}).`);
        }
      } catch {
        setStatusMsg('Lỗi kết nối tới ROAR Mail Center.');
      } finally {
        setLoading(false);
      }
    },
    [department, search]
  );

  useEffect(() => {
    void loadThreads(folder, department, search);
  }, [folder, department, loadThreads]);

  const openThread = async (threadId: string) => {
    setSelectedThreadId(threadId);
    setShowForward(false);
    setReplyText('');
    setForwardTo('');
    try {
      const res = await fetch(`/api/email/threads/${encodeURIComponent(threadId)}`, { credentials: 'include' });
      const json = (await res.json()) as {
        ok?: boolean;
        thread: Record<string, unknown>;
        messages: Array<Record<string, unknown>>;
        attachmentsByMsg: Record<string, Array<Record<string, unknown>>>;
      };
      if (res.ok && json.ok) {
        setThreadDetail({ thread: json.thread, messages: json.messages, attachmentsByMsg: json.attachmentsByMsg });
      }
    } catch {
      // ignore
    }
  };

  const handleMoveThread = async (threadId: string, targetFolder: 'archive' | 'spam' | 'inbox') => {
    setStatusMsg('');
    try {
      const res = await fetch(`/api/email/threads/${encodeURIComponent(threadId)}/move`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder: targetFolder }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMsg(json.error || 'Không thể chuyển thư mục hội thoại.');
        return;
      }
      setStatusMsg(`Đã chuyển hội thoại sang mục ${targetFolder}.`);
      setThreadDetail(null);
      setSelectedThreadId('');
      void loadThreads(folder);
    } catch {
      setStatusMsg('Lỗi mạng khi di chuyển hội thoại.');
    }
  };

  const handleReplyOrForward = async (isForward: boolean) => {
    if (!selectedThreadId || !replyText.trim()) return;
    if (isForward && !forwardTo.trim()) {
      setStatusMsg('Vui lòng nhập email người nhận khi chuyển tiếp.');
      return;
    }
    setStatusMsg('');
    try {
      const res = await fetch(`/api/email/threads/${encodeURIComponent(selectedThreadId)}/reply`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: isForward ? [forwardTo.trim()] : undefined,
          text: replyText.trim(),
          forward: isForward,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; status?: string; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMsg(json.error || 'Không gửi được phản hồi.');
        return;
      }
      setStatusMsg(
        json.status === 'skipped_disabled'
          ? `Đã lưu ${isForward ? 'chuyển tiếp' : 'phản hồi'} vào Outbox (EMAIL_ENABLED=false).`
          : `Đã ${isForward ? 'chuyển tiếp' : 'trả lời'} email thành công.`
      );
      setReplyText('');
      setForwardTo('');
      setShowForward(false);
      if (!isForward) void openThread(selectedThreadId);
      void loadThreads(folder);
    } catch {
      setStatusMsg('Lỗi kết nối khi phản hồi email.');
    }
  };

  const handleDrainOutbox = async () => {
    setDraining(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/email/drain', { method: 'POST', credentials: 'include' });
      const json = (await res.json()) as {
        ok?: boolean;
        drained?: number;
        sent?: number;
        failed?: number;
        skipped?: boolean;
        reason?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setStatusMsg(json.error || 'Không thể chạy hàng đợi Outbox.');
        return;
      }
      setStatusMsg(
        json.skipped
          ? `Outbox chưa gửi ra ngoài: ${json.reason || 'EMAIL_ENABLED=false'}`
          : `Đã xử lý ${json.drained ?? 0} thư: ${json.sent ?? 0} gửi thành công, ${json.failed ?? 0} lỗi.`
      );
      void loadThreads(folder);
    } catch {
      setStatusMsg('Lỗi mạng khi xả hàng đợi Outbox.');
    } finally {
      setDraining(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      const scheduledAtIso = composeScheduledAt ? new Date(composeScheduledAt).toISOString() : undefined;
      const res = await fetch('/api/email/send', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: [composeTo.trim()],
          subject: composeSubject.trim(),
          text: composeBody.trim(),
          templateCode: composeTemplate || undefined,
          department: composeDepartment,
          language: templateLang,
          saveAsDraft: composeDraft,
          scheduledAtIso: !composeDraft ? scheduledAtIso : undefined,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; status?: string; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMsg(json.error || 'Không gửi được email.');
        return;
      }
      setStatusMsg(
        composeDraft
          ? 'Đã lưu vào thư mục Nháp.'
          : json.status === 'queued'
            ? 'Đã lên lịch gửi trong hàng đợi Outbox bền vững.'
            : json.status === 'skipped_disabled'
              ? 'Đã lưu vào Outbox (EMAIL_ENABLED=false nên chưa gửi ra ngoài).'
              : 'Đã gửi / đưa vào hàng đợi Outbox thành công.'
      );
      setShowCompose(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      setComposeDraft(false);
      setComposeScheduledAt('');
      void loadThreads(composeDraft ? 'draft' : 'outbox');
    } catch {
      setStatusMsg('Lỗi kết nối khi gửi email.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-bold text-[#003D25] dark:text-emerald-300">
            ROAR Mail Center (11 Hộp thư Phòng ban · Resend Outbound & Inbound)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Outbound (<strong>mail.roarcoffee.vn</strong>): {emailEnabled ? 'ĐANG BẬT' : 'ĐANG KHÓA (EMAIL_ENABLED=false)'} · Inbound (<strong>inbox.roarcoffee.vn</strong>):{' '}
            {inboundEnabled ? 'ĐANG BẬT' : 'ĐANG KHÓA (EMAIL_INBOUND_ENABLED=false)'} · 20 mẫu EM001–EM020.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleDrainOutbox()}
            disabled={draining}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" /> {draining ? 'Đang xử lý...' : 'Xả Outbox'}
          </button>
          <button
            type="button"
            onClick={() => setShowCompose((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#003D25] cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" /> Soạn thư
          </button>
          <button
            type="button"
            onClick={() => void loadThreads(folder)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Tải lại
          </button>
        </div>
      </div>

      {/* 11 Department Mailbox Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1.5">
          {MAIL_DEPARTMENTS.map((dept) => (
            <button
              key={dept.key}
              type="button"
              onClick={() => setDepartment(dept.key)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                department === dept.key
                  ? 'bg-[#003D25] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {dept.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void loadThreads(folder, department, search);
            }}
            placeholder="Tìm theo tiêu đề / mã đơn..."
            className="h-7 w-full rounded border border-slate-200 pl-8 pr-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {statusMsg}
        </div>
      )}

      {showCompose && (
        <form onSubmit={handleSend} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="font-semibold text-slate-900 dark:text-white">Soạn email mới (Outbox bền vững / Nháp / Lên lịch)</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="email"
              required
              value={composeTo}
              onChange={(e) => setComposeTo(e.target.value)}
              placeholder="Người nhận (email)"
              className="h-8 rounded border border-slate-200 px-2.5 dark:border-slate-700 dark:bg-slate-800"
            />
            <input
              type="text"
              required
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder="Tiêu đề"
              className="h-8 rounded border border-slate-200 px-2.5 dark:border-slate-700 dark:bg-slate-800"
            />
            <select
              value={composeDepartment}
              onChange={(e) => setComposeDepartment(e.target.value)}
              className="h-8 rounded border border-slate-200 px-2 dark:border-slate-700 dark:bg-slate-800"
            >
              {MAIL_DEPARTMENTS.filter((d) => d.key !== 'all').map((d) => (
                <option key={d.key} value={d.key}>Hộp thư: {d.label}</option>
              ))}
            </select>
            <select
              value={composeTemplate}
              onChange={(e) => setComposeTemplate(e.target.value)}
              className="h-8 rounded border border-slate-200 px-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="">Tự do (không dùng mẫu)</option>
              {ROAR_EMAIL_TEMPLATES.map((t) => (
                <option key={t.code} value={t.code}>{t.code} — {t.nameVi}</option>
              ))}
            </select>
          </div>
          <textarea
            rows={3}
            value={composeBody}
            onChange={(e) => setComposeBody(e.target.value)}
            placeholder="Nội dung email (mọi mã độc HTML và ảnh theo dõi sẽ tự động lọc bỏ)"
            className="w-full rounded border border-slate-200 p-2.5 dark:border-slate-700 dark:bg-slate-800"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={composeDraft}
                  onChange={(e) => setComposeDraft(e.target.checked)}
                />
                Lưu nháp (không gửi)
              </label>
              {!composeDraft && (
                <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>Hẹn giờ gửi:</span>
                  <input
                    type="datetime-local"
                    value={composeScheduledAt}
                    onChange={(e) => setComposeScheduledAt(e.target.value)}
                    className="h-7 rounded border border-slate-200 px-2 text-[11px] dark:border-slate-700 dark:bg-slate-800"
                  />
                </label>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowCompose(false)} className="h-8 rounded border border-slate-200 px-3 cursor-pointer">Hủy</button>
              <button type="submit" className="h-8 rounded bg-[#003D25] px-4 font-semibold text-white cursor-pointer">
                {composeDraft ? 'Lưu nháp' : composeScheduledAt ? 'Lên lịch Outbox' : 'Đưa vào Outbox'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-1 lg:col-span-3">
          {(
            [
              ['inbox', 'Hộp thư đến', Inbox],
              ['sent', 'Đã gửi', Send],
              ['draft', 'Nháp', FileText],
              ['outbox', 'Hàng đợi Outbox', Mail],
              ['archive', 'Lưu trữ', Archive],
              ['spam', 'Thư rác (Spam)', ShieldAlert],
              ['failed', 'Gửi thất bại', ShieldAlert],
              ['templates', 'Mẫu Email (EM001–EM020)', FileText],
              ['settings', 'Cấu hình Email & DNS', Settings2],
            ] as Array<[MailFolder, string, React.ComponentType<{ className?: string }>]>
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFolder(id)}
              className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                folder === id
                  ? 'bg-[#003D25] text-white'
                  : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>

        <div className="lg:col-span-9">
          {folder === 'templates' ? (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold">Danh mục 20 mẫu Email Song Ngữ (EM001–EM020)</div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setTemplateLang('vi')}
                    className={`rounded px-2 py-1 text-[11px] font-semibold cursor-pointer ${templateLang === 'vi' ? 'bg-[#003D25] text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
                  >
                    VI
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateLang('en')}
                    className={`rounded px-2 py-1 text-[11px] font-semibold cursor-pointer ${templateLang === 'en' ? 'bg-[#003D25] text-white' : 'bg-slate-100 dark:bg-slate-800'}`}
                  >
                    EN
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {ROAR_EMAIL_TEMPLATES.map((t) => (
                  <div key={t.code} className="rounded-md border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[#00552B] dark:text-emerald-300">{t.code}</span>
                      <span className="text-[10px] uppercase text-slate-500">{t.handledBy}</span>
                    </div>
                    <div className="mt-0.5 font-semibold">{templateLang === 'en' ? t.nameEn : t.nameVi}</div>
                    <div className="mt-1 text-[11px] text-slate-500">{templateLang === 'en' ? t.subjectEn : t.subjectVi}</div>
                    {t.requiresMarketingConsent && (
                      <div className="mt-1 text-[10px] font-medium text-amber-700 dark:text-amber-300">Yêu cầu đồng ý tiếp thị (consent)</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : folder === 'settings' ? (
            <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="font-bold">Cấu hình Domain gửi & nhận khuyến nghị (không phá vỡ MX tên miền chính)</div>
              <ul className="list-disc space-y-1 pl-5 text-slate-600 dark:text-slate-300">
                <li>Sending Subdomain (Resend Outbound): <strong>mail.roarcoffee.vn</strong> (SPF + DKIM + DMARC)</li>
                <li>Receiving Subdomain (Resend Inbound): <strong>inbox.roarcoffee.vn</strong> (MX trỏ về Resend Inbound)</li>
                <li>Inbound Webhook Endpoint: <strong>POST https://roarcoffee.vn/api/email/webhook</strong> (xác thực chữ ký Svix trên raw bytes)</li>
                <li>Outbox Worker Endpoint: <strong>POST https://roarcoffee.vn/api/email/drain</strong> (bảo vệ bởi <code>CRON_SECRET</code> hoặc Admin)</li>
                <li>11 hộp thư phòng ban được định tuyến tự động: hello, sales, b2b, support, orders, payment, accounting, purchasing, marketing, hr, admin.</li>
                <li>Xác minh email & khôi phục mật khẩu (EM002/EM003): giữ nguyên <strong>Firebase Auth</strong>.</li>
              </ul>
              {outboxStats.length > 0 && (
                <div className="mt-3 border-t border-slate-200 pt-2 dark:border-slate-800">
                  <div className="font-semibold">Thống kê hàng đợi Outbox:</div>
                  <div className="mt-1 flex flex-wrap gap-3 text-[11px]">
                    {outboxStats.map((s) => (
                      <span key={s.status}>{s.status}: <strong>{s.cnt}</strong></span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                {threads.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">Chưa có hội thoại email trong mục này.</div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {threads.map((t) => (
                      <button
                        key={String(t.id)}
                        type="button"
                        onClick={() => void openThread(String(t.id))}
                        className={`flex w-full items-center justify-between px-4 py-3 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer ${
                          selectedThreadId === String(t.id) ? 'bg-emerald-50/70 dark:bg-emerald-950/30' : ''
                        }`}
                      >
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{String(t.subject)}</div>
                          <div className="text-[11px] text-slate-500">
                            Phòng ban: {String(t.department)} · {String(t.message_count)} tin nhắn
                            {t.linked_entity_id ? ` · Liên kết: ${String(t.linked_entity_type)}:${String(t.linked_entity_id)}` : ''}
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-400">{String(t.last_message_at).slice(0, 16)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {threadDetail && (
                <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold">{String(threadDetail.thread.subject)}</div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleMoveThread(selectedThreadId, folder === 'archive' ? 'inbox' : 'archive')}
                        className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] hover:bg-slate-50 dark:border-slate-700 cursor-pointer"
                      >
                        <Archive className="h-3 w-3" /> {folder === 'archive' ? 'Đưa lại Inbox' : 'Lưu trữ'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowForward((v) => !v)}
                        className="inline-flex h-7 items-center gap-1 rounded border border-slate-200 px-2 text-[11px] hover:bg-slate-50 dark:border-slate-700 cursor-pointer"
                      >
                        <Forward className="h-3 w-3" /> Chuyển tiếp
                      </button>
                    </div>
                  </div>
                  {threadDetail.messages.map((msg) => (
                    <div key={String(msg.id)} className="rounded border border-slate-200 p-3 dark:border-slate-800">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span><strong>{String(msg.direction).toUpperCase()}</strong> · Từ: {String(msg.from_address)}</span>
                        <span>{String(msg.delivery_status)}</span>
                      </div>
                      {Number(msg.remote_images_blocked || 0) > 0 && (
                        <div className="mt-1 text-[10px] text-amber-700">
                          Đã chặn {Number(msg.remote_images_blocked)} hình ảnh/pixel theo dõi từ xa để bảo mật.
                        </div>
                      )}
                      <pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-slate-800 dark:text-slate-200">
                        {String(msg.text_body || '(Nội dung trống)')}
                      </pre>
                    </div>
                  ))}
                  <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {showForward && (
                      <input
                        type="email"
                        value={forwardTo}
                        onChange={(e) => setForwardTo(e.target.value)}
                        placeholder="Chuyển tiếp tới email..."
                        className="h-8 w-full rounded border border-slate-200 px-2.5 dark:border-slate-700 dark:bg-slate-800"
                      />
                    )}
                    <textarea
                      rows={2}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={showForward ? 'Ghi chú chuyển tiếp...' : 'Nhập nội dung trả lời hội thoại...'}
                      className="w-full rounded border border-slate-200 p-2 dark:border-slate-700 dark:bg-slate-800"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReplyOrForward(showForward)}
                        disabled={!replyText.trim()}
                        className="inline-flex h-7 items-center gap-1 rounded bg-[#003D25] px-3 text-[11px] font-semibold text-white disabled:opacity-50 cursor-pointer"
                      >
                        {showForward ? <Forward className="h-3 w-3" /> : <Reply className="h-3 w-3" />}
                        {showForward ? 'Gửi chuyển tiếp' : 'Trả lời'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
