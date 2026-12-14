# Implementation Plan: 依 HunterWeb 設計規範更換網站主題

**Branch**: `004-design-theme` | **Date**: 2026-12-14 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-design-theme/spec.md`；設計來源 `HunterWeb 設計規範/`（tokens.css、tokens.json、5 個元件說明）

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

把網站從現在的「藍綠色、白卡片加陰影」主題，換成設計規範的「人物誌」風格：暖奶油底、Noto Serif TC 襯線大標、珊瑚色主要動作、深色推薦結果區塊與頁尾。

做法（細節見 [research.md](./research.md)）：

- **Token**：設計規範的 `tokens.css` 原封不動複製進網站，並以測試檢查兩份不漂移；本專案必須不同的地方（48px 點擊區、焦點樣式、中文系統字）集中寫在「專案覆寫」區塊（R1、R3、R4）。
- **CSS**：重寫 `global.css`，**保留現有 class 名稱**，元件程式和 e2e 選擇器幾乎不用改（R5）。
- **版面**：新增 `Section`、`CtaBand` 元件，首頁改為 6/6 主視覺加深色推薦示意卡，頁尾改深色（R7）。
- **字型**：自架 Noto Serif TC（只用在標題）與 Inter；中文內文用系統字型，不使用 Google Fonts CDN（R2）。
- **驗證**：色彩對比單元測試、寫死色碼檢查、頁面節奏 e2e、文案調性檢查、axe 與 Lighthouse（R8、R9）。

## Technical Context

**Language/Version**: TypeScript、CSS（Astro 7 元件樣式與全域 CSS）

**Primary Dependencies**: 既有 Astro 7、Preact；新增 `@fontsource/noto-serif-tc`、`@fontsource/inter`（OFL 字型，自架）

**Storage**: N/A（無資料庫變更）

**Testing**: Vitest（`tokens-drift`、`theme-contrast`、`no-hardcoded-colors`、`copy-lint`）；Playwright（既有 a11y／axe、48px 檢查，新增 `theme-rhythm.spec.ts` 與截圖基準）；Lighthouse CI（a11y ≥ 0.9、TTI ≤ 3 秒，既有）

**Target Platform**: 與 001 相同；LINE 內建瀏覽器、手機為主

**Project Type**: 既有網站的樣式與版面改版（`apps/web`），附少量 `packages/core` 純函式

**Performance Goals**: 首頁、顧問目錄、顧問頁手機 TTI ≤ 3 秒（不退步）；標題字型分片每頁合計 ≤ 150 KB（woff2）

**Constraints**: 憲章 VI 48px 點擊區；不引入第三方字型 CDN；只做淺色主題；不改功能與文案以外的行為

**Scale/Scope**: 1 個全域 CSS（約 214 行重寫）、2 個 layout、約 10 個前台頁面、13 個 Preact 元件（多數只需移除行內 style）、2 個新 Astro 元件

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

依 `.specify/memory/constitution.md` v1.0.0：

| 原則 | Phase 0 | Phase 1 設計後 |
|------|---------|----------------|
| I 零新增訂閱成本 | ✅ 字型為 OFL 開源、自架於 Cloudflare | ✅ 新增相依只有兩個 fontsource 套件 |
| II 隱私預設 | ⚠ 設計規範 `bundle.css` 從 Google Fonts CDN 載入字型 → 同意前就會對第三方送出請求 | ✅ R2：改為自架，前台沒有第三方字型請求；quickstart 以網路紀錄驗證 |
| III 非工程人員可維護內容 | ✅ 不影響試算表與後台編輯流程 | ✅ 客戶換品牌色時，只要重新匯出 tokens 並執行 `tokens:sync` |
| IV 資料來源故障不影響前台 | ✅ 純樣式；首頁推薦示意卡在沒有顧問資料時有預設文字 | ✅ 字型載入失敗時以系統字型顯示（`font-display: swap`） |
| V 規格可驗證、權限可測試 | ✅ 對比計算為純函式 | ✅ 每條 FR／SC 對應到 quickstart 的自動或人工情境 |
| VI 行動優先與效能預算 | ⚠ 設計規範按鈕／輸入框 44px 低於 48px；設計規範的焦點外圈對比不足 | ✅ R3 提高到 48px、R4 加上 3:1 焦點外框；字型只在標題下載；Lighthouse 預算不變 |

**結果**：Phase 0 的兩個 ⚠ 都是「設計規範與憲章衝突」，依 Governance「憲章優先」以專案覆寫解決，設計後全部通過，不需要 Complexity Tracking。

## 待業主確認

1. **品牌名稱**：設計規範寫「HunterWeb」，001～003 規格與網站用「HunterWebs」。本計畫沿用 HunterWebs。
2. **LINE 預約按鈕**（R6）：改用珊瑚／次要按鈕，不再用 LINE 綠。
3. **設計規範中的功能敘述**（上傳履歷、推薦兩位顧問）與 001 不同；本功能只換主題，不改功能。

## Project Structure

### Documentation (this feature)

```text
specs/004-design-theme/
├── spec.md               # 由本次 /speckit-plan 補寫
├── plan.md               # 本文件
├── research.md           # R1～R10
├── data-model.md         # token、元件變體、允許的色彩組合、節奏規則
├── quickstart.md         # 驗收情境
├── contracts/
│   ├── theme-classes.md  # class API：保留、新增、移除
│   └── page-rhythm.md    # 各頁區塊序列與主要按鈕
└── tasks.md              # Phase 2（/speckit-tasks）
```

### Source Code (repository root)

```text
HunterWeb 設計規範/                    # 設計來源，提交進 repo（目前 untracked）
apps/web/
├── package.json                       # 新增 tokens:sync、lint:copy、lint:colors
├── src/styles/
│   ├── tokens.css                     # 新增：設計規範 tokens.css 的逐字副本
│   ├── fonts.css                      # 新增：@fontsource 匯入（noto-serif-tc 400、inter 400/500 latin）
│   └── global.css                     # 重寫：專案覆寫 → 基礎 → 元件 → 版面 → 後台
├── src/layouts/BaseLayout.astro       # 字標、深色頁尾、theme-color、匯入 tokens/fonts
├── src/layouts/AdminLayout.astro      # 匯入同一套 token；後台頁尾
├── src/components/Section.astro       # 新增
├── src/components/CtaBand.astro       # 新增
├── src/components/*.tsx               # 移除行內 style；推薦結果改深色區塊
├── src/pages/**/*.astro               # 依 page-rhythm 包 Section；文案調整
├── public/favicon.svg                 # 暫用字標「H」
├── scripts/sync-tokens.mjs
├── scripts/no-hardcoded-colors.ts
├── scripts/copy-lint.ts
└── tests/
    ├── unit/tokens-drift.test.ts
    ├── unit/theme-contrast.test.ts
    └── e2e/theme-rhythm.spec.ts       # 節奏、主要按鈕數、截圖基準
