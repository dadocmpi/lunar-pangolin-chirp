// ============================================================================
// Paid-plan purchase access.
//
// A plan can only be bought by a signed-in customer: the order owner is read
// from the verified session server-side, so an anonymous visitor can never
// complete a checkout. The plan key travels through sign-in in the URL
// (`/checkout?plan=<key>`, which survives the round-trip) and in router state
// (which makes the first render instant), so the customer returns to the same
// plan instead of a plan-less checkout.
// ============================================================================

/** Canonical checkout URL for a plan. */
export function checkoutPath(planKey: string): string {
  return `/checkout?plan=${encodeURIComponent(planKey)}`;
}

/** Router state consumed by /checkout and /login. */
export interface BuyState {
  plan: string;
}

export interface SignInState extends BuyState {
  from: string;
}

export type BuyDestination =
  | { to: string; state: BuyState }
  | { to: "/login"; state: SignInState };

/**
 * Where a plan CTA sends the visitor. Signed in: straight to checkout.
 * Signed out: to the sign-in screen, carrying the plan so that after
 * authentication the customer lands back on the same plan.
 */
export function resolveBuyDestination(planKey: string, signedIn: boolean): BuyDestination {
  const path = checkoutPath(planKey);
  return signedIn
    ? { to: path, state: { plan: planKey } }
    : { to: "/login", state: { from: path, plan: planKey } };
}

/** Where a signed-out visitor is sent from a protected route. */
export function signInRedirect(pathname: string, search: string) {
  const plan = new URLSearchParams(search).get("plan");
  return {
    to: "/login" as const,
    state: { from: `${pathname}${search}`, ...(plan ? { plan } : {}) },
  };
}
