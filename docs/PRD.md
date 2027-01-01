# PRD (working version for development)

Status: PRD v1.0 approved 21 Dec 2026, plus the changes below. If a PRD section below conflicts with the Changes table, **the Changes table prevails**. Original source: the document "PRD v1.0 — BEM Web Application".

## Changes since v1.0

| No | Topic | Provision in force | Overrides |
| --- | --- | --- | --- |
| 1 | Email domain | The list of domains allowed to register is stored as data in table `signup_email_domains` and checked by the Before User Created hook. Initial contents: the campus domain, `utb-univ.ac.id` (testing), and `gmail.com` (new students without a campus email). A domain no longer proves campus membership; officer roles are still assigned manually by the Super Admin. | `@bemdhb.test`, `@bemdhb.ac.id`; AC-01 now means a domain outside the list is rejected |
| 2 | Hosting | Vercel Hobby is accepted. Code must not depend on Vercel-specific features (exit path: Cloudflare Pages with Workers, or Netlify). | "Hosting is planned on Vercel" |
| 3 | Storage | Supabase Storage only, two private buckets. Cloudflare R2 is not used. | Every mention of migrating to R2 |
| 4 | Submission limit | 5 aspirations, 5 consultation submissions, and 5 works per account per 24 hours, enforced in the database. | The unquantified "rate limit" |
| 5 | Retention | The 6-month file cleanup is manual and only for completed (Approved) items. There is no automated job in Phase 4. | The open retention start point |
| 6 | Notification email | Disabled. The Resend code is not activated and is removed in stage 4. | Work status email |
| 7 | Auth email | Gmail SMTP (app password) for the MVP; the account is switched to a BEM-only Gmail before UAT. Limit of 500 emails per day. | External SMTP without a provider |
| 8 | CAPTCHA | Required at sign-up (Cloudflare Turnstile or hCaptcha, supported by Supabase). | Not mentioned |
| 9 | Calendar | Time uses `event_start` (required) and `event_end` (optional), both `timestamptz`, displayed in WIB; the table is named `calendar_events`. | Columns `event_date` and `event_time` |
| 10 | Hidden pages | `/galeri`, `/dokumen`, `/struktur` are in `arsip/` and are not built in the MVP. | Not mentioned |
| 11 | File upload | Through a Route Handler (max. 3 MB, including multipart overhead) because it fits within Vercel's 4.5 MB function request limit; the server checks file content. A signed upload URL is used only if the size limit is raised above about 4 MB. | Not mentioned |
| 12 | Schedule | The 48-hour limit no longer binds. Work proceeds in stages with test gates. Public release waits for UAT by 2 BEM Officers and 2 Ormawa Officers against AC-01 through AC-27. | "48 hours" |
| 13 | PRD status | PRD v1.0 was approved by the product owner on 21 Dec 2026. | "Awaiting approval" |
| 14 | Month grid | `/kegiatan` shows a month grid together with the agenda list. Approved by the product owner (Wakil Ketua BEM) on 31 Dec 2026. | "Monthly grid calendar view" under "Deferred from the MVP" |
| 15 | Super Admin rights | The Super Admin has all BEM Officer rights for the calendar, works, and consultations. The Super Admin still cannot read the identity of an aspiration sender; aspiration handling is covered by change 16. Approved by the product owner (Wakil Ketua BEM) on 1 Jan 2027. | "Only BEM Officers" in the calendar, works, and consultation rules, including AC-05 and AC-10 |
| 16 | Super Admin and aspirations | The Super Admin may change the status of aspirations and respond to them, as BEM Officers do. The sender identity rule is unchanged: nobody except the sender can read it, the Super Admin included. Answer of the product owner (Wakil Ketua BEM), reported on 1 Jan 2027. | "Only BEM Officers" in the aspiration rules, AC-13, and the Super Admin row in "Actors and access rights" |
| 17 | Work review: withdrawal and self-review | BEM Officers and the Super Admin may withdraw an Approved work (Disetujui to Ditolak); a reason is required. Nobody may approve, reject, or withdraw their own work, the Super Admin included. A Rejected work, withdrawn or not, is final: it cannot be edited or reviewed again, and the submitter may delete it or submit a new work. Approved by the product owner (Wakil Ketua BEM) on 1 Jan 2027. | "Student works" and AC-10, which cover only the decision on a Waiting work |

Roles in the database use the text values `mahasiswa`, `pengurus_ormawa`, `pengurus_bem`, `super_admin`. Statuses use lowercase values: work `menunggu`, `disetujui`, `ditolak`; aspiration `diterima`, `diproses`, `selesai`, `spam`, `ditolak`; consultation `submitted`, `review`, `approved`, `rejected`.

