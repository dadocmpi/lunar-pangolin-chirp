// ============================================================================
// Phase 1 — non-custodial early-access launch.
//
// Phase 1 sells access to software, trading tools, market insights, signals
// (only when implemented), analytics and onboarding support. It is NOT an
// investment product: Braxel does not receive, hold, manage or custody
// customer capital, does not place orders and does not share profits.
//
// Every capital-related capability is fail-closed. Unlike the runtime feature
// switches in features.ts (default ON), these flags are enabled ONLY by the
// exact string "true". A missing, empty, malformed or misspelled value leaves
// the capability disabled. The server is the boundary: the browser can never
// enable a financial action by manipulating its own flags.
//
// Required defaults (all false):
//   LEGAL_ENTITY_CONFIRMED
//   REGULATORY_REVIEW_COMPLETED
//   CUSTOMER_CAPITAL_APPROVED
//   INVESTMENT_PROGRAM_ENABLED
//   PROFIT_SHARING_ENABLED
//   LIVE_TRADING_APPROVED
//   WITHDRAWALS_ENABLED
//   CUSTOMER_DEPOSITS_ENABLED
//   MANAGED_CAPITAL_ENABLED
//
// One additional owner-approval flag gates the only payment Phase 1 could ever
// take — a clearly described software/access subscription:
//   PAID_ACCESS_SUBSCRIPTION_ENABLED
//
// Lucid is the external account provider. The customer opens and maintains the
// account with Lucid; Braxel never receives or holds customer funds. The
// following provider-relationship flags are ALSO fail-closed and must remain
// false until the owner has verified the relationship, API access, automation,
// copy-trading and live-execution approvals in writing:
//   LUCID_RELATIONSHIP_CONFIRMED
//   LUCID_API_APPROVED
//   LUCID_AUTOMATION_APPROVED
//   LUCID_COPY_TRADING_APPROVED
//   LUCID_LIVE_TRADING_APPROVED
// ============================================================================

export const PHASE1_FLAG_NAMES = [
  "LEGAL_ENTITY_CONFIRMED",
  "REGULATORY_REVIEW_COMPLETED",
  "CUSTOMER_CAPITAL_APPROVED",
  "INVESTMENT_PROGRAM_ENABLED",
  "PROFIT_SHARING_ENABLED",
  "LIVE_TRADING_APPROVED",
  "WITHDRAWALS_ENABLED",
  "CUSTOMER_DEPOSITS_ENABLED",
  "MANAGED_CAPITAL_ENABLED",
  "PAID_ACCESS_SUBSCRIPTION_ENABLED",
  "LUCID_RELATIONSHIP_CONFIRMED",
  "LUCID_API_APPROVED",
  "LUCID_AUTOMATION_APPROVED",
  "LUCID_COPY_TRADING_APPROVED",
  "LUCID_LIVE_TRADING_APPROVED",
] as const;

export type Phase1Flag = (typeof PHASE1_FLAG_NAMES)[number];

export type Phase1Env = Partial<Record<Phase1Flag, string>>;

/** A flag is on only when its secret is exactly "true". Fail-closed. */
export function phase1FlagEnabled(value: string | undefined): boolean {
  return value === "true";
}

export function readPhase1Env(): Phase1Env {
  const env: Phase1Env = {};
  for (const name of PHASE1_FLAG_NAMES) {
    env[name] = Deno.env.get(name) ?? undefined;
  }
  return env;
}

export function phase1Flags(env: Phase1Env = readPhase1Env()): Record<Phase1Flag, boolean> {
  const flags = {} as Record<Phase1Flag, boolean>;
  for (const name of PHASE1_FLAG_NAMES) flags[name] = phase1FlagEnabled(env[name]);
  return flags;
}

/**
 * Financial actions and the flags that must ALL be true before the action is
 * allowed. Every action requires at least one Phase 1 flag, so the default
 * state is "nothing financial is possible".
 */
export type FinancialAction =
  | "paid_access_subscription"
  | "customer_deposit"
  | "managed_capital"
  | "investment_program"
  | "profit_sharing"
  | "capital_withdrawal"
  | "live_trading";

