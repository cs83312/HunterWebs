# Research: 三層 SEO 基礎

**Feature**: 003-seo-foundation | **Date**: 2026-12-12 | **Plan**: [plan.md](./plan.md)

本文件記錄 Phase 0 的技術決策。每項決策都有「決策／理由／考慮過的替代方案」。R1 是這次 `/speckit-plan` 使用者輸入的決策（改用雲端 Supabase 開發），同時影響 001、002 的本機開發方式。

---

## R1. 開發環境改用雲端 Supabase（取代本機 `supabase start`）

**背景**：使用者回饋：在本機跑 Supabase（Docker 起十幾個容器：Postgres、GoTrue、PostgREST、Realtime、Storage、Studio…）對本機電腦負載太重。

**決策**：

| 環境 | Supabase | 用途 | 誰會寫入 |
|------|----------|------|----------|
| **本機開發** | 雲端專案 `hunterwebs-dev`（免費方案） | `npm run dev`、建置預覽、手動測試、本機跑 contract／e2e 測試 | 開發者、測試（會清空動態資料表） |
| **CI**（GitHub Actions） | **維持** `npx supabase start`（在 GitHub 的 runner 上跑，不佔本機資源） | pgTAP、contract、e2e、Lighthouse | 測試，每次全新、用完即丟 |
| **正式環境** | 雲端專案 `hunterwebs-prod`（免費方案） | 正式網站、排程工作 | 使用者、後台、排程 |

1. **兩個雲端專案，dev 與 prod 完全分開**。Supabase 免費方案每個組織可以有 2 個啟用中的專案，剛好用完（憲章原則 I：不新增訂閱）。
2. **CI 不改**。CI 的負載在 GitHub 的機器上，而且每次都是乾淨、可重現的資料庫；改成連雲端 dev 專案，反而會讓多個 PR 同時跑測試時互相清空資料。
3. **破壞性測試的安全鎖**（新增，必做）：`apps/web/tests/support/db.ts` 的 `resetDynamicTables()` 會刪除 `private.contacts` 等資料表的所有列。測試啟動時 MUST 檢查 `PUBLIC_SUPABASE_URL`：
   - 是 `127.0.0.1` / `localhost`（CI 或本機 stack）→ 允許。
   - 是雲端網址 → 只有專案 ref 等於環境變數 `SUPABASE_DEV_PROJECT_REF` 時才允許；否則立刻中止並用中文說明。
   - prod 的 ref 永遠不會出現在 `.env.test`。
4. **Migration 套用方式**：
   - dev：`npx supabase link --project-ref <dev-ref>` 一次，之後 `npx supabase db push` 套用新 migration；需要乾淨資料時 `npx supabase db reset --linked`（會重跑 migrations 與 `seed.sql`，**只能對 dev 執行**）。
   - prod：新增 `.github/workflows/db-migrate.yml`，只能手動觸發（`workflow_dispatch`），用 `SUPABASE_ACCESS_TOKEN`、`SUPABASE_PROD_PROJECT_REF`、`SUPABASE_PROD_DB_PASSWORD` 三個 secret 執行 `supabase db push`。prod 不執行 `db reset`、不套用 `seed.sql`。
5. **pgTAP 在本機**：`supabase test db --linked` 可以對 dev 專案跑，但 CLI 仍會啟動一個短暫的 `pg_prove` 容器（需要 Docker，但只有一個容器、跑完即結束）。本機沒有 Docker 時，pgTAP 以 CI 結果為準。
6. **只在本機 stack 生效、雲端要另外設定的項目**（`supabase/config.toml` 不會自動套到雲端）：
   - Auth：Site URL、Redirect URLs（dev 專案加 `http://localhost:4321/**`；prod 加正式網域）。用 Dashboard 設定，或 `npx supabase config push`。
   - Auth 寄信：雲端預設 SMTP 每小時只能寄很少封信。測試與 seed 帳號一律用 `seed.sql` 或 admin API（`email_confirm: true`）建立，不走寄信流程。
   - Storage bucket：已經在 migration `20260929000001_build_support.sql` 建立 ✅，不依賴 `config.toml`。
   - pg_cron：雲端可用；migration `20260928000005_cron.sql` 已處理 ✅。
7. **API 金鑰**：雲端專案同時提供新版金鑰（`sb_publishable_…`、`sb_secret_…`）與舊版 JWT 金鑰（anon、service_role）。網站目前讀 `PUBLIC_SUPABASE_ANON_KEY`／`SUPABASE_SERVICE_ROLE_KEY`，排程讀 `SUPABASE_SECRET_KEY`；兩種金鑰 supabase-js 都能用。本功能**不改變數名稱**，`.env.test.example` 補上「雲端填 publishable／secret 金鑰」的說明即可。
8. **閒置暫停**：免費專案閒置 7 天會暫停。
   - prod：001 的 nightly 工作與每日備份每天都會存取 → 不會暫停。
   - dev：開發者長時間沒開發時會暫停，回來時到 Dashboard 按 Restore（約 1–2 分鐘）。建置失敗時，`content.ts` 會改用上一次快照（憲章原則 IV）。
