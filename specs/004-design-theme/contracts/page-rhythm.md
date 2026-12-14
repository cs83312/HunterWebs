# Contract: 頁面節奏

**依據**：FR-007、research R7 | 每個 `<section>` 帶 `data-surface`；頁尾固定 `dark`。

| 頁面 | 區塊序列（由上到下） | 主要按鈕（≤ 1） |
|------|----------------------|------------------|
| 首頁 `/` | canvas（hero-split：主標＋說明＋按鈕｜深色 reco-card） → card（三個步驟，奶油卡底上放 canvas 小卡） → canvas（產業觀點、性向測驗） → 頁尾 dark（不放 CTA 帶：與 hero「開始評估」重複，業主 2026-12-14 要求移除） | hero「開始評估」 |
| 顧問目錄 `/consultants` | canvas（標題＋篩選） → soft（顧問卡格線） → **cta-band**（「不確定找誰？」→ 開始評估） → 頁尾 | 無（卡片中的預約為次要） |
| 顧問個人頁 `/consultants/{slug}` | canvas（頭像、姓名 display-md、標籤、介紹、預約） → card（專長與服務地區、相關文章） → 頁尾 | 「預約服務」 |
| 評估 `/assessment` | canvas（說明＋問卷） → 結果出現後：dark（推薦結果，卡片 on-dark） → soft（下一步：看所有顧問、重新作答） → 頁尾 | 問卷「送出」；結果中的預約為 on-dark 次要 |
| 性向 `/aptitude` | canvas（測驗） → soft（結果） → 頁尾 | 「送出」 |
| 專欄列表、分類 | canvas（標題、分類分頁） → soft（文章清單） → 頁尾 | 無 |
| 文章 `/insights/{slug}` | canvas（標題、作者、內文 .prose 最寬 42em） → card（資料來源、相關文章） → **cta-band**（→ 開始評估） → 頁尾 | 無（CTA 帶除外） |
| 404 | canvas → 頁尾 | 「回到首頁」 |
| 後台 `/admin/**` | 不適用節奏：canvas 底，內容用 `.card`；頁尾為簡單的 `hairline` 分隔（非深色） | 每個畫面的儲存／送出 |

**自動檢查**（`tests/e2e/theme-rhythm.spec.ts`）：對上表前台頁面讀取 `main > section[data-surface]` 加上頁尾，斷言：相鄰不重複（含最後一個區塊與深色頁尾：最後區塊不得為 dark，因此評估結果後接 soft「下一步」，實作時發現原表格自相矛盾而修正）、`.cta-band` ≤ 1 且位於頁尾前、`.btn-primary:visible` ≤ 1。
