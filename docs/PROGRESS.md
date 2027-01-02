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

## T2.4 — Sign-up, sign-in, email confirmation, sign-out (2026-12-26)
- Result: `/daftar`, `/masuk`, `/auth/confirm` and a header sign-in/sign-out control with Turnstile added; human review approved; the manual email flow is still pending.
- Files: `app/daftar/page.tsx`, `app/masuk/page.tsx`, `app/auth/confirm/route.ts`, `components/auth/{AccountMenu,AuthCard,SignInForm,SignUpForm,TurnstileWidget}.tsx`, `lib/auth/{error-messages,next-path}.ts`, `components/site-chrome.tsx`, `tests/rls/helpers.mjs`, `tests/rls/daftar.test.mjs`, `.env.example`, `tests/unit/next-path.test.mjs`, `package.json` (script `test:unit`), `docs/SYSTEM_DESIGN.md`, `docs/PROGRESS.md`
- Gates: lint ok (0 errors, 4 old warnings), tsc ok, build ok; `test:rls` R-01, R-08, R-09 passed, R-02 skipped (opt-in); `test:unit` passed (`safeNextPath`); new and old pages rendered in `npm run dev` at 360 and 1280 px with no horizontal scroll; in the browser: unlisted domain message, wrong password message, new captcha token after an error, invalid confirm token with `next=//evil.com` stays on the site. Not proven: confirmation email and link, successful sign-in, sign-out, session refresh (manual flow).
- Commit: `feat(auth): halaman daftar, masuk, dan konfirmasi email (T2.4)`
- Issues / decisions: sign-up and sign-in call Supabase from the browser, so Auth rate limits count per user IP; only confirmation is a route handler. The header now creates the cookie client next to the old client, which logs a "Multiple GoTrueClient instances" warning on old pages until the old client is removed. Sign-out uses `scope: "local"`, so only this device is signed out.
- Open risks:
  - Email scanners may consume the confirmation link before the user clicks it.
  - `nama_lengkap`: `profiles` is already protected (constraint `profiles_nama_lengkap_check`, max 100, and the signup trigger truncates). Only the copy in Auth `user_metadata` has no limit beyond the form; nothing reads it for decisions.
  - The signed-in UI state and the full email flow are not yet tested live.
- Dashboard settings for the human:
  - Custom SMTP (the built-in mailer only reaches project team members; Free projects created on or after 2026-06-03 cannot edit templates without it).
  - Authentication, URL Configuration: Site URL = Preview address; Redirect URLs = `<preview>/auth/confirm` and `http://localhost:3000/auth/confirm`.
  - Email template "Confirm signup" link: `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email`.
  - Email provider: "Confirm email" on, minimum password length 8.
  - `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in `.env.local` and the Vercel Preview environment, then redeploy.
- Needs human review: yes
- Live test (passed; supersedes the "pending" and "not yet tested live" notes above about the email flow), on the Preview (stable branch alias `https://web-bem-stikes-git-migrasi-b-irzt.vercel.app`):
  - Sign-up with a Gmail +alias showed the neutral confirmation message; the new Auth user was "Waiting for verification".
  - The confirmation email arrived through the custom SMTP with a `/auth/confirm?token_hash=pkce_...&type=email` link; clicking it signed the user in and redirected to `/`.
  - The Keluar button stayed after a reload (cookie session and `proxy.ts` work on Vercel).
  - Sign-out returned to the Masuk button; sign-in with the correct password worked.
  - The profile row was role `mahasiswa`, `ormawa_id` null, `nama_lengkap` from the form.
  - The test account was deleted afterwards.

## T2.5 — Role changes and account admin page (2026-12-26)
- Result: RPC `ubah_role` pushed to the testing project; `/admin/pengguna` and `PATCH /api/admin/pengguna/[id]` added; human review approved.
- Files: `supabase/migrations/20261225192121_ubah_role.sql`, `supabase/tests/cek_t25.sql`, `tests/rls/ubah_role.test.mjs`, `tests/unit/role-change.test.mjs`, `app/admin/pengguna/page.tsx`, `app/api/admin/pengguna/[id]/route.ts`, `components/admin/RoleForm.tsx`, `lib/admin/role-change.ts`, `lib/api/{responses,same-origin}.ts`, `types/database.ts`, `docs/PROGRESS.md`
- Gates: lint ok (0 errors, 4 old warnings), tsc ok, build ok, `db push` ok, `gen:types` ok, `migration list --remote` matches (5/5); `test:rls` 8 passed, 0 failed, R-02 skipped (opt-in); R-03 to R-07 all ran and passed; `test:unit` 21/21. Headless Edge against `npm run dev` at 360 and 1280 px: guest redirected to `/masuk` (PATCH 401), student and BEM officer see the refusal (PATCH 403), super admin saves and restores a role through the UI, self-demotion of the only super admin gives 409; `/kegiatan`, `/karya`, `/aspirasi` render with no horizontal scroll and no page exceptions.
- Commit: `feat(admin): ubah role pengguna oleh super admin (T2.5)`
- Issues / decisions: `ubah_role` also rejects inactive ormawa and the `bem` row. The page check for super admin is inline; T2.6 replaces it with `requireRole()` and adds the menu item. The account list is paged (25 per page) with no search. `supabase/tests/cek_t25.sql` was run by the human in the testing SQL editor and returned "Success. No rows returned" (R-07 proven with more than one super admin). The testing project keeps exactly ONE super admin on purpose, so that the automated R-07 runs on every `test:rls`; the two-super-admin rule of the PRD applies to production (Stage 6).
- Needs human review: yes

