-- is_admin() dipanggil oleh policy yang berlaku untuk anon (works, aspirations, storage.objects).
-- Tanpa EXECUTE, kueri anon ditolak (42501). Aman: hanya mengembalikan boolean, false untuk anon.
grant execute on function public.is_admin() to anon;