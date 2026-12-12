// ============================================================================
// account-projection-tests — the "My Accounts" data model.
//
// Run: deno run -A supabase/functions/_test/account-projection-tests.ts
//
// Proves the customer dashboard projection never renders a payment attempt as
// an account, collapses duplicate attempts, merges entitlement rows, excludes
// explicit test/archive records, and keeps payment/activation/account separate.
// ============================================================================

import {
  buildLifecycle,
  projectCustomerAccounts,
  summarizeAccounts,
  type BuildAccountsInput,
} from "../_shared/accounts/projection.ts";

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

function project(overrides: Partial<BuildAccountsInput>) {
  return projectCustomerAccounts({
    payments: [],
    planActivations: [],
    accountLinks: [],
    services: [],
    integrations: { enabled: true, integrations: [] },
    ...overrides,
  });
}

console.log("\n[1] A payment attempt is not an account");
check("a pending payment becomes a pending purchase", project({
  payments: [{ id: "p1", plan_id: "professional", plan_name: "Professional", amount_cents: 35000, currency: "USD", status: "pending_manual", created_at: "2026-01-01T00:00:00Z" }],
}).accounts.length === 1);
check("the pending purchase is flagged", project({
  payments: [{ id: "p1", plan_id: "professional", plan_name: "Professional", amount_cents: 35000, currency: "USD", status: "pending_manual", created_at: "2026-01-01T00:00:00Z" }],
}).accounts[0].pendingPurchase === true);
check("a failed payment is not an account", project({
  payments: [{ id: "p1", plan_name: "Professional", amount_cents: 35000, currency: "USD", status: "failed", created_at: "2026-01-01T00:00:00Z" }],
}).accounts.length === 0);
check("a refunded payment is not an account", project({
  payments: [{ id: "p1", plan_name: "Professional", amount_cents: 35000, currency: "USD", status: "refunded", created_at: "2026-01-01T00:00:00Z" }],
}).accounts.length === 0);
check("payment history keeps failed/refunded attempts", project({
  payments: [
    { id: "p1", status: "failed", created_at: "2026-01-01T00:00:00Z" },
    { id: "p2", status: "refunded", created_at: "2026-01-02T00:00:00Z" },
  ],
}).payments.length === 2);

