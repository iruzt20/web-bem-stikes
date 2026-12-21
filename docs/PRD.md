# PRD (versi kerja untuk pengembangan)

Status: PRD v1.0 disetujui 21 Des 2026, ditambah perubahan di bawah. Bila isi bagian PRD di bawah bertentangan dengan tabel Perubahan, **tabel Perubahan yang berlaku**. Sumber asli: dokumen "PRD v1.0 — Aplikasi Web BEM".

## Perubahan sejak v1.0

| No | Topik | Ketentuan yang berlaku | Menimpa |
| --- | --- | --- | --- |
| 1 | Domain email | Daftar domain yang boleh mendaftar disimpan sebagai data di tabel `signup_email_domains` dan dicek oleh Before User Created hook. Isi awal: domain kampus, `utb-univ.ac.id` (uji), dan `gmail.com` (mahasiswa baru tanpa email kampus). Domain tidak lagi membuktikan keanggotaan kampus; role pengurus tetap diberikan manual oleh Super Admin. | `@bemdhb.test`, `@bemdhb.ac.id`; AC-01 berarti domain di luar daftar ditolak |
| 2 | Hosting | Vercel Hobby diterima. Kode tidak boleh bergantung pada fitur khusus Vercel (jalur keluar: Cloudflare Pages dengan Workers, atau Netlify). | "Hosting direncanakan di Vercel" |
| 3 | Storage | Hanya Supabase Storage, dua bucket privat. Cloudflare R2 tidak dipakai. | Semua penyebutan migrasi ke R2 |
| 4 | Batas kirim | 5 aspirasi, 5 pengajuan konsultasi, dan 5 karya per akun per 24 jam, ditegakkan di database. | "Rate limit" yang tidak berangka |
| 5 | Retensi | Pembersihan file 6 bulan dilakukan manual dan hanya untuk item yang sudah selesai (Approved). Tidak ada pekerjaan otomatis di Phase 4. | Titik awal retensi yang terbuka |
| 6 | Email notifikasi | Nonaktif. Kode Resend tidak diaktifkan dan dicabut di tahap 4. | Email status karya |
| 7 | Email autentikasi | SMTP Gmail (sandi aplikasi) untuk MVP; akun diganti ke Gmail khusus BEM sebelum UAT. Batas 500 email per hari. | SMTP eksternal tanpa penyedia |
| 8 | CAPTCHA | Wajib saat pendaftaran (Cloudflare Turnstile atau hCaptcha, didukung Supabase). | Tidak disebut |
| 9 | Kalender | Waktu memakai `event_start` (wajib) dan `event_end` (opsional), keduanya `timestamptz`, tampil WIB; tabel bernama `calendar_events`. | Kolom `event_date` dan `event_time` |
| 10 | Halaman tersembunyi | `/galeri`, `/dokumen`, `/struktur` berada di `arsip/` dan tidak dibangun di MVP. | Tidak disebut |
| 11 | Unggah file | Lewat Route Handler (maks. 3 MB, termasuk overhead multipart) karena muat di batas 4,5 MB request fungsi Vercel; server memeriksa isi file. Signed upload URL hanya dipakai bila batas ukuran dinaikkan di atas sekitar 4 MB. | Tidak disebut |
| 12 | Jadwal | Batas 48 jam tidak lagi mengikat. Pekerjaan dikerjakan per tahap dengan gerbang uji. Rilis publik menunggu UAT oleh 2 Pengurus BEM dan 2 Pengurus Ormawa dengan AC-01 sampai AC-27. | "48 jam" |
| 13 | Status PRD | PRD v1.0 disetujui pemilik produk pada 21 Des 2026. | "Menunggu persetujuan" |

Role di database memakai nilai teks `mahasiswa`, `pengurus_ormawa`, `pengurus_bem`, `super_admin`. Status memakai nilai huruf kecil: karya `menunggu`, `disetujui`, `ditolak`; aspirasi `diterima`, `diproses`, `selesai`, `spam`, `ditolak`; konsultasi `submitted`, `review`, `approved`, `rejected`.

# Isi PRD v1.0

## Ringkasan dan tujuan

Aplikasi web BEM menyatukan kalender kegiatan, karya mahasiswa, aspirasi, dan konsultasi organisasi dalam satu platform gratis untuk 100-500 pengguna, dapat dibuka di browser desktop dan mobile.

