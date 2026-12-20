// ============================================================================
// Phase 1 client configuration — fail-closed mirror of the server module.
//
// The browser reads only BOOLEANS from the public `phase1-config` endpoint.
// If the endpoint is unreachable, returns an odd payload or is not configured,
// every financial capability stays disabled and Tradovate is reported as
// demo/read-only. The server re-checks every action on its own; this module
// only decides which UI may render.
// ============================================================================

import { useCallback, useEffect, useState } from "react";
import { functionsUrl, isSupabaseConfigured } from "@/integrations/supabase/client";

export type TradovateMode = "disabled" | "demo" | "read_only";

export type TradingMode =
  | "disabled"
  | "demo"
  | "read_only"
  | "signals_only"
  | "authorized_automation"
  | "live_execution";

/** Modes Phase 1 may expose without provider approval. */
export const PHASE1_ALLOWED_TRADING_MODES: readonly TradingMode[] = [
  "disabled",
  "demo",
  "read_only",
  "signals_only",
];

export interface Phase1Actions {
  paid_access_subscription: boolean;
  customer_deposit: boolean;
  managed_capital: boolean;
  investment_program: boolean;
  profit_sharing: boolean;
  capital_withdrawal: boolean;
  live_trading: boolean;
}

export interface LucidState {
  provider: "Lucid";
  relationshipConfirmed: boolean;
  apiApproved: boolean;
  automationApproved: boolean;
  copyTradingApproved: boolean;
  liveTradingApproved: boolean;
}

