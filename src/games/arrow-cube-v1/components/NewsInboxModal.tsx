import React, { useState } from 'react';
import {
  X,
  Megaphone,
  Gift,
  Coins,
  Sparkles,
  CheckCircle2,
  Pin,
  Box,
  Play,
} from 'lucide-react';
import {
  CmsAnnouncement,
  CmsFeaturedCube,
  CustomLevelConfig,
} from '../types/game';

interface NewsInboxModalProps {
  announcements: CmsAnnouncement[];
  featuredCubes: CmsFeaturedCube[];
  claimedPostIds: string[];
  onClaimGift: (post: CmsAnnouncement) => void;
  onPlayFeaturedCube: (config: CustomLevelConfig) => void;
  onClose: () => void;
}

export const NewsInboxModal: React.FC<NewsInboxModalProps> = ({
  announcements,
  featuredCubes,
  claimedPostIds,
  onClaimGift,
  onPlayFeaturedCube,
  onClose,
}) => {
  const [tab, setTab] = useState<'news' | 'cubes'>('news');
  const claimedSet = new Set(claimedPostIds);

  const catBadge = (cat: CmsAnnouncement['category']) => {
    switch (cat) {
      case 'gift':
        return 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300';
      case 'event':
        return 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/70 dark:text-fuchsia-300';
      case 'update':
        return 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-300';
      default:
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 p-3 sm:p-4">
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Megaphone className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Tin tức &amp; Sự kiện
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex gap-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1117]/70 px-5 py-2">
          <button
            type="button"
            onClick={() => setTab('news')}
            className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'news'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            Thông báo &amp; Quà ({announcements.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('cubes')}
            className={`flex-1 rounded-lg py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'cubes'
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            Bản đồ 3D Nổi bật ({featuredCubes.length})
          </button>
        </div>

        {/* Body */}
        <div className="custom-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {tab === 'news' && (
            <>
              {announcements.map((post) => {
                const hasGift = post.giftCoins > 0 || post.giftWands > 0;
                const claimed = claimedSet.has(post.postId);
                return (
                  <div
                    key={post.postId}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {post.pinned && <Pin className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${catBadge(post.category)}`}>
                          {post.category}
                        </span>
                        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {post.title}
                        </h3>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                      {post.body}
                    </p>

                    {hasGift && (
                      <div className="flex items-center justify-between gap-2 border-t border-slate-200/80 dark:border-slate-800 pt-2.5">
                        <div className="flex items-center gap-2 text-xs font-bold">
                          {post.giftCoins > 0 && (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-mono-tabular">
                              <Coins className="h-3.5 w-3.5" />+{post.giftCoins.toLocaleString()}
                            </span>
                          )}
                          {post.giftWands > 0 && (
                            <span className="inline-flex items-center gap-1 text-fuchsia-600 dark:text-fuchsia-400 font-mono-tabular">
                              <Sparkles className="h-3.5 w-3.5" />+{post.giftWands}
                            </span>
                          )}
                        </div>
                        {claimed ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" />
                            Đã nhận
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onClaimGift(post)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 active:scale-95 transition-all cursor-pointer"
                          >
                            <Gift className="h-3.5 w-3.5" />
                            <span>Nhận quà</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {announcements.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Hiện chưa có thông báo hay sự kiện mới nào.
                </div>
              )}
            </>
          )}

          {tab === 'cubes' && (
            <>
              {featuredCubes.map((cube) => (
                <div
                  key={cube.levelId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Box className="h-4 w-4 text-cyan-500 shrink-0" />
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                        {cube.name}
                      </h3>
                    </div>
                    <p className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      {cube.shape.toUpperCase()} · Seed #{cube.seed}
                      {cube.rewardCoins > 0 ? ` · +${cube.rewardCoins} xu` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onPlayFeaturedCube({
                        id: cube.levelId,
                        name: cube.name,
                        shape: cube.shape,
                        seed: cube.seed,
                        stopCount: cube.stopCount,
                        redirectCount: cube.redirectCount,
                        portalPairs: cube.portalPairs,
                        railCount: cube.railCount,
                        multiHeadDensity: cube.multiHeadDensity,
                      });
                      onClose();
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-700 active:scale-95 transition-all cursor-pointer shrink-0"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Chơi ngay</span>
                  </button>
                </div>
              ))}

              {featuredCubes.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Chưa có Bản đồ 3D Nổi bật nào từ Admin.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
