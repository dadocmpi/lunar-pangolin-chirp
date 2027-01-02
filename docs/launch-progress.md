# Launch Progress — design/site-standard

Branch: `design/site-standard` (based on `main`, which includes merged PR #107).
One commit per page. Update this file after each page so work can resume.

## Setup
- [x] PR #107 (`review/full-site-audit-pass2`) merged into `main` → base on `main`.
- [x] Push access confirmed; branch pushed.
- [x] Dependencies installed; build/typecheck/lint/contract gates baseline clean.
- [x] Deno installed for the `supabase/functions/_test` suites.

## Step 1 — Design standard
- [x] Measured home at 1440 & 390 (typography, colour, spacing, buttons, cards, icons).
- [x] `docs/design-standard.md` written from the measured tokens + shared components.

## Known issues
- [x] Failing payment tests fixed (payment-activation, crypto-wise, manual-review, plan-selection).
- [ ] Wrong browser title on `/application-received`.
- [ ] Missing browser titles on `/operator/*` pages.
- [ ] `/disclaimer` duplicates `/risk-disclosure` → redirect.
- [ ] Activation + KYC emails are Portuguese-only.
- [ ] Activation status email has no dashboard link.
- [ ] Remove dead keys incl. the "Managed Capital" FAQ key.
- [ ] Secret scan of git history (report only, never print values).

## Step 2 — Pages (status: todo / in-progress / done)

| # | Page | Status | Notes |
| --- | --- | --- | --- |
| 1 | /pricing | todo | |
| 2 | /how-it-works | todo | |
| 3 | /faq | todo | remove dead "Managed Capital" key |
| 4 | /early-access, /contact, /application-received | todo | title fix |
| 5 | /about, /providers, /provider-disclosure, /tradovate, /accounts | todo | |
| 6 | /terms, /privacy, /risk-disclosure, /disclaimer | todo | design only; redirect /disclaimer |
| 7 | /login, /register, /reset-password, /auth-callback, /complete-profile, 404 | todo | |
| 8 | /apply, /checkout, /checkout/success, /onboarding | todo | |
| 9 | /dashboard views | todo | |
| 10 | /operator payments, activations, archive | todo | titles |
| 11 | Header, mobile menu, footer, modals, support chat, emails | todo | email language + link |

## Payments & chatbot (prepare only)
- [ ] Test with mocks/test mode only (never enable live, never change LEGAL_ENTITY_CONFIRMED / PAID_ACCESS_SUBSCRIPTION_ENABLED).
- [ ] Review support chat (languages, mobile, errors, no profit promises/advice/invented facts).
- [ ] Write `docs/launch-checklist.md` (secrets, settings, deploys, migrations).

## Finish
- [ ] build, lint, all check:* scripts, e2e.
- [ ] ONE PR with results table + screenshots + blocked list.