## T2.6 — Route guards and role-based menu (2026-12-26)
- Result: shared `requireRole()`, `proxy.ts` redirects on `/admin` and `/bem`, header and home links follow the role; human review approved.
- Files: `lib/auth/{roles,viewer,require-role}.ts`, `app/api/me/route.ts`, `components/auth/useViewerRole.ts`, `tests/unit/roles.test.mjs`, `tests/rls/viewer.test.mjs`, `proxy.ts`, `components/site-chrome.tsx`, `app/page.tsx`, `app/admin/pengguna/page.tsx`, `app/api/admin/pengguna/[id]/route.ts`, `docs/SYSTEM_DESIGN.md`, `docs/PROGRESS.md`
- Gates: no migration; lint ok (0 errors, 4 old warnings), tsc ok, build ok; `test:rls` 13 passed, 0 failed, R-02 skipped (opt-in); `test:unit` 26/26. Headless Edge against `npm run dev` at 360 and 1280 px for guest, student, ormawa officer, BEM officer and super admin: menu, `/admin/pengguna`, `/bem` and PATCH behaved per role; old pages rendered for guest and super admin with no horizontal scroll and no page exceptions.
- Commit: `feat(auth): requireRole, menu berbasis role, dan penjaga rute (T2.6)`
- Issues / decisions: unlike the plan text, a wrong role on `/admin/*` sees the "tidak berwenang" message instead of a redirect (human asked to keep the visible behavior). `/bem` has no page yet, so allowed roles get 404. `GET /api/me` added for the menu. `/konsultasi` and `/dashboard` are old mock pages and are not guarded; only the links to `/konsultasi` are hidden.
- Follow-ups:
  - `/konsultasi` and `/dashboard` are old mock pages that anyone can open by URL (only the links are hidden); replace and guard them in Stage 3.
  - `/bem` is guarded in `proxy.ts` but has no page yet.
  - The super admin's header menu needs sideways scrolling on a phone; fix in the navigation design.
  - `/api/me` is called twice on the home page (header and page); use one shared provider if it matters.
  - The proxy redirect was tested locally, not yet on the Vercel Preview.
- Needs human review: yes

## T2.7 — Stage 2 gate (2026-12-26)
- Result: Stage 2 access tests green; rights audit run by the human with no `GAGAL` row; human review approved.
- Stage 2 gate closed by the human on 2026-12-26.
- Files: `supabase/tests/audit_hak.sql`, `tests/rls/referensi.test.mjs`, `docs/PROGRESS.md`
- Gates: no migration (`migration list --remote` matches 5/5); lint ok (0 errors, 4 old warnings), tsc ok, build ok; `test:rls` 15 passed, 0 failed, 1 skipped (R-02, opt-in); `test:unit` 26/26. Against `npm run dev` with guest, student, ormawa officer, BEM officer and super admin: `PATCH /api/admin/pengguna/[id]` gives 401, 403, 403, 403, 200, and 403 for a foreign Origin; headless Edge at 360 and 1280 px (guest and super admin) showed no horizontal scroll and no page exceptions on the Stage 2 pages, `/`, `/kegiatan`, `/karya`, `/aspirasi`.
- Stage 2 gate:

| ID | Status | Evidence |
| --- | --- | --- |
| AC-01 | passed | R-01 today; form message checked in T2.4 |
| AC-02 | passed | R-02 to R-07 |
| AC-03 | passed | R-04, R-08, R-09, role checks above, and the rights audit (R-60 to R-62) |
| R-01 | passed | today |
| R-02 | passed | 2026-12-26, CAPTCHA on with the dummy captcha token; the human ran `node --test tests/rls/daftar.test.mjs` with `TEST_R02_BASE_EMAIL` set for that run and deleted the account in the dashboard |
| R-03 to R-09 | passed | today |
| R-37 | not yet testable | `aspiration_senders` is created in Stage 3.3; the audit already checks it and reports `BELUM` |
| R-60 to R-62 | passed | the human ran `audit_hak.sql` in the testing SQL editor on 2026-12-26: no `GAGAL` row, all 7 public tables have RLS, every new function has a locked `search_path` and no anon execute |

- Commit: `test(db): audit hak akses dan uji tulis tabel referensi (T2.7)`
- Issues / decisions:
  - Added a test without an R number for the `ormawa` and `categories` write policies from T2.1, which had none.
  - Audit rows marked `SEMENTARA` (removed in Stage 3): anon and authenticated INSERT on `works` and `aspirations`; authenticated INSERT, UPDATE, DELETE on `calendar_events` (RLS limits them to BEM); `is_admin()` executable by anon.
  - `bersihkan_data_uji.sql` (named in `docs/UJI_RLS.md`) was not created: no test leaves `[UJI]` rows yet.
  - The first `npm run dev` session did not answer within 5 minutes and then returned 404 for `/api/*`; `next start` and a restarted dev server answered correctly.
- Needs human review: yes

