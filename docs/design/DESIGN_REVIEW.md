# Design Review

Applies to each UI page. Every item must pass; one failure means the page is not accepted. AGENT reports evidence, and the user makes the final decision.

## Steps

1. Compare the page with its approved specification.
2. Run one `/impeccable critique` on the page. The score is an indicator, not a pass mark.
3. Propose fixes, wait for approval, and apply them in one round.
4. Run `/impeccable polish`, then the gate below.
5. Record the result. More rounds only if a gate item fails.

Run `/impeccable audit` once across all pages before UAT.

## Gate

| # | Requirement | Evidence |
|---|---|---|
| G1 | Text contrast is at least 4.5:1; large text and control borders at least 3:1 | Detector on the running page and token values |
| G2 | No page-level horizontal scroll at 360, 768, and 1280px | Screenshot at each width |
| G3 | Every action works by keyboard with visible focus | Tab through the page |
| G4 | Loading, empty, error, and success states exist where data or input is involved | Screenshot of each state |
| G5 | `prefers-reduced-motion` removes movement and hides no content | Check with the setting on |
| G6 | Every detector finding is fixed or has a written reason | Detector output |
| G7 | Flow, permissions, API, and schema are unchanged | Diff review |
| G8 | Colors, type, and spacing use `DESIGN.md` tokens | Diff review |
| G9 | Type check and tests pass; lint has no errors and no new warnings compared with the baseline (4 warnings in `.github/modernize/`) | Command output |

Detector on the running page, through the installed launcher (not `npx`; on Windows outside Git Bash use `impeccable.cmd`):

```bash
.claude/skills/impeccable/scripts/impeccable detect http://localhost:3000/kegiatan
```

Scanning source files alone is not enough: contrast and layout rules need the rendered page.

## Results

| Date | Page | Critique score | Failed items | Exceptions and reason | User decision |
|---|---|---|---|---|---|
| 2026-12-31 | `/kegiatan` (T3.1.1, limited gate D19) | Not run (D19) | None of G2, G3, G4, G7, G9 | G7: accepted exception, because the schema change, the RLS change, and the removed management controls are the approved scope of T3.1.1; auth and API files are unchanged | Accepted |
| 2026-12-31 | `/konsultasi` (security fix, limited gate G2, G3, G7, G9) | Not run | None | G4 does not apply: no data or input. G7: removing the mock screen is the approved scope; auth, RLS, API, and schema are unchanged | Accepted |
| 2026-12-31 | `/kegiatan`, `/kegiatan/[id]`, header and footer (T3.1.2c) | 29/40; one fix round, then polish | None of G1-G9 | G6: detector clean on five URLs at 1280px and three at 390px; `measure align` reports the brand text against the page title (the text follows the 36px logo, which is aligned) | Accepted |
| 2026-12-31 | `/kegiatan` month grid with agenda list (T3.1.2c-grid) | 30/40, one pass; one polish fix (day number centred), then one approved round (selected days, sticky grid, proportional numerals, forced colors) | None of G1-G9 | G6: detector clean on five states at 1280, 1024, 390, and 360px, and again after the second round on October 2026 and January 2027, with and without a chosen day; `measure align` reports only the known brand-text item. G7: API, RLS, schema, auth, and dependencies unchanged | Accepted |
| 2026-12-31 | `/bem/kegiatan` and the "Kelola Kegiatan" menu item (T3.1.2d) | About 30/40, one pass, not an independent review; fixes inside the specification only, then polish | None of G1-G9; accepted with changes, then G2, G3, G4, and G9 repeated | G3: the focus ring of the native date and time picker buttons is the browser's own and cannot be restyled; it is visible. G6: detector clean on list, edit, errors, and dialog at 360, 768, 1024, and 1280px; its hover layout check stops after about the first 16 controls (time budget); `measure align` not measured (it runs signed out). G7: API, RLS, schema, auth logic, and dependencies unchanged; one menu item added in `lib/auth/roles.ts` | Accepted |
| 2027-01-01 | `/karya` (temporary notice, T3.2.1, limited gate G2, G7, G9) | Not run | None | Same layout and classes as the `/konsultasi` notice. G2: no horizontal scroll at 360, 768, and 1280px. G3 not tabbed through; the page has one native link. G4 does not apply: no data or input. G7: removing the old list, form, and admin panel is the approved scope | Superseded by the accepted `/karya` row below (2 Jan 2027) |
| 2027-01-02 | `/karya`, `/karya/[id]` (T3.2.3) | Not run | None of G1-G9 | G2: no horizontal scroll at 360, 768, and 1280px. G4: empty, not found, loading, load error, and failed image checked. G6: detector clean on the list and three details. G7: accepted exception, because the session-free paths and clearing the cache on review are the approved scope of T3.2.3; schema and dependencies unchanged | Accepted (2 Jan 2027) |
| 2027-01-02 | `/karya/baru`, `/karya/saya`, and the two links on `/karya` (T3.2.3) | Not run | None of G1-G9 in the checks made; the load error state was not seen live | G2: no horizontal scroll at 360, 768, and 1280px. G3: every stop of the form has a visible outline. G4: empty, sending, field errors, session expired, connection lost, and success seen. G6: detector clean on nine states; advisory notes only (one word alone on a last line). G7: API, RLS, schema, auth, and dependencies unchanged | Accepted (2 Jan 2027) |