# PRD v1.0 content

## Summary and goals

The BEM web app unites the event calendar, student works, aspirations, and organization consultations in one free platform for 100-500 users, usable in desktop and mobile browsers.

**Product owner:** Deputy Chair of BEM (approver of the PRD). **Vendor:** the technical developer and maintainer (author of this document).

**Technology:** Next.js (frontend and backend), Supabase PostgreSQL and Supabase Storage, GitHub. Hosting is planned on Vercel and verified in the technical preparation phase. The infrastructure budget is free.

**Product goals**

- The public can see the event agenda and student works without logging in.
- Student organization (ormawa) consultation requests to BEM run in a tracked flow, with revision history.
- Students can submit aspirations with their identity hidden from BEM officers.

**Service targets:** consultation review within 5 working days at most; aspiration response within 7 days at most.

**Release target:** a public MVP after UAT passes (see Changes since v1.0 number 12). A successful deployment does not mean the app is fully production-ready; the MVP limits are recorded in the Limits and risks section.

## Actors and access rights

There are five actors; all logged-in accounts use a campus email, and only the Super Admin can change roles.

| Actor | Login | Access rights |
| --- | --- | --- |
| Public | No | View the home page, calendar events, and approved works |
| Student | Yes | Submit aspirations, upload works, see the status of their own works and aspirations |
| Ormawa Officer | Yes | All Student rights, plus submit and revise consultations of their ormawa |
| BEM Officer | Yes | Manage the calendar; review works and consultations; respond to aspirations without seeing the sender's identity |
| Super Admin | Yes | All BEM Officer rights for the calendar, works, consultations, and aspirations: manage the calendar, review works and consultations, respond to aspirations without seeing the sender's identity. Also set an account's role and ormawa name, release consultation reviewers, manage categories |

**Account rules**

- Registration is only for emails whose domain is registered in table `signup_email_domains` (Change number 1).
- A new account automatically has the Student role. The Ormawa Officer and BEM Officer roles are assigned manually by the Super Admin via the dashboard.
- There are two Super Admins (one backup), created in the database by the vendor.
- Ordinary Students have no access to the consultation feature.

## MVP scope

The MVP covers authentication, a home page, and four main features in their simplest version; other features are deferred.

**In the MVP**

- Campus email authentication with roles.
- Public home page.
- Event calendar (list view and monthly grid view).
- Student works (illustrations and poems) with BEM review.
- Aspirations with hidden identity.
- Ormawa consultations with a review flow, resubmit, history, and feedback file.

**Deferred from the MVP**

- Email notifications.
- Advanced search and filters.
- Statistics dashboard.
- SSO login.
- Automatic file cleanup (initial deletion is done manually after month 6).
- In-app PDF editor or annotation.

**Build order:** authentication and roles, calendar, works, aspirations, consultations (core flow first, then history and feedback file).

**Cut-down fallback if time is tight, in order:** the BEM feedback file becomes a text note only, then history becomes the latest version only.

## Functional requirements

Six modules: authentication, home page, calendar, works, aspirations, and consultations.

### Authentication and accounts

- Registration and login with a campus email; emails from other domains are rejected.
- Roles: Student (default), Ormawa Officer, BEM Officer, Super Admin.
- The Ormawa Officer profile stores the ormawa name, filled in by the Super Admin.
- Super Admin dashboard: change role and ormawa name, manage categories, release reviewers.

### Home page

- Public page with a hero, nearest events, and the latest approved works.
- BEM queue with a counter of waiting items (BEM Officers and the Super Admin only).

### Event calendar

- The public sees the list and detail of events: title, description, date, time, location, organizer.
- Only BEM Officers and the Super Admin add, change, and delete events.

### Student works

- A logged-in Student submits a work with title, description, category, and contributor.
- Category **image illustration**: upload one PNG or JPG image.
- Category **poem**: the poem is written as text in the form, with an optional cover image.
- Work status: Waiting (Menunggu), Approved (Disetujui), Rejected (Ditolak). Only BEM Officers and the Super Admin decide, and only Approved works appear on public pages.
- A Rejected work: the submitter sees the rejection reason and can submit a new work.

### Student aspirations

- A logged-in account submits an aspiration as free text without a category.
- The sender's identity is stored separately and cannot be read by BEM Officers; officers see only the aspiration content.
- BEM Officers and the Super Admin change the status (Received, In progress, Done, Spam, Rejected) and write a response.
- The sender sees the status and response only on the **My Aspirations** page. Aspirations are never published.

### Organization consultations

