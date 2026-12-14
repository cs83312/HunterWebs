# Feature Specification: 依 HunterWeb 設計規範更換網站主題

**Feature Branch**: `004-design-theme`

**Created**: 2026-12-14

**Status**: Draft

**Input**: User description: "根據 `HunterWeb 設計規範/` 這設計原則 幫我更換網頁的主題"

> 本規格由 `/speckit-plan` 依使用者輸入與 `HunterWeb 設計規範/README.md` 補寫（未經 `/speckit-specify`）。需要時可以先跑 `/speckit-clarify` 再進入 tasks。

**Related**: 套用到 [001 獵頭顧問平台](../001-headhunter-platform/spec.md) 的全部前台與後台頁面；[002 心慌急救包](../002-panic-first-aid/spec.md) 的嵌入元件；[003 SEO 基礎](../003-seo-foundation/spec.md) 新增的頁面也沿用本主題。

## User Scenarios & Testing *(mandatory)*

### User Story 1 - 前台呈現「人物誌」風格（Priority: P1）

求職者從 LINE 分享連結打開顧問目錄。頁面是暖奶油色底、大的襯線標題、充足留白；顧問卡像雜誌專欄的人物介紹，而不是職缺列表。主要按鈕是珊瑚色，一眼就知道這頁要做什麼。

**Why this priority**: 這是業主要看到的「新樣子」；目錄、顧問頁、首頁是流量最大的頁面。

**Independent Test**: 打開首頁、顧問目錄、顧問個人頁，確認底色、字體、按鈕、顧問卡、標籤都符合設計規範，且每個畫面最多一顆主要按鈕。

**Acceptance Scenarios**:

1. **Given** 任一前台頁面，**When** 瀏覽，**Then** 頁面底色是 `canvas`，標題用襯線字體、字重 400，內文用無襯線字體、行高 1.75。
2. **Given** 顧問目錄，**When** 瀏覽，**Then** 顧問卡為 `surface-card` 底、12px 圓角、襯線姓名、最多 3 個專長標籤、一句介紹、「查看介紹」連結；桌機 3 欄、平板 2 欄、手機 1 欄。
3. **Given** 任一畫面，**When** 檢查按鈕，**Then** 最多只有一顆主要（珊瑚）按鈕；其他為次要按鈕。
4. **Given** 顧問沒有照片，**When** 瀏覽，**Then** 顯示姓氏首字的奶油色圓形頭像。

---

### User Story 2 - 頁面節奏與重點區塊（Priority: P2）

首頁依「奶油底 → 奶油卡 → 深色區塊 → 珊瑚 CTA 帶 → 深色頁尾」的節奏排列；首頁主視覺左邊是主標與按鈕，右邊是一張深色的「推薦結果」示意卡。評估問卷的推薦結果也放在深色區塊中，讓最重要的結果有份量。

**Why this priority**: 節奏讓頁面有層次，但需要調整版面結構，工作量比換色大，可以在 US1 之後交付。

**Independent Test**: 檢查首頁、顧問目錄、顧問個人頁、專欄文章的區塊順序：相鄰兩段不使用同一種表面；每頁最多一條 CTA 帶；頁尾為深色。

**Acceptance Scenarios**:

1. **Given** 首頁，**When** 桌機瀏覽，**Then** 主視覺 6/6 分欄，右側為深色推薦結果示意卡；手機改為上下排列。
2. **Given** 任一前台頁面，**When** 檢查區塊，**Then** 相鄰區塊表面不同、每頁最多一條 CTA 帶、頁尾為深色。
3. **Given** 評估問卷完成，**When** 顯示推薦結果，**Then** 推薦區塊為深色表面，顧問卡在深色區塊內使用 `surface-dark-elevated`。

---

### User Story 3 - 後台沿用同一套 token（Priority: P3）

管理者和顧問使用後台時，看到相同的底色、字體、按鈕與表單樣式，但後台不使用頁面節奏與大標，以資訊密度為主。

**Independent Test**: 後台每個畫面只使用設計 token；表單欄位焦點時為珊瑚框加外圈；錯誤訊息為 `error` 色並說明怎麼修正。

**Acceptance Scenarios**:

1. **Given** 後台任一畫面，**When** 檢查，**Then** 沒有使用舊主題的顏色（藍綠色 `#0f4c5c` 等）。
2. **Given** 任一輸入欄位，**When** 取得焦點，**Then** 邊框變 `coral`，並有清楚可見的焦點外框。

---

### Edge Cases

