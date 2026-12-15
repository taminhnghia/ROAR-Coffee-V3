import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, MapPin, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export interface IssuedMemberCardRecord {
  id?: number;
  user_id?: number | null;
  card_type: 'roar_club' | 'roar_neighbor';
  card_number: string;
  holder_name: string;
  phone?: string;
  email?: string;
  tier_name: string;
  neighborhood_area?: string;
  favorite_drink?: string;
  welcome_voucher?: string;
  status?: string;
  issued_at?: string;
}

interface RoarMemberCardVisualProps {
  card: IssuedMemberCardRecord;
  compact?: boolean;
  showActions?: boolean;
  onCopyCode?: (code: string) => void;
}

function getTierPalette(card: IssuedMemberCardRecord) {
  if (card.card_type === 'roar_neighbor') {
    const cleanTier = (card.tier_name || '')
      .replace(/^hàng xóm\s*[·\-–]\s*/i, '')
      .replace(/^roar neighbor\s*[·\-–]\s*/i, '')
      .trim();
    const clubTierLabel =
      cleanTier && !cleanTier.toLowerCase().includes('hàng xóm') && !cleanTier.toLowerCase().includes('neighbor')
        ? cleanTier.toUpperCase()
        : 'ROAR MEMBER';
    return {
      bg: 'from-[#2A1D15] via-[#3B261A] to-[#1D130E]',
      accent: '#E3B873',
      border: 'border-[#E3B873]/45',
      canvasStart: '#2A1D15',
      canvasMid: '#3B261A',
      canvasEnd: '#1D130E',
      labelVi: 'THẺ HÀNG XÓM · ROAR CLUB',
      labelEn: 'ROAR NEIGHBOR · CLUB PASS',
      subVi: `ĐẶC QUYỀN NỘI KHU · HẠNG ${clubTierLabel}`,
      subEn: `LOCAL ADD-ON · ${clubTierLabel}`,
      multiplier: '-12% · 0Đ SHIP',
    };
  }
  const tierLower = (card.tier_name || '').toLowerCase();
  if (tierLower.includes('reserve')) {
    return {
      bg: 'from-[#0E1310] via-[#1B241E] to-[#0A0E0C]',
      accent: '#DFC182',
      border: 'border-[#DFC182]/55',
      canvasStart: '#0E1310',
      canvasMid: '#1B241E',
      canvasEnd: '#0A0E0C',
      labelVi: 'THẺ THÀNH VIÊN ROAR CLUB',
      labelEn: 'ROAR CLUB MEMBERSHIP',
      subVi: 'HẠNG THƯỢNG HẠNG · RESERVE',
      subEn: 'SIGNATURE RESERVE TIER',
      multiplier: '2.0x PTS',
    };
  }
  if (tierLower.includes('gold')) {
    return {
      bg: 'from-[#362912] via-[#533E1B] to-[#231A0B]',
      accent: '#F0D59B',
      border: 'border-[#F0D59B]/55',
      canvasStart: '#362912',
      canvasMid: '#533E1B',
      canvasEnd: '#231A0B',
      labelVi: 'THẺ THÀNH VIÊN ROAR CLUB',
      labelEn: 'ROAR CLUB MEMBERSHIP',
      subVi: 'HẠNG VÀNG · GOLD MEMBER',
      subEn: 'ROAR GOLD MEMBER',
      multiplier: '1.5x PTS',
    };
  }
  if (tierLower.includes('silver')) {
    return {
      bg: 'from-[#1F2A26] via-[#2F4039] to-[#16201C]',
      accent: '#D6DFDB',
      border: 'border-[#D6DFDB]/45',
      canvasStart: '#1F2A26',
      canvasMid: '#2F4039',
      canvasEnd: '#16201C',
      labelVi: 'THẺ THÀNH VIÊN ROAR CLUB',
      labelEn: 'ROAR CLUB MEMBERSHIP',
      subVi: 'HẠNG BẠC · SILVER MEMBER',
      subEn: 'ROAR SILVER MEMBER',
      multiplier: '1.25x PTS',
    };
  }
  return {
    bg: 'from-[#003D25] via-[#00552B] to-[#002918]',
    accent: '#C6A667',
    border: 'border-[#C6A667]/45',
    canvasStart: '#003D25',
    canvasMid: '#00552B',
    canvasEnd: '#002918',
    labelVi: 'THẺ THÀNH VIÊN ROAR CLUB',
    labelEn: 'ROAR CLUB MEMBERSHIP',
    subVi: 'THÀNH VIÊN CHÍNH THỨC · HERITAGE',
    subEn: 'OFFICIAL HERITAGE MEMBER',
    multiplier: '1.0x PTS',
  };
}

