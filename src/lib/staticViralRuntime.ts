import {
  GROUP_SLASH_PRODUCTS,
  MASCOT_CARDS,
  REFERRAL_MILESTONE_TIERS,
  WEEKLY_FEATURED_GAMES,
  WEEKLY_TOURNAMENT_MILESTONES,
  WEEKLY_TOURNAMENT_PRIZES,
  getCurrentVietnamWeekWindow,
  pickWeightedMascotCard,
} from './viralEngagementCatalog';
import type { PointsLedgerSource } from './referralEcosystem';

const VIRAL_STORAGE_KEY = 'roar_viral_engagement_static_v1';

interface ViralStore {
  shareBonuses: Array<{ userId: number; date: string; gameKey: string; channel: string }>;
  tournamentScores: Record<
    string,
    Record<number, { userId: number; displayName: string; totalScore: number; bestGameKey: string; gamesPlayed: number }>
  >;
  tournamentClaims: Array<{ weekKey: string; userId: number; milestonePts: number; voucherCode: string }>;
  mascotInventory: Record<number, Record<string, number>>;
  blindboxDailyOpens: Record<string, number>;
  mascotGifts: Array<{
    token: string;
    senderUserId: number;
    senderName: string;
    cardId: string;
    claimedByUserId?: number;
    createdAt: string;
  }>;
  mascotSetRedemptions: Record<number, number>;
  squads: Array<{
    id: number;
    code: string;
    name: string;
    leaderUserId: number;
    streakDays: number;
    lastStreakDate: string;
    members: Array<{
      userId: number;
      displayName: string;
      lastCheckinDate: string;
      lastChestClaimedStreak: number;
    }>;
  }>;
  slashSessions: Array<{
    code: string;
    ownerUserId: number;
    ownerName: string;
    productSlug: string;
    productNameVi: string;
    productNameEn: string;
    imageKey: string;
    basePriceVnd: number;
    maxDiscountVnd: number;
    currentDiscountVnd: number;
    minOrderVnd: number;
    status: 'active' | 'locked';
    voucherCode: string;
    expiresAt: string;
    helpers: Array<{ key: string; name: string; amountVnd: number; createdAt: string }>;
  }>;
  referralMilestoneClaims: Array<{
    userId: number;
    target: number;
    voucherCode: string;
    pointsAwarded: number;
    createdAt: string;
  }>;
}

function loadViralStore(): ViralStore {
  const empty: ViralStore = {
    shareBonuses: [],
    tournamentScores: {},
    tournamentClaims: [],
    mascotInventory: {},
    blindboxDailyOpens: {},
    mascotGifts: [],
    mascotSetRedemptions: {},
    squads: [],
    slashSessions: [],
    referralMilestoneClaims: [],
  };
  try {
    const raw = localStorage.getItem(VIRAL_STORAGE_KEY);
    if (!raw) return empty;
    return { ...empty, ...JSON.parse(raw) };
  } catch {
    return empty;
  }
}

