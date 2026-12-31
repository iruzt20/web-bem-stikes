# Design Decisions

Records what was decided and why. Visual values live in `/DESIGN.md`; product facts live in `/PRODUCT.md`. Do not repeat them here.

This file replaces the draft `impeccable_bem_web_app_decisions.md` (2026-12-26).

## Order of authority

When sources conflict, the higher one wins:

1. PRD (`docs/PRD.md`), access tests (`docs/UJI_RLS.md`), security, and privacy. PRD changes go through the product owner (Wakil Ketua BEM).
2. The user's latest explicit approval.
3. Project workflow and system design (`CLAUDE.md`, `docs/AGENT.md`, `docs/PHASE4_PLAN.md`, `docs/SYSTEM_DESIGN.md`).
4. Design documentation (`DESIGN.md`, this file, `DESIGN_REVIEW.md`).
5. Impeccable recommendations.

AGENT reports a conflict instead of resolving it silently.

## Approval rules

- AGENT may explore and propose. Approval to explore is not approval to implement.
- Flow per page: specification, user approval, implementation, review gate, user acceptance.
- An accepted page is a baseline until the milestone ends. Fixing a defect against the approved specification is allowed; changing layout, type, color, or composition needs new approval.
- If a design conflicts with a technical limit: state the conflict, give options with their effect on UX, performance, accessibility, and maintenance, then wait.
- A new visual reference needs a reason and approval, and is recorded in this file.
- An approved change updates the documentation in the same task.

## Page specification

Before UI code, AGENT provides: layout and hierarchy at 360px and 1280px, components reused or added, all states, interaction and motion, and acceptance criteria. Keep it to about one page.

## Decision log

D01 to D15 approved by the user on 2026-12-26. D16 to D18, and the revisions of D04, D06, D14, and D15, approved on 2026-12-29. D19, D20, D21, and the move of the pilot (D15) approved on 2026-12-31. D22 approved by the product owner (Wakil Ketua BEM) on 2026-12-31.

| ID | Decision | Reason |
|---|---|---|
| D01 | Impeccable is the only design skill | One source of visual direction |
| D02 | `PRODUCT.md` and `DESIGN.md` stay in the root; supporting files in `docs/design/` | Impeccable did not find `docs/design/DESIGN.md` in a test |
| D03 | Three design documents instead of nine: `DESIGN.md`, `DESIGN_DECISIONS.md`, `DESIGN_REVIEW.md` | Less overlap and lower token use |
| D04 | New look on all active pages, new landing page; flows and routes follow `docs/SYSTEM_DESIGN.md` | Fits approach B (reuse existing UI) |
| D05 | Institutional and minimalist, with Vercel as benchmark, not a template | Credible but approachable |
| D06 | Official blue palette; green is a status color only. The PRD allows neutral green on the landing page; we choose not to use it | Keeps the BEM identity clear |
| D07 | Light theme only; dark mode deferred until after the MVP | Avoids doubling visual testing |
| D08 | Manrope as the only typeface | Contemporary sans; Inter and Geist are flagged as overused by the Impeccable detector |
| D09 | Modern editorial hero on the landing page only | Working pages put the task first |
| D10 | CSS motion first; Motion needs approval; GSAP and Lenis deferred | Mobile performance and fewer dependencies |
| D11 | Public and student pages mobile-first; dashboard desktop-first | Matches the expected device for each audience |
| D12 | Reuse components; add Shadcn/UI only when needed; no folder restructuring | Limits scope |
| D13 | The review gate is strict but applies per UI page; backend work is not blocked | Keeps Phase 4 moving |
| D14 | Impeccable 4.13.22 is installed locally and ignored by git; automatic hook and telemetry are off. Install: `npx impeccable install --providers=claude --scope=project --no-hooks` | The hook runs on every edit; telemetry is not needed |
| D15 | The pilot is `/kegiatan`, done inside T3.1.2 | It is rebuilt first in Stage 3, is public, and already has data and states |
| D16 | Consultation labels: Diajukan, Direview, Disetujui, Ditolak (with "Perlu perbaikan" and the remaining resubmissions); styles in `DESIGN.md` | No Indonesian labels were defined |
| D17 | Every Stage 3 task with UI includes the page specification and review gate. The landing page redesign is part of T3.5.1 | Design work needs a place in the task plan |
| D18 | Neutrals come from the PRD navy and slate range; `canvas` and `border` are supporting tints that the PRD does not specify | Control borders must reach 3:1 on `canvas` |
| D19 | T3.1.1 uses a limited review gate (G2, G3, G4, G7, G9); the full gate applies in T3.1.2 | `/kegiatan` is rebuilt in T3.1.2 |
| D20 | **Superseded by D22.** `/kegiatan` is an agenda list per month, not a month grid; page specifications in `docs/design/specs/kegiatan.md` | The PRD asks for a list view and defers the monthly grid |
| D21 | Header and footer are rebuilt with the pilot (T3.1.2c); their specification is approved in T3.1.2b; the logo stays a placeholder | A new page inside the old frame would look mixed |
| D22 | `/kegiatan` shows a month grid together with the agenda list: grid beside the list from 1024px, above it below that. Specification in `docs/design/specs/kegiatan.md` | The product owner asked for the grid; the PRD now has it in the MVP (change 14) |

## Superseded

| Draft decision | Replaced by |
|---|---|
| Green as secondary brand color; HEX values open | D06 |
| Dark mode as an alternative theme | D07 |
| Geist, Inter, Manrope as candidates | D08 |
| GSAP, Motion, and Lenis planned together | D10 |
| Desktop-first for the whole product | D11 |
| Nine documents in `docs/design/`, including `DESIGN.md` | D02, D03 |
| No next phase may start before the design passes | D13 |
| Hierarchy of design decisions left open | Order of authority |
| D20: agenda list only, no month grid | D22 |

## Open

| Item | Needed by |
|---|---|
| Final approval of neutral and status colors, type scale, and spacing | Pilot page approval |
| Landing page content and available photography | Landing page specification |
| Official logo file (SVG preferred) and usage rules | Landing page specification |
