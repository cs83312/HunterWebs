<!--
Sync Impact Report
- Version change: (unversioned template) → 1.0.0
- Modified principles: none (initial adoption)
- Added principles:
  I. 零新增訂閱成本
  II. 隱私預設
  III. 非工程人員可維護內容
  IV. 資料來源故障不影響前台
  V. 規格可驗證、權限可測試
  VI. 行動優先與效能預算
- Added sections: 技術與營運限制; 開發流程與品質關卡; Governance
- Removed sections: none
- Templates requiring updates:
  ✅ .specify/templates/plan-template.md — Constitution Check reads this file at runtime; no edit needed
  ✅ .specify/templates/spec-template.md — no conflicting mandatory sections
  ✅ .specify/templates/tasks-template.md — no conflicting task categories
- Downstream docs: specs/001-headhunter-platform/plan.md and specs/002-panic-first-aid/plan.md
  used interim gates G1–G4; these map to Principles I–IV (re-check on next /speckit-plan or /speckit-analyze)
- Deferred TODOs: none
-->

# HunterWebs Constitution

## Core Principles

### I. 零新增訂閱成本

- 平台營運 MUST NOT 新增任何付費訂閱（包括預約系統、資料庫、CMS、分析或同意管理服務）。
- 只能使用以下資源：
  - 公司既有的 LINE 官方帳號與 Google Drive／試算表
  - 允許商業用途的免費方案，目前為 Cloudflare 和 Supabase
- 按用量計費的服務（例如 Claude API）MUST 經業主書面同意才能啟用，而且 MUST 可以用設定開關關閉，關閉後其他功能照常運作。
- 規劃文件 MUST 寫明每個外部服務的免費額度，以及額度用盡時的處理方式：
  - 預設的處理方式是清理或降級。
  - 升級成付費方案 MUST 由業主決定。

**理由**：成本最小化是業主明確提出的經營原則，見 001 SC-009 和業主版規格的「成本原則」。

### II. 隱私預設：不蒐集、蒐集就要同意、統計不含個人

- **預設匿名**：功能 MUST 預設不需要登入，也不需要提供個人資料就能完整使用。
- **聯絡資料**：一律為選填；只有在使用者勾選同意條款（載明目的、範圍、保存期間）之後，才可以寫入。
- **存放位置**：個人資料 MUST 存放在獨立、有列級權限控管的區域。個人資料 MUST NOT 出現在以下地方：
  - 共用試算表或 Google Drive
  - 備份檔
  - log
  - 分析事件
  - 對外報告
- **分析事件**：
  - MUST 採欄位白名單，而且只接受代碼或 slug，不接受自由文字。
  - MUST 在訪客同意追蹤之後才可以記錄。
- **對外彙總報告**：MUST 套用小數據遮蔽，預設人數少於 5 的細項不顯示實際數字。
- **刪除與保存**：使用者 MUST 可以要求刪除自己的個人資料；保存期限到期的資料 MUST 自動清除。

**理由**：遵循台灣《個人資料保護法》精神；個資外洩是本專案最高的風險。

### III. 非工程人員可維護內容

- **不需要工程人員**：顧問名片、文案、專欄文章、問卷題目等營運內容，MUST 可以由顧問或管理者在不需要工程人員協助的情況下更新。可以使用的工具是試算表或後台。
- **中文錯誤訊息**：內容驗證失敗時，MUST 用繁體中文告訴編輯的人錯在哪裡、該怎麼改。例如把錯誤寫回試算表的狀態欄。
- **生效時間**：內容更新後 MUST 在規格定義的時限內（預設 5 分鐘）於前台生效。

**理由**：長期維運成本最低的關鍵是內容更新不必排工程時程，見 001 FR-032 和 002 FR-019。

### IV. 資料來源故障不影響前台

- **靜態頁面優先**：公開頁面 MUST 在建置時產生，或者內建一份後備內容。
- **故障時照常顯示**：外部資料來源（試算表、資料庫、遠端內容）無法存取時，前台 MUST 繼續顯示最近一次成功的內容。
- **不覆蓋有效內容**：驗證失敗的內容 MUST NOT 覆蓋既有的有效內容，而且以整份或整列為單位拒絕。
- **保留使用者輸入**：送出失敗時，MUST 保留使用者已輸入的內容，並提示使用者稍後重試。
- **可嵌入元件的義務**：可以嵌入其他頁面的元件，MUST NOT 讓宿主頁面遺失狀態，包括捲動位置、焦點和表單內容。

**理由**：免費方案可能暫停或達到額度上限；前台可用性不能依賴它們隨時正常運作。

