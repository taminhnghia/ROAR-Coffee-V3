# ROAR Coffee — Daily Editorial Operations Guide (TIM & Mr. Dot)

**Version:** `4.0.0-rc.8-production-verified-candidate`  
**Website:** `https://roarcoffee.vn`  
**Official Facebook Page:** `https://www.facebook.com/RoArCoffee.vn/`  
**Scope:** Two strictly independent editorial streams — **no automated Meta/Facebook API publishing**, **no P02 changes**, and **commercial transactions stay locked independently**.

---

## 1. Two Independent Editorial Streams

| Stream | Public Routes | Internal `stream` Key | Purpose |
|---|---|---|---|
| **Stream A — ROAR Market Bulletin** | `/ban-tin-thi-truong` & `/ban-tin-thi-truong/:slug` | `market_news` | Daily / periodic coffee market bulletins (Arabica futures, Robusta futures, Vietnam domestic, Culi). Never falls back to generic Journal articles; displays an honest empty state when nothing is published. |
| **Stream B — ROAR Journey / Journal** | `/journal` & `/journal/:slug` | `journal` | Brand stories, brewing knowledge, `B001`–`B080` library, and `CJ000`–`CJ150` series. |

> **P02 Independence Rule:** P02 content, homepage layout, shop catalog, and ERP workflows are completely independent of daily editorial publishing. Do not alter P02 records when publishing bulletins or journal articles.

---

## 2. Roles & Authorization (Server-Enforced)

- **Editor (`ROAR_EDITORIAL_EDITORS`):** Create/edit drafts, paste Markdown or Word text, attach official CIP images or upload private covers, enter structured market observations, add source links, and submit for QC. Cannot publish or unpublish.
- **Publisher (`ROAR_EDITORIAL_PUBLISHERS` or Super Admin `ROAR_FIREBASE_ADMIN_EMAILS`):** Review QC notes, explicitly **publish** approved articles, and **unpublish** articles if a correction or retraction is needed.
- New imports **always default to `draft`** — never auto-published.

---

## 3. Daily Workflow (8 Steps — Both Streams)

### Step 1 — Draft Content & Prepare Official Image
1. Prepare bilingual VI/EN draft text (e.g., drafted in ChatGPT and manually reviewed for accuracy by TIM / Mr. Dot).
2. Prepare an official ROAR CIP cover image (`JPEG`, `PNG`, `WebP`, or `AVIF`, max **5 MB**). Never include unverified watermarks or third-party unlicensed photos.

### Step 2 — Import or Create Draft in CMS
1. Open the ERP/Admin **Journal Manager (`JournalManagerSection`)**.
2. Select the correct stream explicitly (`market_news` for Stream A, `journal` for Stream B).
3. Use **Paste Markdown / Word text** (or manual fields) to enter title, excerpt, body, author, category, and tags.
4. Fill in `bulletin_date` (`YYYY-MM-DD`) and `ordinal` for Stream A (enforces duplicate guard on `(stream, bulletin_date, ordinal)`).

### Step 3 — Attach Cover Image (Private Storage Until Publish)
1. Select an approved official CIP image **or** click **Upload Cover (Private Storage)** (`POST /api/admin/journal/media`).
2. Uploaded files live in the **private** `roar-production` bucket under `editorial/<stream>/<YYYY-MM>/<uuid>.<ext>`.
3. While an article is `draft` or `qc_pending`, unauthenticated requests to `/api/journal/media/:key` return **`404` `no-store`** so unreleased covers never leak.

### Step 4 — Enter Source References & Verified Market Observations (Stream A Only)
1. Add verifiable `source_url` (HTTP/HTTPS only) and `source_label`.
2. Add independent rows in **Verified Market Observations** (`market_observations_json`) for each instrument you have actual verified data for:
   - `arabica_futures` (ICE Arabica futures)
   - `robusta_futures` (ICE Robusta futures)
   - `vietnam_domestic` (Vietnam domestic green bean reference)
   - `culi` (Culi reference)
3. Record each instrument's own `contract_month`, `contract_year`, `observation_date`, `session_status`, `price_value` (or `price_min` / `price_max`), `price_change`, `currency`, `unit`, `source_name`, `source_url`, and `source_cutoff_at`.
4. **Never fabricate missing values.** Leave unavailable fields blank — the public detail page displays `—` honestly.

### Step 5 — Save as Draft
1. Save the record. Confirm status is **`draft`**.
2. Re-importing an identical payload is idempotent; revising an existing date/ordinal requires explicit revision confirmation (`confirmRevision`).

### Step 6 — Preview & QC Review
1. Check VI/EN copy, headings, numbers, units (`USD/t`, `cents/lb`, `VND/kg`), dates, source links, and cover image crop.
2. Verify no internal notes, prompts, emails, or unverified claims appear in public fields.
3. Record QC status (`qc_pending`) and internal `qc_note` (`qc_note` and `qc_checked_by` are strictly excluded from `public.roar_editorial_articles_public` and never exposed to visitors).

### Step 7 — Explicit Publish (Authorized Publisher Only)
1. A Publisher (`publish_posts`) opens the article and clicks **Publish**.
2. Server sets `published = true`, `workflow_status = 'published'`, `published_at`.
3. Immediately after publishing:
   - Public API/OG/sitemap (`/sitemap-market.xml` for Stream A) serve the article.
   - Linked cover image at `/api/journal/media/:key` becomes readable (`Cache-Control: public, max-age=300, must-revalidate`).

### Step 8 — Share Canonical URL on Facebook
1. Copy the exact canonical URL:
   - Stream A: `https://roarcoffee.vn/ban-tin-thi-truong/<slug>`
   - Stream B: `https://roarcoffee.vn/journal/<slug>`
2. Manually post the summary and canonical link on **`https://www.facebook.com/RoArCoffee.vn/`**.
3. No automated Meta Graph API posting is enabled in ROAR DOS 4.0 RC8.

---

## 4. Corrections & Unpublish Procedure
- If an error is spotted after publishing, a Publisher clicks **Unpublish**.
- The article immediately disappears from public listings, OG pages (`404` + `noindex`), and `/sitemap-market.xml`.
- Its private cover media key is revoked from public access immediately (returns `404` `no-store`; browsers/CDNs may cache previously fetched copies up to `300s`).
- Make edits in `draft`, complete QC again, and re-publish.

---

## 5. Pre-Publish Quick Checklist
- [ ] Correct stream selected (`market_news` vs `journal`).
- [ ] Official CIP image or validated private cover uploaded (`<= 5 MB`, JPEG/PNG/WebP/AVIF).
- [ ] Real source URL + label + observation dates verified; zero fabricated prices.
- [ ] No internal QC notes, personal data, or secret values pasted into public body text.
- [ ] Authorized Publisher approved and clicked Publish.
- [ ] Canonical URL opened in a private browser tab to confirm OG preview before sharing to Facebook.
