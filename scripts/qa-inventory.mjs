// Route / view / modal / form inventory audit.
//
// Serves nothing itself: point BASE_URL at a served build of this repository.
// Every Supabase call is answered by a local mock through request interception,
// so no backend, key or user record is touched.
//
//   node scripts/qa-inventory.mjs             # mock build on :4322
//   BASE_URL=http://127.0.0.1:4321 node ...   # any served build
//
// Output:
//   docs/qa/inventory-report.json    machine readable, one entry per item
//   docs/assets/qa-inventory/*.png   one screenshot per screen (1440 px)
//
// Exit code 0 only when no screen or interaction reports a problem.

import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:4322";
const ONLY = process.env.ONLY || "";
const SUPABASE = "http://127.0.0.1:9999";
const OUT_JSON = process.env.OUT_JSON || "docs/qa/inventory-report.json";
const SHOT_DIR = process.env.SHOT_DIR || "docs/assets/qa-inventory";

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

// Server-shaped `phase1-config` payload: every action is read from `actions`,
// so the flat form is not enough to unlock a paid surface.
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
    {
      id: "lucid",
      name: "Lucid",
      status: "planned",
      modes: ["signals_only"],
      affiliateLinkApproved: false,
      message: "Pending provider approval.",
    },
    {
      id: "tradovate",
      name: "Tradovate",
      status: "demo_only",
      modes: ["demo", "read_only"],
      affiliateLinkApproved: false,
      message: "Demo or read-only.",
    },
  ],
  execution: { enabled: false, implemented: false },
};
const ACTIVATION_OFF = { enabled: false, firms: [], signalsPlan: null };
const ACTIVATION_ON = {
  enabled: true,
  firms: [{ id: "tradeify", name: "Tradeify", url: "https://example.com/tradeify" }],
  plan: { name: "Signals", priceCents: 35000, currency: "USD" },
};
const ACCOUNT_LINK_NONE = {
  latest: null,
  history: [],
  entitlement: { entitled: false },
  execution: PHASE1_OFF.execution,
};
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
const CUSTOMER_ACCOUNTS_EMPTY = {
  ok: true,
  accounts: [],
  payments: [],
  summary: { total: 0, active: 0, review: 0, integrations: 0 },
};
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
  // Activation flow enabled with an approved link: the "plan active" screen a
  // paying customer sees, without any database.
  activation: {
    phase1: { ...PHASE1_OFF, actions: { ...PHASE1_OFF.actions, paid_access_subscription: true } },
    activation: ACTIVATION_ON,
    accountLink: ACCOUNT_LINK_APPROVED,
    customerAccounts: CUSTOMER_ACCOUNTS_ONE,
  },
  // One real account, to review the populated account card.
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

// --- inventory -------------------------------------------------------------
// access: public | session | operator. Every entry is opened in a browser.
const PAGES = [
  { id: "home", path: "/", access: "public" },
  { id: "pricing", path: "/pricing", access: "public" },
  { id: "early-access", path: "/early-access", access: "public" },
  { id: "faq", path: "/faq", access: "public" },
  { id: "how-it-works", path: "/how-it-works", access: "public" },
  { id: "about", path: "/about", access: "public" },
  { id: "contact", path: "/contact", access: "public" },
  { id: "providers", path: "/providers", access: "public" },
  { id: "provider-disclosure", path: "/provider-disclosure", access: "public" },
  { id: "tradovate", path: "/tradovate", access: "public" },
  { id: "accounts", path: "/accounts", access: "public" },
  { id: "onboarding", path: "/onboarding", access: "public" },
  { id: "terms", path: "/terms", access: "public" },
  { id: "privacy", path: "/privacy", access: "public" },
  { id: "disclaimer", path: "/disclaimer", access: "public" },
  { id: "risk-disclosure", path: "/risk-disclosure", access: "public" },
  { id: "login", path: "/login", access: "public" },
  { id: "register", path: "/register", access: "public" },
  { id: "complete-profile", path: "/complete-profile", access: "public", signedOutRedirect: "/login" },
  { id: "reset-password", path: "/reset-password", access: "public" },
  { id: "auth-callback", path: "/auth-callback", access: "public" },
  { id: "application-received", path: "/application-received", access: "public" },
  { id: "register-application-redirect", path: "/register-application?plan=starter", access: "public" },
  { id: "not-found", path: "/this-page-does-not-exist", access: "public" },
];

