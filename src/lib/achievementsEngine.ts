export interface AvatarFrameSpec {
  id: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  ringClass: string;
  badgeBg: string;
  badgeText: string;
  unlockHintVi: string;
  unlockHintEn: string;
  requiredPoints: number;
}

export interface MemberTitleSpec {
  id: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
  pillClass: string;
  requiredOrders: number;
}

export interface AchievementSpec {
  id: string;
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  category: 'brew' | 'shop' | 'community' | 'vip';
  rewardPoints: number;
  iconKey: string;
  target: number;
}

export const ROAR_AVATAR_FRAMES: AvatarFrameSpec[] = [
  {
    id: 'heritage_emerald',
    nameVi: 'Khung Di Sản Xanh ROAR',
    nameEn: 'ROAR Heritage Emerald',
    descVi: 'Viền xanh lục bảo nguyên bản dành cho mọi thành viên ROAR CLUB.',
    descEn: 'Signature emerald heritage ring for every ROAR CLUB member.',
    ringClass: 'ring-4 ring-[#00552B] shadow-[0_0_0_2px_#C6A667]',
    badgeBg: 'bg-[#00552B]',
    badgeText: 'text-[#F8F5EF]',
    unlockHintVi: 'Mở khóa mặc định cho thành viên',
    unlockHintEn: 'Unlocked by default for members',
    requiredPoints: 0,
  },
  {
    id: 'champagne_gold',
    nameVi: 'Khung Hoàng Kim Champagne',
    nameEn: 'Champagne Gold Crest',
    descVi: 'Ánh vàng champagne sang trọng cho người sành cà phê rang mộc.',
    descEn: 'Metallic champagne gold border for devoted pure-roast connoisseurs.',
    ringClass: 'ring-4 ring-[#C6A667] shadow-[0_0_16px_rgba(198,166,103,0.65)]',
    badgeBg: 'bg-gradient-to-r from-[#B8924A] to-[#E6C987]',
    badgeText: 'text-[#111111]',
    unlockHintVi: 'Mở khóa từ 50 điểm ROAR hoặc 1 thành tựu',
    unlockHintEn: 'Unlocks at 50 ROAR points or 1 achievement',
    requiredPoints: 50,
  },
  {
    id: 'panther_reserve',
    nameVi: 'Khung Báo Đen Reserve',
    nameEn: 'Black Panther Reserve',
    descVi: 'Hào quang Obsidian viền kim loại quý biểu trưng cho dòng Signature Reserve.',
    descEn: 'Obsidian & gold aura celebrating our flagship Signature Reserve.',
    ringClass: 'ring-4 ring-[#111111] shadow-[0_0_0_3px_#C6A667,0_0_18px_rgba(0,0,0,0.5)]',
    badgeBg: 'bg-[#111111] border border-[#C6A667]',
    badgeText: 'text-[#E6C987]',
    unlockHintVi: 'Mở khóa từ 200 điểm ROAR hoặc hạng Bạc+',
    unlockHintEn: 'Unlocks at 200 ROAR points or Silver+ tier',
    requiredPoints: 200,
  },
  {
    id: 'imperial_dragon',
    nameVi: 'Khung Rồng Thăng Long',
    nameEn: 'Imperial Dragon Frame',
    descVi: 'Khung danh giá bậc nhất với hào quang Lục Bảo & Vàng Hoàng Gia.',
    descEn: 'Prestigious dual-tone emerald and imperial gold crest.',
    ringClass: 'ring-4 ring-[#E6C987] shadow-[0_0_0_3px_#003D25,0_0_22px_rgba(198,166,103,0.75)]',
    badgeBg: 'bg-gradient-to-r from-[#003D25] via-[#00552B] to-[#C6A667]',
    badgeText: 'text-white',
    unlockHintVi: 'Mở khóa từ 500 điểm ROAR hoặc hạng Vàng+',
    unlockHintEn: 'Unlocks at 500 ROAR points or Gold+ tier',
    requiredPoints: 500,
  },
  {
    id: 'phin_artisan',
    nameVi: 'Khung Nghệ Nhân Phin Việt',
    nameEn: 'Vietnamese Phin Artisan',
    descVi: 'Tôn vinh những đôi tay am hiểu kỹ thuật chiết xuất Phin và Espresso.',
    descEn: 'Honoring masters of Vietnamese Phin and Espresso extraction.',
    ringClass: 'ring-4 ring-amber-600 shadow-[0_0_16px_rgba(217,119,6,0.5)]',
    badgeBg: 'bg-amber-700',
    badgeText: 'text-amber-50',
    unlockHintVi: 'Mở khóa khi trải nghiệm Coffee Lab',
    unlockHintEn: 'Unlocks via Coffee Lab tools',
    requiredPoints: 0,
  },
  {
    id: 'highland_1500m',
    nameVi: 'Khung Cao Nguyên 1500m',
    nameEn: 'Highland 1500m Mist',
    descVi: 'Sắc xanh sương mù Cầu Đất & đại ngàn Tây Nguyên thanh khiết.',
    descEn: 'Misty Cau Dat highland teal aura for Arabica explorers.',
    ringClass: 'ring-4 ring-teal-600 shadow-[0_0_16px_rgba(13,148,136,0.5)]',
    badgeBg: 'bg-teal-700',
    badgeText: 'text-teal-50',
    unlockHintVi: 'Mở khóa khi hoàn thành 2+ thành tựu',
    unlockHintEn: 'Unlocks after 2+ achievements',
    requiredPoints: 0,
  },
];

