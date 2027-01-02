# Design verification matrix — every page vs the home standard

Generated 2027-01-02T19:28:22.526Z from `docs/qa/page-matrix.json` (captured by
`scripts/design-page-matrix.mjs` against a mock build served on
`BASE_URL=http://127.0.0.1:4322`). Home is the measured reference: page title
`t-hero` = **34px mobile / 52px desktop**.

A page **matches the home standard** when, at that viewport, it has exactly one
h1 at the same role size, an h2 at the section role size, no horizontal
overflow, no text below 12px, no clipped text, no leaked i18n keys, no broken
images and no console/page errors. **Languages** passes when all 11 locales
render with the correct `lang`/RTL `dir`, no raw keys, a title and no
overflow.

| Page | Path | Access | Home desktop | Home mobile | 11 languages | Desktop | Mobile |
| --- | --- | --- | --- | --- | --- | --- | --- |

| Home | `/` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/home-desktop.png) | [PNG](docs/assets/verification/home-mobile.png) |
| Pricing | `/pricing` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/pricing-desktop.png) | [PNG](docs/assets/verification/pricing-mobile.png) |
| Early access | `/early-access` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/early-access-desktop.png) | [PNG](docs/assets/verification/early-access-mobile.png) |
| How it works | `/how-it-works` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/how-it-works-desktop.png) | [PNG](docs/assets/verification/how-it-works-mobile.png) |
| About | `/about` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/about-desktop.png) | [PNG](docs/assets/verification/about-mobile.png) |
| FAQ | `/faq` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/faq-desktop.png) | [PNG](docs/assets/verification/faq-mobile.png) |
| Contact | `/contact` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/contact-desktop.png) | [PNG](docs/assets/verification/contact-mobile.png) |
| Providers | `/providers` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/providers-desktop.png) | [PNG](docs/assets/verification/providers-mobile.png) |
| Provider disclosure | `/provider-disclosure` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/provider-disclosure-desktop.png) | [PNG](docs/assets/verification/provider-disclosure-mobile.png) |
| Tradovate | `/tradovate` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/tradovate-desktop.png) | [PNG](docs/assets/verification/tradovate-mobile.png) |
| Accounts | `/accounts` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/accounts-desktop.png) | [PNG](docs/assets/verification/accounts-mobile.png) |
| Onboarding | `/onboarding` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/onboarding-desktop.png) | [PNG](docs/assets/verification/onboarding-mobile.png) |
| Terms | `/terms` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/terms-desktop.png) | [PNG](docs/assets/verification/terms-mobile.png) |
| Privacy | `/privacy` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/privacy-desktop.png) | [PNG](docs/assets/verification/privacy-mobile.png) |
| Risk disclosure | `/risk-disclosure` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/risk-disclosure-desktop.png) | [PNG](docs/assets/verification/risk-disclosure-mobile.png) |
| Disclaimer (redirect) | `/disclaimer` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/disclaimer-redirect-desktop.png) | [PNG](docs/assets/verification/disclaimer-redirect-mobile.png) |
| Login | `/login` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/login-desktop.png) | [PNG](docs/assets/verification/login-mobile.png) |
| Register | `/register` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/register-desktop.png) | [PNG](docs/assets/verification/register-mobile.png) |
| Reset password | `/reset-password` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/reset-password-desktop.png) | [PNG](docs/assets/verification/reset-password-mobile.png) |
| Auth callback | `/auth-callback` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/auth-callback-desktop.png) | [PNG](docs/assets/verification/auth-callback-mobile.png) |
| Not found | `/no-such-page` | public | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/not-found-desktop.png) | [PNG](docs/assets/verification/not-found-mobile.png) |
| Complete profile | `/complete-profile` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/complete-profile-desktop.png) | [PNG](docs/assets/verification/complete-profile-mobile.png) |
| Application received | `/application-received` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/application-received-desktop.png) | [PNG](docs/assets/verification/application-received-mobile.png) |
| Apply | `/apply?plan=starter` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/apply-desktop.png) | [PNG](docs/assets/verification/apply-mobile.png) |
| Checkout | `/checkout?plan=starter` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/checkout-desktop.png) | [PNG](docs/assets/verification/checkout-mobile.png) |
| Checkout success | `/checkout/success` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/checkout-success-desktop.png) | [PNG](docs/assets/verification/checkout-success-mobile.png) |
| Dashboard (root) | `/dashboard` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-desktop.png) | [PNG](docs/assets/verification/dashboard-mobile.png) |
| My accounts | `/dashboard/accounts` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-accounts-desktop.png) | [PNG](docs/assets/verification/dashboard-accounts-mobile.png) |
| Overview | `/dashboard/overview` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-overview-desktop.png) | [PNG](docs/assets/verification/dashboard-overview-mobile.png) |
| Payment activity | `/dashboard/activity` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-activity-desktop.png) | [PNG](docs/assets/verification/dashboard-activity-mobile.png) |
| Integrations | `/dashboard/integrations` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-integrations-desktop.png) | [PNG](docs/assets/verification/dashboard-integrations-mobile.png) |
| Provider | `/dashboard/provider` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-provider-desktop.png) | [PNG](docs/assets/verification/dashboard-provider-mobile.png) |
| Support | `/dashboard/support` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-support-desktop.png) | [PNG](docs/assets/verification/dashboard-support-mobile.png) |
| Profile | `/dashboard/profile` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-profile-desktop.png) | [PNG](docs/assets/verification/dashboard-profile-mobile.png) |
| Settings | `/dashboard/settings` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-settings-desktop.png) | [PNG](docs/assets/verification/dashboard-settings-mobile.png) |
| Withdrawals | `/dashboard/withdrawals` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-withdrawals-desktop.png) | [PNG](docs/assets/verification/dashboard-withdrawals-mobile.png) |
| Performance | `/dashboard/performance` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-performance-desktop.png) | [PNG](docs/assets/verification/dashboard-performance-mobile.png) |
| Terminal | `/dashboard/terminal` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-terminal-desktop.png) | [PNG](docs/assets/verification/dashboard-terminal-mobile.png) |
| Activation | `/dashboard/activation` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-activation-desktop.png) | [PNG](docs/assets/verification/dashboard-activation-mobile.png) |
| Account details | `/dashboard/accounts/BRX-12345678` | session | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/dashboard-account-details-desktop.png) | [PNG](docs/assets/verification/dashboard-account-details-mobile.png) |
| Operator activations | `/operator/activations` | operator | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/operator-activations-desktop.png) | [PNG](docs/assets/verification/operator-activations-mobile.png) |
| Operator payments | `/operator/payments` | operator | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/operator-payments-desktop.png) | [PNG](docs/assets/verification/operator-payments-mobile.png) |
| Operator archive | `/operator/archive` | operator | ✅ | ✅ | ✅ | [PNG](docs/assets/verification/operator-archive-desktop.png) | [PNG](docs/assets/verification/operator-archive-mobile.png) |

**43 / 43 pages fully pass** (desktop + mobile + 11 languages).

## Design-token audit

No legacy gold/panel tokens in page-owned files (frozen home components are the reference).

Screenshots: `docs/assets/verification/*-desktop.png` / `*-mobile.png`.
Machine-readable report: `docs/qa/page-matrix.json`.