const SESSION_PAGES = [
  { id: "apply", path: "/apply?plan=starter" },
  { id: "checkout", path: "/checkout?plan=starter" },
  { id: "checkout-success", path: "/checkout/success" },
  { id: "dashboard-root", path: "/dashboard" },
  { id: "dashboard-accounts", path: "/dashboard/accounts", scenario: "data" },
  { id: "dashboard-accounts-empty", path: "/dashboard/accounts", shot: false },
  { id: "dashboard-overview", path: "/dashboard/overview" },
  { id: "dashboard-activity", path: "/dashboard/activity" },
  { id: "dashboard-integrations", path: "/dashboard/integrations" },
  { id: "dashboard-provider", path: "/dashboard/provider" },
  { id: "dashboard-support", path: "/dashboard/support" },
  { id: "dashboard-profile", path: "/dashboard/profile" },
  { id: "dashboard-settings", path: "/dashboard/settings" },
  { id: "dashboard-withdrawals", path: "/dashboard/withdrawals" },
  { id: "dashboard-performance", path: "/dashboard/performance" },
  { id: "dashboard-terminal", path: "/dashboard/terminal" },
  { id: "dashboard-activation", path: "/dashboard/activation" },
  { id: "dashboard-activation-enabled", path: "/dashboard/activation", scenario: "activation" },
  { id: "dashboard-audit-log", path: "/dashboard/audit-log" },
  { id: "dashboard-account-details", path: "/dashboard/accounts/BRX-12345678", scenario: "data" },
];

// Signed out, a protected URL must send the visitor to sign in.
const SIGNED_OUT_GUARDS = ["/apply?plan=starter", "/checkout?plan=starter", "/dashboard", "/dashboard/accounts"];

const OPERATOR_PAGES = [
  ["operator-activations", "/operator/activations"],
  ["operator-payments", "/operator/payments"],
  ["operator-archive", "/operator/archive"],
];

const MOBILE_PAGES = [
  "home",
  "pricing",
  "early-access",
  "faq",
  "contact",
  "providers",
  "provider-disclosure",
  "login",
  "register",
  "accounts",
  "onboarding",
  "terms",
  "how-it-works",
];

// --- helpers ---------------------------------------------------------------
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
        crypto: {
          available: true,
          reason: null,
          networks: [
            {
              id: "BTC",
              symbol: "BTC",
              asset: "BTC",
              network: "Bitcoin",
              networkLabel: "Bitcoin",
              configured: true,
              status: "ready",
            },
          ],
        },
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
    const overflow = root.scrollWidth - root.clientWidth;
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
      // Skip intentionally hidden text (sr-only skip links, 1px clip boxes):
      // it is always "wider" than its 1px client box and is not a layout bug.
      const hidden =
        el.clientWidth <= 1 ||
        style.clip !== "auto" ||
        style.clipPath !== "none" ||
        el.className.includes?.("sr-only");
      if (
        !hidden &&
        el.scrollWidth > el.clientWidth + 2 &&
        style.overflowX !== "auto" &&
        el.children.length === 0 &&
        style.display !== "inline"
      ) {
        clipped.push(`${text.slice(0, 30)} (${el.scrollWidth}>${el.clientWidth})`);
      }
    }
    for (const img of Array.from(document.images)) {
      if (img.complete && img.naturalWidth === 0) brokenImages.push(img.currentSrc || img.src);
    }
    const headings = Array.from(document.querySelectorAll("h1")).map((h) =>
      (h.textContent || "").replace(/\s+/g, " ").trim()
    );
    return {
      title: document.title,
      lang: root.lang,
      dir: root.dir,
      overflow,
      tinyText: tinyText.slice(0, 8),
      rawKeys: rawKeys.slice(0, 8),
      brokenImages,
      clipped: clipped.slice(0, 8),
      h1: headings,
      bodyTextLength: document.body.innerText.trim().length,
      hasSupportLauncher: !!document.querySelector('[aria-label*="support chat" i]'),
    };
  });
}

