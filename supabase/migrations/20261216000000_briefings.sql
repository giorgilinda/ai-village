create table public.briefings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  content jsonb not null
);

-- No policies: nobody reads through the public keys until sign-in adds one.
alter table public.briefings enable row level security;

revoke all on public.briefings from anon, authenticated, service_role;
grant insert on public.briefings to service_role;
