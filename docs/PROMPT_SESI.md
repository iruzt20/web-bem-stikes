# Opening prompts for Claude Code sessions

Paste one of the texts below at the start of a Claude Code session (run from the repo folder, branch `migrasi-b`). Each session handles one stage or one feature, then stops.

## First session: Stage 2

```
Read CLAUDE.md, then docs/AGENT.md, docs/PHASE4_PLAN.md, docs/SYSTEM_DESIGN.md, docs/PRD.md, and docs/UJI_RLS.md. Summarize in 10 lines what you will do and what you need from me, without changing anything.

After I answer, do Stage 2 (T2.1 through T2.7) following docs/AGENT.md. I will ask for a commit for each task whose gates are green, using the commit message format in docs/AGENT.md. Do not push. Stop at every task marked Review = Yes and wait for "continue". Stop before db push and wait for my approval. Do not read or create any .env* file other than .env.example.
```

## Feature session (Stage 3)

Replace the parts in brackets.

```
Continue Phase 4. Read docs/PROGRESS.md to see the last position, then read the relevant sections of docs/PHASE4_PLAN.md, docs/SYSTEM_DESIGN.md, docs/PRD.md, and docs/UJI_RLS.md.

Do only [3.2 Karya], starting from [T3.2.1]. Commit, stop, and review rules are the same as in docs/AGENT.md. I have prepared [P2, P3]. Do not work on any other feature.
```

## Cleanup session (Stage 4)

```
Continue Phase 4 from T4.1. Read docs/PROGRESS.md and docs/PHASE4_PLAN.md. Do Stage 4 (remove the old paths) following docs/AGENT.md; stop at every task marked Review = Yes. After T4.3, create a status table for AC-01 through AC-27 in docs/PROGRESS.md.
```

## When the agent is stuck or drifting

```
Stop. Do not change anything else. Write: (1) the task you are working on, (2) what you have changed (git status and git diff --stat), (3) your error or doubt, (4) two options for the next step with their risks.
```

## What I must do as the human

- Prepare prerequisites P1 through P7 in `docs/PHASE4_PLAN.md` before the tasks that need them.
- Read the review summary at every stop point; check SQL, grants, policies, and auth and upload code in particular.
- Push to GitHub myself (`git push`) when I want to see the Preview on Vercel.
- Never paste keys or passwords into a Claude Code session.
