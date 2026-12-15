import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Sparkles, Wrench } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { SEO_LANDING_HUBS } from '../lib/seoLandingCatalog';

interface SeoTopicClusterWidgetProps {
  topicHint?: string;
}

const CORE_VIRAL_TOOLS = [
  {
    path: '/tinh-calo-ly-ca-phe',
    labelVi: 'Tính Calo & Đường Ly Cà Phê (+ Mã 30K)',
    labelEn: 'Coffee Calorie & Sugar Calculator (+30K)',
    tags: 'calo đường giảm cân eat-clean sữa đá bạc xỉu dinh dưỡng sức khỏe',
  },
  {
    path: '/soi-nhan-ca-phe-sach',
    labelVi: 'Soi Nhãn Cà Phê Sạch Rang Mộc 30s (+ Mã 30K)',
    labelEn: '30s Clean Coffee Purity Decoder (+30K)',
    tags: 'rang mộc sạch nguyên chất đậu nành bơ tẩm kiểm định phin',
  },
  {
    path: '/so-sanh-chi-phi-1-ly',
    labelVi: 'Tính Tiền Tiết Kiệm Cà Phê 1 Năm (Quán vs Tự Pha)',
    labelEn: 'Annual Coffee Savings Calculator',
    tags: 'tiết kiệm văn phòng tự pha giá vốn phin giấy ngân sách',
  },
  {
    path: '/chon-may-pha-ca-phe',
    labelVi: 'Tư Vấn Chọn Máy Pha Espresso & Máy Xay Theo Ngân Sách',
    labelEn: 'Espresso Machine & Grinder Recommender',
    tags: 'espresso máy pha quán b2b crema xay barista',
  },
  {
    path: '/cham-diem-mat-bang-quan',
    labelVi: 'Chấm Điểm Mặt Bằng Mở Quán & Tính Điểm Hòa Vốn',
    labelEn: 'Café Site Location Scorecard',
    tags: 'mở quán mặt bằng kinh doanh f&b chi phí b2b',
  },
  {
    path: '/can-pha-che-bluetooth',
    labelVi: 'Cân Pha Chế Bluetooth & Biểu Đồ Tốc Độ Rót V60',
    labelEn: 'Bluetooth Coffee Scale & Flow-Rate Chart',
    tags: 'v60 pour-over arabica cầu đất chiết xuất nước pha',
  },
];

export const SeoTopicClusterWidget: React.FC<SeoTopicClusterWidgetProps> = ({ topicHint = '' }) => {
  const { t, lang, localePath } = useI18n();

  const { matchedHubs, matchedTools } = useMemo(() => {
    const q = topicHint.toLowerCase();
    const scoreText = (haystack: string) => {
      if (!q) return 0;
      const tokens = q.split(/[\s,./_-]+/).filter((w) => w.length >= 2);
      return tokens.reduce((acc, tok) => (haystack.toLowerCase().includes(tok) ? acc + 1 : acc), 0);
    };

    const hubs = [...SEO_LANDING_HUBS]
      .sort(
        (a, b) =>
          scoreText(`${b.keywordTagVi} ${b.slug} ${b.heroHeadingVi}`) -
          scoreText(`${a.keywordTagVi} ${a.slug} ${a.heroHeadingVi}`)
      )
      .slice(0, 3);

    const tools = [...CORE_VIRAL_TOOLS]
      .sort((a, b) => scoreText(`${b.labelVi} ${b.tags}`) - scoreText(`${a.labelVi} ${a.tags}`))
      .slice(0, 3);

    return { matchedHubs: hubs, matchedTools: tools };
  }, [topicHint]);

  return (
    <section
      aria-label="ROAR Coffee Topic Cluster"
      className="rounded-2xl bg-[#003D25] text-white p-5 sm:p-6 border border-[#C6A667]/30 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-[#C6A667] font-bold flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            {t('CHUYÊN TRANG & CÔNG CỤ CÙNG CHỦ ĐỀ', 'RELATED COFFEE HUBS & TOOLS')}
          </p>
          <h2 className="text-base sm:text-lg font-serif font-bold text-white mt-0.5">
            {t('Áp dụng ngay kiến thức bài viết vào tách cà phê của bạn', 'Put This Guide Into Practice')}
          </h2>
        </div>
        <Link
          to={localePath('/mua-ngay')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-bold shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t('Combo Rang Mộc -22%', 'Pure Roast Bundles -22%')}</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-200/80 font-semibold">
            {t('Chuyên trang chọn hạt phù hợp', 'Curated Buying Guides')}
          </p>
          <div className="space-y-1.5">
            {matchedHubs.map((hub) => (
              <Link
                key={hub.slug}
                to={localePath(hub.directPath)}
                className="group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 transition-colors"
              >
                <span className="text-xs font-semibold text-white group-hover:text-[#E5C98B] line-clamp-1">
                  {lang === 'en' ? hub.keywordTagEn : hub.keywordTagVi}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
              </Link>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-mono uppercase tracking-wider text-emerald-200/80 font-semibold flex items-center gap-1">
            <Wrench className="w-3 h-3 text-[#C6A667]" />
            {t('Công cụ tương tác miễn phí', 'Free Interactive Tools')}
          </p>
          <div className="space-y-1.5">
            {matchedTools.map((tool) => (
              <Link
                key={tool.path}
                to={localePath(tool.path)}
                className="group flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 transition-colors"
              >
                <span className="text-xs font-semibold text-white group-hover:text-[#E5C98B] line-clamp-1">
                  {lang === 'en' ? tool.labelEn : tool.labelVi}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