const isNoise = (text) =>
  /favicon|tradingview|realtime\/v1\/websocket|ERR_CONNECTION_REFUSED/i.test(text);

async function visit(browser, item, user, { width = 1440, scenario = "default", shot = true } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 1000, deviceScaleFactor: 1 });
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !isNoise(m.text())) consoleErrors.push(m.text());
  });
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("requestfailed", (r) => {
    if (isNoise(r.url())) return;
    failedRequests.push(`${r.method()} ${r.url()} ${r.failure()?.errorText ?? ""}`);
  });
  await mockSupabase(page, user, scenario);

  let response = null;
  try {
    response = await page.goto(`${BASE}${item.path}`, { waitUntil: "networkidle2", timeout: 45000 });
  } catch (err) {
    pageErrors.push(`navigation: ${err.message}`);
  }
  await new Promise((r) => setTimeout(r, 1300));
  const info = await inspect(page);
  const finalUrl = new URL(page.url());

  if (shot) {
    fs.mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: path.join(SHOT_DIR, `${item.id}.png`), fullPage: true });
  }

  const result = {
    id: item.id,
    path: item.path,
    access: user ? (user.app_metadata.operator ? "operator" : "session") : "public",
    scenario,
    status: response ? response.status() : 0,
    finalPath: finalUrl.pathname + finalUrl.search,
    consoleErrors,
    pageErrors,
    failedRequests,
    ...info,
  };
  await page.close();
  return result;
}

async function clickByText(page, re) {
  const handles = await page.$$("button, a");
  for (const handle of handles) {
    const label = await handle.evaluate(
      (el) => `${el.getAttribute("aria-label") || ""} ${el.textContent || ""}`
    );
    if (re.test(label)) {
      await handle.click();
      return true;
    }
  }
  return false;
}

