# Data Model: HunterWebs 獵頭顧問平台

**Source**: [spec.md](./spec.md) Key Entities 與 FR；技術決策見 [research.md](./research.md)
**Database**: Supabase Postgres。資料分成三個 schema，用來隔離個資：

| Schema | 內容 | 誰可以存取 |
|--------|------|------------|
| `public` | 公開與營運資料 | 各表依 RLS 規則控管 |
| `private` | 個人資料（聯絡資訊） | **只有**管理者和被推薦的顧問，透過 RLS 控管 |
| `analytics` | 匿名事件與彙總數字 | 只能透過伺服器 API 寫入；查詢只能呼叫彙總函式 |

各表的存取權限見 [contracts/rls-policies.md](./contracts/rls-policies.md)。

```text
                         ┌──────────────┐
  Google 試算表 ──sync──▶│ consultants  │◀── staff (auth.users)
                         └──┬────────┬──┘
          consultant_specialties  consultant_regions
                 │                     │
            specialties            regions
                                       
 question_sets ─< questions      assessments ─< assessment_recommendations >─ consultants
       │                              │
 aptitude_results             private.contacts（0..1，需同意）

 articles ─< article_sources          analytics.events ──▶ analytics.daily_metrics
 occupations_tw ─┐
 onet_occupations┼─< competency_profiles ─< profile_items    placement_cases
                 └── ai_suggestions（pending → confirmed / rejected）
```

---

## 1. 顧問與分類（第一階段）

### `public.consultants`

資料來源是顧問名片試算表，由同步工作寫入，後台不直接修改這張表。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid PK | |
| `slug` | text unique | `^[a-z0-9-]{3,40}$`，用於個人頁網址（FR-004），**建立後不能改** |
| `name` | text | 1–20 字 |
| `photo_path` | text? | Supabase Storage 裡的檔案路徑。沒有照片時，網站顯示預設頭像 |
| `bio` | text | ≤ 300 字 |
| `service_hours` | text | ≤ 60 字，例如「週一至週五 10:00–19:00」 |
| `line_url` | text? | 必須符合 `^https://(line\.me\|lin\.ee)/`，格式不符時視為沒有填（FR-005） |
| `line_id` | text? | 桌機版和 QR Code 旁邊顯示的 LINE ID |
| `career_levels` | text[] | 顧問服務的職級，值來自 `junior`、`mid`、`senior`、`executive`，用於配對 |
| `status` | enum `active`／`paused` | `paused` 時，不出現在目錄、篩選和推薦中（FR-034） |
| `sort_order` | int | 目錄中的顯示順序 |
| `sheet_row_hash` | text | 同步工作用來判斷這一列有沒有變更 |
| `synced_at` | timestamptz | 最後一次同步的時間 |

### `public.specialties`

有階層的專業領域清單。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid PK | |
| `code` | text unique | 例如 `semi`、`semi.advanced-process` |
| `name` | text | 例如「半導體」、「先進製程」 |
| `parent_id` | uuid? FK | 最多兩層 |

選項清單由業主提供（業主版規格中的「第一階段開始前」事項）。

### `public.regions`

| 欄位 | 型別 | 規則 |
|------|------|------|
| `code` | text PK | 縣市代碼，例如 `TPE`、`HSZ`、`KHH` |
| `name` | text | 例如「台北市」 |

### 關聯表

- **`consultant_specialties`**：一位顧問對應多個專業領域，欄位為 `(consultant_id, specialty_id)`。
- **`consultant_regions`**：一位顧問對應多個服務地區，欄位為 `(consultant_id, region_code)`。

### `public.staff`

後台使用者（Admin User）。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `user_id` | uuid PK FK → `auth.users` | |
| `role` | enum `consultant`／`admin` | |
| `consultant_id` | uuid? FK | `role=consultant` 時**必填**，而且一位顧問只能對應一個帳號 |
| `can_review_articles` | bool | 可以把文章改成已發布（FR-021） |

### `public.site_settings`

只有一列的網站設定，包括：

- 公司官方 LINE 網址與 LINE ID（所有備援都導向這裡）
- 同意條款的目前版本與內文
- 小數據遮蔽的門檻（預設 5）
- 聯絡資料保存天數（預設 730 天）

---

## 2. 問卷、測驗與推薦（第二、第三階段）

### `public.question_sets`

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid PK | |
| `kind` | enum `assessment`／`aptitude` | `assessment` 是評估問卷，`aptitude` 是性向測驗 |
| `version` | int | 同一個 `kind` 的版本號不能重複 |
| `status` | enum `draft`／`published`／`retired` | 同一個 `kind` 同時**只能有一個** `published`；**`published` 之後題目不能修改** |
| `dimensions` | jsonb | 性向測驗專用：特質維度的定義，至少 3 個（FR-015） |
| `job_mapping` | jsonb | 性向測驗專用：特質組合對應的職務類型，至少 3 個（FR-015） |

