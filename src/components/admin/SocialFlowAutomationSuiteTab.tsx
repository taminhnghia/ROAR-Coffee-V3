import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  GitBranch,
  Layers,
  Loader2,
  Play,
  Plus,
  Rocket,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Workflow,
  Zap,
} from 'lucide-react';
import {
  evaluateSocialFlowSafetyScore,
  type SocialFlowChannel,
  type SocialFlowPlatform,
  type SocialFlowPost,
} from '../../lib/socialflowShared';

interface AutomationSuiteProps {
  products: any[];
  promotions: any[];
  channels: SocialFlowChannel[];
  posts: SocialFlowPost[];
  inquiries: any[];
  showToast: (msg: string) => void;
  onPushToScheduler: (payload: {
    platform: SocialFlowPlatform;
    title: string;
    content: string;
    hashtags: string;
    cta_text?: string;
  }) => Promise<void>;
}

type SubView = 'full_funnel' | 'workflow_canvas' | 'health_launch';
type FunnelSegment = 'b2b_cafe' | 'office_corp' | 'gift_b2b' | 'retail_barista';
type FunnelGoal = 'new_roast' | 'flash_sale' | 'b2b_recruit' | 'reorder_care';

interface FunnelPostDraft {
  id: string;
  platform: SocialFlowPlatform;
  platformLabel: string;
  dayOffset: number;
  timeSlot: string;
  title: string;
  content: string;
  hashtags: string;
  autoPlugComment: string;
  utmUrl: string;
  safetyScore: number;
}

interface CareDripStep {
  dayLabel: string;
  stageName: string;
  channel: string;
  message: string;
}

interface WorkflowNode {
  id: string;
  category: 'trigger' | 'condition' | 'ai' | 'action';
  title: string;
  subtitle: string;
  configSummary: string;
  enabled: boolean;
}

interface WorkflowBlueprint {
  id: string;
  name: string;
  description: string;
  active: boolean;
  runCount: number;
  lastRunAt: string | null;
  nodes: WorkflowNode[];
}

interface WorkflowTraceLog {
  id: string;
  workflowName: string;
  executedAt: string;
  durationMs: number;
  status: 'success' | 'partial';
  steps: Array<{ nodeTitle: string; durationMs: number; output: string }>;
}

interface LaunchChecklistItem {
  id: string;
  phase: 'T-7d' | 'T-3d' | 'T-0' | 'T+3d';
  label: string;
  platform: SocialFlowPlatform;
  done: boolean;
}

const WORKFLOW_STORAGE_KEY = 'roar_socialflow_workflows_v11';
const TRACE_STORAGE_KEY = 'roar_socialflow_workflow_traces_v11';
const LAUNCH_STORAGE_KEY = 'roar_socialflow_launch_plan_v11';

const DEFAULT_WORKFLOWS: WorkflowBlueprint[] = [
  {
    id: 'wf-hot-lead-comment',
    name: 'Săn Comment Hot Lead → Auto DM + Báo Zalo Sỉ',
    description: 'Quét bình luận chứa "giá sỉ", "mẫu thử", "báo giá" → AI lọc ý định → gửi tin nhắn chào & đẩy về Kanban B2B.',
    active: true,
    runCount: 42,
    lastRunAt: new Date(Date.now() - 3600_000 * 2).toISOString(),
    nodes: [
      { id: 'n1', category: 'trigger', title: 'Webhook Comment FB/TikTok', subtitle: 'Kích hoạt tức thì', configSummary: 'Từ khóa: sỉ, mẫu thử, bao nhiêu, kg, quán', enabled: true },
      { id: 'n2', category: 'condition', title: 'Chấm điểm Lead (≥ 75đ)', subtitle: 'Lọc spam & ưu tiên', configSummary: 'Có SĐT hoặc hỏi > 5kg → Hot Lead', enabled: true },
      { id: 'n3', category: 'ai', title: 'Soạn DM Cá nhân hóa', subtitle: 'Giọng văn ROAR', configSummary: 'Đính kèm bảng giá sỉ & link đặt mẫu thử 99K', enabled: true },
      { id: 'n4', category: 'action', title: 'Đẩy CRM + Nhắc Zalo OA', subtitle: 'Đa kênh đồng bộ', configSummary: 'Tạo thẻ B2B Kanban & thông báo Sale trong 30s', enabled: true },
    ],
  },
  {
    id: 'wf-new-batch-launch',
    name: 'Mẻ Rang Mới Ra Lò → Đăng 4 Kênh + Auto-Plug',
    description: 'Khi xưởng cập nhật mẻ rang mới → tự động sinh bộ 4 bài FB/IG/TikTok/Zalo + gắn link UTM & comment ghim.',
    active: true,
    runCount: 19,
    lastRunAt: new Date(Date.now() - 3600_000 * 14).toISOString(),
    nodes: [
      { id: 'b1', category: 'trigger', title: 'Lịch Rang Thứ 2 & Thứ 5', subtitle: 'Cron 08:30 sáng', configSummary: 'Lấy sản phẩm Active có lô rang mới nhất', enabled: true },
      { id: 'b2', category: 'ai', title: 'Sinh 4 Biến Thể Theo Kênh', subtitle: 'Policy Guard ≥ 90', configSummary: 'FB Storytelling · TikTok Hook · IG Carousel · Zalo Short', enabled: true },
      { id: 'b3', category: 'action', title: 'Lên Lịch & Gắn Auto-Plug', subtitle: 'Khung giờ vàng', configSummary: 'Tự bình luận mã ROAR15 sau 2 phút đăng bài', enabled: true },
    ],
  },
  {
    id: 'wf-evergreen-sunday',
    name: 'Tái Đăng Evergreen Bài Top Tương Tác Chủ Nhật',
    description: 'Tự động chọn bài viết đạt hiệu suất cao > 30 ngày trước, đổi Hook mở đầu và tái lên lịch khung giờ vàng.',
    active: false,
    runCount: 11,
    lastRunAt: new Date(Date.now() - 86400_000 * 5).toISOString(),
    nodes: [
      { id: 'e1', category: 'trigger', title: 'Cron Chủ Nhật 19:00', subtitle: 'Định kỳ hàng tuần', configSummary: 'Quét kho bài đã xuất bản > 30 ngày', enabled: true },
      { id: 'e2', category: 'ai', title: 'Làm Mới Hook 3 Giây Đầu', subtitle: 'Tránh trùng lặp', configSummary: 'Đổi tiêu đề & cập nhật mã voucher đang hiệu lực', enabled: true },
      { id: 'e3', category: 'action', title: 'Đẩy Hàng Đợi Chờ Duyệt', subtitle: 'An toàn Policy', configSummary: 'Chờ quản lý bấm duyệt 1 chạm', enabled: true },
    ],
  },
  {
    id: 'wf-low-stock-scarcity',
    name: 'Cảnh Báo Tồn Kho Thấp → Flash Sale Khan Hiếm',
    description: 'Phát hiện lô đặc sản còn dưới 15 túi → tạo thông báo "Last Batch" kích thích chốt đơn nhanh.',
    active: true,
    runCount: 8,
    lastRunAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
    nodes: [
      { id: 's1', category: 'trigger', title: 'Cảm biến Tồn kho SKU', subtitle: 'Tồn ≤ 15 đơn vị', configSummary: 'Theo dõi Arabica Cầu Đất & Robusta Honey', enabled: true },
      { id: 's2', category: 'condition', title: 'Kiểm tra Lịch Rang Kế', subtitle: 'Tránh hụt hàng', configSummary: 'Chỉ chạy nếu mẻ kế tiếp cách > 3 ngày', enabled: true },
      { id: 's3', category: 'action', title: 'Tạo Story + Broadcast Zalo', subtitle: 'Tỷ lệ chốt cao', configSummary: 'Nhắc khách từng mua đặt giữ lô trước khi hết', enabled: true },
    ],
  },
];

