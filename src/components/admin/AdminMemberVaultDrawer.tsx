import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookmarkCheck,
  Coffee,
  Flame,
  Gamepad2,
  KeyRound,
  Play,
  RefreshCw,
  Search,
  User,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import type { ResetPasswordTarget } from './ResetPasswordModal';

export interface AdminMemberHubRecipe {
  id: number;
  user_id: number;
  member_name: string;
  member_email: string;
  member_code?: string;
  source_entry_id: string;
  title: string;
  author_name: string;
  category: string;
  product_slug: string;
  ratio: string;
  ingredients: string;
  steps: string;
  is_own_submission: number;
  updated_at: string;
}

export interface AdminMemberHubGame {
  id: number;
  user_id: number;
  member_name: string;
  member_email: string;
  member_code?: string;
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

interface AdminMemberVaultDrawerProps {
  member: {
    id: number;
    full_name: string;
    email: string;
    phone?: string;
    member_code?: string;
    role?: string;
    admin_role?: string;
    tier?: string;
    wallet_balance_vnd?: number;
  } | null;
  onClose: () => void;
  onOpenResetPassword: (target: ResetPasswordTarget) => void;
  canResetPassword?: boolean;
}

export const AdminMemberVaultDrawer: React.FC<AdminMemberVaultDrawerProps> = ({
  member,
  onClose,
  onOpenResetPassword,
  canResetPassword = true,
}) => {
  const { t, lang, localePath } = useI18n();
  const { apiFetch } = useStore();
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'games' | 'recipes'>('games');
  const [search, setSearch] = useState('');
  const [savedGames, setSavedGames] = useState<AdminMemberHubGame[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<AdminMemberHubRecipe[]>([]);

  const loadActivity = useCallback(async () => {
    if (!member?.id) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/admin/users/${member.id}/activity`);
      if (res.ok) {
        const d = await res.json();
        setSavedGames(Array.isArray(d.savedGames) ? d.savedGames : []);
        setSavedRecipes(Array.isArray(d.savedRecipes) ? d.savedRecipes : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [member?.id, apiFetch]);

  useEffect(() => {
    if (member?.id) {
      setSearch('');
      void loadActivity();
    }
  }, [member?.id, loadActivity]);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return savedGames;
    return savedGames.filter((g) =>
      [g.game_title, g.game_title_en || '', g.game_key, g.category].join(' ').toLowerCase().includes(q)
    );
  }, [savedGames, search]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return savedRecipes;
    return savedRecipes.filter((r) =>
      [r.title, r.author_name, r.ratio, r.ingredients, r.steps, r.product_slug]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [savedRecipes, search]);

  if (!member) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex justify-end">
      <div className="w-full max-w-xl bg-white dark:bg-[#16221D] h-full border-l border-slate-200 dark:border-[#2C4238] shadow-2xl flex flex-col text-xs">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-[#2C4238] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 truncate">{member.full_name}</h3>
            </div>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all">
              {member.member_code ? `${member.member_code} · ` : ''}
              {member.email}
              {member.phone ? ` · ${member.phone}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={!canResetPassword}
              onClick={() =>
                onOpenResetPassword({
                  id: member.id,
                  email: member.email,
                  fullName: member.full_name,
                  role: member.role,
                  adminRole: member.admin_role,
                  memberCode: member.member_code,
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{t('Cấp lại MK', 'Reset Pass')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-500 hover:text-slate-900 dark:text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-[#2C4238] space-y-3 bg-slate-50/70 dark:bg-[#1D2D26]/60">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTab('games')}
                className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  tab === 'games'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>{t('Games đã chơi', 'Played Games')}</span>
                <span className="font-mono tabular-nums">({savedGames.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('recipes')}
                className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  tab === 'recipes'
                    ? 'bg-[#00552B] text-white'
                    : 'bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200'
                }`}
              >
                <Coffee className="w-3.5 h-3.5" />
                <span>{t('Công thức đã lưu', 'Saved Recipes')}</span>
                <span className="font-mono tabular-nums">({savedRecipes.length})</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => void loadActivity()}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-slate-600 dark:text-slate-300 cursor-pointer"
              title={t('Tải lại', 'Refresh')}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'games'
                  ? t('Tìm game thành viên này đã chơi để mở chơi tiếp...', 'Search games played by this member...')
                  : t('Tìm công thức pha chế đã lưu...', 'Search saved brew recipes...')
              }
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#00552B]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="py-10 text-center text-slate-500 dark:text-slate-400">
              {t('Đang tải dữ liệu thành viên...', 'Loading member archive...')}
            </div>
          ) : tab === 'games' ? (
            filteredGames.length === 0 ? (
              <div className="py-10 text-center text-slate-500 dark:text-slate-400 space-y-2">
                <Gamepad2 className="w-7 h-7 mx-auto opacity-45" />
                <p>{t('Thành viên này chưa có lịch sử game nào được lưu.', 'No saved games for this member yet.')}</p>
              </div>
            ) : (
              filteredGames.map((g) => {
                const resumeUrl = g.resume_path?.startsWith('/')
                  ? localePath(g.resume_path)
                  : localePath(`/play?game=${encodeURIComponent(g.game_key)}`);
                return (
                  <div
                    key={g.game_key}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50/60 dark:bg-[#1D2D26]/50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-slate-50 truncate">
                          {lang === 'en' && g.game_title_en ? g.game_title_en : g.game_title}
                        </span>
                        {g.is_bookmarked && (
                          <BookmarkCheck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{t('Điểm cao:', 'Best:')} <strong className="text-[#00552B] dark:text-[#6EE7A8]">{Number(g.high_score || 0).toLocaleString()}</strong></span>
                        <span>Lv.{g.max_level || 1}</span>
                        <span>{g.play_count || 0} {t('lượt', 'plays')}</span>
                        <span>{String(g.last_played_at || '').slice(0, 16).replace('T', ' ')}</span>
                      </div>
                    </div>
                    <Link
                      to={resumeUrl}
                      className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1 shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{t('Chơi tiếp', 'Resume')}</span>
                    </Link>
                  </div>
                );
              })
            )
          ) : filteredRecipes.length === 0 ? (
            <div className="py-10 text-center text-slate-500 dark:text-slate-400 space-y-2">
              <Coffee className="w-7 h-7 mx-auto opacity-45" />
              <p>{t('Thành viên này chưa lưu công thức pha chế nào.', 'No saved brew recipes for this member yet.')}</p>
            </div>
          ) : (
            filteredRecipes.map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50/60 dark:bg-[#1D2D26]/50 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-[#00552B] dark:text-[#C6A667]">
                      {r.ratio || r.category} {r.is_own_submission ? `· ${t('Bài dự thi', 'Submission')}` : ''}
                    </div>
                    <h4 className="font-bold text-slate-900 dark:text-slate-50 text-sm mt-0.5">{r.title}</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t('Tác giả:', 'Author:')} {r.author_name || member.full_name} · {t('Hạt:', 'Roast:')} {r.product_slug}
                    </p>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                    {String(r.updated_at || '').slice(0, 10)}
                  </span>
                </div>
                {r.ingredients && (
                  <div className="p-2 rounded-lg bg-white dark:bg-[#16221D] border border-slate-200/70 dark:border-[#2C4238] text-[11px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 mr-1">
                      <Flame className="w-3 h-3 text-[#C6A667]" />
                      {t('Nguyên liệu:', 'Ingredients:')}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">{r.ingredients}</span>
                  </div>
                )}
                {r.steps && (
                  <p className="text-[11px] text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {r.steps}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface AdminGlobalMemberVaultPanelProps {
  mode: 'games' | 'recipes';
}

export const AdminGlobalMemberVaultPanel: React.FC<AdminGlobalMemberVaultPanelProps> = ({ mode }) => {
  const { t, lang, localePath } = useI18n();
  const { apiFetch } = useStore();
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [recipes, setRecipes] = useState<AdminMemberHubRecipe[]>([]);
  const [games, setGames] = useState<AdminMemberHubGame[]>([]);

  const loadHub = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/member-hub');
      if (res.ok) {
        const d = await res.json();
        setRecipes(Array.isArray(d.recipes) ? d.recipes : []);
        setGames(Array.isArray(d.games) ? d.games : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadHub();
  }, [loadHub]);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return games;
    return games.filter((g) =>
      [g.game_title, g.game_title_en || '', g.game_key, g.category, g.member_name, g.member_email, g.member_code || '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [games, search]);

  const filteredRecipes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter((r) =>
      [r.title, r.author_name, r.ingredients, r.steps, r.ratio, r.product_slug, r.member_name, r.member_email, r.member_code || '']
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [recipes, search]);

  return (
    <div className="space-y-3">
      <div className="bg-white dark:bg-[#16221D] p-3.5 rounded-xl border border-slate-200 dark:border-[#2C4238] flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              mode === 'games'
                ? t('Tìm nhanh game theo tên game, thành viên, email, mã TV để chơi tiếp...', 'Search games by title, member, email, or code...')
                : t('Tìm công thức pha chế theo tên món, nguyên liệu, thành viên...', 'Search saved recipes by title, ingredients, or member...')
            }
            className="w-full pl-8 pr-3 py-1.5 border border-slate-200 dark:border-[#2C4238] rounded-lg text-xs focus:outline-none focus:border-[#00552B] dark:bg-[#23362E] dark:text-slate-50"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadHub()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('Làm mới', 'Refresh')}</span>
        </button>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-[#16221D] p-8 rounded-xl border border-slate-200 dark:border-[#2C4238] text-center text-xs text-slate-500">
          {t('Đang tải kho lưu trữ thành viên...', 'Loading member archive...')}
        </div>
      ) : mode === 'games' ? (
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
              <tr>
                <th className="p-3 text-left">{t('Trò chơi', 'Game')}</th>
                <th className="p-3 text-left">{t('Thành viên', 'Member')}</th>
                <th className="p-3 text-right">{t('Điểm cao nhất', 'Best Score')}</th>
                <th className="p-3 text-right">{t('Màn / Lượt', 'Level / Plays')}</th>
                <th className="p-3 text-left">{t('Lần chơi cuối', 'Last Played')}</th>
                <th className="p-3 text-right">{t('Mở game', 'Resume')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
              {filteredGames.map((g) => {
                const resumeUrl = g.resume_path?.startsWith('/')
                  ? localePath(g.resume_path)
                  : localePath(`/play?game=${encodeURIComponent(g.game_key)}`);
                return (
                  <tr key={`${g.user_id}-${g.game_key}`} className="hover:bg-slate-50 dark:hover:bg-[#1E2E27]">
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900 dark:text-slate-50">
                          {lang === 'en' && g.game_title_en ? g.game_title_en : g.game_title}
                        </span>
                        {g.is_bookmarked && (
                          <BookmarkCheck className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                        )}
                      </div>
                      <span className="text-[10px] font-mono uppercase text-slate-400">{g.category} · {g.game_key}</span>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{g.member_name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                        {g.member_code ? `${g.member_code} · ` : ''}{g.member_email}
                      </div>
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-[#00552B] dark:text-[#6EE7A8] tabular-nums">
                      {Number(g.high_score || 0).toLocaleString()}
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                      Lv.{g.max_level || 1} · {g.play_count || 0} {t('lượt', 'plays')}
                    </td>
                    <td className="p-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {String(g.last_played_at || '').slice(0, 16).replace('T', ' ')}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <Link
                        to={resumeUrl}
                        className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{t('Chơi tiếp', 'Resume')}</span>
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {filteredGames.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 dark:text-slate-400">
                    {t('Chưa có lịch sử game phù hợp với từ khóa tìm kiếm.', 'No matching played games found.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredRecipes.map((r) => (
            <div
              key={r.id}
              className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 space-y-2.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-mono uppercase text-[#00552B] dark:text-[#C6A667]">
                    {r.ratio || r.category} {r.is_own_submission ? `· ${t('Bài dự thi', 'Contest Entry')}` : ''}
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-slate-50 mt-0.5">{r.title}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('Lưu bởi:', 'Saved by:')} <strong className="text-slate-700 dark:text-slate-200">{r.member_name}</strong> ({r.member_email})
                  </p>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {String(r.updated_at || '').slice(0, 10)}
                </span>
              </div>
              {r.ingredients && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#1D2D26] text-[11px]">
                  <strong className="text-slate-700 dark:text-slate-200">{t('Nguyên liệu:', 'Ingredients:')}</strong>{' '}
                  <span className="text-slate-600 dark:text-slate-300">{r.ingredients}</span>
                </div>
              )}
              {r.steps && (
                <p className="text-[11px] text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {r.steps}
                </p>
              )}
            </div>
          ))}
          {filteredRecipes.length === 0 && (
            <div className="md:col-span-2 bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {t('Chưa có công thức pha chế nào được thành viên lưu.', 'No saved brew recipes found yet.')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
