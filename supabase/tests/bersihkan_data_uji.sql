-- Removes leftover access-test rows (prefix "[UJI]"). Run by a human in the SQL
-- editor of the TESTING project. Tests normally delete their own rows. Add a
-- statement here in the task that lets a test write to another table.

begin;

-- Guard: a work titled neither [CONTOH] nor [UJI] means this database holds real
-- data. The error aborts the transaction, so nothing in this file is applied.
do $$
begin
  if exists (select 1 from public.works
             where judul not like '[CONTOH]%' and judul not like '[UJI]%') then
    raise exception 'dibatalkan: ada karya selain [CONTOH] dan [UJI]';
  end if;
end
$$;

delete from public.calendar_events where judul like '[UJI]%';
delete from public.works where judul like '[UJI]%';

-- The 24-hour quota ledger for works. It has no titles, so all of it goes; the
-- testing project holds no real submissions. Files in bucket karya cannot be
-- deleted with SQL; the tests remove their own.
delete from public.work_submissions;

-- test:api deactivates this ormawa for one case and restores it.
update public.ormawa set aktif = true where kode = 'ukk-resimenmahasiswa' and not aktif;

commit;
