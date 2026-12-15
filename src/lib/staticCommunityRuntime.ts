/**
 * Static runtime fallback for Community, Member Avatars, Daily Quests,
 * Cafe QR Arena, and Ops POS/Smart-Reorder routes so static deployments
 * (roarcoffee.vn on Vercel/Cloudflare/Netlify) work 100% identically to Express+SQLite.
 */

const COMMUNITY_STORAGE_KEY = 'roar_static_community_v1';

export interface StaticCommunityUser {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: 'customer' | 'b2b_partner' | 'admin';
  memberCode: string;
  tier: string;
  avatarUrl?: string;
  bio?: string;
  city?: string;
  points?: number;
  createdAt: string;
}

export interface StaticCommunityContext {
  pathname: string;
  method: string;
  searchParams: URLSearchParams;
  body: any;
  headers: Headers;
  state: any;
  snap: any;
  resolveTokenUser: () => StaticCommunityUser | null;
  writeState: () => void;
  jsonResponse: (data: any, status?: number) => Response;
  awardPoints: (user: StaticCommunityUser, points: number, descVi: string, descEn: string, source?: any) => void;
}

interface CommunityPostRec {
  id: number;
  userId: number | null;
  authorName: string;
  authorAvatarUrl: string;
  authorTier: string;
  authorRole: string;
  city: string;
  brewMethod: string;
  ratio: string;
  tempC: string;
  brewTime: string;
  captionVi: string;
  captionEn: string;
  imageUrl: string;
  productSlug: string;
  productNameVi: string;
  productNameEn: string;
  pairingSlug: string;
  pairingNameVi: string;
  pairingNameEn: string;
  hearts: number;
  createdAt: string;
}

interface CommunityCommentRec {
  id: number;
  post_id: number;
  user_id: number | null;
  author_name: string;
  author_avatar_url: string;
  author_role: string;
  author_tier: string;
  content: string;
  created_at: string;
}

interface QaAnswerRec {
  id: number;
  question_id: number;
  user_id: number | null;
  author_name: string;
  author_avatar_url: string;
  author_role: string;
  author_tier: string;
  is_official_roaster: number;
  body: string;
  helpful_count: number;
  created_at: string;
}

interface QaQuestionRec {
  id: number;
  user_id: number | null;
  product_slug: string;
  category: string;
  author_name: string;
  author_avatar_url: string;
  author_tier: string;
  title: string;
  body: string;
  created_at: string;
  answers: QaAnswerRec[];
}

interface CommunityEventRec {
  id: number;
  slug: string;
  title_vi: string;
  title_en: string;
  subtitle_vi: string;
  subtitle_en: string;
  event_type: string;
  city: string;
  venue_vi: string;
  venue_en: string;
  event_date: string;
  event_time: string;
  capacity: number;
  points_reward: number;
  image_url: string;
  rsvps: Array<{
    userId: number;
    fullName: string;
    ticketCode: string;
    guestsCount: number;
    note: string;
    createdAt: string;
  }>;
}

interface CommunityStore {
  posts: CommunityPostRec[];
  postLikes: Record<string, boolean>; // `${postId}:${userId}`
  comments: CommunityCommentRec[];
  questions: QaQuestionRec[];
  helpfulVotes: Record<string, boolean>; // `${answerId}:${userId}`
  follows: Record<string, boolean>; // `${followerId}:${followingId}`
  events: CommunityEventRec[];
  dailyPostRewards: Record<string, boolean>; // `${userId}:${YYYY-MM-DD}`
  quests: Record<string, { completedKeys: string[]; claimedAt?: string }>; // `${userId}:${YYYY-MM-DD}`
  passports?: Record<string, { stamps: number; cycleCount: number; midClaimedCycle: number; lastVoucherCode: string }>;
  arenaRooms: Array<{
    code: string;
    title: string;
    venueName: string;
    gameKey: string;
    hostName: string;
    hostUserId: number | null;
    prizeText: string;
    status: 'open' | 'closed';
    createdAt: string;
    entries: Array<{
      id: number;
      playerName: string;
      userId: number | null;
      score: number;
      updatedAt: string;
    }>;
  }>;
}

