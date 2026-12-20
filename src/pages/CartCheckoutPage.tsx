import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { TOTAL_GAMES_COUNT } from '../lib/gamesCatalog';
import { trackSocialFlowUtmConversion } from '../lib/utmTracker';
import { publishErpRealtimeLocalEvent } from '../nexo-erp/utils/erpRealtimeClient';
import {
  Banknote,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Gamepad2,
  Gift,
  Heart,
  MapPin,
  Minus,
  Package,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { MediaImage } from '../components/MediaImage';
import { RecentlyViewedStrip } from '../components/RecentlyViewedStrip';
import { clearUnfinishedOrderReminder, saveUnfinishedOrderReminder } from '../components/UnfinishedOrderReminder';
import { saveLastOrderSnapshot } from '../components/QuickReorderRefillBar';
import { PostSaleNpsWidget } from '../components/PostSaleNpsWidget';
import { B2bSelfServiceReorderTab } from '../components/B2bSelfServiceReorderTab';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { localizeOrderStatus, localizePaymentStatus, localizeVariantLabel } from '../lib/i18nHelpers';
import { calculateShippingFee, resolveVolumeTier } from '../lib/pricing';
import { printOrderInvoice } from '../lib/printDocuments';
import { buildLiveShippingTracking, type LiveShippingTracking } from '../lib/shippingTracking';
import { fetchProductsWithFallback, fetchPromotionsWithFallback } from '../lib/staticFallback';
import {
  markRoarCubeVoucherUsed,
  readLocalVouchers,
  validateRoarCubeVoucher,
} from '../lib/roarCubeStore';
import { getActiveAmbassadorCode } from '../lib/staticAffiliateRuntime';
import { exportViralStoryCardPng } from '../lib/viralResultCardExporter';
import {
  buildDynamicVietQrUrl,
  fireAdminNotify,
  getOfficialZaloUrl,
  getRoarBankConfig,
} from '../lib/vietqr';
import {
  buildShareCartUrl,
  decodeSharedCart,
  readSavedVatProfile,
  saveVatProfile,
} from '../lib/memberPreferences';

interface PaymentMethodOption {
  id: string;
  labelVi: string;
  labelEn: string;
  subVi: string;
  subEn: string;
  accentColor: string;
  badgeText: string;
  accountName: string;
  accountNumber: string;
  bankOrWalletVi: string;
  bankOrWalletEn: string;
  isQR: boolean;
}

const PAYMENT_OPTIONS: PaymentMethodOption[] = [
  {
    id: 'vietqr',
    labelVi: 'VietQR / Chuyển khoản 24/7',
    labelEn: 'VietQR / 24/7 Bank Transfer',
    subVi: 'Quét mã từ mọi ứng dụng ngân hàng Việt Nam',
    subEn: 'Scan with any Vietnamese banking app',
    accentColor: '#00552B',
    badgeText: 'VIETQR NAPAS 24/7',
    accountName: 'CONG TY ROAR COFFEE VIETNAM',
    accountNumber: '1903 8868 9999 01',
    bankOrWalletVi: 'Ngân hàng TMCP Kỹ Thương (Techcombank) · VietQR',
    bankOrWalletEn: 'Techcombank Vietnam · VietQR Interbank',
    isQR: true,
  },
  {
    id: 'wallet',
    labelVi: 'Ví Thành viên ROAR (Thanh toán bằng số dư Ví)',
    labelEn: 'ROAR Member Wallet (Pay with Wallet Balance)',
    subVi: 'Trừ trực tiếp từ số dư Ví ROAR đã nạp (+10% đến +30% thưởng) · Xác nhận tức thì',
    subEn: 'Instant deduction from your ROAR Member Wallet (+10% to +30% top-up bonus)',
    accentColor: '#00552B',
    badgeText: 'ROAR WALLET',
    accountName: 'ROAR REWARDS WALLET',
    accountNumber: '',
    bankOrWalletVi: 'Ví Thành viên ROAR COFFEE®',
    bankOrWalletEn: 'ROAR COFFEE® Member Wallet',
    isQR: false,
  },
  {
    id: 'points',
    labelVi: 'Mua hàng bằng Điểm thưởng ROAR (Quy đổi 100% Điểm)',
    labelEn: 'Pay 100% with ROAR Reward Points',
    subVi: 'Quy đổi trực tiếp điểm tích lũy (1 điểm = 100₫) để thanh toán toàn bộ đơn hàng',
    subEn: 'Redeem your accumulated reward points (1 pt = 100 VND) to cover the full order',
    accentColor: '#C6A667',
    badgeText: 'ROAR POINTS',
    accountName: 'ROAR REWARDS POINTS',
    accountNumber: '',
    bankOrWalletVi: 'Điểm thưởng Thành viên ROAR COFFEE®',
    bankOrWalletEn: 'ROAR COFFEE® Reward Points',
    isQR: false,
  },
  {
    id: 'cod',
    labelVi: 'Thanh toán khi nhận hàng (COD)',
    labelEn: 'Cash on Delivery (COD)',
    subVi: 'Kiểm tra niêm phong và thanh toán trực tiếp cho shipper',
    subEn: 'Inspect package seal and pay courier upon delivery',
    accentColor: '#202020',
    badgeText: 'COD',
    accountName: '',
    accountNumber: '',
    bankOrWalletVi: '',
    bankOrWalletEn: '',
    isQR: false,
  },
  {
    id: 'momo',
    labelVi: 'Ví điện tử MoMo (QR)',
    labelEn: 'MoMo E-Wallet (QR)',
    subVi: 'Quét mã MoMo QR thanh toán tức thì',
    subEn: 'Scan MoMo QR for instant payment',
    accentColor: '#A50064',
    badgeText: 'MOMO WALLET',
    accountName: 'ROAR COFFEE OFFICIAL',
    accountNumber: '0901 686 888',
    bankOrWalletVi: 'Ví điện tử MoMo · Tài khoản doanh nghiệp đối soát',
    bankOrWalletEn: 'MoMo E-Wallet · Merchant Verification',
    isQR: true,
  },
  {
    id: 'zalopay',
    labelVi: 'Ví ZaloPay (QR / Zalo)',
    labelEn: 'ZaloPay Wallet (QR / Zalo)',
    subVi: 'Thanh toán nhanh qua ZaloPay hoặc Zalo',
    subEn: 'Quick scan via ZaloPay or Zalo app',
    accentColor: '#0068FF',
    badgeText: 'ZALOPAY QR',
    accountName: 'ROAR COFFEE OFFICIAL',
    accountNumber: 'ZP-ROAR-202601',
    bankOrWalletVi: 'Ví ZaloPay · Quét mã trong ứng dụng Zalo',
    bankOrWalletEn: 'ZaloPay · Scan inside Zalo / ZaloPay',
    isQR: true,
  },
  {
    id: 'vnpay_qr',
    labelVi: 'VNPAY-QR (40+ Ngân hàng)',
    labelEn: 'VNPAY-QR (40+ Bank Apps)',
    subVi: 'Quét VNPAY-QR trên Vietcombank, BIDV, MB, ACB...',
    subEn: 'Scan VNPAY-QR on major Vietnamese bank apps',
    accentColor: '#005BAA',
    badgeText: 'VNPAY-QR',
    accountName: 'ROAR COFFEE VIETNAM',
    accountNumber: 'VNPAY-RC-8826',
    bankOrWalletVi: 'Cổng quét VNPAY-QR đa ngân hàng Việt Nam',
    bankOrWalletEn: 'VNPAY-QR Multi-Bank Network',
    isQR: true,
  },
  {
    id: 'shopeepay',
    labelVi: 'Ví ShopeePay (QR)',
    labelEn: 'ShopeePay Wallet (QR)',
    subVi: 'Quét mã trực tiếp bằng ví ShopeePay',
    subEn: 'Direct QR scan with ShopeePay app',
    accentColor: '#EE4D2D',
    badgeText: 'SHOPEEPAY',
    accountName: 'ROAR COFFEE STORE',
    accountNumber: 'SPP-ROAR-9901',
    bankOrWalletVi: 'Ví điện tử ShopeePay',
    bankOrWalletEn: 'ShopeePay E-Wallet',
    isQR: true,
  },
];

function getPaymentOption(methodId?: string): PaymentMethodOption {
  return PAYMENT_OPTIONS.find((m) => m.id === methodId) || PAYMENT_OPTIONS[0];
}

function buildDeterministicQRMatrix(seedText: string, size = 21): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  const placeFinder = (top: number, left: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[top + r][left + c] = isBorder || isCore;
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  let state = hash >>> 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTL = r < 8 && c < 8;
      const inTR = r < 8 && c >= size - 8;
      const inBL = r >= size - 8 && c < 8;
      const inCenterBadge = r >= 8 && r <= 12 && c >= 8 && c <= 12;
      if (inTL || inTR || inBL || inCenterBadge) continue;
      if (r === 6 || c === 6) {
        matrix[r][c] = (r + c) % 2 === 0;
        continue;
      }
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      matrix[r][c] = (state & 3) !== 0 && ((state >>> 4) & 1) === 1;
    }
  }
  return matrix;
}

