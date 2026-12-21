# Rencana Phase 4 (pembangunan)

Dikerjakan Claude Code, satu tugas satu commit, di cabang `migrasi-b`, hanya terhubung ke project testing. Aturan kerja: `docs/AGENT.md`. Rancangan: `docs/SYSTEM_DESIGN.md`. Perilaku: `docs/PRD.md`. Uji akses: `docs/UJI_RLS.md`.

Kolom **Tinjau**: "Ya" berarti agen berhenti setelah tugas selesai dan menunggu manusia sebelum melanjutkan. Semua tugas yang menyentuh migrasi berhenti dulu sebelum `db push`.

Gerbang standar (lint, tsc, build, gen:types setelah migrasi, `migration list --remote` cocok) berlaku di setiap tugas dan tidak diulang di tabel.

## Prasyarat dari manusia

Agen tidak boleh membuat atau menebak hal-hal ini. Manusia menyediakannya sebelum tugas yang membutuhkannya, dan menulis "siap" di sesi.

| Kode | Yang disediakan | Dibutuhkan oleh |
| --- | --- | --- |
| P1 | Daftar 13 ormawa (nama dan kode singkat) dan satu baris BEM, dalam bentuk daftar teks | T2.1 |
| P2 | Tujuh akun uji di project testing, dibuat lewat dashboard (Authentication, Add user, auto-confirm): mahasiswa A, mahasiswa B, pengurus ormawa A, pengurus ormawa B, pengurus BEM 1, pengurus BEM 2, super admin. Role dan ormawa diatur manusia lewat SQL editor. Alamat memakai domain yang ada di `signup_email_domains`. | T2.5 dan semua uji akses |
| P3 | Berkas `.env.test.local` berisi alamat dan sandi tujuh akun uji (tidak di-commit; manusia memeriksa `git check-ignore .env.test.local`) | semua uji akses |
| P4 | Akun Cloudflare Turnstile (site key dan secret). Secret dimasukkan ke Supabase Auth (CAPTCHA); site key ke `NEXT_PUBLIC_TURNSTILE_SITE_KEY` di `.env.local` dan di Vercel | T2.4 |
| P5 | Before User Created hook diaktifkan di dashboard (Authentication, Hooks) mengarah ke fungsi yang dibuat T2.2 | T2.2 |
| P6 | Site URL dan Redirect URLs project testing diisi (localhost dan alamat Vercel preview) | T2.4 |
| P7 | Persetujuan teks kebijakan privasi oleh BEM (agen hanya membuat draf berlabel DRAF) | T3.5.2 |

## Tahap 2: akun dan sesi

| ID | Hasil | Gerbang khusus | Tinjau |
| --- | --- | --- | --- |
| T2.1 | Migrasi fondasi akun: tabel `ormawa`, `categories`, `signup_email_domains`; `profiles` diubah (role empat nilai, `email`, `nama_lengkap`, `ormawa_id`, `updated_at`); `app_role()`, `app_ormawa()`; `is_admin()` dijadikan pembungkus (`pengurus_bem` atau `super_admin`); trigger `handle_new_user` dan fungsi cadangan `pastikan_profil()`; RLS dan grant; data awal ormawa, kategori, dan domain (`utb-univ.ac.id`, `gmail.com`) | Migrasi berjalan di database kosong; R-08, R-09; role dari metadata pendaftaran diabaikan | Ya |
| T2.2 | Migrasi fungsi hook Before User Created yang menolak domain di luar `signup_email_domains` dengan galat 4xx dan pesan Indonesia | Setelah P5: R-01 dan R-02 lulus lewat API Auth langsung | Ya |
| T2.3 | Klien Supabase berbasis cookie (`@supabase/ssr`): klien peramban, klien server, `proxy.ts` yang memanggil `getClaims()`. Klien lama tetap ada agar halaman lama tidak patah | `npm run build` hijau; halaman `/kegiatan`, `/karya`, `/aspirasi` lama tetap tampil; tidak ada `getSession()` untuk keputusan identitas di server | Ya |
| T2.4 | Halaman `/daftar` dan `/masuk`, route `/auth/confirm` (verifikasi token email), tombol keluar, widget Turnstile, pesan galat Indonesia (domain ditolak, sandi lemah, batas laju, email belum terkonfirmasi) | Alur penuh manual berhasil: daftar, email konfirmasi tiba, klik tautan, masuk, keluar; AC-01 menampilkan pesan jelas | Ya |
| T2.5 | Migrasi RPC `ubah_role` dan policy `profiles`; halaman `/admin/pengguna` (daftar akun, ubah role dan ormawa) | R-03, R-04, R-05, R-06, R-07; AC-02 | Ya |
| T2.6 | Pelindung rute: pembantu `requireRole()` untuk Server Components dan Route Handler; `proxy.ts` mengalihkan tamu ke `/masuk` dan role yang salah ke beranda; item menu menyesuaikan role | Manual dengan empat role: halaman `/bem` dan `/admin/*` tertutup bagi role yang tidak berhak; AC-03 untuk sisi tampilan | Ya |
| T2.7 | Gerbang Tahap 2: `npm run test:rls` (kasus tahap 2), `supabase/tests/audit_hak.sql` disiapkan untuk dijalankan manusia, ringkasan di `docs/PROGRESS.md` | Semua R tahap 2 hijau; audit hak dijalankan manusia dan dilampirkan | Ya |