function nowSql(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDefaultCommunityStore(): CommunityStore {
  return {
    posts: [
      {
        id: 101,
        userId: 2,
        authorName: 'Nguyễn Minh Quân',
        authorAvatarUrl: '',
        authorTier: 'ROAR Reserve',
        authorRole: 'customer',
        city: 'TP. Hồ Chí Minh',
        brewMethod: 'Phin',
        ratio: '25g / 90ml',
        tempC: '93°C',
        brewTime: '4:10',
        captionVi:
          'Sáng thứ Hai không thể thiếu một ly Phin Truyền Thống ủ nở 45 giây. Lớp crema sánh nâu cánh gián, hậu vị cacao kéo dài cùng vài hạt Macca Đắk Lắk rang mộc giòn tan!',
        captionEn:
          'Monday ritual with Traditional Phin and a 45s bloom. Thick mahogany body, dark cacao finish paired with crunchy Dak Lak Macadamia nuts!',
        imageUrl: '/assets/journal/journal_sua_da_culture.jpg',
        productSlug: 'roar-phin-traditional',
        productNameVi: 'ROAR Phin Truyền Thống (Sư Tử)',
        productNameEn: 'ROAR Traditional Phin (Lion)',
        pairingSlug: 'roar-macca-dak-lak',
        pairingNameVi: 'Hạt Macca Đắk Lắk Nứt Vỏ',
        pairingNameEn: 'Dak Lak Cracked Macadamia',
        hearts: 48,
        createdAt: '2026-12-03 07:45:00',
      },
      {
        id: 102,
        userId: 1,
        authorName: 'ROAR Head Roaster',
        authorAvatarUrl: '',
        authorTier: 'ROAR Reserve',
        authorRole: 'admin',
        city: 'Đà Lạt · Lâm Đồng',
        brewMethod: 'Pour-Over V60',
        ratio: '15g / 240ml',
        tempC: '92°C',
        brewTime: '2:45',
        captionVi:
          'Thử mẻ Cầu Đất Arabica rang sáng mới ra lò sáng nay: hương hoa nhài, cam vàng và mật ong rừng bung tỏa cực sạch ở nhiệt độ 92°C. Rót 3 nhịp 45ml - 105ml - 90ml nhé cả nhà!',
        captionEn:
          'Dialing in this morning’s fresh Cau Dat Arabica light roast: jasmine, sweet citrus, and wild honey shine at 92°C with a 3-pour 45ml-105ml-90ml recipe!',
        imageUrl: '/assets/journal/journal_degassing_bloom.jpg',
        productSlug: 'roar-signature-reserve',
        productNameVi: 'ROAR Signature Reserve (Báo Đen)',
        productNameEn: 'ROAR Signature Reserve (Black Panther)',
        pairingSlug: 'roar-hat-dieu-rang-cui',
        pairingNameVi: 'Hạt Điều Bình Phước Rang Củi',
        pairingNameEn: 'Wood-Roasted Binh Phuoc Cashews',
        hearts: 63,
        createdAt: '2026-12-02 09:15:00',
      },
      {
        id: 103,
        userId: null,
        authorName: 'Trần Khánh Linh',
        authorAvatarUrl: '',
        authorTier: 'ROAR Gold',
        authorRole: 'customer',
        city: 'Hà Nội',
        brewMethod: 'Espresso',
        ratio: '18g / 36ml',
        tempC: '93°C',
        brewTime: '0:28',
        captionVi:
          'Chiết xuất double shot ROAR Espresso Gold ở 9 bar: lớp crema dày mượt màu hổ phách, pha Iced Latte không đường mà vẫn ngọt hậu caramel tự nhiên.',
        captionEn:
          'Pulling a 9-bar double shot of ROAR Espresso Gold: syrupy tiger-stripe crema that makes an unsweetened iced latte taste naturally caramel-sweet.',
        imageUrl: '/assets/journal/journal_espresso_crema.jpg',
        productSlug: 'roar-espresso-gold',
        productNameVi: 'ROAR Espresso Gold (Đại Bàng)',
        productNameEn: 'ROAR Espresso Gold (Eagle)',
        pairingSlug: 'roar-cacao-dak-lak',
        pairingNameVi: 'Bột Cacao Nguyên Chất Đắk Lắk',
        pairingNameEn: 'Pure Dak Lak Cacao Powder',
        hearts: 39,
        createdAt: '2026-12-01 08:20:00',
      },
      {
        id: 104,
        userId: null,
        authorName: 'Lê Hoàng Nam',
        authorAvatarUrl: '',
        authorTier: 'ROAR Gold',
        authorRole: 'customer',
        city: 'Đà Nẵng',
        brewMethod: 'Cold Brew',
        ratio: '65g / 650ml',
        tempC: '4°C',
        brewTime: '14:00h',
        captionVi:
          'Ủ lạnh 14 tiếng bằng bình thủy tinh, thêm 2 lát cam vàng sấy: uống cực êm bụng buổi chiều nắng, thơm mát không hề gắt vị.',
        captionEn:
          '14-hour glass carafe cold brew with two orange slices: super smooth afternoon refresher with zero bitterness.',
        imageUrl: '/assets/journal/journal_latte_art_milk.jpg',
        productSlug: 'roar-espresso-fox',
        productNameVi: 'ROAR Espresso (Cáo)',
        productNameEn: 'ROAR Espresso (Fox)',
        pairingSlug: '',
        pairingNameVi: '',
        pairingNameEn: '',
        hearts: 27,
        createdAt: '2026-11-30 14:30:00',
      },
    ],
    postLikes: {},
    comments: [
      {
        id: 201,
        post_id: 101,
        user_id: 1,
        author_name: 'ROAR Head Roaster',
        author_avatar_url: '',
        author_role: 'admin',
        author_tier: 'ROAR Reserve',
        content: 'Tỷ lệ 25g/90ml với nhiệt 93°C là chuẩn vàng cho dòng Phin Sư Tử luôn anh Quân ơi! Ủ 45 giây giúp crema dày và hậu ngọt cacao rõ nhất.',
        created_at: '2026-12-03 08:05:00',
      },
    ],
    questions: [
      {
        id: 301,
        user_id: 2,
        product_slug: 'roar-phin-traditional',
        category: 'brewing',
        author_name: 'Nguyễn Minh Quân',
        author_avatar_url: '',
        author_tier: 'ROAR Reserve',
        title: 'Pha Phin Sư Tử để uống cà phê sữa đá nên chọn độ xay nào và ủ bao nhiêu giây?',
        body: 'Mình dùng phin nhôm 25g, muốn cà phê nhỏ giọt chậm vừa phải, đậm thơm socola nhưng không bị khét hay đắng gắt.',
        created_at: '2026-12-02 10:00:00',
        answers: [
          {
            id: 401,
            question_id: 301,
            user_id: 1,
            author_name: 'ROAR Head Roaster',
            author_avatar_url: '',
            author_role: 'admin',
            author_tier: 'ROAR Reserve',
            is_official_roaster: 1,
            body: 'Bạn chọn cỡ xay Phin (Medium-Coarse ~700–800µm), tráng phin nước nóng, rót 30ml nước 92–93°C ủ nở 45 giây rồi châm thêm 60ml. Tốc độ chuẩn khoảng 1 giọt/giây trong 4 phút là ra ly sữa đá sánh mịn, ngọt hậu cacao!',
            helpful_count: 19,
            created_at: '2026-12-02 10:25:00',
          },
        ],
      },
      {
        id: 302,
        user_id: null,
        product_slug: 'roar-espresso-gold',
        category: 'storage',
        author_name: 'Phạm Thu Hà',
        author_avatar_url: '',
        author_tier: 'ROAR Gold',
        title: 'Hạt ROAR Espresso Gold mới rang sau khi mở túi van một chiều bảo quản bao lâu ngon nhất?',
        body: 'Nhà mình uống khoảng 2 ly mỗi sáng, mua túi 500g không biết nên chia hũ kín hay để nguyên túi zip van một chiều?',
        created_at: '2026-12-01 15:10:00',
        answers: [
          {
            id: 402,
            question_id: 302,
            user_id: 1,
            author_name: 'ROAR Head Roaster',
            author_avatar_url: '',
            author_role: 'admin',
            author_tier: 'ROAR Reserve',
            is_official_roaster: 1,
            body: 'Cứ giữ nguyên trong túi van một chiều chính hãng ROAR, ép nhẹ hết không khí ra rồi kéo kín zip, để nơi khô thoáng tránh nắng. Hạt giữ đỉnh hương thơm trong 4–6 tuần sau khi mở túi (tuyệt đối không cất tủ lạnh để tránh hút ẩm và ám mùi).',
            helpful_count: 14,
            created_at: '2026-12-01 15:40:00',
          },
        ],
      },
    ],
    helpfulVotes: {},
    follows: {},
    events: [
      {
        id: 501,
        slug: 'cupping-cau-dat-harvest-2026',
        title_vi: 'Public Cupping · Thử Nếm Mùa Vụ Cầu Đất & Honey Đắk Lắk',
        title_en: 'Public Cupping · Cau Dat & Dak Lak Honey Harvest Tasting',
        subtitle_vi: 'Trải nghiệm thử nếm chuẩn SCA 6 dòng Specialty mới nhất trực tiếp cùng Head Roaster ROAR.',
        subtitle_en: 'Experience an SCA-protocol tasting of 6 freshly roasted specialty micro-lots with ROAR Head Roaster.',
        event_type: 'cupping',
        city: 'TP. Hồ Chí Minh',
        venue_vi: 'ROAR Flagship Tasting Lab · Quận 1, TP.HCM',
        venue_en: 'ROAR Flagship Tasting Lab · District 1, HCMC',
        event_date: '2026-12-19',
        event_time: '09:30 - 11:30',
        capacity: 24,
        points_reward: 50,
        image_url: '/assets/journal/journal_degassing_bloom.jpg',
        rsvps: [
          { userId: 2, fullName: 'Nguyễn Minh Quân', ticketCode: 'ROAR-EVT-501882', guestsCount: 1, note: '', createdAt: '2026-12-01 10:00:00' },
        ],
      },
      {
        id: 502,
        slug: 'workshop-phin-latte-art',
        title_vi: 'Workshop Pha Phin Đậm Vị & Sữa Đá Chuẩn Quán Tại Nhà',
        title_en: 'Home Phin Brewing & Barista Iced Milk Coffee Workshop',
        subtitle_vi: 'Học cách canh nhiệt độ, tỉ lệ ủ nở và đánh bọt cà phê muối mịn chuẩn ROAR Lounge.',
        subtitle_en: 'Master water temperature, bloom timing, and silky salted-cream foam at home.',
        event_type: 'workshop',
        city: 'Hà Nội',
        venue_vi: 'ROAR Tasting Corner · Hoàn Kiếm, Hà Nội',
        venue_en: 'ROAR Tasting Corner · Hoan Kiem, Hanoi',
        event_date: '2026-12-26',
        event_time: '14:30 - 16:30',
        capacity: 20,
        points_reward: 40,
        image_url: '/assets/journal/journal_sua_da_culture.jpg',
        rsvps: [],
      },
      {
        id: 503,
        slug: 'roar-online-brew-live-session',
        title_vi: 'Livestream Hỏi Đáp Rang Xay & Bốc Thăm Quà Tặng Hội Viên',
        title_en: 'Live Roaster Q&A & Member Giveaway Stream',
        subtitle_vi: 'Giao lưu trực tuyến cách chỉnh máy pha Espresso tại nhà + săn mã giảm giá độc quyền.',
        subtitle_en: 'Interactive live session on home Espresso dial-in plus exclusive member vouchers.',
        event_type: 'livestream',
        city: 'Online Toàn Quốc',
        venue_vi: 'Trực tuyến trên ROAR Community & Fanpage',
        venue_en: 'Online via ROAR Community & Official Stream',
        event_date: '2027-01-03',
        event_time: '20:00 - 21:15',
        capacity: 200,
        points_reward: 25,
        image_url: '/assets/journal/journal_espresso_crema.jpg',
        rsvps: [],
      },
      {
        id: 504,
        slug: 'roastery-open-day-dak-lak',
        title_vi: 'Roastery Open Day · Tham Quan Xưởng Rang & Hạt Dinh Dưỡng',
        title_en: 'Roastery Open Day · Drum Roaster & Highland Nuts Tour',
        subtitle_vi: 'Trực tiếp xem quy trình rang Hot-Air, tách vỏ Macca và thưởng thức Cold Brew miễn phí.',
        subtitle_en: 'Watch live drum roasting, Macadamia sorting, and enjoy complimentary Cold Brew flights.',
        event_type: 'meetup',
        city: 'Đắk Lắk',
        venue_vi: 'Xưởng Rang ROAR COFFEE® · Buôn Ma Thuột',
        venue_en: 'ROAR COFFEE® Roastery · Buon Ma Thuot',
        event_date: '2027-01-10',
        event_time: '08:30 - 11:30',
        capacity: 30,
        points_reward: 80,
        image_url: '/assets/journal/journal_latte_art_milk.jpg',
        rsvps: [],
      },
    ],
    dailyPostRewards: {},
    quests: {},
    arenaRooms: [
      {
        code: 'ROARQ1',
        title: 'Đấu Trường Cà Phê Sáng Quận 1',
        venueName: 'ROAR Flagship Café · TP.HCM',
        gameKey: 'roar_suika_drop',
        hostName: 'ROAR Barista',
        hostUserId: 1,
        prizeText: 'Top 1 tặng 1 Ly Cold Brew Cam Sả + 100 điểm ROAR',
        status: 'open',
        createdAt: '2026-12-03 08:00:00',
        entries: [
          { id: 1, playerName: 'Minh Quân', userId: 2, score: 1840, updatedAt: '2026-12-03 08:30:00' },
          { id: 2, playerName: 'Khánh Linh', userId: null, score: 1520, updatedAt: '2026-12-03 08:42:00' },
        ],
      },
    ],
  };
}

function readCommunityStore(): CommunityStore {
  try {
    const raw = window.localStorage.getItem(COMMUNITY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const defaults = getDefaultCommunityStore();
      return {
        posts: Array.isArray(parsed.posts) && parsed.posts.length > 0 ? parsed.posts : defaults.posts,
        postLikes: parsed.postLikes && typeof parsed.postLikes === 'object' ? parsed.postLikes : {},
        comments: Array.isArray(parsed.comments) ? parsed.comments : defaults.comments,
        questions: Array.isArray(parsed.questions) && parsed.questions.length > 0 ? parsed.questions : defaults.questions,
        helpfulVotes: parsed.helpfulVotes && typeof parsed.helpfulVotes === 'object' ? parsed.helpfulVotes : {},
        follows: parsed.follows && typeof parsed.follows === 'object' ? parsed.follows : {},
        events: Array.isArray(parsed.events) && parsed.events.length > 0 ? parsed.events : defaults.events,
        dailyPostRewards: parsed.dailyPostRewards && typeof parsed.dailyPostRewards === 'object' ? parsed.dailyPostRewards : {},
        quests: parsed.quests && typeof parsed.quests === 'object' ? parsed.quests : {},
        arenaRooms: Array.isArray(parsed.arenaRooms) && parsed.arenaRooms.length > 0 ? parsed.arenaRooms : defaults.arenaRooms,
      };
    }
  } catch {
    // fallback to defaults
  }
  return getDefaultCommunityStore();
}

function writeCommunityStore(store: CommunityStore): boolean {
  try {
    window.localStorage.setItem(COMMUNITY_STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    // QuotaExceededError protection: trim oldest embedded base64 images on older posts and retry
    try {
      const trimmed: CommunityStore = {
        ...store,
        posts: store.posts.slice(0, 35).map((p, idx) =>
          idx >= 12 && p.imageUrl.startsWith('data:image/')
            ? { ...p, imageUrl: '/assets/journal/journal_sua_da_culture.jpg' }
            : p
        ),
      };
      window.localStorage.setItem(COMMUNITY_STORAGE_KEY, JSON.stringify(trimmed));
      return true;
    } catch {
      return false;
    }
  }
}

function sanitizeImageDataUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(s)) {
    // Limit static data URL size (~1.5MB base64)
    if (s.length <= 2_100_000) return s;
  }
  return '';
}

