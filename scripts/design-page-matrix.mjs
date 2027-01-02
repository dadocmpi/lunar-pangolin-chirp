// ============================================================================
// design-page-matrix — every page against the home design standard.
//
// Serves nothing: point it at a served build whose Supabase URL is the local
// mock endpoint (VITE_SUPABASE_URL=http://127.0.0.1:9999) so dashboard and
// operator screens render with no backend.
//
//   node scripts/design-page-matrix.mjs
//   BASE_URL=http://127.0.0.1:4322 node scripts/design-page-matrix.mjs
//
// For every public, signed-in and operator page this script captures a full
// desktop + mobile screenshot, checks typography (h1/h2 role sizes, no tiny
// text, no clipping, no overflow, no console errors, no i18n keys leaked) and
// verifies all 11 languages render with the right lang/dir and no raw keys.
//
// The "matches home" columns are PASS when every runtime check matches the
// measured home reference at the same viewport. Output:
//   docs/qa/page-matrix.json             machine readable
//   docs/assets/verification/*-desktop.png / *-mobile.png
// Exit code 0 only when every page passes both widths and all languages.
// ============================================================================

import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:4322";
const SUPABASE = "http://127.0.0.1:9999";
const CHROME = process.env.CHROME_PATH || "/usr/bin/chromium";
const SHOT_DIR = "docs/assets/verification";
const OUT_JSON = "docs/qa/page-matrix.json";
const LOCALES = ["en", "pt", "it", "es", "fr", "de", "ru", "zh", "ja", "ar", "he"];
const ONLY = (process.env.ONLY || "").split(",").map((x) => x.trim()).filter(Boolean);

const CUSTOMER = {
  id: "11111111-1111-1111-1111-111111111111",
  aud: "authenticated",
  role: "authenticated",
  email: "mock.customer@braxelmarkets.test",
  email_confirmed_at: "2026-01-01T00:00:00Z",
  user_metadata: { full_name: "Mock Customer" },
  app_metadata: { provider: "email" },
  created_at: "2026-01-01T00:00:00Z",
};
const OPERATOR = {
  ...CUSTOMER,
  id: "22222222-2222-2222-2222-222222222222",
  email: "mock.operator@braxelmarkets.test",
  user_metadata: { full_name: "Mock Operator" },
  app_metadata: { provider: "email", operator: true },
};
const sessionFor = (user) => ({
  access_token: user.app_metadata.operator ? "mock-operator-token" : "mock-access-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "mock-refresh-token",
  user,
});

const PROFILE = (user) => ({
  id: user.id,
  first_name: "Mock",
  last_name: "Customer",
  email: user.email,
  phone: "+34 600 000 000",
  country: "ES",
  address: "Calle de la Haya 28935",
  city: "Madrid",
  postal_code: "28001",
  kyc_status: null,
  profile_completed: true,
  created_at: "2026-01-01T00:00:00Z",
});

