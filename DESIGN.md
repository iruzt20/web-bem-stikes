---
name: BEM Web App
description: Institutional clarity with an editorial front door
colors:
  primary: "#205f97"
  primary-hover: "#173f68"
  primary-deep: "#17344f"
  blue-tint: "#d9ecff"
  blue-soft: "#b8dbff"
  blue-mid: "#91c1ea"
  ink: "#17344f"
  ink-muted: "#52677e"
  canvas: "#f8fafc"
  surface: "#ffffff"
  border: "#e2e8f0"
  border-control: "#6a7e94"
  success: "#1b6e45"
  success-tint: "#e6f4ec"
  warning: "#855000"
  warning-tint: "#fdf3dc"
  danger: "#b3261e"
  danger-tint: "#fdecea"
typography:
  display:
    fontFamily: "Manrope, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.03em"
  display-mobile:
    fontFamily: "Manrope, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Manrope, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Manrope, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "Manrope, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.6
  label:
    fontFamily: "Manrope, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.45
rounded:
  sm: "6px"
  md: "10px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "40px"
  2xl: "64px"
  3xl: "96px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "12px 20px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.surface}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "12px 20px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  status-neutral:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink-muted}"
  status-active:
    backgroundColor: "{colors.blue-tint}"
    textColor: "{colors.primary}"
  status-success:
    backgroundColor: "{colors.success-tint}"
    textColor: "{colors.success}"
  status-warning:
    backgroundColor: "{colors.warning-tint}"
    textColor: "{colors.warning}"
  status-danger:
    backgroundColor: "{colors.danger-tint}"
    textColor: "{colors.danger}"
---

# Design System: BEM Web App

## Overview

A credible campus institution that is easy to approach. Neutral surfaces, precise type, and thin borders carry the interface; blue marks where to act. Vercel is a benchmark for restraint and precision only. Do not copy its layouts, black-and-white identity, or brand elements.

- **Landing page (`/`):** redesigned. Modern editorial: large type, asymmetric composition, generous whitespace, one authored moment.
- **All other pages:** new tokens and components. They open with a compact page header, not a hero.

Flows and routes follow `docs/SYSTEM_DESIGN.md`, not the current code.

The six blues are official. Colors (including neutral and status colors), type scale, spacing, and radii are locked: the pilot page (`/kegiatan`) was approved on 2026-12-31. Changing any of them needs the user's approval first.

## Colors

- **Primary:** main action, link, active navigation, focus ring. **Primary hover:** its hover and pressed state.
- **Primary deep:** landing hero ground, footer, or a major heading. Text on it is `surface` or `blue-soft`.
- **Blue tint:** selected and in-progress backgrounds. **Blue soft / mid:** decoration and text on `primary-deep`; never text on a light surface.
- **Ink / ink-muted:** text. **Canvas / surface:** page and content grounds.
- **Border:** dividers and containers. **Border control:** inputs and other controls.
- `ink` and `primary-deep` share the same value on purpose. Keep both token names because their roles differ.
- Slate `#8295aa` is for decorative borders only, never for text or control borders.
- The PRD tertiary indigo is allowed but not used in the MVP. It has no token.

**Green is status only.** Use it for an approved or successful state. Never for a button, link, decoration, or brand accent.

**Status never relies on color alone.** Always pair it with its text label.

| Meaning | Style |
|---|---|
| Waiting, not picked up | `status-neutral` |
| Being reviewed | `status-active` |
| Approved, success | `status-success` |
| Limit or deadline is close | `status-warning` |
| Rejected, spam, error | `status-danger` |

Status labels per feature (UI text). Code labels change in the Stage 3 task for each page.

