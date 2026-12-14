# Quickstart: 三層 SEO 基礎

**Feature**: 003-seo-foundation | 環境規則見 [contracts/supabase-environments.md](./contracts/supabase-environments.md)

## 0. 一次性設定：雲端 Supabase dev 專案（取代 `npx supabase start`）

1. 在 [supabase.com](https://supabase.com) 建立免費專案 `hunterwebs-dev`：區域選 Northeast Asia (Tokyo) 或 Singapore；Postgres 主版本 MUST 為 17。
2. 本機登入並連結（只需一次）：
   ```bash
   npx supabase login
   npx supabase link --project-ref <dev-ref>
   npx supabase projects list        # 確認目前 link 的是 hunterwebs-dev
   ```
3. 建立 schema 與虛構資料：
   ```bash
   npx supabase db reset --linked    # 只能對 dev！會重跑 migrations + seed.sql
   ```
4. Dashboard 設定（[contracts §4](./contracts/supabase-environments.md#4-雲端專案的一次性設定只在本機-stack-才會讀-configtoml-的項目)）：Auth Site URL `http://localhost:4321`、Redirect URLs `http://localhost:4321/**`；Data API exposed schemas 加上 `private`、`analytics`。
5. 把 `apps/web/.env.test.example` 複製成 `apps/web/.env.test`、`apps/web/.dev.vars.local`，填入 dev 的 URL、publishable 金鑰、secret 金鑰，以及 `SUPABASE_DEV_PROJECT_REF=<dev-ref>`。
6. 確認：
   ```bash
   npm run dev -w apps/web           # http://localhost:4321 顯示 seed 顧問
   ```

**日常**：有新 migration → `npx supabase db push`。想要乾淨資料 → `npx supabase db reset --linked`。專案被暫停（閒置 7 天）→ Dashboard 按 Restore。

**離線備案**：沒有網路時可以起精簡的本機 stack：`npx supabase start -x realtime,studio,imgproxy,inbucket,edge-runtime,logflare,vector,supavisor`，並把 `.env.test` 換成本機值。

## 1. 指令

```bash
npm test                                   # 單元測試（含 packages/core/seo 固定情境）
npm run build -w apps/web                  # astro build + _redirects + 建置稽核
npm run test:contract -w apps/web          # 連 dev 專案（安全鎖會先檢查網址）
npm run test:e2e                           # 連 dev 專案
npm run test:db                            # pgTAP；本機需要 Docker（pg_prove 容器）+ dev 專案啟用 pgtap，否則以 CI 為準
npm run lhci                               # SEO ≥ 95、a11y ≥ 90
```

## 2. 驗收情境

「自動」= CI 中執行；「人工」= 上線前執行一次並記錄結果。

### 環境（research R1）

| # | 情境 | 預期 | 方式 |
|---|------|------|------|
| E1 | `.env.test` 的網址改為非 dev 的雲端專案後執行 e2e | 測試在清空資料前中止，顯示中文說明 | 自動（單元測試） |
| E2 | CI 執行 | 仍使用 `supabase start`，不需要任何 dev 專案金鑰 | 自動 |
| E3 | 觸發 `db-migrate.yml`，`confirm` 不是 `prod` | 工作不執行 | 人工 |

### US1 技術 SEO

| # | 情境 | 預期 | 對應 | 方式 |
|---|------|------|------|------|
| T1 | Playwright 關閉 JS 讀每種公開頁面 | h1、title、description、主要內容、內部連結都存在 | FR-001、SC-001 | 自動 |
| T2 | 讀 `/admin`、`/admin/seo` | 有 `noindex`（meta 與 `X-Robots-Tag`）；不在 sitemap；robots.txt 排除 | FR-002、SC-002 | 自動 |
| T3 | 讀 `/consultants/not-exist` | 404 狀態 + 有導覽的錯誤頁 | FR-006 | 自動 |
| T4 | 讀 `/consultants/amy-lin?utm_source=line` | canonical = `https://{site}/consultants/amy-lin` | FR-004 | 自動 |
| T5 | 修改 seed 顧問簡介並重新建置 | sitemap 該網址 `lastmod` 更新 | FR-005 | 自動 |
| T6 | 每種頁面的 JSON-LD | 通過 zod 檢查；`name`／`headline` = h1 | FR-007、SC-007 | 自動 |
| T7 | Google Rich Results Test：顧問頁、文章、公司介紹頁、落地頁各一頁 | 0 錯誤 | SC-007 | 人工 |
| T8 | 修改文章 slug | 舊網址 301 到新網址 | Edge Cases | 自動 |
| T9 | 分享顧問頁網址到 LINE | 顯示標題、摘要、照片 | FR-008 | 人工 |

### US2 落地頁、職缺主題、急救包

| # | 情境 | 預期 | 對應 | 方式 |
|---|------|------|------|------|
| L1 | 「高雄 × 半導體」有啟用顧問、已核准導言 | `/headhunters/kaohsiung/semi` 可收錄，h1「高雄半導體獵頭顧問」 | FR-010、FR-011 | 自動 |
| L2 | 「台南 × 金融」沒有顧問 | 不產生頁面（404），不在 sitemap | FR-011 | 自動 |
| L3 | 有顧問但導言只是草稿 | 頁面 noindex | FR-011(b)、FR-013a.4 | 自動 |
| L4 | 兩個落地頁導言只換地名 | 第二篇送審被擋（R8） | SC-005 | 自動 |
| L5 | 落地頁上的連結 | 可預約顧問、評估入口、同地區其他大分類、同大分類其他地區、≥ 1 篇文章 | FR-012、FR-019 | 自動 |
| L6 | 「封裝測試」子專長 | 是高雄半導體頁中的 h2 段落，沒有獨立網址 | FR-010 | 自動 |
| L7 | 編輯已發布導言並送審 | 前台仍顯示舊版；核准後才更新 | FR-013a.3 | 自動 |
| L8 | 作者核准自己的落地頁 | 失敗 | FR-013a.2 | 自動（pgTAP S3） |
| L9 | 職缺主題文章頁 | 有「本文為市場趨勢分析…」、薪資來源與時間；無 JobPosting | FR-020a | 自動 |
| L10 | 關閉 JS 讀 `/first-aid/{slug}` | 讀到狀況解釋、三步驟、範本，且與 002 小工具內容一致；小工具預設開啟該狀況 | FR-033～035、SC-008a | 自動（需 002） |

### US3 頁面結構

| # | 情境 | 預期 | 對應 | 方式 |
|---|------|------|------|------|
| P1 | 建置稽核掃描 `dist/` | 每頁恰好 1 個 h1、無跳級、圖片皆有 alt | FR-015、FR-016、SC-003 | 自動 |
| P2 | 在顧問頁範本加入第二個 h1 後建置 | 建置失敗，訊息指出 A1 與範本 | FR-018a、SC-004a | 自動 |
| P3 | 讓某顧問改服務地區，使某落地頁入站連結 < 2 | 建置成功；該頁 noindex；健康報表列出「孤兒頁」 | FR-018、FR-018a、SC-004 | 自動 |
| P4 | 顧問照片沒有 `photo_alt` | alt =「{姓名}，{主要專長}顧問」 | FR-016 | 自動 |
| P5 | 顧問頁、落地頁、文章頁 | 有麵包屑，最後一項 `aria-current="page"` | FR-017 | 自動 |

### US4 專欄把關

| # | 情境 | 預期 | 對應 | 方式 |
|---|------|------|------|------|
| A1 | 草稿缺圖片 alt、只有 1 個站內連結、與既有文章高度相似 | 送審 422，列出 R4、R5、R8 三項中文修正說明 | US4 Independent Test | 自動 |
| A2 | 修正上述三項 | 送審成功 | FR-020 | 自動 |
| A3 | 意圖「半導體 高雄 人才趨勢」與既有「高雄 半導體 人才趨勢」 | R1 擋下並指出既有文章 | FR-014a | 自動 |
| A4 | 職缺主題文章出現「XX 股份有限公司 急徵」 | J2 擋下 | FR-020a | 自動 |
| A5 | 顧問實務觀察由 AI 草稿產生 | R7 擋下 | FR-025 | 自動 |
| A6 | 上線前已發布、缺顧問實務觀察的舊文章 | 可閱讀、noindex、列入健康報表；補齊並核准後恢復可收錄 | FR-024a、SC-008 | 自動 |
| A7 | 文章 `published_at` 為 13 個月前 | 健康報表「待檢視」列出 | FR-024 | 自動 |
| A8 | 文章頁 | 作者姓名、職稱、年資、專長，連到作者頁；AI 協作顯示審核者 | FR-022 | 自動 |

### US5 可信度

| # | 情境 | 預期 | 對應 | 方式 |
|---|------|------|------|------|
| O1 | 管理者修改公司電話 | 頁尾、公司介紹頁、Organization JSON-LD 同步變更 | FR-027 | 自動 |
| O2 | 新增外部平台 LinkedIn | 頁尾連結 + JSON-LD `sameAs` | FR-028 | 自動 |
| O3 | 新增媒體報導 | 公司介紹頁「媒體與合作」顯示，附原始連結 | FR-030 | 自動 |
| O4 | 顧問簡介＋經歷 180 字、未填年資 | 頁面可瀏覽與預約、noindex；試算表 `sync_status` 顯示缺少項目；仍在目錄與落地頁 | FR-029a | 自動 |
| O5 | 公司名稱、地址、電話與 Google 商家、LinkedIn、104 一致 | 一致 | US5 | 人工 |
| O6 | Search Console 驗證並提交 sitemap | 狀態為「成功」 | FR-032 | 人工 |

### 效能

| # | 情境 | 預期 | 對應 | 方式 |
|---|------|------|------|------|
| Q1 | Lighthouse 手機：首頁、顧問頁、落地頁、文章、急救包文章 | SEO ≥ 95、a11y ≥ 90、TTI ≤ 3 秒 | SC-006、FR-009 | 自動 |

上線後成效（SC-009～SC-011）在 Search Console 觀察，不列入驗收。
