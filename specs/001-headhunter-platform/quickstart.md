# Quickstart & Validation: HunterWebs 獵頭顧問平台

這份指南用來驗證功能是否完整可用。介面規格見 [contracts/](./contracts/)，資料規則見 [data-model.md](./data-model.md)，技術決策見 [research.md](./research.md)。

## 前置需求

- Node.js 22 以上、npm 11 以上
- Docker Desktop：Supabase 本機環境需要它
- Supabase CLI：`npm i -D supabase`，然後用 `npx supabase` 執行
- Playwright 瀏覽器：`npx playwright install chromium webkit`
- **選用**：一份測試用的 Google 試算表和一個服務帳號，用來驗證 sheet-sync 與匯出

## 本機啟動

```bash
npm install                       # 安裝所有 npm workspaces
npx supabase start                # 啟動本機的 Postgres、Auth、Storage
npx supabase db reset             # 套用所有 migration，並載入 supabase/seed.sql
                                  # 種子資料：5 位示範顧問、清單、問卷 v1、admin/consultant 測試帳號
cp apps/web/.env.example apps/web/.env   # 填入本機 Supabase 的網址和金鑰
npm run dev -w apps/web           # 啟動網站：http://localhost:4321（後台在 /admin）
```

**用本機檔案模擬試算表同步**（不需要 Google 帳號）：

```bash
npm run sync:sheet -w jobs -- --csv jobs/fixtures/consultants.sample.csv
```

## 自動化驗證

```bash
npm test                          # Vitest：配對（含 SC-004 的 20 組情境）、驗證、試算表解析、小數據遮蔽、計分
npm run test:db                   # pgTAP：rls-policies.md 中的 7 項權限測試
npm run test:e2e                  # Playwright：手機 390×844 和桌機 1280×800
npm run lhci -w apps/web          # Lighthouse：模擬手機 4G，TTI 必須 ≤ 3 秒（SC-010）
```

## 驗收情境

依交付階段分組；**自動**表示已涵蓋在 Playwright、Vitest 或 pgTAP 的測試中。

### 第一階段：顧問目錄與 LINE 預約（US1）

| # | 操作 | 預期結果 | 對應 |
|---|------|----------|------|
| 1.1 | 從首頁點進任一顧問，再按「預約服務」，並計算點擊次數 | 最多 3 次點擊；手機會開啟 `line.me` 的網址 | SC-001、FR-005（自動） |
| 1.2 | 在顧問目錄篩選地區「高雄」，再加上專業領域「半導體」 | 只顯示符合的顧問，並顯示符合的人數 | US1-1、US1-2（自動） |
| 1.3 | 選一組沒有任何顧問符合的篩選條件 | 顯示「目前無完全符合的顧問」，並提供「清除篩選」和「聯繫公司官方 LINE」 | US1-3（自動） |
| 1.4 | 用桌機視窗按「預約服務」 | 顯示 QR Code 和 LINE ID | FR-006（自動） |
| 1.5 | 在示範 CSV 中清空某位顧問的 `line_url` 後同步 | 這位顧問的按鈕改導向公司官方 LINE | 邊界情況（自動） |
| 1.6 | 在示範 CSV 中把某位顧問設為 `暫停` 後同步 | 這位顧問不出現在目錄中；他的個人頁顯示「目前暫停服務」，並導向公司官方 LINE | FR-034（自動） |
| 1.7 | 在示範 CSV 中填入 regions=「高熊」後同步 | 這一列沒有上線，網站維持舊資料；`sync_status` 顯示中文錯誤訊息 | consultant-sheet 規則 2（自動） |
| 1.8 | 同意追蹤後按一次預約 | `analytics.events` 新增一筆 `booking_click` 事件，而且 props 只有白名單中的欄位 | FR-008（自動） |
| 1.9 | 拒絕追蹤後瀏覽網站並按預約 | 網站功能正常，而且沒有寫入任何事件 | FR-025（自動） |
| 1.10 | 用真實試算表修改服務時間，開始計時 | 5 分鐘內在個人頁看到新的服務時間 | FR-035、US3 Independent（手動） |

### 第二階段：適性評估、顧問推薦、後台（US2、US3）

