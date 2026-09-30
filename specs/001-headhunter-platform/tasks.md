---

description: "Test-first task list for 001-headhunter-platform (test code only)"
---

# Tasks: HunterWebs 獵頭顧問平台 — 測試程式碼

**Input**: `/specs/001-headhunter-platform/` 的 plan.md、spec.md、research.md、data-model.md、contracts/、quickstart.md

**Prerequisites**: plan.md、spec.md、`.specify/memory/constitution.md` v1.0.0

**範圍**：依照使用者要求，這份清單**只有測試程式碼**，以及讓測試跑得起來所需要的測試基礎設施和測試資料。產品的實作任務不在這份清單中；測試寫完之後，再追加實作任務，例如重新執行 `/speckit-tasks`，或執行 `/speckit-converge`。

**TDD 規則**（憲章原則 V）：

- 每個測試任務都寫明它要測的**模組介面**（檔案路徑與函式簽章）。測試要先照這個介面寫出來，並確認在實作還不存在時**會失敗（紅燈）**。
- 做實作時 MUST 遵守這些介面；要修改介面時，MUST 同步修改對應的測試。

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**：可以平行進行，也就是改的是不同檔案，而且不依賴其他還沒完成的任務
- **[Story]**：對應 spec.md 的 User Story（US1～US7）
- 每個任務都寫明檔案路徑；路徑依照 plan.md 的 monorepo 結構

## 測試資料約定（所有任務共用）

**測試顧問名單**（`supabase/seed.sql` 與 `packages/core/tests/fixtures/consultants.ts` 內容必須一致）：

| slug | 專業領域 | 地區 | 職級 | line_url | 狀態 |
|------|----------|------|------|----------|------|
| `amy-lin` | `semi.advanced-process` | `HSZ`, `TPE` | senior, executive | `https://line.me/R/ti/p/@amy` | active |
| `ben-chen` | `finance.banking` | `TPE` | mid, senior | `https://line.me/R/ti/p/@ben` | active |
| `cathy-wu` | `management.executive` | `TPE`, `TXG` | executive | `https://lin.ee/cathy01` | active |
| `david-huang` | `semi.packaging` | `KHH`, `TNN` | mid, senior | （空白，用來測試備援） | active |
| `eva-lee` | `tech.software` | `TPE`, `HSZ` | junior, mid | `https://line.me/R/ti/p/@eva` | active |

**清單與網站設定**：

- **專業領域代碼**：`semi`、`semi.advanced-process`、`semi.packaging`、`finance`、`finance.banking`、`management`、`management.executive`、`tech`、`tech.software`
- **地區代碼**：`TPE`、`NWT`、`HSZ`、`TXG`、`TNN`、`KHH`
- **公司官方 LINE**：`https://line.me/R/ti/p/@hunterwebs`
- **同意條款版本**：`2026-10-01`
- **小數據遮蔽門檻**：5
- **聯絡資料保存天數**：730

**測試帳號**（密碼都是 `password123`）：

| 帳號 | 角色 |
|------|------|
| `admin@test.local` | admin，`can_review_articles=true` |
| `amy@test.local` | consultant → `amy-lin` |
| `ben@test.local` | consultant → `ben-chen` |

---

## Phase 1: Setup（測試基礎設施）

**Purpose**: 建立 monorepo 的骨架和各測試工具的設定，讓 `npm test`、`npm run test:db`、`npm run test:e2e`、`npm run lhci` 都可以執行。

- [X] T001 在 repo 根目錄建立 `package.json`：
  - npm workspaces：`apps/web`、`packages/core`、`jobs`、`widgets/panic-kit`
  - scripts：`test`（跑各 workspace 的 vitest）、`test:db`（`supabase test db`）、`test:e2e`（`npm run test:e2e -w apps/web`）、`lhci`、`typecheck`
  - 另外建立 `tsconfig.base.json`：`strict: true`、`target: ES2022`、`moduleResolution: bundler`
- [X] T002 [P] 建立 `packages/core/package.json` 和 `packages/core/vitest.config.ts`：
  - environment 用 node
  - 覆蓋率工具用 v8
  - `matching/`、`privacy/`、`schemas/`、`scoring/` 的 lines 覆蓋率門檻 90%
- [X] T003 [P] 建立 `apps/web/vitest.config.ts`，分成兩個 project：
  - `unit`：`tests/unit/**`，environment 用 happy-dom
  - `contract`：`tests/contract/**`，environment 用 node，`setupFiles: tests/support/env.ts`
- [X] T004 [P] 建立 `jobs/package.json` 和 `jobs/vitest.config.ts`，測試路徑為 `*/tests/**/*.test.ts`，environment 用 node。
- [X] T005 [P] 建立 `apps/web/playwright.config.ts`：
  - `testDir: tests/e2e`，`baseURL: http://localhost:4321`
  - projects：`mobile`（WebKit，viewport 390×844，`isMobile: true`）、`desktop`（Chromium，1280×800）
  - `webServer`：`npm run build && npm run preview`，`reuseExistingServer: !process.env.CI`
  - 標記 `@slow` 的測試只在 CI 的 nightly job 執行
- [X] T006 [P] 執行 `npx supabase init`，產生 `supabase/config.toml`：
  - 開啟 auth 的 email 密碼登入，關閉 email 確認
  - 在 `supabase/tests/` 放一份 `README.md`，說明每個 pgTAP 檔案開頭都要 `create extension if not exists pgtap;`
- [X] T007 [P] 建立 `apps/web/lighthouserc.json`：
  - collect URL：`/`、`/consultants`、`/consultants/amy-lin`
  - 使用手機預設的 simulated throttling
  - assert `interactive` ≤ 3000ms、`categories:accessibility` ≥ 0.9
- [X] T008 [P] 建立 `apps/web/.env.test.example`，列出以下變數並附上說明：
  - `PUBLIC_SUPABASE_URL`、`PUBLIC_SUPABASE_ANON_KEY`、`SUPABASE_SERVICE_ROLE_KEY`：使用本機 `supabase start` 的輸出
  - `COMPANY_LINE_URL`
- [X] T009 建立 `.github/workflows/ci.yml`，依序執行下列 job，任何一個失敗都會讓整個 workflow 失敗（憲章「開發流程與品質關卡」）：
  1. `npm ci`
  2. `typecheck`
  3. `npm test`
  4. `supabase start` → `npm run test:db`
  5. `npm run test:e2e`
  6. `npm run lhci`

**Checkpoint**: 每個測試指令都能執行。因為實作還不存在，出現紅燈是預期的結果。

---

## Phase 2: Foundational（共用測試資料與測試輔助工具）

**Purpose**: 所有 User Story 的測試都會用到的種子資料、fixtures 和輔助工具。

**⚠️ CRITICAL**: 這個 phase 完成之前，各 User Story 的測試無法執行。

- [X] T010 建立 `supabase/seed.sql`，寫入上方「測試資料約定」的全部資料：
  - 專業領域與地區清單、5 位測試顧問、`site_settings`、3 個測試帳號（`auth.users` 加 `staff`）
  - `matching_config` 預設值：`w_specialty_exact=50`、`w_specialty_parent=25`、`w_region=25`、`w_level=15`、`w_direction=10`、`w_competency=0`、`min_score=40`、`max_recommendations=3`
  - `question_sets` 的 `kind=assessment`、`version=1`、`status=published` 一份，題目依序對應 `maps_to`：`specialty`、`years`、`region`、`direction`（每題都 `required=true`）
  - 另一份 `kind=assessment`、`version=0`、`status=retired` 的問卷，供 409 測試使用
- [X] T011 [P] 建立 `supabase/tests/00_helpers.sql`，在 `tests` schema 中提供以下函式：
  - `tests.as_anon()`
  - `tests.as_user(p_email text)`：`set local role authenticated`，並把 `request.jwt.claims` 的 sub 設成該使用者的 id
  - `tests.as_service()`
  - `tests.make_assessment(p_recommended text[], p_with_contact boolean) returns uuid`：以 service 身分建立一筆作答和它的推薦；`p_with_contact` 為 true 時，另外建立 `private.contacts`
- [X] T012 [P] 建立 `apps/web/tests/support/db.ts`，提供：
  - `serviceClient()`
  - `clientAs(email)`：登入後回傳帶該使用者 session 的 client
  - `resetDynamicTables()`：truncate `assessments`、`assessment_recommendations`、`private.contacts`、`private.contact_audit`、`aptitude_results`、`articles`、`article_sources`、`analytics.events`、`analytics.daily_metrics`（`ai_suggestions` 屬於種子資料，不重設）
  - `listEvents()`
  - `apps/web/tests/support/env.ts` 從 `.env.test` 載入環境變數