function buildProductLookup(state: any, snap: any): Map<string, any> {
  const map = new Map<string, any>();
  const baseProducts = Array.isArray(snap?.tables?.products) ? snap.tables.products : [];
  const created = Array.isArray(state?.createdProducts) ? state.createdProducts : [];
  const all = [...baseProducts, ...created];
  for (const p of all) {
    if (!p?.slug) continue;
    const overlay = state?.productsOverlay?.[p.id] || {};
    const merged = { ...p, ...overlay };
    let variants: any[] = [];
    try {
      variants = Array.isArray(merged.variants)
        ? merged.variants
        : JSON.parse(merged.variants_json || '[]');
    } catch {
      variants = [];
    }
    const v0 = variants[0] || {};
    map.set(String(merged.slug), {
      productId: Number(merged.id || 0),
      slug: String(merged.slug),
      sku: String(merged.sku || ''),
      nameVi: String(merged.name_vi || merged.slug),
      nameEn: String(merged.name_en || merged.name_vi || merged.slug),
      variantLabel: String(v0.label_vi || v0.label || '250g'),
      priceVnd: Number(v0.price_vnd || merged.base_price_vnd || 195000),
      priceUsd: Number(v0.price_usd || merged.base_price_usd || 9),
      imageKey: String(merged.image_key || merged.image_url || ''),
      category: merged.category || 'roasted_ground',
    });
  }
  return map;
}

