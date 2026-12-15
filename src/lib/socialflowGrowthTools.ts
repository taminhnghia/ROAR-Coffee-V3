import type { SocialFlowPlatform, SocialFlowPost } from './socialflowShared';

// ============================================================================
// 1. PRE-PUBLISH VIRAL & ANTI-SPAM AUDIT ENGINE + 1-CLICK AUTO-FIX
// ============================================================================
export interface PrePublishCriterion {
  id: 'hook' | 'shadowban' | 'cta_utm' | 'format';
  label: string;
  score: number; // 0..25
  maxScore: 25;
  status: 'pass' | 'warn' | 'fail';
  note: string;
}

export interface PrePublishAuditReport {
  totalScore: number; // 0..100
  grade: 'A' | 'B' | 'C' | 'D';
  flaggedPhrases: Array<{ phrase: string; replacement: string }>;
  criteria: PrePublishCriterion[];
}

const SHADOWBAN_TRIGGERS: Array<{ pattern: RegExp; label: string; safeReplacement: string }> = [
  { pattern: /cam kết 100%/gi, label: 'cam kết 100%', safeReplacement: 'đảm bảo chất lượng đồng nhất' },
  { pattern: /giảm giá sốc/gi, label: 'giảm giá sốc', safeReplacement: 'ưu đãi riêng tuần này' },
  { pattern: /rẻ nhất thị trường/gi, label: 'rẻ nhất thị trường', safeReplacement: 'tối ưu chi phí giá cốt' },
  { pattern: /miễn phí hoàn toàn/gi, label: 'miễn phí hoàn toàn', safeReplacement: 'hỗ trợ trải nghiệm mẫu thử' },
  { pattern: /mua ngay kẻo hết/gi, label: 'mua ngay kẻo hết', safeReplacement: 'đặt trước mẻ rang mới trong tuần' },
  { pattern: /inbox ngay/gi, label: 'inbox ngay', safeReplacement: 'nhắn tin để nhận thông tin chi tiết' },
  { pattern: /bán phá giá/gi, label: 'bán phá giá', safeReplacement: 'chính sách giá sỉ trực tiếp từ xưởng rang' },
  { pattern: /chữa bách bệnh/gi, label: 'chữa bách bệnh', safeReplacement: 'giúp tỉnh táo và tập trung tự nhiên' },
];

