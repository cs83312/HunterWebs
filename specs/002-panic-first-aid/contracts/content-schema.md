# Contract: 內容格式（內建 JSON ／ Google 試算表）

欄位規則和驗證條件以 [data-model.md](../data-model.md) 為準；這份文件只定義兩種**來源格式**。

## A. JSON 格式

用於內建的 `content/zh-TW.json`，以及 `content-src` 指向 `.json` 的情況。

```json
{
  "version": "2026-09-28",
  "locale": "zh-TW",
  "situations": [
    {
      "slug": "deadline-push",
      "name": "進度被催",
      "hint": "主管突然問進度、你還沒做完",
      "order": 1,
      "guide": {
        "whyPanic": "…",
        "whatItMeans": "…",
        "steps": ["…", "…", "…"]
      },
      "templates": [
        { "id": "formal", "tone": "正式", "text": "收到，目前進度約【完成比例】，預計【完成時間】交給您。" }
      ]
    }
  ],
  "generic": {
    "whyPanic": "…",
    "whatItMeans": "…",
    "steps": ["…", "…", "…"],
    "lineUrl": "https://lin.ee/…"
  },
  "support": { "text": "若緊張持續或很難受，可撥安心專線 1925（24 小時）", "phone": "1925" }
}
```

這份 JSON 的格式由 `src/content/schema.ts` 定義，JSON Schema 由它產生。

## B. Google 試算表格式

管理者編輯這份試算表，再用「檔案 → 共用 → 發布到網路 → CSV」發布。

一張工作表，**一列代表一筆資料**，第一列是欄位名稱。欄位名稱固定，順序可以不同。

| 欄位 | 說明 |
|------|------|
| `kind` | `situation` \| `template` \| `generic` \| `support` \| `meta` |
| `slug` | `situation`／`template` 必填；`generic` 固定為 `other` |
| `order` | 只用於 `situation` |
| `name` | 只用於 `situation` |
| `hint` | 只用於 `situation` |
| `why_panic` | 用於 `situation`／`generic` |
| `what_it_means` | 用於 `situation`／`generic` |
| `step_1` | 用於 `situation`／`generic` |
| `step_2` | 用於 `situation`／`generic` |
| `step_3` | 用於 `situation`／`generic` |
| `template_id` | 只用於 `template` |
| `tone` | 只用於 `template` |
| `text` | 用於 `template`（範本文字）或 `support`（求助文字） |
| `phone` | 只用於 `support` |
| `line_url` | 只用於 `generic` |
| `version` | 只用於 `meta`，填內容版本或日期 |

**對應規則**：

- 每個 `template` 列用 `slug` 對應到它的 `situation`。
- 同一個 slug 的多個 `template` 列，按列出的順序顯示。
- 空白列、以及 `kind` 空白的列都會略過（方便管理者用空列分隔區塊）。
- 如果沒有 `meta` 列，`version` 用內容的雜湊值代替。

**驗證失敗的處理**：解析後套用 data-model 的所有規則。只要有一條不符合，**整份內容都不採用**，改用上一份有效的內容，並在 console 列出所有錯誤（例如 `row 7: steps[2] 超過 40 字（43）`）。同一個驗證器也會在 CI 中執行（`npm run validate-content`）。
