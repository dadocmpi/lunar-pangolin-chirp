// Public-route E2E audit. Requires a served production build and puppeteer-core:
//   npm install --no-save puppeteer-core
//   npx vite preview --port 4321 --host 127.0.0.1
//   BASE_URL=http://127.0.0.1:4321 node scripts/e2e-public-audit.mjs
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4321';
const OUT = process.env.OUT_DIR || 'docs/assets';
const routes = [
  '/', '/pricing', '/accounts', '/how-it-works', '/about', '/contact',
  '/terms', '/privacy', '/disclaimer', '/login', '/register',
  '/checkout?plan=Starter', '/dashboard', '/complete-profile',
  '/reset-password', '/auth-callback', '/an-invalid-route',
];
let checks = 0, failures = 0;
const fail = (name, detail) => { failures++; console.log(`FAIL ${name}${detail ? ' :: ' + detail : ''}`); };
const ok = (name) => { checks++; };
const check = (name, cond, detail) => cond ? ok(name) : fail(name, detail);

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
});

const titles = new Map();
const page = await browser.newPage();
await page.setCacheEnabled(false);
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));

async function visit(path, width = 1440) {
  consoleErrors.length = 0;
  await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
  const res = await page.goto(BASE + path, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise(r => setTimeout(r, 600));
  return res;
}

for (const path of routes) {
  const res = await visit(path);
  check(`route ${path} responds`, res && res.status() === 200, res && res.status());
  const info = await page.evaluate(() => {
    const text = document.body.innerText || '';
    return {
      title: document.title,
      path: location.pathname,
      h1: document.querySelectorAll('h1').length,
      h1Text: document.querySelector('h1')?.innerText || '',
      desc: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
      ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '',
      ogDesc: document.querySelector('meta[property="og:description"]')?.getAttribute('content') || '',
      twitter: document.querySelector('meta[name="twitter:card"]')?.getAttribute('content') || '',
      robots: document.querySelector('meta[name="robots"]')?.getAttribute('content') || '',
      main: document.querySelectorAll('main').length,
      skip: !!document.querySelector('a[href^="#main"]'),
      brokenImages: [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src),
      externalImages: [...document.images].filter(i => /^https?:\/\//.test(i.src) && !i.src.startsWith(window.location.origin)).map(i => i.src),
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      rawKeys: /\b(hero|pricing|truth|faq|howItWorks|about|auth|nav|footer|contact|accountsPage|checkoutPage|legal|notFound)\.[a-zA-Z][a-zA-Z0-9]*/.test(text),
      text,
      fakeSocial: document.querySelectorAll('a[href*="x.com"], a[href*="twitter.com"], a[href*="facebook.com"], a[href*="instagram.com"]').length,
      blankLinks: [...document.querySelectorAll('a')].filter(a => !a.getAttribute('href') || a.getAttribute('href') === '#').length,
    };
  });
  check(`route ${path} has title`, !!info.title);
  check(`route ${path} has one h1`, info.h1 === 1, `h1=${info.h1} "${info.h1Text}"`);
  check(`route ${path} has meta description`, info.desc.length > 20);
  check(`route ${path} has canonical`, info.canonical.startsWith(BASE));
  check(`route ${path} has og metadata`, !!info.ogTitle && !!info.ogDesc);
  check(`route ${path} has twitter card`, info.twitter === 'summary');
  check(`route ${path} has main landmark`, info.main >= 1);
  check(`route ${path} has skip link`, info.skip);
  check(`route ${path} no broken images`, info.brokenImages.length === 0, info.brokenImages.join(','));
  check(`route ${path} no external images`, info.externalImages.length === 0, info.externalImages.join(','));
  check(`route ${path} no horizontal overflow`, !info.overflow);
  check(`route ${path} no raw i18n keys`, !info.rawKeys, info.text.slice(0, 120));
  check(`route ${path} no fake social links`, info.fakeSocial === 0);
  check(`route ${path} no blank links`, info.blankLinks === 0, `count=${info.blankLinks}`);
  if (path === '/an-invalid-route') {
    check('404 route is noindex', /noindex/.test(info.robots), info.robots);
    check('404 route shows not-found copy', /404|not found|não encontrad|no encontrad/i.test(info.text));
  } else {
    check(`route ${path} is indexable`, /index/.test(info.robots), info.robots);
  }
  const key = info.title;
  // Protected routes redirect an anonymous visitor to /login; sharing the
  // login title is expected and is not a public-route metadata collision.
  const protectedRedirect = info.path === '/login' && path !== '/login';
  if (path !== '/an-invalid-route' && !protectedRedirect) {
    check(`route ${path} title is unique`, !titles.has(key), `duplicate with ${titles.get(key)}`);
    titles.set(key, path);
  }
  check(`route ${path} no console errors`, consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  if (['/', '/pricing', '/accounts', '/contact'].includes(path)) {
    await page.screenshot({ path: `${OUT}/audit-${path.replace(/[^a-z]/gi, '') || 'home'}-1440.png`, fullPage: true });
  }
}

// Mobile overflow
for (const path of ['/', '/pricing', '/accounts', '/contact', '/login', '/register']) {
  await visit(path, 390);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  check(`mobile 390 ${path} no overflow`, !overflow);
}

// Homepage claims
await visit('/');
const home = await page.evaluate(() => document.body.innerText);
for (const claim of ['500+', '99.97', '1.8ms', 'SOC 2', 'Equinix', 'AWS', 'Azure', 'neural network', 'global liquidity', '24/7']) {
  check(`homepage excludes "${claim}"`, !home.includes(claim));
}
check('homepage states no custody', /do not hold|do not manage|does not custody|do not hold, manage or guarantee|stays? with (them|your provider)/i.test(home));

// Pricing CTA preserves plan and routes to contact when payments are off
await visit('/pricing');
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find(x => /GET STARTED|COMEÇAR|INIZIA|EMPEZAR|COMMENCER|LOSLEGEN|НАЧАТЬ|开始|始める|ابدأ|מתחילים|REQUEST ACCESS/i.test(x.innerText));
  b?.click();
});
await new Promise(r => setTimeout(r, 600));
const ctaUrl = page.url();
check('pricing CTA links to contact with plan', /\/contact\?topic=(access|early-access)&plan=/.test(ctaUrl), ctaUrl);
await page.screenshot({ path: `${OUT}/audit-pricing-cta.png`, fullPage: false });

// Contact prefill
await visit('/contact?topic=access&plan=Starter');
const contact = await page.evaluate(() => ({
  text: document.body.innerText,
  subject: document.querySelector('input[aria-label]')?.value,
  inputs: [...document.querySelectorAll('input,textarea')]
    .map((i) => i.getAttribute('aria-label') || (i.labels && i.labels.length ? i.labels[0].innerText.trim() : '') || i.getAttribute('placeholder') || '')
    .filter(Boolean),
  privacy: !!document.querySelector('[role="checkbox"], input[type="checkbox"]'),
}));
check('contact identifies selected plan', /Selected plan/i.test(contact.text) && /Starter/i.test(contact.text), contact.text.slice(0, 200));
check('contact has accessible labels', contact.inputs.length >= 4, contact.inputs.join(','));
check('contact has privacy consent', contact.privacy);
await page.screenshot({ path: `${OUT}/audit-contact-1440.png`, fullPage: true });

// Contact failure state must not show success
const failHandler = (req) => {
  if (req.url().includes('/functions/v1/support-message')) {
    req.respond({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'server_error' }) });
  } else req.continue();
};
await page.setRequestInterception(true);
page.on('request', failHandler);
await visit('/contact');
await page.evaluate(() => {
  const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const inputs = [...document.querySelectorAll('input,textarea')];
  const byLabel = (re) => inputs.find(i => re.test(i.getAttribute('aria-label') || ''));
  set(byLabel(/name/i), 'Audit User');
  set(byLabel(/email/i), 'audit@example.com');
  set(byLabel(/subject/i), 'Access request');
  set(byLabel(/message/i), 'Please send access details.');
  const cb = document.querySelector('[role="checkbox"], input[type="checkbox"]');
  if (cb) cb.click();
});
const captchaText = await page.evaluate(() => document.body.innerText.match(/(\d+)\s*\+\s*(\d+)\s*=\s*\?/));
if (captchaText) {
  const answer = String(Number(captchaText[1]) + Number(captchaText[2]));
  await page.evaluate((ans) => {
    const el = [...document.querySelectorAll('input')].find(i => /answer/i.test(i.getAttribute('aria-label') || ''));
    if (!el) return;
    const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value'); d.set.call(el, ans); el.dispatchEvent(new Event('input', { bubbles: true }));
  }, answer);
}
await page.evaluate(() => document.querySelector('form button[type="submit"]')?.click());
await new Promise(r => setTimeout(r, 1200));
const afterSubmit = await page.evaluate(() => document.body.innerText);
check('contact failure does not claim success', !/message sent|sent successfully|enviada com sucesso/i.test(afterSubmit), afterSubmit.slice(-300));
page.off('request', failHandler);
await page.setRequestInterception(false);

