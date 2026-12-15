import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookMarked,
  Bot,
  Briefcase,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CloudDownload,
  CloudUpload,
  Copy,
  ExternalLink,
  Flame,
  Globe,
  Inbox,
  Kanban,
  LayoutList,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Tv,
  Users,
  Video,
  Wand2,
  Webhook,
  Workflow,
  X,
  Zap,
  Image as ImageIcon,
  Layers,
  Mic,
  FileBarChart2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  evaluateSocialFlowSafetyScore,
  getPlatformMeta,
  SOCIALFLOW_PLATFORMS,
  type SocialFlowAiMode,
  type SocialFlowAiResponse,
  type SocialFlowChannel,
  type SocialFlowChannelStatus,
  type SocialFlowInboxItem,
  type SocialFlowOverviewPayload,
  type SocialFlowPlatform,
  type SocialFlowPost,
  type SocialFlowPostStatus,
} from '../../lib/socialflowShared';
import { autoFixPostWithUtm, runPrePublishViralAudit } from '../../lib/socialflowGrowthTools';
import { SocialFlowBrandCardDesigner, SocialFlowTeleprompterWidget } from './SocialFlowBrandStudio';
import { SocialFlowB2bPipelineTab, SocialFlowGrowthAutopilotTab } from './SocialFlowDeepTabs';
import { SocialFlowWebhookStudio } from './SocialFlowWebhookStudio';
import {
  SocialFlowAttributionAndInventoryPanel,
  SocialFlowSmartCalendarView,
  SocialFlowUgcRadarPanel,
  type SocialFlowIntelligenceData,
  type SocialFlowInventoryAlert,
  type SocialFlowUgcItem,
} from './SocialFlowIntelligencePanels';
import { SocialFlowVisualStudioTab } from './SocialFlowVisualStudioTab';
import { SocialFlowCreatorVaultTab } from './SocialFlowCreatorVaultTab';
import {
  SocialFlowExecutiveReportModal,
  SocialFlowMorningRadar,
} from './SocialFlowExecutiveSuite';
import {
  pullSocialFlowCloudBackup,
  pushSocialFlowCloudBackup,
  readLocalSocialFlowCloudMeta,
  type SocialFlowCloudMeta,
} from '../../lib/socialflowCloudSync';
import { PromoReelExporterModal } from '../PromoReelExporterModal';
import { SocialFlowViralCampaignModal } from './SocialFlowViralCampaignModal';
import { SocialFlowAutomationSuiteTab } from './SocialFlowAutomationSuiteTab';
import { SocialFlowQuickSnippetsDrawer } from './SocialFlowQuickSnippetsDrawer';
import { SocialFlowTeamApprovalPanel } from './SocialFlowTeamApprovalPanel';
import { SocialFlowInboxShieldPanel } from './SocialFlowInboxShieldPanel';
import { SocialFlowProfitRoasSimulator } from './SocialFlowProfitRoasSimulator';

export type SocialFlowTab =
  | 'overview'
  | 'studio'
  | 'scheduler'
  | 'inbox'
  | 'channels'
  | 'growth'
  | 'b2b_kanban'
  | 'visual_studio'
  | 'creator_vault'
  | 'automation';
type StudioToolTab = 'campaign' | 'hooks' | 'teleprompter' | 'brand_card';

export interface SocialFlowLaunchPreset {
  nonce: number;
  tab?: SocialFlowTab;
  productId?: string;
  promoCode?: string;
  articleSlug?: string;
  topic?: string;
}

interface SocialFlowHubPanelProps {
  products: any[];
  promotions: any[];
  articles: any[];
  orders?: any[];
  inquiries?: any[];
  customers?: any[];
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
  showToast: (msg: string) => void;
  onB2bConverted?: () => void;
  launchPreset?: SocialFlowLaunchPreset | null;
  onOpenWarRoom?: () => void;
  onDataSnapshot?: (payload: SocialFlowOverviewPayload) => void;
}

