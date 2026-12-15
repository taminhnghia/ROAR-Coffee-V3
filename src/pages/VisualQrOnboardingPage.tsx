import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Gift,
  HeartHandshake,
  MessageCircle,
  QrCode,
  Send,
  Share2,
  UserCheck,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { stripLocalePrefix, useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { RoarMemberCardVisual, type IssuedMemberCardRecord } from '../components/RoarMemberCardVisual';
import {
  cacheIssuedMemberCard,
  executeInvisibleOnboarding,
  hasManualLogoutInSession,
  isInvisibleAutoAccount,
  sanitizeReferralCode,
} from '../lib/invisibleOnboarding';

interface InvitePreviewData {
  ok: boolean;
  inviter: {
    id: number;
    fullName: string;
    tier: string;
    referralCode: string;
    zaloContact: string;
    messengerContact: string;
    customNoteVi: string;
    f1Count: number;
  } | null;
  officialZalo: string;
  officialMessenger: string;
  welcomeBonusPts: number;
  promoCode: string;
  f1CommissionRange: string;
  f2CommissionRange: string;
}

interface InviteProfileData {
  referralCode: string;
  fullName: string;
  tier: string;
  zaloContact: string;
  messengerContact: string;
  customNoteVi: string;
  f1Count: number;
  f2Count: number;
}

function buildZaloHref(contact: string, fallbackUrl: string): string {
  const raw = (contact || '').trim();
  if (!raw) return fallbackUrl;
  if (/^https?:\/\//i.test(raw)) return raw;
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length >= 8) return `https://zalo.me/${digits}`;
  return `https://zalo.me/${encodeURIComponent(raw)}`;
}

function buildMessengerHref(contact: string, fallbackUrl: string): string {
  const raw = (contact || '').trim();
  if (!raw) return fallbackUrl;
  if (/^https?:\/\//i.test(raw)) return raw;
  const cleaned = raw.replace(/^@/, '').replace(/^m\.me\//i, '');
  return `https://m.me/${encodeURIComponent(cleaned)}`;
}

export const VisualQrOnboardingPage: React.FC = () => {
  const { t, localePath } = useI18n();
  const { user, apiFetch, setAuthSession, refreshUser, setPendingVoucherCode, showToast } = useStore();
  const { pathname } = useLocation();
  const params = useParams<{ code?: string }>();
  const [searchParams] = useSearchParams();

  const incomingRefCode = useMemo(() => {
    const raw = params.code || searchParams.get('ref') || searchParams.get('invite') || '';
    return sanitizeReferralCode(raw);
  }, [params.code, searchParams]);

  const isQrAutoEntry = useMemo(() => {
    const cleanPath = stripLocalePrefix(pathname).toLowerCase();
    return (
      searchParams.get('qr') === '1' ||
      searchParams.get('join') === '1' ||
      searchParams.get('autojoin') === '1' ||
      cleanPath === '/qr' ||
      cleanPath.startsWith('/qr/') ||
      cleanPath === '/join' ||
      cleanPath.startsWith('/join/') ||
      cleanPath === '/thanh-vien-nhanh' ||
      Boolean(incomingRefCode)
    );
  }, [pathname, searchParams, incomingRefCode]);

  const [activeMode, setActiveMode] = useState<'join' | 'studio'>(() =>
    incomingRefCode || isQrAutoEntry ? 'join' : user ? 'studio' : 'join'
  );

  // Inviter preview data
  const [preview, setPreview] = useState<InvitePreviewData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Instant / Invisible onboarding state
  const [activatingInstant, setActivatingInstant] = useState(false);
  const [instantError, setInstantError] = useState('');
  const [registeredResult, setRegisteredResult] = useState<{
    isNewMember: boolean;
    promoCode: string;
    promotionsUrl: string;
    card: IssuedMemberCardRecord | null;
    inviterName?: string | null;
    pointsEarned?: number;
  } | null>(null);
  const autoTriggeredRef = useRef(false);

  // Optional post-activation profile claim (progressive disclosure)
  const [upgradeName, setUpgradeName] = useState('');
  const [upgradePhone, setUpgradePhone] = useState('');
  const [upgradeEmail, setUpgradeEmail] = useState('');
  const [upgradePassword, setUpgradePassword] = useState('');
  const [savingUpgrade, setSavingUpgrade] = useState(false);
  const [upgradeSaved, setUpgradeSaved] = useState(false);

  // Optional custom form (for Neighbor Pass or custom info upfront)
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralInput, setReferralInput] = useState(incomingRefCode);
  const [issueNeighborCard, setIssueNeighborCard] = useState(false);
  const [neighborhoodArea, setNeighborhoodArea] = useState('');
  const [favoriteDrink, setFavoriteDrink] = useState('Phin Sữa Đá');
  const [registering, setRegistering] = useState(false);

  // Member QR Invite Studio
  const [profile, setProfile] = useState<InviteProfileData | null>(null);
  const [zaloContact, setZaloContact] = useState('');
  const [messengerContact, setMessengerContact] = useState('');
  const [customNoteVi, setCustomNoteVi] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [studioQrUrl, setStudioQrUrl] = useState('');
  const [exportingPoster, setExportingPoster] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (incomingRefCode) {
      setReferralInput(incomingRefCode);
      setActiveMode('join');
    }
  }, [incomingRefCode]);

  // Fetch invite preview
  useEffect(() => {
    let alive = true;
    setLoadingPreview(true);
    const refQuery = incomingRefCode ? `?ref=${encodeURIComponent(incomingRefCode)}` : '';
    apiFetch(`/api/onboarding/invite-preview${refQuery}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: InvitePreviewData | null) => {
        if (alive && data?.ok) setPreview(data);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingPreview(false);
      });
    return () => {
      alive = false;
    };
  }, [incomingRefCode, apiFetch]);

  // Trigger zero-form Invisible Onboarding (used both by 1-click button and auto QR scan)
  const runInstantOnboarding = useCallback(
    async (sourceChannel: 'qr_scan' | 'one_click' | 'studio_one_click', switchToStudioAfter = false) => {
      setActivatingInstant(true);
      setInstantError('');
      try {
        const result = await executeInvisibleOnboarding(apiFetch, {
          referralCode: referralInput || incomingRefCode,
          sourceChannel,
        });
        if (!result.ok || !result.user) {
          const errMsg = result.error || t('Không thể kích hoạt thẻ nhanh lúc này.', 'Could not activate instant membership.');
          setInstantError(errMsg);
          showToast(errMsg);
          return;
        }
        if (result.token) {
          setAuthSession(result.user, result.token);
        }
        if (result.card) {
          cacheIssuedMemberCard(result.card);
        }
        if (result.promoCode) {
          setPendingVoucherCode(result.promoCode);
        }
        await refreshUser().catch(() => {});

        setRegisteredResult({
          isNewMember: Boolean(result.isNewMember),
          promoCode: result.promoCode || 'ROARWELCOME10',
          promotionsUrl: result.promotionsUrl || `/promotions?promo=${result.promoCode || 'ROARWELCOME10'}`,
          card: result.card || null,
          inviterName: result.inviter?.fullName || preview?.inviter?.fullName || null,
          pointsEarned: result.user.points?.available ?? 50,
        });

        if (switchToStudioAfter) {
          setActiveMode('studio');
        }

        showToast(
          result.isNewMember
            ? t(
                `Chào mừng thành viên mới ${result.user.memberCode}! Đã cộng +${result.user.points?.available ?? 50} điểm & nạp mã ${result.promoCode || 'ROARWELCOME10'}.`,
                `Welcome ${result.user.memberCode}! +${result.user.points?.available ?? 50} pts & ${result.promoCode || 'ROARWELCOME10'} applied.`
              )
            : t('Đã kết nối thẻ thành viên ROAR Club của bạn!', 'Connected to your ROAR Club member card!')
        );
      } finally {
        setActivatingInstant(false);
      }
    },
    [apiFetch, incomingRefCode, preview?.inviter?.fullName, referralInput, refreshUser, setAuthSession, setPendingVoucherCode, showToast, t]
  );

  // Automatic Invisible Onboarding when arriving via QR code scan / invite link
  useEffect(() => {
    if (!isQrAutoEntry || autoTriggeredRef.current || registeredResult) return;
    if (user) {
      // Already signed in: hydrate existing card view if arriving from QR
      autoTriggeredRef.current = true;
      runInstantOnboarding('qr_scan');
      return;
    }
    if (hasManualLogoutInSession()) return;
    autoTriggeredRef.current = true;
    runInstantOnboarding('qr_scan');
  }, [isQrAutoEntry, registeredResult, user, runInstantOnboarding]);

  // Fetch logged-in user's QR Invite Profile
  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let alive = true;
    apiFetch('/api/onboarding/invite-profile')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data?.ok) return;
        setProfile(data);
        setZaloContact(data.zaloContact || '');
        setMessengerContact(data.messengerContact || '');
        setCustomNoteVi(
          data.customNoteVi ||
            'Quét mã QR hoặc bấm 1 chạm nhận ngay Thẻ Thành Viên ROAR Club + điểm thưởng + mã giảm 15% (ROARINVITE15) không cần điền form!'
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [user, apiFetch]);

  const myReferralCode = profile?.referralCode || user?.referralCode || '';
  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
  const myInviteUrl = myReferralCode
    ? `${originUrl}/moi-ban?ref=${encodeURIComponent(myReferralCode)}&qr=1`
    : `${originUrl}/qr?qr=1`;
  const promoLandingUrl = `${originUrl}/promotions?promo=${encodeURIComponent(preview?.promoCode || 'ROARINVITE15')}${
    myReferralCode ? `&ref=${encodeURIComponent(myReferralCode)}` : ''
  }`;

  // Render live QR code for the member's invite studio
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(myInviteUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#003D25', light: '#FFFFFF' },
    })
      .then((url) => {
        if (alive) setStudioQrUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [myInviteUrl]);

  const zaloShareMessage = useMemo(() => {
    const sender = profile?.fullName || user?.fullName || 'Thành viên ROAR COFFEE®';
    const note =
      customNoteVi.trim() ||
      'Mời bạn quét QR hoặc chạm 1 lần để nhận ngay Thẻ Thành Viên ROAR Club + điểm thưởng & ưu đãi -15% (ROARINVITE15) — không cần điền biểu mẫu!';
    return [
      `${sender} gửi tặng bạn thẻ thành viên ROAR COFFEE®!`,
      note,
      `Vào thành viên tức thì (1 chạm): ${myInviteUrl}`,
      `Trang ưu đãi ROAR: ${promoLandingUrl}`,
    ].join('\n');
  }, [profile?.fullName, user?.fullName, customNoteVi, myInviteUrl, promoLandingUrl]);

  const handleSaveInviteProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      const res = await apiFetch('/api/onboarding/invite-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          zaloContact: zaloContact.trim(),
          messengerContact: messengerContact.trim(),
          customNoteVi: customNoteVi.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || t('Không thể lưu cấu hình Zalo/Messenger.', 'Could not save invite profile.'));
        return;
      }
      showToast(t('Đã cập nhật liên kết Zalo/Messenger & lời mời cá nhân!', 'Invite profile & social links saved!'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUpgradeProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!upgradeName.trim() && !upgradePhone.trim() && !upgradeEmail.trim() && !upgradePassword.trim()) {
      showToast(t('Nhập ít nhất tên hoặc số Zalo để cập nhật thẻ.', 'Enter at least your name or phone to update your card.'));
      return;
    }
    setSavingUpgrade(true);
    try {
      const res = await apiFetch('/api/onboarding/upgrade-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: upgradeName.trim(),
          phone: upgradePhone.trim(),
          email: upgradeEmail.trim(),
          password: upgradePassword.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        showToast(data?.error || t('Không thể lưu thông tin hồ sơ.', 'Could not update profile.'));
        return;
      }
      if (data.user && data.token) {
        setAuthSession(data.user, data.token);
      }
      if (data.card) {
        cacheIssuedMemberCard(data.card);
        setRegisteredResult((prev) => (prev ? { ...prev, card: data.card } : prev));
      }
      await refreshUser().catch(() => {});
      setUpgradeSaved(true);
      showToast(t('Đã lưu thông tin chính chủ vào thẻ thành viên ROAR Club!', 'Saved your personal details to your ROAR Club card!'));
    } finally {
      setSavingUpgrade(false);
    }
  };

  const handleDownloadQrPoster = async () => {
    if (!studioQrUrl) return;
    setExportingPoster(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 1280;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const grad = ctx.createLinearGradient(0, 0, 960, 1280);
      grad.addColorStop(0, '#003D25');
      grad.addColorStop(0.55, '#004E2C');
      grad.addColorStop(1, '#002415');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 960, 1280);

      ctx.strokeStyle = 'rgba(198,166,103,0.6)';
      ctx.lineWidth = 4;
      ctx.strokeRect(32, 32, 896, 1216);

      ctx.fillStyle = '#C6A667';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ROAR COFFEE® · QUÉT QR LÀ THÀNH VIÊN NGAY', 480, 108);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 52px Georgia, serif';
      ctx.fillText('INVISIBLE QR MEMBER PASS', 480, 182);

      ctx.fillStyle = 'rgba(248,245,239,0.85)';
      ctx.font = '600 24px sans-serif';
      const senderLabel = profile?.fullName || user?.fullName || 'ROAR AMBASSADOR';
      ctx.fillText(`Người giới thiệu: ${senderLabel.toUpperCase()}`, 480, 238);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(230, 290, 500, 500);

      const img = new Image();
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = studioQrUrl;
      });
      ctx.drawImage(img, 255, 315, 450, 450);

      ctx.fillStyle = '#C6A667';
      ctx.font = 'bold 34px monospace';
      ctx.fillText(`MÃ F1: ${myReferralCode || 'ROARCLUB'}`, 480, 862);

      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(90, 905, 780, 210);
      ctx.strokeStyle = 'rgba(198,166,103,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(90, 905, 780, 210);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('QUÉT QR KHÔNG CẦN ĐIỀN FORM — NHẬN NGAY:', 480, 962);

      ctx.fillStyle = '#E8CF97';
      ctx.font = '600 24px sans-serif';
      ctx.fillText('• Kích hoạt Thẻ Thành Viên ROAR Club tức thì (0 giây)', 480, 1014);
      ctx.fillText('• Cộng điểm thưởng + mã giảm -15%: ROARINVITE15', 480, 1058);
      ctx.fillText('• Kết nối trực tiếp Zalo / Messenger & tự động gắn F1', 480, 1100);

      ctx.fillStyle = 'rgba(248,245,239,0.68)';
      ctx.font = '500 20px monospace';
      ctx.fillText('roarcoffee.vn/qr', 480, 1190);

      const link = document.createElement('a');
      link.download = `ROAR-QR-PASS-${myReferralCode || 'CLUB'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast(t('Đã tải ảnh thẻ QR 1-chạm (PNG) — gửi thẳng qua Zalo/Messenger!', 'Downloaded 1-Scan QR Poster PNG!'));
    } finally {
      setExportingPoster(false);
    }
  };

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(myInviteUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
      showToast(t('Đã sao chép link vào thành viên 1 chạm!', 'Instant-join link copied!'));
    } catch {
      // ignore
    }
  };

  const handleCopyZaloScript = async () => {
    try {
      await navigator.clipboard.writeText(zaloShareMessage);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
      showToast(t('Đã sao chép tin nhắn mời kèm link 1 chạm!', 'Copied invite message with 1-click link!'));
    } catch {
      // ignore
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'ROAR COFFEE® — Quét QR hoặc chạm 1 lần thành Thành Viên ngay',
          text: zaloShareMessage,
          url: myInviteUrl,
        });
        return;
      } catch {
        // user cancelled
      }
    }
    handleCopyZaloScript();
  };

  const handleQrRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2 || phone.trim().length < 8) {
      showToast(t('Vui lòng nhập họ tên và số điện thoại hợp lệ.', 'Please enter your name and valid phone number.'));
      return;
    }
    setRegistering(true);
    try {
      const res = await apiFetch('/api/onboarding/qr-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          password: password.trim(),
          referralCode: referralInput.trim().toUpperCase(),
          neighborhoodArea: neighborhoodArea.trim(),
          favoriteDrink,
          issueNeighborCard,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        showToast(data?.error || t('Không thể kích hoạt thành viên lúc này.', 'Could not activate membership right now.'));
        return;
      }

      if (data.token && data.user) {
        setAuthSession(data.user, data.token);
      }
      if (data.card) {
        cacheIssuedMemberCard(data.card);
      }
      if (data.promoCode) {
        setPendingVoucherCode(data.promoCode);
      }
      await refreshUser().catch(() => {});

      setRegisteredResult({
        isNewMember: true,
        promoCode: data.promoCode || 'ROARINVITE15',
        promotionsUrl: data.promotionsUrl || '/promotions?promo=ROARINVITE15',
        card: data.card || null,
        inviterName: data.inviter?.fullName || preview?.inviter?.fullName || null,
        pointsEarned: data.user?.points?.available ?? 100,
      });
      setUpgradeSaved(true);
      showToast(
        t(
          'Chào mừng bạn gia nhập ROAR Club! Đã phát hành thẻ & nạp sẵn ưu đãi.',
          'Welcome to ROAR Club! Card issued & welcome offer applied.'
        )
      );
    } finally {
      setRegistering(false);
    }
  };

  const inviterZaloHref = buildZaloHref(
    preview?.inviter?.zaloContact || '',
    preview?.officialZalo || 'https://zalo.me/0904313192'
  );
  const inviterMessengerHref = buildMessengerHref(
    preview?.inviter?.messengerContact || '',
    preview?.officialMessenger || 'https://m.me/RoArCoffee.vn'
  );

  const shouldOfferPersonalize = Boolean(
    registeredResult && !upgradeSaved && isInvisibleAutoAccount(user)
  );

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0D1310] text-[#202020] dark:text-[#F1EFEA] pb-16">
      {/* Compact Hero */}
      <section className="bg-gradient-to-br from-[#003D25] via-[#00512D] to-[#002818] text-[#F8F5EF] border-b border-[#C6A667]/25">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-11">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-xs font-mono tracking-[0.18em] text-[#C6A667] font-semibold">
                {t('Invisible Onboarding · 1 Chạm hoặc Quét QR', 'Invisible Onboarding · 1-Click or QR Scan')}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight [text-wrap:balance]">
                {t(
                  'Chỉ 1 Click Hoặc Quét Mã QR — Trở Thành Thành Viên ROAR Ngay Lập Tức',
                  'One Click or QR Scan — Become a ROAR Member Instantly'
                )}
              </h1>
              <p className="text-sm text-[#F8F5EF]/80 leading-relaxed">
                {t(
                  'Không cần điền form, không cần mật khẩu hay mã OTP. Chạm 1 lần hoặc quét mã QR từ Zalo/Messenger để nhận ngay Thẻ Thành Viên số, điểm thưởng chào mừng, mã ưu đãi và gắn tuyến F1 tự động.',
                  'Zero forms, zero passwords, zero OTP friction. Tap once or scan a QR from Zalo/Messenger to unlock your digital ROAR Club card, welcome points, offer code, and automatic F1 link.'
                )}
              </p>
            </div>

            {/* Mode Switcher */}
            <div className="inline-flex rounded-xl bg-black/25 p-1 border border-white/15 shrink-0">
              <button
                type="button"
                onClick={() => setActiveMode('join')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeMode === 'join' ? 'bg-[#C6A667] text-[#141A16]' : 'text-[#F8F5EF]/80 hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{t('Vào Thành Viên 1 Chạm', '1-Click Instant Join')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('studio')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeMode === 'studio' ? 'bg-[#C6A667] text-[#141A16]' : 'text-[#F8F5EF]/80 hover:text-white'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{t('Mã QR Mời Bạn (F1/F2)', 'My QR Invite Studio')}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {activeMode === 'join' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Inviter Card & Direct Social Connect */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono tracking-wider text-[#00552B] dark:text-[#C6A667] font-semibold">
                      {preview?.inviter
                        ? t('Lời mời trực tiếp từ thành viên ROAR', 'Direct invite from ROAR member')
                        : t('Đặc quyền chào đón thành viên mới', 'ROAR new member welcome pass')}
                    </p>
                    <h2 className="font-serif text-xl font-bold mt-1">
                      {loadingPreview
                        ? t('Đang xác thực mã mời...', 'Verifying invite code...')
                        : preview?.inviter
                        ? preview.inviter.fullName
                        : t('ROAR COFFEE® Official Club', 'ROAR COFFEE® Official Club')}
                    </h2>
                    {preview?.inviter && (
                      <p className="text-xs font-mono text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5 tabular-nums">
                        {preview.inviter.tier} · {t('Mã F1:', 'Ref:')} {preview.inviter.referralCode} · {preview.inviter.f1Count}{' '}
                        {t('thành viên F1', 'F1 members')}
                      </p>
                    )}
                  </div>
                  <HeartHandshake className="w-7 h-7 text-[#C6A667] shrink-0" />
                </div>

                {preview?.inviter?.customNoteVi && (
                  <blockquote className="text-xs italic leading-relaxed bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#C6A667]/30 px-3.5 py-2.5 rounded-xl text-[#202020]/80 dark:text-[#F1EFEA]/80">
                    “{preview.inviter.customNoteVi}”
                  </blockquote>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-[#00552B]/8 dark:bg-[#00552B]/25 border border-[#00552B]/15">
                    <p className="font-mono text-base font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                      +{preview?.welcomeBonusPts || 100} pts
                    </p>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                      {t('Tặng điểm vào ví ngay', 'Instant wallet bonus')}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#C6A667]/12 border border-[#C6A667]/30">
                    <p className="font-mono text-base font-bold text-[#003D25] dark:text-[#F0D59B] tabular-nums">
                      {preview?.promoCode || 'ROARWELCOME10'}
                    </p>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                      {preview?.inviter ? t('Giảm ngay 15% đơn đầu', '15% off first order') : t('Giảm ngay 10% đơn đầu', '10% off first order')}
                    </p>
                  </div>
                </div>

                {/* Direct Zalo & Messenger Connect */}
                <div className="pt-3 border-t border-[#202020]/8 dark:border-white/8 space-y-2">
                  <p className="text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    {t('Kết nối trực tiếp qua Zalo hoặc Messenger:', 'Connect directly on Zalo or Messenger:')}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={inviterZaloHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0068FF] text-white text-xs font-semibold hover:bg-[#0056D6] transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('Kết bạn Zalo', 'Connect Zalo')}</span>
                      <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                    </a>
                    <a
                      href={inviterMessengerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0084FF] text-white text-xs font-semibold hover:bg-[#006FD6] transition-colors whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('Chat Messenger', 'Messenger')}</span>
                      <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />
                    </a>
                  </div>
                </div>
              </div>

              {/* F1/F2 Transparency Card */}
              <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-2 text-xs">
                <p className="font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>{t('Cơ chế Cộng Tác Viên F1 / F2 tự động', 'Automatic F1 / F2 Referral Network')}</span>
                </p>
                <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                  {t(
                    'Ngay sau khi chạm 1 lần để vào thành viên, bạn có sẵn Mã QR cá nhân: chia sẻ cho bạn bè quét để nhận hoa hồng F1 (6%–10%) và F2 (2%–3%) hoàn toàn tự động.',
                    'The moment you activate with 1 tap, your personal QR studio unlocks immediately: share it so friends scan to join as your F1 (6%–10%) and F2 (2%–3%) referrals.'
                  )}
                </p>
              </div>
            </div>

            {/* Right: Instant 1-Click Activation / Live Member Card */}
            <div className="lg:col-span-7 space-y-4">
              {activatingInstant && !registeredResult ? (
                <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#00552B]/25 dark:border-[#C6A667]/30 p-8 text-center space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-full bg-[#00552B]/10 dark:bg-[#C6A667]/15 flex items-center justify-center">
                    <Zap className="w-6 h-6 text-[#00552B] dark:text-[#C6A667] animate-pulse" />
                  </div>
                  <h2 className="font-serif text-xl font-bold">
                    {t('Đang kích hoạt Thẻ Thành Viên ROAR tức thì...', 'Activating your ROAR Member Card...')}
                  </h2>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {t('Hệ thống đang cấp mã thành viên, cộng điểm chào mừng và nạp sẵn ưu đãi cho bạn.', 'Issuing your member pass, crediting welcome points, and applying your offer code.')}
                  </p>
                </div>
              ) : registeredResult ? (
                <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#00552B]/35 dark:border-[#C6A667]/45 p-6 space-y-5 shadow-sm">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-7 h-7 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] font-semibold">
                        {registeredResult.isNewMember
                          ? t('Kích hoạt thành công · 0 biểu mẫu', 'Activated instantly · Zero forms')
                          : t('Đã nhận diện thẻ thành viên của bạn', 'Your member pass is ready')}
                      </p>
                      <h2 className="font-serif text-2xl font-bold mt-0.5">
                        {t('Chào Mừng Bạn Đến Với ROAR Club!', 'Welcome to ROAR Club!')}
                      </h2>
                      <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-1 leading-relaxed">
                        {registeredResult.inviterName
                          ? t(
                              `Bạn đã trở thành thành viên F1 của ${registeredResult.inviterName}, nhận +${registeredResult.pointsEarned ?? 100} điểm và tự động nạp mã ${registeredResult.promoCode}.`,
                              `You are now an F1 member under ${registeredResult.inviterName}, with +${registeredResult.pointsEarned ?? 100} pts and ${registeredResult.promoCode} applied.`
                            )
                          : t(
                              `Thẻ thành viên ROAR Club đã hoạt động kèm +${registeredResult.pointsEarned ?? 50} điểm thưởng và mã ${registeredResult.promoCode}.`,
                              `Your ROAR Club pass is active with +${registeredResult.pointsEarned ?? 50} pts and code ${registeredResult.promoCode}.`
                            )}
                      </p>
                    </div>
                  </div>

                  {registeredResult.card && <RoarMemberCardVisual card={registeredResult.card} showActions />}

                  {/* Primary Next Actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <Link
                      to={localePath(registeredResult.promotionsUrl)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25] transition-colors whitespace-nowrap"
                    >
                      <Gift className="w-4 h-4 text-[#C6A667] shrink-0" />
                      <span>{t(`Mở Ưu Đãi & Dùng Mã ${registeredResult.promoCode}`, `Open Offers (${registeredResult.promoCode})`)}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setActiveMode('studio')}
                      className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-xs font-bold hover:bg-[#00552B]/8 cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <QrCode className="w-4 h-4 shrink-0" />
                      <span>{t('Lấy Mã QR Của Tôi Mời F1', 'Get My QR Code for F1')}</span>
                    </button>
                  </div>

                  {/* Optional Post-Activation Profile Personalization */}
                  {shouldOfferPersonalize && (
                    <form
                      onSubmit={handleUpgradeProfile}
                      className="pt-4 border-t border-[#202020]/10 dark:border-white/10 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold inline-flex items-center gap-1.5">
                            <UserCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                            <span>{t('Cá nhân hóa tên & SĐT lên thẻ (hoàn toàn tùy chọn)', 'Personalize your card details (optional)')}</span>
                          </p>
                          <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
                            {t('Bạn đã là thành viên chính thức rồi — bổ sung khi muốn đồng bộ trên nhiều thiết bị.', 'You are already a full member — add details anytime to sync across devices.')}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={upgradeName}
                          onChange={(e) => setUpgradeName(e.target.value)}
                          placeholder={t('Tên hiển thị trên thẻ (VD: Minh Anh)', 'Name on card (e.g. Minh Anh)')}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
                        />
                        <input
                          type="tel"
                          value={upgradePhone}
                          onChange={(e) => setUpgradePhone(e.target.value)}
                          placeholder={t('Số điện thoại / Zalo', 'Phone / Zalo number')}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
                        />
                        <input
                          type="email"
                          value={upgradeEmail}
                          onChange={(e) => setUpgradeEmail(e.target.value)}
                          placeholder={t('Email đăng nhập (tùy chọn)', 'Login email (optional)')}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
                        />
                        <input
                          type="password"
                          value={upgradePassword}
                          onChange={(e) => setUpgradePassword(e.target.value)}
                          placeholder={t('Đặt mật khẩu (tùy chọn, >= 6 ký tự)', 'Set password (optional, 6+ chars)')}
                          className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingUpgrade}
                        className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25] cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{savingUpgrade ? t('Đang lưu...', 'Saving...') : t('Lưu thông tin lên thẻ', 'Save to member card')}</span>
                      </button>
                    </form>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#202020]/8 dark:border-white/8">
                    <a
                      href={inviterZaloHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0068FF]/10 text-[#0068FF] text-xs font-semibold whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t('Nhắn Zalo người mời', 'Message on Zalo')}</span>
                    </a>
                    <a
                      href={inviterMessengerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0084FF]/10 text-[#0084FF] text-xs font-semibold whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{t('Chat Messenger', 'Chat Messenger')}</span>
                    </a>
                    <Link
                      to={localePath('/account')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold whitespace-nowrap"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>{t('Mở Ví & Tài Khoản', 'Open Account & Wallet')}</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#202020]/8 dark:border-white/8">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] font-semibold">
                        {t('Không cần điền biểu mẫu · Không cần mật khẩu', 'Zero form fields · No password required')}
                      </p>
                      <h2 className="font-serif text-2xl font-bold">
                        {t('Trở Thành Thành Viên ROAR Trong 1 Chạm', 'Become a ROAR Member in 1 Click')}
                      </h2>
                      <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 leading-relaxed">
                        {t(
                          'Bấm nút bên dưới để hệ thống tự động cấp Thẻ Số ROAR Club, cộng điểm thưởng và nạp sẵn mã giảm giá — bạn có thể chơi 101 mini-game và đặt hàng ngay.',
                          'Tap once below to receive your digital ROAR Club pass, welcome points, and discount code — ready immediately for 101 games and shopping.'
                        )}
                      </p>
                    </div>
                    <CreditCard className="w-7 h-7 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                  </div>

                  {/* Optional referral code quick input */}
                  <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end">
                    <div className="flex-1">
                      <label className="block text-xs font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                        {t('Mã giới thiệu F1 (nếu có — tự động điền khi quét QR)', 'F1 Referral Code (optional — auto-filled via QR)')}
                      </label>
                      <input
                        type="text"
                        value={referralInput}
                        onChange={(e) => setReferralInput(sanitizeReferralCode(e.target.value))}
                        placeholder="ROAR-XXXXXX"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 font-mono text-sm uppercase focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                  </div>

                  {instantError && (
                    <p className="text-xs text-red-600 dark:text-red-400 font-medium">{instantError}</p>
                  )}

                  {/* Dominant 1-Click Invisible Onboarding CTA */}
                  <button
                    type="button"
                    disabled={activatingInstant}
                    onClick={() => runInstantOnboarding('one_click')}
                    className="w-full py-4 px-6 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm sm:text-base font-bold transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2.5 shadow-sm"
                  >
                    <Zap className="w-5 h-5 text-[#C6A667] shrink-0" />
                    <span>
                      {activatingInstant
                        ? t('Đang mở thẻ thành viên tức thì...', 'Activating your instant pass...')
                        : t('Vào Thành Viên ROAR Ngay — Chỉ 1 Click', 'Join ROAR Club Now — 1 Click')}
                    </span>
                  </button>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 pt-1">
                    <span>{t('Tự động nhận thẻ số · Cộng điểm ngay · Chơi 101 game · Đổi voucher', 'Instant digital pass · Points credited · 101 games · Vouchers')}</span>
                  </div>

                  {/* Secondary Disclosure: Optional Detailed Form (e.g. Neighbor Pass) */}
                  <div className="pt-3 border-t border-[#202020]/8 dark:border-white/8">
                    <button
                      type="button"
                      onClick={() => setShowCustomForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>
                        {t(
                          'Hoặc điền sẵn tên, SĐT & đăng ký Thẻ Hàng Xóm (-12%)',
                          'Or pre-fill name, phone & ROAR Neighbor Pass (-12%)'
                        )}
                      </span>
                      {showCustomForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>

                    {showCustomForm && (
                      <form onSubmit={handleQrRegister} className="mt-4 space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-semibold mb-1">{t('Họ và tên *', 'Full Name *')}</label>
                            <input
                              type="text"
                              required
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder={t('VD: Nguyễn Minh Anh', 'e.g. Minh Anh Nguyen')}
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">{t('Số điện thoại / Zalo *', 'Phone / Zalo *')}</label>
                            <input
                              type="tel"
                              required
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="09xx xxx xxx"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">{t('Email (tùy chọn)', 'Email (optional)')}</label>
                            <input
                              type="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="ban@domain.vn"
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">{t('Gu cà phê yêu thích', 'Favorite Drink')}</label>
                            <select
                              value={favoriteDrink}
                              onChange={(e) => setFavoriteDrink(e.target.value)}
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                            >
                              <option value="Phin Sữa Đá">Phin Sữa Đá</option>
                              <option value="Phin Đen Đậm">Phin Đen Đậm</option>
                              <option value="Espresso / Latte">Espresso / Latte</option>
                              <option value="Pour-Over Cầu Đất">Pour-Over Cầu Đất</option>
                              <option value="Cold Brew">Cold Brew</option>
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold mb-1">
                              {t('Mật khẩu đăng nhập (tùy chọn — bỏ trống hệ thống tự cấp)', 'Password (optional — auto-generated if blank)')}
                            </label>
                            <input
                              type="password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder={t('Tối thiểu 6 ký tự hoặc để trống', 'Min 6 chars or leave blank')}
                              className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                            />
                          </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-[#00552B]/6 dark:bg-[#00552B]/20 border border-[#00552B]/15 space-y-2.5">
                          <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={issueNeighborCard}
                              onChange={(e) => setIssueNeighborCard(e.target.checked)}
                              className="accent-[#00552B] w-4 h-4"
                            />
                            <span>
                              {t(
                                'Phát hành kèm Thẻ Hàng Xóm ROAR (-12% & 0₫ ship gần quán)',
                                'Also issue ROAR Neighbor Pass (-12% & 0 VND local delivery)'
                              )}
                            </span>
                          </label>
                          {issueNeighborCard && (
                            <input
                              type="text"
                              value={neighborhoodArea}
                              onChange={(e) => setNeighborhoodArea(e.target.value)}
                              placeholder={t('Nhập tòa nhà / khu dân cư / phường', 'Building / neighborhood')}
                              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-xs focus:outline-none focus:border-[#00552B]"
                            />
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={registering}
                          className="w-full py-3 rounded-xl border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {registering
                            ? t('Đang phát hành thẻ...', 'Issuing card...')
                            : t('Đăng ký với thông tin chi tiết', 'Register with custom details')}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* MEMBER VISUAL QR INVITE STUDIO */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Visual QR Poster Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-gradient-to-br from-[#003D25] via-[#00512D] to-[#002515] border border-[#C6A667]/45 p-6 text-[#F8F5EF] shadow-xl space-y-5 text-center">
                <div className="space-y-1">
                  <p className="text-xs font-mono tracking-[0.18em] text-[#C6A667] font-semibold">
                    {t('ROAR COFFEE® · QR 1 CHẠM', 'ROAR COFFEE® · 1-SCAN QR')}
                  </p>
                  <h2 className="font-serif text-2xl font-bold">
                    {user ? profile?.fullName || user.fullName : t('Bấm 1 chạm để tạo QR F1 của bạn', 'Tap once for your personal F1 QR')}
                  </h2>
                  <p className="text-xs font-mono text-[#F8F5EF]/75 tabular-nums">
                    {myReferralCode ? `${t('Mã F1:', 'F1 Code:')} ${myReferralCode}` : t('Quét QR là vào thành viên tức thì', 'Scan QR for instant membership')}
                  </p>
                </div>

                {studioQrUrl && (
                  <div className="inline-block bg-white p-3.5 rounded-2xl shadow-lg">
                    <img src={studioQrUrl} alt="ROAR Invisible Onboarding QR Code" className="w-48 h-48 sm:w-52 sm:h-52" />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 text-center">
                  <div className="rounded-xl bg-white/8 border border-white/12 py-2.5 px-3">
                    <p className="font-mono text-lg font-bold text-[#C6A667] tabular-nums">{profile?.f1Count ?? 0}</p>
                    <p className="text-xs text-[#F8F5EF]/75">{t('Thành viên F1 (6–10%)', 'F1 Direct (6–10%)')}</p>
                  </div>
                  <div className="rounded-xl bg-white/8 border border-white/12 py-2.5 px-3">
                    <p className="font-mono text-lg font-bold text-[#C6A667] tabular-nums">{profile?.f2Count ?? 0}</p>
                    <p className="text-xs text-[#F8F5EF]/75">{t('Thành viên F2 (2–3%)', 'F2 Network (2–3%)')}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={exportingPoster || !studioQrUrl}
                    onClick={handleDownloadQrPoster}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#C6A667] text-[#141A16] text-xs font-bold hover:bg-[#D8BB80] transition-colors cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>{exportingPoster ? t('Đang xuất ảnh PNG...', 'Exporting PNG...') : t('Tải Ảnh QR Gửi Zalo / Messenger (PNG)', 'Download QR Poster PNG')}</span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCopyInviteLink}
                      className="py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? t('Đã chép link', 'Copied') : t('Chép link QR', 'Copy Link')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="py-2 px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{t('Chia sẻ nhanh', 'Quick Share')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Zalo / Messenger Setup & 1-Tap Scripts */}
            <div className="lg:col-span-7 space-y-5">
              {!user ? (
                <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
                  <h3 className="font-serif text-xl font-bold">
                    {t('Kích hoạt 1 chạm để sở hữu QR Mời F1/F2 của riêng bạn', 'Activate in 1 click to own your personal F1/F2 QR')}
                  </h3>
                  <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                    {t(
                      'Mọi người quét mã QR cá nhân của bạn sẽ lập tức trở thành Thành Viên ROAR (không cần điền form), tự động gắn nhánh F1 cho bạn và nhận mã ưu đãi ROARINVITE15.',
                      'Anyone scanning your personal QR becomes an instant ROAR Member with zero forms, links automatically as your F1 referral, and unlocks ROARINVITE15.'
                    )}
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={activatingInstant}
                      onClick={() => runInstantOnboarding('studio_one_click', true)}
                      className="px-5 py-2.5 rounded-lg bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25] cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                    >
                      <Zap className="w-3.5 h-3.5 text-[#C6A667]" />
                      <span>{activatingInstant ? t('Đang tạo mã QR...', 'Creating QR...') : t('Tạo Tài Khoản & QR F1 Ngay (1 Click)', 'Create Account & F1 QR (1 Click)')}</span>
                    </button>
                    <Link
                      to={localePath('/account')}
                      className="px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold whitespace-nowrap"
                    >
                      {t('Đã có tài khoản? Đăng nhập', 'Have an account? Sign in')}
                    </Link>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSaveInviteProfile}
                  className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4"
                >
                  <div>
                    <h3 className="font-serif text-lg font-bold">
                      {t('Cấu Hình Kết Bạn Zalo / Messenger Khi Quét QR', 'Personalize Zalo / Messenger Buttons on Your QR')}
                    </h3>
                    <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
                      {t('Bạn bè quét QR của bạn sẽ thành thành viên ngay và thấy nút kết bạn Zalo/Messenger của chính bạn.', 'Friends scanning your QR become members instantly and see your 1-tap Zalo/Messenger buttons.')}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Số Zalo hoặc link zalo.me/...', 'Zalo Phone or zalo.me Link')}</label>
                      <input
                        type="text"
                        value={zaloContact}
                        onChange={(e) => setZaloContact(e.target.value)}
                        placeholder="0901234567 hoặc https://zalo.me/..."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">{t('Username Messenger hoặc link m.me/...', 'Messenger Username or m.me Link')}</label>
                      <input
                        type="text"
                        value={messengerContact}
                        onChange={(e) => setMessengerContact(e.target.value)}
                        placeholder="yourname hoặc https://m.me/..."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">{t('Lời mời gửi bạn bè (hiện khi quét QR)', 'Personal Invite Message')}</label>
                    <textarea
                      rows={2}
                      value={customNoteVi}
                      onChange={(e) => setCustomNoteVi(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 rounded-lg bg-[#00552B] text-white text-xs font-bold hover:bg-[#003D25] cursor-pointer disabled:opacity-60 whitespace-nowrap"
                  >
                    {savingProfile ? t('Đang lưu...', 'Saving...') : t('Lưu Thông Tin Kết Bạn QR', 'Save QR Invite Settings')}
                  </button>
                </form>
              )}

              {/* Ready-to-send Zalo / Messenger Promo Script */}
              <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-base font-bold">
                    {t('Mẫu Tin Nhắn Gửi Kèm Link 1 Chạm Qua Zalo / Messenger', 'Ready-to-Send Zalo / Messenger Invite Copy')}
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyZaloScript}
                    className="px-3 py-1.5 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedScript ? t('Đã chép', 'Copied') : t('Chép tin nhắn', 'Copy Script')}</span>
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/10 dark:border-white/10 rounded-xl p-3.5 text-[#202020]/85 dark:text-[#F1EFEA]/85">
                  {zaloShareMessage}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
