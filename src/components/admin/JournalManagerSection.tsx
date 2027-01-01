import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  BookOpen,
  Camera,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Heading2,
  Heading3,
  Image as ImageIcon,
  ImagePlus,
  LayoutTemplate,
  List,
  Plus,
  Quote,
  RotateCcw,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import { resolveMediaUrl } from '../../lib/media';
import { localizeJournalCategory } from '../../lib/i18nHelpers';
import {
  getNodeBySlug,
  JOURNAL_PILLARS,
  type JournalChartType,
} from '../../lib/journalEcosystem';
import { getArticleEnrichment, type JournalFigure } from '../../lib/journalEnrichments';
import { useStore } from '../../context/StoreContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  buildCanonicalEditorialSlug,
  buildEditorialSharePacket,
  normalizeMarketObservations,
  parsePastedMarkdownOrWordText,
  resolveArticleStream,
  type EditorialStream,
  type EditorialWorkflowStatus,
  type MarketInstrumentType,
  type MarketObservation,
} from '../../../shared/editorialStreams';
import { MediaPickerModal, type MediaAssetRecord } from './MediaPickerModal';
import { BrewingHandbookManagerSection } from './BrewingHandbookManagerSection';

export interface JournalAdminArticle {
  id: number;
  slug: string;
  category: string;
  stream?: EditorialStream;
  series?: string;
  workflow_status?: EditorialWorkflowStatus;
  source_url?: string;
  source_label?: string;
  bulletin_date?: string;
  ordinal?: number;
  contract_month?: number | null;
  contract_year?: number | null;
  price_value?: number | null;
  price_currency?: string;
  price_unit?: string;
  market_observations?: MarketObservation[];
  market_observations_json?: string;
  revision_version?: number;
  qc_note?: string;
  qc_checked_by?: string;
  updated_at?: string;
  tags: string[];
  title_vi: string;
  title_en: string;
  excerpt_vi: string;
  excerpt_en: string;
  content_vi: string;
  content_en: string;
  author: string;
  read_minutes: number;
  image_key: string;
  gallery?: JournalFigure[];
  chart_type?: string;
  cms_edited?: number;
  published: number;
  published_at: string;
}

interface JournalManagerSectionProps {
  articles: JournalAdminArticle[];
  mediaAssets: MediaAssetRecord[];
  onRefresh: () => Promise<void> | void;
  onMediaUploaded: () => Promise<void> | void;
  onOpenPagesManager?: () => void;
}

const JOURNAL_CATEGORIES = [
  'Coffee knowledge',
  'Coffee processing',
  'Coffee varieties',
  'Brewing techniques',
  'Coffee origins',
  'market-news',
  'roar-journey',
];

const STREAM_LABELS: Record<EditorialStream, { vi: string; en: string }> = {
  journal: { vi: 'Journal (B001–B080)', en: 'Journal (B001–B080)' },
  roar_journey: { vi: 'ROAR Journey (CJ000–CJ150)', en: 'ROAR Journey (CJ000–CJ150)' },
  market_news: { vi: 'Bản tin Thị trường', en: 'Market Bulletin' },
};

const WORKFLOW_LABELS: Record<EditorialWorkflowStatus, { vi: string; en: string; cls: string }> = {
  draft: {
    vi: 'Bản nháp',
    en: 'Draft',
    cls: 'bg-amber-100 dark:bg-amber-900/45 text-amber-800 dark:text-amber-300',
  },
  qc_pending: {
    vi: 'Chờ QC',
    en: 'QC Pending',
    cls: 'bg-sky-100 dark:bg-sky-900/45 text-sky-800 dark:text-sky-300',
  },
  published: {
    vi: 'Đã xuất bản',
    en: 'Published',
    cls: 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300',
  },
  archived: {
    vi: 'Đã lưu trữ',
    en: 'Archived',
    cls: 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  },
};

function resolveWorkflowStatus(a: Pick<JournalAdminArticle, 'workflow_status' | 'published'>): EditorialWorkflowStatus {
  const wf = String(a.workflow_status || '').toLowerCase();
  if (wf === 'draft' || wf === 'qc_pending' || wf === 'published' || wf === 'archived') return wf;
  return a.published ? 'published' : 'draft';
}

const CHART_OPTIONS: Array<{ value: '' | 'none' | JournalChartType; labelVi: string; labelEn: string }> = [
  { value: '', labelVi: 'Tự động theo mã bài (Mặc định)', labelEn: 'Auto by Article Code (Default)' },
  { value: 'none', labelVi: 'Ẩn biểu đồ phân tích', labelEn: 'Hide Analytical Chart' },
  { value: 'coffee_history_timeline', labelVi: 'Dòng thời gian lịch sử cà phê', labelEn: 'Coffee History Timeline' },
  { value: 'coffee_botany_anatomy', labelVi: 'Cấu tạo giải phẫu trái cà phê', labelEn: 'Coffee Cherry Anatomy' },
  { value: 'species_comparison', labelVi: 'So sánh Arabica vs Robusta vs Liberica', labelEn: 'Species Comparison' },
  { value: 'global_coffee_belt', labelVi: 'Vành đai cà phê toàn cầu (Coffee Belt)', labelEn: 'Global Coffee Belt' },
  { value: 'altitude_variety_matrix', labelVi: 'Ma trận độ cao & giống cà phê', labelEn: 'Altitude & Variety Matrix' },
  { value: 'cherry_development_cycle', labelVi: 'Chu kỳ chín & tích lũy đường', labelEn: 'Cherry Ripening Cycle' },
  { value: 'processing_methods_diagram', labelVi: 'So sánh Natural / Honey / CBU Washed', labelEn: 'Processing Methods Comparison' },
  { value: 'screen_size_mm_chart', labelVi: 'Cỡ sàng ISO 4150 (S13–S18)', labelEn: 'ISO 4150 Screen Size Chart' },
  { value: 'roast_thermal_curve', labelVi: 'Đường cong nhiệt rang & Maillard', labelEn: 'Roast Thermal & Maillard Curve' },
  { value: 'roast_degree_spectrum', labelVi: 'Phổ mức rang Light → Dark (Agtron)', labelEn: 'Roast Degree Spectrum' },
  { value: 'degassing_co2_curve', labelVi: 'Biểu đồ xả khí CO₂ sau rang', labelEn: 'Post-Roast CO₂ Degassing Curve' },
  { value: 'sensory_cupping_wheel', labelVi: 'Vòng cảm quan & Cupping SCA', labelEn: 'SCA Sensory Cupping Profile' },
  { value: 'extraction_balance', labelVi: 'Biểu đồ cân bằng chiết xuất (TDS / EY%)', labelEn: 'Extraction Yield Balance' },
  { value: 'particle_grind_spectrum', labelVi: 'Phổ cỡ xay Phin / Pour-over / Espresso', labelEn: 'Grind Size Spectrum' },
  { value: 'water_mineral_balance', labelVi: 'Cân bằng khoáng chất nước pha (GH/KH)', labelEn: 'Brew Water Mineral Balance' },
  { value: 'caffeine_safety_curve', labelVi: 'Đường cong Caffeine & Ngưỡng khuyến nghị', labelEn: 'Caffeine & Intake Curve' },
  { value: 'vietnam_terroir_elevation', labelVi: 'Bản đồ độ cao vùng trồng Việt Nam', labelEn: 'Vietnam Terroir Elevation' },
  { value: 'moisture_aw_stability', labelVi: 'Độ ẩm & Hoạt độ nước (Aw) nhân xanh', labelEn: 'Moisture & Water Activity (Aw)' },
];

type PickerTarget =
  | { kind: 'cover' }
  | { kind: 'gallery_replace'; index: number }
  | { kind: 'gallery_add' }
  | { kind: 'inline_body'; lang: 'vi' | 'en' }
  | { kind: 'quick_list_cover'; article: JournalAdminArticle };

