#!/usr/bin/env node
// ============================================================================
// Phase 1 server-logic tests (no Deno, no mocks).
//
// Node 24 can import the real TypeScript module directly. These tests exercise
// the ACTUAL server functions that gate the provider relationship, trading
// modes and live execution. They are part of `npm run test:phase1`.
//
// Run: node scripts/phase1-logic-tests.mjs
// ============================================================================

import {
  PHASE1_FLAG_NAMES,
  PHASE1_ALLOWED_TRADING_MODES,
  TRADING_MODES,
  evaluateLiveExecution,
  financialActionStatus,
  isFinancialActionEnabled,
  phase1FlagEnabled,
  phase1Flags,
  phase1PublicConfig,
  resolveTradingModes,
} from "../supabase/functions/_shared/phase1.ts";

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

const LUCID_FLAGS = [
  "LUCID_RELATIONSHIP_CONFIRMED",
  "LUCID_API_APPROVED",
  "LUCID_AUTOMATION_APPROVED",
  "LUCID_COPY_TRADING_APPROVED",
  "LUCID_LIVE_TRADING_APPROVED",
];

section("[1] Fail-closed flags and defaults");
for (const flag of [...LUCID_FLAGS, "LIVE_TRADING_APPROVED"]) {
  check(`${flag} is declared`, PHASE1_FLAG_NAMES.includes(flag));
}
check("undefined is off", phase1FlagEnabled(undefined) === false);
check("empty string is off", phase1FlagEnabled("") === false);
check("'TRUE' is off", phase1FlagEnabled("TRUE") === false);
check("'1' is off", phase1FlagEnabled("1") === false);
check("'true' is on", phase1FlagEnabled("true") === true);
const defaults = phase1Flags({});
check("every flag defaults off", Object.values(defaults).every((v) => v === false));
const defaultActions = financialActionStatus({});
check("no financial action is enabled by default", Object.values(defaultActions).every((v) => v === false));
check("live_trading action is off by default", isFinancialActionEnabled("live_trading", {}) === false);

section("[2] Six trading modes; only 1–4 are Phase 1 modes");
check("six modes are declared", TRADING_MODES.length === 6);
check(
  "Phase 1 allow-list is exactly modes 1–4",
  PHASE1_ALLOWED_TRADING_MODES.join(",") === "disabled,demo,read_only,signals_only",
);
const modesDefault = resolveTradingModes({});
check("default available modes are 1–4", modesDefault.availableModes.join(",") === "disabled,demo,read_only,signals_only");
check("default effective mode is signals_only", modesDefault.effectiveMode === "signals_only");
check("default live is disabled", modesDefault.liveDisabled === true);
check("default automation is off", modesDefault.authorizedAutomation === false);
check("default copy trading is off", modesDefault.copyTrading === false);
check("default relationship is unconfirmed", modesDefault.relationshipConfirmed === false);

section("[3] Authorized automation needs relationship + API + automation");
const relOnly = resolveTradingModes({ LUCID_RELATIONSHIP_CONFIRMED: "true" });
check("relationship alone does not enable automation", relOnly.authorizedAutomation === false);
const relApi = resolveTradingModes({ LUCID_RELATIONSHIP_CONFIRMED: "true", LUCID_API_APPROVED: "true" });
check("relationship + API still does not enable automation", relApi.authorizedAutomation === false);
const auto = resolveTradingModes({
  LUCID_RELATIONSHIP_CONFIRMED: "true",
  LUCID_API_APPROVED: "true",
  LUCID_AUTOMATION_APPROVED: "true",
});
check("relationship + API + automation enables mode 5", auto.authorizedAutomation === true);
check("mode 5 is added to the available list", auto.availableModes.includes("authorized_automation"));
check("mode 6 is still disabled", auto.liveExecution === false);
const copy = resolveTradingModes({
  LUCID_RELATIONSHIP_CONFIRMED: "true",
  LUCID_API_APPROVED: "true",
  LUCID_COPY_TRADING_APPROVED: "true",
});
check("copy trading needs relationship + API + copy flag", copy.copyTrading === true);

