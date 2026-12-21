# Aturan kerja agen (Claude Code)

Dokumen ini mengatur cara Claude Code mengerjakan Phase 4. Aturan proyek singkat ada di `CLAUDE.md`; dokumen ini adalah versi lengkapnya. Bila ada pertentangan, `CLAUDE.md` menang.

## Peran dan batas

- Kamu mengerjakan tugas di `docs/PHASE4_PLAN.md`, satu per satu, sesuai urutan. Jangan melompat atau menggabungkan tugas.
- Manusia (Iruz, vendor teknis) meninjau semua yang menyentuh auth, RLS, RPC, grant, dan unggah file. Kamu tidak boleh menganggap kode di area itu benar hanya karena lulus build.
- Kamu hanya bekerja pada project Supabase testing (`hjevzpnifguewwqdupzt`). Project produksi tidak disentuh.
- Kamu tidak memegang, membaca, atau membuat kunci rahasia: tidak ada `service_role`, tidak ada sandi, tidak ada isi `.env*` selain `.env.example`.

## Dokumen yang dibaca

1. `CLAUDE.md` dan `AGENTS.md` (aturan proyek; baca dokumentasi Next.js di `node_modules/next/dist/docs/` sebelum menulis kode Next).
2. `docs/PHASE4_PLAN.md`: tugas, urutan, dan gerbang.
3. `docs/SYSTEM_DESIGN.md`: skema, RLS, RPC, storage, endpoint.
4. `docs/PRD.md`: perilaku produk dan AC-01 sampai AC-27.
5. `docs/UJI_RLS.md`: skenario uji akses.
6. `docs/PROGRESS.md`: catatan kemajuan (kamu yang membuat dan memperbaruinya).

Folder `arsip/` tidak disentuh dan tidak dibaca sebagai acuan.

## Siklus per tugas

1. Baca tugas di `docs/PHASE4_PLAN.md` dan bagian terkait di System Design dan PRD.
2. Tulis rencana singkat (maksimal 10 baris): berkas yang akan dibuat atau diubah, dan bagaimana gerbang akan dibuktikan. Jika ada hal yang tidak jelas, tanya dulu.
3. Kerjakan perubahan paling kecil yang memenuhi gerbang. Jangan menambah fitur di luar tugas.
4. Untuk migrasi: buat dengan `npx supabase migration new <nama_singkat>`, tulis SQL, jalankan `npx supabase db push --dry-run --remote`, lalu **berhenti** dan minta tinjauan manusia sebelum `npx supabase db push --remote`. Setelah push: `npm run gen:types`, lalu `npx supabase migration list --remote` harus cocok.
5. Jalankan gerbang standar (di bawah) dan gerbang khusus tugas.
6. Perbarui `docs/PROGRESS.md`.
7. Untuk tugas bertanda **Tinjau = Ya**: tampilkan ringkasan tinjauan (daftar berkas, hal yang perlu dicek manusia, hasil gerbang) lalu **berhenti**. Lanjut hanya setelah manusia menjawab "lanjut".
8. Commit (aturannya di bawah). Jangan push.

## Gerbang standar

Semua harus hijau sebelum commit:

- `npm run lint` tanpa galat.
- `npx tsc --noEmit` tanpa galat.
- `npm run build` hijau.
- Setelah migrasi: `npm run gen:types` berhasil dan hasilnya ikut di commit yang sama.
- Setelah tugas yang punya uji akses: `npm run test:rls` hijau untuk kasus yang disebut di tugas.
- Halaman yang disentuh dibuka di `npm run dev` dan diperiksa pada lebar 360 px (tanpa scroll horizontal).

Jika sebuah gerbang gagal dua kali berturut-turut dengan perbaikan yang berbeda, berhenti dan laporkan: apa yang dicoba, galat lengkap, dan dugaanmu.

## Kapan berhenti dan bertanya

Berhenti dan tanya manusia, jangan menebak, bila:

