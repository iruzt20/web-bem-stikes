# System Design (working version for development)

Derived from "System Design v0.1 — BEM Web Application" as of 21 Dec 2026, adjusted to the latest decisions. The words "I" and "you" in this document come from the conversation between the vendor and the project owner (Iruz); read them as "the vendor" and "the human". If there is a conflict: the **Changes since v0.1** table below prevails over other content, and `docs/PRD.md` prevails over this document for product behavior.

## Current database state (testing project)

Result of migrations `0001` (baseline of active pages) and `0002` (grant of `is_admin` to `anon`). This schema is **still in the old form** and must be changed by new migrations according to the design below.

| Object | Current state | What must happen |
| --- | --- | --- |
| `profiles` | columns `id`, `display_name`, `role` (check `student` or `admin`), `created_at`; 0 rows | four-value role, `email`, `nama_lengkap`, `ormawa_id`, `updated_at`, profile-creating trigger (stage 2) |
| `calendar_events` | `id` text, `event_date` date, `event_time` text, `title`, `category`, `description`, `created_by`; 4 `[CONTOH]` rows | `id` uuid, `event_start` and `event_end` timestamptz, location, organizer (stage 3, calendar) |
| `works` | `title`, `author_name`, `author_email`, `category`, `file_path`, status `pending` `approved` `rejected`, `admin_note`; 2 `[CONTOH]` rows; insert open to anon | new structure without plain-text personal data, login required, new bucket (stage 3, works) |
| `aspirations` | `author_name`, `anonymous`, `category`, `target_unit`, `message`, status `pending` `approved` `rejected`; 2 `[CONTOH]` rows; insert open | split into `aspirations` and `aspiration_senders` (stage 3, aspirations) |
| Bucket | `works-files` private, 5 MB, upload open to anon | private buckets `karya` and `konsultasi`; `works-files` released in stage 4 |
| Function | `is_admin()` (role `admin`), executable by `anon` and `authenticated` | temporary wrapper (`pengurus_bem` or `super_admin`), removed in stage 4 |
| Not yet existing | `ormawa`, `categories`, `signup_email_domains`, `consultations`, `consultation_events`, all RPCs | created step by step in Phase 4 |

The data in the testing project is only `[CONTOH]` and may be rebuilt. The tables `works`, `aspirations`, and `calendar_events` in **production** are kept until stage 6 (moved to schema `arsip_lama`), so migrations must run both on an empty database and on one still containing the old schema.

## Changes since v0.1

| No | Topic | Provision in force |
| --- | --- | --- |
| 1 | Domain table name | `signup_email_domains` (not `allowed_email_domains`); `events` in this document is the same as `calendar_events` in code |
| 2 | Env variables | `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`; no other keys on the client |
| 3 | File upload | Through a Route Handler, max. 3 MB; the Vercel Hobby 4.5 MB limit has been verified |
| 4 | Storage | Supabase Storage only; Cloudflare R2 is not used |
| 5 | Email domain | Flexible list in `signup_email_domains` (campus, `utb-univ.ac.id`, `gmail.com`); CAPTCHA required at sign-up |
| 6 | Email | Resend disabled; auth email through Gmail SMTP (500 per day), the Supabase email limit of 30 per hour can be changed in the dashboard |
| 7 | Hosting | Vercel Hobby; Production Branch `main`, work on `migrasi-b` becomes a Preview (requires Vercel login); no Vercel-specific features |
| 8 | Role | `profiles.role` is of type `text` with a check, not an enum |
| 9 | Executor | Phase 4 is done by Claude Code; its working rules are in `docs/AGENT.md`, its order in `docs/PHASE4_PLAN.md` |

## Summary of decisions

Next.js 16 on Vercel serves the UI and API, Supabase stores accounts, data, and files; all access rules are enforced in the database through RLS and atomic functions, not only in the UI.

1. **One write path.** All data changes go through Route Handlers `/api/*` that call database functions (RPC). The client has no direct write rights on the consultation, aspiration, and review-result tables.
2. **No service role key in the application.** All queries use the user session, so RLS always applies and one leaked key does not open all data.
3. **Aspiration anonymity in the data structure.** The sender's identity is in a separate table that has no read policy for BEM Officers or the Super Admin.
4. **Atomic consultation review.** Status and reviewer change through a single conditional `UPDATE` inside a database function, so two simultaneous clicks cannot both succeed.
5. **Files in two private buckets** (`karya`, `konsultasi`), accessed through short-lived signed URLs. Files are never overwritten.
6. **Email domains restricted in the database** through table `signup_email_domains` and the Before User Created hook, so changing which domains may register only requires changing data.
7. **Login session** through `@supabase/ssr` and `proxy.ts` (the new name of `middleware.ts` in Next.js 16).

**Changes from what I stated earlier**

- **File upload through a Route Handler**, not directly from the browser. The 3 MB limit fits within the free hosting's request limit (verified 21 Dec: 4.5 MB per request limit), and the server can check file content before it is stored.
- **A Rejected work is final** (PRD change 17). The owner cannot edit it, only delete it or submit a new work. BEM Officers and the Super Admin may withdraw an Approved work to Rejected with a required reason.
- **Retention counted from submit** risks deleting files of items still in progress; a proposed handling is in the Risks section.

## System architecture

The browser talks only to Next.js, and Next.js talks to Supabase using the user session, so RLS in Postgres applies to every query.

`proxy.ts` refreshes the session on every request except the public calendar and works pages, which do not read it. Server Components read data and create file signed URLs; Route Handlers write data, receive uploads, and check file content before it is stored. The only environment variables used are `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`; both are safe to appear in the browser because actual access is guarded by RLS.

## Technical decisions and alternatives

Each choice below was chosen because it is the simplest and safest for a developer who has never deployed from scratch, with limited time.

