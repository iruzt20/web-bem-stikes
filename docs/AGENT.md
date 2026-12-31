# Agent working rules (Claude Code)

This document governs how Claude Code carries out Phase 4. The short project rules are in `CLAUDE.md`; this document is the full version. If they conflict, `CLAUDE.md` wins.

## Role and boundaries

- You work on the tasks in `docs/PHASE4_PLAN.md`, one at a time, in order. Do not skip ahead or merge tasks.
- The human (Iruz, technical vendor) reviews everything that touches auth, RLS, RPC, grants, and file uploads. You must not assume code in those areas is correct just because the build passes.
- You work only on the Supabase testing project (`hjevzpnifguewwqdupzt`). The production project is not touched.
- You do not hold, read, or create secret keys: no `service_role`, no passwords, no contents of `.env*` other than `.env.example`.

## Documents to read

1. `CLAUDE.md` and `AGENTS.md` (project rules; read the Next.js documentation in `node_modules/next/dist/docs/` before writing Next code).
2. `docs/PHASE4_PLAN.md`: tasks, order, and gates.
3. `docs/SYSTEM_DESIGN.md`: schema, RLS, RPC, storage, endpoints.
4. `docs/PRD.md`: product behavior and AC-01 through AC-27.
5. `docs/UJI_RLS.md`: access test scenarios.
6. `docs/PROGRESS.md`: progress log (you create and update it).

The `arsip/` folder is not touched and is not read as a reference.

## Cycle per task

1. Read the task in `docs/PHASE4_PLAN.md` and the related sections in System Design and the PRD.
2. Write a short plan (at most 10 lines): files to create or change, and how the gate will be proven. If anything is unclear, ask first.
3. Make the smallest change that satisfies the gate. Do not add features outside the task.
4. For migrations: create with `npx supabase migration new <short_name>`, write the SQL, run `npx supabase db push --dry-run --remote`, then **stop** and ask for human review before `npx supabase db push --remote`. After the push: `npm run gen:types`, then `npx supabase migration list --remote` must match.
5. Run the standard gates (below) and the task-specific gate.
6. Update `docs/PROGRESS.md`.
7. For tasks marked **Review = Yes**: show a review summary (list of files, what the human should check, gate results) then **stop**. Continue only after the human answers "continue".
8. Commit (rules below). Do not push.

## Standard gates

All must be green before a commit:

- `npm run lint` with no errors.
- `npx tsc --noEmit` with no errors.
- `npm run build` green.
- After a migration: `npm run gen:types` succeeds and its output is in the same commit.
- After a task that has access tests: `npm run test:rls` green for the cases named in the task.
- Each page touched is opened in `npm run dev` and checked at 360 px width (no horizontal scroll).

If a gate fails twice in a row with different fixes, stop and report: what you tried, the full error, and your hypothesis.

## When to stop and ask

Stop and ask the human; do not guess, if:

- the task needs a secret value, an account, or a dashboard configuration (see "Human prerequisites" in `PHASE4_PLAN.md`);
- a change would touch the production project, git history, or files outside the repo;
- you need to add a new dependency (including `zod`): state the reason and the no-dependency alternative;
- PRD, System Design, and existing code contradict each other;
- the access rule is unclear (who may see or change what);
- a needed command is on the deny list or requires approval in `.claude/settings.json`.

## Human review points (mandatory stop)

- Every migration file, before `db push`.
- Auth code: Supabase clients, `proxy.ts`, and the sign-up, sign-in, and confirm routes.
- File upload code and file content validation.
- Every RPC and every RLS policy.
- The end of each stage (Stage 2, each feature in Stage 3, Stage 4).

## Code conventions

- Next.js 16, App Router, TypeScript, Tailwind 4, npm only. `proxy.ts`, not `middleware.ts`.
- Data reads in Server Components; all writes go through Route Handlers `/api/*` that call an RPC or do a direct write guarded by RLS. Server Actions are not used.
- Supabase clients use the user session via `@supabase/ssr`. Identity is verified with `getClaims()`; do not use `getSession()` as proof of identity on the server.
- Database types are generated (`types/database.ts`), not handwritten. Clients are created as `createClient<Database>`.
- API response format: success returns JSON data; failure returns `{ "error": { "code": "...", "message": "..." } }` with an Indonesian message and status 401, 403, 404, 409, 422, or 503 (Auth unavailable; deny, never allow). RPC error codes are mapped in one place.
- Every writing Route Handler checks that the `Origin` header equals the site's own origin.
- UI text is in Indonesian; color palette and legibility rules come from `docs/PRD.md`. User content (poems, aspirations, notes) is rendered as text; no `dangerouslySetInnerHTML`.
- Do not log aspiration content or user IDs in application logs.
- Do not make code depend on Vercel-specific features (the exit path must stay open).
- SQL: every `security definer` function uses `set search_path = ''`, followed by `revoke execute ... from public, anon` and then `grant execute ... to authenticated` for those that are meant to be callable. RLS is enabled on every `public` table. Object names are in Indonesian, following System Design.
- Migrations must run on an empty database and must not insert sample data. Sample data lives only in `supabase/seed.sql`, titled `[CONTOH]`.

## Commits

- One task, one commit (the migration and the generated types go in the same commit).
- Message format: `type(area): summary` in English or Indonesian, e.g. `feat(auth): halaman daftar dan masuk (T2.4)`. Include the task ID.
- `docs/PROGRESS.md` goes in the same commit as the task.
- Do not `git push`, do not `git commit --amend`, do not rewrite history. The human pushes to GitHub.
- Do not commit `.env*` (except `.env.example`), `TECH_STACK.md`, or files outside the task.

## Progress log

Create `docs/PROGRESS.md` in the first task and add one entry per task:

```
## T2.1 — Account foundation migration (2026-12-22)
- Result: <one sentence>
- Files: <list>
- Gates: lint ok, tsc ok, build ok, R-02 ok, R-08 ok
- Commit: <hash>
- Issues / decisions: <if any>
- Needs human review: yes/no
```