export const RoarMemberCardVisual: React.FC<RoarMemberCardVisualProps> = ({
  card,
  compact = false,
  showActions = true,
  onCopyCode,
}) => {
  const { lang, t } = useI18n();
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);

  const palette = getTierPalette(card);
  const qrPayload =
    typeof window !== 'undefined'
      ? `${window.location.origin}/farm-membership?verify=${encodeURIComponent(card.card_number)}`
      : `ROAR:${card.card_number}`;

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(qrPayload, {
      width: 200,
      margin: 1,
      color: { dark: '#111111', light: '#FFFFFF' },
    })
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [qrPayload]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(card.card_number);
      setCopied(true);
      onCopyCode?.(card.card_number);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopyCode?.(card.card_number);
    }
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1040;
      canvas.height = 640;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Rounded card clip
      const r = 36;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(canvas.width - r, 0);
      ctx.quadraticCurveTo(canvas.width, 0, canvas.width, r);
      ctx.lineTo(canvas.width, canvas.height - r);
      ctx.quadraticCurveTo(canvas.width, canvas.height, canvas.width - r, canvas.height);
      ctx.lineTo(r, canvas.height);
      ctx.quadraticCurveTo(0, canvas.height, 0, canvas.height - r);
      ctx.lineTo(0, r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.closePath();
      ctx.clip();

      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, palette.canvasStart);
      grad.addColorStop(0.55, palette.canvasMid);
      grad.addColorStop(1, palette.canvasEnd);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Subtle architectural diagonal lines
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(880, 120, 260, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(880, 120, 340, 0, Math.PI * 2);
      ctx.stroke();

      // Gold frame hairline
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
      ctx.globalAlpha = 1;

      // Brand header
      ctx.fillStyle = palette.accent;
      ctx.font = 'bold 20px monospace';
      ctx.fillText(lang === 'vi' ? palette.labelVi : palette.labelEn, 58, 86);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 42px Georgia, serif';
      ctx.fillText('ROAR COFFEE®', 58, 140);

      ctx.fillStyle = 'rgba(248,245,239,0.75)';
      ctx.font = '600 18px sans-serif';
      ctx.fillText(lang === 'vi' ? palette.subVi : palette.subEn, 58, 174);

      // Embossed card serial
      ctx.fillStyle = palette.accent;
      ctx.font = 'bold 44px monospace';
      ctx.fillText(card.card_number, 58, 340);

      // Holder details
      ctx.fillStyle = 'rgba(248,245,239,0.65)';
      ctx.font = '600 16px sans-serif';
      ctx.fillText(lang === 'vi' ? 'CHỦ THẺ' : 'CARDHOLDER', 58, 425);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText((card.holder_name || 'ROAR MEMBER').toUpperCase().slice(0, 28), 58, 466);

      const metaLine =
        card.card_type === 'roar_neighbor'
          ? `${lang === 'vi' ? 'KHU VỰC' : 'AREA'}: ${card.neighborhood_area || 'Hàng Xóm ROAR'}`
          : `${lang === 'vi' ? 'HẠNG THẺ' : 'TIER'}: ${card.tier_name}  ·  ${palette.multiplier}`;
      ctx.fillStyle = palette.accent;
      ctx.font = '600 21px sans-serif';
      ctx.fillText(metaLine.slice(0, 44), 58, 522);

      ctx.fillStyle = 'rgba(248,245,239,0.68)';
      ctx.font = '500 18px monospace';
      ctx.fillText(`roarcoffee.vn  ·  ${card.favorite_drink || 'Phin Sữa Đá'}`, 58, 574);

      // QR Code box on right
      if (qrDataUrl) {
        const img = new Image();
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = qrDataUrl;
        });
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(772, 342, 204, 204);
        ctx.drawImage(img, 782, 352, 184, 184);
        ctx.fillStyle = 'rgba(248,245,239,0.75)';
        ctx.font = '600 15px monospace';
        ctx.fillText('SCAN AT ROAR BAR', 796, 574);
      }

      const link = document.createElement('a');
      link.download = `${card.card_number}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setExporting(false);
    }
  };

  const issuedDateLabel = card.issued_at
    ? new Date(card.issued_at.replace(' ', 'T') + (card.issued_at.includes('T') ? '' : 'Z')).toLocaleDateString(
        lang === 'vi' ? 'vi-VN' : 'en-US',
        { month: '2-digit', year: 'numeric' }
      )
    : new Date().toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', { month: '2-digit', year: 'numeric' });

  return (
    <div className="space-y-2.5">
      <div
        className={`relative rounded-2xl bg-gradient-to-br ${palette.bg} border ${palette.border} text-[#F8F5EF] overflow-hidden shadow-xl ${
          compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
        }`}
      >
        {/* Subtle decorative rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-28 w-72 h-72 rounded-full border border-white/5"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <p
              className="text-[10px] font-mono font-bold uppercase tracking-[0.2em] truncate"
              style={{ color: palette.accent }}
            >
              {lang === 'vi' ? palette.labelVi : palette.labelEn}
            </p>
            <p className={`${compact ? 'text-lg' : 'text-xl sm:text-2xl'} font-serif font-bold tracking-tight`}>
              ROAR COFFEE®
            </p>
            <p className="text-[10.5px] text-[#F8F5EF]/70 font-medium truncate">
              {lang === 'vi' ? palette.subVi : palette.subEn}
            </p>
          </div>

          <div className="text-right shrink-0 space-y-1">
            <div className="inline-flex items-center gap-1 text-[10px] font-mono font-bold" style={{ color: palette.accent }}>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{palette.multiplier}</span>
            </div>
            <p className="text-[10px] font-mono text-[#F8F5EF]/60">
              {t('Từ', 'Since')} {issuedDateLabel}
            </p>
          </div>
        </div>

        {/* Serial number */}
        <div className={`${compact ? 'my-4' : 'my-5 sm:my-6'} flex items-center justify-between gap-3`}>
          <div>
            <p className="text-[9.5px] font-mono uppercase tracking-[0.18em] text-[#F8F5EF]/55">
              {t('Mã định danh thẻ', 'Card Serial')}
            </p>
            <p
              className={`${compact ? 'text-base sm:text-lg' : 'text-lg sm:text-2xl'} font-mono font-bold tracking-[0.12em] tabular-nums`}
              style={{ color: palette.accent }}
            >
              {card.card_number}
            </p>
          </div>

          {qrDataUrl && (
            <div className="bg-white p-1.5 rounded-lg shadow-sm shrink-0">
              <img
                src={qrDataUrl}
                alt={`QR ${card.card_number}`}
                className={compact ? 'w-12 h-12' : 'w-14 h-14 sm:w-16 sm:h-16'}
              />
            </div>
          )}
        </div>

        {/* Holder Footer */}
        <div className="relative pt-3 border-t border-white/12 flex items-end justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-[9.5px] font-mono uppercase tracking-[0.16em] text-[#F8F5EF]/55">
              {t('Chủ thẻ', 'Cardholder')}
            </p>
            <p className="text-sm sm:text-base font-bold uppercase tracking-wide truncate">
              {card.holder_name || t('Thành Viên ROAR', 'ROAR Member')}
            </p>
            {card.card_type === 'roar_neighbor' && card.neighborhood_area ? (
              <p className="text-[11px] flex items-center gap-1 truncate" style={{ color: palette.accent }}>
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{card.neighborhood_area}</span>
              </p>
            ) : (
              <p className="text-[11px] text-[#F8F5EF]/75 truncate">
                {card.tier_name} · {card.favorite_drink || 'Phin Sữa Đá'}
              </p>
            )}
          </div>

          {card.welcome_voucher && (
            <div className="text-right shrink-0">
              <p className="text-[9px] font-mono uppercase text-[#F8F5EF]/55">
                {t('Mã đặc quyền', 'Privilege Code')}
              </p>
              <p className="text-xs font-mono font-bold" style={{ color: palette.accent }}>
                {card.welcome_voucher}
              </p>
            </div>
          )}
        </div>
      </div>

      {showActions && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t('Đã chép số thẻ', 'Copied Serial') : t('Chép số thẻ', 'Copy Serial')}</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? t('Đang xuất ảnh...', 'Exporting...') : t('Lưu ảnh thẻ PNG', 'Save Card PNG')}</span>
          </button>
        </div>
      )}
    </div>
  );
};