packages/core/theme/contrast.ts        # WCAG 對比純函式（+ tests）
```

**Structure Decision**: 全部在既有 `apps/web` 內完成，`packages/core` 只加一個純函式。不建立獨立的 UI 套件：設計規範目前沒有可執行的元件（只有說明文件），而網站是唯一使用者；002 的 Shadow DOM 元件以 `var(--token, 後備值)` 讀取同一套 token 即可。

## Phase 0 / Phase 1 產出

| 產出 | 內容摘要 |
|------|----------|
| [research.md](./research.md) | token 同步、字型載入、48px、焦點、保留 class API、LINE 按鈕、頁面節奏、對比驗證、文案調性、其他細節 |
| [data-model.md](./data-model.md) | token 群組、專案覆寫、元件變體、允許的色彩組合、節奏規則 |
| [contracts/](./contracts/) | class API、各頁區塊序列 |
| [quickstart.md](./quickstart.md) | 指令與驗收情境 |

## Risks

| 風險 | 對策 |
|------|------|
| 襯線中文字型讓手機效能退步 | 只在標題使用、unicode-range 分片、`swap`；Lighthouse 不達標時改用建置時子集（R2 備案） |
| 客戶之後提供品牌色，對比不合格 | `theme-contrast.test.ts` 在 CI 擋下；只換 token 不改元件 |
| 改版後 e2e 選擇器失效 | 保留 class 名稱；依 `SELECTORS.md` 不改角色與文字（「預約服務」等） |
| 003 也要改頁面 | 004 先做；003 的新頁面直接使用 `Section`、Badge、主題 class |

## Complexity Tracking

> 無違反憲章的項目，不需要填寫。
