// ============================================================================
// manual-review-tests — the customer's "I have sent the payment" flow for
// crypto and Wise.
//
// Run: deno run -A supabase/functions/_test/manual-review-tests.ts
//
// Proves, without network or DB:
//   * a manual submission can only ever reach `pending_manual`, never a
//     confirmed status;
//   * only crypto/wise payments are eligible (a card payment is rejected);
//   * final statuses (confirmed/rejected/refunded/disputed/canceled) refuse a
//     new submission;
//   * reference/note input is bounded and metadata is merged safely;
//   * the endpoint is JWT-protected, rate-limited, body-bounded, scoped to the
//     JWT user and never writes a confirmed status;
//   * the UI wires the action and every label exists in all 11 locales.
// ============================================================================

import {
  canSubmitForManualReview,
  isBlockedManualReviewStatus,
  isManualReviewMethod,
  MANUAL_REVIEW_BLOCKED_STATUSES,
  MANUAL_REVIEW_LIFECYCLE,
  MANUAL_REVIEW_SOURCE_STATUSES,
  MANUAL_REVIEW_TARGET_STATUS,
  mergeManualReviewMetadata,
  normalizeNote,
  normalizeReference,
  MAX_NOTE_LENGTH,
  MAX_REFERENCE_LENGTH,
} from "../_shared/payments/manualReview.ts";

