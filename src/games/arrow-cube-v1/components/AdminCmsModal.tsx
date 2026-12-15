import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  X,
  ShieldCheck,
  Users,
  Megaphone,
  Sliders,
  Swords,
  BarChart3,
  Search,
  RefreshCw,
  Coins,
  Sparkles,
  Heart,
  Ban,
  CheckCircle2,
  Trash2,
  Save,
  Plus,
  Pin,
  Eye,
  EyeOff,
  Play,
  Crown,
  AlertTriangle,
  Copy,
  Check,
  Gift,
  Box,
  Lightbulb,
  Flame,
  Edit3,
  Ticket,
} from 'lucide-react';
import {
  AdminUserRecord,
  CmsAnnouncement,
  CmsAnnouncementCategory,
  CmsBannerTone,
  CmsFeaturedCube,
  CmsGameConfig,
  CmsVoucherOffer,
  CustomLevelConfig,
  CustomShapeId,
  PvPMatch,
  UserRole,
} from '../types/game';
import {
  adminDeleteAnnouncement,
  adminDeleteFeaturedCube,
  adminDeleteMatch,
  adminDeleteUser,
  adminDeleteVoucher,
  adminFetchAllAnnouncements,
  adminFetchAllFeaturedCubes,
  adminFetchAllMatches,
  adminFetchAllUsers,
  adminFetchAllVouchers,
  adminForceCloseMatch,
  adminSaveAnnouncement,
  adminSaveCmsConfig,
  adminSaveFeaturedCube,
  adminSaveVoucher,
  adminUpdateUser,
} from '../services/firebase';
import { DEFAULT_VOUCHER_OFFERS } from '../game/rewardsConfig';

type AdminTab = 'overview' | 'users' | 'announcements' | 'vouchers' | 'config' | 'matches';

interface AdminCmsModalProps {
  currentAdminUid: string;
  currentAdminName: string;
  liveCmsConfig: CmsGameConfig;
  onPlayFeaturedCube: (config: CustomLevelConfig) => void;
  onClose: () => void;
}

const SHAPE_OPTIONS: { id: CustomShapeId; label: string }[] = [
  { id: 'cube3', label: '3×3×3' },
  { id: 'cube4', label: '4×4×4' },
  { id: 'cube5', label: '5×5×5' },
  { id: 'cube6', label: '6×6×6' },
  { id: 'lshape', label: 'Khối L' },
  { id: 'tarch', label: 'Cổng T' },
  { id: 'frame', label: 'Khung Rỗng' },
  { id: 'cross', label: 'Chữ Thập' },
];

