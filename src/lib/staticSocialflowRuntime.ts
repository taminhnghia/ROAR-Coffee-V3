import {
  buildFallbackRoarSocialContent,
  buildSocialFlowOverviewCharts,
  createInitialSocialFlowSeed,
  evaluateSocialFlowSafetyScore,
  VALID_SOCIALFLOW_PLATFORMS,
  validatePublicHttpsUrlSyntax,
  type SocialFlowAiMode,
  type SocialFlowAutomation,
  type SocialFlowCampaign,
  type SocialFlowChannel,
  type SocialFlowInboxItem,
  type SocialFlowLog,
  type SocialFlowPlatform,
  type SocialFlowPost,
} from './socialflowShared';

import type { InboundWebhookPurpose, SocialFlowInboundWebhook, SocialFlowWebhookDelivery } from './socialflowWebhooks';

const STATIC_SOCIALFLOW_STORAGE_KEY = 'roar_static_socialflow_v1';

function generateBrowserHexToken(bytes = 20): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

interface StaticUtmEvent {
  id: number;
  event_type: 'visit' | 'order' | 'b2b_inquiry';
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  promo_code: string;
  revenue_vnd: number;
  created_at: string;
}

interface StaticSocialFlowStore {
  channels: SocialFlowChannel[];
  posts: SocialFlowPost[];
  inbox: SocialFlowInboxItem[];
  automations: SocialFlowAutomation[];
  campaigns: SocialFlowCampaign[];
  logs: SocialFlowLog[];
  webhooks: SocialFlowInboundWebhook[];
  webhookDeliveries: SocialFlowWebhookDelivery[];
  utmEvents: StaticUtmEvent[];
}

function createDefaultUtmEvents(): StaticUtmEvent[] {
  const now = new Date().toISOString();
  return [
    { id: 1, event_type: 'visit', utm_source: 'facebook_page', utm_medium: 'social', utm_campaign: 'robusta_honey_batch', promo_code: 'ROAR15', revenue_vnd: 0, created_at: now },
    { id: 2, event_type: 'order', utm_source: 'facebook_page', utm_medium: 'social', utm_campaign: 'robusta_honey_batch', promo_code: 'ROAR15', revenue_vnd: 1480000, created_at: now },
    { id: 3, event_type: 'b2b_inquiry', utm_source: 'facebook_page', utm_medium: 'social', utm_campaign: 'b2b_sample_kit', promo_code: 'B2BPRO', revenue_vnd: 4500000, created_at: now },
    { id: 4, event_type: 'order', utm_source: 'tiktok', utm_medium: 'social', utm_campaign: 'behind_roast_916', promo_code: 'ROAR15', revenue_vnd: 960000, created_at: now },
    { id: 5, event_type: 'order', utm_source: 'zalo_oa', utm_medium: 'social', utm_campaign: 'zalo_care_drip_d14', promo_code: 'ROAR15', revenue_vnd: 2250000, created_at: now },
    { id: 6, event_type: 'order', utm_source: 'instagram', utm_medium: 'social', utm_campaign: 'arabica_cau_dat_card', promo_code: 'CAUDAT10', revenue_vnd: 740000, created_at: now },
  ];
}

function createDefaultStaticWebhook(): SocialFlowInboundWebhook {
  return {
    id: 1,
    name: 'ROAR Lead & Inbox Webhook (Mặc định)',
    purpose: 'all_events',
    platform: 'facebook_page',
    token: generateBrowserHexToken(24),
    signing_secret: generateBrowserHexToken(24),
    require_signature: 0,
    enabled: 1,
    hits_count: 0,
    last_hit_at: null,
    created_at: new Date().toISOString(),
  };
}

function loadStaticSocialFlowStore(snap?: any): StaticSocialFlowStore {
  try {
    const raw = window.localStorage.getItem(STATIC_SOCIALFLOW_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StaticSocialFlowStore>;
      if (parsed && Array.isArray(parsed.channels) && Array.isArray(parsed.posts)) {
        const fallback = createInitialSocialFlowSeed();
        return {
          channels: parsed.channels,
          posts: parsed.posts,
          inbox: Array.isArray(parsed.inbox) ? parsed.inbox : fallback.inbox,
          automations: Array.isArray(parsed.automations) ? parsed.automations : fallback.automations,
          campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : fallback.campaigns,
          logs: Array.isArray(parsed.logs) ? parsed.logs : fallback.logs,
          webhooks:
            Array.isArray(parsed.webhooks) && parsed.webhooks.length > 0
              ? parsed.webhooks
              : [createDefaultStaticWebhook()],
          webhookDeliveries: Array.isArray(parsed.webhookDeliveries) ? parsed.webhookDeliveries : [],
          utmEvents:
            Array.isArray(parsed.utmEvents) && parsed.utmEvents.length > 0
              ? parsed.utmEvents
              : createDefaultUtmEvents(),
        };
      }
    }
  } catch {
    // ignore storage read error
  }

  const seed = createInitialSocialFlowSeed();
  const t = snap?.tables;
  const initial: StaticSocialFlowStore = {
    channels: Array.isArray(t?.socialflow_channels) && t.socialflow_channels.length > 0 ? t.socialflow_channels : seed.channels,
    posts: Array.isArray(t?.socialflow_posts) && t.socialflow_posts.length > 0 ? t.socialflow_posts : seed.posts,
    inbox: Array.isArray(t?.socialflow_inbox) && t.socialflow_inbox.length > 0 ? t.socialflow_inbox : seed.inbox,
    automations:
      Array.isArray(t?.socialflow_automations) && t.socialflow_automations.length > 0
        ? t.socialflow_automations
        : seed.automations,
    campaigns:
      Array.isArray(t?.socialflow_campaigns) && t.socialflow_campaigns.length > 0 ? t.socialflow_campaigns : seed.campaigns,
    logs: Array.isArray(t?.socialflow_logs) && t.socialflow_logs.length > 0 ? t.socialflow_logs : seed.logs,
    webhooks: [createDefaultStaticWebhook()],
    webhookDeliveries: [],
    utmEvents: createDefaultUtmEvents(),
  };
  saveStaticSocialFlowStore(initial);
  return initial;
}

