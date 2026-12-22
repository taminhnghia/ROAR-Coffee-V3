# ROAR DOS 4.0 RC1 — Digital Ecosystem Matrix (Beta 5)

| Pillar | Status | Details |
| --- | --- | --- |
| ROAR Social OS (`src/lib/digitalEcosystemRegistry.ts`) | **Preview Working** | 4 channels (`ROAR Coffee Vietnam`, `ROAR Coffee World Atlas`, `Chuyện Cà Phê Việt`, `ROAR Coffee Lab`) & 7 series (`CJ`, `CWA`, `RWM`, `RCF`, `J`, `RL`, `NP`). Manual approval enforced (`autoPublishEnabled: false`). |
| ROAR Digital Asset Management (DAM) | **Fully Working (Registry)** | 9 verified official product assets (`public/assets/...`, `3:4`, `v4.0`, `roar_owned_official`, `approved`) — verified present on disk by automated test. |
| ROAR Gift Studio (`/qua-tang`, `api/gift/digital-cards.ts`) | **Preview Hardened** | Non-payment demo card preview with 128-bit accessToken separation and revocation. |
| ROAR Nutrition 360 (`/nutrition-planner`) | **Preview Working** | 7-day/30-day habit planner & coffee/nuts pairings; no medical/treatment claims. |
| ROAR AI Command Center (`ROAR_AI_COMMAND_MODES`) | **Read-Only & Propose-Only** | 8 RBAC-scoped modes (`barista`, `customer`, `sales`, `marketing`, `procurement`, `production`, `finance`, `executive`). Every mode enforces `readOnly: true, canMutateData: false, canApproveTransactions: false`. |