export const AdminCmsModal: React.FC<AdminCmsModalProps> = ({
  currentAdminUid,
  currentAdminName,
  liveCmsConfig,
  onPlayFeaturedCube,
  onClose,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Data collections
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [announcements, setAnnouncements] = useState<CmsAnnouncement[]>([]);
  const [featuredCubes, setFeaturedCubes] = useState<CmsFeaturedCube[]>([]);
  const [matches, setMatches] = useState<PvPMatch[]>([]);
  const [vouchers, setVouchers] = useState<CmsVoucherOffer[]>([]);

  // User Management state
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'active' | 'banned' | 'staff'>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  // Editable form state for selected user
  const [uDisplayName, setUDisplayName] = useState('');
  const [uRole, setURole] = useState<UserRole>('player');
  const [uStatus, setUStatus] = useState<'active' | 'banned'>('active');
  const [uBanReason, setUBanReason] = useState('');
  const [uAdminNote, setUAdminNote] = useState('');
  const [uCoins, setUCoins] = useState(0);
  const [uCurrentLevel, setUCurrentLevel] = useState(1);
  const [uHighestLevel, setUHighestLevel] = useState(1);
  const [uHearts, setUHearts] = useState(5);
  const [uMaxHearts, setUMaxHearts] = useState(5);
  const [uHints, setUHints] = useState(0);
  const [uWands, setUWands] = useState(0);
  const [uBombs, setUBombs] = useState(0);
  const [uScans, setUScans] = useState(0);

  // CMS Config Form State
  const [cfgMaint, setCfgMaint] = useState(liveCmsConfig.maintenanceMode);
  const [cfgMaintMsg, setCfgMaintMsg] = useState(liveCmsConfig.maintenanceMessage);
  const [cfgBannerOn, setCfgBannerOn] = useState(liveCmsConfig.bannerEnabled);
  const [cfgBannerText, setCfgBannerText] = useState(liveCmsConfig.bannerText);
  const [cfgBannerTone, setCfgBannerTone] = useState<CmsBannerTone>(liveCmsConfig.bannerTone);
  const [cfgCoinMult, setCfgCoinMult] = useState(liveCmsConfig.coinRewardMultiplier);
  const [cfgStartCoins, setCfgStartCoins] = useState(liveCmsConfig.startingCoins);
  const [cfgDailyBonus, setCfgDailyBonus] = useState(liveCmsConfig.dailyRewardBonusCoins);
  const [cfgEventTitle, setCfgEventTitle] = useState(liveCmsConfig.featuredEventTitle);

  // CMS Announcement Editor State
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postCategory, setPostCategory] = useState<CmsAnnouncementCategory>('event');
  const [postGiftCoins, setPostGiftCoins] = useState(0);
  const [postGiftWands, setPostGiftWands] = useState(0);
  const [postPinned, setPostPinned] = useState(false);
  const [postPublished, setPostPublished] = useState(true);

  // CMS Featured Cube Editor State
  const [cubeName, setCubeName] = useState('Thử thách Tuần');
  const [cubeShape, setCubeShape] = useState<CustomShapeId>('cube4');
  const [cubeSeed, setCubeSeed] = useState(() => Math.floor(10000 + Math.random() * 89999));
  const [cubeStops, setCubeStops] = useState(2);
  const [cubeRedirects, setCubeRedirects] = useState(3);
  const [cubePortals, setCubePortals] = useState(1);
  const [cubeRails, setCubeRails] = useState(2);
  const [cubeDensity, setCubeDensity] = useState<'low' | 'medium' | 'high'>('medium');
  const [cubeRewardCoins, setCubeRewardCoins] = useState(150);

  // CMS ROAR Coffee Voucher Editor State
  const [editingVoucherId, setEditingVoucherId] = useState<string | null>(null);
  const [vTitle, setVTitle] = useState('');
  const [vSubtitle, setVSubtitle] = useState('');
  const [vBadge, setVBadge] = useState('-10%');
  const [vCostCoins, setVCostCoins] = useState(450);
  const [vValidDays, setVValidDays] = useState(14);
  const [vPrefix, setVPrefix] = useState('ROAR-10P');
  const [vPublished, setVPublished] = useState(true);

  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 3200);
  }, []);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [uList, pList, cList, mList, vList] = await Promise.all([
        adminFetchAllUsers(150),
        adminFetchAllAnnouncements(),
        adminFetchAllFeaturedCubes(),
        adminFetchAllMatches(50),
        adminFetchAllVouchers(),
      ]);
      setUsers(uList);
      setAnnouncements(pList);
      setFeaturedCubes(cList);
      setMatches(mList);
      setVouchers(vList);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Không thể tải dữ liệu Admin CMS');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAllAdminData();
  }, [loadAllAdminData]);

  // Sync liveCmsConfig into form when first opened
  useEffect(() => {
    setCfgMaint(liveCmsConfig.maintenanceMode);
    setCfgMaintMsg(liveCmsConfig.maintenanceMessage);
    setCfgBannerOn(liveCmsConfig.bannerEnabled);
    setCfgBannerText(liveCmsConfig.bannerText);
    setCfgBannerTone(liveCmsConfig.bannerTone);
    setCfgCoinMult(liveCmsConfig.coinRewardMultiplier);
    setCfgStartCoins(liveCmsConfig.startingCoins);
    setCfgDailyBonus(liveCmsConfig.dailyRewardBonusCoins);
    setCfgEventTitle(liveCmsConfig.featuredEventTitle);
  }, [liveCmsConfig]);

  const selectedUser = useMemo(
    () => users.find((u) => u.uid === selectedUid) ?? null,
    [users, selectedUid]
  );

  const selectUserForEdit = (u: AdminUserRecord) => {
    setSelectedUid(u.uid);
    setConfirmDeleteUid(null);
    setUDisplayName(u.displayName || 'Player');
    setURole(u.role || 'player');
    setUStatus(u.accountStatus || 'active');
    setUBanReason(u.banReason || '');
    setUAdminNote(u.adminNote || '');
    setUCoins(u.coins ?? 0);
    setUCurrentLevel(u.currentLevel ?? 1);
    setUHighestLevel(u.highestLevel ?? 1);
    setUHearts(u.hearts ?? 5);
    setUMaxHearts(u.maxHearts ?? 5);
    setUHints(u.hints ?? 0);
    setUWands(u.wands ?? 0);
    setUBombs(u.bombs ?? 0);
    setUScans(u.scans ?? 0);
  };

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'banned' && u.accountStatus !== 'banned') return false;
      if (userFilter === 'active' && u.accountStatus === 'banned') return false;
      if (
        userFilter === 'staff' &&
        u.role !== 'admin' &&
        u.role !== 'moderator' &&
        u.role !== 'vip'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (u.displayName || '').toLowerCase().includes(q) ||
        (u.uid || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter]);

  // Overview KPI stats
  const kpi = useMemo(() => {
    const totalUsers = users.length;
    const bannedUsers = users.filter((u) => u.accountStatus === 'banned').length;
    const totalCoins = users.reduce((s, u) => s + (u.coins || 0), 0);
    const totalCleared = users.reduce((s, u) => s + (u.blocksClearedTotal || 0), 0);
    const activeRooms = matches.filter((m) => m.status !== 'finished').length;
    const publishedPosts = announcements.filter((a) => a.isPublished).length;
    const publishedCubes = featuredCubes.filter((c) => c.isPublished).length;
    return {
      totalUsers,
      bannedUsers,
      totalCoins,
      totalCleared,
      activeRooms,
      publishedPosts,
      publishedCubes,
    };
  }, [users, matches, announcements, featuredCubes]);

  const handleSaveUser = async () => {
    if (!selectedUser) return;
    setSaving(true);
    try {
      const nextHighest = Math.max(uHighestLevel, uCurrentLevel);
      await adminUpdateUser(selectedUser.uid, {
        displayName: uDisplayName,
        role: uRole,
        accountStatus: uStatus,
        banReason: uBanReason,
        adminNote: uAdminNote,
        coins: uCoins,
        currentLevel: uCurrentLevel,
        highestLevel: nextHighest,
        hearts: uHearts,
        maxHearts: uMaxHearts,
        hints: uHints,
        wands: uWands,
        bombs: uBombs,
        scans: uScans,
      });
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === selectedUser.uid
            ? {
                ...u,
                displayName: uDisplayName,
                role: uRole,
                accountStatus: uStatus,
                banReason: uBanReason,
                adminNote: uAdminNote,
                coins: uCoins,
                currentLevel: uCurrentLevel,
                highestLevel: nextHighest,
                hearts: uHearts,
                maxHearts: uMaxHearts,
                hints: uHints,
                wands: uWands,
                bombs: uBombs,
                scans: uScans,
              }
            : u
        )
      );
      notify('ok', `Đã lưu hồ sơ ${uDisplayName}!`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi cập nhật người dùng');
    } finally {
      setSaving(false);
    }
  };

  const handleUnlockAllSkinsForUser = async () => {
    if (!selectedUser) return;
    setSaving(true);
    try {
      const allSkins: ('neon' | 'ink' | 'arctic' | 'luxury')[] = ['neon', 'ink', 'arctic', 'luxury'];
      await adminUpdateUser(selectedUser.uid, { unlockedSkins: allSkins });
      setUsers((prev) =>
        prev.map((u) => (u.uid === selectedUser.uid ? { ...u, unlockedSkins: allSkins } : u))
      );
      notify('ok', `Đã mở toàn bộ 4 Skin cho ${selectedUser.displayName}!`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi mở Skin');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (uid: string) => {
    setSaving(true);
    try {
      await adminDeleteUser(uid);
      setUsers((prev) => prev.filter((u) => u.uid !== uid));
      if (selectedUid === uid) setSelectedUid(null);
      setConfirmDeleteUid(null);
      notify('ok', 'Đã xóa dữ liệu người dùng khỏi hệ thống.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi xóa người dùng');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCmsConfig = async () => {
    setSaving(true);
    try {
      await adminSaveCmsConfig({
        maintenanceMode: cfgMaint,
        maintenanceMessage: cfgMaintMsg,
        bannerEnabled: cfgBannerOn,
        bannerText: cfgBannerText,
        bannerTone: cfgBannerTone,
        coinRewardMultiplier: cfgCoinMult,
        startingCoins: cfgStartCoins,
        dailyRewardBonusCoins: cfgDailyBonus,
        featuredEventTitle: cfgEventTitle,
      });
      notify('ok', 'Đã xuất bản Cấu hình CMS trực tiếp tới toàn bộ người chơi!');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi lưu cấu hình CMS');
    } finally {
      setSaving(false);
    }
  };

  const resetPostEditor = () => {
    setEditingPostId(null);
    setPostTitle('');
    setPostBody('');
    setPostCategory('event');
    setPostGiftCoins(0);
    setPostGiftWands(0);
    setPostPinned(false);
    setPostPublished(true);
  };

  const loadPostIntoEditor = (post: CmsAnnouncement) => {
    setEditingPostId(post.postId);
    setPostTitle(post.title);
    setPostBody(post.body);
    setPostCategory(post.category);
    setPostGiftCoins(post.giftCoins);
    setPostGiftWands(post.giftWands);
    setPostPinned(post.pinned);
    setPostPublished(post.isPublished);
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim()) {
      notify('err', 'Vui lòng nhập tiêu đề và nội dung bài viết.');
      return;
    }
    setSaving(true);
    try {
      await adminSaveAnnouncement(
        {
          postId: editingPostId ?? undefined,
          title: postTitle,
          body: postBody,
          category: postCategory,
          giftCoins: postGiftCoins,
          giftWands: postGiftWands,
          isPublished: postPublished,
          pinned: postPinned,
          authorName: currentAdminName,
        },
        !editingPostId
      );
      const updated = await adminFetchAllAnnouncements();
      setAnnouncements(updated);
      resetPostEditor();
      notify('ok', editingPostId ? 'Đã cập nhật bài viết CMS!' : 'Đã đăng bài viết CMS mới!');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi lưu bài viết CMS');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePostPublished = async (post: CmsAnnouncement) => {
    setSaving(true);
    try {
      await adminSaveAnnouncement(
        {
          postId: post.postId,
          title: post.title,
          body: post.body,
          category: post.category,
          giftCoins: post.giftCoins,
          giftWands: post.giftWands,
          isPublished: !post.isPublished,
          pinned: post.pinned,
          authorName: post.authorName,
        },
        false
      );
      setAnnouncements((prev) =>
        prev.map((p) => (p.postId === post.postId ? { ...p, isPublished: !p.isPublished } : p))
      );
      notify('ok', !post.isPublished ? 'Đã xuất bản bài viết.' : 'Đã ẩn về bản nháp.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi đổi trạng thái');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setSaving(true);
    try {
      await adminDeleteAnnouncement(postId);
      setAnnouncements((prev) => prev.filter((p) => p.postId !== postId));
      if (editingPostId === postId) resetPostEditor();
      notify('ok', 'Đã xóa bài viết.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi xóa bài viết');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateFeaturedCube = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cubeName.trim()) return;
    setSaving(true);
    try {
      await adminSaveFeaturedCube(
        {
          name: cubeName,
          shape: cubeShape,
          seed: cubeSeed,
          stopCount: cubeStops,
          redirectCount: cubeRedirects,
          portalPairs: cubePortals,
          railCount: cubeRails,
          multiHeadDensity: cubeDensity,
          rewardCoins: cubeRewardCoins,
          isPublished: true,
        },
        true
      );
      const list = await adminFetchAllFeaturedCubes();
      setFeaturedCubes(list);
      setCubeSeed(Math.floor(10000 + Math.random() * 89999));
      notify('ok', `Đã xuất bản Bản đồ 3D "${cubeName}" lên hệ thống!`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi tạo bản đồ 3D');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCubePublished = async (cube: CmsFeaturedCube) => {
    setSaving(true);
    try {
      await adminSaveFeaturedCube(
        {
          levelId: cube.levelId,
          name: cube.name,
          shape: cube.shape,
          seed: cube.seed,
          stopCount: cube.stopCount,
          redirectCount: cube.redirectCount,
          portalPairs: cube.portalPairs,
          railCount: cube.railCount,
          multiHeadDensity: cube.multiHeadDensity,
          rewardCoins: cube.rewardCoins,
          isPublished: !cube.isPublished,
        },
        false
      );
      setFeaturedCubes((prev) =>
        prev.map((c) => (c.levelId === cube.levelId ? { ...c, isPublished: !c.isPublished } : c))
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi cập nhật bản đồ');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFeaturedCube = async (levelId: string) => {
    setSaving(true);
    try {
      await adminDeleteFeaturedCube(levelId);
      setFeaturedCubes((prev) => prev.filter((c) => c.levelId !== levelId));
      notify('ok', 'Đã xóa bản đồ nổi bật.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi xóa bản đồ');
    } finally {
      setSaving(false);
    }
  };

  const resetVoucherEditor = () => {
    setEditingVoucherId(null);
    setVTitle('');
    setVSubtitle('');
    setVBadge('-10%');
    setVCostCoins(450);
    setVValidDays(14);
    setVPrefix('ROAR-10P');
    setVPublished(true);
  };

  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vTitle.trim()) {
      notify('err', 'Vui lòng nhập tên Voucher ROAR.');
      return;
    }
    setSaving(true);
    try {
      await adminSaveVoucher(
        {
          voucherId: editingVoucherId ?? undefined,
          title: vTitle,
          subtitle: vSubtitle,
          discountBadge: vBadge,
          costCoins: vCostCoins,
          validDays: vValidDays,
          codePrefix: vPrefix,
          isPublished: vPublished,
        },
        !editingVoucherId
      );
      const list = await adminFetchAllVouchers();
      setVouchers(list);
      resetVoucherEditor();
      notify('ok', editingVoucherId ? 'Đã cập nhật Voucher ROAR!' : 'Đã xuất bản Voucher ROAR mới!');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi lưu Voucher');
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDefaultVouchers = async () => {
    setSaving(true);
    try {
      for (const offer of DEFAULT_VOUCHER_OFFERS) {
        await adminSaveVoucher(
          {
            title: offer.title,
            subtitle: offer.subtitle,
            discountBadge: offer.discountBadge,
            costCoins: offer.costCoins,
            validDays: offer.validDays,
            codePrefix: offer.codePrefix,
            isPublished: true,
          },
          true
        );
      }
      const list = await adminFetchAllVouchers();
      setVouchers(list);
      notify('ok', 'Đã nạp nhanh 5 Voucher ROAR Coffee mẫu lên CMS!');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi nạp Voucher mẫu');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVoucherPublished = async (v: CmsVoucherOffer) => {
    setSaving(true);
    try {
      await adminSaveVoucher(
        {
          voucherId: v.voucherId,
          title: v.title,
          subtitle: v.subtitle,
          discountBadge: v.discountBadge,
          costCoins: v.costCoins,
          validDays: v.validDays,
          codePrefix: v.codePrefix,
          isPublished: !v.isPublished,
        },
        false
      );
      setVouchers((prev) =>
        prev.map((x) => (x.voucherId === v.voucherId ? { ...x, isPublished: !x.isPublished } : x))
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi cập nhật trạng thái Voucher');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVoucher = async (voucherId: string) => {
    setSaving(true);
    try {
      await adminDeleteVoucher(voucherId);
      setVouchers((prev) => prev.filter((x) => x.voucherId !== voucherId));
      if (editingVoucherId === voucherId) resetVoucherEditor();
      notify('ok', 'Đã xóa Voucher khỏi hệ thống.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi xóa Voucher');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUid = (uid: string) => {
    navigator.clipboard?.writeText(uid).catch(() => {});
    setCopiedUid(uid);
    window.setTimeout(() => setCopiedUid(null), 1400);
  };

  const roleBadge = (role?: UserRole) => {
    if (role === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-indigo-100 dark:bg-indigo-950/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
          <ShieldCheck className="h-3 w-3" />
          Admin
        </span>
      );
    }
    if (role === 'moderator') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-cyan-100 dark:bg-cyan-950/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyan-700 dark:text-cyan-300">
          Mod
        </span>
      );
    }
    if (role === 'vip') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 dark:bg-amber-950/70 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
          <Crown className="h-3 w-3" />
          VIP
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-400">
        Player
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 p-2 sm:p-4">
      <div className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11161F] shadow-2xl">
        {/* Top Admin Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                Admin CMS &amp; Quản lý Người dùng
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Điều hành trực tiếp · Live-Ops · Firestore RBAC
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              disabled={loading}
              title="Làm mới dữ liệu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs (Horizontal swipeable on mobile) */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar touch-pan-x border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0D1117]/80 px-3 py-2 sm:px-6">
          {(
            [
              { id: 'overview', label: 'Tổng quan', icon: BarChart3 },
              { id: 'users', label: `Người dùng (${users.length})`, icon: Users },
              { id: 'announcements', label: `CMS Tin & Quà (${announcements.length})`, icon: Megaphone },
              { id: 'vouchers', label: `Voucher ROAR (${vouchers.length})`, icon: Ticket },
              { id: 'config', label: 'Cấu hình & Bản đồ', icon: Sliders },
              { id: 'matches', label: `Phòng 1v1 (${matches.length})`, icon: Swords },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Inline Feedback Toast Banner */}
        {feedback && (
          <div
            className={`px-4 py-2 text-xs font-semibold flex items-center justify-between ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-b border-emerald-200 dark:border-emerald-800/60'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-b border-rose-200 dark:border-rose-800/60'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Main Scrollable Content Area */}
        <div className="custom-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          {/* ==================== TAB 1: OVERVIEW ==================== */}
          {tab === 'overview' && (
            <div className="space-y-5">
              {/* 4 Tabular KPI Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161B22] p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Tổng người chơi</span>
                    <Users className="h-4 w-4 text-indigo-500" />
                  </div>
                  <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
                    {kpi.totalUsers.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {kpi.bannedUsers > 0 ? `${kpi.bannedUsers} tài khoản đang khóa` : '100% hoạt động bình thường'}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161B22] p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Tổng Xu lưu hành</span>
                    <Coins className="h-4 w-4 text-amber-500" />
                  </div>
                  <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                    {kpi.totalCoins.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Hệ số thưởng hiện tại: ×{liveCmsConfig.coinRewardMultiplier}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161B22] p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Nội dung CMS Live</span>
                    <Megaphone className="h-4 w-4 text-cyan-500" />
                  </div>
                  <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
                    {kpi.publishedPosts + kpi.publishedCubes}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {kpi.publishedPosts} bài tin · {kpi.publishedCubes} bản đồ 3D
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161B22] p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Mũi tên đã giải</span>
                    <Sparkles className="h-4 w-4 text-fuchsia-500" />
                  </div>
                  <div className="mt-2 font-mono-tabular text-2xl font-extrabold text-fuchsia-600 dark:text-fuchsia-400">
                    {kpi.totalCleared.toLocaleString()}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {kpi.activeRooms} phòng 1v1 đang mở
                  </div>
                </div>
              </div>

              {/* Live System Status Bar */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <span>Trạng thái vận hành trực tiếp</span>
                    {liveCmsConfig.maintenanceMode ? (
                      <span className="rounded-md bg-rose-100 dark:bg-rose-950/70 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                        ĐANG BẢO TRÌ
                      </span>
                    ) : (
                      <span className="rounded-md bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        ONLINE
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {liveCmsConfig.bannerEnabled && liveCmsConfig.bannerText
                      ? `Banner đang chạy: "${liveCmsConfig.bannerText}"`
                      : 'Chưa bật thanh thông báo toàn cục.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTab('users')}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Quản lý người chơi →
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('config')}
                    className="rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    Cấu hình Live-Ops
                  </button>
                </div>
              </div>

              {/* Top Players Snapshot */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Người chơi hoạt động gần đây
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('users')}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    Xem tất cả
                  </button>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {users.slice(0, 6).map((u) => (
                    <div
                      key={u.uid}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 dark:bg-indigo-950/60 font-display font-bold text-indigo-600 dark:text-indigo-300">
                          {(u.displayName || 'P').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                            <span className="truncate">{u.displayName}</span>
                            {roleBadge(u.role)}
                            {u.accountStatus === 'banned' && (
                              <span className="rounded bg-rose-100 dark:bg-rose-950 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                BANNED
                              </span>
                            )}
                          </div>
                          <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            Lv.{u.highestLevel} · {u.totalScore.toLocaleString()} pts · {u.coins.toLocaleString()} xu
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          selectUserForEdit(u);
                          setTab('users');
                        }}
                        className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Quản lý
                      </button>
                    </div>
                  ))}
                  {users.length === 0 && !loading && (
                    <div className="p-6 text-center text-xs text-slate-500">
                      Chưa có người chơi nào đồng bộ đám mây.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 2: USER MANAGEMENT ==================== */}
          {tab === 'users' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Column: Search + User List */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Tìm theo tên hoặc UID..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#161B22] py-2 pl-9 pr-3 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="flex items-center gap-1 rounded-xl bg-slate-100 dark:bg-slate-900 p-1">
                    {(
                      [
                        { id: 'all', label: 'Tất cả' },
                        { id: 'active', label: 'Hoạt động' },
                        { id: 'banned', label: 'Bị khóa' },
                        { id: 'staff', label: 'Admin/VIP' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setUserFilter(f.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          userFilter === f.id
                            ? 'bg-white dark:bg-[#1E2530] text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[56dvh] overflow-y-auto custom-scroll">
                  {filteredUsers.map((u) => {
                    const isSelected = selectedUid === u.uid;
                    return (
                      <button
                        key={u.uid}
                        type="button"
                        onClick={() => selectUserForEdit(u)}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-50/90 dark:bg-indigo-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[150px]">
                              {u.displayName}
                            </span>
                            {roleBadge(u.role)}
                            {u.accountStatus === 'banned' && (
                              <span className="rounded bg-rose-100 dark:bg-rose-950/80 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                                BỊ KHÓA
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            UID: {u.uid.slice(0, 14)}… · Lv.{u.highestLevel} · {u.coins.toLocaleString()} xu
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-tabular text-xs font-bold text-slate-800 dark:text-slate-200">
                            {u.totalScore.toLocaleString()} pts
                          </div>
                          <div className="font-mono-tabular text-[10px] text-slate-400">
                            ♥ {u.hearts}/{u.maxHearts} · PvP {u.pvpWins}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Không tìm thấy người chơi phù hợp.
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Selected User Inspector & Moderation Panel */}
              <div className="lg:col-span-5">
                {selectedUser ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#161B22] p-4 space-y-4">
                    <div className="flex items-start justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {selectedUser.displayName}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyUid(selectedUser.uid)}
                          className="mt-0.5 inline-flex items-center gap-1 font-mono-tabular text-[11px] text-slate-500 hover:text-indigo-500 cursor-pointer"
                        >
                          <span>{selectedUser.uid.slice(0, 20)}...</span>
                          {copiedUid === selectedUser.uid ? (
                            <Check className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      {roleBadge(uRole)}
                    </div>

                    {/* Quick Gift Buttons */}
                    <div>
                      <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Tặng nhanh tài nguyên
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setUCoins((v) => v + 500)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-2 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-100 cursor-pointer"
                        >
                          <Coins className="h-3 w-3" />+500 Xu
                        </button>
                        <button
                          type="button"
                          onClick={() => setUCoins((v) => v + 2000)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-2 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-100 cursor-pointer"
                        >
                          <Coins className="h-3 w-3" />+2,000 Xu
                        </button>
                        <button
                          type="button"
                          onClick={() => setUHints((v) => v + 5)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-200 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/40 px-2 py-1 text-[11px] font-bold text-sky-700 dark:text-sky-300 cursor-pointer"
                        >
                          <Lightbulb className="h-3 w-3" />+5 Gợi ý
                        </button>
                        <button
                          type="button"
                          onClick={() => setUWands((v) => v + 5)}
                          className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-200 dark:border-fuchsia-800/70 bg-fuchsia-50 dark:bg-fuchsia-950/40 px-2 py-1 text-[11px] font-bold text-fuchsia-700 dark:text-fuchsia-300 cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" />+5 Đũa
                        </button>
                        <button
                          type="button"
                          onClick={() => setUBombs((v) => v + 5)}
                          className="inline-flex items-center gap-1 rounded-lg border border-orange-200 dark:border-orange-800/70 bg-orange-50 dark:bg-orange-950/40 px-2 py-1 text-[11px] font-bold text-orange-700 dark:text-orange-300 cursor-pointer"
                        >
                          <Flame className="h-3 w-3" />+5 Bom
                        </button>
                        <button
                          type="button"
                          onClick={() => setUHearts(uMaxHearts)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 px-2 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 cursor-pointer"
                        >
                          <Heart className="h-3 w-3" />Full Tim
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUnlockAllSkinsForUser()}
                          disabled={saving}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                        >
                          <Crown className="h-3 w-3" />Mở hết Skin
                        </button>
                      </div>
                    </div>

                    {/* Editable Fields Grid */}
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <label className="col-span-2 block">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Tên hiển thị</span>
                        <input
                          type="text"
                          maxLength={40}
                          value={uDisplayName}
                          onChange={(e) => setUDisplayName(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Phân quyền (Role)</span>
                        <select
                          value={uRole}
                          onChange={(e) => setURole(e.target.value as UserRole)}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                        >
                          <option value="player">Player (Thường)</option>
                          <option value="vip">VIP</option>
                          <option value="moderator">Moderator</option>
                          <option value="admin">Admin CMS</option>
                        </select>
                      </label>

                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Trạng thái</span>
                        <select
                          value={uStatus}
                          onChange={(e) => setUStatus(e.target.value as 'active' | 'banned')}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                        >
                          <option value="active">Hoạt động</option>
                          <option value="banned">Khóa tài khoản (Ban)</option>
                        </select>
                      </label>

                      {uStatus === 'banned' && (
                        <label className="col-span-2 block">
                          <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">Lý do khóa tài khoản</span>
                          <input
                            type="text"
                            maxLength={160}
                            value={uBanReason}
                            onChange={(e) => setUBanReason(e.target.value)}
                            placeholder="VD: Vi phạm quy định đấu trường..."
                            className="mt-1 w-full rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none"
                          />
                        </label>
                      )}

                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Số Xu</span>
                        <input
                          type="number"
                          min={0}
                          max={100000000}
                          value={uCoins}
                          onChange={(e) => setUCoins(Number(e.target.value) || 0)}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-white"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Cấp cao nhất</span>
                        <input
                          type="number"
                          min={1}
                          max={100000}
                          value={uHighestLevel}
                          onChange={(e) => setUHighestLevel(Math.max(1, Number(e.target.value) || 1))}
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-white"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Gợi ý / Đũa phép</span>
                        <div className="mt-1 grid grid-cols-2 gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            value={uHints}
                            onChange={(e) => setUHints(Number(e.target.value) || 0)}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-white"
                          />
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            value={uWands}
                            onChange={(e) => setUWands(Number(e.target.value) || 0)}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                      </label>

                      <label className="block">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Bom / X-Ray</span>
                        <div className="mt-1 grid grid-cols-2 gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            value={uBombs}
                            onChange={(e) => setUBombs(Number(e.target.value) || 0)}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-white"
                          />
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            value={uScans}
                            onChange={(e) => setUScans(Number(e.target.value) || 0)}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                      </label>

                      <label className="col-span-2 block">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Ghi chú nội bộ Admin</span>
                        <input
                          type="text"
                          maxLength={200}
                          value={uAdminNote}
                          onChange={(e) => setUAdminNote(e.target.value)}
                          placeholder="Chỉ Admin nhìn thấy..."
                          className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                        />
                      </label>
                    </div>

                    {/* Save & Moderation Actions */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleSaveUser()}
                        disabled={saving}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                      </button>

                      {selectedUser.uid !== currentAdminUid && (
                        confirmDeleteUid === selectedUser.uid ? (
                          <button
                            type="button"
                            onClick={() => void handleDeleteUser(selectedUser.uid)}
                            disabled={saving}
                            className="flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Xác nhận xóa?</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteUid(selectedUser.uid)}
                            title="Xóa dữ liệu người chơi"
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                    <Users className="mb-2 h-8 w-8 opacity-40" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">
                      Chọn 1 người chơi ở danh sách bên trái
                    </p>
                    <p className="mt-1">
                      Bạn có thể tặng Xu/Vật phẩm, phân quyền Admin/VIP, hoặc Khóa/Mở khóa tài khoản trực tiếp.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 3: CMS ANNOUNCEMENTS & GIFTS ==================== */}
          {tab === 'announcements' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Post Composer */}
              <form
                onSubmit={(e) => void handleSavePost(e)}
                className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161B22] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {editingPostId ? 'Chỉnh sửa bài viết CMS' : 'Đăng thông báo / Quà tặng mới'}
                  </h3>
                  {editingPostId && (
                    <button
                      type="button"
                      onClick={resetPostEditor}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                    >
                      Hủy sửa
                    </button>
                  )}
                </div>

                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Tiêu đề</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="VD: Sự kiện cuối tuần x2 Xu + Tặng 300 Xu!"
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Danh mục</span>
                    <select
                      value={postCategory}
                      onChange={(e) => setPostCategory(e.target.value as CmsAnnouncementCategory)}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="event">Sự kiện (Event)</option>
                      <option value="gift">Quà tặng (Gift)</option>
                      <option value="update">Cập nhật (Update)</option>
                      <option value="notice">Thông báo (Notice)</option>
                    </select>
                  </label>

                  <div className="flex flex-col justify-end gap-1.5 pb-1">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={postPublished}
                        onChange={(e) => setPostPublished(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Xuất bản công khai</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={postPinned}
                        onChange={(e) => setPostPinned(e.target.checked)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>Ghim lên đầu</span>
                    </label>
                  </div>
                </div>

                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Nội dung</span>
                  <textarea
                    required
                    rows={4}
                    maxLength={1000}
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                    placeholder="Nội dung chi tiết gửi đến tất cả người chơi..."
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-2.5">
                  <label className="block">
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      <Gift className="h-3 w-3" />Quà Xu đính kèm
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={postGiftCoins}
                      onChange={(e) => setPostGiftCoins(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-fuchsia-700 dark:text-fuchsia-300">
                      <Sparkles className="h-3 w-3" />Quà Đũa phép
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={postGiftWands}
                      onChange={(e) => setPostGiftWands(Math.max(0, Number(e.target.value) || 0))}
                      className="mt-1 w-full rounded-lg border border-fuchsia-200 dark:border-fuchsia-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-white"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>{editingPostId ? 'Cập nhật bài viết' : 'Đăng lên Hộp thư Người chơi'}</span>
                </button>
              </form>

              {/* Published & Draft Posts List */}
              <div className="lg:col-span-7 space-y-2.5">
                {announcements.map((post) => (
                  <div
                    key={post.postId}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {post.pinned && <Pin className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                          <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                            {post.title}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              post.isPublished
                                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {post.isPublished ? 'Đã đăng' : 'Bản nháp'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 whitespace-pre-line line-clamp-3">
                          {post.body}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => loadPostIntoEditor(post)}
                          title="Chỉnh sửa"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTogglePostPublished(post)}
                          title={post.isPublished ? 'Ẩn bài' : 'Xuất bản'}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {post.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePost(post.postId)}
                          title="Xóa"
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {(post.giftCoins > 0 || post.giftWands > 0) && (
                      <div className="flex items-center gap-2 text-[11px] font-bold">
                        {post.giftCoins > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                            <Coins className="h-3 w-3" />+{post.giftCoins.toLocaleString()} Xu
                          </span>
                        )}
                        {post.giftWands > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-fuchsia-50 dark:bg-fuchsia-950/50 px-2 py-0.5 text-fuchsia-700 dark:text-fuchsia-300">
                            <Sparkles className="h-3 w-3" />+{post.giftWands} Đũa phép
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                {announcements.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                    Chưa có bài viết CMS nào. Hãy tạo thông báo hoặc quà tặng đầu tiên bên trái!
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== TAB 4: LIVE CONFIG & FEATURED 3D CUBES ==================== */}
          {tab === 'config' && (
            <div className="space-y-6">
              {/* Live-Ops Global Config Card */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161B22] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Cấu hình Live-Ops Toàn Cục (Áp dụng thời gian thực)
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Mọi thay đổi được đồng bộ tức thì tới tất cả người chơi đang trực tuyến.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSaveCmsConfig()}
                    disabled={saving}
                    className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saving ? 'Đang lưu...' : 'Lưu Cấu hình'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Broadcast Banner Control */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5 space-y-2.5">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        Thanh thông báo toàn cục (Global Banner)
                      </span>
                      <input
                        type="checkbox"
                        checked={cfgBannerOn}
                        onChange={(e) => setCfgBannerOn(e.target.checked)}
                        className="h-4 w-4 rounded text-indigo-600"
                      />
                    </label>
                    <input
                      type="text"
                      maxLength={180}
                      value={cfgBannerText}
                      onChange={(e) => setCfgBannerText(e.target.value)}
                      placeholder="VD: Sự kiện Cuối Tuần x2 Xu toàn server! Mở Hộp thư nhận quà ngay!"
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    <div className="flex items-center gap-1.5">
                      {(['event', 'promo', 'info', 'warning'] as CmsBannerTone[]).map((tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => setCfgBannerTone(tone)}
                          className={`flex-1 rounded-lg border px-2 py-1 text-[11px] font-semibold capitalize cursor-pointer ${
                            cfgBannerTone === tone
                              ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          {tone}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Maintenance Mode Control */}
                  <div className="rounded-xl border border-rose-200/80 dark:border-rose-900/50 bg-white dark:bg-slate-900/70 p-3.5 space-y-2.5">
                    <label className="flex items-center justify-between cursor-pointer">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-400">
                        <AlertTriangle className="h-4 w-4" />
                        Chế độ Bảo trì (Maintenance Mode)
                      </span>
                      <input
                        type="checkbox"
                        checked={cfgMaint}
                        onChange={(e) => setCfgMaint(e.target.checked)}
                        className="h-4 w-4 rounded text-rose-600"
                      />
                    </label>
                    <textarea
                      rows={2}
                      maxLength={240}
                      value={cfgMaintMsg}
                      onChange={(e) => setCfgMaintMsg(e.target.value)}
                      placeholder="Thông báo hiển thị cho người chơi khi bảo trì..."
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                    <p className="text-[10px] text-slate-500">
                      Khi bật, chỉ tài khoản Admin vẫn có thể truy cập game &amp; tắt bảo trì.
                    </p>
                  </div>

                  {/* Economy & Event Multipliers */}
                  <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="block rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3">
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Hệ số nhân Xu qua màn (1x–5x)
                      </span>
                      <select
                        value={cfgCoinMult}
                        onChange={(e) => setCfgCoinMult(Number(e.target.value) || 1)}
                        className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono-tabular text-xs font-bold text-amber-600 dark:text-amber-400"
                      >
                        <option value={1}>×1 (Bình thường)</option>
                        <option value={2}>×2 (Sự kiện x2 Xu)</option>
                        <option value={3}>×3 (Siêu sự kiện)</option>
                        <option value={4}>×4</option>
                        <option value={5}>×5 (Tối đa)</option>
                      </select>
                    </label>

                    <label className="block rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3">
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Xu thưởng thêm Daily Cube
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={cfgDailyBonus}
                        onChange={(e) => setCfgDailyBonus(Math.max(0, Number(e.target.value) || 0))}
                        className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 font-mono-tabular text-xs text-slate-900 dark:text-white"
                      />
                    </label>

                    <label className="block rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3">
                      <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        Tên Sự kiện Nổi bật
                      </span>
                      <input
                        type="text"
                        maxLength={80}
                        value={cfgEventTitle}
                        onChange={(e) => setCfgEventTitle(e.target.value)}
                        placeholder="VD: Mùa giải Neon 2026"
                        className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Official Curated 3D Cubes CMS */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <form
                  onSubmit={(e) => void handleCreateFeaturedCube(e)}
                  className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#161B22] p-4 space-y-3"
                >
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
                    <Box className="h-4 w-4 text-cyan-500" />
                    Xuất bản Bản đồ 3D Chính thức
                  </h3>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Tên màn chơi</span>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={cubeName}
                      onChange={(e) => setCubeName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Hình khối</span>
                      <select
                        value={cubeShape}
                        onChange={(e) => setCubeShape(e.target.value as CustomShapeId)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                      >
                        {SHAPE_OPTIONS.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Mật độ 2-3 đầu</span>
                      <select
                        value={cubeDensity}
                        onChange={(e) => setCubeDensity(e.target.value as 'low' | 'medium' | 'high')}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="low">Thấp</option>
                        <option value="medium">Vừa</option>
                        <option value="high">Cao</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                    <label>
                      <span className="text-slate-500">Stop</span>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={cubeStops}
                        onChange={(e) => setCubeStops(Number(e.target.value) || 0)}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono-tabular text-xs"
                      />
                    </label>
                    <label>
                      <span className="text-slate-500">Đổi hướng</span>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={cubeRedirects}
                        onChange={(e) => setCubeRedirects(Number(e.target.value) || 0)}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono-tabular text-xs"
                      />
                    </label>
                    <label>
                      <span className="text-slate-500">Cổng</span>
                      <input
                        type="number"
                        min={0}
                        max={4}
                        value={cubePortals}
                        onChange={(e) => setCubePortals(Number(e.target.value) || 0)}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono-tabular text-xs"
                      />
                    </label>
                    <label>
                      <span className="text-slate-500">Ray vàng</span>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={cubeRails}
                        onChange={(e) => setCubeRails(Number(e.target.value) || 0)}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono-tabular text-xs"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Seed</span>
                      <input
                        type="number"
                        min={1}
                        value={cubeSeed}
                        onChange={(e) => setCubeSeed(Math.max(1, Number(e.target.value) || 1))}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Thưởng Xu</span>
                      <input
                        type="number"
                        min={0}
                        max={10000}
                        value={cubeRewardCoins}
                        onChange={(e) => setCubeRewardCoins(Math.max(0, Number(e.target.value) || 0))}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Xuất bản Bản đồ 3D</span>
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-2">
                  {featuredCubes.map((cube) => (
                    <div
                      key={cube.levelId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {cube.name}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              cube.isPublished
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            {cube.isPublished ? 'LIVE' : 'ẨN'}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          {cube.shape} · Seed #{cube.seed} · +{cube.rewardCoins} xu
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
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
                          className="flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 cursor-pointer"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Thử</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleCubePublished(cube)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          {cube.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteFeaturedCube(cube.levelId)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {featuredCubes.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                      Chưa có Bản đồ 3D chính thức nào. Hãy tạo bản đồ nổi bật bên trái!
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 5: PVP MATCHES MODERATION ==================== */}
          {tab === 'matches' && (
            <div className="space-y-2.5">
              {matches.map((m) => (
                <div
                  key={m.matchId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular font-extrabold text-slate-900 dark:text-white">
                        #{m.matchId}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          m.status === 'playing'
                            ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                            : m.status === 'waiting'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Host: <strong className="text-slate-700 dark:text-slate-200">{m.hostName}</strong> ({m.hostProgress}/{m.totalBlocks})
                      {m.guestName ? (
                        <>
                          {' '}vs <strong className="text-slate-700 dark:text-slate-200">{m.guestName}</strong> ({m.guestProgress}/{m.totalBlocks})
                        </>
                      ) : (
                        ' · Đang chờ đối thủ'
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {m.status !== 'finished' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await adminForceCloseMatch(m.matchId);
                          setMatches((prev) =>
                            prev.map((x) => (x.matchId === m.matchId ? { ...x, status: 'finished' } : x))
                          );
                          notify('ok', `Đã đóng phòng #${m.matchId}`);
                        }}
                        className="flex items-center gap-1 rounded-lg border border-amber-300 dark:border-amber-800 px-2.5 py-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
                      >
                        <Ban className="h-3 w-3" />
                        <span>Đóng phòng</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeleteMatch(m.matchId);
                        setMatches((prev) => prev.filter((x) => x.matchId !== m.matchId));
                        notify('ok', `Đã xóa phòng #${m.matchId}`);
                      }}
                      className="flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Xóa</span>
                    </button>
                  </div>
                </div>
              ))}
              {matches.length === 0 && (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                  <CheckCircle2 className="mx-auto mb-2 h-7 w-7 text-emerald-500 opacity-60" />
                  Không có phòng 1v1 nào trên máy chủ.
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 6: ROAR COFFEE VOUCHERS CMS ==================== */}
          {tab === 'vouchers' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <form
                onSubmit={handleSaveVoucher}
                className="lg:col-span-5 space-y-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1117]/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-900 dark:text-white">
                    <Ticket className="h-4 w-4 text-amber-500" />
                    <span>{editingVoucherId ? 'Sửa Voucher ROAR' : 'Tạo Voucher ROAR mới'}</span>
                  </h3>
                  {editingVoucherId && (
                    <button
                      type="button"
                      onClick={resetVoucherEditor}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      Hủy sửa
                    </button>
                  )}
                </div>

                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Tên ưu đãi
                  </span>
                  <input
                    type="text"
                    value={vTitle}
                    onChange={(e) => setVTitle(e.target.value)}
                    placeholder="VD: Giảm 15% mọi ly Cold Brew"
                    maxLength={80}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                    Mô tả điều kiện áp dụng
                  </span>
                  <textarea
                    value={vSubtitle}
                    onChange={(e) => setVSubtitle(e.target.value)}
                    placeholder="VD: Áp dụng tại quầy & đặt online ROAR Coffee cho đơn từ 50K"
                    rows={2}
                    maxLength={180}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Nhãn giảm giá
                    </span>
                    <input
                      type="text"
                      value={vBadge}
                      onChange={(e) => setVBadge(e.target.value)}
                      placeholder="-10% / FREE UPSIZE"
                      maxLength={24}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs font-bold"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Tiền tố mã (Prefix)
                    </span>
                    <input
                      type="text"
                      value={vPrefix}
                      onChange={(e) => setVPrefix(e.target.value.toUpperCase())}
                      placeholder="ROAR-10P"
                      maxLength={16}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs uppercase"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Giá đổi (Xu)
                    </span>
                    <input
                      type="number"
                      min={50}
                      max={1000000}
                      value={vCostCoins}
                      onChange={(e) => setVCostCoins(Math.max(50, Number(e.target.value) || 50))}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                      Hạn dùng (ngày)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={vValidDays}
                      onChange={(e) => setVValidDays(Math.max(1, Number(e.target.value) || 14))}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono-tabular text-xs"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vPublished}
                    onChange={(e) => setVPublished(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Hiển thị ngay trong Cửa hàng Voucher</span>
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  <span>{editingVoucherId ? 'Lưu cập nhật Voucher' : 'Xuất bản Voucher ROAR'}</span>
                </button>
              </form>

              <div className="lg:col-span-7 space-y-2.5">
                {vouchers.length === 0 && (
                  <div className="rounded-xl border border-dashed border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 p-6 text-center space-y-3">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Hiện chưa có Voucher tùy chỉnh trên Firestore (Shop đang dùng 5 Voucher ROAR mặc định).
                    </p>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSeedDefaultVouchers()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Nạp nhanh 5 Voucher ROAR mẫu vào CMS</span>
                    </button>
                  </div>
                )}

                {vouchers.map((v) => (
                  <div
                    key={v.voucherId}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-amber-500 px-1.5 py-0.5 font-mono-tabular text-[10px] font-extrabold text-slate-950">
                          {v.discountBadge}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {v.title}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            v.isPublished
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {v.isPublished ? 'LIVE' : 'ẨN'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {v.subtitle}
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                        {v.costCoins.toLocaleString()} Xu · HSD {v.validDays} ngày · Prefix {v.codePrefix}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVoucherId(v.voucherId);
                          setVTitle(v.title);
                          setVSubtitle(v.subtitle);
                          setVBadge(v.discountBadge);
                          setVCostCoins(v.costCoins);
                          setVValidDays(v.validDays);
                          setVPrefix(v.codePrefix);
                          setVPublished(v.isPublished);
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleVoucherPublished(v)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        {v.isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteVoucher(v.voucherId)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 dark:border-rose-900/60 text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
