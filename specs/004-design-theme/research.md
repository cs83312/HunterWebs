# Research: 依 HunterWeb 設計規範更換網站主題

**Feature**: 004-design-theme | **Date**: 2026-12-14 | **Plan**: [plan.md](./plan.md)

現況：前台與後台的樣式集中在 `apps/web/src/styles/global.css`（214 行、約 60 個語意 class）；元件只用 class，寫死色碼只有 `BaseLayout.astro` 的 `theme-color`。所以換主題主要是「重寫 global.css＋調整少數版面」，不需要改元件邏輯。

---

## R1. Token 的來源與同步

**決策**：
- `HunterWeb 設計規範/` 資料夾提交進 repo，作為設計來源（目前是 untracked）。
- 建置時以 `apps/web/src/styles/tokens.css` 為準：內容與 `HunterWeb 設計規範/tokens.css` **逐字相同**，由 `npm run tokens:sync`（複製檔案）更新。
- 單元測試 `tokens-drift.test.ts` 比對兩份檔案，不一致就失敗（CI 關卡），避免有人只改其中一份。
- 專案需要與設計規範不同的地方（R3、R4），寫在 `global.css` 最前面的 `/* 專案覆寫 */` 區塊，每一條都註明原因，**不改 tokens.css**。

**理由**：設計規範資料夾是設計工具產生的（`@generated`），直接改它下一次匯出會被覆蓋；而路徑含空白和中文，不適合直接被 Vite import。複製＋漂移檢查最簡單，客戶換品牌色時只要重新匯出、跑一次 sync。

**替代方案**：
- 直接 `@import "../../../../HunterWeb 設計規範/tokens.css"`：路徑脆弱、設計資料夾移動就壞 → 否決。
- 由 `tokens.json` 產生 CSS 的建置腳本：設計工具已經產生 tokens.css，重做一次沒有價值 → 否決。

---

## R2. 字型載入（效能、隱私、授權）

**決策**：
| 用途 | 字型 | 載入方式 |
|------|------|----------|
| 標題（display） | Noto Serif TC 400 | **自架** `@fontsource/noto-serif-tc`（Google Fonts 的 unicode-range 分片，瀏覽器只下載頁面用到的字所在的分片）；`font-display: swap` |
| 內文、按鈕（sans） | Inter 400／500（拉丁字） | 自架 `@fontsource/inter`，只含 latin 子集 |
| 內文中文 | 系統字型：PingFang TC、Microsoft JhengHei、Noto Sans TC（若已安裝） | 不下載 |
| 後台代碼 | 系統等寬字型 | 不下載 |

- `--font-sans` 在專案覆寫中改為 `Inter, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif`（中文系統字優先於下載）。
- **不使用** 設計規範 `bundle.css` 第一行的 Google Fonts `@import`。

**理由**：
- **效能（原則 VI）**：Noto Sans TC 全字集數 MB，就算分片，內文會用到大量分片；內文改用系統中文字型，只有標題下載襯線字。標題字少，通常只需要幾個分片（每片約 20–40 KB）。
- **隱私（原則 II）**：Google Fonts CDN 會在訪客同意追蹤之前，把 IP 和瀏覽的頁面送給第三方；自架字型由 Cloudflare 提供，沒有第三方請求。
- **授權**：Noto 與 Inter 都是 SIL OFL，可商用與自架。設計規範已排除 Copernicus、StyreneB（Anthropic 授權字體，FR-009）。
- **成本（原則 I）**：fontsource 是開源套件，字型檔走 Cloudflare 靜態資產，免費。

**替代方案**：
- Google Fonts CDN：見上，隱私與效能 → 否決。
- 建置時依頁面文字做字型子集（glyphhanger／subset-font）：檔案最小，但每次內容更新都要重做子集，建置變慢，內容由試算表更新時容易漏字 → 否決，保留為效能不達標時的備案。

**實作結果（T057，2026-12-14）：已改採備案。** 只用 fontsource 分片時，Lighthouse 手機 TTI：`/` 5.0 s、`/consultants` 6.6 s、`/consultants/amy-lin` 4.1 s，Noto Serif TC 每頁下載 230–540 KB（遠超 150 KB），因為一個標題的二、三十個字就分散在 10～14 個分片。

改用 `apps/web/integrations/serif-subset.mjs`（`subset-font`，BSD-3-Clause，WASM，無原生編譯）：

