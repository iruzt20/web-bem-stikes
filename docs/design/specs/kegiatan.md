# Page specifications: calendar (T3.1.2)

Approved on 2026-12-31. `/kegiatan` follows decision D20 (agenda list, no month grid).

Common to all three pages: no new dependency; 2px `primary` focus ring; targets at least 44px; one primary button per view; no small caps labels above titles; motion is a 150ms color transition, plus the item arrow on `/kegiatan`; removed under `prefers-reduced-motion`; no horizontal scroll at 360, 768, and 1280px; fully usable by keyboard; contrast per gate G1.

## `/kegiatan`

```
360px, another month              1280px (page max 1200), another month
┌────────────────────────────┐    ┌──────────────────────────────────────────────────────────────────┐
│ Header                     │    │ Header                                                           │
│                            │    │                                                                  │
│ Kalender Kegiatan          │    │ Kalender Kegiatan                                                │
│ Januari 2027               │    │ Januari 2027          [Bulan ini] [‹ Sebelumnya] [Berikutnya ›]  │
│ [‹]  [›]  [Bulan ini]      │    │ ──────────────────────────────────────────────────────────────── │
│ ────────────────────────── │    │  18    Workshop Penulisan Proposal        Ruang Kelas 2        → │
│  18   Workshop Penulisan  →│    │  Sen   13:30 - 16:00 WIB                  HIMA KEPERAWATAN       │
│  Sen  Proposal             │    │ ──────────────────────────────────────────────────────────────── │
│       13:30 - 16:00 WIB    │    │  20    Latihan Kepemimpinan               Wisma Pelatihan      → │
│       Ruang Kelas 2        │    │  Rab   20 Jan 2027 08:00 -                UKM LDK IGI            │
│       HIMA KEPERAWATAN     │    │        22 Jan 2027 16:00 WIB                                     │
│ ────────────────────────── │    │ ──────────────────────────────────────────────────────────────── │
│ Footer                     │    │ Footer                                                           │
└────────────────────────────┘    └──────────────────────────────────────────────────────────────────┘

Current month: no "Bulan ini"; the arrows do not move.
  31    Malam Keakraban
  Kam   19:00 WIB  (Hari ini)
  10    Rapat
  Kam   09:00 - 11:00 WIB  (Sudah lewat)

Empty month
  Belum ada agenda pada Maret 2027.
  Agenda berikutnya
  ────────────────────────────
  12    Rapat Kerja          →
  Sen   09:00 WIB
  Apr   Aula Kampus
  ("Apr 2027" when the current year is not 2027)
```

- **Hierarchy:** page title, month and navigation, then the items in order of `event_start`. The date (day number at the `display-mobile` size at every width, over the short day name) is the anchor on the left; the title follows; an arrow sits at the right edge of every item. At 1280px location and organizer move to a third column. Items are separated by 1px `border` lines, no cards.
- **Components:** header and footer (step c); month navigation, agenda item, empty state, load error (new). The grid of `CalendarView` is removed.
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
