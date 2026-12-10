// ============================================================================
// Browser checkout helpers.
//
// The pure rules live in `supabase/functions/_shared/checkout/logic.ts` so the
// browser and the Deno tests exercise the exact same code. This module only
// adds the browser-only network call.
// ============================================================================

import { functionsUrl, supabase } from "@/integrations/supabase/client";
import type { CheckoutConfig } from "../../supabase/functions/_shared/checkout/logic.ts";

export * from "../../supabase/functions/_shared/checkout/logic.ts";

export interface CheckoutPaymentSummary {
  id: string;
  status: string;
  plan_id: string;
  plan_name: string;
  amount_cents: number;
  currency: string | null;
  network?: string | null;
  created?: boolean;
  is_test?: boolean;
}

export interface CheckoutBankDetails {
  holder_name: string;
  bank_name: string;
  account_number: string;
  routing_number: string;
  swift: string;
  reference: string;
}

/** Crypto destination returned by crypto-checkout. Only configured values. */
export interface CheckoutCryptoDestination {
  asset: string;
  /** Canonical network id (e.g. BTC, TRC20). */
  network: string;
  /** Human-readable network label (e.g. Bitcoin). */
  network_label: string;
  label: string | null;
  memo: string | null;
  /** Required confirmations from an approved policy, or null when unset. */
  min_confirmations: number | null;
  currency: string;
  verification_instructions: string | null;
}

/** Wise destination returned by wise-checkout. Only configured values. */
export interface CheckoutWiseDetails {
  payment_link: string | null;
  recipient_name: string | null;
  reference_instructions: string | null;
  currency: string;
  verification_instructions: string | null;
}

/**
 * Normalised response from crypto-checkout / wise-checkout. Every field is
 * optional because the server only returns what the configured provider
 * actually supports — the UI never invents an address, expiry or link.
 */
export interface CheckoutResponse {
  ok: boolean;
  mode?: string;
  test_mode?: boolean;
  payment: CheckoutPaymentSummary | null;
  bank_details?: CheckoutBankDetails | null;
  wise?: CheckoutWiseDetails | null;
  deposit_address?: string | null;
  destination?: CheckoutCryptoDestination | null;
  warnings?: string[];
  url?: string;
  pending_payment_id?: string;
  expires_at?: string | null;
}

/** Result of the customer's "I have sent the payment" manual-review action. */
export interface ManualReviewResult {
  ok: boolean;
  /** Always a non-confirmed status: `pending_manual` (or the unchanged value). */
  status: string;
  lifecycle: string;
  next_action: string;
  test_mode?: boolean;
  unchanged?: boolean;
  payment: CheckoutPaymentSummary | null;
}

/**
 * Declare that the customer has sent a crypto / Wise payment. The server moves
 * the caller's OWN payment to `pending_manual` (manual review) and never
 * confirms it. The request carries only an optional reference and note; the
 * plan, amount, currency and method are read server-side from the payment row.
 */
export async function submitManualReview(args: {
  paymentId: string;
  reference?: string | null;
  note?: string | null;
}): Promise<ManualReviewResult> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("unauthorized");
  const res = await fetch(functionsUrl("manual-payment-submit"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      paymentId: args.paymentId,
      reference: args.reference ?? undefined,
      note: args.note ?? undefined,
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof json?.error === "string" ? json.error : `http_${res.status}`,
    );
  }
  return json as ManualReviewResult;
}

/**
 * Read the server-side checkout configuration (which methods/assets are usable).
 *
 * Returns null when the endpoint is unreachable. The caller then falls back to
 * offering every method: the payment Edge Functions still enforce the real
 * destination and fail closed, so a config outage can never enable an
 * unsupported payment — it only keeps the form usable.
 */
export async function fetchCheckoutConfig(): Promise<CheckoutConfig | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return null;
  try {
    const res = await fetch(functionsUrl("checkout-config"), {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json?.enabled || !json?.config) return null;
    return json.config as CheckoutConfig;
  } catch {
    return null;
  }
}
