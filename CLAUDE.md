@AGENTS.md

# Project rules: Web BEM KM STIKes Dharma Husada

References: PRD v1.0 and the System Design document (Phase 3). `TECH_STACK.md` is only a draft, not a reference.

## Environment and secrets
- npm only. Do not create `pnpm-lock.yaml` or `yarn.lock`.
- Code connects only to the Supabase **testing** project. The production project is not touched before stage 6.
- Do not commit `.env*`. Do not write passwords or keys in code, comments, or documents. This repo is public.
- Do not use `service_role` or secret keys in client code. `NEXT_PUBLIC_*` variables are only for public values.

## Security and data
- Authorization lives in the database: RLS is enabled on every `public` table, flow operations go through RPC. Do not rely only on checks in the UI.
- Roles are stored in `profiles` (4 roles: mahasiswa, pengurus_ormawa, pengurus_bem, super_admin), not in `user_metadata`.
- `aspirations` and `aspiration_senders` are separate. Staff (including super_admin) have no read policy on `aspiration_senders`. Do not log aspiration content or senders.
- Buckets `karya` and `konsultasi` are private; access through signed URLs.
- Calendar: `event_start` (required) and `event_end` (optional), `timestamptz`, displayed in WIB. Do not use `toISOString().slice(0,10)`.
- The schema changes only through files in `supabase/migrations/`. Old tables in `web_bem_stikes` are not changed or deleted.

## How to work
- The `arsip/` folder is not touched and is excluded from lint and tsc. The gallery, documents, and structure pages are hidden.
- Auth, RLS, and file upload code must be reviewed by a human before commit.
- One step, one commit. Do not commit or push unless asked.
- Browser test scripts may confirm a delete only after checking that the event title shown in the dialog title starts with "[UJI]". Record the `id` and `updated_at` of every `[CONTOH]` row before each run and compare them afterwards.
- UI text is in Indonesian, using the existing blue palette.
- Supabase CLI commands against a remote database must use --remote (the CLI defaults to local Docker); do not run them against the production project before stage 6.

## Phase 4 working documents (added in 3.9)
- Agent working rules: read `docs/AGENT.md` before doing anything.
- Task plan and gates: `docs/PHASE4_PLAN.md`; do one task per session, log it in `docs/PROGRESS.md`.
- Source of truth: `docs/PRD.md` and `docs/SYSTEM_DESIGN.md`; RLS testing: `docs/UJI_RLS.md`.

## Design rules
- Before UI work, read `PRODUCT.md`, `DESIGN.md`, `docs/design/DESIGN_DECISIONS.md`, and `docs/design/DESIGN_REVIEW.md`. Do not repeat their content here.
- Order of authority: see "Order of authority" in `docs/design/DESIGN_DECISIONS.md`. Report a conflict; do not resolve it silently.
- No UI code before the user approves the page specification ("Page specification" in `docs/design/DESIGN_DECISIONS.md`).
- A design task must not change auth, RLS, API routes, or the schema. If it needs to, stop and report.
- Ask before adding a dependency, including a tool downloaded through `npx`.

## Conversation language
- Reply to the human in fluent Indonesian. Keep code, comments, and documents in English, and keep UI text in Indonesian.