- 每次 `astro build` 後，收集 `dist/client` 所有頁面中襯線元素（h1～h3、`.display-*`、`.wordmark`、`.avatar-fallback`）的字，以及 island 打包檔中靜態的 h1～h3 文字。
- 把 fontsource 每個分片縮成只含這些字，`unicode-range` 也縮成實際字碼，`@font-face` 內嵌到每頁 `<head>`。
- `fonts.css` 不再匯入襯線字；`astro dev` 時由整合注入完整的 fontsource 樣式。
- 內容更新本來就會觸發重新建置，所以新顧問姓名、文章標題會自動納入；仍漏掉的字退回 Georgia／系統襯線字，不會變成豆腐字。

結果：全站 180 字、15 個檔、共 52 KB；Lighthouse 手機 TTI `/` 1.9 s、`/consultants` 2.8 s、`/consultants/amy-lin` 2.0 s，a11y 0.98～1。`/consultants` 離 3 s 上限最近，日後在該頁加內容時要留意。

---

## R3. 可點擊區域 44px → 48px

**決策**：按鈕、輸入框、篩選分頁、導覽連結的最小高度維持 **48px**（設計規範為 44px）。寫在專案覆寫：`--control-height: 48px`。

**理由**：憲章原則 VI 要求可點擊區域至少 48px，現有 e2e（`a11y.spec.ts`）也檢查 48×48。憲章優先於設計規範（Governance）。

**視覺影響**：按鈕上下各多 2px，不影響設計調性。

---

## R4. 鍵盤焦點樣式

**決策**：焦點樣式 = `outline: 2px solid var(--coral-deep); outline-offset: 2px;` 外加設計規範的 `box-shadow: 0 0 0 3px var(--coral-ring)`（輸入框保留邊框變 `coral`）。深色區塊中改用 `outline-color: var(--on-dark)`。

**理由**：設計規範只用 `coral-ring`（25% 透明度的珊瑚色），在奶油底上對比約 1.3:1，不符合 WCAG 2.2「焦點指示 3:1」，鍵盤使用者看不清楚。`coral-deep` 在 canvas 上 4.9:1；`on-dark` 在 surface-dark 上 17:1 以上。

---

## R5. 保留現有 class API，重寫樣式

**決策**：
- 現有 class（`.btn-primary`、`.card`、`.tag`、`.chip`、`.notice-*`、`.consultant-card`…）**保留名稱**，樣式改為 token。元件、e2e 選擇器（`tests/e2e/SELECTORS.md`）都不需要改。
- 新增 class：`.section`、`.section--soft`、`.section--card`、`.section--dark`、`.cta-band`、`.badge`、`.badge--accent`、`.wordmark`、`.hero-split`、`.display-*`（直接用 tokens.css 的 typography class）。
- `.tag` 改為 Badge 的樣式（奶油膠囊）；`.reasons li` 同樣使用 Badge。
- 對照表見 [contracts/theme-classes.md](./contracts/theme-classes.md)。

**理由**：改動集中在 CSS，元件邏輯和測試穩定，風險最低。

**替代方案**：改用設計規範 `bundle.css` 的 `.hw-*` class 並全面替換元件中的 class → 牽動 13 個元件與全部 e2e 選擇器，沒有額外好處 → 否決。`bundle.css` 只作為參考實作。

---

## R6. LINE 預約按鈕的樣式

**決策**：
- 現有 `.btn-line`（LINE 綠底）改為一般按鈕樣式，**不再使用 LINE 綠**：
  - 顧問個人頁：「預約服務」是該頁主要動作 → 主要按鈕（`coral-deep`）。
  - 顧問目錄、推薦結果中的卡片：每張卡都有預約，若都用主要按鈕會違反「一個畫面最多一顆」 → 卡片上用次要按鈕；目錄頁的主要按鈕留給「開始評估」。
- 按鈕文字維持「預約服務」（e2e 與事件追蹤依賴此文字），旁邊的說明文字寫「透過官方 LINE 由公司轉介」。

**理由**：設計規範要求珊瑚色只留給主要動作，且每畫面一顆；LINE 綠會成為畫面上第二個強烈色。不使用 LINE 的標誌，所以不受 LINE 品牌規範對按鈕外觀的要求限制。

**待業主確認**：若業主希望保留 LINE 綠以提高辨識度，只需把 `.btn-line` 改回，不影響其他設計。

---

## R7. 頁面節奏與版面

**決策**：新增 `Section.astro`（`surface` 屬性：`canvas`、`soft`、`card`、`dark`）與 `CtaBand.astro`，各頁的區塊順序見 [contracts/page-rhythm.md](./contracts/page-rhythm.md)。
- 頁尾改為深色（`surface-dark`、`on-dark-soft` 文字）。
- 首頁主視覺：`hero-split` 6/6 分欄；右側深色卡為「推薦結果示意」，使用一位啟用中顧問的姓名與專長（建置時取得，沒有顧問時顯示「推薦結果會出現在這裡」），並標示「示意」。
- 評估結果（`AssessmentForm` 的報告區）包在深色區塊中。
- 建置後的節奏檢查：Playwright 讀取主要頁面的 `[data-surface]` 序列，斷言相鄰不重複、`cta-band` ≤ 1、最後一段為 dark（頁尾）。

