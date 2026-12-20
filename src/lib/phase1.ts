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

export interface Phase1Actions {
  paid_access_subscription: boolean;
  customer_deposit: boolean;
  managed_capital: boolean;
  investment_program: boolean;
  profit_sharing: boolean;
  capital_withdrawal: boolean;
  live_trading: boolean;
}

export interface Phase1Config {
  phase: 1;
  productName: string;
  alternateName: string;
  nonCustodial: true;
  actions: Phase1Actions;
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

/** Safe default: nothing financial, Tradovate demo, live disabled. */
export const FAIL_CLOSED_PHASE1_CONFIG: Phase1Config = {
  phase: 1,
  productName: "Braxel Early Access",
  alternateName: "Braxel Founder Access",
  nonCustodial: true,
  actions: ALL_DISABLED,
  tradovate: { mode: "demo", liveDisabled: true, allowedEnvironments: ["demo"] },
};

function bool(value: unknown): boolean {
  return value === true;
}

function mode(value: unknown): TradovateMode {
  return value === "disabled" || value === "read_only" || value === "demo" ? value : "demo";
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
  return {
    phase: 1,
    productName: typeof d.productName === "string" ? d.productName : "Braxel Early Access",
    alternateName: typeof d.alternateName === "string" ? d.alternateName : "Braxel Founder Access",
    nonCustodial: true,
    actions: {
      paid_access_subscription: bool(actions.paid_access_subscription),
      customer_deposit: bool(actions.customer_deposit),
      managed_capital: bool(actions.managed_capital),
      investment_program: bool(actions.investment_program),
      profit_sharing: bool(actions.profit_sharing),
      capital_withdrawal: bool(actions.capital_withdrawal),
      live_trading: bool(actions.live_trading),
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
