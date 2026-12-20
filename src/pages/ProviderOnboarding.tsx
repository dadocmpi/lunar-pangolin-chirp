"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Loader2,
  Lock,
  ShieldAlert,
  Unplug,
  XCircle,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { PHASE1 } from "@/content/phase1";
import { PLAN_PRICING, PLAN_IDS, formatUsd } from "@/lib/plans";
import { isPaymentsEnabled } from "@/lib/paymentsFlag";
import { usePhase1Config, isPaidAccessEnabled } from "@/lib/phase1";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import {
  CONSENT_KEYS,
  useProviderConfig,
  useProviderOnboarding,
  type ConsentKey,
  type ProviderCompatibilityState,
  type ProviderId,
} from "@/lib/providers";

const STEPS = ["provider", "connection", "consents", "subscription", "summary"] as const;
type Step = (typeof STEPS)[number];

const CONSENT_COPY: Record<ConsentKey, { label: string; href: string }> = {
  terms: { label: "I accept the Braxel Terms of Service.", href: "/terms" },
  privacy: { label: "I accept the Privacy Policy.", href: "/privacy" },
  risk_disclosure: { label: "I have read and accept the Financial Risk Disclosure.", href: "/risk-disclosure" },
  provider_terms: { label: "I accept the external provider's terms and rules.", href: "/provider-disclosure" },
  connection_authorization: { label: "I authorize the account connection described above.", href: "/provider-disclosure" },
  trading_risk: { label: "I acknowledge that trading involves substantial risk of loss.", href: "/risk-disclosure" },
};

const STATE_LABEL: Record<ProviderCompatibilityState, string> = {
  supported: "Provider supported",
  planned: "Provider planned — pending provider approval",
  not_supported: "Provider not supported",
  integration_unavailable: "Integration unavailable",
  demo_only: "Demo only",
  read_only: "Read-only",
  signals_only: "Signals-only",
  live_execution_disabled: "Live execution disabled",
};

