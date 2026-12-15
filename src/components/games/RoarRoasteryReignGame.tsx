import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  Coins,
  Crown,
  Flame,
  Gift,
  Heart,
  Infinity as InfinityIcon,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sprout,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';

interface GameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

type Phase = 'TITLE_MENU' | 'PLAYING' | 'CROWN_CHECKPOINT' | 'GAME_OVER';
type CampaignTier = 'classic' | 'empire';
type SkillKey = 'qGrader' | 'festival' | 'reserve';

interface Meters {
  quality: number;
  community: number;
  treasury: number;
  farm: number;
}

interface DecisionChoice {
  labelVi: string;
  labelEn: string;
  delta: Partial<Meters>;
  noteVi: string;
  noteEn: string;
}

interface DilemmaCard {
  id: string;
  era: 1 | 2 | 3 | 4;
  roleVi: string;
  roleEn: string;
  promptVi: string;
  promptEn: string;
  left: DecisionChoice;
  right: DecisionChoice;
}

interface EraDef {
  id: 1 | 2 | 3 | 4;
  nameVi: string;
  nameEn: string;
  bonus: number;
}

const ERAS: EraDef[] = [
  { id: 1, nameVi: 'Quán Khởi Nghiệp', nameEn: 'Startup Café', bonus: 0 },
  { id: 2, nameVi: 'Xưởng Rang Tây Nguyên', nameEn: 'Highland Roastery', bonus: 80 },
  { id: 3, nameVi: 'Chuỗi ROAR Toàn Quốc', nameEn: 'National ROAR Chain', bonus: 140 },
  { id: 4, nameVi: 'Đế Chế Xuất Khẩu', nameEn: 'Global Export Empire', bonus: 220 },
];

