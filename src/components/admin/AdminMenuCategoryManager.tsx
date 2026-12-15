import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  Eye,
  EyeOff,
  FolderTree,
  Menu as MenuIcon,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import {
  DEFAULT_CMS_CATEGORIES,
  DEFAULT_CMS_MENUS,
  QUICK_CMS_PAGES,
  parseCmsCategories,
  parseCmsMenus,
  type CmsCategoryItem,
  type CmsMenuItem,
  type CmsMenuLocation,
  type CmsSubMenuItem,
} from '../../lib/cmsNavigation';

export type { CmsCategoryItem, CmsMenuItem, CmsMenuLocation, CmsSubMenuItem };
export { DEFAULT_CMS_CATEGORIES, DEFAULT_CMS_MENUS };

interface AdminMenuCategoryManagerProps {
  settings: Record<string, string>;
  onSaved?: (nextSettings: Record<string, string>) => void;
}

export const AdminMenuCategoryManager: React.FC<AdminMenuCategoryManagerProps> = ({
  settings,
  onSaved,
}) => {
  const { t } = useI18n();
  const { apiFetch, showToast, refreshBootstrap } = useStore();

  const [subTab, setSubTab] = useState<'menus' | 'categories'>('menus');
  const [menuLocation, setMenuLocation] = useState<CmsMenuLocation>('header');
  const [menus, setMenus] = useState<CmsMenuItem[]>(() => parseCmsMenus(settings.cms_menus_json));
  const [categories, setCategories] = useState<CmsCategoryItem[]>(() =>
    parseCmsCategories(settings.cms_categories_json)
  );
  const [saving, setSaving] = useState(false);

  // Expanded parent menus in level-2 editor
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({
    'm-coffee': true,
    'm-discover': false,
    'm-partners': false,
  });

  // Left-panel Add Menu Item form (supports both Level-1 and Level-2!)
  const [newMenuParentId, setNewMenuParentId] = useState<string>(''); // '' = Level 1, parentId = Level 2
  const [newMenuVi, setNewMenuVi] = useState('');
  const [newMenuEn, setNewMenuEn] = useState('');
  const [newMenuPath, setNewMenuPath] = useState('/shop');
  const [newMenuGroupVi, setNewMenuGroupVi] = useState('');
  const [newMenuGroupEn, setNewMenuGroupEn] = useState('');
  const [newMenuHighlight, setNewMenuHighlight] = useState(false);

  // Inline quick-add sub-menu per parent
  const [inlineSubParentId, setInlineSubParentId] = useState<string | null>(null);
  const [inlineSubVi, setInlineSubVi] = useState('');
  const [inlineSubEn, setInlineSubEn] = useState('');
  const [inlineSubPath, setInlineSubPath] = useState('/shop');
  const [inlineSubGroupVi, setInlineSubGroupVi] = useState('');
  const [inlineSubGroupEn, setInlineSubGroupEn] = useState('');
  const [inlineSubHighlight, setInlineSubHighlight] = useState(false);

  // New category form (supports Level-1 & Level-2 parentId!)
  const [newCatVi, setNewCatVi] = useState('');
  const [newCatEn, setNewCatEn] = useState('');
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatType, setNewCatType] = useState<'product' | 'journal'>('product');
  const [newCatParentId, setNewCatParentId] = useState<string>('');
  const [newCatDescVi, setNewCatDescVi] = useState('');

  useEffect(() => {
    setMenus(parseCmsMenus(settings.cms_menus_json));
    setCategories(parseCmsCategories(settings.cms_categories_json));
  }, [settings.cms_menus_json, settings.cms_categories_json]);

  // Reset selected parent when switching menu location away from header
  useEffect(() => {
    if (menuLocation !== 'header') {
      setNewMenuParentId('');
    }
  }, [menuLocation]);

  const filteredMenus = useMemo(
    () => menus.filter((m) => m.location === menuLocation),
    [menus, menuLocation]
  );

  const headerParentOptions = useMemo(
    () => menus.filter((m) => m.location === 'header'),
    [menus]
  );

  const existingGroupsForSelectedParent = useMemo(() => {
    const targetId = newMenuParentId || inlineSubParentId;
    if (!targetId) return [];
    const parent = menus.find((m) => m.id === targetId);
    if (!parent?.children?.length) return [];
    const seen = new Map<string, string>();
    for (const c of parent.children) {
      const gVi = (c.groupVi || '').trim();
      if (gVi && !seen.has(gVi)) {
        seen.set(gVi, (c.groupEn || gVi).trim());
      }
    }
    return Array.from(seen.entries()).map(([vi, en]) => ({ vi, en }));
  }, [menus, newMenuParentId, inlineSubParentId]);

  const totalLevel2Count = useMemo(
    () =>
      menus
        .filter((m) => m.location === 'header')
        .reduce((acc, m) => acc + (m.children?.length || 0), 0),
    [menus]
  );

  const toggleParentExpand = (id: string) => {
    setExpandedParents((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const moveMenuItem = (id: string, dir: -1 | 1) => {
    const locItems = menus.filter((m) => m.location === menuLocation);
    const otherItems = menus.filter((m) => m.location !== menuLocation);
    const idx = locItems.findIndex((m) => m.id === id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= locItems.length) return;
    const copy = [...locItems];
    [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
    setMenus([...otherItems, ...copy]);
  };

  const moveSubMenuItem = (parentId: string, subId: string, dir: -1 | 1) => {
    setMenus((prev) =>
      prev.map((m) => {
        if (m.id !== parentId) return m;
        const list = [...(m.children || [])];
        const idx = list.findIndex((c) => c.id === subId);
        const targetIdx = idx + dir;
        if (idx < 0 || targetIdx < 0 || targetIdx >= list.length) return m;
        [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];
        return { ...m, children: list };
      })
    );
  };

  const updateSubMenuItem = (
    parentId: string,
    subId: string,
    patch: Partial<CmsSubMenuItem>
  ) => {
    setMenus((prev) =>
      prev.map((m) => {
        if (m.id !== parentId) return m;
        return {
          ...m,
          children: (m.children || []).map((c) => (c.id === subId ? { ...c, ...patch } : c)),
        };
      })
    );
  };

  const deleteSubMenuItem = (parentId: string, subId: string) => {
    setMenus((prev) =>
      prev.map((m) => {
        if (m.id !== parentId) return m;
        return {
          ...m,
          children: (m.children || []).filter((c) => c.id !== subId),
        };
      })
    );
  };

  const addMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMenuVi.trim() || !newMenuPath.trim()) return;

    if (menuLocation === 'header' && newMenuParentId) {
      const subItem: CmsSubMenuItem = {
        id: `sub-${Date.now()}`,
        labelVi: newMenuVi.trim(),
        labelEn: newMenuEn.trim() || newMenuVi.trim(),
        path: newMenuPath.trim(),
        groupVi: newMenuGroupVi.trim(),
        groupEn: newMenuGroupEn.trim() || newMenuGroupVi.trim(),
        highlight: newMenuHighlight,
        visible: true,
      };
      setMenus((prev) =>
        prev.map((m) =>
          m.id === newMenuParentId
            ? { ...m, children: [...(m.children || []), subItem] }
            : m
        )
      );
      setExpandedParents((prev) => ({ ...prev, [newMenuParentId]: true }));
      showToast(t('Đã thêm mục menu cấp 2 (bấm Lưu thay đổi để áp dụng)', 'Added level-2 submenu item (click Save to apply)'));
    } else {
      const item: CmsMenuItem = {
        id: `m-${Date.now()}`,
        location: menuLocation,
        labelVi: newMenuVi.trim(),
        labelEn: newMenuEn.trim() || newMenuVi.trim(),
        path: newMenuPath.trim(),
        visible: true,
        children: [],
      };
      setMenus((prev) => [...prev, item]);
    }
    setNewMenuVi('');
    setNewMenuEn('');
    setNewMenuPath('/shop');
    setNewMenuGroupVi('');
    setNewMenuGroupEn('');
    setNewMenuHighlight(false);
  };

  const handleInlineAddSubMenu = (e: React.FormEvent, parentId: string) => {
    e.preventDefault();
    if (!inlineSubVi.trim() || !inlineSubPath.trim()) return;
    const subItem: CmsSubMenuItem = {
      id: `sub-${Date.now()}`,
      labelVi: inlineSubVi.trim(),
      labelEn: inlineSubEn.trim() || inlineSubVi.trim(),
      path: inlineSubPath.trim(),
      groupVi: inlineSubGroupVi.trim(),
      groupEn: inlineSubGroupEn.trim() || inlineSubGroupVi.trim(),
      highlight: inlineSubHighlight,
      visible: true,
    };
    setMenus((prev) =>
      prev.map((m) =>
        m.id === parentId ? { ...m, children: [...(m.children || []), subItem] } : m
      )
    );
    setInlineSubVi('');
    setInlineSubEn('');
    setInlineSubPath('/shop');
    setInlineSubGroupVi('');
    setInlineSubGroupEn('');
    setInlineSubHighlight(false);
    setInlineSubParentId(null);
  };

  const addCategoryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatVi.trim()) return;
    const slug =
      newCatSlug.trim() ||
      newCatVi
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    const item: CmsCategoryItem = {
      id: `cat-${Date.now()}`,
      slug: slug || `cat-${Date.now()}`,
      nameVi: newCatVi.trim(),
      nameEn: newCatEn.trim() || newCatVi.trim(),
      type: newCatType,
      parentId: newCatParentId || undefined,
      descriptionVi: newCatDescVi.trim(),
      descriptionEn: newCatDescVi.trim(),
      visible: true,
    };
    setCategories((prev) => [...prev, item]);
    setNewCatVi('');
    setNewCatEn('');
    setNewCatSlug('');
    setNewCatParentId('');
    setNewCatDescVi('');
  };

  const moveCategory = (id: string, dir: -1 | 1) => {
    const idx = categories.findIndex((c) => c.id === id);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= categories.length) return;
    const copy = [...categories];
    [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
    setCategories(copy);
  };

  const parentCategoriesForType = useMemo(
    () => categories.filter((c) => c.type === newCatType && !c.parentId),
    [categories, newCatType]
  );

  // Order categories so Level-2 children appear neatly right beneath their Level-1 parent
  const orderedCategories = useMemo(() => {
    const topLevel = categories.filter((c) => !c.parentId || !categories.some((p) => p.id === c.parentId));
    const result: Array<{ cat: CmsCategoryItem; isChild: boolean; parentName?: string }> = [];
    for (const parent of topLevel) {
      result.push({ cat: parent, isChild: false });
      const children = categories.filter((c) => c.parentId === parent.id);
      for (const ch of children) {
        result.push({ cat: ch, isChild: true, parentName: parent.nameVi });
      }
    }
    return result;
  }, [categories]);

  const saveAll = async () => {
    setSaving(true);
    try {
      const payload = {
        cms_menus_json: JSON.stringify(menus),
        cms_categories_json: JSON.stringify(categories),
      };
      const res = await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        onSaved?.({ ...settings, ...payload });
        await refreshBootstrap();
        showToast(
          t(
            'Đã lưu cấu trúc Menu cấp 1, Menu cấp 2 & Danh mục toàn website!',
            'Saved Level-1 & Level-2 Menus & Categories structure!'
          )
        );
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || t('Không thể lưu cài đặt menu.', 'Failed to save menu settings.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const fieldCls =
    'mt-1 w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#3E5C4E] bg-[#F8F5EF] dark:bg-[#23362E] text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-400 text-xs focus:outline-none focus:border-[#00552B] dark:focus:border-[#E2C585] focus:ring-2 focus:ring-[#00552B]/15 dark:focus:ring-[#E2C585]/20 transition-colors';
  const rowInputCls =
    'px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-[#3E5C4E] bg-white dark:bg-[#23362E] text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-400 text-xs focus:outline-none focus:border-[#00552B] dark:focus:border-[#E2C585] transition-colors';
  const subInputCls =
    'px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-[#3E5C4E] bg-[#F8F5EF] dark:bg-[#23362E] text-slate-900 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-400 text-xs focus:outline-none focus:border-[#00552B] dark:focus:border-[#E2C585] transition-colors';
  const subGroupInputCls =
    'px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-[#354F43] bg-slate-50 dark:bg-[#1B2A24] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-400 text-[11px] focus:outline-none focus:border-[#00552B] dark:focus:border-[#E2C585] transition-colors';
  const cardCls =
    'bg-white dark:bg-[#16221D] p-5 rounded-xl border border-slate-200 dark:border-[#2C4238]';

  return (
    <div className="space-y-6 text-slate-900 dark:text-slate-100">
      {/* Header Bar */}
      <div className={`flex flex-wrap items-center justify-between gap-4 ${cardCls}`}>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            {t('Quản lý Menu Cấp 1, Menu Cấp 2 & Danh mục', 'Level 1 & Level 2 Menus & Categories Manager')}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            {t(
              'Chỉnh sửa trực tiếp thanh điều hướng Đầu trang, Mega Menu cấp 2, Thanh danh mục nhanh, Chân trang và hệ thống Danh mục sản phẩm / Tạp chí.',
              'Configure Header primary menus, Level-2 Mega Menu sub-items, Quick-Access bar, Footer menus, and nested Categories.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMenus(DEFAULT_CMS_MENUS);
              setCategories(DEFAULT_CMS_CATEGORIES);
              showToast(
                t(
                  'Đã khôi phục cấu trúc mặc định (bấm Lưu thay đổi để áp dụng)',
                  'Reset to defaults (click Save Changes to apply)'
                )
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#3A5549] bg-white dark:bg-[#1F3029] text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-[#293E35] cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Mặc định', 'Reset')}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={saveAll}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#004422] dark:bg-[#0F7E47] dark:hover:bg-[#129655] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? t('Đang lưu...', 'Saving...') : t('Lưu thay đổi', 'Save Changes')}</span>
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-[#2C4238] pb-3">
        <button
          type="button"
          onClick={() => setSubTab('menus')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
            subTab === 'menus'
              ? 'bg-[#00552B] dark:bg-[#0F7E47] text-white shadow-xs'
              : 'bg-white dark:bg-[#182620] border border-slate-200 dark:border-[#2F463C] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#22352D]'
          }`}
        >
          <MenuIcon className="w-4 h-4" />
          <span>
            {t('Cấu trúc Menu (Cấp 1 & Cấp 2)', 'Navigation Menus (L1 & L2)')} ({totalLevel2Count}{' '}
            {t('mục cấp 2', 'L2 items')})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('categories')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-colors ${
            subTab === 'categories'
              ? 'bg-[#00552B] dark:bg-[#0F7E47] text-white shadow-xs'
              : 'bg-white dark:bg-[#182620] border border-slate-200 dark:border-[#2F463C] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#22352D]'
          }`}
        >
          <FolderTree className="w-4 h-4" />
          <span>
            {t('Danh mục Website (Cấp 1 & 2)', 'Site Categories (L1 & L2)')} ({categories.length})
          </span>
        </button>
      </div>

      {/* TAB 1: MENUS (LEVEL 1 + LEVEL 2) */}
      {subTab === 'menus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Location selector + Add Level 1 / Level 2 form */}
          <div className="lg:col-span-4 space-y-4">
            <div className={`${cardCls} space-y-3`}>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                {t('Chọn vị trí Menu', 'Select Menu Location')}
              </h3>
              <div className="flex flex-col gap-1.5">
                {[
                  {
                    id: 'header',
                    vi: 'Menu Đầu Trang (Cấp 1 & Mega Menu Cấp 2)',
                    en: 'Header Primary (L1 & L2 Mega Menu)',
                  },
                  {
                    id: 'header_quickbar',
                    vi: 'Thanh Danh Mục Nhanh (Ngay dưới Header)',
                    en: 'Quick-Access Category Bar (Sub-Header)',
                  },
                  { id: 'footer_explore', vi: 'Chân trang — Khám phá', en: 'Footer — Explore' },
                  { id: 'footer_support', vi: 'Chân trang — Hỗ trợ', en: 'Footer — Support' },
                ].map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setMenuLocation(loc.id as CmsMenuLocation)}
                    className={`text-left px-3 py-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors border ${
                      menuLocation === loc.id
                        ? 'bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#00552B] dark:text-[#F0D69A] border-[#00552B]/35 dark:border-[#C6A667]/60'
                        : 'bg-[#F8F5EF] dark:bg-[#1E2E27] text-slate-700 dark:text-slate-200 border-transparent dark:border-[#2D4339] hover:bg-slate-200/70 dark:hover:bg-[#263A31]'
                    }`}
                  >
                    {t(loc.vi, loc.en)}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={addMenuItem} className={`${cardCls} space-y-3`}>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                {t('Thêm mục vào Menu', 'Add Menu Item')}
              </h3>

              {menuLocation === 'header' && (
                <div>
                  <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    {t('Cấp độ Menu (Cấp 1 hoặc Menu con Cấp 2)', 'Menu Level (Level 1 or Level 2 Submenu)')}
                  </label>
                  <select
                    value={newMenuParentId}
                    onChange={(e) => setNewMenuParentId(e.target.value)}
                    className={`${fieldCls} font-medium`}
                  >
                    <option value="">{t('Menu Cấp 1 (Hiển thị trực tiếp trên thanh chính)', 'Level 1 (Top Header Item)')}</option>
                    {headerParentOptions.map((p) => (
                      <option key={p.id} value={p.id}>
                        ↳ {t('Menu Cấp 2 thuộc:', 'Level 2 under:')} {p.labelVi}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {t('Chọn nhanh trang có sẵn', 'Quick-pick existing page')}
                </label>
                <select
                  onChange={(e) => {
                    const p = QUICK_CMS_PAGES.find((x) => x.path === e.target.value);
                    if (p) {
                      setNewMenuVi(p.labelVi);
                      setNewMenuEn(p.labelEn);
                      setNewMenuPath(p.path);
                    }
                  }}
                  defaultValue=""
                  className={fieldCls}
                >
                  <option value="">{t('-- Chọn trang --', '-- Select page --')}</option>
                  {QUICK_CMS_PAGES.map((p) => (
                    <option key={p.path} value={p.path}>
                      {p.labelVi} ({p.path})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {t('Tên hiển thị (Tiếng Việt)', 'Label (Vietnamese)')}
                </label>
                <input
                  value={newMenuVi}
                  onChange={(e) => setNewMenuVi(e.target.value)}
                  placeholder="VD: Cà phê Cold Brew"
                  className={fieldCls}
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {t('Tên hiển thị (English)', 'Label (English)')}
                </label>
                <input
                  value={newMenuEn}
                  onChange={(e) => setNewMenuEn(e.target.value)}
                  placeholder="e.g. Cold Brew Coffee"
                  className={fieldCls}
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {t('Đường dẫn (URL / Route)', 'URL / Route')}
                </label>
                <input
                  value={newMenuPath}
                  onChange={(e) => setNewMenuPath(e.target.value)}
                  placeholder="/shop hoặc https://..."
                  className={`${fieldCls} font-mono`}
                  required
                />
              </div>

              {menuLocation === 'header' && newMenuParentId && (
                <div className="p-3 rounded-lg bg-[#00552B]/5 dark:bg-[#C6A667]/12 border border-[#00552B]/20 dark:border-[#C6A667]/35 space-y-2.5">
                  <p className="text-[11px] font-bold text-[#00552B] dark:text-[#E5C98B]">
                    {t('Nhóm cột Mega Menu (Tùy chọn)', 'Mega Menu Column Group (Optional)')}
                  </p>
                  {existingGroupsForSelectedParent.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {existingGroupsForSelectedParent.map((g) => (
                        <button
                          key={g.vi}
                          type="button"
                          onClick={() => {
                            setNewMenuGroupVi(g.vi);
                            setNewMenuGroupEn(g.en);
                          }}
                          className="px-2 py-0.5 rounded bg-white dark:bg-[#23362E] border border-slate-300 dark:border-[#3E5C4E] text-slate-700 dark:text-slate-200 text-[10px] font-medium hover:border-[#00552B] dark:hover:border-[#E2C585] cursor-pointer"
                        >
                          {g.vi}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={newMenuGroupVi}
                      onChange={(e) => setNewMenuGroupVi(e.target.value)}
                      placeholder={t('Tên nhóm cột VI', 'Group VI')}
                      className={rowInputCls}
                    />
                    <input
                      value={newMenuGroupEn}
                      onChange={(e) => setNewMenuGroupEn(e.target.value)}
                      placeholder={t('Tên nhóm cột EN', 'Group EN')}
                      className={rowInputCls}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newMenuHighlight}
                      onChange={(e) => setNewMenuHighlight(e.target.checked)}
                      className="rounded accent-[#00552B] dark:accent-[#0F7E47]"
                    />
                    <span>{t('Làm nổi bật màu thương hiệu', 'Highlight with brand accent')}</span>
                  </label>
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#004422] dark:bg-[#0F7E47] dark:hover:bg-[#129655] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {menuLocation === 'header' && newMenuParentId
                    ? t('Thêm mục Menu Cấp 2', 'Add Level-2 Submenu Item')
                    : t('Thêm vào Menu', 'Add to Menu')}
                </span>
              </button>
            </form>
          </div>

          {/* Right: Menu structure list with expandable Level-2 children */}
          <div className={`lg:col-span-8 ${cardCls} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                {t('Danh sách mục trong Menu', 'Menu Structure')} ({filteredMenus.length})
              </h3>
              <span className="text-[11px] text-slate-600 dark:text-slate-300">
                {menuLocation === 'header'
                  ? t('Bấm "Menu cấp 2" trên từng mục để mở rộng & chỉnh sửa danh mục con', 'Expand any header item to manage Level-2 dropdown links')
                  : t('Dùng nút lên/xuống để sắp xếp thứ tự', 'Use arrows to reorder')}
              </span>
            </div>

            <div className="space-y-3">
              {filteredMenus.map((item, idx) => {
                const subItems = item.children || [];
                const isExpanded = Boolean(expandedParents[item.id]);
                const supportsLevel2 = menuLocation === 'header';

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border transition-colors ${
                      item.visible
                        ? 'border-slate-200 dark:border-[#324A3F] bg-[#F8F5EF] dark:bg-[#1B2B24]'
                        : 'border-dashed border-slate-300 dark:border-[#354E43] bg-slate-100/70 dark:bg-[#15211C]/70 opacity-70'
                    }`}
                  >
                    {/* Level 1 Row */}
                    <div className="p-3 flex flex-wrap items-center gap-2.5">
                      <div className="flex flex-col gap-0.5 text-slate-600 dark:text-slate-300">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveMenuItem(item.id, -1)}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                          title={t('Lên trên', 'Move up')}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === filteredMenus.length - 1}
                          onClick={() => moveMenuItem(item.id, 1)}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                          title={t('Xuống dưới', 'Move down')}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex-1 min-w-[240px] grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          value={item.labelVi}
                          onChange={(e) =>
                            setMenus((prev) =>
                              prev.map((m) => (m.id === item.id ? { ...m, labelVi: e.target.value } : m))
                            )
                          }
                          placeholder="Tên VI"
                          className={`${rowInputCls} font-semibold`}
                        />
                        <input
                          value={item.labelEn}
                          onChange={(e) =>
                            setMenus((prev) =>
                              prev.map((m) => (m.id === item.id ? { ...m, labelEn: e.target.value } : m))
                            )
                          }
                          placeholder="Label EN"
                          className={rowInputCls}
                        />
                        <input
                          value={item.path}
                          onChange={(e) =>
                            setMenus((prev) =>
                              prev.map((m) => (m.id === item.id ? { ...m, path: e.target.value } : m))
                            )
                          }
                          placeholder="/path"
                          className={`${rowInputCls} font-mono`}
                        />
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {supportsLevel2 && (
                          <button
                            type="button"
                            onClick={() => toggleParentExpand(item.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                              isExpanded
                                ? 'bg-[#00552B] dark:bg-[#0F7E47] text-white'
                                : 'bg-white dark:bg-[#23362E] border border-[#00552B]/30 dark:border-[#C6A667]/50 text-[#00552B] dark:text-[#E5C98B] hover:bg-[#00552B]/5 dark:hover:bg-[#2B4238]'
                            }`}
                          >
                            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            <span>
                              {t('Cấp 2', 'L2')} ({subItems.length})
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setMenus((prev) =>
                              prev.map((m) => (m.id === item.id ? { ...m, visible: !m.visible } : m))
                            )
                          }
                          className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
                          title={item.visible ? t('Đang hiện (bấm để ẩn)', 'Visible') : t('Đang ẩn (bấm để hiện)', 'Hidden')}
                        >
                          {item.visible ? (
                            <Eye className="w-4 h-4 text-[#00552B] dark:text-[#E5C98B]" />
                          ) : (
                            <EyeOff className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenus((prev) => prev.filter((m) => m.id !== item.id))}
                          className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-500/15 cursor-pointer"
                          title={t('Xóa mục', 'Delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Level 2 Nested Children Panel */}
                    {supportsLevel2 && isExpanded && (
                      <div className="px-3 pb-3 pt-2 border-t border-slate-200 dark:border-[#2E443A] bg-white/80 dark:bg-[#131E19] rounded-b-xl">
                        <div className="pl-3 sm:pl-4 border-l-2 border-[#00552B]/40 dark:border-[#C6A667]/60 space-y-2.5 pt-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#E5C98B] flex items-center gap-1.5">
                              <CornerDownRight className="w-3.5 h-3.5" />
                              {t(`Danh mục Menu Cấp 2 của "${item.labelVi}"`, `Level-2 Submenu of "${item.labelEn}"`)} ({subItems.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setInlineSubParentId(inlineSubParentId === item.id ? null : item.id);
                                setInlineSubVi('');
                                setInlineSubEn('');
                                setInlineSubPath('/shop');
                                setInlineSubGroupVi(subItems[subItems.length - 1]?.groupVi || '');
                                setInlineSubGroupEn(subItems[subItems.length - 1]?.groupEn || '');
                                setInlineSubHighlight(false);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#00552B] hover:bg-[#004422] dark:bg-[#0F7E47] dark:hover:bg-[#129655] text-white text-[11px] font-semibold cursor-pointer transition-colors"
                            >
                              <Plus className="w-3 h-3" />
                              <span>{t('Thêm mục cấp 2', 'Add L2 Item')}</span>
                            </button>
                          </div>

                          {/* Inline Quick Add Form for Level 2 */}
                          {inlineSubParentId === item.id && (
                            <form
                              onSubmit={(e) => handleInlineAddSubMenu(e, item.id)}
                              className="p-3 rounded-lg bg-[#00552B]/5 dark:bg-[#C6A667]/12 border border-[#00552B]/25 dark:border-[#C6A667]/40 space-y-2"
                            >
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input
                                  value={inlineSubVi}
                                  onChange={(e) => setInlineSubVi(e.target.value)}
                                  placeholder={t('Tên mục cấp 2 (VI) *', 'Submenu Label (VI) *')}
                                  className={rowInputCls}
                                  required
                                />
                                <input
                                  value={inlineSubEn}
                                  onChange={(e) => setInlineSubEn(e.target.value)}
                                  placeholder={t('Tên tiếng Anh (EN)', 'Label (EN)')}
                                  className={rowInputCls}
                                />
                                <input
                                  value={inlineSubPath}
                                  onChange={(e) => setInlineSubPath(e.target.value)}
                                  placeholder="/coffee/roasted"
                                  className={`${rowInputCls} font-mono`}
                                  required
                                />
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                                <input
                                  value={inlineSubGroupVi}
                                  onChange={(e) => setInlineSubGroupVi(e.target.value)}
                                  placeholder={t('Nhóm cột Mega Menu (VI)', 'Column Group (VI)')}
                                  className={rowInputCls}
                                />
                                <input
                                  value={inlineSubGroupEn}
                                  onChange={(e) => setInlineSubGroupEn(e.target.value)}
                                  placeholder={t('Nhóm cột (EN)', 'Column Group (EN)')}
                                  className={rowInputCls}
                                />
                                <div className="flex items-center justify-between gap-2">
                                  <label className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-200 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={inlineSubHighlight}
                                      onChange={(e) => setInlineSubHighlight(e.target.checked)}
                                      className="accent-[#00552B] dark:accent-[#0F7E47]"
                                    />
                                    <span>{t('Nổi bật', 'Highlight')}</span>
                                  </label>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setInlineSubParentId(null)}
                                      className="px-2.5 py-1 rounded border border-slate-300 dark:border-[#3E5C4E] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 text-[11px] font-medium cursor-pointer"
                                    >
                                      {t('Hủy', 'Cancel')}
                                    </button>
                                    <button
                                      type="submit"
                                      className="px-3 py-1 rounded bg-[#00552B] dark:bg-[#0F7E47] text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      {t('Thêm', 'Add')}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </form>
                          )}

                          {subItems.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400 py-2 italic">
                              {t(
                                'Chưa có mục menu cấp 2 nào. Bấm "Thêm mục cấp 2" để tạo dropdown menu cho mục này.',
                                'No level-2 items yet. Click "Add L2 Item" to create a dropdown menu.'
                              )}
                            </p>
                          ) : (
                            <div className="space-y-2">
                              {subItems.map((sub, sIdx) => (
                                <div
                                  key={sub.id}
                                  className={`p-2.5 rounded-lg border flex flex-wrap items-center gap-2 ${
                                    sub.visible
                                      ? 'bg-white dark:bg-[#192821] border-slate-200 dark:border-[#30473D]'
                                      : 'bg-slate-50/70 dark:bg-[#16221D]/60 border-dashed border-slate-300 dark:border-[#354E43] opacity-65'
                                  }`}
                                >
                                  <div className="flex flex-col gap-0.5 text-slate-600 dark:text-slate-300">
                                    <button
                                      type="button"
                                      disabled={sIdx === 0}
                                      onClick={() => moveSubMenuItem(item.id, sub.id, -1)}
                                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                      title={t('Lên trên', 'Move up')}
                                    >
                                      <ArrowUp className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={sIdx === subItems.length - 1}
                                      onClick={() => moveSubMenuItem(item.id, sub.id, 1)}
                                      className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                                      title={t('Xuống dưới', 'Move down')}
                                    >
                                      <ArrowDown className="w-3 h-3" />
                                    </button>
                                  </div>

                                  <div className="flex-1 min-w-[240px] space-y-1.5">
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                                      <input
                                        value={sub.labelVi}
                                        onChange={(e) =>
                                          updateSubMenuItem(item.id, sub.id, { labelVi: e.target.value })
                                        }
                                        placeholder="Tên VI"
                                        className={`${subInputCls} font-medium`}
                                      />
                                      <input
                                        value={sub.labelEn}
                                        onChange={(e) =>
                                          updateSubMenuItem(item.id, sub.id, { labelEn: e.target.value })
                                        }
                                        placeholder="Label EN"
                                        className={subInputCls}
                                      />
                                      <input
                                        value={sub.path}
                                        onChange={(e) =>
                                          updateSubMenuItem(item.id, sub.id, { path: e.target.value })
                                        }
                                        placeholder="/path"
                                        className={`${subInputCls} text-[11px] font-mono`}
                                      />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                      <input
                                        value={sub.groupVi || ''}
                                        onChange={(e) =>
                                          updateSubMenuItem(item.id, sub.id, { groupVi: e.target.value })
                                        }
                                        placeholder={t('Nhóm cột Mega Menu VI (vd: Cà Phê Rang Xay)', 'Column Group VI')}
                                        className={subGroupInputCls}
                                      />
                                      <input
                                        value={sub.groupEn || ''}
                                        onChange={(e) =>
                                          updateSubMenuItem(item.id, sub.id, { groupEn: e.target.value })
                                        }
                                        placeholder={t('Nhóm cột Mega Menu EN', 'Column Group EN')}
                                        className={subGroupInputCls}
                                      />
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateSubMenuItem(item.id, sub.id, { highlight: !sub.highlight })
                                      }
                                      className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                                        sub.highlight
                                          ? 'bg-[#C6A667]/25 text-[#9A7A3A] dark:text-[#F0D69A] border border-[#C6A667]/40'
                                          : 'text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
                                      }`}
                                      title={t('Bật/Tắt làm nổi bật', 'Toggle brand highlight')}
                                    >
                                      <Sparkles className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateSubMenuItem(item.id, sub.id, { visible: !sub.visible })
                                      }
                                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
                                      title={sub.visible ? t('Đang hiện', 'Visible') : t('Đang ẩn', 'Hidden')}
                                    >
                                      {sub.visible ? (
                                        <Eye className="w-3.5 h-3.5 text-[#00552B] dark:text-[#E5C98B]" />
                                      ) : (
                                        <EyeOff className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => deleteSubMenuItem(item.id, sub.id)}
                                      className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-500/15 cursor-pointer"
                                      title={t('Xóa mục cấp 2', 'Delete submenu item')}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORIES (LEVEL 1 & LEVEL 2) */}
      {subTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Add Category */}
          <form onSubmit={addCategoryItem} className={`lg:col-span-4 ${cardCls} space-y-3 h-fit`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
              {t('Thêm danh mục (Cấp 1 / Cấp 2)', 'Add Category (Level 1 / 2)')}
            </h3>
            <div>
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {t('Loại danh mục', 'Category Type')}
              </label>
              <select
                value={newCatType}
                onChange={(e) => {
                  setNewCatType(e.target.value as 'product' | 'journal');
                  setNewCatParentId('');
                }}
                className={fieldCls}
              >
                <option value="product">{t('Danh mục Sản phẩm', 'Product Category')}</option>
                <option value="journal">{t('Danh mục Nhật ký / Tạp chí', 'Journal Category')}</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {t('Danh mục cha (Chọn nếu là danh mục cấp 2)', 'Parent Category (Optional for Level 2)')}
              </label>
              <select
                value={newCatParentId}
                onChange={(e) => setNewCatParentId(e.target.value)}
                className={fieldCls}
              >
                <option value="">{t('— Không có (Danh mục cấp 1) —', '— None (Top-level Category) —')}</option>
                {parentCategoriesForType.map((p) => (
                  <option key={p.id} value={p.id}>
                    ↳ {p.nameVi}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {t('Tên danh mục (Tiếng Việt)', 'Name (Vietnamese)')}
              </label>
              <input
                value={newCatVi}
                onChange={(e) => setNewCatVi(e.target.value)}
                placeholder="VD: Cà phê Cold Brew"
                className={fieldCls}
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {t('Tên danh mục (English)', 'Name (English)')}
              </label>
              <input
                value={newCatEn}
                onChange={(e) => setNewCatEn(e.target.value)}
                placeholder="e.g. Cold Brew Series"
                className={fieldCls}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {t('Đường dẫn tĩnh (Slug)', 'Slug')}
              </label>
              <input
                value={newCatSlug}
                onChange={(e) => setNewCatSlug(e.target.value)}
                placeholder="cold-brew (tự tạo nếu để trống)"
                className={`${fieldCls} font-mono`}
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                {t('Mô tả ngắn', 'Description')}
              </label>
              <textarea
                rows={2}
                value={newCatDescVi}
                onChange={(e) => setNewCatDescVi(e.target.value)}
                className={fieldCls}
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#004422] dark:bg-[#0F7E47] dark:hover:bg-[#129655] text-white text-xs font-semibold cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Thêm danh mục', 'Add Category')}</span>
            </button>
          </form>

          {/* Right: Categories tree */}
          <div className={`lg:col-span-8 ${cardCls} space-y-3`}>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
              {t('Tất cả danh mục (Cấp 1 & Cấp 2)', 'All Categories (L1 & L2)')} ({categories.length})
            </h3>
            <div className="space-y-2">
              {orderedCategories.map(({ cat, isChild, parentName }) => {
                const rawIdx = categories.findIndex((c) => c.id === cat.id);
                return (
                  <div
                    key={cat.id}
                    className={`p-3.5 rounded-lg border flex flex-wrap items-center gap-3 ${
                      isChild ? 'ml-6 sm:ml-10' : ''
                    } ${
                      cat.visible
                        ? 'border-slate-200 dark:border-[#324A3F] bg-[#F8F5EF] dark:bg-[#1C2C25]'
                        : 'border-dashed border-slate-300 dark:border-[#354E43] bg-slate-100/70 dark:bg-[#15211C]/60 opacity-65'
                    }`}
                  >
                    <div className="flex flex-col gap-0.5 text-slate-600 dark:text-slate-300">
                      <button
                        type="button"
                        disabled={rawIdx <= 0}
                        onClick={() => moveCategory(cat.id, -1)}
                        className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={rawIdx >= categories.length - 1}
                        onClick={() => moveCategory(cat.id, 1)}
                        className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex-1 min-w-[200px]">
                      <div className="flex flex-wrap items-center gap-2">
                        {isChild && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[#00552B] dark:text-[#E5C98B]">
                            <CornerDownRight className="w-3 h-3" />
                            {t('Cấp 2', 'L2')}
                          </span>
                        )}
                        <span className="font-bold text-xs text-slate-900 dark:text-slate-50">{cat.nameVi}</span>
                        <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#E5C98B]">
                          · {cat.type === 'product' ? t('Sản phẩm', 'Product') : t('Tạp chí', 'Journal')}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          /{cat.slug}
                        </span>
                        {parentName && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            ({t('Thuộc:', 'Under:')} {parentName})
                          </span>
                        )}
                      </div>
                      {cat.descriptionVi && (
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                          {cat.descriptionVi}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setCategories((prev) =>
                            prev.map((c) => (c.id === cat.id ? { ...c, visible: !c.visible } : c))
                          )
                        }
                        className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"
                      >
                        {cat.visible ? (
                          <Eye className="w-4 h-4 text-[#00552B] dark:text-[#E5C98B]" />
                        ) : (
                          <EyeOff className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCategories((prev) =>
                            prev
                              .filter((c) => c.id !== cat.id)
                              .map((c) => (c.parentId === cat.id ? { ...c, parentId: undefined } : c))
                          )
                        }
                        className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