## T3.1.1 — Calendar migration and access tests (2026-12-31)
- Result: calendar_events rebuilt with RLS and pushed to the testing project; old table and its 4 rows moved to schema arsip_lama; admin login and event form removed from /kegiatan.
- Files: `supabase/migrations/20261230184636_kalender_baru.sql`, `types/database.ts`, `supabase/seed.sql`, `supabase/tests/{audit_hak,cek_t311,bersihkan_data_uji}.sql`, `tests/rls/kegiatan.test.mjs`, `tests/unit/waktu.test.mjs`, `lib/waktu.ts`, `lib/calendar-events.ts`, `src/hooks/use-calendar-events.ts`, `components/kegiatan/CalendarView.tsx`, `README.md`, `docs/PHASE4_PLAN.md`, `docs/design/{DESIGN_DECISIONS,DESIGN_REVIEW}.md`, `docs/PROGRESS.md`
- Gates: lint ok (0 errors, 4 baseline warnings), tsc ok, build ok, `db push` ok, `gen:types` ok, `migration list --remote` matches (6/6); `test:rls` 20 passed, 0 failed, R-02 skipped (opt-in); R-10 to R-14 passed; `test:unit` 30/30; no `[UJI]` rows remain (6 seed events). Seed, `cek_t311` (4 old rows, archive closed, dibuat_oleh filled) and `audit_hak` (32 rows: 26 OK, 5 SEMENTARA, 1 BELUM, 0 GAGAL) were run on the testing project through the Supabase connector with the human approval. Browser: /, /kegiatan, /karya, /aspirasi at 360 and 1280 px, /kegiatan also at 768 px, guest and BEM officer. Limited review gate (D19) recorded in `docs/design/DESIGN_REVIEW.md`.
- Commit: `feat(db): kalender baru dengan RLS dan uji akses (T3.1.1)`
- Issues / decisions:
  - Events cannot be managed in the UI until T3.1.2 (/bem/kegiatan).
  - A multi-day event is listed on its start date only; the full display belongs to T3.1.2.
  - The load error appears after about 8 seconds, because supabase-js retries three times.
  - The CLI asked for consent in agent mode; the approved push was run with `--yes`.
- Needs human review: yes

## Security fix before T3.1.2 — mock consultation login removed (2026-12-31)
- Result: `/konsultasi` now shows a notice only; its fake login, hardcoded accounts, and sample data are gone. The archived gallery page is **not yet cleaned**.
- Files: `app/konsultasi/page.tsx`, `docs/design/DESIGN_REVIEW.md`, `docs/PROGRESS.md`
- The old consultation UI can be viewed in commit `68ee888` for T3.4.3 (`git show 68ee888:app/konsultasi/page.tsx`). It contains the old credentials; do not copy them.
- Gates: lint ok (0 errors, 4 baseline warnings), tsc ok, build ok, `test:unit` 30/30; `/konsultasi` checked at 360, 768, and 1280 px; limited gate (G2, G3, G7, G9) recorded in `docs/design/DESIGN_REVIEW.md`.
- Commit: `fix(security): hapus login tiruan di halaman konsultasi`
- Issues / decisions:
  - `arsip/halaman-disembunyikan/galeri/page.tsx` still holds hardcoded credentials. The human will remove the file (`.claude/settings.json` denies Read and Edit on `arsip/`). Its old layout can be viewed in commit `68ee888`, which also contains the credentials.
  - `components/konsultasi/FileReviewViewer.tsx` is no longer imported; it is kept for T3.4.5.
  - The credentials remain in git history.
- Needs human review: yes

## T3.1.2a — Calendar API, validators, and tests (2026-12-31)
- Result: `POST /api/kegiatan` and `PATCH`/`DELETE /api/kegiatan/[id]` exist; no page or menu uses them yet.
- Files: `app/api/kegiatan/{route.ts,[id]/route.ts}`, `lib/kegiatan/{input,bulan}.ts`, `lib/api/responses.ts`, `package.json` (script `test:api`), `tests/api/{kegiatan.test,target}.mjs`, `tests/unit/{kegiatan-input,api-target}.test.mjs`, `supabase/tests/bersihkan_data_uji.sql`, documents (`SYSTEM_DESIGN`, `PHASE4_PLAN`, `AGENT`, `UJI_RLS`, `DESIGN.md`, `design/{DESIGN_DECISIONS,DESIGN_REVIEW}`, `design/specs/kegiatan.md`)
- Gates: lint ok (0 errors, 4 baseline warnings), tsc ok, build ok, `test:unit` 40/40, `test:api` 10/10 against `next start` on localhost, `test:rls` 20 passed, R-02 skipped (opt-in). No `[UJI]` rows and no inactive ormawa remain. No migration.
- Commit: `feat(api): API kegiatan dengan validasi dan uji (T3.1.2a)` (approved by the human, with the five review notes)
- Issues / decisions:
  - K1: the PRD is followed (agenda list, no month grid). K2: overlap month query. K6: `test:api`. K7: one commit per step.
  - The month filter is in `lib/kegiatan/bulan.ts` and tested; the page that uses it comes in step c.
  - "Public pages show changes on the next load" is not yet proven: the handlers call `revalidatePath`, the server-rendered pages come in step c.
  - The active-organizer rule is in the API only; a BEM account calling Supabase directly can still pick an inactive ormawa.
- Needs human review: yes

## T3.1.2b — Design tokens and Manrope (2026-12-31)
- Result: the `DESIGN.md` tokens and the Manrope typeface are available as new utilities; no page uses them yet and nothing looks different.
- Files: `app/globals.css`, `app/layout.tsx`, `docs/design/specs/header-footer.md` (approved with corrections, applied in T3.1.2c), `docs/PROGRESS.md`
- Gates: lint ok (0 errors, 4 baseline warnings), tsc ok, build ok, `test:unit` 40/40. Built CSS: 0 rules and 0 custom properties changed or removed. Screenshots of 8 pages at 360 and 1280px: identical except inside the Cloudflare CAPTCHA widget on `/masuk` and `/daftar`, which also differs between two runs of the same build.
- Commit: `feat(ui): token desain dan font Manrope (T3.1.2b)` (approved)
- Issues / decisions:
  - Radii are named `rounded-control` and `rounded-box` so that `rounded-sm` and `rounded-md` keep their value; no spacing tokens.
  - Manrope is not preloaded until a page uses it (T3.1.2c).