const DILEMMAS: DilemmaCard[] = [
  // ERA 1: Startup Café
  {
    id: 'cau_dat_frost',
    era: 1,
    roleVi: 'Nông Hộ Cầu Đất',
    roleEn: 'Cau Dat Grower',
    promptVi: 'Sương muối bất ngờ ập xuống vườn Arabica! Bạn có ứng trước 30% ngân quỹ hỗ trợ lưới che sương không?',
    promptEn: 'Unexpected frost hits the Cau Dat Arabica ridge! Advance 30% treasury for thermal nets?',
    left: {
      labelVi: 'Ứng quỹ cứu vườn',
      labelEn: 'Fund frost nets',
      delta: { treasury: -16, farm: +18, quality: +10 },
      noteVi: 'Vườn Arabica sống sót ngoạn mục, vụ mùa đạt điểm Q-Grade cao!',
      noteEn: 'Harvest saved with top-scoring parchment beans!',
    },
    right: {
      labelVi: 'Giữ tiền, mua hạt ngoài',
      labelEn: 'Save cash, source elsewhere',
      delta: { treasury: +12, farm: -18, quality: -10 },
      noteVi: 'Ngân quỹ dư dả nhưng nông hộ thất vọng và hương vị giảm độ tinh khiết.',
      noteEn: 'Treasury stays plump, but grower trust and cup clarity dip.',
    },
  },
  {
    id: 'viral_salt_coffee',
    era: 1,
    roleVi: 'Trưởng Barista',
    roleEn: 'Head Barista',
    promptVi: 'Clip Cà Phê Muối Kem Bơ của ROAR vừa lên top trending! Khách xếp hàng dài 40m ngoài cửa.',
    promptEn: 'ROAR Salted Cream Coffee just went viral! A 40-meter queue formed outside.',
    left: {
      labelVi: 'Pha nhanh để kịp đơn',
      labelEn: 'Speed up extraction',
      delta: { treasury: +18, community: +10, quality: -16 },
      noteVi: 'Doanh thu nổ lớn nhưng một vài tách chiết xuất hơi loãng.',
      noteEn: 'Revenue surges, though a few rushed cups lose balance.',
    },
    right: {
      labelVi: 'Giữ chuẩn từng shot + phát mẫu thử',
      labelEn: 'Keep strict brew + serve samples',
      delta: { quality: +14, community: +14, treasury: -12 },
      noteVi: 'Khách khen nức nở dù phải đợi thêm 5 phút!',
      noteEn: 'Guests rave about the craft despite the short wait!',
    },
  },
  {
    id: 'neighbor_card',
    era: 1,
    roleVi: 'Quản Lý Cộng Đồng',
    roleEn: 'Community Lead',
    promptVi: 'Cư dân chung cư kế bên đề xuất chương trình "Thẻ Hàng Xóm -15% mỗi sáng thứ Hai".',
    promptEn: 'Neighbors next door propose a Monday morning -15% Neighbor Pass perk.',
    left: {
      labelVi: 'Duyệt ngay Thẻ Hàng Xóm',
      labelEn: 'Approve Neighbor Pass',
      delta: { community: +20, treasury: -10, quality: +4 },
      noteVi: 'Quán đông ấm cúng ngay từ 6h30 sáng, ai cũng kéo bạn tới!',
      noteEn: 'The café buzzes warmly from 6:30 AM with regulars!',
    },
    right: {
      labelVi: 'Chỉ giảm khi mua combo bánh',
      labelEn: 'Bundle with pastry only',
      delta: { treasury: +12, community: -12 },
      noteVi: 'Biên lợi nhuận cao hơn nhưng khách quen thấy hơi cứng nhắc.',
      noteEn: 'Higher ticket size, but neighbors feel slightly let down.',
    },
  },
  {
    id: 'water_filtration',
    era: 1,
    roleVi: 'Chuyên Gia Nước Pha',
    roleEn: 'Water Chemist',
    promptVi: 'Nguồn nước máy khu vực hôm nay độ cứng tăng cao. Nâng cấp lõi lọc khoáng chuẩn SCA ngay?',
    promptEn: 'Local tap water hardness spiked today. Upgrade to SCA mineral filtration immediately?',
    left: {
      labelVi: 'Lắp hệ lọc khoáng SCA',
      labelEn: 'Install SCA remineralizer',
      delta: { quality: +18, treasury: -12, community: +8 },
      noteVi: 'V60 và Espresso ngọt hậu trong trẻo bất ngờ!',
      noteEn: 'V60 and espresso sweetness leap to award-winning clarity!',
    },
    right: {
      labelVi: 'Chờ kỳ bảo trì tháng sau',
      labelEn: 'Wait for next month',
      delta: { treasury: +10, quality: -16, community: -6 },
      noteVi: 'Cà phê hơi chát khoáng, khách tinh ý bắt đầu nhận ra.',
      noteEn: 'Cups taste flat and chalky; regulars notice right away.',
    },
  },

  // ERA 2: Highland Roastery
  {
    id: 'roaster_upgrade',
    era: 2,
    roleVi: 'Kỹ Sư Xưởng Rang',
    roleEn: 'Roastery Engineer',
    promptVi: 'Máy rang trống gang Đức đang giảm giá sâu. Đầu tư ngay hay bảo trì máy cũ thêm 1 mùa?',
    promptEn: 'A cast-iron German drum roaster is on clearance. Buy now or service the current drum?',
    left: {
      labelVi: 'Chốt máy rang mới',
      labelEn: 'Buy new drum roaster',
      delta: { treasury: -18, quality: +20, farm: +6 },
      noteVi: 'Hồ sơ rang mượt như nhung, mùi hương ngọt sâu hơn hẳn.',
      noteEn: 'Thermal curves become silky smooth with deep caramel notes.',
    },
    right: {
      labelVi: 'Bảo trì tiết kiệm',
      labelEn: 'Service current machine',
      delta: { treasury: +14, quality: -8, community: +6 },
      noteVi: 'Giữ dòng tiền an toàn để mở thêm ưu đãi khách quen.',
      noteEn: 'Cash flow stays safe to fund neighbor perks.',
    },
  },
  {
    id: 'honey_lot',
    era: 2,
    roleVi: 'Thương Lái Đắk Lắk',
    roleEn: 'Dak Lak Broker',
    promptVi: 'Có 2 tấn Fine Robusta Honey chín mọng 98% nhưng giá cao hơn thị trường 25%.',
    promptEn: '2 tons of 98%-ripe Fine Robusta Honey is available at a 25% premium.',
    left: {
      labelVi: 'Ôm trọn lô đặc sản',
      labelEn: 'Secure the full micro-lot',
      delta: { quality: +16, farm: +16, treasury: -16 },
      noteVi: 'Lô Fine Robusta bán cháy hàng, nông dân có thêm động lực hái chín!',
      noteEn: 'Micro-lot sells out fast and rewards selective ripe picking!',
    },
    right: {
      labelVi: 'Mua 50% pha trộn thường',
      labelEn: 'Blend 50/50 standard',
      delta: { treasury: +12, farm: -10, quality: -6 },
      noteVi: 'Giá vốn dễ chịu, đủ duy trì ổn định tháng này.',
      noteEn: 'Comfortable margins keep this month steady.',
    },
  },
  {
    id: 'solar_drying_domes',
    era: 2,
    roleVi: 'Hợp Tác Xã Krông Năng',
    roleEn: 'Krong Nang Co-op',
    promptVi: 'Mưa trái mùa đe dọa giàn phơi cà phê. Đồng đầu tư nhà màng sấy năng lượng mặt trời với nông hộ?',
    promptEn: 'Unseasonal rain threatens drying beds. Co-fund solar drying domes with partner farms?',
    left: {
      labelVi: 'Góp vốn xây nhà màng',
      labelEn: 'Co-fund solar domes',
      delta: { farm: +20, quality: +12, treasury: -16 },
      noteVi: 'Tỷ lệ hạt lỗi giảm xuống dưới 1%, cả vùng Tây Nguyên ca ngợi ROAR!',
      noteEn: 'Defect rates drop below 1% and Highland growers celebrate ROAR!',
    },
    right: {
      labelVi: 'Thuê sấy công nghiệp ngoài',
      labelEn: 'Outsource industrial dryers',
      delta: { treasury: +10, quality: -12, farm: -10 },
      noteVi: 'Tiết kiệm chi phí xây dựng nhưng hương quả mọng tự nhiên phai đi đôi chút.',
      noteEn: 'Capital preserved, though natural berry aromatics fade slightly.',
    },
  },
  {
    id: 'cupping_night',
    era: 2,
    roleVi: 'CLB Yêu Cà Phê',
    roleEn: 'Coffee Club Host',
    promptVi: 'Tổ chức đêm Cupping miễn phí cuối tuần cho 60 bạn trẻ khám phá hương vị Tây Nguyên?',
    promptEn: 'Host a free weekend Highland Cupping night for 60 local enthusiasts?',
    left: {
      labelVi: 'Mở cửa miễn phí!',
      labelEn: 'Host free cupping!',
      delta: { community: +18, quality: +10, treasury: -14 },
      noteVi: 'Khách yêu thương hiệu sâu sắc, bán được thêm nhiều gói hạt mang về.',
      noteEn: 'Deep brand love sparked—plus strong take-home bean sales.',
    },
    right: {
      labelVi: 'Thu vé 99k/người',
      labelEn: 'Charge 99k ticket',
      delta: { treasury: +14, community: -10, quality: +6 },
      noteVi: 'Ít người hơn nhưng khách tham gia rất nghiêm túc.',
      noteEn: 'Smaller crowd, steady income, focused tasting table.',
    },
  },

  // ERA 3: National ROAR Chain
  {
    id: 'eco_packaging',
    era: 3,
    roleVi: 'Đội Thiết Kế',
    roleEn: 'Packaging Team',
    promptVi: 'Chuyển toàn bộ túi cà phê sang giấy tái chế có van 1 chiều sinh học phân hủy?',
    promptEn: 'Switch all coffee bags to biodegradable kraft with eco degassing valves?',
    left: {
      labelVi: 'Chuyển xanh 100%',
      labelEn: 'Go 100% eco-bags',
      delta: { farm: +14, community: +14, treasury: -14 },
      noteVi: 'Khách hàng tự hào chụp ảnh khoe túi ROAR xanh thân thiện môi trường!',
      noteEn: 'Customers proudly share photos of the sustainable ROAR bags!',
    },
    right: {
      labelVi: 'Giữ túi nhôm truyền thống',
      labelEn: 'Keep classic foil bags',
      delta: { treasury: +10, quality: +6, farm: -12 },
      noteVi: 'Giữ hương tốt và tiết kiệm chi phí bao bì.',
      noteEn: 'Good aroma seal and lower unit cost, less eco appeal.',
    },
  },
  {
    id: 'b2b_hotel',
    era: 3,
    roleVi: 'Khách Sạn 5 Sao',
    roleEn: '5-Star Hotel Buyer',
    promptVi: 'Một chuỗi khách sạn muốn đặt 500kg/tháng nhưng yêu cầu rang đậm cháy để pha số lượng lớn.',
    promptEn: 'A hotel chain wants 500kg/month, but demands ultra-dark charcoal roast.',
    left: {
      labelVi: 'Ký hợp đồng lớn ngay',
      labelEn: 'Sign the bulk contract',
      delta: { treasury: +22, quality: -18, community: -6 },
      noteVi: 'Tiền về mạnh nhưng xưởng bị chê mất chất specialty.',
      noteEn: 'Big cash inflow, though specialty purists frown at dark oil.',
    },
    right: {
      labelVi: 'Thuyết phục đổi sang Medium-Dark',
      labelEn: 'Pitch artisan Medium-Dark',
      delta: { quality: +14, treasury: +8, farm: +8 },
      noteVi: 'Bếp trưởng gật đầu thử 200kg Medium-Dark — vừa chuẩn vị vừa có lãi!',
      noteEn: 'Executive chef agrees to a 200kg trial — craft preserved!',
    },
  },
  {
    id: 'barista_bonus',
    era: 3,
    roleVi: 'Đội Ngũ Quán',
    roleEn: 'Barista Crew',
    promptVi: 'Mùa lễ doanh số vượt 140%. Bạn chia thưởng nóng cho nhân viên hay giữ lại mở chi nhánh mới?',
    promptEn: 'Holiday sales beat target by 140%. Give crew bonuses or reserve for expansion?',
    left: {
      labelVi: 'Thưởng nóng & khóa học Q-Grader',
      labelEn: 'Bonus + Q-Grader training',
      delta: { quality: +14, community: +12, treasury: -16 },
      noteVi: 'Nhân viên hăng hái, nụ cười rạng rỡ và tay nghề latte art lên đỉnh!',
      noteEn: 'Team morale soars and every latte art pour shines!',
    },
    right: {
      labelVi: 'Dồn vốn mở rộng quán',
      labelEn: 'Save for branch #2',
      delta: { treasury: +16, community: -12, quality: -8 },
      noteVi: 'Két quỹ đầy đặn nhưng đội ngũ hơi mệt sau đợt cao điểm.',
      noteEn: 'Expansion fund grows, though the crew feels stretched.',
    },
  },
  {
    id: 'charity_cups',
    era: 3,
    roleVi: 'Tường Cà Phê Treo',
    roleEn: 'Suspended Coffee Wall',
    promptVi: 'Bác tài xế công nghệ và sinh viên ôn thi ghé đông. ROAR tặng đối ứng 1:1 mỗi ly Cà Phê Treo?',
    promptEn: 'Drivers and students pack the street. Match every Suspended Coffee cup 1-for-1?',
    left: {
      labelVi: 'Đối ứng 1:1 nhân đôi yêu thương',
      labelEn: 'Match 1-for-1 cups',
      delta: { community: +20, farm: +8, treasury: -14 },
      noteVi: 'Cả khu phố nhắc tên ROAR bằng sự trân trọng đặc biệt.',
      noteEn: 'The whole neighborhood champions ROAR with genuine warmth.',
    },
    right: {
      labelVi: 'Tặng voucher giảm 20% thay thế',
      labelEn: 'Offer 20% vouchers instead',
      delta: { treasury: +10, community: +4, quality: +4 },
      noteVi: 'Cân bằng tốt giữa sẻ chia cộng đồng và ngân sách quán.',
      noteEn: 'A balanced compromise between goodwill and budget.',
    },
  },
  {
    id: 'direct_farm_trip',
    era: 3,
    roleVi: 'Kênh YouTube Ẩm Thực',
    roleEn: 'Food Documentary',
    promptVi: 'Đoàn phim muốn theo chân ROAR lên Đắk Nông quay hành trình "Từ Rẫy Tới Tách".',
    promptEn: 'A documentary crew wants to film ROAR’s "Farm-to-Cup" journey in Dak Nong.',
    left: {
      labelVi: 'Tài trợ chuyến quay cùng nông hộ',
      labelEn: 'Sponsor farm documentary',
      delta: { community: +18, farm: +16, treasury: -14 },
      noteVi: 'Tập phim đạt triệu view, nông hộ Tây Nguyên tự hào rơi nước mắt!',
      noteEn: 'Documentary hits 1M views, celebrating Highland farmers!',
    },
    right: {
      labelVi: 'Từ chối để tập trung vận hành',
      labelEn: 'Decline & stay focused',
      delta: { treasury: +10, quality: +8, community: -12 },
      noteVi: 'Xưởng chạy êm ru nhưng bỏ lỡ cơ hội lan tỏa lớn.',
      noteEn: 'Operations run smooth, though outreach stays modest.',
    },
  },

  // ERA 4: Global Specialty Empire
  {
    id: 'tokyo_popup',
    era: 4,
    roleVi: 'Đối Tác Tokyo Specialty',
    roleEn: 'Tokyo Specialty Partner',
    promptVi: 'Tuần lễ Cà Phê Shibuya mời ROAR mở Pop-up Phin & Fine Robusta 14 ngày tại Nhật Bản!',
    promptEn: 'Shibuya Coffee Week invites ROAR to run a 14-day Vietnamese Phin & Fine Robusta Pop-up!',
    left: {
      labelVi: 'Đưa đội tinh nhuệ sang Tokyo',
      labelEn: 'Send elite team to Tokyo',
      delta: { quality: +16, community: +18, treasury: -20, farm: +10 },
      noteVi: 'Người yêu cà phê Tokyo trầm trồ trước Fine Robusta Honey Việt Nam!',
      noteEn: 'Tokyo coffee lovers fall in love with Vietnamese Fine Robusta Honey!',
    },
    right: {
      labelVi: 'Gửi hạt xuất khẩu, không đi trực tiếp',
      labelEn: 'Export beans only',
      delta: { treasury: +16, farm: +8, community: -10 },
      noteVi: 'Lô hàng bán gọn và lời tốt, dù sức vang thương hiệu khiêm tốn hơn.',
      noteEn: 'Clean profit on the shipment, though brand buzz is quieter.',
    },
  },
  {
    id: 'eu_traceability',
    era: 4,
    roleVi: 'Thanh Tra Xuất Khẩu EU',
    roleEn: 'EU Traceability Auditor',
    promptVi: 'Quy chuẩn chống phá rừng EUDR yêu cầu định vị GPS từng lô rẫy cà phê trước khi xuất sang Châu Âu.',
    promptEn: 'EU deforestation rules (EUDR) require GPS polygon mapping for every partner coffee plot.',
    left: {
      labelVi: 'Số hóa bản đồ GPS miễn phí cho nông dân',
      labelEn: 'Fund GPS mapping for growers',
      delta: { farm: +22, quality: +10, treasury: -18 },
      noteVi: '100% nông hộ đạt chuẩn xuất Âu, mở toang cánh cửa thị trường giá cao!',
      noteEn: '100% of partner plots pass EU compliance, unlocking premium export rates!',
    },
    right: {
      labelVi: 'Tạm hoãn xuất Âu, bán nội địa',
      labelEn: 'Skip EU, focus domestic',
      delta: { treasury: +14, community: +8, farm: -14 },
      noteVi: 'Giữ nhịp bán trong nước nhẹ đầu nhưng bỏ lỡ đơn giá xuất khẩu.',
      noteEn: 'Steady local sales, though growers miss export-grade premiums.',
    },
  },
  {
    id: 'anaerobic_lab',
    era: 4,
    roleVi: 'Giám Đốc R&D Cảm Quan',
    roleEn: 'Sensory R&D Director',
    promptVi: 'Đầu tư phòng lên men yếm khí (Anaerobic Fermentation Lab) ngay tại Đà Lạt để thi đấu giải thế giới?',
    promptEn: 'Build an Anaerobic Fermentation Lab in Da Lat to compete on the World Barista stage?',
    left: {
      labelVi: 'Mở phòng Lab thí nghiệm ngay',
      labelEn: 'Launch fermentation lab',
      delta: { quality: +22, farm: +12, treasury: -18 },
      noteVi: 'Lô Arabica lên men tự nhiên hương rượu vang đỏ đạt 89.5 điểm SCA!',
      noteEn: 'Wild winey anaerobic Arabica hits an astonishing 89.5 SCA score!',
    },
    right: {
      labelVi: 'Giữ phương pháp sơ chế cổ điển',
      labelEn: 'Stick to classic washed/honey',
      delta: { treasury: +14, quality: -6, community: +8 },
      noteVi: 'Ổn định chất lượng quen thuộc cho đại đa số khách hàng trung thành.',
      noteEn: 'Rock-solid consistency keeps everyday regulars happy.',
    },
  },
  {
    id: 'vc_buyout_offer',
    era: 4,
    roleVi: 'Quỹ Đầu Tư Quốc Tế',
    roleEn: 'Global Venture Fund',
    promptVi: 'Quỹ đầu tư rót 20 tỷ đổi 40% cổ phần và yêu cầu nhân bản 50 quán công nghiệp trong 1 năm.',
    promptEn: 'A venture fund offers massive capital for 40% equity—demanding 50 standardized outlets in 1 year.',
    left: {
      labelVi: 'Nhận vốn tăng tốc thần tốc',
      labelEn: 'Take VC & scale fast',
      delta: { treasury: +24, quality: -18, community: -14, farm: +8 },
      noteVi: 'Két quỹ rủng rỉnh nhưng bản sắc thủ công của ROAR bị thử thách dữ dội.',
      noteEn: 'War chest overflows, yet ROAR’s craft soul faces fierce scrutiny.',
    },
    right: {
      labelVi: 'Từ chối, giữ độc lập thủ công',
      labelEn: 'Decline & stay artisan',
      delta: { quality: +16, community: +16, treasury: -12, farm: +10 },
      noteVi: 'Cộng đồng cà phê vỗ tay rần rần — ROAR giữ trọn linh hồn rang mộc!',
      noteEn: 'The specialty scene applauds — ROAR stays fiercely independent!',
    },
  },
  {
    id: 'world_roast_championship',
    era: 4,
    roleVi: 'Hội Đồng Rang Quốc Tế',
    roleEn: 'World Roasting Council',
    promptVi: 'Tài trợ 100% hạt Tây Nguyên cho giải Vô Địch Rang Cà Phê Châu Á tổ chức tại Việt Nam?',
    promptEn: 'Sponsor 100% Highland green beans for the Asia Coffee Roasting Championship in Vietnam?',
    left: {
      labelVi: 'Tài trợ độc quyền hạt Việt',
      labelEn: 'Sponsor Vietnamese green lots',
      delta: { community: +16, farm: +18, quality: +12, treasury: -20 },
      noteVi: 'Hạt cà phê Tây Nguyên tỏa sáng rực rỡ trên bản đồ Specialty Châu Á!',
      noteEn: 'Vietnamese Highland lots shine across the Asian specialty stage!',
    },
    right: {
      labelVi: 'Góp mặt gian hàng nhỏ tiết kiệm',
      labelEn: 'Host a modest booth',
      delta: { treasury: +12, community: +6, farm: -8 },
      noteVi: 'Chi phí hợp lý, vẫn kết nối được nhiều đối tác phân phối mới.',
      noteEn: 'Budget-friendly presence with solid wholesale leads.',
    },
  },
];

