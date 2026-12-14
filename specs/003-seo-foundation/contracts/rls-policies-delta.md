# Contract: 新資料表權限（RLS）

**延伸**：[001 rls-policies.md](../../001-headhunter-platform/contracts/rls-policies.md) | 角色定義沿用 001：`anon`、`consultant`（staff.role）、`reviewer`（`can_review_articles`）、`admin`、`service_role`

## 權限矩陣

| 資料表 | anon 讀 | consultant | reviewer | admin | service_role |
|--------|---------|------------|----------|-------|--------------|
| `search_intents` | ✅ 全部 | 讀；新增／修改自己文章或落地頁的意圖 | 同 consultant | 全部 | 全部 |
| `landing_pages` | 只有 `status = 'published'` 的 `published_*` 欄位（經 view `public.landing_pages_public`） | 讀全部；新增；修改自己是作者且 `status ∈ (draft, published)` 的 `draft_*` | 上列 + 把別人的 `in_review` 改為 `published` | 全部 | 全部 |
| `redirects` | ✅ | 讀 | 讀 | 全部 | 全部 |
| `organization_profile` | ✅ | 讀 | 讀 | 修改 | 全部 |
| `external_profiles` | ✅ | 讀 | 讀 | 全部 | 全部 |
| `press_mentions` | ✅ | 讀 | 讀 | 全部 | 全部 |
| `author_profiles` | ✅ | 讀；修改自己那一列 | 同 consultant | 全部 | 全部 |
| `content_fingerprints` | ❌ | 讀 | 讀 | 讀 | 全部（nightly 寫入） |
| `consultants` 新欄位 | ✅（同 001 的公開欄位） | 讀 | 讀 | 讀（寫入只透過試算表同步） | 全部 |

## 必須通過的權限測試（pgTAP，`supabase/tests/11_seo_rls.sql`、`12_seo_workflow.sql`）

| # | 測試 | 預期 |
|---|------|------|
| S1 | anon 讀 `landing_pages_public` | 只看到 published 的列，看不到 `draft_*` |
| S2 | anon 直接讀 `landing_pages` | 0 列 |
| S3 | consultant 核准自己撰寫的落地頁 | 失敗（觸發器） |
| S4 | reviewer 核准他人撰寫的落地頁 | 成功，`published_*` ← `draft_*` |
| S5 | 非 reviewer 的 consultant 核准他人落地頁 | 失敗 |
| S6 | 兩篇文章寫入相同 `intent_key`（不同順序、全半形） | 第二筆失敗（unique） |
| S7 | `intent_key` 含大寫英文或 5 個詞 | 失敗（check） |
| S8 | consultant 修改 `organization_profile` | 失敗；admin 成功 |
| S9 | anon 讀 `content_fingerprints` | 0 列 |
| S10 | 為 `parent_id` 不為 null 的子專長建立落地頁 | 失敗 |
| S11 | 文章 `slug` 變更 | `redirects` 自動新增一列 |
| S12 | 文章 `insight_ai_generated = true` 時改為 `in_review` | 失敗 |
