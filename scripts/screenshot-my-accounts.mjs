// Headless proof of the redesigned "My Accounts" experience: premium empty
// state, a single featured card, and a clean multi-account row, on desktop and
// mobile. Uses a mocked Supabase + `customer-accounts` response; no backend.
//
// Run: node scripts/screenshot-my-accounts.mjs  (BASE_URL points at a served build)
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:4321";
const SUPABASE = "http://127.0.0.1:9999";
const OUT_DIR = process.env.OUT_DIR || new URL("../docs/assets/", import.meta.url).pathname;

const USER = {
  id: "11111111-1111-1111-1111-111111111111",
  aud: "authenticated",
  role: "authenticated",
  email: "client@braxelmarkets.test",
  email_confirmed_at: "2026-01-01T00:00:00Z",
  user_metadata: { full_name: "Avery Client" },
  app_metadata: { provider: "email" },
  created_at: "2026-01-01T00:00:00Z",
};
const SESSION = {
  access_token: "mock-access-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "mock-refresh-token",
  user: USER,
};

const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "content-range",
};

function account(overrides) {
  return {
    key: "acct:BRX-XXXXXXXX",
    paymentId: "pay-1",
    planActivationId: "pa-1",
    accountLinkId: null,
    serviceId: null,
    accountId: "BRX-XXXXXXXX",
    planKey: "professional",
    planName: "Professional",
    amountCents: 35000,
    currency: "USD",
    purchasedAt: "2026-11-01T12:00:00Z",
    lastUpdated: "2026-11-02T12:00:00Z",
    method: "crypto",
    paymentStatus: "manual_review",
    activationStatus: "not_started",
    accountStatus: "pending",
    integrationStatus: "not_connected",
    nextAction: "await_manual_review",
    lifecycle: [],
    pendingPurchase: true,
    ...overrides,
  };
}

const empty = { ok: true, accounts: [], payments: [], summary: { total: 0, active: 0, pending: 0, attention: 0, totalPaidCents: 0, currency: "USD" } };
const one = {
  ok: true,
  accounts: [account({})],
  payments: [{ id: "pay-1", planName: "Professional", method: "crypto", amountCents: 35000, currency: "USD", status: "manual_review", createdAt: "2026-11-01T12:00:00Z", updatedAt: "2026-11-01T12:00:00Z", reference: "REF-9F2A71", accountId: "BRX-XXXXXXXX" }],
  summary: { total: 1, active: 0, pending: 1, attention: 1, totalPaidCents: 0, currency: "USD" },
};
const multi = {
  ok: true,
  accounts: [
    account({ key: "acct:BRX-A1B2C3D4", accountId: "BRX-A1B2C3D4", planKey: "professional", planName: "Professional", paymentStatus: "confirmed", activationStatus: "activated", accountStatus: "active", integrationStatus: "read_only", nextAction: "none", pendingPurchase: false, paymentId: "pay-a" }),
    account({ key: "acct:BRX-E5F6G7H8", accountId: "BRX-E5F6G7H8", planKey: "starter", planName: "Starter", amountCents: 20000, paymentStatus: "pending", activationStatus: "not_started", accountStatus: "pending", integrationStatus: "not_connected", nextAction: "complete_payment", pendingPurchase: true, paymentId: "pay-b" }),
    account({ key: "acct:BRX-J9K0L1M2", accountId: "BRX-J9K0L1M2", planKey: "growth", planName: "Growth", amountCents: 90000, paymentStatus: "manual_review", activationStatus: "pending", accountStatus: "activation_pending", integrationStatus: "not_connected", nextAction: "await_manual_review", pendingPurchase: false, paymentId: "pay-c" }),
  ],
  payments: [
    { id: "pay-a", planName: "Professional", method: "crypto", amountCents: 35000, currency: "USD", status: "confirmed", createdAt: "2026-10-20T10:00:00Z", updatedAt: "2026-10-20T10:00:00Z", reference: "REF-A1B2C3", accountId: "BRX-A1B2C3D4" },
    { id: "pay-b", planName: "Starter", method: "wise", amountCents: 20000, currency: "USD", status: "pending", createdAt: "2026-11-02T10:00:00Z", updatedAt: "2026-11-02T10:00:00Z", reference: "REF-D4E5F6", accountId: "BRX-E5F6G7H8" },
    { id: "pay-c", planName: "Growth", method: "crypto", amountCents: 90000, currency: "USD", status: "manual_review", createdAt: "2026-11-03T10:00:00Z", updatedAt: "2026-11-03T10:00:00Z", reference: "REF-G7H8I9", accountId: "BRX-J9K0L1M2" },
  ],
  summary: { total: 3, active: 1, pending: 2, attention: 1, totalPaidCents: 35000, currency: "USD" },
};

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/chromium",
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});

fs.mkdirSync(OUT_DIR, { recursive: true });

