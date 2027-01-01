# Access tests (RLS and RPC)

Goal: prove, not claim, that every access rule in the PRD is enforced by the database. Tests run against the testing project using the sessions of seven test accounts. No `service_role` is used in these tests.

## How it works

- Location: `tests/rls/*.test.mjs`, run with `npm run test:rls` (`node --test --test-concurrency=1 "tests/rls/*.test.mjs"`; one file at a time, because R-06 changes the role of a test account while it runs). Uses Node's built-in `node:test` and `node:assert` modules and the already-installed `@supabase/supabase-js`; no new dependencies.
- Accounts: the seven accounts from prerequisite P2, credentials in `.env.test.local` (not committed). Variables used:

| Variable | Account |
| --- | --- |
| `TEST_MAHASISWA_A_EMAIL`, `TEST_MAHASISWA_A_PASSWORD` | student A |
| `TEST_MAHASISWA_B_EMAIL`, `TEST_MAHASISWA_B_PASSWORD` | student B |
| `TEST_ORMAWA_A_EMAIL`, `TEST_ORMAWA_A_PASSWORD` | organization officer of ormawa A |
| `TEST_ORMAWA_B_EMAIL`, `TEST_ORMAWA_B_PASSWORD` | organization officer of ormawa B |
| `TEST_BEM_1_EMAIL`, `TEST_BEM_1_PASSWORD` | BEM officer 1 |
| `TEST_BEM_2_EMAIL`, `TEST_BEM_2_PASSWORD` | BEM officer 2 |
| `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD` | super admin |