const INTERACTIONS = [
  {
    id: "modal-language-picker",
    path: "/",
    action: async (page) => {
      const ok = await clickByText(page, /^\s*EN\b/);
      await new Promise((r) => setTimeout(r, 600));
      return ok;
    },
    assert: async (page) => {
      const info = await page.evaluate(() => {
        const items = Array.from(document.querySelectorAll('[role="menuitem"]')).map((i) =>
          i.textContent.trim()
        );
        return { count: items.length, unique: new Set(items).size };
      });
      return {
        ok: info.count === 11 && info.unique === 11,
        detail: `${info.count} locales, ${info.unique} unique`,
      };
    },
  },
  {
    id: "modal-mobile-menu",
    path: "/",
    width: 390,
    action: async (page) => {
      await page.click('button[aria-controls="mobile-nav"]');
      await new Promise((r) => setTimeout(r, 400));
      return true;
    },
    assert: async (page) => {
      const open = await page.evaluate(() => !!document.querySelector("#mobile-nav"));
      await page.keyboard.press("Escape");
      await new Promise((r) => setTimeout(r, 400));
      const closed = await page.evaluate(() => !document.querySelector("#mobile-nav"));
      return { ok: open && closed, detail: `open=${open} escapeCloses=${closed}` };
    },
  },
  {
    id: "modal-avatar-menu",
    path: "/dashboard/accounts",
    access: "session",
    action: async (page) => {
      const ok = await clickByText(page, /^Profile/);
      await new Promise((r) => setTimeout(r, 600));
      return ok;
    },
    assert: async (page) => {
      const items = await page.evaluate(() =>
        Array.from(document.querySelectorAll('[role="menuitem"]')).map((i) => i.textContent.trim())
      );
      return { ok: items.length >= 4, detail: `${items.length} items: ${items.join(" | ")}` };
    },
  },
  {
    id: "view-tradovate-welcome",
    path: "/dashboard/integrations",
    access: "session",
    action: async () => true,
    assert: async (page) => {
      const text = await page.evaluate(() => document.body.innerText);
      const hasSkip = /skip for now/i.test(text);
      const hasPassword = await page.evaluate(() => !!document.querySelector('input[type="password"]'));
      return { ok: hasSkip && !hasPassword, detail: `skip=${hasSkip} passwordField=${hasPassword}` };
    },
  },
  {
    id: "modal-tradovate-connect-panel",
    path: "/dashboard/integrations",
    access: "session",
    action: async (page) => {
      const ok = await clickByText(page, /log in on tradovate/i);
      await new Promise((r) => setTimeout(r, 700));
      return ok;
    },
    assert: async (page) => {
      const hasPassword = await page.evaluate(() => !!document.querySelector('input[type="password"]'));
      const text = await page.evaluate(() => document.body.innerText);
      const demoOnly = /demo|read-only/i.test(text);
      return { ok: hasPassword && demoOnly, detail: `passwordField=${hasPassword} demoCopy=${demoOnly}` };
    },
  },
  {
    id: "form-contact-validation",
    path: "/contact",
    action: async (page) => {
      const ok = await clickByText(page, /send|submit/i);
      await new Promise((r) => setTimeout(r, 500));
      return ok;
    },
    assert: async (page) => {
      const info = await page.evaluate(() => {
        const alerts = Array.from(document.querySelectorAll('[role="alert"]')).map((a) =>
          (a.textContent || "").trim().slice(0, 80)
        );
        const toasts = Array.from(document.querySelectorAll("[data-sonner-toast]")).map((a) =>
          (a.textContent || "").trim().slice(0, 80)
        );
        return { alerts, toasts, path: location.pathname };
      });
      const messages = [...info.alerts, ...info.toasts].filter(Boolean);
      return {
        ok: messages.length > 0 && info.path === "/contact",
        detail: `${messages.length} message(s): ${messages[0] ?? "none"}`,
      };
    },
  },
  {
    id: "form-login-validation",
    path: "/login",
    action: async (page) => {
      const ok = await clickByText(page, /access account|sign in/i);
      await new Promise((r) => setTimeout(r, 500));
      return ok;
    },
    assert: async (page) => {
      const info = await page.evaluate(() => {
        const form = document.querySelector("form");
        const inputs = Array.from(document.querySelectorAll("form input"));
        return {
          valid: form ? form.checkValidity() : null,
          invalid: inputs.filter((i) => !i.checkValidity()).length,
          path: location.pathname,
        };
      });
      return { ok: info.valid === false && info.path === "/login", detail: `invalidFields=${info.invalid}` };
    },
  },
  {
    id: "form-register-validation",
    path: "/register",
    action: async (page) => {
      const ok = await clickByText(page, /create|register|continue|next/i);
      await new Promise((r) => setTimeout(r, 500));
      return ok;
    },
    assert: async (page) => {
      const info = await page.evaluate(() => {
        const form = document.querySelector("form");
        return {
          valid: form ? form.checkValidity() : null,
          invalid: form ? form.querySelectorAll("input:invalid").length : -1,
        };
      });
      return { ok: info.valid === false && info.invalid > 0, detail: `invalidFields=${info.invalid}` };
    },
  },
  {
    id: "form-apply",
    path: "/apply?plan=starter",
    access: "session",
    action: async () => true,
    assert: async (page) => {
      const inputs = await page.evaluate(() => document.querySelectorAll("form input").length);
      const plan = await page.evaluate(() => /Starter/i.test(document.body.innerText));
      return { ok: inputs > 3 && plan, detail: `${inputs} inputs, planShown=${plan}` };
    },
  },
  {
    id: "form-checkout-disabled",
    path: "/checkout?plan=starter",
    access: "session",
    action: async () => true,
    assert: async (page) => {
      const text = await page.evaluate(() => document.body.innerText);
      const closed = /not open|disabled|not accepting/i.test(text);
      const plan = /Starter/i.test(text) && /200/.test(text);
      const inputs = await page.evaluate(() => document.querySelectorAll("input").length);
      // Payments OFF -> closed notice and no fields. Payments ON -> the real form.
      const ok = plan && (closed ? inputs === 0 : inputs > 0);
      return { ok, detail: `closed=${closed} plan=${plan} inputs=${inputs}` };
    },
  },
  {
    id: "form-profile-editor",
    path: "/dashboard/profile",
    access: "session",
    action: async () => true,
    assert: async (page) => {
      const inputs = await page.evaluate(() => document.querySelectorAll("form input").length);
      return { ok: inputs > 3, detail: `${inputs} inputs` };
    },
  },
  {
    id: "view-dashboard-settings-tabs",
    path: "/dashboard/settings",
    access: "session",
    action: async (page) => {
      const tabs = await page.$$("button");
      for (const tab of tabs) {
        const label = await tab.evaluate((el) => el.textContent || "");
        if (/security/i.test(label)) {
          await tab.click();
          await new Promise((r) => setTimeout(r, 400));
          return true;
        }
      }
      return false;
    },
    assert: async (page) => {
      const text = await page.evaluate(() => document.body.innerText);
      const hasSecurity = /password|session|security/i.test(text);
      return { ok: hasSecurity, detail: `securityCopy=${hasSecurity}` };
    },
  },
  {
    id: "view-withdrawals-disabled",
    path: "/dashboard/withdrawals",
    access: "session",
    action: async () => true,
    assert: async (page) => {
      const text = await page.evaluate(() => document.body.innerText);
      const inputs = await page.evaluate(
        () => document.querySelectorAll("input, textarea, select").length
      );
      const disabled = /unavailable|not available|phase 1/i.test(text);
      return { ok: disabled && inputs === 0, detail: `notice=${disabled} inputs=${inputs}` };
    },
  },
  {
    id: "view-activation-approved",
    path: "/dashboard/activation",
    access: "session",
    scenario: "activation",
    action: async () => true,
    assert: async (page) => {
      const text = await page.evaluate(() => document.body.innerText);
      const active = /plan active|approved/i.test(text);
      const rawPlaceholder = /\[placeholder|\[tool/i.test(text);
      return { ok: active && !rawPlaceholder, detail: `planActive=${active} rawPlaceholder=${rawPlaceholder}` };
    },
  },
  {
    id: "modal-support-chat",
    path: "/",
    action: async (page) => {
      const ok = await clickByText(page, /support chat|assist/i);
      await new Promise((r) => setTimeout(r, 900));
      return ok;
    },
    assert: async (page) => {
      const dialog = await page.evaluate(() => !!document.querySelector('[role="dialog"]'));
      return { ok: dialog, detail: `dialog=${dialog}` };
    },
  },
  {
    id: "view-operator-payments",
    path: "/operator/payments",
    access: "operator",
    action: async () => true,
    assert: async (page) => {
      const text = await page.evaluate(() => document.body.innerText);
      const notFound = /page not found|404/i.test(text);
      return { ok: !notFound, detail: `notFound=${notFound} len=${text.length}` };
    },
  },
];

// --- main ------------------------------------------------------------------
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/chromium",
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});