- [X] T013 [P] 建立 `apps/web/tests/e2e/fixtures.ts`，擴充 Playwright 的 `test`：
  - `consent: 'accept' | 'decline' | 'unset'`：透過 `addInitScript` 把 localStorage 的 `hw_consent` 設成 `accepted` 或 `declined`
  - `capturedEvents`：攔截 `**/api/events`，記錄 request body 之後照常放行
  - `lineNav`：攔截 `https://line.me/**` 和 `https://lin.ee/**`，回傳 200 的空白頁，並記錄被開啟的 URL
  - 匯出 `expectAtMostClicks(page, n)` 計數工具
- [X] T014 [P] 建立 `packages/core/tests/fixtures/consultants.ts`：匯出 `testConsultants: ConsultantForMatch[]`，內容和 `seed.sql` 完全一致；另外匯出 `testLists: { specialties: string[], regions: string[] }`。
- [X] T015 [P] 在 `jobs/fixtures/` 建立顧問名片 CSV fixtures，欄位名稱依照 contracts/consultant-sheet.md：

  | 檔案 | 內容 |
  |------|------|
  | `consultants.sample.csv` | 5 位顧問，全部有效 |
  | `consultants.invalid-region.csv` | amy 的 `regions` 為 `HSZ, 高熊` |
  | `consultants.paused.csv` | ben 的 `status` 為 `暫停` |
  | `consultants.bad-line.csv` | amy 的 `line_url` 為 `http://example.com/amy` |
  | `consultants.missing-row.csv` | 沒有 eva |
- [X] T016 [P] 建立 `packages/core/tests/fixtures/events.ts`：為 contracts/events.md 中的 11 種事件類型，各提供一個**有效**事件的建構函式 `validEvent(type)`。
- [X] T017 [P] 建立 `apps/web/tests/support/simulate-traffic.ts`，匯出 `simulateTraffic({ visits: 100, assessmentStarts: 20, assessmentCompletes: 10, bookings: 5, campaign?: string, day: string })`：用 service client 直接寫入 `analytics.events`。每一次 visit 使用不同的 `visitor_id` 和 `session_id`，並各寫入一筆 `page_view`。

**Checkpoint**: `supabase db reset` 會載入種子資料，而且 fixtures 可以被各測試匯入。

---

## Phase 3: User Story 1 — 瀏覽顧問目錄並透過 LINE 預約（Priority: P1）🎯 MVP

**Goal**: 驗證顧問目錄、篩選、個人頁、LINE 預約與備援、試算表同步、匿名事件都符合規格。

**Independent Test**: 只執行 US1 的測試，全部通過就代表：訪客從首頁最多 3 次點擊就能到 LINE（SC-001）、篩選正確、同步規則正確，而且拒絕追蹤時不會寫入任何事件。

### 單元測試

- [X] T018 [P] [US1] 撰寫 `packages/core/tests/schemas/consultant-row.test.ts`。
  - **測試對象**：`parseConsultantRow(row: Record<string,string>, lists: {specialties: string[], regions: string[]}): { ok: true, value: ConsultantInput, warnings: string[] } | { ok: false, errors: string[] }`，來自 `packages/core/schemas/consultant-row.ts`
  - **要驗證的規則**：
    - `slug` 必須符合 `^[a-z0-9-]{3,40}$`
    - `name`「1–20 字」
    - `bio`「≤ 300 字」
    - `service_hours`「≤ 60 字」
    - `specialties`、`regions` 用 `、` 或 `,` 分隔，而且代碼必須存在於 lists
    - `career_levels` 的值只能是 `junior`、`mid`、`senior`、`executive`
    - `status`：`上線` 對應 `active`、`暫停` 對應 `paused`，其他值都是錯誤
    - `line_id` 以 `@` 開頭
    - `line_url` 不符合 `^https://(line\.me|lin\.ee)/` 時，**不算錯誤**：`value.lineUrl=null`，並在 warnings 中加一條
  - **錯誤訊息**：必須是繁體中文，而且 `regions` 含 `高熊` 時，錯誤訊息要**完全等於** `regions：「高熊」不在清單中`
- [X] T019 [P] [US1] 撰寫 `apps/web/tests/unit/booking.test.ts`。
  - **測試對象**：`resolveBooking(c: {status, lineUrl, lineId} | null, company: {lineUrl, lineId}): { href: string, lineId: string, target: 'consultant' | 'company' }`，來自 `apps/web/src/lib/booking.ts`
  - **要驗證的情境**：
    - `active` 且有有效 URL → 回傳 consultant
    - `paused` → 回傳 company
    - `lineUrl=null` → 回傳 company（david-huang 就是這種情況）
    - 傳入 `null` → 回傳 company
- [X] T020 [P] [US1] 撰寫 `apps/web/tests/unit/filter.test.ts`。
  - **測試對象**：`filterConsultants(list, { regions: string[], specialties: string[] }, specialtyTree)`，來自 `apps/web/src/lib/filter.ts`
  - **要驗證的規則**：
    - 不同維度之間是 AND，同一維度的多個值之間是 OR
    - 選了上層領域 `semi` 時，要包含 `semi.advanced-process` 和 `semi.packaging` 的顧問
    - 排除 `paused` 的顧問
    - 結果依 `sort_order` 排序
    - 條件 `KHH` 加 `semi` 只回傳 `david-huang`
    - 條件 `KHH` 加 `finance` 回傳空陣列
- [X] T021 [P] [US1] 撰寫 `apps/web/tests/unit/source.test.ts`。
  - **測試對象**：`captureSource(url: URL, referrer: string, store: Storage): Source`，來自 `apps/web/src/lib/source.ts`
  - **要驗證的規則**：
    - 同一個工作階段只記錄**第一次**的 utm 參數（首次接觸）
    - `referrerHost` 只保留網域
    - 忽略 `utm_*` 以外的 query 參數
    - 沒有 utm 也沒有 referrer 時，所有欄位都是 null
- [X] T022 [P] [US1] 撰寫 `apps/web/tests/unit/consent.test.ts`。
  - **測試對象**：`getConsent()`、`setConsent('accepted' | 'declined')`、`track(event)`、`getVisitorId()`、`flush(): Promise<void>`（立即送出目前這一批事件），來自 `apps/web/src/lib/analytics.ts`
  - **要驗證的規則**：
    - 還沒同意或已拒絕時，`track` 不會呼叫 `navigator.sendBeacon`，也不會產生 visitorId
    - 同意之後才產生 UUID 格式的 visitorId，並寫入 localStorage
    - 同一個頁面內的多個事件，合併成一批送出
- [X] T023 [P] [US1] 撰寫 `packages/core/tests/schemas/events.test.ts`。
  - **測試對象**：`validateEvent(e): { ok: boolean, reason?: string }` 和 `sanitizePath(p: string): string`，來自 `packages/core/schemas/events.ts`
  - **要驗證的規則**：
    - T016 的 11 種有效事件都通過
    - `props` 多了任何一個欄位就拒絕
    - 字串值不符合 `^[a-z0-9._-]{1,40}$`（縣市代碼除外）就拒絕，例如 `consultant: "amy@x.com"`
    - 不在白名單中的 `type` 拒絕
    - `sanitizePath('/a?x=1#y')` 等於 `/a`

### 契約與整合測試

- [X] T024 [P] [US1] 撰寫 `apps/web/tests/contract/events-api.test.ts`，連線本機 Supabase。
  - **測試對象**：`createEventsHandler({ db, now, rateLimiter }): (req: Request) => Promise<Response>`，來自 `apps/web/src/server/events.ts`
  - **要驗證的規則**（依照 contracts/http-api.md 的 POST `/api/events`）：
    - 有效的批次回傳 204，而且所有事件都寫入
    - 一批中混有無效事件時，只丟棄無效的，其他照常寫入
    - `path` 寫入時已經去掉 query
    - 超過 20 筆回傳 422，`error.code='too_many_events'`
    - rateLimiter 拒絕時回傳 429，`error.code='rate_limited'`
    - 寫入的資料列只包含 data-model 中 `analytics.events` 定義的欄位