export const ROAR_MEMBER_TITLES: MemberTitleSpec[] = [
  {
    id: 'phin_keeper',
    titleVi: 'Nghệ Nhân Phin Việt',
    titleEn: 'Phin Craft Keeper',
    descVi: 'Người gìn giữ nghi thức pha phin đậm bản lĩnh mỗi sáng.',
    descEn: 'Guardian of the authentic Vietnamese morning Phin ritual.',
    pillClass: 'bg-[#00552B] text-[#F8F5EF] border border-[#C6A667]/50',
    requiredOrders: 0,
  },
  {
    id: 'roast_master',
    titleVi: 'Bậc Thầy Rang Mộc',
    titleEn: 'Pure Roast Master',
    descVi: 'Am hiểu biểu đồ nhiệt rang, First Crack và hương vị nguyên bản.',
    descEn: 'Connoisseur of roast curves, first crack, and pure flavor.',
    pillClass: 'bg-amber-900 text-amber-100 border border-amber-400/50',
    requiredOrders: 0,
  },
  {
    id: 'highland_ambassador',
    titleVi: 'Đại Sứ Cao Nguyên',
    titleEn: 'Highland Ambassador',
    descVi: 'Lan tỏa văn hóa cà phê Buôn Ma Thuột & Cầu Đất tới cộng đồng.',
    descEn: 'Spreading Vietnamese highland coffee culture across the community.',
    pillClass: 'bg-gradient-to-r from-[#003D25] to-[#006B3A] text-[#E6C987] border border-[#C6A667]/60',
    requiredOrders: 0,
  },
  {
    id: 'crema_guardian',
    titleVi: 'Người Gác Đền Crema',
    titleEn: 'Crema Guardian',
    descVi: 'Chuyên gia săn lớp crema hổ phách và cân bằng chiết xuất.',
    descEn: 'Devoted seeker of tiger-stripe crema and balanced extraction.',
    pillClass: 'bg-[#1A1A1A] text-[#E6C987] border border-[#C6A667]/60',
    requiredOrders: 1,
  },
  {
    id: 'gift_patron',
    titleVi: 'Nhà Bảo Trợ Quà Tặng',
    titleEn: 'Executive Gift Patron',
    descVi: 'Gửi trao hương vị ROAR đến đối tác, bạn bè và người thân.',
    descEn: 'Sharing ROAR coffee gifts with partners and loved ones.',
    pillClass: 'bg-[#C6A667] text-[#111111] border border-[#8E6F36]',
    requiredOrders: 1,
  },
  {
    id: 'sovereign_vip',
    titleVi: 'Thành Viên Hoàng Kim ROAR',
    titleEn: 'ROAR Sovereign VIP',
    descVi: 'Danh hiệu tinh hoa dành cho khách hàng gắn bó lâu dài.',
    descEn: 'Elite distinction for long-standing ROAR Reserve patrons.',
    pillClass: 'bg-gradient-to-r from-[#C6A667] via-[#F3D79B] to-[#B8924A] text-[#111111] border border-[#8E6F36]',
    requiredOrders: 3,
  },
];

