import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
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

type BulletinTab = 'all' | 'market_news' | 'roar_journey';

function isSafeHttpUrl(raw?: string | null): boolean {
  const value = String(raw || '').trim();
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function classifySeries(article: any): 'market_news' | 'roar_journey' | 'journal' {
  const series = String(article?.series || '').trim().toLowerCase();
  const category = String(article?.category || '').trim().toLowerCase();
  const text = `${series} ${category}`;
  if (
    series === 'market-news' ||
    series === 'market_news' ||
    series === 'ban-tin-thi-truong' ||
    /market|news|price|bulletin|thi-truong|ban-tin|gia-ca-phe/.test(text)
  ) {
    return 'market_news';
  }
  if (
    series === 'roar-journey' ||
    series === 'roar_journey' ||
    /roar-journey|roar journey|journey|hanh-trinh|origin|farm/.test(text)
  ) {
    return 'roar_journey';
  }
  return 'journal';
}

function formatPublishedDate(raw: string | undefined, isEn: boolean): string {
  if (!raw) return isEn ? 'Editorial Archive' : 'Lưu trữ biên tập';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return String(raw).slice(0, 10);
  return parsed.toLocaleDateString(isEn ? 'en-US' : 'vi-VN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getSeriesLabel(
  kind: 'market_news' | 'roar_journey' | 'journal',
  t: (vi: string, en: string) => string
): string {
  if (kind === 'market_news') return t('Bản tin thị trường', 'Market News');
  if (kind === 'roar_journey') return t('ROAR Journey', 'ROAR Journey');
  return t('Tạp chí ROAR', 'ROAR Journal');
}

function splitContentBlocks(content: string): Array<{ type: 'heading' | 'paragraph'; text: string }> {
  return String(content || '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      if (block.startsWith('## ')) {
        return { type: 'heading' as const, text: block.slice(3).trim() };
      }
      if (block.startsWith('# ')) {
        return { type: 'heading' as const, text: block.slice(2).trim() };
      }
      return { type: 'paragraph' as const, text: block };
    });
}