### `public.questions`

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid PK | |
| `set_id` | uuid FK | |
| `order` | int | |
| `type` | enum `single`／`multi`／`likert5`／`region`／`specialty`／`years` | |
| `prompt` | text | 題目文字 |
| `options` | jsonb | 題目選項 |
| `required` | bool | |
| `maps_to` | text | 評估問卷用：這一題對應到配對的哪個輸入，例如 `specialty`、`region`、`years`、`direction`；性向測驗用：對應的特質維度代碼 |

### `public.matching_config`

只有一列，記錄配對用的權重和門檻（見 research R6），由管理者調整。

| 欄位 | 說明 |
|------|------|
| `w_specialty_exact` | 專業領域完全吻合的權重 |
| `w_specialty_parent` | 只有上層類別吻合的權重 |
| `w_region` | 服務地區吻合的權重 |
| `w_level` | 職級符合的權重 |
| `w_direction` | 職涯方向吻合的權重 |
| `w_competency` | 職能吻合的權重，本期為 0 |
| `min_score` | 推薦門檻，低於此分數不推薦特定顧問 |
| `max_recommendations` | 最多推薦幾位，預設 3 |
| `updated_at` | 更新時間 |

### `public.assessments`

評估問卷的作答（Assessment Response），**匿名**。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid PK | |
| `set_id` | uuid FK | 作答當時的題目版本 |
| `answers` | jsonb | **不含**任何聯絡資訊，這一點由 API 驗證 |
| `report` | jsonb | 產生的報告：職涯定位摘要、建議關注的職缺方向 |
| `fallback_to_company` | bool | 沒有顧問達到門檻時為 true（FR-013） |
| `source` | jsonb | 首次接觸的 UTM 與 referrer（R7）；訪客沒有同意追蹤時為 null |
| `created_at` | timestamptz | |

### `public.assessment_recommendations`

| 欄位 | 型別 | 規則 |
|------|------|------|
| `assessment_id` | uuid FK | |
| `consultant_id` | uuid FK | |
| `rank` | int | 1–3 |
| `score` | numeric | |
| `reasons` | text[] | 推薦理由，例如 `{"專精半導體","服務新竹"}` |

主鍵為 `(assessment_id, consultant_id)`。**這張表決定哪些顧問看得到聯絡資料。**

### `private.contacts`

聯絡資料與同意紀錄（Contact Consent），**只有這張表存放個人資料**。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid PK | |
| `assessment_id` | uuid FK unique | 一次作答最多對應一筆 |
| `name` | text? | |
| `email` | text? | |
| `phone` | text? | |
| `line_id` | text? | 以上四個欄位**至少要填一個** |
| `consent_version` | text | **必填**，而且必須等於送出當時 `site_settings` 的條款版本 |
| `consented_at` | timestamptz | **必填** |
| `last_interaction_at` | timestamptz | 用來計算保存期限 |
| `created_at` | timestamptz | |

- **刪除**：
  - 使用者要求刪除時（FR-014b），管理者**直接刪除整列**，不採用軟刪除，每次刪除都寫一筆稽核紀錄。
  - `assessments` 和 `assessment_recommendations` 保留，因為它們本來就是匿名資料。
- **自動清除**：pg_cron 每天刪除 `last_interaction_at` 早於保存天數的資料。
- **稽核紀錄**：`private.contact_audit` 記錄 `(contact_id, action, actor, at)`，只記錄動作，**不**複製任何個人資料。

### `public.aptitude_results`

性向測驗結果，去識別化。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid PK | |
| `set_id` | uuid FK | |
| `scores` | jsonb | 各特質維度的分數，至少 3 個維度 |
| `suggested_jobs` | text[] | 建議的職務類型，至少 3 個 |
| `created_at` | date | **只記錄日期**，降低被用來識別個人的可能 |

**沒有**任何訪客 ID 或來源欄位，所以測驗結果無法和其他資料串在一起、回推出是誰作答（US4-3）。

---

## 3. 產業專欄（第三階段）

### `public.articles`

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | uuid PK | |
| `slug` | text unique | |
| `title` | text | ≤ 60 字 |
| `category` | enum `tech`／`finance`／`management` | 科技／金融／管理層（FR-019） |
| `background_md` | text | 背景，**四段都必填**（FR-020） |
| `summary_md` | text | 重點摘要 |
| `analysis_md` | text | 分析 |
| `conclusion_md` | text | 結論與對求職者的意涵 |
| `author_id` | uuid FK → staff | |
| `ai_assisted` | bool | |
| `reviewer_id` | uuid? FK → staff | |
| `status` | enum `draft`／`in_review`／`published`／`archived` | |
| `published_at` | timestamptz? | |

**文章狀態的轉換規則**：

```text
draft ──送審（來源≥1 且全部連結檢查通過）──▶ in_review ──審核者核准──▶ published ──▶ archived
  ▲                                            │
  └──────────────── 退回（附原因）───────────────┘
```

