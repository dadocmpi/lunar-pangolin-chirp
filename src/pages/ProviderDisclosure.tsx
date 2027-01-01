"use client";

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Building2, CheckCircle2, Lock, ShieldAlert, XCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { PHASE1 } from '@/content/phase1';
import { usePhase1Config } from '@/lib/phase1';

const ProviderDisclosure = () => {
  useDocumentMeta('providerDisclosure');
  const { config } = usePhase1Config();
  const copy = PHASE1.provider;
  const modes = PHASE1.tradingModes;
  const relationshipConfirmed = config.lucid.relationshipConfirmed;

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section dir="auto" className="relative pt-[150px] pb-16 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="container mx-auto px-6 md:px-8">
          <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.5em] mb-4 block">{copy.eyebrow}</span>
          <h1 className="t-hero font-serif font-bold leading-[1.1] uppercase tracking-[-0.03em]">
            {copy.title}
            <span className="mt-2 block text-slate-400">{copy.subtitle}</span>
          </h1>
          <p className="t-body mt-4 max-w-2xl leading-relaxed text-slate-400">{copy.intro}</p>
          <p className="t-body mt-3 max-w-2xl leading-relaxed text-slate-400">{PHASE1.custodyStatement}</p>
        </div>
      </section>

      <section dir="auto" className="py-[var(--section-space)]">
        <div className="container mx-auto px-6 md:px-8">
          <div
            className="flex items-start gap-4 border border-[#C5A059]/25 bg-[#C5A059]/5 p-6"
            data-provider-relationship={relationshipConfirmed ? 'confirmed' : 'unconfirmed'}
          >
            {relationshipConfirmed
              ? <BadgeCheck className="shrink-0 text-[#C5A059]" size={20} aria-hidden="true" />
              : <ShieldAlert className="shrink-0 text-yellow-600" size={20} aria-hidden="true" />}
            <div>
              <h2 className="t-section font-bold uppercase tracking-[0.3em] text-[#C5A059]">{copy.relationshipStatusTitle}</h2>
              <p className="t-body mt-2 leading-relaxed text-slate-300">
                {relationshipConfirmed ? copy.relationshipStatusConfirmed : copy.relationshipStatusUnconfirmed}
              </p>
              <p className="t-body mt-2 leading-relaxed text-slate-400">{copy.noPartnershipClaim}</p>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="border border-white/5 bg-[#080B12] p-7">
              <h2 className="t-section flex items-center gap-2 font-bold uppercase tracking-[0.3em] text-[#C5A059]">
                <Building2 size={15} aria-hidden="true" />
                {copy.separationTitle}
              </h2>
              <ul className="mt-4 space-y-3">
                {copy.separation.map((item) => (
                  <li key={item} className="t-body flex items-start gap-2 leading-relaxed text-slate-300">
                    <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#C5A059]" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="border border-white/5 bg-[#080B12] p-7">
              <h2 className="t-section flex items-center gap-2 font-bold uppercase tracking-[0.3em] text-[#C5A059]">
                <Lock size={15} aria-hidden="true" />
                {copy.rulesTitle}
              </h2>
              <ul className="mt-4 space-y-3">
                {copy.rules.map((item) => (
                  <li key={item} className="t-body flex items-start gap-2 leading-relaxed text-slate-300">
                    <XCircle size={14} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-16">
            <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.4em] mb-3 block">{modes.eyebrow}</span>
            <h2 className="t-section font-serif font-bold uppercase tracking-tight">{modes.title}</h2>
            <p className="t-body mt-3 max-w-3xl leading-relaxed text-slate-400">{modes.intro}</p>
            <div className="mt-6 grid grid-cols-1 gap-px border border-white/5 bg-white/5 md:grid-cols-2 lg:grid-cols-3">
              {modes.modes.map((mode) => {
                const available = mode.availability === 'Available';
                return (
                  <div key={mode.id} className="bg-[#080B12] p-6" data-trading-mode={mode.id}>
                    <h3 className="t-card font-bold uppercase tracking-[0.18em] text-white">{mode.name}</h3>
                    <p className="t-body mt-2 leading-relaxed text-slate-400">{mode.description}</p>
                    <p className={available ? "t-label mt-3 font-bold uppercase tracking-widest text-emerald-400" : "t-label mt-3 font-bold uppercase tracking-widest text-yellow-600"}>
                      {mode.availability}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-16 border border-white/5 bg-[#080B12] p-7">
            <h2 className="t-section font-bold uppercase tracking-[0.3em] text-[#C5A059]">{PHASE1.authorization.title}</h2>
            <p className="t-body mt-3 max-w-3xl leading-relaxed text-slate-400">{PHASE1.authorization.intro}</p>
            <ul className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              {PHASE1.authorization.items.map((item) => (
                <li key={item} className="t-body flex items-start gap-2 leading-relaxed text-slate-300">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#C5A059]" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-10 flex items-start gap-4 border border-yellow-900/30 bg-yellow-950/10 p-6">
            <ShieldAlert className="shrink-0 text-yellow-600" size={20} aria-hidden="true" />
            <div>
              <h2 className="t-section font-bold uppercase tracking-[0.3em] text-yellow-600">Risk disclosure</h2>
              {PHASE1.riskDisclosures.map((line) => (
                <p key={line} className="t-body mt-2 leading-relaxed text-slate-400">{line}</p>
              ))}
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-5">
            <Link
              to="/contact?topic=early-access"
              className="t-label inline-flex h-12 items-center gap-2 bg-[#C5A059] px-7 font-black uppercase tracking-[0.18em] text-black transition-colors hover:bg-[#D6B874]"
            >
              {copy.cta}
              <ArrowRight className="rtl:-scale-x-100" size={15} aria-hidden="true" />
            </Link>
            <Link to="/tradovate" className="t-label inline-flex items-center gap-2 font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">
              <CheckCircle2 size={14} aria-hidden="true" />
              Provider integration
            </Link>
            <Link to="/risk-disclosure" className="t-label inline-flex items-center gap-2 font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">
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

export default ProviderDisclosure;