const ACTION_REQUIREMENTS: Record<FinancialAction, readonly Phase1Flag[]> = {
  paid_access_subscription: ["PAID_ACCESS_SUBSCRIPTION_ENABLED", "LEGAL_ENTITY_CONFIRMED"],
  customer_deposit: ["CUSTOMER_DEPOSITS_ENABLED", "CUSTOMER_CAPITAL_APPROVED"],
  managed_capital: ["MANAGED_CAPITAL_ENABLED", "CUSTOMER_CAPITAL_APPROVED"],
  investment_program: [
    "INVESTMENT_PROGRAM_ENABLED",
    "CUSTOMER_CAPITAL_APPROVED",
    "REGULATORY_REVIEW_COMPLETED",
    "LEGAL_ENTITY_CONFIRMED",
  ],
  profit_sharing: ["PROFIT_SHARING_ENABLED", "CUSTOMER_CAPITAL_APPROVED"],
  capital_withdrawal: ["WITHDRAWALS_ENABLED"],
  live_trading: [
    "LIVE_TRADING_APPROVED",
    "LUCID_LIVE_TRADING_APPROVED",
    "LUCID_RELATIONSHIP_CONFIRMED",
    "LUCID_API_APPROVED",
  ],
};

export const FINANCIAL_ACTIONS = Object.keys(ACTION_REQUIREMENTS) as FinancialAction[];

export function requiredFlagsFor(action: FinancialAction): readonly Phase1Flag[] {
  return ACTION_REQUIREMENTS[action];
}

/** True only when EVERY flag required by the action is exactly "true". */
export function isFinancialActionEnabled(
  action: FinancialAction,
  env: Phase1Env = readPhase1Env(),
): boolean {
  return requiredFlagsFor(action).every((flag) => phase1FlagEnabled(env[flag]));
}

/** Value-free status map for operators and the public config endpoint. */
export function financialActionStatus(
  env: Phase1Env = readPhase1Env(),
): Record<FinancialAction, boolean> {
  const status = {} as Record<FinancialAction, boolean>;
  for (const action of FINANCIAL_ACTIONS) status[action] = isFinancialActionEnabled(action, env);
  return status;
}

/** Canonical fail-closed body. Never contains a secret or a provider value. */
export function phase1DisabledBody(action: FinancialAction) {
  return {
    ok: false,
    error: "phase1_action_disabled",
    action,
    phase: 1,
    message:
      "This financial action is not enabled in Phase 1. Braxel does not accept customer capital, hold funds, manage capital, share profits or execute live trades.",
  };
}

// ---------------------------------------------------------------------------
// Tradovate mode — Disabled, Demo or Read-only. Live is never a valid mode.
// ---------------------------------------------------------------------------

export type TradovateMode = "disabled" | "demo" | "read_only";

export interface TradovateModeState {
  mode: TradovateMode;
  /** Always true in Phase 1. The UI must never offer live trading. */
  liveDisabled: true;
  /** Environments the connect function accepts (server-side policy). */
  allowedEnvironments: string[];
}

export interface TradovateModeEnv {
  TRADOVATE_ENABLED?: string;
  TRADOVATE_MODE?: string;
  TRADOVATE_ALLOWED_ENVIRONMENTS?: string;
}

export function readTradovateModeEnv(): TradovateModeEnv {
  return {
    TRADOVATE_ENABLED: Deno.env.get("TRADOVATE_ENABLED") ?? undefined,
    TRADOVATE_MODE: Deno.env.get("TRADOVATE_MODE") ?? undefined,
    TRADOVATE_ALLOWED_ENVIRONMENTS: Deno.env.get("TRADOVATE_ALLOWED_ENVIRONMENTS") ?? undefined,
  };
}

/**
 * Resolve the customer-facing Tradovate mode.
 *
 * - TRADOVATE_ENABLED=false            -> disabled
 * - TRADOVATE_MODE=read_only           -> read_only
 * - anything else (including "live")   -> demo
 *
 * "live" is deliberately never returned. The integration only reads fills and
 * PnL; it cannot place, modify or cancel an order.
 */
export function resolveTradovateMode(env: TradovateModeEnv = readTradovateModeEnv()): TradovateModeState {
  const enabled = env.TRADOVATE_ENABLED !== "false";
  // Phase 1 never accepts live, even if an operator sets it in the secret.
  // Demo is the only environment the integration may connect to.
  const allowed = ["demo"];
  if (!enabled) {
    return { mode: "disabled", liveDisabled: true, allowedEnvironments: allowed };
  }
  if (env.TRADOVATE_MODE === "read_only") {
    return { mode: "read_only", liveDisabled: true, allowedEnvironments: allowed };
  }
  return { mode: "demo", liveDisabled: true, allowedEnvironments: allowed };
}

// ---------------------------------------------------------------------------
// Lucid provider relationship and trading modes.
//
// Lucid is the EXTERNAL account provider. The customer opens and maintains the
// account with Lucid. Braxel provides software, signals, analytics and — only
// with separate written approval — authorized automation. Braxel never holds
// customer funds, never processes customer withdrawals and never guarantees
// account approval, account survival, payouts or provider compliance.
//
// Six trading modes exist. Phase 1 may only ever expose modes 1–4. Modes 5 and
// 6 are fail-closed behind provider-relationship flags and runtime conditions.
// ---------------------------------------------------------------------------