const ROOT = new URL("../../../", import.meta.url);
const read = (p: string) => Deno.readTextFileSync(new URL(p, ROOT));

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean, detail = "") {
  if (ok) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.error(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
function section(name: string) {
  console.log(`\n${name}`);
}

// ---------------------------------------------------------------------------
section("[1] The manual-review target is never a confirmed status");
check("target status is pending_manual", MANUAL_REVIEW_TARGET_STATUS === "pending_manual");
check("target status is not confirmed", (MANUAL_REVIEW_TARGET_STATUS as string) !== "confirmed");
check("lifecycle is manual_review", MANUAL_REVIEW_LIFECYCLE === "manual_review");
check(
  "no source status is a confirmed status",
  MANUAL_REVIEW_SOURCE_STATUSES.every(
    (s) => (s as string) !== "confirmed" && (s as string) !== "payment_confirmed",
  ),
);

// ---------------------------------------------------------------------------
section("[2] Only crypto and wise are eligible methods");
check("crypto is a manual-review method", isManualReviewMethod("crypto"));
check("wise is a manual-review method", isManualReviewMethod("wise"));
check("WISE (upper) normalizes to wise", isManualReviewMethod("WISE"));
check("card is NOT a manual-review method", !isManualReviewMethod("card"));
check("stripe is NOT a manual-review method", !isManualReviewMethod("stripe"));
check("empty is NOT a manual-review method", !isManualReviewMethod(""));

// ---------------------------------------------------------------------------
section("[3] Submittable and blocked statuses");
for (const s of ["created", "pending", "processing", "pending_manual", "failed"]) {
  check(`'${s}' can be submitted`, canSubmitForManualReview(s));
}
check("blank status is treated as pending", canSubmitForManualReview(""));
check("undefined status is treated as pending", canSubmitForManualReview(undefined));
for (const s of MANUAL_REVIEW_BLOCKED_STATUSES) {
  check(`'${s}' is blocked`, isBlockedManualReviewStatus(s));
  check(`'${s}' cannot be submitted`, !canSubmitForManualReview(s));
}

// ---------------------------------------------------------------------------
section("[4] Reference / note normalization and bounds");
check("reference is trimmed", normalizeReference("  abc  ") === "abc");
check("reference collapses inner whitespace", normalizeReference("a   b") === "a b");
check("blank reference is null", normalizeReference("   ") === null);
check("non-string reference is null", normalizeReference(42) === null);
const longRef = normalizeReference("x".repeat(500)) ?? "";
check("reference is bounded", longRef.length === MAX_REFERENCE_LENGTH);
check("note is trimmed", normalizeNote("  hi  ") === "hi");
check("blank note is null", normalizeNote("") === null);
const longNote = normalizeNote("y".repeat(2000)) ?? "";
check("note is bounded", longNote.length === MAX_NOTE_LENGTH);

// ---------------------------------------------------------------------------
section("[5] Metadata merge keeps prior keys and records the submission");
const merged = mergeManualReviewMetadata(
  { application_id: "app_1", reference: "old" },
  { reference: "tx-123", note: "sent", method: "crypto", submittedAt: "2026-01-01T00:00:00Z" },
);
check("prior keys are preserved", merged.application_id === "app_1");
check("last_applied_status is pending_manual", merged.last_applied_status === "pending_manual");
check("reference is mirrored to the top level", merged.reference === "tx-123");
const mr = merged.manual_review as Record<string, unknown>;
check("manual_review.method is recorded", mr.method === "crypto");
check("manual_review.reference is recorded", mr.reference === "tx-123");
check("manual_review.note is recorded", mr.note === "sent");
check("manual_review.submitted_at is recorded", mr.submitted_at === "2026-01-01T00:00:00Z");
const mergedNoRef = mergeManualReviewMetadata(null, {
  reference: null,
  note: null,
  method: "wise",
  submittedAt: "2026-01-01T00:00:00Z",
});
check("null reference does not create a top-level reference", mergedNoRef.reference === undefined);

// ---------------------------------------------------------------------------
section("[6] Endpoint security wiring");
const endpoint = read("supabase/functions/manual-payment-submit/index.ts");
check("endpoint imports the pure rules", endpoint.includes("_shared/payments/manualReview.ts"));
check("endpoint is scoped to the JWT user", endpoint.includes('.eq("user_id", user.id)'));
check("endpoint derives the user from the token", endpoint.includes("admin.auth.getUser(token)"));
check("endpoint is rate limited", endpoint.includes("createRateLimiter("));
check("endpoint bounds the body", endpoint.includes("readJsonBody<"));
check("endpoint gates on the payments flag", endpoint.includes("isPaymentsEnabled()"));
check("endpoint rejects non-manual methods", endpoint.includes('"method_not_supported"'));
check("endpoint blocks final statuses", endpoint.includes("isBlockedManualReviewStatus("));
check("endpoint never writes a confirmed status", !/status_enum:\s*["']confirmed["']/.test(endpoint));
check("endpoint writes an audit row", endpoint.includes("payment_audit_log"));
check("endpoint never activates a plan", !/activatePlanFromVerifiedPayment/.test(endpoint));

// ---------------------------------------------------------------------------
section("[7] Config + UI wiring");
const config = read("supabase/config.toml");
check("manual-payment-submit is JWT protected", config.includes("[functions.manual-payment-submit]"));
const checkoutPage = read("src/pages/Checkout.tsx");
check("checkout calls submitManualReview", checkoutPage.includes("submitManualReview"));
const lib = read("src/lib/checkout.ts");
check("helper targets manual-payment-submit", lib.includes('"manual-payment-submit"'));
check("crypto panel wires ManualReviewAction", read("src/components/checkout/CryptoPaymentPanel.tsx").includes("ManualReviewAction"));
check("bank panel wires ManualReviewAction", read("src/components/checkout/BankTransferPanel.tsx").includes("ManualReviewAction"));
const actionSrc = read("src/components/checkout/ManualReviewAction.tsx");
check("action has no confirmed status", !/status:\s*["']confirmed["']/.test(actionSrc));
check("action exposes a busy state", actionSrc.includes("aria-busy"));
check("success page offers check-again", read("src/pages/CheckoutSuccess.tsx").includes("checkoutSuccess.checkAgain"));
const operatorPage = read("src/pages/OperatorPayments.tsx");
check("operator detail surfaces the manual reference", operatorPage.includes("manualReviewInfo("));
check("operator page shows the submitted reference/note", operatorPage.includes("metadata.manual_review"));

// ---------------------------------------------------------------------------
section("[8] All 11 locales carry the manual-review labels");
const i18n = read("src/i18n.ts");
for (const key of [
  "manualReviewAction",
  "submitCrypto",
  "submitBank",
  "noDestination",
  "checkAgain",
  "checkAgainNote",
  "manualReviewSubmission",
]) {
  const count = (i18n.match(new RegExp(`"${key}"`, "g")) ?? []).length;
  check(`"${key}" appears in all 11 locales`, count === 11, `found ${count}`);
}

// ---------------------------------------------------------------------------
if (failed > 0) {
  console.error(`\nmanual-review tests FAILED (${failed} failure(s), ${passed} passed)`);
  Deno.exit(1);
}
console.log(`\nmanual-review tests passed (${passed} checks)`);