- Only Ormawa Officers (submitters), and BEM Officers and the Super Admin (reviewers), access this feature. An ormawa sees only its own items.
- A submission contains a title, description, category (proposal, LPJ, letter), and one PDF or DOCX file.
- The **Review** button changes the status from Submitted to Review, becomes disabled, and locks the item to one reviewer (a BEM Officer or the Super Admin); other reviewer accounts cannot review that item. This change must be atomic.
- Reviewer decision (a BEM Officer or the Super Admin): **Approved** (final and locked) or **Rejected**. Rejected requires a note and a PDF feedback file edited by BEM; for Approved, the note and file are optional.
- An Ormawa Officer **Resubmits** by uploading a corrected file to the same item (an update, not a new item). The status returns to Review with the same reviewer. Resubmit at most 3 times; after that, a new submission goes through the initial form.
- The **History** page on each item shows all file versions, decisions, notes, and times. Old files are not overwritten.
- The feedback file is PDF only and is displayed as page images in the browser. Annotations are made outside the app, with a PDF app on the officer's device.
- The Super Admin can **release the reviewer** if an item is stuck; the status returns to Submitted and the action is recorded in history.

Only BEM Officers and the Super Admin decide at the decision point; Ormawa Officers can Resubmit only after Rejected.

## Acceptance criteria

Each feature is considered done when the following criteria pass testing; these criteria are used in the testing phase and UAT.

| ID | Feature | Criterion tested |
| --- | --- | --- |
| AC-01 | Account | Registration with an email outside the allowed domains is rejected with a clear message. |
| AC-02 | Account | A new account has the Student role; only the Super Admin can change roles and ormawa names. |
| AC-03 | Account | Access to pages or APIs beyond the role's rights is rejected, including when the API is called directly. |
| AC-04 | Calendar | The public sees the list and detail of events without logging in. |
| AC-05 | Calendar | Only BEM Officers and the Super Admin can add, change, and delete events; other accounts are rejected in the UI and API. |
| AC-06 | Calendar | The form rejects an empty title, date, location, or organizer, and an end time before the start time. |
| AC-07 | Works | Illustrations accept only PNG or JPG up to 2 MB; poems accept text up to about 5,000 characters. |
| AC-08 | Works | A new work has status Waiting and does not appear on public pages. |
| AC-09 | Works | Only Approved works appear publicly; the submitter sees the status and rejection reason of their own work. |
| AC-10 | Works | Only BEM Officers and the Super Admin can approve or reject works. |
| AC-11 | Aspirations | Only logged-in accounts can submit aspirations. |
| AC-12 | Aspirations | BEM Officer accounts cannot read the sender's identity, either through the UI or by querying the database directly. |
| AC-13 | Aspirations | BEM Officers and the Super Admin can change the status and write a response. |
| AC-14 | Aspirations | The sender sees the status and response only for their own aspiration in My Aspirations; no aspiration appears publicly. |
| AC-15 | Consultations | An ordinary Student cannot open the consultation pages or API. |
| AC-16 | Consultations | An Ormawa Officer can submit with a category and one PDF or DOCX file up to 3 MB; initial status Submitted. |
| AC-17 | Consultations | When two reviewers press Review at the same time (a reviewer is a BEM Officer or the Super Admin), only one succeeds; the button becomes disabled and the item is locked to that reviewer. |
| AC-18 | Consultations | Rejected is refused by the system without a note or without a PDF feedback file (maximum 2 MB). |
| AC-19 | Consultations | Resubmit updates the same item and returns the status to Review; the 4th resubmit is refused by the system. |
| AC-20 | Consultations | An Approved item cannot be changed, including through the API. |
| AC-21 | Consultations | The History page shows all file versions, decisions, notes, and times; old files are not overwritten. |
| AC-22 | Consultations | The PDF feedback is displayed as page images; highlights, strokes, and text boxes are readable (sticky notes are tested during UAT). |
| AC-23 | Consultations | The Super Admin can release the reviewer; the status returns to Submitted and the action is recorded in history. |
| AC-24 | Consultations | An Ormawa Officer sees only items belonging to their own ormawa. |
| AC-25 | General | All pages are usable on a 360 px wide screen without horizontal scroll. |
| AC-26 | General | There are no secrets in the repository, and the service role key does not appear in code sent to the browser. |
| AC-27 | General | The BEM queue shows the number of waiting items: Submitted consultations, Waiting works, Received aspirations. |

## Non-functional requirements

**Security**

- Row Level Security is enabled on all tables; the consultation document bucket is private.
- Input validation in the frontend and backend; file type and size validation on the server.
- Rate limit on submission forms (aspirations, works, consultations).
- Secrets only in environment variables, never in the repository; the service role key is used only on the server.
- Locking of Approved items and the resubmit limit are enforced in the database, not only in the UI.

**Privacy**

