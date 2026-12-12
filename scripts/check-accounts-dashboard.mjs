#!/usr/bin/env node
/**
 * Accounts dashboard contract gate.
 *
 * Pins the "My Accounts" product contract:
 *   1. Profile header sits above the dashboard content.
 *   2. My Accounts is the primary surface.
 *   3. Payment, activation, account and integration stay separate dimensions.
 *   4. A confirmed payment is never rendered as an active account.
 *   5. The account projection never turns a payment attempt into an account.
 *   6. Duplicate attempts collapse; test/archived rows are excluded.
 *   7. Server-authoritative projection endpoint + safe client fallback.
 *   8. Execution is fail-closed; integrations are read-only.
 *   9. Clean empty / one-account / multi-account states.
 *  10. Test-account archive stays operator-only and audited.
 *  11. All 11 locales carry the new keys.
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
const projection = read("supabase/functions/_shared/accounts/projection.ts");
const serverFn = read("supabase/functions/customer-accounts/index.ts");
const i18n = read("src/i18n.ts");
const app = read("src/App.tsx");
const myAccounts = read("src/components/dashboard/MyAccountsSection.tsx");
const accountCard = read("src/components/dashboard/AccountCard.tsx");
const profileHeader = read("src/components/dashboard/ProfileHeader.tsx");
const details = read("src/components/dashboard/AccountDetailsPage.tsx");

console.log("\n[1] Profile header is above the dashboard content");
const profileIdx = dashboard.indexOf("<ProfileHeader");
const mainIdx = dashboard.indexOf("<main");
check("Dashboard imports ProfileHeader", dashboard.includes('from "@/components/dashboard/ProfileHeader"') || dashboard.includes("from '@/components/dashboard/ProfileHeader'"));
check("ProfileHeader is rendered", profileIdx > -1);
check("ProfileHeader appears before <main>", profileIdx > -1 && mainIdx > -1 && profileIdx < mainIdx);
check("profile header has profile/security/support/logout actions", dashboard.includes("onProfile=") && dashboard.includes("onSecurity=") && dashboard.includes("onSupport=") && dashboard.includes("onLogout="));
check("profile header is compact and uses an avatar menu", profileHeader.includes("data-profile-header") && profileHeader.includes("DropdownMenu"));
check("profile header never renders a password or secret", !/password|api[_-]?key|secret|private[_-]?key/i.test(profileHeader));

console.log("\n[2] My Accounts is the primary surface");
check("MyAccountsSection exists", dashboard.includes("MyAccountsSection"));
check("My Accounts nav entry exists", /id: 'accounts'/.test(dashboard));
check("My Accounts view exists", /activeView === 'accounts'/.test(dashboard));
check("My Accounts section is labelled", myAccounts.includes("my-accounts-title"));
check("empty state links to the official pricing page", myAccounts.includes('to="/pricing"'));
check("server error is distinct from the empty state", myAccounts.includes("!loading && error && accounts.length === 0") && myAccounts.includes("!loading && !error && accounts.length === 0"));
check("default dashboard renders My Accounts first", /activeView === 'accounts'[\s\S]{0,4000}<MyAccountsSection/.test(dashboard));
const accountsViewStart = dashboard.indexOf("activeView === 'accounts'");
const accountDetailsStart = dashboard.indexOf("activeView === 'accountDetails'");
const accountsViewBlock = dashboard.slice(accountsViewStart, accountDetailsStart);
check("payment activity is not the primary dashboard section", accountsViewStart > -1 && accountDetailsStart > accountsViewStart && !accountsViewBlock.includes("<PaymentActivitySection"));
check("the accounts home renders no integration panel", !accountsViewBlock.includes("<IntegrationsSection"));
check("the accounts home renders no support panel", !accountsViewBlock.includes("<SupportSection"));
check("the accounts home renders no first-run integration gate", !accountsViewBlock.includes("<TradovateWelcome"));
check("no oversized overview summary", !dashboard.includes("OverviewSummary"));
check("summary sits inside My Accounts", myAccounts.includes("summarizeAccounts") && myAccounts.includes("accountsPage.overview.total"));
check("summary is hidden when there are no accounts", myAccounts.includes("{hasAccounts && ("));
check("no KYC banner on the default dashboard", !dashboard.includes("KycReminderBanner"));
const integrationsViewStart = dashboard.indexOf("activeView === 'integrations'");
const supportViewStart = dashboard.indexOf("activeView === 'support'");
const integrationsViewBlock = dashboard.slice(integrationsViewStart, supportViewStart);
check("Tradovate connect card lives in the Integrations domain", integrationsViewBlock.includes("<TradovateConnectCard />"));
check("the first-run welcome lives in the Integrations domain", integrationsViewBlock.includes("<TradovateWelcome"));

console.log("\n[3] Payment, activation and account statuses stay separate");
const confirmedPending = buildCustomerAccounts({
  payments: [{ id: "p1", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", method: "crypto", status: "confirmed", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" }],
  planActivations: [{ id: "pa1", payment_id: "p1", account_id: "BRX-ABC12345", plan_name: "Starter", amount_cents: 35000, status: "activation_pending", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" }],
  accountLinks: [], services: [], integrations: { enabled: true, integrations: [] },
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
check("manual review is a pending purchase, not an entitlement", manual.pendingPurchase === true);

const suspended = buildCustomerAccounts({
  payments: [{ id: "p3s", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-04T00:00:00Z" }],
  planActivations: [{ id: "pa3s", payment_id: "p3s", account_id: "BRX-SUS00001", plan_name: "Starter", status: "suspended", created_at: "2026-01-04T00:00:00Z" }],
  accountLinks: [], services: [], integrations: { enabled: true, integrations: [] },
}).accounts[0];
check("suspended plan renders account suspended", suspended.accountStatus === "suspended" && suspended.activationStatus === "suspended");
check("suspended account asks for support", suspended.nextAction === "contact_support");
check("integration is not complete before account activation", confirmedPending.lifecycle.find((s) => s.id === "integration_connected")?.state !== "complete");
const activeConnected = buildCustomerAccounts({
  payments: [{ id: "p2c", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-02T00:00:00Z" }],
  planActivations: [{ id: "pa2c", payment_id: "p2c", account_id: "BRX-DEF67890", plan_name: "Starter", status: "active", created_at: "2026-01-02T00:00:00Z" }],
  accountLinks: [], services: [], integrations: { enabled: true, integrations: [{ id: "i1", status: "connected" }] },
}).accounts[0];
check("integration completes for an activated connected account", activeConnected.accountStatus === "active" && activeConnected.lifecycle.find((s) => s.id === "integration_connected")?.state === "complete");

console.log("\n[4] Account projection: one card per real account, payments are history");
const duplicatePending = buildCustomerAccounts({
  payments: Array.from({ length: 13 }, (_, i) => ({
    id: `dup-${i}`, plan_id: "professional", plan_name: "Professional", amount_cents: 35000,
    currency: "USD", method: "crypto", status: "pending_manual",
    created_at: `2026-02-${String(i + 1).padStart(2, "0")}T00:00:00Z`,
  })),
  planActivations: [], accountLinks: [], services: [], integrations: { enabled: true, integrations: [] },
});
check("13 duplicate payment attempts render ONE pending account", duplicatePending.accounts.length === 1, `got ${duplicatePending.accounts.length}`);
check("the pending account is the newest attempt", duplicatePending.accounts[0]?.paymentId === "dup-12");
check("all payment attempts remain in history", duplicatePending.payments.length === 13);

const merged = buildCustomerAccounts({
  payments: [{ id: "m1", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [{ id: "mpa", payment_id: "m1", account_id: "BRX-MERGE01", plan_name: "Starter", status: "active", created_at: "2026-01-01T00:00:00Z" }],
  accountLinks: [{ id: "ml", payment_id: "m1", status: "approved", created_at: "2026-01-01T00:00:00Z" }],
  services: [{ id: "ms", account_id: "BRX-MERGE01", plan_name: "Starter", activated: true, source_payment_id: "m1", created_at: "2026-01-01T00:00:00Z" }],
  integrations: { enabled: true, integrations: [] },
});
check("payment + activation + link + service merge into ONE account", merged.accounts.length === 1, `got ${merged.accounts.length}`);
check("merged account keeps the server account id", merged.accounts[0]?.accountId === "BRX-MERGE01");
check("merged account keeps the activation, link and service ids", merged.accounts[0]?.planActivationId === "mpa" && merged.accounts[0]?.accountLinkId === "ml" && merged.accounts[0]?.serviceId === "ms");

const historyOnly = buildCustomerAccounts({
  payments: [
    { id: "h1", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-01T00:00:00Z" },
    { id: "h2", plan_name: "Growth", amount_cents: 90000, currency: "USD", status: "failed", created_at: "2026-01-02T00:00:00Z" },
    { id: "h3", plan_name: "Growth", amount_cents: 90000, currency: "USD", status: "refunded", created_at: "2026-01-03T00:00:00Z" },
  ],
  planActivations: [{ id: "hpa", payment_id: "h1", account_id: "BRX-HIST0001", plan_name: "Starter", status: "active", created_at: "2026-01-01T00:00:00Z" }],
  accountLinks: [], services: [], integrations: { enabled: true, integrations: [] },
});
check("failed/refunded payments are not account cards", historyOnly.accounts.length === 1);
check("payment history still lists every attempt", historyOnly.payments.length === 3);
check("a failed-only customer has no accounts", buildCustomerAccounts({
  payments: [{ id: "f1", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "failed", created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [], accountLinks: [], services: [], integrations: { enabled: true, integrations: [] },
}).accounts.length === 0);

const testOnly = buildCustomerAccounts({
  payments: [{ id: "t1", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "pending_manual", metadata: { is_test: true }, created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [{ id: "tpa", payment_id: "t1", account_id: "BRX-TEST0001", plan_name: "Starter", status: "active", source: "test", created_at: "2026-01-01T00:00:00Z" }],
  accountLinks: [], services: [{ id: "ts", account_id: "BRX-TEST0001", plan_name: "Starter", activated: true, is_test: true, created_at: "2026-01-01T00:00:00Z" }],
  integrations: { enabled: true, integrations: [] },
});
check("test-marked payments/activations/services are excluded", testOnly.accounts.length === 0 && testOnly.payments.length === 0);

const pendingOwned = buildCustomerAccounts({
  payments: [
    { id: "o1", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-01T00:00:00Z" },
    { id: "o2", plan_id: "starter", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "pending_manual", created_at: "2026-01-02T00:00:00Z" },
  ],
  planActivations: [{ id: "opa", payment_id: "o1", account_id: "BRX-OWN00001", plan_name: "Starter", status: "active", created_at: "2026-01-01T00:00:00Z" }],
  accountLinks: [], services: [], integrations: { enabled: true, integrations: [] },
});
check("a duplicate checkout for an owned plan adds no card", pendingOwned.accounts.length === 1);
check("the duplicate checkout stays in payment history", pendingOwned.payments.length === 2);

const duplicateEntitlement = buildCustomerAccounts({
  payments: [{ id: "de1", plan_name: "Starter", amount_cents: 35000, currency: "USD", status: "confirmed", created_at: "2026-01-01T00:00:00Z" }],
  planActivations: [
    { id: "dpa1", payment_id: "de1", account_id: "BRX-DUPE001", plan_name: "Starter", status: "active", created_at: "2026-01-01T00:00:00Z" },
    { id: "dpa2", payment_id: "de1", account_id: "BRX-DUPE001", plan_name: "Starter", status: "active", created_at: "2026-01-01T00:00:00Z" },
  ],
  accountLinks: [], services: [], integrations: { enabled: true, integrations: [] },
});
check("duplicate entitlement rows for one purchase render once", duplicateEntitlement.accounts.length === 1);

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
check("two real purchases render two accounts", multi.accounts.length === 2);
check("one account per purchase (no duplicate service row)", multi.accounts.filter((a) => a.paymentId === "p4").length === 1);
check("one payment history row per payment", multi.payments.length === 2);
check("account id comes from the server row", multi.accounts.some((a) => a.accountId === "BRX-AAA11111"));
check("integration is read-only when connected", multi.accounts[0].integrationStatus === "read_only");
check("safe payment reference is not a secret", multi.payments.every((p) => !/password|secret|token/i.test(p.reference)));
const summary = summarizeAccounts(multi.accounts);
check("summary total matches records", summary.total === 2);
check("summary active matches records", summary.active === 1);
check("summary counts only confirmed payments as paid", summary.totalPaidCents === 35000);
check("projection is pure (no network/storage/DOM)", !/fetch\(|localStorage|sessionStorage|document\.|window\.|Deno\./.test(projection));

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
check("server projection endpoint exists", serverFn.includes("projectCustomerAccounts"));
check("server endpoint derives the user from the JWT", serverFn.includes("requireUser(req)") && !serverFn.includes("body.user_id") && !serverFn.includes("searchParams.get(\"user_id\")"));
check("server endpoint scopes every read to the JWT user", (serverFn.match(/\.eq\("user_id", userId\)/g) || []).length >= 4);
check("server endpoint excludes archived rows", (serverFn.match(/\.is\("archived_at", null\)/g) || []).length >= 4);
check("server endpoint is read-only (no writes/deletes)", !/\.insert\(|\.update\(|\.delete\(/.test(serverFn));
check("server endpoint requires a JWT in config", read("supabase/config.toml").includes("[functions.customer-accounts]") && /\[functions\.customer-accounts\][\s\S]{0,80}verify_jwt = true/.test(read("supabase/config.toml")));
check("hook calls the server projection first", hook.includes('functions.invoke("customer-accounts"'));
check("hook fallback reads only the caller's own rows", (hook.match(/\.eq\("user_id", userId\)/g) || []).length >= 4);
check("hook fallback excludes archived rows", (hook.match(/\.is\("archived_at", null\)/g) || []).length >= 4);
check("hook never selects an operator note", !/["']operator_note["']/.test(hook));
check("hook excludes provider hashes and operator reasons", !/tx_hash|verified_tx_hash|suspended_reason|disconnected_reason/.test(hook));
check("hook never reads a body/query user id or browser storage", !/searchParams|location\.search|localStorage|sessionStorage/.test(hook));
check("resolver has no network, storage or DOM access", !/fetch\(|localStorage|sessionStorage|document\.|window\./.test(resolver));
check("dashboard never links to an operator route", !/\/operator\//.test(dashboard));
check("customers cannot review payments from the dashboard", !/approve_payment|reject_payment|activation-review/.test(dashboard));
check("no second account table or migration was added", !/CREATE TABLE.*account/i.test(projection));

console.log("\n[7] Navigation, mobile and accessibility contract");
for (const id of ["overview", "accounts", "payments", "integrations", "support"]) {
  check(`nav exposes ${id}`, dashboard.includes(`id: '${id}'`));
}
const overview = read("src/components/dashboard/OverviewSection.tsx");
check("Overview is a calm account summary, not a second account list", overview.includes("summarizeAccounts") && !overview.includes("AccountCard"));
check("Overview links to each domain instead of rendering domain data", overview.includes("DomainLink") && !overview.includes("PaymentActivitySection") && !overview.includes("IntegrationsSection") && !overview.includes("SupportSection"));
check("profile is reachable from the avatar menu", profileHeader.includes('t("accountsPage.nav.profile")'));
check("security is reachable from the avatar menu", profileHeader.includes('t("dashboard.tabSecurity")'));
check("language is reachable from the avatar menu", profileHeader.includes("supportedLanguages"));
check("active nav item exposes aria-current", dashboard.includes("aria-current="));
check("buttons keep focus-visible rings", dashboard.includes("focus-visible:ring"));
check("account cards expose an accessible title", accountCard.includes("aria-labelledby"));
check("multi-account cards are a horizontal snap row", myAccounts.includes("overflow-x-auto") && myAccounts.includes("snap-x") && myAccounts.includes("w-[300px]"));
check("a single account uses one wide featured card", myAccounts.includes("accounts.length === 1") && myAccounts.includes("featured"));
check("account card has one primary details action", accountCard.includes('t("accountsPage.section.viewAccount")') && !accountCard.includes("AccountLifecycleTimeline"));
check("account card offers a support action", accountCard.includes('t("accountsPage.details.support")'));
check("account card uses customer-facing labels", accountCard.includes("customerAccountLabelKey") && accountCard.includes("customerPaymentLabelKey") && accountCard.includes("customerIntegrationLabelKey"));
check("account card never renders raw internal statuses", !/pending_manual|activation_pending|status_enum|payment_table/.test(accountCard));
check("account card keeps payment, account and integration separate", accountCard.includes('t("accountsPage.card.payment")') && accountCard.includes('t("accountsPage.card.accountStatus")') && accountCard.includes('t("accountsPage.card.integration")'));
check("loading and error states are explicit", myAccounts.includes("showSkeleton") && myAccounts.includes("accountsPage.states.serverErrorTitle"));
check("profile header is rendered above the dashboard nav", profileIdx !== -1 && profileIdx < dashboard.indexOf("<nav"));
check("account lifecycle timeline is confined to the details view", details.includes("AccountLifecycleTimeline") && !myAccounts.includes("AccountLifecycleTimeline") && !accountCard.includes("AccountLifecycleTimeline"));
check("account details is a dedicated page", details.includes("account-details-title") && details.includes("AccountLifecycleTimeline") && details.includes("AccountStateNotice"));
check("integrations show execution disabled", read("src/components/dashboard/IntegrationsSection.tsx").includes("onboarding.executionDisabled"));
check("no fake notification bell is rendered", !dashboard.includes("accountsPage.notifications.title") && !dashboard.includes("Bell size"));
check("dashboard keeps the support chatbot mounted", dashboard.includes("<SupportChatbot />"));
check("dashboard route owns nested dashboard paths", /<Route path="\/dashboard\/\*"[\s\S]{0,80}<Dashboard \/>/.test(app));
check("mobile keeps a readable horizontal account card", /w-\[300px\]/.test(myAccounts) && /overflow-x-auto/.test(myAccounts));

console.log("\n[8] All 11 locales carry the accountsPage namespace");
const occurrences = (i18n.match(/accountsPage:/g) || []).length;
check("accountsPage exists in all 11 locales", occurrences === 11, `found ${occurrences}`);
check("accountsPage has the My Accounts nav label", i18n.includes('"accounts": "My Accounts"'));
check("accountsPage has the lifecycle title", i18n.includes('"title": "Account lifecycle"'));
check("accountsPage has the manual-review state", i18n.includes('"paymentManualTitle"'));
check("accountsPage has the read-only integration note", i18n.includes('"readOnlyNote"'));
check("card namespace exists in all 11 locales", (i18n.match(/^    card: \{/gm) || []).length === 11);
check("secondary namespace exists in all 11 locales", (i18n.match(/^    secondary: \{/gm) || []).length === 11);
check("English card labels are customer-facing", i18n.includes('"paymentUnderReview": "Payment under review"') && i18n.includes('"integrationNotConnected": "Integration not connected"'));
check("empty state copy matches the product spec", i18n.includes('"emptyBody": "Choose a plan to begin your Braxel onboarding."'));
check("page subtitle matches the product spec", i18n.includes('"subtitle": "Manage your Braxel account services and access."'));

console.log("\n[9] Test-account archive is safe, audited and invisible to customers");
const migration = read("supabase/migrations/20261210000000_test_account_archive.sql");
const archiveFn = read("supabase/functions/operator-archive/index.ts");
const archiveRules = read("supabase/functions/_shared/operator/archive.ts");
const paymentStatusFn = read("supabase/functions/payment-status/index.ts");
const accountLinkFn = read("supabase/functions/account-link/index.ts");
check("archive migration adds archived_at to every dashboard table", ["pending_payments", "plan_activations", "account_activations", "services"].every((table) => migration.includes(`public.${table}`) && migration.includes("archived_at")));
check("customer RLS excludes archived rows", (migration.match(/archived_at IS NULL/g) || []).length >= 4);
check("archive never deletes rows", !/DELETE\s+FROM/i.test(migration) && !/\.delete\(/.test(archiveFn));
check("archive function is operator-only", archiveFn.includes("requireOperator("));
check("archive function supports a preview/dry run", archiveFn.includes('action === "preview"'));
check("archive function requires explicit confirmation", archiveFn.includes("ARCHIVE_CONFIRMATION") && archiveFn.includes("confirmation_required"));
check("archive function requires a reason", archiveFn.includes("reason_required") && archiveFn.includes("archive_reason"));
check("archive function writes an audit event", archiveFn.includes('from("payment_audit_log")') && archiveFn.includes("test_account_archive"));
check("archive rules require server-written test evidence", archiveRules.includes("payment_test_flag") && archiveRules.includes("service_test_flag") && archiveRules.includes("linked_test_payment"));
check("archive rules cap a single request", archiveRules.includes("MAX_ARCHIVE_RECORDS"));
check("customer hook excludes archived rows", (hook.match(/\.is\("archived_at", null\)/g) || []).length >= 4);
check("payment-status excludes archived rows", paymentStatusFn.includes('.is("archived_at", null)'));
check("account-link excludes archived rows", accountLinkFn.includes('.is("archived_at", null)'));
check("operator archive route is registered", app.includes('path="/operator/archive"'));
check("customer dashboard never links to the operator archive", !/\/operator\//.test(dashboard));
check("open crypto/Wise checkout is reused instead of duplicated", read("supabase/functions/_shared/option_a/payments.ts").includes("status_enum\", [\"created\", \"pending\", \"processing\", \"pending_manual\"]"));
check("manual review submission redirects to the dashboard", read("src/pages/Checkout.tsx").includes('navigate("/dashboard", { replace: true })'));

console.log("\n[10] Projection is server-authoritative and shared");
check("projection module is the single implementation", projection.includes("export function projectCustomerAccounts"));
check("client facade re-exports the shared projection", resolver.includes('export * from "../../supabase/functions/_shared/accounts/projection.ts"'));
check("client facade keeps buildCustomerAccounts", resolver.includes("export function buildCustomerAccounts"));
check("server endpoint uses the shared projection", serverFn.includes("_shared/accounts/projection.ts"));
check("projection never trusts a browser user id", !/user_id|userId/.test(projection));
check("projection classifies test records only by explicit markers", projection.includes("paymentHasTestMarker") && projection.includes("serviceHasTestMarker") && projection.includes("planHasTestMarker"));

console.log("\n[11] Information architecture: one domain per route");
const activityStart = dashboard.indexOf("activeView === 'payments'");
const activityEnd = dashboard.indexOf("activeView === 'integrations'");
const activityBlock = dashboard.slice(activityStart, activityEnd);
check("Activity route renders payment history", activityBlock.includes("<PaymentActivitySection"));
check("Activity route renders the lifecycle card", activityBlock.includes("<PaymentLifecycleCard"));
check("Activity route is not an account list", !activityBlock.includes("<MyAccountsSection") && !activityBlock.includes("<AccountCard"));
const supportBlock = dashboard.slice(supportViewStart, supportViewStart + 600);
check("Support route renders the support content", supportBlock.includes("<SupportSection"));
check("Support is not on the accounts home", !accountsViewBlock.includes("<SupportSection"));
check("Integrations route renders the integrations content", integrationsViewBlock.includes("<IntegrationsSection"));
check("Integrations is not on the accounts home", !accountsViewBlock.includes("<IntegrationsSection"));
check("dashboard maps /dashboard/activity", dashboard.includes("'/dashboard/activity'"));
check("dashboard maps /dashboard/integrations", dashboard.includes("'/dashboard/integrations'"));
check("dashboard maps /dashboard/support", dashboard.includes("'/dashboard/support'"));
check("dashboard maps /dashboard/accounts", dashboard.includes("'/dashboard/accounts'"));
check("account cards open the dedicated details route", dashboard.includes("`/dashboard/accounts/${encodeURIComponent(account.accountId ?? account.key)}`"));
check("AccountDetailsPage exists and is used", dashboard.includes("AccountDetailsPage") && details.includes("export default AccountDetailsPage"));
check("withdrawals are not a primary navigation item", !dashboard.includes("id: 'withdraw'") && !dashboard.includes("label: t('dashboard.withdraw')"));
check("the withdrawals route stays reachable but unadvertised", dashboard.includes("withdraw: '/dashboard/withdrawals'"));
check("operator routes never appear in customer navigation", !/\/operator\//.test(dashboard));
check("activity nav label exists in all 11 locales", (i18n.match(/"activity":/g) || []).length >= 22);
check("overview domain links exist in all 11 locales", (i18n.match(/"domains":/g) || []).length === 11);
check("account details not-found copy exists in all 11 locales", (i18n.match(/"notFoundTitle":/g) || []).length === 11);
check("the bare /dashboard URL lands on accounts", dashboard.includes('<Navigate to="/dashboard/accounts" replace />'));

console.log(
  failures === 0
    ? "\naccounts dashboard contract check passed"
    : `\naccounts dashboard contract check FAILED (${failures})`,
);
process.exit(failures === 0 ? 0 : 1);
