# Data Model: 設計主題

**Feature**: 004-design-theme | **Plan**: [plan.md](./plan.md)

本功能沒有資料庫變更。這裡的「資料」是設計 token、元件變體與允許的色彩組合。

## 1. Token（來源：`HunterWeb 設計規範/tokens.css`，複製到 `apps/web/src/styles/tokens.css`）

| 群組 | Token | 用途摘要 |
|------|-------|----------|
| 表面 | `canvas`、`surface-soft`、`surface-card`、`surface-cream-strong`、`surface-dark`、`surface-dark-elevated`、`surface-dark-soft` | 頁面節奏 |
| 文字 | `ink`、`body-strong`、`body`、`muted`、`muted-soft`、`on-primary`、`on-dark`、`on-dark-soft` | |
| 品牌 | `coral`、`coral-deep`、`coral-press`、`coral-disabled`、`coral-ring` | 主要按鈕、連結、CTA 帶 |
| 邊框 | `hairline`、`hairline-soft` | |
| 狀態 | `success`、`warning`、`error`、`accent-teal`、`accent-amber` | 狀態點；`error` 可作文字 |
| 字體 | `font-display`、`font-sans`、`font-mono`、`text-*` | |
| 間距 | `space-xxs`…`space-section` | |
| 圓角 | `radius-xs`…`radius-pill` | |
| 陰影 | `shadow-hover` | 唯一陰影 |

### 專案覆寫（`global.css` 最前面，不改 tokens.css）

| 覆寫 | 值 | 原因 |
|------|----|------|
| `--control-height` | 48px | 憲章 VI（research R3） |
| `--font-sans` | `Inter, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif` | 中文用系統字型（R2） |
| `--focus-outline` | `2px solid var(--coral-deep)` | 焦點 3:1（R4） |
| `--space-section` | 手機 64px／≥ 720px 96px | 設計規範說明 |
| `--content-max` | 1200px | 設計規範版面 |

## 2. 元件變體

| 元件 | 變體 | 表面 | 規則 |
|------|------|------|------|
| Button | `primary` | `coral-deep` 底、`on-primary` 字；按下 `coral-press`；停用 `coral-disabled` 底 `body` 字（R11） | 每畫面 ≤ 1 |
| | `secondary` | `canvas` 底、`hairline` 框、`ink` 字 | |
| | `on-dark` | `surface-dark-elevated` 底、`on-dark` 字 | 只在深色區塊 |
| | `danger`（後台） | `canvas` 底、`error` 框與字 | 設計規範沒有，後台刪除用 |
| Badge | `default` | `surface-card` 底、`ink` 字 | 一張卡 ≤ 3 |
| | `accent` | `coral-deep` 底、`on-primary` 字 | 只用於「優先推薦」 |
| TextInput | `default`／`focus`／`error`／`disabled` | `canvas` 底、`hairline` 框；焦點 `coral` 框＋外圈；錯誤 `error` 框與提示 | 高 48px、16px 字 |
| ConsultantCard | `on-light`／`on-dark` | `surface-card`／`surface-dark-elevated`，`radius-lg`，內距 `space-xl` | 無聯絡方式 |
| CtaBand | — | `coral` 底、`ink` 標題、`surface-dark` 說明、`canvas` 按鈕 | 每頁 ≤ 1 |
| Section | `canvas`／`soft`／`card`／`dark` | | 相鄰不同 |
| Notice（既有） | `ok`／`warn`／`error` | `surface-soft` 底，左側 4px 狀態色條，`ink` 字 | 狀態色只當色條，不當大面積底色 |

## 3. 允許的前景／背景組合

由 `theme-contrast.test.ts` 逐一驗證（≥ 4.5 小字；≥ 3 大字／UI）：

| 前景 | 背景 | 用途 | 門檻 |
|------|------|------|------|
| `ink`、`body`、`body-strong` | `canvas`、`surface-soft`、`surface-card`、`surface-cream-strong` | 文字 | 4.5 |
| `muted` | `canvas`、`surface-soft` | 次要文字 | 4.5 |
| `coral-deep` | `canvas` | 內文連結 | 4.5 |
| `on-primary` | `coral-deep`、`coral-press` | 主要按鈕 | 4.5 |
| `body` | `coral-disabled` | 停用按鈕 | 4.5 |
| `on-dark`、`on-dark-soft` | `surface-dark`、`surface-dark-elevated`、`surface-dark-soft` | 深色區塊文字 | 4.5 |
| `ink`、`surface-dark` | `coral` | CTA 帶 | 4.5 |
| `error` | `canvas` | 錯誤提示 | 4.5 |
| `coral-deep` | `canvas` | 焦點外框 | 3 |
| `muted-soft` | `canvas` | 只限 ≥ 24px 或裝飾 | 3 |

**明確禁止**（測試斷言不合格，避免被誤用）：`on-primary` on `coral`（3.3:1）、`coral` 作為 < 24px 文字色，以及實作時量到的 4 組（research R11）：`muted` on `surface-card`（4.48）、`muted` on `surface-cream-strong`（4.13）、`muted` on `coral-disabled`（4.10）、`coral-deep` on `surface-soft`（4.46）、`coral-deep` on `surface-card`（4.19）、`error` on `surface-card`（4.01）。在這些底色上，次要文字改用 `body`、連結改用 `ink` 加底線。

## 4. 頁面節奏（狀態）

每個前台頁面是一串 `Section`，最後接深色頁尾。合法序列的規則：

```text
相鄰 surface 不相同
cta-band 出現 0 或 1 次，而且只能在頁尾前
頁尾 = dark
```

各頁的序列見 [contracts/page-rhythm.md](./contracts/page-rhythm.md)。
