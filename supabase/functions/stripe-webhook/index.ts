import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.99.0";
import { notifyOwnerInBackground } from "../_shared/email.ts";
import { corsHeadersFor } from "../_shared/cors.ts";
import { validateCheckoutSession } from "../_shared/stripe/sessionValidation.ts";
import {
  applyCheckoutConfirmation,
  flagCheckoutForManualReview,
} from "../_shared/stripe/confirmation.ts";
import {
  activatePlanFromVerifiedPayment,
  sendActivationEmailOnce,
  sendPaymentLifecycleEmail,
} from "../_shared/activation/activationService.ts";
import { CONFIRMED_PAYMENT_STATUS } from "../_shared/activation/lifecycle.ts";
import { isFinancialActionEnabled } from "../_shared/phase1.ts";

serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Phase 1: no payment may be confirmed or activated while the paid-access
  // capability is off. Acknowledge the event so Stripe does not retry, but do
  // not write a payment, activation or audit row.
  if (!isFinancialActionEnabled("paid_access_subscription")) {
    return new Response(JSON.stringify({ received: true, ignored: "phase1_paid_access_disabled" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Get environment variables
  const stripeWebhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!stripeWebhookSecret) {
    notifyOwnerInBackground({
      type: "erro",
      subject: "Webhook Stripe rejeitado — segredo não configurado",
      data: {
        servico: "stripe-webhook",
        mensagem: "STRIPE_WEBHOOK_SECRET ausente",
        status_http: 503,
        origem: "stripe-webhook",
      },
      idempotencyKey: `stripe-webhook:no-secret:${new Date().toISOString().slice(0, 13)}`,
    });
    return new Response(
      JSON.stringify({ error: "Webhook secret not configured" }),
      {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !supabaseServiceKey) {
    return new Response(
      JSON.stringify({ error: "Server misconfigured" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });

  // Get the request body and signature
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return new Response(
      JSON.stringify({ error: "No stripe-signature header" }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  const rawBody = await req.text();

  // Verify the signature (we'll do a basic verification; in production, use the stripe library)
  // We'll implement a basic verification using the secret as the key for HMAC SHA256.
  // We'll use the crypto.subtle API.

  // We'll verify the signature by reconstructing the signed payload.
  // The signature header looks like: t=1678964545,v1=abcdef123456,v0=abcdef123456
  // We'll extract the timestamp and the v1 signature.
  const parts = signature.split(",").reduce(
    (acc: Record<string, string>, part) => {
      const [key, value] = part.split("=");
      if (key && value) acc[key] = value;
      return acc;
    },
    {},
  );
  const t = parts.t;
  const v1 = parts.v1;

  if (!t || !v1) {
    return new Response(JSON.stringify({ error: "Invalid signature format" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Check timestamp tolerance (5 minutes)
  const timestamp = parseInt(t, 10);
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(timestamp - now) > 60 * 5) {
    return new Response(
      JSON.stringify({ error: "Timestamp outside tolerance" }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  // The signed payload is `${timestamp}.${rawBody}`
  const signedPayload = `${t}.${rawBody}`;

  // We'll use the webhook secret as the key for HMAC SHA256
  const keyBuffer = new TextEncoder().encode(stripeWebhookSecret);
  const dataBuffer = new TextEncoder().encode(signedPayload);

  // Import the key and verify
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      keyBuffer,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );

    const signatureBuffer = hexToUint8Array(v1);
    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBuffer,
      dataBuffer,
    );

    if (!isValid) {
      notifyOwnerInBackground({
        type: "erro",
        subject: "Assinatura de webhook Stripe inválida",
        data: {
          servico: "stripe-webhook",
          mensagem: "Assinatura HMAC inválida",
          status_http: 400,
          origem: "stripe-webhook",
        },
        idempotencyKey: `stripe-webhook:bad-signature:${t}`,
      });
      return new Response(JSON.stringify({ error: "Invalid signature" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  } catch (err) {
    console.error("Signature verification failed:", err);
    notifyOwnerInBackground({
      type: "erro",
      subject: "Falha ao verificar assinatura do webhook Stripe",
      data: {
        servico: "stripe-webhook",
        mensagem: err instanceof Error ? err.message : String(err),
        status_http: 500,
        origem: "stripe-webhook",
      },
    });
    return new Response(
      JSON.stringify({ error: "Signature verification error" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }

  // Parse the event
  interface StripeSession {
    id?: unknown;
    mode?: unknown;
    payment_status?: unknown;
    metadata?: Record<string, unknown> | null;
    customer?: unknown;
    subscription?: unknown;
    amount_total?: unknown;
    currency?: unknown;
  }
  interface StripeInvoice {
    subscription?: unknown;
    period_end?: unknown;
    id?: unknown;
    payment_intent?: unknown;
  }
  interface StripeSubscription {
    id?: unknown;
    status?: unknown;
  }
  interface StripeCharge {
    id?: unknown;
    payment_intent?: unknown;
    amount_refunded?: unknown;
  }
  interface StripeDispute {
    id?: unknown;
    charge?: unknown;
    reason?: unknown;
    amount?: unknown;
    status?: unknown;
  }
  interface StripeEvent {
    id: string;
    type: string;
    data: { object: StripeSession | StripeInvoice };
  }
  interface PendingPaymentRow {
    id: string;
    user_id?: string | null;
    plan_id?: string | null;
    plan_name?: string | null;
    amount_cents?: number | null;
    currency?: string | null;
    method?: string | null;
    metadata: Record<string, unknown> | null;
    status_enum?: string | null;
  }
  // Safe accessor: metadata and metadata.application_id may be absent. Never
  // pass an unchecked value to a query filter — a missing id would otherwise
  // become an invalid `id=eq.undefined` update.
  const getApplicationId = (
    metadata: Record<string, unknown> | null | undefined,
  ): string | null => {
    const value = metadata?.application_id;
    return typeof value === "string" && value.length > 0 ? value : null;
  };
  let event: StripeEvent;
  try {
    const parsed = JSON.parse(rawBody) as StripeEvent;
    if (
      typeof parsed?.id !== "string" || typeof parsed?.type !== "string" ||
      !parsed?.data?.object
    ) {
      throw new Error("Malformed Stripe event");
    }
    event = parsed;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Idempotency: we'll check if we've already processed this event by looking at the metadata of the pending payment
  // We'll store processed event IDs in the metadata of the pending payment record.
  // We'll do this for events that are related to a pending payment (via metadata).

  // Handle the event
  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as StripeSession;
        const meta = session.metadata ?? {};
        const pendingPaymentId = typeof meta.pending_payment_id === "string"
          ? meta.pending_payment_id
          : null;
        const applicationId = typeof meta.application_id === "string"
          ? meta.application_id
          : null;
        if (!pendingPaymentId || !applicationId) {
          console.warn(
            "No pending_payment_id or application_id in session metadata",
          );
          break;
        }

        // Get the pending payment record
        const { data: pendingPaymentRaw, error: pendingError } = await supabase
          .from("pending_payments")
          .select("id, user_id, metadata, status_enum, plan_id, amount_cents, currency")
          .eq("id", pendingPaymentId)
          .single();

        if (pendingError || !pendingPaymentRaw) {
          console.error("Failed to fetch pending payment:", pendingError);
          break;
        }
        const pendingPayment = pendingPaymentRaw as PendingPaymentRow;

        // Check idempotency: see if we've already processed this event for this pending payment
        const metadata =
          (pendingPayment.metadata as Record<string, unknown> | null) ?? {};
        const processedEventIds: string[] =
          (metadata.processed_event_ids as string[]) || [];
        if (processedEventIds.includes(event.id)) {
          console.log(
            `Already processed event ${event.id} for pending payment ${pendingPaymentId}`,
          );
          break;
        }

        // Fetch the application BEFORE confirming so the plan can be validated
        // against the pending payment. A confirmation is never applied when the
        // two disagree.
        const { data: applicationRow, error: appFetchError } = await supabase
          .from("applications")
          .select("id, user_id, plan_key, full_name, email, country")
          .eq("id", applicationId)
          .single();

        if (appFetchError || !applicationRow) {
          console.error(
            "checkout.session.completed: application fetch failed; refusing to confirm",
            appFetchError,
          );
          await flagCheckoutForManualReview({
            supabase,
            pendingPayment,
            eventId: event.id,
            reason: "application_not_found",
          });
          break;
        }

        // The pending payment and the application must belong to the same user.
        if (
          pendingPayment.user_id && applicationRow.user_id &&
          pendingPayment.user_id !== applicationRow.user_id
        ) {
          console.error(
            "checkout.session.completed: pending payment and application owners differ",
          );
          await flagCheckoutForManualReview({
            supabase,
            pendingPayment,
            eventId: event.id,
            reason: "owner_mismatch",
          });
          break;
        }

        // Full server-side validation: mode, currency, payment_status, amount,
        // plan and subscription presence. Only a clean pass may confirm.
        const validation = validateCheckoutSession({
          session,
          pendingPayment,
          applicationPlanKey: applicationRow.plan_key,
        });

        if (!validation.ok) {
          console.error(
            `checkout.session.completed: validation failed (${validation.code}): ${validation.reason}`,
          );
          await flagCheckoutForManualReview({
            supabase,
            pendingPayment,
            eventId: event.id,
            reason: `validation_failed:${validation.code ?? "unknown"}`,
          });
          notifyOwnerInBackground({
            type: "erro",
            subject: "Pagamento Stripe precisa de revisão manual",
            data: {
              payment_id: pendingPayment.id,
              application_id: applicationId,
              motivo: validation.code ?? "validation_failed",
              detalhe: validation.reason ?? null,
              status_http: 200,
              origem: "stripe-webhook",
            },
            idempotencyKey: `stripe:${event.id}:validation_failed`,
          });
          break;
        }

        // Validation passed — apply the confirmation idempotently.
        const applied = await applyCheckoutConfirmation({
          supabase,
          pendingPayment,
          applicationId,
          session,
          eventId: event.id,
          reason:
            "Payment confirmed via Stripe checkout.session.completed (validated)",
        });

        if (!applied.ok) {
          console.error("Failed to confirm pending payment:", applied.error);
          break;
        }

        const application = applied.application ?? applicationRow;

        // Activation is created only from this validated, server-confirmed
        // payment. The email is sent exactly once by the activation claim.
        try {
          const activated = await activatePlanFromVerifiedPayment({
            admin: supabase,
            payment: {
              id: pendingPayment.id,
              user_id: pendingPayment.user_id ?? "",
              plan_id: pendingPayment.plan_id ?? application?.plan_key ?? null,
              plan_name: null,
              amount_cents: pendingPayment.amount_cents ?? null,
              currency: pendingPayment.currency ?? "USD",
              method: "stripe",
              status_enum: CONFIRMED_PAYMENT_STATUS,
              metadata,
            },
            source: "stripe",
            actor: "system",
            reason: `Stripe checkout.session.completed ${event.id} validated`,
          });
          if (activated.activation) {
            await sendActivationEmailOnce({
              admin: supabase,
              activation: activated.activation,
            });
          }
        } catch (activationErr) {
          console.error("activation after confirmation failed (non-blocking)", activationErr);
        }

        // Notify the operator with a secure dashboard link. Fire-and-forget; never blocks the webhook.
        // We pass the canonical USD amount and only the minimum PII required for operator action.
        try {
          await fetch(`${supabaseUrl}/functions/v1/operator-notification`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${supabaseServiceKey}`,
            },
            body: JSON.stringify({
              paymentId: pendingPaymentId,
              applicationId,
              userId: pendingPayment.user_id,
              customerName: application?.full_name ?? null,
              customerEmail: application?.email ?? null,
              customerCountry: application?.country ?? null,
              plan: application?.plan_key ?? null,
              amount: typeof session.amount_total === "number"
                ? session.amount_total
                : null,
              currency: session.currency ?? "usd",
              method: "stripe",
              confirmationTimestamp: new Date().toISOString(),
            }),
          });
        } catch (notifyErr) {
          console.error("Operator notification dispatch failed:", notifyErr);
        }

        break;
      }
      case "invoice.paid": {
        const invoice = event.data.object as StripeInvoice;
        const subscriptionId = invoice.subscription;
        if (!subscriptionId) {
          console.warn("No subscription in invoice");
          break;
        }

        // Find the pending payment by stripe_subscription_id in metadata
        const { data: pendingPayments, error: listError } = await supabase
          .from("pending_payments")
          .select("id, user_id, plan_id, plan_name, amount_cents, currency, method, metadata, status_enum")
          .eq("method", "stripe");

        if (listError || !pendingPayments) {
          console.error("Failed to list pending payments:", listError);
          break;
        }

        const pendingPayment = (pendingPayments as PendingPaymentRow[]).find(
          (pp) => {
            const meta = pp.metadata ?? {};
            return meta.stripe_subscription_id === subscriptionId;
          },
        );

        if (!pendingPayment) {
          console.warn(
            `No pending payment found for subscription ${subscriptionId}`,
          );
          break;
        }

        // Check idempotency
        const metadata =
          (pendingPayment.metadata as Record<string, unknown> | null) ?? {};
        const processedEventIds: string[] =
          (metadata.processed_event_ids as string[]) || [];
        if (processedEventIds.includes(event.id)) {
          console.log(
            `Already processed event ${event.id} for pending payment ${pendingPayment.id}`,
          );
          break;
        }

        // Update the pending payment to active and update period end
        const periodEnd = new Date(
          (typeof invoice.period_end === "number" ? invoice.period_end : 0) *
            1000,
        ).toISOString();
        // Extract charge_id from the payment_intent to support charge.refunded / charge.dispute lookups.
        const paymentIntentId = typeof invoice.payment_intent === "string"
          ? invoice.payment_intent
          : (invoice.payment_intent as { id?: unknown } | null)?.id ?? null;
        const updateData: Record<string, unknown> = {
          metadata: {
            ...metadata,
            stripe_latest_invoice_id: invoice.id,
            stripe_latest_payment_intent: paymentIntentId,
            current_period_end: periodEnd,
            processed_event_ids: [...processedEventIds, event.id],
          },
          // We don't change the status_enum here; it remains "payment_confirmed" from checkout.session.completed
        };

        const { error: updateError } = await supabase
          .from("pending_payments")
          .update(updateData)
          .eq("id", pendingPayment.id);

        if (updateError) {
          console.error("Failed to update pending payment:", updateError);
          break;
        }

        // Update the application record's payment_status to payment_confirmed (idempotent)
        const applicationId = getApplicationId(pendingPayment.metadata);
        if (!applicationId) {
          console.error(
            "invoice.paid: pending payment has no application_id; skipping application update",
          );
        } else {
          const { data: application, error: appError } = await supabase
            .from("applications")
            .update({
              payment_status: "payment_confirmed",
              updated_at: new Date().toISOString(),
            })
            .eq("id", applicationId)
            .select()
            .single();

          if (appError || !application) {
            console.error(
              "Failed to update application payment status:",
              appError,
            );
          }
        }

        // Create an audit log entry for the invoice paid
        const { error: auditError } = await supabase
          .from("payment_audit_log")
          .insert({
            payment_table: "pending_payments",
            payment_id: pendingPayment.id,
            user_id: typeof pendingPayment.user_id === "string"
              ? pendingPayment.user_id
              : null,
            actor: "system",
            source: "stripe",
            event_id: event.id,
            previous_status: "payment_confirmed",
            new_status: "payment_confirmed",
            reason: "Invoice paid via Stripe (recurring)",
            created_at: new Date().toISOString(),
          });

        if (auditError) {
          console.error("Audit log error:", auditError);
        }

        notifyOwnerInBackground({
          type: "pagamento",
          subject: "Renovação paga (Stripe)",
          data: {
            payment_id: pendingPayment.id,
            application_id: getApplicationId(pendingPayment.metadata),
            stripe_subscription_id: invoice.subscription,
            metodo: "stripe",
            status: "renewed",
            stripe_event_id: event.id,
            origem: "stripe-webhook",
          },
          idempotencyKey: `stripe:${event.id}:invoice.paid`,
        });

        break;
      }
      case "invoice.payment_failed": {
        const invoice = event.data.object as StripeInvoice;
        const subscriptionId = invoice.subscription;
        if (!subscriptionId) {
          break;
        }

        const { data: pendingPayments, error: listError } = await supabase
          .from("pending_payments")
          .select("id, user_id, plan_id, plan_name, amount_cents, currency, method, metadata, status_enum")
          .eq("method", "stripe");

        if (listError || !pendingPayments) {
          break;
        }

        const pendingPayment = (pendingPayments as PendingPaymentRow[]).find(
          (pp) => {
            const meta = pp.metadata ?? {};
            return meta.stripe_subscription_id === subscriptionId;
          },
        );

        if (!pendingPayment) {
          break;
        }

        // Check idempotency
        const metadata =
          (pendingPayment.metadata as Record<string, unknown> | null) ?? {};
        const processedEventIds: string[] =
          (metadata.processed_event_ids as string[]) || [];
        if (processedEventIds.includes(event.id)) {
          break;
        }

        const updateData: Record<string, unknown> = {
          metadata: {
            ...metadata,
            processed_event_ids: [...processedEventIds, event.id],
          },
          status_enum: "past_due", // Update payment status to past_due
        };

        const { error: updateError } = await supabase
          .from("pending_payments")
          .update(updateData)
          .eq("id", pendingPayment.id);

        if (updateError) {
          console.error("Failed to update pending payment:", updateError);
        }

        // Update the application record's payment_status to past_due
        const applicationId = getApplicationId(pendingPayment.metadata);
        if (!applicationId) {
          console.error(
            "invoice.payment_failed: pending payment has no application_id; skipping application update",
          );
        } else {
          const { data: application, error: appError } = await supabase
            .from("applications")
            .update({
              payment_status: "past_due",
              updated_at: new Date().toISOString(),
            })
            .eq("id", applicationId)
            .select()
            .single();

          if (appError || !application) {
            console.error(
              "Failed to update application payment status:",
              appError,
            );
          }
        }

        if (pendingPayment.user_id) {
          await sendPaymentLifecycleEmail({
            admin: supabase,
            payment: {
              id: pendingPayment.id,
              user_id: pendingPayment.user_id,
              plan_id: pendingPayment.plan_id ?? null,
              plan_name: pendingPayment.plan_name ?? null,
              amount_cents: pendingPayment.amount_cents ?? null,
              currency: pendingPayment.currency ?? "USD",
              method: "stripe",
              status_enum: "past_due",
              metadata,
            },
            template: "payment_failed",
            note: "The renewal payment was not completed.",
          });
        }

        notifyOwnerInBackground({
          type: "pagamento",
          subject: "Pagamento falhou (Stripe)",
          data: {
            payment_id: pendingPayment.id,
            application_id: getApplicationId(pendingPayment.metadata),
            metodo: "stripe",
            status: "failed",
            stripe_event_id: event.id,
            origem: "stripe-webhook",
          },
          idempotencyKey: `stripe:${event.id}:invoice.payment_failed`,
        });

        break;
      }
      case "customer.subscription.updated": {
        const subscription = event.data.object as StripeSubscription;
        const subscriptionId = subscription.id;
        if (!subscriptionId) {
          break;
        }

        const { data: pendingPayments, error: listError } = await supabase
          .from("pending_payments")
          .select("id, user_id, plan_id, plan_name, amount_cents, currency, method, metadata, status_enum")
          .eq("method", "stripe");

        if (listError || !pendingPayments) {
          break;
        }

        const pendingPayment = (pendingPayments as PendingPaymentRow[]).find(
          (pp) => {
            const meta = pp.metadata ?? {};
            return meta.stripe_subscription_id === subscriptionId;
          },
        );

        if (!pendingPayment) {
          break;
        }

        // Check idempotency
        const metadata =
          (pendingPayment.metadata as Record<string, unknown> | null) ?? {};
        const processedEventIds: string[] =
          (metadata.processed_event_ids as string[]) || [];
        if (processedEventIds.includes(event.id)) {
          break;
        }

        // Determine the new status based on subscription status.
        // pending_payments.status_enum uses canonical values only.
        // applications.payment_status uses "payment_confirmed" per spec when active.
        let canonicalStatus: string = "confirmed";
        let appStatus: string = "payment_confirmed";
        switch (subscription.status) {
          case "active":
            canonicalStatus = "confirmed";
            appStatus = "payment_confirmed";
            break;
          case "past_due":
            canonicalStatus = "past_due";
            appStatus = "past_due";
            break;
          case "canceled":
            canonicalStatus = "canceled";
            appStatus = "canceled";
            break;
          case "incomplete":
            canonicalStatus = "incomplete";
            appStatus = "incomplete";
            break;
          case "incomplete_expired":
            canonicalStatus = "incomplete_expired";
            appStatus = "incomplete_expired";
            break;
          case "trialing":
            canonicalStatus = "trialing";
            appStatus = "trialing";
            break;
          case "paused":
            canonicalStatus = "paused";
            appStatus = "paused";
            break;
          default:
            canonicalStatus = "confirmed";
            appStatus = "payment_confirmed";
        }

        const updateData: Record<string, unknown> = {
          status_enum: canonicalStatus,
          metadata: {
            ...((pendingPayment.metadata as Record<string, unknown> | null) ??
              {}),
            last_applied_status: canonicalStatus,
            processed_event_ids: [
              ...((pendingPayment.metadata?.processed_event_ids as string[]) ??
                []),
              event.id,
            ],
          },
        };

        const { error: updateError } = await supabase
          .from("pending_payments")
          .update(updateData)
          .eq("id", pendingPayment.id);

        if (updateError) {
          console.error("Failed to update pending payment:", updateError);
        }

        // Update the application record's payment_status
        const applicationId = getApplicationId(pendingPayment.metadata);
        if (!applicationId) {
          console.error(
            "customer.subscription.updated: pending payment has no application_id; skipping application update",
          );
        } else {
          const { data: application, error: appError } = await supabase
            .from("applications")
            .update({
              payment_status: appStatus,
              updated_at: new Date().toISOString(),
            })
            .eq("id", applicationId)
            .select()
            .single();

          if (appError || !application) {
            console.error(
              "Failed to update application payment status:",
              appError,
            );
          }
        }

        if (canonicalStatus === "past_due" && pendingPayment.user_id) {
          await sendPaymentLifecycleEmail({
            admin: supabase,
            payment: {
              id: pendingPayment.id,
              user_id: pendingPayment.user_id,
              plan_id: pendingPayment.plan_id ?? null,
              plan_name: pendingPayment.plan_name ?? null,
              amount_cents: pendingPayment.amount_cents ?? null,
              currency: pendingPayment.currency ?? "USD",
              method: "stripe",
              status_enum: "past_due",
              metadata,
            },
            template: "payment_failed",
            note: "Your subscription is past due.",
          });
        }

        notifyOwnerInBackground({
          type: "pagamento",
          subject: `Assinatura atualizada (${canonicalStatus}) — Stripe`,
          data: {
            payment_id: pendingPayment.id,
            application_id: getApplicationId(pendingPayment.metadata),
            status: canonicalStatus,
            metodo: "stripe",
            stripe_event_id: event.id,
            origem: "stripe-webhook",
          },
          idempotencyKey: `stripe:${event.id}:customer.subscription.updated`,
        });

        break;
      }
      case "customer.subscription.deleted": {
        const subscription = event.data.object as StripeSubscription;
        const subscriptionId = subscription.id;
        if (!subscriptionId) {
          break;
        }

        const { data: pendingPayments, error: listError } = await supabase
          .from("pending_payments")
          .select("id, user_id, plan_id, plan_name, amount_cents, currency, method, metadata, status_enum")
          .eq("method", "stripe");

        if (listError || !pendingPayments) {
          break;
        }

        const pendingPayment = (pendingPayments as PendingPaymentRow[]).find(
          (pp) => {
            const meta = pp.metadata ?? {};
            return meta.stripe_subscription_id === subscriptionId;
          },
        );

        if (!pendingPayment) {
          break;
        }

        // Check idempotency
        const metadata =
          (pendingPayment.metadata as Record<string, unknown> | null) ?? {};
        const processedEventIds: string[] =
          (metadata.processed_event_ids as string[]) || [];
        if (processedEventIds.includes(event.id)) {
          break;
        }

        const updateData: Record<string, unknown> = {
          status_enum: "canceled",
          metadata: {
            ...((pendingPayment.metadata as Record<string, unknown> | null) ??
              {}),
            processed_event_ids: [
              ...((pendingPayment.metadata?.processed_event_ids as string[]) ??
                []),
              event.id,
            ],
          },
        };

        const { error: updateError } = await supabase
          .from("pending_payments")
          .update(updateData)
          .eq("id", pendingPayment.id);

        if (updateError) {
          console.error("Failed to update pending payment:", updateError);
        }

        // Update the application record's payment_status to canceled
        const applicationId = getApplicationId(pendingPayment.metadata);
        if (!applicationId) {
          console.error(
            "customer.subscription.deleted: pending payment has no application_id; skipping application update",
          );
        } else {
          const { data: application, error: appError } = await supabase
            .from("applications")
            .update({
              payment_status: "canceled",
              updated_at: new Date().toISOString(),
            })
            .eq("id", applicationId)
            .select()
            .single();

          if (appError || !application) {
            console.error(
              "Failed to update application payment status:",
              appError,
            );
          }
        }

        notifyOwnerInBackground({
          type: "pagamento",
          subject: "Assinatura cancelada (Stripe)",
          data: {
            payment_id: pendingPayment.id,
            application_id: getApplicationId(pendingPayment.metadata),
            status: "canceled",
            metodo: "stripe",
            stripe_event_id: event.id,
            origem: "stripe-webhook",
          },
          idempotencyKey: `stripe:${event.id}:customer.subscription.deleted`,
        });

        break;
      }
      case "charge.refunded": {
        const charge = event.data.object as StripeCharge;
        const chargeId = charge?.id ?? null;
        const paymentIntentId = typeof charge?.payment_intent === "string"
          ? charge.payment_intent
          : (charge?.payment_intent as { id?: unknown } | null)?.id ?? null;
        if (!chargeId && !paymentIntentId) {
          break;
        }

        // Locate the pending payment by stored charge or payment_intent id in metadata.
        const { data: pendingPayments, error: listError } = await supabase
          .from("pending_payments")
          .select("id, user_id, plan_id, plan_name, amount_cents, currency, method, metadata, status_enum")
          .eq("method", "stripe");

        if (listError || !pendingPayments) {
          console.error("charge.refunded: list failed", listError);
          break;
        }

        const pendingPayment = (pendingPayments as PendingPaymentRow[]).find(
          (pp) => {
            const meta = pp.metadata ?? {};
            return (
              meta.stripe_charge_id === chargeId ||
              meta.stripe_latest_payment_intent === paymentIntentId
            );
          },
        );

        if (!pendingPayment) {
          console.warn(
            `charge.refunded: no pending payment for charge ${chargeId} / pi ${paymentIntentId}`,
          );
          break;
        }

        // Idempotency by Stripe event id.
        const metadata =
          (pendingPayment.metadata as Record<string, unknown> | null) ?? {};
        const processedEventIds: string[] =
          (metadata.processed_event_ids as string[]) || [];
        if (processedEventIds.includes(event.id)) {
          break;
        }

        // Update the pending payment: mark refunded, store charge id, NEVER auto-activate.
        const { error: updateError } = await supabase
          .from("pending_payments")
          .update({
            status_enum: "refunded",
            metadata: {
              ...metadata,
              stripe_charge_id: chargeId,
              refunded_at: new Date().toISOString(),
              refund_amount: typeof charge?.amount_refunded === "number"
                ? charge.amount_refunded
                : null,
              processed_event_ids: [...processedEventIds, event.id],
            },
          })
          .eq("id", pendingPayment.id);

        if (updateError) {
          console.error(
            "charge.refunded: pending payment update failed",
            updateError,
          );
          break;
        }

        // Update the application: payment_status -> refunded, activation stays manual.
        const refundApplicationId = getApplicationId(metadata);
        if (!refundApplicationId) {
          console.error(
            "charge.refunded: pending payment has no application_id; skipping application update",
          );
        } else {
          const { error: appError } = await supabase
            .from("applications")
            .update({
              payment_status: "refunded",
              updated_at: new Date().toISOString(),
            })
            .eq("id", refundApplicationId);

          if (appError) {
            console.error(
              "charge.refunded: application update failed",
              appError,
            );
          }
        }

        // Audit log (no auto-activation).
        await supabase.from("payment_audit_log").insert({
          payment_table: "pending_payments",
          payment_id: pendingPayment.id,
          user_id: pendingPayment.user_id,
          actor: "system",
          source: "stripe",
          event_id: event.id,
          previous_status: metadata.last_applied_status ?? "payment_confirmed",
          new_status: "refunded",
          reason: "Charge refunded via Stripe charge.refunded",
          created_at: new Date().toISOString(),
        });

        if (pendingPayment.user_id) {
          await sendPaymentLifecycleEmail({
            admin: supabase,
            payment: {
              id: pendingPayment.id,
              user_id: pendingPayment.user_id,
              plan_id: pendingPayment.plan_id ?? null,
              plan_name: pendingPayment.plan_name ?? null,
              amount_cents: pendingPayment.amount_cents ?? null,
              currency: pendingPayment.currency ?? "USD",
              method: "stripe",
              status_enum: "refunded",
              metadata,
            },
            template: "payment_refunded",
          });
        }

        notifyOwnerInBackground({
          type: "pagamento",
          subject: "Reembolso processado (Stripe)",
          data: {
            payment_id: pendingPayment.id,
            application_id: getApplicationId(metadata),
            valor_reembolsado: typeof charge?.amount_refunded === "number"
              ? (charge.amount_refunded / 100).toFixed(2)
              : null,
            status: "refunded",
            metodo: "stripe",
            stripe_event_id: event.id,
            origem: "stripe-webhook",
          },
          idempotencyKey: `stripe:${event.id}:charge.refunded`,
        });

        break;
      }
      case "charge.dispute.created": {
        const dispute = event.data.object as StripeDispute;
        const chargeId = typeof dispute?.charge === "string"
          ? dispute.charge
          : (dispute?.charge as { id?: unknown } | null)?.id ?? null;
        if (!chargeId) {
          break;
        }

        const { data: pendingPayments, error: listError } = await supabase
          .from("pending_payments")
          .select("id, user_id, plan_id, plan_name, amount_cents, currency, method, metadata, status_enum")
          .eq("method", "stripe");

        if (listError || !pendingPayments) {
          console.error("charge.dispute.created: list failed", listError);
          break;
        }

        const pendingPayment = (pendingPayments as PendingPaymentRow[]).find(
          (pp) => {
            const meta = pp.metadata ?? {};
            return meta.stripe_charge_id === chargeId;
          },
        );

        if (!pendingPayment) {
          console.warn(
            `charge.dispute.created: no pending payment for charge ${chargeId}`,
          );
          break;
        }

        const metadata =
          (pendingPayment.metadata as Record<string, unknown> | null) ?? {};
        const processedEventIds: string[] =
          (metadata.processed_event_ids as string[]) || [];
        if (processedEventIds.includes(event.id)) {
          break;
        }

        // Mark disputed; never auto-activate, never auto-delete.
        const { error: updateError } = await supabase
          .from("pending_payments")
          .update({
            status_enum: "disputed",
            metadata: {
              ...metadata,
              dispute_id: dispute.id,
              dispute_reason: dispute.reason ?? null,
              dispute_amount: typeof dispute.amount === "number"
                ? dispute.amount
                : null,
              dispute_status: dispute.status ?? "needs_response",
              disputed_at: new Date().toISOString(),
              processed_event_ids: [...processedEventIds, event.id],
            },
          })
          .eq("id", pendingPayment.id);

        if (updateError) {
          console.error(
            "charge.dispute.created: pending payment update failed",
            updateError,
          );
          break;
        }

        const disputeApplicationId = getApplicationId(metadata);
        if (!disputeApplicationId) {
          console.error(
            "charge.dispute.created: pending payment has no application_id; skipping application update",
          );
        } else {
          const { error: appError } = await supabase
            .from("applications")
            .update({
              payment_status: "disputed",
              updated_at: new Date().toISOString(),
            })
            .eq("id", disputeApplicationId);

          if (appError) {
            console.error(
              "charge.dispute.created: application update failed",
              appError,
            );
          }
        }

        await supabase.from("payment_audit_log").insert({
          payment_table: "pending_payments",
          payment_id: pendingPayment.id,
          user_id: pendingPayment.user_id,
          actor: "system",
          source: "stripe",
          event_id: event.id,
          previous_status: metadata.last_applied_status ?? "payment_confirmed",
          new_status: "disputed",
          reason: `Dispute created via Stripe charge.dispute.created (${
            dispute.reason ?? "unknown"
          })`,
          created_at: new Date().toISOString(),
        });

        if (pendingPayment.user_id) {
          await sendPaymentLifecycleEmail({
            admin: supabase,
            payment: {
              id: pendingPayment.id,
              user_id: pendingPayment.user_id,
              plan_id: pendingPayment.plan_id ?? null,
              plan_name: pendingPayment.plan_name ?? null,
              amount_cents: pendingPayment.amount_cents ?? null,
              currency: pendingPayment.currency ?? "USD",
              method: "stripe",
              status_enum: "disputed",
              metadata,
            },
            template: "payment_disputed",
          });
        }

        notifyOwnerInBackground({
          type: "erro",
          subject: "Disputa/chargeback aberto (Stripe)",
          data: {
            payment_id: pendingPayment.id,
            application_id: getApplicationId(metadata),
            motivo_disputa: dispute.reason ?? null,
            valor_disputa: typeof dispute.amount === "number"
              ? (dispute.amount / 100).toFixed(2)
              : null,
            status: "disputed",
            metodo: "stripe",
            stripe_event_id: event.id,
            origem: "stripe-webhook",
          },
          idempotencyKey: `stripe:${event.id}:charge.dispute.created`,
        });

        break;
      }
      default:
        // Surface every other Stripe event to the owner as a generic webhook.
        notifyOwnerInBackground({
          type: "webhook",
          subject: `Webhook Stripe: ${event.type}`,
          data: {
            servico: "stripe",
            tipo_evento: event.type,
            id_evento: event.id,
            origem: "stripe-webhook",
          },
          idempotencyKey: `stripe:${event.id}`,
        });
        break;
    }
  } catch (err) {
    console.error("Error processing webhook event:", err);
    notifyOwnerInBackground({
      type: "erro",
      subject: "Erro crítico ao processar webhook do Stripe",
      data: {
        servico: "stripe-webhook",
        mensagem: err instanceof Error ? err.message : String(err),
        status_http: 500,
        origem: "stripe-webhook",
      },
    });
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});

// Helper function to convert hex string to Uint8Array
function hexToUint8Array(hex: string): Uint8Array<ArrayBuffer> {
  if (hex.length % 2 !== 0) {
    throw new Error("Invalid hex string");
  }
  const bytes = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
  }
  return bytes;
}
