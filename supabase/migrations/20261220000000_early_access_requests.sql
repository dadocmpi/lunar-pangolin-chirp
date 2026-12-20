-- ============================================================================
-- Phase 1 early-access requests.
--
-- A non-custodial access-request record. It stores contact + qualification
-- data only: no password, no card, no bank/crypto destination, no broker
-- credential and no capital amount. Writes happen exclusively through the
-- JWT-less but server-validated `early-access-request` Edge Function using the
-- service role; clients have no INSERT/UPDATE/DELETE policy.
--
-- Idempotent: safe to re-apply.
-- ============================================================================

create table if not exists public.early_access_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  full_name text not null,
  email text not null,
  plan_id text not null,
  country text not null,
  experience_level text not null,
  message text,
  privacy_accepted_at timestamptz not null,
  status text not null default 'received',
  source text not null default 'website',
  locale text,
  request_key text,
  constraint early_access_requests_status_check
    check (status in ('received', 'reviewing', 'contacted', 'closed')),
  constraint early_access_requests_experience_check
    check (experience_level in ('beginner', 'intermediate', 'advanced', 'professional')),
  constraint early_access_requests_full_name_len
    check (char_length(full_name) between 2 and 120),
  constraint early_access_requests_email_len
    check (char_length(email) between 3 and 254),
  constraint early_access_requests_message_len
    check (message is null or char_length(message) <= 2000)
);

create index if not exists early_access_requests_created_at_idx
  on public.early_access_requests (created_at desc);

create index if not exists early_access_requests_email_plan_idx
  on public.early_access_requests (lower(email), plan_id, created_at desc);

-- Concurrency-safe duplicate protection: one request per email + plan per UTC
-- day. The server computes the key; clients never supply it.
alter table public.early_access_requests
  add column if not exists request_key text;
create unique index if not exists early_access_requests_request_key_idx
  on public.early_access_requests (request_key);

alter table public.early_access_requests enable row level security;

-- No customer-facing policy exists on purpose. The Edge Function validates and
-- writes with the service role; operators read through an operator endpoint.
revoke all on public.early_access_requests from anon, authenticated;
grant select, insert, update on public.early_access_requests to service_role;

comment on table public.early_access_requests is
  'Phase 1 non-custodial early-access requests. No capital, credential or payment data.';
