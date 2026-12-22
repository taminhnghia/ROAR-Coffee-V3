# ROAR DOS 4.0 RC1 — Commercial Management Matrix (Beta 4)

| Module | Status | Evidence / Posture |
| --- | --- | --- |
| Multi-channel Sales (14 channels) | **Fully Working (Schema/Routing)** | `COMMERCIAL_CHANNELS` in `src/lib/commercialManagement.ts` maps Retail, Website, POS, Coffee Shop, HORECA, Distributor, Dealer, GT, MT, B2B, Marketplace, Export, Affiliate, Corporate Gift to the single Unified Order Engine. |
| B2B Customer Portal (`/partners`, `/bao-gia-si`, B2B Credit Portal) | **Preview Working** | Quotes, sample kits, blend consultations, approved price lists; real credit transactions locked in Vercel Preview. |
| Coffee Shop Solution (`calculateCoffeeShopEconomics`) | **Fully Working** | Cost per cup, gross margin, monthly kg demand, break-even; clearly separates ROAR Master Data vs user-entered assumptions (no profit guarantees). |
| Sales Force Management (CRM / Pipeline / Visits) | **Preview Working (Single CRM)** | Connected to existing ERP/CRM routes; no duplicate CRM created. |
| AOP & Business Planning (`roar_aop_targets`, Cockpit) | **Preview Working** | Separates `plan` / `actual` / `forecast` / `scenario`; Excel import/export guarded by `src/lib/excelSecurity.ts`. |