| Decision | Chosen | Rejected alternative | Reason |
| --- | --- | --- | --- |
| Data access | Queries with user session + RLS | Queries with service role key on the server | One code mistake does not open all data; there is no master key that can leak |
| Critical actions (review, resubmit, aspiration) | Atomic database functions (RPC) | Several sequential queries from Next.js | Race conditions disappear and rules cannot be bypassed through the API |
| Write mechanism | Route Handler `/api/*` | Server Actions | Can be tested with Postman, matching your habit; slightly more code |
| File upload | Through a Route Handler (max. 3 MB) | Directly from the browser to Storage | The server can check file content; no orphan files if the database fails |
| File buckets | Two private buckets + signed URL | Public bucket for works | Unapproved works must not be reachable by URL |
| Domain restriction | Before User Created hook + domain table | Check only in the form | A form check is easily bypassed by calling the Auth API directly |
| Rate limit | Per-account daily count in a database function | External rate limit service | All submitters are already logged in; no extra account, key, or cost |
| Role | `role` column in `profiles` | Custom claim in the JWT | A role change takes effect immediately without waiting for a new token |

**Consequences to know**

- The Route Handler for uploads consumes Vercel resources and is bound by the request size limit (Hobby limit 4.5 MB; a file of max. 3 MB fits).
- With RLS, a policy mistake directly affects security, so every policy has tests in the testing phase (AC-03, AC-12, AC-20).
- Database functions are harder to debug than TypeScript code; errors are returned with clear codes and logged.

## Data model

Ten application tables, nine of which are drawn; the only relationship deliberately hidden from officers is the one between an aspiration and its sender.

`aspirations` and `aspiration_senders` are separated so BEM officers can read aspiration content without ever having a path to the sender's identity. Table `signup_email_domains` (the list of email domains allowed to register) is not drawn because it stands alone.

## Table schema

All tables use random `uuid` keys (not sequential) and `timestamptz` time; display uses the WIB zone (Asia/Jakarta). Columns `id`, `created_at`, `updated_at` exist in every table unless noted otherwise.

| Table | Important columns | Rules |
| --- | --- | --- |
| `signup_email_domains` | unique `domain`, `aktif` | Contains the domains allowed to register (campus, `utb-univ.ac.id` for testing, `gmail.com`); changed through data rows, without changing code |
| `ormawa` | `nama`, unique `kode`, `aktif` | Contains 13 ormawa and one BEM row (for event organizers) |
| `profiles` | `id` (= `auth.users.id`), `email`, `nama_lengkap`, `role`, `ormawa_id` | `role` is one of mahasiswa, pengurus_ormawa, pengurus_bem, super_admin; `pengurus_ormawa` must have `ormawa_id`; created automatically by a trigger on a new account, initial role mahasiswa |
| `categories` | `jenis` (konsultasi or karya), `nama`, `aktif` | Initial contents: konsultasi = proposal, LPJ, surat; karya = puisi, ilustrasi gambar |
| `events` | `judul`, `deskripsi`, `event_start`, `event_end`, `lokasi`, `penyelenggara_id`, `dibuat_oleh` | `event_end` may be empty; if filled it must not be before `event_start` (check constraint). Both are `timestamptz`, displayed in WIB |
| `works` | `pengunggah_id`, `judul`, `deskripsi`, `category_id`, `kontributor`, `isi_puisi`, `media_path`, `status`, `alasan_penolakan`, `reviewed_by`, `reviewed_at` | `status`: menunggu, disetujui, ditolak; an illustration requires `media_path`, a poem requires `isi_puisi` (max. 5,000 characters); `media_path` on a poem is an optional cover image |
| `aspirations` | `isi`, `status`, `tanggapan`, `ditanggapi_oleh` | `status`: diterima, diproses, selesai, spam, ditolak; no sender column |
| `aspiration_senders` | `aspiration_id` (primary key), `user_id` | No `created_at` so the time cannot be matched with `aspirations` |
| `consultations` | `ormawa_id`, `pengaju_id`, `category_id`, `judul`, `deskripsi`, `status`, `reviewer_id`, `resubmit_count`, `terkunci`, `submitted_at` | `status`: submitted, review, approved, rejected; `resubmit_count` between 0 and 3; `terkunci` becomes true on approved or on rejected with `resubmit_count` = 3; `submitted_at` does not change on resubmit |
| `consultation_events` | `consultation_id`, `jenis`, `aktor_id`, `status_setelah`, `catatan`, `file_path`, `file_nama`, `file_ukuran`, `file_role`, `file_dihapus_at` | Append-only, never changed or deleted by the client; `jenis`: submitted, review_dimulai, approved, rejected, resubmitted, reviewer_dilepas; `file_role`: ormawa or bem; `file_dihapus_at` is filled when the file is cleaned up, the history row stays |

**Indexes:** `consultations (ormawa_id, status)`, `consultations (status, submitted_at)`, `consultation_events (consultation_id, created_at)`, `works (status, created_at)`, `aspirations (status, created_at)`, `aspiration_senders (user_id)`, `events (event_start)`.

**Migrations:** every schema change is written as a sequential SQL file in the repo and run in order; no changes by clicking in the dashboard without the SQL file.

## Authentication and authorization

Login uses Supabase Auth email and password; access rights are determined by the `role` column in `profiles` and enforced by RLS, not merely hidden in menus.

**Account flow**

1. A student registers with a campus email. The Before User Created hook checks the domain against `signup_email_domains` and rejects other domains, including when the Auth API is called directly.
2. Supabase sends a verification email (email confirmation must be on, through external SMTP).
3. A trigger creates the `profiles` row with role mahasiswa.
4. The Super Admin raises the role through the admin page (function `ubah_role`) and fills in the ormawa for Ormawa Officers. The first Super Admin is created by the vendor via SQL.

**Session.** `proxy.ts` calls `getClaims()` to verify and refresh the token on every request except `/kegiatan` and `/kegiatan/[id]`, and waits at most 2 seconds. Server code never uses `getSession()` as proof of identity.

**Helper functions.** `app_role()` and `app_ormawa()` read `profiles` with the owner's rights (`security definer`, `search_path` locked) so policies do not call each other endlessly.

**Access matrix** (S = read, I = insert, U = update, D = delete, RPC = only through a database function, dash = no access)