// Checkout disabled notice
await visit('/checkout?plan=Starter');
const checkout = await page.evaluate(() => ({
  text: document.body.innerText,
  contactLink: [...document.querySelectorAll('a')].map(a => a.getAttribute('href')).find(h => h && h.includes('/contact?topic=access') && h.includes('plan=')),
}));
check('checkout shows payments-disabled notice', /payments are currently disabled|not accepting payments|payment is taken/i.test(checkout.text), checkout.text.slice(0, 300));
check('checkout preserves plan in contact CTA', !!checkout.contactLink && /plan=starter/i.test(checkout.contactLink), checkout.contactLink);
check('checkout does not fake success', !/payment successful|payment confirmed|thank you for your payment/i.test(checkout.text));

// Accounts is not a dead end
await visit('/accounts');
const accounts = await page.evaluate(() => document.body.innerText);
check('accounts offers access request', /request account access|request access|contact/i.test(accounts), accounts.slice(0, 300));
check('accounts is not a dead "Not available" page', !/not available/i.test(accounts));

// Dashboard anonymous behavior
await visit('/dashboard');
const dash = await page.evaluate(() => ({ url: location.pathname, text: document.body.innerText }));
check('anonymous dashboard redirects or fails closed', dash.url.includes('/login') || /sign in|login|not configured|unavailable/i.test(dash.text), `${dash.url} :: ${dash.text.slice(0, 200)}`);

