-- Removes leftover access-test rows (prefix "[UJI]"). Run by a human in the SQL
-- editor of the TESTING project. Tests normally delete their own rows. Add a
-- statement here in the task that lets a test write to another table.
delete from public.calendar_events where judul like '[UJI]%';
