# Uji akses (RLS dan RPC)

Tujuan: membuktikan, bukan mengklaim, bahwa setiap aturan akses di PRD ditegakkan oleh database. Uji dijalankan terhadap project testing memakai sesi tujuh akun uji. Tidak ada `service_role` di uji ini.

## Cara kerja

- Lokasi: `tests/rls/*.test.mjs`, dijalankan dengan `npm run test:rls` (`node --test tests/rls/`). Memakai modul `node:test` dan `node:assert` bawaan Node dan `@supabase/supabase-js` yang sudah terpasang; tidak ada dependency baru.
- Akun: tujuh akun dari prasyarat P2, kredensial di `.env.test.local` (tidak di-commit). Variabel yang dipakai:

| Variabel | Akun |
| --- | --- |
| `TEST_MAHASISWA_A_EMAIL`, `TEST_MAHASISWA_A_PASSWORD` | mahasiswa A |
| `TEST_MAHASISWA_B_EMAIL`, `TEST_MAHASISWA_B_PASSWORD` | mahasiswa B |
| `TEST_ORMAWA_A_EMAIL`, `TEST_ORMAWA_A_PASSWORD` | pengurus ormawa dari ormawa A |
| `TEST_ORMAWA_B_EMAIL`, `TEST_ORMAWA_B_PASSWORD` | pengurus ormawa dari ormawa B |
| `TEST_BEM_1_EMAIL`, `TEST_BEM_1_PASSWORD` | pengurus BEM 1 |
| `TEST_BEM_2_EMAIL`, `TEST_BEM_2_PASSWORD` | pengurus BEM 2 |
| `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD` | super admin |

- Pembantu: `tests/rls/helpers.mjs` membuat klien tamu (hanya anon key) dan klien tiap akun lewat `signInWithPassword`. Satu klien per akun, dipakai ulang di semua uji.
- Data uji diberi awalan `[UJI]` di judul atau isi. Uji membersihkan sendiri sejauh policy mengizinkan; sisanya dibersihkan manusia dengan `supabase/tests/bersihkan_data_uji.sql` (menghapus baris berawalan `[UJI]`, dijalankan manual di SQL editor project testing).
- Sebuah kasus dianggap lulus hanya bila **penolakan** terjadi karena aturan database (kode galat 42501, hasil 0 baris, atau galat RPC dengan kode aplikasi), bukan karena uji salah ketik. Setiap kasus penolakan punya pasangan kasus yang berhasil dengan aktor yang berhak, supaya penolakan tidak lolos hanya karena tabel rusak.
- Kasus keras waktu (batas 24 jam) memakai batas rendah lewat panggilan berulang, bukan menunggu hari.
- Tiap kasus berjudul dengan ID-nya (mis. `test('R-17 ...')`) supaya hasil dapat ditelusuri ke tabel ini.

## Kasus uji

Kolom **Sisi**: "uji" = dijalankan `npm run test:rls`; "SQL" = dijalankan manusia di SQL editor; "manual" = diperiksa manusia di peramban.

### Akun dan profil (Tahap 2)

| ID | Aktor | Aksi | Hasil yang diharapkan | AC | Sisi |
| --- | --- | --- | --- | --- | --- |
| R-01 | tamu | daftar lewat API Auth dengan domain di luar `signup_email_domains` | ditolak 4xx dengan pesan Indonesia | AC-01 | uji |
| R-02 | tamu | daftar dengan domain terdaftar | berhasil; profil terbentuk dengan role `mahasiswa`; role dari metadata pendaftaran diabaikan | AC-02 | uji |
| R-03 | mahasiswa A | ubah `profiles.role` miliknya | ditolak | AC-02 | uji |
| R-04 | mahasiswa A | panggil `ubah_role` | ditolak | AC-02, AC-03 | uji |
| R-05 | super admin | `ubah_role` ke `pengurus_ormawa` tanpa `ormawa_id` | ditolak | AC-02 | uji |
| R-06 | super admin | `ubah_role` valid | berhasil, role berubah seketika | AC-02 | uji |
| R-07 | super admin | turunkan super admin terakhir | ditolak | AC-02 | uji |
| R-08 | mahasiswa A, pengurus BEM 1 | baca `profiles` | mahasiswa hanya baris sendiri; pengurus BEM semua | AC-03 | uji |
| R-09 | tamu | baca `profiles` | tidak ada baris atau ditolak | AC-03 | uji |

