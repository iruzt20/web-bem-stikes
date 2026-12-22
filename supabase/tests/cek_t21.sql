-- Run by a human in the SQL editor of the TESTING project, after T2.1 is pushed.
-- Run the whole file at once. It returns one row. The test account is deleted
-- before the commit, so nothing remains (a failure rolls everything back).
--
-- Expected: role = mahasiswa (the metadata asks for super_admin),
-- ormawa_id = null, nama_lengkap = [UJI] Nama,
-- ormawa = 14, categories = 5, domains = 2.
drop table if exists hasil_t21;

begin;

insert into auth.users (id, email, raw_user_meta_data)
values (
  '00000000-0000-4000-8000-0000000000aa',
  'uji-t21@example.invalid',
  '{"role": "super_admin", "nama_lengkap": "[UJI] Nama"}'
);

create temporary table hasil_t21 as
select
  p.role,
  p.ormawa_id,
  p.nama_lengkap,
  (select count(*) from public.ormawa) as ormawa,
  (select count(*) from public.categories) as categories,
  (select count(*) from public.signup_email_domains) as domains
from public.profiles p
where p.id = '00000000-0000-4000-8000-0000000000aa';

delete from auth.users where id = '00000000-0000-4000-8000-0000000000aa';

commit;

-- Must stay the last statement: the SQL editor shows only the last result.
select * from hasil_t21;
