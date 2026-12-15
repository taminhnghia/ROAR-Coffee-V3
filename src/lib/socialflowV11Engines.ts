// ============================================================================
// ROAR COFFEE® · SocialFlow V1.1 Core Engines
// Policy Guard Scanner, Voice AI Punctuation & Style Profiles,
// 27-Variant Script Remix Matrix, Series Drama Bible, Viral Hook & Swipe Vault
// ============================================================================

export type PolicySeverity = 'high' | 'medium';

export interface PolicyViolation {
  word: string;
  severity: PolicySeverity;
  platform: 'TikTok' | 'Facebook' | 'TikTok & Facebook' | 'Zalo OA';
  reason: string;
  suggestion: string;
  count: number;
}

export interface PolicyScanResult {
  score: number;
  grade: 'safe' | 'caution' | 'risk';
  violations: PolicyViolation[];
  autoFixedText: string;
}

interface PolicyRule {
  pattern: RegExp;
  label: string;
  severity: PolicySeverity;
  platform: PolicyViolation['platform'];
  reason: string;
  suggestion: string;
  replaceWith: string;
}

export const SOCIAL_POLICY_RULES: PolicyRule[] = [
  {
    pattern: /\b(shopee|lazada|tiki|sendo|zalo|facebook|fb|instagram|ig)\b/gi,
    label: 'Điều hướng nền tảng ngoài (Shopee/Zalo/FB/IG)',
    severity: 'high',
    platform: 'TikTok',
    reason: 'TikTok bóp tương tác mạnh hoặc ẩn video nếu nhắc tên sàn / app ngoài.',
    suggestion: 'Đổi thành "giỏ hàng góc trái", "kênh xanh", "nhắn trực tiếp" hoặc "link hồ sơ".',
    replaceWith: 'giỏ hàng góc trái',
  },
  {
    pattern: /\b(100%|tuyệt đối|chắc chắn khỏi|cam kết 100%|trị dứt điểm|chữa khỏi|thần dược)\b/gi,
    label: 'Cam kết tuyệt đối / Ngôn từ y tế',
    severity: 'high',
    platform: 'TikTok & Facebook',
    reason: 'Vi phạm chính sách quảng cáo quá mức & y tế, rất dễ bị từ chối ads hoặc ăn gậy.',
    suggestion: 'Đổi thành "hỗ trợ", "cảm nhận rõ rệt", "được khách hàng đánh giá cao".',
    replaceWith: 'hỗ trợ trải nghiệm rõ rệt',
  },
  {
    pattern: /\b(giảm cân cấp tốc|giảm mỡ siêu tốc|đánh bay mỡ|gầy nhanh)\b/gi,
    label: 'Cam kết giảm cân / ngoại hình cấp tốc',
    severity: 'high',
    platform: 'TikTok & Facebook',
    reason: 'Thuộc nhóm nội dung nhạy cảm Body Shaming / Thực phẩm chức năng bị quét tự động.',
    suggestion: 'Đổi thành "hỗ trợ tỉnh táo, nhẹ nhàng cho thực đơn ít đường / Eat Clean".',
    replaceWith: 'đồng hành cùng lối sống lành mạnh ít đường',
  },
  {
    pattern: /\b(số điện thoại|sdt|sđt|0\d{9}|0\d{3}[\s.-]\d{3}[\s.-]\d{3})\b/gi,
    label: 'Ghi trực tiếp số điện thoại trên caption',
    severity: 'high',
    platform: 'TikTok',
    reason: 'TikTok coi số điện thoại trong caption/comment là lôi kéo giao dịch ngoài sàn.',
    suggestion: 'Hướng dẫn khách "nhắn trực tiếp" hoặc "nhấp link bio ROAR COFFEE®".',
    replaceWith: 'nhắn trực tiếp qua hồ sơ',
  },
  {
    pattern: /\b(rẻ nhất|rẻ vô địch|giá sốc nhất|chưa từng có|duy nhất hôm nay|sập sàn)\b/gi,
    label: 'So sánh nhất / Phóng đại khuyến mãi',
    severity: 'medium',
    platform: 'TikTok & Facebook',
    reason: 'Dễ bị gắn cờ phóng đại thương mại nếu không có bằng chứng đối chiếu.',
    suggestion: 'Đổi thành "ưu đãi cực hời", "giá tốt trực tiếp từ xưởng rang".',
    replaceWith: 'ưu đãi tốt trực tiếp từ xưởng rang',
  },
  {
    pattern: /\b(hàng nhái|super fake|rep 1:1|hàng tuồn|chính hãng 100%|hàng lậu)\b/gi,
    label: 'Từ khóa bản quyền / Nguồn gốc nhạy cảm',
    severity: 'high',
    platform: 'TikTok & Facebook',
    reason: 'Bộ lọc AI tự động gắn cờ nghi vấn hàng giả/hàng nhái dù bạn đang khẳng định hàng thật.',
    suggestion: 'Đổi thành "rang mộc nguyên bản tại xưởng ROAR COFFEE®", "minh bạch vùng trồng".',
    replaceWith: 'rang mộc nguyên bản tại xưởng',
  },
  {
    pattern: /\b(kiếm tiền nhanh|làm giàu không khó|thu nhập khủng|bao lời|nhân đôi tài khoản)\b/gi,
    label: 'Cam kết lợi nhuận tài chính / B2B quá đà',
    severity: 'high',
    platform: 'TikTok & Facebook',
    reason: 'Chính sách tài chính cấm hứa hẹn lợi nhuận khi tuyển đại lý / mở quán cà phê.',
    suggestion: 'Đổi thành "tối ưu giá vốn nguyên liệu & công thức vận hành chuẩn quán".',
    replaceWith: 'tối ưu giá vốn và chất lượng vận hành quán',
  },
  {
    pattern: /\b(chết tiệt|điên rồi|sốc tận óc|cấm xem|kinh hoàng|lừa đảo)\b/gi,
    label: 'Ngôn từ giật gân / Tiêu cực mạnh',
    severity: 'medium',
    platform: 'TikTok & Facebook',
    reason: 'Giảm điểm phân phối tự nhiên (shadowban nhẹ) trên Newsfeed và For You Page.',
    suggestion: 'Đổi thành "bất ngờ thật sự", "góc nhìn thực tế từ thợ rang".',
    replaceWith: 'bất ngờ thật sự',
  },
  {
    pattern: /\b(inbox ngay|ib ngay|cmt ngay|comment ngay|chia sẻ ngay để nhận)\b/gi,
    label: 'Engagement Bait (Câu tương tác thô)',
    severity: 'medium',
    platform: 'Facebook',
    reason: 'Thuật toán Facebook giảm reach các bài kêu gọi comment/share lặp lại máy móc.',
    suggestion: 'Đặt câu hỏi tự nhiên như "Gu của anh/chị là đậm đắng Robusta hay thơm thanh Arabica?"',
    replaceWith: 'để lại gu vị anh/chị thích bên dưới',
  },
  {
    pattern: /\b(miễn phí hoàn toàn|free 100%|tặng không)\b/gi,
    label: 'Hứa tặng miễn phí không kèm điều kiện',
    severity: 'medium',
    platform: 'Zalo OA',
    reason: 'Zalo OA và Facebook thường từ chối duyệt tin broadcast nếu ghi miễn phí thiếu điều kiện.',
    suggestion: 'Đổi thành "ưu đãi tặng mẫu thử cho đơn đăng ký hợp lệ".',
    replaceWith: 'tặng mẫu thử trải nghiệm theo chương trình',
  },
];

