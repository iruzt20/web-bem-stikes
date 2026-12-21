-- 0001 baseline: lapisan data lama untuk halaman aktif (kegiatan, karya, aspirasi, profil).
-- Setia pada perilaku lama; perbaikan dari audit masuk migrasi berikutnya.
-- Tidak dibuat: documents, gallery_posts, organization_people (halaman disembunyikan).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now()
);

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table public.works (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author_name text not null,
  author_email text not null,
  category text not null,
  description text not null,
  file_path text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table public.aspirations (
  id uuid primary key default gen_random_uuid(),
  author_name text,
  anonymous boolean not null default false,
  category text not null,
  target_unit text not null default 'BEM KM',
  message text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table public.calendar_events (
  id text primary key,
  event_date date not null,
  title text not null,
  category text not null,
  event_time text not null,
  description text not null default '',
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create index works_status_created_at_idx on public.works (status, created_at desc);
create index aspirations_status_created_at_idx on public.aspirations (status, created_at desc);
create index calendar_events_date_idx on public.calendar_events (event_date);

alter table public.profiles enable row level security;
alter table public.works enable row level security;
alter table public.aspirations enable row level security;
alter table public.calendar_events enable row level security;

revoke all on table public.profiles, public.works, public.aspirations, public.calendar_events from anon, authenticated;

grant select (id, display_name, role) on public.profiles to authenticated;

grant select (id, title, author_name, category, description, file_path, status, created_at, reviewed_at)
  on public.works to anon, authenticated;
grant insert (title, author_name, author_email, category, description, file_path)
  on public.works to anon, authenticated;

grant select (id, author_name, anonymous, category, target_unit, message, status, created_at, reviewed_at)
  on public.aspirations to anon, authenticated;
grant insert (author_name, anonymous, category, target_unit, message)
  on public.aspirations to anon, authenticated;

grant select on public.calendar_events to anon, authenticated;
grant insert, update, delete on public.calendar_events to authenticated;

create policy "Profiles readable by owner or admin"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

create policy "Public reads approved works and admins read queue"
  on public.works for select to anon, authenticated
  using (status = 'approved' or (select public.is_admin()));
create policy "Public submits pending works"
  on public.works for insert to anon, authenticated
  with check (status = 'pending');

create policy "Public reads approved aspirations and admins read queue"
  on public.aspirations for select to anon, authenticated
  using (status = 'approved' or (select public.is_admin()));
create policy "Public submits pending aspirations"
  on public.aspirations for insert to anon, authenticated
  with check (status = 'pending');

create policy "Public reads calendar events"
  on public.calendar_events for select to anon, authenticated using (true);
create policy "Admins manage calendar events"
  on public.calendar_events for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('works-files', 'works-files', false, 5242880, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Visitors submit karya files"
  on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'works-files');
create policy "Approved karya files and admins can read"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'works-files'
    and (
      (select public.is_admin())
      or exists (
        select 1 from public.works
        where works.file_path = storage.objects.name and works.status = 'approved'
      )
    )
  );