# Checkout & payment lifecycle runbook

This runbook describes the production checkout flow for Braxel Markets: the
canonical plan/price source, the Stripe Test-Mode verification path, the
crypto/Wise manual-review path, the payment state machine, activation, emails,
the operator view, the security boundaries and the manual Test-Mode procedure.

It is a description of what the code already does. It does not enable live
payments and does not invent any provider, wallet, network, price or currency.

---

## 1. Canonical data

| Concern | Single source of truth |
| --- | --- |
| Plans, USD prices, managed capital | `src/lib/plans.ts` (client) and `supabase/functions/_shared/plans.ts` (server) — kept in parity by `npm run check:payments` |
| Stripe Price IDs | Edge secrets `STRIPE_PRICE_STARTER_USD`, `STRIPE_PRICE_PROFESSIONAL_USD`, `STRIPE_PRICE_BUSINESS_USD`, `STRIPE_PRICE_ENTERPRISE_USD` |
| Checkout method availability | `supabase/functions/_shared/checkout/config.ts` (served by `checkout-config`) |
| Payment destination (Wise / crypto) | `supabase/functions/_shared/payment-destinations.ts` |
| Lifecycle derivation | `supabase/functions/_shared/activation/lifecycle.ts` (server) and `src/lib/paymentLifecycle.ts` (client mirror) |

The browser never sends an amount, currency, plan key, price, payment status,
user id or activation status that the server trusts. Those are re-derived
server-side from the canonical tables and the JWT user.

---

## 2. Flow

```
/pricing → select plan → /checkout?plan=<key>
        → authenticated checkout (profile prefill)
        → choose method: card | crypto | bank
        → payment status (polled, server-authoritative)
        → dashboard / onboarding / activation
```

- Unauthenticated visitors are sent to `/login` with the plan preserved in
  router state; login returns them to `/checkout?plan=<key>`.
- `/register-application` redirects into `/checkout`; it never renders a second
  empty form.
- `application-ensure` (JWT, rate-limited) reuses the latest open application
  instead of inserting a duplicate on refresh or retry. Each method keeps one
  stable idempotency key.

---

## 3. Payment state machine

Canonical states (`supabase/functions/_shared/activation/lifecycle.ts`):

| State | Meaning | Set by |
| --- | --- | --- |
| `created` | Payment row created, nothing sent yet | checkout endpoints |
| `pending` | Awaiting the provider | Stripe session created, crypto deposit requested |
| `processing` | Provider accepted, not independently verified | Stripe pending |
| `manual_review` (`pending_manual`) | Customer submitted crypto/Wise proof; operator must verify | `manual-payment-submit`, `wise-checkout` |
| `confirmed` | Payment independently verified (account activation is a separate step) | Stripe webhook / `stripe-reconcile`; operator approve of a manual review |
| `failed` | Provider declined or operator rejected | Stripe failure; operator reject |
| `expired` | Stripe session expired | webhook |
| `canceled` | Subscription canceled | webhook |
| `refunded` | Refunded | webhook |
| `disputed` | Chargeback | webhook |
| `past_due` | Renewal payment failed | webhook |

Refund and dispute always win over `active`. A browser redirect, URL parameter,
localStorage value or customer click can never produce `confirmed`.

Mapping examples:

- Stripe checkout created → `pending`
- `checkout.session.completed` but not independently validated → stays
  `pending`/`processing` (never auto-confirmed)
- Verified session (mode `subscription`, USD, canonical amount, plan match,
  subscription id, same-owner application) → `confirmed`
- Crypto/Wise "I have sent the payment" → `manual_review` (`pending_manual`)
- Operator approve → `confirmed` + `activation_pending` (the account is NOT
  activated by payment approval)
- Operator reject → `failed`

---

## 4. Stripe server-side verification

`stripe-webhook` verifies the raw signature with `STRIPE_WEBHOOK_SECRET`, then
parses the event. Confirmation lives in one place:
`supabase/functions/_shared/stripe/sessionValidation.ts` +
`supabase/functions/_shared/stripe/confirmation.ts`. It retrieves the Checkout
Session server-side and requires:

- `mode = subscription`
- USD currency and the canonical amount
- `payment_status` `paid` or `no_payment_required`
- the configured Stripe Price ID / plan match
- a subscription id and a same-owner application
- the authenticated Braxel user identity

A failed check flags the payment for manual review and never confirms it.

