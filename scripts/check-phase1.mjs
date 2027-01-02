#!/usr/bin/env node
// Phase 1 contract check — non-custodial early-access launch.
//
// Pins the product boundary: access to software/tools/signals, no customer
// capital, no deposits, no withdrawals, no managed capital, no profit sharing,
// no live trading, Tradovate disabled/demo/read-only, server-side gates and
// honest public copy. Run with `npm run check:phase1`.

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
let failures = 0;
function check(name, ok, detail = "") {
  if (ok) {
    console.log(`  PASS  ${name}`);
  } else {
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
section("[1] Phase 1 server module is fail-closed");
const phase1 = read("supabase/functions/_shared/phase1.ts");
check("phase1 module exists", phase1.length > 0);
for (const flag of [
  "LEGAL_ENTITY_CONFIRMED",
  "REGULATORY_REVIEW_COMPLETED",
  "CUSTOMER_CAPITAL_APPROVED",
  "INVESTMENT_PROGRAM_ENABLED",
  "PROFIT_SHARING_ENABLED",
  "LIVE_TRADING_APPROVED",
  "WITHDRAWALS_ENABLED",
  "CUSTOMER_DEPOSITS_ENABLED",
  "MANAGED_CAPITAL_ENABLED",
  "LUCID_RELATIONSHIP_CONFIRMED",
  "LUCID_API_APPROVED",
  "LUCID_AUTOMATION_APPROVED",
  "LUCID_COPY_TRADING_APPROVED",
  "LUCID_LIVE_TRADING_APPROVED",
]) {
  check(`flag ${flag} is declared`, phase1.includes(flag));
}
check(
  "a capability is enabled only by the exact string true",
  /value === "true"/.test(phase1),
);
check(
  "paid access requires the owner approval flag",
  /paid_access_subscription:\s*\[[^\]]*PAID_ACCESS_SUBSCRIPTION_ENABLED/.test(phase1),
);
check(
  "live trading requires LIVE_TRADING_APPROVED",
  /live_trading:\s*\[[^\]]*LIVE_TRADING_APPROVED/.test(phase1),
);
check(
  "customer deposits require CUSTOMER_DEPOSITS_ENABLED",
  /customer_deposit:\s*\[[^\]]*CUSTOMER_DEPOSITS_ENABLED/.test(phase1),
);
check(
  "managed capital requires MANAGED_CAPITAL_ENABLED",
  /managed_capital:\s*\[[^\]]*MANAGED_CAPITAL_ENABLED/.test(phase1),
);
check(
  "Tradovate resolves to disabled/demo/read_only only",
  /export type TradovateMode = "disabled" \| "demo" \| "read_only"/.test(phase1),
);
check(
  "live is never a resolved Tradovate mode",
  !/mode:\s*"live"/.test(phase1) && !/return\s*\{\s*mode:\s*"live"/.test(phase1),
);
check(
  "execution is hard-disabled in the public config",
  /execution:\s*\{\s*enabled:\s*false;\s*implemented:\s*false\s*\}/.test(phase1),
);

// ---------------------------------------------------------------------------
section("[1b] Lucid provider relationship, six trading modes and live rejection");
check(
  "Lucid is the declared external provider",
  /export const PROVIDER_NAME = "Lucid"/.test(phase1),
);
check(
  "six trading modes are declared",
  /export const TRADING_MODES = \[[\s\S]*"disabled"[\s\S]*"demo"[\s\S]*"read_only"[\s\S]*"signals_only"[\s\S]*"authorized_automation"[\s\S]*"live_execution"[\s\S]*\] as const/.test(phase1),
);
check(
  "Phase 1 allow-list is exactly modes 1-4",
  /export const PHASE1_ALLOWED_TRADING_MODES[\s\S]*"disabled"[\s\S]*"demo"[\s\S]*"read_only"[\s\S]*"signals_only"[\s\S*\]]/.test(phase1),
);
check(
  "authorized automation requires relationship + API + automation",
  /const automationApproved = apiApproved && phase1FlagEnabled\(env\.LUCID_AUTOMATION_APPROVED\)/.test(phase1),
);
check(
  "copy trading requires relationship + API + copy flag",
  /const copyTradingApproved = apiApproved && phase1FlagEnabled\(env\.LUCID_COPY_TRADING_APPROVED\)/.test(phase1),
);
check(
  "live execution requires every provider approval and the execution switch",
  /const liveApproved = automationApproved &&[\s\S]*LUCID_LIVE_TRADING_APPROVED[\s\S]*LIVE_TRADING_APPROVED[\s\S]*EXECUTION_CAPABILITY_ENABLED === "true"/.test(phase1),
);
check("live execution is evaluated server-side", /export function evaluateLiveExecution/.test(phase1));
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
  check(`live rejection names ${reason}`, phase1.includes(reason));
}
check(
  "live_trading also requires the Lucid relationship and API flags",
  /live_trading:\s*\[[^\]]*LIVE_TRADING_APPROVED[^\]]*LUCID_LIVE_TRADING_APPROVED[^\]]*LUCID_RELATIONSHIP_CONFIRMED/.test(phase1),
);
check(
  "live is never a resolved trading mode without approval",
  /effectiveMode: TradingMode = availableModes\.includes\(requestedMode\)[\s\S]*\? requestedMode[\s\S]*: "signals_only"/.test(phase1),
);
const activationConfig = read("supabase/functions/_shared/activation/config.ts");
check(
  "the Lucid affiliate card is gated by the confirmed relationship",
  /LUCID_RELATIONSHIP_CONFIRMED === "true"[\s\S]{0,80}AFFILIATE_LUCID_URL/.test(activationConfig),
);

