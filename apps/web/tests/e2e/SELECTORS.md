# E2E selector contract

The e2e specs locate UI through these accessible names and `data-testid`s. Implementation MUST expose them
(changing one means updating the specs in the same PR).

## Global

| Element | Selector |
|---------|----------|
| Main nav link to directory | `getByRole('link', { name: '顧問團隊' })` |
| Main nav / home CTA to assessment | `getByRole('link', { name: '開始評估' })` |
| Consent banner | `getByRole('region', { name: '追蹤同意' })` with buttons `同意` / `拒絕` |
| Booking button (card, profile, report, empty state) | `getByRole('link', { name: '預約服務' })` (company fallback in empty state: `聯繫公司官方 LINE`) |
| Desktop booking panel | `getByTestId('line-qr')` containing an inline `<svg>` and the LINE ID text |

## Directory `/consultants`

| Element | Selector |
|---------|----------|
| Region filter | `getByRole('group', { name: '服務地區' })` → `getByRole('checkbox', { name: <region name> })` |
| Specialty filter | `getByRole('group', { name: '專業領域' })` → `getByRole('checkbox', { name: <specialty name> })` |
| Result count | `getByTestId('result-count')`, text like `共 1 位` |
| Card | `getByTestId('consultant-card')` with `data-slug="<slug>"` |
| Empty state | text `目前無完全符合的顧問`, buttons `清除篩選`, `聯繫公司官方 LINE` |

## Profile `/consultants/<slug>`

| Element | Selector |
|---------|----------|
| Name | `getByRole('heading', { level: 1 })` |
| Paused notice | text `此顧問目前暫停服務` |

## Assessment `/assessment`

| Element | Selector |
|---------|----------|
| Progress | `getByTestId('progress')`, text like `1 / 4` |
| Question block | `getByTestId('question')` with `data-question-id`, in seed order: specialty (checkboxes by specialty name) → years (`spinbutton`) → region (radios by region name) → direction (radios by label) |
| Missing-answer marker | the question block gets `aria-invalid="true"` |
| Contact fields | labels `姓名`, `Email`, `電話`, `LINE ID` |
| Consent checkbox | `getByRole('checkbox', { name: /同意/ })` |
| Submit | `getByRole('button', { name: '送出' })` |
| Resume prompt | buttons `繼續上次作答`, `重新開始` |
| Report | `getByTestId('report')`; each recommendation `getByTestId('recommendation')` with `data-slug`, reasons in `getByTestId('reasons')` |
| Company fallback | `getByTestId('fallback')` |
| Error toast | `getByRole('alert')` |

## Aptitude `/aptitude`

| Element | Selector |
|---------|----------|
| Likert options | `getByRole('radio', { name: '1' … '5' })` inside each `getByTestId('question')` |
| Next / submit | buttons `下一題`, `送出` |
| Dimension scores | `getByTestId('dimension-score')` (≥ 3) |
| Suggested jobs | `getByTestId('suggested-job')` (≥ 3) |
| Interpretation CTA | `getByRole('link', { name: '請顧問進一步解讀' })` |

## Insights `/insights`

| Element | Selector |
|---------|----------|
| Category tabs | `getByRole('link', { name: '科技' \| '金融' \| '管理層' })` |
| Article list item | `getByTestId('article-item')` with `data-slug`, containing a `<time datetime>` |
| AI label | `getByTestId('ai-label')` |
| Sources | `getByTestId('sources')` → links |

## Admin `/admin`

| Element | Selector |
|---------|----------|
| Login | labels `Email`, `密碼`, button `登入` |
| Nav | links `我的推薦名單`, `顧問管理`, `匯出`, `儀表板`, `職能資料庫` |
| Recommendation row | `getByTestId('lead-row')` with `data-assessment-id`; contact in `getByTestId('lead-contact')` |
| Delete contact | button `刪除聯絡資料`, confirm button `確認刪除` |
| Consultant status toggle | `getByRole('switch', { name: '<name> 上線中' })` |
| Dashboard range | `getByRole('combobox', { name: '期間' })` option `最近 30 天` |
| Dashboard metrics | `getByTestId('metric-<key>')` for `visits`, `assessment-start-rate`, `assessment-complete-rate`, `bookings` |
| Campaign table | `getByTestId('campaign-row')` with `data-campaign` |
| Competency search | `getByRole('searchbox', { name: '搜尋職缺' })` |
| Save confirmation | `getByRole('status')`, e.g. `已更新，網站將於 5 分鐘內更新` |
| Forbidden page (consultant on admin-only URL) | text `沒有權限` |
| Competency pending list | link `待確認` |
| Competency item | `getByTestId('profile-item')`, each with a source label: `台灣職業分類` / `O*NET` / `成功案例` |
| Aptitude progress | `getByTestId('progress')`, text like `6 / 12` |

## Theme (004-design-theme)

| Element | Selector / rule |
|---------|-----------------|
| Page section | `main section[data-surface]` with `canvas` / `soft` / `card` / `dark` / `coral`; neighbours must differ (`theme-rhythm.spec.ts`). Sections nested inside another surface are ignored |
| Footer | `footer.site-footer[data-surface="dark"]` (public pages only; admin footer is not dark) |
| CTA band | `.cta-band` inside the last `section[data-surface="coral"]` before the footer; at most one per page |
| Primary button | `.btn-primary` — at most one visible inside `main` |
| Dark-section button | `.btn-on-dark` (assessment report booking links, consent banner `拒絕`) |
| Wordmark | `.wordmark` (header and footer; text `HunterWebs`) |
| Home example card | `getByTestId('reco-card')` containing `示意`; dynamic name `getByTestId('reco-name')` |
| Booking links | `.btn-line` no longer means LINE green: it marks a booking link, styled by `.btn-primary` (profile page), `.btn-secondary` (cards) or `.btn-on-dark` (report) |
| Assessment next steps | after the report: `section[data-surface="soft"]` with `看所有顧問`, `重新作答` |