- [X] T025 [P] [US1] 撰寫 `jobs/sheet-sync/tests/sync.test.ts`。
  - **測試對象**：`runSheetSync(deps: { readSheet(): Promise<Row[]>, db, writeStatus(rowIndex, msg), fetchPhoto, triggerBuild(), now }): Promise<{ skipped: boolean, changed: number, failed: number }>`，來自 `jobs/sheet-sync/src/sync.ts`
  - **要驗證的情境**（使用 T015 的 fixtures）：

    | fixture | 預期結果 |
    |---------|----------|
    | sample | 寫入 5 筆，`triggerBuild` 被呼叫 1 次 |
    | 同一份資料再跑一次 | `changed=0`，**沒有**呼叫 `triggerBuild` |
    | invalid-region | amy **沒有**被寫入（資料庫中 amy 維持舊值），其他列照常寫入；`writeStatus` 收到 `❌ regions：「高熊」不在清單中` |
    | paused | ben 的 `status='paused'` |
    | missing-row | eva 被設成 `paused`，**沒有**被刪除 |
    | bad-line | amy 的 `line_url=null`，而且狀態訊息以 `⚠️` 開頭 |
    | `readSheet` 拋出錯誤 | 回傳 `skipped:true`，資料庫沒有任何寫入，也沒有呼叫 `triggerBuild` |
- [X] T026 [P] [US1] 撰寫 pgTAP 測試 `supabase/tests/01_consultants_rls.sql`，對應 rls-policies.md 的第 3 項：
  - anon 查詢 `consultants` 時，查不到 `paused` 的顧問
  - anon 和 consultant 都無法 insert 或 update `consultants`
  - admin 只能 update `status`，update `name` 時會失敗
  - anon 可以讀取 `site_settings` 的公開欄位，但讀不到非公開欄位
- [X] T027 [P] [US1] 撰寫 pgTAP 測試 `supabase/tests/02_analytics_rls.sql`，對應 rls-policies.md 第 4 項的前半：
  - anon、amy、admin 直接 `select` `analytics.events` 或 `analytics.daily_metrics`，全部失敗或回傳 0 列
  - anon 無法 insert `analytics.events`

### 端到端測試

- [X] T028 [P] [US1] 撰寫 `apps/web/tests/e2e/us1-directory.spec.ts`，對應 quickstart 1.2、1.3：
  - 篩選地區 `KHH`：只顯示 `david-huang`，而且顯示「1 位」
  - 篩選地區 `HSZ` 加領域 `semi`：只顯示 amy
  - 篩選 `KHH` 加 `finance`：顯示文字「目前無完全符合的顧問」，並出現按鈕「清除篩選」和「聯繫公司官方 LINE」；按「清除篩選」後恢復顯示 5 位
- [X] T029 [P] [US1] 撰寫 `apps/web/tests/e2e/us1-booking.spec.ts`，對應 quickstart 1.1、1.4、1.5，以及 FR-004：
  - **mobile**：從 `/` 開始，點擊次數 ≤ 3 就讓 `lineNav` 記錄到 `https://line.me/R/ti/p/@amy`
  - **desktop**：在 `/consultants/amy-lin` 按「預約服務」，顯示 QR Code 的 `<svg>` 和文字 `@amy`
  - `/consultants/david-huang` 的預約按鈕 href 等於公司 LINE
  - 直接開啟 `/consultants/cathy-wu` 可以看到完整的名片
- [X] T030 [P] [US1] 撰寫 `apps/web/tests/e2e/us1-tracking.spec.ts`，對應 quickstart 1.8、1.9：
  - **consent=accept**：在 amy 的個人頁按預約，`capturedEvents` 中有 `{type:'booking_click', props:{consultant:'amy-lin', from:'profile'}}`，而且 `listEvents()` 查得到這一列
  - **consent=decline**：瀏覽 3 頁並按一次預約，`capturedEvents` 是空的、`listEvents()` 是 0 列，而且 LINE 仍然正常開啟
  - **consent=unset**：頁面上出現同意橫幅；拒絕之後，網站功能完全正常
- [X] T031 [US1] 撰寫 `apps/web/tests/e2e/us1-sync-rebuild.spec.ts`，標記 `@slow`、以 serial 模式執行，對應 quickstart 1.6、1.7：
  - 用 `consultants.paused.csv` 執行 `runSheetSync` 並重新建置後，`/consultants` 不再顯示 ben；`/consultants/ben-chen` 顯示「此顧問目前暫停服務」，預約按鈕導向公司 LINE
  - 用 `consultants.invalid-region.csv` 同步並重新建置後，amy 的頁面內容維持不變

**Checkpoint**: US1 的測試都寫好了，而且因為實作還不存在，目前全部是紅燈。

---

## Phase 4: User Story 2 — 完成適性評估並獲得顧問推薦（Priority: P2）

**Goal**: 驗證配對結果是確定性的、SC-004 的準確度、個資同意規則、聯絡資料的權限隔離，以及錯誤時保留使用者的草稿。

**Independent Test**: 只執行 US2 的測試，全部通過就代表：以「半導體製程、10 年、新竹」作答會推薦 amy；同樣的答案得到同樣的推薦；顧問 A 看不到沒有推薦他的求職者的聯絡資料。

### 單元測試

- [X] T032 [P] [US2] 撰寫 `packages/core/tests/matching/match.test.ts`。
  - **測試對象**：`match(input: { specialties: string[], region: string, years: number, level: Level, direction?: string }, consultants: ConsultantForMatch[], config: MatchingConfig, tree: SpecialtyTree, regionNames: Record<string, string>): { recommendations: { slug, score, rank, reasons: string[] }[], fallback: boolean }`，來自 `packages/core/matching/index.ts`。第 5 個參數 `regionNames` 用來產生「服務新竹」這類推薦理由
  - **要驗證的規則**：
    - 專業領域完全吻合的分數，高於只有上層類別吻合
    - 地區吻合會加分
    - `paused` 的顧問不會出現在推薦中
    - 最多 `max_recommendations`（3）位
    - 分數相同時，先比地區吻合度，再比 slug 的字母順序
    - 所有人的分數都低於 `min_score` 時，回傳 `fallback=true` 和空陣列
    - `reasons` 的格式為 `專精半導體・先進製程`、`服務新竹`
    - `w_competency=0` 時，職能資料不影響結果
    - 同一個輸入執行 100 次，結果完全相同；把 consultants 陣列的順序打亂之後，結果也相同（FR-012）
- [X] T033 [P] [US2] 建立 `packages/core/tests/fixtures/sc004-scenarios.json`，內容是 20 組情境：
  - 每一組的格式為 `{ id, input, expectedBest: slug | 'company', provisional: true }`
  - 情境要涵蓋 5 位顧問、公司備援，以及跨地區和跨領域的組合
  - `provisional: true` 的意思是：業主提供正式答案之前，這是依照測試名單推導出的暫定答案
- [X] T034 [US2] 撰寫 `packages/core/tests/matching/sc004.test.ts`：
  - 讀取 T033 的情境，對每一組執行 `match`
  - 計算 `expectedBest` 出現在推薦中的組數（`expectedBest='company'` 時，改為檢查 `fallback=true`）
  - 斷言至少 18 組通過（SC-004）
  - 用 `test.each` 輸出每一組的結果，方便業主核對
  - 依賴 T033
- [X] T035 [P] [US2] 撰寫 `packages/core/tests/privacy/pii-detect.test.ts`。
  - **測試對象**：`containsPii(text: string): boolean`，來自 `packages/core/privacy/pii.ts`
  - **要偵測出的格式**：email、`0912-345-678`、`0912345678`、`+886 912 345 678`、`(02)2345-6789`
  - **不能誤判的內容**：`10 年`、`2026-10-01`、`3.5 億`
- [X] T036 [P] [US2] 撰寫 `packages/core/tests/schemas/assessment-request.test.ts`。
  - **測試對象**：`AssessmentRequest` 的 zod schema，來自 `packages/core/schemas/assessment.ts`
  - **要驗證的規則**：
    - `contact` 可以省略，也可以是 null
    - 提供 `contact` 時，`name`、`email`、`phone`、`lineId`「至少要填一個」
    - 提供 `contact` 時，`consentVersion` 必填
    - email 格式錯誤時，錯誤訊息是中文
- [X] T037 [P] [US2] 撰寫 `packages/core/tests/matching/report.test.ts`。
  - **測試對象**：`buildReport(input, recommendations): { positioning: string, directions: string[] }`，來自 `packages/core/matching/report.ts`
  - **要驗證的規則**：`positioning` 不是空字串；`directions` 有 1–5 項；同樣的輸入得到同樣的輸出