`stripe-reconcile` (JWT, rate-limited, payments-gated) recovers a lost
`checkout.session.completed`: it retrieves the session from Stripe and applies
the same validation and the same idempotent confirmation writer. The checkout
success page calls it before polling and offers a "Check payment again" action
that never marks anything paid from the browser.

Handled Stripe events: `checkout.session.completed`, `invoice.paid`,
`invoice.payment_failed`, `customer.subscription.updated`,
`customer.subscription.deleted`, `charge.refunded`, `charge.dispute.created`.

Duplicate/replayed webhooks are idempotent (stable event ids, conditional
updates). Every lifecycle transition writes to `payment_audit_log`.

`stripe-checkout` returns `{ url, pending_payment_id, status: "pending" }` so the
page can poll the caller's own payment while the browser is on Stripe.

---

## 5. Crypto and Wise (manual review)

There is no crypto provider, QR provider, Wise API or banking integration in the
repository. Both methods are manual-review only.

1. The customer requests instructions:
   - `crypto-checkout` returns only the asset/network pairs whose real
     destination is configured, well-formed and allowed by the canonical
     registry (`supabase/functions/_shared/crypto/networks.ts`). The registry
     uses unambiguous labels (`BTC · Bitcoin`, `USDT · TRC20`,
     `USDT · Ethereum`, `ETH · Ethereum`, `USDC · Polygon`, `POL · Polygon`,
     `BNB · BNB Smart Chain`, `ETH · Linea`, `ETH · Base`, `ETH · Arbitrum`,
     `MON · Monad`, `SOL · Solana`) and never renders `BTC · BTC`. Test mode
     does **not** substitute a placeholder: a missing, placeholder, testnet or
     malformed address is unconfigured, never sent.
   - Optional per-destination policy: `_LABEL`, `_MEMO`,
     `_VERIFICATION` and `CRYPTO_REQUIRED_CONFIRMATIONS_<ASSET>_<NETWORK>`
     (legacy `CRYPTO_REQUIRED_CONFIRMATIONS_<NETWORK>` also accepted). A
     malformed policy value fails closed.
   - `wise-checkout` returns only the real destination configured in `WISE_*` —
     `WISE_PAYMENT_LINK` and/or the bank fields, plus `WISE_RECIPIENT_NAME`,
     `WISE_REFERENCE_INSTRUCTIONS`, `WISE_VERIFICATION_INSTRUCTIONS` and the
     approved `WISE_CURRENCY`. Test mode does **not** substitute a placeholder.
   - If nothing usable is configured, both fail closed with a stable code
     (`crypto_destination_unconfigured` / `wise_destination_unconfigured`, HTTP
     503). No wallet, IBAN, SWIFT, link, network, QR, confirmation count or
     expiry is ever fabricated. The UI shows the manual-review message and a
     support contact, not a generic error.
   - The configuration check reports `missing`, `invalid`, `unsupported` or
     `ready` per network and for Wise. Only `ready` produces a payment
     instruction.
   - The server logs only a value-free reason (`network`, `status`, `reason`,
     the env variable NAME) — never an address, IBAN, link or provider body.
2. The customer clicks "I have sent the payment/transfer", which calls
   `manual-payment-submit`:
   - JWT required; the payment is loaded scoped to the JWT user (a foreign id
     is `404`).
   - Only `crypto` / `wise` are eligible; a card payment is rejected.
   - Final statuses (`confirmed`, `rejected`, `refunded`, `disputed`,
     `canceled`) refuse a new submission (`409 invalid_transition`).
   - The request may carry only an optional reference and note (bounded, 120 /
     500 chars). Plan, amount, currency and method come from the stored row.
   - It moves the row to `pending_manual` (metadata merged, audit event
     `manual_submit:<id>`, owner notification, customer acknowledgement email
     with a stable provider idempotency key).
   - It never confirms a payment and never creates an entitlement.
3. An operator verifies the transfer and approves (or rejects / requests info)
   in `/operator/payments`. Approve is the only path from `pending_manual` to
   `confirmed`. Approval calls the shared activation service with
   `activate: false`: it creates/keeps a `plan_activations` row in
   `activation_pending`, never flips `services.activated`, and never sends the
   "account active" email. The customer is redirected to `/dashboard`, which
   shows **Payment: confirmed** and **Account: activation pending** as two
   separate facts. Account activation happens only through the separate
   activation review (see §7).