const ProviderOnboarding = () => {
  useDocumentMeta("onboarding");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedProvider = searchParams.get("provider");
  const requestedPlan = searchParams.get("plan");

  const [sessionReady, setSessionReady] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [step, setStep] = useState<Step>("provider");
  const [selected, setSelected] = useState<ProviderId | null>(null);
  const [consents, setConsents] = useState<Record<ConsentKey, boolean>>({
    terms: false,
    privacy: false,
    risk_disclosure: false,
    provider_terms: false,
    connection_authorization: false,
    trading_risk: false,
  });
  const [plan, setPlan] = useState<string | null>(requestedPlan);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const { config } = useProviderConfig();
  const phase1 = usePhase1Config();
  const onboardingState = useProviderOnboarding(sessionReady);
  const { onboarding, provider, loading, unavailable, selectProvider, acceptConsents, connect, disconnect, selectPlan } = onboardingState;

  const paymentsEnabled = isPaymentsEnabled() && isPaidAccessEnabled(phase1.config);
  const providerState = provider?.state ?? "planned";
  const connectionUnavailable = provider ? provider.connection === "unavailable" : true;

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setNotConfigured(true);
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      if (!data.session) {
        navigate(`/login?from=${encodeURIComponent(`/onboarding${window.location.search}`)}`, { replace: true });
        return;
      }
      setSessionReady(true);
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  useEffect(() => {
    if (!onboarding) return;
    setSelected(onboarding.providerId);
    if (onboarding.planId) setPlan(onboarding.planId);
    if (!onboarding.consentsAccepted) {
      setStep((current) => (current === "provider" ? "connection" : current));
    }
  }, [onboarding]);

  useEffect(() => {
    if (requestedProvider !== "lucid" && requestedProvider !== "tradovate") return;
    if (!sessionReady || onboarding) return;
    void selectProvider(requestedProvider);
  }, [requestedProvider, sessionReady, onboarding, selectProvider]);

  const stepIndex = STEPS.indexOf(step);
  const allConsents = CONSENT_KEYS.every((key) => consents[key]);
  const selectedPlan = plan && PLAN_PRICING[plan] ? plan : null;
  const availableFeatures = useMemo(() => {
    const mode = onboarding?.mode ?? "disabled";
    if (mode === "signals_only") return ["signals"];
    if (mode === "demo") return ["read_account", "read_fills", "read_performance"];
    if (mode === "read_only") return ["read_account", "read_fills", "read_performance", "read_positions"];
    return [];
  }, [onboarding?.mode]);

  const go = (next: Step) => {
    setMessage(null);
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectProvider = async (providerId: ProviderId) => {
    setBusy(true);
    setMessage(null);
    const error = await selectProvider(providerId);
    setBusy(false);
    if (error) {
      setMessage(`Could not select this provider (${error}). Please try again or contact support.`);
      return;
    }
    setSelected(providerId);
    go("connection");
  };

  const handleAcceptConsents = async () => {
    if (!allConsents) {
      setMessage("All six confirmations are required before continuing.");
      return;
    }
    setBusy(true);
    setMessage(null);
    const error = await acceptConsents(consents);
    setBusy(false);
    if (error) {
      setMessage(`Could not record your confirmations (${error}). Please try again.`);
      return;
    }
    go("subscription");
  };

  const handleConnect = async () => {
    setBusy(true);
    setMessage(null);
    const error = await connect();
    setBusy(false);
    if (error) {
      setMessage(
        `This connection is not available (${error}). Nothing was connected. You can continue with signals-only access.`,
      );
      return;
    }
    go("consents");
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setMessage(null);
    const error = await disconnect();
    setBusy(false);
    if (error) {
      setMessage(`Could not disconnect (${error}). Please try again.`);
      return;
    }
    setMessage("Access revoked. Every permission was removed.");
  };

  const handleSelectPlan = async (planId: string) => {
    setPlan(planId);
    setBusy(true);
    const error = await selectPlan(planId);
    setBusy(false);
    if (error) setMessage(`Your plan choice is kept on this page but could not be saved (${error}).`);
  };

  const checkoutHref = selectedPlan
    ? paymentsEnabled
      ? `/checkout?plan=${selectedPlan}`
      : `/contact?topic=early-access&plan=${selectedPlan}`
    : "/pricing";

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section className="border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)] pb-12 pt-[140px]">
        <div className="container mx-auto px-6 md:px-8">
          <span className="mb-4 block text-[10px] font-bold uppercase tracking-[0.5em] text-[#C5A059]">PROVIDER ONBOARDING</span>
          <h1 className="font-serif text-[26px] font-bold uppercase leading-[1.1] tracking-[-0.03em] md:text-[42px]">
            CONNECT YOUR PROVIDER
            <span className="mt-2 block text-slate-400">Explicitly supported providers only.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-[13px] leading-relaxed text-slate-400">{PHASE1.providers.intro}</p>
          <ol className="mt-6 flex flex-wrap gap-2 text-[9px] font-bold uppercase tracking-[0.18em]">
            {STEPS.map((item, index) => (
              <li
                key={item}
                aria-current={step === item ? "step" : undefined}
                className={index <= stepIndex ? "border border-[#C5A059]/40 bg-[#C5A059]/10 px-3 py-2 text-[#C5A059]" : "border border-white/10 px-3 py-2 text-slate-500"}
              >
                {index + 1}. {item}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="py-12 md:py-16">
        <div className="container mx-auto max-w-4xl px-6 md:px-8">
          <div className="flex items-start gap-4 border border-[#C5A059]/25 bg-[#C5A059]/5 p-5">
            <AlertTriangle className="shrink-0 text-[#C5A059]" size={18} aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-slate-300">{PHASE1.externalProviderNotice}</p>
          </div>

          {message && (
            <div className="mt-5 flex items-start gap-3 border border-yellow-900/40 bg-yellow-950/10 p-4" role="status">
              <ShieldAlert className="shrink-0 text-yellow-500" size={16} aria-hidden="true" />
              <p className="text-[11px] leading-relaxed text-slate-300">{message}</p>
            </div>
          )}

          {unavailable && (
            <div className="mt-5 border border-yellow-900/40 bg-yellow-950/10 p-4" role="status">
              <p className="text-[11px] leading-relaxed text-slate-300">
                Provider onboarding is unavailable right now. Nothing was connected or changed.
              </p>
            </div>
          )}

          {notConfigured ? (
            <div className="mt-10 border border-yellow-900/40 bg-yellow-950/10 p-5" role="status">
              <p className="text-[11px] leading-relaxed text-slate-300">
                Provider onboarding is unavailable in this build. No provider is connected and no consent was recorded.
              </p>
            </div>
          ) : !sessionReady ? (
            <div className="mt-10 flex items-center gap-3 text-[12px] text-slate-400">
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              Checking your session…
            </div>
          ) : (
            <div className="mt-8 space-y-8">
              {step === "provider" && (
                <div data-step="provider" className="space-y-5">
                  <h2 className="text-[18px] font-bold uppercase tracking-tight">1. Select a supported provider</h2>
                  <p className="text-[12px] leading-relaxed text-slate-400">
                    {PHASE1.providers.notEveryBroker} {PHASE1.providers.noLucidClaim}
                  </p>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {config.providers.filter((p) => p.id !== "other").map((record) => {
                      const selectable = true;
                      return (
                        <button
                          key={record.id}
                          type="button"
                          disabled={!selectable || busy}
                          onClick={() => handleSelectProvider(record.id)}
                          data-provider-option={record.id}
                          data-provider-state={record.state}
                          aria-pressed={selected === record.id}
                          className={`border p-5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] ${
                            selected === record.id ? "border-[#C5A059] bg-[#C5A059]/10" : "border-white/10 bg-[#080B12] hover:border-white/20"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-[14px] font-bold uppercase tracking-[0.12em] text-white">{record.name}</span>
                            <span className="text-[9px] font-bold uppercase tracking-widest text-[#C5A059]">{STATE_LABEL[record.state]}</span>
                          </div>
                          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{record.explanation}</p>
                          <p className="mt-3 text-[10px] uppercase tracking-widest text-slate-500">
                            Modes: {record.availableModes.join(", ").replace(/_/g, "-")}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Don&apos;t see your provider? <Link to="/contact?topic=early-access" className="text-[#C5A059] hover:text-white">Request access</Link> — Braxel does not claim support for every broker.
                  </p>
                </div>
              )}

              {step === "connection" && (
                <div data-step="connection" className="space-y-5">
                  <h2 className="text-[18px] font-bold uppercase tracking-tight">2. Connect with an official method</h2>
                  {!onboarding ? (
                    <p className="text-[12px] text-slate-400">Select a provider first.</p>
                  ) : (
                    <>
                      <div className="border border-white/10 bg-[#080B12] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Selected provider</p>
                            <p className="mt-1 text-[14px] font-bold text-white">{provider?.name ?? onboarding.providerName}</p>
                          </div>
                          <div className="text-end">
                            <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Status</p>
                            <p className="mt-1 text-[12px] font-bold text-white">{STATE_LABEL[providerState]}</p>
                          </div>
                        </div>
                        <p className="mt-3 text-[11px] leading-relaxed text-slate-400">{provider?.explanation}</p>
                      </div>

                      {connectionUnavailable ? (
                        <div className="border border-yellow-900/40 bg-yellow-950/10 p-5">
                          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-yellow-500">
                            <Lock size={14} aria-hidden="true" />
                            Connection unavailable
                          </p>
                          <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
                            No official connection method is approved for this provider yet. Nothing will be connected, no credential is requested and no password is ever stored. You can continue with signals-only access and connect later when the provider approves the integration.
                          </p>
                        </div>
                      ) : provider?.id === "tradovate" ? (
                        <div className="border border-white/10 bg-[#080B12] p-5">
                          <p className="text-[11px] leading-relaxed text-slate-300">
                            Tradovate connects through the official demo integration. Braxel never asks for a plaintext broker password on this page; credentials are handled server-side and encrypted. No live orders and no real funds.
                          </p>
                          <div className="mt-4 flex flex-wrap items-center gap-3">
                            <Link
                              to="/dashboard/integrations"
                              className="inline-flex h-11 items-center gap-2 border border-[#C5A059]/50 px-5 text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:bg-[#C5A059]/10"
                            >
                              Open Integrations
                              <ArrowRight size={14} aria-hidden="true" />
                            </Link>
                            <button
                              type="button"
                              onClick={handleConnect}
                              disabled={busy}
                              className="inline-flex h-11 items-center gap-2 bg-[#C5A059] px-6 text-[10px] font-black uppercase tracking-[0.18em] text-black hover:bg-[#D6B874] disabled:opacity-60"
                            >
                              {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <BadgeCheck size={14} aria-hidden="true" />}
                              I have connected — verify
                            </button>
                          </div>
                          <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
                            Verification reads the server-side integration only. It never invents a connection, balance or trade.
                          </p>
                        </div>
                      ) : (
                        <div className="border border-yellow-900/40 bg-yellow-950/10 p-5">
                          <p className="text-[11px] leading-relaxed text-slate-300">
                            No Lucid API integration is implemented in this release. Even if the relationship and API flags are approved, the server refuses the connection until the integration ships. Nothing will be connected and no credential is requested.
                          </p>
                          <button
                            type="button"
                            onClick={handleConnect}
                            disabled={busy}
                            className="mt-4 inline-flex h-11 items-center gap-2 border border-white/15 px-6 text-[10px] font-black uppercase tracking-[0.18em] text-white hover:bg-white/5 disabled:opacity-60"
                          >
                            {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <BadgeCheck size={14} aria-hidden="true" />}
                            Verify provider approval
                          </button>
                        </div>
                      )}

                      {onboarding.status === "demo_connected" || onboarding.status === "read_only_connected" ? (
                        <button
                          type="button"
                          onClick={handleDisconnect}
                          disabled={busy}
                          className="inline-flex h-10 items-center gap-2 border border-red-900/40 px-5 text-[10px] font-black uppercase tracking-[0.18em] text-red-300 hover:bg-red-950/30"
                        >
                          <Unplug size={14} aria-hidden="true" />
                          Disconnect and revoke
                        </button>
                      ) : null}

                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => go("consents")}
                          className="inline-flex h-11 items-center gap-2 bg-[#C5A059] px-6 text-[10px] font-black uppercase tracking-[0.18em] text-black hover:bg-[#D6B874]"
                        >
                          Continue with {onboarding.mode === "disabled" ? "signals-only" : onboarding.mode.replace("_", "-")} access
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => go("provider")}
                          className="inline-flex h-11 items-center gap-2 border border-white/15 px-5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-300 hover:bg-white/5"
                        >
                          <ArrowLeft size={14} aria-hidden="true" />
                          Change provider
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {step === "consents" && (
                <div data-step="consents" className="space-y-5">
                  <h2 className="text-[18px] font-bold uppercase tracking-tight">3. Review permissions and accept</h2>
                  <div className="border border-white/10 bg-[#080B12] p-5">
                    <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Permissions requested</p>
                    {availableFeatures.length === 0 ? (
                      <p className="mt-2 text-[12px] text-slate-300">No account permissions are requested. Signals-only access needs no account access.</p>
                    ) : (
                      <ul className="mt-2 space-y-1">
                        {availableFeatures.map((feature) => (
                          <li key={feature} className="flex items-center gap-2 text-[12px] text-slate-300">
                            <CheckCircle2 size={13} className="text-emerald-400" aria-hidden="true" />
                            {feature.replace(/_/g, " ")}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                      No order placement, no modification or cancellation, no withdrawals and no live execution is requested or granted.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {CONSENT_KEYS.map((key) => (
                      <label key={key} className="flex items-start gap-3 border border-white/10 bg-[#080B12] p-4 text-[12px] leading-relaxed text-slate-300">
                        <input
                          type="checkbox"
                          checked={consents[key]}
                          onChange={(event) => setConsents((current) => ({ ...current, [key]: event.target.checked }))}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#C5A059]"
                          data-consent={key}
                        />
                        <span>
                          {CONSENT_COPY[key].label}{" "}
                          <Link to={CONSENT_COPY[key].href} className="text-[#C5A059] hover:text-white">
                            Read it
                          </Link>
                        </span>
                      </label>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleAcceptConsents}
                      disabled={busy || !allConsents}
                      className="inline-flex h-11 items-center gap-2 bg-[#C5A059] px-6 text-[10px] font-black uppercase tracking-[0.18em] text-black hover:bg-[#D6B874] disabled:opacity-50"
                    >
                      {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <CheckCircle2 size={14} aria-hidden="true" />}
                      Accept and continue
                    </button>
                    <button
                      type="button"
                      onClick={() => go("connection")}
                      className="inline-flex h-11 items-center gap-2 border border-white/15 px-5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-300 hover:bg-white/5"
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      Back
                    </button>
                  </div>
                  {!allConsents && <p className="text-[10px] text-slate-500">All six confirmations are required.</p>}
                </div>
              )}

              {step === "subscription" && (
                <div data-step="subscription" className="space-y-5">
                  <h2 className="text-[18px] font-bold uppercase tracking-tight">4. Choose a Braxel subscription</h2>
                  <div className="border border-yellow-900/40 bg-yellow-950/10 p-5">
                    <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-yellow-500">
                      <AlertTriangle size={14} aria-hidden="true" />
                      What you are paying for
                    </p>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
                      A subscription pays only for Braxel software, platform access, signals, analytics, reports and — only when approved — authorized automation. It is not an investment, deposit, managed capital, capital allocation, profit-sharing contribution, fund contribution or customer balance.
                    </p>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
                      Your selected provider is <strong className="text-white">{STATE_LABEL[providerState]}</strong>. Features that are unavailable for your provider are disabled and shown honestly. You can cancel at any time or request a refund through support.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-4 text-[10px] font-bold uppercase tracking-widest">
                      <Link to="/terms" className="text-[#C5A059] hover:text-white">Cancellation and refunds</Link>
                      <Link to="/contact?topic=support" className="text-[#C5A059] hover:text-white">Contact support</Link>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {PLAN_IDS.map((planId) => {
                      const pricing = PLAN_PRICING[planId];
                      return (
                        <button
                          key={planId}
                          type="button"
                          onClick={() => handleSelectPlan(planId)}
                          aria-pressed={plan === planId}
                          data-plan={planId}
                          className={`border p-5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] ${
                            plan === planId ? "border-[#C5A059] bg-[#C5A059]/10" : "border-white/10 bg-[#080B12] hover:border-white/20"
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-3">
                            <span className="text-[13px] font-bold uppercase tracking-[0.1em] text-white">{pricing.name}</span>
                            <span className="text-[13px] font-bold text-[#C5A059]">{formatUsd(pricing.monthlyUsd)}/mo</span>
                          </div>
                          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{pricing.description}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Link
                      to={checkoutHref}
                      onClick={() => { if (selectedPlan) void selectPlan(selectedPlan); }}
                      className="inline-flex h-11 items-center gap-2 bg-[#C5A059] px-6 text-[10px] font-black uppercase tracking-[0.18em] text-black hover:bg-[#D6B874]"
                    >
                      {paymentsEnabled ? "Continue to payment" : "Request access"}
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => go("summary")}
                      className="inline-flex h-11 items-center gap-2 border border-white/15 px-5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-300 hover:bg-white/5"
                    >
                      Review summary
                    </button>
                    <button
                      type="button"
                      onClick={() => go("consents")}
                      className="inline-flex h-11 items-center gap-2 border border-white/15 px-5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-300 hover:bg-white/5"
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      Back
                    </button>
                  </div>
                  {!paymentsEnabled && (
                    <p className="text-[10px] leading-relaxed text-slate-500">
                      Paid checkout is disabled. Your request keeps the selected plan and opens an access request; no payment is taken.
                    </p>
                  )}
                </div>
              )}

              {step === "summary" && (
                <div data-step="summary" className="space-y-5">
                  <h2 className="text-[18px] font-bold uppercase tracking-tight">5. Review and enter the dashboard</h2>
                  <div className="grid grid-cols-1 gap-px border border-white/10 bg-white/10 md:grid-cols-2">
                    <div className="bg-[#080B12] p-5">
                      <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Provider</p>
                      <p className="mt-1 text-[13px] font-bold text-white">{provider?.name ?? "Not selected"}</p>
                    </div>
                    <div className="bg-[#080B12] p-5">
                      <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Connection status</p>
                      <p className="mt-1 text-[13px] font-bold text-white">{onboarding ? onboarding.status.replace(/_/g, " ") : "not connected"}</p>
                    </div>
                    <div className="bg-[#080B12] p-5">
                      <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Current mode</p>
                      <p className="mt-1 text-[13px] font-bold text-white">{onboarding ? onboarding.mode.replace(/_/g, "-") : "signals-only"}</p>
                    </div>
                    <div className="bg-[#080B12] p-5">
                      <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Subscription</p>
                      <p className="mt-1 text-[13px] font-bold text-white">{selectedPlan ? PLAN_PRICING[selectedPlan].name : "Not selected"}</p>
                      <p className="mt-1 text-[10px] text-slate-500">{paymentsEnabled ? "Payment status is shown in Activity." : "No payment taken — access request only."}</p>
                    </div>
                    <div className="bg-[#080B12] p-5">
                      <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Available features</p>
                      <p className="mt-1 text-[12px] text-slate-300">{availableFeatures.length ? availableFeatures.map((f) => f.replace(/_/g, " ")).join(", ") : "None until a provider is connected"}</p>
                    </div>
                    <div className="bg-[#080B12] p-5">
                      <p className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Disabled features</p>
                      <p className="mt-1 text-[12px] text-slate-400">Live execution, order placement, authorized automation, withdrawals</p>
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed text-slate-500">
                    No balance, return, profit, P&amp;L, trade or withdrawal is shown because Braxel does not custody funds and no provider connection is live. The dashboard shows only real, server-confirmed state.
                  </p>

                  <div className="flex flex-wrap gap-3">
                    <Link
                      to="/dashboard/provider"
                      className="inline-flex h-11 items-center gap-2 bg-[#C5A059] px-6 text-[10px] font-black uppercase tracking-[0.18em] text-black hover:bg-[#D6B874]"
                    >
                      Go to dashboard
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => go("subscription")}
                      className="inline-flex h-11 items-center gap-2 border border-white/15 px-5 text-[10px] font-black uppercase tracking-[0.18em] text-slate-300 hover:bg-white/5"
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      Back to plans
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-12 border border-white/10 bg-[#080B12] p-5">
            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-[#C5A059]">
              <XCircle size={13} aria-hidden="true" />
              Live execution is disabled
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Authorized automation and live execution remain server-side disabled by default. Braxel does not place, modify or cancel orders and does not hold customer funds.
            </p>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ProviderOnboarding;