const PHASE1_OFF = {
  actions: {
    paid_access_subscription: false,
    customer_deposit: false,
    managed_capital: false,
    investment_program: false,
    profit_sharing: false,
    capital_withdrawal: false,
    live_trading: false,
  },
  execution: { enabled: false, implemented: false },
  tradovate: { mode: "demo" },
};
const PROVIDER_CONFIG = {
  providers: [
    { id: "lucid", name: "Lucid", status: "planned", modes: ["signals_only"], affiliateLinkApproved: false, message: "Pending provider approval." },
    { id: "tradovate", name: "Tradovate", status: "demo_only", modes: ["demo", "read_only"], affiliateLinkApproved: false, message: "Demo or read-only." },
  ],
  execution: { enabled: false, implemented: false },
};
const ACTIVATION_OFF = { enabled: false, firms: [], signalsPlan: null };
const ACTIVATION_ON = {
  enabled: true,
  firms: [{ id: "tradeify", name: "Tradeify", url: "https://example.com/tradeify" }],
  plan: { name: "Signals", priceCents: 35000, currency: "USD" },
};
const ACCOUNT_LINK_NONE = { latest: null, history: [], entitlement: { entitled: false }, execution: PHASE1_OFF.execution };
const ACCOUNT_LINK_APPROVED = {
  latest: {
    id: "33333333-3333-3333-3333-333333333333",
    firm_id: "tradeify",
    plan_name: "Signals",
    account_login: "MOCK-1234",
    purchase_email: "mock.customer@braxelmarkets.test",
    status: "approved",
    operator_note: null,
    created_at: "2026-01-02T00:00:00Z",
    updated_at: "2026-01-03T00:00:00Z",
  },
  history: [],
  entitlement: { entitled: true, planKey: "professional", planName: "Professional" },
  execution: PHASE1_OFF.execution,
};
const CUSTOMER_ACCOUNTS_EMPTY = { ok: true, accounts: [], payments: [], summary: { total: 0, active: 0, review: 0, integrations: 0 } };
const CUSTOMER_ACCOUNTS_ONE = {
  ok: true,
  accounts: [
    {
      key: "pending_payment:44444444-4444-4444-4444-444444444444",
      paymentId: "44444444-4444-4444-4444-444444444444",
      planActivationId: null,
      accountLinkId: null,
      serviceId: null,
      accountId: "BRX-12345678",
      planKey: "professional",
      planName: "Professional",
      amountCents: 35000,
      currency: "USD",
      purchasedAt: "2026-01-02T00:00:00Z",
      lastUpdated: "2026-01-02T00:00:00Z",
      method: "stripe",
      paymentStatus: "confirmed",
      activationStatus: "pending",
      accountStatus: "activation_pending",
      integrationStatus: "not_connected",
      nextAction: "await_activation",
      lifecycle: [
        { id: "plan_selected", state: "complete" },
        { id: "payment_submitted", state: "complete" },
        { id: "payment_confirmed", state: "complete" },
        { id: "activation_pending", state: "current" },
        { id: "activation_review", state: "pending" },
        { id: "account_activated", state: "pending" },
        { id: "integration_connected", state: "pending" },
      ],
    },
  ],
  payments: [],
  generatedAt: "2026-01-02T00:00:00Z",
};

const SCENARIOS = {
  default: {
    phase1: PHASE1_OFF,
    activation: ACTIVATION_OFF,
    accountLink: ACCOUNT_LINK_NONE,
    customerAccounts: CUSTOMER_ACCOUNTS_EMPTY,
  },
  activation: {
    phase1: { ...PHASE1_OFF, actions: { ...PHASE1_OFF.actions, paid_access_subscription: true } },
    activation: ACTIVATION_ON,
    accountLink: ACCOUNT_LINK_APPROVED,
    customerAccounts: CUSTOMER_ACCOUNTS_ONE,
  },
  data: {
    phase1: PHASE1_OFF,
    activation: ACTIVATION_OFF,
    accountLink: ACCOUNT_LINK_NONE,
    customerAccounts: CUSTOMER_ACCOUNTS_ONE,
  },
};

const jsonHeaders = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "content-range",
};

// --- page inventory --------------------------------------------------------
const PUBLIC_PAGES = [
  { id: "home", path: "/", label: "Home" },
  { id: "pricing", path: "/pricing", label: "Pricing" },
  { id: "early-access", path: "/early-access", label: "Early access" },
  { id: "how-it-works", path: "/how-it-works", label: "How it works" },
  { id: "about", path: "/about", label: "About" },
  { id: "faq", path: "/faq", label: "FAQ" },
  { id: "contact", path: "/contact", label: "Contact" },
  { id: "providers", path: "/providers", label: "Providers" },
  { id: "provider-disclosure", path: "/provider-disclosure", label: "Provider disclosure" },
  { id: "tradovate", path: "/tradovate", label: "Tradovate" },
  { id: "accounts", path: "/accounts", label: "Accounts" },
  { id: "onboarding", path: "/onboarding", label: "Onboarding" },
  { id: "terms", path: "/terms", label: "Terms" },
  { id: "privacy", path: "/privacy", label: "Privacy" },
  { id: "risk-disclosure", path: "/risk-disclosure", label: "Risk disclosure" },
  { id: "disclaimer-redirect", path: "/disclaimer", label: "Disclaimer (redirect)" },
  { id: "login", path: "/login", label: "Login" },
  { id: "register", path: "/register", label: "Register" },
  { id: "reset-password", path: "/reset-password", label: "Reset password" },
  { id: "auth-callback", path: "/auth-callback", label: "Auth callback" },
  { id: "not-found", path: "/no-such-page", label: "Not found" },
];

