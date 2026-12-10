// ============================================================================
// Manual-review submission rules — pure, no I/O.
//
// Crypto and Wise payments can NEVER be confirmed by a customer action. The
// most a customer can do is declare "I have sent the payment" together with an
// optional reference and note. That only moves the payment into the manual
// review queue for an operator to verify. This module holds the validation and
// state rules shared by the manual-payment-submit Edge Function, the checkout
// UI and the Deno tests.
//
// The browser is never trusted: the payment row, its canonical plan, amount,
// currency and method are read server-side from the caller's own payment. The
// only values taken from the request are an optional reference and note.
// ============================================================================

/** Only these payment methods may be submitted for manual review. */
export const MANUAL_REVIEW_METHODS = ["crypto", "wise"] as const;
export type ManualReviewMethod = (typeof MANUAL_REVIEW_METHODS)[number];

/** Target status after a customer submits proof. Never a confirmed status. */
export const MANUAL_REVIEW_TARGET_STATUS = "pending_manual" as const;

/** Canonical lifecycle the UI shows after submission. */
export const MANUAL_REVIEW_LIFECYCLE = "manual_review" as const;

/** Statuses from which a customer may (re)submit for manual review. */
export const MANUAL_REVIEW_SOURCE_STATUSES = [
  "created",
  "pending",
  "processing",
  "pending_manual",
  "failed",
] as const;

/**
 * Final statuses that must never accept a new submission. A refunded or
 * disputed payment in particular must not be re-opened by the customer.
 */
export const MANUAL_REVIEW_BLOCKED_STATUSES = [
  "confirmed",
  "payment_confirmed",
  "rejected",
  "refunded",
  "disputed",
  "canceled",
  "cancelled",
] as const;

export const MAX_REFERENCE_LENGTH = 120;
export const MAX_NOTE_LENGTH = 500;

export function normalizeMethod(method: unknown): string {
  return typeof method === "string" ? method.trim().toLowerCase() : "";
}

export function isManualReviewMethod(method: unknown): method is ManualReviewMethod {
  const value = normalizeMethod(method);
  return (MANUAL_REVIEW_METHODS as readonly string[]).includes(value);
}

export function normalizeStatus(status: unknown): string {
  return typeof status === "string" ? status.trim().toLowerCase() : "";
}

export function isBlockedManualReviewStatus(status: unknown): boolean {
  return (MANUAL_REVIEW_BLOCKED_STATUSES as readonly string[])
    .includes(normalizeStatus(status));
}

/** A blank/missing status is treated as "pending" and is submittable. */
export function canSubmitForManualReview(status: unknown): boolean {
  const value = normalizeStatus(status) || "pending";
  return (MANUAL_REVIEW_SOURCE_STATUSES as readonly string[]).includes(value);
}

/** Trim, collapse whitespace and bound a free-text reference. */
export function normalizeReference(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.replace(/\s+/g, " ").trim();
  if (!clean) return null;
  return clean.slice(0, MAX_REFERENCE_LENGTH);
}

/** Trim and bound a free-text note. */
export function normalizeNote(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  if (!clean) return null;
  return clean.slice(0, MAX_NOTE_LENGTH);
}

export interface ManualReviewSubmission {
  reference: string | null;
  note: string | null;
  method: string;
  submittedAt: string;
}

/**
 * Merge a submission into existing payment metadata without losing prior keys.
 * `reference` is also mirrored to the top level so the customer-facing status
 * endpoint (`referenceFor`) can show it.
 */
export function mergeManualReviewMetadata(
  existing: Record<string, unknown> | null | undefined,
  submission: ManualReviewSubmission,
): Record<string, unknown> {
  const base = existing && typeof existing === "object" ? { ...existing } : {};
  const previous = base.manual_review;
  const merged: Record<string, unknown> = {
    ...base,
    last_applied_status: MANUAL_REVIEW_TARGET_STATUS,
    manual_review: {
      ...(previous && typeof previous === "object"
        ? (previous as Record<string, unknown>)
        : {}),
      method: submission.method,
      reference: submission.reference,
      note: submission.note,
      submitted_at: submission.submittedAt,
    },
  };
  if (submission.reference) merged.reference = submission.reference;
  return merged;
}
