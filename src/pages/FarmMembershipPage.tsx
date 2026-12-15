import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Check,
  Coffee,
  Compass,
  CreditCard,
  Droplets,
  Home,
  Leaf,
  MapPin,
  Search,
  ShieldCheck,
  Sprout,
  Sun,
  Trees,
  Users,
} from 'lucide-react';
import { MediaImage } from '../components/MediaImage';
import { EcosystemInterlinkHub } from '../components/EcosystemInterlinkHub';
import {
  RoarMemberCardVisual,
  type IssuedMemberCardRecord,
} from '../components/RoarMemberCardVisual';
import { RoarMembershipCharterSection } from '../components/RoarMembershipCharterSection';
import { WeeklyNeighborLeagueCard } from '../components/WeeklyNeighborLeagueCard';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { ROAR_MEMBERSHIP_TIERS } from '../lib/membershipTiers';

interface FarmTreeRecord {
  id: number;
  user_id?: number | null;
  member_name: string;
  tree_code: string;
  plot_code: 'cau-dat-arabica' | 'dak-lak-robusta' | 'mang-den-bourbon';
  tree_nickname: string;
  dedication_note: string;
  water_count: number;
  last_watered_at: string;
  created_at: string;
}

interface FarmRsvpRecord {
  id: number;
  experience_code: string;
  full_name: string;
  guests_count: number;
  card_number: string;
  status: string;
  created_at: string;
}

interface FarmPlotSpec {
  code: 'cau-dat-arabica' | 'dak-lak-robusta' | 'mang-den-bourbon';
  nameVi: string;
  nameEn: string;
  regionVi: string;
  regionEn: string;
  elevation: string;
  varietyVi: string;
  varietyEn: string;
  processVi: string;
  processEn: string;
  harvestWindowVi: string;
  harvestWindowEn: string;
  tastingVi: string;
  tastingEn: string;
  storyVi: string;
  storyEn: string;
  imageKey: string;
  productSlug: string;
}

const HIGHLAND_PLOTS: FarmPlotSpec[] = [
  {
    code: 'cau-dat-arabica',
    nameVi: 'Vườn Cầu Đất · Độ Cao 1.500m',
    nameEn: 'Cau Dat Estate · 1,500m Elevation',
    regionVi: 'Xuân Trường, Đà Lạt, Lâm Đồng',
    regionEn: 'Xuan Truong, Da Lat, Lam Dong',
    elevation: '1.480 – 1.560m',
    varietyVi: 'Arabica Bourbon & Catimor chín đỏ',
    varietyEn: 'Ripe-Picked Bourbon & Catimor Arabica',
    processVi: 'Chế biến ướt (CBU) & Phơi giàn nhà kính',
    processEn: 'Full Washed (CBU) & Greenhouse Raised Beds',
    harvestWindowVi: 'Tháng 11 – Tháng 1 dương lịch',
    harvestWindowEn: 'November – January',
    tastingVi: 'Hoa cam, đường mía, hậu trà ô long thanh sáng',
    tastingEn: 'Orange blossom, cane sugar, sparkling oolong finish',
    storyVi:
      'Sương mù bao phủ mỗi sáng giúp trái Arabica chín chậm và tích tụ lượng đường tự nhiên cao. 100% trái được hái lựa bằng tay đạt độ chín >95% trước khi đưa vào bồn lên men sạch.',
    storyEn:
      'Morning mist slows cherry maturation, concentrating natural sugars. Every cherry is hand-picked at >95% ripeness before clean-water fermentation.',
    imageKey: 'hero_highland_harvest_banner',
    productSlug: 'arabica-selection',
  },
  {
    code: 'dak-lak-robusta',
    nameVi: 'Vườn Đắk Lắk · Đất Đỏ Bazan',
    nameEn: 'Dak Lak Highland · Red Basalt Soil',
    regionVi: 'Cư M’gar & Ea H’leo, Đắk Lắk',
    regionEn: 'Cu Mgar & Ea Hleo, Dak Lak',
    elevation: '650 – 820m',
    varietyVi: 'Fine Robusta TR4 / TR9 Sàng S18',
    varietyEn: 'Fine Robusta TR4 / TR9 Screen S18',
    processVi: 'Honey Mật Ong & Natural phơi giàn 18 ngày',
    processEn: 'Honey & 18-Day Raised-Bed Natural',
    harvestWindowVi: 'Tháng 12 – Tháng 2 dương lịch',
    harvestWindowEn: 'December – February',
    tastingVi: 'Sô-cô-la đen, hạt phỉ rang, crema dày sánh hậu ngọt',
    tastingEn: 'Dark chocolate, roasted hazelnut, syrupy sweet body',
    storyVi:
      'Trên nền đất đỏ bazan giàu khoáng chất, cây Robusta được canh tác che bóng xen canh cùng hồ tiêu và bơ, giữ ẩm tự nhiên và tạo nên cốt vị đậm đà làm nên linh hồn Phin Việt.',
    storyEn:
      'Grown under shade alongside pepper and avocado on mineral-rich basalt soil, delivering the syrupy cacao power behind Vietnamese Phin heritage.',
    imageKey: 'product_green_coffee_beans',
    productSlug: 'roar-phin-heritage',
  },
  {
    code: 'mang-den-bourbon',
    nameVi: 'Vườn Măng Đen · Khí Hậu Rừng Thông',
    nameEn: 'Mang Den Plot · Pine-Forest Microclimate',
    regionVi: 'Kon Plông, Kon Tum',
    regionEn: 'Kon Plong, Kon Tum',
    elevation: '1.200 – 1.320m',
    varietyVi: 'Arabica & Culi tuyển chọn lô nhỏ',
    varietyEn: 'Small-Lot Arabica & Peaberry Selection',
    processVi: 'Natural Lên Men Kỵ Khí 48h & Phơi Nắng Nhẹ',
    processEn: '48h Anaerobic Natural & Gentle Sun Drying',
    harvestWindowVi: 'Tháng 10 – Tháng 12 dương lịch',
    harvestWindowEn: 'October – December',
    tastingVi: 'Mứt dâu rừng, cacao béo, hương gỗ thông dịu',
    tastingEn: 'Wild berry jam, creamy cacao, subtle cedar spice',
    storyVi:
      'Khí hậu mát lạnh quanh năm với biên độ nhiệt ngày-đêm lớn giúp các lô thử nghiệm lên men tự nhiên đạt tầng hương trái cây chín mọng đầy bất ngờ.',
    storyEn:
      'Cool pine-forest nights and wide diurnal swings give our experimental natural micro-lots lush stone-fruit sweetness.',
    imageKey: 'journal_roast_mastery',
    productSlug: 'roar-espresso-gold',
  },
];

const FOUR_SEASONS = [
  {
    seasonVi: 'Tháng 2 – 4 · Mùa Hoa Trắng',
    seasonEn: 'Feb – Apr · White Blossom',
    titleVi: 'Hoa cà phê nở trắng đồi & thụ phấn tự nhiên',
    titleEn: 'Highland slopes bloom white with jasmine-like blossoms',
    detailVi: 'Cơn mưa đầu mùa đánh thức hàng nghìn nụ hoa trắng tinh khôi, tỏa hương dịu nhẹ khắp cao nguyên — bước khởi đầu quyết định sản lượng cả niên vụ.',
    detailEn: 'First spring rains trigger fragrant white blossoms across the highlands, setting the yield for the entire harvest year.',
  },
  {
    seasonVi: 'Tháng 5 – 9 · Nuôi Trái & Chăm Sóc Hữu Cơ',
    seasonEn: 'May – Sep · Fruit Development',
    titleVi: 'Tỉa cành, giữ cỏ phủ đất & bón phân vi sinh',
    titleEn: 'Canopy pruning, cover cropping & organic soil care',
    detailVi: 'Nông hộ đối tác duy trì lớp cỏ giữ ẩm và cây che bóng giúp rễ cà phê hấp thụ dinh dưỡng bền vững, trái phát triển đều nhân và hạn chế sâu bệnh.',
    detailEn: 'Partner farmers maintain living ground cover and shade trees so cherries develop dense, defect-free beans sustainably.',
  },
  {
    seasonVi: 'Tháng 10 – 1 · Thu Hái Chín Đỏ',
    seasonEn: 'Oct – Jan · Selective Red Harvest',
    titleVi: 'Hái lựa từng chùm chín mọng >95% bằng tay',
    titleEn: 'Hand-selecting >95% ripe red cherries',
    detailVi: 'Không tuốt cành ồ ạt; từng đợt hái đi qua 2–3 vòng để chỉ lấy trái chín đỏ đạt độ Brix tối ưu, tạo vị ngọt sạch tự nhiên ngay từ hạt nhân.',
    detailEn: 'Multiple harvest passes capture peak-Brix red cherries only, creating clean intrinsic sweetness before roasting even begins.',
  },
  {
    seasonVi: 'Tháng 12 – 3 · Sơ Chế & Thử Nếm Cupping',
    seasonEn: 'Dec – Mar · Processing & Cupping',
    titleVi: 'Phơi giàn nâng, sàng phân cỡ S18 & chấm điểm Q-Grader',
    titleEn: 'Raised-bed drying, S18 grading & Q-Grader cupping',
    detailVi: 'Hạt được đảo tay mỗi 2 giờ trên giàn phơi cho đến khi đạt độ ẩm 11.5–12.5%, nghỉ kho mát 30 ngày rồi cupping kiểm định trước khi rang giao thành viên.',
    detailEn: 'Beans turn every 2 hours on raised beds to 11.5–12.5% moisture, rest 30 days, and pass Q-Grader cupping before member release.',
  },
];