### Kalender (Tahap 3.1)

| ID | Aktor | Aksi | Hasil yang diharapkan | AC | Sisi |
| --- | --- | --- | --- | --- | --- |
| R-10 | tamu | baca `calendar_events` | berhasil | AC-04 | uji |
| R-11 | tamu | tambah kegiatan | ditolak | AC-05 | uji |
| R-12 | mahasiswa A, pengurus ormawa A | tambah, ubah, hapus kegiatan | ditolak | AC-05 | uji |
| R-13 | pengurus BEM 1 | tambah, ubah, hapus kegiatan | berhasil | AC-05 | uji |
| R-14 | pengurus BEM 1 | `event_end` lebih awal dari `event_start`; judul kosong | ditolak oleh constraint | AC-06 | uji |

### Karya (Tahap 3.2)

| ID | Aktor | Aksi | Hasil yang diharapkan | AC | Sisi |
| --- | --- | --- | --- | --- | --- |
| R-20 | tamu | tambah karya | ditolak | AC-08 | uji |
| R-21 | mahasiswa A | tambah karya dengan status `disetujui` | ditolak atau dipaksa menjadi `menunggu` | AC-08 | uji |
| R-22 | mahasiswa A | kirim karya ke-6 dalam 24 jam | ditolak | AC-08 | uji |
| R-23 | tamu | baca `works` | hanya `disetujui` | AC-09 | uji |
| R-24 | mahasiswa A | baca `works` | disetujui, ditambah miliknya sendiri | AC-09 | uji |
| R-25 | mahasiswa A | ubah `status` karya sendiri | ditolak | AC-10 | uji |
| R-26 | mahasiswa A | ubah dan hapus karya sendiri | berhasil saat `menunggu` atau `ditolak`; ditolak saat `disetujui` | AC-09 | uji |
| R-27 | mahasiswa A, pengurus ormawa A, pengurus BEM 1 | `review_karya` | ditolak untuk dua yang pertama; berhasil untuk pengurus BEM; tolak tanpa alasan ditolak | AC-10 | uji |
| R-28 | mahasiswa A | unggah ke bucket `karya` | path sendiri berhasil; path milik B ditolak; `.exe`, `.svg`, WebP, dan di atas 2 MB ditolak | AC-07 | uji |
| R-29 | tamu | baca file bucket `karya` | ditolak; karya `menunggu` tidak terjangkau lewat URL apa pun | AC-09 | uji |

### Aspirasi (Tahap 3.3)

| ID | Aktor | Aksi | Hasil yang diharapkan | AC | Sisi |
| --- | --- | --- | --- | --- | --- |
| R-30 | tamu | `kirim_aspirasi` | ditolak | AC-11 | uji |
| R-31 | mahasiswa A | `kirim_aspirasi` | isi kurang dari 10 atau lebih dari 2.000 karakter ditolak; valid berhasil; kiriman ke-6 dalam 24 jam ditolak | AC-11 | uji |
| R-32 | mahasiswa A | insert langsung ke `aspirations` atau `aspiration_senders` | ditolak | AC-11 | uji |
| R-33 | pengurus BEM 1, super admin | baca `aspiration_senders` | 0 baris | AC-12 | uji |
| R-34 | pengurus BEM 1 | baca semua `aspirations`; ubah status dan tanggapan; ubah isi | dua yang pertama berhasil; ubah isi ditolak | AC-13 | uji |
| R-35 | mahasiswa A dan B | baca `aspirations` | masing-masing hanya melihat miliknya, B tidak melihat milik A | AC-14 | uji |
| R-36 | tamu | baca `aspirations` | 0 baris | AC-14 | uji |
| R-37 | (skema) | cek kolom `aspirations` | tidak ada kolom pengirim, dan `aspiration_senders` tidak punya kolom waktu | AC-12 | SQL |

### Konsultasi (Tahap 3.4)

