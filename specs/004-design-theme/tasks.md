---

description: "Task list for 004-design-theme"
---

# Tasks: 依 HunterWeb 設計規範更換網站主題

**Input**: Design documents from `/specs/004-design-theme/`

**Prerequisites**: [plan.md](./plan.md)、[spec.md](./spec.md)、[research.md](./research.md)、[data-model.md](./data-model.md)、[contracts/theme-classes.md](./contracts/theme-classes.md)、[contracts/page-rhythm.md](./contracts/page-rhythm.md)、[quickstart.md](./quickstart.md)

**Tests**: 包含。plan 的 Testing 段落與憲章原則 V（每條需求要有可執行的驗收）都要求測試；quickstart 的 Q1～Q20 對應到下列測試任務。

**Organization**: 依 spec 的 3 個使用者故事分 phase。所有路徑以 repo 根目錄為準；網站程式在 `apps/web/`。

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可平行（不同檔案、不依賴未完成的任務）
- **[Story]**：US1、US2、US3

## 共同規則（每個任務都適用）

- 樣式只能引用 `apps/web/src/styles/tokens.css` 的變數或「專案覆寫」變數；不得寫死色碼（`#…`、`rgb(`、`hsl(`）。
- **保留現有 class 名稱與 e2e 依賴的文字**（例如「預約服務」、`aria-label="預約服務：{姓名}"`），見 `apps/web/tests/e2e/SELECTORS.md`。
- 不修改 `HunterWeb 設計規範/` 內的任何檔案（設計工具產生的，research R1）。

---

## Phase 1: Setup

**Purpose**: 設計來源進 repo、字型相依、token 複本與同步指令

- [X] T001 把 `HunterWeb 設計規範/` 整個資料夾加入 git 追蹤（`git add "HunterWeb 設計規範"`），並在 `README.md` 的專案結構段落加一行說明「設計規範：設計工具產生，請勿手動修改；用 `npm run tokens:sync -w apps/web` 同步 token 到網站」
- [X] T002 在 `apps/web/package.json` 的 dependencies 加入 `@fontsource/noto-serif-tc` 與 `@fontsource/inter`，並執行 `npm install`（research R2：OFL 開源字型，自架）
- [X] T003 建立 `apps/web/scripts/sync-tokens.mjs`：把 `../../HunterWeb 設計規範/tokens.css`（以 `fileURLToPath(new URL(..., import.meta.url))` 解析，路徑含空白與中文）逐位元組複製到 `apps/web/src/styles/tokens.css`；在 `apps/web/package.json` 加入 scripts：`"tokens:sync": "node scripts/sync-tokens.mjs"`
- [X] T004 執行 `npm run tokens:sync -w apps/web`，產生並提交 `apps/web/src/styles/tokens.css`（逐字等於設計規範的 tokens.css）

---

## Phase 2: Foundational（阻擋所有故事）

**Purpose**: 驗證工具、字型、全域 CSS 的基礎層。完成前不能開始任何故事。

### 驗證工具（先寫，之後每個故事都靠它們把關）

- [X] T005 [P] 建立 `packages/core/theme/contrast.ts`：純函式 `parseHex(hex)`、`relativeLuminance(rgb)`（WCAG 2.x 公式：sRGB 分量 ≤ 0.04045 時 /12.92，否則 ((c+0.055)/1.055)^2.4；L = 0.2126R + 0.7152G + 0.0722B）、`contrastRatio(fg, bg)`（(L1+0.05)/(L2+0.05)，較亮者為 L1）、`readTokens(cssText)`（從 `--name: #hex;` 解析成 `Record<string,string>`，忽略非 hex 值）
- [X] T006 [P] 建立 `packages/core/tests/theme/contrast.test.ts`：固定情境測試 `contrastRatio('#ffffff','#000000') === 21`、`contrastRatio('#ffffff','#ffffff') === 1`、`contrastRatio('#ffffff','#cc785c')` 約 3.3（±0.05）、`contrastRatio('#ffffff','#a9583e')` 約 5.1（±0.1）
- [X] T007 [P] 建立 `apps/web/tests/unit/theme-contrast.test.ts`：讀 `src/styles/tokens.css`，用 T005 驗證 data-model §3 的每一組（逐字）：
  - 門檻 4.5：`ink`、`body`、`body-strong`、`muted` × `canvas`、`surface-soft`、`surface-card`、`surface-cream-strong`；`coral-deep` × `canvas`、`surface-soft`；`on-primary` × `coral-deep`、`coral-press`；`muted` × `coral-disabled`；`on-dark`、`on-dark-soft` × `surface-dark`、`surface-dark-elevated`、`surface-dark-soft`；`ink`、`surface-dark` × `coral`；`error` × `canvas`
  - 門檻 3：`coral-deep` × `canvas`（焦點外框）；`muted-soft` × `canvas`（只限 ≥ 24px 或裝飾）
  - 必須「不合格」（斷言 < 4.5，防止誤用）：`on-primary` × `coral`
  - 失敗訊息格式：`${fg} on ${bg}: ${ratio.toFixed(2)} < ${min}`
