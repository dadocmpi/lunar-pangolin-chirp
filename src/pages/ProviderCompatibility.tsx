"use client";

import React from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  CircleSlash,
  Clock3,
  Eye,
  FlaskConical,
  Radio,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useDocumentMeta } from "@/hooks/useDocumentMeta";
import { PHASE1 } from "@/content/phase1";
import {
  PROVIDER_COMPATIBILITY_STATES,
  useProviderConfig,
  type ProviderCompatibilityState,
} from "@/lib/providers";

const STATE_STYLES: Record<ProviderCompatibilityState, { icon: React.ReactNode; tone: string; ring: string }> = {
  supported: { icon: <BadgeCheck size={14} aria-hidden="true" />, tone: "text-emerald-400", ring: "border-emerald-900/40 bg-emerald-950/10" },
  planned: { icon: <Clock3 size={14} aria-hidden="true" />, tone: "text-yellow-500", ring: "border-yellow-900/40 bg-yellow-950/10" },
  not_supported: { icon: <XCircle size={14} aria-hidden="true" />, tone: "text-red-400", ring: "border-red-900/40 bg-red-950/10" },
  integration_unavailable: { icon: <CircleSlash size={14} aria-hidden="true" />, tone: "text-slate-400", ring: "border-white/10 bg-white/[0.02]" },
  demo_only: { icon: <FlaskConical size={14} aria-hidden="true" />, tone: "text-sky-400", ring: "border-sky-900/40 bg-sky-950/10" },
  read_only: { icon: <Eye size={14} aria-hidden="true" />, tone: "text-indigo-300", ring: "border-indigo-900/40 bg-indigo-950/10" },
  signals_only: { icon: <Radio size={14} aria-hidden="true" />, tone: "text-[#C5A059]", ring: "border-[#C5A059]/30 bg-[#C5A059]/5" },
  live_execution_disabled: { icon: <ShieldAlert size={14} aria-hidden="true" />, tone: "text-red-400", ring: "border-red-900/40 bg-red-950/10" },
};