9. **隱私（憲章原則 II）**：dev 專案只放 `seed.sql` 與 `jobs/fixtures` 的虛構資料，MUST NOT 匯入 prod 的資料或備份。

**理由**：本機負載降到只剩 Astro dev server；CI 的可重現性與隔離不受影響；dev／prod 分離避免測試清空正式資料。憲章「基準技術棧」仍然是 Supabase，只是開發環境的部署位置改變，不需要修訂憲章。

**考慮過的替代方案**：
- **只用一個雲端專案（dev 與 prod 共用）**：e2e 的 `resetDynamicTables()` 會刪光正式的聯絡資料與事件 → 否決。
- **CI 也改連雲端 dev 專案**：省掉 CI 的 `supabase start`（約 1–2 分鐘），但並行的 PR 會互相清空資料、結果不可重現，而且測試資料會累積在雲端 → 否決。
- **Supabase Branching（每個 PR 一個預覽資料庫）**：需要付費方案 → 違反原則 I。
- **本機只起部分容器**（`supabase start -x realtime,studio,imgproxy,…`）：可以減輕負載，但仍要跑 Docker 與 Postgres；保留為「離線開發時」的備案，寫在 quickstart。

---

## R2. 渲染方式：可收錄頁面全部在建置時產生（SSG）

**決策**：沿用 001 的 `output: 'static'`。003 新增的可收錄頁面（落地頁、急救包文章頁、公司介紹頁、作者頁）都在建置時預先產生；後台維持瀏覽器端（CSR）；`/api/*` 維持 Workers。

**理由**：
- 滿足 FR-001：第一次回應就包含完整內容，不需要執行 JS。
- 符合原則 IV：建置時讀不到資料庫就用上一次快照；全部失敗就讓建置失敗，Cloudflare 繼續提供上一版。
- 內容更新已有「有變更才觸發重新建置」的機制（001 FR-035，5 分鐘內生效）。

**替代方案**：on-demand SSR（Workers 每次請求查資料庫）→ 免費方案 10ms CPU 限制、資料庫暫停時前台直接壞掉 → 否決。

---

## R3. 「範本錯誤擋發布、內容錯誤只設 noindex」的實作方式（FR-018a）

**決策**：分兩段。

1. **渲染前：收錄判定（純函式）**
   `packages/core/seo/indexability.ts` 依資料決定每一頁是否可收錄，並列出原因：顧問頁篇幅不足（FR-029a）、文章未通過必要項目（FR-024a）、落地頁條件不足（FR-011）、標題／摘要重複（FR-003）、孤兒頁（FR-018）、顧問照片缺 alt 且無法自動補上（FR-016）、相似度過高（SC-005）。被判定為不收錄的頁面：輸出 `<meta name="robots" content="noindex,follow">`、不列入網站地圖、不算作其他頁的「入站連結來源」。
   - 孤兒頁判定是**反覆計算到穩定為止**：某頁被設為不收錄後，它連出的連結不再計算，可能讓其他頁變成孤兒；重算直到沒有變化（頁數數百，成本可忽略）。
2. **渲染後：建置稽核（`scripts/seo-audit.ts`）**
   掃描 `dist/` 中每個 HTML，檢查 h1 數量、標題跳級、`<img>` alt、`<title>`／description／canonical 是否存在、noindex 頁面沒有出現在 sitemap。因為內容造成的問題在第 1 段已經被轉成 noindex，**可收錄頁面上仍然出現的違規，一律視為範本錯誤 → 建置失敗**。
   - SC-004a 的測試：用測試用的範本變體（多一個 `<h1>`）跑稽核，確認退出碼非 0。

**理由**：不需要猜「這個錯誤是範本還是內容造成的」；兩段的分工本身就保證了分類。建置失敗時 Cloudflare 保留上一版（原則 IV）。

**替代方案**：只做渲染後稽核，再依「同類型頁面是否全部都錯」推斷是範本錯誤 → 只有 1 頁的類型（公司介紹頁）無法判斷，而且規則難以測試 → 否決。

**HTML 解析器**：使用 `node-html-parser`（MIT，零相依）做建置稽核。只在建置時用，不進入前端打包。

---

## R4. 相似度計算（SC-005、FR-013、FR-020 #8）