- Needs human review: yes

## T3.1.2c — Header, footer, /kegiatan, /kegiatan/[id] (2026-12-31)
- Result: new header and footer on all listed pages; agenda list per month and event detail rendered on the server.
- Files: `components/site-chrome.tsx`, `components/auth/{AccountMenu,AuthCard}.tsx`, `app/layout.tsx`, `id="konten"` on each page, `app/kegiatan/`, `components/kegiatan/` (`CalendarView.tsx` removed), `lib/kegiatan/{baca,bulan}.ts`, `lib/waktu.ts`, `tests/unit/kegiatan-agenda.test.mjs`, `docs/design/specs/header-footer.md`
- Gates: lint ok (0 errors, 4 baseline warnings), tsc ok, build ok, `test:unit` 47/47, `test:api` 10/10, `test:rls` 20 pass and 1 skipped. Changes through the API visible on the next load; `[UJI]` rows removed. Critique 29/40; one fix round applied (items 1-8 and A-F).
- Load error, 20 runs each (503 and stalled, list and detail, guest and signed in): 160 of 160 shown, 2.83-2.98 s. Earlier misses came from the test browser: a new Edge profile opened its own tabs, and a hidden tab does not paint streamed content.
- Commit: `feat(ui): header, footer, dan halaman kalender baru (T3.1.2c)` (approved)
- Issues / decisions:
  - "Menu" button below 1280px: the super admin row overflowed by 58px at 1024px.
  - OPEN: a signed-in visitor gets no page for 40 s or more when Supabase Auth does not answer and the server has no cached signing key, or the access token has expired (measured: 51 s, and no response after 75 s). `proxy.ts` calls `getClaims()` without a time limit; it affects every page and predates this task. Auth code: not changed here.
  - `/impeccable polish` and the full gate G1-G9 are done (results in `docs/design/DESIGN_REVIEW.md`); `test:unit` is now 48/48. Gate accepted; the visual design is judged later on the Preview.
- Needs human review: yes

## T3.1.2c-auth — Time limit on auth checks (2026-12-31)
- Result: a 2-second limit on the session check in `proxy.ts` and `requireRole` (new status `unavailable`, 503); the public calendar reads without a session; `proxy.ts` skips `/kegiatan` and `/kegiatan/[id]`.
- Files: `proxy.ts`, `lib/auth/{viewer,require-role,roles}.ts`, `lib/supabase/anon.ts`, `lib/kegiatan/baca.ts`, `lib/api/responses.ts`, the `requireRole` callers, `app/api/me/route.ts`, `tests/unit/auth-{limit,proxy}.test.mjs`, `tests/auth/` (`npm run test:auth`), `package.json`, `docs/SYSTEM_DESIGN.md`, `docs/AGENT.md`
- Gates: lint ok (0 errors, 4 baseline warnings), tsc ok, build ok, `test:unit` 58/58, `test:api` 10/10, `test:rls` 20 pass and 1 skipped. `test:auth` run in groups: warm server (valid and expired token; Auth ok, 503, not responding), fresh server, writes against a real `[UJI]` row (unchanged, none added, then removed), a client's own header, and a refresh held past the limit (still signed in at once and after 15 s).
- Commit: `fix(auth): batas waktu pemeriksaan sesi (T3.1.2c-auth)` (reviewed and approved, including that a warm server accepts a still-valid token while Auth is down)
- Issues / decisions:
  - With a warm server, a still-valid token is verified locally, so it keeps access, writes included, while Auth is down. A signed-out or demoted session is not noticed by Auth until the token expires; the role is still read from `profiles` on every request.
  - The signing key is cached per route bundle, so "warm" differs between routes.
  - `npm run test:auth` rebuilds the app against a local fault proxy and rebuilds it normally afterwards; after an interrupted run, run `npm run build`.
  - `/api/admin/moderate` has its own check without this limit; it is removed in T4.1.
- Needs human review: yes

## T3.1.2c-grid — Month grid on /kegiatan (2026-12-31)

- **Approval:** the product owner (Wakil Ketua BEM), 2026-12-31. PRD change 14, decision D22 (supersedes D20).
- **Done:** month grid beside the agenda list from 1024px and above it below that; native fragment links with `:target` highlight; grid in the loading skeleton and hidden on a load error. New: `KisiBulan`, `TautanHari`, `kisiBulan` and `tandaiHari` in `lib/waktu.ts`, `tests/unit/kisi.test.mjs`.
- **Second round (approved after review):** chosen days marked in the grid with a ", dipilih" cue (CSS `:target`, no script); grid sticky from 1024px when the window is at least 480px high; proportional numerals; forced colors checked in emulated light and dark, not on a real Windows high contrast theme.
- **Checks:** unit 66/66, `test:api` 10/10 (first round), tsc, build, lint (0 errors, 4 known warnings). Gate G1 to G9 in `docs/design/DESIGN_REVIEW.md`.
- **Found and fixed during the gate:** Back after a month change lost the highlight; a streamed first load sometimes did not scroll to the target.
- **Not applied (left as they are by decision):** past events look like upcoming ones in the grid, a multi-day event is separate tiles, no legend, and on a phone the grid comes before the list.
- **Commit:** grid and client code accepted; the visual design decision stays Pending.

## T3.1.2d — /bem/kegiatan (2026-12-31)

