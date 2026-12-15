/**
 * ROAR GIFT ECOSYSTEM V2.0 — Shared Bilingual Catalog, 8 Personalities,
 * Wax-Seal Library, Templates, Occasions, Quiz & Feature Flag Defaults.
 *
 * Strictly uses official ROAR COFFEE® brand language:
 * - Tagline: "Khơi bản lĩnh. Đậm chất riêng." / "Igniting Courage. Defining Character."
 * - Gift tagline: "Trao hương vị. Gửi tâm ý." / "Give Coffee. Share Meaning."
 * - 8 Personalities (P01–P08 including Vietnamese Imperial Dragon P08).
 * - Does NOT hardcode retail prices or stock (live products always come from Product CMS).
 */

export type GiftMode =
  | 'card_only'
  | 'coffee_suggestion'
  | 'promo_voucher'
  | 'gift_card'
  | 'buy_coffee'
  | 'gift_box'
  | 'budget_choice'
  | 'subscription';

export type SenderIdentityMode = 'visible' | 'anonymous' | 'reveal_after_open';

export type WaxSealFinishKey =
  | 'gold'
  | 'silver'
  | 'antique_bronze'
  | 'crimson_wax'
  | 'jade_green'
  | 'obsidian_metallic'
  | 'pearl_white';

export type GreetingRelationship =
  | 'friend'
  | 'lover'
  | 'spouse'
  | 'parents'
  | 'sibling'
  | 'colleague'
  | 'manager'
  | 'employee'
  | 'customer'
  | 'partner'
  | 'teacher'
  | 'special';

export type GreetingStyle =
  | 'warm'
  | 'formal'
  | 'humorous'
  | 'youthful'
  | 'refined'
  | 'professional'
  | 'inspiring'
  | 'romantic'
  | 'concise'
  | 'deep'
  | 'roar_brand';

export interface GiftOccasionItem {
  code: string;
  name_vi: string;
  name_en: string;
  group: 'celebration' | 'holiday' | 'milestone' | 'emotion' | 'business' | 'everyday';
  default_template_code: string;
  default_seal_code: string;
  sort_order: number;
  is_active: boolean;
}