export function scanSocialPolicyCompliance(rawText: string): PolicyScanResult {
  const text = rawText.trim();
  if (!text) {
    return { score: 100, grade: 'safe', violations: [], autoFixedText: '' };
  }

  const violations: PolicyViolation[] = [];
  let penalty = 0;
  let fixed = text;

  for (const rule of SOCIAL_POLICY_RULES) {
    const matches = text.match(rule.pattern);
    if (matches && matches.length > 0) {
      const uniqueMatches = Array.from(new Set(matches.map((m) => m.trim())));
      violations.push({
        word: uniqueMatches.slice(0, 3).join(', '),
        severity: rule.severity,
        platform: rule.platform,
        reason: rule.reason,
        suggestion: rule.suggestion,
        count: matches.length,
      });
      penalty += rule.severity === 'high' ? 18 : 9;
      fixed = fixed.replace(rule.pattern, rule.replaceWith);
    }
  }

  // Extra check: excessive ALL CAPS shouting (> 35% uppercase letters in long text)
  const letters = text.match(/[A-Za-zÀ-ỹ]/g) || [];
  const uppers = text.match(/[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ]/g) || [];
  if (letters.length > 40 && uppers.length / letters.length > 0.35) {
    violations.push({
      word: 'VIẾT HOA QUÁ NHIỀU',
      severity: 'medium',
      platform: 'TikTok & Facebook',
      reason: 'Viết hoa toàn bộ câu làm giảm độ tin cậy và bị thuật toán đánh dấu spam quảng cáo.',
      suggestion: 'Chỉ viết hoa tên thương hiệu ROAR COFFEE® và tiêu đề chính.',
      count: 1,
    });
    penalty += 8;
  }

  // Extra check: too many hashtags (> 10)
  const hashtags = text.match(/#[\wÀ-ỹ]+/g) || [];
  if (hashtags.length > 10) {
    violations.push({
      word: `${hashtags.length} hashtags`,
      severity: 'medium',
      platform: 'TikTok & Facebook',
      reason: 'Nhồi trên 10 hashtag dễ bị loãng tệp phân phối và giảm tỷ lệ hiển thị.',
      suggestion: 'Giữ tối ưu 4–6 hashtag đúng ngách (#ROARCoffee #CaPheRangMoc #SpecialityVN).',
      count: hashtags.length,
    });
    penalty += 6;
  }

  const score = Math.max(0, Math.min(100, 100 - penalty));
  const grade: PolicyScanResult['grade'] = score >= 85 ? 'safe' : score >= 60 ? 'caution' : 'risk';

  return {
    score,
    grade,
    violations,
    autoFixedText: fixed.replace(/\s{2,}/g, ' ').trim(),
  };
}

// ============================================================================
// VOICE AI STUDIO PROFILES (Mapped 1:1 to ROAR's /api/tts Studio Neural Voices)
// ============================================================================

export type RoarStudioVoiceId =
  | 'zephyr_south'
  | 'kore_north'
  | 'charon_south'
  | 'charon_warm'
  | 'puck_bright'
  | 'fenrir_deep';

export interface VoiceStyleProfile {
  id: RoarStudioVoiceId;
  name: string;
  regionLabel: string;
  toneLabel: string;
  bestFor: string;
  rateHint: number;
  pitchHint: number;
  sampleLine: string;
}

export const VOICE_STYLE_PROFILES: VoiceStyleProfile[] = [
  {
    id: 'zephyr_south',
    name: 'Nữ Sài Gòn · Podcast Cà Phê',
    regionLabel: 'Miền Nam · Ấm & Mượt',
    toneLabel: 'Lifestyle / Review Tinh Tế',
    bestFor: 'Reels kể chuyện hạt Cầu Đất, TikTok review ly sáng, UGC đồng cảm',
    rateHint: 1.0,
    pitchHint: 1.0,
    sampleLine:
      'Sáng nay bạn đã thử một ly Arabica Cầu Đất rang mộc mới ra lò chưa? Hương hoa trắng dịu nhẹ, hậu ngọt thanh kéo dài tới tận trưa.',
  },
  {
    id: 'kore_north',
    name: 'Nữ Hà Nội · Editorial Cao Cấp',
    regionLabel: 'Miền Bắc · Chuẩn Mực',
    toneLabel: 'Thương hiệu / Tin tức F&B',
    bestFor: 'Video giới thiệu xưởng rang ROAR, quà tặng doanh nghiệp, bài PR',
    rateHint: 1.0,
    pitchHint: 1.0,
    sampleLine:
      'Mỗi mẻ rang tại ROAR COFFEE đều được kiểm soát nhiệt độ theo biểu đồ chuẩn, giữ trọn bản sắc thổ nhưỡng Tây Nguyên và Đà Lạt.',
  },
  {
    id: 'puck_bright',
    name: 'Nam Trẻ · Review & Bắt Trend',
    regionLabel: 'Toàn Quốc · Năng Lượng',
    toneLabel: 'Chốt đơn TikTok / Flash Sale',
    bestFor: 'Video 30s bắt trend, đập hộp combo, hướng dẫn pha phin/espresso',
    rateHint: 1.08,
    pitchHint: 1.04,
    sampleLine:
      'Khoan lướt vội anh em ơi! Ba lý do khiến dân văn phòng chuyển hẳn sang cà phê rang mộc nguyên chất tuần này mà không quay đầu.',
  },
  {
    id: 'charon_south',
    name: 'Nam Sài Gòn · Chủ Quán Gần Gũi',
    regionLabel: 'Miền Nam · Thân Thiện',
    toneLabel: 'Tư vấn B2B / Chủ Quán',
    bestFor: 'Chia sẻ công thức giảm giá vốn cho chủ quán, tư vấn nguồn hạt sỉ',
    rateHint: 0.98,
    pitchHint: 0.98,
    sampleLine:
      'Làm quán cà phê sợ nhất không phải vắng khách ngày đầu, mà là mẻ rang hôm ngon hôm khét khiến khách quen bỏ đi.',
  },
  {
    id: 'charon_warm',
    name: 'Nam Trầm · Chuyên Gia Rang Xay',
    regionLabel: 'Miền Bắc · Đĩnh Đạc',
    toneLabel: 'Tài liệu / Storytelling',
    bestFor: 'Phim ngắn thương hiệu, triết lý hạt Fine Robusta, bài thuyết trình B2B',
    rateHint: 0.95,
    pitchHint: 0.94,
    sampleLine:
      'Một hạt Fine Robusta chín đỏ hái tay cần chín tháng nắng gió cao nguyên, nhưng chỉ mất mười lăm phút trong trống rang để tỏa sáng.',
  },
  {
    id: 'fenrir_deep',
    name: 'Nam Đêm Khuya · Đọc Truyện / ASMR',
    regionLabel: 'Sâu Lắng · Thư Giãn',
    toneLabel: 'Drama / Tâm sự / Podcast Đêm',
    bestFor: 'Series kể chuyện đêm khuya, góc làm việc yên tĩnh, video chill',
    rateHint: 0.92,
    pitchHint: 0.88,
    sampleLine:
      'Giữa thành phố vội vã, đôi khi điều ta cần chỉ là năm phút chờ từng giọt cà phê phin rơi chậm, để lòng mình kịp lắng lại.',
  },
];

/**
 * Optimizes Vietnamese text for natural AI TTS breathing, pauses, and readability
 */
export function optimizeVietnamesePunctuation(raw: string): string {
  if (!raw.trim()) return '';
  let text = raw
    .replace(/\r\n/g, '\n')
    .replace(/[•▪◦●■◆★☆►▶]+/g, ', ')
    .replace(/\s*\|\s*/g, '. ')
    .replace(/\s*[-–—]{2,}\s*/g, ', ')
    .replace(/([!?]){2,}/g, '$1')
    .replace(/\.{4,}/g, '...')
    .replace(/\b(\d+)\s*k\b/gi, '$1 nghìn đồng')
    .replace(/\b(\d+)\s*g\b/gi, '$1 gam')
    .replace(/\b(\d+)\s*kg\b/gi, '$1 ki lô gam')
    .replace(/\b(\d+)\s*ml\b/gi, '$1 mi li lít')
    .replace(/\bB2B\b/g, 'Bê hai Bê')
    .replace(/\bROAR\b/g, 'Roa')
    .replace(/\s+/g, ' ')
    .trim();

  // Break overly long sentences (> 115 chars without punctuation) at Vietnamese conjunctions
  const sentences = text.split(/(?<=[.!?])\s+/);
  const refined = sentences.map((sentence) => {
    if (sentence.length <= 110) return sentence;
    return sentence.replace(
      /\s+(nhưng mà|nhưng|tuy nhiên|bởi vì|vì thế|cho nên|đặc biệt là|ngoài ra|còn lại|sau đó|và rồi)\s+/gi,
      ', $1 '
    );
  });

  text = refined.join(' ').replace(/\s+,/g, ',').replace(/,\s*,+/g, ', ').replace(/\s{2,}/g, ' ').trim();
  if (text && !/[.!?]$/.test(text)) {
    text += '.';
  }
  return text;
}

// ============================================================================
// 27-VARIANT SCRIPT REMIX ENGINE (3 Hooks x 3 Bodies x 3 CTAs)
// ============================================================================

export interface ScriptBatchVariant {
  id: string;
  code: string;
  hookIndex: number;
  bodyIndex: number;
  ctaIndex: number;
  hook: string;
  body: string;
  cta: string;
  fullScript: string;
  estSeconds: number;
  recommendedPlatform: 'tiktok' | 'facebook_page' | 'instagram' | 'youtube';
}

export const DEFAULT_REMIX_HOOKS = [
  'Đừng mua cà phê rang sẵn nếu bạn chưa xem 3 dấu hiệu nhận biết hạt rang mộc chuẩn xưởng này!',
  'Dân văn phòng uống cà phê mỗi sáng nhưng 80% vẫn đang uống nhầm cà phê tẩm bơ cháy?',
  'Chỉ 8.000đ một ly Espresso chuẩn quán ngay tại nhà — sự thật khiến nhiều người bỏ hẳn thói quen gọi ship!',
];

export const DEFAULT_REMIX_BODIES = [
  'Tại xưởng ROAR COFFEE®, hạt chín đỏ vùng Cầu Đất & Đắk Lắk được rang mộc từng mẻ nhỏ mỗi tuần, không hương liệu, không tẩm bơ. Mở túi ra là hương caramel và cacao tự nhiên, uống tỉnh táo êm bụng cả ngày không hề cồn cào.',
  'Khác với hàng đóng gói lưu kho nhiều tháng bị mất hương, ROAR rang mới liên tục và đóng van một chiều chuẩn specialty. Pha phin đậm hậu ngọt, pha máy lớp crema dày vàng óng cực nịnh mắt.',
  'Nhiều chủ quán và khách văn phòng chuyển sang ROAR vì hương vị ổn định 10 mẻ như 1. Dù gu bạn là Robusta đậm đà hay Arabica thơm thanh, đội ngũ thợ rang đều hỗ trợ xay đúng cỡ cho từng dụng cụ pha.',
];

export const DEFAULT_REMIX_CTAS = [
  'Bình luận gu vị "Đậm" hoặc "Thơm thanh" bên dưới để đội ngũ ROAR tư vấn mẻ rang hợp nhất cho bạn nhé!',
  'Nhấn vào góc trái hoặc trang sản phẩm ROAR COFFEE® để nhận ưu đãi mẻ rang mới nhất trong tuần này.',
  'Lưu lại video này ngay và thử một túi 250g trải nghiệm — đảm bảo sáng mai góc làm việc của bạn sẽ thơm lừng!',
];

export function generateScriptBatchVariants(
  hooks: string[],
  bodies: string[],
  ctas: string[],
  productLabel?: string
): ScriptBatchVariant[] {
  const cleanHooks = hooks.map((s) => s.trim()).filter(Boolean).slice(0, 3);
  const cleanBodies = bodies.map((s) => s.trim()).filter(Boolean).slice(0, 3);
  const cleanCtas = ctas.map((s) => s.trim()).filter(Boolean).slice(0, 3);

  const platforms: ScriptBatchVariant['recommendedPlatform'][] = [
    'tiktok',
    'facebook_page',
    'instagram',
    'youtube',
  ];

  const results: ScriptBatchVariant[] = [];
  let seq = 0;

  cleanHooks.forEach((hook, hi) => {
    cleanBodies.forEach((body, bi) => {
      cleanCtas.forEach((cta, ci) => {
        seq += 1;
        const prefix = productLabel ? `[${productLabel}] ` : '';
        const fullScript = `${hook}\n\n${body}\n\n${cta}`;
        const words = fullScript.split(/\s+/).filter(Boolean).length;
        const estSeconds = Math.max(15, Math.round((words / 165) * 60));
        results.push({
          id: `var-${hi + 1}-${bi + 1}-${ci + 1}`,
          code: `${prefix}H${hi + 1}·B${bi + 1}·C${ci + 1}`,
          hookIndex: hi + 1,
          bodyIndex: bi + 1,
          ctaIndex: ci + 1,
          hook,
          body,
          cta,
          fullScript,
          estSeconds,
          recommendedPlatform: platforms[(seq - 1) % platforms.length],
        });
      });
    });
  });

  return results;
}

// ============================================================================
// SERIES DRAMA BIBLE GENERATOR (Multi-Episode Storytelling for ROAR F&B / B2B)
// ============================================================================

export type SeriesGenre = 'coffee_story' | 'b2b_owner' | 'office_comedy' | 'farm_to_cup';

export interface SeriesEpisode {
  episode: number;
  title: string;
  hook3s: string;
  sceneBeat: string;
  voiceover: string;
  cliffhanger: string;
  recommendedVoice: RoarStudioVoiceId;
}

export interface SeriesDramaBible {
  seriesTitle: string;
  genreLabel: string;
  characterLock: string;
  visualTone: string;
  episodes: SeriesEpisode[];
}

export function generateSeriesDramaBible(
  genre: SeriesGenre,
  protagonistName: string,
  topic: string,
  episodeCount = 4
): SeriesDramaBible {
  const hero = protagonistName.trim() || 'Minh';
  const cleanTopic = topic.trim() || 'Cà phê rang mộc nguyên bản ROAR COFFEE®';
  const count = Math.max(2, Math.min(6, episodeCount));

  const templates: Record<
    SeriesGenre,
    {
      genreLabel: string;
      seriesTitle: string;
      characterLock: string;
      visualTone: string;
      voice: RoarStudioVoiceId;
      beats: Array<{ title: string; hook: string; scene: string; vo: string; cliff: string }>;
    }
  > = {
    coffee_story: {
      genreLabel: 'Tâm sự & Hành trình Hạt Rang',
      seriesTitle: `Nhật Ký Quầy Bar Của ${hero}: ${cleanTopic}`,
      characterLock: `${hero} (28 tuổi, tạp dề xanh rừng ROAR, giọng trầm ấm, tỉ mỉ từng gram cà phê).`,
      visualTone: 'Ánh sáng nắng sớm xuyên cửa kính, slow-motion dòng espresso & khói bốc lên ấm áp.',
      voice: 'zephyr_south',
      beats: [
        {
          title: 'Vị khách quen và ly cà phê bị trả lại',
          hook: '“Anh ơi, sao hôm nay ly này không giống quán cũ?” — câu nói khiến mình đứng hình 5 giây.',
          scene: `Cận cảnh tay ${hero} xoay tay cầm espresso, khách nhấp một ngụm rồi khựng lại.`,
          vo: `Hôm nay ${hero} gặp một vị khách khó tính nhất tuần. Anh ấy chỉ cần một ngụm là nhận ra ngay đâu là cà phê pha trộn, đâu là ${cleanTopic} rang mộc thực sự.`,
          cliff: 'Tập sau: Bí mật trong mẻ rang 12 phút khiến vị khách ấy đặt luôn 2kg mang về.',
        },
        {
          title: '12 phút định mệnh trong trống rang',
          hook: 'Chỉ chênh 15 giây trong trống rang, cả mẻ cà phê 10kg có thể đổi hoàn toàn số phận.',
          scene: 'Quay cận cảnh hạt cà phê đảo đều trong trống rang, tiếng nổ first crack giòn tan.',
          vo: `Nhiều người tưởng rang cà phê chỉ là làm chín hạt. Nhưng với ${cleanTopic}, từng độ C đều quyết định vị ngọt caramel hay vị đắng gắt nơi cổ họng.`,
          cliff: 'Tập sau: Thử nghiệm blind-test giữa hạt mới rang 3 ngày và hạt để kho 6 tháng!',
        },
        {
          title: 'Thử mù 2 ly cà phê — Kết quả không ai ngờ',
          hook: 'Bịt mắt 5 đồng nghiệp văn phòng uống thử 2 ly đen đá giống hệt nhau...',
          scene: 'Split screen biểu cảm ngạc nhiên của 5 người khi ngửi hương và nếm hậu vị.',
          vo: `4 trên 5 người chọn ngay ly pha từ ${cleanTopic} chỉ sau ngụm đầu tiên vì hậu ngọt tự nhiên, uống xong không bị khô cổ hay bồn chồn.`,
          cliff: 'Tập sau: Cách pha tại nhà chuẩn vị quán chỉ trong 90 giây mỗi sáng.',
        },
        {
          title: 'Công thức 90 giây cứu rỗi buổi sáng bận rộn',
          hook: 'Sáng chỉ có 2 phút trước cuộc họp 8h30? Làm đúng tỷ lệ 1:4 này!',
          scene: `${hero} thao tác nhanh gọn, rót sữa tươi tạo lớp vân nâu vàng đẹp mắt.`,
          vo: `Với ${cleanTopic} xay sẵn đúng cỡ, bạn chỉ cần 20g cà phê, 80ml nước sôi 92 độ. Đậm thơm sạch sẽ, tiết kiệm hơn nửa chi phí mỗi tháng.`,
          cliff: 'Đặt ngay gói trải nghiệm ROAR để cùng thử công thức này sáng mai nhé!',
        },
        {
          title: 'Món quà nhỏ gửi sếp và đối tác',
          hook: 'Tặng gì vừa tinh tế, không phô trương mà người nhận dùng mỗi sáng?',
          scene: 'Đập hộp quà ROAR xanh rừng ép kim vàng sang trọng trên bàn gỗ.',
          vo: `Thay vì những món quà cất tủ, hộp quà ${cleanTopic} đồng hành cùng đối tác mỗi sáng tại văn phòng.`,
          cliff: 'Tập cuối: Hậu trường đóng gói đơn quà tặng doanh nghiệp 200 hộp trong 48 giờ.',
        },
        {
          title: 'Hậu trường những đơn hàng sáng sớm',
          hook: '5 giờ sáng ở xưởng ROAR có gì mà mùi thơm lan cả con phố?',
          scene: 'Timelapse đóng túi van một chiều, ghi ngày rang mới tay từng túi.',
          vo: `Mỗi túi ${cleanTopic} rời xưởng đều mang theo cam kết rang mới, minh bạch vùng trồng và sự tử tế của người làm nghề.`,
          cliff: 'Cảm ơn bạn đã theo dõi trọn series! Bình luận chủ đề series tiếp theo bạn muốn xem.',
        },
      ],
    },
    b2b_owner: {
      genreLabel: 'Chủ Quán Thực Chiến (B2B)',
      seriesTitle: `Nhật Ký Cứu Quán Của ${hero}: ${cleanTopic}`,
      characterLock: `${hero} (Chủ quán cà phê 3 năm kinh nghiệm, chia sẻ thẳng thật con số giá vốn & vận hành).`,
      visualTone: 'Góc quay POV cầm máy tại quầy bar, bảng tính chi phí rõ nét, nhịp cắt nhanh.',
      voice: 'charon_south',
      beats: [
        {
          title: 'Bán 120 ly/ngày nhưng cuối tháng vẫn lỗ?',
          hook: 'Quán đông khách nhưng cuối tháng kiểm sổ lại chẳng dư đồng nào — lỗi ở ngay quầy bar!',
          scene: `${hero} cầm hóa đơn nguyên liệu và chỉ vào 3 khoản hao hụt ẩn.`,
          vo: `Sai lầm lớn nhất của chủ quán mới là chọn hạt giá rẻ nhưng không ổn định, pha hỏng phải đổ bỏ liên tục. Khi chuẩn hóa sang ${cleanTopic}, tỷ lệ hao hụt giảm hẳn.`,
          cliff: 'Tập 2: Bóc tách giá vốn thực tế 1 ly cà phê sữa chuẩn quán chỉ còn bao nhiêu?',
        },
        {
          title: 'Bảng tính giá vốn 1 ly chuẩn từng nghìn đồng',
          hook: 'Một ly cà phê sữa bán 29k thực chất giá vốn hạt chỉ tốn bao nhiêu?',
          scene: 'Chèn text lớn minh họa chi phí hạt, sữa, ly, đá, khấu hao trực quan.',
          vo: `Với 18g hạt ${cleanTopic} giá sỉ trực tiếp từ xưởng ROAR, giá vốn hạt chỉ loanh quanh 4.500đ — biên lợi nhuận gộp vững vàng mà vị đậm thơm giữ chân khách quay lại.`,
          cliff: 'Tập 3: Công thức phối trộn Robusta + Arabica giúp khách nào uống cũng khen.',
        },
        {
          title: 'Tỷ lệ vàng 70/30 chinh phục cả khách gu mạnh lẫn gu thanh',
          hook: 'Khách nam thích đậm, khách nữ thích thơm — chủ quán nhỏ nên chọn 1 loại hạt nào?',
          scene: 'Cân chính xác tỷ lệ hạt, chiết xuất shot espresso vàng óng.',
          vo: `Bí quyết của ${hero} là dòng blend chuẩn gu Việt của ${cleanTopic}: nền Fine Robusta dày body kết hợp 30% Arabica Cầu Đất tạo hương thơm nức quán.`,
          cliff: 'Tập 4: Cách xin mẫu thử rang riêng theo gu khách khu vực của bạn miễn phí.',
        },
        {
          title: 'Quy trình test mẫu B2B không tốn một đồng học phí',
          hook: 'Trước khi nhập 50kg hạt cho quán, chủ quán nhất định phải test 3 bài này!',
          scene: `${hero} test 3 món: Đen đá, Bạc xỉu, Latte nóng trên cùng một mẻ hạt.`,
          vo: `Xưởng ROAR hỗ trợ gửi mẫu thử ${cleanTopic} và tư vấn profile rang riêng cho từng dòng máy pha, giúp quán lên menu tự tin ngay từ ngày khai trương.`,
          cliff: 'Nhắn ngay cho đội B2B ROAR COFFEE® để nhận bảng giá sỉ & bộ mẫu test cho quán!',
        },
      ],
    },
    office_comedy: {
      genreLabel: 'Hài Văn Phòng & Cà Phê Sáng',
      seriesTitle: `Hội Nghiện Cà Phê Tầng 12 · ${hero} & ${cleanTopic}`,
      characterLock: `${hero} (Nhân viên văn phòng lanh lợi, chuyên giải cứu đồng nghiệp buồn ngủ lúc 2h chiều).`,
      visualTone: 'Nhịp nhanh, góc máy năng động văn phòng hiện đại, biểu cảm vui nhộn.',
      voice: 'puck_bright',
      beats: [
        {
          title: 'Cuộc chiến 2 giờ chiều trước deadline',
          hook: '2 giờ chiều mắt díp lại mà sếp vừa nhắn: "Em ơi gửi báo cáo gấp!"',
          scene: `${hero} gật gù trước màn hình, đồng nghiệp đưa gói ${cleanTopic}.`,
          vo: `Đừng uống nước tăng lực hay cà phê gói toàn đường nữa. Một ly ${cleanTopic} pha lạnh chỉ mất 1 phút mà đầu óc bật chế độ sáng suốt tới tận 6 giờ chiều.`,
          cliff: 'Tập 2: Khi cả phòng đồng loạt đòi góp quỹ mua chung túi 1kg!',
        },
        {
          title: 'Bài toán 1 triệu tiền ship cà phê mỗi tháng',
          hook: 'Cuối tháng mở app giao đồ ăn thấy bay mất 1.200.000đ chỉ vì cà phê sáng!',
          scene: 'So sánh hóa đơn đặt ship 45k/ly vs tự pha ROAR tại pantry văn phòng.',
          vo: `Từ ngày cả team chuyển sang đặt ${cleanTopic} để sẵn ở pantry, mỗi người tiết kiệm cả triệu một tháng mà ly nào cũng thơm đậm chuẩn gu.`,
          cliff: 'Tập 3: Sếp vào pantry thử một ngụm và quyết định tài trợ luôn cho cả công ty!',
        },
        {
          title: 'Sếp khó tính và cú lật kèo ở góc Pantry',
          hook: 'Sếp bảo "Cà phê văn phòng toàn nhạt thếch" cho đến khi ngửi thấy mùi này...',
          scene: 'Sếp nhíu mày bước vào pantry, nhấp ngụm đầu tiên rồi gật gù tấm tắc.',
          vo: `Không cần máy pha trăm triệu, chỉ cần hạt ${cleanTopic} rang mới đúng chuẩn là đủ biến góc pantry công ty thành quán specialty thu nhỏ.`,
          cliff: 'Tag ngay đồng nghiệp hay rủ bạn đặt cà phê mỗi sáng để chia đơn túi 1kg nhé!',
        },
      ],
    },
    farm_to_cup: {
      genreLabel: 'Vùng Trồng & Bản Sắc Việt',
      seriesTitle: `Từ Cao Nguyên Đến Ly Cà Phê · ${cleanTopic}`,
      characterLock: `${hero} (Người kể chuyện văn hóa cà phê Việt, đi qua Cầu Đất, Đắk Lắk, Gia Lai).`,
      visualTone: 'Cinematic thiên nhiên sương sớm cao nguyên, đồi cà phê chín đỏ, chuyển cảnh sang xưởng rang.',
      voice: 'charon_warm',
      beats: [
        {
          title: 'Sương sớm 1.500m ở Cầu Đất',
          hook: 'Bạn có biết vì sao hạt Arabica Cầu Đất lại có hương hoa và hậu ngọt hiếm có?',
          scene: 'Drone nhẹ qua đồi cà phê sương mù, cận cảnh trái chín đỏ trên cành.',
          vo: `Ở độ cao hơn một nghìn năm trăm mét, biên độ nhiệt ngày đêm khắc nghiệt giúp trái cà phê tích tụ lượng đường tự nhiên dồi dào — nền tảng cho ${cleanTopic}.`,
          cliff: 'Tập 2: Vì sao hái lựa từng trái chín đỏ lại tốn công gấp 3 lần nhưng đáng từng đồng?',
        },
        {
          title: 'Hái lựa trái chín 100% — Cái giá của sự tử tế',
          hook: 'Hái tuốt cả xanh lẫn chín rất nhanh, nhưng vị chát đắng sẽ không bao giờ giấu được.',
          scene: 'Bàn tay nông dân lựa từng trái chín mọng đỏ rực dưới nắng cao nguyên.',
          vo: `Tại vùng nguyên liệu liên kết của ROAR, từng trái chín được sơ chế mật ong và phơi giàn cao sạch sẽ, giữ trọn độ ngọt sạch trước khi về xưởng rang.`,
          cliff: 'Tập 3: Hành trình chạm nhiệt trong xưởng rang hiện đại tại Việt Nam.',
        },
        {
          title: 'Tự hào hạt cà phê Việt nguyên bản',
          hook: 'Việt Nam không chỉ xuất khẩu thô — hạt cà phê Việt xứng đáng được thưởng thức ở chuẩn cao nhất!',
          scene: 'Từ nông trại chuyển mượt sang ly espresso & phin vàng óng mang logo ROAR COFFEE®.',
          vo: `Mỗi ly ${cleanTopic} là lời khẳng định chất lượng nông sản Việt: minh bạch, nguyên bản và đầy tự hào.`,
          cliff: 'Khám phá bản đồ 6 vùng nguyên liệu Việt Nam ngay trên website ROAR COFFEE®.',
        },
      ],
    },
  };

  const tpl = templates[genre];
  const episodes: SeriesEpisode[] = [];
  for (let i = 0; i < count; i += 1) {
    const beat = tpl.beats[i % tpl.beats.length];
    episodes.push({
      episode: i + 1,
      title: `Tập ${i + 1}: ${beat.title}`,
      hook3s: beat.hook,
      sceneBeat: beat.scene,
      voiceover: beat.vo,
      cliffhanger: beat.cliff,
      recommendedVoice: tpl.voice,
    });
  }

  return {
    seriesTitle: tpl.seriesTitle,
    genreLabel: tpl.genreLabel,
    characterLock: tpl.characterLock,
    visualTone: tpl.visualTone,
    episodes,
  };
}

// ============================================================================
// VIRAL HOOK VAULT & COMPETITOR SWIPE FILE (localStorage persisted + ROAR seeded)
// ============================================================================

export type HookCategory = 'F&B / Cà Phê' | 'B2B Chủ Quán' | 'Chốt Sale / Flash' | 'Kể Chuyện / Lifestyle' | 'Giáo Dục Pha Chế';

export interface ViralHookItem {
  id: string;
  category: HookCategory;
  pattern: string;
  example: string;
  bestPlatform: 'TikTok' | 'Facebook' | 'Reels' | 'Zalo OA';
  avgWatchRetention: string;
  isCustom?: boolean;
}

export const DEFAULT_VIRAL_HOOKS: ViralHookItem[] = [
  {
    id: 'hk-1',
    category: 'F&B / Cà Phê',
    pattern: 'Cảnh báo ngược + 3 dấu hiệu kiểm chứng',
    example: 'Đừng mua cà phê rang sẵn nếu bạn chưa thử nhỏ 1 giọt nước kiểm tra 3 dấu hiệu này!',
    bestPlatform: 'TikTok',
    avgWatchRetention: '74% qua 3s',
  },
  {
    id: 'hk-2',
    category: 'F&B / Cà Phê',
    pattern: 'So sánh chi phí gây bất ngờ',
    example: 'Bỏ 45.000đ mỗi sáng đặt ship hay tự pha ly Espresso Cầu Đất chuẩn quán chỉ 8.000đ?',
    bestPlatform: 'Reels',
    avgWatchRetention: '71% qua 3s',
  },
  {
    id: 'hk-3',
    category: 'B2B Chủ Quán',
    pattern: 'Đánh trúng nỗi đau giá vốn & giữ khách',
    example: 'Quán bán hơn 100 ly/ngày nhưng khách chỉ đến 1 lần rồi đi — lỗi nằm ở 18g hạt trong tay cầm!',
    bestPlatform: 'Facebook',
    avgWatchRetention: '68% qua 3s',
  },
  {
    id: 'hk-4',
    category: 'B2B Chủ Quán',
    pattern: 'Con số cụ thể + Minh bạch hậu trường',
    example: 'Bóc tách giá vốn thực tế 1 ly Bạc Xỉu & Cà Phê Sữa Đá bằng hạt Fine Robusta xưởng ROAR.',
    bestPlatform: 'TikTok',
    avgWatchRetention: '76% qua 3s',
  },
  {
    id: 'hk-5',
    category: 'Giáo Dục Pha Chế',
    pattern: 'Sửa lỗi sai phổ biến (Myth Buster)',
    example: '90% người pha phin ở nhà đang dùng nước sôi 100 độ làm cháy khét vị ngọt tự nhiên của cà phê!',
    bestPlatform: 'TikTok',
    avgWatchRetention: '79% qua 3s',
  },
  {
    id: 'hk-6',
    category: 'Chốt Sale / Flash',
    pattern: 'Mẻ rang tươi giới hạn theo tuần',
    example: 'Mẻ Arabica Cầu Đất Honey vừa ra lò sáng nay còn ấm tay — chỉ 40 túi ưu đãi cho đơn trong hôm nay.',
    bestPlatform: 'Zalo OA',
    avgWatchRetention: '65% CTR',
  },
  {
    id: 'hk-7',
    category: 'Kể Chuyện / Lifestyle',
    pattern: 'POV đồng cảm văn phòng',
    example: 'POV: 8 giờ sáng mưa Sài Gòn, mở túi cà phê rang mộc thơm nức cả góc làm việc trước giờ họp.',
    bestPlatform: 'Reels',
    avgWatchRetention: '72% qua 3s',
  },
  {
    id: 'hk-8',
    category: 'Chốt Sale / Flash',
    pattern: 'Quà tặng doanh nghiệp tinh tế',
    example: 'Tặng khách VIP món quà gì vừa sang trọng, đúng gu mà sáng nào họ cũng nhớ đến thương hiệu bạn?',
    bestPlatform: 'Facebook',
    avgWatchRetention: '69% qua 3s',
  },
];

export type SwipeTag = 'Hook mạnh' | 'Ưu đãi tốt' | 'Góc quay đẹp' | 'Caption chốt sale' | 'Định giá B2B';

export interface CompetitorSwipeItem {
  id: string;
  brandName: string;
  platform: 'TikTok' | 'Facebook' | 'Instagram' | 'YouTube';
  url?: string;
  hookExcerpt: string;
  whyItWorks: string;
  roarCounterAngle: string;
  tag: SwipeTag;
  createdAt: string;
}

export const DEFAULT_COMPETITOR_SWIPES: CompetitorSwipeItem[] = [
  {
    id: 'sw-1',
    brandName: 'Specialty Roastery Đà Lạt (Tham khảo)',
    platform: 'TikTok',
    hookExcerpt: 'Quay ASMR tiếng đổ hạt rang nổ giòn + rót espresso cận cảnh 60fps không nhạc nền.',
    whyItWorks: 'Giữ chân cực tốt trong 3 giây đầu nhờ âm thanh thật (ASMR), không bị cảm giác quảng cáo.',
    roarCounterAngle: 'Quay ASMR trống rang ROAR + hiển thị tem ngày rang tươi & vùng trồng Cầu Đất.',
    tag: 'Góc quay đẹp',
    createdAt: '2026-04-02',
  },
  {
    id: 'sw-2',
    brandName: 'Chuỗi Sỉ Cà Phê Pha Máy HCM (Tham khảo)',
    platform: 'Facebook',
    hookExcerpt: 'Đăng bảng so sánh giá vốn 1 ly 4.200đ vs 7.500đ kèm offer gửi mẫu test miễn phí cho chủ quán.',
    whyItWorks: 'Chủ quán phản hồi mạnh vì số liệu cụ thể, CTA không ép mua mà chỉ mời test mẫu.',
    roarCounterAngle: 'Đẩy mạnh gói mẫu test 3 gu ROAR + tặng kèm bảng tính giá vốn & tư vấn calibrate máy miễn phí.',
    tag: 'Định giá B2B',
    createdAt: '2026-04-05',
  },
  {
    id: 'sw-3',
    brandName: 'Brand Cold Brew Văn Phòng (Tham khảo)',
    platform: 'Instagram',
    hookExcerpt: 'Carousel 5 slide: "4 kiểu mệt mỏi lúc 2h chiều & chọn đúng loại cà phê để không bị say".',
    whyItWorks: 'Tỷ lệ Save & Share rất cao nhờ kiến thức ngắn gọn, hình ảnh tối giản dễ đọc trên điện thoại.',
    roarCounterAngle: 'Dùng ngay Carousel Studio 4:5 của ROAR để xuất bộ 5 slide tương tự gắn link Combo Văn Phòng.',
    tag: 'Hook mạnh',
    createdAt: '2026-04-08',
  },
];

const HOOKS_STORAGE_KEY = 'roar_socialflow_v11_custom_hooks';
const SWIPES_STORAGE_KEY = 'roar_socialflow_v11_competitor_swipes';

export function loadViralHooks(): ViralHookItem[] {
  try {
    const raw = localStorage.getItem(HOOKS_STORAGE_KEY);
    const custom: ViralHookItem[] = raw ? JSON.parse(raw) : [];
    return [...custom, ...DEFAULT_VIRAL_HOOKS];
  } catch {
    return [...DEFAULT_VIRAL_HOOKS];
  }
}

export function saveCustomViralHook(item: Omit<ViralHookItem, 'id' | 'isCustom'>): ViralHookItem[] {
  const newItem: ViralHookItem = {
    ...item,
    id: `hk-custom-${Date.now()}`,
    isCustom: true,
  };
  try {
    const raw = localStorage.getItem(HOOKS_STORAGE_KEY);
    const existing: ViralHookItem[] = raw ? JSON.parse(raw) : [];
    const updated = [newItem, ...existing];
    localStorage.setItem(HOOKS_STORAGE_KEY, JSON.stringify(updated));
    return [...updated, ...DEFAULT_VIRAL_HOOKS];
  } catch {
    return [newItem, ...DEFAULT_VIRAL_HOOKS];
  }
}

export function deleteCustomViralHook(id: string): ViralHookItem[] {
  try {
    const raw = localStorage.getItem(HOOKS_STORAGE_KEY);
    const existing: ViralHookItem[] = raw ? JSON.parse(raw) : [];
    const updated = existing.filter((h) => h.id !== id);
    localStorage.setItem(HOOKS_STORAGE_KEY, JSON.stringify(updated));
    return [...updated, ...DEFAULT_VIRAL_HOOKS];
  } catch {
    return [...DEFAULT_VIRAL_HOOKS];
  }
}

export function loadCompetitorSwipes(): CompetitorSwipeItem[] {
  try {
    const raw = localStorage.getItem(SWIPES_STORAGE_KEY);
    if (!raw) return [...DEFAULT_COMPETITOR_SWIPES];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [...DEFAULT_COMPETITOR_SWIPES];
  } catch {
    return [...DEFAULT_COMPETITOR_SWIPES];
  }
}

export function saveCompetitorSwipes(items: CompetitorSwipeItem[]): void {
  try {
    localStorage.setItem(SWIPES_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore quota error
  }
}

// ============================================================================
// SRT SUBTITLE GENERATOR & CSV EXPORT FOR CAPCUT / PREMIERE / CONTENT TEAMS
// ============================================================================

export interface SrtCue {
  index: number;
  startSec: number;
  endSec: number;
  startLabel: string;
  endLabel: string;
  text: string;
}

function formatSrtTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrtSubtitles(script: string, speedMultiplier = 1.0): { cues: SrtCue[]; srtText: string } {
  const cleaned = script.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return { cues: [], srtText: '' };

  const rawChunks = cleaned
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Split very long chunks (> 85 chars) on commas for punchy TikTok/Reels captions
  const segments: string[] = [];
  for (const chunk of rawChunks) {
    if (chunk.length <= 85) {
      segments.push(chunk);
    } else {
      const subParts = chunk.split(/,\s+/).map((p) => p.trim()).filter(Boolean);
      segments.push(...subParts);
    }
  }

  const wordsPerSecond = 2.85 * Math.max(0.7, Math.min(1.5, speedMultiplier));
  let cursor = 0;
  const cues: SrtCue[] = segments.map((seg, idx) => {
    const words = seg.split(/\s+/).filter(Boolean).length;
    const duration = Math.max(1.2, Number((words / wordsPerSecond + 0.35).toFixed(2)));
    const startSec = Number(cursor.toFixed(2));
    const endSec = Number((cursor + duration).toFixed(2));
    cursor = endSec + 0.1;
    return {
      index: idx + 1,
      startSec,
      endSec,
      startLabel: formatSrtTimestamp(startSec),
      endLabel: formatSrtTimestamp(endSec),
      text: seg,
    };
  });

  const srtText = cues
    .map((c) => `${c.index}\n${c.startLabel} --> ${c.endLabel}\n${c.text}\n`)
    .join('\n');

  return { cues, srtText };
}

export function buildScriptVariantsCsv(variants: ScriptBatchVariant[]): string {
  const esc = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`;
  const header = ['Ma Bien The', 'Nen Tang De Xuat', 'Uoc Luong (Giay)', 'Hook 3s', 'Body', 'CTA', 'Full Script'];
  const rows = variants.map((v) =>
    [
      esc(v.code),
      esc(v.recommendedPlatform),
      String(v.estSeconds),
      esc(v.hook),
      esc(v.body),
      esc(v.cta),
      esc(v.fullScript),
    ].join(',')
  );
  return `\uFEFF${header.join(',')}\n${rows.join('\n')}`;
}