- [X] T038 [P] [US2] 撰寫 `apps/web/tests/unit/draft.test.ts`。
  - **測試對象**：`createDraftStore(kind: 'assessment' | 'aptitude', setVersion: number, storage)` 的 `save`、`load`、`clear`、`hasDraft`、`migrateFrom(oldVersion, currentQuestionIds)`，來自 `apps/web/src/lib/draft.ts`
  - **要驗證的規則**：
    - 不同 `setVersion` 的草稿互相隔離
    - 用新版本載入舊草稿時，只保留新版本中仍然存在的題目 ID
    - 送出成功後呼叫 `clear`，草稿就會清掉

### 契約與整合測試

- [X] T039 [US2] 撰寫 `apps/web/tests/contract/assessments-api.test.ts`，連線本機 Supabase，每個測試開始前執行 `resetDynamicTables()`。
  - **測試對象**：`createAssessmentsHandler({ db, now, rateLimiter })`，來自 `apps/web/src/server/assessments.ts`
  - **要驗證的規則**（依照 contracts/http-api.md 的 POST `/api/assessments`）：
    - 有效作答回傳 201，response shape 符合契約，而且 `recommendations[0].slug='amy-lin'`
    - 漏填回傳 422 `missing_required`，`fields` 中列出漏填的題目 ID
    - 有 contact 但沒有 `consentVersion`，或 `consentVersion` 不等於 `2026-10-01`，回傳 422 `consent_required`
    - answers 裡含有 email 回傳 422 `pii_in_answers`
    - 使用 retired 的問卷回傳 409 `set_retired`
    - 讓 db stub 拋出錯誤時回傳 503 `store_unavailable`
    - 沒有顧問達到門檻時，`fallback.booking.lineUrl` 等於公司 LINE
    - 同樣的 body 送兩次，`recommendations` 完全相同
    - 有 contact 時，`private.contacts` 新增一列，`consent_version='2026-10-01'`，而且 `consented_at` 有值
    - 沒有 contact 時，`private.contacts` 維持 0 列
    - `assessments.answers` 中不含任何 contact 欄位
- [X] T040 [P] [US2] 撰寫 pgTAP 測試 `supabase/tests/03_contacts_rls.sql`，對應 rls-policies.md 的第 1、6 項：
  - 用 `tests.make_assessment(array['amy-lin'], true)` 建立資料
  - `as_user('amy@test.local')` 查得到這筆聯絡資料
  - `as_user('ben@test.local')` 查詢 `select count(*)` 的結果是 0
  - consultant 無法 insert `private.contacts`
  - amy 只能 update 自己可見那筆的 `last_interaction_at`，update `email` 會失敗
  - admin 刪除聯絡資料之後，`assessments` 還在，而且 `private.contact_audit` 多一列 `action='delete'`，這一列中不含 email
- [X] T041 [P] [US2] 撰寫 pgTAP 測試 `supabase/tests/04_assessments_rls.sql`，對應 rls-policies.md 第 7 項：
  - consultant 只查得到有推薦自己的 `assessments` 和 `assessment_recommendations`
  - anon 讀取 `matching_config` 回傳 0 列
  - anon 讀不到 `status<>'published'` 的 `question_sets`
  - 已經 `published` 的 `questions`，即使是 admin 也無法 update（觸發器擋下）
- [X] T042 [P] [US2] 撰寫 pgTAP 測試 `supabase/tests/05_contacts_retention.sql`：
  - 建立 `last_interaction_at` 分別是 731 天前和 729 天前的兩筆聯絡資料
  - 執行 `private.purge_expired_contacts(now())` 之後，只刪掉 731 天前的那一筆
  - `contact_audit` 記錄 `action='expire'`

### 端到端測試

- [X] T043 [P] [US2] 撰寫 `apps/web/tests/e2e/us2-assessment.spec.ts`，對應 quickstart 2.1、2.2、2.3、2.5、2.7：
  - 問卷頁可以看到總題數或進度
  - 以「半導體、10 年、新竹」作答後，報告中有 amy 和她的推薦理由
  - 同樣的答案送兩次，推薦名單相同
  - 故意漏填一題就送出，該題被標示出來，其他答案都還在
  - 以「金融、高雄」作答時，報告中出現公司官方 LINE 和原因說明
  - 從報告中按 amy 的預約，`lineNav` 記錄到 `@amy`
- [X] T044 [P] [US2] 撰寫 `apps/web/tests/e2e/us2-consent.spec.ts`，對應 quickstart 2.4 和 US2-6：
  - 填了 Email 但沒有勾選同意就送出，出現提示「需勾選同意或清除聯絡資訊」，而且沒有送出任何 POST
  - 勾選同意之後送出成功
  - 完全不填聯絡資料也能看到完整報告
- [X] T045 [P] [US2] 撰寫 `apps/web/tests/e2e/us2-resilience.spec.ts`，對應邊界情況：
  - 作答到第 2 題時重新整理頁面，出現「繼續上次作答」和「重新開始」；選擇繼續後，答案都還在
  - 用 `page.route` 讓 `/api/assessments` 回傳 503，畫面顯示稍後重試的訊息，而且所有答案都還在

**Checkpoint**: US2 的測試都寫好了，而且目前全部是紅燈。

---

## Phase 5: User Story 3 — 顧問自助維護與後台（Priority: P3）

**Goal**: 驗證後台的登入、權限隔離、推薦名單、聯絡資料刪除、暫停顧問，以及匯出不含個資。

**Independent Test**: amy 登入後只能看到並處理自己的資料；未登入就開啟後台會被導向登入頁；admin 可以刪除聯絡資料、匯出 CSV。

- [X] T046 [P] [US3] 撰寫 pgTAP 測試 `supabase/tests/06_staff_rls.sql`，對應 rls-policies.md 第 2 項：
  - amy 只查得到自己的 `staff` 列
  - amy 無法 update ben 的 `consultants` 資料
  - amy 無法 update 或 delete ben 的文章（`articles.author_id` 為 ben）
  - amy 無法 update 自己的 `staff.role`
  - admin 可以 insert 或 update `staff`
- [X] T047 [P] [US3] 撰寫 `apps/web/tests/contract/exports-auth.test.ts`。
  - **測試對象**：`createExportsHandler({ db, sheets, now })`，來自 `apps/web/src/server/exports.ts`
  - **要驗證的規則**：
    - 沒有 token 回傳 401
    - amy 的 token 回傳 403
    - admin 用 `target=csv` 匯出 `kind=daily_metrics`，回傳 200 `text/csv`，header 列的欄位名稱是中文
    - admin 用 `target=sheet` 匯出時，呼叫 `sheets.writeTab`，並回傳 `sheetUrl`
    - 所有 `kind` 產生的輸出中，都**不含** `email`、`phone`、`name`、`line_id` 這些欄位名稱，也不含 seed 中任何測試聯絡資料的值
- [X] T048 [P] [US3] 撰寫 `apps/web/tests/e2e/us3-admin-auth.spec.ts`，對應 quickstart 2.9：
  - 未登入開啟 `/admin`，被導向 `/admin/login`
  - amy 登入後，看得到「我的推薦名單」，看不到「匯出」和「顧問管理」
  - admin 登入後，全部都看得到
- [X] T049 [P] [US3] 撰寫 `apps/web/tests/e2e/us3-admin-contacts.spec.ts`，對應 quickstart 2.6、2.10：
  - 準備資料：`tests.make_assessment(['amy-lin'], true)`，或透過 API 建立
  - amy 的推薦名單中看得到這筆聯絡資料；ben 的名單是空的
  - admin 刪除這筆聯絡資料之後，amy 的名單中這一筆只剩匿名的作答摘要
- [X] T050 [P] [US3] 撰寫 `apps/web/tests/e2e/us3-admin-status.spec.ts`，對應 FR-034：
  - admin 在顧問管理頁把 cathy 設成暫停
  - 用 service client 確認 `consultants.status='paused'`，而且建置掛鉤被呼叫（用 mock 建置掛鉤的 URL 來驗證）
  - amy 登入後看不到任何狀態切換控制項

**Checkpoint**: US3 的測試都寫好了，而且目前全部是紅燈。

---

## Phase 6: User Story 4 — 職能與性向測驗（Priority: P4）

**Goal**: 驗證測驗的計分、結果去識別化、中斷後接續作答，以及預約入口。

**Independent Test**: 完成一次測驗後，結果至少有 3 項特質和 3 個建議職務；`aptitude_results` 中沒有任何可以串接到個人的欄位。

