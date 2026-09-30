# Red Baseline: 001-headhunter-platform

**Recorded**: 2026-09-28，在本機 Windows 上執行，**不是**在 CI 上執行，因為分支還沒推送。
**目的**：記錄所有測試都已寫好、可以被收集，並且因為「實作還不存在」而失敗。實作階段要把這份清單一項一項轉成綠燈。

## 各套件的結果

| 套件 | 指令 | 結果 | 失敗原因 |
|------|------|------|----------|
| core unit | `npm test -w packages/core` | 11 個檔案全部失敗 | `Cannot find module`：`matching/`、`schemas/`、`privacy/`、`scoring/`、`competency/`、`articles/` 都還沒實作 |
| web unit | `npm test -w apps/web` | 5 個檔案全部失敗 | `Failed to resolve import`：`src/lib/{booking,filter,source,analytics,draft}` 都還沒實作 |
| jobs unit | `npm test -w jobs` | 3 個檔案全部失敗 | `Cannot find module`：`ai-drafts/src/run`、`competency-suggest/src/run`、`importers/src/*` |
| web contract | `npm run test:contract -w apps/web` | 6 個檔案被擋下 | 缺少 `apps/web/.env.test`。本機 Supabase 無法啟動：Docker daemon 沒有執行，也還沒有 migrations |
| jobs integration | `npm run test:integration -w jobs` | 3 個檔案被擋下 | 和 contract 相同 |
| pgTAP | `npm run test:db` | 11 個檔案**尚未執行** | 需要 Docker 和 migrations；`seed.sql` 依賴的資料表還沒建立 |
| e2e | `npm run test:e2e` | 17 個檔案、118 個測試**都能被收集**（不含 `@slow` 時為 102 個） | 需要 `.env.test`、資料庫，以及可以建置的網站 |
| build-output | `npm run test:build-output` | 失敗 | `apps/web/dist` 不存在 |
| typecheck | `npm run typecheck` | 38 個 TS2307 錯誤，加上它們連帶造成的 TS7006 | 全部都來自缺少的實作模組，測試程式本身沒有型別錯誤 |

## 解除阻擋的順序（建議）

1. 啟動 Docker Desktop → 執行 `npx supabase start`。
2. 建立 `supabase/migrations/`，依照 data-model.md 建立三個 schema、各資料表、RLS、觸發器和函式。完成後 `supabase db reset` 就能載入 `seed.sql`。
3. 把 `supabase start` 輸出的金鑰填進 `apps/web/.env.test`（範本是 `.env.test.example`）。
4. 從 US1 開始實作，直到 T018–T031 全部轉為綠燈。

## 尚未在本機驗證的部分

- **pgTAP SQL 語法和 `seed.sql`**：要等 migrations 建好之後，才能第一次實際執行。
- **Playwright 的測試執行**：目前只驗證到測試能被收集，還沒有真正跑過任何一個測試。