**決策**：
- **正規化**：NFKC → 移除空白、標點、Markdown 符號 → 英文轉小寫；排除共用區塊（頁首、頁尾、導覽、顧問名片固定欄位、自動產生的相關連結）。只比較「主要內容」。
- **特徵**：字元 3-gram 的集合（中文以字為單位，對「換個地名複製」很敏感）。
- **指標**：Jaccard 相似度；門檻 0.60，存在 `site_settings.seo_similarity_threshold`，管理者可調整。
- **計算位置**：
  - 建置時（Node）與後台健康報表（瀏覽器）：精確計算所有可收錄頁兩兩比對（數百頁 → 數萬組，毫秒到秒級）。
  - 送審 API（Workers，10ms CPU 限制）：比對草稿與 `public.content_fingerprints` 中已發布頁面的 **MinHash 簽章（64 個雜湊）**，估算 Jaccard。簽章由 nightly 工作與「核准發布」時更新。
- 純函式放在 `packages/core/seo/similarity.ts`，以固定情境測試精確值與 MinHash 估計值的誤差（±0.05 內）。

**替代方案**：
- Postgres `pg_trgm`：對中文的分詞行為依 locale 而定，不可靠 → 否決。
- 向量嵌入（embedding）：需要按用量計費的 API → 原則 I，否決。

---

## R5. 搜尋意圖對照表與唯一性（FR-014、FR-014a）

**決策**：
- 正規化與比對規則寫成純函式 `packages/core/seo/intent.ts`：`normalizeIntent()` 產生 `intent_key`（關鍵字正規化後排序、以空白連接）；`titleCoversIntent()` 檢查標題與摘要是否包含每一個關鍵字。
- **資料庫層唯一性**：`public.search_intents.intent_key` 設 unique index。文章、落地頁、急救包文章、固定頁面（首頁、顧問目錄、公司介紹頁）都登記在同一張表，兩頁搶同一個意圖會在寫入時被資料庫擋下（原則 V：規則在資料庫層強制）。
- `intent_key` 由 API 用 TS 計算後寫入；DB 另加 check：2–4 個以空白分隔的詞、無前後空白、無大寫英文，避免繞過 API 寫入不合格式的 key。
- 顧問個人頁的意圖（`{姓名} 獵頭`）只在建置時產生、不登記在資料表：姓名查詢不會與編輯內容競爭。

---

## R6. 網站地圖、robots、轉址、HTTP 標頭

**決策**：全部在建置時由資料產生，放在 `dist/`：

| 檔案 | 產生方式 | 內容 |
|------|----------|------|
| `/sitemap.xml` | Astro 預先產生的 endpoint（`src/pages/sitemap.xml.ts`） | 只列可收錄頁面，`<lastmod>` 用內容更新時間；數百頁以內，不需要分割索引檔 |
| `/robots.txt` | 預先產生的 endpoint | `Disallow: /admin`、`/api`、`/assessment/result`；附上 sitemap 網址 |
| `/_redirects` | 建置時由 `public.redirects` 產生 | 301 永久轉址（Cloudflare 靜態資產支援，免費方案上限 2,000 條靜態規則） |
| `/_headers` | 靜態檔 | `/admin/*`、`/api/*` 加上 `X-Robots-Tag: noindex` |

- 404：沿用 `404.astro`；`wrangler.jsonc` 設定 `assets.not_found_handling = "404-page"`，確保回傳 404 狀態碼（FR-006）。
- 正式網址：每頁輸出 `<link rel="canonical">`，固定用無參數、無結尾斜線的網址（`trailingSlash: 'never'`）；帶 `utm_*` 的網址拿到同一份靜態 HTML，canonical 指向乾淨網址（FR-004）。
- 不使用 `@astrojs/sitemap`：它無法依資料排除 noindex 頁面、也無法給每頁正確的 lastmod。

---

## R7. 結構化資料（FR-007、SC-007）

**決策**：JSON-LD，由 `packages/core/seo/jsonld.ts` 的純函式產生，元件 `<JsonLd>` 輸出：

| 頁面 | 類型 |
|------|------|
| 全站 | `Organization`（`sameAs` = 外部平台清單）、`WebSite` |
| 顧問個人頁 | `Person`（`worksFor` → Organization、`knowsAbout` = 專長、`areaServed` = 地區） |
| 文章、職缺主題文章、急救包文章 | `Article`（`author` → Person 或作者頁、`datePublished`、`dateModified`） |
| 落地頁、顧問目錄 | `ItemList`（顧問個人頁網址清單） |
| 有麵包屑的頁面 | `BreadcrumbList` |