| Feature | Status | Label | Style |
|---|---|---|---|
| Works | `menunggu` | Menunggu | `status-neutral` |
| Works | `disetujui` | Disetujui | `status-success` |
| Works | `ditolak` | Ditolak | `status-danger` |
| Aspirations | `diterima` | Diterima | `status-neutral` |
| Aspirations | `diproses` | Diproses | `status-active` |
| Aspirations | `selesai` | Selesai | `status-success` |
| Aspirations | `spam` | Spam | `status-danger` |
| Aspirations | `ditolak` | Ditolak | `status-danger` |
| Consultations | `submitted` | Diajukan | `status-neutral` |
| Consultations | `review` | Direview | `status-active` |
| Consultations | `approved` | Disetujui | `status-success` |
| Consultations | `rejected` | Ditolak | `status-danger` |

A rejected consultation also shows the helper text "Perlu perbaikan" and the remaining resubmissions.

Light theme only; use semantic token names so a dark theme can be added later.

## Typography

Manrope for everything, loaded with `next/font`. Hierarchy comes from size, weight, and space.

- **Display:** landing hero only. Use `display-mobile` below 768px.
- **Headline:** page title. **Title:** section or item title. **Body:** reading text, 65-75 characters per line. **Label:** buttons, form labels, table headers, status.
- Body is weight 500: at 400, Manrope reads thin on these surfaces.
- Tabular numerals in data tables only, not in dates or times in lists and pages. The calendar month grid uses proportional numerals.
- Poetry keeps the author's line breaks and is never justified.

## Layout

- Container max width 1200px; side padding 16px mobile, 24px tablet, 40px desktop.
- **Public and student pages:** designed mobile-first. **BEM and Super Admin dashboard:** designed desktop-first, fully usable on mobile.
- Breakpoints: 768px and 1024px. CSS is written with Tailwind's default min-width approach in both cases.
- Structured grid on working pages. Modular, varied sizes only on the landing page and works listing.
- Balanced density: `lg` between related groups, `2xl` between sections, `3xl` on the landing page only.
- Tables become stacked rows on mobile; the status and next action stay visible.

## Elevation & Depth

Flat. Separate areas with borders and the canvas/surface contrast. Only floating layers (menu, dialog, toast) get a shadow: `0 8px 24px rgb(23 52 79 / 0.12)`.

## Shapes

`sm` for controls, `md` for containers and images, `full` for avatars and status only. Borders are 1px on all sides.

## Components

Reuse existing components first. Add a Shadcn/UI component only when a real need appears, and ask before adding a dependency. Atomic Design is a vocabulary, not a reason to move folders.

- **Buttons:** one primary per view. Minimum height 44px. States: hover, focus, disabled, loading. The label names the action.
- **Inputs:** visible label above, `border-control` border, error text below that names the problem and the fix.
- **Focus:** 2px `primary` outline with 2px offset; on `primary-deep` use `blue-soft`.
- **Month grid:** a day with events has a `blue-tint` fill, `primary` text, and a dot. The days of the chosen event have a `primary` fill and `surface` text. Today has a `primary` ring; when chosen, a `primary-deep` ring with a `surface` ring inside. From 1024px the grid is sticky below the header, unless the window is shorter than 480px. In forced colors, rings are borders or outlines and the chosen day uses `Highlight`.
- **Submission item:** title, status, last update, and next action, in that order.
- **Works:** the image or poem leads; author and category follow. Do not crop illustrations in the detail view.
- **Every data view:** loading, empty, error, and success states.

### Motion

| Area | Allowed |
|---|---|
| Landing page | One authored sequence, up to 800ms |
| Navigation, dashboard | State transitions, 150-200ms |
| Forms, tables | Focus, hover, and validation feedback, up to 150ms |

CSS only at first, ease-out. Content is visible before any script runs. With `prefers-reduced-motion`, remove movement and keep instant state changes. Motion (React library) needs approval; GSAP and Lenis are deferred.

## Do's and Don'ts

- Do keep Indonesian copy and ask before changing factual text.
- Do use real content or data marked `[CONTOH]`.
- Don't use gradient text, glows, spotlight cards, or glass effects.
- Don't build pages from identical icon-heading-text cards, or nest cards.
- Don't add the same fade-in to every section.
- Don't add small uppercase labels above headings.
- Don't change flows, permissions, routes, APIs, or the schema in a design task.
