# Data Model: 三層 SEO 基礎

**Feature**: 003-seo-foundation | **Plan**: [plan.md](./plan.md) | 延伸 [001 data-model](../001-headhunter-platform/data-model.md)

所有新資料表都在 `public` schema，不含個人資料。權限見 [contracts/rls-policies-delta.md](./contracts/rls-policies-delta.md)。

---

## 1. 擴充既有資料表

### 1.1 `public.consultants`（延伸 001）

| 欄位 | 型別 | 規則 | 來源 |
|------|------|------|------|
| `experience` | text not null default '' | ≤ 1,500 字 | 試算表 `experience`（FR-029a） |
| `years_experience` | int null | 0–50 | 試算表 `years` |
| `credentials` | text not null default '' | ≤ 300 字，選填 | 試算表 `credentials` |
| `representative_fields` | text not null default '' | ≤ 200 字，選填；通過個資偵測 | 試算表 `representative_fields` |
| `photo_alt` | text null | ≤ 60 字 | 試算表 `photo_alt`；空白時建置用「{姓名}，{主要專長}顧問」（FR-016） |
| `content_updated_at` | timestamptz not null default now() | 只在 `sheet_row_hash` 改變時更新（觸發器） | sitemap `lastmod` |

> 「可收錄狀態」**不存欄位**：由 `indexability.ts` 依資料即時計算（建置與健康報表用同一個函式），避免存的狀態與實際不一致。

### 1.2 `public.articles`（延伸 001）

| 欄位 | 型別 | 規則 |
|------|------|------|
| `article_type` | enum `article_type` (`insight`, `job_topic`, `first_aid`) not null default `insight` | 001 既有文章皆為 `insight` |
| `description` | text not null default '' | 摘要說明；送審檢查顯示寬度 70–160（R8） |
| `intent_id` | uuid null → `search_intents.id` unique | 送審時必填（FR-020 #1） |
| `insight_md` | text not null default '' | 顧問實務觀察；≥ 150 字（FR-020 #7）；AI 草稿不得填入（FR-025） |
| `insight_ai_generated` | boolean not null default false | AI 草稿工作寫入時設 true；為 true 時送審擋下 |
| `faq` | jsonb not null default '[]' | `[{q, a}]`，選填（建議項目） |
| `content_updated_at` | timestamptz null | 作者勾選「實質更新」並核准後設定；畫面顯示「最後更新日期」（FR-023） |
| `situation_slug` | text null | `article_type = 'first_aid'` 時必填且唯一；對應 002 狀況 slug |
| `mistakes_md` | text not null default '' | 急救包：常見錯誤回應 |
| `salary_md` | text not null default '' | 職缺主題：薪資範圍參考 |
| `salary_source_url` | text null | 職缺主題：`^https://` |
| `salary_as_of` | date null | 職缺主題：資料時間 |
| `skills_md` | text not null default '' | 職缺主題：常見能力要求 |

**001 限制調整**：`summary_md`、`analysis_md`、`conclusion_md` 的「不可空白」check 改為「`article_type <> 'first_aid'` 時不可空白」。

**各類型的段落對應**（頁面輸出 h2 的順序）：

| 段落 | `insight` | `job_topic` | `first_aid` |
|------|-----------|-------------|-------------|
| `background_md` | 背景 | 市場概況與常見職缺類型 | 情境延伸說明 |
| 002 內容（建置時注入） | — | — | 狀況解釋、三步驟、回覆範本 |
| `summary_md` | 重點摘要 | 重點摘要 | （選填） |
| `salary_md` + 來源 | — | 薪資範圍參考 | — |
| `skills_md` | — | 常見能力要求 | — |
| `analysis_md` | 分析 | 分析 | （選填） |
| `mistakes_md` | — | — | 常見錯誤回應 |
| `insight_md` | 顧問實務觀察 | 顧問實務觀察 | 顧問實務觀察 |
| `conclusion_md` | 結論 | 結論 | （選填） |
| `faq` | 常見問題（選填） | 常見問題（選填） | 常見問題（必填） |

**最低篇幅**（存在 `site_settings`，管理者可調整）：`insight`／`job_topic` 內文 ≥ 1,500 字；`first_aid` ≥ 800 字（含注入的 002 內容）。

### 1.3 `public.regions`

| 欄位 | 型別 | 規則 |
|------|------|------|
| `slug` | text not null unique | `^[a-z-]{2,30}$`；落地頁網址用，例：`KHH → kaohsiung` |

### 1.4 `public.site_settings`（單列）

