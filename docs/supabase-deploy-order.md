# Supabase deploy order (schema before code)

> **Decision:** keep the non-blocking dashboard with the in-dashboard Tradovate
> connect. On first access the dashboard shows a dedicated welcome/connect screen
> (`TradovateWelcome.tsx`) — a **soft gate, not a blocking gate**: the sidebar and
> other views stay reachable and "Skip for now" is persisted per user. The
> login-flow gate is intentionally **NOT** part of the product — do not build one
> and do not add `REQUIRE_TRADOVATE_CONNECTION` or any `/dashboard` guard.
>
> **Recommended launch config (Edge secrets):** `TRADOVATE_ENABLED=false` and
> `AI_KYC_ENABLED=false` until the live Tradovate demo test and the AI-provider /
> ID-data-protection review are done. Leave `WITHDRAWAL_KYC_GATE_ENABLED`
> **unset** (never `false` in normal operation). For Phase 1 keep every
> `*_ENABLED` / `*_APPROVED` capital flag false, including
> `PAID_ACCESS_SUBSCRIPTION_ENABLED=false`, `CUSTOMER_CAPITAL_APPROVED=false`,
> `WITHDRAWALS_ENABLED=false`, `LIVE_TRADING_APPROVED=false` and
> `MANAGED_CAPITAL_ENABLED=false`.
>
> **Go-live order:** Supabase secrets → `supabase db push` (all migrations,
> filename order) → `supabase functions deploy` → smoke test no function returns
> 404 → merge **PR #47 only** (close #45/#46) → Vercel redeploy → final test in an
> incognito window with a fresh account. See "Manual go-live order" below.

Edge Functions call tables and RPCs introduced by migrations. If a function is
deployed before its migration, every call fails on a fresh database. The
deploy order is therefore: **migrations first, then Edge Functions.**

## How the safety gate works

`.github/workflows/deploy-supabase-functions.yml` runs on every push to `main`
that touches `supabase/functions/**`, `supabase/migrations/**` or
`supabase/config.toml`. It has **no manual trigger** — the manual, one-click
release lives in `supabase-release.yml` (see `docs/go-live.md`).

Before deploying it runs a pre-flight step *Check target DB is migrated to this
commit*:

1. It takes the highest migration filename in the commit (`ls | sort | tail -1`).
2. It reads the applied migration versions from the linked project
   (`supabase migration list --linked`).
3. If the commit's head migration is **not** in the remote list, the deploy step
   is skipped (`proceed=false`) with a warning telling the operator to apply
   migrations and re-run.

This is a deliberate choice over making the workflow `workflow_dispatch`-only:
it keeps automatic deploys for the common functions-only change (DB already up
to date) while making "deploy code before schema" impossible.

## Required secrets for the gate

| Secret | Purpose |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | `supabase` CLI auth |
| `SUPABASE_PROJECT_ID` | target project ref |
| `SUPABASE_DB_PASSWORD` | lets the pre-check read applied migrations |

If `SUPABASE_DB_PASSWORD` is unset the pre-check cannot read the remote
migration list and **skips the deploy** (fails safe). Add it to enable
automatic deploys.

## Manual go-live order

1. **Supabase secrets** — set the Edge Function secrets (Tradovate, AI KYC,
   encryption, Resend) with the recommended launch values above.
2. **Apply migrations** — `supabase db push` (or `supabase migration up --linked`),
   all pending migrations in filename order:

   | # | migration | adds |
   |---|-----------|------|
   | 1 | `20261004000000_tradovate_integration.sql` | integrations, credentials, fills, trades |
   | 2 | `20261004000001_tradovate_sync_schedule.sql` | pg_cron poller |
   | 3 | `20261005000000_kyc_on_withdrawal.sql` | withdrawal KYC (+ additive `profiles.kyc_status` column) |
   | 4 | `20261006000000_ai_kyc_checks.sql` | AI consistency checks |
   | 5 | `20261007000000_withdrawal_manual_review.sql` | manual-review threshold |
   | 6 | `20261008000000_tradovate_welcome_skip.sql` | first-run welcome skip state |
   | 7 | `20261009000000_tradovate_dashboard_snapshot.sql` | live account snapshot cache |
   | 8 | `20261010000000_account_activation.sql` | account activations + private receipts |
   | 9 | `20261011000000_client_profiles.sql` | profile contact/billing columns, RLS, signup trigger |
   | 10 | `20261012000000_secure_profile_and_services_rls.sql` | profiles/services RLS hardening |
   | 11 | `20261121000000_profile_consent_versions.sql` | consent version evidence + `legal_policy_versions` |
   | 12 | `20261122000000_account_link_lifecycle.sql` | account-link states + server payment linkage (additive) |
   | 13 | `20261123000000_payment_lifecycle_status.sql` | Stripe lifecycle statuses + `confirmed_at` |
   | 14 | `20261124000000_plan_activation_lifecycle.sql` | plan activations, public BRX ids, audit actor |
   | 15 | `20261210000000_test_account_archive.sql` | soft `archived_at` marker on dashboard tables |
   | 16 | `20261220000000_early_access_requests.sql` | Phase 1 early-access requests (no client policy) |

   `make test-migrations` (`supabase/functions/_test/migrations/apply-order.sh`)
   applies exactly these, in this order, on a fresh production-baseline Postgres
   and then re-applies them to prove idempotency.
3. Confirm the migration head matches: `supabase migration list --linked` (the
   head must be `20261220000000`). Run `npm run check:phase1` before the release;
   it verifies the Phase 1 server gates and the public copy.
4. **Deploy functions** — the one-click release does this for you: Actions ->
   **Supabase release (migrations + functions + smoke)** -> Run workflow. That
   single manual workflow runs `supabase db push` (step 1) then
   `supabase functions deploy` (step 2) then the smoke test (step 3), so schema
   and code always land together. Click-by-click steps for the owner:
   `docs/go-live.md`.
5. **Smoke test** — the release workflow runs it as step 3. To run it by hand:
   `SUPABASE_URL=https://<ref>.supabase.co npm run smoke:functions`
   (`scripts/smoke-edge-functions.mjs`): no function may answer 404
   (`{"code":"NOT_FOUND"}` means it is not deployed yet).
6. **Merge PR #47 only** (close #45 and #46).
7. **Vercel redeploy** the SPA.
8. **Final test** in an incognito window with a fresh account.
