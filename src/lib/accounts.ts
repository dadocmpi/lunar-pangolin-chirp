// ============================================================================
// accounts — client facade over the shared account projection.
//
// The projection itself lives in `supabase/functions/_shared/accounts/projection.ts`
// so the server Edge Function and the browser fallback run identical rules.
// This file only adds presentation helpers (localized label keys, tones and
// amount formatting). It never invents a fact and never mutates a record.
// ============================================================================

export * from "../../supabase/functions/_shared/accounts/projection.ts";

import {
  projectCustomerAccounts,
  type AccountActivationStatus,
  type AccountIntegrationStatus,
  type AccountNextAction,
  type AccountPaymentStatus,
  type AccountServiceStatus,
  type BuildAccountsInput,
  type BuildAccountsResult,
  type CustomerAccount,
  type LifecycleStepId,
} from "../../supabase/functions/_shared/accounts/projection.ts";

/**
 * Backwards-compatible name. The implementation is the server projection, so a
 * payment row can never be rendered as an account and duplicate attempts merge.
 */
export function buildCustomerAccounts(input: BuildAccountsInput): BuildAccountsResult {
  return projectCustomerAccounts(input);
}

export function paymentStatusLabelKey(status: AccountPaymentStatus | null): string {
  return status ? `paymentCard.statuses.${status}` : "accountsPage.values.unknown";
}

export function paymentMethodLabelKey(method: string | null): string {
  const value = (method ?? "").toLowerCase();
  if (value === "stripe" || value === "card") return "paymentCard.methods.card";
  if (value === "crypto") return "paymentCard.methods.crypto";
  if (value === "wise" || value === "bank") return "paymentCard.methods.bank";
  return "paymentCard.methods.unknown";
}

export function activationStatusLabelKey(status: AccountActivationStatus): string {
  return `accountsPage.activationStatus.${status}`;
}

export function accountStatusLabelKey(status: AccountServiceStatus): string {
  switch (status) {
    case "pending":
      return "paymentCard.statuses.pending";
    case "onboarding":
      return "accountsPage.accountStatus.onboarding";
    case "activation_pending":
      return "paymentCard.statuses.activation_pending";
    case "active":
      return "paymentCard.statuses.active";
    case "suspended":
      return "paymentCard.statuses.suspended";
    case "disconnected":
      return "paymentCard.statuses.disconnected";
    case "rejected":
      return "onboarding.status.rejected";
  }
}

/**
 * Customer-facing account label. Raw internal statuses (`pending_manual`,
 * `activation_pending`, `status_enum`, ...) are never shown to the customer.
 */
export function customerAccountLabelKey(account: CustomerAccount): string {
  if (account.accountStatus === "active") return "accountsPage.card.accountActive";
  if (account.accountStatus === "suspended") return "accountsPage.card.accountSuspended";
  if (account.accountStatus === "disconnected") return "accountsPage.card.accountSuspended";
  if (account.accountStatus === "rejected") return "accountsPage.card.accountRejected";
  if (account.activationStatus === "in_review") return "accountsPage.card.activationInReview";
  if (account.activationStatus === "pending" && account.paymentStatus === "confirmed") {
    return "accountsPage.card.activationPending";
  }
  return "accountsPage.card.accountPending";
}

/** Customer-facing payment label, e.g. "Payment under review". */
export function customerPaymentLabelKey(status: AccountPaymentStatus | null): string {
  switch (status) {
    case "confirmed":
      return "accountsPage.card.paymentConfirmed";
    case "manual_review":
      return "accountsPage.card.paymentUnderReview";
    case "processing":
      return "accountsPage.card.paymentProcessing";
    case "pending":
      return "accountsPage.card.paymentPending";
    case "failed":
    case "rejected":
      return "accountsPage.card.paymentFailed";
    case "expired":
    case "cancelled":
      return "accountsPage.card.paymentExpired";
    case "refunded":
      return "accountsPage.card.paymentRefunded";
    case "disputed":
      return "accountsPage.card.paymentDisputed";
    default:
      return "accountsPage.values.unknown";
  }
}

export function customerIntegrationLabelKey(status: AccountIntegrationStatus): string {
  switch (status) {
    case "not_connected":
      return "accountsPage.card.integrationNotConnected";
    case "pending":
      return "accountsPage.card.integrationPending";
    case "connected":
    case "read_only":
      return "accountsPage.card.integrationConnected";
    case "disconnected":
      return "accountsPage.card.integrationNotConnected";
    default:
      return "accountsPage.card.integrationUnavailable";
  }
}

export function integrationStatusLabelKey(status: AccountIntegrationStatus): string {
  switch (status) {
    case "not_connected":
      return "accountsPage.integrationStatus.not_connected";
    case "pending":
      return "accountsPage.integrationStatus.pending";
    case "connected":
      return "accountsPage.integrationStatus.connected";
    case "read_only":
      return "accountsPage.integrationStatus.read_only";
    case "disconnected":
      return "paymentCard.statuses.disconnected";
    case "unavailable":
      return "accountsPage.integrationStatus.unavailable";
    case "error":
      return "accountsPage.integrationStatus.error";
  }
}

export function nextActionLabelKey(action: AccountNextAction): string {
  return `paymentCard.nextActions.${action}`;
}

export function lifecycleStepLabelKey(step: LifecycleStepId): string {
  return `accountsPage.timeline.${step}`;
}

export type AccountTone = "neutral" | "progress" | "success" | "warning" | "error";

export function accountStatusTone(status: AccountServiceStatus): AccountTone {
  switch (status) {
    case "active":
      return "success";
    case "pending":
    case "onboarding":
    case "activation_pending":
      return "progress";
    case "suspended":
    case "disconnected":
      return "warning";
    case "rejected":
      return "error";
    default:
      return "neutral";
  }
}

export function paymentStatusTone(status: AccountPaymentStatus | null): AccountTone {
  switch (status) {
    case "confirmed":
      return "success";
    case "pending":
    case "processing":
      return "progress";
    case "manual_review":
      return "warning";
    case "failed":
    case "expired":
    case "cancelled":
    case "refunded":
    case "disputed":
    case "rejected":
      return "error";
    default:
      return "neutral";
  }
}

export function integrationStatusTone(status: AccountIntegrationStatus): AccountTone {
  switch (status) {
    case "read_only":
    case "connected":
      return "success";
    case "pending":
      return "progress";
    case "disconnected":
      return "warning";
    case "error":
      return "error";
    default:
      return "neutral";
  }
}

/** Format a minor-unit amount; presentation only. */
export function formatAmount(
  cents: number | null | undefined,
  currency: string | null | undefined,
): string {
  const value = typeof cents === "number" && Number.isFinite(cents) ? cents : 0;
  const code = (currency ?? "USD").toUpperCase();
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value / 100);
  } catch {
    return `${code} ${(value / 100).toFixed(2)}`;
  }
}