- **Done:** management list and form for `pengurus_bem` and `super_admin`, 20 per page, upcoming first; add, edit, and delete through the existing API; native delete dialog; menu item "Kelola Kegiatan".
- **Files:** `app/bem/kegiatan/`, `components/kegiatan/kelola/`, `lib/kegiatan/{kelola,baca-kelola,input}.ts`, `lib/waktu.ts`, `components/kegiatan/gaya.ts`, `lib/auth/roles.ts` (menu only), `tests/unit/{kelola,roles}.test.mjs`.
- **Changes after review:** unsaved input is guarded (native dialog for links, "Ubah", "Tambah kegiatan", and Back; `beforeunload` for leaving); the form is before the list in the page; test safety rule added to `CLAUDE.md`; dependencies reinstalled with `npm ci`.
- **Checks on the `npm ci` install:** unit 71/71, `test:api` 10/10, `test:rls` 20 pass and 1 skipped, `test:auth` 7/7, tsc, build, lint (0 errors, 4 known warnings), per role, G2, G3, G4, G9.
- **Accepted, then three fixes (2027-01-01):** row lines end at the content edges; the form's "Batal" asks when something changed; the form is locked and "Memuat form…" announced while another event loads. Checked with lint, tsc, build, `test:unit` 71/71, and browser checks at 360 and 1280px; the API, RLS, and auth suites were not repeated.
- **Limits:** "Keluar" signs out before the browser's prompt appears; on desktop, Tab reaches the form (right) before the list (left).
- **Test fix:** `test:auth` hung after its 7 tests had passed and its cleanup and build had finished. Every cleanup step in `tests/auth/outage.test.mjs` now has a time limit and the process exits; the leftover handle was not identified (a run of one test exited by itself).
- **Not applied (outside the specification):** no search or filter; no upcoming/past headings; form not sticky; native date fields follow the device's date format.
- **Test data:** a test script deleted "[CONTOH] Workshop Penulisan Proposal" from the testing project by mistake; restore with `supabase/seed.sql` in the SQL Editor.
- **Commit:** `feat(ui): halaman kelola kegiatan untuk BEM (T3.1.2d)` (reviewed and approved, including the access checks and `lib/auth/roles.ts`).

## Security upgrade — Next.js 16.5.3 (2027-01-01)

- **Done:** `next` and `eslint-config-next` 16.3.8 to 16.5.3 (exact); `npm audit fix` without `--force` for the transitive findings. `npm audit`: 12 findings to 0. `sharp` 0.35.5 to 0.35.6. No other direct dependency changed. No application code changed.
- **Checks:** lint (0 errors, 4 known warnings), tsc, build, `test:unit` 71/71, `test:api` 10/10, `test:rls` 20 pass and 1 skipped, `test:auth` 7/7; 36 screenshots identical except the Turnstile widget; Back and selected-day checks on `/kegiatan` and unsaved-input checks on `/bem/kegiatan` pass.
- **Not checked:** `next dev`, and a Vercel deployment.
- **`AGENTS.md`:** from 16.5, `next dev` may rewrite its managed block on start. Do not commit such a change without asking the user.
- **Commit:** `fix(deps): upgrade Next.js ke 16.5.3 dan tutup temuan npm audit` (approved).

## T3.1.2 — closed with acceptance evidence (T3.1.2e, 2027-01-01)

T3.1.2 (steps a, b, c, c-auth, c-grid, d, e) is closed. The evidence comes from earlier runs; no suite that signs in was repeated for this step. All runs used the testing project and a local production server, not Vercel.

| AC | Criterion (PRD) | Evidence (check, date, commit) | Result |
|---|---|---|---|
| AC-04 | The public sees the list and detail of events without logging in | `test:rls` R-10, a guest reads events and the organizer name (2027-01-01, `768c3e0`). Browser, no session: `/kegiatan` for two months and a detail page at 360 and 1280px, and opening an item from the list (2027-01-01, `768c3e0`) | Passed |
| AC-05 | Guests, students, and ormawa officers cannot add, change, or delete events, in the UI and the API; BEM officers can | API: `test:api` A-01 (guest 401), A-02 (student and ormawa officer 403), A-04 (BEM writes); database: `test:rls` R-11, R-12, R-13 (2027-01-01, `768c3e0`). UI: per-role check of `/bem/kegiatan`, guest and wrong roles redirected with no data and no menu item (2026-12-31, committed as `59efb95`) | Passed |
| AC-05 | Only BEM Officers and the Super Admin can add, change, and delete events (wording after PRD change 15) | Approval by the product owner (Wakil Ketua BEM), 2027-01-01, PRD change 15. The Super Admin writes: `test:api` A-04, `test:rls` R-13 (2027-01-01, `768c3e0`) | Passed |
| AC-06 | The form rejects an empty title, date, location, or organizer, and an end time before the start time | Browser: an empty form names the title, start date, location, and organizer and sends no request; an end before the start is refused (2026-12-31, committed as `59efb95`). Unit tests of the form check, `tests/unit/kelola.test.mjs`; `test:api` A-05 and A-06; `test:rls` R-14 (all 2027-01-01, `768c3e0`) | Passed |

- **Other T3.1.2 gate items:** the three calendar cases (no `event_end`, spanning days, 00:30 WIB) are covered by `tests/unit/{waktu,kegiatan-agenda,kisi}.test.mjs` (in `test:unit` 71/71, 2027-01-01, `768c3e0`).
- **Still open, outside these criteria:** UAT by BEM and ormawa officers, including the real Windows high contrast theme; no check on a Vercel deployment since the upgrade; one `[CONTOH]` event is missing from the testing project (`supabase/seed.sql` restores it).