export function buildRoarUtmUrl(params: {
  platform: string;
  campaign?: string;
  promoCode?: string;
  baseUrl?: string;
}): string {
  const base = (params.baseUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn')).replace(/\/$/, '');
  const url = new URL(`${base}/promotions`);
  url.searchParams.set('utm_source', params.platform || 'socialflow');
  url.searchParams.set('utm_medium', 'social');
  if (params.campaign) url.searchParams.set('utm_campaign', params.campaign.slice(0, 40));
  if (params.promoCode) url.searchParams.set('code', params.promoCode.toUpperCase());
  return url.toString();
}

export function runPrePublishViralAudit(input: {
  title: string;
  content: string;
  hashtags?: string;
  cta?: string;
}): PrePublishAuditReport {
  const title = (input.title || '').trim();
  const content = (input.content || '').trim();
  const hashtags = (input.hashtags || '').trim();
  const combined = `${title}\n${content}\n${hashtags}`;

  // 1. Hook (0..25)
  const firstLine = (content.split('\n')[0] || title).trim();
  let hookScore = 14;
  let hookNote = 'Câu mở đầu ổn, có thể thêm con số hoặc câu hỏi gợi tò mò.';
  if (firstLine.length >= 25 && firstLine.length <= 130) hookScore += 5;
  if (/[?]|90%|POV|bí quyết|vì sao|mẻ rang|khơi bản lĩnh|tây nguyên/i.test(firstLine)) {
    hookScore += 6;
    hookNote = 'Hook mở đầu mạnh, đánh trúng tò mò và định vị ROAR COFFEE®.';
  } else if (firstLine.length < 15) {
    hookScore = 8;
    hookNote = 'Câu mở đầu hơi ngắn, nên viết câu dẫn 25–110 ký tự để giữ chân 3 giây đầu.';
  }
  hookScore = Math.min(25, hookScore);

  // 2. Shadowban Guard (0..25)
  const flaggedPhrases: Array<{ phrase: string; replacement: string }> = [];
  for (const trig of SHADOWBAN_TRIGGERS) {
    if (trig.pattern.test(combined)) {
      flaggedPhrases.push({ phrase: trig.label, replacement: trig.safeReplacement });
    }
    trig.pattern.lastIndex = 0;
  }
  const shadowbanScore = Math.max(0, 25 - flaggedPhrases.length * 8);
  const shadowbanNote =
    flaggedPhrases.length === 0
      ? 'Không phát hiện từ khóa nhạy cảm gây bóp tương tác trên Facebook / TikTok.'
      : `Phát hiện ${flaggedPhrases.length} cụm từ dễ bị giảm hiển thị: ${flaggedPhrases.map((f) => f.phrase).join(', ')}.`;

  // 3. CTA & UTM Link (0..25)
  let ctaScore = 10;
  const hasCta = Boolean(input.cta?.trim()) || /nhắn tin|đặt ngay|bình luận|nhập mã|mẫu thử|link|roarcoffee/i.test(combined);
  const hasUtmOrCode = /utm_source=|roarcoffee|mã\s+[A-Z0-9]{4,}/i.test(combined);
  if (hasCta) ctaScore += 8;
  if (hasUtmOrCode) ctaScore += 7;
  const ctaNote =
    ctaScore >= 22
      ? 'CTA rõ ràng kèm mã ưu đãi / đường dẫn đo lường UTM.'
      : 'Nên bổ sung lời kêu gọi hành động (CTA) rõ và gắn link UTM theo dõi chuyển đổi.';

  // 4. Format & Readability (0..25)
  let formatScore = 14;
  const paragraphs = content.split(/\n+/).filter((p) => p.trim().length > 0).length;
  const hashCount = (combined.match(/#/g) || []).length;
  if (paragraphs >= 2) formatScore += 5;
  if (hashCount >= 3 && hashCount <= 8) formatScore += 6;
  else if (hashCount > 10) formatScore -= 5;
  formatScore = Math.max(5, Math.min(25, formatScore));
  const formatNote =
    formatScore >= 22
      ? 'Bố cục chia đoạn dễ đọc lướt trên di động, số lượng hashtag tối ưu (3–8).'
      : 'Nên chia nội dung thành 2–3 đoạn ngắn và giữ khoảng 4–6 hashtag thương hiệu.';

  const criteria: PrePublishCriterion[] = [
    { id: 'hook', label: 'Hook mở bài', score: hookScore, maxScore: 25, status: hookScore >= 20 ? 'pass' : hookScore >= 14 ? 'warn' : 'fail', note: hookNote },
    { id: 'shadowban', label: 'Chống bóp tương tác', score: shadowbanScore, maxScore: 25, status: shadowbanScore >= 22 ? 'pass' : shadowbanScore >= 14 ? 'warn' : 'fail', note: shadowbanNote },
    { id: 'cta_utm', label: 'CTA & UTM Tracking', score: ctaScore, maxScore: 25, status: ctaScore >= 20 ? 'pass' : ctaScore >= 15 ? 'warn' : 'fail', note: ctaNote },
    { id: 'format', label: 'Bố cục & Hashtag', score: formatScore, maxScore: 25, status: formatScore >= 20 ? 'pass' : formatScore >= 14 ? 'warn' : 'fail', note: formatNote },
  ];

  const totalScore = criteria.reduce((sum, c) => sum + c.score, 0);
  const grade: PrePublishAuditReport['grade'] =
    totalScore >= 85 ? 'A' : totalScore >= 72 ? 'B' : totalScore >= 55 ? 'C' : 'D';

  return { totalScore, grade, flaggedPhrases, criteria };
}

export function autoFixPostWithUtm(input: {
  title: string;
  content: string;
  hashtags: string;
  platform: SocialFlowPlatform;
  promoCode?: string;
}): { title: string; content: string; hashtags: string; fixedCount: number } {
  let title = input.title;
  let content = input.content;
  let hashtags = input.hashtags;
  let fixedCount = 0;

  for (const trig of SHADOWBAN_TRIGGERS) {
    if (trig.pattern.test(title)) {
      title = title.replace(trig.pattern, trig.safeReplacement);
      fixedCount += 1;
    }
    trig.pattern.lastIndex = 0;
    if (trig.pattern.test(content)) {
      content = content.replace(trig.pattern, trig.safeReplacement);
      fixedCount += 1;
    }
    trig.pattern.lastIndex = 0;
  }

  if (!/utm_source=/i.test(content)) {
    const utmUrl = buildRoarUtmUrl({
      platform: input.platform,
      campaign: 'roar_socialflow',
      promoCode: input.promoCode || 'ROAR15',
    });
    content = `${content.trim()}\n\n👉 Đặt mẻ rang mới / nhận mẫu thử B2B tại: ${utmUrl}`;
    fixedCount += 1;
  }

  if (!hashtags.trim() || (hashtags.match(/#/g) || []).length < 3) {
    const codeTag = input.promoCode ? ` #${input.promoCode.toUpperCase()}` : '';
    hashtags = `#ROARCoffee #KhoiBanLinh #CaPheRangMoc #SpecialtyCoffeeVN${codeTag}`;
    fixedCount += 1;
  }

  return { title, content, hashtags, fixedCount };
}

// ============================================================================
// 2. EVERGREEN AUTO-RECYCLE ENGINE
// ============================================================================
export type EvergreenAngle = 'owner_insight' | 'behind_scenes' | 'community_debate';

export const EVERGREEN_ANGLE_META: Record<
  EvergreenAngle,
  { label: string; prefix: string; hook: string; cta: string }
> = {
  owner_insight: {
    label: 'Góc nhìn thực chiến Chủ quán',
    prefix: '[Góc nhìn thực chiến]',
    hook: 'Nhiều anh em chủ quán hỏi lại chủ đề này sau 30 ngày áp dụng, ROAR tóm gọn lại 3 điểm thực chiến nhất để lưu dùng ngay:',
    cta: '👉 Chủ quán cần bảng tính định lượng & báo giá sỉ mới nhất để lại dấu chấm (.) hoặc nhắn trực tiếp cho ROAR nhé!',
  },
  behind_scenes: {
    label: 'Hậu trường Xưởng rang ROAR',
    prefix: '[Hậu trường xưởng rang]',
    hook: 'Ít ai để ý khâu kiểm soát nhiệt độ rang và chọn hạt chín cây này lại quyết định tới 70% hậu ngọt ly cà phê mỗi sáng:',
    cta: '👉 Nhắn "MẪU THỬ" để xưởng rang ROAR gửi ngay gói test mới xuất xưởng trong tuần này!',
  },
  community_debate: {
    label: 'Thảo luận Cộng đồng Barista',
    prefix: '[Góc hỏi Barista]',
    hook: 'Nếu chỉ được chọn 1 gu rang chủ lực cho quán suốt mùa này, bạn chọn Robusta Honey hậu ngọt hay Blend 70/30 crema dày?',
    cta: '👉 Bình luận gu cà phê bạn thích nhất bên dưới để nhận ngay mã ưu đãi thử mẻ rang mới!',
  },
};

export function buildRecycledEvergreenDraft(post: SocialFlowPost, angle: EvergreenAngle) {
  const meta = EVERGREEN_ANGLE_META[angle];
  const cleanTitle = post.title.replace(/^\[[^\]]+\]\s*/, '');
  return {
    title: `${meta.prefix} ${cleanTitle}`,
    content: `${meta.hook}\n\n${post.content}\n\n${meta.cta}`,
    hashtags: post.hashtags || '#ROARCoffee #KhoiBanLinh #CaPheRangMoc',
    cta_text: post.cta_text || 'Nhắn nhận mẫu thử / Đặt mẻ rang mới',
    platform: post.platform,
    channel_id: post.channel_id,
    product_name: post.product_name,
    promo_code: post.promo_code,
  };
}

// ============================================================================
// 3. SMART LEAD HUNTER & COMMENT BULK EXTRACTOR
// ============================================================================
export type LeadSegmentId = 'b2b_cafe' | 'office_corp' | 'gift_b2b' | 'barista_ctv';

export interface HuntedLeadCandidate {
  id: string;
  fullName: string;
  companyName: string;
  phone: string;
  email: string;
  city: string;
  interest: string;
  sourceGroup: string;
  segment: LeadSegmentId;
  score: number;
  priority: 'hot' | 'warm' | 'standard';
  suggestedFirstMessage: string;
}

export const LEAD_SEGMENT_CATALOG: Record<
  LeadSegmentId,
  { label: string; description: string; samples: Omit<HuntedLeadCandidate, 'id'>[] }
> = {
  b2b_cafe: {
    label: 'Chủ quán Cà phê & HORECA',
    description: 'Quán máy Espresso, chuỗi take-away và quán pha phin cần nguồn rang ổn định 30–300kg/tháng.',
    samples: [
      {
        fullName: 'Phạm Quốc Bảo',
        companyName: 'Hệ thống 3 quán Bảo Coffee Thủ Đức',
        phone: '0909345612',
        email: 'bao.coffee@gmail.com',
        city: 'TP.HCM',
        interest: 'Cần 120kg/tháng Blend 70/30 Robusta Honey + Arabica, yêu cầu crema dày & mẫu thử',
        sourceGroup: 'Hội Chủ Quán Cà Phê Sài Gòn',
        segment: 'b2b_cafe',
        score: 95,
        priority: 'hot',
        suggestedFirstMessage: 'Chào anh Bảo, bên xưởng rang ROAR COFFEE® có dòng Signature Espresso Blend 70/30 rang mới mỗi tuần, gửi anh bộ mẫu thử 500g test trực tiếp trên máy quán mình nhé!',
      },
      {
        fullName: 'Lê Hoàng Yến',
        companyName: 'Yến Garden Coffee & Tea',
        phone: '0918224466',
        email: 'yen.garden@yahoo.com',
        city: 'Đà Nẵng',
        interest: 'Tìm nguồn Robusta Honey rang mộc pha phin truyền thống không tẩm, sản lượng 60kg/tháng',
        sourceGroup: 'Cộng Đồng F&B Miền Trung',
        segment: 'b2b_cafe',
        score: 89,
        priority: 'hot',
        suggestedFirstMessage: 'Chào chị Yến, ROAR Robusta Honey Buôn Ma Thuột rang mộc 100% hậu ngọt rất hợp gu phin miền Trung. Em gửi chị bảng giá sỉ & lịch gửi mẫu thử tuần này nhé!',
      },
    ],
  },
  office_corp: {
    label: 'Văn phòng & Công ty (Pantry)',
    description: 'HR/Admin đặt cà phê hạt pha máy tự động hoặc Phin Giấy định kỳ hàng tháng có xuất VAT.',
    samples: [
      {
        fullName: 'Đặng Minh Thư',
        companyName: 'Công ty Phần mềm VietCloud',
        phone: '0938771199',
        email: 'thu.hr@vietcloud.vn',
        city: 'Hà Nội',
        interest: 'Đặt định kỳ 25kg Arabica + 15 hộp Phin Giấy/tháng cho pantry 140 nhân sự, cần hóa đơn VAT',
        sourceGroup: 'Cộng Đồng HR & Admin Văn Phòng',
        segment: 'office_corp',
        score: 91,
        priority: 'hot',
        suggestedFirstMessage: 'Chào chị Thư, ROAR COFFEE® có gói Pantry Doanh Nghiệp giao hạt rang mới định kỳ kèm xuất hóa đơn VAT 8%/10% đầy đủ. Em gửi chị báo giá gói 140 nhân sự nhé!',
      },
    ],
  },
  gift_b2b: {
    label: 'Quà Tặng Doanh Nghiệp (ROAR Gift)',
    description: 'Khách hàng đặt 50–1.000 hộp quà cà phê khắc logo tri ân khách hàng & dịp lễ Tết.',
    samples: [
      {
        fullName: 'Trần Hữu Nghĩa',
        companyName: 'Tập đoàn BĐS Hưng Thịnh Land',
        phone: '0983556677',
        email: 'nghia.procurement@htland.vn',
        city: 'TP.HCM',
        interest: 'Cần báo giá 300 hộp quà ROAR Heritage Box in logo riêng & thiệp chúc mừng đối tác',
        sourceGroup: 'Nhóm Thu Mua & Quà Tặng Doanh Nghiệp',
        segment: 'gift_b2b',
        score: 96,
        priority: 'hot',
        suggestedFirstMessage: 'Chào anh Nghĩa, ROAR Heritage Box hỗ trợ khắc logo riêng miễn phí từ 50 hộp, chiết khấu B2B tốt cho mốc 300 hộp và xuất VAT nhanh. Em gửi anh Catalogue mẫu ngay ạ!',
      },
    ],
  },
  barista_ctv: {
    label: 'Barista, Đại lý & CTV Phân phối',
    description: 'Chuyên gia pha chế, chủ tiệm nguyên liệu và CTV bán hàng hưởng hoa hồng F1/F2.',
    samples: [
      {
        fullName: 'Võ Thành Đạt',
        companyName: 'Đạt Barista Supply Cần Thơ',
        phone: '0944668822',
        email: 'dat.barista.ct@gmail.com',
        city: 'Cần Thơ',
        interest: 'Muốn làm đại lý phân phối dòng rang xay, phin giấy & nhân xanh S16/S18 khu vực miền Tây',
        sourceGroup: 'Cộng Đồng Barista Việt Nam',
        segment: 'barista_ctv',
        score: 86,
        priority: 'hot',
        suggestedFirstMessage: 'Chào Đạt, ROAR COFFEE® đang mở rộng đại lý miền Tây với chính sách chiết khấu bậc thang + hỗ trợ Media Kit bán hàng. Mình kết nối trao đổi chính sách đại lý nhé!',
      },
    ],
  },
};

export function extractLeadsFromRawComments(rawText: string, defaultSegment: LeadSegmentId): HuntedLeadCandidate[] {
  const lines = rawText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 6);

  const results: HuntedLeadCandidate[] = [];
  lines.forEach((line, idx) => {
    const phoneMatch = /(0[35789]\d[\s.-]?\d{3}[\s.-]?\d{4})/.exec(line);
    const emailMatch = /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/.exec(line);
    const kgMatch = /(\d+)\s*(kg|hộp|set|túi|thùng)/i.exec(line);
    const colonIdx = line.indexOf(':');
    const inferredName =
      colonIdx > 1 && colonIdx < 36 ? line.slice(0, colonIdx).trim() : `Khách tiềm năng #${idx + 1}`;
    const bodyText = colonIdx > 1 && colonIdx < 36 ? line.slice(colonIdx + 1).trim() : line;

    let score = 58;
    if (phoneMatch) score += 20;
    if (emailMatch) score += 8;
    if (/sỉ|b2b|quán|mẫu thử|vat|oem|báo giá|hộp quà|đại lý|kg/i.test(bodyText)) score += 16;
    if (kgMatch) score += 8;
    score = Math.min(99, score);

    const priority: HuntedLeadCandidate['priority'] = score >= 82 ? 'hot' : score >= 68 ? 'warm' : 'standard';
    results.push({
      id: `ext-${Date.now()}-${idx}`,
      fullName: inferredName,
      companyName: /quán|coffee|công ty|cty|chuỗi/i.test(bodyText) ? inferredName : `Lead Comment (${defaultSegment})`,
      phone: phoneMatch ? phoneMatch[1].replace(/[\s.-]/g, '') : '',
      email: emailMatch ? emailMatch[1].toLowerCase() : '',
      city: /hà nội|hn/i.test(bodyText)
        ? 'Hà Nội'
        : /đà nẵng/i.test(bodyText)
          ? 'Đà Nẵng'
          : /cần thơ/i.test(bodyText)
            ? 'Cần Thơ'
            : 'TP.HCM / Toàn quốc',
      interest: bodyText.slice(0, 180),
      sourceGroup: 'Trích xuất bình luận / Inbox',
      segment: defaultSegment,
      score,
      priority,
      suggestedFirstMessage: `Chào ${inferredName}, ROAR COFFEE® đã nhận được lời nhắn "${bodyText.slice(0, 60)}...". Mình gửi bảng giá sỉ & hỗ trợ gửi mẫu thử rang mới nhất ngay nhé!`,
    });
  });
  return results;
}

// ============================================================================
// 4. MULTI-TOUCH AUTONOMOUS CARE DRIP (SYNCED WITH LIVE ROAR ORDERS)
// ============================================================================
export type CareStageId = 'day1_welcome' | 'day3_taste' | 'day14_reorder' | 'day30_winback';

export interface MultiTouchCareTask {
  id: string;
  stage: CareStageId;
  stageLabel: string;
  customerId?: number | null;
  customerName: string;
  phone: string;
  email: string;
  orderCode: string;
  daysSinceOrder: number;
  reason: string;
  message: string;
}

export function buildMultiTouchCareTasksFromOrders(
  orders: any[],
  comebackVoucherCode = 'ROAR15'
): MultiTouchCareTask[] {
  const now = Date.now();
  const tasks: MultiTouchCareTask[] = [];

  for (const ord of (orders || []).slice(0, 40)) {
    const createdMs = Date.parse(ord.created_at || ord.createdAt || '') || now;
    const days = Math.max(0, Math.floor((now - createdMs) / 86400000));
    const customerName = String(ord.customer_name || ord.recipient_name || ord.user_name || 'Quý khách ROAR');
    const phone = String(ord.customer_phone || ord.phone || '');
    const email = String(ord.customer_email || ord.email || '');
    const orderCode = String(ord.order_code || `#${ord.id}`);

    let stage: CareStageId = 'day1_welcome';
    let stageLabel = 'Ngày 1 · Chào mừng & Hướng dẫn pha';
    let reason = `Đơn ${orderCode} mới tạo (${days} ngày trước) — gửi công thức pha chuẩn gu ROAR.`;
    let message = `Chào ${customerName}, cảm ơn bạn đã chọn ROAR COFFEE® (${orderCode})! Khi nhận hạt rang mới, bạn ủ nước 92°C trong 30 giây đầu để hương cacao & hậu ngọt bật rõ nhất nhé.`;

    if (days >= 30) {
      stage = 'day30_winback';
      stageLabel = 'Ngày 30+ · Kéo quay lại (Win-Back)';
      reason = `Đã ${days} ngày kể từ đơn ${orderCode} — tặng mã ${comebackVoucherCode} kéo đặt lại.`;
      message = `Chào ${customerName}, mẻ rang ROAR COFFEE® tuần này vừa ra lò rất thơm! ROAR gửi tặng riêng bạn mã ${comebackVoucherCode} để tiếp năng lượng cho tháng mới nhé!`;
    } else if (days >= 14) {
      stage = 'day14_reorder';
      stageLabel = 'Ngày 14 · Nhắc đặt mẻ mới';
      reason = `Đơn ${orderCode} đã dùng khoảng ${days} ngày — thời điểm vàng nhắc mua lại.`;
      message = `Chào ${customerName}, túi cà phê đơn ${orderCode} chắc sắp vơi rồi đúng không ạ? Tuần này ROAR có mẻ Robusta Honey & Arabica Cầu Đất mới rang, dùng mã ${comebackVoucherCode} đặt lại siêu tiện nhé!`;
    } else if (days >= 3) {
      stage = 'day3_taste';
      stageLabel = 'Ngày 3 · Hỏi thăm hương vị & Xin Review';
      reason = `Đơn ${orderCode} sau ${days} ngày — hỏi thăm trải nghiệm vị & mời đánh giá 5★.`;
      message = `Chào ${customerName}, bạn đã thử pha cà phê trong đơn ${orderCode} chưa ạ? Nếu cần điều chỉnh cỡ xay hoặc tỷ lệ nước cho đậm hơn, nhắn ROAR tư vấn ngay nhé!`;
    }

    tasks.push({
      id: `care-${ord.id || orderCode}`,
      stage,
      stageLabel,
      customerId: ord.user_id ? Number(ord.user_id) : null,
      customerName,
      phone,
      email,
      orderCode,
      daysSinceOrder: days,
      reason,
      message,
    });
  }

  return tasks;
}

// ============================================================================
// 5. B2B SALES KANBAN STAGES & QUOTATION HELPERS
// ============================================================================
export type B2bKanbanStageId =
  | 'new_lead'
  | 'sample_sent'
  | 'bar_testing'
  | 'pdf_quoted'
  | 'recurring_wholesale';

export const B2B_KANBAN_STAGES: Array<{
  id: B2bKanbanStageId;
  label: string;
  cmsStatus: 'new' | 'reviewing' | 'quoted' | 'closed';
  accentClass: string;
}> = [
  { id: 'new_lead', label: '1. Khách Mới', cmsStatus: 'new', accentClass: 'border-t-slate-400' },
  { id: 'sample_sent', label: '2. Đã Gửi Mẫu Thử', cmsStatus: 'reviewing', accentClass: 'border-t-sky-500' },
  { id: 'bar_testing', label: '3. Đang Test Máy/Quán', cmsStatus: 'reviewing', accentClass: 'border-t-amber-500' },
  { id: 'pdf_quoted', label: '4. Đã Gửi Báo Giá', cmsStatus: 'quoted', accentClass: 'border-t-violet-500' },
  { id: 'recurring_wholesale', label: '5. Khách Sỉ Định Kỳ', cmsStatus: 'closed', accentClass: 'border-t-emerald-600' },
];

export function inferKanbanStageFromInquiry(inq: any): B2bKanbanStageId {
  const notes = String(inq.admin_notes || '');
  const tagMatch = /\[KANBAN:(new_lead|sample_sent|bar_testing|pdf_quoted|recurring_wholesale)\]/.exec(notes);
  if (tagMatch) return tagMatch[1] as B2bKanbanStageId;
  if (inq.status === 'closed') return 'recurring_wholesale';
  if (inq.status === 'quoted') return 'pdf_quoted';
  if (inq.status === 'reviewing') return 'sample_sent';
  return 'new_lead';
}

export function buildZaloB2bQuoteText(params: {
  companyName: string;
  contactName: string;
  priceTier: 'wholesale' | 'retail';
  items: Array<{ name: string; qty: number; unitPrice: number }>;
  includeVat: boolean;
  vatRate: number;
  note: string;
}): string {
  const subtotal = params.items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
  const vatAmount = params.includeVat ? Math.round((subtotal * params.vatRate) / 100) : 0;
  const total = subtotal + vatAmount;

  const lines = [
    `☕ BÁO GIÁ ${params.priceTier === 'wholesale' ? 'SỈ B2B' : 'ƯU ĐÃI'} · ROAR COFFEE®`,
    `Kính gửi: ${params.contactName || 'Quý Đối tác'} — ${params.companyName}`,
    `────────────────────────`,
    ...params.items.map(
      (it, idx) =>
        `${idx + 1}. ${it.name} × ${it.qty} = ${(it.qty * it.unitPrice).toLocaleString('vi-VN')}₫ (${it.unitPrice.toLocaleString('vi-VN')}₫/đv)`
    ),
    `────────────────────────`,
    `• Tạm tính: ${subtotal.toLocaleString('vi-VN')}₫`,
    params.includeVat ? `• Thuế VAT (${params.vatRate}%): ${vatAmount.toLocaleString('vi-VN')}₫` : '• Giá chưa bao gồm VAT',
    `• TỔNG THANH TOÁN: ${total.toLocaleString('vi-VN')}₫`,
    params.note ? `• Ghi chú: ${params.note}` : '',
    `🌿 Hỗ trợ rang mới theo yêu cầu & gửi mẫu thử trực tiếp từ xưởng ROAR COFFEE®. Hotline B2B: b2b@roarcoffee.vn`,
  ].filter(Boolean);

  return lines.join('\n');
}
