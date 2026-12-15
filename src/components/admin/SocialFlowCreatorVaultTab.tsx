import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  Clapperboard,
  Copy,
  Download,
  FileSpreadsheet,
  Flame,
  Loader2,
  Mic,
  Play,
  Plus,
  Save,
  ScanSearch,
  Send,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Square,
  Subtitles,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { type SocialFlowPlatform, type SocialFlowPost } from '../../lib/socialflowShared';
import {
  buildScriptVariantsCsv,
  buildSrtSubtitles,
  DEFAULT_REMIX_BODIES,
  DEFAULT_REMIX_CTAS,
  DEFAULT_REMIX_HOOKS,
  deleteCustomViralHook,
  generateScriptBatchVariants,
  generateSeriesDramaBible,
  loadCompetitorSwipes,
  loadViralHooks,
  optimizeVietnamesePunctuation,
  saveCompetitorSwipes,
  saveCustomViralHook,
  scanSocialPolicyCompliance,
  VOICE_STYLE_PROFILES,
  type CompetitorSwipeItem,
  type HookCategory,
  type RoarStudioVoiceId,
  type SeriesGenre,
  type SwipeTag,
  type ViralHookItem,
} from '../../lib/socialflowV11Engines';

interface SocialFlowCreatorVaultTabProps {
  posts: SocialFlowPost[];
  products: any[];
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
  showToast: (msg: string) => void;
  onRefreshSocialFlow?: () => Promise<void> | void;
  onPushToScheduler: (payload: {
    platform: SocialFlowPlatform;
    title: string;
    content: string;
    hashtags: string;
    cta_text?: string;
  }) => Promise<void> | void;
}

type CreatorSubTab = 'voice_ai' | 'remix_series' | 'policy_guard' | 'hooks_swipes';

function downloadTextFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const SocialFlowCreatorVaultTab: React.FC<SocialFlowCreatorVaultTabProps> = ({
  posts,
  products,
  apiFetch,
  showToast,
  onRefreshSocialFlow,
  onPushToScheduler,
}) => {
  const [subTab, setSubTab] = useState<CreatorSubTab>('voice_ai');

  // ==================== 1. VOICE AI STUDIO PRO STATE ====================
  const [voiceId, setVoiceId] = useState<RoarStudioVoiceId>('zephyr_south');
  const [voiceScript, setVoiceScript] = useState<string>(VOICE_STYLE_PROFILES[0].sampleLine);
  const [voiceLang, setVoiceLang] = useState<'vi' | 'en'>('vi');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [showSrtPreview, setShowSrtPreview] = useState<boolean>(false);
  const [synthesizing, setSynthesizing] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioExt, setAudioExt] = useState<'wav' | 'mp3'>('wav');
  const [audioProvider, setAudioProvider] = useState<string>('');
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const srtData = useMemo(
    () => buildSrtSubtitles(voiceScript, playbackSpeed),
    [voiceScript, playbackSpeed]
  );

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const handleSynthesizeStudioVoice = async () => {
    const text = voiceScript.trim();
    if (text.length < 3) {
      showToast('Vui lòng nhập lời thoại ít nhất 3 ký tự.');
      return;
    }
    setSynthesizing(true);
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.slice(0, 1750),
          voiceId,
          lang: voiceLang,
          forceLang: true,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Chưa tạo được giọng đọc AI, vui lòng thử lại.');
        return;
      }
      const contentType = res.headers.get('Content-Type') || 'audio/mpeg';
      const provider = res.headers.get('X-TTS-Provider') || 'studio';
      const blob = await res.blob();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      const nextUrl = URL.createObjectURL(blob);
      setAudioUrl(nextUrl);
      setAudioExt(contentType.includes('wav') ? 'wav' : 'mp3');
      setAudioProvider(provider);

      if (audioRef.current) {
        audioRef.current.src = nextUrl;
        audioRef.current.playbackRate = playbackSpeed;
        await audioRef.current.play().catch(() => {});
        setIsPlayingAudio(true);
      }
      showToast('Đã tạo giọng đọc Studio AI thành công! Sẵn sàng tải âm thanh & phụ đề .SRT.');
    } catch {
      showToast('Không thể kết nối máy chủ giọng đọc /api/tts.');
    } finally {
      setSynthesizing(false);
    }
  };

  const handleDownloadAudio = () => {
    if (!audioUrl) return;
    const link = document.createElement('a');
    link.href = audioUrl;
    link.download = `roar-voice-${voiceId}-${Date.now()}.${audioExt}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Đã tải file âm thanh .${audioExt.toUpperCase()}!`);
  };

  const handleDownloadSrt = () => {
    if (!srtData.srtText) {
      showToast('Vui lòng nhập lời thoại trước khi xuất phụ đề SRT.');
      return;
    }
    downloadTextFile(srtData.srtText, `roar-subtitles-${Date.now()}.srt`, 'text/plain;charset=utf-8');
    showToast(`Đã tải phụ đề ${srtData.cues.length} dòng chuẩn .SRT cho CapCut / Premiere!`);
  };

  // ==================== 2. 27-VARIANT REMIX PRO & SERIES DRAMA ====================
  const [remixMode, setRemixMode] = useState<'batch27' | 'series'>('batch27');
  const [remixProductId, setRemixProductId] = useState<string>('');
  const [remixProductLabel, setRemixProductLabel] = useState('ROAR COFFEE®');
  const [hooksInput, setHooksInput] = useState<string[]>([...DEFAULT_REMIX_HOOKS]);
  const [bodiesInput, setBodiesInput] = useState<string[]>([...DEFAULT_REMIX_BODIES]);
  const [ctasInput, setCtasInput] = useState<string[]>([...DEFAULT_REMIX_CTAS]);
  const [selectedVariantPage, setSelectedVariantPage] = useState<number>(0);
  const [selectedVariantIds, setSelectedVariantIds] = useState<string[]>([]);
  const [aiGeneratingRemix, setAiGeneratingRemix] = useState(false);
  const [batchPushing, setBatchPushing] = useState(false);

  const variants27 = useMemo(
    () => generateScriptBatchVariants(hooksInput, bodiesInput, ctasInput, remixProductLabel),
    [hooksInput, bodiesInput, ctasInput, remixProductLabel]
  );

  const handleAiGenerateRemixMatrix = async () => {
    setAiGeneratingRemix(true);
    try {
      const prod = products.find((p) => String(p.id) === remixProductId);
      const res = await apiFetch('/api/admin/socialflow/ai-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'campaign',
          productId: prod?.id || undefined,
          productName: prod?.name_vi || remixProductLabel,
          topic: `Bộ 3 Hook + 3 Body + 3 CTA chuyển đổi cao cho ${prod?.name_vi || remixProductLabel}`,
          objective: 'Tăng đơn hàng bán lẻ & thu hút chủ quán B2B test mẫu',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || 'Chưa sinh được ma trận AI.');
        return;
      }

      const aiHooks: string[] = Array.isArray(json.hooks)
        ? json.hooks.map((h: any) => String(h.hook || h.text || h || '').trim()).filter(Boolean)
        : [];
      const aiPosts: any[] = Array.isArray(json.campaignPosts) ? json.campaignPosts : [];

      const nextHooks = [
        aiHooks[0] || aiPosts[0]?.title || DEFAULT_REMIX_HOOKS[0],
        aiHooks[1] || aiPosts[1]?.title || DEFAULT_REMIX_HOOKS[1],
        aiHooks[2] || aiPosts[2]?.title || DEFAULT_REMIX_HOOKS[2],
      ];
      const nextBodies = [
        aiPosts[0]?.content?.slice(0, 260) || DEFAULT_REMIX_BODIES[0],
        aiPosts[1]?.content?.slice(0, 260) || DEFAULT_REMIX_BODIES[1],
        aiPosts[2]?.content?.slice(0, 260) || DEFAULT_REMIX_BODIES[2],
      ];
      const nextCtas = [
        aiPosts[0]?.cta || DEFAULT_REMIX_CTAS[0],
        aiPosts[1]?.cta || DEFAULT_REMIX_CTAS[1],
        aiPosts[2]?.cta || DEFAULT_REMIX_CTAS[2],
      ];

      setHooksInput(nextHooks);
      setBodiesInput(nextBodies);
      setCtasInput(nextCtas);
      setSelectedVariantIds([]);
      showToast(`AI đã điền mới Ma trận 3×3×3 = 27 biến thể cho "${prod?.name_vi || remixProductLabel}"!`);
    } catch {
      showToast('Không thể kết nối AI sinh ma trận kịch bản.');
    } finally {
      setAiGeneratingRemix(false);
    }
  };

  const toggleSelectVariant = (id: string) => {
    setSelectedVariantIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBatchPushSelectedVariants = async () => {
    const chosen = variants27.filter((v) => selectedVariantIds.includes(v.id));
    if (chosen.length === 0) return;
    setBatchPushing(true);
    try {
      for (const v of chosen) {
        await onPushToScheduler({
          platform: v.recommendedPlatform,
          title: `Biến thể ${v.code}`,
          content: v.fullScript,
          hashtags: '#ROARCoffee #CaPheRangMoc #SpecialtyCoffeeVN',
          cta_text: v.cta,
        });
      }
      setSelectedVariantIds([]);
      showToast(`Đã đẩy hàng loạt ${chosen.length} biến thể A/B vào Lịch đăng chờ duyệt!`);
    } finally {
      setBatchPushing(false);
    }
  };

  // Series Drama Bible State
  const [seriesGenre, setSeriesGenre] = useState<SeriesGenre>('coffee_story');
  const [protagonistName, setProtagonistName] = useState('Minh');
  const [seriesTopic, setSeriesTopic] = useState('Hạt Fine Robusta & Arabica Rang Mộc ROAR COFFEE®');
  const [episodeCount, setEpisodeCount] = useState(4);

  const seriesBible = useMemo(
    () => generateSeriesDramaBible(seriesGenre, protagonistName, seriesTopic, episodeCount),
    [seriesGenre, protagonistName, seriesTopic, episodeCount]
  );

  // ==================== 3. POLICY GUARD PRO STATE ====================
  const [selectedPostIdForPolicy, setSelectedPostIdForPolicy] = useState<string>('');
  const [savingPolicyPatch, setSavingPolicyPatch] = useState(false);
  const [policyInput, setPolicyInput] = useState<string>(
    'Cà phê rang mộc ROAR COFFEE® cam kết 100% tỉnh táo, giá rẻ nhất thị trường! Inbox ngay hoặc gọi số điện thoại 0909123456 hay qua Shopee đặt liền hôm nay nhé #ROARCoffee #CaPheRangMoc'
  );
  const policyResult = useMemo(() => scanSocialPolicyCompliance(policyInput), [policyInput]);

  // Bulk audit across all non-published ROAR queued posts
  const queueAuditSummary = useMemo(() => {
    const activePosts = posts.filter((p) => p.status !== 'published');
    const audited = activePosts.map((p) => {
      const scan = scanSocialPolicyCompliance(`${p.title}\n\n${p.content}\n\n${p.hashtags || ''}`);
      return { post: p, scan };
    });
    const risky = audited.filter((a) => a.scan.score < 85).sort((a, b) => a.scan.score - b.scan.score);
    return { total: activePosts.length, risky, safeCount: activePosts.length - risky.length };
  }, [posts]);

  const handleSaveCleanBackToPost = async () => {
    if (!selectedPostIdForPolicy) return;
    const targetPost = posts.find((p) => String(p.id) === selectedPostIdForPolicy);
    if (!targetPost) return;
    setSavingPolicyPatch(true);
    try {
      const cleanBody = policyResult.autoFixedText || policyInput;
      const res = await apiFetch(`/api/admin/socialflow/posts/${targetPost.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: cleanBody,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Không thể cập nhật bài viết gốc.');
        return;
      }
      setPolicyInput(cleanBody);
      showToast(`Đã lưu bản sạch Policy Guard trực tiếp vào bài "${targetPost.title}"!`);
      await onRefreshSocialFlow?.();
    } catch {
      showToast('Lỗi kết nối khi cập nhật bài viết gốc.');
    } finally {
      setSavingPolicyPatch(false);
    }
  };

  // ==================== 4. VIRAL HOOK VAULT & COMPETITOR SWIPE ====================
  const [vaultSection, setVaultSection] = useState<'hooks' | 'swipes'>('hooks');
  const [viralHooks, setViralHooks] = useState<ViralHookItem[]>(() => loadViralHooks());
  const [hookCategoryFilter, setHookCategoryFilter] = useState<string>('all');
  const [hookQuery, setHookQuery] = useState('');
  const [newHookForm, setNewHookForm] = useState<{
    category: HookCategory;
    pattern: string;
    example: string;
    bestPlatform: ViralHookItem['bestPlatform'];
  }>({
    category: 'F&B / Cà Phê',
    pattern: '',
    example: '',
    bestPlatform: 'TikTok',
  });

  const [swipes, setSwipes] = useState<CompetitorSwipeItem[]>(() => loadCompetitorSwipes());
  const [swipeTagFilter, setSwipeTagFilter] = useState<string>('all');
  const [swipeQuery, setSwipeQuery] = useState('');
  const [newSwipeForm, setNewSwipeForm] = useState<{
    brandName: string;
    platform: CompetitorSwipeItem['platform'];
    hookExcerpt: string;
    whyItWorks: string;
    roarCounterAngle: string;
    tag: SwipeTag;
  }>({
    brandName: '',
    platform: 'TikTok',
    hookExcerpt: '',
    whyItWorks: '',
    roarCounterAngle: '',
    tag: 'Hook mạnh',
  });

  const filteredHooks = useMemo(() => {
    const q = hookQuery.trim().toLowerCase();
    return viralHooks.filter((item) => {
      if (hookCategoryFilter !== 'all' && item.category !== hookCategoryFilter) return false;
      if (!q) return true;
      return (
        item.example.toLowerCase().includes(q) ||
        item.pattern.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [viralHooks, hookCategoryFilter, hookQuery]);

  const filteredSwipes = useMemo(() => {
    const q = swipeQuery.trim().toLowerCase();
    return swipes.filter((s) => {
      if (swipeTagFilter !== 'all' && s.tag !== swipeTagFilter) return false;
      if (!q) return true;
      return (
        s.brandName.toLowerCase().includes(q) ||
        s.hookExcerpt.toLowerCase().includes(q) ||
        s.roarCounterAngle.toLowerCase().includes(q)
      );
    });
  }, [swipes, swipeTagFilter, swipeQuery]);

  const sendTextToVoiceAi = (text: string, preferredVoice?: RoarStudioVoiceId) => {
    setVoiceScript(optimizeVietnamesePunctuation(text));
    if (preferredVoice) setVoiceId(preferredVoice);
    setSubTab('voice_ai');
    showToast('Đã chuyển kịch bản sang Voice AI Studio và tối ưu ngắt nhịp!');
  };

  const sendTextToPolicyGuard = (text: string, postId = '') => {
    setPolicyInput(text);
    setSelectedPostIdForPolicy(postId);
    setSubTab('policy_guard');
    showToast('Đã chuyển nội dung sang Policy Guard để kiểm tra từ cấm!');
  };

  const sendHookToRemix = (hookText: string) => {
    setHooksInput((prev) => [hookText, prev[1] || DEFAULT_REMIX_HOOKS[1], prev[2] || DEFAULT_REMIX_HOOKS[2]]);
    setRemixMode('batch27');
    setSubTab('remix_series');
    showToast('Đã nạp làm Hook #1 trong Ma trận 27 Biến Thể!');
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).then(() => showToast(`Đã sao chép ${label}!`)).catch(() => {});
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('voice_ai')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'voice_ai'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Mic className="w-4 h-4 text-[#C6A667]" />
            Voice AI & Phụ Đề SRT
          </button>
          <button
            type="button"
            onClick={() => setSubTab('remix_series')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'remix_series'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Shuffle className="w-4 h-4 text-[#C6A667]" />
            27 Biến Thể AI & Series Drama
          </button>
          <button
            type="button"
            onClick={() => setSubTab('policy_guard')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'policy_guard'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-[#C6A667]" />
            Policy Guard ({queueAuditSummary.risky.length > 0 ? `${queueAuditSummary.risky.length} bài cần sửa` : 'Sạch'})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('hooks_swipes')}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
              subTab === 'hooks_swipes'
                ? 'bg-[#00552B] text-white'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Flame className="w-4 h-4 text-[#C6A667]" />
            Kho Hook Viral & Đối Thủ
          </button>
        </div>
      </div>

      {/* ==================== SUBTAB 1: VOICE AI STUDIO PRO ==================== */}
      {subTab === 'voice_ai' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  6 Giọng Đọc Studio AI ROAR COFFEE®
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tổng hợp giọng Neural chuẩn studio, nghe thử tức thì và tải về kèm phụ đề .SRT cho CapCut.
                </p>
              </div>
              <div className="space-y-2">
                {VOICE_STYLE_PROFILES.map((profile) => {
                  const selected = voiceId === profile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => setVoiceId(profile.id)}
                      className={`w-full text-left rounded-xl border p-3 transition ${
                        selected
                          ? 'border-[#00552B] bg-emerald-50/70 dark:bg-emerald-950/40 dark:border-[#C6A667]'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0E1512] hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">{profile.name}</span>
                        <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                          {profile.regionLabel}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {profile.bestFor}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Lời Thoại, Ngắt Nhịp & Xuất Phụ Đề .SRT
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tự động quy đổi ký hiệu (`250g`, `145k`, `B2B`, `ROAR`) và chia mốc thời gian phụ đề chuẩn từng câu.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={voiceLang}
                    onChange={(e) => setVoiceLang(e.target.value as 'vi' | 'en')}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-white"
                  >
                    <option value="vi">Tiếng Việt (vi-VN)</option>
                    <option value="en">English (en-US)</option>
                  </select>
                  {posts.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const found = posts.find((p) => String(p.id) === e.target.value);
                        if (found) setVoiceScript(`${found.title}. ${found.content}`);
                      }}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 max-w-[180px]"
                    >
                      <option value="">Nạp từ bài SocialFlow...</option>
                      {posts.slice(0, 12).map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.title.slice(0, 38)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <textarea
                rows={6}
                value={voiceScript}
                onChange={(e) => setVoiceScript(e.target.value)}
                placeholder="Nhập lời thoại video TikTok / Reels / Podcast ROAR COFFEE®..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] p-3.5 text-sm leading-relaxed text-slate-900 dark:text-white"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="tabular-nums">
                  {voiceScript.length}/1750 ký tự · {srtData.cues.length} dòng phụ đề · ~
                  {srtData.cues.length > 0 ? Math.ceil(srtData.cues[srtData.cues.length - 1].endSec) : 0}s
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-400">Tốc độ:</span>
                  {[0.85, 1.0, 1.15, 1.25].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setPlaybackSpeed(sp)}
                      className={`px-2 py-0.5 rounded text-xs font-mono font-bold transition ${
                        playbackSpeed === sp
                          ? 'bg-[#00552B] text-white'
                          : 'bg-slate-100 dark:bg-[#0E1512] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Helper actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const profile = VOICE_STYLE_PROFILES.find((v) => v.id === voiceId);
                    if (profile) setVoiceScript(profile.sampleLine);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Nạp câu mẫu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVoiceScript(optimizeVietnamesePunctuation(voiceScript));
                    showToast('Đã tối ưu ngắt câu & phiên âm tự nhiên cho Voice AI!');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200 px-3 py-1.5 text-xs font-bold hover:bg-amber-200 transition"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Tối ưu Ngắt Câu
                </button>
                <button
                  type="button"
                  onClick={() => setShowSrtPreview((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#00552B]"
                >
                  <Subtitles className="w-3.5 h-3.5" />
                  {showSrtPreview ? 'Ẩn mốc phụ đề' : `Xem ${srtData.cues.length} mốc phụ đề`}
                </button>
                <button
                  type="button"
                  onClick={() => sendTextToPolicyGuard(voiceScript)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[#00552B]"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Quét Policy
                </button>
              </div>

              {/* Primary Synthesize + Download Audio + Download SRT */}
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={synthesizing}
                  onClick={handleSynthesizeStudioVoice}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white px-5 py-2.5 text-xs font-bold transition"
                >
                  {synthesizing ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#C6A667]" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#C6A667]" />
                  )}
                  {synthesizing ? 'Đang tạo giọng Studio AI...' : 'Tạo & Nghe Giọng Studio AI'}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSrt}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#00552B] dark:border-[#C6A667] text-[#00552B] dark:text-[#C6A667] hover:bg-emerald-50 dark:hover:bg-emerald-950/30 px-4 py-2.5 text-xs font-bold transition"
                >
                  <Subtitles className="w-3.5 h-3.5" />
                  Tải Phụ Đề .SRT
                </button>

                {audioUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (!audioRef.current) return;
                        if (isPlayingAudio) {
                          audioRef.current.pause();
                          setIsPlayingAudio(false);
                        } else {
                          audioRef.current.playbackRate = playbackSpeed;
                          audioRef.current.play().catch(() => {});
                          setIsPlayingAudio(true);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-[#0E1512] text-slate-800 dark:text-white px-3.5 py-2.5 text-xs font-bold"
                    >
                      {isPlayingAudio ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {isPlayingAudio ? 'Dừng' : 'Phát lại'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadAudio}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-4 py-2.5 text-xs font-bold transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Tải File .{audioExt.toUpperCase()}
                    </button>
                  </>
                )}
              </div>

              <audio
                ref={audioRef}
                controls
                onEnded={() => setIsPlayingAudio(false)}
                onPause={() => setIsPlayingAudio(false)}
                onPlay={() => setIsPlayingAudio(true)}
                className={`w-full mt-2 ${audioUrl ? 'block' : 'hidden'}`}
              />
              {audioProvider && (
                <div className="text-xs text-emerald-700 dark:text-emerald-400">
                  Nguồn giọng đọc: <strong>{audioProvider.toUpperCase()}</strong> · Tốc độ nghe {playbackSpeed}x.
                </div>
              )}

              {/* SRT Timeline Cue Preview */}
              {showSrtPreview && srtData.cues.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1512] p-3.5 space-y-2 max-h-60 overflow-y-auto">
                  <div className="text-xs font-bold text-slate-800 dark:text-white">
                    Bảng chia mốc phụ đề CapCut / Reels ({srtData.cues.length} dòng)
                  </div>
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {srtData.cues.map((cue) => (
                      <div key={cue.index} className="py-1.5 flex items-baseline gap-3 text-xs">
                        <span className="font-mono text-[11px] text-[#00552B] dark:text-[#C6A667] shrink-0 tabular-nums">
                          {cue.startSec.toFixed(1)}s–{cue.endSec.toFixed(1)}s
                        </span>
                        <span className="text-slate-700 dark:text-slate-200">{cue.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUBTAB 2: 27-VARIANT AI REMIX & SERIES DRAMA ==================== */}
      {subTab === 'remix_series' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0E1512] p-1 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setRemixMode('batch27')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                  remixMode === 'batch27'
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Ma Trận 27 Kịch Bản (3×3×3 A/B Test)
              </button>
              <button
                type="button"
                onClick={() => setRemixMode('series')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                  remixMode === 'series'
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Series Drama Bible (Nhiều Tập)
              </button>
            </div>

            {remixMode === 'batch27' && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={remixProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setRemixProductId(pid);
                    const found = products.find((p) => String(p.id) === pid);
                    setRemixProductLabel(found ? found.name_vi || found.name_en : 'ROAR COFFEE®');
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#16221D] px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white"
                >
                  <option value="">Chọn sản phẩm ROAR...</option>
                  {products.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name_vi || p.name_en}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={aiGeneratingRemix}
                  onClick={handleAiGenerateRemixMatrix}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 disabled:opacity-50 text-[#111111] px-3.5 py-1.5 text-xs font-bold transition"
                >
                  {aiGeneratingRemix ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {aiGeneratingRemix ? 'AI đang viết 3×3×3...' : 'AI Viết 3×3×3 Theo Sản Phẩm'}
                </button>
              </div>
            )}
          </div>

          {remixMode === 'batch27' ? (
            <div className="space-y-4">
              {/* 3x3x3 Inputs */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    3 Câu Mở Đầu (Hook 3 Giây)
                  </div>
                  {hooksInput.map((val, idx) => (
                    <textarea
                      key={`h-${idx}`}
                      rows={2}
                      value={val}
                      onChange={(e) =>
                        setHooksInput((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      placeholder={`Hook ${idx + 1}...`}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] p-2.5 text-xs text-slate-900 dark:text-white"
                    />
                  ))}
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    3 Thân Bài Chứng Minh (Body)
                  </div>
                  {bodiesInput.map((val, idx) => (
                    <textarea
                      key={`b-${idx}`}
                      rows={2}
                      value={val}
                      onChange={(e) =>
                        setBodiesInput((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      placeholder={`Body ${idx + 1}...`}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] p-2.5 text-xs text-slate-900 dark:text-white"
                    />
                  ))}
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                    3 Lời Kêu Gọi Hành Động (CTA)
                  </div>
                  {ctasInput.map((val, idx) => (
                    <textarea
                      key={`c-${idx}`}
                      rows={2}
                      value={val}
                      onChange={(e) =>
                        setCtasInput((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      placeholder={`CTA ${idx + 1}...`}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] p-2.5 text-xs text-slate-900 dark:text-white"
                    />
                  ))}
                </div>
              </div>

              {/* Generated 27 Variants Grid + Batch Actions */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                      {variants27.length} Biến Thể Kịch Bản Sẵn Sàng Chạy A/B Test
                    </h4>
                    <p className="text-xs text-slate-500">
                      Tích chọn nhiều biến thể để đẩy hàng loạt vào Lịch đăng hoặc xuất file CSV gửi team quay dựng.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedVariantIds.length > 0 && (
                      <button
                        type="button"
                        disabled={batchPushing}
                        onClick={handleBatchPushSelectedVariants}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white px-3.5 py-1.5 text-xs font-bold transition"
                      >
                        {batchPushing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5 text-[#C6A667]" />
                        )}
                        Đẩy {selectedVariantIds.length} Bài Đã Chọn Vào Lịch
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        downloadTextFile(
                          buildScriptVariantsCsv(variants27),
                          `roar-27-scripts-${Date.now()}.csv`,
                          'text/csv;charset=utf-8'
                        );
                        showToast(`Đã xuất toàn bộ ${variants27.length} biến thể ra file CSV!`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] hover:border-[#00552B] text-slate-800 dark:text-white px-3 py-1.5 text-xs font-bold transition"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      Xuất CSV ({variants27.length})
                    </button>
                    <div className="flex items-center gap-1">
                      {[0, 1, 2].map((page) => (
                        <button
                          key={page}
                          type="button"
                          onClick={() => setSelectedVariantPage(page)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums ${
                            selectedVariantPage === page
                              ? 'bg-[#00552B] text-white'
                              : 'bg-slate-100 dark:bg-[#0E1512] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {page * 9 + 1}–{Math.min(variants27.length, (page + 1) * 9)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {variants27
                    .slice(selectedVariantPage * 9, selectedVariantPage * 9 + 9)
                    .map((v) => {
                      const checked = selectedVariantIds.includes(v.id);
                      return (
                        <div
                          key={v.id}
                          className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition ${
                            checked
                              ? 'border-[#00552B] bg-emerald-50/40 dark:bg-emerald-950/20 dark:border-[#C6A667]'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0E1512]'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <label className="inline-flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleSelectVariant(v.id)}
                                  className="rounded accent-[#00552B]"
                                />
                                <span className="text-xs font-extrabold text-[#00552B] dark:text-[#C6A667]">
                                  {v.code}
                                </span>
                              </label>
                              <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                                ~{v.estSeconds}s · {v.recommendedPlatform}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                              “{v.hook}”
                            </p>
                            <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                              {v.body}
                            </p>
                            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              → {v.cta}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                onPushToScheduler({
                                  platform: v.recommendedPlatform,
                                  title: `Biến thể ${v.code}`,
                                  content: v.fullScript,
                                  hashtags: '#ROARCoffee #CaPheRangMoc #SpecialtyCoffeeVN',
                                  cta_text: v.cta,
                                })
                              }
                              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white py-1.5 px-2 text-xs font-bold transition"
                            >
                              <Send className="w-3 h-3 text-[#C6A667]" /> Lịch đăng
                            </button>
                            <button
                              type="button"
                              onClick={() => sendTextToVoiceAi(v.fullScript)}
                              className="inline-flex items-center justify-center gap-1 rounded-lg bg-white dark:bg-[#16221D] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 py-1.5 px-2.5 text-xs font-bold hover:border-[#00552B]"
                            >
                              <Mic className="w-3 h-3" /> Đọc AI
                            </button>
                            <button
                              type="button"
                              onClick={() => copyText(v.fullScript, v.code)}
                              className="inline-flex items-center justify-center rounded-lg bg-white dark:bg-[#16221D] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 p-1.5 hover:border-[#00552B]"
                              title="Sao chép"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          ) : (
            /* SERIES DRAMA BIBLE */
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Thể loại Series
                  </label>
                  <select
                    value={seriesGenre}
                    onChange={(e) => setSeriesGenre(e.target.value as SeriesGenre)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="coffee_story">Nhật ký Quầy Bar & Hạt Rang</option>
                    <option value="b2b_owner">Chủ Quán Thực Chiến (B2B)</option>
                    <option value="office_comedy">Hài Văn Phòng & Cà Phê Sáng</option>
                    <option value="farm_to_cup">Vùng Trồng & Bản Sắc Việt</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Nhân vật chính
                  </label>
                  <input
                    value={protagonistName}
                    onChange={(e) => setProtagonistName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Sản phẩm / Chủ đề xuyên suốt
                  </label>
                  <input
                    value={seriesTopic}
                    onChange={(e) => setSeriesTopic(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Số tập (2–6 tập)
                  </label>
                  <select
                    value={episodeCount}
                    onChange={(e) => setEpisodeCount(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    {[2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} tập liên hoàn
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-[#003D25] text-white p-4 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C6A667]">
                  <Clapperboard className="w-3.5 h-3.5" /> {seriesBible.genreLabel}
                </div>
                <h4 className="text-base font-serif font-bold">{seriesBible.seriesTitle}</h4>
                <p className="text-xs text-emerald-100">
                  <strong>Khóa nhân vật:</strong> {seriesBible.characterLock}
                </p>
                <p className="text-xs text-emerald-200">
                  <strong>Ngôn ngữ hình ảnh:</strong> {seriesBible.visualTone}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {seriesBible.episodes.map((ep) => (
                  <div
                    key={ep.episode}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0E1512] p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <h5 className="text-sm font-bold text-slate-900 dark:text-white">{ep.title}</h5>
                      <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-lg p-2.5 font-semibold">
                        Hook 3s: {ep.hook3s}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <strong>Cảnh quay:</strong> {ep.sceneBeat}
                      </p>
                      <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                        <strong>Lời thoại VO:</strong> {ep.voiceover}
                      </p>
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <strong>Móc câu tập sau:</strong> {ep.cliffhanger}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() =>
                          sendTextToVoiceAi(`${ep.hook3s} ${ep.voiceover} ${ep.cliffhanger}`, ep.recommendedVoice)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-1.5 text-xs font-bold"
                      >
                        <Mic className="w-3.5 h-3.5 text-[#C6A667]" /> Đọc bằng Voice AI
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onPushToScheduler({
                            platform: 'tiktok',
                            title: `${seriesBible.seriesTitle} — ${ep.title}`,
                            content: `${ep.hook3s}\n\n[Cảnh quay] ${ep.sceneBeat}\n\n[Lời thoại] ${ep.voiceover}\n\n${ep.cliffhanger}`,
                            hashtags: '#ROARCoffee #SeriesCaPhe #CaPheRangMoc',
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#16221D] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white px-3 py-1.5 text-xs font-bold hover:border-[#00552B]"
                      >
                        <Send className="w-3.5 h-3.5" /> Đẩy Lịch đăng
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== SUBTAB 3: POLICY GUARD PRO (LIVE PATCH + BULK AUDIT) ==================== */}
      {subTab === 'policy_guard' && (
        <div className="space-y-4">
          {/* Bulk Queue Audit Strip */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <ScanSearch className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>
                  Quét tự động toàn bộ hàng đợi Lịch đăng ({queueAuditSummary.total} bài chưa xuất bản)
                </span>
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                  {queueAuditSummary.safeCount} an toàn
                </span>{' '}
                ·{' '}
                <span className="text-amber-600 dark:text-amber-400 font-bold">
                  {queueAuditSummary.risky.length} bài cần rà soát
                </span>
              </div>
            </div>

            {queueAuditSummary.risky.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {queueAuditSummary.risky.slice(0, 6).map(({ post, scan }) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => {
                      setSelectedPostIdForPolicy(String(post.id));
                      setPolicyInput(post.content);
                      showToast(`Đã mở bài "${post.title}" (${scan.score}/100) để sửa trực tiếp.`);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 hover:border-[#00552B] px-3 py-1.5 text-xs text-slate-900 dark:text-white transition"
                  >
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                      {scan.score}/100
                    </span>
                    <span className="max-w-[200px] truncate font-semibold">{post.title}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-xs text-emerald-700 dark:text-emerald-400">
                Toàn bộ bài chờ duyệt & đã lên lịch trong ROAR SocialFlow đều đạt chuẩn an toàn thuật toán (≥ 85/100).
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-7 space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Quét & Tự Sửa Từ Cấm TikTok, Facebook & Zalo OA
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Chọn bài từ Lịch đăng để sửa sạch và lưu đè thẳng vào bài gốc trong 1 chạm.
                    </p>
                  </div>
                  {posts.length > 0 && (
                    <select
                      value={selectedPostIdForPolicy}
                      onChange={(e) => {
                        const pid = e.target.value;
                        setSelectedPostIdForPolicy(pid);
                        const found = posts.find((p) => String(p.id) === pid);
                        if (found) setPolicyInput(found.content);
                      }}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-1.5 text-xs text-slate-800 dark:text-white max-w-[240px]"
                    >
                      <option value="">-- Nhập tự do hoặc chọn bài gốc --</option>
                      {posts.map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          [{p.platform}] {p.title.slice(0, 34)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <textarea
                  rows={7}
                  value={policyInput}
                  onChange={(e) => setPolicyInput(e.target.value)}
                  placeholder="Dán caption Facebook, kịch bản TikTok, hoặc tin nhắn Zalo OA vào đây để quét..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] p-3.5 text-sm leading-relaxed text-slate-900 dark:text-white"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={policyResult.violations.length === 0}
                    onClick={() => {
                      setPolicyInput(policyResult.autoFixedText);
                      showToast('Đã thay thế toàn bộ từ khóa nhạy cảm sang phiên bản an toàn!');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] disabled:opacity-40 text-white px-4 py-2.5 text-xs font-bold transition"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                    Tự Sửa Sạch Toàn Văn
                  </button>

                  {selectedPostIdForPolicy && (
                    <button
                      type="button"
                      disabled={savingPolicyPatch}
                      onClick={handleSaveCleanBackToPost}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 disabled:opacity-50 text-[#111111] px-4 py-2.5 text-xs font-bold transition"
                    >
                      {savingPolicyPatch ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      Lưu Cập Nhật Thẳng Bài Gốc
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => copyText(policyResult.autoFixedText || policyInput, 'nội dung đã làm sạch')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#0E1512] text-slate-800 dark:text-white px-4 py-2.5 text-xs font-bold transition"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Sao Chép
                  </button>

                  {!selectedPostIdForPolicy && (
                    <button
                      type="button"
                      onClick={() =>
                        onPushToScheduler({
                          platform: 'tiktok',
                          title: 'Bài đã duyệt Policy Guard ROAR',
                          content: policyResult.autoFixedText || policyInput,
                          hashtags: '#ROARCoffee #CaPheRangMoc',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] px-4 py-2.5 text-xs font-bold transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Đẩy Bản Sạch Vào Lịch
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="xl:col-span-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4">
                <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">Điểm An Toàn Thuật Toán</div>
                    <div className="mt-1 flex items-baseline gap-2.5">
                      <span
                        className={`text-3xl font-extrabold tabular-nums ${
                          policyResult.grade === 'safe'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : policyResult.grade === 'caution'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {policyResult.score}/100
                      </span>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        {policyResult.grade === 'safe'
                          ? 'Sẵn sàng đăng & chạy Ads'
                          : policyResult.grade === 'caution'
                          ? 'Cần chỉnh nhẹ'
                          : 'Nguy cơ bóp reach / từ chối Ads'}
                      </span>
                    </div>
                  </div>
                  {policyResult.grade === 'safe' ? (
                    <CheckCircle2 className="w-9 h-9 text-emerald-500 shrink-0" />
                  ) : policyResult.grade === 'caution' ? (
                    <AlertTriangle className="w-9 h-9 text-amber-500 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-9 h-9 text-rose-500 shrink-0" />
                  )}
                </div>

                {policyResult.violations.length === 0 ? (
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 text-xs text-emerald-800 dark:text-emerald-200">
                    Nội dung sạch hoàn toàn — không chứa điều hướng sàn ngoài, cam kết tuyệt đối, số điện thoại trần hay câu tương tác thô.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {policyResult.violations.map((v, i) => (
                      <div
                        key={`${v.word}-${i}`}
                        className={`rounded-xl border p-3 space-y-1 ${
                          v.severity === 'high'
                            ? 'border-rose-200 bg-rose-50/70 dark:border-rose-900/60 dark:bg-rose-950/30'
                            : 'border-amber-200 bg-amber-50/70 dark:border-amber-900/60 dark:bg-amber-950/30'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            “{v.word}”
                          </span>
                          <span
                            className={`text-[11px] font-bold ${
                              v.severity === 'high'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {v.platform} · {v.severity === 'high' ? 'Rủi ro cao' : 'Cảnh báo'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{v.reason}</p>
                        <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                          Gợi ý: {v.suggestion}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUBTAB 4: VIRAL HOOK VAULT & COMPETITOR SWIPE ==================== */}
      {subTab === 'hooks_swipes' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-[#0E1512] p-1 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setVaultSection('hooks')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition tabular-nums ${
                  vaultSection === 'hooks'
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Kho Câu Hook Viral ({viralHooks.length})
              </button>
              <button
                type="button"
                onClick={() => setVaultSection('swipes')}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition tabular-nums ${
                  vaultSection === 'swipes'
                    ? 'bg-[#00552B] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Hồ Sơ Đối Thủ & Phản Đòn ({swipes.length})
              </button>
            </div>
          </div>

          {vaultSection === 'hooks' ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-8 space-y-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 flex flex-wrap gap-2">
                  <input
                    value={hookQuery}
                    onChange={(e) => setHookQuery(e.target.value)}
                    placeholder="Tìm câu hook theo từ khóa (VD: B2B, phin, giá vốn, văn phòng)..."
                    className="flex-1 min-w-[200px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <select
                    value={hookCategoryFilter}
                    onChange={(e) => setHookCategoryFilter(e.target.value)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="all">Tất cả nhóm ngành</option>
                    <option value="F&B / Cà Phê">F&B / Cà Phê</option>
                    <option value="B2B Chủ Quán">B2B Chủ Quán</option>
                    <option value="Chốt Sale / Flash">Chốt Sale / Flash</option>
                    <option value="Giáo Dục Pha Chế">Giáo Dục Pha Chế</option>
                    <option value="Kể Chuyện / Lifestyle">Kể Chuyện / Lifestyle</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredHooks.map((hk) => (
                    <div
                      key={hk.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">{hk.category}</span>
                          <span className="tabular-nums">
                            {hk.bestPlatform} · {hk.avgWatchRetention}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Công thức: {hk.pattern}
                        </div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white leading-relaxed">
                          “{hk.example}”
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => sendHookToRemix(hk.example)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#00552B] text-white px-2.5 py-1.5 text-xs font-bold hover:bg-[#003D25]"
                        >
                          <Shuffle className="w-3 h-3 text-[#C6A667]" /> Remix 27
                        </button>
                        <button
                          type="button"
                          onClick={() => sendTextToVoiceAi(hk.example)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-[#0E1512] text-slate-800 dark:text-white px-2.5 py-1.5 text-xs font-bold hover:bg-slate-200"
                        >
                          <Mic className="w-3 h-3" /> Đọc AI
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(hk.example, 'câu Hook')}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-[#0E1512] text-slate-600 dark:text-slate-300"
                          title="Sao chép"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {hk.isCustom && (
                          <button
                            type="button"
                            onClick={() => {
                              setViralHooks(deleteCustomViralHook(hk.id));
                              showToast('Đã xóa Hook tùy chỉnh.');
                            }}
                            className="ml-auto p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="xl:col-span-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newHookForm.example.trim()) return;
                    const updated = saveCustomViralHook({
                      category: newHookForm.category,
                      pattern: newHookForm.pattern.trim() || 'Công thức nội bộ ROAR',
                      example: newHookForm.example.trim(),
                      bestPlatform: newHookForm.bestPlatform,
                      avgWatchRetention: 'Tùy chỉnh',
                    });
                    setViralHooks(updated);
                    setNewHookForm({ category: 'F&B / Cà Phê', pattern: '', example: '', bestPlatform: 'TikTok' });
                    showToast('Đã lưu Hook mới vào Kho Viral ROAR!');
                  }}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-3 sticky top-4"
                >
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <BookmarkPlus className="w-4 h-4 text-[#C6A667]" />
                    Lưu Câu Hook Mới Của Team
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Nhóm chủ đề
                    </label>
                    <select
                      value={newHookForm.category}
                      onChange={(e) => setNewHookForm((p) => ({ ...p, category: e.target.value as HookCategory }))}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="F&B / Cà Phê">F&B / Cà Phê</option>
                      <option value="B2B Chủ Quán">B2B Chủ Quán</option>
                      <option value="Chốt Sale / Flash">Chốt Sale / Flash</option>
                      <option value="Giáo Dục Pha Chế">Giáo Dục Pha Chế</option>
                      <option value="Kể Chuyện / Lifestyle">Kể Chuyện / Lifestyle</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Nền tảng tối ưu
                    </label>
                    <select
                      value={newHookForm.bestPlatform}
                      onChange={(e) =>
                        setNewHookForm((p) => ({
                          ...p,
                          bestPlatform: e.target.value as ViralHookItem['bestPlatform'],
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="TikTok">TikTok</option>
                      <option value="Reels">Instagram / FB Reels</option>
                      <option value="Facebook">Facebook Post</option>
                      <option value="Zalo OA">Zalo OA</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Công thức tâm lý
                    </label>
                    <input
                      value={newHookForm.pattern}
                      onChange={(e) => setNewHookForm((p) => ({ ...p, pattern: e.target.value }))}
                      placeholder="VD: Nỗi đau + Con số cụ thể"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Nội dung câu Hook 3 giây
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={newHookForm.example}
                      onChange={(e) => setNewHookForm((p) => ({ ...p, example: e.target.value }))}
                      placeholder="Nhập câu mở đầu ấn tượng..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] p-2.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white py-2.5 px-4 text-xs font-bold transition"
                  >
                    <Plus className="w-4 h-4 text-[#C6A667]" /> Lưu Vào Kho Hook
                  </button>
                </form>
              </div>
            </div>
          ) : (
            /* COMPETITOR SWIPE FILE */
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-8 space-y-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-3">
                  <input
                    value={swipeQuery}
                    onChange={(e) => setSwipeQuery(e.target.value)}
                    placeholder="Tìm kiếm đối thủ, chiến thuật hoặc góc phản đòn..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {(['all', 'Hook mạnh', 'Ưu đãi tốt', 'Góc quay đẹp', 'Caption chốt sale', 'Định giá B2B'] as const).map(
                      (tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setSwipeTagFilter(tag)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                            swipeTagFilter === tag
                              ? 'bg-[#00552B] text-white'
                              : 'bg-slate-100 dark:bg-[#0E1512] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {tag === 'all' ? 'Tất cả' : tag}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  {filteredSwipes.map((sw) => (
                    <div
                      key={sw.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">{sw.brandName}</span>
                          <span className="text-xs text-slate-500">
                            {sw.platform} · {sw.tag} · {sw.createdAt}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = swipes.filter((item) => item.id !== sw.id);
                            setSwipes(updated);
                            saveCompetitorSwipes(updated);
                            showToast('Đã xóa mẫu đối thủ khỏi Swipe File.');
                          }}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-200">
                        <strong>Điểm hay của họ:</strong> {sw.hookExcerpt}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <strong>Lý do hiệu quả:</strong> {sw.whyItWorks}
                      </p>
                      <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 p-3 text-xs text-emerald-900 dark:text-emerald-200">
                        <strong>Góc triển khai vượt trội của ROAR COFFEE®:</strong> {sw.roarCounterAngle}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onPushToScheduler({
                              platform:
                                sw.platform === 'Facebook'
                                  ? 'facebook_page'
                                  : sw.platform === 'Instagram'
                                  ? 'instagram'
                                  : 'tiktok',
                              title: `Ý tưởng phản đòn · ${sw.tag}`,
                              content: `${sw.roarCounterAngle}\n\n(Cảm hứng phân tích từ chiến dịch ${sw.brandName})`,
                              hashtags: '#ROARCoffee #CaPheRangMoc',
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white px-3 py-1.5 text-xs font-bold"
                        >
                          <Send className="w-3 h-3 text-[#C6A667]" /> Biến Thành Bài ROAR Trong Lịch Đăng
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="xl:col-span-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newSwipeForm.brandName.trim() || !newSwipeForm.roarCounterAngle.trim()) return;
                    const created: CompetitorSwipeItem = {
                      id: `sw-${Date.now()}`,
                      brandName: newSwipeForm.brandName.trim(),
                      platform: newSwipeForm.platform,
                      hookExcerpt: newSwipeForm.hookExcerpt.trim(),
                      whyItWorks: newSwipeForm.whyItWorks.trim(),
                      roarCounterAngle: newSwipeForm.roarCounterAngle.trim(),
                      tag: newSwipeForm.tag,
                      createdAt: new Date().toISOString().slice(0, 10),
                    };
                    const updated = [created, ...swipes];
                    setSwipes(updated);
                    saveCompetitorSwipes(updated);
                    setNewSwipeForm({
                      brandName: '',
                      platform: 'TikTok',
                      hookExcerpt: '',
                      whyItWorks: '',
                      roarCounterAngle: '',
                      tag: 'Hook mạnh',
                    });
                    showToast('Đã lưu mẫu phân tích đối thủ vào Swipe File!');
                  }}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-3 sticky top-4"
                >
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Ghi Chép Ý Tưởng Đối Thủ (Swipe File)
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Tên thương hiệu / Kênh tham khảo
                    </label>
                    <input
                      required
                      value={newSwipeForm.brandName}
                      onChange={(e) => setNewSwipeForm((p) => ({ ...p, brandName: e.target.value }))}
                      placeholder="VD: Xưởng rang X / Kênh TikTok Y"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Nền tảng
                      </label>
                      <select
                        value={newSwipeForm.platform}
                        onChange={(e) =>
                          setNewSwipeForm((p) => ({
                            ...p,
                            platform: e.target.value as CompetitorSwipeItem['platform'],
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="TikTok">TikTok</option>
                        <option value="Facebook">Facebook</option>
                        <option value="Instagram">Instagram</option>
                        <option value="YouTube">YouTube</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Phân loại
                      </label>
                      <select
                        value={newSwipeForm.tag}
                        onChange={(e) => setNewSwipeForm((p) => ({ ...p, tag: e.target.value as SwipeTag }))}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="Hook mạnh">Hook mạnh</option>
                        <option value="Ưu đãi tốt">Ưu đãi tốt</option>
                        <option value="Góc quay đẹp">Góc quay đẹp</option>
                        <option value="Caption chốt sale">Caption chốt sale</option>
                        <option value="Định giá B2B">Định giá B2B</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Họ làm gì hay?
                    </label>
                    <textarea
                      rows={2}
                      value={newSwipeForm.hookExcerpt}
                      onChange={(e) => setNewSwipeForm((p) => ({ ...p, hookExcerpt: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] p-2.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Lý do khách tương tác mạnh
                    </label>
                    <input
                      value={newSwipeForm.whyItWorks}
                      onChange={(e) => setNewSwipeForm((p) => ({ ...p, whyItWorks: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Cách ROAR làm hay hơn
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={newSwipeForm.roarCounterAngle}
                      onChange={(e) => setNewSwipeForm((p) => ({ ...p, roarCounterAngle: e.target.value }))}
                      placeholder="Góc triển khai riêng gắn với hạt rang mộc ROAR..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] p-2.5 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white py-2.5 px-4 text-xs font-bold transition"
                  >
                    <Plus className="w-4 h-4 text-[#C6A667]" /> Lưu Vào Swipe File
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
