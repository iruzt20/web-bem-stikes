@AGENTS.md

# Aturan proyek: Web BEM KM STIKes Dharma Husada

Acuan: PRD v1.0 dan dokumen System Design (Phase 3). `TECH_STACK.md` hanya draf, bukan acuan.

## Lingkungan dan rahasia
- Hanya npm. Jangan buat `pnpm-lock.yaml` atau `yarn.lock`.
- Kode hanya terhubung ke project Supabase **testing**. Project produksi tidak disentuh sebelum tahap 6.
- Jangan commit `.env*`. Jangan tulis sandi atau kunci di kode, komentar, atau dokumen. Repo ini publik.
- Jangan pakai `service_role` atau secret key di kode klien. Variabel `NEXT_PUBLIC_*` hanya untuk nilai publik.

## Keamanan dan data
- Otorisasi ada di database: RLS aktif di setiap tabel `public`, operasi alur lewat RPC. Jangan hanya mengandalkan pengecekan di UI.
- Role disimpan di `profiles` (4 role: mahasiswa, pengurus_ormawa, pengurus_bem, super_admin), bukan di `user_metadata`.
- `aspirations` dan `aspiration_senders` terpisah. Staf (termasuk super_admin) tidak punya policy baca ke `aspiration_senders`. Jangan catat isi atau pengirim aspirasi di log.
- Bucket `karya` dan `konsultasi` privat; akses lewat signed URL.
- Kalender: `event_start` (wajib) dan `event_end` (opsional), `timestamptz`, tampil WIB. Jangan pakai `toISOString().slice(0,10)`.
- Skema berubah hanya lewat file di `supabase/migrations/`. Tabel lama di `web_bem_stikes` tidak diubah atau dihapus.

## Cara kerja
- Folder `arsip/` tidak disentuh dan tidak ikut lint atau tsc. Halaman galeri, dokumen, dan struktur disembunyikan.
- Kode auth, RLS, dan unggah file wajib ditinjau manusia sebelum commit.
- Satu langkah, satu commit. Jangan commit atau push tanpa diminta.
- Teks antarmuka berbahasa Indonesia, palet biru yang sudah ada.
- Perintah Supabase CLI ke database jauh wajib memakai --remote (bawaan CLI menarget Docker lokal); jangan jalankan terhadap project produksi sebelum tahap 6.

## Dokumen kerja Phase 4 (ditambahkan di 3.9)
- Aturan kerja agen: baca `docs/AGENT.md` sebelum mengerjakan apa pun.
- Rencana tugas dan gerbang: `docs/PHASE4_PLAN.md`; kerjakan satu tugas per sesi, catat di `docs/PROGRESS.md`.
- Sumber kebenaran: `docs/PRD.md` dan `docs/SYSTEM_DESIGN.md`; pengujian RLS: `docs/UJI_RLS.md`.
