-- Rights audit (docs/UJI_RLS.md: R-37 and R-60 to R-62, plus the archive schema), run by a human in the
-- SQL editor of the TESTING project. Run the whole file at once. It only reads
-- the system catalogs and returns one table; paste all rows into the report.
--
-- status: OK        matches the design
--         SEMENTARA old access that a Stage 3 migration removes
--         BELUM     the object to check does not exist yet
--         GAGAL     differs from this file's expectation; investigate
--
-- Update the "expected" lists here in the same task as any new grant or function.

with
roles (role_name) as (
  values ('anon'), ('authenticated')
),
tables as (
  select c.oid, c.relname, c.relkind, c.relrowsecurity
  from pg_catalog.pg_class c
  where c.relnamespace = 'public'::regnamespace
    and c.relkind in ('r', 'p', 'v', 'm', 'f')
),

-- R-60: write rights that exist, per role, table and privilege. INSERT and
-- UPDATE list the writable columns; DELETE and TRUNCATE apply to whole rows.
actual_writes as (
  select r.role_name, t.relname, p.privilege,
         string_agg(a.attname::text, ',' order by a.attname::text) as columns
  from roles r
  cross join tables t
  cross join (values ('INSERT'), ('UPDATE')) as p (privilege)
  join pg_catalog.pg_attribute a
    on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
  where has_column_privilege(r.role_name, t.oid, a.attnum, p.privilege)
  group by r.role_name, t.relname, p.privilege

  union all

  select r.role_name, t.relname, p.privilege, '*'
  from roles r
  cross join tables t
  cross join (values ('DELETE'), ('TRUNCATE')) as p (privilege)
  where has_table_privilege(r.role_name, t.oid, p.privilege)
),
expected_writes (role_name, relname, privilege, columns, status) as (
  values
    ('authenticated', 'profiles', 'UPDATE', 'nama_lengkap', 'OK'),
    ('authenticated', 'ormawa', 'INSERT', 'aktif,kode,nama', 'OK'),
    ('authenticated', 'ormawa', 'UPDATE', 'aktif,kode,nama', 'OK'),
    ('authenticated', 'categories', 'INSERT', 'aktif,bentuk,jenis,nama', 'OK'),
    ('authenticated', 'categories', 'UPDATE', 'aktif,bentuk,jenis,nama', 'OK'),
    -- Rows limited by RLS to the owner; status changes only through review_karya.
    ('authenticated', 'works', 'INSERT', 'category_id,deskripsi,id,isi_puisi,judul,kontributor,media_path', 'OK'),
    ('authenticated', 'works', 'UPDATE', 'category_id,deskripsi,isi_puisi,judul,kontributor,media_path', 'OK'),
    ('authenticated', 'works', 'DELETE', '*', 'OK'),
    -- Old open submission (T3.3.1 replaces this table).
    ('anon', 'aspirations', 'INSERT', 'anonymous,author_name,category,message,target_unit', 'SEMENTARA'),
    ('authenticated', 'aspirations', 'INSERT', 'anonymous,author_name,category,message,target_unit', 'SEMENTARA'),
    -- Rows limited by RLS to BEM officers and the super admin.
    ('authenticated', 'calendar_events', 'INSERT', 'deskripsi,event_end,event_start,judul,lokasi,penyelenggara_id', 'OK'),
    ('authenticated', 'calendar_events', 'UPDATE', 'deskripsi,event_end,event_start,judul,lokasi,penyelenggara_id', 'OK'),
    ('authenticated', 'calendar_events', 'DELETE', '*', 'OK')
),
r60 as (
  select 'R-60' as kasus,
         format('%s %s %s', coalesce(a.role_name, e.role_name),
                coalesce(a.privilege, e.privilege), coalesce(a.relname, e.relname)) as objek,
         case
           when a.role_name is null then 'hak yang diharapkan tidak ada'
           when e.role_name is null then 'hak tak terduga: ' || a.columns
           when a.columns <> e.columns then 'kolom berbeda: ' || a.columns
           else a.columns
         end as temuan,
         case
           when a.columns is not distinct from e.columns then e.status
           else 'GAGAL'
         end as status
  from actual_writes a
  full join expected_writes e
    on e.role_name = a.role_name and e.relname = a.relname and e.privilege = a.privilege
),

-- R-61: RLS on every table. A view or foreign table has no RLS of its own.
r61 as (
  select 'R-61' as kasus,
         t.relname::text as objek,
         case
           when t.relkind not in ('r', 'p') then 'view atau foreign table di schema public'
           when t.relrowsecurity then 'RLS aktif'
           else 'RLS MATI'
         end as temuan,
         case when t.relkind in ('r', 'p') and t.relrowsecurity then 'OK' else 'GAGAL' end as status
  from tables t
),

