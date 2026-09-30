# Test Traceability: 001-headhunter-platform

每條需求與成功指標，對應到 tasks.md 的測試任務，或是 quickstart 的手動驗收編號。

- **測試類型**：unit（Vitest）、contract（handler 對本機 Supabase）、pgTAP（資料庫權限）、e2e（Playwright）。
- **`@slow`**：只在 CI nightly 執行。

## Functional Requirements

| 需求 | 測試任務 | 類型 |
|------|----------|------|
| FR-001 目錄列出啟用中的顧問 | T020, T026, T028 | unit, pgTAP, e2e |
| FR-002 名片欄位 | T018, T029 | unit, e2e |
| FR-003 地區／領域篩選 | T020, T028 | unit, e2e |
| FR-004 個人頁網址 | T029 | e2e |
| FR-005 預約導向顧問或公司 LINE | T019, T025, T029, T031 | unit, contract, e2e |
| FR-006 手機開啟 LINE、桌機顯示 QR Code | T029 | e2e |
| FR-007 預約在 LINE 中完成 | —（範圍外，由 LINE 後台設定） | 手動 |
| FR-008 記錄預約點擊事件 | T023, T024, T030 | unit, contract, e2e |
| FR-009 問卷內容 | T010, T043 | seed, e2e |
| FR-010 報告與推薦 | T032, T037, T039, T043 | unit, contract, e2e |
| FR-011 推薦理由 | T032, T039, T043 | unit, contract, e2e |
| FR-012 同樣的輸入得到同樣的結果 | T032, T039, T043 | unit, contract, e2e |
| FR-013 備援到公司 LINE | T032, T039, T043 | unit, contract, e2e |
| FR-014 聯絡資料選填＋同意 | T036, T039, T044 | unit, contract, e2e |
| FR-014a 只有被推薦的顧問看得到聯絡資料 | T040, T049 | pgTAP, e2e |
| FR-014b 刪除聯絡資料 | T040, T042, T049 | pgTAP, e2e |
| FR-015 測驗結果至少 3 維度、3 職務 | T052, T053, T055 | unit, contract, e2e |
| FR-016 中斷後接續作答 | T038, T045, T055 | unit, e2e |
| FR-017 測驗結果去識別化 | T053, T054 | contract, pgTAP |
| FR-018 請顧問解讀的入口 | T055 | e2e |
| FR-019 專欄分類 | T060 | e2e @slow |
| FR-020 導讀結構與資料來源 | T057, T060 | contract, e2e @slow |
| FR-021 AI 文章經人工審核 | T058, T059, T060 | pgTAP, unit, e2e @slow |
| FR-022 文章的 CTA | T060 | e2e @slow |
| FR-023 記錄事件類型 | T023, T024, T062 | unit, contract, integration |
| FR-024 分析資料不含個資 | T023, T027, T047, T064, T065, T073 | unit, pgTAP, contract, e2e @slow |
| FR-025 依追蹤同意設定 | T022, T030 | unit, e2e |
| FR-026 儀表板與匯出 | T062, T066 | integration, e2e |
| FR-027 B2B 報告由公司內部匯出 | T047, T064 | contract |
| FR-028 職能定義欄位 | T067, T070, T072 | seed, pgTAP, e2e |
| FR-029 AI 建議要人工確認 | T069, T070, T071, T072 | unit, pgTAP, e2e |
| FR-030 成功案例去識別化 | T070 | pgTAP |
| FR-031 本期只建架構＋示範資料 | T067, T068 | seed, unit |
| FR-032 顧問自助維護資料 | T025, T048 | integration, e2e |
| FR-033 顧問只能改自己的資料 | T026, T046, T048 | pgTAP, e2e |
| FR-034 暫停顯示 | T019, T020, T025, T026, T031, T050 | unit, integration, pgTAP, e2e |
| FR-035 5 分鐘內生效 | T025（有變更才重建）＋ quickstart 1.10 | integration＋手動 |
| FR-036 匯出到試算表／雲端硬碟 | T047, T064 | contract |
| FR-037 資料來源故障時照常顯示 | T025, T031, T039（503）, T045 | integration, contract, e2e |

## Success Criteria

| 指標 | 測試任務 | 類型 |
|------|----------|------|
| SC-001 3 次點擊內到 LINE | T029 | e2e |
| SC-002 90% 在 5 分鐘內完成問卷 | quickstart 2.x 可用性測試 | 手動 |
| SC-003 問卷完成率 ≥ 60% | 上線後觀察（儀表板 T066） | 手動／營運 |
| SC-004 20 組情境至少 18 組推薦正確 | T033, T034 | unit（答案待業主定案） |
| SC-005 看完報告後 ≥ 15% 點預約 | 上線後觀察（儀表板 T066） | 手動／營運 |
| SC-006 顧問 10 分鐘內更新名片 | quickstart 2.11 | 手動 |
| SC-007 已發布文章都有來源、AI 文章都經審核 | T056, T057, T058 | unit, contract, pgTAP |
| SC-008 報表中的個人資料為 0 筆 | T047, T061, T064, T073 | contract, unit, e2e @slow |
| SC-009 不新增付費訂閱 | —（架構層級，見 plan Constitution Check G1） | 審查 |
| SC-010 手機 4G 下 3 秒內可操作 | T007（Lighthouse `interactive` ≤ 3000ms） | lhci |

## Constitution gates

| 原則 | 測試任務 |
|------|----------|
| II 隱私 | T023, T027, T040, T047, T061, T064, T073 |
| III 非工程人員可維護 | T018（中文錯誤訊息）, T025（寫回試算表的狀態訊息） |
| IV 資料來源故障不影響前台 | T025, T031, T045 |
| V 可驗證、權限可測試 | 所有 pgTAP 測試（T026, T027, T040–T042, T046, T054, T058, T065, T070） |
| VI 行動優先 | T007, T074 |
| 技術限制：金鑰只在伺服器端 | T076 |
