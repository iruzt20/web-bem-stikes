# System Design (versi kerja untuk pengembangan)

Turunan dari "System Design v0.1 — Aplikasi Web BEM" per 21 Des 2026, sudah disesuaikan dengan keputusan terbaru. Kata "saya" dan "Anda" di dokumen ini berasal dari percakapan vendor dengan pemilik proyek (Iruz); bacalah sebagai "vendor" dan "manusia". Bila ada pertentangan: tabel **Perubahan sejak v0.1** di bawah menang atas isi lain, dan `docs/PRD.md` menang atas dokumen ini untuk perilaku produk.

## Keadaan basis data saat ini (project testing)

Hasil migrasi `0001` (baseline halaman aktif) dan `0002` (grant `is_admin` ke `anon`). Skema ini **masih bentuk lama** dan harus diubah oleh migrasi baru sesuai rancangan di bawah.

| Objek | Keadaan sekarang | Yang harus terjadi |
| --- | --- | --- |
| `profiles` | kolom `id`, `display_name`, `role` (check `student` atau `admin`), `created_at`; 0 baris | role empat nilai, `email`, `nama_lengkap`, `ormawa_id`, `updated_at`, trigger pembuat profil (tahap 2) |
| `calendar_events` | `id` text, `event_date` date, `event_time` text, `title`, `category`, `description`, `created_by`; 4 baris `[CONTOH]` | `id` uuid, `event_start` dan `event_end` timestamptz, lokasi, penyelenggara (tahap 3, kalender) |
| `works` | `title`, `author_name`, `author_email`, `category`, `file_path`, status `pending` `approved` `rejected`, `admin_note`; 2 baris `[CONTOH]`; insert terbuka untuk anon | struktur baru tanpa data pribadi teks biasa, login wajib, bucket baru (tahap 3, karya) |
| `aspirations` | `author_name`, `anonymous`, `category`, `target_unit`, `message`, status `pending` `approved` `rejected`; 2 baris `[CONTOH]`; insert terbuka | dipisah menjadi `aspirations` dan `aspiration_senders` (tahap 3, aspirasi) |
| Bucket | `works-files` privat, 5 MB, unggah terbuka untuk anon | bucket `karya` dan `konsultasi` privat; `works-files` dilepas di tahap 4 |
| Fungsi | `is_admin()` (role `admin`), dapat dieksekusi `anon` dan `authenticated` | wrapper sementara (`pengurus_bem` atau `super_admin`), dihapus di tahap 4 |
| Belum ada | `ormawa`, `categories`, `signup_email_domains`, `consultations`, `consultation_events`, semua RPC | dibuat bertahap di Phase 4 |

Data di project testing hanya `[CONTOH]` dan boleh dibangun ulang. Tabel `works`, `aspirations`, dan `calendar_events` di **produksi** tetap dipertahankan sampai tahap 6 (dipindah ke schema `arsip_lama`), jadi migrasi harus bisa dijalankan di database kosong maupun di database yang masih berisi skema lama.

## Perubahan sejak v0.1

| No | Topik | Ketentuan yang berlaku |
| --- | --- | --- |
| 1 | Nama tabel domain | `signup_email_domains` (bukan `allowed_email_domains`); `events` di dokumen sama dengan `calendar_events` di kode |
| 2 | Variabel env | `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`; tidak ada kunci lain di klien |
| 3 | Unggah file | Lewat Route Handler, maks. 3 MB; batas Vercel Hobby 4,5 MB sudah diverifikasi |
| 4 | Storage | Hanya Supabase Storage; Cloudflare R2 tidak dipakai |
| 5 | Domain email | Daftar fleksibel di `signup_email_domains` (kampus, `utb-univ.ac.id`, `gmail.com`); CAPTCHA wajib saat pendaftaran |
| 6 | Email | Resend nonaktif; email autentikasi lewat SMTP Gmail (500 per hari), batas email Supabase 30 per jam dapat diubah di dashboard |
| 7 | Hosting | Vercel Hobby; Production Branch `main`, pekerjaan di `migrasi-b` menjadi Preview (butuh login Vercel); tanpa fitur khusus Vercel |
| 8 | Role | `profiles.role` bertipe `text` dengan check, bukan enum |
| 9 | Pelaksana | Phase 4 dikerjakan Claude Code; aturan kerjanya di `docs/AGENT.md`, urutannya di `docs/PHASE4_PLAN.md` |

## Ringkasan keputusan

Next.js 16 di Vercel melayani tampilan dan API, Supabase menyimpan akun, data, dan file; semua aturan akses ditegakkan di database lewat RLS dan fungsi atomik, bukan hanya di UI.

1. **Satu jalur tulis.** Semua perubahan data lewat Route Handler `/api/*` yang memanggil fungsi database (RPC). Klien tidak punya hak tulis langsung pada tabel konsultasi, aspirasi, dan hasil review.
2. **Tanpa service role key di aplikasi.** Semua query memakai sesi pengguna, jadi RLS selalu berlaku dan satu kebocoran key tidak membuka seluruh data.
3. **Anonimitas aspirasi di struktur data.** Identitas pengirim ada di tabel terpisah yang tidak punya policy baca untuk Pengurus BEM maupun Super Admin.
4. **Review konsultasi atomik.** Status dan reviewer berubah lewat satu `UPDATE` bersyarat dalam fungsi database, sehingga dua klik bersamaan tidak bisa sama-sama berhasil.
5. **File di dua bucket privat** (`karya`, `konsultasi`), diakses lewat signed URL berumur pendek. File tidak pernah ditimpa.
6. **Domain email dibatasi di database** lewat tabel `signup_email_domains` dan Before User Created hook, jadi perubahan domain yang boleh mendaftar cukup mengubah data.
7. **Sesi login** lewat `@supabase/ssr` dan `proxy.ts` (nama baru `middleware.ts` di Next.js 16).

**Perubahan dari yang saya sampaikan sebelumnya**

- **Unggah file lewat Route Handler**, bukan langsung dari browser. Batas 3 MB muat di batas request hosting gratis (diverifikasi 21 Des: batas 4,5 MB per request), dan server bisa memeriksa isi file sebelum disimpan.
- **Edit karya yang Ditolak** mengembalikan status ke Menunggu agar ditinjau ulang. Ini melengkapi asumsi PRD bahwa karya Ditolak hanya bisa dikirim baru.
- **Retensi sejak submit** berisiko menghapus file item yang masih berjalan; usulan penanganannya ada di bagian Risiko.


## Arsitektur sistem

Browser hanya berbicara dengan Next.js, dan Next.js berbicara dengan Supabase memakai sesi pengguna, sehingga RLS di Postgres berlaku pada setiap query.

`proxy.ts` menyegarkan sesi di setiap request. Server Components membaca data dan membuat signed URL file; Route Handlers menulis data, menerima unggahan, dan memeriksa isi file sebelum disimpan. Environment variable yang dipakai hanya `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY`; keduanya aman tampil di browser karena akses sebenarnya dijaga RLS.

## Keputusan teknis dan alternatif

Setiap pilihan di bawah dipilih karena paling sederhana dan paling aman untuk pengembang yang belum pernah men-deploy dari nol, dengan waktu terbatas.

