# Page specifications: calendar (T3.1.2)

Approved on 2026-12-31. `/kegiatan` follows decision D22 (month grid with agenda list), which supersedes D20.

Common to all three pages: no new dependency; 2px `primary` focus ring; targets at least 44px; one primary button per view; no small caps labels above titles; motion is a 150ms color transition, plus the item arrow on `/kegiatan`; removed under `prefers-reduced-motion`; no horizontal scroll at 360, 768, and 1280px; fully usable by keyboard; contrast per gate G1.

## `/kegiatan`

Month grid and agenda list (D22). Approved by the product owner (Wakil Ketua BEM) on 2026-12-31.

### Layout

- From 1024px: grid on the left (about 40%), agenda list on the right. In the narrower list column, location and organizer go under the time.
- Below 1024px: grid above the list. At 360px every day is at least 44px in both directions.
- Page title, month name, navigation, and list style are as below.

### Grid

- A table with weekday headers (Sn Sl Rb Km Jm Sb Mg) that have full names for screen readers. Monday first. Only days of the shown month.
- A day with events: `blue-tint` background, `primary` text, and a dot under the number. It is a plain anchor to the first event covering that day in the list. Its accessible name has the full date and the number of events.
- Every day in WIB covered by a multi-day event is marked. An event that ends exactly at midnight does not mark that day.
- A day without events is plain text, not focusable.
- Today has a visible ring and `aria-current="date"`, with or without events.
- After a day is chosen, the target item is highlighted with `blue-tint` (`:target`) and is not hidden under the sticky header. The highlight also works when another day is chosen and with the browser Back button.

### Selected days, sticky grid, and forced colors

Added on 2026-12-31 after review of the grid.

- While an event is highlighted in the list, every day it covers in the shown month is `primary` with `surface` text. It follows the URL hash, so it also works with Back, a direct link, and a new choice.
- Screen readers hear ", dipilih" at the end of a chosen day's name.
- Today keeps a ring when chosen: `primary-deep` outside, `surface` inside.
- From 1024px the grid is sticky below the header while the list scrolls, ending with the list, so it never covers the footer. In a window shorter than 480px it is not sticky.
- The grid uses proportional numerals.
- Forced colors: today, days with events, chosen days, and focus stay distinct; rings are borders and outlines. The highlighted list item gets an outline instead of the tint.

### States

- Empty month: the grid stays, with the existing empty message and "Agenda berikutnya" in the list column.
- Loading: the skeleton includes the grid.
- Load error: the error and retry, and no grid, so that it never looks like a month without events.

### Implementation notes

- The highlight reaches 12px past the item on both sides, so no text moves. The "Hari ini" chip turns white on a highlighted item.
- A day link copies the router's history state onto its new entry, so Back still works from the detail page. The list follows the fragment again when it is rendered after the browser looked for it (Back from another month, or a streamed first load).

### Page and list

```
360px, another month              1280px (page max 1200), another month
┌────────────────────────────┐    ┌──────────────────────────────────────────────────────────────────┐
│ Header                     │    │ Header                                                           │
│ Kalender Kegiatan          │    │ Kalender Kegiatan                                                │
│ Januari 2027               │    │ Januari 2027          [Bulan ini] [‹ Sebelumnya] [Berikutnya ›]  │
│ [‹]  [›]  [Bulan ini]      │    │ ──────────────────────────────────────────────────────────────── │
│ ────────────────────────── │    │ Sn Sl Rb Km Jm Sb Mg      18   Workshop Penulisan Proposal    →  │
│ Sn  Sl  Rb  Km  Jm  Sb  Mg │    │             1  2  3       Sen  13:30 - 16:00 WIB                 │
│                  1   2   3 │    │  4  5  6  7  8  9 10           Ruang Kelas 2                     │
│  …  18•  …                 │    │ 11 12 13 14 15 16 17           HIMA KEPERAWATAN                  │
│ ────────────────────────── │    │ 18• …                                                            │
│  18   Workshop Penulisan  →│    │                                                                  │
│  Sen  Proposal             │    │                                                                  │
│       13:30 - 16:00 WIB    │    │                                                                  │
│       Ruang Kelas 2        │    │                                                                  │
│       HIMA KEPERAWATAN     │    │                                                                  │
│ Footer                     │    │ Footer                                                           │
└────────────────────────────┘    └──────────────────────────────────────────────────────────────────┘

Current month: no "Bulan ini"; the arrows do not move.
  31    Malam Keakraban
  Kam   19:00 WIB  (Hari ini)
  10    Rapat
  Kam   09:00 - 11:00 WIB  (Sudah lewat)

Empty month (below the grid, or beside it)
  Belum ada agenda pada Maret 2027.
  Agenda berikutnya
  ────────────────────────────
  12    Rapat Kerja          →
  Sen   09:00 WIB
  Apr   Aula Kampus
  ("Apr 2027" when the current year is not 2027)
```

