// Authenticated provider-onboarding E2E audit with a mocked Supabase backend.
//
// Requires a served build compiled with a mock Supabase URL, e.g.
//   VITE_SUPABASE_URL=http://127.0.0.1:9999 VITE_SUPABASE_ANON_KEY=mock npm run build
//   npx vite preview --port 4321 --host 127.0.0.1
//   BASE_URL=http://127.0.0.1:4321 node scripts/e2e-provider-onboarding.mjs
//
// Covers: provider selection, connection-unavailable, signals-only, six
// consents, subscription selection, plan preservation, payment-disabled
// behaviour, dashboard panel fields, disconnect/revoke and no live access.
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL || "http://127.0.0.1:4321";
const SUPABASE = "http://127.0.0.1:9999";
const CHROME = process.env.CHROME_PATH || "/usr/bin/chromium";

let checks = 0;
let failures = 0;
const check = (name, ok, detail) => {
  if (ok) checks++;
  else {
    failures++;
    console.log(`FAIL ${name}${detail ? " :: " + detail : ""}`);
  }
};

const USER = {
  id: "11111111-1111-1111-1111-111111111111",
  aud: "authenticated",
  role: "authenticated",
  email: "provider.audit@braxelmarkets.test",
  email_confirmed_at: "2026-01-01T00:00:00Z",
  user_metadata: { full_name: "Provider Audit" },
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

const NOTICE =
  "The external provider maintains the customer account. Braxel Markets does not custody customer funds. Trading involves substantial risk of loss. Availability depends on provider approval, technical availability, account eligibility, jurisdiction and risk controls.";

const lucid = {
  id: "lucid",
  name: "Lucid",
  relationship: "external_account_provider",
  state: "planned",
  connection: "unavailable",
  availableModes: ["signals_only"],
  connectionMethods: ["none"],
  liveExecution: "disabled",
  affiliateLinkApproved: false,
  braxelProvidesAccount: false,
  explanation: "Planned. Pending provider approval. No Lucid API or commercial relationship is confirmed, so no Lucid connection or affiliate link is offered.",
};
const tradovate = {
  id: "tradovate",
  name: "Tradovate",
  relationship: "integration",
  state: "demo_only",
  connection: "demo",
  availableModes: ["demo", "signals_only"],
  connectionMethods: ["demo_credentials"],
  liveExecution: "disabled",
  affiliateLinkApproved: false,
  braxelProvidesAccount: false,
  explanation: "Demo only. Connects to the provider demo environment. No live orders and no real funds. Live execution is disabled.",
};
const other = {
  id: "other",
  name: "Other providers",
  relationship: "unlisted",
  state: "not_supported",
  connection: "unavailable",
  availableModes: ["signals_only"],
  connectionMethods: ["none"],
  liveExecution: "disabled",
  affiliateLinkApproved: false,
  braxelProvidesAccount: false,
  explanation: "Not supported. Braxel does not claim support for every broker. An unlisted provider cannot be connected; signals-only access is available.",
};
const providerConfig = {
  notice: NOTICE,
  states: ["supported", "planned", "not_supported", "integration_unavailable", "demo_only", "read_only", "signals_only", "live_execution_disabled"],
  providers: [lucid, tradovate, other],
  modes: [
    { id: "disabled", state: "integration_unavailable", available: true, explanation: "The integration is switched off. No provider call is made." },
    { id: "demo", state: "demo_only", available: true, explanation: "Provider demo environment. No live orders and no real funds." },
    { id: "read_only", state: "read_only", available: false, explanation: "Reads account data and performance. Cannot place, modify or cancel orders." },
    { id: "signals_only", state: "signals_only", available: true, explanation: "Braxel publishes signals. The customer acts in their own account." },
    { id: "live_execution_disabled", state: "live_execution_disabled", available: false, explanation: "Live execution is disabled by default and rejected server-side." },
  ],
  execution: { enabled: false, implemented: false },
};

let onboarding = null;
let scenario = null;

const jsonHeaders = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "content-range",
};

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000 });
const consoleErrors = [];
page.on("console", (m) => { if (m.type() === "error" && !/realtime\/v1\/websocket/.test(m.text())) consoleErrors.push(m.text()); });
page.on("pageerror", (e) => consoleErrors.push("pageerror: " + e.message));

