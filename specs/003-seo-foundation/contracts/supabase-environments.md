# Contract: Supabase 環境（dev／prod／CI）

**依據**：[research R1](../research.md#r1-開發環境改用雲端-supabase取代本機-supabase-start) | 適用：001、002、003 的所有開發工作

## 1. 環境對照

| 項目 | 本機開發 | CI | 正式 |
|------|----------|----|------|
| Supabase | 雲端 `hunterwebs-dev` | GitHub runner 上的 `supabase start` | 雲端 `hunterwebs-prod` |
| Postgres 主版本 | 17 | 17（`config.toml`） | 17 |
| Migrations 套用 | `npx supabase db push`（已 link dev） | `supabase start` 自動套用 | `db-migrate.yml`（手動觸發） |
| `seed.sql` | `npx supabase db reset --linked` 時套用 | 自動套用 | **永不套用** |
| 資料 | 虛構（seed + fixtures） | 虛構，每次重建 | 正式 |
| 破壞性測試 | 允許（需安全鎖通過） | 允許 | **禁止** |

## 2. 環境變數

### `apps/web/.env.test`（本機，gitignored）

| 變數 | dev 雲端值 | 說明 |
|------|-----------|------|
| `PUBLIC_SUPABASE_URL` | `https://<dev-ref>.supabase.co` | |
| `PUBLIC_SUPABASE_ANON_KEY` | dev 的 publishable 金鑰（`sb_publishable_…`）或舊版 anon JWT | 前端與建置使用 |
| `SUPABASE_SERVICE_ROLE_KEY` | dev 的 secret 金鑰（`sb_secret_…`）或舊版 service_role JWT | 只給測試與本機 Workers |
| `SUPABASE_DEV_PROJECT_REF` | `<dev-ref>` | **安全鎖**：允許破壞性測試的唯一雲端專案 |
| `COMPANY_LINE_URL` | 同 001 | |

`apps/web/.dev.vars.local` 同理（本機 `/api/*` 使用），`jobs` 本機執行時用 `SUPABASE_URL`、`SUPABASE_SECRET_KEY` 指向 dev。

### GitHub secrets

| Secret | 用途 |
|--------|------|
| `SUPABASE_URL`、`SUPABASE_SECRET_KEY` | 既有：排程工作 → **prod** |
| `SUPABASE_ACCESS_TOKEN` | 新增：CLI 登入（`db-migrate.yml`） |
| `SUPABASE_PROD_PROJECT_REF` | 新增 |
| `SUPABASE_PROD_DB_PASSWORD` | 新增 |

dev 專案的任何金鑰 **MUST NOT** 放進 GitHub secrets（CI 不需要）。

## 3. 破壞性測試安全鎖（MUST）

位置：`apps/web/tests/support/env.ts`，在任何測試匯入 `resetDynamicTables()` 之前執行；`jobs` 的整合測試共用同一個函式。

```text
host = new URL(PUBLIC_SUPABASE_URL).hostname
if host ∈ {127.0.0.1, localhost}                        → 允許
else if host == `${SUPABASE_DEV_PROJECT_REF}.supabase.co` → 允許
else                                                     → 中止，訊息：
  「PUBLIC_SUPABASE_URL 指向的不是本機或 dev 專案（SUPABASE_DEV_PROJECT_REF），
    測試會清空資料表，已停止。請確認 apps/web/.env.test。」
```

驗收：單元測試涵蓋三種情況（本機允許、dev ref 允許、其他雲端網址拒絕，且未設定 `SUPABASE_DEV_PROJECT_REF` 時拒絕所有雲端網址）。

## 4. 雲端專案的一次性設定（只在本機 stack 才會讀 `config.toml` 的項目）

| 項目 | dev | prod |
|------|-----|------|
| Auth → Site URL | `http://localhost:4321` | 正式網域 |
| Auth → Redirect URLs | `http://localhost:4321/**`、ngrok 網域（選填） | 正式網域 `/**` |
| Data API → Exposed schemas | `public, graphql_public, private, analytics`（與 `config.toml [api].schemas` 相同） | 同左 |
| Extensions | `pgtap`（dev，若要在本機跑 pgTAP）；`pg_cron` 由 migration 建立 | `pg_cron` 由 migration 建立 |

可用 `npx supabase config push` 把 `config.toml` 的 auth／api 設定推到已 link 的專案；推之前 MUST 確認 link 的是哪個專案（`npx supabase projects list` 會標示目前 link 的專案）。

## 5. `db-migrate.yml`（新增）

- 觸發：只有 `workflow_dispatch`，輸入 `confirm` 必須是 `prod`。
- 步驟：checkout → `supabase link --project-ref $SUPABASE_PROD_PROJECT_REF` → `supabase db push --dry-run`（列出將套用的 migration）→ `supabase db push`。
- MUST NOT 執行 `db reset`、MUST NOT 加 `--include-seed`。
