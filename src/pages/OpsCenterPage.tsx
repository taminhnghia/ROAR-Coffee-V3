import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowLeft, CreditCard, LayoutDashboard, Lock, QrCode, Store } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { RealtimeOpsDashboard } from '../components/admin/RealtimeOpsDashboard';
import { AdminMiniPosPanel, type PosProduct } from '../components/admin/AdminMiniPosPanel';
import { PosMemberCardCheckinPanel } from '../components/admin/PosMemberCardCheckinPanel';

export const OpsCenterPage: React.FC<{ initialTab?: 'ops' | 'pos' | 'cards' }> = ({ initialTab = 'ops' }) => {
  const { t, localePath } = useI18n();
  const { user, apiFetch } = useStore();
  const [activeTab, setActiveTab] = useState<'ops' | 'pos' | 'cards'>(initialTab);
  const [posProducts, setPosProducts] = useState<PosProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadPosProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await apiFetch('/api/products?limit=250');
      if (res.ok) {
        const d = await res.json();
        setPosProducts(Array.isArray(d.products) ? d.products : []);
      }
    } finally {
      setLoadingProducts(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (user?.role === 'admin' && activeTab === 'pos') {
      void loadPosProducts();
    }
  }, [user, activeTab, loadPosProducts]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-6 sm:p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              ROAR COFFEE® OPS CENTER
            </p>
            <h1 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Yêu cầu quyền Quản trị viên', 'Administrator Access Required')}
            </h1>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
              {t(
                'Trung tâm Vận hành Tồn kho, Doanh thu & MiniPOS Showroom chỉ dành cho tài khoản quản trị ROAR COFFEE®. Vui lòng đăng nhập tại cổng Admin CMS.',
                'The Real-Time Inventory, Revenue & Showroom MiniPOS Center is restricted to authorized ROAR COFFEE® administrators. Please sign in via Admin CMS.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Link
              to={localePath('/admin?section=ops_center')}
              className="px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold"
            >
              {t('Đăng nhập Admin CMS →', 'Sign in to Admin CMS →')}
            </Link>
            <Link
              to={localePath('/shop')}
              className="px-4 py-2.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]"
            >
              {t('Về Cửa hàng', 'Back to Shop')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={localePath('/admin')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline mr-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('Admin CMS', 'Admin CMS')}</span>
          </Link>

          <div className="inline-flex flex-wrap p-1 rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('ops')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'ops'
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B]'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{t('Vận hành Kho & Doanh thu', 'Inventory & Revenue Ops')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pos')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'pos'
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B]'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>{t('Quầy Mini POS (Tất cả SP)', 'Showroom Mini POS')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('cards')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'cards'
                  ? 'bg-[#00552B] text-white'
                  : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#00552B]'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{t('Quét Thẻ ROAR / Hàng Xóm', 'ROAR Card Check-in')}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={localePath('/cafe-arena')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#C6A667]/50 bg-[#C6A667]/10 text-xs font-semibold text-[#003D25] dark:text-[#F3DFB1] hover:bg-[#C6A667]/20"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>{t('Phòng Đấu QR Quán', 'Live Cafe QR Arena')}</span>
          </Link>
          <Link
            to={localePath('/admin?section=inventory')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B]"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('CMS Toàn diện', 'Full Admin CMS')}</span>
          </Link>
        </div>
      </div>

      {activeTab === 'ops' ? (
        <RealtimeOpsDashboard />
      ) : activeTab === 'cards' ? (
        <PosMemberCardCheckinPanel />
      ) : loadingProducts && posProducts.length === 0 ? (
        <div className="py-16 text-center text-sm opacity-70">
          {t('Đang tải toàn bộ danh mục sản phẩm Mini POS...', 'Loading full Mini POS product catalog...')}
        </div>
      ) : (
        <AdminMiniPosPanel products={posProducts} onOrderCompleted={() => void loadPosProducts()} />
      )}
    </div>
  );
};
