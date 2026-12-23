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

## T2.2 — Before User Created hook (2026-12-23)
- Result: hook migration reviewed by the human, pushed to testing and enabled (P5); R-01 and R-02 passing.
- Files: `supabase/migrations/20261223001627_hook_domain_daftar.sql`, `tests/rls/daftar.test.mjs`, `tests/rls/helpers.mjs`, `types/database.ts`, `docs/PROGRESS.md`
- Gates: lint ok, tsc ok, build ok, `db push` ok, `gen:types` ok, `migration list --remote` matches (4/4); P5 done, R-01 passed (unlisted, subdomain and look-alike domains rejected, no profile created), R-02 passed (run once; the human deletes the test account); full `test:rls` before commit: 3 passed, 0 failed, R-02 skipped (opt-in)
- Commit: `feat(auth): hook pembatasan domain pendaftaran (T2.2)`
- Issues / decisions: hook is not `security definer` (Supabase guidance); exact domain match, no subdomains; R-02 is opt-in through `TEST_R02_BASE_EMAIL` because it sends a real email.
- Needs human review: yes

## T2.3 — Cookie-based Supabase clients and proxy.ts (2026-12-23)
- Result: browser client, server client and `proxy.ts` (session refresh through `getClaims()`) added; old clients unchanged; human review approved.
- Files: `lib/supabase/browser.ts`, `lib/supabase/server-session.ts`, `proxy.ts`, `docs/PROGRESS.md`
- Gates: lint ok (0 errors, 4 old warnings), tsc ok, build ok; `/kegiatan`, `/karya`, `/aspirasi` rendered with data in `npm run dev` (headless Edge, 1280 px); no `getSession()` in the new code. Real session refresh is not yet tested end to end (planned for T2.4).
- Commit: `feat(auth): klien Supabase berbasis cookie dan proxy.ts (T2.3)`
- Issues / decisions: the new clients are not imported by any page yet. `src/hooks/use-admin-session.ts` still calls `getSession()` in the browser (old code). For T2.4: route handlers that set session cookies must send no-store cache headers themselves.
- Needs human review: yes
