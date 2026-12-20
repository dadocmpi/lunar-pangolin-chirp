"use client";

import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { PHASE1 } from '@/content/phase1';

const EarlyAccess = () => {
  useDocumentMeta('earlyAccess');
  const copy = PHASE1.earlyAccess;

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section className="relative pt-[150px] pb-20 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="container mx-auto px-6 md:px-8">
          <div className="max-w-3xl">
            <span className="text-[#C5A059] text-[10px] font-bold uppercase tracking-[0.5em] mb-4 block">{copy.eyebrow}</span>
            <h1 className="font-serif text-[30px] md:text-[50px] font-bold leading-[1.05] mb-4 tracking-[-0.03em] uppercase">
              {copy.title}
              <span className="mt-2 block text-slate-400">{copy.subtitle}</span>
            </h1>
            <p className="max-w-2xl text-[14px] md:text-[16px] leading-relaxed text-slate-400">{copy.intro}</p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/contact?topic=early-access"
                className="inline-flex h-12 items-center gap-2 bg-[#C5A059] px-7 text-[10px] font-black uppercase tracking-[0.18em] text-black transition-colors hover:bg-[#D6B874]"
              >
                {copy.cta}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link
                to="/pricing"
                className="inline-flex h-12 items-center border border-white/15 px-7 text-[10px] font-black uppercase tracking-[0.18em] text-white transition-colors hover:bg-white/5"
              >
                {copy.plansCta}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-20">
        <div className="container mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 gap-px border border-white/5 bg-white/5 lg:grid-cols-2">
            <div className="bg-[#080B12] p-8 md:p-12">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#C5A059]">{copy.includedTitle}</h2>
              <ul className="mt-6 space-y-4">
                {copy.included.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-[13px] leading-relaxed text-slate-300">
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#C5A059]" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-[#080B12] p-8 md:p-12">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.3em] text-red-400">{copy.notIncludedTitle}</h2>
              <ul className="mt-6 space-y-4">
                {copy.notIncluded.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-[13px] leading-relaxed text-slate-300">
                    <XCircle size={16} className="mt-0.5 shrink-0 text-red-400" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 border border-[#C5A059]/25 bg-[#C5A059]/5 p-6 md:p-8">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#C5A059]">{copy.pricingTitle}</h2>
            <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-slate-300">{copy.pricingBody}</p>
            <Link to="/pricing" className="mt-5 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">
              {copy.plansCta}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 flex items-start gap-4 border border-yellow-900/30 bg-yellow-950/10 p-6">
            <ShieldAlert className="shrink-0 text-yellow-600" size={20} aria-hidden="true" />
            <div>
              <p className="text-[12px] leading-relaxed text-slate-300">{PHASE1.riskShort}</p>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-400">{PHASE1.phase1Statement}</p>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-400">{PHASE1.responsibility}</p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default EarlyAccess;