- **客戶正式品牌尚未提供**：目前的珊瑚色與字標為提案版；客戶提供 Logo 與品牌色後，只需替換 token 檔中的 `coral` 系列與字標，不需改元件。
- **字型載入失敗或很慢**：文字先以系統字型顯示，不能出現空白文字。
- **LINE 內建瀏覽器**：字型、顏色、版面與一般手機瀏覽器一致。
- **使用者開啟「減少動態效果」**：沒有轉場動畫。
- **深色區塊內的連結與按鈕**：使用深色版本（`surface-dark-elevated`、`on-dark`），不出現珊瑚底白字的小字。

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: 網站 MUST 以 `HunterWeb 設計規範/tokens.css` 作為唯一的色彩、字體、間距、圓角、陰影來源；元件樣式 MUST 只引用 token，不寫死色碼。
- **FR-002**: 舊主題的顏色（`--brand` 藍綠色等）MUST 全部移除。
- **FR-003**: 標題 MUST 使用 `--font-display`（Noto Serif TC）字重 400；內文、按鈕、導覽 MUST 使用 `--font-sans`。中文大標字距不小於 -0.5px，內文行高 1.75。
- **FR-004**: 主要按鈕 MUST 為 `coral-deep` 底白字；每個畫面最多一顆。次要按鈕為 `canvas` 底加 `hairline` 框；深色區塊上為 `surface-dark-elevated`。
- **FR-005**: 珊瑚色只能用在主要按鈕、內文連結與 CTA 帶；`coral`（#cc785c）不得作為小於 24px 文字的底色或文字色。
- **FR-006**: 系統 MUST 提供 Badge、Button、TextInput、ConsultantCard、CtaBand 五種元件樣式，行為符合設計規範的元件說明。
- **FR-007**: 前台頁面 MUST 遵守頁面節奏（相鄰區塊表面不同、每頁最多一條 CTA 帶、深色頁尾）；首頁主視覺為 6/6 分欄加深色推薦結果卡。
- **FR-008**: 版面 MUST 以 1200px 為內容最大寬度；大區塊間距桌機 96px、手機 64px；顧問卡 3/2/1 欄。
- **FR-009**: 字標暫以 Noto Serif TC 排出品牌名稱；MUST NOT 使用 Anthropic／Claude 的標誌或授權字體。
- **FR-010**: 前台文案 MUST 遵守設計規範的調性：不使用驚嘆號，不使用「立即」「限時」等催促字眼；按鈕文字以動詞開頭。
- **FR-011**: 任何畫面都 MUST NOT 出現顧問的電話、Email 或個人聯絡方式（沿用設計規範與 001 規則）。
- **FR-012**: 後台 MUST 使用同一套 token；後台不套用頁面節奏與 display 字級。
- **FR-013**: 002 嵌入元件 MUST 能讀取宿主頁面的 token（有後備值），在 HunterWebs 頁面中與本主題一致。

### Key Entities

- **設計 Token**：色彩、字體、間距、圓角、陰影的命名值；來源為設計規範的 `tokens.css`／`tokens.json`。
- **元件樣式**：Button、Badge、TextInput、ConsultantCard、CtaBand，以及頁首、頁尾、區塊（section）。
- **表面（Surface）**：canvas、surface-soft、surface-card、surface-cream-strong、surface-dark；決定頁面節奏。

## Success Criteria *(mandatory)*

- **SC-001**: 前台與後台的 CSS 中，token 以外的寫死色碼為 0 個（允許清單除外，例如 LINE QR Code 的黑白）。
- **SC-002**: 自動化無障礙檢查：前台主要頁面 0 個 serious／critical 違規（含色彩對比）；Lighthouse 無障礙分數 ≥ 90。
- **SC-003**: 手機 4G 下，首頁、顧問目錄、顧問個人頁的可互動時間仍 ≤ 3 秒（字型不得讓效能退步超過預算）。
- **SC-004**: 所有可點擊元素在手機上 ≥ 48×48px（憲章原則 VI）。
- **SC-005**: 業主檢視首頁、顧問目錄、顧問個人頁、評估結果、專欄文章 5 個畫面，確認符合設計規範（人工驗收）。

## Assumptions

- 設計規範目前為「第一版提案」；客戶正式品牌提供後只換 token。
- 只做淺色主題，不做深色模式。
- 品牌名稱沿用規格中的「HunterWebs」（設計規範寫的是「HunterWeb」），以業主確認為準。
- 設計規範 README 中提到的「上傳履歷」「推薦兩位顧問」等功能敘述屬於另一份提案；本功能只換主題，不改變 001 的功能範圍。
- 設計規範中按鈕與輸入框高 44px；本專案依憲章原則 VI 提高到 48px。
