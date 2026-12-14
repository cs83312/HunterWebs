# Research: 心慌急救包（002-panic-first-aid）

**Date**: 2026-09-28
**Input**: [spec.md](./spec.md)、[001 平台規格](../001-headhunter-platform/spec.md)（營運成本與 Google Sheets／LINE 限制）

每一項決策用同樣的格式記錄：決策、理由、評估過的替代方案。

---

## R1. 交付形式：可嵌入的獨立元件

- **Decision**: 做成一個**自帶樣式隔離的網頁元件（Web Component，使用 Shadow DOM）**，打包成單一個 JS 檔。任何頁面只要加一行 `<script>` 就能嵌入。元件包含一個固定入口按鈕和一個全螢幕／側邊的對話層（dialog），開啟與關閉都**不換頁**。
- **Rationale**:
  - Spec 的假設要求「獨立功能、可嵌入現有網頁、關閉後回到原頁且不遺失操作」。用對話層覆蓋、不換頁，是保住原頁狀態（表單輸入、捲動位置）最直接的做法。
  - Shadow DOM 讓元件的 CSS 不受宿主頁面影響，也不會污染宿主頁面。001 的網站技術棧還沒決定，所以元件不能綁定任何框架。
  - 單一靜態檔可以放在任何免費靜態主機或 CDN，符合 001「最大化節省伺服器與訂閱成本」的限制。
- **Alternatives considered**:
  - *獨立頁面（換頁）*：違反「關閉後不遺失原頁操作」的假設。
  - *iframe 嵌入*：樣式隔離好，但複製到剪貼簿、深連結、焦點管理、行動裝置高度都需要跨框架協調，比較複雜。
  - *React／Vue 元件*：會綁定宿主頁面的框架，而 001 的技術棧還沒定；打包體積也比較大。

## R2. 語言與建置工具

- **Decision**: 使用 TypeScript 5.x 和原生 Custom Elements（不用 UI 框架），以 Vite 的 library mode 輸出兩種格式：ES module 和 IIFE（讓一般 `<script>` 可直接載入）。
- **Rationale**: 畫面只有「選單＋指引」兩種，不需要框架。不用框架可以把打包檔控制在壓縮後 30 KB 以內，比較容易達成 SC-007（點選後 1 秒內顯示）。TypeScript 讓內容資料的型別和驗證規則可以共用。
- **Alternatives considered**: Lit（多一個依賴，但這個規模不需要它的好處）；純 JS（內容結構驗證缺少型別保護）。

## R3. 測試策略

- **Decision**:
  - **Vitest + happy-dom**：單元測試，涵蓋內容驗證規則、深連結解析、複製的備援流程、事件內容。
  - **Playwright**：端到端測試，使用 360×640 手機視窗和桌機視窗，驗證以下項目：
    - 選單不用捲動（FR-003）
    - 點擊次數（SC-002）
    - 真實剪貼簿行為（FR-011）
    - 深連結（FR-015）
    - 關閉後宿主頁面的表單內容仍在（嵌入假設）
  - **內容 lint**：一支會讓 CI 失敗的腳本，驗證字數、恰好 3 個步驟、填空數量等規則（SC-006）。
- **Rationale**: Spec 的核心驗收條件大多和版面、互動有關（不用捲動、點擊數、剪貼簿），必須在真實瀏覽器驗證。字數限制則適合用自動化檢查。
- **Alternatives considered**: Jest（ESM／TypeScript 設定比較繁瑣）；Cypress（對行動裝置視窗和剪貼簿權限的支援不如 Playwright）。

## R4. 內容來源與維護（FR-019）

- **Decision**: 內容分成兩層：
  1. **內建內容**：`content/zh-TW.json` 隨元件一起打包，所以內容**一定能顯示**，也能離線使用。
  2. **遠端內容（可選）**：元件的 `content-src` 屬性可以指向一份「發布到網路」的 Google 試算表（CSV）。元件開啟時在背景抓取，驗證通過後才替換內建內容，並把最近一次成功的結果快取在 localStorage。
  - 管理者只要編輯試算表就能更新文案，不需要工程人員。
  - 只要有任何一個狀況驗證失敗，**整份遠端內容都不採用**，繼續使用快取或內建內容，並在瀏覽器 console 發出警告。
- **Rationale**:
  - 001 已經指定 Google Sheets 作為輕量後台，這個做法和它一致，而且完全免費。
  - 001 的後台尚未建置；如果 002 依賴它，這個功能就無法獨立上線。
  - 有內建內容作為後備，可以滿足 edge case「網路不穩時仍可顯示」。
- **Risk / 待驗證**: 「發布到網路」的 CSV 網址能否跨網域讀取，需要在實作第一步用 spike 確認。如果不行，改用備案：GitHub Actions 每小時把試算表同步成靜態 JSON 並重新部署。管理者一樣只要編輯試算表，只是更新會延遲。
- **Alternatives considered**:
  - *等 001 後台*：會卡住上線時程。
  - *Headless CMS（Contentful 等）*：有訂閱成本，也違反 001 的限制。
  - *只用內建 JSON*：每次改文案都要工程人員，違反 FR-019。

## R5. 深連結與獨立網址（FR-015）

- **Decision**: 使用 URL hash：
  - `#panic` 開啟選單
  - `#panic/<slug>` 直接開啟某個狀況，例如 `#panic/deadline-push`
  - 元件載入時如果看到這類 hash，就自動開啟對應畫面。
  - 開啟與切換狀況時，用 `history.replaceState` 更新 hash；關閉時把 hash 還原成開啟前的值。
