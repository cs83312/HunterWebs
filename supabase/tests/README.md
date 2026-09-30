# pgTAP tests

Run with `npm run test:db` (wraps `supabase test db`) against the local stack started by `npx supabase start`.

Conventions for every file in this folder:

- First statement: `create extension if not exists pgtap with schema extensions;`
- Wrap each file as `begin; select plan(n); … select * from finish(); rollback;` so files never leak data into each other.
- Switch roles only through the helpers in `00_helpers.sql` (`tests.as_anon()`, `tests.as_user(email)`, `tests.as_service()`).
- Numbered files map to the permission tests in `specs/001-headhunter-platform/contracts/rls-policies.md`.