- [X] T008 [P] 建立 `apps/web/tests/unit/tokens-drift.test.ts`：斷言 `apps/web/src/styles/tokens.css` 與 `HunterWeb 設計規範/tokens.css` 內容完全相同；失敗訊息「tokens.css 與設計規範不一致，請執行 npm run tokens:sync -w apps/web」（quickstart Q1）
- [X] T009 [P] 建立 `apps/web/scripts/no-hardcoded-colors.ts`（匯出 `findHardcodedColors(files): {file,line,match}[]`，CLI 模式找到就 exit 1）：掃描 `apps/web/src/**/*.{css,astro,tsx}`，排除 `src/styles/tokens.css`；比對 `/#[0-9a-fA-F]{3,8}\b/`、`/\brgba?\(/`、`/\bhsla?\(/`；允許清單：`src/components/BookingLink.astro` 與 `src/lib/booking.ts` 中 QR Code 的 `#000`、`#fff`、`#000000`、`#ffffff`。另建 `apps/web/tests/unit/no-hardcoded-colors.test.ts`：對 fixture 字串 `color: #0f4c5c` 斷言被找到，並對真實 `src/` 斷言結果為空（這個斷言在 US1、US3 完成前會失敗，屬預期）
- [X] T010 [P] 建立 `apps/web/scripts/copy-lint.ts`（匯出 `lintCopy(files)`，CLI 模式違規就 exit 1）：掃描 `apps/web/src/pages/**/*.astro` 與 `apps/web/src/components/*.{astro,tsx}`（**不含** `components/admin/`），只檢查 JSX／HTML 文字節點與 `description`、`title`、`aria-label`、`placeholder` 屬性值中的中文字串；禁止「！」「立即」「限時」「搶」「最強」，以及緊接在中文字後的半形「!」。另建 `apps/web/tests/unit/copy-lint.test.ts`（fixture：`<p>立即預約！</p>` 被找到；`a !== b` 不被找到）
- [X] T011 在 `apps/web/package.json` 加 scripts：`"lint:colors": "tsx scripts/no-hardcoded-colors.ts"`、`"lint:copy": "tsx scripts/copy-lint.ts"`；在 `.github/workflows/ci.yml` 的 `Unit tests` 之後新增步驟 `Theme lint`：`npm run lint:colors -w apps/web && npm run lint:copy -w apps/web`

### 字型與全域 CSS 基礎層

- [X] T012 [P] 建立 `apps/web/src/styles/fonts.css`：`@import '@fontsource/noto-serif-tc/400.css';`、`@import '@fontsource/inter/latin-400.css';`、`@import '@fontsource/inter/latin-500.css';`（確認 fontsource 輸出的 `@font-face` 含 `font-display: swap`；若無，於此檔以相同 family 重新宣告 `font-display: swap`）。**不得**出現任何 `fonts.googleapis.com` 網址
- [X] T013 重寫 `apps/web/src/styles/global.css` 的開頭兩層（舊檔其餘部分暫時保留在檔案下方，之後的任務逐段取代）：
  1. **專案覆寫**（每行附註原因）：`--control-height: 48px; /* 憲章 VI，設計規範為 44px（research R3） */`、`--font-sans: Inter, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif; /* 中文用系統字型（R2） */`、`--focus-outline: 2px solid var(--coral-deep); /* 焦點 3:1（R4） */`、`--content-max: 1200px;`、`--space-section: 64px;` 並在 `@media (min-width: 720px)` 設 `--space-section: 96px;`
  2. **基礎**：`body { background: var(--canvas); color: var(--body); font: var(--text-body-md); }`；`h1,h2,h3 { font-family: var(--font-display); font-weight: 400; color: var(--ink); letter-spacing: -0.5px; }`（h1 `display-md`，手機 28px；h2 `display-sm`；h3 `var(--text-title-lg)` 用 sans）；`a { color: var(--coral-deep); text-underline-offset: 3px; }`；`:focus-visible { outline: var(--focus-outline); outline-offset: 2px; box-shadow: 0 0 0 3px var(--coral-ring); }`；`.container { max-width: var(--content-max); padding-inline: var(--space-md); }`（≥ 720px `var(--space-lg)`）；保留 `.visually-hidden`、`.skip-link`、`prefers-reduced-motion` 區塊
  3. 刪除舊 `:root` 中的 `--ink`、`--ink-soft`、`--paper`、`--card`、`--line`、`--brand`、`--brand-ink`、`--accent`、`--line-green`、`--line-green-ink`、`--ok`、`--warn`、`--danger`、`--focus`、`--radius`、`--shadow`、`--font`；舊規則中引用它們的地方暫時以對應 token 取代（`--brand`→`--coral-deep`、`--ink-soft`→`--muted`、`--paper`→`--canvas`、`--card`→`--surface-card`、`--line`→`--hairline`、`--danger`→`--error`、`--ok`→`--success`、`--warn`→`--warning`、`--radius`→`--radius-lg`），讓網站在故事完成前仍可運作