| Keputusan | Dipilih | Alternatif yang ditolak | Alasan |
| --- | --- | --- | --- |
| Akses data | Query dengan sesi pengguna + RLS | Query dengan service role key di server | Satu kesalahan kode tidak membuka seluruh data; tidak ada key sakti yang bisa bocor |
| Aksi kritis (review, resubmit, aspirasi) | Fungsi database (RPC) atomik | Beberapa query berurutan dari Next.js | Kondisi balapan hilang dan aturan tidak bisa dilewati lewat API |
| Mekanisme tulis | Route Handler `/api/*` | Server Actions | Bisa diuji dengan Postman, sesuai kebiasaan Anda; biaya kode sedikit lebih besar |
| Unggah file | Lewat Route Handler (maks. 3 MB) | Langsung dari browser ke Storage | Server dapat memeriksa isi file; tidak ada file yatim bila database gagal |
| Bucket file | Dua bucket privat + signed URL | Bucket publik untuk karya | Karya yang belum disetujui tidak boleh terjangkau lewat URL |
| Pembatasan domain | Before User Created hook + tabel domain | Cek hanya di form | Cek di form mudah dilewati dengan memanggil API Auth langsung |
| Rate limit | Hitungan per akun per hari di fungsi database | Layanan rate limit eksternal | Semua pengirim sudah login; tanpa akun, key, atau biaya tambahan |
| Role | Kolom `role` di `profiles` | Custom claim di JWT | Perubahan role langsung berlaku tanpa menunggu token baru |

**Konsekuensi yang perlu diketahui**

- Route Handler untuk unggahan memakan sumber daya Vercel dan terikat batas ukuran request (batas Hobby 4,5 MB; file maks. 3 MB muat).
- Dengan RLS, kesalahan policy berdampak langsung ke keamanan, sehingga setiap policy punya pengujian di fase testing (AC-03, AC-12, AC-20).
- Fungsi database lebih sulit di-debug daripada kode TypeScript; error dikembalikan dengan kode yang jelas dan dicatat di log.

## Model data

Sepuluh tabel aplikasi, sembilan di antaranya digambar; satu-satunya hubungan yang sengaja disembunyikan dari pengurus adalah antara aspirasi dan pengirimnya.

`aspirations` dan `aspiration_senders` dipisah agar pengurus BEM dapat membaca isi aspirasi tanpa pernah memiliki jalur ke identitas pengirim. Tabel `signup_email_domains` (daftar domain email yang boleh mendaftar) tidak digambar karena berdiri sendiri.

## Skema tabel

Semua tabel memakai kunci `uuid` acak (bukan berurutan) dan waktu `timestamptz`; tampilan memakai zona WIB (Asia/Jakarta). Kolom `id`, `created_at`, `updated_at` ada di setiap tabel kecuali dicatat lain.

| Tabel | Kolom penting | Aturan |
| --- | --- | --- |
| `signup_email_domains` | `domain` unik, `aktif` | Berisi domain yang boleh mendaftar (kampus, `utb-univ.ac.id` untuk uji, `gmail.com`); diubah lewat baris data, tanpa mengubah kode |
| `ormawa` | `nama`, `kode` unik, `aktif` | Berisi 13 ormawa dan satu baris BEM (untuk penyelenggara kegiatan) |
| `profiles` | `id` (= `auth.users.id`), `email`, `nama_lengkap`, `role`, `ormawa_id` | `role` salah satu dari mahasiswa, pengurus_ormawa, pengurus_bem, super_admin; `pengurus_ormawa` wajib punya `ormawa_id`; dibuat otomatis oleh trigger saat akun baru, role awal mahasiswa |
| `categories` | `jenis` (konsultasi atau karya), `nama`, `aktif` | Diisi awal: konsultasi = proposal, LPJ, surat; karya = puisi, ilustrasi gambar |
| `events` | `judul`, `deskripsi`, `event_start`, `event_end`, `lokasi`, `penyelenggara_id`, `dibuat_oleh` | `event_end` boleh kosong; bila terisi tidak boleh sebelum `event_start` (check constraint). Keduanya `timestamptz`, tampil dalam WIB |
| `works` | `pengunggah_id`, `judul`, `deskripsi`, `category_id`, `kontributor`, `isi_puisi`, `media_path`, `status`, `alasan_penolakan`, `reviewed_by`, `reviewed_at` | `status`: menunggu, disetujui, ditolak; ilustrasi wajib `media_path`, puisi wajib `isi_puisi` (maks. 5.000 karakter); `media_path` pada puisi adalah gambar sampul opsional |
| `aspirations` | `isi`, `status`, `tanggapan`, `ditanggapi_oleh` | `status`: diterima, diproses, selesai, spam, ditolak; tidak ada kolom pengirim |
| `aspiration_senders` | `aspiration_id` (kunci utama), `user_id` | Tanpa `created_at` agar waktu tidak bisa dicocokkan dengan `aspirations` |
| `consultations` | `ormawa_id`, `pengaju_id`, `category_id`, `judul`, `deskripsi`, `status`, `reviewer_id`, `resubmit_count`, `terkunci`, `submitted_at` | `status`: submitted, review, approved, rejected; `resubmit_count` antara 0 dan 3; `terkunci` menjadi benar saat approved atau saat rejected dengan `resubmit_count` = 3; `submitted_at` tidak berubah saat resubmit |
| `consultation_events` | `consultation_id`, `jenis`, `aktor_id`, `status_setelah`, `catatan`, `file_path`, `file_nama`, `file_ukuran`, `file_role`, `file_dihapus_at` | Hanya bisa ditambah, tidak pernah diubah atau dihapus oleh klien; `jenis`: submitted, review_dimulai, approved, rejected, resubmitted, reviewer_dilepas; `file_role`: ormawa atau bem; `file_dihapus_at` diisi saat file dibersihkan, baris riwayat tetap |

**Indeks:** `consultations (ormawa_id, status)`, `consultations (status, submitted_at)`, `consultation_events (consultation_id, created_at)`, `works (status, created_at)`, `aspirations (status, created_at)`, `aspiration_senders (user_id)`, `events (``event_start``)`.

**Migrasi:** setiap perubahan skema ditulis sebagai file SQL berurutan di repo dan dijalankan berurutan; tidak ada perubahan lewat klik di dashboard tanpa file SQL-nya.

## Autentikasi dan otorisasi

Login memakai email dan password Supabase Auth; hak akses ditentukan kolom `role` di `profiles` dan ditegakkan RLS, bukan hanya disembunyikan di menu.

**Alur akun**

1. Mahasiswa mendaftar dengan email kampus. Before User Created hook memeriksa domain terhadap `signup_email_domains` dan menolak domain lain, termasuk bila API Auth dipanggil langsung.
2. Supabase mengirim email verifikasi (konfirmasi email wajib aktif, lewat SMTP eksternal).
3. Trigger membuat baris `profiles` dengan role mahasiswa.
4. Super Admin menaikkan role lewat halaman admin (fungsi `ubah_role`) dan mengisi ormawa untuk Pengurus Ormawa. Super Admin pertama dibuat vendor lewat SQL.

