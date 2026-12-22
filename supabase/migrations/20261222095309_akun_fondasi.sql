-- T2.1 account foundation: reference tables, four-role profiles, role helpers,
-- profile trigger, RLS and grants, reference rows. No sample data, no accounts.
-- Runs on an empty database (after the baseline) and on one that still has data.

-- ---------------------------------------------------------------------------
-- Shared updated_at trigger function
-- ---------------------------------------------------------------------------
create function public.atur_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.atur_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Reference tables
-- ---------------------------------------------------------------------------
create table public.ormawa (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  kode text not null unique,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  jenis text not null check (jenis in ('konsultasi', 'karya')),
  nama text not null,
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (jenis, nama)
);

create table public.signup_email_domains (
  id uuid primary key default gen_random_uuid(),
  domain text not null unique check (domain = lower(btrim(domain)) and position('@' in domain) = 0),
  aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger ormawa_updated_at before update on public.ormawa
  for each row execute function public.atur_updated_at();
create trigger categories_updated_at before update on public.categories
  for each row execute function public.atur_updated_at();
create trigger signup_email_domains_updated_at before update on public.signup_email_domains
  for each row execute function public.atur_updated_at();

-- ---------------------------------------------------------------------------
-- profiles: old shape (display_name, student/admin) to the new shape
-- ---------------------------------------------------------------------------
drop policy "Profiles readable by owner or admin" on public.profiles;

alter table public.profiles rename column display_name to nama_lengkap;
alter table public.profiles
  add column email text not null default '',
  add column ormawa_id uuid references public.ormawa (id) on delete restrict,
  add column updated_at timestamptz not null default now();

update public.profiles p
set email = coalesce(u.email, ''),
    nama_lengkap = left(p.nama_lengkap, 100)
from auth.users u
where u.id = p.id;

-- Least privilege: every old role (including 'admin') becomes 'mahasiswa'.
-- Officer and super admin roles are assigned again by hand.
alter table public.profiles drop constraint profiles_role_check;
update public.profiles set role = 'mahasiswa';
alter table public.profiles alter column role set default 'mahasiswa';
alter table public.profiles
  add constraint profiles_role_check
    check (role in ('mahasiswa', 'pengurus_ormawa', 'pengurus_bem', 'super_admin')),
  add constraint profiles_ormawa_sesuai_role_check
    check ((role = 'pengurus_ormawa') = (ormawa_id is not null)),
  add constraint profiles_nama_lengkap_check
    check (char_length(nama_lengkap) <= 100);

-- Accounts that already exist but have no profile yet.
insert into public.profiles (id, email, nama_lengkap)
select u.id,
       coalesce(u.email, ''),
       left(btrim(coalesce(u.raw_user_meta_data ->> 'nama_lengkap', '')), 100)
from auth.users u
on conflict (id) do nothing;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.atur_updated_at();

-- ---------------------------------------------------------------------------
-- Role helpers (read profiles as owner, so policies do not recurse)
-- ---------------------------------------------------------------------------
create function public.app_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = (select auth.uid());
$$;

create function public.app_ormawa()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select ormawa_id from public.profiles where id = (select auth.uid());
$$;

revoke execute on function public.app_role() from public, anon;
revoke execute on function public.app_ormawa() from public, anon;
grant execute on function public.app_role() to authenticated;
grant execute on function public.app_ormawa() to authenticated;

-- Temporary wrapper for the old policies; removed in stage 4.
-- "create or replace" keeps the existing grants (anon and authenticated).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.app_role() in ('pengurus_bem', 'super_admin'), false);
$$;