**Pemilik produk:** Wakil Ketua BEM (penyetuju PRD). **Vendor:** pengembang dan pengelola teknis (penyusun dokumen ini).

**Teknologi:** Next.js (frontend dan backend), Supabase PostgreSQL dan Supabase Storage, GitHub. Hosting direncanakan di Vercel dan diverifikasi di fase persiapan teknis. Anggaran infrastruktur gratis.

**Tujuan produk**

- Publik dapat melihat agenda kegiatan dan karya mahasiswa tanpa login.
- Pengajuan konsultasi organisasi mahasiswa (ormawa) ke BEM berjalan dalam alur yang terlacak, lengkap dengan riwayat perbaikan.
- Mahasiswa dapat menyampaikan aspirasi dengan identitas yang disembunyikan dari pengurus BEM.

**Target layanan:** review konsultasi paling lama 5 hari kerja; tanggapan aspirasi paling lama 7 hari.

**Target rilis:** MVP publik setelah UAT lulus (lihat Perubahan sejak v1.0 nomor 12). Keberhasilan deployment tidak berarti aplikasi siap produksi penuh; batas MVP dicatat di bagian Batasan dan risiko.

## Aktor dan hak akses

Ada lima aktor; semua akun login memakai email kampus, dan hanya Super Admin yang dapat mengubah role.

| Aktor | Login | Hak akses |
| --- | --- | --- |
| Publik | Tidak | Melihat beranda, kegiatan kalender, dan karya yang sudah disetujui |
| Mahasiswa | Ya | Mengirim aspirasi, mengunggah karya, melihat status karya dan aspirasi miliknya |
| Pengurus Ormawa | Ya | Semua hak Mahasiswa, ditambah mengajukan dan merevisi konsultasi ormawanya |
| Pengurus BEM | Ya | Mengelola kalender; mereview karya dan konsultasi; menanggapi aspirasi tanpa melihat identitas pengirim |
| Super Admin | Ya | Menetapkan role dan nama ormawa akun, melepas reviewer konsultasi, mengatur kategori |

**Aturan akun**

- Registrasi hanya untuk email berdomain yang terdaftar di tabel `signup_email_domains` (Perubahan nomor 1).
- Akun baru otomatis berperan Mahasiswa. Role Pengurus Ormawa dan Pengurus BEM ditetapkan manual oleh Super Admin lewat dashboard.
- Super Admin berjumlah dua orang (satu cadangan), dibuat lewat database oleh vendor.
- Mahasiswa biasa tidak memiliki akses ke fitur konsultasi.

## Ruang lingkup MVP

MVP mencakup autentikasi, beranda, dan empat fitur utama dalam versi paling sederhana; fitur lain ditunda.

**Masuk MVP**

- Autentikasi email kampus dengan role.
- Beranda publik.
- Kalender kegiatan (tampilan daftar).
- Karya mahasiswa (ilustrasi dan puisi) dengan review BEM.
- Aspirasi dengan identitas tersembunyi.
- Konsultasi ormawa dengan alur review, resubmit, riwayat, dan file feedback.

**Ditunda dari MVP**

- Tampilan kalender grid bulanan.
- Notifikasi email.
- Pencarian dan filter lanjutan.
- Dashboard statistik.
- Login SSO.
- Pembersihan file otomatis (penghapusan awal dilakukan manual setelah bulan ke-6).
- Editor atau anotasi PDF di dalam aplikasi.

**Urutan pembangunan:** autentikasi dan role, kalender, karya, aspirasi, konsultasi (alur inti dahulu, lalu riwayat dan file feedback).

**Cadangan pemangkasan jika waktu mepet, berurutan:** file feedback BEM menjadi catatan teks saja, lalu riwayat menjadi hanya versi terakhir.

## Kebutuhan fungsional

Enam modul: autentikasi, beranda, kalender, karya, aspirasi, dan konsultasi.

### Autentikasi dan akun

- Registrasi dan login dengan email kampus; email dari domain lain ditolak.
- Role: Mahasiswa (bawaan), Pengurus Ormawa, Pengurus BEM, Super Admin.
- Profil Pengurus Ormawa menyimpan nama ormawa, diisi Super Admin.
- Dashboard Super Admin: ubah role dan nama ormawa, atur kategori, lepas reviewer.

### Beranda

- Halaman publik dengan hero, kegiatan terdekat, dan karya terbaru yang sudah disetujui.
- Antrean BEM dengan penghitung item menunggu (hanya untuk Pengurus BEM).