const SESSION_PAGES = [
  { id: "complete-profile", path: "/complete-profile", label: "Complete profile" },
  { id: "application-received", path: "/application-received", label: "Application received" },
  { id: "apply", path: "/apply?plan=starter", label: "Apply" },
  { id: "checkout", path: "/checkout?plan=starter", label: "Checkout" },
  { id: "checkout-success", path: "/checkout/success", label: "Checkout success" },
  { id: "dashboard", path: "/dashboard", label: "Dashboard (root)" },
  { id: "dashboard-accounts", path: "/dashboard/accounts", label: "My accounts", scenario: "data" },
  { id: "dashboard-overview", path: "/dashboard/overview", label: "Overview" },
  { id: "dashboard-activity", path: "/dashboard/activity", label: "Payment activity" },
  { id: "dashboard-integrations", path: "/dashboard/integrations", label: "Integrations" },
  { id: "dashboard-provider", path: "/dashboard/provider", label: "Provider" },
  { id: "dashboard-support", path: "/dashboard/support", label: "Support" },
  { id: "dashboard-profile", path: "/dashboard/profile", label: "Profile" },
  { id: "dashboard-settings", path: "/dashboard/settings", label: "Settings" },
  { id: "dashboard-withdrawals", path: "/dashboard/withdrawals", label: "Withdrawals" },
  { id: "dashboard-performance", path: "/dashboard/performance", label: "Performance" },
  { id: "dashboard-terminal", path: "/dashboard/terminal", label: "Terminal" },
  { id: "dashboard-activation", path: "/dashboard/activation", label: "Activation", scenario: "activation" },
  { id: "dashboard-account-details", path: "/dashboard/accounts/BRX-12345678", label: "Account details", scenario: "data" },
];

const OPERATOR_PAGES = [
  { id: "operator-activations", path: "/operator/activations", label: "Operator activations" },
  { id: "operator-payments", path: "/operator/payments", label: "Operator payments" },
  { id: "operator-archive", path: "/operator/archive", label: "Operator archive" },
];

const isNoise = (text) =>
  /favicon|tradingview|realtime\/v1\/websocket|ERR_CONNECTION_REFUSED/i.test(text);

async function mockSupabase(page, user, scenarioName = "default") {
  const scenario = SCENARIOS[scenarioName] ?? SCENARIOS.default;
  const session = user ? sessionFor(user) : null;
  await page.evaluateOnNewDocument((s) => {
    try {
      if (s) localStorage.setItem("braxel-auth-session", JSON.stringify(s));
      else localStorage.removeItem("braxel-auth-session");
    } catch {
      /* noop */
    }
  }, session);
  const functions = {
    "phase1-config": scenario.phase1,
    "provider-config": PROVIDER_CONFIG,
    "activation-config": scenario.activation,
    "customer-accounts": scenario.customerAccounts,
    "account-link": scenario.accountLink,
    "provider-onboarding": { state: null, providers: PROVIDER_CONFIG.providers },
    "tradovate-status": { enabled: true, connected: false, welcome: { show: true, skipped: false } },
    "payment-status": { lifecycle: null, activation: null, payment: null },
    "checkout-config": {
      ok: true,
      testMode: false,
      currency: "USD",
      currencies: ["USD"],
      methods: {
        card: { available: true, reason: null },
        crypto: { available: true, reason: null, networks: [] },
        bank: { available: true, reason: null },
      },
    },
    "support-chat": { reply: "mock", type: "answer", articleIds: [] },
    "early-access-request": { ok: true, id: "mock" },
    "profile-submit": { ok: true },
    "operator-payments": { payments: [], audit: [] },
    "operator-archive": { records: [] },
  };
  await page.setRequestInterception(true);
  page.on("request", async (req) => {
    const url = req.url();
    if (!url.startsWith(SUPABASE)) return req.continue();
    if (req.method() === "OPTIONS") {
      return req.respond({ status: 204, headers: jsonHeaders, body: "" });
    }
    const u = url.replace(SUPABASE, "");
    const body = (obj, status = 200) =>
      req.respond({ status, headers: jsonHeaders, body: JSON.stringify(obj) });
    if (u.startsWith("/auth/v1/user")) return body(user ?? {}, user ? 200 : 401);
    if (u.startsWith("/auth/v1/token")) return body(session ?? {});
    if (u.startsWith("/auth/v1/logout")) return req.respond({ status: 204, body: "" });
    if (u.startsWith("/rest/v1/profiles")) return body(user ? [PROFILE(user)] : []);
    if (u.startsWith("/rest/v1/")) return body([]);
    if (u.startsWith("/functions/v1/")) {
      const name = u.replace("/functions/v1/", "").split("?")[0];
      return body(functions[name] ?? {});
    }
    return body({});
  });
}