- Helper: `tests/rls/helpers.mjs` creates a guest client (anon key only) and one client per account via `signInWithPassword`. One client per account, reused across all tests.
- Test data is prefixed with `[UJI]` in the title or content. Tests clean up after themselves as far as policies allow; the remainder is cleaned by a human with `supabase/tests/bersihkan_data_uji.sql` (deletes rows prefixed `[UJI]`, run manually in the testing project's SQL editor).
- A case passes only if the **denial** happens because of a database rule (error code 42501, a 0-row result, or an RPC error with an application code), not because the test has a typo. Every denial case has a paired success case with an authorized actor, so a denial cannot pass merely because the table is broken.
- Time-bound cases (24-hour limit) hit the low limit through repeated calls instead of waiting for days.
- The works quota counts submissions in a ledger that tests cannot clear. A default run adds at most one work per account, so it can be repeated the same day (up to 5 runs). The quota cases (R-22) fill accounts up and are opt-in, like R-02. A human resets the ledger with `supabase/tests/bersihkan_data_uji.sql`.
- Each case is titled with its ID (e.g. `test('R-17 ...')`) so results can be traced back to this table.

## Test cases

Column **Side**: "uji" = run by `npm run test:rls`; "SQL" = run by a human in the SQL editor; "manual" = checked by a human in the browser.

### Accounts and profiles (Stage 2)

| ID | Actor | Action | Expected result | AC | Side |
| --- | --- | --- | --- | --- | --- |
| R-01 | guest | sign up via Auth API with a domain outside `signup_email_domains` | rejected 4xx with an Indonesian message | AC-01 | uji |
| R-02 | guest | sign up with a registered domain | succeeds; profile created with role `mahasiswa`; any role in the sign-up metadata is ignored | AC-02 | uji |
| R-03 | student A | change own `profiles.role` | rejected | AC-02 | uji |
| R-04 | student A | call `ubah_role` | rejected | AC-02, AC-03 | uji |
| R-05 | super admin | `ubah_role` to `pengurus_ormawa` without `ormawa_id` | rejected | AC-02 | uji |
| R-06 | super admin | valid `ubah_role` | succeeds, role changes immediately | AC-02 | uji |
| R-07 | super admin | demote the last super admin | rejected | AC-02 | uji |
| R-08 | student A, BEM officer 1 | read `profiles` | student sees only own row; BEM officer sees all | AC-03 | uji |
| R-09 | guest | read `profiles` | no rows or rejected | AC-03 | uji |

### Calendar (Stage 3.1)

| ID | Actor | Action | Expected result | AC | Side |
| --- | --- | --- | --- | --- | --- |
| R-10 | guest | read `calendar_events` | succeeds | AC-04 | uji |
| R-11 | guest | add an event | rejected | AC-05 | uji |
| R-12 | student A, ormawa officer A | add, change, delete an event | rejected | AC-05 | uji |
| R-13 | BEM officer 1, super admin | add, change, delete an event | succeeds for both (the running test in `tests/rls/kegiatan.test.mjs` already covers the super admin) | AC-05 | uji |
| R-14 | BEM officer 1 | `event_end` earlier than `event_start`; empty title | rejected by constraint | AC-06 | uji |

### Works / Karya (Stage 3.2)

| ID | Actor | Action | Expected result | AC | Side |
| --- | --- | --- | --- | --- | --- |
| R-20 | guest | add a work | rejected | AC-08 | uji |
| R-21 | student A | add a work with status `disetujui` | rejected or forced to `menunggu` | AC-08 | uji |
| R-22 | one account | submit a 6th work within 24 hours, also after deleting one; 8 inserts in parallel | rejected (`batas_karya`); at most 5 succeed. Opt-in: `TEST_KARYA_QUOTA=1` | AC-08 | uji |
| R-23 | guest | read `works` | only `disetujui` | AC-09 | uji |
| R-24 | student A | read `works` | approved ones, plus own | AC-09 | uji |
| R-25 | student A | change `status` of own work | rejected | AC-10 | uji |
| R-26 | student A | change and delete own work | change succeeds only while `menunggu`; rejected when `ditolak` or `disetujui`. Delete succeeds while `menunggu` or `ditolak`; rejected when `disetujui` | AC-09 | uji |
| R-27 | student A, ormawa officer A, BEM officer 1, super admin | `review_karya` | rejected for the first two; succeeds for the BEM officer and the super admin; rejecting without a reason is rejected | AC-10 | uji |
| R-27a | BEM officer 1, super admin | withdraw a `disetujui` work | without a reason, or with a blank one, rejected (`alasan_wajib`); with a reason succeeds and a guest no longer reads it; a `ditolak` work cannot be decided again (`status_tidak_sesuai`) | AC-10 | uji |
| R-27b | BEM officer 1, super admin | approve, reject, and withdraw their own work | each rejected (`karya_sendiri`); another reviewer succeeds on the same work. For withdrawal, another reviewer approves it first | AC-10 | uji |
| R-28 | student A | upload to bucket `karya` | own path succeeds; B's path rejected; `.exe`, `.svg`, WebP, and files over 2 MB rejected | AC-07 | uji |
| R-28a | ormawa officer A | upload an 11th file that no work points at | rejected; succeeds again after one is removed | AC-07 | uji |
| R-29 | guest | read files in bucket `karya` | only the file of a `disetujui` work; a `menunggu` or `ditolak` work is unreachable. A signed URL created before a withdrawal is not revoked by it | AC-09 | uji |

### Aspirations (Stage 3.3)

| ID | Actor | Action | Expected result | AC | Side |
| --- | --- | --- | --- | --- | --- |
| R-30 | guest | `kirim_aspirasi` | rejected | AC-11 | uji |
| R-31 | student A | `kirim_aspirasi` | content shorter than 10 or longer than 2,000 characters rejected; valid succeeds; 6th submission within 24 hours rejected | AC-11 | uji |
| R-32 | student A | direct insert into `aspirations` or `aspiration_senders` | rejected | AC-11 | uji |
| R-33 | BEM officer 1, super admin | read `aspiration_senders` | 0 rows | AC-12 | uji |
| R-34 | BEM officer 1 | read all `aspirations`; change status and response; change content | first two succeed; changing content rejected | AC-13 | uji |
| R-35 | student A and B | read `aspirations` | each sees only their own; B does not see A's | AC-14 | uji |
| R-36 | guest | read `aspirations` | 0 rows | AC-14 | uji |
| R-37 | (schema) | inspect `aspirations` columns | no sender column, and `aspiration_senders` has no time column | AC-12 | SQL |
| R-38 | super admin | change the status of an aspiration and write a response | succeeds | AC-13 | uji |

### Consultations (Stage 3.4)

| ID | Actor | Action | Expected result | AC | Side |
| --- | --- | --- | --- | --- | --- |
| R-40 | student A | read `consultations`, `consultation_events`; call consultation RPCs | 0 rows; RPCs rejected | AC-15 | uji |
| R-41 | ormawa officer A and B | read `consultations` | each sees only their own ormawa's | AC-24 | uji |
| R-42 | ormawa officer A | `ajukan_konsultasi` | valid succeeds with status `submitted`; file under another ormawa's path, no file, or a non-consultation category rejected; 6th within 24 hours rejected | AC-16 | uji |
| R-43 | BEM officer 1 and 2, super admin | `mulai_review`: the two BEM officers concurrently (`Promise.all`); the super admin on another `submitted` item | concurrent: exactly one succeeds; the other gets `sudah_diambil`; reviewer locked to the winner. The super admin succeeds and becomes the reviewer | AC-17 | uji |
| R-44 | BEM officer 2 (not the reviewer), BEM officer 1 (the reviewer), super admin (the reviewer of another item) | `putuskan_konsultasi` | BEM 2 rejected; `rejected` without a note or without a feedback PDF rejected; `approved` with neither succeeds; the super admin succeeds on the item they review | AC-18 | uji |
| R-45 | ormawa officer A, B | `resubmit_konsultasi` | 1st to 3rd succeed and return to `review` with the same reviewer; 4th rejected; on an item in `review` or `approved` rejected; by ormawa B rejected | AC-19 | uji |
| R-46 | all roles | change an `approved` item (directly or through any RPC) | rejected | AC-20 | uji |
| R-47 | all roles | add, change, delete `consultation_events` directly; read history | direct writes rejected; history contains all file versions, decisions, notes, times; old files are not overwritten | AC-21 | uji |
| R-48 | super admin, BEM officer 1 | `lepas_reviewer` | super admin succeeds (status `submitted`, recorded in history); BEM officer rejected | AC-23 | uji |
| R-49 | student A, ormawa officer B, ormawa officer A, BEM officer 1 and super admin (each as the reviewer of an item) | read and write files in bucket `konsultasi` | first two rejected; owning ormawa succeeds via signed URL; each reviewer can upload a feedback PDF for their item; changing and deleting files rejected for everyone | AC-21 | uji |

### General

| ID | Check | Expected result | AC | Side |
| --- | --- | --- | --- | --- |
| R-60 | `has_table_privilege` for `anon` and `authenticated` on `public` tables | INSERT, UPDATE, DELETE exist only on tables and columns the client is meant to write | AC-03 | SQL |
| R-61 | `pg_class.relrowsecurity` for all `public` tables | all enabled | AC-03 | SQL |
| R-62 | `has_function_privilege` for `anon` on all RPCs and helper functions | no `EXECUTE` except deliberate ones (e.g. `is_admin()` for now) | AC-03 | SQL |
| R-63 | `git grep -i service_role -- app lib src components` | empty | AC-26 | manual |
| R-64 | browser Network tab on public pages | no key other than the anon key; no secret in the client bundle | AC-26 | manual |

## Supporting SQL files (created by the agent)

`supabase/tests/audit_hak.sql` contains the queries for R-37 and R-60 through R-62 in a form whose output a human can paste. `supabase/tests/bersihkan_data_uji.sql` deletes rows prefixed `[UJI]` from the tables the tests write to. Both are run only by a human in the testing project.

## Rules

- Cases are written together with the feature they test (in the same task), not afterward.
- A failing case is not deleted or loosened to make it pass. Fix the policy or function, not the test, unless the test is wrong and the reason is recorded in `docs/PROGRESS.md`.
- A leak finding blocks that task until it is fixed and the whole suite is re-run.

## HTTP tests of the endpoints (`npm run test:api`)

`tests/api/` calls the Route Handlers of a running server with the same test accounts (`API_TEST_URL`, default `http://localhost:3000`). It refuses to run unless the server is on localhost and the Supabase project is the testing project. It writes `[UJI] API` rows and removes them; one case deactivates the ormawa `ukk-resimenmahasiswa` and restores it. Cases A-01 to A-10 cover AC-05 and AC-06 at the API: guest and wrong roles, foreign origin, invalid input, partial time changes, inactive organizer, unknown id, database error mapping, and the month filter.