**Sesi.** `proxy.ts` memanggil `getClaims()` di setiap request untuk memverifikasi dan menyegarkan token. Kode server tidak pernah memakai `getSession()` sebagai bukti identitas.

**Fungsi bantu.** `app_role()` dan `app_ormawa()` membaca `profiles` dengan hak pemilik (`security definer`, `search_path` dikunci) agar policy tidak saling memanggil tanpa akhir.

**Matriks akses** (S = baca, I = tambah, U = ubah, D = hapus, RPC = hanya lewat fungsi database, tanda hubung = tidak ada akses)

| Tabel | Publik | Mahasiswa | Pengurus Ormawa | Pengurus BEM | Super Admin |
| --- | --- | --- | --- | --- | --- |
| `events` | S | S | S | S, I, U, D | S, I, U, D |
| `works` | S (disetujui) | S (disetujui + milik sendiri), I (status menunggu), U dan D milik sendiri saat menunggu atau ditolak | sama dengan Mahasiswa | S semua; putusan lewat RPC | sama dengan BEM |
| `aspirations` | - | S milik sendiri; kirim lewat RPC | sama dengan Mahasiswa | S semua, U status dan tanggapan | sama dengan BEM |
| `aspiration_senders` | - | S baris sendiri | S baris sendiri | - | - |
| `consultations` | - | - | S milik ormawanya; tulis lewat RPC | S semua; tulis lewat RPC | S semua; lepas reviewer lewat RPC |
| `consultation_events` | - | - | S milik ormawanya | S semua | S semua |
| `profiles` | - | S dan U (nama) diri sendiri | sama | S semua | S semua; role lewat RPC |
| `ormawa` | S | S | S | S | S, I, U |
| `categories` | S | S | S | S | S, I, U |
| `signup_email_domains` | - | - | - | - | - (diubah vendor lewat SQL) |

Pengurus BEM dapat membaca `profiles` (nama dan email) karena perlu menghubungi pengaju konsultasi dan pengunggah karya. Ini tidak membuka identitas aspirasi karena tidak ada kolom yang menghubungkan keduanya.

**Kunci keamanan penulisan:** hak INSERT, UPDATE, dan DELETE dicabut dari peran `anon` dan `authenticated` pada tabel yang ditulis lewat RPC; `works` dan `events` hanya diberi hak pada kolom yang memang boleh diubah klien.

## Aksi atomik di database

Delapan fungsi database memegang semua perubahan yang punya aturan; masing-masing memeriksa pemanggil, status, dan file dalam satu transaksi, lalu menulis perubahan dan baris riwayat bersamaan.

| Fungsi | Pemanggil | Syarat | Efek |
| --- | --- | --- | --- |
| `ajukan_konsultasi` | Pengurus Ormawa | Kategori konsultasi aktif; file ada di bucket `konsultasi` pada path ormawa pemanggil; maks. 5 pengajuan per akun per 24 jam (usulan) | Baris `consultations` berstatus submitted + riwayat submitted |
| `mulai_review` | Pengurus BEM, Super Admin | `UPDATE ... WHERE status = 'submitted'`; bila tidak ada baris yang berubah, ditolak dengan kode `sudah_diambil` | Status review, `reviewer_id` = pemanggil, riwayat review_dimulai |
| `putuskan_konsultasi` | Reviewer item itu saja | Status review dan `reviewer_id` = pemanggil; Rejected wajib catatan dan file PDF BEM; Approved boleh tanpa keduanya | Approved: `terkunci` benar. Rejected: `terkunci` benar bila `resubmit_count` = 3 |
| `resubmit_konsultasi` | Pengurus Ormawa dari ormawa yang sama | Status rejected, `terkunci` salah, `resubmit_count` < 3; file baru ada | `resubmit_count` + 1, status kembali review dengan reviewer yang sama, riwayat resubmitted |
| `lepas_reviewer` | Super Admin | Status review | Status submitted, `reviewer_id` kosong, `resubmit_count` tetap, riwayat reviewer_dilepas |
| `kirim_aspirasi` | Semua akun login | Isi 10 sampai 2.000 karakter; maks. 5 aspirasi per akun per 24 jam (usulan) | Baris `aspirations` dan `aspiration_senders` dibuat dalam satu transaksi |
| `review_karya` | Pengurus BEM, Super Admin | Status menunggu; Ditolak wajib alasan | Status, `reviewed_by`, `reviewed_at` |
| `ubah_role` | Super Admin | Role pengurus_ormawa wajib `ormawa_id`, role lain tidak boleh punya; tidak boleh menurunkan Super Admin terakhir | Baris `profiles` berubah |

**Pemeriksaan file di dalam fungsi.** Fungsi yang menerima file memeriksa bahwa objeknya benar ada di `storage.objects` pada bucket dan path yang diharapkan, sehingga klien tidak bisa mendaftarkan path milik orang lain.

**Kode error.** Fungsi melempar error dengan kode (misalnya `sudah_diambil`, `batas_resubmit`, `terkunci`, `tidak_berwenang`). Route Handler memetakannya ke status HTTP 403, 409, atau 422 dan pesan Indonesia yang bisa dibaca pengguna.

**Diisi otomatis oleh trigger.** `updated_at` di semua tabel, `ditanggapi_oleh` saat Pengurus BEM mengubah aspirasi, dan baris `profiles` saat akun baru dibuat.

## Arsitektur storage

Dua bucket privat di Supabase Storage; tidak ada URL tetap ke file, hanya signed URL yang dibuat server per permintaan.

|  | Bucket `karya` | Bucket `konsultasi` |
| --- | --- | --- |
| Isi | Gambar ilustrasi dan sampul puisi | Dokumen ormawa dan PDF feedback BEM |
| Tipe yang diterima | PNG, JPG | PDF, DOCX (feedback BEM hanya PDF) |
| Batas ukuran | 2 MB | 3 MB di bucket; 2 MB untuk PDF feedback, dicek Route Handler |
| Path | `{user_id}/{work_id}/{uuid}.{ext}` | `{ormawa_id}/{consultation_id}/{uuid}.{ext}` |
| Baca | Pemilik, Pengurus BEM, Super Admin; publik hanya untuk karya yang Disetujui | Ormawa pemilik, Pengurus BEM, Super Admin |
| Tambah | Akun pemilik path | Pengurus Ormawa pada path ormawanya; BEM untuk file feedback |
| Ubah dan hapus | Pemilik (selama karya belum disetujui) | Tidak ada; file tidak pernah ditimpa |
| Signed URL | 1 jam (galeri) | 60 detik, dibuat per klik |

**Pemeriksaan di Route Handler sebelum file disimpan**

- Ukuran dan tipe sesuai tabel di atas.
- Isi file cocok dengan tipenya (tanda awal file): PNG, JPG, `%PDF-`, dan DOCX (arsip ZIP dengan `word/document.xml`). Ekstensi dan tipe yang dikirim browser saja tidak dipercaya.
- Nama file asli hanya disimpan sebagai teks tampilan (dibersihkan); nama di storage selalu `uuid` + ekstensi dari tipe terdeteksi.
- Format berbahaya seperti `.docm` ditolak.

