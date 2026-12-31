import { Navigate, useLocation } from "react-router-dom";
import { resolveCheckoutPlanKey } from "@/lib/checkout";

/**
 * Legacy entry point kept for old links. The funnel is
 * /pricing -> /login -> /apply (form) -> /checkout, so this route forwards the
 * selected plan (router state or ?plan=) to the form instead of rendering a
 * second one.
 */
const RegisterApplication = () => {
  const location = useLocation();
  const planKey = resolveCheckoutPlanKey({
    statePlan: location.state?.plan,
    queryPlan: new URLSearchParams(location.search).get("plan"),
  }) ?? "starter";

  return (
    <Navigate
      to={`/apply?plan=${planKey}`}
      replace
      state={{ plan: planKey }}
    />
  );
};

export default RegisterApplication;