Kerangka uji (`tests/rls/`, skrip `npm run test:rls`, pembantu masuk sebagai tiap akun) dibuat di T2.1 dan diperluas di setiap tugas berikutnya. Pakai `node:test` bawaan Node, tanpa dependency baru.

## Tahap 3: fitur satu per satu

Urutan tetap: Kalender, Karya, Aspirasi, Konsultasi, lalu bagian umum. Tiap fitur memakai pola lima langkah: migrasi dan RLS, uji akses, endpoint, antarmuka, gerbang AC. Fitur berikutnya tidak dimulai sebelum gerbang fitur sebelumnya lulus dan manusia berkata lanjut.

### 3.1 Kalender kegiatan (AC-04 sampai AC-06)

| ID | Hasil | Gerbang khusus | Tinjau |
| --- | --- | --- | --- |
| T3.1.1 | Migrasi: `calendar_events` dibangun ulang (id uuid, `event_start` dan `event_end` timestamptz, `lokasi`, `penyelenggara_id`, `dibuat_oleh`, check `event_end` kosong atau tidak lebih awal dari `event_start`); policy: publik baca, hanya `pengurus_bem` dan `super_admin` menulis; `seed.sql` diperbarui | R-10 sampai R-14 | Ya |
| T3.1.2 | Modul waktu WIB (`lib/waktu.ts`), endpoint `/api/kegiatan` (POST, PATCH, DELETE), halaman `/kegiatan`, `/kegiatan/[id]`, `/bem/kegiatan`; komponen kalender lama dipakai ulang lewat adaptor | Tiga kasus tampil benar: tanpa `event_end`, lintas hari, pukul 00.30 WIB; form menolak judul, tanggal, lokasi, atau penyelenggara kosong; AC-04, AC-05, AC-06 | Ya |

### 3.2 Karya mahasiswa (AC-07 sampai AC-10)

| ID | Hasil | Gerbang khusus | Tinjau |
| --- | --- | --- | --- |
| T3.2.1 | Migrasi: `works` struktur baru (`pengunggah_id`, `judul`, `deskripsi`, `category_id`, `kontributor`, `isi_puisi`, `media_path`, `status`, `alasan_penolakan`, `reviewed_by`, `reviewed_at`); bucket `karya` privat (PNG dan JPG, 2 MB); policy tabel dan storage; trigger batas 5 per akun per 24 jam dan status awal dipaksa `menunggu`; RPC `review_karya` | R-20 sampai R-29 | Ya |
| T3.2.2 | Modul storage tipis; pemeriksa isi file (tanda awal PNG dan JPG, bukan ekstensi atau tipe dari browser); perkecil gambar di peramban sebelum unggah (sisi terpanjang 1.600 px); endpoint `POST /api/karya` (multipart), `PATCH` dan `DELETE /api/karya/[id]`, `POST /api/karya/[id]/review`; edit karya Ditolak mengembalikan status ke `menunggu` | `.exe`, `.svg`, WebP, file di atas 2 MB, dan path milik orang lain ditolak; bila RPC gagal setelah unggah, file dibersihkan | Ya |
| T3.2.3 | Halaman `/karya` (hanya yang disetujui), `/karya/[id]`, `/karya/baru`, `/karya/saya`, `/bem/karya` | AC-07, AC-08, AC-09, AC-10; AC-25 untuk halaman ini | Ya |

### 3.3 Aspirasi (AC-11 sampai AC-14)

| ID | Hasil | Gerbang khusus | Tinjau |
| --- | --- | --- | --- |
| T3.3.1 | Migrasi: `aspirations` (tanpa kolom pengirim) dan `aspiration_senders` (tanpa kolom waktu); RPC `kirim_aspirasi` (isi 10 sampai 2.000 karakter, batas 5 per 24 jam, dua baris dalam satu transaksi); policy; kolom `author_name`, `author_email`, `anonymous` hilang | R-30 sampai R-37; R-37 membuktikan tidak ada kolom pengirim di `aspirations` | Ya |
| T3.3.2 | Endpoint `POST /api/aspirasi`, `PATCH /api/aspirasi/[id]` (status dan tanggapan); halaman `/aspirasi/baru`, `/aspirasi/saya`, `/bem/aspirasi`; halaman `/aspirasi` lama diganti penjelasan dan tautan (aspirasi tidak pernah tampil publik); catatan batas anonimitas tampil di form | AC-11, AC-12, AC-13, AC-14; log aplikasi tidak memuat isi atau ID pengguna | Ya |

