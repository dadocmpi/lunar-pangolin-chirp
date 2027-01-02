# Page purpose — one line per page

Before touching a page, state what the visitor needs to do there. Keep only
what serves that purpose. Home (and the shared Navbar/Footer) is the frozen
reference and stays unchanged.

| Page | What the visitor needs to do there |
| --- | --- |
| `/` | Understand what Braxel Markets is, then view plans or request early access. (Reference — unchanged.) |
| `/pricing` | Compare the four plans and choose the one to request access for. |
| `/how-it-works` | See the steps from request to dashboard and the limits, then request access. |
| `/faq` | Get a direct answer to a common question, then request early access if still needed. |
| `/early-access` | Understand what early access includes and excludes, then request access. |
| `/contact` | Send a message about access, plans or support. |
| `/about` | Understand who Braxel Markets is and what Phase 1 does and does not do. |
| `/providers` | Check which providers are supported and their real state, then create an account. |
| `/provider-disclosure` | Understand that Lucid is the external account provider and what Braxel can and cannot do. |
| `/tradovate` | Understand the provider integration is disabled, demo or read-only, then request access. |
| `/accounts` | Understand account activation is not open and request access or check provider compatibility. |
| `/terms` | Read the Terms of Service. |
| `/privacy` | Read the Privacy Policy. |
| `/risk-disclosure` | Read the risk warnings. |
| `/login` | Sign in to an account. |
| `/register` | Create an account. |
| `/reset-password` | Set a new password from a recovery link. |
| `/auth-callback` | Confirm an email link and continue. |
| `/complete-profile` | Finish the two-step registration (phone, country, address). |
| `/apply` | Confirm the chosen plan and consents before continuing. |
| `/checkout` | Review the plan and pay, or request access while checkout is closed. |
| `/checkout/success` | Confirm the payment status after returning from checkout. |
| `/application-received` | Know the request was received and what happens next. |
| `/onboarding` | Select a provider, accept the consents and choose a plan. |
| `/dashboard/*` | Manage accounts, activity, integrations, support and profile. |
| `/operator/*` | Operators review payments, activations and archive test accounts. |
| `404` | Return to a valid page. |

## Objective trims applied (this pass)

- **`/pricing`** — removed the duplicate `RISK` risk sentence from the highlighted
  risk box (the pricing facts grid already shows the risk statement; the box now
  keeps only the Phase 1 statement and customer responsibility), moved the
  provider note below the plan facts so the page opens with plans, and removed
  the bottom link row that duplicated the footer.
- **`/faq`** — replaced the bottom row of five footer-duplicate links with the
  single primary action ("Request early access").
- **`/providers`** — removed the duplicate bottom "Request early access" CTA
  (the hero already has the primary action) and the two secondary links that
  duplicated the footer.
- **`/provider-disclosure`** — removed the two secondary bottom links that
  duplicated the footer; kept the single primary CTA.
- **`/tradovate`** — removed the secondary "Read the FAQ" bottom link that
  duplicated the footer; kept the single primary CTA.

Each page keeps one `<h1>`, one short intro and one primary action. Legal and
risk pages keep their risk warnings; internal notes were removed separately (see
`docs/removed-content.md`).
