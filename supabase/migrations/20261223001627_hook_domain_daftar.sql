-- T2.2: Before User Created hook. Rejects sign-ups whose email domain is not an
-- active row in signup_email_domains. Enabling the hook is a dashboard step (P5).
--
-- Not security definer (Supabase guidance for auth hooks): the function runs as
-- supabase_auth_admin, which gets exactly the read access it needs.

create function public.hook_before_user_created(event jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when exists (
      select 1
      from public.signup_email_domains d
      where d.aktif
        -- Exact match on the part after '@'; subdomains are not accepted.
        -- A missing or malformed email yields null and is rejected.
        and d.domain = lower(substring(event -> 'user' ->> 'email' from '@([^@]+)$'))
    )
    then '{}'::jsonb
    else jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'Domain email ini tidak diizinkan untuk mendaftar. Gunakan email kampus atau Gmail.'
      )
    )
  end;
$$;

revoke execute on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;

grant select on public.signup_email_domains to supabase_auth_admin;

create policy "signup_email_domains_baca_auth"
  on public.signup_email_domains for select to supabase_auth_admin
  using (true);
