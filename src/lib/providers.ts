// ============================================================================
// Phase 1 provider compatibility — client mirror of the server registry.
//
// The browser reads the public `provider-config` endpoint and only renders what
// it reports. If the endpoint is unreachable the fail-closed default says:
// Lucid is planned/pending approval, Tradovate is unavailable, every other
// provider is not supported, and live execution is disabled.
//
// No provider is ever inferred from a URL, a query string or browser storage.
// ============================================================================

import { useCallback, useEffect, useState } from "react";
import { functionsUrl, isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

export type ProviderId = "lucid" | "tradovate" | "other";

export type ProviderCompatibilityState =
  | "supported"
  | "planned"
  | "not_supported"
  | "integration_unavailable"
  | "demo_only"
  | "read_only"
  | "signals_only"
  | "live_execution_disabled";

export const PROVIDER_COMPATIBILITY_STATES: readonly ProviderCompatibilityState[] = [
  "supported",
  "planned",
  "not_supported",
  "integration_unavailable",
  "demo_only",
  "read_only",
  "signals_only",
  "live_execution_disabled",
];

export type TradingMode = "disabled" | "demo" | "read_only" | "signals_only";

export type ConnectionMethod =
  | "none"
  | "official_oauth"
  | "official_api"
  | "demo_credentials"
  | "signals";

export const CONSENT_KEYS = [
  "terms",
  "privacy",
  "risk_disclosure",
  "provider_terms",
  "connection_authorization",
  "trading_risk",
] as const;
export type ConsentKey = (typeof CONSENT_KEYS)[number];

export const EXTERNAL_PROVIDER_NOTICE =
  "The external provider maintains the customer account. Braxel Markets does not custody customer funds. Trading involves substantial risk of loss. Availability depends on provider approval, technical availability, account eligibility, jurisdiction and risk controls.";

export interface ProviderRecord {
  id: ProviderId;
  name: string;
  relationship: "external_account_provider" | "integration" | "unlisted";
  state: ProviderCompatibilityState;
  connection: "unavailable" | "demo" | "read_only" | "signals_only";
  availableModes: TradingMode[];
  connectionMethods: ConnectionMethod[];
  liveExecution: "disabled";
  affiliateLinkApproved: boolean;
  braxelProvidesAccount: false;
  explanation: string;
}

export interface ProviderModeRecord {
  id: TradingMode | "live_execution_disabled";
  state: ProviderCompatibilityState;
  available: boolean;
  explanation: string;
}

export interface ProviderConfig {
  notice: string;
  states: ProviderCompatibilityState[];
  providers: ProviderRecord[];
  modes: ProviderModeRecord[];
  execution: { enabled: false; implemented: false };
}

const failClosedProvider = (
  id: ProviderId,
  name: string,
  relationship: ProviderRecord["relationship"],
  state: ProviderCompatibilityState,
  explanation: string,
): ProviderRecord => ({
  id,
  name,
  relationship,
  state,
  connection: "unavailable",
  availableModes: ["signals_only"],
  connectionMethods: ["none"],
  liveExecution: "disabled",
  affiliateLinkApproved: false,
  braxelProvidesAccount: false,
  explanation,
});

/** Safe default: Lucid planned, Tradovate unavailable, no live execution. */
export const FAIL_CLOSED_PROVIDER_CONFIG: ProviderConfig = {
  notice: EXTERNAL_PROVIDER_NOTICE,
  states: [...PROVIDER_COMPATIBILITY_STATES],
  providers: [
    failClosedProvider(
      "lucid",
      "Lucid",
      "external_account_provider",
      "planned",
      "Planned. Pending provider approval. No Lucid API or commercial relationship is confirmed, so no Lucid connection or affiliate link is offered.",
    ),
    failClosedProvider(
      "tradovate",
      "Tradovate",
      "integration",
      "integration_unavailable",
      "Integration unavailable. Signals-only access remains available.",
    ),
    failClosedProvider(
      "other",
      "Other providers",
      "unlisted",
      "not_supported",
      "Not supported. Braxel does not claim support for every broker.",
    ),
  ],
  modes: [
    { id: "disabled", state: "integration_unavailable", available: true, explanation: "The integration is switched off. No provider call is made." },
    { id: "demo", state: "demo_only", available: false, explanation: "Provider demo environment. No live orders and no real funds." },
    { id: "read_only", state: "read_only", available: false, explanation: "Reads account data and performance. Cannot place, modify or cancel orders." },
    { id: "signals_only", state: "signals_only", available: true, explanation: "Braxel publishes signals. The customer acts in their own account." },
    { id: "live_execution_disabled", state: "live_execution_disabled", available: false, explanation: "Live execution is disabled by default and rejected server-side." },
  ],
  execution: { enabled: false, implemented: false },
};

function asState(value: unknown): ProviderCompatibilityState {
  return typeof value === "string" &&
    (PROVIDER_COMPATIBILITY_STATES as readonly string[]).includes(value)
    ? (value as ProviderCompatibilityState)
    : "integration_unavailable";
}

function asMode(value: unknown): TradingMode {
  return value === "disabled" || value === "demo" || value === "read_only" || value === "signals_only"
    ? value
    : "signals_only";
}

function asProvider(value: unknown): ProviderRecord | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Record<string, unknown>;
  if (typeof p.id !== "string" || typeof p.name !== "string") return null;
  if (!["lucid", "tradovate", "other"].includes(p.id)) return null;
  return {
    id: p.id as ProviderId,
    name: p.name,
    relationship:
      p.relationship === "external_account_provider" || p.relationship === "integration"
        ? p.relationship
        : "unlisted",
    state: asState(p.state),
    connection:
      p.connection === "demo" || p.connection === "read_only" || p.connection === "signals_only"
        ? p.connection
        : "unavailable",
    availableModes: Array.isArray(p.availableModes)
      ? p.availableModes.filter(
          (m): m is TradingMode => m === "disabled" || m === "demo" || m === "read_only" || m === "signals_only",
        )
      : ["signals_only"],
    connectionMethods: Array.isArray(p.connectionMethods)
      ? p.connectionMethods.filter(
          (m): m is ConnectionMethod =>
            m === "none" ||
            m === "official_oauth" ||
            m === "official_api" ||
            m === "demo_credentials" ||
            m === "signals",
        )
      : ["none"],
    liveExecution: "disabled",
    affiliateLinkApproved: p.affiliateLinkApproved === true,
    braxelProvidesAccount: false,
    explanation: typeof p.explanation === "string" ? p.explanation : "",
  };
}