const ProviderCompatibility = () => {
  useDocumentMeta("providers");
  const { config, loading } = useProviderConfig();
  const copy = PHASE1.providers;
  const legend = copy.states;

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section className="relative border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)] pb-16 pt-[150px]">
        <div className="container mx-auto px-6 md:px-8">
          <span className="mb-4 block text-[10px] font-bold uppercase tracking-[0.5em] text-[#C5A059]">{copy.eyebrow}</span>
          <h1 className="font-serif text-[28px] font-bold uppercase leading-[1.1] tracking-[-0.03em] md:text-[46px]">
            {copy.title}
            <span className="mt-2 block text-slate-400">{copy.subtitle}</span>
          </h1>
          <p className="mt-4 max-w-2xl text-[13px] leading-relaxed text-slate-400">{copy.intro}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Link
              to="/register"
              className="inline-flex h-12 items-center gap-2 bg-[#C5A059] px-7 text-[10px] font-black uppercase tracking-[0.18em] text-black transition-colors hover:bg-[#D6B874]"
            >
              {copy.signupCta}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link
              to="/pricing"
              className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white"
            >
              {PHASE1.home.secondaryCta}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20">
        <div className="container mx-auto px-6 md:px-8">
          <div className="flex items-start gap-4 border border-[#C5A059]/25 bg-[#C5A059]/5 p-6">
            <AlertTriangle className="shrink-0 text-[#C5A059]" size={20} aria-hidden="true" />
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#C5A059]">Important notice</h2>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-300">{PHASE1.externalProviderNotice}</p>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="border border-white/5 bg-[#080B12] p-7">
              <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.3em] text-[#C5A059]">
                <XCircle size={15} aria-hidden="true" />
                What Braxel does not claim
              </h2>
              <p className="mt-3 text-[12px] leading-relaxed text-slate-300">{copy.notEveryBroker}</p>
              <p className="mt-3 text-[12px] leading-relaxed text-slate-300">{copy.noLucidClaim}</p>
              <p className="mt-3 text-[12px] leading-relaxed text-slate-400">{PHASE1.custodyStatement}</p>
            </div>
            <div className="border border-white/5 bg-[#080B12] p-7">
              <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.3em] text-[#C5A059]">
                <CheckCircle2 size={15} aria-hidden="true" />
                What you can do now
              </h2>
              <ul className="mt-3 space-y-2 text-[12px] leading-relaxed text-slate-300">
                <li>Create a Braxel account and complete provider onboarding.</li>
                <li>Use signals-only access while a provider connection is unavailable.</li>
                <li>Connect only through an official method when one is approved.</li>
                <li>Disconnect and revoke access at any time from the dashboard.</li>
              </ul>
              <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
                Live execution and authorized automation are disabled by default and rejected server-side.
              </p>
            </div>
          </div>

          <div className="mt-16">
            <h2 className="text-[20px] font-serif font-bold uppercase tracking-tight md:text-[26px]">Providers</h2>
            <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-slate-400">
              The list below is the complete supported-provider list. A provider that is not listed is not supported.
            </p>
            {loading ? (
              <p className="mt-6 text-[12px] text-slate-500">Loading provider status…</p>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-px border border-white/5 bg-white/5 md:grid-cols-2 lg:grid-cols-3">
                {config.providers.map((provider) => {
                  const style = STATE_STYLES[provider.state];
                  return (
                    <article key={provider.id} className="bg-[#080B12] p-6" data-provider={provider.id} data-provider-state={provider.state}>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-[14px] font-bold uppercase tracking-[0.12em] text-white">{provider.name}</h3>
                        <span className={`inline-flex items-center gap-1.5 border px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${style.tone} ${style.ring}`}>
                          {style.icon}
                          {legend.find((s) => s.id === provider.state)?.label ?? provider.state}
                        </span>
                      </div>
                      <p className="mt-3 text-[12px] leading-relaxed text-slate-400">{provider.explanation}</p>
                      <dl className="mt-4 space-y-2 text-[11px]">
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Connection</dt>
                          <dd className="text-slate-300">{provider.connection === "unavailable" ? "Unavailable" : provider.connection.replace("_", "-")}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Modes</dt>
                          <dd className="text-end text-slate-300">{provider.availableModes.join(", ").replace(/_/g, "-")}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Live execution</dt>
                          <dd className="text-red-400">Disabled</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Affiliate link</dt>
                          <dd className="text-slate-300">{provider.affiliateLinkApproved ? "Approved (shown only after sign-in)" : "Not published"}</dd>
                        </div>
                      </dl>
                      {provider.id !== "other" && (
                        <Link
                          to={`/onboarding?provider=${provider.id}`}
                          className="mt-5 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white"
                        >
                          {copy.selectCta}
                          <ArrowRight size={13} aria-hidden="true" />
                        </Link>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-16">
            <h2 className="text-[20px] font-serif font-bold uppercase tracking-tight md:text-[26px]">{copy.stateLegendTitle}</h2>
            <div className="mt-6 grid grid-cols-1 gap-px border border-white/5 bg-white/5 sm:grid-cols-2 lg:grid-cols-4">
              {legend.map((state) => {
                const style = STATE_STYLES[state.id as ProviderCompatibilityState];
                return (
                  <div key={state.id} className="bg-[#080B12] p-5" data-compat-state={state.id}>
                    <p className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] ${style.tone}`}>
                      {style.icon}
                      {state.label}
                    </p>
                    <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{state.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-16">
            <h2 className="text-[20px] font-serif font-bold uppercase tracking-tight md:text-[26px]">Modes in Phase 1</h2>
            <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-slate-400">
              Disabled, demo, read-only and signals-only are the only Phase 1 modes. Authorized automation and live execution remain disabled.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-px border border-white/5 bg-white/5 md:grid-cols-2 lg:grid-cols-3">
              {config.modes.map((mode) => (
                <div key={mode.id} className="bg-[#080B12] p-6" data-mode={mode.id}>
                  <h3 className="text-[12px] font-bold uppercase tracking-[0.18em] text-white">{mode.id.replace(/_/g, "-")}</h3>
                  <p className="mt-2 text-[12px] leading-relaxed text-slate-400">{mode.explanation}</p>
                  <p className={mode.available ? "mt-3 text-[10px] font-bold uppercase tracking-widest text-emerald-400" : "mt-3 text-[10px] font-bold uppercase tracking-widest text-red-400"}>
                    {mode.available ? "Available" : "Unavailable"}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center gap-5">
            <Link
              to="/onboarding"
              className="inline-flex h-12 items-center gap-2 bg-[#C5A059] px-7 text-[10px] font-black uppercase tracking-[0.18em] text-black transition-colors hover:bg-[#D6B874]"
            >
              {PHASE1.earlyAccess.cta}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/provider-disclosure" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">
              <BadgeCheck size={14} aria-hidden="true" />
              Provider disclosure
            </Link>
            <Link to="/risk-disclosure" className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">
              <ShieldAlert size={14} aria-hidden="true" />
              Risk disclosure
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ProviderCompatibility;
