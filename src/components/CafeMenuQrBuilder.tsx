import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChefHat,
  Coffee,
  Copy,
  Edit3,
  FileText,
  FolderPlus,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';
import { generateGiftQrDataUrl } from './gift/giftExportUtils';
import { PoweredByRoarFooter } from './fnb/FnbOpsToolsPart1';

interface MenuCategory {
  id: string;
  label: string;
}

interface MenuDrink {
  id: string;
  category: string;
  name: string;
  desc: string;
  recipe?: string;
  priceVnd: number;
  priceLargeVnd?: number;
  badge?: '' | 'BEST SELLER' | 'SIGNATURE' | 'NEW' | 'MUST TRY';
}

const STORAGE_KEY = 'roar_cafe_menu_builder_v2';

const DEFAULT_CATEGORIES: MenuCategory[] = [
  { id: 'vietnamese', label: 'CÀ PHÊ PHIN & GU VIỆT' },
  { id: 'espresso', label: 'ESPRESSO SPECIALTY BAR' },
  { id: 'signature', label: 'SIGNATURE & COLD BREW' },
  { id: 'tea_matcha', label: 'TRÀ TRÁI CÂY & MATCHA' },
  { id: 'pastry_snack', label: 'BÁNH NGỌT & ĂN NHẸ' },
];

const DEFAULT_MENU_ITEMS: MenuDrink[] = [
  {
    id: 'm1',
    category: 'vietnamese',
    name: 'Cà Phê Sữa Đá Sài Gòn',
    desc: 'Fine Robusta Honey Đắk Lắk rang mộc · Sữa đặc béo mịn',
    recipe: '25g Phin ROAR Robusta Honey · 85ml nước 94°C (thu 45ml cốt) · 25ml sữa đặc · Đá viên già',
    priceVnd: 35000,
    priceLargeVnd: 42000,
    badge: 'BEST SELLER',
  },
  {
    id: 'm2',
    category: 'vietnamese',
    name: 'Bạc Xỉu Kem Sữa Dừa',
    desc: '3 tầng sữa tươi thanh trùng, cốt Robusta thơm ngậy',
    recipe: '20ml sữa đặc · 90ml sữa tươi không đường · 20ml kem cốt dừa · 25ml cốt cà phê đánh bọt',
    priceVnd: 39000,
    priceLargeVnd: 46000,
  },
  {
    id: 'm3',
    category: 'espresso',
    name: 'Americano Cầu Đất (Nóng/Đá)',
    desc: '100% Arabica Cầu Đất 1.550m · Hương cam vàng & caramel',
    recipe: '18g ROAR Arabica Cầu Đất → 38ml Double Espresso (27s) · 140ml nước lọc mát / nóng 88°C',
    priceVnd: 45000,
    priceLargeVnd: 52000,
  },
  {
    id: 'm4',
    category: 'espresso',
    name: 'Latte Nghệ Nhân (House Blend)',
    desc: 'Double Espresso · Sữa đánh micro-foam mịn lụa',
    recipe: '18g House Blend → 36ml Espresso · 180ml sữa tươi thanh trùng đánh 60°C rót Latte Art',
    priceVnd: 49000,
    priceLargeVnd: 58000,
    badge: 'BEST SELLER',
  },
  {
    id: 'm5',
    category: 'signature',
    name: 'Cold Brew Cam Sả Thảo Mộc',
    desc: 'Ủ lạnh 16 giờ từ hạt Cầu Đất Washed · Thanh mát tỉnh táo',
    recipe: '110ml Cold Brew 1:8 (16h) · 35ml nước cam tươi · 15ml syrup sả gừng · Lát cam vàng sấy',
    priceVnd: 55000,
    priceLargeVnd: 65000,
    badge: 'SIGNATURE',
  },
  {
    id: 'm6',
    category: 'signature',
    name: 'Cà Phê Muối Kem Mặn Huế',
    desc: 'Kem phô mai muối biển hòa quyện cốt Espresso đậm đà',
    recipe: '35ml cốt Espresso/Phin đậm · 20ml sữa đặc · 35ml kem topping đánh bông với 1g muối hồng',
    priceVnd: 49000,
    priceLargeVnd: 56000,
    badge: 'MUST TRY',
  },
];