**Penayangan.** DOCX hanya bisa diunduh, tidak pernah dirender di halaman. PDF dirender di browser oleh pdf.js menjadi gambar per halaman. Gambar karya yang disetujui diambil lewat signed URL dari Server Component.

**Kegagalan di tengah jalan.** Bila file sudah terunggah tetapi fungsi database gagal, Route Handler mencoba menghapus file untuk bucket `karya`. Di bucket `konsultasi` tidak ada hak hapus untuk klien, sehingga file yatim mungkin tersisa; dibersihkan manual dengan query pencocokan path saat pemeliharaan bulanan.

**Retensi dan kuota**

- Pembersihan 6 bulan dilakukan manual: hapus objek lalu isi `file_dihapus_at`; baris riwayat tetap ada.
- Kuota gratis 1 GB; pemakaian dipantau di Settings > Usage, dan ditinjau ulang saat mencapai 70% (Cloudflare R2 tidak dipakai).
- Egress gratis 5 GB per bulan dapat habis oleh galeri bergambar besar. Mitigasi: perkecilkan gambar di browser sebelum diunggah (sisi terpanjang 1.600 px) dan muat gambar secara lazy; thumbnail ditunda ke setelah rilis.

## Halaman dan endpoint

Halaman membaca data langsung di Server Components, sedangkan semua perubahan lewat endpoint `/api/*`; endpoint dapat diuji dengan Postman memakai cookie sesi hasil login.

**Halaman**

| Path | Isi | Akses |
| --- | --- | --- |
| `/` | Beranda: hero, kegiatan terdekat, karya terbaru | Publik |
| `/kegiatan`, `/kegiatan/[id]` | Daftar dan detail kegiatan | Publik |
| `/karya`, `/karya/[id]` | Galeri dan detail karya yang disetujui | Publik |
| `/masuk`, `/daftar` | Login dan registrasi email kampus | Publik |
| `/kebijakan-privasi` | Kebijakan privasi, termasuk batas anonimitas dan retensi | Publik |
| `/karya/baru`, `/karya/saya` | Kirim karya; status dan alasan penolakan karya sendiri | Login |
| `/aspirasi/baru`, `/aspirasi/saya` | Kirim aspirasi; status dan tanggapan milik sendiri | Login |
| `/konsultasi`, `/konsultasi/baru`, `/konsultasi/[id]` | Daftar, pengajuan, detail dan riwayat | Pengurus Ormawa, Pengurus BEM, Super Admin |
| `/bem` | Antrean dengan penghitung: konsultasi Submitted, karya Menunggu, aspirasi Diterima | Pengurus BEM, Super Admin |
| `/bem/kegiatan` | Kelola kegiatan | Pengurus BEM, Super Admin |
| `/bem/karya`, `/bem/aspirasi` | Review karya; tangani aspirasi | Pengurus BEM, Super Admin |
| `/admin/pengguna`, `/admin/kategori` | Role dan ormawa akun; kategori | Super Admin |

Pengecekan role di proxy hanya mengalihkan tampilan (pengalihan ke `/masuk` atau halaman beranda); keamanan sebenarnya tetap di RLS dan fungsi database.

**Endpoint**

| Method dan path | Pemanggil | Mekanisme |
| --- | --- | --- |
| `POST /api/kegiatan`, `PATCH` dan `DELETE /api/kegiatan/[id]` | Pengurus BEM | Tulis langsung (RLS) |
| `POST /api/karya` (multipart) | Login | Unggah + insert (RLS) |
| `PATCH` dan `DELETE /api/karya/[id]` | Pemilik | Tulis langsung (RLS); edit karya Ditolak mengembalikan status ke menunggu |
| `POST /api/karya/[id]/review` | Pengurus BEM | RPC `review_karya` |
| `POST /api/aspirasi` | Login | RPC `kirim_aspirasi` |
| `PATCH /api/aspirasi/[id]` | Pengurus BEM | Tulis langsung (RLS): status dan tanggapan |
| `POST /api/konsultasi` (multipart) | Pengurus Ormawa | Unggah + RPC `ajukan_konsultasi` |
| `POST /api/konsultasi/[id]/review` | Pengurus BEM | RPC `mulai_review` |
| `POST /api/konsultasi/[id]/keputusan` (multipart saat Rejected) | Reviewer item | Unggah + RPC `putuskan_konsultasi` |
| `POST /api/konsultasi/[id]/resubmit` (multipart) | Pengurus Ormawa | Unggah + RPC `resubmit_konsultasi` |
| `POST /api/konsultasi/[id]/lepas-reviewer` | Super Admin | RPC `lepas_reviewer` |
| `GET /api/konsultasi/[id]/file/[eventId]` | Pihak yang berhak | Cek RLS, lalu alihkan ke signed URL 60 detik |
| `PATCH /api/admin/pengguna/[id]` | Super Admin | RPC `ubah_role` |
| `POST` dan `PATCH /api/admin/kategori` | Super Admin | Tulis langsung (RLS) |
| `GET /api/health` | Siapa saja | Membaca satu baris publik agar project Supabase tetap aktif |

**Format respons.** Sukses mengembalikan JSON data; gagal mengembalikan `{ "error": { "code": "...", "message": "..." } }` dengan pesan Indonesia dan status HTTP yang sesuai (401 belum login, 403 bukan hak, 409 bentrok status, 422 input salah).

**Validasi.** Setiap endpoint memvalidasi body dengan skema (usulan: pustaka `zod`; tanyakan dulu sebelum menambah dependency) dan mengabaikan field yang tidak dikenal.

## Keamanan dan privasi

Identitas aspirasi terlindung dari pengurus lewat struktur data, tetapi tidak dari pemilik database dan log infrastruktur; batas ini harus tertulis jelas di kebijakan privasi.

**Lapisan perlindungan identitas aspirasi**

- Pengirim hanya ada di `aspiration_senders`, tanpa policy baca untuk Pengurus BEM dan Super Admin.
- Tabel itu tidak punya kolom waktu dan memakai ID acak, sehingga tidak bisa dicocokkan dengan aspirasi lewat urutan atau jam.
- Endpoint aspirasi tidak mencatat isi maupun ID pengguna di log aplikasi.

**Batas yang tidak bisa dihapus secara teknis**

- Pemilik project Supabase (vendor dan siapa pun yang diberi akses dashboard) dapat membaca tabel itu lewat akses langsung. Pembatasannya berupa kebijakan: siapa yang memegang akses dashboard dan komitmen tertulis untuk tidak menelusuri pengirim.
- Hosting dan Supabase mencatat alamat IP dan waktu request di log infrastruktur mereka, dan ini tidak dapat dimatikan penuh.
- Pengurus tetap dapat menebak penulis dari isi atau gaya tulisan aspirasi. Kebijakan privasi menyarankan pengirim tidak menyertakan data pribadi di isi.

**Ancaman web dan penanganannya**