// ---------------------------------------------------------------------------
section("[2] Public capability report exposes booleans only");
const configFn = read("supabase/functions/phase1-config/index.ts");
check("phase1-config function exists", configFn.length > 0);
check("phase1-config is GET-only", /req\.method !== "GET"/.test(configFn));
check("phase1-config returns the public config", /phase1PublicConfig\(\)/.test(configFn));
check("phase1-config never reads the service-role key", !/SERVICE_ROLE_KEY/.test(configFn));
check("phase1-config returns no address/IBAN/token", !/iban|wallet|private_key|access_token/i.test(configFn));
check(
  "public config exposes the Lucid relationship as booleans",
  /lucid:\s*\{/.test(phase1) && /relationshipConfirmed: boolean/.test(phase1) && /liveTradingApproved: boolean/.test(phase1),
);
check(
  "public config exposes the trading modes",
  /tradingModes: TradingModeState/.test(phase1),
);
check(
  "public config never reports execution as enabled",
  /execution: \{ enabled: false; implemented: false \}/.test(phase1),
);
const toml = read("supabase/config.toml");
check(
  "phase1-config is public (verify_jwt = false)",
  /\[functions\.phase1-config\][\s\S]{0,80}verify_jwt = false/.test(toml),
);

// ---------------------------------------------------------------------------
section("[3] Every financial endpoint re-checks a server gate");
const gated = [
  ["stripe-checkout", "paid_access_subscription"],
  ["crypto-checkout", "paid_access_subscription"],
  ["wise-checkout", "paid_access_subscription"],
  ["manual-payment-submit", "paid_access_subscription"],
  ["activation-submit", "paid_access_subscription"],
  ["activation-review", "paid_access_subscription"],
  ["withdrawal-request", "capital_withdrawal"],
  ["crypto-auto-confirm", "paid_access_subscription"],
  ["stripe-reconcile", "paid_access_subscription"],
  ["stripe-webhook", "paid_access_subscription"],
];
for (const [fn, action] of gated) {
  const src = read(`supabase/functions/${fn}/index.ts`);
  check(
    `${fn} gates ${action}`,
    /isFinancialActionEnabled/.test(src) && src.includes(`"${action}"`),
  );
}
const testConfirm = read("supabase/functions/test-confirm-payment/index.ts");
check(
  "test-confirm-payment requires the paid-access gate",
  /paid_access_subscription/.test(testConfirm) && /phase1DisabledBody/.test(testConfirm),
);

// ---------------------------------------------------------------------------
section("[4] No customer-capital or live-trading product exists");
const allSource = [
  "src/pages/Dashboard.tsx",
  "src/pages/Pricing.tsx",
  "src/pages/Index.tsx",
  "src/pages/Checkout.tsx",
  "src/content/phase1.ts",
].map(read).join("\n");
check(
  "the dashboard has no withdrawal form",
  !/btnWithdraw|withdrawalAmountPlaceholder|walletIban/.test(read("src/pages/Dashboard.tsx")),
);
check(
  "the dashboard withdraw view says Phase 1 is unavailable",
  /phase1\.unavailable/.test(read("src/pages/Dashboard.tsx")) &&
    /phase1\.withdrawalsUnavailable/.test(read("src/pages/Dashboard.tsx")),
);
check(
  "the dashboard no longer imports the KYC withdrawal gate",
  !/WithdrawalKycGate/.test(read("src/pages/Dashboard.tsx")),
);
check("no managedCapitalUsd in the client", !/managedCapitalUsd/.test(read("src/lib/plans.ts")));
check("no managedCapitalUsd on the server", !/managedCapitalUsd/.test(read("supabase/functions/_shared/plans.ts")));
check(
  "no managed-capital formatter remains",
  !/formatManagedCapital/.test(read("src/hooks/useCurrency.tsx")),
);
for (const phrase of [
  "Invest Now",
  "Start Earning",
  "Fund Your Account",
  "Secure Your Allocation",
  "Guaranteed Access to Profits",
  "Secure This Investment",
  "Start Earning",
  "Managed Capital",
  "Invest With Braxel",
  "Guaranteed Profits",
  "Guaranteed Returns",
  "Capital Protection",
  "Passive Income",
  "Fund Your Braxel Account",
  "Braxel Investment Account",
  "Braxel Custody",
  "Guaranteed Account Approval",
  "Guaranteed Account Survival",
]) {
  check(
    `public copy does not use "${phrase}"`,
    !new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").test(allSource),
  );
}

// The dead "Managed Capital" concept must not survive in any browser meta
// description (it slipped past `allSource`, which does not include i18n.ts).
const i18nForMeta = read("src/i18n.ts");
const pricingMetaDescriptions = [
  ...i18nForMeta.matchAll(/pricing:\s*\{\s*\n\s*"title":[^\n]*\n\s*description:\s*"([^"]*)"/g),
].map((m) => m[1]);
check(
  "all 11 pricing meta descriptions are present",
  pricingMetaDescriptions.length === 11,
  String(pricingMetaDescriptions.length),
);
check(
  "no pricing meta description mentions the dead Managed Capital concept",
  !pricingMetaDescriptions.some((d) =>
    /managed capital|capital gerido|capitale gestito|capital gestionado|capital géré/i.test(d)
  ),
);

// ---------------------------------------------------------------------------
section("[5] Homepage, offer, pricing and FAQ tell the Phase 1 truth");
const content = read("src/content/phase1.ts");
check("product is named Braxel Early Access", /Braxel Early Access/.test(content));
check("alternate name is Braxel Founder Access", /Braxel Founder Access/.test(content));
check(
  "primary message is the approved client-owned-account sentence",
  content.includes("Algorithmic trading tools and authorized automation for eligible client-owned trading accounts."),
);
check("risk disclosure is present", /Trading involves substantial risk of loss/.test(content));
check(
  "no-guarantee sentence is exact",
  content.includes("Braxel Markets does not guarantee profits, returns or capital preservation."),
);
check(
  "Phase 1 statement is exact",
  content.includes("Phase 1 provides access to software, signals, analytics and related platform features. It does not accept, hold or manage customer investment capital."),
);
check(
  "broker/provider integration notice is exact",
  content.includes("Broker and provider integrations may be unavailable, limited to demo mode, or read-only during Phase 1."),
);
check("customer responsibility is present", /Customers remain responsible for their own accounts and trading decisions/.test(content));
check("custody notice is present", /Braxel does not hold customer funds/.test(content));
check(
  "provider message is exact",
  content.includes("Braxel Markets provides trading infrastructure, analytics, signals and authorized automation for customer-owned accounts held with external providers."),
);
check(
  "custody statement is exact",
  content.includes("The customer account remains with the external provider. Braxel Markets does not custody customer funds and does not process withdrawals."),
);
check(
  "availability notice is exact",
  content.includes("Availability depends on provider rules, account eligibility, jurisdiction, technical availability and risk controls."),
);
for (const disclosure of [
  "Trading can result in substantial loss. Past performance does not guarantee future results.",
  "Braxel Markets does not guarantee profits, returns, account approval, account survival, payouts or compliance with external provider rules.",
  "The customer account remains with the external provider. Braxel Markets does not custody customer funds or process withdrawals.",
  "Automation and signals may be unavailable, delayed, interrupted or inaccurate.",
  "The customer remains responsible for understanding and accepting the external provider's terms and rules.",
]) {
  check(`required risk disclosure is exact: ${disclosure.slice(0, 40)}…`, content.includes(disclosure));
}
check("Lucid is named as the external provider", /Lucid is the external account provider/.test(content));
check("Braxel is explicitly not Lucid", /Braxel is not Lucid/.test(content));
check("provider disclosure has a no-partnership claim", /does not claim a Lucid partnership/.test(content));
const tradingModesBlock = content.slice(content.indexOf("tradingModes: {"), content.indexOf("authorization: {"));
check("trading modes list has six modes", (tradingModesBlock.match(/id: "(disabled|demo|read_only|signals_only|authorized_automation|live_execution)"/g) ?? []).length === 6);
check("authorization section is present", /Customer authorization/.test(content));
// The homepage is composed from section components; the Phase 1 copy lives in
// those components, so the checks follow the same journey instead of pinning
// one file's internals.
const index = read("src/pages/Index.tsx");
const homeSections = [
  "src/components/HomeHero.tsx",
  "src/components/BelowHeroSections.tsx",
  "src/components/LandingStory.tsx",
]
  .map(read)
  .join("\n");
check("homepage renders the hero and the landing sections", /<HomeHero\s*\/>/.test(index) && /<BelowHeroSections\s*\/>/.test(index));
check("homepage plan CTAs use the shared buy destination", /usePlanCta/.test(homeSections));
check("homepage answers whether Braxel holds money", /Does Braxel hold money\?|Does Braxel hold my funds\?/.test(homeSections + content));
check("homepage answers whether Braxel places orders", /Is automation available now\?/i.test(homeSections));
check("homepage answers the provider mode", /live execution is disabled by default/i.test(homeSections + content));
check("homepage shows the provider disclosure", /\/provider-disclosure/.test(index + read("src/components/Footer.tsx")));
check("homepage renders the risk disclosure", /risk|Risk/.test(homeSections));

const pricing = read("src/pages/Pricing.tsx");
check("pricing uses the canonical plan table", /PLAN_PRICING/.test(pricing));
check(
  "pricing shows a localized monthly USD subscription label",
  ["subscriptionNote", "perMonth"].every((key) => pricing.includes(key)) &&
    (read("src/i18n.ts").match(/"USD · [^"]*"/g) ?? []).length >= 11,
);
check(
  "pricing routes to the access request when checkout is off",
  /contact\?topic=early-access/.test(read("src/lib/planCta.ts")) && /usePlanCta/.test(pricing),
);
check("pricing requires paid access approval", /isPaidAccessEnabled/.test(pricing));
check("pricing keeps the payments gate", /isPaymentsEnabled/.test(pricing));
for (const term of [
  "billingLabel",
  "cancellationLabel",
  "refundsLabel",
  "renewalLabel",
  "eligibilityLabel",
  "jurisdictionLabel",
  "riskLabel",
]) {
  check(`pricing discloses ${term}`, pricing.includes(term));
}

const faq = read("src/pages/Faq.tsx");
check("FAQ page exists and uses the content module", /PHASE1\.faq/.test(faq));
check("FAQ answers deposits", /Can I deposit money into Braxel\?/.test(content));
check("FAQ answers withdrawals", /Can I withdraw money from Braxel\?/.test(content));

// ---------------------------------------------------------------------------
section("[6] Early-access request workflow is honest and durable");
const migration = read("supabase/migrations/20261220000000_early_access_requests.sql");
check("migration creates early_access_requests", /create table if not exists public\.early_access_requests/.test(migration));
check("migration enables RLS", /enable row level security/.test(migration));
check("clients have no access to the table", /revoke all on public\.early_access_requests from anon, authenticated/.test(migration));
check("duplicate key is unique", /create unique index if not exists early_access_requests_request_key_idx/.test(migration));
const requestFn = read("supabase/functions/early-access-request/index.ts");
check("request endpoint exists", requestFn.length > 0);
check("request endpoint is rate limited", /createRateLimiter/.test(requestFn));
check("request endpoint has a honeypot", /body\.website/.test(requestFn) && /body\.honeypot/.test(requestFn));
check("request endpoint validates plan", /invalid_plan/.test(requestFn));
check("request endpoint validates country", /invalid_country/.test(requestFn));
check("request endpoint requires privacy consent", /privacy_required/.test(requestFn));
check("request endpoint has a kill switch", /EARLY_ACCESS_REQUESTS_ENABLED/.test(requestFn));
check("request endpoint never stores a password", !/password\s*:/.test(requestFn) && !/insert\([\s\S]{0,400}password/i.test(requestFn));
check("request endpoint logs no email or body", !/console\.(error|log)\([^)]*email/.test(requestFn));
check(
  "early-access-request is public (verify_jwt = false)",
  /\[functions\.early-access-request\][\s\S]{0,80}verify_jwt = false/.test(toml),
);
const contact = read("src/pages/Contact.tsx");
check("contact form has all required fields", /fullName/.test(contact) && /planId/.test(contact) && /country/.test(contact) && /experienceLevel/.test(contact) && /message/.test(contact));
check("contact form preserves the selected plan", /searchParams\.get\(['"]plan['"]\)/.test(contact));
check("contact form has duplicate-submit protection", /submittingRef/.test(contact));
check("contact form shows success only from the server", /result\.ok/.test(contact));
check("contact form has a failure and retry state", /status === 'error'/.test(contact) && /retry/i.test(contact));
check("contact form has spam protection", /captcha/.test(contact) && /website/.test(contact));
check("contact form never asks for a password/card", !/type="password"|name="card/i.test(contact));

// ---------------------------------------------------------------------------
section("[7] Tradovate stays disabled, demo or read-only");
const environment = read("supabase/functions/_shared/tradovate/environment.ts");
check("live is rejected by the environment policy", /requested === "live"/.test(environment));
check("the allow-list keeps only demo", /t === "demo"/.test(environment));
const connectPanel = read("src/components/TradovateConnectPanel.tsx");
check("the panel always sends demo", /environment: "demo"/.test(connectPanel));
check("the panel has no live badge", !/liveAccountBadge/.test(connectPanel));
check("the panel has no live environment option", !/environment:\s*"live"/.test(connectPanel));
check("the panel never stores a password in localStorage", !/localStorage[\s\S]{0,80}password/i.test(connectPanel));
const card = read("src/components/TradovateConnectCard.tsx");
check("the connect card shows the Phase 1 mode", /phase1\.tradovateDemo|phase1\.tradovateReadOnly/.test(card));
check("the connect card shows the custody notice", /phase1\.tradovateNotice/.test(card));
check("the connect card shows the broker-mode notice", /phase1\.brokerNotice/.test(card));
const integrations = read("src/components/dashboard/IntegrationsSection.tsx");
check("integrations shows the mode", /phase1\.tradovateModeTitle/.test(integrations));
check("integrations shows the live-disabled line", /phase1\.tradovateLiveDisabled/.test(integrations));
check("integrations offers a disconnect action", /disconnect/i.test(integrations) || /disconnect/i.test(connectPanel));

// ---------------------------------------------------------------------------
section("[8] Dashboard shows only real Phase 1 functionality");
const tools = read("src/components/dashboard/Phase1ToolsSection.tsx");
check("dashboard has a Phase 1 tools section", tools.length > 0);
check("tools list uses localized Phase 1 keys", /phase1\.\$\{toolKey\}/.test(tools) && /toolPlatform/.test(tools));
check("unavailable features are named", /phase1\.unavailable/.test(tools) && /withdrawalsUnavailable/.test(tools) && /liveTradingUnavailable/.test(tools));
check("dashboard shows the risk disclosure", /phase1\.riskText/.test(read("src/pages/Dashboard.tsx")));
check("dashboard shows the Phase 1 statement", /phase1\.phase1Statement/.test(read("src/pages/Dashboard.tsx")));
check("dashboard links support", /activeView === 'support'|SupportSection/.test(read("src/pages/Dashboard.tsx")));
check("dashboard keeps logout", /logout/i.test(read("src/pages/Dashboard.tsx")));

// ---------------------------------------------------------------------------
section("[9] Analytics is allowlisted and non-sensitive");
const analytics = read("src/lib/analytics.ts");
for (const event of [
  "view_pricing",
  "select_plan",
  "request_early_access",
  "create_account",
  "complete_registration",
  "contact_submitted",
  "tradovate_connection_started",
  "tradovate_connection_completed",
]) {
  check(`event ${event} is allowlisted`, analytics.includes(event));
}
check("analytics rejects unknown events", /ANALYTICS_EVENTS\.includes/.test(analytics));
check("analytics filters sensitive keys", /SENSITIVE_KEY/.test(analytics));
check("analytics caps string length", /value\.length > 64/.test(analytics));
check("analytics filters password/token/card keys", /SENSITIVE_KEY\s*=\s*\/pass\|senha\|secret\|token/.test(analytics));
check("pricing tracks view_pricing", /trackEvent\('view_pricing'/.test(pricing));
check("plan CTA tracks select_plan", /trackEvent\(['"]select_plan/.test(read("src/lib/planCta.ts")) && /usePlanCta/.test(pricing));
check("contact tracks request_early_access", /trackEvent\('request_early_access'/.test(contact));
check("contact tracks contact_submitted", /trackEvent\('contact_submitted'/.test(contact));
check("register tracks create_account", /trackEvent\('create_account'/.test(read("src/pages/Register.tsx")));
check("register tracks complete_registration", /trackEvent\('complete_registration'/.test(read("src/pages/Register.tsx")));
check("tradovate tracks connection started", /tradovate_connection_started/.test(connectPanel));
check("tradovate tracks connection completed", /tradovate_connection_completed/.test(connectPanel));

// ---------------------------------------------------------------------------
section("[10] Legal pages carry no internal notes or placeholders");
const disclaimer = read("src/pages/Disclaimer.tsx");
check("risk page uses Phase 1 additions", /PHASE1\.legal\.riskAdditions/.test(disclaimer));
const legalPages = disclaimer + read("src/pages/Terms.tsx") + read("src/pages/Privacy.tsx") + read("src/pages/Accounts.tsx") + read("src/components/PlanActiveChecklist.tsx");
check("no legal/dashboard page renders owner placeholders", !/LegalOwnerPlaceholders|legalDraftBanner/i.test(legalPages));
check("owner-placeholder component is removed", !existsSync(join(root, "src/components/LegalOwnerPlaceholders.tsx")));
const i18nSource = read("src/i18n.ts");
check("no placeholder tokens in any locale", !/\[PLACEHOLDER|OWNER CONFIRMATION REQUIRED|legalDraftBanner|ownerPlaceholders|legalReview/i.test(i18nSource + content));
check("no placeholder tokens in pages", !/OWNER CONFIRMATION REQUIRED|\[PLACEHOLDER|legalDraftBanner/i.test(legalPages));
check("legal entity is not invented", !/registration number:\s*[0-9]/i.test(content));
check("no performance statistic is invented", !/\d+% (profit|return|win)/i.test(content));

// ---------------------------------------------------------------------------
section("[11] Routes, navigation and metadata");
const app = read("src/App.tsx");
for (const route of ["/early-access", "/faq", "/tradovate", "/provider-disclosure", "/providers", "/onboarding", "/risk-disclosure"]) {
  check(`route ${route} exists`, app.includes(`path="${route}"`));
}
check("provider disclosure page exists", existsSync(join(root, "src/pages/ProviderDisclosure.tsx")));
const providerPage = read("src/pages/ProviderDisclosure.tsx");
check("provider page uses the content module", /@\/content\/phase1/.test(providerPage));
check("provider page shows the relationship status", /relationshipConfirmed/.test(providerPage));
check("provider page lists the six modes", /modes\.modes\.map/.test(providerPage));
check("provider page renders the exact risk disclosures", /riskDisclosures\.map/.test(providerPage));
check("provider page renders the authorization section", /authorization\.items\.map/.test(providerPage));
const navbar = read("src/components/Navbar.tsx");
for (const link of ["/pricing", "/how-it-works", "/providers", "/faq", "/contact"]) {
  check(`navbar links ${link}`, navbar.includes(`path: '${link}'`));
}
check("navbar CTA opens the plans page", /to="\/pricing"/.test(navbar) && /nav\.viewPlans/.test(navbar));
const footer = read("src/components/Footer.tsx");
check("footer links the risk disclosure", /risk-disclosure/.test(footer));
check("footer links the FAQ", /to:\s*['"]\/faq['"]/.test(footer));
check("footer links early access", /to:\s*['"]\/early-access['"]/.test(footer));
check("footer links the provider disclosure", /\/provider-disclosure/.test(footer));
const meta = read("src/hooks/useDocumentMeta.ts");
for (const key of ["earlyAccess", "faq", "tradovate", "providerDisclosure", "riskDisclosure"]) {
  check(`metadata key ${key} exists`, meta.includes(key));
}

// ---------------------------------------------------------------------------
section("[12] 11 locales carry the Phase 1 namespace");
const i18n = read("src/i18n.ts");
for (const locale of ["en", "pt", "it", "es", "fr", "de", "ru", "zh", "ja", "ar", "he"]) {
  check(`${locale} has phase1 keys`, i18n.includes(`const ${locale}Translation`));
}
check("phase1.unavailable is localized", (i18n.match(/unavailable: "This feature is not currently available in Phase 1\."/g) ?? []).length >= 11);
check("phase1.riskText is present in every locale", (i18n.match(/riskText:/g) ?? []).length >= 11);
check("nav.earlyAccess exists", (i18n.match(/earlyAccess: "EARLY ACCESS"/g) ?? []).length >= 11);
check("nav.providerDisclosure exists in every locale", (i18n.match(/providerDisclosure: "PROVIDER DISCLOSURE"/g) ?? []).length >= 11);
check("footer.providerDisclosure exists in every locale", (i18n.match(/^\s*providerDisclosure: "/gm) ?? []).length >= 22);
check("meta.providerDisclosure exists in every locale", (i18n.match(/providerDisclosure: \{/g) ?? []).length >= 11);
check("phase1.providerTitle exists in every locale", (i18n.match(/providerTitle:/g) ?? []).length >= 11);
check("phase1.tradingModeTitle exists in every locale", (i18n.match(/tradingModeTitle:/g) ?? []).length >= 11);

// ---------------------------------------------------------------------------
section("[14] Final Phase 1 customer journey and copy");
const home = read("src/pages/Index.tsx");
const homeComponents = [
  "src/components/HomeHero.tsx",
  "src/components/BelowHeroSections.tsx",
  "src/components/LandingStory.tsx",
]
  .map(read)
  .join("\n");
check(
  "journey: homepage explains the product",
  /PHASE1\.|primaryMessage|whatBody/.test(homeComponents),
);
check("journey: homepage shows the risk disclosure", /risk|Risk/.test(homeComponents));
check(
  "journey: homepage links to pricing and the access request",
  /to="\/pricing"/.test(homeComponents + home) &&
    /contact\?topic=early-access/.test(read("src/lib/planCta.ts")),
);
check(
  "journey: pricing preserves the selected plan",
  /contact\?topic=early-access&plan=\$\{planId\}/.test(read("src/lib/planCta.ts")) && /usePlanCta/.test(pricing),
);
check("journey: contact reads the plan query", /searchParams\.get\(['"]plan['"]\)/.test(contact));
check("journey: contact displays the selected plan", /Selected plan/.test(contact));
check("journey: contact offers account creation", /to="\/register"/.test(contact));
check("journey: contact offers sign-in", /to="\/login"/.test(contact));
check("journey: contact confirms honestly after the server", /No payment was taken/.test(contact) && /No capital was received/.test(contact));
check("journey: navbar exposes login", /\/login/.test(navbar));
check("journey: dashboard is protected", /Navigate to="\/login"|navigate\('\/login'|navigate\("\/login"/.test(read("src/pages/Dashboard.tsx")));
check("journey: dashboard shows support", /activeView === 'support'|SupportSection/.test(read("src/pages/Dashboard.tsx")));
check("journey: dashboard shows the Phase 1 statement", /phase1\.phase1Statement/.test(read("src/pages/Dashboard.tsx")));

const publicSurfaces = [content, index, pricing, contact, read("src/pages/EarlyAccess.tsx"), read("src/pages/HowItWorks.tsx"), read("src/pages/About.tsx"), read("src/pages/Faq.tsx"), read("src/pages/TradovateIntegration.tsx")].join("\n");
for (const phrase of [
  "Start earning with us.",
  "Invest with Braxel.",
  "Guaranteed returns.",
  "Protected capital.",
  "Secure your allocation.",
  "Earn passive income.",
  "Your money will work for you.",
  "Join our fund.",
  "Fund your account with Braxel.",
]) {
  check(`public copy avoids "${phrase}"`, !publicSurfaces.toLowerCase().includes(phrase.toLowerCase()));
}

// ---------------------------------------------------------------------------
section("[13] Environment and scripts document the Phase 1 defaults");
const env = read(".env.example");
for (const flag of [
  "LEGAL_ENTITY_CONFIRMED=false",
  "REGULATORY_REVIEW_COMPLETED=false",
  "CUSTOMER_CAPITAL_APPROVED=false",
  "INVESTMENT_PROGRAM_ENABLED=false",
  "PROFIT_SHARING_ENABLED=false",
  "LIVE_TRADING_APPROVED=false",
  "WITHDRAWALS_ENABLED=false",
  "CUSTOMER_DEPOSITS_ENABLED=false",
  "MANAGED_CAPITAL_ENABLED=false",
  "PAID_ACCESS_SUBSCRIPTION_ENABLED=false",
  "LUCID_RELATIONSHIP_CONFIRMED=false",
  "LUCID_API_APPROVED=false",
  "LUCID_AUTOMATION_APPROVED=false",
  "LUCID_COPY_TRADING_APPROVED=false",
  "LUCID_LIVE_TRADING_APPROVED=false",
  "TRADING_MODE=signals_only",
  "EXECUTION_CAPABILITY_ENABLED=false",
  "TRADOVATE_ENABLED=false",
]) {
  check(`.env.example sets ${flag}`, env.includes(flag));
}
const pkg = JSON.parse(read("package.json"));
check("package.json exposes check:phase1", pkg.scripts["check:phase1"] === "node scripts/check-phase1.mjs");
check("package.json exposes test:phase1", Boolean(pkg.scripts["test:phase1"]));
check("package.json exposes test:phase1-logic", pkg.scripts["test:phase1-logic"] === "node scripts/phase1-logic-tests.mjs");
check("E2E script exists", existsSync(join(root, "scripts/e2e-phase1.mjs")));
check("server-logic test script exists", existsSync(join(root, "scripts/phase1-logic-tests.mjs")));

// ---------------------------------------------------------------------------
section("[15] Provider onboarding: explicitly supported providers only");
const providerRegistry = read("supabase/functions/_shared/providers/registry.ts");
const providerNotice = "The external provider maintains the customer account. Braxel Markets does not custody customer funds. Trading involves substantial risk of loss. Availability depends on provider approval, technical availability, account eligibility, jurisdiction and risk controls.";
check("provider registry exists", providerRegistry.length > 0);
check("provider notice is exact in the registry", providerRegistry.includes(providerNotice));
check("provider notice is exact in the content module", content.includes(providerNotice));
for (const state of ["supported", "planned", "not_supported", "integration_unavailable", "demo_only", "read_only", "signals_only", "live_execution_disabled"]) {
  check(`provider state ${state} exists`, providerRegistry.includes(`"${state}"`) && read("src/lib/providers.ts").includes(`"${state}"`));
}
check("Lucid is planned by default", /state: "planned"/.test(providerRegistry));
check("Lucid affiliate link is gated", /affiliateLinkApproved: relationship/.test(providerRegistry));
check("six provider consents exist", /terms[\s\S]*privacy[\s\S]*risk_disclosure[\s\S]*provider_terms[\s\S]*connection_authorization[\s\S]*trading_risk/.test(providerRegistry));
check("provider execution is disabled", /execution: \{ enabled: false, implemented: false \}/.test(providerRegistry));
check("provider-onboarding requires a JWT", /\[functions\.provider-onboarding\][\s\S]{0,80}verify_jwt = true/.test(toml));
check("provider-config is public", /\[functions\.provider-config\][\s\S]{0,80}verify_jwt = false/.test(toml));
check("provider migration exists", existsSync(join(root, "supabase/migrations/20261221000000_provider_onboarding.sql")));
check("provider onboarding page exists", existsSync(join(root, "src/pages/ProviderOnboarding.tsx")));
check("provider compatibility page exists", existsSync(join(root, "src/pages/ProviderCompatibility.tsx")));
check("dashboard provider panel exists", existsSync(join(root, "src/components/dashboard/ProviderPanel.tsx")));
check("provider onboarding contract check exists", existsSync(join(root, "scripts/check-provider-onboarding.mjs")));
check("provider logic tests exist", existsSync(join(root, "scripts/provider-logic-tests.mjs")));
check("package.json exposes check:providers", pkg.scripts["check:providers"] === "node scripts/check-provider-onboarding.mjs");
check("package.json exposes test:providers", pkg.scripts["test:providers"] === "node scripts/provider-logic-tests.mjs");

// ---------------------------------------------------------------------------
console.log("");
if (failures > 0) {
  console.log(`Phase 1 contract check FAILED (${failures} failure(s))`);
  process.exit(1);
}
console.log("Phase 1 contract check passed");
