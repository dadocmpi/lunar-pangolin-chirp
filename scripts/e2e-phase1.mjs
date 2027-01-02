// Phase 1 E2E audit. Requires a served production build and puppeteer-core:
//   npm install --no-save puppeteer-core
//   npx vite preview --port 4321 --host 127.0.0.1
//   BASE_URL=http://127.0.0.1:4321 node scripts/e2e-phase1.mjs
//
// Verifies the non-custodial Phase 1 surface at 390/768/1024/1440 px: no
// horizontal overflow, no console errors, honest copy, plan preservation,
// contact validation, FAQ accordion, legal placeholders, protected routes,
// mobile menu keyboard behaviour and the 404 page.
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4321';
let checks = 0;
let failures = 0;
const check = (name, ok, detail) => {
  if (ok) checks++;
  else {
    failures++;
    console.log(`FAIL ${name}${detail ? ' :: ' + detail : ''}`);
  }
};

const FORBIDDEN = [
  'Invest Now',
  'Start Earning',
  'Fund Your Account',
  'Secure Your Allocation',
  'Guaranteed Access to Profits',
  'Secure This Investment',
  'Start earning with us',
  'Invest with Braxel',
  'Guaranteed returns',
  'Protected capital',
  'Earn passive income',
  'Your money will work for you',
  'Join our fund',
  'Fund your account with Braxel',
  'Managed Capital',
  'Guaranteed Profits',
  'Capital Protection',
  'Passive Income',
  'Fund Your Braxel Account',
  'Braxel Investment Account',
  'Braxel Custody',
  'Guaranteed Account Approval',
  'Guaranteed Account Survival',
];

const PUBLIC_ROUTES = [
  '/',
  '/early-access',
  '/pricing',
  '/how-it-works',
  '/tradovate',
  '/provider-disclosure',
  '/faq',
  '/contact',
  '/terms',
  '/privacy',
  '/risk-disclosure',
  '/login',
  '/register',
];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
});

async function newPage(viewport) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.setCacheEnabled(false);
  const errors = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (/favicon|Failed to load resource/i.test(text)) return;
    errors.push(text);
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  return { page, errors };
}

async function goto(page, path) {
  await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await new Promise((r) => setTimeout(r, 450));
}

async function text(page) {
  return page.evaluate(() => document.body.innerText);
}

async function noOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
}

// ---------------------------------------------------------------------------
// Responsive sweep
// ---------------------------------------------------------------------------
for (const [label, width, height] of [
  ['mobile', 390, 844],
  ['tablet', 768, 1024],
  ['laptop', 1024, 768],
  ['desktop', 1440, 900],
]) {
  const { page, errors } = await newPage({ width, height });
  for (const route of PUBLIC_ROUTES) {
    await goto(page, route);
    const body = await text(page);
    check(`${label} ${route} no horizontal overflow`, await noOverflow(page), `scrollWidth > ${width}`);
    check(`${label} ${route} has a title`, (await page.title()).length > 0);
    check(`${label} ${route} has no console errors`, errors.length === 0, errors.slice(0, 2).join(' | '));
    for (const phrase of FORBIDDEN) {
      check(`${label} ${route} does not say "${phrase}"`, !body.toLowerCase().includes(phrase.toLowerCase()));
    }
  }
  await page.close();
}

// ---------------------------------------------------------------------------
// Homepage truth
// ---------------------------------------------------------------------------
{
  const { page } = await newPage({ width: 1440, height: 900 });
  await goto(page, '/');
  const body = await text(page);
  check('home names Braxel Early Access', /BRAXEL EARLY ACCESS/i.test(body));
  check('home states the approved primary message', /Algorithmic trading tools and authorized automation for eligible client-owned trading accounts/i.test(body));
  check('home says Braxel does not hold customer money', /does not receive, hold, custody or manage customer funds/i.test(body));
  check('home says Braxel is not the broker or prop firm', /Braxel is not Lucid/i.test(body));
  check('home says live execution is not available in Phase 1', /Live execution and authorized automation require separate written provider approval/i.test(body));
  check('home states the provider mode', /Demo or read-only only/i.test(body));
  check('home shows the risk disclosure', /Trading involves substantial risk of loss/i.test(body));
  check('home shows the custody statement', /does not custody customer funds/i.test(body));
  check('home primary CTA requests early access', /REQUEST EARLY ACCESS/i.test(body));
  check('home secondary CTA views plans', /VIEW PLANS/i.test(body));
  check('home has no fabricated performance', !/\+?\d+(\.\d+)?%\s*(profit|return|monthly|win)/i.test(body));
  await page.close();
}