function toSafeSlugClient(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const JournalManagerSection: React.FC<JournalManagerSectionProps> = ({
  articles,
  mediaAssets,
  onRefresh,
  onMediaUploaded,
  onOpenPagesManager,
}) => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast, user } = useStore();

  // Explicit publish_posts check (never auto-grants to content_editor or unassigned admin)
  const canPublish = Boolean(
    user &&
      user.role === 'admin' &&
      (user.adminRole === 'super_admin' ||
        (Array.isArray(user.adminPermissions) && user.adminPermissions.includes('publish_posts')))
  );

  const [contentHub, setContentHub] = useState<'journal' | 'handbook'>('journal');
  const [handbookCount, setHandbookCount] = useState<number>(25);

  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editorTab, setEditorTab] = useState<'content' | 'gallery' | 'preview'>('content');

  // Paste Markdown / Word import panel
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [pasteRawText, setPasteRawText] = useState('');
  const [importStream, setImportStream] = useState<EditorialStream>('market_news');
  const [importBulletinDate, setImportBulletinDate] = useState('');
  const [importOrdinal, setImportOrdinal] = useState<number>(1);
  const [importContractMonth, setImportContractMonth] = useState<string>('');
  const [importContractYear, setImportContractYear] = useState<string>('');
  const [importPriceValue, setImportPriceValue] = useState<string>('');
  const [importPriceCurrency, setImportPriceCurrency] = useState('USD');
  const [importPriceUnit, setImportPriceUnit] = useState('USD/MT');
  const [importSourceUrl, setImportSourceUrl] = useState('');
  const [importSourceLabel, setImportSourceLabel] = useState('');
  const [importConfirmRevision, setImportConfirmRevision] = useState(false);
  const [importOverwriteCms, setImportOverwriteCms] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResultMsg, setImportResultMsg] = useState('');

  useEffect(() => {
    let active = true;
    apiFetch('/api/admin/brewing-handbook')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.articles)) {
          setHandbookCount(data.articles.length);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiFetch]);

  // List filters
  const [statusFilter, setStatusFilter] = useState<'all' | EditorialWorkflowStatus>('all');
  const [streamFilter, setStreamFilter] = useState<'all' | EditorialStream>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [pillarFilter, setPillarFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'code' | 'newest' | 'title'>('code');
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [quickSavingId, setQuickSavingId] = useState<number | null>(null);

  // Editor form states
  const [titleVi, setTitleVi] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [stream, setStream] = useState<EditorialStream>('journal');
  const [series, setSeries] = useState('');
  const [excerptVi, setExcerptVi] = useState('');
  const [contentVi, setContentVi] = useState('');
  const [showEnFields, setShowEnFields] = useState(false);
  const [titleEn, setTitleEn] = useState('');
  const [excerptEn, setExcerptEn] = useState('');
  const [contentEn, setContentEn] = useState('');
  const [category, setCategory] = useState('Coffee knowledge');
  const [author, setAuthor] = useState('Ban Biên Tập ROAR COFFEE');
  const [readMinutes, setReadMinutes] = useState(5);
  const [tagsText, setTagsText] = useState('');
  const [imageKey, setImageKey] = useState('hero_roar_coffee');
  const [galleryFigures, setGalleryFigures] = useState<JournalFigure[]>([]);
  const [chartType, setChartType] = useState<string>('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');
  const [bulletinDate, setBulletinDate] = useState('');
  const [ordinal, setOrdinal] = useState<number>(0);
  const [contractMonth, setContractMonth] = useState<string>('');
  const [contractYear, setContractYear] = useState<string>('');
  const [priceValue, setPriceValue] = useState<string>('');
  const [priceCurrency, setPriceCurrency] = useState('USD');
  const [priceUnit, setPriceUnit] = useState('USD/MT');
  const [marketObservations, setMarketObservations] = useState<MarketObservation[]>([]);
  const [uploadingCover, setUploadingCover] = useState(false);
  const coverUploadInputRef = useRef<HTMLInputElement | null>(null);
  const [qcNote, setQcNote] = useState('');
  const [qcCheckedBy, setQcCheckedBy] = useState('');
  const [revisionVersion, setRevisionVersion] = useState<number>(1);
  const [workflowStatus, setWorkflowStatus] = useState<EditorialWorkflowStatus>('draft');
  const [published, setPublished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  // Media picker state
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const bodyViRef = useRef<HTMLTextAreaElement | null>(null);
  const bodyEnRef = useRef<HTMLTextAreaElement | null>(null);

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = articles.filter((a) => {
      const wf = resolveWorkflowStatus(a);
      const artStream = resolveArticleStream({ stream: a.stream, series: a.series });
      if (statusFilter !== 'all' && wf !== statusFilter) return false;
      if (streamFilter !== 'all' && artStream !== streamFilter) return false;
      if (catFilter !== 'all' && a.category !== catFilter) return false;
      const node = getNodeBySlug(a.slug);
      if (pillarFilter !== 'all') {
        if (pillarFilter === 'custom') {
          if (node) return false;
        } else if (!node || node.pillarId !== pillarFilter) {
          return false;
        }
      }
      if (q) {
        const codeMatch = node?.code.toLowerCase().includes(q);
        return (
          Boolean(codeMatch) ||
          a.title_vi.toLowerCase().includes(q) ||
          a.title_en.toLowerCase().includes(q) ||
          a.slug.toLowerCase().includes(q) ||
          String(a.bulletin_date || '').includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'code') {
        const ca = getNodeBySlug(a.slug)?.code || 'Z999';
        const cb = getNodeBySlug(b.slug)?.code || 'Z999';
        if (ca !== cb) return ca.localeCompare(cb);
        return b.id - a.id;
      }
      if (sortBy === 'title') {
        return a.title_vi.localeCompare(b.title_vi, 'vi');
      }
      return b.id - a.id;
    });
  }, [articles, statusFilter, streamFilter, catFilter, pillarFilter, sortBy, search]);

  const activeNodeMeta = useMemo(() => getNodeBySlug(slug), [slug]);
  const parsedPaste = useMemo(() => parsePastedMarkdownOrWordText(pasteRawText), [pasteRawText]);

  const openCreateEditor = (defaultStream: EditorialStream = 'journal') => {
    setEditingId(null);
    setTitleVi('');
    setSlug('');
    setSlugTouched(false);
    setStream(defaultStream);
    setSeries(defaultStream === 'market_news' ? 'market-news' : defaultStream === 'roar_journey' ? 'roar-journey' : '');
    setExcerptVi('');
    setContentVi('');
    setTitleEn('');
    setExcerptEn('');
    setContentEn('');
    setShowEnFields(false);
    setCategory(defaultStream === 'market_news' ? 'market-news' : 'Coffee knowledge');
    setAuthor('Ban Biên Tập ROAR COFFEE');
    setReadMinutes(5);
    setTagsText('');
    setImageKey('hero_roar_coffee');
    setGalleryFigures([]);
    setChartType('');
    setSourceUrl('');
    setSourceLabel('');
    setBulletinDate(defaultStream === 'market_news' ? new Date().toISOString().slice(0, 10) : '');
    setOrdinal(defaultStream === 'market_news' ? 1 : 0);
    setContractMonth('');
    setContractYear('');
    setPriceValue('');
    setPriceCurrency('USD');
    setPriceUnit('USD/MT');
    setMarketObservations([]);
    setQcNote('');
    setQcCheckedBy('');
    setRevisionVersion(1);
    setWorkflowStatus('draft');
    setPublished(false);
    setEditorTab('content');
    setMode('edit');
  };

  const openEditEditor = (a: JournalAdminArticle) => {
    const artStream = resolveArticleStream({ stream: a.stream, series: a.series });
    const wf = resolveWorkflowStatus(a);
    setEditingId(a.id);
    setTitleVi(a.title_vi || '');
    setSlug(a.slug || '');
    setSlugTouched(true);
    setStream(artStream);
    setSeries(a.series || '');
    setExcerptVi(a.excerpt_vi || '');
    setContentVi(a.content_vi || '');
    setTitleEn(a.title_en || '');
    setExcerptEn(a.excerpt_en || '');
    setContentEn(a.content_en || '');
    setShowEnFields(false);
    setCategory(a.category || (artStream === 'market_news' ? 'market-news' : 'Coffee knowledge'));
    setAuthor(a.author || 'Ban Biên Tập ROAR COFFEE');
    setReadMinutes(Number(a.read_minutes || 5));
    setTagsText(Array.isArray(a.tags) ? a.tags.join(', ') : '');
    setImageKey(a.image_key || 'hero_roar_coffee');

    if (Array.isArray(a.gallery) && a.gallery.length > 0) {
      setGalleryFigures(a.gallery.map((g) => ({ ...g })));
    } else {
      const node = getNodeBySlug(a.slug);
      if (node) {
        const defaults = getArticleEnrichment(node, a.image_key).visualFigures;
        setGalleryFigures(defaults.map((g) => ({ ...g })));
      } else {
        setGalleryFigures([]);
      }
    }

    setChartType(a.chart_type || '');
    setSourceUrl(a.source_url || '');
    setSourceLabel(a.source_label || '');
    setBulletinDate(a.bulletin_date || '');
    setOrdinal(Number(a.ordinal || 0));
    setContractMonth(a.contract_month == null ? '' : String(a.contract_month));
    setContractYear(a.contract_year == null ? '' : String(a.contract_year));
    setPriceValue(a.price_value == null ? '' : String(a.price_value));
    setPriceCurrency(a.price_currency || 'USD');
    setPriceUnit(a.price_unit || '');
    setMarketObservations(normalizeMarketObservations(a.market_observations ?? a.market_observations_json));
    setQcNote(a.qc_note || '');
    setQcCheckedBy(a.qc_checked_by || '');
    setRevisionVersion(Number(a.revision_version || 1));
    setWorkflowStatus(wf);
    setPublished(wf === 'published');
    setEditorTab('content');
    setMode('edit');
  };

  const insertSnippet = (snippet: string, targetLang: 'vi' | 'en' = 'vi') => {
    const ref = targetLang === 'vi' ? bodyViRef.current : bodyEnRef.current;
    const current = targetLang === 'vi' ? contentVi : contentEn;
    const setter = targetLang === 'vi' ? setContentVi : setContentEn;

    if (!ref) {
      setter(current ? `${current}\n\n${snippet}` : snippet);
      return;
    }
    const start = ref.selectionStart ?? current.length;
    const end = ref.selectionEnd ?? current.length;
    const next = `${current.slice(0, start)}${snippet}${current.slice(end)}`;
    setter(next);
    window.setTimeout(() => {
      ref.focus();
      const pos = start + snippet.length;
      ref.setSelectionRange(pos, pos);
    }, 0);
  };

  const handleMediaPicked = async (val: string) => {
    if (!pickerTarget) return;

    if (pickerTarget.kind === 'cover') {
      setImageKey(val);
    } else if (pickerTarget.kind === 'gallery_replace') {
      setGalleryFigures((prev) =>
        prev.map((item, idx) => (idx === pickerTarget.index ? { ...item, imageKey: val } : item))
      );
    } else if (pickerTarget.kind === 'gallery_add') {
      setGalleryFigures((prev) => [
        ...prev,
        {
          imageKey: val,
          captionVi: t('Hình minh họa chuyên đề ROAR COFFEE.', 'ROAR COFFEE editorial illustration.'),
          captionEn: 'ROAR COFFEE editorial illustration.',
        },
      ]);
    } else if (pickerTarget.kind === 'inline_body') {
      const snippet = `\n![Mô tả hình ảnh minh họa](${val})\n`;
      insertSnippet(snippet, pickerTarget.lang);
      showToast(t('Đã chèn ảnh vào nội dung bài viết', 'Inserted image into article body'));
    } else if (pickerTarget.kind === 'quick_list_cover') {
      const targetArticle = pickerTarget.article;
      setQuickSavingId(targetArticle.id);
      try {
        const res = await apiFetch(`/api/admin/journal/${targetArticle.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image_key: val }),
        });
        if (res.ok) {
          showToast(t('Đã thay ảnh bìa bài viết ngay lập tức', 'Updated article cover image'));
          await onRefresh();
        } else {
          showToast(t('Không thể cập nhật ảnh bìa', 'Unable to update cover image'));
        }
      } finally {
        setQuickSavingId(null);
      }
    }
    setPickerTarget(null);
  };

  const moveGalleryItem = (index: number, direction: -1 | 1) => {
    setGalleryFigures((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
  };

  const handleResetGalleryToDefault = () => {
    if (!activeNodeMeta) {
      setGalleryFigures([]);
      return;
    }
    const defaults = getArticleEnrichment(activeNodeMeta, imageKey).visualFigures;
    setGalleryFigures(defaults.map((g) => ({ ...g })));
    showToast(t('Đã khôi phục bộ ảnh minh họa mặc định (nhấn Lưu để áp dụng)', 'Restored default figures (click Save to apply)'));
  };

  const handleSavePost = async () => {
    if (!titleVi.trim()) {
      showToast(t('Vui lòng nhập tiêu đề bài viết.', 'Article title is required.'));
      return;
    }
    setSaving(true);
    try {
      const tags = tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const cleanGallery = galleryFigures
        .filter((g) => Boolean(g.imageKey))
        .map((g) => ({
          imageKey: g.imageKey,
          captionVi: g.captionVi.trim(),
          captionEn: g.captionEn.trim() || g.captionVi.trim(),
        }));

      const canonicalSlug =
        slug.trim() ||
        buildCanonicalEditorialSlug({
          stream,
          bulletinDate,
          ordinal,
          title: titleVi,
        });

      const payload: Record<string, unknown> = {
        slug: canonicalSlug,
        stream,
        series:
          series.trim() ||
          (stream === 'market_news' ? 'market-news' : stream === 'roar_journey' ? 'roar-journey' : ''),
        category,
        tags,
        title_vi: titleVi.trim(),
        title_en: titleEn.trim() || titleVi.trim(),
        excerpt_vi: excerptVi.trim() || contentVi.trim().slice(0, 160),
        excerpt_en: excerptEn.trim() || contentEn.trim().slice(0, 160) || excerptVi.trim(),
        content_vi: contentVi.trim(),
        content_en: contentEn.trim() || contentVi.trim(),
        author: author.trim() || 'Ban Biên Tập ROAR COFFEE',
        read_minutes: Number(readMinutes || 5),
        image_key: imageKey,
        gallery: cleanGallery,
        chart_type: chartType,
        source_url: sourceUrl.trim(),
        source_label: sourceLabel.trim(),
        bulletin_date: bulletinDate,
        ordinal: Number(ordinal || 0),
        contract_month: contractMonth ? Number(contractMonth) : null,
        contract_year: contractYear ? Number(contractYear) : null,
        price_value: priceValue ? Number(priceValue) : null,
        price_currency: priceCurrency.trim() || 'USD',
        price_unit: priceUnit.trim(),
        market_observations: marketObservations,
        qc_note: qcNote.trim(),
      };
      // New articles always start in draft (published=false); workflow transitions happen via /workflow
      if (!editingId) {
        payload.workflow_status = 'draft';
        payload.published = false;
      }

      const url = editingId ? `/api/admin/journal/${editingId}` : '/api/admin/journal';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await apiFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể lưu bài viết.', 'Unable to save post.'));
        return;
      }
      showToast(
        editingId
          ? t('Đã lưu thay đổi bài viết', 'Saved article changes')
          : t('Đã tạo bản nháp mới — sẵn sàng gửi QC', 'Created draft — ready for QC')
      );
      await onRefresh();
      if (!editingId && d.id) {
        setEditingId(Number(d.id));
        setSlug(String(d.slug || canonicalSlug));
        setWorkflowStatus('draft');
        setPublished(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleWorkflowTransition = async (
    targetId: number,
    targetStatus: EditorialWorkflowStatus,
    note?: string
  ) => {
    setTransitioning(true);
    try {
      const res = await apiFetch(`/api/admin/journal/${targetId}/workflow`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetStatus, qc_note: note ?? qcNote }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể chuyển trạng thái bài viết.', 'Unable to transition article status.'));
        return;
      }
      const nextWf = (d.workflow_status || targetStatus) as EditorialWorkflowStatus;
      if (editingId === targetId) {
        setWorkflowStatus(nextWf);
        setPublished(nextWf === 'published');
      }
      showToast(
        `${t('Đã chuyển sang:', 'Moved to:')} ${lang === 'vi' ? WORKFLOW_LABELS[nextWf].vi : WORKFLOW_LABELS[nextWf].en}`
      );
      await onRefresh();
    } finally {
      setTransitioning(false);
    }
  };

  const handleImportPasted = async () => {
    if (!parsedPaste.titleVi || !parsedPaste.contentVi) {
      showToast(
        t('Vui lòng dán nội dung có dòng tiêu đề và phần thân bài viết.', 'Please paste content with a title and body.')
      );
      return;
    }
    setImporting(true);
    setImportResultMsg('');
    try {
      const effDate = importBulletinDate || parsedPaste.bulletinDate || '';
      const effSourceUrl = importSourceUrl.trim() || parsedPaste.sourceUrl;
      const effSourceLabel = importSourceLabel.trim() || parsedPaste.sourceLabel;
      const res = await apiFetch('/api/admin/journal/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmRevision: importConfirmRevision,
          overwriteCmsEdited: importOverwriteCms,
          articles: [
            {
              stream: importStream,
              series:
                importStream === 'market_news'
                  ? 'market-news'
                  : importStream === 'roar_journey'
                    ? 'roar-journey'
                    : '',
              category: importStream === 'market_news' ? 'market-news' : 'Coffee knowledge',
              title_vi: parsedPaste.titleVi,
              excerpt_vi: parsedPaste.excerptVi,
              content_vi: parsedPaste.contentVi,
              bulletin_date: effDate,
              ordinal: Number(importOrdinal || 0),
              contract_month: importContractMonth ? Number(importContractMonth) : null,
              contract_year: importContractYear ? Number(importContractYear) : null,
              price_value: importPriceValue ? Number(importPriceValue) : null,
              price_currency: importPriceCurrency.trim() || 'USD',
              price_unit: importPriceUnit.trim(),
              source_url: effSourceUrl,
              source_label: effSourceLabel,
            },
          ],
        }),
      });
      const d = await res.json().catch(() => ({}));
      const firstAction = d?.items?.[0]?.action || '';
      if (res.status === 409 && firstAction === 'requires_revision_confirmation') {
        const msg = t(
          'Bài bản tin đã xuất bản và có nội dung thay đổi. Hãy tick "Xác nhận tạo bản chỉnh sửa (revision)" để cập nhật.',
          'This published bulletin changed. Check "Confirm revision" to update it.'
        );
        setImportResultMsg(msg);
        showToast(msg);
        return;
      }
      if (!res.ok) {
        const msg = d.error || t('Nhập bản nháp thất bại.', 'Import failed.');
        setImportResultMsg(msg);
        showToast(msg);
        return;
      }
      const msg =
        firstAction === 'skipped_unchanged' || firstAction === 'unchanged'
          ? t('Nội dung trùng khớp hoàn toàn — giữ nguyên bản ghi hiện có (không tạo trùng).', 'Identical content — kept existing record (no duplicate).')
          : firstAction === 'skipped_cms_edited'
            ? t('Bài đã được biên tập trong CMS — tick "Ghi đè bài đã sửa" nếu muốn cập nhật.', 'Article was edited in CMS — check "Overwrite CMS edited" to update.')
            : firstAction === 'updated'
              ? t('Đã cập nhật bản chỉnh sửa mới cho bài viết.', 'Updated article revision.')
              : t('Đã nhập bản nháp mới (trạng thái Draft — chờ kiểm duyệt QC).', 'Imported new Draft — awaiting QC review.');
      setImportResultMsg(msg);
      showToast(msg);
      await onRefresh();
    } finally {
      setImporting(false);
    }
  };

  const handleTogglePublish = async (a: JournalAdminArticle) => {
    const cur = resolveWorkflowStatus(a);
    if (cur === 'published') {
      if (!canPublish) {
        showToast(t('Cần quyền publish_posts để gỡ xuất bản.', 'publish_posts permission required to unpublish.'));
        return;
      }
      await handleWorkflowTransition(a.id, 'draft');
    } else if (cur === 'qc_pending') {
      if (!canPublish) {
        showToast(t('Cần quyền publish_posts để xuất bản.', 'publish_posts permission required to publish.'));
        return;
      }
      await handleWorkflowTransition(a.id, 'published');
    } else {
      await handleWorkflowTransition(a.id, 'qc_pending');
    }
  };

  const handleDeletePost = async (id: number) => {
    const res = await apiFetch(`/api/admin/journal/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(t('Đã xóa bài viết', 'Deleted post'));
      setConfirmDeleteId(null);
      await onRefresh();
    }
  };

  const renderPreviewLines = (raw: string) => {
    return raw
      .split('\n')
      .filter((l) => l.trim().length > 0)
      .map((line, i) => {
        const trimmed = line.trim();
        const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (imgMatch) {
          const [, alt, src] = imgMatch;
          return (
            <figure key={i} className="my-3 rounded-lg overflow-hidden border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#1D2D26]">
              <img src={resolveMediaUrl(src)} alt={alt} className="w-full max-h-72 object-cover" />
              {alt && <figcaption className="px-3 py-2 text-[11px] italic text-slate-600 dark:text-slate-300">{alt}</figcaption>}
            </figure>
          );
        }
        if (trimmed.startsWith('## ')) {
          return (
            <h2 key={i} className="text-lg font-bold text-slate-900 dark:text-slate-50 pt-3">
              {trimmed.replace(/^##\s+/, '')}
            </h2>
          );
        }
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={i} className="text-sm font-bold text-[#00552B] dark:text-[#6EE7A8] pt-2">
              {trimmed.replace(/^###\s+/, '')}
            </h3>
          );
        }
        if (trimmed.startsWith('> ')) {
          return (
            <div key={i} className="rounded-lg bg-[#F8F5EF] dark:bg-[#1D2D26] border border-[#00552B]/20 px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-100">
              {trimmed.replace(/^>\s+/, '')}
            </div>
          );
        }
        return (
          <p key={i} className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {trimmed}
          </p>
        );
      });
  };

  const pickerTitle =
    pickerTarget?.kind === 'cover' || pickerTarget?.kind === 'quick_list_cover'
      ? t('Chọn hoặc tải ảnh bìa bài viết (Fig. 1)', 'Select or Upload Cover Image (Fig. 1)')
      : pickerTarget?.kind === 'inline_body'
        ? t('Chọn hoặc tải ảnh để chèn trực tiếp vào nội dung', 'Select or Upload Inline Article Image')
        : t('Chọn hoặc tải ảnh minh họa trong bài (Fig. 2 – Fig. 6)', 'Select or Upload Gallery Figure');

  const renderContentHubBar = () => (
    <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
        <button
          type="button"
          onClick={() => {
            setContentHub('journal');
            setMode('list');
          }}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors cursor-pointer ${
            contentHub === 'journal'
              ? 'bg-[#00552B] text-white'
              : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{t('Tạp chí Cà phê (B001–B050 & Bài tự viết)', 'Coffee Journal (B001–B050 & Custom)')}</span>
          <span
            className={`font-mono text-[11px] tabular-nums ${
              contentHub === 'journal' ? 'text-[#C6A667]' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {articles.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setContentHub('handbook');
            setMode('list');
          }}
          className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 transition-colors cursor-pointer ${
            contentHub === 'handbook'
              ? 'bg-[#00552B] text-white'
              : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>{t('Cẩm nang Pha chế (Hướng dẫn & Công thức)', 'Brewing Handbook Guides')}</span>
          <span
            className={`font-mono text-[11px] tabular-nums ${
              contentHub === 'handbook' ? 'text-[#C6A667]' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {handbookCount}
          </span>
        </button>
      </div>

      {onOpenPagesManager && (
        <button
          type="button"
          onClick={onOpenPagesManager}
          className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
          <span>{t('Trang con Website (Về ROAR, Vùng trồng, B2B, Chính sách) →', 'Website Subpages (About, Origins, B2B, Legal) →')}</span>
        </button>
      )}
    </div>
  );

  if (contentHub === 'handbook') {
    return (
      <div className="space-y-3 sm:space-y-4">
        {renderContentHubBar()}
        <BrewingHandbookManagerSection
          mediaAssets={mediaAssets}
          onMediaUploaded={onMediaUploaded}
          onCountChange={setHandbookCount}
        />
      </div>
    );
  }

  if (mode === 'edit') {
    return (
      <>
        <div className="space-y-4">
          {renderContentHubBar()}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#00552B] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {t('Quay lại danh sách toàn bộ bài viết', 'Back to All Articles')}
            </button>

            <div className="flex items-center gap-2 text-xs">
              {activeNodeMeta && (
                <span className="font-mono font-bold text-[#00552B] dark:text-[#6EE7A8]">{activeNodeMeta.code}</span>
              )}
              <span className="text-slate-400">·</span>
              <span className="font-mono text-slate-500 dark:text-slate-400">
                {editingId ? `${t('Đang sửa bài #', 'Editing #')}${editingId}` : t('Soạn bài viết mới', 'New Article')}
              </span>
              {editingId && published && (
                <Link
                  to={stream === 'market_news' ? `/ban-tin-thi-truong/${slug}` : `/journal/${slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#00552B] dark:text-[#6EE7A8] font-semibold hover:underline ml-2"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t('Xem thực tế', 'View Live')}</span>
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
            {/* Main Editorial Column */}
            <div className="lg:col-span-8 bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-hidden text-xs">
              {/* Sub-Navigation Tabs inside Editor */}
              <div className="flex items-center justify-between gap-2 px-4 sm:px-6 border-b border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#1D2D26]/70">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditorTab('content')}
                    className={`px-3.5 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      editorTab === 'content'
                        ? 'border-[#00552B] text-[#00552B] dark:text-[#6EE7A8] bg-white dark:bg-[#16221D]'
                        : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-50'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t('Nội dung bài viết', 'Article Content')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('gallery')}
                    className={`px-3.5 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      editorTab === 'gallery'
                        ? 'border-[#00552B] text-[#00552B] dark:text-[#6EE7A8] bg-white dark:bg-[#16221D]'
                        : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-50'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>
                      {t('Bộ ảnh minh họa', 'Gallery Figures')} ({galleryFigures.length})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('preview')}
                    className={`px-3.5 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      editorTab === 'preview'
                        ? 'border-[#00552B] text-[#00552B] dark:text-[#6EE7A8] bg-white dark:bg-[#16221D]'
                        : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-50'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t('Xem trước', 'Live Preview')}</span>
                  </button>
                </div>
              </div>

              {editorTab === 'content' && (
                <div className="p-4 sm:p-6 space-y-4">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      {t('Tiêu đề bài viết (Tiếng Việt) *', 'Post Title (VI) *')}
                    </label>
                    <input
                      type="text"
                      value={titleVi}
                      onChange={(e) => {
                        const val = e.target.value;
                        setTitleVi(val);
                        if (!slugTouched) setSlug(toSafeSlugClient(val));
                      }}
                      placeholder={t('Nhập tiêu đề bài viết...', 'Enter post title...')}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-slate-50"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      {t('Đường dẫn tĩnh (Slug SEO)', 'Permalink Slug')}
                    </label>
                    <div className="flex items-center border border-slate-200 dark:border-[#2C4238] rounded-lg overflow-hidden bg-slate-50 dark:bg-[#1D2D26]">
                      <span className="px-3 py-2 text-slate-500 dark:text-slate-400 font-mono border-r border-slate-200 dark:border-[#2C4238]">
                        {stream === 'market_news' ? '/ban-tin-thi-truong/' : '/journal/'}
                      </span>
                      <input
                        type="text"
                        value={slug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setSlug(e.target.value);
                        }}
                        placeholder="duong-dan-bai-viet"
                        className="flex-1 px-3 py-2 bg-white dark:bg-[#16221D] font-mono text-slate-800 dark:text-slate-100 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      {t('Tóm tắt ngắn (Hiển thị trên danh sách & SEO)', 'Excerpt (Summary & SEO)')}
                    </label>
                    <textarea
                      rows={2}
                      value={excerptVi}
                      onChange={(e) => setExcerptVi(e.target.value)}
                      placeholder={t('Đoạn mô tả súc tích thu hút người đọc...', 'Short concise excerpt...')}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3.5 py-2 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>

                  {/* Quick Formatting & Inline Image Toolbar */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="font-semibold text-slate-700 dark:text-slate-200">
                        {t('Nội dung chi tiết bài viết (Hỗ trợ Markdown & Chèn ảnh)', 'Article Body Content (Markdown & Inline Images)')}
                      </label>
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => insertSnippet('\n## Tiêu đề mục mới\n', 'vi')}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          title="Heading 2"
                        >
                          <Heading2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet('\n### Tiêu đề phụ\n', 'vi')}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          title="Heading 3"
                        >
                          <Heading3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet('\n> Ghi chú chuyên môn nổi bật từ ROAR COFFEE...\n', 'vi')}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          title="Callout"
                        >
                          <Quote className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => insertSnippet('\n- Ý chính 1\n- Ý chính 2\n', 'vi')}
                          className="px-2 py-1 rounded border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          title="Bullet list"
                        >
                          <List className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            insertSnippet(
                              '\n| Tiêu chí | Thông số chuẩn |\n| --- | --- |\n| Nhiệt độ nước | 92–94°C |\n',
                              'vi'
                            )
                          }
                          className="px-2 py-1 rounded border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          title="Comparison table"
                        >
                          <Table2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPickerTarget({ kind: 'inline_body', lang: 'vi' })}
                          className="px-2.5 py-1 rounded bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>{t('Chèn ảnh vào bài', 'Insert Image')}</span>
                        </button>
                      </div>
                    </div>

                    <textarea
                      ref={bodyViRef}
                      rows={15}
                      value={contentVi}
                      onChange={(e) => setContentVi(e.target.value)}
                      placeholder={t(
                        'Viết nội dung bài viết bằng Markdown (## Tiêu đề, > Ghi chú, ![Chú thích](url)...)',
                        'Write post content with Markdown (## Heading, > Callout, ![Caption](url)...)'
                      )}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3.5 py-2.5 leading-relaxed font-mono text-[12px]"
                    />
                  </div>

                  {/* Collapsible English Version */}
                  <div className="pt-2 border-t border-slate-100 dark:border-[#23352D]">
                    <button
                      type="button"
                      onClick={() => setShowEnFields(!showEnFields)}
                      className="text-xs font-semibold text-[#00552B] dark:text-[#6EE7A8] hover:underline cursor-pointer"
                    >
                      {showEnFields
                        ? t('▾ Ẩn nội dung bản dịch Tiếng Anh', '▾ Hide English Translation')
                        : t('▸ Mở rộng chỉnh sửa bản Tiếng Anh (song ngữ)', '▸ Expand English Translation Fields (bilingual)')}
                    </button>
                    {showEnFields && (
                      <div className="mt-4 space-y-3 bg-slate-50 dark:bg-[#1D2D26] p-4 rounded-xl border border-slate-200 dark:border-[#2C4238]">
                        <div>
                          <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">English Title</label>
                          <input
                            type="text"
                            value={titleEn}
                            onChange={(e) => setTitleEn(e.target.value)}
                            className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#23362E] dark:text-slate-50"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">English Excerpt</label>
                          <textarea
                            rows={2}
                            value={excerptEn}
                            onChange={(e) => setExcerptEn(e.target.value)}
                            className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#23362E] dark:text-slate-50"
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-semibold text-slate-700 dark:text-slate-200">English Content</label>
                            <button
                              type="button"
                              onClick={() => setPickerTarget({ kind: 'inline_body', lang: 'en' })}
                              className="px-2 py-1 rounded border border-[#00552B] text-[#00552B] dark:text-[#6EE7A8] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ImagePlus className="w-3 h-3" />
                              <span>Insert Image</span>
                            </button>
                          </div>
                          <textarea
                            ref={bodyEnRef}
                            rows={8}
                            value={contentEn}
                            onChange={(e) => setContentEn(e.target.value)}
                            className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#23362E] font-mono text-[12px] dark:text-slate-50"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {editorTab === 'gallery' && (
                <div className="p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-[#23352D]">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                        {t('Quản lý Bộ ảnh minh họa trong bài (Fig. 2 – Fig. 6+)', 'Inline Article Gallery Figures (Fig. 2 – Fig. 6+)')}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {t(
                          'Thay thế từng ảnh minh họa từ Thư viện hoặc Tải ảnh mới từ máy, sửa chú thích song ngữ và sắp xếp thứ tự hiển thị.',
                          'Replace any figure from the Media Library or upload new photos, customize bilingual captions, and reorder figures.'
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {activeNodeMeta && (
                        <button
                          type="button"
                          onClick={handleResetGalleryToDefault}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t('Ảnh mặc định', 'Reset Defaults')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPickerTarget({ kind: 'gallery_add' })}
                        className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{t('Thêm ảnh mới', 'Add Figure')}</span>
                      </button>
                    </div>
                  </div>

                  {galleryFigures.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#3E5C4E] p-8 text-center space-y-2.5 bg-slate-50 dark:bg-[#1D2D26]/50">
                      <ImageIcon className="w-8 h-8 mx-auto text-slate-300" />
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {t('Chưa có ảnh minh họa phụ. Nhấn "Thêm ảnh mới" để bổ sung bộ ảnh 4–6 hình cho bài viết.', 'No gallery figures configured yet. Click "Add Figure" to enrich this article.')}
                      </p>
                      <button
                        type="button"
                        onClick={() => setPickerTarget({ kind: 'gallery_add' })}
                        className="px-3.5 py-2 rounded-lg bg-[#00552B] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{t('Chọn / Tải ảnh minh họa đầu tiên', 'Add First Figure')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {galleryFigures.map((fig, idx) => (
                        <div
                          key={`${fig.imageKey}-${idx}`}
                          className="rounded-xl border border-slate-200 dark:border-[#2C4238] p-3 sm:p-3.5 flex flex-col sm:flex-row gap-3.5 bg-slate-50 dark:bg-[#1D2D26]/40"
                        >
                          <div className="w-full sm:w-36 aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] shrink-0 relative group">
                            <img
                              src={resolveMediaUrl(fig.imageKey)}
                              alt={fig.captionVi || `Fig ${idx + 2}`}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => setPickerTarget({ kind: 'gallery_replace', index: idx })}
                              className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white font-semibold text-xs cursor-pointer"
                            >
                              <Camera className="w-4 h-4" />
                              <span>{t('Thay ảnh', 'Replace')}</span>
                            </button>
                          </div>

                          <div className="flex-1 min-w-0 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-bold text-[#00552B] dark:text-[#6EE7A8]">
                                Fig. {idx + 2}{' '}
                                <span className="font-normal text-slate-400">
                                  ({idx < 2 ? t('Hiển thị đầu bài', 'Upper Gallery') : t('Hiển thị cuối bài', 'Lower Gallery')})
                                </span>
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setPickerTarget({ kind: 'gallery_replace', index: idx })}
                                  className="px-2 py-1 rounded border border-[#00552B]/30 text-[#00552B] dark:text-[#6EE7A8] hover:bg-[#00552B]/10 font-semibold cursor-pointer inline-flex items-center gap-1"
                                >
                                  <ImagePlus className="w-3 h-3" />
                                  <span>{t('Đổi ảnh', 'Swap')}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveGalleryItem(idx, -1)}
                                  className="p-1 rounded border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] disabled:opacity-35 cursor-pointer"
                                  title={t('Đưa lên', 'Move up')}
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === galleryFigures.length - 1}
                                  onClick={() => moveGalleryItem(idx, 1)}
                                  className="p-1 rounded border border-slate-200 dark:border-[#2C4238] hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] disabled:opacity-35 cursor-pointer"
                                  title={t('Đưa xuống', 'Move down')}
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setGalleryFigures((prev) => prev.filter((_, i) => i !== idx))}
                                  className="p-1 rounded border border-slate-200 dark:border-[#2C4238] hover:bg-red-50 dark:hover:bg-red-950/60 dark:bg-red-950/50 text-red-600 dark:text-red-400 cursor-pointer"
                                  title={t('Xóa ảnh này', 'Remove figure')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <input
                              type="text"
                              value={fig.captionVi}
                              onChange={(e) =>
                                setGalleryFigures((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, captionVi: e.target.value } : item))
                                )
                              }
                              placeholder={t('Chú thích ảnh (Tiếng Việt)...', 'Figure caption (VI)...')}
                              className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#16221D] text-slate-800 dark:text-slate-100"
                            />
                            <input
                              type="text"
                              value={fig.captionEn}
                              onChange={(e) =>
                                setGalleryFigures((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, captionEn: e.target.value } : item))
                                )
                              }
                              placeholder="Figure caption (English)..."
                              className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#16221D] text-slate-600 dark:text-slate-300"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {editorTab === 'preview' && (
                <div className="p-5 sm:p-7 space-y-4">
                  <div className="space-y-1.5 border-b border-slate-100 dark:border-[#23352D] pb-4">
                    <p className="text-[11px] font-mono text-[#00552B] dark:text-[#6EE7A8]">
                      {activeNodeMeta ? `${activeNodeMeta.code} · ` : ''}
                      {localizeJournalCategory(category, lang)} · {readMinutes} {t('phút đọc', 'min read')}
                    </p>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">{titleVi || t('(Chưa nhập tiêu đề)', '(Untitled)')}</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{excerptVi}</p>
                  </div>
                  <div className="max-w-lg mx-auto aspect-[16/10] rounded-xl overflow-hidden border border-slate-200 dark:border-[#2C4238]">
                    <img src={resolveMediaUrl(imageKey)} alt={titleVi} className="w-full h-full object-cover" />
                  </div>
                  <div className="space-y-3">{renderPreviewLines(contentVi)}</div>
                  {galleryFigures.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 dark:border-[#23352D] space-y-2">
                      <p className="text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 uppercase">
                        {t(`Bộ ảnh minh họa đi kèm (${galleryFigures.length} ảnh)`, `Attached Visual Figures (${galleryFigures.length})`)}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {galleryFigures.map((fig, idx) => (
                          <div key={idx} className="rounded-lg overflow-hidden border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#1D2D26]">
                            <img src={resolveMediaUrl(fig.imageKey)} alt={fig.captionVi} className="aspect-[4/3] w-full object-cover" />
                            <p className="p-2 text-[10px] text-slate-600 dark:text-slate-300 line-clamp-2">
                              Fig. {idx + 2} — {fig.captionVi}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Publish & Cover Image Sidebar */}
            <div className="lg:col-span-4 space-y-4 text-xs">
              <div className="bg-white dark:bg-[#16221D] p-5 rounded-xl border border-slate-200 dark:border-[#2C4238] space-y-3.5">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#23352D] pb-2.5">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    {t('Luồng biên tập & Xuất bản', 'Editorial Workflow & Publish')}
                  </h4>
                  <span className={`px-2 py-0.5 rounded font-semibold text-[11px] ${WORKFLOW_LABELS[workflowStatus].cls}`}>
                    {lang === 'vi' ? WORKFLOW_LABELS[workflowStatus].vi : WORKFLOW_LABELS[workflowStatus].en}
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {t('Luồng nội dung (Editorial Stream)', 'Editorial Stream')}
                  </label>
                  <select
                    value={stream}
                    onChange={(e) => {
                      const next = e.target.value as EditorialStream;
                      setStream(next);
                      if (next === 'market_news') {
                        setSeries('market-news');
                        setCategory('market-news');
                      } else if (next === 'roar_journey') {
                        setSeries('roar-journey');
                      }
                    }}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                  >
                    <option value="journal">{t('Journal (B001–B080)', 'Journal (B001–B080)')}</option>
                    <option value="roar_journey">{t('ROAR Journey (CJ000–CJ150)', 'ROAR Journey (CJ000–CJ150)')}</option>
                    <option value="market_news">{t('Bản tin Thị trường (market_news)', 'Market Bulletin (market_news)')}</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Chuyên mục', 'Category')}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                  >
                    {JOURNAL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {localizeJournalCategory(cat, lang)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-[#23352D]">
                  <p className="font-semibold text-slate-700 dark:text-slate-200">
                    {t('Nguồn tham chiếu', 'Source Reference')}
                  </p>
                  <input
                    type="text"
                    value={sourceLabel}
                    onChange={(e) => setSourceLabel(e.target.value)}
                    placeholder={t('Tên nguồn (VD: ICE Europe, VICOFA)', 'Source label (e.g. ICE Europe)')}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 dark:bg-[#23362E] dark:text-slate-50"
                  />
                  <input
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 font-mono text-[11px] dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>

                {stream === 'market_news' && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-[#23352D]">
                    <p className="font-semibold text-[#00552B] dark:text-[#6EE7A8]">
                      {t('Dữ liệu Bản tin Thị trường', 'Market Bulletin Metadata')}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">{t('Ngày quan sát', 'Observation Date')}</label>
                        <input
                          type="date"
                          value={bulletinDate}
                          onChange={(e) => setBulletinDate(e.target.value)}
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 font-mono text-[11px] dark:bg-[#23362E] dark:text-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">{t('Số thứ tự trong ngày', 'Daily Ordinal')}</label>
                        <input
                          type="number"
                          min={0}
                          max={99}
                          value={ordinal}
                          onChange={(e) => setOrdinal(Number(e.target.value))}
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 font-mono text-[11px] dark:bg-[#23362E] dark:text-slate-50"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">{t('Tháng kỳ hạn', 'Contract Month')}</label>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={contractMonth}
                          onChange={(e) => setContractMonth(e.target.value)}
                          placeholder="1–12"
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 font-mono text-[11px] dark:bg-[#23362E] dark:text-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">{t('Năm kỳ hạn', 'Contract Year')}</label>
                        <input
                          type="number"
                          min={2020}
                          max={2099}
                          value={contractYear}
                          onChange={(e) => setContractYear(e.target.value)}
                          placeholder="2026"
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 font-mono text-[11px] dark:bg-[#23362E] dark:text-slate-50"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-1">
                        <label className="block text-[11px] text-slate-500 mb-0.5">{t('Giá', 'Price')}</label>
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          value={priceValue}
                          onChange={(e) => setPriceValue(e.target.value)}
                          placeholder="4500"
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 font-mono text-[11px] dark:bg-[#23362E] dark:text-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">{t('Tiền tệ', 'Currency')}</label>
                        <input
                          type="text"
                          value={priceCurrency}
                          onChange={(e) => setPriceCurrency(e.target.value.toUpperCase())}
                          placeholder="USD"
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 font-mono text-[11px] dark:bg-[#23362E] dark:text-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 mb-0.5">{t('Đơn vị', 'Unit')}</label>
                        <input
                          type="text"
                          value={priceUnit}
                          onChange={(e) => setPriceUnit(e.target.value)}
                          placeholder="USD/MT"
                          className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 font-mono text-[11px] dark:bg-[#23362E] dark:text-slate-50"
                        />
                      </div>
                    </div>

                    {/* Multi-observation structured entries (Arabica, Robusta, Vietnam domestic, Culi) */}
                    <div className="pt-2 border-t border-slate-200 dark:border-[#2C4238] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                          {t(`Chỉ tiêu giá độc lập (${marketObservations.length})`, `Independent Observations (${marketObservations.length})`)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setMarketObservations((prev) => [
                              ...prev,
                              {
                                instrument_type: 'robusta_futures',
                                label: '',
                                contract_month: null,
                                contract_year: null,
                                observation_date: bulletinDate || '',
                                session_status: '',
                                currency: 'USD',
                                unit: 'MT',
                                price_value: null,
                                price_min: null,
                                price_max: null,
                                price_change: null,
                                price_change_pct: null,
                                source_label: '',
                                source_url: '',
                                data_cutoff_at: '',
                              },
                            ])
                          }
                          className="inline-flex items-center gap-1 rounded border border-[#00552B]/30 px-2 py-0.5 text-[10px] font-semibold text-[#00552B] dark:text-emerald-300 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> {t('Thêm chỉ tiêu', 'Add')}
                        </button>
                      </div>
                      {marketObservations.map((obs, idx) => (
                        <div key={obs.id || idx} className="rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] p-2 space-y-1.5 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={obs.instrument_type}
                              onChange={(e) => {
                                const val = e.target.value as MarketInstrumentType;
                                setMarketObservations((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, instrument_type: val } : row))
                                );
                              }}
                              className="flex-1 border border-slate-200 dark:border-[#2C4238] rounded px-1.5 py-1 text-[11px] dark:bg-[#23362E]"
                            >
                              <option value="arabica_futures">Arabica Futures</option>
                              <option value="robusta_futures">Robusta Futures</option>
                              <option value="vietnam_domestic">Vietnam Domestic</option>
                              <option value="culi">Culi</option>
                              <option value="other">Other</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => setMarketObservations((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer"
                              aria-label="Remove observation"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={obs.label}
                            onChange={(e) => {
                              const val = e.target.value;
                              setMarketObservations((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, label: val } : row))
                              );
                            }}
                            placeholder={t('Nhãn (VD: London Robusta Mar 2027)', 'Label (e.g. London Robusta Mar 2027)')}
                            className="w-full border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-[11px] dark:bg-[#23362E]"
                          />
                          <div className="grid grid-cols-3 gap-1">
                            <input
                              type="number"
                              min={1}
                              max={12}
                              value={obs.contract_month ?? ''}
                              onChange={(e) => {
                                const val = e.target.value ? Number(e.target.value) : null;
                                setMarketObservations((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, contract_month: val } : row))
                                );
                              }}
                              placeholder="MM"
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-1.5 py-1 font-mono text-[10px] dark:bg-[#23362E]"
                            />
                            <input
                              type="number"
                              min={2000}
                              max={2100}
                              value={obs.contract_year ?? ''}
                              onChange={(e) => {
                                const val = e.target.value ? Number(e.target.value) : null;
                                setMarketObservations((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, contract_year: val } : row))
                                );
                              }}
                              placeholder="YYYY"
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-1.5 py-1 font-mono text-[10px] dark:bg-[#23362E]"
                            />
                            <input
                              type="date"
                              value={obs.observation_date}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMarketObservations((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, observation_date: val } : row))
                                );
                              }}
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-1 py-1 font-mono text-[10px] dark:bg-[#23362E]"
                            />
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            <input
                              type="number"
                              step="any"
                              value={obs.price_value ?? ''}
                              onChange={(e) => {
                                const val = e.target.value === '' ? null : Number(e.target.value);
                                setMarketObservations((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, price_value: val } : row))
                                );
                              }}
                              placeholder={t('Giá', 'Price')}
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-1.5 py-1 font-mono text-[10px] dark:bg-[#23362E]"
                            />
                            <input
                              type="number"
                              step="any"
                              value={obs.price_change ?? ''}
                              onChange={(e) => {
                                const val = e.target.value === '' ? null : Number(e.target.value);
                                setMarketObservations((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, price_change: val } : row))
                                );
                              }}
                              placeholder={t('+/-', 'Chg')}
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-1.5 py-1 font-mono text-[10px] dark:bg-[#23362E]"
                            />
                            <input
                              type="text"
                              value={obs.unit}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMarketObservations((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, unit: val } : row))
                                );
                              }}
                              placeholder="MT / kg"
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-1.5 py-1 font-mono text-[10px] dark:bg-[#23362E]"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            <input
                              type="text"
                              value={obs.source_label}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMarketObservations((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, source_label: val } : row))
                                );
                              }}
                              placeholder={t('Nguồn xác minh', 'Source label')}
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-1.5 py-1 text-[10px] dark:bg-[#23362E]"
                            />
                            <input
                              type="text"
                              value={obs.data_cutoff_at}
                              onChange={(e) => {
                                const val = e.target.value;
                                setMarketObservations((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, data_cutoff_at: val } : row))
                                );
                              }}
                              placeholder="Cutoff ISO"
                              className="border border-slate-200 dark:border-[#2C4238] rounded px-1.5 py-1 font-mono text-[10px] dark:bg-[#23362E]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1 inline-flex items-center gap-1">
                    <BarChart3 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#6EE7A8]" />
                    <span>{t('Biểu đồ phân tích trong bài', 'Analytical Chart')}</span>
                  </label>
                  <select
                    value={chartType}
                    onChange={(e) => setChartType(e.target.value)}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                  >
                    {CHART_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {lang === 'vi' ? opt.labelVi : opt.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Tác giả', 'Author')}</label>
                    <input
                      type="text"
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">{t('Thời gian đọc (phút)', 'Read Time (min)')}</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={readMinutes}
                      onChange={(e) => setReadMinutes(Number(e.target.value))}
                      className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-2 font-mono tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    {t('Thẻ bài viết (cách nhau dấu phẩy)', 'Tags (comma-separated)')}
                  </label>
                  <input
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="Robusta, Phin, Rang Xay"
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-[#23352D] space-y-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-200">
                    {t('Ghi chú QC nội bộ', 'Internal QC Note')}
                  </label>
                  <textarea
                    rows={2}
                    value={qcNote}
                    onChange={(e) => setQcNote(e.target.value)}
                    placeholder={t('Ghi chú kiểm chứng số liệu / nguồn...', 'Fact-check / source note...')}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 dark:bg-[#23362E] dark:text-slate-50"
                  />
                  {editingId && (
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Rev v{revisionVersion}
                      {qcCheckedBy ? ` · QC: ${qcCheckedBy}` : ''}
                    </p>
                  )}
                </div>

                <div className="pt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSavePost}
                    className="w-full py-2.5 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {saving
                        ? t('Đang lưu...', 'Saving...')
                        : editingId
                          ? t('Lưu thay đổi (giữ trạng thái)', 'Save Changes')
                          : t('Lưu bản nháp mới (Draft)', 'Save New Draft')}
                    </span>
                  </button>

                  {editingId && (
                    <div className="grid grid-cols-1 gap-1.5 pt-1 border-t border-slate-100 dark:border-[#23352D]">
                      {workflowStatus === 'draft' && (
                        <button
                          type="button"
                          disabled={transitioning}
                          onClick={() => handleWorkflowTransition(editingId, 'qc_pending')}
                          className="w-full py-2 bg-sky-700 hover:bg-sky-800 text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                        >
                          {t('Gửi kiểm duyệt QC (Draft → QC)', 'Submit for QC (Draft → QC)')}
                        </button>
                      )}
                      {workflowStatus === 'qc_pending' && (
                        <>
                          <button
                            type="button"
                            disabled={transitioning || !canPublish}
                            onClick={() => handleWorkflowTransition(editingId, 'published')}
                            title={
                              canPublish
                                ? undefined
                                : t('Cần quyền publish_posts để xuất bản', 'publish_posts permission required')
                            }
                            className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            {canPublish
                              ? t('Xuất bản chính thức (QC → Published)', 'Publish Live (QC → Published)')
                              : t('Xuất bản (cần quyền publish_posts)', 'Publish (requires publish_posts)')}
                          </button>
                          <button
                            type="button"
                            disabled={transitioning}
                            onClick={() => handleWorkflowTransition(editingId, 'draft')}
                            className="w-full py-1.5 bg-slate-100 dark:bg-[#22342C] hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-semibold rounded-lg cursor-pointer"
                          >
                            {t('Trả về bản nháp', 'Return to Draft')}
                          </button>
                        </>
                      )}
                      {workflowStatus === 'published' && (
                        <button
                          type="button"
                          disabled={transitioning || !canPublish}
                          onClick={() => handleWorkflowTransition(editingId, 'draft')}
                          className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          {canPublish
                            ? t('Gỡ xuất bản (Published → Draft)', 'Unpublish (Published → Draft)')
                            : t('Gỡ xuất bản (cần quyền publish_posts)', 'Unpublish (requires publish_posts)')}
                        </button>
                      )}
                      {workflowStatus === 'archived' && (
                        <button
                          type="button"
                          disabled={transitioning}
                          onClick={() => handleWorkflowTransition(editingId, 'draft')}
                          className="w-full py-2 bg-slate-100 dark:bg-[#22342C] hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-semibold rounded-lg cursor-pointer"
                        >
                          {t('Khôi phục về bản nháp', 'Restore to Draft')}
                        </button>
                      )}
                      {workflowStatus !== 'archived' && (workflowStatus !== 'published' || canPublish) && (
                        <button
                          type="button"
                          disabled={transitioning}
                          onClick={() => handleWorkflowTransition(editingId, 'archived')}
                          className="w-full py-1.5 border border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300 font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-[#1D2D26] cursor-pointer"
                        >
                          {t('Lưu trữ bài viết', 'Archive')}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Manual Facebook Share & Canonical URL Helper (zero auto-publishing) */}
                {(() => {
                  const share = buildEditorialSharePacket({
                    stream,
                    slug,
                    titleVi,
                    titleEn,
                    excerptVi,
                    excerptEn,
                    bulletinDate,
                    sourceLabel,
                    sourceUrl,
                    marketObservations,
                    published,
                    workflowStatus,
                  });
                  return (
                    <div className="pt-3 border-t border-slate-100 dark:border-[#2C4238] space-y-2 text-[11px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {t('Chia sẻ thủ công Facebook', 'Manual Facebook Share')}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-mono text-[9.5px] ${
                            share.readyToShare
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                              : 'bg-slate-100 text-slate-600 dark:bg-[#22342C] dark:text-slate-300'
                          }`}
                        >
                          {share.readyToShare ? t('Sẵn sàng', 'Ready') : t('Chờ xuất bản', 'Draft/QC')}
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-slate-500 dark:text-slate-400 break-all">
                        {share.canonicalUrl}
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(share.canonicalUrl);
                            showToast(t('Đã sao chép URL chính thức.', 'Canonical URL copied.'));
                          }}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1D2D26] font-semibold cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{t('Copy URL', 'Copy URL')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(lang === 'en' ? share.captionEn : share.captionVi);
                            showToast(t('Đã sao chép nội dung đăng Facebook.', 'Facebook caption copied.'));
                          }}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{t('Copy bài FB', 'Copy FB Post')}</span>
                        </button>
                      </div>
                      <a
                        href={share.facebookPageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#00552B] dark:text-[#6EE7A8] hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{t('Mở Fanpage ROAR Coffee', 'Open ROAR Coffee Facebook')}</span>
                      </a>
                    </div>
                  );
                })()}
              </div>

              {/* Featured Cover Image Box (Fig. 1) */}
              <div className="bg-white dark:bg-[#16221D] p-5 rounded-xl border border-slate-200 dark:border-[#2C4238] space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50">{t('Ảnh bìa bài viết (Fig. 1)', 'Cover Image (Fig. 1)')}</h4>
                  <span className="text-[11px] font-mono text-slate-400">16:10</span>
                </div>
                <div className="aspect-[16/10] rounded-lg bg-slate-100 dark:bg-[#22342C] overflow-hidden border border-slate-200 dark:border-[#2C4238]">
                  <img
                    src={resolveMediaUrl(imageKey)}
                    alt={titleVi || 'Featured article'}
                    className="w-full h-full object-cover"
                  />
                </div>
                <input
                  ref={coverUploadInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    if (file.size > 5 * 1024 * 1024) {
                      showToast(t('Ảnh tối đa 5 MB.', 'Maximum image size is 5 MB.'));
                      return;
                    }
                    setUploadingCover(true);
                    try {
                      const dataUrl = await new Promise<string>((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onload = () => resolve(String(reader.result || ''));
                        reader.onerror = () => reject(new Error('read_error'));
                        reader.readAsDataURL(file);
                      });
                      const res = await apiFetch('/api/admin/journal/media', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          filename: file.name,
                          mimeType: file.type,
                          base64Data: dataUrl,
                          stream,
                          articleId: editingId ?? undefined,
                        }),
                      });
                      const d = await res.json().catch(() => ({}));
                      if (!res.ok || !d.url) {
                        showToast(
                          d.error ||
                            t(
                              'Không thể tải lên kho ảnh private (cần Supabase Storage).',
                              'Private editorial storage upload unavailable.'
                            )
                        );
                        return;
                      }
                      setImageKey(String(d.url));
                      showToast(t('Đã tải ảnh bìa vào kho private.', 'Cover uploaded to private storage.'));
                    } catch {
                      showToast(t('Lỗi đọc tệp ảnh.', 'Failed to read image file.'));
                    } finally {
                      setUploadingCover(false);
                    }
                  }}
                />
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerTarget({ kind: 'cover' })}
                    className="w-full py-2 px-3 border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] rounded-lg font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
                    <span>{t('Chọn ảnh bìa từ kho Media', 'Choose Cover from Media Library')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingCover}
                    onClick={() => coverUploadInputRef.current?.click()}
                    className="w-full py-2 px-3 border border-[#00552B]/30 bg-[#00552B]/5 hover:bg-[#00552B]/10 text-[#00552B] dark:text-emerald-300 rounded-lg font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>
                      {uploadingCover
                        ? t('Đang tải lên kho private...', 'Uploading to private storage...')
                        : t('Tải ảnh bìa mới (Private Storage)', 'Upload Cover (Private Storage)')}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <MediaPickerModal
          open={pickerTarget !== null}
          onClose={() => setPickerTarget(null)}
          mediaAssets={mediaAssets}
          onMediaUploaded={onMediaUploaded}
          title={pickerTitle}
          onSelect={handleMediaPicked}
        />
      </>
    );
  }

  return (
    <>
      <div className="space-y-3 sm:space-y-4">
        {renderContentHubBar()}
        {/* Top Action & Filter Bar */}
        <div className="bg-white dark:bg-[#16221D] p-3.5 sm:p-4 rounded-xl border border-slate-200 dark:border-[#2C4238] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 text-xs overflow-x-auto pb-0.5 sm:pb-0 no-scrollbar">
              {[
                { id: 'all', label: `${t('Tất cả', 'All')} (${articles.length})` },
                { id: 'draft', label: `${t('Nháp', 'Draft')} (${articles.filter((a) => resolveWorkflowStatus(a) === 'draft').length})` },
                { id: 'qc_pending', label: `${t('Chờ QC', 'QC')} (${articles.filter((a) => resolveWorkflowStatus(a) === 'qc_pending').length})` },
                { id: 'published', label: `${t('Xuất bản', 'Published')} (${articles.filter((a) => resolveWorkflowStatus(a) === 'published').length})` },
                { id: 'archived', label: `${t('Lưu trữ', 'Archived')} (${articles.filter((a) => resolveWorkflowStatus(a) === 'archived').length})` },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id as any)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === st.id ? 'bg-[#00552B] text-white' : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2D453A]'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('Tìm mã B001–B080, tiêu đề...', 'Search B001–B080, title...')}
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 dark:border-[#2C4238] rounded-lg w-full sm:w-56 dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowImportPanel((v) => !v)}
                className="px-3 py-1.5 sm:py-2 border border-[#00552B] text-[#00552B] dark:text-[#6EE7A8] text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('Dán Markdown / Word', 'Paste Markdown / Word')}
              </button>
              <button
                type="button"
                onClick={() => openCreateEditor(streamFilter === 'all' ? 'journal' : streamFilter)}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('Viết bài mới', 'Add Post')}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-100 dark:border-[#23352D]">
            <select
              value={streamFilter}
              onChange={(e) => setStreamFilter(e.target.value as any)}
              className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] text-slate-700 dark:text-slate-200 font-semibold"
            >
              <option value="all">{t('Mọi luồng nội dung', 'All Editorial Streams')}</option>
              <option value="journal">{t('Journal (B001–B080)', 'Journal (B001–B080)')}</option>
              <option value="roar_journey">{t('ROAR Journey (CJ000–CJ150)', 'ROAR Journey (CJ000–CJ150)')}</option>
              <option value="market_news">{t('Bản tin Thị trường', 'Market Bulletin')}</option>
            </select>

            <select
              value={pillarFilter}
              onChange={(e) => setPillarFilter(e.target.value)}
              className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] text-slate-700 dark:text-slate-200"
            >
              <option value="all">{t('Tất cả 10 Chuyên đề (B001–B050)', 'All 10 Pillars (B001–B050)')}</option>
              {JOURNAL_PILLARS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id}. {lang === 'vi' ? p.nameVi : p.nameEn} ({p.codeRange})
                </option>
              ))}
              <option value="custom">{t('Bài viết mới thêm ngoài B001–B050', 'Custom Added Posts')}</option>
            </select>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] text-slate-700 dark:text-slate-200"
            >
              <option value="all">{t('Tất cả chuyên mục', 'All Categories')}</option>
              {JOURNAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {localizeJournalCategory(c, lang)}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] text-slate-700 dark:text-slate-200"
            >
              <option value="code">{t('Sắp xếp: Mã bài B001 → B080', 'Sort: Code B001 → B080')}</option>
              <option value="newest">{t('Sắp xếp: Mới nhất', 'Sort: Newest')}</option>
              <option value="title">{t('Sắp xếp: Tiêu đề A–Z', 'Sort: Title A–Z')}</option>
            </select>

            <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-auto hidden sm:inline">
              {canPublish
                ? t('Quyền: Biên tập + Xuất bản', 'Role: Editor + Publisher')
                : t('Quyền: Nháp & QC (cần publish_posts để xuất bản)', 'Role: Draft & QC (publish_posts required to publish)')}
            </span>
          </div>

          {showImportPanel && (
            <div className="mt-3 p-4 rounded-xl border border-[#00552B]/25 bg-[#F8F5EF]/60 dark:bg-[#1D2D26] space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900 dark:text-slate-50">
                  {t('Nhập nhanh Markdown / Văn bản Word (luôn lưu ở trạng thái Draft)', 'Quick Paste Markdown / Word (always imported as Draft)')}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowImportPanel(false)}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {t('Đóng', 'Close')}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">{t('Luồng bài', 'Stream')}</label>
                  <select
                    value={importStream}
                    onChange={(e) => setImportStream(e.target.value as EditorialStream)}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 bg-white dark:bg-[#23362E]"
                  >
                    <option value="market_news">{t('Bản tin Thị trường', 'Market Bulletin')}</option>
                    <option value="roar_journey">ROAR Journey</option>
                    <option value="journal">Journal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">{t('Ngày bản tin', 'Observation Date')}</label>
                  <input
                    type="date"
                    value={importBulletinDate}
                    onChange={(e) => setImportBulletinDate(e.target.value)}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 bg-white dark:bg-[#23362E] font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">{t('Số thứ tự/ngày', 'Daily Ordinal')}</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={importOrdinal}
                    onChange={(e) => setImportOrdinal(Number(e.target.value))}
                    className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-2 py-1.5 bg-white dark:bg-[#23362E] font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">{t('Kỳ hạn (T/N)', 'Contract (M/Y)')}</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      min={1}
                      max={12}
                      placeholder="M"
                      value={importContractMonth}
                      onChange={(e) => setImportContractMonth(e.target.value)}
                      className="w-1/2 border border-slate-200 dark:border-[#2C4238] rounded-lg px-1.5 py-1.5 bg-white dark:bg-[#23362E] font-mono text-[11px]"
                    />
                    <input
                      type="number"
                      min={2020}
                      max={2099}
                      placeholder="YYYY"
                      value={importContractYear}
                      onChange={(e) => setImportContractYear(e.target.value)}
                      className="w-1/2 border border-slate-200 dark:border-[#2C4238] rounded-lg px-1.5 py-1.5 bg-white dark:bg-[#23362E] font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input
                  type="number"
                  step="0.01"
                  placeholder={t('Giá (VD: 4520)', 'Price (e.g. 4520)')}
                  value={importPriceValue}
                  onChange={(e) => setImportPriceValue(e.target.value)}
                  className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] font-mono text-[11px]"
                />
                <input
                  type="text"
                  placeholder="USD"
                  value={importPriceCurrency}
                  onChange={(e) => setImportPriceCurrency(e.target.value.toUpperCase())}
                  className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] font-mono text-[11px]"
                />
                <input
                  type="text"
                  placeholder="USD/MT"
                  value={importPriceUnit}
                  onChange={(e) => setImportPriceUnit(e.target.value)}
                  className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] font-mono text-[11px]"
                />
                <input
                  type="text"
                  placeholder={t('Tên nguồn', 'Source label')}
                  value={importSourceLabel}
                  onChange={(e) => setImportSourceLabel(e.target.value)}
                  className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E]"
                />
                <input
                  type="url"
                  placeholder="https://source..."
                  value={importSourceUrl}
                  onChange={(e) => setImportSourceUrl(e.target.value)}
                  className="border border-slate-200 dark:border-[#2C4238] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#23362E] font-mono text-[11px]"
                />
              </div>
              <textarea
                rows={6}
                value={pasteRawText}
                onChange={(e) => setPasteRawText(e.target.value)}
                placeholder={t(
                  'Dòng đầu làm tiêu đề bài viết.\nNguồn: ICE Europe https://...\nNgày: 2026-12-28\nNội dung Markdown hoặc dán từ Word...',
                  'First line becomes the title.\nSource: ICE Europe https://...\nDate: 2026-12-28\nMarkdown or pasted Word body...'
                )}
                className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg p-3 bg-white dark:bg-[#16221D] font-mono text-[12px]"
              />
              {parsedPaste.titleVi && (
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {t('Nhận diện tiêu đề:', 'Detected title:')} <strong>{parsedPaste.titleVi}</strong>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-4 text-[11px]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importConfirmRevision}
                    onChange={(e) => setImportConfirmRevision(e.target.checked)}
                  />
                  <span>{t('Xác nhận tạo bản chỉnh sửa nếu bài đã xuất bản', 'Confirm revision if already published')}</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importOverwriteCms}
                    onChange={(e) => setImportOverwriteCms(e.target.checked)}
                  />
                  <span>{t('Ghi đè bài đã tùy chỉnh CMS', 'Overwrite CMS-edited article')}</span>
                </label>
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleImportPasted}
                  className="ml-auto px-4 py-2 bg-[#00552B] hover:bg-[#003D25] text-white font-semibold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {importing ? t('Đang nhập...', 'Importing...') : t('Nhập thành Bản nháp (Draft)', 'Import as Draft')}
                </button>
              </div>
              {importResultMsg && (
                <p className="text-[11px] font-medium text-[#00552B] dark:text-[#6EE7A8]">{importResultMsg}</p>
              )}
            </div>
          )}
        </div>

        {/* Posts List: Compact Mobile Cards + Desktop Table */}
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-hidden">
          {filteredArticles.length === 0 ? (
            <div className="p-10 text-center space-y-2 text-slate-500 dark:text-slate-400">
              <FileText className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-sm font-medium">{t('Chưa có bài viết nào phù hợp.', 'No posts match your filter.')}</p>
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-100 dark:divide-[#263A31] text-xs">
                {filteredArticles.map((a) => {
                  const node = getNodeBySlug(a.slug);
                  const customGalCount = Array.isArray(a.gallery) ? a.gallery.length : 0;
                  return (
                    <div key={a.id} className="p-3 flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => setPickerTarget({ kind: 'quick_list_cover', article: a })}
                        className="relative w-14 aspect-[4/5] rounded-lg overflow-hidden border border-slate-200 dark:border-[#2C4238] shrink-0 cursor-pointer group"
                        title={t('Đổi ảnh bìa nhanh', 'Quick-swap cover image')}
                      >
                        <img
                          src={resolveMediaUrl(a.image_key)}
                          alt={a.title_vi}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute inset-0 bg-black/45 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Camera className="w-4 h-4 text-white" />
                        </span>
                      </button>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {node && <span className="font-bold text-[#00552B] dark:text-[#6EE7A8]">{node.code}</span>}
                          <span>·</span>
                          <span>{localizeJournalCategory(a.category, lang)}</span>
                          {customGalCount > 0 && (
                            <>
                              <span>·</span>
                              <span className="text-[#00552B] dark:text-[#6EE7A8]">{customGalCount} ảnh</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditEditor(a)}
                          className="font-bold text-slate-900 dark:text-slate-50 hover:text-[#00552B] text-left line-clamp-2 cursor-pointer"
                        >
                          {lang === 'en' ? a.title_en : a.title_vi}
                        </button>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(a)}
                            className={`px-2 py-0.5 rounded font-semibold text-[11px] cursor-pointer ${
                              WORKFLOW_LABELS[resolveWorkflowStatus(a)].cls
                            }`}
                          >
                            {lang === 'vi'
                              ? WORKFLOW_LABELS[resolveWorkflowStatus(a)].vi
                              : WORKFLOW_LABELS[resolveWorkflowStatus(a)].en}
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditEditor(a)}
                              className="px-2.5 py-1 border border-slate-200 dark:border-[#2C4238] rounded hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26] font-semibold cursor-pointer"
                            >
                              {t('Sửa & Ảnh', 'Edit')}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                confirmDeleteId === a.id ? handleDeletePost(a.id) : setConfirmDeleteId(a.id)
                              }
                              className={`px-2 py-1 rounded border cursor-pointer ${
                                confirmDeleteId === a.id
                                  ? 'bg-red-600 text-white border-red-600'
                                  : 'border-slate-200 dark:border-[#2C4238] text-red-600 dark:text-red-400'
                              }`}
                            >
                              {confirmDeleteId === a.id ? t('Xác nhận', 'Confirm') : <Trash2 className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="p-3 text-left">{t('Bài viết & Ảnh bìa', 'Article & Cover')}</th>
                      <th className="p-3 text-left">{t('Chuyên mục / Hình ảnh', 'Topic & Media')}</th>
                      <th className="p-3 text-left">{t('Tác giả & Thời lượng', 'Author')}</th>
                      <th className="p-3 text-left">{t('Trạng thái', 'Status')}</th>
                      <th className="p-3 text-right">{t('Thao tác', 'Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
                    {filteredArticles.map((a) => {
                      const node = getNodeBySlug(a.slug);
                      const customGalCount = Array.isArray(a.gallery) ? a.gallery.length : 0;
                      const effectiveFigureCount =
                        customGalCount > 0
                          ? customGalCount
                          : node
                            ? getArticleEnrichment(node, a.image_key).visualFigures.length
                            : 0;
                      return (
                        <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26]/70">
                          <td className="p-3">
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                disabled={quickSavingId === a.id}
                                onClick={() => setPickerTarget({ kind: 'quick_list_cover', article: a })}
                                className="relative w-12 aspect-[4/5] rounded-lg overflow-hidden border border-slate-200 dark:border-[#2C4238] shrink-0 cursor-pointer group"
                                title={t('Bấm để thay ảnh bìa ngay', 'Click to replace cover image')}
                              >
                                <img
                                  src={resolveMediaUrl(a.image_key)}
                                  alt={a.title_vi}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <Camera className="w-4 h-4 text-white" />
                                </span>
                              </button>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                  {node && <span className="font-bold text-[#00552B] dark:text-[#6EE7A8]">{node.code}</span>}
                                  {a.cms_edited === 1 && (
                                    <>
                                      <span>·</span>
                                      <span className="text-amber-700 dark:text-amber-300 font-semibold">{t('Đã tùy chỉnh CMS', 'CMS Edited')}</span>
                                    </>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openEditEditor(a)}
                                  className="font-bold text-slate-900 dark:text-slate-50 hover:text-[#00552B] text-left cursor-pointer line-clamp-1"
                                >
                                  {lang === 'en' ? a.title_en : a.title_vi}
                                </button>
                                <p className="text-[11px] font-mono text-slate-400 truncate max-w-sm">
                                  {resolveArticleStream({ stream: a.stream, series: a.series }) === 'market_news'
                                    ? `/ban-tin-thi-truong/${a.slug}`
                                    : `/journal/${a.slug}`}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <div className="font-medium text-slate-700 dark:text-slate-200">{localizeJournalCategory(a.category, lang)}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                              {lang === 'vi'
                                ? STREAM_LABELS[resolveArticleStream({ stream: a.stream, series: a.series })].vi
                                : STREAM_LABELS[resolveArticleStream({ stream: a.stream, series: a.series })].en}
                              {' · '}
                              {t(`${effectiveFigureCount} ảnh`, `${effectiveFigureCount} figs`)}
                            </div>
                          </td>
                          <td className="p-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            <div>{a.author}</div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {a.bulletin_date ? `${a.bulletin_date} · ` : ''}
                              {a.read_minutes} {t('phút đọc', 'min read')}
                            </div>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleTogglePublish(a)}
                              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                                WORKFLOW_LABELS[resolveWorkflowStatus(a)].cls
                              }`}
                            >
                              {lang === 'vi'
                                ? WORKFLOW_LABELS[resolveWorkflowStatus(a)].vi
                                : WORKFLOW_LABELS[resolveWorkflowStatus(a)].en}
                            </button>
                          </td>
                          <td className="p-3 text-right whitespace-nowrap">
                            {confirmDeleteId === a.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeletePost(a.id)}
                                  className="px-2.5 py-1 bg-red-600 text-white rounded font-semibold cursor-pointer"
                                >
                                  {t('Xác nhận xóa', 'Confirm')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 border border-slate-200 dark:border-[#2C4238] rounded bg-white dark:bg-[#16221D] cursor-pointer"
                                >
                                  {t('Hủy', 'Cancel')}
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPickerTarget({ kind: 'quick_list_cover', article: a })}
                                  className="p-1.5 border border-slate-200 dark:border-[#2C4238] rounded-md hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-600 dark:text-slate-300 inline-flex items-center cursor-pointer"
                                  title={t('Thay nhanh ảnh bìa', 'Quick replace cover image')}
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditEditor(a)}
                                  className="px-2.5 py-1.5 border border-slate-200 dark:border-[#2C4238] rounded-md hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer font-semibold"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>{t('Sửa & Ảnh', 'Edit & Media')}</span>
                                </button>
                                {a.published === 1 && (
                                  <Link
                                    to={
                                      resolveArticleStream({ stream: a.stream, series: a.series }) === 'market_news'
                                        ? `/ban-tin-thi-truong/${a.slug}`
                                        : `/journal/${a.slug}`
                                    }
                                    className="p-1.5 border border-slate-200 dark:border-[#2C4238] rounded-md hover:bg-slate-100 dark:hover:bg-[#253930] dark:bg-[#22342C] text-slate-600 dark:text-slate-300 inline-flex items-center"
                                    title={t('Xem bài viết', 'View Post')}
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </Link>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(a.id)}
                                  className="p-1.5 border border-slate-200 dark:border-[#2C4238] rounded-md hover:bg-red-50 dark:hover:bg-red-950/60 dark:bg-red-950/50 text-red-600 dark:text-red-400 cursor-pointer"
                                  title={t('Xóa bài viết', 'Delete Post')}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      <MediaPickerModal
        open={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        mediaAssets={mediaAssets}
        onMediaUploaded={onMediaUploaded}
        title={pickerTitle}
        onSelect={handleMediaPicked}
      />
    </>
  );
};
