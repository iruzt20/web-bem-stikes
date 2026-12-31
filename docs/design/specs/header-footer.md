# Specification: header and footer (T3.1.2b, D21)

Status: approved with corrections on 2026-12-31. Implemented in T3.1.2c.

## Wireframes

```
360px, closed                    360px, open (guest)            360px, open (super admin)
┌──────────────────────────┐     ┌──────────────────────────┐   ┌──────────────────────────┐
│ [B] BEM KM Lentera ASA  [Menu]│ [B] BEM KM Lentera ASA [Tutup] [B] BEM KM … [Tutup]     │
└──────────────────────────┘     ├──────────────────────────┤   ├──────────────────────────┤
                                 │ Beranda                  │   │ Beranda                  │
                                 │ Kalender      (active)   │   │ Kalender                 │
                                 │ Karya                    │   │ Karya                    │
                                 │ Aspirasi                 │   │ Aspirasi                 │
                                 │ ──────────────────────── │   │ Konsultasi               │
                                 │ [ Masuk ]                │   │ Kelola Kegiatan          │
                                 └──────────────────────────┘   │ Kelola Pengguna          │
                                                                │ ──────────────────────── │
                                                                │ [ Keluar ]               │
                                                                └──────────────────────────┘

1280px, guest
┌────────────────────────────────────────────────────────────────────────────────┐
│ [B] BEM KM Lentera ASA    Beranda  Kalender  Karya  Aspirasi        [ Masuk ]  │
│                                    ────────                                    │
└────────────────────────────────────────────────────────────────────────────────┘
1280px, super admin
┌────────────────────────────────────────────────────────────────────────────────┐
│ [B] BEM KM Lentera ASA  Beranda Kalender Karya Aspirasi Konsultasi             │
│                         Kelola Kegiatan  Kelola Pengguna           [ Keluar ]  │
└────────────────────────────────────────────────────────────────────────────────┘
(one row; drawn on two lines only to fit this document)

Footer
360px                              1280px
┌──────────────────────────────┐   ┌──────────────────────────────────────────────────────────────┐
│ © BEM KM STIKes Dharma       │   │ © BEM KM STIKes Dharma Husada Bandung        Kolaborasi …    │
│ Husada Bandung               │   └──────────────────────────────────────────────────────────────┘
│ Kolaborasi mahasiswa untuk   │
│ kampus dan masyarakat.       │
└──────────────────────────────┘
```

## Layout and style

- Header: `surface` ground, 1px `border` bottom, sticky, 64px high. Content width and side padding follow `DESIGN.md` (1200px; 16, 24, 40px). Manrope.
- One row of links from 1280px; below that, a "Menu" button (44px). At 1024px the super admin row, with all seven links, overflowed by 58px (measured), so the breakpoint is 1280px for every role.
- The open menu closes after a link is chosen and scrolls when it is taller than the screen. Every item is at least 44px high.
- Footer text: "© BEM KM STIKes Dharma Husada Bandung" (no year).
- Footer text is weight 500 and wraps with `text-wrap: pretty`, so no single word is left on a line.
- Footer: `primary-deep` ground, `surface` text, second line `blue-soft`. No links until the pages they would point to exist.
- The "Portal Ormawa" button is removed: it repeats the "Konsultasi" link.

## Navigation per role

| Item | Guest | Mahasiswa | Pengurus Ormawa | Pengurus BEM | Super Admin |
|---|---|---|---|---|---|
| Beranda, Kalender, Karya, Aspirasi | yes | yes | yes | yes | yes |
| Konsultasi | | | yes | yes | yes |
| Kelola Kegiatan (from T3.1.2d) | | | | yes | yes |
| Kelola Pengguna | | | | | yes |

The list stays in `menuFor()` (`lib/auth/roles.ts`). Hiding a link protects nothing.

## Active state

- A link is active on its page and on pages under it (`/kegiatan/[id]` marks "Kalender"); "Beranda" only on `/`. It carries `aria-current="page"`.
- From 1280px: `primary` text and a 2px `primary` line. In the menu: `blue-tint` ground and `primary` text.

## Signed-in and guest

- Guest: "Masuk" (secondary button) linking to `/masuk`. Signed in: "Keluar" button; "Gagal, coba lagi" if it fails. No name or profile menu (there is no profile page).
- While the session is unknown, the public links show and the button space is reserved, so nothing jumps; role links appear after `/api/me` answers.

## Keyboard

- First tab stop: "Lewati ke konten" (visible on focus), to `<main id="konten">`. Then logo, links, account button.
- "Menu" is a disclosure button with `aria-expanded` and `aria-controls`, not an ARIA menu. Enter or Space toggles; Tab moves into the links; Escape closes and returns focus to the button; choosing a link closes it. No focus trap.
- 2px `primary` outline on `surface`; `blue-soft` on the footer. Targets at least 44px. No animation beyond a 150ms color transition.

## Placeholder logo

A 36px `primary` square with a white "B" and the control radius, followed by the text "BEM KM Lentera ASA". The whole link is named "BEM KM Lentera ASA, beranda": the name starts with the visible text (WCAG 2.5.3); the "B" is decorative. Replaced when the official file exists.

## Affected pages

- With this header and footer: `/`, `/kegiatan`, `/kegiatan/[id]`, `/karya`, `/aspirasi`, `/konsultasi`, `/masuk`, `/daftar`, `/admin/pengguna`, and `/bem/kegiatan` (T3.1.2d).
- Not affected: `/dashboard` (old mock page with its own header).
- Until rebuilt, old pages keep their content width (1280px), so on wide screens their content is slightly wider than the header.

## Files in T3.1.2c

`components/site-chrome.tsx`; `components/auth/AccountMenu.tsx` (style and label placement only, no change to session logic); `id="konten"` on each page's `main`; `app/layout.tsx` (preload Manrope once every page uses it).

## Acceptance

No horizontal scroll at 360, 768, and 1280px for every role; every link reachable by keyboard; Escape works; each page shows its active link; no flash of role links for guests.