const SEASONAL_DISPATCHES = [
  {
    id: 'disp-1',
    dateVi: 'Niên vụ 2025/26 · Bản tin #14',
    dateEn: '2025/26 Harvest · Dispatch #14',
    plotVi: 'Cầu Đất 1.500m',
    plotEn: 'Cau Dat 1,500m',
    titleVi: 'Độ Brix lô Arabica Cầu Đất đạt 21.8° — Mở phơi giàn đợt 2',
    titleEn: 'Cau Dat Arabica reaches 21.8° Brix — Lot #2 enters raised-bed drying',
    bodyVi: 'Thời tiết nắng hanh ban ngày (23°C) và lạnh đêm (13°C) giúp mẻ rửa sạch CBU tuần này giữ trọn nốt hương hoa cam và hậu ngọt đường mía trong trẻo.',
    bodyEn: 'Crisp 23°C days and 13°C nights preserved luminous orange-blossom aromatics and crystalline cane-sugar sweetness in this week’s washed batch.',
    imageKey: 'handbook_origami_kalita_pour',
  },
  {
    id: 'disp-2',
    dateVi: 'Niên vụ 2025/26 · Bản tin #13',
    dateEn: '2025/26 Harvest · Dispatch #13',
    plotVi: 'Đắk Lắk Bazan',
    plotEn: 'Dak Lak Basalt',
    titleVi: 'Hoàn tất sàng phân cỡ Fine Robusta Honey S18 (tỷ lệ lỗi <1.5%)',
    titleEn: 'Fine Robusta Honey S18 sorting complete (<1.5% defect rate)',
    bodyVi: 'Lô Robusta Honey phơi 18 ngày đã xuống độ ẩm 12.1%, cho lớp crema màu hổ phách dày và vị sô-cô-la đen đặc trưng cho dòng ROAR Phin & Espresso.',
    bodyEn: 'Our 18-day Honey Robusta stabilized at 12.1% moisture, delivering thick amber crema and dark chocolate depth for ROAR Phin & Espresso.',
    imageKey: 'handbook_phin_honey_drip',
  },
  {
    id: 'disp-3',
    dateVi: 'Cộng đồng Hàng Xóm · Bản tin #12',
    dateEn: 'Neighbor Community · Dispatch #12',
    plotVi: 'Xưởng Rang & Bar ROAR',
    plotEn: 'ROAR Roastery & Bar',
    titleVi: 'Mở đặc quyền Thẻ Hàng Xóm ROAR: Giảm 12% nội khu & Cupping sáng Thứ 7',
    titleEn: 'ROAR Neighbor Pass opens: 12% local savings & Saturday morning cuppings',
    bodyVi: 'Chủ Thẻ Hàng Xóm ROAR tại các tòa nhà văn phòng & khu dân cư lân cận được hưởng ưu đãi giao nóng 0₫ ship và mời nếm thử mẻ rang mới miễn phí mỗi tháng.',
    bodyEn: 'ROAR Neighbor Pass holders in nearby residences and offices enjoy 0 VND local delivery plus monthly complimentary fresh-roast tastings.',
    imageKey: 'handbook_naked_portafilter_shot',
  },
];

const FARM_EXPERIENCES = [
  {
    code: 'cupping-saturday-roastery',
    tagVi: 'Ưu tiên Chủ Thẻ ROAR Club & Hàng Xóm',
    tagEn: 'Priority for ROAR Club & Neighbor Pass',
    titleVi: 'Buổi Cupping Mẻ Rang Mới & Pha Thủ Công Cuối Tuần',
    titleEn: 'Weekend Fresh-Roast Cupping & Manual Brew Session',
    scheduleVi: 'Thứ 7 hàng tuần · 09:00 – 11:00',
    scheduleEn: 'Every Saturday · 09:00 – 11:00',
    locationVi: 'ROAR Barista Lab & Tasting Room',
    locationEn: 'ROAR Barista Lab & Tasting Room',
    feeVi: 'Miễn phí cho Chủ Thẻ (Giới hạn 16 khách/buổi)',
    feeEn: 'Complimentary for Cardholders (16 seats/session)',
    descVi: 'Trực tiếp thử nếm 5 lô hạt Cầu Đất & Đắk Lắk vừa rang trong 72h cùng Roaster trưởng, so sánh Phin vs. V60 và mang về mẫu thử 100g.',
    descEn: 'Cup 5 freshly roasted Cau Dat & Dak Lak lots within 72h of roasting, compare Phin vs. V60, and take home a 100g sample.',
  },
  {
    code: 'tour-daklak-blossom',
    tagVi: 'Trải nghiệm Nông Trại · 2 Ngày 1 Đêm',
    tagEn: 'Origin Immersion · 2D1N',
    titleVi: 'Hành Trình Mùa Hoa Trắng & Sơ Chế Honey Đắk Lắk',
    titleEn: 'Dak Lak Blossom Season & Honey Processing Tour',
    scheduleVi: 'Khởi hành định kỳ Tháng 3 & Tháng 12',
    scheduleEn: 'Scheduled Departures in March & December',
    locationVi: 'Nông trại đối tác Cư M’gar, Đắk Lắk',
    locationEn: 'Partner Farms in Cu Mgar, Dak Lak',
    feeVi: 'Ưu tiên thành viên Silver / Gold / Reserve',
    feeEn: 'Priority for Silver / Gold / Reserve tiers',
    descVi: 'Gặp gỡ nông hộ trồng Fine Robusta, trải nghiệm đo độ ẩm hạt trên giàn phơi, thưởng thức bữa cơm cao nguyên và cắm trại giữa đồi cà phê.',
    descEn: 'Meet Fine Robusta growers, measure moisture on raised drying beds, share highland meals, and camp among coffee hills.',
  },
  {
    code: 'tour-caudat-harvest',
    tagVi: 'Thu Hái Chín Đỏ · Cầu Đất 1.500m',
    tagEn: 'Red Cherry Harvest · Cau Dat 1,500m',
    titleVi: 'Một Ngày Làm Nông Dân Arabica Cầu Đất & Cupping Tại Vườn',
    titleEn: 'One Day as a Cau Dat Arabica Grower & Hillside Cupping',
    scheduleVi: 'Đợt thu hoạch Tháng 11 – Tháng 1',
    scheduleEn: 'Harvest Window November – January',
    locationVi: 'Đồi chè & Vườn Arabica Cầu Đất, Đà Lạt',
    locationEn: 'Cau Dat Arabica Slopes, Da Lat',
    feeVi: 'Giảm 20% phí trải nghiệm cho Chủ Thẻ ROAR',
    feeEn: '20% off experience fee for ROAR Cardholders',
    descVi: 'Tự tay hái trái Arabica chín đỏ đo Brix, tham quan nhà kính phơi CBU và nhâm nhi Pour-Over nóng giữa biển mây buổi sớm.',
    descEn: 'Hand-pick ripe cherries, test Brix sweetness, inspect greenhouse washed beds, and sip hot Pour-Over above the morning clouds.',
  },
];

const LOCAL_CARDS_KEY = 'roar_issued_cards_cache_v1';
const LOCAL_TREES_KEY = 'roar_farm_trees_cache_v1';