const PaymentQRPanel: React.FC<{
  orderNumber: string;
  customerEmail: string;
  paymentMethod: string;
  totalVnd: number;
  initialPaymentStatus?: string;
}> = ({ orderNumber, customerEmail, paymentMethod, totalVnd, initialPaymentStatus }) => {
  const { lang, t } = useI18n();
  const { formatPrice, showToast, apiFetch, settings } = useStore();
  const option = getPaymentOption(paymentMethod);
  const bankCfg = getRoarBankConfig(settings);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [txRef, setTxRef] = useState('');
  const [paymentStatus, setPaymentStatus] = useState(initialPaymentStatus || 'awaiting_payment');
  const [confirming, setConfirming] = useState(false);
  const [qrImgFailed, setQrImgFailed] = useState(false);

  const isBankTransfer = option.id === 'vietqr' || option.id === 'bank_transfer' || option.id === 'vnpay_qr';
  const activeBankLabel = isBankTransfer
    ? (lang === 'vi' ? bankCfg.bankNameVi : bankCfg.bankNameEn)
    : (lang === 'vi' ? option.bankOrWalletVi : option.bankOrWalletEn);
  const activeAccountNo = isBankTransfer ? bankCfg.accountNumberFormatted : option.accountNumber;
  const activeAccountName = isBankTransfer ? bankCfg.accountName : option.accountName;

  const transferMemo = `ROAR ${orderNumber}`;
  const vietQrUrl = useMemo(
    () =>
      buildDynamicVietQrUrl({
        bankCode: bankCfg.bankCode,
        accountNumber: bankCfg.accountNumber,
        accountName: bankCfg.accountName,
        amountVnd: totalVnd,
        addInfo: transferMemo,
      }),
    [bankCfg.accountName, bankCfg.accountNumber, bankCfg.bankCode, totalVnd, transferMemo]
  );
  const qrPayload = `${option.id.toUpperCase()}|${activeAccountNo}|${totalVnd}|${transferMemo}`;
  const matrix = useMemo(() => buildDeterministicQRMatrix(qrPayload, 21), [qrPayload]);

  if (!option.isQR || totalVnd <= 0) {
    if (option.id === 'wallet') {
      return (
        <div className="bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-300/60 dark:border-emerald-700/40 rounded-xl p-4 text-left text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-[#00552B] dark:text-emerald-300">
            <Wallet className="w-4 h-4 shrink-0" />
            <span>{t('Đã thanh toán tức thì bằng Ví Thành viên ROAR', 'Paid Instantly via ROAR Member Wallet')}</span>
          </div>
          <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
            {t(
              `Số tiền ${formatPrice(totalVnd)} đã được trừ trực tiếp từ Ví ROAR của bạn. Đơn hàng đã xác nhận thanh toán (0₫ cần thu khi giao).`,
              `${formatPrice(totalVnd)} has been deducted from your ROAR Wallet. Payment is confirmed (0 VND due on delivery).`
            )}
          </p>
        </div>
      );
    }
    if (option.id === 'points') {
      return (
        <div className="bg-[#C6A667]/12 dark:bg-[#C6A667]/15 border border-[#C6A667]/40 rounded-xl p-4 text-left text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-[#694f15] dark:text-[#E6C987]">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{t('Đã thanh toán 100% bằng Điểm thưởng ROAR', 'Paid 100% with ROAR Reward Points')}</span>
          </div>
          <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
            {t(
              'Điểm thưởng đã được quy đổi hoàn tất cho toàn bộ đơn hàng. Quý khách không cần thanh toán thêm khi nhận hàng (0₫ thu hộ).',
              'Your reward points have settled the full order amount. Nothing due on delivery.'
            )}
          </p>
        </div>
      );
    }
    if (totalVnd <= 0) {
      return (
        <div className="bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-300/60 dark:border-emerald-700/40 rounded-xl p-4 text-left text-xs space-y-1.5">
          <div className="flex items-center gap-2 font-semibold text-[#00552B] dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t('Đơn hàng 0₫ đã thanh toán hoàn tất', 'Zero-Balance Order Settled')}</span>
          </div>
          <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
            {t(
              'Ưu đãi / Voucher đã chi trả toàn bộ giá trị đơn hàng. Xưởng ROAR sẽ đóng gói và giao hàng sớm nhất.',
              'Your voucher and discounts cover the full order total. ROAR will roast and dispatch shortly.'
            )}
          </p>
        </div>
      );
    }
    return (
      <div className="bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 rounded-xl p-4 text-left text-xs space-y-1.5">
        <div className="flex items-center gap-2 font-semibold text-[#202020] dark:text-[#F1EFEA]">
          <Banknote className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
          <span>{t('Thanh toán tiền mặt khi nhận hàng (COD)', 'Cash on Delivery (COD)')}</span>
        </div>
        <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70">
          {t(
            'Quý khách thanh toán đúng số tiền đơn hàng cho đơn vị vận chuyển sau khi kiểm tra ngoại quan hộp hàng.',
            'Please pay the courier the exact order amount upon inspecting the sealed parcel.'
          )}
        </p>
      </div>
    );
  }

  const copyText = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      showToast(t('Đã sao chép vào khay nhớ tạm', 'Copied to clipboard'));
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 2000);
    } catch {
      showToast(val);
    }
  };

  const handleConfirmTransfer = async () => {
    setConfirming(true);
    try {
      const res = await apiFetch(`/api/orders/${encodeURIComponent(orderNumber)}/confirm-payment-reference`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: customerEmail, transactionRef: txRef }),
      });
      if (res.ok) {
        setPaymentStatus('pending_verification');
        clearUnfinishedOrderReminder(orderNumber);
        fireAdminNotify({
          eventType: 'payment_confirmed',
          reference: orderNumber,
          title: `Xác nhận thanh toán đơn #${orderNumber}`,
          customerName: customerEmail || 'Khách ROAR',
          contact: customerEmail || '',
          amountVnd: totalVnd,
          summary: `${option.labelVi} · Mã GD: ${txRef || transferMemo}`,
        });
        publishErpRealtimeLocalEvent({
          type: 'order:web_to_erp',
          source: 'web',
          orderCode: orderNumber,
          paymentStatus: 'pending_verification',
          summary: `Khách xác nhận chuyển khoản đơn #${orderNumber}`,
        });
        showToast(t('Đã ghi nhận thông báo chuyển khoản!', 'Transfer notification recorded!'));
      } else {
        showToast(t('Không thể gửi xác nhận. Vui lòng thử lại.', 'Unable to confirm. Please retry.'));
      }
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className="bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/20 dark:border-white/15 rounded-xl p-5 text-left space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#202020]/10 dark:border-white/10">
        <div className="flex items-center gap-2">
          <span
            className="px-2.5 py-1 rounded text-[11px] font-bold text-white tracking-wider"
            style={{ backgroundColor: option.accentColor }}
          >
            {option.badgeText}
          </span>
          <span className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
            {lang === 'vi' ? option.labelVi : option.labelEn}
          </span>
        </div>
        <span
          className={`text-[11px] font-semibold px-2.5 py-1 rounded ${
            paymentStatus === 'pending_verification'
              ? 'bg-[#C6A667]/25 text-[#694f15] dark:text-[#C6A667]'
              : paymentStatus === 'paid'
                ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#86EFAC]'
                : 'bg-[#202020]/10 dark:bg-white/10 text-[#202020] dark:text-[#F1EFEA]'
          }`}
        >
          {paymentStatus === 'pending_verification'
            ? t('Đã gửi xác nhận · Chờ đối soát', 'Submitted · Pending Verification')
            : paymentStatus === 'paid'
              ? t('Đã thanh toán', 'Paid')
              : t('Chờ quét mã / chuyển khoản', 'Awaiting QR / Transfer')}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
        <div className="sm:col-span-5 flex flex-col items-center">
          <div className="bg-white p-2.5 rounded-xl border-2 shadow-sm" style={{ borderColor: option.accentColor }}>
            {!qrImgFailed ? (
              <img
                src={vietQrUrl}
                alt={`VietQR ${orderNumber}`}
                onError={() => setQrImgFailed(true)}
                className="w-44 h-44 object-contain block rounded-md"
              />
            ) : (
              <svg viewBox="0 0 21 21" className="w-40 h-40 block" aria-label={option.badgeText}>
                <rect width="21" height="21" fill="#FFFFFF" />
                {matrix.map((row, r) =>
                  row.map((on, c) =>
                    on ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c}
                        y={r}
                        width="1"
                        height="1"
                        fill={r < 7 && c < 7 ? option.accentColor : '#111111'}
                      />
                    ) : null
                  )
                )}
                <rect x="8.3" y="8.3" width="4.4" height="4.4" rx="0.6" fill={option.accentColor} />
                <text
                  x="10.5"
                  y="11.15"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="1.65"
                  fontWeight="700"
                  fontFamily="sans-serif"
                >
                  ROAR
                </text>
              </svg>
            )}
          </div>
          <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-2 text-center">
            {t('Mở app ngân hàng / ví quét mã VietQR tự động điền số tiền & nội dung', 'Scan dynamic VietQR with any banking app — amount & memo pre-filled')}
          </p>
        </div>

        <div className="sm:col-span-7 space-y-2.5 text-xs">
          <div className="bg-white dark:bg-[#16221C] rounded-lg p-3 border border-[#202020]/10 dark:border-white/10 space-y-1.5">
            <p className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{activeBankLabel}</p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Tài khoản:', 'Account:')}</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold text-[#202020] dark:text-[#F1EFEA]">{activeAccountNo}</span>
                <button
                  type="button"
                  onClick={() => copyText('acct', activeAccountNo)}
                  className="p-1 rounded border border-[#202020]/15 dark:border-white/15 hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
                  aria-label="Copy account number"
                >
                  {copiedKey === 'acct' ? <Check className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Chủ tài khoản:', 'Beneficiary:')}</span>
              <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">{activeAccountName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Số tiền:', 'Amount:')}</span>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">{formatPrice(totalVnd)}</span>
                <button
                  type="button"
                  onClick={() => copyText('amt', String(totalVnd))}
                  className="p-1 rounded border border-[#202020]/15 dark:border-white/15 hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
                  aria-label="Copy amount"
                >
                  {copiedKey === 'amt' ? <Check className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#202020]/10 dark:border-white/10">
              <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Nội dung CK:', 'Memo:')}</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{transferMemo}</span>
                <button
                  type="button"
                  onClick={() => copyText('memo', transferMemo)}
                  className="p-1 rounded border border-[#202020]/15 dark:border-white/15 hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer"
                  aria-label="Copy memo"
                >
                  {copiedKey === 'memo' ? <Check className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </div>

          <a
            href={getOfficialZaloUrl(settings)}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-2 bg-[#0068FF] hover:bg-[#0055D4] text-white font-semibold rounded flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>{t('Gửi biên lai qua Zalo ROAR (0904 313 192)', 'Send Receipt via ROAR Zalo (0904 313 192)')}</span>
          </a>

          {paymentStatus === 'awaiting_payment' && (
            <div className="space-y-2 pt-1">
              <input
                type="text"
                value={txRef}
                onChange={(e) => setTxRef(e.target.value)}
                placeholder={t('Nhập mã giao dịch ví / ngân hàng (tuỳ chọn)', 'Wallet / bank transaction reference (optional)')}
                className="w-full bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2 text-xs font-mono"
              />
              <button
                type="button"
                disabled={confirming}
                onClick={handleConfirmTransfer}
                className="w-full py-2.5 bg-[#00552B] text-white font-semibold rounded hover:bg-[#003D25] transition-colors cursor-pointer disabled:opacity-50"
              >
                {confirming
                  ? t('Đang gửi xác nhận...', 'Submitting confirmation...')
                  : t('Tôi đã quét mã / chuyển khoản xong', 'I Have Completed QR / Transfer')}
              </button>
            </div>
          )}

          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 leading-relaxed">
            {t(
              'Mã VietQR tự động điền đúng số tiền & nội dung đơn hàng. Ngay khi bạn nhấn xác nhận hoặc gửi biên lai qua Zalo 0904 313 192, ROAR sẽ đối soát và đóng gói ngay.',
              'Dynamic VietQR pre-fills exact order amount & memo. Confirm above or send your receipt via Zalo 0904 313 192 for instant verification.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

const CART_TIER1_FREESHIP_VND = 500000;
const CART_TIER2_GIFT_VND = 900000;
const DELIVERY_PLAN_KEY = 'roar_cart_delivery_plan';

type DeliveryPlan = 'once' | 'biweekly' | 'monthly';

function readDeliveryPlan(): DeliveryPlan {
  try {
    const raw = window.sessionStorage.getItem(DELIVERY_PLAN_KEY);
    if (raw === 'biweekly' || raw === 'monthly') return raw;
  } catch {
    // ignore storage access issues
  }
  return 'once';
}

function saveDeliveryPlan(plan: DeliveryPlan) {
  try {
    if (plan === 'once') {
      window.sessionStorage.removeItem(DELIVERY_PLAN_KEY);
    } else {
      window.sessionStorage.setItem(DELIVERY_PLAN_KEY, plan);
    }
  } catch {
    // ignore storage access issues
  }
}

function getDeliveryPlanLabel(plan: DeliveryPlan, lang: 'vi' | 'en'): string {
  if (plan === 'biweekly') {
    return lang === 'vi' ? 'Giao định kỳ mỗi 2 tuần (-10%)' : 'Auto-Deliver every 2 weeks (-10%)';
  }
  if (plan === 'monthly') {
    return lang === 'vi' ? 'Giao định kỳ mỗi tháng (-10%)' : 'Auto-Deliver monthly (-10%)';
  }
  return lang === 'vi' ? 'Giao 1 lần' : 'One-time purchase';
}

const DeliveryPlanToggle: React.FC<{
  plan: DeliveryPlan;
  onChange: (next: DeliveryPlan) => void;
  savingsVnd: number;
  formatPrice: (vnd: number, usd?: number) => string;
  t: (vi: string, en: string) => string;
}> = ({ plan, onChange, savingsVnd, formatPrice, t }) => {
  const options: Array<{ id: DeliveryPlan; titleVi: string; titleEn: string; badge?: string }> = [
    { id: 'once', titleVi: 'Giao 1 lần', titleEn: 'One-Time' },
    { id: 'biweekly', titleVi: 'Mỗi 2 tuần', titleEn: 'Every 2 Wks', badge: '-10%' },
    { id: 'monthly', titleVi: 'Mỗi tháng', titleEn: 'Monthly', badge: '-10%' },
  ];

  return (
    <div className="rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/25 bg-[#F8F5EF]/80 dark:bg-[#0E1512] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#003D25] dark:text-[#C6A667]">
          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
          <span>{t('Chế độ giao hàng', 'Delivery Frequency')}</span>
        </span>
        <span className="px-2 py-0.5 rounded bg-[#00552B] text-[#F3D79B] text-[10px] font-bold tracking-wide">
          {t('Định kỳ -10%', 'Subscribe -10%')}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {options.map((opt) => {
          const active = plan === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`px-2 py-2 rounded-lg border text-center transition-all cursor-pointer ${
                active
                  ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111] font-bold shadow-xs'
                  : 'border-[#202020]/12 dark:border-white/15 bg-white dark:bg-[#16221C] text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]/40'
              }`}
            >
              <span className="block text-[11px] leading-tight">{t(opt.titleVi, opt.titleEn)}</span>
              {opt.badge && (
                <span
                  className={`block text-[10px] font-mono mt-0.5 ${
                    active ? 'text-[#F3D79B] dark:text-[#003D25]' : 'text-[#00552B] dark:text-[#C6A667] font-semibold'
                  }`}
                >
                  {opt.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {plan !== 'once' ? (
        <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-medium leading-snug">
          {t(
            `Tiết kiệm ngay ${formatPrice(savingsVnd)} (-10%) · Ưu tiên mẻ rang mới nhất, đổi lịch hoặc tạm dừng miễn phí bất cứ lúc nào.`,
            `Saving ${formatPrice(savingsVnd)} (-10%) · Priority fresh roast batches, pause or reschedule anytime.`
          )}
        </p>
      ) : (
        <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-snug">
          {t(
            'Chọn Giao định kỳ (2 tuần hoặc 1 tháng) để giảm thêm 10% mọi đơn và không bao giờ hết hạt rang mới.',
            'Switch to Auto-Deliver (every 2 weeks or monthly) to save an extra 10% on every batch.'
          )}
        </p>
      )}
    </div>
  );
};

export const CartPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const {
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    cartSubtotalVnd,
    formatPrice,
    currency,
    setCurrency,
    settings,
    wishlist,
    toggleWishlist,
    activeGameClaims,
    pendingVoucherCode,
    setPendingVoucherCode,
    apiFetch,
    showToast,
    user,
  } = useStore();

  const [upsellCatalog, setUpsellCatalog] = useState<Product[]>([]);
  const [promoList, setPromoList] = useState<any[]>([]);
  const [voucherInput, setVoucherInput] = useState(pendingVoucherCode || '');
  const [previewDiscountVnd, setPreviewDiscountVnd] = useState(0);
  const [previewVoucherType, setPreviewVoucherType] = useState('');
  const [previewVoucherMsg, setPreviewVoucherMsg] = useState('');
  const [deliveryPlan, setDeliveryPlanState] = useState<DeliveryPlan>(() => readDeliveryPlan());
  const [cartSearchParams, setCartSearchParams] = useSearchParams();
  const importedShareTokenRef = useRef<string>('');
  const [copiedCartLink, setCopiedCartLink] = useState(false);

  const handleDeliveryPlanChange = (next: DeliveryPlan) => {
    setDeliveryPlanState(next);
    saveDeliveryPlan(next);
  };

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => {
        setUpsellCatalog((list || []).filter((p) => p.category !== 'green_bean' && p.status === 'active'));
      })
      .catch(() => {});
    fetchPromotionsWithFallback()
      .then((list) => setPromoList(list || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const token = cartSearchParams.get('share_cart');
    if (!token || importedShareTokenRef.current === token) return;
    importedShareTokenRef.current = token;
    const entries = decodeSharedCart(token);
    if (entries.length === 0) return;
    fetchProductsWithFallback(new URLSearchParams())
      .then((allProducts) => {
        const bySlug = new Map((allProducts || []).map((p) => [p.slug, p]));
        let addedCount = 0;
        for (const entry of entries) {
          const p = bySlug.get(entry.s);
          if (!p) continue;
          const isBulkKg = p.category === 'roasted_beans' || p.category === 'green_bean';
          const matchedVar = entry.v
            ? (p.variants || []).find((v) => v.label === entry.v) || p.variants?.[0]
            : p.variants?.[0];
          const tier = isBulkKg && p.pricing_tiers?.length ? resolveVolumeTier(p.pricing_tiers, entry.q) : null;
          addToCart({
            productId: p.id,
            slug: p.slug,
            sku: matchedVar?.sku || p.sku,
            nameVi: p.name_vi,
            nameEn: p.name_en,
            variantLabel: entry.v || matchedVar?.label || (isBulkKg ? `${entry.q} kg` : '250g'),
            unitPriceVnd: tier ? tier.priceVnd : matchedVar?.priceVnd || p.price_vnd,
            unitPriceUsd: tier ? tier.priceUsd : matchedVar?.priceUsd || p.price_usd,
            quantity: entry.q,
            imageKey: matchedVar?.imageKey || p.image_key,
            unit: isBulkKg ? 'kg' : 'unit',
            pricingTiers: isBulkKg ? p.pricing_tiers : undefined,
          });
          addedCount += 1;
        }
        if (addedCount > 0) {
          showToast(
            t(
              `Đã nạp ${addedCount} sản phẩm từ liên kết giỏ hàng được chia sẻ!`,
              `Loaded ${addedCount} products from shared cart link!`
            )
          );
        }
        const next = new URLSearchParams(cartSearchParams);
        next.delete('share_cart');
        setCartSearchParams(next, { replace: true });
      })
      .catch(() => {});
  }, [cartSearchParams, setCartSearchParams, addToCart, showToast, t]);

  const handleShareCartLink = async () => {
    if (cart.length === 0) return;
    const url = buildShareCartUrl(cart, localePath('/cart'));
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCartLink(true);
      showToast(t('Đã sao chép link giỏ hàng! Gửi Zalo / Email để duyệt đơn nhanh.', 'Copied shareable cart link!'));
      window.setTimeout(() => setCopiedCartLink(false), 2600);
    } catch {
      showToast(url);
    }
  };

  useEffect(() => {
    if (pendingVoucherCode && !voucherInput) {
      setVoucherInput(pendingVoucherCode);
    }
  }, [pendingVoucherCode, voucherInput]);

  useEffect(() => {
    if (!pendingVoucherCode || cartSubtotalVnd <= 0) {
      setPreviewDiscountVnd(0);
      setPreviewVoucherType('');
      setPreviewVoucherMsg('');
      return;
    }
    let cancelled = false;
    (async () => {
      const cubeRes = await validateRoarCubeVoucher(pendingVoucherCode, cartSubtotalVnd);
      if (cancelled) return;
      if (cubeRes.found) {
        if (cubeRes.valid && cubeRes.voucher) {
          const dtype = cubeRes.voucher.discountType;
          setPreviewVoucherType(dtype);
          setPreviewDiscountVnd(cubeRes.discountAmount);
          if (dtype === 'free_shipping') {
            setPreviewVoucherMsg(t(`Đã áp dụng ${cubeRes.voucher.code} · Miễn phí vận chuyển`, `Applied ${cubeRes.voucher.code} · Free Shipping`));
          } else {
            setPreviewVoucherMsg(
              t(
                `Giảm ${formatPrice(cubeRes.discountAmount)} (${cubeRes.voucher.code} · ROAR Cube 3D)`,
                `Saved ${formatPrice(cubeRes.discountAmount)} (${cubeRes.voucher.code} · ROAR Cube 3D)`
              )
            );
          }
        } else {
          setPreviewVoucherType('');
          setPreviewDiscountVnd(0);
          setPreviewVoucherMsg(cubeRes.error || t('Mã ROAR Cube 3D chưa đủ điều kiện', 'ROAR Cube 3D voucher ineligible'));
        }
        return;
      }

      if (pendingVoucherCode.trim().toUpperCase().startsWith('ROAR-GC-')) {
        const gcRes = await apiFetch('/api/gift/digital-cards/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardCode: pendingVoucherCode.trim().toUpperCase() }),
        });
        const gcData = await gcRes.json().catch(() => ({}));
        if (cancelled) return;
        const card = gcData?.card;
        if (gcRes.ok && card && card.status === 'active' && Number(card.remaining_balance_vnd || 0) > 0) {
          const usable = Math.min(Number(card.remaining_balance_vnd), cartSubtotalVnd);
          setPreviewVoucherType('fixed');
          setPreviewDiscountVnd(usable);
          setPreviewVoucherMsg(
            t(
              `Thẻ Quà Tặng ${card.card_code} · Giảm ${formatPrice(usable)} (Số dư: ${formatPrice(Number(card.remaining_balance_vnd))})`,
              `Digital Gift Card ${card.card_code} · Save ${formatPrice(usable)}`
            )
          );
        } else {
          setPreviewVoucherType('');
          setPreviewDiscountVnd(0);
          setPreviewVoucherMsg(gcData?.error || t('Thẻ quà tặng đã hết số dư hoặc không hợp lệ', 'Gift card invalid or depleted'));
        }
        return;
      }

      const r = await apiFetch('/api/promotions/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: pendingVoucherCode, subtotal: cartSubtotalVnd }),
      });
      const d = await r.json().catch(() => ({}));
      if (cancelled) return;
      if (r.ok && d?.valid) {
        const dtype = String(d.promo?.discount_type || '');
        setPreviewVoucherType(dtype);
        setPreviewDiscountVnd(Number(d.discountAmount || 0));
        if (dtype === 'free_shipping') {
          setPreviewVoucherMsg(t(`Đã áp dụng ${d.promo.code} · Miễn phí vận chuyển`, `Applied ${d.promo.code} · Free Shipping`));
        } else if (dtype === 'product_gift') {
          setPreviewVoucherMsg(t(`Đã đính kèm quà tặng (${d.promo.code})`, `Gift included (${d.promo.code})`));
        } else {
          setPreviewVoucherMsg(t(`Giảm ${formatPrice(Number(d.discountAmount || 0))} (${d.promo.code})`, `Saved ${formatPrice(Number(d.discountAmount || 0))} (${d.promo.code})`));
        }
      } else {
        setPreviewVoucherType('');
        setPreviewDiscountVnd(0);
        setPreviewVoucherMsg(d?.error || t('Mã chưa đủ điều kiện đơn tối thiểu', 'Minimum order requirement not met yet'));
      }
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pendingVoucherCode, cartSubtotalVnd, apiFetch, formatPrice, t]);

  const cartShipping = calculateShippingFee(cartSubtotalVnd, settings);
  const effectiveShippingFee = previewVoucherType === 'free_shipping' ? 0 : cartShipping.feeVnd;
  const effectiveDiscount =
    previewVoucherType === 'free_shipping' || previewVoucherType === 'product_gift' ? 0 : previewDiscountVnd;
  const subscriptionDiscount = deliveryPlan === 'once' ? 0 : Math.round(cartSubtotalVnd * 0.1);
  const estimatedGrandTotal = Math.max(0, cartSubtotalVnd - effectiveDiscount - subscriptionDiscount + effectiveShippingFee);

  const freeShipRemaining = Math.max(0, CART_TIER1_FREESHIP_VND - cartSubtotalVnd);
  const giftTierRemaining = Math.max(0, CART_TIER2_GIFT_VND - cartSubtotalVnd);
  const progressPct = Math.min(100, Math.round((cartSubtotalVnd / CART_TIER2_GIFT_VND) * 100));
  const totalUnitQty = cart.reduce((acc, item) => acc + item.quantity, 0);
  const estEarnPoints = Math.floor(Math.max(0, cartSubtotalVnd - effectiveDiscount - subscriptionDiscount) / 10000);

  const upsellPicks = useMemo(() => {
    if (upsellCatalog.length === 0) return [];
    const cartIds = new Set(cart.map((c) => c.productId));
    const candidates = upsellCatalog.filter((p) => !cartIds.has(p.id) && p.sub_category !== 'Gift Voucher');
    return [...candidates]
      .sort((a, b) => {
        const pa = a.variants?.[0]?.priceVnd || a.price_vnd;
        const pb = b.variants?.[0]?.priceVnd || b.price_vnd;
        if (freeShipRemaining > 0) {
          return Math.abs(pa - freeShipRemaining) - Math.abs(pb - freeShipRemaining);
        }
        return (b.featured || 0) - (a.featured || 0) || pa - pb;
      })
      .slice(0, 4);
  }, [upsellCatalog, cart, freeShipRemaining]);

  const flagshipNutsCrossSell = useMemo(() => {
    if (upsellCatalog.length === 0) return [];
    const cartIds = new Set(cart.map((c) => c.productId));
    const order = ['ROAR-HT-DM', 'ROAR-HT-DN', 'ROAR-HT-MX5'];
    return order
      .map((sku) => upsellCatalog.find((p) => p.sku === sku && !cartIds.has(p.id)))
      .filter((p): p is Product => Boolean(p));
  }, [upsellCatalog, cart]);

  const quickVoucherChips = useMemo(() => {
    const items: Array<{ code: string; label: string; isGame: boolean }> = [];
    const seen = new Set<string>();
    const cubeVouchers = readLocalVouchers().filter(
      (v) => v.status === 'active' && new Date(v.expiresAt).getTime() >= Date.now()
    );
    for (const v of cubeVouchers) {
      if (!v.code || seen.has(v.code)) continue;
      seen.add(v.code);
      items.push({
        code: v.code,
        label: `${v.code} · ${lang === 'en' ? v.titleEn : v.titleVi}`,
        isGame: true,
      });
    }
    for (const c of activeGameClaims) {
      if (!c.promo_code || seen.has(c.promo_code)) continue;
      seen.add(c.promo_code);
      items.push({
        code: c.promo_code,
        label: `${c.promo_code} · ${lang === 'en' ? c.reward_label_en : c.reward_label_vi}`,
        isGame: true,
      });
    }
    for (const p of promoList) {
      if (!p.code || seen.has(p.code)) continue;
      seen.add(p.code);
      items.push({
        code: p.code,
        label: `${p.code} · ${lang === 'en' ? p.title_en : p.title_vi}`,
        isGame: false,
      });
    }
    return items.slice(0, 5);
  }, [activeGameClaims, promoList, lang]);

  const handleApplyCartVoucher = (codeOverride?: string) => {
    const nextCode = (codeOverride ?? voucherInput).trim().toUpperCase();
    if (!nextCode) {
      setPendingVoucherCode('');
      setVoucherInput('');
      return;
    }
    setVoucherInput(nextCode);
    setPendingVoucherCode(nextCode);
    showToast(t(`Đang kiểm tra ưu đãi ${nextCode}`, `Checking offer ${nextCode}`));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
      {/* Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
            {t('Giỏ hàng & Ưu đãi Đơn hàng', 'Your ROAR Bag & Order Perks')}
          </p>
          <div className="flex items-baseline gap-3">
            <h1 className="text-3xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Giỏ hàng của bạn', 'Shopping Cart')}
            </h1>
            {cart.length > 0 && (
              <span className="text-xs font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
                {cart.length} {t('dòng sản phẩm', 'items')} · {totalUnitQty} {t('đơn vị/kg', 'units/kg')}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={handleShareCartLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/35 bg-white dark:bg-[#16221C] text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white dark:hover:bg-[#C6A667] dark:hover:text-[#111111] transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedCartLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedCartLink ? t('Đã chép link giỏ', 'Link Copied') : t('Chia sẻ link giỏ hàng', 'Share Cart Link')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCurrency(currency === 'VND' ? 'USD' : 'VND')}
            className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-mono font-semibold text-[#202020] dark:text-[#F1EFEA] cursor-pointer"
          >
            {currency}
          </button>
          <Link
            to={localePath('/shop')}
            className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
          >
            ← {t('Tiếp tục chọn cà phê', 'Continue Shopping')}
          </Link>
        </div>
      </div>

      {cart.length === 0 ? (
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-10 sm:p-14 text-center space-y-5">
          <ShoppingBag className="w-12 h-12 mx-auto text-[#00552B]/40 dark:text-[#C6A667]/50" />
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Giỏ hàng đang chờ mẻ rang đầu tiên', 'Your cart is ready for fresh-roasted beans')}
            </h2>
            <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
              {t(
                'Khám phá các dòng rang mộc 8 Linh Vật, hạt rang 5 bậc giá kg hoặc ghé Tạp chí để tìm đúng gu thưởng thức của bạn.',
                'Explore 8-Personality single-origin roasts, 5-tier volume beans, or visit our Journal to discover your brew style.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to={localePath('/shop')}
              className="px-5 py-2.5 bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {t('Khám phá Cửa hàng', 'Explore Coffee Shop')}
            </Link>
            <Link
              to={localePath('/journal')}
              className="px-5 py-2.5 border border-[#00552B]/35 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] text-sm font-semibold rounded-lg hover:bg-[#00552B]/5 transition-colors"
            >
              {t('Đọc Tạp Chí Cà Phê', 'Read Coffee Journal')}
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* 2-Tier Free Shipping & Gift Progress Strip */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm font-medium text-[#003D25] dark:text-[#C6A667]">
              <span className="inline-flex items-center gap-2">
                {freeShipRemaining > 0 ? <Truck className="w-4 h-4 shrink-0" /> : <Gift className="w-4 h-4 shrink-0" />}
                <span>
                  {freeShipRemaining > 0
                    ? t(
                        `Thêm ${formatPrice(freeShipRemaining)} nữa để mở khóa Miễn phí vận chuyển toàn quốc (từ 500.000₫)`,
                        `Add ${formatPrice(freeShipRemaining)} more to unlock Free Nationwide Shipping (500,000 VND tier)`
                      )
                    : giftTierRemaining > 0
                    ? t(
                        `Đã đạt Freeship! Thêm ${formatPrice(giftTierRemaining)} để mở khóa Quà dùng thử & X2 điểm thưởng (900.000₫)`,
                        `Free Shipping unlocked! Add ${formatPrice(giftTierRemaining)} more for Bonus Gift & 2x Points (900,000 VND tier)`
                      )
                    : t(
                        'Tuyệt vời! Đơn hàng đã mở khóa Freeship + Quà dùng thử & +40 điểm ROAR Play (+2 lượt game)!',
                        'Unlocked Free Shipping + Sample Gift + 40 instant ROAR Play Points (+2 game plays)!'
                      )}
                </span>
              </span>
              <span className="font-mono text-xs font-bold tabular-nums shrink-0">{progressPct}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
              <span>0₫</span>
              <span className={freeShipRemaining === 0 ? 'text-[#00552B] dark:text-[#C6A667] font-bold' : ''}>
                500.000₫ · Freeship
              </span>
              <span className={giftTierRemaining === 0 ? 'text-[#00552B] dark:text-[#C6A667] font-bold' : ''}>
                900.000₫ · {t('Quà + X2 Điểm', 'Gift + 2x Pts')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Cart Items + Smart Bù Đơn Upsells */}
            <div className="lg:col-span-8 space-y-6">
              <div className="space-y-3">
                {cart.map((item) => {
                  const isBulkKg = item.unit === 'kg' || (item.pricingTiers?.length || 0) > 0;
                  const isWished = wishlist.includes(item.slug);
                  const sortedTiers = (item.pricingTiers || []).slice().sort((a, b) => a.minKg - b.minKg);
                  const currentTier = isBulkKg ? resolveVolumeTier(sortedTiers, item.quantity) : null;
                  const nextTier = isBulkKg ? sortedTiers.find((tr) => tr.minKg > item.quantity) || null : null;
                  const addMoreForNext = nextTier ? Math.max(1, nextTier.minKg - item.quantity) : 0;

                  return (
                    <div
                      key={`${item.productId}-${item.sku}-${item.variantLabel}`}
                      className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex gap-4 items-start sm:items-center">
                        <Link
                          to={localePath(`/product/${item.slug}`)}
                          className="w-20 aspect-[4/5] rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF] dark:bg-[#0E1512]"
                        >
                          <MediaImage
                            imageKey={item.imageKey}
                            alt={lang === 'vi' ? item.nameVi : item.nameEn}
                            className="w-full h-full object-cover"
                          />
                        </Link>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-start justify-between gap-3">
                            <Link
                              to={localePath(`/product/${item.slug}`)}
                              className="font-bold text-sm sm:text-base text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] leading-snug"
                            >
                              {lang === 'vi' ? item.nameVi : item.nameEn}
                            </Link>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleWishlist(item.slug)}
                                title={t('Lưu vào yêu thích', 'Save to wishlist')}
                                className="p-1.5 rounded text-[#202020]/45 dark:text-[#F1EFEA]/45 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                              >
                                <Heart className={`w-4 h-4 ${isWished ? 'fill-[#00552B] dark:fill-[#C6A667] text-[#00552B] dark:text-[#C6A667]' : ''}`} />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.productId, item.variantLabel)}
                                aria-label={t('Xóa sản phẩm', 'Remove item')}
                                className="p-1.5 rounded text-[#202020]/40 dark:text-[#F1EFEA]/40 hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                            {item.sku} · {localizeVariantLabel(item.variantLabel, lang)}
                          </p>

                          {isBulkKg ? (
                            <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                              {formatPrice(item.unitPriceVnd, item.unitPriceUsd)}/kg × {item.quantity} kg
                              {currentTier ? ` · ${lang === 'vi' ? currentTier.labelVi : currentTier.labelEn}` : ''}
                            </p>
                          ) : (
                            <p className="text-[11px] font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60 tabular-nums">
                              {t('Đơn giá:', 'Unit price:')} {formatPrice(item.unitPriceVnd, item.unitPriceUsd)}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <div className="inline-flex items-center border border-[#202020]/15 dark:border-white/15 rounded-lg bg-[#F8F5EF]/50 dark:bg-[#0E1512]">
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.productId, item.variantLabel, item.quantity - 1)}
                                className="w-8 h-8 flex items-center justify-center hover:bg-[#202020]/5 dark:hover:bg-white/10 cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              {isBulkKg ? (
                                <input
                                  type="number"
                                  min={1}
                                  max={100000}
                                  value={item.quantity}
                                  onChange={(e) => {
                                    const val = Math.floor(Number(e.target.value) || 0);
                                    if (val >= 1) updateCartQty(item.productId, item.variantLabel, val);
                                  }}
                                  className="w-14 text-center text-xs font-semibold bg-transparent focus:outline-none tabular-nums"
                                />
                              ) : (
                                <span className="px-3.5 text-xs font-semibold tabular-nums">{item.quantity}</span>
                              )}
                              <button
                                type="button"
                                onClick={() => updateCartQty(item.productId, item.variantLabel, item.quantity + 1)}
                                className="w-8 h-8 flex items-center justify-center hover:bg-[#202020]/5 dark:hover:bg-white/10 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="text-right">
                              <span className="text-sm sm:text-base font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                                {formatPrice(item.unitPriceVnd * item.quantity, item.unitPriceUsd * item.quantity)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Smart Volume Tier Upgrade Nudge for Roasted Beans */}
                      {nextTier && addMoreForNext > 0 && addMoreForNext <= 15 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#202020]/8 dark:border-white/10 text-xs">
                          <span className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
                            {t(
                              `Thêm ${addMoreForNext} kg để đạt mốc ${nextTier.labelVi}: giá giảm còn ${formatPrice(nextTier.priceVnd, nextTier.priceUsd)}/kg`,
                              `Add ${addMoreForNext} kg to unlock ${nextTier.labelEn} tier at ${formatPrice(nextTier.priceVnd, nextTier.priceUsd)}/kg`
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.variantLabel, nextTier.minKg)}
                            className="px-2.5 py-1 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] font-semibold hover:bg-[#00552B] hover:text-white dark:hover:bg-[#C6A667] dark:hover:text-[#111111] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {t(`Nâng lên ${nextTier.minKg} kg`, `Upgrade to ${nextTier.minKg} kg`)}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Cross-sell Pairing: 3 Flagship Nuts & Snacks SKUs in Cart */}
              {flagshipNutsCrossSell.length > 0 && (
                <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                        {t('Gợi ý mua kèm cùng Cà phê', 'Curated Coffee Pairing Add-Ons')}
                      </p>
                      <h2 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                        {t('Hạt rang mộc & Mix 5 loại — Nhâm nhi chuẩn gu', 'Dry-Roasted Cashews & Five-Nut Mix')}
                      </h2>
                    </div>
                    <Link
                      to={localePath('/coffee/hat-do-an-nhe-cacao')}
                      className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
                    >
                      {t('Xem 22 món Hạt & Cacao →', 'View all 22 Nuts & Cacao →')}
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {flagshipNutsCrossSell.map((p) => {
                      const v = p.variants?.[0];
                      const unitVnd = v?.priceVnd || p.price_vnd;
                      const unitUsd = v?.priceUsd || p.price_usd;
                      const variantLabel = v?.label || 'Túi 250 g';
                      return (
                        <div
                          key={p.id}
                          className="flex items-center gap-3 p-3 rounded-xl bg-[#F8F5EF]/75 dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10"
                        >
                          <Link
                            to={localePath(`/product/${p.slug}`)}
                            className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-white dark:bg-[#16221C]"
                          >
                            <MediaImage
                              imageKey={p.image_key}
                              alt={lang === 'vi' ? p.name_vi : p.name_en}
                              className="w-full h-full object-cover"
                            />
                          </Link>
                          <div className="flex-1 min-w-0">
                            <Link
                              to={localePath(`/product/${p.slug}`)}
                              className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-1"
                            >
                              {lang === 'vi' ? p.name_vi : p.name_en}
                            </Link>
                            <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 truncate">
                              {lang === 'en' && v?.labelEn ? v.labelEn : variantLabel}
                            </p>
                            <div className="flex items-center justify-between gap-2 mt-1">
                              <span className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                                {formatPrice(unitVnd, unitUsd)}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  addToCart({
                                    productId: p.id,
                                    slug: p.slug,
                                    sku: v?.sku || p.sku,
                                    nameVi: p.name_vi,
                                    nameEn: p.name_en,
                                    variantLabel,
                                    unitPriceVnd: unitVnd,
                                    unitPriceUsd: unitUsd,
                                    quantity: 1,
                                    imageKey: p.image_key,
                                  });
                                  showToast(t(`Đã thêm ${p.name_vi} vào giỏ`, `Added ${p.name_en} to cart`));
                                }}
                                className="px-2 py-1 rounded bg-[#00552B] hover:bg-[#003D25] text-white text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                              >
                                {t('+ Thêm', '+ Add')}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Smart Bù Đơn Đủ Freeship / Mua Kèm Upsell Grid */}
              {upsellPicks.length > 0 && (
                <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <h2 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                        {freeShipRemaining > 0
                          ? t('Mua Kèm Tiết Kiệm · Bù Đơn Đủ Freeship 500k', 'Smart Add-Ons · Reach 500k Free Shipping')
                          : t('Mua Kèm Tiết Kiệm · Thường Chọn Cùng Mẻ Rang Mới', 'Popular Pairings With Fresh Roasts')}
                      </h2>
                      <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                        {t(
                          'Thêm nhanh 1 chạm từ danh mục đang có sẵn trong kho ROAR.',
                          'One-click add-ons curated from live in-stock ROAR selections.'
                        )}
                      </p>
                    </div>
                    <Link
                      to={localePath('/shop')}
                      className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
                    >
                      {t('Xem tất cả →', 'View All →')}
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {upsellPicks.map((p) => {
                      const v = p.variants?.[0];
                      const unitVnd = v?.priceVnd || p.price_vnd;
                      const unitUsd = v?.priceUsd || p.price_usd;
                      const variantLabel = v?.label || p.packaging_options?.[0] || 'Standard';
                      const isKgUnit = p.category === 'roasted_beans';
                      return (
                        <div
                          key={p.id}
                          className="flex items-center gap-3 p-3 rounded-xl bg-[#F8F5EF]/70 dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10"
                        >
                          <Link
                            to={localePath(`/product/${p.slug}`)}
                            className="w-12 aspect-[4/5] rounded overflow-hidden shrink-0 bg-white dark:bg-[#16221C]"
                          >
                            <MediaImage
                              imageKey={p.image_key}
                              alt={lang === 'vi' ? p.name_vi : p.name_en}
                              className="w-full h-full object-cover"
                            />
                          </Link>
                          <div className="flex-1 min-w-0">
                            <Link
                              to={localePath(`/product/${p.slug}`)}
                              className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667] line-clamp-1"
                            >
                              {lang === 'vi' ? p.name_vi : p.name_en}
                            </Link>
                            <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums mt-0.5">
                              {formatPrice(unitVnd, unitUsd)}
                              {isKgUnit ? '/kg' : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              addToCart({
                                productId: p.id,
                                slug: p.slug,
                                sku: v?.sku || p.sku,
                                nameVi: p.name_vi,
                                nameEn: p.name_en,
                                variantLabel,
                                unitPriceVnd: unitVnd,
                                unitPriceUsd: unitUsd,
                                quantity: 1,
                                imageKey: v?.imageKey || p.image_key,
                                unit: isKgUnit ? 'kg' : 'unit',
                                pricingTiers: isKgUnit ? p.pricing_tiers : undefined,
                              });
                              showToast(t('Đã thêm vào giỏ hàng', 'Added to cart'));
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold shrink-0 whitespace-nowrap cursor-pointer"
                          >
                            {t('+ Thêm', '+ Add')}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>

            {/* Right Column: Order Summary + Voucher Selector + Points Preview */}
            <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
              <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-5">
                <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Tóm tắt đơn hàng', 'Order Summary')}
                </h2>

                {/* Auto-Delivery Recurring Toggle (-10%) */}
                <DeliveryPlanToggle
                  plan={deliveryPlan}
                  onChange={handleDeliveryPlanChange}
                  savingsVnd={subscriptionDiscount}
                  formatPrice={formatPrice}
                  t={t}
                />

                {/* Voucher & Game Reward Input */}
                <div className="space-y-2.5 pt-1 border-t border-[#202020]/8 dark:border-white/10">
                  <label className="text-xs font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 flex items-center gap-1.5 pt-2">
                    <Tag className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    {t('Mã giảm giá & Quà Mini-Game', 'Voucher & Mini-Game Rewards')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={voucherInput}
                      onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                      placeholder={t('Nhập mã (vd: ROARCOMBO12)', 'Enter code (e.g. ROARCOMBO12)')}
                      className="flex-1 min-w-0 bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2 text-xs font-mono uppercase text-[#202020] dark:text-[#F1EFEA]"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyCartVoucher()}
                      className="px-3.5 py-2 rounded-lg border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-semibold hover:bg-[#00552B]/8 cursor-pointer whitespace-nowrap"
                    >
                      {t('Áp dụng', 'Apply')}
                    </button>
                  </div>

                  {previewVoucherMsg && (
                    <p
                      className={`text-xs font-medium ${
                        previewDiscountVnd > 0 || previewVoucherType === 'free_shipping' || previewVoucherType === 'product_gift'
                          ? 'text-[#00552B] dark:text-[#C6A667]'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {previewVoucherMsg}
                    </p>
                  )}

                  {quickVoucherChips.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                        {t('Chọn nhanh ưu đãi hiện có:', 'Quick-apply available offers:')}
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {quickVoucherChips.map((chip) => {
                          const isSelected = pendingVoucherCode === chip.code;
                          return (
                            <button
                              key={chip.code}
                              type="button"
                              onClick={() => handleApplyCartVoucher(isSelected ? '' : chip.code)}
                              className={`text-left px-2.5 py-1.5 rounded-lg border text-[11px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                isSelected
                                  ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#003D25] dark:text-[#C6A667] font-semibold'
                                  : 'border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40 text-[#202020]/80 dark:text-[#F1EFEA]/80'
                              }`}
                            >
                              <span className="truncate flex items-center gap-1.5">
                                {chip.isGame && <Gamepad2 className="w-3 h-3 shrink-0 text-[#C6A667]" />}
                                <span className="truncate">{chip.label}</span>
                              </span>
                              <span className="shrink-0 font-mono text-[10px]">
                                {isSelected ? '✓' : t('Dùng', 'Use')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Price Breakdown */}
                <div className="space-y-2.5 pt-3 border-t border-[#202020]/10 dark:border-white/10 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Tạm tính', 'Subtotal')}</span>
                    <span className="font-semibold tabular-nums">{formatPrice(cartSubtotalVnd)}</span>
                  </div>
                  {effectiveDiscount > 0 && (
                    <div className="flex justify-between text-[#00552B] dark:text-[#C6A667]">
                      <span>{t('Giảm giá voucher', 'Voucher Savings')}</span>
                      <span className="font-semibold tabular-nums">-{formatPrice(effectiveDiscount)}</span>
                    </div>
                  )}
                  {subscriptionDiscount > 0 && (
                    <div className="flex justify-between text-[#00552B] dark:text-[#C6A667]">
                      <span>{t('Ưu đãi giao định kỳ (-10%)', 'Auto-Deliver Savings (-10%)')}</span>
                      <span className="font-semibold tabular-nums">-{formatPrice(subscriptionDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Phí vận chuyển ước tính', 'Est. Shipping')}</span>
                    <span className="font-medium tabular-nums">
                      {effectiveShippingFee === 0 ? (
                        <span className="text-[#00552B] dark:text-[#C6A667] font-semibold">{t('Miễn phí', 'Free')}</span>
                      ) : (
                        formatPrice(effectiveShippingFee)
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline pt-2.5 border-t border-[#202020]/10 dark:border-white/10">
                    <span className="font-bold text-[#202020] dark:text-[#F1EFEA]">{t('Tổng dự kiến', 'Estimated Total')}</span>
                    <span className="text-xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      {formatPrice(estimatedGrandTotal)}
                    </span>
                  </div>
                </div>

                {/* Loyalty & Game Points Preview */}
                <div className="rounded-xl bg-[#00552B]/6 dark:bg-[#00552B]/25 border border-[#00552B]/15 dark:border-[#C6A667]/25 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-[#003D25] dark:text-[#C6A667] font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      {t('Đặc quyền đơn hàng', 'Order Perks')}
                    </span>
                    <span className="font-mono tabular-nums">
                      +{estEarnPoints} {t('điểm Club', 'Club pts')}
                    </span>
                  </div>
                  {cartSubtotalVnd >= 100000 && (
                    <p className="text-[11px] text-[#202020]/75 dark:text-[#F1EFEA]/75 flex items-center gap-1.5">
                      <Gamepad2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                      <span>
                        {t(
                          'Tặng ngay +40 điểm ROAR Play (+2 lượt săn quà) khi hoàn tất đơn.',
                          'Includes +40 instant ROAR Play Points (+2 mini-game plays) after checkout.'
                        )}
                      </span>
                    </p>
                  )}
                  {!user && (
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      {t('Tạo đơn sẽ tự kích hoạt thẻ Thành viên ROAR CLUB miễn phí.', 'Checkout automatically activates your free ROAR CLUB membership.')}
                    </p>
                  )}
                </div>

                <Link
                  to={localePath('/checkout')}
                  className="block text-center w-full py-3.5 bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold rounded-xl transition-colors"
                >
                  {t('Tiến hành Thanh toán →', 'Proceed to Checkout →')}
                </Link>

                <div className="flex items-center justify-center gap-2 text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 pt-1">
                  <ShieldCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                  <span>{t('100% Rang mộc · Đóng túi van 1 chiều · Hỗ trợ đổi trả', '100% Pure Roast · One-Way Valve Bag · Easy Support')}</span>
                </div>
              </div>
            </aside>
          </div>
        </>
      )}

      <RecentlyViewedStrip />
    </div>
  );
};

export const CheckoutPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const {
    cart,
    cartSubtotalVnd,
    formatPrice,
    currency,
    user,
    clearCart,
    refreshUser,
    refreshGameClaims,
    setAuthSession,
    patchUser,
    showToast,
    apiFetch,
    settings,
    pendingVoucherCode,
    setPendingVoucherCode,
  } = useStore();

  const defaultAddr = user?.addresses?.find((a: any) => a.isDefault) || user?.addresses?.[0];
  const [customerName, setCustomerName] = useState(defaultAddr?.recipient || user?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(defaultAddr?.phone || user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(defaultAddr?.addressLine || '');
  const [paymentMethod, setPaymentMethod] = useState('vietqr');
  const [notes, setNotes] = useState('');
  const [preferredDeliveryDate, setPreferredDeliveryDate] = useState('');
  const [deliveryTimeSlot, setDeliveryTimeSlot] = useState<'' | 'morning' | 'afternoon' | 'evening'>('');
  const [selectedCarrier, setSelectedCarrier] = useState<'ghn' | 'ghtk' | 'viettelpost'>('ghn');
  const [carrierQuotes, setCarrierQuotes] = useState<
    Array<{ carrier: 'ghn' | 'ghtk' | 'viettelpost'; name: string; feeVnd: number; etaDays: string; zone: string }>
  >([]);
  const savedVatProfile = useMemo(() => readSavedVatProfile(user?.id), [user?.id]);
  const [requireInvoice, setRequireInvoice] = useState(false);
  const [invoiceCompanyName, setInvoiceCompanyName] = useState(savedVatProfile?.companyName || user?.companyName || '');
  const [invoiceTaxId, setInvoiceTaxId] = useState(savedVatProfile?.taxId || '');
  const [invoiceCompanyAddress, setInvoiceCompanyAddress] = useState(savedVatProfile?.companyAddress || '');
  const [invoiceEmail, setInvoiceEmail] = useState(savedVatProfile?.invoiceEmail || user?.email || '');
  const [saveVatForNext, setSaveVatForNext] = useState(true);

  const [voucherCode, setVoucherCode] = useState('');
  const [voucherDiscount, setVoucherDiscount] = useState(0);
  const [appliedVoucherType, setAppliedVoucherType] = useState<string>('');
  const [appliedPromoMeta, setAppliedPromoMeta] = useState<any>(null);
  const [voucherMsg, setVoucherMsg] = useState('');
  const [availablePromos, setAvailablePromos] = useState<any[]>([]);
  const [myGameClaims, setMyGameClaims] = useState<any[]>([]);
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const [pointsTouched, setPointsTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<any>(null);
  const [confirmedItems, setConfirmedItems] = useState<any[]>([]);
  const [confirmedGiftDispatches, setConfirmedGiftDispatches] = useState<any[]>([]);
  const [confirmedMembership, setConfirmedMembership] = useState<any>(null);
  const [copiedVoucherId, setCopiedVoucherId] = useState<string | null>(null);
  const [deliveryPlan, setDeliveryPlanState] = useState<DeliveryPlan>(() => readDeliveryPlan());
  const [confirmedDeliveryPlan, setConfirmedDeliveryPlan] = useState<DeliveryPlan>('once');
  const [confirmedSubDiscount, setConfirmedSubDiscount] = useState<number>(0);
  const [hasNeighborPass, setHasNeighborPass] = useState<boolean>(false);
  const [exportingOrderCard, setExportingOrderCard] = useState<boolean>(false);
  const [enableGiftWrap, setEnableGiftWrap] = useState<boolean>(false);
  const [hidePriceOnSlip, setHidePriceOnSlip] = useState<boolean>(true);
  const [giftRecipientName, setGiftRecipientName] = useState<string>('');
  const [giftGreetingText, setGiftGreetingText] = useState<string>('');

  const isDigitalVoucherCartItem = (c: any) => {
    const sku = String(c?.sku || '').toUpperCase();
    const slug = String(c?.slug || '').toLowerCase();
    const name = `${c?.nameVi || ''} ${c?.nameEn || ''}`.toLowerCase();
    if (sku.startsWith('RC-MERCH-') || slug.startsWith('merch-')) return false;
    return sku.startsWith('RC-GIFT-') || slug.startsWith('gift-voucher-') || name.includes('gift voucher') || name.includes('e-voucher');
  };
  const isVoucherOnlyCart = cart.length > 0 && cart.every(isDigitalVoucherCartItem);

  useEffect(() => {
    if (isVoucherOnlyCart && !shippingAddress.trim()) {
      setShippingAddress(t('Giao mã E-Voucher điện tử qua Email & Ví Voucher ROAR', 'Digital E-Voucher delivery via Email & ROAR Voucher Wallet'));
    }
  }, [isVoucherOnlyCart, shippingAddress, t]);

  const handleDeliveryPlanChange = (next: DeliveryPlan) => {
    setDeliveryPlanState(next);
    saveDeliveryPlan(next);
  };

  useEffect(() => {
    try {
      const savedBoxNote = window.sessionStorage.getItem('roar_gift_box_note');
      const savedCardNote = window.sessionStorage.getItem('roar_gift_card_note');
      if (savedCardNote && savedCardNote.trim()) {
        setEnableGiftWrap(true);
        setGiftGreetingText(savedCardNote.trim());
      }
      if (savedBoxNote && savedBoxNote.trim()) {
        setNotes((prev) => (prev.trim() ? prev : savedBoxNote.trim()));
      }
    } catch {
      // ignore storage access issues
    }
  }, []);

  useEffect(() => {
    fetchPromotionsWithFallback()
      .then((list) => setAvailablePromos(list || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) {
      setMyGameClaims([]);
      return;
    }
    apiFetch('/api/games')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const claims = Array.isArray(d?.myClaims)
          ? d.myClaims.filter(
              (c: any) =>
                c.status === 'active' &&
                (c.reward_type === 'product_gift' ||
                  c.reward_type === 'voucher_percent' ||
                  c.reward_type === 'voucher_fixed' ||
                  c.reward_type === 'free_shipping')
            )
          : [];
        setMyGameClaims(claims);
      })
      .catch(() => {});
  }, [user, apiFetch]);

  useEffect(() => {
    try {
      const localCards = JSON.parse(window.localStorage.getItem('roar_issued_cards_local_v1') || '[]');
      const localNeighbor = Array.isArray(localCards)
        && localCards.some((c: any) => (c?.cardType === 'roar_neighbor' || c?.card_type === 'roar_neighbor') && c?.status !== 'suspended');
      if (localNeighbor) setHasNeighborPass(true);
    } catch {
      // ignore
    }
    if (user) {
      apiFetch('/api/farm-membership/hub')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.hasNeighborCard) setHasNeighborPass(true);
        })
        .catch(() => {});
    }
  }, [user, apiFetch]);

  const availablePoints = user?.points?.available || 0;
  const shippingCalc = calculateShippingFee(cartSubtotalVnd, settings);
  const neighborFreeshipActive =
    hasNeighborPass ||
    appliedPromoMeta?.code === 'ROARNEIGHBOR12' ||
    voucherCode.trim().toUpperCase() === 'ROARNEIGHBOR12';

  useEffect(() => {
    if (isVoucherOnlyCart) {
      setCarrierQuotes([]);
      return;
    }
    const timer = window.setTimeout(() => {
      const estimatedGrams = Math.max(500, cart.reduce((sum, item) => sum + Number(item.quantity || 1) * 500, 0));
      apiFetch('/api/shipping/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          province: shippingAddress.trim() || 'TP. Hồ Chí Minh',
          weightGrams: estimatedGrams,
          codAmountVnd: paymentMethod === 'cod' ? cartSubtotalVnd : 0,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.ok && Array.isArray(d.quotes)) {
            setCarrierQuotes(d.quotes);
          }
        })
        .catch(() => {});
    }, 350);
    return () => window.clearTimeout(timer);
  }, [apiFetch, cart, cartSubtotalVnd, isVoucherOnlyCart, paymentMethod, shippingAddress]);

  const activeCarrierQuote = carrierQuotes.find((q) => q.carrier === selectedCarrier);
  const shippingFee = isVoucherOnlyCart || appliedVoucherType === 'free_shipping' || neighborFreeshipActive ? 0 : shippingCalc.feeVnd;
  const effectiveVoucherDiscount =
    appliedVoucherType === 'free_shipping' || appliedVoucherType === 'product_gift' ? 0 : voucherDiscount;
  const subscriptionDiscount = deliveryPlan === 'once' ? 0 : Math.round(cartSubtotalVnd * 0.1);
  const remainingSubtotalAfterDiscounts = Math.max(0, cartSubtotalVnd - effectiveVoucherDiscount - subscriptionDiscount);
  const maxRedeemPoints =
    paymentMethod === 'points'
      ? 0
      : Math.min(
          availablePoints,
          Math.floor((cartSubtotalVnd * 0.3) / 100),
          Math.floor(remainingSubtotalAfterDiscounts / 100)
        );

  useEffect(() => {
    if (pointsToRedeem > maxRedeemPoints) {
      setPointsToRedeem(maxRedeemPoints);
    }
  }, [maxRedeemPoints, pointsToRedeem]);

  useEffect(() => {
    if (pointsTouched || maxRedeemPoints <= 0) return;
    try {
      if (window.sessionStorage.getItem('roar_use_points_discount') === '1') {
        setPointsToRedeem(maxRedeemPoints);
      }
    } catch {
      // ignore
    }
  }, [maxRedeemPoints, pointsTouched]);

  const effectivePointsToRedeem = paymentMethod === 'points' ? 0 : Math.min(pointsToRedeem, maxRedeemPoints);
  const pointsDiscount = effectivePointsToRedeem * 100;
  const grandTotal = Math.max(0, remainingSubtotalAfterDiscounts - pointsDiscount + shippingFee);
  const selectedPaymentOption = getPaymentOption(paymentMethod);

  const applyVoucher = useCallback(async (overrideCode?: string) => {
    const codeToUse = (overrideCode ?? voucherCode).trim().toUpperCase();
    if (!codeToUse) return;
    if (overrideCode !== undefined) setVoucherCode(codeToUse);

    // 1. Validate against ROAR Cube 3D Gift Wallet (Firestore + local)
    const cubeRes = await validateRoarCubeVoucher(codeToUse, cartSubtotalVnd);
    if (cubeRes.found) {
      if (cubeRes.valid && cubeRes.voucher) {
        const v = cubeRes.voucher;
        setVoucherDiscount(cubeRes.discountAmount);
        setAppliedVoucherType(v.discountType);
        setAppliedPromoMeta({
          code: v.code,
          discount_type: v.discountType,
          discount_value: v.discountValue,
          title_vi: v.titleVi,
          title_en: v.titleEn,
          isRoarCubeVoucher: true,
        });
        if (v.discountType === 'free_shipping') {
          setVoucherMsg(t(`Đã áp dụng ${v.code} (Miễn phí vận chuyển · ROAR Cube 3D)`, `Applied ${v.code} (Free Shipping · ROAR Cube 3D)`));
        } else {
          setVoucherMsg(
            t(
              `Đã áp dụng ${v.code} (-${formatPrice(cubeRes.discountAmount)} · ROAR Cube 3D)`,
              `Applied ${v.code} (-${formatPrice(cubeRes.discountAmount)} · ROAR Cube 3D)`
            )
          );
        }
      } else {
        setVoucherDiscount(0);
        setAppliedVoucherType('');
        setAppliedPromoMeta(null);
        setVoucherMsg(cubeRes.error || t('Mã ROAR Cube 3D không hợp lệ', 'Invalid ROAR Cube 3D voucher'));
      }
      return;
    }

    // 1b. Validate ROAR Digital Gift Card (ROAR-GC-XXXX-XXXX)
    if (codeToUse.startsWith('ROAR-GC-')) {
      const gcRes = await apiFetch('/api/gift/digital-cards/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardCode: codeToUse }),
      });
      const gcData = await gcRes.json().catch(() => ({}));
      const card = gcData?.card;
      if (gcRes.ok && card && card.status === 'active' && Number(card.remaining_balance_vnd || 0) > 0) {
        const usable = Math.min(Number(card.remaining_balance_vnd), cartSubtotalVnd);
        setVoucherDiscount(usable);
        setAppliedVoucherType('fixed');
        setAppliedPromoMeta({
          code: card.card_code,
          discount_type: 'fixed',
          discount_value: usable,
          title_vi: `Thẻ Quà Tặng Điện Tử ${card.card_code}`,
          title_en: `Digital Gift Card ${card.card_code}`,
          isDigitalGiftCard: true,
        });
        setVoucherMsg(
          t(
            `Đã áp dụng Thẻ Quà Tặng ${card.card_code} (-${formatPrice(usable)} · Số dư còn ${formatPrice(Math.max(0, Number(card.remaining_balance_vnd) - usable))})`,
            `Applied Gift Card ${card.card_code} (-${formatPrice(usable)})`
          )
        );
      } else {
        setVoucherDiscount(0);
        setAppliedVoucherType('');
        setAppliedPromoMeta(null);
        setVoucherMsg(gcData?.error || t('Thẻ quà tặng không hợp lệ hoặc đã hết số dư', 'Gift card invalid or depleted'));
      }
      return;
    }

    // 2. Fallback to standard ROAR Coffee server promotions
    const res = await apiFetch('/api/promotions/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: codeToUse, subtotal: cartSubtotalVnd }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok && d.valid) {
      setVoucherDiscount(d.discountAmount || 0);
      const dtype = d.promo?.discount_type || '';
      setAppliedVoucherType(dtype);
      setAppliedPromoMeta(d.promo || null);
      if (dtype === 'free_shipping') {
        setVoucherMsg(t(`Đã áp dụng mã ${d.promo.code} (Miễn phí vận chuyển)`, `Applied ${d.promo.code} (Free Shipping)`));
      } else if (dtype === 'product_gift') {
        const giftTitle = lang === 'vi' ? d.promo.gift_product_name_vi || d.promo.title_vi : d.promo.gift_product_name_en || d.promo.title_en;
        setVoucherMsg(t(`Đã đính kèm Quà tặng miễn phí: ${giftTitle}`, `Attached Free Gift: ${giftTitle}`));
      } else {
        setVoucherMsg(
          t(`Đã áp dụng mã ${d.promo.code} (-${formatPrice(d.discountAmount)})`, `Applied ${d.promo.code} (-${formatPrice(d.discountAmount)})`)
        );
      }
    } else {
      setVoucherDiscount(0);
      setAppliedVoucherType('');
      setAppliedPromoMeta(null);
      setVoucherMsg(d.error || t('Mã không hợp lệ', 'Invalid code'));
    }
  }, [apiFetch, cartSubtotalVnd, formatPrice, lang, t, voucherCode]);

  useEffect(() => {
    if (cartSubtotalVnd <= 0) return;
    try {
      const pending = pendingVoucherCode || window.sessionStorage.getItem('roar_pending_promo');
      if (pending) {
        window.sessionStorage.removeItem('roar_pending_promo');
        applyVoucher(pending);
      }
    } catch {
      // ignore storage access issues
    }
  }, [cartSubtotalVnd, applyVoucher, pendingVoucherCode]);

  const checkoutIdemKeyRef = useRef<string>('');
  const checkoutCartSig = useMemo(
    () =>
      cart
        .map((c) => `${c.productId}:${c.sku}:${c.quantity}`)
        .sort()
        .join('|'),
    [cart]
  );

  useEffect(() => {
    checkoutIdemKeyRef.current = '';
  }, [checkoutCartSig, paymentMethod, voucherCode]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      if (!checkoutIdemKeyRef.current) {
        const rand =
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
        checkoutIdemKeyRef.current = `roar-ord-${rand}`;
      }
      const idempotencyKey = checkoutIdemKeyRef.current;
      const planNote =
        deliveryPlan === 'once'
          ? ''
          : `[Giao định kỳ -10%: ${getDeliveryPlanLabel(deliveryPlan, 'vi')}]`;
      const slotLabelMap: Record<string, string> = {
        morning: 'Sáng (08:00–12:00)',
        afternoon: 'Chiều (13:00–17:00)',
        evening: 'Tối (18:00–21:00)',
      };
      const scheduleParts = [
        preferredDeliveryDate ? `Ngày ${preferredDeliveryDate}` : '',
        deliveryTimeSlot ? slotLabelMap[deliveryTimeSlot] : '',
      ].filter(Boolean);
      const scheduleNote = scheduleParts.length > 0 ? `[Hẹn giao: ${scheduleParts.join(' · ')}]` : '';
      const carrierNote = !isVoucherOnlyCart && activeCarrierQuote ? `[ĐVVC khách chọn: ${activeCarrierQuote.name} · ${activeCarrierQuote.etaDays}]` : '';
      const giftParts = enableGiftWrap
        ? [
            hidePriceOnSlip ? 'Ẩn giá trên phiếu' : 'Kèm phiếu tiêu chuẩn',
            giftRecipientName.trim() ? `Người nhận: ${giftRecipientName.trim()}` : '',
            giftGreetingText.trim() ? `Lời chúc in thiệp: "${giftGreetingText.trim()}"` : '',
          ].filter(Boolean)
        : [];
      const giftWrapNote = enableGiftWrap ? `[GÓI QUÀ & THIỆP ROAR: ${giftParts.join(' · ')}]` : '';
      const submittedNotes = [notes.trim(), giftWrapNote, carrierNote, scheduleNote, planNote].filter(Boolean).join(' | ');
      const res = await apiFetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          currency,
          items: cart.map((c) => ({ productId: c.productId, sku: c.sku, variantLabel: c.variantLabel, quantity: c.quantity })),
          voucherCode:
            voucherDiscount > 0 || appliedVoucherType === 'free_shipping' || appliedVoucherType === 'product_gift'
              ? voucherCode.trim()
              : '',
          pointsToRedeem: effectivePointsToRedeem,
          paymentMethod,
          deliveryPlan,
          subscriptionDiscount,
          notes: submittedNotes,
          ambassadorCode: getActiveAmbassadorCode() || undefined,
          invoiceInfo: requireInvoice
            ? {
                required: true,
                companyName: invoiceCompanyName.trim(),
                taxId: invoiceTaxId.trim(),
                companyAddress: invoiceCompanyAddress.trim(),
                invoiceEmail: (invoiceEmail || customerEmail).trim(),
              }
            : { required: false },
        }),
      });
      const snapshotItems = cart.map((c) => ({
        sku: c.sku,
        product_name_vi: c.nameVi,
        product_name_en: c.nameEn,
        variant_label: c.variantLabel,
        quantity: c.quantity,
        unit_price_vnd: c.unitPriceVnd,
        line_total_vnd: c.unitPriceVnd * c.quantity,
      }));
      const d = await res.json();
      if (res.ok) {
        checkoutIdemKeyRef.current = '';
        saveLastOrderSnapshot({
          orderCode: String(d.order?.orderNumber || d.order?.order_number || `ROAR-${Date.now().toString().slice(-6)}`),
          createdAt: new Date().toISOString(),
          totalVnd: Number(d.order?.total || d.order?.total_vnd || d.totalVnd || 0),
          items: cart.map((c) => ({
            productId: c.productId,
            slug: c.slug,
            sku: c.sku,
            nameVi: c.nameVi,
            nameEn: c.nameEn,
            variantLabel: c.variantLabel,
            quantity: c.quantity,
            unitPriceVnd: c.unitPriceVnd,
            unitPriceUsd: c.unitPriceUsd,
            imageKey: c.imageKey,
          })),
        });
        trackSocialFlowUtmConversion({
          eventType: 'order',
          revenueVnd: Number(d.order?.total_vnd || d.totalVnd || 0),
          promoCode: voucherCode.trim(),
        });
        if (requireInvoice && saveVatForNext && invoiceCompanyName.trim() && invoiceTaxId.trim()) {
          saveVatProfile(user?.id, {
            companyName: invoiceCompanyName,
            taxId: invoiceTaxId,
            companyAddress: invoiceCompanyAddress,
            invoiceEmail: invoiceEmail || customerEmail,
          });
        }
        if (voucherCode.trim()) {
          markRoarCubeVoucherUsed(voucherCode.trim(), d.order?.orderNumber || '').catch(() => {});
        }
        setConfirmedItems(snapshotItems);
        setConfirmedOrder(d.order);
        setConfirmedGiftDispatches(Array.isArray(d.giftDispatches) ? d.giftDispatches : []);
        if (d.order?.orderNumber) {
          const isAwaiting =
            d.order.paymentStatus === 'awaiting_payment' ||
            (paymentMethod !== 'cod' && paymentMethod !== 'wallet' && paymentMethod !== 'points' && d.order.paymentStatus !== 'paid');
          if (isAwaiting && Number(d.order.total || 0) > 0) {
            saveUnfinishedOrderReminder({
              orderNumber: String(d.order.orderNumber),
              totalVnd: Math.max(0, Number(d.order.total || 0)),
              paymentMethod,
              createdAt: new Date().toISOString(),
            });
          } else {
            clearUnfinishedOrderReminder(String(d.order.orderNumber));
          }
        }
        setConfirmedDeliveryPlan(deliveryPlan);
        setConfirmedSubDiscount(Number(d.order?.subscriptionDiscount ?? subscriptionDiscount));
        setConfirmedMembership(d.membership || null);
        setPendingVoucherCode('');
        clearCart();
        try {
          window.sessionStorage.removeItem('roar_gift_box_note');
          window.sessionStorage.removeItem('roar_gift_card_note');
          window.sessionStorage.removeItem('roar_use_points_discount');
          window.sessionStorage.removeItem(DELIVERY_PLAN_KEY);
        } catch {
          // ignore
        }
        if (!user && d.auth?.token && d.auth?.user) {
          setAuthSession(d.auth.user, d.auth.token);
        } else {
          const nextBal =
            typeof d.updatedWalletBalanceVnd === 'number'
              ? d.updatedWalletBalanceVnd
              : typeof d.order?.walletBalanceVnd === 'number'
                ? d.order.walletBalanceVnd
                : undefined;
          const patch: Record<string, any> = {};
          if (nextBal !== undefined) patch.walletBalanceVnd = nextBal;
          if (d.updatedPoints && typeof d.updatedPoints === 'object') patch.points = d.updatedPoints;
          if (Object.keys(patch).length > 0) patchUser(patch);
          void refreshUser();
          void refreshGameClaims();
        }
        const activeIssuedCount = Array.isArray(d.giftDispatches)
          ? d.giftDispatches.filter((g: any) => g.status === 'active').length
          : 0;
        showToast(
          activeIssuedCount > 0
            ? t(
                `Thanh toán thành công! Đã cấp ngay ${activeIssuedCount} mã E-Voucher điện tử.`,
                `Payment complete! ${activeIssuedCount} active E-Voucher code(s) issued immediately.`
              )
            : d.membership?.isNewMember
              ? t('Đặt hàng thành công & đã kích hoạt thẻ Thành viên mới ROAR!', 'Order placed & your new ROAR Member profile is active!')
              : t('Đơn hàng đã được tạo thành công!', 'Order placed successfully!')
        );
      } else {
        showToast(d.error || t('Không thể tạo đơn hàng.', 'Unable to place order.'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const finalConfirmedTotal = Math.max(0, Number(confirmedOrder.total || 0));
    const confirmedDeliveryLabel =
      confirmedDeliveryPlan !== 'once' ? getDeliveryPlanLabel(confirmedDeliveryPlan, lang) : undefined;
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 py-6">
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#00552B]/20 dark:border-white/10 p-5 sm:p-6 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-[#00552B] dark:text-[#C6A667] mx-auto" />
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {confirmedGiftDispatches.some((gd: any) => gd.status === 'active')
                ? t('Thanh Toán Hoàn Tất · Đã Cấp Mã E-Voucher!', 'Payment Complete · E-Vouchers Issued!')
                : t('Đã Ghi Nhận Đơn Hàng', 'Order Recorded')}
            </h1>
            <p className="font-mono text-base font-bold text-[#00552B] dark:text-[#C6A667]">{confirmedOrder.orderNumber}</p>
          </div>
          {confirmedGiftDispatches.length > 0 && (
            <div className="rounded-xl border border-[#C6A667]/50 bg-[#0F1B15] text-[#F1EFEA] p-4 sm:p-5 text-left space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C6A667] shrink-0" />
                  <h2 className="text-sm font-bold text-[#F3D79B]">
                    {confirmedGiftDispatches.some((gd: any) => gd.status === 'active')
                      ? t(
                          `Mã E-Voucher Điện Tử Đã Kích Hoạt (${confirmedGiftDispatches.length})`,
                          `Active Digital E-Voucher Codes (${confirmedGiftDispatches.length})`
                        )
                      : t(
                          `Danh Sách E-Voucher Chờ Kích Hoạt (${confirmedGiftDispatches.length})`,
                          `Digital E-Vouchers Awaiting Payment (${confirmedGiftDispatches.length})`
                        )}
                  </h2>
                </div>
                <Link
                  to={localePath('/account?tab=vouchers')}
                  className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#C6A667] hover:bg-[#d8b878] text-[#111111]"
                >
                  {t('Mở Ví Voucher →', 'Open My Vouchers →')}
                </Link>
              </div>
              <p className="text-xs text-[#F1EFEA]/75 leading-relaxed">
                {confirmedGiftDispatches.some((gd: any) => gd.status === 'active')
                  ? t(
                      'Mã điện tử đã được lưu ngay vào Tài khoản → Ví Voucher và Hộp thư Thông báo của bạn (đồng thời gửi tới Email đặt hàng). Sao chép mã bên dưới để sử dụng hoặc tặng ngay.',
                      'Your electronic voucher codes have been saved to My Vouchers & Notifications (and emailed). Copy any code below to redeem or share immediately.'
                    )
                  : t(
                      'Hoàn tất chuyển khoản QR để hệ thống mở khóa ngay các mã E-Voucher điện tử của bạn.',
                      'Complete your QR transfer so our system can unlock your E-Voucher codes.'
                    )}
              </p>
              <div className="space-y-2">
                {confirmedGiftDispatches.map((gd: any) => {
                  const isActive = gd.status === 'active' && !gd.is_code_masked;
                  const cardShareText = [
                    `🎁 Phiếu Quà Tặng Điện Tử ROAR COFFEE® trị giá ${Number(gd.face_value_vnd || 0).toLocaleString('vi-VN')}₫`,
                    `🔑 Mã E-Voucher: ${gd.voucher_code}`,
                    `⏳ Hạn dùng đến: ${String(gd.expires_at || '').slice(0, 10)}`,
                    `☕ Áp dụng trực tiếp tại Giỏ hàng / Thanh toán trên website ROAR COFFEE®`,
                  ].join('\n');
                  return (
                    <div
                      key={gd.id || gd.voucher_code}
                      className="rounded-lg bg-white/6 border border-white/12 p-3 flex flex-wrap items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <code className="font-mono text-sm font-bold tracking-wider text-[#F3D79B]">
                            {gd.voucher_code}
                          </code>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              isActive ? 'bg-[#00552B] text-white' : 'bg-[#C6A667]/25 text-[#F3D79B]'
                            }`}
                          >
                            {isActive ? t('Đã kích hoạt', 'Active') : t('Chờ thanh toán', 'Pending')}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#F1EFEA]/70">
                          {formatPrice(Number(gd.face_value_vnd || 0))} · {t('HSD:', 'Valid until:')}{' '}
                          {String(gd.expires_at || '').slice(0, 10)}
                        </p>
                      </div>
                      {isActive && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(gd.voucher_code);
                              } catch {
                                // ignore
                              }
                              setCopiedVoucherId(String(gd.id || gd.voucher_code));
                              showToast(t(`Đã sao chép mã ${gd.voucher_code}`, `Copied ${gd.voucher_code}`));
                              window.setTimeout(() => setCopiedVoucherId(null), 2000);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/12 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                          >
                            {copiedVoucherId === String(gd.id || gd.voucher_code) ? (
                              <Check className="w-3 h-3 text-[#86EFAC]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{t('Sao chép mã', 'Copy Code')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(cardShareText);
                              } catch {
                                // ignore
                              }
                              showToast(t('Đã sao chép thiệp E-Voucher để gửi Zalo/SMS/Email!', 'Copied E-Voucher share card!'));
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-[11px] font-bold cursor-pointer"
                          >
                            <span>{t('Sao chép thiệp', 'Copy Card')}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {confirmedMembership?.memberCode && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-700/40 px-4 py-3 text-xs text-left flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[#00552B] dark:text-emerald-300">
                  {confirmedMembership.isNewMember
                    ? t('Chúc mừng Thành viên mới ROAR CLUB!', 'Welcome New ROAR CLUB Member!')
                    : t('Đã ghi nhận vào hồ sơ Khách hàng ROAR', 'Recorded in ROAR Customer Profile')}
                </p>
                <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                  {confirmedMembership.fullName} · {t('Mã thành viên:', 'Member ID:')}{' '}
                  <span className="font-mono font-bold">{confirmedMembership.memberCode}</span>
                </p>
              </div>
              {confirmedMembership.isNewMember && Number(confirmedMembership.welcomePoints || 0) > 0 && (
                <span className="px-2.5 py-1 rounded bg-[#00552B] text-white font-mono font-bold">
                  +{confirmedMembership.welcomePoints} pts
                </span>
              )}
            </div>
          )}
          {Number(confirmedOrder.orderBonusPoints || 0) > 0 && (
            <div className="rounded-lg bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/40 px-4 py-3 text-xs text-left flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Gamepad2 className="w-5 h-5 text-[#C6A667] shrink-0" />
                <div>
                  <p className="font-bold text-[#C6A667]">
                    {t(
                      `Tặng ngay +${confirmedOrder.orderBonusPoints} điểm ROAR Play (+2 lượt chơi ${TOTAL_GAMES_COUNT} Mini-Game)!`,
                      `Unlocked +${confirmedOrder.orderBonusPoints} Instant ROAR Play Points (+2 Mini-Game Plays)!`
                    )}
                  </p>
                  <p className="text-[11px] text-[#F8F5EF]/75 mt-0.5">
                    {t(
                      'Điểm đã cộng sẵn sàng — vào sảnh game thử vận may & săn thêm quà ngay.',
                      'Credited immediately — jump into ROAR Play for extra chances to win gifts.'
                    )}
                  </p>
                </div>
              </div>
              <Link
                to={localePath('/play')}
                className="px-3.5 py-1.5 rounded bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold whitespace-nowrap shrink-0"
              >
                {t('Chơi ngay →', 'Play Now →')}
              </Link>
            </div>
          )}
          <div className="rounded-lg bg-gradient-to-r from-[#5A1818] via-[#3A1412] to-[#0E281B] text-[#F8F5EF] border border-[#C6A667]/45 px-4 py-3 text-xs text-left flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Gift className="w-5 h-5 text-[#C6A667] shrink-0" />
              <div>
                <p className="font-bold text-[#F3D79B]">
                  {t(
                    'Chia Lộc Sau Đơn Hàng · Tặng 5 Bao Lì Xì ROAR cho bạn bè!',
                    'Share Post-Order Luck · Send 5 ROAR Lucky Envelopes to Friends!'
                  )}
                </p>
                <p className="text-[11px] text-[#F8F5EF]/80 mt-0.5">
                  {t(
                    'Mỗi bạn bốc 1 phong bì nhận voucher -50K, -25K, -10% hoặc Freeship; đủ 3 người mở bạn nhận thêm thưởng.',
                    'Each friend opens 1 envelope for 50K, 25K, 10% OFF or Freeship vouchers — instant viral gifting.'
                  )}
                </p>
              </div>
            </div>
            <Link
              to={localePath(`/lucky-envelope?fromOrder=${encodeURIComponent(confirmedOrder.orderNumber)}`)}
              className="px-3.5 py-1.5 rounded bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold whitespace-nowrap shrink-0"
            >
              {t('Tạo Bao Lì Xì 5 Suất →', 'Create 5-Slot Envelope →')}
            </Link>
          </div>

          {/* Post-Checkout Viral Loop: 9:16 Clean-Roast Order Story Card + Invite 2 Friends Unlock 50K */}
          <div className="rounded-lg bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 px-4 py-3.5 text-xs text-left space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#C6A667] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-[#F3D79B]">
                    {t(
                      'Khoe Đơn "100% Cà Phê Sạch" Lên Story · Mở Khóa Quà 50K Cho Đơn Sau',
                      'Share Your 100% Pure-Roast Order Story · Unlock 50K Next Order'
                    )}
                  </p>
                  <p className="text-[11px] text-[#F8F5EF]/80 mt-0.5">
                    {t(
                      'Tải ngay thẻ Story 9:16 kèm mã đơn & QR mời bạn, hoặc rủ 2 đồng nghiệp cùng mở khóa voucher ROARNHOM50 (-50K) / Phin Giấy 0₫.',
                      'Download a 9:16 Story badge stamped with your order & QR, or invite 2 friends to unlock ROARNHOM50 (-50K) / Free Drip Bag.'
                    )}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={exportingOrderCard}
                onClick={async () => {
                  setExportingOrderCard(true);
                  try {
                    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
                    const inviteUrl = `${origin}/mo-khoa-qua-nhom?ref=${encodeURIComponent(confirmedOrder.orderNumber)}`;
                    const itemCount = confirmedItems.reduce((sum, it) => sum + Number(it?.quantity || 1), 0) || 1;
                    await exportViralStoryCardPng({
                      kicker: 'ROAR COFFEE® · CHỨNG NHẬN ĐƠN RANG MỘC',
                      title: 'Tôi Chọn 100% Cà Phê Rang Mộc Sạch',
                      heroValue: '100%',
                      heroUnit: 'KHÔNG TẨM BƠ · KHÔNG ĐẬU NÀNH',
                      verdictBadge: `ĐƠN ${confirmedOrder.orderNumber} · RANG MỚI 48H`,
                      verdictTone: 'emerald',
                      verdictSummary: `Vừa chốt ${itemCount} sản phẩm rang mộc chuẩn Tây Nguyên — rang mới theo đơn & đóng van 1 chiều giữ trọn hương nguyên bản.`,
                      metrics: [
                        { label: 'Mã đơn xác thực', value: confirmedOrder.orderNumber, accent: 'gold' },
                        { label: 'Cam kết rang', value: 'Rang mới 48h', accent: 'emerald' },
                        { label: 'Quà mời bạn', value: 'ROARNHOM50 (-50K)', accent: 'amber' },
                      ],
                      targetUrl: inviteUrl,
                      voucherCode: 'ROARNHOM50',
                      voucherSubtitle: 'Quét QR nhận ngay mã -50K hoặc Phin Giấy 0₫',
                      ctaLine: 'Quét QR để nhận quà cà phê sạch cùng mình!',
                      fileSlug: `roar-don-ca-phe-sach-${confirmedOrder.orderNumber}`,
                    });
                    showToast(
                      t(
                        'Đã tải thẻ Story 9:16! Đăng lên Facebook/IG/TikTok ngay nhé.',
                        '9:16 Story card downloaded! Ready to post on IG/TikTok.'
                      )
                    );
                  } catch {
                    showToast(t('Không thể xuất ảnh thẻ lúc này, thử lại sau.', 'Unable to export card right now.'));
                  } finally {
                    setExportingOrderCard(false);
                  }
                }}
                className="px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {exportingOrderCard
                    ? t('Đang xuất thẻ 9:16...', 'Rendering 9:16 card...')
                    : t('Tải Thẻ Story 9:16 Khoe Đơn', 'Download 9:16 Order Story Card')}
                </span>
              </button>
              <Link
                to={localePath(`/mo-khoa-qua-nhom?ref=${encodeURIComponent(confirmedOrder.orderNumber)}`)}
                className="px-3.5 py-2 rounded-lg bg-white/12 hover:bg-white/20 text-white border border-white/20 font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Users className="w-3.5 h-3.5 text-[#E6CB8A] shrink-0" />
                <span>{t('Mời 2 Bạn Mở Khóa 50K / Phin 0₫ →', 'Invite 2 Friends · Unlock 50K →')}</span>
              </Link>
            </div>
          </div>
          <div className="bg-[#F8F5EF] dark:bg-[#0E1512] p-4 rounded-lg text-sm space-y-1 text-left">
            <div className="flex justify-between">
              <span>{t('Tổng thanh toán:', 'Total Due:')}</span>
              <span className="font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">{formatPrice(finalConfirmedTotal)}</span>
            </div>
            {confirmedDeliveryLabel && confirmedSubDiscount > 0 && (
              <div className="flex justify-between text-xs text-[#00552B] dark:text-[#C6A667]">
                <span>{confirmedDeliveryLabel}</span>
                <span className="font-mono font-semibold tabular-nums">-{formatPrice(confirmedSubDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
              <span>{t('Phương thức:', 'Method:')}</span>
              <span className="font-semibold">
                {lang === 'vi'
                  ? getPaymentOption(confirmedOrder.paymentMethod).labelVi
                  : getPaymentOption(confirmedOrder.paymentMethod).labelEn}
              </span>
            </div>
            {confirmedOrder.invoiceInfo?.required && (
              <div className="mt-2 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs space-y-0.5">
                <p className="font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{t('Thông tin xuất Hóa đơn VAT Công ty:', 'Company VAT Invoice Requested:')}</span>
                </p>
                <p>{confirmedOrder.invoiceInfo.companyName} · MST: <span className="font-mono font-bold">{confirmedOrder.invoiceInfo.taxId}</span></p>
                <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">{confirmedOrder.invoiceInfo.companyAddress}</p>
                <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">Email e-Invoice: {confirmedOrder.invoiceInfo.invoiceEmail}</p>
              </div>
            )}
          </div>

          <PaymentQRPanel
            orderNumber={confirmedOrder.orderNumber}
            customerEmail={confirmedOrder.customerEmail || customerEmail}
            paymentMethod={confirmedOrder.paymentMethod || paymentMethod}
            totalVnd={finalConfirmedTotal}
          />

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                printOrderInvoice(
                  {
                    orderNumber: confirmedOrder.orderNumber,
                    customerName,
                    customerEmail: confirmedOrder.customerEmail || customerEmail,
                    customerPhone,
                    shippingAddress,
                    paymentMethod: confirmedOrder.paymentMethod || paymentMethod,
                    subtotal: confirmedOrder.subtotal ?? cartSubtotalVnd,
                    discountAmount: confirmedOrder.discountAmount ?? 0,
                    subscriptionDiscount: confirmedSubDiscount,
                    deliveryPlanLabel: confirmedDeliveryLabel,
                    pointsDiscount: confirmedOrder.pointsDiscount ?? 0,
                    shippingFee: confirmedOrder.shippingFee ?? 0,
                    total: finalConfirmedTotal,
                    items: confirmedItems,
                    invoiceInfo: confirmedOrder.invoiceInfo,
                  },
                  lang,
                  formatPrice,
                  settings
                )
              }
              className="inline-flex items-center gap-1.5 px-5 py-2.5 border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-semibold rounded hover:bg-[#00552B]/5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t('In hóa đơn / Lưu PDF', 'Print Receipt / Save PDF')}</span>
            </button>
            <Link to={localePath('/orders/track')} className="px-5 py-2.5 bg-[#00552B] text-white text-xs font-semibold rounded">
              {t('Tra cứu đơn hàng', 'Track Order')}
            </Link>
            <Link to={localePath('/shop')} className="px-5 py-2.5 border border-[#202020]/20 dark:border-white/20 text-xs font-medium rounded">
              {t('Tiếp tục khám phá', 'Continue Browsing')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA]">{t('Thanh toán đơn hàng', 'Checkout')}</h1>
        <span className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
          {user ? t(`Đăng nhập: ${user.memberCode}`, `Member: ${user.memberCode}`) : t('Thanh toán không cần tài khoản (Khách vãng lai)', 'Guest Checkout')}
        </span>
      </div>

      <form onSubmit={handleCheckout} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
            <h2 className="text-lg font-bold">{t('Thông tin Giao hàng', 'Shipping Information')}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Họ và tên *', 'Full Name *')}</label>
                <input type="text" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">Email *</label>
                <input type="email" required value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Số điện thoại *', 'Phone *')}</label>
                <input type="tel" required value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
              </div>
            </div>
            <div className="text-sm">
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Địa chỉ nhận hàng chi tiết *', 'Full Delivery Address *')}</label>
              <input type="text" required value={shippingAddress} onChange={(e) => setShippingAddress(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
            </div>
            {/* Preferred Delivery Date & Time Slot */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-sm">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Hẹn ngày nhận hàng (tùy chọn)', 'Preferred Delivery Date (optional)')}</span>
                </label>
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={preferredDeliveryDate}
                  onChange={(e) => setPreferredDeliveryDate(e.target.value)}
                  className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                  <Clock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Khung giờ giao hàng', 'Delivery Time Window')}</span>
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'morning', vi: 'Sáng 8–12h', en: '8am–12pm' },
                    { id: 'afternoon', vi: 'Chiều 13–17h', en: '1pm–5pm' },
                    { id: 'evening', vi: 'Tối 18–21h', en: '6pm–9pm' },
                  ] as const).map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setDeliveryTimeSlot(deliveryTimeSlot === slot.id ? '' : slot.id)}
                      className={`py-2 px-1.5 rounded border text-[11px] font-semibold cursor-pointer transition-colors ${
                        deliveryTimeSlot === slot.id
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'bg-white dark:bg-[#0E1512] border-[#202020]/15 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]'
                      }`}
                    >
                      {t(slot.vi, slot.en)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Carrier Selector (GHN / GHTK / Viettel Post) */}
            {!isVoucherOnlyCart && carrierQuotes.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    {t('Chọn đơn vị vận chuyển ưu tiên', 'Preferred Delivery Carrier')}
                  </span>
                  {shippingFee === 0 && (
                    <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#7CE0AD]">
                      {t('Đơn đủ chuẩn Freeship 0 ₫', 'Eligible for Free Shipping')}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {carrierQuotes.map((q) => {
                    const active = selectedCarrier === q.carrier;
                    return (
                      <button
                        key={q.carrier}
                        type="button"
                        onClick={() => setSelectedCarrier(q.carrier)}
                        className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#00552B] bg-[#00552B]/8 dark:bg-[#C6A667]/12'
                            : 'border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] hover:border-[#00552B]/50'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">{q.name}</p>
                        <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5 tabular-nums">
                          {q.etaDays} · {shippingFee === 0 ? '0 ₫ (Freeship)' : formatPrice(q.feeVnd)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="text-sm">
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">{t('Ghi chú đơn hàng', 'Order Notes')}</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2" />
            </div>
          </div>

          {/* Gift Wrap & Printed Greeting Card (Free ROAR Gifting Concierge) */}
          {!isVoucherOnlyCart && (
            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#C6A667]/40 dark:border-[#C6A667]/30 p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#C6A667]/15 text-[#8A6D2D] dark:text-[#F3D79B] flex items-center justify-center shrink-0 mt-0.5">
                    <Gift className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {t('Gói Quà Cao Cấp & Thiệp In Lời Chúc (Miễn phí)', 'Complimentary Gift Wrap & Printed Card')}
                    </h2>
                    <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      {t(
                        'ROAR Coffee đóng hộp giấy mỹ thuật, thắt ruy-băng vàng đồng & in thiệp lời chúc kèm đơn — tùy chọn ẩn giá tiền trên phiếu giao hàng.',
                        'Complimentary kraft gift wrap, bronze ribbon & printed greeting card — with optional price-hidden packing slip.'
                      )}
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer select-none shrink-0 pt-0.5">
                  <input
                    type="checkbox"
                    checked={enableGiftWrap}
                    onChange={(e) => setEnableGiftWrap(e.target.checked)}
                    className="w-4 h-4 accent-[#00552B] rounded cursor-pointer"
                  />
                  <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    {t('Gói quà', 'Gift Wrap')}
                  </span>
                </label>
              </div>

              {enableGiftWrap && (
                <div className="space-y-3 pt-3 border-t border-[#202020]/10 dark:border-white/10 text-sm">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                        {t('Tên người nhận trên thiệp (tùy chọn)', 'Recipient Name on Card (optional)')}
                      </label>
                      <input
                        type="text"
                        value={giftRecipientName}
                        onChange={(e) => setGiftRecipientName(e.target.value.slice(0, 60))}
                        placeholder={t('VD: Gửi Anh Minh / Team Marketing...', 'e.g. Dear Alex / Product Team...')}
                        className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2 text-xs"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#202020]/85 dark:text-[#F1EFEA]/85 cursor-pointer pt-4 sm:pt-5">
                      <input
                        type="checkbox"
                        checked={hidePriceOnSlip}
                        onChange={(e) => setHidePriceOnSlip(e.target.checked)}
                        className="w-4 h-4 accent-[#00552B] rounded cursor-pointer"
                      />
                      <span>{t('Ẩn giá tiền trên phiếu đóng gói giao hàng', 'Hide prices on delivery packing slip')}</span>
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70">
                        {t('Lời chúc in lên thiệp mỹ thuật ROAR', 'Printed Greeting Message')}
                      </label>
                      <span className="text-[10.5px] font-mono text-[#202020]/45 dark:text-[#F1EFEA]/45">
                        {giftGreetingText.length}/220
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        {
                          label: t('Sinh nhật', 'Birthday'),
                          text: t(
                            'Chúc mừng sinh nhật rực rỡ! Chúc bạn mỗi buổi sáng đều tràn đầy năng lượng cùng hương cà phê rang mộc ROAR.',
                            'Happy Birthday! Wishing you bright mornings and bold energy with freshly roasted ROAR Coffee.'
                          ),
                        },
                        {
                          label: t('Tri ân Đối tác', 'Partner Thanks'),
                          text: t(
                            'Trân trọng cảm ơn sự đồng hành quý báu của Quý đối tác. Kính chúc hợp tác bền vững và thành công rực rỡ!',
                            'Thank you for your valued partnership. Wishing you continued success and energizing mornings!'
                          ),
                        },
                        {
                          label: t('Chúc ngày mới', 'Daily Boost'),
                          text: t(
                            'Gửi bạn chút hương cà phê Tây Nguyên đậm vị để ngày mới thêm tỉnh táo và nhiều cảm hứng!',
                            'Sending you freshly roasted Vietnam Highlands coffee for an inspired and energized day!'
                          ),
                        },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setGiftGreetingText(preset.text)}
                          className="px-2.5 py-1 rounded-md border border-[#C6A667]/45 bg-[#FAF7EF] dark:bg-[#1E2B24] hover:border-[#00552B] text-[11px] font-semibold text-[#00552B] dark:text-[#F3D79B] cursor-pointer transition-colors"
                        >
                          + {preset.label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      maxLength={220}
                      value={giftGreetingText}
                      onChange={(e) => setGiftGreetingText(e.target.value.slice(0, 220))}
                      placeholder={t(
                        'Nhập lời chúc bạn muốn ROAR Coffee in sẵn trên thiệp...',
                        'Write a personal note for ROAR Coffee to print on your gift card...'
                      )}
                      className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Company VAT Invoice Card */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] flex items-center justify-center shrink-0 mt-0.5">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Xuất hóa đơn công ty (VAT)', 'Company VAT E-Invoice')}
                  </h2>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {t(
                      'Hóa đơn điện tử GTGT được phát hành và gửi qua email sau khi đơn hàng được xác nhận.',
                      'Electronic VAT invoice will be issued and emailed once your order is confirmed.'
                    )}
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none shrink-0 pt-0.5">
                <input
                  type="checkbox"
                  checked={requireInvoice}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setRequireInvoice(checked);
                    if (checked) {
                      if (savedVatProfile) {
                        if (!invoiceCompanyName) setInvoiceCompanyName(savedVatProfile.companyName);
                        if (!invoiceTaxId) setInvoiceTaxId(savedVatProfile.taxId);
                        if (!invoiceCompanyAddress) setInvoiceCompanyAddress(savedVatProfile.companyAddress);
                        if (!invoiceEmail) setInvoiceEmail(savedVatProfile.invoiceEmail || customerEmail);
                      } else if (!invoiceEmail && customerEmail) {
                        setInvoiceEmail(customerEmail);
                      }
                    }
                  }}
                  className="w-4 h-4 accent-[#00552B] rounded cursor-pointer"
                />
                <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                  {t('Xuất hóa đơn', 'Request VAT')}
                </span>
              </label>
            </div>

            {requireInvoice && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#202020]/10 dark:border-white/10 text-sm">
                {savedVatProfile && (
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/20 dark:border-[#C6A667]/25 text-xs">
                    <span className="text-[#003D25] dark:text-[#F3D79B] font-medium truncate">
                      {t('Hồ sơ VAT đã lưu:', 'Saved VAT profile:')}{' '}
                      <strong className="font-semibold">{savedVatProfile.companyName}</strong> ({savedVatProfile.taxId})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setInvoiceCompanyName(savedVatProfile.companyName);
                        setInvoiceTaxId(savedVatProfile.taxId);
                        setInvoiceCompanyAddress(savedVatProfile.companyAddress);
                        setInvoiceEmail(savedVatProfile.invoiceEmail || customerEmail);
                        showToast(t('Đã điền thông tin VAT đã lưu!', 'Filled saved VAT info!'));
                      }}
                      className="text-[11px] font-bold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer shrink-0"
                    >
                      {t('Điền lại hồ sơ đã lưu', 'Apply Saved')}
                    </button>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                    {t('Tên công ty / Đơn vị xuất hóa đơn *', 'Company / Organization Name *')}
                  </label>
                  <input
                    type="text"
                    required={requireInvoice}
                    value={invoiceCompanyName}
                    onChange={(e) => setInvoiceCompanyName(e.target.value)}
                    placeholder={t('Ví dụ: Công ty TNHH Cà Phê Bản Lĩnh ROAR', 'e.g. ROAR Coffee Co., Ltd.')}
                    className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                    {t('Mã số thuế (MST) *', 'Tax Identification Number (MST) *')}
                  </label>
                  <input
                    type="text"
                    required={requireInvoice}
                    value={invoiceTaxId}
                    onChange={(e) => setInvoiceTaxId(e.target.value)}
                    placeholder={t('vd: 0312345678 hoặc 0312345678-001', 'e.g. 0312345678')}
                    className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                    {t('Email nhận hóa đơn điện tử *', 'E-Invoice Recipient Email *')}
                  </label>
                  <input
                    type="email"
                    required={requireInvoice}
                    value={invoiceEmail || customerEmail}
                    onChange={(e) => setInvoiceEmail(e.target.value)}
                    placeholder="ketoan@congty.vn"
                    className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                    {t('Địa chỉ công ty (theo Giấy phép kinh doanh) *', 'Registered Business Address *')}
                  </label>
                  <input
                    type="text"
                    required={requireInvoice}
                    value={invoiceCompanyAddress}
                    onChange={(e) => setInvoiceCompanyAddress(e.target.value)}
                    placeholder={t('Số nhà, Đường, Phường/Xã, Quận/Huyện, Tỉnh/TP', 'Street, Ward, District, City')}
                    className="w-full bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={saveVatForNext}
                      onChange={(e) => setSaveVatForNext(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#00552B] rounded cursor-pointer"
                    />
                    <span>{t('Lưu hồ sơ VAT này cho các lần đặt hàng sau', 'Save VAT profile for future orders')}</span>
                  </label>
                  <Link
                    to={localePath('/account?tab=profile')}
                    className="text-[11px] font-medium text-[#00552B] dark:text-[#C6A667] hover:underline"
                  >
                    {t('Quản lý trong Tài khoản →', 'Manage in Account →')}
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">{t('Phương thức Thanh toán', 'Payment Method')}</h2>
              <span className="text-xs text-[#00552B] dark:text-[#C6A667] font-medium flex items-center gap-1">
                <QrCode className="w-3.5 h-3.5" />
                <span>{t('VietQR · Ví ROAR · Điểm · COD', 'VietQR · ROAR Wallet · Points · COD')}</span>
              </span>
            </div>

            {user && (
              <div className="rounded-xl bg-[#003D25] text-white p-3.5 sm:p-4 border border-[#C6A667]/35 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#C6A667] font-semibold">
                      {t('Số dư Ví ROAR hiện còn', 'ROAR Wallet Balance')}
                    </p>
                    <p className="text-base font-mono font-bold tabular-nums">
                      {formatPrice(user.walletBalanceVnd || 0)}
                    </p>
                  </div>
                  <div className="h-7 w-px bg-white/15 hidden sm:block" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#C6A667] font-semibold">
                      {t('Điểm thưởng hiện còn', 'Available Reward Points')}
                    </p>
                    <p className="text-base font-mono font-bold tabular-nums">
                      {(user.points?.available || 0).toLocaleString('vi-VN')} {t('điểm', 'pts')}{' '}
                      <span className="text-[11px] font-normal text-[#F8F5EF]/75">
                        (≈ {formatPrice((user.points?.available || 0) * 100)})
                      </span>
                    </p>
                  </div>
                </div>
                <Link
                  to={localePath('/account?tab=wallet')}
                  className="px-3 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] font-bold text-[11px] shrink-0"
                >
                  {t('+ Nạp Ví (+10%–30%)', '+ Top Up Wallet')}
                </Link>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {PAYMENT_OPTIONS.map((opt) => {
                const selected = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      selected
                        ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/5 dark:bg-[#00552B]/25 ring-1 ring-[#00552B] dark:ring-[#C6A667]'
                        : 'border-[#202020]/12 dark:border-white/15 hover:border-[#00552B]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-bold text-white tracking-wide"
                        style={{ backgroundColor: opt.accentColor }}
                      >
                        {opt.badgeText}
                      </span>
                      {opt.isQR ? (
                        <Smartphone className="w-4 h-4 text-[#202020]/50 dark:text-[#F1EFEA]/50" />
                      ) : (
                        <Wallet className="w-4 h-4 text-[#202020]/50 dark:text-[#F1EFEA]/50" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">{lang === 'vi' ? opt.labelVi : opt.labelEn}</p>
                      <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5 leading-snug">
                        {lang === 'vi' ? opt.subVi : opt.subEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedPaymentOption.isQR && (
              <div className="p-3.5 bg-[#F8F5EF] dark:bg-[#0E1512] rounded-lg border border-[#00552B]/15 dark:border-white/10 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 flex items-start gap-2.5">
                <QrCode className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                <span>
                  {t(
                    `Sau khi nhấn "Xác nhận Đặt hàng", mã ${selectedPaymentOption.badgeText} kèm số tiền và nội dung chuyển khoản theo mã đơn sẽ hiển thị ngay để bạn quét trực tiếp.`,
                    `After placing your order, your ${selectedPaymentOption.badgeText} QR code with exact VND amount and order memo appears immediately for direct scanning.`
                  )}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold">{t('Tóm tắt & Ưu đãi', 'Summary & Vouchers')}</h2>
          <div className="space-y-2 max-h-48 overflow-y-auto text-xs border-b border-[#202020]/10 dark:border-white/10 pb-3">
            {cart.map((c) => (
              <div key={`${c.productId}-${c.sku}-${c.variantLabel}`} className="flex justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-medium block truncate">
                    {lang === 'vi' ? c.nameVi : c.nameEn} × {c.quantity}
                  </span>
                  <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 font-mono">
                    {c.sku} · {localizeVariantLabel(c.variantLabel, lang)} ({formatPrice(c.unitPriceVnd, c.unitPriceUsd)})
                  </span>
                </div>
                <span className="font-mono font-semibold tabular-nums shrink-0">{formatPrice(c.unitPriceVnd * c.quantity, c.unitPriceUsd * c.quantity)}</span>
              </div>
            ))}
          </div>

          <DeliveryPlanToggle
            plan={deliveryPlan}
            onChange={handleDeliveryPlanChange}
            savingsVnd={subscriptionDiscount}
            formatPrice={formatPrice}
            t={t}
          />

          <div className="space-y-2.5">
            {/* Dynamic Upsell & Discount Milestone Status Bar */}
            {availablePromos.length > 0 && (() => {
              const milestones = [...availablePromos]
                .filter((p) => Number(p.min_order_value || 0) > 0)
                .sort((a, b) => Number(a.min_order_value || 0) - Number(b.min_order_value || 0));
              if (milestones.length === 0) return null;

              const formatBenefit = (p: any) => {
                if (p.discount_type === 'percent') return t(`Giảm ${p.discount_value}%`, `${p.discount_value}% OFF`);
                if (p.discount_type === 'free_shipping') return t('Miễn phí vận chuyển', 'Free Shipping');
                return t(`Giảm ${formatPrice(Number(p.discount_value || 0))}`, `Save ${formatPrice(Number(p.discount_value || 0))}`);
              };

              const nextPromo = milestones.find((p) => cartSubtotalVnd < Number(p.min_order_value || 0));
              const bestUnlocked = [...milestones].reverse().find((p) => cartSubtotalVnd >= Number(p.min_order_value || 0));
              const targetVal = nextPromo ? Number(nextPromo.min_order_value) : Number(milestones[milestones.length - 1].min_order_value);
              const pct = Math.min(100, Math.max(4, Math.round((cartSubtotalVnd / Math.max(1, targetVal)) * 100)));
              const remaining = nextPromo ? Math.max(0, Number(nextPromo.min_order_value) - cartSubtotalVnd) : 0;

              return (
                <div className="rounded-xl bg-gradient-to-r from-[#00552B]/10 via-[#C6A667]/12 to-[#00552B]/10 dark:from-[#00552B]/30 dark:via-[#C6A667]/15 dark:to-[#00552B]/30 border border-[#00552B]/20 dark:border-[#C6A667]/30 p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2 text-xs">
                    {nextPromo ? (
                      <p className="text-[#202020] dark:text-[#F1EFEA] leading-snug">
                        {t('Mua thêm ', 'Add ')}
                        <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">{formatPrice(remaining)}</strong>
                        {t(' để mở khóa ưu đãi ', ' to unlock ')}
                        <strong className="text-[#00552B] dark:text-[#C6A667]">{formatBenefit(nextPromo)}</strong>
                        <span className="text-[11px] opacity-75"> ({nextPromo.code})</span>
                      </p>
                    ) : (
                      <p className="text-[#00552B] dark:text-[#C6A667] font-semibold leading-snug">
                        {t(
                          `Chúc mừng! Bạn đã đạt mốc ưu đãi cao nhất (${formatBenefit(bestUnlocked)})`,
                          `Unlocked! Your order qualifies for our highest offer (${formatBenefit(bestUnlocked)})`
                        )}
                      </p>
                    )}
                    {nextPromo ? (
                      <Link
                        to={localePath('/shop')}
                        className="px-2 py-1 rounded bg-[#00552B] text-white text-[10px] font-bold whitespace-nowrap shrink-0 hover:bg-[#003D25]"
                      >
                        {t('+ Mua thêm', '+ Add More')}
                      </Link>
                    ) : bestUnlocked ? (
                      <button
                        type="button"
                        onClick={() => applyVoucher(bestUnlocked.code)}
                        className="px-2 py-1 rounded bg-[#C6A667] text-[#111111] text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t('Áp dụng ngay', 'Apply Now')}
                      </button>
                    ) : null}
                  </div>

                  {/* Progress Track */}
                  <div className="space-y-1">
                    <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#00552B] via-[#007a3d] to-[#C6A667] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {milestones.slice(0, 4).map((m) => {
                        const unlocked = cartSubtotalVnd >= Number(m.min_order_value || 0);
                        return (
                          <button
                            key={m.code}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => unlocked && applyVoucher(m.code)}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                              unlocked
                                ? 'bg-[#00552B] text-white font-semibold cursor-pointer hover:bg-[#003D25]'
                                : 'bg-white/70 dark:bg-black/25 text-[#202020]/60 dark:text-[#F1EFEA]/60 border border-[#202020]/10 dark:border-white/10'
                            }`}
                          >
                            {unlocked ? '✓ ' : ''}
                            {formatPrice(Number(m.min_order_value))} · {formatBenefit(m)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="flex gap-2">
              <input
                type="text"
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                placeholder={t('Nhập mã voucher (vd: ROARWELCOME10)', 'Promo code (e.g. ROARWELCOME10)')}
                className="flex-1 bg-white dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded px-3 py-2 text-xs font-mono uppercase"
              />
              <button
                type="button"
                onClick={() => applyVoucher()}
                className="px-4 py-2 bg-[#00552B] text-white text-xs font-medium rounded cursor-pointer"
              >
                {t('Áp dụng', 'Apply')}
              </button>
            </div>
            {voucherMsg && <p className="text-xs text-[#00552B] dark:text-[#C6A667] font-medium">{voucherMsg}</p>}

            {/* 1-Tap Unlocked Interactive Voucher Wallet (Roast Drop · Blind-Box · Map · Coffee × Nuts) */}
            {(() => {
              const unlockedInteractive: Array<{ code: string; labelVi: string; labelEn: string }> = [];
              const seen = new Set<string>();
              const push = (code: string, labelVi: string, labelEn: string) => {
                if (seen.has(code)) return;
                seen.add(code);
                unlockedInteractive.push({ code, labelVi, labelEn });
              };
              const coffeeCats = new Set(['roasted', 'roasted_beans', 'drip_bag', 'instant']);
              const hasCoffee = cart.some((c) => c.category && coffeeCats.has(c.category));
              const hasNuts = cart.some((c) => c.category === 'nuts_snacks_cacao');
              if (hasNeighborPass) {
                push('ROARNEIGHBOR12', 'Thẻ Hàng Xóm ROAR (-12% + Freeship 0₫)', 'ROAR Neighbor Pass (-12% + Freeship 0₫)');
              }
              if (hasCoffee && hasNuts) {
                push('ROARCOMBO10', 'Cặp Cà Phê × Hạt (-10%)', 'Coffee × Nuts Pair (-10%)');
              }
              try {
                const drops = JSON.parse(localStorage.getItem('roar_live_roast_drops_v1') || '[]');
                if (Array.isArray(drops) && drops.length > 0) {
                  push('ROARDROP18', 'Gom Mẻ Rang Mới (-18%)', 'Live Roast Drop (-18%)');
                  push('ROARDROP10', 'Mẻ Rang Mới (-10%)', 'Live Roast Drop (-10%)');
                }
              } catch { /* ignore */ }
              try {
                const packs = JSON.parse(localStorage.getItem('roar_blindbox_barcodes_v1') || '[]');
                if (Array.isArray(packs) && packs.length >= 8) {
                  push('ROARFULL8', 'Full 8 Linh Vật (-25%)', 'Full 8 Mascots (-25%)');
                } else if (Array.isArray(packs) && packs.length >= 4) {
                  push('ROARBLIND4', 'Mốc 4/8 Linh Vật (-12%)', '4/8 Blind-Box (-12%)');
                }
              } catch { /* ignore */ }
              try {
                const cities = JSON.parse(localStorage.getItem('roar_map_user_cities_v1') || '[]');
                if (Array.isArray(cities) && cities.length >= 3) {
                  push('ROARMAP10', 'Huy Hiệu Thổ Địa (-10%)', 'Map Explorer (-10%)');
                }
              } catch { /* ignore */ }
              if (unlockedInteractive.length === 0) return null;
              return (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                    {t('Ví mã ưu đãi tương tác đã mở khóa (bấm áp ngay):', 'Unlocked Interactive Vouchers (1-tap apply):')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {unlockedInteractive.map((item) => {
                      const active = voucherCode.trim().toUpperCase() === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => applyVoucher(item.code)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#00552B] text-white border-[#00552B]'
                              : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#C6A667]/50 text-[#003D25] dark:text-[#F3D79B] hover:border-[#00552B]'
                          }`}
                        >
                          <span className="font-mono font-bold">{item.code}</span> · {lang === 'vi' ? item.labelVi : item.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {hasNeighborPass && (
              <div className="rounded-xl border border-[#C6A667]/50 bg-gradient-to-r from-[#003D25] to-[#00552B] p-3.5 text-white flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold text-[#F3D79B] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('Thẻ Hàng Xóm ROAR đang hoạt động', 'ROAR Neighbor Pass Active')}</span>
                  </p>
                  <p className="text-[11px] text-white/85">
                    {t('Đã tự động miễn phí giao hàng 0₫ · Nhấn để áp thêm ưu đãi -12% (ROARNEIGHBOR12).', '0₫ shipping automatically waived · Tap to stack -12% off (ROARNEIGHBOR12).')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => applyVoucher('ROARNEIGHBOR12')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors shrink-0 ${
                    voucherCode.trim().toUpperCase() === 'ROARNEIGHBOR12'
                      ? 'bg-[#C6A667] text-[#002919]'
                      : 'bg-white text-[#003D25] hover:bg-[#F3D79B]'
                  }`}
                >
                  {voucherCode.trim().toUpperCase() === 'ROARNEIGHBOR12'
                    ? t('✓ Đã áp -12%', '✓ -12% Applied')
                    : t('Áp mã Hàng Xóm -12%', 'Apply Neighbor -12%')}
                </button>
              </div>
            )}

            {appliedVoucherType === 'product_gift' && appliedPromoMeta && (
              <div className="rounded-xl border border-[#C6A667]/50 bg-[#C6A667]/12 dark:bg-[#C6A667]/15 p-3 flex items-center gap-3 text-xs">
                {appliedPromoMeta.gift_image_key ? (
                  <MediaImage
                    imageKey={appliedPromoMeta.gift_image_key}
                    alt={appliedPromoMeta.gift_product_name_vi || appliedPromoMeta.title_vi}
                    className="w-11 h-11 rounded-lg object-cover shrink-0 border border-[#C6A667]/40"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-lg bg-[#00552B] text-[#C6A667] flex items-center justify-center shrink-0">
                    <Gift className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-[#00552B] dark:text-[#C6A667]">
                    {lang === 'vi' ? appliedPromoMeta.gift_product_name_vi || appliedPromoMeta.title_vi : appliedPromoMeta.gift_product_name_en || appliedPromoMeta.title_en}
                    {appliedPromoMeta.gift_product_variant ? ` (${appliedPromoMeta.gift_product_variant})` : ''}
                  </p>
                  <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    {lang === 'vi' ? appliedPromoMeta.terms_vi : appliedPromoMeta.terms_en}
                  </p>
                </div>
              </div>
            )}

            {/* Mini-Game Rewards Quick Picker */}
            {myGameClaims.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>{t('Quà tặng & Mã thưởng Mini-Game của bạn:', 'Your Mini-Game Gifts & Vouchers:')}</span>
                </p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                  {myGameClaims.map((cl) => {
                    const isApplied =
                      voucherCode.trim().toUpperCase() === String(cl.claim_code || '').toUpperCase() &&
                      (voucherDiscount > 0 || appliedVoucherType === 'free_shipping' || appliedVoucherType === 'product_gift');
                    return (
                      <div
                        key={cl.id}
                        className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-[11px] ${
                          isApplied
                            ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/10'
                            : 'border-[#C6A667]/35 bg-[#F8F5EF]/80 dark:bg-[#0E1512]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{cl.claim_code}</span>
                            <span className="px-1.5 py-0.5 rounded bg-[#00552B] text-white text-[10px] font-semibold">
                              {cl.reward_type === 'product_gift' ? t('Quà tặng', 'Gift') : t('Game', 'Game')}
                            </span>
                          </div>
                          <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75 truncate mt-0.5">
                            {lang === 'vi'
                              ? cl.gift_product_name_vi || cl.reward_label_vi
                              : cl.gift_product_name_en || cl.reward_label_en}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => applyVoucher(cl.claim_code)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 cursor-pointer ${
                            isApplied
                              ? 'bg-[#00552B] text-white'
                              : 'border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white'
                          }`}
                        >
                          {isApplied ? t('Đang dùng', 'Applied') : t('Áp dụng', 'Apply')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Available & Suggested Vouchers Picker */}
            {availablePromos.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Voucher khuyến mãi gợi ý cho bạn:', 'Suggested Vouchers for You:')}</span>
                </p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                  {availablePromos.map((promo) => {
                    const minVal = Number(promo.min_order_value || 0);
                    const needsMember = Boolean(promo.member_only) && !user;
                    const meetsMin = cartSubtotalVnd >= minVal;
                    const eligible = meetsMin && !needsMember;
                    const isApplied =
                      voucherCode.trim().toUpperCase() === String(promo.code || '').toUpperCase() &&
                      (voucherDiscount > 0 || appliedVoucherType === 'free_shipping');

                    const badgeText =
                      promo.discount_type === 'percent'
                        ? `-${promo.discount_value}%`
                        : promo.discount_type === 'free_shipping'
                          ? t('Freeship', 'Free Ship')
                          : `-${formatPrice(promo.discount_value)}`;

                    return (
                      <div
                        key={promo.id || promo.code}
                        className={`flex items-center justify-between gap-2 p-2 rounded-lg border text-[11px] transition-colors ${
                          isApplied
                            ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/10'
                            : eligible
                              ? 'border-[#202020]/12 dark:border-white/12 bg-[#F8F5EF]/70 dark:bg-[#0E1512]'
                              : 'border-[#202020]/8 dark:border-white/8 bg-[#F8F5EF]/40 dark:bg-[#0E1512]/40 opacity-65'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{promo.code}</span>
                            <span className="px-1.5 py-0.5 rounded bg-[#C6A667]/25 text-[#694f15] dark:text-[#C6A667] font-semibold text-[10px]">
                              {badgeText}
                            </span>
                            {promo.member_only ? (
                              <span className="text-[10px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                                ({t('Thành viên', 'Member')})
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70 truncate mt-0.5">
                            {lang === 'vi' ? promo.title_vi : promo.title_en}
                            {minVal > 0 ? ` · ${t('Đơn từ', 'Min')} ${formatPrice(minVal)}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!eligible}
                          onClick={() => applyVoucher(promo.code)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 cursor-pointer disabled:cursor-not-allowed ${
                            isApplied
                              ? 'bg-[#00552B] text-white'
                              : eligible
                                ? 'border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white'
                                : 'bg-slate-200 dark:bg-white/10 text-slate-500'
                          }`}
                        >
                          {isApplied
                            ? t('Đang dùng', 'Applied')
                            : needsMember
                              ? t('Cần ĐN', 'Login')
                              : !meetsMin
                                ? t('Chưa đủ', 'Min')
                                : t('Chọn', 'Use')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {user && maxRedeemPoints > 0 && (
            <div className="p-3 bg-[#F8F5EF] dark:bg-[#0E1512] rounded-lg space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span>{t(`Đổi điểm thưởng (Có ${availablePoints} điểm)`, `Redeem ROAR Points (${availablePoints} avail.)`)}</span>
                <span className="font-mono font-semibold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  -{formatPrice(pointsDiscount)}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <input
                  type="range"
                  min={0}
                  max={maxRedeemPoints}
                  value={pointsToRedeem}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setPointsTouched(true);
                    setPointsToRedeem(val);
                    try {
                      window.sessionStorage.setItem('roar_use_points_discount', val > 0 ? '1' : '0');
                    } catch {
                      // ignore
                    }
                  }}
                  className="flex-1 accent-[#00552B]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPointsTouched(true);
                    const nextVal = pointsToRedeem === maxRedeemPoints ? 0 : maxRedeemPoints;
                    setPointsToRedeem(nextVal);
                    try {
                      window.sessionStorage.setItem('roar_use_points_discount', nextVal > 0 ? '1' : '0');
                    } catch {
                      // ignore
                    }
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                    pointsToRedeem === maxRedeemPoints
                      ? 'bg-[#00552B] text-white'
                      : 'border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#C6A667]'
                  }`}
                >
                  {pointsToRedeem === maxRedeemPoints
                    ? t('Bỏ dùng', 'Clear')
                    : t(`Dùng tối đa (${maxRedeemPoints})`, `Max (${maxRedeemPoints})`)}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2 text-sm border-t border-[#202020]/10 dark:border-white/10 pt-3">
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Tạm tính', 'Subtotal')}</span>
              <span className="tabular-nums">{formatPrice(cartSubtotalVnd)}</span>
            </div>
            {voucherDiscount > 0 && (
              <div className="flex justify-between text-[#00552B] dark:text-[#C6A667]">
                <span>{t('Giảm giá voucher', 'Voucher Discount')}</span>
                <span className="tabular-nums">-{formatPrice(voucherDiscount)}</span>
              </div>
            )}
            {subscriptionDiscount > 0 && (
              <div className="flex justify-between text-[#00552B] dark:text-[#C6A667]">
                <span>{t('Ưu đãi giao định kỳ (-10%)', 'Auto-Deliver Savings (-10%)')}</span>
                <span className="tabular-nums">-{formatPrice(subscriptionDiscount)}</span>
              </div>
            )}
            {appliedVoucherType === 'product_gift' && appliedPromoMeta && (
              <div className="flex justify-between text-[#00552B] dark:text-[#C6A667] gap-2">
                <span>{t('Quà tặng kèm đơn', 'Attached Free Gift')}</span>
                <span className="font-semibold text-right truncate max-w-[60%]">
                  {lang === 'vi'
                    ? appliedPromoMeta.gift_product_name_vi || appliedPromoMeta.title_vi
                    : appliedPromoMeta.gift_product_name_en || appliedPromoMeta.title_en}{' '}
                  ({t('Miễn phí', 'Free')})
                </span>
              </div>
            )}
            {pointsDiscount > 0 && (
              <div className="flex justify-between text-[#00552B] dark:text-[#C6A667]">
                <span>{t('Quy đổi điểm thưởng', 'Points Redeemed')}</span>
                <span className="tabular-nums">-{formatPrice(pointsDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Vận chuyển', 'Shipping')}</span>
              <span className="tabular-nums">{shippingFee === 0 ? t('Miễn phí', 'Free') : formatPrice(shippingFee)}</span>
            </div>
            <div className="flex justify-between text-base font-bold pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <span>{t('Tổng cộng', 'Total')}</span>
              <span className="text-[#00552B] dark:text-[#C6A667] tabular-nums">{formatPrice(grandTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="w-full py-3 bg-[#00552B] text-white text-sm font-semibold rounded hover:bg-[#003D25] cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? t('Đang xử lý...', 'Placing Order...')
              : selectedPaymentOption.isQR
                ? t(`Đặt hàng & Lấy mã ${selectedPaymentOption.badgeText}`, `Place Order & Show ${selectedPaymentOption.badgeText}`)
                : t('Xác nhận Đặt hàng (COD)', 'Place Order (COD)')}
          </button>

          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 flex items-start gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
            <span>
              {t(
                'Đơn hàng lưu trực tiếp trên hệ thống với tính điểm thưởng minh bạch. Đối soát tự động qua API ví điện tử / ngân hàng kích hoạt khi kết nối khóa cổng thanh toán chính thức.',
                'Orders are persisted server-side with full ledger integrity. Automated settlement activates once live payment gateway API keys are configured.'
              )}
            </span>
          </p>
        </div>
      </form>
      <RecentlyViewedStrip />
    </div>
  );
};

export const OrderTrackPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { formatPrice, apiFetch, user, settings, addToCart, setCartOpen, setPendingVoucherCode, showToast } = useStore();
  const [searchParams] = useSearchParams();

  const handleReorderOneTap = useCallback(
    async (orderObj: any) => {
      const orderItems = Array.isArray(orderObj?.items) ? orderObj.items : [];
      if (orderItems.length === 0) {
        showToast(t('Đơn hàng này không có danh sách sản phẩm để đặt lại.', 'No items available to reorder.'));
        return;
      }
      const catalog = await fetchProductsWithFallback(new URLSearchParams()).catch(() => []);
      let addedCount = 0;
      for (const it of orderItems) {
        const matched = catalog.find(
          (p) =>
            Number(p.id) === Number(it.product_id) ||
            (it.sku && p.sku === it.sku) ||
            (it.product_name_vi && p.name_vi === it.product_name_vi)
        );
        const unitVnd =
          Number(it.unit_price_vnd || 0) ||
          Math.round(Number(it.line_total_vnd || 0) / Math.max(1, Number(it.quantity || 1))) ||
          matched?.price_vnd ||
          185000;
        addToCart({
          productId: matched?.id || Number(it.product_id) || Date.now() + addedCount,
          slug: matched?.slug || 'roar-dam-bold',
          sku: it.sku || matched?.sku || 'ROAR-ITEM',
          nameVi: it.product_name_vi || matched?.name_vi || 'Cà phê ROAR',
          nameEn: it.product_name_en || matched?.name_en || 'ROAR Coffee',
          variantLabel: it.variant_label || matched?.variants?.[0]?.label || '250g',
          unitPriceVnd: unitVnd,
          unitPriceUsd: matched?.price_usd || Math.max(1, Math.round(unitVnd / 25000)),
          quantity: Math.max(1, Number(it.quantity || 1)),
          imageKey: matched?.image_key || 'product_roar_dam',
        });
        addedCount += 1;
      }
      if (addedCount > 0) {
        setPendingVoucherCode('ROARREFILL5');
        setCartOpen(true);
        showToast(
          t(
            `Đã thêm lại ${addedCount} món từ đơn ${orderObj.order_number} & áp sẵn mã ROARREFILL5 (-5%)!`,
            `Re-added ${addedCount} item(s) from ${orderObj.order_number} with ROARREFILL5 (-5%) applied!`
          )
        );
      }
    },
    [addToCart, setCartOpen, setPendingVoucherCode, showToast, t]
  );

  // Unified Compact Tab Mode ('quick' = Order/Phone/Email invoice & status | 'live' = Live Carrier + ETA | 'b2b' = Unified Web/ERP + B2B Reorder)
  const [activeTab, setActiveTab] = useState<'quick' | 'live' | 'b2b'>(() =>
    searchParams.get('tab') === 'b2b'
      ? 'b2b'
      : searchParams.get('orderId') || searchParams.get('orderNumber')
        ? 'live'
        : 'quick'
  );

  // Live Shipping Status & Estimated Arrival (Order ID + Email)
  const [shippingOrderId, setShippingOrderId] = useState(() => searchParams.get('orderId') || searchParams.get('orderNumber') || '');
  const [shippingEmail, setShippingEmail] = useState(() => searchParams.get('email') || user?.email || '');
  const [liveShipping, setLiveShipping] = useState<LiveShippingTracking | null>(null);
  const [liveOrderSummary, setLiveOrderSummary] = useState<any>(null);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState('');

  // Quick Order & Payment Lookup State
  const [lookupMode, setLookupMode] = useState<'orderNumber' | 'phone' | 'email'>('orderNumber');
  const [queryValue, setQueryValue] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.email && !shippingEmail) {
      setShippingEmail(user.email);
    }
  }, [user?.email, shippingEmail]);

  const fetchLiveShipping = useCallback(
    async (orderIdInput: string, emailInput: string) => {
      const cleanId = orderIdInput.trim().toUpperCase();
      const cleanEmail = emailInput.trim().toLowerCase();
      if (!cleanId || !cleanEmail) {
        setShippingError(
          t(
            'Vui lòng nhập đầy đủ cả Mã đơn hàng (Order ID) và Email đặt hàng.',
            'Please enter both your Order ID and order email address.'
          )
        );
        return;
      }
      setShippingError('');
      setShippingLoading(true);
      try {
        const res = await apiFetch(
          `/api/orders/shipping-status?orderId=${encodeURIComponent(cleanId)}&email=${encodeURIComponent(cleanEmail)}`
        );
        const d = await res.json().catch(() => ({}));
        if (res.ok && (d.shipping || d.order)) {
          const shippingData: LiveShippingTracking =
            d.shipping || d.order?.shipping_tracking || buildLiveShippingTracking(d.order);
          setLiveShipping(shippingData);
          setLiveOrderSummary(d.order || null);
        } else {
          setLiveShipping(null);
          setLiveOrderSummary(null);
          setShippingError(
            d.error ||
              t(
                'Không tìm thấy đơn hàng khớp với Mã đơn hàng và Email đã nhập.',
                'No matching shipment found for this Order ID and email address.'
              )
          );
        }
      } catch {
        setLiveShipping(null);
        setLiveOrderSummary(null);
        setShippingError(t('Không thể kết nối máy chủ để cập nhật vận chuyển.', 'Unable to connect to shipping service.'));
      } finally {
        setShippingLoading(false);
      }
    },
    [apiFetch, t]
  );

  const handleShippingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchLiveShipping(shippingOrderId, shippingEmail);
  };

  // Optional auto-refresh every 30s while an active (in-progress) shipment is displayed
  useEffect(() => {
    if (!liveShipping) return;
    if (
      liveShipping.shippingStatusCode === 'delivered' ||
      liveShipping.shippingStatusCode === 'cancelled' ||
      liveShipping.shippingStatusCode === 'returned'
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      if (shippingOrderId.trim() && shippingEmail.trim()) {
        fetchLiveShipping(shippingOrderId, shippingEmail);
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [liveShipping, shippingOrderId, shippingEmail, fetchLiveShipping]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = queryValue.trim();
    if (!trimmed) {
      setError(t('Vui lòng nhập thông tin tra cứu.', 'Please enter a lookup value.'));
      return;
    }
    setError('');
    setSearching(true);
    try {
      const paramKey =
        lookupMode === 'orderNumber' ? 'orderNumber' : lookupMode === 'phone' ? 'phone' : 'email';
      const res = await apiFetch(`/api/orders/track?${paramKey}=${encodeURIComponent(trimmed)}`);
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        const list = Array.isArray(d.orders) ? d.orders : d.order ? [d.order] : [];
        setOrders(list);
        if (list.length === 0) {
          setError(t('Không tìm thấy đơn hàng.', 'No matching orders found.'));
        }
      } else {
        setOrders([]);
        setError(d.error || t('Không tìm thấy đơn hàng.', 'Order not found.'));
      }
    } catch {
      setOrders([]);
      setError(t('Lỗi kết nối máy chủ.', 'Server connection error.'));
    } finally {
      setSearching(false);
    }
  };

  const runQuickSample = async (sampleId: string, sampleEmail: string) => {
    if (activeTab === 'live') {
      setShippingOrderId(sampleId);
      setShippingEmail(sampleEmail);
      await fetchLiveShipping(sampleId, sampleEmail);
      return;
    }
    setLookupMode('orderNumber');
    setQueryValue(sampleId);
    setError('');
    setSearching(true);
    try {
      const res = await apiFetch(`/api/orders/track?orderNumber=${encodeURIComponent(sampleId)}`);
      const d = await res.json().catch(() => ({}));
      const list = Array.isArray(d.orders) ? d.orders : d.order ? [d.order] : [];
      setOrders(list);
      if (list.length === 0) setError(t('Không tìm thấy đơn hàng.', 'No matching orders found.'));
    } catch {
      setError(t('Lỗi kết nối máy chủ.', 'Server connection error.'));
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
      {/* Compact Header + Segmented Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-tight">
            {t('Tra cứu Đơn hàng & Vận chuyển', 'Track Order & Shipping')}
          </h1>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
            {t('Xem tiến độ rang — giao hàng, hóa đơn QR & mua lại 1 chạm', 'Live roast-to-door progress, QR invoice & 1-tap reorder')}
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 rounded-lg bg-[#EFECE4] dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 self-start">
          <button
            type="button"
            onClick={() => setActiveTab('quick')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'quick'
                ? 'bg-[#00552B] text-white'
                : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#202020] dark:hover:text-white'
            }`}
          >
            {t('Tra cứu nhanh', 'Quick Lookup')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('live')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              activeTab === 'live'
                ? 'bg-[#00552B] text-white'
                : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#202020] dark:hover:text-white'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>{t('Vận chuyển Live', 'Live Shipping')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('b2b')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
              activeTab === 'b2b'
                ? 'bg-[#00552B] text-white'
                : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#202020] dark:hover:text-white'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('Sỉ B2B & Đặt lại', 'B2B Reorder')}</span>
          </button>
        </div>
      </div>

      {/* Unified Compact Search Console */}
      {activeTab === 'b2b' ? (
        <B2bSelfServiceReorderTab />
      ) : (
      <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
        {activeTab === 'quick' ? (
          <form onSubmit={handleTrack} className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'orderNumber', vi: 'Mã đơn hàng', en: 'Order ID' },
                { id: 'phone', vi: 'Số điện thoại', en: 'Phone' },
                { id: 'email', vi: 'Email', en: 'Email' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setLookupMode(m.id as 'orderNumber' | 'phone' | 'email');
                    setError('');
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    lookupMode === m.id
                      ? 'bg-[#00552B]/12 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#C6A667] font-semibold'
                      : 'text-[#202020]/65 dark:text-[#F1EFEA]/65 hover:text-[#202020] dark:hover:text-white'
                  }`}
                >
                  {t(m.vi, m.en)}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type={lookupMode === 'email' ? 'email' : lookupMode === 'phone' ? 'tel' : 'text'}
                required
                value={queryValue}
                onChange={(e) => setQueryValue(e.target.value)}
                placeholder={
                  lookupMode === 'orderNumber'
                    ? t('Nhập mã đơn (vd: RC-20261114-1892)', 'Order ID (e.g. RC-20261114-1892)')
                    : lookupMode === 'phone'
                      ? t('Nhập SĐT đặt hàng (vd: 0904313192)', 'Phone number (e.g. 0904313192)')
                      : t('Nhập email đặt hàng (vd: member@roarcoffee.vn)', 'Order email (e.g. member@roarcoffee.vn)')
                }
                className="flex-1 bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2 text-sm font-mono text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
              />
              <button
                type="submit"
                disabled={searching}
                className="bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-semibold rounded-lg px-5 py-2 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
              >
                {searching ? t('Đang tìm...', 'Searching...') : t('Tra cứu ngay', 'Track Now')}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleShippingSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <input
              id="live-order-id"
              type="text"
              required
              value={shippingOrderId}
              onChange={(e) => setShippingOrderId(e.target.value)}
              placeholder={t('Mã đơn (RC-20261114-1892)', 'Order ID (RC-20261114-1892)')}
              aria-label={t('Mã đơn hàng', 'Order ID')}
              className="sm:col-span-5 bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2 text-sm font-mono text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
            />
            <input
              id="live-order-email"
              type="email"
              required
              value={shippingEmail}
              onChange={(e) => setShippingEmail(e.target.value)}
              placeholder={t('Email đặt hàng', 'Order Email')}
              aria-label={t('Email đặt hàng', 'Order Email')}
              className="sm:col-span-5 bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 rounded-lg px-3 py-2 text-sm text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
            />
            <button
              type="submit"
              disabled={shippingLoading}
              className="sm:col-span-2 py-2 px-3 bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {shippingLoading ? t('Đang tải...', 'Loading...') : t('Kiểm tra', 'Check')}
            </button>
          </form>
        )}

        {/* 1-Line Compact Sample Test Strip */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 pt-1 border-t border-[#202020]/8 dark:border-white/10">
          <span>{t('Thử nhanh:', 'Try sample:')}</span>
          {[
            { id: 'RC-20261114-1892', email: 'member@roarcoffee.vn', tagVi: 'Đang giao', tagEn: 'Shipping' },
            { id: 'RC-20261115-2048', email: 'member@roarcoffee.vn', tagVi: 'Chờ duyệt', tagEn: 'Pending' },
            { id: 'RC-20261101-1001', email: 'member@roarcoffee.vn', tagVi: 'Hoàn tất', tagEn: 'Delivered' },
          ].map((sample, idx) => (
            <React.Fragment key={sample.id}>
              {idx > 0 && <span aria-hidden="true" className="opacity-35">·</span>}
              <button
                type="button"
                onClick={() => runQuickSample(sample.id, sample.email)}
                className="font-mono text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
              >
                {sample.id} ({t(sample.tagVi, sample.tagEn)})
              </button>
            </React.Fragment>
          ))}
        </div>
      </div>
      )}

      {/* Inline Errors */}
      {activeTab === 'live' && shippingError && (
        <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-300">
          {shippingError}
        </div>
      )}
      {activeTab === 'quick' && error && (
        <div role="alert" className="px-3.5 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs font-medium text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* LIVE SHIPPING COMPACT RESULT */}
      {activeTab === 'live' && liveShipping && (
        <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-4 space-y-3.5">
          {/* Compact Top Status Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#202020]/10 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Truck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span className="font-bold text-sm text-[#202020] dark:text-[#F1EFEA]">
                {lang === 'vi' ? liveShipping.shippingStatusVi : liveShipping.shippingStatusEn}
              </span>
              <span className="font-mono text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                · {liveShipping.carrierName} ({liveShipping.trackingCode})
              </span>
            </div>
            <button
              type="button"
              onClick={() => fetchLiveShipping(shippingOrderId, shippingEmail)}
              disabled={shippingLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#202020]/15 dark:border-white/15 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${shippingLoading ? 'animate-spin' : ''}`} />
              <span>{t('Làm mới', 'Refresh')}</span>
            </button>
          </div>

          {/* Compact 2-Column ETA + Location Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-[#00552B]/6 dark:bg-[#C6A667]/10 px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[#00552B] dark:text-[#C6A667] font-semibold">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Dự kiến nhận:', 'ETA:')}</span>
              </div>
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {liveShipping.estimatedArrivalDate || t('Không áp dụng', 'N/A')}
              </span>
            </div>
            <div className="rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] px-3 py-2 flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
              <span className="truncate font-medium text-[#202020] dark:text-[#F1EFEA]">
                {lang === 'vi' ? liveShipping.currentLocationVi : liveShipping.currentLocationEn}
              </span>
            </div>
          </div>

          {/* Ultra-Compact 5-Step Progress Strip */}
          <div className="space-y-2">
            <div className="w-full h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  liveShipping.shippingStatusCode === 'cancelled' || liveShipping.shippingStatusCode === 'returned'
                    ? 'bg-red-500'
                    : 'bg-gradient-to-r from-[#00552B] to-[#C6A667]'
                }`}
                style={{ width: `${liveShipping.progressPercent}%` }}
              />
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {liveShipping.timeline.map((step, i) => (
                <div
                  key={step.key}
                  className={`rounded-lg px-2 py-1.5 text-center border ${
                    step.active
                      ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/6 dark:bg-[#C6A667]/12'
                      : step.completed
                        ? 'border-transparent bg-[#F8F5EF] dark:bg-[#0E1512]'
                        : 'border-transparent opacity-45'
                  }`}
                >
                  <p className="text-[10px] font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                    {step.completed ? '✓' : `${i + 1}`}
                  </p>
                  <p className="text-[10.5px] font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">
                    {lang === 'vi' ? step.labelVi : step.labelEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Compact Recipient + 1-Tap Reorder Footer */}
          {liveOrderSummary && (
            <div className="pt-2.5 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{liveOrderSummary.order_number}</span>
                <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70"> · {liveOrderSummary.customer_name} · </span>
                <span className="font-mono font-bold tabular-nums">{formatPrice(liveOrderSummary.total)}</span>
              </div>
              {Array.isArray(liveOrderSummary.items) && liveOrderSummary.items.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleReorderOneTap(liveOrderSummary)}
                  className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{t('Mua lại 1 chạm', '1-Tap Reorder')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* QUICK LOOKUP COMPACT RESULTS */}
      {activeTab === 'quick' && orders.length > 0 && (
        <div className="space-y-3">
          {orders.map((order) => {
            const shipInfo: LiveShippingTracking | null = order.shipping_tracking || null;
            const roastSteps = [
              { vi: 'Nhận đơn', en: 'Received' },
              { vi: 'Rang mới', en: 'Roasted' },
              { vi: 'Đóng gói', en: 'Packed' },
              { vi: 'Đang giao', en: 'Transit' },
              { vi: 'Hoàn tất', en: 'Done' },
            ];
            const st = String(order.order_status || '').toLowerCase();
            const activeStep =
              st.includes('complete') || st.includes('deliver')
                ? 4
                : st.includes('ship') || st.includes('transit')
                  ? 3
                  : st.includes('pack') || st.includes('process')
                    ? 2
                    : st.includes('confirm') || st.includes('roast')
                      ? 1
                      : 0;

            return (
              <div key={order.id || order.order_number} className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-3">
                {/* Order Meta Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#202020]/10 dark:border-white/10">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-sm text-[#00552B] dark:text-[#C6A667]">{order.order_number}</span>
                      <span className="text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]">
                        · {localizeOrderStatus(order.order_status, lang)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                      {order.customer_name} · {order.customer_phone} · {String(order.created_at || '').slice(0, 10)}
                      {order.tracking_code ? ` · ${order.tracking_code}` : ''}
                    </p>
                  </div>
                  {shipInfo?.estimatedArrivalDate && (
                    <span className="text-[11px] font-mono font-semibold text-[#00552B] dark:text-[#C6A667]">
                      ETA: {shipInfo.estimatedArrivalDate}
                    </span>
                  )}
                </div>

                {/* Compact 5-Step Bar */}
                <div className="grid grid-cols-5 gap-1">
                  {roastSteps.map((step, idx) => {
                    const done = idx <= activeStep;
                    return (
                      <div key={step.en} className="space-y-1">
                        <div className={`h-1 rounded-full ${done ? 'bg-[#00552B] dark:bg-[#C6A667]' : 'bg-[#202020]/10 dark:bg-white/10'}`} />
                        <p className={`text-[10px] truncate ${done ? 'font-semibold text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020]/45 dark:text-white/45'}`}>
                          {idx + 1}. {lang === 'vi' ? step.vi : step.en}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Compact Itemized Lines */}
                <div className="space-y-1 text-xs sm:text-sm">
                  {(order.items || []).map((it: any) => (
                    <div key={it.id} className="flex justify-between gap-2">
                      <span className="truncate">
                        {lang === 'vi' ? it.product_name_vi : it.product_name_en} ({localizeVariantLabel(it.variant_label, lang)}) × {it.quantity}
                      </span>
                      <span className="font-mono tabular-nums shrink-0">{formatPrice(it.line_total_vnd)}</span>
                    </div>
                  ))}
                </div>

                {Boolean(order.require_invoice) && (
                  <div className="rounded-lg bg-[#FFFBF2] dark:bg-[#0E1512] border border-[#C6A667]/35 px-3 py-2 text-[11px]">
                    <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">VAT: </span>
                    <span>{order.invoice_company_name} · MST {order.invoice_tax_id}</span>
                  </div>
                )}

                {Array.isArray(order.gift_dispatches) && order.gift_dispatches.length > 0 && (
                  <div className="rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] px-3 py-2 text-[11px] space-y-1">
                    {order.gift_dispatches.map((gd: any) => (
                      <div key={gd.id} className="flex items-center justify-between gap-2">
                        <span className="truncate">{gd.recipient_name} · {formatPrice(gd.face_value_vnd)}</span>
                        <code className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{gd.voucher_code}</code>
                      </div>
                    ))}
                  </div>
                )}

                {/* Compact Total & Actions Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#202020]/10 dark:border-white/10">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <span>{t('Tổng:', 'Total:')}</span>
                    <span className="font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">{formatPrice(order.total)}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {Array.isArray(order.items) && order.items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleReorderOneTap(order)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{t('Mua lại 3s (-5%)', '3s Reorder (-5%)')}</span>
                      </button>
                    )}
                    <Link
                      to={localePath('/anh-danh-gia')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/30 text-[#003D25] dark:text-[#F3D79B] text-xs font-semibold whitespace-nowrap transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('Gửi ảnh nhận -20K', 'Photo Review -20K')}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        printOrderInvoice(
                          {
                            orderNumber: order.order_number,
                            createdAt: order.created_at,
                            customerName: order.customer_name,
                            customerEmail: order.customer_email,
                            customerPhone: order.customer_phone,
                            shippingAddress: order.shipping_address,
                            paymentMethod: order.payment_method,
                            paymentStatus: localizePaymentStatus(order.payment_status, lang),
                            orderStatus: localizeOrderStatus(order.order_status, lang),
                            subtotal: order.subtotal,
                            discountAmount: order.discount_amount,
                            pointsDiscount: order.points_discount,
                            shippingFee: order.shipping_fee,
                            total: order.total,
                            items: order.items || [],
                            invoiceInfo: order.require_invoice
                              ? {
                                  required: true,
                                  companyName: order.invoice_company_name,
                                  taxId: order.invoice_tax_id,
                                  companyAddress: order.invoice_company_address,
                                  invoiceEmail: order.invoice_email,
                                }
                              : { required: false },
                          },
                          lang,
                          formatPrice,
                          settings
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-medium text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{t('In', 'Print')}</span>
                    </button>
                  </div>
                </div>

                {String(order.payment_status || '').toLowerCase() !== 'paid' && (
                  <PaymentQRPanel
                    orderNumber={order.order_number}
                    customerEmail={order.customer_email}
                    paymentMethod={order.payment_method}
                    totalVnd={order.total}
                    initialPaymentStatus={order.payment_status}
                  />
                )}

                <PostSaleNpsWidget
                  compact
                  orderNumber={order.order_number}
                  customerName={order.customer_name}
                  customerEmail={order.customer_email}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