| ID | Aktor | Aksi | Hasil yang diharapkan | AC | Sisi |
| --- | --- | --- | --- | --- | --- |
| R-40 | mahasiswa A | baca `consultations`, `consultation_events`; panggil RPC konsultasi | 0 baris; RPC ditolak | AC-15 | uji |
| R-41 | pengurus ormawa A dan B | baca `consultations` | masing-masing hanya milik ormawanya | AC-24 | uji |
| R-42 | pengurus ormawa A | `ajukan_konsultasi` | valid berhasil dengan status `submitted`; file di path ormawa lain, tanpa file, atau kategori non-konsultasi ditolak; ke-6 dalam 24 jam ditolak | AC-16 | uji |
| R-43 | pengurus BEM 1 dan 2 | `mulai_review` bersamaan (`Promise.all`) | tepat satu berhasil; satu lagi `sudah_diambil`; reviewer terkunci pada yang berhasil | AC-17 | uji |
| R-44 | pengurus BEM 2 (bukan reviewer), BEM 1 (reviewer) | `putuskan_konsultasi` | BEM 2 ditolak; `rejected` tanpa catatan atau tanpa PDF feedback ditolak; `approved` tanpa keduanya berhasil | AC-18 | uji |
| R-45 | pengurus ormawa A, B | `resubmit_konsultasi` | ke-1 sampai ke-3 berhasil dan kembali ke `review` dengan reviewer sama; ke-4 ditolak; pada item `review` atau `approved` ditolak; oleh ormawa B ditolak | AC-19 | uji |
| R-46 | semua role | ubah item `approved` (langsung atau lewat RPC mana pun) | ditolak | AC-20 | uji |
| R-47 | semua role | tambah, ubah, hapus `consultation_events` langsung; baca riwayat | tulis langsung ditolak; riwayat memuat semua versi file, keputusan, catatan, waktu; file lama tidak tertimpa | AC-21 | uji |
| R-48 | super admin, pengurus BEM 1 | `lepas_reviewer` | super admin berhasil (status `submitted`, tercatat di riwayat); pengurus BEM ditolak | AC-23 | uji |
| R-49 | mahasiswa A, pengurus ormawa B, pengurus ormawa A | baca dan tulis file bucket `konsultasi` | dua yang pertama ditolak; ormawa pemilik berhasil lewat signed URL; ubah dan hapus file ditolak untuk semua | AC-21 | uji |

### Umum

| ID | Pemeriksaan | Hasil yang diharapkan | AC | Sisi |
| --- | --- | --- | --- | --- |
| R-60 | `has_table_privilege` untuk `anon` dan `authenticated` pada tabel `public` | INSERT, UPDATE, DELETE hanya ada di tabel dan kolom yang memang boleh ditulis klien | AC-03 | SQL |
| R-61 | `pg_class.relrowsecurity` untuk semua tabel `public` | semuanya aktif | AC-03 | SQL |
| R-62 | `has_function_privilege` untuk `anon` pada semua RPC dan fungsi bantu | tidak ada `EXECUTE` selain yang sengaja (mis. `is_admin()` sementara) | AC-03 | SQL |
| R-63 | `git grep -i service_role -- app lib src components` | kosong | AC-26 | manual |
| R-64 | tab Network di peramban pada halaman publik | tidak ada kunci selain anon key; tidak ada secret di bundel klien | AC-26 | manual |

## Berkas SQL pendukung (dibuat agen)

`supabase/tests/audit_hak.sql` berisi kueri R-37 dan R-60 sampai R-62 dalam bentuk yang hasilnya dapat ditempel manusia. `supabase/tests/bersihkan_data_uji.sql` menghapus baris berawalan `[UJI]` dari tabel yang ditulis uji. Keduanya hanya dijalankan manusia di project testing.

## Aturan

- Kasus ditulis bersama fitur yang diuji (di tugas yang sama), bukan sesudahnya.
- Kasus yang gagal tidak dihapus atau dilonggarkan agar lulus. Perbaiki policy atau fungsi, bukan ujinya, kecuali ujinya salah dan alasannya dicatat di `docs/PROGRESS.md`.
- Temuan kebocoran menahan tugas itu sampai diperbaiki dan seluruh suite dijalankan ulang.