- [X] T051 [P] [US4] 在 `supabase/seed.sql` 補上 `kind=aptitude`、`version=1`、`published` 的測驗：
  - 12 題 `likert5`，其中 2 題是反向計分
  - `dimensions` 有 4 個：`analytical`、`people`、`execution`、`innovation`
  - `job_mapping` 至少 6 條規則
- [X] T052 [P] [US4] 撰寫 `packages/core/tests/scoring/aptitude.test.ts`。
  - **測試對象**：`scoreAptitude(answers: Record<string, 1|2|3|4|5>, set: AptitudeSet): { scores: Record<string, number>, suggestedJobs: string[] }`，來自 `packages/core/scoring/aptitude.ts`
  - **要驗證的規則**：
    - 分數範圍 0–100
    - 反向題的計分方向正確
    - 至少 3 個維度、至少 3 個建議職務
    - 同樣的輸入得到同樣的結果
    - 缺題時拋出 `MissingAnswersError`，並帶有缺漏的題目 ID
    - 答案全部選 3 時，每個維度都是 50
- [X] T053 [P] [US4] 撰寫 `apps/web/tests/contract/aptitude-api.test.ts`。
  - **測試對象**：`createAptitudeHandler(...)`，來自 `apps/web/src/server/aptitude.ts`
  - **要驗證的規則**：
    - 有效作答回傳 201，response shape 符合契約，而且 `booking` 是公司 LINE
    - body 中帶有 `contact` 或 `source` 回傳 422 `unexpected_field`
    - `aptitude_results` 新增一列，`created_at` 的型別是 date，而且這張表中沒有 `visitor_id`、`session_id`、`source` 欄位（查詢 information_schema 確認）
    - 使用 retired 的測驗回傳 409 `set_retired`
- [X] T054 [P] [US4] 撰寫 pgTAP 測試 `supabase/tests/07_aptitude_rls.sql`：
  - admin 直接 select `aptitude_results` 回傳 0 列，或權限錯誤
  - admin 可以執行 `analytics.aptitude_distribution(from date, to date)`，回傳各維度的分布；人數小於 5 的區間值為 null（小數據遮蔽）
  - amy 無法執行這個函式
- [X] T055 [P] [US4] 撰寫 `apps/web/tests/e2e/us4-aptitude.spec.ts`，對應 quickstart 3.1、3.2：
  - 作答到第 5 題時重新整理，選擇接續後停在第 6 題
  - 完成測驗後，至少看到 3 個特質分數和 3 個建議職務
  - 按「請顧問進一步解讀」，`lineNav` 記錄到公司 LINE

**Checkpoint**: US4 的測試都寫好了，而且目前全部是紅燈。

---

## Phase 7: User Story 5 — 產業觀點與 AI 專欄（Priority: P5）

**Goal**: 驗證文章的結構、送審前的來源檢查、審核與發布權限、AI 協作標示，以及 AI 草稿不會自動發布。

**Independent Test**: 已發布的文章都有來源；AI 文章標示審核者；顧問和作者都無法自己發布。

- [X] T056 [P] [US5] 撰寫 `packages/core/tests/articles/source-check.test.ts`。
  - **測試對象**：`checkSources(urls: string[], fetcher: typeof fetch, timeoutMs = 5000): Promise<{ url: string, ok: boolean }[]>`，來自 `packages/core/articles/source-check.ts`
  - **要驗證的規則**：
    - HEAD 回傳 200 算通過
    - HEAD 回傳 405 時改用 GET，GET 回傳 200 算通過
    - 回應時間超過 5 秒算失敗
    - `http://` 開頭的網址直接算失敗
    - 多個網址平行檢查
- [X] T057 [P] [US5] 撰寫 `apps/web/tests/contract/article-submit.test.ts`。
  - **測試對象**：`createArticleSubmitHandler({ db, checkSources })`，來自 `apps/web/src/server/articles-submit.ts`
  - **要驗證的規則**：
    - 作者本人送審成功，文章變成 `in_review`
    - 非作者的 consultant 回傳 403
    - 缺少四個導讀段落中的任何一段，回傳 422 `incomplete_article`，`fields` 列出缺漏的段落
    - 0 筆來源回傳 422 `no_sources`
    - 有來源連結失效時回傳 422 `source_unreachable`，`fields` 列出失效的 URL
- [X] T058 [P] [US5] 撰寫 pgTAP 測試 `supabase/tests/08_articles_workflow.sql`，對應 rls-policies.md 第 5 項：
  - amy 把自己的文章改成 `published` 會失敗
  - admin（reviewer）可以把 `in_review` 改成 `published`，而且 `reviewer_id` 和 `published_at` 都有值
  - `ai_assisted=true` 而且作者就是 admin 時，admin 自己核准會失敗
  - `draft` 不能直接改成 `published`
  - anon 只查得到 `published` 的文章，和這些文章的 `article_sources`
- [X] T059 [P] [US5] 撰寫 `jobs/ai-drafts/tests/drafts.test.ts`。
  - **測試對象**：`runAiDrafts({ enabled, anthropic, db, topics })`，來自 `jobs/ai-drafts/src/run.ts`，使用 mock 的 Anthropic client
  - **要驗證的規則**：
    - `enabled=false` 時不呼叫 API、也不寫入任何資料
    - `enabled=true` 時，每個主題建立一篇 `status='draft'`、`ai_assisted=true` 的文章，四個段落都有內容，而且至少有 1 筆來源
    - 永遠不會把文章寫成 `published`
    - API 發生錯誤時不建立不完整的文章，並回傳失敗清單
- [X] T060 [P] [US5] 撰寫 `apps/web/tests/e2e/us5-articles.spec.ts`，對應 quickstart 3.5 和 US5：
  - 準備資料：2 篇 finance 文章（不同日期）、1 篇 tech 文章、1 篇 AI 協作文章、1 篇 draft
  - 在 `/insights` 選擇「金融」，只顯示 2 篇 finance 文章，而且新的排在前面
  - 來源連結都有 `target="_blank"` 和 `rel` 含 `noopener`
  - AI 文章顯示「AI 協作撰寫、經 ○○ 審閱」，○○ 是審核者名稱
  - 文章頁有連到 `/assessment` 和 `/consultants` 的 CTA
  - 直接開啟 draft 文章的 slug 回傳 404

**Checkpoint**: US5 的測試都寫好了，而且目前全部是紅燈。

---

## Phase 8: User Story 6 — 流量與成效儀表板（Priority: P6）

**Goal**: 驗證事件彙總的正確性、廣告歸因、小數據遮蔽，以及報表中沒有個資。

**Independent Test**: 模擬 100 次造訪後，儀表板的數字和模擬完全相同；B2B 報告中人數小於 5 的細項顯示「<5」。

- [X] T061 [P] [US6] 撰寫 `packages/core/tests/privacy/mask.test.ts`。
  - **測試對象**：`maskSmallCells<T>(rows: T[], valueKeys: (keyof T)[], threshold = 5): T[]`，來自 `packages/core/privacy/mask.ts`
  - **要驗證的規則**：
    - 1–4 變成字串 `<5`
    - 0 和 ≥5 維持原值
    - 可以設定不同的門檻
    - 不會修改傳入的陣列
- [X] T062 [P] [US6] 撰寫 `jobs/nightly/tests/aggregate.test.ts`，連線本機 Supabase。
  - **測試對象**：`aggregateDay(db, day: string)`，來自 `jobs/nightly/src/aggregate.ts`
  - **要驗證的規則**：
    - 用 `simulateTraffic` 寫入資料後，`daily_metrics` 中 `visits=100`、`assessment_start=20`、`assessment_complete=10`、`booking_click=5`
    - 帶 `campaign` 時，產生 `dim_key='campaign'` 的列
    - 同一天重複執行，結果一樣，資料不會加倍
- [X] T063 [P] [US6] 撰寫 `jobs/nightly/tests/housekeeping.test.ts`。
  - **測試對象**：`purgeOldEvents(db, now)`、`checkUsage(db, limitBytes)`、`keepAlive(db)`，來自 `jobs/nightly/src/housekeeping.ts`
  - **要驗證的規則**：
    - 13 個月又 1 天以前的事件會被刪除，13 個月以內的保留
    - 用量 ≥ 70% 時，`site_settings.usage.warn=true`
    - `keepAlive` 送出一次查詢，而且不會拋出錯誤
