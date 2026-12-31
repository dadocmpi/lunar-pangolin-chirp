#!/usr/bin/env node
// ============================================================================
// Phase 1 provider-onboarding contract check.
//
// Pins the launch boundary: explicitly supported providers only, no "any
// broker" claim, Lucid planned/pending approval by default, Tradovate demo or
// read-only, eight compatibility states, six strict consents, plan
// preservation, an honest dashboard and no live execution.
//
// Run with `npm run check:providers`.
// ============================================================================

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
let failures = 0;
function check(name, ok, detail = "") {
  if (ok) console.log(`  PASS  ${name}`);
  else {
    failures++;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
function read(path) {
  return readFileSync(join(root, path), "utf8");
}
function section(title) {
  console.log(`\n${title}`);
}

// ---------------------------------------------------------------------------
section("[1] Server registry is the single provider boundary");
const registry = read("supabase/functions/_shared/providers/registry.ts");
check("registry exists", registry.length > 0);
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
  check(`compatibility state ${state} is declared`, registry.includes(`"${state}"`));
}
check("exactly four Phase 1 modes", /PHASE1_PROVIDER_MODES[\s\S]*"disabled"[\s\S]*"demo"[\s\S]*"read_only"[\s\S]*"signals_only"[\s\S]*\]/.test(registry));
check("no authorized automation or live execution mode", !/"authorized_automation"\s*\]/.test(registry) && !/"live_execution"\s*\]/.test(registry));
check("Lucid is planned by default", /state: "planned"/.test(registry));
check("a flag is on only for the exact string true", /value === "true"/.test(registry));
check("Tradovate is demo only by default", /state: "demo_only"/.test(registry));
check("Tradovate can be read-only", /state: "read_only"/.test(registry));
check("Tradovate disabled is integration unavailable", /state: "integration_unavailable"/.test(registry));
check("unlisted providers are not supported", /state: "not_supported"/.test(registry));
check("Braxel never provides the account", /braxelProvidesAccount: false/.test(registry));
check("live execution is always disabled", /liveExecution: "disabled"/.test(registry));
check("no affiliate URL is returned", !/affiliateUrl|affiliate_link\s*:/.test(registry));
const permissionsBlock = registry.slice(registry.indexOf("PROVIDER_PERMISSIONS"), registry.indexOf("permissionsForMode"));
check("permissions never include order placement", !/place_order|modify_order|cancel_order|withdraw/.test(permissionsBlock));
check("six consents are declared", /CONSENT_KEYS = \[[\s\S]*terms[\s\S]*privacy[\s\S]*risk_disclosure[\s\S]*provider_terms[\s\S]*connection_authorization[\s\S]*trading_risk[\s\S]*\] as const/.test(registry));
check("consents require a strict boolean", /=== true/.test(registry));
const notice = "The external provider maintains the customer account. Braxel Markets does not custody customer funds. Trading involves substantial risk of loss. Availability depends on provider approval, technical availability, account eligibility, jurisdiction and risk controls.";
check("the exact provider notice is present", registry.includes(notice));
check("public config never enables execution", /execution: \{ enabled: false, implemented: false \}/.test(registry));

