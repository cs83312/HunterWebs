# Contract: 主題 class API

**依據**：research R5 | 元件只使用這份清單中的 class；樣式只引用 token。

## 1. 保留的 class（名稱不變，樣式改寫）

| class | 新樣式 |
|-------|--------|
| `body` | `canvas` 底、`body` 字、`--text-body-md` |
| `h1` | `--font-display` 400；前台 `display-md`（手機 28px），首頁主標 `display-xl`（手機 36px），字距 -0.5px |
| `h2`／`h3` | `display-sm`／`title-lg`（後台 h1、h2 一律 `title-lg`，不用襯線大標） |
| `a` | `coral-deep`，底線 offset 3px；深色區塊中 `on-dark` |
| `.container` | 最大 1200px、左右 `space-md`（≥ 720px 為 `space-lg`） |
| `.site-header` | `canvas` 底、底部 `hairline` |
| `.brand` | 改名 `.wordmark`（保留 `.brand` 作別名，避免舊選擇器失效） |
| `.site-nav a` | `--text-nav-link`、`body` 字；目前頁 `ink` 字＋`surface-card` 底 |
| `.site-footer` | `surface-dark` 底、`on-dark-soft` 字、連結 `on-dark` |
| `.btn-primary` | Button primary |
| `.btn-secondary`、`.btn-ghost` | Button secondary（兩者相同） |
| `.btn-line` | 依位置：顧問頁 = primary，卡片中 = secondary（research R6） |
| `.btn-danger` | Button danger |
| `.card` | `surface-card` 底、無邊框、無陰影、`radius-lg`、內距 `space-xl`（手機 `space-lg`） |
| `.grid` | 顧問卡：≥ 1024px 3 欄、≥ 720px 2 欄、手機 1 欄；gap `space-lg` |
| `.tag`、`.reasons li` | Badge default |
| `.chip span` | 高 48px、`radius-md`、`canvas` 底 `hairline` 框；選中 `surface-cream-strong` 底 `ink` 字 |
| `.avatar`、`.avatar-fallback` | 圓形；無照片時 `surface-cream-strong` 底、`coral-deep` 襯線首字 |
| `input`、`select`、`textarea` | TextInput |
| `.question` | `surface-card` 底、`radius-lg`；錯誤時左側 4px `error` 色條 |
| `.notice-*` | Notice（data-model §2） |
| `.progress-bar > span` | `coral-deep` |
| `.consent-banner` | `surface-dark` 底、`on-dark` 字、按鈕 on-dark／primary |
| `.metric .value` | `display-sm`、`ink` |
| `table`、`th`、`td` | `canvas` 底、`hairline-soft` 分隔線、`th` 用 `muted` + `caption` |
| `.switch[aria-checked=true]` | 開關底色 `accent-teal`（狀態點用途），文字 `ink` |
| `:focus-visible` | `--focus-outline` ＋ `coral-ring`（research R4） |

## 2. 新增的 class

| class | 說明 |
|-------|------|
| `.section` + `data-surface="canvas|soft|card|dark"` | 區塊；上下 `space-section` |
| `.hero-split` | 首頁主視覺：≥ 1024px `grid-template-columns: 1fr 1fr`；手機上下 |
| `.reco-card` | 深色推薦結果示意卡（`surface-dark`、`radius-xl`） |
| `.cta-band` | CtaBand |
| `.badge`、`.badge--accent` | Badge（`.tag` 的新名稱，兩者等價） |
| `.wordmark` | 字標 |
| `.display-xl`、`.display-lg`、`.display-md`、`.display-sm`、`.title-*`、`.body-*`、`.caption` | 直接來自 tokens.css |

## 3. 移除

- 所有 `--brand`、`--ink-soft`、`--paper`、`--line`、`--accent`、`--line-green*`、`--focus`、`--shadow` 變數與其色碼。
- 頁面中的 `style="..."` 行內排版（14 處）改為 class（`.stack`、`.list-plain` 等工具 class），避免繞過 token。

## 4. 寫死色碼檢查（SC-001）

`scripts/no-hardcoded-colors.ts`：掃描 `src/**/*.{css,astro,tsx}`（排除 `tokens.css`），出現 `#[0-9a-f]{3,8}`、`rgb(`、`hsl(` 即失敗。允許清單：LINE QR Code SVG 的 `#000`／`#fff`。