### 3.4 Konsultasi organisasi (AC-15 sampai AC-24)

| ID | Hasil | Gerbang khusus | Tinjau |
| --- | --- | --- | --- |
| T3.4.1 | Migrasi: `consultations` dan `consultation_events` (hanya bisa ditambah); bucket `konsultasi` privat (PDF dan DOCX 3 MB); policy tabel dan storage | R-40, R-41, R-47 (bagian hak), R-49 | Ya |
| T3.4.2 | Migrasi RPC `ajukan_konsultasi`, `mulai_review`, `putuskan_konsultasi` (mulai_review atomik lewat satu UPDATE bersyarat) | R-42, R-43, R-44, R-46 | Ya |
| T3.4.3 | Endpoint dan halaman alur inti: `/konsultasi`, `/konsultasi/baru`, `/konsultasi/[id]`, tombol Review yang menjadi nonaktif, keputusan Approved atau Rejected dengan catatan; pemeriksa isi file PDF dan DOCX (DOCX hanya diunduh) | AC-15, AC-16, AC-17, AC-18 | Ya |
| T3.4.4 | Migrasi RPC `resubmit_konsultasi`; halaman Riwayat per item (semua versi file, keputusan, catatan, waktu) | R-45, R-47 (bagian isi); AC-19, AC-20, AC-21 | Ya |
| T3.4.5 | File feedback PDF dari BEM; tampilan PDF per halaman di peramban memakai `react-pdf` (sudah terpasang); endpoint `GET /api/konsultasi/[id]/file/[eventId]` yang memeriksa hak lalu mengalihkan ke signed URL 60 detik | AC-22 (sticky note diuji saat UAT); mahasiswa dan ormawa lain tidak dapat membuka file | Ya |
| T3.4.6 | Migrasi RPC `lepas_reviewer`; tombol di antarmuka Super Admin | R-48; AC-23, AC-24 | Ya |

Cadangan pemangkasan bila waktu mepet, berurutan (hanya atas persetujuan manusia): file feedback BEM menjadi catatan teks saja (lewati T3.4.5), lalu riwayat menjadi hanya versi terakhir.

### 3.5 Bagian umum

| ID | Hasil | Gerbang khusus | Tinjau |
| --- | --- | --- | --- |
| T3.5.1 | Beranda baru (hero, kegiatan terdekat, karya terbaru yang disetujui), `/bem` dengan antrean (konsultasi `submitted`, karya `menunggu`, aspirasi `diterima`), `/admin/kategori` | AC-27 | Ya |
| T3.5.2 | `/kebijakan-privasi` (draf berlabel DRAF, menunggu P7), `GET /api/health` (membaca satu baris publik), header keamanan (CSP dasar, `nosniff`, `frame-ancestors 'none'`, Referrer-Policy) | Header terlihat di respons; CSP tidak merusak halaman | Ya |
| T3.5.3 | Sapu responsif 360 px, keadaan kosong, pemuatan, dan pesan galat di semua halaman baru | AC-25 | Tidak |

## Tahap 4: cabut jalur lama

| ID | Hasil | Gerbang khusus | Tinjau |
| --- | --- | --- | --- |
| T4.1 | Hapus `app/api/admin/moderate`, `src/hooks/use-admin-session.ts`, klien `service_role` di `lib/supabase/server.ts`, variabel `SUPABASE_SERVICE_ROLE_KEY` dari `.env.example`, dan kode Resend | `git grep -i service_role -- app lib src components` kosong; AC-26; build, tsc, lint hijau | Ya |
| T4.2 | Migrasi pembersihan: hapus `is_admin()` dan policy lama, lepas bucket `works-files` di testing; `gen:types` ulang | Suite uji akses penuh hijau | Ya |
| T4.3 | Gerbang Phase 4: jalankan seluruh `npm run test:rls`, siapkan `audit_hak.sql`, buat tabel status AC-01 sampai AC-27 (lulus, gagal, atau manual-UAT) di `docs/PROGRESS.md` | Tidak ada AC bertanda gagal | Ya |

## Di luar Phase 4

Migrasi ke produksi (pemindahan tabel lama ke schema `arsip_lama`, `profiles` dimigrasi di tempat, pencabutan policy unggah anon di bucket lama), UAT, dan akun SMTP khusus BEM adalah Phase 5 dan 6. Agen tidak mengerjakannya.
