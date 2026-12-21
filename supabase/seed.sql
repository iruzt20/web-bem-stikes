-- Data contoh untuk project TESTING saja. Semua judul berawalan [CONTOH].
-- Jangan dijalankan di produksi.

insert into public.calendar_events (id, event_date, title, category, event_time, description)
values
  ('contoh-agenda-1', '2026-10-04', '[CONTOH] Baksos dan Pemeriksaan Mata Gratis', 'Pengabdian', '08:00 - Selesai', 'Data contoh untuk pengujian.'),
  ('contoh-agenda-2', '2026-10-12', '[CONTOH] Workshop Penulisan Proposal', 'Akademik', '13:30 WIB', 'Data contoh untuk pengujian.'),
  ('contoh-agenda-3', '2026-10-20', '[CONTOH] Pelantikan Pengurus Ormawa', 'Organisasi', '09:00 WIB', 'Data contoh untuk pengujian.'),
  ('contoh-agenda-4', '2026-10-28', '[CONTOH] Rapat Koordinasi BEM dan Prodi', 'Internal', '15:00 WIB', 'Data contoh untuk pengujian.')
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