- [X] T014 修改 `apps/web/src/layouts/BaseLayout.astro` 與 `apps/web/src/layouts/AdminLayout.astro`：在 `import '../styles/global.css'` **之前**依序匯入 `'../styles/tokens.css'`、`'../styles/fonts.css'`；`BaseLayout` 的 `<meta name="theme-color">` 改為 `#faf9f5`（此色碼在 `.astro` 中屬寫死色碼：改用 `content="#faf9f5"` 並把 `src/layouts/BaseLayout.astro` 的這一行加入 T009 允許清單，註明「meta 不能使用 CSS 變數」）

**Checkpoint**: `npm test` 中 T006、T007、T008 通過；`npm run dev -w apps/web` 頁面為奶油底、襯線標題，功能不壞。

---

## Phase 3: User Story 1 - 前台呈現「人物誌」風格（P1）🎯 MVP

**Goal**: 首頁、顧問目錄、顧問頁、評估、性向、專欄全部換成新 token 與元件樣式；每畫面最多一顆主要按鈕。

**Independent Test**: 打開首頁、`/consultants`、`/consultants/amy-lin`，底色、字體、按鈕、顧問卡、標籤都符合設計規範；e2e `theme-us1.spec.ts` 與既有 `a11y.spec.ts` 通過。

### Tests for User Story 1（先寫、先失敗）

- [X] T015 [P] [US1] 建立 `apps/web/tests/e2e/theme-us1.spec.ts`（mobile 與 desktop 兩個 project 都跑）：
  - 頁面 `/`、`/consultants`、`/consultants/amy-lin`、`/assessment`、`/insights`：`body` 的 computed `background-color` = `rgb(250, 249, 245)`；`h1` 的 `font-family` 以 `"Noto Serif TC"` 開頭、`font-weight` = `400`；`body` 的 `line-height` / `font-size` = 1.75（quickstart Q10）
  - 每頁 `.btn-primary:visible` 數量 ≤ 1（FR-004）
  - `/consultants` 在 desktop（1280px）時 `.grid` 的 `grid-template-columns` 有 3 欄；在 800px 寬時 2 欄；在 mobile 時 1 欄（FR-008、Q8）
  - 無照片的顧問顯示 `.avatar-fallback`，內容為姓名第一個字（US1 情境 4）
  - 監聽 `page.on('request')`：不得有 host 為 `fonts.googleapis.com` 或 `fonts.gstatic.com` 的請求（憲章 II、Q11）
  - 顧問卡與顧問頁的文字中不得出現 Email（`/@[\w.-]+\.\w+/`）或台灣電話（`/09\d{2}-?\d{3}-?\d{3}/`）（FR-011、Q15）
- [X] T016 [P] [US1] 在 `apps/web/tests/e2e/a11y.spec.ts` 的 `PAGES` 加入 `/insights`、`/aptitude`（axe 0 個 serious／critical，含色彩對比；Q4）

### Implementation for User Story 1

