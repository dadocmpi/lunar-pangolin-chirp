import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import {
  makeServiceClient,
  PaymentError,
  toPublicPaymentSummary,
  transitionPayment,
  upsertPendingPayment,
  validateCheckoutInput,
} from "../_shared/option_a/payments.ts";
import { getPlan } from "../_shared/option_a/plans.ts";
import { isFinancialActionEnabled, phase1DisabledBody } from "../_shared/phase1.ts";
import { notifyOwnerInBackground } from "../_shared/email.ts";
import {
  isPaymentsEnabled,
  isTestPaymentMode,
  paymentsDisabledBody,
} from "../_shared/payments-flag.ts";
import {
  resolveWiseDestination,
  wiseDestinationCheck,
  type WiseDestination,
} from "../_shared/payment-destinations.ts";
import { readJsonBody } from "../_shared/http.ts";
import { clientIp, createRateLimiter } from "../_shared/rateLimit.ts";
import { corsHeadersFor } from "../_shared/cors.ts";

const limiter = createRateLimiter({ windowMs: 60_000, max: 15 });

/**
 * Wise Checkout.
 *
 * Behavior:
 *  1. Gate: PAYMENTS_ENABLED || TEST_PAYMENT_MODE must be on, else 503.
 *  2. Destination: always resolves the real Wise link and/or bank details from
 *     WISE_* secrets. Test mode does not fabricate a destination: a missing,
 *     placeholder, non-HTTPS or incomplete value fails closed.
 *  3. Inserts (or reuses) one idempotent pending_payments row with the canonical
 *     plan_id/name, amount, currency and method, then moves a new row to
 *     pending_manual — Wise can never auto-confirm.
 *  4. Writes one audit row and notifies the owner.
 *  5. NEVER sets a confirmed status. NEVER creates a services row.
 */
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

  // -------------------------------------------------------------------------
  // Auth
  // -------------------------------------------------------------------------
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);

  let admin;
  try {
    admin = makeServiceClient();
  } catch {
    console.error("[wise-checkout] server_misconfigured");
    return json({ error: "server_misconfigured" }, 500);
  }

  const { data: userData, error: authErr } = await admin.auth.getUser(
    auth.slice("Bearer ".length),
  );
  if (authErr || !userData?.user) return json({ error: "unauthorized" }, 401);
  const user = userData.user;

  const ip = clientIp(req);
  if (limiter.hit(`ip:${ip}`) || limiter.hit(`user:${user.id}`)) {
    return json({ error: "rate_limited" }, 429);
  }

  // -------------------------------------------------------------------------
  // Destination — fail closed when no real, valid Wise destination is
  // configured. A placeholder is never a payment instruction, even in test mode.
  // -------------------------------------------------------------------------
  const destination: WiseDestination | null = resolveWiseDestination();
  if (!destination) {
    const check = wiseDestinationCheck();
    console.error("[wise-checkout] destination unavailable", {
      status: check.status,
      reason: check.reason,
    });
    return json(
      {
        ok: false,
        error: "wise_destination_unconfigured",
        mode: testMode ? "test" : "production",
        manual_review: true,
        configuration_status: check.status,
      },
      503,
    );
  }

  // -------------------------------------------------------------------------
  // Parse body (bounded)
  // -------------------------------------------------------------------------
  const parsedBody = await readJsonBody<Record<string, unknown>>(req);
  if (!parsedBody.ok) {
    return json(
      { error: parsedBody.error },
      parsedBody.error === "payload_too_large" ? 413 : 400,
    );
  }
  const b = parsedBody.value;

  // -------------------------------------------------------------------------
  // Validate (server-only — browser values are never trusted)
  // -------------------------------------------------------------------------
  let validated: ReturnType<typeof validateCheckoutInput>;
  try {
    validated = validateCheckoutInput({
      planId: b.planId,
      clientCurrency: b.currency,
      network: null,
      idempotencyKey: b.idempotencyKey,
      metadata: { method: "wise", is_test: testMode },
    });
    validated.userId = user.id;
    validated.userEmail = user.email ?? null;
  } catch (err) {
    if (err instanceof PaymentError) return json({ error: err.code }, 400);
    throw err;
  }

  const plan = getPlan(validated.planId);

  // -------------------------------------------------------------------------
  // Insert (or reuse) the pending_payments row. A new row starts as "pending"
  // and is immediately moved to "pending_manual" — Wise never auto-confirms.
  // -------------------------------------------------------------------------
  let payment;
  let created = false;
  let final;
  try {
    const result = await upsertPendingPayment(admin, {
      userId: validated.userId,
      planId: validated.planId,
      planName: plan.name,
      amountCents: validated.amountCents,
      currency: validated.currency,
      network: null,
      method: "wise",
      idempotencyKey: validated.idempotencyKey,
      metadata: { ...validated.metadata, is_test: testMode },
    });
    payment = result.payment;
    created = result.created;
    final = payment;
    if (created && final.status_enum === "pending") {
      final = await transitionPayment(admin, {
        paymentId: payment.id,
        previousStatus: "pending",
        newStatus: "pending_manual",
        actor: "system",
        source: "wise",
        eventId: `wise:${validated.idempotencyKey}:pending_manual`,
        reason: "wise_requires_manual_reconciliation",
      });
    }
  } catch (err) {
    const code = err instanceof PaymentError ? err.code : "db_error";
    console.error("[wise-checkout] pending payment write failed", { code });
    return json({ error: "db_error" }, 500);
  }

  const summary = toPublicPaymentSummary(final, testMode);

  if (created) {
    notifyOwnerInBackground({
      type: "compra",
      subject: `Pedido criado (Wise) — plano ${plan.name}`,
      replyTo: validated.userEmail,
      data: {
        plano: plan.name,
        email: validated.userEmail,
        metodo: "wise",
        valor: (validated.amountCents / 100).toFixed(2),
        payment_id: summary.id,
        status: "pending_manual",
        origem: "wise-checkout",
      },
      idempotencyKey: `wise-order:${summary.id}`,
    });
  }

  return json({
    ok: true,
    mode: testMode ? "test" : "production",
    test_mode: testMode,
    bank_details: destination.bank,
    wise: {
      payment_link: destination.payment_link,
      recipient_name: destination.recipient_name,
      reference_instructions: destination.reference_instructions,
      currency: destination.currency,
      verification_instructions: destination.verification_instructions,
    },
    warnings: testMode
      ? [
        "TEST MODE. This payment is recorded for testing only.",
        "Do not send real funds for a test payment.",
        "Wise confirmation requires an operator to verify the transfer.",
      ]
      : [],
    payment: summary,
  });
});
