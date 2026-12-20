// ============================================================================
// Server-only plan and state-machine configuration.
// This file is the SINGLE SOURCE OF TRUTH for plan IDs, canonical prices,
// supported currencies, crypto networks, and the status transition table.
//
// IMPORTANT: This file runs on Deno (Edge Functions) only. It is NEVER
// bundled into the browser. The browser never declares a plan, price,
// currency, or network.
// ============================================================================

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------

export type PlanId = "starter" | "professional" | "business" | "enterprise";

export interface PlanConfig {
  id: PlanId;
  name: string;
  /** Price in USD cents to avoid float drift. */
  priceCents: number;
  description: string;
  /** Service tier reference (e.g., "25K") */
  tierReference: string;
  /** Billing interval */
  interval: "month";
}

/**
 * CANONICAL PRICE TABLE.
 * Values are the source of truth for all Edge Functions.
 * The browser never declares a plan or price.
 */
export const PLANS: Record<PlanId, PlanConfig> = {
  starter: {
    id: "starter",
    name: "Platform Access",
    priceCents: 200_00, // $200.00
    description: "Early-access platform access.",
    tierReference: "platform",
    interval: "month",
  },
  professional: {
    id: "professional",
    name: "Signal Access",
    priceCents: 350_00, // $350.00
    description: "Early-access signal access.",
    tierReference: "signals",
    interval: "month",
  },
  business: {
    id: "business",
    name: "Analytics Access",
    priceCents: 600_00, // $600.00
    description: "Early-access analytics access.",
    tierReference: "analytics",
    interval: "month",
  },
  enterprise: {
    id: "enterprise",
    name: "Founder Access",
    priceCents: 820_00, // $820.00
    description: "Early-access founder access.",
    tierReference: "founder",
    interval: "month",
  },
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

// ---------------------------------------------------------------------------
// Supported currencies
// ---------------------------------------------------------------------------

export const SUPPORTED_CURRENCIES = ["USD"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

// ---------------------------------------------------------------------------
// Crypto networks
// ---------------------------------------------------------------------------

export {
  CRYPTO_NETWORKS,
  getCryptoNetwork,
  findCryptoNetwork,
  TEST_PLACEHOLDER_WALLET,
  TEST_PLACEHOLDER_BANK,
} from "../crypto/networks.ts";
export type { CryptoNetworkId } from "../crypto/networks.ts";


// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

export function getPlan(id: unknown): PlanConfig {
  if (typeof id !== "string") throw new Error("invalid_plan_id");
  if (!PLAN_IDS.includes(id as PlanId)) throw new Error("invalid_plan_id");
  return PLANS[id as PlanId];
}


export function isSupportedCurrency(c: unknown): c is SupportedCurrency {
  return typeof c === "string" &&
    (SUPPORTED_CURRENCIES as readonly string[]).includes(c);
}

// ---------------------------------------------------------------------------
// Status state machine
// ---------------------------------------------------------------------------

export const PAYMENT_STATUSES = [
  "created",
  "pending",
  "processing",
  "confirmed",
  "failed",
  "rejected",
  "refunded",
  "disputed",
  "canceled",
  "pending_manual",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

const ALLOWED: Record<PaymentStatus, readonly PaymentStatus[]> = {
  created: ["pending", "failed", "canceled"],
  pending: ["processing", "pending_manual", "failed", "canceled", "rejected"],
  processing: ["confirmed", "failed", "rejected", "pending_manual"],
  pending_manual: ["confirmed", "rejected", "canceled"],
  confirmed: ["refunded", "disputed"],
  failed: ["pending"], // retry path
  rejected: [], // terminal
  refunded: [], // terminal
  disputed: ["refunded", "rejected"],
  canceled: [], // terminal
};

/**
 * Returns true if a transition is allowed.
 * `failed` is NOT terminal — it can retry to `pending`.
 */
export function canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  if (from === to) return false;
  return ALLOWED[from]?.includes(to) ?? false;
}

export const TERMINAL_STATUSES: readonly PaymentStatus[] = [
  "confirmed",
  "rejected",
  "refunded",
  "canceled",
];
