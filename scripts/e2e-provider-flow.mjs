// Phase 1 provider-flow E2E audit. Requires a served production build and
// puppeteer-core:
//   npm install --no-save puppeteer-core
//   npx vite preview --port 4321 --host 127.0.0.1
//   BASE_URL=http://127.0.0.1:4321 node scripts/e2e-provider-flow.mjs
//
// Audits the compatibility screen and the protected onboarding route at mobile
// (390 px) and desktop (1440 px): all eight compatibility states, the exact
// provider notice, no unsupported-broker claim, no horizontal overflow, no
// console errors and a protected dashboard route.
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL || "http://127.0.0.1:4321";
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

const NOTICE =
  "The external provider maintains the customer account. Braxel Markets does not custody customer funds. Trading involves substantial risk of loss. Availability depends on provider approval, technical availability, account eligibility, jurisdiction and risk controls.";

const FORBIDDEN = [
  "any broker",
  "all brokers",
  "guaranteed approval",
  "live trading available",
  "Invest Now",
  "Start Earning",
  "Fund Your Account",
  "Managed Capital",
  "Guaranteed Profits",
];

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

for (const width of [390, 1440]) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));

  // 1. Provider compatibility screen.
  await page.goto(`${BASE}/providers`, { waitUntil: "networkidle0" });
  await page.waitForSelector('[data-provider="lucid"]', { timeout: 15000 }).catch(() => null);
  const text = await page.evaluate(() => document.body.innerText);
  const stateCount = await page.$$eval("[data-compat-state]", (nodes) => nodes.length);
  const providerCount = await page.$$eval("[data-provider]", (nodes) => nodes.length);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );

  check(`[${width}] compatibility screen renders all eight states`, stateCount === 8, String(stateCount));
  check(`[${width}] compatibility screen lists three providers`, providerCount === 3, String(providerCount));
  check(`[${width}] compatibility screen shows the exact notice`, text.includes(NOTICE));
  check(`[${width}] compatibility screen does not claim every broker`, text.includes("does not claim support for every broker"));
  check(`[${width}] compatibility screen shows Lucid as planned`, text.toLowerCase().includes("planned"));
  const lower = text.toLowerCase();
  check(`[${width}] compatibility screen shows demo only`, lower.includes("demo only"));
  check(`[${width}] compatibility screen shows read-only`, lower.includes("read-only"));
  check(`[${width}] compatibility screen shows signals-only`, lower.includes("signals-only"));
  check(`[${width}] compatibility screen shows live execution disabled`, lower.includes("live execution disabled"));
  check(`[${width}] compatibility screen has no horizontal overflow`, !overflow);
  for (const phrase of FORBIDDEN) {
    check(`[${width}] compatibility screen avoids "${phrase}"`, !text.toLowerCase().includes(phrase.toLowerCase()));
  }

  // 2. Protected onboarding route.
  await page.goto(`${BASE}/onboarding`, { waitUntil: "networkidle0" });
  const onboardingText = await page.evaluate(() => document.body.innerText);
  const onboardingUrl = page.url();
  const protectedOnboarding =
    onboardingUrl.includes("/login") ||
    /Provider onboarding is unavailable in this build/i.test(onboardingText) ||
    /Checking your session/i.test(onboardingText);
  check(`[${width}] onboarding is protected or honestly unavailable`, protectedOnboarding, onboardingUrl);
  check(`[${width}] onboarding never asks for a broker password`, !/broker password/i.test(onboardingText) || /never asks for a broker password/i.test(onboardingText));
  const onboardingOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  check(`[${width}] onboarding has no horizontal overflow`, !onboardingOverflow);

  // 3. Protected dashboard provider route.
  await page.goto(`${BASE}/dashboard/provider`, { waitUntil: "networkidle0" });
  const dashboardText = await page.evaluate(() => document.body.innerText);
  const dashboardUrl = page.url();
  const protectedDashboard =
    dashboardUrl.includes("/login") ||
    /Dashboard unavailable/i.test(dashboardText) ||
    /Checking your session/i.test(dashboardText);
  check(`[${width}] dashboard provider route is protected`, protectedDashboard, dashboardUrl);
  check(`[${width}] dashboard provider route never shows a fake balance`, !/\$\s?\d{1,3}(,\d{3})*(\.\d{2})?/.test(dashboardText));

  check(`[${width}] no console errors`, consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));
  await page.close();
}

// 4. Homepage links the compatibility screen.
const home = await browser.newPage();
await home.setViewport({ width: 1440, height: 900 });
await home.goto(`${BASE}/`, { waitUntil: "networkidle0" });
const homeLinks = await home.$$eval('a[href="/providers"]', (nodes) => nodes.length);
check("homepage links the provider compatibility screen", homeLinks > 0);
await home.close();

await browser.close();

console.log(`\nProvider flow E2E: ${checks} checks, ${failures} failure(s)`);
if (failures > 0) process.exit(1);