| Table | Public | Student | Ormawa Officer | BEM Officer | Super Admin |
| --- | --- | --- | --- | --- | --- |
| `events` | S | S | S | S, I, U, D | S, I, U, D |
| `works` | S (disetujui) | S (disetujui + own), I (status menunggu), U own while menunggu, D own while menunggu or ditolak | same as Student | S all; decision through RPC | same as BEM |
| `aspirations` | - | S own; submit through RPC | same as Student | S all, U status and response | same as BEM |
| `aspiration_senders` | - | S own row | S own row | - | - |
| `consultations` | - | - | S own ormawa's; write through RPC | S all; write through RPC | S all; review and decide through RPC (same reviewer rights as BEM); release reviewer through RPC |
| `consultation_events` | - | - | S own ormawa's | S all | S all |
| `profiles` | - | S and U (name) self | same | S all | S all; role through RPC |
| `ormawa` | S | S | S | S | S, I, U |
| `categories` | S | S | S | S | S, I, U |
| `signup_email_domains` | - | - | - | - | - (changed by the vendor via SQL) |

BEM Officers can read `profiles` (name and email) because they need to contact consultation submitters and work uploaders. This does not expose aspiration identities because no column links the two.

**Write security lock:** INSERT, UPDATE, and DELETE rights are revoked from roles `anon` and `authenticated` on tables written through RPC; `works` and `events` are granted rights only on the columns the client may actually change.

## Atomic actions in the database

Eight database functions hold every change that has rules; each checks the caller, status, and file within one transaction, then writes the change and the history row together.

| Function | Caller | Conditions | Effect |
| --- | --- | --- | --- |
| `ajukan_konsultasi` | Ormawa Officer | Active consultation category; file exists in bucket `konsultasi` at the caller's ormawa path; max. 5 submissions per account per 24 hours (proposed) | `consultations` row with status submitted + submitted history |
| `mulai_review` | BEM Officer, Super Admin | `UPDATE ... WHERE status = 'submitted'`; if no row changes, rejected with code `sudah_diambil` | Status review, `reviewer_id` = caller, history review_dimulai |
| `putuskan_konsultasi` | Only that item's reviewer | Status review and `reviewer_id` = caller; Rejected requires a note and a BEM PDF file; Approved may have neither | Approved: `terkunci` true. Rejected: `terkunci` true if `resubmit_count` = 3 |
| `resubmit_konsultasi` | Ormawa Officer of the same ormawa | Status rejected, `terkunci` false, `resubmit_count` < 3; new file exists | `resubmit_count` + 1, status returns to review with the same reviewer, history resubmitted |
| `lepas_reviewer` | Super Admin | Status review | Status submitted, `reviewer_id` empty, `resubmit_count` unchanged, history reviewer_dilepas |
| `kirim_aspirasi` | All logged-in accounts | Content 10 to 2,000 characters; max. 5 aspirations per account per 24 hours (proposed) | `aspirations` and `aspiration_senders` rows created in one transaction |
| `review_karya` | BEM Officer, Super Admin, never on their own work | menunggu to disetujui or ditolak; disetujui to ditolak (withdrawal); ditolak requires a reason; the work was not edited since the reviewer read it | Status, `alasan_penolakan`, `reviewed_by`, `reviewed_at` |
| `ubah_role` | Super Admin | Role pengurus_ormawa requires `ormawa_id`, other roles must not have one; must not demote the last Super Admin | `profiles` row changes |

**File checks inside functions.** Functions that receive a file check that the object really exists in `storage.objects` in the expected bucket and path, so a client cannot register another person's path.

**Error codes.** Functions raise errors with codes (for example `sudah_diambil`, `batas_resubmit`, `terkunci`, `tidak_berwenang`). Route Handlers map them to HTTP status 403, 409, or 422 and an Indonesian message users can read.

**Filled automatically by triggers.** `updated_at` on all tables, `ditanggapi_oleh` when a BEM Officer or the Super Admin changes an aspiration, and the `profiles` row when a new account is created.

## Storage architecture

Two private buckets in Supabase Storage; there is no fixed URL to a file, only signed URLs created by the server per request.

|  | Bucket `karya` | Bucket `konsultasi` |
| --- | --- | --- |
| Contents | Illustration images and poem covers | Ormawa documents and BEM feedback PDFs |
| Accepted types | PNG, JPG | PDF, DOCX (BEM feedback PDF only) |
| Size limit | 2 MB | 3 MB in the bucket; 2 MB for feedback PDFs, checked by the Route Handler |
| Path | `{user_id}/{work_id}/{uuid}.{ext}` | `{ormawa_id}/{consultation_id}/{uuid}.{ext}` |
| Read | Owner, BEM Officer, Super Admin; public only for Approved works | Owning ormawa, BEM Officer, Super Admin |
| Add | The account owning the path | Ormawa Officer at their ormawa's path; feedback files: a BEM Officer or the Super Admin acting as the item's reviewer |
| Change and delete | Never changed; the owner deletes a file only when no work points at it | None; files are never overwritten |
| Signed URL | 1 hour (gallery) | 60 seconds, created per click |

**Upload cap in `karya`.** An account may have at most 10 files in its folder that no work points at (`jumlah_file_karya_lepas()` in the insert policy). The count is not locked, so parallel uploads can pass it by a few. A refusal is an ordinary row-level security error, so the upload endpoint must give it its own message. When the cap is reached, the endpoint removes the caller's unused files older than one hour and retries once.

**Signed URLs are not revoked.** Guests can read the file of an Approved work, so anyone with the anon key can create a signed URL with any lifetime. It keeps working after the work is withdrawn, until it expires or the file is deleted.

**Checks in the Route Handler before a file is stored**

- Size and type match the table above.
- File content matches its type (magic bytes): PNG, JPG, `%PDF-`, and DOCX (ZIP archive with `word/document.xml`). The extension and the type sent by the browser are not trusted on their own.
- The original file name is stored only as display text (sanitized); the name in storage is always a `uuid` + extension from the detected type.
- Dangerous formats such as `.docm` are rejected.
- Images are rebuilt from an allowlist before storage, without re-encoding. JPG keeps the parts needed to decode it, a JFIF header without thumbnail, the ICC profile, the Adobe segment, and the orientation tag; PNG keeps the critical chunks and the color, transparency, and pixel size chunks. EXIF (GPS included), XMP, comments, and data after the end of the image are dropped. A malformed file is refused.

