# ROAR DOS 4.0 RC1 — Customer Experience Matrix (Beta 3)

| Module | Status | Notes |
| --- | --- | --- |
| Unified ROAR PIM (`src/lib/roarPim.ts`) | **Fully Working** | Normalizes 13 product families directly from Master Catalog. |
| Roasted Collection Landing Page (`/uu-dai-ca-phe-rang`) | **Fully Working** | 9 catalog products (exact official images), 3×3 balanced grid, multi-product discount estimator up to 35%, wired to `RelatedProducts` reusable component. |
| Reusable Collection Components (`src/components/collection/index.tsx`) | **Fully Working** | `CollectionHero`, `ProductFamilyCard`, `CoffeeProfileCard`, `ProductComparison`, `BrewingRecommendation`, `ProductStory`, `CollectionCTA`, `RelatedProducts`. |
| ROAR Taste Profile Personalization (`src/lib/coffeePersonalizationEngine.ts`) | **Fully Working** | Deterministic 10-input rule-based engine producing archetype, primary/alternative SKUs, and brew recipe. Works without `GEMINI_API_KEY`. |
| Smart Shopping (Search, Compare, Wishlist, Cart, Recently Viewed, Reorder) | **Fully Working / Preview** | Existing shop modules integrated with DAL `wishlist` & `coffeeProfile` repos; zero fake reviews or stock counts. |
| ROAR Coffee Academy (`src/lib/academyCatalog.ts`, `/academy`) | **Fully Working** | Multi-track lessons, quizzes, tools links, and certificate verification preview. |
| Digital Gift Card Preview (`api/gift/digital-cards.ts`) | **Preview Hardened** | 128-bit accessToken separation, SHA-256 hash, expiry, revoke, `hasPaymentValue: false`. |
