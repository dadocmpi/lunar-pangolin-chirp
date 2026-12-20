// ============================================================================
// manual-payment-submit — the customer's "I have sent the payment" action.
//
// Security contract:
//   * JWT required. The user is derived from the token, never from the body.
//   * The payment is loaded with the service role but ALWAYS scoped to the JWT
//     user (`.eq("user_id", user.id)`); a foreign id returns 404 (no IDOR).
//   * Only a crypto or wise payment may be submitted. A card/Stripe payment can
//     never be moved into manual review by the customer.
//   * The plan, amount, currency and method are read from the stored row and
//     are never taken from the request. The request may only carry an optional
//     reference and note.
//   * The action can only move the payment to `pending_manual` (the
//     `manual_review` lifecycle). It NEVER writes a confirmed status and never
//     creates an entitlement — an operator must approve it.
//   * Idempotent: re-submitting keeps the payment in `pending_manual` and the
//     customer email uses a stable provider idempotency key.
//   * Rate-limited per IP and per user; bounded request body.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { makeServiceClient } from "../_shared/option_a/payments.ts";
import {
  isFinancialActionEnabled,
  phase1DisabledBody,
} from "../_shared/phase1.ts";
import {
  isPaymentsEnabled,
  isTestPaymentMode,
  paymentsDisabledBody,
} from "../_shared/payments-flag.ts";
import {
  canSubmitForManualReview,
  isBlockedManualReviewStatus,
  isManualReviewMethod,
  MANUAL_REVIEW_LIFECYCLE,
  MANUAL_REVIEW_TARGET_STATUS,
  mergeManualReviewMetadata,
  normalizeMethod,
  normalizeNote,
  normalizeReference,
  normalizeStatus,
} from "../_shared/payments/manualReview.ts";
import { notifyOwnerInBackground } from "../_shared/email.ts";
import { sendPaymentLifecycleEmail } from "../_shared/activation/activationService.ts";
import { readJsonBody } from "../_shared/http.ts";
import { clientIp, createRateLimiter } from "../_shared/rateLimit.ts";
import { corsHeadersFor } from "../_shared/cors.ts";

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });

interface ManualSubmitBody {
  paymentId?: unknown;
  reference?: unknown;
  note?: unknown;
}

interface PendingPaymentRow {
  id: string;
  user_id: string;
  plan_id: string | null;
  plan_name: string | null;
  amount_cents: number | null;
  currency: string | null;
  network: string | null;
  method: string | null;
  status: string | null;
  status_enum: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string | null;
  updated_at: string | null;
}

serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  const json = (body: Record<string, unknown>, status = 200): Response =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  if (!isFinancialActionEnabled("paid_access_subscription")) {
    return json(phase1DisabledBody("paid_access_subscription"), 503);
  }
  if (!isPaymentsEnabled()) return json(paymentsDisabledBody(), 503);
  const testMode = isTestPaymentMode();

  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

  let admin;
  try {
    admin = makeServiceClient();
  } catch {
    return json({ error: "server_misconfigured" }, 500);
  }

  const token = auth.slice("Bearer ".length);
  const { data: userData, error: authErr } = await admin.auth.getUser(token);
  if (authErr || !userData?.user) return json({ error: "unauthorized" }, 401);
  const user = userData.user;

  const ip = clientIp(req);
  if (limiter.hit(`ip:${ip}`) || limiter.hit(`user:${user.id}`)) {
    return json({ error: "rate_limited" }, 429);
  }

  const parsed = await readJsonBody<ManualSubmitBody>(req, 8 * 1024);
  if (!parsed.ok) {
    return json(
      { error: parsed.error },
      parsed.error === "payload_too_large" ? 413 : 400,
    );
  }
  const body = parsed.value;

  const paymentId = typeof body.paymentId === "string" ? body.paymentId.trim() : "";
  if (!paymentId) return json({ error: "payment_id_required" }, 400);

  const { data: row, error: readError } = await admin
    .from("pending_payments")
    .select(
      "id, user_id, plan_id, plan_name, amount_cents, currency, network, method, status, status_enum, metadata, created_at, updated_at",
    )
    .eq("id", paymentId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (readError) {
    console.error("[manual-payment-submit] read failed", { code: readError.code });
    return json({ error: "db_error" }, 500);
  }
  if (!row) return json({ error: "payment_not_found" }, 404);

  const payment = row as PendingPaymentRow;
  const method = normalizeMethod(payment.method);

  if (!isManualReviewMethod(method)) {
    // A card/Stripe payment is confirmed only by a verified provider event.
    return json({ error: "method_not_supported" }, 400);
  }

  const raw = normalizeStatus(payment.status_enum ?? payment.status) || "pending";

  if (isBlockedManualReviewStatus(raw)) {
    return json({ error: "invalid_transition", from: raw }, 409);
  }
  if (!canSubmitForManualReview(raw)) {
    return json({ error: "invalid_transition", from: raw }, 409);
  }

  const reference = normalizeReference(body.reference);
  const note = normalizeNote(body.note);
  const now = new Date().toISOString();
  const metadata = mergeManualReviewMetadata(payment.metadata, {
    reference,
    note,
    method,
    submittedAt: now,
  });

  // Conditional update: only the row we read (and that still holds its current
  // status) can move to pending_manual, so two concurrent submissions cannot
  // both write a different outcome. An already-pending_manual row only gets its
  // metadata refreshed.
  const alreadyManual = raw === MANUAL_REVIEW_TARGET_STATUS;
  const updatePayload: Record<string, unknown> = { metadata, updated_at: now };
  if (!alreadyManual) {
    updatePayload.status = MANUAL_REVIEW_TARGET_STATUS;
    updatePayload.status_enum = MANUAL_REVIEW_TARGET_STATUS;
  }

  let query = admin
    .from("pending_payments")
    .update(updatePayload)
    .eq("id", payment.id)
    .eq("user_id", user.id);
  if (!alreadyManual) {
    // Guard the transition against a concurrent change. Match on the canonical
    // enum when present, otherwise on the text status for legacy rows.
    query = payment.status_enum
      ? query.eq("status_enum", payment.status_enum)
      : query.eq("status", payment.status ?? raw);
  }
  const { data: updated, error: updateError } = await query
    .select("id, status, status_enum")
    .maybeSingle();

  if (updateError) {
    console.error("[manual-payment-submit] update failed", { code: updateError.code });
    return json({ error: "update_failed" }, 500);
  }

  // Lost the race (another request already changed the row): report the current
  // canonical state instead of pretending we wrote it.
  if (!updated) {
    const { data: current } = await admin
      .from("pending_payments")
      .select("id, status, status_enum")
      .eq("id", payment.id)
      .eq("user_id", user.id)
      .maybeSingle();
    return json({
      ok: true,
      unchanged: true,
      status: current?.status_enum ?? current?.status ?? raw,
      lifecycle: MANUAL_REVIEW_LIFECYCLE,
      next_action: "await_manual_review",
      payment: summary(payment, current?.status_enum ?? raw),
    });
  }

  const { error: auditError } = await admin.from("payment_audit_log").insert({
    payment_table: "pending_payments",
    payment_id: payment.id,
    user_id: user.id,
    actor: "user",
    source: method,
    event_id: `manual_submit:${payment.id}`,
    previous_status: raw,
    new_status: MANUAL_REVIEW_TARGET_STATUS,
    reason: `Customer submitted ${method} payment for manual review`.slice(0, 200),
    created_at: now,
  });
  if (auditError && auditError.code !== "23505") {
    console.error("[manual-payment-submit] audit failed", { code: auditError.code });
  }

  notifyOwnerInBackground({
    type: "pagamento",
    subject: `Revisão manual solicitada (${method}) — plano ${payment.plan_name ?? "—"}`,
    replyTo: user.email ?? null,
    data: {
      payment_id: payment.id,
      plano: payment.plan_name,
      metodo: method,
      valor: (payment.amount_cents ?? 0) / 100,
      referencia: reference,
      nota: note,
      status: MANUAL_REVIEW_TARGET_STATUS,
      origem: "manual-payment-submit",
    },
    idempotencyKey: `manual-submit:${payment.id}`,
  });

  // Customer acknowledgement ("your payment is pending review"). Idempotent at
  // the provider by a stable key; a failure never breaks the submission.
  try {
    await sendPaymentLifecycleEmail({
      admin,
      payment: {
        id: payment.id,
        user_id: payment.user_id,
        plan_id: payment.plan_id,
        plan_name: payment.plan_name,
        amount_cents: payment.amount_cents,
        currency: payment.currency,
        method,
        status_enum: MANUAL_REVIEW_TARGET_STATUS,
        metadata,
      },
      template: "payment_pending_manual_review",
      note,
    });
  } catch (emailErr) {
    console.error(
      "[manual-payment-submit] customer email failed",
      emailErr instanceof Error ? emailErr.message : String(emailErr),
    );
  }

  return json({
    ok: true,
    status: MANUAL_REVIEW_TARGET_STATUS,
    lifecycle: MANUAL_REVIEW_LIFECYCLE,
    next_action: "await_manual_review",
    test_mode: testMode,
    payment: summary(payment, MANUAL_REVIEW_TARGET_STATUS, reference),
  });
});

function summary(
  payment: PendingPaymentRow,
  status: string,
  reference?: string | null,
): Record<string, unknown> {
  return {
    id: payment.id,
    status,
    plan_id: payment.plan_id,
    plan_name: payment.plan_name,
    amount_cents: payment.amount_cents ?? 0,
    currency: payment.currency ?? "USD",
    network: payment.network ?? null,
    reference: reference ?? payment.id,
    method: payment.method ?? null,
  };
}