function saveStaticSocialFlowStore(store: StaticSocialFlowStore): void {
  try {
    window.localStorage.setItem(STATIC_SOCIALFLOW_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota error
  }
}

function nextId(items: Array<{ id: number }>): number {
  return items.reduce((max, item) => Math.max(max, Number(item.id || 0)), 0) + 1;
}

function appendLog(
  store: StaticSocialFlowStore,
  action: string,
  entityType: string,
  entityId: string | number,
  actorEmail: string,
  summary: string,
  status: 'ok' | 'warning' | 'error' = 'ok'
) {
  store.logs.unshift({
    id: nextId(store.logs),
    action,
    entity_type: entityType,
    entity_id: String(entityId),
    actor_email: actorEmail,
    summary,
    status,
    created_at: new Date().toISOString(),
  });
  if (store.logs.length > 60) {
    store.logs = store.logs.slice(0, 60);
  }
}

export interface StaticSocialFlowContext {
  pathname: string;
  method: string;
  body: Record<string, any>;
  actorEmail: string;
  state: any;
  snap: any;
  writeState: (state: any) => void;
  jsonResponse: (data: unknown, status?: number) => Response;
  pushCloudInquiry?: (payload: any) => Promise<string | null>;
}

export async function handleStaticSocialFlowApi(ctx: StaticSocialFlowContext): Promise<Response> {
  const { pathname, method, body, actorEmail, state, snap, writeState, jsonResponse, pushCloudInquiry } = ctx;
  const store = loadStaticSocialFlowStore(snap);
  const nowIso = new Date().toISOString();

  // 1. GET /api/admin/socialflow/overview
  if (pathname === '/api/admin/socialflow/overview' && method === 'GET') {
    const summary = buildSocialFlowOverviewCharts(store.channels, store.posts, store.inbox);
    return jsonResponse({
      ...summary,
      channels: store.channels,
      posts: store.posts,
      inbox: store.inbox,
      automations: store.automations,
      campaigns: store.campaigns,
      logs: store.logs.slice(0, 40),
    });
  }

  // 2. POST /api/admin/socialflow/ai-generate
  if (pathname === '/api/admin/socialflow/ai-generate' && method === 'POST') {
    const mode = (['campaign', 'hooks', 'teleprompter'].includes(String(body.mode)) ? body.mode : 'campaign') as SocialFlowAiMode;
    let productName = String(body.productName || '').trim();
    let productPrice = String(body.productPrice || '').trim();
    if (!productName && body.productId && Array.isArray(snap?.tables?.products)) {
      const found = snap.tables.products.find((p: any) => Number(p.id) === Number(body.productId));
      if (found) {
        productName = found.name_vi || '';
        if (found.price_vnd) productPrice = `${Number(found.price_vnd).toLocaleString('vi-VN')}₫`;
      }
    }
    const result = buildFallbackRoarSocialContent({
      mode,
      topic: String(body.topic || '').trim(),
      objective: String(body.objective || 'Tăng nhận diện & chuyển đổi đơn hàng').trim(),
      productName,
      productPrice,
      promoCode: String(body.promoCode || '').trim().toUpperCase(),
      articleTitle: String(body.articleTitle || '').trim(),
    });
    appendLog(
      store,
      'AI_GENERATE',
      'ai_studio',
      mode,
      actorEmail,
      `Tạo nội dung AI (${mode} · Chế độ tĩnh ROAR Engine) cho "${body.topic || productName || 'ROAR'}".`
    );
    saveStaticSocialFlowStore(store);
    return jsonResponse(result);
  }

  // 3. POST /api/admin/socialflow/posts
  if (pathname === '/api/admin/socialflow/posts' && method === 'POST') {
    const title = String(body.title || '').trim().slice(0, 220);
    const content = String(body.content || '').trim().slice(0, 4000);
    if (!title || !content) {
      return jsonResponse({ error: 'Vui lòng nhập đầy đủ tiêu đề và nội dung bài đăng.' }, 400);
    }
    const channelId = body.channel_id ? Number(body.channel_id) : null;
    const channel = channelId ? store.channels.find((c) => c.id === channelId) : undefined;
    const platform = (VALID_SOCIALFLOW_PLATFORMS.has(String(body.platform || channel?.platform || ''))
      ? String(body.platform || channel?.platform)
      : 'facebook_page') as SocialFlowPlatform;
    const status = (['draft', 'pending_approval', 'scheduled', 'published'].includes(String(body.status))
      ? String(body.status)
      : 'pending_approval') as SocialFlowPost['status'];
    const safety = evaluateSocialFlowSafetyScore(content, title);

    const post: SocialFlowPost = {
      id: nextId(store.posts),
      channel_id: channel ? channel.id : null,
      platform,
      title,
      content,
      hashtags: String(body.hashtags || '').trim(),
      cta_text: String(body.cta_text || '').trim(),
      status,
      scheduled_at: body.scheduled_at ? String(body.scheduled_at).trim() : null,
      published_at: status === 'published' ? nowIso : null,
      product_id: body.product_id ? Number(body.product_id) : null,
      product_name: String(body.product_name || '').trim(),
      promo_code: String(body.promo_code || '').trim().toUpperCase(),
      article_slug: String(body.article_slug || '').trim(),
      safety_score: safety.score,
      safety_notes: safety.flags.join(' '),
      webhook_delivery_status: status === 'published' ? (channel?.webhook_url ? 'static_simulated_ok' : 'local_only') : 'pending',
      estimated_reach: channel ? Math.max(1800, Math.round(channel.daily_reach * 0.72)) : 4500,
      created_by: actorEmail,
      created_at: nowIso,
      updated_at: nowIso,
    };
    store.posts.unshift(post);
    appendLog(
      store,
      status === 'published' ? 'PUBLISH_POST' : 'CREATE_POST',
      'post',
      post.id,
      actorEmail,
      `${status === 'published' ? 'Xuất bản' : 'Tạo mới'} bài "${title}" (An toàn ${safety.score}/100).`
    );
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, post, safety }, 201);
  }

  // 4. PATCH / DELETE /api/admin/socialflow/posts/:id
  const postMatch = /^\/api\/admin\/socialflow\/posts\/(\d+)$/.exec(pathname);
  if (postMatch) {
    const id = Number(postMatch[1]);
    const idx = store.posts.findIndex((p) => p.id === id);
    if (idx === -1) return jsonResponse({ error: 'Không tìm thấy bài viết.' }, 404);

    if (method === 'DELETE') {
      const removed = store.posts[idx];
      store.posts.splice(idx, 1);
      appendLog(store, 'DELETE_POST', 'post', id, actorEmail, `Đã xóa bài viết "${removed.title}".`, 'warning');
      saveStaticSocialFlowStore(store);
      return jsonResponse({ ok: true, id });
    }

    if (method === 'PATCH') {
      const existing = store.posts[idx];
      const title = body.title !== undefined ? String(body.title).trim() : existing.title;
      const content = body.content !== undefined ? String(body.content).trim() : existing.content;
      const nextStatus = (['draft', 'pending_approval', 'scheduled', 'published'].includes(String(body.status))
        ? String(body.status)
        : existing.status) as SocialFlowPost['status'];
      const safety = evaluateSocialFlowSafetyScore(content, title);
      const transitioningToPublished = nextStatus === 'published' && existing.status !== 'published';

      let webhookDeliveryStatus = existing.webhook_delivery_status;
      let webhookResult: { ok: boolean; message: string } | null = null;
      if (transitioningToPublished) {
        const targetChannel =
          store.channels.find((c) => c.id === (body.channel_id !== undefined ? Number(body.channel_id) : existing.channel_id)) ||
          store.channels.find((c) => c.platform === (body.platform || existing.platform));
        if (targetChannel?.webhook_url) {
          const check = validatePublicHttpsUrlSyntax(targetChannel.webhook_url);
          webhookResult = check.ok
            ? { ok: true, message: 'Chế độ tĩnh: đã xác thực HTTPS Webhook & ghi nhận hàng đợi gửi.' }
            : { ok: false, message: check.error };
          webhookDeliveryStatus = check.ok ? 'queued_static_https' : `failed:${check.error}`;
          targetChannel.last_webhook_status = check.ok ? 'Hợp lệ (Static Mode)' : check.error;
          targetChannel.last_webhook_at = nowIso;
        } else {
          webhookDeliveryStatus = 'local_only';
        }
      }

      const updated: SocialFlowPost = {
        ...existing,
        channel_id: body.channel_id !== undefined ? (body.channel_id ? Number(body.channel_id) : null) : existing.channel_id,
        platform: (VALID_SOCIALFLOW_PLATFORMS.has(String(body.platform))
          ? String(body.platform)
          : existing.platform) as SocialFlowPlatform,
        title,
        content,
        hashtags: body.hashtags !== undefined ? String(body.hashtags).trim() : existing.hashtags,
        cta_text: body.cta_text !== undefined ? String(body.cta_text).trim() : existing.cta_text,
        status: nextStatus,
        scheduled_at: body.scheduled_at !== undefined ? (body.scheduled_at ? String(body.scheduled_at) : null) : existing.scheduled_at,
        published_at: transitioningToPublished ? nowIso : existing.published_at,
        product_name: body.product_name !== undefined ? String(body.product_name).trim() : existing.product_name,
        promo_code: body.promo_code !== undefined ? String(body.promo_code).trim().toUpperCase() : existing.promo_code,
        safety_score: safety.score,
        safety_notes: safety.flags.join(' '),
        webhook_delivery_status: webhookDeliveryStatus,
        updated_at: nowIso,
      };
      store.posts[idx] = updated;
      appendLog(
        store,
        transitioningToPublished ? 'PUBLISH_POST' : 'UPDATE_POST',
        'post',
        id,
        actorEmail,
        `${transitioningToPublished ? 'Xuất bản' : 'Cập nhật'} bài "${title}" → ${nextStatus} (An toàn ${safety.score}/100).`
      );
      saveStaticSocialFlowStore(store);
      return jsonResponse({ ok: true, post: updated, safety, webhookResult });
    }
  }

  // 5. POST /api/admin/socialflow/channels
  if (pathname === '/api/admin/socialflow/channels' && method === 'POST') {
    const name = String(body.name || '').trim().slice(0, 140);
    const platformRaw = String(body.platform || 'facebook_page').trim();
    if (!name) return jsonResponse({ error: 'Vui lòng nhập tên kênh.' }, 400);
    if (!VALID_SOCIALFLOW_PLATFORMS.has(platformRaw)) return jsonResponse({ error: 'Nền tảng kênh không hợp lệ.' }, 400);

    const webhookUrl = String(body.webhook_url || '').trim();
    if (webhookUrl) {
      const check = validatePublicHttpsUrlSyntax(webhookUrl);
      if (!check.ok) return jsonResponse({ error: check.error }, 400);
    }

    const channel: SocialFlowChannel = {
      id: nextId(store.channels),
      name,
      platform: platformRaw as SocialFlowPlatform,
      handle: String(body.handle || '').trim(),
      followers: Math.max(0, Math.round(Number(body.followers || 0))),
      daily_reach: Math.max(0, Math.round(Number(body.daily_reach || 0))),
      engagement_rate: Math.max(0, Math.min(100, Number(body.engagement_rate ?? 4.5))),
      status: (['active', 'warmup', 'paused'].includes(String(body.status)) ? String(body.status) : 'active') as SocialFlowChannel['status'],
      cross_share: body.cross_share === false || body.cross_share === 0 ? 0 : 1,
      auto_seeding: body.auto_seeding === true || body.auto_seeding === 1 ? 1 : 0,
      webhook_url: webhookUrl,
      last_webhook_status: webhookUrl ? 'Đã lưu · Chưa ping' : 'Chưa cấu hình',
      last_webhook_at: null,
      created_at: nowIso,
      updated_at: nowIso,
    };
    store.channels.push(channel);
    appendLog(store, 'CREATE_CHANNEL', 'channel', channel.id, actorEmail, `Thêm kênh mới "${name}" (${platformRaw}).`);
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, channel }, 201);
  }

  // 6. POST /api/admin/socialflow/channels/:id/test-webhook
  const testWebhookMatch = /^\/api\/admin\/socialflow\/channels\/(\d+)\/test-webhook$/.exec(pathname);
  if (testWebhookMatch && method === 'POST') {
    const id = Number(testWebhookMatch[1]);
    const ch = store.channels.find((c) => c.id === id);
    if (!ch) return jsonResponse({ error: 'Không tìm thấy kênh kết nối.' }, 404);

    const candidateUrl = String(body.webhook_url ?? ch.webhook_url ?? '').trim();
    const check = validatePublicHttpsUrlSyntax(candidateUrl);
    if (!check.ok) return jsonResponse({ error: check.error }, 400);

    ch.webhook_url = check.normalizedUrl;
    ch.last_webhook_status = 'Hợp lệ · HTTPS công khai (Static Mode)';
    ch.last_webhook_at = nowIso;
    ch.updated_at = nowIso;
    appendLog(store, 'TEST_WEBHOOK', 'channel', id, actorEmail, `Xác thực HTTPS Webhook cho kênh "${ch.name}" thành công (Chế độ tĩnh).`);
    saveStaticSocialFlowStore(store);
    return jsonResponse({
      ok: true,
      message: 'URL HTTPS Webhook công khai hợp lệ (Chế độ triển khai tĩnh lưu sẵn trên trình duyệt).',
      channel: ch,
    });
  }

  // 7. PATCH / DELETE /api/admin/socialflow/channels/:id
  const channelMatch = /^\/api\/admin\/socialflow\/channels\/(\d+)$/.exec(pathname);
  if (channelMatch) {
    const id = Number(channelMatch[1]);
    const idx = store.channels.findIndex((c) => c.id === id);
    if (idx === -1) return jsonResponse({ error: 'Không tìm thấy kênh kết nối.' }, 404);

    if (method === 'DELETE') {
      const removed = store.channels[idx];
      store.channels.splice(idx, 1);
      store.posts = store.posts.map((p) => (p.channel_id === id ? { ...p, channel_id: null } : p));
      store.inbox = store.inbox.map((m) => (m.channel_id === id ? { ...m, channel_id: null } : m));
      appendLog(store, 'DELETE_CHANNEL', 'channel', id, actorEmail, `Đã xóa kênh "${removed.name}".`, 'warning');
      saveStaticSocialFlowStore(store);
      return jsonResponse({ ok: true, id });
    }

    if (method === 'PATCH') {
      const existing = store.channels[idx];
      const name = body.name !== undefined ? String(body.name).trim() : existing.name;
      if (!name) return jsonResponse({ error: 'Tên kênh không được để trống.' }, 400);

      const platformRaw = body.platform !== undefined ? String(body.platform).trim() : existing.platform;
      if (!VALID_SOCIALFLOW_PLATFORMS.has(platformRaw)) return jsonResponse({ error: 'Nền tảng kênh không hợp lệ.' }, 400);

      const webhookUrl = body.webhook_url !== undefined ? String(body.webhook_url).trim() : existing.webhook_url;
      if (webhookUrl) {
        const check = validatePublicHttpsUrlSyntax(webhookUrl);
        if (!check.ok) return jsonResponse({ error: check.error }, 400);
      }

      const updated: SocialFlowChannel = {
        ...existing,
        name,
        platform: platformRaw as SocialFlowPlatform,
        handle: body.handle !== undefined ? String(body.handle).trim() : existing.handle,
        followers: body.followers !== undefined ? Math.max(0, Math.round(Number(body.followers || 0))) : existing.followers,
        daily_reach: body.daily_reach !== undefined ? Math.max(0, Math.round(Number(body.daily_reach || 0))) : existing.daily_reach,
        engagement_rate:
          body.engagement_rate !== undefined
            ? Math.max(0, Math.min(100, Number(body.engagement_rate || 0)))
            : existing.engagement_rate,
        status: (['active', 'warmup', 'paused'].includes(String(body.status))
          ? String(body.status)
          : existing.status) as SocialFlowChannel['status'],
        cross_share:
          body.cross_share !== undefined ? (body.cross_share === true || Number(body.cross_share) === 1 ? 1 : 0) : existing.cross_share,
        auto_seeding:
          body.auto_seeding !== undefined ? (body.auto_seeding === true || Number(body.auto_seeding) === 1 ? 1 : 0) : existing.auto_seeding,
        webhook_url: webhookUrl,
        last_webhook_status:
          body.webhook_url !== undefined
            ? webhookUrl
              ? 'Đã cập nhật · Chưa ping'
              : 'Chưa cấu hình'
            : existing.last_webhook_status,
        updated_at: nowIso,
      };
      store.channels[idx] = updated;
      appendLog(store, 'UPDATE_CHANNEL', 'channel', id, actorEmail, `Cập nhật kênh "${updated.name}" (${updated.status}).`);
      saveStaticSocialFlowStore(store);
      return jsonResponse({ ok: true, channel: updated });
    }
  }

  // 8. POST /api/admin/socialflow/inbox/:id/convert-lead
  const convertMatch = /^\/api\/admin\/socialflow\/inbox\/(\d+)\/convert-lead$/.exec(pathname);
  if (convertMatch && method === 'POST') {
    const id = Number(convertMatch[1]);
    const item = store.inbox.find((m) => m.id === id);
    if (!item) return jsonResponse({ error: 'Không tìm thấy tin nhắn để chuyển Lead B2B.' }, 404);
    if (item.converted_inquiry_id) {
      return jsonResponse({ ok: true, alreadyConverted: true, inquiryId: item.converted_inquiry_id, item });
    }

    const guessedType = item.intent_tag.toLowerCase().includes('quà')
      ? 'corporate_gifting'
      : item.intent_tag.toLowerCase().includes('oem')
        ? 'oem_private_label'
        : 'wholesale_partner';

    const inquiryId = Date.now();
    const newInquiry: any = {
      id: inquiryId,
      inquiry_type: String(body.inquiry_type || guessedType),
      company_name: String(body.company_name || item.company_name || `Lead từ ${item.platform}`),
      contact_name: String(body.contact_name || item.sender_name),
      email: String(body.email || item.sender_email || 'sociallead@roarcoffee.vn').toLowerCase(),
      phone: String(body.phone || item.sender_phone || 'Chưa cập nhật'),
      country: 'Vietnam',
      business_type: 'SocialFlow Hot Lead',
      product_sku: '',
      packaging_option: '',
      estimated_volume: String(body.estimated_volume || item.intent_tag || 'Cần tư vấn'),
      message: `[Chuyển từ SocialFlow · ${item.platform} · ${item.sender_handle}] ${item.message}`,
      status: 'new',
      admin_notes: `Lead score: ${item.lead_score}/100 · Chuyển từ SocialFlow Hub`,
      quoted_price: '',
      created_at: nowIso.slice(0, 19).replace('T', ' '),
    };

    if (Array.isArray(state.b2bInquiries)) {
      state.b2bInquiries.unshift(newInquiry);
      writeState(state);
    }
    if (pushCloudInquiry) {
      try {
        const cloudId = await pushCloudInquiry({
          inquiryType: newInquiry.inquiry_type,
          companyName: newInquiry.company_name,
          contactName: newInquiry.contact_name,
          email: newInquiry.email,
          phone: newInquiry.phone,
          country: newInquiry.country,
          businessType: newInquiry.business_type,
          productSku: '',
          estimatedVolume: newInquiry.estimated_volume,
          message: newInquiry.message,
        });
        if (cloudId) {
          newInquiry._cloudId = cloudId;
          writeState(state);
        }
      } catch {
        // ignore cloud sync error in static mode
      }
    }

    item.status = 'converted';
    item.converted_inquiry_id = inquiryId;
    appendLog(
      store,
      'CONVERT_B2B_LEAD',
      'b2b_inquiry',
      inquiryId,
      actorEmail,
      `Chuyển Hot Lead "${item.sender_name}" (${newInquiry.company_name}) thành Yêu cầu B2B #${inquiryId}.`
    );
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, inquiryId, item }, 201);
  }

  // 9. PATCH /api/admin/socialflow/inbox/:id
  const inboxMatch = /^\/api\/admin\/socialflow\/inbox\/(\d+)$/.exec(pathname);
  if (inboxMatch && method === 'PATCH') {
    const id = Number(inboxMatch[1]);
    const item = store.inbox.find((m) => m.id === id);
    if (!item) return jsonResponse({ error: 'Không tìm thấy tin nhắn hộp thư.' }, 404);
    if (body.reply_text !== undefined) {
      item.reply_text = String(body.reply_text).trim();
      if (item.reply_text) item.replied_at = nowIso;
    }
    if (body.status && ['unread', 'replied', 'converted', 'archived'].includes(String(body.status))) {
      item.status = body.status;
    } else if (body.reply_text) {
      item.status = 'replied';
    }
    appendLog(store, 'REPLY_INBOX', 'inbox', id, actorEmail, `Cập nhật phản hồi tin nhắn từ "${item.sender_name}".`);
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, item });
  }

  // 10. POST /api/admin/socialflow/automations/:id/run
  const autoRunMatch = /^\/api\/admin\/socialflow\/automations\/(\d+)\/run$/.exec(pathname);
  if (autoRunMatch && method === 'POST') {
    const id = Number(autoRunMatch[1]);
    const rule = store.automations.find((a) => a.id === id);
    if (!rule) return jsonResponse({ error: 'Không tìm thấy kịch bản tự động hóa.' }, 404);
    rule.run_count = Number(rule.run_count || 0) + 1;
    rule.last_run_at = nowIso;
    rule.updated_at = nowIso;
    const activeChannels = store.channels.filter((c) => c.status === 'active').length;
    const hotLeads = store.inbox.filter((m) => Number(m.is_hot_lead) === 1).length;
    const summary = `Chạy thử "${rule.name}" thành công · Quét ${activeChannels} kênh hoạt động & ${hotLeads} Hot Lead.`;
    appendLog(store, 'RUN_AUTOMATION', 'automation', id, actorEmail, summary);
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, summary, automation: rule });
  }

  // 11. PATCH /api/admin/socialflow/automations/:id
  const autoMatch = /^\/api\/admin\/socialflow\/automations\/(\d+)$/.exec(pathname);
  if (autoMatch && method === 'PATCH') {
    const id = Number(autoMatch[1]);
    const rule = store.automations.find((a) => a.id === id);
    if (!rule) return jsonResponse({ error: 'Không tìm thấy kịch bản tự động hóa.' }, 404);
    rule.enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : rule.enabled ? 0 : 1;
    rule.updated_at = nowIso;
    appendLog(store, 'TOGGLE_AUTOMATION', 'automation', id, actorEmail, `${rule.enabled ? 'Bật' : 'Tắt'} kịch bản "${rule.name}".`);
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, automation: rule });
  }

  // 12. POST /api/admin/socialflow/campaigns/:id/activate
  const campMatch = /^\/api\/admin\/socialflow\/campaigns\/(\d+)\/activate$/.exec(pathname);
  if (campMatch && method === 'POST') {
    const id = Number(campMatch[1]);
    const cp = store.campaigns.find((c) => c.id === id);
    if (!cp) return jsonResponse({ error: 'Không tìm thấy chiến dịch mùa vụ.' }, 404);

    const platforms = String(cp.recommended_platforms || 'facebook_page')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => VALID_SOCIALFLOW_PLATFORMS.has(s));
    const primaryPlatform = (platforms[0] || 'facebook_page') as SocialFlowPlatform;
    const channel = store.channels.find((c) => c.platform === primaryPlatform);
    const safety = evaluateSocialFlowSafetyScore(cp.suggested_copy || cp.description, cp.name);
    const nextDayIso = `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T09:00`;

    const post: SocialFlowPost = {
      id: nextId(store.posts),
      channel_id: channel ? channel.id : null,
      platform: primaryPlatform,
      title: `[Chiến dịch] ${cp.name}`,
      content: cp.suggested_copy || cp.description,
      hashtags: `#ROARCoffee #${cp.linked_promo_code || 'ROAR15'} #${cp.code}`,
      cta_text: `Nhận ưu đãi ${cp.linked_promo_code || 'ROAR15'} ngay`,
      status: 'pending_approval',
      scheduled_at: nextDayIso,
      published_at: null,
      product_id: null,
      product_name: cp.linked_product_name || '',
      promo_code: cp.linked_promo_code || '',
      article_slug: '',
      safety_score: safety.score,
      safety_notes: safety.flags.join(' '),
      webhook_delivery_status: 'pending',
      estimated_reach: channel ? Math.max(4000, Math.round(channel.daily_reach * 0.85)) : 8000,
      created_by: actorEmail,
      created_at: nowIso,
      updated_at: nowIso,
    };

    store.posts.unshift(post);
    cp.status = 'active';
    cp.activations_count = Number(cp.activations_count || 0) + 1;
    cp.last_activated_at = nowIso;
    appendLog(
      store,
      'ACTIVATE_CAMPAIGN',
      'campaign',
      id,
      actorEmail,
      `Kích hoạt chiến dịch "${cp.name}" và tạo bài chờ duyệt #${post.id}.`
    );
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, campaign: cp, post }, 201);
  }

  // 13. POST /api/admin/socialflow/leads/push-b2b
  if (pathname === '/api/admin/socialflow/leads/push-b2b' && method === 'POST') {
    const contactName = String(body.contact_name || body.fullName || '').trim();
    const companyName = String(body.company_name || body.companyName || '').trim();
    const message = String(body.message || body.interest || '').trim();
    if (!contactName || !message) {
      return jsonResponse({ error: 'Thiếu tên liên hệ hoặc nhu cầu khách hàng.' }, 400);
    }
    const segment = String(body.segment || '');
    const defaultType =
      segment === 'gift_b2b' ? 'corporate_gifting' : segment === 'office_corp' ? 'horeca' : 'wholesale_partner';
    const inquiryId = Date.now();
    const score = Math.max(0, Math.min(100, Number(body.score || 85)));
    const newInquiry: any = {
      id: inquiryId,
      inquiry_type: String(body.inquiry_type || defaultType),
      company_name: companyName || contactName,
      contact_name: contactName,
      email: String(body.email || 'leadhunter@roarcoffee.vn').toLowerCase(),
      phone: String(body.phone || 'Chưa cập nhật'),
      country: String(body.city || 'Vietnam'),
      business_type: 'SocialFlow Lead Hunter',
      product_sku: '',
      packaging_option: '',
      estimated_volume: String(body.sourceGroup || 'Lead Hunter B2B'),
      message: `[Lead Hunter · ${String(body.sourceGroup || 'SocialFlow')}] ${message}`,
      status: 'new',
      admin_notes: `[KANBAN:new_lead] Lead score: ${score}/100 · Đẩy từ SocialFlow Lead Hunter`,
      quoted_price: '',
      created_at: nowIso.slice(0, 19).replace('T', ' '),
    };
    if (Array.isArray(state.b2bInquiries)) {
      state.b2bInquiries.unshift(newInquiry);
      writeState(state);
    }
    if (pushCloudInquiry) {
      try {
        const cloudId = await pushCloudInquiry({
          inquiryType: newInquiry.inquiry_type,
          companyName: newInquiry.company_name,
          contactName: newInquiry.contact_name,
          email: newInquiry.email,
          phone: newInquiry.phone,
          country: newInquiry.country,
          businessType: newInquiry.business_type,
          productSku: '',
          estimatedVolume: newInquiry.estimated_volume,
          message: newInquiry.message,
        });
        if (cloudId) {
          newInquiry._cloudId = cloudId;
          writeState(state);
        }
      } catch {
        // ignore static cloud push error
      }
    }
    appendLog(
      store,
      'LEAD_HUNTER_PUSH_B2B',
      'b2b_inquiry',
      inquiryId,
      actorEmail,
      `Đẩy Lead Hunter "${contactName}" (${score}đ) vào B2B ROAR #${inquiryId}.`
    );
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, inquiryId }, 201);
  }

  // 14. POST /api/admin/socialflow/playbook/launch
  if (pathname === '/api/admin/socialflow/playbook/launch' && method === 'POST') {
    const playbookTitle = String(body.title || 'Phễu Full-Funnel ROAR COFFEE®').trim();
    const productName = String(body.productName || 'ROAR Robusta Honey Buôn Ma Thuột').trim();
    const promoCode = String(body.promoCode || 'ROAR15').trim().toUpperCase();
    const goal = String(body.goal || 'Tăng đơn bán lẻ & Lead chủ quán B2B').trim();
    const generated = buildFallbackRoarSocialContent({
      mode: 'campaign',
      topic: playbookTitle,
      objective: goal,
      productName,
      promoCode,
    });
    const batch = (generated.campaignPosts || []).slice(0, 3);
    const createdIds: number[] = [];
    batch.forEach((item, idx) => {
      const ch = store.channels.find((c) => c.platform === item.platform);
      const dayIso = new Date(Date.now() + (idx + 1) * 86400000).toISOString().slice(0, 10);
      const safety = evaluateSocialFlowSafetyScore(item.content, item.title);
      const post: SocialFlowPost = {
        id: nextId(store.posts),
        channel_id: ch ? ch.id : null,
        platform: item.platform,
        title: `[Phễu ngày ${idx + 1}] ${item.title}`,
        content: item.content,
        hashtags: item.hashtags,
        cta_text: item.cta,
        status: 'scheduled',
        scheduled_at: `${dayIso}T09:00`,
        published_at: null,
        product_id: null,
        product_name: productName,
        promo_code: promoCode,
        article_slug: '',
        safety_score: safety.score,
        safety_notes: safety.flags.join(' '),
        webhook_delivery_status: 'pending',
        estimated_reach: ch ? Math.max(3000, Math.round(ch.daily_reach * 0.78)) : 6000,
        created_by: actorEmail,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.posts.unshift(post);
      createdIds.push(post.id);
    });
    appendLog(
      store,
      'LAUNCH_PLAYBOOK',
      'playbook',
      createdIds.join(','),
      actorEmail,
      `Kích hoạt 1-Click Playbook "${playbookTitle}" → lên lịch ${createdIds.length} bài đa kênh.`
    );
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, createdCount: createdIds.length, postIds: createdIds }, 201);
  }

  // 15. GET /api/admin/socialflow/webhooks
  if (pathname === '/api/admin/socialflow/webhooks' && method === 'GET') {
    const nowMs = Date.now();
    const dueScheduledCount = store.posts.filter((p) => {
      if (p.status !== 'scheduled' || !p.scheduled_at) return false;
      const t = new Date(p.scheduled_at).getTime();
      return !Number.isNaN(t) && t <= nowMs;
    }).length;
    return jsonResponse({
      webhooks: store.webhooks,
      deliveries: store.webhookDeliveries.slice(0, 30),
      autoSchedulerActive: true,
      dueScheduledCount,
    });
  }

  // 16. POST /api/admin/socialflow/webhooks
  if (pathname === '/api/admin/socialflow/webhooks' && method === 'POST') {
    const name = String(body.name || '').trim().slice(0, 120);
    if (!name) return jsonResponse({ error: 'Vui lòng nhập tên Webhook.' }, 400);
    const purpose = (['inbox_lead', 'auto_post_draft', 'all_events'].includes(String(body.purpose))
      ? String(body.purpose)
      : 'inbox_lead') as InboundWebhookPurpose;
    const platform = (VALID_SOCIALFLOW_PLATFORMS.has(String(body.platform || ''))
      ? String(body.platform)
      : 'facebook_page') as SocialFlowPlatform;
    const webhook: SocialFlowInboundWebhook = {
      id: nextId(store.webhooks),
      name,
      purpose,
      platform,
      token: generateBrowserHexToken(24),
      signing_secret: generateBrowserHexToken(24),
      require_signature: body.require_signature ? 1 : 0,
      enabled: 1,
      hits_count: 0,
      last_hit_at: null,
      created_at: nowIso,
    };
    store.webhooks.unshift(webhook);
    appendLog(store, 'CREATE_WEBHOOK', 'webhook', webhook.id, actorEmail, `Tạo ROAR Webhook "${name}" (${purpose}).`);
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, webhook }, 201);
  }

  // 17. PATCH / DELETE /api/admin/socialflow/webhooks/:id
  const whMatch = pathname.match(/^\/api\/admin\/socialflow\/webhooks\/(\d+)$/);
  if (whMatch) {
    const id = Number(whMatch[1]);
    const idx = store.webhooks.findIndex((w) => w.id === id);
    if (idx < 0) return jsonResponse({ error: 'Không tìm thấy Webhook.' }, 404);
    if (method === 'PATCH') {
      const existing = store.webhooks[idx];
      const updated: SocialFlowInboundWebhook = {
        ...existing,
        enabled: body.enabled !== undefined ? (body.enabled ? 1 : 0) : existing.enabled,
        require_signature:
          body.require_signature !== undefined ? (body.require_signature ? 1 : 0) : existing.require_signature,
        signing_secret: body.rotateSecret ? generateBrowserHexToken(24) : existing.signing_secret,
      };
      store.webhooks[idx] = updated;
      saveStaticSocialFlowStore(store);
      return jsonResponse({ ok: true, webhook: updated });
    }
    if (method === 'DELETE') {
      const [removed] = store.webhooks.splice(idx, 1);
      appendLog(store, 'DELETE_WEBHOOK', 'webhook', id, actorEmail, `Đã thu hồi ROAR Webhook "${removed.name}".`);
      saveStaticSocialFlowStore(store);
      return jsonResponse({ ok: true, deletedId: id });
    }
  }

  // 18. POST /api/admin/socialflow/webhooks/:id/simulate
  const whSimMatch = pathname.match(/^\/api\/admin\/socialflow\/webhooks\/(\d+)\/simulate$/);
  if (whSimMatch && method === 'POST') {
    const id = Number(whSimMatch[1]);
    const hook = store.webhooks.find((w) => w.id === id);
    if (!hook) return jsonResponse({ error: 'Không tìm thấy Webhook.' }, 404);
    hook.hits_count += 1;
    hook.last_hit_at = nowIso;
    const mode = String(body.event || (hook.purpose === 'auto_post_draft' ? 'post' : 'lead'));

    if (mode === 'post') {
      const post: SocialFlowPost = {
        id: nextId(store.posts),
        channel_id: store.channels.find((c) => c.platform === hook.platform)?.id || null,
        platform: hook.platform,
        title: '[Webhook Auto] Mẻ rang Robusta Honey Buôn Ma Thuột vừa xuất xưởng',
        content:
          'Hương cacao đắng nhẹ kết hợp hậu vị ngọt mật ong đặc trưng. Dành riêng cho quán pha máy cần crema dày và ổn định mỗi sáng.',
        hashtags: '#ROARCoffee #RobustaHoney #CaPhePhaMay #SocialFlow',
        cta_text: 'Đặt ngay tại ROAR COFFEE®',
        status: 'pending_approval',
        scheduled_at: `${new Date(Date.now() + 86400000).toISOString().slice(0, 10)}T09:00`,
        published_at: null,
        product_id: null,
        product_name: 'ROAR Robusta Honey Buôn Ma Thuột',
        promo_code: 'ROAR15',
        article_slug: '',
        safety_score: 96,
        safety_notes: '',
        webhook_delivery_status: 'inbound_received',
        estimated_reach: 5200,
        created_by: `webhook:${hook.name}`,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.posts.unshift(post);
      const summary = `Webhook "${hook.name}" đã tạo bài chờ duyệt #${post.id}: "${post.title}".`;
      store.webhookDeliveries.unshift({
        id: nextId(store.webhookDeliveries),
        direction: 'inbound',
        webhook_id: hook.id,
        channel_id: null,
        event_type: 'post.draft_created',
        target_label: hook.name,
        status_code: 201,
        ok: 1,
        summary,
        payload_preview: JSON.stringify({ event: 'post', title: post.title, promo_code: 'ROAR15' }),
        created_at: nowIso,
      });
      appendLog(store, 'WEBHOOK_INBOUND_POST', 'post', post.id, actorEmail, summary);
      saveStaticSocialFlowStore(store);
      return jsonResponse({ ok: true, action: 'post_created', entityId: post.id, summary }, 201);
    }

    const inboxItem: SocialFlowInboxItem = {
      id: nextId(store.inbox),
      channel_id: null,
      platform: hook.platform,
      sender_name: 'Anh Minh Quân — Quán Cà Phê Đồi Thông',
      sender_handle: 'admin_test_fire',
      sender_phone: '0918456789',
      sender_email: '',
      company_name: 'Đồi Thông Espresso Bar',
      message: 'Chào ROAR, quán mình ở Đà Lạt đang dùng ~50kg/tháng, cho xin bảng giá sỉ và mẫu thử 250g nhé!',
      intent_tag: 'Hot Lead B2B (Webhook)',
      is_hot_lead: 1,
      lead_score: 92,
      status: 'unread',
      reply_text: '',
      replied_at: null,
      converted_inquiry_id: null,
      created_at: nowIso,
    };
    store.inbox.unshift(inboxItem);
    const summary = `Webhook "${hook.name}" nhận Hot Lead từ "${inboxItem.sender_name}" (${inboxItem.sender_phone}) → Hộp thư #${inboxItem.id}.`;
    store.webhookDeliveries.unshift({
      id: nextId(store.webhookDeliveries),
      direction: 'inbound',
      webhook_id: hook.id,
      channel_id: null,
      event_type: 'lead.hot_received',
      target_label: hook.name,
      status_code: 201,
      ok: 1,
      summary,
      payload_preview: JSON.stringify({ event: 'lead', sender_name: inboxItem.sender_name, phone: inboxItem.sender_phone }),
      created_at: nowIso,
    });
    appendLog(store, 'WEBHOOK_INBOUND_LEAD', 'inbox', inboxItem.id, actorEmail, summary);
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, action: 'inbox_created', entityId: inboxItem.id, summary }, 201);
  }

  // 19. POST /api/admin/socialflow/scheduler/run-due
  if (pathname === '/api/admin/socialflow/scheduler/run-due' && method === 'POST') {
    const nowMs = Date.now();
    const publishedIds: number[] = [];
    for (const post of store.posts) {
      if (post.status !== 'scheduled' || !post.scheduled_at) continue;
      const t = new Date(post.scheduled_at).getTime();
      if (Number.isNaN(t) || t > nowMs) continue;
      post.status = 'published';
      post.published_at = nowIso;
      post.webhook_delivery_status = 'static_auto_published';
      post.updated_at = nowIso;
      publishedIds.push(post.id);
      appendLog(store, 'AUTO_PUBLISH_CRON', 'post', post.id, actorEmail, `Tự động xuất bản bài đến giờ "${post.title}".`);
    }
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, publishedCount: publishedIds.length, postIds: publishedIds });
  }

  // 20. GET /api/admin/socialflow/direct-connectors
  if (pathname === '/api/admin/socialflow/direct-connectors' && method === 'GET') {
    return jsonResponse({
      journalSyncReady: true,
      oneClickCopyReady: true,
      facebookPageDirect: false,
      telegramDirect: false,
    });
  }

  // 21. POST /api/admin/socialflow/posts/:id/sync-journal
  const syncJournalMatch = pathname.match(/^\/api\/admin\/socialflow\/posts\/(\d+)\/sync-journal$/);
  if (syncJournalMatch && method === 'POST') {
    const id = Number(syncJournalMatch[1]);
    const post = store.posts.find((p) => p.id === id);
    if (!post) return jsonResponse({ error: 'Không tìm thấy bài viết SocialFlow.' }, 404);
    const slug =
      post.article_slug && post.article_slug.trim()
        ? post.article_slug.trim()
        : `sf-roar-post-${post.id}`;
    post.article_slug = slug;
    post.status = 'published';
    post.published_at = post.published_at || nowIso;
    post.webhook_delivery_status = 'synced_roar_journal';
    post.updated_at = nowIso;

    if (state && Array.isArray(state.articles)) {
      const exists = state.articles.find((a: any) => a.slug === slug);
      const excerpt = post.content.replace(/\s+/g, ' ').trim().slice(0, 180);
      if (!exists) {
        state.articles.unshift({
          id: nextId(state.articles),
          slug,
          category: 'ROAR Story',
          title_vi: post.title,
          title_en: post.title,
          excerpt_vi: excerpt,
          excerpt_en: excerpt,
          content_vi: `${post.content}\n\n${post.hashtags || ''}`,
          content_en: `${post.content}\n\n${post.hashtags || ''}`,
          author: 'ROAR Editorial · SocialFlow',
          read_minutes: 3,
          image_key: 'hero_roast',
          published: 1,
          published_at: nowIso,
        });
        writeState(state);
      }
    }

    appendLog(
      store,
      'SYNC_ROAR_JOURNAL',
      'post',
      post.id,
      actorEmail,
      `Đã đăng trực tiếp bài "${post.title}" lên Blog ROAR Journal (/journal/${slug}).`
    );
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true, slug, url: `/journal/${slug}` }, 201);
  }

  // 22. POST /api/socialflow/track-utm
  if (pathname === '/api/socialflow/track-utm' && method === 'POST') {
    const rawEvent = String(body.event_type || 'visit');
    const eventType = (['visit', 'order', 'b2b_inquiry'].includes(rawEvent) ? rawEvent : 'visit') as StaticUtmEvent['event_type'];
    store.utmEvents.unshift({
      id: nextId(store.utmEvents),
      event_type: eventType,
      utm_source: String(body.utm_source || 'socialflow').slice(0, 60),
      utm_medium: String(body.utm_medium || 'social').slice(0, 60),
      utm_campaign: String(body.utm_campaign || 'roar_organic').slice(0, 80),
      promo_code: String(body.promo_code || '').toUpperCase().slice(0, 40),
      revenue_vnd: Math.max(0, Math.round(Number(body.revenue_vnd || 0) || 0)),
      created_at: nowIso,
    });
    saveStaticSocialFlowStore(store);
    return jsonResponse({ ok: true }, 201);
  }

  // 23. GET /api/admin/socialflow/intelligence
  if (pathname === '/api/admin/socialflow/intelligence' && method === 'GET') {
    const map = new Map<string, { utm_source: string; utm_campaign: string; promo_code: string; visits: number; orders_count: number; b2b_leads: number; revenue_vnd: number }>();
    for (const ev of store.utmEvents) {
      const k = `${ev.utm_source}|${ev.utm_campaign}|${ev.promo_code}`;
      const row = map.get(k) || {
        utm_source: ev.utm_source,
        utm_campaign: ev.utm_campaign,
        promo_code: ev.promo_code,
        visits: 0,
        orders_count: 0,
        b2b_leads: 0,
        revenue_vnd: 0,
      };
      if (ev.event_type === 'visit') row.visits += 1;
      if (ev.event_type === 'order') row.orders_count += 1;
      if (ev.event_type === 'b2b_inquiry') row.b2b_leads += 1;
      row.revenue_vnd += Number(ev.revenue_vnd || 0);
      map.set(k, row);
    }
    const byCampaign = Array.from(map.values()).sort((a, b) => b.revenue_vnd - a.revenue_vnd);
    const totalVisits = byCampaign.reduce((s, r) => s + r.visits, 0);
    const totalOrders = byCampaign.reduce((s, r) => s + r.orders_count, 0);
    const totalB2bLeads = byCampaign.reduce((s, r) => s + r.b2b_leads, 0);
    const totalAttributedRevenueVnd = byCampaign.reduce((s, r) => s + r.revenue_vnd, 0);

    const staticProducts: any[] = Array.isArray(snap?.tables?.products) ? snap.tables.products : [];
    const staticBatches: any[] = Array.isArray(snap?.tables?.roast_batches) ? snap.tables.roast_batches : [];
    const inventoryAlerts: any[] = [];
    for (const b of staticBatches.slice(0, 2)) {
      inventoryAlerts.push({
        id: `batch-${b.id}`,
        kind: 'fresh_roast',
        badge: `Mẻ rang mới · ${b.batch_code}`,
        productName: b.product_name_vi || 'ROAR Fresh Roast',
        sku: b.batch_code || '',
        inventory: 100,
        priceVnd: 220000,
        reason: `Vừa rang ngày ${b.roast_date} · Vùng ${b.origin_region} · Cupping ${b.cupping_score}đ.`,
        suggestedTopic: `Mẻ rang ${b.batch_code} (${b.product_name_vi}) vừa xuất xưởng — Cupping ${b.cupping_score}/100`,
        suggestedPromoCode: 'ROAR15',
      });
    }
    for (const p of staticProducts.slice(0, 4)) {
      inventoryAlerts.push({
        id: `prod-${p.id}`,
        kind: 'slow_mover',
        badge: `Cần đẩy đơn · Tồn ${p.inventory || 40}`,
        productId: Number(p.id),
        productName: p.name_vi,
        sku: p.sku || '',
        inventory: Number(p.inventory || 40),
        priceVnd: Number(p.price_vnd || 195000),
        reason: `Tồn kho hiện còn ${p.inventory || 40} gói — phù hợp đẩy bài ưu đãi kèm mã ROAR15.`,
        suggestedTopic: `Ưu đãi mẻ rang mới cho ${p.name_vi} — Số lượng giới hạn tuần này`,
        suggestedPromoCode: 'ROAR15',
      });
    }

    const ugcItems = [
      {
        id: 'ugc-static-1',
        source: 'review_5star',
        sourceLabel: 'Đánh giá 5★ Đã mua',
        author: 'Nguyễn Minh Tuấn · Q.3, TP.HCM',
        title: 'Feedback 5★ cho ROAR Robusta Honey Buôn Ma Thuột',
        quote: 'Pha máy crema dày mịn, hậu ngọt caramel rất rõ. Khách văn phòng ở quán mình khen đậm vị mà không bị gắt cổ.',
        productName: 'ROAR Robusta Honey Buôn Ma Thuột',
        rating: 5,
        createdAt: nowIso,
      },
      {
        id: 'ugc-static-2',
        source: 'community_post',
        sourceLabel: 'Cộng đồng ROAR · Phin',
        author: 'Chị Thảo Vy (Đà Nẵng)',
        title: 'Công thức Phin 25g / 90ml từ Cộng đồng ROAR',
        quote: 'Ủ 45 giây nước 93°C với hạt rang mộc ROAR, thơm ngập phòng làm việc buổi sáng, uống đá không cần nhiều đường.',
        productName: 'ROAR Signature Blend',
        hearts: 28,
        createdAt: nowIso,
      },
      {
        id: 'ugc-static-3',
        source: 'community_event',
        sourceLabel: 'Sự kiện Workshop · Thứ 7',
        author: 'Nguyễn Hoàng Minh · ROAR Head Roaster',
        title: 'Workshop Cupping & Thử Mẻ Rang Mới Tại Xưởng ROAR',
        quote: 'Trải nghiệm thử nếm 5 dòng hạt đặc sản Tây Nguyên & chia sẻ công thức tối ưu giá cốt cho chủ quán.',
        productName: 'Workshop ROAR COFFEE®',
        createdAt: nowIso,
      },
    ];

    return jsonResponse({
      attribution: {
        totalVisits,
        totalOrders,
        totalB2bLeads,
        totalAttributedRevenueVnd,
        livePromoOrdersCount: totalOrders,
        livePromoOrdersRevenue: totalAttributedRevenueVnd,
        byCampaign,
      },
      ugcItems,
      inventoryAlerts,
    });
  }

  // 24. POST /api/admin/socialflow/calendar/autofill
  if (pathname === '/api/admin/socialflow/calendar/autofill' && method === 'POST') {
    const occupied = new Set(store.posts.map((p) => String(p.scheduled_at || '').slice(0, 10)));
    const goldenSlots: Array<{ time: string; platform: SocialFlowPlatform; angle: string }> = [
      { time: '07:30', platform: 'facebook_page', angle: 'Năng lượng tỉnh táo đầu ngày từ cà phê rang mộc ROAR' },
      { time: '13:30', platform: 'tiktok', angle: 'Clip 30s hậu trường xay hạt & chiết xuất crema dày' },
      { time: '20:30', platform: 'zalo_oa', angle: 'Gợi ý tối ưu giá cốt ly cà phê & mẫu thử B2B cho chủ quán' },
      { time: '07:30', platform: 'instagram', angle: 'Brand Card 9:16 hương vị Tây Nguyên & ưu đãi cuối tuần' },
    ];
    const staticProducts: any[] = Array.isArray(snap?.tables?.products) ? snap.tables.products : [];
    const filledDates: string[] = [];
    for (let offset = 0; offset < 7; offset++) {
      const dateStr = new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
      if (occupied.has(dateStr)) continue;
      const slot = goldenSlots[offset % goldenSlots.length];
      const prod = staticProducts[offset % Math.max(1, staticProducts.length)];
      const prodName = prod?.name_vi || 'ROAR Robusta Honey Buôn Ma Thuột';
      const post: SocialFlowPost = {
        id: nextId(store.posts),
        channel_id: store.channels.find((c) => c.platform === slot.platform)?.id || null,
        platform: slot.platform,
        title: `[Giờ vàng ${slot.time}] ${prodName}`,
        content: `${slot.angle}.\n\nNhập mã ROAR15 tại cửa hàng ROAR COFFEE® để nhận ưu đãi mẻ rang mới trong tuần.`,
        hashtags: '#ROARCoffee #KhoiBanLinh #CaPheRangMoc #GioVangFnB',
        cta_text: 'Đặt ngay với mã ROAR15',
        status: 'scheduled',
        scheduled_at: `${dateStr}T${slot.time}`,
        published_at: null,
        product_id: prod?.id || null,
        product_name: prodName,
        promo_code: 'ROAR15',
        article_slug: '',
        safety_score: 96,
        safety_notes: '',
        webhook_delivery_status: 'pending',
        estimated_reach: 5800,
        created_by: actorEmail,
        created_at: nowIso,
        updated_at: nowIso,
      };
      store.posts.unshift(post);
      filledDates.push(`${dateStr} ${slot.time}`);
    }
    if (filledDates.length > 0) {
      appendLog(store, 'CALENDAR_AUTOFILL', 'post', filledDates.length, actorEmail, `AI tự lấp ${filledDates.length} ngày trống giờ vàng F&B.`);
      saveStaticSocialFlowStore(store);
    }
    return jsonResponse({ ok: true, createdCount: filledDates.length, filledDates }, 201);
  }

  return jsonResponse({ error: 'SocialFlow endpoint không tồn tại.' }, 404);
}

