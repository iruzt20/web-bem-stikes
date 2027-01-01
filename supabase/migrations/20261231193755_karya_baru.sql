-- T3.2.1 student works: rebuild works (owner, review status, poem or image), the
-- private bucket karya, their RLS and grants, the daily submission limit and
-- review_karya. The old table is moved, with its rows, to schema arsip_lama.
-- A rejected or withdrawn work is final: the student submits a new one.
-- No sample data.

-- ---------------------------------------------------------------------------
-- Keep the old table; close the old upload path
-- ---------------------------------------------------------------------------
-- Both storage policies go: the read policy points at the old table, and the
-- insert policy lets visitors upload. Bucket works-files itself is released in
-- stage 4.
drop policy if exists "Visitors submit karya files" on storage.objects;
drop policy if exists "Approved karya files and admins can read" on storage.objects;
drop policy if exists "Public reads approved works and admins read queue" on public.works;
drop policy if exists "Public submits pending works" on public.works;
revoke all on table public.works from anon, authenticated;

create schema if not exists arsip_lama;
revoke all on schema arsip_lama from public, anon, authenticated;
-- Indexes and constraints move with the table, so their names are free again.
alter table public.works set schema arsip_lama;

-- The calendar table archived in T3.1.1 still points at auth.users without an
-- "on delete" rule, which would block deleting an account that added an event.
alter table arsip_lama.calendar_events
  drop constraint if exists calendar_events_created_by_fkey;

-- ---------------------------------------------------------------------------
-- Which work categories are images and which are poems
-- ---------------------------------------------------------------------------
-- A column, not the name, so that renaming a category changes nothing. A karya
-- category without bentuk cannot receive works.
alter table public.categories
  add column bentuk text
    constraint categories_bentuk_check
      check (bentuk is null or (jenis = 'karya' and bentuk in ('gambar', 'puisi')));

update public.categories set bentuk = 'puisi' where jenis = 'karya' and nama = 'Puisi';
update public.categories set bentuk = 'gambar' where jenis = 'karya' and nama = 'Ilustrasi Gambar';

grant insert (bentuk), update (bentuk) on public.categories to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.works (
  id uuid primary key default gen_random_uuid(),
  pengunggah_id uuid not null default auth.uid()
    references public.profiles (id) on delete cascade,
  judul text not null
    constraint works_judul_check
      check (judul ~ '\S' and char_length(judul) <= 150),
  deskripsi text not null
    constraint works_deskripsi_check
      check (deskripsi ~ '\S' and char_length(deskripsi) <= 2000),
  category_id uuid not null
    references public.categories (id) on delete restrict,
  kontributor text not null
    constraint works_kontributor_check
      check (kontributor ~ '\S' and char_length(kontributor) <= 200),
  isi_puisi text
    constraint works_isi_puisi_check
      check (isi_puisi is null or (isi_puisi ~ '\S' and char_length(isi_puisi) <= 5000)),
  media_path text unique,
  status text not null default 'menunggu'
    constraint works_status_check
      check (status in ('menunggu', 'disetujui', 'ditolak')),
  alasan_penolakan text
    constraint works_alasan_check
      check (alasan_penolakan ~ '\S' and char_length(alasan_penolakan) <= 1000),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint works_alasan_sesuai_status_check
    check ((status = 'ditolak') = (alasan_penolakan is not null))
);

create index works_status_created_at_idx on public.works (status, created_at desc);
create index works_pengunggah_id_idx on public.works (pengunggah_id);

-- One row per submission, so that deleting a work does not give the quota back.
-- No grants and no policies for client roles on purpose.
create table public.work_submissions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index work_submissions_user_id_idx on public.work_submissions (user_id, created_at);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------
-- At most 5 submissions per account per 24 hours.
create function public.batasi_karya()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Rows written outside an account session (SQL editor, seed) do not count.
  if (select auth.uid()) is null then
    return new;
  end if;

  -- Parallel submissions of one account wait here, so each one counts the rows
  -- committed by the others.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('public.works:' || new.pengunggah_id::text, 0)
  );

  delete from public.work_submissions s
  where s.user_id = new.pengunggah_id and s.created_at <= now() - interval '24 hours';

  if (select count(*) from public.work_submissions s where s.user_id = new.pengunggah_id) >= 5 then
    raise exception 'batas_karya';
  end if;

  insert into public.work_submissions (user_id) values (new.pengunggah_id);
  return new;
