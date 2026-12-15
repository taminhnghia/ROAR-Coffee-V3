import React, { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink, LogIn, ShieldCheck } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import {
  consumeGoogleRedirectResult,
  isFirebaseAdminUser,
  signInWithGoogleSmart,
  subscribeFirebaseAuth,
} from '../../lib/firebaseClient';
import {
  DEFAULT_CMS_CONFIG,
  subscribeCmsConfig,
} from '../../games/arrow-cube-v1/services/firebase';
import { encodeCustomLevelConfig } from '../../games/arrow-cube-v1/game/levelGenerator';
import type { CmsGameConfig } from '../../games/arrow-cube-v1/types/game';

const LazyAdminCmsModal = lazy(() =>
  import('../../games/arrow-cube-v1/components/AdminCmsModal').then((m) => ({
    default: m.AdminCmsModal,
  }))
);

export const RoarCubeAdminPanel: React.FC<{ onClose?: () => void }> = ({ onClose }) => {
  const { t, localePath } = useI18n();
  const navigate = useNavigate();
  const { showToast } = useStore();
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [cmsConfig, setCmsConfig] = useState<CmsGameConfig>(DEFAULT_CMS_CONFIG);
  const [modalOpen, setModalOpen] = useState(false);

  const isAdmin = isFirebaseAdminUser(fbUser);

  useEffect(() => {
    void consumeGoogleRedirectResult();
    const unsubAuth = subscribeFirebaseAuth((u) => setFbUser(u));
    const unsubCfg = subscribeCmsConfig((cfg) => setCmsConfig(cfg));
    return () => {
      unsubAuth();
      unsubCfg();
    };
  }, []);

  return (
    <div className="rounded-2xl border border-[#C6A667]/35 bg-[#0D1E16] text-[#F8F5EF] p-5 sm:p-6 space-y-5 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#C6A667]/20 border border-[#C6A667]/45 flex items-center justify-center text-[#C6A667]">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">ROAR Cube 3D · Admin CMS (ARROW V1.0)</h2>
            <p className="text-xs text-[#F8F5EF]/70">
              {t(
                'Quản lý người dùng, xuất bản Voucher ROAR Coffee (/cms_vouchers), đăng tin & phát quà (/cms_announcements), sự kiện x2 Xu (/cms_config) và kiểm duyệt phòng PvP.',
                'Manage players, publish ROAR Coffee Vouchers (/cms_vouchers), post gift drops (/cms_announcements), toggle x2 Coins (/cms_config), and moderate PvP rooms.'
              )}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
          >
            {t('Đóng', 'Close')}
          </button>
        )}
      </div>

      {/* Live Status Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="rounded-xl bg-black/25 border border-white/10 p-3.5">
          <p className="text-white/60">{t('Hệ số thưởng Xu', 'Coin Multiplier')}</p>
          <p className="mt-1 font-mono text-lg font-extrabold text-[#C6A667]">
            x{cmsConfig.coinRewardMultiplier || 1}
          </p>
        </div>
        <div className="rounded-xl bg-black/25 border border-white/10 p-3.5">
          <p className="text-white/60">{t('Trạng thái Bảo trì', 'Maintenance Mode')}</p>
          <p className="mt-1 font-mono text-lg font-extrabold text-emerald-300">
            {cmsConfig.maintenanceMode ? t('Đang bật', 'Enabled') : t('Hoạt động bình thường', 'Live')}
          </p>
        </div>
        <div className="rounded-xl bg-black/25 border border-white/10 p-3.5">
          <p className="text-white/60">{t('Phiên Firebase Admin', 'Firebase Admin Session')}</p>
          <p className="mt-1 text-sm font-bold text-white truncate">
            {isAdmin ? fbUser?.email : t('Chưa đăng nhập Admin', 'Not signed in')}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-3">
        {isAdmin && fbUser ? (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D5B87B] text-[#0E1512] text-xs font-extrabold cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{t('Mở Bảng Điều Khiển Admin CMS Đầy Đủ', 'Open Full Admin CMS Console')}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={async () => {
              const res = await signInWithGoogleSmart();
              if (res.error) showToast(res.error);
              else if (res.user && isFirebaseAdminUser(res.user)) {
                showToast(t('Đã xác thực quyền Admin Firebase!', 'Verified Firebase Admin session!'));
                setModalOpen(true);
              } else if (res.user) {
                showToast(
                  t(
                    'Tài khoản Google này không có quyền Admin (chỉ hỗ trợ roarcoffee.vn@gmail.com và taminhnghia.com@gmail.com).',
                    'This Google account does not have Admin permissions (roarcoffee.vn@gmail.com or taminhnghia.com@gmail.com required).'
                  )
                );
              }
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D5B87B] text-[#0E1512] text-xs font-extrabold cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{t('Đăng nhập Google Admin để quản trị CMS', 'Sign in with Google Admin')}</span>
          </button>
        )}

        <Link
          to={localePath('/game?admin=1')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold"
        >
          <ExternalLink className="w-4 h-4 text-[#C6A667]" />
          <span>{t('Mở trực tiếp trong /game?admin=1', 'Open directly in /game?admin=1')}</span>
        </Link>
      </div>

      {modalOpen && isAdmin && fbUser && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 text-white text-xs font-bold">
              {t('Đang tải Admin CMS...', 'Loading Admin CMS...')}
            </div>
          }
        >
          <LazyAdminCmsModal
            currentAdminUid={fbUser.uid}
            currentAdminName={fbUser.displayName || 'Admin'}
            liveCmsConfig={cmsConfig}
            onPlayFeaturedCube={(cfg) => {
              setModalOpen(false);
              const code = encodeCustomLevelConfig(cfg);
              navigate(localePath(`/game?custom=${encodeURIComponent(code)}`));
            }}
            onClose={() => setModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