These checks run in the Route Handler only. A direct upload to Storage with the anon key skips them (open issue in `docs/PROGRESS.md`).

**Serving.** DOCX can only be downloaded, never rendered on a page. PDF is rendered in the browser by pdf.js into page images. Approved work images are fetched through a signed URL from a Server Component.

**Public works cache.** `/karya` and `/karya/[id]` read with the anon client only, and cache the rows and the signed URLs on the server for 30 minutes. The 30-minute window is part of the cache key, so a stale entry is never served and a served URL has at least 30 minutes left. Errors, missing works, and empty pages are not cached. `POST /api/karya/[id]/review` clears the cache at once. A change made outside the app (SQL editor, dashboard, a direct RPC call) shows within 30 minutes.

**Mid-way failure.** If a file has been uploaded but the database function fails, the Route Handler tries to delete the file for bucket `karya`. In bucket `konsultasi` the client has no delete right, so an orphan file may remain; it is cleaned manually with a path-matching query during monthly maintenance.

**Retention and quota**

- The 6-month cleanup is manual: delete the object then fill in `file_dihapus_at`; the history row stays.
- Free quota 1 GB; usage is monitored in Settings > Usage, and reviewed again at 70% (Cloudflare R2 is not used).
- The free egress of 5 GB per month can be used up by a gallery of large images. Mitigation: downscale images in the browser before upload (longest side 1,600 px) and load images lazily; thumbnails are deferred to after release.

## Pages and endpoints

Pages read data directly in Server Components, while all changes go through `/api/*` endpoints; endpoints can be tested with Postman using the session cookie from a login.

**Exception for auth.** Sign-up, sign-in, and sign-out call Supabase Auth directly from the browser by design, so the Auth rate limit applies per user (client IP), not per server IP. Email confirmation is the Route Handler `GET /auth/confirm`.

**Pages**

| Path | Content | Access |
| --- | --- | --- |
| `/` | Home: hero, nearest events, latest works | Public |
| `/kegiatan`, `/kegiatan/[id]` | Month grid with agenda list, event detail | Public |
| `/karya`, `/karya/[id]` | Gallery and detail of approved works | Public |
| `/masuk`, `/daftar` | Login and campus email registration | Public |
| `/kebijakan-privasi` | Privacy policy, including anonymity limits and retention | Public |
| `/karya/baru`, `/karya/saya` | Submit a work; status and rejection reason of own works | Login |
| `/aspirasi/baru`, `/aspirasi/saya` | Submit an aspiration; own status and response | Login |
| `/konsultasi`, `/konsultasi/baru`, `/konsultasi/[id]` | List, submission, detail and history | Ormawa Officer, BEM Officer, Super Admin |
| `/bem` | Queue with counters: Submitted consultations, Waiting works, Received aspirations | BEM Officer, Super Admin |
| `/bem/kegiatan` | Manage events | BEM Officer, Super Admin |
| `/bem/karya` | Review works | BEM Officer, Super Admin |
| `/bem/aspirasi` | Handle aspirations | BEM Officer, Super Admin |
| `/admin/pengguna`, `/admin/kategori` | Account roles and ormawa; categories | Super Admin |

The role check in the proxy only redirects the display: guests on `/admin` and `/bem` go to `/masuk`, wrong roles on `/bem` go to the home page, and wrong roles on `/admin` see a "tidak berwenang" message on the page. Pages and Route Handlers share `requireRole()`; real security stays in RLS and database functions.

**Endpoints**

| Method and path | Caller | Mechanism |
| --- | --- | --- |
| `POST /api/kegiatan`, `PATCH` and `DELETE /api/kegiatan/[id]` | BEM Officer, Super Admin | Direct write (RLS) |
| `POST /api/karya` (multipart) | Login | Upload + insert (RLS) |
| `PATCH` (multipart) and `DELETE /api/karya/[id]` | Owner | Direct write (RLS); PATCH only while menunggu, DELETE while menunggu or ditolak |
| `POST /api/karya/[id]/review` | BEM Officer, Super Admin | RPC `review_karya` |
| `POST /api/aspirasi` | Login | RPC `kirim_aspirasi` |
| `PATCH /api/aspirasi/[id]` | BEM Officer, Super Admin | Direct write (RLS): status and response |
| `POST /api/konsultasi` (multipart) | Ormawa Officer | Upload + RPC `ajukan_konsultasi` |
| `POST /api/konsultasi/[id]/review` | BEM Officer, Super Admin | RPC `mulai_review` |
| `POST /api/konsultasi/[id]/keputusan` (multipart when Rejected) | Item reviewer | Upload + RPC `putuskan_konsultasi` |
| `POST /api/konsultasi/[id]/resubmit` (multipart) | Ormawa Officer | Upload + RPC `resubmit_konsultasi` |
| `POST /api/konsultasi/[id]/lepas-reviewer` | Super Admin | RPC `lepas_reviewer` |
| `GET /api/konsultasi/[id]/file/[eventId]` | Authorized party | Check RLS, then redirect to a 60-second signed URL |
| `GET /api/me` | Anyone | Returns the caller's own role (null for guests), used by the menu |
| `PATCH /api/admin/pengguna/[id]` | Super Admin | RPC `ubah_role` |
| `POST` and `PATCH /api/admin/kategori` | Super Admin | Direct write (RLS) |
| `GET /api/health` | Anyone | Reads one public row to keep the Supabase project active |

**Response format.** Success returns JSON data; failure returns `{ "error": { "code": "...", "message": "..." } }` with an Indonesian message and the matching HTTP status (401 not logged in, 403 no right, 404 no such row, 409 status conflict, 422 bad input). A 422 that concerns one input also names it in `error.field`. Database constraint errors are mapped to 422 in one place (`lib/api/responses.ts`); the database text is never returned.

**Auth unavailable (503).** `proxy.ts` and `requireRole` wait at most 2 seconds for Auth, the role read included. When Auth does not answer or answers with a server error, the visitor is not treated as a guest: API routes return 503 `layanan_masuk_bermasalah` without data or writes, and protected pages show "Layanan masuk sedang bermasalah" without redirecting to `/masuk`. Session cookies are left unchanged, and a refresh in progress is not cancelled. A caller of `requireRole` denies unless the status is `ok`. A token that is still valid is verified on the server itself once the signing key is cached, so such a request is served normally. Public calendar and works pages read with an anon client and skip the session check.

