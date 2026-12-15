import type { SocialFlowPlatform } from './socialflowShared';

export type InboundWebhookPurpose = 'inbox_lead' | 'auto_post_draft' | 'all_events';

export interface SocialFlowInboundWebhook {
  id: number;
  name: string;
  purpose: InboundWebhookPurpose;
  platform: SocialFlowPlatform;
  token: string;
  signing_secret: string;
  require_signature: number;
  enabled: number;
  hits_count: number;
  last_hit_at: string | null;
  created_at: string;
}

export interface SocialFlowWebhookDelivery {
  id: number;
  direction: 'inbound' | 'outbound';
  webhook_id: number | null;
  channel_id: number | null;
  event_type: string;
  target_label: string;
  status_code: number;
  ok: number;
  summary: string;
  payload_preview: string;
  created_at: string;
}

export interface SocialFlowWebhooksOverview {
  webhooks: SocialFlowInboundWebhook[];
  deliveries: SocialFlowWebhookDelivery[];
  autoSchedulerActive: boolean;
  dueScheduledCount: number;
}

export const WEBHOOK_PURPOSE_META: Record<
  InboundWebhookPurpose,
  { label: string; description: string; badgeClass: string }
> = {
  inbox_lead: {
    label: 'Thu thập Tin nhắn & Lead B2B',
    description: 'Nhận tin nhắn/bình luận từ Facebook, Zalo OA, Pancake, Google Form đẩy thẳng vào Tab 4 Hộp thư & tự gắn thẻ Hot Lead.',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
  },
  auto_post_draft: {
    label: 'Tạo bài Chờ duyệt tự động',
    description: 'Nhận nội dung từ Google Sheets / Notion / RSS / Make.com để tự đưa vào Tab 3 Lịch đăng ở trạng thái Chờ duyệt.',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300',
  },
  all_events: {
    label: 'Đa năng (Tin nhắn + Bài đăng)',
    description: 'Tự phân luồng theo trường "event" ("lead" → Hộp thư B2B, "post" → Bài chờ duyệt, "ping" → Kiểm tra kết nối).',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
  },
};

