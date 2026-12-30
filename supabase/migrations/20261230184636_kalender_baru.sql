-- T3.1.1 calendar: rebuild calendar_events (timestamptz start and end, location,
-- organizer) with its RLS and grants. The old table is moved, with its rows, to
-- schema arsip_lama, which client roles cannot reach. Runs whether the old table
-- is empty or not. No sample data.

-- ---------------------------------------------------------------------------
-- Keep the old table
-- ---------------------------------------------------------------------------
create schema if not exists arsip_lama;
revoke all on schema arsip_lama from public, anon, authenticated;

drop policy if exists "Public reads calendar events" on public.calendar_events;
-- This one depends on is_admin(), which is removed in stage 4.
drop policy if exists "Admins manage calendar events" on public.calendar_events;
revoke all on table public.calendar_events from anon, authenticated;

-- Indexes and constraints move with the table, so their names are free again.
alter table public.calendar_events set schema arsip_lama;

-- ---------------------------------------------------------------------------
-- New table
-- ---------------------------------------------------------------------------
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  -- "~ '\S'" requires a non-whitespace character: spaces, tabs and line breaks
  -- alone are rejected.
  judul text not null
    constraint calendar_events_judul_check
      check (judul ~ '\S' and char_length(judul) <= 150),
  deskripsi text not null default ''
    constraint calendar_events_deskripsi_check
      check (char_length(deskripsi) <= 2000),
  event_start timestamptz not null,
  event_end timestamptz,
  lokasi text not null
    constraint calendar_events_lokasi_check
      check (lokasi ~ '\S' and char_length(lokasi) <= 150),
  penyelenggara_id uuid not null
    references public.ormawa (id) on delete restrict,
  dibuat_oleh uuid default auth.uid()
    references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_events_waktu_check
    check (event_end is null or event_end >= event_start)
);

create index calendar_events_event_start_idx on public.calendar_events (event_start);

create trigger calendar_events_updated_at before update on public.calendar_events
  for each row execute function public.atur_updated_at();

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------
alter table public.calendar_events enable row level security;

-- New tables in public get default privileges; start from none.
revoke all on table public.calendar_events from anon, authenticated;

-- dibuat_oleh is left out of every grant: not readable through the API, and only
-- the column default can set it.
grant select (id, judul, deskripsi, event_start, event_end, lokasi, penyelenggara_id, created_at, updated_at)
  on public.calendar_events to anon, authenticated;
grant insert (judul, deskripsi, event_start, event_end, lokasi, penyelenggara_id)
  on public.calendar_events to authenticated;
grant update (judul, deskripsi, event_start, event_end, lokasi, penyelenggara_id)
  on public.calendar_events to authenticated;
grant delete on public.calendar_events to authenticated;

create policy "calendar_events_baca"
  on public.calendar_events for select to anon, authenticated
  using (true);
create policy "calendar_events_tambah_bem"
  on public.calendar_events for insert to authenticated
  with check ((select public.app_role()) in ('pengurus_bem', 'super_admin'));
create policy "calendar_events_ubah_bem"
  on public.calendar_events for update to authenticated
  using ((select public.app_role()) in ('pengurus_bem', 'super_admin'))
  with check ((select public.app_role()) in ('pengurus_bem', 'super_admin'));
create policy "calendar_events_hapus_bem"
  on public.calendar_events for delete to authenticated
  using ((select public.app_role()) in ('pengurus_bem', 'super_admin'));
