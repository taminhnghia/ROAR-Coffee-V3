import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Newspaper,
  Search,
  Share2,
  TrendingUp,
} from 'lucide-react';
import { MediaImage } from '../components/MediaImage';
import { useI18n } from '../i18n/I18nContext';
import { resolveMediaUrl } from '../lib/media';
import { updateCustomSeoHead, upsertJsonLd } from '../lib/routeSeo';
import { fetchArticleBySlugWithFallback, fetchJournalWithFallback } from '../lib/staticFallback';
import { buildCanonicalShareUrl, copyShareText } from '../lib/socialShare';
import {
  isMarketNewsArticle,
  isPublishedArticleRecord,
  isSafeHttpReferenceUrl,
  normalizeMarketObservations,
  type MarketInstrumentType,
} from '../../shared/editorialStreams';

const INSTRUMENT_LABELS: Record<MarketInstrumentType, { vi: string; en: string }> = {
  arabica_futures: { vi: 'Arabica Kỳ hạn', en: 'Arabica Futures' },
  robusta_futures: { vi: 'Robusta Kỳ hạn', en: 'Robusta Futures' },
  vietnam_domestic: { vi: 'Nội địa Việt Nam', en: 'Vietnam Domestic' },
  culi: { vi: 'Culi', en: 'Culi / Peaberry' },
  other: { vi: 'Tham chiếu khác', en: 'Other Reference' },
};

function formatPublishedDate(raw: string | undefined, isEn: boolean): string {
  if (!raw) return isEn ? 'Editorial Release' : 'Bản tin ROAR';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return String(raw).slice(0, 10);
  return parsed.toLocaleDateString(isEn ? 'en-US' : 'vi-VN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatMarketPrice(article: any): string {
  if (article?.price_value === null || article?.price_value === undefined || article?.price_value === '') {
    return '';
  }
  const num = Number(article.price_value);
  if (!Number.isFinite(num)) return '';
  const currency = String(article.price_currency || 'USD').trim();
  const unit = String(article.price_unit || '').trim();
  const formatted = num.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return `${formatted} ${currency}${unit ? `/${unit}` : ''}`.trim();
}

function formatContractPeriod(article: any, isEn: boolean): string {
  const m = Number(article?.contract_month || 0);
  const y = Number(article?.contract_year || 0);
  if (m >= 1 && m <= 12 && y >= 2000 && y <= 2100) {
    return isEn ? `Contract ${String(m).padStart(2, '0')}/${y}` : `Kỳ hạn ${String(m).padStart(2, '0')}/${y}`;
  }
  if (y >= 2000 && y <= 2100) {
    return isEn ? `Contract ${y}` : `Kỳ hạn ${y}`;
  }
  return '';
}

function splitContentBlocks(content: string): Array<{ type: 'heading' | 'subheading' | 'bullet' | 'quote' | 'paragraph'; text: string }> {
  return String(content || '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .flatMap((block): Array<{ type: 'heading' | 'subheading' | 'bullet' | 'quote' | 'paragraph'; text: string }> => {
      if (block.startsWith('### ')) {
        return [{ type: 'subheading' as const, text: block.slice(4).trim() }];
      }
      if (block.startsWith('## ')) {
        return [{ type: 'heading' as const, text: block.slice(3).trim() }];
      }
      if (block.startsWith('# ')) {
        return [{ type: 'heading' as const, text: block.slice(2).trim() }];
      }
      if (block.startsWith('> ')) {
        return [{ type: 'quote' as const, text: block.slice(2).trim() }];
      }
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length > 0 && lines.every((l) => /^[-*•]\s+/.test(l))) {
        return lines.map((l) => ({ type: 'bullet' as const, text: l.replace(/^[-*•]\s+/, '').trim() }));
      }
      return [{ type: 'paragraph' as const, text: block }];
    });
}