| Ancaman | Penanganan |
| --- | --- |
| Akses tanpa hak lewat API langsung | RLS dan fungsi database; diuji dengan AC-03, AC-12, AC-20 |
| CSRF pada endpoint cookie | Route Handler memeriksa header `Origin` sama dengan situs sendiri untuk semua method penulis; cookie sesi `SameSite=Lax` |
| XSS | Isi puisi, aspirasi, dan catatan ditampilkan sebagai teks (tidak ada `dangerouslySetInnerHTML`); header CSP dasar |
| File berbahaya | Pemeriksaan isi file, nama acak, DOCX hanya diunduh, PDF dirender pdf.js |
| Spam dan penyalahgunaan | Batas per akun per 24 jam di fungsi database; verifikasi email; batas bawaan Supabase Auth untuk daftar dan login |
| Kebocoran secret | Tidak ada service role key di aplikasi; `.env.local` masuk `.gitignore`; `.env.example` tanpa nilai; nilai produksi hanya di pengaturan Vercel |
| Clickjacking dan sniffing | `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy` ketat |

**Operasional dengan dua project Supabase**

- Pekerjaan hanya terhubung ke project testing (`web_bem_stikes_testing`, ref `hjevzpnifguewwqdupzt`). Project produksi `web_bem_stikes` tidak disentuh sebelum tahap 6. Tidak ada data nyata sampai pengujian akses (AC-03, AC-12, AC-20, AC-24) lolos; semua perubahan skema berupa file SQL berurutan di `supabase/migrations/`.
- Paket gratis tidak menyertakan backup otomatis. Ekspor database manual (dump) sebelum setiap migrasi dan mingguan setelah rilis.
- Membuat project kedua untuk uji masih diizinkan paket gratis (batas dua project aktif) dan sangat saya sarankan; tetapi keputusan tetap pada Anda.
- Riwayat konsultasi menjadi jejak audit untuk alur konsultasi. Perubahan role belum dicatat; ditunda ke setelah MVP.

## Koreksi skema dan mitigasi (hasil Phase 3)

Pendekatan B disetujui (9 Des 2026). Tujuh temuan `schema.sql` yang bertentangan dengan PRD diperbaiki lewat migrasi berurutan di project `web_bem_stikes_testing`; project produksi `web_bem_stikes` tidak disentuh sampai tahap 6. Pengerjaan dilakukan di Phase 4, per tahap dengan gerbang uji.

### Keputusan 9 Des

- Pendekatan B: lapisan data dan akun diganti bertahap, UI yang ada dipakai ulang.
- Email Resend untuk status karya dinonaktifkan di MVP (penundaan sesuai PRD).
- Aspirasi: form kirim dan halaman "Aspirasi Saya"; tidak ditampilkan publik.
- Halaman `/galeri`, `/dokumen`, `/struktur` disembunyikan (lihat bagian terakhir).
- Kalender: waktu memakai `event_start` dan `event_end`, keduanya bertipe datetime (rincian di bawah).

### Koreksi kalender: `event_start` dan `event_end`

Kolom `event_date` (date) dan `event_time` (teks bebas) diganti dua kolom `timestamptz`: `event_start` (wajib) dan `event_end` (boleh kosong). Tipe `timestamptz` dipilih karena menyimpan waktu absolut; `timestamp` tanpa zona rawan bergeser. Tampilan selalu dalam WIB (`Asia/Jakarta`). Constraint: `event_end` kosong atau tidak lebih awal dari `event_start`. Kolom tambahan `lokasi` dan `penyelenggara_id` seperti tabel `events` di atas. Di kode, tabel ini bernama `calendar_events`; migrasi memakai nama itu, jadi `events` di dokumen ini sama dengan `calendar_events`.

- **Data lama.** Nilai seperti `08:00 - Selesai` menjadi `event_end` kosong; `13:30 WIB` menjadi `event_start` pukul 13.30. Tabel lama berisi data percobaan, jadi dibangun ulang tanpa konversi.
- **Dampak ke kode.** `lib/calendar-events.ts`, `use-calendar-events.ts`, dan `CalendarView.tsx` mengelompokkan acara per tanggal dari `event_date`. Satu fungsi adaptor menurunkan tanggal dalam zona Asia/Jakarta. Jangan memakai `toISOString().slice(0,10)`: itu tanggal UTC, sehingga acara pukul 00.00 sampai 06.59 WIB tampil sehari lebih awal. Kueri bulan memakai rentang `event_start >= awal bulan WIB` dan `< awal bulan berikutnya`.
- **Form.** Jam mulai wajib diisi, supaya tidak ada acara berjam 00.00 yang tidak disengaja.
- **Mitigasi.** Bila adaptor menyulitkan UI lama, sediakan view baca-saja yang menurunkan `event_date` dengan `(event_start at time zone 'Asia/Jakarta')::date`, lalu hapus view itu setelah UI dipindah. Bila tanggal tampil mundur sehari, periksa zona di adaptor.
- **Gerbang uji.** Tiga kasus tampil benar di kalender: acara tanpa `event_end`, acara lintas hari, dan acara pukul 00.30 WIB.

### Tujuh temuan `schema.sql`: perbaikan dan mitigasi

Setiap poin punya gerbang uji. Poin berikutnya tidak dikerjakan sebelum gerbangnya lulus; satu commit per langkah supaya bisa di-revert.

| # | Temuan | Dikerjakan di | Gerbang uji |
| --- | --- | --- | --- |
| 1 | Tidak ada trigger pembuat `profiles` | Tahap 2 (akun) | Akun baru otomatis berprofil `mahasiswa`; role dari metadata pendaftaran diabaikan |
| 2 | `works` dan `aspirations` boleh diisi tanpa login | Tahap 3 (Karya, Aspirasi) | Insert tanpa token ditolak; kiriman ke-6 dalam 24 jam ditolak |
| 3 | Aspirasi publik, nama pengirim satu tabel | Tahap 3 (Aspirasi) | Akun B tidak melihat aspirasi akun A; pengurus BEM mendapat 0 baris dari `aspiration_senders` |
| 4 | Bucket tidak cocok, unggah terbuka | Tahap 3 (Karya, Konsultasi) | PDF 3 MB dan PNG 2 MB berhasil; `.exe`, `.svg`, WebP dan path milik orang lain ditolak |
| 5 | Role hanya `student` dan `admin` | Tahap 2 (akun) | Skrip matriks 4 role lulus; mahasiswa tidak bisa mengubah role sendiri |
| 6 | `database.ts` salah nama kolom | Tahap 1 dan 4 | `tsc --noEmit` dan `npm run build` hijau |
| 7 | Skrip menyisipkan data contoh | Tahap 1 | Migrasi di project kosong menghasilkan tabel tanpa baris |

#### 1. Tidak ada trigger pembuat `profiles`

- **Perbaikan.** Trigger `after insert on auth.users` memanggil `handle_new_user()` (`security definer`, `search_path` kosong) yang membuat profil dengan role `mahasiswa`. Role tidak pernah dibaca dari metadata pendaftaran, karena pengguna bisa mengisinya sendiri. Akun yang sudah ada diisi dengan satu `insert ... select` sekali jalan. Hak execute fungsi dicabut dari `public`, `anon`, dan `authenticated`.
- **Mitigasi.** Bila trigger gagal, pendaftaran ikut gagal dengan pesan "Database error saving new user". Langkah: (1) baca log Postgres di dashboard; (2) lepas trigger agar pendaftaran jalan lagi; (3) pakai fungsi cadangan `pastikan_profil()` yang dipanggil setelah login dan aman diulang (`on conflict do nothing`). Isi fungsi dijaga sekecil mungkin.

