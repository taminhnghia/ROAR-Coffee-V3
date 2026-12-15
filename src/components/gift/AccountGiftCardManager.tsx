import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Gift,
  KeyRound,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import {
  DEFAULT_GIFT_OCCASIONS,
  DEFAULT_GIFT_TEMPLATES,
  DEFAULT_GREETING_LIBRARY,
  DEFAULT_WAX_SEALS,
  WAX_SEAL_FINISHES,
  getOccasionByCode,
  getTemplateByCode,
  type GiftOccasionItem,
  type GiftTemplateItem,
  type WaxSealFinishKey,
  type WaxSealItem,
} from '../../lib/roarGiftCatalog';
import { WaxSealBadge } from './WaxSealBadge';
import { generateGiftQrDataUrl, triggerFileDownload } from './giftExportUtils';
import { MemberBirthdayAutoGiftCard } from './RoarGiftPhase5Panels';
import { RoarWaxSealStudio } from './RoarWaxSealStudio';

export interface SavedGiftCardItem {
  giftId: string;
  senderUserId?: number | null;
  senderName: string;
  recipientName: string;
  occasionCode: string;
  customOccasion?: string;
  templateCode: string;
  personalityId?: string | null;
  sealCode: string;
  sealFinish: string;
  cardTitle: string;
  message?: string;
  messagePreview?: string;
  signature?: string;
  giftMode?: string;
  voucherCode?: string;
  hasPin?: boolean;
  openAt?: string | null;
  status: 'active' | 'draft' | 'revoked' | 'archived' | string;
  openedCount: number;
  sealBrokenCount: number;
  scratchCompletedCount?: number;
  claimedAt?: string | null;
  createdAt: string;
}

export interface MemberDirectoryOption {
  id: number;
  full_name: string;
  email: string;
  phone?: string;
  tier?: string;
}

interface ActiveVoucherOption {
  code: string;
  titleVi: string;
  titleEn: string;
}

interface QuickGiftCardComposerProps {
  mode: 'account' | 'admin';
  initialCard?: SavedGiftCardItem | null;
  membersDirectory?: MemberDirectoryOption[];
  occasions?: GiftOccasionItem[];
  templates?: GiftTemplateItem[];
  waxSeals?: WaxSealItem[];
  activeVouchers?: ActiveVoucherOption[];
  onSaved: (result: { giftId: string; status: string; isEdit: boolean }) => void;
  onCancel?: () => void;
}