-- R-62: who can execute each function, and whether SECURITY DEFINER functions
-- have a locked search_path.
expected_functions (signature, anon_execute, auth_execute, status) as (
  values
    ('app_ormawa()', false, true, 'OK'),
    ('app_role()', false, true, 'OK'),
    ('atur_updated_at()', false, false, 'OK'),
    ('batasi_karya()', false, false, 'OK'),
    ('handle_new_user()', false, false, 'OK'),
    ('hook_before_user_created(jsonb)', false, false, 'OK'),
    ('is_admin()', true, true, 'SEMENTARA'),
    ('jumlah_file_karya_lepas()', false, true, 'OK'),
    ('pastikan_profil()', false, true, 'OK'),
    ('periksa_karya()', false, false, 'OK'),
    ('review_karya(uuid,text,timestamp with time zone,text)', false, true, 'OK'),
    ('ubah_role(uuid,text,uuid)', false, true, 'OK')
),
actual_functions as (
  select format('%s(%s)', p.proname,
                replace(pg_catalog.oidvectortypes(p.proargtypes), ', ', ',')) as signature,
         has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
         has_function_privilege('authenticated', p.oid, 'EXECUTE') as auth_execute,
         p.prosecdef,
         coalesce('search_path=""' = any (p.proconfig), false) as path_locked
  from pg_catalog.pg_proc p
  where p.pronamespace = 'public'::regnamespace
),
r62 as (
  select 'R-62' as kasus,
         coalesce(a.signature, e.signature) as objek,
         case
           when a.signature is null then 'fungsi yang diharapkan tidak ada'
           else format('anon=%s authenticated=%s security_definer=%s search_path_terkunci=%s',
                       a.anon_execute, a.auth_execute, a.prosecdef, a.path_locked)
         end as temuan,
         case
           when a.anon_execute = e.anon_execute
                and a.auth_execute = e.auth_execute
                and (a.path_locked or not a.prosecdef)
           then e.status
           else 'GAGAL'
         end as status
  from actual_functions a
  full join expected_functions e on e.signature = a.signature
),

-- R-37: aspirations holds no sender; aspiration_senders holds no time.
r37 as (
  select 'R-37' as kasus,
         'aspirations dan aspiration_senders' as objek,
         case
           when to_regclass('public.aspiration_senders') is null
             then 'aspiration_senders belum ada (Stage 3.3)'
           else 'kolom aspirations: ' || (
                  select string_agg(column_name::text, ',' order by ordinal_position)
                  from information_schema.columns
                  where table_schema = 'public' and table_name = 'aspirations')
                || '; kolom aspiration_senders: ' || (
                  select string_agg(column_name::text, ',' order by ordinal_position)
                  from information_schema.columns
                  where table_schema = 'public' and table_name = 'aspiration_senders')
         end as temuan,
         case
           when to_regclass('public.aspiration_senders') is null then 'BELUM'
           when exists (
             select 1 from information_schema.columns
             where table_schema = 'public'
               and (
                 (table_name = 'aspirations'
                  and column_name ~ '(user|sender|pengirim|author|anonymous|email|dibuat_oleh)')
                 or (table_name = 'aspiration_senders'
                     and (data_type like 'timestamp%' or data_type like 'time %' or data_type = 'date'))
               )
           ) then 'GAGAL'
           else 'OK'
         end as status
),

-- Archived old tables: client roles must not reach the schema or any table in it.
arsip as (
  select 'ARSIP' as kasus,
         format('%s pada arsip_lama', r.role_name) as objek,
         case when x.terbuka then 'bisa diakses' else 'tertutup' end as temuan,
         case when x.terbuka then 'GAGAL' else 'OK' end as status
  from roles r
  cross join lateral (
    select has_schema_privilege(r.role_name, 'arsip_lama', 'USAGE')
      or exists (
        select 1
        from pg_catalog.pg_class c
        where c.relnamespace = 'arsip_lama'::regnamespace
          and c.relkind = 'r'
          and (has_any_column_privilege(r.role_name, c.oid, 'SELECT, INSERT, UPDATE')
               or has_table_privilege(r.role_name, c.oid, 'DELETE, TRUNCATE'))
      ) as terbuka
  ) x
),

-- calendar_events.dibuat_oleh is not readable through the API.
kolom_tertutup as (
  select 'R-10' as kasus,
         format('%s SELECT calendar_events.dibuat_oleh', r.role_name) as objek,
         case when has_column_privilege(r.role_name, 'public.calendar_events', 'dibuat_oleh', 'SELECT')
              then 'bisa dibaca' else 'tertutup' end as temuan,
         case when has_column_privilege(r.role_name, 'public.calendar_events', 'dibuat_oleh', 'SELECT')
              then 'GAGAL' else 'OK' end as status
  from roles r
  union all
  -- Nor is works.reviewed_by.
  select 'R-24',
         format('%s SELECT works.reviewed_by', r.role_name),
         case when has_column_privilege(r.role_name, 'public.works', 'reviewed_by', 'SELECT')
              then 'bisa dibaca' else 'tertutup' end,
         case when has_column_privilege(r.role_name, 'public.works', 'reviewed_by', 'SELECT')
              then 'GAGAL' else 'OK' end
  from roles r
)

select kasus, objek, temuan, status
from (
  select * from r37
  union all select * from arsip
  union all select * from kolom_tertutup
  union all select * from r60
  union all select * from r61
  union all select * from r62
) as hasil
order by (status <> 'GAGAL'), kasus, objek;