#### 2. `works` dan `aspirations` boleh diisi tanpa login

- **Perbaikan.** Hak INSERT dicabut dari `anon`; policy lama dihapus. `aspirations` ditulis lewat `kirim_aspirasi` (batas 5 per akun per 24 jam). `works` hanya menerima INSERT dari `authenticated` dengan kolom pemilik `= auth.uid()` dan status dipaksa `menunggu`. Batas karya 5 per akun per 24 jam (diputuskan 13 Des), lewat trigger `before insert`.
- **Mitigasi.** Postgres memberi EXECUTE ke `public` secara bawaan, jadi tiap fungsi wajib `revoke execute ... from public, anon` lalu `grant ... to authenticated`. Bila pengguna sah ditolak (kode 42501), periksa grant dan policy. Bila batas 5 per 24 jam terlalu ketat di UAT, ubah konstanta lewat migrasi baru. Kode lama yang masih menulis langsung akan gagal; itu yang diharapkan dan diganti route baru di tahap 3.

#### 3. Aspirasi publik dengan nama pengirim di tabel yang sama

- **Perbaikan.** `aspirations` (isi, status, tanggapan; tanpa kolom identitas) dipisah dari `aspiration_senders` (aspirasi, pengguna). Kolom `author_name`, `author_email`, dan `anonymous` dihapus. `aspiration_senders` hanya terbaca oleh pemilik barisnya; `aspirations` terbaca pengurus BEM, Super Admin, dan pengirimnya; tidak ada akses publik. Tabel lama kosong dan dipertahankan (diarsipkan di tahap 6); tabel baru dibuat tanpa migrasi data.
- **Batas yang perlu dinyatakan.** Pemilik project Supabase dan `service_role` tetap bisa membaca kedua tabel. "Identitas tersembunyi" berlaku untuk pengguna aplikasi, bukan untuk administrator database; cantumkan di halaman aspirasi. Kolom `created_at` di kedua tabel memudahkan pencocokan, jadi `aspiration_senders` dibuat tanpa stempel waktu.
- **Mitigasi.** Bila policy "Aspirasi Saya" menghasilkan rekursi, lambat, atau kosong, ganti dengan fungsi `aspirasi_saya()` (`security definer`) yang hanya mengembalikan baris milik `auth.uid()`. Kebocoran yang ditemukan saat uji menahan rilis fitur ini sampai policy diperbaiki dan uji diulang.

#### 4. Bucket tidak cocok dan unggah terbuka

- **Perbaikan.** Bucket `karya` dan `konsultasi`, keduanya privat, dengan `file_size_limit` dan `allowed_mime_types` di tiap bucket (karya: PNG dan JPG, 2 MB; konsultasi: dokumen ormawa 3 MB, PDF feedback 2 MB). Policy `storage.objects`: unggah hanya `authenticated`, path wajib berawalan `auth.uid()/`; baca lewat signed URL dari server. Bucket `works-files`, `bem-documents`, dan `bem-gallery` tidak dibuat di baseline baru; di produksi bucket lama dipertahankan, tetapi policy yang membuka unggah untuk anon dicabut pada tahap 6.
- **Mitigasi unggah.** Fungsi serverless Vercel Hobby membatasi ukuran body request (sekitar 4,5 MB; diverifikasi ke dokumentasi Vercel di tahap 3). File 3 MB masih muat. Bila unggah lewat route terpotong atau ditolak, pakai signed upload URL sehingga browser mengunggah langsung ke Supabase tanpa melewati Vercel. Bila bucket menolak tipe file, periksa MIME yang dikirim browser.
- **Mitigasi kapasitas.** Paket gratis menyediakan 1 GB. Dengan 13 ormawa × 40 pengajuan = 520 pengajuan per semester, semua berukuran 3 MB akan memakai sekitar 1,5 GB; rata-rata 1 MB sekitar 0,5 GB. Pantau pemakaian tiap bulan; pada 70% hapus item Approved yang melewati 6 bulan; Cloudflare R2 tidak dipakai di MVP; bila kuota hampir penuh, tinjau ulang bersama BEM.

#### 5. Role hanya `student` dan `admin`

- **Perbaikan.** `profiles.role` bertipe `text` dengan check (`mahasiswa`, `pengurus_ormawa`, `pengurus_bem`, `super_admin`), bawaan `mahasiswa`. Tipe enum tidak dipakai karena nilai enum baru tidak bisa dipakai dalam transaksi yang sama saat ditambahkan. `app_role()` membaca role; `is_admin()` dipertahankan sementara sebagai pembungkus (`pengurus_bem` atau `super_admin`) agar policy lama tidak patah, lalu dihapus di tahap 4. Role hanya berubah lewat `ubah_role` oleh Super Admin; tidak bisa mengubah role sendiri atau menurunkan Super Admin terakhir. Dua Super Admin ditetapkan lewat SQL editor.
- **Mitigasi.** Policy lama yang memakai `is_admin()` bisa terlalu luas atau terlalu sempit; matriks 4 role × operasi diuji sebelum `is_admin()` dihapus. Bila tidak ada Super Admin tersisa, pulihkan lewat SQL editor dashboard dengan `update profiles set role = 'super_admin' where id = ...` (hanya pemilik project). Role dibaca dari tabel, bukan klaim JWT, sehingga perubahan berlaku seketika; bila kelak dipindah ke klaim JWT, perubahan baru berlaku setelah token diperbarui.

#### 6. `database.ts` salah nama kolom

- **Perbaikan.** Tipe manual `type/database.ts` dihapus (termasuk `CalenderEvent` yang salah eja dan kolom `create_by`/`create_at`). Tipe dihasilkan dengan `supabase gen types typescript` dari project testing, lewat skrip npm `gen:types`, dijalankan ulang setiap migrasi; klien dibuat sebagai `createClient<Database>`.
- **Mitigasi.** CLI butuh login atau `SUPABASE_ACCESS_TOKEN`. Bila gagal, salin tipe hasil generator dari dashboard Supabase ke file yang sama (letak menunya dicek saat sampai di langkah ini). Galat kompilasi setelah tipe baru adalah daftar pemakaian kolom lama; diselesaikan per fitur di tahap 3, bukan sekaligus. Tiga halaman yang disembunyikan dikeluarkan dari build agar tidak ikut galat.

#### 7. Skrip menyisipkan data contoh

- **Perbaikan.** Semua `insert` data dihapus dari migrasi. Data contoh dipindah ke `supabase/seed.sql`, dijalankan manual hanya di project testing, dengan judul berawalan `[CONTOH]`. Data galeri dibuang karena halaman galeri tidak memakai database (lihat bagian berikutnya). Skrip lama memakai `on conflict do nothing`, sehingga data contoh terpasang lagi di setiap eksekusi; pola itu tidak dipakai.
- **Mitigasi.** Bila data contoh sudah masuk ke `web_bem_stikes`, hapus lewat `delete ... where judul like '[CONTOH]%'` atau berdasarkan id yang tertulis di skrip lama; tabel lama diarsipkan di tahap 6 sehingga tidak terbawa ke tabel baru. Daftar periksa tahap 6: `select count(*) ... where judul like '[CONTOH]%'` harus 0.

