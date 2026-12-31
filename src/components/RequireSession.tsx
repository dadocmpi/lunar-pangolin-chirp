import React, { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { isSupabaseConfigured } from "@/integrations/supabase/client";
import { getSessionBounded } from "@/lib/authSession";
import { signInRedirect } from "@/lib/checkoutAccess";

type Status = "checking" | "signed-in" | "signed-out";

/**
 * Route guard for pages whose data can only be owned by a signed-in customer.
 * The server derives the customer from the JWT, so rendering such a page to an
 * anonymous visitor can only dead-end; it redirects to sign-in and keeps the
 * full path (query string included) as the return destination.
 *
 * The check is bounded (`getSessionBounded`): an unreachable auth endpoint
 * resolves to "signed out" instead of an endless loader.
 */
const RequireSession = ({ children }: { children: React.ReactNode }) => {
  const { t } = useTranslation();
  const location = useLocation();
  // Without Supabase credentials there is no auth to check. The page itself
  // renders its configuration notice, so the guard lets it through.
  const [status, setStatus] = useState<Status>(
    isSupabaseConfigured() ? "checking" : "signed-in",
  );

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    getSessionBounded()
      .then(({ data }) => {
        if (!cancelled) setStatus(data.session ? "signed-in" : "signed-out");
      })
      .catch(() => {
        if (!cancelled) setStatus("signed-out");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#05070A]">
        <Loader2 className="animate-spin text-[#C5A059]" size={48} aria-hidden="true" />
        <span className="sr-only">{t("checkout.loading")}</span>
      </div>
    );
  }

  if (status === "signed-out") {
    const { to, state } = signInRedirect(location.pathname, location.search);
    return <Navigate to={to} state={state} replace />;
  }

  return <>{children}</>;
};

export default RequireSession;