**Validation.** Every endpoint validates the body and ignores unknown fields. Validators are hand written (no `zod`; adding a dependency needs approval).

## Security and privacy

Aspiration identity is protected from officers through the data structure, but not from the database owner and infrastructure logs; this limit must be written clearly in the privacy policy.

**Layers protecting aspiration identity**

- The sender exists only in `aspiration_senders`, with no read policy for BEM Officers and the Super Admin.
- That table has no time column and uses random IDs, so it cannot be matched to an aspiration by order or clock.
- The aspiration endpoint does not log content or user IDs in application logs.

**Limits that cannot be removed technically**

- The owner of the Supabase project (the vendor and anyone given dashboard access) can read that table through direct access. The restriction is a policy: who holds dashboard access, and a written commitment not to trace senders.
- Hosting and Supabase record IP addresses and request times in their infrastructure logs, and this cannot be fully turned off.
- Officers can still guess the author from the content or writing style of an aspiration. The privacy policy advises senders not to include personal data in the content.

**Web threats and handling**

| Threat | Handling |
| --- | --- |
| Unauthorized access through the API directly | RLS and database functions; tested with AC-03, AC-12, AC-20 |
| CSRF on cookie endpoints | Route Handlers check that the `Origin` header equals the site's own origin for all writing methods; session cookie `SameSite=Lax` |
| XSS | Poem, aspiration, and note content is shown as text (no `dangerouslySetInnerHTML`); basic CSP header |
| Malicious files | File content check, random names, DOCX download-only, PDF rendered by pdf.js |
| Spam and abuse | Per-account limit per 24 hours in database functions; email verification; Supabase Auth's built-in limits for sign-up and login |
| Secret leakage | No service role key in the app; `.env.local` is in `.gitignore`; `.env.example` has no values; production values only in Vercel settings |
| Clickjacking and sniffing | `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, strict `Referrer-Policy` |

**Operations with two Supabase projects**

- Work is connected only to the testing project (`web_bem_stikes_testing`, ref `hjevzpnifguewwqdupzt`). The production project `web_bem_stikes` is not touched before stage 6. There is no real data until the access tests (AC-03, AC-12, AC-20, AC-24) pass; all schema changes are sequential SQL files in `supabase/migrations/`.
- The free plan includes no automatic backup. Export the database manually (dump) before every migration and weekly after release.
- Creating a second project for testing is still allowed by the free plan (limit of two active projects) and I strongly recommend it; but the decision remains yours.
- Consultation history serves as the audit trail for the consultation flow. Role changes are not yet logged; deferred to after the MVP.

## Schema corrections and mitigations (Phase 3 results)

Approach B was approved (9 Dec 2026). The seven `schema.sql` findings that contradict the PRD are fixed through sequential migrations in project `web_bem_stikes_testing`; the production project `web_bem_stikes` is not touched until stage 6. The work is done in Phase 4, stage by stage with test gates.

### Decisions of 9 Dec

- Approach B: the data and account layer is replaced step by step, the existing UI is reused.
- Resend email for work status is disabled in the MVP (deferral per the PRD).
- Aspirations: a submission form and an "My Aspirations" page; not shown publicly.
- Pages `/galeri`, `/dokumen`, `/struktur` are hidden (see the last section).
- Calendar: time uses `event_start` and `event_end`, both of type datetime (details below).

### Calendar correction: `event_start` and `event_end`

The columns `event_date` (date) and `event_time` (free text) are replaced by two `timestamptz` columns: `event_start` (required) and `event_end` (may be empty). `timestamptz` was chosen because it stores absolute time; a `timestamp` without a zone is prone to shifting. Display is always in WIB (`Asia/Jakarta`). Constraint: `event_end` is empty or not earlier than `event_start`. Extra columns `lokasi` and `penyelenggara_id` as in table `events` above. In code, this table is named `calendar_events`; migrations use that name, so `events` in this document is the same as `calendar_events`.

- **Old data.** Values like `08:00 - Selesai` become an empty `event_end`; `13:30 WIB` becomes an `event_start` at 13:30. The old table contains trial data, so it is rebuilt without conversion.
- **Impact on code.** `lib/calendar-events.ts`, `use-calendar-events.ts`, and `CalendarView.tsx` group events by date from `event_date`. One adapter function derives the date in the Asia/Jakarta zone. Do not use `toISOString().slice(0,10)`: that is the UTC date, so an event at 00:00 to 06:59 WIB would show one day early. An event belongs to every month it touches. The month query selects `event_start < start of next month` and (`event_start >= start of month` or `event_end > start of month`), with WIB boundaries, so an event that ends exactly at midnight on the first day does not belong to that month.
- **Month grid.** `/kegiatan` draws a Monday-first grid from the same month query as the list, so it needs no extra request or endpoint. A day is marked when an event covers it in WIB; an event ending exactly at midnight does not cover that day. A marked day is a native fragment link to its first event in the list, highlighted with `:target`. The router ignores Back to a history entry without its state, so the link copies the current state onto the new entry.
- **Form.** The start time is required, so there are no accidental events at 00:00. Date and time fields are always read as WIB (`+07:00`), whatever the device time zone. An end time without a date is on the start date; an end date without a time is rejected.
- **Endpoints.** `/api/kegiatan` takes ISO 8601 times with an offset. A new event needs an active organizer; an edit may keep the current organizer even when it is inactive. A `PATCH` with one of the two times is checked against the stored one. The organizer rule is applied by the API only; RLS and constraints remain the database's guarantee.
- **Mitigation.** If the adapter is hard on the old UI, provide a read-only view that derives `event_date` with `(event_start at time zone 'Asia/Jakarta')::date`, then remove that view after the UI is moved. If a date shows one day back, check the zone in the adapter.
- **Test gate.** Three cases display correctly on the calendar: an event without `event_end`, an event spanning days, and an event at 00:30 WIB.

### Seven `schema.sql` findings: fixes and mitigations

Every point has a test gate. The next point is not worked on before its gate passes; one commit per step so it can be reverted.

| # | Finding | Done in | Test gate |
| --- | --- | --- | --- |
| 1 | No trigger that creates `profiles` | Stage 2 (accounts) | A new account automatically gets a `mahasiswa` profile; role from sign-up metadata is ignored |
| 2 | `works` and `aspirations` can be filled without login | Stage 3 (Works, Aspirations) | Insert without a token is rejected; the 6th submission within 24 hours is rejected |
| 3 | Public aspirations, sender name in the same table | Stage 3 (Aspirations) | Account B does not see account A's aspirations; a BEM officer gets 0 rows from `aspiration_senders` |
| 4 | Buckets do not match, open upload | Stage 3 (Works, Consultations) | A 3 MB PDF and a 2 MB PNG succeed; `.exe`, `.svg`, WebP and another person's path are rejected |
| 5 | Roles only `student` and `admin` | Stage 2 (accounts) | The 4-role matrix script passes; a student cannot change their own role |
| 6 | `database.ts` has wrong column names | Stages 1 and 4 | `tsc --noEmit` and `npm run build` green |
| 7 | The script inserts sample data | Stage 1 | A migration on an empty project yields tables without rows |

#### 1. No trigger that creates `profiles`

- **Fix.** A trigger `after insert on auth.users` calls `handle_new_user()` (`security definer`, empty `search_path`) which creates a profile with role `mahasiswa`. The role is never read from sign-up metadata, because users can fill it in themselves. Existing accounts are filled with a one-time `insert ... select`. Execute rights on the function are revoked from `public`, `anon`, and `authenticated`.
- **Mitigation.** If the trigger fails, sign-up fails too with the message "Database error saving new user". Steps: (1) read the Postgres log in the dashboard; (2) detach the trigger so sign-up works again; (3) use the fallback function `pastikan_profil()` called after login, which is safe to repeat (`on conflict do nothing`). Keep the function body as small as possible.

#### 2. `works` and `aspirations` can be filled without login

- **Fix.** INSERT rights are revoked from `anon`; old policies are deleted. `aspirations` is written through `kirim_aspirasi` (limit 5 per account per 24 hours). `works` accepts INSERT only from `authenticated` with the owner column `= auth.uid()` and status forced to `menunggu`. The work limit is 5 per account per 24 hours (decided 13 Dec), through a `before insert` trigger.
- **Mitigation.** Postgres gives EXECUTE to `public` by default, so every function must `revoke execute ... from public, anon` then `grant ... to authenticated`. If a legitimate user is rejected (code 42501), check grants and policies. If the limit of 5 per 24 hours is too tight in UAT, change the constant through a new migration. Old code that still writes directly will fail; that is expected and is replaced by new routes in stage 3.

#### 3. Public aspirations with the sender's name in the same table

- **Fix.** `aspirations` (content, status, response; no identity column) is separated from `aspiration_senders` (aspiration, user). Columns `author_name`, `author_email`, and `anonymous` are removed. `aspiration_senders` is readable only by the owner of the row; `aspirations` is readable by BEM Officers, Super Admin, and its sender; there is no public access. The old tables are empty and kept (archived in stage 6); the new tables are created without data migration.
- **Limit that must be stated.** The Supabase project owner and `service_role` can still read both tables. "Hidden identity" applies to application users, not to database administrators; state this on the aspiration page. A `created_at` column in both tables makes matching easy, so `aspiration_senders` is created without a timestamp.
- **Mitigation.** If the "My Aspirations" policy causes recursion, slowness, or empty results, replace it with a function `aspirasi_saya()` (`security definer`) that returns only rows owned by `auth.uid()`. A leak found during testing holds the release of this feature until the policy is fixed and the test is repeated.

#### 4. Buckets do not match and upload is open

- **Fix.** Buckets `karya` and `konsultasi`, both private, with `file_size_limit` and `allowed_mime_types` on each bucket (karya: PNG and JPG, 2 MB; konsultasi: ormawa documents 3 MB, feedback PDF 2 MB). `storage.objects` policy: upload only `authenticated`; read through a signed URL from the server. In `karya` the first path segment is `auth.uid()`. In `konsultasi` the path is `{ormawa_id}/{consultation_id}/{uuid}.{ext}`: an Ormawa Officer uploads only under `app_ormawa()`, and a feedback PDF is uploaded only by the reviewer of that consultation, under that item's path. Buckets `works-files`, `bem-documents`, and `bem-gallery` are not created in the new baseline; in production the old buckets are kept, but the policy opening upload to anon is revoked in stage 6.
- **Upload mitigation.** Vercel Hobby serverless functions limit the request body size (about 4.5 MB; verified against Vercel documentation in stage 3). A 3 MB file still fits. If an upload through the route is truncated or rejected, use a signed upload URL so the browser uploads directly to Supabase without passing through Vercel. If the bucket rejects a file type, check the MIME type sent by the browser.
- **Capacity mitigation.** The free plan provides 1 GB. With 13 ormawa × 40 submissions = 520 submissions per semester, all at 3 MB would use about 1.5 GB; an average of 1 MB about 0.5 GB. Monitor usage monthly; at 70% delete Approved items older than 6 months; Cloudflare R2 is not used in the MVP; if the quota is nearly full, review again with BEM.

#### 5. Roles only `student` and `admin`

- **Fix.** `profiles.role` is of type `text` with a check (`mahasiswa`, `pengurus_ormawa`, `pengurus_bem`, `super_admin`), default `mahasiswa`. An enum type is not used because a newly added enum value cannot be used in the same transaction. `app_role()` reads the role; `is_admin()` is kept temporarily as a wrapper (`pengurus_bem` or `super_admin`) so old policies do not break, then removed in stage 4. A role changes only through `ubah_role` by the Super Admin; one cannot change one's own role or demote the last Super Admin. Two Super Admins are set through the SQL editor.
- **Mitigation.** Old policies using `is_admin()` may be too broad or too narrow; the 4 roles × operations matrix is tested before `is_admin()` is removed. If no Super Admin remains, recover through the dashboard SQL editor with `update profiles set role = 'super_admin' where id = ...` (project owner only). The role is read from the table, not a JWT claim, so a change takes effect immediately; if it is later moved to a JWT claim, a change takes effect only after the token is refreshed.

#### 6. `database.ts` has wrong column names

- **Fix.** The manual type file `type/database.ts` is deleted (including the misspelled `CalenderEvent` and the columns `create_by`/`create_at`). Types are generated with `supabase gen types typescript` from the testing project, through the npm script `gen:types`, re-run on every migration; clients are created as `createClient<Database>`.
- **Mitigation.** The CLI needs a login or `SUPABASE_ACCESS_TOKEN`. If that fails, copy the generated types from the Supabase dashboard into the same file (the menu location is checked when reaching this step). Compile errors after the new types are a list of usages of old columns; they are resolved per feature in stage 3, not all at once. The three hidden pages are excluded from the build so they do not add errors.

#### 7. The script inserts sample data

- **Fix.** All data `insert`s are removed from migrations. Sample data moves to `supabase/seed.sql`, run manually only in the testing project, with titles prefixed `[CONTOH]`. Gallery data is dropped because the gallery page does not use the database (see the next section). The old script used `on conflict do nothing`, so sample data was re-installed on every run; that pattern is not used.
- **Mitigation.** If sample data has already entered `web_bem_stikes`, delete it with `delete ... where judul like '[CONTOH]%'` or by the ids written in the old script; the old tables are archived in stage 6 so they are not carried into the new tables. Stage 6 checklist: `select count(*) ... where judul like '[CONTOH]%'` must be 0.

### Pages `/galeri`, `/dokumen`, `/struktur`: findings from the code

The contents of the three `page.tsx` files have been read. One of my earlier conclusions was wrong: `/galeri` uses neither the `gallery_posts` table nor the `bem-gallery` bucket.

| Page | What the code does | Finding |
| --- | --- | --- |
| `/galeri` | No Supabase. Posts are stored in the browser's `localStorage` (key `bem_galeri_dokumentasi_v1`), photos as base64 (max. 1.5 MB). | The admin email and password are written in the code, so they are sent to every visitor's browser. Posts are visible only in the browser of their creator. |
| `/dokumen` | Reads table `documents` and public bucket `bem-documents`; admin through `useAdminSession`; upload and delete directly from the browser. | The 10 MB limit exists only on the client side; any file type is accepted and served publicly from BEM's domain. Deletes the row first, then the file, so it can leave an orphan file. |
| `/struktur` | The names and study programs of 11 officers (core leadership, ministry coordinators) are written in the code; department members come from `organization_people`; adding members goes through `useAdminSession`. | Changing cabinets means changing code and redeploying. Officers' personal data is in the repo. |

**Why deleting the links is not enough.**

- `/dokumen` and `/struktur` import `@/src/hooks/use-admin-session`, which is replaced in stage 2 and deleted in stage 4. If the files stay in `app/`, the build fails.
- `/galeri` can still be opened through a direct URL, and its admin password is in the JavaScript bundle.

**How to hide them (stage 1).**

1. `git mv` the three files from `app/` to `arsip/halaman-disembunyikan/`; git history is preserved.
2. Add that folder to `exclude` in `tsconfig.json` and to lint ignores, so it is not compiled.
3. Remove the menu links in `components/site-chrome.tsx` (the menu contents are checked in Step 3.1).
4. As a result, the three URLs return 404.

**Mitigation.**

- Do not use the gallery password on any account; if the repo is public or that password is used elsewhere, treat it as leaked and change it.
- If the build shows import errors from the moved files, those errors point to other files that use them; fix them there.
- If BEM asks for the pages to be activated again, each page is rebuilt as its own feature after the MVP: the gallery needs a table and bucket, documents need a bucket with file type limits, structure needs leadership data in a table. Permission to show officers' names and study programs is confirmed with BEM first.
- Tables `documents`, `organization_people`, and `gallery_posts` are not created in the testing baseline; in production they are kept along with the other old tables.

### Decisions of 13 Dec: work limit, old tables, public repo

- Work upload limit: 5 per account per 24 hours, the same as aspirations and consultations.
- Old tables in `web_bem_stikes` are kept, not deleted.
- The GitHub repo is public. Whether the gallery admin password is the same as another account's password has not been checked.

**Handling old tables in production (stage 6 plan).** The old tables contain only trial data, but are still kept. The plan:

1. Create schema `arsip_lama` and move the old tables there with `ALTER TABLE ... SET SCHEMA`. The data remains, but is not exposed through the API because only schema `public` is exposed by default.
2. `profiles` is migrated in place so existing accounts keep their profiles; the old role `admin` is mapped to `super_admin` only for the two accounts you designate.
3. The old buckets remain, but the `storage.objects` policy that opens upload to `anon` is revoked.
4. New tables are created in `public` through sequential migrations.

This upgrade path is tested first: run the old `schema.sql` in `web_bem_stikes_testing`, then the new migration chain. **Mitigation:** if moving the schema fails because of dependencies (views, functions, foreign keys), replace it with `ALTER TABLE ... RENAME` to names prefixed `lama_`; if the API still shows the old tables, revoke `anon` and `authenticated` rights on those tables.

**Public repo.** All code and git history can be read by anyone. `.env` was proven never to have been tracked, but the gallery admin email and password are written in code and remain in git history even if the file is moved to the archive. The steps:

1. You check whether that password is the same as another account's password, and whether the account `admin@bemdhb.test` exists in Supabase Auth (`web_bem_stikes` and testing). If it does, change its password or delete the account.
2. I scan git history for secrets (JWT strings starting with `eyJ`, `service_role`, Resend keys starting with `re_`).
3. Enable secret scanning and push protection on GitHub (available for public repos).

**Mitigation:** if there is a secret in history, revoke it and create a new key first; cleaning history with `git filter-repo` is only supplementary, because other copies may already exist. The anon key is public by design and safe if RLS is correct; the service role key must never enter the repo.

## Old code being replaced

### Old authentication flow

- Only admins log in: email and password through `signInWithPassword`, with the form on pages `/karya` and `/aspirasi`. There is no student registration; submitting works and aspirations is done by visitors without login (`anon`).
- The hook `useAdminSession` reads the session through `getSession()` on the client, then reads `profiles.role`; `isAdmin` is true when `role = 'admin'`. This check only determines the display.
- Moderation of works and aspirations goes through `POST /api/admin/moderate`. The client sends an `accessToken` in the `Authorization` header; the server calls `verifyAdminAuthorization` then writes using the `service_role` client.
- The same route reads the work's `author_email` with `service_role` and sends a status email through Resend if `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are filled in. Email is disabled in the MVP, so the route only returns a warning.
- Old aspirations store `author_name` and the `anonymous` flag in the same table as the content; this is replaced by the separation of `aspirations` and `aspiration_senders`.