### Halaman `/galeri`, `/dokumen`, `/struktur`: temuan dari kode

Isi ketiga `page.tsx` sudah dibaca. Satu kesimpulan saya sebelumnya salah: `/galeri` tidak memakai tabel `gallery_posts` maupun bucket `bem-gallery`.

| Halaman | Yang dilakukan kode | Temuan |
| --- | --- | --- |
| `/galeri` | Tanpa Supabase. Postingan disimpan di `localStorage` browser (kunci `bem_galeri_dokumentasi_v1`), foto sebagai base64 (maks. 1,5 MB). | Email dan sandi admin tertulis di kode, jadi ikut terkirim ke browser setiap pengunjung. Postingan hanya terlihat di browser pembuatnya. |
| `/dokumen` | Membaca tabel `documents` dan bucket publik `bem-documents`; admin lewat `useAdminSession`; unggah dan hapus langsung dari browser. | Batas 10 MB hanya di sisi klien; tipe file apa pun diterima dan dilayani publik dari domain BEM. Hapus baris dulu, baru file, sehingga bisa meninggalkan file yatim. |
| `/struktur` | Nama dan program studi 11 pengurus (pimpinan inti, koordinator kementerian) tertulis di kode; anggota departemen dari `organization_people`; tambah anggota lewat `useAdminSession`. | Ganti kabinet berarti mengubah kode dan deploy ulang. Data pribadi pengurus ada di repo. |

**Mengapa tautan dihapus saja tidak cukup.**

- `/dokumen` dan `/struktur` mengimpor `@/src/hooks/use-admin-session`, yang diganti di tahap 2 dan dihapus di tahap 4. Bila file tetap di `app/`, build gagal.
- `/galeri` tetap bisa dibuka lewat URL langsung, dan sandi adminnya ada di bundle JavaScript.

**Cara menyembunyikan (tahap 1).**

1. `git mv` ketiga file dari `app/` ke `arsip/halaman-disembunyikan/`; riwayat git terjaga.
2. Tambahkan folder itu ke `exclude` di `tsconfig.json` dan ke pengabaian lint, sehingga tidak ikut kompilasi.
3. Hapus tautan menu di `components/site-chrome.tsx` (isi menunya dicek di Langkah 3.1).
4. Hasilnya, ketiga URL memberi 404.

**Mitigasi.**

- Sandi galeri jangan dipakai di akun mana pun; bila repo publik atau sandi itu dipakai di tempat lain, anggap bocor dan gantilah.
- Bila build memunculkan galat impor dari file yang dipindah, galat itu menunjuk file lain yang memakainya; perbaiki di sana.
- Bila BEM meminta halaman diaktifkan lagi, tiap halaman dibangun ulang sebagai fitur tersendiri setelah MVP: galeri butuh tabel dan bucket, dokumen butuh bucket dengan batas tipe file, struktur butuh data pimpinan di tabel. Izin menampilkan nama dan program studi pengurus dipastikan dulu ke BEM.
- Tabel `documents`, `organization_people`, dan `gallery_posts` tidak dibuat di baseline testing; di produksi dipertahankan bersama tabel lama lainnya.

### Keputusan 13 Des: batas karya, tabel lama, repo publik

- Batas unggah karya: 5 per akun per 24 jam, sama dengan aspirasi dan konsultasi.
- Tabel lama di `web_bem_stikes` dipertahankan, tidak dihapus.
- Repo GitHub berstatus publik. Apakah sandi admin galeri sama dengan sandi akun lain belum diperiksa.

**Perlakuan tabel lama di produksi (rencana tahap 6).** Tabel lama hanya berisi data percobaan, tetapi tetap dipertahankan. Rencananya:

1. Buat schema `arsip_lama` dan pindahkan tabel lama ke sana dengan `ALTER TABLE ... SET SCHEMA`. Datanya tetap ada, tetapi tidak terbuka lewat API karena hanya schema `public` yang diekspos secara bawaan.
2. `profiles` dimigrasi di tempat supaya akun yang sudah ada tetap punya profil; role `admin` lama dipetakan ke `super_admin` hanya untuk dua akun yang Anda tetapkan.
3. Bucket lama tetap ada, tetapi policy `storage.objects` yang membuka unggah untuk `anon` dicabut.
4. Tabel baru dibuat di `public` lewat migrasi berurutan.

Jalur peningkatan ini diuji dulu: jalankan `schema.sql` lama di `web_bem_stikes_testing`, lalu rantai migrasi baru. **Mitigasi:** bila pemindahan schema gagal karena kebergantungan (view, fungsi, foreign key), ganti dengan `ALTER TABLE ... RENAME` ke nama berawalan `lama_`; bila API masih menampilkan tabel lama, cabut hak `anon` dan `authenticated` pada tabel itu.

**Repo publik.** Seluruh kode dan riwayat git terbaca siapa pun. `.env` terbukti tidak pernah dilacak, tetapi email dan sandi admin galeri tertulis di kode dan tetap ada di riwayat git walau file dipindah ke arsip. Langkahnya:

1. Anda memeriksa apakah sandi itu sama dengan sandi akun lain, dan apakah akun `admin@bemdhb.test` ada di Auth Supabase (`web_bem_stikes` maupun testing). Bila ada, ganti sandinya atau hapus akunnya.
2. Saya memindai riwayat git untuk secret (string JWT berawalan `eyJ`, `service_role`, kunci Resend berawalan `re_`).
3. Aktifkan secret scanning dan push protection di GitHub (tersedia untuk repo publik).

**Mitigasi:** bila ada secret di riwayat, cabut dan buat key baru dulu; membersihkan riwayat dengan `git filter-repo` hanya pelengkap, karena salinan lain mungkin sudah ada. Anon key memang publik dan aman bila RLS benar; service role key tidak boleh pernah masuk repo.

## Kode lama yang diganti

### Alur autentikasi lama

- Hanya admin yang login: email dan sandi lewat `signInWithPassword`, formulir ada di halaman `/karya` dan `/aspirasi`. Tidak ada registrasi mahasiswa; pengiriman karya dan aspirasi dilakukan pengunjung tanpa login (`anon`).
- Hook `useAdminSession` membaca sesi lewat `getSession()` di klien, lalu membaca `profiles.role`; `isAdmin` benar bila `role = 'admin'`. Pemeriksaan ini hanya menentukan tampilan.
- Moderasi karya dan aspirasi lewat `POST /api/admin/moderate`. Klien mengirim `accessToken` di header `Authorization`; server memanggil `verifyAdminAuthorization` lalu menulis memakai klien `service_role`.
- Rute yang sama membaca `author_email` karya dengan `service_role` dan mengirim email status lewat Resend bila `RESEND_API_KEY` dan `RESEND_FROM_EMAIL` terisi. Email dinonaktifkan di MVP, jadi rute hanya mengembalikan peringatan.
- Aspirasi lama menyimpan `author_name` dan flag `anonymous` di tabel yang sama dengan isi; ini digantikan pemisahan `aspirations` dan `aspiration_senders`.