console.log("\n[2] Duplicate attempts collapse");
const dup = project({
  payments: Array.from({ length: 13 }, (_, i) => ({
    id: `d${i}`, plan_id: "professional", plan_name: "Professional", amount_cents: 35000,
    currency: "USD", status: "pending_manual", created_at: `2026-02-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
  })),
});
check("13 duplicate attempts render one account", dup.accounts.length === 1);
check("the newest attempt is shown", dup.accounts[0].paymentId === "d12");
check("all attempts stay in history", dup.payments.length === 13);
check("a duplicate attempt for an owned plan adds no card", project({
  payments: [
    { id: "a", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-01T00:00:00Z" },
    { id: "b", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "pending_manual", created_at: "2026-01-02T00:00:00Z" },
  ],
  planActivations: [{ id: "pa", payment_id: "a", account_id: "BRX-OWN00001", plan_name: "Starter", status: "active", created_at: "2026-01-01T00:00:00Z" }],
}).accounts.length === 1);

console.log("\n[3] One real account renders once");
const merged = project({
  payments: [{ id: "m", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [{ id: "pa", payment_id: "m", account_id: "BRX-MERGE01", plan_name: "Starter", status: "active", created_at: "2026-01-01T00:00:00Z" }],
  accountLinks: [{ id: "l", payment_id: "m", status: "approved", created_at: "2026-01-01T00:00:00Z" }],
  services: [{ id: "s", account_id: "BRX-MERGE01", plan_name: "Starter", activated: true, source_payment_id: "m", created_at: "2026-01-01T00:00:00Z" }],
});
check("payment + activation + link + service merge", merged.accounts.length === 1);
check("the merged account keeps every server id", merged.accounts[0].planActivationId === "pa" && merged.accounts[0].accountLinkId === "l" && merged.accounts[0].serviceId === "s");
check("the amount falls back to the payment", merged.accounts[0].amountCents === 35000);
check("duplicate entitlement rows render once", project({
  payments: [{ id: "m", status: "confirmed", created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [
    { id: "pa1", payment_id: "m", account_id: "BRX-DUPE001", status: "active", created_at: "2026-01-01T00:00:00Z" },
    { id: "pa2", payment_id: "m", account_id: "BRX-DUPE001", status: "active", created_at: "2026-01-01T00:00:00Z" },
  ],
}).accounts.length === 1);
check("two real purchases render two accounts", project({
  payments: [
    { id: "a", status: "confirmed", created_at: "2026-01-01T00:00:00Z" },
    { id: "b", status: "confirmed", created_at: "2026-01-02T00:00:00Z" },
  ],
  planActivations: [
    { id: "pa", payment_id: "a", account_id: "BRX-AAA11111", status: "active", created_at: "2026-01-01T00:00:00Z" },
    { id: "pb", payment_id: "b", account_id: "BRX-BBB22222", status: "active", created_at: "2026-01-02T00:00:00Z" },
  ],
}).accounts.length === 2);

console.log("\n[4] Explicit test/archive records are excluded");
check("test-marked payment excluded", project({
  payments: [{ id: "t", status: "pending_manual", metadata: { is_test: true }, created_at: "2026-01-01T00:00:00Z" }],
}).accounts.length === 0);
check("test-marked activation excluded", project({
  payments: [{ id: "t", status: "confirmed", created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [{ id: "pa", payment_id: "t", account_id: "BRX-TEST0001", status: "active", source: "test", created_at: "2026-01-01T00:00:00Z" }],
}).accounts.length === 0);
check("test-marked service excluded", project({
  services: [{ id: "s", account_id: "BRX-TEST0002", activated: true, is_test: true, created_at: "2026-01-01T00:00:00Z" }],
}).accounts.length === 0);
check("archived payment excluded", project({
  payments: [{ id: "t", status: "pending_manual", archived_at: "2026-01-02T00:00:00Z", created_at: "2026-01-01T00:00:00Z" }],
}).accounts.length === 0);
check("archived service excluded", project({
  services: [{ id: "s", account_id: "BRX-ARCH0001", activated: true, archived_at: "2026-01-02T00:00:00Z", created_at: "2026-01-01T00:00:00Z" }],
}).accounts.length === 0);
check("test rows are excluded from payment history too", project({
  payments: [{ id: "t", status: "pending_manual", metadata: { is_test: true }, created_at: "2026-01-01T00:00:00Z" }],
}).payments.length === 0);

console.log("\n[5] Payment, activation and account stay separate");
const confirmedPending = project({
  payments: [{ id: "p", status: "confirmed", amount_cents: 35000, currency: "USD", created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [{ id: "pa", payment_id: "p", account_id: "BRX-PEND0001", status: "activation_pending", created_at: "2026-01-01T00:00:00Z" }],
}).accounts[0];
check("payment confirmed", confirmedPending.paymentStatus === "confirmed");
check("activation pending", confirmedPending.activationStatus === "pending");
check("account not active", confirmedPending.accountStatus !== "active");
check("next action awaits activation", confirmedPending.nextAction === "await_activation");
check("lifecycle has one current step", confirmedPending.lifecycle.filter((s) => s.state === "current").length === 1);
check("lifecycle never completes activation", buildLifecycle(confirmedPending).find((s) => s.id === "account_activated")?.state !== "complete");
const active = project({
  payments: [{ id: "p", status: "confirmed", created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [{ id: "pa", payment_id: "p", account_id: "BRX-ACT00001", status: "active", created_at: "2026-01-01T00:00:00Z" }],
}).accounts[0];
check("an active activation renders account active", active.accountStatus === "active" && active.activationStatus === "activated");
const suspended = project({
  payments: [{ id: "p", status: "confirmed", created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [{ id: "pa", payment_id: "p", account_id: "BRX-SUS00001", status: "suspended", created_at: "2026-01-01T00:00:00Z" }],
}).accounts[0];
check("a suspended activation renders account suspended", suspended.accountStatus === "suspended");

console.log("\n[6] Summary uses real records only");
const summary = summarizeAccounts(project({
  payments: [
    { id: "a", status: "confirmed", amount_cents: 35000, currency: "USD", created_at: "2026-01-01T00:00:00Z" },
    { id: "b", status: "pending_manual", amount_cents: 35000, currency: "USD", created_at: "2026-01-02T00:00:00Z" },
  ],
  planActivations: [{ id: "pa", payment_id: "a", account_id: "BRX-SUM00001", status: "active", created_at: "2026-01-01T00:00:00Z" }],
}).accounts);
check("summary total counts accounts, not payments", summary.total === 2);
check("summary active counts active accounts", summary.active === 1);
check("summary paid counts confirmed amounts only", summary.totalPaidCents === 35000);

console.log(`\naccount projection tests: ${passed} passed, ${failed} failed`);
if (failed > 0) Deno.exit(1);