const QUICK_RECIPE_LIBRARY: Array<Omit<MenuDrink, 'id'>> = [
  {
    category: 'vietnamese',
    name: 'Cà Phê Trứng Phố Cổ',
    desc: 'Lớp kem trứng mật ong béo thơm không tanh phủ trên cốt Robusta nóng',
    recipe: '40ml cốt Robusta nóng · 1 lòng đỏ trứng gà tươi + 20ml sữa đặc + 5ml mật ong + 2ml vani đánh bông 5 phút',
    priceVnd: 49000,
    badge: 'SIGNATURE',
  },
  {
    category: 'signature',
    name: 'Cà Phê Cốt Dừa Đá Xay',
    desc: 'Cốt dừa Bến Tre xay tuyết mịn kết hợp cốt cà phê rang mộc đậm vị',
    recipe: '60ml nước cốt dừa + 30ml sữa đặc + 180g đá xay nhuyễn · Rót 35ml cốt Robusta lắc bọt lên mặt',
    priceVnd: 52000,
    priceLargeVnd: 59000,
    badge: 'BEST SELLER',
  },
  {
    category: 'signature',
    name: 'Matcha Espresso Fusion',
    desc: '3 tầng xanh Matcha Uji Nhật Bản, sữa tươi & Espresso thơm đậm',
    recipe: '3g bột Matcha Uji đánh với 30ml nước 75°C · 120ml sữa tươi + 15ml đường nước · 30ml Espresso',
    priceVnd: 55000,
    priceLargeVnd: 65000,
    badge: 'NEW',
  },
  {
    category: 'espresso',
    name: 'Caramel Macchiato Đá',
    desc: 'Sữa tươi hương vani kết hợp Espresso & sốt caramel nhà làm',
    recipe: '15ml syrup Vanilla · 150ml sữa tươi · 36ml Espresso · 15ml sốt Caramel kẻ caro trên mặt',
    priceVnd: 52000,
    priceLargeVnd: 59000,
  },
  {
    category: 'tea_matcha',
    name: 'Trà Đào Cam Sả Mật Ong',
    desc: 'Trà đen ủ lạnh thanh dịu, đào ngâm giòn ngọt & hương sả tươi',
    recipe: '120ml trà đen ủ · 25ml syrup đào · 20ml nước cam tươi · 10ml mật ong · 3 miếng đào & nhánh sả',
    priceVnd: 45000,
    priceLargeVnd: 52000,
    badge: 'BEST SELLER',
  },
  {
    category: 'tea_matcha',
    name: 'Matcha Latte Kem Phô Mai',
    desc: 'Matcha Uji nguyên chất phủ lớp kem cheese mặn béo mịn',
    recipe: '3.5g Matcha Uji + 40ml nước 75°C · 130ml sữa tươi · 15ml đường · 30ml foam kem phô mai',
    priceVnd: 54000,
    priceLargeVnd: 62000,
    badge: 'NEW',
  },
  {
    category: 'tea_matcha',
    name: 'Trà Oolong Vải Hoa Hồng',
    desc: 'Trà Oolong cao sơn ủ thơm kết hợp vải thiều ngọt thanh',
    recipe: '130ml cốt trà Oolong · 20ml syrup vải · 10ml nước cốt chanh · 3 quả vải ngâm & cánh hoa hồng khô',
    priceVnd: 48000,
    priceLargeVnd: 55000,
  },
  {
    category: 'pastry_snack',
    name: 'Croissant Bơ Pháp Nướng Nóng',
    desc: 'Vỏ ngàn lớp giòn rụm, thơm bơ Elle & Vire · Hoàn hảo khi dùng kèm Latte',
    recipe: 'Nướng làm nóng 175°C trong 3 phút trước khi phục vụ · Dùng kèm mứt bơ/sữa đặc tùy chọn',
    priceVnd: 39000,
    badge: 'MUST TRY',
  },
  {
    category: 'pastry_snack',
    name: 'Tiramisu Cà Phê ROAR',
    desc: 'Bánh ladyfinger thấm đẫm Espresso ROAR & kem Mascarpone Ý',
    recipe: 'Ladyfinger nhúng Espresso Arabica Cầu Đất + 5ml rượu Rhum · Kem Mascarpone · Rắc bột cacao nguyên chất',
    priceVnd: 55000,
    badge: 'SIGNATURE',
  },
];

