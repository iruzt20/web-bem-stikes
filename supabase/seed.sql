-- Data contoh untuk project TESTING saja. Semua judul berawalan [CONTOH].
-- Jangan dijalankan di produksi.

begin;

-- Guard: a work titled neither [CONTOH] nor [UJI] means this database holds real
-- data. The error aborts the transaction, so nothing in this file is applied.
do $$
begin
  if exists (select 1 from public.works
             where judul not like '[CONTOH]%' and judul not like '[UJI]%') then
    raise exception 'dibatalkan: ada karya selain [CONTOH] dan [UJI]';
  end if;
end
$$;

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

-- Puisi saja: gambar butuh file di bucket karya. Pengunggah diambil dari akun
-- uji yang sudah ada (mahasiswa tertua). Kuota harian tidak berlaku di SQL editor.
insert into public.works (id, pengunggah_id, judul, deskripsi, category_id, kontributor, isi_puisi, status, reviewed_at)
select v.id::uuid, p.id, v.judul, 'Data contoh untuk pengujian.', c.id, 'Penulis Contoh',
       'Baris puisi contoh.', v.status, v.ditinjau
from (values
  ('22000000-0000-4000-8000-000000000001', '[CONTOH] Puisi Contoh', 'disetujui', now()),
  ('22000000-0000-4000-8000-000000000002', '[CONTOH] Karya Menunggu Tinjauan', 'menunggu', null::timestamptz)
) as v (id, judul, status, ditinjau)
cross join (select id from public.categories where jenis = 'karya' and bentuk = 'puisi' limit 1) as c
cross join (select id from public.profiles where role = 'mahasiswa' order by created_at limit 1) as p
on conflict (id) do nothing;

insert into public.aspirations (id, author_name, anonymous, category, target_unit, message, status, reviewed_at)
values
  ('33000000-0000-4000-8000-000000000001', null, true, 'Fasilitas', 'BEM KM', '[CONTOH] Aspirasi contoh yang sudah disetujui.', 'approved', now()),
  ('33000000-0000-4000-8000-000000000002', null, true, 'Akademik', 'BEM KM', '[CONTOH] Aspirasi contoh yang masih menunggu.', 'pending', null)
on conflict (id) do nothing;

commit;
