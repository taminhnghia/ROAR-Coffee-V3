export type CrmTriggerType =
  | 'welcome_new_member'
  | 'repurchase_reminder_21d'
  | 'winback_inactive_30d'
  | 'post_purchase_thankyou'
  | 'vip_tier_upgrade'
  | 'no_order_yet'
  | 'birthday_club'
  | 'subscription_active'
  | 'all_members';

export interface CrmRuleRecord {
  id: number;
  rule_key: string;
  name_vi: string;
  name_en: string;
  trigger_type: CrmTriggerType | string;
  days_threshold: number;
  voucher_code: string;
  bonus_points: number;
  title_vi: string;
  title_en: string;
  message_vi: string;
  message_en: string;
  link_url: string;
  active: number;
  last_run_at: string | null;
  total_sent: number;
  eligibleCount?: number;
  updated_at?: string;
  created_at?: string;
}

export interface CrmRunRecord {
  id: number;
  run_id?: string;
  rule_key: string;
  rule_name: string;
  matched_count: number;
  sent_count: number;
  actor_email: string;
  summary_text: string;
  created_at: string;
}

export const CRM_TRIGGER_OPTIONS: Array<{
  value: CrmTriggerType;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
}> = [
  {
    value: 'welcome_new_member',
    labelVi: 'Thành viên mới đăng ký',
    labelEn: 'New Member Registration',
    descVi: 'Lọc khách mới tạo tài khoản trong ngưỡng ngày cấu hình.',
    descEn: 'Targets members registered within the configured day window.',
  },
  {
    value: 'repurchase_reminder_21d',
    labelVi: 'Nhắc đặt lại theo chu kỳ hết hạt',
    labelEn: 'Repurchase Cycle Reminder',
    descVi: 'Lọc khách đã từng mua hàng nhưng chưa đặt lại sau N ngày.',
    descEn: 'Targets past buyers who have not reordered in N days.',
  },
  {
    value: 'winback_inactive_30d',
    labelVi: 'Kích hoạt lại khách lâu chưa ghé',
    labelEn: 'Inactive Member Win-Back',
    descVi: 'Lọc thành viên không phát sinh đơn hàng trong N ngày gần nhất.',
    descEn: 'Targets members with zero orders in the last N days.',
  },
  {
    value: 'post_purchase_thankyou',
    labelVi: 'Chăm sóc & hướng dẫn sau mua',
    labelEn: 'Post-Purchase Follow-Up',
    descVi: 'Lọc khách vừa có đơn xác nhận / hoàn tất trong N ngày gần đây.',
    descEn: 'Targets members with confirmed/completed orders in recent N days.',
  },
  {
    value: 'vip_tier_upgrade',
    labelVi: 'Đặc quyền thành viên VIP',
    labelEn: 'VIP Tier Exclusive Care',
    descVi: 'Lọc toàn bộ hội viên hạng ROAR Silver, Gold và Reserve.',
    descEn: 'Targets ROAR Silver, Gold, and Reserve loyalty members.',
  },
  {
    value: 'no_order_yet',
    labelVi: 'Đã đăng ký nhưng chưa mua đơn đầu',
    labelEn: 'Registered Without First Order',
    descVi: 'Lọc tài khoản thành viên chưa phát sinh đơn hàng nào.',
    descEn: 'Targets registered accounts with zero orders so far.',
  },
  {
    value: 'birthday_club',
    labelVi: 'Sinh nhật & Tri ân định kỳ tháng',
    labelEn: 'Birthday Club & Monthly Appreciation',
    descVi: 'Lọc thành viên đủ điều kiện nhận quà tri ân tháng sinh nhật.',
    descEn: 'Targets members eligible for monthly birthday club perks.',
  },
  {
    value: 'subscription_active',
    labelVi: 'Khách gói giao cà phê định kỳ',
    labelEn: 'Active Coffee Subscribers',
    descVi: 'Lọc khách đang dùng gói giao hạt định kỳ để nhắc lịch rang mới.',
    descEn: 'Targets active coffee subscription members before next roast.',
  },
  {
    value: 'all_members',
    labelVi: 'Toàn bộ thành viên ROAR Club',
    labelEn: 'All ROAR Club Members',
    descVi: 'Gửi chiến dịch CSKH tới toàn bộ tài khoản thành viên (trừ Admin).',
    descEn: 'Targets all non-admin registered members.',
  },
];

export const VALID_CRM_TRIGGERS = new Set<string>(CRM_TRIGGER_OPTIONS.map((o) => o.value));

