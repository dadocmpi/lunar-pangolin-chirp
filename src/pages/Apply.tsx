"use client";

import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import CheckoutCustomerForm from "@/components/checkout/CheckoutCustomerForm";
import CheckoutNotice from "@/components/checkout/CheckoutNotice";
import PlanSummaryCard from "@/components/checkout/PlanSummaryCard";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { functionsUrl, isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import { getSessionBounded } from "@/lib/authSession";
import { PLAN_PRICING } from "@/lib/plans";
import { isPaymentsEnabled } from "@/lib/paymentsFlag";
import { isPaidAccessEnabled, usePhase1Config } from "@/lib/phase1";
import { fetchProfile, saveProfile } from "@/lib/profile";
import {
  EMPTY_CHECKOUT_CUSTOMER,
  prefillCheckoutCustomer,
  resolveCheckoutPlanKey,
  toBillingPayload,
  validateCheckoutCustomer,
  type CheckoutCustomerFields,
  type CheckoutErrors,
  type CheckoutFieldKey,
} from "@/lib/checkout";
import {
  applicationPath,
  applicationReceivedPath,
  checkoutPath,
} from "@/lib/checkoutAccess";

const NOTE_LIMIT = 500;

/** Server error code -> translation key. Anything else is a generic failure. */
function submitErrorKey(code: unknown): string {
  switch (code) {
    case "invalid_email":
      return "checkoutPage.errors.invalidEmail";
    case "terms_required":
      return "application.errors.terms_required";
    case "privacy_required":
      return "application.errors.privacy_required";
    case "note_too_long":
      return "application.errors.note_too_long";
    case "rate_limited":
      return "checkoutPage.errors.rateLimited";
    case "unauthorized":
      return "checkoutPage.errors.sessionExpired";
    default:
      return "checkoutPage.errors.generic";
  }
}

/**
 * Application form: the step between signing in and paying. The details are
 * saved by `application-ensure` (JWT-scoped, re-validated server-side) and the
 * team is notified by the same function, so the customer goes straight on to
 * the payment step. While online checkout is closed the form still saves the
 * request and lands on a short confirmation screen instead — never on a
 * checkout that cannot take money.
 */
const Apply = () => {
  useDocumentMeta("checkout", { noIndex: true });
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const phase1 = usePhase1Config();

  const planKey = resolveCheckoutPlanKey({
    statePlan: (location.state as { plan?: string } | null)?.plan,
    queryPlan: new URLSearchParams(location.search).get("plan"),
  });

  const [fields, setFields] = useState<CheckoutCustomerFields>(EMPTY_CHECKOUT_CUSTOMER);
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [updateProfile, setUpdateProfile] = useState(true);
  const [note, setNote] = useState("");
  const [consent, setConsent] = useState({ terms: false, privacy: false });
  const [consentError, setConsentError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [existingApplicationId, setExistingApplicationId] = useState<string | null>(null);

  const paidPath = isPaymentsEnabled() && isPaidAccessEnabled(phase1.config);

  const nextStep = useCallback(
    (applicationId: string | null) => {
      const state = { plan: planKey ?? undefined, applicationId: applicationId ?? undefined };
      if (paidPath && planKey) {
        navigate(checkoutPath(planKey), { state, replace: true });
        return;
      }
      navigate(applicationReceivedPath(planKey), { state, replace: true });
    },
    [navigate, paidPath, planKey],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!planKey) {
        setLoading(false);
        return;
      }
      try {
        const { data } = await getSessionBounded();
        const user = data.session?.user;
        if (!user || cancelled) return;

        const [profile, openApplication] = await Promise.all([
          fetchProfile(user.id).catch(() => null),
          supabase
            .from("applications")
            .select("id")
            .eq("user_id", user.id)
            .eq("plan_key", planKey)
            .in("activation_status", ["pending", "manual_review"])
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);
        if (cancelled) return;

        setFields(
          prefillCheckoutCustomer({
            profile: profile?.raw ?? null,
            application: null,
            authEmail: user.email,
            authFullName: (user.user_metadata?.full_name as string) ?? null,
          }),
        );
        const existingId = (openApplication.data as { id?: string } | null)?.id;
        if (existingId) setExistingApplicationId(existingId);
      } catch (err) {
        console.error("Apply prefill failed:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [planKey]);

  const handleFieldChange = (field: CheckoutFieldKey, value: string) => {
    setFields((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

  const focusFirstError = (nextErrors: CheckoutErrors) => {
    const firstKey = Object.keys(nextErrors)[0];
    if (!firstKey) return;
    const input =
      document.getElementById(`checkout-${firstKey}`) ??
      document.getElementById("checkout-consent-terms");
    input?.focus();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!planKey || submitting) return;
    setSubmitError(null);

    const validation = validateCheckoutCustomer(fields);
    setErrors(validation.errors);
    if (!validation.ok) {
      setSubmitError(t("checkoutPage.errors.invalidAddress"));
      focusFirstError(validation.errors);
      return;
    }
    if (!consent.terms) {
      setConsentError(t("application.errors.terms_required"));
      document.getElementById("apply-consent-terms")?.focus();
      return;
    }
    if (!consent.privacy) {
      setConsentError(t("application.errors.privacy_required"));
      document.getElementById("apply-consent-privacy")?.focus();
      return;
    }
    setConsentError(null);
    setSubmitting(true);

    try {
      const { data } = await getSessionBounded();
      const token = data.session?.access_token;
      if (!token) {
        navigate("/login", { state: { from: applicationPath(planKey), plan: planKey } });
        return;
      }

      if (updateProfile) {
        try {
          await saveProfile({ ...validation.value, fullName: validation.fullName });
        } catch (profileErr) {
          // A profile write failure must not block the request: the details
          // still reach the server with the application.
          console.error("Apply profile update failed:", profileErr);
        }
      }

      const res = await fetch(functionsUrl("application-ensure"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          planKey,
          billing: toBillingPayload(validation.value, validation.fullName),
          termsAccepted: true,
          privacyAccepted: true,
          customerNote: note.trim() || undefined,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        application_id?: unknown;
        error?: unknown;
      };
      const applicationId =
        typeof json.application_id === "string" ? json.application_id : null;
      if (!res.ok || !applicationId) {
        setSubmitError(t(submitErrorKey(json.error ?? `http_${res.status}`)));
        return;
      }
      nextStep(applicationId);
    } catch (err) {
      console.error("Apply submit failed:", err);
      setSubmitError(t("application.errors.submit_failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const planName = planKey
    ? t(`plans.${planKey}`, {
        defaultValue: planKey.charAt(0).toUpperCase() + planKey.slice(1),
      })
    : "";

  const shell = (children: React.ReactNode) => (
    <div className="min-h-screen bg-[#05070A] text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />
      <main id="main-content" className="container mx-auto px-4 pb-20 pt-[140px] md:px-8">
        <Link
          to="/pricing"
          className="t-label mb-10 inline-flex items-center gap-2 font-bold uppercase tracking-widest text-slate-400 transition-colors hover:text-[#C5A059] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
        >
          <ArrowLeft className="rtl:-scale-x-100" size={14} aria-hidden="true" /> {t("nav.pricing")}
        </Link>
        {children}
      </main>
      <Footer />
    </div>
  );

  if (!isSupabaseConfigured() || !planKey) {
    return shell(
      <div className="max-w-xl border border-white/10 bg-[#080B12] p-8">
        <h1 className="t-hero mb-4 font-bold uppercase tracking-widest text-[#E4C88B]">
          {t("checkout.invalidPlanTitle")}
        </h1>
        <p className="t-body mb-8 leading-relaxed text-slate-400">
          {t("checkout.invalidPlanDesc")}
        </p>
        <Button
          asChild
          className="t-label h-12 rounded-none bg-[#C5A059] px-6 font-black uppercase tracking-[0.2em] text-[#05070A] hover:bg-[#C5A059]/85"
        >
          <Link to="/pricing">{t("nav.pricing")}</Link>
        </Button>
      </div>,
    );
  }

  if (loading) {
    return shell(
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="animate-spin text-[#C5A059]" size={48} aria-hidden="true" />
        <span className="sr-only">{t("checkout.loading")}</span>
      </div>,
    );
  }

  const planAmount = PLAN_PRICING[planKey].monthlyUsd;

  const summary = (
    <div className="lg:col-span-5">
      <PlanSummaryCard planName={planName} amountUsd={planAmount} currency="USD" />
    </div>
  );

  if (existingApplicationId) {
    return shell(
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
        {summary}
        <section className="space-y-6 lg:col-span-7" aria-labelledby="apply-saved-title">
          <div className="flex items-start gap-3 border border-[#C5A059]/30 bg-[#C5A059]/5 p-5">
            <CheckCircle2
              size={20}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-[#C5A059]"
            />
            <div className="space-y-2">
              <h1
                id="apply-saved-title"
                className="t-label font-bold uppercase tracking-[0.2em] text-white"
              >
                {t("application.savedTitle")}
              </h1>
              <p className="t-body leading-relaxed text-slate-300">
                {t("application.savedBody")}
              </p>
            </div>
          </div>
          <Button
            type="button"
            onClick={() => nextStep(existingApplicationId)}
            className="t-label h-14 w-full rounded-none bg-[#C5A059] font-black uppercase tracking-[0.2em] text-[#05070A] hover:bg-[#C5A059]/85"
          >
            {t("application.submit")}
          </Button>
        </section>
      </div>,
    );
  }

  return shell(
    <>
      <header className="mb-10 max-w-2xl">
        <span className="t-label mb-2 block font-bold uppercase tracking-[0.4em] text-[#C5A059]">
          {t("application.title")}
        </span>
        <h1 className="t-hero font-black uppercase tracking-tight">
          {t("application.subtitle")}
        </h1>
        <p className="t-body mt-3 leading-relaxed text-slate-400">
          {t("application.plan_description", { plan: planName })}
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
        {summary}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-8 lg:col-span-7"
          aria-describedby={submitError ? "apply-submit-error" : undefined}
        >
          <CheckoutCustomerForm
            fields={fields}
            errors={errors}
            updateProfile={updateProfile}
            onChange={handleFieldChange}
            onUpdateProfileChange={setUpdateProfile}
          />

          <div className="space-y-2">
            <label
              htmlFor="apply-note"
              className="t-label block font-bold uppercase tracking-widest text-slate-400"
            >
              {t("application.customer_note")}
            </label>
            <textarea
              id="apply-note"
              value={note}
              onChange={(event) => setNote(event.target.value.slice(0, NOTE_LIMIT))}
              placeholder={t("application.customer_note_placeholder")}
              maxLength={NOTE_LIMIT}
              rows={3}
              aria-describedby="apply-note-limit"
              className="t-small w-full rounded-none border border-white/10 bg-white/5 px-3 py-3 font-medium text-white placeholder:text-slate-500 focus-visible:border-[#C5A059] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]/60"
            />
            <p id="apply-note-limit" className="t-label uppercase tracking-widest text-slate-400">
              {t("application.note_limit", { count: NOTE_LIMIT })}
            </p>
          </div>

          <fieldset className="space-y-4 border border-white/10 bg-[#080B12] p-5 md:p-7">
            <legend className="t-label font-bold uppercase tracking-[0.3em] text-white">
              {t("checkoutPage.consentTitle")}
            </legend>
            <label className="flex items-start gap-3">
              <Checkbox
                id="apply-consent-terms"
                checked={consent.terms}
                onCheckedChange={(value) => {
                  setConsent((prev) => ({ ...prev, terms: value === true }));
                  setConsentError(null);
                }}
                aria-invalid={Boolean(consentError)}
                className="mt-0.5 border-white/20 data-[state=checked]:border-[#C5A059] data-[state=checked]:bg-[#C5A059]"
              />
              <span className="t-small leading-relaxed text-slate-300">
                {t("application.terms_accepted")}{" "}
                <Link
                  to="/terms"
                  className="text-[#C5A059] underline hover:text-[#E4C88B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
                >
                  {t("application.viewTerms")}
                </Link>
              </span>
            </label>
            <label className="flex items-start gap-3">
              <Checkbox
                id="apply-consent-privacy"
                checked={consent.privacy}
                onCheckedChange={(value) => {
                  setConsent((prev) => ({ ...prev, privacy: value === true }));
                  setConsentError(null);
                }}
                aria-invalid={Boolean(consentError)}
                className="mt-0.5 border-white/20 data-[state=checked]:border-[#C5A059] data-[state=checked]:bg-[#C5A059]"
              />
              <span className="t-small leading-relaxed text-slate-300">
                {t("application.privacy_accepted")}{" "}
                <Link
                  to="/privacy"
                  className="text-[#C5A059] underline hover:text-[#E4C88B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
                >
                  {t("application.viewPrivacy")}
                </Link>
              </span>
            </label>
            {consentError && (
              <p role="alert" className="t-label font-bold uppercase tracking-widest text-red-400">
                {consentError}
              </p>
            )}
          </fieldset>

          <CheckoutNotice tone="warning">{t("application.paymentNotice")}</CheckoutNotice>

          {submitError && (
            <p
              id="apply-submit-error"
              role="alert"
              className="t-small border border-red-500/40 bg-red-500/10 p-4 leading-relaxed text-red-300"
            >
              {submitError}
            </p>
          )}

          <Button
            type="submit"
            disabled={submitting}
            className="t-label h-14 w-full rounded-none bg-[#C5A059] font-black uppercase tracking-[0.2em] text-[#05070A] hover:bg-[#C5A059]/85 disabled:opacity-60"
          >
            {submitting ? t("application.submitting") : t("application.submit")}
          </Button>
        </form>
      </div>
    </>,
  );
};

export default Apply;
