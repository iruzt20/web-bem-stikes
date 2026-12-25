-- R-07, run by a human in the SQL editor of the TESTING project, after T2.5 is
-- pushed. Run the whole file at once. Everything is rolled back.
--
-- It works however many super admins exist: inside the transaction all but one
-- are demoted, then that one tries to demote itself through ubah_role.
--
-- Expected: "Success. No rows returned". An error starting with "GAGAL" means
-- the case failed.
begin;

do $$
declare
  v_sisa uuid;
begin
  select id into v_sisa
  from public.profiles
  where role = 'super_admin'
  order by id
  limit 1;

  if v_sisa is null then
    raise exception 'GAGAL: tidak ada super admin';
  end if;

  update public.profiles set role = 'mahasiswa' where role = 'super_admin' and id <> v_sisa;

  perform set_config('request.jwt.claims', json_build_object('sub', v_sisa, 'role', 'authenticated')::text, true);

  begin
    perform public.ubah_role(v_sisa, 'mahasiswa');
  exception
    when others then
      if sqlerrm = 'super_admin_terakhir' then
        return;
      end if;
      raise;
  end;

  raise exception 'GAGAL: super admin terakhir bisa diturunkan';
end;
$$;

rollback;
