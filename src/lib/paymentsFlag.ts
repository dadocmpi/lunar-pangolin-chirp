// ============================================================================
// Single source of truth for the client-side payments gate.
//
// This mirrors the server rule in
// `supabase/functions/_shared/payments-flag.ts` and MUST stay in sync.
// `npm run check:payments` enforces the parity.
//
//   TEST mode : VITE_TEST_PAYMENT_MODE = "true"
//   LIVE mode : VITE_PAYMENTS_ENABLED  = "true"
//   APPROVAL  : VITE_PAYMENTS_APPROVED = "true"   (required in every mode)
//
// These are build-time (Vite) env vars. They are set in Vercel under
// Project Settings → Environment Variables and require a redeploy to change.
//
// VITE_PAYMENTS_APPROVED is the owner-approval gate. Enabling a payment mode
// is not enough on its own: the owner must also confirm that legal, custody,
// refund, KYC/AML, jurisdiction and provider-relationship questions are
// resolved. Without it the site stays a non-transactional access-request site.
//
// IMPORTANT: the frontend flag only decides what UI to render. It is NOT the
// security boundary — every payment Edge Function re-checks the server flag
// and fails closed on its own.
// ============================================================================

/** True only when a payment mode AND the explicit owner approval are on. */
export function isPaymentsEnabled(): boolean {
  const approved = import.meta.env.VITE_PAYMENTS_APPROVED === "true";
  const modeEnabled = import.meta.env.VITE_PAYMENTS_ENABLED === "true" ||
    import.meta.env.VITE_TEST_PAYMENT_MODE === "true";
  return approved && modeEnabled;
}

/** True when the owner has approved payments for this build. */
export function isPaymentsApproved(): boolean {
  return import.meta.env.VITE_PAYMENTS_APPROVED === "true";
}

/** True when the test flag specifically is on. Drives the test-mode banner. */
export function isTestPaymentMode(): boolean {
  return import.meta.env.VITE_TEST_PAYMENT_MODE === "true";
}

/** True when the live/production flag specifically is on. */
export function isLivePaymentMode(): boolean {
  return import.meta.env.VITE_PAYMENTS_ENABLED === "true";
}
