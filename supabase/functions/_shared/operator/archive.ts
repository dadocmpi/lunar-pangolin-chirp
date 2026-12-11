// ============================================================================
// Test-account archive — pure selection and eligibility rules.
//
// Nothing here deletes a row. The operator Edge Function uses these functions
// to build a dry-run preview and to recompute exactly the same target set
// before writing `archived_at`.
//
// Eligibility is deliberately conservative: a record must carry test evidence
// already written by the server (test-mode payment metadata, services.is_test,
// or a link to one of those). A record without evidence is never archived.
// ============================================================================

export const ARCHIVE_CONFIRMATION = "ARCHIVE_TEST_ACCOUNTS";
export const MAX_ARCHIVE_RECORDS = 50;

export type ArchiveEntity =
  | "pending_payments"
  | "plan_activations"
  | "account_activations"
  | "services";

export const ARCHIVE_ENTITIES: ArchiveEntity[] = [
  "pending_payments",
  "plan_activations",
  "account_activations",
  "services",
];

export type ArchiveEvidence =
  | "payment_test_flag"
  | "service_test_flag"
  | "source_test"
  | "linked_test_payment";

export interface PaymentArchiveRow {
  id: string;
  user_id: string | null;
  plan_id?: string | null;
  plan_name?: string | null;
  amount_cents?: number | null;
  currency?: string | null;
  method?: string | null;
  status?: string | null;
  status_enum?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at?: string | null;
  archived_at?: string | null;
}

export interface PlanActivationArchiveRow {
  id: string;
  user_id: string | null;
  payment_id?: string | null;
  plan_key?: string | null;
  plan_name?: string | null;
  account_id?: string | null;
  status?: string | null;
  source?: string | null;
  created_at?: string | null;
  archived_at?: string | null;
}

export interface AccountLinkArchiveRow {
  id: string;
  user_id: string | null;
  payment_id?: string | null;
  firm?: string | null;
  plan_name?: string | null;
  status?: string | null;
  created_at?: string | null;
  archived_at?: string | null;
}

export interface ServiceArchiveRow {
  id: string;
  user_id: string | null;
  plan_id?: string | null;
  plan_name?: string | null;
  account_id?: string | null;
  status?: string | null;
  activated?: boolean | null;
  is_test?: boolean | null;
  source_payment_id?: string | null;
  created_at?: string | null;
  archived_at?: string | null;
}

export interface ArchiveInput {
  payments: PaymentArchiveRow[];
  planActivations: PlanActivationArchiveRow[];
  accountLinks: AccountLinkArchiveRow[];
  services: ServiceArchiveRow[];
}

export interface ArchiveCandidate {
  entity: ArchiveEntity;
  id: string;
  userId: string | null;
  eligible: boolean;
  evidence: ArchiveEvidence | null;
  label: string | null;
  status: string | null;
  amountCents: number | null;
  currency: string | null;
  createdAt: string | null;
  archivedAt: string | null;
  paymentId: string | null;
  serviceId: string | null;
}

export interface ArchiveCandidateSet {
  candidates: ArchiveCandidate[];
  eligibleCount: number;
  archivedCount: number;
  truncated: boolean;
}

export interface ArchiveSelection {
  pending_payments?: string[];
  plan_activations?: string[];
  account_activations?: string[];
  services?: string[];
}

export interface ArchiveTargetsResult {
  ok: boolean;
  targets: ArchiveCandidate[];
  invalid: Array<{ entity: ArchiveEntity; id: string; reason: "not_found" | "not_test" }>;
  skipped: Array<{ entity: ArchiveEntity; id: string; reason: "not_test" | "already_archived" }>;
  tooMany?: boolean;
}

function flagIsTrue(value: unknown): boolean {
  return value === true || value === "true";
}

export function paymentIsTest(row: PaymentArchiveRow): boolean {
  return flagIsTrue(row.metadata?.is_test);
}