// Register step 2 indicator + password field
await visit('/register');
const reg = await page.evaluate(() => ({
  text: document.body.innerText,
  passwords: document.querySelectorAll('input[type="password"]').length,
  terms: [...document.querySelectorAll('[role="checkbox"], input[type="checkbox"]')].length,
}));
check('register shows two-step indicator', /step\s*1\s*of\s*2/i.test(reg.text), reg.text.slice(0, 200));
check('register has password fields', reg.passwords >= 2, `count=${reg.passwords}`);
check('register has consent checkbox', reg.terms >= 1);

// Login
await visit('/login');
const login = await page.evaluate(() => ({ text: document.body.innerText, passwords: document.querySelectorAll('input[type="password"]').length }));
check('login has password field', login.passwords >= 1);
check('login has forgot-password path', /forgot|reset/i.test(login.text));

// 404 page
await visit('/an-invalid-route');
await page.screenshot({ path: `${OUT}/audit-404.png`, fullPage: true });

// Legal draft + placeholders
for (const path of ['/terms', '/privacy', '/risk-disclosure']) {
  await visit(path);
  const text = await page.evaluate(() => document.body.innerText);
  check(`${path} has no internal draft banner`, !/draft under legal review|rascunho|OWNER CONFIRMATION REQUIRED/i.test(text));
  check(`${path} has no placeholder tokens`, !/\[PLACEHOLDER/i.test(text));
}

// RTL
for (const lang of ['ar', 'he']) {
  await page.evaluateOnNewDocument((l) => localStorage.setItem('i18nextLng', l), lang);
  await visit('/');
  const dir = await page.evaluate(() => document.documentElement.dir);
  check(`${lang} sets RTL direction`, dir === 'rtl', dir);
}
await page.evaluateOnNewDocument(() => localStorage.setItem('i18nextLng', 'en'));

// Mobile menu opens and Escape closes
await page.setViewport({ width: 390, height: 844 });
await page.goto(BASE + '/', { waitUntil: 'networkidle2' });
const menuButton = await page.evaluateHandle(() => {
  return [...document.querySelectorAll('button')].find(b => /menu/i.test(b.getAttribute('aria-label') || '') || b.querySelector('svg.lucide-menu')) || null;
});
if (menuButton && menuButton.asElement()) {
  await menuButton.asElement().click();
  await new Promise(r => setTimeout(r, 200));
  const open = await page.evaluate(() => !!document.querySelector('nav') && document.body.innerText.includes('SIGN IN'));
  check('mobile menu opens', open);
  await page.keyboard.press('Escape');
  await new Promise(r => setTimeout(r, 200));
  const expanded = await page.evaluate(() => document.querySelector('[aria-controls="mobile-nav"]')?.getAttribute('aria-expanded'));
  check('mobile menu closes on Escape', expanded === 'false', expanded);
  await page.screenshot({ path: `${OUT}/audit-mobile-menu.png`, fullPage: false });
} else {
  check('mobile menu button exists', false, 'no menu button found');
}

// Chatbot launcher exists and opens
await page.setViewport({ width: 1440, height: 900 });
await page.goto(BASE + '/', { waitUntil: 'networkidle2' });
const chatBtn = await page.evaluateHandle(() => [...document.querySelectorAll('button')].find(b => /chat|support|assistant|headset/i.test((b.getAttribute('aria-label') || '') + ' ' + b.innerText)) || null);
if (chatBtn && chatBtn.asElement()) {
  await chatBtn.asElement().click();
  await new Promise(r => setTimeout(r, 400));
  const dialog = await page.evaluate(() => !!document.querySelector('[role="dialog"]'));
  check('chatbot opens a dialog', dialog);
  await page.screenshot({ path: `${OUT}/audit-chatbot.png`, fullPage: false });
} else {
  check('chatbot launcher exists', false, 'no launcher found');
}

console.log(`\nE2E checks: ${checks} passed, ${failures} failed`);
await browser.close();
process.exit(failures ? 1 : 0);