export const MarketBulletinPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const isEn = lang === 'en';
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (() => {
    const raw = (searchParams.get('series') || 'all').toLowerCase();
    if (raw === 'market-news' || raw === 'market_news') return 'market_news';
    if (raw === 'roar-journey' || raw === 'roar_journey') return 'roar_journey';
    return 'all';
  })();

  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<BulletinTab>(initialTab);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchJournalWithFallback()
      .then((list) => {
        if (cancelled) return;
        const published = (Array.isArray(list) ? list : [])
          .filter((a) => a && (a.published === 1 || a.published === true))
          .sort((a, b) => {
            const da = Date.parse(a.published_at || a.updated_at || '') || 0;
            const db = Date.parse(b.published_at || b.updated_at || '') || 0;
            return db - da;
          });
        setArticles(published);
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
      ? 'Market Bulletin & ROAR Journey | ROAR COFFEE®'
      : 'Bản Tin Thị Trường & ROAR Journey | ROAR COFFEE®';
    const description = isEn
      ? 'Coffee market dispatches, Robusta & Arabica supply insights, and ROAR Journey field notes integrated with our editorial Journal.'
      : 'Tổng hợp bản tin thị trường cà phê, phân tích nguồn cung Robusta & Arabica và nhật ký ROAR Journey từ tòa soạn ROAR COFFEE®.';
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

  const seriesCounts = useMemo(() => {
    let marketNews = 0;
    let roarJourney = 0;
    for (const a of articles) {
      const kind = classifySeries(a);
      if (kind === 'market_news') marketNews += 1;
      if (kind === 'roar_journey') roarJourney += 1;
    }
    return {
      all: articles.length,
      market_news: marketNews,
      roar_journey: roarJourney,
    };
  }, [articles]);

  const { filtered, showingEditorialFallback } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchesQuery = (a: any) => {
      if (!q) return true;
      return `${a.title_vi || ''} ${a.title_en || ''} ${a.excerpt_vi || ''} ${a.excerpt_en || ''} ${a.category || ''} ${a.series || ''}`
        .toLowerCase()
        .includes(q);
    };

    const byTab = articles.filter((a) => {
      if (activeTab === 'all') return true;
      return classifySeries(a) === activeTab;
    });

    if (activeTab !== 'all' && byTab.length === 0 && articles.length > 0 && !q) {
      return {
        filtered: articles.slice(0, 9),
        showingEditorialFallback: true,
      };
    }

    return {
      filtered: byTab.filter(matchesQuery),
      showingEditorialFallback: false,
    };
  }, [articles, activeTab, search]);

  const leadArticle = filtered[0] || null;
  const gridArticles = filtered.slice(1);

  const handleTabChange = (next: BulletinTab) => {
    setActiveTab(next);
    const params = new URLSearchParams(searchParams);
    if (next === 'all') {
      params.delete('series');
    } else {
      params.set('series', next === 'market_news' ? 'market-news' : 'roar-journey');
    }
    setSearchParams(params, { replace: true });
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Editorial Header */}
      <header className="rounded-3xl bg-gradient-to-br from-[#062416] via-[#0B3521] to-[#17211B] border border-[#C6A667]/35 px-6 py-8 sm:px-10 sm:py-10 text-[#F8F5EF] space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C6A667]">
          <Newspaper className="w-3.5 h-3.5" />
          <span>{t('TÒA SOẠN ROAR COFFEE® · BẢN TIN & NHẬT KÝ HÀNH TRÌNH', 'ROAR COFFEE® EDITORIAL · MARKET & JOURNEY')}</span>
        </div>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white">
              {t('Bản Tin Thị Trường Cà Phê', 'Coffee Market Bulletin')}
            </h1>
            <p className="text-sm sm:text-base text-[#F8F5EF]/80 leading-relaxed">
              {t(
                'Cập nhật điểm tin thị trường cà phê trong nước & quốc tế, phân tích mùa vụ Tây Nguyên và câu chuyện thực địa thuộc chuỗi ROAR Journey — kết nối trực tiếp với kho bài viết Tạp chí ROAR.',
                'Curated dispatches covering Vietnam & global coffee market movements, Central Highlands harvest notes, and ROAR Journey field stories powered directly by our Journal CMS.'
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

      {/* Series Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#003D25]/15 pb-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('Lọc chuỗi bài viết', 'Filter bulletin series')}>
          {(
            [
              { id: 'all', label: t(`Tất cả (${seriesCounts.all})`, `All (${seriesCounts.all})`) },
              {
                id: 'market_news',
                label: t(`Bản tin thị trường (${seriesCounts.market_news})`, `Market News (${seriesCounts.market_news})`),
              },
              {
                id: 'roar_journey',
                label: `ROAR Journey (${seriesCounts.roar_journey})`,
              },
            ] as Array<{ id: BulletinTab; label: string }>
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#003D25] text-white'
                    : 'bg-[#EFECE4] text-[#003D25] hover:bg-[#E4DFD3]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <label className="relative block w-full md:w-72">
          <Search className="w-4 h-4 text-[#003D25]/50 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Tìm bản tin, vùng trồng, từ khóa...', 'Search bulletins, origins, keywords...')}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#003D25]/20 bg-white text-sm text-[#17211B] focus:outline-none focus:ring-2 focus:ring-[#003D25]/25"
          />
        </label>
      </div>

      {showingEditorialFallback && (
        <div className="rounded-2xl border border-[#C6A667]/40 bg-[#FBF7EC] px-5 py-3.5 text-xs sm:text-sm text-[#4A3B1B]">
          {t(
            'Chưa có bài mới được xuất bản riêng trong chuyên mục này — hiển thị các bài viết đã xuất bản gần nhất từ Tạp chí ROAR để bạn tham khảo.',
            'No articles have been published specifically under this series yet — displaying the latest published dispatches from the ROAR Journal editorial stream.'
          )}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 rounded-2xl bg-[#EFECE4] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#003D25]/15 bg-white p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#003D25]">
            {t('Không tìm thấy bản tin phù hợp', 'No matching bulletins found')}
          </p>
          <p className="text-sm text-[#17211B]/70">
            {t('Thử đổi từ khóa tìm kiếm hoặc chuyển về tất cả chuyên mục.', 'Try adjusting your search query or viewing all series.')}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              handleTabChange('all');
            }}
            className="px-4 py-2 rounded-xl bg-[#003D25] text-white text-sm font-medium cursor-pointer"
          >
            {t('Xem tất cả bài viết', 'View all articles')}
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
                  imageKey={leadArticle.image_key || 'journal_phin_ritual'}
                  alt={isEn ? leadArticle.title_en || leadArticle.title_vi : leadArticle.title_vi}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                  priority
                />
              </div>
              <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="px-2.5 py-1 rounded-lg bg-[#003D25]/10 text-[#003D25]">
                      {getSeriesLabel(classifySeries(leadArticle), t)}
                    </span>
                    <span className="text-[#17211B]/55 inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatPublishedDate(leadArticle.published_at || leadArticle.updated_at, isEn)}
                    </span>
                  </div>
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
                const kind = classifySeries(article);
                const title = isEn ? article.title_en || article.title_vi : article.title_vi;
                const excerpt = isEn ? article.excerpt_en || article.excerpt_vi : article.excerpt_vi;
                return (
                  <Link
                    key={article.slug}
                    to={localePath(`/ban-tin-thi-truong/${article.slug}`)}
                    className="group flex flex-col rounded-2xl overflow-hidden bg-white border border-[#003D25]/12 hover:border-[#003D25]/35 transition-colors shadow-sm"
                  >
                    <div className="aspect-[16/10] bg-[#EFECE4] overflow-hidden">
                      <MediaImage
                        imageKey={article.image_key || 'journal_phin_ritual'}
                        alt={title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                          <span className="text-[#003D25]">{getSeriesLabel(kind, t)}</span>
                          <span className="text-[#17211B]/55">
                            {formatPublishedDate(article.published_at || article.updated_at, isEn)}
                          </span>
                        </div>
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
    fetchArticleBySlugWithFallback(slug)
      .then((res) => {
        if (cancelled) return;
        setArticle(res?.article || null);
        setRelated(Array.isArray(res?.related) ? res!.related.slice(0, 3) : []);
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
    const imageUrl = resolveMediaUrl(article.image_key || 'journal_phin_ritual');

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
      datePublished: article.published_at || article.updated_at || undefined,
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
          {t('Không tìm thấy bản tin', 'Bulletin not found')}
        </h1>
        <p className="text-sm text-[#17211B]/70">
          {t(
            'Bài viết có thể đang ở trạng thái bản nháp, chờ duyệt QC hoặc đường dẫn không tồn tại.',
            'This dispatch may still be in draft, pending QC review, or the URL does not exist.'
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

  const kind = classifySeries(article);
  const title = isEn ? article.title_en || article.title_vi : article.title_vi;
  const excerpt = isEn ? article.excerpt_en || article.excerpt_vi : article.excerpt_vi;
  const bodyBlocks = splitContentBlocks(
    isEn ? article.content_en || article.content_vi : article.content_vi
  );
  const safeSourceUrl = isSafeHttpUrl(article.source_url) ? String(article.source_url).trim() : '';
  const gallery: Array<{ image_key?: string; url?: string; caption_vi?: string; caption_en?: string }> =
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
            {getSeriesLabel(kind, t)}
          </span>
          <span className="text-[#17211B]/60 inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {formatPublishedDate(article.published_at || article.updated_at, isEn)}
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
        <p className="text-xs sm:text-sm text-[#17211B]/60">
          {t('Biên tập:', 'By')}{' '}
          <span className="font-semibold text-[#17211B]/85">{article.author || 'ROAR COFFEE® Editorial'}</span>
        </p>
      </header>

      <div className="rounded-3xl overflow-hidden bg-[#0B3521] aspect-[16/9]">
        <MediaImage
          imageKey={article.image_key || 'journal_phin_ritual'}
          alt={title}
          className="w-full h-full object-cover"
          priority
        />
      </div>

      <div className="space-y-5 text-[15px] sm:text-base leading-relaxed text-[#1E2A23]">
        {bodyBlocks.map((block, idx) =>
          block.type === 'heading' ? (
            <h2 key={idx} className="text-xl sm:text-2xl font-bold text-[#003D25] pt-3">
              {block.text}
            </h2>
          ) : (
            <p key={idx}>{block.text}</p>
          )
        )}
      </div>

      {gallery.length > 0 && (
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {gallery.map((item, idx) => {
            const key = item.image_key || item.url;
            if (!key) return null;
            const caption = isEn ? item.caption_en || item.caption_vi : item.caption_vi || item.caption_en;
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
          to={localePath(`/journal/${article.slug}`)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#17211B]/75 hover:text-[#003D25]"
        >
          <BookOpen className="w-4 h-4" />
          <span>{t('Đọc bản đầy đủ trên Tạp chí ROAR', 'View in ROAR Journal')}</span>
        </Link>
      </div>

      {related.length > 0 && (
        <section className="space-y-4 pt-4">
          <h2 className="text-xl font-bold text-[#003D25]">
            {t('Bản tin liên quan', 'Related dispatches')}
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
                    imageKey={item.image_key || 'journal_phin_ritual'}
                    alt={isEn ? item.title_en || item.title_vi : item.title_vi}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                </div>
                <div className="p-4 space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#003D25]">
                    {getSeriesLabel(classifySeries(item), t)}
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