export function handleStaticCommunityFallback(ctx: StaticCommunityContext): Response | null {
  const { pathname, method, searchParams, body, state, snap, resolveTokenUser, writeState, jsonResponse, awardPoints } = ctx;

  // 1. Account Avatar Upload & Remove
  if (pathname === '/api/account/avatar' && method === 'POST') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Vui lòng đăng nhập để cập nhật ảnh đại diện.' }, 401);
    const cleanDataUrl = sanitizeImageDataUrl(body?.imageDataUrl);
    if (!cleanDataUrl) {
      return jsonResponse({ error: 'Định dạng ảnh không hợp lệ hoặc vượt dung lượng cho phép.' }, 400);
    }
    u.avatarUrl = cleanDataUrl;
    writeState();

    // Propagate avatar into user's existing community posts/comments/Q&A
    const cStore = readCommunityStore();
    cStore.posts = cStore.posts.map((p) => (p.userId === u.id ? { ...p, authorAvatarUrl: cleanDataUrl } : p));
    cStore.comments = cStore.comments.map((c) => (c.user_id === u.id ? { ...c, author_avatar_url: cleanDataUrl } : c));
    cStore.questions = cStore.questions.map((q) => ({
      ...q,
      author_avatar_url: q.user_id === u.id ? cleanDataUrl : q.author_avatar_url,
      answers: q.answers.map((a) => (a.user_id === u.id ? { ...a, author_avatar_url: cleanDataUrl } : a)),
    }));
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, avatarUrl: cleanDataUrl });
  }

  if (pathname === '/api/account/avatar' && method === 'DELETE') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    u.avatarUrl = '';
    writeState();
    const cStore = readCommunityStore();
    cStore.posts = cStore.posts.map((p) => (p.userId === u.id ? { ...p, authorAvatarUrl: '' } : p));
    cStore.comments = cStore.comments.map((c) => (c.user_id === u.id ? { ...c, author_avatar_url: '' } : c));
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, avatarUrl: '' });
  }

  // 2. Community Brew Posts Feed
  if (pathname === '/api/community/posts' && method === 'GET') {
    const me = resolveTokenUser();
    const cStore = readCommunityStore();
    const prodMap = buildProductLookup(state, snap);
    const limit = Math.min(60, Math.max(1, Number(searchParams.get('limit') || 40)));
    const methodFilter = String(searchParams.get('method') || '').trim();

    const usersById = new Map<number, StaticCommunityUser>();
    for (const usr of state.users || []) usersById.set(usr.id, usr);

    const hydrated = cStore.posts
      .filter((p) => !methodFilter || methodFilter === 'all' || p.brewMethod === methodFilter)
      .slice(0, limit)
      .map((p) => {
        const owner = p.userId ? usersById.get(p.userId) : undefined;
        const commentsCount = cStore.comments.filter((c) => c.post_id === p.id).length;
        const likedByMe = me ? Boolean(cStore.postLikes[`${p.id}:${me.id}`]) : false;
        return {
          ...p,
          authorAvatarUrl: owner?.avatarUrl || p.authorAvatarUrl || '',
          productShop: p.productSlug ? prodMap.get(p.productSlug) || null : null,
          pairingShop: p.pairingSlug ? prodMap.get(p.pairingSlug) || null : null,
          likedByMe,
          commentsCount,
        };
      });

    return jsonResponse({ posts: hydrated });
  }

  if (pathname === '/api/community/posts' && method === 'POST') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Vui lòng đăng nhập tài khoản ROAR để đăng bài.' }, 401);

    const caption = String(body?.caption || '').trim().slice(0, 800);
    if (caption.length < 5) {
      return jsonResponse({ error: 'Vui lòng nhập cảm nhận tối thiểu 5 ký tự.' }, 400);
    }
    const prodMap = buildProductLookup(state, snap);
    const productSlug = String(body?.productSlug || '').trim();
    const pairingSlug = String(body?.pairingSlug || '').trim();
    const mainProd = productSlug ? prodMap.get(productSlug) : null;
    const pairProd = pairingSlug ? prodMap.get(pairingSlug) : null;

    const uploadedDataUrl = sanitizeImageDataUrl(body?.photoDataUrl);
    const fallbackImg = String(body?.fallbackImageUrl || '').trim();
    const safeFallback =
      fallbackImg.startsWith('/') || fallbackImg.startsWith('data:image/')
        ? fallbackImg
        : '/assets/journal/journal_sua_da_culture.jpg';
    const finalImageUrl = uploadedDataUrl || safeFallback;

    const cStore = readCommunityStore();
    const nextId = Math.max(200, ...cStore.posts.map((p) => p.id)) + 1;
    const newPost: CommunityPostRec = {
      id: nextId,
      userId: u.id,
      authorName: u.fullName || 'ROAR Member',
      authorAvatarUrl: u.avatarUrl || '',
      authorTier: u.tier || 'ROAR Member',
      authorRole: u.role || 'customer',
      city: String(body?.city || u.city || 'TP. Hồ Chí Minh').trim().slice(0, 80) || 'TP. Hồ Chí Minh',
      brewMethod: String(body?.brewMethod || 'Phin').trim().slice(0, 40) || 'Phin',
      ratio: String(body?.ratio || '25g / 90ml').trim().slice(0, 40) || '25g / 90ml',
      tempC: String(body?.tempC || '93°C').trim().slice(0, 20) || '93°C',
      brewTime: String(body?.brewTime || '4:00').trim().slice(0, 20) || '4:00',
      captionVi: caption,
      captionEn: caption,
      imageUrl: finalImageUrl,
      productSlug: mainProd?.slug || productSlug,
      productNameVi: mainProd?.nameVi || '',
      productNameEn: mainProd?.nameEn || '',
      pairingSlug: pairProd?.slug || pairingSlug,
      pairingNameVi: pairProd?.nameVi || '',
      pairingNameEn: pairProd?.nameEn || '',
      hearts: 1,
      createdAt: nowSql(),
    };

    cStore.posts.unshift(newPost);
    cStore.postLikes[`${nextId}:${u.id}`] = true;

    const rewardKey = `${u.id}:${todayKey()}`;
    let pointsAwarded = 0;
    if (!cStore.dailyPostRewards[rewardKey]) {
      cStore.dailyPostRewards[rewardKey] = true;
      pointsAwarded = 30;
      awardPoints(
        u,
        30,
        'Thưởng đăng bài Khoe Ly Sáng Cộng Đồng ROAR',
        'Daily ROAR Community Morning Brew Post Bonus',
        'community'
      );
      writeState();
    }

    const saved = writeCommunityStore(cStore);
    if (!saved) {
      return jsonResponse({ error: 'Bộ nhớ trình duyệt đã đầy, hãy chọn ảnh nhỏ hơn một chút nhé.' }, 400);
    }

    return jsonResponse(
      {
        ok: true,
        post: {
          ...newPost,
          productShop: mainProd || null,
          pairingShop: pairProd || null,
          likedByMe: true,
          commentsCount: 0,
        },
        pointsAwarded,
      },
      201
    );
  }

  // 3. Like Post
  const likeMatch = pathname.match(/^\/api\/community\/posts\/(\d+)\/like$/);
  if (likeMatch && method === 'POST') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const postId = Number(likeMatch[1]);
    const cStore = readCommunityStore();
    const post = cStore.posts.find((p) => p.id === postId);
    if (!post) return jsonResponse({ error: 'Post not found' }, 404);
    const key = `${postId}:${u.id}`;
    if (cStore.postLikes[key]) {
      delete cStore.postLikes[key];
      post.hearts = Math.max(0, post.hearts - 1);
      writeCommunityStore(cStore);
      return jsonResponse({ ok: true, liked: false, hearts: post.hearts });
    }
    cStore.postLikes[key] = true;
    post.hearts += 1;
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, liked: true, hearts: post.hearts });
  }

  // 4. Post Comments GET / POST
  const commentMatch = pathname.match(/^\/api\/community\/posts\/(\d+)\/comments$/);
  if (commentMatch && method === 'GET') {
    const postId = Number(commentMatch[1]);
    const cStore = readCommunityStore();
    const comments = cStore.comments.filter((c) => c.post_id === postId);
    return jsonResponse({ comments });
  }

  if (commentMatch && method === 'POST') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const postId = Number(commentMatch[1]);
    const content = String(body?.content || '').trim().slice(0, 500);
    if (content.length < 2) return jsonResponse({ error: 'Nội dung bình luận quá ngắn.' }, 400);
    const cStore = readCommunityStore();
    const newComment: CommunityCommentRec = {
      id: Date.now(),
      post_id: postId,
      user_id: u.id,
      author_name: u.fullName || 'ROAR Member',
      author_avatar_url: u.avatarUrl || '',
      author_role: u.role || 'customer',
      author_tier: u.tier || 'ROAR Member',
      content,
      created_at: nowSql(),
    };
    cStore.comments.push(newComment);
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, comment: newComment }, 201);
  }

  // 5. Q&A Hub GET / POST (Exact schema parity with serverCommunityRoutes.ts)
  if (pathname === '/api/community/qa' && method === 'GET') {
    const me = resolveTokenUser();
    const cStore = readCommunityStore();
    const prodMap = buildProductLookup(state, snap);
    const productSlug = String(searchParams.get('productSlug') || '').trim();
    const topicFilter = String(searchParams.get('topic') || searchParams.get('category') || '').trim();

    const filtered = cStore.questions
      .filter((q) => (!productSlug || q.product_slug === productSlug) && (!topicFilter || topicFilter === 'all' || q.category === topicFilter))
      .map((q) => {
        const prod = q.product_slug ? prodMap.get(q.product_slug) : null;
        return {
          id: q.id,
          userId: q.user_id,
          authorName: q.author_name,
          authorAvatarUrl: q.author_avatar_url || '',
          authorTier: q.author_tier || 'ROAR Member',
          productSlug: q.product_slug || '',
          productNameVi: prod?.nameVi || '',
          productNameEn: prod?.nameEn || prod?.nameVi || '',
          topic: q.category || 'brewing',
          question: q.body ? `${q.title}${q.body && !q.title.endsWith('?') ? ' — ' : ' '}${q.body}`.trim() : q.title,
          createdAt: q.created_at,
          answers: (Array.isArray(q.answers) ? q.answers : []).map((a) => ({
            id: a.id,
            questionId: a.question_id,
            userId: a.user_id,
            authorName: a.author_name,
            authorAvatarUrl: a.author_avatar_url || '',
            authorTier: a.author_tier || 'ROAR Member',
            isRoasterOfficial: Boolean(a.is_official_roaster),
            isVerifiedBuyer: !a.is_official_roaster,
            answer: a.body,
            helpfulCount: Number(a.helpful_count || 0),
            helpfulByMe: me ? Boolean(cStore.helpfulVotes[`${a.id}:${me.id}`]) : false,
            createdAt: a.created_at,
          })),
        };
      });
    return jsonResponse({ questions: filtered });
  }

  if (pathname === '/api/community/qa' && method === 'POST') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Vui lòng đăng nhập để đặt câu hỏi.' }, 401);
    const questionText = String(body?.question || body?.title || '').trim().slice(0, 500);
    const qBody = String(body?.body || '').trim().slice(0, 1200);
    if (questionText.length < 6) return jsonResponse({ error: 'Vui lòng nhập câu hỏi rõ ràng tối thiểu 6 ký tự.' }, 400);
    const cStore = readCommunityStore();
    const nextId = Math.max(400, ...cStore.questions.map((q) => q.id)) + 1;
    const topicVal = String(body?.topic || body?.category || 'brewing').trim() || 'brewing';
    const question: QaQuestionRec = {
      id: nextId,
      user_id: u.id,
      product_slug: String(body?.productSlug || '').trim(),
      category: topicVal,
      author_name: u.fullName || 'ROAR Member',
      author_avatar_url: u.avatarUrl || '',
      author_tier: u.tier || 'ROAR Member',
      title: questionText,
      body: qBody,
      created_at: nowSql(),
      answers: [],
    };
    cStore.questions.unshift(question);
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, id: nextId, question }, 201);
  }

  const qaAnsMatch = pathname.match(/^\/api\/community\/qa\/(\d+)\/answers$/);
  if (qaAnsMatch && method === 'POST') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Vui lòng đăng nhập để trả lời.' }, 401);
    const qId = Number(qaAnsMatch[1]);
    const ansBody = String(body?.answer || body?.body || '').trim().slice(0, 1200);
    if (ansBody.length < 4) return jsonResponse({ error: 'Câu trả lời quá ngắn.' }, 400);
    const cStore = readCommunityStore();
    const q = cStore.questions.find((item) => item.id === qId);
    if (!q) return jsonResponse({ error: 'Question not found' }, 404);
    const answer: QaAnswerRec = {
      id: Date.now(),
      question_id: qId,
      user_id: u.id,
      author_name: u.fullName || 'ROAR Member',
      author_avatar_url: u.avatarUrl || '',
      author_role: u.role || 'customer',
      author_tier: u.tier || 'ROAR Member',
      is_official_roaster: u.role === 'admin' ? 1 : 0,
      body: ansBody,
      helpful_count: 0,
      created_at: nowSql(),
    };
    q.answers.push(answer);
    awardPoints(u, 10, 'Thưởng đóng góp câu trả lời cộng đồng ROAR', 'ROAR Community Q&A Answer Bonus', 'community');
    writeState();
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, id: answer.id, answer, pointsAwarded: 10 }, 201);
  }

  const qaHelpfulMatch = pathname.match(/^\/api\/community\/qa\/answers\/(\d+)\/helpful$/);
  if (qaHelpfulMatch && method === 'POST') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const ansId = Number(qaHelpfulMatch[1]);
    const cStore = readCommunityStore();
    let targetAns: QaAnswerRec | null = null;
    for (const q of cStore.questions) {
      const found = q.answers.find((a) => a.id === ansId);
      if (found) {
        targetAns = found;
        break;
      }
    }
    if (!targetAns) return jsonResponse({ error: 'Answer not found' }, 404);
    const key = `${ansId}:${u.id}`;
    if (cStore.helpfulVotes[key]) {
      delete cStore.helpfulVotes[key];
      targetAns.helpful_count = Math.max(0, targetAns.helpful_count - 1);
      writeCommunityStore(cStore);
      return jsonResponse({ ok: true, helpful: false, voted: false, helpfulCount: targetAns.helpful_count });
    }
    cStore.helpfulVotes[key] = true;
    targetAns.helpful_count += 1;
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, helpful: true, voted: true, helpfulCount: targetAns.helpful_count });
  }

  // 6. Public Member Profile (Strictly NO PII!) & Follow (Exact schema parity with serverCommunityRoutes.ts)
  const memberMatch = pathname.match(/^\/api\/community\/members\/(\d+)$/);
  if (memberMatch && method === 'GET') {
    const memberId = Number(memberMatch[1]);
    const me = resolveTokenUser();
    const target = (state.users || []).find((x: StaticCommunityUser) => x.id === memberId);
    if (!target) return jsonResponse({ error: 'Member not found' }, 404);
    const cStore = readCommunityStore();
    const memberPosts = cStore.posts.filter((p) => p.userId === memberId);
    const likesReceived = memberPosts.reduce((s, p) => s + Number(p.hearts || 0), 0);
    const answersCount = cStore.questions.reduce(
      (s, q) => s + q.answers.filter((a) => a.user_id === memberId).length,
      0
    );
    const followersCount = Object.keys(cStore.follows).filter((k) => k.endsWith(`:${memberId}`)).length;
    const followingCount = Object.keys(cStore.follows).filter((k) => k.startsWith(`${memberId}:`)).length;
    const isFollowing = me ? Boolean(cStore.follows[`${me.id}:${memberId}`]) : false;

    return jsonResponse({
      member: {
        id: target.id,
        fullName: target.fullName,
        memberCode: target.memberCode || `ROAR-${target.id}`,
        avatarUrl: target.avatarUrl || '',
        tier: target.tier || 'ROAR Member',
        role: target.role || 'customer',
        bio: target.bio || '',
        city: target.city || 'Việt Nam',
        joinedAt: target.createdAt,
        followersCount,
        followingCount,
        isFollowing,
        isSelf: me ? me.id === memberId : false,
        stats: {
          postsCount: memberPosts.length,
          likesReceived,
          answersCount,
          reviewsCount: 0,
          communityScore: memberPosts.length * 25 + likesReceived * 5 + answersCount * 15 + followersCount * 10,
        },
        recentPosts: memberPosts.slice(0, 6).map((p) => ({
          id: p.id,
          brew_method: p.brewMethod,
          ratio: p.ratio,
          temp_c: p.tempC,
          caption_vi: p.captionVi,
          caption_en: p.captionEn || p.captionVi,
          image_url: p.imageUrl,
          product_slug: p.productSlug,
          product_name_vi: p.productNameVi,
          hearts_count: p.hearts,
        })),
        recentReviews: [],
      },
    });
  }

  const followMatch = pathname.match(/^\/api\/community\/members\/(\d+)\/follow$/);
  if (followMatch && method === 'POST') {
    const me = resolveTokenUser();
    if (!me) return jsonResponse({ error: 'Unauthorized' }, 401);
    const targetId = Number(followMatch[1]);
    if (targetId === me.id) return jsonResponse({ error: 'Cannot follow yourself' }, 400);
    const cStore = readCommunityStore();
    const key = `${me.id}:${targetId}`;
    let following = false;
    if (cStore.follows[key]) {
      delete cStore.follows[key];
      following = false;
    } else {
      cStore.follows[key] = true;
      following = true;
    }
    writeCommunityStore(cStore);
    const followersCount = Object.keys(cStore.follows).filter((k) => k.endsWith(`:${targetId}`)).length;
    return jsonResponse({ ok: true, following, followersCount });
  }

  // 7. Community Leaderboard (Exact schema parity with serverCommunityRoutes.ts)
  if (pathname === '/api/community/leaderboard' && method === 'GET') {
    const me = resolveTokenUser();
    const cStore = readCommunityStore();
    const byUser = new Map<
      number,
      {
        id: number;
        fullName: string;
        memberCode: string;
        tier: string;
        role: string;
        avatarUrl: string;
        city: string;
        postsCount: number;
        likesReceived: number;
        answersCount: number;
        reviewsCount: number;
        followersCount: number;
      }
    >();

    for (const u of (state.users || []) as StaticCommunityUser[]) {
      const followersCount = Object.keys(cStore.follows).filter((k) => k.endsWith(`:${u.id}`)).length;
      byUser.set(u.id, {
        id: u.id,
        fullName: u.fullName,
        memberCode: u.memberCode || `ROAR-${u.id}`,
        tier: u.tier || 'ROAR Member',
        role: u.role || 'customer',
        avatarUrl: u.avatarUrl || '',
        city: u.city || 'Việt Nam',
        postsCount: 0,
        likesReceived: 0,
        answersCount: 0,
        reviewsCount: 0,
        followersCount,
      });
    }

    for (const p of cStore.posts) {
      if (p.userId && byUser.has(p.userId)) {
        const rec = byUser.get(p.userId)!;
        rec.postsCount += 1;
        rec.likesReceived += Number(p.hearts || 0);
      }
    }
    for (const q of cStore.questions) {
      for (const a of q.answers) {
        if (a.user_id && byUser.has(a.user_id)) {
          byUser.get(a.user_id)!.answersCount += 1;
        }
      }
    }

    const members = Array.from(byUser.values())
      .map((r) => ({
        ...r,
        score:
          r.postsCount * 25 +
          r.likesReceived * 5 +
          r.answersCount * 15 +
          r.reviewsCount * 20 +
          r.followersCount * 10,
        isFollowing: me ? Boolean(cStore.follows[`${me.id}:${r.id}`]) : false,
        isSelf: me ? me.id === r.id : false,
      }))
      .sort((a, b) => b.score - a.score || a.id - b.id)
      .slice(0, 20)
      .map((r, idx) => ({ rank: idx + 1, ...r }));

    return jsonResponse({ members });
  }

  // 8. Community Events & RSVP (Exact schema parity with serverCommunityRoutes.ts)
  if (pathname === '/api/community/events' && method === 'GET') {
    const me = resolveTokenUser();
    const cStore = readCommunityStore();
    const usersById = new Map<number, StaticCommunityUser>();
    for (const usr of (state.users || []) as StaticCommunityUser[]) usersById.set(usr.id, usr);

    const events = cStore.events.map((ev) => {
      const rsvps = Array.isArray(ev.rsvps) ? ev.rsvps : [];
      const myRsvp = me ? rsvps.find((r) => r.userId === me.id) : null;
      const rsvpCount = rsvps.reduce((s, r) => s + Math.max(1, Number(r.guestsCount || 1)), 0);
      const capacity = Number(ev.capacity || 30);
      return {
        id: ev.id,
        slug: ev.slug,
        titleVi: ev.title_vi,
        titleEn: ev.title_en,
        summaryVi: ev.subtitle_vi,
        summaryEn: ev.subtitle_en,
        eventType: ev.event_type,
        eventDate: ev.event_date,
        eventTime: ev.event_time,
        locationVi: ev.venue_vi,
        locationEn: ev.venue_en,
        hostName: ev.event_type === 'cupping' ? 'ROAR Head Roaster & Q-Grader' : 'ROAR COFFEE® Community Team',
        imageUrl: ev.image_url,
        capacity,
        rsvpCount,
        spotsLeft: Math.max(0, capacity - rsvpCount),
        pointsReward: Number(ev.points_reward || 25),
        arenaLink: ev.event_type === 'livestream' ? '/cafe-arena' : '',
        myTicket: myRsvp
          ? {
              ticketCode: myRsvp.ticketCode,
              attendeeName: myRsvp.fullName || me?.fullName || 'ROAR Member',
              note: myRsvp.note || '',
              createdAt: myRsvp.createdAt,
            }
          : null,
        attendees: rsvps.slice(0, 6).map((r) => ({
          user_id: r.userId,
          attendee_name: r.fullName,
          avatar_url: usersById.get(r.userId)?.avatarUrl || '',
        })),
      };
    });
    return jsonResponse({ events });
  }

  const rsvpMatch = pathname.match(/^\/api\/community\/events\/(\d+)\/rsvp$/);
  if (rsvpMatch && method === 'POST') {
    const me = resolveTokenUser();
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập để giữ chỗ sự kiện ROAR.' }, 401);
    const evId = Number(rsvpMatch[1]);
    const cStore = readCommunityStore();
    const ev = cStore.events.find((x) => x.id === evId);
    if (!ev) return jsonResponse({ error: 'Event not found' }, 404);
    const existing = ev.rsvps.find((r) => r.userId === me.id);
    if (existing) {
      return jsonResponse({
        ok: true,
        alreadyRegistered: true,
        ticket: {
          ticketCode: existing.ticketCode,
          attendeeName: existing.fullName || me.fullName,
          note: existing.note || '',
          createdAt: existing.createdAt,
        },
        ticketCode: existing.ticketCode,
        pointsAwarded: 0,
      });
    }
    const guestsCount = Math.min(4, Math.max(1, Number(body?.guestsCount || 1)));
    const attendeeName = String(body?.attendeeName || me.fullName || 'ROAR Member').trim().slice(0, 80);
    const note = String(body?.note || '').trim().slice(0, 200);
    const ticketCode = `ROAR-EVT-${Math.floor(100000 + Math.random() * 900000)}`;
    const createdAt = nowSql();
    ev.rsvps.push({
      userId: me.id,
      fullName: attendeeName,
      ticketCode,
      guestsCount,
      note,
      createdAt,
    });
    if (ev.points_reward > 0) {
      awardPoints(me, ev.points_reward, `Đăng ký tham dự ${ev.title_vi}`, `RSVP for ${ev.title_en}`, 'community');
      writeState();
    }
    writeCommunityStore(cStore);
    return jsonResponse(
      {
        ok: true,
        ticket: { ticketCode, attendeeName, note, createdAt },
        ticketCode,
        pointsAwarded: ev.points_reward,
      },
      201
    );
  }

  if (rsvpMatch && method === 'DELETE') {
    const me = resolveTokenUser();
    if (!me) return jsonResponse({ error: 'Unauthorized' }, 401);
    const evId = Number(rsvpMatch[1]);
    const cStore = readCommunityStore();
    const ev = cStore.events.find((x) => x.id === evId);
    if (ev) {
      ev.rsvps = ev.rsvps.filter((r) => r.userId !== me.id);
      writeCommunityStore(cStore);
    }
    return jsonResponse({ ok: true });
  }

  // 9. Photo Reviews Wall & Community Pulse (Exact schema parity with serverCommunityRoutes.ts)
  if (pathname === '/api/community/photo-reviews' && method === 'GET') {
    const prodMap = buildProductLookup(state, snap);
    const firstFallbackProd = Array.from(prodMap.values())[0] || {
      productId: 1,
      slug: 'roar-phin-traditional',
      sku: 'ROAR-PHIN-250',
      nameVi: 'ROAR Phin Sư Tử (Truyền Thống)',
      nameEn: 'ROAR Traditional Phin (Lion)',
      variantLabel: '250g',
      priceVnd: 195000,
      priceUsd: 9,
      imageKey: '/assets/journal/journal_sua_da_culture.jpg',
      category: 'roasted',
    };
    const resolveProductShape = (slug: string, fallbackNameVi?: string, fallbackNameEn?: string, fallbackImg?: string) => {
      const found = prodMap.get(slug);
      if (found) return found;
      return {
        ...firstFallbackProd,
        slug: slug || firstFallbackProd.slug,
        nameVi: fallbackNameVi || firstFallbackProd.nameVi,
        nameEn: fallbackNameEn || fallbackNameVi || firstFallbackProd.nameEn,
        imageKey: fallbackImg || firstFallbackProd.imageKey,
      };
    };

    const reviewsMap = state?.productReviews || {};
    const collected: any[] = [];
    for (const [slug, list] of Object.entries(reviewsMap)) {
      if (!Array.isArray(list)) continue;
      const product = resolveProductShape(slug);
      for (const rev of list as any[]) {
        collected.push({
          id: rev.id || Date.now() + collected.length,
          userId: rev.user_id ?? null,
          authorName: rev.author_name || rev.authorName || 'ROAR Member',
          authorAvatarUrl: rev.author_avatar_url || '',
          authorTier: rev.author_tier || 'ROAR Member',
          rating: Number(rev.rating || 5),
          comment: rev.comment || '',
          verifiedPurchase: Boolean(rev.verified_purchase ?? true),
          photoUrl: rev.photo_url || rev.photoUrl || '',
          brewMethod: rev.brew_method || rev.brewMethod || 'Phin Truyền Thống',
          scores: {
            body: Number(rev.score_body || 5),
            acidity: Number(rev.score_acidity || 3),
            aroma: Number(rev.score_aroma || 5),
            sweetness: Number(rev.score_sweetness || 4),
          },
          createdAt: rev.created_at || nowSql(),
          product,
        });
      }
    }

    // Seed rich verified photo reviews if empty so the wall always displays authentic ROAR experiences
    if (collected.length === 0) {
      const seeds = [
        {
          id: 9101,
          userId: 2,
          productSlug: 'roar-phin-traditional',
          fallbackVi: 'ROAR Phin Truyền Thống (Sư Tử)',
          fallbackEn: 'ROAR Traditional Phin (Lion)',
          authorName: 'Nguyễn Minh Quân',
          authorTier: 'ROAR Reserve',
          brewMethod: 'Phin Nhôm 25g',
          rating: 5,
          comment: 'Hạt rang mộc đều tăm tắp, pha phin chảy sánh kẹo, thơm mùi socola đen và caramel cực kỳ nịnh mũi!',
          photoUrl: '/assets/journal/journal_sua_da_culture.jpg',
          verifiedPurchase: true,
          scores: { body: 5, acidity: 2, aroma: 5, sweetness: 4 },
          createdAt: '2026-12-01 09:00:00',
        },
        {
          id: 9102,
          userId: null,
          productSlug: 'roar-espresso-gold',
          fallbackVi: 'ROAR Espresso Gold (Đại Bàng)',
          fallbackEn: 'ROAR Espresso Gold (Eagle)',
          authorName: 'Trần Khánh Linh',
          authorTier: 'ROAR Gold',
          brewMethod: 'Espresso 9 bar',
          rating: 5,
          comment: 'Đặt hộp 500g cho máy pha văn phòng, ai uống cũng khen lớp crema dày đẹp và hậu vị ngọt sâu.',
          photoUrl: '/assets/journal/journal_espresso_crema.jpg',
          verifiedPurchase: true,
          scores: { body: 5, acidity: 3, aroma: 5, sweetness: 5 },
          createdAt: '2026-11-29 14:15:00',
        },
        {
          id: 9103,
          userId: null,
          productSlug: 'roar-signature-reserve',
          fallbackVi: 'ROAR Signature Reserve (Báo Đen)',
          fallbackEn: 'ROAR Signature Reserve (Black Panther)',
          authorName: 'Phạm Hoàng Gia',
          authorTier: 'ROAR Reserve',
          brewMethod: 'Pour-Over V60',
          rating: 5,
          comment: 'Hộp thiếc đen ép vàng cực kỳ sang trọng, mua biếu sếp đối tác ai cũng ấn tượng. Pha V60 ngọt thanh hương hoa.',
          photoUrl: '/assets/journal/journal_degassing_bloom.jpg',
          verifiedPurchase: true,
          scores: { body: 4, acidity: 4, aroma: 5, sweetness: 5 },
          createdAt: '2026-11-28 11:20:00',
        },
        {
          id: 9104,
          userId: null,
          productSlug: 'roar-espresso-fox',
          fallbackVi: 'ROAR Espresso Cáo · Ủ Lạnh',
          fallbackEn: 'ROAR Espresso Fox · Cold Brew',
          authorName: 'Lê Hoàng Nam',
          authorTier: 'ROAR Gold',
          brewMethod: 'Cold Brew 14h',
          rating: 5,
          comment: 'Ủ lạnh 14 tiếng thêm lát cam vàng sấy, vị ngọt hậu cực sạch và tỉnh táo suốt cả buổi chiều.',
          photoUrl: '/assets/journal/journal_latte_art_milk.jpg',
          verifiedPurchase: true,
          scores: { body: 4, acidity: 4, aroma: 5, sweetness: 5 },
          createdAt: '2026-11-26 16:40:00',
        },
      ];
      for (const s of seeds) {
        collected.push({
          id: s.id,
          userId: s.userId,
          authorName: s.authorName,
          authorAvatarUrl: '',
          authorTier: s.authorTier,
          rating: s.rating,
          comment: s.comment,
          verifiedPurchase: s.verifiedPurchase,
          photoUrl: s.photoUrl,
          brewMethod: s.brewMethod,
          scores: s.scores,
          createdAt: s.createdAt,
          product: resolveProductShape(s.productSlug, s.fallbackVi, s.fallbackEn, s.photoUrl),
        });
      }
    }
    return jsonResponse({ reviews: collected.slice(0, 30) });
  }

  if (pathname === '/api/community/pulse' && method === 'GET') {
    const cStore = readCommunityStore();
    const totalRsvps = cStore.events.reduce((s, e) => s + (Array.isArray(e.rsvps) ? e.rsvps.length : 0), 0);
    const activeArenas = (cStore.arenaRooms || []).filter((r) => r.status === 'open').length;
    const totalReviews = Math.max(
      4,
      Object.values(state?.productReviews || {}).reduce((s: number, arr: any) => s + (Array.isArray(arr) ? arr.length : 0), 0)
    );
    const items = [
      ...cStore.posts.slice(0, 4).map((p) => ({
        id: `post-${p.id}`,
        type: 'post',
        textVi: `${p.authorName} vừa khoe ly ${p.brewMethod}${p.productNameVi ? ` · ${p.productNameVi}` : ''}`,
        textEn: `${p.authorName} shared a ${p.brewMethod} recipe`,
        link: '/community',
        createdAt: p.createdAt,
      })),
      ...cStore.questions.slice(0, 3).map((q) => ({
        id: `qa-${q.id}`,
        type: 'qa',
        textVi: `${q.author_name} hỏi chuyên gia rang: "${String(q.title || '').slice(0, 52)}..."`,
        textEn: `${q.author_name} asked ROAR Roaster: "${String(q.title || '').slice(0, 52)}..."`,
        link: '/hoi-dap-roaster',
        createdAt: q.created_at,
      })),
      ...cStore.events
        .flatMap((e) => (e.rsvps || []).map((r) => ({ evTitle: e.title_vi, r })))
        .slice(0, 3)
        .map(({ evTitle, r }, idx) => ({
          id: `rsvp-${idx}-${r.ticketCode}`,
          type: 'event',
          textVi: `${r.fullName} vừa giữ vé QR sự kiện "${evTitle}"`,
          textEn: `${r.fullName} reserved a QR ticket for "${evTitle}"`,
          link: '/su-kien-roar',
          createdAt: r.createdAt,
        })),
    ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    return jsonResponse({
      stats: {
        totalPosts: cStore.posts.length,
        totalQa: cStore.questions.length,
        totalEvents: cStore.events.length,
        totalRsvps,
        activeArenas,
        totalReviews,
      },
      items: items.slice(0, 8),
    });
  }

  // 10. Daily Quests & 6-Slot Coffee Stamp Passport Fallback (matches Express server.ts)
  const STATIC_DAILY_QUEST_CATALOG = [
    {
      key: 'play_game',
      points: 10,
      titleVi: 'Chơi 1 ván game tại ROAR Play & Win',
      titleEn: 'Play 1 round at ROAR Play & Win',
      descVi: 'Trải nghiệm bất kỳ trò chơi nào trong hệ sinh thái game ROAR để nhận điểm & dấu hộ chiếu.',
      descEn: 'Enjoy any of our ROAR games to earn points & a passport stamp.',
      ctaPath: '/play',
    },
    {
      key: 'explore_nuts',
      points: 10,
      titleVi: 'Khám phá Hạt, Đồ ăn nhẹ & Cacao',
      titleEn: 'Explore Nuts, Snacks & Cacao',
      descVi: 'Ghé gian hàng Hạt điều, Mắc ca, Granola & Cacao nguyên chất Tây Nguyên.',
      descEn: 'Browse roasted cashews, macadamias, granola & pure highland cacao.',
      ctaPath: '/coffee/hat-do-an-nhe-cacao',
    },
    {
      key: 'build_combo',
      points: 10,
      titleVi: 'Phối 1 Combo Quà Tặng Tiết Kiệm',
      titleEn: 'Explore Combo & Gift Box Builder',
      descVi: 'Thử ghép cặp Cà phê × Hạt & tạo Thiệp điện tử miễn phí.',
      descEn: 'Pair Coffee × Nuts & preview a custom Digital Greeting Card.',
      ctaPath: '/combo-tiet-kiem',
    },
    {
      key: 'share_roar',
      points: 10,
      titleVi: 'Chia sẻ ROAR COFFEE® hoặc Phòng Đấu QR',
      titleEn: 'Share ROAR COFFEE® or Live Cafe Arena',
      descVi: 'Sao chép link mời bạn bè thưởng thức cà phê & thi đấu bảng xếp hạng.',
      descEn: 'Copy a share link to invite friends to ROAR Coffee & Live Arena.',
      ctaPath: '/cafe-arena',
    },
  ] as const;

  const ensureStaticPassport = (cStore: CommunityStore, userId: number) => {
    if (!cStore.passports) cStore.passports = {};
    const pKey = String(userId || 0);
    if (!cStore.passports[pKey]) {
      cStore.passports[pKey] = { stamps: 0, cycleCount: 0, midClaimedCycle: 0, lastVoucherCode: '' };
    }
    return cStore.passports[pKey];
  };

  if (pathname === '/api/quests/status' && method === 'GET') {
    const u = resolveTokenUser();
    const cStore = readCommunityStore();
    const uid = u?.id || 0;
    const today = todayKey();
    const qKey = `${uid}:${today}`;
    const rec = cStore.quests[qKey] || { completedKeys: [] };
    const doneSet = new Set(rec.completedKeys || []);
    const p = ensureStaticPassport(cStore, uid);
    const currentCycle = Number(p.cycleCount || 0) + 1;

    return jsonResponse({
      ok: true,
      today,
      date: today,
      signedIn: Boolean(u),
      completedKeys: Array.from(doneSet),
      quests: STATIC_DAILY_QUEST_CATALOG.map((q) => ({
        ...q,
        completed: doneSet.has(q.key),
      })),
      completedToday: doneSet.size,
      totalQuests: STATIC_DAILY_QUEST_CATALOG.length,
      passport: {
        stamps: Number(p.stamps || 0),
        maxStamps: 6,
        cycleCount: Number(p.cycleCount || 0),
        canClaimMid: Number(p.stamps || 0) >= 3 && Number(p.midClaimedCycle || 0) < currentCycle,
        midClaimedThisCycle: Number(p.midClaimedCycle || 0) >= currentCycle,
        canClaimFull: Number(p.stamps || 0) >= 6,
        lastVoucherCode: p.lastVoucherCode || '',
      },
    });
  }

  if (pathname === '/api/quests/complete' && method === 'POST') {
    const u = resolveTokenUser();
    const questKey = String(body?.questKey || '').trim();
    const quest = STATIC_DAILY_QUEST_CATALOG.find((q) => q.key === questKey);
    if (!quest) return jsonResponse({ error: 'Nhiệm vụ không hợp lệ.' }, 400);
    const cStore = readCommunityStore();
    const uid = u?.id || 0;
    const qKey = `${uid}:${todayKey()}`;
    const rec = cStore.quests[qKey] || { completedKeys: [] };
    const p = ensureStaticPassport(cStore, uid);

    if (rec.completedKeys.includes(questKey)) {
      return jsonResponse({
        ok: true,
        alreadyCompleted: true,
        stamps: Number(p.stamps || 0),
        pointsAwarded: 0,
        completedKeys: rec.completedKeys,
      });
    }

    rec.completedKeys.push(questKey);
    p.stamps = Number(p.stamps || 0) + 1;
    cStore.quests[qKey] = rec;
    const pointsAwarded = quest.points;
    if (u) {
      awardPoints(
        u,
        pointsAwarded,
        `Nhiệm vụ ngày ROAR: ${quest.titleVi} (+${pointsAwarded} điểm & +1 dấu hộ chiếu)`,
        `ROAR Daily Quest: ${quest.titleEn} (+${pointsAwarded} pts & +1 stamp)`,
        'game'
      );
      writeState();
    }
    writeCommunityStore(cStore);
    return jsonResponse({
      ok: true,
      alreadyCompleted: false,
      stamps: p.stamps,
      pointsAwarded,
      completedKeys: rec.completedKeys,
    });
  }

  if (pathname === '/api/quests/claim-passport' && method === 'POST') {
    const u = resolveTokenUser();
    const tier = String(body?.tier || 'full').trim();
    if (tier !== 'mid' && tier !== 'full') {
      return jsonResponse({ error: 'Mốc đổi thưởng hộ chiếu không hợp lệ.' }, 400);
    }
    const cStore = readCommunityStore();
    const uid = u?.id || 0;
    const p = ensureStaticPassport(cStore, uid);
    const currentCycle = Number(p.cycleCount || 0) + 1;

    if (tier === 'mid') {
      if (Number(p.stamps || 0) < 3) {
        return jsonResponse({ error: 'Bạn cần đủ ít nhất 3 con dấu để nhận thưởng mốc 3/6.' }, 400);
      }
      if (Number(p.midClaimedCycle || 0) >= currentCycle) {
        return jsonResponse({ error: 'Bạn đã nhận thưởng mốc 3/6 của sổ Hộ chiếu này rồi.' }, 400);
      }
      p.midClaimedCycle = currentCycle;
      if (u) {
        awardPoints(u, 40, 'Thưởng mốc 3/6 Hộ chiếu Cà phê ROAR (+40 điểm)', 'ROAR 3/6 Coffee Passport Bonus (+40 pts)', 'game');
        writeState();
      }
      writeCommunityStore(cStore);
      return jsonResponse({ ok: true, rewardType: 'points', pointsAwarded: 40 });
    }

    if (Number(p.stamps || 0) < 6) {
      return jsonResponse({ error: 'Bạn cần đủ 6 con dấu để mở khóa Voucher -15% độc quyền.' }, 400);
    }
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const voucherCode = `ROARPASS-${suffix}`;
    p.stamps = Math.max(0, Number(p.stamps || 0) - 6);
    p.cycleCount = Number(p.cycleCount || 0) + 1;
    p.lastVoucherCode = voucherCode;
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, rewardType: 'voucher', voucherCode });
  }

  // 11. Cafe QR Arena Fallback
  if (pathname === '/api/cafe-arena/rooms' && method === 'GET') {
    const cStore = readCommunityStore();
    return jsonResponse({ rooms: cStore.arenaRooms });
  }

  if (pathname === '/api/cafe-arena/rooms' && method === 'POST') {
    const u = resolveTokenUser();
    const cStore = readCommunityStore();
    const code = `R${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const room = {
      code,
      title: String(body?.title || 'Phòng Đấu Quán ROAR').trim().slice(0, 120),
      venueName: String(body?.venueName || 'ROAR Coffee Partner').trim().slice(0, 120),
      gameKey: String(body?.gameKey || 'roar_suika_drop').trim(),
      hostName: u?.fullName || String(body?.hostName || 'Chủ Quán ROAR').trim(),
      hostUserId: u?.id || null,
      prizeText: String(body?.prizeText || 'Top 1 tặng 1 ly cà phê ROAR').trim().slice(0, 180),
      status: 'open' as const,
      createdAt: nowSql(),
      entries: [],
    };
    cStore.arenaRooms.unshift(room);
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, room }, 201);
  }

  const arenaRoomMatch = pathname.match(/^\/api\/cafe-arena\/rooms\/([A-Za-z0-9_-]+)$/);
  if (arenaRoomMatch && method === 'GET') {
    const code = arenaRoomMatch[1].toUpperCase();
    const cStore = readCommunityStore();
    const room = cStore.arenaRooms.find((r) => r.code.toUpperCase() === code);
    if (!room) return jsonResponse({ error: 'Không tìm thấy phòng đấu này.' }, 404);
    return jsonResponse({ room });
  }

  const arenaSubmitMatch = pathname.match(/^\/api\/cafe-arena\/rooms\/([A-Za-z0-9_-]+)\/submit$/);
  if (arenaSubmitMatch && method === 'POST') {
    const code = arenaSubmitMatch[1].toUpperCase();
    const u = resolveTokenUser();
    const cStore = readCommunityStore();
    const room = cStore.arenaRooms.find((r) => r.code.toUpperCase() === code);
    if (!room) return jsonResponse({ error: 'Room not found' }, 404);
    const playerName = String(body?.playerName || u?.fullName || 'Khách ROAR').trim().slice(0, 60);
    const score = Math.max(0, Math.round(Number(body?.score || 0)));
    const existing = room.entries.find(
      (e) => (u && e.userId === u.id) || e.playerName.toLowerCase() === playerName.toLowerCase()
    );
    if (existing) {
      if (score > existing.score) {
        existing.score = score;
        existing.updatedAt = nowSql();
      }
    } else {
      room.entries.push({ id: Date.now(), playerName, userId: u?.id || null, score, updatedAt: nowSql() });
    }
    room.entries.sort((a, b) => b.score - a.score);
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, room });
  }

  const arenaCloseMatch = pathname.match(/^\/api\/cafe-arena\/rooms\/([A-Za-z0-9_-]+)\/close$/);
  if (arenaCloseMatch && method === 'POST') {
    const code = arenaCloseMatch[1].toUpperCase();
    const cStore = readCommunityStore();
    const room = cStore.arenaRooms.find((r) => r.code.toUpperCase() === code);
    if (!room) return jsonResponse({ error: 'Room not found' }, 404);
    room.status = 'closed';
    writeCommunityStore(cStore);
    return jsonResponse({ ok: true, room });
  }

  // 12. Admin POS Recent & Smart Reorder Static Fallback
  if (pathname === '/api/admin/pos/recent' && method === 'GET') {
    const u = resolveTokenUser();
    if (!u || u.role !== 'admin') return jsonResponse({ error: 'Admin access required' }, 403);
    const recent = (state.orders || [])
      .filter((o: any) => String(o.order_number || '').startsWith('POS-'))
      .slice(0, 20);
    return jsonResponse({ orders: recent });
  }

  if (pathname === '/api/admin/ops/smart-reorder' && method === 'GET') {
    const u = resolveTokenUser();
    if (!u || u.role !== 'admin') return jsonResponse({ error: 'Admin access required' }, 403);
    const baseProducts = Array.isArray(snap?.tables?.products) ? snap.tables.products : [];
    const alerts = baseProducts
      .map((p: any) => {
        const stock = Number(state?.productsOverlay?.[p.id]?.stock_qty ?? p.stock_qty ?? 45);
        return {
          productId: p.id,
          sku: p.sku,
          nameVi: p.name_vi,
          nameEn: p.name_en,
          stockQty: stock,
          dailyVelocity: 3.5,
          daysOfCover: Math.round((stock / 3.5) * 10) / 10,
          suggestedRestockQty: stock < 30 ? 60 : 25,
          urgency: stock <= 15 ? 'critical' : stock <= 35 ? 'warning' : 'healthy',
        };
      })
      .sort((a: any, b: any) => a.daysOfCover - b.daysOfCover)
      .slice(0, 12);
    return jsonResponse({ alerts });
  }

  // 13. Community Commerce Upgrade (Public Group Buys, Roast Drop Vote, Daily Brew Streak & Clubs, Creator Rewards)
  if (pathname.startsWith('/api/community/commerce/')) {
    const COMMERCE_KEY = 'roar_static_community_commerce_v1';
    const todayKey = new Date().toISOString().slice(0, 10);
    const yestKey = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

    const loadCommerce = () => {
      try {
        const raw = typeof window !== 'undefined' ? window.localStorage.getItem(COMMERCE_KEY) : null;
        if (raw) return JSON.parse(raw);
      } catch {
        // ignore
      }
      return {
        groupBuys: [
          {
            id: 1,
            slug: 'gom-don-robusta-honey',
            title_vi: 'Gom Đơn Mẻ Rang Robusta Honey Đắk Lắk (Xuất Xưởng Tuần Này)',
            title_en: 'Fresh-Roast Dak Lak Robusta Honey Group Buy',
            subtitle_vi: 'Đủ 5 người giảm 10% · Đủ 15 người giảm 20% + Freeship toàn quốc',
            subtitle_en: '5 joins = 10% OFF · 15 joins = 20% OFF + Free Shipping',
            product_slug: 'robusta-house-blend',
            roast_note_vi: 'Sô-cô-la đen · Mật ong rừng · Hậu ngọt sâu chuẩn Phin Việt',
            roast_note_en: 'Dark cacao · Wild honey · Deep syrupy Phin finish',
            participants_count: 11,
            tier1_target: 5,
            tier1_discount: 10,
            tier2_target: 15,
            tier2_discount: 20,
            ends_at: new Date(Date.now() + 2 * 86400000).toISOString(),
          },
          {
            id: 2,
            slug: 'gom-don-arabica-caudat',
            title_vi: 'Gom Đơn Mẻ Arabica Cầu Đất Washed 1.500m (Rang Sáng Pour-Over)',
            title_en: 'Cau Dat Washed Arabica 1,500m Group Buy',
            subtitle_vi: 'Mẻ micro-lot giới hạn cho team Pour-Over & Cold Brew thanh mát',
            subtitle_en: 'Limited micro-lot drop for Pour-Over & Cold Brew lovers',
            product_slug: 'arabica-selection',
            roast_note_vi: 'Hoa nhài · Cam chín · Hậu thanh ngọt không gắt',
            roast_note_en: 'Jasmine blossom · Sweet citrus · Clean crisp finish',
            participants_count: 7,
            tier1_target: 5,
            tier1_discount: 10,
            tier2_target: 15,
            tier2_discount: 20,
            ends_at: new Date(Date.now() + 3 * 86400000).toISOString(),
          },
          {
            id: 3,
            slug: 'gom-don-espresso-gold',
            title_vi: 'Gom Đơn Combo Espresso Gold Crema Dày (Cho Nhà & Văn Phòng)',
            title_en: 'ROAR Espresso Gold Office & Home Group Buy',
            subtitle_vi: 'Cùng gom đơn nhận giá sỉ rang mộc chuẩn máy 9-Bar',
            subtitle_en: 'Unlock roastery wholesale tier for 9-Bar espresso lovers',
            product_slug: 'roar-espresso-gold',
            roast_note_vi: 'Hạt dẻ rang · Caramel · Lớp crema hổ phách dày mịn',
            roast_note_en: 'Roasted hazelnut · Caramel · Velvet amber crema',
            participants_count: 15,
            tier1_target: 5,
            tier1_discount: 10,
            tier2_target: 15,
            tier2_discount: 20,
            ends_at: new Date(Date.now() + 5 * 86400000).toISOString(),
          },
        ],
        joinedGroupIds: [] as number[],
        roastDropOptions: [
          {
            id: 'drop-fine-robusta-honey',
            name_vi: 'Fine Robusta Honey S18 (Phiên Bản Giới Hạn)',
            name_en: 'Fine Robusta Honey S18 (Limited Micro-Lot)',
            origin_vi: 'Buôn Ma Thuột · 750m',
            origin_en: 'Buon Ma Thuot · 750m',
            notes_vi: 'Cacao đậm · Caramel cháy · Kem béo mịn',
            notes_en: 'Rich cacao · Burnt caramel · Velvety body',
            product_slug: 'robusta-house-blend',
            votes_count: 164,
          },
          {
            id: 'drop-arabica-caudat-natural',
            name_vi: 'Arabica Cầu Đất Natural Lên Men Yếm Khí',
            name_en: 'Cau Dat Anaerobic Natural Arabica',
            origin_vi: 'Cầu Đất, Đà Lạt · 1.550m',
            origin_en: 'Cau Dat, Da Lat · 1,550m',
            notes_vi: 'Việt quất · Đào chín · Hậu trà mật ong',
            notes_en: 'Blueberry · Ripe peach · Honey tea finish',
            product_slug: 'arabica-selection',
            votes_count: 142,
          },
          {
            id: 'drop-coldbrew-citrus',
            name_vi: 'ROAR Cold Brew Citrus Blend (Mẻ Mùa Hè)',
            name_en: 'ROAR Summer Citrus Cold Brew Blend',
            origin_vi: 'Lâm Đồng · Blend 70A/30R',
            origin_en: 'Lam Dong · 70A/30R Blend',
            notes_vi: 'Vỏ cam vàng · Sô-cô-la sữa · Cực êm khi uống lạnh',
            notes_en: 'Sweet orange peel · Milk chocolate · Ultra-smooth iced',
            product_slug: 'signature-reserve',
            votes_count: 118,
          },
        ],
        myRoastVoteOptionId: null as string | null,
        streaksByUser: {} as Record<string, { streakCount: number; totalCheckins: number; lastDate: string; clubId: string }>,
        rewardedRecipeKeys: [] as string[],
      };
    };

    const saveCommerce = (obj: any) => {
      try {
        if (typeof window !== 'undefined') window.localStorage.setItem(COMMERCE_KEY, JSON.stringify(obj));
      } catch {
        // ignore
      }
    };

    const computeTier = (g: any) => {
      if (g.participants_count >= g.tier2_target) return { discountPct: g.tier2_discount, voucherCode: 'ROARGROUP20', freeship: true };
      if (g.participants_count >= g.tier1_target) return { discountPct: g.tier1_discount, voucherCode: 'ROARGROUP10', freeship: false };
      return { discountPct: 5, voucherCode: 'ROARGROUP5', freeship: false };
    };

    const u = resolveTokenUser();
    const store = loadCommerce();

    if (pathname === '/api/community/commerce/overview' && method === 'GET') {
      const sRec = u ? store.streaksByUser[String(u.id)] : null;
      const activeStreak = sRec && (sRec.lastDate === todayKey || sRec.lastDate === yestKey) ? sRec.streakCount : 0;
      return jsonResponse({
        groupBuys: store.groupBuys.map((g: any) => ({
          ...g,
          joinedByMe: store.joinedGroupIds.includes(g.id),
          ...computeTier(g),
        })),
        roastDrop: {
          options: [...store.roastDropOptions].sort((a: any, b: any) => b.votes_count - a.votes_count),
          myVoteOptionId: store.myRoastVoteOptionId,
          earlyBirdVoucher: 'ROARDROP15',
        },
        streak: {
          streakCount: activeStreak,
          totalCheckins: sRec?.totalCheckins || 0,
          checkedInToday: sRec?.lastDate === todayKey,
          clubId: sRec?.clubId || 'phin_dam',
          unlockedVoucher: activeStreak >= 7 ? 'ROARSTREAK15' : activeStreak >= 3 ? 'ROARHABIT10' : null,
        },
      });
    }

    const gbJoinMatch = pathname.match(/^\/api\/community\/commerce\/group-buys\/(\d+)\/join$/);
    if (gbJoinMatch && method === 'POST') {
      const id = Number(gbJoinMatch[1]);
      const drop = store.groupBuys.find((g: any) => g.id === id);
      if (!drop) return jsonResponse({ error: 'Không tìm thấy phòng gom đơn.' }, 404);
      let newlyJoined = false;
      if (!store.joinedGroupIds.includes(id)) {
        store.joinedGroupIds.push(id);
        drop.participants_count += 1;
        newlyJoined = true;
        saveCommerce(store);
      }
      return jsonResponse({ ok: true, newlyJoined, participantsCount: drop.participants_count, ...computeTier(drop) });
    }

    if (pathname === '/api/community/commerce/roast-drop/vote' && method === 'POST') {
      const optionId = String(body?.optionId || '').trim();
      const opt = store.roastDropOptions.find((o: any) => o.id === optionId);
      if (!opt) return jsonResponse({ error: 'Lựa chọn mẻ rang không hợp lệ.' }, 400);
      let pointsAwarded = 0;
      const alreadyVoted = Boolean(store.myRoastVoteOptionId);
      if (!alreadyVoted) {
        store.myRoastVoteOptionId = optionId;
        opt.votes_count += 1;
        if (u) {
          pointsAwarded = 15;
          awardPoints(u, pointsAwarded, `Bình chọn Mẻ Rang Giới Hạn: ${opt.name_vi}`, `Voted Roast Drop: ${opt.name_en}`, 'community_poll');
          writeState();
        }
        saveCommerce(store);
      }
      return jsonResponse({
        ok: true,
        alreadyVoted,
        myVoteOptionId: store.myRoastVoteOptionId,
        pointsAwarded,
        earlyBirdVoucher: 'ROARDROP15',
        options: [...store.roastDropOptions].sort((a: any, b: any) => b.votes_count - a.votes_count),
      });
    }

    if (pathname === '/api/community/commerce/checkin' && method === 'POST') {
      if (!u) return jsonResponse({ error: 'Vui lòng đăng nhập để check-in tích điểm.' }, 401);
      const key = String(u.id);
      const existing = store.streaksByUser[key] || { streakCount: 0, totalCheckins: 0, lastDate: '', clubId: 'phin_dam' };
      const nextClub = ['phin_dam', 'pourover_espresso', 'horeca_b2b'].includes(String(body?.clubId || ''))
        ? String(body.clubId)
        : existing.clubId;
      if (body?.clubOnly) {
        store.streaksByUser[key] = { ...existing, clubId: nextClub };
        saveCommerce(store);
        return jsonResponse({ ok: true, clubId: nextClub, pointsAwarded: 0 });
      }
      if (existing.lastDate === todayKey) {
        return jsonResponse({
          ok: true,
          alreadyCheckedIn: true,
          streakCount: existing.streakCount,
          totalCheckins: existing.totalCheckins,
          clubId: nextClub,
          pointsAwarded: 0,
          unlockedVoucher: existing.streakCount >= 7 ? 'ROARSTREAK15' : existing.streakCount >= 3 ? 'ROARHABIT10' : null,
        });
      }
      const nextStreak = existing.lastDate === yestKey ? existing.streakCount + 1 : 1;
      const nextTotal = existing.totalCheckins + 1;
      const pointsAwarded = nextStreak >= 7 ? 35 : 15;
      store.streaksByUser[key] = { streakCount: nextStreak, totalCheckins: nextTotal, lastDate: todayKey, clubId: nextClub };
      awardPoints(
        u,
        pointsAwarded,
        `Check-in ly cà phê Cộng đồng ROAR (Chuỗi ngày ${nextStreak})`,
        `ROAR Community Daily Brew Check-in (Day ${nextStreak})`,
        'community_checkin'
      );
      writeState();
      saveCommerce(store);
      return jsonResponse({
        ok: true,
        alreadyCheckedIn: false,
        streakCount: nextStreak,
        totalCheckins: nextTotal,
        clubId: nextClub,
        pointsAwarded,
        unlockedVoucher: nextStreak >= 7 ? 'ROARSTREAK15' : nextStreak >= 3 ? 'ROARHABIT10' : null,
      });
    }

    const creatorRewardMatch = pathname.match(/^\/api\/community\/commerce\/posts\/(\d+)\/creator-reward$/);
    if (creatorRewardMatch && method === 'POST') {
      if (!u) return jsonResponse({ ok: true, rewarded: false, pointsAwarded: 0 });
      const postId = Number(creatorRewardMatch[1]);
      const rewardKey = `${postId}:${u.id}:${todayKey}`;
      if (store.rewardedRecipeKeys.includes(rewardKey)) {
        return jsonResponse({ ok: true, rewarded: false, pointsAwarded: 0 });
      }
      store.rewardedRecipeKeys.push(rewardKey);
      saveCommerce(store);
      return jsonResponse({ ok: true, rewarded: true, pointsAwarded: 20 });
    }
  }

  return null;
}