Result of reading `lib/supabase/server.ts` and `lib/supabase/client.ts`: `verifyAdminAuthorization` verifies the token through `auth.getUser(token)` (checked by the Supabase server), then reads `profiles.role` with the `service_role` client; this file is marked `server-only`, so the key does not enter the client bundle. The browser client uses `createClient` from `@supabase/supabase-js` with the session in browser storage, not cookies; the `@supabase/ssr` package is installed but not yet used. The new design moves the session to `@supabase/ssr` cookies with `getClaims()`.

| Old part | Replacement in the new design | Stage (B) |
| --- | --- | --- |
| `profiles.role` = `student` or `admin`, `is_admin()` | Four roles in `profiles`, helper functions per role | Stage 2 |
| Token in header, `getSession()` on the client | `@supabase/ssr` cookie session, `getClaims()` on the server, `proxy.ts` | Stage 2 |
| `/api/admin/moderate` with `service_role` | RPC `review_karya` and aspiration handling without `service_role` in routes | Stages 3 and 4 |
| Submit without login, `author_email` stored as plain text | Submit with login, limit 5 per 24 hours | Stages 3 and 4 |

### New finding from test 3.5

The policies on `works`, `aspirations`, and `storage.objects` apply to `anon` but call `is_admin()`, which was executable only by `authenticated`. In the testing project, anon queries were rejected (`42501`) and the page showed empty with no message. Migration `0002` gives `EXECUTE` to `anon`; the function only returns a boolean and `false` for anon. Supabase CLI 3.7 commands target local by default, so every command to a remote database uses `--remote`.

