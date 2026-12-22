# Progress log

## T2.1 — Account foundation migration (2026-12-22)
- Result: account foundation migration pushed to the testing project; access test framework with R-08 and R-09 passing.
- Files: `supabase/migrations/20261222095309_akun_fondasi.sql`, `supabase/tests/cek_t21.sql`, `tests/rls/helpers.mjs`, `tests/rls/akun.test.mjs`, `package.json`, `types/database.ts`, `docs/UJI_RLS.md`, `docs/PROGRESS.md`
- Gates: lint ok (0 errors, 4 warnings in `.github/modernize/`), tsc ok, build ok, `db push` ok, `gen:types` ok, `migration list --remote` matches (3/3); RLS on for all 7 public tables; ormawa 14, categories 5, domains 2; R-08 and R-09 passed (2/2, no skips); empty-database run not proven (no Docker); metadata-role check passed (`supabase/tests/cek_t21.sql`, run by the human)
- Commit: `feat(db): migrasi fondasi akun dan uji RLS (T2.1)`
- Issues / decisions:
  - Every old role, including `admin`, becomes `mahasiswa`; officer roles are assigned again by hand.
  - Old code still checks `role === "admin"`, so the old admin login and `/api/admin/moderate` reject everyone since the push. Replaced in later tasks.
  - `test:rls` is `node --test "tests/rls/*.test.mjs"` (Node 22 does not accept the directory form); `docs/UJI_RLS.md` updated to match.
  - Only `utb-univ.ac.id` and `gmail.com` are seeded; the campus domain is not known yet. `utb-univ.ac.id` is a testing domain: decide before stage 6.
- Needs human review: yes