export function sanitizeRuleKey(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  if (cleaned.length >= 4) return cleaned;
  return `crm_rule_${Date.now().toString(36)}`;
}

export function getDefaultCrmRules(): CrmRuleRecord[] {
  return [
    {
      id: 1,
      rule_key: 'welcome_new_member',
      name_vi: 'Chào mừng thành viên mới & Tặng mã đơn đầu',
      name_en: 'Welcome New Members & First-Order Perk',
      trigger_type: 'welcome_new_member',
      days_threshold: 7,
      voucher_code: 'ROARWELCOME10',
      bonus_points: 20,
      title_vi: 'Chào mừng bạn đến với đại gia đình ROAR COFFEE!',
      title_en: 'Welcome to the ROAR COFFEE Community!',
      message_vi:
        'Cảm ơn bạn đã đăng ký thành viên ROAR. Tặng bạn +20 điểm thưởng và mã ưu đãi đơn hàng đầu tiên — khám phá ngay các dòng hạt rang tươi hôm nay!',
      message_en:
        'Thank you for joining ROAR. Enjoy +20 bonus points and a welcome offer for your very first fresh-roast order!',
      link_url: '/shop',
      active: 1,
      last_run_at: null,
      total_sent: 0,
    },
    {
      id: 2,
      rule_key: 'repurchase_reminder_21d',
      name_vi: 'Nhắc đặt lại hạt rang mới (Chu kỳ 21 ngày)',
      name_en: 'Fresh Bean Repurchase Reminder (21-Day Cycle)',
      trigger_type: 'repurchase_reminder_21d',
      days_threshold: 21,
      voucher_code: 'ROARCARE10',
      bonus_points: 15,
      title_vi: 'Hũ cà phê ở nhà sắp hết chưa? Rang mẻ mới tặng bạn -10%!',
      title_en: 'Running low on beans? Fresh roast ready with 10% OFF!',
      message_vi:
        'Đã gần 3 tuần kể từ đơn hàng trước — ROAR vừa ra mẻ rang mới cực thơm! Dùng mã ROARCARE10 giảm 10% và nhận ngay +15 điểm chăm sóc.',
      message_en:
        'It has been ~3 weeks since your last bag — a fresh batch just came off the roaster! Use ROARCARE10 for 10% OFF plus +15 bonus points.',
      link_url: '/account?tab=dashboard',
      active: 1,
      last_run_at: null,
      total_sent: 0,
    },
    {
      id: 3,
      rule_key: 'winback_inactive_30d',
      name_vi: 'Kích hoạt lại khách hàng vắng mặt (>30 ngày)',
      name_en: 'Win-Back Inactive Members (30+ Days)',
      trigger_type: 'winback_inactive_30d',
      days_threshold: 30,
      voucher_code: 'ROARSEASON15',
      bonus_points: 30,
      title_vi: 'ROAR COFFEE nhớ bạn! Gửi tặng mã -15% & +30 điểm thưởng',
      title_en: 'We miss you at ROAR COFFEE! Here is 15% OFF & +30 pts',
      message_vi:
        'Lâu rồi chưa thấy bạn ghé thưởng thức cà phê mới. Nhận ngay +30 điểm ROAR và mã ROARSEASON15 (-15%) áp dụng cho mọi sản phẩm & combo mùa này.',
      message_en:
        'It has been a while! Enjoy +30 bonus points and code ROARSEASON15 for 15% OFF any fresh roast or seasonal combo.',
      link_url: '/promotions',
      active: 1,
      last_run_at: null,
      total_sent: 0,
    },
    {
      id: 4,
      rule_key: 'post_purchase_care',
      name_vi: 'Chăm sóc sau mua hàng & Gợi ý công thức pha chuẩn',
      name_en: 'Post-Purchase Care & Brew Guide Follow-Up',
      trigger_type: 'post_purchase_thankyou',
      days_threshold: 3,
      voucher_code: '',
      bonus_points: 10,
      title_vi: 'Cảm ơn đơn hàng ROAR của bạn — Xem mẹo pha chuẩn vị quán!',
      title_en: 'Thank you for your ROAR order — Unlock Barista Brew Tips!',
      message_vi:
        'Hy vọng bạn hài lòng với mẻ cà phê mới nhận. Ghé Cẩm nang pha chế 25 bài để chiết xuất trọn vị thơm ngon nhất — tặng thêm +10 điểm tri ân!',
      message_en:
        'Hope you are loving your fresh roast! Check out our 25 Brewing Guides for optimal extraction — plus +10 thank-you points!',
      link_url: '/brewing-handbook',
      active: 1,
      last_run_at: null,
      total_sent: 0,
    },
    {
      id: 5,
      rule_key: 'vip_gold_reserve_perk',
      name_vi: 'Chăm sóc VIP Hạng Bạc / Vàng / Thượng Hạng',
      name_en: 'VIP Silver / Gold / Reserve Exclusive Care',
      trigger_type: 'vip_tier_upgrade',
      days_threshold: 14,
      voucher_code: 'ROARFESTIVE20',
      bonus_points: 50,
      title_vi: 'Đặc quyền Thành viên VIP ROAR: Giảm 20% Combo Thượng Hạng',
      title_en: 'ROAR VIP Member Exclusive: 20% OFF Reserve Combos',
      message_vi:
        'Tri ân thành viên thân thiết ROAR CLUB: Tặng +50 điểm thưởng và quyền ưu tiên mã ROARFESTIVE20 (-20%) cho bộ sưu tập mùa lễ hội.',
      message_en:
        'Thank you for being a ROAR VIP member: enjoy +50 bonus points and priority access to ROARFESTIVE20 (20% OFF).',
      link_url: '/promotions',
      active: 1,
      last_run_at: null,
      total_sent: 0,
    },
    {
      id: 6,
      rule_key: 'no_order_activation',
      name_vi: 'Nhắc thành viên đã đăng ký nhưng chưa phát sinh đơn',
      name_en: 'Convert Registered Members Without Orders',
      trigger_type: 'no_order_yet',
      days_threshold: 5,
      voucher_code: 'ROARCARE10',
      bonus_points: 25,
      title_vi: 'Đừng bỏ lỡ ưu đãi thành viên mới & Combo thử vị ROAR!',
      title_en: 'Try Your First ROAR Roast with 10% OFF + 25 Bonus Points',
      message_vi:
        'Bạn đã tạo tài khoản ROAR nhưng chưa thử ly cà phê đầu tiên? Chọn ngay gu pha yêu thích và áp mã ROARCARE10 để nhận ưu đãi ngay hôm nay.',
      message_en:
        'Ready for your first ROAR cup? Pick your taste profile and apply ROARCARE10 for an instant member discount today.',
      link_url: '/shop',
      active: 1,
      last_run_at: null,
      total_sent: 0,
    },
    {
      id: 7,
      rule_key: 'birthday_month_gift',
      name_vi: 'Quà sinh nhật tháng & Tri ân Hội viên ROAR Club',
      name_en: 'Birthday Club Monthly Gift & Loyalty Perk',
      trigger_type: 'birthday_club',
      days_threshold: 30,
      voucher_code: 'ROARBIRTHDAY20',
      bonus_points: 40,
      title_vi: 'Chúc mừng sinh nhật rực rỡ! ROAR tặng bạn -20% & +40 điểm',
      title_en: 'Happy Birthday from ROAR! Enjoy 20% OFF & +40 Bonus Points',
      message_vi:
        'Chúc bạn tuổi mới thật nhiều năng lượng cùng hương cà phê Cao Nguyên! Áp mã ROARBIRTHDAY20 để giảm 20% đơn hàng yêu thích trong tháng này.',
      message_en:
        'Wishing you an inspiring year ahead! Redeem ROARBIRTHDAY20 for 20% OFF your favorite roast this month plus +40 loyalty points.',
      link_url: '/account?tab=passport',
      active: 1,
      last_run_at: null,
      total_sent: 0,
    },
    {
      id: 8,
      rule_key: 'subscription_refill_care',
      name_vi: 'Chăm sóc gói giao hạt định kỳ (Auto-Restock)',
      name_en: 'Subscription Auto-Restock & Roast Care',
      trigger_type: 'subscription_active',
      days_threshold: 14,
      voucher_code: 'ROARSUB15',
      bonus_points: 20,
      title_vi: 'Mẻ rang định kỳ của bạn sắp khởi hành — Quà tri ân +20 điểm!',
      title_en: 'Your Scheduled Fresh Roast Is Coming — +20 Bonus Points!',
      message_vi:
        'Cảm ơn bạn đã đồng hành cùng gói giao cà phê định kỳ ROAR. Bạn có thể linh hoạt đổi gu hạt hoặc tặng thêm gói quà bằng mã ROARSUB15 (-15%).',
      message_en:
        'Thank you for subscribing to fresh ROAR roasts! Customize your grind anytime or gift a friend 15% OFF with ROARSUB15.',
      link_url: '/subscriptions',
      active: 1,
      last_run_at: null,
      total_sent: 0,
    },
  ];
}
