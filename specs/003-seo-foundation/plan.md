# Implementation Plan: 三層 SEO 基礎（技術、內容、站外可信度）

**Branch**: `003-seo-foundation` | **Date**: 2026-12-12 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-seo-foundation/spec.md`；使用者補充：「在地端跑 Supabase 對本地電腦負載太重，改用雲端版本的 Supabase」

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

讓 HunterWebs 的公開頁面「抓得到、看得懂、答得好、可信」，並讓之後的專欄在送審前就通過內容 SEO 把關。

技術做法沿用 001 的架構，新增一層 SEO 邏輯：

- **技術 SEO**：可收錄頁面全部在建置時產生（Astro SSG），後台維持 CSR。網站地圖、robots、轉址、noindex 標頭都在建置時由資料產生（[research R2、R6](./research.md)）。
- **收錄判定與稽核**：`packages/core/seo` 的純函式在渲染前決定每頁是否可收錄（內容問題 → noindex）；渲染後稽核 `dist/`，可收錄頁面上仍有違規就讓建置失敗（範本問題 → 擋發布）（[R3](./research.md#r3-範本錯誤擋發布內容錯誤只設-noindex-的實作方式fr-018a)）。
- **內容 SEO**：新增「地區 × 專業大分類」落地頁（附審核流程）、職缺主題文章與急救包文章兩種文章類型、搜尋意圖對照表（資料庫層唯一）、相似度檢查。
- **站外 SEO**：公司資訊、外部平台、媒體與合作改由單一資料來源維護，輸出到頁尾、公司介紹頁與 JSON-LD。
- **開發環境**：本機改連雲端 Supabase dev 專案，正式環境用另一個雲端 prod 專案；CI 仍在 GitHub runner 上起本機 stack。破壞性測試加上安全鎖，永遠碰不到 prod（[R1](./research.md#r1-開發環境改用雲端-supabase取代本機-supabase-start)）。

## Technical Context

**Language/Version**: TypeScript（repo 目前為 `typescript ^7`）；SQL 為 Supabase Postgres 17（`config.toml` 的 `major_version = 17`，雲端專案建立時 MUST 選相同主版本）

**Primary Dependencies**:
- 既有：Astro 7（`output: 'static'`）、`@astrojs/cloudflare`、Preact、`@supabase/supabase-js`、zod、Supabase CLI、Wrangler
- 新增：`node-html-parser`（只在建置稽核使用）
- 相依功能：002 `widgets/panic-kit`（急救包內容與嵌入元件，尚未實作，見 R10）

**Storage**:
- Supabase 雲端專案兩個：`hunterwebs-dev`（開發）、`hunterwebs-prod`（正式）；CI 用 GitHub runner 上的本機 stack
- 新增資料表：`landing_pages`、`search_intents`、`redirects`、`organization_profile`、`external_profiles`、`press_mentions`、`author_profiles`、`content_fingerprints`；擴充 `consultants`、`articles`、`regions`、`site_settings`（見 [data-model.md](./data-model.md)）
- 002 內容 JSON（建置時讀取）

**Testing**: Vitest（`packages/core/seo` 純函式、固定情境）、pgTAP（新資料表的 RLS、意圖唯一性、落地頁審核觸發器）、Playwright（關閉 JS 讀頁、麵包屑、落地頁導覽）、建置稽核腳本（CI 關卡）、Lighthouse CI（SEO ≥ 95、a11y ≥ 90，SC-006）

**Target Platform**: 與 001 相同（Cloudflare 靜態資產與 Workers；手機與 LINE 內建瀏覽器為主）

**Project Type**: 既有網站應用程式的功能擴充（monorepo：`apps/web`、`packages/core`、`jobs`、`supabase`）

**Performance Goals**:
- 可收錄頁面維持 001 SC-010：手機 4G TTI ≤ 3 秒
- 送審 API 的 SEO 檢查在 Workers 免費方案 10ms CPU 內完成（相似度用 MinHash 簽章比對，R4）
- 建置稽核 + 相似度兩兩比對：數百頁內 ≤ 30 秒

**Constraints**:
- 不新增付費訂閱（原則 I）；dev／prod 剛好用完免費方案的 2 個專案
- 建置程序只用 anon／publishable 金鑰，不持有 secret 金鑰
- 破壞性測試 MUST NOT 連到 prod（R1 安全鎖）
- 落地頁上限 6 地區 × 4 大分類 = 24 頁
- 繁體中文單一語系

**Scale/Scope**: 可收錄頁面約 50～500 頁（顧問數十、文章數百、落地頁 ≤ 24、急救包 5、固定頁約 6）；後台新增 4 個畫面（落地頁、公司資訊、SEO 健康報表、轉址）

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

依照 `.specify/memory/constitution.md` **v1.0.0** 逐條檢查。

| 原則 | Phase 0 | Phase 1 設計後 |
|------|---------|----------------|
| I 零新增訂閱成本 | ✅ 雲端 Supabase dev／prod 皆為免費方案（每組織 2 個專案）；新增套件皆開源；Search Console 免費 | ✅ [R12](./research.md#r12-新增相依套件與免費額度原則-i) 列出每項額度與用盡處理；不使用 Supabase Branching（付費）；相似度不用付費嵌入 API |
| II 隱私預設 | ✅ 不新增任何個資欄位；dev 專案只放虛構資料 | ✅ `representative_fields`／顧問實務觀察經個資偵測；新資料表都在 `public`，不含個資；`private` 仍不出現在備份與 dev；破壞性測試安全鎖 |
| III 非工程人員可維護內容 | ✅ 顧問經歷用試算表、落地頁與公司資訊用後台 | ✅ [consultant-sheet-delta.md](./contracts/consultant-sheet-delta.md) 的中文錯誤訊息；[seo-checks.md](./contracts/seo-checks.md) 每項檢查都有中文修正說明；健康報表在後台可直接看到 |
| IV 資料來源故障不影響前台 | ✅ 全部 SSG + 001 快照機制 | ✅ 建置稽核失敗 → Cloudflare 保留上一版；dev 專案暫停時用快照建置；落地頁修改審核期間前台顯示上一個核准版本 |
| V 規格可驗證、權限可測試 | ✅ 收錄判定、意圖比對、相似度、送審檢查都是純函式 | ✅ 意圖唯一性與落地頁「作者不可核准自己」在資料庫層強制；[rls-policies-delta.md](./contracts/rls-policies-delta.md) 定義各角色允許與拒絕測試；quickstart 每條 FR/SC 都有驗收情境 |
| VI 行動優先與效能預算 | ✅ 不新增前端執行期相依 | ✅ JSON-LD 與 meta 都是靜態 HTML；Lighthouse SEO ≥ 95、a11y ≥ 90 列入 CI；麵包屑可點擊區域 ≥ 48px |

**基準技術棧檢查**：Supabase 仍是資料庫，只是開發環境從本機 Docker 改為雲端專案，不屬於「替換」，不需要修訂憲章；已在 research R1 記錄。

**結果**：全部通過，沒有需要特別說明理由的例外。

## 待業主確認（不阻擋 tasks，但影響驗收）

1. **標題長度單位**（R8）：FR-003 的 30–60 字元以「顯示寬度」計（中文字算 2），即中文標題約 15–30 字。
2. **雲端專案建立**：由誰的帳號建立 `hunterwebs-dev`、`hunterwebs-prod`（建議 prod 在業主的 Supabase 組織，dev 可在開發者自己的組織，各自都在免費額度內）。
3. **002 排程**：急救包文章頁（FR-033～035）需要 002 小工具先完成。

## Project Structure

### Documentation (this feature)

```text
specs/003-seo-foundation/
├── plan.md                     # 本文件
├── research.md                 # Phase 0：R1～R12
├── data-model.md               # Phase 1：新資料表、欄位擴充、狀態轉換、收錄判定規則
├── quickstart.md               # Phase 1：雲端 Supabase 開發環境設定與驗收情境
├── contracts/
│   ├── supabase-environments.md  # dev／prod／CI 環境、環境變數、安全鎖
│   ├── public-pages.md           # 可收錄頁面的網址、h1、meta、JSON-LD、麵包屑、連結規則
│   ├── build-outputs.md          # sitemap.xml、robots.txt、_redirects、_headers、建置稽核
│   ├── seo-checks.md             # 送審必要項目／建議項目與中文訊息、API 回應格式
│   ├── consultant-sheet-delta.md # 名片試算表新增欄位
│   └── rls-policies-delta.md     # 新資料表權限矩陣與權限測試
├── checklists/requirements.md
└── tasks.md                    # Phase 2（由 /speckit-tasks 產生）
```

### Source Code (repository root)

```text
packages/core/seo/                    # 新增：全部是純函式
├── intent.ts                         # normalizeIntent、intentKey、titleCoversIntent（FR-014a）
├── text-width.ts                     # 顯示寬度（R8）
├── similarity.ts                     # 3-gram Jaccard、MinHash 簽章（R4）
├── headings.ts / images.ts           # Markdown 標題階層、圖片 alt 檢查
├── article-checks.ts                 # FR-020／020a／021 必要與建議項目
├── link-graph.ts                     # FR-019 相關連結產生、入站／出站統計
├── indexability.ts                   # 收錄判定（含孤兒頁反覆計算）
├── jsonld.ts                         # Organization、Person、Article、ItemList、BreadcrumbList
└── page-meta.ts                      # 標題、摘要、canonical、OG
packages/core/tests/seo/              # 固定情境測試

