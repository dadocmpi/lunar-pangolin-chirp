// ============================================================================
// Phase 1 public copy — one source for the non-custodial early-access launch.
//
// This module contains marketing/legal prose only. It has no price table (the
// canonical prices live in src/lib/plans.ts and on the server) and no claim
// about returns, custody, licensing or provider relationships.
// ============================================================================

export const PHASE1 = {
  productName: "Braxel Early Access",
  alternateName: "Braxel Founder Access",
  primaryMessage:
    "Access algorithmic trading tools, market insights and platform features for your own brokerage account.",
  riskShort:
    "Trading involves substantial risk of loss. Past performance does not guarantee future results. Braxel Markets does not guarantee profits, returns or capital preservation.",
  phase1Statement:
    "Phase 1 provides access to software, signals, analytics and related platform features. It does not accept, hold or manage customer investment capital.",
  responsibility:
    "Customers remain responsible for their own brokerage accounts and trading decisions.",
  custodyNotice:
    "Braxel does not hold customer funds. Trading involves substantial risk of loss. The customer remains responsible for their own brokerage account and trading decisions.",
  brokerNotice:
    "Broker integrations may be unavailable, limited to demo mode, or read-only during Phase 1.",
  unavailable: "This feature is not currently available in Phase 1.",

  home: {
    eyebrow: "NON-CUSTODIAL EARLY ACCESS",
    heroTitle: "BRAXEL EARLY ACCESS",
    heroSubtitle:
      "Software, trading tools and market insights for self-directed traders. You keep your own brokerage account.",
    primaryCta: "Request Early Access",
    secondaryCta: "View Plans",
    providesTitle: "What Braxel provides",
    provides: [
      "Early access to the Braxel platform",
      "Access to the trading tools that are available in Phase 1",
      "Market analytics and methodology content",
      "Signals, only when the signal service is actually available",
      "Dashboard access and onboarding support",
      "A demo or read-only broker integration",
    ],
    receiveTitle: "What you receive",
    receive: [
      "A software/access subscription, billed monthly in USD when checkout is approved",
      "A dashboard with your access status, tools and support",
      "Documentation of what is available now and what is not",
    ],
    notReceiveTitle: "What you do not receive",
    notReceive: [
      "No investment, deposit, fund or managed-capital product",
      "No custody of your money and no transfer of capital to Braxel",
      "No profit sharing and no promise of profits or returns",
      "No live order execution, automated trading or copy trading",
      "No customer deposits, withdrawals or capital balances",
      "No guaranteed withdrawals, liquidity or capital protection",
    ],
    factsTitle: "Straight answers",
    facts: [
      {
        q: "Does Braxel hold customer money?",
        a: "No. Braxel does not receive, hold, custody or manage customer funds in Phase 1.",
      },
      {
        q: "Does Braxel place orders?",
        a: "No. Braxel does not place, modify or close orders. Any trading is done by the customer in their own brokerage account.",
      },
      {
        q: "Is the Tradovate integration demo, read-only or live?",
        a: "Demo or read-only only. Live mode is disabled and the server rejects it. The integration can read fills and performance; it cannot trade.",
      },
      {
        q: "What is the next step?",
        a: "Request early access. We review the request and contact you by email with the available options.",
      },
    ],
  },

  earlyAccess: {
    eyebrow: "EARLY ACCESS",
    title: "BRAXEL EARLY ACCESS",
    subtitle: "Braxel Founder Access",
    intro:
      "Braxel Early Access is a non-custodial software and tools subscription for self-directed traders. It is not an investment opportunity, a fund, a deposit, managed capital or a profit-sharing arrangement.",
    includedTitle: "Included in early access",
    included: [
      "Platform and dashboard access",
      "Available trading tools and analytics",
      "Methodology and educational content",
      "Onboarding support",
      "Demo or read-only broker integration",
      "Signals, only if the signal service is implemented and available",
    ],
    notIncludedTitle: "Not included — by design",
    notIncluded: [
      "Investment advice or portfolio management",
      "Custody, deposits, withdrawals or capital balances",
      "Live trading, automated execution or copy trading",
      "Profit sharing or performance fees",
      "No guarantee of access, returns or profits",
    ],
    pricingTitle: "Early-access pricing",
    pricingBody:
      "Plans are monthly software/access subscriptions quoted in USD. Paid checkout is disabled unless the owner confirms that the subscription is legally and operationally approved. Until then, every plan CTA opens an access request.",
    cta: "Request Early Access",
    plansCta: "View Plans",
  },

  pricing: {
    eyebrow: "EARLY ACCESS PLANS",
    title: "ACCESS PLANS",
    subtitle: "MONTHLY SOFTWARE SUBSCRIPTION",
    intro:
      "Each plan is a monthly subscription for access to software and tools. It is not a deposit, investment, managed capital or a share of profits. Prices are quoted and charged in USD.",
    billingLabel: "Billing frequency",
    billingValue: "Monthly, in USD",
    availabilityLabel: "Availability",
    availabilityValue:
      "Available during onboarding. Paid checkout is disabled unless the owner approves the software subscription.",
    cancellationLabel: "Cancellation",
    cancellationValue:
      "Contact support to cancel. Cancellation terms are pending final legal confirmation.",
    refundsLabel: "Refunds",
    refundsValue:
      "Refund terms are pending final legal confirmation. No refund is promised on this page.",
    renewalLabel: "Renewal",
    renewalValue:
      "Monthly renewal while the subscription is active. Renewal terms are pending final legal confirmation.",
    eligibilityLabel: "Eligibility",
    eligibilityValue:
      "Adults (18+) who can lawfully use trading software in their jurisdiction. Eligibility is confirmed during onboarding.",
    jurisdictionLabel: "Jurisdiction",
    jurisdictionValue:
      "Access may not be available in every country. Jurisdiction restrictions are confirmed before access is granted.",
    riskLabel: "Risk",
    riskValue:
      "Trading involves substantial risk of loss. Past performance does not guarantee future results. Braxel does not guarantee profits, returns or capital preservation.",
    cta: "Request Early Access",
    paymentsDisabled:
      "Paid checkout is disabled. Request early access and we will contact you with the next step.",
    planFeatures: {
      starter: [
        "Dashboard access",
        "Market insights",
        "Onboarding support",
        "Demo or read-only integration",
      ],
      professional: [
        "Everything in Platform Access",
        "Signals when the signal service is available",
        "Signal methodology notes",
      ],
      business: [
        "Everything in Signal Access",
        "Analytics and performance tools",
        "Methodology library",
      ],
      enterprise: [
        "Everything in Analytics Access",
        "Priority onboarding",
        "Direct support channel",
      ],
    } as Record<string, string[]>,
  },

  faq: {
    eyebrow: "FAQ",
    title: "FREQUENTLY ASKED QUESTIONS",
    items: [
      {
        q: "What is Braxel Early Access?",
        a: "It is a non-custodial software and tools subscription. You get access to the Braxel platform, available tools, market insights and onboarding support for your own brokerage account.",
      },
      {
        q: "Does Braxel trade on my behalf?",
        a: "No. Braxel does not place, modify or close orders. You remain responsible for your own brokerage account and trading decisions.",
      },
      {
        q: "Does Braxel hold or manage my money?",
        a: "No. Braxel does not receive, hold, custody or manage customer funds. There is no managed capital, deposit or fund product.",
      },
      {
        q: "Is this an investment or a profit-sharing arrangement?",
        a: "No. It is a software/access subscription. Braxel does not promise profits, returns or capital preservation and does not share in your results.",
      },
      {
        q: "What does the Tradovate integration do?",
        a: "It connects in demo or read-only mode to read fills and performance. Live mode is disabled, and it cannot place orders. Braxel never stores a Tradovate password in plaintext.",
      },
      {
        q: "Can I deposit money into Braxel?",
        a: "No. Customer deposits, capital contributions and managed-capital payments are disabled in Phase 1.",
      },
      {
        q: "Can I withdraw money from Braxel?",
        a: "No. Braxel does not hold customer funds, so there is no customer balance to withdraw. Withdrawals are disabled in Phase 1.",
      },
      {
        q: "Are signals included?",
        a: "Signals are included only when the signal service is actually implemented and available for your plan. The pricing page states what is available now.",
      },
      {
        q: "How do I get access?",
        a: "Use Request Early Access, choose a plan and tell us your country and experience level. We review the request and reply by email.",
      },
      {
        q: "How is billing handled?",
        a: "Plans are monthly software subscriptions quoted in USD. Paid checkout is disabled unless the owner confirms that billing is legally and operationally approved.",
      },
      {
        q: "Can I cancel?",
        a: "Contact support to cancel. Cancellation and refund terms are pending final legal confirmation and are shown on the legal pages.",
      },
      {
        q: "Does Braxel guarantee results?",
        a: "No. Trading involves substantial risk of loss. Past performance does not guarantee future results, and Braxel does not guarantee profits, returns or capital preservation.",
      },
    ],
  },

  tradovate: {
    eyebrow: "INTEGRATION",
    title: "TRADOVATE INTEGRATION",
    subtitle: "Disabled, demo or read-only — never live",
    intro:
      "The Tradovate integration is optional. When enabled, it connects in demo or read-only mode to read fills and performance for your own account. It cannot place, modify or cancel orders.",
    modesTitle: "Supported modes",
    modes: [
      {
        name: "Disabled",
        body: "The integration is switched off. No connection is offered and no provider call is made.",
      },
      {
        name: "Demo",
        body: "Connects to a Tradovate demo environment in read-only mode. No live orders.",
      },
      {
        name: "Read-only",
        body: "Reads fills, positions and performance from an allowed environment. It cannot trade.",
      },
    ],
    statesTitle: "Connection states",
    states: [
      "Not connected",
      "Connecting",
      "Connected in demo mode",
      "Connected read-only",
      "Live mode disabled",
      "Connection error",
      "Disconnected",
    ],
    securityTitle: "Credentials and data",
    security: [
      "Braxel never stores a Tradovate password in plaintext.",
      "Credentials are encrypted server-side and are never returned to the browser.",
      "The browser never receives a provider token or password.",
      "You can disconnect at any time; disconnect deletes the stored credentials.",
      "Balances, P&L, trades and performance are shown only when they come from a real authenticated provider response.",
    ],
    notice:
      "Braxel does not hold customer funds. Trading involves substantial risk of loss. The customer remains responsible for their own brokerage account and trading decisions.",
    cta: "Request Early Access",
  },

  legal: {
    ownerPlaceholders: [
      "Legal entity name, registration number and registered address",
      "Regulatory status, licence or exemption, and the jurisdictions served",
      "Fee, renewal, cancellation and refund definitions",
      "Custody statement (none in Phase 1) and provider relationships",
      "KYC/AML policy and whether identity verification applies",
      "Data controller, retention periods and international transfers",
      "Affiliate disclosure and any commercial relationships",
      "Service levels and support hours",
      "Founder/profile claims and authorisation to publish them",
      "Final risk wording approved by counsel",
    ],
    termsAdditions: [
      {
        title: "Phase 1 service description",
        body: "Phase 1 provides access to platform features and trading-related tools. It does not represent an offer to accept, manage, hold, or invest customer funds. Braxel does not place orders on the customer's behalf.",
      },
      {
        title: "No custody and no capital",
        body: "Braxel does not receive, hold, custody or manage customer capital. No deposit, managed-capital, investment or profit-sharing product is offered. Customers remain responsible for their own brokerage accounts and trading decisions.",
      },
      {
        title: "Subscriptions",
        body: "A plan is a monthly software/access subscription quoted in USD. Paid checkout is disabled unless the owner confirms that the subscription is legally and operationally approved. Renewal, cancellation and refund terms require final legal confirmation.",
      },
    ],
    privacyAdditions: [
      {
        title: "Phase 1 data",
        body: "Phase 1 collects account, contact and early-access request data. It does not collect customer capital, bank or card details on this website. Broker credentials are handled server-side and encrypted when a demo or read-only integration is connected.",
      },
      {
        title: "No sale of personal data",
        body: "Braxel does not sell personal data. Early-access requests are used only to review access and contact the requester.",
      },
    ],
    riskAdditions: [
      {
        title: "Phase 1 is not an investment product",
        body: "Phase 1 provides access to software, signals, analytics and related platform features. It does not accept, hold or manage customer investment capital.",
      },
      {
        title: "No custody and no capital protection",
        body: "Braxel does not hold customer funds and does not offer capital protection, a promise of liquidity or guaranteed withdrawals.",
      },
      {
        title: "Execution and integration limits",
        body: "Live trading, automated execution and copy trading are disabled. The Tradovate integration is disabled, demo or read-only and cannot place orders.",
      },
    ],
  },
} as const;

export type Phase1Content = typeof PHASE1;
