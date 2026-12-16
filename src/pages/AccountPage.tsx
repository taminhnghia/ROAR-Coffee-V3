import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Award, Bell, BellRing, CheckCheck, Cloud, Copy, Fingerprint, Flame, Gamepad2, Gift, KeyRound, LogOut, MapPin, PlusCircle, Printer, QrCode, RefreshCw, Shield, ShieldCheck, Sparkles, Tag, Trash2, UserCheck, Wallet, X, Zap } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { localizeLedgerEntry, localizeOrderStatus, localizePaymentStatus, localizeVariantLabel } from '../lib/i18nHelpers';
import { MembershipTierVisualizer } from '../components/MembershipTierVisualizer';
import { LoyaltyTierProgressCard } from '../components/LoyaltyTierProgressCard';
import { DailyCheckinGame } from '../components/DailyCheckinGame';
import { RoarDailyQuestPassport } from '../components/RoarDailyQuestPassport';
import { RoarMembershipCharterSection } from '../components/RoarMembershipCharterSection';
import { MyTastingNotebook } from '../components/MyTastingNotebook';
import { PersonalizedPicksSection } from '../components/PersonalizedPicksSection';
import { MediaImage } from '../components/MediaImage';
import { getPromoVoucherImage } from '../lib/media';
import { getTierDisplayName, normalizeMembershipTierName } from '../lib/membershipTiers';
import { printOrderInvoice } from '../lib/printDocuments';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { VndInput } from '../components/VndInput';
import { ReferralMilestoneBar } from '../components/ReferralMilestoneBar';
import { ReferralMilestonePanel } from '../components/ReferralMilestonePanel';
import { formatVndNumber } from '../lib/currencyFormat';
import {
  detectDefaultDeviceLabel,
  isBiometricSupported,
  loginWithBiometricPasskey,
  registerBiometricPasskey,
} from '../lib/webauthn';
import {
  POINTS_SOURCE_LABELS,
  ROAR_REFERRAL_POLICY_DEFAULT,
  type PointsLedgerSource,
} from '../lib/referralEcosystem';
import {
  buildDynamicVietQrUrl,
  getOfficialZaloUrl,
  getRoarBankConfig,
} from '../lib/vietqr';
import {
  AdminQuickCommandBar,
  AffiliateAmbassadorTab,
  MemberVipDigitalPass,
  SavedVatProfileCard,
  SavedWishlistTab,
  TasteDnaAndGameBadgesCard,
} from '../components/AccountVipModules';
import { AchievementsFramesHub } from '../components/AchievementsFramesHub';
import { PostSaleNpsWidget } from '../components/PostSaleNpsWidget';
import { BeanDepletionTracker } from '../components/BeanDepletionTracker';
import { QuickReorderLockerCard } from '../components/QuickReorderLockerCard';
import { RoarP2PTransferCard } from '../components/RoarP2PTransferCard';
import { RmaTicketCenter } from '../components/RmaTicketCenter';
import { SubscriptionSelfServicePanel } from '../components/SubscriptionSelfServicePanel';
import { MemberAvatarUploader } from '../components/MemberAvatar';
import { MemberBirthdayAutoGiftCard } from '../components/gift/RoarGiftPhase5Panels';
import { AccountGiftCardManager } from '../components/gift/AccountGiftCardManager';
import { MemberVaultTab } from '../components/account/MemberVaultTab';
import { OtpVerificationBox, type ActiveOtpChallenge } from '../components/auth/OtpVerificationBox';
import { emitInvisibleMemberActivated, executeInvisibleOnboarding } from '../lib/invisibleOnboarding';

