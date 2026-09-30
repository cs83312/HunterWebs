# Contract: 伺服器 API（`/api/*`，Cloudflare Workers）

- **API 的範圍**：只有**需要伺服器信任**的動作才走 API，包括計算配對、寫入個資、寫入事件和匯出。後台的讀寫一般用瀏覽器端的 supabase-js，由 RLS 控管（見 [rls-policies.md](./rls-policies.md)）。
- **共通規則**：
  - JSON UTF-8 格式。
  - 錯誤一律回傳 `{ "error": { "code": string, "message": string, "fields"?: {[field]: string} } }`，`message` 用繁體中文，可以直接顯示給使用者。
  - 公開端點都有速率限制，依 IP 雜湊計算；超過時回傳 `429 rate_limited`。
  - 所有端點都**不會**把請求內容寫入 log。

---

## POST `/api/assessments`（第二階段）

送出評估問卷，當場計算推薦並產生報告。

**Request**

```json
{
  "setId": "uuid",
  "answers": { "<questionId>": "value | value[] | number" },
  "contact": {
    "name": "王小明", "email": "a@b.com", "phone": null, "lineId": null,
    "consentVersion": "2026-10-01"
  },
  "source": { "utmSource": "fb", "utmMedium": "cpc", "utmCampaign": "semi-q4", "referrerHost": "facebook.com" }
}
```

- **`contact` 可以省略**：省略或設為 `null` 時，完全匿名。有提供時，`name`、`email`、`phone`、`lineId` 至少要填一個，而且 `consentVersion` 必須等於目前的條款版本（FR-014）。
- **`source` 的條件**：只有訪客同意追蹤時，前端才會帶上 `source`。
- **拒絕條件**：`answers` 的文字內容中如果偵測到 email 或電話格式，會回傳 `422 pii_in_answers`，要求使用者把這類資料移到聯絡欄位。

**Response 201**

```json
{
  "assessmentId": "uuid",
  "report": { "positioning": "…", "directions": ["…", "…"] },
  "recommendations": [
    { "slug": "amy-lin", "name": "林雅婷", "photoUrl": "…", "reasons": ["專精半導體・先進製程", "服務新竹"],
      "booking": { "lineUrl": "https://line.me/R/ti/p/@amy", "lineId": "@amy" } }
  ],
  "fallback": null
}
```

- **沒有顧問達到門檻時**：`recommendations` 是空陣列，`fallback` 為 `{ "reason": "目前沒有專長完全符合的顧問，建議先和公司顧問聊聊", "booking": { …公司官方 LINE… } }`（FR-013）。

**Errors**

| 狀態碼 | code | 說明 |
|--------|------|------|
| 422 | `missing_required` | `fields` 會列出漏填的題目 ID，讓前端標示出來（US2-3） |
| 422 | `consent_required` | 有填聯絡資料，但沒有勾選同意，或條款版本不對（US2-7） |
| 409 | `set_retired` | 問卷版本已經停用。前端應重新載入題目，並保留仍然適用的答案 |
| 503 | `store_unavailable` | 資料庫無法使用。前端保留作答草稿，並提示使用者稍後重試（邊界情況） |

**保證**：同樣的 `setId` 和 `answers`，在同樣的 `matching_config` 和顧問資料下，`recommendations` 的內容和順序永遠相同（FR-012）。

---

## POST `/api/aptitude`（第三階段）

送出性向測驗。

- **Request**：`{ "setId": "uuid", "answers": { "<questionId>": 1..5 } }`，不接受聯絡資料和來源資訊。
- **Response 201**：`{ "scores": { "<dim>": 0..100 }, "suggestedJobs": ["…", "…", "…"], "booking": { …公司官方 LINE… } }`。至少包含 3 個特質維度和 3 個建議職務類型（FR-015）。
- **錯誤**：和 `/api/assessments` 相同的 `missing_required`、`set_retired`、`store_unavailable`。

---

## POST `/api/events`

寫入匿名事件，第一階段開始使用。

- **Request**：`{ "visitorId": "uuid", "sessionId": "uuid", "events": [ { "type": "booking_click", "ts": "ISO8601", "path": "/consultants/amy-lin", "props": { … } } ] }`，每次最多 20 筆事件。
- **Response**：`204`。
- **驗證**：
  - `type` 和 `props` 必須符合 [events.md](./events.md) 的白名單，不符合的事件**直接丟棄**，其他事件照常寫入。
  - `path` 會先去掉 query 和 hash 再存。
- **同意**：前端只有在同意追蹤後才會呼叫這個 API，伺服器端不做額外判斷。

---

## POST `/api/exports`（管理者）

- **Auth**：`Authorization: Bearer <Supabase access token>`，而且該使用者在 `staff` 表中的角色必須是 `admin`。
- **Request**：`{ "kind": "daily_metrics" | "assessment_stats" | "aptitude_stats" | "b2b_report", "from": "YYYY-MM-DD", "to": "YYYY-MM-DD", "target": "sheet" | "csv" }`
- **Response**：
  - `target=sheet`：回傳 `200 { "sheetUrl": "…", "tab": "b2b_2026-10" }`，資料寫入公司指定的試算表（FR-036）。
  - `target=csv`：回傳 `200 text/csv`。
- **保證**：
  - 匯出的內容只有彙總後的數字。
  - `b2b_report` 會套用小數據遮蔽，小於門檻的數字顯示為「<5」（SC-008）。
  - 任何 `kind` 都**不能**匯出 `private` schema 的資料。

---

## POST `/api/articles/:id/submit`（顧問／管理者）

- **Auth**：必須是文章作者，或 `admin`。
- **行為**：
  1. 確認四個導讀段落都有內容。
  2. 確認來源至少 1 筆。
  3. 檢查每一個來源 URL：以 HEAD 請求為主，失敗時改用 GET；逾時 5 秒。
- **Response**：全部通過時，把文章狀態改成 `in_review`，回傳 `200`；有任何一個 URL 失敗，回傳 `422 source_unreachable`，並在 `fields` 列出失敗的來源（邊界情況）。

---

## 排程與內部掛鉤（不對外公開）

| 名稱 | 觸發方式 | 行為 |
|------|----------|------|
| `sheet-sync` | Cron 每 2 分鐘 | 讀顧問名片試算表 → 驗證 → 寫入 `consultants` → 有變更就呼叫網站的重新建置掛鉤；每一列的驗證結果寫回試算表的 `sync_status` 欄（見 [consultant-sheet.md](./consultant-sheet.md)） |
| `nightly` | Cron 每天 03:00（台北時間） | 彙總事件到 `daily_metrics`、清除 13 個月以前的事件、清除過期的聯絡資料、送出保持 Supabase 活躍的查詢、檢查 Supabase 用量並寫入 `site_settings.usage` |
| `publish-hook` | 資料庫的 webhook，在文章改成 `published` 時觸發 | 呼叫網站的重新建置掛鉤 |
| `backup`（GitHub Actions） | 每天一次 | 匯出資料表（`private` schema 除外）到 Google Drive，保留 30 份 |
| `ai-drafts`（GitHub Actions） | 手動或每週一次 | 產生文章草稿，存成 `draft` 並標記 `ai_assisted=true` |