export const MarketBulletinPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const isEn = lang === 'en';

  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams({ stream: 'market_news' });
    fetchJournalWithFallback(params)
      .then((list) => {
        if (cancelled) return;
        // Strict stream isolation: Market Bulletin accepts ONLY explicitly classified published market_news articles.
        const bulletins = (Array.isArray(list) ? list : [])
          .filter((a) => a && isMarketNewsArticle(a) && isPublishedArticleRecord(a))
          .sort((a, b) => {
            const da = Date.parse(a.bulletin_date || a.published_at || a.updated_at || '') || 0;
            const db = Date.parse(b.bulletin_date || b.published_at || b.updated_at || '') || 0;
            if (db !== da) return db - da;
            return Number(b.ordinal || 0) - Number(a.ordinal || 0);
          });
        setArticles(bulletins);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const title = isEn
      ? 'Coffee Market Bulletin | ROAR COFFEE®'
      : 'Bản Tin Thị Trường Cà Phê | ROAR COFFEE®';
    const description = isEn
      ? 'Daily coffee market bulletins, Robusta & Arabica contract reference dispatches, and verified source notes from ROAR COFFEE®.'
      : 'Bản tin thị trường cà phê chuyên biệt từ ROAR COFFEE®: diễn biến nguồn cung Robusta & Arabica, kỳ hạn tham chiếu và nguồn đối chiếu minh bạch.';
    const pathname = localePath('/ban-tin-thi-truong');
    updateCustomSeoHead({ title, description, pathname, type: 'website' });
    upsertJsonLd('roar-market-bulletin-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: buildCanonicalShareUrl(pathname),
      inLanguage: isEn ? 'en-US' : 'vi-VN',
      publisher: { '@type': 'Organization', name: 'ROAR COFFEE®' },
    });
    return () => {
      upsertJsonLd('roar-market-bulletin-jsonld', null);
    };
  }, [isEn, localePath]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter((a) =>
      `${a.title_vi || ''} ${a.title_en || ''} ${a.excerpt_vi || ''} ${a.excerpt_en || ''} ${a.bulletin_date || ''} ${a.source_label || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [articles, search]);

  const leadArticle = filtered[0] || null;
  const gridArticles = filtered.slice(1);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Editorial Header */}
      <header className="rounded-3xl bg-gradient-to-br from-[#062416] via-[#0B3521] to-[#17211B] border border-[#C6A667]/35 px-6 py-8 sm:px-10 sm:py-10 text-[#F8F5EF] space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C6A667]">
          <Newspaper className="w-3.5 h-3.5" />
          <span>{t('TÒA SOẠN ROAR COFFEE® · LUỒNG BẢN TIN THỊ TRƯỜNG ĐỘC LẬP', 'ROAR COFFEE® EDITORIAL · DEDICATED MARKET NEWS STREAM')}</span>
        </div>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              {t('Bản Tin Thị Trường Cà Phê', 'Coffee Market Bulletin')}
            </h1>
            <p className="text-sm sm:text-base text-[#F8F5EF]/80 leading-relaxed">
              {t(
                'Chuyên mục chỉ hiển thị các bản tin thị trường đã được kiểm duyệt QC và xuất bản chính thức (luồng market_news), tách biệt hoàn toàn với Tạp chí B001–B080 và ROAR Journey.',
                'This section exclusively displays QC-approved, explicitly published market news dispatches (market_news stream), strictly isolated from the B001–B080 Journal and ROAR Journey.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to={localePath('/gia-thi-truong')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6A667] text-[#062416] text-xs sm:text-sm font-semibold hover:bg-[#d4b679] transition-colors"
            >
              <TrendingUp className="w-4 h-4" />
              <span>{t('Xem Bảng Giá Thị Trường', 'View Live Market Prices')}</span>
            </Link>
            <Link
              to={localePath('/journal')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs sm:text-sm font-medium hover:bg-white/15 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>{t('Mở Tạp Chí ROAR', 'Open ROAR Journal')}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Count & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#003D25]/15 pb-4">
        <p className="text-xs sm:text-sm font-semibold text-[#003D25]">
          {t(
            `Bản tin thị trường đã xuất bản: ${articles.length}`,
            `Published market bulletins: ${articles.length}`
          )}
        </p>

        <label className="relative block w-full md:w-80">
          <Search className="w-4 h-4 text-[#003D25]/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Tìm ngày, kỳ hạn, từ khóa bản tin...', 'Search date, contract, bulletin keywords...')}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#003D25]/20 bg-white text-sm text-[#17211B] focus:outline-none focus:ring-2 focus:ring-[#003D25]/25"
          />
        </label>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 rounded-2xl bg-[#EFECE4] animate-pulse" />
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div
          className="rounded-3xl border border-[#003D25]/15 bg-white px-6 py-14 text-center space-y-4"
          data-testid="market-bulletin-empty-state"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#003D25]/8 text-[#003D25] mx-auto flex items-center justify-center">
            <Newspaper className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-xl mx-auto">
            <h2 className="text-xl sm:text-2xl font-bold text-[#003D25]">
              {t('Chưa có bản tin thị trường nào được xuất bản', 'No market bulletins published yet')}
            </h2>
            <p className="text-sm text-[#17211B]/70 leading-relaxed">
              {t(
                'Để đảm bảo tính minh bạch, trang này chỉ hiển thị bản tin thuộc luồng market_news đã hoàn tất quy trình QC và được xuất bản chính thức. Bạn có thể xem bảng giá tham khảo hoặc đọc Tạp chí Cà phê ROAR trong khi chờ bản tin mới.',
                'To keep editorial streams strictly separated, this page only lists market_news bulletins that have passed QC and been explicitly published. You can browse live market prices or read the ROAR Journal in the meantime.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to={localePath('/gia-thi-truong')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#003D25] text-white text-sm font-semibold hover:bg-[#002B1A] transition-colors"
            >
              <TrendingUp className="w-4 h-4" />
              <span>{t('Bảng giá thị trường', 'Market Prices')}</span>
            </Link>
            <Link
              to={localePath('/journal')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#003D25]/25 text-[#003D25] text-sm font-semibold hover:bg-[#F6F3EC] transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>{t('Tạp chí ROAR B001–B080', 'ROAR Journal B001–B080')}</span>
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#003D25]/15 bg-white p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#003D25]">
            {t('Không tìm thấy bản tin phù hợp', 'No matching bulletins found')}
          </p>
          <p className="text-sm text-[#17211B]/70">
            {t('Thử đổi từ khóa tìm kiếm để xem các bản tin đã xuất bản.', 'Try adjusting your search query to browse published bulletins.')}
          </p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="px-4 py-2 rounded-xl bg-[#003D25] text-white text-sm font-medium cursor-pointer"
          >
            {t('Xóa bộ lọc tìm kiếm', 'Clear search')}
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Featured Lead Card */}
          {leadArticle && (
            <Link
              to={localePath(`/ban-tin-thi-truong/${leadArticle.slug}`)}
              className="group grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden bg-white border border-[#003D25]/12 hover:border-[#003D25]/35 transition-colors shadow-sm"
            >
              <div className="lg:col-span-7 relative min-h-[260px] sm:min-h-[340px] bg-[#0B3521]">
                <MediaImage
                  imageKey={leadArticle.image_key || 'hero_roar_coffee'}
                  alt={isEn ? leadArticle.title_en || leadArticle.title_vi : leadArticle.title_vi}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                  priority
                />
              </div>
              <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="px-2.5 py-1 rounded-lg bg-[#003D25]/10 text-[#003D25]">
                      {t('Bản tin thị trường', 'Market News')}
                    </span>
                    <span className="text-[#17211B]/55 inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatPublishedDate(leadArticle.bulletin_date || leadArticle.published_at || leadArticle.updated_at, isEn)}
                    </span>
                  </div>
                  {(formatContractPeriod(leadArticle, isEn) || formatMarketPrice(leadArticle)) && (
                    <div className="flex flex-wrap gap-2 text-xs font-mono text-[#003D25]">
                      {formatContractPeriod(leadArticle, isEn) && (
                        <span>{formatContractPeriod(leadArticle, isEn)}</span>
                      )}
                      {formatMarketPrice(leadArticle) && (
                        <span className="font-bold">{formatMarketPrice(leadArticle)}</span>
                      )}
                    </div>
                  )}
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#17211B] leading-snug group-hover:text-[#003D25] transition-colors">
                    {isEn ? leadArticle.title_en || leadArticle.title_vi : leadArticle.title_vi}
                  </h2>
                  <p className="text-sm text-[#17211B]/75 leading-relaxed line-clamp-4">
                    {isEn ? leadArticle.excerpt_en || leadArticle.excerpt_vi : leadArticle.excerpt_vi}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-4 border-t border-[#003D25]/10 text-xs sm:text-sm">
                  <span className="text-[#17211B]/65 inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    {Number(leadArticle.read_minutes || 4)} {t('phút đọc', 'min read')}
                  </span>
                  <span className="font-semibold text-[#003D25] inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    {t('Đọc bản tin', 'Read dispatch')}
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </Link>
          )}

          {/* Responsive Article Grid */}
          {gridArticles.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {gridArticles.map((article) => {
                const title = isEn ? article.title_en || article.title_vi : article.title_vi;
                const excerpt = isEn ? article.excerpt_en || article.excerpt_vi : article.excerpt_vi;
                const priceLabel = formatMarketPrice(article);
                const contractLabel = formatContractPeriod(article, isEn);
                return (
                  <Link
                    key={article.slug}
                    to={localePath(`/ban-tin-thi-truong/${article.slug}`)}
                    className="group flex flex-col rounded-2xl overflow-hidden bg-white border border-[#003D25]/12 hover:border-[#003D25]/35 transition-colors shadow-sm"
                  >
                    <div className="aspect-[16/10] bg-[#EFECE4] overflow-hidden">
                      <MediaImage
                        imageKey={article.image_key || 'hero_roar_coffee'}
                        alt={title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                          <span className="text-[#003D25]">{t('Bản tin thị trường', 'Market News')}</span>
                          <span className="text-[#17211B]/55">
                            {formatPublishedDate(article.bulletin_date || article.published_at || article.updated_at, isEn)}
                          </span>
                        </div>
                        {(contractLabel || priceLabel) && (
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-mono text-[#003D25]">
                            {contractLabel && <span>{contractLabel}</span>}
                            {priceLabel && <span className="font-bold">{priceLabel}</span>}
                          </div>
                        )}
                        <h3 className="text-base sm:text-lg font-bold text-[#17211B] leading-snug group-hover:text-[#003D25] transition-colors line-clamp-2">
                          {title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#17211B]/70 line-clamp-3 leading-relaxed">
                          {excerpt}
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-3 border-t border-[#003D25]/10 text-xs text-[#17211B]/65">
                        <span>{article.author || 'ROAR Editorial'}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {Number(article.read_minutes || 4)} {t('phút', 'min')}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const MarketBulletinDetailPage: React.FC = () => {
  const { slug = '' } = useParams();
  const { lang, t, localePath } = useI18n();
  const isEn = lang === 'en';
  const [article, setArticle] = useState<any | null>(null);
  const [related, setRelated] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchArticleBySlugWithFallback(slug, { stream: 'market_news' })
      .then((res) => {
        if (cancelled) return;
        const candidate = res?.article || null;
        // Strict isolation: reject legacy Journal, ROAR Journey, draft, or unpublished records on Market Bulletin detail route.
        if (candidate && isMarketNewsArticle(candidate) && isPublishedArticleRecord(candidate)) {
          setArticle(candidate);
          setRelated(
            (Array.isArray(res?.related) ? res!.related : [])
              .filter((item) => item && isMarketNewsArticle(item) && isPublishedArticleRecord(item))
              .slice(0, 3)
          );
        } else {
          setArticle(null);
          setRelated([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!article) return;
    const title = `${isEn ? article.title_en || article.title_vi : article.title_vi} | ROAR COFFEE®`;
    const description = String(
      isEn ? article.excerpt_en || article.excerpt_vi : article.excerpt_vi
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 185);
    const pathname = localePath(`/ban-tin-thi-truong/${article.slug}`);
    const imageUrl = resolveMediaUrl(article.image_key || 'hero_roar_coffee');

    updateCustomSeoHead({
      title,
      description,
      pathname,
      type: 'article',
      imageUrl: imageUrl.startsWith('http') ? imageUrl : undefined,
    });
    upsertJsonLd('roar-market-bulletin-article-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: isEn ? article.title_en || article.title_vi : article.title_vi,
      description,
      url: buildCanonicalShareUrl(pathname),
      datePublished: article.published_at || article.bulletin_date || article.updated_at || undefined,
      dateModified: article.updated_at || article.published_at || undefined,
      author: {
        '@type': 'Organization',
        name: article.author || 'ROAR COFFEE® Editorial',
      },
      publisher: { '@type': 'Organization', name: 'ROAR COFFEE®' },
      mainEntityOfPage: buildCanonicalShareUrl(pathname),
    });
    return () => {
      upsertJsonLd('roar-market-bulletin-article-jsonld', null);
    };
  }, [article, isEn, localePath]);

  const handleCopyLink = async () => {
    const shareUrl = buildCanonicalShareUrl(localePath(`/ban-tin-thi-truong/${slug}`));
    const ok = await copyShareText(shareUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-8 w-40 rounded bg-[#EFECE4] animate-pulse" />
        <div className="h-80 rounded-3xl bg-[#EFECE4] animate-pulse" />
        <div className="space-y-3">
          <div className="h-4 w-full rounded bg-[#EFECE4] animate-pulse" />
          <div className="h-4 w-5/6 rounded bg-[#EFECE4] animate-pulse" />
          <div className="h-4 w-4/6 rounded bg-[#EFECE4] animate-pulse" />
        </div>
      </div>
    );
  }

  if (!article) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#003D25]">
          {t('Không tìm thấy bản tin thị trường', 'Market bulletin not found')}
        </h1>
        <p className="text-sm text-[#17211B]/70">
          {t(
            'Bản tin có thể đang ở trạng thái bản nháp, chờ duyệt QC, đã gỡ xuất bản hoặc thuộc luồng Tạp chí khác.',
            'This bulletin may be in draft, pending QC review, unpublished, or belong to another editorial stream.'
          )}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to={localePath('/ban-tin-thi-truong')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#003D25] text-white text-sm font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('Về Bản tin thị trường', 'Back to Market Bulletin')}</span>
          </Link>
          <Link
            to={localePath('/journal')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#003D25]/25 text-[#003D25] text-sm font-semibold"
          >
            {t('Tạp chí ROAR', 'ROAR Journal')}
          </Link>
        </div>
      </div>
    );
  }

  const title = isEn ? article.title_en || article.title_vi : article.title_vi;
  const excerpt = isEn ? article.excerpt_en || article.excerpt_vi : article.excerpt_vi;
  const bodyBlocks = splitContentBlocks(
    isEn ? article.content_en || article.content_vi : article.content_vi
  );
  const safeSourceUrl = isSafeHttpReferenceUrl(article.source_url);
  const priceLabel = formatMarketPrice(article);
  const contractLabel = formatContractPeriod(article, isEn);
  const observations = normalizeMarketObservations(
    article.market_observations ?? article.market_observations_json
  );
  const gallery: Array<{ imageKey?: string; image_key?: string; url?: string; captionVi?: string; caption_vi?: string; captionEn?: string; caption_en?: string }> =
    Array.isArray(article.gallery) ? article.gallery : [];

  return (
    <article className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={localePath('/ban-tin-thi-truong')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#003D25] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t('Bản tin thị trường', 'Market Bulletin')}</span>
        </Link>
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#003D25]/20 bg-white text-xs sm:text-sm font-medium text-[#003D25] hover:bg-[#F5F2EB] cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
          <span>{copied ? t('Đã sao chép liên kết', 'Link copied') : t('Sao chép liên kết', 'Copy link')}</span>
        </button>
      </div>

      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <span className="px-2.5 py-1 rounded-lg bg-[#003D25]/10 text-[#003D25]">
            {t('Bản tin thị trường', 'Market News')}
          </span>
          <span className="text-[#17211B]/60 inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatPublishedDate(article.bulletin_date || article.published_at || article.updated_at, isEn)}
          </span>
          <span className="text-[#17211B]/60 inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            {Number(article.read_minutes || 4)} {t('phút đọc', 'min read')}
          </span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-bold text-[#17211B] leading-tight">
          {title}
        </h1>
        {excerpt && (
          <p className="text-base sm:text-lg text-[#17211B]/75 leading-relaxed">
            {excerpt}
          </p>
        )}

        {(article.bulletin_date || contractLabel || priceLabel) && (
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl border border-[#003D25]/15 bg-[#F6F3EC] p-4 text-xs sm:text-sm">
            {article.bulletin_date && (
              <div>
                <dt className="text-[#17211B]/60">{t('Ngày quan sát', 'Observation date')}</dt>
                <dd className="font-mono font-semibold text-[#003D25]">
                  {article.bulletin_date}
                  {Number(article.ordinal || 0) > 0 ? ` (#${article.ordinal})` : ''}
                </dd>
              </div>
            )}
            {contractLabel && (
              <div>
                <dt className="text-[#17211B]/60">{t('Kỳ hạn hợp đồng', 'Contract period')}</dt>
                <dd className="font-mono font-semibold text-[#003D25]">{contractLabel}</dd>
              </div>
            )}
            {priceLabel && (
              <div>
                <dt className="text-[#17211B]/60">{t('Giá tham chiếu', 'Reference price')}</dt>
                <dd className="font-mono font-bold text-[#003D25]">{priceLabel}</dd>
              </div>
            )}
          </dl>
        )}

        {observations.length > 0 && (
          <section className="rounded-2xl border border-[#003D25]/15 bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-[#003D25]/10 bg-[#F6F3EC]">
              <h2 className="text-xs sm:text-sm font-bold text-[#003D25]">
                {t('Bảng ghi nhận thị trường chi tiết', 'Verified Market Observations')}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#003D25]/10 text-[11px] text-[#17211B]/60">
                    <th className="py-2.5 px-3 font-semibold">{t('Chỉ tiêu', 'Instrument')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('Kỳ hạn / Phiên', 'Contract / Session')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('Ngày quan sát', 'Obs. Date')}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{t('Giá / Khoảng giá', 'Price / Range')}</th>
                    <th className="py-2.5 px-3 font-semibold text-right">{t('Biến động', 'Change')}</th>
                    <th className="py-2.5 px-3 font-semibold">{t('Nguồn & Cutoff', 'Source & Cutoff')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#003D25]/8">
                  {observations.map((obs, idx) => {
                    const instLabel = INSTRUMENT_LABELS[obs.instrument_type] || INSTRUMENT_LABELS.other;
                    const priceText =
                      obs.price_min !== null && obs.price_max !== null
                        ? `${obs.price_min.toLocaleString('en-US', { maximumFractionDigits: 2 })}–${obs.price_max.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
                        : obs.price_value !== null
                          ? obs.price_value.toLocaleString('en-US', { maximumFractionDigits: 2 })
                          : '—';
                    const unitText = `${obs.currency}${obs.unit ? `/${obs.unit}` : ''}`.trim();
                    const contractText =
                      obs.contract_month && obs.contract_year
                        ? `${String(obs.contract_month).padStart(2, '0')}/${obs.contract_year}`
                        : obs.contract_year
                          ? String(obs.contract_year)
                          : '—';
                    const changeText =
                      obs.price_change !== null
                        ? `${obs.price_change > 0 ? '+' : ''}${obs.price_change.toLocaleString('en-US', { maximumFractionDigits: 2 })}${obs.price_change_pct !== null ? ` (${obs.price_change_pct > 0 ? '+' : ''}${obs.price_change_pct}%)` : ''}`
                        : obs.price_change_pct !== null
                          ? `${obs.price_change_pct > 0 ? '+' : ''}${obs.price_change_pct}%`
                          : '—';
                    return (
                      <tr key={obs.id || `${obs.instrument_type}-${idx}`}>
                        <td className="py-2.5 px-3 font-medium text-[#17211B]">
                          <div>{obs.label || (isEn ? instLabel.en : instLabel.vi)}</div>
                          <div className="text-[10px] text-[#17211B]/55">
                            {isEn ? instLabel.en : instLabel.vi}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#003D25]">
                          <div>{contractText}</div>
                          {obs.session_status && (
                            <div className="text-[10px] font-sans text-[#17211B]/60">{obs.session_status}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[#17211B]/80">
                          {obs.observation_date || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-right text-[#003D25]">
                          <div>{priceText}</div>
                          {priceText !== '—' && unitText && (
                            <div className="text-[10px] font-normal text-[#17211B]/60">{unitText}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-right text-[#17211B]/80">
                          {changeText}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-[#17211B]/75">
                          {obs.source_url ? (
                            <a
                              href={obs.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[#003D25] hover:underline"
                            >
                              {obs.source_label || obs.source_url}
                            </a>
                          ) : (
                            <span>{obs.source_label || '—'}</span>
                          )}
                          {obs.data_cutoff_at && (
                            <div className="font-mono text-[10px] text-[#17211B]/55">
                              {obs.data_cutoff_at}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <p className="text-xs sm:text-sm text-[#17211B]/60">
          {t('Biên tập:', 'By')}{' '}
          <span className="font-semibold text-[#17211B]/85">{article.author || 'ROAR COFFEE® Editorial'}</span>
        </p>
      </header>

      <div className="rounded-3xl overflow-hidden bg-[#0B3521] aspect-[16/9]">
        <MediaImage
          imageKey={article.image_key || 'hero_roar_coffee'}
          alt={title}
          className="w-full h-full object-cover"
          priority
        />
      </div>

      <div className="space-y-5 text-[15px] sm:text-base leading-relaxed text-[#1E2A23]">
        {bodyBlocks.map((block, idx) => {
          if (block.type === 'heading') {
            return (
              <h2 key={idx} className="text-xl sm:text-2xl font-bold text-[#003D25] pt-3">
                {block.text}
              </h2>
            );
          }
          if (block.type === 'subheading') {
            return (
              <h3 key={idx} className="text-lg font-bold text-[#003D25] pt-2">
                {block.text}
              </h3>
            );
          }
          if (block.type === 'quote') {
            return (
              <blockquote
                key={idx}
                className="border-l-4 border-[#C6A667] bg-[#F8F5EF] px-4 py-3 text-sm sm:text-base italic text-[#1E2A23]"
              >
                {block.text}
              </blockquote>
            );
          }
          if (block.type === 'bullet') {
            return (
              <p key={idx} className="pl-4 relative before:content-['•'] before:absolute before:left-0 before:text-[#003D25] before:font-bold">
                {block.text}
              </p>
            );
          }
          return <p key={idx}>{block.text}</p>;
        })}
      </div>

      {gallery.length > 0 && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {gallery.map((item, idx) => {
            const key = item.imageKey || item.image_key || item.url;
            if (!key) return null;
            const caption = isEn
              ? item.captionEn || item.caption_en || item.captionVi || item.caption_vi
              : item.captionVi || item.caption_vi || item.captionEn || item.caption_en;
            return (
              <figure key={idx} className="rounded-2xl overflow-hidden border border-[#003D25]/12 bg-white">
                <div className="aspect-[4/3] bg-[#EFECE4]">
                  <MediaImage imageKey={key} alt={caption || title} className="w-full h-full object-cover" />
                </div>
                {caption && (
                  <figcaption className="px-4 py-2.5 text-xs text-[#17211B]/70">{caption}</figcaption>
                )}
              </figure>
            );
          })}
        </section>
      )}

      {safeSourceUrl && (
        <aside className="rounded-2xl border border-[#003D25]/15 bg-[#F6F3EC] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-[#17211B]/80">
            <span className="font-semibold text-[#003D25]">{t('Nguồn tham khảo:', 'Source attribution:')}</span>{' '}
            {article.source_label || safeSourceUrl}
          </div>
          <a
            href={safeSourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#003D25] hover:underline"
          >
            <span>{t('Mở nguồn gốc', 'View source')}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </aside>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#003D25]/15 pt-6">
        <Link
          to={localePath('/gia-thi-truong')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#003D25] hover:underline"
        >
          <TrendingUp className="w-4 h-4" />
          <span>{t('Đối chiếu giá cà phê & hồ tiêu hôm nay', 'Compare today’s coffee & pepper prices')}</span>
        </Link>
        <Link
          to={localePath('/journal')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#17211B]/75 hover:text-[#003D25]"
        >
          <BookOpen className="w-4 h-4" />
          <span>{t('Xem Tạp chí ROAR B001–B080', 'Browse ROAR Journal B001–B080')}</span>
        </Link>
      </div>

      {related.length > 0 && (
        <section className="space-y-4 pt-4">
          <h2 className="text-xl font-bold text-[#003D25]">
            {t('Bản tin thị trường liên quan', 'Related market bulletins')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {related.map((item) => (
              <Link
                key={item.slug}
                to={localePath(`/ban-tin-thi-truong/${item.slug}`)}
                className="group rounded-2xl border border-[#003D25]/12 bg-white overflow-hidden hover:border-[#003D25]/35 transition-colors"
              >
                <div className="aspect-[16/10] bg-[#EFECE4]">
                  <MediaImage
                    imageKey={item.image_key || 'hero_roar_coffee'}
                    alt={isEn ? item.title_en || item.title_vi : item.title_vi}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
                <div className="p-4 space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#003D25]">
                    {formatPublishedDate(item.bulletin_date || item.published_at || item.updated_at, isEn)}
                  </p>
                  <h3 className="text-sm font-bold text-[#17211B] line-clamp-2 group-hover:text-[#003D25]">
                    {isEn ? item.title_en || item.title_vi : item.title_vi}
                  </h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
};