const report = { base: BASE, generatedAt: new Date().toISOString(), pages: [], mobile: [], guards: [], interactions: [] };

for (const item of PAGES) {
  const result = await visit(browser, item, null);
  if (item.signedOutRedirect) result.redirectOk = result.finalPath.startsWith(item.signedOutRedirect);
  if (item.id === "register-application-redirect") {
    result.redirectOk = /^\/(apply|login|checkout)/.test(result.finalPath);
  }
  report.pages.push(result);
  console.log(`page  ${item.id.padEnd(32)} ${result.status} ${result.finalPath}`);
}

for (const item of SESSION_PAGES) {
  const result = await visit(browser, item, CUSTOMER, {
    scenario: item.scenario ?? "default",
    shot: item.shot !== false,
  });
  report.pages.push(result);
  console.log(`view  ${item.id.padEnd(32)} ${result.status} ${result.finalPath}`);
}

for (const [id, p] of OPERATOR_PAGES) {
  const result = await visit(browser, { id, path: p }, OPERATOR);
  report.pages.push(result);
  console.log(`op    ${id.padEnd(32)} ${result.status} ${result.finalPath}`);
}

for (const p of SIGNED_OUT_GUARDS) {
  const id = `guard-${p.replace(/[^a-z]+/gi, "-")}`;
  const result = await visit(browser, { id, path: p }, null, { shot: false });
  result.guardOk = result.finalPath.startsWith("/login");
  report.guards.push(result);
  console.log(`guard ${p.padEnd(32)} -> ${result.finalPath} ${result.guardOk ? "ok" : "ISSUE"}`);
}

