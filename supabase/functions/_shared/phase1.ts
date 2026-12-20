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
  live_trading: ["LIVE_TRADING_APPROVED"],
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
// Public configuration (safe for an unauthenticated marketing endpoint).
// ---------------------------------------------------------------------------

export interface Phase1PublicConfig {
  phase: 1;
  productName: "Braxel Early Access";
  alternateName: "Braxel Founder Access";
  nonCustodial: true;
  flags: Record<Phase1Flag, boolean>;
  actions: Record<FinancialAction, boolean>;
  tradovate: TradovateModeState;
  execution: { enabled: false; implemented: false };
}

export function phase1PublicConfig(env: Phase1Env = readPhase1Env()): Phase1PublicConfig {
  return {
    phase: 1,
    productName: "Braxel Early Access",
    alternateName: "Braxel Founder Access",
    nonCustodial: true,
    flags: phase1Flags(env),
    actions: financialActionStatus(env),
    tradovate: resolveTradovateMode(),
    execution: { enabled: false, implemented: false },
  };
}
