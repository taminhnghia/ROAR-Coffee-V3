import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Briefcase,
  Check,
  Copy,
  FileText,
  Flame,
  Kanban,
  Minus,
  Plus,
  Printer,
  Recycle,
  Rocket,
  Search,
  Send,
  Sparkles,
  Target,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  B2B_KANBAN_STAGES,
  buildMultiTouchCareTasksFromOrders,
  buildRecycledEvergreenDraft,
  buildZaloB2bQuoteText,
  EVERGREEN_ANGLE_META,
  extractLeadsFromRawComments,
  inferKanbanStageFromInquiry,
  LEAD_SEGMENT_CATALOG,
  type B2bKanbanStageId,
  type EvergreenAngle,
  type HuntedLeadCandidate,
  type LeadSegmentId,
} from '../../lib/socialflowGrowthTools';
import type { SocialFlowPost } from '../../lib/socialflowShared';

interface GrowthAutopilotTabProps {
  posts: SocialFlowPost[];
  orders: any[];
  products: any[];
  promotions: any[];
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
  showToast: (msg: string) => void;
  onRefreshSocialFlow: () => Promise<void>;
  onB2bConverted?: () => void;
}

export const SocialFlowGrowthAutopilotTab: React.FC<GrowthAutopilotTabProps> = ({
  posts,
  orders,
  products,
  promotions,
  apiFetch,
  showToast,
  onRefreshSocialFlow,
  onB2bConverted,
}) => {
  const [segment, setSegment] = useState<LeadSegmentId>('b2b_cafe');
  const [rawCommentInput, setRawCommentInput] = useState('');
  const [extractedLeads, setExtractedLeads] = useState<HuntedLeadCandidate[]>([]);
  const [pushedLeadIds, setPushedLeadIds] = useState<Record<string, number>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [comebackVoucher, setComebackVoucher] = useState(() => {
    const active = promotions.find((p) => Number(p.active) !== 0);
    return active?.code || 'ROAR15';
  });
  const [careStageFilter, setCareStageFilter] = useState<'all' | 'day1_welcome' | 'day3_taste' | 'day14_reorder' | 'day30_winback'>('all');

  const [recycleAngle, setRecycleAngle] = useState<EvergreenAngle>('owner_insight');
  const [playbookTitle, setPlaybookTitle] = useState('Phễu Đa Kênh Mẻ Rang Mới + Mẫu Thử B2B');
  const [playbookProduct, setPlaybookProduct] = useState(products[0]?.name_vi || 'ROAR Robusta Honey Buôn Ma Thuột');
  const [playbookPromo, setPlaybookPromo] = useState(promotions[0]?.code || 'ROAR15');

  const segmentCandidates = useMemo<HuntedLeadCandidate[]>(() => {
    return LEAD_SEGMENT_CATALOG[segment].samples.map((s, idx) => ({
      ...s,
      id: `seg-${segment}-${idx}`,
    }));
  }, [segment]);

  const careTasks = useMemo(
    () => buildMultiTouchCareTasksFromOrders(orders, comebackVoucher),
    [orders, comebackVoucher]
  );

  const filteredCareTasks = useMemo(
    () => (careStageFilter === 'all' ? careTasks : careTasks.filter((t) => t.stage === careStageFilter)),
    [careTasks, careStageFilter]
  );

  const evergreenPosts = useMemo(
    () => posts.filter((p) => p.status === 'published' || p.safety_score >= 85).slice(0, 6),
    [posts]
  );

  const handleExtractComments = () => {
    if (!rawCommentInput.trim()) {
      showToast('Hãy dán nội dung bình luận hoặc tin nhắn Facebook/TikTok vào ô bên trên.');
      return;
    }
    const found = extractLeadsFromRawComments(rawCommentInput, segment);
    setExtractedLeads(found);
    showToast(`Đã trích xuất & chấm điểm ${found.length} khách hàng tiềm năng!`);
  };

  const handlePushLeadToB2b = async (lead: HuntedLeadCandidate) => {
    setBusyKey(lead.id);
    try {
      const res = await apiFetch('/api/admin/socialflow/leads/push-b2b', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: lead.fullName,
          companyName: lead.companyName,
          phone: lead.phone,
          email: lead.email,
          city: lead.city,
          interest: lead.interest,
          sourceGroup: lead.sourceGroup,
          segment: lead.segment,
          score: lead.score,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể đẩy Lead sang B2B ROAR.');
        return;
      }
      setPushedLeadIds((prev) => ({ ...prev, [lead.id]: Number(json.inquiryId) }));
      showToast(`Đã đẩy "${lead.fullName}" vào Yêu cầu B2B ROAR #${json.inquiryId}!`);
      await onRefreshSocialFlow();
      if (onB2bConverted) onB2bConverted();
    } finally {
      setBusyKey(null);
    }
  };

  const handleSendCareNotification = async (task: ReturnType<typeof buildMultiTouchCareTasksFromOrders>[number]) => {
    if (task.customerId) {
      setBusyKey(task.id);
      try {
        const res = await apiFetch(`/api/admin/customers/${task.customerId}/notify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            titleVi: `ROAR COFFEE® · ${task.stageLabel}`,
            titleEn: `ROAR COFFEE® Care · ${task.orderCode}`,
            messageVi: task.message,
            messageEn: task.message,
            category: 'promo',
            linkUrl: `/promotions?code=${encodeURIComponent(comebackVoucher)}`,
          }),
        });
        if (res.ok) {
          showToast(`Đã gửi thông báo chăm sóc trực tiếp vào tài khoản ${task.customerName}!`);
          return;
        }
      } finally {
        setBusyKey(null);
      }
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(task.message).then(() => {
        showToast(`Đã sao chép tin nhắn chăm sóc ${task.customerName} để gửi Zalo/FB!`);
      }).catch(() => {});
    }
  };

  const handleRecyclePost = async (post: SocialFlowPost) => {
    setBusyKey(`recycle-${post.id}`);
    try {
      const draft = buildRecycledEvergreenDraft(post, recycleAngle);
      const nextWeekIso = `${new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)}T09:00`;
      const res = await apiFetch('/api/admin/socialflow/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...draft,
          status: 'pending_approval',
          scheduled_at: nextWeekIso,
        }),
      });
      if (!res.ok) {
        showToast('Không thể tái chế bài Evergreen.');
        return;
      }
      showToast(`Đã tái chế bài theo góc "${EVERGREEN_ANGLE_META[recycleAngle].label}" và đẩy vào Lịch đăng!`);
      await onRefreshSocialFlow();
    } finally {
      setBusyKey(null);
    }
  };

  const handleLaunchPlaybook = async () => {
    setBusyKey('playbook');
    try {
      const res = await apiFetch('/api/admin/socialflow/playbook/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: playbookTitle,
          productName: playbookProduct,
          promoCode: playbookPromo,
          goal: 'Phủ đa nền tảng & chuyển đổi Lead B2B / Đơn bán lẻ',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể kích hoạt Playbook.');
        return;
      }
      showToast(`Đã kích hoạt 1-Click Full-Funnel Playbook — tự động lên lịch ${json.createdCount} bài đa kênh!`);
      await onRefreshSocialFlow();
    } finally {
      setBusyKey(null);
    }
  };

  const copyText = (text: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => showToast(`Đã sao chép ${label}!`)).catch(() => {});
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. 1-Click Full-Funnel Playbook Launcher */}
      <div className="rounded-2xl border border-[#00552B]/25 dark:border-[#C6A667]/30 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              <Rocket className="w-3.5 h-3.5" />
              1-Click Full-Funnel Playbook Generator
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
              Tự động dựng chuỗi 3 bài Đa kênh (FB · TikTok · IG) lên lịch 3 ngày liên tiếp
            </h3>
          </div>
          <button
            type="button"
            disabled={busyKey === 'playbook'}
            onClick={handleLaunchPlaybook}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] font-bold text-xs px-4 py-2.5 transition"
          >
            <Zap className="w-4 h-4" />
            {busyKey === 'playbook' ? 'Đang khởi chạy...' : 'Chạy 1-Click Playbook ngay'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tên chiến dịch Phễu</label>
            <input
              type="text"
              value={playbookTitle}
              onChange={(e) => setPlaybookTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sản phẩm chủ lực ROAR</label>
            <select
              value={playbookProduct}
              onChange={(e) => setPlaybookProduct(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
            >
              {products.map((p) => (
                <option key={p.id} value={p.name_vi}>
                  {p.name_vi}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">Mã Voucher gắn Phễu</label>
            <select
              value={playbookPromo}
              onChange={(e) => setPlaybookPromo(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
            >
              {promotions.map((pm) => (
                <option key={pm.id} value={pm.code}>
                  {pm.code} — {pm.title_vi}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 2. Smart Lead Hunter & Bulk Comment Extractor */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Smart Lead Hunter & Trích xuất Bình luận B2B
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(LEAD_SEGMENT_CATALOG) as LeadSegmentId[]).map((seg) => (
                <button
                  key={seg}
                  type="button"
                  onClick={() => setSegment(seg)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    segment === seg
                      ? 'bg-[#00552B] text-white'
                      : 'bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {LEAD_SEGMENT_CATALOG[seg].label.split('&')[0]}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {LEAD_SEGMENT_CATALOG[segment].description}
          </p>

          {/* Comment Bulk Extractor */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3.5 space-y-2.5">
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-100">
              Dán hàng loạt bình luận Facebook / TikTok / Zalo để tự tách SĐT & chấm điểm Lead (0–100)
            </label>
            <textarea
              rows={3}
              value={rawCommentInput}
              onChange={(e) => setRawCommentInput(e.target.value)}
              placeholder={'Ví dụ:\nAnh Minh Quận 7: Cho mình xin báo giá sỉ 100kg/tháng dòng Espresso, SĐT 0909123456\nChị Lan HR: Cần 150 hộp quà Phin Giấy xuất VAT, gọi 0912888999'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-3 py-2 text-xs"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleExtractComments}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-2 text-xs font-semibold"
              >
                <Search className="w-3.5 h-3.5" />
                Quét & Chấm điểm Lead tự động
              </button>
            </div>
          </div>

          {/* Combined Lead List */}
          <div className="space-y-3">
            {[...extractedLeads, ...segmentCandidates].map((lead) => {
              const pushedId = pushedLeadIds[lead.id];
              return (
                <div
                  key={lead.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{lead.fullName}</span>
                        <span className="inline-flex items-center gap-1 rounded bg-orange-500/15 text-orange-700 dark:text-orange-300 px-2 py-0.5 text-[10px] font-bold">
                          <Flame className="w-3 h-3" />
                          {lead.score}/100
                        </span>
                        <span className="text-[11px] text-slate-500">{lead.city}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {[lead.companyName, lead.phone, lead.sourceGroup].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    {pushedId && (
                      <span className="rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                        Đã đẩy B2B #{pushedId}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200">{lead.interest}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => copyText(lead.suggestedFirstMessage, 'tin nhắn mở đầu')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#22342C] px-2.5 py-1.5 text-[11px] font-semibold"
                    >
                      <Copy className="w-3 h-3" />
                      Chép kịch bản chào hỏi
                    </button>
                    {!pushedId && (
                      <button
                        type="button"
                        disabled={busyKey === lead.id}
                        onClick={() => handlePushLeadToB2b(lead)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-3 py-1.5 text-[11px] font-bold"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Đẩy thẳng vào B2B ROAR
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Multi-Touch Care Drip (Synced with LIVE ROAR Orders) + Evergreen Auto-Recycle */}
        <div className="xl:col-span-5 space-y-5">
          {/* Multi-Touch Care Drip */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Chăm sóc Đa chạm Tự động (D1 → D3 → D14 → D30+)
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {careTasks.length} đơn thật
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={careStageFilter}
                onChange={(e) => setCareStageFilter(e.target.value as any)}
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-1.5 text-xs"
              >
                <option value="all">Tất cả chặng chăm sóc ({careTasks.length})</option>
                <option value="day1_welcome">Ngày 1 · Chào mừng & Hướng dẫn pha</option>
                <option value="day3_taste">Ngày 3 · Hỏi vị & Xin Review 5★</option>
                <option value="day14_reorder">Ngày 14 · Nhắc đặt mẻ mới</option>
                <option value="day30_winback">Ngày 30+ · Kéo quay lại (Win-Back)</option>
              </select>
              <input
                type="text"
                value={comebackVoucher}
                onChange={(e) => setComebackVoucher(e.target.value.toUpperCase())}
                placeholder="Mã Voucher"
                className="w-28 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-1.5 text-xs font-mono font-bold"
              />
            </div>

            {filteredCareTasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
                Chưa có đơn hàng ở chặng chăm sóc này.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {filteredCareTasks.slice(0, 8).map((task) => (
                  <div
                    key={task.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {task.customerName} · {task.orderCode}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">
                        {task.daysSinceOrder} ngày
                      </span>
                    </div>
                    <div className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">{task.stageLabel}</div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">{task.message}</p>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => copyText(task.message, `tin nhắn ${task.customerName}`)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#22342C] px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Copy className="w-3 h-3" />
                        Chép Zalo
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === task.id}
                        onClick={() => handleSendCareNotification(task)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-2.5 py-1 text-[11px] font-semibold"
                      >
                        <Send className="w-3 h-3" />
                        {task.customerId ? 'Đẩy thông báo tài khoản' : 'Chép gửi'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Evergreen Auto-Recycle Engine */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-3.5">
            <div className="flex items-center gap-2">
              <Recycle className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Evergreen Auto-Recycle (Tái chế bài hiệu quả)
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(Object.keys(EVERGREEN_ANGLE_META) as EvergreenAngle[]).map((ang) => (
                <button
                  key={ang}
                  type="button"
                  onClick={() => setRecycleAngle(ang)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    recycleAngle === ang
                      ? 'bg-[#00552B] text-white'
                      : 'bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {EVERGREEN_ANGLE_META[ang].label.split(' ')[0]} {EVERGREEN_ANGLE_META[ang].label.split(' ')[1]}
                </button>
              ))}
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {evergreenPosts.map((post) => (
                <div
                  key={post.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{post.title}</div>
                    <div className="text-[11px] text-slate-500">
                      An toàn {post.safety_score}/100 · Ước tính {Number(post.estimated_reach || 0).toLocaleString('vi-VN')} reach
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === `recycle-${post.id}`}
                    onClick={() => handleRecyclePost(post)}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-2.5 py-1.5 text-[11px] font-semibold"
                  >
                    <Sparkles className="w-3 h-3" />
                    Tái chế
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// TAB 7: B2B SALES KANBAN (5 STAGES) & INSTANT B2B QUOTATION BUILDER
// ============================================================================
interface B2bPipelineTabProps {
  inquiries: any[];
  products: any[];
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
  showToast: (msg: string) => void;
  onRefreshCms?: () => void;
}

export const SocialFlowB2bPipelineTab: React.FC<B2bPipelineTabProps> = ({
  inquiries,
  products,
  apiFetch,
  showToast,
  onRefreshCms,
}) => {
  const [movingId, setMovingId] = useState<number | null>(null);
  const [selectedInqId, setSelectedInqId] = useState<string>(inquiries[0] ? String(inquiries[0].id) : '');
  const [priceTier, setPriceTier] = useState<'wholesale' | 'retail'>('wholesale');
  const [includeVat, setIncludeVat] = useState(true);
  const [vatRate, setVatRate] = useState(8);
  const [quoteNote, setQuoteNote] = useState('Giao hàng miễn phí nội thành từ 20kg · Tặng gói mẫu thử 250g theo yêu cầu');
  const [quoteItems, setQuoteItems] = useState<Array<{ productId: number; name: string; qty: number; unitPrice: number }>>(() => {
    const first = products[0];
    if (!first) return [];
    const basePrice = Number(first.price_vnd || 220000);
    return [{ productId: Number(first.id), name: first.name_vi, qty: 20, unitPrice: Math.round(basePrice * 0.78) }];
  });
  const [copiedQuote, setCopiedQuote] = useState(false);

  const selectedInq = useMemo(
    () => inquiries.find((i) => String(i.id) === selectedInqId) || inquiries[0] || null,
    [inquiries, selectedInqId]
  );

  const handleMoveStage = async (inq: any, direction: -1 | 1) => {
    const currentStage = inferKanbanStageFromInquiry(inq);
    const idx = B2B_KANBAN_STAGES.findIndex((s) => s.id === currentStage);
    const nextIdx = Math.max(0, Math.min(B2B_KANBAN_STAGES.length - 1, idx + direction));
    if (nextIdx === idx) return;

    const target = B2B_KANBAN_STAGES[nextIdx];
    const cleanedNotes = String(inq.admin_notes || '').replace(/\[KANBAN:[^\]]+\]\s*/g, '').trim();
    const nextNotes = `[KANBAN:${target.id}] ${cleanedNotes}`.trim();

    setMovingId(Number(inq.id));
    try {
      const res = await apiFetch(`/api/admin/b2b/${inq.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: target.cmsStatus,
          quotedPrice: inq.quoted_price || '',
          adminNotes: nextNotes,
        }),
      });
      if (!res.ok) {
        showToast('Không thể cập nhật giai đoạn Kanban B2B.');
        return;
      }
      showToast(`Đã chuyển "${inq.company_name || inq.contact_name}" → ${target.label}`);
      if (onRefreshCms) onRefreshCms();
    } finally {
      setMovingId(null);
    }
  };

  const handleAddQuoteProduct = (productIdStr: string) => {
    const prod = products.find((p) => String(p.id) === productIdStr);
    if (!prod) return;
    const base = Number(prod.price_vnd || 220000);
    const unitPrice = priceTier === 'wholesale' ? Math.round(base * 0.78) : base;
    setQuoteItems((prev) => {
      const existing = prev.find((i) => i.productId === Number(prod.id));
      if (existing) {
        return prev.map((i) => (i.productId === Number(prod.id) ? { ...i, qty: i.qty + 10 } : i));
      }
      return [...prev, { productId: Number(prod.id), name: prod.name_vi, qty: 10, unitPrice }];
    });
  };

  const subtotal = useMemo(() => quoteItems.reduce((s, it) => s + it.qty * it.unitPrice, 0), [quoteItems]);
  const vatAmount = includeVat ? Math.round((subtotal * vatRate) / 100) : 0;
  const grandTotal = subtotal + vatAmount;

  const zaloQuoteText = useMemo(
    () =>
      buildZaloB2bQuoteText({
        companyName: selectedInq?.company_name || 'Quý Đối tác / Quán Cà Phê',
        contactName: selectedInq?.contact_name || 'Anh/Chị',
        priceTier,
        items: quoteItems,
        includeVat,
        vatRate,
        note: quoteNote,
      }),
    [selectedInq, priceTier, quoteItems, includeVat, vatRate, quoteNote]
  );

  const handleCopyQuote = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(zaloQuoteText).then(() => {
        setCopiedQuote(true);
        showToast('Đã sao chép Báo giá B2B chuẩn Zalo / Email!');
        setTimeout(() => setCopiedQuote(false), 1800);
      }).catch(() => {});
    }
  };

  const handleSaveQuoteToInquiry = async () => {
    if (!selectedInq) {
      showToast('Chưa có Yêu cầu B2B nào được chọn để lưu báo giá.');
      return;
    }
    const cleanedNotes = String(selectedInq.admin_notes || '').replace(/\[KANBAN:[^\]]+\]\s*/g, '').trim();
    const res = await apiFetch(`/api/admin/b2b/${selectedInq.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'quoted',
        quotedPrice: `${grandTotal.toLocaleString('vi-VN')}₫ (${priceTier === 'wholesale' ? 'Giá sỉ' : 'Giá lẻ'})`,
        adminNotes: `[KANBAN:pdf_quoted] ${cleanedNotes}`.trim(),
      }),
    });
    if (res.ok) {
      showToast(`Đã lưu báo giá ${grandTotal.toLocaleString('vi-VN')}₫ vào Yêu cầu B2B #${selectedInq.id}!`);
      if (onRefreshCms) onRefreshCms();
    }
  };

  return (
    <div className="space-y-6">
      {/* 5-Stage B2B Sales Kanban Board */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Kanban className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Bảng Pipeline B2B Sales Kanban (Đồng bộ trực tiếp Yêu cầu B2B ROAR)
            </h3>
          </div>
          <span className="text-xs text-slate-500">{inquiries.length} cơ hội B2B đang theo dõi</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {B2B_KANBAN_STAGES.map((stage, stageIdx) => {
            const stageItems = inquiries.filter((inq) => inferKanbanStageFromInquiry(inq) === stage.id);
            return (
              <div
                key={stage.id}
                className={`rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 ${stage.accentClass} bg-slate-50 dark:bg-[#0E1512] p-3 flex flex-col gap-2.5 min-h-[220px]`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{stage.label}</span>
                  <span className="rounded-md bg-white dark:bg-[#22342C] px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                    {stageItems.length}
                  </span>
                </div>

                {stageItems.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-[11px] text-slate-400 text-center py-6">
                    Chưa có deal
                  </div>
                ) : (
                  <div className="space-y-2">
                    {stageItems.map((inq) => (
                      <div
                        key={inq.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-2.5 space-y-1.5 shadow-xs"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                          {inq.company_name || inq.contact_name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {inq.contact_name} · {inq.phone}
                        </div>
                        {inq.quoted_price && (
                          <div className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667]">
                            {inq.quoted_price}
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800">
                          <button
                            type="button"
                            disabled={stageIdx === 0 || movingId === Number(inq.id)}
                            onClick={() => handleMoveStage(inq, -1)}
                            className="p-1 rounded bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300 disabled:opacity-30"
                            title="Lùi 1 chặng"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedInqId(String(inq.id))}
                            className="text-[10px] font-bold text-[#00552B] dark:text-[#C6A667] hover:underline"
                          >
                            Lập báo giá
                          </button>
                          <button
                            type="button"
                            disabled={stageIdx === B2B_KANBAN_STAGES.length - 1 || movingId === Number(inq.id)}
                            onClick={() => handleMoveStage(inq, 1)}
                            className="p-1 rounded bg-[#00552B] text-white disabled:opacity-30"
                            title="Tiến 1 chặng"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Instant B2B Quotation Builder */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Trình tạo Báo giá Sỉ B2B Nhanh (Đồng bộ danh mục ROAR)
              </h3>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setPriceTier('wholesale')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  priceTier === 'wholesale' ? 'bg-[#00552B] text-white' : 'bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300'
                }`}
              >
                Bảng giá Sỉ (-22%)
              </button>
              <button
                type="button"
                onClick={() => setPriceTier('retail')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  priceTier === 'retail' ? 'bg-[#00552B] text-white' : 'bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300'
                }`}
              >
                Giá niêm yết
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Khách hàng B2B nhận báo giá</label>
              <select
                value={selectedInqId}
                onChange={(e) => setSelectedInqId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
              >
                {inquiries.length === 0 && <option value="">Khách B2B mới</option>}
                {inquiries.map((inq) => (
                  <option key={inq.id} value={String(inq.id)}>
                    #{inq.id} · {inq.company_name || inq.contact_name} ({inq.contact_name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Thêm sản phẩm vào báo giá</label>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    handleAddQuoteProduct(e.target.value);
                    e.target.value = '';
                  }
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
              >
                <option value="">+ Chọn sản phẩm ROAR thêm vào bảng...</option>
                {products.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name_vi} ({Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quote Line Items */}
          <div className="space-y-2">
            {quoteItems.map((it, idx) => (
              <div
                key={it.productId}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="font-semibold text-slate-900 dark:text-white flex-1 min-w-[160px]">{it.name}</div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setQuoteItems((prev) =>
                        prev
                          .map((x, i) => (i === idx ? { ...x, qty: Math.max(0, x.qty - 5) } : x))
                          .filter((x) => x.qty > 0)
                      )
                    }
                    className="p-1 rounded bg-white dark:bg-[#22342C] border border-slate-200 dark:border-slate-700"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-10 text-center font-bold">{it.qty}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuoteItems((prev) => prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + 5 } : x)))
                    }
                    className="p-1 rounded bg-white dark:bg-[#22342C] border border-slate-200 dark:border-slate-700"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
                <input
                  type="number"
                  value={it.unitPrice}
                  onChange={(e) =>
                    setQuoteItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, unitPrice: Math.max(0, Number(e.target.value || 0)) } : x))
                    )
                  }
                  className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2 py-1 text-right font-mono"
                />
                <div className="w-28 text-right font-bold text-[#00552B] dark:text-[#C6A667]">
                  {(it.qty * it.unitPrice).toLocaleString('vi-VN')}₫
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <label className="inline-flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={includeVat}
                onChange={(e) => setIncludeVat(e.target.checked)}
                className="accent-[#00552B]"
              />
              Xuất hóa đơn VAT
              <select
                value={vatRate}
                onChange={(e) => setVatRate(Number(e.target.value))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2 py-1 text-xs"
              >
                <option value={8}>8%</option>
                <option value={10}>10%</option>
              </select>
            </label>
            <div className="text-right">
              <div className="text-[11px] text-slate-500">Tổng thanh toán dự kiến</div>
              <div className="text-lg font-extrabold text-[#00552B] dark:text-[#C6A667]">
                {grandTotal.toLocaleString('vi-VN')}₫
              </div>
            </div>
          </div>

          <input
            type="text"
            value={quoteNote}
            onChange={(e) => setQuoteNote(e.target.value)}
            placeholder="Ghi chú giao hàng / thanh toán..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
          />
        </div>

        {/* Ready-to-Send Zalo / Email Preview */}
        <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Bản xem trước Báo giá Zalo / Email
            </h4>
            <Briefcase className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          </div>
          <pre className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3.5 text-xs text-slate-800 dark:text-slate-100 whitespace-pre-wrap font-sans leading-relaxed max-h-80 overflow-y-auto">
            {zaloQuoteText}
          </pre>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyQuote}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold text-xs py-2.5 px-3"
            >
              {copiedQuote ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copiedQuote ? 'Đã sao chép!' : 'Sao chép gửi Zalo / Email'}
            </button>
            <button
              type="button"
              onClick={handleSaveQuoteToInquiry}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] font-bold text-xs py-2.5 px-3.5"
            >
              Lưu vào B2B CMS
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold"
              title="In báo giá"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
