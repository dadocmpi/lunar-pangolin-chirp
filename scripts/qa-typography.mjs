#!/usr/bin/env node
/**
 * Typography & sizing QA.
 *
 * Serves nothing: point it at an already-served build.
 *   BASE_URL=http://127.0.0.1:12000 node scripts/qa-typography.mjs
 *
 * Checks, for every route at 1920/1440/1024/768/390:
 *  - no horizontal overflow
 *  - no text below 12px, body text (p/li/td) below 14px
 *  - inputs/selects/textareas at 16px on mobile
 *  - no clipped text (scrollWidth > clientWidth with hidden overflow)
 *  - one size per heading role across pages (h1/h2/h3)
 *  - no console errors or failed requests
 * And, for de/ru/ar/he, the same overflow/clipping checks at 1440 and 390.
 */
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL || "http://127.0.0.1:12000";
const CHROME = process.env.CHROME_PATH || "/usr/bin/chromium";
const WIDTHS = [1920, 1440, 1024, 768, 390];
const LOCALES = ["de", "ru", "ar", "he"];

const ROUTES = [
  "/", "/pricing", "/how-it-works", "/faq", "/about", "/contact", "/early-access",
  "/providers", "/provider-disclosure", "/accounts", "/tradovate", "/onboarding",
  "/login", "/register", "/complete-profile", "/checkout", "/checkout/success",
  "/terms", "/privacy", "/risk-disclosure", "/disclaimer", "/reset-password",
  "/dashboard/accounts", "/dashboard/activity", "/dashboard/integrations", "/no-such-page",
];

const MOCK_SESSION = {
  access_token: "qa-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  refresh_token: "qa-refresh",
  user: { id: "00000000-0000-4000-8000-000000000001", email: "qa@example.com", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: { full_name: "QA Tester" } },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = { overflow: [], smallText: [], bodyText: [], fields: [], clipped: [], console: [], failed: [], headings: {}, errors: [] };

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
});

async function measure(page, route, width, locale) {
  const label = `${route} @${width}${locale !== "en" ? " " + locale : ""}`;
  const consoleErrors = [];
  const failedReqs = [];
  const onConsole = (m) => { if (m.type() === "error" && !/WebSocket|Realtime|sheriff/i.test(m.text())) consoleErrors.push(m.text().slice(0, 140)); };
  const onFail = (r) => { if (!/WebSocket|Realtime|sheriff/i.test(r.url())) failedReqs.push(r.url().slice(0, 90)); };
  page.on("console", onConsole);
  page.on("requestfailed", onFail);

  const url = `${BASE}${route}${locale !== "en" ? (route.includes("?") ? "&" : "?") + "lng=" + locale : ""}`;
  try {
    await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 });
  } catch (e) {
    results.errors.push(`${label}: navigation ${String(e).slice(0, 80)}`);
  }
  await sleep(700);

  const data = await page.evaluate(() => {
    const out = { overflow: 0, small: [], body: [], fields: [], clipped: [], headings: {} };
    out.overflow = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const skip = (el) => el.closest("svg, .recharts-wrapper, [aria-hidden='true'], script, style");
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      // 1px-wide boxes are visually-hidden helpers (skip link, live regions).
      if (r.width <= 1 || r.height <= 1) return false;
      return cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05;
    };
    const textEls = [...document.querySelectorAll("p,li,td,th,span,a,label,button,div,h1,h2,h3,h4,h5,h6,small,figcaption,dt,dd,input,textarea,select")];
    for (const el of textEls) {
      if (skip(el) || !visible(el)) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
      if (!own) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const tag = el.tagName.toLowerCase();
      const txt = (el.textContent || "").trim().slice(0, 40);
      if (fs < 11.5) out.small.push(`${tag} ${fs}px "${txt}"`);
      if (["h1", "h2", "h3"].includes(tag) && !out.headings[tag]) out.headings[tag] = Math.round(fs * 10) / 10;
      const cs = getComputedStyle(el);
      // A caption explicitly marked with the meta role (t-small/t-label) is
      // allowed below body size; every other paragraph must stay readable.
      const metaRole = el.closest(".t-small, .t-label");
      if (["p", "li", "td", "dd", "blockquote"].includes(tag) && fs < 13.5 && cs.textTransform !== "uppercase" && !(metaRole && fs >= 11.5)) {
        out.body.push(`${tag} ${fs}px "${txt}"`);
      }
      if (el.scrollWidth > el.clientWidth + 2 && ["hidden", "clip"].includes(cs.overflowX) && txt.length > 3) {
        out.clipped.push(`${tag} "${txt}" (${el.clientWidth}<${el.scrollWidth})`);
      }
    }
    for (const el of document.querySelectorAll("input,textarea,select")) {
      if (!visible(el)) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      out.fields.push(`${el.tagName.toLowerCase()} ${fs}px`);
    }
    return out;
  });

  if (data.overflow > 1) results.overflow.push(`${label}: ${data.overflow}px`);
  if (data.small.length) results.smallText.push(`${label}: ${data.small.slice(0, 4).join(" | ")}`);
  if (data.body.length) results.bodyText.push(`${label}: ${data.body.slice(0, 4).join(" | ")}`);
  if (width === 390) {
    const bad = data.fields.filter((f) => parseFloat(f.split(" ")[1]) < 16);
    if (bad.length) results.fields.push(`${label}: ${[...new Set(bad)].join(", ")}`);
  }
  if (data.clipped.length) results.clipped.push(`${label}: ${data.clipped.slice(0, 3).join(" | ")}`);
  if (consoleErrors.length) results.console.push(`${label}: ${consoleErrors[0]}`);
  if (failedReqs.length) results.failed.push(`${label}: ${failedReqs[0]}`);

  for (const [tag, size] of Object.entries(data.headings)) {
    (results.headings[`${tag}@${width}`] ||= new Map()).set(label, size);
  }
  page.off("console", onConsole);
  page.off("requestfailed", onFail);
}