Hasil pembacaan `lib/supabase/server.ts` dan `lib/supabase/client.ts`: `verifyAdminAuthorization` memverifikasi token lewat `auth.getUser(token)` (diperiksa server Supabase), lalu membaca `profiles.role` dengan klien `service_role`; berkas ini ditandai `server-only`, jadi kunci tidak masuk ke bundel klien. Klien peramban memakai `createClient` dari `@supabase/supabase-js` dengan sesi di penyimpanan peramban, bukan cookie; paket `@supabase/ssr` sudah terpasang tetapi belum dipakai. Rancangan baru memindahkan sesi ke cookie `@supabase/ssr` dengan `getClaims()`.

| Bagian lama | Pengganti di rancangan baru | Tahap (B) |
| --- | --- | --- |
| `profiles.role` = `student` atau `admin`, `is_admin()` | Empat role di `profiles`, fungsi bantu per role | Tahap 2 |
| Token di header, `getSession()` di klien | Sesi cookie `@supabase/ssr`, `getClaims()` di server, `proxy.ts` | Tahap 2 |
| `/api/admin/moderate` dengan `service_role` | RPC `review_karya` dan penanganan aspirasi tanpa `service_role` di rute | Tahap 3 dan 4 |
| Kirim tanpa login, `author_email` tersimpan teks biasa | Kirim dengan login, batas 5 per 24 jam | Tahap 3 dan 4 |

### Temuan baru dari uji 3.5

Policy `works`, `aspirations`, dan `storage.objects` berlaku untuk `anon` tetapi memanggil `is_admin()`, yang hanya dapat dieksekusi `authenticated`. Di project testing kueri anon ditolak (`42501`) dan halaman tampil kosong tanpa pesan. Migrasi `0002` memberi `EXECUTE` ke `anon`; fungsi hanya mengembalikan boolean dan `false` untuk anon. Perintah Supabase CLI 3.7 menarget lokal secara bawaan, jadi setiap perintah ke database jauh memakai `--remote`.

## Hasil verifikasi teknis 3.6 (21 Des 2026)

Tiga dari empat butir terjawab dari halaman resmi; butir SMTP menunggu satu uji email Anda. Dua temuan mengubah rencana: batas email 30 per jam dan batas 30 permintaan per IP per 5 menit.

| Butir | Hasil | Dampak | Sumber |
| --- | --- | --- | --- |
| Batas body request Vercel | 4,5 MB per permintaan ke fungsi (Hobby); 20 MiB hanya Pro dan Enterprise (beta, perlu memori 4 GB). Respons juga 4,5 MB kecuali streaming. Fungsi Hobby: durasi maks 300 dtk, wilayah bawaan `iad1`. | Berkas di atas sekitar 4 MB lewat fungsi akan gagal (413). Karena karya dibatasi 2 MB (keputusan 22 Des) dan dokumen konsultasi 3 MB, unggahan tetap lewat Route Handler; signed upload URL hanya diperlukan bila batas dinaikkan. Angka "karya 5 MB" di catatan 3.6 merujuk bucket lama `works-files` dan tidak berlaku. | [Vercel Functions Limits](https://vercel.com/docs/functions/limitations) |
| Ketentuan Hobby | Kutipan: “You shall only use the Services under a Hobby plan for your personal or non-commercial use.” Istilah “commercial” tidak didefinisikan. Melebihi kuota membuat tim Hobby dapat dijeda (biasanya 30 hari). | Penggunaan oleh organisasi mahasiswa non-profit kemungkinan wajar, tetapi dikerjakan vendor dan publik: perlu keputusan pemilik produk, tanpa kepastian tertulis dari Vercel. | [Vercel Terms](https://vercel.com/terms), [Fair Use](https://vercel.com/docs/limits/fair-use-guidelines) |
| Hook Before User Created | Tabel “Available on Plan” memuat hook ini untuk Free dan Pro. Dapat berupa fungsi Postgres atau HTTP; penolakan memakai objek `error` dengan `http_code` 4xx dan pesan. | Pembatasan domain email kampus bisa dilakukan di paket gratis. | [Auth Hooks](https://supabase.com/docs/guides/auth/auth-hooks), [Before User Created](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook) |
| SMTP bawaan Supabase | Hanya ke alamat anggota tim project, 2 pesan per jam, “not meant for production use”. Dengan SMTP khusus dari dashboard: ke semua alamat, 30 pesan per jam (dapat diubah). | Registrasi mahasiswa wajib memakai SMTP khusus; 30 per jam membatasi pendaftaran serentak. | [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp) |
| Resend gratis | 100 email per hari dan 3.000 per bulan; maksimum 3 domain terverifikasi. Syarat domain sendiri untuk mengirim ke alamat sembarang tidak dinyatakan di halaman batas. | 100 per hari membatasi pendaftaran ke 100 akun per hari. | [Resend limits](https://resend.com/docs/knowledge-base/resend-sending-limits) |
| Batas auth per IP | Bawaan 30 permintaan per 5 menit per IP untuk signup, recover, resend, magiclink, otp, user. | Banyak mahasiswa dari satu jaringan kampus bisa terkena batas yang sama. | [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) |
| Penjedaan project gratis | Dijeda bila aktivitas database rendah selama 7 hari; email peringatan sekitar seminggu sebelumnya. Aktivitas: beberapa permintaan per hari dari aplikasi atau membuka dashboard. Dapat dipulihkan hingga 1 tahun. Resmi tidak memakai istilah keep-alive. | Pinger terjadwal yang membaca tabel setiap hari cukup; tidak ada jaminan resmi. | [Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing) |

Yang belum terjawab: apakah email dari `@utb-univ.ac.id` benar-benar sampai ke kotak masuk lewat SMTP khusus (hanya bisa diuji dengan kotak surat nyata), dan apakah Resend memerlukan domain milik sendiri.

## Keputusan 21 Des: hosting dan domain email

- Hosting: Vercel Hobby diterima. Alternatif migrasi ke depan: Cloudflare Pages dengan Workers, dan Netlify. Kode tidak boleh bergantung pada fitur khusus Vercel agar jalur keluar tetap terbuka.
- Domain email autentikasi bersifat fleksibel. Daftar domain yang boleh mendaftar disimpan sebagai data di `signup_email_domains` dan mencakup domain kampus, `@utb-univ.ac.id` (uji), dan `@gmail.com` untuk mahasiswa baru yang belum punya email kampus. Domain email tidak lagi membuktikan keanggotaan kampus; role pengurus tetap diberikan manual oleh Super Admin.
- Domain pengirim email: belum ada (dianggap tidak ada). Uji pengiriman email verifikasi: masuk ke folder spam.
- Dampak: akun `@gmail.com` dapat dibuat siapa pun, sehingga konfirmasi email, batas 5 kiriman per 24 jam, dan CAPTCHA saat pendaftaran (tersedia di Supabase) menjadi mitigasi utama penyalahgunaan.
