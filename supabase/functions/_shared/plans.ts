// Shared, server-side-only payment configuration.
// IMPORTANT: This file is the single source of truth. The browser must never be
// trusted to declare a plan, price, currency, network, or status.

export type PlanId = "starter" | "professional" | "business" | "enterprise";

export interface PlanConfig {
  id: PlanId;
  name: string;
  /** Price is in USD cents to avoid float drift. */
  priceCents: number;
  /** Human-readable description used in audit / receipts. */
  description: string;
  /** Plans are never "active" until confirmed; this field documents the
   *  intended outcome but has no execution effect. */
  isComingSoon: boolean;
  /** Service tier reference (e.g., "25K") */
  tierReference: string;
  /** Billing interval */
  interval: "month";
}

/**
 * CANONICAL PRICE TABLE.
 * Values are duplicated from src/pages/Pricing.tsx PRICES_USD, but the server
 * does not read that file. If they diverge, the server wins.
 */
export const PLANS: Record<PlanId, PlanConfig> = {
  starter: {
    id: "starter",
    name: "Platform Access",
    priceCents: 200_00, // $200.00
    description: "Early-access platform access.",
    isComingSoon: false,
    tierReference: "platform",
    interval: "month",
  },
  professional: {
    id: "professional",
    name: "Signal Access",
    priceCents: 350_00, // $350.00
    description: "Early-access signal access.",
    isComingSoon: false,
    tierReference: "signals",
    interval: "month",
  },
  business: {
    id: "business",
    name: "Analytics Access",
    priceCents: 600_00, // $600.00
    description: "Early-access analytics access.",
    isComingSoon: false,
    tierReference: "analytics",
    interval: "month",
  },
  enterprise: {
    id: "enterprise",
    name: "Founder Access",
    priceCents: 820_00, // $820.00
    description: "Early-access founder access.",
    isComingSoon: false,
    tierReference: "founder",
    interval: "month",
  },
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

export const SUPPORTED_CURRENCIES = ["USD"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export {
  CRYPTO_NETWORKS,
  getCryptoNetwork,
  findCryptoNetwork,
  TEST_PLACEHOLDER_WALLET,
  TEST_PLACEHOLDER_BANK,
} from "./crypto/networks.ts";
export type { CryptoNetworkId } from "./crypto/networks.ts";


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

/**
 * Allowed forward transitions. `pending_manual` is the only status Wise can
 * reach, and it can only move to `confirmed`, `rejected`, or `canceled` via a
 * manual admin path. Cryptocurrency follows the same shape but is allowed to
 * transition `pending -> processing -> confirmed` by the auto-confirm flow.
 */
const ALLOWED: Record<PaymentStatus, ReadonlyArray<PaymentStatus>> = {
  created: ["pending", "failed", "canceled"],
  pending: ["processing", "pending_manual", "failed", "canceled", "rejected"],
  processing: ["confirmed", "failed", "rejected", "pending_manual"],
  pending_manual: ["confirmed", "rejected", "canceled"],
  confirmed: ["refunded", "disputed"],
  failed: ["pending"], // retry path
  rejected: [],
  refunded: [],
  disputed: ["refunded", "rejected"],
  canceled: [],
};

export function canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  if (from === to) return false;
  return ALLOWED[from].includes(to);
}

/** Terminal statuses cannot transition out. */
export const TERMINAL_STATUSES: PaymentStatus[] = [
  "confirmed",
  "rejected",
  "refunded",
  "canceled",
  "failed",
];