async function newPage(width) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  await page.evaluateOnNewDocument((s) => {
    try { localStorage.setItem("braxel-auth-session", JSON.stringify(s)); } catch {}
  }, MOCK_SESSION);
  return page;
}

for (const width of WIDTHS) {
  const page = await newPage(width);
  for (const route of ROUTES) await measure(page, route, width, "en");
  await page.close();
}

for (const locale of LOCALES) {
  for (const width of [1440, 390]) {
    const page = await newPage(width);
    for (const route of ["/", "/pricing", "/faq", "/contact", "/providers", "/onboarding"]) {
      await measure(page, route, width, locale);
    }
    await page.close();
  }
}

await browser.close();

// Heading role consistency: one size per role across every page.
const headingReport = [];
for (const [tag, map] of Object.entries(results.headings)) {
  const hist = new Map();
  for (const v of map.values()) hist.set(v, (hist.get(v) || 0) + 1);
  const parts = [...hist.entries()].sort((a, b) => b[1] - a[1]).map(([v, n]) => `${v}px x${n}`);
  headingReport.push(`${tag}: ${parts.join(", ")}`);
  if (hist.size > 1) {
    const mode = [...hist.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const odd = [...map.entries()].filter(([, v]) => v !== mode).slice(0, 4);
    headingReport.push(`   not ${mode}px: ${odd.map(([k, v]) => `${k}=${v}px`).join(", ")}`);
  }
}

const section = (title, arr) => {
  console.log(`\n${title}: ${arr.length ? "FAIL (" + arr.length + ")" : "ok"}`);
  arr.slice(0, 12).forEach((x) => console.log("  - " + x));
};
console.log("Routes:", ROUTES.length, "widths:", WIDTHS.join("/"), "+ de/ru/ar/he at 1440/390");
section("Horizontal overflow", results.overflow);
section("Text below 12px", results.smallText);
section("Body text below 14px", results.bodyText);
section("Mobile fields below 16px", results.fields);
section("Clipped text", results.clipped);
section("Console errors", results.console);
section("Failed requests", results.failed);
section("Navigation errors", results.errors);
console.log("\nHeading role sizes:");
headingReport.forEach((l) => console.log("  " + l));

const failCount = ["overflow", "smallText", "bodyText", "fields", "clipped", "console", "failed", "errors"].reduce((n, k) => n + results[k].length, 0);
console.log(`\nTypography QA: ${failCount === 0 ? "PASS" : "FAIL"} (${failCount} findings)`);
process.exit(failCount === 0 ? 0 : 1);
