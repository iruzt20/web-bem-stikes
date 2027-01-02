# Phase 4 plan (build)

Done by Claude Code, one task per commit, on branch `migrasi-b`, connected only to the testing project. Working rules: `docs/AGENT.md`. Design: `docs/SYSTEM_DESIGN.md`. Behavior: `docs/PRD.md`. Access tests: `docs/UJI_RLS.md`.

Column **Review**: "Yes" means the agent stops after the task is done and waits for the human before continuing. Every task that touches a migration stops before `db push`.

The standard gates (lint, tsc, build, gen:types after a migration, `migration list --remote` matching) apply to every task and are not repeated in the tables.

## Human prerequisites

The agent must not create or guess these. The human provides them before the task that needs them, and writes "ready" in the session.

| Code | What is provided | Needed by |
| --- | --- | --- |
| P1 | List of the 13 ormawa (name and short code) and one BEM row, as a text list | T2.1 |
| P2 | Seven test accounts in the testing project, created via the dashboard (Authentication, Add user, auto-confirm): student A, student B, ormawa officer A, ormawa officer B, BEM officer 1, BEM officer 2, super admin. Roles and ormawa are set by the human via the SQL editor. Addresses use a domain present in `signup_email_domains`. | T2.5 and all access tests |
| P3 | A `.env.test.local` file containing the addresses and passwords of the seven test accounts (not committed; the human checks `git check-ignore .env.test.local`) | all access tests |
| P4 | A Cloudflare Turnstile account (site key and secret). The secret goes into Supabase Auth (CAPTCHA); the site key into `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in `.env.local` and on Vercel | T2.4 |
| P5 | The Before User Created hook enabled in the dashboard (Authentication, Hooks) pointing to the function created by T2.2 | T2.2 |
| P6 | Site URL and Redirect URLs of the testing project filled in (localhost and the Vercel preview address) | T2.4 |
| P7 | BEM's approval of the privacy policy text (the agent only creates a draft labeled DRAF) | T3.5.2 |

## Stage 2: accounts and sessions

| ID | Result | Specific gate | Review |
| --- | --- | --- | --- |
| T2.1 | Account foundation migration: tables `ormawa`, `categories`, `signup_email_domains`; `profiles` changed (four-value role, `email`, `nama_lengkap`, `ormawa_id`, `updated_at`); `app_role()`, `app_ormawa()`; `is_admin()` turned into a wrapper (`pengurus_bem` or `super_admin`); trigger `handle_new_user` and fallback function `pastikan_profil()`; RLS and grants; seed data for ormawa, categories, and domains (`utb-univ.ac.id`, `gmail.com`) | Migration runs on an empty database; R-08, R-09; role from sign-up metadata is ignored | Yes |
| T2.2 | Migration for the Before User Created hook function that rejects domains outside `signup_email_domains` with a 4xx error and an Indonesian message | After P5: R-01 and R-02 pass via the Auth API directly | Yes |
| T2.3 | Cookie-based Supabase clients (`@supabase/ssr`): browser client, server client, `proxy.ts` that calls `getClaims()`. The old client stays so old pages do not break | `npm run build` green; old pages `/kegiatan`, `/karya`, `/aspirasi` still render; no `getSession()` for identity decisions on the server | Yes |
| T2.4 | Pages `/daftar` and `/masuk`, route `/auth/confirm` (email token verification), sign-out button, Turnstile widget, Indonesian error messages (domain rejected, weak password, rate limit, email not confirmed) | Full manual flow works: sign up, confirmation email arrives, click the link, sign in, sign out; AC-01 shows a clear message | Yes |
| T2.5 | Migration for RPC `ubah_role` and `profiles` policies; page `/admin/pengguna` (account list, change role and ormawa) | R-03, R-04, R-05, R-06, R-07; AC-02 | Yes |
| T2.6 | Route guards: `requireRole()` helper for Server Components and Route Handlers; `proxy.ts` redirects guests to `/masuk` and wrong roles to the home page; menu items adapt to the role | Manual with four roles: pages `/bem` and `/admin/*` are closed to roles without rights; AC-03 for the display side | Yes |
| T2.7 | Stage 2 gate: `npm run test:rls` (Stage 2 cases), `supabase/tests/audit_hak.sql` prepared for the human to run, summary in `docs/PROGRESS.md` | All Stage 2 R cases green; rights audit run by the human and attached | Yes |

The test framework (`tests/rls/`, the `npm run test:rls` script, helper that signs in as each account) is created in T2.1 and extended in every later task. Use Node's built-in `node:test`, with no new dependencies.

## Stage 3: features one by one

Design (D17 in `docs/design/DESIGN_DECISIONS.md`): every task with UI includes the page specification and the review gate. The landing page redesign is part of T3.5.1.

Fixed order: Calendar, Works (Karya), Aspirations, Consultations, then common parts. Each feature follows a five-step pattern: migration and RLS, access tests, endpoint, UI, AC gate. The next feature does not start until the previous feature's gate passes and the human says continue.

### 3.1 Event calendar (AC-04 through AC-06)

| ID | Result | Specific gate | Review |
| --- | --- | --- | --- |
| T3.1.1 | Migration: `calendar_events` rebuilt (uuid id, `event_start` and `event_end` timestamptz, `lokasi`, `penyelenggara_id`, `dibuat_oleh`, check that `event_end` is empty or not earlier than `event_start`); policy: public read, only `pengurus_bem` and `super_admin` write; `seed.sql` updated | R-10 through R-14 | Yes |
| T3.1.2 | Design pilot on `/kegiatan` (D15, D20, D21; specifications in `docs/design/specs/kegiatan.md`), in five commits: (a) endpoint `/api/kegiatan` (POST, PATCH, DELETE), validators, month filter, `npm run test:api`; (b) design tokens and Manrope, header and footer specification; (c) header, footer, `/kegiatan` as an agenda list per month, `/kegiatan/[id]`; (d) `/bem/kegiatan` and its menu item; (e) acceptance evidence. `/kegiatan` opens on the current month in Asia/Jakarta; when it fails to load, the error shows within about 3 seconds with a retry button; public pages show a saved or deleted event on the next load | Three cases render correctly: no `event_end`, spanning days, 00:30 WIB; the form rejects empty title, date, location, or organizer; AC-04, AC-05, AC-06 | Yes |
| T3.1.2c-grid | Month grid on `/kegiatan` together with the agenda list (D22, PRD change 14, approved 2026-12-31). Done after T3.1.2c-auth and before step d. No change to the API, RLS, schema, auth, or dependencies | Multi-day events mark every WIB day, an end at midnight does not; days are at least 44px at 360px; the highlight follows the chosen day and the Back button; a load error shows no grid; full gate G1 to G9 | Yes |
| T3.1.2c-auth | Time limit on auth checks. Done after step c and before step d of T3.1.2: an overall limit for `getClaims()` in `proxy.ts` and in `requireRole`, public calendar reads without a session, and a token refresh that is cut off must not sign the user out | With Auth returning 503 or not responding, public pages render and protected pages and API routes deny access within the limit; a signed-in user stays signed in after Auth recovers | Yes |

### 3.2 Student works / Karya (AC-07 through AC-10)

| ID | Result | Specific gate | Review |
| --- | --- | --- | --- |
| T3.2.1 | Migration: `works` new structure (`pengunggah_id`, `judul`, `deskripsi`, `category_id`, `kontributor`, `isi_puisi`, `media_path`, `status`, `alasan_penolakan`, `reviewed_by`, `reviewed_at`); private bucket `karya` (PNG and JPG, 2 MB); table and storage policies; trigger for the limit of 5 per account per 24 hours and initial status forced to `menunggu`; RPC `review_karya` | R-20 through R-29 | Yes |
| T3.2.2 | Thin storage module; file content checker (PNG and JPG magic bytes, not the extension or browser-supplied type); removal of photo metadata on the server; endpoints `POST /api/karya` (multipart), `PATCH` and `DELETE /api/karya/[id]`, `POST /api/karya/[id]/review`; a work is edited only while `menunggu` (a Rejected work is final, PRD change 17); the review endpoint also withdraws an Approved work, with a required reason | `.exe`, `.svg`, WebP, files over 2 MB, and other people's paths are rejected; if the RPC fails after upload, the file is cleaned up | Yes |
| T3.2.3 | Downscale images in the browser before upload (longest side 1,600 px); signed URLs (1 hour); pages `/karya` (approved only), `/karya/[id]`, `/karya/baru`, `/karya/saya`, `/bem/karya`; the `/karya/baru` form shows this exact note (UI text stays in Indonesian): "maksimal ukuran unggahan file 2 MB. jika ukuran file melebihi batas maksimal, compress file terlebih dahulu" | AC-07, AC-08, AC-09, AC-10; AC-25 for these pages | Yes |

### 3.3 Aspirations (AC-11 through AC-14)

| ID | Result | Specific gate | Review |
| --- | --- | --- | --- |
| T3.3.1 | Migration: `aspirations` (no sender column) and `aspiration_senders` (no time column); RPC `kirim_aspirasi` (content 10 to 2,000 characters, limit 5 per 24 hours, two rows in one transaction); policies; columns `author_name`, `author_email`, `anonymous` removed | R-30 through R-37; R-37 proves there is no sender column in `aspirations` | Yes |
| T3.3.2 | Endpoints `POST /api/aspirasi`, `PATCH /api/aspirasi/[id]` (status and response); pages `/aspirasi/baru`, `/aspirasi/saya`, `/bem/aspirasi`; the old `/aspirasi` page replaced with an explanation and links (aspirations are never shown publicly); a note on the anonymity limits shown in the form | AC-11, AC-12, AC-13, AC-14; application logs contain no user content or IDs | Yes |

### 3.4 Organization consultations (AC-15 through AC-24)

| ID | Result | Specific gate | Review |
| --- | --- | --- | --- |
| T3.4.1 | Migration: `consultations` and `consultation_events` (append-only); private bucket `konsultasi` (PDF and DOCX, 3 MB); table and storage policies | R-40, R-41, R-47 (rights part), R-49 | Yes |
| T3.4.2 | Migration for RPCs `ajukan_konsultasi`, `mulai_review`, `putuskan_konsultasi` (`mulai_review` is atomic via a single conditional UPDATE) | R-42, R-43, R-44, R-46 | Yes |
| T3.4.3 | Endpoints and pages for the core flow: `/konsultasi`, `/konsultasi/baru`, `/konsultasi/[id]`, a Review button that becomes disabled, Approved or Rejected decision with a note; PDF and DOCX content checker (DOCX is download-only) | AC-15, AC-16, AC-17, AC-18 | Yes |
| T3.4.4 | Migration for RPC `resubmit_konsultasi`; per-item History page (all file versions, decisions, notes, times) | R-45, R-47 (content part); AC-19, AC-20, AC-21 | Yes |
| T3.4.5 | PDF feedback file from BEM; page-by-page PDF view in the browser using `react-pdf` (already installed); endpoint `GET /api/konsultasi/[id]/file/[eventId]` that checks rights then redirects to a 60-second signed URL | AC-22 (sticky notes are tested during UAT); other students and ormawa cannot open the file | Yes |
| T3.4.6 | Migration for RPC `lepas_reviewer`; button in the Super Admin UI | R-48; AC-23, AC-24 | Yes |

Cut-down fallback if time is tight, in order (only with human approval): BEM feedback file becomes a text note only (skip T3.4.5), then history becomes the latest version only.

### 3.5 Common parts

| ID | Result | Specific gate | Review |
| --- | --- | --- | --- |
| T3.5.1 | New home page (hero, nearest events, latest approved works), `/bem` with queue (`submitted` consultations, `menunggu` works, `diterima` aspirations), `/admin/kategori`; also redesign `/masuk`, `/daftar`, and `/admin/pengguna` | AC-27 | Yes |
| T3.5.2 | `/kebijakan-privasi` (draft labeled DRAF, awaiting P7), `GET /api/health` (reads one public row), security headers (basic CSP, `nosniff`, `frame-ancestors 'none'`, Referrer-Policy) | Headers visible in responses; CSP does not break pages | Yes |
| T3.5.3 | 360 px responsive sweep, empty states, loading, and error messages on all new pages | AC-25 | No |

Notes for T3.5.1 (found during T3.1.2c): the current landing page misspells "Septermber", and its "12 organisasi" claim must be checked against the `ormawa` data.

## Stage 4: remove the old paths

| ID | Result | Specific gate | Review |
| --- | --- | --- | --- |
| T4.1 | Remove `app/api/admin/moderate`, `src/hooks/use-admin-session.ts`, the `service_role` client in `lib/supabase/server.ts`, the `SUPABASE_SERVICE_ROLE_KEY` variable from `.env.example`, and the Resend code | `git grep -i service_role -- app lib src components` is empty; AC-26; build, tsc, lint green | Yes |
| T4.2 | Cleanup migration: remove `is_admin()` and old policies, release the `works-files` bucket in testing; regenerate with `gen:types` | Full access test suite green | Yes |
| T4.3 | Phase 4 gate: run the whole `npm run test:rls`, prepare `audit_hak.sql`, create the status table for AC-01 through AC-27 (passed, failed, or manual-UAT) in `docs/PROGRESS.md` | No AC marked failed | Yes |

## Outside Phase 4

Migration to production (moving old tables to schema `arsip_lama`, migrating `profiles` in place, revoking the anon upload policy on the old bucket), UAT, and the BEM-only SMTP account are Phases 5 and 6. The agent does not do them.
