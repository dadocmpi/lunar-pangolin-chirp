# Removed content log

Every internal note, placeholder and draft label removed from customer-facing
pages, emails and the 11 locales. Nothing was replaced with invented
information: where a sentence or section depended on missing data it was
removed, and the remaining text kept complete and natural.

Risk warnings, "no guaranteed results", early-access/availability notices,
consent links and login/checkout-required text were kept.

## 1. Legal owner-placeholder block (Terms, Privacy, Risk Disclosure)

Removed the `LegalOwnerPlaceholders` component and rendered block:

- Heading: "Owner confirmation required"
- Intro: "The items below are not published as facts. They must be confirmed and supplied by the owner (and, where required, counsel) before launch."
- 10 `[OWNER CONFIRMATION REQUIRED]` items removed from `PHASE1.legal.ownerPlaceholders`:
  1. Legal entity name, registration number and registered address
  2. Regulatory status, licence or exemption, and the jurisdictions served
  3. Fee, renewal, cancellation and refund definitions
  4. Custody statement (none in Phase 1) and provider relationships
  5. KYC/AML policy and whether identity verification applies
  6. Data controller, retention periods and international transfers
  7. Affiliate disclosure and any commercial relationships
  8. Service levels and support hours
  9. Founder/profile claims and authorisation to publish them
  10. Final risk wording approved by counsel
- File `src/components/LegalOwnerPlaceholders.tsx` deleted.

## 2. Draft banners and internal keys (11 locales)

- `legalDraftBanner`: "This page is a draft under legal review and is not yet final." — removed from Terms, Privacy, Risk Disclosure, `/accounts` and the Plan-active checklist; key removed from all 11 locales.
- `legalReview.title`: "Draft under legal review" — unused key removed from all 11 locales.
- `phase1.ownerPlaceholder`: "Owner confirmation required" — unused key removed from all 11 locales.

## 3. `[PLACEHOLDER: …]` legal strings (11 locales)

### Privacy Policy (`privacyPage`)
- `legalBasisText` ("Our legal basis … is [PLACEHOLDER: legal basis …]") — section removed.
- `retentionText` ("We retain your personal data for [PLACEHOLDER: retention period] …") — section removed.
- `thirdPartiesText` ("… such as [PLACEHOLDER: list of processors …]") — section removed.
- `userRightsText` — final sentence "To exercise these rights, please contact us at [PLACEHOLDER: …]." removed in all 11 locales.
- `contactText` ("… our Data Protection Officer at [PLACEHOLDER: DPO email or contact].") — section removed (the public support email remains in the footer).

### Terms of Service (`termsPage`)
- `entityText` ("[Legal Entity Name, Registration Number, Jurisdiction]") — section removed.
- `disputeResolutionText` (governing law / courts of `[PLACEHOLDER: jurisdiction]`) — section removed.
- `effectiveDateText` ("Effective Date: [PLACEHOLDER: date]") — section removed.
- `contactText` ("… please contact us at [PLACEHOLDER: contact email or address].") — section removed (support email remains in the footer).
- `accountTerminationText` — first sentence (notice period `[PLACEHOLDER]`) removed; kept "Braxel Markets may terminate immediately for breach of terms, illegal activity, or regulatory requirements."
- `changesToTermsText` — middle sentence (notice period `[PLACEHOLDER]`) removed; kept the modification right and the material-change clause.

### Financial Disclaimer (`disclaimerPage`)
- `notLicensedText` — the jurisdiction clause (`in [PLACEHOLDER: jurisdiction]`) removed in all 11 locales; kept "Braxel Markets is not currently represented as a licensed or regulated financial institution." and "Please verify the regulatory status applicable to your location."

## 4. Plan-active checklist and activation risk text (11 locales)

- `planActive.tools` placeholder list removed ("Execution tool A (placeholder)", "Execution tool B (placeholder)" and their steps) — array and rendering removed.
- `planActive.step1Body` — trailing clause "the steps below are a placeholder" removed in all 11 locales.
- `activation.riskDraft` — leading "Draft text — pending legal review." removed in all 11 locales; kept the risk statement ("Braxel Markets provides signals only. We do not operate your account, do not hold your funds and do not guarantee any result. Trading involves risk of loss.").