end;
$$;

-- Category and content must match, and media_path must be the owner's own file
-- for this work. Runs as the caller: the owner can read their own objects.
-- review_karya changes none of these columns, so it does not fire this trigger.
create function public.periksa_karya()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_bentuk text;
  v_aktif boolean;
begin
  select c.bentuk, c.aktif into v_bentuk, v_aktif
  from public.categories c
  where c.id = new.category_id and c.jenis = 'karya';

  -- An edit may keep a category that has since been deactivated.
  if v_bentuk is null
     or (not v_aktif and (tg_op = 'INSERT' or new.category_id is distinct from old.category_id)) then
    raise exception 'kategori_tidak_valid';
  end if;

  if v_bentuk = 'puisi' and new.isi_puisi is null then
    raise exception 'isi_puisi_wajib';
  end if;

  if v_bentuk = 'gambar' then
    if new.media_path is null then
      raise exception 'gambar_wajib';
    end if;
    if new.isi_puisi is not null then
      raise exception 'isi_puisi_tidak_boleh';
    end if;
  end if;

  if new.media_path is not null then
    if new.media_path !~ ('^' || new.pengunggah_id::text || '/' || new.id::text
                          || '/[0-9a-f-]{36}\.(png|jpg)$')
       or not exists (
         select 1 from storage.objects o
         where o.bucket_id = 'karya' and o.name = new.media_path
       ) then
      raise exception 'file_tidak_valid';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.batasi_karya() from public, anon, authenticated;
revoke execute on function public.periksa_karya() from public, anon, authenticated;

-- BEFORE triggers run in name order: content check first, then the quota.
create trigger works_10_periksa
  before insert or update of category_id, isi_puisi, media_path on public.works
  for each row execute function public.periksa_karya();
create trigger works_20_batas
  before insert on public.works
  for each row execute function public.batasi_karya();
create trigger works_updated_at before update on public.works
  for each row execute function public.atur_updated_at();

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------
alter table public.works enable row level security;
alter table public.work_submissions enable row level security;

-- New tables in public get default privileges; start from none.
revoke all on table public.works, public.work_submissions from anon, authenticated;

-- status, pengunggah_id and the review columns cannot be written by clients, so
-- a new work is always 'menunggu'. reviewed_by is not readable through the API.
grant select (id, judul, deskripsi, category_id, kontributor, isi_puisi, media_path, status,
              created_at, updated_at)
  on public.works to anon, authenticated;
grant select (pengunggah_id, alasan_penolakan, reviewed_at)
  on public.works to authenticated;
grant insert (id, judul, deskripsi, category_id, kontributor, isi_puisi, media_path)
  on public.works to authenticated;
grant update (judul, deskripsi, category_id, kontributor, isi_puisi, media_path)
  on public.works to authenticated;
grant delete on public.works to authenticated;

-- Two read policies on purpose: anon cannot execute app_role().
create policy "works_baca_disetujui"
  on public.works for select to anon, authenticated
  using (status = 'disetujui');
create policy "works_baca_pemilik_bem"
  on public.works for select to authenticated
  using (
    pengunggah_id = (select auth.uid())
    or (select public.app_role()) in ('pengurus_bem', 'super_admin')
  );
create policy "works_tambah_pemilik"
  on public.works for insert to authenticated
  with check (pengunggah_id = (select auth.uid()) and status = 'menunggu');
create policy "works_ubah_pemilik"
  on public.works for update to authenticated
  using (pengunggah_id = (select auth.uid()) and status = 'menunggu')
  with check (pengunggah_id = (select auth.uid()) and status = 'menunggu');
