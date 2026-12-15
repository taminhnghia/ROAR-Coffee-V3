import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Cloud,
  Coins,
  Crown,
  Flame,
  Gift,
  Package,
  Shield,
  Sparkles,
  Swords,
  Ticket,
  X,
  Zap,
} from 'lucide-react';
import {
  ARMORY_CATALOG,
  BUILTIN_ARMORY_VOUCHERS,
  computeArmoryBuffs,
  getArmoryItem,
  getEffectiveRoarPoints,
  rarityMeta,
  type ArmoryItem,
  type ArmorySlot,
  type ArmoryState,
} from '../../lib/gameArmory';
import type { GameRewardClaimRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';

interface RoarArmoryModalProps {
  open: boolean;
  lang: 'vi' | 'en';
  state: ArmoryState;
  memberApiPoints: number | null;
  activeClaims: GameRewardClaimRecord[];
  cloudSynced?: boolean;
  onClose: () => void;
  onUpdateState: (updater: (prev: ArmoryState) => ArmoryState) => void;
  onNotify: (msg: string) => void;
}

const ArmoryIconArt: React.FC<{ iconKey: ArmoryItem['iconKey']; accent: string }> = ({ iconKey, accent }) => {
  switch (iconKey) {
    case 'cue':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <defs>
            <linearGradient id="cueG" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#3B2314" />
              <stop offset="65%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#FDE68A" />
            </linearGradient>
          </defs>
          <path d="M8 40 L40 8" stroke="url(#cueG)" strokeWidth="5" strokeLinecap="round" />
          <circle cx="40" cy="8" r="3" fill="#38BDF8" />
          <circle cx="15" cy="33" r="2" fill="#FDE68A" />
        </svg>
      );
    case 'crossbow':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path d="M10 18 Q24 6 38 18" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="10" y1="18" x2="38" y2="18" stroke="#E2E8F0" strokeWidth="1.5" strokeDasharray="3 2" />
          <line x1="24" y1="9" x2="24" y2="40" stroke="#C6A667" strokeWidth="4" strokeLinecap="round" />
          <polygon points="24,4 19,12 29,12" fill="#FDE68A" />
        </svg>
      );
    case 'blade':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <polygon points="38,6 42,10 19,33 15,29" fill="#FDE68A" stroke={accent} strokeWidth="1.5" />
          <line x1="13" y1="25" x2="23" y2="35" stroke="#C6A667" strokeWidth="4" strokeLinecap="round" />
          <line x1="9" y1="39" x2="16" y2="32" stroke="#78350F" strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="8" cy="40" r="3" fill={accent} />
        </svg>
      );
    case 'dragon_cannon':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect x="8" y="18" width="24" height="12" rx="4" fill="#065F46" stroke="#F59E0B" strokeWidth="2.2" />
          <polygon points="32,16 43,24 32,32" fill="#F59E0B" />
          <circle cx="40" cy="24" r="3.5" fill="#FEF08A" />
          <path d="M12 18 L18 11 L24 18" fill="#F59E0B" />
          <circle cx="17" cy="24" r="2.8" fill="#34D399" />
        </svg>
      );
    case 'cloak':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path d="M16 10 Q24 6 32 10 L38 39 Q24 43 10 39 Z" fill="#14532D" stroke={accent} strokeWidth="2" />
          <circle cx="24" cy="14" r="3.5" fill="#C6A667" />
        </svg>
      );
    case 'panther_armor':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path d="M24 6 L39 12 V25 C39 34 32 40 24 43 C16 40 9 34 9 25 V12 Z" fill="#111312" stroke="#C6A667" strokeWidth="2.4" />
          <path d="M17 20 L21 23 L17 26 M31 20 L27 23 L31 26" stroke="#FDE68A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <circle cx="24" cy="30" r="2.5" fill="#C6A667" />
        </svg>
      );
    case 'dragon_aegis':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path d="M24 5 L40 12 V25 C40 35 33 41 24 44 C15 41 8 35 8 25 V12 Z" fill="#064E3B" stroke="#FDE68A" strokeWidth="2.5" />
          <path d="M24 12 L31 24 L24 36 L17 24 Z" fill="#10B981" stroke="#FDE68A" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="3" fill="#FEF08A" />
        </svg>
      );
    case 'tiger_seal':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <circle cx="24" cy="24" r="16" fill="#431407" stroke={accent} strokeWidth="2.6" />
          <path d="M16 18 L24 24 L32 18 M15 26 L24 31 L33 26" stroke="#FDE68A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'eagle_eye':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path d="M6 24 Q24 8 42 24 Q24 40 6 24 Z" fill="#083344" stroke={accent} strokeWidth="2.4" />
          <circle cx="24" cy="24" r="7" fill={accent} />
          <circle cx="24" cy="24" r="3" fill="#0F172A" />
          <circle cx="26" cy="22" r="1.4" fill="#FFFFFF" />
        </svg>
      );
    case 'sovereign_orb':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <circle cx="24" cy="24" r="15" fill="#4C0519" stroke="#FDE68A" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="9" fill={accent} opacity="0.85" />
          <path d="M12 24 A12 12 0 0 1 36 24" fill="none" stroke="#FEF08A" strokeWidth="2" />
          <circle cx="24" cy="24" r="3.5" fill="#FFFBEB" />
        </svg>
      );
    case 'elixir_2x':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect x="20" y="7" width="8" height="6" rx="1.5" fill="#C6A667" />
          <path d="M19 13 L12 30 A12 12 0 0 0 36 30 L29 13 Z" fill="#78350F" stroke="#F59E0B" strokeWidth="2.2" />
          <text x="24" y="34" textAnchor="middle" fill="#FEF08A" fontSize="11" fontWeight="900">2×</text>
        </svg>
      );
    case 'shield_charm':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path d="M24 8 L37 14 V25 C37 33 31 38 24 41 C17 38 11 33 11 25 V14 Z" fill="#064E3B" stroke="#34D399" strokeWidth="2.4" />
          <path d="M18 24 L22.5 28.5 L31 19" fill="none" stroke="#FEF08A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'coin_magnet':
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <path d="M14 12 V26 A10 10 0 0 0 34 26 V12" fill="none" stroke="#EAB308" strokeWidth="6" strokeLinecap="round" />
          <rect x="11" y="10" width="6" height="6" fill="#F8FAFC" />
          <rect x="31" y="10" width="6" height="6" fill="#F8FAFC" />
          <circle cx="24" cy="18" r="4" fill="#FDE68A" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" className="w-9 h-9">
          <rect x="9" y="16" width="30" height="22" rx="4" fill="#831843" stroke="#FDE68A" strokeWidth="2.4" />
          <line x1="9" y1="24" x2="39" y2="24" stroke="#FDE68A" strokeWidth="2.2" />
          <rect x="21" y="21" width="6" height="7" rx="1.5" fill="#FDE68A" />
        </svg>
      );
  }
};