// ---------------------------------------------------------------------------
// Pricing: plan cards, preservation and no fake checkout
// ---------------------------------------------------------------------------
{
  const { page } = await newPage({ width: 1440, height: 900 });
  await goto(page, '/pricing');
  const body = await text(page);
  for (const price of ['$200.00', '$350.00', '$600.00', '$820.00']) {
    check(`pricing shows ${price}`, body.includes(price));
  }
  check('pricing shows monthly USD billing', /Monthly, in USD/i.test(body));
  check('pricing shows cancellation terms', /Cancellation/i.test(body));
  check('pricing shows refund terms', /Refunds/i.test(body));
  check('pricing shows renewal terms', /Renewal/i.test(body));
  check('pricing shows eligibility', /Eligibility/i.test(body));
  check('pricing shows jurisdiction', /Jurisdiction/i.test(body));
  check('pricing shows risk disclosure', /Trading involves substantial risk of loss/i.test(body));
  check('pricing says checkout is disabled', /checkout is not open yet|not accepting payments/i.test(body));

  const buttons = await page.$$('button');
  let clicked = false;
  for (const button of buttons) {
    const label = await page.evaluate((el) => el.textContent?.trim(), button);
    if (/^(request early access|request access|get started)$/i.test(label || '')) {
      await button.click();
      clicked = true;
      break;
    }
  }
  check('pricing CTA is clickable', clicked);
  await new Promise((r) => setTimeout(r, 700));
  const url = page.url();
  check('pricing CTA preserves the plan', /\/contact\?topic=early-access&plan=starter/.test(url), url);
  await goto(page, '/contact?topic=early-access&plan=professional');
  const selected = await page.$eval('#ea-plan', (el) => el.value).catch(() => null);
  check('contact preserves the selected plan', selected === 'professional', String(selected));
  const contactBody = await text(page);
  check('contact shows the selected plan banner', /Selected plan:\s*Professional/i.test(contactBody));
  check('contact offers account creation', /Create an account/i.test(contactBody));
  check('contact offers sign-in', /sign in/i.test(contactBody));
  await page.close();
}

// ---------------------------------------------------------------------------
// Contact form: validation, no fake success
// ---------------------------------------------------------------------------
{
  const { page } = await newPage({ width: 1024, height: 900 });
  await goto(page, '/contact?topic=early-access&plan=business');
  const captchaText = await text(page);
  const captchaMatch = captchaText.match(/Security check: (\d+) \+ (\d+)/i);
  if (captchaMatch) {
    const answer = Number(captchaMatch[1]) + Number(captchaMatch[2]);
    const captchaInput = await page.$('[aria-label="Security answer"]');
    if (captchaInput) await captchaInput.type(String(answer));
  }
  const privacy = await page.$('[aria-label="Privacy consent"]');
  if (privacy) await privacy.click();
  const submit = await page.$$('button');
  for (const button of submit) {
    const label = await page.evaluate((el) => el.textContent?.trim(), button);
    if (label === 'Submit early-access request') {
      await button.click();
      break;
    }
  }
  await new Promise((r) => setTimeout(r, 500));
  const invalid = await page.$eval('#ea-name', (el) => el.getAttribute('aria-invalid')).catch(() => null);
  check('empty access request is blocked', invalid === 'true', String(invalid));
  const body = await text(page);
  check('empty access request shows no success', !/Request received/i.test(body));
  check('contact form has a privacy consent checkbox', (await page.$$('[aria-label="Privacy consent"]')).length >= 1);
  check('contact form has a security check', /Security check/i.test(body));
  check('contact form warns against secrets', /Do not include passwords, card numbers, bank details or broker credentials/i.test(body));
  await page.close();
}

