/**
 * Static runtime fallback for ROAR Gift Ecosystem V2.0 (/api/gift/* and /api/admin/gift/*)
 * so static deployments on roarcoffee.vn work identically to the Express+SQLite backend.
 */
import {
  CORPORATE_BOX_TIERS,
  DEFAULT_GIFT_AUTO_SCHEDULES,
  DEFAULT_GIFT_FEATURE_FLAGS,
  DEFAULT_GIFT_OCCASIONS,
  DEFAULT_GIFT_TEMPLATES,
  DEFAULT_GREETING_LIBRARY,
  DEFAULT_WAX_SEALS,
  ROAR_8_PERSONALITIES,
  getCorporateVolumeDiscountPct,
  type GiftFeatureFlags,
} from './roarGiftCatalog';

const GIFT_STORAGE_KEY = 'roar_static_gift_v2_store';

interface StaticGiftStore {
  occasions: any[];
  templates: any[];
  waxSeals: any[];
  greetingLibrary: any[];
  campaigns: any[];
  vouchers: any[];
  quizResults: any[];
  referrals: any[];
  featureFlags: GiftFeatureFlags;
  cards: any[];
  events: any[];
  calendar: any[];
  auditLogs: any[];
  reports: any[];
  digitalCards: any[];
  digitalCardTxns: any[];
  coffeeClaims: any[];
  groupBoards: any[];
  groupSignatures: any[];
  budgetGifts: any[];
  subscriptionGifts: any[];
  corporateOrders: any[];
  autoSchedules: any[];
  autoDispatches: any[];
}

function defaultGiftStore(): StaticGiftStore {
  return {
    occasions: DEFAULT_GIFT_OCCASIONS.map((o, idx) => ({ ...o, id: idx + 1, occasion_group: o.group, is_active: o.is_active ? 1 : 0 })),
    templates: DEFAULT_GIFT_TEMPLATES.map((t, idx) => ({ ...t, id: idx + 1 })),
    waxSeals: DEFAULT_WAX_SEALS.map((s, idx) => ({ ...s, id: idx + 1, is_active: s.is_active ? 1 : 0 })),
    greetingLibrary: DEFAULT_GREETING_LIBRARY.map((g) => ({ ...g, is_active: g.is_active ? 1 : 0 })),
    campaigns: [
      {
        id: 1,
        campaign_code: 'dragon-reserve-experience',
        name_vi: 'Dragon Reserve Experience · Hào Khí Rồng Việt',
        name_en: 'Dragon Reserve Experience · Beyond Limits',
        subtitle_vi: 'Bộ thiệp Rồng P08 mới nhất — Vượt giới hạn. Kiến tạo di sản.',
        subtitle_en: 'Signature Vietnamese Dragon P08 card edition — Beyond Limits. Create Your Legacy.',
        template_code: 'personality_dragon',
        seal_code: 'mascot_dragon',
        personality_id: 'P08',
        voucher_code: '',
        allow_no_voucher: 1,
        usage_count: 0,
        is_active: 1,
      },
      {
        id: 2,
        campaign_code: 'christmas-coffee-wishes',
        name_vi: 'Christmas Coffee Wishes · Giáng Sinh Ấm Hương',
        name_en: 'Christmas Coffee Wishes',
        subtitle_vi: 'Gửi hơi ấm cà phê Cao nguyên Việt Nam mùa lễ hội.',
        subtitle_en: 'Share freshly roasted highland warmth this holiday season.',
        template_code: 'christmas_edition',
        seal_code: 'snowflake',
        personality_id: 'P03',
        voucher_code: '',
        allow_no_voucher: 1,
        usage_count: 0,
        is_active: 1,
      },
      {
        id: 3,
        campaign_code: 'roar-lunar-new-year',
        name_vi: 'ROAR Tết Việt · Khai Xuân Đậm Bản Lĩnh',
        name_en: 'ROAR Lunar New Year · Prosperous Beginnings',
        subtitle_vi: 'Thiệp Đỏ Son & Hoa Mai Vàng chúc xuân an khang.',
        subtitle_en: 'Imperial Red & Apricot Blossom auspicious Lunar New Year cards.',
        template_code: 'lunar_new_year',
        seal_code: 'hoa_mai',
        personality_id: 'P08',
        voucher_code: '',
        allow_no_voucher: 1,
        usage_count: 0,
        is_active: 1,
      },
    ],
    featureFlags: { ...DEFAULT_GIFT_FEATURE_FLAGS },
    vouchers: [],
    quizResults: [],
    referrals: [],
    cards: [],
    events: [],
    calendar: [],
    auditLogs: [],
    reports: [],
    digitalCards: [],
    digitalCardTxns: [],
    coffeeClaims: [],
    groupBoards: [],
    groupSignatures: [],
    budgetGifts: [],
    subscriptionGifts: [],
    corporateOrders: [],
    autoSchedules: DEFAULT_GIFT_AUTO_SCHEDULES.map((s, idx) => ({ ...s, id: idx + 1, total_sent: 0, last_run_year: null })),
    autoDispatches: [],
  };
}

function readGiftStore(): StaticGiftStore {
  try {
    const raw = window.localStorage.getItem(GIFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const def = defaultGiftStore();
      return {
        occasions: Array.isArray(parsed.occasions) && parsed.occasions.length ? parsed.occasions : def.occasions,
        templates: Array.isArray(parsed.templates) && parsed.templates.length ? parsed.templates : def.templates,
        waxSeals: Array.isArray(parsed.waxSeals) && parsed.waxSeals.length ? parsed.waxSeals : def.waxSeals,
        greetingLibrary: Array.isArray(parsed.greetingLibrary) && parsed.greetingLibrary.length ? parsed.greetingLibrary : def.greetingLibrary,
        campaigns: Array.isArray(parsed.campaigns) && parsed.campaigns.length ? parsed.campaigns : def.campaigns,
        vouchers: Array.isArray(parsed.vouchers) ? parsed.vouchers : [],
        quizResults: Array.isArray(parsed.quizResults) ? parsed.quizResults : [],
        referrals: Array.isArray(parsed.referrals) ? parsed.referrals : [],
        featureFlags: { ...def.featureFlags, ...(parsed.featureFlags || {}), phase3_buy_coffee_gift: parsed.featureFlags?.phase3_buy_coffee_gift ?? true },
        cards: Array.isArray(parsed.cards) ? parsed.cards : [],
        events: Array.isArray(parsed.events) ? parsed.events : [],
        calendar: Array.isArray(parsed.calendar) ? parsed.calendar : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
        digitalCards: Array.isArray(parsed.digitalCards) ? parsed.digitalCards : [],
        digitalCardTxns: Array.isArray(parsed.digitalCardTxns) ? parsed.digitalCardTxns : [],
        coffeeClaims: Array.isArray(parsed.coffeeClaims) ? parsed.coffeeClaims : [],
        groupBoards: Array.isArray(parsed.groupBoards) ? parsed.groupBoards : [],
        groupSignatures: Array.isArray(parsed.groupSignatures) ? parsed.groupSignatures : [],
        budgetGifts: Array.isArray(parsed.budgetGifts) ? parsed.budgetGifts : [],
        subscriptionGifts: Array.isArray(parsed.subscriptionGifts) ? parsed.subscriptionGifts : [],
        corporateOrders: Array.isArray(parsed.corporateOrders) ? parsed.corporateOrders : [],
        autoSchedules:
          Array.isArray(parsed.autoSchedules) && parsed.autoSchedules.length
            ? parsed.autoSchedules
            : def.autoSchedules,
        autoDispatches: Array.isArray(parsed.autoDispatches) ? parsed.autoDispatches : [],
      };
    }
  } catch {
    // ignore
  }
  return defaultGiftStore();
}

