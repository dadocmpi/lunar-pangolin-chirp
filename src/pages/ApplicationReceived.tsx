"use client";

import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CheckCircle2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import PlanSummaryCard from "@/components/checkout/PlanSummaryCard";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { PLAN_PRICING } from "@/lib/plans";
import { isPaymentsEnabled } from "@/lib/paymentsFlag";
import { isPaidAccessEnabled, usePhase1Config } from "@/lib/phase1";
import { checkoutPath } from "@/lib/checkoutAccess";
import { resolveCheckoutPlanKey } from "@/lib/checkout";

/**
 * Short confirmation screen for a saved application. It is the landing page of
 * the purchase funnel while online checkout is closed, so the customer never
 * reaches a checkout that cannot take money. When payments open, the same
 * screen offers the payment step.
 */
const ApplicationReceived = () => {
  useDocumentMeta("applicationReceived", { noIndex: true });
  const { t } = useTranslation();
  const location = useLocation();
  const phase1 = usePhase1Config();

  const planKey = resolveCheckoutPlanKey({
    statePlan: (location.state as { plan?: string } | null)?.plan,
    queryPlan: new URLSearchParams(location.search).get("plan"),
  });
  const applicationId =
    typeof (location.state as { applicationId?: unknown } | null)?.applicationId === "string"
      ? ((location.state as { applicationId: string }).applicationId)
      : null;

  const paidPath = isPaymentsEnabled() && isPaidAccessEnabled(phase1.config);
  const planName = planKey
    ? t(`plans.${planKey}`, {
        defaultValue: planKey.charAt(0).toUpperCase() + planKey.slice(1),
      })
    : "";

  return (
    <div className="min-h-screen bg-[#05070A] text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />
      <main id="main-content" className="container mx-auto px-4 pb-20 pt-[140px] md:px-8">
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          {planKey && paidPath && (
            <div className="lg:col-span-5">
              <PlanSummaryCard
                planName={planName}
                amountUsd={PLAN_PRICING[planKey].monthlyUsd}
                currency="USD"
              />
            </div>
          )}
          <section
            aria-labelledby="application-received-title"
            className={
              planKey && paidPath
                ? "space-y-6 lg:col-span-7"
                : "max-w-2xl space-y-6 lg:col-span-12"
            }
          >
            <div className="flex items-start gap-3 border border-[#C5A059]/30 bg-[#C5A059]/5 p-6">
              <CheckCircle2
                size={22}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-[#C5A059]"
              />
              <div className="space-y-3">
                <h1
                  id="application-received-title"
                  className="t-hero font-black uppercase tracking-tight"
                >
                  {t("applicationReceived.title")}
                </h1>
                <p className="t-body leading-relaxed text-slate-300">
                  {t("applicationReceived.body")}
                </p>
                {planName && (
                  <p className="t-label uppercase tracking-widest text-slate-400">
                    {t("checkoutPage.planLabel")}:{" "}
                    <span className="text-slate-300">{planName}</span>
                  </p>
                )}
                {applicationId && (
                  <p className="t-label uppercase tracking-widest text-slate-400">
                    {t("applicationReceived.reference")}:{" "}
                    <span className="text-slate-300">{applicationId}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              {paidPath && planKey && (
                <Button
                  asChild
                  className="t-label h-12 rounded-none bg-[#C5A059] px-6 font-black uppercase tracking-[0.2em] text-[#05070A] hover:bg-[#C5A059]/85"
                >
                  <Link to={checkoutPath(planKey)} state={{ plan: planKey }}>
                    {t("application.submit")}
                  </Link>
                </Button>
              )}
              <Button
                asChild
                variant="outline"
                className="t-label h-12 rounded-none border-white/15 px-6 font-bold uppercase tracking-[0.2em] text-white hover:border-[#C5A059] hover:text-[#C5A059]"
              >
                <Link to="/pricing">{t("paymentsDisabled.viewPlans")}</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="t-label h-12 rounded-none border-white/15 px-6 font-bold uppercase tracking-[0.2em] text-white hover:border-[#C5A059] hover:text-[#C5A059]"
              >
                <Link to="/dashboard">{t("checkoutSuccess.goToDashboard")}</Link>
              </Button>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ApplicationReceived;