## 5. Phase 1 content (`src/content/phase1.ts`)

- Home pricing body — "Paid checkout is disabled unless the owner confirms that the subscription is legally and operationally approved. Until then, every plan CTA opens an access request." replaced with "Paid checkout is not open yet; every plan CTA opens an access request."
- Pricing availability — removed "Paid checkout is disabled unless the owner approves the software subscription."
- Pricing cancellation — removed "Cancellation terms are pending final legal confirmation."
- Pricing refunds — removed "Refund terms are pending final legal confirmation."; kept "No refund is promised."
- Pricing renewal — removed "Renewal terms are pending final legal confirmation."
- Home FAQ "How is billing handled?" — removed "Paid checkout is disabled unless the owner confirms that billing is legally and operationally approved."
- Home FAQ "Can I cancel?" — removed "Cancellation and refund terms are pending final legal confirmation and are shown on the legal pages."
- Provider `noPartnershipClaim` — removed "unless the owner has verified and approved it".
- Provider `relationshipStatusConfirmed` — "The owner has confirmed a verified provider relationship. Approval details are shown during onboarding." → "A verified provider relationship is confirmed. Details are shown during onboarding."
- Terms addition "Subscriptions" — removed "Paid checkout is disabled unless the owner confirms that the subscription is legally and operationally approved. Renewal, cancellation and refund terms require final legal confirmation."

## 6. Home FAQ "Can I cancel?" (11 locales, `BelowHeroSections.tsx`)

Removed the "pending legal confirmation" sentence in all 11 locales and left a
short direct answer (e.g. EN "Contact support to request cancellation.").

## 7. Support chatbot knowledge (`supabase/functions/_shared/chat/knowledge.ts`)

- `security_privacy` body — removed "The published Privacy Policy is a DRAFT pending legal review;" (kept the data-rights sentence).
- `legal_documents` answer — "The Terms, Privacy Policy and Financial Disclaimer pages are drafts pending legal review." → "… are published on this site."
- `legal_documents` body — "… are DRAFTS pending legal review." → "… are published on this site."
- Test `support-chat-tests.ts` updated to assert these draft notes are absent.

## 7b. `/accounts` disabled-state intro (11 locales)

Removed the implementation detail "Provider links appear only when an official
affiliate link is configured." from `accounts.disabledBody` in all 11 locales.
Kept "The account activation flow is not open right now. You can still request
access and we will explain the next step." and the affiliate-commission
disclosure.

## 8. Gates updated to enforce the new rule

- `scripts/check-phase1.mjs` section [10] now asserts no internal placeholders/owner-placeholder component remain.
- `scripts/e2e-phase1.mjs` and `scripts/e2e-public-audit.mjs` assert the legal pages contain no `OWNER CONFIRMATION REQUIRED`, `[PLACEHOLDER` or draft banner.

## 9. Final audit addendum (2027-01-02, `design/site-standard` — PR #108 continuation)

- Deleted dead code: `src/pages/OperatorDashboard.tsx` (superseded by the
  per-domain operator routes; unreferenced repo-wide) and
  `src/components/ApplicationCard.tsx` (unused by the apply/checkout flow).
- Pricing meta descriptions in all 11 locales trimmed to the first sentence,
  removing the "Managed Capital" concept from browser meta everywhere;
  `scripts/check-phase1.mjs` now gates this.
- Legacy design tokens normalized in page-owned files (surface
  `#1A1A1A`/`#0B0E14` → `#0A0E15`, gold hover `#B08D48` → `#D6B874`, light gold
  `#E4C88B` → `#E4C980`); the last raw arbitrary `text-[0.8rem]` was removed
  from `src/components/ui/calendar.tsx` (`text-xs`).
- `/provider-disclosure` wide-tracked headings (`tracking-[0.3em]`/`0.4em`)
  gained `break-words` so long uppercase words can never overflow a 390 px
  viewport (caught by the page-matrix mobile pass).
- Activation-review status emails and KYC decision emails converted from
  Portuguese-only to localized customer emails (all 11 locales), and the
  account-activated email is localized too. Emails follow the customer's
  stored language preference and always carry a dashboard link.