- [X] T064 [P] [US6] 撰寫 `apps/web/tests/contract/exports-b2b.test.ts`：
  - 準備資料：`daily_metrics` 中一個廣告活動的預約數為 3，另一個為 12
  - `kind=b2b_report` 匯出後，前者顯示 `<5`，後者顯示 `12`
  - 輸出中不含 `visitor_id`、`session_id`
  - `target=sheet` 時，分頁名稱符合 `^b2b_\d{4}-\d{2}$`
- [X] T065 [P] [US6] 撰寫 pgTAP 測試 `supabase/tests/09_metrics_functions.sql`，對應 rls-policies.md 第 4 項的後半：
  - admin 可以執行 `analytics.dashboard_summary(from, to)` 和 `analytics.top_paths(from, to, n)`，回傳的欄位中沒有 `visitor_id`
  - amy 和 anon 執行這兩個函式時，會發生權限錯誤
- [X] T066 [US6] 撰寫 `apps/web/tests/e2e/us6-dashboard.spec.ts`，對應 quickstart 3.6、3.8 和 US6-1：
  - 用 `simulateTraffic` 寫入今天的資料，然後執行 `aggregateDay`
  - admin 開啟儀表板並選「最近 30 天」，看到造訪 100、問卷開始率 20%、完成率 50%、預約 5
  - 另外用 `utm_campaign=semi-q4` 進站並按預約，重新彙總後，廣告活動表中 `semi-q4` 的預約數為 1
  - 依賴 T017、T062

**Checkpoint**: US6 的測試都寫好了，而且目前全部是紅燈。

---

## Phase 9: User Story 7 — 跨國職能資料庫（Priority: P7）

**Goal**: 驗證職能資料的結構、AI 建議必須經人工確認、成功案例已去識別化，以及只有 confirmed 的資料會被引用。

**Independent Test**: 查詢示範職能「半導體製程整合工程師」，可以看到台灣分類、O\*NET 職業、技能和各自的來源；`pending` 的建議不會被引用。

- [X] T067 [P] [US7] 在 `supabase/seed.sql` 補上示範資料：
  - `occupations_tw` 3 筆、`onet_occupations` 3 筆，例如 `17-2072.00`
  - 1 筆 `confirmed` 的 `competency_profiles`：「半導體製程整合工程師」，含 4 筆 `profile_items`，來源涵蓋 `tw`、`onet`、`case`
  - 1 筆 `placement_cases`
  - 1 筆 `pending` 的 `ai_suggestions`
- [X] T068 [P] [US7] 撰寫 `jobs/importers/tests/importers.test.ts`。
  - **測試對象**：`parseTwOccupations(csv)` 和 `parseOnet(dir)`，來自 `jobs/importers/src/`
  - **準備資料**：自備的小型 fixtures，放在 `jobs/importers/tests/fixtures/`
  - **要驗證的規則**：
    - 代碼的階層關係正確
    - O\*NET 的 `soc_code` 格式為 `^\d{2}-\d{4}\.\d{2}$`
    - 每一筆都帶 `source_version` 或 `onet_version`
    - 格式錯誤的列回傳錯誤清單
- [X] T069 [P] [US7] 撰寫 `jobs/competency-suggest/tests/suggest.test.ts`，使用 mock 的 Anthropic client：
  - 每一筆建議都寫成 `status='pending'`，並記錄 `model`
  - `enabled=false` 時不呼叫 API
  - 永遠不會直接寫入 `profile_items`
- [X] T070 [P] [US7] 撰寫 pgTAP 測試 `supabase/tests/10_competency.sql`：
  - `placement_cases` 的欄位集合**完全等於** data-model 定義的 `id`、`industry`、`job_title`、`level`、`key_skills`、`success_factors`、`year`
  - `ai_suggestions` 可以從 `pending` 改成 `confirmed` 或 `rejected`
  - 從 `confirmed` 改回 `pending` 會失敗
  - `confirmed` 時會新增一筆 `profile_items`，而且它的 `source_ref` 就是這筆建議的 id
  - amy 可以讀取職能資料，但無法寫入
- [X] T071 [P] [US7] 撰寫 `packages/core/tests/competency/usable.test.ts`。
  - **測試對象**：`usableProfiles(profiles)`，來自 `packages/core/competency/index.ts`
  - **要驗證的規則**：只回傳 `status='confirmed'` 的職能定義；所有 `pending` 或 `draft` 的資料都會被排除
- [X] T072 [P] [US7] 撰寫 `apps/web/tests/e2e/us7-competency.spec.ts`，對應 quickstart 3.9、3.10：
  - admin 在後台搜尋「半導體製程整合工程師」，看到台灣分類代碼、O\*NET `17-2072.00`、4 項技能，以及每一項的來源標籤
  - `pending` 的建議只出現在「待確認」列表，不會出現在職能詳情中
  - amy 可以查詢職能資料，但看不到編輯按鈕

**Checkpoint**: 7 個 User Story 的測試都寫好了。

---

## Phase 10: Polish & Cross-Cutting（跨故事的憲章關卡測試）

- [X] T073 [P] 撰寫 `apps/web/tests/e2e/privacy-scan.spec.ts`，標記 `@slow`，對應 SC-008 和憲章原則 II：
  - 先依序執行 US1、US2、US6 的主要流程，而且流程中一定要留一次聯絡資料
  - 以 service 身分掃描 `analytics.events.props`、`analytics.daily_metrics`，以及所有 export 的輸出
  - 對每一個值執行 `containsPii`，結果必須全部是 false
- [X] T074 [P] 撰寫 `apps/web/tests/e2e/a11y.spec.ts`，對應憲章原則 VI：
  - 用 `@axe-core/playwright` 掃描 `/`、`/consultants`、`/consultants/amy-lin`、`/assessment`，不能有 serious 或 critical 等級的問題
  - mobile project 中，所有 `button` 和預約連結的 bounding box 都要 ≥ 48×48
  - 開啟 `prefers-reduced-motion` 時沒有 CSS transition 超過 0ms
- [X] T075 [P] 撰寫 `apps/web/tests/e2e/panic-kit-embed.spec.ts`，對應 002 的整合與 events.md 的 `panic_kit` 事件：
  - 每個公開頁面都有 `<panic-kit>`
  - consent=accept 時，打開急救包並複製範本，`capturedEvents` 中有 `{type:'panic_kit', props:{action:'template-copy', slug, templateId}}`，而且沒有其他欄位
- [X] T076 [P] 撰寫 `scripts/tests/no-secrets-in-build.test.ts`，對應憲章「技術與營運限制」：
  - 在 `apps/web` 建置完成後，掃描 `dist/` 中所有檔案
  - 不能出現 `SUPABASE_SERVICE_ROLE_KEY` 的值、`service_role` 字樣，或 Google 服務帳號的 `private_key`
- [X] T077 撰寫 `specs/001-headhunter-platform/checklists/test-traceability.md`：列出每一條 FR 和 SC 對應到哪一個測試任務（T0xx）。沒有自動化測試的，要註明「手動」和 quickstart 的編號，例如 1.10、2.11、SC-002、SC-003、SC-005。依賴 T018–T076 全部完成。
- [X] T078 在 CI 上執行完整的測試套件，確認所有測試都**能執行**，而且因為實作還不存在，結果是紅燈；把紅燈清單當作實作階段的待辦基準，存成 `specs/001-headhunter-platform/checklists/red-baseline.md`。依賴 T009、T073–T076。

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup（Phase 1）**：沒有前置條件。T009（CI）依賴 T001–T008。
- **Foundational（Phase 2）**：依賴 Setup，而且**阻擋**所有 User Story 的測試。
- **US1～US7（Phase 3～9）**：只依賴 Foundational，彼此之間沒有依賴，可以平行進行。例外如下：
  - US3 的 T049 使用 US2 的作答資料結構，但用 `tests.make_assessment` 直接建立資料，不需要等 US2 的測試完成。
  - US6 的 T066 依賴 T017 和 T062。
- **Polish（Phase 10）**：T073 會重複使用 US1、US2、US6 的流程；T077、T078 必須最後執行。

### 各故事內部的順序

1. 單元測試（純函式介面）
2. 契約與整合測試（API handler 或 job）
3. pgTAP 權限測試
4. 端到端測試

這個順序只是建議；標記 [P] 的任務都可以平行進行。

### Parallel Opportunities

- **Setup**：T002–T008 都可以平行。
- **Foundational**：T011–T017 都可以平行，T010（seed）要最先完成。
- **各故事之內**：大多數任務都標記 [P]。只有以下任務要循序：
  - T034 依賴 T033
  - T039 共用資料庫，要循序執行
  - T031、T066 標記 `@slow`，或依賴其他任務