function playCardTone(freq: number, muted: boolean, wave: OscillatorType = 'triangle') {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.14);
    window.setTimeout(() => ctx.close().catch(() => {}), 200);
  } catch {}
}

function clampMeter(v: number) {
  return Math.max(0, Math.min(100, v));
}

function stabilizeTowardCenter(val: number, strength = 18): number {
  if (val < 50) return Math.min(55, val + strength);
  if (val > 50) return Math.max(45, val - strength);
  return 50;
}

function buildEraDeck(tier: CampaignTier): DilemmaCard[] {
  const shuffle = <T,>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5);
  const era1 = shuffle(DILEMMAS.filter((d) => d.era === 1)).slice(0, 4);
  const era2 = shuffle(DILEMMAS.filter((d) => d.era === 2)).slice(0, 4);
  const era3 = shuffle(DILEMMAS.filter((d) => d.era === 3)).slice(0, 4);
  const era4 = shuffle(DILEMMAS.filter((d) => d.era === 4)).slice(0, 4);
  return tier === 'classic' ? [...era1, ...era2, ...era3] : [...era1, ...era2, ...era3, ...era4];
}

export const RoarRoasteryReignGame: React.FC<GameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  userPoints,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const vi = lang === 'vi';
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [mode, setMode] = useState<'demo' | 'real'>('demo');
  const [tier, setTier] = useState<CampaignTier>('classic');
  const [muted, setMuted] = useState(false);

  const [deck, setDeck] = useState<DilemmaCard[]>(() => buildEraDeck('classic'));
  const [quarter, setQuarter] = useState(0);
  const [endlessActive, setEndlessActive] = useState(false);
  const [meters, setMeters] = useState<Meters>({ quality: 52, community: 52, treasury: 52, farm: 52 });
  const [harmonyStreak, setHarmonyStreak] = useState(0);
  const [runningScore, setRunningScore] = useState(0);
  const [skillsLeft, setSkillsLeft] = useState<Record<SkillKey, number>>({
    qGrader: 1,
    festival: 1,
    reserve: 1,
  });

  const [lastOutcome, setLastOutcome] = useState('');
  const [eraBanner, setEraBanner] = useState<string | null>(null);
  const [hoverSide, setHoverSide] = useState<'left' | 'right' | null>(null);
  const [finalScore, setFinalScore] = useState(0);
  const [collapseReason, setCollapseReason] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [rewardClaimed, setRewardClaimed] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const targetSeasons = tier === 'classic' ? 12 : 16;
  const scoreMult = tier === 'classic' ? 1.0 : 1.35;
  const volatility = tier === 'classic' ? 1.0 : 1.15;
  const minWin = config?.min_score_to_win ?? 400;
  const extraCost = config?.extra_play_cost_points ?? 15;
  const bestScore = Math.max(savedProgress?.best_score ?? 0, finalScore, runningScore);

  const currentEraIdx = Math.min(3, Math.floor(quarter / 4));
  const currentEra = ERAS[currentEraIdx];

  const startGame = (playMode: 'demo' | 'real', selectedTier: CampaignTier = tier) => {
    if (playMode === 'real' && !isSignedIn) {
      onRequireLogin();
      return;
    }
    const builtDeck = buildEraDeck(selectedTier);
    setMode(playMode);
    setTier(selectedTier);
    setDeck(builtDeck);
    setQuarter(0);
    setEndlessActive(false);
    setMeters({ quality: 52, community: 52, treasury: 52, farm: 52 });
    setHarmonyStreak(0);
    setRunningScore(0);
    setSkillsLeft({ qGrader: 1, festival: 1, reserve: 1 });
    setEraBanner(null);
    setLastOutcome(
      vi
        ? 'Giữ cả 4 trụ cột trong vùng 1–99%. Cân bằng trong khoảng 30–70% để kích hoạt chuỗi Cân Bằng Vàng!'
        : 'Keep all 4 pillars between 1–99%. Stay inside 30–70% to trigger Golden Harmony streak bonuses!'
    );
    setHoverSide(null);
    setFinalScore(0);
    setCollapseReason('');
    setRewardClaimed(false);
    setShowFireworks(false);
    setPhase('PLAYING');
  };

  const useExecutiveSkill = useCallback(
    (skill: SkillKey) => {
      if (phase !== 'PLAYING' || skillsLeft[skill] <= 0) return;
      setSkillsLeft((prev) => ({ ...prev, [skill]: 0 }));
      setMeters((prev) => {
        if (skill === 'qGrader') {
          const nextVal = stabilizeTowardCenter(prev.quality, 18);
          setLastOutcome(
            vi
              ? `Kỹ năng Kiểm Định Q-Grader: Ổn định Chất Lượng từ ${prev.quality}% → ${nextVal}%!`
              : `Q-Grader Audit: Stabilized Quality from ${prev.quality}% → ${nextVal}%!`
          );
          return { ...prev, quality: nextVal };
        }
        if (skill === 'festival') {
          const nextVal = stabilizeTowardCenter(prev.community, 18);
          setLastOutcome(
            vi
              ? `Kỹ năng Lễ Hội Hàng Xóm: Ổn định Khách Quen từ ${prev.community}% → ${nextVal}%!`
              : `Neighborhood Festival: Stabilized Community from ${prev.community}% → ${nextVal}%!`
          );
          return { ...prev, community: nextVal };
        }
        const nextVal = stabilizeTowardCenter(prev.treasury, 18);
        setLastOutcome(
          vi
            ? `Kỹ năng Hạn Mức Dự Phòng: Ổn định Ngân Quỹ từ ${prev.treasury}% → ${nextVal}%!`
            : `Reserve Credit Line: Stabilized Treasury from ${prev.treasury}% → ${nextVal}%!`
        );
        return { ...prev, treasury: nextVal };
      });
      playCardTone(698, muted, 'sine');
    },
    [phase, skillsLeft, vi, muted]
  );

  const finalizeVictory = useCallback(
    (scoreToLock: number, seasonsReached: number, customReason: string) => {
      setFinalScore(scoreToLock);
      setCollapseReason(customReason);
      setPhase('GAME_OVER');
      setShowFireworks(true);
      playCardTone(659, muted);
      window.setTimeout(() => playCardTone(880, muted), 130);
      onSaveProgress?.({
        currentLevel: seasonsReached,
        maxLevel: Math.max(savedProgress?.max_level ?? 1, seasonsReached),
        bestScore: Math.max(savedProgress?.best_score ?? 0, scoreToLock),
        incrementPlay: true,
      });
    },
    [muted, onSaveProgress, savedProgress]
  );

  const enterEndlessDynasty = () => {
    const extraCards = [...DILEMMAS].sort(() => Math.random() - 0.5);
    setDeck((prev) => [...prev, ...extraCards]);
    setEndlessActive(true);
    setSkillsLeft({ qGrader: 1, festival: 1, reserve: 1 });
    setLastOutcome(
      vi
        ? 'Chế Độ Vô Tận đã mở! 3 Kỹ năng điều hành được hồi đầy · +55đ mỗi mùa sống sót!'
        : 'Endless Dynasty active! All 3 Executive Skills refreshed · +55 pts per season survived!'
    );
    setPhase('PLAYING');
    playCardTone(740, muted, 'sine');
  };

  const handleDecision = useCallback(
    (side: 'left' | 'right') => {
      if (phase !== 'PLAYING') return;
      const card = deck[quarter];
      if (!card) return;
      const choice = side === 'left' ? card.left : card.right;
      const scale = endlessActive ? 1.2 : volatility;

      const applyDelta = (v: number | undefined) => (v ? Math.round(v * scale) : 0);
      const next: Meters = {
        quality: clampMeter(meters.quality + applyDelta(choice.delta.quality)),
        community: clampMeter(meters.community + applyDelta(choice.delta.community)),
        treasury: clampMeter(meters.treasury + applyDelta(choice.delta.treasury)),
        farm: clampMeter(meters.farm + applyDelta(choice.delta.farm)),
      };
      setMeters(next);
      setHoverSide(null);
      setLastOutcome(vi ? choice.noteVi : choice.noteEn);
      playCardTone(side === 'left' ? 440 : 523, muted);

      // Harmony zone check (all 4 pillars within 30..70)
      const inHarmony =
        next.quality >= 30 &&
        next.quality <= 70 &&
        next.community >= 30 &&
        next.community <= 70 &&
        next.treasury >= 30 &&
        next.treasury <= 70 &&
        next.farm >= 30 &&
        next.farm <= 70;
      const nextHarmony = inHarmony ? harmonyStreak + 1 : 0;
      setHarmonyStreak(nextHarmony);

      const seasonPts = Math.round(((endlessActive ? 55 : 36) + (inHarmony ? 16 + Math.min(24, nextHarmony * 4) : 0)) * scoreMult);
      const nextQuarter = quarter + 1;

      // Era transition bonus (on seasons 4, 8, 12)
      let eraMilestoneBonus = 0;
      if (!endlessActive && nextQuarter < targetSeasons && nextQuarter % 4 === 0) {
        const unlockedEra = ERAS[Math.min(3, Math.floor(nextQuarter / 4))];
        eraMilestoneBonus = Math.round(unlockedEra.bonus * scoreMult);
        setEraBanner(
          vi
            ? `Thăng Hạng Kỷ Nguyên ${unlockedEra.id}: ${unlockedEra.nameVi} (+${eraMilestoneBonus}đ)`
            : `Era ${unlockedEra.id} Unlocked: ${unlockedEra.nameEn} (+${eraMilestoneBonus} pts)`
        );
        playCardTone(784, muted, 'sine');
      } else {
        setEraBanner(null);
      }

      const updatedScore = runningScore + seasonPts + eraMilestoneBonus;
      setRunningScore(updatedScore);

      // Collapse check (0 or 100)
      const checks: Array<{ key: keyof Meters; labelVi: string; labelEn: string }> = [
        { key: 'quality', labelVi: 'Chất Lượng Hạt', labelEn: 'Cup Quality' },
        { key: 'community', labelVi: 'Khách Hàng Quen', labelEn: 'Community Love' },
        { key: 'treasury', labelVi: 'Ngân Quỹ Xưởng', labelEn: 'Roastery Treasury' },
        { key: 'farm', labelVi: 'Nông Trại Tây Nguyên', labelEn: 'Highland Farms' },
      ];

      for (const c of checks) {
        if (next[c.key] <= 0 || next[c.key] >= 100) {
          const survived = nextQuarter;
          const balanceBonus = Math.round(
            (100 - Math.abs(next.quality - 50) + (100 - Math.abs(next.community - 50)) + (100 - Math.abs(next.treasury - 50)) + (100 - Math.abs(next.farm - 50))) * 0.35
          );
          const score = updatedScore + balanceBonus;
          setFinalScore(score);
          setCollapseReason(
            next[c.key] <= 0
              ? vi
                ? `${c.labelVi} chạm đáy 0%! Triều đại xưởng rang dừng ở mùa ${survived}.`
                : `${c.labelEn} hit 0%! Your reign ended at season ${survived}.`
              : vi
                ? `${c.labelVi} quá tải 100% gây mất cân bằng! Dừng ở mùa ${survived}.`
                : `${c.labelEn} overflowed to 100%, tipping the balance at season ${survived}.`
          );
          setPhase('GAME_OVER');
          playCardTone(210, muted, 'sawtooth');
          if (score >= minWin) setShowFireworks(true);
          onSaveProgress?.({
            currentLevel: survived,
            maxLevel: Math.max(savedProgress?.max_level ?? 1, survived),
            bestScore: Math.max(savedProgress?.best_score ?? 0, score),
            incrementPlay: true,
          });
          return;
        }
      }

      // Crown checkpoint at targetSeasons (12 or 16)
      if (!endlessActive && nextQuarter >= targetSeasons) {
        const balanceMastery = Math.round(
          ((50 - Math.abs(next.quality - 50)) +
            (50 - Math.abs(next.community - 50)) +
            (50 - Math.abs(next.treasury - 50)) +
            (50 - Math.abs(next.farm - 50))) *
            1.4 *
            scoreMult
        );
        const crownTotal = updatedScore + Math.round(160 * scoreMult) + Math.max(0, balanceMastery);
        setRunningScore(crownTotal);
        setFinalScore(crownTotal);
        setQuarter(nextQuarter);
        setShowFireworks(true);
        playCardTone(659, muted);
        window.setTimeout(() => playCardTone(880, muted), 130);
        setPhase('CROWN_CHECKPOINT');
        return;
      }

      // In endless mode, seamlessly recycle shuffled scenarios if deck runs low
      if (endlessActive && nextQuarter >= deck.length - 1) {
        const refill = [...DILEMMAS].sort(() => Math.random() - 0.5);
        setDeck((prev) => [...prev, ...refill]);
      }

      setQuarter(nextQuarter);
    },
    [
      phase,
      deck,
      quarter,
      endlessActive,
      volatility,
      meters,
      vi,
      muted,
      harmonyStreak,
      scoreMult,
      targetSeasons,
      runningScore,
      minWin,
      onSaveProgress,
      savedProgress,
    ]
  );

  // Keyboard shortcuts: A/D or Left/Right for decision, 1/2/3 for Executive Skills
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'PLAYING') return;
      const k = e.key.toLowerCase();
      if (e.key === 'ArrowLeft' || k === 'a') handleDecision('left');
      else if (e.key === 'ArrowRight' || k === 'd') handleDecision('right');
      else if (k === '1') useExecutiveSkill('qGrader');
      else if (k === '2') useExecutiveSkill('festival');
      else if (k === '3') useExecutiveSkill('reserve');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, handleDecision, useExecutiveSkill]);

  const handleClaimReward = async () => {
    if (claiming || rewardClaimed) return;
    if (mode === 'demo') {
      const sample = rewards[Math.floor(Math.random() * Math.max(1, rewards.length))];
      if (sample) onDemoResult(sample);
      setRewardClaimed(true);
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, finalScore);
      setRewardClaimed(true);
    } finally {
      setClaiming(false);
    }
  };

  const currentCard = deck[quarter];
  const previewDelta =
    hoverSide && currentCard ? (hoverSide === 'left' ? currentCard.left.delta : currentCard.right.delta) : null;

  const meterItems: Array<{
    key: keyof Meters;
    labelVi: string;
    labelEn: string;
    icon: React.ReactNode;
    barCls: string;
  }> = [
    { key: 'quality', labelVi: 'Chất Lượng', labelEn: 'Quality', icon: <Award className="w-3.5 h-3.5 text-amber-300" />, barCls: 'bg-amber-400' },
    { key: 'community', labelVi: 'Khách Quen', labelEn: 'Community', icon: <Heart className="w-3.5 h-3.5 text-rose-300" />, barCls: 'bg-rose-400' },
    { key: 'treasury', labelVi: 'Ngân Quỹ', labelEn: 'Treasury', icon: <Coins className="w-3.5 h-3.5 text-yellow-300" />, barCls: 'bg-yellow-400' },
    { key: 'farm', labelVi: 'Nông Trại', labelEn: 'Farms', icon: <Sprout className="w-3.5 h-3.5 text-emerald-300" />, barCls: 'bg-emerald-400' },
  ];

  const skillItems: Array<{
    key: SkillKey;
    hotkey: string;
    labelVi: string;
    labelEn: string;
    targetVi: string;
    targetEn: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'qGrader',
      hotkey: '1',
      labelVi: 'Kiểm Định Q-Grader',
      labelEn: 'Q-Grader Audit',
      targetVi: 'Chất Lượng ±18%',
      targetEn: 'Quality ±18%',
      icon: <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />,
    },
    {
      key: 'festival',
      hotkey: '2',
      labelVi: 'Lễ Hội Hàng Xóm',
      labelEn: 'Neighbor Fest',
      targetVi: 'Khách Quen ±18%',
      targetEn: 'Community ±18%',
      icon: <Heart className="w-3.5 h-3.5 text-rose-300" />,
    },
    {
      key: 'reserve',
      hotkey: '3',
      labelVi: 'Hạn Mức Dự Phòng',
      labelEn: 'Reserve Fund',
      targetVi: 'Ngân Quỹ ±18%',
      targetEn: 'Treasury ±18%',
      icon: <Coins className="w-3.5 h-3.5 text-yellow-300" />,
    },
  ];

  const renderImpactArrow = (deltaVal: number | undefined) => {
    if (!deltaVal) return null;
    if (deltaVal >= 15) return <span className="text-emerald-300 ml-1">↑↑</span>;
    if (deltaVal > 0) return <span className="text-emerald-300 ml-1">↑</span>;
    if (deltaVal <= -15) return <span className="text-rose-300 ml-1">↓↓</span>;
    return <span className="text-rose-300 ml-1">↓</span>;
  };

  return (
    <div className="relative rounded-2xl overflow-hidden bg-gradient-to-b from-[#17121E] via-[#1F1729] to-[#0E0B13] border border-[#C6A667]/35 text-[#F8F5EF] p-4 sm:p-6 min-h-[540px] flex flex-col justify-between gap-4">
      <FireworksOverlay active={showFireworks} />

      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
        <div>
          <p className="text-xs text-[#C6A667] font-medium">
            {vi
              ? 'Mô Phỏng Đế Chế 4 Kỷ Nguyên · Kỹ Năng Điều Hành & Chế Độ Vô Tận'
              : '4-Era Roastery Dynasty · Executive Skills & Endless Mode'}
          </p>
          <h3 className="text-lg sm:text-xl font-bold">
            {vi ? 'ROAR Vua Rang Cà Phê (Roastery Dynasty)' : 'ROAR Roastery Dynasty'}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-white/80">
          <span>
            {vi ? 'Mùa' : 'Season'}:{' '}
            <strong className="text-[#C6A667]">
              {endlessActive ? `${quarter + 1} ∞` : `${Math.min(quarter + 1, targetSeasons)}/${targetSeasons}`}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Điểm' : 'Score'}: <strong className="text-white">{runningScore}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vi ? 'Kỷ lục' : 'Best'}: <strong className="text-emerald-300">{bestScore}</strong>
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
            aria-label="Toggle Sound"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {phase === 'TITLE_MENU' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-5 py-4">
          <div className="w-16 h-16 rounded-2xl bg-[#C6A667]/15 border border-[#C6A667]/50 flex items-center justify-center">
            <Crown className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="max-w-xl space-y-2">
            <h4 className="text-xl font-bold text-[#F3D79B]">
              {vi ? 'Chèo Lái Đế Chế ROAR Qua 4 Kỷ Nguyên & Kỹ Năng Điều Hành' : 'Lead the ROAR Dynasty Across 4 Eras'}
            </h4>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {vi
                ? 'Chọn Trái / Phải (phím A / D) để cân bằng 4 trụ cột trong vùng 1–99%. Giữ cả 4 cột trong vùng vàng 30–70% để tích chuỗi điểm, và dùng 3 Kỹ Năng Khẩn Cấp (phím 1–3) khi chỉ số lâm nguy!'
                : 'Choose Left / Right (A / D keys) to keep all 4 pillars between 1–99%. Stay inside the 30–70% Golden Zone for Harmony streaks, and trigger 3 Emergency Executive Skills (keys 1–3) to stabilize crises!'}
            </p>
          </div>

          {/* Campaign Tier Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg text-left">
            <button
              type="button"
              onClick={() => setTier('classic')}
              className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                tier === 'classic'
                  ? 'bg-[#C6A667]/20 border-[#C6A667] text-white'
                  : 'bg-white/[0.05] border-white/15 text-white/75 hover:bg-white/10'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{vi ? 'Triều Đại Chuẩn (12 Mùa)' : 'Classic Reign (12 Seasons)'}</span>
                <span className="font-mono text-[#C6A667]">×1.0</span>
              </div>
              <p className="text-[11px] text-white/70 mt-1">
                {vi ? '3 Kỷ nguyên từ Khởi Nghiệp tới Chuỗi Toàn Quốc · Mở Vô Tận sau Mùa 12.' : '3 Eras from Startup to National Chain · Unlocks Endless after Season 12.'}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTier('empire')}
              className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                tier === 'empire'
                  ? 'bg-[#C6A667]/20 border-[#C6A667] text-white'
                  : 'bg-white/[0.05] border-white/15 text-white/75 hover:bg-white/10'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{vi ? 'Đế Chế Xuất Khẩu (16 Mùa)' : 'Export Empire (16 Seasons)'}</span>
                <span className="font-mono text-emerald-300">×1.35</span>
              </div>
              <p className="text-[11px] text-white/70 mt-1">
                {vi ? 'Trọn 4 Kỷ nguyên gồm Tokyo Pop-up, EUDR & Giải Thế Giới · Biến động mạnh hơn.' : 'All 4 Eras including Tokyo Pop-up & Global Finals · Higher stakes.'}
              </p>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => startGame('real', tier)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer shadow-lg whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {remainingFreeToday > 0
                  ? vi
                    ? `Chơi Săn Quà (Còn ${remainingFreeToday} lượt)`
                    : `Play for Rewards (${remainingFreeToday} free)`
                  : vi
                    ? `Chơi Săn Quà (${extraCost}đ · Ví ${userPoints}đ)`
                    : `Play for Rewards (${extraCost} pts)`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => startGame('demo', tier)}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm cursor-pointer border border-white/15 whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              <span>{vi ? 'Chơi Thử Miễn Phí' : 'Free Practice'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'PLAYING' && currentCard && (
        <div className="flex-1 flex flex-col justify-between gap-3.5">
          {/* Era Progress Strip + Harmony Streak */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {ERAS.slice(0, tier === 'classic' && !endlessActive ? 3 : 4).map((e, idx) => {
                const active = !endlessActive && idx === currentEraIdx;
                const cleared = endlessActive || idx < currentEraIdx;
                return (
                  <span
                    key={e.id}
                    className={`px-2.5 py-1 rounded-lg border font-medium ${
                      active
                        ? 'bg-[#C6A667]/25 border-[#C6A667] text-[#F3D79B]'
                        : cleared
                          ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                          : 'bg-white/[0.04] border-white/10 text-white/45'
                    }`}
                  >
                    {e.id}. {vi ? e.nameVi : e.nameEn}
                  </span>
                );
              })}
              {endlessActive && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-500/25 border border-purple-300/50 text-purple-200 font-bold">
                  <InfinityIcon className="w-3.5 h-3.5" />
                  <span>{vi ? 'Vô Tận' : 'Endless'}</span>
                </span>
              )}
            </div>
            {harmonyStreak > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-300 font-mono font-bold tabular-nums">
                <Flame className="w-3.5 h-3.5" />
                <span>{vi ? `Cân Bằng Vàng ×${harmonyStreak}` : `Golden Harmony ×${harmonyStreak}`}</span>
              </span>
            )}
          </div>

          {eraBanner && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-3.5 py-2 text-xs font-bold text-emerald-200 text-center">
              {eraBanner}
            </div>
          )}

          {/* 4 Resource Meters */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {meterItems.map((m) => {
              const val = meters[m.key];
              const impacted = previewDelta ? previewDelta[m.key] : undefined;
              const warn = val <= 20 || val >= 80;
              const golden = val >= 30 && val <= 70;
              return (
                <div
                  key={m.key}
                  className={`rounded-xl border p-3 space-y-1.5 transition-colors ${
                    warn
                      ? 'bg-rose-500/15 border-rose-400/50'
                      : golden
                        ? 'bg-white/[0.07] border-[#C6A667]/30'
                        : 'bg-white/[0.05] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-white/90">
                      {m.icon}
                      <span>{vi ? m.labelVi : m.labelEn}</span>
                    </span>
                    <span className={`font-mono font-bold tabular-nums ${warn ? 'text-rose-300' : 'text-white'}`}>
                      {val}%{renderImpactArrow(impacted)}
                    </span>
                  </div>
                  <div className="relative h-2 rounded-full bg-black/45 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${warn ? 'bg-rose-500' : m.barCls}`}
                      style={{ width: `${val}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Dilemma Card */}
          <div className="max-w-2xl w-full mx-auto rounded-2xl bg-[#271E35] border border-[#C6A667]/40 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-[#C6A667]">
              <span className="font-semibold">
                {vi ? currentCard.roleVi : currentCard.roleEn} · {vi ? currentEra.nameVi : currentEra.nameEn}
              </span>
              <span className="font-mono tabular-nums text-white/65">
                {endlessActive
                  ? vi
                    ? `Vô tận · Mùa ${quarter + 1}`
                    : `Endless · Season ${quarter + 1}`
                  : vi
                    ? `Quyết định ${quarter + 1}/${targetSeasons}`
                    : `Decision ${quarter + 1}/${targetSeasons}`}
              </span>
            </div>
            <p className="text-base sm:text-lg font-bold leading-snug text-white">
              {vi ? currentCard.promptVi : currentCard.promptEn}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onMouseEnter={() => setHoverSide('left')}
                onMouseLeave={() => setHoverSide(null)}
                onFocus={() => setHoverSide('left')}
                onBlur={() => setHoverSide(null)}
                onClick={() => handleDecision('left')}
                className="min-h-[58px] px-4 py-3 rounded-xl bg-white/10 hover:bg-[#C6A667] hover:text-[#111] border border-white/15 text-left transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-mono opacity-70">[A / ←]</div>
                <div className="text-sm font-bold">{vi ? currentCard.left.labelVi : currentCard.left.labelEn}</div>
              </button>
              <button
                type="button"
                onMouseEnter={() => setHoverSide('right')}
                onMouseLeave={() => setHoverSide(null)}
                onFocus={() => setHoverSide('right')}
                onBlur={() => setHoverSide(null)}
                onClick={() => handleDecision('right')}
                className="min-h-[58px] px-4 py-3 rounded-xl bg-white/10 hover:bg-[#C6A667] hover:text-[#111] border border-white/15 text-left transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-mono opacity-70">[D / →]</div>
                <div className="text-sm font-bold">{vi ? currentCard.right.labelVi : currentCard.right.labelEn}</div>
              </button>
            </div>
          </div>

          {/* 3 Executive Emergency Skills */}
          <div className="max-w-2xl w-full mx-auto grid grid-cols-3 gap-2">
            {skillItems.map((sk) => {
              const available = skillsLeft[sk.key] > 0;
              return (
                <button
                  key={sk.key}
                  type="button"
                  disabled={!available}
                  onClick={() => useExecutiveSkill(sk.key)}
                  className={`px-2.5 py-2 rounded-xl border text-left transition-colors ${
                    available
                      ? 'bg-white/[0.07] hover:bg-white/15 border-white/15 cursor-pointer'
                      : 'bg-black/25 border-white/5 opacity-40 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-white">
                    <span className="inline-flex items-center gap-1 truncate">
                      {sk.icon}
                      <span className="truncate">{vi ? sk.labelVi : sk.labelEn}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#C6A667]">[{sk.hotkey}]</span>
                  </div>
                  <div className="text-[10px] text-white/65 mt-0.5 truncate">
                    {available
                      ? vi
                        ? `Kéo về 50%: ${sk.targetVi}`
                        : `Pull to 50%: ${sk.targetEn}`
                      : vi
                        ? 'Đã sử dụng'
                        : 'Used'}
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-center text-xs text-white/75">{lastOutcome}</p>
        </div>
      )}

      {phase === 'CROWN_CHECKPOINT' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-16 h-16 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            <Crown className="w-8 h-8 text-[#C6A667]" />
          </div>
          <div className="space-y-1.5 max-w-lg">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {vi
                ? `Đăng Quang Vua Rang Sau ${targetSeasons} Mùa Thịnh Vượng!`
                : `Crowned Roastery Monarch After ${targetSeasons} Seasons!`}
            </h4>
            <p className="text-sm text-white/80">
              {vi
                ? 'Bạn đã hoàn tất chiến dịch! Bạn có thể Chốt Điểm & Nhận Quà ngay, hoặc bước vào Chế Độ Vô Tận (hồi đầy 3 Kỹ Năng, +55đ mỗi mùa) để phá kỷ lục!'
                : 'Campaign cleared! Lock in your Crown Score & Claim Rewards now, or enter Endless Dynasty (all 3 Skills refreshed, +55 pts/season) to chase a legendary record!'}
            </p>
            <p className="text-xl font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Điểm hiện tại' : 'Current Score'}: {finalScore}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={enterEndlessDynasty}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-sm cursor-pointer whitespace-nowrap shadow-lg"
            >
              <InfinityIcon className="w-4 h-4" />
              <span>{vi ? 'Tiếp Tục Chế Độ Vô Tận (+55đ/mùa)' : 'Continue Endless Dynasty'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                finalizeVictory(
                  finalScore,
                  targetSeasons,
                  vi
                    ? `Hoàn mỹ! Bạn đã dẫn dắt ROAR Coffee đi trọn ${targetSeasons} mùa thịnh vượng & cân bằng!`
                    : `Glorious! You guided ROAR Coffee through all ${targetSeasons} prosperous seasons!`
                )
              }
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4 h-4" />
              <span>{vi ? 'Chốt Điểm & Nhận Quà' : 'Lock Score & Claim'}</span>
            </button>
          </div>
        </div>
      )}

      {phase === 'GAME_OVER' && (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 py-6">
          <div className="w-14 h-14 rounded-2xl bg-[#C6A667]/20 border border-[#C6A667] flex items-center justify-center">
            <Trophy className="w-7 h-7 text-[#C6A667]" />
          </div>
          <div className="space-y-1 max-w-md">
            <h4 className="text-2xl font-bold text-[#F3D79B]">
              {finalScore >= minWin
                ? vi
                  ? 'Triều Đại Cà Phê Hưng Thịnh!'
                  : 'Prosperous Roastery Dynasty!'
                : vi
                  ? 'Triều Đại Khép Lại'
                  : 'Reign Concluded'}
            </h4>
            <p className="text-sm text-white/80">{collapseReason}</p>
            <p className="text-lg font-mono font-bold text-[#C6A667] tabular-nums pt-1">
              {vi ? 'Điểm điều hành' : 'Score'}: {finalScore} ({vi ? `Mục tiêu ${minWin}đ` : `Target ${minWin}`})
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {finalScore >= minWin && !rewardClaimed && (
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaimReward}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-bold text-sm cursor-pointer whitespace-nowrap"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? (vi ? 'Đang mở quà...' : 'Claiming...') : vi ? 'Nhận Thưởng ROAR' : 'Claim Reward'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => startGame(mode, tier)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 text-white font-bold text-sm cursor-pointer border border-white/15 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{vi ? 'Điều Hành Lại' : 'Reign Again'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