export const ROAR_ACHIEVEMENTS: AchievementSpec[] = [
  { id: 'first_signup', nameVi: 'Gia Nhập Bản Lĩnh ROAR', nameEn: 'Joined the ROAR Club', descVi: 'Kích hoạt tài khoản thành viên ROAR CLUB.', descEn: 'Activated your ROAR CLUB member account.', category: 'vip', rewardPoints: 50, iconKey: 'shield', target: 1 },
  { id: 'first_order', nameVi: 'Tách Cà Phê Đầu Tiên', nameEn: 'First ROAR Order', descVi: 'Hoàn thành đơn hàng cà phê hoặc E-Voucher đầu tiên.', descEn: 'Completed your first coffee or E-Voucher order.', category: 'shop', rewardPoints: 100, iconKey: 'bag', target: 1 },
  { id: 'loyal_collector', nameVi: 'Nhà Sưu Tầm Cao Nguyên', nameEn: 'Highland Collector', descVi: 'Tích lũy từ 3 đơn hàng tại ROAR COFFEE.', descEn: 'Reach 3 completed orders at ROAR COFFEE.', category: 'shop', rewardPoints: 250, iconKey: 'crown', target: 3 },
  { id: 'roast_explorer', nameVi: 'Nghệ Nhân Phòng Rang Ảo', nameEn: 'Virtual Roast Explorer', descVi: 'Khám phá Coffee Lab, Phòng Rang Ảo hoặc Bác Sĩ Pha Chế.', descEn: 'Explore Coffee Lab, Virtual Roast Lab, or Barista Doctor.', category: 'brew', rewardPoints: 80, iconKey: 'flame', target: 1 },
  { id: 'voice_routine', nameVi: 'Nhịp Sinh Học Khoa Học', nameEn: 'Smart Coffee Routine', descVi: 'Thiết lập lịch nhắc pha cà phê / uống nước bằng giọng nói.', descEn: 'Configure smart voice reminders for brewing & hydration.', category: 'brew', rewardPoints: 60, iconKey: 'mic', target: 1 },
  { id: 'wallet_vip', nameVi: 'Chủ Nhân Ví ROAR', nameEn: 'ROAR Wallet Patron', descVi: 'Sở hữu số dư hoặc giao dịch thanh toán qua Ví ROAR.', descEn: 'Use ROAR Member Wallet for seamless checkout.', category: 'vip', rewardPoints: 120, iconKey: 'wallet', target: 1 },
  { id: 'community_spirit', nameVi: 'Hồn Cà Phê Cộng Đồng', nameEn: 'Community Spirit', descVi: 'Tham gia bình chọn, thử nếm hoặc bộ lạc linh vật.', descEn: 'Join daily polls, cupping room, or mascot clan wars.', category: 'community', rewardPoints: 90, iconKey: 'users', target: 1 },
  { id: 'nps_reviewer', nameVi: 'Người Góp Ý Chân Thành', nameEn: 'Trusted Reviewer', descVi: 'Gửi khảo sát hài lòng sau bán NPS giúp ROAR nâng tầm.', descEn: 'Submit a post-sale NPS satisfaction survey.', category: 'community', rewardPoints: 70, iconKey: 'heart', target: 1 },
];

export interface EquippedProfileCosmetics {
  frameId: string;
  titleId: string;
  claimedIds: string[];
}

const COSMETICS_KEY = 'roar_equipped_frame_title_v1';
export const ACHIEVEMENTS_SYNC_EVENT = 'roar-achievements-sync';

export function loadEquippedCosmetics(): EquippedProfileCosmetics {
  if (typeof window === 'undefined') {
    return { frameId: 'heritage_emerald', titleId: 'phin_keeper', claimedIds: ['first_signup'] };
  }
  try {
    const raw = window.localStorage.getItem(COSMETICS_KEY);
    if (!raw) return { frameId: 'heritage_emerald', titleId: 'phin_keeper', claimedIds: ['first_signup'] };
    const parsed = JSON.parse(raw) as Partial<EquippedProfileCosmetics>;
    return {
      frameId: parsed.frameId || 'heritage_emerald',
      titleId: parsed.titleId || 'phin_keeper',
      claimedIds: Array.isArray(parsed.claimedIds) ? parsed.claimedIds : ['first_signup'],
    };
  } catch {
    return { frameId: 'heritage_emerald', titleId: 'phin_keeper', claimedIds: ['first_signup'] };
  }
}

export function saveEquippedCosmetics(next: EquippedProfileCosmetics): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COSMETICS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(ACHIEVEMENTS_SYNC_EVENT, { detail: next }));
  } catch {
    // ignore
  }
}

export function getAvatarFrameById(id: string): AvatarFrameSpec {
  return ROAR_AVATAR_FRAMES.find((f) => f.id === id) || ROAR_AVATAR_FRAMES[0];
}

export function getMemberTitleById(id: string): MemberTitleSpec {
  return ROAR_MEMBER_TITLES.find((t) => t.id === id) || ROAR_MEMBER_TITLES[0];
}
