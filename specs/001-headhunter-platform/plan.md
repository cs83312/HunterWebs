# Implementation Plan: HunterWebs 獵頭顧問平台

**Branch**: `001-headhunter-platform` | **Date**: 2026-09-28 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-headhunter-platform/spec.md`，以及業主版規格 `for_owner_specs/HunterWebs 獵頭顧問平台｜功能規格書（業主版）.md`

**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.

## Summary

HunterWebs 要讓求職者在 3 次點擊內找到合適的獵頭顧問並進入 LINE 對話，同時為公司累積匿名的流量與人才數據。

技術做法是**全部使用免費方案**的組合，細節見 [research.md](./research.md)：

- **網站**：Astro 在建置時產生靜態頁面，放在 Cloudflare。公開頁面速度快，資料來源掛掉時網站也照常運作。
- **資料庫**：Supabase 免費方案。個資用 RLS 在資料庫層隔離，也就是說，只有被推薦的顧問看得到求職者的聯絡資料。
- **顧問名片**：顧問在 Google 試算表中編輯名片，排程每 2 分鐘同步進資料庫，有變更才重新建置網站。
- **API**：只有少數需要伺服器信任的動作走 Cloudflare Workers，包括計算配對、寫入個資、寫入事件、匯出。
- **分析**：自建第一方匿名事件，由儀表板和 B2B 報告使用。

整個平台依照業主版規格分**三階段**交付。

## Technical Context

**Language/Version**: TypeScript 5.x；SQL 為 Postgres 15 以上，由 Supabase 提供

**Primary Dependencies**:
- 網站：Astro（最新穩定版）、`@astrojs/cloudflare`、Preact（互動元件）、`@supabase/supabase-js`、zod（共用的驗證格式）
- 工具：Supabase CLI、Wrangler（Cloudflare 部署工具）
- AI：Anthropic SDK，用於 AI 草稿和職能比對建議，可以關閉，預設模型 `claude-sonnet-5`
- 本 repo 的 002 元件：`widgets/panic-kit`

**Storage**:
- Supabase Postgres：分成 `public`、`private`、`analytics` 三個 schema（見 [data-model.md](./data-model.md)）
- Supabase Storage：顧問照片
- Google 試算表：顧問名片的來源、彙總報表的匯出目的地
- Google Drive：每日備份

**Testing**: Vitest（單元測試）、pgTAP（RLS 權限測試）、Playwright（端到端測試）、Lighthouse CI（效能）

**Target Platform**: 常見瀏覽器的最新兩個版本，以及 LINE 內建瀏覽器，以手機為主。部署在 Cloudflare 的靜態資產、Workers 和 Cron Triggers。

**Project Type**: 網站應用程式，包含靜態公開網站、瀏覽器端的後台、輕量的伺服器 API 和排程工作

**Performance Goals**:
- 手機 4G 下 TTI ≤ 3 秒（SC-010）
- 問卷送出後 1 秒內顯示報告
- 名片修改後 5 分鐘內在網站上生效（FR-035）

**Constraints**:
- 不能新增付費訂閱（SC-009）
- Cloudflare Workers 免費方案每次請求只有 10ms CPU，所以 API 只做輕量工作
- Supabase 免費方案的限制：資料庫 500 MB、閒置 7 天會暫停
- 個資**永遠不能**進入試算表、Drive 或分析資料
- 介面只有繁體中文

**Scale/Scope**:
- 顧問數十位以內、文章數百篇以內、後台使用者數十人以內
- 流量預估每月 1 萬次造訪以內，每次造訪約 10 個事件
- 前台約 10 種頁面，後台約 8 種頁面

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

依照 `.specify/memory/constitution.md` **v1.0.0**（2026-09-28 採用）逐條檢查原則 I–VI。原本的暫定關卡 G1–G4 分別對應原則 I–IV。

| 原則 | Phase 0 | Phase 1 設計後 |
|------|---------|----------------|
| I 零新增訂閱成本 | ✅ Cloudflare、Supabase 使用免費方案；Claude API 按用量計費，預設關閉，業主書面同意才開啟（`AI_ENABLED`） | ✅ 排程放在 Cloudflare Cron、pg_cron 或 GitHub Actions（免費額度內）；R1 寫明 Supabase 額度用盡時預設清理原始事件，升級由業主決定；nightly 的用量檢查超過 70% 時提醒 |
| II 隱私預設 | ✅ 個資獨立放在 `private` schema，並用 RLS 控管 | ✅ [rls-policies.md](./contracts/rls-policies.md) 定義 7 項權限測試；[events.md](./contracts/events.md) 只接受白名單欄位與 slug；同意之前不產生訪客 ID；B2B 報告有小數據遮蔽；備份與匯出排除 `private` schema；聯絡資料由 pg_cron 每天清除過期資料 |
| III 非工程人員可維護內容 | ✅ 顧問用試算表維護名片、用後台發布文章 | ✅ [consultant-sheet.md](./contracts/consultant-sheet.md) 把中文錯誤訊息寫回 `sync_status`；有變更就重建，5 分鐘內生效 |
| IV 資料來源故障不影響前台 | ✅ 公開頁面都是建置時產生的靜態頁面 | ✅ 建置時讀不到資料庫就改用上一次成功的快照；同步驗證失敗的列不覆蓋舊資料；API 回傳 503 時前端保留草稿；panic-kit 嵌入時不影響宿主頁面狀態（002） |
| V 規格可驗證、權限可測試 | ✅ 配對、計分、驗證都是 `packages/core` 的純函式 | ✅ 每條 FR/SC 對應到測試（[test-traceability.md](./checklists/test-traceability.md)）；RLS 用 pgTAP 測試每一種角色；AI 文章和職能建議都要人工確認（觸發器強制） |
| VI 行動優先與效能預算 | ✅ 靜態頁面、只在互動元件載入 Preact | ✅ Lighthouse CI 要求手機 TTI ≤ 3 秒；a11y 測試檢查 48px 可點擊區域與 `prefers-reduced-motion`；QR Code 在建置時產生 SVG，不在瀏覽器載入程式庫；LINE 內建瀏覽器無法開啟深層連結時，改顯示 LINE ID |

**結果**：全部通過，沒有需要特別說明理由的例外。

## Project Structure

### Documentation (this feature)

```text
specs/001-headhunter-platform/
├── plan.md               # 本文件
├── research.md           # Phase 0：13 項技術決策
├── data-model.md         # Phase 1：三個 schema、各表、狀態轉換、衍生規則
├── quickstart.md         # Phase 1：本機啟動方式，以及分三個階段的驗收情境
├── contracts/
│   ├── http-api.md       # /api/* 與排程工作
│   ├── consultant-sheet.md  # 顧問名片試算表格式與同步規則
│   ├── events.md         # 匿名事件白名單
│   └── rls-policies.md   # 權限矩陣與必須通過的權限測試
├── checklists/requirements.md
└── tasks.md              # Phase 2（由 /speckit-tasks 產生）
```

### Source Code (repository root)

```text
package.json                    # npm workspaces
apps/
└── web/                        # Astro 網站（公開頁面與後台）
    ├── astro.config.mjs        # 大部分頁面在建置時預先產生；/api/* 在執行時由 Workers 處理
    ├── src/
    │   ├── pages/
    │   │   ├── index.astro
    │   │   ├── consultants/index.astro      # 顧問目錄與篩選（第一階段）
    │   │   ├── consultants/[slug].astro     # 顧問個人頁（第一階段）
    │   │   ├── assessment/index.astro       # 適性評估（第二階段）
    │   │   ├── aptitude/index.astro         # 性向測驗（第三階段）
    │   │   ├── insights/[...].astro         # 產業專欄（第三階段）
    │   │   ├── admin/…                      # 後台：瀏覽器端的 supabase-js，受 RLS 控管
    │   │   └── api/                         # assessments、aptitude、events、exports、articles/[id]/submit
    │   ├── components/                      # Preact 互動元件：篩選、問卷、預約按鈕、同意橫幅、儀表板圖表
    │   ├── lib/                             # supabase client、事件 SDK、UTM 記錄、LINE 網址與 QR Code
    │   └── layouts/
    └── tests/e2e/                           # Playwright（依 quickstart 的驗收情境）