export const QuickGiftCardComposer: React.FC<QuickGiftCardComposerProps> = ({
  mode,
  initialCard = null,
  membersDirectory = [],
  occasions = DEFAULT_GIFT_OCCASIONS,
  templates = DEFAULT_GIFT_TEMPLATES,
  waxSeals = DEFAULT_WAX_SEALS,
  activeVouchers = [],
  onSaved,
  onCancel,
}) => {
  const { lang, t } = useI18n();
  const { apiFetch, user, showToast } = useStore();

  const isEdit = Boolean(initialCard?.giftId);
  const [senderName, setSenderName] = useState(
    initialCard?.senderName || (mode === 'admin' ? 'ROAR COFFEE' : user?.fullName || '')
  );
  const [recipientName, setRecipientName] = useState(initialCard?.recipientName || '');
  const [occasionCode, setOccasionCode] = useState(initialCard?.occasionCode || 'birthday');
  const [templateCode, setTemplateCode] = useState(initialCard?.templateCode || 'black_gold');
  const [sealCode, setSealCode] = useState(initialCard?.sealCode || 'roar_logo');
  const [sealFinish, setSealFinish] = useState<WaxSealFinishKey>(
    (initialCard?.sealFinish as WaxSealFinishKey) || 'gold'
  );
  const [cardTitle, setCardTitle] = useState(initialCard?.cardTitle || '');
  const [message, setMessage] = useState(initialCard?.message || initialCard?.messagePreview || '');
  const [signature, setSignature] = useState(
    initialCard?.signature || (mode === 'admin' ? 'ROAR COFFEE Team' : user?.fullName || '')
  );
  const [voucherCode, setVoucherCode] = useState(initialCard?.voucherCode || '');
  const [openAt, setOpenAt] = useState(initialCard?.openAt ? String(initialCard.openAt).slice(0, 16) : '');
  const [pin, setPin] = useState('');
  const [pinHint, setPinHint] = useState('');
  const [statusEdit, setStatusEdit] = useState<'active' | 'draft' | 'revoked' | 'archived'>(
    (['active', 'draft', 'revoked', 'archived'].includes(String(initialCard?.status))
      ? initialCard?.status
      : 'active') as 'active' | 'draft' | 'revoked' | 'archived'
  );
  const [targetOwnerUserId, setTargetOwnerUserId] = useState<string>(
    initialCard?.senderUserId ? String(initialCard.senderUserId) : ''
  );
  const [saving, setSaving] = useState<'draft' | 'active' | 'edit' | null>(null);

  useEffect(() => {
    if (!initialCard) return;
    setSenderName(initialCard.senderName || '');
    setRecipientName(initialCard.recipientName || '');
    setOccasionCode(initialCard.occasionCode || 'birthday');
    setTemplateCode(initialCard.templateCode || 'black_gold');
    setSealCode(initialCard.sealCode || 'roar_logo');
    setSealFinish((initialCard.sealFinish as WaxSealFinishKey) || 'gold');
    setCardTitle(initialCard.cardTitle || '');
    setMessage(initialCard.message || initialCard.messagePreview || '');
    setSignature(initialCard.signature || '');
    setVoucherCode(initialCard.voucherCode || '');
    setOpenAt(initialCard.openAt ? String(initialCard.openAt).slice(0, 16) : '');
    setStatusEdit(
      (['active', 'draft', 'revoked', 'archived'].includes(String(initialCard.status))
        ? initialCard.status
        : 'active') as 'active' | 'draft' | 'revoked' | 'archived'
    );
    setTargetOwnerUserId(initialCard.senderUserId ? String(initialCard.senderUserId) : '');
    setPin('');
  }, [initialCard]);

  const activeTemplate = useMemo(
    () => getTemplateByCode(templateCode, templates),
    [templateCode, templates]
  );
  const activeOccasion = useMemo(
    () => getOccasionByCode(occasionCode, occasions),
    [occasionCode, occasions]
  );

  const greetingPresets = useMemo(() => {
    const matched = DEFAULT_GREETING_LIBRARY.filter((g) => g.occasion_code === occasionCode);
    return (matched.length > 0 ? matched : DEFAULT_GREETING_LIBRARY).slice(0, 3);
  }, [occasionCode]);

  const handleSave = async (targetStatus: 'draft' | 'active') => {
    if (!recipientName.trim() || message.trim().length < 4) {
      showToast(
        t(
          'Vui lòng nhập tên người nhận và lời chúc (tối thiểu 4 ký tự).',
          'Please enter recipient name and a greeting message (at least 4 chars).'
        )
      );
      return;
    }
    if (pin.trim() && !/^[0-9]{4,8}$/.test(pin.trim())) {
      showToast(t('Mã PIN cần gồm 4–8 chữ số.', 'PIN must be 4–8 digits.'));
      return;
    }

    setSaving(isEdit ? 'edit' : targetStatus);
    try {
      if (isEdit && initialCard) {
        const endpoint =
          mode === 'admin'
            ? `/api/admin/gift/cards/${encodeURIComponent(initialCard.giftId)}`
            : `/api/gift/cards/${encodeURIComponent(initialCard.giftId)}`;
        const payload: Record<string, any> = {
          senderName: senderName.trim() || user?.fullName || 'ROAR COFFEE',
          recipientName: recipientName.trim(),
          occasionCode,
          templateCode,
          sealCode,
          sealFinish,
          cardTitle: cardTitle.trim(),
          message: message.trim(),
          signature: signature.trim(),
          voucherCode: voucherCode.trim().toUpperCase(),
          openAt: openAt ? new Date(openAt).toISOString() : null,
          status: statusEdit,
        };
        if (pin.trim()) {
          payload.pin = pin.trim();
          payload.pinHint = pinHint.trim();
        }
        if (mode === 'admin') {
          payload.targetOwnerUserId = targetOwnerUserId ? Number(targetOwnerUserId) : 0;
        }
        const res = await apiFetch(endpoint, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Update failed');
        showToast(t('Đã cập nhật & lưu thiệp thành công!', 'Saved changes to gift card!'));
        onSaved({ giftId: initialCard.giftId, status: statusEdit, isEdit: true });
      } else {
        const payload: Record<string, any> = {
          senderName: senderName.trim() || user?.fullName || 'ROAR COFFEE',
          recipientName: recipientName.trim(),
          occasionCode,
          templateCode,
          sealCode,
          sealFinish,
          cardTitle: cardTitle.trim() || (lang === 'vi' ? activeOccasion.name_vi : activeOccasion.name_en),
          message: message.trim(),
          signature: signature.trim() || senderName.trim(),
          giftMode: voucherCode.trim() ? 'promo_voucher' : 'card_only',
          voucherCode: voucherCode.trim().toUpperCase(),
          openAt: openAt ? new Date(openAt).toISOString() : undefined,
          pin: pin.trim() || undefined,
          pinHint: pin.trim() ? pinHint.trim() : undefined,
          status: targetStatus,
          language: lang === 'en' ? 'en' : 'vi',
        };
        if (mode === 'admin' && targetOwnerUserId) {
          payload.targetOwnerUserId = Number(targetOwnerUserId);
        }
        const res = await apiFetch('/api/gift/cards', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || 'Create failed');
        showToast(
          targetStatus === 'draft'
            ? t('Đã lưu bản nháp thiệp vào kho quản lý!', 'Saved card draft to your vault!')
            : t('Đã đóng dấu sáp & lưu thiệp thành công!', 'Wax-sealed and saved your card!')
        );
        onSaved({ giftId: data.giftId, status: targetStatus, isEdit: false });
      }
    } catch (err: any) {
      showToast(err?.message || t('Không thể lưu thiệp.', 'Failed to save gift card.'));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="rounded-2xl border border-[#C6A667]/35 bg-white dark:bg-[#16221C] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#202020]/10 dark:border-white/10 pb-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#E6C987]">
            {isEdit
              ? t('CHỈNH SỬA THIỆP ĐÃ LƯU', 'EDIT SAVED CARD')
              : mode === 'admin'
                ? t('ADMIN · TẠO & LƯU THIỆP SÁP', 'ADMIN · CREATE & SAVE CARD')
                : t('TẠO & LƯU THIỆP NHANH TRONG TÀI KHOẢN', 'QUICK CREATE & SAVE CARD')}
          </p>
          <h3 className="font-serif text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
            {isEdit
              ? `${t('Đang sửa:', 'Editing:')} ${initialCard?.recipientName}`
              : t('Soạn thiệp, lưu bản nháp hoặc phát hành ngay', 'Draft a card, save to vault, or seal immediately')}
          </h3>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer hover:bg-black/5"
          >
            <X className="w-3.5 h-3.5" /> {t('Đóng', 'Close')}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Form Inputs */}
        <div className="lg:col-span-7 space-y-3">
          {mode === 'admin' && membersDirectory.length > 0 && (
            <div className="rounded-xl bg-[#00552B]/5 dark:bg-[#C6A667]/10 border border-[#00552B]/20 dark:border-[#C6A667]/25 p-3">
              <label className="block text-[11px] font-bold text-[#00552B] dark:text-[#E6C987] mb-1">
                <UserCheck className="w-3.5 h-3.5 inline mr-1" />
                {t(
                  'Gán quyền quản lý cho Tài khoản Khách hàng (để khách tự theo dõi & sửa trong /account)',
                  'Assign card ownership to a Member Account (visible in their /account vault)'
                )}
              </label>
              <select
                value={targetOwnerUserId}
                onChange={(e) => {
                  const val = e.target.value;
                  setTargetOwnerUserId(val);
                  const found = membersDirectory.find((m) => String(m.id) === val);
                  if (found && !isEdit && !senderName.trim()) {
                    setSenderName(found.full_name || found.email);
                  }
                }}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs"
              >
                <option value="">
                  {t('— Lưu vào tài khoản Admin hiện tại —', '— Save under current Admin account —')}
                </option>
                {membersDirectory.map((m) => (
                  <option key={m.id} value={String(m.id)}>
                    #{m.id} · {m.full_name || m.email} ({m.email} · {m.tier || 'Member'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Người gửi', 'Sender Name')}</label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={t('Tên bạn hoặc thương hiệu...', 'Your name or brand...')}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">
                {t('Người nhận *', 'Recipient Name *')}
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder={t('VD: Anh Minh, Chị Lan...', 'e.g. Minh, Sarah...')}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Dịp tặng', 'Occasion')}</label>
              <select
                value={occasionCode}
                onChange={(e) => setOccasionCode(e.target.value)}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] px-2.5 py-2 text-xs"
              >
                {occasions.map((o) => (
                  <option key={o.code} value={o.code}>
                    {lang === 'vi' ? o.name_vi : o.name_en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Mẫu thiệp', 'Template')}</label>
              <select
                value={templateCode}
                onChange={(e) => setTemplateCode(e.target.value)}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] px-2.5 py-2 text-xs"
              >
                {templates.map((tpl) => (
                  <option key={tpl.code} value={tpl.code}>
                    {lang === 'vi' ? tpl.name_vi : tpl.name_en}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Dấu sáp & màu', 'Wax Seal')}</label>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={sealCode}
                  onChange={(e) => setSealCode(e.target.value)}
                  className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] px-2 py-2 text-[11px]"
                >
                  {waxSeals.map((s) => (
                    <option key={s.code} value={s.code}>
                      {lang === 'vi' ? s.name_vi : s.name_en}
                    </option>
                  ))}
                </select>
                <select
                  value={sealFinish}
                  onChange={(e) => setSealFinish(e.target.value as WaxSealFinishKey)}
                  className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] px-2 py-2 text-[11px]"
                >
                  {WAX_SEAL_FINISHES.map((f) => (
                    <option key={f.key} value={f.key}>
                      {lang === 'vi' ? f.name_vi : f.name_en}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Tiêu đề thiệp', 'Card Title')}</label>
              <input
                type="text"
                value={cardTitle}
                onChange={(e) => setCardTitle(e.target.value)}
                placeholder={lang === 'vi' ? activeOccasion.name_vi : activeOccasion.name_en}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Chữ ký cuối thiệp', 'Signature')}</label>
              <input
                type="text"
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
                placeholder={t('Thân mến, ...', 'Warmly, ...')}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="text-[11px] font-semibold">{t('Lời chúc trên thiệp *', 'Greeting Message *')}</label>
              <div className="flex flex-wrap gap-1">
                {greetingPresets.map((g, i) => (
                  <button
                    key={g.id || i}
                    type="button"
                    onClick={() => {
                      setMessage(lang === 'vi' ? g.message_vi : g.message_en);
                      if (!cardTitle.trim()) setCardTitle(lang === 'vi' ? g.title_vi || activeOccasion.name_vi : g.title_en || activeOccasion.name_en);
                    }}
                    className="px-2 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#E6C987] text-[10px] font-semibold cursor-pointer hover:opacity-85"
                  >
                    <Sparkles className="w-2.5 h-2.5 inline mr-0.5" />
                    {t(`Mẫu #${i + 1}`, `Preset #${i + 1}`)}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t(
                'Viết lời chúc tinh tế gửi kèm hương vị cà phê Cao nguyên...',
                'Write your warm coffee greeting...'
              )}
              className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Đính kèm Voucher (tùy chọn)', 'Voucher (optional)')}</label>
              <select
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#0E1512] px-2.5 py-2 text-xs font-mono"
              >
                <option value="">{t('— Không đính kèm —', '— None —')}</option>
                {activeVouchers.map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.code} · {lang === 'vi' ? v.titleVi : v.titleEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">{t('Hẹn giờ mở (tùy chọn)', 'Time-Lock Open At')}</label>
              <input
                type="datetime-local"
                value={openAt}
                onChange={(e) => setOpenAt(e.target.value)}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">
                {isEdit ? t('Đổi mã PIN (để trống giữ nguyên)', 'New PIN (leave blank to keep)') : t('Khóa PIN 4–8 số (tùy chọn)', 'Private PIN (optional)')}
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
                placeholder="4–8 số (VD: 2026)"
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs font-mono"
              />
              {pin.length > 0 && (
                <input
                  type="text"
                  maxLength={100}
                  value={pinHint}
                  onChange={(e) => setPinHint(e.target.value)}
                  placeholder={t('Gợi ý mã PIN (VD: Ngày sinh DDMM)', 'PIN hint (e.g. Birthday DDMM)')}
                  className="mt-1.5 w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-[11px]"
                />
              )}
              {pin.length > 0 && pin.length < 4 && (
                <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-1">
                  {t('Cần nhập tối thiểu 4 chữ số.', 'Minimum 4 digits required.')}
                </p>
              )}
            </div>
          </div>

          {isEdit && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-semibold">{t('Trạng thái thiệp:', 'Card Status:')}</span>
              {(['active', 'draft', 'revoked', 'archived'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusEdit(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase cursor-pointer border ${
                    statusEdit === st
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'border-[#202020]/15 dark:border-white/15 opacity-70 hover:opacity-100'
                  }`}
                >
                  {st === 'active'
                    ? t('Đang hoạt động', 'Active')
                    : st === 'draft'
                      ? t('Bản nháp', 'Draft')
                      : st === 'revoked'
                        ? t('Thu hồi', 'Revoked')
                        : t('Lưu trữ', 'Archived')}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {isEdit ? (
              <button
                type="button"
                disabled={saving !== null}
                onClick={() => handleSave(statusEdit === 'draft' ? 'draft' : 'active')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5 text-[#E6C987]" />
                {saving ? t('Đang lưu...', 'Saving...') : t('Lưu Thay Đổi Thiệp', 'Save Card Changes')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={saving !== null}
                  onClick={() => handleSave('active')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5 text-[#E6C987]" />
                  {saving === 'active'
                    ? t('Đang đóng dấu sáp...', 'Sealing...')
                    : t('Đóng Dấu Sáp & Lưu Ngay', 'Seal & Save Now')}
                </button>
                <button
                  type="button"
                  disabled={saving !== null}
                  onClick={() => handleSave('draft')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#C6A667] bg-[#C6A667]/12 hover:bg-[#C6A667]/20 text-[#202020] dark:text-[#E6C987] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {saving === 'draft'
                    ? t('Đang lưu nháp...', 'Saving Draft...')
                    : t('Lưu Bản Nháp (Chưa gửi)', 'Save as Draft')}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live Miniature Card Preview */}
        <div className="lg:col-span-5 flex flex-col justify-between">
          <div
            className="rounded-2xl p-5 border shadow-sm flex flex-col justify-between min-h-[260px] relative overflow-hidden"
            style={{
              background: activeTemplate.bg_css || '#0F241A',
              color: activeTemplate.text_color || '#F8F5EF',
              borderColor: `${activeTemplate.accent_color || '#C6A667'}55`,
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] opacity-80">
                  ROAR COFFEE · {lang === 'vi' ? activeOccasion.name_vi : activeOccasion.name_en}
                </p>
                <h4 className="font-serif text-lg font-bold mt-1 leading-snug">
                  {cardTitle.trim() || (lang === 'vi' ? activeOccasion.name_vi : activeOccasion.name_en)}
                </h4>
              </div>
              <WaxSealBadge sealCode={sealCode} finish={sealFinish} size="sm" />
            </div>

            <div className="my-4 space-y-2">
              <p className="text-xs font-semibold opacity-90">
                {t('Thân gửi', 'Dear')} {recipientName.trim() || t('Người nhận...', 'Recipient...')},
              </p>
              <p className="text-xs leading-relaxed opacity-90 whitespace-pre-line line-clamp-5">
                {message.trim() ||
                  t(
                    'Chúc bạn luôn trọn vẹn năng lượng và tận hưởng từng tách cà phê rang mộc đậm chất bản lĩnh.',
                    'Wishing you bold energy and memorable highland coffee moments.'
                  )}
              </p>
            </div>

            <div className="pt-3 border-t border-white/15 flex items-end justify-between gap-2 text-[11px]">
              <div>
                <p className="opacity-70">{t('Từ:', 'From:')}</p>
                <p className="font-serif italic font-semibold">{signature.trim() || senderName.trim() || 'ROAR COFFEE'}</p>
              </div>
              {voucherCode && (
                <span className="px-2 py-0.5 rounded bg-black/30 border border-white/25 font-mono text-[10px] font-bold">
                  {voucherCode}
                </span>
              )}
            </div>
          </div>

          <p className="text-[11px] opacity-65 mt-2.5 leading-relaxed">
            {t(
              'Mọi thiệp bạn tạo & lưu đều được gắn vào Tài khoản để dễ dàng chỉnh sửa lời chúc, đổi mã PIN, lấy QR hoặc theo dõi lượt mở bóc sáp.',
              'Every card you create or draft stays synced to your Account so you can edit text, toggle PIN, download QR, and track unseals anytime.'
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

interface AccountGiftCardManagerProps {
  onCountChange?: (count: number) => void;
}

export const AccountGiftCardManager: React.FC<AccountGiftCardManagerProps> = ({ onCountChange }) => {
  const { lang, t, localePath } = useI18n();
  const { apiFetch, user, showToast } = useStore();

  const [cards, setCards] = useState<SavedGiftCardItem[]>([]);
  const [occasions, setOccasions] = useState<GiftOccasionItem[]>(DEFAULT_GIFT_OCCASIONS);
  const [templates, setTemplates] = useState<GiftTemplateItem[]>(DEFAULT_GIFT_TEMPLATES);
  const [waxSeals, setWaxSeals] = useState<WaxSealItem[]>(DEFAULT_WAX_SEALS);
  const [activeVouchers, setActiveVouchers] = useState<ActiveVoucherOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Composer / Studio / Filter states
  const [showQuickComposer, setShowQuickComposer] = useState(false);
  const [editingCard, setEditingCard] = useState<SavedGiftCardItem | null>(null);
  const [showFullStudio, setShowFullStudio] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'draft' | 'revoked' | 'archived'>('all');

  // Inline PIN & QR state
  const [pinEditGiftId, setPinEditGiftId] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [pinHintDraft, setPinHintDraft] = useState('');
  const [qrPreview, setQrPreview] = useState<{ giftId: string; recipientName: string; shareUrl: string; dataUrl: string } | null>(null);

  const loadMyCards = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [mineRes, cfgRes] = await Promise.all([apiFetch('/api/gift/mine'), apiFetch('/api/gift/config')]);
      if (mineRes.ok) {
        const data = await mineRes.json();
        const list: SavedGiftCardItem[] = Array.isArray(data?.cards) ? data.cards : [];
        setCards(list);
        onCountChange?.(list.filter((c) => c.status !== 'archived').length);
      }
      if (cfgRes.ok) {
        const cfg = await cfgRes.json();
        if (Array.isArray(cfg?.occasions) && cfg.occasions.length) setOccasions(cfg.occasions);
        if (Array.isArray(cfg?.templates) && cfg.templates.length) setTemplates(cfg.templates);
        if (Array.isArray(cfg?.waxSeals) && cfg.waxSeals.length) setWaxSeals(cfg.waxSeals);
        if (Array.isArray(cfg?.activeVouchers)) setActiveVouchers(cfg.activeVouchers);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, onCountChange, user]);

  useEffect(() => {
    loadMyCards();
  }, [loadMyCards]);

  const stats = useMemo(() => {
    const activeCount = cards.filter((c) => c.status === 'active').length;
    const draftCount = cards.filter((c) => c.status === 'draft').length;
    const totalOpens = cards.reduce((s, c) => s + Number(c.openedCount || 0), 0);
    const totalUnseals = cards.reduce((s, c) => s + Number(c.sealBrokenCount || 0), 0);
    return { total: cards.length, activeCount, draftCount, totalOpens, totalUnseals };
  }, [cards]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.recipientName.toLowerCase().includes(q) ||
        c.senderName.toLowerCase().includes(q) ||
        (c.cardTitle || '').toLowerCase().includes(q) ||
        (c.message || c.messagePreview || '').toLowerCase().includes(q) ||
        c.giftId.toLowerCase().includes(q) ||
        (c.voucherCode || '').toLowerCase().includes(q)
      );
    });
  }, [cards, search, statusFilter]);

  const handleUpdateStatus = async (card: SavedGiftCardItem, nextStatus: 'active' | 'draft' | 'revoked' | 'archived') => {
    const res = await apiFetch(`/api/gift/cards/${encodeURIComponent(card.giftId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setCards((prev) => prev.map((x) => (x.giftId === card.giftId ? { ...x, status: nextStatus } : x)));
      if (nextStatus === 'active' && card.status === 'draft') {
        const shareUrl = `${window.location.origin}/gift/${card.giftId}`;
        navigator.clipboard?.writeText(shareUrl).catch(() => {});
        showToast(t('Đã xuất bản thiệp & sao chép link gửi ngay!', 'Published card and copied share link!'));
      } else {
        showToast(t(`Đã chuyển trạng thái thiệp sang ${nextStatus}.`, `Updated card status to ${nextStatus}.`));
      }
    }
  };

  const handleSavePin = async (giftId: string, clearPin = false) => {
    if (!clearPin && !/^[0-9]{4,8}$/.test(pinDraft.trim())) {
      showToast(t('Mã PIN cần từ 4 đến 8 chữ số.', 'PIN must be 4–8 digits.'));
      return;
    }
    const res = await apiFetch(`/api/gift/cards/${encodeURIComponent(giftId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(clearPin ? { clearPin: true } : { pin: pinDraft.trim(), pinHint: pinHintDraft.trim() }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      setCards((prev) => prev.map((x) => (x.giftId === giftId ? { ...x, hasPin: Boolean(d.hasPin) } : x)));
      setPinEditGiftId(null);
      setPinDraft('');
      setPinHintDraft('');
      showToast(clearPin ? t('Đã gỡ mã PIN khỏi thiệp.', 'Removed PIN lock.') : t('Đã cập nhật mã PIN bảo mật.', 'Updated card PIN.'));
    } else {
      showToast(d.error || t('Không thể cập nhật PIN.', 'Failed to update PIN.'));
    }
  };

  const handleDuplicateAsDraft = async (card: SavedGiftCardItem) => {
    const res = await apiFetch('/api/gift/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        senderName: card.senderName,
        recipientName: `${card.recipientName} (Bản sao)`,
        occasionCode: card.occasionCode,
        templateCode: card.templateCode,
        sealCode: card.sealCode,
        sealFinish: card.sealFinish,
        cardTitle: card.cardTitle,
        message: card.message || card.messagePreview || 'Chúc bạn một ngày đầy hứng khởi cùng ROAR COFFEE!',
        signature: card.signature || card.senderName,
        voucherCode: card.voucherCode || '',
        status: 'draft',
      }),
    });
    if (res.ok) {
      showToast(t('Đã nhân bản thành bản nháp mới!', 'Duplicated as a new draft!'));
      loadMyCards();
    }
  };

  const handleOpenQr = async (card: SavedGiftCardItem) => {
    const shareUrl = `${window.location.origin}/gift/${card.giftId}`;
    const dataUrl = await generateGiftQrDataUrl(shareUrl, 320);
    setQrPreview({ giftId: card.giftId, recipientName: card.recipientName, shareUrl, dataUrl });
  };

  return (
    <div className="space-y-5">
      {/* Header Action Bar */}
      <div className="rounded-2xl border border-[#C6A667]/35 bg-gradient-to-br from-[#0F241A] via-[#132C20] to-[#1A3B2B] text-[#F8F5EF] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
            {t('KHO THIỆP & QUÀ TẶNG CÁ NHÂN', 'PERSONAL GIFT CARD VAULT')}
          </p>
          <h2 className="font-serif text-xl sm:text-2xl font-bold">
            {t('Tạo, Lưu Bản Nháp & Quản Lý Toàn Bộ Thiệp', 'Create, Save Drafts & Track All Your Cards')}
          </h2>
          <p className="text-xs text-[#F8F5EF]/75 max-w-2xl">
            {t(
              'Mọi thiệp bạn tạo trực tiếp tại đây hoặc từ Studio đều tự động lưu vào tài khoản để theo dõi lượt mở, bóc sáp, sửa lời chúc, đổi mã PIN và lấy QR bất cứ lúc nào.',
              'Every card you create here or in Studio is automatically saved to your Account to track opens, unseals, edit messages, manage PINs, and export QR codes.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditingCard(null);
              setShowFullStudio(false);
              setShowQuickComposer((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showQuickComposer && !editingCard
              ? t('Ẩn form tạo nhanh', 'Hide Quick Composer')
              : t('Tạo & Lưu Thiệp Nhanh', 'Quick Create & Save')}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowQuickComposer(false);
              setEditingCard(null);
              setShowFullStudio((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5 text-[#E6C987]" />
            {showFullStudio ? t('Đóng Studio 6 Bước', 'Close 6-Step Studio') : t('Studio 6 Bước Đầy Đủ', 'Full 6-Step Studio')}
          </button>
          <button
            type="button"
            onClick={loadMyCards}
            className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold cursor-pointer"
            title={t('Làm mới danh sách', 'Refresh list')}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: t('Tổng thiệp đã lưu', 'Saved Cards'), value: stats.total },
          { label: t('Đang phát hành', 'Active / Live'), value: stats.activeCount },
          { label: t('Bản nháp đã lưu', 'Saved Drafts'), value: stats.draftCount },
          { label: t('Lượt mở / Bóc sáp', 'Opens / Unseals'), value: `${stats.totalOpens} / ${stats.totalUnseals}` },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-3.5"
          >
            <p className="text-[11px] opacity-65">{kpi.label}</p>
            <p className="font-serif text-xl font-bold text-[#00552B] dark:text-[#E6C987] tabular-nums mt-0.5">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Quick Composer (Create or Edit) */}
      {(showQuickComposer || editingCard) && (
        <QuickGiftCardComposer
          mode="account"
          initialCard={editingCard}
          occasions={occasions}
          templates={templates}
          waxSeals={waxSeals}
          activeVouchers={activeVouchers}
          onCancel={() => {
            setShowQuickComposer(false);
            setEditingCard(null);
          }}
          onSaved={() => {
            setShowQuickComposer(false);
            setEditingCard(null);
            loadMyCards();
          }}
        />
      )}

      {/* Full Embedded 6-Step Studio */}
      {showFullStudio && (
        <div className="rounded-2xl border border-[#C6A667]/40 bg-[#F8F5EF] dark:bg-[#0E1512] p-3 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#00552B] dark:text-[#E6C987] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              {t(
                'ROAR Wax-Seal Studio 6 Bước (Thiệp tạo xong tự động lưu vào danh sách bên dưới)',
                'Full 6-Step ROAR Wax-Seal Studio (Created cards auto-save to your vault below)'
              )}
            </p>
            <button
              type="button"
              onClick={() => {
                setShowFullStudio(false);
                loadMyCards();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer"
            >
              {t('Hoàn tất & Làm mới kho thiệp', 'Done & Refresh Vault')}
            </button>
          </div>
          <RoarWaxSealStudio />
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Tìm theo người nhận, tiêu đề, lời chúc, voucher, mã thiệp...', 'Search recipient, title, message, voucher, ID...')}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['all', t('Tất cả', 'All')],
            ['active', t('Đang gửi', 'Active')],
            ['draft', t('Bản nháp', 'Drafts')],
            ['revoked', t('Thu hồi', 'Revoked')],
            ['archived', t('Lưu trữ', 'Archived')],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                statusFilter === key
                  ? 'bg-[#00552B] text-white'
                  : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 opacity-80'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Saved Cards List */}
      <div className="space-y-3">
        {loading ? (
          <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-8 text-center text-xs opacity-65">
            {t('Đang tải kho thiệp của bạn...', 'Loading your saved gift cards...')}
          </div>
        ) : filteredCards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C6A667]/45 bg-white dark:bg-[#16221C] p-8 text-center space-y-3">
            <Gift className="w-9 h-9 text-[#C6A667] mx-auto" />
            <p className="text-sm font-semibold">
              {cards.length === 0
                ? t('Bạn chưa có thiệp nào được lưu trong tài khoản.', 'You have no saved gift cards in your account yet.')
                : t('Không tìm thấy thiệp phù hợp bộ lọc.', 'No cards match your current search or filter.')}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingCard(null);
                  setShowQuickComposer(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {t('Tạo & Lưu Thiệp Đầu Tiên', 'Create & Save Your First Card')}
              </button>
              <Link
                to={localePath('/gift/studio')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
              >
                <Wand2 className="w-3.5 h-3.5" /> {t('Mở Trang Studio', 'Open Studio Page')}
              </Link>
            </div>
          </div>
        ) : (
          filteredCards.map((card) => {
            const shareUrl = `${window.location.origin}/gift/${card.giftId}`;
            const occ = getOccasionByCode(card.occasionCode, occasions);
            const tpl = getTemplateByCode(card.templateCode, templates);
            return (
              <div
                key={card.giftId}
                className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <WaxSealBadge sealCode={card.sealCode} finish={(card.sealFinish as WaxSealFinishKey) || 'gold'} size="sm" />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#202020] dark:text-[#F1EFEA]">
                          {t('Gửi:', 'To:')} {card.recipientName}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            card.status === 'active'
                              ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A6]'
                              : card.status === 'draft'
                                ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                                : card.status === 'revoked'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-black/10 opacity-60'
                          }`}
                        >
                          {card.status === 'draft'
                            ? t('Bản nháp', 'Draft')
                            : card.status === 'active'
                              ? t('Đang gửi', 'Active')
                              : card.status === 'revoked'
                                ? t('Đã thu hồi', 'Revoked')
                                : t('Lưu trữ', 'Archived')}
                        </span>
                        {card.hasPin && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#C6A667]">
                            <Lock className="w-3 h-3" /> PIN
                          </span>
                        )}
                        {card.voucherCode && (
                          <span className="px-2 py-0.5 rounded bg-[#C6A667]/15 text-[#8A6920] dark:text-[#E6C987] font-mono text-[10px] font-bold">
                            {card.voucherCode}
                          </span>
                        )}
                      </div>

                      <p className="text-xs font-medium text-[#202020]/85 dark:text-[#F1EFEA]/85 line-clamp-1">
                        {card.cardTitle || (lang === 'vi' ? tpl.name_vi : tpl.name_en)} ·{' '}
                        <span className="opacity-70">{lang === 'vi' ? occ.name_vi : occ.name_en}</span>
                      </p>

                      {(card.message || card.messagePreview) && (
                        <p className="text-xs opacity-65 line-clamp-2">{card.message || card.messagePreview}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-[11px] opacity-65 pt-0.5 tabular-nums">
                        <span>{t('Mở:', 'Opens:')} {card.openedCount}</span>
                        <span>{t('Bóc sáp:', 'Unsealed:')} {card.sealBrokenCount}</span>
                        {card.claimedAt && (
                          <span className="text-[#00552B] dark:text-[#7CE0A6] font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> {t('Đã nhận quà', 'Claimed')}
                          </span>
                        )}
                        {card.openAt && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {new Date(card.openAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                          </span>
                        )}
                        <span className="font-mono opacity-75">ID: {card.giftId.slice(0, 12)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {card.status === 'draft' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(card, 'active')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5 text-[#E6C987]" /> {t('Xuất bản ngay', 'Publish')}
                      </button>
                    )}

                    {card.status !== 'archived' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setShowFullStudio(false);
                            setShowQuickComposer(false);
                            setEditingCard(card);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#00552B]/30 text-[#00552B] dark:text-[#E6C987] text-xs font-bold cursor-pointer hover:bg-[#00552B]/10"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> {t('Sửa', 'Edit')}
                        </button>

                        {card.status === 'active' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(shareUrl).catch(() => {});
                                showToast(t('Đã sao chép link thiệp!', 'Copied gift link!'));
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer hover:bg-black/5"
                            >
                              <Copy className="w-3.5 h-3.5" /> {t('Link', 'Copy')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenQr(card)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer hover:bg-black/5"
                            >
                              <QrCode className="w-3.5 h-3.5" /> QR
                            </button>
                            <Link
                              to={`/gift/${card.giftId}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00552B]/10 text-[#00552B] dark:text-[#E6C987] text-xs font-bold hover:bg-[#00552B]/20"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> {t('Mở', 'Open')}
                            </Link>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setPinEditGiftId(pinEditGiftId === card.giftId ? null : card.giftId);
                            setPinDraft('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                          title={t('Cài đặt mã PIN', 'Manage PIN')}
                        >
                          <KeyRound className="w-3.5 h-3.5" /> PIN
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDuplicateAsDraft(card)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                          title={t('Nhân bản thành nháp', 'Duplicate as draft')}
                        >
                          {t('Nhân bản', 'Clone')}
                        </button>

                        {card.status !== 'draft' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStatus(card, card.status === 'active' ? 'revoked' : 'active')}
                            className="px-2.5 py-1.5 rounded-lg border border-amber-500/35 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
                          >
                            {card.status === 'active' ? t('Thu hồi', 'Revoke') : t('Khôi phục', 'Restore')}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleUpdateStatus(card, 'archived')}
                          className="p-1.5 rounded-lg border border-red-500/25 text-red-600 hover:bg-red-500/10 cursor-pointer"
                          title={t('Lưu trữ thiệp', 'Archive card')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    {card.status === 'archived' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(card, 'draft')}
                        className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer"
                      >
                        {t('Khôi phục về Nháp', 'Restore to Draft')}
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline PIN editor */}
                {pinEditGiftId === card.giftId && (
                  <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={8}
                      value={pinDraft}
                      onChange={(e) => setPinDraft(e.target.value.replace(/[^0-9]/g, '').slice(0, 8))}
                      placeholder={t('Nhập PIN mới (4–8 số)...', 'New 4–8 digit PIN...')}
                      className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs font-mono"
                    />
                    <input
                      type="text"
                      maxLength={100}
                      value={pinHintDraft}
                      onChange={(e) => setPinHintDraft(e.target.value)}
                      placeholder={t('Gợi ý PIN (tùy chọn)...', 'PIN hint (optional)...')}
                      className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleSavePin(card.giftId, false)}
                      className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer"
                    >
                      {t('Lưu PIN', 'Save PIN')}
                    </button>
                    {card.hasPin && (
                      <button
                        type="button"
                        onClick={() => handleSavePin(card.giftId, true)}
                        className="px-3 py-1.5 rounded-lg border border-red-500/30 text-red-600 text-xs font-semibold cursor-pointer"
                      >
                        {t('Gỡ PIN', 'Remove PIN')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPinEditGiftId(null);
                        setPinDraft('');
                        setPinHintDraft('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-xs opacity-65 cursor-pointer"
                    >
                      {t('Hủy', 'Cancel')}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* QR Code Preview Modal */}
      {qrPreview && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#C6A667]/40 max-w-sm w-full p-5 space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h4 className="font-serif text-base font-bold">
                {t('Mã QR Thiệp Tặng', 'Gift Card QR Code')} · {qrPreview.recipientName}
              </h4>
              <button
                type="button"
                onClick={() => setQrPreview(null)}
                className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={qrPreview.dataUrl}
              alt="Gift QR"
              className="w-56 h-56 mx-auto rounded-xl border border-[#202020]/10 bg-white p-2"
            />
            <p className="text-[11px] font-mono break-all opacity-70">{qrPreview.shareUrl}</p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => triggerFileDownload(qrPreview.dataUrl, `roar-gift-${qrPreview.giftId.slice(0, 10)}.png`)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> {t('Tải QR PNG', 'Download QR PNG')}
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(qrPreview.shareUrl).catch(() => {});
                  showToast(t('Đã sao chép link thiệp!', 'Copied gift link!'));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> {t('Chép link', 'Copy Link')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Birthday & Auto-Sent Holiday Cards for this Member */}
      <MemberBirthdayAutoGiftCard />
    </div>
  );
};