- **跨故事**：Foundational 完成後，US1～US7 可以同時開工。

---

## Parallel Example: User Story 1

```bash
# 單元測試（不同檔案，完全平行）
Task: "T018 consultant-row.test.ts in packages/core/tests/schemas/"
Task: "T019 booking.test.ts in apps/web/tests/unit/"
Task: "T020 filter.test.ts in apps/web/tests/unit/"
Task: "T021 source.test.ts in apps/web/tests/unit/"
Task: "T022 consent.test.ts in apps/web/tests/unit/"
Task: "T023 events.test.ts in packages/core/tests/schemas/"

# 契約與權限測試
Task: "T024 events-api.test.ts"  Task: "T025 sheet-sync sync.test.ts"
Task: "T026 01_consultants_rls.sql"  Task: "T027 02_analytics_rls.sql"

# 端到端測試
Task: "T028 us1-directory.spec.ts"  Task: "T029 us1-booking.spec.ts"  Task: "T030 us1-tracking.spec.ts"
```

---

## Implementation Strategy

### MVP First（第一階段：US1）

1. 完成 Phase 1、Phase 2，讓測試基礎設施和種子資料可以使用。
2. 完成 Phase 3（US1 的測試），確認**全部是紅燈**。
3. 追加 US1 的實作任務並實作，直到 US1 的測試全部轉為綠燈。
4. 手動驗證 quickstart 1.10（用真實試算表，5 分鐘內生效）後，第一階段就可以上線。

### Incremental Delivery（對應業主版的三個階段）

| 階段 | 要完成的測試 | 實作到綠燈 |
|------|--------------|------------|
| 第一階段 | US1（T018–T031） | US1 |
| 第二階段 | US2（T032–T045）、US3（T046–T050） | US2、US3 |
| 第三階段 | US4～US7（T051–T072） | US4～US7 |

每個階段結束前，都要執行 Polish 中的 T073–T076，確認憲章關卡沒有退步。

### 需要業主提供才能「定案」的測試資料

以下資料目前使用暫定版本；業主提供正式版本後，要更新測試資料並重新執行測試：

- **T033 的 SC-004 情境答案**：`provisional: true` 的答案，要換成業主判定的正式答案。
- **T010 和 T051 的題目**：換成業主確認過的正式問卷與測驗。
- **專業領域與地區清單**：以業主提供的正式清單取代「測試資料約定」中的暫定代碼。

---

## Notes

- 每個測試任務寫明的**介面簽章**，就是實作階段必須遵守的契約。
- 寫完測試之後，要先跑一次確認是**紅燈**，然後才開始實作。
- 所有 pgTAP 檔案都以 `begin; select plan(n); … select * from finish(); rollback;` 包起來，測試之間不會互相污染。
- e2e 測試每個 spec 開始前都呼叫 `resetDynamicTables()`，**不要**依賴其他 spec 產生的資料。
- 真實的 Google 試算表、LINE 實機測試、可用性測試（1.10、2.11、SC-002、SC-003、SC-005）沒有自動化，列在 T077 的對照表中。

---

## Phase 11: Convergence

**來源**：`/speckit-converge`，2026-09-29。測試（T001–T078）、seed 與資料庫層（`supabase/migrations/`，pgTAP 70/70 通過）已經符合規格；以下是讓其餘測試轉為綠燈的實作任務。每個任務都 MUST 遵守對應測試任務寫明的介面簽章。

### 憲章

- [X] T079 CRITICAL：改寫 `plan.md` 的 Constitution Check，改成逐條檢查憲章 v1.0.0 的原則 I–VI（目前寫的是「憲章還是未填寫的範本」、只檢查暫定關卡 G1–G4），有違反的地方寫進 Complexity Tracking per Constitution 開發流程與品質關卡 (contradicts)

### 第一階段：US1（MVP）

- [X] T080 建立 `apps/web` 骨架：安裝 `@astrojs/cloudflare`、`@astrojs/preact`、`preact`、`zod`、QR Code 套件；建立 `astro.config.mjs`（公開頁面在建置時產生，只有 `/api/*` 在 Workers 執行）、`src/{layouts,pages,components,lib,server}`、zh-TW 的 `BaseLayout`（以手機為主、可點擊區域 ≥ 48px、支援 `prefers-reduced-motion`）；service role key 只能在 `src/server/` 和 jobs 中讀取 per plan: Project Structure, Constitution VI, T074, T076 (missing)
- [X] T081 在 `packages/core` 加上 `zod` 依賴與各模組的 exports；實作 `packages/core/schemas/consultant-row.ts` 的 `parseConsultantRow`，錯誤訊息用繁體中文 per T018, FR-003, Constitution III (missing)
- [X] T082 實作 `packages/core/schemas/events.ts` 的 `validateEvent` 和 `sanitizePath`，依照 contracts/events.md 的 11 種事件白名單 per T023, FR-023, FR-024, Constitution II (missing)
- [X] T083 實作 `apps/web/src/lib/booking.ts` 的 `resolveBooking`，以及產生 LINE 網址和 QR Code 的工具 per T019, FR-005, FR-006 (missing)
- [X] T084 實作 `apps/web/src/lib/filter.ts` 的 `filterConsultants`：不同維度之間是 AND、同一維度之間是 OR，選上層領域時包含其子領域，排除 paused，依 sort_order 排序 per T020, FR-003 (missing)
- [X] T085 實作 `apps/web/src/lib/source.ts` 的 `captureSource`，記錄首次接觸的 UTM 與 referrer 網域 per T021, FR-023, US6/AC2 (missing)
- [X] T086 實作 `apps/web/src/lib/analytics.ts` 的 `getConsent`、`setConsent`、`track`、`getVisitorId`、`flush`：同意之前不產生 ID、不送出事件，同一頁的事件合併成一批用 sendBeacon 送出 per T022, FR-025, Constitution II (missing)
- [X] T087 實作 `apps/web/src/server/events.ts` 的 `createEventsHandler` 和 `src/pages/api/events.ts` 路由，加上 rate limiter per T024, FR-008, contracts/http-api.md (missing)
- [X] T088 實作建置階段的資料載入 `apps/web/src/lib/content.ts`：從 Supabase 讀取顧問、清單、`site_settings` 的公開欄位、已發布的問卷和文章；讀取失敗時使用上次成功的快照，不讓建置失敗 per FR-037, Constitution IV (missing)
- [X] T089 建立首頁 `src/pages/index.astro`（有「開始評估」和「顧問團隊」入口）和顧問目錄頁 `src/pages/consultants/index.astro`：Preact 篩選元件、顯示符合人數、沒有結果時顯示「目前無完全符合的顧問」以及「清除篩選」「聯繫公司官方 LINE」 per FR-001, FR-002, FR-003, US1/AC1–AC3, T028 (missing)
- [X] T090 建立顧問個人頁 `src/pages/consultants/[slug].astro`：顯示 FR-002 的全部欄位，沒有照片時用預設頭像；預約按鈕在手機直接開 LINE，在桌機顯示 QR Code 的 svg 和 LINE ID；paused 的顧問顯示「此顧問目前暫停服務」並導向公司 LINE per FR-004, FR-005, FR-006, FR-034, US1/AC4–AC5, T029, T031 (missing)
- [X] T091 建立同意橫幅元件，並接上 `page_view`、`booking_click`（`consultant`、`from`）事件 per FR-025, FR-008, T030 (missing)
- [X] T092 實作 `jobs/sheet-sync/src/sync.ts` 的 `runSheetSync` 和 `src/cli.ts`：Google 試算表讀取器、把 `sync_status` 寫回試算表、照片上傳到 Storage、有變更才呼叫建置掛鉤；以 Cloudflare Cron 每 2 分鐘執行 per T025, contracts/consultant-sheet.md, FR-035, Constitution III, IV (missing)
- [X] T093 新增 migration：建立顧問照片的 Storage bucket（公開讀取、只有 service 可以寫入） per plan: Storage (missing)
- [X] T094 建立部署設定：網站和 API 的 `wrangler` 設定、sheet-sync 和 nightly 的 Cron Triggers、建置掛鉤的環境變數，並在 `.env.test.example` 補上需要的變數 per plan: Target Platform (missing)

### 第二階段：US2、US3

