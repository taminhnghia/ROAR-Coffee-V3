import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  Clock,
  Coffee,
  Flame,
  Heart,
  Plus,
  ShoppingBag,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import {
  getIsoWeekKey,
  getNextSundayCountdown,
  getVotedRecipeIds,
  loadWeeklyRecipes,
  submitWeeklyRecipe,
  voteForRecipe,
  type BrewRecipeEntry,
  type RecipeCategory,
} from '../lib/engagementCloudService';
import { gameSound } from './games/RoarGamesSound';

const CATEGORIES: Array<{ id: 'all' | RecipeCategory; vi: string; en: string }> = [
  { id: 'all', vi: 'Tất cả', en: 'All' },
  { id: 'phin', vi: 'Phin Việt', en: 'Vietnamese Phin' },
  { id: 'salt', vi: 'Cà Phê Muối', en: 'Salt Cream' },
  { id: 'coldbrew', vi: 'Cold Brew', en: 'Cold Brew' },
  { id: 'espresso', vi: 'Espresso', en: 'Espresso' },
  { id: 'creative', vi: 'Mix Sáng Tạo', en: 'Signature Mix' },
];

const ROAR_PRODUCT_OPTIONS = [
  { slug: 'robusta-house-blend', label: 'ROAR Robusta House Blend (Đậm vị Phin)' },
  { slug: 'arabica-selection', label: 'ROAR Arabica Selection Cầu Đất (Hương hoa)' },
  { slug: 'signature-reserve', label: 'ROAR Signature Reserve (Hậu vị Socola)' },
  { slug: 'roar-espresso-gold', label: 'ROAR Espresso Gold (Crema dày)' },
  { slug: 'roar-espresso', label: 'ROAR Espresso (Cân bằng)' },
];

