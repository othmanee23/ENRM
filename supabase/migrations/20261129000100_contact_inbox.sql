create table public.contact_submissions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  email text not null check (length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  phone text not null default '' check (length(phone) <= 30),
  message text not null check (length(trim(message)) between 1 and 4000),
  consent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index contact_submissions_recent on public.contact_submissions (created_at desc, id desc);

alter table public.contact_submissions enable row level security;
revoke all on public.contact_submissions from public, anon, authenticated;
grant select on public.contact_submissions to authenticated;
grant update (read_at) on public.contact_submissions to authenticated;
create policy "Admins read contact submissions" on public.contact_submissions
  for select to authenticated using (public.is_enrm_admin());
create policy "Admins update contact submissions" on public.contact_submissions
  for update to authenticated using (public.is_enrm_admin()) with check (public.is_enrm_admin());

create function public.submit_enrm_contact(p_name text, p_email text, p_phone text, p_message text, p_consent boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_consent is distinct from true then
    raise exception 'Consentement requis.' using errcode = '22023';
  end if;
  insert into public.contact_submissions (name, email, phone, message)
  values (trim(p_name), trim(p_email), trim(coalesce(p_phone, '')), trim(p_message));
end;
$$;
revoke all on function public.submit_enrm_contact(text, text, text, text, boolean) from public;
grant execute on function public.submit_enrm_contact(text, text, text, text, boolean) to anon, authenticated;
notify pgrst, 'reload schema';
