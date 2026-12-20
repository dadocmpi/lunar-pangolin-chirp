import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import {
  makeServiceClient,
  PaymentError,
  toPublicPaymentSummary,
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
  cryptoDestinationCheck,
  resolveCryptoDestination,
} from "../_shared/payment-destinations.ts";
import { readJsonBody } from "../_shared/http.ts";
import { clientIp, createRateLimiter } from "../_shared/rateLimit.ts";
import { corsHeadersFor } from "../_shared/cors.ts";

const limiter = createRateLimiter({ windowMs: 60_000, max: 15 });

/**
 * Crypto Checkout.
 *
 * Behavior:
 *  1. Gate: PAYMENTS_ENABLED || TEST_PAYMENT_MODE must be on, else 503.
 *  2. Destination: always resolves the real, validated address from
 *     CRYPTO_DESTINATION_<ASSET>_<NETWORK> (or the legacy
 *     CRYPTO_DESTINATION_<NETWORK>). Test mode does not fabricate a destination:
 *     a missing, placeholder, testnet or malformed value fails closed. The
 *     customer-facing error is a stable code the UI maps to the manual-review
 *     message; the log carries a value-free reason only.
 *  3. Inserts (or reuses) one idempotent pending_payments row with the canonical
 *     plan_id/name, amount, currency, network and method.
 *  4. Writes one audit row via the shared helper and notifies the owner.
 *  5. NEVER sets a confirmed status. NEVER creates a services row. Confirmation
 *     happens only after an operator verifies the on-chain transfer.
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

  // -------------------------------------------------------------------------
  // Gate — single shared source of truth (PAYMENTS_ENABLED || TEST_PAYMENT_MODE)
  // -------------------------------------------------------------------------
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
    console.error("[crypto-checkout] server_misconfigured");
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
      network: b.network,
      idempotencyKey: b.idempotencyKey,
      metadata: { method: "crypto", is_test: testMode },
    });
    validated.userId = user.id;
    validated.userEmail = user.email ?? null;
  } catch (err) {
    if (err instanceof PaymentError) return json({ error: err.code }, 400);
    throw err;
  }

  const networkId = validated.network?.id ?? null;
  if (!networkId) return json({ error: "network_required" }, 400);

  // -------------------------------------------------------------------------
  // Destination — fail closed when the network has no real, valid address.
  // A placeholder or testnet value is never a payment instruction, even in
  // test mode.
  // -------------------------------------------------------------------------
  const destination = resolveCryptoDestination(networkId);
  if (!destination) {
    const check = cryptoDestinationCheck(networkId);
    // Value-free diagnostic: the network, the status and the env variable NAME.
    console.error("[crypto-checkout] destination unavailable", {
      network: networkId,
      status: check.status,
      reason: check.reason,
    });
    return json(
      {
        ok: false,
        error: "crypto_destination_unconfigured",
        mode: testMode ? "test" : "production",
        manual_review: true,
        configuration_status: check.status,
      },
      503,
    );
  }

  // -------------------------------------------------------------------------
  // Insert (or reuse) the pending_payments row. Status stays "pending"; this
  // handler never transitions to confirmed.
  // -------------------------------------------------------------------------
  const plan = getPlan(validated.planId);

  let created = false;
  let summary;
  try {
    const result = await upsertPendingPayment(admin, {
      userId: validated.userId,
      planId: validated.planId,
      planName: plan.name,
      amountCents: validated.amountCents,
      currency: validated.currency,
      network: networkId,
      method: "crypto",
      idempotencyKey: validated.idempotencyKey,
      metadata: { ...validated.metadata, is_test: testMode },
    });
    created = result.created;
    summary = toPublicPaymentSummary(result.payment, testMode);
  } catch (err) {
    // Never echo a database/provider message. Log only the stable code.
    const code = err instanceof PaymentError ? err.code : "db_error";
    console.error("[crypto-checkout] pending payment write failed", { code });
    return json({ error: "db_error" }, 500);
  }

  if (created) {
    notifyOwnerInBackground({
      type: "compra",
      subject: `Pedido criado (cripto) — plano ${plan.name}`,
      replyTo: validated.userEmail,
      data: {
        plano: plan.name,
        email: validated.userEmail,
        metodo: "crypto",
        rede: networkId,
        valor: (validated.amountCents / 100).toFixed(2),
        payment_id: summary.id,
        status: "pending",
        origem: "crypto-checkout",
      },
      idempotencyKey: `crypto-order:${summary.id}`,
    });
  }

  return json({
    ok: true,
    mode: testMode ? "test" : "production",
    test_mode: testMode,
    deposit_address: destination.address,
    destination: {
      asset: destination.asset,
      network: destination.network,
      network_label: destination.network_label,
      label: destination.label,
      memo: destination.memo,
      min_confirmations: destination.min_confirmations,
      currency: destination.currency,
      verification_instructions: destination.verification_instructions,
    },
    warnings: testMode
      ? [
        "TEST MODE. This payment is recorded for testing only.",
        "Do not send real funds for a test payment.",
        "Confirmation requires an operator to verify the transfer.",
      ]
      : [],
    payment: summary,
  });
});