packages/
└── core/                       # 前端和 API 共用的純邏輯
    ├── matching/               # 配對純函式與 SC-004 的 20 組固定情境
    ├── scoring/                # 性向測驗計分
    ├── schemas/                # zod：API 請求、事件白名單、試算表列
    └── privacy/                # 小數據遮蔽、偵測答案中的個資
jobs/                           # 排程工作（Cloudflare Cron Worker 與 GitHub Actions 腳本）
├── sheet-sync/
├── nightly/                    # 事件彙總、資料清除、保持 Supabase 活躍、用量檢查
├── exports/                    # 寫入 Google 試算表
├── backup/                     # 備份到 Google Drive
├── ai-drafts/                  # 可以關閉
├── competency-suggest/         # 可以關閉
└── fixtures/consultants.sample.csv
supabase/
├── migrations/                 # 三個 schema、各表、RLS、觸發器、彙總函式、pg_cron 排程
├── seed.sql                    # 示範顧問、清單、問卷 v1、測試帳號
└── tests/                      # pgTAP（rls-policies.md 的 1～7）
widgets/
└── panic-kit/                  # 002 心慌急救包（嵌入所有頁面）
.github/workflows/              # CI（lint、測試、pgTAP、Lighthouse）、backup、ai-drafts
```

**Structure Decision**: 採用 npm workspaces 的 monorepo：

- **`apps/web`**：一個 Astro 專案同時負責公開頁面、後台和 API，部署單位只有一個。
- **`packages/core`**：放純邏輯。前端的即時提示和伺服器 API 共用同一套配對和驗證規則，也最容易測試（FR-012、SC-004）。
- **`jobs/`**：放排程工作，和網站分開部署，這樣同步失敗不會影響網站。
- **`supabase/`**：以 migration 管理資料結構和權限，權限規則有版本紀錄，也能測試。
- **`widgets/panic-kit`**：沿用 002 已經規劃好的位置。

## 分階段交付對照

| 階段 | User Story | 需要的 migration 與模組 | 驗收 |
|------|-----------|--------------------------|------|
| 第一階段 | US1，以及 US3 中「試算表同步」的部分 | consultants、清單、staff、site_settings、analytics.events；`sheet-sync`；目錄與個人頁；預約按鈕；同意橫幅；`/api/events` | quickstart 1.1～1.10 |
| 第二階段 | US2、US3 後台 | question_sets、assessments、recommendations、private.contacts、matching_config；`/api/assessments`；後台（登入、我的推薦名單、聯絡資料刪除）；文章草稿 | quickstart 2.1～2.11 |
| 第三階段 | US4～US7 | aptitude、articles 與送審發布流程、daily_metrics 與儀表板、`/api/exports`、職能資料庫的表與匯入、AI 工作 | quickstart 3.1～3.10 |

**事件蒐集從第一階段就開始**，這樣到第三階段做儀表板時，已經累積了歷史資料。

## Risks

| 風險 | 影響 | 對策 |
|------|------|------|
| Supabase 免費專案閒置後被暫停 | 問卷無法送出 | 事件會持續寫入，加上 nightly 的保持活躍查詢；API 回傳 503 時前端保留草稿；日後可以改用 Neon（R1） |
| 超過 Supabase 500 MB 額度 | 無法寫入 | 原始事件只保存 13 個月，其他資料彙總後長期保存；用量超過 70% 時提醒管理者；是否升級由業主決定 |
| Workers 10ms CPU 上限 | API 逾時 | 頁面一律在建置時產生，API 只做驗證、配對和寫入；Google 服務帳號的簽章放在排程工作中執行 |
| 試算表的保護範圍設定錯誤，讓顧問改到別人的資料 | 違反 FR-033 | 提供權限設定檢查清單；同步時比對「最後修改者」，發現不一致就發出警告，但不擋下更新 |
| 業主還沒提供題目、配對正確答案、測驗題目 | 第二、第三階段無法驗收 | 業主版規格的「需要貴公司提供」清單已列出；先用示範資料開發 |
| 「Jman」指的是什麼還不確定 | 匯出目的地可能有誤 | 匯出目的地的試算表 ID 做成可以設定 |

## Complexity Tracking

不適用：沒有違反任何原則的設計。
