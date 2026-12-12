// ============================================================================
// Customer account projection — the single source of truth for "My Accounts".
//
// The dashboard used to render one card per `pending_payments` row, so every
// duplicate checkout attempt, manual-review submission and test record became
// an "account". That is wrong: a payment attempt is not an account.
//
// This module projects the customer's server-owned rows into at most one
// record per actual account/service:
//
//   * entitlement rows (`services`, `plan_activations`) are the real accounts;
//   * a service and the plan activation for the same purchase merge into one;
//   * in-progress payments with no entitlement become ONE "pending purchase"
//     per plan (duplicate attempts collapse), never one card per attempt;
//   * completed/failed/refunded payments are history, never account cards;
//   * rows carrying an explicit server-side test/archive marker are excluded.
//
// It is pure: no I/O, no network, no storage, no user id. The Edge Function and
// the browser fallback both call it, so the projection can never drift.
// ============================================================================

export type AccountPaymentStatus =
  | "pending"
  | "processing"
  | "manual_review"
  | "confirmed"
  | "failed"
  | "expired"
  | "cancelled"
  | "refunded"
  | "disputed"
  | "rejected";

export type AccountActivationStatus =
  | "not_started"
  | "pending"
  | "in_review"
  | "activated"
  | "rejected"
  | "suspended"
  | "disconnected";

export type AccountServiceStatus =
  | "pending"
  | "onboarding"
  | "activation_pending"
  | "active"
  | "suspended"
  | "disconnected"
  | "rejected";

export type AccountIntegrationStatus =
  | "not_connected"
  | "pending"
  | "connected"
  | "read_only"
  | "disconnected"
  | "unavailable"
  | "error";

export type AccountNextAction =
  | "complete_payment"
  | "await_confirmation"
  | "await_manual_review"
  | "await_activation"
  | "connect_provider"
  | "update_payment_method"
  | "restart_checkout"
  | "contact_support"
  | "none";

export type LifecycleStepId =
  | "plan_selected"
  | "payment_submitted"
  | "payment_reviewed"
  | "payment_confirmed"
  | "activation_pending"
  | "activation_in_review"
  | "account_activated"
  | "integration_connected";

export type LifecycleStepState = "complete" | "current" | "upcoming" | "blocked";

export interface LifecycleStep {
  id: LifecycleStepId;
  state: LifecycleStepState;
}

export interface PaymentRowInput {
  id: string;
  plan_id?: string | null;
  plan_name?: string | null;
  amount_cents?: number | null;
  currency?: string | null;
  method?: string | null;
  status?: string | null;
  status_enum?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
  confirmed_at?: string | null;
  archived_at?: string | null;
}

export interface PlanActivationInput {
  id: string;
  payment_id: string;
  plan_key?: string | null;
  plan_name?: string | null;
  amount_cents?: number | null;
  currency?: string | null;
  method?: string | null;
  account_id?: string | null;
  status?: string | null;
  source?: string | null;
  activated_at?: string | null;
  suspended_at?: string | null;
  disconnected_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  archived_at?: string | null;
}

export interface AccountLinkInput {
  id: string;
  payment_id?: string | null;
  firm?: string | null;
  plan_name?: string | null;
  status?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  connected_at?: string | null;
  suspended_at?: string | null;
  disconnected_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  archived_at?: string | null;
}

export interface ServiceRowInput {
  id: string;
  plan_id?: string | null;
  plan_name?: string | null;
  account_id?: string | null;
  status?: string | null;
  balance?: string | number | null;
  activated?: boolean | null;
  is_test?: boolean | null;
  source_payment_id?: string | null;
  created_at?: string | null;
  archived_at?: string | null;
}

export interface IntegrationRowInput {
  id: string;
  provider?: string | null;
  environment?: string | null;
  tradovate_account_id?: number | string | null;
  account_spec?: string | null;
  label?: string | null;
  status?: string | null;
  last_synced_at?: string | null;
  last_verified_at?: string | null;
}

export interface IntegrationContext {
  /** False when the server reports the integration feature is switched off. */
  enabled: boolean;
  loading?: boolean;
  error?: boolean;
  integrations?: IntegrationRowInput[];
}