-- ---------------------------------------------------------------------------
-- Profile creation on new accounts
-- Sign-up metadata is user controlled: only the display name is taken from it,
-- never the role.
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, nama_lengkap)
  values (
    new.id,
    coalesce(new.email, ''),
    left(btrim(coalesce(new.raw_user_meta_data ->> 'nama_lengkap', '')), 100)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Fallback if the trigger is ever detached; safe to call repeatedly.
create function public.pastikan_profil()
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.profiles (id, email, nama_lengkap)
  select u.id,
         coalesce(u.email, ''),
         left(btrim(coalesce(u.raw_user_meta_data ->> 'nama_lengkap', '')), 100)
  from auth.users u
  where u.id = (select auth.uid())
  on conflict (id) do nothing;
$$;

revoke execute on function public.pastikan_profil() from public, anon;
grant execute on function public.pastikan_profil() to authenticated;

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------
alter table public.ormawa enable row level security;
alter table public.categories enable row level security;
alter table public.signup_email_domains enable row level security;

revoke all on table public.profiles, public.ormawa, public.categories, public.signup_email_domains
  from anon, authenticated;

-- profiles: read own row (BEM officers and super admin read all); the only
-- client-writable column is nama_lengkap on the own row.
grant select on public.profiles to authenticated;
grant update (nama_lengkap) on public.profiles to authenticated;

create policy "profiles_baca"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.app_role()) in ('pengurus_bem', 'super_admin')
  );
create policy "profiles_ubah_sendiri"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ormawa and categories: public read, super admin adds and changes.
grant select on public.ormawa, public.categories to anon, authenticated;
grant insert (nama, kode, aktif), update (nama, kode, aktif) on public.ormawa to authenticated;
grant insert (jenis, nama, aktif), update (jenis, nama, aktif) on public.categories to authenticated;

create policy "ormawa_baca"
  on public.ormawa for select to anon, authenticated using (true);
create policy "ormawa_tambah_super_admin"
  on public.ormawa for insert to authenticated
  with check ((select public.app_role()) = 'super_admin');
create policy "ormawa_ubah_super_admin"
  on public.ormawa for update to authenticated
  using ((select public.app_role()) = 'super_admin')
  with check ((select public.app_role()) = 'super_admin');

create policy "categories_baca"
  on public.categories for select to anon, authenticated using (true);
create policy "categories_tambah_super_admin"
  on public.categories for insert to authenticated
  with check ((select public.app_role()) = 'super_admin');
create policy "categories_ubah_super_admin"
  on public.categories for update to authenticated
  using ((select public.app_role()) = 'super_admin')
  with check ((select public.app_role()) = 'super_admin');

-- signup_email_domains: no grants and no policies for client roles on purpose.
-- Changed by the vendor via SQL only.

-- ---------------------------------------------------------------------------
-- Reference rows
-- ---------------------------------------------------------------------------
insert into public.signup_email_domains (domain) values
  ('utb-univ.ac.id'),
  ('gmail.com');

insert into public.categories (jenis, nama) values
  ('konsultasi', 'Proposal'),
  ('konsultasi', 'LPJ'),
  ('konsultasi', 'Surat'),
  ('karya', 'Puisi'),
  ('karya', 'Ilustrasi Gambar');

insert into public.ormawa (nama, kode) values
  ('HMPS S1 KEPERAWATAN', 'hmps-s1keperawatan'),
  ('HMPS D3 KEPERAWATAN', 'hmps-d3keperawatan'),
  ('HIMA KEPERAWATAN', 'hima-keperawatan'),
  ('HMPS D3 OPTOMETRI', 'hmps-d3optometri'),
  ('HMPS S1 KEBIDANAN', 'hmps-s1kebidanan'),
  ('HMPS S1 KESEHATAN MASYARAKAT', 'hmps-s1kesmas'),
  ('LSM PIKMA PROKSIMA', 'lsm-pikmaproksima'),
  ('UKM DHB VENTURE', 'ukm-dhbventure'),
  ('UKM LDK IKATAN GENERASI ISLAM', 'ukm-ldkigi'),
  ('UKM ARTERI PERS KAMPUS', 'ukm-arteripers'),
  ('UKM TIM KESEHATAN', 'ukm-timkesehatan'),
  ('LSM SATGAS ANTI NARKOBA', 'lsm-satgasantinarkoba'),
  ('UKK RESIMEN MAHASISWA', 'ukk-resimenmahasiswa'),
  ('BEM KM STIKes Dharma Husada', 'bem');
