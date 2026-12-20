// ============================================================================
// Phase 1 provider registry — explicitly supported providers only.
//
// The launch never claims "any broker". This module is the single server-side
// source of truth for which external provider may be shown to a customer and
// in which mode. It is pure (no Deno.env, no I/O) so it can be unit-tested and
// mirrored by the browser.
//
// Rules enforced here:
//   * Lucid is the external account provider. Braxel is NOT Lucid and never
//     provides the external account.
//   * No Lucid API/commercial relationship is claimed unless
//     LUCID_RELATIONSHIP_CONFIRMED (and, for read-only, LUCID_API_APPROVED) are
//     exactly "true". Until then Lucid is "planned / pending provider approval".
//   * An unverified affiliate link is never exposed (only a boolean).
//   * Tradovate is demo or read-only. Live execution is always disabled.
//   * Any provider that is not listed is "not supported".
//   * Only the Phase 1 modes (disabled, demo, read_only, signals_only) exist.
// ============================================================================

import type { TradingMode } from "../phase1.ts";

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

/** Every state the compatibility screen must be able to render. */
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

export const PROVIDER_IDS: readonly ProviderId[] = ["lucid", "tradovate", "other"];

/** The exact Phase 1 modes. Authorized automation and live execution are absent. */
export const PHASE1_PROVIDER_MODES: readonly TradingMode[] = [
  "disabled",
  "demo",
  "read_only",
  "signals_only",
];

export const CONNECTION_STATES = [
  "not_connected",
  "provider_approval_pending",
  "integration_unavailable",
  "demo_connected",
  "read_only_connected",
  "signals_only",
  "disconnected",
] as const;
export type ConnectionState = (typeof CONNECTION_STATES)[number];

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

/** Stamped on every acceptance. Bump when counsel approves new wording. */
export const CONSENT_VERSION = "phase1-draft-2026-12";

export const EXTERNAL_PROVIDER_NOTICE =
  "The external provider maintains the customer account. Braxel Markets does not custody customer funds. Trading involves substantial risk of loss. Availability depends on provider approval, technical availability, account eligibility, jurisdiction and risk controls.";

export interface ProviderEnv {
  LUCID_RELATIONSHIP_CONFIRMED?: string;
  LUCID_API_APPROVED?: string;
  TRADOVATE_ENABLED?: string;
  TRADOVATE_MODE?: string;
}

export interface ProviderRecord {
  id: ProviderId;
  name: string;
  relationship: "external_account_provider" | "integration" | "unlisted";
  state: ProviderCompatibilityState;
  connection: "unavailable" | "demo" | "read_only" | "signals_only";
  availableModes: TradingMode[];
  connectionMethods: ConnectionMethod[];
  liveExecution: "disabled";
  /**
   * True only when the owner approved a real affiliate link. The URL never
   * leaves the server, so an unverified link cannot render.
   */
  affiliateLinkApproved: boolean;
  /** Always false: Braxel does not provide the external account. */
  braxelProvidesAccount: false;
  explanation: string;
}

export interface ProviderModeRecord {
  id: TradingMode | "live_execution_disabled";
  state: ProviderCompatibilityState;
  available: boolean;
  explanation: string;
}

export interface ProviderPublicConfig {
  notice: string;
  states: ProviderCompatibilityState[];
  providers: ProviderRecord[];
  modes: ProviderModeRecord[];
  execution: { enabled: false; implemented: false };
}

function flag(value: string | undefined): boolean {
  return value === "true";
}

/** Read the provider flags from the environment. Undefined is always off. */
export function readProviderEnv(): ProviderEnv {
  return {
    LUCID_RELATIONSHIP_CONFIRMED: Deno.env.get("LUCID_RELATIONSHIP_CONFIRMED") ?? undefined,
    LUCID_API_APPROVED: Deno.env.get("LUCID_API_APPROVED") ?? undefined,
    TRADOVATE_ENABLED: Deno.env.get("TRADOVATE_ENABLED") ?? undefined,
    TRADOVATE_MODE: Deno.env.get("TRADOVATE_MODE") ?? undefined,
  };
}