- [X] T017 [US1] 在 `apps/web/src/styles/global.css` 取代「Buttons」段落為 Button 元件（contracts/theme-classes.md §1）：`.btn, button` 高度 `min-height: var(--control-height)`、`min-width: 48px`、`padding: 0 20px`、`border-radius: var(--radius-md)`、`font: var(--text-button)`、`border: 1px solid transparent`；`.btn-primary` = `background: var(--coral-deep); color: var(--on-primary)`，`:active` = `var(--coral-press)`，`:disabled` = `background: var(--coral-disabled); color: var(--muted)`；`.btn-secondary, .btn-ghost` = `background: var(--canvas); color: var(--ink); border-color: var(--hairline)`；`.btn-danger` = `background: var(--canvas); color: var(--error); border-color: var(--error)`；`.btn-line` 不再有自己的顏色（由 T022 依位置加上 primary 或 secondary class）；移除所有 `transition` 以外的動畫
- [X] T018 [US1] 在 `apps/web/src/styles/global.css` 取代「Cards」「Consultant card」段落：`.card` = `background: var(--surface-card); border: 0; box-shadow: none; border-radius: var(--radius-lg); padding: var(--space-lg)`（≥ 720px `var(--space-xl)`）；`a.card:hover, .card:has(> a.stretched):hover` 才用 `var(--shadow-hover)`；`.grid` = `gap: var(--space-lg); grid-template-columns: 1fr`，≥ 720px `repeat(2, 1fr)`，≥ 1024px `repeat(3, 1fr)`；`.consultant-card h3` = `font: var(--text-display-sm); font-family: var(--font-display)`；`.avatar` 圓形 `border-radius: var(--radius-pill)`、`background: var(--surface-cream-strong)`；`.avatar-fallback` = `color: var(--coral-deep); font-family: var(--font-display); font-weight: 400`
- [X] T019 [US1] 在 `apps/web/src/styles/global.css` 取代標籤與篩選：`.tag, .badge, .reasons li` = Badge default（`display:inline-block; font: var(--text-caption); padding: 4px 12px; border-radius: var(--radius-pill); background: var(--surface-card); color: var(--ink)`；位於 `.card` 內時背景改 `var(--surface-cream-strong)` 以維持可辨識）；`.badge--accent` = `background: var(--coral-deep); color: var(--on-primary)`；`.chip span` = `min-height: var(--control-height); border-radius: var(--radius-md); background: var(--canvas); border: 1px solid var(--hairline); color: var(--body)`；`.chip input:checked + span` = `background: var(--surface-cream-strong); color: var(--ink); border-color: var(--ink)`；`.chip input:focus-visible + span` 使用 `var(--focus-outline)`；`.category-nav a` 同 chip，`[aria-current=page]` 同 checked
- [X] T020 [US1] 在 `apps/web/src/styles/global.css` 取代「Forms」「notice」段落：`input…, select, textarea` = TextInput（`min-height: var(--control-height); font: 400 16px/1.4 var(--font-sans); padding: 0 14px; border-radius: var(--radius-md); border: 1px solid var(--hairline); background: var(--canvas); color: var(--ink)`；`:focus` = `outline: none; border-color: var(--coral); box-shadow: 0 0 0 3px var(--coral-ring), 0 0 0 1px var(--coral-deep)`；`[aria-invalid=true]` 邊框 `var(--error)`）；`label.field` 標籤在上、`font: var(--text-title-sm)`；`.question` = `background: var(--surface-card); border: 0; border-radius: var(--radius-lg)`，`[aria-invalid=true]` 改為 `border-left: 4px solid var(--error)`；`.question .error`、`.hint.is-error` 顏色 `var(--error)`；`.notice` = `background: var(--surface-soft); color: var(--ink); border-left: 4px solid; border-radius: var(--radius-md)`，`.notice-ok/-warn/-error` 只改 `border-left-color` 為 `--success`／`--warning`／`--error`；`.consent` = `background: var(--surface-soft)`；`.progress`、`.progress-bar > span` 用 `var(--coral-deep)`；`.option input { accent-color: var(--coral-deep) }`
- [X] T021 [US1] 在 `apps/web/src/styles/global.css` 取代「Header / nav」與「Articles」段落：`.site-header` = `background: var(--canvas); border-bottom: 1px solid var(--hairline)`；`.wordmark, .brand` = `font: 400 24px/1 var(--font-display); color: var(--ink); text-decoration: none; min-height: 48px`（移除 `.brand span` 的顏色規則）；`.site-nav a` = `font: var(--text-nav-link); color: var(--body); border-radius: var(--radius-md)`，`:hover` 與 `[aria-current=page]` = `background: var(--surface-card); color: var(--ink)`；`.article-list a.title` = `font: var(--text-title-lg); color: var(--ink)`；`.prose` = `max-width: 42em`，`.prose h2` = `font: var(--text-display-sm); font-family: var(--font-display)`；`.ai-label` = Badge default；`.eyebrow` = `font: var(--text-caption); color: var(--muted); letter-spacing: 0.04em`；`.muted` = `color: var(--muted)`；`.lead` = `font: var(--text-title-md); color: var(--body-strong)`
- [X] T022 [US1] 修改 `apps/web/src/components/BookingLink.astro`：新增 prop `variant?: 'primary' | 'secondary'`（預設 `'secondary'`），`class` 改為 `btn btn-line ${variant === 'primary' ? 'btn-primary' : 'btn-secondary'}`；按鈕文字與 `aria-label` 不變；按鈕下方加一行 `<span class="small muted">透過官方 LINE 由公司轉介</span>`（research R6）；`.line-qr` 樣式（global.css）改為 `background: var(--canvas); border: 1px solid var(--hairline); border-radius: var(--radius-lg)`
- [X] T023 [US1] 修改 `apps/web/src/pages/consultants/[slug].astro`：`<BookingLink variant="primary" …>`（該頁唯一主要按鈕）；姓名 `<h1>` 加 `class="display-md"`；把 `style="…"` 行內樣式改為 global.css 的工具 class（在 global.css 新增 `.stack { display:grid; gap: var(--space-md) }`、`.stack-lg { gap: var(--space-lg) }`、`.list-plain { list-style:none; padding:0; margin:0 }`、`.row { display:flex; flex-wrap:wrap; gap: var(--space-sm); align-items:center }`）
- [X] T024 [P] [US1] 修改 `apps/web/src/components/ConsultantDirectory.tsx`：卡片中的預約連結 class 改為 `btn btn-line btn-secondary`；專長標籤最多顯示 3 個（超過時第 3 個後不顯示，FR-006 ConsultantCard 規則）；移除所有 `style=` 改用 T023 的工具 class
- [X] T025 [P] [US1] 修改 `apps/web/src/components/AptitudeTest.tsx`：預約連結 class 改為 `btn btn-line btn-secondary`；移除所有 `style=` 改用工具 class（必要時在 global.css 新增，命名與 T023 一致）
- [X] T026 [P] [US1] 修改 `apps/web/src/components/AssessmentForm.tsx`：兩處預約連結 class 改為 `btn btn-line btn-secondary`（深色區塊版本在 US2 的 T037 處理）；移除所有 `style=` 改用工具 class
- [X] T027 [P] [US1] 修改 `apps/web/src/components/ArticleList.astro` 與 `apps/web/src/pages/index.astro`：移除 `style=` 改用工具 class；`index.astro` 第 27 行文案「立即看到你的職涯定位」改為「送出後就能看到你的職涯定位」
- [X] T028 [P] [US1] 修改 `apps/web/src/pages/assessment/index.astro`：第 10 行 description 與第 12 行內文的「立即看到」改為「送出後就能看到」（FR-010）
- [X] T029 [P] [US1] 修改 `apps/web/src/layouts/BaseLayout.astro` 頁首：`<a class="brand" href="/">Hunter<span>Webs</span></a>` 改為 `<a class="wordmark brand" href="/">HunterWebs</a>`（spec Assumptions：品牌名沿用 HunterWebs；不得使用 Anthropic／Claude 標誌，FR-009）
- [X] T030 [P] [US1] 取代 `apps/web/public/favicon.svg`：64×64 SVG，`#faf9f5` 圓角方形底（rx 12）、置中襯線字「H」`#141413`（使用 `font-family="Noto Serif TC, Georgia, serif"`；SVG 屬性可用色碼，檔案不在 T009 掃描範圍）
- [X] T031 [US1] 從 `apps/web/src/styles/global.css` 刪除所有已被 T017～T021 取代的舊規則與殘留變數；執行 `npm run lint:colors -w apps/web` 時，前台相關檔案（`src/pages/*` 非 admin、`src/components/*.{astro,tsx}`、`src/layouts/BaseLayout.astro`、`global.css`）不得有違規（後台在 US3 處理）

