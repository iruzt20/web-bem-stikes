# Page specifications: works (T3.2.3)

Approved on 2027-01-02. The visual reference is `/kegiatan`; colors, type, spacing, and radius are those of `DESIGN.md`. No new dependency, no migration.

## Pages and access

| Route | Content | Access |
|---|---|---|
| `/karya` | Approved works | Public |
| `/karya/[id]` | One approved work | Public; any other status is not found |
| `/karya/baru` | Submit form | Any account; guests go to `/masuk?next=…` |
| `/karya/saya` | Own works | Any account |
| `/bem/karya` | Review queue | BEM Officer, Super Admin |

Not in this task: latest works on the home page, `/bem`, and `/admin/kategori` (T3.5.1); the 360px sweep of all pages (T3.5.3).

Common: 2px `primary` focus ring; targets at least 44px; one primary button per view; no small caps labels; 150ms color transitions removed under `prefers-reduced-motion`; no horizontal scroll at 360, 768, and 1280px. `/karya` and its detail let the work lead and keep the frame quiet; the form and review pages are plain task pages like `/bem/kegiatan`.

## Public data (`/karya`, `/karya/[id]`)

- Read on the server with the anon client only, never with a session. `proxy.ts` does no session work for exactly `/karya` and `/karya/<uuid>`; `/karya/baru` and `/karya/saya` are still checked.
- The list, the detail, and the signed URLs are cached on the server for 30 minutes. A signed URL lasts 1 hour, so a served URL has at least 30 minutes left. Errors, missing works, and empty pages are not cached.
- A review decision clears the cache at once. Changes made outside the app (SQL editor, dashboard, direct RPC) show within 30 minutes.
- Images are a plain `<img>` with lazy loading and no Vercel image optimization. The alt text names the title and the contributor.
- An image that cannot load shows "Gambar tidak dapat dimuat." and "Muat ulang gambar", which reads the page again.
- Known limits: a copied image link opened after it expired shows the raw Storage error; the URL of a withdrawn work works until it expires.

## `/karya`

- **Order:** title, the list (newest first, 12 per page, `?halaman=`), page links. "Kirim karya" and "Karya saya" are added with their pages.
- **Layout:** 1 column, 2 from 768px, 3 from 1024px.
- **Illustration:** the whole image in a 4:3 frame, then title and "category · contributor".
- **Poem:** the first 6 lines in a bordered box, line breaks kept. With a cover: the cover leads, then the first 2 lines. A cut is marked with an ellipsis at the end of the last visible line.
- The category name is always written. The whole item is one link.
- No category filter.
- **States:** loading (skeleton); empty ("Belum ada karya yang ditampilkan."); a page past the end ("Tidak ada karya di halaman ini." and a link to the first page); error ("Karya tidak dapat dimuat." and "Coba lagi").

## `/karya/[id]`

- **Order:** "← Karya", title, "category · contributor", the work, the description.
- **Illustration:** the image at its own ratio, never cropped, never enlarged; on desktop at most 80% of the viewport height.
- **Poem:** the cover if there is one, then the whole text with the author's line breaks, 65-75 characters a line, never justified.
- **States:** loading; not found ("Karya tidak ditemukan." and a link to the list); error with retry.

## `/karya/baru`

- **Order:** title, "Maksimal 5 karya per 24 jam.", the form, "Kirim karya".
- **Fields:** Kategori (radio, first, because it decides the rest), Judul (150), Deskripsi (2,000), Kontributor (200, "Nama ini tampil untuk publik"). Poem: Teks puisi (5,000, with a counter) and an optional Sampul. Illustration: Gambar (required).
- **Note under the file input, word for word:** "maksimal ukuran unggahan file 2 MB. jika ukuran file melebihi batas maksimal, compress file terlebih dahulu"
- **Shrinking in the browser:** longest side at most 1,600px, photo orientation kept; JPG stays JPG (quality 0.85), PNG stays PNG; a file already small enough is sent as it is. The 2 MB limit is checked after shrinking.
- **Progress:** "Menyiapkan gambar…", "Mengunggah 45%" (`XMLHttpRequest`), "Menyimpan…"; the button is disabled.
- **After an error:** every field and the chosen file stay; the message is at its field. A 401 offers "Masuk lagi (tab baru)"; a lost connection says to check "Karya saya" before sending again.
- **Leaving with input:** the same confirmation dialog as `/bem/kegiatan`.
- **States:** loading ("Memuat form…"); load error; sending; field errors; no active category ("Belum ada kategori karya yang dibuka.").

## `/karya/saya`

- **Per item:** title, status label, last update, the reason when rejected, the actions. Stacked rows at 360px, one wide list on desktop.
- **Waiting:** "Ubah" (`?edit=id`, the same form) and "Hapus".
- **Rejected (withdrawn ones look the same):** the whole reason as text, "Karya yang ditolak tidak bisa diubah. Anda bisa mengirim karya baru.", "Kirim karya baru" (an empty form) and "Hapus". The delete dialog says the reason is removed with it.
- **States:** loading; empty ("Anda belum mengirim karya." and "Kirim karya"); load error; sent, saved, and deleted messages.

## `/bem/karya`

- **Order:** filter Menunggu / Disetujui / Ditolak; list (Menunggu: oldest first); the chosen work (`?id=`) and its actions. From 1024px the list is on the left; below that the detail replaces the list, with "← Daftar".
- **Waiting:** "Setujui" (primary) or "Tolak". "Setujui" asks in a short dialog with the title. "Tolak" opens Alasan (required, 1,000) and "Kirim penolakan".
- **Approved:** "Tarik karya", a reason, then a dialog with the title; focus starts on "Batal".
- **Rejected:** read only.
- **Own work:** no buttons; "Ini karya Anda sendiri. Pemeriksa lain yang memutuskan."
- **Changed or decided meanwhile:** the server message and "Muat ulang karya". The typed reason stays; the decision buttons are locked until reloaded.
- **Menu:** "Kelola Karya" for BEM Officers and the Super Admin.
- **States:** loading; empty ("Tidak ada karya yang menunggu."); load error; saved; not authorized.

## Commits

1. This specification.
2. Public data, signed URLs, `/karya`, `/karya/[id]`.
3. `/karya/baru` and the browser shrinking.
4. `/karya/saya`.
5. `/bem/karya` and the menu item.
6. Acceptance evidence for AC-07 to AC-10 and AC-25.

Each commit stops for review. Each page passes the gate of `docs/design/DESIGN_REVIEW.md`. Browser scripts confirm a delete only when the title in the dialog starts with "[UJI]".