export interface CustomerAccount {
  /** Stable key for React and detail lookup. Never derived from the browser. */
  key: string;
  paymentId: string | null;
  planActivationId: string | null;
  accountLinkId: string | null;
  serviceId: string | null;
  accountId: string | null;
  planKey: string | null;
  planName: string | null;
  amountCents: number | null;
  currency: string;
  purchasedAt: string | null;
  lastUpdated: string | null;
  method: string | null;
  paymentStatus: AccountPaymentStatus | null;
  activationStatus: AccountActivationStatus;
  accountStatus: AccountServiceStatus;
  integrationStatus: AccountIntegrationStatus;
  nextAction: AccountNextAction;
  lifecycle: LifecycleStep[];
  /** True when the card represents an in-progress purchase with no entitlement yet. */
  pendingPurchase?: boolean;
}

export interface PaymentHistoryItem {
  id: string;
  planName: string | null;
  method: string | null;
  amountCents: number;
  currency: string;
  status: AccountPaymentStatus;
  createdAt: string | null;
  updatedAt: string | null;
  reference: string;
  accountId: string | null;
}

const PAYMENT_STATUS_MAP: Record<string, AccountPaymentStatus> = {
  created: "pending",
  pending: "pending",
  processing: "processing",
  pending_manual: "manual_review",
  confirmed: "confirmed",
  payment_confirmed: "confirmed",
  failed: "failed",
  rejected: "rejected",
  refunded: "refunded",
  disputed: "disputed",
  canceled: "cancelled",
  cancelled: "cancelled",
  incomplete_expired: "expired",
  incomplete: "pending",
  trialing: "pending",
  paused: "pending",
  past_due: "failed",
};

/** Map any raw payment status onto the canonical customer-visible set. */
export function canonicalPaymentStatus(raw: string | null | undefined): AccountPaymentStatus {
  const value = (raw ?? "").trim().toLowerCase();
  return PAYMENT_STATUS_MAP[value] ?? "pending";
}

/** The raw payment status the server wrote, preferring the canonical column. */
export function rawPaymentStatus(row: PaymentRowInput | null | undefined): string {
  if (!row) return "";
  return (row.status_enum ?? row.status ?? "").trim().toLowerCase();
}

const IN_PROGRESS_PAYMENT: AccountPaymentStatus[] = ["pending", "processing", "manual_review"];

export function isInProgressPayment(status: AccountPaymentStatus | null): boolean {
  return status !== null && IN_PROGRESS_PAYMENT.includes(status);
}

const LINK_STATUS_MAP: Record<string, AccountActivationStatus> = {
  pending: "pending",
  in_review: "in_review",
  info_requested: "in_review",
  approved: "activated",
  rejected: "rejected",
  suspended: "suspended",
  disconnected: "disconnected",
};

const PLAN_STATUS_MAP: Record<string, AccountActivationStatus> = {
  activation_pending: "pending",
  active: "activated",
  suspended: "suspended",
  disconnected: "disconnected",
};

export function resolveActivationStatus(
  plan: PlanActivationInput | null | undefined,
  link: AccountLinkInput | null | undefined,
  paymentStatus: AccountPaymentStatus | null,
): AccountActivationStatus {
  if (link) {
    const mapped = LINK_STATUS_MAP[(link.status ?? "").toLowerCase()];
    if (mapped) {
      if (mapped === "activated" && isTerminalPaymentFailure(paymentStatus)) {
        return "rejected";
      }
      return mapped;
    }
  }
  if (plan) {
    const mapped = PLAN_STATUS_MAP[(plan.status ?? "").toLowerCase()];
    if (mapped) return mapped;
  }
  if (paymentStatus === null) return "not_started";
  return "pending";
}

export function isTerminalPaymentFailure(status: AccountPaymentStatus | null): boolean {
  return status === "failed" ||
    status === "expired" ||
    status === "cancelled" ||
    status === "refunded" ||
    status === "disputed" ||
    status === "rejected";
}