**Checkpoint**: T015、T016、既有 `a11y.spec.ts`（48px、reduced motion）、`npm run lint:copy -w apps/web` 全部通過 → US1 可單獨交付（MVP）。

---

## Phase 4: User Story 2 - 頁面節奏與重點區塊（P2）

**Goal**: 依 [contracts/page-rhythm.md](./contracts/page-rhythm.md) 排列各頁區塊；首頁 6/6 主視覺與深色推薦示意卡；深色頁尾；評估結果放在深色區塊。

**Independent Test**: `theme-rhythm.spec.ts` 通過；首頁桌機為左右分欄、右側深色卡標示「示意」。

### Tests for User Story 2（先寫、先失敗）

- [X] T032 [P] [US2] 建立 `apps/web/tests/e2e/theme-rhythm.spec.ts`：對 `/`、`/consultants`、`/consultants/amy-lin`、`/insights`、`/aptitude`、`/404-does-not-exist`（404 頁）、以及一篇 seed 已發布文章（若 seed 沒有已發布文章則以 `test.skip` 並註明），讀取 `main section[data-surface]` 的 `data-surface` 序列，再加上 `footer.site-footer` 的 `data-surface`；斷言：(1) 相鄰值不相同；(2) `.cta-band` 數量 ≤ 1，且若存在，必須是頁尾前的最後一個 section；(3) 頁尾 `data-surface="dark"`；(4) `.btn-primary:visible` ≤ 1（quickstart Q7）
- [X] T033 [P] [US2] 在 `apps/web/tests/e2e/theme-rhythm.spec.ts` 加入評估流程：用 `tests/e2e/assessment-helpers.ts` 完成問卷，斷言推薦結果容器位於 `section[data-surface="dark"]` 內，且其中的預約連結具有 class `btn-on-dark`（US2 情境 3）

### Implementation for User Story 2