### Kalender kegiatan

- Publik melihat daftar dan detail kegiatan: judul, deskripsi, tanggal, waktu, lokasi, penyelenggara.
- Hanya Pengurus BEM yang menambah, mengubah, dan menghapus kegiatan.

### Karya mahasiswa

- Mahasiswa login mengirim karya dengan judul, deskripsi, kategori, dan kontributor.
- Kategori **ilustrasi gambar**: unggah satu gambar PNG atau JPG.
- Kategori **puisi**: isi puisi ditulis sebagai teks di form, gambar sampul opsional.
- Status karya: Menunggu, Disetujui, Ditolak. Hanya Pengurus BEM yang memutuskan, dan hanya karya Disetujui tampil di halaman publik.
- Karya yang Ditolak: pengirim melihat alasan penolakan dan dapat mengirim karya baru.

### Aspirasi mahasiswa

- Akun login mengirim aspirasi berupa teks bebas tanpa kategori.
- Identitas pengirim disimpan terpisah dan tidak dapat dibaca Pengurus BEM; yang tampil bagi pengurus hanya isi aspirasi.
- Pengurus BEM mengubah status (Diterima, Diproses, Selesai, Spam, Ditolak) dan menulis tanggapan.
- Pengirim melihat status dan tanggapan hanya di halaman **Aspirasi Saya**. Aspirasi tidak pernah dipublikasikan.

### Konsultasi organisasi

- Hanya Pengurus Ormawa (pengaju) dan Pengurus BEM (reviewer) yang mengakses fitur ini. Ormawa hanya melihat item ormawanya sendiri.
- Pengajuan berisi judul, deskripsi, kategori (proposal, LPJ, surat), dan satu file PDF atau DOCX.
- Tombol **Review** mengubah status dari Submitted ke Review, menjadi nonaktif, dan mengunci item ke satu Pengurus BEM; akun BEM lain tidak dapat mereview item itu. Perubahan ini harus atomik.
- Keputusan Pengurus BEM: **Approved** (final dan terkunci) atau **Rejected**. Rejected wajib disertai catatan dan file PDF feedback hasil edit BEM; pada Approved, catatan dan file bersifat opsional.
- Pengurus Ormawa melakukan **Resubmit** dengan mengunggah file perbaikan pada item yang sama (update, bukan item baru). Status kembali ke Review dengan reviewer yang sama. Resubmit maksimal 3 kali; setelah itu pengajuan baru lewat form awal.
- Halaman **Riwayat** pada tiap item menampilkan semua versi file, keputusan, catatan, dan waktu. File lama tidak ditimpa.
- File feedback hanya PDF dan ditampilkan sebagai gambar per halaman di browser. Anotasi dibuat di luar aplikasi, dengan aplikasi PDF di perangkat pengurus.
- Super Admin dapat **melepas reviewer** bila item macet; status kembali ke Submitted dan aksinya tercatat di riwayat.

Hanya Pengurus BEM yang memutuskan di titik keputusan; Pengurus Ormawa hanya dapat Resubmit setelah Rejected.

## Acceptance criteria

Setiap fitur dianggap selesai bila kriteria berikut lolos uji; kriteria ini dipakai di fase testing dan UAT.