export const AccountPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, setAuthSession, clearAuthSession, apiFetch, refreshUser, formatPrice, addToCart, setCartOpen, setPendingVoucherCode, showToast, vcbRate, settings, wishlist } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const redirectAfterAuth = () => {
    const raw = (searchParams.get('redirect') || '').trim();
    if (raw && raw.startsWith('/') && !raw.startsWith('//')) {
      navigate(raw, { replace: true });
    }
  };

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [instantJoinBusy, setInstantJoinBusy] = useState(false);

  const handleInvisibleOneClickJoin = async () => {
    setInstantJoinBusy(true);
    try {
      const refFromUrl = searchParams.get('ref') || referralCodeInput || '';
      const result = await executeInvisibleOnboarding(apiFetch, {
        referralCode: refFromUrl,
        sourceChannel: 'account_one_click',
      });
      if (!result.ok || !result.user) {
        showToast(result.error || t('Không thể kích hoạt nhanh lúc này.', 'Could not activate instant membership.'));
        return;
      }
      if (result.token) setAuthSession(result.user, result.token);
      if (result.promoCode) setPendingVoucherCode(result.promoCode);
      await refreshUser().catch(() => {});
      emitInvisibleMemberActivated(result);
      showToast(
        result.isNewMember
          ? t(
              `Chào mừng ${result.user.fullName}! Đã tạo thẻ thành viên + cộng ${result.user.points?.available ?? 50} điểm ngay lập tức.`,
              `Welcome ${result.user.fullName}! Instant member pass active with +${result.user.points?.available ?? 50} pts.`
            )
          : t('Chào mừng bạn trở lại ROAR Club!', 'Welcome back to ROAR Club!')
      );
      redirectAfterAuth();
    } finally {
      setInstantJoinBusy(false);
    }
  };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [roleIntent, setRoleIntent] = useState<'customer' | 'b2b_partner'>('customer');
  const [companyName, setCompanyName] = useState('');
  const [referralCodeInput, setReferralCodeInput] = useState('');
  const [referralPreview, setReferralPreview] = useState<{ referrerName: string; voucherCode: string } | null>(null);
  const [referralHub, setReferralHub] = useState<any>(null);
  const [mySubscriptions, setMySubscriptions] = useState<any[]>([]);
  const [newPassword, setNewPassword] = useState('');
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request');
  const [forgotOtpChallenge, setForgotOtpChallenge] = useState<ActiveOtpChallenge | null>(null);
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotOtpBusy, setForgotOtpBusy] = useState(false);
  const [forgotOtpError, setForgotOtpError] = useState('');

  // In-App OTP state for New Member Registration
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [regStep, setRegStep] = useState<'form' | 'otp'>('form');
  const [regOtpChallenge, setRegOtpChallenge] = useState<ActiveOtpChallenge | null>(null);
  const [regOtpCode, setRegOtpCode] = useState('');
  const [regOtpBusy, setRegOtpBusy] = useState(false);
  const [regOtpError, setRegOtpError] = useState('');

  const initialTab = (searchParams.get('tab') as any) || 'dashboard';
  const [tab, setTab] = useState<'dashboard' | 'recipes_games' | 'gift_cards' | 'wallet' | 'subscriptions' | 'affiliate' | 'achievements' | 'rma' | 'wishlist' | 'notifications' | 'vouchers' | 'orders' | 'rewards' | 'profile'>(
    ['dashboard', 'recipes_games', 'gift_cards', 'wallet', 'subscriptions', 'affiliate', 'achievements', 'rma', 'wishlist', 'notifications', 'vouchers', 'orders', 'rewards', 'profile'].includes(initialTab) ? initialTab : 'dashboard'
  );
  const [activeSubCount, setActiveSubCount] = useState<number>(0);
  const [savedGiftCardsCount, setSavedGiftCardsCount] = useState<number>(0);
  const [memberVaultCount, setMemberVaultCount] = useState<number>(0);
  const [notifFilter, setNotifFilter] = useState<'all' | 'unread' | 'order' | 'promo' | 'event' | 'system'>('all');
  const [confirmClearAllNotifs, setConfirmClearAllNotifs] = useState(false);
  const [notifBusy, setNotifBusy] = useState(false);
  const [subBusyId, setSubBusyId] = useState<number | null>(null);
  const [voucherCat, setVoucherCat] = useState<'all' | 'percent' | 'fixed' | 'free_shipping' | 'game' | 'member'>('all');
  const [ledgerSourceFilter, setLedgerSourceFilter] = useState<'all' | PointsLedgerSource>('all');
  const [refTreeTab, setRefTreeTab] = useState<'f1' | 'f2' | 'policy'>('f1');
  const [dash, setDash] = useState<any>(null);
  const [walletData, setWalletData] = useState<any>(null);
  const [giftDispatches, setGiftDispatches] = useState<any[]>([]);
  const [customTopup, setCustomTopup] = useState('500000');
  const [topupLoading, setTopupLoading] = useState(false);
  const [customConvertPts, setCustomConvertPts] = useState('');
  const [claimRefInput, setClaimRefInput] = useState('');
  const [claimRefBusy, setClaimRefBusy] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawBankName, setWithdrawBankName] = useState('');
  const [withdrawBankAccount, setWithdrawBankAccount] = useState('');
  const [withdrawBankHolder, setWithdrawBankHolder] = useState('');
  const [withdrawNote, setWithdrawNote] = useState('');
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [pendingTopup, setPendingTopup] = useState<{
    amountVnd: number;
    bonusPct: number;
    bonusVnd: number;
    totalCreditVnd: number;
    bonusPoints: number;
    refCode: string;
  } | null>(null);

  const openTopupQr = (amountVnd: number) => {
    const clean = Math.floor(Number(amountVnd || 0));
    if (!Number.isFinite(clean) || clean < 50000) {
      showToast(t('Số tiền nạp tối thiểu là 50.000₫', 'Minimum top-up amount is 50,000 VND'));
      return;
    }
    const bonusPct = clean >= 2000000 ? 30 : clean >= 1000000 ? 20 : clean >= 500000 ? 15 : 10;
    const bonusVnd = Math.round((clean * bonusPct) / 100);
    const totalCreditVnd = clean + bonusVnd;
    const bonusPoints = Math.floor(totalCreditVnd / 10000);
    const refCode = `ROAR-${(user?.memberCode || 'MEM').replace(/[^A-Z0-9]/gi, '').slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
    setPendingTopup({ amountVnd: clean, bonusPct, bonusVnd, totalCreditVnd, bonusPoints, refCode });
  };

  // Profile edit state
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editBirthday, setEditBirthday] = useState('');
  const [newAddressLabel, setNewAddressLabel] = useState('');
  const [newAddressLine, setNewAddressLine] = useState('');
  const [currPass, setCurrPass] = useState('');
  const [nextPass, setNextPass] = useState('');
  const [confirmNextPass, setConfirmNextPass] = useState('');
  const [changePassOtpChallenge, setChangePassOtpChallenge] = useState<ActiveOtpChallenge | null>(null);
  const [changePassOtpCode, setChangePassOtpCode] = useState('');
  const [changePassOtpBusy, setChangePassOtpBusy] = useState(false);
  const [changePassOtpError, setChangePassOtpError] = useState('');

  // 2FA TOTP Login Challenge & Security Setup
  const [requires2FA, setRequires2FA] = useState(false);
  const [totpLoginCode, setTotpLoginCode] = useState('');
  const [useBackupLogin, setUseBackupLogin] = useState(false);
  const [backupLoginCode, setBackupLoginCode] = useState('');
  const [twoFaSetup, setTwoFaSetup] = useState<{ manualKey: string; otpauthUri: string; backupCodes: string[] } | null>(null);
  const [twoFaVerifyCode, setTwoFaVerifyCode] = useState('');
  const [twoFaDisablePass, setTwoFaDisablePass] = useState('');
  const [twoFaDisableCode, setTwoFaDisableCode] = useState('');

  // Cloud Backups
  const [accountBackups, setAccountBackups] = useState<any[]>([]);
  const [backupBusy, setBackupBusy] = useState(false);

  // Biometric Passkeys (WebAuthn: Fingerprint / Face ID)
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricCreds, setBiometricCreds] = useState<
    Array<{ id: number; device_name: string; created_at: string; last_used_at: string | null }>
  >([]);
  const [biometricDeviceName, setBiometricDeviceName] = useState(() => detectDefaultDeviceLabel());

  // Universal Push Alerts (OS Push when supported + Instant In-App Live Push in ALL environments)
  const [pushPerm, setPushPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'in_app'
  );
  const [livePushEnabled, setLivePushEnabled] = useState<boolean>(() => {
    try {
      if (typeof window === 'undefined') return true;
      return window.localStorage.getItem('roar_live_push_enabled') !== '0';
    } catch {
      return true;
    }
  });
  const [pushSaving, setPushSaving] = useState(false);

  useEffect(() => {
    isBiometricSupported().then(setBiometricSupported).catch(() => setBiometricSupported(false));
  }, []);

  const loadBiometricCreds = async () => {
    if (!user) return;
    const res = await apiFetch('/api/auth/webauthn/credentials');
    if (res.ok) {
      const d = await res.json();
      setBiometricCreds(Array.isArray(d.credentials) ? d.credentials : []);
    }
  };

  const handleBiometricLogin = async () => {
    if (biometricBusy) return;
    setBiometricBusy(true);
    try {
      const res = await loginWithBiometricPasskey(apiFetch, email, lang);
      if (res.ok && res.user && res.token) {
        setAuthSession(res.user, res.token);
        showToast(
          t(
            `Đăng nhập thành công bằng ${res.biometricDevice || 'Vân tay / Khuôn mặt'}!`,
            `Signed in via ${res.biometricDevice || 'Fingerprint / Face ID'}!`
          )
        );
        redirectAfterAuth();
      } else if (res.error) {
        showToast(res.error);
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleRegisterBiometric = async () => {
    if (biometricBusy) return;
    setBiometricBusy(true);
    try {
      const res = await registerBiometricPasskey(apiFetch, biometricDeviceName, lang);
      if (res.ok) {
        showToast(
          t(
            'Đã đăng ký Vân tay / Khuôn mặt cho thiết bị này thành công!',
            'Biometric Fingerprint / Face ID passkey registered!'
          )
        );
        await loadBiometricCreds();
      } else if (res.error) {
        showToast(res.error);
      }
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleDeleteBiometric = async (credId: number) => {
    const res = await apiFetch(`/api/auth/webauthn/credentials/${credId}`, { method: 'DELETE' });
    if (res.ok) {
      setBiometricCreds((prev) => prev.filter((c) => c.id !== credId));
      showToast(t('Đã gỡ thiết bị sinh trắc học.', 'Biometric device removed.'));
    }
  };

  const handleEnableBrowserPush = async (forceDisable = false) => {
    setPushSaving(true);
    try {
      if (forceDisable) {
        setLivePushEnabled(false);
        try {
          localStorage.setItem('roar_live_push_enabled', '0');
          if (user) localStorage.setItem(`roar_live_push_enabled_${user.id}`, '0');
        } catch {
          // ignore
        }
        await apiFetch('/api/account/push-preference', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            enabled: false,
            permissionStatus: 'disabled',
            deviceLabel: detectDefaultDeviceLabel(),
          }),
        }).catch(() => {});
        showToast(t('Đã tạm tắt thông báo nổi trực tiếp.', 'Live push alerts paused.'));
        return;
      }

      // 1. Always enable universal in-app live alerts (works in iFrame, iOS Safari, Zalo/FB WebView, Desktop & Mobile)
      setLivePushEnabled(true);
      try {
        localStorage.setItem('roar_live_push_enabled', '1');
        if (user) localStorage.setItem(`roar_live_push_enabled_${user.id}`, '1');
      } catch {
        // ignore
      }

      // 2. Opportunistically upgrade to Native OS Browser Push if supported & not blocked by iframe/webview
      let nextOsPerm = 'in_app';
      const canTryNativePush =
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.isSecureContext &&
        (() => {
          try {
            return window.self === window.top;
          } catch {
            return false;
          }
        })();

      if (canTryNativePush) {
        try {
          if (Notification.permission === 'granted') {
            nextOsPerm = 'granted';
          } else if (Notification.permission !== 'denied') {
            const req = await Promise.race([
              Notification.requestPermission(),
              new Promise<string>((resolve) => window.setTimeout(() => resolve('in_app'), 2500)),
            ]);
            nextOsPerm = req === 'granted' ? 'granted' : 'in_app';
          } else {
            nextOsPerm = 'in_app';
          }
        } catch {
          nextOsPerm = 'in_app';
        }
      }
      setPushPerm(nextOsPerm);

      await apiFetch('/api/account/push-preference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: true,
          permissionStatus: nextOsPerm === 'granted' ? 'granted' : 'in_app',
          deviceLabel: detectDefaultDeviceLabel(),
        }),
      }).catch(() => {});

      // 3. Immediately fire a live confirmation banner + chime so the member sees it working right now
      window.dispatchEvent(
        new CustomEvent('roar:push-test', {
          detail: {
            title_vi:
              nextOsPerm === 'granted'
                ? 'Đã bật Thông báo đẩy (Trình duyệt + Trong ứng dụng)!'
                : 'Đã bật Thông báo trực tiếp (Hoạt động mọi thiết bị)!',
            title_en:
              nextOsPerm === 'granted'
                ? 'OS + In-App Live Push Alerts Enabled!'
                : 'Universal In-App Live Alerts Enabled!',
            message_vi:
              'Mọi thưởng Mini-Game, điểm danh, giới thiệu bạn bè F1/F2 và đơn hàng sẽ báo ngay lập tức kèm âm thanh nhẹ.',
            message_en:
              'All mini-game wins, check-ins, F1/F2 referrals, and order updates will alert you immediately.',
            category: 'loyalty',
            link_url: '/account?tab=notifications',
          },
        })
      );
    } finally {
      setPushSaving(false);
    }
  };

  const loadWallet = async () => {
    if (!user) return;
    const res = await apiFetch('/api/wallet');
    if (res.ok) {
      setWalletData(await res.json());
    }
  };

  const handleWalletTopup = async (amountVnd: number, referenceCode?: string) => {
    if (!amountVnd || amountVnd < 50000 || topupLoading) return;
    setTopupLoading(true);
    try {
      const res = await apiFetch('/api/wallet/topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountVnd, ...(referenceCode ? { referenceCode } : {}) }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        if (d.status === 'pending') {
          showToast(
            t(
              `Đã gửi yêu cầu nạp ${amountVnd.toLocaleString('vi-VN')}₫ (Mã ${d.referenceCode}). Hệ thống sẽ cộng ${Number(d.totalCreditVnd || amountVnd).toLocaleString('vi-VN')}₫ vào Ví ROAR và thông báo ngay khi công ty xác nhận nhận tiền!`,
              `Top-up request (${d.referenceCode}) submitted! Your wallet will be credited and notified as soon as ROAR confirms your bank transfer.`
            )
          );
        } else {
          showToast(
            t(
              `Nạp thành công ${amountVnd.toLocaleString('vi-VN')}₫ (+${d.bonusPct}% thưởng = ${Number(d.totalCreditVnd || amountVnd).toLocaleString('vi-VN')}₫ vào Ví & +${d.pointsDelta || 0} điểm)`,
              `Topped up ${amountVnd.toLocaleString('vi-VN')} VND (+${d.bonusPct}% bonus credited & +${d.pointsDelta || 0} pts)`
            )
          );
        }
        await Promise.all([loadWallet(), loadDashboard(), refreshUser()]);
      } else {
        showToast(d.error || t('Không thể nạp ví lúc này', 'Unable to top up wallet right now'));
      }
    } finally {
      setTopupLoading(false);
    }
  };

  const handleWalletWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.floor(Number(withdrawAmount || 0));
    if (!Number.isFinite(amt) || amt < 100000) {
      showToast(t('Số tiền rút tối thiểu là 100.000₫.', 'Minimum withdrawal is 100,000 VND.'));
      return;
    }
    if (!withdrawBankName.trim() || withdrawBankAccount.trim().length < 6 || !withdrawBankHolder.trim()) {
      showToast(t('Vui lòng nhập đầy đủ Ngân hàng, Số tài khoản và Tên chủ tài khoản.', 'Please enter bank name, account number, and account holder name.'));
      return;
    }
    setWithdrawLoading(true);
    try {
      const res = await apiFetch('/api/wallet/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountVnd: amt,
          bankName: withdrawBankName.trim(),
          bankAccountNumber: withdrawBankAccount.trim(),
          bankAccountName: withdrawBankHolder.trim(),
          note: withdrawNote.trim(),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(
          t(
            `Đã gửi yêu cầu rút ${amt.toLocaleString('vi-VN')}₫ (Mã ${d.referenceCode}). Kế toán ROAR sẽ xử lý chuyển khoản sớm nhất!`,
            `Withdrawal request (${d.referenceCode}) for ${amt.toLocaleString('en-US')} VND submitted!`
          )
        );
        setWithdrawAmount('');
        setWithdrawNote('');
        await Promise.all([loadWallet(), loadDashboard(), refreshUser()]);
      } else {
        showToast(d.error || t('Không thể gửi yêu cầu rút tiền lúc này.', 'Unable to submit withdrawal request.'));
      }
    } finally {
      setWithdrawLoading(false);
    }
  };

  const handleClaimFriendReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = claimRefInput.trim().toUpperCase();
    if (!code || code.length < 4 || claimRefBusy) return;
    setClaimRefBusy(true);
    try {
      const res = await apiFetch('/api/games/referral-boost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referralCode: code }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setClaimRefInput('');
        try {
          window.localStorage.removeItem('roar_pending_ref');
        } catch {
          // ignore
        }
        showToast(d.message || t('Kết nối mã giới thiệu thành công & đã cộng điểm thưởng!', 'Referral linked and bonus points credited!'));
        await Promise.all([loadDashboard(), refreshUser()]);
      } else {
        showToast(d.error || t('Mã giới thiệu không hợp lệ hoặc không thể áp dụng.', 'Invalid or ineligible referral code.'));
      }
    } finally {
      setClaimRefBusy(false);
    }
  };

  const [convertingPoints, setConvertingPoints] = useState(false);

  const handleConvertPointsToWallet = async (points: number) => {
    if (!points || points < 10 || convertingPoints) {
      showToast(t('Cần tối thiểu 10 điểm (1.000₫) để quy đổi vào Ví ROAR.', 'Minimum 10 points (1,000 VND) required to convert to ROAR Wallet.'));
      return;
    }
    setConvertingPoints(true);
    try {
      const res = await apiFetch('/api/wallet/convert-points', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ points }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        const converted = Number(d.convertedPoints ?? d.pointsConverted ?? points);
        showToast(
          t(
            `Đã quy đổi ${converted.toLocaleString()} điểm thành +${Number(d.creditedVnd || converted * 100).toLocaleString('vi-VN')}₫ vào Ví ROAR!`,
            `Converted ${converted.toLocaleString()} pts into +${Number(d.creditedVnd || converted * 100).toLocaleString('en-US')} VND in your ROAR Wallet!`
          )
        );
        await Promise.all([loadWallet(), loadDashboard(), refreshUser()]);
      } else {
        showToast(d.error || t('Không thể quy đổi điểm lúc này.', 'Unable to convert points right now.'));
      }
    } finally {
      setConvertingPoints(false);
    }
  };

  const loadDashboard = async () => {
    if (!user) return;
    const res = await apiFetch('/api/account/dashboard');
    if (res.ok) {
      const d = await res.json();
      setDash(d);
      setEditName(d.user.full_name || '');
      setEditPhone(d.user.phone || '');
      setEditCity(d.user.city || '');
      setEditBio(d.user.bio || '');
      setEditBirthday(d.user.birthday || '');
    }
    apiFetch('/api/account/referral')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setReferralHub(d);
      })
      .catch(() => {});
    apiFetch('/api/subscriptions')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.subscriptions)) {
          setMySubscriptions(d.subscriptions);
          setActiveSubCount(d.subscriptions.filter((s: any) => String(s.status || '').toLowerCase() === 'active').length);
        }
      })
      .catch(() => {});
    apiFetch('/api/gift/mine')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.cards)) {
          setSavedGiftCardsCount(d.cards.filter((c: any) => c.status !== 'archived').length);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    let savedRef = '';
    try {
      savedRef = window.localStorage.getItem('roar_pending_ref') || '';
    } catch {
      savedRef = '';
    }
    const refParam = searchParams.get('ref') || savedRef;
    if (refParam) {
      const cleanRef = refParam.trim().toUpperCase();
      try {
        window.localStorage.setItem('roar_pending_ref', cleanRef);
      } catch {
        // ignore
      }
      if (!user) {
        setReferralCodeInput(cleanRef);
        if (searchParams.get('ref')) setAuthMode('register');
        apiFetch(`/api/referrals/validate/${encodeURIComponent(cleanRef)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.valid) {
              setReferralPreview({ referrerName: d.referrerName, voucherCode: d.voucherCode });
            }
          })
          .catch(() => {});
      } else if (!claimRefInput) {
        setClaimRefInput(cleanRef);
      }
    }
  }, [searchParams, user, apiFetch]);

  useEffect(() => {
    const qTab = searchParams.get('tab');
    if (qTab && ['dashboard', 'recipes_games', 'gift_cards', 'wallet', 'subscriptions', 'affiliate', 'achievements', 'rma', 'wishlist', 'notifications', 'vouchers', 'orders', 'rewards', 'profile'].includes(qTab)) {
      setTab(qTab as any);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!user) {
      setMemberVaultCount(0);
      return;
    }
    Promise.all([
      apiFetch('/api/account/saved-games').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      apiFetch('/api/account/saved-recipes').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([gData, rData]) => {
      const gCnt = Array.isArray(gData?.games) ? gData.games.length : 0;
      const rCnt = Array.isArray(rData?.recipes) ? rData.recipes.length : 0;
      setMemberVaultCount(gCnt + rCnt);
    });
  }, [user?.id, apiFetch]);

  const switchTab = (next: typeof tab) => {
    setTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  const loadGiftDispatches = async () => {
    if (!user) return;
    const res = await apiFetch('/api/gift-vouchers/mine');
    if (res.ok) {
      const d = await res.json();
      setGiftDispatches(d.dispatches || []);
    }
  };

  const loadAccountBackups = async () => {
    if (!user) return;
    const res = await apiFetch('/api/account/backups');
    if (res.ok) {
      const d = await res.json();
      setAccountBackups(d.backups || []);
    }
  };

  useEffect(() => {
    if (user) {
      loadDashboard();
      loadWallet();
      loadGiftDispatches();
      loadAccountBackups();
      loadBiometricCreds();
    } else {
      setDash(null);
      setWalletData(null);
      setGiftDispatches([]);
      setAccountBackups([]);
      setBiometricCreds([]);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (tab === 'wallet') {
      loadWallet();
    } else if (tab === 'vouchers') {
      loadGiftDispatches();
      loadDashboard();
    } else if (tab === 'orders') {
      loadDashboard();
      loadGiftDispatches();
    }
  }, [tab]);

  useEffect(() => {
    if (!user) return;
    const onLiveNotif = () => {
      loadDashboard();
    };
    const onWalletOrVoucher = () => {
      loadWallet();
      loadGiftDispatches();
      loadDashboard();
    };
    window.addEventListener('roar:notifications-updated', onLiveNotif);
    window.addEventListener('roar:wallet-updated', onWalletOrVoucher);
    window.addEventListener('roar:vouchers-updated', onWalletOrVoucher);
    const interval = tab === 'notifications' ? window.setInterval(() => loadDashboard(), 12000) : null;
    return () => {
      window.removeEventListener('roar:notifications-updated', onLiveNotif);
      window.removeEventListener('roar:wallet-updated', onWalletOrVoucher);
      window.removeEventListener('roar:vouchers-updated', onWalletOrVoucher);
      if (interval !== null) window.clearInterval(interval);
    };
  }, [user, tab]);

  const markNotificationsRead = async (notificationId?: number) => {
    const res = await apiFetch('/api/account/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(notificationId ? { notificationId } : {}),
    });
    if (res.ok) {
      await loadDashboard();
      await refreshUser();
      if (!notificationId) {
        showToast(t('Đã đánh dấu đã đọc tất cả thông báo', 'Marked all notifications as read'));
      }
    }
  };

  const deleteNotifications = async (opts: { notificationId?: number; scope?: 'read' | 'all' }) => {
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      const res = opts.notificationId
        ? await apiFetch(`/api/account/notifications/${opts.notificationId}`, { method: 'DELETE' })
        : await apiFetch('/api/account/notifications/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ scope: opts.scope }),
          });
      if (res.ok) {
        setConfirmClearAllNotifs(false);
        await loadDashboard();
        await refreshUser();
        showToast(
          opts.notificationId
            ? t('Đã xóa thông báo.', 'Notification deleted.')
            : opts.scope === 'read'
            ? t('Đã xóa tất cả thông báo đã đọc.', 'Deleted all read notifications.')
            : t('Đã xóa toàn bộ thông báo.', 'Cleared all notifications.')
        );
      }
    } finally {
      setNotifBusy(false);
    }
  };

  const updateSubscriptionQuick = async (subId: number, payload: { status?: 'active' | 'paused'; action?: 'deliver_now' }) => {
    if (subBusyId !== null) return;
    setSubBusyId(subId);
    try {
      const res = await apiFetch(`/api/subscriptions/${subId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await loadDashboard();
        showToast(
          payload.action === 'deliver_now'
            ? t('Đã xác nhận rang & giao sớm kỳ này!', 'Immediate fresh roast refill scheduled!')
            : payload.status === 'paused'
            ? t('Đã tạm dừng gói giao định kỳ.', 'Subscription paused.')
            : t('Đã kích hoạt lại gói giao định kỳ!', 'Subscription resumed!')
        );
      }
    } finally {
      setSubBusyId(null);
    }
  };

  const copyVoucherCode = (code: string) => {
    navigator.clipboard?.writeText(code);
    showToast(t(`Đã sao chép mã ưu đãi ${code}`, `Copied voucher code ${code}`));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        totpCode: requires2FA && !useBackupLogin ? totpLoginCode.trim() : undefined,
        backupCode: requires2FA && useBackupLogin ? backupLoginCode.trim() : undefined,
      }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok && d.requires2FA) {
      setRequires2FA(true);
      showToast(t('Vui lòng nhập mã xác thực 2FA 6 số từ Authenticator.', 'Please enter your 6-digit Authenticator 2FA code.'));
      return;
    }
    if (res.ok && d.user) {
      setRequires2FA(false);
      setTotpLoginCode('');
      setBackupLoginCode('');
      setAuthSession(d.user, d.token);
      showToast(t('Đăng nhập thành công', 'Signed in successfully'));
      redirectAfterAuth();
    } else {
      showToast(d.error || t('Sai email hoặc mật khẩu', 'Invalid credentials'));
    }
  };

  const buildActiveOtpChallenge = (d: any): ActiveOtpChallenge => {
    const nowSec = Math.floor(Date.now() / 1000);
    const expiresAt = Number(d?.inAppOtp?.expiresAt || nowSec + Number(d?.expiresInSeconds || 300));
    const cooldown = Number(d?.resendCooldownSeconds || 30);
    return {
      challengeId: String(d.challengeId || ''),
      maskedTarget: String(d.maskedTarget || email),
      expiresAt,
      resendAvailableAt: nowSec + cooldown,
      inAppCode: d?.inAppOtp?.code ? String(d.inAppOtp.code) : undefined,
      channelLabel: d?.inAppOtp?.channel ? String(d.inAppOtp.channel) : 'ROAR App Security Inbox',
    };
  };

  const requestRegisterOtp = async () => {
    if (!fullName.trim() || !email.trim() || password.length < 8) {
      showToast(t('Vui lòng nhập đầy đủ họ tên, email và mật khẩu (tối thiểu 8 ký tự).', 'Please complete name, email, and password (min 8 chars).'));
      return;
    }
    if (password !== regConfirmPassword) {
      showToast(t('Mật khẩu xác nhận không khớp.', 'Confirmation password does not match.'));
      return;
    }
    setRegOtpBusy(true);
    setRegOtpError('');
    try {
      const res = await apiFetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purpose: 'register', email: email.trim(), phone: phone.trim() }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.challengeId) {
        const msg = d.error || t('Không thể gửi mã OTP xác minh.', 'Unable to issue verification OTP.');
        setRegOtpError(msg);
        showToast(msg);
        return;
      }
      setRegOtpChallenge(buildActiveOtpChallenge(d));
      setRegOtpCode('');
      setRegStep('otp');
      showToast(t('Đã phát hành mã OTP 6 số trên ứng dụng ROAR!', '6-digit in-app OTP issued!'));
    } finally {
      setRegOtpBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regStep === 'form') {
      await requestRegisterOtp();
      return;
    }
    if (!regOtpChallenge || regOtpCode.replace(/\D/g, '').length !== 6) {
      const msg = t('Vui lòng nhập đầy đủ mã OTP 6 chữ số.', 'Please enter the full 6-digit OTP.');
      setRegOtpError(msg);
      showToast(msg);
      return;
    }
    setRegOtpBusy(true);
    setRegOtpError('');
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password,
          fullName,
          phone,
          roleIntent,
          companyName,
          referralCode: referralCodeInput.trim() || undefined,
          otpChallengeId: regOtpChallenge.challengeId,
          otpCode: regOtpCode.replace(/\D/g, ''),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.user) {
        try {
          window.localStorage.removeItem('roar_pending_ref');
        } catch {
          // ignore
        }
        setRegStep('form');
        setRegOtpChallenge(null);
        setRegOtpCode('');
        setRegConfirmPassword('');
        setAuthSession(d.user, d.token);
        const startPts = Number(d.user?.points?.available || 100);
        showToast(
          referralCodeInput.trim()
            ? t(
                `Xác minh OTP & đăng ký thành công! Nhận ngay +${startPts} điểm & mã ROARREF50K (-50.000₫ đơn đầu).`,
                `OTP verified! Welcome with +${startPts} pts & ROARREF50K (-50,000 VND first order).`
              )
            : t('Xác minh OTP thành công! Chào mừng gia nhập ROAR Member.', 'OTP verified! Welcome to ROAR COFFEE Members!')
        );
        redirectAfterAuth();
      } else {
        const msg = d.error || t('Xác minh OTP hoặc đăng ký thất bại.', 'OTP verification or registration failed.');
        setRegOtpError(msg);
        showToast(msg);
      }
    } finally {
      setRegOtpBusy(false);
    }
  };

  const requestForgotOtp = async () => {
    if (!email.trim()) {
      showToast(t('Vui lòng nhập email đã đăng ký.', 'Please enter your registered email.'));
      return;
    }
    setForgotOtpBusy(true);
    setForgotOtpError('');
    try {
      const res = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.challengeId) {
        const msg = d.error || t('Không thể gửi mã OTP khôi phục mật khẩu.', 'Unable to issue recovery OTP.');
        setForgotOtpError(msg);
        showToast(msg);
        return;
      }
      setForgotOtpChallenge(buildActiveOtpChallenge(d));
      setForgotOtpCode('');
      setResetStep('confirm');
      showToast(t('Đã phát hành mã OTP 6 số khôi phục mật khẩu!', '6-digit recovery OTP issued!'));
    } finally {
      setForgotOtpBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetStep === 'request') {
      await requestForgotOtp();
      return;
    }
    if (!forgotOtpChallenge || forgotOtpCode.replace(/\D/g, '').length !== 6) {
      const msg = t('Vui lòng nhập đầy đủ mã OTP 6 chữ số.', 'Please enter the full 6-digit OTP.');
      setForgotOtpError(msg);
      showToast(msg);
      return;
    }
    if (newPassword.length < 8) {
      const msg = t('Mật khẩu mới phải có tối thiểu 8 ký tự.', 'New password must be at least 8 characters.');
      setForgotOtpError(msg);
      showToast(msg);
      return;
    }
    if (newPassword !== forgotConfirmPassword) {
      const msg = t('Mật khẩu xác nhận không khớp.', 'Confirmation password does not match.');
      setForgotOtpError(msg);
      showToast(msg);
      return;
    }
    setForgotOtpBusy(true);
    setForgotOtpError('');
    try {
      const res = await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          otpChallengeId: forgotOtpChallenge.challengeId,
          otpCode: forgotOtpCode.replace(/\D/g, ''),
          newPassword,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setAuthMode('login');
        setResetStep('request');
        setForgotOtpChallenge(null);
        setForgotOtpCode('');
        setNewPassword('');
        setForgotConfirmPassword('');
        showToast(t('Xác minh OTP & đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.', 'Password reset verified via OTP! Please sign in.'));
      } else {
        const msg = d.error || t('Không thể đặt lại mật khẩu.', 'Unable to reset password.');
        setForgotOtpError(msg);
        showToast(msg);
      }
    } finally {
      setForgotOtpBusy(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    clearAuthSession();
    showToast(t('Đã đăng xuất', 'Signed out'));
  };

  const handleVerifyEmail = async () => {
    const res = await apiFetch('/api/auth/verify-email', { method: 'POST' });
    if (res.ok) {
      await refreshUser();
      await loadDashboard();
      showToast(t('Đã xác thực email thành công', 'Email verified'));
    }
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/account/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName: editName, phone: editPhone, city: editCity, bio: editBio, birthday: editBirthday }),
    });
    if (res.ok) {
      await apiFetch('/api/gift/auto/check-me', { method: 'POST', body: JSON.stringify({}) }).catch(() => {});
      await refreshUser();
      await loadDashboard();
      showToast(t('Đã cập nhật hồ sơ cá nhân & ngày sinh nhật', 'Profile & birthday updated'));
    }
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddressLine.trim() || !dash) return;
    const current = dash.user.addresses || [];
    const next = [
      ...current,
      {
        id: `addr-${Date.now()}`,
        label: newAddressLabel.trim() || t('Địa chỉ mới', 'Address'),
        recipient: dash.user.full_name,
        phone: dash.user.phone,
        addressLine: newAddressLine.trim(),
        isDefault: current.length === 0,
      },
    ];
    const res = await apiFetch('/api/account/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addresses: next }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast(err.error || t('Không thể cập nhật sổ địa chỉ lúc này.', 'Unable to save shipping address.'));
      return;
    }
    setNewAddressLabel('');
    setNewAddressLine('');
    await refreshUser();
    await loadDashboard();
    showToast(t('Đã thêm địa chỉ giao hàng', 'Shipping address saved'));
  };

  const setDefaultAddress = async (id: string) => {
    if (!dash) return;
    const next = (dash.user.addresses || []).map((a: any) => ({ ...a, isDefault: a.id === id }));
    const res = await apiFetch('/api/account/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addresses: next }),
    });
    if (!res.ok) {
      showToast(t('Không thể đặt địa chỉ mặc định.', 'Unable to update default address.'));
      return;
    }
    await refreshUser();
    await loadDashboard();
    showToast(t('Đã cập nhật địa chỉ mặc định', 'Default address updated'));
  };

  const deleteAddress = async (id: string) => {
    if (!dash) return;
    const remaining = (dash.user.addresses || []).filter((a: any) => a.id !== id);
    if (remaining.length > 0 && !remaining.some((a: any) => a.isDefault)) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    const res = await apiFetch('/api/account/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ addresses: remaining }),
    });
    if (!res.ok) {
      showToast(t('Không thể xóa địa chỉ.', 'Unable to delete address.'));
      return;
    }
    await refreshUser();
    await loadDashboard();
    showToast(t('Đã xóa địa chỉ khỏi sổ giao hàng', 'Address removed'));
  };

  const requestChangePasswordOtp = async () => {
    if (!currPass || nextPass.length < 8) {
      showToast(t('Vui lòng nhập mật khẩu hiện tại và mật khẩu mới tối thiểu 8 ký tự.', 'Enter current password and new password (min 8 chars).'));
      return;
    }
    if (nextPass !== confirmNextPass) {
      showToast(t('Mật khẩu mới xác nhận không khớp.', 'New password confirmation does not match.'));
      return;
    }
    setChangePassOtpBusy(true);
    setChangePassOtpError('');
    try {
      const res = await apiFetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purpose: 'change_password', currentPassword: currPass }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.challengeId) {
        const msg = d.error || t('Không thể gửi mã OTP đổi mật khẩu.', 'Unable to issue password change OTP.');
        setChangePassOtpError(msg);
        showToast(msg);
        return;
      }
      setChangePassOtpChallenge(buildActiveOtpChallenge(d));
      setChangePassOtpCode('');
      showToast(t('Đã phát hành mã OTP 6 số xác minh đổi mật khẩu!', '6-digit OTP issued for password change!'));
    } finally {
      setChangePassOtpBusy(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changePassOtpChallenge) {
      await requestChangePasswordOtp();
      return;
    }
    if (changePassOtpCode.replace(/\D/g, '').length !== 6) {
      const msg = t('Vui lòng nhập đầy đủ mã OTP 6 chữ số.', 'Please enter the full 6-digit OTP.');
      setChangePassOtpError(msg);
      showToast(msg);
      return;
    }
    setChangePassOtpBusy(true);
    setChangePassOtpError('');
    try {
      const res = await apiFetch('/api/account/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: currPass,
          newPassword: nextPass,
          otpChallengeId: changePassOtpChallenge.challengeId,
          otpCode: changePassOtpCode.replace(/\D/g, ''),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setCurrPass('');
        setNextPass('');
        setConfirmNextPass('');
        setChangePassOtpChallenge(null);
        setChangePassOtpCode('');
        await loadDashboard();
        showToast(t('Xác minh OTP & đổi mật khẩu thành công!', 'Password changed & verified via OTP!'));
      } else {
        const msg = d.error || t('Không thể đổi mật khẩu.', 'Unable to update password.');
        setChangePassOtpError(msg);
        showToast(msg);
      }
    } finally {
      setChangePassOtpBusy(false);
    }
  };

  const requestAccountDeletion = async () => {
    await apiFetch('/api/account/request-deletion', { method: 'POST' });
    await loadDashboard();
    showToast(t('Đã ghi nhận yêu cầu xóa tài khoản', 'Account deletion request recorded'));
  };

  const reorder = async (order: any) => {
    const orderItems = Array.isArray(order?.items) ? order.items : [];
    if (orderItems.length === 0) return;

    let liveProducts: any[] = [];
    try {
      liveProducts = await fetchProductsWithFallback(new URLSearchParams());
    } catch {
      liveProducts = [];
    }

    let addedCount = 0;
    const skippedNames: string[] = [];

    for (const item of orderItems) {
      const liveProd = liveProducts.find(
        (p) => p.id === item.product_id || p.sku === item.sku || p.slug === item.product_slug
      );
      if (liveProd) {
        const matchedVar = Array.isArray(liveProd.variants)
          ? liveProd.variants.find(
              (v: any) => v.sku === item.sku || v.label === item.variant_label
            ) || liveProd.variants[0]
          : null;
        const availStock =
          typeof matchedVar?.stock === 'number' ? matchedVar.stock : Number(liveProd.inventory || 0);
        if (liveProd.status !== 'active' || (liveProd.category !== 'gift_voucher' && availStock <= 0)) {
          skippedNames.push(lang === 'vi' ? item.product_name_vi : item.product_name_en);
          continue;
        }
        const unitVnd = matchedVar?.priceVnd || liveProd.price_vnd || item.unit_price_vnd;
        const unitUsd = matchedVar?.priceUsd || liveProd.price_usd || Number((unitVnd / vcbRate).toFixed(2));
        addToCart({
          productId: liveProd.id,
          slug: liveProd.slug,
          sku: matchedVar?.sku || liveProd.sku,
          nameVi: liveProd.name_vi,
          nameEn: liveProd.name_en,
          variantLabel: matchedVar?.label || item.variant_label,
          unitPriceVnd: unitVnd,
          unitPriceUsd: unitUsd,
          baseUnitPriceVnd: unitVnd,
          baseUnitPriceUsd: unitUsd,
          category: liveProd.category,
          quantity: Math.min(Math.max(1, Number(item.quantity || 1)), availStock > 0 ? availStock : 99),
          imageKey: matchedVar?.imageKey || liveProd.image_key || item.product_image_key || 'product_robusta_house',
        });
        addedCount += 1;
      } else {
        addToCart({
          productId: item.product_id,
          slug: item.product_slug || item.sku.toLowerCase(),
          sku: item.sku,
          nameVi: item.product_name_vi,
          nameEn: item.product_name_en,
          variantLabel: item.variant_label,
          unitPriceVnd: item.unit_price_vnd,
          unitPriceUsd: Number((item.unit_price_vnd / vcbRate).toFixed(2)),
          baseUnitPriceVnd: item.unit_price_vnd,
          baseUnitPriceUsd: Number((item.unit_price_vnd / vcbRate).toFixed(2)),
          quantity: item.quantity,
          imageKey: item.product_image_key || 'product_robusta_house',
        });
        addedCount += 1;
      }
    }

    if (addedCount > 0 && skippedNames.length > 0) {
      showToast(
        t(
          `Đã thêm ${addedCount} sản phẩm còn hàng vào giỏ (bỏ qua ${skippedNames.length} món đang hết kho).`,
          `Added ${addedCount} in-stock items (skipped ${skippedNames.length} out-of-stock).`
        )
      );
      setCartOpen(true);
    } else if (addedCount > 0) {
      showToast(t(`Đã kiểm tra tồn kho và thêm lại ${addedCount} sản phẩm vào giỏ!`, `Verified stock and added ${addedCount} items back to cart!`));
      setCartOpen(true);
    } else {
      showToast(t('Các sản phẩm trong đơn này hiện đang tạm hết hàng.', 'Items from this order are currently out of stock.'));
    }
  };

  const requestOrderAction = async (orderNumber: string, action: 'cancel' | 'return') => {
    const res = await apiFetch(`/api/orders/${encodeURIComponent(orderNumber)}/request-action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      await Promise.all([loadDashboard(), loadWallet(), refreshUser()]);
      showToast(
        action === 'cancel'
          ? t('Đã hủy đơn hàng và tự động hoàn ví / hoàn điểm (nếu có).', 'Order cancelled and wallet/points refunded.')
          : t('Đã gửi yêu cầu đổi trả đơn hàng.', 'Return request submitted.')
      );
    } else {
      showToast(d.error || t('Không thể thực hiện thao tác này.', 'Action could not be completed.'));
    }
  };

  if (!user) {
    return (
      <div className="max-w-[480px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-4">
        <div className="text-center space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
            {t('THÀNH VIÊN ROAR COFFEE', 'ROAR COFFEE MEMBERS')}
          </p>
          <h1 className="text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {authMode === 'login'
              ? t('Đăng Nhập Thành Viên', 'Member Sign In')
              : authMode === 'register'
              ? t('Đăng Ký Thành Viên ROAR', 'Create Member Account')
              : t('Khôi Phục Mật Khẩu', 'Password Recovery')}
          </h1>
        </div>

        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          {/* Unified Single ROAR Member Account Notice + 1-Click Invisible Onboarding */}
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-4 space-y-3">
            <div className="flex items-start gap-2.5 text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80">
              <UserCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-[#00552B] dark:text-[#C6A667]">
                  {t('Vào Thành Viên Tức Thì — Không Cần Điền Form', 'Instant Membership — Zero Forms')}
                </p>
                <p className="leading-relaxed">
                  {t(
                    'Chỉ 1 click để mở thẻ số ROAR Club, cộng điểm thưởng, chơi 101+ Mini-Game & nhận ưu đãi ngay.',
                    '1 click activates your digital ROAR Club card, welcome points, 101+ Mini-Games & vouchers.'
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={instantJoinBusy}
                onClick={handleInvisibleOneClickJoin}
                className="flex-1 min-w-[200px] py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                <span>
                  {instantJoinBusy
                    ? t('Đang mở thẻ 1 chạm...', 'Activating 1-click pass...')
                    : t('Trở Thành Thành Viên Ngay (1 Click)', 'Become a Member Now (1 Click)')}
                </span>
              </button>
              <Link
                to={localePath('/moi-ban')}
                className="py-2.5 px-3.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/35 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00552B]/5 whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 shrink-0" />
                <span>{t('Mã QR 1 Chạm', '1-Scan QR')}</span>
              </Link>
            </div>
          </div>

          <div className="flex border-b border-[#202020]/10 dark:border-white/10 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setAuthMode('login')}
              className={`flex-1 pb-3 cursor-pointer ${authMode === 'login' ? 'text-[#00552B] dark:text-[#C6A667] border-b-2 border-[#00552B] dark:border-[#C6A667]' : 'text-[#202020]/55 dark:text-[#F1EFEA]/55'}`}
            >
              {t('Đăng nhập', 'Sign In')}
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('register')}
              className={`flex-1 pb-3 cursor-pointer ${authMode === 'register' ? 'text-[#00552B] dark:text-[#C6A667] border-b-2 border-[#00552B] dark:border-[#C6A667]' : 'text-[#202020]/55 dark:text-[#F1EFEA]/55'}`}
            >
              {t('Đăng ký mới', 'Register')}
            </button>
          </div>

          {authMode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setRequires2FA(false);
                  }}
                  className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('Mật khẩu', 'Password')}</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2"
                />
              </div>

              {requires2FA && (
                <div className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/30 dark:border-[#C6A667]/40 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      {useBackupLogin ? t('Nhập Mã Dự Phòng 2FA', 'Enter 2FA Backup Code') : t('Xác Thực Hai Lớp (2FA TOTP)', 'Two-Factor Authentication (TOTP)')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setUseBackupLogin((v) => !v)}
                      className="text-[11px] underline text-[#00552B] dark:text-[#C6A667] cursor-pointer"
                    >
                      {useBackupLogin ? t('Dùng mã 6 số', 'Use 6-digit TOTP') : t('Dùng mã dự phòng', 'Use backup code')}
                    </button>
                  </div>
                  {useBackupLogin ? (
                    <input
                      type="text"
                      required
                      value={backupLoginCode}
                      onChange={(e) => setBackupLoginCode(e.target.value.toUpperCase())}
                      placeholder="ABCD-EF12"
                      className="w-full border border-[#202020]/20 dark:border-white/20 dark:bg-[#16221C] rounded px-3 py-2 font-mono uppercase tracking-wider"
                    />
                  ) : (
                    <input
                      type="text"
                      required
                      maxLength={6}
                      inputMode="numeric"
                      value={totpLoginCode}
                      onChange={(e) => setTotpLoginCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full border border-[#202020]/20 dark:border-white/20 dark:bg-[#16221C] rounded px-3 py-2 font-mono text-center text-base tracking-[0.35em]"
                    />
                  )}
                </div>
              )}

              <button type="submit" className="w-full py-2.5 bg-[#00552B] text-white font-semibold rounded hover:bg-[#003D25] cursor-pointer">
                {requires2FA ? t('Xác nhận 2FA & Đăng nhập', 'Verify 2FA & Sign In') : t('Đăng nhập', 'Sign In')}
              </button>

              <button
                type="button"
                disabled={biometricBusy}
                onClick={handleBiometricLogin}
                className="w-full py-2.5 px-3 rounded border border-[#00552B]/35 dark:border-[#C6A667]/45 bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-[#00552B]/10 dark:hover:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-55"
              >
                <Fingerprint className="w-4 h-4 shrink-0" />
                <span>
                  {biometricBusy
                    ? t('Đang xác thực Vân tay / Khuôn mặt...', 'Verifying Biometrics...')
                    : t('Đăng nhập bằng Vân tay / Khuôn mặt (Face ID · Touch ID)', 'Sign in with Fingerprint / Face ID')}
                </span>
              </button>
              <div className="flex items-center justify-between text-xs pt-1">
                <button type="button" onClick={() => setAuthMode('forgot')} className="text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer">
                  {t('Quên mật khẩu?', 'Forgot password?')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('member@roarcoffee.vn');
                    setPassword('RoarMember!2026');
                    setRequires2FA(false);
                  }}
                  className="text-[#202020]/65 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                >
                  {t('Điền tài khoản mẫu', 'Fill demo member')}
                </button>
              </div>
            </form>
          )}

          {authMode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5 text-sm">
              {regStep === 'form' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium mb-1">{t('Loại tài khoản', 'Account Type')}</label>
                    <select value={roleIntent} onChange={(e) => setRoleIntent(e.target.value as any)} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2">
                      <option value="customer">{t('Khách hàng Thành viên (B2C)', 'Personal Member (B2C)')}</option>
                      <option value="b2b_partner">{t('Đối tác Doanh nghiệp / HORECA (B2B)', 'Business / HORECA Partner (B2B)')}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">{t('Họ và tên *', 'Full Name *')}</label>
                    <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2" />
                  </div>
                  {roleIntent === 'b2b_partner' && (
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('Tên Doanh nghiệp / Quán', 'Company Name')}</label>
                      <input type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2" />
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Email *</label>
                      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('Số điện thoại', 'Phone')}</label>
                      <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('Mật khẩu (tối thiểu 8 ký tự) *', 'Password (min 8 chars) *')}</label>
                      <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">{t('Nhập lại mật khẩu *', 'Confirm Password *')}</label>
                      <input type="password" required minLength={8} value={regConfirmPassword} onChange={(e) => setRegConfirmPassword(e.target.value)} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      {t('Mã giới thiệu từ bạn bè (tuỳ chọn — nhận ngay -50.000₫ & +80 điểm)', 'Friend Referral Code (optional — get -50,000 VND & +80 pts)')}
                    </label>
                    <input
                      type="text"
                      value={referralCodeInput}
                      onChange={(e) => setReferralCodeInput(e.target.value.toUpperCase())}
                      placeholder="ROAR-XXXXXX"
                      className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 font-mono uppercase"
                    />
                    {referralPreview && (
                      <p className="mt-1.5 text-xs text-[#00552B] dark:text-[#7CE0A8] font-medium">
                        {t(
                          `Lời mời hợp lệ từ ${referralPreview.referrerName} · Nhận ngay +80 điểm & mã ${referralPreview.voucherCode} giảm 50.000₫ đơn đầu!`,
                          `Valid invite from ${referralPreview.referrerName} · Get +80 pts & ${referralPreview.voucherCode} (-50,000 VND first order)!`
                        )}
                      </p>
                    )}
                  </div>
                  {regOtpError && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{regOtpError}</p>}
                  <button
                    type="submit"
                    disabled={regOtpBusy}
                    className="w-full py-2.5 bg-[#00552B] text-white font-semibold rounded hover:bg-[#003D25] disabled:opacity-60 cursor-pointer"
                  >
                    {regOtpBusy
                      ? t('Đang phát hành mã OTP...', 'Issuing OTP...')
                      : t('Tiếp tục · Nhận mã OTP xác minh', 'Continue · Get Verification OTP')}
                  </button>
                </>
              ) : (
                <>
                  {regOtpChallenge && (
                    <OtpVerificationBox
                      lang={lang}
                      challenge={regOtpChallenge}
                      code={regOtpCode}
                      onCodeChange={(v) => {
                        setRegOtpCode(v);
                        if (regOtpError) setRegOtpError('');
                      }}
                      onResend={requestRegisterOtp}
                      resending={regOtpBusy}
                      errorText={regOtpError}
                      titleVi="Bước 2/2 · Xác minh OTP Đăng ký Thành viên"
                      titleEn="Step 2/2 · Verify Registration OTP"
                    />
                  )}
                  <button
                    type="submit"
                    disabled={regOtpBusy || regOtpCode.replace(/\D/g, '').length !== 6}
                    className="w-full py-2.5 bg-[#00552B] text-white font-semibold rounded hover:bg-[#003D25] disabled:opacity-55 cursor-pointer"
                  >
                    {regOtpBusy
                      ? t('Đang xác minh & tạo tài khoản...', 'Verifying & creating account...')
                      : t('Xác minh OTP & Tạo tài khoản ROAR', 'Verify OTP & Create ROAR Account')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegStep('form');
                      setRegOtpError('');
                    }}
                    className="w-full py-2 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                  >
                    {t('← Quay lại chỉnh sửa thông tin đăng ký', '← Back to edit registration details')}
                  </button>
                </>
              )}
            </form>
          )}

          {authMode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium mb-1">Email</label>
                <input
                  type="email"
                  required
                  disabled={resetStep === 'confirm'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 disabled:opacity-65"
                />
              </div>
              {resetStep === 'confirm' && forgotOtpChallenge && (
                <>
                  <OtpVerificationBox
                    lang={lang}
                    challenge={forgotOtpChallenge}
                    code={forgotOtpCode}
                    onCodeChange={(v) => {
                      setForgotOtpCode(v);
                      if (forgotOtpError) setForgotOtpError('');
                    }}
                    onResend={requestForgotOtp}
                    resending={forgotOtpBusy}
                    errorText={forgotOtpError}
                    titleVi="Xác minh OTP Khôi phục Mật khẩu"
                    titleEn="Password Recovery OTP Verification"
                  />
                  <div>
                    <label className="block text-xs font-medium mb-1">{t('Mật khẩu mới (tối thiểu 8 ký tự)', 'New Password (min 8 chars)')}</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">{t('Xác nhận mật khẩu mới', 'Confirm New Password')}</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={forgotConfirmPassword}
                      onChange={(e) => setForgotConfirmPassword(e.target.value)}
                      className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2"
                    />
                  </div>
                </>
              )}
              {resetStep === 'request' && forgotOtpError && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">{forgotOtpError}</p>
              )}
              <button
                type="submit"
                disabled={forgotOtpBusy || (resetStep === 'confirm' && forgotOtpCode.replace(/\D/g, '').length !== 6)}
                className="w-full py-2.5 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded disabled:opacity-55 cursor-pointer"
              >
                {forgotOtpBusy
                  ? t('Đang xử lý...', 'Processing...')
                  : resetStep === 'request'
                    ? t('Gửi mã OTP 6 số khôi phục', 'Send 6-Digit Recovery OTP')
                    : t('Xác minh OTP & Đặt lại mật khẩu', 'Verify OTP & Reset Password')}
              </button>
              <div className="flex items-center justify-between text-xs pt-0.5">
                {resetStep === 'confirm' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setResetStep('request');
                      setForgotOtpChallenge(null);
                      setForgotOtpCode('');
                      setForgotOtpError('');
                    }}
                    className="text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                  >
                    {t('← Đổi email khác', '← Use another email')}
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setResetStep('request');
                    setForgotOtpError('');
                  }}
                  className="text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
                >
                  {t('Quay lại Đăng nhập', 'Back to Sign In')}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  const unreadCount = dash?.unreadNotifications ?? user.unreadNotifications ?? 0;
  const filteredNotifications = (dash?.notifications || []).filter((n: any) => {
    if (notifFilter === 'unread') return !n.is_read;
    if (notifFilter === 'order') return n.category === 'order';
    if (notifFilter === 'promo') return n.category === 'promo' || n.category === 'loyalty';
    if (notifFilter === 'event') return n.category === 'event';
    if (notifFilter === 'system') return n.category === 'system';
    return true;
  });

  const activeTierName = normalizeMembershipTierName(dash?.user?.tier || user.tier);
  const activeTierDisplay = getTierDisplayName(activeTierName, lang);
  const lifetimeSpendVnd = (dash?.orders || [])
    .filter((o: any) => o.order_status !== 'Cancelled')
    .reduce((sum: number, o: any) => sum + Number(o.total || 0), 0);

  const walletBalanceVnd = Number(
    walletData?.walletBalanceVnd ??
      walletData?.wallet?.balance_vnd ??
      walletData?.balanceVnd ??
      dash?.wallet?.balance_vnd ??
      user.walletBalanceVnd ??
      0
  );
  const availablePoints = Number(walletData?.points?.available ?? dash?.points?.available ?? user.points?.available ?? 0);
  const accumulatedPoints = Number(dash?.points?.available ?? user.points?.available ?? 0) + Number(dash?.points?.redeemed ?? 0);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-4 sm:space-y-5">
      {/* 1. Digital VIP Member Pass + QR + Tier Progress */}
      <MemberVipDigitalPass
        user={user}
        activeTierName={activeTierName}
        activeTierDisplay={activeTierDisplay}
        availablePoints={availablePoints}
        accumulatedPoints={accumulatedPoints}
        lifetimeSpendVnd={lifetimeSpendVnd}
        walletBalanceVnd={walletBalanceVnd}
        onVerifyEmail={handleVerifyEmail}
        onLogout={handleLogout}
        onOpenWallet={() => switchTab('wallet')}
        onOpenRewards={() => switchTab('rewards')}
      />

      {/* 2. Admin Quick Command Bar (Auto-shown only for Admin accounts) */}
      {user.role === 'admin' && <AdminQuickCommandBar adminRole={user.adminRole} />}

      {/* Navigation Tabs (Smooth horizontal snap-scroll strip on mobile, tidy wrap on desktop) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap border-b border-[#202020]/10 dark:border-white/10 pb-2.5">
        {[
          { id: 'dashboard', vi: 'Tổng quan', en: 'Dashboard' },
          { id: 'recipes_games', vi: 'Công thức & Games', en: 'Recipes & Games', badge: memberVaultCount },
          { id: 'gift_cards', vi: 'Thiệp & Quà Tặng', en: 'Gift Cards', badge: savedGiftCardsCount },
          { id: 'wallet', vi: 'Ví ROAR & Nạp tiền', en: 'ROAR Wallet' },
          { id: 'subscriptions', vi: 'Giao định kỳ', en: 'Subscriptions', badge: activeSubCount },
          { id: 'achievements', vi: 'Thành tựu & Khung', en: 'Achievements & Frames' },
          { id: 'affiliate', vi: 'Đại Sứ 8%', en: 'Ambassador 8%' },
          { id: 'wishlist', vi: 'Đã lưu', en: 'Saved', badge: wishlist.length },
          { id: 'notifications', vi: 'Thông báo', en: 'Notifications', badge: unreadCount },
          { id: 'vouchers', vi: 'Ưu đãi & Voucher', en: 'Offers & Vouchers', badge: dash?.activeVouchers?.length },
          { id: 'orders', vi: 'Đơn hàng', en: 'Orders' },
          { id: 'rma', vi: 'Hỗ trợ & Đổi trả', en: 'Support & RMA' },
          { id: 'rewards', vi: 'Điểm thưởng ROAR', en: 'ROAR Rewards' },
          { id: 'profile', vi: 'Tài khoản & Địa chỉ', en: 'Profile & Privacy' },
        ].map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => switchTab(tb.id as any)}
            className={`snap-start shrink-0 whitespace-nowrap min-h-[38px] px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              tab === tb.id
                ? 'bg-[#00552B] text-white shadow-xs'
                : 'bg-white dark:bg-[#16221C] text-[#202020]/80 dark:text-[#F1EFEA]/85 border border-[#202020]/10 dark:border-white/10'
            }`}
          >
            <span>{t(tb.vi, tb.en)}</span>
            {typeof tb.badge === 'number' && tb.badge > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono tabular-nums ${
                  tab === tb.id ? 'bg-white/20 text-white' : 'bg-[#C6A667] text-[#111111]'
                }`}
              >
                {tb.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'recipes_games' && (
        <MemberVaultTab
          onCountsChange={({ recipes, games }) => setMemberVaultCount(recipes + games)}
        />
      )}

      {tab === 'gift_cards' && (
        <AccountGiftCardManager onCountChange={setSavedGiftCardsCount} />
      )}

      {tab === 'achievements' && (
        <AchievementsFramesHub
          ordersCount={dash?.orders?.length || 0}
          pointsAvailable={availablePoints}
          walletBalanceVnd={walletBalanceVnd}
          memberName={user.fullName}
        />
      )}

      {tab === 'subscriptions' && (
        <SubscriptionSelfServicePanel onCountChange={setActiveSubCount} />
      )}

      {tab === 'rma' && (
        <RmaTicketCenter defaultOrderNumber={dash?.orders?.[0]?.order_number || ''} />
      )}

      {tab === 'wishlist' && <SavedWishlistTab />}

      {tab === 'affiliate' && (
        <AffiliateAmbassadorTab
          referralHub={referralHub}
          onWalletUpdated={() => {
            loadWallet();
            loadDashboard();
            refreshUser();
          }}
        />
      )}

      {tab === 'dashboard' && dash && (
        <div className="space-y-5 sm:space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-[#16221C] p-3.5 sm:p-5 rounded-xl border border-[#202020]/10 dark:border-white/10">
              <span className="text-[11px] sm:text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Điểm khả dụng', 'Available Points')}</span>
              <p className="text-xl sm:text-2xl font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums mt-1">{dash.points.available}</p>
            </div>
            <div className="bg-white dark:bg-[#16221C] p-3.5 sm:p-5 rounded-xl border border-[#202020]/10 dark:border-white/10">
              <span className="text-[11px] sm:text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Thông báo chưa đọc', 'Unread Alerts')}</span>
              <p className="text-xl sm:text-2xl font-bold font-mono text-[#202020] dark:text-[#F1EFEA] tabular-nums mt-1">{unreadCount}</p>
            </div>
            <div className="bg-white dark:bg-[#16221C] p-3.5 sm:p-5 rounded-xl border border-[#202020]/10 dark:border-white/10">
              <span className="text-[11px] sm:text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Voucher đang mở', 'Active Vouchers')}</span>
              <p className="text-xl sm:text-2xl font-bold font-mono text-[#202020] dark:text-[#F1EFEA] tabular-nums mt-1">{dash.activeVouchers.length}</p>
            </div>
            <div className="bg-white dark:bg-[#16221C] p-3.5 sm:p-5 rounded-xl border border-[#202020]/10 dark:border-white/10">
              <span className="text-[11px] sm:text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Tổng đơn hàng', 'Total Orders')}</span>
              <p className="text-xl sm:text-2xl font-bold font-mono text-[#202020] dark:text-[#F1EFEA] tabular-nums mt-1">{dash.orders.length}</p>
            </div>
          </div>

          <div className="rounded-xl bg-gradient-to-r from-[#002919] to-[#00552B] p-4 text-white flex flex-wrap items-center justify-between gap-3 border border-[#C6A667]/35">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-bold text-[#F3D79B]">
                {t('Mời Bạn Bằng 1 Mã QR Zalo / Messenger · Tự Động Gắn F1/F2', 'Invite Friends via 1 Zalo/Messenger QR · Auto F1/F2')}
              </p>
              <p className="text-[11px] text-white/80">
                {t('Tạo thẻ QR cá nhân, kết bạn Zalo/Messenger, tặng link ưu đãi -15% và nhận hoa hồng F1/F2 tự động.', 'Generate your personal QR invite card, connect on Zalo/Messenger, share -15% promo & earn F1/F2 rewards.')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                to={localePath('/moi-ban')}
                className="px-3.5 py-2 rounded-lg bg-[#C6A667] text-[#002919] text-xs font-bold hover:bg-[#d6ba7d] transition-colors"
              >
                {t('Mở Studio QR Mời Bạn →', 'Open QR Invite Studio →')}
              </Link>
              <Link
                to={localePath('/the-hang-xom')}
                className="px-3 py-2 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
              >
                {t('Thẻ Hàng Xóm (-12%)', 'Neighbor Pass (-12%)')}
              </Link>
            </div>
          </div>

          <LoyaltyTierProgressCard
            accumulatedPoints={Number(dash.points?.available || 0) + Number(dash.points?.redeemed || 0)}
            availablePoints={Number(dash.points?.available || 0)}
            lifetimeSpendVnd={lifetimeSpendVnd}
            currentTierName={activeTierName}
            onViewBenefits={() => switchTab('rewards')}
          />

          {/* Quick Entry to Personal Gift Card Vault */}
          <div className="rounded-xl border border-[#C6A667]/35 bg-gradient-to-r from-[#0F241A] to-[#173526] text-[#F8F5EF] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E6C987] flex items-center gap-1.5">
                <Gift className="w-3.5 h-3.5" />
                {t('KHO THIỆP SÁP & QUÀ TẶNG CỦA BẠN', 'YOUR WAX-SEAL GIFT CARD VAULT')}
              </p>
              <p className="text-sm font-bold">
                {t(
                  `Bạn đang lưu ${savedGiftCardsCount} thiệp trong tài khoản — Tạo mới, sửa bản nháp & theo dõi lượt mở ngay`,
                  `You have ${savedGiftCardsCount} saved cards — Create, edit drafts & track opens right here`
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => switchTab('gift_cards')}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-bold shrink-0 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              {t('Tạo & Quản Lý Thiệp', 'Create & Manage Cards')}
            </button>
          </div>

          {dash.orders.length > 0 && (() => {
            const latestOrder = dash.orders[0];
            const parsedTime = new Date(latestOrder.created_at).getTime();
            const daysAgo = Number.isFinite(parsedTime)
              ? Math.max(0, Math.floor((Date.now() - parsedTime) / 86400000))
              : 0;
            const firstItemName =
              latestOrder.items?.[0]
                ? lang === 'vi'
                  ? latestOrder.items[0].product_name_vi
                  : latestOrder.items[0].product_name_en
                : latestOrder.order_number;
            return (
              <div className="bg-gradient-to-r from-[#00552B]/10 via-[#C6A667]/10 to-[#00552B]/5 dark:from-[#00552B]/30 dark:via-[#C6A667]/12 dark:to-[#16221C] rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('Gợi ý Bổ sung Hạt Rang Mới', 'Smart Fresh-Roast Refill Reminder')}</span>
                  </p>
                  <p className="text-sm font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {daysAgo > 0
                      ? t(
                          `Đơn gần nhất (${firstItemName}) đã đặt từ ${daysAgo} ngày trước — đến lúc bổ sung cà phê rang mới!`,
                          `Your last order (${firstItemName}) was ${daysAgo} days ago — ready for a fresh-roast refill?`
                        )
                      : t(
                          `Đặt lại nhanh đơn ${latestOrder.order_number} (${firstItemName}) chỉ với 1 chạm.`,
                          `Instantly repeat order ${latestOrder.order_number} (${firstItemName}) in one tap.`
                        )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    reorder(latestOrder);
                    setCartOpen(true);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold shrink-0 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('Đặt lại ngay (1 chạm)', '1-Click Refill')}</span>
                </button>
              </div>
            );
          })()}

          {/* Smart Bean Depletion Tracker & 1-Tap Reorder Locker */}
          <BeanDepletionTracker recentOrders={dash.orders} />
          <QuickReorderLockerCard orders={dash.orders} />

          {/* 4. Taste DNA & ROAR Play Achievements */}
          <TasteDnaAndGameBadgesCard
            userId={user.id}
            pointsTotal={accumulatedPoints}
            ordersCount={dash.orders.length}
            referralCount={Number(referralHub?.totalF1Invited ?? referralHub?.totalInvited ?? 0)}
          />

          {dash.orders.length > 0 && (
            <PostSaleNpsWidget
              compact
              orderNumber={dash.orders[0].order_number}
              customerName={user.fullName}
              customerEmail={user.email}
            />
          )}

          {/* Referral Program & Coffee Subscriptions Hub */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Hệ Sinh Thái Giới Thiệu 2 Cấp F1 / F2 */}
            <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-widest text-[#00552B] dark:text-[#C6A667]">
                    {t('Hệ Sinh Thái Giới Thiệu 2 Cấp · F1 & F2', '2-Tier Referral Ecosystem · F1 & F2')}
                  </p>
                  <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                    {t('Hoa Hồng F1 (5%–12%) · Hoa Hồng F2 (2%–5%)', 'F1 Direct (5%–12%) · F2 Indirect (2%–5%)')}
                  </h2>
                </div>
                <Gift className="w-5 h-5 text-[#C6A667] shrink-0" />
              </div>

              {referralHub && (() => {
                const policy = referralHub.policy || ROAR_REFERRAL_POLICY_DEFAULT;
                const f1List = Array.isArray(referralHub.f1Referrals) ? referralHub.f1Referrals : (Array.isArray(referralHub.referrals) ? referralHub.referrals : []);
                const f2List = Array.isArray(referralHub.f2Referrals) ? referralHub.f2Referrals : [];
                const f2Level = referralHub.f2Level || { pct: policy.f2Brackets.basicPct, levelVi: 'Cơ bản', levelEn: 'Basic' };
                return (
                  <>
                    <div className="flex flex-wrap items-center gap-2 bg-[#F8F5EF] dark:bg-[#0E1512] p-2.5 rounded-lg border border-[#202020]/10 dark:border-white/10">
                      <span className="font-mono font-bold text-sm text-[#00552B] dark:text-[#C6A667] flex-1">
                        {referralHub.referralCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(referralHub.referralCode).catch(() => {});
                          showToast(t('Đã sao chép mã giới thiệu!', 'Referral code copied!'));
                        }}
                        className="px-2.5 py-1.5 rounded bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> {t('Chép mã', 'Copy')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const url = `${window.location.origin}${referralHub.sharePath}`;
                          navigator.clipboard?.writeText(url).catch(() => {});
                          showToast(t('Đã sao chép link mời bạn bè!', 'Referral invite link copied!'));
                        }}
                        className="px-3 py-1.5 rounded bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                      >
                        {t('Chép link mời', 'Copy Invite Link')}
                      </button>
                    </div>

                    {/* Bind friend's referral code if member didn't enter one at signup */}
                    {referralHub.referredBy ? (
                      <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-2">
                        <span>
                          {t('Đã kết nối mã mời từ:', 'Referred by:')}{' '}
                          <strong>{referralHub.referredBy.referrer_name}</strong> ({referralHub.referredBy.referral_code})
                        </span>
                        <span className="font-mono font-bold shrink-0">ROARREF50K</span>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleClaimFriendReferral}
                        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-[#F8F5EF] dark:bg-[#0E1512] p-2.5 rounded-lg border border-dashed border-[#00552B]/30 dark:border-[#C6A667]/30"
                      >
                        <input
                          type="text"
                          value={claimRefInput}
                          onChange={(e) => setClaimRefInput(e.target.value.toUpperCase())}
                          placeholder={t('Nhập mã mời của bạn bè (ROAR-... hoặc RC-MEM-...) nhận ngay +50đ', 'Enter friend referral code for +50 pts')}
                          className="flex-1 px-2.5 py-1.5 rounded bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-xs font-mono"
                        />
                        <button
                          type="submit"
                          disabled={claimRefBusy || claimRefInput.trim().length < 4}
                          className="px-3 py-1.5 rounded bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                        >
                          {claimRefBusy ? t('Đang kết nối...', 'Linking...') : t('Áp dụng mã mời', 'Apply Code')}
                        </button>
                      </form>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512]">
                        <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('F1 Trực tiếp', 'F1 Direct')}</p>
                        <p className="font-mono font-bold text-base tabular-nums text-[#00552B] dark:text-[#7CE0A8]">
                          {referralHub.totalF1Invited ?? referralHub.totalInvited ?? 0}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512]">
                        <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('F2 Gián tiếp', 'F2 Indirect')}</p>
                        <p className="font-mono font-bold text-base tabular-nums text-purple-700 dark:text-purple-300">
                          {referralHub.totalF2Invited ?? f2List.length}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512]">
                        <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Điểm HH F1+F2', 'F1+F2 Points')}</p>
                        <p className="font-mono font-bold text-base tabular-nums text-[#00552B] dark:text-[#C6A667]">
                          +{(Number(referralHub.totalCommissionPoints ?? 0)).toLocaleString('vi-VN')}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512]">
                        <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Cấp F2 hiện tại', 'F2 Rank')}</p>
                        <p className="font-mono font-bold text-sm text-amber-700 dark:text-[#FDE68A]">
                          {lang === 'vi' ? f2Level.levelVi : f2Level.levelEn} ({f2Level.pct}%)
                        </p>
                      </div>
                    </div>

                    {/* Real F1 Referral Milestone Progress Bar (1 / 3 / 5 / 10 F1) */}
                    <ReferralMilestoneBar compact />

                    {/* Sub-tabs: F1 / F2 / Policy */}
                    <div className="flex flex-wrap gap-1.5 border-b border-[#202020]/10 dark:border-white/10 pb-2">
                      {[
                        { id: 'f1' as const, label: t(`Danh sách F1 (${f1List.length})`, `F1 List (${f1List.length})`) },
                        { id: 'f2' as const, label: t(`Nhánh F2 (${f2List.length})`, `F2 Tree (${f2List.length})`) },
                        { id: 'policy' as const, label: t('Quyền lợi F1–F2 & Hoàn điểm', 'F1–F2 & Cashback Rates') },
                      ].map((rt) => (
                        <button
                          key={rt.id}
                          type="button"
                          onClick={() => setRefTreeTab(rt.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                            refTreeTab === rt.id
                              ? 'bg-[#00552B] text-white'
                              : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:border-[#00552B]'
                          }`}
                        >
                          {rt.label}
                        </button>
                      ))}
                    </div>

                    {refTreeTab === 'f1' && (
                      <div className="max-h-44 overflow-y-auto divide-y divide-[#202020]/8 dark:divide-white/8 text-xs">
                        {f1List.length === 0 ? (
                          <p className="py-3 text-[#202020]/60 dark:text-white/60">
                            {t('Chưa có thành viên F1 nào. Chia sẻ mã để nhận ngay +50 điểm mời bạn & 5%–12% điểm hoa hồng mỗi đơn!', 'No F1 referrals yet. Share your link to earn +50 pts & 5%–12% commission!')}
                          </p>
                        ) : (
                          f1List.map((r: any) => (
                            <div key={r.id} className="py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-semibold truncate">{r.referee_name}</p>
                                <p className="text-[11px] font-mono text-[#202020]/55 dark:text-white/55">
                                  {r.referee_member_code || r.referee_email} · {r.orders_count || 0} {t('đơn', 'orders')}
                                </p>
                              </div>
                              <div className="text-right font-mono shrink-0">
                                <p className="font-bold text-[#00552B] dark:text-[#C6A667]">+{r.f1_commission_points || 0} pts</p>
                                <p className="text-[10px] text-[#202020]/55 dark:text-white/55">{formatPrice(Number(r.total_spend_vnd || 0))}</p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {refTreeTab === 'f2' && (
                      <div className="max-h-44 overflow-y-auto divide-y divide-[#202020]/8 dark:divide-white/8 text-xs">
                        {f2List.length === 0 ? (
                          <p className="py-3 text-[#202020]/60 dark:text-white/60">
                            {t('Khi bạn bè F1 tiếp tục mời thêm thành viên mới (F2), bạn nhận tự động 2%–5% hoa hồng điểm từ mọi đơn hàng của F2.', 'When your F1 friends invite new members (F2), you automatically earn 2%–5% indirect points commission.')}
                          </p>
                        ) : (
                          f2List.map((r: any) => (
                            <div key={r.id} className="py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-semibold truncate">{r.referee_name}</p>
                                <p className="text-[11px] text-[#202020]/55 dark:text-white/55">
                                  {t('Qua F1:', 'Via F1:')} <span className="font-medium">{r.referrer_name}</span> · {r.orders_count || 0} {t('đơn', 'orders')}
                                </p>
                              </div>
                              <div className="text-right font-mono shrink-0">
                                <p className="font-bold text-purple-700 dark:text-purple-300">+{r.f2_commission_points || 0} pts</p>
                                <p className="text-[10px] text-[#202020]/55 dark:text-white/55">{formatPrice(Number(r.total_spend_vnd || 0))}</p>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {refTreeTab === 'policy' && (
                      <div className="space-y-2.5 text-[11px]">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1">
                            <p className="font-bold text-[#00552B] dark:text-[#C6A667]">{t('Hoa hồng F1 (Trực tiếp)', 'F1 Direct Commission')}</p>
                            <div className="flex justify-between"><span>&lt; 500k₫</span><span className="font-mono font-bold">{policy.f1Brackets.under500kPct}%</span></div>
                            <div className="flex justify-between"><span>500k – 2tr₫</span><span className="font-mono font-bold">{policy.f1Brackets.from500kTo2mPct}%</span></div>
                            <div className="flex justify-between"><span>2tr – 5tr₫</span><span className="font-mono font-bold">{policy.f1Brackets.from2mTo5mPct}%</span></div>
                            <div className="flex justify-between"><span>&gt; 5tr₫</span><span className="font-mono font-bold text-red-600 dark:text-amber-300">{policy.f1Brackets.over5mPct}%</span></div>
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1">
                            <p className="font-bold text-purple-700 dark:text-purple-300">{t('Hoa hồng F2 (Gián tiếp)', 'F2 Indirect Commission')}</p>
                            <div className="flex justify-between"><span>{t('Cơ bản', 'Basic')}</span><span className="font-mono font-bold">{policy.f2Brackets.basicPct}%</span></div>
                            <div className="flex justify-between"><span>Active ({policy.f2Brackets.activeMinF1}+ F1)</span><span className="font-mono font-bold">{policy.f2Brackets.activePct}%</span></div>
                            <div className="flex justify-between"><span>Leader ({policy.f2Brackets.leaderMinF1}+ F1)</span><span className="font-mono font-bold text-red-600 dark:text-amber-300">{policy.f2Brackets.leaderPct}%</span></div>
                            <div className="pt-1 border-t border-[#202020]/10 dark:border-white/10 flex justify-between">
                              <span>{t('Hoàn điểm hạng bạn:', 'Your cashback:')}</span>
                              <span className="font-mono font-bold text-[#00552B] dark:text-[#7CE0A8]">{referralHub.cashbackPct ?? 1}%</span>
                            </div>
                          </div>
                        </div>
                        <p className="text-[10.5px] text-[#202020]/65 dark:text-white/65 leading-relaxed">
                          {t(
                            `Nguyên tắc bền vững: Không rút tiền mặt trực tiếp · Điểm dùng đổi voucher/sản phẩm tối đa ${policy.maxPointRedeemOrderPct}% giá trị đơn · Hiệu lực ${policy.pointExpiryDays} ngày · Kiểm soát chống tự giới thiệu.`,
                            `Sustainable rules: No direct cashout · Redeem up to ${policy.maxPointRedeemOrderPct}% of order total · Valid ${policy.pointExpiryDays} days · Anti-self-referral checks active.`
                          )}
                        </p>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Thành Tích & Kỷ Lục Tương Tác ROAR (Q-Grader · GS1 Blind-Box · Bản Đồ · Mẻ Rang · Wrapped) */}
            {(() => {
              let qBest = 0;
              let qRounds = 0;
              let gs1Packs = 0;
              let mapCities = 0;
              let dropJoins = 0;
              try {
                const qRaw = JSON.parse(localStorage.getItem('roar_qgrader_stats_v1') || '{}');
                qBest = Number(qRaw?.bestScore || 0);
                qRounds = Number(qRaw?.roundsPlayed || 0);
              } catch { /* ignore */ }
              try {
                const bRaw = JSON.parse(localStorage.getItem('roar_blindbox_barcodes_v1') || '[]');
                gs1Packs = Array.isArray(bRaw) ? bRaw.length : 0;
              } catch { /* ignore */ }
              try {
                const mRaw = JSON.parse(localStorage.getItem('roar_map_user_cities_v1') || '[]');
                mapCities = Array.isArray(mRaw) ? mRaw.length : 0;
              } catch { /* ignore */ }
              try {
                const dRaw = JSON.parse(localStorage.getItem('roar_live_roast_drops_v1') || '[]');
                dropJoins = Array.isArray(dRaw) ? dRaw.length : 0;
              } catch { /* ignore */ }
              return (
                <div className="lg:col-span-12 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-mono uppercase tracking-widest text-[#00552B] dark:text-[#C6A667]">
                        {t('HỒ SƠ TƯƠNG TÁC & KỶ LỤC CẢM QUAN', 'INTERACTIVE ACHIEVEMENTS & SENSORY RECORDS')}
                      </p>
                      <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                        {t('Thành Tích & Kỷ Lục Tương Tác ROAR', 'ROAR Interactive Records & Milestones')}
                      </h2>
                    </div>
                    <Link
                      to={localePath('/roar-wrapped')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold shrink-0 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#E6CB8A]" />
                      <span>{t('Tạo Poster ROAR Wrapped 9:16 →', 'Create ROAR Wrapped 9:16 →')}</span>
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <Link
                      to={localePath('/phong-thu-nem')}
                      className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/50 dark:hover:border-[#C6A667]/50 transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#202020]/65 dark:text-white/65">
                        <span>{t('Đấu Trường Q-Grader', 'Q-Grader Arena')}</span>
                        <Award className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      </div>
                      <p className="text-xl font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {qBest > 0 ? `${qBest}%` : '—'}
                      </p>
                      <p className="text-[11px] text-[#202020]/65 dark:text-white/65">
                        {qRounds > 0
                          ? t(`${qRounds} vòng thử nếm mù`, `${qRounds} blind cupping rounds`)
                          : t('Thử đoán hương vị ngay →', 'Try blind cupping →')}
                      </p>
                    </Link>

                    <Link
                      to={localePath('/bo-suu-tap-linh-vat')}
                      className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/50 dark:hover:border-[#C6A667]/50 transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#202020]/65 dark:text-white/65">
                        <span>{t('Gói GS1 Hộp Mù', 'GS1 Blind-Box Packs')}</span>
                        <QrCode className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      </div>
                      <p className="text-xl font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {gs1Packs}
                      </p>
                      <p className="text-[11px] text-[#202020]/65 dark:text-white/65">
                        {t('Quét mã 893531280... khui thú →', 'Scan 893531280... to unbox →')}
                      </p>
                    </Link>

                    <Link
                      to={localePath('/ban-do-roar')}
                      className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/50 dark:hover:border-[#C6A667]/50 transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#202020]/65 dark:text-white/65">
                        <span>{t('Huy Hiệu Thổ Địa', 'Vietnam Map Check-in')}</span>
                        <MapPin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      </div>
                      <p className="text-xl font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {mapCities}/12
                      </p>
                      <p className="text-[11px] text-[#202020]/65 dark:text-white/65">
                        {mapCities >= 3
                          ? t('Đã mở khóa mã ROARMAP10!', 'Unlocked ROARMAP10!')
                          : t('Cắm cờ 3 tỉnh nhận -10% →', 'Pin 3 cities for -10% →')}
                      </p>
                    </Link>

                    <Link
                      to={localePath('/san-me-rang-moi')}
                      className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/50 dark:hover:border-[#C6A667]/50 transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#202020]/65 dark:text-white/65">
                        <span>{t('Suất Săn Mẻ Rang', 'Live Roast Drops')}</span>
                        <Flame className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      </div>
                      <p className="text-xl font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {dropJoins}
                      </p>
                      <p className="text-[11px] text-[#202020]/65 dark:text-white/65">
                        {t('Gom chung giảm đến 25% →', 'Group-buy up to 25% off →')}
                      </p>
                    </Link>
                  </div>
                </div>
              );
            })()}

            {/* Gói Giao Cà Phê Định Kỳ */}
            <div className="lg:col-span-6 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-widest text-[#00552B] dark:text-[#C6A667]">
                    {t('ROAR Coffee Subscription', 'ROAR Coffee Subscription')}
                  </p>
                  <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                    {t('Gói Giao Cà Phê Định Kỳ (-15% & Freeship)', 'Recurring Fresh Coffee (-15% & Free Ship)')}
                  </h2>
                </div>
                <Link
                  to={localePath('/subscriptions')}
                  className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline shrink-0"
                >
                  {t('Quản lý / Tạo mới →', 'Manage / New →')}
                </Link>
              </div>

              {mySubscriptions.length === 0 ? (
                <div className="p-4 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] space-y-3">
                  <p className="text-xs text-[#202020]/75 dark:text-white/75 leading-relaxed">
                    {t(
                      'Bạn chưa kích hoạt gói giao cà phê định kỳ. Chọn chu kỳ 14/30/45 ngày để nhận hạt rang mới trong 48h, giảm cố định đến 15% + Freeship + tặng ngay +25 điểm!',
                      'No active subscription yet. Schedule fresh coffee every 14/30/45 days for up to 15% off, Free Shipping, and +25 instant ROAR points!'
                    )}
                  </p>
                  <Link
                    to={localePath('/subscriptions')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {t('Cấu hình gói giao định kỳ', 'Configure Coffee Subscription')}
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {mySubscriptions.slice(0, 3).map((sub: any) => {
                    const isPaused = String(sub.status || '').toLowerCase() === 'paused';
                    const isBusy = subBusyId === sub.id;
                    return (
                      <div
                        key={sub.id}
                        className="p-3.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#202020] dark:text-white truncate">
                            {lang === 'vi' ? sub.product_name_vi : sub.product_name_en} ({sub.variant_label} × {sub.quantity})
                          </p>
                          <p className="text-[#202020]/65 dark:text-white/65 font-mono tabular-nums mt-0.5">
                            {sub.frequency_days}d · -{sub.discount_pct}% · {t('Kỳ tới:', 'Next:')} {sub.next_delivery_date} ·{' '}
                            <span className={isPaused ? 'text-amber-600 dark:text-amber-300 font-bold' : 'text-emerald-700 dark:text-emerald-300 font-bold'}>
                              {isPaused ? t('Tạm dừng', 'Paused') : t('Đang chạy', 'Active')}
                            </span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {!isPaused && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => updateSubscriptionQuick(sub.id, { action: 'deliver_now' })}
                              className="px-2.5 py-1.5 rounded bg-[#00552B] hover:bg-[#003D25] text-white font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {t('Giao ngay', 'Deliver Now')}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => updateSubscriptionQuick(sub.id, { status: isPaused ? 'active' : 'paused' })}
                            className="px-2.5 py-1.5 rounded border border-[#202020]/20 dark:border-white/20 text-[#202020] dark:text-[#F1EFEA] font-semibold hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer disabled:opacity-50"
                          >
                            {isPaused ? t('Tiếp tục', 'Resume') : t('Tạm dừng', 'Pause')}
                          </button>
                          <Link
                            to={localePath('/subscriptions')}
                            className="px-2.5 py-1.5 rounded border border-[#00552B]/30 text-[#00552B] dark:text-[#C6A667] font-semibold hover:bg-[#00552B]/5"
                          >
                            {t('Chi tiết', 'Edit')}
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <ReferralMilestonePanel invitedCount={Number(referralHub?.totalInvited || 0)} />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">{t('Đơn hàng gần đây', 'Recent Orders')}</h2>
                <button type="button" onClick={() => switchTab('orders')} className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer">
                  {t('Xem tất cả →', 'View All →')}
                </button>
              </div>
              {dash.orders.length === 0 ? (
                <p className="text-sm text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Bạn chưa có đơn hàng nào.', 'No orders placed yet.')}</p>
              ) : (
                dash.orders.slice(0, 3).map((o: any) => (
                  <div key={o.id} className="p-4 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] flex flex-wrap items-center justify-between gap-3 text-sm">
                    <div>
                      <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{o.order_number}</span>
                      <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">{o.created_at.slice(0, 10)} · {localizeOrderStatus(o.order_status, lang)}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold tabular-nums">{formatPrice(o.total)}</span>
                      <button
                        type="button"
                        onClick={() => reorder(o)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#00552B] text-white text-xs rounded cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" /> {t('Đặt lại', 'Reorder')}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">{t('Thông báo mới nhất', 'Recent Notifications')}</h2>
                <button type="button" onClick={() => switchTab('notifications')} className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer">
                  {t('Mở hộp thư →', 'View All →')}
                </button>
              </div>
              <div className="space-y-3">
                {(dash.notifications || []).slice(0, 3).map((n: any) => (
                  <div
                    key={n.id}
                    onClick={() => !n.is_read && markNotificationsRead(n.id)}
                    className={`p-3.5 rounded-lg border space-y-1 cursor-pointer transition-colors ${
                      n.is_read
                        ? 'border-[#202020]/10 dark:border-white/10 bg-transparent'
                        : 'border-[#C6A667]/60 bg-[#C6A667]/8 dark:bg-[#C6A667]/12'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-semibold uppercase text-[#00552B] dark:text-[#C6A667]">
                        {n.category === 'order'
                          ? t('Đơn hàng', 'Order')
                          : n.category === 'promo'
                          ? t('Khuyến mãi', 'Promo')
                          : n.category === 'loyalty'
                          ? t('Điểm thưởng', 'Loyalty')
                          : n.category === 'event'
                          ? t('Sự kiện', 'Event')
                          : t('Hệ thống', 'System')}
                      </span>
                      <span className="text-[#202020]/50 dark:text-[#F1EFEA]/50 tabular-nums">{String(n.created_at).slice(0, 10)}</span>
                    </div>
                    <p className="text-xs font-bold">{lang === 'vi' ? n.title_vi : n.title_en}</p>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-2">{lang === 'vi' ? n.message_vi : n.message_en}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <PersonalizedPicksSection compact />

          <MyTastingNotebook compact />
        </div>
      )}

      {tab === 'notifications' && dash && (
        <div className="space-y-5">
          {/* Universal Live Push Alerts Opt-in Bar (Works across Desktop, Mobile, iOS, Zalo/FB WebView & iFrame) */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] flex items-center justify-center shrink-0">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Thông báo đẩy trực tiếp (Mọi thiết bị & Trình duyệt)', 'Universal Live Push Alerts (All Devices & Browsers)')}
                </p>
                <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                  {livePushEnabled
                    ? pushPerm === 'granted'
                      ? t(
                          'Đang bật toàn diện (OS Push + Thông báo nổi trực tiếp & âm báo) cho thưởng Game, Điểm danh, F1/F2 và Đơn hàng.',
                          'Fully active (OS Push + Instant In-App Alert & Chime) for Games, Check-in, F1/F2 Referrals, and Orders.'
                        )
                      : t(
                          'Đang bật chế độ Trực tiếp đa nền tảng (hoạt động trên cả iOS Safari, Zalo/FB WebView, Mobile & Desktop) — tự động nâng cấp OS Push khi trình duyệt cho phép.',
                          'Universal Live Mode active (works on iOS Safari, Zalo/FB WebView, Mobile & Desktop) — auto-upgrades to OS Push when supported.'
                        )
                    : t(
                        'Bật ngay để nhận thông báo nổi tức thì khi trúng thưởng Mini-Game, điểm danh, bạn bè đăng ký F1/F2 hoặc cập nhật đơn hàng.',
                        'Enable now for instant live alerts on Mini-Game wins, check-ins, F1/F2 referrals, and order updates.'
                      )}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {livePushEnabled ? (
                <>
                  <button
                    type="button"
                    disabled={pushSaving}
                    onClick={() => handleEnableBrowserPush(false)}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    <span>
                      {pushPerm === 'granted'
                        ? t('Đã bật (OS + Trực tiếp) ✓', 'Active (OS + Live) ✓')
                        : t('Đã bật (Mọi thiết bị) ✓ · Thử ngay', 'Active (Universal) ✓ · Test')}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={pushSaving}
                    onClick={() => handleEnableBrowserPush(true)}
                    className="px-2.5 py-2 rounded-lg text-xs font-medium text-[#202020]/65 dark:text-[#F1EFEA]/65 hover:text-red-600 dark:hover:text-red-400 border border-[#202020]/15 dark:border-white/15 cursor-pointer"
                  >
                    {t('Tạm tắt', 'Mute')}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={pushSaving}
                  onClick={() => handleEnableBrowserPush(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors bg-[#00552B] hover:bg-[#003D25] text-white disabled:opacity-50"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span>{t('Bật Thông báo đẩy ngay', 'Enable Live Alerts')}</span>
                </button>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: 'all', label: t('Tất cả', 'All') },
                { id: 'unread', label: `${t('Chưa đọc', 'Unread')} (${unreadCount})` },
                { id: 'order', label: t('Đơn hàng', 'Orders') },
                { id: 'promo', label: t('Khuyến mãi & Điểm', 'Promos & Points') },
                { id: 'event', label: t('Sự kiện', 'Events') },
                { id: 'system', label: t('Hệ thống', 'System') },
              ].map((flt) => (
                <button
                  key={flt.id}
                  type="button"
                  onClick={() => setNotifFilter(flt.id as any)}
                  className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    notifFilter === flt.id
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75'
                  }`}
                >
                  {flt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={() => markNotificationsRead()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>{t('Đọc tất cả', 'Mark All Read')}</span>
                </button>
              )}

              {(dash.notifications || []).some((n: any) => n.is_read) && (
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={() => deleteNotifications({ scope: 'read' })}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-red-600 dark:hover:text-red-400 hover:border-red-400/50 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('Xóa đã đọc', 'Delete Read')}</span>
                </button>
              )}

              {(dash.notifications || []).length > 0 && (
                confirmClearAllNotifs ? (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      disabled={notifBusy}
                      onClick={() => deleteNotifications({ scope: 'all' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('Xác nhận xóa hết', 'Confirm Clear All')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAllNotifs(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-medium cursor-pointer"
                    >
                      {t('Hủy', 'Cancel')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={notifBusy}
                    onClick={() => setConfirmClearAllNotifs(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-400/35 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('Xóa tất cả', 'Clear All')}</span>
                  </button>
                )
              )}
            </div>
          </div>

          {filteredNotifications.length === 0 ? (
            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-8 text-center space-y-2">
              <Bell className="w-8 h-8 mx-auto text-[#202020]/25 dark:text-[#F1EFEA]/25" />
              <p className="text-sm text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {t('Không có thông báo nào trong mục này.', 'No notifications in this category.')}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredNotifications.map((n: any) => (
                <div
                  key={n.id}
                  onClick={() => !n.is_read && markNotificationsRead(n.id)}
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer ${
                    n.is_read
                      ? 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10'
                      : 'bg-[#F8F5EF] dark:bg-[#192820] border-[#C6A667] ring-1 ring-[#C6A667]/25'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold uppercase text-[#00552B] dark:text-[#C6A667]">
                        {n.category === 'order'
                          ? t('Đơn hàng', 'Order')
                          : n.category === 'promo'
                          ? t('Ưu đãi', 'Offer')
                          : n.category === 'loyalty'
                          ? t('Điểm ROAR', 'Points')
                          : n.category === 'event'
                          ? t('Sự kiện', 'Event')
                          : t('Hệ thống', 'System')}
                      </span>
                      {!n.is_read && (
                        <span className="px-1.5 py-0.5 rounded bg-[#C6A667] text-[#111111] text-[10px] font-bold">
                          {t('Mới', 'New')}
                        </span>
                      )}
                      <span className="text-[#202020]/50 dark:text-[#F1EFEA]/50 font-mono tabular-nums">{n.created_at}</span>
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {lang === 'vi' ? n.title_vi : n.title_en}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
                      {lang === 'vi' ? n.message_vi : n.message_en}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!n.is_read && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          markNotificationsRead(n.id);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium border border-[#202020]/15 dark:border-white/15 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                      >
                        {t('Đã đọc', 'Mark Read')}
                      </button>
                    )}
                    {n.link_url && (
                      <Link
                        to={localePath(n.link_url)}
                        onClick={(e) => e.stopPropagation()}
                        className="px-3 py-1.5 bg-[#00552B] text-white text-xs font-semibold rounded-lg hover:bg-[#003D25]"
                      >
                        {t('Xem chi tiết', 'View Detail')}
                      </Link>
                    )}
                    <button
                      type="button"
                      disabled={notifBusy}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteNotifications({ notificationId: n.id });
                      }}
                      title={t('Xóa thông báo này', 'Delete notification')}
                      aria-label={t('Xóa thông báo này', 'Delete notification')}
                      className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[#202020]/55 dark:text-[#F1EFEA]/55 hover:text-red-600 dark:hover:text-red-400 hover:border-red-400/50 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'vouchers' && dash && (() => {
        const allVouchers: any[] = Array.isArray(dash.activeVouchers) ? dash.activeVouchers : [];
        const classifyVoucher = (v: any) => {
          const code = String(v.code || '').toUpperCase();
          if (code.includes('-GM-') || code.includes('GAME') || String(v.title_vi || '').includes('Mini-Game')) return 'game';
          if (v.member_only === 1 || code.includes('REF') || code.includes('VIP') || code.includes('BDAY')) return 'member';
          if (v.discount_type === 'free_shipping') return 'free_shipping';
          if (v.discount_type === 'percent') return 'percent';
          return 'fixed';
        };
        const catCounts = {
          all: allVouchers.length,
          percent: allVouchers.filter((v) => v.discount_type === 'percent').length,
          fixed: allVouchers.filter((v) => v.discount_type === 'fixed').length,
          free_shipping: allVouchers.filter((v) => v.discount_type === 'free_shipping').length,
          game: allVouchers.filter((v) => classifyVoucher(v) === 'game').length,
          member: allVouchers.filter((v) => v.member_only === 1 || classifyVoucher(v) === 'member').length,
        };
        const filteredVouchers = allVouchers.filter((v) => {
          if (voucherCat === 'all') return true;
          if (voucherCat === 'percent') return v.discount_type === 'percent';
          if (voucherCat === 'fixed') return v.discount_type === 'fixed';
          if (voucherCat === 'free_shipping') return v.discount_type === 'free_shipping';
          if (voucherCat === 'game') return classifyVoucher(v) === 'game';
          if (voucherCat === 'member') return v.member_only === 1 || classifyVoucher(v) === 'member';
          return true;
        });
        const formatDiscountBadge = (v: any) => {
          if (v.discount_type === 'free_shipping') return 'FREESHIP';
          if (v.discount_type === 'percent') return `-${Number(v.discount_value || 0)}%`;
          return `-${Math.round(Number(v.discount_value || 0) / 1000)}K`;
        };
        return (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                  <Gift className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                  {t('Chương Trình Khuyến Mãi & Ví Voucher Thành Viên', 'Member Promotions & Voucher Wallet')}
                </h2>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                  {t(
                    'Phân loại nhanh theo nhóm ưu đãi · Sao chép mã và áp dụng trực tiếp khi thanh toán.',
                    'Filter vouchers by category and copy any active code to apply at checkout.'
                  )}
                </p>
              </div>
              <Link
                to={localePath('/promotions')}
                className="px-3 py-1.5 border border-[#00552B]/30 dark:border-[#C6A667]/40 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] rounded-lg whitespace-nowrap self-start sm:self-auto"
              >
                {t('Trang Ưu đãi công khai →', 'Public Offers →')}
              </Link>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#202020]/8 dark:border-white/8">
              {[
                { id: 'all' as const, label: t('Tất cả', 'All'), count: catCounts.all },
                { id: 'percent' as const, label: t('Giảm %', '% Off'), count: catCounts.percent },
                { id: 'fixed' as const, label: t('Giảm tiền', 'Fixed Off'), count: catCounts.fixed },
                { id: 'free_shipping' as const, label: t('Freeship', 'Free Ship'), count: catCounts.free_shipping },
                { id: 'member' as const, label: t('Thành viên', 'Members'), count: catCounts.member },
                { id: 'game' as const, label: t('Mini-Game', 'Mini-Game'), count: catCounts.game },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setVoucherCat(cat.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    voucherCat === cat.id
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]/40'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className={`font-mono text-[10px] ${voucherCat === cat.id ? 'text-[#C6A667]' : 'opacity-60'}`}>
                    {cat.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {filteredVouchers.length === 0 ? (
            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 text-center text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t('Không có voucher nào thuộc nhóm phân loại này.', 'No vouchers in this category.')}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
              {filteredVouchers.map((v: any) => (
                <div
                  key={v.id}
                  className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/45 transition-colors"
                >
                  <div>
                    <div className="relative h-20 bg-[#0B120E] overflow-hidden">
                      <MediaImage
                        imageKey={getPromoVoucherImage(v)}
                        alt={lang === 'vi' ? v.title_vi : v.title_en}
                        className="w-full h-full object-cover opacity-85"
                      />
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#00552B] text-[#FDE68A] font-mono text-[10px] font-bold shadow">
                        {formatDiscountBadge(v)}
                      </span>
                      <span className="absolute bottom-1 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white/90 text-[9.5px] font-mono tabular-nums">
                        {v.end_date}
                      </span>
                    </div>
                    <div className="p-2.5 space-y-1">
                      <div className="flex items-center gap-1 text-[10.5px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] truncate">
                        <Tag className="w-3 h-3 shrink-0" />
                        <span className="truncate">{v.code}</span>
                      </div>
                      <h3
                        title={lang === 'vi' ? v.title_vi : v.title_en}
                        className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-1 leading-snug"
                      >
                        {lang === 'vi' ? v.title_vi : v.title_en}
                      </h3>
                      <p className="text-[10.5px] text-[#202020]/65 dark:text-[#F1EFEA]/65 line-clamp-1 tabular-nums">
                        {v.min_order_value > 0
                          ? t(`Đơn từ ${(v.min_order_value / 1000).toLocaleString('vi-VN')}K`, `Min ${(v.min_order_value / 1000).toLocaleString()}K`)
                          : t('Mọi đơn hàng', 'Any order')}
                        {v.member_only === 1 ? ` · VIP` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 px-2.5 pb-2.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => copyVoucherCode(v.code)}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] text-[10.5px] font-semibold rounded-md hover:bg-[#00552B]/5 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" /> {t('Chép', 'Copy')}
                    </button>
                    <Link
                      to={localePath('/checkout')}
                      onClick={() => {
                        try {
                          window.sessionStorage.setItem('roar_pending_promo', v.code);
                        } catch {
                          // ignore
                        }
                      }}
                      className="flex-1 text-center py-1.5 bg-[#00552B] text-white text-[10.5px] font-semibold rounded-md hover:bg-[#003D25]"
                    >
                      {t('Dùng', 'Use')}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}

          {giftDispatches.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-[#202020]/10 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('E-Voucher Quà Tặng Đã Mua / Được Tặng', 'My Digital Gift Vouchers')}
                  </h3>
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                    {t('Sử dụng mã ROAR-GIFT-... tại bước thanh toán để trừ trực tiếp mệnh giá vào đơn hàng.', 'Apply any active ROAR-GIFT-... code at checkout.')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await Promise.all([loadGiftDispatches(), loadDashboard()]);
                      showToast(t('Đã cập nhật trạng thái E-Voucher mới nhất!', 'Refreshed E-Voucher status!'));
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#00552B]/25 dark:border-[#C6A667]/30 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{t('Cập nhật mã', 'Refresh')}</span>
                  </button>
                  <Link
                    to={localePath('/coffee/gift-vouchers')}
                    className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                  >
                    {t('Mua / Tặng thêm Voucher →', 'Buy / Gift More →')}
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {giftDispatches.map((gd) => (
                  <div
                    key={gd.id}
                    className="rounded-xl border border-[#C6A667]/40 bg-gradient-to-br from-[#0F1B15] to-[#172820] text-[#F1EFEA] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono text-[#C6A667] block">
                          {gd.purchase_mode === 'gift' ? t('Gửi tặng:', 'Gifted to:') : t('Mua cho tôi:', 'Self:')} {gd.recipient_name} ({gd.recipient_contact})
                        </span>
                        <p className="text-base font-bold text-white tabular-nums mt-0.5">
                          {formatPrice(gd.face_value_vnd)} · {t('HSD', 'Exp')}: {String(gd.expires_at).slice(0, 10)}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                          gd.status === 'active'
                            ? 'bg-[#00552B] text-white'
                            : gd.status === 'redeemed'
                              ? 'bg-white/15 text-white/75'
                              : 'bg-[#C6A667]/20 text-[#C6A667]'
                        }`}
                      >
                        {gd.status === 'active'
                          ? t('Sẵn sàng', 'Active')
                          : gd.status === 'redeemed'
                            ? t('Đã sử dụng', 'Redeemed')
                            : gd.status === 'pending_payment'
                              ? t('Chờ thanh toán', 'Pending Pay')
                              : gd.status}
                      </span>
                    </div>
                    {gd.gift_message && (
                      <p className="text-xs italic text-[#F1EFEA]/80 bg-white/5 rounded px-2.5 py-1.5">
                        “{gd.gift_message}”
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <code className="font-mono text-xs font-bold text-[#C6A667]">{gd.voucher_code}</code>
                      {gd.status === 'pending_payment' || gd.is_code_masked ? (
                        <span className="text-[11px] text-[#F1EFEA]/70">
                          {t('Đợi đối soát để cấp mã', 'Awaiting verification')}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => copyVoucherCode(gd.voucher_code)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> {t('Sao chép', 'Copy')}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        );
      })()}

      {tab === 'orders' && dash && (
        <div className="space-y-4">
          <QuickReorderLockerCard orders={dash.orders} />
          {dash.orders.length === 0 ? (
            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-10 text-center text-sm text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t('Chưa có lịch sử đơn hàng.', 'No order history found.')}
            </div>
          ) : (
            dash.orders.map((o: any) => (
              <div key={o.id} className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#202020]/10 dark:border-white/10">
                  <div>
                    <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{o.order_number}</span>
                    <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">{o.created_at} · {t('Thanh toán:', 'Payment:')} {localizePaymentStatus(o.payment_status, lang)}</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">{localizeOrderStatus(o.order_status, lang)}</span>
                    {o.tracking_code && <span className="font-mono text-[#00552B] dark:text-[#C6A667]">{o.tracking_code}</span>}
                  </div>
                </div>
                <div className="space-y-1.5 text-sm">
                  {(o.items || []).map((it: any) => (
                    <div key={it.id} className="flex justify-between">
                      <span>{lang === 'vi' ? it.product_name_vi : it.product_name_en} ({localizeVariantLabel(it.variant_label, lang)}) × {it.quantity}</span>
                      <span className="font-mono tabular-nums">{formatPrice(it.line_total_vnd)}</span>
                    </div>
                  ))}
                </div>
                {o.notes && (
                  <p className="text-xs bg-[#F8F5EF] dark:bg-[#0E1512] p-3 rounded-lg text-[#202020]/75 dark:text-[#F1EFEA]/75 whitespace-pre-line">
                    {o.notes}
                  </p>
                )}
                {Boolean(o.require_invoice) && (
                  <div className="text-xs bg-[#FFFBF2] dark:bg-[#0E1512] border border-[#C6A667]/40 p-3 rounded-lg space-y-0.5">
                    <p className="font-bold text-[#00552B] dark:text-[#C6A667]">
                      {t('Hóa đơn VAT Công ty:', 'Company VAT Invoice:')} {o.invoice_company_name}
                    </p>
                    <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
                      MST: <span className="font-mono font-semibold">{o.invoice_tax_id}</span> · {o.invoice_company_address}
                      {o.invoice_email ? ` · ${o.invoice_email}` : ''}
                    </p>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#202020]/10 dark:border-white/10">
                  <span className="font-bold tabular-nums">{t('Tổng cộng:', 'Total:')} {formatPrice(o.total)}</span>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        printOrderInvoice(
                          {
                            orderNumber: o.order_number,
                            createdAt: o.created_at,
                            customerName: o.customer_name || user.fullName,
                            customerEmail: o.customer_email || user.email,
                            customerPhone: o.customer_phone || user.phone,
                            shippingAddress: o.shipping_address,
                            paymentMethod: o.payment_method,
                            paymentStatus: localizePaymentStatus(o.payment_status, lang),
                            orderStatus: localizeOrderStatus(o.order_status, lang),
                            subtotal: o.subtotal,
                            discountAmount: o.discount_amount,
                            pointsDiscount: o.points_discount,
                            shippingFee: o.shipping_fee,
                            total: o.total,
                            items: o.items || [],
                            invoiceInfo: o.require_invoice
                              ? {
                                  required: true,
                                  companyName: o.invoice_company_name,
                                  taxId: o.invoice_tax_id,
                                  companyAddress: o.invoice_company_address,
                                  invoiceEmail: o.invoice_email,
                                }
                              : { required: false },
                          },
                          lang,
                          formatPrice,
                          settings
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] rounded hover:bg-[#00552B]/5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{t('In hóa đơn', 'Print Receipt')}</span>
                    </button>
                    <button type="button" onClick={() => reorder(o)} className="px-3 py-1.5 bg-[#00552B] text-white rounded cursor-pointer">
                      {t('Mua lại', 'Reorder')}
                    </button>
                    {(o.order_status === 'Pending' || o.order_status === 'Confirmed') && (
                      <button type="button" onClick={() => requestOrderAction(o.order_number, 'cancel')} className="px-3 py-1.5 border border-red-300 dark:border-red-500/40 text-red-700 dark:text-red-300 rounded cursor-pointer">
                        {t('Yêu cầu hủy', 'Cancel Order')}
                      </button>
                    )}
                    {o.order_status === 'Completed' && (
                      <button type="button" onClick={() => requestOrderAction(o.order_number, 'return')} className="px-3 py-1.5 border border-[#202020]/20 dark:border-white/20 rounded cursor-pointer">
                        {t('Yêu cầu trả hàng', 'Request Return')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'wallet' && (
        <div className="space-y-6">
          {/* Starbucks-Style Digital ROAR Member Wallet Card */}
          <div className="rounded-2xl bg-gradient-to-br from-[#003D25] via-[#00552B] to-[#0E1512] text-white p-6 sm:p-8 border border-[#C6A667]/40 shadow-xl relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#C6A667] font-semibold">
                  <Wallet className="w-4 h-4" />
                  <span>{t('VÍ THÀNH VIÊN ROAR REWARDS', 'ROAR REWARDS MEMBER WALLET')}</span>
                </div>
                <p className="text-3xl sm:text-4xl font-mono font-bold text-white mt-2 tabular-nums">
                  {formatPrice(walletData?.walletBalanceVnd ?? user.walletBalanceVnd ?? 0)}
                </p>
                <p className="text-xs text-[#F8F5EF]/75 mt-1">
                  {t(
                    `Điểm thưởng hiện có: ${(walletData?.points?.available ?? user.points?.available ?? 0).toLocaleString()} điểm · Hạng: ${activeTierDisplay}`,
                    `Available points: ${(walletData?.points?.available ?? user.points?.available ?? 0).toLocaleString()} pts · ${activeTierDisplay}`
                  )}
                </p>
              </div>
              <div className="sm:text-right space-y-1">
                <p className="text-xs text-[#C6A667] font-mono">{user.memberCode}</p>
                <p className="text-sm font-semibold">{user.fullName}</p>
                <div className="flex flex-wrap sm:justify-end gap-2 pt-2">
                  <Link
                    to={localePath('/checkout')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('Dùng Ví thanh toán ngay', 'Pay with Wallet')}</span>
                  </Link>
                  <Link
                    to={localePath('/the-thanh-vien')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{t('Thẻ ROAR Club & Hàng Xóm', 'ROAR Club & Neighbor Pass')}</span>
                  </Link>
                  <Link
                    to={localePath('/trang-trai-roar')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors"
                  >
                    <Award className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{t('Trang Trại ROAR', 'ROAR Farm')}</span>
                  </Link>
                </div>
              </div>
            </div>

            {/* Unified Purchasing Power Strip: ROAR Wallet + Reward Points + Ambassador Commission */}
            <div className="mt-5 pt-4 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-3 relative z-10">
              <div className="rounded-xl bg-black/25 border border-white/12 p-3">
                <p className="text-[11px] uppercase tracking-wider text-[#F8F5EF]/70 font-semibold">
                  {t('Tổng sức mua khả dụng', 'Total Purchasing Power')}
                </p>
                <p className="text-lg font-mono font-bold text-[#C6A667] mt-1 tabular-nums">
                  {formatPrice(walletBalanceVnd + availablePoints * 100)}
                </p>
                <p className="text-[11px] text-[#F8F5EF]/70 mt-0.5">
                  {t('Gồm Ví ROAR + Điểm thưởng (1đ = 100₫)', 'ROAR Wallet + Points (1 pt = 100 VND)')}
                </p>
              </div>

              <div className="rounded-xl bg-black/25 border border-white/12 p-3 flex flex-col justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#F8F5EF]/70 font-semibold">
                    {t('Điểm thưởng → Ví ROAR', 'Reward Points → Wallet')}
                  </p>
                  <p className="text-sm font-mono font-bold text-white mt-0.5 tabular-nums">
                    {availablePoints.toLocaleString()} {t('điểm', 'pts')} = {formatPrice(availablePoints * 100)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={10}
                    max={availablePoints}
                    value={customConvertPts}
                    onChange={(e) => setCustomConvertPts(e.target.value)}
                    placeholder={t(`Số điểm (tối đa ${availablePoints})`, `Points (max ${availablePoints})`)}
                    className="w-24 sm:w-28 px-2 py-1.5 rounded-lg bg-white/10 border border-white/20 text-white placeholder:text-white/45 text-[11px] font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={convertingPoints || availablePoints < 10}
                    onClick={async () => {
                      const targetPts = customConvertPts.trim()
                        ? Math.min(availablePoints, Math.floor(Number(customConvertPts)))
                        : availablePoints;
                      await handleConvertPointsToWallet(targetPts);
                      setCustomConvertPts('');
                    }}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    {convertingPoints
                      ? t('Đang đổi...', 'Converting...')
                      : customConvertPts.trim()
                        ? t('Đổi số này', 'Convert')
                        : t('Đổi toàn bộ', 'Convert All')}
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-black/25 border border-white/12 p-3 flex flex-col justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#F8F5EF]/70 font-semibold">
                    {t('Hoa hồng Đại Sứ 8%', 'Ambassador 8% Commission')}
                  </p>
                  <p className="text-[11px] text-[#F8F5EF]/80 mt-1">
                    {t(
                      'Chuyển 100% hoa hồng giới thiệu Đại Sứ thẳng vào Ví ROAR để mua sắm hoặc rút về ngân hàng.',
                      'Transfer 100% of your Ambassador 8% commission into ROAR Wallet to spend or withdraw.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => switchTab('affiliate')}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-white/12 hover:bg-white/20 text-[#F8F5EF] border border-white/15 text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  {t('Mở Ví Đại Sứ 8% →', 'Open Ambassador 8% →')}
                </button>
              </div>
            </div>
          </div>

          {/* 4 Top-up Packages (+10% to +30% Bonus) */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                {t('Nạp tiền vào Ví — Tặng thưởng ngay +10% đến +30%', 'Top Up Wallet — Instant +10% to +30% Bonus')}
              </h2>
              <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-1">
                {t(
                  'Chọn mệnh giá nạp để được cộng thêm 10% – 30% giá trị vào Ví ROAR và tích điểm thưởng mua hàng như thành viên Starbucks.',
                  'Choose a top-up pack to receive an instant +10% to +30% bonus credit plus reward points for every purchase.'
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(
                walletData?.packages || [
                  { amountVnd: 100000, bonusPct: 10, bonusVnd: 10000, totalCreditVnd: 110000, bonusPoints: 11, labelVi: 'Gói Khởi Động · +10%', labelEn: 'Starter · +10%' },
                  { amountVnd: 500000, bonusPct: 15, bonusVnd: 75000, totalCreditVnd: 575000, bonusPoints: 57, labelVi: 'Gói Thành Viên · +15%', labelEn: 'Member · +15%' },
                  { amountVnd: 1000000, bonusPct: 20, bonusVnd: 200000, totalCreditVnd: 1200000, bonusPoints: 120, labelVi: 'Gói Gold · +20%', labelEn: 'Gold · +20%' },
                  { amountVnd: 2000000, bonusPct: 30, bonusVnd: 600000, totalCreditVnd: 2600000, bonusPoints: 260, labelVi: 'Gói Reserve VIP · +30%', labelEn: 'Reserve VIP · +30%' },
                ]
              ).map((pkg: any) => (
                <div
                  key={pkg.amountVnd}
                  className="p-4 rounded-xl border border-[#00552B]/20 dark:border-[#C6A667]/30 bg-[#F8F5EF] dark:bg-[#0E1512] flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                        {lang === 'en' ? pkg.labelEn : pkg.labelVi}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#C6A667] text-[#111111] text-[10px] font-extrabold">
                        +{pkg.bonusPct}%
                      </span>
                    </div>
                    <p className="text-lg font-mono font-bold text-[#202020] dark:text-[#F1EFEA] mt-2 tabular-nums">
                      {formatPrice(pkg.amountVnd)}
                    </p>
                    <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-semibold mt-0.5">
                      {t(
                        `Nhận ${formatPrice(pkg.totalCreditVnd)} + ${pkg.bonusPoints} điểm`,
                        `Get ${formatPrice(pkg.totalCreditVnd)} + ${pkg.bonusPoints} pts`
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={topupLoading}
                    onClick={() => openTopupQr(pkg.amountVnd)}
                    className="w-full py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>{t('Quét QR nạp gói này', 'Pay via QR')}</span>
                  </button>
                </div>
              ))}
            </div>

            {/* Custom Top-up Amount */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                openTopupQr(Number(customTopup));
              }}
              className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#202020]/65 dark:text-[#F1EFEA]/65 mr-1">
                  {t('Chọn nhanh:', 'Quick pick:')}
                </span>
                {[100000, 200000, 500000, 1000000, 2000000, 5000000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCustomTopup(String(amt))}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold border transition-colors cursor-pointer tabular-nums ${
                      Number(customTopup) === amt
                        ? 'bg-[#00552B] text-white border-[#00552B]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-[#202020] dark:text-[#F1EFEA]'
                    }`}
                  >
                    {formatVndNumber(amt)}₫
                  </button>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <VndInput
                  min={50000}
                  value={customTopup}
                  onValueChange={(val) => setCustomTopup(val === null ? '' : String(val))}
                  allowEmpty
                  suffix="₫"
                  wrapperClassName="flex-1"
                  placeholder={t('Nhập số tiền nạp khác (tối thiểu 50.000₫)', 'Enter custom amount (min 50.000 VND)')}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-mono font-semibold tabular-nums"
                />
                <button
                  type="submit"
                  disabled={topupLoading}
                  className="px-5 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>{t('Tạo mã QR nạp Ví', 'Generate Top-up QR')}</span>
                </button>
              </div>
            </form>
          </div>

          {/* VietQR Top-Up Modal */}
          {pendingTopup && (
            <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
              <div className="bg-white dark:bg-[#16221C] border border-[#00552B]/25 dark:border-[#C6A667]/35 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                    <h3 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {t('Quét mã VietQR để Nạp Ví ROAR', 'Scan VietQR to Top Up ROAR Wallet')}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingTopup(null)}
                    className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {(() => {
                  const bankCfg = getRoarBankConfig(settings);
                  const qrUrl = buildDynamicVietQrUrl({
                    bankCode: bankCfg.bankCode,
                    accountNumber: bankCfg.accountNumber,
                    accountName: bankCfg.accountName,
                    amountVnd: pendingTopup.amountVnd,
                    addInfo: pendingTopup.refCode,
                  });
                  return (
                    <div className="flex flex-col items-center bg-[#F8F5EF] dark:bg-[#0E1512] rounded-xl p-4 border border-[#202020]/10 dark:border-white/10">
                      <img
                        src={qrUrl}
                        alt="VietQR Top-up"
                        className="w-52 h-52 object-contain rounded-lg bg-white p-1.5 shadow-sm"
                      />
                      <div className="mt-3 text-center text-xs space-y-1">
                        <p className="font-bold text-[#202020] dark:text-[#F1EFEA]">
                          {lang === 'vi' ? bankCfg.bankNameVi : bankCfg.bankNameEn} · STK: <span className="font-mono">{bankCfg.accountNumberFormatted}</span>
                        </p>
                        <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{bankCfg.accountName}</p>
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 font-mono text-[11px]">
                          <span>{t('Nội dung CK:', 'Ref:')} <strong>{pendingTopup.refCode}</strong></span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(pendingTopup.refCode);
                              showToast(t('Đã sao chép nội dung chuyển khoản', 'Copied transfer reference'));
                            }}
                            className="text-[#00552B] dark:text-[#C6A667] cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                <div className="rounded-xl bg-[#00552B]/8 dark:bg-[#C6A667]/10 border border-[#00552B]/20 dark:border-[#C6A667]/25 p-3 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Số tiền chuyển khoản:', 'Transfer amount:')}</span>
                    <span className="font-mono font-bold">{formatPrice(pendingTopup.amountVnd)}</span>
                  </div>
                  <div className="flex justify-between text-[#00552B] dark:text-[#C6A667]">
                    <span>{t(`Thưởng gói nạp (+${pendingTopup.bonusPct}%):`, `Bonus (+${pendingTopup.bonusPct}%):`)}</span>
                    <span className="font-mono font-bold">+{formatPrice(pendingTopup.bonusVnd)}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-[#202020]/10 dark:border-white/10 font-bold">
                    <span>{t('Tổng cộng vào Ví & Điểm:', 'Total Credited:')}</span>
                    <span className="font-mono text-[#00552B] dark:text-[#C6A667]">
                      {formatPrice(pendingTopup.totalCreditVnd)} (+{pendingTopup.bonusPoints} {t('điểm', 'pts')})
                    </span>
                  </div>
                </div>

                <a
                  href={getOfficialZaloUrl(settings)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 rounded-lg bg-[#0068FF] hover:bg-[#0055D4] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>{t('Gửi biên lai qua Zalo ROAR (0904 313 192)', 'Send Receipt via ROAR Zalo (0904 313 192)')}</span>
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingTopup(null)}
                    className="flex-1 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                  >
                    {t('Đóng', 'Cancel')}
                  </button>
                  <button
                    type="button"
                    disabled={topupLoading}
                    onClick={async () => {
                      const amt = pendingTopup.amountVnd;
                      const ref = pendingTopup.refCode;
                      await handleWalletTopup(amt, ref);
                      setPendingTopup(null);
                    }}
                    className="flex-[2] py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {topupLoading ? t('Đang xác nhận...', 'Confirming...') : t('Xác nhận đã chuyển khoản', 'Confirm Transfer & Credit Wallet')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Wallet Withdrawal to Bank Account */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Rút tiền từ Ví ROAR về Tài khoản Ngân hàng', 'Withdraw ROAR Wallet to Bank Account')}
                </h2>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                  {t(
                    'Hạn mức rút tối thiểu 100.000₫/lần. Số tiền sẽ tạm giữ an toàn cho đến khi kế toán ROAR chuyển khoản xong (nếu từ chối sẽ tự hoàn lại Ví 100%).',
                    'Min 100,000 VND per request. Funds are safely held until bank payout completes (100% auto-refunded if declined).'
                  )}
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                {t('Khả dụng:', 'Available:')} {formatPrice(walletBalanceVnd)}
              </span>
            </div>

            <form onSubmit={handleWalletWithdraw} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                  {t('Số tiền muốn rút (VNĐ)', 'Withdrawal Amount (VND)')}
                </label>
                <VndInput
                  min={100000}
                  value={withdrawAmount}
                  onValueChange={(val) => setWithdrawAmount(val === null ? '' : String(val))}
                  allowEmpty
                  suffix="₫"
                  placeholder="100.000"
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-semibold tabular-nums"
                />
                <div className="flex flex-wrap gap-1 mt-1">
                  {[100000, 500000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setWithdrawAmount(String(preset))}
                      className="px-1.5 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-[10px] font-mono cursor-pointer"
                    >
                      {formatVndNumber(preset)}₫
                    </button>
                  ))}
                  {walletBalanceVnd >= 100000 && (
                    <button
                      type="button"
                      onClick={() => setWithdrawAmount(String(walletBalanceVnd))}
                      className="px-1.5 py-0.5 rounded bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667] text-[10px] font-semibold cursor-pointer"
                    >
                      {t('Tất cả', 'All')}
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                  {t('Ngân hàng nhận', 'Bank Name')}
                </label>
                <input
                  type="text"
                  required
                  value={withdrawBankName}
                  onChange={(e) => setWithdrawBankName(e.target.value)}
                  placeholder="Vietcombank / Techcombank / MB..."
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                  {t('Số tài khoản', 'Account Number')}
                </label>
                <input
                  type="text"
                  required
                  value={withdrawBankAccount}
                  onChange={(e) => setWithdrawBankAccount(e.target.value)}
                  placeholder="0123456789"
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 mb-1">
                  {t('Tên chủ tài khoản', 'Account Holder')}
                </label>
                <input
                  type="text"
                  required
                  value={withdrawBankHolder}
                  onChange={(e) => setWithdrawBankHolder(e.target.value.toUpperCase())}
                  placeholder="NGUYEN VAN A"
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] uppercase"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <input
                  type="text"
                  value={withdrawNote}
                  onChange={(e) => setWithdrawNote(e.target.value)}
                  placeholder={t('Ghi chú thêm cho kế toán (tùy chọn)', 'Optional note for payout team')}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
                />
              </div>
              <div>
                <button
                  type="submit"
                  disabled={withdrawLoading || walletBalanceVnd < 100000}
                  className="w-full py-2 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-bold cursor-pointer disabled:opacity-45"
                >
                  {withdrawLoading ? t('Đang gửi...', 'Submitting...') : t('Gửi yêu cầu rút tiền', 'Submit Withdrawal')}
                </button>
              </div>
            </form>
          </div>

          {/* Pending & Recent Top-Up / Withdrawal Requests */}
          {((walletData?.topupRequests?.length || 0) > 0 || (walletData?.withdrawRequests?.length || 0) > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {Array.isArray(walletData?.topupRequests) && walletData.topupRequests.length > 0 && (
                <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    {t('Yêu cầu Nạp Ví của bạn', 'Your Top-Up Requests')}
                  </h3>
                  <div className="divide-y divide-[#202020]/10 dark:divide-white/10 text-xs max-h-56 overflow-y-auto">
                    {walletData.topupRequests.map((r: any) => (
                      <div key={r.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono font-bold truncate">{r.reference_code}</p>
                          <p className="text-[11px] text-[#202020]/60 dark:text-white/60">
                            {formatPrice(Number(r.amount_vnd || 0))} → +{formatPrice(Number(r.total_credit_vnd || 0))} (+{r.bonus_pct}%)
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            r.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : r.status === 'approved'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {r.status === 'pending' ? t('Chờ duyệt', 'Pending') : r.status === 'approved' ? t('Đã cộng ví', 'Approved') : t('Từ chối', 'Rejected')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(walletData?.withdrawRequests) && walletData.withdrawRequests.length > 0 && (
                <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                    {t('Yêu cầu Rút Ví của bạn', 'Your Withdrawal Requests')}
                  </h3>
                  <div className="divide-y divide-[#202020]/10 dark:divide-white/10 text-xs max-h-56 overflow-y-auto">
                    {walletData.withdrawRequests.map((w: any) => (
                      <div key={w.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono font-bold truncate">
                            {w.reference_code} · {formatPrice(Number(w.amount_vnd || 0))}
                          </p>
                          <p className="text-[11px] text-[#202020]/60 dark:text-white/60 truncate">
                            {w.bank_name} · {w.bank_account_number} ({w.bank_account_name})
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            w.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : w.status === 'approved'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {w.status === 'pending' ? t('Đang xử lý', 'Pending') : w.status === 'approved' ? t('Đã chuyển', 'Paid') : t('Đã hoàn Ví', 'Refunded')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Wallet Transaction History */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-3">
            <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Lịch sử giao dịch Ví ROAR', 'ROAR Wallet Transaction History')}
            </h3>
            {!walletData?.transactions?.length ? (
              <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {t('Chưa có giao dịch nào. Nạp gói đầu tiên để nhận ngay +10% đến +30% thưởng nhé!', 'No transactions yet. Top up your first pack for +10% to +30% bonus!')}
              </p>
            ) : (
              <div className="divide-y divide-[#202020]/10 dark:divide-white/10">
                {walletData.transactions.map((tx: any) => {
                  const txType = tx.tx_type || tx.type || 'topup';
                  const amtVnd = Number(tx.amount_vnd ?? tx.amount ?? 0);
                  const bonusVnd = Number(tx.bonus_vnd ?? tx.bonus_amount ?? 0);
                  const isSpend = txType === 'spend';
                  return (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold text-[#202020] dark:text-[#F1EFEA]">{tx.note}</p>
                        <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 font-mono">
                          {tx.reference_code || `#${tx.id}`} · {tx.created_at}
                        </p>
                      </div>
                      <div className="text-right font-mono shrink-0">
                        <p className={`font-bold ${isSpend ? 'text-rose-600 dark:text-rose-400' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                          {isSpend
                            ? `-${formatPrice(Math.abs(amtVnd))}`
                            : `+${formatPrice(Math.abs(amtVnd) + Math.max(0, bonusVnd))}`}
                        </p>
                        {Number(tx.points_delta || 0) > 0 && (
                          <p className="text-[10px] text-[#C6A667]">+{tx.points_delta} {t('điểm', 'pts')}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'rewards' && dash && (
        <div className="space-y-8">
          <DailyCheckinGame
            onRewardClaimed={() => {
              void Promise.all([loadDashboard(), loadWallet(), refreshUser()]);
            }}
          />

          <RoarDailyQuestPassport />

          <RoarMembershipCharterSection compact showCtaLinks />

          <RoarP2PTransferCard
            onTransferred={() => {
              void Promise.all([loadDashboard(), loadWallet(), refreshUser()]);
            }}
          />

          {/* Mini-Game Arena CTA & Won Gifts / Vouchers */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2 text-[#202020] dark:text-[#F1EFEA]">
                  <Gamepad2 className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Quà tặng & Mã thưởng Mini-Game ROAR', 'ROAR Mini-Game Gifts & Rewards')}</span>
                </h2>
                <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
                  {t(
                    'Chơi Vòng Quay, Gu Cà Phê, Lật Thẻ, Thu Hoạch Cao Nguyên và Rương Bí Ẩn để trúng điểm, voucher và sản phẩm cà phê.',
                    'Play Lucky Wheel, Quiz, Memory, Highland Harvest & Mystery Box for points, vouchers, and coffee gifts.'
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={localePath('/doi-diem-flash')}
                  className="px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#B89452] text-[#141A16] text-xs font-bold whitespace-nowrap"
                >
                  {t('Gian Hàng Đổi Điểm Flash →', 'Points Flash Store →')}
                </Link>
                <Link
                  to={localePath('/play')}
                  className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
                >
                  {t('Vào Đấu Trường ROAR Play →', 'Open ROAR Play Arena →')}
                </Link>
              </div>
            </div>

            {Array.isArray(dash.gameClaims) && dash.gameClaims.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dash.gameClaims.map((cl: any) => {
                  const isGift = cl.reward_type === 'product_gift';
                  const canRedeemAtCheckout =
                    cl.status === 'active' &&
                    (isGift || cl.reward_type === 'voucher_percent' || cl.reward_type === 'voucher_fixed' || cl.reward_type === 'free_shipping');
                  return (
                    <div
                      key={cl.id}
                      className="rounded-lg border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512] p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                            {lang === 'vi' ? cl.reward_label_vi : cl.reward_label_en}
                          </p>
                          {isGift && (cl.gift_product_name_vi || cl.gift_product_name_en) && (
                            <p className="text-xs text-[#00552B] dark:text-[#C6A667] font-medium mt-0.5 flex items-center gap-1">
                              <Gift className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {lang === 'vi' ? cl.gift_product_name_vi : cl.gift_product_name_en}
                                {cl.gift_product_variant ? ` (${cl.gift_product_variant})` : ''}
                              </span>
                            </p>
                          )}
                          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-1">
                            {t('Trạng thái:', 'Status:')}{' '}
                            <strong className="uppercase">{cl.status}</strong>
                            {cl.expires_at ? ` · HSD: ${String(cl.expires_at).slice(0, 10)}` : ''}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#00552B] dark:text-[#C6A667] bg-white dark:bg-[#16221C] px-2 py-1 rounded border border-[#00552B]/20 shrink-0">
                          {cl.claim_code}
                        </span>
                      </div>
                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-[#202020]/8 dark:border-white/8">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(cl.claim_code);
                            showToast(t(`Đã sao chép mã ${cl.claim_code}`, `Copied ${cl.claim_code}`));
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#202020]/15 dark:border-white/15 text-[11px] font-medium hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{t('Sao chép', 'Copy')}</span>
                        </button>
                        {canRedeemAtCheckout && (
                          <Link
                            to={localePath('/checkout')}
                            onClick={() => {
                              try {
                                window.sessionStorage.setItem('roar_pending_promo', cl.claim_code);
                              } catch {
                                // ignore
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#00552B] text-white text-[11px] font-semibold hover:bg-[#003D25]"
                          >
                            <span>{t('Dùng khi Thanh toán', 'Use at Checkout')}</span>
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {t('Bạn chưa có phần thưởng mini-game nào. Hãy thử vận may ngay tại ROAR Play!', 'No mini-game rewards claimed yet. Visit ROAR Play to spin and win!')}
              </p>
            )}
          </div>

          <MembershipTierVisualizer
            currentTierName={activeTierName}
            lifetimeSpendVnd={lifetimeSpendVnd}
            lifetimePoints={Number(dash.points?.available || 0) + Number(dash.points?.redeemed || 0)}
          />
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold flex items-center gap-2"><Award className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" /> {t('ĐIỂM THƯỞNG ROAR', 'ROAR REWARDS')}</h2>
              <span className="text-xs text-[#00552B] dark:text-[#C6A667]">{dash.loyaltySettings?.policy_status === 'proposed_configurable' ? t('Chính sách tham chiếu (có thể cấu hình)', 'Proposed configurable policy') : dash.loyaltySettings?.policy_status}</span>
            </div>
            <p className="text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t(
                `Quy tắc tham chiếu có thể cấu hình: ${dash.loyaltySettings?.points_per_10k_vnd} điểm / 10.000đ chi tiêu hợp lệ · 1 điểm = ${dash.loyaltySettings?.vnd_per_point}đ khi quy đổi. Điểm được cộng chính thức khi đơn hàng hoàn tất.`,
                `Configurable proposed rules: ${dash.loyaltySettings?.points_per_10k_vnd} pt per 10,000 VND net purchase · 1 pt = ${dash.loyaltySettings?.vnd_per_point} VND redemption value. Points settle upon order completion.`
              )}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              {dash.tiers.map((tr: any) => {
                const isCurrent = normalizeMembershipTierName(tr.name) === activeTierName;
                const minSpend = Number(tr.min_spend_vnd || 0);
                const minPts = Math.round(minSpend / 10000);
                return (
                  <div key={tr.id || tr.name} className={`p-4 rounded-lg border ${isCurrent ? 'border-[#00552B] dark:border-[#C6A667] bg-[#00552B]/5 dark:bg-[#00552B]/25' : 'border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512]'}`}>
                    <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">{getTierDisplayName(tr.name, lang)}</p>
                    <p className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] mt-0.5">
                      {tr.point_multiplier}x {t('Điểm', 'Points')} · {minSpend > 0 ? `${minSpend.toLocaleString('vi-VN')}₫ (${minPts.toLocaleString('vi-VN')} ${t('điểm', 'pts')})` : t('Từ 0₫', 'From 0 VND')}
                    </p>
                    <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-2">{lang === 'vi' ? tr.benefits_vi : tr.benefits_en}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {(() => {
            const allLedger: any[] = Array.isArray(dash.ledger) ? dash.ledger : [];
            const filteredLedger =
              ledgerSourceFilter === 'all'
                ? allLedger
                : allLedger.filter((row: any) => row.source === ledgerSourceFilter);
            const totalIn = allLedger.filter((r) => Number(r.points) > 0).reduce((s, r) => s + Number(r.points || 0), 0);
            const totalOut = allLedger.filter((r) => Number(r.points) < 0).reduce((s, r) => s + Math.abs(Number(r.points || 0)), 0);
            const refPts = allLedger
              .filter((r) => r.source === 'referral_f1' || r.source === 'referral_f2' || r.source === 'referral_signup')
              .reduce((s, r) => s + Number(r.points || 0), 0);
            const gamePts = allLedger
              .filter((r) => r.source === 'game_reward' || r.source === 'daily_checkin')
              .reduce((s, r) => s + Number(r.points || 0), 0);
            const filterChips: Array<{ id: 'all' | PointsLedgerSource; label: string }> = [
              { id: 'all', label: t('Tất cả nguồn', 'All Sources') },
              { id: 'order_cashback', label: t('Mua hàng', 'Orders') },
              { id: 'referral_f1', label: t('Hoa hồng F1', 'F1 Direct') },
              { id: 'referral_f2', label: t('Hoa hồng F2', 'F2 Indirect') },
              { id: 'referral_signup', label: t('Mời bạn', 'Ref Signup') },
              { id: 'game_reward', label: t('Mini-Game', 'Games') },
              { id: 'daily_checkin', label: t('Điểm danh', 'Check-In') },
              { id: 'wallet_topup', label: t('Nạp Ví', 'Wallet') },
              { id: 'redeem_order', label: t('Đổi điểm', 'Redeemed') },
              { id: 'admin_adjust', label: 'Admin' },
            ];
            return (
              <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {t('Lịch sử nạp điểm & tích điểm từ mọi nguồn', 'Unified Points Ledger (All Sources)')}
                    </h3>
                    <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      {t('Ghi nhận minh bạch từ mua hàng, hoa hồng F1/F2, mời bạn, mini-game, điểm danh, nạp ví & quy đổi.', 'Transparent tracking across orders, F1/F2 commissions, referrals, mini-games, check-in, wallet top-up & redemptions.')}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#00552B] dark:text-[#C6A667] font-bold">
                    {filteredLedger.length} {t('giao dịch', 'entries')}
                  </span>
                </div>

                {/* Source Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Tổng điểm tích lũy', 'Total Earned')}</p>
                    <p className="font-mono font-bold text-sm text-[#00552B] dark:text-[#7CE0A8]">+{totalIn.toLocaleString('vi-VN')}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Hoa hồng F1/F2', 'F1/F2 Referrals')}</p>
                    <p className="font-mono font-bold text-sm text-amber-700 dark:text-[#FDE68A]">+{refPts.toLocaleString('vi-VN')}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Game & Điểm danh', 'Games & Check-in')}</p>
                    <p className="font-mono font-bold text-sm text-teal-700 dark:text-teal-300">+{gamePts.toLocaleString('vi-VN')}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <p className="text-[11px] text-[#202020]/60 dark:text-white/60">{t('Đã quy đổi / chi', 'Redeemed / Spent')}</p>
                    <p className="font-mono font-bold text-sm text-rose-600 dark:text-rose-400">-{totalOut.toLocaleString('vi-VN')}</p>
                  </div>
                </div>

                {/* Filter Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {filterChips.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setLedgerSourceFilter(chip.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        ledgerSourceFilter === chip.id
                          ? 'bg-[#00552B] text-white'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:border-[#00552B]/40'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                {filteredLedger.length === 0 ? (
                  <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 py-3">
                    {t('Chưa có giao dịch điểm thuộc nguồn này.', 'No points transactions for this source yet.')}
                  </p>
                ) : (
                  <div className="divide-y divide-[#202020]/8 dark:divide-white/10 text-sm">
                    {filteredLedger.map((row: any) => {
                      const srcMeta = row.source && POINTS_SOURCE_LABELS[row.source as PointsLedgerSource];
                      return (
                        <div key={row.id} className="py-3 flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {srcMeta && (
                                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${srcMeta.badgeClass}`}>
                                  {lang === 'vi' ? srcMeta.shortVi : srcMeta.shortEn}
                                </span>
                              )}
                              <p className="font-medium text-xs sm:text-sm text-[#202020] dark:text-[#F1EFEA]">
                                {lang === 'vi' ? row.description_vi : row.description_en}
                              </p>
                            </div>
                            <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 font-mono">
                              {row.created_at}
                              {row.order_number ? ` · #${row.order_number}` : ''}
                              {row.related_member_name ? ` · ${row.related_member_name}` : ''}
                              {row.expires_at ? ` · HSD: ${String(row.expires_at).slice(0, 10)}` : ''}
                              {!srcMeta ? ` · ${localizeLedgerEntry(row.entry_type, lang)}` : ''}
                            </p>
                          </div>
                          <div className="text-right shrink-0 font-mono">
                            <span className={`font-bold tabular-nums text-sm ${row.points >= 0 ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-red-500'}`}>
                              {row.points > 0 ? `+${row.points}` : row.points}
                            </span>
                            {Number(row.vnd_equivalent || 0) > 0 && (
                              <p className="text-[10px] text-[#202020]/50 dark:text-white/50">
                                ≈ {formatPrice(Number(row.vnd_equivalent))}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {tab === 'profile' && dash && (
        <div className="space-y-6">
          <MemberBirthdayAutoGiftCard />
          <MemberAvatarUploader onUpdated={() => loadDashboard()} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <form onSubmit={saveProfile} className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4 text-sm">
            <h2 className="text-lg font-bold">{t('Thông tin cá nhân & Hồ sơ cộng đồng', 'Personal & Community Profile')}</h2>
            <div>
              <label className="block text-xs font-medium mb-1">{t('Họ và tên', 'Full Name')}</label>
              <input type="text" required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{t('Số điện thoại', 'Phone')}</label>
                <input type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('Tỉnh / Thành phố', 'City')}</label>
                <input type="text" value={editCity} onChange={(e) => setEditCity(e.target.value)} placeholder="TP. Hồ Chí Minh" className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                {t('Ngày sinh nhật (ROAR tự động gửi Thiệp Sáp Vàng & Ưu đãi mỗi năm)', 'Birthday (for Automatic Yearly ROAR Wax-Seal Card)')}
              </label>
              <input
                type="date"
                value={editBirthday}
                onChange={(e) => setEditBirthday(e.target.value)}
                className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t('Giới thiệu ngắn (hiển thị trên hồ sơ cộng đồng)', 'Short Bio (shown on public community profile)')}</label>
              <textarea rows={2} value={editBio} onChange={(e) => setEditBio(e.target.value)} placeholder={t('VD: Tín đồ Phin Robusta Honey S18 & Pour-Over Cầu Đất...', 'e.g. Phin Robusta Honey S18 & Cau Dat Pour-Over enthusiast...')} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 text-xs" />
            </div>
            <button type="submit" className="px-5 py-2 bg-[#00552B] text-white text-xs font-semibold rounded cursor-pointer">
              {t('Lưu thay đổi', 'Save Profile')}
            </button>
          </form>

          <form onSubmit={changePassword} className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">{t('Đổi mật khẩu (Bảo vệ bằng OTP)', 'Change Password (OTP Protected)')}</h2>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/25 dark:border-[#C6A667]/30 px-2.5 py-1 text-[11px] font-bold text-[#00552B] dark:text-[#C6A667]">
                <ShieldCheck className="w-3.5 h-3.5" />
                {t('Xác minh OTP 6 số', '6-Digit OTP')}
              </span>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">{t('Mật khẩu hiện tại', 'Current Password')}</label>
              <input
                type="password"
                required
                disabled={Boolean(changePassOtpChallenge)}
                value={currPass}
                onChange={(e) => setCurrPass(e.target.value)}
                className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 disabled:opacity-65"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">{t('Mật khẩu mới (tối thiểu 8 ký tự)', 'New Password (min 8 chars)')}</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  disabled={Boolean(changePassOtpChallenge)}
                  value={nextPass}
                  onChange={(e) => setNextPass(e.target.value)}
                  className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 disabled:opacity-65"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">{t('Nhập lại mật khẩu mới', 'Confirm New Password')}</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  disabled={Boolean(changePassOtpChallenge)}
                  value={confirmNextPass}
                  onChange={(e) => setConfirmNextPass(e.target.value)}
                  className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 disabled:opacity-65"
                />
              </div>
            </div>

            {changePassOtpChallenge && (
              <OtpVerificationBox
                lang={lang}
                challenge={changePassOtpChallenge}
                code={changePassOtpCode}
                onCodeChange={(v) => {
                  setChangePassOtpCode(v);
                  if (changePassOtpError) setChangePassOtpError('');
                }}
                onResend={requestChangePasswordOtp}
                resending={changePassOtpBusy}
                errorText={changePassOtpError}
                titleVi="Xác minh OTP để hoàn tất đổi mật khẩu"
                titleEn="Verify OTP to Complete Password Change"
              />
            )}

            {!changePassOtpChallenge && changePassOtpError && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{changePassOtpError}</p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                disabled={changePassOtpBusy || (Boolean(changePassOtpChallenge) && changePassOtpCode.replace(/\D/g, '').length !== 6)}
                className="px-5 py-2.5 bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold rounded disabled:opacity-55 cursor-pointer"
              >
                {changePassOtpBusy
                  ? t('Đang xử lý...', 'Processing...')
                  : changePassOtpChallenge
                    ? t('Xác minh OTP & Cập nhật mật khẩu', 'Verify OTP & Update Password')
                    : t('Gửi mã OTP xác minh đổi mật khẩu', 'Request OTP to Change Password')}
              </button>
              {changePassOtpChallenge && (
                <button
                  type="button"
                  onClick={() => {
                    setChangePassOtpChallenge(null);
                    setChangePassOtpCode('');
                    setChangePassOtpError('');
                  }}
                  className="px-3 py-2 text-xs font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:underline cursor-pointer"
                >
                  {t('Hủy / Nhập lại mật khẩu', 'Cancel / Edit passwords')}
                </button>
              )}
            </div>
          </form>

          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4 text-sm">
            <h2 className="text-lg font-bold">{t('Sổ địa chỉ giao hàng', 'Shipping Addresses')}</h2>
            <div className="space-y-2">
              {(dash.user.addresses || []).map((a: any) => (
                <div key={a.id} className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold">{a.label}</span> {a.isDefault && <span className="text-[#00552B] dark:text-[#C6A667] font-semibold">({t('Mặc định', 'Default')})</span>}
                    <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75 mt-0.5">{a.addressLine}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {!a.isDefault && (
                      <button type="button" onClick={() => setDefaultAddress(a.id)} className="text-[#00552B] dark:text-[#C6A667] underline cursor-pointer">
                        {t('Đặt mặc định', 'Set Default')}
                      </button>
                    )}
                    <button type="button" onClick={() => deleteAddress(a.id)} className="text-red-600 dark:text-red-400 hover:underline cursor-pointer">
                      {t('Xóa', 'Delete')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={addAddress} className="space-y-2 pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <input type="text" value={newAddressLabel} onChange={(e) => setNewAddressLabel(e.target.value)} placeholder={t('Nhãn (vd: Nhà riêng / Công ty)', 'Label (Home / Office)')} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 text-xs" />
              <input type="text" required value={newAddressLine} onChange={(e) => setNewAddressLine(e.target.value)} placeholder={t('Địa chỉ đầy đủ...', 'Full delivery address...')} className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 text-xs" />
              <button type="submit" className="px-4 py-2 bg-[#00552B] text-white text-xs font-semibold rounded cursor-pointer">
                {t('Thêm địa chỉ', 'Add Address')}
              </button>
            </form>
          </div>

          <SavedVatProfileCard
            userId={user.id}
            defaultEmail={user.email}
            defaultCompany={user.companyName}
          />

          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4 text-sm">
            <h2 className="text-lg font-bold flex items-center gap-2"><Shield className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" /> {t('Quyền riêng tư & Dữ liệu', 'Privacy & Account Deletion')}</h2>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
              {t(
                'Bạn có thể gửi yêu cầu xóa dữ liệu tài khoản bất cứ lúc nào theo chính sách bảo mật.',
                'You may submit a formal account deletion request at any time.'
              )}
            </p>
            {dash.user.deletion_requested ? (
              <p className="text-xs font-semibold text-amber-600">{t('Yêu cầu xóa tài khoản đang được xử lý.', 'Account deletion request recorded.')}</p>
            ) : (
              <button type="button" onClick={requestAccountDeletion} className="px-4 py-2 border border-red-300 dark:border-red-500/40 text-red-700 dark:text-red-300 text-xs font-semibold rounded hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer">
                {t('Yêu cầu xóa tài khoản', 'Request Account Deletion')}
              </button>
            )}
          </div>

          {/* Two-Factor Authentication (2FA TOTP) */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Xác Thực Hai Lớp (2FA TOTP)', 'Two-Factor Authentication (2FA)')}</span>
              </h2>
              <span
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${
                  user.totpEnabled
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                }`}
              >
                {user.totpEnabled ? t('Đang Bật ✓', 'Enabled ✓') : t('Chưa Bật', 'Disabled')}
              </span>
            </div>

            {user.totpEnabled ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await apiFetch('/api/auth/2fa/disable', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ password: twoFaDisablePass, code: twoFaDisableCode }),
                  });
                  const d = await res.json().catch(() => ({}));
                  if (!res.ok) return showToast(d.error || 'Error');
                  setTwoFaDisablePass('');
                  setTwoFaDisableCode('');
                  await refreshUser();
                  showToast(t('Đã tắt xác thực hai lớp 2FA.', '2FA disabled.'));
                }}
                className="space-y-2.5 text-xs"
              >
                <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70">
                  {t('Tài khoản của bạn đang được bảo vệ bởi mã Authenticator TOTP.', 'Your account is protected by Authenticator TOTP.')}
                </p>
                <input
                  type="password"
                  required
                  value={twoFaDisablePass}
                  onChange={(e) => setTwoFaDisablePass(e.target.value)}
                  placeholder={t('Mật khẩu hiện tại', 'Current password')}
                  className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2"
                />
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={twoFaDisableCode}
                  onChange={(e) => setTwoFaDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder={t('Mã 2FA 6 số từ Authenticator', '6-digit Authenticator code')}
                  className="w-full border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 font-mono"
                />
                <button type="submit" className="px-4 py-2 rounded border border-red-400/50 text-red-600 dark:text-red-300 font-semibold cursor-pointer">
                  {t('Tắt Xác Thực 2FA', 'Disable 2FA')}
                </button>
              </form>
            ) : !twoFaSetup ? (
              <div className="space-y-3 text-xs">
                <p className="text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                  {t(
                    'Kích hoạt 2FA bằng Google Authenticator / Authy để bảo vệ tuyệt đối tài khoản, điểm thưởng, ví ROAR và tiến trình game.',
                    'Enable TOTP 2FA with Google Authenticator or Authy to protect your account, wallet, and cloud game saves.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await apiFetch('/api/auth/2fa/setup', { method: 'POST' });
                    const d = await res.json().catch(() => ({}));
                    if (!res.ok) return showToast(d.error || 'Error');
                    setTwoFaSetup({ manualKey: d.manualKey, otpauthUri: d.otpauthUri, backupCodes: d.backupCodes || [] });
                  }}
                  className="px-4 py-2 rounded-lg bg-[#00552B] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>{t('Thiết Lập 2FA Ngay', 'Setup 2FA Now')}</span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await apiFetch('/api/auth/2fa/enable', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ code: twoFaVerifyCode }),
                  });
                  const d = await res.json().catch(() => ({}));
                  if (!res.ok) return showToast(d.error || 'Error');
                  setTwoFaSetup(null);
                  setTwoFaVerifyCode('');
                  await refreshUser();
                  showToast(t('Đã kích hoạt xác thực hai lớp 2FA thành công!', '2FA successfully enabled!'));
                }}
                className="space-y-3 text-xs"
              >
                <div className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] space-y-2">
                  <div className="font-bold">{t('1. Nhập khóa bí mật vào Google Authenticator / Authy:', '1. Enter secret key in Authenticator app:')}</div>
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] break-all">{twoFaSetup.manualKey}</code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(twoFaSetup.manualKey);
                        showToast(t('Đã sao chép khóa 2FA', '2FA key copied'));
                      }}
                      className="px-2 py-1 rounded border border-[#202020]/15 dark:border-white/15 shrink-0 cursor-pointer"
                    >
                      Copy
                    </button>
                  </div>
                  <div className="font-bold pt-1">{t('2. Lưu 8 mã dự phòng dùng một lần:', '2. Save single-use backup codes:')}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[11px]">
                    {twoFaSetup.backupCodes.map((bc) => (
                      <span key={bc} className="px-2 py-1 rounded bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-center">
                        {bc}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={twoFaVerifyCode}
                    onChange={(e) => setTwoFaVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder={t('Nhập mã 6 số để kích hoạt', 'Enter 6-digit code')}
                    className="flex-1 border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded px-3 py-2 font-mono"
                  />
                  <button type="submit" className="px-4 py-2 rounded bg-[#00552B] text-white font-semibold cursor-pointer">
                    {t('Xác Nhận Bật', 'Activate 2FA')}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Biometric Authentication (Fingerprint / Face ID · WebAuthn FIDO2) */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4 text-sm lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Fingerprint className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Xác Thực Sinh Trắc Học (Vân tay / Khuôn mặt · Passkey FIDO2)', 'Biometric Sign-In (Fingerprint / Face ID · Passkeys)')}</span>
                </h2>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                  {t(
                    'Đăng nhập 1 chạm bảo mật cao bằng cảm biến Vân tay (Touch ID / Android Fingerprint), Face ID hoặc Windows Hello mà không cần gõ mật khẩu.',
                    'Sign in in one tap with hardware-backed Fingerprint, Face ID, or Windows Hello passkeys using FIDO2 cryptographic keys.'
                  )}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold font-mono tabular-nums ${
                  biometricCreds.length > 0
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/60 dark:text-[#F1EFEA]/60'
                }`}
              >
                {biometricCreds.length} {t('thiết bị đã liên kết', 'linked devices')}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 text-xs">
              <input
                type="text"
                value={biometricDeviceName}
                onChange={(e) => setBiometricDeviceName(e.target.value)}
                placeholder={t('Tên thiết bị (vd: iPhone Face ID, MacBook Touch ID)', 'Device label (e.g. iPhone Face ID)')}
                className="flex-1 border border-[#202020]/15 dark:border-white/15 dark:bg-[#0E1512] rounded-lg px-3 py-2.5"
              />
              <button
                type="button"
                disabled={biometricBusy}
                onClick={handleRegisterBiometric}
                className="px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-55"
              >
                <Fingerprint className="w-4 h-4" />
                <span>
                  {biometricBusy
                    ? t('Đang quét sinh trắc học...', 'Registering Passkey...')
                    : t('Đăng ký Vân tay / Face ID thiết bị này', 'Register This Device Biometrics')}
                </span>
              </button>
            </div>

            {!biometricSupported && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300">
                {t(
                  'Lưu ý: Nếu thiết bị đang mở trong khung xem thử (iframe), hãy mở bằng trình duyệt chính trên điện thoại hoặc máy tính có cảm biến vân tay / khuôn mặt để hoàn tất quét sinh trắc học.',
                  'Note: On embedded previews, open the storefront in a top-level browser tab on a Touch ID / Face ID / Windows Hello device to enroll biometrics.'
                )}
              </p>
            )}

            {biometricCreds.length > 0 && (
              <div className="divide-y divide-[#202020]/8 dark:divide-white/10 border border-[#202020]/10 dark:border-white/10 rounded-xl overflow-hidden">
                {biometricCreds.map((cred) => (
                  <div
                    key={cred.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#F8F5EF]/60 dark:bg-[#0E1512]/60 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Fingerprint className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-[#202020] dark:text-[#F1EFEA] truncate">{cred.device_name}</p>
                        <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 font-mono tabular-nums">
                          {t('Đăng ký:', 'Added:')} {String(cred.created_at).slice(0, 16)}
                          {cred.last_used_at ? ` · ${t('Dùng gần nhất:', 'Last used:')} ${String(cred.last_used_at).slice(0, 16)}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteBiometric(cred.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-red-400/40 text-red-600 dark:text-red-300 hover:bg-red-500/10 inline-flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t('Gỡ bỏ', 'Revoke')}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Automatic & Manual Cloud Backups */}
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-6 space-y-4 text-sm lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Cloud className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
                  <span>{t('Sao Lưu Dữ Liệu Tự Động Định Kỳ (Cloud Backup)', 'Periodic Cloud Auto-Backup')}</span>
                </h2>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-0.5">
                  {t(
                    'Hệ thống tự động sao lưu định kỳ tiến trình toàn bộ game, xu và hồ sơ cá nhân để bảo toàn dữ liệu 100%.',
                    'Your cross-game levels, coins, and profile settings are backed up automatically and ready to restore anytime.'
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={backupBusy}
                onClick={async () => {
                  setBackupBusy(true);
                  try {
                    const res = await apiFetch('/api/account/backups', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ label: 'Sao lưu thủ công từ Hồ sơ Thành viên' }),
                    });
                    if (res.ok) {
                      showToast(t('Đã tạo bản sao lưu Cloud mới!', 'Cloud backup created!'));
                      loadAccountBackups();
                    }
                  } finally {
                    setBackupBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {t('Sao Lưu Thủ Công Ngay', 'Create Backup Now')}
              </button>
            </div>

            {accountBackups.length === 0 ? (
              <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {t('Chưa có bản sao lưu nào. Nhấn Sao lưu ngay hoặc hoàn thành màn game để hệ thống tự lưu.', 'No backups yet. Click Create Backup Now or clear game levels to auto-backup.')}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {accountBackups.slice(0, 6).map((b) => (
                  <div key={b.id} className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold truncate">
                        [{b.trigger_type === 'auto' ? t('Tự động', 'Auto') : t('Thủ công', 'Manual')}] {b.summary_label}
                      </div>
                      <div className="text-[11px] opacity-65 font-mono">
                        {b.created_at} · {Math.max(1, Math.round(Number(b.size_bytes || 0) / 1024))} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await apiFetch('/api/account/backups/restore', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ backupId: b.id }),
                        });
                        if (res.ok) {
                          showToast(t('Đã khôi phục dữ liệu thành công!', 'Backup restored successfully!'));
                          loadDashboard();
                        }
                      }}
                      className="px-3 py-1.5 rounded border border-[#00552B] text-[#00552B] dark:text-[#C6A667] font-bold cursor-pointer shrink-0"
                    >
                      {t('Khôi Phục', 'Restore')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        </div>
      )}
    </div>
  );
};