const POST_STATUS_LABELS: Record<SocialFlowPostStatus, { label: string; badgeClass: string }> = {
  draft: {
    label: 'Bản nháp',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  pending_approval: {
    label: 'Chờ duyệt',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  },
  scheduled: {
    label: 'Đã lên lịch',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
  },
  published: {
    label: 'Đã xuất bản',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
};

const CHANNEL_STATUS_LABELS: Record<SocialFlowChannelStatus, string> = {
  active: 'Đang hoạt động',
  warmup: 'Đang làm ấm (Warmup)',
  paused: 'Tạm dừng',
};

const PLATFORM_COMPOSE_URLS: Record<SocialFlowPlatform, string> = {
  facebook_page: 'https://www.facebook.com/',
  tiktok: 'https://www.tiktok.com/upload',
  instagram: 'https://www.instagram.com/',
  zalo_oa: 'https://oa.zalo.me/',
  facebook_group: 'https://www.facebook.com/groups/feed/',
  threads: 'https://www.threads.net/',
  youtube: 'https://studio.youtube.com/',
};

export const SocialFlowHubPanel: React.FC<SocialFlowHubPanelProps> = ({
  products,
  promotions,
  articles,
  orders = [],
  inquiries = [],
  apiFetch,
  showToast,
  onB2bConverted,
  launchPreset,
  onOpenWarRoom,
  onDataSnapshot,
}) => {
  const [activeTab, setActiveTab] = useState<SocialFlowTab>('overview');
  const [data, setData] = useState<SocialFlowOverviewPayload | null>(null);
  const [intelligence, setIntelligence] = useState<SocialFlowIntelligenceData | null>(null);
  const [intelligenceLoading, setIntelligenceLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showExecutiveReport, setShowExecutiveReport] = useState(false);
  const [showReelExporter, setShowReelExporter] = useState(false);
  const [showViralCampaignModal, setShowViralCampaignModal] = useState(false);
  const [showSnippetsDrawer, setShowSnippetsDrawer] = useState(false);
  const [cloudSyncMeta, setCloudSyncMeta] = useState<SocialFlowCloudMeta | null>(() =>
    readLocalSocialFlowCloudMeta()
  );

  // Tab 2 · AI Content Studio state
  const [studioTool, setStudioTool] = useState<StudioToolTab>('campaign');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedPromoCode, setSelectedPromoCode] = useState<string>('');
  const [selectedArticleSlug, setSelectedArticleSlug] = useState<string>('');
  const [studioTopic, setStudioTopic] = useState('Mẻ rang Robusta Honey mới xuất xưởng — Khơi bản lĩnh sáng nay');
  const [studioObjective, setStudioObjective] = useState('Tăng đơn hàng bán lẻ & thu hút Lead chủ quán B2B');
  const [aiResult, setAiResult] = useState<SocialFlowAiResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Tab 3 · Scheduler state
  const [schedulerView, setSchedulerView] = useState<'list' | 'calendar' | 'approval'>('list');
  const [postFilter, setPostFilter] = useState<'all' | SocialFlowPostStatus>('all');
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<number | null>(null);
  const [postForm, setPostForm] = useState({
    channel_id: '',
    platform: 'facebook_page' as SocialFlowPlatform,
    title: '',
    content: '',
    hashtags: '#ROARCoffee #KhoiBanLinh #CaPheRangMoc',
    cta_text: 'Đặt mẻ rang mới ngay',
    status: 'pending_approval' as SocialFlowPostStatus,
    scheduled_at: `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T09:00`,
    product_name: '',
    promo_code: '',
  });

  // Tab 4 · Inbox & Automation state
  const [inboxFilter, setInboxFilter] = useState<'all' | 'hot' | 'unread'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [activeInboxMacroTargetId, setActiveInboxMacroTargetId] = useState<number | null>(null);

  // Tab 5 · Channels & Campaigns state
  const [newChannelForm, setNewChannelForm] = useState({
    name: '',
    platform: 'facebook_page' as SocialFlowPlatform,
    handle: '',
    followers: '5000',
    daily_reach: '2500',
    engagement_rate: '5.0',
    webhook_url: '',
  });
  const [webhookDrafts, setWebhookDrafts] = useState<Record<number, string>>({});
  const [editingChannelId, setEditingChannelId] = useState<number | null>(null);
  const [editChannelDraft, setEditChannelDraft] = useState<{
    name: string;
    platform: SocialFlowPlatform;
    handle: string;
    status: SocialFlowChannelStatus;
    followers: string;
    daily_reach: string;
    engagement_rate: string;
    webhook_url: string;
  } | null>(null);
  const [confirmDeleteChannelId, setConfirmDeleteChannelId] = useState<number | null>(null);

  const loadIntelligence = useCallback(async () => {
    setIntelligenceLoading(true);
    try {
      const res = await apiFetch('/api/admin/socialflow/intelligence');
      if (res.ok) {
        const payload = (await res.json()) as SocialFlowIntelligenceData;
        setIntelligence(payload);
      }
    } catch {
      // non-fatal; overview still works
    } finally {
      setIntelligenceLoading(false);
    }
  }, [apiFetch]);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [res] = await Promise.all([
        apiFetch('/api/admin/socialflow/overview'),
        loadIntelligence(),
      ]);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Không thể tải dữ liệu SocialFlow Hub.');
        return;
      }
      const payload = (await res.json()) as SocialFlowOverviewPayload;
      setData(payload);
      onDataSnapshot?.(payload);
      setWebhookDrafts((prev) => {
        const next = { ...prev };
        for (const ch of payload.channels || []) {
          if (next[ch.id] === undefined) next[ch.id] = ch.webhook_url || '';
        }
        return next;
      });
    } catch {
      showToast('Lỗi kết nối tới máy chủ SocialFlow.');
    } finally {
      setLoading(false);
    }
  }, [apiFetch, loadIntelligence, onDataSnapshot, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Apply deep-link launch presets from ROAR Products, Promotions, or Command Palette
  useEffect(() => {
    if (!launchPreset) return;
    if (launchPreset.tab) setActiveTab(launchPreset.tab);
    if (launchPreset.productId) setSelectedProductId(launchPreset.productId);
    if (launchPreset.promoCode) setSelectedPromoCode(launchPreset.promoCode);
    if (launchPreset.articleSlug) setSelectedArticleSlug(launchPreset.articleSlug);
    if (launchPreset.topic) setStudioTopic(launchPreset.topic);
  }, [launchPreset]);

  // Pre-select first product & active promotion once loaded
  useEffect(() => {
    if (!selectedProductId && products.length > 0) {
      setSelectedProductId(String(products[0].id));
    }
  }, [products, selectedProductId]);

  useEffect(() => {
    if (!selectedPromoCode && promotions.length > 0) {
      const activePromo = promotions.find((p) => Number(p.active) !== 0) || promotions[0];
      if (activePromo?.code) setSelectedPromoCode(String(activePromo.code));
    }
  }, [promotions, selectedPromoCode]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === selectedProductId) || null,
    [products, selectedProductId]
  );

  const selectedArticle = useMemo(
    () => articles.find((a) => String(a.slug) === selectedArticleSlug) || null,
    [articles, selectedArticleSlug]
  );

  const liveComposerSafety = useMemo(
    () => evaluateSocialFlowSafetyScore(postForm.content, postForm.title),
    [postForm.content, postForm.title]
  );

  const liveViralAudit = useMemo(
    () =>
      runPrePublishViralAudit({
        title: postForm.title,
        content: postForm.content,
        hashtags: postForm.hashtags,
        cta: postForm.cta_text,
      }),
    [postForm.title, postForm.content, postForm.hashtags, postForm.cta_text]
  );

  const handleAutoFixComposer = () => {
    const fixed = autoFixPostWithUtm({
      title: postForm.title,
      content: postForm.content,
      hashtags: postForm.hashtags,
      platform: postForm.platform,
      promoCode: postForm.promo_code || selectedPromoCode,
    });
    setPostForm((prev) => ({
      ...prev,
      title: fixed.title,
      content: fixed.content,
      hashtags: fixed.hashtags,
    }));
    showToast(
      fixed.fixedCount > 0
        ? `Đã tự sửa ${fixed.fixedCount} từ nhạy cảm Anti-Spam & gắn link UTM ROAR!`
        : 'Đã tối ưu chuẩn an toàn nội dung & gắn link UTM ROAR!'
    );
  };

  // ---------- TAB 2: AI STUDIO HANDLERS ----------
  const handleGenerateAi = async (mode: SocialFlowAiMode) => {
    setAiLoading(true);
    setStudioTool(mode);
    try {
      const res = await apiFetch('/api/admin/socialflow/ai-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          topic: studioTopic,
          objective: studioObjective,
          productId: selectedProduct?.id || null,
          productName: selectedProduct?.name_vi || '',
          productPrice: selectedProduct?.price_vnd ? `${Number(selectedProduct.price_vnd).toLocaleString('vi-VN')}₫` : '',
          promoCode: selectedPromoCode,
          articleSlug: selectedArticle?.slug || '',
          articleTitle: selectedArticle?.title_vi || '',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể sinh nội dung AI.');
        return;
      }
      setAiResult(json as SocialFlowAiResponse);
      showToast(
        json.provider === 'gemini'
          ? 'Đã tạo nội dung bằng Gemini AI chuẩn gu ROAR COFFEE®!'
          : 'Đã tạo nội dung bằng ROAR Brand Engine (fallback sẵn sàng)!'
      );
      loadOverview();
    } catch {
      showToast('Không thể kết nối bộ sinh nội dung AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleQuickPushPost = async (payload: {
    platform: SocialFlowPlatform;
    title: string;
    content: string;
    hashtags: string;
    cta_text?: string;
  }) => {
    setBusyAction(`push-${payload.platform}-${payload.title.slice(0, 10)}`);
    try {
      const matchedCh = data?.channels.find((c) => c.platform === payload.platform);
      const res = await apiFetch('/api/admin/socialflow/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel_id: matchedCh?.id || null,
          platform: payload.platform,
          title: payload.title,
          content: payload.content,
          hashtags: payload.hashtags,
          cta_text: payload.cta_text || `Dùng mã ${selectedPromoCode || 'ROAR15'}`,
          status: 'pending_approval',
          scheduled_at: `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T09:00`,
          product_id: selectedProduct?.id || null,
          product_name: selectedProduct?.name_vi || '',
          promo_code: selectedPromoCode || '',
          article_slug: selectedArticle?.slug || '',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể đẩy bài vào Lịch đăng.');
        return;
      }
      showToast(`Đã đẩy "${payload.title}" vào Lịch đăng (Chờ duyệt)!`);
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handlePushAllCampaignPosts = async () => {
    if (!aiResult?.campaignPosts?.length) return;
    setBusyAction('push-all');
    try {
      let count = 0;
      for (const item of aiResult.campaignPosts) {
        const matchedCh = data?.channels.find((c) => c.platform === item.platform);
        const res = await apiFetch('/api/admin/socialflow/posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channel_id: matchedCh?.id || null,
            platform: item.platform,
            title: item.title,
            content: item.content,
            hashtags: item.hashtags,
            cta_text: item.cta,
            status: 'pending_approval',
            scheduled_at: `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T09:00`,
            product_id: selectedProduct?.id || null,
            product_name: selectedProduct?.name_vi || '',
            promo_code: selectedPromoCode || '',
            article_slug: selectedArticle?.slug || '',
          }),
        });
        if (res.ok) count += 1;
      }
      showToast(`Đã đẩy ${count} bài đa nền tảng vào Lịch đăng chờ duyệt!`);
      await loadOverview();
      setActiveTab('scheduler');
    } finally {
      setBusyAction(null);
    }
  };

  // ---------- TAB 3: SCHEDULER HANDLERS ----------
  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postForm.title.trim() || !postForm.content.trim()) {
      showToast('Vui lòng nhập tiêu đề và nội dung bài đăng.');
      return;
    }
    setBusyAction('create-post');
    try {
      const res = await apiFetch('/api/admin/socialflow/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...postForm,
          channel_id: postForm.channel_id ? Number(postForm.channel_id) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể tạo bài viết.');
        return;
      }
      showToast('Đã lưu bài viết vào Lịch đăng SocialFlow!');
      setPostForm((prev) => ({ ...prev, title: '', content: '' }));
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdatePostStatus = async (post: SocialFlowPost, nextStatus: SocialFlowPostStatus) => {
    setBusyAction(`post-${post.id}-${nextStatus}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/posts/${post.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể cập nhật trạng thái bài viết.');
        return;
      }
      if (nextStatus === 'published') {
        const whMsg = json.webhookResult
          ? ` · Webhook: ${json.webhookResult.message}`
          : ' · Đã kiểm duyệt an toàn nội dung';
        showToast(`Đã xuất bản bài "${post.title}"${whMsg}`);
      } else {
        showToast(`Đã chuyển bài "${post.title}" sang ${POST_STATUS_LABELS[nextStatus].label}`);
      }
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncPostToJournal = async (post: SocialFlowPost) => {
    setBusyAction(`journal-${post.id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/posts/${post.id}/sync-journal`, {
        method: 'POST',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || 'Không thể đồng bộ bài lên Blog ROAR Journal.');
        return;
      }
      showToast(`Đã đăng thẳng bài "${post.title}" lên Blog ROAR (${json.url || '/journal'})!`);
      await loadOverview();
      onB2bConverted?.();
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeletePost = async (id: number) => {
    setBusyAction(`del-post-${id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/posts/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        showToast('Không thể xóa bài viết.');
        return;
      }
      setConfirmDeletePostId(null);
      showToast('Đã xóa bài viết khỏi Lịch đăng.');
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  // ---------- TAB 4: INBOX & AUTOMATION HANDLERS ----------
  const handleReplyInbox = async (item: SocialFlowInboxItem) => {
    const reply = (replyDrafts[item.id] ?? item.reply_text ?? '').trim();
    if (!reply) {
      showToast('Vui lòng nhập nội dung phản hồi trước khi gửi.');
      return;
    }
    setBusyAction(`reply-${item.id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/inbox/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply_text: reply, status: 'replied' }),
      });
      if (!res.ok) {
        showToast('Không thể lưu phản hồi.');
        return;
      }
      showToast(`Đã gửi phản hồi cho ${item.sender_name}!`);
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleConvertLead = async (item: SocialFlowInboxItem) => {
    setBusyAction(`convert-${item.id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/inbox/${item.id}/convert-lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể chuyển đổi Hot Lead.');
        return;
      }
      showToast(`Đã chuyển Hot Lead "${item.sender_name}" thành Yêu cầu B2B #${json.inquiryId} trong CMS ROAR!`);
      await loadOverview();
      if (onB2bConverted) onB2bConverted();
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleAutomation = async (id: number, enabled: boolean) => {
    setBusyAction(`auto-${id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/automations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      if (res.ok) {
        showToast(enabled ? 'Đã bật kịch bản tự động hóa.' : 'Đã tạm tắt kịch bản tự động hóa.');
        await loadOverview();
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAutomation = async (id: number) => {
    setBusyAction(`auto-run-${id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/automations/${id}/run`, { method: 'POST' });
      const json = await res.json();
      if (res.ok) {
        showToast(json.summary || 'Đã chạy thử kịch bản tự động hóa!');
        await loadOverview();
      }
    } finally {
      setBusyAction(null);
    }
  };

  // ---------- TAB 5: CHANNELS & CAMPAIGNS HANDLERS ----------
  const handleAddChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelForm.name.trim()) {
      showToast('Vui lòng nhập tên kênh cần kết nối.');
      return;
    }
    setBusyAction('add-channel');
    try {
      const res = await apiFetch('/api/admin/socialflow/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newChannelForm.name.trim(),
          platform: newChannelForm.platform,
          handle: newChannelForm.handle.trim(),
          followers: Number(newChannelForm.followers || 0),
          daily_reach: Number(newChannelForm.daily_reach || 0),
          engagement_rate: Number(newChannelForm.engagement_rate || 4.5),
          webhook_url: newChannelForm.webhook_url.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể thêm kênh mới.');
        return;
      }
      showToast(`Đã thêm kênh "${newChannelForm.name.trim()}"!`);
      setNewChannelForm({
        name: '',
        platform: 'facebook_page',
        handle: '',
        followers: '5000',
        daily_reach: '2500',
        engagement_rate: '5.0',
        webhook_url: '',
      });
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleQuickPatchChannel = async (id: number, patch: Record<string, unknown>, successMsg: string) => {
    setBusyAction(`ch-${id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/channels/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể cập nhật kênh.');
        return;
      }
      showToast(successMsg);
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const openInlineEditChannel = (ch: SocialFlowChannel) => {
    setConfirmDeleteChannelId(null);
    setEditingChannelId(ch.id);
    setEditChannelDraft({
      name: ch.name,
      platform: ch.platform,
      handle: ch.handle || '',
      status: ch.status,
      followers: String(ch.followers ?? 0),
      daily_reach: String(ch.daily_reach ?? 0),
      engagement_rate: String(ch.engagement_rate ?? 0),
      webhook_url: webhookDrafts[ch.id] ?? ch.webhook_url ?? '',
    });
  };

  const handleSaveInlineEditChannel = async (id: number) => {
    if (!editChannelDraft) return;
    if (!editChannelDraft.name.trim()) {
      showToast('Tên kênh không được để trống.');
      return;
    }
    setBusyAction(`edit-ch-${id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/channels/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editChannelDraft.name.trim(),
          platform: editChannelDraft.platform,
          handle: editChannelDraft.handle.trim(),
          status: editChannelDraft.status,
          followers: Number(editChannelDraft.followers || 0),
          daily_reach: Number(editChannelDraft.daily_reach || 0),
          engagement_rate: Number(editChannelDraft.engagement_rate || 0),
          webhook_url: editChannelDraft.webhook_url.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể lưu chỉnh sửa kênh.');
        return;
      }
      setWebhookDrafts((prev) => ({ ...prev, [id]: editChannelDraft.webhook_url.trim() }));
      setEditingChannelId(null);
      setEditChannelDraft(null);
      showToast(`Đã cập nhật thông tin kênh "${editChannelDraft.name.trim()}"!`);
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteChannel = async (id: number) => {
    setBusyAction(`del-ch-${id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/channels/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể xóa kênh.');
        return;
      }
      setConfirmDeleteChannelId(null);
      if (editingChannelId === id) {
        setEditingChannelId(null);
        setEditChannelDraft(null);
      }
      showToast('Đã xóa kênh khỏi SocialFlow Hub.');
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handlePingWebhook = async (ch: SocialFlowChannel) => {
    const candidateUrl = (webhookDrafts[ch.id] ?? ch.webhook_url ?? '').trim();
    if (!candidateUrl) {
      showToast('Vui lòng nhập HTTPS Webhook URL (Make/Zapier/n8n) trước khi Ping.');
      return;
    }
    setBusyAction(`ping-${ch.id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/channels/${ch.id}/test-webhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhook_url: candidateUrl }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || json.message || 'Kiểm tra Webhook không thành công.');
      } else {
        showToast(`Ping Webhook thành công: ${json.message || 'OK'}`);
      }
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleActivateCampaign = async (id: number, name: string) => {
    setBusyAction(`camp-${id}`);
    try {
      const res = await apiFetch(`/api/admin/socialflow/campaigns/${id}/activate`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Không thể kích hoạt chiến dịch.');
        return;
      }
      showToast(`Đã kích hoạt "${name}" và tạo 1 bài chờ duyệt trong Lịch đăng!`);
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  // Intelligence & Smart Calendar handlers
  const handlePromoteInventoryAlert = (alert: SocialFlowInventoryAlert, openBrandCard = false) => {
    if (alert.productId) {
      setSelectedProductId(String(alert.productId));
    }
    if (alert.suggestedPromoCode) {
      setSelectedPromoCode(alert.suggestedPromoCode);
    }
    setStudioTopic(alert.suggestedTopic);
    setStudioTool(openBrandCard ? 'brand_card' : 'campaign');
    setActiveTab('studio');
    showToast(
      openBrandCard
        ? `Đã nạp "${alert.productName}" sang Brand Card Designer (chọn 9:16 hoặc Carousel)!`
        : `Đã nạp "${alert.productName}" kèm mã ${alert.suggestedPromoCode} vào AI Studio!`
    );
  };

  const handleAutofillCalendar = async () => {
    setBusyAction('calendar-autofill');
    try {
      const res = await apiFetch('/api/admin/socialflow/calendar/autofill', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || 'Không thể lấp lịch tự động.');
        return;
      }
      if (Number(json.createdCount || 0) === 0) {
        showToast('Lịch 7 ngày tới đã kín bài — không còn ngày trống!');
      } else {
        showToast(`AI đã tự lấp ${json.createdCount} ngày trống vào khung giờ vàng F&B!`);
      }
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleReschedulePost = async (post: SocialFlowPost, nextScheduledAt: string) => {
    setBusyAction(`resched-${post.id}`);
    try {
      const nextStatus: SocialFlowPostStatus = post.status === 'draft' ? 'scheduled' : post.status;
      const res = await apiFetch(`/api/admin/socialflow/posts/${post.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduled_at: nextScheduledAt, status: nextStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || 'Không thể đổi giờ đăng bài.');
        return;
      }
      showToast(`Đã dời lịch bài "${post.title}" sang ${nextScheduledAt.replace('T', ' ')}!`);
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateUgcPost = async (item: SocialFlowUgcItem, platform: SocialFlowPlatform) => {
    setBusyAction(`ugc-${item.id}`);
    try {
      const matchedCh = data?.channels.find((c) => c.platform === platform);
      const promoCode = selectedPromoCode || 'ROAR15';
      const title = `[Khách thật nói gì] ${item.title}`;
      const content = `“${item.quote}”\n— Chia sẻ từ ${item.author} (${item.sourceLabel}).\n\nCảm ơn cộng đồng ROAR COFFEE® luôn đồng hành cùng những mẻ rang mộc chuẩn vị Tây Nguyên.\nTrải nghiệm ngay ${item.productName} và nhập mã ${promoCode} tại cửa hàng ROAR hôm nay!`;
      const res = await apiFetch('/api/admin/socialflow/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel_id: matchedCh?.id || null,
          platform,
          title,
          content,
          hashtags: '#ROARCoffee #FeedbackKhachHang #CongDongROAR #CaPheRangMoc',
          cta_text: `Trải nghiệm cùng mã ${promoCode}`,
          status: 'pending_approval',
          scheduled_at: `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T07:30`,
          product_name: item.productName,
          promo_code: promoCode,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json.error || 'Không thể tạo bài Feedback.');
        return;
      }
      showToast(`Đã biến "${item.sourceLabel}" thành bài Feedback chờ duyệt trong Lịch đăng!`);
      await loadOverview();
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenBrandCardFromUgc = (item: SocialFlowUgcItem) => {
    setStudioTopic(`“${item.quote.slice(0, 110)}” — ${item.author}`);
    setStudioTool('brand_card');
    setActiveTab('studio');
    showToast(`Đã nạp lời khen của ${item.author} sang Brand Card Designer — chọn định dạng 9:16 để xuất ảnh!`);
  };

  // Filtered lists
  const filteredPosts = useMemo(() => {
    const all = data?.posts || [];
    if (postFilter === 'all') return all;
    return all.filter((p) => p.status === postFilter);
  }, [data?.posts, postFilter]);

  const filteredInbox = useMemo(() => {
    const all = data?.inbox || [];
    if (inboxFilter === 'hot') return all.filter((i) => Number(i.is_hot_lead) === 1);
    if (inboxFilter === 'unread') return all.filter((i) => i.status === 'unread');
    return all;
  }, [data?.inbox, inboxFilter]);

  const copyToClipboard = (text: string, label: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => showToast(`Đã sao chép ${label}!`)).catch(() => {});
    }
  };

  const handlePushCloudSync = async () => {
    if (!data) return;
    setBusyAction('cloud-push');
    try {
      const result = await pushSocialFlowCloudBackup(data);
      if (!result.ok) {
        showToast(result.error || 'Chưa thể sao lưu SocialFlow lên Firestore.');
        return;
      }
      if (result.meta) setCloudSyncMeta(result.meta);
      showToast(
        `Đã đồng bộ SocialFlow lên Cloud Firestore (v${result.meta?.version || 1} · ${result.meta?.postsCount || 0} bài, ${result.meta?.channelsCount || 0} kênh)!`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullCloudSync = async () => {
    setBusyAction('cloud-pull');
    try {
      const result = await pullSocialFlowCloudBackup();
      if (!result.ok || !result.snapshot) {
        showToast(result.error || 'Chưa tìm thấy bản sao lưu SocialFlow trên Cloud.');
        return;
      }
      setData(result.snapshot.overview);
      onDataSnapshot?.(result.snapshot.overview);
      if (result.meta) setCloudSyncMeta(result.meta);
      showToast(
        `Đã khôi phục SocialFlow từ Cloud v${result.meta?.version || 1} (${result.meta?.postsCount || 0} bài viết & Swipe Vault)!`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const tabs: Array<{ id: SocialFlowTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: '1. Tổng quan', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'studio', label: '2. AI Content Studio', icon: <Sparkles className="w-4 h-4" /> },
    {
      id: 'scheduler',
      label: '3. Lịch đăng & Duyệt bài',
      icon: <CalendarIcon className="w-4 h-4" />,
      badge: data?.kpis.pendingPosts || undefined,
    },
    {
      id: 'inbox',
      label: '4. Hộp thư & Tự động hóa',
      icon: <Inbox className="w-4 h-4" />,
      badge: data?.kpis.hotLeads || undefined,
    },
    {
      id: 'channels',
      label: '5. Kênh, Webhook & Mùa vụ',
      icon: <Webhook className="w-4 h-4" />,
      badge: data?.channels.length || undefined,
    },
    {
      id: 'growth',
      label: '6. Growth & Lead Hunter',
      icon: <Rocket className="w-4 h-4" />,
    },
    {
      id: 'b2b_kanban',
      label: '7. B2B Kanban & Báo giá',
      icon: <Kanban className="w-4 h-4" />,
      badge: inquiries.length || undefined,
    },
    {
      id: 'visual_studio',
      label: '8. Media & Visual Lab',
      icon: <Layers className="w-4 h-4" />,
    },
    {
      id: 'creator_vault',
      label: '9. Voice AI, Policy & Swipe',
      icon: <Mic className="w-4 h-4" />,
    },
    {
      id: 'automation',
      label: '10. Toàn trình & Workflow',
      icon: <Workflow className="w-4 h-4" />,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-3xl border border-[#00552B]/20 dark:border-[#C6A667]/30 bg-[#003D25] text-white p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C6A667]">
              <Zap className="w-3.5 h-3.5" />
              ROAR COFFEE® · SOCIALFLOW V1.1 HUB
            </div>
            <h2 className="mt-1 text-xl sm:text-2xl font-serif font-bold text-white">
              Điều phối Truyền thông Đa Kênh, AI Studio & Chuyển đổi B2B
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-emerald-100 max-w-2xl">
              Đồng bộ trực tiếp {products.length} sản phẩm ROAR, {promotions.length} khuyến mãi, {orders.length} đơn hàng, {inquiries.length} cơ hội B2B & {articles.length} bài viết Journal.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenWarRoom && (
              <button
                type="button"
                onClick={onOpenWarRoom}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-[#C6A667]/50 text-[#C6A667] px-3.5 py-2 text-xs font-bold transition"
              >
                <Tv className="w-3.5 h-3.5" />
                War Room TV
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowExecutiveReport(true)}
              disabled={!data}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3.5 py-2 text-xs font-bold transition disabled:opacity-50"
            >
              <FileBarChart2 className="w-3.5 h-3.5 text-[#C6A667]" />
              Báo cáo Điều hành
            </button>
            <button
              type="button"
              onClick={() => setShowReelExporter(true)}
              disabled={!products.length}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-[#C6A667]/45 text-white px-3.5 py-2 text-xs font-bold transition disabled:opacity-50"
            >
              <Video className="w-3.5 h-3.5 text-[#C6A667]" />
              Xuất Video 9:16
            </button>
            <button
              type="button"
              onClick={() => setShowViralCampaignModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-emerald-300/45 text-white px-3.5 py-2 text-xs font-bold transition"
            >
              <Flame className="w-3.5 h-3.5 text-[#C6A667]" />
              Chiến Dịch Viral & UTM
            </button>
            <button
              type="button"
              onClick={() => setShowSnippetsDrawer(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3.5 py-2 text-xs font-bold transition whitespace-nowrap"
            >
              <BookMarked className="w-3.5 h-3.5 text-[#C6A667]" />
              Kho /Macros
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('studio')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-3.5 py-2 text-xs font-bold transition shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Mở AI Studio
            </button>
            <button
              type="button"
              onClick={handlePushCloudSync}
              disabled={!data || busyAction === 'cloud-push'}
              title={
                cloudSyncMeta
                  ? `Bản sao lưu Cloud gần nhất: v${cloudSyncMeta.version} (${new Date(cloudSyncMeta.syncedAtIso).toLocaleString('vi-VN')})`
                  : 'Đồng bộ SocialFlow & Swipe Vault lên Firestore'
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-emerald-300/40 text-emerald-100 px-3 py-2 text-xs font-semibold transition disabled:opacity-50"
            >
              <CloudUpload className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>
                {busyAction === 'cloud-push'
                  ? 'Đang lưu...'
                  : cloudSyncMeta
                    ? `Cloud v${cloudSyncMeta.version}`
                    : 'Lưu Cloud'}
              </span>
            </button>
            <button
              type="button"
              onClick={handlePullCloudSync}
              disabled={busyAction === 'cloud-pull'}
              title="Tải bản sao lưu SocialFlow từ Cloud Firestore xuống thiết bị này"
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white px-2.5 py-2 text-xs font-semibold transition disabled:opacity-50"
            >
              <CloudDownload className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{busyAction === 'cloud-pull' ? 'Đang tải...' : 'Nạp Cloud'}</span>
            </button>
            <button
              type="button"
              onClick={loadOverview}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3.5 py-2 text-xs font-semibold transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
          </div>
        </div>

        {/* 7 Sub-Tabs Navigation */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-white/20 pt-4">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-white text-[#003D25] shadow-sm font-bold'
                    : 'bg-white/15 text-white hover:bg-white/25 border border-white/15'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-[#00552B] text-white' : 'bg-[#C6A667] text-[#111111]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {loading && !data ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-12 text-center text-sm text-slate-500 dark:text-slate-300">
          Đang tải hệ sinh thái SocialFlow V1.1...
        </div>
      ) : null}

      {/* ===================== TAB 1: OVERVIEW ===================== */}
      {activeTab === 'overview' && data && (
        <div className="space-y-5">
          <SocialFlowMorningRadar
            data={data}
            ordersCount={orders.length}
            inquiriesCount={inquiries.length}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenReport={() => setShowExecutiveReport(true)}
          />

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Tổng Followers</span>
                <Users className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {data.kpis.totalFollowers.toLocaleString('vi-VN')}
              </div>
              <div className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                {data.kpis.activeChannels}/{data.channels.length} kênh đang hoạt động · Tương tác TB {data.kpis.avgEngagementRate}%
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Reach / ngày</span>
                <TrendingUp className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {data.kpis.dailyReach.toLocaleString('vi-VN')}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Phân bổ đa nền tảng FB · TikTok · IG · Zalo OA
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Bài chờ duyệt / Đã đăng</span>
                <CalendarIcon className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
                {data.kpis.pendingPosts} <span className="text-base font-normal text-slate-400">/</span>{' '}
                <span className="text-[#00552B] dark:text-emerald-400">{data.kpis.publishedPosts}</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                +{data.kpis.scheduledPosts} bài đã lên lịch tự động
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Hot Lead B2B</span>
                <Flame className="w-4 h-4 text-orange-500" />
              </div>
              <div className="mt-2 text-2xl font-bold text-orange-600 dark:text-orange-400">
                {data.kpis.hotLeads}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {data.kpis.unreadInbox} tin nhắn chưa xử lý trong hộp thư
              </div>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tăng trưởng Reach & Tương tác 7 ngày</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Tổng hợp lưu lượng tiếp cận tự nhiên toàn hệ thống kênh ROAR</p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.charts.growthSeries}>
                    <defs>
                      <linearGradient id="sfReachGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#00552B" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#00552B" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="sfEngGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#D9A760" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#D9A760" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="reach" name="Reach" stroke="#00552B" strokeWidth={2} fill="url(#sfReachGrad)" />
                    <Area type="monotone" dataKey="engagement" name="Tương tác" stroke="#D9A760" strokeWidth={2} fill="url(#sfEngGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm">
              <div className="mb-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Phân bổ Reach & Followers theo Kênh</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">So sánh quy mô tệp khách hàng và độ phủ hằng ngày</p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.platformBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                    <XAxis dataKey="platform" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="followers" name="Followers" fill="#00552B" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="reach" name="Reach/ngày" fill="#D9A760" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* UTM Revenue Attribution + Inventory Slow-Mover & Fresh Roast Radar */}
          <SocialFlowAttributionAndInventoryPanel
            intelligence={intelligence}
            loading={intelligenceLoading}
            onRefresh={loadIntelligence}
            onCopyText={copyToClipboard}
            onPromoteAlert={handlePromoteInventoryAlert}
          />

          {/* Recent Activity Logs */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Nhật ký hoạt động gần nhất</h3>
              </div>
              <span className="text-xs text-slate-500">{data.logs.length} sự kiện</span>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
              {data.logs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-block w-2 h-2 rounded-full ${
                          log.status === 'error'
                            ? 'bg-red-500'
                            : log.status === 'warning'
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                      />
                      <span className="font-semibold text-slate-800 dark:text-slate-100">{log.summary}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 pl-4">
                      {log.action} · {log.actor_email || 'system'}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400 font-mono">
                    {String(log.created_at || '').slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 2: AI CONTENT STUDIO ===================== */}
      {activeTab === 'studio' && (
        <div className="space-y-5">
          {/* Context Selector */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Ngữ cảnh Đồng bộ Dữ liệu ROAR COFFEE®</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chọn sản phẩm, mã khuyến mãi & bài viết Journal để AI Studio bám sát dữ liệu thật khi sáng tạo.
                </p>
              </div>
              {aiResult && (
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
                  Engine: {aiResult.provider === 'gemini' ? `Gemini (${aiResult.model})` : 'ROAR Brand Engine'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Sản phẩm ROAR liên kết
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">-- Chọn sản phẩm ROAR --</option>
                  {products.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name_vi} {p.price_vnd ? `(${Number(p.price_vnd).toLocaleString('vi-VN')}₫)` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Mã khuyến mãi / Voucher đang chạy
                </label>
                <select
                  value={selectedPromoCode}
                  onChange={(e) => setSelectedPromoCode(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">-- Không gắn mã / Tự nhập --</option>
                  {promotions.map((pm) => (
                    <option key={pm.id} value={pm.code}>
                      {pm.code} — {pm.title_vi}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Bài viết ROAR Journal (tùy chọn)
                </label>
                <select
                  value={selectedArticleSlug}
                  onChange={(e) => setSelectedArticleSlug(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="">-- Không gắn bài viết --</option>
                  {articles.map((a) => (
                    <option key={a.id || a.slug} value={a.slug}>
                      {a.title_vi}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Chủ đề chiến dịch / Thông điệp trọng tâm
                </label>
                <input
                  type="text"
                  value={studioTopic}
                  onChange={(e) => setStudioTopic(e.target.value)}
                  placeholder="Ví dụ: Ra mắt mẻ rang Fine Arabica Cầu Đất vụ mới..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Mục tiêu chuyển đổi
                </label>
                <input
                  type="text"
                  value={studioObjective}
                  onChange={(e) => setStudioObjective(e.target.value)}
                  placeholder="Ví dụ: Thu Lead chủ quán, tăng đơn bán lẻ cuối tuần..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* 4 Studio Tool Switchers + Generate CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'campaign' as StudioToolTab, label: 'Chiến dịch Đa nền tảng', icon: <Share2 className="w-3.5 h-3.5" /> },
                  { id: 'hooks' as StudioToolTab, label: 'A/B Hook Lab', icon: <Bot className="w-3.5 h-3.5" /> },
                  { id: 'teleprompter' as StudioToolTab, label: 'Kịch bản & Teleprompter', icon: <Video className="w-3.5 h-3.5" /> },
                  { id: 'brand_card' as StudioToolTab, label: 'Brand Card Designer', icon: <ImageIcon className="w-3.5 h-3.5" /> },
                ].map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setStudioTool(tool.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      studioTool === tool.id
                        ? 'bg-[#00552B] text-white'
                        : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                    }`}
                  >
                    {tool.icon}
                    {tool.label}
                  </button>
                ))}
              </div>

              {studioTool !== 'brand_card' && (
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => handleGenerateAi(studioTool)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] font-bold text-xs px-4 py-2.5 transition disabled:opacity-60"
                >
                  <Sparkles className={`w-4 h-4 ${aiLoading ? 'animate-spin' : ''}`} />
                  {aiLoading
                    ? 'Đang sáng tạo nội dung...'
                    : studioTool === 'campaign'
                      ? 'Sinh chiến dịch 4 nền tảng'
                      : studioTool === 'hooks'
                        ? 'Phân tích & Chấm điểm 5 Hook A/B'
                        : 'Viết kịch bản Video + Teleprompter'}
                </button>
              )}
            </div>
          </div>

          {/* Studio Tool Output Panel */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm">
            {studioTool === 'campaign' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Chiến dịch Đa Nền Tảng (Facebook Page · TikTok · Instagram · Zalo OA)
                  </h4>
                  {aiResult?.campaignPosts && aiResult.campaignPosts.length > 0 && (
                    <button
                      type="button"
                      disabled={busyAction === 'push-all'}
                      onClick={handlePushAllCampaignPosts}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-2 text-xs font-semibold transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Đẩy tất cả 4 bài vào Lịch đăng
                    </button>
                  )}
                </div>

                {!aiResult?.campaignPosts?.length ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-2">
                    <Sparkles className="w-7 h-7 mx-auto text-[#C6A667]" />
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Bấm <strong>"Sinh chiến dịch 4 nền tảng"</strong> để tạo trọn bộ nội dung đồng bộ Sản phẩm & Voucher ROAR.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {aiResult.campaignPosts.map((item, idx) => {
                      const meta = getPlatformMeta(item.platform);
                      return (
                        <div
                          key={`${item.platform}-${idx}`}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-4 flex flex-col justify-between gap-3"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${meta.bgClass} ${meta.textClass}`}>
                                {meta.label}
                              </span>
                              <div className="flex items-center gap-2 text-[11px]">
                                <span className="text-slate-500">Giờ vàng: {item.bestTime}</span>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                  An toàn {item.safetyScore}/100
                                </span>
                              </div>
                            </div>
                            <h5 className="text-xs font-bold text-slate-900 dark:text-white">{item.title}</h5>
                            <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                              {item.content}
                            </p>
                            <div className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-medium">{item.hashtags}</div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(`${item.title}\n\n${item.content}\n\n${item.hashtags}`, meta.label)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#22342C] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                            >
                              <Copy className="w-3 h-3" />
                              Sao chép
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleQuickPushPost({
                                  platform: item.platform,
                                  title: item.title,
                                  content: item.content,
                                  hashtags: item.hashtags,
                                  cta_text: item.cta,
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-1.5 text-[11px] font-semibold transition"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Đẩy vào Lịch đăng
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {studioTool === 'hooks' && (
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  A/B Hook Lab — So sánh & Chấm điểm Câu mở đầu
                </h4>
                {!aiResult?.hooks?.length ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-2">
                    <Bot className="w-7 h-7 mx-auto text-[#00552B] dark:text-[#C6A667]" />
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Bấm <strong>"Phân tích & Chấm điểm 5 Hook A/B"</strong> để so sánh CTR dự kiến cho từng góc tiếp cận ROAR.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {aiResult.hooks.map((hook, idx) => {
                      const meta = getPlatformMeta(hook.recommendedPlatform);
                      return (
                        <div
                          key={hook.id}
                          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#00552B] text-white">
                                #{idx + 1} {idx === 0 ? '· Đề xuất cao nhất' : ''}
                              </span>
                              <span className="text-[11px] font-semibold text-amber-800 dark:text-[#C6A667]">
                                {hook.angle}
                              </span>
                              <span className={`text-[11px] px-2 py-0.5 rounded border ${meta.bgClass} ${meta.textClass}`}>
                                {meta.label}
                              </span>
                              <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                CTR dự kiến: {hook.estimatedCtr}
                              </span>
                            </div>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">“{hook.hookText}”</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{hook.rationale}</p>
                            <div className="w-full max-w-xs h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div className="h-full bg-[#00552B] dark:bg-[#C6A667]" style={{ width: `${hook.score}%` }} />
                            </div>
                          </div>
                          <div className="flex sm:flex-col items-end gap-2 shrink-0">
                            <div className="text-lg font-extrabold text-[#00552B] dark:text-[#C6A667]">
                              {hook.score}
                              <span className="text-xs font-normal text-slate-400">/100</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => copyToClipboard(hook.hookText, 'Hook')}
                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#22342C] px-2.5 py-1.5 text-[11px] font-semibold"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPostForm((prev) => ({
                                    ...prev,
                                    platform: hook.recommendedPlatform,
                                    title: `[Hook A/B] ${studioTopic.slice(0, 70)}`,
                                    content: `${hook.hookText}\n\n${selectedProduct?.name_vi ? `Khám phá ngay ${selectedProduct.name_vi} tại ROAR COFFEE®.` : ''}${selectedPromoCode ? ` Nhập mã ${selectedPromoCode} nhận ưu đãi hôm nay.` : ''}`,
                                    product_name: selectedProduct?.name_vi || '',
                                    promo_code: selectedPromoCode || '',
                                  }));
                                  setActiveTab('scheduler');
                                  showToast('Đã nạp Hook vào trình soạn bài Lịch đăng!');
                                }}
                                className="rounded-lg bg-[#00552B] text-white px-2.5 py-1.5 text-[11px] font-semibold"
                              >
                                Dùng soạn bài
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {studioTool === 'teleprompter' && (
              <SocialFlowTeleprompterWidget
                script={aiResult?.teleprompter || null}
                onPushToScheduler={(title, content, hashtags) =>
                  handleQuickPushPost({
                    platform: 'tiktok',
                    title,
                    content,
                    hashtags,
                    cta_text: `Xem chi tiết & dùng mã ${selectedPromoCode || 'ROAR15'}`,
                  })
                }
              />
            )}

            {studioTool === 'brand_card' && (
              <SocialFlowBrandCardDesigner
                productName={selectedProduct?.name_vi || ''}
                productPrice={
                  selectedProduct?.price_vnd
                    ? `${Number(selectedProduct.price_vnd).toLocaleString('vi-VN')}₫ · Rang mới mỗi tuần`
                    : ''
                }
                promoCode={selectedPromoCode}
                topic={studioTopic}
                onNotify={showToast}
              />
            )}
          </div>
        </div>
      )}

      {/* ===================== TAB 3: SCHEDULER & APPROVAL ===================== */}
      {activeTab === 'scheduler' && data && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Quick Post Composer */}
          <form
            onSubmit={handleCreatePost}
            className="xl:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Soạn bài nhanh</h3>
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                  liveComposerSafety.passed
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                An toàn {liveComposerSafety.score}/100
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Kênh đích</label>
                <select
                  value={postForm.channel_id}
                  onChange={(e) => {
                    const chId = e.target.value;
                    const ch = data.channels.find((c) => String(c.id) === chId);
                    setPostForm((prev) => ({
                      ...prev,
                      channel_id: chId,
                      platform: ch ? ch.platform : prev.platform,
                    }));
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-2 text-xs"
                >
                  <option value="">-- Tự chọn theo nền tảng --</option>
                  {data.channels.map((ch) => (
                    <option key={ch.id} value={String(ch.id)}>
                      {ch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Nền tảng</label>
                <select
                  value={postForm.platform}
                  onChange={(e) => setPostForm((prev) => ({ ...prev, platform: e.target.value as SocialFlowPlatform }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-2 text-xs"
                >
                  {SOCIALFLOW_PLATFORMS.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tiêu đề bài viết</label>
              <input
                type="text"
                required
                value={postForm.title}
                onChange={(e) => setPostForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Nhập tiêu đề thu hút..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Nội dung bài đăng</label>
              <textarea
                rows={5}
                required
                value={postForm.content}
                onChange={(e) => setPostForm((prev) => ({ ...prev, content: e.target.value }))}
                placeholder="Viết nội dung truyền thông ROAR COFFEE®..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
              />
            </div>

            {/* Live Pre-Publish Viral & Anti-Spam Audit Panel */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0E1512] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 dark:text-white">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>Viral Audit: {liveViralAudit.totalScore}/100</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                      liveViralAudit.grade === 'A'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                        : liveViralAudit.grade === 'B'
                        ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                    }`}
                  >
                    Hạng {liveViralAudit.grade}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAutoFixComposer}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-2 py-1 text-[10px] font-bold transition"
                >
                  <Wand2 className="w-3 h-3" />
                  1-Click Sửa & UTM
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {liveViralAudit.criteria.map((c) => (
                  <div key={c.id} className="space-y-0.5">
                    <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                      <span className="truncate">{c.label}</span>
                      <span className="font-mono font-bold">{c.score}/25</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          c.score >= 20 ? 'bg-[#00552B] dark:bg-emerald-400' : c.score >= 14 ? 'bg-[#C6A667]' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.round((c.score / 25) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {liveViralAudit.flaggedPhrases.length > 0 && (
                <div className="text-[10px] text-red-600 dark:text-red-400 font-medium">
                  Cảnh báo bóp tương tác: {liveViralAudit.flaggedPhrases.map((f) => f.phrase).join(', ')} — bấm &quot;1-Click Sửa &amp; UTM&quot; để thay thế an toàn.
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sản phẩm gắn kèm</label>
                <select
                  value={postForm.product_name}
                  onChange={(e) => setPostForm((prev) => ({ ...prev, product_name: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-2 text-xs"
                >
                  <option value="">-- Không chọn --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.name_vi}>
                      {p.name_vi}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Mã Voucher</label>
                <select
                  value={postForm.promo_code}
                  onChange={(e) => setPostForm((prev) => ({ ...prev, promo_code: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-2 text-xs"
                >
                  <option value="">-- Không chọn --</option>
                  {promotions.map((pm) => (
                    <option key={pm.id} value={pm.code}>
                      {pm.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Lịch đăng</label>
                <input
                  type="datetime-local"
                  value={postForm.scheduled_at}
                  onChange={(e) => setPostForm((prev) => ({ ...prev, scheduled_at: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Trạng thái</label>
                <select
                  value={postForm.status}
                  onChange={(e) => setPostForm((prev) => ({ ...prev, status: e.target.value as SocialFlowPostStatus }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-2 text-xs"
                >
                  <option value="draft">Bản nháp</option>
                  <option value="pending_approval">Chờ duyệt</option>
                  <option value="scheduled">Đã lên lịch</option>
                  <option value="published">Xuất bản ngay</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={busyAction === 'create-post'}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold text-xs py-2.5 px-4 transition"
            >
              <Plus className="w-4 h-4" />
              Lưu bài vào Lịch đăng
            </button>
          </form>

          {/* Posts List / Calendar View */}
          <div className="xl:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'draft', 'pending_approval', 'scheduled', 'published'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPostFilter(st)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      postFilter === st
                        ? 'bg-[#00552B] text-white'
                        : 'bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {st === 'all' ? `Tất cả (${data.posts.length})` : POST_STATUS_LABELS[st].label}
                  </button>
                ))}
              </div>

              <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-[#0E1512]">
                <button
                  type="button"
                  onClick={() => setSchedulerView('list')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    schedulerView === 'list' ? 'bg-[#00552B] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  Danh sách
                </button>
                <button
                  type="button"
                  onClick={() => setSchedulerView('calendar')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    schedulerView === 'calendar' ? 'bg-[#00552B] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <CalendarIcon className="w-3.5 h-3.5" />
                  Dạng Lịch
                </button>
                <button
                  type="button"
                  onClick={() => setSchedulerView('approval')}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    schedulerView === 'approval' ? 'bg-[#00552B] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Duyệt Nhóm
                </button>
              </div>
            </div>

            {schedulerView === 'approval' ? (
              <SocialFlowTeamApprovalPanel
                posts={data.posts}
                busyAction={busyAction}
                showToast={showToast}
                onUpdatePostStatus={async (postId, status) => {
                  const target = data.posts.find((p) => p.id === postId);
                  if (target) await handleUpdatePostStatus(target, status);
                }}
                onSubmitDraft={handleQuickPushPost}
              />
            ) : filteredPosts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-xs text-slate-500">
                Chưa có bài viết nào ở trạng thái này.
              </div>
            ) : schedulerView === 'list' ? (
              <div className="space-y-3">
                {filteredPosts.map((post) => {
                  const meta = getPlatformMeta(post.platform);
                  const stMeta = POST_STATUS_LABELS[post.status] || POST_STATUS_LABELS.draft;
                  return (
                    <div
                      key={post.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0E1512] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${meta.bgClass} ${meta.textClass}`}>
                            {meta.label}
                          </span>
                          <span className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${stMeta.badgeClass}`}>
                            {stMeta.label}
                          </span>
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            An toàn {post.safety_score}/100
                          </span>
                          {post.promo_code && (
                            <span className="rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-mono font-bold">
                              {post.promo_code}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {post.scheduled_at ? post.scheduled_at.replace('T', ' ') : 'Chưa hẹn giờ'}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{post.title}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-3">
                        {post.content}
                      </p>

                      {post.product_name && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Sản phẩm: <strong className="text-slate-700 dark:text-slate-200">{post.product_name}</strong>
                          {post.webhook_delivery_status && post.status === 'published' && (
                            <span className="ml-2">· Webhook: {post.webhook_delivery_status}</span>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                          {post.status !== 'scheduled' && post.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => handleUpdatePostStatus(post, 'scheduled')}
                              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-2.5 py-1.5 text-[11px] font-semibold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Duyệt & Lên lịch
                            </button>
                          )}
                          {post.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => handleUpdatePostStatus(post, 'published')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-2.5 py-1.5 text-[11px] font-semibold"
                            >
                              <Send className="w-3.5 h-3.5" />
                              Xuất bản ngay
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyAction === `journal-${post.id}`}
                            onClick={() => handleSyncPostToJournal(post)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-2.5 py-1.5 text-[11px] font-bold"
                            title="Đăng thẳng lên mục Blog / Journal trên website ROAR COFFEE® không cần Make/n8n"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            Đăng lên Blog ROAR
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                `${post.title}\n\n${post.content}${post.hashtags ? `\n\n${post.hashtags}` : ''}`,
                                `nội dung bài (${meta.shortLabel}) — chỉ cần dán Ctrl+V lên ${meta.label}`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#22342C] px-2.5 py-1.5 text-[11px] font-semibold"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Copy đăng tay
                          </button>
                          <a
                            href={PLATFORM_COMPOSE_URLS[post.platform] || 'https://www.facebook.com/'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] text-[#00552B] dark:text-[#C6A667] hover:bg-slate-100 dark:hover:bg-[#22342C] px-2.5 py-1.5 text-[11px] font-semibold"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Mở {meta.shortLabel}
                          </a>
                        </div>

                        {confirmDeletePostId === post.id ? (
                          <div className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 px-2.5 py-1 text-[11px]">
                            <span className="font-semibold text-red-700 dark:text-red-300">Xác nhận xóa?</span>
                            <button
                              type="button"
                              onClick={() => handleDeletePost(post.id)}
                              className="rounded bg-red-600 text-white px-2 py-0.5 font-bold"
                            >
                              Xóa
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePostId(null)}
                              className="rounded bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePostId(post.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 px-2.5 py-1.5 text-[11px] font-semibold"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Xóa
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Smart 7-Day F&B Golden-Hour Calendar View */
              <SocialFlowSmartCalendarView
                posts={filteredPosts}
                busyAction={busyAction}
                onAutofillCalendar={handleAutofillCalendar}
                onReschedulePost={handleReschedulePost}
                onPublishPost={(post) => handleUpdatePostStatus(post, 'published')}
                onQuickSelectDate={(dateStr, goldenTime) => {
                  setPostForm((prev) => ({
                    ...prev,
                    scheduled_at: `${dateStr}T${goldenTime}`,
                    status: 'scheduled',
                  }));
                  showToast(`Đã chọn khung giờ vàng ${dateStr} lúc ${goldenTime} trong form soạn bài bên trái!`);
                }}
              />
            )}
          </div>
        </div>
      )}

      {/* ===================== TAB 4: INBOX & AUTOMATION ===================== */}
      {activeTab === 'inbox' && data && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Inbox Column */}
          <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Hộp thư Đa Kênh & Chuyển đổi B2B</h3>
              </div>
              <div className="flex gap-1.5">
                {[
                  { id: 'all' as const, label: `Tất cả (${data.inbox.length})` },
                  { id: 'hot' as const, label: `Hot Lead (${data.inbox.filter((m) => Number(m.is_hot_lead) === 1).length})` },
                  { id: 'unread' as const, label: `Chưa xử lý (${data.inbox.filter((m) => m.status === 'unread').length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setInboxFilter(f.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      inboxFilter === f.id
                        ? 'bg-[#00552B] text-white'
                        : 'bg-slate-100 dark:bg-[#22342C] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredInbox.map((item) => {
                const meta = getPlatformMeta(item.platform);
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">{item.sender_name}</span>
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${meta.bgClass} ${meta.textClass}`}>
                            {meta.shortLabel}
                          </span>
                          {Number(item.is_hot_lead) === 1 && (
                            <span className="inline-flex items-center gap-1 rounded bg-orange-500/15 text-orange-700 dark:text-orange-300 px-2 py-0.5 text-[10px] font-bold">
                              <Flame className="w-3 h-3" />
                              Hot Lead · {item.lead_score}đ
                            </span>
                          )}
                          {item.converted_inquiry_id && (
                            <span className="rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                              Đã tạo B2B #{item.converted_inquiry_id}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {[item.company_name, item.sender_phone, item.sender_email, item.intent_tag].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{item.status}</span>
                    </div>

                    <p className="text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-[#16221D] rounded-xl p-3 border border-slate-200/70 dark:border-slate-700/70 leading-relaxed">
                      {item.message}
                    </p>

                    {item.reply_text && (
                      <div className="text-xs rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 text-emerald-900 dark:text-emerald-200">
                        <strong>Phản hồi ROAR:</strong> {item.reply_text}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={replyDrafts[item.id] ?? ''}
                        onFocus={() => setActiveInboxMacroTargetId(item.id)}
                        onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))}
                        placeholder="Nhập nội dung trả lời nhanh khách hàng..."
                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-3 py-2 text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveInboxMacroTargetId(item.id);
                            setShowSnippetsDrawer(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] hover:border-[#00552B] text-slate-700 dark:text-slate-200 px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition"
                          title="Chèn mẫu trả lời nhanh /Macros"
                        >
                          <BookMarked className="w-3.5 h-3.5 text-[#C6A667]" />
                          /Macros
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === `reply-${item.id}`}
                          onClick={() => handleReplyInbox(item)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-2 text-xs font-semibold whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Trả lời
                        </button>
                        {!item.converted_inquiry_id && (
                          <button
                            type="button"
                            disabled={busyAction === `convert-${item.id}`}
                            onClick={() => handleConvertLead(item)}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-3 py-2 text-xs font-bold whitespace-nowrap"
                          >
                            <Briefcase className="w-3.5 h-3.5" />
                            Chuyển Lead B2B
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Automations + Comment Shield & Objection Playbook Column */}
          <div className="xl:col-span-5 space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#C6A667]" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tự động hóa Auto-Seeding & Cross-Share</h3>
              </div>

              <div className="space-y-3">
                {data.automations.map((rule) => {
                  const enabled = Number(rule.enabled) === 1;
                  return (
                    <div
                      key={rule.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">{rule.name}</h4>
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                            {rule.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleAutomation(rule.id, !enabled)}
                          className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                            enabled
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {enabled ? 'Đang bật' : 'Đang tắt'}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px]">
                        <span className="text-slate-500">Đã chạy: {rule.run_count} lần</span>
                        <button
                          type="button"
                          disabled={busyAction === `auto-run-${rule.id}`}
                          onClick={() => handleRunAutomation(rule.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#00552B]/30 bg-[#00552B]/10 text-[#00552B] dark:text-emerald-300 px-2.5 py-1 font-semibold hover:bg-[#00552B]/20"
                        >
                          <Play className="w-3 h-3" />
                          Chạy thử
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <SocialFlowInboxShieldPanel
              inboxItems={data.inbox}
              showToast={showToast}
              onInsertReply={(text) => {
                const targetId = activeInboxMacroTargetId ?? filteredInbox[0]?.id ?? data.inbox[0]?.id;
                if (targetId != null) {
                  setReplyDrafts((prev) => ({
                    ...prev,
                    [targetId]: prev[targetId] ? `${prev[targetId]} ${text}` : text,
                  }));
                  showToast('Đã chèn kịch bản xử lý từ chối vào ô trả lời hộp thư!');
                } else {
                  navigator.clipboard?.writeText(text);
                  showToast('Đã sao chép kịch bản xử lý từ chối vào khay nhớ tạm!');
                }
              }}
            />
          </div>
        </div>
      )}

      {/* ===================== TAB 5: CHANNELS, WEBHOOK & CAMPAIGNS ===================== */}
      {activeTab === 'channels' && data && (
        <div className="space-y-6">
          {/* Built-In ROAR Webhook Studio, Auto-Publish Cron & Make/n8n Blueprints */}
          <SocialFlowWebhookStudio
            apiFetch={apiFetch}
            showToast={showToast}
            onRefreshOverview={loadOverview}
          />

          {/* Add New Channel Form (7 Platforms) */}
          <form
            onSubmit={handleAddChannel}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Thêm kênh kết nối mới (7 nền tảng)</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hỗ trợ Facebook Page, TikTok, Instagram, Zalo OA, Facebook Group, Threads, YouTube và HTTPS Webhook (Make / Zapier / n8n).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tên kênh *</label>
                <input
                  type="text"
                  required
                  value={newChannelForm.name}
                  onChange={(e) => setNewChannelForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ví dụ: ROAR Coffee Threads VN"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Nền tảng</label>
                <select
                  value={newChannelForm.platform}
                  onChange={(e) => setNewChannelForm((p) => ({ ...p, platform: e.target.value as SocialFlowPlatform }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
                >
                  {SOCIALFLOW_PLATFORMS.map((pl) => (
                    <option key={pl.id} value={pl.id}>
                      {pl.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Handle / ID</label>
                <input
                  type="text"
                  value={newChannelForm.handle}
                  onChange={(e) => setNewChannelForm((p) => ({ ...p, handle: e.target.value }))}
                  placeholder="@roarcoffee.vn"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Followers</label>
                <input
                  type="number"
                  min={0}
                  value={newChannelForm.followers}
                  onChange={(e) => setNewChannelForm((p) => ({ ...p, followers: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Reach / ngày</label>
                <input
                  type="number"
                  min={0}
                  value={newChannelForm.daily_reach}
                  onChange={(e) => setNewChannelForm((p) => ({ ...p, daily_reach: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  HTTPS Webhook URL (tùy chọn — chỉ chấp nhận HTTPS công khai)
                </label>
                <input
                  type="url"
                  value={newChannelForm.webhook_url}
                  onChange={(e) => setNewChannelForm((p) => ({ ...p, webhook_url: e.target.value }))}
                  placeholder="https://hook.eu2.make.com/..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={busyAction === 'add-channel'}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold text-xs px-5 py-2.5 transition shrink-0"
              >
                <Plus className="w-4 h-4" />
                Thêm kênh mới
              </button>
            </div>
          </form>

          {/* Channel Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.channels.map((ch) => {
              const meta = getPlatformMeta(ch.platform);
              const isEditing = editingChannelId === ch.id && editChannelDraft !== null;
              const isConfirmingDelete = confirmDeleteChannelId === ch.id;
              return (
                <div
                  key={ch.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-3.5"
                >
                  {/* Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${meta.bgClass} ${meta.textClass}`}>
                          {meta.label}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">{ch.handle || 'Chưa gắn handle'}</span>
                      </div>
                      <h4 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white truncate">{ch.name}</h4>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        title="Chỉnh sửa thông tin kênh"
                        onClick={() => (isEditing ? (setEditingChannelId(null), setEditChannelDraft(null)) : openInlineEditChannel(ch))}
                        className={`p-2 rounded-lg border transition ${
                          isEditing
                            ? 'border-[#00552B] bg-[#00552B] text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#22342C]'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Xóa kênh"
                        onClick={() => {
                          setEditingChannelId(null);
                          setEditChannelDraft(null);
                          setConfirmDeleteChannelId(isConfirmingDelete ? null : ch.id);
                        }}
                        className="p-2 rounded-lg border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Inline 2-Step Delete Confirmation Bar (No window.confirm) */}
                  {isConfirmingDelete && (
                    <div className="rounded-xl border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-red-800 dark:text-red-200">
                        Xác nhận xóa vĩnh viễn kênh “{ch.name}”?
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyAction === `del-ch-${ch.id}`}
                          onClick={() => handleDeleteChannel(ch.id)}
                          className="rounded-lg bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 font-bold"
                        >
                          Xác nhận xóa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteChannelId(null)}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#22342C] px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Edit Form right on the Channel Card */}
                  {isEditing && editChannelDraft ? (
                    <div className="rounded-xl border border-[#00552B]/30 bg-slate-50 dark:bg-[#0E1512] p-3.5 space-y-3">
                      <div className="flex items-center justify-between text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                        <span>Chỉnh sửa chi tiết kênh</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingChannelId(null);
                            setEditChannelDraft(null);
                          }}
                          className="text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Tên kênh</label>
                          <input
                            type="text"
                            value={editChannelDraft.name}
                            onChange={(e) => setEditChannelDraft({ ...editChannelDraft, name: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Nền tảng</label>
                          <select
                            value={editChannelDraft.platform}
                            onChange={(e) =>
                              setEditChannelDraft({ ...editChannelDraft, platform: e.target.value as SocialFlowPlatform })
                            }
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs"
                          >
                            {SOCIALFLOW_PLATFORMS.map((pl) => (
                              <option key={pl.id} value={pl.id}>
                                {pl.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Handle</label>
                          <input
                            type="text"
                            value={editChannelDraft.handle}
                            onChange={(e) => setEditChannelDraft({ ...editChannelDraft, handle: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Trạng thái</label>
                          <select
                            value={editChannelDraft.status}
                            onChange={(e) =>
                              setEditChannelDraft({ ...editChannelDraft, status: e.target.value as SocialFlowChannelStatus })
                            }
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs"
                          >
                            <option value="active">Đang hoạt động (Active)</option>
                            <option value="warmup">Làm ấm (Warmup)</option>
                            <option value="paused">Tạm dừng (Paused)</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Followers</label>
                          <input
                            type="number"
                            min={0}
                            value={editChannelDraft.followers}
                            onChange={(e) => setEditChannelDraft({ ...editChannelDraft, followers: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Reach / ngày</label>
                          <input
                            type="number"
                            min={0}
                            value={editChannelDraft.daily_reach}
                            onChange={(e) => setEditChannelDraft({ ...editChannelDraft, daily_reach: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Tương tác (%)</label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="0.1"
                            value={editChannelDraft.engagement_rate}
                            onChange={(e) => setEditChannelDraft({ ...editChannelDraft, engagement_rate: e.target.value })}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">HTTPS Webhook URL</label>
                        <input
                          type="url"
                          value={editChannelDraft.webhook_url}
                          onChange={(e) => setEditChannelDraft({ ...editChannelDraft, webhook_url: e.target.value })}
                          placeholder="https://hook.eu2.make.com/..."
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingChannelId(null);
                            setEditChannelDraft(null);
                          }}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          disabled={busyAction === `edit-ch-${ch.id}`}
                          onClick={() => handleSaveInlineEditChannel(ch.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-1.5 text-xs font-bold"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Lưu thay đổi
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Metrics Strip */}
                      <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-[#0E1512] p-2.5 text-center">
                        <div>
                          <div className="text-[10px] text-slate-500">Followers</div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {Number(ch.followers || 0).toLocaleString('vi-VN')}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Reach/ngày</div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {Number(ch.daily_reach || 0).toLocaleString('vi-VN')}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Tương tác</div>
                          <div className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                            {Number(ch.engagement_rate || 0).toFixed(1)}%
                          </div>
                        </div>
                      </div>

                      {/* Quick Controls: Status, Cross-Share, Auto-Seeding */}
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={ch.status}
                          onChange={(e) =>
                            handleQuickPatchChannel(
                              ch.id,
                              { status: e.target.value },
                              `Đã đổi trạng thái "${ch.name}" → ${CHANNEL_STATUS_LABELS[e.target.value as SocialFlowChannelStatus]}`
                            )
                          }
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-1.5 text-[11px] font-semibold"
                        >
                          <option value="active">Active</option>
                          <option value="warmup">Warmup</option>
                          <option value="paused">Paused</option>
                        </select>

                        <button
                          type="button"
                          onClick={() =>
                            handleQuickPatchChannel(
                              ch.id,
                              { cross_share: Number(ch.cross_share) === 1 ? 0 : 1 },
                              `Đã ${Number(ch.cross_share) === 1 ? 'tắt' : 'bật'} Cross-Share cho "${ch.name}"`
                            )
                          }
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition ${
                            Number(ch.cross_share) === 1
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          Cross-Share: {Number(ch.cross_share) === 1 ? 'Bật' : 'Tắt'}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleQuickPatchChannel(
                              ch.id,
                              { auto_seeding: Number(ch.auto_seeding) === 1 ? 0 : 1 },
                              `Đã ${Number(ch.auto_seeding) === 1 ? 'tắt' : 'bật'} Auto-Seeding cho "${ch.name}"`
                            )
                          }
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition ${
                            Number(ch.auto_seeding) === 1
                              ? 'border-amber-400/50 bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          Auto-Seeding: {Number(ch.auto_seeding) === 1 ? 'Bật' : 'Tắt'}
                        </button>
                      </div>

                      {/* HTTPS Webhook & Ping */}
                      <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                            <Globe className="w-3 h-3" />
                            HTTPS Webhook (Make / Zapier / n8n)
                          </span>
                          <span className="text-slate-400 truncate max-w-[200px]">{ch.last_webhook_status}</span>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="url"
                            value={webhookDrafts[ch.id] ?? ch.webhook_url ?? ''}
                            onChange={(e) => setWebhookDrafts((prev) => ({ ...prev, [ch.id]: e.target.value }))}
                            placeholder="https://hook.eu2.make.com/..."
                            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busyAction === `ping-${ch.id}`}
                            onClick={() => handlePingWebhook(ch)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-1.5 text-xs font-semibold shrink-0"
                          >
                            <Webhook className="w-3.5 h-3.5" />
                            Ping
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Seasonal ROAR Campaigns */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Chiến dịch Mùa vụ ROAR COFFEE®</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kích hoạt nhanh 1 chạm để tự động tạo bài viết chờ duyệt gắn sẵn sản phẩm & mã khuyến mãi trong Lịch đăng.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {data.campaigns.map((cp) => (
                <div
                  key={cp.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">
                        {cp.season_label}
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {cp.activations_count > 0 ? `Đã kích hoạt ${cp.activations_count} lần` : 'Sẵn sàng'}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{cp.name}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{cp.description}</p>
                    <div className="text-[11px] text-slate-500">
                      SP: <strong>{cp.linked_product_name}</strong> · Mã: <strong className="font-mono">{cp.linked_promo_code}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction === `camp-${cp.id}`}
                    onClick={() => handleActivateCampaign(cp.id, cp.name)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold text-xs py-2.5 px-3 transition"
                  >
                    <Zap className="w-3.5 h-3.5 text-[#C6A667]" />
                    Kích hoạt & Tạo bài chờ duyệt
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================== TAB 6: GROWTH AUTOPILOT, LEAD HUNTER & UGC RADAR ===================== */}
      {activeTab === 'growth' && data && (
        <div className="space-y-5">
          <SocialFlowUgcRadarPanel
            ugcItems={intelligence?.ugcItems || []}
            busyAction={busyAction}
            onCreateUgcPost={handleCreateUgcPost}
            onOpenBrandCardFromUgc={handleOpenBrandCardFromUgc}
          />
          <SocialFlowProfitRoasSimulator
            products={products}
            promotions={promotions}
            showToast={showToast}
          />
          <SocialFlowGrowthAutopilotTab
            posts={data.posts}
            orders={orders}
            products={products}
            promotions={promotions}
            apiFetch={apiFetch}
            showToast={showToast}
            onRefreshSocialFlow={loadOverview}
            onB2bConverted={onB2bConverted}
          />
        </div>
      )}

      {/* ===================== TAB 7: B2B SALES KANBAN & INSTANT QUOTATION ===================== */}
      {activeTab === 'b2b_kanban' && data && (
        <SocialFlowB2bPipelineTab
          inquiries={inquiries}
          products={products}
          apiFetch={apiFetch}
          showToast={showToast}
          onRefreshCms={onB2bConverted}
        />
      )}

      {/* ===================== TAB 8: MEDIA & VISUAL LAB (CAROUSEL, WATERMARK, CROP) ===================== */}
      {activeTab === 'visual_studio' && (
        <SocialFlowVisualStudioTab products={products} promotions={promotions} showToast={showToast} />
      )}

      {/* ===================== TAB 9: VOICE AI, 27-SCRIPT REMIX, POLICY GUARD & SWIPE VAULT ===================== */}
      {activeTab === 'creator_vault' && data && (
        <SocialFlowCreatorVaultTab
          posts={data.posts}
          products={products}
          apiFetch={apiFetch}
          showToast={showToast}
          onRefreshSocialFlow={loadOverview}
          onPushToScheduler={handleQuickPushPost}
        />
      )}

      {/* ===================== TAB 10: FULL-FUNNEL ORCHESTRATOR, WORKFLOW CANVAS & CHANNEL HEALTH ===================== */}
      {activeTab === 'automation' && data && (
        <SocialFlowAutomationSuiteTab
          products={products}
          promotions={promotions}
          channels={data.channels}
          posts={data.posts}
          inquiries={inquiries}
          showToast={showToast}
          onPushToScheduler={handleQuickPushPost}
        />
      )}

      {/* Quick Snippets & /Macros Drawer */}
      <SocialFlowQuickSnippetsDrawer
        open={showSnippetsDrawer}
        onClose={() => {
          setShowSnippetsDrawer(false);
          setActiveInboxMacroTargetId(null);
        }}
        showToast={showToast}
        onInsertText={(text) => {
          if (activeTab === 'inbox' && activeInboxMacroTargetId !== null) {
            setReplyDrafts((prev) => ({
              ...prev,
              [activeInboxMacroTargetId]: prev[activeInboxMacroTargetId]
                ? `${prev[activeInboxMacroTargetId]}\n${text}`
                : text,
            }));
            setActiveInboxMacroTargetId(null);
            showToast('Đã chèn mẫu /Macro trực tiếp vào ô trả lời hộp thư!');
            return;
          }
          setPostForm((prev) => ({
            ...prev,
            content: prev.content ? `${prev.content}\n\n${text}` : text,
          }));
          setActiveTab('scheduler');
          showToast('Đã chèn mẫu /Macro vào khung soạn bài Lịch đăng!');
        }}
      />

      {/* Executive Social Report Modal */}
      {data && (
        <SocialFlowExecutiveReportModal
          open={showExecutiveReport}
          onClose={() => setShowExecutiveReport(false)}
          data={data}
          orders={orders}
          inquiries={inquiries}
          showToast={showToast}
        />
      )}

      {/* 9:16 Vertical Promo Video Reel Exporter */}
      <PromoReelExporterModal
        open={showReelExporter}
        onClose={() => setShowReelExporter(false)}
        products={products}
        defaultPromoCode={promotions?.[0]?.code || 'ROARWELCOME10'}
        onExported={(msg) => showToast(msg)}
      />

      {/* Viral Campaign UTM, Scannable QR & 30s Script Launcher */}
      <SocialFlowViralCampaignModal
        open={showViralCampaignModal}
        onClose={() => setShowViralCampaignModal(false)}
        showToast={showToast}
        onPushToStudio={(topicText, promoCode) => {
          setStudioTopic(topicText);
          if (promoCode) setSelectedPromoCode(promoCode);
          setActiveTab('studio');
          showToast(`Đã nạp chiến dịch & mã ${promoCode || 'ROAR'} vào AI Content Studio!`);
        }}
      />
    </div>
  );
};