export function buildInboundWebhookUrl(token: string, origin?: string): string {
  const base = (
    origin || (typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn')
  ).replace(/\/$/, '');
  return `${base}/api/webhooks/socialflow/in/${token}`;
}

export function buildSampleCurlCommand(endpointUrl: string, signingSecret: string, purpose: InboundWebhookPurpose): string {
  const payload =
    purpose === 'auto_post_draft'
      ? {
          event: 'post',
          platform: 'facebook_page',
          title: 'Mẻ rang Robusta Honey mới sáng nay',
          content: 'Hương cacao nồng nàn, hậu vị ngọt mật ong đặc trưng vùng cao nguyên Đắk Lắk. Nhập mã ROAR15 ưu đãi tuần này.',
          hashtags: '#ROARCoffee #CaPheRangMoc #KhoiBanLinh',
          promo_code: 'ROAR15',
        }
      : {
          event: 'lead',
          platform: 'facebook_page',
          sender_name: 'Anh Hoàng — Chủ Quán Phố Núi',
          sender_phone: '0909888777',
          company_name: 'Phố Núi Specialty Coffee',
          message: 'Mình cần báo giá sỉ 60kg/tháng Robusta Honey và xin mẫu thử cho quán mới mở.',
        };

  return `curl -X POST "${endpointUrl}" \\
  -H "Content-Type: application/json" \\
  -H "X-ROAR-Secret: ${signingSecret}" \\
  -d '${JSON.stringify(payload)}'`;
}

/**
 * Generates a ready-to-import Make.com Scenario Blueprint (.json)
 * Flow: Custom Webhook (receives ROAR SocialFlow outbound post) -> Router by platform -> Post to Facebook / TikTok / Instagram / Zalo OA
 */
export function buildMakeComBlueprintJson(roarInboundCallbackUrl?: string): string {
  const blueprint = {
    name: 'ROAR COFFEE® SocialFlow Multi-Channel Auto-Publisher',
    flow: [
      {
        id: 1,
        module: 'gateway:CustomWebHook',
        version: 1,
        parameters: {},
        mapper: {},
        metadata: {
          designer: { x: 0, y: 0 },
          expect: [
            { name: 'event', type: 'text' },
            { name: 'brand', type: 'text' },
            {
              name: 'channel',
              type: 'collection',
              spec: [
                { name: 'id', type: 'number' },
                { name: 'name', type: 'text' },
                { name: 'platform', type: 'text' },
                { name: 'handle', type: 'text' },
              ],
            },
            {
              name: 'post',
              type: 'collection',
              spec: [
                { name: 'title', type: 'text' },
                { name: 'content', type: 'text' },
                { name: 'hashtags', type: 'text' },
                { name: 'ctaText', type: 'text' },
                { name: 'promoCode', type: 'text' },
                { name: 'productName', type: 'text' },
              ],
            },
          ],
        },
      },
      {
        id: 2,
        module: 'builtin:BasicRouter',
        version: 1,
        mapper: null,
        metadata: { designer: { x: 300, y: 0 } },
        routes: [
          {
            flow: [
              {
                id: 3,
                module: 'facebook-pages:CreatePost',
                version: 1,
                filter: {
                  name: 'Facebook Page',
                  conditions: [[{ a: '{{1.channel.platform}}', b: 'facebook_page', o: 'text:equal' }]],
                },
                mapper: {
                  message: '{{1.post.title}}\n\n{{1.post.content}}\n\n{{1.post.hashtags}}',
                },
                metadata: { designer: { x: 600, y: -150 } },
              },
            ],
          },
          {
            flow: [
              {
                id: 4,
                module: 'http:ActionSendData',
                version: 3,
                filter: {
                  name: 'Zalo OA / Custom Endpoint',
                  conditions: [[{ a: '{{1.channel.platform}}', b: 'zalo_oa', o: 'text:equal' }]],
                },
                mapper: {
                  url: roarInboundCallbackUrl || 'https://openapi.zalo.me/v2.0/oa/message',
                  method: 'post',
                  bodyType: 'raw',
                  contentType: 'application/json',
                  data: '{"title":"{{1.post.title}}","content":"{{1.post.content}}","promoCode":"{{1.post.promoCode}}"}',
                },
                metadata: { designer: { x: 600, y: 150 } },
              },
            ],
          },
        ],
      },
    ],
    metadata: {
      instant: true,
      version: 1,
      scenario: { roundtrips: 1, maxErrors: 3, autoCommit: true },
    },
  };
  return JSON.stringify(blueprint, null, 2);
}

/**
 * Generates a ready-to-import n8n Workflow (.json)
 */
export function buildN8nWorkflowJson(roarInboundCallbackUrl?: string): string {
  const workflow = {
    name: 'ROAR COFFEE® SocialFlow Auto-Publisher & Lead Sync',
    nodes: [
      {
        parameters: {
          httpMethod: 'POST',
          path: 'roar-socialflow-publish',
          responseMode: 'onReceived',
          options: {},
        },
        id: 'roar-webhook-trigger',
        name: 'ROAR SocialFlow Webhook',
        type: 'n8n-nodes-base.webhook',
        typeVersion: 2,
        position: [240, 300],
      },
      {
        parameters: {
          dataType: 'string',
          value1: '={{ $json.body.channel.platform }}',
          rules: {
            rules: [
              { value2: 'facebook_page', output: 0 },
              { value2: 'tiktok', output: 1 },
              { value2: 'zalo_oa', output: 2 },
            ],
          },
        },
        id: 'roar-platform-switch',
        name: 'Phân luồng Nền tảng',
        type: 'n8n-nodes-base.switch',
        typeVersion: 2,
        position: [500, 300],
      },
      {
        parameters: {
          method: 'POST',
          url: 'https://graph.facebook.com/v20.0/{{ $env.FB_PAGE_ID }}/feed',
          sendBody: true,
          bodyParameters: {
            parameters: [
              {
                name: 'message',
                value: '={{ $json.body.post.title + "\\n\\n" + $json.body.post.content + "\\n\\n" + ($json.body.post.hashtags || "") }}',
              },
              {
                name: 'access_token',
                value: '={{ $env.FB_PAGE_ACCESS_TOKEN }}',
              },
            ],
          },
        },
        id: 'roar-fb-publish',
        name: 'Đăng Facebook Page',
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.2,
        position: [780, 180],
      },
      {
        parameters: {
          method: 'POST',
          url: roarInboundCallbackUrl || 'https://roarcoffee.vn/api/webhooks/socialflow/in/YOUR_TOKEN',
          sendBody: true,
          specifyBody: 'json',
          jsonBody: '={{ JSON.stringify({ event: "ping", summary: "Published via n8n", postId: $json.body.postId }) }}',
        },
        id: 'roar-callback',
        name: 'Báo kết quả về ROAR CMS',
        type: 'n8n-nodes-base.httpRequest',
        typeVersion: 4.2,
        position: [1040, 180],
      },
    ],
    connections: {
      'ROAR SocialFlow Webhook': {
        main: [[{ node: 'Phân luồng Nền tảng', type: 'main', index: 0 }]],
      },
      'Phân luồng Nền tảng': {
        main: [[{ node: 'Đăng Facebook Page', type: 'main', index: 0 }], [], []],
      },
      'Đăng Facebook Page': {
        main: [[{ node: 'Báo kết quả về ROAR CMS', type: 'main', index: 0 }]],
      },
    },
    active: false,
    settings: { executionOrder: 'v1' },
  };
  return JSON.stringify(workflow, null, 2);
}
