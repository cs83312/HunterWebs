# Implementation Plan: 心慌急救包

**Branch**: `002-panic-first-aid` | **Date**: 2026-09-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-panic-first-aid/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

「心慌急救包」讓上班族在遇到職場突發狀況時，用最多 2 次點擊取得三段式急救指引，依序是「狀況解釋 → 三步驟 → 回覆主管範本」，並能一鍵複製範本。

依照 Spec 的嵌入假設，這個功能做成一個**可嵌入任何頁面的獨立網頁元件**，細節見 [research.md R1](./research.md#r1-交付形式可嵌入的獨立元件)：

- **運作方式**：以對話層開啟，不換頁；關閉後還原原頁的捲動位置、焦點和網址 hash。
- **內容來源**：內建一份 JSON 作為後備，也可以從 Google 試算表讀取，讓管理者不需工程人員就能更新文案。
- **隱私**：元件只在頁面上發出匿名的 DOM 事件，是否送去分析工具由宿主頁面決定。

## Technical Context

**Language/Version**: TypeScript 5.x，編譯目標為 ES2020

**Primary Dependencies**:
- 執行期：無，使用原生 Custom Elements 和 Shadow DOM
- 開發期：Vite（library mode）、Vitest、happy-dom、Playwright、papaparse（在執行期解析試算表 CSV，約 7 KB gzip；若體積超標，改用自寫的輕量 CSV 解析器）

**Storage**:
- 內建的 `content/zh-TW.json`
- 可選的 Google 試算表 CSV（遠端內容）
- 瀏覽器 localStorage：只快取最近一次通過驗證的遠端內容，不存任何使用者資料

**Testing**: Vitest（單元測試）、Playwright（端到端測試，手機 360×640 和桌機視窗）、內容 lint 腳本（CI 關卡）

**Target Platform**:
- 常見瀏覽器的最新兩個版本（Chrome、Safari iOS 15 以上、Edge、Firefox）
- LINE 內建瀏覽器

**Project Type**: 可嵌入的前端網頁元件（library），並附一個示範用的宿主頁面

**Performance Goals**:
- 點選狀況後 1 秒內顯示指引（SC-007），實際目標是在本機 100ms 內完成畫面繪製
- IIFE 打包檔壓縮後不超過 30 KB

**Constraints**:
- 開關元件時不能換頁，也不能影響宿主頁面的 DOM 或 CSS
- 必須支援離線（內建內容）
- 事件中不能有個人資料
- 360×640 手機視窗下，選單不需捲動
- 可點擊區域至少 48 px
- 不能有任何付費服務

**Scale/Scope**:
- 5 個狀況加 1 份通用指引，每個狀況約 1–3 份範本
- 2 種畫面：選單、指引
- 繁體中文單一語系

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` 還是未填寫的範本，**沒有可以檢查的正式原則**，因此這項檢查不構成阻擋，結果為 PASS（沒有可違反的原則）。

在正式原則制定前，改用 001 規格中明確的營運限制作為暫定關卡：

| 暫定關卡 | 來源 | Phase 0 | Phase 1 設計後 |
|----------|------|---------|----------------|
| 不新增付費訂閱或伺服器 | 001 Assumptions／SC-009 | ✅ 以靜態檔案和免費試算表為主 | ✅ 不需要後端，contracts 中也沒有任何伺服器端點 |
| 不蒐集非必要的個人資料 | 001 FR-024、002 FR-016／FR-020 | ✅ 不需登入，也不送出任何資料 | ✅ [events.md](./contracts/events.md) 明確列出禁止出現的欄位 |
| 內容可以由非工程人員維護 | 001 FR-032、002 FR-019 | ✅ 使用 Google 試算表 | ✅ [content-schema.md](./contracts/content-schema.md) 定義試算表欄位和驗證失敗時的處理 |

**建議**：在執行 `/speckit-tasks` 之前先跑 `/speckit-constitution`，把上面三條寫成正式原則。

## Project Structure

### Documentation (this feature)

```text
specs/002-panic-first-aid/
├── plan.md              # 本文件
├── research.md          # Phase 0：技術決策 R1～R11
├── data-model.md        # Phase 1：內容資料模型與驗證規則
├── quickstart.md        # Phase 1：驗證指南與 15 個驗收情境
├── contracts/
│   ├── embed-api.md     # 嵌入屬性、全域 API、深連結、對宿主頁面的保證
│   ├── events.md        # 匿名使用紀錄事件
│   └── content-schema.md# JSON 與 Google 試算表格式
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2（由 /speckit-tasks 產生）
```

### Source Code (repository root)

```text
widgets/panic-kit/
├── package.json
├── vite.config.ts               # library mode：輸出 ES module 和 IIFE
├── content/
│   └── zh-TW.json               # 內建內容（文案由公司提供）
├── src/
│   ├── index.ts                 # 註冊 <panic-kit>、提供 window.PanicKit
│   ├── element.ts               # PanicKitElement：屬性、狀態機、開關、還原宿主頁面狀態
│   ├── views/
│   │   ├── menu.ts              # 狀況選單（包含「不在這裡」）
│   │   ├── guide.ts             # 三區塊指引、切換列、延伸入口、求助資訊
│   │   └── styles.ts            # Shadow DOM 樣式與 CSS 變數
│   ├── content/
│   │   ├── schema.ts            # 型別與驗證規則（字數、步驟數、填空數量）
│   │   ├── count.ts             # 字數計算（research R10）
│   │   ├── sheet-parser.ts      # 把試算表 CSV 轉成 ContentBundle
│   │   └── loader.ts            # 內建內容 → 快取 → 遠端內容的載入順序
│   ├── services/
│   │   ├── clipboard.ts         # 三層複製備援（research R6）
│   │   ├── deeplink.ts          # #panic/<slug> 的解析與還原（research R5）
│   │   ├── host-state.ts        # 背景捲動鎖、捲動位置和焦點還原
│   │   └── events.ts            # CustomEvent 與 dataLayer 發送
│   └── a11y/
│       └── focus-trap.ts
├── scripts/
│   └── validate-content.ts      # CI 用的內容 lint，也可以驗證遠端試算表
├── demo/
│   └── index.html               # 示範宿主頁面（含表單與長內容，用來測試原頁狀態保留）
└── tests/
    ├── unit/                    # schema、count、sheet-parser、deeplink、clipboard、events
    └── e2e/                     # Playwright：quickstart 情境 1～12
```

**Structure Decision**: 放在獨立的 `widgets/panic-kit/` 套件中，有自己的 `package.json` 和建置流程，和未來 001 網站的程式碼分開，可以自己建置、測試和發布。001 網站只要引用 `dist/panic-kit.iife.js`，再放一個 `<panic-kit>` 標籤就能使用。repo 根目錄目前只有文件，所以不需要調整既有結構。

## Phase 0 / Phase 1 產出

| 產出 | 內容摘要 |
|------|----------|
| [research.md](./research.md) | 11 項決策：元件形式、TS 加 Vite、測試策略、試算表內容來源（附跨網域讀取的 spike 與備案）、hash 深連結、三層複製、只發事件的追蹤方式、可及性、選單版面預算、字數規則、求助資訊 |
| [data-model.md](./data-model.md) | ContentBundle、Situation、FirstAidGuide、ReplyTemplate、GenericGuide、SupportInfo、UsageEvent、WidgetConfig，以及 UI 狀態機 |
| [contracts/](./contracts/) | 嵌入 API、事件、內容格式 |
| [quickstart.md](./quickstart.md) | 指令、15 個驗收情境（12 個自動化）、人工內容檢查 |

## Risks

| 風險 | 影響 | 對策 |
|------|------|------|
| 發布到網路的試算表 CSV 無法跨網域讀取 | 管理者無法即時更新文案 | 實作的第一個任務先做 spike 驗證；不行就改用 GitHub Actions 定時同步成 JSON（research R4） |
| LINE 內建瀏覽器禁止使用剪貼簿 | 複製失敗 | 三層備援，最後一層是手動複製（research R6），並做實機測試（quickstart 情境 15） |
| 文案超過字數限制，或結構不一致 | 違反 SC-006 | 內容 lint 同時在 CI 和執行期把關；遠端內容驗證失敗時整份不採用 |
| 5 個狀況的正式文案還沒撰寫 | 無法上線 | 先用佔位文案開發；正式文案列為上線前必須完成的內容任務 |

## Complexity Tracking

不適用：沒有違反任何原則的設計。