apps/web/src/
├── lib/content.ts                    # 擴充：讀取落地頁、公司資訊、轉址、急救包內容
├── lib/site-graph.ts                 # 新增：把 content 組成「全站頁面清單 + 收錄判定」，所有頁面共用
├── components/seo/                   # Head（meta/canonical/OG/robots）、JsonLd、Breadcrumbs、RelatedLinks、AuthorBox
├── pages/
│   ├── headhunters/[region]/[category].astro   # 落地頁
│   ├── first-aid/[slug].astro                  # 急救包文章頁
│   ├── about.astro                             # 公司介紹頁
│   ├── authors/[slug].astro                    # 非顧問作者介紹頁
│   ├── sitemap.xml.ts / robots.txt.ts          # 預先產生
│   └── admin/seo.astro、landing-pages.astro、organization.astro、redirects.astro
├── components/admin/                 # SeoHealth、LandingPages、Organization、Redirects
├── server/articles-submit.ts         # 擴充：FR-020 檢查、意圖唯一、MinHash 比對
├── server/landing-submit.ts          # 新增：落地頁送審
└── public/_headers                   # /admin/*、/api/* noindex
apps/web/scripts/seo-audit.ts         # 建置後稽核（CI 關卡，R3）
apps/web/scripts/write-redirects.ts   # 建置時產生 dist/_redirects
apps/web/tests/support/env.ts         # 擴充：破壞性測試安全鎖（R1）

