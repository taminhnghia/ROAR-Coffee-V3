import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  Bookmark,
  Camera,
  CheckCircle2,
  Coffee,
  Flame,
  Heart,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Timer,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { MediaImage } from './MediaImage';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MemberAvatar, compressImageFileToDataUrl } from './MemberAvatar';
import { CommunityMemberProfileModal } from './CommunityMemberModal';

interface ShoppableProductRef {
  productId: number;
  slug: string;
  sku: string;
  nameVi: string;
  nameEn: string;
  variantLabel: string;
  priceVnd: number;
  priceUsd: number;
  imageKey: string;
  category: Product['category'];
}

export interface BrewCommunityPost {
  id: number;
  userId: number | null;
  authorName: string;
  authorAvatarUrl: string;
  authorTier: string;
  authorRole: string;
  city: string;
  brewMethod: string;
  ratio: string;
  tempC: string;
  brewTime: string;
  captionVi: string;
  captionEn: string;
  imageUrl: string;
  productSlug: string;
  productNameVi: string;
  productNameEn: string;
  productShop: ShoppableProductRef | null;
  pairingSlug: string;
  pairingNameVi: string;
  pairingNameEn: string;
  pairingShop: ShoppableProductRef | null;
  hearts: number;
  likedByMe: boolean;
  commentsCount: number;
  createdAt: string;
}

interface PostComment {
  id: number;
  post_id: number;
  user_id: number | null;
  author_name: string;
  author_avatar_url: string;
  author_role: string;
  author_tier: string;
  content: string;
  created_at: string;
}

const SAVED_STORAGE_KEY = 'roar_community_brew_saved_v2';
const BREW_METHODS = ['Phin', 'Espresso', 'Pour-Over V60', 'Cold Brew', 'Moka Pot', 'Cacao & Nuts'];
const PRESET_BREW_PHOTOS = [
  { url: '/assets/journal/journal_sua_da_culture.jpg', labelVi: 'Phin Sữa Đá', labelEn: 'Phin Iced Milk' },
  { url: '/assets/journal/journal_espresso_crema.jpg', labelVi: 'Espresso Crema', labelEn: 'Espresso Crema' },
  { url: '/assets/journal/journal_degassing_bloom.jpg', labelVi: 'Pour-Over V60', labelEn: 'Pour-Over V60' },
  { url: '/assets/journal/journal_latte_art_milk.jpg', labelVi: 'Cold Brew & Latte', labelEn: 'Cold Brew & Latte' },
];

