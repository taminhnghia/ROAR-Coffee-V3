import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Copy,
  Dices,
  Download,
  Flame,
  Headphones,
  IdCard,
  Package,
  Plus,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { AdaptiveLogo } from './AdaptiveLogo';
import { formatDotNumber, printIsolatedHtml, VndNumberInput } from './fnb/fnbPrintUtils';
import {
  CaffeineBudgetTrackerTool,
  MoodDrinkPickerTool,
  RoarFocusCafeTool,
} from './UserCoffeeUtilitiesPart2';
import { CommunityUtilityBridgeBar, type CommunityBridgeLink } from './CommunityUtilityBridgeBar';

export type UserUtilityKey =
  | 'bill_splitter'
  | 'bean_vault'
  | 'brew_card'
  | 'caffeine_budget'
  | 'focus_cafe'
  | 'mood_picker';

const VIETQR_BANKS = [
  { bin: 'VCB', name: 'Vietcombank' },
  { bin: 'TCB', name: 'Techcombank' },
  { bin: 'MB', name: 'MB Bank' },
  { bin: 'ACB', name: 'ACB' },
  { bin: 'BIDV', name: 'BIDV' },
  { bin: 'ICB', name: 'VietinBank' },
  { bin: 'VPB', name: 'VPBank' },
  { bin: 'TPB', name: 'TPBank' },
  { bin: 'VBA', name: 'Agribank' },
  { bin: 'STB', name: 'Sacombank' },
];

function buildLocalizedPath(pathname: string, targetPath: string): string {
  if (pathname.startsWith('/en/') || pathname === '/en') return `/en${targetPath}`;
  if (pathname.startsWith('/vi/') || pathname === '/vi') return `/vi${targetPath}`;
  return targetPath;
}

// ============================================================================
// USER UTILITY 1: OFFICE COFFEE BILL SPLITTER + INDIVIDUAL VIETQR
// ============================================================================
interface OfficeOrderPerson {
  id: string;
  name: string;
  drink: string;
  price: number;
  paid: boolean;
}

const DEFAULT_GROUP_MEMBERS: OfficeOrderPerson[] = [
  { id: 'p-1', name: 'Minh Quân', drink: 'Cà phê Sữa Đá ROAR (L)', price: 36000, paid: false },
  { id: 'p-2', name: 'Thu Hà', drink: 'Bạc Xỉu 3 Tầng (ít đường)', price: 35000, paid: false },
  { id: 'p-3', name: 'Hoàng Nam', drink: 'Cold Brew Cam Sả', price: 45000, paid: false },
  { id: 'p-4', name: 'Khánh Linh', drink: 'Cà phê Kem Muối', price: 39000, paid: false },
];

const SPLITTER_STORAGE_KEY = 'roar_user_office_splitter_v1';

