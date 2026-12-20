// ============================================================================
// Crypto Confirmation — OPTION A
//
// Called by an admin when a crypto payment is verified on-chain.
// Called with a JSON body: { paymentId, txHash, adminSecret }
//
// Behavior contract:
//   1. Fails closed on missing ADMIN_SECRET (HTTP 500, no row mutation).
//   2. Fails closed on PAYMENTS_ENABLED not "true" (HTTP 503, no mutation).
//   3. Fails closed on mismatched adminSecret (HTTP 401, no mutation).
//   4. Updates pending_payments:
//        - legacy: status = 'confirmed', confirmed_at, tx_hash, account_id
//        - new:     status_enum = 'confirmed', verified_tx_hash, verified_network,
//                   verified_amount_cents
//   5. Inserts a services row with plan_name (canonical column).
//   6. Logs every action to payment_audit_log via log_payment_event RPC.
//   7. Idempotent via the unique partial index on services.
//   8. NOT scheduled. No wallet monitor. No cron. Requires manual admin call.
//   9. Hard-coded ADMIN_SECRET fallback is REMOVED.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import type { PaymentStatus } from "../_shared/option_a/plans.ts";
import {
  activateServiceForPayment,
  makeServiceClient,
  transitionPayment,
} from "../_shared/option_a/payments.ts";
import { logPaymentEvent } from "../_shared/option_a/audit.ts";
import { notifyOwnerInBackground } from "../_shared/email.ts";
import {
  isPaymentsEnabled,
  paymentsDisabledBody,
} from "../_shared/payments-flag.ts";
import { readJsonBody, safeEqual } from "../_shared/http.ts";
import { corsHeadersFor } from "../_shared/cors.ts";
import { isFinancialActionEnabled, phase1DisabledBody } from "../_shared/phase1.ts";

// ---------------------------------------------------------------------------
// Gate helpers — fail-closed
// ---------------------------------------------------------------------------

function getAdminSecret(): string {
  const val = Deno.env.get("ADMIN_SECRET");
  if (!val) {
    throw new Error("ADMIN_SECRET environment variable is not set");
  }
  return val;
}

// ---------------------------------------------------------------------------
// Main handler
// ---------------------------------------------------------------------------

serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // -------------------------------------------------------------------------
  // Payments gate — single shared source of truth, fail-closed
  // -------------------------------------------------------------------------
  if (!isFinancialActionEnabled("paid_access_subscription")) {
    return new Response(JSON.stringify(phase1DisabledBody("paid_access_subscription")), {
      status: 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  if (!isPaymentsEnabled()) {
    return new Response(JSON.stringify(paymentsDisabledBody()), {
      status: 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // -------------------------------------------------------------------------
  // Parse body
  // -------------------------------------------------------------------------
  const parsed = await readJsonBody<{
    paymentId?: string;
    txHash?: string;
    adminSecret?: string;
    network?: string;
    amountCents?: number;
  }>(req);
  if (!parsed.ok) {
    return new Response(JSON.stringify({ error: parsed.error }), {
      status: parsed.error === "payload_too_large" ? 413 : 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const body = parsed.value;

  const { paymentId, txHash, adminSecret, network, amountCents } = body;

  if (!paymentId || !txHash || !adminSecret) {
    return new Response(
      JSON.stringify({ error: "missing_required_fields" }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  // -------------------------------------------------------------------------
  // ADMIN_SECRET gate — fail-closed (no fallback secret)
  // -------------------------------------------------------------------------
  let adminSecretValue: string;
  try {
    adminSecretValue = getAdminSecret();
  } catch (err) {
    console.error("[crypto-confirmation] ADMIN_SECRET not configured:", err);
    return new Response(
      JSON.stringify({ error: "server_misconfigured" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  // Constant-time compare: the secret is a shared credential.
  if (!safeEqual(adminSecret, adminSecretValue)) {
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // -------------------------------------------------------------------------
  // Read the payment (service role, bypasses RLS)
  // -------------------------------------------------------------------------
  const admin = makeServiceClient();

  // Find the payment by its legacy 'id' column
  const { data: paymentRaw, error: fetchErr } = await admin
    .from("pending_payments")
    .select("*")
    .eq("id", paymentId)
    .maybeSingle();

  if (fetchErr || !paymentRaw) {
    return new Response(JSON.stringify({ error: "payment_not_found" }), {
      status: 404,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const payment = paymentRaw as {
    id: string;
    user_id: string | null;
    status_enum: PaymentStatus | null;
  };
  const currentStatus: PaymentStatus = payment.status_enum ?? "pending";

  // -------------------------------------------------------------------------
  // Idempotency: if already confirmed, return success
  // -------------------------------------------------------------------------
  if (currentStatus === "confirmed") {
    return new Response(
      JSON.stringify({
        ok: true,
        idempotent: true,
        message: "Payment already confirmed.",
        paymentId,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  // -------------------------------------------------------------------------
  // Transition pending → processing → confirmed
  // -------------------------------------------------------------------------
  let confirmed = await transitionPayment(admin, {
    paymentId: payment.id,
    previousStatus: currentStatus,
    newStatus: "processing",
    actor: "admin",
    source: "crypto",
    eventId: `confirm:${txHash}:processing`,
    reason: "admin_manual_confirmation_started",
  });

  confirmed = await transitionPayment(admin, {
    paymentId: confirmed.id,
    previousStatus: "processing",
    newStatus: "confirmed",
    actor: "admin",
    source: "crypto",
    eventId: `confirm:${txHash}:confirmed`,
    reason: "admin_verified_on_chain",
    verifiedAmountCents: amountCents ?? confirmed.amount_cents,
    verifiedNetwork: network ?? confirmed.network,
    verifiedTxHash: txHash,
  });

  // Also update the legacy text columns (for backward compatibility)
  await admin
    .from("pending_payments")
    .update({
      status: "confirmed",
      confirmed_at: new Date().toISOString(),
      tx_hash: txHash,
      account_id: `ACC-${Math.floor(100000 + Math.random() * 900000)}`,
    })
    .eq("id", confirmed.id);

  // -------------------------------------------------------------------------
  // Activate service (idempotent via unique partial index)
  // -------------------------------------------------------------------------
  const activation = await activateServiceForPayment(
    admin,
    confirmed,
    "admin",
    "crypto",
    `confirm:${txHash}:activated`,
  );

  // -------------------------------------------------------------------------
  // Log to audit
  // -------------------------------------------------------------------------
  await logPaymentEvent(admin, {
    paymentId: confirmed.id,
    actor: "admin",
    source: "crypto",
    eventId: `confirm:${txHash}:admin_action`,
    previousStatus: currentStatus,
    newStatus: "confirmed",
    reason:
      `admin confirmed payment: tx=${txHash}, activated=${activation.activated}`,
  });

  // -------------------------------------------------------------------------
  // Email notification to user (Resend, optional)
  // -------------------------------------------------------------------------
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  if (resendApiKey && payment.user_id) {
    // public.profiles has no email column (its live shape is
    // id/created_at plus the profile columns). The address lives on the auth
    // user, so read it from the admin API.
    const { data: userData } = await admin.auth.admin.getUserById(
      payment.user_id,
    );

    const userEmail = userData?.user?.email ?? null;
    if (userEmail) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resendApiKey}`,
        },
        body: JSON.stringify({
          from: "Braxel Markets <noreply@braxelmarkets.com>",
          to: userEmail,
          subject: "Payment Confirmed — Braxel Markets",
          html:
            `<p>Your crypto payment has been confirmed. Your trading account is now active.</p>`,
          text:
            "Your crypto payment has been confirmed. Your trading account is now active.",
        }),
      }).catch((e) =>
        console.error("[crypto-confirmation] email send failed:", e)
      );
    }
  }

  notifyOwnerInBackground({
    type: "pagamento",
    subject: "Pagamento cripto confirmado",
    data: {
      payment_id: confirmed.id,
      plano: confirmed.plan_name,
      valor: confirmed.amount_cents != null
        ? (confirmed.amount_cents / 100).toFixed(2)
        : null,
      rede: network ?? confirmed.network,
      tx_hash: txHash,
      status: "confirmed",
      servico_ativado: activation.activated,
      metodo: "crypto",
      origem: "crypto-confirmation",
    },
    idempotencyKey: `crypto-confirm:${confirmed.id}:${txHash}`,
  });

  return new Response(
    JSON.stringify({
      ok: true,
      paymentId: confirmed.id,
      status: confirmed.status_enum,
      activated: activation.activated,
      serviceId: activation.serviceId,
      reason: activation.reason,
    }),
    {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    },
  );
});
