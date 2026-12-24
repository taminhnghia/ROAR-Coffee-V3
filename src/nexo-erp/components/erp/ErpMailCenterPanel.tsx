import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Inbox,
  Mail,
  RefreshCw,
  Send,
  ShieldAlert,
  Settings2,
} from 'lucide-react';
import { ROAR_EMAIL_TEMPLATES, type EmailLanguage } from '../../../lib/emailTemplates';

type MailFolder = 'inbox' | 'sent' | 'draft' | 'outbox' | 'archive' | 'spam' | 'failed' | 'templates' | 'settings';

export const ErpMailCenterPanel: React.FC = () => {
  const [folder, setFolder] = useState<MailFolder>('inbox');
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
  const [showCompose, setShowCompose] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const loadThreads = useCallback(async (targetFolder: MailFolder) => {
    if (targetFolder === 'templates' || targetFolder === 'settings') return;
    setLoading(true);
    try {
      const res = await fetch(`/api/email/messages?folder=${encodeURIComponent(targetFolder)}`, {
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
  }, []);

  useEffect(() => {
    void loadThreads(folder);
  }, [folder, loadThreads]);

  const openThread = async (threadId: string) => {
    setSelectedThreadId(threadId);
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

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      const res = await fetch('/api/email/send', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: [composeTo.trim()],
          subject: composeSubject.trim(),
          text: composeBody.trim(),
          templateCode: composeTemplate || undefined,
          language: templateLang,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; status?: string; error?: string };
      if (!res.ok || !json.ok) {
        setStatusMsg(json.error || 'Không gửi được email.');
        return;
      }
      setStatusMsg(
        json.status === 'skipped_disabled'
          ? 'Đã lưu vào Outbox (EMAIL_ENABLED=false nên chưa gửi ra ngoài).'
          : 'Đã gửi / đưa vào hàng đợi Outbox thành công.'
      );
      setShowCompose(false);
      setComposeTo('');
      setComposeSubject('');
      setComposeBody('');
      void loadThreads('outbox');
    } catch {
      setStatusMsg('Lỗi kết nối khi gửi email.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-bold text-[#003D25] dark:text-emerald-300">
            ROAR Mail Center (Resend Outbound & Inbound)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Outbound: {emailEnabled ? 'ĐANG BẬT' : 'ĐANG KHÓA (EMAIL_ENABLED=false)'} · Inbound:{' '}
            {inboundEnabled ? 'ĐANG BẬT' : 'ĐANG KHÓA (EMAIL_INBOUND_ENABLED=false)'} · 20 mẫu EM001–EM020.
          </p>
        </div>
        <div className="flex items-center gap-2">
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

      {statusMsg && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          {statusMsg}
        </div>
      )}

      {showCompose && (
        <form onSubmit={handleSend} className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="font-semibold text-slate-900 dark:text-white">Soạn email mới (qua hàng đợi Outbox bền vững)</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCompose(false)} className="h-8 rounded border border-slate-200 px-3 cursor-pointer">Hủy</button>
            <button type="submit" className="h-8 rounded bg-[#003D25] px-4 font-semibold text-white cursor-pointer">Đưa vào Outbox</button>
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
              ['archive', 'Lưu trữ', Mail],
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
                <li>Inbound Webhook Endpoint: <strong>POST https://roarcoffee.vn/api/email/webhook</strong> (xác thực chữ ký Svix)</li>
                <li>Xác minh email & khôi phục mật khẩu (EM002/EM003): giữ nguyên <strong>Firebase Auth</strong>.</li>
                <li>Chi tiết bản ghi DNS xem tại tài liệu <code>ROAR_DNS_CONFIGURATION.md</code>.</li>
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
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                  <div className="font-bold">{String(threadDetail.thread.subject)}</div>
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
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
