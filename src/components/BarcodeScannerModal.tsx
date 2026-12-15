import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Flame,
  QrCode,
  ScanBarcode,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, type ProductVariant, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';
import { loadLocalPassport, saveLocalPassport } from '../lib/growthCloudService';
import { restoreLoudspeakerAfterCamera } from '../lib/mobileLoudspeakerAudio';
import {
  emitInvisibleMemberActivated,
  executeInvisibleOnboarding,
  parseRoarOnboardingQrPayload,
} from '../lib/invisibleOnboarding';

const REGION_STAMP_IDS = ['dak-lak', 'cau-dat', 'dak-ha', 'son-la', 'di-linh', 'pleiku', 'signature-reserve'];

function resolveRegionStampFromProduct(p: Product): { id: string; labelVi: string; labelEn: string; recipeVi: string; recipeEn: string } {
  const hay = `${p.slug} ${p.name_vi} ${p.origin_region || ''}`.toLowerCase();
  if (hay.includes('signature') || hay.includes('reserve')) {
    return { id: 'signature-reserve', labelVi: 'ROAR Signature Reserve', labelEn: 'ROAR Signature Reserve', recipeVi: 'Phin/Espresso · 20g / 90ml · 92°C · 4 phút', recipeEn: 'Phin/Espresso · 20g / 90ml · 92°C · 4 min' };
  }
  if (hay.includes('arabica') || hay.includes('cầu đất') || hay.includes('cau-dat')) {
    return { id: 'cau-dat', labelVi: 'Lâm Đồng · Cầu Đất', labelEn: 'Lam Dong · Cau Dat', recipeVi: 'Pour-Over V60 · 15g / 240ml · 91°C · 2:45', recipeEn: 'V60 Pour-Over · 15g / 240ml · 91°C · 2:45' };
  }
  if (hay.includes('culi') || hay.includes('di-linh')) {
    return { id: 'di-linh', labelVi: 'Lâm Đồng · Di Linh', labelEn: 'Lam Dong · Di Linh', recipeVi: 'Phin Đậm · 25g / 80ml · 93°C · 5 phút', recipeEn: 'Bold Phin · 25g / 80ml · 93°C · 5 min' };
  }
  if (hay.includes('son-la') || hay.includes('sơn la')) {
    return { id: 'son-la', labelVi: 'Sơn La · Tây Bắc', labelEn: 'Son La · Northwest', recipeVi: 'Pour-Over / Cold Brew · 16g / 250ml · 90°C', recipeEn: 'Pour-Over / Cold Brew · 16g / 250ml · 90°C' };
  }
  return { id: 'dak-lak', labelVi: 'Đắk Lắk · Buôn Ma Thuột', labelEn: 'Dak Lak · Buon Ma Thuot', recipeVi: 'Phin Việt Nam · 22g / 85ml · 92°C · 4:30', recipeEn: 'Vietnamese Phin · 22g / 85ml · 92°C · 4:30' };
}

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected?: (code: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({ open, onClose, onDetected }) => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen, formatPrice, showToast, apiFetch, setAuthSession, refreshUser, setPendingVoucherCode } = useStore();
  const navigate = useNavigate();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [codeInput, setCodeInput] = useState('');
  const [matchedProduct, setMatchedProduct] = useState<Product | null>(null);
  const [matchedVariant, setMatchedVariant] = useState<ProductVariant | null>(null);
  const [matchedStampInfo, setMatchedStampInfo] = useState<{ labelVi: string; labelEn: string; recipeVi: string; recipeEn: string; newlyStamped: boolean; totalStamps: number } | null>(null);
  const [matchedBatchCode, setMatchedBatchCode] = useState<string>('');
  const [notFoundMsg, setNotFoundMsg] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    if (catalog.length === 0) {
      fetchProductsWithFallback(new URLSearchParams())
        .then((list) => setCatalog(Array.isArray(list) ? list : []))
        .catch(() => {});
    }
  }, [open, catalog.length]);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
      restoreLoudspeakerAfterCamera();
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open]);

  const resolveCode = (rawInput: string) => {
    const clean = String(rawInput || '').trim();
    if (!clean) return;
    if (onDetected) {
      stopCamera();
      onDetected(clean);
      return;
    }
    setNotFoundMsg('');
    setMatchedProduct(null);
    setMatchedVariant(null);
    setMatchedBatchCode('');

    const cleanNoSpace = clean.replace(/\s+/g, '');
    const upper = clean.toUpperCase();

    // 0. Check ROAR Invisible Onboarding / Invite QR Code (1-scan instant membership + F1 link)
    const qrOnboarding = parseRoarOnboardingQrPayload(clean);
    if (qrOnboarding.isOnboardingQr) {
      stopCamera();
      executeInvisibleOnboarding(apiFetch, {
        referralCode: qrOnboarding.referralCode,
        sourceChannel: 'in_app_qr_scanner',
      })
        .then(async (result) => {
          if (result.ok && result.user) {
            if (result.token) setAuthSession(result.user, result.token);
            if (result.promoCode) setPendingVoucherCode(result.promoCode);
            await refreshUser().catch(() => {});
            emitInvisibleMemberActivated(result);
            showToast(
              result.isNewMember
                ? t(
                    `Quét QR thành công! Đã mở thẻ thành viên ${result.user.memberCode} (+${result.user.points?.available ?? 50} điểm)!`,
                    `QR scanned! Instant member card ${result.user.memberCode} activated (+${result.user.points?.available ?? 50} pts)!`
                  )
                : t('Đã kết nối thẻ thành viên ROAR Club của bạn!', 'Connected to your ROAR Club card!')
            );
            onClose();
            navigate(
              localePath(
                qrOnboarding.referralCode
                  ? `/moi-ban?ref=${encodeURIComponent(qrOnboarding.referralCode)}`
                  : '/moi-ban'
              )
            );
          } else {
            showToast(result.error || t('Không thể kích hoạt từ mã QR này.', 'Could not activate from this QR code.'));
          }
        })
        .catch(() => {
          showToast(t('Không thể kích hoạt từ mã QR này.', 'Could not activate from this QR code.'));
        });
      return;
    }

    // 1. Check Roast Batch URL or Code (e.g. RB-2026... or /lo-rang/...)
    const batchUrlMatch = clean.match(/\/(?:lo-rang|roast-batch)\/([A-Za-z0-9_-]+)/i);
    if (batchUrlMatch || /^RB[-_0-9A-Z]{4,}$/.test(upper)) {
      const batchCode = batchUrlMatch ? batchUrlMatch[1].toUpperCase() : upper;
      setMatchedBatchCode(batchCode);
      stopCamera();
      return;
    }

    // 2. Check direct Product URL
    const prodUrlMatch = clean.match(/\/product\/([a-z0-9-]+)/i);
    const slugHint = prodUrlMatch ? prodUrlMatch[1].toLowerCase() : '';

    let found: Product | undefined;
    let foundVar: ProductVariant | null = null;

    // 2a. Prioritize exact variant barcode or variant SKU match
    for (const p of catalog) {
      const vars = Array.isArray(p.variants) ? p.variants : [];
      const exactVar = vars.find((v) => {
        const vBc = String(v?.barcode || '').replace(/\s+/g, '');
        const vSku = String(v?.sku || '').trim().toUpperCase();
        return (vBc && vBc === cleanNoSpace) || (vSku && vSku === upper);
      });
      if (exactVar) {
        found = p;
        foundVar = exactVar;
        break;
      }
    }

    // 2b. Fallback to parent barcode / SKU / slug / partial barcode suffix
    if (!found) {
      found = catalog.find((p) => {
        const bc = String((p as any).barcode || '').replace(/\s+/g, '');
        const sku = String(p.sku || '').toUpperCase();
        const vars = Array.isArray(p.variants) ? p.variants : [];
        const suffixVar = vars.find((v) => {
          const vBc = String(v?.barcode || '').replace(/\s+/g, '');
          return Boolean(vBc && cleanNoSpace.length >= 4 && vBc.endsWith(cleanNoSpace));
        });
        if (suffixVar) {
          foundVar = suffixVar;
          return true;
        }
        return (
          (bc && (bc === cleanNoSpace || (cleanNoSpace.length >= 4 && bc.endsWith(cleanNoSpace)))) ||
          sku === upper ||
          p.slug.toLowerCase() === clean.toLowerCase() ||
          (slugHint && p.slug.toLowerCase() === slugHint)
        );
      });
      if (found && !foundVar && Array.isArray(found.variants) && found.variants.length > 0) {
        foundVar = found.variants[0];
      }
    }

    if (found) {
      setMatchedProduct(found);
      setMatchedVariant(foundVar);
      const stampInfo = resolveRegionStampFromProduct(found);
      const passport = loadLocalPassport();
      const alreadyHas = passport.stampedRegions.includes(stampInfo.id);
      const nextRegions = alreadyHas
        ? passport.stampedRegions
        : [...passport.stampedRegions, stampInfo.id];
      if (!alreadyHas) {
        saveLocalPassport({
          ...passport,
          stampedRegions: nextRegions,
          tastingNotes: {
            ...passport.tastingNotes,
            [stampInfo.id]: {
              rating: 5,
              note: `Quét bao bì chính hãng ${found.name_vi} (${foundVar?.sku || found.sku})`,
              stampedAt: new Date().toISOString(),
            },
          },
        });
        showToast(
          t(
            `Đã đóng dấu Hộ Chiếu Cà Phê "${stampInfo.labelVi}" (${nextRegions.length}/${REGION_STAMP_IDS.length})!`,
            `Stamped Tasting Passport "${stampInfo.labelEn}" (${nextRegions.length}/${REGION_STAMP_IDS.length})!`
          )
        );
      }
      setMatchedStampInfo({
        labelVi: stampInfo.labelVi,
        labelEn: stampInfo.labelEn,
        recipeVi: stampInfo.recipeVi,
        recipeEn: stampInfo.recipeEn,
        newlyStamped: !alreadyHas,
        totalStamps: nextRegions.length,
      });
      stopCamera();
    } else {
      setNotFoundMsg(
        t(
          `Không tìm thấy bao bì hoặc lô rang khớp mã "${clean}". Hãy thử mã EAN-13 (VD: 8935312800012) hoặc SKU.`,
          `No product or roast batch matched "${clean}". Try an EAN-13 barcode (e.g. 8935312800012) or SKU.`
        )
      );
    }
  };

  const startCameraScan = async () => {
    setCameraError('');
    setNotFoundMsg('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        t(
          'Trình duyệt hiện tại chưa hỗ trợ mở camera trực tiếp. Bạn có thể nhập nhanh 13 số mã vạch bên dưới.',
          'Camera access is unavailable in this browser. Enter the barcode or SKU manually below.'
        )
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);

      const BarcodeDetectorCtor = (window as any).BarcodeDetector;
      if (BarcodeDetectorCtor) {
        const detector = new BarcodeDetectorCtor({
          formats: ['ean_13', 'ean_8', 'code_128', 'qr_code', 'upc_a'],
        });
        const tick = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const results = await detector.detect(videoRef.current);
              if (Array.isArray(results) && results.length > 0 && results[0].rawValue) {
                const val = String(results[0].rawValue);
                setCodeInput(val);
                resolveCode(val);
                return;
              }
            }
          } catch {
            // ignore transient frame errors
          }
          rafRef.current = window.requestAnimationFrame(tick);
        };
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        setCameraError(
          t(
            'Camera đã bật. Trình duyệt này không hỗ trợ giải mã tự động — vui lòng gõ mã in dưới vạch để tra ngay.',
            'Camera active. Auto-decode is unsupported on this browser — type the printed digits below for instant lookup.'
          )
        );
      }
    } catch {
      setCameraError(
        t(
          'Không thể truy cập camera (chưa cấp quyền hoặc bị chặn trong khung xem thử). Hãy nhập mã vạch thủ công bên dưới.',
          'Unable to access camera (permission denied or sandboxed). Use manual barcode lookup below.'
        )
      );
    }
  };

  if (!open) return null;

  const sampleCodes = catalog
    .filter((p) => Boolean((p as any).barcode))
    .slice(0, 3)
    .map((p) => ({
      code: String((p as any).barcode),
      label: lang === 'vi' ? p.name_vi : p.name_en,
    }));

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('Quét Mã Vạch / QR Bao Bì ROAR', 'Scan ROAR Pack Barcode / QR')}
      className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-[#C6A667]/30 shadow-2xl overflow-hidden my-auto max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 bg-[#003D25] text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ScanBarcode className="w-5 h-5 text-[#C6A667]" />
            <div>
              <h2 className="text-sm font-bold leading-tight">
                {t('Quét Mã Vạch / QR Bao Bì ROAR', 'Scan ROAR Pack Barcode / QR')}
              </h2>
              <p className="text-[11px] text-white/75">
                {t('Đặt lại trong 3 giây · Tra cứu lô rang & cách pha chuẩn', '3-second reorder · Verify roast batch & brew guide')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Đóng trình quét', 'Close scanner')}
            className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 sm:p-4 space-y-3 overflow-y-auto">
          {/* Camera Viewfinder */}
          {cameraActive ? (
            <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3] sm:aspect-[16/10] border border-[#C6A667]/40">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-48 h-28 sm:w-56 sm:h-28 rounded-lg border-2 border-[#C6A667] shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
              </div>
              <button
                type="button"
                onClick={stopCamera}
                className="absolute bottom-2.5 right-2.5 px-3 py-1 rounded-lg bg-black/75 text-white text-xs font-semibold cursor-pointer"
              >
                {t('Tắt Camera', 'Stop Camera')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={startCameraScan}
              className="w-full py-4 px-4 rounded-xl border-2 border-dashed border-[#00552B]/35 dark:border-[#C6A667]/40 bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-[#00552B]/6 transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-6 h-6 text-[#00552B] dark:text-[#C6A667]" />
              <span className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                {t('Bật Camera Quét Mã Vạch EAN-13 / QR Bao Bì', 'Open Camera to Scan EAN-13 / Pack QR')}
              </span>
              <span className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {t('Đưa mặt sau gói cà phê ROAR COFFEE vào khung hình', 'Point at the back of your ROAR COFFEE pouch')}
              </span>
            </button>
          )}

          {cameraError && (
            <p className="text-[11.5px] text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">
              {cameraError}
            </p>
          )}

          {/* Manual Barcode / SKU / Batch Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              resolveCode(codeInput);
            }}
            className="flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#202020]/45 dark:text-[#F1EFEA]/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder={t('Nhập mã vạch (8935312800012...), SKU hoặc mã lô rang...', 'Enter barcode (8935312800012...), SKU, or batch code...')}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              {t('Tra cứu', 'Lookup')}
            </button>
          </form>

          {/* Quick sample codes */}
          {sampleCodes.length > 0 && !matchedProduct && !matchedBatchCode && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Thử nhanh:', 'Try sample:')}</span>
              {sampleCodes.map((sc) => (
                <button
                  key={sc.code}
                  type="button"
                  onClick={() => {
                    setCodeInput(sc.code);
                    resolveCode(sc.code);
                  }}
                  className="px-2 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 font-mono text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                >
                  {sc.code}
                </button>
              ))}
            </div>
          )}

          {notFoundMsg && (
            <p className="text-xs text-red-600 dark:text-red-400 bg-red-500/8 border border-red-500/20 rounded-lg px-3 py-2">
              {notFoundMsg}
            </p>
          )}

          {/* Matched Product Result */}
          {matchedProduct && (
            <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/30 dark:border-[#C6A667]/40 space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-lg overflow-hidden border border-[#202020]/10 shrink-0">
                  <MediaImage imageKey={matchedProduct.image_key} alt={matchedProduct.name_vi} className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10.5px] font-mono text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {t('Chính hãng ROAR COFFEE®', 'Verified ROAR COFFEE® Pack')} · {matchedVariant?.sku || matchedProduct.sku}
                    </span>
                  </p>
                  <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                    {lang === 'vi' ? matchedProduct.name_vi : matchedProduct.name_en}
                  </p>
                  <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 truncate">
                    {(matchedVariant?.label || matchedProduct.variants?.[0]?.label) && (
                      <span>{matchedVariant?.label || matchedProduct.variants?.[0]?.label}</span>
                    )}
                    {(matchedVariant?.barcode || matchedProduct.barcode) && (
                      <span className="font-mono ml-1.5 text-[#00552B] dark:text-[#C6A667]">
                        · EAN-13: {matchedVariant?.barcode || matchedProduct.barcode}
                      </span>
                    )}
                  </p>
                  <p className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                    {formatPrice(matchedVariant?.priceVnd || matchedProduct.variants?.[0]?.priceVnd || matchedProduct.price_vnd)}
                  </p>
                </div>
              </div>
              {matchedStampInfo && (
                <div className="rounded-lg bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/20 dark:border-[#C6A667]/30 px-3 py-2 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
                      {matchedStampInfo.newlyStamped
                        ? t(`✓ Đã đóng dấu mới: ${matchedStampInfo.labelVi}`, `✓ New Passport Stamp: ${matchedStampInfo.labelEn}`)
                        : t(`✓ Dấu Hộ Chiếu: ${matchedStampInfo.labelVi}`, `✓ Passport Stamp: ${matchedStampInfo.labelEn}`)}
                    </span>
                    <Link
                      to={localePath('/ho-chieu-ca-phe')}
                      onClick={onClose}
                      className="font-mono font-bold underline text-[#00552B] dark:text-[#C6A667] shrink-0"
                    >
                      {matchedStampInfo.totalStamps}/{REGION_STAMP_IDS.length} →
                    </Link>
                  </div>
                  <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
                    {t('Công thức pha gợi ý:', 'Recommended brew:')}{' '}
                    <strong className="font-mono text-[#202020] dark:text-white">
                      {lang === 'vi' ? matchedStampInfo.recipeVi : matchedStampInfo.recipeEn}
                    </strong>
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const pickedVar = matchedVariant || matchedProduct.variants?.[0];
                    addToCart({
                      productId: matchedProduct.id,
                      slug: matchedProduct.slug,
                      sku: pickedVar?.sku || matchedProduct.sku,
                      nameVi: matchedProduct.name_vi,
                      nameEn: matchedProduct.name_en,
                      variantLabel: pickedVar?.label || '250g',
                      unitPriceVnd: pickedVar?.priceVnd || matchedProduct.price_vnd,
                      unitPriceUsd: pickedVar?.priceUsd || matchedProduct.price_usd,
                      quantity: 1,
                      imageKey: matchedProduct.image_key,
                    });
                    showToast(t('Đã thêm vào giỏ để đặt lại ngay!', 'Added to cart for quick reorder!'));
                    onClose();
                    setCartOpen(true);
                  }}
                  className="py-2 px-3 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{t('Mua lại ngay', 'Reorder Now')}</span>
                </button>
                <Link
                  to={localePath(`/product/${matchedProduct.slug}`)}
                  onClick={onClose}
                  className="py-2 px-3 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold text-center hover:bg-[#00552B]/5"
                >
                  {t('Xem chi tiết & Cách pha', 'View & Brew Guide')}
                </Link>
              </div>
            </div>
          )}

          {/* Matched Roast Batch Result */}
          {matchedBatchCode && (
            <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#C6A667]/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Flame className="w-5 h-5 text-[#C6A667]" />
                <div>
                  <p className="text-xs font-bold">{t('Đã nhận diện Mã Lô Rang', 'Roast Batch Detected')}</p>
                  <p className="text-xs font-mono text-[#00552B] dark:text-[#C6A667]">{matchedBatchCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate(localePath(`/lo-rang/${matchedBatchCode}`));
                }}
                className="px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{t('Mở hồ sơ lô rang', 'Open Batch')}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
};