export function serviceIsTest(row: ServiceArchiveRow): boolean {
  return row.is_test === true;
}

export function paymentStatus(row: PaymentArchiveRow): string | null {
  return row.status_enum ?? row.status ?? null;
}

function candidate(
  entity: ArchiveEntity,
  row: {
    id: string;
    user_id: string | null;
    created_at?: string | null;
    archived_at?: string | null;
  },
  fields: Partial<ArchiveCandidate> & {
    eligible: boolean;
    evidence: ArchiveEvidence | null;
  },
): ArchiveCandidate {
  return {
    entity,
    id: row.id,
    userId: row.user_id,
    eligible: fields.eligible,
    evidence: fields.evidence,
    label: fields.label ?? null,
    status: fields.status ?? null,
    amountCents: fields.amountCents ?? null,
    currency: fields.currency ?? null,
    createdAt: row.created_at ?? null,
    archivedAt: row.archived_at ?? null,
    paymentId: fields.paymentId ?? null,
    serviceId: fields.serviceId ?? null,
  };
}

/**
 * Build the operator preview. `includeArchived` lets an operator verify that
 * archived records are still present without exposing them to customers.
 */
export function buildArchiveCandidates(
  input: ArchiveInput,
  options: { includeArchived?: boolean; limit?: number } = {},
): ArchiveCandidateSet {
  const includeArchived = options.includeArchived === true;
  const limit = Math.max(1, Math.min(options.limit ?? 200, 5000));

  const testPaymentIds = new Set(
    input.payments.filter(paymentIsTest).map((row) => row.id),
  );
  const testServiceIds = new Set(
    input.services.filter(serviceIsTest).map((row) => row.id),
  );

  const rows: ArchiveCandidate[] = [];

  for (const row of input.payments) {
    rows.push(candidate("pending_payments", row, {
      eligible: testPaymentIds.has(row.id),
      evidence: testPaymentIds.has(row.id) ? "payment_test_flag" : null,
      label: row.plan_name ?? row.plan_id ?? null,
      status: paymentStatus(row),
      amountCents: row.amount_cents ?? null,
      currency: row.currency ?? null,
      paymentId: row.id,
    }));
  }

  for (const row of input.services) {
    const linkedTestPayment = row.source_payment_id
      ? testPaymentIds.has(row.source_payment_id)
      : false;
    const eligible = testServiceIds.has(row.id) || linkedTestPayment;
    rows.push(candidate("services", row, {
      eligible,
      evidence: testServiceIds.has(row.id)
        ? "service_test_flag"
        : linkedTestPayment
          ? "linked_test_payment"
          : null,
      label: row.plan_name ?? row.plan_id ?? null,
      status: row.status ?? (row.activated ? "active" : null),
      paymentId: row.source_payment_id ?? null,
      serviceId: row.id,
    }));
  }

  for (const row of input.planActivations) {
    const linkedTestPayment = row.payment_id
      ? testPaymentIds.has(row.payment_id)
      : false;
    const sourceTest = (row.source ?? "").toLowerCase() === "test";
    rows.push(candidate("plan_activations", row, {
      eligible: sourceTest || linkedTestPayment,
      evidence: sourceTest ? "source_test" : linkedTestPayment ? "linked_test_payment" : null,
      label: row.plan_name ?? row.plan_key ?? null,
      status: row.status ?? null,
      paymentId: row.payment_id ?? null,
    }));
  }

  for (const row of input.accountLinks) {
    const linkedTestPayment = row.payment_id
      ? testPaymentIds.has(row.payment_id)
      : false;
    rows.push(candidate("account_activations", row, {
      eligible: linkedTestPayment,
      evidence: linkedTestPayment ? "linked_test_payment" : null,
      label: row.plan_name ?? row.firm ?? null,
      status: row.status ?? null,
      paymentId: row.payment_id ?? null,
    }));
  }

  const visible = includeArchived ? rows : rows.filter((row) => !row.archivedAt);
  const sorted = visible.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    const at = a.createdAt ? Date.parse(a.createdAt) : 0;
    const bt = b.createdAt ? Date.parse(b.createdAt) : 0;
    return bt - at;
  });

  return {
    candidates: sorted.slice(0, limit),
    eligibleCount: sorted.filter((row) => row.eligible && !row.archivedAt).length,
    archivedCount: sorted.filter((row) => row.archivedAt).length,
    truncated: sorted.length > limit,
  };
}

