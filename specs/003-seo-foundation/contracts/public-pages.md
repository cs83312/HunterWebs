# Contract: 可收錄公開頁面

**依據**：FR-001～FR-019、FR-022～FR-023、FR-026～FR-029、FR-033～FR-035 | 資料：[data-model §3](../data-model.md#3-衍生資料不存資料庫由-packagescoreseo-計算)

## 1. 網址與頁面清單

| 類型 | 網址 | `<h1>` | 麵包屑 | JSON-LD |
|------|------|--------|--------|---------|
| 首頁 | `/` | 品牌主張 | — | Organization、WebSite |
| 顧問目錄 | `/consultants` | 找獵頭顧問 | 首頁 › 找獵頭顧問 | ItemList、BreadcrumbList |
| 顧問個人頁 | `/consultants/{slug}` | {姓名}｜{主要專長}獵頭顧問 | 首頁 › 找獵頭顧問 › {姓名} | Person、BreadcrumbList |
| 落地頁 | `/headhunters/{region_slug}/{category_code}` | {地區}{大分類}獵頭顧問 | 首頁 › 找獵頭顧問 › {地區}{大分類}獵頭顧問 | ItemList、BreadcrumbList |
| 專欄列表 | `/insights` | 產業專欄 | 首頁 › 產業專欄 | BreadcrumbList |
| 專欄分類 | `/insights/category/{category}` | {分類}專欄 | 首頁 › 產業專欄 › {分類} | BreadcrumbList |
| 文章（一般、職缺主題） | `/insights/{slug}` | 文章標題 | 首頁 › 產業專欄 › {分類} › {標題} | Article、BreadcrumbList |
| 急救包文章 | `/first-aid/{situation_slug}` | 文章標題 | 首頁 › 職場急救包 › {標題} | Article、BreadcrumbList |
| 作者介紹頁 | `/authors/{slug}` | {姓名} | 首頁 › 產業專欄 › {姓名} | Person、BreadcrumbList |
| 公司介紹頁 | `/about` | 關於 HunterWebs | 首頁 › 關於我們 | Organization、BreadcrumbList |
| 評估入口 | `/assessment` | （沿用 001） | 首頁 › 適性評估 | BreadcrumbList |
| 性向入口 | `/aptitude` | （沿用 001） | 首頁 › 性向測驗 | BreadcrumbList |

- 不收錄（永遠 noindex，且不在 sitemap）：`/admin/**`、`/api/**`、問卷作答與結果狀態（以 hash 或查詢參數呈現的結果頁）。
- `/first-aid` 列表頁：本期不建（不屬於任何搜尋意圖）；「職場急救包」麵包屑連到首頁的急救包區塊。若之後要建，MUST 先登記意圖。

## 2. 每頁 `<head>` 必須輸出

```html
<title>{title}</title>                                  <!-- 全站唯一；顯示寬度 30–60 -->
<meta name="description" content="{description}">       <!-- 全站唯一；顯示寬度 70–160 -->
<link rel="canonical" href="https://{site}{path}">      <!-- 無查詢參數、無結尾斜線 -->
<meta name="robots" content="noindex,follow">           <!-- 只有 indexable=false 時輸出 -->
<meta property="og:title|og:description|og:url|og:image|og:type|og:locale=zh_TW">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">…</script>
```

- `og:image`：顧問頁用顧問照片；其他頁用全站預設分享圖（1200×630，建置時產生，含頁面標題）。
- `<html lang="zh-Hant-TW">`。

## 3. 內容結構規則（FR-015～FR-017）

- 恰好一個 `<h1>`；之後 `h2`／`h3` 依序，不得從 h1 跳到 h3。
- 文章內文的 Markdown：段落已由範本輸出為 h2，作者在段落內只能使用 `###`（→ h3）與 `####`（→ h4，必須在 `###` 之後）。`#`、`##` 由送審檢查擋下（[seo-checks.md](./seo-checks.md)）。
- `<img>`：有意義的圖片 MUST 有非空 `alt`；裝飾圖 MUST `alt=""` 加 `role="presentation"`。
- 麵包屑：`<nav aria-label="麵包屑">` + `<ol>`，最後一項 `aria-current="page"`，不是連結。

## 4. 相關連結（FR-019；由 `link-graph.ts` 產生）

| 頁面 | 必須連出 |
|------|----------|
| 顧問頁 | 該顧問每個（地區 × 大分類）的可收錄落地頁；該顧問撰寫或審閱的文章（最多 6 篇，依日期新到舊） |
| 落地頁 | 符合的顧問頁；同地區其他大分類的落地頁；同大分類其他地區的落地頁；至少 1 篇同大分類文章；`/assessment` |
| 文章 | 作者頁（顧問頁或作者頁）；同分類其他文章（最多 3 篇）；對應大分類的落地頁（最多 3 頁） |
| 職缺主題文章 | 上列 + 該地區該專長的落地頁、服務該地區或專長的顧問（最多 3 位）、`/assessment` |
| 急救包文章 | 其他 4 篇急救包文章、`/consultants`、`/assessment` |

只連到**可收錄**的頁面；不可收錄的頁面不出現在其他頁的相關連結中（避免把權重導向 noindex 頁）。

## 5. 頁面元素

- **作者區塊**（文章、FR-022）：姓名、職稱、產業經驗年數、專長，連到作者頁；AI 協作時同時顯示審核者。
- **日期**（FR-023）：「發布於 YYYY-MM-DD」；有 `content_updated_at` 時加「最後更新 YYYY-MM-DD」，並用 `<time datetime>`。
- **職缺主題文章**：段落前固定顯示「本文為市場趨勢分析，實際職缺請洽顧問」；薪資段落附來源連結與資料時間。
- **急救包文章**：狀況解釋、三步驟、回覆範本直接寫在 HTML 中（不需要 JS）；頁內放 `<panic-kit open="{slug}">`，預設開啟該狀況（002 深連結）。
- **頁尾**：公司名稱、地址、電話（讀 `organization_profile`）、外部平台連結（讀 `external_profiles`，`rel="me noopener"`）。

## 6. 狀態碼

| 情況 | 回應 |
|------|------|
| 不存在的網址 | 404 + `404.astro`（有導覽，noindex） |
| `redirects` 中的網址 | 301 → `to_path` |
| 暫停的顧問 | 200，頁面顯示「此顧問目前暫停服務」，noindex |
| 不可收錄的落地頁 | 200 且 noindex（有顧問但沒有導言時）；沒有任何顧問時**不產生頁面**（404） |
