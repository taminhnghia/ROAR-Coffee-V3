export type SocialFlowPlatform =
  | 'facebook_page'
  | 'tiktok'
  | 'instagram'
  | 'zalo_oa'
  | 'facebook_group'
  | 'threads'
  | 'youtube';

export type SocialFlowChannelStatus = 'active' | 'warmup' | 'paused';
export type SocialFlowPostStatus = 'draft' | 'pending_approval' | 'scheduled' | 'published';
export type SocialFlowInboxStatus = 'unread' | 'replied' | 'converted' | 'archived';
export type SocialFlowAiMode = 'campaign' | 'hooks' | 'teleprompter';

export interface SocialFlowPlatformMeta {
  id: SocialFlowPlatform;
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  textClass: string;
}

export const SOCIALFLOW_PLATFORMS: SocialFlowPlatformMeta[] = [
  {
    id: 'facebook_page',
    label: 'Facebook Page',
    shortLabel: 'FB Page',
    color: '#1877F2',
    bgClass: 'bg-blue-500/10 border-blue-500/30',
    textClass: 'text-blue-600 dark:text-blue-300',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    shortLabel: 'TikTok',
    color: '#111827',
    bgClass: 'bg-slate-900/10 border-slate-500/30 dark:bg-white/10',
    textClass: 'text-slate-900 dark:text-slate-100',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    shortLabel: 'Instagram',
    color: '#E1306C',
    bgClass: 'bg-pink-500/10 border-pink-500/30',
    textClass: 'text-pink-600 dark:text-pink-300',
  },
  {
    id: 'zalo_oa',
    label: 'Zalo OA',
    shortLabel: 'Zalo OA',
    color: '#0068FF',
    bgClass: 'bg-sky-500/10 border-sky-500/30',
    textClass: 'text-sky-600 dark:text-sky-300',
  },
  {
    id: 'facebook_group',
    label: 'Facebook Group',
    shortLabel: 'FB Group',
    color: '#2563EB',
    bgClass: 'bg-indigo-500/10 border-indigo-500/30',
    textClass: 'text-indigo-600 dark:text-indigo-300',
  },
  {
    id: 'threads',
    label: 'Threads',
    shortLabel: 'Threads',
    color: '#4B5563',
    bgClass: 'bg-zinc-500/10 border-zinc-500/30',
    textClass: 'text-zinc-700 dark:text-zinc-200',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    shortLabel: 'YouTube',
    color: '#EF4444',
    bgClass: 'bg-red-500/10 border-red-500/30',
    textClass: 'text-red-600 dark:text-red-300',
  },
];

export const VALID_SOCIALFLOW_PLATFORMS = new Set<string>(SOCIALFLOW_PLATFORMS.map((p) => p.id));

export function getPlatformMeta(platform: string): SocialFlowPlatformMeta {
  return SOCIALFLOW_PLATFORMS.find((p) => p.id === platform) || SOCIALFLOW_PLATFORMS[0];
}

