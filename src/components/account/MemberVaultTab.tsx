import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  BookmarkCheck,
  Coffee,
  ExternalLink,
  Flame,
  Gamepad2,
  Play,
  RefreshCw,
  Search,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';

export interface SavedRecipeRecord {
  id: number;
  user_id: number;
  source_entry_id: string;
  title: string;
  author_name: string;
  category: string;
  product_slug: string;
  ratio: string;
  ingredients: string;
  steps: string;
  is_own_submission: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface SavedGameRecord {
  id: number;
  user_id: number;
  game_key: string;
  game_title: string;
  game_title_en?: string;
  category: string;
  current_level: number;
  max_level: number;
  high_score: number;
  last_score: number;
  play_count: number;
  resume_path: string;
  is_bookmarked: boolean;
  last_played_at: string;
}

interface MemberVaultTabProps {
  onCountsChange?: (counts: { recipes: number; games: number }) => void;
}

export const MemberVaultTab: React.FC<MemberVaultTabProps> = ({ onCountsChange }) => {
  const { t, lang, localePath } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [subView, setSubView] = useState<'games' | 'recipes'>('games');
  const [loading, setLoading] = useState(true);
  const [games, setGames] = useState<SavedGameRecord[]>([]);
  const [recipes, setRecipes] = useState<SavedRecipeRecord[]>([]);
  const [gameSearch, setGameSearch] = useState('');
  const [gameFilter, setGameFilter] = useState<'all' | 'bookmarked'>('all');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeFilter, setRecipeFilter] = useState<'all' | 'mine'>('all');