export interface TradingModesState {
  provider: "Lucid";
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

export interface Phase1Config {
  phase: 1;
  productName: string;
  alternateName: string;
  nonCustodial: true;
  provider: "Lucid";
  actions: Phase1Actions;
  lucid: LucidState;
  tradingModes: TradingModesState;
  tradovate: {
    mode: TradovateMode;
    liveDisabled: true;
    allowedEnvironments: string[];
  };
}

const ALL_DISABLED: Phase1Actions = {
  paid_access_subscription: false,
  customer_deposit: false,
  managed_capital: false,
  investment_program: false,
  profit_sharing: false,
  capital_withdrawal: false,
  live_trading: false,
};

const FAIL_CLOSED_LUCID: LucidState = {
  provider: "Lucid",
  relationshipConfirmed: false,
  apiApproved: false,
  automationApproved: false,
  copyTradingApproved: false,
  liveTradingApproved: false,
};

const FAIL_CLOSED_TRADING_MODES: TradingModesState = {
  provider: "Lucid",
  availableModes: [...PHASE1_ALLOWED_TRADING_MODES],
  requestedMode: "signals_only",
  effectiveMode: "signals_only",
  signalsOnly: true,
  authorizedAutomation: false,
  copyTrading: false,
  liveExecution: false,
  liveDisabled: true,
  relationshipConfirmed: false,
};

/** Safe default: nothing financial, modes 1–4 only, live disabled. */
export const FAIL_CLOSED_PHASE1_CONFIG: Phase1Config = {
  phase: 1,
  productName: "Braxel Early Access",
  alternateName: "Braxel Founder Access",
  nonCustodial: true,
  provider: "Lucid",
  actions: ALL_DISABLED,
  lucid: FAIL_CLOSED_LUCID,
  tradingModes: FAIL_CLOSED_TRADING_MODES,
  tradovate: { mode: "demo", liveDisabled: true, allowedEnvironments: ["demo"] },
};

function bool(value: unknown): boolean {
  return value === true;
}

function mode(value: unknown): TradovateMode {
  return value === "disabled" || value === "read_only" || value === "demo" ? value : "demo";
}

function tradingMode(value: unknown): TradingMode {
  return typeof value === "string" && (PHASE1_ALLOWED_TRADING_MODES as readonly string[]).includes(value)
    ? (value as TradingMode)
    : "signals_only";
}

/** Normalise a raw payload. Any missing or malformed action is disabled. */
export function resolvePhase1Config(data: unknown): Phase1Config {
  if (!data || typeof data !== "object") return FAIL_CLOSED_PHASE1_CONFIG;
  const d = data as Record<string, unknown>;
  const actions = (d.actions && typeof d.actions === "object")
    ? d.actions as Record<string, unknown>
    : {};
  const tradovate = (d.tradovate && typeof d.tradovate === "object")
    ? d.tradovate as Record<string, unknown>
    : {};
  const lucid = (d.lucid && typeof d.lucid === "object")
    ? d.lucid as Record<string, unknown>
    : {};
  const tradingModes = (d.tradingModes && typeof d.tradingModes === "object")
    ? d.tradingModes as Record<string, unknown>
    : {};
  const rawAvailable = Array.isArray(tradingModes.availableModes)
    ? tradingModes.availableModes.filter(
        (v): v is TradingMode => typeof v === "string" && (PHASE1_ALLOWED_TRADING_MODES as readonly string[]).includes(v),
      )
    : [...PHASE1_ALLOWED_TRADING_MODES];
  const availableModes = rawAvailable.length > 0 ? rawAvailable : [...PHASE1_ALLOWED_TRADING_MODES];
  return {
    phase: 1,
    productName: typeof d.productName === "string" ? d.productName : "Braxel Early Access",
    alternateName: typeof d.alternateName === "string" ? d.alternateName : "Braxel Founder Access",
    nonCustodial: true,
    provider: "Lucid",
    actions: {
      paid_access_subscription: bool(actions.paid_access_subscription),
      customer_deposit: bool(actions.customer_deposit),
      managed_capital: bool(actions.managed_capital),
      investment_program: bool(actions.investment_program),
      profit_sharing: bool(actions.profit_sharing),
      capital_withdrawal: bool(actions.capital_withdrawal),
      live_trading: bool(actions.live_trading),
    },
    lucid: {
      provider: "Lucid",
      relationshipConfirmed: bool(lucid.relationshipConfirmed),
      apiApproved: bool(lucid.apiApproved),
      automationApproved: bool(lucid.automationApproved),
      copyTradingApproved: bool(lucid.copyTradingApproved),
      liveTradingApproved: bool(lucid.liveTradingApproved),
    },
    tradingModes: {
      provider: "Lucid",
      availableModes,
      requestedMode: tradingMode(tradingModes.requestedMode),
      effectiveMode: tradingMode(tradingModes.effectiveMode),
      signalsOnly: bool(tradingModes.signalsOnly),
      authorizedAutomation: bool(tradingModes.authorizedAutomation),
      copyTrading: bool(tradingModes.copyTrading),
      liveExecution: bool(tradingModes.liveExecution),
      liveDisabled: tradingModes.liveDisabled !== false,
      relationshipConfirmed: bool(tradingModes.relationshipConfirmed),
    },
    tradovate: {
      mode: mode(tradovate.mode),
      liveDisabled: true,
      allowedEnvironments: Array.isArray(tradovate.allowedEnvironments)
        ? tradovate.allowedEnvironments.filter((v): v is string => typeof v === "string")
        : ["demo"],
    },
  };
}

/**
 * Live execution is available only when the server reports the provider
 * relationship, API, automation and live-execution approvals AND the mode is
 * live. The default deployment always returns false.
 */
export function isLiveExecutionAvailable(config: Phase1Config = FAIL_CLOSED_PHASE1_CONFIG): boolean {
  return (
    config.lucid.relationshipConfirmed === true &&
    config.lucid.apiApproved === true &&
    config.lucid.automationApproved === true &&
    config.lucid.liveTradingApproved === true &&
    config.tradingModes.liveExecution === true &&
    config.tradingModes.liveDisabled === false
  );
}

/** True only when the owner approved the software/access subscription. */
export function isPaidAccessEnabled(config: Phase1Config = FAIL_CLOSED_PHASE1_CONFIG): boolean {
  return config.actions.paid_access_subscription === true;
}

export interface UsePhase1Config {
  config: Phase1Config;
  loading: boolean;
  reload: () => Promise<void>;
}

export function usePhase1Config(): UsePhase1Config {
  const [config, setConfig] = useState<Phase1Config>(FAIL_CLOSED_PHASE1_CONFIG);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setConfig(FAIL_CLOSED_PHASE1_CONFIG);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(functionsUrl("phase1-config"), {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      setConfig(res.ok ? resolvePhase1Config(await res.json()) : FAIL_CLOSED_PHASE1_CONFIG);
    } catch {
      setConfig(FAIL_CLOSED_PHASE1_CONFIG);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { config, loading, reload };
}