| 欄位 | 預設 | 用途 |
|------|------|------|
| `seo_similarity_threshold` | 0.60 | SC-005 |
| `seo_title_width_min` / `_max` | 30 / 60 | FR-003（顯示寬度） |
| `seo_description_width_min` / `_max` | 70 / 160 | FR-003 |
| `seo_min_article_chars` | 1500 | FR-020 #9 |
| `seo_min_first_aid_chars` | 800 | FR-034 |
| `seo_min_landing_intro_chars` | 300 | FR-013 |
| `seo_min_insight_chars` | 150 | FR-020 #7 |
| `seo_min_consultant_profile_chars` | 300 | FR-029a |
| `seo_review_after_months` | 12 | FR-024 |

---

## 2. 新資料表

### 2.1 `public.search_intents`（FR-014、FR-014a）

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid pk | |
| `keywords` | text not null | 使用者輸入的原文，例「高雄 半導體 獵頭」 |
| `intent_key` | text not null **unique** | 正規化後排序的關鍵字，以單一空白連接；check：2–4 個詞、無大寫英文、無前後空白 |
| `kind` | enum `intent_kind` (`find_consultant`, `industry_trend`, `job_topic`, `workplace_incident`, `static`) | |
| `owner_type` | enum (`article`, `landing_page`, `static_page`) | |
| `owner_ref` | text not null | 文章 id、落地頁 id，或固定頁路徑 |
| `created_at` | timestamptz | |

- unique (`owner_type`, `owner_ref`)：一頁只鎖定一個意圖。
- 急救包文章屬於 `article`，`kind = workplace_incident`；落地頁與急救包的意圖由系統產生（FR-014a 最後一點）。
- seed：首頁、顧問目錄、公司介紹頁三個 `static_page` 意圖。

### 2.2 `public.landing_pages`（FR-010～FR-013a）

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid pk | |
| `region_code` | text → `regions.code` | |
| `category_id` | uuid → `specialties.id` | MUST 是大分類（`parent_id is null`，觸發器檢查） |
| `intent_id` | uuid → `search_intents.id` unique | 建立時自動產生「{地區} {大分類} 獵頭」 |
| `draft_intro_md` | text not null default '' | 編輯中的導言 |
| `draft_faq` | jsonb not null default '[]' | 編輯中的常見問題 `[{q, a}]` |
| `draft_subspecialty_md` | jsonb not null default '{}' | `{specialty_code: md}`，子專長段落說明（FR-010） |
| `published_intro_md` | text null | 最近一次核准的版本（前台只讀這組） |
| `published_faq` | jsonb null | |
| `published_subspecialty_md` | jsonb null | |
| `status` | enum `article_status`（沿用：`draft`, `in_review`, `published`, `archived`） | |
| `author_id` | uuid → `staff.user_id` | |
| `reviewer_id` | uuid null → `staff.user_id` | MUST ≠ `author_id`（觸發器，沿用 001 FR-021） |
| `ai_assisted` | boolean not null default false | |
| `published_at` / `updated_at` | timestamptz | |

- unique (`region_code`, `category_id`)：每個組合最多一頁；總數上限 6 × 4 = 24。
- **狀態轉換**：

```text
draft ──送審（API 檢查通過）──▶ in_review ──核准（審核者≠作者）──▶ published
  ▲                                │                                  │
  └────────────退回────────────────┘                                  │
published ──編輯 draft_* 並送審──▶ in_review（前台仍顯示 published_*）──核准──▶ published（published_* ← draft_*）
published ──下架──▶ archived（網址 301 到 /consultants?region=…&specialty=…）
```

- 核准時，觸發器把 `draft_*` 複製到 `published_*` 並觸發重新建置（沿用 `/api/rebuild`）。

### 2.3 `public.redirects`（FR-006、Edge Cases）

| 欄位 | 型別 | 規則 |
|------|------|------|
| `from_path` | text pk | `^/`，不含查詢參數 |
| `to_path` | text not null | `^/`；不得等於 `from_path` |
| `reason` | enum (`slug_changed`, `archived`, `merged`, `manual`) | |
| `created_at` | timestamptz | |

- 觸發器：文章 `slug` 改變 → 新增 `slug_changed`；文章改為 `archived` → 新增 `archived`，指向同分類專欄列表（管理者可改成取代它的新文章）。
- 建置時把鏈狀轉址（A→B→C）壓平成 A→C，並偵測循環（循環 → 建置失敗）。

### 2.4 `public.organization_profile`（單列，FR-026、FR-027）