export interface SocialFlowChannel {
  id: number;
  name: string;
  platform: SocialFlowPlatform;
  handle: string;
  followers: number;
  daily_reach: number;
  engagement_rate: number;
  status: SocialFlowChannelStatus;
  cross_share: number;
  auto_seeding: number;
  webhook_url: string;
  last_webhook_status: string;
  last_webhook_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SocialFlowPost {
  id: number;
  channel_id: number | null;
  platform: SocialFlowPlatform;
  title: string;
  content: string;
  hashtags: string;
  cta_text: string;
  status: SocialFlowPostStatus;
  scheduled_at: string | null;
  published_at: string | null;
  product_id: number | null;
  product_name: string;
  promo_code: string;
  article_slug: string;
  safety_score: number;
  safety_notes: string;
  webhook_delivery_status: string;
  estimated_reach: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface SocialFlowInboxItem {
  id: number;
  channel_id: number | null;
  platform: SocialFlowPlatform;
  sender_name: string;
  sender_handle: string;
  sender_phone: string;
  sender_email: string;
  company_name: string;
  message: string;
  intent_tag: string;
  is_hot_lead: number;
  lead_score: number;
  status: SocialFlowInboxStatus;
  reply_text: string;
  replied_at: string | null;
  converted_inquiry_id: number | null;
  created_at: string;
}

export interface SocialFlowAutomation {
  id: number;
  rule_key: string;
  name: string;
  description: string;
  trigger_type: string;
  action_summary: string;
  enabled: number;
  run_count: number;
  last_run_at: string | null;
  updated_at: string;
}

export interface SocialFlowCampaign {
  id: number;
  code: string;
  name: string;
  season_label: string;
  objective: string;
  description: string;
  recommended_platforms: string;
  linked_promo_code: string;
  linked_product_name: string;
  suggested_copy: string;
  status: 'ready' | 'active' | 'completed';
  activations_count: number;
  last_activated_at: string | null;
}

export interface SocialFlowLog {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string;
  actor_email: string;
  summary: string;
  status: 'ok' | 'warning' | 'error';
  created_at: string;
}

export interface SocialFlowOverviewPayload {
  kpis: {
    totalFollowers: number;
    dailyReach: number;
    pendingPosts: number;
    publishedPosts: number;
    scheduledPosts: number;
    hotLeads: number;
    unreadInbox: number;
    activeChannels: number;
    avgEngagementRate: number;
  };
  charts: {
    growthSeries: Array<{ day: string; reach: number; engagement: number; leads: number }>;
    platformBreakdown: Array<{ platform: string; followers: number; reach: number; engagementRate: number }>;
  };
  channels: SocialFlowChannel[];
  posts: SocialFlowPost[];
  inbox: SocialFlowInboxItem[];
  automations: SocialFlowAutomation[];
  campaigns: SocialFlowCampaign[];
  logs: SocialFlowLog[];
}

export interface SocialFlowSafetyCheck {
  score: number;
  passed: boolean;
  flags: string[];
}

export interface SocialFlowAiCampaignItem {
  platform: SocialFlowPlatform;
  platformLabel: string;
  title: string;
  content: string;
  hashtags: string;
  cta: string;
  bestTime: string;
  safetyScore: number;
}

export interface SocialFlowAiHookItem {
  id: string;
  angle: string;
  hookText: string;
  score: number;
  estimatedCtr: string;
  rationale: string;
  recommendedPlatform: SocialFlowPlatform;
}

export interface SocialFlowAiTeleprompter {
  title: string;
  durationSec: number;
  targetPlatform: SocialFlowPlatform;
  sections: Array<{ timecode: string; label: string; cue: string; line: string }>;
  fullScript: string;
  caption: string;
  hashtags: string;
}

export interface SocialFlowAiResponse {
  mode: SocialFlowAiMode;
  provider: 'gemini' | 'roar_fallback';
  model: string;
  campaignPosts?: SocialFlowAiCampaignItem[];
  hooks?: SocialFlowAiHookItem[];
  teleprompter?: SocialFlowAiTeleprompter;
}

export function evaluateSocialFlowSafetyScore(content: string, title = ''): SocialFlowSafetyCheck {
  const combined = `${title} ${content}`.trim();
  const flags: string[] = [];
  let score = 96;

  if (combined.length < 30) {
    score -= 18;
    flags.push('Nội dung quá ngắn, nên bổ sung câu chuyện hương vị hoặc CTA rõ ràng.');
  }

  const bannedPhrases = [
    'cam kết 100%',
    'chữa bách bệnh',
    'giảm cân thần tốc',
    'làm giàu không khó',
    'click ngay nhận tiền',
    'miễn phí hoàn toàn 100%',
  ];
  const lower = combined.toLowerCase();
  for (const phrase of bannedPhrases) {
    if (lower.includes(phrase)) {
      score -= 22;
      flags.push(`Chứa cụm từ nhạy cảm chính sách quảng cáo: "${phrase}".`);
    }
  }

  const upperChars = (combined.match(/[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯ]/g) || []).length;
  const letterChars = (combined.match(/[A-Za-zÀ-ỹ]/g) || []).length;
  if (letterChars > 40 && upperChars / letterChars > 0.45) {
    score -= 14;
    flags.push('Tỷ lệ chữ IN HOA cao, dễ bị thuật toán Facebook/TikTok giảm hiển thị.');
  }

  const exclamationCount = (combined.match(/!/g) || []).length;
  if (exclamationCount > 6) {
    score -= 8;
    flags.push('Quá nhiều dấu chấm than (!), nên tiết chế để giữ chất giọng sang trọng ROAR.');
  }

  const hashtagCount = (combined.match(/#/g) || []).length;
  if (hashtagCount > 12) {
    score -= 7;
    flags.push('Nên giữ từ 4–8 hashtag liên quan để tránh bị đánh dấu spam.');
  }

  if (lower.includes('roar') || lower.includes('cà phê') || lower.includes('coffee') || lower.includes('robusta') || lower.includes('arabica')) {
    score = Math.min(100, score + 3);
  }

  const clamped = Math.max(20, Math.min(100, score));
  return {
    score: clamped,
    passed: clamped >= 70,
    flags: flags.length > 0 ? flags : ['Đạt chuẩn an toàn chính sách nền tảng & tông giọng ROAR COFFEE®.'],
  };
}

export function validatePublicHttpsUrlSyntax(rawUrl: string): { ok: true; normalizedUrl: string } | { ok: false; error: string } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Chưa nhập địa chỉ HTTPS Webhook.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'URL Webhook không đúng định dạng.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Webhook bắt buộc sử dụng giao thức HTTPS.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URL Webhook không được chứa thông tin đăng nhập.' };
  }
  if (parsed.port && parsed.port !== '443') {
    return { ok: false, error: 'Webhook chỉ cho phép cổng HTTPS tiêu chuẩn (443).' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes('.')) {
    return { ok: false, error: 'Tên miền Webhook phải là tên miền công khai hợp lệ.' };
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.lan') ||
    host === 'metadata.google.internal'
  ) {
    return { ok: false, error: 'Không cho phép gọi Webhook tới địa chỉ nội bộ hoặc localhost.' };
  }
  if (isPrivateOrReservedIp(host)) {
    return { ok: false, error: 'Không cho phép gọi Webhook tới dải IP nội bộ hoặc bảo lưu.' };
  }
  return { ok: true, normalizedUrl: parsed.toString() };
}

export function isPrivateOrReservedIp(ipOrHost: string): boolean {
  const clean = ipOrHost.replace(/^\[|\]$/g, '').toLowerCase();
  if (clean === '::1' || clean === '::' || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) {
    return true;
  }
  if (clean.startsWith('::ffff:')) {
    return isPrivateOrReservedIp(clean.slice(7));
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(clean);
  if (!ipv4Match) return false;
  const [a, b, c, d] = [Number(ipv4Match[1]), Number(ipv4Match[2]), Number(ipv4Match[3]), Number(ipv4Match[4])];
  if ([a, b, c, d].some((n) => n < 0 || n > 255)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

export function buildFallbackRoarSocialContent(input: {
  mode: SocialFlowAiMode;
  topic: string;
  objective: string;
  productName?: string;
  productPrice?: string;
  promoCode?: string;
  articleTitle?: string;
}): SocialFlowAiResponse {
  const topic = (input.topic || 'Khơi bản lĩnh buổi sáng cùng ROAR COFFEE®').trim();
  const objective = (input.objective || 'Tăng nhận diện & chuyển đổi đơn hàng').trim();
  const product = (input.productName || 'ROAR Robusta Honey Buôn Ma Thuột').trim();
  const priceText = input.productPrice ? ` (${input.productPrice})` : '';
  const promo = (input.promoCode || 'ROAR15').trim().toUpperCase();
  const articleRef = input.articleTitle ? `\nĐọc thêm cẩm nang: "${input.articleTitle}" tại ROAR Journal.` : '';

  if (input.mode === 'hooks') {
    const hooks: SocialFlowAiHookItem[] = [
      {
        id: 'hook-1',
        angle: 'Tò mò hương vị',
        hookText: `90% người uống cà phê mỗi sáng chưa từng nếm vị hậu ngọt mật ong thật sự của ${product}.`,
        score: 94,
        estimatedCtr: '4.8%',
        rationale: 'Đánh vào sự tò mò và định vị chất lượng rang mộc chuẩn vùng nguyên liệu.',
        recommendedPlatform: 'tiktok',
      },
      {
        id: 'hook-2',
        angle: 'Lợi ích trực diện B2B',
        hookText: `Chủ quán muốn giữ chân khách quay lại 4 lần/tuần? Bí quyết nằm ở mẻ rang ổn định từng độ màu của ROAR.`,
        score: 91,
        estimatedCtr: '4.3%',
        rationale: 'Đánh đúng nỗi đau nhất quán chất lượng của chủ quán cà phê & chuỗi F&B.',
        recommendedPlatform: 'facebook_page',
      },
      {
        id: 'hook-3',
        angle: 'Khan hiếm & Ưu đãi',
        hookText: `Mẻ rang mới sáng nay chỉ còn số lượng giới hạn — nhập mã ${promo} để thưởng thức ${product} với ưu đãi riêng.`,
        score: 88,
        estimatedCtr: '3.9%',
        rationale: 'Tạo cảm giác tươi mới của mẻ rang vừa xuất xưởng kết hợp mã giảm giá rõ ràng.',
        recommendedPlatform: 'zalo_oa',
      },
      {
        id: 'hook-4',
        angle: 'Storytelling Tây Nguyên',
        hookText: `Từ trái chín hái tay ở độ cao 1.500m đến khoảnh khắc tỉnh táo sắc nét trên bàn làm việc của bạn.`,
        score: 86,
        estimatedCtr: '3.6%',
        rationale: 'Khơi gợi cảm xúc Farm-to-Cup, phù hợp hình ảnh cinematic trên Instagram.',
        recommendedPlatform: 'instagram',
      },
      {
        id: 'hook-5',
        angle: 'So sánh trực quan',
        hookText: `Đừng uống cà phê chỉ để chống buồn ngủ — hãy chọn ly cà phê giúp bạn giữ nhịp bản lĩnh suốt cả ngày dài.`,
        score: 84,
        estimatedCtr: '3.4%',
        rationale: 'Đồng bộ trực tiếp với tuyên ngôn thương hiệu "Khơi bản lĩnh. Đậm chất riêng."',
        recommendedPlatform: 'threads',
      },
    ];
    return {
      mode: 'hooks',
      provider: 'roar_fallback',
      model: 'roar-brand-engine-v1.1',
      hooks,
    };
  }

  if (input.mode === 'teleprompter') {
    const sections = [
      {
        timecode: '00:00 – 00:04',
        label: 'HOOK MỞ MÀN',
        cue: '[Cận cảnh dòng espresso / nước phin chảy sánh mịn]',
        line: `Bạn đã bao giờ thắc mắc vì sao cùng là cà phê rang mộc nhưng ly ${product} lại thơm sâu và hậu ngọt sạch đến vậy?`,
      },
      {
        timecode: '00:04 – 00:15',
        label: 'CÂU CHUYỆN MẺ RANG',
        cue: '[Chuyển cảnh hạt cà phê chín mọng & máy rang ROAR]',
        line: `Chủ đề hôm nay: ${topic}. Tại ROAR COFFEE®, mỗi mẻ rang đều được tuyển chọn hạt chín đều từ Tây Nguyên và kiểm soát nhiệt độ theo biểu đồ riêng để giữ trọn hương cacao, hạt dẻ và hậu ngọt tự nhiên.`,
      },
      {
        timecode: '00:15 – 00:30',
        label: 'TRẢI NGHIỆM & GIÁ TRỊ',
        cue: '[Barista rót ra ly, nâng ly thưởng thức]',
        line: `Dù bạn pha phin truyền thống, pha máy espresso hay tìm nguồn hạt rang ổn định cho quán, ${product}${priceText} luôn mang lại vị đậm bản lĩnh mà không gắt khét.${articleRef}`,
      },
      {
        timecode: '00:30 – 00:42',
        label: 'KÊU GỌI HÀNH ĐỘNG',
        cue: '[Hiển thị mã voucher & QR đặt hàng ROAR]',
        line: `Đừng bỏ lỡ ưu đãi dành riêng hôm nay: nhập ngay mã ${promo} tại website ROAR COFFEE® hoặc nhắn tin trực tiếp để nhận bộ mẫu thử rang mới nhất. Khơi bản lĩnh — Đậm chất riêng!`,
      },
    ];
    const fullScript = sections.map((s) => `[${s.timecode} · ${s.label}]\n${s.cue}\n${s.line}`).join('\n\n');
    return {
      mode: 'teleprompter',
      provider: 'roar_fallback',
      model: 'roar-brand-engine-v1.1',
      teleprompter: {
        title: `Kịch bản Reels/TikTok: ${topic}`,
        durationSec: 42,
        targetPlatform: 'tiktok',
        sections,
        fullScript,
        caption: `${topic} cùng ${product}. Nhập mã ${promo} nhận ưu đãi mẻ rang mới ngay hôm nay!`,
        hashtags: `#ROARCoffee #KhoiBanLinh #CaPheRangMoc #${promo} #TikTokCoffee`,
      },
    };
  }

  const fbContent = `🔥 ${topic}\n\nKhởi đầu ngày mới đúng chất cùng ${product}${priceText} — tuyển chọn 100% hạt chín cây từ nông trại Tây Nguyên, rang mộc chuẩn hồ sơ nhiệt ROAR để giữ trọn lớp crema dày và hậu ngọt sâu lắng.\n\n🎯 Mục tiêu chiến dịch: ${objective}\n🎁 Ưu đãi độc quyền: Nhập mã ${promo} khi đặt hàng trực tiếp hoặc nhắn tin để nhận bảng giá sỉ/mẫu thử cho quán.${articleRef}\n\n👉 Bình luận "ROAR" hoặc bấm đặt ngay hôm nay để nhận mẻ rang mới xuất xưởng!`;
  const tiktokContent = `POV: Bạn vừa mở túi ${product} mới rang sáng nay — mùi cacao & caramel bùng nổ cả căn phòng ☕✨\n\n${topic}! Ai thích gu đậm bản lĩnh nhưng hậu sạch, không đắng gắt thì lưu ngay mã ${promo} đặt thử nhé.\n\nComment "GU ROAR" để tụi mình gợi ý cỡ xay chuẩn phin hoặc máy espresso!`;
  const igContent = `Khơi bản lĩnh. Đậm chất riêng. 🌿☕\n\n${topic} — ${product}${priceText} mang đến trải nghiệm hương vị tinh gọn, cân bằng giữa body dày dặn và dư vị ngọt thanh kéo dài.\n\nNhập mã ${promo} tại link bio để nhận ưu đãi mẻ rang tuần này.${articleRef}`;
  const zaloContent = `[ROAR COFFEE® · THÔNG BÁO MẺ RANG MỚI]\nKính chào Quý khách hàng & Đối tác,\n\n${topic} đã chính thức mở bán dòng ${product}${priceText}.\n• Mục tiêu: ${objective}\n• Mã ưu đãi thành viên Zalo OA: ${promo}\n• Hỗ trợ gửi mẫu thử B2B & tư vấn công thức pha chế miễn phí.\n\nNhắn tin "DAT HANG" hoặc nhấn nút bên dưới để ROAR phục vụ ngay!`;

  const campaignPosts: SocialFlowAiCampaignItem[] = [
    {
      platform: 'facebook_page',
      platformLabel: 'Facebook Page',
      title: `[FB] ${topic} · ${product}`,
      content: fbContent,
      hashtags: `#ROARCoffee #KhoiBanLinh #CaPheVietnam #${promo} #SpecialtyCoffee`,
      cta: `Đặt ngay với mã ${promo}`,
      bestTime: '08:30 hoặc 20:00',
      safetyScore: evaluateSocialFlowSafetyScore(fbContent, topic).score,
    },
    {
      platform: 'tiktok',
      platformLabel: 'TikTok',
      title: `[TikTok] ${topic} · Mẻ rang mới`,
      content: tiktokContent,
      hashtags: `#ROARCoffee #CaPheRangMoc #CoffeeTokVN #${promo} #BaristaVN`,
      cta: `Bấm giỏ hàng & dùng mã ${promo}`,
      bestTime: '11:45 hoặc 19:30',
      safetyScore: evaluateSocialFlowSafetyScore(tiktokContent, topic).score,
    },
    {
      platform: 'instagram',
      platformLabel: 'Instagram',
      title: `[IG] ${topic} · Farm to Cup`,
      content: igContent,
      hashtags: `#ROARCoffee #VietnameseCoffee #FarmToCup #CoffeeAesthetic #${promo}`,
      cta: `Khám phá tại Link Bio · Mã ${promo}`,
      bestTime: '09:00 hoặc 20:30',
      safetyScore: evaluateSocialFlowSafetyScore(igContent, topic).score,
    },
    {
      platform: 'zalo_oa',
      platformLabel: 'Zalo OA',
      title: `[Zalo OA] Ưu đãi ${promo} · ${product}`,
      content: zaloContent,
      hashtags: `#ROARZaloOA #${promo}`,
      cta: `Nhận ưu đãi ${promo} ngay`,
      bestTime: '08:00 hoặc 15:00',
      safetyScore: evaluateSocialFlowSafetyScore(zaloContent, topic).score,
    },
  ];

  return {
    mode: 'campaign',
    provider: 'roar_fallback',
    model: 'roar-brand-engine-v1.1',
    campaignPosts,
  };
}

export function createInitialSocialFlowSeed() {
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const next3Days = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);

  const channels: SocialFlowChannel[] = [
    {
      id: 1,
      name: 'ROAR COFFEE® Official Vietnam',
      platform: 'facebook_page',
      handle: '@roarcoffee.vn',
      followers: 48600,
      daily_reach: 19400,
      engagement_rate: 5.4,
      status: 'active',
      cross_share: 1,
      auto_seeding: 1,
      webhook_url: '',
      last_webhook_status: 'Chưa cấu hình',
      last_webhook_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 2,
      name: 'ROAR Roastery Lab',
      platform: 'tiktok',
      handle: '@roar.roastery',
      followers: 62300,
      daily_reach: 34200,
      engagement_rate: 8.2,
      status: 'active',
      cross_share: 1,
      auto_seeding: 1,
      webhook_url: '',
      last_webhook_status: 'Chưa cấu hình',
      last_webhook_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 3,
      name: 'ROAR Visual Journal',
      platform: 'instagram',
      handle: '@roarcoffee.official',
      followers: 27800,
      daily_reach: 12100,
      engagement_rate: 4.9,
      status: 'active',
      cross_share: 1,
      auto_seeding: 0,
      webhook_url: '',
      last_webhook_status: 'Chưa cấu hình',
      last_webhook_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 4,
      name: 'ROAR COFFEE® Zalo OA B2B & Member',
      platform: 'zalo_oa',
      handle: 'oa.zalo.me/roarcoffee',
      followers: 18900,
      daily_reach: 9600,
      engagement_rate: 11.4,
      status: 'active',
      cross_share: 0,
      auto_seeding: 1,
      webhook_url: '',
      last_webhook_status: 'Chưa cấu hình',
      last_webhook_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 5,
      name: 'Cộng Đồng Chủ Quán & Barista ROAR',
      platform: 'facebook_group',
      handle: 'fb.com/groups/roarbarista',
      followers: 14200,
      daily_reach: 7800,
      engagement_rate: 7.1,
      status: 'warmup',
      cross_share: 1,
      auto_seeding: 1,
      webhook_url: '',
      last_webhook_status: 'Chưa cấu hình',
      last_webhook_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  const posts: SocialFlowPost[] = [
    {
      id: 1,
      channel_id: 1,
      platform: 'facebook_page',
      title: 'Mẻ rang Robusta Honey S18 tuần mới — Hậu ngọt mật ong Tây Nguyên',
      content:
        'Mẻ rang ROAR Robusta Honey S18 sáng nay vừa xuất xưởng từ xưởng rang Buôn Ma Thuột. Body dày, thơm nốt cacao rang và hậu ngọt dịu sạch cổ. Nhập mã ROAR15 để nhận ưu đãi thành viên và miễn phí tư vấn cỡ xay cho quán.',
      hashtags: '#ROARCoffee #RobustaHoney #CaPheRangMoc #ROAR15',
      cta_text: 'Đặt mẻ rang mới ngay',
      status: 'published',
      scheduled_at: `${today}T08:30`,
      published_at: nowIso,
      product_id: null,
      product_name: 'ROAR Robusta Honey Buôn Ma Thuột',
      promo_code: 'ROAR15',
      article_slug: '',
      safety_score: 97,
      safety_notes: 'Đạt chuẩn an toàn chính sách nền tảng & tông giọng ROAR COFFEE®.',
      webhook_delivery_status: 'local_only',
      estimated_reach: 14800,
      created_by: 'admin@roarcoffee.vn',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 2,
      channel_id: 2,
      platform: 'tiktok',
      title: 'POV 30 giây pha Espresso chuẩn crema dày bằng ROAR Signature Blend',
      content:
        'Test trực tiếp độ ổn định crema của ROAR Signature Espresso Blend 70/30 trên máy 2 group. Tỷ lệ 18g in – 38g out trong 27 giây, ngọt sô-cô-la đen rõ rệt ngay cả khi pha sữa đá!',
      hashtags: '#ROARCoffee #EspressoVN #BaristaLife #CoffeeTokVN',
      cta_text: 'Nhắn nhận bộ mẫu thử B2B',
      status: 'scheduled',
      scheduled_at: `${tomorrow}T19:30`,
      published_at: null,
      product_id: null,
      product_name: 'ROAR Signature Espresso Blend',
      promo_code: 'ROARB2B',
      article_slug: '',
      safety_score: 96,
      safety_notes: 'Đạt chuẩn an toàn chính sách nền tảng & tông giọng ROAR COFFEE®.',
      webhook_delivery_status: 'pending',
      estimated_reach: 26500,
      created_by: 'admin@roarcoffee.vn',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 3,
      channel_id: 4,
      platform: 'zalo_oa',
      title: 'Thông báo mở đặt trước Fine Arabica Cầu Đất vụ mùa mới',
      content:
        'Kính gửi Quý khách hàng thành viên ROAR: Lô Fine Arabica Cầu Đất độ cao 1.550m sơ chế Washed đã có mặt. Hương hoa trắng, cam chanh thanh mát. Dùng mã ROAR15 trong tuần này để nhận ưu đãi riêng.',
      hashtags: '#ROARCoffee #ArabicaCauDat #ZaloOA',
      cta_text: 'Giữ suất lô rang mới',
      status: 'pending_approval',
      scheduled_at: `${next3Days}T09:00`,
      published_at: null,
      product_id: null,
      product_name: 'ROAR Fine Arabica Cầu Đất',
      promo_code: 'ROAR15',
      article_slug: '',
      safety_score: 98,
      safety_notes: 'Đạt chuẩn an toàn chính sách nền tảng & tông giọng ROAR COFFEE®.',
      webhook_delivery_status: 'pending',
      estimated_reach: 8900,
      created_by: 'admin@roarcoffee.vn',
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 4,
      channel_id: 3,
      platform: 'instagram',
      title: 'Bộ quà tặng doanh nghiệp ROAR Heritage Box — Thiết kế khắc logo riêng',
      content:
        'Món quà tri ân đối tác tinh tế: Hộp quà ROAR Heritage kết hợp Phin Giấy Đặc Sản & Arabica Cầu Đất. Hỗ trợ in thiệp thương hiệu và xuất hóa đơn VAT nhanh cho doanh nghiệp.',
      hashtags: '#ROARGift #QuaTangDoanhNghiep #ROARCoffee',
      cta_text: 'Nhận Catalogue Quà Tặng B2B',
      status: 'draft',
      scheduled_at: `${next3Days}T20:00`,
      published_at: null,
      product_id: null,
      product_name: 'ROAR Phin Giấy Đặc Sản',
      promo_code: 'ROARGIFT',
      article_slug: '',
      safety_score: 95,
      safety_notes: 'Đạt chuẩn an toàn chính sách nền tảng & tông giọng ROAR COFFEE®.',
      webhook_delivery_status: 'pending',
      estimated_reach: 10400,
      created_by: 'admin@roarcoffee.vn',
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  const inbox: SocialFlowInboxItem[] = [
    {
      id: 1,
      channel_id: 1,
      platform: 'facebook_page',
      sender_name: 'Nguyễn Minh Quân',
      sender_handle: 'fb.com/minhquan.coffee',
      sender_phone: '0908456789',
      sender_email: 'quan.nguyen@saigonroast.vn',
      company_name: 'Chuỗi 4 Quán Mộc Coffee Sài Gòn',
      message:
        'Chào ROAR, bên mình đang vận hành 4 quán ở TP.HCM, sản lượng khoảng 180kg/tháng dòng Espresso Robusta Honey + Arabica. Gửi giúp báo giá sỉ B2B và lịch gửi mẫu thử tuần này nhé!',
      intent_tag: 'Báo giá sỉ B2B (180kg/tháng)',
      is_hot_lead: 1,
      lead_score: 96,
      status: 'unread',
      reply_text: '',
      replied_at: null,
      converted_inquiry_id: null,
      created_at: nowIso,
    },
    {
      id: 2,
      channel_id: 4,
      platform: 'zalo_oa',
      sender_name: 'Trần Thảo Vy',
      sender_handle: 'Zalo · Thảo Vy HR',
      sender_phone: '0932112233',
      sender_email: 'vy.tran@nexustech.vn',
      company_name: 'Công ty Công nghệ NexusTech',
      message:
        'Bên mình cần đặt 250 set quà tặng Phin Giấy + Cà phê hạt khắc logo công ty dịp cuối quý. ROAR hỗ trợ thiết kế hộp và xuất hóa đơn VAT không?',
      intent_tag: 'Quà tặng doanh nghiệp (250 set)',
      is_hot_lead: 1,
      lead_score: 92,
      status: 'unread',
      reply_text: '',
      replied_at: null,
      converted_inquiry_id: null,
      created_at: nowIso,
    },
    {
      id: 3,
      channel_id: 2,
      platform: 'tiktok',
      sender_name: 'Hoàng Nam Barista',
      sender_handle: '@hoangnam.brew',
      sender_phone: '0977889900',
      sender_email: 'nam.barista@gmail.com',
      company_name: 'Tiệm Cà Phê Góc Phố Đà Nẵng',
      message:
        'Video test crema cuốn quá shop ơi! Cho mình hỏi dòng Signature Blend 70/30 có nhận rang riêng mức Medium-Dark cho quán ở Đà Nẵng không?',
      intent_tag: 'OEM / Rang gia công quán',
      is_hot_lead: 1,
      lead_score: 87,
      status: 'unread',
      reply_text: '',
      replied_at: null,
      converted_inquiry_id: null,
      created_at: nowIso,
    },
    {
      id: 4,
      channel_id: 3,
      platform: 'instagram',
      sender_name: 'Lê Gia Hân',
      sender_handle: '@giahan.daily',
      sender_phone: '',
      sender_email: '',
      company_name: '',
      message: 'Mình đặt túi Arabica Cầu Đất xay sẵn pha Pour Over V60 thì chọn cỡ xay nào trên web vậy ROAR?',
      intent_tag: 'Tư vấn bán lẻ',
      is_hot_lead: 0,
      lead_score: 64,
      status: 'replied',
      reply_text: 'Chào Gia Hân, bạn chọn mức "Xay vừa (Pour Over / V60)" ngay tại trang sản phẩm, ROAR sẽ xay mới ngay trước khi đóng gói ạ!',
      replied_at: nowIso,
      converted_inquiry_id: null,
      created_at: nowIso,
    },
  ];

  const automations: SocialFlowAutomation[] = [
    {
      id: 1,
      rule_key: 'cross_share_multi_channel',
      name: 'Auto Cross-Share Đa Kênh ROAR',
      description: 'Tự động nhân bản bài đã xuất bản từ Facebook Page sang Zalo OA & Facebook Group kèm định dạng phù hợp.',
      trigger_type: 'on_post_published',
      action_summary: 'Đẩy bản sao tối ưu sang các kênh bật Cross-Share & gửi Webhook Make/n8n',
      enabled: 1,
      run_count: 14,
      last_run_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 2,
      rule_key: 'auto_seeding_first_hour',
      name: 'Auto-Seeding Tương Tác Giờ Vàng',
      description: 'Tự động ghim bình luận chứa mã Voucher & link đặt hàng ROAR sau 3 phút kể từ khi bài lên sóng.',
      trigger_type: 'post_published_plus_3m',
      action_summary: 'Ghim bình luận CTA + Voucher đang chạy & ghi nhận lượt nhấp',
      enabled: 1,
      run_count: 29,
      last_run_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 3,
      rule_key: 'hot_lead_b2b_detector',
      name: 'Phát hiện Hot Lead B2B & Quà Tặng',
      description: 'Tự động gắn nhãn Hot Lead (điểm >= 85) cho tin nhắn có từ khóa "giá sỉ", "mẫu thử", "VAT", "kg/tháng", "OEM".',
      trigger_type: 'on_inbox_received',
      action_summary: 'Chấm điểm Lead + đề xuất chuyển 1 chạm sang bảng Yêu cầu B2B CMS',
      enabled: 1,
      run_count: 42,
      last_run_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 4,
      rule_key: 'safety_guard_prepublish',
      name: 'Kiểm duyệt An toàn Nội dung Trước Xuất bản',
      description: 'Quét tự động từ khóa nhạy cảm, mật độ in hoa và chuẩn giọng văn ROAR trước khi phát Webhook.',
      trigger_type: 'before_post_publish',
      action_summary: 'Chấm điểm an toàn /100 và cảnh báo nếu dưới 70 điểm',
      enabled: 1,
      run_count: 18,
      last_run_at: nowIso,
      updated_at: nowIso,
    },
  ];

  const campaigns: SocialFlowCampaign[] = [
    {
      id: 1,
      code: 'HARVEST_TAY_NGUYEN',
      name: 'Mùa Thu Hoạch Tây Nguyên — Hạt Chín Cây Vụ Mới',
      season_label: 'Mùa Thu Hoạch · Q4–Q1',
      objective: 'Ra mắt lô Robusta Honey & Arabica Cầu Đất vụ mới, đẩy đặt trước bán lẻ & quán',
      description: 'Chuỗi bài kể chuyện Farm-to-Cup từ nông trại Đắk Lắk – Lâm Đồng kèm video rang thử nghiệm và voucher mở bán.',
      recommended_platforms: 'facebook_page,tiktok,instagram,zalo_oa',
      linked_promo_code: 'ROAR15',
      linked_product_name: 'ROAR Robusta Honey Buôn Ma Thuột',
      suggested_copy:
        '🌿 VỤ MÙA MỚI TÂY NGUYÊN CHÍNH THỨC LÊN KỆ!\nNhững mẻ hạt chín đỏ hái chọn lọc tại Buôn Ma Thuột & Cầu Đất đã hoàn tất công đoạn phơi giàn và rang mộc đầu tiên tại xưởng ROAR COFFEE®. Nhập mã ROAR15 để trở thành những người đầu tiên thưởng thức hương vị vụ mới!',
      status: 'ready',
      activations_count: 1,
      last_activated_at: null,
    },
    {
      id: 2,
      code: 'CORPORATE_GIFT_SEASON',
      name: 'Quà Tết & Tri Ân Doanh Nghiệp ROAR Heritage',
      season_label: 'Cao điểm B2B · Quà Tặng',
      objective: 'Thu hút Lead doanh nghiệp đặt từ 50–1.000 hộp quà cà phê khắc logo',
      description: 'Chiến dịch nhắm tới HR, Admin và Chủ doanh nghiệp tìm quà tặng sang trọng có hóa đơn VAT & chiết khấu số lượng.',
      recommended_platforms: 'facebook_page,zalo_oa,instagram',
      linked_promo_code: 'ROARGIFT',
      linked_product_name: 'ROAR Phin Giấy Đặc Sản',
      suggested_copy:
        '🎁 QUÀ TẶNG DOANH NGHIỆP ĐẬM BẢN SẮC VIỆT — ROAR HERITAGE BOX\nGửi trao đối tác & nhân sự hương vị cà phê đặc sản Tây Nguyên trong thiết kế hộp cao cấp, miễn phí khắc logo thương hiệu và hỗ trợ xuất hóa đơn VAT nhanh. Nhắn ngay để nhận bảng chiết khấu B2B lên đến 25%!',
      status: 'ready',
      activations_count: 0,
      last_activated_at: null,
    },
    {
      id: 3,
      code: 'SUMMER_COLD_BREW_PUSH',
      name: 'Chiến Dịch Cold Brew & Sữa Đá Giải Nhiệt Mùa Hè',
      season_label: 'Mùa Hè · Tăng Tần Suất',
      objective: 'Tăng doanh số dòng Arabica & Phin Giấy pha lạnh cho giới văn phòng & quán take-away',
      description: 'Tập trung Reels/TikTok công thức pha Cold Brew 12h đơn giản tại nhà và giải pháp cốt cà phê ổn định cho quán.',
      recommended_platforms: 'tiktok,instagram,facebook_group',
      linked_promo_code: 'ROAR15',
      linked_product_name: 'ROAR Fine Arabica Cầu Đất',
      suggested_copy:
        '🧊 GIẢI NHIỆT BẢN LĨNH VỚI COLD BREW ARABICA CẦU ĐẤT!\nChỉ 3 phút chuẩn bị buổi tối, sáng hôm sau bạn đã có bình Cold Brew thanh mát, thơm hương cam chanh & hậu ngọt tự nhiên không cần thêm đường. Dùng mã ROAR15 đặt ngay túi xay chuẩn Cold Brew tại ROAR COFFEE®!',
      status: 'ready',
      activations_count: 0,
      last_activated_at: null,
    },
  ];

  const logs: SocialFlowLog[] = [
    {
      id: 1,
      action: 'INIT_SOCIALFLOW',
      entity_type: 'system',
      entity_id: 'v1.1',
      actor_email: 'system@roarcoffee.vn',
      summary: 'Khởi tạo thành công phân hệ SocialFlow V1.1 đồng bộ Sản phẩm, Voucher & B2B ROAR COFFEE®.',
      status: 'ok',
      created_at: nowIso,
    },
    {
      id: 2,
      action: 'PUBLISH_POST',
      entity_type: 'post',
      entity_id: '1',
      actor_email: 'admin@roarcoffee.vn',
      summary: 'Đã xuất bản bài "Mẻ rang Robusta Honey S18 tuần mới" (Điểm an toàn: 97/100).',
      status: 'ok',
      created_at: nowIso,
    },
    {
      id: 3,
      action: 'HOT_LEAD_DETECTED',
      entity_type: 'inbox',
      entity_id: '1',
      actor_email: 'automation@roarcoffee.vn',
      summary: 'Phát hiện Hot Lead B2B (96 điểm) từ Chuỗi 4 Quán Mộc Coffee Sài Gòn — nhu cầu 180kg/tháng.',
      status: 'ok',
      created_at: nowIso,
    },
  ];

  return { channels, posts, inbox, automations, campaigns, logs };
}

export function buildSocialFlowOverviewCharts(channels: SocialFlowChannel[], posts: SocialFlowPost[], inbox: SocialFlowInboxItem[]) {
  const totalReachBase = Math.max(12000, channels.reduce((acc, c) => acc + Number(c.daily_reach || 0), 0));
  const avgEng =
    channels.length > 0
      ? Number((channels.reduce((acc, c) => acc + Number(c.engagement_rate || 0), 0) / channels.length).toFixed(1))
      : 5.5;
  const hotLeadBase = Math.max(2, inbox.filter((i) => Number(i.is_hot_lead) === 1).length);
  const multipliers = [0.76, 0.82, 0.88, 0.85, 0.94, 1.03, 1.08];
  const dayLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

  const growthSeries = dayLabels.map((day, idx) => {
    const reach = Math.round(totalReachBase * multipliers[idx]);
    const engagement = Math.round(reach * (avgEng / 100));
    const leads = Math.max(1, Math.round(hotLeadBase * (0.6 + idx * 0.12)));
    return { day, reach, engagement, leads };
  });

  const platformBreakdown = channels.map((c) => ({
    platform: getPlatformMeta(c.platform).shortLabel,
    followers: Number(c.followers || 0),
    reach: Number(c.daily_reach || 0),
    engagementRate: Number(c.engagement_rate || 0),
  }));

  const kpis = {
    totalFollowers: channels.reduce((acc, c) => acc + Number(c.followers || 0), 0),
    dailyReach: channels.reduce((acc, c) => acc + Number(c.daily_reach || 0), 0),
    pendingPosts: posts.filter((p) => p.status === 'pending_approval').length,
    publishedPosts: posts.filter((p) => p.status === 'published').length,
    scheduledPosts: posts.filter((p) => p.status === 'scheduled').length,
    hotLeads: inbox.filter((i) => Number(i.is_hot_lead) === 1 && i.status !== 'archived').length,
    unreadInbox: inbox.filter((i) => i.status === 'unread').length,
    activeChannels: channels.filter((c) => c.status === 'active').length,
    avgEngagementRate: avgEng,
  };

  return { kpis, charts: { growthSeries, platformBreakdown } };
}
