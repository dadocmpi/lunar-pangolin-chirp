// ============================================================================
// customer-accounts — server-authoritative "My Accounts" projection.
//
// The customer dashboard must never turn every payment attempt into an account
// card. This endpoint derives the caller from the verified JWT, reads only that
// caller's own rows (service role scoped by user id, never a body/query id),
// and projects them with the shared pure module
// `_shared/accounts/projection.ts`.
//
// Security contract:
//   * JWT only; a user_id in the body/query is ignored.
//   * Every query is explicitly scoped to the verified user id.
//   * Only safe columns are selected: no provider hashes, no operator notes,
//     no credential or reason fields.
//   * Archived/test rows are excluded by the projection (explicit markers only).
//   * Read-only: this endpoint never writes a payment, activation or status.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { requireUser, UnauthorizedError } from "../_shared/tradovate/auth.ts";
import {
  projectCustomerAccounts,
  summarizeAccounts,
  type AccountLinkInput,
  type PaymentRowInput,
  type PlanActivationInput,
  type ServiceRowInput,
} from "../_shared/accounts/projection.ts";
import { clientIp, createRateLimiter } from "../_shared/rateLimit.ts";
import { corsHeadersFor } from "../_shared/cors.ts";

const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });

const PAYMENT_COLUMNS = [
  "id",
  "plan_id",
  "plan_name",
  "amount_cents",
  "currency",
  "method",
  "status",
  "status_enum",
  "metadata",
  "confirmed_at",
  "created_at",
  "updated_at",
  "archived_at",
].join(", ");

const PLAN_COLUMNS = [
  "id",
  "payment_id",
  "plan_key",
  "plan_name",
  "amount_cents",
  "currency",
  "method",
  "account_id",
  "status",
  "source",
  "activated_at",
  "suspended_at",
  "disconnected_at",
  "created_at",
  "updated_at",
  "archived_at",
].join(", ");

const LINK_COLUMNS = [
  "id",
  "payment_id",
  "firm",
  "plan_name",
  "status",
  "submitted_at",
  "reviewed_at",
  "connected_at",
  "suspended_at",
  "disconnected_at",
  "created_at",
  "updated_at",
  "archived_at",
].join(", ");

// The legacy `services` table predates some tracked migrations, so only the
// columns that exist in every environment are selected.
const SERVICE_COLUMNS = [
  "id",
  "plan_id",
  "plan_name",
  "account_id",
  "status",
  "balance",
  "activated",
  "is_test",
  "source_payment_id",
  "created_at",
  "archived_at",
].join(", ");

serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  const json = (body: Record<string, unknown>, status = 200): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });

  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "GET" && req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }
  if (limiter.hit(`ip:${clientIp(req)}`)) return json({ error: "rate_limited" }, 429);

  let ctx;
  try {
    ctx = await requireUser(req);
  } catch (e) {
    if (e instanceof UnauthorizedError) return json({ error: "unauthorized" }, 401);
    return json({ error: "unauthorized" }, 401);
  }
  if (limiter.hit(`user:${ctx.user.id}`)) return json({ error: "rate_limited" }, 429);

  const userId = ctx.user.id;

  const [paymentsRes, plansRes, linksRes, servicesRes] = await Promise.all([
    ctx.admin
      .from("pending_payments")
      .select(PAYMENT_COLUMNS)
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(200),
    ctx.admin
      .from("plan_activations")
      .select(PLAN_COLUMNS)
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(200),
    ctx.admin
      .from("account_activations")
      .select(LINK_COLUMNS)
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(200),
    ctx.admin
      .from("services")
      .select(SERVICE_COLUMNS)
      .eq("user_id", userId)
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  // A missing table must not break the whole projection: the other dimensions
  // still render. This is a read-only endpoint, so a partial read is safe.
  if (paymentsRes.error && plansRes.error && linksRes.error && servicesRes.error) {
    console.error("customer_accounts_read_failed");
    return json({ error: "read_failed" }, 500);
  }

  const result = projectCustomerAccounts({
    payments: (paymentsRes.data as unknown as PaymentRowInput[] | null) ?? [],
    planActivations: (plansRes.data as unknown as PlanActivationInput[] | null) ?? [],
    accountLinks: (linksRes.data as unknown as AccountLinkInput[] | null) ?? [],
    services: (servicesRes.data as unknown as ServiceRowInput[] | null) ?? [],
    integrations: { enabled: true, integrations: [] },
  });

  return json({
    ok: true,
    generatedAt: new Date().toISOString(),
    accounts: result.accounts,
    payments: result.payments,
    summary: summarizeAccounts(result.accounts),
  });
});
