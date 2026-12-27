// Canonical Phase 1 access plans for the front-end, mirroring the server source
// of truth in supabase/functions/_shared/plans.ts.
//
// Phase 1 is a NON-CUSTODIAL early-access product. A plan buys access to
// software, tools, analytics and onboarding support. It is not an investment,
// a deposit, managed capital or a profit-sharing arrangement. There is no
// capital amount in this table because Braxel never receives or manages
// customer capital.
//
// Amounts are USD. The server always wins for what is actually charged; these
// values are display-only.

export interface PlanPricing {
  /** Canonical monthly software/access fee in USD. */
  monthlyUsd: number;
  /** Short access-tier name shown on the pricing page. */
  name: string;
  /** One-line description of what the access tier includes. */
  description: string;
}

export const PLAN_PRICING: Record<string, PlanPricing> = {
  starter: {
    monthlyUsd: 200,
    name: "Starter",
    description: "Dashboard access, market insights and onboarding support.",
  },
  professional: {
    monthlyUsd: 350,
    name: "Professional",
    description: "Platform access plus signals when the signal service is available.",
  },
  business: {
    monthlyUsd: 600,
    name: "Business",
    description: "Platform access plus analytics and methodology content.",
  },
  enterprise: {
    monthlyUsd: 820,
    name: "Enterprise",
    description: "Full early-access toolset, priority onboarding and direct support.",
  },
};

export type PlanId = keyof typeof PLAN_PRICING;
export const PLAN_IDS = Object.keys(PLAN_PRICING) as PlanId[];

/** Formats an amount as a fixed USD string, e.g. 200 -> "$200.00". */
export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Resolves plan pricing by key (case-insensitive), falling back to Starter. */
export function getPlanPricing(
  planKey: string | null | undefined,
): PlanPricing {
  const key = (planKey ?? "").toLowerCase();
  return PLAN_PRICING[key] ?? PLAN_PRICING.starter;
}

/** True when `planKey` is one of the canonical plan keys. */
export function isKnownPlanKey(planKey: string | null | undefined): boolean {
  return typeof planKey === "string" && planKey in PLAN_PRICING;
}
