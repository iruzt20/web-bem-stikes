-- Data contoh untuk project TESTING saja. Semua judul berawalan [CONTOH].
-- Jangan dijalankan di produksi.

insert into public.calendar_events (id, judul, deskripsi, event_start, event_end, lokasi, penyelenggara_id)
select v.id::uuid, v.judul, 'Data contoh untuk pengujian.',
       v.mulai::timestamptz, v.selesai::timestamptz, '[CONTOH] ' || v.lokasi, o.id
from (values
  -- Tanpa waktu selesai.
  ('11000000-0000-4000-8000-000000000001', '[CONTOH] Baksos dan Pemeriksaan Mata Gratis',
   '2026-10-04 08:00+07', null, 'Balai Warga', 'bem'),
  -- Pukul 00.30 WIB (tanggal UTC sehari lebih awal).
  ('11000000-0000-4000-8000-000000000002', '[CONTOH] Renungan Malam',
   '2026-10-12 00:30+07', null, 'Aula Kampus', 'bem'),
  -- Lintas hari.
  ('11000000-0000-4000-8000-000000000003', '[CONTOH] Latihan Kepemimpinan',
   '2026-10-20 08:00+07', '2026-10-22 16:00+07', 'Wisma Pelatihan', 'ukm-ldkigi'),
  ('11000000-0000-4000-8000-000000000004', '[CONTOH] Rapat Koordinasi BEM dan Prodi',
   '2026-10-28 15:00+07', '2026-10-28 17:00+07', 'Ruang Rapat', 'bem'),
  -- Mendatang, untuk beranda.
  ('11000000-0000-4000-8000-000000000005', '[CONTOH] Workshop Penulisan Proposal',
   '2027-01-18 13:30+07', '2027-01-18 16:00+07', 'Ruang Kelas 2', 'hima-keperawatan'),
  ('11000000-0000-4000-8000-000000000006', '[CONTOH] Pelantikan Pengurus Ormawa',
   '2027-02-08 09:00+07', null, 'Aula Kampus', 'bem')
) as v (id, judul, mulai, selesai, lokasi, kode)
join public.ormawa o on o.kode = v.kode
on conflict (id) do nothing;

insert into public.works (id, title, author_name, author_email, category, description, status, reviewed_at)
values
  ('22000000-0000-4000-8000-000000000001', '[CONTOH] Puisi Contoh', 'Penulis Contoh', 'contoh@example.invalid', 'Puisi', 'Karya contoh untuk pengujian.', 'approved', now()),
  ('22000000-0000-4000-8000-000000000002', '[CONTOH] Karya Menunggu Tinjauan', 'Penulis Contoh', 'contoh@example.invalid', 'Puisi', 'Karya contoh berstatus pending.', 'pending', null)
on conflict (id) do nothing;

insert into public.aspirations (id, author_name, anonymous, category, target_unit, message, status, reviewed_at)
values
  ('33000000-0000-4000-8000-000000000001', null, true, 'Fasilitas', 'BEM KM', '[CONTOH] Aspirasi contoh yang sudah disetujui.', 'approved', now()),
  ('33000000-0000-4000-8000-000000000002', null, true, 'Akademik', 'BEM KM', '[CONTOH] Aspirasi contoh yang masih menunggu.', 'pending', null)
on conflict (id) do nothing;