- [X] T034 [P] [US2] 建立 `apps/web/src/components/Section.astro`：props `surface: 'canvas' | 'soft' | 'card' | 'dark'`（必填）、`labelledby?: string`、`class?: string`；輸出 `<section class="section" data-surface={surface} aria-labelledby={labelledby}><div class="container"><slot /></div></section>`
- [X] T035 [P] [US2] 建立 `apps/web/src/components/CtaBand.astro`：props `title: string`、`text: string`、`href: string`、`label: string`（按鈕文字，動詞開頭）；輸出 `<section class="section" data-surface="coral"><div class="container"><div class="cta-band"><h2>{title}</h2><p>{text}</p><a class="btn btn-cream" href={href}>{label}</a></div></div></section>`（`data-surface="coral"` 讓節奏檢查視為獨立表面）
- [X] T036 [US2] 在 `apps/web/src/styles/global.css` 新增「版面」段落：`.section { padding-block: var(--space-section); }`；`[data-surface=canvas] { background: var(--canvas) }`、`soft` → `var(--surface-soft)`、`card` → `var(--surface-card)`、`coral` → `var(--canvas)`（外層仍為奶油底，色塊在 `.cta-band` 上）、`dark` → `background: var(--surface-dark); color: var(--on-dark-soft)`；`[data-surface=dark] h1,h2,h3 { color: var(--on-dark) }`、`[data-surface=dark] a:not(.btn) { color: var(--on-dark) }`、`[data-surface=dark] :focus-visible { outline-color: var(--on-dark) }`；`[data-surface=card] .card { background: var(--canvas) }`（卡片在奶油卡底上改用 canvas）；`[data-surface=dark] .card { background: var(--surface-dark-elevated); color: var(--on-dark-soft) }`；`.btn-on-dark` = `background: var(--surface-dark-elevated); color: var(--on-dark); border-color: var(--surface-dark-elevated)`；`.btn-cream` = `background: var(--canvas); color: var(--ink); border-color: var(--canvas)`；`.cta-band` = `background: var(--coral); color: var(--ink); border-radius: var(--radius-lg); padding: var(--space-xxl) var(--space-lg); display:grid; gap: var(--space-md); justify-items:start`，`.cta-band h2 { font: var(--text-display-sm); color: var(--ink) }`，`.cta-band p { color: var(--surface-dark); margin:0 }`；`.hero-split` = 手機單欄、≥ 1024px `grid-template-columns: 1fr 1fr; gap: var(--space-xl); align-items: center`；`.hero-split h1 { font: var(--text-display-xl); font-size: 36px }`，≥ 1024px `font-size: 64px`；`.reco-card` = `background: var(--surface-dark); color: var(--on-dark-soft); border-radius: var(--radius-xl); padding: var(--space-xl)`
- [X] T037 [US2] 修改 `apps/web/src/layouts/BaseLayout.astro`：`<main>` 不再包 `<div class="container">`（改由各頁的 `Section` 提供，避免雙層 container）；`<footer class="site-footer" data-surface="dark">`；在 global.css 將 `.site-footer` 改為 `background: var(--surface-dark); color: var(--on-dark-soft); padding: var(--space-xxl) 0 96px; font: var(--text-body-sm)`、`.site-footer a { color: var(--on-dark) }`、頁尾內的字標 `color: var(--on-dark)`；`main` 的 `padding` 改為 0（區塊自己有上下間距）。**同一任務內**把所有尚未改用 `Section` 的頁面（`src/pages/**/*.astro`，admin 除外）先用 `<Section surface="canvas">` 包住原內容，避免版面失去左右邊距
- [X] T038 [US2] 修改 `apps/web/src/pages/index.astro`：依 page-rhythm 改為 `<Section surface="canvas">`（`.hero-split`：左欄 `.eyebrow`、`<h1>`、`.lead`、按鈕列「開始評估」(`btn-primary`)＋「認識顧問」(`btn-secondary`)；右欄 `.reco-card`）→ `<Section surface="card">`（三個步驟，`<ol class="grid list-plain">`）→ `<Section surface="canvas">`（性向測驗、產業觀點）→ `<CtaBand title="先花三分鐘了解自己" text="回答幾個問題，我們推薦最適合陪你找工作的顧問。" href="/assessment" label="開始評估" />`。`.reco-card` 內容：`<p class="caption">推薦結果（示意）</p>`，以 `active[0]`（第一位啟用中的顧問）顯示首字頭像、姓名（`h2` 不可用，避免標題跳級 → 用 `<p class="display-sm">`）、最多 3 個專長 `.badge`；`active` 為空時改顯示「完成評估後，推薦結果會出現在這裡。」（憲章 IV）。注意頁面仍只有一個 `<h1>`、一顆 `btn-primary`
- [X] T039 [P] [US2] 修改 `apps/web/src/pages/consultants/index.astro`：`<Section surface="canvas">`（標題、篩選）→ 讓 `ConsultantDirectory` 的結果格線位於 `<Section surface="soft">`（若篩選與結果在同一個 Preact 元件內，在元件中把結果區塊包在 `<section class="section" data-surface="soft">` 並把篩選留在外層 canvas）→ `<CtaBand title="不確定找哪位顧問？" text="先做三分鐘評估，我們依你的產業與地區推薦。" href="/assessment" label="開始評估" />`
- [X] T040 [P] [US2] 修改 `apps/web/src/pages/consultants/[slug].astro`：`<Section surface="canvas">`（頭像 `.avatar-lg`、姓名、標籤、介紹、`BookingLink variant="primary"`）→ `<Section surface="card">`（專長與服務地區、相關文章）。不放 CtaBand（該頁已有主要按鈕）
- [X] T041 [US2] 修改 `apps/web/src/components/AssessmentForm.tsx` 與 `apps/web/src/pages/assessment/index.astro`：問卷在 `<Section surface="canvas">`；報告（推薦結果）出現時渲染在 `<section class="section" data-surface="dark"><div class="container">…</div></section>` 中；結果中的預約連結 class 改為 `btn btn-line btn-on-dark`；推薦理由 `.reasons li` 在深色區塊中使用 `background: var(--surface-dark-soft); color: var(--on-dark)`（加到 global.css）
- [X] T042 [P] [US2] 修改 `apps/web/src/pages/aptitude/index.astro` 與 `apps/web/src/components/AptitudeTest.tsx`：測驗在 canvas；結果區塊包在 `<section class="section" data-surface="soft">`
- [X] T043 [P] [US2] 修改 `apps/web/src/pages/insights/index.astro` 與 `apps/web/src/pages/insights/category/[category].astro`：canvas（標題、`.category-nav`）→ soft（`ArticleList`）
- [X] T044 [P] [US2] 修改 `apps/web/src/pages/insights/[slug].astro`：canvas（標題、作者、日期、`.prose` 內文）→ card（資料來源、相關文章）→ `<CtaBand title="想聊聊你的下一步？" text="做完評估，我們推薦適合你的顧問。" href="/assessment" label="開始評估" />`
- [X] T045 [P] [US2] 修改 `apps/web/src/pages/404.astro`：`<Section surface="canvas">`，唯一主要按鈕「回到首頁」
- [X] T046 [US2] 修改 `apps/web/src/components/ConsentBanner.tsx` 的樣式（global.css `.consent-banner`）：`background: var(--surface-dark); color: var(--on-dark-soft); border: 0; border-radius: var(--radius-lg); box-shadow: none`；「同意」按鈕 `btn-primary`、「不同意」按鈕 `btn-on-dark`（橫幅顯示時頁面主要按鈕數可能為 2：在 T032 的計數中排除 `.consent-banner` 內的按鈕，測試已設定 `consent` 預先決定，橫幅不會顯示）

