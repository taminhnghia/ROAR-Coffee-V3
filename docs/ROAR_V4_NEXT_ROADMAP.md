# ROAR DOS 4.0 RC1 — Next Roadmap (Post-RC1)

1. **GitHub Sync & Vercel Live Smoke**: Push `4.0.0-rc.1-vercel` to GitHub, confirm CI workflow green, verify live `/api/health`, `/api/system/operating-mode`, and `/api/gift/digital-cards/*` rewrites on Vercel.
2. **Non-Breaking Dependency Refresh**: Upgrade `firebase`, `exceljs`, `vite-plugin-pwa`, and `eslint` trees on a separate branch to reduce the 13 remaining transitive `bun audit` advisories.
3. **Commercial Infrastructure Activation (Deferred)**: Evaluate persistent Node 22 host (`ROAR_DATA_DIR`) or managed PostgreSQL/Supabase only after commercial pilot sign-off.
4. **Live Payments & E-Invoice**: Integrate VietQR auto-reconcile, payment gateway, and VAT e-invoice strictly after security/legal review.
