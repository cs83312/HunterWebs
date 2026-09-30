# Contract: 匿名事件白名單（`/api/events`）

- **前提**：只有在訪客同意追蹤之後，才會送出事件（FR-025）。
- **共通欄位**：`type`、`ts`、`path`（不含 query），以及 `visitorId`、`sessionId`。每個事件的 `props` **只能**包含下表列出的欄位，出現其他欄位的事件整筆丟棄。

| type | 觸發時機 | props | 用於 |
|------|----------|-------|------|
| `page_view` | 每次載入頁面 | `{ pageKind: "home"\|"directory"\|"consultant"\|"assessment"\|"aptitude"\|"article"\|"article_list"\|"other", ref?: slug }` | 造訪數、點擊路徑（FR-023） |
| `filter_apply` | 顧問目錄套用篩選 | `{ regions: code[], specialties: code[], resultCount: int }` | 了解訪客在找什麼 |
| `booking_click` | 按下「預約服務」 | `{ consultant: slug \| "company", from: "card"\|"profile"\|"report"\|"aptitude"\|"article"\|"empty_filter"\|"panic_kit" }` | 各顧問的預約點擊數、廣告轉換（FR-008） |
| `assessment_start` | 回答第一題 | `{ setVersion: int }` | 問卷開始率 |
| `assessment_complete` | 問卷送出成功 | `{ setVersion: int, recCount: 0..3, withContact: bool }` | 問卷完成率（SC-003） |
| `aptitude_start` | 回答第一題 | `{ setVersion: int }` | |
| `aptitude_complete` | 測驗送出成功 | `{ setVersion: int }` | |
| `article_view` | 開啟文章頁 | `{ article: slug, category }` | 專欄關注度 |
| `article_read` | 捲動到文章 75% 的位置 | `{ article: slug }` | 閱讀深度 |
| `cta_click` | 按下文章中的行動按鈕 | `{ article: slug, target: "assessment"\|"directory" }` | FR-022 |
| `panic_kit` | 轉送 002 心慌急救包的事件 | `{ action: "open"\|"situation-select"\|"template-copy"\|"close", slug?, templateId? }` | 002 FR-020 |

- **格式限制**：`props` 中的每個字串值都必須是 slug 或代碼格式，也就是 `^[a-z0-9._-]{1,40}$` 或縣市代碼。不接受任何自由文字，這樣也能擋掉個資。
- **點擊路徑**：用同一個 `sessionId` 下 `page_view` 的先後順序來計算，儀表板只顯示出現次數最多的前 N 條路徑。
- **廣告歸因**：每個工作階段第一次載入頁面時，前端記下 UTM 參數（首次接觸），之後這個工作階段的所有事件都帶著同樣的 UTM 欄位，由 API 附加在每一列上。