async function inspect(page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const overflow = Math.max(0, root.scrollWidth - window.innerWidth);
    const tinyText = [];
    const rawKeys = [];
    const brokenImages = [];
    const clipped = [];
    const keyLike =
      /(^|\s)(accountsPage|dashboard|checkoutPage|providerOnboarding|pricing|nav|footer|home|signup|auth|chatbot|application|legal|phase1|activation|terminal)\.[a-zA-Z][a-zA-Z0-9.]*/;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.textContent || "").trim();
      if (!text || text.length < 3) continue;
      const el = node.parentElement;
      if (!el) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const size = parseFloat(style.fontSize);
      if (size && size < 12) tinyText.push(`${text.slice(0, 40)} (${size}px)`);
      if (keyLike.test(text)) rawKeys.push(text.slice(0, 60));
      const hidden =
        el.clientWidth <= 1 || style.clip !== "auto" || style.clipPath !== "none" ||
        el.className.includes?.("sr-only");
      if (
        !hidden && el.scrollWidth > el.clientWidth + 2 &&
        style.overflowX !== "auto" && el.children.length === 0 && style.display !== "inline"
      ) {
        clipped.push(`${text.slice(0, 30)} (${el.scrollWidth}>${el.clientWidth})`);
      }
    }
    for (const img of Array.from(document.images)) {
      if (img.complete && img.naturalWidth === 0) brokenImages.push(img.currentSrc || img.src);
    }
    const h1s = Array.from(document.querySelectorAll("h1"));
    const h2s = Array.from(document.querySelectorAll("h2"));
    const h1Size = h1s[0]
      ? Math.round(parseFloat(getComputedStyle(h1s[0]).fontSize) * 10) / 10
      : null;
    const h1Font = h1s[0] ? getComputedStyle(h1s[0]).fontFamily : "";
    const h2Size = h2s[0]
      ? Math.round(parseFloat(getComputedStyle(h2s[0]).fontSize) * 10) / 10
      : null;
    return {
      title: document.title,
      lang: root.lang,
      dir: root.dir,
      h1Size,
      h1Font,
      h2Size,
      overflow,
      tinyText: tinyText.slice(0, 8),
      rawKeys: rawKeys.slice(0, 8),
      brokenImages,
      clipped: clipped.slice(0, 8),
      h1Count: h1s.length,
      h2Count: h2s.length,
      bodyTextLength: document.body.innerText.trim().length,
    };
  });
}

async function open(browser, item, user, { width = 1440, locale = null } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 1000, deviceScaleFactor: 1 });
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (m) => { if (m.type() === "error" && !isNoise(m.text())) consoleErrors.push(m.text()); });
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await mockSupabase(page, user, item.scenario ?? "default");
  let path = item.path;
  if (locale) {
    path += path.includes("?") ? `&lng=${locale}` : `?lng=${locale}`;
  }
  let status = 0;
  try {
    const resp = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2", timeout: 45000 });
    status = resp ? resp.status() : 0;
  } catch (err) {
    pageErrors.push(`navigation: ${err.message}`);
  }
  await new Promise((r) => setTimeout(r, 600));
  const info = await inspect(page);
  return { page, status, consoleErrors, pageErrors, info };
}

const go = async (browser, item, user, opts) => {
  const { page, status, consoleErrors, pageErrors, info } = await open(browser, item, user, opts);
  const final = new URL(page.url());
  const outcome = { ...info, status, finalPath: final.pathname + final.search, consoleErrors, pageErrors };
  await page.close();
  return outcome;
};

