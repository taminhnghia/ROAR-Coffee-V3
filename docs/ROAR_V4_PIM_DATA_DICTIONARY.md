# ROAR DOS 4.0 RC1 — Unified PIM Data Dictionary (`src/lib/roarPim.ts`)

Single Source of Truth mapping live SQLite / `roar-snapshot.json` product records into `PimProductRecord`.

## 1. Standard 13 Product Families (`ROAR_PIM_FAMILIES`)

1. `dam` — Đậm (`/product/roar-dam-bold`)
2. `phin` — Phin (`/product/roar-phin-heritage`)
3. `espresso` — Espresso (`/product/roar-espresso`)
4. `espresso_gold` — Espresso Gold (`/product/roar-espresso-gold`)
5. `robusta` — Robusta (`/coffee/roasted-beans`)
6. `culi` — Culi (`/coffee/roasted-beans`)
7. `arabica` — Arabica (`/coffee/roasted-beans`)
8. `signature_reserve` — Signature Reserve (`/signature-reserve`)
9. `instant` — Cà phê hòa tan (`/coffee/instant`)
10. `drip_bag` — Cà phê túi lọc (`/coffee/ca-phe-phin-giay`)
11. `green_bean` — Cà phê nhân xanh (`/coffee/green-beans`) — marked `inquiry_only`
12. `nuts_snacks_cacao` — Hạt dinh dưỡng & Cacao (`/coffee/nuts-snacks-cacao`)
13. `gift` — Quà tặng (`/qua-tang`)

## 2. Core Fields

`id`, `slug`, `sku`, `family`, `categories`, `nameVi`, `nameEn`, `images`, `mascotCode`, `brandColorHex`, `netWeightLabel`, `beanComposition`, `origin`, `processingMethod`, `roastLevel`, `brewingMethod`, `flavorProfile`, `ingredients`, `packaging`, `shelfLife`, `specifications`, `retailPriceVnd`, `retailPriceUsd`, `approvedPriceListRef`, `variants`, `availability`, `seoMetadata`, `source`.

No fabricated reviews, stock counts, or sold quantities are generated.