export const RoarArmoryModal: React.FC<RoarArmoryModalProps> = ({
  open,
  lang,
  state,
  memberApiPoints,
  activeClaims,
  cloudSynced = false,
  onClose,
  onUpdateState,
  onNotify,
}) => {
  const isVi = lang === 'vi';
  const t = (vi: string, en: string) => (isVi ? vi : en);

  const [tab, setTab] = useState<'loadout' | 'shop' | 'consumables' | 'voucher'>('shop');
  const [slotFilter, setSlotFilter] = useState<'all' | 'weapon' | 'armor' | 'relic'>('all');
  const [voucherInput, setVoucherInput] = useState('');
  const [selectedVoucherTargetId, setSelectedVoucherTargetId] = useState<string>('wpn_dragon_cannon');
  const [crateDropItem, setCrateDropItem] = useState<{ item?: ArmoryItem; coinsRefund?: number } | null>(null);

  const buffs = useMemo(() => computeArmoryBuffs(state), [state]);
  const effectivePoints = getEffectiveRoarPoints(state, memberApiPoints);

  const gearShopItems = useMemo(
    () =>
      ARMORY_CATALOG.filter((i) => i.slot !== 'consumable').filter((i) =>
        slotFilter === 'all' ? true : i.slot === slotFilter
      ),
    [slotFilter]
  );

  const consumableItems = useMemo(() => ARMORY_CATALOG.filter((i) => i.slot === 'consumable'), []);
  const voucherUnlockableGear = useMemo(
    () => ARMORY_CATALOG.filter((i) => i.voucherEligible && i.slot !== 'consumable'),
    []
  );

  if (!open) return null;

  const isEquipped = (item: ArmoryItem): boolean => {
    if (item.slot === 'weapon') return state.equipped.weapon === item.id;
    if (item.slot === 'armor') return state.equipped.armor === item.id;
    if (item.slot === 'relic') return state.equipped.relic === item.id;
    return false;
  };

  const handleEquip = (item: ArmoryItem) => {
    if (item.slot === 'consumable') return;
    gameSound.tick();
    onUpdateState((prev) => ({
      ...prev,
      equipped: {
        ...prev.equipped,
        [item.slot]: item.id,
      },
    }));
    onNotify(
      t(`Đã trang bị ${item.nameVi} (+${item.scoreBonusPct}% Điểm)!`, `Equipped ${item.nameEn} (+${item.scoreBonusPct}% Score)!`)
    );
  };

  const handleOpenCrate = (prev: ArmoryState): { next: ArmoryState; drop?: ArmoryItem; refund?: number } => {
    const pool = ARMORY_CATALOG.filter(
      (i) => i.slot !== 'consumable' && i.priceCoins > 0 && !prev.ownedIds.includes(i.id)
    );
    if (pool.length === 0) {
      return {
        next: {
          ...prev,
          roarCoins: prev.roarCoins + 1250,
          history: [
            {
              id: `crate-${Date.now()}`,
              at: Date.now(),
              labelVi: 'Mở Rương Bí Ẩn (Đã đủ kho · Hoàn +1.250 Tiền ROAR)',
              labelEn: 'Mystery Crate (All owned · +1,250 ROAR Coins)',
              deltaText: '+1,250 ROAR',
            },
            ...prev.history,
          ].slice(0, 20),
        },
        refund: 1250,
      };
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    return {
      next: {
        ...prev,
        ownedIds: Array.from(new Set([...prev.ownedIds, chosen.id])),
        equipped: {
          ...prev.equipped,
          [chosen.slot]: chosen.id,
        },
        history: [
          {
            id: `crate-${Date.now()}`,
            at: Date.now(),
            labelVi: `Mở Rương trúng ${chosen.nameVi}`,
            labelEn: `Crate Drop: ${chosen.nameEn}`,
            deltaText: chosen.rarity.toUpperCase(),
          },
          ...prev.history,
        ].slice(0, 20),
      },
      drop: chosen,
    };
  };

  const handlePurchase = (item: ArmoryItem, payWith: 'coins' | 'points') => {
    if (item.slot !== 'consumable' && state.ownedIds.includes(item.id)) {
      handleEquip(item);
      return;
    }

    if (payWith === 'coins') {
      if (state.roarCoins < item.priceCoins) {
        onNotify(
          t(
            `Cần ${item.priceCoins.toLocaleString()} Tiền ROAR (hiện có ${state.roarCoins.toLocaleString()}). Hãy chơi game hoặc quy đổi Điểm ROAR!`,
            `Need ${item.priceCoins.toLocaleString()} ROAR Coins (you have ${state.roarCoins.toLocaleString()}).`
          )
        );
        return;
      }
    } else {
      if (effectivePoints < item.pricePoints) {
        onNotify(
          t(
            `Cần ${item.pricePoints.toLocaleString()} Điểm ROAR (hiện có ${effectivePoints.toLocaleString()} điểm).`,
            `Need ${item.pricePoints.toLocaleString()} ROAR Points (you have ${effectivePoints.toLocaleString()}).`
          )
        );
        return;
      }
    }

    gameSound.reward();

    if (item.consumableEffect === 'crate') {
      let dropResult: { drop?: ArmoryItem; refund?: number } = {};
      onUpdateState((prev) => {
        const deducted: ArmoryState = {
          ...prev,
          roarCoins: payWith === 'coins' ? prev.roarCoins - item.priceCoins : prev.roarCoins,
          guestPoints:
            payWith === 'points' && memberApiPoints === null
              ? Math.max(0, prev.guestPoints - item.pricePoints)
              : prev.guestPoints,
          pointsSpentLocal:
            payWith === 'points' && memberApiPoints !== null
              ? prev.pointsSpentLocal + item.pricePoints
              : prev.pointsSpentLocal,
        };
        const res = handleOpenCrate(deducted);
        dropResult = { drop: res.drop, refund: res.refund };
        return res.next;
      });
      setCrateDropItem({ item: dropResult.drop, coinsRefund: dropResult.refund });
      if (dropResult.drop) {
        onNotify(
          t(
            `Mở Rương thành công! Nhận & trang bị ${dropResult.drop.nameVi}!`,
            `Crate opened! Unlocked & equipped ${dropResult.drop.nameEn}!`
          )
        );
      } else {
        onNotify(t('Kho đã đủ toàn bộ thần binh! Hoàn ngay +1.250 Tiền ROAR.', 'All gear unlocked! Refunded +1,250 ROAR Coins.'));
      }
      return;
    }

    onUpdateState((prev) => {
      const nextCoins = payWith === 'coins' ? prev.roarCoins - item.priceCoins : prev.roarCoins;
      const nextGuestPts =
        payWith === 'points' && memberApiPoints === null
          ? Math.max(0, prev.guestPoints - item.pricePoints)
          : prev.guestPoints;
      const nextLocalSpent =
        payWith === 'points' && memberApiPoints !== null
          ? prev.pointsSpentLocal + item.pricePoints
          : prev.pointsSpentLocal;

      const deltaText =
        payWith === 'coins' ? `-${item.priceCoins.toLocaleString()} Tiền ROAR` : `-${item.pricePoints} Điểm ROAR`;

      if (item.slot === 'consumable') {
        return {
          ...prev,
          roarCoins: nextCoins,
          guestPoints: nextGuestPts,
          pointsSpentLocal: nextLocalSpent,
          consumables: {
            ...prev.consumables,
            [item.id]: (prev.consumables[item.id] || 0) + 1,
          },
          armedConsumables: Array.from(new Set([...prev.armedConsumables, item.id])),
          history: [
            {
              id: `buy-${Date.now()}`,
              at: Date.now(),
              labelVi: `Mua ${item.nameVi}`,
              labelEn: `Bought ${item.nameEn}`,
              deltaText,
            },
            ...prev.history,
          ].slice(0, 20),
        };
      }

      return {
        ...prev,
        roarCoins: nextCoins,
        guestPoints: nextGuestPts,
        pointsSpentLocal: nextLocalSpent,
        ownedIds: Array.from(new Set([...prev.ownedIds, item.id])),
        equipped: {
          ...prev.equipped,
          [item.slot]: item.id,
        },
        history: [
          {
            id: `buy-${Date.now()}`,
            at: Date.now(),
            labelVi: `Sở hữu & trang bị ${item.nameVi}`,
            labelEn: `Unlocked & equipped ${item.nameEn}`,
            deltaText,
          },
          ...prev.history,
        ].slice(0, 20),
      };
    });

    onNotify(
      item.slot === 'consumable'
        ? t(`Đã mua & kích hoạt ${item.nameVi} cho trận kế tiếp!`, `Bought & armed ${item.nameEn} for your next match!`)
        : t(`Sở hữu & trang bị ngay ${item.nameVi}!`, `Unlocked & equipped ${item.nameEn}!`)
    );
  };

  const handleToggleArmConsumable = (item: ArmoryItem) => {
    const qty = state.consumables[item.id] || 0;
    if (qty <= 0) {
      onNotify(t('Bạn chưa có vật phẩm này, hãy mua bên trên!', 'No charges left — buy one above first!'));
      return;
    }
    const armed = state.armedConsumables.includes(item.id);
    gameSound.tick();
    onUpdateState((prev) => ({
      ...prev,
      armedConsumables: armed
        ? prev.armedConsumables.filter((id) => id !== item.id)
        : [...prev.armedConsumables, item.id],
    }));
  };

  const handleConvertPointsToCoins = (pointsAmount: number) => {
    if (effectivePoints < pointsAmount) {
      onNotify(
        t(
          `Cần ít nhất ${pointsAmount} Điểm ROAR để quy đổi.`,
          `Need at least ${pointsAmount} ROAR Points to convert.`
        )
      );
      return;
    }
    const coinsGained = pointsAmount * 12;
    gameSound.coin();
    onUpdateState((prev) => ({
      ...prev,
      roarCoins: prev.roarCoins + coinsGained,
      guestPoints:
        memberApiPoints === null ? Math.max(0, prev.guestPoints - pointsAmount) : prev.guestPoints,
      pointsSpentLocal:
        memberApiPoints !== null ? prev.pointsSpentLocal + pointsAmount : prev.pointsSpentLocal,
      history: [
        {
          id: `conv-${Date.now()}`,
          at: Date.now(),
          labelVi: `Đổi ${pointsAmount} Điểm ROAR → ${coinsGained.toLocaleString()} Tiền ROAR`,
          labelEn: `Converted ${pointsAmount} ROAR Pts → ${coinsGained.toLocaleString()} ROAR Coins`,
          deltaText: `+${coinsGained.toLocaleString()} Tiền ROAR`,
        },
        ...prev.history,
      ].slice(0, 20),
    }));
    onNotify(
      t(
        `Quy đổi thành công +${coinsGained.toLocaleString()} Tiền ROAR!`,
        `Converted +${coinsGained.toLocaleString()} ROAR Coins!`
      )
    );
  };

  const handleRedeemVoucherCode = (rawCode: string, targetItemId?: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      onNotify(t('Vui lòng nhập mã Voucher ROAR.', 'Please enter a ROAR Voucher code.'));
      return;
    }
    if (state.redeemedVouchers.includes(code)) {
      onNotify(t(`Mã ${code} đã được sử dụng trong Kho Vũ Khí.`, `Voucher ${code} has already been redeemed.`));
      return;
    }

    const builtin = BUILTIN_ARMORY_VOUCHERS[code];
    const matchedClaim = activeClaims.find(
      (c) => (c.promo_code || c.claim_code || '').toUpperCase() === code
    );

    if (!builtin && !matchedClaim && !code.startsWith('ROAR')) {
      onNotify(
        t(
          'Mã Voucher chưa hợp lệ. Hãy dùng mã quà tặng bạn trúng từ game hoặc mã sự kiện như ROARARMORY, LONGTHANGLONG, BAODEN2026!',
          'Invalid voucher. Use any won game voucher or event codes like ROARARMORY, LONGTHANGLONG, BAODEN2026!'
        )
      );
      return;
    }

    gameSound.stageClear();

    if (builtin) {
      onUpdateState((prev) => {
        const nextOwned = builtin.unlockItemId
          ? Array.from(new Set([...prev.ownedIds, builtin.unlockItemId]))
          : prev.ownedIds;
        const unlockedGear = getArmoryItem(builtin.unlockItemId);
        const nextEquipped = unlockedGear && unlockedGear.slot !== 'consumable'
          ? { ...prev.equipped, [unlockedGear.slot]: unlockedGear.id }
          : prev.equipped;
        const nextConsumables = builtin.bonusConsumableId
          ? {
              ...prev.consumables,
              [builtin.bonusConsumableId]: (prev.consumables[builtin.bonusConsumableId] || 0) + 1,
            }
          : prev.consumables;
        return {
          ...prev,
          roarCoins: prev.roarCoins + builtin.coins,
          ownedIds: nextOwned,
          equipped: nextEquipped,
          consumables: nextConsumables,
          redeemedVouchers: [...prev.redeemedVouchers, code],
          history: [
            {
              id: `vch-${Date.now()}`,
              at: Date.now(),
              labelVi: `Đổi Voucher ${code}: ${builtin.labelVi}`,
              labelEn: `Redeemed ${code}: ${builtin.labelEn}`,
              deltaText: `+${builtin.coins.toLocaleString()} ROAR`,
            },
            ...prev.history,
          ].slice(0, 20),
        };
      });
      setVoucherInput('');
      onNotify(isVi ? builtin.labelVi : builtin.labelEn);
      return;
    }

    // Redeem player's own game voucher or ROAR* voucher directly into selected legendary gear or +1,500 Tiền ROAR
    const chosenGear = getArmoryItem(targetItemId || selectedVoucherTargetId);
    const unlockGear = chosenGear && chosenGear.slot !== 'consumable' && !state.ownedIds.includes(chosenGear.id) ? chosenGear : null;

    onUpdateState((prev) => ({
      ...prev,
      roarCoins: prev.roarCoins + (unlockGear ? 500 : 1500),
      ownedIds: unlockGear ? Array.from(new Set([...prev.ownedIds, unlockGear.id])) : prev.ownedIds,
      equipped:
        unlockGear && unlockGear.slot !== 'consumable'
          ? { ...prev.equipped, [unlockGear.slot]: unlockGear.id }
          : prev.equipped,
      redeemedVouchers: [...prev.redeemedVouchers, code],
      history: [
        {
          id: `vch-${Date.now()}`,
          at: Date.now(),
          labelVi: unlockGear
            ? `Đổi Voucher ${code} mở khóa ${unlockGear.nameVi} + 500 Tiền ROAR`
            : `Đổi Voucher ${code} nhận +1.500 Tiền ROAR`,
          labelEn: unlockGear
            ? `Voucher ${code} unlocked ${unlockGear.nameEn} + 500 ROAR Coins`
            : `Voucher ${code} granted +1,500 ROAR Coins`,
          deltaText: unlockGear ? 'UNLOCKED' : '+1,500 ROAR',
        },
        ...prev.history,
      ].slice(0, 20),
    }));
    setVoucherInput('');
    onNotify(
      unlockGear
        ? t(`Đổi Voucher thành công! Đã trang bị ${unlockGear.nameVi} + 500 Tiền ROAR!`, `Voucher redeemed! Equipped ${unlockGear.nameEn} + 500 ROAR Coins!`)
        : t(`Đổi Voucher ${code} thành công! Nhận +1.500 Tiền ROAR!`, `Voucher ${code} redeemed for +1,500 ROAR Coins!`)
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92svh] overflow-hidden rounded-2xl bg-[#0B1C14] text-[#F8F5EF] border border-[#C6A667]/45 shadow-2xl flex flex-col">
        {/* Top Armory Header & Dual Currency Bar */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-gradient-to-r from-[#003D25] via-[#072B1C] to-[#0B1C14] border-b border-[#C6A667]/30 space-y-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#C6A667] flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  <span>{t('ROAR ARMORY · KHO VŨ KHÍ 53 GAMES', 'ROAR ARMORY · 53 GAMES GEAR SHOP')}</span>
                </p>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                    cloudSynced
                      ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                      : 'bg-white/10 border-white/15 text-white/75'
                  }`}
                >
                  <Cloud className="w-3 h-3" />
                  <span>
                    {cloudSynced
                      ? t('Đã đồng bộ ROAR Cloud', 'ROAR Cloud Synced')
                      : t('Lưu thiết bị · ĐN để đồng bộ Cloud', 'Local · Sign in for Cloud Sync')}
                  </span>
                </span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
                {t('Trang Bị Thần Binh — Tăng Điểm & Nhân Tiền ROAR', 'Equip Sovereign Gear — Boost Score & ROAR Coins')}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Armory"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Dual Currency Wallet + Active Combat Power */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {/* Tiền ROAR */}
            <div className="rounded-xl bg-black/30 border border-[#C6A667]/35 px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-white/60 font-semibold">
                  {t('Tiền ROAR (In-Game)', 'ROAR Coins')}
                </div>
                <div className="font-mono text-base font-black text-[#FDE68A] tabular-nums flex items-center gap-1">
                  <Coins className="w-4 h-4 text-[#C6A667] shrink-0" />
                  <span>{state.roarCoins.toLocaleString()}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleConvertPointsToCoins(25)}
                title={t('Quy đổi 25 Điểm ROAR lấy 300 Tiền ROAR', 'Convert 25 ROAR Points into 300 ROAR Coins')}
                className="px-2 py-1 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/35 border border-[#C6A667]/40 text-[10px] font-bold text-[#FDE68A] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowRightLeft className="w-3 h-3" />
                <span>25đ→300</span>
              </button>
            </div>

            {/* Điểm ROAR (Member Points) */}
            <div className="rounded-xl bg-black/30 border border-emerald-400/30 px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-white/60 font-semibold">
                  {memberApiPoints !== null
                    ? t('Điểm Thành Viên ROAR', 'Member ROAR Points')
                    : t('Điểm ROAR Tích Lũy', 'ROAR Points Wallet')}
                </div>
                <div className="font-mono text-base font-black text-emerald-300 tabular-nums flex items-center gap-1">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{effectivePoints.toLocaleString()} {t('điểm', 'pts')}</span>
                </div>
              </div>
              <span className="text-[10px] font-mono text-emerald-200/75 whitespace-nowrap">
                {t('Mua trực tiếp', 'Spendable')}
              </span>
            </div>

            {/* Active Buff Summary */}
            <div className="rounded-xl bg-[#C6A667]/15 border border-[#C6A667]/45 px-3 py-2 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#FDE68A]/80 font-semibold">
                  {t('Lực Chiến Hiện Tại', 'Active Loadout Power')}
                </div>
                <div className="font-mono text-base font-black text-white tabular-nums flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{buffs.totalPower.toLocaleString()}</span>
                </div>
              </div>
              <div className="text-right font-mono text-[10px] leading-tight">
                <div className="text-emerald-300 font-bold">
                  ×{buffs.scoreMultiplier.toFixed(2)} {t('Điểm', 'Score')}
                </div>
                <div className="text-[#FDE68A] font-bold">
                  ×{buffs.coinMultiplier.toFixed(2)} {t('Tiền ROAR', 'Coins')}
                </div>
              </div>
            </div>
          </div>

          {/* 4 Armory Navigation Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
            {(
              [
                { id: 'shop', icon: <Swords className="w-3.5 h-3.5" />, vi: 'Cửa Hàng Vũ Khí & Giáp', en: 'Weapon & Gear Shop' },
                { id: 'loadout', icon: <Shield className="w-3.5 h-3.5" />, vi: 'Trang Bị Đang Dùng', en: 'Active Loadout' },
                { id: 'consumables', icon: <Zap className="w-3.5 h-3.5" />, vi: 'Vật Phẩm & Rương Bí Ẩn', en: 'Boosters & Crate' },
                { id: 'voucher', icon: <Ticket className="w-3.5 h-3.5" />, vi: 'Đổi Voucher Lấy Vũ Khí', en: 'Redeem Voucher' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  gameSound.tick();
                  setTab(item.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors border ${
                  tab === item.id
                    ? 'bg-[#C6A667] text-[#111111] border-[#FDE68A]'
                    : 'bg-white/8 text-white/85 border-white/10 hover:bg-white/15'
                }`}
              >
                {item.icon}
                <span>{t(item.vi, item.en)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {/* Crate Drop Banner */}
          {crateDropItem && (
            <div className="rounded-xl bg-gradient-to-r from-amber-500/20 via-[#C6A667]/20 to-emerald-500/20 border border-[#FDE68A]/60 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-black/40 border border-[#FDE68A]/50 flex items-center justify-center shrink-0">
                  {crateDropItem.item ? (
                    <ArmoryIconArt iconKey={crateDropItem.item.iconKey} accent={crateDropItem.item.accentColor} />
                  ) : (
                    <Coins className="w-6 h-6 text-[#FDE68A]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE68A]">
                    {t('MỞ RƯƠNG VŨ KHÍ THÀNH CÔNG!', 'MYSTERY CRATE UNLOCKED!')}
                  </p>
                  <p className="text-sm font-bold text-white truncate">
                    {crateDropItem.item
                      ? `${isVi ? crateDropItem.item.nameVi : crateDropItem.item.nameEn} (+${crateDropItem.item.scoreBonusPct}% ${t('Điểm', 'Score')})`
                      : `+${crateDropItem.coinsRefund?.toLocaleString()} ${t('Tiền ROAR', 'ROAR Coins')}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCrateDropItem(null)}
                className="text-xs font-bold text-white/75 hover:text-white cursor-pointer px-2 py-1"
              >
                ✕
              </button>
            </div>
          )}

          {/* TAB 1: WEAPON & GEAR SHOP */}
          {tab === 'shop' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { k: 'all', vi: 'Tất cả (10)', en: 'All (10)' },
                      { k: 'weapon', vi: 'Vũ Khí Chủ Lực', en: 'Weapons' },
                      { k: 'armor', vi: 'Giáp & Khiên', en: 'Armor' },
                      { k: 'relic', vi: 'Ấn Linh Vật', en: 'Relics' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.k}
                      type="button"
                      onClick={() => setSlotFilter(f.k)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer whitespace-nowrap transition-colors border ${
                        slotFilter === f.k
                          ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50'
                          : 'bg-white/5 text-white/70 border-white/10 hover:text-white'
                      }`}
                    >
                      {t(f.vi, f.en)}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-white/60">
                  {t('Đã sở hữu:', 'Owned:')} <strong className="text-[#FDE68A]">{state.ownedIds.length}/10</strong>
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {gearShopItems.map((item) => {
                  const owned = state.ownedIds.includes(item.id);
                  const equipped = isEquipped(item);
                  const rMeta = rarityMeta(item.rarity);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl bg-[#11261C] border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                        equipped ? 'border-[#FDE68A] bg-[#143023]' : rMeta.borderClass
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-xl bg-black/40 border border-white/12 flex items-center justify-center shrink-0">
                          <ArmoryIconArt iconKey={item.iconKey} accent={item.accentColor} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider border ${rMeta.badgeClass}`}>
                              {isVi ? rMeta.labelVi : rMeta.labelEn}
                            </span>
                            <span className="font-mono text-[10px] font-bold text-[#FDE68A] tabular-nums">
                              ⚡ {item.power} PWR
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-white leading-snug">
                            {isVi ? item.nameVi : item.nameEn}
                          </h3>
                          <p className="text-[11px] text-white/70 leading-relaxed">
                            {isVi ? item.descVi : item.descEn}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 font-mono text-[10px] font-bold">
                            <span className="text-emerald-300">+{item.scoreBonusPct}% {t('Điểm', 'Score')}</span>
                            <span className="text-[#FDE68A]">+{item.coinBonusPct}% {t('Tiền ROAR', 'Coins')}</span>
                            <span className="text-sky-300">+{item.luckBonusPct}% {t('Vận may', 'Luck')}</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center gap-1.5">
                        {owned ? (
                          <button
                            type="button"
                            onClick={() => handleEquip(item)}
                            disabled={equipped}
                            className={`w-full py-2 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                              equipped
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 cursor-default'
                                : 'bg-[#C6A667] hover:bg-[#d8ba7a] text-[#111111] cursor-pointer'
                            }`}
                          >
                            {equipped ? <Check className="w-3.5 h-3.5" /> : <Swords className="w-3.5 h-3.5" />}
                            <span>{equipped ? t('Đang trang bị chiến đấu', 'Currently Equipped') : t('Trang bị ngay', 'Equip Now')}</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handlePurchase(item, 'coins')}
                              className="flex-1 py-2 px-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d8ba7a] text-[#111111] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Coins className="w-3.5 h-3.5 shrink-0" />
                              <span>{item.priceCoins.toLocaleString()} {t('Tiền ROAR', 'Coins')}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePurchase(item, 'points')}
                              className="flex-1 py-2 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Sparkles className="w-3.5 h-3.5 shrink-0" />
                              <span>{item.pricePoints} {t('Điểm ROAR', 'Pts')}</span>
                            </button>
                            {item.voucherEligible && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedVoucherTargetId(item.id);
                                  setTab('voucher');
                                }}
                                title={t('Dùng Voucher mở khóa trang bị này', 'Unlock with Voucher')}
                                className="py-2 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[#FDE68A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Ticket className="w-3.5 h-3.5" />
                                <span>Voucher</span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: ACTIVE LOADOUT */}
          {tab === 'loadout' && (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                {(
                  [
                    { slot: 'weapon' as ArmorySlot, titleVi: 'Vũ Khí Chủ Lực', titleEn: 'Primary Weapon', item: buffs.equippedWeapon },
                    { slot: 'armor' as ArmorySlot, titleVi: 'Giáp & Khiên Bảo Hộ', titleEn: 'Armor & Aegis', item: buffs.equippedArmor },
                    { slot: 'relic' as ArmorySlot, titleVi: 'Ấn Linh Vật ROAR', titleEn: 'Mascot Relic', item: buffs.equippedRelic },
                  ]
                ).map((entry) => (
                  <div
                    key={entry.slot}
                    className="rounded-xl bg-[#11261C] border border-[#C6A667]/35 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#C6A667]">
                        {t(entry.titleVi, entry.titleEn)}
                      </span>
                      {entry.item ? (
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-black/40 border border-[#C6A667]/40 flex items-center justify-center shrink-0">
                            <ArmoryIconArt iconKey={entry.item.iconKey} accent={entry.item.accentColor} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white leading-snug">
                              {isVi ? entry.item.nameVi : entry.item.nameEn}
                            </p>
                            <p className="font-mono text-[11px] text-emerald-300 font-bold">
                              +{entry.item.scoreBonusPct}% {t('Điểm', 'Score')} · +{entry.item.coinBonusPct}% {t('Tiền', 'Coins')}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="py-3 text-xs text-white/55">
                          {t('Chưa trang bị ô này — vào Cửa Hàng để mua!', 'Empty slot — visit the Shop to equip!')}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSlotFilter(entry.slot as 'weapon' | 'armor' | 'relic');
                        setTab('shop');
                      }}
                      className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-xs font-bold text-[#FDE68A] cursor-pointer"
                    >
                      {entry.item ? t('Đổi trang bị khác', 'Swap Gear') : t('Mua trang bị ngay →', 'Shop Now →')}
                    </button>
                  </div>
                ))}
              </div>

              {/* Armed Boosters for Next Match */}
              <div className="rounded-xl bg-black/25 border border-white/12 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#FDE68A] inline-flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" />
                    <span>{t('Vật phẩm hỗ trợ kích hoạt cho trận tới', 'Armed Boosters for Next Match')}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('consumables')}
                    className="text-[11px] font-bold text-emerald-300 hover:underline cursor-pointer"
                  >
                    {t('Mua thêm vật phẩm →', 'Buy Boosters →')}
                  </button>
                </div>
                <div className="grid sm:grid-cols-3 gap-2">
                  {consumableItems
                    .filter((c) => c.consumableEffect !== 'crate')
                    .map((item) => {
                      const qty = state.consumables[item.id] || 0;
                      const armed = state.armedConsumables.includes(item.id) && qty > 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleToggleArmConsumable(item)}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            armed
                              ? 'bg-[#C6A667]/20 border-[#FDE68A] text-white'
                              : 'bg-white/5 border-white/10 text-white/75 hover:bg-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{isVi ? item.nameVi : item.nameEn}</div>
                            <div className="text-[10px] font-mono text-[#FDE68A]">
                              {t('Còn:', 'Qty:')} {qty} · {armed ? t('ĐANG BẬT', 'ARMED') : t('Bấm để bật', 'Tap to arm')}
                            </div>
                          </div>
                          {armed && <Check className="w-4 h-4 text-[#FDE68A] shrink-0" />}
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Recent Armory Log */}
              {state.history.length > 0 && (
                <div className="rounded-xl bg-black/20 border border-white/10 p-3.5 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                    {t('Lịch sử giao dịch Kho Vũ Khí gần đây', 'Recent Armory Activity')}
                  </p>
                  <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
                    {state.history.slice(0, 6).map((h) => (
                      <div key={h.id} className="text-[11px] flex items-center justify-between gap-2 text-white/80">
                        <span className="truncate">{isVi ? h.labelVi : h.labelEn}</span>
                        <span className="font-mono text-[10px] font-bold text-[#FDE68A] whitespace-nowrap">{h.deltaText}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CONSUMABLES & MYSTERY CRATE */}
          {tab === 'consumables' && (
            <div className="grid sm:grid-cols-2 gap-3">
              {consumableItems.map((item) => {
                const qty = state.consumables[item.id] || 0;
                const armed = state.armedConsumables.includes(item.id) && qty > 0;
                const rMeta = rarityMeta(item.rarity);
                const isCrate = item.consumableEffect === 'crate';
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl bg-[#11261C] border p-3.5 flex flex-col justify-between gap-3 ${rMeta.borderClass}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-xl bg-black/40 border border-white/12 flex items-center justify-center shrink-0">
                        <ArmoryIconArt iconKey={item.iconKey} accent={item.accentColor} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-wider border ${rMeta.badgeClass}`}>
                            {isVi ? rMeta.labelVi : rMeta.labelEn}
                          </span>
                          {!isCrate && (
                            <span className="font-mono text-[11px] font-bold text-emerald-300">
                              {t('Đang có:', 'Owned:')} ×{qty}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-white">{isVi ? item.nameVi : item.nameEn}</h3>
                        <p className="text-[11px] text-white/75 leading-relaxed">{isVi ? item.descVi : item.descEn}</p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/10 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePurchase(item, 'coins')}
                          className="flex-1 py-2 px-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d8ba7a] text-[#111111] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          {isCrate ? <Package className="w-3.5 h-3.5" /> : <Coins className="w-3.5 h-3.5" />}
                          <span>
                            {isCrate ? t('Mở ngay · ', 'Open · ') : ''}
                            {item.priceCoins.toLocaleString()} {t('Tiền ROAR', 'Coins')}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePurchase(item, 'points')}
                          className="flex-1 py-2 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{item.pricePoints} {t('Điểm ROAR', 'Pts')}</span>
                        </button>
                      </div>
                      {!isCrate && qty > 0 && (
                        <button
                          type="button"
                          onClick={() => handleToggleArmConsumable(item)}
                          className={`w-full py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                            armed
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                              : 'bg-white/8 border-white/15 text-white/80 hover:bg-white/15'
                          }`}
                        >
                          {armed
                            ? t('✓ Đã kích hoạt cho trận đấu kế tiếp (Bấm để hủy)', '✓ Armed for Next Match (Tap to disarm)')
                            : t('Kích hoạt dùng cho trận đấu kế tiếp', 'Arm for Next Match')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: REDEEM VOUCHER FOR WEAPONS / TIỀN ROAR */}
          {tab === 'voucher' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#11261C] border border-[#C6A667]/40 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Gift className="w-5 h-5 text-[#FDE68A] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {t('Nhập mã Voucher ROAR để nhận Vũ Khí Huyền Thoại hoặc Tiền ROAR', 'Redeem a ROAR Voucher for Legendary Gear or ROAR Coins')}
                    </h3>
                    <p className="text-[11px] text-white/70 mt-0.5">
                      {t(
                        'Bạn có thể nhập mã quà tặng sự kiện bên dưới hoặc dùng trực tiếp các Voucher đã trúng từ 53 mini-games để mở khóa trang bị cấp Sử Thi – Thần Thoại!',
                        'Enter an event voucher code below or exchange any active voucher you won from ROAR games to unlock Epic–Mythic gear!'
                      )}
                    </p>
                  </div>
                </div>

                {/* Target Gear Picker for Generic / Won Vouchers */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-[#FDE68A]">
                    {t('Chọn thần binh muốn mở khóa khi đổi Voucher cá nhân:', 'Choose target gear when redeeming personal vouchers:')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {voucherUnlockableGear.map((g) => {
                      const owned = state.ownedIds.includes(g.id);
                      const active = selectedVoucherTargetId === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSelectedVoucherTargetId(g.id)}
                          className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#C6A667]/25 border-[#FDE68A] text-white'
                              : 'bg-black/25 border-white/10 text-white/75 hover:border-white/25'
                          }`}
                        >
                          <div className="truncate font-bold">{isVi ? g.nameVi : g.nameEn}</div>
                          <div className="text-[10px] text-emerald-300 font-mono">
                            {owned ? t('Đã sở hữu (+1.500 Tiền)', 'Owned (+1,500 Coins)') : `+${g.scoreBonusPct}% ${t('Điểm', 'Score')}`}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Manual Code Input */}
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    placeholder={t('Nhập mã Voucher (VD: ROARARMORY, LONGTHANGLONG...)', 'Enter Voucher code (e.g. ROARARMORY, LONGTHANGLONG...)')}
                    className="flex-1 rounded-lg bg-black/40 border border-white/20 px-3 py-2.5 text-xs font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-[#C6A667]"
                  />
                  <button
                    type="button"
                    onClick={() => handleRedeemVoucherCode(voucherInput)}
                    className="px-4 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d8ba7a] text-[#111111] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Crown className="w-4 h-4" />
                    <span>{t('Đổi Voucher ngay', 'Redeem Voucher')}</span>
                  </button>
                </div>

                {/* Quick Event Codes */}
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">
                    {t('Mã Voucher sự kiện ROAR đang mở (bấm để đổi 1 chạm):', 'Active ROAR Event Vouchers (1-tap redeem):')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(BUILTIN_ARMORY_VOUCHERS).map(([code, meta]) => {
                      const used = state.redeemedVouchers.includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          disabled={used}
                          onClick={() => handleRedeemVoucherCode(code)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono font-bold inline-flex items-center gap-1.5 transition-colors ${
                            used
                              ? 'bg-white/5 border-white/10 text-white/35 line-through cursor-not-allowed'
                              : 'bg-[#00552B]/60 hover:bg-[#00552B] border-[#C6A667]/45 text-[#FDE68A] cursor-pointer'
                          }`}
                          title={isVi ? meta.labelVi : meta.labelEn}
                        >
                          <Ticket className="w-3 h-3" />
                          <span>{code}</span>
                          {used && <Check className="w-3 h-3 text-emerald-400" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Player's Own Claimed Game Vouchers */}
              {activeClaims.length > 0 && (
                <div className="rounded-xl bg-black/25 border border-white/12 p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#FDE68A]">
                    {t('Đổi nhanh bằng Voucher trong Túi Quà của bạn:', 'Exchange Your Won Game Vouchers:')}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {activeClaims
                      .filter((c) => c.status === 'active' && (c.promo_code || c.claim_code))
                      .slice(0, 6)
                      .map((cl) => {
                        const code = (cl.promo_code || cl.claim_code || '').toUpperCase();
                        const used = state.redeemedVouchers.includes(code);
                        return (
                          <div
                            key={cl.id}
                            className="rounded-lg bg-white/5 border border-white/10 p-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {isVi ? cl.reward_label_vi : cl.reward_label_en}
                              </p>
                              <code className="text-[10px] font-mono text-[#C6A667]">{code}</code>
                            </div>
                            <button
                              type="button"
                              disabled={used}
                              onClick={() => handleRedeemVoucherCode(code, selectedVoucherTargetId)}
                              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold whitespace-nowrap ${
                                used
                                  ? 'bg-white/10 text-white/40 cursor-not-allowed'
                                  : 'bg-[#C6A667] hover:bg-[#d8ba7a] text-[#111111] cursor-pointer'
                              }`}
                            >
                              {used ? t('Đã đổi', 'Used') : t('Đổi trang bị', 'Swap Gear')}
                            </button>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