### V. 規格可驗證、權限可測試

- **需求可以測試**：每一條功能需求和成功指標，MUST 對應到至少一個可以執行的驗收情境，記錄在 quickstart。
- **確定性邏輯**：核心商業邏輯（例如顧問配對、計分、內容驗證）MUST 寫成不依賴外部系統的純函式。同樣的輸入 MUST 永遠得到同樣的輸出，並且有固定情境測試。
- **資料存取權限**：MUST 在資料庫層強制執行，並且每一種角色都有允許與拒絕的自動化測試。只靠前端或 API 程式碼自律，視為不合規。
- **AI 產生的內容**：包括文章和職能比對，MUST 經人工審核之後才可以發布或被系統引用。

**理由**：避免「看起來可以用」卻無法驗收的情況；權限錯誤必須在上線之前就被發現。

### VI. 行動優先與效能預算

- **以手機為主**：前台 MUST 以手機為主要設計目標，並相容 LINE 內建瀏覽器。
- **效能預算**：
  - 手機 4G 下，頁面 MUST 在 3 秒內可以操作。
  - 可嵌入元件打包後的壓縮大小 MUST NOT 超過 30 KB。
- **可點擊區域**：MUST 至少 48 px。
- **無障礙**：MUST 支援鍵盤操作，也 MUST 支援減少動態效果（`prefers-reduced-motion`）。
- **瀏覽器原生功能**：用到剪貼簿、深層連結等功能時，MUST 準備好瀏覽器不支援時的替代方案。

**理由**：主要流量來自手機和 LINE 分享連結；使用者常常是在慌亂或零碎的時間下使用。

## 技術與營運限制

- **介面語言**：MUST 使用繁體中文（zh-TW）。多語系要另外提出規格。
- **基準技術棧**：
  - TypeScript
  - Astro（公開網站）
  - Supabase（資料庫、登入、檔案）
  - Cloudflare（主機、API、排程）
  - Google 試算表與 Google Drive（內容來源、匯出、備份）

  要替換其中任何一項，MUST 在 plan 的 research 中記錄替代方案，並且符合原則 I。
- **預約流程**：MUST 在 LINE 中完成。網站 MUST NOT 自建預約排程系統。
- **金鑰**：高權限金鑰（service role 等）MUST 只在伺服器端或排程工作中使用。MUST NOT 放進前端程式碼或 repo。
- **外部資料授權**：使用的外部資料 MUST 遵守它的授權條款，並且標示出處。例如 O\*NET 是 CC BY 4.0，政府資料適用政府開放資料授權。

## 開發流程與品質關卡

- **開發流程**：功能 MUST 依照 Spec Kit 的流程進行：`/speckit-specify` → `/speckit-clarify`（需要時）→ `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`。
- **憲章檢查**：每一份 plan.md 的 Constitution Check MUST 逐條檢查原則 I–VI，分別在 Phase 0 之前和 Phase 1 設計之後各檢查一次。有違反的地方 MUST 在 Complexity Tracking 中說明理由，否則不能進入 tasks。
- **CI 關卡**：以下項目沒有全部通過之前，MUST NOT 合併：
  - lint 與型別檢查
  - 單元測試
  - 資料庫權限測試
  - 內容驗證
  - 端到端測試
  - 效能預算
- **Code Review 的重點**：對個資欄位、事件白名單、權限規則、外部服務的任何變更，MUST 在 PR 描述中說明它對原則 I、II 的影響。

## Governance

- **優先順序**：本憲章的效力高於其他開發慣例和個別功能的規劃文件。規劃文件和本憲章衝突時，以本憲章為準，並且修正規劃文件。
- **修訂程序**：修訂 MUST 以 PR 提出，內容包括：
  - 修改的條文
  - 修改的理由
  - 對現有 specs 與 plans 的影響清單

  修訂 MUST 經專案負責人核准；影響成本或隱私原則（原則 I、II）的修訂，MUST 同時經業主確認。
- **版本規則**：採用語意化版本：
  - MAJOR：刪除原則，或者重新定義原則，導致原本合規的設計不再合規。
  - MINOR：新增原則或章節，或者實質擴充既有條文。
  - PATCH：措辭、錯字、澄清，不改變意思。
- **合規審查**：每一次 `/speckit-plan` 與 `/speckit-analyze` MUST 引用本憲章進行檢查。每一個交付階段結束前，MUST 對照原則 I–VI 做一次檢查，並記錄結果。

**Version**: 1.0.0 | **Ratified**: 2026-09-28 | **Last Amended**: 2026-09-28