const DEFAULT_LAUNCH_CHECKLIST: LaunchChecklistItem[] = [
  { id: 'lc1', phase: 'T-7d', label: 'Đăng Teaser hậu trường rang mộc 15s (TikTok / Reels)', platform: 'tiktok', done: true },
  { id: 'lc2', phase: 'T-7d', label: 'Khảo sát gu vị / bình chọn mẻ rang trên Facebook Page', platform: 'facebook_page', done: true },
  { id: 'lc3', phase: 'T-3d', label: 'Mở danh sách đặt sớm Early Bird kèm mã ưu đãi trên Zalo OA', platform: 'zalo_oa', done: false },
  { id: 'lc4', phase: 'T-3d', label: 'Đăng Carousel 5 ảnh bóc tách hương vị & bảng giá', platform: 'instagram', done: false },
  { id: 'lc5', phase: 'T-0', label: 'Bùng nổ bài Launch Day + Ghim Auto-Plug mã giảm giá', platform: 'facebook_page', done: false },
  { id: 'lc6', phase: 'T-0', label: 'Livestream pha thử & bốc thăm quà tặng 30 phút', platform: 'tiktok', done: false },
  { id: 'lc7', phase: 'T+3d', label: 'Đăng bài tổng hợp Feedback 5 sao + Ảnh đơn đóng hàng', platform: 'facebook_page', done: false },
];

const SEGMENT_META: Record<FunnelSegment, { label: string; hookAngle: string; cta: string }> = {
  b2b_cafe: {
    label: 'Chủ quán Cà phê (B2B)',
    hookAngle: 'Ổn định chất lượng ly 100 như 1 · Giá vốn tối ưu chỉ từ 3.200₫/ly',
    cta: 'Nhắn "MAU THU" nhận bộ 3 mẫu hạt rang mộc miễn phí gửi tận quán',
  },
  office_corp: {
    label: 'Văn phòng & Doanh nghiệp',
    hookAngle: 'Tỉnh táo tự nhiên cả ngày không say gắt · Xuất VAT đầy đủ định kỳ',
    cta: 'Đặt gói giao định kỳ văn phòng giảm 15% + tặng phin/máy mượn',
  },
  gift_b2b: {
    label: 'Quà tặng Đối tác & Sự kiện',
    hookAngle: 'Hộp quà đặc sản Tây Nguyên tinh tế · In thiệp & logo riêng theo yêu cầu',
    cta: 'Nhận báo giá chiết khấu sỉ hộp quà trong 5 phút',
  },
  retail_barista: {
    label: 'Người yêu cà phê & Pha tại nhà',
    hookAngle: 'Rang mộc mới mỗi tuần · Hương thơm socola, hạt dẻ & hậu ngọt sạch',
    cta: 'Dùng ngay gói thử 99K hoặc đặt mẻ rang mới tuần này',
  },
};

