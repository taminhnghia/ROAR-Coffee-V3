# ROAR DOS 4.0 RC1 — Vercel Compatibility Matrix (`4.0.0-rc.1-vercel`)

## Serverless Function Consolidation (`13 → 11` files, Hobby Cap = `12`)

| File | Public Routes Served | SQLite Dependency |
| --- | --- | --- |
| `api/health.ts` | `/api/health`, `/api/system/operating-mode` (via `vercel.json` rewrite `?view=operating-mode`) | None |
| `api/gift/digital-cards.ts` | `/api/gift/digital-cards`, `/api/gift/digital-cards/issue`, `/api/gift/digital-cards/lookup`, `/api/gift/digital-cards/revoke` | None |
| `api/ai/chat.ts` | `/api/ai/chat` | None |
| `api/barista-vision.ts` | `/api/barista-vision` | None |
| `api/erp-ai-scan.ts` | `/api/erp-ai-scan` | None |
| `api/exchange-rate/vietcombank.ts` | `/api/exchange-rate/vietcombank` | None |
| `api/market-prices.ts` | `/api/market-prices` | None |
| `api/notify.ts` | `/api/notify` | None |
| `api/og.ts` | `/api/og` (+ `/uu-dai-ca-phe-rang` crawler rewrite) | None |
| `api/tts.ts` | `/api/tts` | None |
| `api/webhooks/vietqr.ts` | `/api/webhooks/vietqr` | None |

**Result**: **11 / 12** Vercel Hobby Serverless Functions — **compliant with zero paid upgrade required**.
All SPA endpoints degrade safely to `static_snapshot` (`dist/roar-snapshot.json`) or `demo_isolated` with `commercialTransactionsAllowed: false`.