// ---------------------------------------------------------------------------
section("[2] Public provider-config is value-free");
const configFn = read("supabase/functions/provider-config/index.ts");
check("provider-config exists", configFn.length > 0);
check("provider-config is GET-only", /req\.method !== "GET"/.test(configFn));
check("provider-config returns the public config", /providerPublicConfig\(/.test(configFn));
check("provider-config never reads the service-role key", !/SERVICE_ROLE_KEY/.test(configFn));
check("provider-config returns no address/IBAN/token", !/iban|wallet|private_key|access_token/i.test(configFn));
const toml = read("supabase/config.toml");
check("provider-config is public", /\[functions\.provider-config\][\s\S]{0,80}verify_jwt = false/.test(toml));
check("provider-onboarding requires a JWT", /\[functions\.provider-onboarding\][\s\S]{0,80}verify_jwt = true/.test(toml));

// ---------------------------------------------------------------------------
section("[3] provider-onboarding is server-authoritative");
const fn = read("supabase/functions/provider-onboarding/index.ts");
check("function exists", fn.length > 0);
check("caller comes from requireUser", /requireUser\(req\)/.test(fn));
check("body is bounded", /readJsonBody/.test(fn));
check("endpoint is rate limited", /createRateLimiter/.test(fn));
check("every query is scoped to the JWT user", (fn.match(/\.eq\("user_id", userId\)/g) ?? []).length >= 3);
check("provider ids are validated server-side", /isProviderId\(/.test(fn));
check("unsupported providers are rejected", /provider_not_supported/.test(fn));
check("consents are validated server-side", /validateConsents\(/.test(fn));
check("connect requires accepted consents", /consentsAccepted\(current\.consents\)/.test(fn));
check("connect requires an approved method", /canConnect\(provider\)/.test(fn));
check("connect never claims an unimplemented Lucid API", /integration_not_implemented/.test(fn));
check("Tradovate connect requires a real integration row", /from\("integrations"\)[\s\S]*eq\("status", "connected"\)/.test(fn));
check("missing integration returns connection_required", /connection_required/.test(fn));
check("disconnect revokes permissions", /granted_permissions: \[\]/.test(fn));
check("disconnect is audited", /provider_disconnected/.test(fn));
check("plan ids are validated", /PLAN_IDS/.test(fn) && /invalid_plan/.test(fn));
check("live execution is reported disabled", /execution: \{ enabled: false, implemented: false \}/.test(fn));
check("no credential/password column is written", !/password\s*:|credential\s*:|token\s*:/.test(fn));
check("no order/withdrawal endpoint exists", !/place_order|withdraw|transfer/i.test(fn));

// ---------------------------------------------------------------------------
section("[4] Migration is owner-scoped and additive");
const migrationPath = "supabase/migrations/20261221000000_provider_onboarding.sql";
check("migration exists", existsSync(join(root, migrationPath)));
const migration = read(migrationPath);
check("provider_onboarding table exists", /create table if not exists public\.provider_onboarding/.test(migration));
check("one row per user", /unique \(user_id\)/.test(migration));
check("RLS is enabled", /alter table public\.provider_onboarding enable row level security/.test(migration));
check("owner select policy exists", /provider_onboarding_owner_select[\s\S]*user_id = auth\.uid\(\)/.test(migration));
check("clients cannot write", /revoke insert, update, delete on public\.provider_onboarding from anon, authenticated/.test(migration));
check("audit table exists", /create table if not exists public\.provider_onboarding_events/.test(migration));
check("audit is append-only for clients", /revoke insert, update, delete on public\.provider_onboarding_events from anon, authenticated/.test(migration));
check("no credential column exists", !/^\s*(password|credential|token|wallet|iban)\s+/m.test(migration));

// ---------------------------------------------------------------------------
section("[5] Client mirror agrees with the server");
const client = read("src/lib/providers.ts");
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
  check(`client declares state ${state}`, client.includes(`"${state}"`));
}
check("client declares the exact notice", client.includes(notice));
check("client fail-closed default marks Lucid planned", /failClosedProvider\(\s*"lucid"[\s\S]*"planned"/.test(client));
check("client fail-closed default marks Tradovate unavailable", /failClosedProvider\(\s*"tradovate"[\s\S]*"integration_unavailable"/.test(client));
check("client never enables execution", /execution: \{ enabled: false, implemented: false \}/.test(client));
check("client reads only the public endpoint", /functionsUrl\("provider-config"\)/.test(client));
check("client onboarding calls the authenticated endpoint", /functionsUrl\("provider-onboarding"\)/.test(client));
check("client sends the session token", /Authorization: `Bearer \$\{session\.access_token\}`/.test(client));

// ---------------------------------------------------------------------------
section("[6] Compatibility screen and onboarding flow exist");
const app = read("src/App.tsx");
check("route /providers exists", app.includes('path="/providers"'));
check("route /onboarding exists", app.includes('path="/onboarding"'));
check("compatibility page exists", existsSync(join(root, "src/pages/ProviderCompatibility.tsx")));
check("onboarding page exists", existsSync(join(root, "src/pages/ProviderOnboarding.tsx")));
const compat = read("src/pages/ProviderCompatibility.tsx");
check("compatibility page renders every state", /(legend|states)\.map/.test(compat) && /data-compat-state/.test(compat));
check("compatibility page renders providers", /config\.providers\.map/.test(compat));
check("compatibility page shows the notice", /externalProviderNotice/.test(compat));
check("content does not claim every broker", /does not claim support for every broker/.test(read("src/content/phase1.ts")));
check("compatibility page links to onboarding", /\/onboarding\?provider=/.test(compat));
const onboarding = read("src/pages/ProviderOnboarding.tsx");
check("onboarding requires a session", /getSessionBounded\(|supabase\.auth\.getSession\(\)/.test(onboarding) && /\/login\?from=/.test(onboarding));
check("onboarding selects a provider", /selectProvider\(/.test(onboarding));
check("onboarding connects through the server", /await connect\(\)/.test(onboarding));
check("onboarding accepts six consents", /CONSENT_KEYS\.map/.test(onboarding) && /acceptConsents\(consents\)/.test(onboarding));
check("onboarding preserves the plan to checkout", /\/checkout\?plan=\$\{selectedPlan\}/.test(onboarding));
check("onboarding preserves the plan to the access request", /\/contact\?topic=early-access&plan=\$\{selectedPlan\}/.test(onboarding));
check("onboarding explains the payment-disabled state", /Paid checkout is disabled/.test(onboarding));
check("onboarding states the subscription is not an investment", /not an investment, deposit, managed capital/.test(onboarding));
check("onboarding offers a refund/cancellation path", /\/terms/.test(onboarding) && /\/contact\?topic=support/.test(onboarding));
check("onboarding has no password field", !/type="password"/.test(onboarding));
check("onboarding disables live execution", /Live execution is disabled/.test(onboarding));
check("onboarding shows connection-unavailable honestly", /Connection unavailable/.test(onboarding));

// ---------------------------------------------------------------------------
section("[7] Dashboard panel is honest and revocable");
const panel = read("src/components/dashboard/ProviderPanel.tsx");
check("dashboard panel exists", panel.length > 0);
check("panel shows the provider", /providerOnboarding\.provider/.test(panel));
check("panel shows connection status", /providerOnboarding\.status/.test(panel));
check("panel shows the mode", /providerOnboarding\.modeLabel/.test(panel));
check("panel shows granted permissions", /providerOnboarding\.permissions/.test(panel));
check("panel shows the last synchronization", /providerOnboarding\.lastSync/.test(panel));
check("panel shows subscription status", /providerOnboarding\.subscription/.test(panel));
check("panel lists available features", /providerOnboarding\.availableFeatures/.test(panel));
check("panel lists disabled features", /providerOnboarding\.disabledFeaturesTitle/.test(panel));
check("panel offers disconnect/revoke", /providerOnboarding\.disconnect/.test(panel));
check("panel shows the exact notice", /externalProviderNotice/.test(panel));
check("panel shows no fake balance/P&L/trade data", !/balanceUsd|profitUsd|pnl|openTrades/i.test(panel));
check("panel never enables live execution", /liveDisabled/.test(panel));
const dashboard = read("src/pages/Dashboard.tsx");
check("dashboard maps /dashboard/provider", dashboard.includes("'/dashboard/provider'"));
check("dashboard renders the provider panel", dashboard.includes("<ProviderPanel"));
check("dashboard nav exposes provider", dashboard.includes("id: 'provider'"));
check("dashboard never links to an operator route", !/\/operator\//.test(dashboard));

// ---------------------------------------------------------------------------
section("[8] No unsupported provider or live-execution claims");
const content = read("src/content/phase1.ts");
check("content states we do not claim every broker", content.includes("Braxel does not claim support for every broker."));
check("content states Braxel is not Lucid", content.includes("Braxel is not Lucid and does not provide the external account."));
check("content does not claim a live Lucid integration", !/Lucid integration is live/i.test(content) || content.includes("No Lucid integration is live unless"));
const publicSurfaces = [
  content,
  read("src/pages/ProviderCompatibility.tsx"),
  read("src/pages/ProviderOnboarding.tsx"),
  read("src/pages/Index.tsx"),
  read("src/pages/Pricing.tsx"),
].join("\n");
for (const phrase of [
  "any broker",
  "all brokers",
  "every broker is supported",
  "Lucid partnership is live",
  "guaranteed approval",
  "live trading available",
]) {
  check(`public copy avoids "${phrase}"`, !new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(publicSurfaces));
}

// ---------------------------------------------------------------------------
section("[9] Homepage, navigation and metadata expose the flow");
const index = read("src/pages/Index.tsx");
check("homepage links the compatibility screen", /to="\/providers"/.test(index));
const navbar = read("src/components/Navbar.tsx");
check("navbar links /providers", navbar.includes("path: '/providers'"));
const footer = read("src/components/Footer.tsx");
check("footer links /providers", footer.includes('to="/providers"'));
const meta = read("src/hooks/useDocumentMeta.ts");
check("meta key providers exists", meta.includes("'providers'"));
check("meta key onboarding exists", meta.includes("'onboarding'"));

// ---------------------------------------------------------------------------
section("[10] 11 locales carry the providerOnboarding namespace");
const i18n = read("src/i18n.ts");
const namespaceCount = (i18n.match(/providerOnboarding: \{/g) ?? []).length;
check("providerOnboarding exists in all 11 locales", namespaceCount === 11, `found ${namespaceCount}`);
// Per-locale key lookup. The old assertion counted the English string, which
// breaks as soon as a locale is actually translated.
const LOCALES = ["en", "pt", "it", "es", "fr", "de", "ru", "zh", "ja", "ar", "he"];
const localeBody = (name) => {
  const start = i18n.indexOf(`const ${name}Translation = {`);
  if (start === -1) return "";
  const next = LOCALES.map((n) => i18n.indexOf(`const ${n}Translation = {`, start + 1)).filter((i) => i > start).sort((a, b) => a - b)[0];
  return i18n.slice(start, next ?? i18n.length);
};
const localeHasKey = (ns, key) =>
  LOCALES.every((name) => {
    const block = localeBody(name);
    const m = block.match(new RegExp(`\\n  ${ns}: \\{([\\s\\S]*?)\\n  \\},`));
    return !!m && new RegExp(`\\n    ${key}: "`).test(m[1]);
  });

check("nav.providers exists in every locale", (i18n.match(/providers: "PROVIDERS",/g) ?? []).length >= 11);
check("footer.providers exists in every locale", localeHasKey("footer", "providers"));
for (const key of ["navLabel", "title", "permissions", "lastSync", "disconnect", "liveDisabled"]) {
  check(`providerOnboarding.${key} is localized`, (i18n.match(new RegExp(`"?${key}"?:`, "g")) ?? []).length >= 11);
}

// ---------------------------------------------------------------------------
section("[11] Scripts and docs");
const pkg = JSON.parse(read("package.json"));
check("package.json exposes check:providers", pkg.scripts["check:providers"] === "node scripts/check-provider-onboarding.mjs");
check("package.json exposes test:providers", pkg.scripts["test:providers"] === "node scripts/provider-logic-tests.mjs");
check("logic test script exists", existsSync(join(root, "scripts/provider-logic-tests.mjs")));
check("env example keeps the provider flags off", /LUCID_RELATIONSHIP_CONFIRMED=false/.test(read(".env.example")));

console.log("");
if (failures > 0) {
  console.log(`Provider onboarding contract check FAILED (${failures} failure(s))`);
  process.exit(1);
}
console.log("Provider onboarding contract check passed");
