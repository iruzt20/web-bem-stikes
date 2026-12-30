-- T3.1.1 checks, run by a human in the SQL editor of the TESTING project, after
-- the migration is pushed and seed.sql is run. Run the whole file at once. It
-- returns one row. The inserted event is deleted before the commit.
--
-- Expected: baris_lama = 4 (testing only; 0 is valid where the old table was
-- empty), arsip_tertutup = true, dibuat_oleh_terisi = true.
drop table if exists hasil_t311;

begin;

-- Act as a BEM officer, as the API would: dibuat_oleh must come from the session.
select set_config(
  'request.jwt.claims',
  json_build_object('sub', id, 'role', 'authenticated')::text,
  true
)
from public.profiles
where role = 'pengurus_bem'
order by id
limit 1;

set local role authenticated;

insert into public.calendar_events (judul, event_start, lokasi, penyelenggara_id)
select '[UJI] cek_t311', now(), '[UJI] Aula', id
from public.ormawa
where kode = 'bem';

reset role;

create temporary table hasil_t311 as
select
  (select count(*) from arsip_lama.calendar_events) as baris_lama,
  not (
    has_schema_privilege('anon', 'arsip_lama', 'USAGE')
    or has_schema_privilege('authenticated', 'arsip_lama', 'USAGE')
    or has_table_privilege('anon', 'arsip_lama.calendar_events', 'SELECT')
    or has_table_privilege('authenticated', 'arsip_lama.calendar_events', 'SELECT')
  ) as arsip_tertutup,
  (
    select coalesce(bool_and(e.dibuat_oleh = (select auth.uid())), false)
    from public.calendar_events e
    where e.judul = '[UJI] cek_t311'
  ) as dibuat_oleh_terisi;

delete from public.calendar_events where judul = '[UJI] cek_t311';

commit;

-- Must stay the last statement: the SQL editor shows only the last result.
select * from hasil_t311;
