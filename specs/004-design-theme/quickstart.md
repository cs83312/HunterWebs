# Quickstart: 設計主題

**Feature**: 004-design-theme | 開發環境沿用雲端 Supabase dev 專案（[003 quickstart §0](../003-seo-foundation/quickstart.md#0-一次性設定雲端-supabase-dev-專案取代-npx-supabase-start)）

## 指令

```bash
npm run tokens:sync -w apps/web     # 設計規範 tokens.css → apps/web/src/styles/tokens.css
npm run dev -w apps/web             # http://localhost:4321
npm test                            # tokens-drift、theme-contrast、no-hardcoded-colors、copy-lint
npm run test:e2e                    # a11y（axe、48px、reduced motion）+ theme-rhythm
npm run lhci                        # 手機 TTI ≤ 3 秒、a11y ≥ 0.9
```

## 驗收情境

| # | 情境 | 預期 | 對應 | 方式 |
|---|------|------|------|------|
| Q1 | 修改設計規範的 `tokens.css` 但不執行 sync | `tokens-drift` 測試失敗 | FR-001 | 自動 |
| Q2 | 在 `global.css` 寫入 `color: #0f4c5c` | `no-hardcoded-colors` 失敗 | FR-001、FR-002、SC-001 | 自動 |
| Q3 | 對比測試 | data-model §3 的組合全部達標；禁止組合被判定不合格 | FR-005、SC-002 | 自動 |
| Q4 | 首頁、顧問目錄、顧問頁、評估、文章跑 axe | 0 個 serious／critical | SC-002 | 自動 |
| Q5 | 手機尺寸檢查所有按鈕與預約連結 | ≥ 48×48 | SC-004 | 自動（既有） |
| Q6 | 開啟減少動態效果 | 無轉場與動畫 | 憲章 VI | 自動（既有） |
| Q7 | 讀取各頁 `section[data-surface]` | 相鄰不重複、CTA 帶 ≤ 1、頁尾深色、主要按鈕 ≤ 1 | FR-004、FR-007 | 自動 |
| Q8 | 桌機 1280px 看顧問目錄；平板 800px；手機 390px | 3／2／1 欄 | FR-008 | 自動（截圖基準）＋人工 |
| Q9 | 首頁桌機 | 6/6 主視覺，右側深色推薦示意卡標示「示意」 | FR-007 | 人工 |
| Q10 | 標題字體 | Noto Serif TC、字重 400；內文為系統中文字型、行高 1.75 | FR-003 | 自動（computed style） |
| Q11 | 開啟 DevTools Network 載入首頁（未同意追蹤） | 沒有任何 `fonts.googleapis.com`／`fonts.gstatic.com` 請求；字型由本站提供 | 憲章 II | 自動（Playwright 監看請求） |
| Q12 | 封鎖字型檔後載入頁面 | 文字以系統字型立即顯示，沒有空白文字 | Edge Cases | 人工 |
| Q13 | Tab 鍵瀏覽首頁與深色頁尾 | 每個可聚焦元素都有清楚外框（淺色區塊珊瑚深色、深色區塊奶油色） | R4 | 人工 |
| Q14 | `copy-lint` | 前台沒有「！」「立即」「限時」 | FR-010 | 自動 |
| Q15 | 顧問卡與顧問頁 | 沒有電話、Email、個人 LINE；無照片時顯示首字頭像 | FR-011、US1 | 自動（既有 privacy-scan＋新斷言） |
| Q16 | 後台所有畫面 | 使用 token；焦點時 `coral` 框；錯誤訊息 `error` 色 | FR-012 | 自動（Q2）＋人工 |
| Q17 | LINE 內建瀏覽器開啟顧問頁 | 字型、顏色、版面與一般瀏覽器一致 | Edge Cases | 人工 |
| Q18 | Lighthouse 手機：首頁、目錄、顧問頁 | TTI ≤ 3 秒、a11y ≥ 0.9 | SC-003 | 自動 |
| Q19 | 業主檢視 5 個畫面 | 確認符合設計規範 | SC-005 | 人工 |
| Q20 | 002 panic-kit 嵌入首頁；再嵌入 002 的 demo 頁（沒有 tokens.css） | 在首頁與主題一致；在 demo 頁使用後備值、版面正常 | FR-013 | 自動（等 002 實作後啟用） |

## 驗收紀錄

| 日期 | 情境 | 結果 | 備註 |
|------|------|------|------|
| 2026-12-14 | Q9 首頁桌機 | 通過 | 截圖基準 `visual-visual-1-desktop-win32.png`：左右分欄，右側深色卡標示「推薦結果（示意）」 |
| 2026-12-14 | Q12 封鎖字型檔 | 通過 | 以 Playwright 攔截所有 `.woff/.woff2`：標題以後備字型立即顯示（`font-display: swap`），無空白文字 |
| 2026-12-14 | Q13 鍵盤焦點 | 發現問題後修正 | 淺色區塊外框 `coral-deep`、深色區塊 `on-dark`；**珊瑚 CTA 帶內的按鈕原本是 `coral-deep` 外框（在 `coral` 上約 1.5:1，幾乎看不見）**，改為 `ink`，並在 `theme-rhythm.spec.ts` 加自動測試 |
| — | Q17 LINE 內建瀏覽器 | 待人工 | 需要用手機 LINE 開啟顧問頁連結 |
| — | Q19 業主檢視 5 個畫面 | 待業主 | 截圖在 `apps/web/tests/e2e/theme-rhythm.spec.ts-snapshots/` |
| 2026-12-14 | Q18 Lighthouse | 通過（改採字型子集後） | 見 research R2「實作結果」：TTI 1.9／2.8／2.0 s，a11y 0.98～1 |