async function shoot(name, payload, viewport, route = "/dashboard", capture = true) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument((session) => {
    try { localStorage.setItem("braxel-auth-session", JSON.stringify(session)); } catch {}
  }, SESSION);
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith(SUPABASE)) return req.continue();
    if (req.method() === "OPTIONS") return req.respond({ status: 204, headers, body: "" });
    const u = url.replace(SUPABASE, "");
    const body = (obj, status = 200) => req.respond({ status, headers, body: JSON.stringify(obj) });
    if (u.startsWith("/auth/v1/user")) return body(USER);
    if (u.startsWith("/auth/v1/token")) return body(SESSION);
    if (u.startsWith("/auth/v1/logout")) return req.respond({ status: 204, body: "" });
    if (u.startsWith("/functions/v1/customer-accounts")) return body(payload);
    if (u.startsWith("/functions/v1/tradovate-status")) return body({ enabled: true, welcome: { show: false, skipped: true }, integrations: [] });
    if (u.startsWith("/functions/v1/payment-status")) return body({
      ok: true,
      lifecycle: "manual_review",
      next_action: "await_manual_review",
      processing: false,
      activation: null,
      payment: {
        id: "pay-c",
        status: "pending_manual",
        status_raw: "pending_manual",
        plan_id: "growth",
        plan_name: "Growth",
        amount_cents: 90000,
        currency: "USD",
        network: null,
        method: "crypto",
        reference: "REF-G7H8I9",
        expires_at: null,
        is_test: false,
        created_at: "2026-11-03T10:00:00Z",
        updated_at: "2026-11-03T10:00:00Z",
        confirmed_at: null,
      },
    });
    if (u.startsWith("/functions/v1/account-link")) return body({ ok: true, execution: { enabled: false, implemented: false } });
    if (u.startsWith("/rest/v1/profiles")) return body([{ id: USER.id, first_name: "Avery", last_name: "Client", profile_completed: true, kyc_status: null }]);
    return body([]);
  });
  await page.goto(`${BASE}${route}`, { waitUntil: "networkidle2", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 2500));
  if (capture) await page.screenshot({ path: `${OUT_DIR}/${name}.png`, fullPage: true });
  const dims = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  console.log(`OVERFLOW ${name}:`, dims.scrollWidth > dims.innerWidth, dims);
  const text = await page.evaluate(() => document.body.innerText);
  await page.close();
  return text;
}

const desktop = { width: 1440, height: 1000, deviceScaleFactor: 2 };
const mobile = { width: 390, height: 844, deviceScaleFactor: 2 };

const emptyText = await shoot("my-accounts-empty-desktop", empty, desktop, "/dashboard/accounts");
const oneText = await shoot("my-accounts-one-desktop", one, desktop, "/dashboard/accounts");
const multiText = await shoot("my-accounts-multi-desktop", multi, desktop, "/dashboard/accounts");
const emptyMobile = await shoot("my-accounts-empty-mobile", empty, mobile, "/dashboard/accounts");
const multiMobile = await shoot("my-accounts-multi-mobile", multi, mobile, "/dashboard/accounts");
const overviewText = await shoot("my-accounts-overview-desktop", multi, desktop, "/dashboard/overview");
const activityText = await shoot("my-accounts-activity-desktop", multi, desktop, "/dashboard/activity");
const activityMobile = await shoot("my-accounts-activity-mobile", multi, mobile, "/dashboard/activity");
const integrationsText = await shoot("my-accounts-integrations-desktop", multi, desktop, "/dashboard/integrations");
const supportText = await shoot("my-accounts-support-desktop", multi, desktop, "/dashboard/support");
const detailsText = await shoot("my-accounts-details-desktop", multi, desktop, "/dashboard/accounts/BRX-A1B2C3D4");
const detailsMobile = await shoot("my-accounts-details-mobile", multi, mobile, "/dashboard/accounts/BRX-A1B2C3D4");
for (const width of [1280, 1024, 768, 375]) {
  const vp = { width, height: 900, deviceScaleFactor: 1 };
  await shoot(`check-${width}-accounts`, multi, vp, "/dashboard/accounts", false);
  await shoot(`check-${width}-activity`, multi, vp, "/dashboard/activity", false);
  await shoot(`check-${width}-details`, multi, vp, "/dashboard/accounts/BRX-A1B2C3D4", false);
}

console.log("empty has 'No accounts yet':", /No accounts yet/i.test(emptyText));
console.log("one shows Professional:", /professional/i.test(oneText));
console.log("one shows 'Payment under review':", /Payment under review/i.test(oneText));
console.log("one shows 'Account pending':", /Account pending/i.test(oneText));
console.log("one shows 'Integration not connected':", /Integration not connected/i.test(oneText));
console.log("one shows 'Open account':", /Open account/i.test(oneText));
console.log("multi shows all three plans:", /professional/i.test(multiText) && /starter/i.test(multiText) && /growth/i.test(multiText));
console.log("home has no payment activity panel:", !/Payment activity/i.test(multiText));
console.log("home has no integrations panel:", !/Read-only/i.test(multiText) || !/Tradovate/i.test(multiText));
console.log("overview shows domain links:", /Sections/i.test(overviewText) && /My Accounts/i.test(overviewText));
console.log("activity route shows history:", /Activity/i.test(activityText) && /PAYMENT STATUS/i.test(activityText));
console.log("integrations route shows Tradovate:", /Tradovate/i.test(integrationsText));
console.log("support route shows support:", /Support/i.test(supportText));
console.log("details route shows lifecycle:", /Account lifecycle/i.test(detailsText));
console.log("mobile empty has 'No accounts yet':", /No accounts yet/i.test(emptyMobile));
console.log("mobile multi shows plans:", /professional/i.test(multiMobile) && /growth/i.test(multiMobile));
console.log("mobile activity shows history:", /Activity/i.test(activityMobile));
console.log("mobile details shows lifecycle:", /Account lifecycle/i.test(detailsMobile));
console.log("OUT", OUT_DIR);

await browser.close();