| ID | Fitur | Kriteria yang diuji |
| --- | --- | --- |
| AC-01 | Akun | Registrasi dengan email di luar domain kampus ditolak dengan pesan jelas. |
| AC-02 | Akun | Akun baru berperan Mahasiswa; hanya Super Admin yang dapat mengubah role dan nama ormawa. |
| AC-03 | Akun | Akses ke halaman atau API di luar hak role ditolak, termasuk saat API dipanggil langsung. |
| AC-04 | Kalender | Publik melihat daftar dan detail kegiatan tanpa login. |
| AC-05 | Kalender | Hanya Pengurus BEM yang dapat menambah, mengubah, dan menghapus kegiatan; akun lain ditolak di UI dan API. |
| AC-06 | Kalender | Form menolak judul, tanggal, lokasi, atau penyelenggara kosong, dan waktu selesai sebelum waktu mulai. |
| AC-07 | Karya | Ilustrasi hanya menerima PNG atau JPG dengan ukuran maksimal 2 MB; puisi menerima teks maksimal sekitar 5.000 karakter. |
| AC-08 | Karya | Karya baru berstatus Menunggu dan tidak tampil di halaman publik. |
| AC-09 | Karya | Hanya karya Disetujui tampil publik; pengirim melihat status dan alasan penolakan karyanya sendiri. |
| AC-10 | Karya | Hanya Pengurus BEM yang dapat menyetujui atau menolak karya. |
| AC-11 | Aspirasi | Hanya akun login yang dapat mengirim aspirasi. |
| AC-12 | Aspirasi | Akun Pengurus BEM tidak dapat membaca identitas pengirim, baik lewat UI maupun query langsung ke database. |
| AC-13 | Aspirasi | Pengurus BEM dapat mengubah status dan menulis tanggapan. |
| AC-14 | Aspirasi | Pengirim melihat status dan tanggapan hanya untuk aspirasinya di Aspirasi Saya; tidak ada aspirasi yang tampil publik. |
| AC-15 | Konsultasi | Mahasiswa biasa tidak dapat membuka halaman atau API konsultasi. |
| AC-16 | Konsultasi | Pengurus Ormawa dapat mengajukan dengan kategori dan satu file PDF atau DOCX maksimal 3 MB; status awal Submitted. |
| AC-17 | Konsultasi | Saat dua Pengurus BEM menekan Review bersamaan, hanya satu yang berhasil; tombol menjadi nonaktif dan item terkunci ke reviewer itu. |
| AC-18 | Konsultasi | Rejected ditolak sistem bila tanpa catatan atau tanpa PDF feedback (maksimal 2 MB). |
| AC-19 | Konsultasi | Resubmit memperbarui item yang sama dan mengembalikan status ke Review; resubmit ke-4 ditolak sistem. |
| AC-20 | Konsultasi | Item Approved tidak dapat diubah, termasuk lewat API. |
| AC-21 | Konsultasi | Halaman Riwayat menampilkan semua versi file, keputusan, catatan, dan waktu; file lama tidak tertimpa. |
| AC-22 | Konsultasi | PDF feedback tampil sebagai gambar per halaman; highlight, coretan, dan kotak teks terbaca (sticky note diuji saat UAT). |
| AC-23 | Konsultasi | Super Admin dapat melepas reviewer; status kembali ke Submitted dan aksinya tercatat di riwayat. |
| AC-24 | Konsultasi | Pengurus Ormawa hanya melihat item milik ormawanya sendiri. |
| AC-25 | Umum | Semua halaman dapat dipakai pada layar selebar 360 px tanpa scroll horizontal. |
| AC-26 | Umum | Tidak ada secret di repository, dan service role key tidak muncul di kode yang dikirim ke browser. |
| AC-27 | Umum | Antrean BEM menampilkan jumlah item menunggu: konsultasi Submitted, karya Menunggu, aspirasi Diterima. |

## Kebutuhan nonfungsional

**Keamanan**

- Row Level Security aktif di semua tabel; bucket dokumen konsultasi bersifat privat.
- Validasi input di frontend dan backend; validasi tipe dan ukuran file di server.
- Rate limit pada form kirim (aspirasi, karya, konsultasi).
- Secret hanya di environment variable, tidak pernah di repository; service role key hanya dipakai di server.
- Penguncian item Approved dan batas resubmit ditegakkan di database, bukan hanya di UI.

**Privasi**

- Identitas pengirim aspirasi disimpan terpisah dan tidak dapat dibaca Pengurus BEM maupun Super Admin lewat aplikasi.
- Pemilik project database secara teknis tetap dapat membaca data itu lewat akses langsung; kebijakan privasi wajib menyebutkannya.
- Halaman kebijakan privasi memuat retensi dokumen konsultasi selama 6 bulan.

**Ketersediaan dan operasional**

- Berjalan di layanan gratis untuk 100-500 pengguna.
- Project Supabase gratis dijeda setelah satu minggu tanpa aktivitas, sehingga diperlukan ping berkala otomatis.
- Error handling dengan pesan yang dapat dipahami pengguna, dan log error di sisi server untuk troubleshooting.

**Tampilan**

- Antarmuka berbahasa Indonesia, responsif untuk desktop dan mobile, dengan logo dari BEM.
- Warna primer: navy `#17344f`, biru utama `#205f97`, hero gelap `#173f68`.
- Warna sekunder: biru muda `#d9ecff`, biru terang `#b8dbff`, biru aksen `#91c1ea`.
- Warna tersier: indigo `#315584`, `#3d679b`, `#547fb3`; slate `#8295aa` hingga `#52677e`.
- Warna status: merah untuk bahaya atau error, amber untuk peringatan, hijau emerald untuk sukses. Netral hijau `#64736b` dan `#dce5db` hanya untuk beranda.
- Catatan keterbacaan: slate terang `#8295aa` di atas putih berkontras sekitar 3:1, di bawah batas 4,5:1 untuk teks kecil; pakai untuk border dan label tambahan, bukan teks utama.