`legal_name`、`tax_id`（8 碼數字）、`address`、`phone`、`service_hours`、`line_url`（沿用 `site_settings.company_line_url`，不重複存）、`founded_on`（date）、`track_record_md`、`logo_path`、`updated_at`。

全站頁尾、公司介紹頁、Organization JSON-LD 都只讀這一列（FR-027 單一來源）。

### 2.5 `public.external_profiles`（FR-028）

`id`、`platform`（例：Google 商家、LinkedIn、104 企業頁）、`url`（`^https://`）、`sort_order`。

### 2.6 `public.press_mentions`（FR-030）

`id`、`title`、`outlet`、`published_on`（date）、`url`（`^https://`）、`summary`（≤ 200 字）。

### 2.7 `public.author_profiles`（FR-022）

非顧問作者（例：公司編輯）的介紹頁資料。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `user_id` | uuid pk → `staff.user_id` | 該員工沒有 `consultant_id` 時才可建立 |
| `slug` | text unique | `/authors/{slug}` |
| `display_name`、`title`、`bio_md` | text | `bio_md` ≥ 150 字 |
| `years_experience` | int | |
| `specialties` | text[] | |

### 2.8 `public.content_fingerprints`（R4）

| 欄位 | 型別 | 規則 |
|------|------|------|
| `page_path` | text pk | |
| `page_type` | text | `article`、`landing_page`、`consultant`… |
| `minhash` | int4[] | 長度 64 |
| `updated_at` | timestamptz | |

由 nightly 工作（secret 金鑰）與「核准發布」時更新；送審 API 只讀。

---

## 3. 衍生資料（不存資料庫，由 `packages/core/seo` 計算）

### 3.1 PageSeo（每個公開頁面一筆）

| 欄位 | 說明 |
|------|------|
| `path` | 正式網址（canonical） |
| `type` | `home`, `directory`, `consultant`, `landing`, `article_list`, `article_category`, `article`, `job_topic`, `first_aid`, `author`, `about`, `assessment_entry`, `aptitude_entry` |
| `title`、`description`、`ogImage` | |
| `h1` | |
| `intentKey` | 可為 null（例：專欄分類頁） |
| `breadcrumbs` | `[{name, path}]` |
| `outLinks` | 由 `link-graph.ts` 依 FR-019 產生 |
| `lastmod` | 內容更新時間 |
| `indexable` | boolean |
| `reasons` | 不可收錄的原因代碼清單（健康報表顯示中文） |

### 3.2 收錄判定規則（`indexability.ts`）

依序套用；任一條成立 → `indexable = false`，並記錄原因代碼：

| 代碼 | 適用頁面 | 條件 | 依據 |
|------|----------|------|------|
| `consultant_paused` | 顧問頁 | `status = 'paused'` | Edge Cases |
| `consultant_thin` | 顧問頁 | `char(bio + experience) < 300` | FR-029a |
| `consultant_missing_required` | 顧問頁 | 缺 `years_experience` 或專長 | FR-029a |
| `landing_no_consultant` | 落地頁 | 沒有啟用中、可列出的顧問 | FR-011(a) |
| `landing_no_intro` | 落地頁 | `published_intro_md` 為空 | FR-011(b)、FR-013a.4 |
| `article_checks_failed` | 文章 | 未通過 FR-020／020a 必要項目（外部來源可用性讀 `article_sources.check_ok`） | FR-024a |
| `duplicate_title` / `duplicate_description` | 全部 | 與其他可收錄頁相同（保留較早發布者） | FR-003 |
| `photo_alt_missing` | 顧問頁 | 有照片、無 `photo_alt`、且無主要專長可自動補 | FR-016、FR-018a |
| `too_similar` | 文章、落地頁 | 與較早發布的可收錄頁 Jaccard ≥ 門檻 | SC-005 |
| `orphan` | 全部 | 入站 < 2 或出站 < 2（只計算可收錄頁之間的連結；反覆計算至穩定） | FR-018 |

固定頁（首頁、顧問目錄、公司介紹頁、評估／性向入口頁）永遠可收錄；它們若違規，屬於範本錯誤（建置稽核擋下）。問卷作答過程與結果頁永遠 noindex。

### 3.3 健康報表列（`SeoHealthRow`，FR-031）

`path`、`type`、`indexable`、`reasons[]`（附中文說明與修正方式）、`needsReview`（文章已發布超過 12 個月，FR-024）、`inboundCount`、`outboundCount`；另外還有彙總數字：sitemap 網址數、不收錄頁面數。