**Checkpoint**: T032、T033 通過；US1 的測試仍通過。

---

## Phase 5: User Story 3 - 後台沿用同一套 token（P3）

**Goal**: 後台全部改用 token，不使用頁面節奏與襯線大標。

**Independent Test**: `npm run lint:colors -w apps/web` 對整個 `src/` 通過；後台輸入框焦點為珊瑚框加外圈。

### Tests for User Story 3

- [X] T047 [P] [US3] 在 `apps/web/tests/e2e/us3-admin-auth.spec.ts` 新增測試（或建立 `apps/web/tests/e2e/theme-admin.spec.ts`，沿用 `admin-helpers.ts` 登入）：`/admin` 的 `h1` `font-family` 不以 `"Noto Serif TC"` 開頭；登入表單的 email 欄位 focus 後 computed `border-color` = `rgb(204, 120, 92)`（coral）；axe 0 個 serious／critical（Q16）

### Implementation for User Story 3

- [X] T048 [US3] 在 `apps/web/src/styles/global.css` 取代「Admin」段落：`.admin-shell h1, .admin-shell h2 { font: var(--text-title-lg); letter-spacing: 0 }`（後台不用襯線大標，FR-012）；`.admin-nav a` 同 `.chip span` 樣式，`[aria-current=page]` = `background: var(--surface-cream-strong); color: var(--ink)`；`table` = `background: var(--canvas)`，`th, td` 分隔線 `var(--hairline-soft)`，`th` = `font: var(--text-caption); color: var(--muted)`；`.table-wrap` 框 `var(--hairline)`、`radius-lg`；`.metric` = `.card` 樣式，`.metric .value` = `font: var(--text-display-sm); color: var(--ink)`；`.switch` 高 `var(--control-height)`、`[aria-checked=true] .knob { background: var(--accent-teal) }`、文字維持 `var(--ink)`；`.switch .knob::after { background: var(--canvas) }`；`dialog` = `background: var(--canvas); border: 1px solid var(--hairline); border-radius: var(--radius-lg)`、`dialog::backdrop { background: color-mix(in srgb, var(--surface-dark) 40%, transparent) }`；`code, .code` = `font: var(--text-code)`
- [X] T049 [US3] 修改 `apps/web/src/layouts/AdminLayout.astro`：`<body>` 加 `class="admin"`；頁尾（若有）用 `border-top: 1px solid var(--hairline)` 的簡單樣式，不用深色（page-rhythm：後台不適用節奏）；後台的 `<main>` 自行包 `<div class="container">`（T037 已從 BaseLayout 移除，AdminLayout 若共用需確認）
- [X] T050 [P] [US3] 移除 `apps/web/src/components/admin/AdminApp.tsx`、`Login.tsx`、`Exports.tsx` 中的所有 `style=`，改用 global.css 工具 class（`.stack`、`.row`、`.list-plain`，必要時新增 `.text-right`、`.nowrap`）
- [X] T051 [P] [US3] 移除 `apps/web/src/components/admin/Articles.tsx`、`Competency.tsx` 中的所有 `style=`，改用工具 class；狀態文字的顏色若原本是寫死色碼，改為 `.badge` 加狀態點（`::before` 8px 圓點，顏色用 `--success`／`--warning`／`--error`，文字維持 `--ink`）
- [X] T052 [P] [US3] 移除 `apps/web/src/components/admin/Dashboard.tsx`、`Leads.tsx` 中的所有 `style=`；儀表板圖表若使用色碼，改為讀取 CSS 變數（`getComputedStyle(document.documentElement).getPropertyValue('--coral-deep')` 等）；系列色依序 `--coral-deep`、`--accent-teal`、`--accent-amber`、`--muted`
- [X] T053 [US3] 執行 `npm run lint:colors -w apps/web`，對整個 `apps/web/src` 0 違規（SC-001）；T009 測試中「真實 src/ 結果為空」的斷言此時必須通過

**Checkpoint**: 三個故事都完成，所有新舊測試通過。

---

## Phase 6: Polish & Cross-Cutting