The required manual-review message is shown when no crypto destination is
configured: "Crypto payment is currently handled by manual review. Contact
support for the current payment instructions." (localized in all 11 locales).

---

## 6. Profile prefill

`Checkout.tsx` loads the JWT user's profile through authenticated Supabase
reads and prefills first name, last name, email, phone, country and address
(street, number, complement, city, state, postal code). Every field is editable;
missing fields are marked required. Profile edits are persisted through the
JWT-verified `profile-submit` Edge Function (never localStorage). The checkout
is resilient to refresh, back button, duplicate clicks and expired sessions; an
incomplete profile is collected inline instead of redirecting away.

---

## 7. Activation and account lifecycle

A verified payment (`confirmed`) triggers
`supabase/functions/_shared/activation/activationService.ts`
`activatePlanFromVerifiedPayment()`, which upserts `plan_activations` (unique
`payment_id`), issues the public `BRX-XXXXXXXX` account id and appends to
`payment_audit_log`. It is idempotent and never overwrites an operator
suspension/disconnection.

**Payment confirmation and account activation are separate.**

- `activate: false` (manual crypto/Wise approval, and any payment confirmation
  that must not grant access) only ensures the activation row exists in
  `activation_pending`. It does **not** set `active`, does **not** write the
  `services` entitlement and does **not** send the "account active" email.
- `activate: true` (the activation review's approve/reinstate, or the explicit
  operator "activate" action in `/operator/payments`) sets `active`, writes the
  `services` entitlement and sends the "account active" email exactly once.
- The Stripe verified-payment contract keeps its existing auto-activation
  behaviour (`activate` defaults to true); it is the only flow that still
  activates on payment confirmation.

The dashboard shows the payment state and the activation state separately
("Payment confirmed" + "Activation pending"). Refunds, disputes and
cancellations never leave a customer marked active when the business rule
requires suspension or review (the operator acts from `/operator/payments`). No
credentials or passwords are emailed; account access uses the secure dashboard
link only.

---

## 8. Emails

`supabase/functions/_shared/emailTemplates.ts` (pure builders) +
`supabase/functions/_shared/userEmail.ts` (delivery) send customer email via
Resend. `supabase/functions/_shared/email.ts` sends owner notifications. No
email key ever reaches the frontend.

Templates: `payment_received`, `payment_pending_manual_review`, `payment_failed`,
`account_activated`, `account_suspended`, `payment_refunded`,
`payment_disputed`. Each email carries the customer name, plan, status, the next
action and a safe dashboard link. It never carries a password, secret, API key,
card data or provider credential, and it never claims a payment is confirmed or
an account is active before the server has verified it.

---

## 9. Operator behavior

`operator-payments` (JWT + `requireOperator`, `app_metadata.operator === true`,
rate-limited) is the only operator payment surface:

- list/detail/audit of payments (customer id/name/email, plan, expected amount,
  method, status, timestamps, activation)
- the customer-submitted manual reference and note (from `metadata.manual_review`)
- `approve_payment | reject_payment | request_info | activate | suspend |
  disconnect | reinstate`
- every decision is a conditional, idempotent update that appends a stable
  `payment_audit_log` event with the operator as actor.

UI: `/operator/payments`.

---

## 10. Security protections

- JWT verification on every payment endpoint; ownership scoping
  (`.eq("user_id", user.id)`); a foreign id returns 404 (no IDOR).
- RLS on `pending_payments`, `plan_activations`, `payment_audit_log`;
  service-role-only writes.
- Operator authorization is server-side (`app_metadata.operator === true`).
- Per-IP and per-user rate limits on sensitive endpoints (including
  `manual-payment-submit`).
- Bounded JSON bodies (`readJsonBody`), input validation, safe error codes (raw
  provider errors are never shown to customers).
- Idempotency: stable checkout idempotency keys, `409 duplicate_checkout`,
  duplicate webhook handling, idempotent activation and email.
- No client-side payment confirmation, no trust in localStorage, URL price,
  client user id or browser redirect parameters.
- No secret, card number or provider response body is logged or returned.

### 10.1 Every order-creating function requires a session

A plan can only be bought by a signed-in customer. The client sends the plan CTA
to `/login` with `/checkout?plan=<key>` as the return path, `/checkout` itself is
wrapped in `RequireSession`, and the server repeats the check: each function
below returns `401` without a valid JWT and reads the owner from
`supabase.auth.getUser(token)` — never from the request body.