function resolveLucid(env: ProviderEnv): ProviderRecord {
  const relationship = flag(env.LUCID_RELATIONSHIP_CONFIRMED);
  const api = relationship && flag(env.LUCID_API_APPROVED);

  if (api) {
    return {
      id: "lucid",
      name: "Lucid",
      relationship: "external_account_provider",
      state: "read_only",
      connection: "read_only",
      availableModes: ["read_only", "signals_only"],
      connectionMethods: ["official_oauth", "official_api"],
      liveExecution: "disabled",
      affiliateLinkApproved: relationship,
      braxelProvidesAccount: false,
      explanation:
        "Lucid is the external account provider. The confirmed integration is read-only: it can read account data and cannot place, modify or cancel orders.",
    };
  }

  return {
    id: "lucid",
    name: "Lucid",
    relationship: "external_account_provider",
    state: "planned",
    connection: "unavailable",
    availableModes: ["signals_only"],
    connectionMethods: ["none"],
    liveExecution: "disabled",
    affiliateLinkApproved: relationship,
    braxelProvidesAccount: false,
    explanation: relationship
      ? "Planned. The Lucid relationship is confirmed but the API integration is pending provider approval. Signals-only access is available now."
      : "Planned. Pending provider approval. No Lucid API or commercial relationship is confirmed, so no Lucid connection or affiliate link is offered.",
  };
}

function resolveTradovate(env: ProviderEnv): ProviderRecord {
  // Runtime switches default ON and only the exact string "false" disables them.
  const enabled = env.TRADOVATE_ENABLED !== "false";
  if (!enabled) {
    return {
      id: "tradovate",
      name: "Tradovate",
      relationship: "integration",
      state: "integration_unavailable",
      connection: "unavailable",
      availableModes: ["signals_only"],
      connectionMethods: ["none"],
      liveExecution: "disabled",
      affiliateLinkApproved: false,
      braxelProvidesAccount: false,
      explanation:
        "Integration unavailable. The Tradovate integration is disabled on the server. Signals-only access remains available.",
    };
  }
  if (env.TRADOVATE_MODE === "read_only") {
    return {
      id: "tradovate",
      name: "Tradovate",
      relationship: "integration",
      state: "read_only",
      connection: "read_only",
      availableModes: ["read_only", "signals_only"],
      connectionMethods: ["demo_credentials"],
      liveExecution: "disabled",
      affiliateLinkApproved: false,
      braxelProvidesAccount: false,
      explanation:
        "Read-only. Reads fills, positions and performance from the provider. It cannot place, modify or cancel orders. Live is disabled.",
    };
  }
  return {
    id: "tradovate",
    name: "Tradovate",
    relationship: "integration",
    state: "demo_only",
    connection: "demo",
    availableModes: ["demo", "signals_only"],
    connectionMethods: ["demo_credentials"],
    liveExecution: "disabled",
    affiliateLinkApproved: false,
    braxelProvidesAccount: false,
    explanation:
      "Demo only. Connects to the provider demo environment. No live orders and no real funds. Live execution is disabled.",
  };
}

function resolveOther(): ProviderRecord {
  return {
    id: "other",
    name: "Other providers",
    relationship: "unlisted",
    state: "not_supported",
    connection: "unavailable",
    availableModes: ["signals_only"],
    connectionMethods: ["none"],
    liveExecution: "disabled",
    affiliateLinkApproved: false,
    braxelProvidesAccount: false,
    explanation:
      "Not supported. Braxel does not claim support for every broker. An unlisted provider cannot be connected; signals-only access is available.",
  };
}

/** Resolve every provider record for the given environment. */
export function resolveProviders(env: ProviderEnv): ProviderRecord[] {
  return [resolveLucid(env), resolveTradovate(env), resolveOther()];
}

export function resolveProvider(id: string, env: ProviderEnv): ProviderRecord | null {
  return resolveProviders(env).find((p) => p.id === id) ?? null;
}

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === "string" && (PROVIDER_IDS as readonly string[]).includes(value);
}

/** A provider can only be connected when a real, approved method exists. */
export function canConnect(provider: ProviderRecord): boolean {
  return provider.connection !== "unavailable" && provider.connectionMethods.some((m) => m !== "none");
}