const GOAL_META: Record<FunnelGoal, { label: string; utmCampaign: string; prefix: string }> = {
  new_roast: { label: 'Ra mắt Mẻ Rang Mới', utmCampaign: 'roar_new_roast', prefix: 'MẺ RANG MỚI' },
  flash_sale: { label: 'Flash Sale Cuối Tuần', utmCampaign: 'roar_flash_sale', prefix: 'FLASH SALE' },
  b2b_recruit: { label: 'Tuyển Quán Sỉ & Đại Lý', utmCampaign: 'roar_b2b_partner', prefix: 'ĐỐI TÁC SỈ' },
  reorder_care: { label: 'Kích Hoạt Tái Mua 30 Ngày', utmCampaign: 'roar_winback', prefix: 'TRI ÂN' },
};

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export const SocialFlowAutomationSuiteTab: React.FC<AutomationSuiteProps> = ({
  products,
  promotions,
  channels,
  posts,
  inquiries,
  showToast,
  onPushToScheduler,
}) => {
  const [subView, setSubView] = useState<SubView>('full_funnel');

  // 1. Full-Funnel Orchestrator State
  const [selectedProdId, setSelectedProdId] = useState<string>(() => String(products[0]?.id || ''));
  const [segment, setSegment] = useState<FunnelSegment>('b2b_cafe');
  const [goal, setGoal] = useState<FunnelGoal>('new_roast');
  const [promoCode, setPromoCode] = useState<string>(() => promotions[0]?.code || 'ROAR15');
  const [generatedPosts, setGeneratedPosts] = useState<FunnelPostDraft[]>([]);
  const [generatedDrip, setGeneratedDrip] = useState<CareDripStep[]>([]);
  const [pushingAll, setPushingAll] = useState(false);

  // 2. Visual Workflow Canvas State
  const [workflows, setWorkflows] = useState<WorkflowBlueprint[]>(() =>
    loadJsonStorage(WORKFLOW_STORAGE_KEY, DEFAULT_WORKFLOWS)
  );
  const [selectedWfId, setSelectedWfId] = useState<string>(DEFAULT_WORKFLOWS[0].id);
  const [runningWfId, setRunningWfId] = useState<string | null>(null);
  const [activeNodeIdx, setActiveNodeIdx] = useState<number>(-1);
  const [traces, setTraces] = useState<WorkflowTraceLog[]>(() => loadJsonStorage(TRACE_STORAGE_KEY, []));
  const [newNodeTitle, setNewNodeTitle] = useState('');
  const [newNodeCategory, setNewNodeCategory] = useState<WorkflowNode['category']>('action');
  const [newNodeConfig, setNewNodeConfig] = useState('');

  // 3. Launch Countdown & Channel Health State
  const [launchName, setLaunchName] = useState('Mẻ Rang Đặc Sản Cầu Đất & Robusta Honey Tháng Này');
  const [launchDateIso, setLaunchDateIso] = useState(() => {
    const d = new Date(Date.now() + 86400_000 * 3);
    return `${d.toISOString().slice(0, 10)}T09:00`;
  });
  const [checklist, setChecklist] = useState<LaunchChecklistItem[]>(() =>
    loadJsonStorage(LAUNCH_STORAGE_KEY, DEFAULT_LAUNCH_CHECKLIST)
  );
  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKFLOW_STORAGE_KEY, JSON.stringify(workflows));
    } catch {
      // ignore
    }
  }, [workflows]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TRACE_STORAGE_KEY, JSON.stringify(traces.slice(0, 20)));
    } catch {
      // ignore
    }
  }, [traces]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LAUNCH_STORAGE_KEY, JSON.stringify(checklist));
    } catch {
      // ignore
    }
  }, [checklist]);

  useEffect(() => {
    if (subView !== 'health_launch') return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [subView]);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === selectedProdId) || products[0] || null,
    [products, selectedProdId]
  );

  const selectedWorkflow = useMemo(
    () => workflows.find((w) => w.id === selectedWfId) || workflows[0],
    [workflows, selectedWfId]
  );

  const handleGenerateFullFunnel = () => {
    const prodName = selectedProduct?.name_vi || 'ROAR Robusta Honey Nguyên Bản';
    const priceVnd = Number(selectedProduct?.price_vnd || selectedProduct?.variants?.[0]?.price_vnd || 165000);
    const priceFmt = `${priceVnd.toLocaleString('vi-VN')}₫`;
    const seg = SEGMENT_META[segment];
    const g = GOAL_META[goal];
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const slugPath = selectedProduct?.slug ? `/san-pham/${selectedProduct.slug}` : '/cua-hang';

    const buildUtm = (source: string) =>
      `${origin}${slugPath}?utm_source=${source}&utm_medium=socialflow&utm_campaign=${g.utmCampaign}&promo=${encodeURIComponent(promoCode || 'ROAR15')}`;

    const baseDrafts: FunnelPostDraft[] = [
      {
        id: `ff-fb-${Date.now()}`,
        platform: 'facebook_page',
        platformLabel: 'Facebook Page',
        dayOffset: 1,
        timeSlot: '08:30',
        title: `[${g.prefix}] ${prodName} — ${seg.label}`,
        content: `☕ ${seg.hookAngle}\n\nMẻ ${prodName} vừa ra lò tại xưởng ROAR COFFEE® (${priceFmt}). Hạt chín đỏ tuyển chọn Tây Nguyên, rang mộc 100% không tẩm bơ, giữ trọn hậu ngọt sạch và lớp crema dày mịn.\n\n👉 ${seg.cta}\n🎁 Ưu đãi mã ${promoCode || 'ROAR15'} áp dụng tuần này.`,
        hashtags: '#ROARCoffee #CaPheRangMoc #KhoiBanLinh #CaPheDacSan',
        autoPlugComment: `👇 Xem chi tiết lô rang & đặt nhanh tại đây (tự áp mã ${promoCode || 'ROAR15'}): ${buildUtm('facebook')}`,
        utmUrl: buildUtm('facebook'),
        safetyScore: 0,
      },
      {
        id: `ff-tt-${Date.now()}`,
        platform: 'tiktok',
        platformLabel: 'TikTok Short Video',
        dayOffset: 1,
        timeSlot: '19:30',
        title: `Hook 3s TikTok · ${prodName}`,
        content: `[0-3s HOOK] Đừng chọn cà phê chỉ vì đậm đắng — hãy thử 1 ly ${prodName} rang mộc chuẩn xưởng!\n[3-12s DEMO] Cận cảnh dòng espresso/phin chảy sánh, crema vàng óng. ${seg.hookAngle}.\n[12-20s CTA] ${seg.cta} — Giá chỉ ${priceFmt}, mã ${promoCode || 'ROAR15'} dưới giỏ hàng!`,
        hashtags: '#ROARCoffee #TikTokCoffee #PhaChe #RobustaHoney #BaristaVN',
        autoPlugComment: `Link đặt gói thử & bảng giá sỉ mình ghim sẵn ở Bio / comment này: ${buildUtm('tiktok')}`,
        utmUrl: buildUtm('tiktok'),
        safetyScore: 0,
      },
      {
        id: `ff-ig-${Date.now()}`,
        platform: 'instagram',
        platformLabel: 'Instagram Carousel',
        dayOffset: 2,
        timeSlot: '11:30',
        title: `Carousel 5 Slide · Bóc tách hương vị ${prodName}`,
        content: `Slide 1: ${prodName} — ${g.label}\nSlide 2: Vùng trồng cao nguyên & sơ chế chuẩn sạch\nSlide 3: Hồ sơ hương vị (Chocolate · Hạt dẻ · Hậu ngọt)\nSlide 4: Công thức pha chuẩn 9-Bar & Phin truyền thống\nSlide 5: ${seg.cta} (${priceFmt} · Mã ${promoCode || 'ROAR15'})`,
        hashtags: '#ROARCoffee #SpecialtyVietnam #CoffeeRoaster #InstagramCoffee',
        autoPlugComment: `Đặt hàng nhanh tại link Bio hoặc inbox "ROAR": ${buildUtm('instagram')}`,
        utmUrl: buildUtm('instagram'),
        safetyScore: 0,
      },
      {
        id: `ff-zl-${Date.now()}`,
        platform: 'zalo_oa',
        platformLabel: 'Zalo OA Broadcast',
        dayOffset: 3,
        timeSlot: '09:00',
        title: `Zalo OA · Thông báo ${g.label} (${prodName})`,
        content: `Chào anh/chị, xưởng ROAR vừa hoàn thiện mẻ ${prodName} (${priceFmt}).\n• Cam kết: Rang mới 100%, minh bạch ngày rang trên bao bì.\n• Ưu đãi riêng cho khách Zalo OA: Nhập mã ${promoCode || 'ROAR15'}.\n• ${seg.cta}\nXem nhanh: ${buildUtm('zalo_oa')}`,
        hashtags: '#ROARCoffee #ZaloOA',
        autoPlugComment: `Nhắn trực tiếp số lượng tại Zalo này để kho ưu tiên đóng mẻ nóng nhất ạ!`,
        utmUrl: buildUtm('zalo_oa'),
        safetyScore: 0,
      },
    ];
    const drafts: FunnelPostDraft[] = baseDrafts.map((d) => ({
      ...d,
      safetyScore: evaluateSocialFlowSafetyScore(`${d.title}\n${d.content}\n${d.hashtags}`).score,
    }));

    const drip: CareDripStep[] = [
      {
        dayLabel: 'Ngày 1',
        stageName: 'Chào mừng & Hướng dẫn pha chuẩn vị',
        channel: 'Zalo / Messenger',
        message: `Chào anh/chị, cảm ơn đã quan tâm ${prodName} của ROAR COFFEE®! Em gửi công thức pha chuẩn (tỷ lệ 1:4 phin / 18g Espresso 9-Bar) để ly đầu tiên thơm tròn vị nhất ạ. Anh/chị thường pha phin hay pha máy ạ?`,
      },
      {
        dayLabel: 'Ngày 3',
        stageName: 'Hỏi thăm gu vị & Gợi ý tối ưu',
        channel: 'Zalo OA',
        message: `Anh/chị thử mẻ ${prodName} thấy độ đậm và hương thơm có hợp gu chưa ạ? Nếu cần chỉnh cỡ xay mịn/thô hơn hoặc phối tỷ lệ Arabica/Robusta riêng cho lần sau, cứ nhắn em lưu hồ sơ gu nhé!`,
      },
      {
        dayLabel: 'Ngày 14',
        stageName: 'Nhắc tái đặt đúng điểm rơi hết hạt',
        channel: 'Zalo / SMS',
        message: `Mẻ ${prodName} hôm trước chắc sắp hết rồi đúng không ạ? Tuần này xưởng vừa rang mẻ mới rất thơm, anh/chị đặt lại dùng mã ${promoCode || 'ROAR15'} để nhận hàng mới nhất trong 24h nhé!`,
      },
      {
        dayLabel: 'Ngày 30',
        stageName: 'Kích hoạt Win-Back & Tặng mẫu thử mới',
        channel: 'Zalo / Email',
        message: `Lâu rồi chưa thấy anh/chị ghé ROAR! Em gửi tặng riêng 1 gói mẫu thử vị mới khi đặt lại ${prodName} trong tuần này (${buildUtm('care_drip')}). Anh/chị chốt đơn nhắn em giữ phần nhé!`,
      },
    ];

    setGeneratedPosts(drafts);
    setGeneratedDrip(drip);
    showToast(`Đã tạo Toàn trình 1-Chạm gồm 4 bài đa kênh + 4 kịch bản chăm sóc cho "${prodName}"!`);
  };

  const handlePushAllGenerated = async () => {
    if (generatedPosts.length === 0) return;
    setPushingAll(true);
    try {
      for (const item of generatedPosts) {
        await onPushToScheduler({
          platform: item.platform,
          title: item.title,
          content: `${item.content}\n\n[Auto-Plug Comment]: ${item.autoPlugComment}`,
          hashtags: item.hashtags,
          cta_text: `Mã ${promoCode || 'ROAR15'}`,
        });
      }
      showToast(`Đã đẩy trọn bộ ${generatedPosts.length} bài vào Lịch đăng & Duyệt bài!`);
    } finally {
      setPushingAll(false);
    }
  };

  const handleToggleWorkflow = (id: string) => {
    setWorkflows((prev) => prev.map((w) => (w.id === id ? { ...w, active: !w.active } : w)));
    showToast('Đã cập nhật trạng thái kịch bản tự động hóa.');
  };

  const handleRunWorkflowTrace = async (wf: WorkflowBlueprint) => {
    if (runningWfId) return;
    setRunningWfId(wf.id);
    setSelectedWfId(wf.id);
    const enabledNodes = wf.nodes.filter((n) => n.enabled);
    const traceSteps: WorkflowTraceLog['steps'] = [];
    const startTs = performance.now();

    for (let i = 0; i < wf.nodes.length; i++) {
      const node = wf.nodes[i];
      if (!node.enabled) continue;
      setActiveNodeIdx(i);
      const stepMs = 180 + Math.floor(Math.random() * 220);
      await new Promise((r) => window.setTimeout(r, stepMs));
      traceSteps.push({
        nodeTitle: node.title,
        durationMs: stepMs,
        output:
          node.category === 'trigger'
            ? `Matched payload (${inquiries.length} B2B leads, ${products.length} SKUs)`
            : node.category === 'condition'
              ? 'Condition passed · Score 91/100'
              : node.category === 'ai'
                ? 'Generated ROAR draft · Policy Guard 96/100'
                : 'Dispatched & queued successfully (HTTP 200)',
      });
    }

    const totalMs = Math.round(performance.now() - startTs);
    const newLog: WorkflowTraceLog = {
      id: `tr-${Date.now()}`,
      workflowName: wf.name,
      executedAt: new Date().toISOString(),
      durationMs: totalMs,
      status: enabledNodes.length === wf.nodes.length ? 'success' : 'partial',
      steps: traceSteps,
    };

    setTraces((prev) => [newLog, ...prev].slice(0, 20));
    setWorkflows((prev) =>
      prev.map((item) =>
        item.id === wf.id ? { ...item, runCount: item.runCount + 1, lastRunAt: new Date().toISOString() } : item
      )
    );
    setActiveNodeIdx(-1);
    setRunningWfId(null);
    showToast(`Chạy thử "${wf.name}" hoàn tất (${traceSteps.length} bước · ${totalMs}ms)!`);
  };

  const handleAddNodeToSelected = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkflow || !newNodeTitle.trim()) return;
    const node: WorkflowNode = {
      id: `n-${Date.now()}`,
      category: newNodeCategory,
      title: newNodeTitle.trim(),
      subtitle: newNodeCategory === 'trigger' ? 'Điểm kích hoạt' : newNodeCategory === 'condition' ? 'Bộ lọc điều kiện' : newNodeCategory === 'ai' ? 'Xử lý AI ROAR' : 'Hành động thực thi',
      configSummary: newNodeConfig.trim() || 'Cấu hình mặc định ROAR SocialFlow',
      enabled: true,
    };
    setWorkflows((prev) =>
      prev.map((w) => (w.id === selectedWorkflow.id ? { ...w, nodes: [...w.nodes, node] } : w))
    );
    setNewNodeTitle('');
    setNewNodeConfig('');
    showToast(`Đã thêm bước "${node.title}" vào luồng "${selectedWorkflow.name}".`);
  };

  const handleToggleNode = (wfId: string, nodeId: string) => {
    setWorkflows((prev) =>
      prev.map((w) =>
        w.id === wfId
          ? { ...w, nodes: w.nodes.map((n) => (n.id === nodeId ? { ...n, enabled: !n.enabled } : n)) }
          : w
      )
    );
  };

  const handleRemoveNode = (wfId: string, nodeId: string) => {
    setWorkflows((prev) =>
      prev.map((w) => (w.id === wfId ? { ...w, nodes: w.nodes.filter((n) => n.id !== nodeId) } : w))
    );
  };

  // Channel Health Computation
  const channelHealthRows = useMemo(() => {
    return channels.map((ch) => {
      const chPosts = posts.filter((p) => p.platform === ch.platform);
      const publishedCount = chPosts.filter((p) => p.status === 'published').length;
      const scheduledCount = chPosts.filter((p) => p.status === 'scheduled' || p.status === 'pending_approval').length;
      const avgSafety =
        chPosts.length > 0
          ? Math.round(
              chPosts.reduce((sum, p) => sum + evaluateSocialFlowSafetyScore(`${p.title}\n${p.content}`).score, 0) /
                chPosts.length
            )
          : 92;
      const hasWebhook = Boolean(ch.webhook_url && ch.webhook_url.startsWith('https://'));
      const healthScore = Math.min(
        100,
        (ch.status === 'active' ? 40 : ch.status === 'warmup' ? 25 : 10) +
          (hasWebhook ? 25 : 10) +
          Math.min(20, (publishedCount + scheduledCount) * 5) +
          Math.round(avgSafety * 0.15)
      );
      return {
        channel: ch,
        publishedCount,
        scheduledCount,
        avgSafety,
        hasWebhook,
        healthScore,
      };
    });
  }, [channels, posts]);

  const countdownParts = useMemo(() => {
    const target = new Date(launchDateIso).getTime();
    const diff = Math.max(0, target - nowTick);
    const days = Math.floor(diff / 86400_000);
    const hours = Math.floor((diff % 86400_000) / 3600_000);
    const mins = Math.floor((diff % 3600_000) / 60_000);
    const secs = Math.floor((diff % 60_000) / 1000);
    return { days, hours, mins, secs, passed: diff === 0 };
  }, [launchDateIso, nowTick]);

  const completedLaunchCount = checklist.filter((c) => c.done).length;

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).then(
      () => showToast(`Đã sao chép ${label}!`),
      () => showToast('Không thể sao chép vào clipboard.')
    );
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubView('full_funnel')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
              subView === 'full_funnel'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Rocket className="w-4 h-4 text-[#C6A667]" />
            Toàn Trình 1-Chạm (1→4 Kênh + Drip)
          </button>
          <button
            type="button"
            onClick={() => setSubView('workflow_canvas')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
              subView === 'workflow_canvas'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Workflow className="w-4 h-4 text-[#C6A667]" />
            Workflow Canvas ({workflows.filter((w) => w.active).length}/{workflows.length} Bật)
          </button>
          <button
            type="button"
            onClick={() => setSubView('health_launch')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition ${
              subView === 'health_launch'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Activity className="w-4 h-4 text-[#C6A667]" />
            Sức Khỏe Kênh & Đếm Ngược Launch
          </button>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          SocialFlow V1.1 Automation Engine · 0đ phí API
        </span>
      </div>

      {/* ==================== VIEW 1: 1-CLICK FULL FUNNEL ORCHESTRATOR ==================== */}
      {subView === 'full_funnel' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Điều Phối Toàn Trình 1-Chạm (Full-Funnel Orchestrator)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Chọn sản phẩm ROAR, tệp khách & mục tiêu → tự động dựng 4 bài đa nền tảng (kèm UTM + Auto-Plug + Policy Score) và phễu chăm sóc 1→3→14→30 ngày.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateFullFunnel}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-4 py-2.5 text-xs font-bold whitespace-nowrap transition shadow-sm"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                Sinh Toàn Trình 1-Chạm
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Sản phẩm chủ lực ROAR</span>
                <select
                  value={selectedProdId}
                  onChange={(e) => setSelectedProdId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name_vi}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tệp khách hàng mục tiêu</span>
                <select
                  value={segment}
                  onChange={(e) => setSegment(e.target.value as FunnelSegment)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  {(Object.keys(SEGMENT_META) as FunnelSegment[]).map((key) => (
                    <option key={key} value={key}>
                      {SEGMENT_META[key].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Mục tiêu chiến dịch</span>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as FunnelGoal)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                >
                  {(Object.keys(GOAL_META) as FunnelGoal[]).map((key) => (
                    <option key={key} value={key}>
                      {GOAL_META[key].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Mã ưu đãi đính kèm</span>
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="ROAR15"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
                />
              </label>
            </div>
          </div>

          {generatedPosts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-[#16221D]/60 p-8 text-center space-y-3">
              <Rocket className="w-8 h-8 mx-auto text-[#00552B] dark:text-[#C6A667]" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Sẵn sàng dựng trọn bộ chiến dịch 4 kênh + Phễu chăm sóc 30 ngày
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
                Chọn sản phẩm & mục tiêu phía trên rồi bấm "Sinh Toàn Trình 1-Chạm". Bạn có thể xem trước điểm Policy Guard, link UTM và đẩy thẳng cả 4 bài vào Lịch đăng chỉ với 1 nút bấm.
              </p>
              <button
                type="button"
                onClick={handleGenerateFullFunnel}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-4 py-2 text-xs font-bold transition"
              >
                <Zap className="w-3.5 h-3.5" />
                Khởi tạo ngay
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* 4-Channel Posts */}
              <div className="xl:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    1. Bộ 4 Bài Đa Nền Tảng (Auto-Plug + UTM)
                  </h4>
                  <button
                    type="button"
                    disabled={pushingAll}
                    onClick={handlePushAllGenerated}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-4 py-2 text-xs font-bold whitespace-nowrap transition disabled:opacity-50"
                  >
                    {pushingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-[#C6A667]" />}
                    Đẩy Toàn Bộ 4 Bài Vào Lịch Đăng
                  </button>
                </div>

                <div className="space-y-3">
                  {generatedPosts.map((draft) => (
                    <div
                      key={draft.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
                          <span>{draft.platformLabel}</span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            Ngày +{draft.dayOffset} · {draft.timeSlot}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className={`font-mono font-bold tabular-nums ${draft.safetyScore >= 85 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                            Policy {draft.safetyScore}/100
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyText(`${draft.content}\n\n${draft.hashtags}`, draft.platformLabel)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Copy className="w-3 h-3" />
                            Sao chép
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onPushToScheduler({
                                platform: draft.platform,
                                title: draft.title,
                                content: `${draft.content}\n\n[Auto-Plug]: ${draft.autoPlugComment}`,
                                hashtags: draft.hashtags,
                                cta_text: `Mã ${promoCode || 'ROAR15'}`,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#00552B] text-white px-2.5 py-1 text-[11px] font-bold hover:bg-[#003D25]"
                          >
                            <Send className="w-3 h-3 text-[#C6A667]" />
                            Đưa lên lịch
                          </button>
                        </div>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{draft.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                        {draft.content}
                      </p>
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                        <p>
                          <strong className="text-slate-700 dark:text-slate-200">Auto-Plug Comment:</strong> {draft.autoPlugComment}
                        </p>
                        <p className="font-mono text-[10px] truncate text-[#00552B] dark:text-[#C6A667]">
                          {draft.hashtags}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4-Stage Multi-Touch Care Drip */}
              <div className="xl:col-span-5 space-y-3">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  2. Phễu Chăm Sóc Tự Động (1 → 3 → 14 → 30 Ngày)
                </h4>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] divide-y divide-slate-100 dark:divide-slate-800">
                  {generatedDrip.map((step) => (
                    <div key={step.dayLabel} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            {step.dayLabel}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-100">{step.stageName}</span>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">{step.channel}</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{step.message}</p>
                      <button
                        type="button"
                        onClick={() => copyText(step.message, `kịch bản ${step.dayLabel}`)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                      >
                        <Copy className="w-3 h-3" />
                        Sao chép mẫu tin nhắn
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== VIEW 2: VISUAL WORKFLOW CANVAS ==================== */}
      {subView === 'workflow_canvas' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left Blueprint Selector */}
          <div className="xl:col-span-4 space-y-3">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Kịch Bản Tự Động Hóa</h3>
                <span className="text-xs font-mono text-slate-500 tabular-nums">{workflows.length} luồng</span>
              </div>
              <div className="space-y-2">
                {workflows.map((wf) => {
                  const isSel = wf.id === selectedWorkflow?.id;
                  return (
                    <div
                      key={wf.id}
                      onClick={() => setSelectedWfId(wf.id)}
                      className={`rounded-xl border p-3 cursor-pointer transition ${
                        isSel
                          ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/5 dark:bg-[#C6A667]/10'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-[#0E1512]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">{wf.name}</p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleWorkflow(wf.id);
                          }}
                          className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                            wf.active
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {wf.active ? 'Đang bật' : 'Tạm dừng'}
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {wf.description}
                      </p>
                      <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        <span>{wf.nodes.length} nút</span>
                        <span>·</span>
                        <span>Đã chạy {wf.runCount} lần</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Execution Trace Logs */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Nhật Ký Thực Thi Gần Đây</h4>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums">{traces.length} bản ghi</span>
              </div>
              {traces.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                  Bấm "Chạy Thử Luồng" để kiểm tra chuỗi thực thi và lưu nhật ký kiểm toán tại đây.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {traces.slice(0, 6).map((tr) => (
                    <div
                      key={tr.id}
                      className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-2.5 text-[11px] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-100 truncate">{tr.workflowName}</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">
                          {tr.durationMs}ms
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                        {new Date(tr.executedAt).toLocaleString('vi-VN')} · {tr.steps.length} bước thành công
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Visual Node Flow Canvas */}
          {selectedWorkflow && (
            <div className="xl:col-span-8 space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{selectedWorkflow.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{selectedWorkflow.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={runningWfId !== null}
                    onClick={() => handleRunWorkflowTrace(selectedWorkflow)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-4 py-2 text-xs font-bold whitespace-nowrap transition disabled:opacity-50"
                  >
                    {runningWfId === selectedWorkflow.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C6A667]" />
                    ) : (
                      <Play className="w-3.5 h-3.5 text-[#C6A667]" />
                    )}
                    Chạy Thử Luồng (Live Trace)
                  </button>
                </div>

                {/* Horizontal / Responsive Visual Node Pipeline */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-4 space-y-3">
                  {selectedWorkflow.nodes.map((node, idx) => {
                    const isRunningNow = runningWfId === selectedWorkflow.id && activeNodeIdx === idx;
                    const catLabel =
                      node.category === 'trigger'
                        ? 'Trigger'
                        : node.category === 'condition'
                          ? 'Điều kiện'
                          : node.category === 'ai'
                            ? 'AI ROAR'
                            : 'Hành động';
                    return (
                      <React.Fragment key={node.id}>
                        <div
                          className={`rounded-xl border p-3.5 transition ${
                            isRunningNow
                              ? 'border-[#C6A667] bg-amber-50/70 dark:bg-amber-950/30 ring-2 ring-[#C6A667]/40'
                              : node.enabled
                                ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D]'
                                : 'border-slate-200/60 dark:border-slate-800 bg-slate-100/70 dark:bg-[#111915] opacity-60'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                                0{idx + 1}.
                              </span>
                              <span className="font-bold text-slate-900 dark:text-white">{node.title}</span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-500 dark:text-slate-400">{catLabel}</span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-500 dark:text-slate-400">{node.subtitle}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleToggleNode(selectedWorkflow.id, node.id)}
                                className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                {node.enabled ? 'Đang bật' : 'Đã tắt'}
                              </button>
                              {selectedWorkflow.nodes.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveNode(selectedWorkflow.id, node.id)}
                                  className="rounded-lg p-1 text-slate-400 hover:text-rose-500"
                                  title="Xóa bước này"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{node.configSummary}</p>
                        </div>
                        {idx < selectedWorkflow.nodes.length - 1 && (
                          <div className="flex items-center justify-center text-slate-400">
                            <ArrowRight className="w-4 h-4 rotate-90" />
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {/* Add Node Form */}
                <form onSubmit={handleAddNodeToSelected} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <select
                    value={newNodeCategory}
                    onChange={(e) => setNewNodeCategory(e.target.value as WorkflowNode['category'])}
                    className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="trigger">Loại: Trigger</option>
                    <option value="condition">Loại: Điều kiện</option>
                    <option value="ai">Loại: AI ROAR</option>
                    <option value="action">Loại: Hành động</option>
                  </select>
                  <input
                    type="text"
                    value={newNodeTitle}
                    onChange={(e) => setNewNodeTitle(e.target.value)}
                    placeholder="Tên bước mới (VD: Gửi Webhook n8n / Tag VIP)"
                    className="sm:col-span-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={newNodeConfig}
                    onChange={(e) => setNewNodeConfig(e.target.value)}
                    placeholder="Mô tả cấu hình / điều kiện"
                    className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 dark:bg-[#C6A667] text-white dark:text-[#111111] px-3 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm bước
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== VIEW 3: CHANNEL HEALTH & LAUNCH COUNTDOWN ==================== */}
      {subView === 'health_launch' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Channel Health Audit */}
          <div className="xl:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Kiểm Toán Sức Khỏe Kênh Truyền Thông (Channel Health)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Đánh giá độ sẵn sàng Webhook, tần suất lên lịch và điểm an toàn Policy Guard theo từng kênh.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {channelHealthRows.length} kênh
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Kênh</th>
                    <th className="py-2 px-2 font-semibold text-right">Đã đăng / Chờ</th>
                    <th className="py-2 px-2 font-semibold text-right">Policy</th>
                    <th className="py-2 px-2 font-semibold text-center">Webhook</th>
                    <th className="py-2 pl-2 font-semibold text-right">Sức khỏe</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {channelHealthRows.map((row) => (
                    <tr key={row.channel.id} className="hover:bg-slate-50 dark:hover:bg-[#0E1512]">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{row.channel.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {row.channel.handle} · {row.channel.status}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {row.publishedCount} / {row.scheduledCount}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {row.avgSafety}/100
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {row.hasWebhook ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            HTTPS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Thủ công
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono font-bold tabular-nums">
                        <span
                          className={
                            row.healthScore >= 80
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : row.healthScore >= 60
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {row.healthScore}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Campaign Launch Countdown Hub */}
          <div className="xl:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Đếm Ngược Chiến Dịch Mở Bán (Launch Hub)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tiến độ chuẩn bị T-7d → T-0 → T+3d ({completedLaunchCount}/{checklist.length} hoàn tất)
                </p>
              </div>
              <CalendarClock className="w-4 h-4 text-[#C6A667] shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={launchName}
                onChange={(e) => setLaunchName(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white"
              />
              <input
                type="datetime-local"
                value={launchDateIso}
                onChange={(e) => setLaunchDateIso(e.target.value)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white"
              />
            </div>

            {/* Countdown Numbers */}
            <div className="grid grid-cols-4 gap-2 rounded-xl bg-[#003D25] p-3 text-center text-white">
              {[
                { label: 'Ngày', val: countdownParts.days },
                { label: 'Giờ', val: countdownParts.hours },
                { label: 'Phút', val: countdownParts.mins },
                { label: 'Giây', val: countdownParts.secs },
              ].map((cell) => (
                <div key={cell.label}>
                  <div className="font-mono text-xl font-bold text-[#C6A667] tabular-nums">
                    {String(cell.val).padStart(2, '0')}
                  </div>
                  <div className="text-[10px] text-emerald-100">{cell.label}</div>
                </div>
              ))}
            </div>

            {/* Interactive Checklist */}
            <div className="space-y-2">
              {checklist.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 dark:border-slate-800 px-3 py-2 text-xs"
                >
                  <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() =>
                        setChecklist((prev) =>
                          prev.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c))
                        )
                      }
                      className="rounded border-slate-300 text-[#00552B]"
                    />
                    <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] shrink-0">
                      {item.phase}
                    </span>
                    <span
                      className={`truncate ${
                        item.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {item.label}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onPushToScheduler({
                        platform: item.platform,
                        title: `[${item.phase}] ${launchName}`,
                        content: `${item.label}\n\nChiến dịch: ${launchName}\nĐặt lịch nhắc hẹn ngay hôm nay để nhận ưu đãi đợt đầu!`,
                        hashtags: '#ROARCoffee #LaunchDay #CaPheRangMoc',
                      })
                    }
                    className="shrink-0 text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
                  >
                    + Lên lịch
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SocialFlowAutomationSuiteTab;
