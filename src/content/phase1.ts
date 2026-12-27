// ============================================================================
// Phase 1 public copy — one source for the non-custodial, client-owned-account
// launch.
//
// Business model: the customer opens and maintains an account with the external
// provider (Lucid). Braxel sells access to software, analytics, signals and —
// only with separate written approval — authorized automation. Braxel never
// receives, holds, custodies or manages customer funds and never processes
// customer withdrawals.
//
// This module contains marketing/legal prose only. It has no price table (the
// canonical prices live in src/lib/plans.ts and on the server) and no claim
// about returns, custody, licensing or a provider partnership.
// ============================================================================

export const PHASE1 = {
  productName: "Braxel Early Access",
  alternateName: "Braxel Founder Access",
  providerName: "Lucid",
  primaryMessage:
    "Algorithmic trading tools and authorized automation for eligible client-owned trading accounts.",
  providerMessage:
    "Braxel Markets provides trading infrastructure, analytics, signals and authorized automation for customer-owned accounts held with external providers.",
  custodyStatement:
    "The customer account remains with the external provider. Braxel Markets does not custody customer funds and does not process withdrawals.",
  availabilityNotice:
    "Availability depends on provider rules, account eligibility, jurisdiction, technical availability and risk controls.",
  riskShort:
    "Trading involves substantial risk of loss. Past performance does not guarantee future results. Braxel Markets does not guarantee profits, returns or capital preservation.",
  riskDisclosures: [
    "Trading can result in substantial loss. Past performance does not guarantee future results.",
    "Braxel Markets does not guarantee profits, returns, account approval, account survival, payouts or compliance with external provider rules.",
    "The customer account remains with the external provider. Braxel Markets does not custody customer funds or process withdrawals.",
    "Automation and signals may be unavailable, delayed, interrupted or inaccurate.",
    "The customer remains responsible for understanding and accepting the external provider's terms and rules.",
  ],
  phase1Statement:
    "Phase 1 provides access to software, signals, analytics and related platform features. It does not accept, hold or manage customer investment capital.",
  responsibility:
    "Customers remain responsible for their own accounts and trading decisions, and must review the external provider's terms.",
  custodyNotice:
    "Braxel does not hold customer funds. Trading involves substantial risk of loss. The customer account remains with the external provider.",
  brokerNotice:
    "Broker and provider integrations may be unavailable, limited to demo mode, or read-only during Phase 1.",
  unavailable: "This feature is not currently available in Phase 1.",

  home: {
    eyebrow: "NON-CUSTODIAL · CLIENT-OWNED ACCOUNTS",
    heroTitle: "BRAXEL EARLY ACCESS",
    heroSubtitle:
      "Trading infrastructure, analytics, signals and authorized automation for customer-owned accounts held with external providers.",
    primaryCta: "Request Early Access",
    secondaryCta: "View Plans",
    providesTitle: "What Braxel provides",
    provides: [
      "Early access to the Braxel platform",
      "Trading tools, analytics and methodology content",
      "Signals, only when the signal service is actually available",
      "Dashboard access and onboarding support",
      "A demo or read-only provider connection",
      "Authorized automation only when separately approved by the provider and the owner",
    ],
    receiveTitle: "What you receive",
    receive: [
      "A software/access subscription, billed monthly in USD when checkout is approved",
      "A dashboard with your access status, tools and support",
      "Documentation of what is available now and what is not",
      "A clear separation between your Lucid account and the Braxel platform",
    ],
    notReceiveTitle: "What you do not receive",
    notReceive: [
      "No investment, deposit, fund or pooled-capital product",
      "No custody of your money and no transfer of capital to Braxel",
      "No profit sharing and no promise of profits or returns",
      "No customer deposits, withdrawals or capital balances",
      "No guaranteed withdrawals, liquidity or principal protection",
      "No guarantee of account approval, continued eligibility or account survival",
      "No live execution or authorized automation until the provider and the owner approve it",
    ],
    factsTitle: "Straight answers",
    facts: [
      {
        q: "Does Braxel hold customer money?",
        a: "No. Braxel does not receive, hold, custody or manage customer funds. Your account remains with the external provider.",
      },
      {
        q: "Is Braxel the broker or prop firm?",
        a: "No. Lucid is the external account provider. Braxel is not Lucid and does not claim to be the broker or prop firm.",
      },
      {
        q: "Does Braxel place orders?",
        a: "Not in Phase 1. Live execution and authorized automation require separate written provider approval, legal and risk review. Until then, any trading is done by the customer.",
      },
      {
        q: "Is the provider integration demo, read-only or live?",
        a: "Demo or read-only only. Live execution is disabled and the server rejects it. The integration can read data; it cannot trade.",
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
      "Braxel Early Access is a non-custodial software and tools subscription for self-directed traders with a client-owned account at an external provider. It is not an investment opportunity, a fund, a deposit, pooled capital or a profit-sharing arrangement.",
    includedTitle: "Included in early access",
    included: [
      "Platform and dashboard access",
      "Available trading tools and analytics",
      "Methodology and educational content",
      "Onboarding support",
      "Demo or read-only provider connection",
      "Signals, only if the signal service is implemented and available",
    ],
    notIncludedTitle: "Not included — by design",
    notIncluded: [
      "Investment advice or portfolio management",
      "Custody, deposits, withdrawals or capital balances",
      "Live execution or authorized automation without separate provider and owner approval",
      "Profit sharing or performance fees",
      "No guarantee of access, returns, account approval or account survival",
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
      "Each plan is a monthly subscription for access to software and tools. It is not a deposit, investment, pooled capital or a share of profits. Prices are quoted and charged in USD.",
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
      "Adults (18+) who can lawfully use trading software in their jurisdiction and who hold an eligible client-owned account with the external provider. Eligibility is confirmed during onboarding.",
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
        "Demo or read-only provider connection",
      ],
      professional: [
        "Everything in Starter",
        "Signals when the signal service is available",
        "Signal methodology notes",
      ],
      business: [
        "Everything in Professional",
        "Analytics and performance tools",
        "Methodology library",
      ],
      enterprise: [
        "Everything in Business",
        "Priority onboarding",
        "Direct support channel",
      ],
    } as Record<string, string[]>,
  },

  // -------------------------------------------------------------------------
  // External provider disclosure — the customer account lives with Lucid.
  // -------------------------------------------------------------------------
  provider: {
    eyebrow: "EXTERNAL PROVIDER DISCLOSURE",
    title: "LUCID IS THE ACCOUNT PROVIDER",
    subtitle: "Braxel is not Lucid. Your account stays with the provider.",
    intro:
      "Lucid is the external account provider. You open and maintain your account with Lucid. Braxel provides software, analytics, signals and, only with separate written approval, authorized automation. Braxel does not hold your money.",
    separationTitle: "How the two roles are separated",
    separation: [
      "Lucid is the external account provider. Braxel is not Lucid and does not claim to be the broker or prop firm.",
      "The customer account is held with the external provider and remains the customer's account.",
      "The external provider's rules apply to the account at all times.",
      "The customer is responsible for reviewing the external provider's terms and rules.",
      "Braxel does not control the external provider's decisions, approvals, payouts or account survival.",
      "Braxel cannot guarantee account approval, continued eligibility, payouts or account survival.",
    ],
    noPartnershipClaim:
      "Braxel does not claim a Lucid partnership, authorization, affiliate relationship or integration unless the owner has verified and approved it.",
    relationshipStatusTitle: "Provider relationship status",
    relationshipStatusConfirmed:
      "The owner has confirmed a verified provider relationship. Approval details are shown during onboarding.",
    relationshipStatusUnconfirmed:
      "No verified provider relationship is confirmed. Braxel does not claim a partnership or authorization.",
    rulesTitle: "Provider rules and customer responsibility",
    rules: [
      "The external provider's rules apply and can change.",
      "Breaching those rules can result in account restrictions or loss of the account.",
      "Braxel cannot guarantee that provider rules will never be breached.",
      "Availability depends on provider rules, account eligibility, jurisdiction, technical availability and risk controls.",
    ],
    cta: "Request Early Access",
  },

  // -------------------------------------------------------------------------
  // Provider compatibility. Only explicitly supported providers are listed.
  // -------------------------------------------------------------------------
  externalProviderNotice:
    "The external provider maintains the customer account. Braxel Markets does not custody customer funds. Trading involves substantial risk of loss. Availability depends on provider approval, technical availability, account eligibility, jurisdiction and risk controls.",

  providers: {
    eyebrow: "PROVIDER COMPATIBILITY",
    title: "SUPPORTED PROVIDERS",
    subtitle: "We do not claim support for every broker.",
    intro:
      "Braxel starts with explicitly supported providers only. Each provider is listed with its real state: supported, planned, not supported, integration unavailable, demo only, read-only, signals-only or live execution disabled. Nothing is promised before it is approved.",
    notEveryBroker:
      "Braxel does not claim support for every broker. An unlisted provider is not supported and cannot be connected.",
    noLucidClaim:
      "Braxel is not Lucid and does not provide the external account. No Lucid integration is live unless the Lucid API and commercial relationship are confirmed; until then Lucid is shown as planned or pending provider approval.",
    stateLegendTitle: "Compatibility states",
    states: [
      {
        id: "supported",
        label: "Provider supported",
        description: "The provider is supported and an approved connection method exists.",
      },
      {
        id: "planned",
        label: "Provider planned",
        description: "Planned. Pending provider approval. No connection is offered yet.",
      },
      {
        id: "not_supported",
        label: "Provider not supported",
        description: "Braxel does not support this provider. No connection is offered.",
      },
      {
        id: "integration_unavailable",
        label: "Integration unavailable",
        description: "The integration is switched off or not available on the server.",
      },
      {
        id: "demo_only",
        label: "Demo only",
        description: "Connects to the provider demo environment. No live orders and no real funds.",
      },
      {
        id: "read_only",
        label: "Read-only",
        description: "Reads account data and performance. Cannot place, modify or cancel orders.",
      },
      {
        id: "signals_only",
        label: "Signals-only",
        description: "Braxel publishes signals. You decide whether and how to act in your own account.",
      },
      {
        id: "live_execution_disabled",
        label: "Live execution disabled",
        description: "Live execution is disabled by default and rejected server-side.",
      },
    ],
    cta: "Check provider compatibility",
    selectCta: "Choose a provider",
    signupCta: "Create a Braxel account",
  },

  // -------------------------------------------------------------------------
  // Trading modes. Phase 1 may only expose modes 1–4.
  // -------------------------------------------------------------------------
  tradingModes: {
    eyebrow: "TRADING MODES",
    title: "SIX MODES, FOUR AVAILABLE IN PHASE 1",
    subtitle: "Disabled, demo, read-only and signals-only are the Phase 1 modes.",
    intro:
      "The Braxel platform supports six trading modes. Only modes 1–4 may be available in Phase 1. Authorized automation and live execution require separate written provider approval and a completed legal and risk review.",
    modes: [
      {
        id: "disabled",
        name: "1 · Disabled",
        description: "The integration is switched off. No connection is offered and no provider call is made.",
        availability: "Available",
      },
      {
        id: "demo",
        name: "2 · Demo",
        description: "Connects to a provider demo environment. No live orders and no real funds.",
        availability: "Available",
      },
      {
        id: "read_only",
        name: "3 · Read-only",
        description: "Reads account data, fills and performance. It cannot place, modify or cancel orders.",
        availability: "Available",
      },
      {
        id: "signals_only",
        name: "4 · Signals-only",
        description: "Braxel publishes signals. The customer decides whether and how to act in their own account.",
        availability: "Available",
      },
      {
        id: "authorized_automation",
        name: "5 · Authorized automation",
        description: "Braxel would act on the customer's authorized instructions. Requires separate written provider and owner approval.",
        availability: "Requires separate approval",
      },
      {
        id: "live_execution",
        name: "6 · Live execution",
        description: "Braxel would send live orders to the customer's account. Disabled by default and requires written provider approval, legal and risk review, risk controls and an eligible account.",
        availability: "Disabled by default",
      },
    ],
  },

  // -------------------------------------------------------------------------
  // Customer authorization — only relevant once a connection is approved.
  // -------------------------------------------------------------------------
  authorization: {
    title: "Customer authorization",
    intro:
      "If you authorize Braxel to connect to your account, the connection uses official provider authorization methods. You stay in control and can revoke access.",
    items: [
      "Official provider or API authorization methods are used.",
      "Broker passwords are never stored in plaintext.",
      "Credentials are never requested through unsafe forms.",
      "Provider tokens are encrypted server-side.",
      "Disconnect and revoke controls are always available.",
      "The current authorization status and the exact permissions granted are displayed.",
      "Connection, disconnection and authorized actions are written to an audit log.",
      "Explicit acceptance of trading-risk and provider terms is required.",
      "You can lose money or fail provider rules; authorization does not remove risk.",
    ],
  },

  faq: {
    eyebrow: "FAQ",
    title: "FREQUENTLY ASKED QUESTIONS",
    items: [
      {
        q: "What is Braxel Early Access?",
        a: "It is a non-custodial software and tools subscription. You get access to the Braxel platform, available tools, market insights and onboarding support for your own account at an external provider.",
      },
      {
        q: "Is Braxel the broker or prop firm?",
        a: "No. Lucid is the external account provider. Braxel is not Lucid, does not hold your funds and does not process withdrawals.",
      },
      {
        q: "Does Braxel trade on my behalf?",
        a: "Not in Phase 1. Live execution and authorized automation require separate written provider approval, legal and risk review. Until then, any trading is done by you.",
      },
      {
        q: "Does Braxel hold or manage my money?",
        a: "No. Braxel does not receive, hold, custody or manage customer funds. There is no pooled capital, deposit or fund product.",
      },
      {
        q: "Is this an investment or a profit-sharing arrangement?",
        a: "No. It is a software/access subscription. Braxel does not promise profits, returns or capital preservation and does not share in your results.",
      },
      {
        q: "What does the provider integration do?",
        a: "It connects in demo or read-only mode to read fills and performance. Live mode is disabled, and it cannot place orders. Braxel never stores a provider password in plaintext.",
      },
      {
        q: "Can I deposit money into Braxel?",
        a: "No. Customer deposits, capital contributions and pooled-capital payments are disabled in Phase 1.",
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
        a: "No. Trading involves substantial risk of loss. Past performance does not guarantee future results, and Braxel does not guarantee profits, returns, account approval, account survival or compliance with provider rules.",
      },
    ],
  },

  tradovate: {
    eyebrow: "PROVIDER INTEGRATION",
    title: "PROVIDER INTEGRATION",
    subtitle: "Disabled, demo or read-only — never live",
    intro:
      "The provider integration is optional. When enabled, it connects in demo or read-only mode to read fills and performance for your own account. It cannot place, modify or cancel orders. Lucid is the external account provider; Braxel is not Lucid.",
    modesTitle: "Supported modes in Phase 1",
    modes: [
      {
        name: "Disabled",
        body: "The integration is switched off. No connection is offered and no provider call is made.",
      },
      {
        name: "Demo",
        body: "Connects to a provider demo environment in read-only mode. No live orders.",
      },
      {
        name: "Read-only",
        body: "Reads fills, positions and performance from an allowed environment. It cannot trade.",
      },
      {
        name: "Signals-only",
        body: "Braxel publishes signals. You decide whether and how to act in your own account.",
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
      "Braxel never stores a provider password in plaintext.",
      "Credentials are encrypted server-side and are never returned to the browser.",
      "The browser never receives a provider token or password.",
      "You can disconnect at any time; disconnect deletes the stored credentials.",
      "Balances, P&L, trades and performance are shown only when they come from a real authenticated provider response.",
      "The current authorization status and the exact permissions granted are displayed.",
    ],
    notice:
      "Braxel does not hold customer funds. Trading involves substantial risk of loss. The customer account remains with the external provider.",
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
        body: "Phase 1 provides access to platform features and trading-related tools. It does not represent an offer to accept, manage, hold, or invest customer funds. Braxel does not place orders on the customer's behalf in Phase 1.",
      },
      {
        title: "No custody and no capital",
        body: "Braxel does not receive, hold, custody or manage customer capital. No deposit, pooled-capital, investment or profit-sharing product is offered. The customer account remains with the external provider, and customers remain responsible for their own accounts and trading decisions.",
      },
      {
        title: "External provider",
        body: "Lucid is the external account provider. Braxel is not Lucid and does not control the provider's decisions. The provider's rules apply, and the customer is responsible for reviewing them.",
      },
      {
        title: "Subscriptions",
        body: "A plan is a monthly software/access subscription quoted in USD. Paid checkout is disabled unless the owner confirms that the subscription is legally and operationally approved. Renewal, cancellation and refund terms require final legal confirmation.",
      },
    ],
    privacyAdditions: [
      {
        title: "Phase 1 data",
        body: "Phase 1 collects account, contact and early-access request data. It does not collect customer capital, bank or card details on this website. Provider credentials are handled server-side and encrypted when a demo or read-only integration is connected.",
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
        title: "No custody and no principal protection",
        body: "Braxel does not hold customer funds and does not offer principal protection, a promise of liquidity or guaranteed withdrawals.",
      },
      {
        title: "External provider and execution limits",
        body: "Lucid is the external account provider and its rules apply. Live execution and authorized automation are disabled by default and require separate written provider approval, legal and risk review. The integration is disabled, demo or read-only and cannot place orders.",
      },
    ],
  },
} as const;

export type Phase1Content = typeof PHASE1;
