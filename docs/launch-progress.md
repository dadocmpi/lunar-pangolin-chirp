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
- [x] Wrong browser title on `/application-received`.
- [x] Missing browser titles on `/operator/*` pages.
- [x] `/disclaimer` duplicates `/risk-disclosure` → redirect.
- [x] Activation + KYC emails are Portuguese-only → English customer templates.
- [x] Activation status email has no dashboard link.
- [x] Remove dead keys incl. the "Managed Capital" FAQ key.
- [x] Secret scan of tree + available history (clean; shallow clone noted in launch-checklist §7).

## Step 2 — Pages (status: todo / in-progress / done)

| # | Page | Status | Notes |
| --- | --- | --- | --- |
| 1 | /pricing | done | already matched the standard |
| 2 | /how-it-works | done | gold normalized to #C5A059/#D6B874 |
| 3 | /faq | done | already matched; dead "Managed Capital" key removed |
| 4 | /early-access, /contact, /application-received | done | selection gold; meta title |
| 5 | /about, /providers, /provider-disclosure, /tradovate, /accounts | done | About/Accounts(+TeamCard) gold; providers clean |
| 6 | /terms, /privacy, /risk-disclosure, /disclaimer | done | design clean; /disclaimer redirects |
| 7 | /login, /register, /reset-password, /auth-callback, /complete-profile, 404 | done | 404 gold + Compass illustration |
| 8 | /apply, /checkout, /checkout/success, /onboarding | done | funnel gold normalized |
| 9 | /dashboard views | done | dashboard components gold normalized |
| 10 | /operator payments, activations, archive | done | operator gold + titles |
| 11 | Header, mobile menu, footer, modals, support chat, emails | done | shared chrome frozen (home); emails English + link |

## Payments & chatbot (prepare only)
- [x] Test with mocks/test mode only — all payment/checkout Deno suites green; flags remain off.
- [x] Review support chat — 3149 support-chat checks + 1295 eval checks pass; 11 locales; no advice/promises; secrets redacted.
- [x] `docs/launch-checklist.md` written (secrets, settings, deploys, migrations, verification).
- [x] Fixed plan-name drift: server PLANS/option_a now use Starter..Enterprise (chatbot matches /pricing).

## Finish
- [x] build, lint, all check:* scripts, e2e.
- [x] ONE PR with results table + screenshots + blocked list.

## Follow-up addendum — internal notes + objective pass
- [x] Every customer-visible internal marker removed across pages, 11 locales and chatbot (`OWNER CONFIRMATION REQUIRED` block, "draft under legal review" banner, `[PLACEHOLDER: …]` legal strings, `activation.riskDraft` prefix, `planActive` placeholder tools, Phase 1 owner-approval phrasing, home FAQ cancel answer, `/accounts` affiliate-config note) — no invented facts; sections depending on missing data removed. Log: `docs/removed-content.md`.
- [x] One purpose line per page in `docs/page-purpose.md`; duplicate risk/link blocks trimmed on `/pricing`, `/faq`, `/providers`, `/provider-disclosure`, `/tradovate`. Home unchanged.
- [x] Gates updated to assert absence of internal placeholders; all gates + E2E green (phase1 1427, provider-flow 51, public-audit 350, support-chat 3149).

## Final audit addendum (2027-01-02)
- [x] Activation / KYC / account-activated customer emails localized into all
  11 locales with a dashboard link (`_shared/emailLocale.ts`); the app
  language persists to `user_metadata.language` from the language switcher
  (`src/lib/userLanguage.ts`) and is consumed server-side.
- [x] `email-locale-tests.ts` (412 checks) added to `make test-activation` and
  `make test-payment-activation`.
- [x] Design page matrix (`scripts/design-page-matrix.mjs`): every public,
  signed-in and operator page captured at 1440 + 390 px and swept across all
  11 locales. 43/43 pages pass desktop, mobile and languages (one mobile
  clipping fix on `/provider-disclosure` wide-tracked headings). Screenshots
  in `docs/assets/verification/`; report in `docs/design-verification.md`.
- [x] Launch checklist updated (localized emails, secret scan re-run, matrix).
