-- ============================================================================
-- Phase 1 provider onboarding.
--
-- One row per customer records which external provider they selected, the
-- connection state and mode, the permissions granted, the six accepted
-- consents, the selected Braxel plan and the last synchronization timestamp.
--
-- No credential, password, token, balance, P&L or capital column exists here.
-- Writes happen only through the JWT-verified `provider-onboarding` Edge
-- Function using the service role; clients have SELECT on their own row and no
-- INSERT/UPDATE/DELETE policy.
--
-- Idempotent: safe to re-apply.
-- ============================================================================

create table if not exists public.provider_onboarding (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_id text not null default 'lucid',
  status text not null default 'not_connected',
  mode text not null default 'disabled',
  connection_method text not null default 'none',
  granted_permissions text[] not null default '{}',
  last_sync_at timestamptz,
  connected_at timestamptz,
  disconnected_at timestamptz,
  consents jsonb not null default '{}'::jsonb,
  plan_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_onboarding_user_unique unique (user_id),
  constraint provider_onboarding_provider_check
    check (provider_id in ('lucid', 'tradovate', 'other')),
  constraint provider_onboarding_status_check
    check (status in (
      'not_connected',
      'provider_approval_pending',
      'integration_unavailable',
      'demo_connected',
      'read_only_connected',
      'signals_only',
      'disconnected'
    )),
  constraint provider_onboarding_mode_check
    check (mode in ('disabled', 'demo', 'read_only', 'signals_only')),
  constraint provider_onboarding_method_check
    check (connection_method in ('none', 'official_oauth', 'official_api', 'demo_credentials', 'signals'))
);

create index if not exists provider_onboarding_user_idx
  on public.provider_onboarding (user_id);

alter table public.provider_onboarding enable row level security;

-- Owner may read their own row only.
drop policy if exists provider_onboarding_owner_select on public.provider_onboarding;
create policy provider_onboarding_owner_select on public.provider_onboarding
  for select using (user_id = auth.uid());

-- No client write path. The Edge Function validates and writes server-side.
revoke insert, update, delete on public.provider_onboarding from anon, authenticated;
grant select on public.provider_onboarding to authenticated;
grant select, insert, update, delete on public.provider_onboarding to service_role;

comment on table public.provider_onboarding is
  'Phase 1 provider onboarding state. No credential, balance, P&L or capital data.';

-- ---------------------------------------------------------------------------
-- Append-only audit of provider selection, consent, connection and revocation.
-- Identifiers and statuses only; never a credential or provider secret.
-- ---------------------------------------------------------------------------
create table if not exists public.provider_onboarding_events (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider_id text not null,
  event text not null,
  previous_status text,
  new_status text not null,
  reason text,
  constraint provider_onboarding_events_reason_len
    check (reason is null or char_length(reason) <= 200)
);

create index if not exists provider_onboarding_events_user_idx
  on public.provider_onboarding_events (user_id, created_at desc);

alter table public.provider_onboarding_events enable row level security;

drop policy if exists provider_onboarding_events_owner_select on public.provider_onboarding_events;
create policy provider_onboarding_events_owner_select on public.provider_onboarding_events
  for select using (user_id = auth.uid());

revoke insert, update, delete on public.provider_onboarding_events from anon, authenticated;
grant select on public.provider_onboarding_events to authenticated;
grant select, insert on public.provider_onboarding_events to service_role;

comment on table public.provider_onboarding_events is
  'Append-only Phase 1 provider onboarding audit. No credential or secret.';