/** Permissions a mode grants. Order placement and withdrawals never appear. */
export const PROVIDER_PERMISSIONS: Record<TradingMode, readonly string[]> = {
  disabled: [],
  signals_only: ["signals"],
  demo: ["read_account", "read_fills", "read_performance"],
  read_only: ["read_account", "read_fills", "read_performance", "read_positions"],
  authorized_automation: [],
  live_execution: [],
};

export function permissionsForMode(mode: TradingMode): string[] {
  return [...PROVIDER_PERMISSIONS[mode]];
}

export function connectionStateFor(provider: ProviderRecord): ConnectionState {
  switch (provider.state) {
    case "planned":
      return "provider_approval_pending";
    case "integration_unavailable":
    case "not_supported":
      return "integration_unavailable";
    default:
      return "not_connected";
  }
}

/** The connection method a real connect would use, or "none". */
export function defaultConnectionMethod(provider: ProviderRecord): ConnectionMethod {
  if (!canConnect(provider)) return "none";
  if (provider.connection === "demo") return "demo_credentials";
  return provider.connectionMethods[0] ?? "none";
}

export function resolveModeStates(providers: ProviderRecord[]): ProviderModeRecord[] {
  const modes = new Set<TradingMode>();
  for (const provider of providers) {
    for (const mode of provider.availableModes) modes.add(mode);
  }
  return [
    {
      id: "disabled",
      state: "integration_unavailable",
      available: true,
      explanation: "The integration is switched off. No provider call is made.",
    },
    {
      id: "demo",
      state: "demo_only",
      available: modes.has("demo"),
      explanation: "Provider demo environment. No live orders and no real funds.",
    },
    {
      id: "read_only",
      state: "read_only",
      available: modes.has("read_only"),
      explanation: "Reads account data and performance. Cannot place, modify or cancel orders.",
    },
    {
      id: "signals_only",
      state: "signals_only",
      available: modes.has("signals_only"),
      explanation: "Braxel publishes signals. The customer acts in their own account.",
    },
    {
      id: "live_execution_disabled",
      state: "live_execution_disabled",
      available: false,
      explanation:
        "Live execution is disabled by default and rejected server-side. Authorized automation and live execution require separate written provider approval.",
    },
  ];
}

/** Value-free public config. No URL, secret, credential or customer record. */
export function providerPublicConfig(env: ProviderEnv): ProviderPublicConfig {
  const providers = resolveProviders(env);
  return {
    notice: EXTERNAL_PROVIDER_NOTICE,
    states: [...PROVIDER_COMPATIBILITY_STATES],
    providers,
    modes: resolveModeStates(providers),
    execution: { enabled: false, implemented: false },
  };
}

// ---------------------------------------------------------------------------
// Consent validation
// ---------------------------------------------------------------------------

export interface ConsentInput {
  terms?: unknown;
  privacy?: unknown;
  risk_disclosure?: unknown;
  provider_terms?: unknown;
  connection_authorization?: unknown;
  trading_risk?: unknown;
}

/** True only when every consent is a strict JSON boolean `true`. */
export function validateConsents(input: ConsentInput | null | undefined): boolean {
  if (!input || typeof input !== "object") return false;
  const record = input as Record<string, unknown>;
  return CONSENT_KEYS.every((key) => record[key] === true);
}

/** Build the persisted consent evidence (timestamp + version per key). */
export function buildConsentRecord(
  now: string = new Date().toISOString(),
): Record<ConsentKey, { accepted: true; at: string; version: string }> {
  const record = {} as Record<ConsentKey, { accepted: true; at: string; version: string }>;
  for (const key of CONSENT_KEYS) {
    record[key] = { accepted: true, at: now, version: CONSENT_VERSION };
  }
  return record;
}

/** A stored record only counts when every key is accepted. */
export function consentsAccepted(stored: unknown): boolean {
  if (!stored || typeof stored !== "object") return false;
  const record = stored as Record<string, unknown>;
  return CONSENT_KEYS.every((key) => {
    const entry = record[key];
    return Boolean(
      entry &&
        typeof entry === "object" &&
        (entry as Record<string, unknown>).accepted === true,
    );
  });
}
