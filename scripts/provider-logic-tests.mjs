#!/usr/bin/env node
// ============================================================================
// Provider onboarding server-logic tests (no Deno, no mocks).
//
// Node 24 imports the real TypeScript registry directly. These tests pin the
// Phase 1 provider boundary: explicitly supported providers only, Lucid
// planned/pending approval by default, Tradovate demo/read-only, no live
// execution, six strict consents and read-only permissions.
//
// Run: node scripts/provider-logic-tests.mjs
// ============================================================================

import {
  CONSENT_KEYS,
  CONSENT_VERSION,
  EXTERNAL_PROVIDER_NOTICE,
  PHASE1_PROVIDER_MODES,
  PROVIDER_COMPATIBILITY_STATES,
  buildConsentRecord,
  canConnect,
  consentsAccepted,
  defaultConnectionMethod,
  isProviderId,
  permissionsForMode,
  providerPublicConfig,
  resolveProvider,
  resolveProviders,
  validateConsents,
} from "../supabase/functions/_shared/providers/registry.ts";

let passed = 0;
let failed = 0;
function check(name, ok, detail = "") {
  if (ok) {
    passed++;
    console.log(`  PASS  ${name}`);
  } else {
    failed++;
    console.error(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
function section(title) {
  console.log(`\n${title}`);
}

const EMPTY = {};

section("[1] Fail-closed defaults: only explicitly supported providers");
const defaults = resolveProviders(EMPTY);
check("three provider records exist", defaults.length === 3);
const lucid = resolveProvider("lucid", EMPTY);
const tradovate = resolveProvider("tradovate", EMPTY);
const other = resolveProvider("other", EMPTY);
check("Lucid defaults to planned", lucid.state === "planned");
check("Lucid cannot connect by default", canConnect(lucid) === false);
check("Lucid affiliate link is not approved by default", lucid.affiliateLinkApproved === false);
check("Tradovate defaults to demo only", tradovate.state === "demo_only");
check("Tradovate can connect only in demo", canConnect(tradovate) === true && tradovate.connection === "demo");
check("Other providers are not supported", other.state === "not_supported");
check("Other providers cannot connect", canConnect(other) === false);
check("Braxel never provides the account", defaults.every((p) => p.braxelProvidesAccount === false));
check("live execution is disabled everywhere", defaults.every((p) => p.liveExecution === "disabled"));

section("[2] Every compatibility state exists");
for (const state of [
  "supported",
  "planned",
  "not_supported",
  "integration_unavailable",
  "demo_only",
  "read_only",
  "signals_only",
  "live_execution_disabled",
]) {
  check(`state ${state} is declared`, PROVIDER_COMPATIBILITY_STATES.includes(state));
}
check("exactly eight compatibility states", PROVIDER_COMPATIBILITY_STATES.length === 8);

section("[3] Lucid never claims an unapproved integration");
const relationshipOnly = resolveProvider("lucid", { LUCID_RELATIONSHIP_CONFIRMED: "true" });
check("relationship without API is still planned", relationshipOnly.state === "planned");
check("relationship alone does not offer a connection", canConnect(relationshipOnly) === false);
const apiApproved = resolveProvider("lucid", {
  LUCID_RELATIONSHIP_CONFIRMED: "true",
  LUCID_API_APPROVED: "true",
});
check("confirmed relationship + API is read-only", apiApproved.state === "read_only");
check("read-only Lucid can connect", canConnect(apiApproved) === true);
check("read-only Lucid grants no order permission", !apiApproved.availableModes.includes("authorized_automation"));
check("Lucid with API approved marks the affiliate link approved", apiApproved.affiliateLinkApproved === true);
check("no affiliate URL is ever returned", !("affiliateUrl" in apiApproved));

section("[4] Tradovate is demo or read-only, never live");
const disabled = resolveProvider("tradovate", { TRADOVATE_ENABLED: "false" });
check("disabled Tradovate is integration unavailable", disabled.state === "integration_unavailable");
check("disabled Tradovate cannot connect", canConnect(disabled) === false);
const readOnly = resolveProvider("tradovate", { TRADOVATE_MODE: "read_only" });
check("read-only Tradovate is read-only", readOnly.state === "read_only");
check("read-only Tradovate cannot place orders", !readOnly.availableModes.includes("live_execution"));
check("Tradovate live is never a mode", !tradovate.availableModes.includes("live_execution"));
check("Phase 1 provider modes are exactly four", PHASE1_PROVIDER_MODES.join(",") === "disabled,demo,read_only,signals_only");

section("[5] Permissions never include order placement or withdrawals");
for (const mode of PHASE1_PROVIDER_MODES) {
  const permissions = permissionsForMode(mode);
  check(`mode ${mode} grants no order permission`, !permissions.some((p) => /order|trade|withdraw|transfer|payout/i.test(p)));
}
check("disabled mode grants nothing", permissionsForMode("disabled").length === 0);
check("signals-only mode grants signals only", permissionsForMode("signals_only").join(",") === "signals");
check("read-only mode grants read permissions", permissionsForMode("read_only").includes("read_account"));

section("[6] Connection methods are explicit");
check("planned Lucid has no method", defaultConnectionMethod(lucid) === "none");
check("Tradovate uses demo credentials", defaultConnectionMethod(tradovate) === "demo_credentials");
check("approved Lucid uses an official method", ["official_oauth", "official_api"].includes(defaultConnectionMethod(apiApproved)));

section("[7] Six strict consents");
check("six consent keys", CONSENT_KEYS.length === 6);
for (const key of ["terms", "privacy", "risk_disclosure", "provider_terms", "connection_authorization", "trading_risk"]) {
  check(`consent key ${key} exists`, CONSENT_KEYS.includes(key));
}
const allTrue = Object.fromEntries(CONSENT_KEYS.map((k) => [k, true]));
check("all true passes", validateConsents(allTrue) === true);
check("a missing consent fails", validateConsents({ ...allTrue, trading_risk: undefined }) === false);
check("a string true fails", validateConsents({ ...allTrue, terms: "true" }) === false);
check("a false consent fails", validateConsents({ ...allTrue, privacy: false }) === false);
check("null fails", validateConsents(null) === false);
const record = buildConsentRecord("2026-12-20T00:00:00.000Z");
check("stored record has every key", CONSENT_KEYS.every((k) => record[k].accepted === true));
check("stored record carries the version", CONSENT_KEYS.every((k) => record[k].version === CONSENT_VERSION));
check("stored record is accepted", consentsAccepted(record) === true);
check("partial stored record is not accepted", consentsAccepted({ terms: { accepted: true } }) === false);

section("[8] Public config is value-free");
const publicConfig = providerPublicConfig(EMPTY);
check("public config never enables execution", publicConfig.execution.enabled === false && publicConfig.execution.implemented === false);
check("public config carries the exact notice", publicConfig.notice === EXTERNAL_PROVIDER_NOTICE);
check("notice states the provider maintains the account", publicConfig.notice.includes("The external provider maintains the customer account."));
check("notice states no custody", publicConfig.notice.includes("Braxel Markets does not custody customer funds."));
check("notice states substantial risk", publicConfig.notice.includes("Trading involves substantial risk of loss."));
check("notice lists availability conditions", publicConfig.notice.includes("provider approval, technical availability, account eligibility, jurisdiction and risk controls"));
check("public config has no wallet/IBAN/token", !/wallet|iban|access_token|secret/i.test(JSON.stringify(publicConfig)));
check("public config exposes the eight states", publicConfig.states.length === 8);
check("mode states include live execution disabled", publicConfig.modes.some((m) => m.id === "live_execution_disabled" && m.available === false));

section("[9] Provider ids are validated");
check("lucid is a provider id", isProviderId("lucid") === true);
check("tradovate is a provider id", isProviderId("tradovate") === true);
check("an arbitrary broker is not a provider id", isProviderId("interactive-brokers") === false);
check("a null provider id is rejected", isProviderId(null) === false);

console.log("");
if (failed > 0) {
  console.error(`Provider logic tests FAILED (${failed} failure(s))`);
  process.exit(1);
}
console.log(`Provider logic tests passed (${passed} checks)`);