| # | 操作 | 預期結果 | 對應 |
|---|------|----------|------|
| 2.1 | 以「半導體製程、10 年、新竹」作答 | 推薦名單中至少有一位半導體＋新竹的顧問，並附推薦理由 | US2 Independent（自動） |
| 2.2 | 用同樣的答案送出兩次 | 兩次的推薦名單和順序完全相同 | FR-012（自動） |
| 2.3 | 漏填一題必填題就送出 | 標示出漏填的題目，已填的答案都還在 | US2-3（自動） |
| 2.4 | 填了 Email 但沒有勾選同意就送出 | 顯示 `consent_required` 的提示，無法送出 | US2-7（自動） |
| 2.5 | 不填任何聯絡資料就送出 | 看得到完整的報告和推薦 | US2-6（自動） |
| 2.6 | 留下聯絡資料送出後，分別用被推薦的顧問 A、沒被推薦的顧問 B 登入後台 | A 看得到這筆聯絡資料，B 看不到 | US2-8、FR-014a（自動＋pgTAP） |
| 2.7 | 用配對不到任何顧問的答案作答 | 報告推薦公司官方 LINE，並說明原因 | FR-013（自動） |
| 2.8 | 執行 SC-004 的 20 組固定情境 | 至少 18 組通過 | SC-004（自動；正確答案由業主提供） |
| 2.9 | 未登入就開啟 `/admin` | 被導向登入頁 | US3-4（自動） |
| 2.10 | 管理者在後台刪除一筆聯絡資料 | 聯絡資料消失，匿名的作答紀錄還在，並新增一筆稽核紀錄 | FR-014b（自動） |
| 2.11 | 找一位從未看過後台的顧問，請他自己更新名片並計時 | 10 分鐘內完成 | SC-006（手動） |

### 第三階段：測驗、專欄、儀表板、職能資料庫（US4～US7）

| # | 操作 | 預期結果 | 對應 |
|---|------|----------|------|
| 3.1 | 測驗做到一半重新整理頁面 | 可以從上次的進度繼續 | FR-016（自動） |
| 3.2 | 完成測驗 | 至少顯示 3 項特質分數和 3 個建議職務，並有「請顧問解讀」按鈕 | FR-015、FR-018（自動） |
| 3.3 | 送出一篇有失效來源連結的文章 | 回傳 `source_unreachable`，無法送審 | 邊界情況（自動） |
| 3.4 | 顧問嘗試自己發布文章；AI 文章的作者嘗試自己核准 | 兩者都被拒絕 | FR-021（pgTAP） |
| 3.5 | 已發布的 AI 文章 | 頁面標示「AI 協作撰寫、經 ○○ 審閱」，文末列出所有來源 | US5-4、FR-020（自動） |
| 3.6 | 用腳本模擬 100 次造訪：20 次開始問卷、10 次完成、5 次預約 | 儀表板的數字和模擬完全相同 | US6 Independent（自動） |
| 3.7 | 匯出 B2B 報告，並把某個細項的人數設為 3 | 報告中顯示「<5」，而且沒有任何姓名或聯絡方式 | SC-008（自動） |
| 3.8 | 用 `utm_campaign=x` 進站，然後按預約 | 這次預約歸屬到廣告活動 x | US6-2（自動） |
| 3.9 | 查詢示範職能「半導體製程整合工程師」 | 同時顯示台灣分類代碼、O\*NET 職業、技能清單和各項來源 | US7 Independent（自動） |
| 3.10 | 讓一筆 AI 建議維持 `pending` | 配對和測驗都不會引用這筆建議 | FR-029（自動） |

## 上線前與維運檢查（人工）

- [ ] 用真實試算表完成權限設定（見 [consultant-sheet.md](./contracts/consultant-sheet.md) 的權限設定檢查清單）
- [ ] 同意條款文字和保存期間已經業主確認
- [ ] 每位顧問的 LINE 連結都實際在手機上點過一次，確認有效
- [ ] O\*NET 的出處標示（CC BY 4.0）已經放在網站頁尾或職能相關頁面
- [ ] 確認 Supabase 保持活躍的機制和每日備份都有正常執行，並且在 Drive 中看得到最新的備份
- [ ] 確認 Claude API 的計費方式已經業主同意；業主不同意時，已關閉 `ai-drafts` 和 `competency-suggest`