export function resolveAccountStatus(input: {
  paymentStatus: AccountPaymentStatus | null;
  activationStatus: AccountActivationStatus;
  link: AccountLinkInput | null | undefined;
  service: ServiceRowInput | null | undefined;
}): AccountServiceStatus {
  const { paymentStatus, activationStatus, link, service } = input;
  if (isTerminalPaymentFailure(paymentStatus)) return "rejected";
  if (activationStatus === "activated") return "active";
  if (activationStatus === "suspended") return "suspended";
  if (activationStatus === "disconnected") return "disconnected";
  if (activationStatus === "rejected") return "rejected";
  if (service?.activated === true) return "active";
  const serviceStatus = (service?.status ?? "").toLowerCase();
  if (serviceStatus === "active" || serviceStatus === "activated") return "active";
  if (serviceStatus === "suspended") return "suspended";
  if (serviceStatus === "disconnected") return "disconnected";
  if (serviceStatus === "rejected") return "rejected";
  if (serviceStatus === "activation_pending") return "activation_pending";
  const linkStatus = (link?.status ?? "").toLowerCase();
  if (linkStatus === "pending" || linkStatus === "in_review" || linkStatus === "info_requested") {
    return "onboarding";
  }
  return "pending";
}

/** Map the user's provider connection(s) onto one honest integration state. */
export function resolveIntegrationStatus(ctx: IntegrationContext): AccountIntegrationStatus {
  if (!ctx.enabled) return "unavailable";
  if (ctx.error) return "unavailable";
  if (ctx.loading) return "pending";
  const rows = ctx.integrations ?? [];
  if (rows.length === 0) return "not_connected";
  const rank = (status: string): number => {
    switch (status) {
      case "connected":
        return 0;
      case "pending":
        return 1;
      case "revoked":
        return 3;
      default:
        return 2;
    }
  };
  const ordered = rows
    .slice()
    .sort((a, b) => rank((a.status ?? "").toLowerCase()) - rank((b.status ?? "").toLowerCase()));
  const status = (ordered[0]?.status ?? "").toLowerCase();
  switch (status) {
    case "connected":
      // Execution is disabled, so a live connection is read-only by contract.
      return "read_only";
    case "pending":
      return "pending";
    case "revoked":
      return "disconnected";
    default:
      return "error";
  }
}

export function resolveNextAction(account: {
  paymentStatus: AccountPaymentStatus | null;
  activationStatus: AccountActivationStatus;
  accountStatus: AccountServiceStatus;
  integrationStatus: AccountIntegrationStatus;
}): AccountNextAction {
  const { paymentStatus, activationStatus, accountStatus, integrationStatus } = account;
  if (accountStatus === "suspended" || accountStatus === "disconnected" || accountStatus === "rejected") {
    return "contact_support";
  }
  if (accountStatus === "active") {
    return integrationStatus === "read_only" || integrationStatus === "connected"
      ? "none"
      : "connect_provider";
  }
  switch (paymentStatus) {
    case "manual_review":
      return "await_manual_review";
    case "processing":
      return "await_confirmation";
    case "pending":
      return "complete_payment";
    case "failed":
      return "update_payment_method";
    case "expired":
    case "cancelled":
      return "restart_checkout";
    case "refunded":
    case "disputed":
    case "rejected":
      return "contact_support";
    case "confirmed":
      return activationStatus === "pending" || activationStatus === "in_review"
        ? "await_activation"
        : "contact_support";
    default:
      return "contact_support";
  }
}

/** Build the eight-step lifecycle. A step is complete only on server facts. */
export function buildLifecycle(account: CustomerAccount): LifecycleStep[] {
  const payment = account.paymentStatus;
  const confirmed = payment === "confirmed";
  const failed = isTerminalPaymentFailure(payment);
  const reviewing = payment === "manual_review" || payment === "processing";
  const activation = account.activationStatus;
  const active = account.accountStatus === "active";

  return [
    { id: "plan_selected", state: account.planName ? "complete" : "upcoming" },
    { id: "payment_submitted", state: account.paymentId ? "complete" : "upcoming" },
    {
      id: "payment_reviewed",
      state: confirmed || failed ? "complete" : reviewing ? "current" : "upcoming",
    },
    {
      id: "payment_confirmed",
      state: confirmed ? "complete" : failed ? "blocked" : "upcoming",
    },
    {
      id: "activation_pending",
      state: confirmed ? activation === "pending" ? "current" : "complete" : "upcoming",
    },
    {
      id: "activation_in_review",
      state: activation === "in_review"
        ? "current"
        : ["activated", "rejected", "suspended", "disconnected"].includes(activation)
          ? "complete"
          : "upcoming",
    },
    {
      id: "account_activated",
      state: active
        ? "complete"
        : ["rejected", "suspended", "disconnected"].includes(activation)
          ? "blocked"
          : activation === "activated"
            ? "current"
            : "upcoming",
    },
    {
      id: "integration_connected",
      state: (active || activation === "activated") &&
        (account.integrationStatus === "read_only" || account.integrationStatus === "connected")
        ? "complete"
        : active || activation === "activated"
          ? "current"
          : "upcoming",
    },
  ];
}

