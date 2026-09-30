# Contract: 資料存取權限矩陣（Supabase RLS）

**角色定義**：

| 角色 | 身分 |
|------|------|
| `anon` | 未登入的訪客，使用公開的 anon key |
| `consultant` | `staff.role=consultant`，只對應一位顧問 C |
| `admin` | `staff.role=admin` |
| `service` | 伺服器 API 或排程工作，使用 service role key，**不受 RLS 限制，只在伺服器端使用** |

**讀取符號說明**：

| 符號 | 意思 |
|------|------|
| ✅ | 可以讀取全部 |
| ⛔ | 不能讀取 |
| 🔸 | 只能讀取部分（條件寫在同一格） |

**寫入**：只有「寫入」欄位中明確列出的角色可以寫入，其他角色一律拒絕。

| 表 | anon | consultant | admin | 寫入 |
|----|------|------------|-------|------|
| `consultants`、`consultant_*`、`specialties`、`regions` | 🔸 `status=active` | ✅ | ✅ | service（sheet-sync）；admin 只能修改 `status` |
| `staff` | ⛔ | 🔸 自己 | ✅ | admin |
| `site_settings` | 🔸 公開欄位（公司 LINE、條款文字） | 🔸 公開欄位 | ✅ | admin |
| `question_sets`、`questions` | 🔸 `status=published` | ✅ | ✅ | admin；`published` 之後不能修改 |
| `matching_config` | ⛔ | ⛔ | ✅ | admin |
| `assessments` | ⛔ | 🔸 有推薦 C 的作答 | ✅ | service |
| `assessment_recommendations` | ⛔ | 🔸 `consultant_id=C` | ✅ | service |
| **`private.contacts`** | ⛔ | 🔸 **只有**對應的作答中 `assessment_recommendations.consultant_id = C` | ✅ | 新增：service；刪除：admin；修改 `last_interaction_at`：consultant（同樣的條件）或 admin |
| `private.contact_audit` | ⛔ | ⛔ | ✅ | 只能由觸發器寫入 |
| `aptitude_results` | ⛔ | ⛔ | 🔸 只能透過彙總函式讀取 | service |
| `articles` | 🔸 `status=published` | 🔸 已發布的文章和自己寫的文章 | ✅ | consultant 只能新增或修改自己的 `draft`／`in_review` 文章；只有 `can_review_articles` 的使用者可以改成 `published`（觸發器） |
| `article_sources` | 🔸 所屬文章已發布 | 🔸 同 `articles` | ✅ | 同 `articles` |
| `analytics.events` | ⛔ | ⛔ | ⛔（不能直接查詢） | service |
| `analytics.daily_metrics` | ⛔ | ⛔ | 🔸 只能透過彙總函式讀取 | service |
| 職能資料庫的表（`occupations_tw` 等） | ⛔ | ✅ | ✅ | admin；`ai_suggestions` 由 service 新增、admin 決定 |

## 必須通過的權限測試（pgTAP）

1. 顧問 A **看不到**只推薦顧問 B 的作答所對應的 `contacts`，連筆數也查不到（FR-014a）。
2. 顧問 A 無法修改顧問 B 的 `consultants` 資料，也無法修改顧問 B 的文章（FR-033、US3-2）。
3. `anon` 讀取 `consultants` 時，查不到 `paused` 的顧問（FR-034）。
4. 任何角色都無法直接查詢 `analytics.events`。只有 admin 能呼叫彙總函式，而且回傳的結果中沒有 `visitor_id`（SC-008）。
5. 顧問無法把文章改成 `published`。`ai_assisted` 文章的作者不能自己核准（FR-021）。
6. 刪除一筆 `contacts` 後，對應的 `assessments` 還在，而且會新增一筆 `contact_audit` 紀錄（FR-014b）。
7. `anon` 無法讀取 `matching_config`，也讀不到未發布的問卷題目。