export interface GiftTemplateItem {
  code: string;
  name_vi: string;
  name_en: string;
  category: 'classic' | 'luxury' | 'seasonal' | 'personality';
  personality_id?: string | null;
  legacy_theme: 'gold' | 'emerald' | 'cream';
  bg_css: string;
  envelope_bg_css: string;
  text_color: string;
  subtext_color: string;
  accent_color: string;
  border_color: string;
  font_class: 'font-serif' | 'font-sans';
  default_seal_code: string;
  default_seal_finish: WaxSealFinishKey;
  motion_style: 'gold_dust' | 'floral_drift' | 'snow_sparkle' | 'ember_glow' | 'subtle_fade';
  audio_mood: 'chime_warm' | 'acoustic_cafe' | 'oriental_silk' | 'minimal_bell';
  preview_image_key?: string;
  is_special: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface WaxSealItem {
  code: string;
  name_vi: string;
  name_en: string;
  category: 'brand' | 'personality' | 'symbol' | 'seasonal' | 'monogram' | 'corporate';
  glyph: string;
  personality_id?: string | null;
  image_key?: string;
  is_active: boolean;
  sort_order: number;
}

export interface WaxSealFinishSpec {
  key: WaxSealFinishKey;
  name_vi: string;
  name_en: string;
  gradient: string;
  ringColor: string;
  inkColor: string;
  shadowColor: string;
}

export interface RoarPersonalityGiftProfile {
  id: 'P01' | 'P02' | 'P03' | 'P04' | 'P05' | 'P06' | 'P07' | 'P08';
  slug: string;
  name_vi: string;
  name_en: string;
  title_en: string;
  traits_vi: string;
  traits_en: string;
  spirit_vi: string;
  spirit_en: string;
  color_primary: string;
  color_secondary: string;
  bg_gradient: string;
  image_key: string;
  template_code: string;
  seal_code: string;
  default_finish: WaxSealFinishKey;
  sample_greeting_vi: string;
  sample_greeting_en: string;
  flavor_profile_vi: string;
  flavor_profile_en: string;
  recommended_keywords: string[];
}

export interface GiftGreetingPreset {
  id: number;
  occasion_code: string;
  relationship: GreetingRelationship | 'any';
  style: GreetingStyle;
  personality_id: string;
  title_vi: string;
  title_en: string;
  message_vi: string;
  message_en: string;
  signature_vi: string;
  signature_en: string;
  is_active: boolean;
}

export interface GiftFeatureFlags {
  phase1_studio_v2: boolean;
  phase1_ai_greeting: boolean;
  phase2_multimedia_and_pin: boolean;
  phase2_personality_quiz: boolean;
  phase3_digital_gift_card: boolean;
  phase3_buy_coffee_gift: boolean;
  phase3_gift_box_builder: boolean;
  phase4_gift_calendar: boolean;
  phase5_corporate_gifting: boolean;
  require_server_voucher_validation: boolean;
}

export interface GiftCardV2Record {
  giftId: string;
  isLegacy?: boolean;
  senderUserId?: number | null;
  senderName: string;
  senderIdentityMode: SenderIdentityMode;
  senderHint?: string;
  recipientName: string;
  occasionCode: string;
  customOccasion?: string;
  templateCode: string;
  personalityId?: string | null;
  sealCode: string;
  sealFinish: WaxSealFinishKey;
  sealMonogram?: string;
  sealEffect3d?: boolean;
  cardTitle: string;
  message: string;
  signature: string;
  secretMessage?: string;
  hasSecretMessage?: boolean;
  language: 'vi' | 'en' | 'bilingual';
  sendDate?: string | null;
  openAt?: string | null;
  timezone?: string;
  hasPin?: boolean;
  pinHint?: string;
  isPinLocked?: boolean;
  isTimeLocked?: boolean;
  expiresAt?: string | null;
  isExpired?: boolean;
  maxViews?: number | null;
  isMaxViewsReached?: boolean;
  referralCode?: string | null;
  attachmentImageUrl?: string;
  attachmentAudioUrl?: string;
  attachmentVideoUrl?: string;
  audioMood: string;
  giftMode: GiftMode;
  voucherCode?: string;
  voucherMeta?: {
    code: string;
    titleVi: string;
    titleEn: string;
    discountType: string;
    discountValue: number;
    minOrderValue: number;
    validUntil?: string | null;
    isValid: boolean;
    reason?: string;
  } | null;
  productSlugs: string[];
  budgetVnd?: number | null;
  parentGiftId?: string | null;
  campaignId?: string | null;
  status: 'active' | 'revoked' | 'archived';
  openedCount: number;
  sealBrokenCount: number;
  scratchCompletedCount: number;
  secretRevealedCount?: number;
  senderRevealedCount?: number;
  claimedAt?: string | null;
  createdAt: string;
}

export interface DigitalGiftCardTxnRecord {
  id: number;
  card_code: string;
  txn_type: 'issue' | 'redeem' | 'refund' | 'adjust';
  amount_vnd: number;
  order_code?: string;
  note?: string;
  created_at: string;
}

export interface DigitalGiftCardRecord {
  id: number;
  card_code: string;
  buyer_user_id?: number | null;
  buyer_name: string;
  recipient_name: string;
  recipient_email?: string;
  skin: 'emerald_gold' | 'obsidian_reserve' | 'ivory_heritage';
  message: string;
  initial_balance_vnd: number;
  remaining_balance_vnd: number;
  status: 'active' | 'depleted' | 'expired' | 'revoked';
  expires_at?: string | null;
  linked_gift_id?: string | null;
  created_at: string;
  transactions?: DigitalGiftCardTxnRecord[];
}

export interface CoffeeGiftClaimRecord {
  id: number;
  claim_code: string;
  gift_id: string;
  sender_user_id?: number | null;
  sender_name: string;
  recipient_name: string;
  product_slug: string;
  product_name: string;
  variant_label: string;
  price_vnd: number;
  note: string;
  status: 'pending_address' | 'address_submitted' | 'shipped' | 'cancelled';
  recipient_phone?: string;
  recipient_address?: string;
  grind_preference?: 'whole_bean' | 'phin' | 'pour_over' | 'espresso';
  tracking_code?: string;
  submitted_at?: string | null;
  created_at: string;
}

export interface GroupGiftSignatureRecord {
  id: number;
  board_code: string;
  signer_name: string;
  signer_role: string;
  personality_id: string;
  message: string;
  created_at: string;
}

export interface GroupGiftBoardRecord {
  id: number;
  board_code: string;
  title: string;
  recipient_name: string;
  occasion_code: string;
  template_code: string;
  seal_code: string;
  creator_user_id?: number | null;
  creator_name: string;
  target_date?: string | null;
  status: 'collecting' | 'sealed';
  sealed_gift_id?: string | null;
  signatures_count?: number;
  signatures?: GroupGiftSignatureRecord[];
  created_at: string;
}

export interface VietnamHolidayPreset {
  id: string;
  occasion_code: string;
  title_vi: string;
  title_en: string;
  month: number;
  day: number;
  note_vi: string;
  note_en: string;
}

export const VIETNAM_HOLIDAY_PRESETS: VietnamHolidayPreset[] = [
  { id: 'tet', occasion_code: 'tet', title_vi: 'Tết Nguyên Đán · Quà Biếu Đầu Xuân', title_en: 'Lunar New Year Gifting', month: 1, day: 29, note_vi: 'Hộp quà Sơn Mài & Thiệp Hoa Mai Sáp Vàng', note_en: 'Lacquer Gift Box & Apricot Wax-Seal Card' },
  { id: 'valentine', occasion_code: 'valentine', title_vi: 'Lễ Tình Nhân 14/2', title_en: 'Valentine’s Day (Feb 14)', month: 2, day: 14, note_vi: 'Arabica Cầu Đất hương hoa & Cacao Đắk Lắk', note_en: 'Floral Cau Dat Arabica & Highland Cacao' },
  { id: 'womens_day', occasion_code: 'womens_day', title_vi: 'Quốc Tế Phụ Nữ 8/3', title_en: 'International Women’s Day (Mar 8)', month: 3, day: 8, note_vi: 'Phin Giấy tiện lợi & Thiệp Sáp Vàng', note_en: 'Artisan Drip Bags & Wax-Seal Card' },
  { id: 'vn_womens', occasion_code: 'vn_womens_day', title_vi: 'Ngày Phụ Nữ Việt Nam 20/10', title_en: 'Vietnamese Women’s Day (Oct 20)', month: 10, day: 20, note_vi: 'Bộ quà 3 tầng hương & Hạt dinh dưỡng', note_en: 'Specialty Roast & Artisan Nuts Gift Box' },
  { id: 'teachers', occasion_code: 'teachers_day', title_vi: 'Ngày Nhà Giáo Việt Nam 20/11', title_en: 'Vietnamese Teachers’ Day (Nov 20)', month: 11, day: 20, note_vi: 'Hộp quà Tri Ân Khắc Tên Riêng', note_en: 'Engraved Gratitude Coffee Gift Box' },
  { id: 'vn_coffee', occasion_code: 'just_because', title_vi: 'Ngày Cà Phê Việt Nam 10/12', title_en: 'Vietnam Coffee Day (Dec 10)', month: 12, day: 10, note_vi: 'Tặng ly cà phê đặc sản Việt Nam', note_en: 'Buy a Friend a Specialty Vietnamese Coffee' },
  { id: 'christmas', occasion_code: 'christmas', title_vi: 'Giáng Sinh Ấm Hương 24/12', title_en: 'Christmas Eve (Dec 24)', month: 12, day: 24, note_vi: 'Thiệp Giáng Sinh Bông Tuyết & Espresso Reserve', note_en: 'Snowflake Wax-Seal & Espresso Reserve' },
];

export interface BudgetGiftSelectedItem {
  slug: string;
  name: string;
  variantLabel: string;
  priceVnd: number;
  qty: number;
}

export interface BudgetGiftRecord {
  id: number;
  budget_code: string;
  gift_id: string;
  sender_user_id?: number | null;
  sender_name: string;
  recipient_name: string;
  budget_vnd: number;
  note: string;
  status: 'pending_choice' | 'selected' | 'shipped' | 'cancelled';
  selected_items: BudgetGiftSelectedItem[];
  recipient_phone?: string;
  recipient_address?: string;
  grind_preference?: 'whole_bean' | 'phin' | 'pour_over' | 'espresso';
  tracking_code?: string;
  selected_at?: string | null;
  created_at: string;
}

export interface SubscriptionGiftRecord {
  id: number;
  sub_code: string;
  gift_id: string;
  sender_user_id?: number | null;
  sender_name: string;
  recipient_name: string;
  duration_months: 3 | 6 | 12;
  bag_size_g: 250 | 500;
  roast_style: 'robusta_bold' | 'arabica_floral' | 'balanced_blend' | 'spirits_discovery';
  grind_preference: 'whole_bean' | 'phin' | 'pour_over' | 'espresso';
  delivery_day: number;
  total_price_vnd: number;
  note: string;
  status: 'pending_activation' | 'active' | 'completed' | 'cancelled';
  cycles_delivered: number;
  recipient_phone?: string;
  recipient_address?: string;
  activated_at?: string | null;
  next_delivery_date?: string | null;
  created_at: string;
}

export interface CorporateGiftOrderRecord {
  id: number;
  order_code: string;
  company_name: string;
  tax_code: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  box_tier: 'signature_box' | 'imperial_dragon_box' | 'digital_ecard_suite';
  quantity: number;
  unit_price_vnd: number;
  discount_pct: number;
  subtotal_vnd: number;
  vat_vnd: number;
  total_vnd: number;
  delivery_mode: 'single_office' | 'multi_address';
  seal_monogram: string;
  notes: string;
  status: 'pending_review' | 'approved' | 'in_production' | 'dispatched';
  created_at: string;
}

export interface GiftAutoScheduleRecord {
  id: number;
  schedule_key: string;
  event_type: 'birthday' | 'holiday' | 'custom_event';
  title_vi: string;
  title_en: string;
  month: number; // 0 for dynamic birthday rule
  day: number; // 0 for dynamic birthday rule
  occasion_code: string;
  template_code: string;
  seal_code: string;
  voucher_code: string;
  message_vi: string;
  message_en: string;
  enabled: boolean;
  last_run_year?: number | null;
  total_sent: number;
  created_at?: string;
}

export interface GiftAutoDispatchRecord {
  id: number;
  schedule_key: string;
  event_type: 'birthday' | 'holiday' | 'custom_event';
  user_id?: number | null;
  recipient_name: string;
  recipient_email: string;
  gift_id: string;
  trigger_year: number;
  title_vi: string;
  created_at: string;
}

export const CORPORATE_BOX_TIERS = [
  {
    id: 'signature_box' as const,
    name_vi: 'Hộp Quà ROAR Signature (2 Hộp Cà Phê + Phin Đồng)',
    name_en: 'ROAR Signature Box (2 Specialty Coffees + Brass Phin)',
    unitPriceVnd: 590000,
  },
  {
    id: 'imperial_dragon_box' as const,
    name_vi: 'Hộp Sơn Mài Rồng Việt P08 (Reserve + Hạt + Thiệp Sáp Vàng)',
    name_en: 'Imperial Dragon P08 Lacquer Box (Reserve + Nuts + Wax-Seal)',
    unitPriceVnd: 1150000,
  },
  {
    id: 'digital_ecard_suite' as const,
    name_vi: 'Bộ Thiệp Sáp Vàng + Thẻ Quà Điện Tử Đồng Thương Hiệu',
    name_en: 'Co-Branded Wax-Seal Card + Prepaid E-Gift Card Suite',
    unitPriceVnd: 250000,
  },
];

export function getCorporateVolumeDiscountPct(qty: number): number {
  if (qty >= 300) return 20;
  if (qty >= 100) return 15;
  if (qty >= 50) return 10;
  if (qty >= 20) return 5;
  return 0;
}

export const DEFAULT_GIFT_AUTO_SCHEDULES: Array<Omit<GiftAutoScheduleRecord, 'id' | 'total_sent' | 'last_run_year'>> = [
  {
    schedule_key: 'auto_customer_birthday',
    event_type: 'birthday',
    title_vi: 'Tự Động Chúc Mừng Sinh Nhật Khách Hàng',
    title_en: 'Automatic Customer Birthday Card',
    month: 0,
    day: 0,
    occasion_code: 'birthday',
    template_code: 'black_gold',
    seal_code: 'roar_logo',
    voucher_code: 'ROAR10',
    message_vi: 'Chúc mừng sinh nhật rực rỡ! ROAR COFFEE® trân trọng gửi tặng bạn tấm Thiệp Sáp Vàng cùng lời chúc tuổi mới tràn đầy bản lĩnh, sức khỏe và những tách cà phê Cao Nguyên trọn vẹn.',
    message_en: 'Happy Birthday! ROAR COFFEE® wishes you a bold, joyful new year filled with courage, warmth, and freshly roasted Vietnamese highland coffee.',
    enabled: true,
  },
  {
    schedule_key: 'holiday_new_year',
    event_type: 'holiday',
    title_vi: 'Chúc Mừng Năm Mới 01/01',
    title_en: 'Happy New Year (Jan 1)',
    month: 1,
    day: 1,
    occasion_code: 'new_year',
    template_code: 'black_gold',
    seal_code: 'roar_logo',
    voucher_code: 'ROAR10',
    message_vi: 'Chúc mừng Năm Mới An Khang & Thịnh Vượng! Mong rằng mỗi buổi sáng của năm mới đều khởi đầu hứng khởi cùng hương vị ROAR COFFEE®.',
    message_en: 'Happy New Year! May every morning of the new year begin with courage, clarity, and freshly roasted ROAR COFFEE®.',
    enabled: true,
  },
  {
    schedule_key: 'holiday_tet',
    event_type: 'holiday',
    title_vi: 'Tết Nguyên Đán · Khai Xuân Bản Lĩnh',
    title_en: 'Lunar New Year · Prosperous Spring',
    month: 1,
    day: 29,
    occasion_code: 'tet',
    template_code: 'lunar_new_year',
    seal_code: 'hoa_mai',
    voucher_code: 'ROAR10',
    message_vi: 'Kính chúc Quý khách và gia đình năm mới Vạn Sự Như Ý, Tấn Tài Tấn Lộc, khai xuân đậm đà bản sắc Việt cùng ROAR COFFEE®.',
    message_en: 'Wishing you and your loved ones a prosperous, joyful Lunar New Year filled with highland warmth from ROAR COFFEE®.',
    enabled: true,
  },
  {
    schedule_key: 'holiday_valentine',
    event_type: 'holiday',
    title_vi: 'Lễ Tình Nhân 14/02 · Ấm Hương Yêu Thương',
    title_en: 'Valentine’s Day (Feb 14)',
    month: 2,
    day: 14,
    occasion_code: 'valentine',
    template_code: 'warm_ivory',
    seal_code: 'heart_wax',
    voucher_code: '',
    message_vi: 'Chúc bạn một ngày Valentine ngọt ngào, ấm áp và tràn đầy những khoảnh khắc sẻ chia bên tách cà phê thơm lừng.',
    message_en: 'Wishing you a warm, joyful Valentine’s Day filled with heartfelt moments over freshly brewed coffee.',
    enabled: true,
  },
  {
    schedule_key: 'holiday_womens_day',
    event_type: 'holiday',
    title_vi: 'Quốc Tế Phụ Nữ 08/03',
    title_en: 'International Women’s Day (Mar 8)',
    month: 3,
    day: 8,
    occasion_code: 'womens_day',
    template_code: 'warm_ivory',
    seal_code: 'lotus',
    voucher_code: 'ROAR10',
    message_vi: 'Chúc mừng ngày Quốc tế Phụ nữ 8/3! Chúc bạn luôn rạng rỡ, tự tin, hạnh phúc và tỏa sáng theo chất riêng của mình.',
    message_en: 'Happy International Women’s Day! Wishing you radiant joy, strength, and inspiring moments every single day.',
    enabled: true,
  },
  {
    schedule_key: 'holiday_reunification',
    event_type: 'holiday',
    title_vi: 'Đại Lễ 30/04 – 01/05',
    title_en: 'Vietnam Holiday Apr 30 – May 1',
    month: 4,
    day: 30,
    occasion_code: 'just_because',
    template_code: 'forest_green',
    seal_code: 'mascot_dragon',
    voucher_code: '',
    message_vi: 'Chúc bạn kỳ nghỉ lễ 30/4 – 1/5 thật thư thái, sum vầy bên gia đình và tái tạo năng lượng mới cùng ROAR COFFEE®!',
    message_en: 'Wishing you a relaxing and joyful holiday filled with great company and specialty Vietnamese coffee!',
    enabled: true,
  },
  {
    schedule_key: 'holiday_national_day',
    event_type: 'holiday',
    title_vi: 'Quốc Khánh Việt Nam 02/09',
    title_en: 'Vietnam National Day (Sep 2)',
    month: 9,
    day: 2,
    occasion_code: 'just_because',
    template_code: 'personality_dragon',
    seal_code: 'mascot_dragon',
    voucher_code: 'ROAR10',
    message_vi: 'Chúc mừng Quốc Khánh 2/9! Tự hào hương vị cà phê Cao Nguyên Việt Nam, ROAR COFFEE® chúc bạn một kỳ nghỉ ý nghĩa và đầy tự hào.',
    message_en: 'Happy Vietnam National Day! Celebrating Vietnamese highland heritage with warm wishes from ROAR COFFEE®.',
    enabled: true,
  },
  {
    schedule_key: 'holiday_vn_womens_day',
    event_type: 'holiday',
    title_vi: 'Ngày Phụ Nữ Việt Nam 20/10',
    title_en: 'Vietnamese Women’s Day (Oct 20)',
    month: 10,
    day: 20,
    occasion_code: 'vn_womens_day',
    template_code: 'warm_ivory',
    seal_code: 'lotus',
    voucher_code: 'ROAR10',
    message_vi: 'Nhân ngày Phụ nữ Việt Nam 20/10, ROAR COFFEE® gửi tặng bạn lời chúc yêu thương, an nhiên và luôn giữ trọn ngọn lửa đam mê.',
    message_en: 'Happy Vietnamese Women’s Day! Sending warm gratitude and specialty coffee wishes your way.',
    enabled: true,
  },
  {
    schedule_key: 'holiday_teachers_day',
    event_type: 'holiday',
    title_vi: 'Ngày Nhà Giáo Việt Nam 20/11',
    title_en: 'Vietnamese Teachers’ Day (Nov 20)',
    month: 11,
    day: 20,
    occasion_code: 'teachers_day',
    template_code: 'forest_green',
    seal_code: 'coffee_bean',
    voucher_code: '',
    message_vi: 'Kính chúc ngày Nhà giáo Việt Nam 20/11 ngập tràn tri ân, sức khỏe và niềm vui truyền lửa tri thức.',
    message_en: 'Happy Vietnamese Teachers’ Day! Honoring mentorship, wisdom, and lifelong inspiration.',
    enabled: true,
  },
  {
    schedule_key: 'holiday_vn_coffee_day',
    event_type: 'holiday',
    title_vi: 'Ngày Cà Phê Việt Nam 10/12',
    title_en: 'Vietnam Coffee Day (Dec 10)',
    month: 12,
    day: 10,
    occasion_code: 'just_because',
    template_code: 'black_gold',
    seal_code: 'coffee_bean',
    voucher_code: 'ROAR10',
    message_vi: 'Chúc mừng Ngày Cà Phê Việt Nam 10/12! Cảm ơn bạn đã đồng hành cùng hành trình tôn vinh hạt cà phê đặc sản Tây Nguyên với ROAR COFFEE®.',
    message_en: 'Happy Vietnam Coffee Day! Thank you for celebrating Vietnam’s finest highland harvests with ROAR COFFEE®.',
    enabled: true,
  },
  {
    schedule_key: 'holiday_christmas',
    event_type: 'holiday',
    title_vi: 'Giáng Sinh Ấm Hương 24/12',
    title_en: 'Merry Christmas (Dec 24)',
    month: 12,
    day: 24,
    occasion_code: 'christmas',
    template_code: 'christmas_edition',
    seal_code: 'snowflake',
    voucher_code: 'ROAR10',
    message_vi: 'Giáng Sinh an lành và ấm áp! ROAR COFFEE® chúc bạn một mùa lễ hội tràn ngập tiếng cười, bình an và hương cà phê nồng đượm.',
    message_en: 'Merry Christmas! Wishing you peace, warmth, and joyful gatherings over freshly roasted ROAR COFFEE®.',
    enabled: true,
  },
];

export const DEFAULT_GIFT_FEATURE_FLAGS: GiftFeatureFlags = {
  phase1_studio_v2: true,
  phase1_ai_greeting: true,
  phase2_multimedia_and_pin: true,
  phase2_personality_quiz: true,
  phase3_digital_gift_card: true,
  phase3_buy_coffee_gift: true,
  phase3_gift_box_builder: true,
  phase4_gift_calendar: true,
  phase5_corporate_gifting: true,
  require_server_voucher_validation: true,
};

// ============================================================================
// 1. ROAR 8 PERSONALITIES (Effective 05/12/2026 — Includes P08 THE DRAGON)
// ============================================================================
export const ROAR_8_PERSONALITIES: RoarPersonalityGiftProfile[] = [
  {
    id: 'P01',
    slug: 'tiger',
    name_vi: 'Hổ',
    name_en: 'Tiger',
    title_en: 'THE TIGER',
    traits_vi: 'Bản lĩnh, mạnh mẽ, quyết đoán',
    traits_en: 'Courageous, bold, decisive',
    spirit_vi: 'Đậm lực bứt phá — dẫn đầu từ giọt cà phê đầu ngày.',
    spirit_en: 'Unstoppable momentum — lead boldly from the very first sip.',
    color_primary: '#D96B27',
    color_secondary: '#171311',
    bg_gradient: 'linear-gradient(135deg, #21140E 0%, #3E1F10 52%, #13100E 100%)',
    image_key: 'mascot_tiger',
    template_code: 'personality_tiger',
    seal_code: 'mascot_tiger',
    default_finish: 'antique_bronze',
    sample_greeting_vi:
      'Gửi đến người luôn tiên phong với trái tim rực lửa bản lĩnh. Chúc bạn mỗi ngày mới đều mạnh mẽ bứt phá mọi giới hạn như khí chất Hổ ROAR!',
    sample_greeting_en:
      'To the trailblazer who never backs down. May every morning ignite your fearless Tiger energy and carry you past every summit.',
    flavor_profile_vi: 'Robusta Đắk Lắk đậm mạnh, cacao đắng và hậu ngọt kéo dài',
    flavor_profile_en: 'Bold Dak Lak Robusta, dark cacao intensity, lingering sweet finish',
    recommended_keywords: ['robusta', 'phin', 'dam'],
  },
  {
    id: 'P02',
    slug: 'lion',
    name_vi: 'Sư Tử',
    name_en: 'Lion',
    title_en: 'THE LION',
    traits_vi: 'Lãnh đạo, tự tin, hào sảng',
    traits_en: 'Leadership, confidence, warmth',
    spirit_vi: 'Tâm thế vững vàng, truyền cảm hứng và lan tỏa khí chất dẫn dắt.',
    spirit_en: 'Steady leadership that inspires everyone around the table.',
    color_primary: '#C6A667',
    color_secondary: '#1C160C',
    bg_gradient: 'linear-gradient(135deg, #1E170B 0%, #3A2B12 52%, #120E08 100%)',
    image_key: 'mascot_lion',
    template_code: 'personality_lion',
    seal_code: 'mascot_lion',
    default_finish: 'gold',
    sample_greeting_vi:
      'Chúc bạn luôn giữ vững phong thái tự tin, hào sảng và tỏa sáng như ánh vàng kim của Sư Tử — người truyền lửa cho mọi hành trình lớn.',
    sample_greeting_en:
      'May your confidence shine with golden warmth and your leadership turn every ambition into lasting victory.',
    flavor_profile_vi: 'Cân bằng hoàn hảo giữa thể chất dày và hương caramel rang mộc',
    flavor_profile_en: 'Commanding full body balanced with warm roasted caramel notes',
    recommended_keywords: ['phin', 'house', 'gold', 'lion'],
  },
  {
    id: 'P03',
    slug: 'fox',
    name_vi: 'Cáo',
    name_en: 'Fox',
    title_en: 'THE FOX',
    traits_vi: 'Sáng tạo, linh hoạt, sắc sảo',
    traits_en: 'Creative, agile, perceptive',
    spirit_vi: 'Ý tưởng bùng nổ trong từng tầng hương thanh sáng và tinh tế.',
    spirit_en: 'Sparking bright ideas through agile, nuanced flavor layers.',
    color_primary: '#A84A2C',
    color_secondary: '#1E1410',
    bg_gradient: 'linear-gradient(135deg, #27130E 0%, #4C2115 52%, #160D0A 100%)',
    image_key: 'mascot_fox',
    template_code: 'personality_fox',
    seal_code: 'mascot_fox',
    default_finish: 'antique_bronze',
    sample_greeting_vi:
      'Tặng tâm hồn luôn đầy ắp ý tưởng sắc sảo và góc nhìn độc đáo. Chúc ly cà phê thơm dịu này mở ra thêm nhiều cảm hứng sáng tạo rực rỡ!',
    sample_greeting_en:
      'For the brilliant mind that always finds a clever new path. May this vibrant cup spark your next breakthrough idea.',
    flavor_profile_vi: 'Arabica Cầu Đất thanh tao, hương cam chanh và mật ong rừng',
    flavor_profile_en: 'Bright Cau Dat Arabica with sweet citrus blossom and wild honey',
    recommended_keywords: ['arabica', 'espresso', 'drip', 'fox'],
  },
  {
    id: 'P04',
    slug: 'eagle',
    name_vi: 'Đại Bàng',
    name_en: 'Eagle',
    title_en: 'THE EAGLE',
    traits_vi: 'Tầm nhìn, khát vọng, tự do',
    traits_en: 'Visionary, ambitious, soaring',
    spirit_vi: 'Nhìn xa trông rộng, sải cánh chinh phục những đỉnh cao mới.',
    spirit_en: 'Clear highland perspective built for soaring ambitions.',
    color_primary: '#234A7C',
    color_secondary: '#0B1626',
    bg_gradient: 'linear-gradient(135deg, #091322 0%, #172E52 52%, #080F1A 100%)',
    image_key: 'mascot_eagle',
    template_code: 'personality_eagle',
    seal_code: 'mascot_eagle',
    default_finish: 'silver',
    sample_greeting_vi:
      'Gửi đến người có tầm nhìn rộng mở và đôi cánh khát vọng không ngại gió lớn. Chúc bạn bay cao, vững tay lái và chạm tới mọi mục tiêu lớn!',
    sample_greeting_en:
      'To a true visionary with eyes fixed on the horizon. May clarity and courage guide every bold flight ahead.',
    flavor_profile_vi: 'Espresso sắc nét, crema hổ phách dày mịn, hậu vị sô-cô-la mượt',
    flavor_profile_en: 'Crisp highland Espresso, velvety crema, refined chocolate resonance',
    recommended_keywords: ['espresso', 'gold', 'eagle', 'arabica'],
  },
  {
    id: 'P05',
    slug: 'owl',
    name_vi: 'Cú Mèo',
    name_en: 'Owl',
    title_en: 'THE OWL',
    traits_vi: 'Trí tuệ, sâu sắc, điềm tĩnh',
    traits_en: 'Wise, contemplative, perceptive',
    spirit_vi: 'Tĩnh lặng suy ngẫm để thấu hiểu chiều sâu của từng khoảnh khắc.',
    spirit_en: 'Quiet wisdom that savors depth, clarity, and thoughtful craft.',
    color_primary: '#5D478B',
    color_secondary: '#120E1D',
    bg_gradient: 'linear-gradient(135deg, #130E21 0%, #2B1F48 52%, #0D0A16 100%)',
    image_key: 'mascot_owl',
    template_code: 'personality_owl',
    seal_code: 'mascot_owl',
    default_finish: 'silver',
    sample_greeting_vi:
      'Dành tặng người luôn mang đến sự điềm tĩnh, thấu suốt và những lời khuyên sâu sắc. Mong bạn luôn có những phút giây an yên bên tách cà phê thơm.',
    sample_greeting_en:
      'For the thoughtful soul whose calm wisdom lights the room. May quiet mornings and fragrant brews bring you lasting peace.',
    flavor_profile_vi: 'Cầu Đất rang vừa sâu lắng, hương hoa khô, hạt phỉ và hậu ngọt dịu',
    flavor_profile_en: 'Layered medium roast with toasted hazelnut, floral clarity, and gentle sweetness',
    recommended_keywords: ['owl', 'arabica', 'pour', 'drip'],
  },
  {
    id: 'P06',
    slug: 'wolf',
    name_vi: 'Sói',
    name_en: 'Wolf',
    title_en: 'THE WOLF',
    traits_vi: 'Kiên định, đồng hành, trung thành',
    traits_en: 'Steadfast, loyal, resilient',
    spirit_vi: 'Bền bỉ trên đường dài, luôn sát cánh cùng đồng đội vượt thử thách.',
    spirit_en: 'Resilient loyalty that walks every mile together.',
    color_primary: '#8B95A1',
    color_secondary: '#12161A',
    bg_gradient: 'linear-gradient(135deg, #12161A 0%, #262E36 52%, #0D1013 100%)',
    image_key: 'mascot_wolf',
    template_code: 'personality_wolf',
    seal_code: 'mascot_wolf',
    default_finish: 'silver',
    sample_greeting_vi:
      'Cảm ơn bạn vì luôn kiên định, chân thành và là người đồng hành đáng tin cậy trên mọi chặng đường. Mong tình bạn và sự gắn kết của chúng ta mãi bền chặt!',
    sample_greeting_en:
      'Thank you for your unwavering loyalty and quiet strength. Grateful to walk this journey alongside someone so steadfast.',
    flavor_profile_vi: 'Phối trộn Culi & Robusta S18 bền vị, đậm đà dài lâu',
    flavor_profile_en: 'Enduring Peaberry & S18 Robusta blend with deep, steadfast structure',
    recommended_keywords: ['wolf', 'culi', 'robusta', 'beans'],
  },
  {
    id: 'P07',
    slug: 'black-panther',
    name_vi: 'Báo Đen',
    name_en: 'Black Panther',
    title_en: 'THE BLACK PANTHER',
    traits_vi: 'Khí chất, độc bản, sang trọng thầm lặng',
    traits_en: 'Distinctive, rare, quiet luxury',
    spirit_vi: 'Không cần phô trương — đẳng cấp tự lên tiếng qua từng giọt tinh tuyển.',
    spirit_en: 'Quiet luxury — rare character that speaks for itself.',
    color_primary: '#C6A667',
    color_secondary: '#090909',
    bg_gradient: 'linear-gradient(135deg, #090909 0%, #1A1710 55%, #050505 100%)',
    image_key: 'mascot_panther',
    template_code: 'personality_panther',
    seal_code: 'mascot_panther',
    default_finish: 'obsidian_metallic',
    sample_greeting_vi:
      'Gửi tặng tâm hồn độc bản với gu thẩm mỹ tinh tế không trộn lẫn. Chúc bạn luôn giữ trọn khí chất sang trọng thầm lặng và tận hưởng những điều xứng tầm nhất.',
    sample_greeting_en:
      'To a rare, unmistakable spirit of quiet luxury. May every moment ahead match your refined taste and singular grace.',
    flavor_profile_vi: 'Signature Reserve tinh tuyển, hậu vị rượu vang nhẹ, sô-cô-la đen & gỗ tuyết tùng',
    flavor_profile_en: 'Signature Reserve micro-lot — dark chocolate, subtle winey finish, cedar elegance',
    recommended_keywords: ['signature-reserve', 'reserve', 'panther'],
  },
  {
    id: 'P08',
    slug: 'dragon',
    name_vi: 'Rồng',
    name_en: 'Dragon',
    title_en: 'THE DRAGON',
    traits_vi: 'Uy quyền, vươn tầm, hào khí phương Đông',
    traits_en: 'Sovereign, transcendent, Eastern heritage',
    spirit_vi: 'Vượt giới hạn. Kiến tạo di sản.',
    spirit_en: 'Beyond Limits. Create Your Legacy.',
    color_primary: '#B22222',
    color_secondary: '#C6A667',
    bg_gradient: 'linear-gradient(135deg, #3A0A0D 0%, #5B1217 45%, #160908 100%)',
    image_key: 'mascot_dragon',
    template_code: 'personality_dragon',
    seal_code: 'mascot_dragon',
    default_finish: 'crimson_wax',
    sample_greeting_vi:
      'Mang hào khí Rồng Việt uy nghi và thanh thoát — kính chúc bạn vượt mọi giới hạn, hanh thông đại cát và kiến tạo những di sản rực rỡ cho riêng mình!',
    sample_greeting_en:
      'Inspired by the timeless majesty of the Vietnamese Dragon — wishing you boundless ascent, prosperity, and a legacy that endures.',
    flavor_profile_vi: 'Hội tụ tinh hoa đại ngàn Việt Nam — tròn đầy, sang trọng, dư vị vương giả',
    flavor_profile_en: 'Pinnacle Vietnamese highland harmony — regal depth, golden aromatics, enduring resonance',
    recommended_keywords: ['dragon', 'signature-reserve', 'gold'],
  },
];

// ============================================================================
// 2. 23 GIFT OCCASIONS (Fully editable in CMS)
// ============================================================================
export const DEFAULT_GIFT_OCCASIONS: GiftOccasionItem[] = [
  { code: 'birthday', name_vi: 'Sinh nhật', name_en: 'Birthday', group: 'celebration', default_template_code: 'black_gold', default_seal_code: 'star', sort_order: 1, is_active: true },
  { code: 'christmas', name_vi: 'Giáng sinh', name_en: 'Christmas', group: 'holiday', default_template_code: 'christmas_edition', default_seal_code: 'snowflake', sort_order: 2, is_active: true },
  { code: 'new_year', name_vi: 'Năm mới', name_en: 'New Year', group: 'holiday', default_template_code: 'signature_luxury', default_seal_code: 'roar_logo', sort_order: 3, is_active: true },
  { code: 'lunar_new_year', name_vi: 'Tết Nguyên đán', name_en: 'Lunar New Year', group: 'holiday', default_template_code: 'lunar_new_year', default_seal_code: 'hoa_mai', sort_order: 4, is_active: true },
  { code: 'valentine', name_vi: 'Valentine', name_en: "Valentine's Day", group: 'celebration', default_template_code: 'imperial_red', default_seal_code: 'heart', sort_order: 5, is_active: true },
  { code: 'womens_day_83', name_vi: 'Quốc tế Phụ nữ 8/3', name_en: "International Women's Day (Mar 8)", group: 'holiday', default_template_code: 'pearl_white', default_seal_code: 'hoa_dao', sort_order: 6, is_active: true },
  { code: 'vn_womens_day_2010', name_vi: 'Phụ nữ Việt Nam 20/10', name_en: "Vietnamese Women's Day (Oct 20)", group: 'holiday', default_template_code: 'natural_cream', default_seal_code: 'heart', sort_order: 7, is_active: true },
  { code: 'teachers_day_2011', name_vi: 'Ngày Nhà giáo Việt Nam 20/11', name_en: "Vietnamese Teachers' Day (Nov 20)", group: 'holiday', default_template_code: 'forest_green', default_seal_code: 'mascot_owl', sort_order: 8, is_active: true },
  { code: 'fathers_day', name_vi: 'Ngày của Cha', name_en: "Father's Day", group: 'celebration', default_template_code: 'coffee_brown', default_seal_code: 'phin', sort_order: 9, is_active: true },
  { code: 'mothers_day', name_vi: 'Ngày của Mẹ', name_en: "Mother's Day", group: 'celebration', default_template_code: 'pearl_white', default_seal_code: 'heart', sort_order: 10, is_active: true },
  { code: 'wedding_anniversary', name_vi: 'Kỷ niệm ngày cưới', name_en: 'Wedding Anniversary', group: 'milestone', default_template_code: 'signature_luxury', default_seal_code: 'heart', sort_order: 11, is_active: true },
  { code: 'congratulations', name_vi: 'Chúc mừng thành công', name_en: 'Congratulations', group: 'milestone', default_template_code: 'black_gold', default_seal_code: 'mascot_lion', sort_order: 12, is_active: true },
  { code: 'grand_opening', name_vi: 'Khai trương', name_en: 'Grand Opening', group: 'business', default_template_code: 'imperial_red', default_seal_code: 'mascot_dragon', sort_order: 13, is_active: true },
  { code: 'promotion', name_vi: 'Thăng chức', name_en: 'Promotion', group: 'milestone', default_template_code: 'midnight_blue', default_seal_code: 'mascot_eagle', sort_order: 14, is_active: true },
  { code: 'graduation', name_vi: 'Tốt nghiệp', name_en: 'Graduation', group: 'milestone', default_template_code: 'midnight_blue', default_seal_code: 'star', sort_order: 15, is_active: true },
  { code: 'thank_you', name_vi: 'Cảm ơn', name_en: 'Thank You', group: 'emotion', default_template_code: 'forest_green', default_seal_code: 'coffee_bean', sort_order: 16, is_active: true },
  { code: 'apology', name_vi: 'Xin lỗi', name_en: 'Sincere Apology', group: 'emotion', default_template_code: 'minimalist_edition', default_seal_code: 'coffee_bean', sort_order: 17, is_active: true },
  { code: 'encouragement', name_vi: 'Động viên', name_en: 'Encouragement', group: 'emotion', default_template_code: 'antique_bronze', default_seal_code: 'mascot_tiger', sort_order: 18, is_active: true },
  { code: 'client_appreciation', name_vi: 'Tri ân khách hàng', name_en: 'Client Appreciation', group: 'business', default_template_code: 'signature_luxury', default_seal_code: 'roar_logo', sort_order: 19, is_active: true },
  { code: 'partner_appreciation', name_vi: 'Tri ân đối tác', name_en: 'Partner Appreciation', group: 'business', default_template_code: 'personality_dragon', default_seal_code: 'mascot_dragon', sort_order: 20, is_active: true },
  { code: 'good_morning', name_vi: 'Chào buổi sáng', name_en: 'Good Morning', group: 'everyday', default_template_code: 'natural_cream', default_seal_code: 'phin', sort_order: 21, is_active: true },
  { code: 'just_because', name_vi: 'Không cần dịp đặc biệt', name_en: 'Just Because', group: 'everyday', default_template_code: 'forest_green', default_seal_code: 'coffee_bean', sort_order: 22, is_active: true },
  { code: 'custom', name_vi: 'Dịp tùy chỉnh', name_en: 'Custom Occasion', group: 'everyday', default_template_code: 'black_gold', default_seal_code: 'roar_logo', sort_order: 23, is_active: true },
];

// ============================================================================
// 3. CARD TEMPLATES (3 Legacy + 10 New Luxury/Seasonal + 8 ROAR Personalities)
// ============================================================================
export const DEFAULT_GIFT_TEMPLATES: GiftTemplateItem[] = [
  // 3 Original Styles (100% preserved)
  {
    code: 'black_gold',
    name_vi: 'Vàng Kim Đen',
    name_en: 'Black Gold',
    category: 'classic',
    legacy_theme: 'gold',
    bg_css: 'linear-gradient(145deg, #111915 0%, #0A100D 55%, #1A150B 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #14221A 0%, #0A120E 100%)',
    text_color: '#F8F5EF',
    subtext_color: 'rgba(248,245,239,0.72)',
    accent_color: '#D8BA7D',
    border_color: 'rgba(198,166,103,0.55)',
    font_class: 'font-serif',
    default_seal_code: 'roar_logo',
    default_seal_finish: 'gold',
    motion_style: 'gold_dust',
    audio_mood: 'chime_warm',
    is_special: false,
    is_active: true,
    sort_order: 1,
  },
  {
    code: 'forest_green',
    name_vi: 'Xanh Rừng',
    name_en: 'Forest Green',
    category: 'classic',
    legacy_theme: 'emerald',
    bg_css: 'linear-gradient(145deg, #004726 0%, #00331C 60%, #062114 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #00552B 0%, #002F19 100%)',
    text_color: '#F8F5EF',
    subtext_color: 'rgba(248,245,239,0.76)',
    accent_color: '#DFC07F',
    border_color: 'rgba(198,166,103,0.5)',
    font_class: 'font-serif',
    default_seal_code: 'roar_logo',
    default_seal_finish: 'gold',
    motion_style: 'gold_dust',
    audio_mood: 'acoustic_cafe',
    is_special: false,
    is_active: true,
    sort_order: 2,
  },
  {
    code: 'natural_cream',
    name_vi: 'Kem Mộc',
    name_en: 'Natural Cream',
    category: 'classic',
    legacy_theme: 'cream',
    bg_css: 'linear-gradient(145deg, #FBF8F1 0%, #F3ECE0 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #F4EEE2 0%, #E7DEC9 100%)',
    text_color: '#202020',
    subtext_color: 'rgba(32,32,32,0.68)',
    accent_color: '#00552B',
    border_color: 'rgba(198,166,103,0.65)',
    font_class: 'font-serif',
    default_seal_code: 'phin',
    default_seal_finish: 'antique_bronze',
    motion_style: 'subtle_fade',
    audio_mood: 'acoustic_cafe',
    is_special: false,
    is_active: true,
    sort_order: 3,
  },
  // 10 New Luxury & Seasonal Templates
  {
    code: 'imperial_red',
    name_vi: 'Đỏ Son',
    name_en: 'Imperial Red',
    category: 'luxury',
    legacy_theme: 'gold',
    bg_css: 'linear-gradient(145deg, #5A0F14 0%, #3E090C 58%, #210507 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #6E141B 0%, #3A080C 100%)',
    text_color: '#FBF5EA',
    subtext_color: 'rgba(251,245,234,0.78)',
    accent_color: '#E6C884',
    border_color: 'rgba(230,200,132,0.58)',
    font_class: 'font-serif',
    default_seal_code: 'mascot_dragon',
    default_seal_finish: 'gold',
    motion_style: 'ember_glow',
    audio_mood: 'oriental_silk',
    is_special: true,
    is_active: true,
    sort_order: 4,
  },
  {
    code: 'midnight_blue',
    name_vi: 'Xanh Đêm',
    name_en: 'Midnight Blue',
    category: 'luxury',
    legacy_theme: 'gold',
    bg_css: 'linear-gradient(145deg, #0E1C36 0%, #091326 60%, #060C18 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #13264A 0%, #081224 100%)',
    text_color: '#F4F7FC',
    subtext_color: 'rgba(244,247,252,0.74)',
    accent_color: '#D4B97A',
    border_color: 'rgba(212,185,122,0.48)',
    font_class: 'font-serif',
    default_seal_code: 'star',
    default_seal_finish: 'silver',
    motion_style: 'gold_dust',
    audio_mood: 'minimal_bell',
    is_special: false,
    is_active: true,
    sort_order: 5,
  },
  {
    code: 'pearl_white',
    name_vi: 'Trắng Ngọc',
    name_en: 'Pearl White',
    category: 'luxury',
    legacy_theme: 'cream',
    bg_css: 'linear-gradient(145deg, #FFFFFF 0%, #F5F2EC 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #FAF8F5 0%, #ECE7DE 100%)',
    text_color: '#1C1B19',
    subtext_color: 'rgba(28,27,25,0.68)',
    accent_color: '#8F6D32',
    border_color: 'rgba(198,166,103,0.52)',
    font_class: 'font-serif',
    default_seal_code: 'heart',
    default_seal_finish: 'pearl_white',
    motion_style: 'subtle_fade',
    audio_mood: 'minimal_bell',
    is_special: false,
    is_active: true,
    sort_order: 6,
  },
  {
    code: 'antique_bronze',
    name_vi: 'Đồng Cổ',
    name_en: 'Antique Bronze',
    category: 'luxury',
    legacy_theme: 'gold',
    bg_css: 'linear-gradient(145deg, #2D2116 0%, #1F170F 58%, #130E09 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #3B2B1C 0%, #1C140C 100%)',
    text_color: '#F8EFE3',
    subtext_color: 'rgba(248,239,227,0.75)',
    accent_color: '#DDA966',
    border_color: 'rgba(221,169,102,0.5)',
    font_class: 'font-serif',
    default_seal_code: 'coffee_bean',
    default_seal_finish: 'antique_bronze',
    motion_style: 'gold_dust',
    audio_mood: 'acoustic_cafe',
    is_special: false,
    is_active: true,
    sort_order: 7,
  },
  {
    code: 'coffee_brown',
    name_vi: 'Nâu Cà Phê',
    name_en: 'Coffee Brown',
    category: 'classic',
    legacy_theme: 'gold',
    bg_css: 'linear-gradient(145deg, #352014 0%, #24150D 60%, #180E08 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #432919 0%, #22140C 100%)',
    text_color: '#F9F2E8',
    subtext_color: 'rgba(249,242,232,0.75)',
    accent_color: '#D8B476',
    border_color: 'rgba(216,180,118,0.45)',
    font_class: 'font-serif',
    default_seal_code: 'phin',
    default_seal_finish: 'gold',
    motion_style: 'gold_dust',
    audio_mood: 'acoustic_cafe',
    is_special: false,
    is_active: true,
    sort_order: 8,
  },
  {
    code: 'christmas_edition',
    name_vi: 'Giáng Sinh',
    name_en: 'Christmas Edition',
    category: 'seasonal',
    legacy_theme: 'emerald',
    bg_css: 'linear-gradient(145deg, #0D3522 0%, #16231B 52%, #3D1214 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #104028 0%, #2D0E10 100%)',
    text_color: '#FBF7EE',
    subtext_color: 'rgba(251,247,238,0.78)',
    accent_color: '#ECCB82',
    border_color: 'rgba(236,203,130,0.58)',
    font_class: 'font-serif',
    default_seal_code: 'snowflake',
    default_seal_finish: 'crimson_wax',
    motion_style: 'snow_sparkle',
    audio_mood: 'chime_warm',
    is_special: true,
    is_active: true,
    sort_order: 9,
  },
  {
    code: 'lunar_new_year',
    name_vi: 'Tết Việt',
    name_en: 'Lunar New Year Edition',
    category: 'seasonal',
    legacy_theme: 'gold',
    bg_css: 'linear-gradient(145deg, #741216 0%, #4E0B0E 55%, #2B0709 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #87161B 0%, #46090C 100%)',
    text_color: '#FFF8EB',
    subtext_color: 'rgba(255,248,235,0.8)',
    accent_color: '#F2D285',
    border_color: 'rgba(242,210,133,0.68)',
    font_class: 'font-serif',
    default_seal_code: 'hoa_mai',
    default_seal_finish: 'gold',
    motion_style: 'floral_drift',
    audio_mood: 'oriental_silk',
    is_special: true,
    is_active: true,
    sort_order: 10,
  },
  {
    code: 'signature_luxury',
    name_vi: 'Signature Luxury',
    name_en: 'Signature Luxury',
    category: 'luxury',
    legacy_theme: 'gold',
    bg_css: 'linear-gradient(145deg, #0D0E0D 0%, #161410 50%, #090A09 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #161511 0%, #070807 100%)',
    text_color: '#FAF6EC',
    subtext_color: 'rgba(250,246,236,0.74)',
    accent_color: '#D5B269',
    border_color: 'rgba(213,178,105,0.68)',
    font_class: 'font-serif',
    default_seal_code: 'roar_logo',
    default_seal_finish: 'obsidian_metallic',
    motion_style: 'gold_dust',
    audio_mood: 'chime_warm',
    is_special: true,
    is_active: true,
    sort_order: 11,
  },
  {
    code: 'minimalist_edition',
    name_vi: 'Tối Giản Hiện Đại',
    name_en: 'Minimalist Edition',
    category: 'classic',
    legacy_theme: 'cream',
    bg_css: 'linear-gradient(145deg, #F6F5F2 0%, #ECEAE4 100%)',
    envelope_bg_css: 'linear-gradient(180deg, #EFECE6 0%, #E3DFD6 100%)',
    text_color: '#191919',
    subtext_color: 'rgba(25,25,25,0.66)',
    accent_color: '#00552B',
    border_color: 'rgba(25,25,25,0.16)',
    font_class: 'font-sans',
    default_seal_code: 'monogram',
    default_seal_finish: 'obsidian_metallic',
    motion_style: 'subtle_fade',
    audio_mood: 'minimal_bell',
    is_special: false,
    is_active: true,
    sort_order: 12,
  },
  // ROAR 8 Personalities Collection Templates
  ...ROAR_8_PERSONALITIES.map((p, idx): GiftTemplateItem => ({
    code: p.template_code,
    name_vi: `Bộ ${p.name_vi} (${p.id})`,
    name_en: `${p.title_en} Edition`,
    category: 'personality',
    personality_id: p.id,
    legacy_theme: p.id === 'P08' || p.id === 'P07' || p.id === 'P02' ? 'gold' : 'emerald',
    bg_css: p.bg_gradient,
    envelope_bg_css: p.bg_gradient,
    text_color: '#FBF7EE',
    subtext_color: 'rgba(251,247,238,0.78)',
    accent_color: p.id === 'P08' ? '#F0CE7E' : '#D9BA74',
    border_color: p.id === 'P08' ? 'rgba(240,206,126,0.68)' : 'rgba(217,186,116,0.52)',
    font_class: 'font-serif',
    default_seal_code: p.seal_code,
    default_seal_finish: p.default_finish,
    motion_style: p.id === 'P08' ? 'ember_glow' : 'gold_dust',
    audio_mood: p.id === 'P08' ? 'oriental_silk' : 'chime_warm',
    preview_image_key: p.image_key,
    is_special: p.id === 'P07' || p.id === 'P08',
    is_active: true,
    sort_order: 20 + idx,
  })),
];

// ============================================================================
// 4. WAX-SEAL LIBRARY & 7 METALLIC FINISHES
// ============================================================================
export const WAX_SEAL_FINISHES: WaxSealFinishSpec[] = [
  {
    key: 'gold',
    name_vi: 'Vàng Kim',
    name_en: 'Champagne Gold',
    gradient: 'radial-gradient(circle at 32% 28%, #F4DD9D 0%, #C6A667 55%, #7C5C1F 100%)',
    ringColor: 'rgba(244,221,157,0.55)',
    inkColor: '#211706',
    shadowColor: 'rgba(198,166,103,0.35)',
  },
  {
    key: 'silver',
    name_vi: 'Bạc Ánh Kim',
    name_en: 'Burnished Silver',
    gradient: 'radial-gradient(circle at 32% 28%, #F3F5F8 0%, #B8C0CA 55%, #5C646E 100%)',
    ringColor: 'rgba(235,240,245,0.55)',
    inkColor: '#161B22',
    shadowColor: 'rgba(184,192,202,0.3)',
  },
  {
    key: 'antique_bronze',
    name_vi: 'Đồng Cổ',
    name_en: 'Antique Bronze',
    gradient: 'radial-gradient(circle at 32% 28%, #E2B383 0%, #A96F3C 55%, #583518 100%)',
    ringColor: 'rgba(226,179,131,0.45)',
    inkColor: '#1D1006',
    shadowColor: 'rgba(169,111,60,0.35)',
  },
  {
    key: 'crimson_wax',
    name_vi: 'Đỏ Sáp Hoàng Gia',
    name_en: 'Imperial Crimson Wax',
    gradient: 'radial-gradient(circle at 32% 28%, #D8424B 0%, #9E1922 55%, #51090F 100%)',
    ringColor: 'rgba(235,175,112,0.5)',
    inkColor: '#FBE6B8',
    shadowColor: 'rgba(158,25,34,0.42)',
  },
  {
    key: 'jade_green',
    name_vi: 'Xanh Ngọc ROAR',
    name_en: 'ROAR Jade Green',
    gradient: 'radial-gradient(circle at 32% 28%, #218C54 0%, #00552B 55%, #002814 100%)',
    ringColor: 'rgba(217,186,116,0.52)',
    inkColor: '#F4DFA7',
    shadowColor: 'rgba(0,85,43,0.4)',
  },
  {
    key: 'obsidian_metallic',
    name_vi: 'Đen Ánh Kim',
    name_en: 'Obsidian Metallic',
    gradient: 'radial-gradient(circle at 32% 28%, #474747 0%, #1B1B1B 55%, #070707 100%)',
    ringColor: 'rgba(198,166,103,0.62)',
    inkColor: '#E5C67E',
    shadowColor: 'rgba(0,0,0,0.55)',
  },
  {
    key: 'pearl_white',
    name_vi: 'Trắng Ngọc Trai',
    name_en: 'Pearl Ivory',
    gradient: 'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #EBE5DA 58%, #BFB5A2 100%)',
    ringColor: 'rgba(198,166,103,0.5)',
    inkColor: '#4A3818',
    shadowColor: 'rgba(191,181,162,0.35)',
  },
];

export const DEFAULT_WAX_SEALS: WaxSealItem[] = [
  { code: 'roar_logo', name_vi: 'Logo ROAR Coffee chính thức', name_en: 'Official ROAR Coffee Crest', category: 'brand', glyph: 'ROAR', is_active: true, sort_order: 1 },
  ...ROAR_8_PERSONALITIES.map((p, idx): WaxSealItem => ({
    code: p.seal_code,
    name_vi: `Linh vật ${p.name_vi} (${p.id})`,
    name_en: `${p.title_en} Crest`,
    category: 'personality',
    glyph: p.id,
    personality_id: p.id,
    image_key: p.image_key,
    is_active: true,
    sort_order: 2 + idx,
  })),
  { code: 'heart', name_vi: 'Trái Tim', name_en: 'Emblem Heart', category: 'symbol', glyph: '♥', is_active: true, sort_order: 11 },
  { code: 'star', name_vi: 'Ngôi Sao', name_en: 'North Star', category: 'symbol', glyph: '✦', is_active: true, sort_order: 12 },
  { code: 'coffee_bean', name_vi: 'Hạt Cà Phê', name_en: 'Highland Coffee Bean', category: 'symbol', glyph: 'bean', is_active: true, sort_order: 13 },
  { code: 'phin', name_vi: 'Phin Cà Phê Việt', name_en: 'Vietnamese Phin Filter', category: 'symbol', glyph: 'phin', is_active: true, sort_order: 14 },
  { code: 'snowflake', name_vi: 'Bông Tuyết', name_en: 'Winter Snowflake', category: 'seasonal', glyph: '❄', is_active: true, sort_order: 15 },
  { code: 'hoa_mai', name_vi: 'Hoa Mai Vàng', name_en: 'Southern Apricot Blossom', category: 'seasonal', glyph: 'mai', is_active: true, sort_order: 16 },
  { code: 'hoa_dao', name_vi: 'Hoa Đào Xuân', name_en: 'Northern Peach Blossom', category: 'seasonal', glyph: 'dao', is_active: true, sort_order: 17 },
  { code: 'monogram', name_vi: 'Chữ Cái A–Z', name_en: 'Monogram A–Z', category: 'monogram', glyph: 'A', is_active: true, sort_order: 18 },
  { code: 'custom_name', name_vi: 'Khắc Tên Cá Nhân', name_en: 'Custom Name Stamp', category: 'monogram', glyph: 'NAME', is_active: true, sort_order: 19 },
  { code: 'corporate_crest', name_vi: 'Dấu Sáp Doanh Nghiệp', name_en: 'Approved Corporate Seal', category: 'corporate', glyph: 'CORP', is_active: true, sort_order: 20 },
];

// ============================================================================
// 5. CURATED BILINGUAL GREETING LIBRARY (CMS Editable + Safe AI Fallback)
// ============================================================================
export const DEFAULT_GREETING_LIBRARY: GiftGreetingPreset[] = [
  {
    id: 1,
    occasion_code: 'birthday',
    relationship: 'friend',
    style: 'warm',
    personality_id: 'P02',
    title_vi: 'Chúc mừng sinh nhật rực rỡ',
    title_en: 'A Radiant Birthday Ahead',
    message_vi:
      'Chúc bạn bước sang tuổi mới luôn khỏe mạnh, bình an và giữ trọn ngọn lửa đam mê. Mong mỗi buổi sáng của bạn đều bắt đầu bằng một tách cà phê thật thơm và những tin vui trọn vẹn!',
    message_en:
      'Wishing you a new year filled with warmth, clarity, and joyful milestones. May every morning greet you with fragrant coffee and inspiring moments.',
    signature_vi: 'Thân mến,',
    signature_en: 'Warmly,',
    is_active: true,
  },
  {
    id: 2,
    occasion_code: 'lunar_new_year',
    relationship: 'partner',
    style: 'formal',
    personality_id: 'P08',
    title_vi: 'An Khang Thịnh Vượng · Vươn Tầm Di Sản',
    title_en: 'Prosperous Lunar New Year · Create Your Legacy',
    message_vi:
      'Nhân dịp xuân mới, kính chúc Quý đối tác và gia đình sức khỏe dồi dào, vạn sự hanh thông, hợp tác bền vững và cùng nhau chinh phục những đỉnh cao rực rỡ mới.',
    message_en:
      'As the Lunar New Year arrives, we extend our heartfelt wishes for health, prosperity, and an enduring partnership that reaches new heights together.',
    signature_vi: 'Trân trọng kính chúc,',
    signature_en: 'With highest regards,',
    is_active: true,
  },
  {
    id: 3,
    occasion_code: 'thank_you',
    relationship: 'any',
    style: 'refined',
    personality_id: 'P06',
    title_vi: 'Một tách cà phê thay lời cảm ơn',
    title_en: 'A Cup of Gratitude',
    message_vi:
      'Cảm ơn bạn đã luôn đồng hành, sẻ chia và tiếp thêm thật nhiều năng lượng tích cực. Gửi đến bạn hương cà phê Cao nguyên Việt Nam như một lời tri ân chân thành nhất.',
    message_en:
      'Thank you for your kindness, support, and steady presence. Sending you the warmth of Vietnamese highland coffee as a heartfelt token of appreciation.',
    signature_vi: 'Cảm ơn bạn thật nhiều,',
    signature_en: 'With sincere gratitude,',
    is_active: true,
  },
  {
    id: 4,
    occasion_code: 'christmas',
    relationship: 'any',
    style: 'warm',
    personality_id: 'P03',
    title_vi: 'Giáng sinh an lành & ấm áp',
    title_en: 'Warmth & Wonder This Christmas',
    message_vi:
      'Giữa tiết trời se lạnh cuối năm, gửi bạn chút hương cà phê rang mộc nồng nàn cùng lời chúc Giáng sinh an lành, ấm áp bên những người thân yêu nhất.',
    message_en:
      'Sending freshly roasted highland warmth your way. May your Christmas glow with comfort, laughter, and unhurried moments with the people you cherish.',
    signature_vi: 'Chúc Giáng sinh an lành,',
    signature_en: 'Merry Christmas,',
    is_active: true,
  },
  {
    id: 5,
    occasion_code: 'congratulations',
    relationship: 'colleague',
    style: 'inspiring',
    personality_id: 'P04',
    title_vi: 'Chúc mừng cột mốc mới đầy tự hào',
    title_en: 'Celebrating Your Brilliant Milestone',
    message_vi:
      'Mọi nỗ lực bền bỉ của bạn cuối cùng đã kết trái ngọt! Chúc bạn luôn giữ vững bản lĩnh, mở rộng tầm nhìn và tiếp tục gặt hái thêm nhiều thành công rực rỡ hơn nữa.',
    message_en:
      'Every ounce of dedication has paid off! Here is to your vision, resilience, and even greater triumphs waiting on the horizon.',
    signature_vi: 'Tự hào về bạn,',
    signature_en: 'Cheering you on,',
    is_active: true,
  },
  {
    id: 6,
    occasion_code: 'valentine',
    relationship: 'lover',
    style: 'romantic',
    personality_id: 'P07',
    title_vi: 'Hương vị ngọt ngào dành riêng cho người thương',
    title_en: 'Crafted Exclusively for You',
    message_vi:
      'Giống như tách cà phê ngon nhất không cần vội vã, cảm ơn em/anh đã làm từng ngày bên nhau trở nên thật sâu lắng, ấm áp và đáng nhớ. Yêu thương thật nhiều!',
    message_en:
      'Just like the finest cup brewed slowly with care, you make every ordinary morning extraordinary. Thank you for being my favorite part of every day.',
    signature_vi: 'Thương nhớ,',
    signature_en: 'Always yours,',
    is_active: true,
  },
  {
    id: 7,
    occasion_code: 'client_appreciation',
    relationship: 'customer',
    style: 'professional',
    personality_id: 'P07',
    title_vi: 'Lời tri ân từ tâm ý',
    title_en: 'With Deep Appreciation',
    message_vi:
      'Sự tin tưởng và đồng hành của Quý khách là nguồn cảm hứng lớn nhất để chúng tôi không ngừng hoàn thiện từng mẻ rang. Kính chúc Quý khách sức khỏe, bình an và thành công!',
    message_en:
      'Your trust inspires us to refine every single roast. Thank you for being part of our journey — wishing you continued vitality and success.',
    signature_vi: 'Trân trọng,',
    signature_en: 'Sincerely,',
    is_active: true,
  },
  {
    id: 8,
    occasion_code: 'good_morning',
    relationship: 'friend',
    style: 'roar_brand',
    personality_id: 'P01',
    title_vi: 'Khơi bản lĩnh cho ngày mới rực rỡ',
    title_en: 'Ignite Courage This Morning',
    message_vi:
      'Chào buổi sáng! Gửi bạn một làn hương cà phê Tây Nguyên đậm chất riêng để tiếp thêm tỉnh táo, hứng khởi và bản lĩnh chinh phục mọi mục tiêu hôm nay.',
    message_en:
      'Good morning! Sending a bold dose of Vietnamese highland aroma to awaken clarity, courage, and your unmistakable character today.',
    signature_vi: 'Chúc một ngày thật tuyệt,',
    signature_en: 'Have a bold day,',
    is_active: true,
  },
  {
    id: 9,
    occasion_code: 'teachers_day_2011',
    relationship: 'teacher',
    style: 'formal',
    personality_id: 'P05',
    title_vi: 'Tri ân người gieo mầm tri thức',
    title_en: 'Honoring Your Guiding Wisdom',
    message_vi:
      'Nhân ngày Nhà giáo Việt Nam 20/11, kính chúc Thầy/Cô luôn dồi dào sức khỏe, an vui và tiếp tục thắp sáng ngọn lửa tri thức cho thật nhiều thế hệ học trò.',
    message_en:
      'With deepest gratitude on Teachers’ Day — wishing you enduring health, joy, and the timeless reward of every mind you have inspired.',
    signature_vi: 'Kính tặng Thầy/Cô,',
    signature_en: 'With deepest respect,',
    is_active: true,
  },
  {
    id: 10,
    occasion_code: 'grand_opening',
    relationship: 'partner',
    style: 'formal',
    personality_id: 'P08',
    title_vi: 'Khai Trương Hồng Phát · Khởi Đầu Vươn Tầm',
    title_en: 'Grand Opening Prosperity',
    message_vi:
      'Chúc mừng khai trương hồng phát! Chúc thương hiệu mới khởi đầu thuận lợi, khách hàng tấp nập, phát triển bền vững và ngày càng khẳng định dấu ấn riêng.',
    message_en:
      'Warmest congratulations on your grand opening! Wishing you prosperous beginnings, loyal patrons, and a soaring legacy ahead.',
    signature_vi: 'Chúc mừng hồng phát,',
    signature_en: 'Wishing you great success,',
    is_active: true,
  },
  {
    id: 11,
    occasion_code: 'encouragement',
    relationship: 'friend',
    style: 'deep',
    personality_id: 'P01',
    title_vi: 'Nghỉ một nhịp, rồi mình đi tiếp nhé',
    title_en: 'Pause, Breathe, and Rise Again',
    message_vi:
      'Mọi chặng đường đáng giá đều có những đoạn dốc. Mong tách cà phê ấm áp này nhắc bạn rằng bạn mạnh mẽ hơn mình nghĩ rất nhiều — và luôn có người dõi theo ủng hộ bạn.',
    message_en:
      'Every meaningful climb has steep moments. Let this warm cup remind you that you are far stronger than today’s challenge — and never walking alone.',
    signature_vi: 'Luôn bên cạnh bạn,',
    signature_en: 'Always in your corner,',
    is_active: true,
  },
  {
    id: 12,
    occasion_code: 'just_because',
    relationship: 'any',
    style: 'roar_brand',
    personality_id: 'P02',
    title_vi: 'Trao hương vị · Gửi tâm ý',
    title_en: 'Give Coffee. Share Meaning.',
    message_vi:
      'Không cần đợi một dịp thật lớn — chỉ muốn gửi đến bạn một tấm thiệp nhỏ mang hương cà phê Việt Nam cùng lời chúc bình an, trọn vẹn và thật nhiều niềm vui.',
    message_en:
      'No calendar date required — just sending a small wax-sealed note steeped in Vietnamese coffee warmth to brighten your week.',
    signature_vi: 'Gửi tặng bạn,',
    signature_en: 'Thinking of you,',
    is_active: true,
  },
];

// ============================================================================
// 6. 8-QUESTION ROAR COFFEE PERSONALITY QUIZ (Entertainment & Flavor Discovery)
// ============================================================================
export interface PersonalityQuizQuestion {
  id: string;
  question_vi: string;
  question_en: string;
  options: Array<{
    label_vi: string;
    label_en: string;
    weights: Partial<Record<RoarPersonalityGiftProfile['id'], number>>;
  }>;
}

export const ROAR_PERSONALITY_QUIZ: PersonalityQuizQuestion[] = [
  {
    id: 'q1',
    question_vi: 'Buổi sáng lý tưởng của bạn bắt đầu như thế nào?',
    question_en: 'How does your ideal morning begin?',
    options: [
      { label_vi: 'Bắt tay ngay vào mục tiêu lớn với một ly cà phê đậm mạnh', label_en: 'Diving straight into big goals with a bold cup', weights: { P01: 3, P04: 1 } },
      { label_vi: 'Thong thả pha Phin, nhìn dòng cà phê nhỏ giọt chậm rãi', label_en: 'Unhurried Phin drip, savoring quiet depth', weights: { P05: 3, P06: 1 } },
      { label_vi: 'Ghi chép vài ý tưởng mới bên khung cửa sổ sáng', label_en: 'Sketching fresh ideas by a sunlit window', weights: { P03: 3, P02: 1 } },
      { label_vi: 'Không gian tinh giản, im ắng và tách cà phê đặc tuyển', label_en: 'Minimalist calm with a rare reserve pour', weights: { P07: 3, P08: 2 } },
    ],
  },
  {
    id: 'q2',
    question_vi: 'Bạn yêu thích sắc vị nào nhất trong tách cà phê?',
    question_en: 'Which flavor signature speaks to you most?',
    options: [
      { label_vi: 'Đậm sâu, dày vị cacao đắng & hậu ngọt bền bỉ', label_en: 'Bold body, dark cacao, long sweet finish', weights: { P01: 3, P06: 2 } },
      { label_vi: 'Hương hoa trái thanh sáng, chua dịu tinh tế', label_en: 'Bright floral aromatics, delicate citrus lift', weights: { P03: 3, P05: 2 } },
      { label_vi: 'Caramel tròn vị, cân bằng hoàn hảo, uống mỗi ngày đều mê', label_en: 'Balanced roasted caramel, smooth & confident', weights: { P02: 3, P04: 2 } },
      { label_vi: 'Đa tầng sang trọng, dư vị sâu lắng khó quên', label_en: 'Complex, regal layers with an unforgettable finish', weights: { P07: 3, P08: 3 } },
    ],
  },
  {
    id: 'q3',
    question_vi: 'Trong một tập thể hoặc dự án, bạn thường giữ vai trò nào?',
    question_en: 'In a team or gathering, what role comes naturally to you?',
    options: [
      { label_vi: 'Người định hướng, kết nối và truyền năng lượng tự tin', label_en: 'Bringing people together with confident energy', weights: { P02: 3, P08: 1 } },
      { label_vi: 'Người nhìn bức tranh tổng thể và vạch lộ trình dài hạn', label_en: 'Seeing the big picture and charting the horizon', weights: { P04: 3, P08: 2 } },
      { label_vi: 'Người đứng sau kiên định giữ nhịp và hỗ trợ đồng đội hết mình', label_en: 'The steadfast backbone everyone can rely on', weights: { P06: 3, P05: 1 } },
      { label_vi: 'Người tạo đột phá bằng góc nhìn khác biệt và sắc bén', label_en: 'Unlocking fresh angles and inventive breakthroughs', weights: { P03: 3, P07: 1 } },
    ],
  },
  {
    id: 'q4',
    question_vi: 'Khi tặng quà cho người trân quý, điều bạn quan tâm nhất là gì?',
    question_en: 'When choosing a gift for someone you cherish, what matters most?',
    options: [
      { label_vi: 'Sự chỉn chu, sang trọng và dấu ấn độc bản khó trùng lặp', label_en: 'Refined craft and rare, unmistakable taste', weights: { P07: 3, P08: 2 } },
      { label_vi: 'Lời chúc chân thành, chạm đúng tâm tư người nhận', label_en: 'Sincere words that truly speak to their heart', weights: { P05: 2, P06: 3 } },
      { label_vi: 'Bất ngờ thú vị, thiết kế sáng tạo đầy cảm hứng', label_en: 'Delightful surprise and expressive design', weights: { P03: 3, P02: 1 } },
      { label_vi: 'Giá trị thiết thực, truyền động lực bứt phá mỗi ngày', label_en: 'Energizing meaning that fuels their daily ambition', weights: { P01: 3, P04: 2 } },
    ],
  },
  {
    id: 'q5',
    question_vi: 'Phong cách pha chế khiến bạn thấy "đúng gu" nhất?',
    question_en: 'Which brewing ritual feels most like home to you?',
    options: [
      { label_vi: 'Phin truyền thống Việt Nam — đậm chất, kiên nhẫn', label_en: 'Vietnamese Phin — authentic, patient, bold', weights: { P01: 2, P02: 2, P06: 2 } },
      { label_vi: 'Espresso 9 bar chuẩn xác — sắc nét, tốc độ, hiện đại', label_en: 'Precision 9-bar Espresso — crisp & driven', weights: { P04: 3, P01: 1 } },
      { label_vi: 'Pour-Over V60 / Phin giấy — trong trẻo, giàu cảm xúc', label_en: 'Pour-Over V60 / Drip — clean & expressive', weights: { P03: 2, P05: 3 } },
      { label_vi: 'Thưởng thức phiên bản đặc tuyển cùng hộp quà nghi thức', label_en: 'Reserve tasting ritual with curated pairings', weights: { P07: 3, P08: 3 } },
    ],
  },
  {
    id: 'q6',
    question_vi: 'Nếu chọn một bảng màu cho tấm thiệp mang dấu ấn của bạn:',
    question_en: 'Pick a color palette for your signature wax-sealed card:',
    options: [
      { label_vi: 'Đỏ son hoàng gia & Vàng kim di sản', label_en: 'Imperial crimson & heritage gold', weights: { P08: 3, P02: 1 } },
      { label_vi: 'Đen tuyền & Ánh vàng Champagne tối giản', label_en: 'Obsidian black & quiet champagne gold', weights: { P07: 3, P01: 1 } },
      { label_vi: 'Xanh đêm sâu thẳm hoặc Tím trầm trí tuệ', label_en: 'Midnight navy or contemplative twilight', weights: { P04: 2, P05: 3 } },
      { label_vi: 'Nâu đất rang mộc, Cam ấm hoặc Xám bạc tinh tế', label_en: 'Warm terracotta, roasted earth, or silver slate', weights: { P03: 2, P06: 2, P01: 1 } },
    ],
  },
  {
    id: 'q7',
    question_vi: 'Bạn bè thường nhớ đến bạn nhờ phẩm chất nào nhất?',
    question_en: 'What quality do friends admire in you most?',
    options: [
      { label_vi: 'Bản lĩnh thép — dám nghĩ, dám làm, không ngại thử thách', label_en: 'Fearless grit — bold action under pressure', weights: { P01: 3, P04: 1 } },
      { label_vi: 'Ấm áp, hào sảng và luôn mang lại cảm giác an tâm', label_en: 'Warm leadership and generous spirit', weights: { P02: 3, P06: 2 } },
      { label_vi: 'Sâu sắc, tinh tế, nói ít nhưng câu nào cũng đáng suy ngẫm', label_en: 'Thoughtful insight — calm, wise, observant', weights: { P05: 3, P07: 2 } },
      { label_vi: 'Khát vọng vươn tầm, luôn truyền cảm hứng tạo dấu ấn lâu dài', label_en: 'Elevated ambition focused on building a legacy', weights: { P08: 3, P04: 2 } },
    ],
  },
  {
    id: 'q8',
    question_vi: 'Câu tuyên ngôn nào khiến bạn thấy đồng điệu nhất hôm nay?',
    question_en: 'Which statement resonates most with your spirit right now?',
    options: [
      { label_vi: 'Vượt giới hạn. Kiến tạo di sản.', label_en: 'Beyond Limits. Create Your Legacy.', weights: { P08: 4 } },
      { label_vi: 'Đẳng cấp thật sự nằm ở sự tinh tế thầm lặng.', label_en: 'True distinction lives in quiet refinement.', weights: { P07: 4 } },
      { label_vi: 'Mạnh mẽ bứt phá và kiên định tới đích.', label_en: 'Break through boldly and stay true to the path.', weights: { P01: 2, P06: 2, P04: 2 } },
      { label_vi: 'Sáng tạo không ngừng, lan tỏa năng lượng tích cực.', label_en: 'Create freely and uplift everyone around you.', weights: { P03: 2, P02: 2, P05: 2 } },
    ],
  },
];

export function scorePersonalityQuiz(
  answers: Record<string, number>
): { primary: RoarPersonalityGiftProfile; secondary: RoarPersonalityGiftProfile; scores: Record<string, number> } {
  const scores: Record<string, number> = {};
  for (const p of ROAR_8_PERSONALITIES) scores[p.id] = 0;

  for (const q of ROAR_PERSONALITY_QUIZ) {
    const idx = answers[q.id];
    if (typeof idx === 'number' && q.options[idx]) {
      const weights = q.options[idx].weights;
      for (const [pid, w] of Object.entries(weights)) {
        scores[pid] = (scores[pid] || 0) + Number(w || 0);
      }
    }
  }

  const ranked = [...ROAR_8_PERSONALITIES].sort((a, b) => (scores[b.id] || 0) - (scores[a.id] || 0));
  return {
    primary: ranked[0] || ROAR_8_PERSONALITIES[7],
    secondary: ranked[1] || ROAR_8_PERSONALITIES[1],
    scores,
  };
}

// ============================================================================
// 7. COMMUNITY ACHIEVEMENTS & RELATIONSHIPS / STYLES LABELS
// ============================================================================
export const GIFT_RELATIONSHIP_OPTIONS: Array<{ key: GreetingRelationship; vi: string; en: string }> = [
  { key: 'friend', vi: 'Bạn bè', en: 'Friend' },
  { key: 'lover', vi: 'Người yêu', en: 'Partner / Sweetheart' },
  { key: 'spouse', vi: 'Vợ / Chồng', en: 'Spouse' },
  { key: 'parents', vi: 'Cha mẹ', en: 'Parents' },
  { key: 'sibling', vi: 'Anh chị em', en: 'Sibling' },
  { key: 'colleague', vi: 'Đồng nghiệp', en: 'Colleague' },
  { key: 'manager', vi: 'Cấp trên', en: 'Manager / Leader' },
  { key: 'employee', vi: 'Nhân viên', en: 'Team Member' },
  { key: 'customer', vi: 'Khách hàng', en: 'Valued Client' },
  { key: 'partner', vi: 'Đối tác', en: 'Business Partner' },
  { key: 'teacher', vi: 'Thầy cô', en: 'Teacher / Mentor' },
  { key: 'special', vi: 'Người đặc biệt', en: 'Someone Special' },
];

export const GIFT_STYLE_OPTIONS: Array<{ key: GreetingStyle; vi: string; en: string }> = [
  { key: 'roar_brand', vi: 'Phong cách ROAR Coffee', en: 'ROAR Coffee Signature' },
  { key: 'warm', vi: 'Tình cảm', en: 'Warm & Heartfelt' },
  { key: 'formal', vi: 'Trang trọng', en: 'Formal & Gracious' },
  { key: 'refined', vi: 'Tinh tế', en: 'Refined & Subtle' },
  { key: 'inspiring', vi: 'Truyền cảm hứng', en: 'Inspiring' },
  { key: 'professional', vi: 'Chuyên nghiệp', en: 'Professional' },
  { key: 'romantic', vi: 'Lãng mạn', en: 'Romantic' },
  { key: 'humorous', vi: 'Hài hước', en: 'Playful & Witty' },
  { key: 'youthful', vi: 'Trẻ trung', en: 'Modern & Fresh' },
  { key: 'concise', vi: 'Ngắn gọn', en: 'Concise' },
  { key: 'deep', vi: 'Sâu sắc', en: 'Deep & Meaningful' },
];

export const GIFT_ACHIEVEMENTS = [
  { key: 'first_gift', name_vi: 'First Gift · Dấu Sáp Đầu Tiên', name_en: 'First Gift', desc_vi: 'Đóng dấu sáp và gửi đi tấm thiệp ROAR đầu tiên', desc_en: 'Seal and share your very first ROAR card', threshold: 1 },
  { key: 'warm_heart', name_vi: 'Warm Heart · Lan Tỏa Tâm Ý', name_en: 'Warm Heart', desc_vi: 'Gửi ít nhất 3 tấm thiệp tới những người trân quý', desc_en: 'Send at least 3 heartfelt ROAR cards', threshold: 3 },
  { key: 'coffee_friend', name_vi: 'Coffee Friend · Bạn Hiền Cà Phê', name_en: 'Coffee Friend', desc_vi: 'Gửi thiệp kèm gợi ý cà phê hoặc thiệp cảm ơn', desc_en: 'Pair a card with coffee recommendations or a thank-you note', threshold: 1 },
  { key: 'personality_explorer', name_vi: 'ROAR Personality Explorer', name_en: 'ROAR Personality Explorer', desc_vi: 'Hoàn thành bài khám phá 8 cá tính cà phê ROAR', desc_en: 'Complete the 8 ROAR Personalities discovery quiz', threshold: 1 },
  { key: 'collector_8', name_vi: 'Collector of 8 Personalities', name_en: 'Collector of 8 Personalities', desc_vi: 'Sưu tầm dấu sáp từ nhiều cá tính ROAR khác nhau', desc_en: 'Explore and seal cards across ROAR personalities', threshold: 4 },
] as const;

export function getTemplateByCode(
  code?: string | null,
  list: GiftTemplateItem[] = DEFAULT_GIFT_TEMPLATES
): GiftTemplateItem {
  if (!code) return list[0] || DEFAULT_GIFT_TEMPLATES[0];
  const lower = String(code).toLowerCase();
  if (lower === 'gold') return list.find((t) => t.code === 'black_gold') || DEFAULT_GIFT_TEMPLATES[0];
  if (lower === 'emerald') return list.find((t) => t.code === 'forest_green') || DEFAULT_GIFT_TEMPLATES[1];
  if (lower === 'cream') return list.find((t) => t.code === 'natural_cream') || DEFAULT_GIFT_TEMPLATES[2];
  return list.find((t) => t.code === code) || DEFAULT_GIFT_TEMPLATES.find((t) => t.code === code) || list[0] || DEFAULT_GIFT_TEMPLATES[0];
}

export function getSealFinishSpec(key?: string | null): WaxSealFinishSpec {
  return WAX_SEAL_FINISHES.find((f) => f.key === key) || WAX_SEAL_FINISHES[0];
}

export function getPersonalityById(id?: string | null): RoarPersonalityGiftProfile | null {
  if (!id) return null;
  const upper = String(id).toUpperCase();
  return ROAR_8_PERSONALITIES.find((p) => p.id === upper || p.slug === String(id).toLowerCase()) || null;
}

export function getOccasionByCode(
  code?: string | null,
  list: GiftOccasionItem[] = DEFAULT_GIFT_OCCASIONS
): GiftOccasionItem {
  return list.find((o) => o.code === code) || DEFAULT_GIFT_OCCASIONS[0];
}
