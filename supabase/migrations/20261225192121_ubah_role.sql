-- T2.5 role changes: the only client path that changes profiles.role and
-- profiles.ormawa_id. No table, grant or policy changes: T2.1 already limits
-- client writes on profiles to nama_lengkap on the own row.

create function public.ubah_role(
  p_user_id uuid,
  p_role text,
  p_ormawa_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role_lama text;
  v_kode_ormawa text;
begin
  -- One role change at a time. Without this, two super admins demoting each
  -- other concurrently could leave none. Taken before the caller check, so a
  -- caller demoted while waiting is rejected.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('public.ubah_role'));

  if (select public.app_role()) is distinct from 'super_admin' then
    raise exception 'tidak_berwenang' using errcode = '42501';
  end if;

  if p_role is null
     or p_role not in ('mahasiswa', 'pengurus_ormawa', 'pengurus_bem', 'super_admin') then
    raise exception 'role_tidak_valid';
  end if;

  if p_role = 'pengurus_ormawa' and p_ormawa_id is null then
    raise exception 'ormawa_wajib';
  end if;

  if p_role <> 'pengurus_ormawa' and p_ormawa_id is not null then
    raise exception 'ormawa_tidak_boleh';
  end if;

  if p_ormawa_id is not null then
    select o.kode into v_kode_ormawa
    from public.ormawa o
    where o.id = p_ormawa_id and o.aktif;

    if not found then
      raise exception 'ormawa_tidak_ada';
    end if;

    -- The BEM row exists for event organizers. BEM officers have the role
    -- pengurus_bem and no ormawa.
    if v_kode_ormawa = 'bem' then
      raise exception 'ormawa_bem_tidak_valid';
    end if;
  end if;

  select p.role into v_role_lama
  from public.profiles p
  where p.id = p_user_id
  for update;

  if not found then
    raise exception 'pengguna_tidak_ada';
  end if;

  if v_role_lama = 'super_admin' and p_role <> 'super_admin' and not exists (
    select 1 from public.profiles p where p.role = 'super_admin' and p.id <> p_user_id
  ) then
    raise exception 'super_admin_terakhir';
  end if;

  update public.profiles
  set role = p_role, ormawa_id = p_ormawa_id
  where id = p_user_id;
end;
$$;

revoke execute on function public.ubah_role(uuid, text, uuid) from public, anon;
grant execute on function public.ubah_role(uuid, text, uuid) to authenticated;
