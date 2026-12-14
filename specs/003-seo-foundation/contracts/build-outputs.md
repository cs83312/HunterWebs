# Contract: 建置輸出與建置稽核

**依據**：FR-002、FR-004～FR-006、FR-018a、SC-004a | [research R3、R6](../research.md)

## 1. `dist/sitemap.xml`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://{site}/consultants/amy-lin</loc><lastmod>2026-12-01</lastmod></url>
  …
</urlset>
```

- 只列 `indexable = true` 的頁面；不列轉址來源、404、noindex 頁。
- `lastmod`：顧問 `content_updated_at`；文章 `content_updated_at ?? published_at`；落地頁 `updated_at`（核准時）；固定頁取其引用資料中最新的時間。
- 與頁面使用同一份 `site-graph`，不另外計算。

## 2. `dist/robots.txt`

```text
User-agent: *
Disallow: /admin
Disallow: /api
Sitemap: https://{site}/sitemap.xml
```

非正式網址（`SITE_URL` 不是正式網域，例如 preview 部署）時輸出 `Disallow: /`。

## 3. `dist/_redirects`

```text
/insights/old-slug  /insights/new-slug  301
```

- 由 `public.redirects` 產生；鏈狀壓平、循環則建置失敗。
- 讀不到資料庫時，使用快照中的轉址清單（原則 IV）。

## 4. `public/_headers`（靜態檔）

```text
/admin/*
  X-Robots-Tag: noindex, nofollow
/api/*
  X-Robots-Tag: noindex, nofollow
```

`/api/*` 由 Worker 回應，Worker 的 `json()` 輔助函式同樣加上這個標頭。

## 5. 建置稽核 `apps/web/scripts/seo-audit.ts`

在 `astro build` 之後執行（`npm run build` = `astro build && tsx scripts/write-redirects.ts && tsx scripts/seo-audit.ts`）。

| 檢查 | 對象 | 失敗條件 |
|------|------|----------|
| A1 h1 | 所有 HTML（含 noindex） | `<h1>` 數量 ≠ 1 |
| A2 標題階層 | 所有 HTML | 出現跳級 |
| A3 圖片 | 所有 HTML | `<img>` 沒有 `alt` 屬性；或 `alt=""` 但沒有 `role="presentation"` |
| A4 head | 可收錄頁 | 缺 `<title>`、description、canonical；canonical 與檔案路徑不一致 |
| A5 唯一性 | 可收錄頁 | title 或 description 重複 |
| A6 sitemap 一致 | sitemap ↔ HTML | sitemap 中的網址有 noindex，或可收錄頁不在 sitemap |
| A7 JSON-LD | 可收錄頁 | 無法解析、缺必要欄位（zod）、`headline`／`name` 與 h1 不一致 |
| A8 內部連結 | 可收錄頁 | 連到不存在的站內路徑 |
| A9 機密 | 所有輸出 | 沿用 001 T076（`test:build-output`） |

- 任一失敗 → 程序以非 0 結束 → Cloudflare 建置失敗、保留上一版。
- 輸出格式：每項一行，`[A1] /consultants/amy-lin: 找到 2 個 <h1>（範本：consultants/[slug].astro）`。
- A1～A3 對 noindex 頁也檢查，因為頁面結構只來自範本；A4～A8 只針對可收錄頁。
- **SC-004a 測試**：`apps/web/tests/unit/seo-audit.test.ts` 以 fixture HTML（多一個 `<h1>`）呼叫稽核函式，斷言失敗並指出 A1。