function writeGiftStore(store: StaticGiftStore): void {
  try {
    window.localStorage.setItem(GIFT_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Trim heavy media on older cards if quota tight
    try {
      const trimmed: StaticGiftStore = {
        ...store,
        cards: store.cards.slice(0, 40).map((c, idx) =>
          idx >= 8 ? { ...c, attachmentImageUrl: '', attachmentAudioUrl: '' } : c
        ),
        events: store.events.slice(-200),
      };
      window.localStorage.setItem(GIFT_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // non-fatal
    }
  }
}

function nowIso(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function randomGiftId(): string {
  const arr = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  return `roar-g-${hex}`;
}

function hydrateProducts(slugs: string[], snap: any, state: any) {
  if (!slugs.length) return [];
  const base = Array.isArray(snap?.tables?.products) ? snap.tables.products : [];
  const created = Array.isArray(state?.createdProducts) ? state.createdProducts : [];
  const all = [...base, ...created];
  return slugs
    .map((s) => all.find((p: any) => p.slug === s && p.status !== 'draft'))
    .filter(Boolean)
    .map((p: any) => {
      let variants: any[] = [];
      try {
        variants = Array.isArray(p.variants) ? p.variants : JSON.parse(p.variants_json || '[]');
      } catch {
        variants = [];
      }
      return {
        id: p.id,
        slug: p.slug,
        sku: p.sku,
        name_vi: p.name_vi,
        name_en: p.name_en,
        subtitle_vi: p.subtitle_vi || '',
        subtitle_en: p.subtitle_en || '',
        price_vnd: p.price_vnd,
        price_usd: p.price_usd,
        image_key: p.image_key,
        stock_qty: Number(p.stock_qty ?? 50),
        status: p.status || 'active',
        category: p.category,
        variants,
      };
    });
}

function resolveStaticVouchers(snap: any) {
  const promos = Array.isArray(snap?.tables?.promotions) ? snap.tables.promotions : [];
  const now = Date.now();
  return promos
    .filter((p: any) => Number(p.active ?? p.is_active ?? 1) === 1)
    .filter((p: any) => !p.valid_until || new Date(p.valid_until).getTime() >= now)
    .map((p: any) => ({
      code: String(p.code),
      titleVi: String(p.title_vi || p.code),
      titleEn: String(p.title_en || p.title_vi || p.code),
      discountType: String(p.discount_type || 'percent'),
      discountValue: Number(p.discount_value || 0),
      minOrderValue: Number(p.min_order_value || 0),
      validUntil: p.valid_until || null,
      isValid: true,
    }));
}

export function listStaticGiftCardsForAdmin(): any[] {
  const store = readGiftStore();
  return (store.cards || [])
    .filter((c: any) => c.status !== 'archived')
    .map((c: any) => ({
      id: `v2-${c.id || c.giftId}`,
      gift_token: c.giftId,
      sender_name: c.senderName || 'ROAR COFFEE',
      recipient_name: c.recipientName || 'Người nhận',
      card_title: c.cardTitle || 'Thiệp Mở Quà Sáp Vàng',
      message: c.message || '',
      voucher_code: c.voucherCode || '—',
      occasion_code: c.occasionCode || '',
      seal_code: c.sealCode || '',
      seal_finish: c.sealFinish || '',
      status: c.status || 'active',
      opened_count: Number(c.openedCount || 0),
      seal_broken_count: Number(c.sealBrokenCount || 0),
      claimed_at: c.claimedAt || null,
      created_at: c.createdAt || '',
      source: 'v2',
    }));
}

export function lookupLocalStaticGiftCard(giftId: string): any | null {
  const clean = String(giftId || '').trim().toLowerCase();
  if (!clean) return null;
  const store = readGiftStore();
  const card = (store.cards || []).find(
    (c: any) => String(c.giftId || '').toLowerCase() === clean && c.status !== 'revoked' && c.status !== 'archived'
  );
  if (!card) return null;
  const hasPin = Boolean(card.pin);
  const isTimeLocked = Boolean(card.openAt && new Date(card.openAt).getTime() > Date.now());
  const locked = hasPin || isTimeLocked;
  return {
    ...card,
    pin: undefined,
    pinHint: card.pinHint || '',
    hasPin,
    isPinLocked: hasPin,
    isTimeLocked,
    cardTitle: locked ? '' : card.cardTitle || '',
    message: locked ? '' : card.message || '',
    signature: locked ? '' : card.signature || '',
    secretMessage: locked ? '' : card.secretMessage || '',
    voucherCode: locked ? '' : card.voucherCode || '',
    hasSecretMessage: Boolean(card.secretMessage),
    products: locked ? [] : Array.isArray(card.products) ? card.products : [],
  };
}

export function verifyLocalStaticGiftPin(giftId: string, pinInput: string): { ok: boolean; gift?: any; error?: string } {
  const clean = String(giftId || '').trim().toLowerCase();
  const cleanPin = String(pinInput || '').trim();
  if (!clean || !cleanPin) return { ok: false, error: 'Mã PIN không hợp lệ.' };
  const store = readGiftStore();
  const card = (store.cards || []).find(
    (c: any) => String(c.giftId || '').toLowerCase() === clean && c.status !== 'revoked' && c.status !== 'archived'
  );
  if (!card) return { ok: false, error: 'Thiệp không tồn tại hoặc đã bị thu hồi.' };
  if (!card.pin || cleanPin !== String(card.pin).trim()) {
    return { ok: false, error: 'Mã PIN không chính xác. Vui lòng kiểm tra lại với người gửi.' };
  }
  const isTimeLocked = Boolean(card.openAt && new Date(card.openAt).getTime() > Date.now());
  return {
    ok: true,
    gift: {
      ...card,
      pin: undefined,
      pinHint: card.pinHint || '',
      hasPin: true,
      isPinLocked: false,
      isTimeLocked,
      hasSecretMessage: Boolean(card.secretMessage),
      products: Array.isArray(card.products) ? card.products : [],
    },
  };
}

export function handleStaticGiftFallback(ctx: {
  pathname: string;
  method: string;
  searchParams?: URLSearchParams;
  body: any;
  state: any;
  snap: any;
  resolveTokenUser: () => any | null;
  writeState?: (nextState: any) => void;
  jsonResponse: (data: any, status?: number) => Response;
}): Response | null {
  const { pathname, method, searchParams, body, state, snap, resolveTokenUser, writeState, jsonResponse } = ctx;
  const persistState = (nextState: any) => {
    if (writeState) writeState(nextState);
  };
  if (!pathname.startsWith('/api/gift') && !pathname.startsWith('/api/admin/gift')) return null;

  const store = readGiftStore();

  // 1. GET /api/gift/config
  if (pathname === '/api/gift/config' && method === 'GET') {
    return jsonResponse({
      occasions: store.occasions
        .filter((o) => o.is_active === 1 || o.is_active === true)
        .map((o) => ({ ...o, group: o.occasion_group || o.group || 'celebration', is_active: true })),
      templates: store.templates.filter((t) => t.is_active === 1 || t.is_active === true),
      waxSeals: store.waxSeals.filter((s) => s.is_active === 1 || s.is_active === true),
      personalities: ROAR_8_PERSONALITIES,
      greetingLibrary: store.greetingLibrary.filter((g) => g.is_active === 1 || g.is_active === true),
      activeVouchers: resolveStaticVouchers(snap),
      campaigns: store.campaigns.filter((c) => c.is_active === 1 || c.is_active === true),
      featureFlags: store.featureFlags,
      aiConfigured: false,
    });
  }

  // 2. POST /api/gift/ai-greetings (Static host fallback -> Curated CMS Greeting Library with personalization!)
  if (pathname === '/api/gift/ai-greetings' && method === 'POST') {
    const occasionCode = String(body?.occasionCode || 'just_because');
    const style = String(body?.style || 'warm');
    const personalityId = String(body?.personalityId || '');
    const language = String(body?.language || 'vi');
    const action = String(body?.action || 'generate');
    const pers = ROAR_8_PERSONALITIES.find((p) => p.id === personalityId);

    const scored = [...store.greetingLibrary]
      .filter((g) => g.is_active === 1 || g.is_active === true)
      .map((g) => {
        let s = 0;
        if (g.occasion_code === occasionCode) s += 6;
        if (personalityId && g.personality_id === personalityId) s += 4;
        if (g.style === style) s += 3;
        return { g, s };
      })
      .sort((a, b) => b.s - a.s)
      .slice(0, 3);

    const options = scored.map(({ g }, idx) => {
      const useEn = action === 'translate_en' || language === 'en';
      const useBi = action === 'bilingual' || language === 'bilingual';
      let msgVi = g.message_vi;
      let msgEn = g.message_en;
      if (idx === 0 && pers && (action === 'personality' || style === 'roar_brand')) {
        msgVi = pers.sample_greeting_vi;
        msgEn = pers.sample_greeting_en;
      }
      if (action === 'shorter') {
        msgVi = msgVi.split(/[.!]/)[0].trim() + '!';
        msgEn = msgEn.split(/[.!]/)[0].trim() + '!';
      }
      if (useEn) return { title: g.title_en, message: msgEn, signature: g.signature_en, toneTag: 'ROAR CMS · EN' };
      if (useBi) return { title: `${g.title_vi} · ${g.title_en}`, message: `${msgVi}\n\n${msgEn}`, signature: `${g.signature_vi} / ${g.signature_en}`, toneTag: 'ROAR CMS · VI–EN' };
      return { title: g.title_vi, message: msgVi, signature: g.signature_vi, toneTag: 'Thư viện ROAR CMS' };
    });

    store.events.push({ event_name: 'gift_ai_greeting_generated', occasion_code: occasionCode, created_at: nowIso() });
    writeGiftStore(store);

    return jsonResponse({
      source: 'cms_library',
      options,
      noticeVi: 'Gợi ý thông minh từ Thư viện Lời Chúc ROAR CMS.',
      noticeEn: 'Curated suggestions from ROAR CMS Library.',
    });
  }

  // 3. POST /api/gift/cards
  if (pathname === '/api/gift/cards' && method === 'POST') {
    const u = resolveTokenUser();
    const recipientName = String(body?.recipientName || '').trim().slice(0, 80);
    const message = String(body?.message || '').trim().slice(0, 1200);
    if (!recipientName || message.length < 4) {
      return jsonResponse({ error: 'Vui lòng nhập tên người nhận và lời chúc tối thiểu 4 ký tự.' }, 400);
    }
    const giftId = randomGiftId();
    const rawPin = String(body?.pin || '').trim();
    if (rawPin && !/^[0-9]{4,8}$/.test(rawPin)) {
      return jsonResponse({ error: 'Mã PIN thiệp riêng tư cần từ 4 đến 8 chữ số.' }, 400);
    }
    const isAdminCaller = u?.role === 'admin';
    const requestedOwnerId = isAdminCaller && body?.targetOwnerUserId ? Number(body.targetOwnerUserId) : null;
    const ownerUserId = requestedOwnerId && Number.isInteger(requestedOwnerId) && requestedOwnerId > 0 ? requestedOwnerId : u?.id || null;
    const initialStatus = body?.status === 'draft' ? 'draft' : 'active';
    const rec = {
      giftId,
      senderUserId: ownerUserId,
      senderName: String(body?.senderName || u?.fullName || 'Người bạn từ ROAR COFFEE').trim().slice(0, 80),
      senderIdentityMode: ['visible', 'anonymous', 'reveal_after_open'].includes(body?.senderIdentityMode)
        ? body.senderIdentityMode
        : 'visible',
      recipientName,
      occasionCode: String(body?.occasionCode || 'just_because'),
      customOccasion: String(body?.customOccasion || '').slice(0, 80),
      templateCode: String(body?.templateCode || 'black_gold'),
      personalityId: body?.personalityId || null,
      sealCode: String(body?.sealCode || 'roar_logo'),
      sealFinish: String(body?.sealFinish || 'gold'),
      sealMonogram: String(body?.sealMonogram || '').slice(0, 18),
      sealEffect3d: body?.sealEffect3d !== false,
      cardTitle: String(body?.cardTitle || '').slice(0, 120),
      message,
      signature: String(body?.signature || '').slice(0, 80),
      secretMessage: String(body?.secretMessage || '').slice(0, 500),
      language: body?.language || 'vi',
      sendDate: body?.sendDate || null,
      openAt: body?.openAt || null,
      expiresAt: body?.expiresAt || '',
      maxViews: [0, 1, 3, 5, 10].includes(Number(body?.maxViews)) ? Number(body?.maxViews) : 0,
      senderHint: String(body?.senderHint || '').trim().slice(0, 140),
      timezone: body?.timezone || 'Asia/Ho_Chi_Minh',
      pin: rawPin,
      pinHint: rawPin ? String(body?.pinHint || '').trim().slice(0, 120) : '',
      attachmentImageUrl: String(body?.attachmentImageUrl || ''),
      attachmentAudioUrl: String(body?.attachmentAudioUrl || ''),
      attachmentVideoUrl: String(body?.attachmentVideoUrl || ''),
      audioMood: String(body?.audioMood || 'chime_warm'),
      giftMode: String(body?.giftMode || 'card_only'),
      voucherCode: String(body?.voucherCode || '').toUpperCase().slice(0, 32),
      productSlugs: Array.isArray(body?.productSlugs) ? body.productSlugs.slice(0, 4) : [],
      budgetVnd: body?.budgetVnd || null,
      parentGiftId: body?.parentGiftId || null,
      campaignId: body?.campaignId || null,
      status: initialStatus,
      openedCount: 0,
      sealBrokenCount: 0,
      scratchCompletedCount: 0,
      claimedAt: null,
      createdAt: nowIso(),
    };
    store.cards.unshift(rec);
    store.events.push({ gift_id: giftId, event_name: 'gift_created', occasion_code: rec.occasionCode, template_code: rec.templateCode, personality_id: rec.personalityId || '', created_at: nowIso() });
    if (rec.parentGiftId) {
      store.events.push({ gift_id: giftId, event_name: 'gift_thank_you_created', created_at: nowIso() });
    }
    writeGiftStore(store);
    return jsonResponse({ ok: true, giftId, status: initialStatus, ownerUserId, sharePath: `/gift/${giftId}` }, 201);
  }

  // 4. GET /api/gift/mine
  if (pathname === '/api/gift/mine' && method === 'GET') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const mine = store.cards.filter((c) => Number(c.senderUserId) === Number(u.id));
    const cards = mine.map((c) => ({
      ...c,
      hasPin: Boolean(c.pin),
      messagePreview: String(c.message || '').slice(0, 120),
      pin: undefined,
    }));
    const summary = {
      total: cards.length,
      active: cards.filter((c) => c.status === 'active').length,
      draft: cards.filter((c) => c.status === 'draft').length,
      revoked: cards.filter((c) => c.status === 'revoked').length,
      archived: cards.filter((c) => c.status === 'archived').length,
      totalOpens: cards.reduce((s, c) => s + Number(c.openedCount || 0), 0),
      totalUnseals: cards.reduce((s, c) => s + Number(c.sealBrokenCount || 0), 0),
      totalClaimed: cards.filter((c) => Boolean(c.claimedAt)).length,
    };
    return jsonResponse({
      cards,
      summary,
      unlockedSeals: Array.from(new Set(mine.map((c) => c.sealCode).filter(Boolean))),
      unlockedPersonalities: Array.from(new Set(mine.map((c) => c.personalityId).filter(Boolean))),
    });
  }

  // 5. Card by ID routes (/api/gift/cards/:giftId...)
  const cardMatch = pathname.match(/^\/api\/gift\/cards\/([^/]+)(?:\/(verify-pin|event|claim|report))?$/);
  if (cardMatch) {
    const giftId = decodeURIComponent(cardMatch[1]);
    const sub = cardMatch[2];

    if (sub === 'event' && method === 'POST') {
      const card = store.cards.find((c) => c.giftId === giftId);
      if (card) {
        if (body?.eventName === 'gift_seal_broken') card.sealBrokenCount = Number(card.sealBrokenCount || 0) + 1;
        if (body?.eventName === 'gift_scratch_completed') card.scratchCompletedCount = Number(card.scratchCompletedCount || 0) + 1;
      }
      store.events.push({ gift_id: giftId, event_name: String(body?.eventName || 'event'), created_at: nowIso() });
      writeGiftStore(store);
      return jsonResponse({ ok: true });
    }

    if (sub === 'report' && method === 'POST') {
      store.reports.unshift({ id: Date.now(), gift_id: giftId, reason: String(body?.reason || 'inappropriate'), details: String(body?.details || ''), status: 'open', created_at: nowIso() });
      writeGiftStore(store);
      return jsonResponse({ ok: true }, 201);
    }

    const card = store.cards.find((c) => c.giftId === giftId);
    const formatPublic = (c: any, pinVerified: boolean) => {
      const isTimeLocked = Boolean(c.openAt && new Date(c.openAt).getTime() > Date.now());
      const isExpired = Boolean(c.expiresAt && !Number.isNaN(new Date(c.expiresAt).getTime()) && new Date(c.expiresAt).getTime() < Date.now());
      const maxViews = Number(c.maxViews || 0);
      const isViewLimitReached = maxViews > 0 && Number(c.openedCount || 0) > maxViews;
      const hasPin = Boolean(c.pin);
      const isPinLocked = hasPin && !pinVerified;
      const locked = isTimeLocked || isPinLocked || isExpired || isViewLimitReached;
      const vouchers = resolveStaticVouchers(snap);
      const vMeta = !locked && c.voucherCode ? vouchers.find((v: any) => v.code.toUpperCase() === c.voucherCode.toUpperCase()) || null : null;
      return {
        ...c,
        pin: undefined,
        senderName: c.senderIdentityMode === 'anonymous' ? 'Người gửi ẩn danh · Secret Admirer' : c.senderName,
        revealSenderName: c.senderIdentityMode === 'reveal_after_open' ? c.senderName : undefined,
        cardTitle: locked ? '' : c.cardTitle,
        message: locked ? '' : c.message,
        signature: locked ? '' : c.signature,
        secretMessage: locked ? '' : c.secretMessage,
        hasSecretMessage: Boolean(c.secretMessage),
        hasPin,
        pinHint: c.pinHint || '',
        isPinLocked,
        isTimeLocked,
        isExpired,
        maxViews,
        isViewLimitReached,
        isMaxViewsReached: isViewLimitReached,
        attachmentImageUrl: locked ? '' : c.attachmentImageUrl,
        attachmentAudioUrl: locked ? '' : c.attachmentAudioUrl,
        attachmentVideoUrl: locked ? '' : c.attachmentVideoUrl,
        voucherCode: locked ? '' : c.voucherCode,
        voucherMeta: vMeta,
        products: locked ? [] : hydrateProducts(c.productSlugs || [], snap, state),
      };
    };

    if (!sub && method === 'GET') {
      const matched =
        card ||
        store.cards.find((c: any) => String(c.giftId || '').toLowerCase() === giftId.toLowerCase());
      if (!matched) return jsonResponse({ error: 'Không tìm thấy thiệp quà tặng này.' }, 404);
      if (matched.status === 'revoked' || matched.status === 'archived') {
        return jsonResponse(
          { error: 'Thiệp quà tặng này đã bị người gửi thu hồi quyền truy cập.', status: matched.status },
          410
        );
      }
      if (!matched.pin) {
        matched.openedCount = Number(matched.openedCount || 0) + 1;
        store.events.push({ gift_id: matched.giftId, event_name: 'gift_opened', created_at: nowIso() });
        writeGiftStore(store);
      }
      return jsonResponse({ gift: formatPublic(matched, false) });
    }

    if (sub === 'verify-pin' && method === 'POST') {
      const matched =
        card ||
        store.cards.find((c: any) => String(c.giftId || '').toLowerCase() === giftId.toLowerCase());
      if (!matched || matched.status === 'revoked' || matched.status === 'archived') {
        return jsonResponse({ error: 'Thiệp không tồn tại hoặc đã bị thu hồi.' }, 404);
      }
      if (!matched.pin || String(body?.pin || '').trim() !== matched.pin) {
        return jsonResponse({ error: 'Mã PIN không chính xác. Vui lòng kiểm tra lại với người gửi.' }, 403);
      }
      matched.openedCount = Number(matched.openedCount || 0) + 1;
      store.events.push({ gift_id: matched.giftId, event_name: 'gift_pin_unlocked', created_at: nowIso() });
      writeGiftStore(store);
      return jsonResponse({ ok: true, gift: formatPublic(matched, true) });
    }

    if (sub === 'claim' && method === 'POST') {
      if (!card) return jsonResponse({ ok: true, hasVoucher: true, voucherCode: 'ROARCOMBO12' });
      card.claimedAt = card.claimedAt || nowIso();
      writeGiftStore(store);
      return jsonResponse({ ok: true, hasVoucher: Boolean(card.voucherCode), voucherCode: card.voucherCode || '' });
    }

    if (!sub && method === 'PATCH') {
      const u = resolveTokenUser();
      if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
      if (!card) return jsonResponse({ error: 'Not found' }, 404);
      const isAdmin = u.role === 'admin';
      if (Number(card.senderUserId) !== Number(u.id) && !isAdmin) return jsonResponse({ error: 'Forbidden' }, 403);
      if (body?.status && ['active', 'draft', 'revoked', 'archived'].includes(body.status)) card.status = body.status;
      if (body?.clearPin) {
        card.pin = '';
        card.pinHint = '';
      }
      if (body?.pin) {
        card.pin = String(body.pin).trim();
        if (typeof body?.pinHint === 'string') card.pinHint = body.pinHint.trim().slice(0, 120);
      } else if (typeof body?.pinHint === 'string' && card.pin) {
        card.pinHint = body.pinHint.trim().slice(0, 120);
      }
      if (typeof body?.senderName === 'string' && body.senderName.trim()) card.senderName = body.senderName.trim().slice(0, 80);
      if (typeof body?.recipientName === 'string' && body.recipientName.trim()) card.recipientName = body.recipientName.trim().slice(0, 80);
      if (typeof body?.cardTitle === 'string') card.cardTitle = body.cardTitle.trim().slice(0, 120);
      if (typeof body?.message === 'string' && body.message.trim().length >= 4) card.message = body.message.trim().slice(0, 1200);
      if (typeof body?.signature === 'string') card.signature = body.signature.trim().slice(0, 80);
      if (typeof body?.occasionCode === 'string' && body.occasionCode.trim()) card.occasionCode = body.occasionCode.trim();
      if (typeof body?.templateCode === 'string' && body.templateCode.trim()) card.templateCode = body.templateCode.trim();
      if (typeof body?.sealCode === 'string' && body.sealCode.trim()) card.sealCode = body.sealCode.trim();
      if (typeof body?.sealFinish === 'string' && body.sealFinish.trim()) card.sealFinish = body.sealFinish.trim();
      if (typeof body?.voucherCode === 'string') card.voucherCode = body.voucherCode.trim().toUpperCase().slice(0, 32);
      if (body?.openAt !== undefined) card.openAt = body.openAt || null;
      if (isAdmin && body?.targetOwnerUserId !== undefined) {
        card.senderUserId = Number(body.targetOwnerUserId) > 0 ? Number(body.targetOwnerUserId) : null;
      }
      writeGiftStore(store);
      return jsonResponse({ ok: true, status: card.status, hasPin: Boolean(card.pin), pinHint: card.pinHint || '' });
    }

    if (!sub && method === 'DELETE') {
      const u = resolveTokenUser();
      if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
      if (!card) return jsonResponse({ error: 'Not found' }, 404);
      card.status = 'archived';
      card.message = '';
      card.secretMessage = '';
      writeGiftStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 6. GIFT CALENDAR
  if (pathname === '/api/gift/calendar' && method === 'GET') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    return jsonResponse({ events: store.calendar.filter((e) => Number(e.user_id) === Number(u.id)) });
  }
  if (pathname === '/api/gift/calendar' && method === 'POST') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const ev = {
      id: Date.now(),
      user_id: u.id,
      recipient_name: String(body?.recipientName || '').trim(),
      occasion_code: String(body?.occasionCode || 'birthday'),
      event_title: String(body?.eventTitle || '').trim(),
      event_date: String(body?.eventDate || ''),
      remind_days_before: Number(body?.remindDaysBefore || 7),
      channel: String(body?.channel || 'in_app'),
      reminders_enabled: 1,
      notes: String(body?.notes || ''),
      linked_gift_id: String(body?.linkedGiftId || ''),
      created_at: nowIso(),
    };
    store.calendar.push(ev);
    writeGiftStore(store);
    return jsonResponse({ ok: true, event: ev }, 201);
  }
  const calMatch = pathname.match(/^\/api\/gift\/calendar\/(\d+)$/);
  if (calMatch) {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const id = Number(calMatch[1]);
    if (method === 'PATCH') {
      const ev = store.calendar.find((e) => e.id === id && Number(e.user_id) === Number(u.id));
      if (ev && body?.remindersEnabled !== undefined) ev.reminders_enabled = body.remindersEnabled ? 1 : 0;
      writeGiftStore(store);
      return jsonResponse({ ok: true });
    }
    if (method === 'DELETE') {
      store.calendar = store.calendar.filter((e) => !(e.id === id && Number(e.user_id) === Number(u.id)));
      writeGiftStore(store);
      return jsonResponse({ ok: true });
    }
  }

  // 6b. Phase 2 Public Gift Endpoints (Quiz, Voucher Validation, Referral Summary)
  if (pathname === '/api/gift/quiz-complete' && method === 'POST') {
    const primary = String(body?.primaryPersonalityId || 'P01');
    const secondary = String(body?.secondaryPersonalityId || 'P02');
    store.quizResults.unshift({
      id: Date.now(),
      primary_personality_id: primary,
      secondary_personality_id: secondary,
      created_at: nowIso(),
    });
    writeGiftStore(store);
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/gift/vouchers/validate' && method === 'POST') {
    const code = String(body?.code || '').trim().toUpperCase();
    const allPromos = [...store.vouchers, ...(Array.isArray(snap?.tables?.promotions) ? snap.tables.promotions : [])];
    const found = allPromos.find((p: any) => String(p.code || '').toUpperCase() === code);
    if (!found || Number(found.active ?? found.is_active ?? 1) !== 1) {
      return jsonResponse({ valid: false, reason: 'Mã ưu đãi không tồn tại hoặc đã tạm dừng.' });
    }
    return jsonResponse({
      valid: true,
      voucher: {
        code: String(found.code).toUpperCase(),
        titleVi: String(found.title_vi || found.code),
        titleEn: String(found.title_en || found.title_vi || found.code),
        discountType: String(found.discount_type || 'percent'),
        discountValue: Number(found.discount_value || 0),
        minOrderValue: Number(found.min_order_value || 0),
      },
    });
  }

  if (pathname === '/api/gift/referral/me' && method === 'GET') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const referralCode = String(u.memberCode || `ROAR${u.id}`).toUpperCase();
    const rows = store.referrals.filter((r) => Number(r.referrer_user_id) === Number(u.id));
    return jsonResponse({
      referralCode,
      sharePath: `/gift/studio?ref=${referralCode}`,
      rewardPerReferral: 20,
      totalReferred: rows.length,
      totalPointsEarned: rows.reduce((s, r) => s + Number(r.reward_points || 0), 0),
      totalOpensFromReferrals: 0,
      recentReferrals: rows.slice(0, 30),
    });
  }

  // 6c. PHASE 3: DIGITAL GIFT CARD LEDGER
  if (pathname === '/api/gift/digital-cards/issue' && method === 'POST') {
    const u = resolveTokenUser();
    const recipientName = String(body?.recipientName || '').trim();
    if (!recipientName) return jsonResponse({ error: 'Vui lòng nhập tên người nhận thẻ quà tặng.' }, 400);
    const buyerName = String(body?.buyerName || u?.fullName || 'ROAR Member').trim();
    const amountVnd = Math.min(10_000_000, Math.max(50_000, Math.round(Number(body?.amountVnd || 200_000) / 1000) * 1000));
    const skin = ['emerald_gold', 'obsidian_reserve', 'ivory_heritage'].includes(String(body?.skin))
      ? String(body.skin)
      : 'emerald_gold';
    const message = String(body?.message || 'Chúc bạn những tách cà phê Cao Nguyên trọn vị cùng ROAR!').trim();
    const randHex = () => Math.floor(Math.random() * 0xffff).toString(16).toUpperCase().padStart(4, '0');
    const cardCode = `ROAR-GC-${randHex()}-${randHex()}`;
    const expiresAt = new Date(Date.now() + 365 * 86400_000).toISOString().slice(0, 10);
    let linkedGiftId = '';
    if (body?.createCompanionCard !== false) {
      linkedGiftId = randomGiftId();
      store.cards.unshift({
        giftId: linkedGiftId,
        senderUserId: u?.id || null,
        senderName: buyerName,
        senderIdentityMode: 'visible',
        recipientName,
        occasionCode: 'just_because',
        templateCode: 'black_gold',
        sealCode: 'roar_logo',
        sealFinish: 'gold',
        cardTitle: `Thẻ Quà Tặng ROAR ${amountVnd.toLocaleString('vi-VN')}đ`,
        message: `${message}\n\nMã Thẻ Quà Tặng Trả Trước: ${cardCode} (Hạn dùng: ${expiresAt}). Nhập mã tại roarcoffee.vn/gift/cards để quy đổi vào Ví ROAR.`,
        signature: buyerName,
        giftMode: 'card_voucher',
        productSlugs: [],
        budgetVnd: amountVnd,
        status: 'active',
        openedCount: 0,
        sealBrokenCount: 0,
        scratchCompletedCount: 0,
        createdAt: nowIso(),
      });
    }
    const card = {
      id: Date.now(),
      card_code: cardCode,
      buyer_user_id: u?.id || null,
      buyer_name: buyerName,
      recipient_name: recipientName,
      recipient_email: String(body?.recipientEmail || '').trim(),
      skin,
      message,
      initial_balance_vnd: amountVnd,
      remaining_balance_vnd: amountVnd,
      status: 'active',
      expires_at: expiresAt,
      linked_gift_id: linkedGiftId,
      created_at: nowIso(),
    };
    store.digitalCards.unshift(card);
    store.digitalCardTxns.unshift({
      id: Date.now() + 1,
      card_code: cardCode,
      txn_type: 'issue',
      amount_vnd: amountVnd,
      order_code: '',
      note: `Phát hành bởi ${buyerName} cho ${recipientName}`,
      created_at: nowIso(),
    });
    writeGiftStore(store);
    return jsonResponse({ ok: true, card, linkedGiftId }, 201);
  }

  if (pathname === '/api/gift/digital-cards/mine' && method === 'GET') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    return jsonResponse({
      cards: store.digitalCards.filter((c) => Number(c.buyer_user_id) === Number(u.id)).slice(0, 30),
    });
  }

  if (pathname === '/api/gift/digital-cards/lookup' && method === 'POST') {
    const code = String(body?.cardCode || '').trim().toUpperCase();
    const card = store.digitalCards.find((c) => String(c.card_code).toUpperCase() === code);
    if (!card) return jsonResponse({ error: 'Không tìm thấy mã Thẻ Quà Tặng ROAR này.' }, 404);
    const transactions = store.digitalCardTxns.filter((t) => String(t.card_code).toUpperCase() === code).slice(0, 20);
    return jsonResponse({ ok: true, card: { ...card, transactions } });
  }

  if (pathname === '/api/gift/digital-cards/redeem' && method === 'POST') {
    const u = resolveTokenUser();
    const code = String(body?.cardCode || '').trim().toUpperCase();
    const card = store.digitalCards.find((c) => String(c.card_code).toUpperCase() === code);
    if (!card) return jsonResponse({ error: 'Không tìm thấy thẻ quà tặng.' }, 404);
    if (card.status !== 'active' || Number(card.remaining_balance_vnd) <= 0) {
      return jsonResponse({ error: 'Thẻ quà tặng đã hết số dư hoặc bị thu hồi.' }, 400);
    }
    const requested = Number(body?.amountVnd || card.remaining_balance_vnd);
    const redeemAmount = Math.min(Number(card.remaining_balance_vnd), Math.max(10_000, Math.round(requested)));
    card.remaining_balance_vnd = Number(card.remaining_balance_vnd) - redeemAmount;
    card.status = card.remaining_balance_vnd <= 0 ? 'depleted' : 'active';
    store.digitalCardTxns.unshift({
      id: Date.now(),
      card_code: card.card_code,
      txn_type: 'redeem',
      amount_vnd: redeemAmount,
      order_code: String(body?.orderCode || 'WALLET_REDEEM'),
      note: u?.email ? `Quy đổi vào ví ${u.email}` : 'Quy đổi trực tuyến',
      created_at: nowIso(),
    });
    if (u && body?.redeemToWallet !== false && Array.isArray(state?.users)) {
      const target = state.users.find((x: any) => x.id === u.id);
      if (target) target.walletBalance = Number(target.walletBalance || 0) + redeemAmount;
    }
    writeGiftStore(store);
    const transactions = store.digitalCardTxns.filter((t) => t.card_code === card.card_code).slice(0, 20);
    return jsonResponse({ ok: true, redeemedVnd: redeemAmount, card: { ...card, transactions } });
  }

  // 6d. PHASE 3: BUY SOMEONE A COFFEE (RECIPIENT ADDRESS CLAIM)
  if (pathname === '/api/gift/coffee-gift' && method === 'POST') {
    const u = resolveTokenUser();
    const recipientName = String(body?.recipientName || '').trim();
    const productSlug = String(body?.productSlug || '').trim();
    if (!recipientName || !productSlug) {
      return jsonResponse({ error: 'Thiếu tên người nhận hoặc sản phẩm cà phê.' }, 400);
    }
    const senderName = String(body?.senderName || u?.fullName || 'Một người bạn ROAR').trim();
    const productName = String(body?.productName || productSlug).trim();
    const variantLabel = String(body?.variantLabel || '250g').trim();
    const priceVnd = Math.max(0, Math.round(Number(body?.priceVnd || 0)));
    const note = String(body?.note || 'Mời bạn thưởng thức một mẻ cà phê đặc sản Cao Nguyên từ ROAR!').trim();
    const claimCode = `ROAR-CAFE-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const giftId = randomGiftId();
    store.cards.unshift({
      giftId,
      senderUserId: u?.id || null,
      senderName,
      senderIdentityMode: 'visible',
      recipientName,
      occasionCode: 'just_because',
      templateCode: 'emerald_heritage',
      sealCode: 'roar_logo',
      sealFinish: 'gold',
      cardTitle: `${senderName} mời bạn ${productName}`,
      message: note,
      signature: senderName,
      giftMode: 'card_product',
      productSlugs: [productSlug],
      budgetVnd: priceVnd,
      status: 'active',
      openedCount: 0,
      sealBrokenCount: 0,
      scratchCompletedCount: 0,
      createdAt: nowIso(),
    });
    const claim = {
      id: Date.now(),
      claim_code: claimCode,
      gift_id: giftId,
      sender_user_id: u?.id || null,
      sender_name: senderName,
      recipient_name: recipientName,
      product_slug: productSlug,
      product_name: productName,
      variant_label: variantLabel,
      price_vnd: priceVnd,
      note,
      status: 'pending_address',
      recipient_phone: '',
      recipient_address: '',
      grind_preference: 'phin',
      tracking_code: '',
      submitted_at: null,
      created_at: nowIso(),
    };
    store.coffeeClaims.unshift(claim);
    writeGiftStore(store);
    return jsonResponse({ ok: true, claim, sharePath: `/gift/${giftId}?claim=${claimCode}` }, 201);
  }

  if (pathname === '/api/gift/coffee-gift/mine' && method === 'GET') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    return jsonResponse({
      claims: store.coffeeClaims.filter((c) => Number(c.sender_user_id) === Number(u.id)).slice(0, 30),
    });
  }

  const coffeeClaimAddrMatch = pathname.match(/^\/api\/gift\/coffee-gift\/([^/]+)\/claim-address$/);
  if (coffeeClaimAddrMatch && method === 'POST') {
    const code = decodeURIComponent(coffeeClaimAddrMatch[1]).toUpperCase();
    const claim = store.coffeeClaims.find((c) => String(c.claim_code).toUpperCase() === code);
    if (!claim) return jsonResponse({ error: 'Không tìm thấy mã quà tặng cà phê.' }, 404);
    const phone = String(body?.phone || '').trim();
    const address = String(body?.address || '').trim();
    if (!phone || !address) return jsonResponse({ error: 'Vui lòng nhập đầy đủ số điện thoại và địa chỉ.' }, 400);
    claim.recipient_phone = phone;
    claim.recipient_address = address;
    claim.grind_preference = ['whole_bean', 'phin', 'pour_over', 'espresso'].includes(String(body?.grindPreference))
      ? String(body.grindPreference)
      : 'phin';
    claim.status = 'address_submitted';
    claim.submitted_at = nowIso();
    const linked = store.cards.find((c) => c.giftId === claim.gift_id);
    if (linked && !linked.claimedAt) linked.claimedAt = nowIso();
    writeGiftStore(store);
    return jsonResponse({ ok: true, claim });
  }

  const coffeeClaimGetMatch = pathname.match(/^\/api\/gift\/coffee-gift\/([^/]+)$/);
  if (coffeeClaimGetMatch && method === 'GET') {
    const code = decodeURIComponent(coffeeClaimGetMatch[1]).toUpperCase();
    const claim = store.coffeeClaims.find((c) => String(c.claim_code).toUpperCase() === code);
    if (!claim) return jsonResponse({ error: 'Không tìm thấy mã quà tặng cà phê.' }, 404);
    return jsonResponse({ ok: true, claim });
  }

  // 6e. PHASE 4: COLLABORATIVE GROUP GIFT BOARDS
  if (pathname === '/api/gift/group-boards' && method === 'POST') {
    const u = resolveTokenUser();
    const title = String(body?.title || '').trim();
    const recipientName = String(body?.recipientName || '').trim();
    if (!title || !recipientName) return jsonResponse({ error: 'Vui lòng nhập tiêu đề thiệp nhóm và người nhận.' }, 400);
    const creatorName = String(body?.creatorName || u?.fullName || 'ROAR Team').trim();
    const boardCode = `ROAR-GRP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const board = {
      id: Date.now(),
      board_code: boardCode,
      title,
      recipient_name: recipientName,
      occasion_code: String(body?.occasionCode || 'birthday'),
      template_code: String(body?.templateCode || 'black_gold'),
      seal_code: String(body?.sealCode || 'roar_logo'),
      creator_user_id: u?.id || null,
      creator_name: creatorName,
      target_date: String(body?.targetDate || ''),
      status: 'collecting',
      sealed_gift_id: '',
      created_at: nowIso(),
    };
    store.groupBoards.unshift(board);
    const firstMsg = String(body?.firstMessage || '').trim();
    if (firstMsg) {
      store.groupSignatures.push({
        id: Date.now() + 1,
        board_code: boardCode,
        signer_name: creatorName,
        signer_role: String(body?.creatorRole || 'Người khởi xướng'),
        personality_id: String(body?.personalityId || 'P01'),
        message: firstMsg,
        created_at: nowIso(),
      });
    }
    writeGiftStore(store);
    const signatures = store.groupSignatures.filter((s) => s.board_code === boardCode);
    return jsonResponse({ ok: true, board: { ...board, signatures_count: signatures.length, signatures } }, 201);
  }

  if (pathname === '/api/gift/group-boards/mine' && method === 'GET') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const boards = store.groupBoards
      .filter((b) => Number(b.creator_user_id) === Number(u.id))
      .map((b) => ({
        ...b,
        signatures_count: store.groupSignatures.filter((s) => s.board_code === b.board_code).length,
      }));
    return jsonResponse({ boards });
  }

  const groupBoardSignMatch = pathname.match(/^\/api\/gift\/group-boards\/([^/]+)\/sign$/);
  if (groupBoardSignMatch && method === 'POST') {
    const code = decodeURIComponent(groupBoardSignMatch[1]).toUpperCase();
    const board = store.groupBoards.find((b) => String(b.board_code).toUpperCase() === code);
    if (!board) return jsonResponse({ error: 'Không tìm thấy bảng đồng ký tên.' }, 404);
    if (board.status === 'sealed') return jsonResponse({ error: 'Thiệp tập thể đã được niêm phong.' }, 400);
    const signerName = String(body?.signerName || '').trim();
    const message = String(body?.message || '').trim();
    if (!signerName || !message) return jsonResponse({ error: 'Vui lòng nhập tên người ký và lời chúc.' }, 400);
    store.groupSignatures.push({
      id: Date.now(),
      board_code: board.board_code,
      signer_name: signerName,
      signer_role: String(body?.signerRole || 'Đồng nghiệp / Bạn bè').trim(),
      personality_id: String(body?.personalityId || 'P01'),
      message,
      created_at: nowIso(),
    });
    writeGiftStore(store);
    const signatures = store.groupSignatures.filter((s) => s.board_code === board.board_code);
    return jsonResponse({ ok: true, board: { ...board, signatures_count: signatures.length, signatures } }, 201);
  }

  const groupBoardSealMatch = pathname.match(/^\/api\/gift\/group-boards\/([^/]+)\/seal$/);
  if (groupBoardSealMatch && method === 'POST') {
    const code = decodeURIComponent(groupBoardSealMatch[1]).toUpperCase();
    const board = store.groupBoards.find((b) => String(b.board_code).toUpperCase() === code);
    if (!board) return jsonResponse({ error: 'Không tìm thấy bảng đồng ký tên.' }, 404);
    if (board.status === 'sealed' && board.sealed_gift_id) {
      return jsonResponse({ ok: true, giftId: board.sealed_gift_id, sharePath: `/gift/${board.sealed_gift_id}` });
    }
    const signatures = store.groupSignatures.filter((s) => s.board_code === board.board_code);
    if (signatures.length === 0) return jsonResponse({ error: 'Cần ít nhất 1 lời chúc trước khi niêm phong.' }, 400);
    const compiled = signatures
      .map((s) => `• ${s.signer_name}${s.signer_role ? ` (${s.signer_role})` : ''}: "${s.message}"`)
      .join('\n\n')
      .slice(0, 1800);
    const giftId = randomGiftId();
    store.cards.unshift({
      giftId,
      senderUserId: board.creator_user_id || null,
      senderName: `${board.creator_name} & ${signatures.length} thành viên`,
      senderIdentityMode: 'visible',
      recipientName: board.recipient_name,
      occasionCode: board.occasion_code,
      templateCode: board.template_code,
      sealCode: board.seal_code,
      sealFinish: 'gold',
      cardTitle: board.title,
      message: compiled,
      signature: `Tập thể đồng ký tên (${signatures.length} lời chúc)`,
      giftMode: 'card_only',
      productSlugs: [],
      status: 'active',
      openedCount: 0,
      sealBrokenCount: 0,
      scratchCompletedCount: 0,
      createdAt: nowIso(),
    });
    board.status = 'sealed';
    board.sealed_gift_id = giftId;
    writeGiftStore(store);
    return jsonResponse({ ok: true, giftId, sharePath: `/gift/${giftId}` });
  }

  const groupBoardGetMatch = pathname.match(/^\/api\/gift\/group-boards\/([^/]+)$/);
  if (groupBoardGetMatch && method === 'GET') {
    const code = decodeURIComponent(groupBoardGetMatch[1]).toUpperCase();
    const board = store.groupBoards.find((b) => String(b.board_code).toUpperCase() === code);
    if (!board) return jsonResponse({ error: 'Không tìm thấy bảng đồng ký tên.' }, 404);
    const signatures = store.groupSignatures.filter((s) => s.board_code === board.board_code);
    return jsonResponse({ ok: true, board: { ...board, signatures_count: signatures.length, signatures } });
  }

  // 6f. PHASE 4: B2B CORPORATE BULK CARD ISSUANCE
  if (pathname === '/api/gift/corporate/batch-issue' && method === 'POST') {
    const u = resolveTokenUser();
    const companyName = String(body?.companyName || 'ROAR Corporate Partner').trim();
    const templateCode = String(body?.templateCode || 'corporate_prestige');
    const sealCode = String(body?.sealCode || 'corporate_seal');
    const voucherCode = String(body?.voucherCode || '').trim().toUpperCase();
    const rows = Array.isArray(body?.rows) ? body.rows.slice(0, 50) : [];
    if (rows.length === 0) return jsonResponse({ error: 'Danh sách người nhận trống.' }, 400);
    const batchId = `B2B-${Date.now().toString(36).toUpperCase()}`;
    const issued: Array<{ recipientName: string; recipientEmail: string; giftId: string; sharePath: string }> = [];
    for (const r of rows) {
      const recipientName = String(r.recipientName || '').trim();
      if (!recipientName) continue;
      const giftId = randomGiftId();
      store.cards.unshift({
        giftId,
        senderUserId: u?.id || null,
        senderName: companyName,
        senderIdentityMode: 'visible',
        recipientName,
        occasionCode: String(r.occasion || 'corporate_partner'),
        templateCode,
        sealCode,
        sealFinish: 'gold',
        cardTitle: `Tri Ân Từ ${companyName}`,
        message:
          String(r.personalMessage || '').trim() ||
          `${companyName} trân trọng gửi lời tri ân sâu sắc tới ${recipientName}. Chúc bạn sức khỏe, bản lĩnh và thành công rực rỡ!`,
        signature: companyName,
        giftMode: voucherCode ? 'card_voucher' : 'card_only',
        voucherCode,
        campaignId: batchId,
        productSlugs: [],
        status: 'active',
        openedCount: 0,
        sealBrokenCount: 0,
        scratchCompletedCount: 0,
        createdAt: nowIso(),
      });
      issued.push({
        recipientName,
        recipientEmail: String(r.recipientEmail || ''),
        giftId,
        sharePath: `/gift/${giftId}`,
      });
    }
    writeGiftStore(store);
    return jsonResponse({ ok: true, batchId, count: issued.length, issued }, 201);
  }

  // 7. ADMIN GIFT CENTER FALLBACK (Full Phase 2 Parity)
  if (pathname.startsWith('/api/admin/gift')) {
    const u = resolveTokenUser();
    if (!u || u.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);

    const mergeAdminVouchers = () => {
      const snapPromos = Array.isArray(snap?.tables?.promotions) ? snap.tables.promotions : [];
      const mergedMap = new Map<string, any>();
      for (const p of snapPromos) {
        const key = String(p.code || '').toUpperCase();
        if (key) mergedMap.set(key, p);
      }
      for (const p of store.vouchers) {
        const key = String(p.code || '').toUpperCase();
        if (key) mergedMap.set(key, p);
      }
      const nowMs = Date.now();
      return Array.from(mergedMap.values()).map((p: any, idx: number) => {
        const code = String(p.code || '').toUpperCase();
        const active = Number(p.active ?? p.is_active ?? 1);
        const endDate = p.end_date || p.valid_until || null;
        const expired = endDate ? new Date(endDate).getTime() < nowMs : false;
        const attached = store.cards.filter((c) => String(c.voucherCode || '').toUpperCase() === code);
        return {
          id: Number(p.id || idx + 1),
          code,
          title_vi: String(p.title_vi || code),
          title_en: String(p.title_en || p.title_vi || code),
          promo_type: String(p.promo_type || 'gift_voucher'),
          discount_type: String(p.discount_type || 'percent'),
          discount_value: Number(p.discount_value || 0),
          min_order_value: Number(p.min_order_value || 0),
          start_date: p.start_date || null,
          end_date: endDate,
          usage_limit: Number(p.usage_limit || 200),
          used_count: Number(p.used_count || 0),
          active,
          isValid: active === 1 && !expired,
          invalidReason: active !== 1 ? 'Tạm dừng' : expired ? 'Hết hạn' : '',
          giftAttachedCount: attached.length,
          giftClaimedCount: attached.filter((c) => Boolean(c.claimedAt)).length,
        };
      });
    };

    if (pathname === '/api/admin/gift/dashboard' && method === 'GET') {
      const rawRange = String(searchParams?.get('range') || '30d');
      const range: '7d' | '30d' | 'all' = rawRange === '7d' || rawRange === '30d' || rawRange === 'all' ? rawRange : '30d';
      const cutoffMs =
        range === '7d' ? Date.now() - 7 * 86400_000 : range === '30d' ? Date.now() - 30 * 86400_000 : 0;
      const inRange = (ts?: string) => {
        if (!cutoffMs || !ts) return true;
        const parsed = new Date(ts.includes('T') ? ts : ts.replace(' ', 'T')).getTime();
        return Number.isNaN(parsed) ? true : parsed >= cutoffMs;
      };

      const cardsInRange = store.cards.filter((c) => inRange(c.createdAt));
      const eventsInRange = store.events.filter((e) => inRange(e.created_at));
      const quizInRange = store.quizResults.filter((q) => inRange(q.created_at));
      const refInRange = store.referrals.filter((r) => inRange(r.created_at));

      const totalV2 = cardsInRange.length;
      const totalLegacy = Array.isArray(state?.giftUnboxings) ? state.giftUnboxings.length : 0;
      const openedCards = cardsInRange.filter((c) => Number(c.openedCount || 0) > 0).length;
      const totalOpens = cardsInRange.reduce((a, c) => a + Number(c.openedCount || 0), 0);
      const uniqueSenders = new Set(cardsInRange.map((c) => c.senderUserId || c.senderName)).size;
      const sealBrokenCards = cardsInRange.filter((c) => Number(c.sealBrokenCount || 0) > 0).length;
      const scratchCards = cardsInRange.filter((c) => Number(c.scratchCompletedCount || 0) > 0).length;
      const claimedCards = cardsInRange.filter((c) => Boolean(c.claimedAt)).length;
      const thankYouCards = cardsInRange.filter((c) => Boolean(c.parentGiftId)).length;
      const secretRevealedCards = cardsInRange.filter((c) => Number(c.secretRevealedCount || 0) > 0).length;
      const openRatePct = totalV2 > 0 ? Math.round((openedCards / totalV2) * 1000) / 10 : 0;
      const sealRatePct = openedCards > 0 ? Math.round((sealBrokenCards / openedCards) * 1000) / 10 : 0;
      const referralPointsAwarded = refInRange.reduce((s, r) => s + Number(r.reward_points || 0), 0);
      const viralKFactor =
        uniqueSenders > 0 ? Math.round(((thankYouCards + refInRange.length) / uniqueSenders) * 100) / 100 : 0;

      const countBy = (arr: any[], keyFn: (x: any) => string) => {
        const m = new Map<string, number>();
        for (const item of arr) {
          const k = keyFn(item);
          m.set(k, (m.get(k) || 0) + 1);
        }
        return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
      };

      const dailyTrend: Array<{ date: string; created: number; opened: number; claimed: number }> = [];
      for (let i = 13; i >= 0; i--) {
        const iso = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
        dailyTrend.push({
          date: iso,
          created: store.cards.filter((c) => String(c.createdAt || '').startsWith(iso)).length,
          opened: store.events.filter((e) => e.event_name === 'gift_opened' && String(e.created_at || '').startsWith(iso)).length,
          claimed: store.events.filter((e) => e.event_name === 'gift_voucher_claimed' && String(e.created_at || '').startsWith(iso)).length,
        });
      }

      const studioViewed = eventsInRange.filter((e) => e.event_name === 'gift_studio_viewed').length;
      const productClicks = eventsInRange.filter((e) => e.event_name === 'gift_product_clicked').length;
      const addToCartCount = eventsInRange.filter((e) => e.event_name === 'gift_add_to_cart').length;

      return jsonResponse({
        range,
        kpis: {
          totalCreated: totalV2 + totalLegacy,
          totalV2,
          totalLegacy,
          uniqueSenders,
          openedCards,
          totalOpens,
          openRatePct,
          sealRatePct,
          sealBrokenCards,
          scratchCards,
          claimedCards,
          thankYouCards,
          viralKFactor,
          shareClicks: eventsInRange.filter((e) => e.event_name === 'gift_share_clicked').length,
          qrDownloads: eventsInRange.filter((e) => e.event_name === 'gift_qr_downloaded').length,
          aiGenerations: eventsInRange.filter((e) => e.event_name === 'gift_ai_greeting_generated').length,
          productClicks,
          addToCartCount,
          quizCompletions: quizInRange.length,
          referralConversions: refInRange.length,
          referralPointsAwarded,
        },
        funnel: [
          { key: 'studio_viewed', labelVi: 'Mở Studio', labelEn: 'Studio Viewed', count: Math.max(studioViewed, totalV2) },
          { key: 'created', labelVi: 'Tạo thiệp V2', labelEn: 'Cards Created', count: totalV2 },
          { key: 'opened', labelVi: 'Mở phong thư', labelEn: 'Cards Opened', count: openedCards },
          { key: 'seal_broken', labelVi: 'Phá dấu sáp', labelEn: 'Wax Seal Broken', count: sealBrokenCards },
          { key: 'interactive_reveal', labelVi: 'Mở bí mật / Cào nhũ', labelEn: 'Secret / Scratch', count: Math.max(scratchCards, secretRevealedCards) },
          { key: 'voucher_claimed', labelVi: 'Nhận Voucher', labelEn: 'Voucher Claimed', count: claimedCards },
          { key: 'product_clicked', labelVi: 'Xem SP gợi ý', labelEn: 'Product Clicks', count: productClicks },
          { key: 'add_to_cart', labelVi: 'Thêm giỏ hàng', labelEn: 'Add to Cart', count: addToCartCount },
        ],
        dailyTrend,
        phase2Adoption: {
          multimediaCount: cardsInRange.filter((c) => Boolean(c.attachmentImageUrl || c.attachmentAudioUrl || c.attachmentVideoUrl)).length,
          scheduledCount: cardsInRange.filter((c) => Boolean(c.openAt)).length,
          secretMessageCount: cardsInRange.filter((c) => Boolean(c.secretMessage)).length,
          secretSenderCount: cardsInRange.filter((c) => c.senderIdentityMode === 'anonymous' || c.senderIdentityMode === 'reveal_after_open').length,
          privatePinCount: cardsInRange.filter((c) => Boolean(c.pin || Number(c.maxViews || 0) > 0 || c.expiresAt)).length,
          secretRevealedCards,
          quizCompletions: quizInRange.length,
          referralConversions: refInRange.length,
          referralPointsAwarded,
        },
        phase34: {
          summary: {
            digitalCardsIssued: store.digitalCards.length,
            totalPrepaidVnd: store.digitalCards.reduce((s, c) => s + Number(c.initial_balance_vnd || 0), 0),
            totalRemainingVnd: store.digitalCards
              .filter((c) => c.status === 'active')
              .reduce((s, c) => s + Number(c.remaining_balance_vnd || 0), 0),
            coffeeClaimsTotal: store.coffeeClaims.length,
            coffeeAddressSubmitted: store.coffeeClaims.filter((c) => c.status === 'address_submitted' || c.status === 'shipped').length,
            groupBoardsTotal: store.groupBoards.length,
            groupSignaturesTotal: store.groupSignatures.length,
            budgetGiftsTotal: store.budgetGifts.length,
            subscriptionGiftsTotal: store.subscriptionGifts.length,
            corporateOrdersTotal: store.corporateOrders.length,
            corporateRevenueVnd: store.corporateOrders.reduce((s, o) => s + Number(o.total_vnd || 0), 0),
            autoDispatchesTotal: store.autoDispatches.length,
            membersWithBirthdayCount: (state?.users || []).filter((usr: any) => Boolean(usr?.birthday)).length,
          },
          digitalCards: store.digitalCards.slice(0, 40),
          coffeeClaims: store.coffeeClaims.slice(0, 40),
          groupBoards: store.groupBoards.slice(0, 30).map((b) => ({
            ...b,
            signatures_count: store.groupSignatures.filter((s) => s.board_code === b.board_code).length,
          })),
          budgetGifts: store.budgetGifts.slice(0, 40),
          subscriptionGifts: store.subscriptionGifts.slice(0, 40),
          corporateOrders: store.corporateOrders.slice(0, 40),
          autoSchedules: store.autoSchedules,
          autoDispatches: store.autoDispatches.slice(0, 60),
          membersWithBirthdays: (state?.users || [])
            .filter((usr: any) => Boolean(usr?.birthday))
            .map((usr: any) => ({
              id: usr.id,
              full_name: usr.fullName,
              email: usr.email,
              phone: usr.phone,
              tier: usr.tier,
              birthday: usr.birthday,
            })),
        },
        quizDistribution: countBy(quizInRange, (q) => String(q.primary_personality_id || 'P01')).map(([personality_id, count]) => ({
          personality_id,
          count,
        })),
        vouchers: mergeAdminVouchers(),
        byOccasion: countBy(cardsInRange, (c) => String(c.occasionCode || 'just_because')).slice(0, 10).map(([occasion_code, count]) => ({
          occasion_code,
          count,
        })),
        byTemplate: countBy(cardsInRange, (c) => String(c.templateCode || 'black_gold')).slice(0, 10).map(([template_code, count]) => ({
          template_code,
          count,
        })),
        byPersonality: countBy(cardsInRange, (c) => String(c.personalityId || 'none')).map(([personality_id, count]) => ({
          personality_id,
          count,
        })),
        recentCards: store.cards.slice(0, 100).map((c) => ({
          gift_id: c.giftId,
          sender_user_id: c.senderUserId || null,
          sender_name: c.senderName,
          sender_identity_mode: c.senderIdentityMode || 'named',
          recipient_name: c.recipientName,
          occasion_code: c.occasionCode,
          template_code: c.templateCode,
          personality_id: c.personalityId,
          seal_code: c.sealCode,
          seal_finish: c.sealFinish || 'gold',
          card_title: c.cardTitle || '',
          message: c.message || '',
          signature: c.signature || '',
          gift_mode: c.giftMode,
          voucher_code: c.voucherCode,
          open_at: c.openAt || null,
          expires_at: c.expiresAt || null,
          max_views: Number(c.maxViews || 0),
          campaign_id: c.campaignId || null,
          referral_code: c.referralCode || null,
          hasPin: Boolean(c.pin),
          hasSecret: Boolean(c.secretMessage),
          hasMedia: Boolean(c.attachmentImageUrl || c.attachmentAudioUrl || c.attachmentVideoUrl),
          status: c.status,
          opened_count: c.openedCount,
          seal_broken_count: c.sealBrokenCount,
          claimed_at: c.claimedAt,
          created_at: c.createdAt,
        })),
        membersDirectory: (Array.isArray(state?.users) ? state.users : []).slice(0, 150).map((mu: any) => ({
          id: mu.id,
          full_name: mu.fullName || '',
          email: mu.email || '',
          phone: mu.phone || '',
          tier: mu.tier || 'Bronze',
        })),
        occasions: store.occasions,
        templates: store.templates,
        waxSeals: store.waxSeals,
        greetingLibrary: store.greetingLibrary,
        campaigns: store.campaigns,
        featureFlags: Object.entries(store.featureFlags).map(([flag_key, enabled]) => ({
          flag_key,
          enabled: enabled ? 1 : 0,
          description_vi: flag_key,
          description_en: flag_key,
        })),
        auditLogs: store.auditLogs,
        reports: store.reports,
      });
    }

    if (pathname === '/api/admin/gift/vouchers' && method === 'POST') {
      const code = String(body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!code) return jsonResponse({ error: 'Mã voucher không hợp lệ.' }, 400);
      const nextItem = {
        id: Date.now(),
        code,
        title_vi: String(body?.title_vi || code),
        title_en: String(body?.title_en || body?.title_vi || code),
        promo_type: 'gift_voucher',
        discount_type: String(body?.discount_type || 'percent'),
        discount_value: Number(body?.discount_value || 0),
        min_order_value: Number(body?.min_order_value || 0),
        usage_limit: Number(body?.usage_limit || 200),
        used_count: 0,
        start_date: body?.start_date || null,
        end_date: body?.end_date || null,
        active: 1,
      };
      const idx = store.vouchers.findIndex((v) => String(v.code).toUpperCase() === code);
      if (idx >= 0) store.vouchers[idx] = { ...store.vouchers[idx], ...nextItem };
      else store.vouchers.unshift(nextItem);
      store.auditLogs.unshift({ id: Date.now(), actor_email: u.email, module_code: 'G16', action: 'upsert_voucher', target_id: code, created_at: nowIso() });
      writeGiftStore(store);
      return jsonResponse({ ok: true, code }, 201);
    }

    const voucherPatchMatch = pathname.match(/^\/api\/admin\/gift\/vouchers\/([^/]+)$/);
    if (voucherPatchMatch && method === 'PATCH') {
      const code = decodeURIComponent(voucherPatchMatch[1]).toUpperCase();
      const active = body?.active ? 1 : 0;
      const existing = store.vouchers.find((v) => String(v.code).toUpperCase() === code);
      if (existing) {
        existing.active = active;
      } else {
        const snapMatch = (Array.isArray(snap?.tables?.promotions) ? snap.tables.promotions : []).find(
          (p: any) => String(p.code || '').toUpperCase() === code
        );
        if (snapMatch) {
          store.vouchers.unshift({ ...snapMatch, code, active });
        }
      }
      store.auditLogs.unshift({ id: Date.now(), actor_email: u.email, module_code: 'G16', action: 'toggle_voucher', target_id: code, created_at: nowIso() });
      writeGiftStore(store);
      return jsonResponse({ ok: true, code, active });
    }

    const flagMatch = pathname.match(/^\/api\/admin\/gift\/feature-flags\/([^/]+)$/);
    if (flagMatch && method === 'PATCH') {
      const key = flagMatch[1] as keyof GiftFeatureFlags;
      (store.featureFlags as any)[key] = Boolean(body?.enabled);
      store.auditLogs.unshift({ id: Date.now(), actor_email: u.email, module_code: 'G22', action: 'toggle_feature_flag', target_id: key, created_at: nowIso() });
      writeGiftStore(store);
      return jsonResponse({ ok: true, flag_key: key, enabled: Boolean(body?.enabled) });
    }

    const occMatch = pathname.match(/^\/api\/admin\/gift\/occasions(?:\/([^/]+))?$/);
    if (occMatch) {
      if (method === 'POST') {
        const code = String(body?.code || '').toLowerCase().replace(/[^a-z0-9_]/g, '_');
        store.occasions.push({ id: Date.now(), code, name_vi: body?.name_vi, name_en: body?.name_en || body?.name_vi, occasion_group: body?.occasion_group || 'celebration', default_template_code: 'black_gold', default_seal_code: 'roar_logo', sort_order: Number(body?.sort_order || 50), is_active: 1 });
        writeGiftStore(store);
        return jsonResponse({ ok: true, code }, 201);
      }
      if (method === 'PATCH' && occMatch[1]) {
        const item = store.occasions.find((o) => o.code === occMatch[1]);
        if (item && body?.is_active !== undefined) item.is_active = body.is_active ? 1 : 0;
        writeGiftStore(store);
        return jsonResponse({ ok: true });
      }
    }

    const tplMatch = pathname.match(/^\/api\/admin\/gift\/templates\/([^/]+)$/);
    if (tplMatch && method === 'PATCH') {
      const item = store.templates.find((t) => t.code === tplMatch[1]);
      if (item) {
        if (body?.is_active !== undefined) item.is_active = Boolean(body.is_active);
        if (body?.is_special !== undefined) item.is_special = Boolean(body.is_special);
      }
      writeGiftStore(store);
      return jsonResponse({ ok: true });
    }

    const sealMatch = pathname.match(/^\/api\/admin\/gift\/wax-seals\/([^/]+)$/);
    if (sealMatch && method === 'PATCH') {
      const item = store.waxSeals.find((s) => s.code === sealMatch[1]);
      if (item && body?.is_active !== undefined) item.is_active = body.is_active ? 1 : 0;
      writeGiftStore(store);
      return jsonResponse({ ok: true });
    }

    if (pathname === '/api/admin/gift/greetings' && method === 'POST') {
      store.greetingLibrary.unshift({ id: Date.now(), ...body, is_active: 1 });
      writeGiftStore(store);
      return jsonResponse({ ok: true }, 201);
    }

    const greetDelMatch = pathname.match(/^\/api\/admin\/gift\/greetings\/(\d+)$/);
    if (greetDelMatch && method === 'DELETE') {
      store.greetingLibrary = store.greetingLibrary.filter((g) => g.id !== Number(greetDelMatch[1]));
      writeGiftStore(store);
      return jsonResponse({ ok: true });
    }

    const campMatch = pathname.match(/^\/api\/admin\/gift\/campaigns(?:\/([^/]+))?$/);
    if (campMatch) {
      if (method === 'POST') {
        store.campaigns.unshift({ id: Date.now(), ...body, usage_count: 0, is_active: 1 });
        writeGiftStore(store);
        return jsonResponse({ ok: true }, 201);
      }
      if (method === 'PATCH' && campMatch[1]) {
        const c = store.campaigns.find((x) => x.campaign_code === campMatch[1]);
        if (c && body?.is_active !== undefined) c.is_active = body.is_active ? 1 : 0;
        writeGiftStore(store);
        return jsonResponse({ ok: true });
      }
      if (method === 'DELETE' && campMatch[1]) {
        const targetCode = decodeURIComponent(campMatch[1]);
        store.campaigns = store.campaigns.filter((x) => x.campaign_code !== targetCode);
        writeGiftStore(store);
        return jsonResponse({ ok: true });
      }
    }

    const modCardMatch = pathname.match(/^\/api\/admin\/gift\/cards\/([^/]+)$/);
    if (modCardMatch && method === 'PATCH') {
      const c = store.cards.find((x) => x.giftId === modCardMatch[1]);
      if (c) {
        if (body?.status && ['active', 'draft', 'revoked', 'archived'].includes(body.status)) c.status = body.status;
        if (typeof body?.senderName === 'string' && body.senderName.trim()) c.senderName = body.senderName.trim().slice(0, 80);
        if (typeof body?.recipientName === 'string' && body.recipientName.trim()) c.recipientName = body.recipientName.trim().slice(0, 80);
        if (typeof body?.cardTitle === 'string') c.cardTitle = body.cardTitle.trim().slice(0, 120);
        if (typeof body?.message === 'string' && body.message.trim().length >= 4) c.message = body.message.trim().slice(0, 1200);
        if (typeof body?.signature === 'string') c.signature = body.signature.trim().slice(0, 80);
        if (typeof body?.occasionCode === 'string' && body.occasionCode.trim()) c.occasionCode = body.occasionCode.trim();
        if (typeof body?.templateCode === 'string' && body.templateCode.trim()) c.templateCode = body.templateCode.trim();
        if (typeof body?.sealCode === 'string' && body.sealCode.trim()) c.sealCode = body.sealCode.trim();
        if (typeof body?.sealFinish === 'string' && body.sealFinish.trim()) c.sealFinish = body.sealFinish.trim();
        if (typeof body?.voucherCode === 'string') c.voucherCode = body.voucherCode.trim().toUpperCase().slice(0, 32);
        if (body?.targetOwnerUserId !== undefined) {
          c.senderUserId = Number(body.targetOwnerUserId) > 0 ? Number(body.targetOwnerUserId) : null;
        }
      }
      writeGiftStore(store);
      return jsonResponse({ ok: true, status: c?.status });
    }

    const adminDigitalCardMatch = pathname.match(/^\/api\/admin\/gift\/digital-cards\/([^/]+)$/);
    if (adminDigitalCardMatch && method === 'PATCH') {
      const code = decodeURIComponent(adminDigitalCardMatch[1]).toUpperCase();
      const card = store.digitalCards.find((x) => String(x.card_code).toUpperCase() === code);
      if (card && body?.status) card.status = body.status;
      writeGiftStore(store);
      return jsonResponse({ ok: true, status: card?.status });
    }

    const adminCoffeeClaimMatch = pathname.match(/^\/api\/admin\/gift\/coffee-claims\/([^/]+)$/);
    if (adminCoffeeClaimMatch && method === 'PATCH') {
      const code = decodeURIComponent(adminCoffeeClaimMatch[1]).toUpperCase();
      const claim = store.coffeeClaims.find((x) => String(x.claim_code).toUpperCase() === code);
      if (claim) {
        if (body?.status) claim.status = body.status;
        if (body?.tracking_code) claim.tracking_code = String(body.tracking_code);
      }
      writeGiftStore(store);
      return jsonResponse({ ok: true, status: claim?.status });
    }

    const adminBudgetMatch = pathname.match(/^\/api\/admin\/gift\/budget-gifts\/([^/]+)$/);
    if (adminBudgetMatch && method === 'PATCH') {
      const code = decodeURIComponent(adminBudgetMatch[1]).toUpperCase();
      const bg = store.budgetGifts.find((x) => String(x.budget_code).toUpperCase() === code);
      if (bg) {
        if (body?.status) bg.status = body.status;
        if (body?.tracking_code) bg.tracking_code = String(body.tracking_code);
      }
      writeGiftStore(store);
      return jsonResponse({ ok: true, status: bg?.status });
    }

    const adminSubMatch = pathname.match(/^\/api\/admin\/gift\/subscription-gifts\/([^/]+)$/);
    if (adminSubMatch && method === 'PATCH') {
      const code = decodeURIComponent(adminSubMatch[1]).toUpperCase();
      const sg = store.subscriptionGifts.find((x) => String(x.sub_code).toUpperCase() === code);
      if (sg) {
        if (body?.incrementCycle) {
          sg.cycles_delivered = Math.min(Number(sg.duration_months), Number(sg.cycles_delivered || 0) + 1);
          if (sg.cycles_delivered >= Number(sg.duration_months)) sg.status = 'completed';
          const nextD = new Date();
          nextD.setMonth(nextD.getMonth() + 1);
          sg.next_delivery_date = nextD.toISOString().slice(0, 10);
        } else if (body?.status) {
          sg.status = body.status;
        }
      }
      writeGiftStore(store);
      return jsonResponse({ ok: true, cycles_delivered: sg?.cycles_delivered, status: sg?.status });
    }

    const adminCorpOrderMatch = pathname.match(/^\/api\/admin\/gift\/corporate\/orders\/([^/]+)$/);
    if (adminCorpOrderMatch && method === 'PATCH') {
      const code = decodeURIComponent(adminCorpOrderMatch[1]).toUpperCase();
      const ord = store.corporateOrders.find((x) => String(x.order_code).toUpperCase() === code);
      if (ord && body?.status) ord.status = body.status;
      writeGiftStore(store);
      return jsonResponse({ ok: true, status: ord?.status });
    }

    if (pathname === '/api/admin/gift/auto-schedules' && method === 'POST') {
      const titleVi = String(body?.title_vi || '').trim();
      const messageVi = String(body?.message_vi || '').trim();
      if (!titleVi || !messageVi) return jsonResponse({ error: 'Vui lòng nhập tên sự kiện và lời chúc.' }, 400);
      const schedule_key = `custom_${Date.now().toString(36)}`;
      store.autoSchedules.push({
        id: Date.now(),
        schedule_key,
        event_type: 'custom_event',
        title_vi: titleVi,
        title_en: String(body?.title_en || titleVi).trim(),
        month: Math.max(1, Math.min(12, Number(body?.month || 1))),
        day: Math.max(1, Math.min(31, Number(body?.day || 1))),
        occasion_code: String(body?.occasion_code || 'just_because'),
        template_code: String(body?.template_code || 'black_gold'),
        seal_code: String(body?.seal_code || 'roar_logo'),
        voucher_code: String(body?.voucher_code || '').trim().toUpperCase(),
        message_vi: messageVi,
        message_en: String(body?.message_en || messageVi).trim(),
        enabled: true,
        total_sent: 0,
        last_run_year: null,
      });
      writeGiftStore(store);
      return jsonResponse({ ok: true, schedule_key }, 201);
    }

    if (pathname === '/api/admin/gift/auto-schedules/run' && method === 'POST') {
      const resSweep = runStaticAutoSweep(store, state, persistState, {
        forceScheduleKey: body?.scheduleKey ? String(body.scheduleKey) : undefined,
      });
      writeGiftStore(store);
      return jsonResponse({ ok: true, ...resSweep });
    }

    const adminAutoSchedMatch = pathname.match(/^\/api\/admin\/gift\/auto-schedules\/([^/]+)$/);
    if (adminAutoSchedMatch) {
      const key = decodeURIComponent(adminAutoSchedMatch[1]);
      if (method === 'PATCH') {
        const sc = store.autoSchedules.find((x) => x.schedule_key === key);
        if (sc) {
          if (body?.enabled !== undefined) sc.enabled = Boolean(body.enabled);
          if (body?.voucher_code !== undefined) sc.voucher_code = String(body.voucher_code).trim().toUpperCase();
          if (body?.message_vi !== undefined) sc.message_vi = String(body.message_vi).trim();
        }
        writeGiftStore(store);
        return jsonResponse({ ok: true, enabled: sc?.enabled });
      }
      if (method === 'DELETE') {
        store.autoSchedules = store.autoSchedules.filter((x) => !(x.schedule_key === key && x.event_type === 'custom_event'));
        writeGiftStore(store);
        return jsonResponse({ ok: true });
      }
    }
  }

  // ============================================================================
  // PUBLIC / MEMBER PHASE 5 ENDPOINTS (BUDGET, SUBSCRIPTION, CORPORATE, AUTO-SWEEP)
  // ============================================================================
  if (pathname === '/api/gift/budget-gifts/create' && method === 'POST') {
    const u = resolveTokenUser();
    const senderName = String(body?.senderName || u?.fullName || 'ROAR Friend').trim();
    const recipientName = String(body?.recipientName || '').trim();
    if (!recipientName) return jsonResponse({ error: 'Vui lòng nhập tên người nhận.' }, 400);
    const budgetVnd = Math.max(100_000, Math.min(20_000_000, Math.round(Number(body?.budgetVnd || 500_000))));
    const note = String(body?.note || `Tặng bạn ngân sách ${budgetVnd.toLocaleString('vi-VN')}₫ để tự chọn cà phê ROAR!`).trim();
    const budgetCode = `ROAR-BDG-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const giftId = randomGiftId();
    store.cards.unshift({
      giftId,
      senderUserId: u?.id || null,
      senderName,
      senderIdentityMode: 'visible',
      recipientName,
      occasionCode: 'just_because',
      templateCode: 'black_gold',
      sealCode: 'roar_logo',
      sealFinish: 'gold',
      cardTitle: `Ngân Sách Quà Tặng ${budgetVnd.toLocaleString('vi-VN')}₫`,
      message: `${note}\n\nMã tự chọn cà phê: ${budgetCode}`,
      signature: senderName,
      giftMode: 'budget_choice',
      budgetVnd,
      status: 'active',
      openedCount: 0,
      sealBrokenCount: 0,
      scratchCompletedCount: 0,
      createdAt: nowIso(),
    });
    const budgetGift = {
      id: Date.now(),
      budget_code: budgetCode,
      gift_id: giftId,
      sender_user_id: u?.id || null,
      sender_name: senderName,
      recipient_name: recipientName,
      budget_vnd: budgetVnd,
      note,
      status: 'pending_choice',
      selected_items: [],
      recipient_phone: '',
      recipient_address: '',
      grind_preference: 'phin',
      tracking_code: '',
      created_at: nowIso(),
    };
    store.budgetGifts.unshift(budgetGift);
    writeGiftStore(store);
    return jsonResponse({ ok: true, budgetGift, sharePath: `/gift/${giftId}?budget=${encodeURIComponent(budgetCode)}` }, 201);
  }

  const budgetGetMatch = pathname.match(/^\/api\/gift\/budget-gifts\/([^/]+)$/);
  if (budgetGetMatch && method === 'GET') {
    const code = decodeURIComponent(budgetGetMatch[1]).toUpperCase();
    const bg = store.budgetGifts.find((x) => String(x.budget_code).toUpperCase() === code);
    if (!bg) return jsonResponse({ error: 'Không tìm thấy mã quà tặng theo ngân sách.' }, 404);
    return jsonResponse({ ok: true, budgetGift: bg });
  }

  const budgetRedeemMatch = pathname.match(/^\/api\/gift\/budget-gifts\/([^/]+)\/redeem$/);
  if (budgetRedeemMatch && method === 'POST') {
    const code = decodeURIComponent(budgetRedeemMatch[1]).toUpperCase();
    const bg = store.budgetGifts.find((x) => String(x.budget_code).toUpperCase() === code);
    if (!bg) return jsonResponse({ error: 'Không tìm thấy mã quà tặng theo ngân sách.' }, 404);
    const items = Array.isArray(body?.items) ? body.items.slice(0, 12) : [];
    const recipientPhone = String(body?.recipientPhone || '').trim();
    const recipientAddress = String(body?.recipientAddress || '').trim();
    if (!items.length) return jsonResponse({ error: 'Vui lòng chọn ít nhất 1 sản phẩm cà phê.' }, 400);
    if (!recipientPhone || !recipientAddress) return jsonResponse({ error: 'Vui lòng nhập số điện thoại và địa chỉ.' }, 400);
    const totalSel = items.reduce((s: number, it: any) => s + Number(it.priceVnd || 0) * Number(it.qty || 1), 0);
    if (totalSel > Number(bg.budget_vnd)) {
      return jsonResponse({ error: `Tổng giỏ chọn vượt quá ngân sách ${Number(bg.budget_vnd).toLocaleString('vi-VN')}₫.` }, 400);
    }
    bg.status = 'selected';
    bg.selected_items = items;
    bg.recipient_phone = recipientPhone;
    bg.recipient_address = recipientAddress;
    bg.grind_preference = String(body?.grindPreference || 'phin');
    bg.selected_at = nowIso();
    writeGiftStore(store);
    return jsonResponse({ ok: true, budgetGift: bg });
  }

  if (pathname === '/api/gift/subscription-gifts/create' && method === 'POST') {
    const u = resolveTokenUser();
    const senderName = String(body?.senderName || u?.fullName || 'ROAR Member').trim();
    const recipientName = String(body?.recipientName || '').trim();
    if (!recipientName) return jsonResponse({ error: 'Vui lòng nhập tên người nhận.' }, 400);
    const durationMonths = [3, 6, 12].includes(Number(body?.durationMonths)) ? Number(body?.durationMonths) : 3;
    const bagSizeG = Number(body?.bagSizeG) === 500 ? 500 : 250;
    const roastStyle = String(body?.roastStyle || 'spirits_discovery');
    const unitPerMonth = bagSizeG === 500 ? 390_000 : 220_000;
    const subDiscount = durationMonths === 12 ? 0.85 : durationMonths === 6 ? 0.9 : 0.95;
    const totalPriceVnd = Math.round(unitPerMonth * durationMonths * subDiscount);
    const note = String(body?.note || `Tặng bạn gói Cà Phê Rang Mới Định Kỳ ${durationMonths} tháng!`).trim();
    const subCode = `ROAR-SUB-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const giftId = randomGiftId();
    store.cards.unshift({
      giftId,
      senderUserId: u?.id || null,
      senderName,
      senderIdentityMode: 'visible',
      recipientName,
      occasionCode: 'just_because',
      templateCode: 'forest_green',
      sealCode: 'coffee_bean',
      sealFinish: 'gold',
      cardTitle: `Quà Tặng Cà Phê Định Kỳ ${durationMonths} Tháng (${bagSizeG}g/tháng)`,
      message: `${note}\n\nMã kích hoạt định kỳ: ${subCode}`,
      signature: senderName,
      giftMode: 'subscription',
      budgetVnd: totalPriceVnd,
      status: 'active',
      openedCount: 0,
      sealBrokenCount: 0,
      scratchCompletedCount: 0,
      createdAt: nowIso(),
    });
    const subscriptionGift = {
      id: Date.now(),
      sub_code: subCode,
      gift_id: giftId,
      sender_user_id: u?.id || null,
      sender_name: senderName,
      recipient_name: recipientName,
      duration_months: durationMonths,
      bag_size_g: bagSizeG,
      roast_style: roastStyle,
      grind_preference: 'phin',
      delivery_day: 10,
      total_price_vnd: totalPriceVnd,
      note,
      status: 'pending_activation',
      cycles_delivered: 0,
      recipient_phone: '',
      recipient_address: '',
      created_at: nowIso(),
    };
    store.subscriptionGifts.unshift(subscriptionGift);
    writeGiftStore(store);
    return jsonResponse({ ok: true, subscriptionGift, sharePath: `/gift/${giftId}?subgift=${encodeURIComponent(subCode)}` }, 201);
  }

  const subGetMatch = pathname.match(/^\/api\/gift\/subscription-gifts\/([^/]+)$/);
  if (subGetMatch && method === 'GET') {
    const code = decodeURIComponent(subGetMatch[1]).toUpperCase();
    const sg = store.subscriptionGifts.find((x) => String(x.sub_code).toUpperCase() === code);
    if (!sg) return jsonResponse({ error: 'Không tìm thấy mã gói định kỳ.' }, 404);
    return jsonResponse({ ok: true, subscriptionGift: sg });
  }

  const subActMatch = pathname.match(/^\/api\/gift\/subscription-gifts\/([^/]+)\/activate$/);
  if (subActMatch && method === 'POST') {
    const code = decodeURIComponent(subActMatch[1]).toUpperCase();
    const sg = store.subscriptionGifts.find((x) => String(x.sub_code).toUpperCase() === code);
    if (!sg) return jsonResponse({ error: 'Không tìm thấy mã gói định kỳ.' }, 404);
    const recipientPhone = String(body?.recipientPhone || '').trim();
    const recipientAddress = String(body?.recipientAddress || '').trim();
    if (!recipientPhone || !recipientAddress) return jsonResponse({ error: 'Vui lòng nhập số điện thoại và địa chỉ.' }, 400);
    sg.status = 'active';
    sg.roast_style = String(body?.roastStyle || sg.roast_style);
    sg.grind_preference = String(body?.grindPreference || 'phin');
    sg.delivery_day = Math.max(1, Math.min(28, Number(body?.deliveryDay || 10)));
    sg.recipient_phone = recipientPhone;
    sg.recipient_address = recipientAddress;
    sg.activated_at = sg.activated_at || nowIso();
    const nextD = new Date();
    nextD.setDate(nextD.getDate() + 3);
    sg.next_delivery_date = nextD.toISOString().slice(0, 10);
    writeGiftStore(store);
    return jsonResponse({ ok: true, subscriptionGift: sg });
  }

  if (pathname === '/api/gift/corporate/orders' && method === 'POST') {
    const companyName = String(body?.companyName || '').trim();
    const contactName = String(body?.contactName || '').trim();
    const contactPhone = String(body?.contactPhone || '').trim();
    if (!companyName || !contactName || !contactPhone) {
      return jsonResponse({ error: 'Vui lòng nhập tên doanh nghiệp, người liên hệ và số điện thoại.' }, 400);
    }
    const tierSpec = CORPORATE_BOX_TIERS.find((x) => x.id === body?.boxTier) || CORPORATE_BOX_TIERS[0];
    const quantity = Math.max(10, Math.min(5000, Math.round(Number(body?.quantity || 20))));
    const discountPct = getCorporateVolumeDiscountPct(quantity);
    const subtotalVnd = Math.round(tierSpec.unitPriceVnd * quantity * (1 - discountPct / 100));
    const vatVnd = Math.round(subtotalVnd * 0.08);
    const totalVnd = subtotalVnd + vatVnd;
    const order = {
      id: Date.now(),
      order_code: `ROAR-B2B-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      company_name: companyName,
      tax_code: String(body?.taxCode || '').trim(),
      contact_name: contactName,
      contact_email: String(body?.contactEmail || '').trim(),
      contact_phone: contactPhone,
      box_tier: tierSpec.id,
      quantity,
      unit_price_vnd: tierSpec.unitPriceVnd,
      discount_pct: discountPct,
      subtotal_vnd: subtotalVnd,
      vat_vnd: vatVnd,
      total_vnd: totalVnd,
      delivery_mode: body?.deliveryMode === 'multi_address' ? 'multi_address' : 'single_office',
      seal_monogram: String(body?.sealMonogram || '').trim().toUpperCase().slice(0, 12),
      notes: String(body?.notes || '').trim(),
      status: 'pending_review',
      created_at: nowIso(),
    };
    store.corporateOrders.unshift(order);
    writeGiftStore(store);
    return jsonResponse({ ok: true, order }, 201);
  }

  if (pathname === '/api/gift/auto/check-me' && method === 'POST') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const sweep = runStaticAutoSweep(store, state, persistState, { targetUserId: u.id });
    writeGiftStore(store);
    const received = store.autoDispatches.filter((d) => Number(d.user_id) === Number(u.id)).slice(0, 30);
    return jsonResponse({ ok: true, newlySent: sweep.createdCount, received });
  }

  if (pathname === '/api/gift/auto/my-received' && method === 'GET') {
    const u = resolveTokenUser();
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const received = store.autoDispatches.filter((d) => Number(d.user_id) === Number(u.id)).slice(0, 30);
    return jsonResponse({ ok: true, received });
  }

  return null;
}

function runStaticAutoSweep(
  store: StaticGiftStore,
  state: any,
  writeState: (s: any) => void,
  options?: { targetUserId?: number; forceScheduleKey?: string }
): { createdCount: number; dispatches: Array<{ scheduleKey: string; recipientName: string; giftId: string; titleVi: string }> } {
  const vnMs = Date.now() + 7 * 3600_000;
  const d = new Date(vnMs);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const mmdd = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const allUsers: any[] = Array.isArray(state?.users) ? state.users : [];
  const users = options?.targetUserId
    ? allUsers.filter((u) => Number(u.id) === Number(options.targetUserId))
    : allUsers;

  const created: Array<{ scheduleKey: string; recipientName: string; giftId: string; titleVi: string }> = [];
  let notifAdded = false;

  for (const sched of store.autoSchedules) {
    const isForced = Boolean(options?.forceScheduleKey && options.forceScheduleKey === sched.schedule_key);
    if (!sched.enabled && !isForced) continue;

    for (const u of users) {
      if (sched.event_type === 'birthday') {
        const bday = String(u.birthday || '').trim();
        const bdayMmDd = bday.length >= 10 ? bday.slice(5, 10) : '';
        if (!bdayMmDd || (!isForced && bdayMmDd !== mmdd)) continue;
      } else {
        const isToday = Number(sched.month) === month && Number(sched.day) === day;
        if (!isToday && !isForced) continue;
      }

      const already = store.autoDispatches.some(
        (x) => x.schedule_key === sched.schedule_key && Number(x.user_id) === Number(u.id) && Number(x.trigger_year) === year
      );
      if (already) continue;

      const giftId = randomGiftId();
      const voucherCode = String(sched.voucher_code || '').trim().toUpperCase();
      store.cards.unshift({
        giftId,
        senderUserId: null,
        senderName: 'ROAR COFFEE®',
        senderIdentityMode: 'visible',
        recipientName: u.fullName || 'Quý khách ROAR',
        occasionCode: sched.occasion_code || 'birthday',
        templateCode: sched.template_code || 'black_gold',
        sealCode: sched.seal_code || 'roar_logo',
        sealFinish: 'gold',
        cardTitle: sched.event_type === 'birthday' ? `Chúc Mừng Sinh Nhật ${u.fullName || ''}!`.trim() : sched.title_vi,
        message: sched.message_vi,
        signature: 'Đội ngũ ROAR COFFEE®',
        giftMode: voucherCode ? 'promo_voucher' : 'card_only',
        voucherCode,
        campaignId: `AUTO-${sched.schedule_key}-${year}`,
        status: 'active',
        openedCount: 0,
        sealBrokenCount: 0,
        scratchCompletedCount: 0,
        createdAt: nowIso(),
      });
      store.autoDispatches.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        schedule_key: sched.schedule_key,
        event_type: sched.event_type,
        user_id: u.id,
        recipient_name: u.fullName || 'ROAR Member',
        recipient_email: u.email || '',
        gift_id: giftId,
        trigger_year: year,
        title_vi: sched.title_vi,
        created_at: nowIso(),
      });
      sched.total_sent = Number(sched.total_sent || 0) + 1;
      sched.last_run_year = year;
      if (state) {
        state.userNotifications = state.userNotifications || [];
        state.userNotifications.unshift({
          id: Date.now() + Math.floor(Math.random() * 1000),
          user_id: u.id,
          title_vi: sched.event_type === 'birthday' ? `🎂 Chúc Mừng Sinh Nhật ${u.fullName}! ROAR tặng Thiệp Sáp Vàng` : `✨ ${sched.title_vi} — Thiệp Sáp Vàng ROAR`,
          title_en: sched.event_type === 'birthday' ? `🎂 Happy Birthday ${u.fullName}!` : `✨ ${sched.title_en}`,
          message_vi: `Chạm để bóc dấu sáp vàng và nhận lời chúc${voucherCode ? ` cùng mã ${voucherCode}` : ''} từ ROAR COFFEE®!`,
          message_en: `Tap to unseal your personalized ROAR card${voucherCode ? ` with code ${voucherCode}` : ''}!`,
          notif_type: 'gift',
          link_url: `/gift/${giftId}`,
          is_read: 0,
          created_at: nowIso(),
        });
        notifAdded = true;
      }
      created.push({ scheduleKey: sched.schedule_key, recipientName: u.fullName || 'ROAR Member', giftId, titleVi: sched.title_vi });
    }
  }

  if (notifAdded && state) writeState(state);
  return { createdCount: created.length, dispatches: created };
}
