# ROAR DOS 4.0 RC1 — Test Report (`4.0.0-rc.1-vercel`)

- Test runner: `tsx --test`
- Suites executed: `baseline`, `alpha2`, `alpha3-stable`, `alpha4-unified`, `alpha5-integrity`, `beta1-pilot`, `rc1-vercel`
- Result: **32 passed / 32 total (0 failed, 0 skipped)**
- Highlights verified:
  - Hardened Digital Gift Card 128-bit `accessToken` separation, SHA-256 hashing, non-email-only auth, revocation, expiry, `hasPaymentValue: false`.
  - DAL 4 adapters (`static_snapshot`, `sqlite`, `firebase_preview`, `demo_isolated`), 8 priority domain repositories, runtime capability probing.
  - Vercel `api/` function count `11 <= 12` Hobby limit with backward-compatible rewrites.
  - ROAR PIM 13 product families + deterministic 10-input Taste Profile engine (works without `GEMINI_API_KEY`).
  - 14 commercial sales channels, Coffee Shop unit economics disclaimer, Social OS 4 channels / 7 series manual approval lock, 9 verified DAM asset files on disk, 8 RBAC-locked read-only AI modes.
