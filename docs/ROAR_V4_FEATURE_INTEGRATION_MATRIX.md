# ROAR DOS 4.0 RC1 — Feature Integration Matrix

| Domain | Classification | Module / Route |
| --- | --- | --- |
| Public Catalog & Shop | **Fully Working** | `/shop`, `/product/:slug`, `src/lib/roarPim.ts` |
| Roasted Collection Landing Page (9 SKUs, multi-product calc) | **Fully Working** | `/uu-dai-ca-phe-rang`, `src/components/collection/index.tsx` |
| Coffee Personalization (10-axis Taste Profile) | **Fully Working** | `/personalities` (`TasteProfileAdvisor.tsx`), `src/lib/coffeePersonalizationEngine.ts` |
| Unified Order Engine & Server Pricing | **Preview Working** | `POST /api/unified/orders`, `POST /api/pricing/calculate` |
| Digital Gift Card Preview (128-bit token & revoke) | **Preview Working** | `/digital-gift-card`, `api/gift/digital-cards.ts`, `src/lib/giftCardPreviewRepository.ts` |
| Data Access Layer (4 adapters, 8 domains) | **Fully Working** | `src/lib/dataAccessLayer.ts` |
| B2B Portal & Credit Accounts | **Preview Working** | `/partners`, `/bao-gia-si`, tenant-scoped APIs |
| Coffee Shop Unit Economics & Break-Even | **Fully Working** | `/bao-gia-si` (`CafeCalculatorPage.tsx`), `src/lib/commercialManagement.ts` |
| Social OS & DAM Registry | **Preview Working** | `src/lib/digitalEcosystemRegistry.ts` |
| AI Command Center (8 read-only modes) | **Configuration Required (`GEMINI_API_KEY` optional)** | `UnifiedOperationsPanel.tsx` |
| Production Activation Center | **Locked Read-Only** | `UnifiedOperationsPanel.tsx` Tab 6, `/api/system/health-center` |
| Real Payment Gateway / Tax / Social Auto-Post | **External Service Deferred** | See `docs/ROAR_V4_DEFERRED_SERVICES.md` |