jobs/sheet-sync/                      # 擴充：新增 5 個欄位
jobs/nightly/                         # 擴充：更新 content_fingerprints

supabase/migrations/2026121200000x_*.sql  # 003 schema、RLS、觸發器、seed 資料（地區 slug、固定頁意圖）
supabase/tests/11_seo_*.sql            # pgTAP

.github/workflows/ci.yml              # 新增步驟：seo-audit；supabase start 維持不變
.github/workflows/db-migrate.yml      # 新增：手動觸發，對 prod 執行 supabase db push
apps/web/.env.test.example            # 改寫：以雲端 dev 專案為預設，本機 stack 為備案
```

**Structure Decision**: 沿用 001 的 monorepo。SEO 規則全部放在 `packages/core/seo`，讓建置（Node）、送審 API（Workers）、後台健康報表（瀏覽器）三處共用同一套純函式，結果一致、可以測試（原則 V）。`apps/web/src/lib/site-graph.ts` 是建置時唯一的「全站頁面清單」，每個頁面範本都從它取得自己的 meta、收錄狀態、麵包屑與相關連結，避免各頁自行判斷造成不一致。

## Phase 0 / Phase 1 產出

| 產出 | 內容摘要 |
|------|----------|
| [research.md](./research.md) | 12 項決策：雲端 Supabase 開發環境、SSG、兩段式收錄判定與稽核、相似度、意圖唯一性、sitemap／轉址、JSON-LD、標題寬度、健康報表、急救包內容來源、試算表新欄位、免費額度 |
| [data-model.md](./data-model.md) | 8 張新資料表、4 張擴充；落地頁與文章的狀態轉換；收錄判定規則表 |
| [contracts/](./contracts/) | 環境設定、公開頁面規則、建置輸出、送審檢查、試算表欄位、RLS |
| [quickstart.md](./quickstart.md) | 雲端 dev 專案設定步驟、驗收情境（對應 FR／SC） |

## Risks

| 風險 | 影響 | 對策 |
|------|------|------|
| 有人把 `.env.test` 指到 prod 後跑 e2e | 正式聯絡資料與事件被清空 | R1 安全鎖：雲端網址必須等於 `SUPABASE_DEV_PROJECT_REF` 才允許清空 |
| dev 專案閒置 7 天被暫停 | 本機建置／測試失敗 | 建置自動用快照；quickstart 寫明 Restore 步驟 |
| dev 與 prod 的 migration 不同步 | 正式環境缺欄位，建置失敗 | `db-migrate.yml` 部署前手動觸發；CI 每次從 migrations 全新建立資料庫，保證 migrations 本身可套用 |
| 002 小工具尚未實作 | FR-033～035 無法完成 | tasks 中排在最後一個使用者故事；其餘 SEO 功能不依賴 002 |
| 中文 3-gram 相似度對短文過於敏感 | 落地頁導言（300 字）互相誤判 | 門檻可調；固定情境測試以真實樣稿校準；比較前排除共用句型 |
| 回溯套用規則導致大量舊文章被 noindex | 上線初期收錄頁數下降 | 上線前先把 003 的 migration 套到 prod，在正式後台開啟健康報表（只讀、在瀏覽器計算、不觸發重建），預估影響並讓顧問先修正，再部署新版網站 |

## Complexity Tracking

> 無違反憲章的項目，不需要填寫。