section("[4] Live execution is rejected unless every gate is open");
const liveEnv = {
  LUCID_RELATIONSHIP_CONFIRMED: "true",
  LUCID_API_APPROVED: "true",
  LUCID_AUTOMATION_APPROVED: "true",
  LUCID_LIVE_TRADING_APPROVED: "true",
  LIVE_TRADING_APPROVED: "true",
  EXECUTION_CAPABILITY_ENABLED: "true",
};
const allConditions = {
  userAuthorizationAccepted: true,
  riskControlsPresent: true,
  accountEligible: true,
  integrationAvailable: true,
};
const defaultDecision = evaluateLiveExecution({}, {});
check("default live execution is rejected", defaultDecision.allowed === false);
for (const reason of [
  "lucid_live_trading_not_approved",
  "live_trading_not_approved",
  "provider_relationship_not_confirmed",
  "provider_api_not_approved",
  "automation_not_approved",
  "execution_capability_disabled",
  "user_authorization_not_accepted",
  "risk_controls_missing",
  "account_not_eligible",
  "integration_not_available",
]) {
  check(`default rejection names ${reason}`, !defaultDecision.allowed && defaultDecision.reasons.includes(reason));
}
check(
  "flags alone (no runtime conditions) are rejected",
  evaluateLiveExecution({}, liveEnv).allowed === false,
);
for (const condition of Object.keys(allConditions)) {
  const partial = { ...allConditions, [condition]: false };
  const decision = evaluateLiveExecution(partial, liveEnv);
  check(`missing ${condition} is rejected`, decision.allowed === false);
}
check(
  "all flags + all runtime conditions are allowed",
  evaluateLiveExecution(allConditions, liveEnv).allowed === true,
);
const oneFlagMissing = { ...liveEnv, LUCID_LIVE_TRADING_APPROVED: "TRUE" };
check(
  "a non-exact approval string keeps live disabled",
  evaluateLiveExecution(allConditions, oneFlagMissing).allowed === false,
);
const execMissing = { ...liveEnv, EXECUTION_CAPABILITY_ENABLED: "false" };
check(
  "execution kill switch keeps live disabled",
  evaluateLiveExecution(allConditions, execMissing).allowed === false,
);

section("[5] A requested live mode is clamped to signals_only by default");
const requestedLive = resolveTradingModes({ TRADING_MODE: "live_execution" });
check("requested live -> effective signals_only", requestedLive.effectiveMode === "signals_only");
check("requested live keeps live disabled", requestedLive.liveDisabled === true);
const requestedAuto = resolveTradingModes({ TRADING_MODE: "authorized_automation" });
check("requested automation without approval -> signals_only", requestedAuto.effectiveMode === "signals_only");

section("[6] Public config is value-free and fail-closed");
const cfg = phase1PublicConfig({});
check("provider is Lucid", cfg.provider === "Lucid");
check("lucid relationship is false", cfg.lucid.relationshipConfirmed === false);
check("lucid api is false", cfg.lucid.apiApproved === false);
check("lucid automation is false", cfg.lucid.automationApproved === false);
check("lucid copy trading is false", cfg.lucid.copyTradingApproved === false);
check("lucid live trading is false", cfg.lucid.liveTradingApproved === false);
check("trading modes expose 1–4 only", cfg.tradingModes.availableModes.join(",") === "disabled,demo,read_only,signals_only");
check("execution is hard-disabled", cfg.execution.enabled === false && cfg.execution.implemented === false);
check("tradovate is demo by default", cfg.tradovate.mode === "demo");
check("tradovate live is disabled", cfg.tradovate.liveDisabled === true);
check("config contains no address/IBAN/token", !/iban|wallet|private_key|access_token/i.test(JSON.stringify(cfg)));
const cfgLive = phase1PublicConfig(liveEnv);
check("public config never enables execution even with flags", cfgLive.execution.enabled === false && cfgLive.execution.implemented === false);

console.log("");
if (failed > 0) {
  console.log(`Phase 1 server-logic tests FAILED (${failed} failure(s), ${passed} passed)`);
  process.exit(1);
}
console.log(`Phase 1 server-logic tests passed (${passed} checks)`);