- **Hierarchy:** page title, month and navigation, the month grid, then the items in order of `event_start`. The date (day number at the `display-mobile` size at every width, over the short day name) is the anchor on the left; the title follows; an arrow sits at the right edge of every item. Location and organizer sit under the time at every width. Items are separated by 1px `border` lines, no cards.
- **Components:** header and footer (step c); month navigation, month grid, agenda item, empty state, load error (new). `CalendarView` is removed.
- **Month:** `?bulan=2027-01`. Missing or invalid: the current month in Asia/Jakarta. There is no `tanggal` parameter.
- **"Bulan ini":** opens the current month and is hidden while it is shown. It sits left of the arrows from 768px and right of them below, so the arrows never move.
- **Multi-day event:** one item in each month it touches, with its full range on two lines (start, then end). The date on the left is its start date; when it started in an earlier month, the left column also shows that month's short name.
- **Past (current month only, `ink-muted` and the label "Sudah lewat"):** an event with an end is past after that end time; an event without an end is past only after its start day has ended in WIB.
- **"Hari ini":** the text label shows on every event that covers today, including a multi-day event that started earlier. Labels share the time's line when they fit.
- **Next event (empty month):** the first event that starts after the later of now and the start of the shown month. It shows under the heading "Agenda berikutnya" as a normal item with its short month name under the date, with the year when it is not the current WIB year ("Jan 2027"). Heading and item are hidden when there is none.
- **Arrow buttons at 360px:** accessible names "Bulan sebelumnya" and "Bulan berikutnya".
- **Tests:** the past, "Hari ini", and next-event rules get unit tests in T3.1.2c.
- **Item:** the whole item is one link to `/kegiatan/[id]`. On hover and keyboard focus the title turns `primary` with an underline and the arrow moves 4px in 150ms; with `prefers-reduced-motion` nothing moves.
- **States:** loading ("Memuat agenda…", line skeleton); empty ("Belum ada agenda pada [bulan tahun]." and the next event, if there is one); error ("Agenda tidak dapat dimuat." and "Coba lagi", "Mencoba lagi…" while retrying; shown within about 3 seconds); success. After a successful retry the focus moves to the loaded content.
- **Accept:** opens on the current WIB month; an event at 00:30 WIB is on its WIB date; an event without an end shows only its start; a spanning event appears in every month it touches and not in one it only reaches at midnight; a guest sees everything (AC-04).

## `/kegiatan/[id]`

```
360px                        1280px
← Kalender                   ← Kalender
Workshop Penulisan           Workshop Penulisan Proposal
Proposal                     Deskripsi (65-75 characters a line)     Waktu
Waktu          …                                                     Lokasi
Lokasi         …                                                     Penyelenggara
Penyelenggara  …
Deskripsi…
```

- **States:** loading (skeleton in the detail layout, with the back link); not found ("Agenda tidak ditemukan." and a link to the calendar); error with retry; no description (section hidden); success.
- **Tab title:** the event's title.
- **Back link:** `/kegiatan?bulan=<WIB month of the start>`.
- **Accept:** title, description, date, time, location, and organizer are visible without login; the description is rendered as text.

## `/bem/kegiatan` (desktop-first)

```
360px                        1280px
Kelola Kegiatan              Kelola Kegiatan
[Tambah kegiatan]            List                                    Form
Title                        Judul   Waktu   Lokasi   Ubah  Hapus    Judul*
18 Jan · 13:30 WIB                                                   Mulai*   date time
Location                                                             Selesai  date time
[Ubah] [Hapus]                                                       Lokasi*
(the form appears above      ‹ page ›                                Penyelenggara*
the list on add or edit)                                             Keterangan
                                                                     [Simpan]
```

- **Order:** upcoming first, then past; 20 per page.
- **Form:** native date and time inputs labelled WIB, always read as WIB; organizer from the active ormawa (the current one stays when editing); `?edit=id` fills the form.
- **States:** loading; empty ("Belum ada agenda."); error with retry; saving (button disabled); field errors that say how to fix them; saved; deleted; not authorized.
- **Accept:** AC-05 and AC-06; delete asks for confirmation with the event title; input survives a failed save.
- **As built (T3.1.2d):** list and form sit side by side from 1024px, the list on the left; the list shows its column header from 1280px. Required fields carry `*`. The form comes before the list in the page, so keyboard focus reaches it first (at 360px it is also above the list on screen).
- **Unsaved input:** when the form differs from what it opened with, a native dialog ("Buang isian yang belum disimpan?", focus on "Batal") asks before another "Ubah", "Tambah kegiatan", the form's "Batal", a page link, or Back drops it; closing or reloading the page uses the browser's own prompt. No warning when nothing changed, after a successful save, or when the input would stay (pagination while adding).
- **Loading into the form:** while another event (or the empty form) loads into it, the fields and buttons are disabled and "Memuat form…" is announced.
- **Row lines:** the lines under the column header and the rows end at the content edges; the tint of the edited or saved row extends 12px past them.
- **Additions accepted on 2026-12-31:** a 401 save adds a "Masuk lagi (tab baru)" link so typed input is kept; `?tampilkan=id` opens the page that holds the saved event; the saved or deleted message stays in view while scrolling.