for (const id of MOBILE_PAGES) {
  const item = PAGES.find((p) => p.id === id);
  if (!item) continue;
  const result = await visit(browser, { ...item, id: `${item.id}-390` }, null, {
    width: 390,
    shot: false,
  });
  report.mobile.push(result);
  console.log(`390   ${item.id.padEnd(32)} ${result.status} overflow=${result.overflow}`);
}

for (const item of ONLY === "screens" ? [] : INTERACTIONS) {
  const user = item.access === "session" ? CUSTOMER : item.access === "operator" ? OPERATOR : null;
  const page = await browser.newPage();
  await page.setViewport({ width: item.width ?? 1440, height: 1000, deviceScaleFactor: 1 });
  const consoleErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error" && !isNoise(m.text())) consoleErrors.push(m.text());
  });
  await mockSupabase(page, user, item.scenario ?? "default");
  await page.goto(`${BASE}${item.path}`, { waitUntil: "networkidle2", timeout: 45000 });
  await new Promise((r) => setTimeout(r, 900));
  let acted = true;
  let outcome;
  try {
    acted = await item.action(page);
    outcome = await item.assert(page);
  } catch (err) {
    outcome = { ok: false, detail: `interaction threw: ${err.message}` };
  }
  if (!acted && outcome.ok !== false) outcome = { ok: false, detail: "trigger not found" };
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, `${item.id}.png`), fullPage: false });
  await page.close();
  report.interactions.push({ id: item.id, path: item.path, ...outcome, consoleErrors });
  console.log(`ui    ${item.id.padEnd(32)} ${outcome.ok ? "ok" : "ISSUE"} ${outcome.detail ?? ""}`);
}

await browser.close();
fs.mkdirSync("docs/qa", { recursive: true });
fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));

const screenIssues = (list) =>
  list.filter(
    (p) =>
      p.pageErrors.length > 0 ||
      p.consoleErrors.length > 0 ||
      p.overflow > 2 ||
      p.rawKeys.length > 0 ||
      p.brokenImages.length > 0 ||
      p.status >= 400 ||
      p.redirectOk === false ||
      p.guardOk === false ||
      p.h1.length === 0
  );
const bad = [...screenIssues(report.pages), ...screenIssues(report.mobile), ...screenIssues(report.guards)];
const badInteractions = report.interactions.filter((i) => !i.ok);
console.log(
  `\nInventory: ${report.pages.length} screens + ${report.mobile.length} mobile + ${report.guards.length} guards + ` +
    `${report.interactions.length} interactions. ${bad.length} screen issue(s), ${badInteractions.length} interaction issue(s).`
);
for (const f of bad) {
  console.log(
    ` - ${f.id}: errors=${f.pageErrors.length + f.consoleErrors.length} overflow=${f.overflow} ` +
      `rawKeys=${f.rawKeys.length} images=${f.brokenImages.length} status=${f.status} h1=${f.h1.length}`
  );
}
process.exit(bad.length === 0 && badInteractions.length === 0 ? 0 : 1);