## Super Admin rights aligned in design and test documents (2027-01-01)
- `SYSTEM_DESIGN.md` and `UJI_RLS.md` now follow PRD change 15. Aspirations follow the approved PRD: only BEM Officers change status and respond.
- Documents only; no test was run. The new Super Admin cases are written together with their features (stages 3.2 to 3.4); R-13 is already covered.

## T3.2.1 — Works migration and access tests (2027-01-01)
- **Result:** new `works` table, private bucket `karya`, quota ledger, and `review_karya` pushed to the testing project; `/karya` shows a short notice until T3.2.3.
- **Owner answers (Wakil Ketua BEM, 2027-01-01, PRD change 17):** withdrawal (`disetujui` to `ditolak`) with a required reason; a Rejected work is final; nobody reviews their own work.
- **Files:** `supabase/migrations/20261231193755_karya_baru.sql`, `types/database.ts`, `tests/rls/karya.test.mjs`, `package.json` (`test:rls` runs one file at a time), `supabase/tests/{audit_hak,bersihkan_data_uji}.sql`, `supabase/seed.sql`, `app/karya/page.tsx`, `docs/{PRD,SYSTEM_DESIGN,UJI_RLS,PHASE4_PLAN,PROGRESS}.md`, `docs/design/DESIGN_REVIEW.md`
- **Gates:** migration checked inside `begin ... rollback` before the push; `db push` ok, `gen:types` ok, `migration list --remote` matches (7/7). `test:rls` twice in a row: 37 passed, 0 failed, 3 skipped (R-02 and the two R-22 cases, opt-in). R-22 run once with `TEST_KARYA_QUOTA=1`: 5 of 6 and 5 of 8 parallel inserts accepted, 2/2 passed. `test:unit` 71/71, `test:api` 10/10, lint 0 errors (4 known warnings), tsc ok, build ok. `audit_hak.sql` run read-only: 36 OK, 3 SEMENTARA, 1 BELUM, 0 GAGAL. `/karya` checked in headless Edge at 360, 768, and 1280px.
- **Found during the gate:** R-24 failed once because R-06 changes the role of `mahasiswaB` while other test files run; `test:rls` now uses `--test-concurrency=1`.
- **Risk, accepted for now: signed URLs.** Guests can sign a URL for an Approved work with any lifetime, and it keeps working after a withdrawal (proven in R-27a). Deleting the file ends it; the owner cannot do that while a work points at it, so in a serious case the vendor removes it in the dashboard.
- **For T3.2.2:** a refused upload because of the 10-file cap is a plain row-level security error; give it its own message. Map `batas_karya`, `karya_sendiri`, `alasan_wajib`, `status_tidak_sesuai`, `berubah`, `file_tidak_valid`, and the content errors in `lib/api/responses.ts`. Check file content (magic bytes); the bucket trusts the declared type. Add tests for `isi_puisi_wajib`, `isi_puisi_tidak_boleh`, and `kategori_tidak_valid`.
- **Other notes:** the upload cap is not locked, so parallel uploads can pass it by a few. Deleting a withdrawn work also removes its reason. The `created_by` foreign key on `arsip_lama.calendar_events` was dropped; no foreign key to `auth.users` or `profiles` now blocks deleting an account. `/api/admin/moderate` no longer works for works (removed in T4.1). `seed.sql` and `bersihkan_data_uji.sql` now run in one transaction and abort, changing nothing, if a work is titled neither `[CONTOH]` nor `[UJI]`; both checked on testing inside `begin ... rollback` (clean run and abort; nothing saved). Neither has been run for real. Production: check the old `works` table for foreign keys at Stage 6 (none in testing or `schema.sql`).
- **Commit:** `feat(db): karya mahasiswa, bucket, dan review_karya (T3.2.1)`.
- **Needs human review:** done, approved on 2027-01-01.

## T3.2.2 — Works API (2027-01-02)
- **Result:** `POST /api/karya`, `PATCH` and `DELETE /api/karya/[id]`, and `POST /api/karya/[id]/review`. No migration, no new dependency. No page uses them yet.
- **Decisions at plan approval:** photo metadata is removed on the server with an allowlist (JPG and PNG); at the cap of 10 unused files, the caller's unused files older than one hour are removed and the upload is retried once; the browser downscaling and the signed URL function move to T3.2.3; the works part of `/api/admin/moderate` and its Resend code are removed.
- **Files:** `app/api/karya/{route.ts,[id]/route.ts,[id]/review/route.ts}`, `lib/karya/{berkas,input,storage}.ts`, `lib/api/{baca-multipart,responses}.ts`, `app/api/admin/moderate/route.ts`, `tests/api/{karya.test,kegiatan.test,session}.mjs`, `tests/unit/{karya-berkas,karya-input,karya-storage}.test.mjs`, `package.json` (`test:api` runs one file at a time), `docs/{SYSTEM_DESIGN,PHASE4_PLAN,PROGRESS}.md`
- **Gates:** `test:unit` 94/94, `test:api` 22/22 (local production server, testing project), `test:rls` 37 passed, 0 failed, 3 skipped (R-02 and R-22, opt-in), lint 0 errors (4 known warnings), tsc ok, build ok. `[CONTOH]` rows unchanged. No page was changed, so no 360 px check.
- **Not proven live:** removing files older than one hour at the cap (a test cannot age a file; covered with a stand-in client in `tests/unit/karya-storage.test.mjs`), and a `PATCH` that loses the race with a review (the file cleanup it shares with a refused write is proven in K-08).
- **Quota:** one `test:api` run adds one work for `bem1`; requests that are refused do not count.
- **Other notes:** `resend` is still in `package.json` (T4.1). The remaining aspiration part of `/api/admin/moderate` requires the role `admin`, which no longer exists, so it refuses everyone. A PNG with several frames keeps only the first.
- **Fix after review:** `PATCH` with only an unchanged `isiPuisi` sent an empty update and answered a false 409 `berubah`; it now always sends `isi_puisi` (case added to K-09, which failed without the fix).
- **Commit:** `feat(api): API karya dengan pemeriksaan file dan uji (T3.2.2)`.
- **Needs human review:** done, approved on 2027-01-02.

