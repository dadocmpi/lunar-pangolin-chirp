// ============================================================================
// One plan CTA for every surface that renders a plan card.
//
// The purchase funnel is: choose plan -> sign in -> application form -> pay.
// The homepage plans section and /pricing must send a customer to the same
// place, so both call this hook instead of hard-coding a destination.
//
// When paid checkout is off the plan is carried into the early-access request
// form, so choosing a plan is never a dead end.
// ============================================================================
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { isPaymentsEnabled } from "@/lib/paymentsFlag";
import { isPaidAccessEnabled, usePhase1Config } from "@/lib/phase1";
import { getSessionBounded } from "@/lib/authSession";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { resolveBuyDestination } from "@/lib/checkoutAccess";
import { trackEvent } from "@/lib/analytics";

/** Returns a callback that sends the visitor to the next step for a plan. */
export function usePlanCta(source: string) {
  const navigate = useNavigate();
  const phase1 = usePhase1Config();
  const paidCheckoutEnabled = isPaymentsEnabled() && isPaidAccessEnabled(phase1.config);

  return useCallback(
    async (planId: string) => {
      trackEvent("select_plan", { plan: planId, source });
      if (!paidCheckoutEnabled) {
        navigate(`/contact?topic=early-access&plan=${planId}`);
        return;
      }
      // Buying requires a session: the order owner is read from the JWT.
      // An unreachable auth endpoint resolves to "signed out", never a hang.
      const signedIn = isSupabaseConfigured()
        ? !!(await getSessionBounded()).data.session
        : false;
      const destination = resolveBuyDestination(planId, signedIn);
      navigate(destination.to, { state: destination.state });
    },
    [navigate, paidCheckoutEnabled, source],
  );
}

export default usePlanCta;