interface SavedMenuState {
  cafeName: string;
  tagline: string;
  addressNote: string;
  wifiNote: string;
  tableNo: string;
  customQrUrl: string;
  themeKey: 'forest' | 'espresso' | 'cream';
  paperSize: 'a4' | 'a5';
  showProudlyBadge: boolean;
  showRecipesOnMenu: boolean;
  categories: MenuCategory[];
  items: MenuDrink[];
}

function loadSavedMenu(): Partial<SavedMenuState> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export const CafeMenuQrBuilder: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useStore();

  const saved = useMemo(() => loadSavedMenu(), []);

  const [cafeName, setCafeName] = useState(saved?.cafeName || 'ROAR Partner Coffee House');
  const [tagline, setTagline] = useState(saved?.tagline || 'Specialty Espresso & Cà Phê Rang Mộc 100%');
  const [addressNote, setAddressNote] = useState(saved?.addressNote || 'Hotline đặt giao: 0900 888 999 · Mở cửa 06:30 – 22:00');
  const [wifiNote, setWifiNote] = useState(saved?.wifiNote || 'Wi-Fi: ROAR_GUEST · Pass: 88888888');
  const [tableNo, setTableNo] = useState(saved?.tableNo || 'Bàn 05');
  const [customQrUrl, setCustomQrUrl] = useState(saved?.customQrUrl || '');
  const [themeKey, setThemeKey] = useState<'forest' | 'espresso' | 'cream'>(saved?.themeKey || 'forest');
  const [paperSize, setPaperSize] = useState<'a4' | 'a5'>(saved?.paperSize || 'a4');
  const [showProudlyBadge, setShowProudlyBadge] = useState(saved?.showProudlyBadge ?? true);
  const [showRecipesOnMenu, setShowRecipesOnMenu] = useState(saved?.showRecipesOnMenu ?? false);
  const [printMode, setPrintMode] = useState<'customer_menu' | 'barista_recipes'>('customer_menu');

  const [categories, setCategories] = useState<MenuCategory[]>(
    Array.isArray(saved?.categories) && saved.categories.length > 0 ? saved.categories : DEFAULT_CATEGORIES
  );
  const [items, setItems] = useState<MenuDrink[]>(
    Array.isArray(saved?.items) && saved.items.length > 0 ? saved.items : DEFAULT_MENU_ITEMS
  );

  // Add / Edit Dish Form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newCat, setNewCat] = useState<string>(categories[0]?.id || 'signature');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newRecipe, setNewRecipe] = useState('');
  const [newPrice, setNewPrice] = useState('45000');
  const [newPriceLarge, setNewPriceLarge] = useState('');
  const [newBadge, setNewBadge] = useState<MenuDrink['badge']>('');

  // Custom Category Creator
  const [newCategoryName, setNewCategoryName] = useState('');
  const [showRecipeLibrary, setShowRecipeLibrary] = useState(false);

  // Real scannable QR image
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const menuSlug = useMemo(
    () =>
      cafeName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'partner-cafe',
    [cafeName]
  );

  const menuShareUrl = useMemo(() => {
    const trimmed = customQrUrl.trim();
    if (trimmed && /^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://roarcoffee.vn/s/menu-${menuSlug}?table=${encodeURIComponent(tableNo.trim() || '01')}`;
  }, [customQrUrl, menuSlug, tableNo]);

  useEffect(() => {
    let active = true;
    generateGiftQrDataUrl(menuShareUrl, 240)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [menuShareUrl]);

  // Persist automatically so cafe owner never loses customizations
  useEffect(() => {
    try {
      const state: SavedMenuState = {
        cafeName,
        tagline,
        addressNote,
        wifiNote,
        tableNo,
        customQrUrl,
        themeKey,
        paperSize,
        showProudlyBadge,
        showRecipesOnMenu,
        categories,
        items,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [
    cafeName,
    tagline,
    addressNote,
    wifiNote,
    tableNo,
    customQrUrl,
    themeKey,
    paperSize,
    showProudlyBadge,
    showRecipesOnMenu,
    categories,
    items,
  ]);

  const resetDishForm = () => {
    setEditingId(null);
    setNewName('');
    setNewDesc('');
    setNewRecipe('');
    setNewPrice('45000');
    setNewPriceLarge('');
    setNewBadge('');
  };

  const handleSaveDrink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const priceM = Math.max(5000, Math.round(Number(newPrice) || 40000));
    const priceL = newPriceLarge.trim() ? Math.max(priceM, Math.round(Number(newPriceLarge) || 0)) : undefined;

    if (editingId) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === editingId
            ? {
                ...it,
                category: newCat,
                name: newName.trim(),
                desc: newDesc.trim() || 'Pha chế thủ công từ nguyên liệu tuyển chọn',
                recipe: newRecipe.trim(),
                priceVnd: priceM,
                priceLargeVnd: priceL,
                badge: newBadge || '',
              }
            : it
        )
      );
      showToast(t('Đã cập nhật món & công thức trong thực đơn!', 'Updated item & recipe in menu!'));
      resetDishForm();
    } else {
      setItems((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          category: newCat,
          name: newName.trim(),
          desc: newDesc.trim() || 'Pha chế từ hạt rang mộc ROAR Coffee',
          recipe: newRecipe.trim(),
          priceVnd: priceM,
          priceLargeVnd: priceL,
          badge: newBadge || '',
        },
      ]);
      showToast(t('Đã thêm món & công thức mới vào thực đơn quán!', 'Added drink & recipe to cafe menu!'));
      resetDishForm();
    }
  };

  const handleStartEdit = (it: MenuDrink) => {
    setEditingId(it.id);
    setNewCat(it.category);
    setNewName(it.name);
    setNewDesc(it.desc);
    setNewRecipe(it.recipe || '');
    setNewPrice(String(it.priceVnd));
    setNewPriceLarge(it.priceLargeVnd ? String(it.priceLargeVnd) : '');
    setNewBadge(it.badge || '');
  };

  const handleMoveItem = (id: string, dir: -1 | 1) => {
    setItems((prev) => {
      const idx = prev.findIndex((x) => x.id === id);
      if (idx < 0) return prev;
      const item = prev[idx];
      // Find nearest sibling in same category
      let swapIdx = -1;
      for (let i = idx + dir; i >= 0 && i < prev.length; i += dir) {
        if (prev[i].category === item.category) {
          swapIdx = i;
          break;
        }
      }
      if (swapIdx < 0) return prev;
      const copy = [...prev];
      [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
      return copy;
    });
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = newCategoryName.trim();
    if (!cleanLabel) return;
    const id = `cat_${Date.now().toString(36)}`;
    setCategories((prev) => [...prev, { id, label: cleanLabel.toUpperCase() }]);
    setNewCat(id);
    setNewCategoryName('');
    showToast(t(`Đã thêm nhóm thực đơn "${cleanLabel}"!`, `Added menu section "${cleanLabel}"!`));
  };

  const handleDeleteCategory = (catId: string) => {
    if (categories.length <= 1) return;
    const fallbackId = categories.find((c) => c.id !== catId)?.id || 'vietnamese';
    setItems((prev) => prev.map((it) => (it.category === catId ? { ...it, category: fallbackId } : it)));
    setCategories((prev) => prev.filter((c) => c.id !== catId));
    if (newCat === catId) setNewCat(fallbackId);
    showToast(t('Đã xóa nhóm thực đơn (món bên trong đã chuyển sang nhóm khác).', 'Removed category.'));
  };

  const handleAddPresetRecipe = (preset: Omit<MenuDrink, 'id'>) => {
    // Ensure category exists
    if (!categories.some((c) => c.id === preset.category)) {
      const defCat = DEFAULT_CATEGORIES.find((c) => c.id === preset.category);
      if (defCat) setCategories((prev) => [...prev, defCat]);
    }
    setItems((prev) => [
      ...prev,
      {
        ...preset,
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      },
    ]);
    showToast(t(`Đã thêm "${preset.name}" kèm công thức pha chế!`, `Added "${preset.name}" with recipe!`));
  };

  const handleResetDefault = () => {
    setCafeName('ROAR Partner Coffee House');
    setTagline('Specialty Espresso & Cà Phê Rang Mộc 100%');
    setAddressNote('Hotline đặt giao: 0900 888 999 · Mở cửa 06:30 – 22:00');
    setWifiNote('Wi-Fi: ROAR_GUEST · Pass: 88888888');
    setTableNo('Bàn 05');
    setCustomQrUrl('');
    setCategories(DEFAULT_CATEGORIES);
    setItems(DEFAULT_MENU_ITEMS);
    resetDishForm();
    showToast(t('Đã khôi phục thực đơn mẫu ban đầu.', 'Restored default sample menu.'));
  };

  const themeClasses =
    themeKey === 'forest'
      ? 'bg-[#003D25] text-[#F8F5EF] border-[#C6A667]/60'
      : themeKey === 'espresso'
        ? 'bg-[#1A130F] text-[#F8F5EF] border-[#C6A667]/50'
        : 'bg-[#FCFBF8] text-[#1D1B18] border-[#003D25]/25';

  const isDarkSheet = themeKey !== 'cream';

  return (
    <div className="space-y-6">
      {/* Top Banner (Hidden when printing) */}
      <div className="print:hidden rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
              CAFE DIGITAL MENU & TABLE QR BUILDER
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold">
            {t('Trình Tạo Thực Đơn Quán A4/A5 & Mã QR Đặt Tại Bàn', 'Cafe Printable Menu & Table QR Builder')}
          </h2>
          <p className="text-xs text-[#F8F5EF]/80 max-w-2xl">
            {t(
              'Tùy biến tự do danh mục món, thêm món & công thức pha chế riêng, chọn khổ in A4/A5 hoặc phiếu công thức quầy Barista, tạo mã QR đặt tại bàn và xuất bản in PDF ngay.',
              'Customize menu sections, add your own drinks & recipes, pick A4/A5 or Barista Recipe Sheet mode, generate scannable table QR codes, and print PDF instantly.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(menuShareUrl).catch(() => {});
              showToast(t(`Đã chép link Menu QR: ${menuShareUrl}`, `Copied Menu QR link: ${menuShareUrl}`));
            }}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> {t('Chép Link QR', 'Copy QR URL')}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />{' '}
            {printMode === 'barista_recipes'
              ? t('In Phiếu Công Thức Quầy', 'Print Barista Recipes')
              : t(`In Menu ${paperSize.toUpperCase()} / Tent-Card PDF`, `Print ${paperSize.toUpperCase()} Menu & QR`)}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Owner Customization Controls (Hidden on Print) */}
        <div className="lg:col-span-5 print:hidden space-y-4 text-xs">
          {/* 1. Identity & Layout */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('1. Thông Tin Quán, Khổ In & Giao Diện', '1. Cafe Identity, Paper & Theme')}</span>
              </h3>
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1 text-[11px] opacity-65 hover:opacity-100 cursor-pointer"
                title={t('Khôi phục mẫu mặc định', 'Reset to default')}
              >
                <RotateCcw className="w-3 h-3" /> {t('Mặc định', 'Reset')}
              </button>
            </div>
            <input
              type="text"
              value={cafeName}
              onChange={(e) => setCafeName(e.target.value)}
              placeholder={t('Tên Quán Cà Phê', 'Cafe Name')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-bold"
            />
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder={t('Khẩu hiệu quán', 'Tagline')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
            <input
              type="text"
              value={addressNote}
              onChange={(e) => setAddressNote(e.target.value)}
              placeholder={t('Địa chỉ / Hotline / Giờ mở cửa', 'Address / Hotline / Hours')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={tableNo}
                onChange={(e) => setTableNo(e.target.value)}
                placeholder="Bàn 05"
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <input
                type="text"
                value={wifiNote}
                onChange={(e) => setWifiNote(e.target.value)}
                placeholder="Wi-Fi / Pass"
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
            </div>
            <input
              type="url"
              value={customQrUrl}
              onChange={(e) => setCustomQrUrl(e.target.value)}
              placeholder={t('Link QR tùy chỉnh (VD: Zalo OA / Menu online / Để trống dùng link tự động)', 'Custom QR URL (optional)')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />

            {/* Theme + Paper Size */}
            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'forest', label: 'Xanh ROAR' },
                    { id: 'espresso', label: 'Nâu Espresso' },
                    { id: 'cream', label: 'Kem Tối Giản' },
                  ] as const
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setThemeKey(th.id)}
                    className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                      themeKey === th.id ? 'border-[#00552B] bg-[#00552B] text-white' : 'border-[#202020]/15 dark:border-white/15'
                    }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaperSize('a4')}
                  className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    paperSize === 'a4'
                      ? 'border-[#C6A667] bg-[#C6A667]/20 text-[#202020] dark:text-[#E6C987]'
                      : 'border-[#202020]/15 dark:border-white/15 opacity-75'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" /> {t('Khổ A4 Đầy Đủ', 'A4 Full Menu')}
                </button>
                <button
                  type="button"
                  onClick={() => setPaperSize('a5')}
                  className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                    paperSize === 'a5'
                      ? 'border-[#C6A667] bg-[#C6A667]/20 text-[#202020] dark:text-[#E6C987]'
                      : 'border-[#202020]/15 dark:border-white/15 opacity-75'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" /> {t('Khổ A5 Tent-Card', 'A5 Table Card')}
                </button>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={showProudlyBadge}
                  onChange={(e) => setShowProudlyBadge(e.target.checked)}
                  className="accent-[#00552B]"
                />
                <span>{t('Hiển thị huy hiệu "Proudly Serving ROAR Coffee"', 'Show "Proudly Serving ROAR Coffee" seal')}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={showRecipesOnMenu}
                  onChange={(e) => setShowRecipesOnMenu(e.target.checked)}
                  className="accent-[#00552B]"
                />
                <span>{t('Hiển thị ghi chú thành phần / công thức ngay trên thực đơn', 'Show recipe / ingredient notes on menu')}</span>
              </label>
            </div>
          </div>

          {/* 2. Add or Edit Dish & Custom Recipe */}
          <form
            onSubmit={handleSaveDrink}
            className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                {editingId ? (
                  <Edit3 className="w-4 h-4 text-[#C6A667]" />
                ) : (
                  <Plus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                )}
                <span>
                  {editingId
                    ? t('Đang Chỉnh Sửa Món & Công Thức', 'Editing Dish & Recipe')
                    : t('2. Thêm Món & Công Thức Khác Vào Thực Đơn', '2. Add Custom Drink / Dish & Recipe')}
                </span>
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetDishForm}
                  className="inline-flex items-center gap-1 text-[11px] opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> {t('Hủy sửa', 'Cancel')}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-semibold"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
              <select
                value={newBadge}
                onChange={(e) => setNewBadge(e.target.value as MenuDrink['badge'])}
                className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              >
                <option value="">{t('Nhãn: Không gắn', 'Badge: None')}</option>
                <option value="BEST SELLER">BEST SELLER</option>
                <option value="SIGNATURE">SIGNATURE</option>
                <option value="NEW">NEW</option>
                <option value="MUST TRY">MUST TRY</option>
              </select>
            </div>

            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('Tên món (VD: Matcha Espresso Fusion, Trà Sen Vàng...)', 'Drink or Dish Name')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-semibold"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] opacity-65 mb-0.5">{t('Giá chuẩn / Size M (₫) *', 'Regular / M Price (₫) *')}</label>
                <input
                  type="number"
                  step={1000}
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="45000"
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
                />
              </div>
              <div>
                <label className="block text-[10px] opacity-65 mb-0.5">{t('Giá Size L (tùy chọn)', 'Size L Price (optional)')}</label>
                <input
                  type="number"
                  step={1000}
                  value={newPriceLarge}
                  onChange={(e) => setNewPriceLarge(e.target.value)}
                  placeholder="55000"
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right"
                />
              </div>
            </div>

            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder={t('Mô tả hương vị hiển thị cho khách...', 'Short tasting description for customers...')}
              className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />

            <div>
              <label className="block text-[10px] font-semibold text-[#00552B] dark:text-[#E6C987] mb-1">
                <ChefHat className="w-3 h-3 inline mr-1" />
                {t('Công thức pha chế / định lượng nguyên liệu (Barista & tùy chọn in)', 'Brewing Recipe / Ingredients Ratio')}
              </label>
              <textarea
                rows={2}
                value={newRecipe}
                onChange={(e) => setNewRecipe(e.target.value)}
                placeholder={t(
                  'VD: 18g ROAR Espresso → 36ml · 120ml sữa tươi · 20ml kem muối hồng...',
                  'e.g. 18g ROAR Espresso → 36ml · 120ml fresh milk · 20ml sea salt cream...'
                )}
                className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] leading-relaxed"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              {editingId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {editingId ? t('Lưu Thay Đổi Món', 'Save Item Changes') : t('Thêm Món & Công Thức Vào Thực Đơn', 'Add Item & Recipe to Menu')}
            </button>
          </form>

          {/* 3. Custom Menu Categories Manager */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <FolderPlus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('3. Tùy Biến Danh Mục Thực Đơn Riêng', '3. Custom Menu Sections')}</span>
            </h3>
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder={t('Tên nhóm mới (VD: Trà Sữa, Nước Ép, Combo Sáng...)', 'New section (e.g. Fruit Tea, Combos...)')}
                className="flex-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#00552B] text-white font-bold cursor-pointer shrink-0"
              >
                + {t('Tạo nhóm', 'Add')}
              </button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <span
                  key={cat.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-[11px] font-semibold"
                >
                  <span>{cat.label}</span>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat.id)}
                      className="opacity-50 hover:opacity-100 hover:text-red-500 cursor-pointer"
                      title={t('Xóa danh mục', 'Remove section')}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>

          {/* 4. 1-Click Curated Recipe Library */}
          <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3">
            <button
              type="button"
              onClick={() => setShowRecipeLibrary((v) => !v)}
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <span className="text-sm font-bold flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                {t(`4. Kho Món & Công Thức Gợi Ý (${QUICK_RECIPE_LIBRARY.length} món)`, `4. Quick Recipe Library (${QUICK_RECIPE_LIBRARY.length})`)}
              </span>
              <span className="text-[11px] font-bold text-[#00552B] dark:text-[#E6C987]">
                {showRecipeLibrary ? t('Thu gọn', 'Hide') : t('Mở chọn nhanh', 'Browse')}
              </span>
            </button>
            {showRecipeLibrary && (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {QUICK_RECIPE_LIBRARY.map((preset) => (
                  <div
                    key={preset.name}
                    className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-[#0E1512] p-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-bold text-xs">{preset.name} · <span className="font-mono text-[#00552B] dark:text-[#E6C987]">{preset.priceVnd.toLocaleString('vi-VN')}₫</span></p>
                      <p className="text-[11px] opacity-75 line-clamp-1">{preset.desc}</p>
                      {preset.recipe && (
                        <p className="text-[10px] opacity-65 line-clamp-2 italic">
                          {t('Công thức:', 'Recipe:')} {preset.recipe}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddPresetRecipe(preset)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#00552B] text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      + {t('Thêm', 'Add')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Printable Menu Sheet / Barista Recipe Sheet + Table QR */}
        <div className="lg:col-span-7 space-y-3">
          {/* Mode Switcher: Customer Menu vs Barista Recipe Sheet */}
          <div className="print:hidden flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 px-3.5 py-2.5">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPrintMode('customer_menu')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                  printMode === 'customer_menu'
                    ? 'bg-[#00552B] text-white'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Coffee className="w-3.5 h-3.5" /> {t(`Thực Đơn Khách (${paperSize.toUpperCase()})`, `Customer Menu (${paperSize.toUpperCase()})`)}
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('barista_recipes')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                  printMode === 'barista_recipes'
                    ? 'bg-[#00552B] text-white'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <ChefHat className="w-3.5 h-3.5" /> {t('Phiếu Công Thức Pha Chế (Quầy Bar)', 'Barista Recipe Sheet')}
              </button>
            </div>
            <span className="text-[11px] opacity-65 font-mono">
              {items.length} {t('món', 'items')} · {categories.filter((c) => items.some((i) => i.category === c.id)).length} {t('nhóm', 'sections')}
            </span>
          </div>

          {/* Printable Sheet */}
          <div
            className={`mx-auto rounded-2xl border-2 shadow-lg transition-all ${themeClasses} ${
              paperSize === 'a5' ? 'max-w-[540px] p-5 sm:p-6 space-y-5' : 'p-6 sm:p-8 space-y-6'
            }`}
          >
            {/* Sheet Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-current/15 pb-5">
              <div className="space-y-1">
                <p className="text-[10px] font-mono uppercase tracking-[0.22em] opacity-75">
                  {printMode === 'barista_recipes'
                    ? 'BARISTA STANDARD RECIPE SHEET · INTERNAL'
                    : `CRAFT COFFEE MENU · ${paperSize.toUpperCase()}`}
                </p>
                <h3 className={`${paperSize === 'a5' ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'} font-extrabold tracking-tight`}>
                  {cafeName}
                </h3>
                <p className="text-xs opacity-80">{tagline}</p>
                {addressNote && <p className="text-[11px] opacity-70">{addressNote}</p>}
              </div>
              {showProudlyBadge && (
                <div className="px-3.5 py-2 rounded-xl border border-[#C6A667]/60 bg-[#C6A667]/15 text-center shrink-0">
                  <p className="text-[9px] font-mono uppercase tracking-widest text-[#C6A667] font-bold">PROUDLY SERVING</p>
                  <p className="text-xs font-extrabold tracking-wider">ROAR COFFEE®</p>
                  <p className="text-[9px] opacity-75">100% Rang Mộc Cao Nguyên</p>
                </div>
              )}
            </div>

            {/* Menu Sections */}
            {categories.map((cat) => {
              const catItems = items.filter((it) => it.category === cat.id);
              if (catItems.length === 0) return null;
              return (
                <div key={cat.id} className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#C6A667] font-bold inline-flex items-center gap-1.5">
                      <Coffee className="w-3.5 h-3.5" /> {cat.label}
                    </p>
                    {catItems.some((it) => it.priceLargeVnd) && printMode === 'customer_menu' && (
                      <span className="text-[10px] font-mono uppercase opacity-65">M / L</span>
                    )}
                  </div>
                  <div className="divide-y divide-current/10">
                    {catItems.map((it) => (
                      <div key={it.id} className="py-2.5 flex items-start justify-between gap-3">
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <p className="text-sm font-bold flex flex-wrap items-center gap-2">
                            <span>{it.name}</span>
                            {it.badge && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#C6A667] text-[#111111] font-extrabold">
                                {it.badge}
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] opacity-75">{it.desc}</p>
                          {(printMode === 'barista_recipes' || showRecipesOnMenu) && it.recipe && (
                            <p
                              className={`text-[11px] mt-1 px-2.5 py-1.5 rounded-lg leading-relaxed ${
                                isDarkSheet
                                  ? 'bg-white/8 text-[#E6C987] border border-[#C6A667]/25'
                                  : 'bg-[#00552B]/6 text-[#003D25] border border-[#00552B]/15'
                              }`}
                            >
                              <strong className="font-mono uppercase text-[10px] mr-1">
                                {t('Công thức:', 'Recipe:')}
                              </strong>
                              {it.recipe}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono font-extrabold text-sm tabular-nums text-right">
                            {it.priceVnd.toLocaleString('vi-VN')}₫
                            {it.priceLargeVnd ? (
                              <span className="opacity-70 text-xs font-semibold">
                                {' '}
                                / {it.priceLargeVnd.toLocaleString('vi-VN')}₫
                              </span>
                            ) : null}
                          </span>
                          {/* Item Edit / Move / Delete Controls (Hidden on Print) */}
                          <div className="print:hidden flex items-center gap-0.5 ml-1">
                            <button
                              type="button"
                              onClick={() => handleMoveItem(it.id, -1)}
                              className="p-1 opacity-50 hover:opacity-100 cursor-pointer"
                              title={t('Đưa lên', 'Move up')}
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveItem(it.id, 1)}
                              className="p-1 opacity-50 hover:opacity-100 cursor-pointer"
                              title={t('Đưa xuống', 'Move down')}
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEdit(it)}
                              className="p-1 opacity-60 hover:opacity-100 hover:text-[#C6A667] cursor-pointer"
                              title={t('Sửa món & công thức', 'Edit item & recipe')}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                              className="p-1 opacity-55 hover:opacity-100 hover:text-red-400 cursor-pointer"
                              title={t('Xóa món', 'Delete item')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Table QR Footer */}
            <div className="pt-4 border-t border-current/15 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-center sm:text-left space-y-1 text-xs">
                <p className="font-mono font-bold text-[#C6A667] inline-flex items-center gap-1.5">
                  <QrCode className="w-4 h-4" />{' '}
                  {t(`QUÉT MÃ QR MENU TẠI ${tableNo.toUpperCase()}`, `SCAN TABLE QR · ${tableNo.toUpperCase()}`)}
                </p>
                <p className="text-[11px] opacity-80">{wifiNote}</p>
                <p className="text-[10px] font-mono opacity-65 break-all">{menuShareUrl}</p>
              </div>
              <div className="bg-white p-1.5 rounded-xl border border-[#C6A667]/50 shrink-0">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Menu ${cafeName} ${tableNo}`}
                    className="w-20 h-20 object-contain block"
                  />
                ) : (
                  <div className="w-20 h-20 flex items-center justify-center text-[#003D25] text-[10px] font-mono">
                    QR
                  </div>
                )}
              </div>
            </div>

            {/* Powered by ROAR Coffee with Official Logo Icon */}
            <PoweredByRoarFooter
              dark={isDarkSheet}
              light={!isDarkSheet}
              compact
              subtitle="Proudly Serving ROAR"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