/** Normalise the public payload; unknown or malformed data stays fail-closed. */
export function resolveProviderConfig(data: unknown): ProviderConfig {
  if (!data || typeof data !== "object") return FAIL_CLOSED_PROVIDER_CONFIG;
  const d = data as Record<string, unknown>;
  const providers = Array.isArray(d.providers)
    ? d.providers.map(asProvider).filter((p): p is ProviderRecord => p !== null)
    : [];
  if (providers.length === 0) return FAIL_CLOSED_PROVIDER_CONFIG;
  return {
    notice: typeof d.notice === "string" ? d.notice : EXTERNAL_PROVIDER_NOTICE,
    states: Array.isArray(d.states)
      ? d.states.filter((s): s is ProviderCompatibilityState => typeof s === "string" && (PROVIDER_COMPATIBILITY_STATES as readonly string[]).includes(s))
      : [...PROVIDER_COMPATIBILITY_STATES],
    providers,
    modes: Array.isArray(d.modes)
      ? d.modes
          .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === "object")
          .map((m) => ({
            id: (m.id === "live_execution_disabled" ? "live_execution_disabled" : asMode(m.id)) as ProviderModeRecord["id"],
            state: asState(m.state),
            available: m.available === true,
            explanation: typeof m.explanation === "string" ? m.explanation : "",
          }))
      : FAIL_CLOSED_PROVIDER_CONFIG.modes,
    execution: { enabled: false, implemented: false },
  };
}

export interface UseProviderConfig {
  config: ProviderConfig;
  loading: boolean;
  error: boolean;
  reload: () => Promise<void>;
}