## Technical verification results 3.6 (21 Dec 2026)

Three of the four items were answered from official pages; the SMTP item awaits one email test from you. Two findings changed the plan: the email limit of 30 per hour and the limit of 30 requests per IP per 5 minutes.

| Item | Result | Impact | Source |
| --- | --- | --- | --- |
| Vercel request body limit | 4.5 MB per request to a function (Hobby); 20 MiB only Pro and Enterprise (beta, needs 4 GB memory). Responses are also 4.5 MB unless streamed. Hobby functions: max duration 300 s, default region `iad1`. | Files above about 4 MB through a function will fail (413). Because works are limited to 2 MB (decision of 22 Dec) and consultation documents to 3 MB, uploads stay through the Route Handler; a signed upload URL is needed only if the limit is raised. The figure "karya 5 MB" in the 3.6 note refers to the old bucket `works-files` and does not apply. | [Vercel Functions Limits](https://vercel.com/docs/functions/limitations) |
| Hobby terms | Quote: “You shall only use the Services under a Hobby plan for your personal or non-commercial use.” The term “commercial” is not defined. Exceeding quotas can cause a Hobby team to be paused (usually 30 days). | Use by a non-profit student organization is probably reasonable, but it is built by a vendor and public: needs a product owner decision, without written certainty from Vercel. | [Vercel Terms](https://vercel.com/terms), [Fair Use](https://vercel.com/docs/limits/fair-use-guidelines) |
| Before User Created hook | The “Available on Plan” table lists this hook for Free and Pro. It can be a Postgres function or HTTP; rejection uses an `error` object with a 4xx `http_code` and a message. | Restricting campus email domains can be done on the free plan. | [Auth Hooks](https://supabase.com/docs/guides/auth/auth-hooks), [Before User Created](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) |
| Supabase built-in SMTP | Only to addresses of project team members, 2 messages per hour, “not meant for production use”. With custom SMTP from the dashboard: to all addresses, 30 messages per hour (changeable). | Student registration must use custom SMTP; 30 per hour limits simultaneous sign-ups. | [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp) |
| Resend free | 100 emails per day and 3,000 per month; maximum 3 verified domains. The requirement of an own domain to send to arbitrary addresses is not stated on the limits page. | 100 per day limits sign-ups to 100 accounts per day. | [Resend limits](https://resend.com/docs/knowledge-base/resend-sending-limits) |
| Auth limit per IP | Default 30 requests per 5 minutes per IP for signup, recover, resend, magiclink, otp, user. | Many students from one campus network can hit the same limit. | [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) |
| Free project pausing | Paused if database activity is low for 7 days; a warning email about a week before. Activity: a few requests per day from the app or opening the dashboard. Can be restored for up to 1 year. Officially the term keep-alive is not used. | A scheduled pinger that reads a table every day is enough; there is no official guarantee. | [Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing) |

Still unanswered: whether email from `@utb-univ.ac.id` actually reaches the inbox through custom SMTP (can only be tested with a real mailbox), and whether Resend requires an own domain.

## Decisions of 21 Dec: hosting and email domain

- Hosting: Vercel Hobby is accepted. Future migration alternatives: Cloudflare Pages with Workers, and Netlify. Code must not depend on Vercel-specific features so the exit path stays open.
- The auth email domain is flexible. The list of domains allowed to register is stored as data in `signup_email_domains` and includes the campus domain, `@utb-univ.ac.id` (testing), and `@gmail.com` for new students who do not yet have a campus email. An email domain no longer proves campus membership; officer roles are still assigned manually by the Super Admin.
- Sender email domain: none yet (assumed not to exist). Verification email delivery test: lands in the spam folder.
- Impact: an `@gmail.com` account can be created by anyone, so email confirmation, the limit of 5 submissions per 24 hours, and CAPTCHA at sign-up (available in Supabase) become the main mitigations against abuse.