**理由**：節奏是設計規範的核心，但要可以自動檢查（原則 V）。

---

## R8. 色彩對比的自動驗證

**決策**：`packages/core/theme/contrast.ts`（純函式，WCAG 相對亮度公式）＋ `theme-contrast.test.ts`：讀取 `tokens.css`，對 [data-model.md](./data-model.md#3-允許的前景背景組合) 列出的每一組前景／背景計算對比，小字組合 ≥ 4.5、大字（≥ 24px）與 UI 元件 ≥ 3。e2e 的 axe 檢查再覆蓋實際頁面。

**理由**：設計規範在說明中寫了對比數字（例如 `coral` 白字 3.3:1），但要在客戶換品牌色時自動擋下不合格的新色。

---

## R9. 文案調性（FR-010）

**決策**：
- `scripts/copy-lint.ts`：掃描 `src/**/*.astro|tsx` 中的中文字串，禁止「！」「!」（程式碼運算子除外，只檢查 JSX 文字與屬性值）、「立即」「限時」「搶」「最強」。CI 關卡。
- 現有 3 處「立即看到」改為「送出後就能看到」。
- 不檢查後台與資料庫內容（顧問簡介、文章由顧問撰寫，屬於內容審核範圍）。

---

## R10. 其他細節

| 項目 | 決策 |
|------|------|
| `<meta name="theme-color">` | `#faf9f5`（canvas） |
| favicon | 暫用 Noto Serif TC 的「H」SVG（`ink` 字、`canvas` 底）；客戶 Logo 提供後替換 |
| 字標 | `<a class="wordmark">HunterWebs</a>`，Noto Serif TC、`ink`；品牌名稱用 HunterWebs（spec Assumptions） |
| 深色模式 | 不做；維持 `color-scheme: light` |
| 陰影 | 只有 `.card:hover`（可點擊卡片）使用 `--shadow-hover`；其餘移除 |
| 002 panic-kit | Shadow DOM 中使用 `var(--canvas, #faf9f5)` 這種「token＋後備值」寫法；CSS 自訂屬性可以穿透 Shadow DOM，所以嵌入 HunterWebs 時自動一致，嵌入其他網站時用後備值 |
| 003 新頁面 | 麵包屑、作者區塊、落地頁使用本主題 class；003 tasks 排在 004 之後可直接套用 |
| 視覺回歸 | Playwright `toHaveScreenshot`，5 個頁面 × 手機／桌機，新主題完成後建立基準圖 |

## 結論

沒有新增付費服務；新增的相依套件只有 `@fontsource/noto-serif-tc`、`@fontsource/inter`（OFL 字型，開源）。

## R11 實作時發現的對比不足組合（2026-12-14）

**發現**：`theme-contrast.test.ts` 用真實 token 量測，以下 4 組低於 4.5:1，原本 data-model §3 列為允許：

| 前景 | 背景 | 對比 |
|------|------|------|
| `muted` | `surface-card` | 4.48 |
| `muted` | `surface-cream-strong` | 4.13 |
| `muted` | `coral-disabled` | 4.10 |
| `coral-deep` | `surface-soft` | 4.46 |
| `coral-deep` | `surface-card` | 4.19（卡片內連結） |
| `error` | `surface-card` | 4.01（問卷題目框內的錯誤訊息） |

**Decision**：不改設計規範的 token（R1：設計工具產生），改為限制用法：

- `.muted`、`.eyebrow`、表格標頭等次要文字在 `surface-card`、`surface-cream-strong` 底（卡片、`data-surface="card"`）上改用 `body`。
- 停用按鈕文字用 `body`（`body` on `coral-disabled` 合格）。
- 問卷題目框（`surface-card`）內的錯誤訊息改為 `ink` 文字加紅色狀態點，題目框本身有 4px `error` 左邊條。
- `surface-soft` 底（`data-surface="soft"`、`.notice`、`.consent`）與 `.card`、`.question`（`surface-card` 底）內的內文連結用 `ink` 加底線，不用 `coral-deep`。
- 測試把這 4 組列為「必須不合格」，防止有人把它們改回允許清單卻沒改 CSS。

**Rationale**：`body` 比 `muted` 深，視覺層次仍在（字級與字重區分），且全部 ≥ 4.5。

**Alternatives considered**：請設計工具把 `muted` 調深到 `#66645e` 左右 → 需要設計端重新產生，列為給業主／設計的建議，不阻擋本功能。