export function useProviderConfig(): UseProviderConfig {
  const [config, setConfig] = useState<ProviderConfig>(FAIL_CLOSED_PROVIDER_CONFIG);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setConfig(FAIL_CLOSED_PROVIDER_CONFIG);
      setLoading(false);
      setError(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(functionsUrl("provider-config"), {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) throw new Error("unavailable");
      setConfig(resolveProviderConfig(await res.json()));
      setError(false);
    } catch {
      setConfig(FAIL_CLOSED_PROVIDER_CONFIG);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { config, loading, error, reload };
}

// ---------------------------------------------------------------------------
// Authenticated onboarding state
// ---------------------------------------------------------------------------

export type OnboardingStatus =
  | "not_connected"
  | "provider_approval_pending"
  | "integration_unavailable"
  | "demo_connected"
  | "read_only_connected"
  | "signals_only"
  | "disconnected";

export interface ProviderOnboarding {
  id: string;
  providerId: ProviderId;
  providerName: string;
  status: OnboardingStatus;
  mode: TradingMode;
  connectionMethod: ConnectionMethod;
  grantedPermissions: string[];
  lastSyncAt: string | null;
  connectedAt: string | null;
  disconnectedAt: string | null;
  consentsAccepted: boolean;
  consentVersion: string;
  planId: string | null;
  updatedAt: string | null;
}

interface OnboardingResponse {
  ok?: boolean;
  onboarding?: ProviderOnboarding | null;
  provider?: ProviderRecord | null;
  error?: string;
}

export interface UseProviderOnboarding {
  onboarding: ProviderOnboarding | null;
  provider: ProviderRecord | null;
  loading: boolean;
  error: boolean;
  unavailable: boolean;
  reload: () => Promise<void>;
  selectProvider: (providerId: ProviderId) => Promise<string | null>;
  acceptConsents: (consents: Record<ConsentKey, boolean>) => Promise<string | null>;
  connect: () => Promise<string | null>;
  disconnect: () => Promise<string | null>;
  selectPlan: (planId: string) => Promise<string | null>;
}

export function useProviderOnboarding(enabled: boolean = true): UseProviderOnboarding {
  const [onboarding, setOnboarding] = useState<ProviderOnboarding | null>(null);
  const [provider, setProvider] = useState<ProviderRecord | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const call = useCallback(async (body?: Record<string, unknown>): Promise<OnboardingResponse | null> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return null;
    const res = await fetch(functionsUrl("provider-onboarding"), {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = (await res.json().catch(() => null)) as OnboardingResponse | null;
    if (res.status === 503 && json?.error === "onboarding_unavailable") {
      setUnavailable(true);
      return json;
    }
    if (!res.ok) return json ?? { error: "request_failed" };
    return json;
  }, []);

  const apply = useCallback((json: OnboardingResponse | null) => {
    if (!json) return;
    if (json.onboarding !== undefined) setOnboarding(json.onboarding ?? null);
    if (json.provider !== undefined) setProvider(json.provider ?? null);
  }, []);

  const reload = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const json = await call();
      apply(json);
      setError(!json);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [enabled, call, apply]);

  useEffect(() => {
    reload();
  }, [reload]);

  const mutate = useCallback(
    async (body: Record<string, unknown>): Promise<string | null> => {
      try {
        const json = await call(body);
        if (!json) return "unavailable";
        apply(json);
        return json.error ?? (json.ok ? null : "request_failed");
      } catch {
        return "unavailable";
      }
    },
    [call, apply],
  );

  return {
    onboarding,
    provider,
    loading,
    error,
    unavailable,
    reload,
    selectProvider: (providerId) => mutate({ action: "select_provider", providerId }),
    acceptConsents: (consents) => mutate({ action: "accept_consents", consents }),
    connect: () => mutate({ action: "connect" }),
    disconnect: () => mutate({ action: "disconnect" }),
    selectPlan: (planId) => mutate({ action: "select_plan", planId }),
  };
}

/** i18n key for a compatibility state, under the `providerOnboarding` namespace. */
export function providerStateKey(state: ProviderCompatibilityState): string {
  return `providerOnboarding.state.${state}`;
}

/** i18n key for a connection status. */
export function connectionStatusKey(status: OnboardingStatus): string {
  return `providerOnboarding.connection.${status}`;
}

/** i18n key for a trading mode. */
export function modeKey(mode: TradingMode): string {
  return `providerOnboarding.modes.${mode}`;
}

/** i18n key for a granted permission. Unknown permissions fall back to raw. */
export function permissionKey(permission: string): string {
  return `providerOnboarding.permission.${permission}`;
}