- **發布條件**：改成 `published` 時，`reviewer_id` 必須是 `can_review_articles=true` 的使用者。如果 `ai_assisted=true`，審核者還不能是作者本人。這兩條由資料庫觸發器強制執行（FR-021）。
- **發布後**：會觸發網站重新建置。

### `public.article_sources`

| 欄位 | 型別 | 規則 |
|------|------|------|
| `article_id` | uuid FK | |
| `order` | int | |
| `title` | text | |
| `url` | text | 必須是 https |
| `last_checked_at` | timestamptz | |
| `check_ok` | bool | |

每篇文章至少要有 1 筆來源（SC-007）。

---

## 4. 流量分析（第三階段，事件蒐集從第一階段開始）

### `analytics.events`

引流事件（Tracking Event）。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | bigint identity | |
| `ts` | timestamptz | |
| `visitor_id` | uuid | 同意追蹤後才產生的隨機 ID，**不是**帳號 ID |
| `session_id` | uuid | |
| `type` | text | 必須在事件白名單中，見 [contracts/events.md](./contracts/events.md) |
| `path` | text | 只存路徑，**不含**網址 query |
| `props` | jsonb | 必須符合該事件類型的欄位白名單 |
| `utm_source` | text? | 首次接觸的來源 |
| `utm_medium` | text? | |
| `utm_campaign` | text? | |
| `referrer_host` | text? | 只存網域 |

- **保存期間**：13 個月，每天由排程清除過期資料。
- **禁止的內容**：`props` 中禁止出現 email、電話、姓名、答案文字。API 驗證時會直接拒絕。

### `analytics.daily_metrics`

每天彙總一次，長期保存。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `day` | date | |
| `metric` | text | 指標名稱，例如 `visits`、`assessment_start`、`assessment_complete`、`booking_click`、`article_view`、`aptitude_complete` |
| `dim_key` | text | 細分維度，例如 `campaign`、`consultant`、`article`、`region` |
| `dim_value` | text | |
| `value` | int | |

主鍵為 `(day, metric, dim_key, dim_value)`。

**B2B 報告**：從這張表產生，產生時套用小數據遮蔽，任何小於 `site_settings` 門檻的數字都顯示為「<5」。

---

## 5. 跨國職能資料庫（第三階段，只建架構）

| 表 | 用途 | 主要欄位 |
|----|------|----------|
| `occupations_tw` | 台灣職業分類 | `code` PK、`name`、`level`、`parent_code`、`source_version` |
| `onet_occupations` | O\*NET 職業 | `soc_code` PK、`title`、`title_zh?`、`onet_version` |
| `onet_elements` | O\*NET 的技能、知識、工作風格 | `(soc_code, element_id)`、`element_name`、`category`、`importance` |
| `competency_profiles` | 職能定義 | `id`、`job_title`、`tw_code` FK、`onet_soc` FK、`specialty_id?` FK、`status`（`draft`／`confirmed`） |
| `profile_items` | 職能項目 | `profile_id`、`kind`（`skill`／`trait`／`indicator`）、`name`、`weight`、`source`（`tw`／`onet`／`case`）、`source_ref` |
| `placement_cases` | 去識別化的成功案例 | `id`、`industry`、`job_title`、`level`、`key_skills[]`、`success_factors`、`year`。**這張表沒有任何識別欄位** |
| `ai_suggestions` | AI 比對建議 | `id`、`target`（`profile_mapping`／`profile_item`）、`payload` jsonb、`model`、`status`（`pending`／`confirmed`／`rejected`）、`decided_by?`、`decided_at?` |

- **哪些職能定義會被使用**：只有 `status=confirmed` 的職能定義，才會被配對與測驗的建議引用。
- **AI 建議的狀態轉換**：`ai_suggestions` 只能從 `pending` 變成 `confirmed` 或 `rejected`。確認之後，建議的內容會寫入 `profile_items`，並記錄 `source_ref` 為這筆建議（FR-029）。

---

## 6. 衍生規則總覽

| 規則 | 在哪裡強制執行 | 對應的需求 |
|------|----------------|------------|
| 顧問是 `paused` 或沒有有效 LINE 網址時，改導向公司官方 LINE | 建置階段產生靜態頁面時 | FR-005、FR-034、邊界情況 |
| 有填聯絡資料時必須勾選同意 | 前端表單、`/api/assessments`，以及資料表的 NOT NULL 限制 | FR-014 |
| 聯絡資料只有管理者和被推薦的顧問看得到 | `private.contacts` 的 RLS | FR-014a |
| 儀表板和報告只使用彙總資料 | analytics schema 權限，以及彙總函式 | FR-024、SC-008 |
| AI 產生的內容必須經人工確認才生效 | 文章狀態觸發器、`ai_suggestions` 的狀態規則 | FR-021、FR-029 |
| 同樣的輸入得到同樣的推薦 | 配對純函式和固定測試資料 | FR-012、SC-004 |