// ---------------------------------------------------------------------------
// FAQ accordion and legal pages
// ---------------------------------------------------------------------------
{
  const { page } = await newPage({ width: 1024, height: 900 });
  await goto(page, '/faq');
  const triggers = await page.$$('button[data-state]');
  check('FAQ has accordion items', triggers.length >= 10, String(triggers.length));
  const opened = await page.evaluate(() => {
    const button = [...document.querySelectorAll('button[data-state]')]
      .find((el) => /What is Braxel Early Access/i.test(el.textContent ?? ''));
    if (!button) return false;
    button.click();
    return true;
  });
  await new Promise((r) => setTimeout(r, 350));
  const open = await page.$$eval('[data-state="open"]', (els) => els.length);
  check('FAQ accordion opens', opened && open >= 1, String(open));
  await goto(page, '/risk-disclosure');
  const risk = await text(page);
  check('risk page has the approved Phase 1 statement', /Phase 1 provides access to software, signals, analytics and related platform features\. It does not accept, hold or manage customer investment capital\./i.test(risk));
  check('risk page has no internal placeholders', !/OWNER CONFIRMATION REQUIRED|\[PLACEHOLDER|draft under legal review/i.test(risk));
  check('risk page has no invented registration number', !/registration number:\s*\d/i.test(risk));
  await goto(page, '/terms');
  check('terms has no internal placeholders', !/OWNER CONFIRMATION REQUIRED|\[PLACEHOLDER|draft under legal review/i.test(await text(page)));
  await goto(page, '/privacy');
  check('privacy has no internal placeholders', !/OWNER CONFIRMATION REQUIRED|\[PLACEHOLDER|draft under legal review/i.test(await text(page)));
  await page.close();
}

// ---------------------------------------------------------------------------
// Tradovate page and dashboard protection
// ---------------------------------------------------------------------------
{
  const { page } = await newPage({ width: 1024, height: 900 });
  await goto(page, '/tradovate');
  const body = await text(page);
  check('Tradovate page lists Disabled', /disabled/i.test(body));
  check('Tradovate page lists Demo', /demo/i.test(body));
  check('Tradovate page lists Read-only', /read-only/i.test(body));
  check('Tradovate page says live is disabled', /Live mode disabled|Live mode is disabled/i.test(body));
  check('Tradovate page has the custody notice', /Braxel does not hold customer funds/i.test(body));
  check('Tradovate page has the broker-mode notice', /Broker and provider integrations may be unavailable, limited to demo mode, or read-only during Phase 1/i.test(body));
  check('Tradovate page says passwords are never plaintext', /never stores a provider password in plaintext/i.test(body));
  await goto(page, '/dashboard');
  await new Promise((r) => setTimeout(r, 700));
  const dashBody = await text(page);
  check(
    'dashboard is protected (login redirect or unavailable state)',
    /\/login/.test(page.url()) || /Dashboard unavailable|dashboard is unavailable/i.test(dashBody),
    page.url(),
  );
  check('dashboard does not render a balance for anonymous users', !/portfolio balance|managed capital/i.test(dashBody));
  await page.close();
}

// ---------------------------------------------------------------------------
// Auth forms and mobile menu
// ---------------------------------------------------------------------------
{
  const { page } = await newPage({ width: 390, height: 844 });
  await goto(page, '/');
  const menu = await page.$('button[aria-controls="mobile-nav"]');
  check('mobile menu button exists', Boolean(menu));
  if (menu) {
    const before = await page.evaluate((el) => el.getAttribute('aria-expanded'), menu);
    await page.evaluate((el) => el.click(), menu);
    await new Promise((r) => setTimeout(r, 250));
    const after = await page.evaluate((el) => el.getAttribute('aria-expanded'), menu);
    check('mobile menu opens', before === 'false' && after === 'true', `${before} -> ${after}`);
    await page.keyboard.press('Escape');
    await new Promise((r) => setTimeout(r, 250));
    const closed = await page.evaluate((el) => el.getAttribute('aria-expanded'), menu);
    check('mobile menu closes on Escape', closed === 'false', String(closed));
  }

  await goto(page, '/register');
  check('register has an email field', (await page.$$('input[type="email"]')).length >= 1);
  check('register has a password field', (await page.$$('input[type="password"]')).length >= 1);
  check('register has terms consent', /Terms/i.test(await text(page)));
  await goto(page, '/login');
  check('login has an email field', (await page.$$('input[type="email"]')).length >= 1);
  check('login has a password field', (await page.$$('input[type="password"]')).length >= 1);

  await page.keyboard.press('Tab');
  const focused = await page.evaluate(() => document.activeElement?.tagName ?? '');
  check('keyboard navigation reaches an interactive element', /A|BUTTON|INPUT/.test(focused), focused);
  await page.close();
}

// ---------------------------------------------------------------------------
// 404 and internal links
// ---------------------------------------------------------------------------
{
  const { page } = await newPage({ width: 1440, height: 900 });
  await goto(page, '/this-route-does-not-exist');
  const body = await text(page);
  check('404 page renders', /not found|404/i.test(body));
  check('404 page has a way home', (await page.$$('a[href="/"]')).length >= 1);

  await goto(page, '/');
  const hrefs = await page.$$eval('a[href^="/"]', (as) => as.map((a) => a.getAttribute('href')));
  check('home has internal links', hrefs.length > 0);
  check('home has no dead href="#" links', (await page.$$eval('a[href="#"]', (as) => as.length)) === 0);
  for (const href of [...new Set(hrefs)].slice(0, 12)) {
    await goto(page, href);
    check(`internal link ${href} resolves`, (await text(page)).length > 0);
  }
  await page.close();
}

await browser.close();
console.log(`\nPhase 1 E2E: ${checks} checks, ${failures} failure(s)`);
if (failures > 0) process.exit(1);
