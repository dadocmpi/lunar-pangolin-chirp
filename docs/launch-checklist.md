# Braxel Markets — Launch Checklist

Branch: `design/site-standard` (off `main` after PR #107).
Status of every item below is verified in this branch's test run (see "Verification").

## 1. Non-negotiable defaults (keep OFF at launch unless the owner signs off)

These are server-side Edge secrets. All default OFF and only the exact string
`"true"` enables them — see `supabase/functions/_shared/phase1.ts`:

- `LEGAL_ENTITY_CONFIRMED`, `REGULATORY_REVIEW_COMPLETED`,
  `CUSTOMER_CAPITAL_APPROVED`, `INVESTMENT_PROGRAM_ENABLED`,
  `PROFIT_SHARING_ENABLED`, `LIVE_TRADING_APPROVED`, `WITHDRAWALS_ENABLED`,
  `CUSTOMER_DEPOSITS_ENABLED`, `MANAGED_CAPITAL_ENABLED`,
  `PAID_ACCESS_SUBSCRIPTION_ENABLED`.
- `PAYMENTS_ENABLED` / `TEST_PAYMENT_MODE`: leave off until the owner approves
  online payments and the Wise/bank + crypto destinations are set.
- `EXECUTION_CAPABILITY_ENABLED` (exact `"true"` only) + hard-coded
  `EXECUTION_CAPABILITY_IMPLEMENTED=false`: no order placement exists. Live
  execution is rejected server-side by `evaluateLiveExecution`.
- `TRADOVATE_ENABLED=false` and `AI_KYC_ENABLED=false` until the demo test and
  the AI/ID-data review pass. Leave `TRADOVATE_ALLOWED_ENVIRONMENTS` unset
  (demo-only) and `WITHDRAWAL_KYC_GATE_ENABLED` unset.
- Provider flags: `LUCID_RELATIONSHIP_CONFIRMED`, `LUCID_API_APPROVED`,
  `LUCID_AUTOMATION_APPROVED`, `LUCID_COPY_TRADING_APPROVED`,
  `LUCID_LIVE_TRADING_APPROVED` — all default false. Lucid stays `planned`
  until confirmed in writing; the correct production state is signals-only.
- `ACTIVATION_FLOW_ENABLED` defaults ON; firm cards only render for firms with a
  configured affiliate URL. No affiliate link is hard-coded.
- Frontend payments gate needs **both** `VITE_PAYMENTS_APPROVED=true` **and**
  (`VITE_PAYMENTS_ENABLED=true` or `VITE_TEST_PAYMENT_MODE=true`) before build.

## 2. Owner-gated placeholders (must be confirmed before they can go live)

Legal pages still carry `OWNER CONFIRMATION REQUIRED` / `[PLACEHOLDER]` for:
legal entity, registration, address, licence, regulatory status, fee and
Managed Capital definitions, custody, refunds/cancellation/chargeback, KYC/AML,
provider relationships, affiliate disclosure, data controller/retention/
transfers, cookie consent, SLA, founder-profile authorization and final risk
wording. Do not machine-translate or invent these.

## 3. Payments review (prepared, not enabled)

- All payment/checkout Deno suites pass with flags off:
  payment-activation 220, crypto-wise 388, manual-review 75,
  plan-selection/prefill 144, checkout-redesign 148, payment-destination 15,
  payments-flag 17, stripe-confirmation 26, onboarding 93, account-projection 31.
- Manual crypto/Wise approval never activates the plan (`activate: false` →
  `activation_pending`); only the explicit operator `activate` or activation
  review sets `active`. Stripe keeps its verified auto-activation contract.
- No card field exists in the app; Stripe hosts the card form. Server is the
  price/currency boundary (`PLAN_PRICING` mirrors server `PLANS`; `check:payments`
  enforces parity).
- **Plan names aligned**: server `PLANS` + `option_a/plans` now use the
  customer-facing Starter / Professional / Business / Enterprise names so the
  chatbot, dashboard and operator surfaces match `/pricing`.
- Secrets to set only when the owner approves online payment:
  `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, the four `STRIPE_PRICE_*_USD`,
  Wise `WISE_*`, `CRYPTO_DESTINATION_*`, and (for email) `RESEND_API_KEY` +
  `EMAIL_FROM`.

## 4. Support chatbot review

- Deterministic + provider paths verified by `make test-support-chat`
  (3149 checks) and `make test-chatbot-eval` (1295 checks / 0 premature
  fallbacks / 0 invented prices / 100% safety). `check:chatbot` passes.
- Languages: 11 localized locales; other world languages get English + a
  one-time honest notice (or the model's answer in that language). No
  machine-translated approved copy.
- No profit/return promises, no financial/investment/tax/legal advice, no
  invented price/wallet/IBAN/link; refusal/escalation paths are localized.
- Stateless: no DB, no localStorage/cookie, `Cache-Control: no-store`; secrets
  are redacted before any provider call.
- Mobile: responsive bottom sheet; launcher keeps its size/position;
  keyboard + focus-return + `role="log"` live region.

## 5. Page-by-page consistency (design)

Home is the reference (see `docs/design-standard.md`). Every public route, the
auth pages, 404, checkout funnel, dashboard and operator panels now use the
single gold accent `#C5A059` (hover `#D6B874`) with the shared type roles
(`t-hero`/`t-section`/`t-card`/`t-body`/`t-small`/`t-label`) and
`--section-space` rhythm. Shared chrome (`Navbar`, `Footer`, `SupportChatbot`,
`LogoVault`, `globals.css`) renders on the home page and was deliberately left
unchanged. Empty/status pages (`/accounts` disabled state, 404) have thin-line
illustrations and the standard header treatment.

## 6. Titles, metadata, redirects, emails

- `/application-received` → title "Application received | Braxel Markets"
  (was "Checkout").
- `/checkout/success` → its own "Payment status | Braxel Markets" title.
- Operator pages (`/operator/payments`, `/operator/activations`,
  `/operator/archive`) have noindex titles; the meta key for payments is
  `operatorPaymentsReview` so the `operatorPayments` namespace count stays 11.
- `/disclaimer` redirects (`replace`) to `/risk-disclosure`.
- Activation-review status emails and KYC decision emails are English with an
  "Open your dashboard" link (matching the other customer templates); owner
  notifications stay Portuguese (owner-facing).
- Dead i18n `faq` namespace (including the "Managed Capital" key) removed in
  all 11 locales; the FAQ page renders `PHASE1.faq`.

## 7. Secret scan (report only)

- Tracked tree: no real secret patterns. The only `sk_live_`/`sk_test_` hits are
  documentation placeholders (`.env.example`, `HOW_TO_ENABLE_PAYMENTS.md`,
  runbooks) and test fixtures (`sk_live_123`, a masked test key).
- Available git history (27 commits — the clone is shallow): no strong secret
  patterns; `re_` hits are the identifier `re_pro…`, not Resend keys.
- A full historical scan requires an unshallow clone (`git fetch --unshallow`).

## 8. Verification (run in this branch)

```
npm run check:i18n && npm run check:payments && npm run check:auth &&
npm run check:phase1 && npm run check:providers && npm run check:activation &&
npm run check:security && npm run check:checkout && npm run check:tradovate &&
npm run check:chatbot && npm run check:accounts && npm run check:dashboard &&
npm run check:profile && npm run check:no-hardcoded
npx tsc --noEmit -p tsconfig.app.json && npm run lint && npm run build
BASE_URL=http://127.0.0.1:4321 npm run check:typography
BASE_URL=http://127.0.0.1:4321 node scripts/e2e-phase1.mjs        # 1427 checks
BASE_URL=http://127.0.0.1:4321 node scripts/e2e-provider-flow.mjs  # 51 checks
BASE_URL=http://127.0.0.1:4321 node scripts/e2e-public-audit.mjs   # 350 checks
```

## 9. Deploy order (after merge)

Supabase secrets → `supabase db push` (migrations in filename order) →
`supabase functions deploy` → `npm run smoke:functions` → Vercel redeploy
(SPA) → final test in a fresh incognito window with a new account.
