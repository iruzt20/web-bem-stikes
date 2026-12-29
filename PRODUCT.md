# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Students (public):** browse the activity calendar and approved student works without logging in, often between classes. After login they submit works and aspirations.
- **Student organization officers (ormawa, 13 organizations):** submit documents (proposal, LPJ, letters) for consultation, read feedback, and resubmit corrections.
- **BEM officers:** manage the calendar, review consultations and works, and respond to aspirations. They work through queues and need to see what is waiting.
- **Super Admin (two people):** assign roles, manage categories, and release a stuck reviewer. Has the BEM officer rights. Neither BEM officers nor the Super Admin can read aspiration identities.

Expected scale: 100-500 users.

## Product Purpose

One place for the student executive board (BEM) to publish activities, consult with student organizations, showcase student works, and receive aspirations. Success means a submission never gets lost, its status is always visible to the submitter, and BEM meets its service targets: consultation review within 5 working days, aspiration response within 7 days.

## Capabilities and Constraints

- **Calendar:** public, managed only by BEM officers.
- **Consultation:** ormawa officers only. Flow: Submitted, Review, then Approved or Rejected. Rejected items can be resubmitted up to 3 times on the same item, with history. Approved is final. One reviewer holds an item at a time.
- **Consultation feedback:** a written note and an annotated PDF (rendered in the browser) are required only when Rejected; both are optional when Approved.
- **Works:** poetry as text (about 5,000 characters, optional cover image) or illustration as an image (max 2 MB). Shown publicly only after BEM approval.
- **Aspirations:** login required. Identity is stored separately; neither BEM officers nor the Super Admin can read it. Aspirations are never published; the response is visible only to the sender in "Aspirasi Saya".
- **Notifications:** no email for item status. Status markers in "Aspirasi Saya" (`/aspirasi/saya`), "Karya Saya" (`/karya/saya`), and the `/konsultasi` page, plus a waiting count in the BEM queue.
- **Limits per account per 24 hours:** 5 aspirations, 5 consultations, 5 works.
- **Hidden in the MVP:** gallery, documents, and structure pages.
- **Stack:** Next.js App Router, React, TypeScript, Tailwind 4, Supabase, Vercel Hobby. Must work on desktop and mobile.

## Brand Commitments

- UI language is Indonesian.
- The BEM logo is supplied by BEM. Never redraw, recolor, or invent it.
- Official blue palette: `#17344f`, `#205f97`, `#173f68`, `#d9ecff`, `#b8dbff`, `#91c1ea`.

## Evidence on Hand

- Seed records marked `[CONTOH]` are sample data, not real content.
- No testimonials, usage statistics, or partner logos exist. Do not invent any.
- Activity and work photography: none confirmed. Ask before designing around photos.

## Product Principles

1. Status is never ambiguous: every submission shows where it is and what happens next.
2. Privacy claims are exact: say that BEM officers and the Super Admin cannot see the sender's identity. Do not claim that no identity is stored.
3. Finishing the task comes before visual expression on every working page.
4. Student work is the content; the interface frames it.

## Accessibility & Inclusion

Body text contrast of at least 4.5:1, full keyboard operation, visible focus, status never conveyed by color alone, and support for `prefers-reduced-motion`.
