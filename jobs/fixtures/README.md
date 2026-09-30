# Consultant sheet fixtures

CSV exports of the consultant sheet (columns per `specs/001-headhunter-platform/contracts/consultant-sheet.md`),
matching the test roster in `supabase/seed.sql`.

| File | Difference from sample |
|------|------------------------|
| `consultants.sample.csv` | 5 valid consultants |
| `consultants.invalid-region.csv` | amy `regions` = `HSZ, 高熊` |
| `consultants.paused.csv` | ben `status` = `暫停` |
| `consultants.bad-line.csv` | amy `line_url` = `http://example.com/amy` |
| `consultants.missing-row.csv` | eva row removed |