## Aturan bisnis dan data

| Aturan | Nilai |
| --- | --- |
| Kategori konsultasi | Proposal, LPJ, surat |
| Kategori karya | Puisi, ilustrasi gambar |
| Kategori aspirasi | Tidak ada (teks bebas) |
| Pengelola kategori | Super Admin |
| Ilustrasi karya | PNG atau JPG, maksimal 2 MB |
| Puisi | Teks maksimal sekitar 5.000 karakter; gambar sampul opsional (PNG atau JPG, maksimal 2 MB) |
| Dokumen konsultasi | PDF atau DOCX, maksimal 3 MB |
| PDF feedback BEM | Hanya PDF, maksimal 2 MB |
| Batas resubmit | 3 kali per item, sehingga satu item berisi paling banyak 4 file ormawa |
| Retensi dokumen konsultasi | 6 bulan |
| Volume konsultasi | 13 ormawa, sekitar 40 pengajuan per ormawa per semester (sekitar 520 item per semester) |
| Storage | Supabase Storage, kuota 1 GB; tinjau ulang saat pemakaian mencapai 70% (Cloudflare R2 tidak dipakai, Perubahan nomor 3) |

Akses file lewat satu modul storage yang tipis agar pemindahan penyimpanan kelak tidak mengubah fitur. Ukuran setiap file dicatat untuk memantau pemakaian. Pada MVP, penghapusan file yang melewati 6 bulan dilakukan manual; titik awal hitungan 6 bulan ditetapkan di fase System Design.

## Batasan, risiko, dan asumsi

Risiko terbesar adalah kuota storage free tier dan kebenaran policy RLS.

| Risiko | Dampak | Penanganan |
| --- | --- | --- |
| Jadwal tidak lagi 48 jam | Fitur konsultasi terlambat | Urutan pembangunan tetap dan cadangan pemangkasan (lihat Ruang lingkup MVP) |
| Kuota Supabase Storage 1 GB tidak cukup untuk sekitar 520 item per semester | Unggahan baru gagal saat kuota penuh | Batas ukuran file, pemantauan pemakaian, tinjau ulang pada 70% |
| Project Supabase gratis dijeda setelah 1 minggu tanpa aktivitas | Aplikasi tidak dapat diakses | Ping berkala otomatis |
| Email verifikasi bawaan Supabase terbatas | Pendaftaran tersendat | SMTP eksternal (didukung paket gratis) |
| Anotasi PDF mungkin tidak terbaca di browser (sticky note) | Feedback tidak terlihat | Pakai highlight, coretan, dan kotak teks; uji dengan aplikasi PDF pengurus BEM saat UAT |
| Pemilik database dapat membaca identitas pengirim aspirasi | Anonimitas tidak mutlak | Dinyatakan di kebijakan privasi; akses database dibatasi |
| Batas penggunaan Vercel Hobby | Hosting terhenti atau dibatasi | Diverifikasi di fase persiapan teknis |

**Asumsi** (dianggap diterima kecuali dikoreksi pemilik produk)

- Semua Pengurus Ormawa dari ormawa yang sama dapat melihat item konsultasi ormawanya.
- Karya yang Ditolak tidak memiliki mekanisme revisi; pengirim melihat alasannya dan mengirim karya baru.
- Pada keputusan Approved, catatan dan file feedback BEM bersifat opsional.
- Super Admin pun tidak melihat identitas aspirasi di dalam aplikasi.
- Status aspirasi: Diterima, Diproses, Selesai, Spam, Ditolak.

**Batasan MVP:** aplikasi berfungsi dan dapat diakses publik dengan keamanan dasar, tetapi belum dinyatakan siap produksi penuh hanya karena berhasil di-deploy.

## UAT

- UAT: diuji oleh 2 Pengurus BEM dan 2 Pengurus Ormawa sebelum dipublikasikan, memakai acceptance criteria AC-01 sampai AC-27.
- Penanggung jawab: Wakil Ketua BEM menyetujui hasil UAT; vendor menangani perbaikan teknis.