const FALLBACK_STARTER_TREES: FarmTreeRecord[] = [
  {
    id: 9001,
    member_name: 'Minh Khôi · ROAR Reserve',
    tree_code: 'CD-A15-108',
    plot_code: 'cau-dat-arabica',
    tree_nickname: 'Cây Sương Mai Cầu Đất',
    dedication_note: 'Gửi tặng bình minh Đà Lạt và những ly Pour-Over ngọt thanh.',
    water_count: 19,
    last_watered_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
  {
    id: 9002,
    member_name: 'Thu Hà · Hàng Xóm ROAR',
    tree_code: 'DL-R08-214',
    plot_code: 'dak-lak-robusta',
    tree_nickname: 'Bazan Mật Ong #02',
    dedication_note: 'Mong mùa vụ Fine Robusta luôn xanh tốt và thơm vị cacao.',
    water_count: 14,
    last_watered_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
  {
    id: 9003,
    member_name: 'Quốc Bảo · ROAR Gold',
    tree_code: 'MD-B12-307',
    plot_code: 'mang-den-bourbon',
    tree_nickname: 'Thông Xanh Măng Đen',
    dedication_note: 'Đồng hành cùng nông hộ trẻ Tây Nguyên canh tác hữu cơ.',
    water_count: 11,
    last_watered_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
  },
];

type HubSectionTab = 'cards' | 'farm' | 'experiences';

export const FarmMembershipPage: React.FC<{ initialTab?: HubSectionTab; initialCardType?: 'roar_club' | 'roar_neighbor' }> = ({
  initialTab = 'cards',
  initialCardType = 'roar_club',
}) => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, showToast } = useStore();
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<HubSectionTab>(initialTab);
  const [cardType, setCardType] = useState<'roar_club' | 'roar_neighbor'>(initialCardType);

  // Card issuance form state
  const [holderName, setHolderName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [neighborhoodArea, setNeighborhoodArea] = useState('');
  const [favoriteDrink, setFavoriteDrink] = useState('Phin Sữa Đá');
  const [issuingCard, setIssuingCard] = useState(false);

  // Hub data
  const [myCards, setMyCards] = useState<IssuedMemberCardRecord[]>([]);
  const [recentTrees, setRecentTrees] = useState<FarmTreeRecord[]>(FALLBACK_STARTER_TREES);
  const [myRsvps, setMyRsvps] = useState<FarmRsvpRecord[]>([]);
  const [liveDispatches, setLiveDispatches] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalClubCards: 428,
    totalNeighborCards: 196,
    totalTrees: 142,
    totalRsvps: 84,
  });

  // Card verification lookup
  const [verifyQuery, setVerifyQuery] = useState(searchParams.get('verify') || '');
  const [verifyResult, setVerifyResult] = useState<{ found: boolean; card?: IssuedMemberCardRecord; error?: string } | null>(null);
  const [verifying, setVerifying] = useState(false);

  // Farm plot & tree adoption state
  const [selectedPlotCode, setSelectedPlotCode] = useState<FarmPlotSpec['code']>('cau-dat-arabica');
  const [treeMemberName, setTreeMemberName] = useState('');
  const [treeNickname, setTreeNickname] = useState('');
  const [treeNote, setTreeNote] = useState('');
  const [adoptingTree, setAdoptingTree] = useState(false);

  // Experience RSVP state
  const [selectedExpCode, setSelectedExpCode] = useState(FARM_EXPERIENCES[0].code);
  const [rsvpName, setRsvpName] = useState('');
  const [rsvpPhone, setRsvpPhone] = useState('');
  const [rsvpGuests, setRsvpGuests] = useState(1);
  const [rsvpNote, setRsvpNote] = useState('');
  const [submittingRsvp, setSubmittingRsvp] = useState(false);

  // Pre-fill user details when logged in
  useEffect(() => {
    if (user) {
      setHolderName((prev) => prev || user.fullName || '');
      setPhone((prev) => prev || user.phone || '');
      setEmail((prev) => prev || user.email || '');
      setTreeMemberName((prev) => prev || user.fullName || '');
      setRsvpName((prev) => prev || user.fullName || '');
      setRsvpPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  const loadHub = useCallback(async () => {
    // Load local cached cards immediately for instant UX
    try {
      const cachedCards = JSON.parse(localStorage.getItem(LOCAL_CARDS_KEY) || '[]');
      if (Array.isArray(cachedCards) && cachedCards.length > 0) {
        setMyCards(cachedCards);
      }
      const cachedTrees = JSON.parse(localStorage.getItem(LOCAL_TREES_KEY) || '[]');
      if (Array.isArray(cachedTrees) && cachedTrees.length > 0) {
        setRecentTrees(cachedTrees);
      }
    } catch {
      // ignore
    }

    try {
      const res = await apiFetch('/api/farm-membership/hub');
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.myCards) && d.myCards.length > 0) {
          setMyCards(d.myCards);
          try {
            localStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(d.myCards));
          } catch {}
        }
        if (Array.isArray(d.recentTrees) && d.recentTrees.length > 0) {
          setRecentTrees(d.recentTrees);
        }
        if (Array.isArray(d.myRsvps)) {
          setMyRsvps(d.myRsvps);
        }
        if (Array.isArray(d.dispatches)) {
          setLiveDispatches(d.dispatches);
        }
        if (d.stats) {
          setStats(d.stats);
        }
      }
    } catch {
      // keep fallback state
    }
  }, [apiFetch]);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  const handleVerifyCard = useCallback(
    async (codeRaw?: string) => {
      const code = (codeRaw ?? verifyQuery).trim().toUpperCase();
      if (!code) return;
      setVerifying(true);
      try {
        const res = await apiFetch(`/api/farm-membership/cards/verify/${encodeURIComponent(code)}`);
        if (res.ok) {
          const d = await res.json();
          setVerifyResult({ found: true, card: d.card });
        } else {
          // Check local cache fallback
          const localHit = myCards.find((c) => c.card_number.toUpperCase() === code);
          if (localHit) {
            setVerifyResult({ found: true, card: localHit });
          } else {
            const d = await res.json().catch(() => ({}));
            setVerifyResult({
              found: false,
              error: d.error || t('Không tìm thấy mã thẻ trên hệ thống ROAR COFFEE®.', 'Card serial not found.'),
            });
          }
        }
      } catch {
        const localHit = myCards.find((c) => c.card_number.toUpperCase() === code);
        setVerifyResult(
          localHit
            ? { found: true, card: localHit }
            : { found: false, error: t('Không thể kết nối máy chủ xác thực.', 'Unable to verify right now.') }
        );
      } finally {
        setVerifying(false);
      }
    },
    [apiFetch, myCards, t, verifyQuery]
  );

  useEffect(() => {
    const qVerify = searchParams.get('verify');
    if (qVerify) {
      setVerifyQuery(qVerify);
      handleVerifyCard(qVerify);
    }
  }, [searchParams, handleVerifyCard]);

  const activePlot = useMemo(
    () => HIGHLAND_PLOTS.find((p) => p.code === selectedPlotCode) || HIGHLAND_PLOTS[0],
    [selectedPlotCode]
  );

  const issuedClubCard = useMemo(() => myCards.find((c) => c.card_type === 'roar_club'), [myCards]);
  const issuedNeighborCard = useMemo(() => myCards.find((c) => c.card_type === 'roar_neighbor'), [myCards]);

  const livePreviewCard: IssuedMemberCardRecord = useMemo(() => {
    const existing = cardType === 'roar_neighbor' ? issuedNeighborCard : issuedClubCard;
    return {
      card_type: cardType,
      card_number:
        existing?.card_number ||
        (cardType === 'roar_neighbor' ? 'RN26-XXXX-XXXX' : 'RC26-XXXX-XXXX'),
      holder_name: holderName.trim() || existing?.holder_name || user?.fullName || t('TÊN CHỦ THẺ', 'YOUR NAME'),
      tier_name:
        cardType === 'roar_neighbor'
          ? existing?.tier_name || `Hàng Xóm · ${user?.tier || 'ROAR Member'}`
          : existing?.tier_name || user?.tier || 'ROAR Member',
      neighborhood_area:
        neighborhoodArea.trim() ||
        existing?.neighborhood_area ||
        (cardType === 'roar_neighbor' ? t('Phường / Tòa nhà của bạn', 'Your District / Building') : ''),
      favorite_drink: favoriteDrink || existing?.favorite_drink || 'Phin Sữa Đá',
      welcome_voucher: cardType === 'roar_neighbor' ? 'ROARNEIGHBOR12' : 'ROARWELCOME10',
      issued_at: existing?.issued_at,
    };
  }, [cardType, issuedNeighborCard, issuedClubCard, holderName, user, neighborhoodArea, favoriteDrink, t]);

  const handleIssueCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (holderName.trim().length < 2) {
      showToast(t('Vui lòng nhập họ tên chủ thẻ.', 'Please enter the cardholder name.'));
      return;
    }
    if (phone.trim().replace(/[^0-9+]/g, '').length < 8) {
      showToast(t('Vui lòng nhập số điện thoại hợp lệ.', 'Please enter a valid phone number.'));
      return;
    }
    if (cardType === 'roar_neighbor' && neighborhoodArea.trim().length < 2) {
      showToast(t('Vui lòng nhập khu vực / tòa nhà / phường để kích hoạt Thẻ Hàng Xóm.', 'Please enter your neighborhood or building.'));
      return;
    }

    setIssuingCard(true);
    try {
      const res = await apiFetch('/api/farm-membership/cards/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cardType,
          holderName: holderName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          neighborhoodArea: neighborhoodArea.trim(),
          favoriteDrink,
        }),
      });

      if (res.ok) {
        const d = await res.json();
        if (d.card) {
          setMyCards((prev) => {
            const incoming: IssuedMemberCardRecord[] = d.autoIssuedClubCard
              ? [d.card, d.autoIssuedClubCard]
              : [d.card];
            const incomingTypes = new Set(incoming.map((c) => c.card_type));
            const next = [...incoming, ...prev.filter((c) => !incomingTypes.has(c.card_type))];
            try {
              localStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(next));
            } catch {}
            return next;
          });
          setStats((prev) => ({
            ...prev,
            totalClubCards:
              (!d.alreadyIssued && cardType === 'roar_club') || Boolean(d.autoIssuedClubCard)
                ? prev.totalClubCards + 1
                : prev.totalClubCards,
            totalNeighborCards:
              !d.alreadyIssued && cardType === 'roar_neighbor' ? prev.totalNeighborCards + 1 : prev.totalNeighborCards,
          }));
          showToast(
            d.alreadyIssued
              ? t(`Đã cập nhật thông tin thẻ ${d.card.card_number}`, `Updated card ${d.card.card_number}`)
              : d.autoIssuedClubCard
                ? t(
                    `Đã phát hành Thẻ Hàng Xóm ${d.card.card_number} & tự động đồng bộ Thẻ ROAR Club ${d.autoIssuedClubCard.card_number}${d.bonusPoints > 0 ? ` (+${d.bonusPoints} điểm)` : ''}!`,
                    `Issued Neighbor Pass ${d.card.card_number} & synced ROAR Club Card ${d.autoIssuedClubCard.card_number}${d.bonusPoints > 0 ? ` (+${d.bonusPoints} pts)` : ''}!`
                  )
                : d.bonusPoints > 0
                  ? t(
                      `Phát hành thành công thẻ ${d.card.card_number} (+${d.bonusPoints} điểm ROAR)!`,
                      `Issued card ${d.card.card_number} (+${d.bonusPoints} ROAR points)!`
                    )
                  : t(`Phát hành thành công thẻ ${d.card.card_number}!`, `Successfully issued card ${d.card.card_number}!`)
          );
          return;
        }
      } else {
        const err = await res.json().catch(() => ({}));
        if (err?.error) {
          showToast(err.error);
          return;
        }
      }

      // Offline / static fallback card issuance
      const fallbackSerial = `${cardType === 'roar_neighbor' ? 'RN' : 'RC'}26-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`;
      const localCard: IssuedMemberCardRecord = {
        card_type: cardType,
        card_number: fallbackSerial,
        holder_name: holderName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        tier_name: cardType === 'roar_neighbor' ? `Hàng Xóm · ${user?.tier || 'ROAR Member'}` : user?.tier || 'ROAR Member',
        neighborhood_area: neighborhoodArea.trim(),
        favorite_drink: favoriteDrink,
        welcome_voucher: cardType === 'roar_neighbor' ? 'ROARNEIGHBOR12' : 'ROARWELCOME10',
        issued_at: new Date().toISOString(),
      };
      setMyCards((prev) => {
        const next = [localCard, ...prev.filter((c) => c.card_type !== localCard.card_type)];
        try {
          localStorage.setItem(LOCAL_CARDS_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
      showToast(t(`Đã phát hành thẻ điện tử ${fallbackSerial}!`, `Issued digital card ${fallbackSerial}!`));
    } finally {
      setIssuingCard(false);
    }
  };

  const handleAdoptTree = async (e: React.FormEvent) => {
    e.preventDefault();
    if (treeMemberName.trim().length < 2 || treeNickname.trim().length < 2) {
      showToast(t('Vui lòng nhập tên bạn và đặt tên cho cây cà phê.', 'Please enter your name and tree nickname.'));
      return;
    }
    setAdoptingTree(true);
    try {
      const res = await apiFetch('/api/farm-membership/trees/adopt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberName: treeMemberName.trim(),
          plotCode: selectedPlotCode,
          treeNickname: treeNickname.trim(),
          dedicationNote: treeNote.trim(),
        }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.tree) {
          setRecentTrees((prev) => {
            const next = [d.tree, ...prev].slice(0, 18);
            try {
              localStorage.setItem(LOCAL_TREES_KEY, JSON.stringify(next));
            } catch {}
            return next;
          });
          setStats((prev) => ({ ...prev, totalTrees: prev.totalTrees + 1 }));
          setTreeNickname('');
          setTreeNote('');
          showToast(
            t(
              `Đã ghi danh cây ${d.tree.tree_code} tại Trang Trại ROAR${d.bonusPoints ? ` (+${d.bonusPoints} điểm)` : ''}!`,
              `Registered tree ${d.tree.tree_code} in the ROAR Grove!`
            )
          );
          return;
        }
      }
      // Static fallback
      const prefix = selectedPlotCode === 'cau-dat-arabica' ? 'CD-A15' : selectedPlotCode === 'mang-den-bourbon' ? 'MD-B12' : 'DL-R08';
      const localTree: FarmTreeRecord = {
        id: Date.now(),
        member_name: treeMemberName.trim(),
        tree_code: `${prefix}-${Math.floor(100 + Math.random() * 900)}`,
        plot_code: selectedPlotCode,
        tree_nickname: treeNickname.trim(),
        dedication_note: treeNote.trim(),
        water_count: 1,
        last_watered_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      };
      setRecentTrees((prev) => {
        const next = [localTree, ...prev].slice(0, 18);
        try {
          localStorage.setItem(LOCAL_TREES_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
      setTreeNickname('');
      setTreeNote('');
      showToast(t(`Đã ghi danh cây ${localTree.tree_code}!`, `Registered tree ${localTree.tree_code}!`));
    } finally {
      setAdoptingTree(false);
    }
  };

  const handleWaterTree = async (tree: FarmTreeRecord) => {
    setRecentTrees((prev) =>
      prev.map((item) => (item.id === tree.id ? { ...item, water_count: item.water_count + 1 } : item))
    );
    showToast(t(`Đã gửi nước mát chăm sóc "${tree.tree_nickname}"!`, `Watered "${tree.tree_nickname}"!`));
    try {
      await apiFetch(`/api/farm-membership/trees/${tree.id}/care`, { method: 'POST' });
    } catch {
      // optimistic state kept
    }
  };

  const handleBookExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rsvpName.trim().length < 2 || rsvpPhone.trim().replace(/[^0-9+]/g, '').length < 8) {
      showToast(t('Vui lòng nhập họ tên và số điện thoại để giữ chỗ.', 'Please provide your name and phone number.'));
      return;
    }
    setSubmittingRsvp(true);
    const activeSerial = issuedClubCard?.card_number || issuedNeighborCard?.card_number || '';
    try {
      const res = await apiFetch('/api/farm-membership/experiences/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          experienceCode: selectedExpCode,
          fullName: rsvpName.trim(),
          phone: rsvpPhone.trim(),
          email: email.trim(),
          guestsCount: rsvpGuests,
          cardNumber: activeSerial,
          note: rsvpNote.trim(),
        }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.rsvp) setMyRsvps((prev) => [d.rsvp, ...prev]);
      }
      setStats((prev) => ({ ...prev, totalRsvps: prev.totalRsvps + 1 }));
      setRsvpNote('');
      showToast(
        t(
          'Đã ghi nhận đăng ký tham gia! Đội ngũ ROAR sẽ liên hệ xác nhận lịch trình chi tiết.',
          'Experience reservation received! Our ROAR team will confirm your itinerary shortly.'
        )
      );
    } finally {
      setSubmittingRsvp(false);
    }
  };

  const plotLabel = (code: FarmTreeRecord['plot_code']) => {
    if (code === 'cau-dat-arabica') return t('Cầu Đất 1.500m', 'Cau Dat 1,500m');
    if (code === 'mang-den-bourbon') return t('Măng Đen', 'Mang Den');
    return t('Đắk Lắk Bazan', 'Dak Lak Basalt');
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-8">
      {/* Editorial Hero Header */}
      <section className="relative rounded-2xl overflow-hidden border border-[#C6A667]/30 bg-gradient-to-br from-[#003D25] via-[#004D2B] to-[#0E1E16] text-[#F8F5EF]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-4">
            <p className="text-[11px] font-mono font-semibold uppercase tracking-[0.2em] text-[#C6A667]">
              {t('ROAR CLUB · THẺ HÀNG XÓM · TRANG TRẠI CỘNG ĐỒNG', 'ROAR CLUB · NEIGHBOR PASS · HIGHLAND FARM COMMUNITY')}
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold leading-tight text-balance">
              {t(
                'Phát Hành Thẻ ROAR Club, Thẻ Hàng Xóm & Khám Phá Trang Trại ROAR',
                'Issue Your ROAR Club & Neighbor Pass — Join the ROAR Highland Farm'
              )}
            </h1>
            <p className="text-sm sm:text-base text-[#F8F5EF]/80 leading-relaxed max-w-2xl">
              {t(
                'Sở hữu thẻ điện tử định danh kèm mã QR tích điểm tới 2.0x, đặc quyền Hàng Xóm giảm 12% nội khu, đồng hành chăm sóc cây cà phê giáo dục Tây Nguyên và đặt chỗ buổi Cupping – tham quan nông trại đối tác.',
                'Activate your digital QR membership card with up to 2.0x points, unlock 12% Neighbor Pass perks, companion a highland coffee tree, and reserve cupping & farm-origin visits.'
              )}
            </p>

            {/* Quiet typographic live community stats (Zero-pill discipline) */}
            <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#F8F5EF]/80 border-t border-white/12">
              <span className="font-mono">
                <strong className="text-[#C6A667] tabular-nums">{stats.totalClubCards}</strong>{' '}
                {t('Thẻ ROAR Club', 'ROAR Club Cards')}
              </span>
              <span aria-hidden="true" className="opacity-35">·</span>
              <span className="font-mono">
                <strong className="text-[#C6A667] tabular-nums">{stats.totalNeighborCards}</strong>{' '}
                {t('Thẻ Hàng Xóm', 'Neighbor Passes')}
              </span>
              <span aria-hidden="true" className="opacity-35">·</span>
              <span className="font-mono">
                <strong className="text-[#C6A667] tabular-nums">{stats.totalTrees}</strong>{' '}
                {t('Cây Cà Phê Đồng Hành', 'Companion Trees')}
              </span>
              <span aria-hidden="true" className="opacity-35">·</span>
              <span className="font-mono">
                <strong className="text-[#C6A667] tabular-nums">{stats.totalRsvps}</strong>{' '}
                {t('Lượt Tham Quan & Cupping', 'Farm & Cupping Visits')}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-[320px] overflow-hidden">
            <MediaImage
              imageKey="hero_highland_harvest_banner"
              alt={t('Trang Trại Cà Phê Cao Nguyên ROAR COFFEE', 'ROAR Coffee Highland Farm')}
              className="w-full h-full object-cover"
            />
            <div className="hidden lg:block absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-[#082B1B] to-transparent pointer-events-none" />
          </div>
        </div>
      </section>

      {/* Primary Segmented Navigation */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#EFECE4] dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 overflow-x-auto no-scrollbar">
        {[
          {
            id: 'cards' as const,
            icon: CreditCard,
            vi: 'Phát Hành Thẻ ROAR Club & Hàng Xóm',
            en: 'Issue ROAR Club & Neighbor Pass',
          },
          {
            id: 'farm' as const,
            icon: Trees,
            vi: 'Trang Trại ROAR & Đồng Hành Cây Cà Phê',
            en: 'ROAR Highland Farm & Tree Companion',
          },
          {
            id: 'experiences' as const,
            icon: Calendar,
            vi: 'Lịch Cupping, Tour Nông Trại & Cộng Đồng',
            en: 'Cupping, Farm Visits & Community',
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-max inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#00552B] text-white shadow-sm'
                  : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B] dark:hover:text-[#C6A667]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t(tab.vi, tab.en)}</span>
            </button>
          );
        })}
      </div>

      {/* Quick Utility Strip: Visual QR F1 Invite & Partner Café Locator */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 px-4 py-2.5 text-xs">
        <span className="text-[#202020]/75 dark:text-[#F1EFEA]/75 font-medium">
          {t(
            'Mở rộng vòng kết nối ROAR: mời bạn qua 1 mã QR Zalo/Messenger (F1/F2) hoặc tìm quán đối tác quét Thẻ Hàng Xóm.',
            'Grow your ROAR circle: invite friends via 1 Zalo/Messenger QR (F1/F2) or find Neighbor Pass partner cafés.'
          )}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={localePath('/moi-ban')}
            className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold hover:bg-[#003D25] transition-colors"
          >
            {t('Mời bạn bằng QR Zalo (F1) →', 'QR Viral Invite (F1) →')}
          </Link>
          <Link
            to={localePath('/diem-ban')}
            className="px-3 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] font-semibold hover:bg-[#00552B]/8 transition-colors"
          >
            {t('Bản đồ điểm quét Thẻ Hàng Xóm', 'Neighbor Pass Locations')}
          </Link>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 1: ISSUE ROAR CLUB CARD & ROAR NEIGHBOR PASS
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'cards' && (
        <div className="space-y-8">
          {/* Card Studio Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Interactive Issuance Form */}
            <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Phát Hành Thẻ Điện Tử Miễn Phí (30 Giây)', 'Issue Digital Membership Pass (30 Seconds)')}
                </h2>
                <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {t(
                    'Chọn loại thẻ bạn muốn kích hoạt. Thành viên có thể sở hữu đồng thời cả 2 thẻ để cộng dồn tiện ích.',
                    'Choose which pass to activate. You can hold both cards simultaneously for combined privileges.'
                  )}
                </p>
              </div>

              {/* Card Type Switcher */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCardType('roar_club')}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                    cardType === 'roar_club'
                      ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/8 dark:bg-[#00552B]/25'
                      : 'border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]/40'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    <CreditCard className="w-4 h-4" />
                    <span>{t('Thẻ ROAR Club', 'ROAR Club Card')}</span>
                  </div>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-snug">
                    {t('Tích điểm 1.0x–2.0x · Thăng hạng Silver/Gold/Reserve', '1.0x–2.0x points · Silver/Gold/Reserve tiers')}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setCardType('roar_neighbor')}
                  className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                    cardType === 'roar_neighbor'
                      ? 'border-[#B45309] dark:border-[#E3B873] bg-[#B45309]/8 dark:bg-[#B45309]/20'
                      : 'border-[#202020]/12 dark:border-white/12 hover:border-[#B45309]/40'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#9A3412] dark:text-[#E3B873]">
                    <Home className="w-4 h-4" />
                    <span>{t('Thẻ Hàng Xóm ROAR', 'ROAR Neighbor Pass')}</span>
                  </div>
                  <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-snug">
                    {t('Giảm 12% nội khu · Freeship 0₫ · 1 ly thử/tháng', '12% local off · 0 VND delivery · Monthly tasting')}
                  </p>
                </button>
              </div>

              <form onSubmit={handleIssueCard} className="space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                      {t('Họ và tên in trên thẻ *', 'Cardholder Full Name *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={holderName}
                      onChange={(e) => setHolderName(e.target.value)}
                      placeholder={t('VD: Nguyễn Minh Anh', 'e.g. Nguyen Minh Anh')}
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                      {t('Số điện thoại kích hoạt *', 'Activation Phone *')}
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="09xx xxx xxx"
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
                    />
                  </div>
                </div>

                {cardType === 'roar_neighbor' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                      {t('Khu dân cư / Tòa nhà / Văn phòng gần ROAR *', 'Neighborhood / Building / Office Area *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={neighborhoodArea}
                      onChange={(e) => setNeighborhoodArea(e.target.value)}
                      placeholder={t('VD: Quận 1 · Vinhomes Central Park · Tòa nhà Bitexco...', 'e.g. District 1, Residence or Office Tower')}
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                      {t('Gu cà phê yêu thích', 'Favorite Brew Style')}
                    </label>
                    <select
                      value={favoriteDrink}
                      onChange={(e) => setFavoriteDrink(e.target.value)}
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
                    >
                      <option value="Phin Sữa Đá">Phin Sữa Đá Gu Việt</option>
                      <option value="Cà Phê Muối Huế">Cà Phê Muối Huế</option>
                      <option value="Espresso & Latte">Espresso &amp; Latte 9 Bar</option>
                      <option value="Pour-Over Cầu Đất">Pour-Over Arabica Cầu Đất</option>
                      <option value="Cold Brew Cam Sả">Cold Brew Cam Sả</option>
                      <option value="Phin Giấy Văn Phòng">Phin Giấy Drip Bag</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                      {t('Email nhận bản tin mùa vụ (tuỳ chọn)', 'Email for Harvest Dispatches (optional)')}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={issuingCard}
                  className="w-full py-3 px-5 rounded-xl bg-[#00552B] text-white text-sm font-bold hover:bg-[#003D25] disabled:opacity-60 transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4 text-[#C6A667]" />
                  <span>
                    {issuingCard
                      ? t('Đang phát hành thẻ định danh...', 'Issuing digital card...')
                      : cardType === 'roar_neighbor'
                        ? t('Kích Hoạt Thẻ Hàng Xóm ROAR Ngay', 'Activate ROAR Neighbor Pass Now')
                        : t('Phát Hành Thẻ Thành Viên ROAR Club Ngay', 'Issue ROAR Club Membership Card')}
                  </span>
                </button>
              </form>
            </div>

            {/* Right: Live Card Preview & Issued Wallet */}
            <div className="lg:col-span-6 space-y-5">
              <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    {t('Xem Trước Thẻ Điện Tử Của Bạn', 'Live Digital Card Preview')}
                  </h3>
                  <span className="text-xs font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {cardType === 'roar_neighbor'
                      ? issuedNeighborCard
                        ? t('Đã phát hành', 'Active')
                        : t('Bản xem trước', 'Preview')
                      : issuedClubCard
                        ? t('Đã phát hành', 'Active')
                        : t('Bản xem trước', 'Preview')}
                  </span>
                </div>

                <RoarMemberCardVisual
                  card={livePreviewCard}
                  showActions={Boolean(cardType === 'roar_neighbor' ? issuedNeighborCard : issuedClubCard)}
                  onCopyCode={(code) => showToast(t(`Đã sao chép số thẻ ${code}`, `Copied serial ${code}`))}
                />
              </div>

              {/* Card Verification Bar */}
              <div className="bg-[#FAF8F3] dark:bg-[#121C17] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#202020] dark:text-[#F1EFEA]">
                    {t('Tra Cứu & Xác Thực Số Thẻ ROAR', 'Verify ROAR Card Serial')}
                  </p>
                  <span className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    RC26- / RN26-
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#202020]/45 dark:text-[#F1EFEA]/45 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={verifyQuery}
                      onChange={(e) => setVerifyQuery(e.target.value)}
                      placeholder={t('Nhập mã số thẻ (VD: RC26-4821-9034)', 'Enter serial (e.g. RC26-4821-9034)')}
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] pl-9 pr-3 py-2 text-xs font-mono uppercase text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => handleVerifyCard()}
                    className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25] cursor-pointer whitespace-nowrap"
                  >
                    {verifying ? t('Đang tra...', 'Checking...') : t('Xác thực', 'Verify')}
                  </button>
                </div>

                {verifyResult && (
                  <div
                    className={`p-3 rounded-xl text-xs border ${
                      verifyResult.found
                        ? 'bg-[#00552B]/8 border-[#00552B]/25 text-[#003D25] dark:text-[#F1EFEA]'
                        : 'bg-red-500/8 border-red-500/25 text-red-700 dark:text-red-300'
                    }`}
                  >
                    {verifyResult.found && verifyResult.card ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold">
                          ✓ {verifyResult.card.holder_name} · {verifyResult.card.tier_name}
                          {verifyResult.card.neighborhood_area ? ` (${verifyResult.card.neighborhood_area})` : ''}
                        </span>
                        <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                          {verifyResult.card.card_number}
                        </span>
                      </div>
                    ) : (
                      <span>{verifyResult.error}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* My Issued Cards Wallet (if user holds 1 or both cards) */}
          {myCards.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t(`Ví Thẻ Đã Phát Hành Của Bạn (${myCards.length})`, `Your Issued ROAR Cards (${myCards.length})`)}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {myCards.map((card) => (
                  <RoarMemberCardVisual
                    key={card.card_number}
                    card={card}
                    compact
                    onCopyCode={(code) => showToast(t(`Đã sao chép số thẻ ${code}`, `Copied serial ${code}`))}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Unified Official Charter: ROAR Club · Member Card · Neighbor Pass · Café Stamps */}
          <RoarMembershipCharterSection />

          {/* Side-by-Side Comparison: ROAR Club Tiers vs Thẻ Hàng Xóm ROAR */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                  {t('4 Cấp Bậc Tích Lũy Toàn Quốc', '4 Nationwide Loyalty Tiers')}
                </p>
                <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Quyền Lợi Thẻ Thành Viên ROAR Club', 'ROAR Club Tier Privileges')}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {ROAR_MEMBERSHIP_TIERS.map((tier) => (
                  <div
                    key={tier.key}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF8F3]/75 dark:bg-[#0E1512]/70 p-4 space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h4 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                        {lang === 'vi' ? tier.labelVi : tier.labelEn}
                      </h4>
                      <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                        {tier.multiplierLabel}
                      </span>
                    </div>
                    <ul className="space-y-1 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
                      {(lang === 'vi' ? tier.benefitsVi : tier.benefitsEn).map((b, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-[#241811] text-[#F8F5EF] rounded-2xl border border-[#E3B873]/35 p-5 sm:p-6 space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#E3B873]">
                  {t('Đặc Quyền Gắn Kết Cư Dân & Văn Phòng', 'Local Community & Office Privilege')}
                </p>
                <h3 className="text-xl font-bold">
                  {t('Thẻ Hàng Xóm ROAR Có Gì Khác Biệt?', 'Why Activate the ROAR Neighbor Pass?')}
                </h3>
                <ul className="space-y-2.5 text-sm text-[#F8F5EF]/85">
                  {[
                    t('Giảm ngay 12% cho mọi đơn hàng giao nhanh nội khu hoặc mua mang về tại điểm ROAR (mã ROARNEIGHBOR12).', 'Instant 12% off local quick delivery or pickup orders (code ROARNEIGHBOR12).'),
                    t('Miễn phí giao hàng 0₫ trong bán kính lân cận & gom đơn mua chung theo tòa nhà văn phòng.', '0 VND local delivery & streamlined building/office group orders.'),
                    t('Tặng 1 ly Phin / Cold Brew hoặc gói Phin Giấy dùng thử mỗi tháng khi ghé chào hỏi quầy Bar.', 'Complimentary monthly tasting cup or Drip Bag sample when stopping by our bar.'),
                    t('Mời tham dự buổi Cupping mẻ rang mới sáng Thứ 7 và nhận ưu tiên đặt lô hạt Cầu Đất giới hạn.', 'Priority invitation to Saturday morning cuppings and limited Cau Dat micro-lot drops.'),
                  ].map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-[#E3B873] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => {
                  setCardType('roar_neighbor');
                  window.scrollTo({ top: 240, behavior: 'smooth' });
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#E3B873] text-[#1A120C] text-xs font-bold hover:bg-[#edd09c] transition-colors cursor-pointer"
              >
                {t('Chọn phát hành Thẻ Hàng Xóm ROAR ↑', 'Switch to Issue ROAR Neighbor Pass ↑')}
              </button>
            </div>
          </section>

          {/* Weekly ROAR Neighbor League */}
          <WeeklyNeighborLeagueCard variant="membership" />
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 2: TRANG TRẠI ROAR & ĐỒNG HÀNH CÂY CÀ PHÊ GIÁO DỤC
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'farm' && (
        <div className="space-y-8">
          {/* Transparent Educational Scope Notice */}
          <div className="rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/25 bg-[#FAF8F3] dark:bg-[#121C17] px-4 py-3 text-xs sm:text-sm text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
            <strong className="text-[#00552B] dark:text-[#C6A667]">
              {t('Cam kết minh bạch từ ROAR COFFEE®:', 'Transparency Commitment:')}
            </strong>{' '}
            {t(
              'Trang Trại ROAR & Cộng Đồng Thành Viên là chương trình giáo dục canh tác bền vững, cập nhật nhật ký mùa vụ và trải nghiệm đồng hành tinh thần cùng nông hộ Tây Nguyên — hoàn toàn không phải mô hình đầu tư tài chính, sở hữu đất hay chia sẻ lợi nhuận.',
              'ROAR Highland Farm & Community is strictly an educational, seasonal storytelling, and experiential initiative supporting highland growers — never a financial investment, land ownership, or profit-sharing scheme.'
            )}
          </div>

          {/* 3-Plot Highland Explorer */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                  {t('3 Vùng Nguyên Liệu Trọng Điểm', '3 Signature Highland Partner Plots')}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Bản Đồ Canh Tác & Vùng Trồng Liên Kết ROAR', 'ROAR Partner Origin Plots')}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {HIGHLAND_PLOTS.map((plot) => (
                  <button
                    key={plot.code}
                    type="button"
                    onClick={() => setSelectedPlotCode(plot.code)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      selectedPlotCode === plot.code
                        ? 'bg-[#00552B] text-white'
                        : 'bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]/45'
                    }`}
                  >
                    {lang === 'vi' ? plot.nameVi.split('·')[0].trim() : plot.nameEn.split('·')[0].trim()}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 aspect-[4/3] lg:aspect-auto bg-[#EFECE4] dark:bg-[#0E1512]">
                <MediaImage
                  imageKey={activePlot.imageKey}
                  alt={lang === 'vi' ? activePlot.nameVi : activePlot.nameEn}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 font-mono">
                    <span className="inline-flex items-center gap-1 text-[#00552B] dark:text-[#C6A667] font-semibold">
                      <MapPin className="w-3.5 h-3.5" />
                      {lang === 'vi' ? activePlot.regionVi : activePlot.regionEn}
                    </span>
                    <span>·</span>
                    <span>{activePlot.elevation}</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {lang === 'vi' ? activePlot.nameVi : activePlot.nameEn}
                  </h3>
                  <p className="text-sm text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                    {lang === 'vi' ? activePlot.storyVi : activePlot.storyEn}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                    <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8">
                      <span className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55 block">
                        {t('Giống hạt & Sơ chế', 'Variety & Process')}
                      </span>
                      <span className="font-bold text-[#202020] dark:text-[#F1EFEA]">
                        {lang === 'vi' ? `${activePlot.varietyVi} · ${activePlot.processVi}` : `${activePlot.varietyEn} · ${activePlot.processEn}`}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8">
                      <span className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55 block">
                        {t('Mùa thu hoạch & Hồ sơ vị', 'Harvest & Tasting Profile')}
                      </span>
                      <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
                        {lang === 'vi' ? `${activePlot.harvestWindowVi} · ${activePlot.tastingVi}` : `${activePlot.harvestWindowEn} · ${activePlot.tastingEn}`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#202020]/8 dark:border-white/10">
                  <Link
                    to={localePath(`/product/${activePlot.productSlug}`)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25] transition-colors"
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    <span>{t('Thưởng thức dòng hạt từ vườn này', 'Shop Beans From This Plot')}</span>
                  </Link>
                  <Link
                    to={localePath('/brewing-handbook')}
                    className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                  >
                    {t('Xem cẩm nang pha chuẩn gu →', 'Read Matching Brew Guides →')}
                  </Link>
                </div>
              </div>
            </div>
          </section>

          {/* 4-Season Coffee Lifecycle */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Vòng Đời 4 Mùa Cây Cà Phê Tây Nguyên', 'The 4-Season Highland Coffee Lifecycle')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FOUR_SEASONS.map((s, idx) => (
                <div
                  key={idx}
                  className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-2"
                >
                  <span className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] block">
                    0{idx + 1} · {lang === 'vi' ? s.seasonVi : s.seasonEn}
                  </span>
                  <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {lang === 'vi' ? s.titleVi : s.titleEn}
                  </h3>
                  <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {lang === 'vi' ? s.detailVi : s.detailEn}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Interactive Community Coffee Grove (Adopt & Care for Educational Coffee Trees) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                  <Sprout className="w-3.5 h-3.5" />
                  {t('Vườn Cây Thành Viên ROAR', 'ROAR Community Grove')}
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Ghi Danh Đồng Hành 1 Cây Cà Phê Giáo Dục', 'Companion an Educational Coffee Tree')}
                </h2>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                  {t(
                    'Đặt tên thân thương cho cây cà phê biểu trưng tại Cầu Đất, Đắk Lắk hoặc Măng Đen để theo dõi nhật ký mùa vụ và lan tỏa canh tác xanh (+15 điểm ROAR Club).',
                    'Name a symbolic coffee tree in Cau Dat, Dak Lak, or Mang Den to follow seasonal field logs and celebrate sustainable farming (+15 ROAR points).'
                  )}
                </p>
              </div>

              <form onSubmit={handleAdoptTree} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                    {t('Chọn vùng trồng đồng hành', 'Select Partner Plot')}
                  </label>
                  <select
                    value={selectedPlotCode}
                    onChange={(e) => setSelectedPlotCode(e.target.value as FarmPlotSpec['code'])}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA]"
                  >
                    {HIGHLAND_PLOTS.map((p) => (
                      <option key={p.code} value={p.code}>
                        {lang === 'vi' ? p.nameVi : p.nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                    {t('Tên thành viên đồng hành *', 'Your Display Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={treeMemberName}
                    onChange={(e) => setTreeMemberName(e.target.value)}
                    placeholder={t('VD: Minh Anh · ROAR Club', 'e.g. Minh Anh · ROAR Club')}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                    {t('Đặt tên cho cây cà phê *', 'Coffee Tree Nickname *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={treeNickname}
                    onChange={(e) => setTreeNickname(e.target.value)}
                    placeholder={t('VD: Bình Minh Cầu Đất #26', 'e.g. Cau Dat Dawn #26')}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                    {t('Lời nhắn gửi nông hộ Tây Nguyên', 'Dedication Note for Highland Growers')}
                  </label>
                  <textarea
                    rows={2}
                    value={treeNote}
                    onChange={(e) => setTreeNote(e.target.value)}
                    placeholder={t('Chúc vụ mùa bội thu, hạt chín đỏ thơm ngát...', 'Wishing a vibrant, sustainable harvest...')}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={adoptingTree}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#00552B] text-white text-xs sm:text-sm font-bold hover:bg-[#003D25] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Leaf className="w-4 h-4 text-[#C6A667]" />
                  <span>{adoptingTree ? t('Đang ghi danh...', 'Registering...') : t('Ghi Danh Cây Cà Phê Của Tôi', 'Register My Coffee Tree')}</span>
                </button>
              </form>
            </div>

            {/* Live Community Grove Wall */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Vườn Cây Thành Viên Đang Chăm Sóc', 'Active Community Companion Trees')}
                </h3>
                <span className="text-xs font-mono text-[#00552B] dark:text-[#C6A667]">
                  {recentTrees.length} {t('cây mới nhất', 'latest trees')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {recentTrees.slice(0, 8).map((tree) => (
                  <div
                    key={tree.id}
                    className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="font-bold text-[#00552B] dark:text-[#C6A667]">{tree.tree_code}</span>
                        <span className="text-[#202020]/55 dark:text-[#F1EFEA]/55">{plotLabel(tree.plot_code)}</span>
                      </div>
                      <h4 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">{tree.tree_nickname}</h4>
                      <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                        {t('Đồng hành:', 'Companion:')} <strong>{tree.member_name}</strong>
                      </p>
                      {tree.dedication_note && (
                        <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 italic line-clamp-2">
                          “{tree.dedication_note}”
                        </p>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#202020]/65 dark:text-[#F1EFEA]/65 inline-flex items-center gap-1">
                        <Sun className="w-3.5 h-3.5 text-[#C6A667]" />
                        {tree.water_count} {t('lượt chăm sóc', 'cares')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleWaterTree(tree)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] text-[11px] font-semibold hover:bg-[#00552B] hover:text-white transition-colors cursor-pointer"
                      >
                        <Droplets className="w-3 h-3" />
                        <span>{t('Tưới cây', 'Water')}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Seasonal Harvest Dispatches */}
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Nhật Ký Mùa Vụ Thực Địa Từ Nông Trại Đối Tác', 'Seasonal Harvest Dispatches From Partner Farms')}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                ...liveDispatches.map((ld) => ({
                  id: `cms-${ld.id}`,
                  imageKey: ld.image_key || 'hero_highland_harvest_banner',
                  dateVi: ld.season_label || ld.season_tag || String(ld.created_at || '').slice(0, 10),
                  dateEn: ld.season_label || ld.season_tag || String(ld.created_at || '').slice(0, 10),
                  plotVi:
                    ld.plot_code === 'cau-dat-arabica'
                      ? 'Cầu Đất 1.500m'
                      : ld.plot_code === 'dak-lak-robusta'
                      ? 'Đắk Lắk Bazan'
                      : ld.plot_code === 'mang-den-bourbon'
                      ? 'Măng Đen 1.200m'
                      : ld.plot_code || ld.farm_plot || 'Trang Trại ROAR',
                  plotEn:
                    ld.plot_code === 'cau-dat-arabica'
                      ? 'Cau Dat 1,500m'
                      : ld.plot_code === 'dak-lak-robusta'
                      ? 'Dak Lak Basalt'
                      : ld.plot_code === 'mang-den-bourbon'
                      ? 'Mang Den 1,200m'
                      : ld.plot_code || ld.farm_plot || 'ROAR Highland Farm',
                  titleVi: ld.title_vi,
                  titleEn: ld.title_en || ld.title_vi,
                  bodyVi: ld.moisture_note ? `${ld.summary_vi} (${ld.moisture_note})` : ld.summary_vi,
                  bodyEn: ld.moisture_note ? `${ld.summary_en || ld.summary_vi} (${ld.moisture_note})` : ld.summary_en || ld.summary_vi,
                })),
                ...SEASONAL_DISPATCHES,
              ].map((d) => (
                <article
                  key={d.id}
                  className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/10] bg-[#EFECE4] dark:bg-[#0E1512]">
                    <MediaImage
                      imageKey={d.imageKey}
                      alt={lang === 'vi' ? d.titleVi : d.titleEn}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-2 flex-1">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                      <span>{lang === 'vi' ? d.dateVi : d.dateEn}</span>
                      <span>·</span>
                      <span>{lang === 'vi' ? d.plotVi : d.plotEn}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
                      {lang === 'vi' ? d.titleVi : d.titleEn}
                    </h3>
                    <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                      {lang === 'vi' ? d.bodyVi : d.bodyEn}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          TAB 3: FARM TOURS, CUPPING & MEMBER COMMUNITY RSVP
         ═══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'experiences' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-1">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                {t('Lịch Trải Nghiệm Chính Thức', 'Official Member Experiences')}
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Tham Quan Nông Trại & Buổi Cupping Cộng Đồng ROAR', 'Partner Farm Visits & Community Cuppings')}
              </h2>
            </div>

            <div className="space-y-4">
              {FARM_EXPERIENCES.map((exp) => {
                const selected = selectedExpCode === exp.code;
                return (
                  <div
                    key={exp.code}
                    className={`rounded-2xl border p-5 transition-colors space-y-2.5 ${
                      selected
                        ? 'bg-[#FAF8F3] dark:bg-[#121C17] border-[#00552B] dark:border-[#C6A667]'
                        : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                      <span>{lang === 'vi' ? exp.tagVi : exp.tagEn}</span>
                      <span>{lang === 'vi' ? exp.scheduleVi : exp.scheduleEn}</span>
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {lang === 'vi' ? exp.titleVi : exp.titleEn}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                      {lang === 'vi' ? exp.descVi : exp.descEn}
                    </p>
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#202020]/8 dark:border-white/10 text-xs">
                      <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">
                        <MapPin className="w-3.5 h-3.5 inline mr-1 text-[#00552B] dark:text-[#C6A667]" />
                        {lang === 'vi' ? exp.locationVi : exp.locationEn} · <strong>{lang === 'vi' ? exp.feeVi : exp.feeEn}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedExpCode(exp.code)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#00552B] text-white'
                            : 'border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white'
                        }`}
                      >
                        {selected ? t('Đang chọn giữ chỗ', 'Selected') : t('Chọn chương trình này', 'Select Session')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: RSVP Form + Community Bridge */}
          <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Đăng Ký Giữ Chỗ Ưu Tiên Chủ Thẻ', 'Reserve Priority Cardholder Seat')}
                </h3>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {issuedClubCard || issuedNeighborCard
                    ? t(
                        `Hệ thống tự động đính kèm số thẻ ${issuedClubCard?.card_number || issuedNeighborCard?.card_number} để ưu tiên xếp lịch.`,
                        `Automatically attaching your card ${issuedClubCard?.card_number || issuedNeighborCard?.card_number} for priority seating.`
                      )
                    : t(
                        'Phát hành Thẻ ROAR Club hoặc Thẻ Hàng Xóm ở mục đầu để nhận quyền ưu tiên miễn phí buổi Cupping!',
                        'Issue a ROAR Club or Neighbor Pass first to unlock complimentary cupping priority!'
                      )}
                </p>
              </div>

              <form onSubmit={handleBookExperience} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                    {t('Chương trình đã chọn', 'Selected Experience')}
                  </label>
                  <select
                    value={selectedExpCode}
                    onChange={(e) => setSelectedExpCode(e.target.value)}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-xs sm:text-sm text-[#202020] dark:text-[#F1EFEA]"
                  >
                    {FARM_EXPERIENCES.map((exp) => (
                      <option key={exp.code} value={exp.code}>
                        {lang === 'vi' ? exp.titleVi : exp.titleEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                      {t('Họ và tên *', 'Full Name *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={rsvpName}
                      onChange={(e) => setRsvpName(e.target.value)}
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                      {t('Số điện thoại *', 'Phone *')}
                    </label>
                    <input
                      type="tel"
                      required
                      value={rsvpPhone}
                      onChange={(e) => setRsvpPhone(e.target.value)}
                      className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                    {t('Số khách tham dự', 'Number of Guests')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={rsvpGuests}
                    onChange={(e) => setRsvpGuests(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1">
                    {t('Ghi chú thêm (gu cà phê, ngày dự kiến)', 'Notes (brew preference, preferred date)')}
                  </label>
                  <textarea
                    rows={2}
                    value={rsvpNote}
                    onChange={(e) => setRsvpNote(e.target.value)}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#FAF8F3] dark:bg-[#0E1512] px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingRsvp}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#00552B] text-white text-sm font-bold hover:bg-[#003D25] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submittingRsvp ? t('Đang gửi đăng ký...', 'Submitting...') : t('Xác Nhận Giữ Chỗ', 'Confirm Reservation')}
                </button>
              </form>

              {myRsvps.length > 0 && (
                <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    {t('Lịch bạn đã đăng ký', 'Your Confirmed Bookings')}
                  </p>
                  {myRsvps.slice(0, 3).map((r) => (
                    <div key={r.id} className="text-xs flex items-center justify-between gap-2 text-[#202020]/80 dark:text-[#F1EFEA]/80">
                      <span className="truncate font-medium">{r.experience_code}</span>
                      <span className="font-mono text-[#00552B] dark:text-[#C6A667] shrink-0">
                        {r.guests_count} {t('khách', 'guests')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#003D25] text-[#F8F5EF] rounded-2xl p-5 space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#C6A667] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                {t('Kết Nối Cộng Đồng ROAR', 'Connect With ROAR Community')}
              </p>
              <h3 className="text-base font-bold">
                {t('Chia Sẻ Góc Pha, Hỏi Đáp Roaster & Mua Chung Hàng Xóm', 'Share Brews, Ask Roasters & Join Neighbor Group Buys')}
              </h3>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  to={localePath('/community')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold hover:bg-[#d8bb7f]"
                >
                  <span>{t('Vào Cộng Đồng ROAR', 'Enter Community')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  to={localePath('/mua-chung')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/25 text-white text-xs font-semibold hover:bg-white/10"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{t('Mua Chung Hàng Xóm', 'Neighbor Group Buy')}</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cross-Ecosystem Interlink Hub */}
      <EcosystemInterlinkHub context="community" currentId="farm-membership" />
    </div>
  );
};