export const OfficeBillSplitterTool: React.FC = () => {
  const [groupTitle, setGroupTitle] = useState('Kèo Cà Phê Sáng Team');
  const [bankBin, setBankBin] = useState('VCB');
  const [bankAccount, setBankAccount] = useState('1029384756');
  const [bankHolder, setBankHolder] = useState('NGUYEN MINH QUAN');
  const [shippingFee, setShippingFee] = useState(18000);
  const [voucherDiscount, setVoucherDiscount] = useState(30000);
  const [splitMode, setSplitMode] = useState<'proportional' | 'even'>('proportional');
  const [members, setMembers] = useState<OfficeOrderPerson[]>(DEFAULT_GROUP_MEMBERS);

  const [newName, setNewName] = useState('');
  const [newDrink, setNewDrink] = useState('Cà phê Sữa Đá');
  const [newPrice, setNewPrice] = useState(32000);
  const [selectedQrId, setSelectedQrId] = useState<string | null>(DEFAULT_GROUP_MEMBERS[0].id);
  const [copiedSummary, setCopiedSummary] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SPLITTER_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.groupTitle) setGroupTitle(parsed.groupTitle);
      if (parsed.bankBin) setBankBin(parsed.bankBin);
      if (parsed.bankAccount) setBankAccount(parsed.bankAccount);
      if (parsed.bankHolder) setBankHolder(parsed.bankHolder);
      if (typeof parsed.shippingFee === 'number') setShippingFee(parsed.shippingFee);
      if (typeof parsed.voucherDiscount === 'number') setVoucherDiscount(parsed.voucherDiscount);
      if (Array.isArray(parsed.members) && parsed.members.length > 0) setMembers(parsed.members);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SPLITTER_STORAGE_KEY,
        JSON.stringify({ groupTitle, bankBin, bankAccount, bankHolder, shippingFee, voucherDiscount, members })
      );
    } catch {
      // ignore
    }
  }, [groupTitle, bankBin, bankAccount, bankHolder, shippingFee, voucherDiscount, members]);

  const rawDrinksTotal = useMemo(() => members.reduce((s, m) => s + Math.max(0, m.price), 0), [members]);
  const finalBillTotal = Math.max(0, rawDrinksTotal + shippingFee - voucherDiscount);

  const shares = useMemo(() => {
    const count = Math.max(1, members.length);
    const netDelta = shippingFee - voucherDiscount;
    return members.map((m) => {
      const ratio = rawDrinksTotal > 0 ? m.price / rawDrinksTotal : 1 / count;
      const shareDelta = splitMode === 'proportional' ? netDelta * ratio : netDelta / count;
      const exactPay = Math.max(0, Math.round((m.price + shareDelta) / 100) * 100);
      return { ...m, shareDelta: Math.round(shareDelta), finalPay: exactPay };
    });
  }, [members, rawDrinksTotal, shippingFee, voucherDiscount, splitMode]);

  const paidCount = shares.filter((s) => s.paid).length;
  const collectedTotal = shares.filter((s) => s.paid).reduce((s, x) => s + x.finalPay, 0);

  const activeQrMember = useMemo(
    () => shares.find((s) => s.id === selectedQrId) || shares[0] || null,
    [shares, selectedQrId]
  );

  const buildMemberVietQr = (member: { name: string; finalPay: number }) => {
    if (!bankAccount.trim() || member.finalPay <= 0) return '';
    const cleanName = member.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9 ]/g, '');
    const addInfo = encodeURIComponent(`Cafe ${cleanName}`.slice(0, 40));
    const accName = encodeURIComponent(bankHolder.trim() || 'CHU XI');
    return `https://img.vietqr.io/image/${encodeURIComponent(bankBin)}-${encodeURIComponent(bankAccount.trim())}-compact2.png?amount=${member.finalPay}&addInfo=${addInfo}&accountName=${accName}`;
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const item: OfficeOrderPerson = {
      id: `p-${Date.now()}`,
      name: newName.trim(),
      drink: newDrink.trim() || 'Cà phê',
      price: Math.max(0, newPrice),
      paid: false,
    };
    setMembers((prev) => [...prev, item]);
    setSelectedQrId(item.id);
    setNewName('');
  };

  const handleCopyZaloSummary = () => {
    const lines = [
      `☕ ${groupTitle.toUpperCase()}`,
      `Tổng đơn: ${formatDotNumber(finalBillTotal)}đ (Ship +${formatDotNumber(shippingFee)}đ · Giảm -${formatDotNumber(voucherDiscount)}đ)`,
      `STK chủ xị: ${bankBin} ${bankAccount} (${bankHolder})`,
      '---',
      ...shares.map(
        (s, idx) =>
          `${idx + 1}. ${s.name} (${s.drink}): ${formatDotNumber(s.finalPay)}đ ${s.paid ? '✅ Đã CK' : '⏳ Chưa CK'}`
      ),
    ];
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 1800);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Group Setup & Member List */}
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-2">
                <Users className="w-4 h-4" />
                Chia Tiền Cà Phê Nhóm Văn Phòng + VietQR Từng Người
              </h2>
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                Tự chia chuẩn phí ship &amp; mã giảm giá cho từng đồng nghiệp, sinh mã VietQR riêng đúng từng trăm đồng để quét trả chủ xị.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyZaloSummary}
              className="px-3.5 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedSummary ? <Check className="w-3.5 h-3.5 text-[#E6C987]" /> : <Copy className="w-3.5 h-3.5 text-[#E6C987]" />}
              {copiedSummary ? 'Đã copy gửi Zalo!' : 'Copy bảng gửi Zalo'}
            </button>
          </div>

          {/* Host Bank & Order Adjustments */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input
              type="text"
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="Tên nhóm / kèo"
              className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-semibold"
            />
            <select
              value={bankBin}
              onChange={(e) => setBankBin(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            >
              {VIETQR_BANKS.map((b) => (
                <option key={b.bin} value={b.bin}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              placeholder="STK chủ xị"
              className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
            />
            <input
              type="text"
              value={bankHolder}
              onChange={(e) => setBankHolder(e.target.value)}
              placeholder="Tên chủ TK"
              className="px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] uppercase"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-xs">
            <div>
              <label className="block font-semibold opacity-70 mb-1">Phí giao hàng (+)</label>
              <VndNumberInput
                value={shippingFee}
                onChangeValue={setShippingFee}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-70 mb-1">Mã giảm giá / Voucher (-)</label>
              <VndNumberInput
                value={voucherDiscount}
                onChangeValue={setVoucherDiscount}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-70 mb-1">Cách chia Ship &amp; Giảm giá</label>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setSplitMode('proportional')}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    splitMode === 'proportional'
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#131F19] border border-[#202020]/15'
                  }`}
                >
                  Theo tỷ lệ món
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode('even')}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    splitMode === 'even'
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#131F19] border border-[#202020]/15'
                  }`}
                >
                  Chia đều người
                </button>
              </div>
            </div>
          </div>

          {/* 1-Tap ROAR Quick-Add Menu Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#003D25] dark:text-[#C6A667]">
              <span>Chọn nhanh menu ROAR văn phòng (1 chạm điền món &amp; giá)</span>
              <span className="opacity-65 hidden sm:inline">Nếu đã gõ tên đồng nghiệp sẽ tự thêm luôn</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {[
                { drink: 'Cà Phê Sữa Đá ROAR', price: 36000 },
                { drink: 'Cà Phê Kem Muối', price: 39000 },
                { drink: 'Cold Brew Cam Sả', price: 45000 },
                { drink: 'Bạc Xỉu Signature', price: 38000 },
                { drink: 'Hạt Điều Rang Củi 200g', price: 95000 },
                { drink: 'Hộp 10 Phin Giấy ROAR', price: 125000 },
              ].map((preset) => (
                <button
                  key={preset.drink}
                  type="button"
                  onClick={() => {
                    if (newName.trim()) {
                      const item: OfficeOrderPerson = {
                        id: `p-${Date.now()}`,
                        name: newName.trim(),
                        drink: preset.drink,
                        price: preset.price,
                        paid: false,
                      };
                      setMembers((prev) => [...prev, item]);
                      setSelectedQrId(item.id);
                      setNewName('');
                    } else {
                      setNewDrink(preset.drink);
                      setNewPrice(preset.price);
                    }
                  }}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg border border-[#00552B]/20 dark:border-[#C6A667]/25 bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-[#00552B] hover:text-white dark:hover:bg-[#C6A667] dark:hover:text-[#111111] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {preset.drink} · <span className="font-mono">{Math.round(preset.price / 1000)}k</span>
                </button>
              ))}
            </div>
          </div>

          {/* Add Member Form */}
          <form onSubmit={handleAddMember} className="grid grid-cols-2 sm:grid-cols-12 gap-2 text-xs">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Tên đồng nghiệp..."
              className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
            <input
              type="text"
              value={newDrink}
              onChange={(e) => setNewDrink(e.target.value)}
              placeholder="Tên món đặt..."
              className="sm:col-span-4 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
            <VndNumberInput
              value={newPrice}
              onChangeValue={setNewPrice}
              placeholder="Giá gốc"
              className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold"
            />
            <button
              type="submit"
              className="sm:col-span-2 py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Thêm
            </button>
          </form>

          {/* Split Table */}
          <div className="divide-y divide-[#202020]/8 dark:divide-white/8 rounded-xl border border-[#202020]/12 dark:border-white/12 overflow-hidden">
            {shares.map((s) => {
              const isSelected = activeQrMember?.id === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => setSelectedQrId(s.id)}
                  className={`px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/15'
                      : 'bg-white dark:bg-[#131F19] hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMembers((prev) => prev.map((m) => (m.id === s.id ? { ...m, paid: !m.paid } : m)));
                      }}
                      className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                        s.paid
                          ? 'bg-[#00552B] border-[#00552B] text-white'
                          : 'border-[#202020]/25 dark:border-white/25'
                      }`}
                      aria-label="Đánh dấu đã chuyển khoản"
                    >
                      {s.paid && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p className={`font-bold truncate ${s.paid ? 'line-through opacity-55' : ''}`}>{s.name}</p>
                      <p className="text-[11px] opacity-65 truncate">
                        {s.drink} · Giá gốc {formatDotNumber(s.price)}đ (
                        {s.shareDelta >= 0 ? `+${formatDotNumber(s.shareDelta)}đ` : `${formatDotNumber(s.shareDelta)}đ`})
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-sm font-extrabold text-[#00552B] dark:text-[#E6C987] tabular-nums">
                      {formatDotNumber(s.finalPay)}đ
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedQrId(s.id);
                      }}
                      className="px-2 py-1 rounded-md bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#E6C987] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <QrCode className="w-3 h-3" /> QR
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMembers((prev) => prev.filter((m) => m.id !== s.id));
                      }}
                      className="p-1 opacity-45 hover:opacity-100 hover:text-red-500 cursor-pointer"
                      aria-label="Xóa người"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Live Individual VietQR Spotlight */}
        <div className="lg:col-span-4 rounded-2xl bg-[#003D25] text-white p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#E6C987] font-semibold">
            <span>TIẾN ĐỘ THU TIỀN NHÓM</span>
            <span className="font-mono tabular-nums">
              {paidCount}/{shares.length} đã trả
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-white/10">
              <div className="text-[10px] opacity-75">TỔNG HÓA ĐƠN</div>
              <div className="text-base font-mono font-bold tabular-nums">{formatDotNumber(finalBillTotal)}đ</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/10">
              <div className="text-[10px] opacity-75">ĐÃ THU VỀ</div>
              <div className="text-base font-mono font-bold text-[#6EE7A8] tabular-nums">
                {formatDotNumber(collectedTotal)}đ
              </div>
            </div>
          </div>

          {activeQrMember ? (
            <div className="p-4 rounded-xl bg-white text-[#111111] text-center space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#00552B]">
                Quét VietQR cho: {activeQrMember.name}
              </div>
              <div className="text-xl font-mono font-extrabold text-[#003D25] tabular-nums">
                {formatDotNumber(activeQrMember.finalPay)} đ
              </div>
              {buildMemberVietQr(activeQrMember) ? (
                <img
                  src={buildMemberVietQr(activeQrMember)}
                  alt={`VietQR ${activeQrMember.name}`}
                  referrerPolicy="no-referrer"
                  className="w-52 h-52 mx-auto rounded-lg object-contain border border-black/10"
                />
              ) : (
                <p className="text-xs opacity-65 py-6">Nhập STK chủ xị để tạo mã VietQR.</p>
              )}
              <p className="text-[11px] text-[#202020]/70">
                Món: <strong>{activeQrMember.drink}</strong>
              </p>
            </div>
          ) : (
            <p className="text-xs text-white/70 text-center py-6">Thêm thành viên để hiển thị mã VietQR cá nhân.</p>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// USER UTILITY 2: HOME BEAN VAULT & DEGAS / FRESHNESS TRACKER
// ============================================================================
interface HomeCoffeeBag {
  id: string;
  name: string;
  roaster: string;
  roastDate: string; // YYYY-MM-DD
  bagWeightG: number;
  remainingG: number;
  dosePerCupG: number;
  cupsPerDay: number;
  method: 'Phin' | 'Espresso' | 'Pour-Over' | 'Cold Brew';
  notes: string;
}

const VAULT_STORAGE_KEY = 'roar_user_home_bean_vault_v1';

function daysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 86400000);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_HOME_BAGS: HomeCoffeeBag[] = [
  {
    id: 'bag-1',
    name: 'ROAR Signature Reserve (Robusta + Arabica)',
    roaster: 'ROAR COFFEE® Roastery',
    roastDate: daysAgoIso(9),
    bagWeightG: 500,
    remainingG: 260,
    dosePerCupG: 25,
    cupsPerDay: 1,
    method: 'Phin',
    notes: 'Hậu socola đen, caramel, đậm đà không gắt',
  },
  {
    id: 'bag-2',
    name: 'Arabica Cầu Đất Washed (Sáng nhẹ)',
    roaster: 'ROAR COFFEE® Roastery',
    roastDate: daysAgoIso(18),
    bagWeightG: 250,
    remainingG: 75,
    dosePerCupG: 16,
    cupsPerDay: 1,
    method: 'Pour-Over',
    notes: 'Hương hoa cam, vị chua thanh sạch hậu',
  },
];

function getFreshnessStage(daysSinceRoast: number): {
  label: string;
  advice: string;
  tone: string;
} {
  if (daysSinceRoast <= 3) {
    return {
      label: 'Đang Degas (CO₂ cao)',
      advice: 'Hạt vừa rang rất mới — nên chờ đủ 4–5 ngày hoặc ủ bloom lâu 45s để vị mượt hơn.',
      tone: 'text-amber-700 dark:text-amber-300 bg-amber-500/12 border-amber-500/30',
    };
  }
  if (daysSinceRoast <= 28) {
    return {
      label: 'Đỉnh Hương Vị (Peak Window)',
      advice: 'Thời điểm vàng để thưởng thức trọn vẹn crema, hương thơm và hậu ngọt tự nhiên.',
      tone: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border-emerald-500/30',
    };
  }
  if (daysSinceRoast <= 60) {
    return {
      label: 'Ổn định · Nên dùng sớm',
      advice: 'Hương thơm dịu dần; đóng kín van một chiều sau mỗi lần lấy và xay mịn hơn 1 chút.',
      tone: 'text-sky-700 dark:text-sky-300 bg-sky-500/12 border-sky-500/30',
    };
  }
  return {
    label: 'Giảm hương · Hợp ủ Cold Brew',
    advice: 'Đã qua 60 ngày từ ngày rang — cực hợp đem ủ Cold Brew 16 giờ để giữ vị êm ngọt!',
    tone: 'text-red-700 dark:text-red-300 bg-red-500/12 border-red-500/30',
  };
}

export const HomeBeanVaultTool: React.FC = () => {
  const location = useLocation();
  const [bags, setBags] = useState<HomeCoffeeBag[]>(DEFAULT_HOME_BAGS);
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [roaster, setRoaster] = useState('ROAR COFFEE®');
  const [roastDate, setRoastDate] = useState(() => daysAgoIso(5));
  const [bagWeightG, setBagWeightG] = useState(250);
  const [dosePerCupG, setDosePerCupG] = useState(20);
  const [cupsPerDay, setCupsPerDay] = useState(1);
  const [method, setMethod] = useState<HomeCoffeeBag['method']>('Phin');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(VAULT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) setBags(parsed);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(bags));
    } catch {
      // ignore
    }
  }, [bags]);

  const handleAddBag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const bag: HomeCoffeeBag = {
      id: `bag-${Date.now()}`,
      name: name.trim(),
      roaster: roaster.trim() || 'ROAR COFFEE®',
      roastDate,
      bagWeightG: Math.max(50, bagWeightG),
      remainingG: Math.max(50, bagWeightG),
      dosePerCupG: Math.max(8, dosePerCupG),
      cupsPerDay: Math.max(0.5, cupsPerDay),
      method,
      notes: notes.trim(),
    };
    setBags((prev) => [bag, ...prev]);
    setName('');
    setNotes('');
    setShowAdd(false);
  };

  const logOneCup = (id: string) => {
    setBags((prev) =>
      prev.map((b) =>
        b.id === id ? { ...b, remainingG: Math.max(0, b.remainingG - b.dosePerCupG) } : b
      )
    );
  };

  const refillBag = (id: string) => {
    setBags((prev) =>
      prev.map((b) =>
        b.id === id ? { ...b, remainingG: b.bagWeightG, roastDate: daysAgoIso(3) } : b
      )
    );
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-2">
              <Package className="w-4 h-4" />
              Tủ Hạt Cà Phê Tại Nhà &amp; Nhắc Độ Tươi Degas
            </h2>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              Theo dõi ngày rang, cửa sổ đỉnh hương vị (Peak Flavor), bấm ghi nhận mỗi sáng pha 1 ly để tự đếm ngược ngày sắp hết hạt.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdd((s) => !s)}
              className="px-3.5 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {showAdd ? 'Đóng form' : 'Thêm gói cà phê mới'}
            </button>
          </div>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddBag}
            className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/20 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
          >
            <div className="sm:col-span-2">
              <label className="block font-semibold mb-1 opacity-75">Tên dòng cà phê *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="vd: Robusta Honey Đắk Lắk / Fine Espresso..."
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 opacity-75">Ngày rang (Roast Date)</label>
              <input
                type="date"
                value={roastDate}
                onChange={(e) => setRoastDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 opacity-75">Cách pha chính</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as HomeCoffeeBag['method'])}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19]"
              >
                <option value="Phin">Phin Truyền Thống</option>
                <option value="Espresso">Espresso Máy</option>
                <option value="Pour-Over">Pour-Over V60</option>
                <option value="Cold Brew">Cold Brew</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 opacity-75">Khối lượng gói (g)</label>
              <select
                value={bagWeightG}
                onChange={(e) => setBagWeightG(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] font-mono"
              >
                <option value={250}>250g</option>
                <option value={500}>500g</option>
                <option value={1000}>1.000g (1kg)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1 opacity-75">Định lượng / 1 ly (g)</label>
              <input
                type="number"
                min={8}
                max={60}
                value={dosePerCupG}
                onChange={(e) => setDosePerCupG(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1 opacity-75">Số ly uống / ngày</label>
              <input
                type="number"
                min={0.5}
                max={10}
                step={0.5}
                value={cupsPerDay}
                onChange={(e) => setCupsPerDay(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] font-mono"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full py-2 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-bold cursor-pointer"
              >
                Lưu vào tủ hạt
              </button>
            </div>
            <div className="sm:col-span-4">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú hương vị / cỡ xay ưng ý (tùy chọn)..."
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19]"
              />
            </div>
          </form>
        )}

        {/* Bags Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bags.map((bag) => {
            const daysSinceRoast = Math.max(
              0,
              Math.floor((Date.now() - new Date(bag.roastDate).getTime()) / 86400000)
            );
            const stage = getFreshnessStage(daysSinceRoast);
            const pctLeft = Math.min(100, Math.round((bag.remainingG / Math.max(1, bag.bagWeightG)) * 100));
            const cupsLeft = Math.floor(bag.remainingG / Math.max(1, bag.dosePerCupG));
            const daysLeft = Math.ceil(cupsLeft / Math.max(0.5, bag.cupsPerDay));
            const lowStock = daysLeft <= 5;

            return (
              <div
                key={bag.id}
                className="rounded-2xl border border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF]/70 dark:bg-[#0E1512] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-semibold">
                        {bag.roaster} · {bag.method} · Rang {daysSinceRoast} ngày trước
                      </div>
                      <h3 className="text-sm font-bold text-[#202020] dark:text-white mt-0.5">{bag.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBags((prev) => prev.filter((x) => x.id !== bag.id))}
                      className="p-1 opacity-45 hover:opacity-100 hover:text-red-500 cursor-pointer"
                      aria-label="Xóa gói cà phê"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Degas / Freshness Box */}
                  <div className={`p-2.5 rounded-xl border text-xs ${stage.tone}`}>
                    <div className="font-bold flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 shrink-0" />
                      {stage.label}
                    </div>
                    <p className="text-[11px] opacity-90 mt-0.5 leading-snug">{stage.advice}</p>
                  </div>

                  {/* Remaining Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span>
                        Còn <strong>{bag.remainingG}g</strong> / {bag.bagWeightG}g ({pctLeft}%)
                      </span>
                      <span className={lowStock ? 'text-red-600 dark:text-red-400 font-bold' : 'opacity-75'}>
                        ~{cupsLeft} ly ({daysLeft} ngày)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          lowStock ? 'bg-red-500' : 'bg-[#00552B] dark:bg-[#C6A667]'
                        }`}
                        style={{ width: `${pctLeft}%` }}
                      />
                    </div>
                  </div>

                  {bag.notes && (
                    <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 italic">
                      “{bag.notes}”
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
                  <button
                    type="button"
                    disabled={bag.remainingG <= 0}
                    onClick={() => logOneCup(bag.id)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Coffee className="w-3.5 h-3.5 text-[#E6C987]" /> Pha 1 ly (-{bag.dosePerCupG}g)
                  </button>
                  <button
                    type="button"
                    onClick={() => refillBag(bag.id)}
                    className="py-2 px-3 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1 hover:bg-white dark:hover:bg-white/10 cursor-pointer"
                    title="Mở gói mới đầy 100%"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Mở gói mới
                  </button>
                  {lowStock && (
                    <Link
                      to={buildLocalizedPath(location.pathname, '/shop')}
                      className="w-full py-2 px-3 rounded-xl bg-[#C6A667] hover:bg-[#d4b67a] text-[#111111] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Sắp hết hạt! Đặt lại hạt ROAR mới rang
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// USER UTILITY 3: MY PERSONAL COFFEE ORDER CARD (EXPORT PNG + BEAN MATCH)
// ============================================================================
interface CoffeeOrderCardConfig {
  ownerName: string;
  nickname: string;
  method: 'Phin Truyền Thống' | 'Espresso' | 'Pour-Over V60' | 'Cold Brew' | 'Phin Giấy';
  roast: 'Light (Sáng thanh)' | 'Medium (Cân bằng)' | 'Medium-Dark (Đậm mượt)' | 'Dark (Đậm sâu)';
  sugar: 'Không đường (0%)' | 'Ít ngọt (30%)' | 'Vừa (50%)' | 'Ngọt (70%)' | 'Đậm ngọt (100%)';
  ice: 'Nóng (Không đá)' | 'Ít đá' | 'Đá vừa' | 'Nhiều đá';
  milk: 'Đen nguyên bản' | 'Sữa đặc ít' | 'Sữa đặc chuẩn' | 'Sữa tươi không đường' | 'Sữa yến mạch (Oat)' | 'Kem muối biển';
  grind: 'Hạt nguyên' | 'Xay Phin' | 'Xay Espresso' | 'Xay Pour-Over' | 'Xay Cold Brew';
  baristaNote: string;
  theme: 'emerald' | 'obsidian' | 'ivory' | 'espresso';
}

const CARD_THEMES: Record<
  CoffeeOrderCardConfig['theme'],
  { label: string; bg: string; border: string; title: string; accent: string; sub: string; canvasBg: string; canvasAccent: string; canvasText: string }
> = {
  emerald: {
    label: 'Xanh ROAR',
    bg: 'bg-[#003D25]',
    border: 'border-[#C6A667]/50',
    title: 'text-white',
    accent: 'text-[#E6C987]',
    sub: 'text-white/80',
    canvasBg: '#003D25',
    canvasAccent: '#E6C987',
    canvasText: '#FFFFFF',
  },
  obsidian: {
    label: 'Đen Hoàng Kim',
    bg: 'bg-[#141210]',
    border: 'border-[#D4AF37]/55',
    title: 'text-white',
    accent: 'text-[#D4AF37]',
    sub: 'text-white/75',
    canvasBg: '#141210',
    canvasAccent: '#D4AF37',
    canvasText: '#FFFFFF',
  },
  ivory: {
    label: 'Kem Cổ Điển',
    bg: 'bg-[#F5EFE4]',
    border: 'border-[#8B6B38]/40',
    title: 'text-[#1E1A16]',
    accent: 'text-[#00552B]',
    sub: 'text-[#1E1A16]/75',
    canvasBg: '#F5EFE4',
    canvasAccent: '#00552B',
    canvasText: '#1E1A16',
  },
  espresso: {
    label: 'Nâu Espresso',
    bg: 'bg-[#2C1B12]',
    border: 'border-[#E6C987]/45',
    title: 'text-[#FFF8EE]',
    accent: 'text-[#E6C987]',
    sub: 'text-[#FFF8EE]/80',
    canvasBg: '#2C1B12',
    canvasAccent: '#E6C987',
    canvasText: '#FFF8EE',
  },
};

const ORDER_CARD_KEY = 'roar_user_coffee_order_card_v1';

export const MyCoffeeOrderCardTool: React.FC = () => {
  const location = useLocation();
  const [cfg, setCfg] = useState<CoffeeOrderCardConfig>({
    ownerName: 'Minh Quân',
    nickname: 'Morning Phin Purist',
    method: 'Phin Truyền Thống',
    roast: 'Medium-Dark (Đậm mượt)',
    sugar: 'Ít ngọt (30%)',
    ice: 'Ít đá',
    milk: 'Sữa đặc ít',
    grind: 'Xay Phin',
    baristaNote: 'Chiết đậm, ít sữa, khuấy kỹ trước khi cho đá.',
    theme: 'emerald',
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ORDER_CARD_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') setCfg((prev) => ({ ...prev, ...parsed }));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(ORDER_CARD_KEY, JSON.stringify(cfg));
    } catch {
      // ignore
    }
  }, [cfg]);

  const matchedBean = useMemo(() => {
    if (cfg.method === 'Pour-Over V60' || cfg.roast.startsWith('Light')) {
      return {
        title: 'ROAR Arabica Cầu Đất Specialty',
        reason: 'Vị chua sáng thanh thoát, hương hoa cam và hậu mật ong cực hợp Pour-Over / Light Roast.',
        to: '/shop',
      };
    }
    if (cfg.method === 'Cold Brew') {
      return {
        title: 'ROAR Cold Brew Blend (Arabica + Robusta Honey)',
        reason: 'Ủ lạnh 16h cho hậu ngọt êm, không gắt đắng, thơm caramel tự nhiên.',
        to: '/shop',
      };
    }
    if (cfg.method === 'Espresso') {
      return {
        title: 'ROAR Signature Espresso Crema',
        reason: 'Lớp crema dày mịn ánh hổ phách, cân bằng hoàn hảo cả uống đen lẫn Latte / Sữa yến mạch.',
        to: '/shop',
      };
    }
    return {
      title: 'ROAR Heritage Phin Rang Mộc',
      reason: 'Đậm đà chuẩn gu Việt, sạch 100% không tẩm bơ, hậu socola đen sâu lắng.',
      to: '/shop',
    };
  }, [cfg.method, cfg.roast]);

  const th = CARD_THEMES[cfg.theme];

  const handleCopyText = () => {
    const txt = [
      `☕ THẺ GU CÀ PHÊ CỦA ${cfg.ownerName.toUpperCase()}`,
      `• Cách pha: ${cfg.method} (${cfg.grind})`,
      `• Mức rang: ${cfg.roast}`,
      `• Sữa: ${cfg.milk} | Đường: ${cfg.sugar} | Đá: ${cfg.ice}`,
      cfg.baristaNote ? `• Nhắn Barista: ${cfg.baristaNote}` : '',
      `— Tạo tại roarcoffee.vn`,
    ]
      .filter(Boolean)
      .join('\n');
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 680;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background & inner gold frame
    ctx.fillStyle = th.canvasBg;
    ctx.fillRect(0, 0, 1080, 680);
    ctx.strokeStyle = th.canvasAccent;
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 1024, 624);

    // Header
    ctx.fillStyle = th.canvasAccent;
    ctx.font = '700 22px sans-serif';
    ctx.fillText('ROAR COFFEE® · MY SIGNATURE COFFEE ORDER CARD', 64, 88);

    ctx.fillStyle = th.canvasText;
    ctx.font = '800 50px sans-serif';
    ctx.fillText(cfg.ownerName || 'ROAR Coffee Lover', 64, 156);

    ctx.fillStyle = th.canvasAccent;
    ctx.font = '600 24px sans-serif';
    ctx.fillText(cfg.nickname || 'Personal Brew Profile', 64, 196);

    // Divider
    ctx.strokeStyle = th.canvasAccent;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 224);
    ctx.lineTo(1016, 224);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 2x3 Spec Grid
    const specs: Array<[string, string]> = [
      ['PHƯƠNG PHÁP PHA', cfg.method],
      ['MỨC RANG ƯA THÍCH', cfg.roast],
      ['CỠ XAY CHUẨN', cfg.grind],
      ['PHONG CÁCH SỮA', cfg.milk],
      ['ĐỘ NGỌT / ĐƯỜNG', cfg.sugar],
      ['MỨC ĐÁ / NHIỆT ĐỘ', cfg.ice],
    ];
    specs.forEach(([k, v], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 64 + col * 485;
      const y = 278 + row * 94;
      ctx.fillStyle = th.canvasAccent;
      ctx.font = '700 18px sans-serif';
      ctx.fillText(k, x, y);
      ctx.fillStyle = th.canvasText;
      ctx.font = '700 28px sans-serif';
      ctx.fillText(v.slice(0, 28), x, y + 36);
    });

    // Barista note
    ctx.fillStyle = th.canvasAccent;
    ctx.font = '700 18px sans-serif';
    ctx.fillText('NHẮN BARISTA:', 64, 574);
    ctx.fillStyle = th.canvasText;
    ctx.font = '500 24px sans-serif';
    ctx.fillText((cfg.baristaNote || 'Pha chuẩn vị nguyên bản ROAR.').slice(0, 68), 64, 610);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `the-gu-ca-phe-${(cfg.ownerName || 'roar').toLowerCase().replace(/\s+/g, '-')}.png`;
    a.click();
  };

  const handlePrintCard = () => {
    const esc = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8" /><title>Thẻ Gu Cà Phê — ${esc(cfg.ownerName)}</title>
    <style>@page{size:A5 landscape;margin:10mm;}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;}body{margin:0;font-family:"Be Vietnam Pro",sans-serif;}</style>
    </head><body>
      <div style="background:${th.canvasBg};color:${th.canvasText};border:3px solid ${th.canvasAccent};border-radius:16px;padding:24px;">
        <div style="font-size:11px;font-weight:800;letter-spacing:0.14em;color:${th.canvasAccent};">ROAR COFFEE® · MY COFFEE ORDER CARD</div>
        <h1 style="margin:6px 0 2px;font-size:28px;">${esc(cfg.ownerName)}</h1>
        <div style="font-size:13px;color:${th.canvasAccent};margin-bottom:14px;">${esc(cfg.nickname)}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;border-top:1px solid ${th.canvasAccent}55;padding-top:14px;font-size:13px;">
          <div><div style="font-size:10px;color:${th.canvasAccent};font-weight:700;">CÁCH PHA</div><strong>${esc(cfg.method)}</strong></div>
          <div><div style="font-size:10px;color:${th.canvasAccent};font-weight:700;">MỨC RANG</div><strong>${esc(cfg.roast)}</strong></div>
          <div><div style="font-size:10px;color:${th.canvasAccent};font-weight:700;">SỮA / KEM</div><strong>${esc(cfg.milk)}</strong></div>
          <div><div style="font-size:10px;color:${th.canvasAccent};font-weight:700;">ĐƯỜNG · ĐÁ</div><strong>${esc(cfg.sugar)} · ${esc(cfg.ice)}</strong></div>
        </div>
        <div style="margin-top:14px;padding-top:10px;border-top:1px dashed ${th.canvasAccent}55;font-size:12px;">
          <strong style="color:${th.canvasAccent};">Nhắn Barista:</strong> ${esc(cfg.baristaNote)}
        </div>
      </div>
    </body></html>`;
    printIsolatedHtml(html);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Editor */}
      <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4 text-xs">
        <div>
          <h2 className="text-base font-bold text-[#003D25] dark:text-[#E6C987] flex items-center gap-2">
            <IdCard className="w-4 h-4" />
            Thẻ Gu Cà Phê Cá Nhân (My Order Card)
          </h2>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
            Lưu chuẩn gu uống cà phê riêng của bạn thành 1 tấm thẻ sang trọng để tải ảnh về điện thoại, đưa Barista hoặc gửi khi đặt hạt.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block font-semibold opacity-75 mb-1">Tên trên thẻ</label>
            <input
              type="text"
              value={cfg.ownerName}
              onChange={(e) => setCfg({ ...cfg, ownerName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-bold"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">Danh hiệu gu (tùy chọn)</label>
            <input
              type="text"
              value={cfg.nickname}
              onChange={(e) => setCfg({ ...cfg, nickname: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block font-semibold opacity-75 mb-1">Phương pháp pha</label>
            <select
              value={cfg.method}
              onChange={(e) => setCfg({ ...cfg, method: e.target.value as CoffeeOrderCardConfig['method'] })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            >
              {(['Phin Truyền Thống', 'Espresso', 'Pour-Over V60', 'Cold Brew', 'Phin Giấy'] as const).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">Mức rang ưa thích</label>
            <select
              value={cfg.roast}
              onChange={(e) => setCfg({ ...cfg, roast: e.target.value as CoffeeOrderCardConfig['roast'] })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            >
              {(['Light (Sáng thanh)', 'Medium (Cân bằng)', 'Medium-Dark (Đậm mượt)', 'Dark (Đậm sâu)'] as const).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">Phong cách sữa / kem</label>
            <select
              value={cfg.milk}
              onChange={(e) => setCfg({ ...cfg, milk: e.target.value as CoffeeOrderCardConfig['milk'] })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            >
              {(['Đen nguyên bản', 'Sữa đặc ít', 'Sữa đặc chuẩn', 'Sữa tươi không đường', 'Sữa yến mạch (Oat)', 'Kem muối biển'] as const).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">Cỡ xay chuẩn</label>
            <select
              value={cfg.grind}
              onChange={(e) => setCfg({ ...cfg, grind: e.target.value as CoffeeOrderCardConfig['grind'] })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            >
              {(['Hạt nguyên', 'Xay Phin', 'Xay Espresso', 'Xay Pour-Over', 'Xay Cold Brew'] as const).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">Độ ngọt / Đường</label>
            <select
              value={cfg.sugar}
              onChange={(e) => setCfg({ ...cfg, sugar: e.target.value as CoffeeOrderCardConfig['sugar'] })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            >
              {(['Không đường (0%)', 'Ít ngọt (30%)', 'Vừa (50%)', 'Ngọt (70%)', 'Đậm ngọt (100%)'] as const).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">Mức đá / Nhiệt độ</label>
            <select
              value={cfg.ice}
              onChange={(e) => setCfg({ ...cfg, ice: e.target.value as CoffeeOrderCardConfig['ice'] })}
              className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            >
              {(['Nóng (Không đá)', 'Ít đá', 'Đá vừa', 'Nhiều đá'] as const).map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1">Lời nhắn riêng cho Barista</label>
          <input
            type="text"
            value={cfg.baristaNote}
            onChange={(e) => setCfg({ ...cfg, baristaNote: e.target.value })}
            placeholder="vd: Chiết đậm, không khuấy đá trước..."
            className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">Chọn màu nền thẻ</label>
          <div className="grid grid-cols-4 gap-2">
            {(Object.keys(CARD_THEMES) as Array<CoffeeOrderCardConfig['theme']>).map((k) => {
              const item = CARD_THEMES[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCfg({ ...cfg, theme: k })}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition-all ${
                    cfg.theme === k
                      ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/20'
                      : 'border-[#202020]/12 dark:border-white/12'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Live Luxury Card Preview + Actions + ROAR Match */}
      <div className="lg:col-span-6 space-y-4">
        <div className={`rounded-2xl ${th.bg} ${th.border} border-2 p-6 shadow-xl space-y-5`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${th.accent}`}>
                ROAR COFFEE® · SIGNATURE ORDER CARD
              </p>
              <h3 className={`text-2xl font-serif font-bold mt-1 ${th.title}`}>
                {cfg.ownerName || 'ROAR Coffee Lover'}
              </h3>
              <p className={`text-xs font-medium ${th.accent}`}>{cfg.nickname}</p>
            </div>
            <Coffee className={`w-7 h-7 ${th.accent} shrink-0`} />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-current/15 text-xs">
            <div>
              <div className={`text-[10px] font-bold uppercase tracking-wider ${th.accent}`}>Phương pháp</div>
              <div className={`font-bold mt-0.5 ${th.title}`}>{cfg.method}</div>
            </div>
            <div>
              <div className={`text-[10px] font-bold uppercase tracking-wider ${th.accent}`}>Mức rang</div>
              <div className={`font-bold mt-0.5 ${th.title}`}>{cfg.roast}</div>
            </div>
            <div>
              <div className={`text-[10px] font-bold uppercase tracking-wider ${th.accent}`}>Sữa / Kem</div>
              <div className={`font-bold mt-0.5 ${th.title}`}>{cfg.milk}</div>
            </div>
            <div>
              <div className={`text-[10px] font-bold uppercase tracking-wider ${th.accent}`}>Cỡ xay chuẩn</div>
              <div className={`font-bold mt-0.5 ${th.title}`}>{cfg.grind}</div>
            </div>
            <div>
              <div className={`text-[10px] font-bold uppercase tracking-wider ${th.accent}`}>Độ ngọt</div>
              <div className={`font-bold mt-0.5 ${th.title}`}>{cfg.sugar}</div>
            </div>
            <div>
              <div className={`text-[10px] font-bold uppercase tracking-wider ${th.accent}`}>Đá / Nhiệt độ</div>
              <div className={`font-bold mt-0.5 ${th.title}`}>{cfg.ice}</div>
            </div>
          </div>

          {cfg.baristaNote && (
            <div className={`pt-3 border-t border-dashed border-current/20 text-xs ${th.sub}`}>
              <strong className={th.accent}>Nhắn Barista: </strong>
              {cfg.baristaNote}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="py-2.5 px-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#E6C987]" /> Tải ảnh PNG
          </button>
          <button
            type="button"
            onClick={handleCopyText}
            className="py-2.5 px-3 rounded-xl bg-[#C6A667] hover:bg-[#d4b67a] text-[#111111] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Đã copy!' : 'Copy ghi chú'}
          </button>
          <button
            type="button"
            onClick={handlePrintCard}
            className="py-2.5 px-3 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#131F19] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:border-[#00552B] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> In thẻ A5
          </button>
        </div>

        {/* Matched ROAR Bean Box */}
        <div className="rounded-2xl bg-white dark:bg-[#131F19] border border-[#00552B]/20 dark:border-[#C6A667]/30 p-4 flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Dòng hạt ROAR khớp gu của bạn
            </div>
            <div className="text-sm font-bold">{matchedBean.title}</div>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">{matchedBean.reason}</p>
          </div>
          <Link
            to={buildLocalizedPath(location.pathname, matchedBean.to)}
            className="px-3.5 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1 shrink-0 hover:bg-[#003D25]"
          >
            Xem hạt <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// UNIFIED HUB PAGE FOR THE 3 DAILY COFFEE USER UTILITIES
// ============================================================================
const USER_UTILITIES: Array<{
  key: UserUtilityKey;
  path: string;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'bill_splitter',
    path: '/chia-tien-ca-phe-nhom',
    label: 'Chia Tiền Cà Phê Nhóm + VietQR',
    desc: 'Tự chia phí ship, voucher và sinh mã VietQR riêng từng đồng nghiệp',
    icon: Receipt,
  },
  {
    key: 'bean_vault',
    path: '/tu-hat-ca-phe-tai-nha',
    label: 'Tủ Hạt Tại Nhà & Nhắc Degas',
    desc: 'Theo dõi độ tươi ngày rang và đếm ngược ngày sắp hết hạt',
    icon: Package,
  },
  {
    key: 'brew_card',
    path: '/the-gu-ca-phe-ca-nhan',
    label: 'Thẻ Gu Cà Phê Cá Nhân',
    desc: 'Lưu gu uống chuẩn thành thẻ PNG đưa Barista + gợi ý hạt ROAR',
    icon: IdCard,
  },
  {
    key: 'caffeine_budget',
    path: '/theo-doi-caffeine-ngan-sach',
    label: 'Caffeine & Ngân Sách Tháng',
    desc: 'Biểu đồ bán hủy caffeine giờ ngủ & so sánh tiết kiệm tự pha ROAR',
    icon: Activity,
  },
  {
    key: 'focus_cafe',
    path: '/roar-focus-cafe',
    label: 'ROAR Focus Café (Pomodoro)',
    desc: 'Đồng hồ Pomodoro 25/50p kết hợp mixer âm thanh mưa & quán cà phê',
    icon: Headphones,
  },
  {
    key: 'mood_picker',
    path: '/quay-mon-hom-nay',
    label: 'Hôm Nay Uống Gì? (Cá Nhân & Team)',
    desc: 'Gợi ý món theo tâm trạng hoặc quay chọn ngẫu nhiên cho cả nhóm văn phòng',
    icon: Dices,
  },
];

export const UserCoffeeUtilitiesPage: React.FC<{ initialTool?: UserUtilityKey }> = ({
  initialTool = 'bill_splitter',
}) => {
  const [active, setActive] = useState<UserUtilityKey>(initialTool);
  const location = useLocation();
  const navigate = useNavigate();
  const tabScrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateTabScrollState = useCallback(() => {
    const el = tabScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    setActive(initialTool);
  }, [initialTool]);

  useEffect(() => {
    updateTabScrollState();
    const el = tabScrollRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLButtonElement>('[data-active-tab="true"]');
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
    window.addEventListener('resize', updateTabScrollState);
    return () => window.removeEventListener('resize', updateTabScrollState);
  }, [active, updateTabScrollState]);

  const scrollTabs = (dir: -1 | 1) => {
    const el = tabScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 260, behavior: 'smooth' });
  };

  const handleSelect = (item: (typeof USER_UTILITIES)[number]) => {
    setActive(item.key);
    const nextPath = buildLocalizedPath(location.pathname, item.path);
    if (location.pathname !== nextPath) navigate(nextPath);
  };

  const activeMeta = USER_UTILITIES.find((u) => u.key === active) ?? USER_UTILITIES[0];

  const bridgeConfig: Record<
    UserUtilityKey,
    { pinId: string; shareCaption: string; brewMethod: string; links: CommunityBridgeLink[] }
  > = {
    bill_splitter: {
      pinId: 'bill_splitter',
      shareCaption: 'Vừa chốt xong kèo cà phê văn phòng siêu gọn bằng Chia Tiền + VietQR ROAR! Ai đang gom đơn nhóm thì nhập hội nhé ☕',
      brewMethod: 'Cà Phê Sữa Đá',
      links: [
        { label: 'Đơn Nhóm Live', path: '/mua-chung' },
        { label: 'Chém Giá Tập Thể', path: '/chem-gia-tap-the' },
        { label: 'Khoe Ly Sáng', path: '/cong-dong' },
      ],
    },
    bean_vault: {
      pinId: 'bean_vault',
      shareCaption: 'Đang theo dõi mẻ hạt rang tươi trong Tủ Hạt ROAR — đúng cửa sổ đỉnh hương vị (Peak Degas) pha thơm nức cả phòng! ☕✨',
      brewMethod: 'Pour-Over V60',
      links: [
        { label: 'Nhắc Hết Hạt Cộng Đồng', path: '/nhac-het-hat' },
        { label: 'Hỏi Chuyên Gia Roaster', path: '/hoi-dap-roaster' },
        { label: 'Ảnh Đánh Giá Thật', path: '/anh-danh-gia' },
      ],
    },
    brew_card: {
      pinId: 'brew_card',
      shareCaption: 'Vừa tạo xong Thẻ Gu Cà Phê Cá Nhân trên ROAR COFFEE — gu chuẩn vị riêng để đi quán nào đưa Barista cũng đúng ý! 🪪☕',
      brewMethod: 'Phin Truyền Thống',
      links: [
        { label: 'Thẻ Story 9:16', path: '/the-gu-story' },
        { label: 'Hợp Gu 2 Người', path: '/hop-gu-ca-phe' },
        { label: 'Bình Chọn Gu', path: '/binh-chon-gu' },
      ],
    },
    caffeine_budget: {
      pinId: 'caffeine_budget',
      shareCaption: 'Đang kiểm soát lượng Caffeine trước giờ ngủ & tiết kiệm ngân sách mỗi tháng nhờ tự pha hạt rang tươi ROAR tại nhà! 📊☕',
      brewMethod: 'Cold Brew',
      links: [
        { label: 'Thử Thách 7 Ngày', path: '/thu-thach-7-ngay' },
        { label: 'Tổ Đội Điểm Danh', path: '/to-doi-diem-danh' },
        { label: 'Khoe Ly Sáng', path: '/cong-dong' },
      ],
    },
    focus_cafe: {
      pinId: 'focus_cafe',
      shareCaption: 'Hoàn thành phiên tập trung sâu tại ROAR Focus Café cùng tiếng mưa rơi & một ly cà phê nguyên bản! 🎧☕',
      brewMethod: 'Americano Đá',
      links: [
        { label: 'Khoe Ly Sáng', path: '/cong-dong' },
        { label: 'Thử Thách 7 Ngày', path: '/thu-thach-7-ngay' },
        { label: 'Sự Kiện & Vé QR', path: '/su-kien-roar' },
      ],
    },
    mood_picker: {
      pinId: 'mood_picker',
      shareCaption: 'Quay chọn món "Hôm Nay Uống Gì?" cùng team văn phòng trên ROAR COFFEE — hết cảnh đắn đo mỗi sáng! 🎲☕',
      brewMethod: 'Cà Phê Kem Muối',
      links: [
        { label: 'Rút Quẻ Cà Phê', path: '/rut-que-ca-phe' },
        { label: 'Đơn Nhóm Live', path: '/mua-chung' },
        { label: 'Thi Công Thức', path: '/cong-thuc' },
      ],
    },
  };
  const currentBridge = bridgeConfig[active];

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-5">
      <section className="rounded-2xl bg-[#003D1F] text-[#F8F5EF] border border-[#C6A667]/30 overflow-hidden shadow-lg">
        <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-white/10">
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
              <span className="h-3.5 w-px bg-[#C6A667]/35" />
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#E6CB8A]">
                ROAR Daily Coffee Utilities · 6 Tiện Ích
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-serif font-bold text-white leading-snug">
              {activeMeta.label}
            </h1>
            <p className="text-xs text-[#D6E4DC]">{activeMeta.desc}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to={buildLocalizedPath(location.pathname, '/cho-user')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-white text-xs font-semibold border border-white/15 hover:bg-white/15"
            >
              Cổng User
            </Link>
            <Link
              to={buildLocalizedPath(location.pathname, '/cong-cu-quan-fnb')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C6A667] text-[#112419] text-xs font-bold hover:bg-[#D6B97D]"
            >
              Bộ 22 Công Cụ Quán F&amp;B <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="relative bg-[#002E17]/80 px-2 py-2 sm:px-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollTabs(-1)}
            disabled={!canScrollLeft}
            aria-label="Cuộn sang trái"
            title="Xem tiện ích bên trái"
            className={`shrink-0 w-7 h-7 rounded-lg border flex items-center justify-center transition-colors ${
              canScrollLeft
                ? 'bg-[#003D1F] border-[#C6A667]/45 text-[#F8F5EF] hover:bg-[#00552B] hover:border-[#C6A667] cursor-pointer'
                : 'bg-white/5 border-white/10 text-white/30 cursor-not-allowed'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            ref={tabScrollRef}
            onScroll={updateTabScrollState}
            className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth"
          >
            {USER_UTILITIES.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === active;
              return (
                <button
                  key={item.key}
                  type="button"
                  data-active-tab={isActive ? 'true' : undefined}
                  onClick={() => handleSelect(item)}
                  className={`shrink-0 px-3 py-1.5 rounded-lg border inline-flex items-center gap-1.5 text-xs transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-[#F8F5EF] text-[#003D1F] border-[#C6A667] font-bold shadow-xs'
                      : 'bg-white/6 text-[#E4EFE8] border-white/10 hover:bg-white/12 font-semibold'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-[#00552B]' : 'text-[#C6A667]'
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollTabs(1)}
            disabled={!canScrollRight}
            aria-label="Cuộn sang phải"
            title="Xem thêm tiện ích bên phải"
            className={`shrink-0 w-7 h-7 rounded-lg border flex items-center justify-center transition-colors ${
              canScrollRight
                ? 'bg-[#003D1F] border-[#C6A667]/45 text-[#F8F5EF] hover:bg-[#00552B] hover:border-[#C6A667] cursor-pointer'
                : 'bg-white/5 border-white/10 text-white/30 cursor-not-allowed'
            }`}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <CommunityUtilityBridgeBar
        pinId={currentBridge.pinId}
        utilityLabel={activeMeta.label}
        defaultShareCaption={currentBridge.shareCaption}
        defaultBrewMethod={currentBridge.brewMethod}
        communityLinks={currentBridge.links}
      />

      <div>
        {active === 'bill_splitter' && <OfficeBillSplitterTool />}
        {active === 'bean_vault' && <HomeBeanVaultTool />}
        {active === 'brew_card' && <MyCoffeeOrderCardTool />}
        {active === 'caffeine_budget' && <CaffeineBudgetTrackerTool />}
        {active === 'focus_cafe' && <RoarFocusCafeTool />}
        {active === 'mood_picker' && <MoodDrinkPickerTool />}
      </div>
    </div>
  );
};