function maxIso(values: Array<string | null | undefined>): string | null {
  let best: string | null = null;
  let bestMs = -Infinity;
  for (const value of values) {
    if (!value) continue;
    const ms = Date.parse(value);
    if (Number.isNaN(ms)) continue;
    if (ms > bestMs) {
      bestMs = ms;
      best = value;
    }
  }
  return best;
}

function num(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** A safe, customer-visible payment reference. Never a secret or a tx hash. */
export function safePaymentReference(row: PaymentRowInput): string {
  const metadata = row.metadata ?? {};
  const manual = metadata.manual_review;
  if (manual && typeof manual === "object") {
    const reference = (manual as Record<string, unknown>).reference;
    if (typeof reference === "string" && reference.trim()) {
      return reference.trim().slice(0, 120);
    }
  }
  return row.id;
}

// ---------------------------------------------------------------------------
// Test / archive classification
//
// Only explicit, server-written markers count. A record is never treated as
// test data because of a browser flag, a guessed id or a missing row.
// ---------------------------------------------------------------------------

function flagIsTrue(value: unknown): boolean {
  return value === true || value === "true";
}

export function paymentHasTestMarker(row: PaymentRowInput): boolean {
  return flagIsTrue(row.metadata?.is_test);
}

export function planHasTestMarker(row: PlanActivationInput, testPaymentIds: Set<string>): boolean {
  if ((row.source ?? "").toLowerCase() === "test") return true;
  return Boolean(row.payment_id && testPaymentIds.has(row.payment_id));
}

export function serviceHasTestMarker(row: ServiceRowInput, testPaymentIds: Set<string>): boolean {
  if (row.is_test === true) return true;
  return Boolean(row.source_payment_id && testPaymentIds.has(row.source_payment_id));
}

export function linkHasTestMarker(row: AccountLinkInput, testPaymentIds: Set<string>): boolean {
  return Boolean(row.payment_id && testPaymentIds.has(row.payment_id));
}

// ---------------------------------------------------------------------------
// Projection
// ---------------------------------------------------------------------------

export interface BuildAccountsInput {
  payments: PaymentRowInput[];
  planActivations: PlanActivationInput[];
  accountLinks: AccountLinkInput[];
  services: ServiceRowInput[];
  integrations?: IntegrationContext;
}

export interface BuildAccountsResult {
  accounts: CustomerAccount[];
  payments: PaymentHistoryItem[];
}

interface WorkingAccount extends CustomerAccount {
  _plan?: PlanActivationInput | null;
  _link?: AccountLinkInput | null;
  _service?: ServiceRowInput | null;
  _payment?: PaymentRowInput | null;
}

function makeBase(key: string, integrationStatus: AccountIntegrationStatus): WorkingAccount {
  return {
    key,
    paymentId: null,
    planActivationId: null,
    accountLinkId: null,
    serviceId: null,
    accountId: null,
    planKey: null,
    planName: null,
    amountCents: null,
    currency: "USD",
    purchasedAt: null,
    lastUpdated: null,
    method: null,
    paymentStatus: null,
    activationStatus: "not_started",
    accountStatus: "pending",
    integrationStatus,
    nextAction: "contact_support",
    lifecycle: [],
    pendingPurchase: false,
    _plan: null,
    _link: null,
    _service: null,
    _payment: null,
  };
}

function planGroupKey(payment: PaymentRowInput): string {
  const planKey = (payment.plan_id ?? payment.plan_name ?? "").trim().toLowerCase();
  if (planKey) return planKey;
  const amount = payment.amount_cents ?? 0;
  return `${amount}:${(payment.currency ?? "USD").toUpperCase()}`;
}

/**
 * Merge the canonical rows into at most one record per account.
 *
 * Entitlement rows (`services` + `plan_activations`) are the accounts. A
 * purchase identity is its payment id, so duplicate activation rows for one
 * payment can never duplicate a card. Payments never create a card unless they
 * are still in progress and have no entitlement; those collapse to one pending
 * purchase per plan.
 */
export function projectCustomerAccounts(input: BuildAccountsInput): BuildAccountsResult {
  const integrationStatus = resolveIntegrationStatus(
    input.integrations ?? { enabled: true, integrations: [] },
  );

  // --- 1. Classify test/archived rows -------------------------------------
  const visiblePayments = input.payments.filter(
    (row) => !row.archived_at && !paymentHasTestMarker(row),
  );
  const testPaymentIds = new Set(
    input.payments.filter((row) => paymentHasTestMarker(row)).map((row) => row.id),
  );
  const visiblePlans = input.planActivations.filter(
    (row) => !row.archived_at && !planHasTestMarker(row, testPaymentIds),
  );
  const visibleServices = input.services.filter(
    (row) => !row.archived_at && !serviceHasTestMarker(row, testPaymentIds),
  );
  const visibleLinks = input.accountLinks.filter(
    (row) => !row.archived_at && !linkHasTestMarker(row, testPaymentIds),
  );

  const paymentById = new Map(visiblePayments.map((row) => [row.id, row]));
  const records: WorkingAccount[] = [];
  const byPayment = new Map<string, WorkingAccount>();
  const byAccountId = new Map<string, WorkingAccount>();

  const register = (record: WorkingAccount): void => {
    if (record.paymentId && !byPayment.has(record.paymentId)) {
      byPayment.set(record.paymentId, record);
    }
    if (record.accountId && !byAccountId.has(record.accountId)) {
      byAccountId.set(record.accountId, record);
    }
  };

  const findExisting = (options: {
    paymentId?: string | null;
    accountId?: string | null;
  }): WorkingAccount | undefined => {
    if (options.paymentId) {
      const match = byPayment.get(options.paymentId);
      if (match) return match;
    }
    if (options.accountId) {
      const match = byAccountId.get(options.accountId);
      if (match) return match;
    }
    return undefined;
  };

  // --- 2. Plan activations are real accounts ------------------------------
  for (const plan of visiblePlans) {
    const existing = findExisting({ paymentId: plan.payment_id, accountId: plan.account_id });
    const record = existing ?? makeBase(
      plan.account_id ? `acct:${plan.account_id}` : `pay:${plan.payment_id}`,
      integrationStatus,
    );
    if (!existing) records.push(record);
    record._plan = plan;
    record.planActivationId = record.planActivationId ?? plan.id;
    record.paymentId = record.paymentId ?? (plan.payment_id || null);
    record.accountId = plan.account_id ?? record.accountId;
    record.planKey = record.planKey ?? plan.plan_key ?? null;
    record.planName = record.planName ?? plan.plan_name ?? null;
    record.amountCents = record.amountCents ?? num(plan.amount_cents);
    record.currency = (plan.currency ?? record.currency ?? "USD").toUpperCase();
    record.method = record.method ?? plan.method ?? null;
    record.purchasedAt = record.purchasedAt ?? plan.created_at ?? null;
    record.lastUpdated = maxIso([
      record.lastUpdated,
      plan.updated_at,
      plan.activated_at,
      plan.suspended_at,
      plan.disconnected_at,
      plan.created_at,
    ]);
    const payment = paymentById.get(plan.payment_id);
    if (payment) {
      record._payment = record._payment ?? payment;
      record.paymentStatus = record.paymentStatus ??
        canonicalPaymentStatus(rawPaymentStatus(payment));
      record.amountCents = record.amountCents ?? num(payment.amount_cents);
      record.method = record.method ?? payment.method ?? null;
      record.planName = record.planName ?? payment.plan_name ?? null;
      record.planKey = record.planKey ?? payment.plan_id ?? null;
    }
    register(record);
  }

  // --- 3. Services merge into the matching account, or stand alone --------
  for (const service of visibleServices) {
    const existing = findExisting({
      paymentId: service.source_payment_id ?? null,
      accountId: service.account_id ?? null,
    });
    const record = existing ?? makeBase(
      service.account_id ? `acct:${service.account_id}` : `svc:${service.id}`,
      integrationStatus,
    );
    if (!existing) records.push(record);
    record._service = record._service ?? service;
    record.serviceId = record.serviceId ?? service.id;
    record.accountId = record.accountId ?? service.account_id ?? null;
    record.planKey = record.planKey ?? service.plan_id ?? null;
    record.planName = record.planName ?? service.plan_name ?? null;
    record.purchasedAt = record.purchasedAt ?? service.created_at ?? null;
    record.lastUpdated = maxIso([record.lastUpdated, service.created_at]);
    if (service.source_payment_id) {
      const payment = paymentById.get(service.source_payment_id);
      if (payment) {
        record._payment = record._payment ?? payment;
        record.paymentStatus = record.paymentStatus ??
          canonicalPaymentStatus(rawPaymentStatus(payment));
        record.paymentId = record.paymentId ?? payment.id;
        record.amountCents = record.amountCents ?? num(payment.amount_cents);
        record.method = record.method ?? payment.method ?? null;
        record.planName = record.planName ?? payment.plan_name ?? null;
        record.planKey = record.planKey ?? payment.plan_id ?? null;
      }
    }
    register(record);
  }

  // --- 4. Account links enrich an account; they never create one ----------
  for (const link of visibleLinks) {
    const record = findExisting({ paymentId: link.payment_id ?? null });
    if (!record) continue;
    record._link = record._link ?? link;
    record.accountLinkId = record.accountLinkId ?? link.id;
    record.lastUpdated = maxIso([
      record.lastUpdated,
      link.updated_at,
      link.submitted_at,
      link.reviewed_at,
      link.connected_at,
      link.suspended_at,
      link.disconnected_at,
      link.created_at,
    ]);
  }

  // --- 5. In-progress purchases collapse to one pending card per plan -----
  const linkedPaymentIds = new Set<string>();
  for (const record of records) {
    if (record.paymentId) linkedPaymentIds.add(record.paymentId);
    if (record._service?.source_payment_id) linkedPaymentIds.add(record._service.source_payment_id);
  }
  const ownedPlanKeys = new Set(
    records
      .map((record) => (record.planKey ?? record.planName ?? "").trim().toLowerCase())
      .filter(Boolean),
  );

  const pendingByPlan = new Map<string, WorkingAccount>();
  const inProgressPayments = visiblePayments
    .filter((payment) => {
      if (linkedPaymentIds.has(payment.id)) return false;
      return isInProgressPayment(canonicalPaymentStatus(rawPaymentStatus(payment)));
    })
    .sort((a, b) => (Date.parse(b.created_at ?? "") || 0) - (Date.parse(a.created_at ?? "") || 0));

  for (const payment of inProgressPayments) {
    const group = planGroupKey(payment);
    if (pendingByPlan.has(group)) continue;
    // A pending attempt for a plan the customer already owns is a duplicate
    // checkout, not a second account. It stays in payment history only.
    if (ownedPlanKeys.has(group)) continue;

    const record = makeBase(`pending:${group}`, integrationStatus);
    record._payment = payment;
    record.pendingPurchase = true;
    record.paymentId = payment.id;
    record.planKey = payment.plan_id ?? null;
    record.planName = payment.plan_name ?? null;
    record.amountCents = num(payment.amount_cents);
    record.currency = (payment.currency ?? "USD").toUpperCase();
    record.method = payment.method ?? null;
    record.purchasedAt = payment.created_at ?? null;
    record.lastUpdated = maxIso([payment.updated_at, payment.created_at]);
    record.paymentStatus = canonicalPaymentStatus(rawPaymentStatus(payment));
    pendingByPlan.set(group, record);
    records.push(record);
  }

  // --- 6. Resolve the dimensions and lifecycle ----------------------------
  for (const record of records) {
    record.activationStatus = resolveActivationStatus(record._plan, record._link, record.paymentStatus);
    record.accountStatus = resolveAccountStatus({
      paymentStatus: record.paymentStatus,
      activationStatus: record.activationStatus,
      link: record._link,
      service: record._service,
    });
    record.nextAction = resolveNextAction(record);
    record.lifecycle = buildLifecycle(record);
  }

  // --- 7. Stable, newest-first order --------------------------------------
  records.sort((a, b) => {
    const aTime = a.purchasedAt ? Date.parse(a.purchasedAt) : 0;
    const bTime = b.purchasedAt ? Date.parse(b.purchasedAt) : 0;
    if (bTime !== aTime) return bTime - aTime;
    return a.key.localeCompare(b.key);
  });

  const accountIdByPayment = new Map<string, string>();
  for (const record of records) {
    if (record.paymentId && record.accountId) {
      accountIdByPayment.set(record.paymentId, record.accountId);
    }
    if (record._service?.source_payment_id && record.accountId) {
      accountIdByPayment.set(record._service.source_payment_id, record.accountId);
    }
  }

  const payments: PaymentHistoryItem[] = visiblePayments
    .slice()
    .sort((a, b) => {
      const aTime = a.created_at ? Date.parse(a.created_at) : 0;
      const bTime = b.created_at ? Date.parse(b.created_at) : 0;
      return bTime - aTime;
    })
    .map((payment) => ({
      id: payment.id,
      planName: payment.plan_name ?? null,
      method: payment.method ?? null,
      amountCents: num(payment.amount_cents) ?? 0,
      currency: (payment.currency ?? "USD").toUpperCase(),
      status: canonicalPaymentStatus(rawPaymentStatus(payment)),
      createdAt: payment.created_at ?? null,
      updatedAt: payment.updated_at ?? null,
      reference: safePaymentReference(payment),
      accountId: accountIdByPayment.get(payment.id) ?? null,
    }));

  const accounts: CustomerAccount[] = records.map((record) => {
    const clean: CustomerAccount = {
      key: record.key,
      paymentId: record.paymentId,
      planActivationId: record.planActivationId,
      accountLinkId: record.accountLinkId,
      serviceId: record.serviceId,
      accountId: record.accountId,
      planKey: record.planKey,
      planName: record.planName,
      amountCents: record.amountCents,
      currency: record.currency,
      purchasedAt: record.purchasedAt,
      lastUpdated: record.lastUpdated,
      method: record.method,
      paymentStatus: record.paymentStatus,
      activationStatus: record.activationStatus,
      accountStatus: record.accountStatus,
      integrationStatus: record.integrationStatus,
      nextAction: record.nextAction,
      lifecycle: record.lifecycle,
      pendingPurchase: record.pendingPurchase === true,
    };
    return clean;
  });

  return { accounts, payments };
}

export interface AccountsSummary {
  total: number;
  active: number;
  pending: number;
  attention: number;
  totalPaidCents: number;
  currency: string;
}

/** Aggregate counts only from the real records. */
export function summarizeAccounts(accounts: CustomerAccount[]): AccountsSummary {
  const currency = accounts.find((a) => a.currency)?.currency ?? "USD";
  return {
    total: accounts.length,
    active: accounts.filter((a) => a.accountStatus === "active").length,
    pending: accounts.filter((a) =>
      a.accountStatus === "pending" ||
      a.accountStatus === "onboarding" ||
      a.accountStatus === "activation_pending"
    ).length,
    attention: accounts.filter((a) =>
      a.accountStatus === "suspended" ||
      a.accountStatus === "disconnected" ||
      a.accountStatus === "rejected" ||
      a.paymentStatus === "manual_review" ||
      a.paymentStatus === "failed" ||
      a.paymentStatus === "refunded" ||
      a.paymentStatus === "disputed"
    ).length,
    totalPaidCents: accounts.reduce(
      (sum, a) => (a.paymentStatus === "confirmed" ? sum + (a.amountCents ?? 0) : sum),
      0,
    ),
    currency,
  };
}

export interface ExecutionCapability {
  enabled: boolean;
  implemented: boolean;
}

/** Fail closed: execution is available only when the server says both flags. */
export function executionIsAvailable(capability: ExecutionCapability | null | undefined): boolean {
  return capability?.enabled === true && capability?.implemented === true;
}

/** The only safe default when the server status cannot be read. */
export const EXECUTION_DISABLED: ExecutionCapability = { enabled: false, implemented: false };