export const PROVIDER_NAME = "Lucid" as const;

export const TRADING_MODES = [
  "disabled",
  "demo",
  "read_only",
  "signals_only",
  "authorized_automation",
  "live_execution",
] as const;

export type TradingMode = (typeof TRADING_MODES)[number];

/** Modes available without provider approval. Live/automation are excluded. */
export const PHASE1_ALLOWED_TRADING_MODES: readonly TradingMode[] = [
  "disabled",
  "demo",
  "read_only",
  "signals_only",
];

export interface TradingModeEnv extends Phase1Env {
  TRADING_MODE?: string;
  EXECUTION_CAPABILITY_ENABLED?: string;
}

export function readTradingModeEnv(): TradingModeEnv {
  return {
    ...readPhase1Env(),
    TRADING_MODE: Deno.env.get("TRADING_MODE") ?? undefined,
    EXECUTION_CAPABILITY_ENABLED: Deno.env.get("EXECUTION_CAPABILITY_ENABLED") ?? undefined,
  };
}

export interface TradingModeState {
  provider: typeof PROVIDER_NAME;
  availableModes: TradingMode[];
  requestedMode: TradingMode;
  effectiveMode: TradingMode;
  signalsOnly: boolean;
  authorizedAutomation: boolean;
  copyTrading: boolean;
  liveExecution: boolean;
  liveDisabled: boolean;
  relationshipConfirmed: boolean;
}

function isTradingMode(value: unknown): value is TradingMode {
  return typeof value === "string" && (TRADING_MODES as readonly string[]).includes(value);
}

/**
 * Resolve which trading modes this deployment may expose.
 *
 * Every provider capability is fail-closed: it is on only when its secret is
 * exactly "true". A requested mode that is not available is clamped to
 * signals_only, and live_execution is never returned unless every approval flag
 * AND the runtime execution kill switch are on. With the documented defaults
 * (all false) the available set is exactly modes 1–4.
 */
export function resolveTradingModes(env: TradingModeEnv = readTradingModeEnv()): TradingModeState {
  const relationshipConfirmed = phase1FlagEnabled(env.LUCID_RELATIONSHIP_CONFIRMED);
  const apiApproved = relationshipConfirmed && phase1FlagEnabled(env.LUCID_API_APPROVED);
  const automationApproved = apiApproved && phase1FlagEnabled(env.LUCID_AUTOMATION_APPROVED);
  const copyTradingApproved = apiApproved && phase1FlagEnabled(env.LUCID_COPY_TRADING_APPROVED);
  const liveApproved = automationApproved &&
    phase1FlagEnabled(env.LUCID_LIVE_TRADING_APPROVED) &&
    phase1FlagEnabled(env.LIVE_TRADING_APPROVED) &&
    env.EXECUTION_CAPABILITY_ENABLED === "true";

  const availableModes: TradingMode[] = [...PHASE1_ALLOWED_TRADING_MODES];
  if (automationApproved) availableModes.push("authorized_automation");
  if (liveApproved) availableModes.push("live_execution");

  const requestedMode: TradingMode = isTradingMode(env.TRADING_MODE)
    ? env.TRADING_MODE
    : "signals_only";
  const effectiveMode: TradingMode = availableModes.includes(requestedMode)
    ? requestedMode
    : "signals_only";

  return {
    provider: PROVIDER_NAME,
    availableModes,
    requestedMode,
    effectiveMode,
    signalsOnly: effectiveMode === "signals_only",
    authorizedAutomation: automationApproved,
    copyTrading: copyTradingApproved,
    liveExecution: liveApproved,
    liveDisabled: !liveApproved,
    relationshipConfirmed,
  };
}

/**
 * Runtime facts a live-execution request must satisfy IN ADDITION to the
 * server approval flags. These are deliberately not settable by the browser:
 * a caller cannot self-declare an eligible account or accepted authorization.
 */
export interface LiveExecutionConditions {
  userAuthorizationAccepted?: boolean;
  riskControlsPresent?: boolean;
  accountEligible?: boolean;
  integrationAvailable?: boolean;
}

export type LiveExecutionDecision =
  | { allowed: true }
  | { allowed: false; error: "live_execution_disabled"; reasons: string[] };

/**
 * Evaluate a live-execution request. It is allowed ONLY when every approval
 * flag is exactly "true" AND every runtime condition is satisfied. Any missing
 * condition is reported as a stable reason code; the default deployment
 * returns every reason, i.e. live execution is disabled.
 */