- [X] T054 [P] 建立截圖基準：在 `apps/web/tests/e2e/theme-rhythm.spec.ts` 加入 `toHaveScreenshot`（`/`、`/consultants`、`/consultants/amy-lin`、`/insights`、`/assessment`，mobile 與 desktop，`maxDiffPixelRatio: 0.01`，遮罩 `.reco-card` 內的動態姓名）；執行 `npx playwright test theme-rhythm --update-snapshots` 產生基準並提交
- [X] T055 [P] 更新 `apps/web/tests/e2e/SELECTORS.md`：記錄新增的 `data-surface`、`.cta-band`、`.btn-on-dark`、`.wordmark`，以及 `.btn-line` 不再代表 LINE 綠
- [X] T056 [P] 更新 `specs/002-panic-first-aid/research.md`（新增一段「主題 token」）：panic-kit 的 Shadow DOM 樣式（`widgets/panic-kit/src/views/styles.ts`）MUST 使用 `var(--token, 後備值)` 寫法，後備值取自 `HunterWeb 設計規範/tokens.css`，例如 `var(--canvas, #faf9f5)`、`var(--coral-deep, #a9583e)`、`var(--font-display, "Noto Serif TC", Georgia, serif)`；並在 `specs/004-design-theme/quickstart.md` Q20 註明「待 002 實作後啟用」（FR-013）
- [X] T057 執行 `npm run build -w apps/web && npm run lhci`：手機 TTI ≤ 3000ms、a11y ≥ 0.9（SC-002、SC-003、Q18）。若 TTI 超標，先檢查 Network 中 Noto Serif TC 分片總量是否 > 150 KB；超標時改採 research R2 備案（建置時子集化），並把結果記錄在 `specs/004-design-theme/research.md` R2
- [ ] T058 依 `specs/004-design-theme/quickstart.md` 執行人工情境 Q9、Q12、Q13、Q17、Q19，把結果（日期、通過／問題）追加到 quickstart 末尾的「驗收紀錄」小節

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup（T001～T004）**：無相依；T004 依賴 T003
- **Foundational（T005～T014）**：依賴 Setup；T007 依賴 T004、T005；T008 依賴 T004；T011 依賴 T009、T010；T013 依賴 T004；T014 依賴 T012、T013。**阻擋所有故事**
- **US1（T015～T031）**：依賴 Foundational
- **US2（T032～T046）**：依賴 Foundational；與 US1 改同一個 `global.css` 與部分相同頁面，**建議在 US1 之後**（T037 會改動所有頁面的外層結構）
- **US3（T047～T053）**：依賴 Foundational；只改 admin 檔案與 global.css 的 Admin 段落，可與 US2 平行
- **Polish（T054～T058）**：依賴所有故事完成

### User Story Dependencies

- **US1 (P1)**：獨立，MVP
- **US2 (P2)**：技術上可在 Foundational 後開始，但會與 US1 在 `global.css`、`index.astro`、`[slug].astro`、`AssessmentForm.tsx` 產生衝突 → 依序做
- **US3 (P3)**：獨立（T053 的「整個 src/ 0 違規」需要 US1 的 T031 也完成）

### Within Each Story

- 測試任務先寫並確認失敗
- `global.css` 的段落任務（同一檔案）依序執行，不標 [P]
- 不同元件檔案的修改可平行

## Parallel Examples

### Foundational

```text
T005 contrast.ts  |  T008 tokens-drift.test.ts  |  T009 no-hardcoded-colors  |  T010 copy-lint  |  T012 fonts.css
（T006、T007 在 T005 完成後平行）
```

### User Story 1

```text
先：T015、T016（測試，平行）
global.css 依序：T017 → T018 → T019 → T020 → T021
平行：T024 ConsultantDirectory | T025 AptitudeTest | T026 AssessmentForm | T027 ArticleList+index | T028 assessment 文案 | T029 字標 | T030 favicon
最後：T022 → T023（BookingLink 的 variant 先完成）→ T031 清理
```

### User Story 2

```text
先：T032、T033（測試）；T034 Section、T035 CtaBand（平行）
然後：T036 → T037（版面基礎）
平行：T039 目錄 | T040 顧問頁 | T042 性向 | T043 專欄列表 | T044 文章 | T045 404
依序：T038 首頁、T041 評估、T046 同意橫幅
```

### User Story 3

```text
T047 測試 → T048、T049 → 平行 T050 | T051 | T052 → T053
```

## Implementation Strategy

### MVP（只做 US1）

1. Phase 1 + Phase 2
2. Phase 3（US1）→ 驗證 T015、T016、既有 a11y 測試、`lint:copy`
3. 給業主看首頁、目錄、顧問頁的新配色與字體（此時仍是舊版面結構）

### 漸進交付

1. US1 → 換色、換字、元件（最大視覺改變，風險最低）
2. US2 → 頁面節奏、首頁主視覺、深色頁尾（版面結構改變）
3. US3 → 後台
4. Polish → 截圖基準、Lighthouse、人工驗收

### 提醒

- `.specify/feature.json` 目前指向 004；實作 004 前先建立分支 `004-design-theme`。
- 003 的新頁面（落地頁、麵包屑、作者區塊）在 004 完成後實作，直接使用 `Section`、`.badge` 等主題 class。