- **不使用** `JobPosting`（FR-020a）；**不使用** `FAQPage`（Google 自 2023 年起只對政府與醫療網站顯示 FAQ 複合式結果，加了沒有效益）。常見問題仍以 h2/h3 的 HTML 呈現。
- 「結構化資料與畫面一致」：JSON-LD 與畫面用同一個資料物件產生；建置稽核比對 JSON-LD 中的 `name`／`headline` 與頁面的 h1。
- SC-007 的驗收：CI 用 zod schema 檢查必要欄位（自動）；上線前用 Google Rich Results Test 對每種頁面類型各抽一頁（人工，記錄在 quickstart）。

---

## R8. 標題長度的計算單位（FR-003）

**決策**：FR-003 的「標題 30–60 字元、摘要 70–160 字元」以**顯示寬度**計算：中日韓全形字元算 2、半形算 1。也就是中文標題約 15–30 字、中文摘要約 35–80 字。

**理由**：Google 依像素寬度截斷標題，中文字大約是英文字的兩倍寬。若以字數計，30 個中文字的標題已經會被截斷，且 001 `articles.title` 限制 60 字，兩者不衝突。

**待確認**：這是對 spec 文字的解讀，已在 plan 的「待業主確認」中列出；`site_settings` 中保留可調整的上下限。

---

## R9. 健康報表的計算位置（FR-031）

**決策**：在**後台瀏覽器中**即時計算。後台頁面 `/admin/seo` 以員工身分（RLS）讀取顧問、文章、落地頁、轉址、公司資訊，加上打包進後台的急救包內容，呼叫與建置相同的 `packages/core/seo` 純函式，產生報表。

**理由**：
- 報表反映「下一次建置會產生的結果」，與建置用的是同一套純函式（原則 V）。
- 不需要新的排程或資料表；不需要讓建置程序持有高權限金鑰。
- 渲染後稽核的「範本錯誤」會讓建置失敗，失敗原因在 Cloudflare 建置紀錄中查看，也會讓後台首頁顯示「最近一次建置失敗」（沿用 001 的建置狀態）。

**替代方案**：建置時把報表寫回資料庫 → 建置程序需要 secret 金鑰，擴大金鑰暴露面 → 否決。

---

## R10. 急救包文章頁的內容來源（FR-033～FR-035）

**決策**：
- 「狀況解釋、三步驟、回覆範本」**只有一個來源**：002 的 `widgets/panic-kit/content/zh-TW.json`（以及 002 R4 的試算表遠端內容）。文章頁在建置時讀同一份已驗證的內容輸出到 HTML，小工具也讀同一份 → 內容必然一致（SC-008a）。
- 延伸內容（情境延伸、常見錯誤回應、顧問實務觀察、常見問題）用**專欄系統**撰寫：`articles.article_type = 'first_aid'`、`situation_slug` 對應狀況。沿用作者、審核、送審檢查、AI 協作規則，不另做一套編輯工具（原則 III）。
- 網址 `/first-aid/{situation_slug}`；頁內放 `<panic-kit open="{slug}">`（002 深連結）。

**相依性**：`widgets/panic-kit` 目前尚未實作（repo 中沒有 `widgets/`）。003 的 US2 情境 7、FR-033～035 需等 002 完成；tasks 階段把這部分排在最後，或與 002 的實作排程對齊。

---

## R11. 顧問名片試算表新增欄位（FR-029、FR-029a）

**決策**：在 001 的名片試算表增加 5 欄（細節見 [contracts/consultant-sheet-delta.md](./contracts/consultant-sheet-delta.md)）：`experience`（專業經歷）、`years`（從業年資）、`credentials`（證照／學經歷，選填）、`representative_fields`（代表性媒合領域，選填）、`photo_alt`（選填）。沿用 001 的同步、驗證、中文錯誤寫回 `sync_status` 規則。
- `representative_fields` 經 001 的個資偵測（`packages/core/privacy`）檢查，出現疑似公司或人名時拒絕該欄並寫回原因（FR-029：不得出現候選人或客戶公司名稱）。
- 篇幅不足只影響收錄，**不**算同步失敗（顧問頁仍上線，FR-029a）。

---

## R12. 新增相依套件與免費額度（原則 I）

| 項目 | 費用 | 額度與用盡時的處理 |
|------|------|--------------------|
| `node-html-parser`（建置稽核） | 開源 MIT | 不適用 |
| Supabase 雲端 dev 專案 | 免費方案 | 500 MB；dev 只有虛構資料，用量很小；超過時 `db reset --linked` 清空 |
| Supabase 雲端 prod 專案 | 免費方案（001 已規劃） | 003 新增資料表僅數百列；用量檢查沿用 001 nightly（> 70% 提醒） |
| Cloudflare `_redirects` | 免費 | 2,000 條靜態規則；超過時合併舊規則，或改用 Worker 處理轉址 |
| Google Search Console | 免費 | 由業主帳號驗證（FR-032） |
| Lighthouse CI | 開源 | 已在 001 CI 中 |

結論：**不新增付費訂閱**。