create policy "works_hapus_pemilik"
  on public.works for delete to authenticated
  using (pengunggah_id = (select auth.uid()) and status in ('menunggu', 'ditolak'));

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('karya', 'karya', false, 2097152, array['image/png', 'image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Guests need this to get a signed URL for an approved work.
create policy "karya_file_baca_disetujui"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'karya'
    and exists (
      select 1 from public.works w
      where w.media_path = objects.name and w.status = 'disetujui'
    )
  );
create policy "karya_file_baca_pemilik_bem"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'karya'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.app_role()) in ('pengurus_bem', 'super_admin')
    )
  );
-- Files in the caller's own folder that no work points at. Caps uploads that
-- never become a work. Security definer: a policy on storage.objects cannot
-- query storage.objects itself. The count is not locked, so parallel uploads can
-- pass the cap by a few.
create function public.jumlah_file_karya_lepas()
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)
  from storage.objects o
  where o.bucket_id = 'karya'
    and (storage.foldername(o.name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.works w where w.media_path = o.name);
$$;

revoke execute on function public.jumlah_file_karya_lepas() from public, anon;
grant execute on function public.jumlah_file_karya_lepas() to authenticated;

create policy "karya_file_tambah_pemilik"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'karya'
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg)$')
    and (select public.jumlah_file_karya_lepas()) < 10
  );
-- A file that a work still points at cannot be removed, so it cannot be swapped
-- under the same name after a review. No update policy: never overwritten.
create policy "karya_file_hapus_pemilik"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'karya'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.works w where w.media_path = objects.name)
  );

-- ---------------------------------------------------------------------------
-- Review: the only client path that changes works.status
-- ---------------------------------------------------------------------------
-- menunggu -> disetujui or ditolak; disetujui -> ditolak (withdrawal). A reason
-- is required for ditolak. Nobody reviews their own work. p_updated_at is the
-- value the reviewer saw, so a work edited in the meantime is not decided.
create function public.review_karya(
  p_id uuid,
  p_status text,
  p_updated_at timestamptz,
  p_alasan text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_karya public.works%rowtype;
  v_alasan text;
begin
  if coalesce((select public.app_role()) not in ('pengurus_bem', 'super_admin'), true) then
    raise exception 'tidak_berwenang' using errcode = '42501';
  end if;

  if p_status is null or p_status not in ('disetujui', 'ditolak') then
    raise exception 'status_tidak_valid';
  end if;

  select * into v_karya from public.works w where w.id = p_id for update;

  if not found then
    raise exception 'karya_tidak_ada';
  end if;

  if v_karya.pengunggah_id = (select auth.uid()) then
    -- Default errcode on purpose: the API maps every 42501 to tidak_berwenang.
    raise exception 'karya_sendiri';
  end if;

  if not (v_karya.status = 'menunggu'
          or (v_karya.status = 'disetujui' and p_status = 'ditolak')) then
    raise exception 'status_tidak_sesuai';
  end if;

  if p_status = 'ditolak' then
    if p_alasan is null or p_alasan !~ '\S' then
      raise exception 'alasan_wajib';
    end if;
    v_alasan := btrim(p_alasan, E' \t\r\n');
  end if;

  if v_karya.updated_at is distinct from p_updated_at then
    raise exception 'berubah';
  end if;

  if p_status = 'disetujui' and v_karya.media_path is not null and not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'karya' and o.name = v_karya.media_path
  ) then
    raise exception 'file_tidak_valid';
  end if;

  update public.works
  set status = p_status,
      alasan_penolakan = v_alasan,
      reviewed_by = (select auth.uid()),
      reviewed_at = now()
  where id = p_id;
end;
$$;

revoke execute on function public.review_karya(uuid, text, timestamptz, text) from public, anon;
grant execute on function public.review_karya(uuid, text, timestamptz, text) to authenticated;
