"use client";

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, ShieldAlert, Unplug } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { PHASE1 } from '@/content/phase1';

const TradovateIntegration = () => {
  useDocumentMeta('tradovate');
  const copy = PHASE1.tradovate;

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section className="relative pt-[150px] pb-16 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="container mx-auto px-6 md:px-8">
          <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.5em] mb-4 block">{copy.eyebrow}</span>
          <h1 className="t-hero font-serif font-bold leading-[1.1] uppercase tracking-[-0.03em]">
            {copy.title}
            <span className="mt-2 block text-slate-400">{copy.subtitle}</span>
          </h1>
          <p className="t-body mt-4 max-w-2xl leading-relaxed text-slate-400">{copy.intro}</p>
        </div>
      </section>

      <section className="py-[var(--section-space)]">
        <div className="container mx-auto px-6 md:px-8">
          <h2 className="t-section font-bold uppercase tracking-[0.3em] text-[#C5A059]">{copy.modesTitle}</h2>
          <div className="mt-5 grid grid-cols-1 gap-px border border-white/5 bg-white/5 sm:grid-cols-2 lg:grid-cols-4">
            {copy.modes.map((mode) => (
              <div key={mode.name} className="bg-[#080B12] p-7">
                <h3 className="t-card font-bold uppercase tracking-[0.2em] text-white">{mode.name}</h3>
                <p className="t-body mt-3 leading-relaxed text-slate-400">{mode.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-2">
            <div className="border border-white/5 bg-[#080B12] p-7">
              <h2 className="t-section font-bold uppercase tracking-[0.3em] text-[#C5A059]">{copy.statesTitle}</h2>
              <ul className="mt-4 space-y-3">
                {copy.states.map((state) => (
                  <li key={state} className="t-body flex items-start gap-2 text-slate-300">
                    <Unplug size={14} className="mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />
                    {state}
                  </li>
                ))}
              </ul>
            </div>
            <div className="border border-white/5 bg-[#080B12] p-7">
              <h2 className="t-section font-bold uppercase tracking-[0.3em] text-[#C5A059]">{copy.securityTitle}</h2>
              <ul className="mt-4 space-y-3">
                {copy.security.map((item) => (
                  <li key={item} className="t-body flex items-start gap-2 leading-relaxed text-slate-300">
                    <Lock size={14} className="mt-0.5 shrink-0 text-[#C5A059]" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-10 flex items-start gap-4 border border-yellow-900/30 bg-yellow-950/10 p-6">
            <ShieldAlert className="shrink-0 text-yellow-600" size={20} aria-hidden="true" />
            <div>
              <p className="t-body leading-relaxed text-slate-300">{copy.notice}</p>
              <p className="t-body mt-2 leading-relaxed text-slate-400">{PHASE1.brokerNotice}</p>
              <p className="t-body mt-2 leading-relaxed text-slate-400">{PHASE1.phase1Statement}</p>
              <p className="t-body mt-2 leading-relaxed text-slate-400">{PHASE1.custodyStatement}</p>
            </div>
          </div>

          <div className="mt-8 border border-[#C5A059]/25 bg-[#C5A059]/5 p-6">
            <h2 className="t-section font-bold uppercase tracking-[0.3em] text-[#C5A059]">{PHASE1.provider.title}</h2>
            <p className="t-body mt-3 max-w-3xl leading-relaxed text-slate-300">{PHASE1.provider.intro}</p>
            <ul className="mt-4 space-y-2">
              {PHASE1.provider.separation.map((item) => (
                <li key={item} className="t-body leading-relaxed text-slate-400">— {item}</li>
              ))}
            </ul>
            <Link to="/provider-disclosure" className="t-label mt-4 inline-flex items-center gap-2 font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">
              Provider disclosure
              <ArrowRight className="rtl:-scale-x-100" size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 flex items-start gap-4 border border-yellow-900/30 bg-yellow-950/10 p-6">
            <ShieldAlert className="shrink-0 text-yellow-600" size={20} aria-hidden="true" />
            <div>
              {PHASE1.riskDisclosures.map((line) => (
                <p key={line} className="t-body mt-1 leading-relaxed text-slate-400">{line}</p>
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
            <Link to="/faq" className="t-label inline-flex items-center gap-2 font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">
              <CheckCircle2 size={14} aria-hidden="true" />
              Read the FAQ
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default TradovateIntegration;
