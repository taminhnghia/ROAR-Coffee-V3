import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Download, ShieldAlert, ShieldCheck, Sparkles, XCircle } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { exportViralStoryCardPng } from '../lib/viralResultCardExporter';

interface ComparisonRow {
  criteriaVi: string;
  criteriaEn: string;
  roarVi: string;
  roarEn: string;
  chainVi: string;
  chainEn: string;
  adulteratedVi: string;
  adulteratedEn: string;
}

const MARKET_ROWS: ComparisonRow[] = [
  {
    criteriaVi: 'Chi phí thực tế / 1 ly',
    criteriaEn: 'Actual Cost / Cup',
    roarVi: '6.000₫ – 9.500₫ (tiết kiệm 80%)',
    roarEn: '6K – 9.5K VND (save 80%)',
    chainVi: '45.000₫ – 65.000₫ / ly',
    chainEn: '45K – 65K VND / cup',
    adulteratedVi: '4.000₫ – 7.000₫ (đánh đổi sức khỏe)',
    adulteratedEn: '4K – 7K VND (filler shortcuts)',
  },
  {
    criteriaVi: 'Calo (Eat-Clean / Giảm cân)',
    criteriaEn: 'Calories (Eat-Clean)',
    roarVi: '~2 kcal · 0 đường · 0 bơ',
    roarEn: '~2 kcal · 0 sugar · 0 butter',
    chainVi: '180 – 340 kcal (sữa đặc, syrup)',
    chainEn: '180 – 340 kcal (syrups & cream)',
    adulteratedVi: '45 – 120 kcal (bơ thực vật, caramel)',
    adulteratedEn: '45 – 120 kcal (margarine & caramel)',
  },
  {
    criteriaVi: 'Thành phần nguyên liệu',
    criteriaEn: 'Ingredients & Purity',
    roarVi: '100% hạt chín Tây Nguyên rang mộc',
    roarEn: '100% ripe Highland pure-roasted beans',
    chainVi: 'Hạt thương mại rang công nghiệp',
    chainEn: 'Commercial bulk-roasted blends',
    adulteratedVi: 'Pha trộn đậu nành, bắp cháy, hương liệu',
    adulteratedEn: 'Mixed with soy, charred corn & flavorings',
  },
  {
    criteriaVi: 'Độ êm dạ dày & tỉnh táo',
    criteriaEn: 'Stomach Comfort & Focus',
    roarVi: 'Tỉnh táo êm 4–6h, không cồn cào',
    roarEn: 'Clean 4–6h focus, gentle on stomach',
    chainVi: 'Dễ tăng đường huyết, nhanh tụt sức',
    chainEn: 'Sugar spike followed by midday crash',
    adulteratedVi: 'Dễ say, cồn cào, khé cổ, gắt hậu vị',
    adulteratedEn: 'Jitters, harsh throat & burnt aftertaste',
  },
  {
    criteriaVi: 'Độ tươi & kiểm chứng',
    criteriaEn: 'Freshness & Verification',
    roarVi: 'Rang mới 48h · Van 1 chiều · Đổi trả 7 ngày',
    roarEn: 'Roasted within 48h · 1-way valve · 7-day guarantee',
    chainVi: 'Lưu kho trung tâm 2–6 tháng',
    chainEn: 'Central warehouse stock (2–6 months)',
    adulteratedVi: 'Không rõ ngày rang, dễ ẩm mốc',
    adulteratedEn: 'No roast date, high oxidation risk',
  },
];

interface MarketComparisonMatrixProps {
  compact?: boolean;
  hideQuickBuyCta?: boolean;
}