- [X] T095 實作 `packages/core/matching/index.ts` 的 `match`，以及 `ConsultantForMatch`、`SpecialtyTree`、`MatchingConfig` 型別；結果必須是確定性的 per T032, T034, FR-010–FR-013, SC-004, Constitution V (missing)
- [X] T096 實作 `packages/core/matching/report.ts` 的 `buildReport` per T037, FR-010 (missing)
- [X] T097 實作 `packages/core/privacy/pii.ts` 的 `containsPii` per T035, FR-014a (missing)
- [X] T098 實作 `packages/core/schemas/assessment.ts` 的 `AssessmentRequest` zod schema，錯誤訊息用中文 per T036, FR-014 (missing)
- [X] T099 實作 `apps/web/src/lib/draft.ts` 的 `createDraftStore` per T038, FR-016, 邊界情況「問卷填寫到一半關閉頁面」 (missing)
- [X] T100 實作 `apps/web/src/server/assessments.ts` 的 `createAssessmentsHandler` 和 `/api/assessments` 路由：驗證、配對、寫入作答與推薦、有同意時寫入 `private.contacts`、回傳 409、422、503 per T039, contracts/http-api.md, FR-010–FR-014 (missing)
- [X] T101 建立 `src/pages/assessment/index.astro`：依已發布的問卷產生題目、顯示進度、標示漏填、選填的聯絡資料加同意勾選、「繼續上次作答／重新開始」、503 時提示稍後重試並保留答案；報告頁顯示推薦顧問、推薦理由、預約按鈕，沒有顧問符合時顯示公司 LINE 和原因 per US2/AC1–AC8, T043, T044, T045 (missing)
- [X] T102 建立後台骨架：`/admin/login`（Supabase email 密碼登入）、未登入時導向登入頁、依角色顯示選單（我的推薦名單／匯出／顧問管理）；後台頁面只在瀏覽器端用 anon key 和使用者 session，受 RLS 控管 per US3/AC4, FR-032, FR-033, T048 (missing)
- [X] T103 建立後台「我的推薦名單」：顧問看到推薦自己的作答和聯絡資料；admin 可以刪除聯絡資料，刪除後只剩匿名摘要 per FR-014a, FR-014b, US2/AC8, T049 (missing)
- [X] T104 建立後台「顧問管理」：admin 切換顧問的上線／暫停，透過伺服器端點呼叫建置掛鉤；consultant 看不到切換控制項 per FR-034, FR-035, T050 (missing)
- [X] T105 實作 `apps/web/src/server/exports.ts` 的 `createExportsHandler` 和 `/api/exports` 路由：admin 驗證、支援 `daily_metrics`、`assessment_stats`、`aptitude_stats`、`b2b_report` 四種 kind，CSV 用中文欄名，`b2b_report` 套用 `maskSmallCells`；在 `jobs/exports` 實作 Google 試算表的 `writeTab`（分頁名稱 `b2b_YYYY-MM`）；輸出中不含任何個資欄位；並建立後台匯出頁 per T047, T064, FR-026, FR-027, FR-036, US3/AC3, Constitution II (missing)

### 第三階段：US4–US7

- [X] T106 實作 `packages/core/scoring/aptitude.ts` 的 `scoreAptitude` 和 `MissingAnswersError` per T052, FR-015 (missing)
- [X] T107 實作 `apps/web/src/server/aptitude.ts` 的 `createAptitudeHandler` 和 `/api/aptitude` 路由：帶有 `contact` 或 `source` 時回傳 422 `unexpected_field` per T053, FR-017 (missing)
- [X] T108 建立 `src/pages/aptitude/index.astro`：可以接續作答、顯示特質分數和建議職務、「請顧問進一步解讀」的預約入口 per T055, FR-015, FR-016, FR-018, US4/AC1–AC2 (missing)
- [X] T109 建立後台的測驗統計頁，透過 `analytics.aptitude_distribution` 讀取資料，遮蔽後的數字顯示為「<5」 per US4/AC3, FR-017 (missing)
- [X] T110 實作 `packages/core/articles/source-check.ts` 的 `checkSources` per T056 (missing)
- [X] T111 實作 `apps/web/src/server/articles-submit.ts` 的 `createArticleSubmitHandler` 和 `/api/articles/[id]/submit` 路由 per T057, FR-020, 邊界情況「AI 文章來源連結失效」 (missing)
- [X] T112 建立後台的文章編輯與審核頁：新增或編輯草稿、管理來源、送審；審核者可以發布，或填寫原因後退回 per FR-021, FR-032, FR-033, SC-007 (missing)
- [X] T113 建立 `src/pages/insights/`：列表頁可依分類篩選、依發布日期由新到舊排序；文章頁顯示四段導讀、來源連結開新分頁（`rel` 含 `noopener`）、AI 文章標示「AI 協作撰寫、經 ○○ 審閱」、連到 `/assessment` 和 `/consultants` 的 CTA；未發布的文章回傳 404 per FR-019–FR-022, US5/AC1–AC4, T060 (missing)
- [X] T114 實作 publish-hook：文章改成 `published`（以及顧問狀態改變）時，透過資料庫 webhook 呼叫網站的建置掛鉤 per contracts/http-api.md 排程與內部掛鉤, FR-035 (missing) — 實作方式：後台發布文章或切換顧問狀態後呼叫 `/api/rebuild`（只有 admin／審核者可呼叫），顧問名片由 sheet-sync 在有變更時呼叫建置掛鉤；沒有使用資料庫 webhook，因為發布只能經由這兩條路徑（觸發器限制）
- [X] T115 實作 `jobs/ai-drafts/src/run.ts` 的 `runAiDrafts`（有 enabled 開關、預設模型 `claude-sonnet-5`、永遠不寫入 published），並建立 GitHub Actions workflow per T059, FR-021, Constitution I, V (missing)
- [X] T116 實作 `packages/core/privacy/mask.ts` 的 `maskSmallCells` per T061, SC-008, Constitution II (missing)
- [X] T117 實作 `jobs/nightly/src/aggregate.ts` 的 `aggregateDay`：`dim_key` 包括 all、campaign、consultant、article，重複執行不會加倍 per T062, FR-023, US6/AC2 (missing)
- [X] T118 實作 `jobs/nightly/src/housekeeping.ts` 的 `purgeOldEvents`、`checkUsage`、`keepAlive`；新增 migration，提供只有 service 能呼叫的資料庫大小函式給 `checkUsage` 使用 per T063, plan: Risks（Supabase 閒置暫停、500 MB 上限）, Constitution I (missing)
- [X] T119 建立後台儀表板：選擇時間區間，顯示造訪數、問卷開始率與完成率、預約數、流量來源與廣告活動表、熱門路徑，資料來自 `analytics.dashboard_summary` 和 `analytics.top_paths` per FR-026, US6/AC1–AC2, T066 (missing)
- [X] T120 實作 `packages/core/competency/index.ts` 的 `usableProfiles` per T071, FR-029 (missing)
- [X] T121 實作 `jobs/importers/src/tw-occupations.ts` 的 `parseTwOccupations` 和 `jobs/importers/src/onet.ts` 的 `parseOnet`，並建立 `jobs/importers/tests/fixtures/` per T068, FR-028 (missing)
- [X] T122 實作 `jobs/competency-suggest/src/run.ts` 的 `runCompetencySuggest`：有 enabled 開關，只寫入 `pending` 的建議 per T069, FR-029, Constitution I, V (missing)
- [X] T123 建立後台的職能資料庫頁面：搜尋職缺、職能詳情（台灣職業分類、O*NET、技能與來源標籤）、「待確認」列表（admin 可以確認或拒絕）；consultant 只能讀取 per T072, US7/AC1–AC3, FR-028–FR-030 (missing)
- [X] T124 在 `supabase/seed.sql` 再補 4 筆完整的示範職能定義，湊滿至少 5 筆（以半導體和科技職缺為主，每筆都有台灣職業分類、O*NET 對應、技能與評估指標，而且標示來源） per FR-031 (partial)

### 跨故事

- [X] T125 實作 `jobs/backup` 和它的 GitHub Actions workflow：每天把資料表匯出到 Google Drive，**排除 `private` schema**，保留 30 份 per contracts/http-api.md 排程與內部掛鉤, Constitution II (missing)
- [ ] T126 在根目錄 `package.json` 的 workspaces 加上 `widgets/panic-kit`，並在 `BaseLayout` 嵌入 `<panic-kit>`，接上 `panic_kit` 事件；依賴 002 的實作 per T001, T075 (partial)
- [ ] T127 所有實作任務完成後，重新執行完整的測試套件，並更新 `checklists/red-baseline.md`，改為記錄綠燈進度（目前仍寫著「還沒有 migrations」） per T078 (partial)