await page.evaluateOnNewDocument((session) => {
  try { localStorage.setItem("braxel-auth-session", JSON.stringify(session)); } catch {}
}, SESSION);

await page.setRequestInterception(true);
page.on("request", async (req) => {
  const url = req.url();
  if (!url.startsWith(SUPABASE)) return req.continue();
  if (req.method() === "OPTIONS") return req.respond({ status: 204, headers: jsonHeaders, body: "" });
  const u = url.replace(SUPABASE, "");
  const body = (obj, status = 200) => req.respond({ status, headers: jsonHeaders, body: JSON.stringify(obj) });

  if (u.startsWith("/auth/v1/user")) return body(USER);
  if (u.startsWith("/auth/v1/token")) return body(SESSION);
  if (u.startsWith("/auth/v1/logout")) return req.respond({ status: 204, body: "" });
  if (u.startsWith("/functions/v1/phase1-config")) {
    return body({ phase: 1, actions: { paid_access_subscription: false }, tradingModes: { availableModes: ["disabled", "demo", "read_only", "signals_only"] }, tradovate: { mode: "demo" } });
  }
  if (u.startsWith("/functions/v1/provider-config")) return body(providerConfig);
  if (u.startsWith("/functions/v1/provider-onboarding")) {
    if (req.method() === "GET") {
      if (scenario === "demo" || scenario === "read_only" || scenario === "signals") {
        const mode = scenario === "demo" ? "demo" : scenario === "read_only" ? "read_only" : "signals_only";
        const status = scenario === "demo" ? "demo_connected" : scenario === "read_only" ? "read_only_connected" : "provider_approval_pending";
        const permissions = scenario === "demo" ? ["read_account", "read_fills", "read_performance"] : scenario === "read_only" ? ["read_account", "read_fills", "read_performance", "read_positions"] : ["signals"];
        const mocked = {
          id: "mock-onboarding", providerId: "tradovate", providerName: "Tradovate", status, mode,
          connectionMethod: scenario === "signals" ? "none" : "demo_credentials", grantedPermissions: permissions,
          lastSyncAt: scenario === "signals" ? null : "2026-12-20T12:00:00.000Z", connectedAt: scenario === "signals" ? null : "2026-12-20T11:00:00.000Z",
          disconnectedAt: null, consentsAccepted: true, consentVersion: "phase1-draft-2026-12", planId: "starter", updatedAt: new Date().toISOString(),
        };
        return body({ ok: true, onboarding: mocked, provider: tradovate, execution: { enabled: false, implemented: false } });
      }
      return body({ ok: true, onboarding, provider: onboarding ? (onboarding.providerId === "lucid" ? lucid : tradovate) : null, execution: { enabled: false, implemented: false } });
    }
    let payload = {};
    try { payload = JSON.parse(req.postData() || "{}"); } catch {}
    if (payload.action === "select_provider") {
      const provider = payload.providerId === "tradovate" ? tradovate : lucid;
      onboarding = {
        id: "mock-onboarding", providerId: provider.id, providerName: provider.name,
        status: provider.state === "planned" ? "provider_approval_pending" : "not_connected",
        mode: provider.state === "planned" ? "signals_only" : "disabled",
        connectionMethod: "none", grantedPermissions: provider.state === "planned" ? ["signals"] : [],
        lastSyncAt: null, connectedAt: null, disconnectedAt: null, consentsAccepted: false,
        consentVersion: "phase1-draft-2026-12", planId: null, updatedAt: new Date().toISOString(),
      };
      return body({ ok: true, onboarding, provider });
    }
    if (payload.action === "accept_consents") {
      const valid = ["terms", "privacy", "risk_disclosure", "provider_terms", "connection_authorization", "trading_risk"].every((k) => payload.consents?.[k] === true);
      if (!valid) return body({ error: "consents_required" }, 400);
      onboarding = { ...onboarding, consentsAccepted: true };
      return body({ ok: true, onboarding, provider: lucid });
    }
    if (payload.action === "connect") {
      return body({ ok: false, error: "planned", message: lucid.explanation, execution: { enabled: false, implemented: false } }, 409);
    }
    if (payload.action === "disconnect") {
      onboarding = { ...onboarding, status: "disconnected", mode: "disabled", grantedPermissions: [], disconnectedAt: new Date().toISOString() };
      return body({ ok: true, onboarding, provider: lucid });
    }
    if (payload.action === "select_plan") {
      onboarding = { ...onboarding, planId: payload.planId };
      return body({ ok: true, onboarding, provider: lucid });
    }
    return body({ error: "unknown_action" }, 400);
  }
  if (u.startsWith("/functions/v1/payment-status")) return body({ ok: true, lifecycle: "created", next_action: "none", processing: false, activation: null, payment: null });
  if (u.startsWith("/functions/v1/customer-accounts")) return body({ ok: true, accounts: [], payments: [], summary: {} });
  if (u.startsWith("/functions/v1/tradovate-status")) return body({ enabled: false, integrations: [] });
  if (u.startsWith("/functions/v1/activation-config")) return body({ enabled: false, firms: [] });
  if (u.startsWith("/rest/v1/profiles")) return body([{ id: USER.id, first_name: "Provider", last_name: "Audit", profile_completed: true }]);
  if (u.startsWith("/rest/v1/")) return body([]);
  return body({});
});