export const RecipeContestHub: React.FC = () => {
  const { t, localePath } = useI18n();
  const { user, apiFetch, addToCart, setCartOpen, setPendingVoucherCode, showToast } = useStore();
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [recipes, setRecipes] = useState<BrewRecipeEntry[]>([]);
  const [votedIds, setVotedIds] = useState<string[]>(() => getVotedRecipeIds());
  const [savedEntryIds, setSavedEntryIds] = useState<string[]>([]);
  const [savingEntryId, setSavingEntryId] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<'all' | RecipeCategory>('all');
  const [showSubmit, setShowSubmit] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [countdown, setCountdown] = useState(() => getNextSundayCountdown());

  // Form fields
  const [authorName, setAuthorName] = useState(user?.fullName || '');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RecipeCategory>('phin');
  const [productSlug, setProductSlug] = useState('robusta-house-blend');
  const [ratio, setRatio] = useState('25g bột · 85ml nước 92°C');
  const [ingredients, setIngredients] = useState('');
  const [steps, setSteps] = useState('');

  useEffect(() => {
    loadWeeklyRecipes().then(setRecipes);
    fetchProductsWithFallback()
      .then((list) => {
        if (Array.isArray(list)) setProducts(list.filter((p) => p.status === 'active'));
      })
      .catch(() => {});
    const id = window.setInterval(() => setCountdown(getNextSundayCountdown()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const handleQuickAddContestRoast = (item: BrewRecipeEntry) => {
    const matched = products.find((p) => p.slug === item.productSlug) || products[0];
    if (!matched) {
      navigate(localePath(`/product/${item.productSlug}`));
      return;
    }
    const firstVar = matched.variants?.[0] || {
      label: 'Standard',
      priceVnd: matched.price_vnd,
      priceUsd: matched.price_usd,
    };
    addToCart({
      productId: matched.id,
      slug: matched.slug,
      sku: matched.sku,
      nameVi: matched.name_vi,
      nameEn: matched.name_en,
      variantLabel: firstVar.label,
      unitPriceVnd: firstVar.priceVnd,
      unitPriceUsd: firstVar.priceUsd,
      quantity: 1,
      imageKey: matched.image_key,
      unit: 'unit',
    });
    setCartOpen(true);
    showToast(
      t(
        `Đã thêm ${matched.name_vi} vào giỏ để bạn pha thử món "${item.title}"!`,
        `Added ${matched.name_en} to cart so you can brew "${item.title}"!`
      )
    );
  };

  useEffect(() => {
    if (user?.fullName && !authorName) setAuthorName(user.fullName);
  }, [user]);

  useEffect(() => {
    if (!user) {
      setSavedEntryIds([]);
      return;
    }
    apiFetch('/api/account/saved-recipes')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.recipes && Array.isArray(d.recipes)) {
          setSavedEntryIds(d.recipes.map((r: any) => String(r.source_entry_id || '')));
        }
      })
      .catch(() => {});
  }, [user?.id, apiFetch]);

  const handleToggleSaveRecipe = async (entry: BrewRecipeEntry) => {
    if (!user) {
      showToast(
        t(
          'Vui lòng đăng nhập tài khoản thành viên để lưu công thức vào hồ sơ cá nhân!',
          'Please sign in to save recipes to your member account!'
        )
      );
      navigate(localePath('/account'));
      return;
    }
    const alreadySaved = savedEntryIds.includes(entry.entryId);
    setSavingEntryId(entry.entryId);
    try {
      if (alreadySaved) {
        const res = await apiFetch(`/api/account/saved-recipes/${encodeURIComponent(entry.entryId)}`, {
          method: 'DELETE',
        });
        if (res.ok) {
          setSavedEntryIds((prev) => prev.filter((id) => id !== entry.entryId));
          showToast(t(`Đã bỏ lưu công thức “${entry.title}”.`, `Removed “${entry.title}” from saved recipes.`));
        }
      } else {
        const res = await apiFetch('/api/account/saved-recipes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceEntryId: entry.entryId,
            title: entry.title,
            authorName: entry.authorName,
            category: entry.category,
            productSlug: entry.productSlug,
            ratio: entry.ratio,
            ingredients: entry.ingredients,
            steps: entry.steps,
            isOwnSubmission: false,
          }),
        });
        if (res.ok) {
          setSavedEntryIds((prev) => (prev.includes(entry.entryId) ? prev : [...prev, entry.entryId]));
          gameSound.playCorrect();
          showToast(
            t(
              `Đã lưu “${entry.title}” vào Tài khoản Thành viên!`,
              `Saved “${entry.title}” to your Member Account!`
            )
          );
        }
      }
    } catch {
      showToast(t('Không thể lưu công thức lúc này. Vui lòng thử lại.', 'Unable to save recipe right now.'));
    } finally {
      setSavingEntryId(null);
    }
  };

  const filtered = useMemo(() => {
    const list = filterCat === 'all' ? recipes : recipes.filter((r) => r.category === filterCat);
    return [...list].sort((a, b) => b.votesCount - a.votesCount);
  }, [recipes, filterCat]);

  const top3 = useMemo(() => [...recipes].sort((a, b) => b.votesCount - a.votesCount).slice(0, 3), [recipes]);

  const handleVote = async (entry: BrewRecipeEntry) => {
    if (votedIds.includes(entry.entryId)) {
      showToast(t('Bạn đã bình chọn cho công thức này rồi!', 'You already voted for this recipe!'));
      return;
    }
    gameSound.playCorrect();
    const nextCount = await voteForRecipe(entry);
    setVotedIds((prev) => [...prev, entry.entryId]);
    setRecipes((prev) =>
      prev.map((r) => (r.entryId === entry.entryId ? { ...r, votesCount: nextCount } : r))
    );
    showToast(t(`Đã bình chọn cho “${entry.title}”!`, `Voted for “${entry.title}”!`));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2 || ingredients.trim().length < 2 || steps.trim().length < 2) return;
    setSubmitting(true);
    try {
      const { entry } = await submitWeeklyRecipe({
        authorName: authorName.trim() || t('Barista ROAR', 'ROAR Barista'),
        title,
        category,
        productSlug,
        ratio,
        ingredients,
        steps,
      });
      setRecipes((prev) => [entry, ...prev]);
      setVotedIds((prev) => [...prev, entry.entryId]);

      let savedToAccount = false;
      if (user) {
        try {
          const saveRes = await apiFetch('/api/account/saved-recipes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              sourceEntryId: entry.entryId,
              title: entry.title,
              authorName: entry.authorName,
              category: entry.category,
              productSlug: entry.productSlug,
              ratio: entry.ratio,
              ingredients: entry.ingredients,
              steps: entry.steps,
              isOwnSubmission: true,
            }),
          });
          if (saveRes.ok) {
            savedToAccount = true;
            setSavedEntryIds((prev) => (prev.includes(entry.entryId) ? prev : [...prev, entry.entryId]));
          }
        } catch {
          // non-blocking account archive
        }
      }

      setShowSubmit(false);
      setTitle('');
      setIngredients('');
      setSteps('');
      setPendingVoucherCode('ROARRECIPE15');
      gameSound.playWin();
      showToast(
        savedToAccount
          ? t(
              'Đã đăng & tự động lưu công thức về Tài khoản Thành viên! Tặng bạn mã ROARRECIPE15 (-15%)!',
              'Recipe published & saved to your Member Account! Code ROARRECIPE15 (15% OFF) unlocked!'
            )
          : t(
              'Đã đăng công thức thành công! Tặng bạn mã ROARRECIPE15 (-15%) đã lưu sẵn trong giỏ hàng!',
              'Recipe published! Enjoy code ROARRECIPE15 (15% OFF) saved to your cart!'
            )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-[#0B140F] text-[#F8F5EF] p-6 sm:p-8 border border-[#C6A667]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#E8C984]">
            <span>{t(`CUỘC THI PHA CHẾ TUẦN ${getIsoWeekKey()}`, `WEEKLY BREW CONTEST · ${getIsoWeekKey()}`)}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {t(`Chốt Top sau ${countdown.days}n ${countdown.hours}g`, `Ends in ${countdown.days}d ${countdown.hours}h`)}
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-balance">
            {t('Cuộc Thi & Bình Chọn Công Thức Pha Chế ROAR', 'Weekly Brew Recipe Contest & Live Voting')}
          </h2>
          <p className="text-sm text-[#F8F5EF]/75 leading-relaxed">
            {t(
              'Chia sẻ bí quyết pha Phin, Cà Phê Muối hay Cold Brew đỉnh nhất của bạn. Gửi bài nhận ngay mã ROARRECIPE15 (-15%) · Top 3 công thức nhiều tim nhất mỗi Chủ Nhật nhận quà túi hạt 500g miễn phí!',
              'Submit your signature Phin, Salt Cream, or Cold Brew recipe for an instant 15% OFF code (ROARRECIPE15). Top 3 voted recipes every Sunday win complimentary 500g ROAR bags!'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start lg:self-center">
          {user && (
            <button
              type="button"
              onClick={() => navigate(localePath('/account?tab=recipes_games'))}
              className="px-4 py-3 rounded-xl border border-[#C6A667]/45 bg-white/5 hover:bg-white/10 text-[#F8F5EF] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <BookmarkCheck className="w-4 h-4 text-[#E8C984]" />
              <span>{t('Công thức đã lưu', 'Saved Recipes')}</span>
              <span className="font-mono text-[11px] text-[#E8C984] tabular-nums">({savedEntryIds.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowSubmit((s) => !s)}
            className="px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#D8BA7C] text-[#141A16] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            {showSubmit ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showSubmit ? t('Đóng biểu mẫu', 'Close Form') : t('Gửi công thức nhận -15%', 'Submit Recipe (-15%)')}
          </button>
        </div>
      </section>

      {/* Top 3 Weekly Podium */}
      {top3.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {top3.map((item, idx) => (
            <div
              key={item.entryId}
              className={`rounded-2xl p-4 border flex items-start justify-between gap-3 ${
                idx === 0
                  ? 'bg-gradient-to-br from-[#00552B] to-[#003119] text-white border-[#C6A667]'
                  : 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/10 dark:border-white/10'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className={`text-[11px] font-mono font-bold flex items-center gap-1.5 ${idx === 0 ? 'text-[#E8C984]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                  <Trophy className="w-3.5 h-3.5" />
                  <span>TOP #{idx + 1} · {idx === 0 ? t('Quà Signature 500g', '500g Reserve') : idx === 1 ? t('Voucher -50%', '50% Voucher') : t('Voucher -100K', '100K Voucher')}</span>
                </div>
                <h3 className="text-sm font-bold truncate">{item.title}</h3>
                <p className={`text-xs truncate ${idx === 0 ? 'text-white/75' : 'text-[#202020]/65 dark:text-[#F1EFEA]/65'}`}>
                  {item.authorName}
                </p>
              </div>
              <span className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums inline-flex items-center gap-1 shrink-0 ${
                idx === 0 ? 'bg-white/15 text-[#E8C984]' : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#00552B] dark:text-[#C6A667]'
              }`}>
                <Heart className="w-3.5 h-3.5 fill-current" />
                {item.votesCount}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Submit Recipe Form */}
      {showSubmit && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/25 dark:border-[#C6A667]/30 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C6A667]" />
              {t('Đăng công thức pha chế dự thi tuần này', 'Submit Your Recipe to This Week’s Contest')}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('Tên món (VD: Phin Kem Muối Bơ Sữa)', 'Recipe title')}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
            />
            <input
              type="text"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder={t('Tên của bạn · Thành phố', 'Your name · City')}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as RecipeCategory)}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
            >
              {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>{t(c.vi, c.en)}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <select
              value={productSlug}
              onChange={(e) => setProductSlug(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
            >
              {ROAR_PRODUCT_OPTIONS.map((p) => (
                <option key={p.slug} value={p.slug}>{p.label}</option>
              ))}
            </select>
            <input
              type="text"
              required
              value={ratio}
              onChange={(e) => setRatio(e.target.value)}
              placeholder={t('Tỷ lệ pha (VD: 25g · 85ml · 92°C)', 'Brew ratio')}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <textarea
              rows={3}
              required
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              placeholder={t('Nguyên liệu cần chuẩn bị...', 'Ingredients list...')}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
            />
            <textarea
              rows={3}
              required
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              placeholder={t('Các bước pha chế chi tiết...', 'Step-by-step instructions...')}
              className="px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {submitting ? t('Đang đăng bài...', 'Publishing...') : t('Đăng công thức & Nhận mã -15%', 'Publish Recipe & Get 15% OFF')}
          </button>
        </form>
      )}

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setFilterCat(c.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
              filterCat === c.id
                ? 'bg-[#00552B] text-white border-[#00552B]'
                : 'bg-white dark:bg-[#16221C] text-[#202020]/80 dark:text-[#F1EFEA]/80 border-[#202020]/10 dark:border-white/10'
            }`}
          >
            {t(c.vi, c.en)}
          </button>
        ))}
      </div>

      {/* Recipe Entries Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((item) => {
          const isVoted = votedIds.includes(item.entryId);
          const isSaved = savedEntryIds.includes(item.entryId);
          return (
            <article
              key={item.entryId}
              className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                      <Coffee className="w-3.5 h-3.5" />
                      <span>{item.ratio}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] mt-1">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                      {t(`Bởi ${item.authorName}`, `By ${item.authorName}`)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={savingEntryId === item.entryId}
                      onClick={() => handleToggleSaveRecipe(item)}
                      title={
                        isSaved
                          ? t('Đã lưu vào tài khoản thành viên (nhấn để bỏ lưu)', 'Saved to account (click to remove)')
                          : t('Lưu công thức này về tài khoản thành viên', 'Save recipe to member account')
                      }
                      className={`px-2.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-all shrink-0 disabled:opacity-50 ${
                        isSaved
                          ? 'bg-[#00552B]/12 border-[#00552B]/40 text-[#00552B] dark:bg-[#C6A667]/20 dark:border-[#C6A667]/45 dark:text-[#E8C984]'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/15 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]'
                      }`}
                    >
                      {isSaved ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                      <span className="hidden sm:inline">{isSaved ? t('Đã lưu', 'Saved') : t('Lưu CT', 'Save')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleVote(item)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all tabular-nums shrink-0 ${
                        isVoted
                          ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] hover:border-rose-400'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${isVoted ? 'fill-current' : ''}`} />
                      {item.votesCount}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3 space-y-1.5 text-xs">
                  <div className="font-bold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#C6A667]" />
                    {t('Nguyên liệu:', 'Ingredients:')}
                  </div>
                  <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                    {item.ingredients}
                  </p>
                </div>

                <div className="text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 whitespace-pre-line leading-relaxed">
                  {item.steps}
                </div>
              </div>

              <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => navigate(localePath(`/product/${item.productSlug}`))}
                  className="text-[11px] font-medium text-[#202020]/65 dark:text-[#F1EFEA]/65 hover:text-[#00552B] dark:hover:text-[#C6A667] truncate cursor-pointer"
                >
                  {t('Dùng hạt:', 'Roast:')} <strong className="text-[#00552B] dark:text-[#C6A667] underline">{item.productSlug}</strong>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  {user && isSaved && (
                    <button
                      type="button"
                      onClick={() => navigate(localePath('/account?tab=recipes_games'))}
                      className="px-2.5 py-1.5 rounded-lg border border-[#00552B]/25 dark:border-[#C6A667]/35 text-[#00552B] dark:text-[#C6A667] text-[11px] font-semibold hover:bg-[#00552B]/5 cursor-pointer"
                    >
                      {t('Mở trong Tài khoản', 'View in Account')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleQuickAddContestRoast(item)}
                    className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{t('Thêm hạt vào giỏ', 'Add Roast to Cart')}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
