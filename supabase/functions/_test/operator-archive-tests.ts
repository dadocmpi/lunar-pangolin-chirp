// ============================================================================
// operator-archive-tests — pure test-account archive rules.
//
// Run: deno run -A supabase/functions/_test/operator-archive-tests.ts
//
// Covers eligibility, linked-record expansion, archived visibility, caps and
// the no-delete / operator-only wiring of the Edge Function.
// ============================================================================

import {
  ARCHIVE_CONFIRMATION,
  MAX_ARCHIVE_RECORDS,
  buildArchiveCandidates,
  paymentIsTest,
  selectArchiveTargets,
  selectionCount,
  serviceIsTest,
  type AccountLinkArchiveRow,
  type ArchiveInput,
  type PaymentArchiveRow,
  type PlanActivationArchiveRow,
  type ServiceArchiveRow,
} from "../_shared/operator/archive.ts";

const ROOT = new URL("../../../", import.meta.url);
const read = (path: string) => Deno.readTextFileSync(new URL(path, ROOT));

let passed = 0;
let failed = 0;
function check(name: string, ok: boolean) {
  if (ok) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.error(`  FAIL  ${name}`);
  }
}

const payment = (
  id: string,
  overrides: Partial<PaymentArchiveRow> = {},
): PaymentArchiveRow => ({
  id,
  user_id: "11111111-1111-1111-1111-111111111111",
  plan_id: "starter",
  plan_name: "Starter",
  amount_cents: 35000,
  currency: "USD",
  method: "crypto",
  status: "pending_manual",
  status_enum: "pending_manual",
  metadata: { is_test: true },
  created_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

const plan = (
  id: string,
  paymentId: string | null,
  overrides: Partial<PlanActivationArchiveRow> = {},
): PlanActivationArchiveRow => ({
  id,
  user_id: "11111111-1111-1111-1111-111111111111",
  payment_id: paymentId,
  plan_key: "starter",
  plan_name: "Starter",
  account_id: "BRX-ABC12345",
  status: "activation_pending",
  source: "checkout",
  created_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

const link = (
  id: string,
  paymentId: string | null,
  overrides: Partial<AccountLinkArchiveRow> = {},
): AccountLinkArchiveRow => ({
  id,
  user_id: "11111111-1111-1111-1111-111111111111",
  payment_id: paymentId,
  firm: "tradeify",
  plan_name: "Starter",
  status: "pending",
  created_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

const service = (
  id: string,
  overrides: Partial<ServiceArchiveRow> = {},
): ServiceArchiveRow => ({
  id,
  user_id: "11111111-1111-1111-1111-111111111111",
  plan_id: "starter",
  plan_name: "Starter",
  account_id: "BRX-ABC12345",
  status: "active",
  activated: true,
  is_test: true,
  source_payment_id: "p1",
  created_at: "2026-01-01T00:00:00Z",
  ...overrides,
});

function input(overrides: Partial<ArchiveInput> = {}): ArchiveInput {
  return {
    payments: [payment("p1")],
    planActivations: [plan("pa1", "p1")],
    accountLinks: [link("l1", "p1")],
    services: [service("s1")],
    ...overrides,
  };
}

console.log("\n[1] Test evidence");
check("boolean is_test is test evidence", paymentIsTest(payment("p1")));
check("string is_test is test evidence", paymentIsTest(payment("p1", { metadata: { is_test: "true" } })));
check("missing is_test is not evidence", !paymentIsTest(payment("p1", { metadata: {} })));
check("services.is_test is test evidence", serviceIsTest(service("s1")));
check("services.is_test false is not evidence", !serviceIsTest(service("s1", { is_test: false })));

console.log("\n[2] Preview candidates");
const preview = buildArchiveCandidates(input());
check("test payment is eligible", preview.candidates.find((row) => row.entity === "pending_payments")?.eligible === true);
check("test service is eligible", preview.candidates.find((row) => row.entity === "services")?.eligible === true);
check("linked plan activation is eligible", preview.candidates.find((row) => row.entity === "plan_activations")?.eligible === true);
check("linked account link is eligible", preview.candidates.find((row) => row.entity === "account_activations")?.eligible === true);
check("eligible count is four", preview.eligibleCount === 4);

const realPreview = buildArchiveCandidates(input({
  payments: [payment("real", { metadata: { is_test: false } })],
  planActivations: [plan("real-pa", "real", { source: "checkout" })],
  accountLinks: [link("real-link", "real")],
  services: [service("real-service", { is_test: false, source_payment_id: "real" })],
}));
check("real payment is not eligible", realPreview.candidates.find((row) => row.entity === "pending_payments")?.eligible === false);
check("real service linked to a real payment is not eligible", realPreview.candidates.find((row) => row.entity === "services")?.eligible === false);
check("real activation is not eligible", realPreview.candidates.find((row) => row.entity === "plan_activations")?.eligible === false);
check("real account link is not eligible", realPreview.candidates.find((row) => row.entity === "account_activations")?.eligible === false);
check("real preview has no eligible records", realPreview.eligibleCount === 0);

const sourceTest = buildArchiveCandidates(input({
  payments: [],
  planActivations: [plan("pa-source", null, { source: "test" })],
  accountLinks: [],
  services: [],
}));
check("source=test activation is eligible without a payment", sourceTest.candidates[0]?.eligible === true);

console.log("\n[3] Archived visibility");
const archivedPreview = buildArchiveCandidates({
  payments: [payment("p1", { archived_at: "2026-02-01T00:00:00Z" })],
  planActivations: [],
  accountLinks: [],
  services: [],
}, { includeArchived: false });
check("archived rows are hidden by default", archivedPreview.candidates.length === 0);
const withArchived = buildArchiveCandidates({
  payments: [payment("p1", { archived_at: "2026-02-01T00:00:00Z" })],
  planActivations: [],
  accountLinks: [],
  services: [],
}, { includeArchived: true });
check("archived rows are visible to operators", withArchived.candidates.length === 1);
check("archived count is reported", withArchived.archivedCount === 1);

console.log("\n[4] Target expansion");
const expanded = selectArchiveTargets({ pending_payments: ["p1"] }, input());
check("selecting a payment expands to linked records", expanded.ok && expanded.targets.length === 4);
check("expansion includes the plan activation", expanded.targets.some((row) => row.entity === "plan_activations" && row.id === "pa1"));
check("expansion includes the account link", expanded.targets.some((row) => row.entity === "account_activations" && row.id === "l1"));
check("expansion includes the service", expanded.targets.some((row) => row.entity === "services" && row.id === "s1"));

const fromService = selectArchiveTargets({ services: ["s1"] }, input());
check("selecting a service expands to its payment", fromService.ok && fromService.targets.some((row) => row.entity === "pending_payments" && row.id === "p1"));

const refused = selectArchiveTargets({ pending_payments: ["real"] }, input({
  payments: [payment("real", { metadata: { is_test: false } })],
}));
check("non-test selection is refused", refused.ok === false);
check("non-test reason is reported", refused.invalid[0]?.reason === "not_test");
const missing = selectArchiveTargets({ pending_payments: ["missing"] }, input());
check("missing selection is refused", missing.ok === false && missing.invalid[0]?.reason === "not_found");
check("selection count counts all entities", selectionCount({ pending_payments: ["p1"], services: ["s1"] }) === 2);

console.log("\n[5] Caps and no-delete wiring");
const many = Array.from({ length: MAX_ARCHIVE_RECORDS + 1 }, (_, i) => payment(`p-${i}`));
const tooMany = selectArchiveTargets(
  { pending_payments: many.map((row) => row.id) },
  input({ payments: many, planActivations: [], accountLinks: [], services: [] }),
);
check("a request above the cap is refused", tooMany.ok === false && tooMany.tooMany === true);

const fn = read("supabase/functions/operator-archive/index.ts");
const migration = read("supabase/migrations/20261210000000_test_account_archive.sql");
check("confirmation phrase is exact", ARCHIVE_CONFIRMATION === "ARCHIVE_TEST_ACCOUNTS");
check("function requires operator", fn.includes("requireOperator("));
check("function never deletes", !/\.delete\(/.test(fn));
check("function writes archived_at", fn.includes("archived_at: now"));
check("function writes audit rows", fn.includes('from("payment_audit_log")'));
check("migration never deletes", !/DELETE\s+FROM/i.test(migration));
check("migration excludes archived rows from customer RLS", (migration.match(/archived_at IS NULL/g) || []).length >= 4);

console.log(`\noperator archive tests: ${passed} passed, ${failed} failed`);
if (failed > 0) Deno.exit(1);