const goto = async (path) => {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 900));
};
const text = () => page.evaluate(() => document.body.innerText);

// 1. Provider selection.
await goto("/onboarding");
let t = await text();
check("onboarding opens on provider selection", /Select a supported provider/i.test(t));
check("onboarding shows Lucid planned", /Provider planned/i.test(t));
check("onboarding shows Tradovate demo only", /Demo only/i.test(t));
check("onboarding states we do not claim every broker", /does not claim support for every broker/i.test(t));
check("onboarding shows the exact notice", t.includes(NOTICE));
await page.click('[data-provider-option="lucid"]');
await new Promise((r) => setTimeout(r, 700));

// 2. Connection unavailable (planned provider).
t = await text();
check("connection step shows unavailable", /Connection unavailable/i.test(t));
check("connection step says nothing was connected", /Nothing will be connected/i.test(t));
check("connection step never asks for a password", !/type="password"/.test(await page.content()));
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll("button")).find((el) => /Continue with/i.test(el.textContent || ""));
  b?.click();
});
await new Promise((r) => setTimeout(r, 500));

// 3. Six consents.
t = await text();
check("consents step lists six confirmations", (await page.$$("[data-consent]")).length === 6);
const acceptDisabled = await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll("button")).find((el) => /Accept and continue/i.test(el.textContent || ""));
  return b ? b.disabled : null;
});
check("accept is disabled until all consents are given", acceptDisabled === true);
for (const key of ["terms", "privacy", "risk_disclosure", "provider_terms", "connection_authorization", "trading_risk"]) {
  await page.click(`[data-consent="${key}"]`);
}
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll("button")).find((el) => /Accept and continue/i.test(el.textContent || ""));
  b?.click();
});
await new Promise((r) => setTimeout(r, 700));