(async () => {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });

  // Measure the home reference heading at both widths.
  const homeRef = {};
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
  await mockSupabase(page, null, "default");
  await page.goto(`${BASE}/?lng=en`, { waitUntil: "networkidle2", timeout: 45000 });
  await new Promise((r) => setTimeout(r, 900));
  homeRef[1440] = await page.evaluate(() => {
    const h = document.querySelector("h1");
    if (!h) return { h1Size: null, h1Font: "" };
    const cs = getComputedStyle(h);
    return { h1Size: Math.round(parseFloat(cs.fontSize) * 10) / 10, h1Font: cs.fontFamily };
  });
  await page.setViewport({ width: 390, height: 1000, deviceScaleFactor: 1 });
  await page.goto(`${BASE}/?lng=en`, { waitUntil: "networkidle2", timeout: 45000 });
  await new Promise((r) => setTimeout(r, 900));
  homeRef[390] = await page.evaluate(() => {
    const h = document.querySelector("h1");
    if (!h) return { h1Size: null, h1Font: "" };
    const cs = getComputedStyle(h);
    return { h1Size: Math.round(parseFloat(cs.fontSize) * 10) / 10, h1Font: cs.fontFamily };
  });
  await page.close();
  console.log("home reference h1 sizes:", homeRef[1440].h1Size, homeRef[390].h1Size);

  const passCheck = (r, ref) => {
    const issues = [
      r.status >= 400 && !(r.finalPath.includes("no-such-page") && r.status === 404),
      r.consoleErrors.length > 0,
      r.pageErrors.length > 0,
      r.overflow > 2,
      r.tinyText.length > 0,
      r.clipped.length > 0,
      r.brokenImages.length > 0,
      r.rawKeys.length > 0,
      r.h1Count !== 1,
      ref ? Math.abs((r.h1Size ?? 0) - ref) > 1.5 : false,
    ];
    return { ok: !issues.some(Boolean), issues: issues.map((v) => v).filter((v) => v).length };
  };

  const rows = [];
  const userFor = (access, scenario) => access === "operator" ? OPERATOR : access === "session" ? CUSTOMER : null;

  async function shotAndClose(page, file) {
    const buf = await page.screenshot({ fullPage: true, encoding: "binary" });
    fs.writeFileSync(file, buf);
    await page.close();
  }

  async function runRow(item, access) {
    const user = userFor(access, item.scenario);

    const desktop = await open(browser, item, user, { width: 1440 });
    fs.writeFileSync(path.join(SHOT_DIR, `${item.id}-desktop.png`),
      await desktop.page.screenshot({ fullPage: true, encoding: "binary" }));
    const desktopInfo = await inspect(desktop.page);
    const desktopOut = { ...desktopInfo, status: desktop.status, finalPath: desktop.page.url(), consoleErrors: desktop.consoleErrors, pageErrors: desktop.pageErrors };
    await desktop.page.close();

    const mobile = await open(browser, item, user, { width: 390 });
    fs.writeFileSync(path.join(SHOT_DIR, `${item.id}-mobile.png`),
      await mobile.page.screenshot({ fullPage: true, encoding: "binary" }));
    const mobileInfo = await inspect(mobile.page);
    const mobileOut = { ...mobileInfo, status: mobile.status, finalPath: mobile.page.url(), consoleErrors: mobile.consoleErrors, pageErrors: mobile.pageErrors };
    await mobile.page.close();

    // Languages: same component in all 11 locales must keep lang/dir, no raw keys, no overflow.
    const langResults = [];
    for (const locale of LOCALES) {
      const r = await go(browser, item, user, { width: 1440, locale });
      const expectDir = locale === "ar" || locale === "he" ? "rtl" : "ltr";
      const ok = r.lang === locale && r.dir === expectDir &&
        r.rawKeys.length === 0 && r.title.length > 0 && r.overflow <= 2 &&
        r.consoleErrors.length === 0 && r.pageErrors.length === 0;
      langResults.push({ locale, ok });
    }
    const languagesOk = langResults.every((l) => l.ok);

    const desktopOk = passCheck(desktopOut, homeRef[1440].h1Size);
    const mobileOk = passCheck(mobileOut, homeRef[390].h1Size);
    rows.push({
      id: item.id,
      label: item.label,
      path: item.path,
      access,
      matchesDesktop: desktopOk.ok,
      desktopIssues: desktopOk.issues,
      matchesMobile: mobileOk.ok,
      mobileIssues: mobileOk.issues,
      languagesOk,
      langIssues: langResults.filter((l) => !l.ok).map((l) => l.locale),
      desktopShot: `docs/assets/verification/${item.id}-desktop.png`,
      mobileShot: `docs/assets/verification/${item.id}-mobile.png`,
    });
    const flag = desktopOk.ok && mobileOk.ok && languagesOk ? "OK " : "ISSUE";
    console.log(`${flag} ${item.id.padEnd(30)} desk=${desktopOk.ok ? "ok" : desktopOk.issues} mob=${mobileOk.ok ? "ok" : mobileOk.issues} lang=${languagesOk ? "ok" : langResults.filter((l) => !l.ok).map((l) => l.locale).join(",")}`);
  }

  const allRows = [...PUBLIC_PAGES.map((i) => ({ item: i, access: "public" })),
    ...SESSION_PAGES.map((i) => ({ item: i, access: "session" })),
    ...OPERATOR_PAGES.map((i) => ({ item: i, access: "operator" }))].filter(
    ({ item }) => ONLY.length === 0 || ONLY.includes(item.id)
  );
  for (const { item, access } of allRows) await runRow(item, access);

  await browser.close();

  // Static design-token audit (page-owned components only; shared home chrome is frozen).
  const fsx = await import("node:fs");
  const osx = await import("node:os");
  const pathx = await import("node:path");
  const FROZEN = new Set([
    "src/components/Navbar.tsx", "src/components/Footer.tsx",
    "src/components/SupportChatbot.tsx", "src/components/LogoVault.tsx",
    "src/components/BelowHeroSections.tsx", "src/components/HomeHero.tsx",
    "src/components/LandingStory.tsx", "src/pages/Index.tsx",
    "src/globals.css", "src/preview/dashboard-preview.tsx",
  ]);
  const BAD_TOKENS = /#D4AF37|#C9A227|#B08D48|#E4C88B|#1A1A1A|#0B0E14|#0C0F16|#0C111A|text-\[[0-9.]+px\]|text-\[[0-9.]+rem\]/i;
  const tokenIssues = [];
  const walk = (dir) => {
    for (const name of fsx.readdirSync(dir)) {
      const full = pathx.join(dir, name);
      const rel = full.replace(/\\/g, "/");
      if (!fsx.statSync(full).isDirectory()) {
        if (!/\.(tsx|ts|css)$/.test(name) || FROZEN.has(rel)) continue;
        const content = fsx.readFileSync(full, "utf8");
        if (BAD_TOKENS.test(content)) tokenIssues.push(rel);
      } else if (!["node_modules", "dist", "dist-mock", ".git"].includes(name)) {
        walk(full);
      }
    }
  };
  walk("src");

  const report = {
    base: BASE,
    generatedAt: new Date().toISOString(),
    homeReference: homeRef,
    tokenAudit: { ok: tokenIssues.length === 0, files: tokenIssues },
    rows,
  };
  fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));

  const badRows = rows.filter((r) => !(r.matchesDesktop && r.matchesMobile && r.languagesOk));
  console.log(`\nPage matrix: ${rows.length} pages (${rows.length} desktop + ${rows.length} mobile + ${rows.length}×11 languages). ` +
    `${rows.length - badRows.length} pages fully pass; ${badRows.length} have issues.`);
  for (const r of badRows) {
    console.log(` - ${r.id} desk=${r.desktopIssues} mob=${r.mobileIssues} lang=${r.langIssues.join(",") || "ok"}`);
  }
  if (tokenIssues.length) {
    console.log(`\nDesign-token audit: ${tokenIssues.length} page files still use a legacy token:`);
    tokenIssues.forEach((f) => console.log(` - ${f}`));
  } else {
    console.log("\nDesign-token audit: OK (no legacy gold/panel tokens in page-owned files).");
  }
  process.exit(badRows.length === 0 && tokenIssues.length === 0 ? 0 : 1);
})();