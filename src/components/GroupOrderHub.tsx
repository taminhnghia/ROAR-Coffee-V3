import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Clock, Copy, Flame, Gift, MessageSquare, Plus, Share2, ShoppingBag, Trash2, Users, Zap } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { formatVndNumber } from '../lib/currencyFormat';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { copyShareText } from '../lib/socialShare';
import {
  createCloudGroupOrderRoom,
  subscribeCloudGroupOrderRoom,
  syncCloudGroupOrderEntries,
} from '../lib/growthCloudService';
import { subscribeFirebaseAuth } from '../lib/firebaseClient';

interface GroupOrderEntry {
  id: string;
  memberName: string;
  productId: number;
  slug: string;
  sku: string;
  nameVi: string;
  nameEn: string;
  variantLabel: string;
  unitPriceVnd: number;
  unitPriceUsd: number;
  quantity: number;
  weightKg: number;
  imageKey: string;
  note?: string;
}

interface GroupOrderRoom {
  code: string;
  roomName: string;
  hostName: string;
  createdAt: string;
  entries: GroupOrderEntry[];
}

interface LivePublicGroupBuy {
  id: number;
  slug: string;
  title_vi: string;
  title_en: string;
  subtitle_vi: string;
  subtitle_en: string;
  product_slug: string;
  roast_note_vi: string;
  roast_note_en: string;
  participants_count: number;
  tier1_target: number;
  tier1_discount: number;
  tier2_target: number;
  tier2_discount: number;
  ends_at: string;
  joinedByMe?: boolean;
  discountPct: number;
  voucherCode: string;
  freeship: boolean;
}

function formatEndsIn(endsAt: string, isVi: boolean): string {
  const diffMs = Math.max(0, new Date(endsAt).getTime() - Date.now());
  const totalHours = Math.max(1, Math.floor(diffMs / 3600000));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return isVi ? `Còn ${days} ngày ${hours} giờ` : `${days}d ${hours}h left`;
  return isVi ? `Còn ${hours} giờ` : `${hours}h left`;
}

const STORAGE_KEY = 'roar_group_order_rooms_v1';