// 4. Subscription + plan preservation + payment-disabled.
t = await text();
check("subscription step explains what is paid for", /not an investment, deposit, managed capital/i.test(t));
check("subscription step states the provider limitation", /Features that are unavailable for your provider are disabled/i.test(t));
check("subscription step offers cancellation/refund path", /Cancellation and refunds/i.test(t));
check("paid checkout is disabled", /Paid checkout is disabled/i.test(t));
await page.click('[data-plan="starter"]');
await new Promise((r) => setTimeout(r, 400));
const planHref = await page.evaluate(() => {
  const a = Array.from(document.querySelectorAll("a")).find((el) => /Request access/i.test(el.textContent || ""));
  return a?.getAttribute("href") || null;
});
check("plan is preserved into the access request", planHref === "/contact?topic=early-access&plan=starter", planHref);

// 5. Summary + no fake data.
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll("button")).find((el) => /Review summary/i.test(el.textContent || ""));
  b?.click();
});
await new Promise((r) => setTimeout(r, 500));
t = await text();
check("summary lists available features", /Available features/i.test(t));
check("summary lists disabled features", /Disabled features/i.test(t));
check("summary disables live execution", /Live execution is disabled/i.test(t));
check("summary shows no P&L or balance", !/P&L:\s*\d|\bBalance:\s*\$/.test(t));

// 6. Dashboard provider panel.
await goto("/dashboard/provider");
t = await text();
check("dashboard panel shows the provider name", /Lucid/.test(t));
check("dashboard panel shows pending provider approval", /Pending provider approval/i.test(t));
check("dashboard panel shows signals-only mode", /Signals-only/i.test(t));
check("dashboard panel shows granted permissions", /Signals/i.test(t));
check("dashboard panel shows last synchronization", /Last synchronization/i.test(t));
check("dashboard panel shows subscription", /Platform Access/i.test(t));
check("dashboard panel shows disabled features", /Live execution/i.test(t));
check("dashboard panel offers disconnect", /Disconnect/i.test(t));
check("dashboard panel shows no fake balance", !/\bBalance:\s*\$|\bP&L:\s*\d/.test(t));

const disconnectBtn = await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll("button")).find((el) => /^Disconnect$/i.test((el.textContent || "").trim()));
  return Boolean(b);
});
check("disconnect action is rendered", disconnectBtn);
await page.evaluate(() => {
  const b = Array.from(document.querySelectorAll("button")).find((el) => /^Disconnect$/i.test((el.textContent || "").trim()));
  b?.click();
});
await new Promise((r) => setTimeout(r, 900));
t = await text();
check("disconnect revokes access", /Disconnected/i.test(t));
check("disconnect removes permissions", /No account permissions granted/i.test(t));

// 7. Demo, read-only and signals-only dashboard states.
scenario = "demo";
await goto("/dashboard/provider");
t = await text();
check("demo state shows connected in demo mode", /Connected in demo mode/i.test(t));
check("demo state shows the demo mode", /\bDemo\b/.test(t));
check("demo state shows read permissions", /Read account data/i.test(t));
check("demo state shows a real last synchronization", /Last synchronization/i.test(t) && /2026/.test(t));
check("demo state offers disconnect", /Disconnect/i.test(t));

scenario = "read_only";
await goto("/dashboard/provider");
t = await text();
check("read-only state shows connected read-only", /Connected read-only/i.test(t));
check("read-only state shows read-only mode", /Read-only/i.test(t));
check("read-only state shows read positions", /Read positions/i.test(t));

scenario = "signals";
await goto("/dashboard/provider");
t = await text();
check("signals-only state shows pending approval", /Pending provider approval/i.test(t));
check("signals-only state shows signals permission", /Signals/i.test(t));
check("signals-only state shows no read permissions", !/Read account data/i.test(t));
check("no state enables live execution", /Live execution/i.test(t) && !/Place order|Live trading enabled/i.test(t));

check("no console errors", consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));

await browser.close();
console.log(`\nProvider onboarding E2E: ${checks} checks, ${failures} failure(s)`);
if (failures > 0) process.exit(1);