  const loadVault = useCallback(async () => {
    setLoading(true);
    try {
      const [gRes, rRes] = await Promise.all([
        apiFetch('/api/account/saved-games'),
        apiFetch('/api/account/saved-recipes'),
      ]);
      const gData = gRes.ok ? await gRes.json().catch(() => null) : null;
      const rData = rRes.ok ? await rRes.json().catch(() => null) : null;
      const nextGames = Array.isArray(gData?.games) ? gData.games : [];
      const nextRecipes = Array.isArray(rData?.recipes) ? rData.recipes : [];
      setGames(nextGames);
      setRecipes(nextRecipes);
      onCountsChange?.({ recipes: nextRecipes.length, games: nextGames.length });
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  }, [apiFetch, onCountsChange]);

  useEffect(() => {
    void loadVault();
  }, [loadVault]);

  const filteredGames = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    return games.filter((g) => {
      if (gameFilter === 'bookmarked' && !g.is_bookmarked) return false;
      if (!q) return true;
      return [g.game_title, g.game_title_en || '', g.game_key, g.category]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [games, gameSearch, gameFilter]);

  const filteredRecipes = useMemo(() => {
    const q = recipeSearch.trim().toLowerCase();
    return recipes.filter((r) => {
      if (recipeFilter === 'mine' && !r.is_own_submission) return false;
      if (!q) return true;
      return [r.title, r.author_name, r.category, r.product_slug, r.ratio, r.ingredients, r.steps]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [recipes, recipeSearch, recipeFilter]);

  const handleToggleGameBookmark = async (g: SavedGameRecord) => {
    try {
      const res = await apiFetch('/api/account/saved-games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameKey: g.game_key,
          gameTitle: g.game_title,
          category: g.category,
          currentLevel: g.current_level,
          maxLevel: g.max_level,
          highScore: g.high_score,
          lastScore: g.last_score,
          resumePath: g.resume_path,
          isBookmarked: !g.is_bookmarked,
        }),
      });
      if (res.ok) {
        setGames((prev) =>
          prev.map((item) =>
            item.game_key === g.game_key ? { ...item, is_bookmarked: !g.is_bookmarked } : item
          )
        );
      }
    } catch {
      showToast(t('Không thể cập nhật trạng thái ghim game.', 'Unable to update game bookmark.'));
    }
  };

  const handleDeleteGame = async (gameKey: string) => {
    try {
      const res = await apiFetch(`/api/account/saved-games/${encodeURIComponent(gameKey)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const nextGames = games.filter((g) => g.game_key !== gameKey);
        setGames(nextGames);
        onCountsChange?.({ recipes: recipes.length, games: nextGames.length });
        showToast(t('Đã xóa game khỏi danh sách lưu.', 'Removed game from saved list.'));
      }
    } catch {
      showToast(t('Không thể xóa lúc này.', 'Unable to remove right now.'));
    }
  };

  const handleDeleteRecipe = async (recipe: SavedRecipeRecord) => {
    try {
      const res = await apiFetch(`/api/account/saved-recipes/${recipe.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const nextRecipes = recipes.filter((r) => r.id !== recipe.id);
        setRecipes(nextRecipes);
        onCountsChange?.({ recipes: nextRecipes.length, games: games.length });
        showToast(t(`Đã xóa công thức “${recipe.title}”.`, `Removed recipe “${recipe.title}”.`));
      }
    } catch {
      showToast(t('Không thể xóa công thức lúc này.', 'Unable to remove recipe right now.'));
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Switcher & Quick Links */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubView('games')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              subView === 'games'
                ? 'bg-[#00552B] text-white'
                : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/80 border border-[#202020]/10 dark:border-white/10'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
            <span>{t('Kho Game đã chơi & Chơi tiếp', 'Played & Saved Games')}</span>
            <span className="font-mono text-[11px] tabular-nums opacity-85">({games.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubView('recipes')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              subView === 'recipes'
                ? 'bg-[#00552B] text-white'
                : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/80 dark:text-[#F1EFEA]/80 border border-[#202020]/10 dark:border-white/10'
            }`}
          >
            <Coffee className="w-4 h-4" />
            <span>{t('Công thức Thi pha chế đã lưu', 'Saved Brew Recipes')}</span>
            <span className="font-mono text-[11px] tabular-nums opacity-85">({recipes.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={localePath(subView === 'games' ? '/play' : '/community?tab=recipes')}
            className="px-3 py-2 rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/35 text-[#00552B] dark:text-[#C6A667] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#00552B]/5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>
              {subView === 'games'
                ? t('Mở Trung tâm Games', 'Open Games Hub')
                : t('Mở Thi Công Thức', 'Open Recipe Contest')}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => void loadVault()}
            className="p-2 rounded-xl border border-[#202020]/10 dark:border-white/10 text-[#202020]/70 dark:text-[#F1EFEA]/70 hover:text-[#00552B] dark:hover:text-[#C6A667] cursor-pointer"
            title={t('Làm mới dữ liệu', 'Refresh')}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* GAMES VAULT */}
      {subView === 'games' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#202020]/45 dark:text-[#F1EFEA]/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={gameSearch}
                onChange={(e) => setGameSearch(e.target.value)}
                placeholder={t('Tìm nhanh game đã chơi theo tên, thể loại...', 'Search played games by name or genre...')}
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setGameFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  gameFilter === 'all'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75'
                }`}
              >
                {t('Tất cả', 'All')} ({games.length})
              </button>
              <button
                type="button"
                onClick={() => setGameFilter('bookmarked')}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  gameFilter === 'bookmarked'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75'
                }`}
              >
                {t('Đã ghim chơi tiếp', 'Bookmarked')} ({games.filter((g) => g.is_bookmarked).length})
              </button>
            </div>
          </div>

          {loading ? (
            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {t('Đang tải kho game của bạn...', 'Loading your game archive...')}
            </div>
          ) : filteredGames.length === 0 ? (
            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-8 text-center space-y-3">
              <Gamepad2 className="w-8 h-8 mx-auto text-[#00552B]/60 dark:text-[#C6A667]/70" />
              <p className="text-sm font-semibold text-[#202020] dark:text-[#F1EFEA]">
                {games.length === 0
                  ? t('Bạn chưa có lịch sử game nào được lưu.', 'No saved games yet.')
                  : t('Không tìm thấy game phù hợp với từ khóa.', 'No games match your search.')}
              </p>
              <Link
                to={localePath('/play')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {t('Khám phá kho Games ROAR', 'Explore ROAR Games')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredGames.map((g) => {
                const resumeTarget = g.resume_path?.startsWith('/')
                  ? localePath(g.resume_path)
                  : localePath(`/play?game=${encodeURIComponent(g.game_key)}`);
                return (
                  <article
                    key={g.game_key}
                    className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                            {g.category}
                          </span>
                          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] truncate mt-0.5">
                            {lang === 'en' && g.game_title_en ? g.game_title_en : g.game_title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleGameBookmark(g)}
                          title={g.is_bookmarked ? t('Bỏ ghim', 'Unpin') : t('Ghim chơi tiếp', 'Pin to resume')}
                          className={`p-1.5 rounded-lg border cursor-pointer shrink-0 ${
                            g.is_bookmarked
                              ? 'border-[#C6A667]/50 bg-[#C6A667]/15 text-[#8C6D32] dark:text-[#E8C984]'
                              : 'border-[#202020]/10 dark:border-white/10 text-[#202020]/50 dark:text-[#F1EFEA]/50 hover:text-[#00552B]'
                          }`}
                        >
                          {g.is_bookmarked ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                        <div className="rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] p-2">
                          <div className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Kỷ lục', 'Best')}</div>
                          <div className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            {g.high_score.toLocaleString()}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] p-2">
                          <div className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Màn cao nhất', 'Level')}</div>
                          <div className="text-xs font-mono font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                            Lv.{g.max_level}
                          </div>
                        </div>
                        <div className="rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] p-2">
                          <div className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Số lượt', 'Plays')}</div>
                          <div className="text-xs font-mono font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                            {g.play_count}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-[#202020]/50 dark:text-[#F1EFEA]/50 truncate">
                        {g.last_played_at ? String(g.last_played_at).slice(0, 16).replace('T', ' ') : ''}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {g.id > 0 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteGame(g.game_key)}
                            className="p-1.5 rounded-lg border border-[#202020]/10 dark:border-white/10 text-[#202020]/50 dark:text-[#F1EFEA]/50 hover:text-red-600 cursor-pointer"
                            title={t('Xóa khỏi lịch sử lưu', 'Remove from saved')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <Link
                          to={resumeTarget}
                          className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>{t('Chơi tiếp', 'Resume')}</span>
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* RECIPES VAULT */}
      {subView === 'recipes' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#202020]/45 dark:text-[#F1EFEA]/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={recipeSearch}
                onChange={(e) => setRecipeSearch(e.target.value)}
                placeholder={t('Tìm công thức theo tên món, nguyên liệu, loại hạt...', 'Search recipes by title, ingredients, roast...')}
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] text-xs text-[#202020] dark:text-[#F1EFEA] focus:outline-none focus:border-[#00552B]"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setRecipeFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  recipeFilter === 'all'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75'
                }`}
              >
                {t('Tất cả', 'All')} ({recipes.length})
              </button>
              <button
                type="button"
                onClick={() => setRecipeFilter('mine')}
                className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                  recipeFilter === 'mine'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-[#F1EFEA]/75'
                }`}
              >
                {t('Bài dự thi của tôi', 'My Submissions')} ({recipes.filter((r) => Boolean(r.is_own_submission)).length})
              </button>
            </div>
          </div>

          {loading ? (
            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {t('Đang tải công thức đã lưu...', 'Loading saved recipes...')}
            </div>
          ) : filteredRecipes.length === 0 ? (
            <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-8 text-center space-y-3">
              <Trophy className="w-8 h-8 mx-auto text-[#00552B]/60 dark:text-[#C6A667]/70" />
              <p className="text-sm font-semibold text-[#202020] dark:text-[#F1EFEA]">
                {recipes.length === 0
                  ? t('Bạn chưa lưu công thức nào từ mục Thi Công Thức.', 'No saved recipes from Recipe Contest yet.')
                  : t('Không tìm thấy công thức phù hợp.', 'No matching recipes found.')}
              </p>
              <Link
                to={localePath('/community?tab=recipes')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold"
              >
                <Coffee className="w-3.5 h-3.5" />
                {t('Khám phá & Lưu Công Thức', 'Browse & Save Recipes')}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredRecipes.map((r) => (
                <article
                  key={r.id}
                  className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                          <Coffee className="w-3.5 h-3.5" />
                          <span>{r.ratio || r.category}</span>
                          {Boolean(r.is_own_submission) && (
                            <span className="px-1.5 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[10px] font-bold">
                              {t('Của tôi', 'Mine')}
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] mt-1">{r.title}</h3>
                        <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                          {t(`Tác giả: ${r.author_name || 'ROAR Barista'}`, `By ${r.author_name || 'ROAR Barista'}`)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecipe(r)}
                        className="p-1.5 rounded-lg border border-[#202020]/10 dark:border-white/10 text-[#202020]/50 dark:text-[#F1EFEA]/50 hover:text-red-600 cursor-pointer shrink-0"
                        title={t('Xóa khỏi kho lưu', 'Remove recipe')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {r.ingredients && (
                      <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-2.5 text-xs space-y-1">
                        <div className="font-semibold text-[#202020] dark:text-[#F1EFEA] flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-[#C6A667]" />
                          {t('Nguyên liệu:', 'Ingredients:')}
                        </div>
                        <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">{r.ingredients}</p>
                      </div>
                    )}

                    {r.steps && (
                      <p className="text-xs text-[#202020]/80 dark:text-[#F1EFEA]/80 whitespace-pre-line leading-relaxed">
                        {r.steps}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
                    <Link
                      to={localePath(`/product/${r.product_slug}`)}
                      className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline truncate"
                    >
                      {t('Hạt gợi ý:', 'Roast:')} {r.product_slug}
                    </Link>
                    <span className="text-[10px] font-mono text-[#202020]/50 dark:text-[#F1EFEA]/50 shrink-0">
                      {String(r.updated_at || r.created_at || '').slice(0, 10)}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