| Function | What it creates / reads | Credential |
| --- | --- | --- |
| `stripe-checkout` | `pending_payments` row + Stripe Checkout session (the `applicationId` must belong to the caller) | user JWT |
| `wise-checkout` | `pending_payments` row for a bank transfer | user JWT |
| `crypto-checkout` | `pending_payments` row for an on-chain transfer | user JWT |
| `application-ensure` | `applications` row for the selected plan | user JWT |
| `manual-payment-submit` | moves the caller's own payment to `pending_manual` | user JWT |
| `payment-status` | reads the caller's own payment | user JWT |
| `checkout-config` | which methods are serviceable | user JWT |
| `stripe-portal` | the caller's own Stripe billing portal | user JWT |
| `stripe-reconcile` | confirms the caller's own Stripe session | user JWT |
| `stripe-webhook` | confirms payments | Stripe signature (`verify_jwt = false` by design) |
| `crypto-auto-confirm` | on-chain confirmation | service-role key compared in-function |
| `crypto-confirmation` | on-chain confirmation | `ADMIN_SECRET` |
| `test-confirm-payment` | test-mode confirmation | `TEST_CONFIRM_SECRET` + `TEST_PAYMENT_MODE=true` |
| `card-checkout`, `paypal-checkout` | nothing — hard-disabled, `410` | none (no payment is processed) |

`npm run check:auth` fails if a function loses its token check, if `verify_jwt`
is turned off for one of them, or if an owner policy on `pending_payments`,
`payments`, `applications` or `services` stops being `user_id = auth.uid()`.

Deploy after a change (Edge Functions do not deploy from `git push`):

```bash
supabase functions deploy stripe-checkout wise-checkout crypto-checkout \
  application-ensure manual-payment-submit payment-status checkout-config \
  stripe-portal stripe-reconcile --project-ref "$SUPABASE_PROJECT_ID"
```

---

## 11. Secrets / environment