export const MarketComparisonMatrix: React.FC<MarketComparisonMatrixProps> = ({
  compact = false,
  hideQuickBuyCta = false,
}) => {
  const { lang, t, localePath } = useI18n();
  const { setPendingVoucherCode, showToast } = useStore();
  const [exporting, setExporting] = useState(false);

  const handleExportInfographic = async () => {
    setExporting(true);
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
      await exportViralStoryCardPng({
        kicker: 'ROAR COFFEE® · BẢNG SO SÁNH THỰC TẾ 2026',
        title: 'ROAR Rang Mộc vs Quán 45K vs Cà Phê Tẩm',
        heroValue: '6.000₫',
        heroUnit: '1 LY SẠCH 2 KCAL · TIẾT KIỆM 80%',
        verdictBadge: '100% HẠT CHÍN · KHÔNG TẨM BƠ ĐẬU NÀNH',
        verdictTone: 'emerald',
        verdictSummary:
          'Cùng 1 ly cà phê sáng: Quán chuỗi 45K–65K (180–340 kcal), cà phê tẩm pha đậu nành gây cồn cào — còn ROAR rang mộc chỉ từ 6.000₫/ly, rang mới 48h.',
        metrics: [
          { label: 'ROAR Rang Mộc', value: '6K/ly · 2 kcal', accent: 'emerald' },
          { label: 'Quán Chuỗi', value: '45K–65K · 240 kcal', accent: 'amber' },
          { label: 'Cà Phê Tẩm', value: 'Pha bơ/đậu nành', accent: 'rose' },
        ],
        targetUrl: `${origin}/so-sanh-ca-phe`,
        voucherCode: 'ROARCOMBO15',
        voucherSubtitle: 'Giảm ngay 15% + Freeship khi chuyển sang cà phê sạch',
        ctaLine: 'Quét QR xem bảng so sánh & nhận ưu đãi 15%',
        fileSlug: 'roar-so-sanh-ca-phe-sach-vs-thi-truong',
      });
      showToast(
        t(
          'Đã tải Infographic 9:16! Chia sẻ ngay lên TikTok / Threads / Zalo nhé.',
          '9:16 Infographic downloaded! Ready to share on TikTok / Threads / Zalo.'
        )
      );
    } catch {
      showToast(t('Không thể xuất ảnh lúc này, thử lại sau.', 'Unable to export infographic right now.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className={`rounded-2xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 ${compact ? 'p-4 sm:p-6' : 'p-5 sm:p-8'} space-y-5`}>
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('SO SÁNH MINH BẠCH VỚI THỊ TRƯỜNG', 'TRANSPARENT MARKET BENCHMARK')}</span>
          </p>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#141A17] dark:text-white">
            {t(
              'ROAR Rang Mộc 100% vs Quán Chuỗi 45K vs Cà Phê Tẩm Chợ',
              'ROAR 100% Pure Roast vs 45K Cafe Chains vs Adulterated Coffee'
            )}
          </h2>
          <p className="text-xs sm:text-sm text-[#1A1A1A]/70 dark:text-[#F2EFE9]/70">
            {t(
              'Đặt lên bàn cân 5 chỉ số quan trọng nhất: giá mỗi ly, lượng calo Eat-Clean, độ sạch hạt và cảm giác dạ dày.',
              'Compare the 5 metrics that matter most: cost per cup, calories, bean purity, stomach comfort, and roast freshness.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportInfographic}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 text-[#E6CB8A]" />
            <span>
              {exporting
                ? t('Đang xuất ảnh 9:16...', 'Rendering 9:16...')
                : t('Tải Ảnh Infographic 9:16', 'Download 9:16 Infographic')}
            </span>
          </button>
          {!hideQuickBuyCta && (
            <Link
              to={localePath('/mua-ngay')}
              onClick={() => {
                setPendingVoucherCode('ROARCOMBO15');
                showToast(t('Đã áp sẵn mã ROARCOMBO15 (-15%)!', 'Pre-applied ROARCOMBO15 (-15%)!'));
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-extrabold transition-colors"
            >
              <span>{t('Đổi sang ROAR (-15%)', 'Switch to ROAR (-15%)')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      <div className="overflow-x-auto -mx-2 px-2">
        <table className="w-full min-w-[640px] text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#1A1A1A]/12 dark:border-white/12">
              <th className="py-3 pr-3 font-semibold text-[#1A1A1A]/65 dark:text-[#F2EFE9]/65 w-[22%]">
                {t('Tiêu chí đánh giá', 'Criteria')}
              </th>
              <th className="py-3 px-3.5 rounded-t-xl bg-[#00552B] text-white font-bold w-[28%]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#E6CB8A] shrink-0" />
                  <span>{t('ROAR COFFEE® Rang Mộc', 'ROAR® Pure Roast')}</span>
                </span>
              </th>
              <th className="py-3 px-3 font-bold text-[#1A1A1A]/85 dark:text-[#F2EFE9]/85 w-[25%]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>{t('Quán Chuỗi (45K–65K)', 'Cafe Chains (45K–65K)')}</span>
                </span>
              </th>
              <th className="py-3 pl-3 font-bold text-[#1A1A1A]/85 dark:text-[#F2EFE9]/85 w-[25%]">
                <span className="inline-flex items-center gap-1.5">
                  <XCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <span>{t('Cà Phê Tẩm / Trôi Nổi', 'Adulterated Coffee')}</span>
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A1A1A]/8 dark:divide-white/8">
            {MARKET_ROWS.map((row) => (
              <tr key={row.criteriaVi}>
                <td className="py-3 pr-3 font-semibold text-[#1A1A1A] dark:text-[#F2EFE9]">
                  {lang === 'vi' ? row.criteriaVi : row.criteriaEn}
                </td>
                <td className="py-3 px-3.5 bg-[#00552B]/8 dark:bg-[#00552B]/25 border-x border-[#00552B]/15 dark:border-[#C6A667]/20 font-semibold text-[#003D25] dark:text-[#F3D79B]">
                  <span className="inline-flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                    <span>{lang === 'vi' ? row.roarVi : row.roarEn}</span>
                  </span>
                </td>
                <td className="py-3 px-3 text-[#1A1A1A]/75 dark:text-[#F2EFE9]/75">
                  {lang === 'vi' ? row.chainVi : row.chainEn}
                </td>
                <td className="py-3 pl-3 text-rose-800/85 dark:text-rose-300/85">
                  {lang === 'vi' ? row.adulteratedVi : row.adulteratedEn}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