export function evaluateLiveExecution(
  conditions: LiveExecutionConditions = {},
  env: TradingModeEnv = readTradingModeEnv(),
): LiveExecutionDecision {
  const reasons: string[] = [];
  if (!phase1FlagEnabled(env.LUCID_LIVE_TRADING_APPROVED)) reasons.push("lucid_live_trading_not_approved");
  if (!phase1FlagEnabled(env.LIVE_TRADING_APPROVED)) reasons.push("live_trading_not_approved");
  if (!phase1FlagEnabled(env.LUCID_RELATIONSHIP_CONFIRMED)) reasons.push("provider_relationship_not_confirmed");
  if (!phase1FlagEnabled(env.LUCID_API_APPROVED)) reasons.push("provider_api_not_approved");
  if (!phase1FlagEnabled(env.LUCID_AUTOMATION_APPROVED)) reasons.push("automation_not_approved");
  if (env.EXECUTION_CAPABILITY_ENABLED !== "true") reasons.push("execution_capability_disabled");
  if (conditions.userAuthorizationAccepted !== true) reasons.push("user_authorization_not_accepted");
  if (conditions.riskControlsPresent !== true) reasons.push("risk_controls_missing");
  if (conditions.accountEligible !== true) reasons.push("account_not_eligible");
  if (conditions.integrationAvailable !== true) reasons.push("integration_not_available");
  return reasons.length === 0
    ? { allowed: true }
    : { allowed: false, error: "live_execution_disabled", reasons };
}

/** Canonical fail-closed body for a rejected live-execution request. */
export function liveExecutionRejectedBody(reasons: string[]) {
  return {
    ok: false,
    error: "live_execution_disabled",
    phase: 1,
    reasons,
    message:
      "Live execution is disabled. It requires written provider approval, legal and risk review, an eligible account, accepted authorization and enabled risk controls.",
  };
}

// ---------------------------------------------------------------------------
// Public configuration (safe for an unauthenticated marketing endpoint).
// ---------------------------------------------------------------------------

export interface Phase1PublicConfig {
  phase: 1;
  productName: "Braxel Early Access";
  alternateName: "Braxel Founder Access";
  nonCustodial: true;
  provider: typeof PROVIDER_NAME;
  flags: Record<Phase1Flag, boolean>;
  actions: Record<FinancialAction, boolean>;
  lucid: {
    provider: typeof PROVIDER_NAME;
    relationshipConfirmed: boolean;
    apiApproved: boolean;
    automationApproved: boolean;
    copyTradingApproved: boolean;
    liveTradingApproved: boolean;
  };
  tradingModes: TradingModeState;
  tradovate: TradovateModeState;
  execution: { enabled: false; implemented: false };
}

export interface Phase1PublicConfigEnv extends TradingModeEnv {
  TRADOVATE_ENABLED?: string;
  TRADOVATE_MODE?: string;
  TRADOVATE_ALLOWED_ENVIRONMENTS?: string;
}

export function readPhase1PublicConfigEnv(): Phase1PublicConfigEnv {
  return {
    ...readPhase1Env(),
    TRADING_MODE: Deno.env.get("TRADING_MODE") ?? undefined,
    EXECUTION_CAPABILITY_ENABLED: Deno.env.get("EXECUTION_CAPABILITY_ENABLED") ?? undefined,
    TRADOVATE_ENABLED: Deno.env.get("TRADOVATE_ENABLED") ?? undefined,
    TRADOVATE_MODE: Deno.env.get("TRADOVATE_MODE") ?? undefined,
    TRADOVATE_ALLOWED_ENVIRONMENTS: Deno.env.get("TRADOVATE_ALLOWED_ENVIRONMENTS") ?? undefined,
  };
}

export function phase1PublicConfig(
  env: Phase1PublicConfigEnv = readPhase1PublicConfigEnv(),
): Phase1PublicConfig {
  const flags = phase1Flags(env);
  return {
    phase: 1,
    productName: "Braxel Early Access",
    alternateName: "Braxel Founder Access",
    nonCustodial: true,
    provider: PROVIDER_NAME,
    flags,
    actions: financialActionStatus(env),
    lucid: {
      provider: PROVIDER_NAME,
      relationshipConfirmed: flags.LUCID_RELATIONSHIP_CONFIRMED,
      apiApproved: flags.LUCID_API_APPROVED,
      automationApproved: flags.LUCID_AUTOMATION_APPROVED,
      copyTradingApproved: flags.LUCID_COPY_TRADING_APPROVED,
      liveTradingApproved: flags.LUCID_LIVE_TRADING_APPROVED,
    },
    tradingModes: resolveTradingModes({ ...env }),
    tradovate: resolveTradovateMode(env),
    execution: { enabled: false, implemented: false },
  };
}