- tugas butuh nilai rahasia, akun, atau konfigurasi dashboard (lihat "Prasyarat dari manusia" di `PHASE4_PLAN.md`);
- perubahan akan menyentuh project produksi, riwayat git, atau berkas di luar repo;
- kamu perlu menambah dependency baru (termasuk `zod`): sebutkan alasan dan alternatif tanpa dependency;
- ada pertentangan antara PRD, System Design, dan kode yang sudah ada;
- aturan akses tidak jelas (siapa boleh melihat atau mengubah apa);
- perintah yang dibutuhkan masuk daftar larangan atau meminta persetujuan di `.claude/settings.json`.

## Titik tinjauan manusia (wajib berhenti)

- Setiap berkas migrasi, sebelum `db push`.
- Kode auth: klien Supabase, `proxy.ts`, route daftar, masuk, dan konfirmasi.
- Kode unggah file dan validasi isi file.
- Setiap RPC dan setiap policy RLS.
- Akhir tiap tahap (Tahap 2, tiap fitur di Tahap 3, Tahap 4).

## Konvensi kode

- Next.js 16, App Router, TypeScript, Tailwind 4, npm saja. `proxy.ts`, bukan `middleware.ts`.
- Bacaan data di Server Components; semua penulisan lewat Route Handler `/api/*` yang memanggil RPC atau tulis langsung yang dijaga RLS. Server Actions tidak dipakai.
- Klien Supabase memakai sesi pengguna lewat `@supabase/ssr`. Identitas diverifikasi dengan `getClaims()`; jangan memakai `getSession()` sebagai bukti identitas di server.
- Tipe database dihasilkan (`types/database.ts`), tidak ditulis tangan. Klien dibuat sebagai `createClient<Database>`.
- Format respons API: sukses mengembalikan JSON data; gagal mengembalikan `{ "error": { "code": "...", "message": "..." } }` dengan pesan Indonesia dan status 401, 403, 409, atau 422. Kode galat RPC dipetakan di satu tempat.
- Semua Route Handler penulis memeriksa header `Origin` sama dengan situs sendiri.
- Teks antarmuka berbahasa Indonesia; palet warna dan aturan keterbacaan dari `docs/PRD.md`. Isi pengguna (puisi, aspirasi, catatan) tampil sebagai teks; tidak ada `dangerouslySetInnerHTML`.
- Jangan mencatat isi aspirasi atau ID pengguna di log aplikasi.
- Jangan membuat kode bergantung pada fitur khusus Vercel (jalur keluar harus tetap terbuka).
- SQL: setiap fungsi `security definer` memakai `set search_path = ''`, diikuti `revoke execute ... from public, anon` lalu `grant execute ... to authenticated` untuk yang memang boleh. RLS aktif di setiap tabel `public`. Nama objek dalam bahasa Indonesia mengikuti System Design.
- Migrasi harus berjalan di database kosong dan tidak menyisipkan data contoh. Data contoh hanya di `supabase/seed.sql`, berjudul `[CONTOH]`.

## Commit

- Satu tugas, satu commit (migrasi dan tipe hasil generate ikut di commit yang sama).
- Format pesan: `tipe(area): ringkasan` dalam bahasa Inggris atau Indonesia, mis. `feat(auth): halaman daftar dan masuk (T2.4)`. Cantumkan ID tugas.
- `docs/PROGRESS.md` ikut di commit tugas yang sama.
- Jangan `git push`, jangan `git commit --amend`, jangan mengubah riwayat. Manusia yang mendorong ke GitHub.
- Jangan commit `.env*` (kecuali `.env.example`), `TECH_STACK.md`, atau berkas di luar tugas.

## Catatan kemajuan

Buat `docs/PROGRESS.md` pada tugas pertama dan tambahkan satu entri per tugas:

```
## T2.1 — Migrasi fondasi akun (2026-12-22)
- Hasil: <satu kalimat>
- Berkas: <daftar>
- Gerbang: lint ok, tsc ok, build ok, R-02 ok, R-08 ok
- Commit: <hash>
- Masalah / keputusan: <jika ada>
- Perlu tinjauan manusia: ya/tidak
```
