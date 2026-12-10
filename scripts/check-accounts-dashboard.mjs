#!/usr/bin/env node
/**
 * Accounts dashboard contract gate.
 *
 * Pins the "My Accounts" redesign:
 *  1. The profile header is rendered above the dashboard content.
 *  2. My Accounts is the primary section and has its own navigation entry.
 *  3. Payment, activation, account and integration are separate dimensions.
 *  4. A confirmed payment is never rendered as an active account.
 *  5. Execution is fail-closed; integrations are read-only.
 *  6. Customers only read their own rows (RLS + explicit user scope).
 *  7. No operator surface, URL id, localStorage or duplicated record.
 *  8. All 11 locales carry the accountsPage namespace.
 *
 * Read-only. No network, no DB, no secrets.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import {
  EXECUTION_DISABLED,
  buildCustomerAccounts,
  executionIsAvailable,
  resolveIntegrationStatus,
  summarizeAccounts,
} from "../src/lib/accounts.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const read = (p) => readFileSync(resolve(root, p), "utf8");

let failures = 0;
function check(name, condition, detail = "") {
  if (condition) console.log(`  PASS  ${name}`);
  else {
    failures++;
    console.error(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const dashboard = read("src/pages/Dashboard.tsx");
const hook = read("src/hooks/useCustomerAccounts.ts");
const resolver = read("src/lib/accounts.ts");
const i18n = read("src/i18n.ts");
const app = read("src/App.tsx");

console.log("\n[1] Profile header is above the dashboard content");
const profileIdx = dashboard.indexOf("<ProfileHeader");
const mainIdx = dashboard.indexOf("<main");
check("Dashboard imports ProfileHeader", dashboard.includes('from "@/components/dashboard/ProfileHeader"') || dashboard.includes("from '@/components/dashboard/ProfileHeader'"));
check("ProfileHeader is rendered", profileIdx > -1);
check("ProfileHeader appears before <main>", profileIdx > -1 && mainIdx > -1 && profileIdx < mainIdx);
check("profile header has edit/logout/security actions", dashboard.includes("onEdit=") && dashboard.includes("onLogout=") && dashboard.includes("onSecurity="));
check("profile header never renders a password or secret", !/password|api[_-]?key|secret|private[_-]?key/i.test(
  read("src/components/dashboard/ProfileHeader.tsx"),
));

console.log("\n[2] My Accounts is the primary section");
check("MyAccountsSection exists", dashboard.includes("MyAccountsSection"));
check("My Accounts nav entry exists", /id: 'accounts'/.test(dashboard));
check("My Accounts view exists", /activeView === 'accounts'/.test(dashboard));
check("My Accounts section is labelled", read("src/components/dashboard/MyAccountsSection.tsx").includes("my-accounts-title"));
check("empty state links to the official pricing page", read("src/components/dashboard/MyAccountsSection.tsx").includes('to="/pricing"'));
check("server error is distinct from the empty state", read("src/components/dashboard/MyAccountsSection.tsx").includes("!loading && error && accounts.length === 0") && read("src/components/dashboard/MyAccountsSection.tsx").includes("!loading && !error && accounts.length === 0"));
check("payment activity has its own server error state", read("src/components/dashboard/PaymentActivitySection.tsx").includes("!loading && error && payments.length === 0"));
check("overview renders My Accounts", /activeView === 'services'[\s\S]{0,4000}<MyAccountsSection/.test(dashboard));
check("overview summary precedes My Accounts", dashboard.indexOf("<OverviewSummary") < dashboard.indexOf("<MyAccountsSection"));
check("Tradovate card lives in the Integrations view", /activeView === 'integrations' && \([\s\S]{0,240}?<TradovateConnectCard \/>/.test(dashboard));
check("Tradovate card is not the overview hero", dashboard.indexOf("<TradovateConnectCard />") > dashboard.indexOf("activeView === 'accounts'"));

console.log("\n[3] Payment, activation and account statuses stay separate");
const confirmedPending = buildCustomerAccounts({
  payments: [{
    id: "p1", plan_id: "starter", plan_name: "Starter", amount_cents: 35000,
    currency: "USD", method: "crypto", status: "confirmed",
    created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  }],
  planActivations: [{
    id: "pa1", payment_id: "p1", account_id: "BRX-ABC12345",
    plan_name: "Starter", amount_cents: 35000, status: "activation_pending",
    created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  }],
  accountLinks: [],
  services: [],
  integrations: { enabled: true, integrations: [] },
}).accounts[0];
check("payment status is confirmed", confirmedPending.paymentStatus === "confirmed");
check("activation status is pending", confirmedPending.activationStatus === "pending");
check("account status is NOT active", confirmedPending.accountStatus !== "active");
check("next action is await_activation", confirmedPending.nextAction === "await_activation");
check("lifecycle marks payment confirmed complete", confirmedPending.lifecycle.find((s) => s.id === "payment_confirmed")?.state === "complete");
check("lifecycle does NOT mark account activated complete", confirmedPending.lifecycle.find((s) => s.id === "account_activated")?.state !== "complete");
check("confirmed-pending lifecycle has one current step", confirmedPending.lifecycle.filter((s) => s.state === "current").length === 1);

const active = buildCustomerAccounts({
  payments: [{ id: "p2", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-02T00:00:00Z" }],
  planActivations: [{ id: "pa2", payment_id: "p2", account_id: "BRX-DEF67890", plan_name: "Starter", status: "active", activated_at: "2026-01-03T00:00:00Z", created_at: "2026-01-02T00:00:00Z" }],
  accountLinks: [], services: [], integrations: { enabled: true, integrations: [] },
}).accounts[0];
check("activated plan renders account active", active.accountStatus === "active");
check("activated plan renders activation activated", active.activationStatus === "activated");
check("active lifecycle step is complete", active.lifecycle.find((s) => s.id === "account_activated")?.state === "complete");

const manual = buildCustomerAccounts({
  payments: [{ id: "p3", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "pending_manual", method: "wise", created_at: "2026-01-04T00:00:00Z" }],
  planActivations: [], accountLinks: [], services: [], integrations: { enabled: true, integrations: [] },
}).accounts[0];
check("manual review maps to manual_review", manual.paymentStatus === "manual_review");
check("manual review is not confirmed", manual.paymentStatus !== "confirmed");
check("manual review next action is await_manual_review", manual.nextAction === "await_manual_review");
check("manual review account is pending", manual.accountStatus === "pending");
check("manual review does not mark payment confirmed", manual.lifecycle.find((s) => s.id === "payment_confirmed")?.state === "upcoming");
check("manual review marks payment reviewed current", manual.lifecycle.find((s) => s.id === "payment_reviewed")?.state === "current");
check("manual review lifecycle has one current step", manual.lifecycle.filter((s) => s.state === "current").length === 1);
check("integration is not complete before account activation", confirmedPending.lifecycle.find((s) => s.id === "integration_connected")?.state !== "complete");
const activeConnected = buildCustomerAccounts({
  payments: [{ id: "p2c", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-02T00:00:00Z" }],
  planActivations: [{ id: "pa2c", payment_id: "p2c", account_id: "BRX-DEF67890", plan_name: "Starter", status: "active", created_at: "2026-01-02T00:00:00Z" }],
  accountLinks: [], services: [], integrations: { enabled: true, integrations: [{ id: "i1", status: "connected" }] },
}).accounts[0];
check("integration completes for an activated connected account", activeConnected.accountStatus === "active" && activeConnected.lifecycle.find((s) => s.id === "integration_connected")?.state === "complete");

console.log("\n[4] Multiple accounts, dedupe and safe references");
const multi = buildCustomerAccounts({
  payments: [
    { id: "p4", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-05T00:00:00Z" },
    { id: "p5", plan_name: "Growth", amount_cents: 90000, currency: "USD", status: "pending", created_at: "2026-01-06T00:00:00Z" },
  ],
  planActivations: [
    { id: "pa4", payment_id: "p4", account_id: "BRX-AAA11111", plan_name: "Starter", status: "active", created_at: "2026-01-05T00:00:00Z" },
    { id: "pa5", payment_id: "p5", account_id: "BRX-BBB22222", plan_name: "Growth", status: "activation_pending", created_at: "2026-01-06T00:00:00Z" },
  ],
  accountLinks: [{ id: "l4", payment_id: "p4", status: "approved", created_at: "2026-01-05T00:00:00Z" }],
  services: [{ id: "s4", account_id: "BRX-AAA11111", plan_name: "Starter", activated: true, created_at: "2026-01-05T00:00:00Z" }],
  integrations: { enabled: true, integrations: [{ id: "i1", status: "connected" }] },
});
check("two payments render two accounts", multi.accounts.length === 2);
check("one account per payment (no duplicate service row)", multi.accounts.filter((a) => a.paymentId === "p4").length === 1);
check("one payment history row per payment", multi.payments.length === 2);
check("account id comes from the server row", multi.accounts.some((a) => a.accountId === "BRX-AAA11111"));
check("integration is read-only when connected", multi.accounts[0].integrationStatus === "read_only");
check("safe payment reference is not a secret", multi.payments.every((p) => !/password|secret|token/i.test(p.reference)));
const summary = summarizeAccounts(multi.accounts);
check("summary total matches records", summary.total === 2);
check("summary active matches records", summary.active === 1);
check("summary counts only confirmed payments as paid", summary.totalPaidCents === 35000);

console.log("\n[5] Integration and execution are fail-closed");
check("no integration -> not_connected", resolveIntegrationStatus({ enabled: true, integrations: [] }) === "not_connected");
check("feature off -> unavailable", resolveIntegrationStatus({ enabled: false, integrations: [] }) === "unavailable");
check("read error -> unavailable", resolveIntegrationStatus({ enabled: true, error: true, integrations: [] }) === "unavailable");
check("connected -> read_only", resolveIntegrationStatus({ enabled: true, integrations: [{ id: "i", status: "connected" }] }) === "read_only");
check("pending -> pending", resolveIntegrationStatus({ enabled: true, integrations: [{ id: "i", status: "pending" }] }) === "pending");
check("revoked -> disconnected", resolveIntegrationStatus({ enabled: true, integrations: [{ id: "i", status: "revoked" }] }) === "disconnected");
check("error status -> error", resolveIntegrationStatus({ enabled: true, integrations: [{ id: "i", status: "error" }] }) === "error");
check("execution defaults disabled", executionIsAvailable(EXECUTION_DISABLED) === false);
check("execution requires enabled AND implemented", executionIsAvailable({ enabled: true, implemented: false }) === false && executionIsAvailable({ enabled: false, implemented: true }) === false && executionIsAvailable({ enabled: true, implemented: true }) === true);

console.log("\n[6] Security and ownership");
check("hook reads pending_payments", hook.includes('from("pending_payments")'));
check("hook reads plan_activations", hook.includes('from("plan_activations")'));
check("hook reads account_activations", hook.includes('from("account_activations")'));
check("hook reads services", hook.includes('from("services")'));
check("every read is scoped to the signed-in user", (hook.match(/\.eq\("user_id", user\.id\)/g) || []).length >= 4);
check("hook never selects an operator note", !/["']operator_note["']/.test(hook));
check("hook excludes provider hashes and operator reasons", !/tx_hash|verified_tx_hash|suspended_reason|disconnected_reason/.test(hook));
check("a partial read failure preserves the previous rows", /previous\.payments/.test(hook) && /previous\.planActivations/.test(hook) && /previous\.accountLinks/.test(hook) && /previous\.services/.test(hook));
check("hook never reads a body/query user id", !/searchParams|location\.search|localStorage|sessionStorage/.test(hook));
check("resolver has no network, storage or DOM access", !/fetch\(|localStorage|sessionStorage|document\.|window\./.test(resolver));
check("dashboard never links to an operator route", !/\/operator\//.test(dashboard));
check("customers cannot review payments from the dashboard", !/approve_payment|reject_payment|activation-review/.test(dashboard));
check("no second account table or migration was added", !/CREATE TABLE.*account/i.test(resolver));

console.log("\n[7] Navigation, mobile and accessibility contract");
for (const id of ["services", "accounts", "payments", "integrations", "support", "myprofile"]) {
  check(`nav has ${id}`, dashboard.includes(`id: '${id}'`));
}
check("active nav item exposes aria-current", dashboard.includes("aria-current="));
check("buttons keep focus-visible rings", dashboard.includes("focus-visible:ring"));
check("account cards expose an accessible title", read("src/components/dashboard/AccountCard.tsx").includes("aria-labelledby"));
check("lifecycle timeline is a list", read("src/components/dashboard/AccountLifecycleTimeline.tsx").includes("<ol"));
check("details panel uses a dialog title", read("src/components/dashboard/AccountDetailsPanel.tsx").includes("DialogTitle"));
check("account fields use dl/dt/dd semantics", read("src/components/dashboard/AccountCard.tsx").includes("<dl") && read("src/components/dashboard/AccountCard.tsx").includes("<dt") && read("src/components/dashboard/AccountCard.tsx").includes("<dd"));
check("integrations show execution disabled", read("src/components/dashboard/IntegrationsSection.tsx").includes("onboarding.executionDisabled"));
check("details panel exposes no operator note", !/operator_note|audit_log|raw error/i.test(read("src/components/dashboard/AccountDetailsPanel.tsx")));
check("dashboard keeps the support chatbot mounted", dashboard.includes("<SupportChatbot />"));
check("dashboard route is unchanged", /<Route path="\/dashboard"[\s\S]{0,80}<Dashboard \/>/.test(app));
check("mobile layout uses single-column fallbacks", /grid-cols-1/.test(read("src/components/dashboard/MyAccountsSection.tsx")) && /sm:grid-cols-2/.test(read("src/components/dashboard/AccountLifecycleTimeline.tsx")));

console.log("\n[8] All 11 locales carry the accountsPage namespace");
const occurrences = (i18n.match(/accountsPage:/g) || []).length;
check("accountsPage exists in all 11 locales", occurrences === 11, `found ${occurrences}`);
check("accountsPage has the My Accounts nav label", i18n.includes('"accounts": "My Accounts"'));
check("accountsPage has the lifecycle title", i18n.includes('"title": "Account lifecycle"'));
check("accountsPage has the manual-review state", i18n.includes('"paymentManualTitle"'));
check("accountsPage has the read-only integration note", i18n.includes('"readOnlyNote"'));

console.log(
  failures === 0
    ? "\naccounts dashboard contract check passed"
    : `\naccounts dashboard contract check FAILED (${failures})`,
);
process.exit(failures === 0 ? 0 : 1);
