# Data Model: 心慌急救包

**Source**: [spec.md](./spec.md) Key Entities、FR-001～FR-020；字數規則見 [research.md R10](./research.md#r10-字數計算規則)

所有內容都是唯讀的靜態資料，本功能不會儲存任何使用者資料。

```text
ContentBundle 1 ── * Situation 1 ── 1 FirstAidGuide
                                  └─ * ReplyTemplate
ContentBundle 1 ── 1 GenericGuide（「我的狀況不在這裡」）
ContentBundle 1 ── 1 SupportInfo
UsageEvent：執行期事件，不儲存
WidgetConfig：嵌入時的設定，不儲存
```

---

## ContentBundle

整份內容資料，可能來自內建 JSON 或遠端試算表。

| 欄位 | 型別 | 規則 |
|------|------|------|
| `version` | string | 內容版本或更新日期，例如 `2026-09-28`，用來判斷快取是否過期 |
| `locale` | `"zh-TW"` | 本期固定為 zh-TW |
| `situations` | Situation[] | **恰好 5 筆**（FR-001），`order` 不可重複 |
| `generic` | GenericGuide | 必填（FR-004） |
| `support` | SupportInfo | 必填（FR-017） |

**整份驗證**：任何一個欄位驗證失敗，整份內容都視為無效，改用上一份有效的內容（快取或內建內容）。

## Situation（突發狀況）

| 欄位 | 型別 | 規則 |
|------|------|------|
| `slug` | string | 只能用 `^[a-z0-9-]{3,32}$` 的字元、不可重複，而且不可以是 `other`（`other` 保留給 GenericGuide），用於深連結 |
| `name` | string | 1–8 字，例如「進度被催」 |
| `hint` | string | 一句情境描述，**≤ 20 字**（FR-002） |
| `order` | int | 1–5，決定選單順序 |
| `guide` | FirstAidGuide | 必填 |
| `templates` | ReplyTemplate[] | **≥ 1 份**（FR-008） |

**預設的 5 筆 slug**（文案由公司撰寫）：

| order | name | slug |
|-------|------|------|
| 1 | 進度被催 | `deadline-push` |
| 2 | 犯錯自首 | `mistake-confess` |
| 3 | 聽不懂指令 | `unclear-instruction` |
| 4 | 多工卡住 | `multitask-stuck` |
| 5 | 被點名當機 | `called-out-freeze` |

## FirstAidGuide（急救指引）

| 欄位 | 型別 | 規則 |
|------|------|------|
| `whyPanic` | string | 說明為什麼會心慌（FR-006a） |
| `whatItMeans` | string | 說明這個狀況其實代表什麼（FR-006b） |
| `steps` | [string, string, string] | **恰好 3 步**（FR-007），每步 **≤ 40 字**，而且第一個字不能是標點符號 |

- **組合規則**：`whyPanic` 加上 `whatItMeans` 的總字數 **≤ 100**（FR-006）。
- **人工審核項目**：語氣是否平實、不說教（FR-010），以及步驟是否以動作動詞開頭（FR-007）。這兩項無法自動判斷，列在內容審核清單中。

## ReplyTemplate（回覆主管範本）

| 欄位 | 型別 | 規則 |
|------|------|------|
| `id` | string | 在同一個狀況內不可重複，例如 `formal`、`casual` |
| `tone` | string | 語氣標示，1–6 字，例如「正式」「口語」。只有 1 份範本時可以省略不顯示 |
| `text` | string | **≤ 120 字**（FR-008），可以換行 |

- **填空標記規則**：填空標記是符合 `/【[^【】]{1,10}】/g` 的片段，每份範本最多 **3 個**（FR-008）。範本中不可以出現沒有成對的 `【` 或 `】`。
- **複製內容**：複製到剪貼簿的文字等於 `text` 原文，保留填空標記（US2 Independent Test）。

## GenericGuide（通用冷靜指引，FR-004）

- **結構**：和 FirstAidGuide 相同，也需要 `whyPanic`、`whatItMeans` 和 3 個 `steps`。
- **額外欄位**：`lineUrl?`（string，可選）。有填時覆蓋 WidgetConfig 的 `line-url`。
- **深連結**：固定使用 `#panic/other`。
- **範本**：不提供回覆範本；指引最後放顧問聯繫入口。

## SupportInfo（求助資訊，FR-017）

| 欄位 | 型別 | 規則 |
|------|------|------|
| `text` | string | ≤ 60 字，例如「若緊張持續或很難受，可撥安心專線 1925（24 小時）」 |
| `phone` | string? | 撥號用號碼，例如 `1925`；會以文字形式顯示，並附上 `tel:` 連結 |

## UsageEvent（使用紀錄，FR-020）

這是執行期的 CustomEvent，元件不會儲存。完整格式見 [contracts/events.md](./contracts/events.md)。

| 欄位 | 型別 | 說明 |
|------|------|------|
| `type` | `open` / `situation-select` / `template-copy` / `close` | 事件類型 |
| `slug` | string? | 狀況 slug，或 `other` |
| `templateId` | string? | 只有 `template-copy` 事件會帶 |
| `source` | `launcher` / `deeplink` / `api` / `switch` | 進入方式 |
| `contentVersion` | string | 用於分析各版本文案的成效 |

**隱私**：事件中**禁止**出現任何使用者輸入、剪貼簿內容、網址 query 或識別碼。

## WidgetConfig（嵌入設定）

完整說明見 [contracts/embed-api.md](./contracts/embed-api.md)。

| 屬性 | 預設 | 說明 |
|------|------|------|
| `content-src` | 無 | 遠端內容的網址（試算表 CSV 或 JSON）；沒填時只使用內建內容 |
| `line-url` | 無 | 延伸行動的顧問或公司 LINE 連結（FR-018）；沒填時不顯示延伸入口 |
| `launcher` | `floating` | `floating`：顯示右下角浮動按鈕；`none`：不顯示按鈕，由宿主頁面自己放入口並呼叫 API |
| `analytics` | `events` | `events`：只發出 DOM 事件；`datalayer`：額外 push 到 `window.dataLayer` |

## 狀態轉換（元件 UI）

```text
closed ──open()──▶ menu ──select(slug)──▶ guide(slug) ──switch(slug2)──▶ guide(slug2)
  ▲                  │  ◀──back()────────────┘
  └──────close()/Esc─┴──────────────────────────────────────close()──┘
```

- **進入 guide(slug)**：有三個觸發來源——選單點選、深連結 `#panic/<slug>`，或呼叫 `open(slug)`。
- **未知 slug**：進入 `menu`，並提示「找不到這個狀況」。
- **關閉時**：還原原本的網址 hash、背景捲動位置，並把焦點還給入口按鈕。