- The aspiration sender's identity is stored separately and cannot be read by BEM Officers or the Super Admin through the application.
- The owner of the database project can technically still read that data through direct access; the privacy policy must state this.
- The privacy policy page includes the 6-month retention of consultation documents.

**Availability and operations**

- Runs on free services for 100-500 users.
- A free Supabase project is paused after one week without activity, so an automatic periodic ping is needed.
- Error handling with messages users can understand, and server-side error logs for troubleshooting.

**Appearance**

- The interface is in Indonesian, responsive for desktop and mobile, with the BEM logo.
- Primary colors: navy `#17344f`, main blue `#205f97`, dark hero `#173f68`.
- Secondary colors: light blue `#d9ecff`, bright blue `#b8dbff`, accent blue `#91c1ea`.
- Tertiary colors: indigo `#315584`, `#3d679b`, `#547fb3`; slate `#8295aa` through `#52677e`.
- Status colors: red for danger or error, amber for warning, emerald green for success. Neutral greens `#64736b` and `#dce5db` only for the home page.
- Legibility note: light slate `#8295aa` on white has a contrast of about 3:1, below the 4.5:1 threshold for small text; use it for borders and secondary labels, not main text.

## Business rules and data

| Rule | Value |
| --- | --- |
| Consultation categories | Proposal, LPJ, letter |
| Work categories | Poem, image illustration |
| Aspiration categories | None (free text) |
| Category manager | Super Admin |
| Work illustration | PNG or JPG, maximum 2 MB |
| Poem | Text up to about 5,000 characters; optional cover image (PNG or JPG, maximum 2 MB) |
| Consultation document | PDF or DOCX, maximum 3 MB |
| Work image | PNG or JPG, maximum 2 MB (decision of 22 Dec, via Route Handler); the work form shows the note (UI text stays in Indonesian): "maksimal ukuran unggahan file 2 MB. jika ukuran file melebihi batas maksimal, compress file terlebih dahulu" |
| BEM feedback PDF | PDF only, maximum 2 MB |
| Resubmit limit | 3 times per item, so one item holds at most 4 ormawa files |
| Consultation document retention | 6 months |
| Consultation volume | 13 ormawa, about 40 submissions per ormawa per semester (about 520 items per semester) |
| Storage | Supabase Storage, 1 GB quota; review again when usage reaches 70% (Cloudflare R2 is not used, Change number 3) |

File access goes through one thin storage module so that a later storage move does not change the features. The size of every file is recorded to monitor usage. In the MVP, deleting files older than 6 months is manual; the start point of the 6-month count is set in the System Design phase.

## Limits, risks, and assumptions

The biggest risks are the free-tier storage quota and the correctness of the RLS policies.

| Risk | Impact | Handling |
| --- | --- | --- |
| The schedule is no longer 48 hours | The consultation feature is late | Fixed build order and cut-down fallback (see MVP scope) |
| The 1 GB Supabase Storage quota is not enough for about 520 items per semester | New uploads fail when the quota is full | File size limits, usage monitoring, review at 70% |
| A free Supabase project is paused after 1 week without activity | The app cannot be accessed | Automatic periodic ping |
| Supabase's built-in verification email is limited | Registration stalls | External SMTP (supported by the free plan) |
| PDF annotations may not render in the browser (sticky notes) | Feedback is not visible | Use highlights, strokes, and text boxes; test with the BEM officers' PDF app during UAT |
| The database owner can read aspiration sender identities | Anonymity is not absolute | Stated in the privacy policy; database access is restricted |
| Vercel Hobby usage limits | Hosting stops or is restricted | Verified in the technical preparation phase |

**Assumptions** (considered accepted unless corrected by the product owner)

- All Ormawa Officers of the same ormawa can see their ormawa's consultation items.
- A Rejected work has no revision mechanism; the submitter sees the reason and submits a new work.
- For an Approved decision, the BEM note and feedback file are optional.
- Even the Super Admin does not see aspiration identities inside the application.
- Aspiration statuses: Received, In progress, Done, Spam, Rejected.

**MVP limit:** the app works and is publicly accessible with basic security, but it is not declared fully production-ready merely because it deployed successfully.

## UAT

- UAT: tested by 2 BEM Officers and 2 Ormawa Officers before publication, using acceptance criteria AC-01 through AC-27.
- Responsible party: the Deputy Chair of BEM approves the UAT results; the vendor handles technical fixes.
- Additional check: with a real Windows high contrast theme (contrast theme) turned on, `/kegiatan`, `/kegiatan/[id]`, `/bem/kegiatan`, and the header and footer stay usable: selected, highlighted, focused, and error states can still be told apart. So far only emulated forced colors were checked.