function formatRelativeTime(iso: string, lang: 'vi' | 'en'): string {
  const ts = Date.parse(iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z');
  if (!Number.isFinite(ts)) return iso;
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 2) return lang === 'en' ? 'Just now' : 'Vừa xong';
  if (diffMin < 60) return lang === 'en' ? `${diffMin}m ago` : `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return lang === 'en' ? `${diffHr}h ago` : `${diffHr} giờ trước`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 14) return lang === 'en' ? `${diffDay}d ago` : `${diffDay} ngày trước`;
  return new Date(ts).toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN');
}

const TASTE_CLUBS = [
  {
    id: 'phin_dam',
    labelVi: 'Hội Gu Phin Đậm',
    labelEn: 'Bold Phin Club',
    descVi: 'Robusta Honey · Phin sữa đá · Đen đá đậm sâu',
    descEn: 'Robusta Honey · Iced Milk Phin · Bold Black',
    methods: ['Phin', 'Moka Pot'],
    recommendedSlug: 'robusta-house-blend',
  },
  {
    id: 'pourover_espresso',
    labelVi: 'Hội Pour-Over & Espresso',
    labelEn: 'Pour-Over & Espresso Club',
    descVi: 'Arabica Cầu Đất · V60 · Cold Brew · Crema 9-Bar',
    descEn: 'Cau Dat Arabica · V60 · Cold Brew · 9-Bar Crema',
    methods: ['Pour-Over V60', 'Espresso', 'Cold Brew'],
    recommendedSlug: 'arabica-selection',
  },
  {
    id: 'horeca_b2b',
    labelVi: 'Hội Chủ Quán & Barista B2B',
    labelEn: 'Café Owners & B2B Barista Club',
    descVi: 'Tối ưu giá cốt ly · Rang mộc ổn định · Pairing hạt & cacao',
    descEn: 'Cup cost optimization · Consistent roasts · Bean & cacao pairings',
    methods: ['Espresso', 'Phin', 'Cacao & Nuts'],
    recommendedSlug: 'roar-espresso-gold',
  },
] as const;

export const BrewCommunityFeed: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, addToCart, setCartOpen, formatPrice, showToast, refreshUser, setPendingVoucherCode } = useStore();

  const [posts, setPosts] = useState<BrewCommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedIds, setSavedIds] = useState<number[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved.map(Number).filter(Boolean) : [];
    } catch {
      return [];
    }
  });

  const [products, setProducts] = useState<Product[]>([]);
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [activeClubId, setActiveClubId] = useState<string>('all');
  const [streakInfo, setStreakInfo] = useState<{
    streakCount: number;
    totalCheckins: number;
    checkedInToday: boolean;
    clubId: string;
    unlockedVoucher: string | null;
  }>({
    streakCount: 0,
    totalCheckins: 0,
    checkedInToday: false,
    clubId: 'phin_dam',
    unlockedVoucher: null,
  });
  const [checkingIn, setCheckingIn] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Comments state per post
  const [openCommentsPostId, setOpenCommentsPostId] = useState<number | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<number, PostComment[]>>({});
  const [loadingComments, setLoadingComments] = useState<Record<number, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [sendingComment, setSendingComment] = useState<number | null>(null);

  // Public member modal
  const [profileMemberId, setProfileMemberId] = useState<number | null>(null);

  // Composer form state
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [city, setCity] = useState(user?.city || 'TP. Hồ Chí Minh');
  const [brewMethod, setBrewMethod] = useState<string>('Phin');
  const [ratio, setRatio] = useState('25g / 90ml');
  const [tempC, setTempC] = useState('93°C');
  const [brewTime, setBrewTime] = useState('4:00');
  const [caption, setCaption] = useState('');
  const [taggedSlug, setTaggedSlug] = useState('');
  const [pairingSlug, setPairingSlug] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string>('/assets/journal/journal_sua_da_culture.jpg');
  const [uploadedPhotoDataUrl, setUploadedPhotoDataUrl] = useState<string>('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [composerError, setComposerError] = useState<string>('');
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/community/posts?limit=40');
      if (res.ok) {
        const data = await res.json();
        setPosts(Array.isArray(data.posts) ? data.posts : []);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadCommerceStreak = async () => {
    try {
      const res = await apiFetch('/api/community/commerce/overview');
      if (res.ok) {
        const data = await res.json();
        if (data?.streak) {
          setStreakInfo(data.streak);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadPosts();
    loadCommerceStreak();
  }, [user?.id, user?.avatarUrl]);

  useEffect(() => {
    if (user?.city) setCity(user.city);
  }, [user?.city]);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        const active = (Array.isArray(list) ? list : []).filter(
          (p) => p.status === 'active' && p.category !== 'green_bean'
        );
        setProducts(active);
        const firstCoffee = active.find((p) => p.category !== 'nuts_snacks_cacao');
        if (firstCoffee && !taggedSlug) setTaggedSlug(firstCoffee.slug);
      })
      .catch(() => {});
  }, []);

  const coffeeProducts = useMemo(
    () => products.filter((p) => p.category !== 'nuts_snacks_cacao'),
    [products]
  );
  const snackProducts = useMemo(
    () => products.filter((p) => p.category === 'nuts_snacks_cacao'),
    [products]
  );

  const toggleHeart = async (post: BrewCommunityPost) => {
    if (!user) {
      showToast(t('Đăng nhập tài khoản ROAR để thả tim & đồng bộ tương tác!', 'Sign in to like posts & sync across devices!'));
      return;
    }
    const res = await apiFetch(`/api/community/posts/${post.id}/like`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...p, likedByMe: Boolean(data.liked), hearts: Number(data.hearts || 0) } : p
        )
      );
    }
  };

  const toggleSave = (id: number) => {
    const already = savedIds.includes(id);
    const nextSaved = already ? savedIds.filter((x) => x !== id) : [...savedIds, id];
    setSavedIds(nextSaved);
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(nextSaved));
    } catch {
      // ignore
    }
    showToast(
      already
        ? t('Đã bỏ lưu công thức', 'Removed recipe bookmark')
        : t('Đã lưu công thức pha vào máy!', 'Saved brew recipe!')
    );
  };

  const toggleComments = async (postId: number) => {
    if (openCommentsPostId === postId) {
      setOpenCommentsPostId(null);
      return;
    }
    setOpenCommentsPostId(postId);
    if (!commentsMap[postId]) {
      setLoadingComments((prev) => ({ ...prev, [postId]: true }));
      try {
        const res = await apiFetch(`/api/community/posts/${postId}/comments`);
        if (res.ok) {
          const data = await res.json();
          setCommentsMap((prev) => ({ ...prev, [postId]: Array.isArray(data.comments) ? data.comments : [] }));
        }
      } finally {
        setLoadingComments((prev) => ({ ...prev, [postId]: false }));
      }
    }
  };

  const handleSendComment = async (e: React.FormEvent, postId: number) => {
    e.preventDefault();
    if (!user) {
      showToast(t('Vui lòng đăng nhập để bình luận cùng cộng đồng.', 'Please sign in to post a comment.'));
      return;
    }
    const draft = (commentDrafts[postId] || '').trim();
    if (draft.length < 2) return;
    setSendingComment(postId);
    try {
      const res = await apiFetch(`/api/community/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.comment) {
        setCommentsMap((prev) => ({
          ...prev,
          [postId]: [...(prev[postId] || []), data.comment],
        }));
        setPosts((prev) =>
          prev.map((p) => (p.id === postId ? { ...p, commentsCount: p.commentsCount + 1 } : p))
        );
        setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      } else {
        showToast(data.error || t('Không thể gửi bình luận.', 'Could not post comment.'));
      }
    } finally {
      setSendingComment(null);
    }
  };

  const processSelectedPhotoFile = async (file: File) => {
    setComposerError('');
    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFileToDataUrl(file, {
        maxSide: 960,
        squareCrop: false,
        quality: 0.82,
        maxDataUrlChars: 950_000,
      });
      setPhotoPreview(compressed);
      setUploadedPhotoDataUrl(compressed);
      showToast(t('Đã tải ảnh ly cà phê thành công!', 'Brew photo ready!'));
    } catch (err: any) {
      const code = err?.message;
      const msg =
        code === 'TOO_LARGE'
          ? t('Ảnh gốc tối đa 15MB. Vui lòng chọn ảnh nhẹ hơn.', 'Image must be under 15MB.')
          : code === 'INVALID_TYPE'
            ? t('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP...).', 'Please choose a valid image file.')
            : t('Không thể đọc định dạng ảnh này trên trình duyệt. Hãy thử ảnh JPG/PNG nhé.', 'Could not decode this image. Please try JPG/PNG.');
      setComposerError(msg);
      showToast(msg);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processSelectedPhotoFile(file);
  };

  const handlePhotoDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingPhoto(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) await processSelectedPhotoFile(file);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setComposerError('');
    if (!user) {
      const msg = t('Đăng nhập tài khoản thành viên ROAR để đăng bài & nhận +30 điểm!', 'Sign in to publish your brew & earn +30 ROAR pts!');
      setComposerError(msg);
      showToast(msg);
      return;
    }
    if (caption.trim().length < 5) {
      const msg = t('Chia sẻ cảm nhận tối thiểu 5 ký tự nhé!', 'Please write at least 5 characters.');
      setComposerError(msg);
      showToast(msg);
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/community/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          city,
          brewMethod,
          ratio,
          tempC,
          brewTime,
          caption: caption.trim(),
          productSlug: taggedSlug,
          pairingSlug,
          photoDataUrl: uploadedPhotoDataUrl || undefined,
          fallbackImageUrl: photoPreview,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg = data.error || t('Không thể đăng bài lúc này. Vui lòng thử lại nhé.', 'Could not publish post right now. Please try again.');
        setComposerError(errMsg);
        showToast(errMsg);
        return;
      }
      setCaption('');
      setUploadedPhotoDataUrl('');
      setComposerError('');
      setComposerOpen(false);
      await loadPosts();
      if (data.pointsAwarded > 0) {
        refreshUser();
        showToast(
          t(
            `Đã đăng bài Khoe Ly Sáng lên cộng đồng ROAR! (+${data.pointsAwarded} điểm thưởng)`,
            `Published your brew to ROAR Community! (+${data.pointsAwarded} ROAR pts)`
          )
        );
      } else {
        showToast(t('Đã đăng bài Khoe Ly Sáng lên cộng đồng ROAR!', 'Published your brew to ROAR Community!'));
      }
    } catch {
      const errMsg = t('Kết nối bị gián đoạn khi đăng bài. Vui lòng nhấn Đăng bài ngay một lần nữa.', 'Connection interrupted. Please try publishing again.');
      setComposerError(errMsg);
      showToast(errMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const triggerCreatorReward = async (post: BrewCommunityPost) => {
    if (!user || !post.userId || post.userId === user.id) return;
    try {
      const res = await apiFetch(`/api/community/commerce/posts/${post.id}/creator-reward`, { method: 'POST' });
      if (res.ok) {
        const d = await res.json().catch(() => ({}));
        if (d.rewarded) {
          showToast(
            t(
              `Đã thêm vào giỏ! Tác giả ${post.authorName} vừa nhận +${d.pointsAwarded || 20} điểm ROAR từ công thức này.`,
              `Added to cart! Author ${post.authorName} just earned +${d.pointsAwarded || 20} ROAR pts!`
            )
          );
        }
      }
    } catch {
      // non-fatal
    }
  };

  const handleShopProduct = (prod: ShoppableProductRef, post?: BrewCommunityPost) => {
    addToCart({
      productId: prod.productId,
      slug: prod.slug,
      sku: prod.sku,
      nameVi: prod.nameVi,
      nameEn: prod.nameEn,
      variantLabel: prod.variantLabel,
      unitPriceVnd: prod.priceVnd,
      unitPriceUsd: prod.priceUsd,
      category: prod.category,
      quantity: 1,
      imageKey: prod.imageKey,
    });
    showToast(t(`Đã thêm ${prod.nameVi} vào giỏ hàng!`, `Added ${prod.nameEn} to cart!`));
    setCartOpen(true);
    if (post) void triggerCreatorReward(post);
  };

  const handleShopRecipeBundle = (post: BrewCommunityPost) => {
    const items = [post.productShop, post.pairingShop].filter(Boolean) as ShoppableProductRef[];
    if (items.length === 0) return;
    for (const prod of items) {
      addToCart({
        productId: prod.productId,
        slug: prod.slug,
        sku: prod.sku,
        nameVi: prod.nameVi,
        nameEn: prod.nameEn,
        variantLabel: prod.variantLabel,
        unitPriceVnd: prod.priceVnd,
        unitPriceUsd: prod.priceUsd,
        category: prod.category,
        quantity: 1,
        imageKey: prod.imageKey,
      });
    }
    showToast(
      t(
        `Đã thêm trọn bộ ${items.length} sản phẩm trong công thức của ${post.authorName} vào giỏ hàng!`,
        `Added complete ${items.length}-item recipe bundle by ${post.authorName} to cart!`
      )
    );
    setCartOpen(true);
    void triggerCreatorReward(post);
  };

  const handleDailyCheckin = async () => {
    if (!user) {
      showToast(t('Vui lòng đăng nhập tài khoản ROAR để check-in chuỗi ngày & nhận +15 điểm!', 'Sign in to check in daily & earn +15 ROAR pts!'));
      return;
    }
    setCheckingIn(true);
    try {
      const clubToSave = activeClubId !== 'all' ? activeClubId : streakInfo.clubId;
      const res = await apiFetch('/api/community/commerce/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clubId: clubToSave }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setStreakInfo({
          streakCount: Number(d.streakCount || 1),
          totalCheckins: Number(d.totalCheckins || 1),
          checkedInToday: true,
          clubId: String(d.clubId || clubToSave),
          unlockedVoucher: d.unlockedVoucher || null,
        });
        if (d.unlockedVoucher) {
          setPendingVoucherCode(d.unlockedVoucher);
        }
        if (!d.alreadyCheckedIn) {
          refreshUser();
          showToast(
            d.unlockedVoucher
              ? t(
                  `Check-in ngày ${d.streakCount} thành công (+${d.pointsAwarded}đ)! Đã mở khóa mã ${d.unlockedVoucher}!`,
                  `Day ${d.streakCount} check-in (+${d.pointsAwarded} pts)! Unlocked code ${d.unlockedVoucher}!`
                )
              : t(
                  `Check-in ly cà phê hôm nay thành công! Chuỗi ${d.streakCount}/7 ngày (+${d.pointsAwarded} điểm ROAR).`,
                  `Daily coffee check-in complete! ${d.streakCount}/7 day streak (+${d.pointsAwarded} pts).`
                )
          );
        } else {
          showToast(t('Bạn đã check-in ly cà phê hôm nay rồi — hẹn gặp ngày mai nhé!', 'Already checked in today — see you tomorrow!'));
        }
      }
    } finally {
      setCheckingIn(false);
    }
  };

  const handleSelectClub = async (clubId: string) => {
    setActiveClubId(clubId);
    setMethodFilter('all');
    if (user && clubId !== 'all') {
      apiFetch('/api/community/commerce/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clubId, clubOnly: true }),
      }).catch(() => {});
    }
  };

  const handleQuickAddClubPick = (slug: string) => {
    const match = products.find((p) => p.slug === slug) || products[0];
    if (!match) return;
    const v = match.variants?.[0] || { label: 'Standard', priceVnd: match.price_vnd, priceUsd: match.price_usd };
    addToCart({
      productId: match.id,
      slug: match.slug,
      sku: match.sku,
      nameVi: match.name_vi,
      nameEn: match.name_en,
      variantLabel: v.label,
      unitPriceVnd: v.priceVnd,
      unitPriceUsd: v.priceUsd,
      category: match.category,
      quantity: 1,
      imageKey: match.image_key,
    });
    showToast(t(`Đã thêm ${match.name_vi} hợp gu hội vào giỏ hàng!`, `Added ${match.name_en} to cart!`));
    setCartOpen(true);
  };

  const filteredPosts = useMemo(() => {
    let base = posts;
    if (activeClubId !== 'all') {
      const club = TASTE_CLUBS.find((c) => c.id === activeClubId);
      if (club) {
        const clubMatched = base.filter((p) => (club.methods as readonly string[]).includes(p.brewMethod));
        if (clubMatched.length > 0) base = clubMatched;
      }
    }
    if (methodFilter === 'all') return base;
    if (methodFilter === 'saved') return base.filter((p) => savedIds.includes(p.id));
    return base.filter((p) => p.brewMethod === methodFilter);
  }, [posts, activeClubId, methodFilter, savedIds]);

  const topBaristas = useMemo(() => {
    return [...posts].sort((a, b) => b.hearts - a.hearts).slice(0, 3);
  }, [posts]);

  return (
    <div className="space-y-6">
      {/* Top Bar: Leaderboard + Post CTA */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
              {t('Bảng tin cộng đồng thời gian thực · Thưởng +30 điểm ROAR mỗi ngày', 'Live Community Social Feed · Earn +30 ROAR Pts Daily')}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Khoe Ly Cà Phê Sáng & Mua Nhanh Đúng Công Thức', 'Morning Brew Showcase & Shoppable Recipes')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {composerOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {composerOpen
                ? t('Đóng khung đăng bài', 'Close Composer')
                : t('Đăng ly cà phê của bạn (+30đ)', 'Share Your Brew (+30 pts)')}
            </span>
          </button>
        </div>

        {/* Barista of the Week Strip */}
        {topBaristas.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
            {topBaristas.map((b, i) => (
              <div
                key={b.id}
                className="p-3.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-md bg-[#00552B] text-[#C6A667] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                    #{i + 1}
                  </span>
                  <MemberAvatar
                    name={b.authorName}
                    avatarUrl={b.authorAvatarUrl}
                    size="sm"
                    onClick={b.userId ? () => setProfileMemberId(b.userId) : undefined}
                  />
                  <div className="min-w-0">
                    <button
                      type="button"
                      disabled={!b.userId}
                      onClick={() => b.userId && setProfileMemberId(b.userId)}
                      className={`text-xs font-bold text-[#202020] dark:text-[#F1EFEA] truncate block text-left ${
                        b.userId ? 'hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer' : ''
                      }`}
                    >
                      {b.authorName}
                    </button>
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 truncate">
                      {b.brewMethod} · {b.ratio}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1 shrink-0 tabular-nums">
                  <Award className="w-3.5 h-3.5" />
                  {b.hearts}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Interactive Post Composer */}
        {composerOpen && (
          <form
            onSubmit={handlePublish}
            className="pt-5 border-t border-[#202020]/10 dark:border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-5"
          >
            {!user && (
              <div className="lg:col-span-12 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700/40 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-amber-900 dark:text-amber-200 font-medium">
                  {t(
                    'Đăng nhập tài khoản thành viên ROAR để đăng bài lưu vĩnh viễn và nhận ngay +30 điểm thưởng mỗi ngày.',
                    'Sign in to your ROAR account to publish posts and earn +30 bonus points daily.'
                  )}
                </span>
                <Link
                  to={localePath('/account?redirect=/community')}
                  className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-semibold whitespace-nowrap"
                >
                  {t('Đăng nhập ngay', 'Sign In Now')}
                </Link>
              </div>
            )}

            <div className="lg:col-span-4 space-y-2.5">
              <div
                onClick={() => !uploadingPhoto && photoInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={handlePhotoDrop}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !uploadingPhoto) {
                    e.preventDefault();
                    photoInputRef.current?.click();
                  }
                }}
                className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 transition-colors bg-[#0E1512] cursor-pointer group ${
                  isDraggingPhoto
                    ? 'border-[#C6A667] ring-2 ring-[#C6A667]/40'
                    : 'border-[#202020]/12 dark:border-white/15 hover:border-[#00552B] dark:hover:border-[#C6A667]'
                }`}
              >
                <img
                  src={photoPreview}
                  alt="Brew Preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {uploadingPhoto && (
                  <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-1.5 text-white text-xs font-semibold">
                    <Loader2 className="w-5 h-5 animate-spin text-[#C6A667]" />
                    <span>{t('Đang xử lý ảnh...', 'Processing photo...')}</span>
                  </div>
                )}
                {uploadedPhotoDataUrl && !uploadingPhoto && (
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
                    <span className="px-2 py-1 rounded-md bg-[#00552B]/90 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#C6A667]" />
                      {t('Ảnh đã chọn', 'Photo Ready')}
                    </span>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setUploadedPhotoDataUrl('');
                        setPhotoPreview(PRESET_BREW_PHOTOS[0].url);
                      }}
                      className="p-1.5 rounded-md bg-black/65 hover:bg-red-600 text-white cursor-pointer"
                      title={t('Xóa ảnh đã tải', 'Remove uploaded photo')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="sr-only"
              />

              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-lg border border-dashed border-[#00552B]/45 dark:border-[#C6A667]/45 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#00552B]/5 dark:hover:bg-[#C6A667]/10 disabled:opacity-50"
              >
                {uploadingPhoto ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
                <span>
                  {uploadedPhotoDataUrl
                    ? t('Đổi ảnh ly cà phê khác', 'Choose Another Photo')
                    : t('Tải ảnh ly cà phê từ máy', 'Upload Brew Photo')}
                </span>
              </button>

              {/* Quick Preset Gallery if user wants to post instantly */}
              <div className="space-y-1">
                <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {t('Hoặc chọn nhanh ảnh mẫu ROAR:', 'Or pick a quick ROAR photo:')}
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {PRESET_BREW_PHOTOS.map((preset) => {
                    const active = !uploadedPhotoDataUrl && photoPreview === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => {
                          setUploadedPhotoDataUrl('');
                          setPhotoPreview(preset.url);
                          setComposerError('');
                        }}
                        title={lang === 'en' ? preset.labelEn : preset.labelVi}
                        className={`aspect-square rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                          active
                            ? 'border-[#00552B] dark:border-[#C6A667] scale-[1.03]'
                            : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img src={preset.url} alt={preset.labelVi} className="w-full h-full object-cover" />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{t('Tỉnh / Thành phố', 'City')}</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="TP. Hồ Chí Minh"
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{t('Phương pháp pha', 'Brew Method')}</label>
                  <select
                    value={brewMethod}
                    onChange={(e) => setBrewMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                  >
                    {BREW_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">{t('Tỉ lệ', 'Ratio')}</label>
                  <input
                    type="text"
                    value={ratio}
                    onChange={(e) => setRatio(e.target.value)}
                    placeholder="25g / 90ml"
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{t('Nhiệt độ', 'Temp')}</label>
                  <input
                    type="text"
                    value={tempC}
                    onChange={(e) => setTempC(e.target.value)}
                    placeholder="93°C"
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">{t('Thời gian', 'Time')}</label>
                  <input
                    type="text"
                    value={brewTime}
                    onChange={(e) => setBrewTime(e.target.value)}
                    placeholder="4:00"
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {t('Gắn thẻ cà phê / sản phẩm chính', 'Tag Main ROAR Product')}
                  </label>
                  <select
                    value={taggedSlug}
                    onChange={(e) => setTaggedSlug(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                  >
                    <option value="">{t('-- Chọn sản phẩm --', '-- Select Product --')}</option>
                    {coffeeProducts.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {lang === 'en' ? p.name_en : p.name_vi}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    {t('Gắn thẻ Hạt / Đồ ăn nhẹ & Cacao ăn kèm (tuỳ chọn)', 'Tag Nuts / Snack / Cacao Pairing (Optional)')}
                  </label>
                  <select
                    value={pairingSlug}
                    onChange={(e) => setPairingSlug(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                  >
                    <option value="">{t('-- Không gắn kèm --', '-- No Pairing --')}</option>
                    {snackProducts.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {lang === 'en' ? p.name_en : p.name_vi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  {t('Cảm nhận & bí quyết pha của bạn', 'Tasting Notes & Brewing Tip')}
                </label>
                <textarea
                  rows={2}
                  required
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={t(
                    'Chia sẻ bí quyết ủ nở, cảm nhận hương vị và cách kết hợp hạt dinh dưỡng sáng nay...',
                    'Share your bloom tip, tasting notes, and pairing highlights...'
                  )}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs"
                />
              </div>

              {composerError && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{composerError}</span>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting || uploadingPhoto || !user}
                  className="px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>{submitting ? t('Đang đăng bài...', 'Publishing...') : t('Đăng bài ngay', 'Publish Brew')}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Daily Brew Streak Check-in + Coffee Taste Clubs Bar */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#003D25] text-[#C6A667] flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('Nhật Ký Check-in Ly Cà Phê & Hội Theo Gu', 'Daily Brew Streak & Coffee Taste Clubs')}
                </h3>
                <span className="rounded-md bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-[11px] font-mono font-bold">
                  {t(`Chuỗi ${streakInfo.streakCount}/7 ngày`, `${streakInfo.streakCount}/7 day streak`)}
                </span>
              </div>
              <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
                {t(
                  'Check-in mỗi ngày nhận +15đ ROAR · Đạt ngày 3 mở mã ROARHABIT10 (-10%) · Đạt ngày 7 mở mã ROARSTREAK15 (-15%).',
                  'Check in daily for +15 ROAR pts · Day 3 unlocks ROARHABIT10 (-10%) · Day 7 unlocks ROARSTREAK15 (-15%).'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {streakInfo.unlockedVoucher && (
              <button
                type="button"
                onClick={() => {
                  setPendingVoucherCode(streakInfo.unlockedVoucher!);
                  showToast(t(`Đã lưu mã ${streakInfo.unlockedVoucher} vào Giỏ hàng!`, `Saved ${streakInfo.unlockedVoucher} to cart!`));
                  setCartOpen(true);
                }}
                className="px-3 py-2 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 text-xs font-bold font-mono cursor-pointer"
              >
                {t('Dùng mã', 'Use')} {streakInfo.unlockedVoucher}
              </button>
            )}
            <button
              type="button"
              disabled={checkingIn || streakInfo.checkedInToday}
              onClick={handleDailyCheckin}
              className={`px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                streakInfo.checkedInToday
                  ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 cursor-default'
                  : 'bg-[#00552B] hover:bg-[#003D25] text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {streakInfo.checkedInToday
                  ? t('Đã Check-in Hôm Nay ✓', 'Checked In Today ✓')
                  : checkingIn
                    ? t('Đang ghi nhận...', 'Checking in...')
                    : t('Check-in Ly Hôm Nay (+15đ)', 'Daily Brew Check-in (+15 pts)')}
              </span>
            </button>
          </div>
        </div>

        {/* 3 Coffee Taste Clubs Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 border-t border-[#202020]/8 dark:border-white/10">
          {TASTE_CLUBS.map((club) => {
            const isSelected = activeClubId === club.id;
            return (
              <div
                key={club.id}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition ${
                  isSelected
                    ? 'border-[#00552B] dark:border-[#C6A667] bg-[#F8F5EF] dark:bg-[#0E1512]'
                    : 'border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/50 dark:bg-[#0E1512]/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectClub(isSelected ? 'all' : club.id)}
                    className="text-left flex-1 cursor-pointer"
                  >
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                      <Users className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      <span>{lang === 'en' ? club.labelEn : club.labelVi}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65">
                      {lang === 'en' ? club.descEn : club.descVi}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickAddClubPick(club.recommendedSlug)}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    title={t('Thêm hạt chuẩn gu hội này vào giỏ', 'Quick-add club signature roast')}
                  >
                    <ShoppingBag className="w-3 h-3 text-[#C6A667]" />
                    {t('Thử gu', 'Shop')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: 'all', label: t('Tất cả công thức', 'All Recipes') },
          ...BREW_METHODS.map((m) => ({ id: m, label: m })),
          { id: 'saved', label: t(`Đã lưu (${savedIds.length})`, `Saved (${savedIds.length})`) },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMethodFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              methodFilter === tab.id
                ? 'bg-[#00552B] text-white'
                : 'bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:border-[#00552B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Feed Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">
          {t('Đang tải bảng tin cộng đồng ROAR...', 'Loading ROAR Community Feed...')}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-8 text-center text-sm text-[#202020]/65 dark:text-[#F1EFEA]/65">
          {t('Chưa có bài chia sẻ nào trong mục này.', 'No brew posts in this filter yet.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post) => {
            const isSaved = savedIds.includes(post.id);
            const commentsOpen = openCommentsPostId === post.id;
            const postComments = commentsMap[post.id] || [];

            return (
              <article
                key={post.id}
                className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-[#0B120E] overflow-hidden">
                    <MediaImage
                      imageKey={post.imageUrl}
                      alt={`${post.authorName} - ${post.brewMethod}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 sm:p-5 space-y-3">
                    {/* Author Row with Clickable Avatar */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MemberAvatar
                          name={post.authorName}
                          avatarUrl={post.authorAvatarUrl}
                          size="sm"
                          onClick={post.userId ? () => setProfileMemberId(post.userId) : undefined}
                        />
                        <div className="min-w-0">
                          <button
                            type="button"
                            disabled={!post.userId}
                            onClick={() => post.userId && setProfileMemberId(post.userId)}
                            className={`text-xs font-bold text-[#202020] dark:text-[#F1EFEA] truncate block text-left ${
                              post.userId ? 'hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer' : ''
                            }`}
                          >
                            {post.authorName}
                          </button>
                          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                            {post.city} · {formatRelativeTime(post.createdAt, lang)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className="text-xs font-mono text-[#00552B] dark:text-[#C6A667] font-semibold tabular-nums">
                      {post.brewMethod} · {post.ratio} · {post.tempC} · {post.brewTime}
                    </p>

                    <p className="text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
                      {lang === 'en' ? post.captionEn : post.captionVi}
                    </p>

                    {/* Shoppable Product & Pairing Strip + 1-Click Full Recipe Bundle + Creator Reward */}
                    {(post.productShop || post.pairingShop) && (
                      <div className="pt-2.5 space-y-2 border-t border-[#202020]/8 dark:border-white/10">
                        {post.productShop && (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <Link
                              to={localePath(`/product/${post.productShop.slug}`)}
                              className="inline-flex items-center gap-1.5 min-w-0 flex-1 text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#C6A667]"
                            >
                              <Coffee className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                              <span className="font-semibold truncate">
                                {lang === 'en' ? post.productShop.nameEn : post.productShop.nameVi}
                              </span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleShopProduct(post.productShop!, post)}
                              className="px-2.5 py-1 rounded-md bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap tabular-nums"
                            >
                              <ShoppingBag className="w-3 h-3" />
                              <span>
                                {t('Mua giống ly này', 'Shop')} · {formatPrice(post.productShop.priceVnd, post.productShop.priceUsd)}
                              </span>
                            </button>
                          </div>
                        )}

                        {post.pairingShop && (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <Link
                              to={localePath(`/product/${post.pairingShop.slug}`)}
                              className="inline-flex items-center gap-1.5 min-w-0 flex-1 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:text-[#00552B] dark:hover:text-[#C6A667]"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[#C6A667] shrink-0" />
                              <span className="truncate">
                                {t('Ăn kèm:', 'Paired:')} {lang === 'en' ? post.pairingShop.nameEn : post.pairingShop.nameVi}
                              </span>
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleShopProduct(post.pairingShop!, post)}
                              className="px-2 py-1 rounded-md border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 text-[11px] font-semibold shrink-0 cursor-pointer whitespace-nowrap tabular-nums"
                            >
                              + {formatPrice(post.pairingShop.priceVnd, post.pairingShop.priceUsd)}
                            </button>
                          </div>
                        )}

                        {post.productShop && post.pairingShop && (
                          <button
                            type="button"
                            onClick={() => handleShopRecipeBundle(post)}
                            className="w-full py-1.5 px-3 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-[#00552B] hover:text-white border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>
                              {t('Mua trọn bộ công thức (1 chạm)', 'Shop Full Recipe Bundle (1-Click)')}
                            </span>
                          </button>
                        )}

                        {post.userId && post.userId !== user?.id && (
                          <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                            {t(
                              `★ Mua từ công thức này giúp tác giả ${post.authorName} nhận +20 điểm ROAR.`,
                              `★ Shopping this recipe rewards author ${post.authorName} with +20 ROAR pts.`
                            )}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Bar & Expandable Threaded Comments */}
                <div>
                  <div className="px-4 sm:px-5 py-3 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleHeart(post)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer tabular-nums ${
                          post.likedByMe
                            ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600'
                            : 'hover:bg-black/5 dark:hover:bg-white/10 text-[#202020]/70 dark:text-[#F1EFEA]/70'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${post.likedByMe ? 'fill-rose-600 text-rose-600' : ''}`} />
                        <span>{post.hearts}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleComments(post.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer tabular-nums ${
                          commentsOpen
                            ? 'bg-[#00552B]/10 text-[#00552B] dark:bg-[#C6A667]/15 dark:text-[#C6A667]'
                            : 'hover:bg-black/5 dark:hover:bg-white/10 text-[#202020]/70 dark:text-[#F1EFEA]/70'
                        }`}
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{post.commentsCount}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Link
                        to={(() => {
                          const m = (post.brewMethod || '').toLowerCase();
                          const methodKey = m.includes('v60') || m.includes('pour')
                            ? 'v60'
                            : m.includes('espresso') || m.includes('moka')
                              ? 'espresso'
                              : m.includes('cold')
                                ? 'coldbrew'
                                : 'phin';
                          const ratioMatch = String(post.ratio || '').match(/1\s*[:/]\s*(\d+(?:\.\d+)?)/);
                          const ratioNum = ratioMatch ? Number(ratioMatch[1]) : undefined;
                          const params = new URLSearchParams();
                          params.set('method', methodKey);
                          if (ratioNum && Number.isFinite(ratioNum)) params.set('ratio', String(ratioNum));
                          params.set('recipeTitle', (lang === 'vi' ? post.productNameVi : post.productNameEn) || post.brewMethod);
                          params.set('author', post.authorName);
                          if (post.tempC) params.set('temp', post.tempC);
                          return localePath(`/dong-ho-pha-che?${params.toString()}`);
                        })()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold transition-colors"
                      >
                        <Timer className="w-3.5 h-3.5 text-[#C6A667]" />
                        <span>{t('Pha ngay', 'Brew Timer')}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleSave(post.id)}
                        aria-label={t('Lưu công thức', 'Save recipe')}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          isSaved
                            ? 'text-[#00552B] dark:text-[#C6A667]'
                            : 'text-[#202020]/55 dark:text-[#F1EFEA]/55 hover:text-[#00552B]'
                        }`}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {commentsOpen && (
                    <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-[#202020]/8 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-[#0E1512]/60 space-y-3">
                      {loadingComments[post.id] ? (
                        <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                          {t('Đang tải bình luận...', 'Loading comments...')}
                        </p>
                      ) : postComments.length === 0 ? (
                        <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                          {t('Chưa có bình luận nào. Hãy mở lời khen hoặc hỏi bí quyết pha nhé!', 'No comments yet. Say hello or ask about this brew!')}
                        </p>
                      ) : (
                        <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                          {postComments.map((c) => (
                            <div key={c.id} className="flex items-start gap-2 text-xs">
                              <MemberAvatar
                                name={c.author_name}
                                avatarUrl={c.author_avatar_url}
                                size="xs"
                                onClick={c.user_id ? () => setProfileMemberId(c.user_id) : undefined}
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={!c.user_id}
                                    onClick={() => c.user_id && setProfileMemberId(c.user_id)}
                                    className="font-bold text-[#202020] dark:text-[#F1EFEA] hover:underline cursor-pointer"
                                  >
                                    {c.author_name}
                                  </button>
                                  {c.author_role === 'admin' && (
                                    <span className="text-[10px] font-bold text-[#00552B] dark:text-[#C6A667]">
                                      · ROAR Roaster
                                    </span>
                                  )}
                                </div>
                                <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed mt-0.5">
                                  {c.content}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <form onSubmit={(e) => handleSendComment(e, post.id)} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={commentDrafts[post.id] || ''}
                          onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                          placeholder={
                            user
                              ? t('Viết bình luận của bạn...', 'Write a comment...')
                              : t('Đăng nhập để bình luận...', 'Sign in to comment...')
                          }
                          className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs"
                        />
                        <button
                          type="submit"
                          disabled={sendingComment === post.id}
                          className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          {sendingComment === post.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CommunityMemberProfileModal
        memberId={profileMemberId}
        onClose={() => setProfileMemberId(null)}
      />
    </div>
  );
};