## T3.2.3 — Works pages, commits 1 and 2: specification and public pages (2027-01-02)
- **Result:** `/karya` and `/karya/[id]` show approved works to everyone; the specification is in `docs/design/specs/karya.md`. The form, own works, and review pages are not built yet.
- **Decisions at specification approval:** as proposed for edit and delete in `/karya/saya`, no session check on the public pages, no category filter, the cover leads a poem in the list, and the PRD note word for word; approval gets a confirmation dialog; public data is cached for 30 minutes with the anon client.
- **Files:** `docs/design/specs/karya.md`, `app/karya/{page.tsx,[id]/page.tsx,[id]/not-found.tsx}`, `components/karya/{DaftarKarya,Gambar,Memuat}.tsx`, `lib/karya/{baca,tampil}.ts`, `components/kegiatan/GagalMuat.tsx` (message prop), `lib/auth/roles.ts` (session-free paths), `app/api/karya/[id]/review/route.ts` (clears the cache), `tests/unit/{karya-tampil,auth-limit,auth-proxy}.test.mjs`, `tests/api/karya.test.mjs`, `docs/{SYSTEM_DESIGN,PROGRESS}.md`
- **Gates:** `test:unit` 98/98, `test:api` 22/22, `test:rls` 37 passed and 3 skipped (opt-in), lint 0 errors (4 known warnings), tsc ok, build ok. `/karya` and three details in headless Edge at 360, 768, and 1280px: no horizontal scroll, every image loaded; empty page, not found, loading, load error, and failed image checked; the Impeccable detector reported nothing on the list and two details. `test:auth` not run: it does not exercise the changed paths, which `tests/unit/auth-proxy.test.mjs` covers.
- **Display changes after review:** on desktop a work image on the detail page is at most 80% of the viewport height, never cropped; the ellipsis of a poem excerpt sits at the end of the last visible line.
- **Found during the gate:** "Muat ulang gambar" did nothing within a cache window, because the page returns the same URL; it now also loads the image again.
- **Test change:** the work of `test:api` now belongs to the second BEM officer, so that it and `test:rls` do not share one quota.
- **Sample works on testing (kept):** `[CONTOH]` two illustrations and one poem with a cover, approved, made through the API.
- **Cache race (accepted for now):** a read in progress during a withdrawal can stay cached until its window ends (at most 30 minutes), so the withdrawn work can still be shown. A new review decision or the next window clears it.
- **Known limits:** a not-found work answers with status 200, because the page is streamed (as `/kegiatan/[id]` does).
- **Commit:** `docs: spesifikasi halaman karya (T3.2.3)` and `feat(karya): daftar dan detail karya publik (T3.2.3)`.
- **Needs human review:** done, approved on 2027-01-02; the design of `/karya` and the detail page is accepted (`DESIGN_REVIEW.md`).

## T3.2.3 — Works pages, commits 3 and 4: submit form and own works (2027-01-02)
- **Result:** `/karya/baru` submits a work with browser shrinking; `/karya/saya` lists own works, edits waiting ones (`?edit=id`), and deletes waiting or rejected ones; `/karya` links to both. The review page is not built yet.
- **Files:** `app/karya/{page.tsx,baru/{page,loading}.tsx,saya/{page,loading}.tsx}`, `components/karya/{Bingkai,FormKarya,DaftarSaya,DialogHapusKarya,Memuat}.tsx`, `components/karya/kirim.ts`, `components/kegiatan/kelola/Galat.tsx` (extra content), `lib/karya/{perkecil,form,baca-saya}.ts`, `tests/unit/karya-form.test.mjs`, `docs/{PROGRESS,design/DESIGN_REVIEW}.md`
- **Own works are read with the user's session and are not cached**, filtered to the caller because RLS lets BEM and the super admin read every work.
- **Shrinking, proven in headless Edge:** a 3000x2000 JPEG with EXIF orientation 6 and GPS left the browser as 1067x1600, upright, with no EXIF; an 800x600 JPEG was sent byte for byte; a noise PNG still over 2 MB showed the error and sent no request; with shrinking forced to fail, the original was sent. A file sent unchanged still holds its metadata until the server removes it (checked on the stored file).
- **Shrinking fails and the original is over 2 MB:** the error is shown and nothing is sent.
- **Browser checks:** a double click sends once; input stays after a refused file, a lost connection, and an expired session; leaving with input asks first.
- **Gates:** `test:unit` 104/104, `test:api` 22/22 on the second run and four more times in a row (the first run failed K-08, see below), `test:rls` 37 passed and 3 skipped (opt-in), `test:auth` 7/7, lint 0 errors (4 known warnings), tsc ok, build ok. `[CONTOH]` rows unchanged; no `[UJI]` work and no file without a work left.
- **K-08 failure, investigated:** not reproduced in four runs (22/22 each, full logs kept outside the repo). The assertion message of the failed run was not kept, so the cause is reconstructed from the testing project's logs. The first patch of K-08 passed, its old file was removed, and `current()` was read. The next request (a change that must be refused with 422 `kontributor_tidak_valid`) made one `profiles` read that took 1,995 ms, and reached neither Storage nor `works`. `AUTH_LIMIT_MS` (2,000 ms, `lib/auth/viewer.ts`) covers the token check and that read, so the request was answered 503 `layanan_masuk_bermasalah`, as designed. K-09 then passed with an empty folder, so no file was left behind. It was the only one of 1,565 `profiles` reads in 24 hours at 1,800 ms or more (median 93 ms). No code or test was changed.
- **Open:** a slow database read can refuse a signed-in write with "Layanan masuk sedang bermasalah"; nothing is written, and the form keeps the input.
- **Not seen live:** the load error of the form and of the own works list (signing in and reading could not be failed separately).
- **Quota:** the four later runs used 4 of the 5 submissions of the second BEM officer; run `supabase/tests/bersihkan_data_uji.sql` before the next run.
- **Changes after review:** a shrunk copy that is not smaller than the original is dropped (an indexed PNG grows when redrawn), so such a file keeps its size in pixels; a ticked "Hapus sampul" counts only while the category is a poem; an approved work in `/karya/saya` has a "Lihat" link. The 2-second Auth limit stays as it is.
- **Commit:** `feat(karya): form kirim karya dan pengecil gambar (T3.2.3)` and `feat(karya): halaman karya saya, ubah, dan hapus (T3.2.3)`.
- **Needs human review:** done, approved on 2027-01-02; `/karya/baru` and `/karya/saya` are accepted (`DESIGN_REVIEW.md`).