function estimateItemWeightKg(variantLabel: string, category: string): number {
  const lower = (variantLabel || '').toLowerCase();
  const kgMatch = lower.match(/(\d+(?:\.\d+)?)\s*kg/);
  if (kgMatch) return Number(kgMatch[1]) || 1;
  const gMatch = lower.match(/(\d+(?:\.\d+)?)\s*g/);
  if (gMatch) return (Number(gMatch[1]) || 250) / 1000;
  if (category === 'roasted_beans') return 1;
  return 0.25;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'ROAR-';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function encodeRoomForShare(room: GroupOrderRoom): string {
  try {
    const compact = {
      c: room.code,
      n: room.roomName,
      h: room.hostName,
      e: room.entries.slice(0, 20).map((it) => ({
        m: it.memberName,
        s: it.slug,
        v: it.variantLabel,
        q: it.quantity,
        nt: it.note || '',
      })),
    };
    return btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
  } catch {
    return '';
  }
}

export const GroupOrderHub: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, apiFetch, addToCart, formatPrice, showToast, setCartOpen, setPendingVoucherCode } = useStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [publicGroupBuys, setPublicGroupBuys] = useState<LivePublicGroupBuy[]>([]);
  const [joiningDropId, setJoiningDropId] = useState<number | null>(null);
  const [room, setRoom] = useState<GroupOrderRoom | null>(null);
  const [newRoomName, setNewRoomName] = useState('Team Văn Phòng Sáng Nay');
  const [newHostName, setNewHostName] = useState(user?.fullName || '');

  // Member add-item form
  const [memberName, setMemberName] = useState(user?.fullName || '');
  const [selectedSlug, setSelectedSlug] = useState('');
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [itemNote, setItemNote] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [neighborPassActive, setNeighborPassActive] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [fbSignedIn, setFbSignedIn] = useState(false);

  useEffect(() => {
    return subscribeFirebaseAuth((fbUser) => {
      setFbSignedIn(Boolean(fbUser));
    });
  }, []);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        const active = (Array.isArray(list) ? list : []).filter(
          (p) => p.status === 'active' && p.category !== 'green_bean'
        );
        setProducts(active);
        if (active.length > 0) setSelectedSlug(active[0].slug);
      })
      .catch(() => {});

    apiFetch('/api/community/commerce/overview')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.groupBuys)) {
          setPublicGroupBuys(data.groupBuys);
        }
      })
      .catch(() => {});
  }, [apiFetch]);

  // Load room from URL ?room= or ?gdata= or localStorage
  useEffect(() => {
    const gdata = searchParams.get('gdata');
    const urlCode = searchParams.get('room');

    if (gdata && products.length > 0) {
      try {
        const parsed = JSON.parse(decodeURIComponent(escape(atob(gdata))));
        const rebuiltEntries: GroupOrderEntry[] = (Array.isArray(parsed.e) ? parsed.e : [])
          .map((row: any, idx: number) => {
            const p = products.find((x) => x.slug === row.s);
            if (!p) return null;
            const v =
              (p.variants || []).find((vx) => vx.label === row.v) ||
              (p.variants || [])[0] || {
                label: 'Standard',
                priceVnd: p.price_vnd,
                priceUsd: p.price_usd,
              };
            return {
              id: `shared-${idx}-${Date.now()}`,
              memberName: String(row.m || 'Thành viên'),
              productId: p.id,
              slug: p.slug,
              sku: p.sku,
              nameVi: p.name_vi,
              nameEn: p.name_en,
              variantLabel: v.label,
              unitPriceVnd: v.priceVnd,
              unitPriceUsd: v.priceUsd,
              quantity: Math.max(1, Number(row.q || 1)),
              weightKg: estimateItemWeightKg(v.label, p.category),
              imageKey: p.image_key,
              note: String(row.nt || ''),
            };
          })
          .filter(Boolean) as GroupOrderEntry[];

        const imported: GroupOrderRoom = {
          code: String(parsed.c || generateRoomCode()),
          roomName: String(parsed.n || 'Nhóm Mua Chung ROAR'),
          hostName: String(parsed.h || 'Trưởng nhóm'),
          createdAt: new Date().toISOString(),
          entries: rebuiltEntries,
        };
        setRoom(imported);
        return;
      } catch {
        // fallback to localStorage
      }
    }

    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && saved.code && (!urlCode || saved.code === urlCode)) {
        setRoom(saved);
      } else if (urlCode && urlCode.trim().length >= 4) {
        // Initialize placeholder room so live Firestore subscription can hydrate it immediately
        setRoom({
          code: urlCode.trim().toUpperCase(),
          roomName: 'Nhóm Mua Chung ROAR',
          hostName: 'Trưởng nhóm',
          createdAt: new Date().toISOString(),
          entries: [],
        });
      }
    } catch {
      // ignore
    }
  }, [searchParams, products]);

  // Real-time Firestore room subscription when a room code is active
  useEffect(() => {
    if (!room?.code || room.code.length < 4) {
      setCloudSynced(false);
      return;
    }
    const unsub = subscribeCloudGroupOrderRoom(room.code, (cloudRoom) => {
      if (!cloudRoom) return;
      setCloudSynced(true);
      setRoom((prev) => {
        const next: GroupOrderRoom = {
          code: cloudRoom.roomCode,
          roomName: cloudRoom.roomName || prev?.roomName || 'Nhóm Mua Chung ROAR',
          hostName: cloudRoom.hostName || prev?.hostName || 'Trưởng nhóm',
          createdAt: prev?.createdAt || new Date().toISOString(),
          entries: Array.isArray(cloudRoom.entries) ? cloudRoom.entries : [],
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    });
    return () => unsub();
  }, [room?.code]);

  const persistRoom = (next: GroupOrderRoom | null) => {
    setRoom(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const selectedProduct = useMemo(
    () => products.find((p) => p.slug === selectedSlug) || products[0] || null,
    [products, selectedSlug]
  );

  const selectedVariant = useMemo(() => {
    if (!selectedProduct) return null;
    return (
      selectedProduct.variants?.[selectedVariantIdx] ||
      selectedProduct.variants?.[0] || {
        label: 'Standard',
        priceVnd: selectedProduct.price_vnd,
        priceUsd: selectedProduct.price_usd,
      }
    );
  }, [selectedProduct, selectedVariantIdx]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const host = newHostName.trim() || user?.fullName || t('Trưởng nhóm', 'Host');
    const created: GroupOrderRoom = {
      code: generateRoomCode(),
      roomName: newRoomName.trim() || t('Nhóm Cà Phê Văn Phòng', 'Office Coffee Group'),
      hostName: host,
      createdAt: new Date().toISOString(),
      entries: [],
    };
    persistRoom(created);
    if (!memberName) setMemberName(host);
    const okCloud = await createCloudGroupOrderRoom({
      roomCode: created.code,
      roomName: created.roomName,
      hostName: created.hostName,
      status: 'open',
      entries: [],
    });
    if (okCloud) setCloudSynced(true);
    showToast(
      t(
        `Đã tạo phòng gom đơn ${created.code}${okCloud ? ' (Đồng bộ thời gian thực ✓)' : ''}!`,
        `Created group order room ${created.code}${okCloud ? ' (Live Cloud Sync ✓)' : ''}!`
      )
    );
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room || !selectedProduct || !selectedVariant) return;
    const who = memberName.trim() || user?.fullName || t('Đồng nghiệp', 'Colleague');
    const entry: GroupOrderEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      memberName: who,
      productId: selectedProduct.id,
      slug: selectedProduct.slug,
      sku: selectedProduct.sku,
      nameVi: selectedProduct.name_vi,
      nameEn: selectedProduct.name_en,
      variantLabel: selectedVariant.label,
      unitPriceVnd: selectedVariant.priceVnd,
      unitPriceUsd: selectedVariant.priceUsd,
      quantity: Math.max(1, qty),
      weightKg: estimateItemWeightKg(selectedVariant.label, selectedProduct.category),
      imageKey: selectedProduct.image_key,
      note: itemNote.trim(),
    };
    const updatedEntries = [...room.entries, entry];
    persistRoom({ ...room, entries: updatedEntries });
    if (fbSignedIn) {
      const ok = await syncCloudGroupOrderEntries(room.code, updatedEntries);
      if (ok) setCloudSynced(true);
    }
    setItemNote('');
    setQty(1);
    showToast(t(`Đã thêm món của ${who} vào đơn nhóm!`, `Added ${who}'s item to group order!`));
  };

  const quickOfficePicks = useMemo(() => {
    const preferredSlugs = [
      'roar-drip-bag-blend',
      'instant-gold-collection',
      'roar-phin-heritage',
      'roar-espresso-gold',
    ];
    const picked: Product[] = [];
    for (const slug of preferredSlugs) {
      const match = products.find((p) => p.slug === slug);
      if (match) picked.push(match);
    }
    for (const p of products) {
      if (picked.length >= 4) break;
      if (!picked.some((x) => x.slug === p.slug)) picked.push(p);
    }
    return picked;
  }, [products]);

  const handleQuickAddOfficePick = async (prod: Product) => {
    if (!room) return;
    const who = memberName.trim() || user?.fullName || t('Đồng nghiệp', 'Colleague');
    const firstVar = prod.variants?.[0] || {
      label: 'Standard',
      priceVnd: prod.price_vnd,
      priceUsd: prod.price_usd,
    };
    const entry: GroupOrderEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      memberName: who,
      productId: prod.id,
      slug: prod.slug,
      sku: prod.sku,
      nameVi: prod.name_vi,
      nameEn: prod.name_en,
      variantLabel: firstVar.label,
      unitPriceVnd: firstVar.priceVnd,
      unitPriceUsd: firstVar.priceUsd,
      quantity: 1,
      weightKg: estimateItemWeightKg(firstVar.label, prod.category),
      imageKey: prod.image_key,
      note: t('Chọn nhanh văn phòng', 'Office quick-add'),
    };
    const updatedEntries = [...room.entries, entry];
    persistRoom({ ...room, entries: updatedEntries });
    if (fbSignedIn) {
      const ok = await syncCloudGroupOrderEntries(room.code, updatedEntries);
      if (ok) setCloudSynced(true);
    }
    showToast(
      t(
        `⚡ Đã thêm nhanh ${prod.name_vi} cho ${who}!`,
        `⚡ Quick-added ${prod.name_en} for ${who}!`
      )
    );
  };

  const handleRemoveEntry = async (id: string) => {
    if (!room) return;
    const updatedEntries = room.entries.filter((x) => x.id !== id);
    persistRoom({ ...room, entries: updatedEntries });
    if (fbSignedIn) {
      await syncCloudGroupOrderEntries(room.code, updatedEntries);
    }
  };

  const stats = useMemo(() => {
    const entries = room?.entries || [];
    const totalVnd = entries.reduce((s, e) => s + e.unitPriceVnd * e.quantity, 0);
    const totalItems = entries.reduce((s, e) => s + e.quantity, 0);
    const totalKg = entries.reduce((s, e) => s + e.weightKg * e.quantity, 0);
    const tierDiscountPct =
      totalKg >= 10 || totalItems >= 8 ? 15 : totalKg >= 5 || totalItems >= 5 ? 10 : 0;
    const discountPct = neighborPassActive ? Math.max(tierDiscountPct, 12) : tierDiscountPct;
    const appliedVoucherCode =
      discountPct >= 15
        ? 'ROARGROUP15'
        : neighborPassActive
          ? 'ROARNEIGHBOR12'
          : discountPct >= 10
            ? 'ROARGROUP10'
            : '';
    const freeShipUnlocked = neighborPassActive || totalVnd >= 500000 || totalItems >= 3;
    const savedVnd = Math.round((totalVnd * discountPct) / 100);
    const finalTotalVnd = Math.max(0, totalVnd - savedVnd);
    const estimatedRoarPoints = Math.floor(finalTotalVnd / 10000);

    // Per-person bill split
    const byPerson = new Map<string, { items: number; subtotalVnd: number; netVnd: number }>();
    for (const e of entries) {
      const prev = byPerson.get(e.memberName) || { items: 0, subtotalVnd: 0, netVnd: 0 };
      const lineSub = e.unitPriceVnd * e.quantity;
      prev.items += e.quantity;
      prev.subtotalVnd += lineSub;
      prev.netVnd += Math.round(lineSub * (1 - discountPct / 100));
      byPerson.set(e.memberName, prev);
    }

    return {
      totalVnd,
      totalItems,
      totalKg: Number(totalKg.toFixed(2)),
      discountPct,
      appliedVoucherCode,
      estimatedRoarPoints,
      freeShipUnlocked,
      savedVnd,
      finalTotalVnd,
      memberBreakdown: Array.from(byPerson.entries()),
    };
  }, [room, neighborPassActive]);

  const buildRoomShareUrl = (activeRoom: GroupOrderRoom) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const encoded = encodeRoomForShare(activeRoom);
    return `${origin}${localePath('/community')}?tab=group&room=${encodeURIComponent(activeRoom.code)}${encoded ? `&gdata=${encodeURIComponent(encoded)}` : ''}`;
  };

  const handleCopyGroupLink = async () => {
    if (!room) return;
    const url = buildRoomShareUrl(room);
    await copyShareText(url);
    setCopiedLink(true);
    showToast(t('Đã sao chép link mời đồng nghiệp gom đơn! Dán vào Zalo/Slack ngay.', 'Copied group invite link! Paste into Zalo/Slack.'));
    window.setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleCopyZaloInvite = async () => {
    if (!room) return;
    const url = buildRoomShareUrl(room);
    const unlockedGifts: string[] = [];
    if (stats.totalVnd >= 350000 || stats.freeShipUnlocked) unlockedGifts.push('Freeship');
    if (stats.totalVnd >= 650000) unlockedGifts.push('Phin Nhôm ROAR');
    if (stats.totalVnd >= 1200000) unlockedGifts.push('Ly Sứ ROAR');
    const nextTierGap =
      stats.totalVnd < 350000
        ? `Còn ${formatVndNumber(350000 - stats.totalVnd)}₫ mở Freeship`
        : stats.totalVnd < 650000
          ? `Còn ${formatVndNumber(650000 - stats.totalVnd)}₫ nhận tặng Phin Nhôm ROAR`
          : stats.totalVnd < 1200000
            ? `Còn ${formatVndNumber(1200000 - stats.totalVnd)}₫ nhận tặng thêm Ly Sứ ROAR`
            : 'Đã mở khóa trọn bộ 3 quà tặng VIP!';

    const inviteMsg =
      lang === 'vi'
        ? `☕ GOM ĐƠN CÀ PHÊ ROAR — ${room.roomName} (${room.code})\n👥 Trưởng nhóm: ${room.hostName} · Đã gom: ${stats.totalItems} món (${formatVndNumber(stats.totalVnd)}₫)\n🎁 Quà đang mở: ${unlockedGifts.length > 0 ? unlockedGifts.join(' + ') : 'Chưa đạt mốc 1'} · ${nextTierGap}${stats.discountPct > 0 ? `\n🏷️ Đang giảm thêm -${stats.discountPct}% toàn nhóm!` : ''}\n👉 Bấm link chọn gu & cỡ xay của bạn: ${url}`
        : `☕ ROAR OFFICE COFFEE ORDER — ${room.roomName} (${room.code})\n👥 Host: ${room.hostName} · Current: ${stats.totalItems} items (${formatVndNumber(stats.totalVnd)}₫)\n🎁 Perks unlocked: ${unlockedGifts.length > 0 ? unlockedGifts.join(' + ') : 'Starting soon'}${stats.discountPct > 0 ? ` · Group discount -${stats.discountPct}%` : ''}\n👉 Add your roast & grind here: ${url}`;

    await copyShareText(inviteMsg);
    showToast(
      t(
        'Đã chép tin nhắn mời chuẩn Zalo/Slack kèm mốc quà! Dán vào nhóm công ty ngay.',
        'Copied formatted team invite with live reward status! Paste into Zalo/Slack.'
      )
    );
  };

  const handlePushAllToCart = (goCheckout: boolean) => {
    if (!room || room.entries.length === 0) return;
    for (const e of room.entries) {
      addToCart({
        productId: e.productId,
        slug: e.slug,
        sku: e.sku,
        nameVi: e.nameVi,
        nameEn: e.nameEn,
        variantLabel: `${e.variantLabel} · ${e.memberName}`,
        unitPriceVnd: e.unitPriceVnd,
        unitPriceUsd: e.unitPriceUsd,
        quantity: e.quantity,
        imageKey: e.imageKey,
        unit: 'unit',
      });
    }
    const groupCode = stats.appliedVoucherCode;
    if (groupCode) {
      setPendingVoucherCode(groupCode);
    }
    showToast(
      t(
        `Đã chuyển toàn bộ ${room.entries.length} món của nhóm "${room.roomName}" vào giỏ${groupCode ? ` + gắn mã ${groupCode} (-${stats.discountPct}%)` : ''}!`,
        `Transferred all ${room.entries.length} group items to cart${groupCode ? ` + applied ${groupCode} (-${stats.discountPct}%)` : ''}!`
      )
    );
    if (goCheckout) navigate(localePath('/checkout'));
    else setCartOpen(true);
  };

  const handleJoinPublicDrop = async (drop: LivePublicGroupBuy) => {
    setJoiningDropId(drop.id);
    try {
      const res = await apiFetch(`/api/community/commerce/group-buys/${drop.id}/join`, {
        method: 'POST',
      });
      const data = res.ok ? await res.json() : null;
      const finalDiscount = Number(data?.discountPct ?? drop.discountPct ?? 10);
      const finalVoucher = String(data?.voucherCode || drop.voucherCode || 'ROARGROUP10');
      const finalCount = Number(data?.participantsCount ?? drop.participants_count);
      const finalFreeship = Boolean(data?.freeship ?? drop.freeship);

      setPublicGroupBuys((prev) =>
        prev.map((item) =>
          item.id === drop.id
            ? {
                ...item,
                joinedByMe: true,
                participants_count: finalCount,
                discountPct: finalDiscount,
                voucherCode: finalVoucher,
                freeship: finalFreeship,
              }
            : item
        )
      );

      const matched = products.find((p) => p.slug === drop.product_slug) || products[0];
      if (matched) {
        const firstVar = matched.variants?.[0] || {
          label: 'Standard',
          priceVnd: matched.price_vnd,
          priceUsd: matched.price_usd,
        };
        addToCart({
          productId: matched.id,
          slug: matched.slug,
          sku: matched.sku,
          nameVi: matched.name_vi,
          nameEn: matched.name_en,
          variantLabel: `${firstVar.label} · ${t('Gom đơn mẻ rang', 'Group Roast')}`,
          unitPriceVnd: firstVar.priceVnd,
          unitPriceUsd: firstVar.priceUsd,
          quantity: 1,
          imageKey: matched.image_key,
          unit: 'unit',
        });
      }
      setPendingVoucherCode(finalVoucher);
      setCartOpen(true);
      showToast(
        t(
          `Đã tham gia phòng gom đơn! Đã thêm hạt vào giỏ & gắn sẵn mã ${finalVoucher} (-${finalDiscount}%${finalFreeship ? ' + Freeship' : ''}).`,
          `Joined live group buy! Added coffee to cart with ${finalVoucher} (-${finalDiscount}%${finalFreeship ? ' + Free Shipping' : ''}).`
        )
      );
    } catch {
      showToast(t('Không thể tham gia phòng gom đơn lúc này.', 'Could not join group buy right now.'));
    } finally {
      setJoiningDropId(null);
    }
  };

  const livePublicDropsSection =
    publicGroupBuys.length > 0 ? (
      <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              <span>{t('Gom Đơn Mẻ Rang Cộng Đồng Đang Mở (Live)', 'Live Community Fresh-Roast Group Buys')}</span>
            </p>
            <h3 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Tham Gia Mẻ Rang Chung — Càng Đông Giá Càng Rẻ', 'Join Open Roast Drops — More Members, Deeper Savings')}
            </h3>
          </div>
          <span className="text-xs font-mono font-semibold text-[#00552B] dark:text-[#C6A667] bg-[#F8F5EF] dark:bg-[#0E1512] px-3 py-1.5 rounded-lg border border-[#202020]/10 dark:border-white/10">
            {t('Mốc 5 suất -10% · Mốc 15 suất -20% + Freeship', '5 joins -10% · 15 joins -20% + Freeship')}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {publicGroupBuys.map((drop) => {
            const targetMax = Math.max(1, Number(drop.tier2_target || 15));
            const pct = Math.min(100, Math.round((drop.participants_count / targetMax) * 100));
            const remainingForTop = Math.max(0, targetMax - drop.participants_count);
            const isJoining = joiningDropId === drop.id;
            return (
              <div
                key={drop.id}
                className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatEndsIn(drop.ends_at, lang === 'vi')}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#00552B] text-white font-bold">
                      -{drop.discountPct}%
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
                    {lang === 'en' ? drop.title_en : drop.title_vi}
                  </h4>

                  <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                    {lang === 'en' ? drop.roast_note_en : drop.roast_note_vi}
                  </p>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                        {drop.participants_count}/{targetMax} {t('suất đã gom', 'joined')}
                      </span>
                      <span className="text-[#00552B] dark:text-[#C6A667] font-semibold">
                        {remainingForTop === 0
                          ? t('Đạt mốc VIP -20% ✓', 'Max -20% Unlocked ✓')
                          : t(`Thiếu ${remainingForTop} suất mở -20%`, `${remainingForTop} left for -20%`)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isJoining}
                  onClick={() => handleJoinPublicDrop(drop)}
                  className="w-full py-2.5 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#C6A667]" />
                  <span>
                    {isJoining
                      ? t('Đang thêm vào giỏ...', 'Joining...')
                      : drop.joinedByMe
                        ? t(`Thêm nữa vào giỏ (-${drop.discountPct}%)`, `Add Again (-${drop.discountPct}%)`)
                        : t(`Tham gia & Thêm vào giỏ (-${drop.discountPct}%)`, `Join & Add to Cart (-${drop.discountPct}%)`)}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    ) : null;

  if (!room) {
    return (
      <div className="space-y-6">
        {livePublicDropsSection}
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
            {t('Mua chung văn phòng · Mở khóa Freeship & Giá sỉ 5kg–20kg', 'Office Group Order · Unlock Freeship & Wholesale Tiers')}
          </p>
          <h3 className="text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Rủ Đồng Nghiệp Gom Đơn Cà Phê', 'Start an Office Coffee Group Order')}
          </h3>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Tạo phòng gom đơn và gửi link vào nhóm Zalo công ty. Mỗi người tự chọn gu & cỡ xay của mình, hệ thống tự chia tiền từng người và tự động áp mã giảm giá khi cả nhóm gom đủ mốc 5 món / 5kg (-10% ROARGROUP10) hoặc 8 món / 10kg (-15% ROARGROUP15).',
              'Create a shared room and paste the link into your team chat. Everyone adds their preferred roast and grind while the system splits bills and auto-applies -10% (ROARGROUP10) or -15% (ROARGROUP15).'
            )}
          </p>
        </div>

        <form onSubmit={handleCreateRoom} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('Tên nhóm / Văn phòng', 'Team / Office Name')}</label>
            <input
              type="text"
              required
              value={newRoomName}
              onChange={(e) => setNewRoomName(e.target.value)}
              placeholder="VD: Team Marketing Tầng 8"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('Tên trưởng nhóm', 'Host Name')}</label>
            <input
              type="text"
              required
              value={newHostName}
              onChange={(e) => setNewHostName(e.target.value)}
              placeholder="VD: Minh Anh"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
            />
          </div>
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t('Mốc ưu đãi: ≥500k Freeship · ≥5 món / 5kg giảm 10% (ROARGROUP10) · ≥8 món / 10kg giảm 15% (ROARGROUP15)', 'Milestones: ≥500k Freeship · ≥5 items/5kg -10% · ≥8 items/10kg -15%')}
            </span>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Users className="w-4 h-4" />
              <span>{t('Tạo phòng gom đơn ngay', 'Create Group Room')}</span>
            </button>
          </div>
        </form>
      </div>
      </div>
    );
  }

  const pctTo5Kg = Math.min(100, Math.round((stats.totalKg / 5) * 100));
  const pctToFreeShip = Math.min(100, Math.round((stats.totalVnd / 500000) * 100));

  return (
    <div className="space-y-6">
      {livePublicDropsSection}
      {/* Room Header & Milestone Progress */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
          <div>
            <p className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] font-semibold">
              {t('Phòng mua chung', 'Group Room')} · {room.code} · {t('Trưởng nhóm:', 'Host:')} {room.hostName}
              {cloudSynced ? ` · ${t('Đồng bộ thời gian thực ✓', 'Live Cloud Sync ✓')}` : ''}
            </p>
            <h3 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">{room.roomName}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyZaloInvite}
              className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>{t('Chép tin mời Zalo/Slack', 'Copy Team Invite')}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyGroupLink}
              className="px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? t('Đã chép link!', 'Copied Link!') : t('Chép link', 'Copy Link')}</span>
            </button>
            <button
              type="button"
              onClick={() => persistRoom(null)}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:border-red-400 hover:text-red-600 cursor-pointer whitespace-nowrap"
            >
              {t('Đóng phòng', 'Close Room')}
            </button>
          </div>
        </div>

        {/* Unified ROAR Neighbor Pass (-12% & 0d local delivery) + ROAR Club Points Strip */}
        <div className="rounded-xl border border-[#B45309]/25 dark:border-[#E3B873]/30 bg-[#FFFBF5] dark:bg-[#1C1612] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            <p className="font-bold text-[#9A3412] dark:text-[#E3B873]">
              {t(
                'Đặc quyền Gom Đơn Tòa Nhà · Thẻ Hàng Xóm ROAR (-12% & 0₫ ship nội khu)',
                'Office Building Perk · ROAR Neighbor Pass (-12% & 0 VND local delivery)'
              )}
            </p>
            <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70 tabular-nums">
              {t(
                `Ưu đãi đang áp dụng: -${stats.discountPct}% (${stats.appliedVoucherCode || 'Chưa đạt mốc'}) · Tích thêm ~+${stats.estimatedRoarPoints} điểm ROAR Club.`,
                `Active discount: -${stats.discountPct}% (${stats.appliedVoucherCode || 'None yet'}) · Est. +${stats.estimatedRoarPoints} ROAR Club points.`
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNeighborPassActive((v) => !v)}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              neighborPassActive
                ? 'bg-[#00552B] text-white'
                : 'border border-[#B45309]/40 bg-[#B45309]/10 text-[#9A3412] dark:text-[#E3B873] hover:bg-[#B45309]/20'
            }`}
          >
            {neighborPassActive
              ? t('✓ Đã bật Thẻ Hàng Xóm (RN26)', '✓ Neighbor Pass Active')
              : t('Bật Thẻ Hàng Xóm (-12%)', 'Apply Neighbor Pass (-12%)')}
          </button>
        </div>

        {/* Dual Progress Meters: Freeship & Office Tiered Discounts (-10% / -15%) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">{t('Mốc 1: Freeship toàn quốc (≥3 món hoặc 500k)', 'Goal 1: Free Shipping (≥3 items or 500k)')}</span>
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {stats.freeShipUnlocked ? t('Đã mở khóa ✓', 'Unlocked ✓') : `${formatVndNumber(stats.totalVnd)}₫ / 500.000₫`}
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
              <div className="h-full bg-[#00552B] dark:bg-[#C6A667] transition-all duration-300" style={{ width: `${stats.freeShipUnlocked ? 100 : pctToFreeShip}%` }} />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">
                {stats.discountPct >= 15
                  ? t('Mốc VIP: Đã mở khóa giảm tối đa -15% toàn nhóm!', 'VIP Tier: Max -15% Group Discount Unlocked!')
                  : stats.discountPct >= 10
                  ? t('Mốc 2: Đã mở -10% (Đạt 8 món hoặc 10 kg giảm -15%)', 'Goal 2: -10% Unlocked (8 items or 10 kg = -15%)')
                  : t('Mốc 2: Gom đủ 5 món hoặc 5 kg giảm ngay -10%', 'Goal 2: Reach 5 items or 5 kg for -10% off')}
              </span>
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {stats.totalItems} món · {stats.totalKg} kg
              </span>
            </div>
            <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#C6A667] transition-all duration-300"
                style={{
                  width: `${
                    stats.discountPct >= 15
                      ? 100
                      : stats.discountPct >= 10
                      ? Math.min(100, Math.round((Math.max(stats.totalItems / 8, stats.totalKg / 10)) * 100))
                      : Math.min(100, Math.max(pctTo5Kg, Math.round((stats.totalItems / 5) * 100)))
                  }%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* 3-Tier Office Gift Ladder (350k Freeship → 650k Phin Nhôm → 1.2M Ly Sứ) */}
        <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#003D25] dark:text-[#C6A667]">
              <Gift className="w-4 h-4 shrink-0" />
              <span>{t('Thang Quà Tặng Văn Phòng 3 Tầng (Tự động tặng kèm đơn nhóm)', '3-Tier Office Gift Ladder (Auto-included)')}</span>
            </span>
            <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {formatVndNumber(stats.totalVnd)}₫ / 1.200.000₫
            </span>
          </div>
          <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00552B] via-[#3A8A5C] to-[#C6A667] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.round((stats.totalVnd / 1200000) * 100))}%` }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            {[
              {
                threshold: 350000,
                labelVi: 'Mốc 350k · Freeship Văn Phòng',
                labelEn: '350k · Office Freeship',
                unlocked: stats.totalVnd >= 350000 || stats.freeShipUnlocked,
              },
              {
                threshold: 650000,
                labelVi: 'Mốc 650k · Tặng Phin Nhôm ROAR',
                labelEn: '650k · Free ROAR Aluminum Phin',
                unlocked: stats.totalVnd >= 650000,
              },
              {
                threshold: 1200000,
                labelVi: 'Mốc 1.2M · Tặng thêm Ly Sứ ROAR',
                labelEn: '1.2M · Bonus ROAR Ceramic Mug',
                unlocked: stats.totalVnd >= 1200000,
              },
            ].map((tier) => (
              <div
                key={tier.threshold}
                className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                  tier.unlocked
                    ? 'bg-[#00552B]/10 dark:bg-[#00552B]/30 border-[#00552B]/35 dark:border-[#C6A667]/45 text-[#003D25] dark:text-[#F3D79B] font-semibold'
                    : 'bg-white/70 dark:bg-[#16221C]/70 border-[#202020]/10 dark:border-white/10 text-[#202020]/65 dark:text-[#F1EFEA]/65'
                }`}
              >
                <span className="truncate">{t(tier.labelVi, tier.labelEn)}</span>
                <span className="font-mono text-[10px] shrink-0">
                  {tier.unlocked ? '✓' : `${Math.round((Math.min(stats.totalVnd, tier.threshold) / tier.threshold) * 100)}%`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Split: Add Member Item + Shared List & Bill Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAddEntry}
          className="lg:col-span-5 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4"
        >
          <h4 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Thêm món của bạn vào đơn nhóm', 'Add Your Coffee to Group Order')}
          </h4>

          {/* 1-Click Office Quick-Add Presets */}
          {quickOfficePicks.length > 0 && (
            <div className="space-y-2 pb-2 border-b border-[#202020]/8 dark:border-white/10">
              <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                <span>{t('Chọn nhanh 1 chạm cho đồng nghiệp:', '1-Tap Office Favorites:')}</span>
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {quickOfficePicks.map((p) => (
                  <button
                    key={p.slug}
                    type="button"
                    onClick={() => handleQuickAddOfficePick(p)}
                    className="px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-[#00552B] hover:text-white border border-[#202020]/10 dark:border-white/10 text-left transition-colors cursor-pointer group"
                  >
                    <p className="text-[11px] font-bold truncate">
                      + {lang === 'en' ? p.name_en : p.name_vi}
                    </p>
                    <p className="text-[10px] font-mono opacity-70 group-hover:text-[#C6A667] group-hover:opacity-100 tabular-nums">
                      {formatVndNumber(p.variants?.[0]?.priceVnd || p.price_vnd)}₫
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1">{t('Tên của bạn', 'Your Name')}</label>
            <input
              type="text"
              required
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder={t('VD: Lan Anh / Quang Huy', 'e.g. Alex / Minh')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{t('Chọn sản phẩm ROAR', 'Select Coffee')}</label>
            <select
              value={selectedSlug}
              onChange={(e) => {
                setSelectedSlug(e.target.value);
                setSelectedVariantIdx(0);
              }}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
            >
              {products.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {lang === 'en' ? p.name_en : p.name_vi} — {formatVndNumber(p.price_vnd)}₫
                </option>
              ))}
            </select>
          </div>

          {selectedProduct && selectedProduct.variants?.length > 0 && (
            <div>
              <label className="block text-xs font-semibold mb-1">{t('Quy cách / Cỡ xay', 'Pack Size / Grind')}</label>
              <select
                value={selectedVariantIdx}
                onChange={(e) => setSelectedVariantIdx(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
              >
                {selectedProduct.variants.map((v, i) => (
                  <option key={i} value={i}>
                    {v.label} ({formatVndNumber(v.priceVnd)}₫)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('Số lượng', 'Qty')}</label>
              <input
                type="number"
                min={1}
                max={99}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value || 1)))}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm font-mono font-bold tabular-nums"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold mb-1">{t('Ghi chú (tùy chọn)', 'Note (optional)')}</label>
              <input
                type="text"
                value={itemNote}
                onChange={(e) => setItemNote(e.target.value)}
                placeholder={t('VD: Xay pha phin vừa', 'e.g. Medium phin grind')}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('Thêm vào giỏ chung', 'Add to Group Cart')}</span>
          </button>
        </form>

        {/* Shared Cart Items + Automatic Bill Split */}
        <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h4 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t(`Danh sách đặt chung (${room.entries.length} dòng)`, `Group Items (${room.entries.length})`)}
            </h4>
            <span className="text-xs font-mono text-[#202020]/65 dark:text-[#F1EFEA]/65 tabular-nums">
              {stats.memberBreakdown.length} {t('người tham gia', 'members')} · {stats.totalKg} kg
            </span>
          </div>

          {room.entries.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-[#202020]/15 dark:border-white/15 text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 space-y-2">
              <p>{t('Chưa có món nào trong phòng gom đơn. Hãy thêm món đầu tiên bên trái hoặc gửi link cho đồng nghiệp!', 'No items yet. Add the first coffee on the left or share the invite link with teammates!')}</p>
            </div>
          ) : (
            <div className="divide-y divide-[#202020]/10 dark:divide-white/10">
              {room.entries.map((entry) => (
                <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                      {entry.memberName} <span className="font-normal opacity-60">·</span>{' '}
                      {lang === 'en' ? entry.nameEn : entry.nameVi}
                    </p>
                    <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      {entry.variantLabel} × {entry.quantity}
                      {entry.note ? ` · ${entry.note}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                      {formatPrice(entry.unitPriceVnd * entry.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveEntry(entry.id)}
                      aria-label="Remove item"
                      className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Per-person Bill Split Table */}
          {stats.memberBreakdown.length > 0 && (
            <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Bảng chia tiền tự động theo từng người', 'Automatic Per-Person Bill Split')}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const lines = stats.memberBreakdown.map(
                      ([name, st]) => `• ${name} (${st.items} món): ${formatVndNumber(st.netVnd)}₫`
                    );
                    await copyShareText(
                      `Đơn gom cà phê ${room.roomName} (${room.code}):\n${lines.join('\n')}\nTổng cộng: ${formatVndNumber(stats.finalTotalVnd)}₫`
                    );
                    showToast(t('Đã sao chép bảng chia tiền để gửi nhóm Zalo!', 'Copied bill split summary!'));
                  }}
                  className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('Chép bảng chia tiền', 'Copy Split')}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {stats.memberBreakdown.map(([name, st]) => (
                  <div
                    key={name}
                    className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold truncate">
                      {name} <span className="opacity-60 font-normal">({st.items})</span>
                    </span>
                    <span className="font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                      {formatPrice(st.netVnd)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Checkout Summary Footer */}
          {room.entries.length > 0 && (
            <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                  {stats.savedVnd > 0
                    ? t(`Đã giảm giá gom nhóm -${stats.discountPct}% (-${formatVndNumber(stats.savedVnd)}₫)`, `Group discount -${stats.discountPct}% (-${formatVndNumber(stats.savedVnd)}₫)`)
                    : t('Tổng cộng đơn nhóm', 'Group Order Total')}
                </p>
                <p className="text-xl font-mono font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                  {formatPrice(stats.finalTotalVnd)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePushAllToCart(false)}
                  className="px-4 py-2.5 rounded-lg border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {t('Đưa vào giỏ', 'Add All to Cart')}
                </button>
                <button
                  type="button"
                  onClick={() => handlePushAllToCart(true)}
                  className="px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{t('Chốt đơn nhóm ngay', 'Checkout Group Order')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