| Name | Purpose |
| --- | --- |
| `STRIPE_SECRET_KEY` | Stripe API (test mode key only) |
| `STRIPE_WEBHOOK_SECRET` | Webhook signature verification |
| `STRIPE_PRICE_STARTER_USD` … `STRIPE_PRICE_ENTERPRISE_USD` | Canonical Stripe Prices |
| `STRIPE_SUCCESS_URL` / `STRIPE_CANCEL_URL` | Hosted Checkout redirects |
| `PAYMENTS_ENABLED` / `TEST_PAYMENT_MODE` | Server payments gate |
| `WISE_*` | Wise/bank destination (unset → manual review only) |
| `WISE_PAYMENT_LINK` / `WISE_RECIPIENT_NAME` / `WISE_REFERENCE_INSTRUCTIONS` / `WISE_CURRENCY` | Approved Wise link, recipient, reference copy and currency |
| `WISE_HOLDER_NAME` / `WISE_BANK_NAME` / `WISE_ACCOUNT_NUMBER` or `WISE_IBAN` (+ optional `WISE_ROUTING_NUMBER`, `WISE_SWIFT`) | Direct bank details |
| `WISE_VERIFICATION_INSTRUCTIONS` | Optional operator verification copy shown to the customer |
| `CRYPTO_DESTINATION_BTC_BITCOIN` | Real BTC Bitcoin address (never a testnet address) |
| `CRYPTO_DESTINATION_USDT_TRC20` | Real USDT TRC20 address |
| `CRYPTO_DESTINATION_USDT_ETHEREUM` | Real USDT Ethereum address |
| `CRYPTO_DESTINATION_ETH_ETHEREUM` | Real ETH Ethereum address |
| `CRYPTO_DESTINATION_USDC_POLYGON` | Real USDC Polygon address |
| `CRYPTO_DESTINATION_POL_POLYGON` | Real POL Polygon address (separate from USDC) |
| `CRYPTO_DESTINATION_BNB_BSC` | Real BNB Smart Chain address |
| `CRYPTO_DESTINATION_ETH_LINEA` | Real ETH Linea address |
| `CRYPTO_DESTINATION_ETH_BASE` | Real ETH Base address |
| `CRYPTO_DESTINATION_ETH_ARBITRUM` | Real ETH Arbitrum address |
| `CRYPTO_DESTINATION_MON_MONAD` | Real MON Monad address |
| `CRYPTO_DESTINATION_SOL_SOLANA` | Real Solana address |
| `CRYPTO_DESTINATION_<...>_LABEL` / `_MEMO` / `_VERIFICATION` | Optional human label, memo/tag and operator verification copy |
| `CRYPTO_REQUIRED_CONFIRMATIONS_<ASSET>_<NETWORK>` | Optional approved confirmation policy (legacy `CRYPTO_REQUIRED_CONFIRMATIONS_<NETWORK>` accepted) |
| `CRYPTO_ALLOWED_NETWORKS` / `CRYPTO_ALLOWED_ASSETS` | Optional CSV allowlists (dropped networks never appear) |
| `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_TO` | Email delivery |
| `APP_URL` | Dashboard link in emails |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` | Platform |

Canonical allowlist values:

- `CRYPTO_ALLOWED_NETWORKS`: `BTC,TRC20,USDT_ETH,ETH,POLYGON,POL_POLYGON,BNB,LINEA,BASE,ARBITRUM,MONAD,SOL`.
  The input aliases `BSC` (BNB), `MATIC` (legacy USDC `POLYGON` pair), `POL`
  (`POL_POLYGON`) and `ETHEREUM` (ETH) are normalised, but prefer the canonical
  ids.
- `CRYPTO_ALLOWED_ASSETS`: `BTC,USDT,ETH,USDC,POL,BNB,MON,SOL`.
  `USDT` covers both TRC20 and USDT_ETH. `USDC` is the Polygon USDC pair;
  `POL` is the separate Polygon POL pair. `MATIC` is not an asset.

Leave `WISE_*` and `CRYPTO_DESTINATION_*` unset unless real destinations exist;
the manual-review message is the correct production state until then. Never use
a test, testnet, example or placeholder value: the server rejects those and the
UI never displays them. Keep these values in Supabase Edge Function secrets —
never in `VITE_*`, the bundle, commits, logs or documentation.

### 11.1 Configuration check

`make check-payment-config` (or
`deno run -A scripts/check-payment-config.ts`) prints, for every crypto network
and for Wise, whether the destination is `MISSING`, `INVALID` or `READY`. It
never prints a destination value. Add `--strict` to exit non-zero on `INVALID`
(a malformed address or a non-https Wise link). `checkout-config` also returns a
value-free `configuration` status so the checkout can tell a missing destination
apart from an invalid one.

---

## 12. Test-Mode procedure

1. Create or use a test account and sign in.
2. Choose each plan from `/pricing`; confirm the canonical USD price.
3. Confirm the profile prefill shows first/last name, email, phone and address,
   and that missing fields are marked required.
4. Card: click "Continue to secure card payment".
5. On Stripe Checkout use test card `4242 4242 4242 4242`, any future expiry, any
   CVC.
6. Confirm the redirect back to `/checkout/success`.
7. Confirm the webhook is delivered (Stripe CLI or dashboard) and the session is
   validated server-side.
8. Confirm the payment state becomes `confirmed` only after verification.
9. Confirm the dashboard shows the payment status and the separate activation
   status.
10. Confirm the confirmation email (name, plan, status, next step, dashboard
    link) and that it contains no secret.
11. Confirm activation remains a separate, operator-controlled state.
12. Test a failed payment (`4000 0000 0000 0002`) and a duplicate retry; confirm
    `409 duplicate_checkout` is shown as a duplicate, not a crash.
13. Crypto/Wise: request instructions, click "I have sent the payment/transfer",
    and confirm the payment becomes `manual_review`/`pending_manual` — never
    `confirmed`. Approve it as an operator and confirm it then becomes
    `confirmed` and activates.

Never use live keys or live payments.

---

## 13. Known limitations / manual configuration

- No automated crypto or Wise integration exists; both are manual review.
- In test mode the crypto/Wise destinations are safe placeholders, not real
  addresses or bank details.
- The `applications` row (terms/privacy consent) is still created by the
  checkout ensure step; legal consent copy is unchanged.
- Refund/dispute/cancellation handling for an already-active customer is an
  operator/business decision (see `docs/account-lifecycle-runbook.md`); it is
  not fully automated.
- Production deploy requires applying migrations, deploying the new
  `manual-payment-submit` function and configuring the Stripe webhook endpoint
  with the seven events above.