- **Rationale**: 改 hash 不會重新載入頁面，也不需要伺服器路由，任何靜態頁面都能用。用 replaceState 而不是 pushState，可以避免使用者按「上一頁」時在急救包裡繞圈、離不開原頁。
- **Alternatives considered**:
  - *Query string（`?panic=`）*：改寫會觸發重新載入，或需要伺服器配合。
  - *pushState 歷史紀錄*：慌亂時按上一頁的行為會變得難以預期。

## R6. 一鍵複製與備援（FR-011、FR-012）

- **Decision**: 依序嘗試三種方式：
  1. `navigator.clipboard.writeText`
  2. 失敗時，改用隱藏 textarea 加 `document.execCommand('copy')`
  3. 仍失敗時，把範本文字設成全選狀態，並用 aria-live 播報「請長按文字手動複製」
  - 複製成功時顯示「已複製」至少 2 秒。
- **Rationale**: 在非 HTTPS 頁面、部分 in-app 瀏覽器（例如 LINE 內建瀏覽器）、以及舊版 iOS 上，Clipboard API 會失敗。LINE 內建瀏覽器是這個產品的主要流量來源之一。
- **Alternatives considered**: 只用 Clipboard API（在 LINE 內建瀏覽器的失敗率高）。

## R7. 使用紀錄與隱私（FR-020）

- **Decision**: 元件**本身不送出任何網路追蹤請求**。它只在自己的元素上發出 CustomEvent：`panickit:open`、`panickit:situation-select`、`panickit:template-copy`、`panickit:close`，事件內容只有 slug、範本 id 和來源。宿主頁面依照自己的追蹤同意設定，決定要不要轉送到分析工具（例如 GA4 的 dataLayer）。另外提供 `analytics="datalayer"` 屬性，讓元件在同意已由宿主處理的前提下，直接 push 到 `window.dataLayer`。
- **Rationale**: 追蹤同意（001 的 FR-025）由宿主頁面統一管理，元件不重複實作。事件內容在設計上就不可能包含使用者貼上或修改的文字。
- **Alternatives considered**: 元件內建 GA 追蹤（需要處理同意設定，也和宿主頁面的追蹤設定重複）。

## R8. 可及性與慌亂情境下的易用性

- **Decision**:
  - 對話層使用 `role="dialog"`、`aria-modal`，並設計焦點陷阱；Esc 可以關閉，關閉後焦點回到入口按鈕。
  - 開啟時鎖住背景捲動，關閉時還原原本的捲動位置。
  - 點擊目標至少 48×48 px。
  - 尊重 `prefers-reduced-motion`，並支援淺色與深色主題。
  - 主要內容字級 17px 以上，行高 1.6。
- **Rationale**: 使用者在慌亂時手會抖、注意力會變窄，所以需要大按鈕、固定結構和最少的動畫。「還原捲動位置和焦點」是「不遺失原頁操作」的一部分。

## R9. 選單不捲動的版面預算（FR-003）

- **Decision**: 以 360×640 px 作為最小手機視窗。選單共 6 列：5 個狀況加「我的狀況不在這裡」。每列包含名稱（17px）和一句描述（14px），高度約 64px，共約 400px。加上標題列約 72px 和安全邊距，可以放進 640px 高度。描述超過 20 字時由內容 lint 擋下（FR-002）。
- **Rationale**: 把「不用捲動」轉成可以量測的版面預算，由 Playwright 驗證選單最後一列在視窗內。

## R10. 字數計算規則

- **Decision**: 字數 = 去除所有空白後的 Unicode 字元數（中文、英文字母、數字、標點各算 1 個）。填空標記整段都算進字數，例如【完成時間】算 6 個字。填空標記統一使用全形括號 `【…】`。
- **Rationale**: Spec 的字數限制（20／100／40／120）需要一個沒有歧義、可以自動檢查的定義。

## R11. 求助資訊

- **Decision**: 頁尾預設顯示「如果這份緊張持續很久或讓你很難受，可以撥打安心專線 1925（24 小時）」。這段文字屬於內容資料，可以在試算表中修改。上線前需要人工確認專線資訊正確。
- **Rationale**: 滿足 FR-017 與 edge case，同時保持低干擾。

---

**Unresolved NEEDS CLARIFICATION**: 無。R4 的跨網域讀取需要在實作初期用 spike 驗證，並已準備好備案。

## R12. 主題 token（來自 004-design-theme，FR-013）

**Decision**：panic-kit 的 Shadow DOM 樣式（`widgets/panic-kit/src/views/styles.ts`）MUST 使用 `var(--token, 後備值)` 寫法，後備值取自 `HunterWeb 設計規範/tokens.css`，例如：

- `var(--canvas, #faf9f5)`、`var(--surface-card, #efe9de)`、`var(--ink, #141413)`、`var(--body, #3d3d3a)`
- `var(--coral-deep, #a9583e)`（主要按鈕、連結）、`var(--on-primary, #ffffff)`
- `var(--font-display, "Noto Serif TC", Georgia, serif)`、`var(--font-sans, Inter, system-ui, sans-serif)`

**Rationale**：CSS 自訂屬性會穿透 Shadow DOM，嵌在 HunterWebs 頁面時自動跟主題一致；嵌在沒有 tokens.css 的第三方頁面時使用後備值，版面仍正常。

**注意**：對比限制沿用 004 research R11（例如 `surface-card` 底上的連結用 `ink`，不用 `coral-deep`）。驗收見 `specs/004-design-theme/quickstart.md` Q20（待 002 實作後啟用）。
