// ============================================================================
// Paid-plan purchase access.
//
// The funnel is: choose plan -> sign in / sign up -> application form -> pay.
// A plan can only be bought by a signed-in customer: the order owner is read
// from the verified session server-side, so an anonymous visitor can never
// create an order. The plan key travels through sign-in in the URL
// (`/apply?plan=<key>`, which survives the round-trip) and in router state
// (which makes the first render instant), so the customer returns to the same
// plan instead of a plan-less form.
// ============================================================================

/** Canonical checkout URL for a plan. */
export function checkoutPath(planKey: string): string {
  return `/checkout?plan=${encodeURIComponent(planKey)}`;
}

/** Canonical application-form URL for a plan. */
export function applicationPath(planKey: string): string {
  return `/apply?plan=${encodeURIComponent(planKey)}`;
}

/** Short confirmation screen used while online checkout is closed. */
export function applicationReceivedPath(planKey?: string | null): string {
  return planKey
    ? `/application-received?plan=${encodeURIComponent(planKey)}`
    : "/application-received";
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
 * Where a plan CTA sends the visitor. Signed in: to the application form.
 * Signed out: to the sign-in screen, carrying the plan so that after
 * authentication the customer lands on the same plan's form.
 */
export function resolveBuyDestination(planKey: string, signedIn: boolean): BuyDestination {
  const path = applicationPath(planKey);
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