function selectionEntries(selection: ArchiveSelection): Array<{ entity: ArchiveEntity; id: string }> {
  const entries: Array<{ entity: ArchiveEntity; id: string }> = [];
  for (const entity of ARCHIVE_ENTITIES) {
    const ids = selection[entity] ?? [];
    for (const id of ids) entries.push({ entity, id });
  }
  return entries;
}

/**
 * Recompute the exact target set from the operator's selected rows.
 *
 * A selected row without test evidence is `not_test` and the whole request is
 * refused. Eligible selected rows pull in their linked eligible records so an
 * archived payment cannot leave an unarchived activation behind.
 */
export function selectArchiveTargets(
  selection: ArchiveSelection,
  input: ArchiveInput,
): ArchiveTargetsResult {
  const all = buildArchiveCandidates(input, { includeArchived: true, limit: 5000 }).candidates;
  const byKey = new Map(all.map((row) => [`${row.entity}:${row.id}`, row]));
  const selected = selectionEntries(selection);

  const invalid: ArchiveTargetsResult["invalid"] = [];
  const targets = new Map<string, ArchiveCandidate>();

  for (const entry of selected) {
    const key = `${entry.entity}:${entry.id}`;
    const row = byKey.get(key);
    if (!row) {
      invalid.push({ ...entry, reason: "not_found" });
      continue;
    }
    if (!row.eligible) {
      invalid.push({ ...entry, reason: "not_test" });
      continue;
    }
    targets.set(key, row);
  }

  if (invalid.length > 0) {
    return { ok: false, targets: [], invalid, skipped: [] };
  }

  const skipped: ArchiveTargetsResult["skipped"] = [];
  const queue = Array.from(targets.values());
  while (queue.length > 0) {
    const current = queue.shift()!;
    const linked: ArchiveCandidate[] = [];

    if (current.entity === "pending_payments") {
      for (const row of all) {
        if (row.entity === "plan_activations" || row.entity === "account_activations") {
          if (row.paymentId === current.id) linked.push(row);
        }
        if (row.entity === "services" && row.paymentId === current.id) linked.push(row);
      }
    } else if (current.entity === "services") {
      for (const row of all) {
        if (row.entity === "pending_payments" && row.id === current.paymentId) linked.push(row);
      }
    } else if (current.paymentId) {
      for (const row of all) {
        if (row.entity === "pending_payments" && row.id === current.paymentId) linked.push(row);
      }
    }

    for (const row of linked) {
      const key = `${row.entity}:${row.id}`;
      if (targets.has(key)) continue;
      if (!row.eligible) {
        skipped.push({ entity: row.entity, id: row.id, reason: "not_test" });
        continue;
      }
      targets.set(key, row);
      queue.push(row);
    }
  }

  const finalTargets = Array.from(targets.values());
  if (finalTargets.length > MAX_ARCHIVE_RECORDS) {
    return {
      ok: false,
      targets: finalTargets,
      invalid: [],
      skipped,
      tooMany: true,
    };
  }

  return {
    ok: true,
    targets: finalTargets,
    invalid: [],
    skipped,
  };
}

export function selectionCount(selection: ArchiveSelection): number {
  return selectionEntries(selection).length;
}

export function isArchiveEntity(value: unknown): value is ArchiveEntity {
  return typeof value === "string" && (ARCHIVE_ENTITIES as string[]).includes(value);
}