## Dashboard settings applied to the testing project (replicate in production at Stage 6)
- [ ] Before User Created hook = `public.hook_before_user_created` (enabled).
- [ ] CAPTCHA protection ON with Cloudflare Turnstile. Testing uses Cloudflare's always-pass TEST secret (`1x0000000000000000000000000000000AA`) and test site key (`1x00000000000000000000AA`, env `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, Vercel scope Preview only). Production MUST use real Turnstile keys, and the CAPTCHA must be verified once with a real sign-up in the production smoke test.
- [ ] Custom SMTP (Gmail for the MVP; switch to a BEM-only Gmail account before UAT).
- [ ] URL Configuration: Site URL = the stable preview alias; Redirect URLs = `<alias>/auth/confirm` and `http://localhost:3000/auth/confirm`. Production needs its own Site URL and Redirect URLs.
- [ ] Email template "Confirm signup": subject "Konfirmasi email akun BEM KM STIKes Dharma Husada"; link `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email`.
- [ ] Email provider: Confirm email is ON (proven by the live test).

## Open issues
- **Direct Storage upload skips the server checks (accepted risk, T3.2.2).** A signed-in account can upload to its own folder in bucket `karya` with the anon key, and point its own waiting work at that file through PostgREST. The magic byte check and the metadata removal of `/api/karya` are then not applied; the bucket checks only the declared type and the 2 MB size. The bucket is private and a work is public only after review. Closing it needs a server-only upload path or a check outside the database.
- Server-side minimum password length (should be 8) could not be located in the dashboard and is unverified; the form enforces 8. Verify before Stage 6.
- Vercel Preview is behind Vercel Authentication, so confirmation links open only in a browser signed in to Vercel; test accounts of other people need protection disabled or a production URL (decide at UAT).
- Email scanners (for example Safe Links on campus email) may consume the confirmation link before the user clicks; test with a campus address at UAT.
- Pin the Supabase CLI version in `package.json` (small task).
- Role changes have no audit trail (who changed whose role); the PRD does not require one yet.
- Deleting the last super admin through the dashboard is not guarded; recovery is through the SQL editor.
- The `/admin/pengguna` list has no search (25 accounts per page); add search before the user count grows.
- `/konsultasi` and `/dashboard` are old mock pages that anyone can open by URL (only the links are hidden); replace and guard them in Stage 3.
- `/bem` is guarded in `proxy.ts` but has no page yet.
- The super admin's header menu needs sideways scrolling on a phone; fix in the navigation design.
- `/api/me` is called twice on the home page (header and page); use one shared provider if it matters.
- The T2.6 proxy redirect was tested locally, not yet on the Vercel Preview.
- The first `npm run dev` in the T2.7 session did not respond for over 5 minutes and later returned 404 on `/api/*`; a restart fixed it, the production build is correct, and Next warned about a slow filesystem on this drive. Watch whether it repeats.
- `arsip/halaman-disembunyikan/galeri/page.tsx` contains hardcoded credentials, and git history holds those of the old `/konsultasi` and `/kegiatan` pages. The repo is public: treat them as leaked and do not reuse them.
- Auth delay (T3.1.2c): a signed-in visitor gets no page for 40 s or more when Supabase Auth does not answer and no signing key is cached, or the access token has expired. `proxy.ts` and `requireRole` call `getClaims()` without a time limit. Task T3.1.2c-auth, before T3.1.2d. Done in T3.1.2c-auth.
- Follow-up of T3.1.2c-auth: check how `getClaims()` and the session cookies behave when Auth answers 500 or 429 during a token refresh (only 503 and no answer were tested).
- Supabase Auth sign-in was blocked for about 40 minutes by Cloudflare (429, error 1015) after many test runs in one day; space out the test suites.
- Closed (2027-01-01): may the Super Admin change aspiration status and respond? Yes, as BEM Officers do; sender identity stays unreadable to everyone except the sender. Answer of the product owner (Wakil Ketua BEM), reported by the user; PRD change 16. This replaces the aspiration sentence in "Super Admin rights aligned in design and test documents".