function saveViralStore(store: ViralStore) {
  try {
    localStorage.setItem(VIRAL_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

function makeCode(prefix: string, len = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}-${out}`;
}

function maskName(name?: string): string {
  const clean = String(name || '').trim();
  if (!clean) return 'ROAR Member';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return `${parts[0].slice(0, 6)}***`;
  return `${parts[0]} ${parts[parts.length - 1][0]}***`;
}

export function getStaticDailyShareBonusCount(userId: number, today: string): number {
  const store = loadViralStore();
  return store.shareBonuses.filter((b) => b.userId === userId && b.date === today).length;
}

export function recordStaticWeeklyTournamentScore(
  userId: number,
  fullName: string,
  gameKey: string,
  rawScore: number
) {
  const store = loadViralStore();
  const { weekKey } = getCurrentVietnamWeekWindow();
  if (!store.tournamentScores[weekKey]) store.tournamentScores[weekKey] = {};
  const featured = WEEKLY_FEATURED_GAMES.find((g) => g.gameKey === gameKey);
  const pts = Math.round(Math.max(40, Math.min(2500, rawScore || 100)) * (featured ? featured.bonusMultiplier : 1));
  const prev = store.tournamentScores[weekKey][userId];
  store.tournamentScores[weekKey][userId] = {
    userId,
    displayName: maskName(fullName),
    totalScore: (prev?.totalScore || 0) + pts,
    bestGameKey: gameKey,
    gamesPlayed: (prev?.gamesPlayed || 0) + 1,
  };
  saveViralStore(store);
}

export interface StaticViralDeps {
  pathname: string;
  method: string;
  searchParams: URLSearchParams;
  body: Record<string, any>;
  me: any | null;
  state: any;
  writeState: (state: any) => void;
  jsonResponse: (data: any, status?: number) => Response;
  appendPointsLedger: (
    state: any,
    user: any,
    entry: {
      source: PointsLedgerSource;
      entry_type: 'earn' | 'redeem' | 'adjust' | 'expire';
      points: number;
      description_vi: string;
      description_en: string;
    }
  ) => unknown;
  pushMemberNotification: (
    state: any,
    userId: number,
    payload: {
      title_vi: string;
      title_en: string;
      message_vi: string;
      message_en: string;
      category: string;
      link_url: string;
    }
  ) => void;
}

export function handleStaticViralRequest(deps: StaticViralDeps): Response | null {
  const {
    pathname,
    method,
    searchParams,
    body,
    me,
    state,
    writeState,
    jsonResponse,
    appendPointsLedger,
    pushMemberNotification,
  } = deps;

  if (!pathname.startsWith('/api/viral/') && pathname !== '/api/games/share-bonus') {
    return null;
  }

  const store = loadViralStore();
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const endDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const addPromo = (opts: {
    code: string;
    titleVi: string;
    titleEn: string;
    discountType: 'fixed' | 'free_shipping' | 'percent';
    discountValue: number;
    minOrderValue: number;
  }) => {
    if (!Array.isArray(state.generatedPromos)) state.generatedPromos = [];
    state.generatedPromos.unshift({
      id: Date.now() + Math.floor(Math.random() * 1000),
      code: opts.code,
      title_vi: opts.titleVi,
      title_en: opts.titleEn,
      discount_type: opts.discountType,
      discount_value: opts.discountValue,
      max_discount: opts.discountType === 'fixed' ? opts.discountValue : 0,
      min_order_value: opts.minOrderValue,
      start_date: today,
      end_date: endDate,
      usage_limit: 1,
      used_count: 0,
      active: 1,
    });
  };

  // 1. Share-to-Unlock Extra Play
  if (pathname === '/api/games/share-bonus' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập để nhận thưởng chia sẻ.' }, 401);
    const used = store.shareBonuses.filter((b) => b.userId === me.id && b.date === today).length;
    if (used >= 2) {
      return jsonResponse({ error: 'Bạn đã nhận tối đa +2 lượt chơi thưởng chia sẻ hôm nay rồi!' }, 400);
    }
    store.shareBonuses.push({
      userId: me.id,
      date: today,
      gameKey: String(body.gameKey || 'roartienlen'),
      channel: String(body.channel || 'copy'),
    });
    saveViralStore(store);
    pushMemberNotification(state, me.id, {
      title_vi: `Mở khóa +1 lượt chơi miễn phí (${used + 1}/2 hôm nay)!`,
      title_en: `Unlocked +1 Free Play (${used + 1}/2 today)!`,
      message_vi: 'Cảm ơn bạn đã chia sẻ ROAR Game Hub. Toàn bộ 59 trò chơi đã được cộng thêm +1 lượt miễn phí!',
      message_en: 'Thanks for sharing ROAR Game Hub! +1 extra free play is active across all 59 games.',
      category: 'event',
      link_url: '/play',
    });
    writeState(state);
    return jsonResponse({ ok: true, usedToday: used + 1, shareBonusToday: used + 1, remainingSharesToday: Math.max(0, 1 - used) });
  }

  // 2. Weekly Tournament
  if (pathname === '/api/viral/tournament' && method === 'GET') {
    const win = getCurrentVietnamWeekWindow();
    const map = store.tournamentScores[win.weekKey] || {};
    const sorted = Object.values(map).sort((a, b) => b.totalScore - a.totalScore);
    const myEntry = me ? map[me.id] : null;
    const myRank = myEntry ? sorted.findIndex((x) => x.userId === me.id) + 1 : null;
    const claimedMilestones = me
      ? store.tournamentClaims.filter((c) => c.weekKey === win.weekKey && c.userId === me.id).map((c) => c.milestonePts)
      : [];
    return jsonResponse({
      weekKey: win.weekKey,
      endsAtIso: win.endsAtIso,
      remainingMs: win.remainingMs,
      featuredGames: WEEKLY_FEATURED_GAMES,
      prizes: WEEKLY_TOURNAMENT_PRIZES,
      milestones: WEEKLY_TOURNAMENT_MILESTONES,
      leaderboard: sorted.slice(0, 10).map((r, i) => ({
        rank: i + 1,
        displayName: r.displayName,
        totalScore: r.totalScore,
        bestGameKey: r.bestGameKey,
        gamesPlayed: r.gamesPlayed,
        isMe: Boolean(me && r.userId === me.id),
      })),
      myScore: myEntry?.totalScore || 0,
      myGamesPlayed: myEntry?.gamesPlayed || 0,
      myRank,
      claimedMilestones,
      totalParticipants: sorted.length,
    });
  }

  if (pathname === '/api/viral/tournament/milestone' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const ptsTarget = Number(body.milestonePts || 0);
    const spec = WEEKLY_TOURNAMENT_MILESTONES.find((m) => m.pts === ptsTarget);
    if (!spec) return jsonResponse({ error: 'Mốc thưởng không hợp lệ.' }, 400);
    const win = getCurrentVietnamWeekWindow();
    const myScore = store.tournamentScores[win.weekKey]?.[me.id]?.totalScore || 0;
    if (myScore < spec.pts) {
      return jsonResponse({ error: `Cần ${spec.pts} điểm tuần để nhận mốc này.` }, 400);
    }
    if (store.tournamentClaims.some((c) => c.weekKey === win.weekKey && c.userId === me.id && c.milestonePts === spec.pts)) {
      return jsonResponse({ error: 'Bạn đã nhận mốc này trong tuần rồi.' }, 400);
    }
    let voucherCode = '';
    if (spec.rewardType === 'points') {
      me.points = (me.points ?? 0) + spec.rewardValue;
      appendPointsLedger(state, me, {
        source: 'game_reward',
        entry_type: 'earn',
        points: spec.rewardValue,
        description_vi: `Thưởng Giải Đấu Tuần ${win.weekKey}: ${spec.labelVi}`,
        description_en: `Weekly Tournament ${win.weekKey}: ${spec.labelEn}`,
      });
    } else {
      voucherCode = makeCode('ROAR-TOUR', 6);
      addPromo({
        code: voucherCode,
        titleVi: `[Giải Đấu Tuần] ${spec.labelVi}`,
        titleEn: `[Weekly Tournament] ${spec.labelEn}`,
        discountType: spec.rewardType === 'free_shipping' ? 'free_shipping' : 'fixed',
        discountValue: spec.rewardValue,
        minOrderValue: spec.minOrderVnd,
      });
    }
    store.tournamentClaims.push({ weekKey: win.weekKey, userId: me.id, milestonePts: spec.pts, voucherCode });
    saveViralStore(store);
    pushMemberNotification(state, me.id, {
      title_vi: `Nhận quà Giải Đấu Tuần: ${spec.labelVi}!`,
      title_en: `Weekly Tournament Reward: ${spec.labelEn}!`,
      message_vi: voucherCode ? `Mã ${voucherCode} đã sẵn sàng tại Thanh toán.` : `Đã cộng +${spec.rewardValue} điểm ROAR.`,
      message_en: voucherCode ? `Code ${voucherCode} ready at Checkout.` : `+${spec.rewardValue} ROAR pts credited.`,
      category: 'promo',
      link_url: voucherCode ? '/checkout' : '/account?tab=rewards',
    });
    writeState(state);
    return jsonResponse({ ok: true, voucherCode, reward: spec, points: { available: me.points ?? 0, pending: 0, redeemed: 0 } });
  }

  // 3. Blind-Box 8 Mascots
  if (pathname === '/api/viral/blindbox' && method === 'GET') {
    const giftToken = String(searchParams.get('giftToken') || '').trim().toUpperCase();
    const inv = me ? store.mascotInventory[me.id] || {} : {};
    const freeKey = me ? `${me.id}:${today}` : '';
    const freeOpenAvailable = me ? !store.blindboxDailyOpens[freeKey] : true;
    const outgoingGifts = me
      ? store.mascotGifts.filter((g) => g.senderUserId === me.id).slice(0, 10)
      : [];
    let incomingGift: any = null;
    if (giftToken) {
      const g = store.mascotGifts.find((x) => x.token === giftToken && !x.claimedByUserId);
      if (g) {
        incomingGift = {
          token: g.token,
          senderName: g.senderName,
          cardId: g.cardId,
          card: MASCOT_CARDS.find((c) => c.id === g.cardId) || null,
          isSelf: Boolean(me && g.senderUserId === me.id),
        };
      }
    }
    return jsonResponse({
      cards: MASCOT_CARDS,
      inventory: inv,
      freeOpenAvailable,
      extraPackCostPts: 35,
      userPoints: me?.points ?? 0,
      outgoingGifts,
      completedSets: me ? store.mascotSetRedemptions[me.id] || 0 : 0,
      incomingGift,
    });
  }

  if (pathname === '/api/viral/blindbox/open' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập để mở Hộp Mù.' }, 401);
    const freeKey = `${me.id}:${today}`;
    const hasFree = !store.blindboxDailyOpens[freeKey];
    let source = 'free_daily';
    if (!hasFree) {
      if (!body.usePoints) {
        return jsonResponse({ error: 'Hết hộp miễn phí hôm nay. Dùng 35 điểm ROAR để mở thêm!' }, 400);
      }
      if ((me.points ?? 0) < 35) {
        return jsonResponse({ error: `Cần 35 điểm ROAR để mở thêm (bạn có ${me.points ?? 0} điểm).` }, 400);
      }
      me.points = (me.points ?? 0) - 35;
      source = 'points_pack';
      appendPointsLedger(state, me, {
        source: 'game_spend',
        entry_type: 'redeem',
        points: -35,
        description_vi: 'Đổi 35 điểm mở Hộp Mù 8 Linh Vật ROAR',
        description_en: 'Spent 35 pts to open Mascot Blind-Box',
      });
    } else {
      store.blindboxDailyOpens[freeKey] = 1;
    }
    const card = pickWeightedMascotCard();
    if (!store.mascotInventory[me.id]) store.mascotInventory[me.id] = {};
    const prevQty = store.mascotInventory[me.id][card.id] || 0;
    store.mascotInventory[me.id][card.id] = prevQty + 1;
    saveViralStore(store);
    if (card.rarity !== 'common') {
      pushMemberNotification(state, me.id, {
        title_vi: `Mở trúng thẻ ${card.rarity === 'legendary' ? 'HUYỀN THOẠI' : 'HIẾM'}: ${card.nameVi}!`,
        title_en: `Pulled ${card.rarity.toUpperCase()} Card: ${card.nameEn}!`,
        message_vi: `Thẻ ${card.nameVi} đã được lưu vào Bộ Sưu Tập 8 Linh Vật ROAR.`,
        message_en: `${card.nameEn} added to your 8 Mascots Album.`,
        category: 'event',
        link_url: '/bo-suu-tap-linh-vat',
      });
    }
    writeState(state);
    return jsonResponse({ ok: true, card, isNewCard: prevQty === 0, source, points: { available: me.points ?? 0, pending: 0, redeemed: 0 } });
  }

  if (pathname === '/api/viral/blindbox/gift' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const cardId = String(body.cardId || '');
    const card = MASCOT_CARDS.find((c) => c.id === cardId);
    if (!card) return jsonResponse({ error: 'Thẻ không hợp lệ.' }, 400);
    const qty = store.mascotInventory[me.id]?.[cardId] || 0;
    if (qty < 2) return jsonResponse({ error: 'Cần tối thiểu 2 bản thẻ này mới có thể tặng thẻ dư.' }, 400);
    store.mascotInventory[me.id][cardId] = qty - 1;
    const token = makeCode('CARD', 7);
    store.mascotGifts.unshift({
      token,
      senderUserId: me.id,
      senderName: me.fullName || 'Thành viên ROAR',
      cardId,
      createdAt: new Date().toISOString(),
    });
    saveViralStore(store);
    return jsonResponse({ ok: true, token, card });
  }

  if (pathname === '/api/viral/blindbox/claim-gift' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập để nhận thẻ.' }, 401);
    const token = String(body.token || '').trim().toUpperCase();
    const g = store.mascotGifts.find((x) => x.token === token);
    if (!g) return jsonResponse({ error: 'Link tặng thẻ không tồn tại.' }, 404);
    if (g.claimedByUserId) return jsonResponse({ error: 'Thẻ này đã có người nhận rồi.' }, 400);
    if (g.senderUserId === me.id) return jsonResponse({ error: 'Không thể tự nhận thẻ của chính mình.' }, 400);
    g.claimedByUserId = me.id;
    if (!store.mascotInventory[me.id]) store.mascotInventory[me.id] = {};
    store.mascotInventory[me.id][g.cardId] = (store.mascotInventory[me.id][g.cardId] || 0) + 1;
    saveViralStore(store);
    const card = MASCOT_CARDS.find((c) => c.id === g.cardId);
    return jsonResponse({ ok: true, card, senderName: g.senderName });
  }

  if (pathname === '/api/viral/blindbox/redeem-set' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const inv = store.mascotInventory[me.id] || {};
    for (const c of MASCOT_CARDS) {
      if ((inv[c.id] || 0) < 1) {
        return jsonResponse({ error: `Cần thu thập đủ trọn bộ 8 Linh Vật (thiếu ${c.nameVi}).` }, 400);
      }
    }
    for (const c of MASCOT_CARDS) inv[c.id] -= 1;
    store.mascotSetRedemptions[me.id] = (store.mascotSetRedemptions[me.id] || 0) + 1;
    saveViralStore(store);

    const voucherCode = makeCode('ROAR-SET8', 6);
    addPromo({
      code: voucherCode,
      titleVi: '[Bộ 8 Linh Vật] Voucher 150.000₫',
      titleEn: '[8 Mascots Set] 150,000₫ Voucher',
      discountType: 'fixed',
      discountValue: 150000,
      minOrderValue: 180000,
    });
    me.points = (me.points ?? 0) + 200;
    appendPointsLedger(state, me, {
      source: 'game_reward',
      entry_type: 'earn',
      points: 200,
      description_vi: 'Hoàn thành Bộ Sưu Tập 8 Linh Vật ROAR (+200 điểm)',
      description_en: 'Completed 8 ROAR Mascots Set (+200 pts)',
    });
    pushMemberNotification(state, me.id, {
      title_vi: 'Đổi thành công Bộ 8 Linh Vật: Voucher 150K + 200đ!',
      title_en: 'Redeemed 8 Mascots Set: 150K Voucher + 200 pts!',
      message_vi: `Mã ${voucherCode} (-150.000₫) & +200 điểm đã lưu vào tài khoản.`,
      message_en: `Code ${voucherCode} (-150,000₫) & +200 pts saved to your account.`,
      category: 'promo',
      link_url: '/checkout',
    });
    writeState(state);
    return jsonResponse({ ok: true, voucherCode, pointsAwarded: 200, points: { available: me.points ?? 0, pending: 0, redeemed: 0 } });
  }

  // 4. Squad Streak
  const formatSquad = (sq: ViralStore['squads'][number] | undefined) => {
    if (!sq) return null;
    const meRow = me ? sq.members.find((m) => m.userId === me.id) : null;
    const milestone = Math.floor(sq.streakDays / 7) * 7;
    return {
      id: sq.id,
      code: sq.code,
      name: sq.name,
      streakDays: sq.streakDays,
      cycleProgress: sq.streakDays % 7 === 0 && sq.streakDays > 0 ? 7 : sq.streakDays % 7,
      checkedInTodayCount: sq.members.filter((m) => m.lastCheckinDate === today).length,
      maxMembers: 5,
      myCheckedInToday: meRow ? meRow.lastCheckinDate === today : false,
      chestAvailable: Boolean(meRow && milestone >= 7 && meRow.lastChestClaimedStreak < milestone),
      members: sq.members.map((m) => ({
        userId: m.userId,
        displayName: m.displayName,
        isLeader: m.userId === sq.leaderUserId,
        checkedInToday: m.lastCheckinDate === today,
      })),
    };
  };

  if (pathname === '/api/viral/squad' && method === 'GET') {
    const code = String(searchParams.get('code') || '').trim().toUpperCase();
    const mySq = me ? store.squads.find((s) => s.members.some((m) => m.userId === me.id)) : undefined;
    const invSq = code ? store.squads.find((s) => s.code === code) : undefined;
    return jsonResponse({ mySquad: formatSquad(mySq), invitedSquad: formatSquad(invSq) });
  }

  if (pathname === '/api/viral/squad/create' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    if (store.squads.some((s) => s.members.some((m) => m.userId === me.id))) {
      return jsonResponse({ error: 'Bạn đã ở trong một Tổ Đội rồi!' }, 400);
    }
    const sq = {
      id: Date.now(),
      code: makeCode('SQ', 5),
      name: String(body.name || '').trim().slice(0, 42) || 'Đội Cà Phê Sáng ROAR',
      leaderUserId: me.id,
      streakDays: 0,
      lastStreakDate: '',
      members: [{ userId: me.id, displayName: me.fullName || 'Đội trưởng', lastCheckinDate: '', lastChestClaimedStreak: 0 }],
    };
    store.squads.unshift(sq);
    saveViralStore(store);
    return jsonResponse({ ok: true, squad: formatSquad(sq) });
  }

  if (pathname === '/api/viral/squad/join' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const code = String(body.code || '').trim().toUpperCase();
    const sq = store.squads.find((s) => s.code === code);
    if (!sq) return jsonResponse({ error: 'Không tìm thấy mã Tổ Đội.' }, 404);
    if (sq.members.length >= 5) return jsonResponse({ error: 'Tổ đội đã đủ 5/5 thành viên.' }, 400);
    if (!sq.members.some((m) => m.userId === me.id)) {
      sq.members.push({ userId: me.id, displayName: me.fullName || 'Thành viên', lastCheckinDate: '', lastChestClaimedStreak: 0 });
      saveViralStore(store);
    }
    return jsonResponse({ ok: true, squad: formatSquad(sq) });
  }

  if (pathname === '/api/viral/squad/checkin' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const sq = store.squads.find((s) => s.members.some((m) => m.userId === me.id));
    if (!sq) return jsonResponse({ error: 'Bạn chưa tham gia Tổ Đội nào.' }, 400);
    const mem = sq.members.find((m) => m.userId === me.id)!;
    if (mem.lastCheckinDate === today) return jsonResponse({ error: 'Hôm nay bạn đã điểm danh tổ đội rồi!' }, 400);
    mem.lastCheckinDate = today;
    if (sq.lastStreakDate !== today) {
      sq.streakDays = sq.lastStreakDate === yesterday ? sq.streakDays + 1 : 1;
      sq.lastStreakDate = today;
    }
    saveViralStore(store);
    me.points = (me.points ?? 0) + 15;
    appendPointsLedger(state, me, {
      source: 'daily_checkin',
      entry_type: 'earn',
      points: 15,
      description_vi: `Điểm danh Tổ Đội "${sq.name}" (Ngày ${sq.streakDays})`,
      description_en: `Squad "${sq.name}" Check-in (Day ${sq.streakDays})`,
    });
    pushMemberNotification(state, me.id, {
      title_vi: 'Điểm danh Tổ Đội thành công: +15 điểm ROAR!',
      title_en: 'Squad Check-in Complete: +15 ROAR pts!',
      message_vi: `Tổ đội "${sq.name}" đang giữ chuỗi ${sq.streakDays} ngày liên tiếp.`,
      message_en: `Squad "${sq.name}" is on a ${sq.streakDays}-day streak!`,
      category: 'event',
      link_url: '/to-doi-diem-danh',
    });
    writeState(state);
    return jsonResponse({ ok: true, pointsAwarded: 15, squad: formatSquad(sq), points: { available: me.points ?? 0, pending: 0, redeemed: 0 } });
  }

  if (pathname === '/api/viral/squad/claim-chest' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const sq = store.squads.find((s) => s.members.some((m) => m.userId === me.id));
    if (!sq) return jsonResponse({ error: 'Bạn chưa ở trong tổ đội nào.' }, 400);
    const mem = sq.members.find((m) => m.userId === me.id)!;
    const milestone = Math.floor(sq.streakDays / 7) * 7;
    if (milestone < 7 || mem.lastChestClaimedStreak >= milestone) {
      return jsonResponse({ error: 'Cần đạt chuỗi tổ đội đủ 7 ngày để mở Rương x2.' }, 400);
    }
    mem.lastChestClaimedStreak = milestone;
    saveViralStore(store);
    const voucherCode = makeCode('ROAR-SQ', 6);
    addPromo({
      code: voucherCode,
      titleVi: `[Rương Tổ Đội] Mã Freeship`,
      titleEn: `[Squad Chest] Freeship`,
      discountType: 'free_shipping',
      discountValue: 35000,
      minOrderValue: 120000,
    });
    me.points = (me.points ?? 0) + 100;
    appendPointsLedger(state, me, {
      source: 'daily_checkin',
      entry_type: 'earn',
      points: 100,
      description_vi: `Mở Rương Tổ Đội "${sq.name}" (+100 điểm)`,
      description_en: `Squad Chest "${sq.name}" (+100 pts)`,
    });
    writeState(state);
    return jsonResponse({ ok: true, voucherCode, pointsAwarded: 100, squad: formatSquad(sq), points: { available: me.points ?? 0, pending: 0, redeemed: 0 } });
  }

  // 5. Group Slash (supports Admin CMS slash_deal_products_json configuration)
  const getActiveSlashProducts = () => {
    try {
      const raw = state?.settingsOverlay?.slash_deal_products_json;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return GROUP_SLASH_PRODUCTS;
  };

  const fmtSlash = (s: ViralStore['slashSessions'][number]) => ({
    ...s,
    finalPriceVnd: Math.max(0, s.basePriceVnd - s.currentDiscountVnd),
    helpersCount: s.helpers.length,
  });

  if (pathname === '/api/viral/slash' && method === 'GET') {
    const code = String(searchParams.get('code') || '').trim().toUpperCase();
    const mySessions = me ? store.slashSessions.filter((s) => s.ownerUserId === me.id).map(fmtSlash) : [];
    const found = code ? store.slashSessions.find((s) => s.code === code) : null;
    return jsonResponse({
      products: getActiveSlashProducts(),
      mySessions,
      invitedSession: found ? fmtSlash(found) : null,
    });
  }

  if (pathname === '/api/viral/slash/start' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập để mở phiên Chém Giá.' }, 401);
    const spec = getActiveSlashProducts().find((p: any) => p.slug === String(body.productSlug || ''));
    if (!spec) return jsonResponse({ error: 'Sản phẩm không hợp lệ.' }, 400);
    const existing = store.slashSessions.find(
      (s) => s.ownerUserId === me.id && s.productSlug === spec.slug && s.status === 'active'
    );
    if (existing) return jsonResponse({ ok: true, session: fmtSlash(existing) });
    const created: ViralStore['slashSessions'][number] = {
      code: makeCode('SLASH', 6),
      ownerUserId: me.id,
      ownerName: me.fullName || 'Thành viên ROAR',
      productSlug: spec.slug,
      productNameVi: spec.nameVi,
      productNameEn: spec.nameEn,
      imageKey: spec.imageKey,
      basePriceVnd: spec.basePriceVnd,
      maxDiscountVnd: spec.maxDiscountVnd,
      currentDiscountVnd: 10000,
      minOrderVnd: spec.minOrderVnd,
      status: 'active',
      voucherCode: '',
      expiresAt: new Date(Date.now() + 24 * 3600000).toISOString(),
      helpers: [],
    };
    store.slashSessions.unshift(created);
    saveViralStore(store);
    return jsonResponse({ ok: true, session: fmtSlash(created) });
  }

  if (pathname === '/api/viral/slash/help' && method === 'POST') {
    const code = String(body.code || '').trim().toUpperCase();
    const sess = store.slashSessions.find((s) => s.code === code);
    if (!sess) return jsonResponse({ error: 'Không tìm thấy phiên Chém Giá.' }, 404);
    if (sess.status !== 'active') return jsonResponse({ error: 'Phiên Chém Giá này đã chốt mã rồi.' }, 400);
    if (me && sess.ownerUserId === me.id) {
      return jsonResponse({ error: 'Hãy gửi link cho bạn bè chém hộ nhé!' }, 400);
    }
    const rem = Math.max(0, sess.maxDiscountVnd - sess.currentDiscountVnd);
    if (rem <= 0) return jsonResponse({ error: 'Đã chém chạm mức giảm tối đa!' }, 400);
    const helperKey = me ? `uid:${me.id}` : `fp:${String(body.fingerprint || 'guest')}`;
    if (sess.helpers.some((h) => h.key === helperKey)) {
      return jsonResponse({ error: 'Bạn đã bấm chém hộ phiên này rồi!' }, 400);
    }
    const cut = Math.min(rem, (8 + Math.floor(Math.random() * 7)) * 1000);
    sess.currentDiscountVnd += cut;
    sess.helpers.unshift({
      key: helperKey,
      name: me?.fullName || String(body.helperName || 'Bạn bè ROAR'),
      amountVnd: cut,
      createdAt: new Date().toISOString(),
    });
    saveViralStore(store);
    let helperBonusPts = 0;
    if (me) {
      helperBonusPts = 15;
      me.points = (me.points ?? 0) + 15;
      appendPointsLedger(state, me, {
        source: 'game_reward',
        entry_type: 'earn',
        points: 15,
        description_vi: `Thưởng bấm Chém Giá hộ ${sess.ownerName} (+15 điểm)`,
        description_en: `Group Slash helper reward (+15 pts)`,
      });
      writeState(state);
    }
    return jsonResponse({ ok: true, slashAmountVnd: cut, helperBonusPts, session: fmtSlash(sess) });
  }

  if (pathname === '/api/viral/slash/lock' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const code = String(body.code || '').trim().toUpperCase();
    const sess = store.slashSessions.find((s) => s.code === code && s.ownerUserId === me.id);
    if (!sess) return jsonResponse({ error: 'Không tìm thấy phiên Chém Giá của bạn.' }, 404);
    if (sess.helpers.length < 1) {
      return jsonResponse({ error: 'Cần ít nhất 1 người bạn bấm chém hộ trước khi chốt mã!' }, 400);
    }
    if (sess.status !== 'locked') {
      const voucherCode = makeCode('ROAR-SL', 6);
      sess.status = 'locked';
      sess.voucherCode = voucherCode;
      saveViralStore(store);
      addPromo({
        code: voucherCode,
        titleVi: `[Chém Giá] Giảm ${sess.currentDiscountVnd.toLocaleString('vi-VN')}₫`,
        titleEn: `[Group Slash] -${sess.currentDiscountVnd}₫`,
        discountType: 'fixed',
        discountValue: sess.currentDiscountVnd,
        minOrderValue: sess.minOrderVnd,
      });
      pushMemberNotification(state, me.id, {
        title_vi: `Chốt mã Chém Giá: ${voucherCode} (-${sess.currentDiscountVnd.toLocaleString('vi-VN')}₫)!`,
        title_en: `Locked Group Slash Code: ${voucherCode}!`,
        message_vi: `Dùng ngay ${voucherCode} tại Thanh toán.`,
        message_en: `Apply ${voucherCode} at Checkout.`,
        category: 'promo',
        link_url: '/checkout',
      });
      writeState(state);
    }
    return jsonResponse({ ok: true, voucherCode: sess.voucherCode, session: fmtSlash(sess) });
  }

  // 6. Referral Milestones
  if (pathname === '/api/viral/referral-milestones' && method === 'GET') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const f1Count = (state.referrals || []).filter((r: any) => r.referrer_user_id === me.id).length;
    const claims = store.referralMilestoneClaims.filter((c) => c.userId === me.id);
    return jsonResponse({ f1Count, tiers: REFERRAL_MILESTONE_TIERS, claims });
  }

  if (pathname === '/api/viral/referral-milestones/claim' && method === 'POST') {
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const target = Number(body.target || 0);
    const tier = REFERRAL_MILESTONE_TIERS.find((t) => t.target === target);
    if (!tier) return jsonResponse({ error: 'Cột mốc không hợp lệ.' }, 400);
    const f1Count = (state.referrals || []).filter((r: any) => r.referrer_user_id === me.id).length;
    if (f1Count < tier.target) {
      return jsonResponse({ error: `Cần mời đủ ${tier.target} bạn F1 (hiện có ${f1Count}/${tier.target}).` }, 400);
    }
    if (store.referralMilestoneClaims.some((c) => c.userId === me.id && c.target === tier.target)) {
      return jsonResponse({ error: 'Bạn đã nhận cột mốc này rồi!' }, 400);
    }
    const voucherCode = makeCode(`ROAR-M${tier.target}`, 5);
    addPromo({
      code: voucherCode,
      titleVi: `[Cột Mốc ${tier.target} Bạn F1] ${tier.labelVi}`,
      titleEn: `[${tier.target} F1 Milestone] ${tier.labelEn}`,
      discountType: tier.voucherType,
      discountValue: tier.voucherValue,
      minOrderValue: tier.minOrderVnd,
    });
    me.points = (me.points ?? 0) + tier.points;
    appendPointsLedger(state, me, {
      source: 'referral_signup',
      entry_type: 'earn',
      points: tier.points,
      description_vi: `Thưởng Cột Mốc Mời ${tier.target} Bạn F1 (+${tier.points} điểm)`,
      description_en: `Referral Milestone (${tier.target} F1): +${tier.points} pts`,
    });
    store.referralMilestoneClaims.push({
      userId: me.id,
      target: tier.target,
      voucherCode,
      pointsAwarded: tier.points,
      createdAt: new Date().toISOString(),
    });
    saveViralStore(store);
    pushMemberNotification(state, me.id, {
      title_vi: `Mở khóa Cột Mốc ${tier.target} Bạn F1: ${tier.labelVi}!`,
      title_en: `Unlocked ${tier.target} F1 Milestone: ${tier.labelEn}!`,
      message_vi: `Mã ${voucherCode} cùng +${tier.points} điểm ROAR đã lưu sẵn.`,
      message_en: `Voucher ${voucherCode} and +${tier.points} pts saved.`,
      category: 'promo',
      link_url: '/checkout',
    });
    writeState(state);
    return jsonResponse({ ok: true, voucherCode, pointsAwarded: tier.points, tier, points: { available: me.points ?? 0, pending: 0, redeemed: 0 } });
  }

  return null;
}
