import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  evaluateSocialFlowSafetyScore,
  type SocialFlowPlatform,
  type SocialFlowPost,
  type SocialFlowPostStatus,
} from '../../lib/socialflowShared';

interface TeamApprovalPanelProps {
  posts: SocialFlowPost[];
  busyAction: string | null;
  showToast: (msg: string) => void;
  onUpdatePostStatus: (postId: number, status: SocialFlowPostStatus) => Promise<void>;
  onSubmitDraft: (payload: {
    platform: SocialFlowPlatform;
    title: string;
    content: string;
    hashtags: string;
  }) => Promise<void>;
}

const REVIEW_NOTES_STORAGE_KEY = 'roar_socialflow_approval_notes_v11';

interface ReviewNoteRecord {
  note: string;
  reviewer: string;
  updatedAt: string;
  revisionRequested?: boolean;
}

function loadNotes(): Record<number, ReviewNoteRecord> {
  try {
    const raw = window.localStorage.getItem(REVIEW_NOTES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export const SocialFlowTeamApprovalPanel: React.FC<TeamApprovalPanelProps> = ({
  posts,
  busyAction,
  showToast,
  onUpdatePostStatus,
  onSubmitDraft,
}) => {
  const [filter, setFilter] = useState<'pending_approval' | 'draft' | 'scheduled' | 'all'>('pending_approval');
  const [notesByPostId, setNotesByPostId] = useState<Record<number, ReviewNoteRecord>>(() => loadNotes());
  const [draftNoteInput, setDraftNoteInput] = useState<Record<number, string>>({});
  const [showSubmitForm, setShowSubmitForm] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newPlatform, setNewPlatform] = useState<SocialFlowPlatform>('facebook_page');
  const [newHashtags, setNewHashtags] = useState('#ROARCoffee #CaPheRangMoc');

  useEffect(() => {
    try {
      window.localStorage.setItem(REVIEW_NOTES_STORAGE_KEY, JSON.stringify(notesByPostId));
    } catch {
      // ignore
    }
  }, [notesByPostId]);

  const queuePosts = useMemo(() => {
    if (filter === 'all') return posts;
    return posts.filter((p) => p.status === filter);
  }, [posts, filter]);

  const counts = useMemo(
    () => ({
      pending: posts.filter((p) => p.status === 'pending_approval').length,
      draft: posts.filter((p) => p.status === 'draft').length,
      scheduled: posts.filter((p) => p.status === 'scheduled').length,
    }),
    [posts]
  );

  const handleRequestRevision = async (post: SocialFlowPost) => {
    const note = (draftNoteInput[post.id] || '').trim() || 'Cần điều chỉnh lại Hook mở đầu và kiểm tra CTA mã ưu đãi.';
    setNotesByPostId((prev) => ({
      ...prev,
      [post.id]: {
        note,
        reviewer: 'Quản lý Nội dung',
        updatedAt: new Date().toISOString(),
        revisionRequested: true,
      },
    }));
    await onUpdatePostStatus(post.id, 'draft');
    showToast(`Đã trả bài "${post.title}" về Bản nháp kèm ghi chú chỉnh sửa.`);
  };

  const handleApproveAndSchedule = async (post: SocialFlowPost) => {
    const note = (draftNoteInput[post.id] || '').trim();
    if (note) {
      setNotesByPostId((prev) => ({
        ...prev,
        [post.id]: {
          note,
          reviewer: 'Quản lý Nội dung',
          updatedAt: new Date().toISOString(),
          revisionRequested: false,
        },
      }));
    }
    await onUpdatePostStatus(post.id, 'scheduled');
  };

  const handleCopyReviewDigest = () => {
    const pendingList = posts.filter((p) => p.status === 'pending_approval');
    if (pendingList.length === 0) {
      showToast('Hiện không có bài nào đang chờ duyệt.');
      return;
    }
    const digest = [
      `DANH SÁCH DUYỆT BÀI ROAR COFFEE® (${pendingList.length} bài chờ duyệt):`,
      ...pendingList.map((p, idx) => {
        const safety = evaluateSocialFlowSafetyScore(`${p.title}\n${p.content}`).score;
        return `${idx + 1}. [${p.platform}] ${p.title} · Policy ${safety}/100 · Lịch: ${p.scheduled_at || 'Chưa ấn định'}`;
      }),
    ].join('\n');
    navigator.clipboard?.writeText(digest).then(
      () => showToast('Đã sao chép bản tóm tắt duyệt bài gửi Zalo / Slack cho Quản lý!'),
      () => showToast('Không thể sao chép vào clipboard.')
    );
  };

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    await onSubmitDraft({
      platform: newPlatform,
      title: newTitle.trim(),
      content: newContent.trim(),
      hashtags: newHashtags.trim() || '#ROARCoffee',
    });
    setNewTitle('');
    setNewContent('');
    setShowSubmitForm(false);
    setFilter('pending_approval');
  };

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Hàng Đợi Duyệt Bài Đội Nhóm (Team Approval Queue)
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chấm điểm Policy Guard tự động trước khi duyệt lên lịch · Ghi chú yêu cầu sửa rõ ràng cho từng bản nháp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyReviewDigest}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            Chép Tóm Tắt Gửi Duyệt
          </button>
          <button
            type="button"
            onClick={() => setShowSubmitForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-2 text-xs font-bold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#C6A667]" />
            Nộp Bản Nháp Mới
          </button>
        </div>
      </div>

      {/* Staff Submit Draft Form */}
      {showSubmitForm && (
        <form
          onSubmit={handleStaffSubmit}
          className="rounded-2xl border border-[#00552B]/30 dark:border-[#C6A667]/30 bg-white dark:bg-[#16221D] p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <select
              value={newPlatform}
              onChange={(e) => setNewPlatform(e.target.value as SocialFlowPlatform)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="facebook_page">Facebook Page</option>
              <option value="tiktok">TikTok</option>
              <option value="instagram">Instagram</option>
              <option value="zalo_oa">Zalo OA</option>
              <option value="threads">Threads</option>
              <option value="youtube">YouTube Shorts</option>
            </select>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tiêu đề bài viết cần duyệt"
              className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <textarea
            rows={3}
            required
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Nội dung chi tiết bài viết..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={newHashtags}
              onChange={(e) => setNewHashtags(e.target.value)}
              className="flex-1 min-w-[200px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSubmitForm(false)}
                className="rounded-xl px-3 py-2 text-xs text-slate-500"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#00552B] text-white px-4 py-2 text-xs font-bold"
              >
                Gửi Vào Hàng Đợi Duyệt
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: 'pending_approval', label: `Chờ duyệt (${counts.pending})` },
            { id: 'draft', label: `Cần sửa / Nháp (${counts.draft})` },
            { id: 'scheduled', label: `Đã duyệt lên lịch (${counts.scheduled})` },
            { id: 'all', label: `Tất cả (${posts.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              filter === tab.id
                ? 'bg-[#00552B] text-white'
                : 'bg-white dark:bg-[#16221D] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Queue Items */}
      {queuePosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#16221D] p-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Không có bài viết nào trong trạng thái này.
        </div>
      ) : (
        <div className="space-y-3">
          {queuePosts.map((post) => {
            const safety = evaluateSocialFlowSafetyScore(`${post.title}\n${post.content}\n${post.hashtags || ''}`);
            const prevNote = notesByPostId[post.id];
            return (
              <div
                key={post.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">{post.title}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400">{post.platform}</span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                        safety.score >= 85
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : safety.score >= 65
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Policy {safety.score}/100
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    {post.scheduled_at || 'Chưa chọn giờ'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {post.content}
                </p>

                {safety.flags.length > 0 && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">
                    Lưu ý Policy Guard: {safety.flags.join(' · ')}
                  </p>
                )}

                {prevNote && (
                  <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-700/40 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">{prevNote.reviewer}:</span> {prevNote.note}
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <input
                    type="text"
                    value={draftNoteInput[post.id] || ''}
                    onChange={(e) => setDraftNoteInput((prev) => ({ ...prev, [post.id]: e.target.value }))}
                    placeholder="Ghi chú duyệt bài / yêu cầu chỉnh sửa..."
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    {post.status !== 'draft' && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleRequestRevision(post)}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-300 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 px-3 py-1.5 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/30 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Yêu cầu sửa
                      </button>
                    )}
                    {post.status !== 'scheduled' && post.status !== 'published' && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleApproveAndSchedule(post)}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-1.5 text-xs font-bold whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#C6A667]" />
                        Duyệt & Lên lịch
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default SocialFlowTeamApprovalPanel;
