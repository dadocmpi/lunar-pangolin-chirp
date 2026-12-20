import React from 'react';
import { ArrowRight, CheckCircle2, Info, ShieldAlert, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SupportChatbot from '@/components/SupportChatbot';
import SupportChatbotBoundary from '@/components/SupportChatbotBoundary';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { PHASE1 } from '@/content/phase1';

const Index = () => {
  useDocumentMeta('home');
  const home = PHASE1.home;

  return (
    <div className="min-h-screen bg-black font-sans text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />
      <SupportChatbotBoundary>
        <SupportChatbot />
      </SupportChatbotBoundary>

      <section className="relative mt-[100px] min-h-[78vh] flex items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(197,160,89,0.04)_0%,transparent_70%)] pointer-events-none" />

        <div className="relative z-[2] max-w-[1000px] px-6 md:px-8 py-20 text-center animate-fadeInUp">
          <span className="mb-5 block text-[10px] font-bold uppercase tracking-[0.5em] text-[#C5A059]">
            {home.eyebrow}
          </span>
          <h1 className="font-serif text-[32px] md:text-[54px] font-bold leading-[1.08] mb-6 tracking-[-0.03em] text-white uppercase">
            {home.heroTitle}
          </h1>
          <p className="mx-auto mb-5 max-w-[760px] font-sans text-[15px] md:text-[19px] leading-[1.6] text-slate-300">
            {PHASE1.primaryMessage}
          </p>
          <p className="mx-auto mb-10 max-w-[680px] font-sans text-[13px] md:text-[14px] leading-[1.7] text-slate-500">
            {home.heroSubtitle}
          </p>

          <div className="flex flex-wrap justify-center gap-4">
            <Link
              to="/contact?topic=early-access"
              className="inline-flex h-14 items-center gap-2 bg-[#C5A059] px-9 text-[10px] font-black uppercase tracking-[0.22em] text-black transition-all hover:bg-white"
            >
              {home.primaryCta}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link
              to="/pricing"
              className="inline-flex h-14 items-center border border-white/15 px-9 text-[10px] font-black uppercase tracking-[0.22em] text-white transition-all hover:bg-white/5"
            >
              {home.secondaryCta}
            </Link>
            <Link
              to="/providers"
              className="inline-flex h-14 items-center border border-[#C5A059]/40 px-9 text-[10px] font-black uppercase tracking-[0.22em] text-[#C5A059] transition-all hover:bg-[#C5A059]/10"
            >
              {PHASE1.providers.cta}
            </Link>
          </div>

          <p className="mx-auto mt-8 max-w-[720px] text-[11px] leading-relaxed text-slate-500">
            {PHASE1.riskShort}
          </p>
        </div>
      </section>

      <section className="border-y border-white/5 bg-black px-6 py-20 md:px-8">
        <div className="mx-auto max-w-[1100px]">
          <div className="mb-10 flex items-start gap-4">
            <Info className="mt-1 shrink-0 text-[#C5A059]" size={22} aria-hidden="true" />
            <div>
              <h2 className="text-[20px] md:text-[26px] font-serif font-bold uppercase tracking-tight">{home.providesTitle}</h2>
              <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-slate-400">{PHASE1.phase1Statement}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-px border border-white/5 bg-white/5 md:grid-cols-3">
            {home.provides.map((item) => (
              <div key={item} className="flex items-start gap-3 bg-[#080B12] p-6">
                <CheckCircle2 className="mt-0.5 shrink-0 text-[#C5A059]" size={16} aria-hidden="true" />
                <p className="text-[12px] leading-relaxed text-slate-300">{item}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-16 md:px-8">
        <div className="mx-auto max-w-[1100px] border border-[#C5A059]/25 bg-[#C5A059]/5 p-8 md:p-10">
          <span className="block text-[10px] font-bold uppercase tracking-[0.4em] text-[#C5A059]">
            {PHASE1.provider.eyebrow}
          </span>
          <h2 className="mt-3 text-[20px] md:text-[26px] font-serif font-bold uppercase tracking-tight">
            {PHASE1.provider.title}
          </h2>
          <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-slate-300">{PHASE1.providerMessage}</p>
          <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-slate-400">{PHASE1.custodyStatement}</p>
          <p className="mt-2 max-w-3xl text-[12px] leading-relaxed text-slate-500">{PHASE1.availabilityNotice}</p>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <Link
              to="/providers"
              className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white"
            >
              {PHASE1.providers.cta}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              to="/provider-disclosure"
              className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white"
            >
              {PHASE1.provider.title}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="px-6 py-20 md:px-8">
        <div className="mx-auto grid max-w-[1100px] grid-cols-1 gap-px border border-white/5 bg-white/5 lg:grid-cols-2">
          <div className="bg-[#080B12] p-8 md:p-10">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.3em] text-[#C5A059]">{home.receiveTitle}</h2>
            <ul className="mt-5 space-y-3">
              {home.receive.map((item) => (
                <li key={item} className="flex items-start gap-2 text-[12px] leading-relaxed text-slate-300">
                  <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#C5A059]" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-[#080B12] p-8 md:p-10">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.3em] text-red-400">{home.notReceiveTitle}</h2>
            <ul className="mt-5 space-y-3">
              {home.notReceive.map((item) => (
                <li key={item} className="flex items-start gap-2 text-[12px] leading-relaxed text-slate-300">
                  <XCircle size={14} className="mt-0.5 shrink-0 text-red-400" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="border-y border-white/5 bg-[#05070A] px-6 py-20 md:px-8">
        <div className="mx-auto max-w-[1100px]">
          <h2 className="text-[20px] md:text-[26px] font-serif font-bold uppercase tracking-tight">{home.factsTitle}</h2>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {home.facts.map((fact) => (
              <div key={fact.q} className="border border-white/5 bg-[#080B12] p-6">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C5A059]">{fact.q}</h3>
                <p className="mt-2 text-[12px] leading-relaxed text-slate-400">{fact.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-20 md:px-8">
        <div className="mx-auto max-w-[1000px] text-center">
          <ShieldAlert className="mx-auto mb-5 text-[#C5A059]" size={30} aria-hidden="true" />
          <h2 className="font-serif text-[26px] md:text-[38px] font-bold leading-[1.1] uppercase tracking-[-0.03em]">
            {home.primaryCta}
          </h2>
          <p className="mx-auto mt-5 max-w-[720px] text-[13px] leading-relaxed text-slate-400">
            {PHASE1.phase1Statement} {PHASE1.responsibility}
          </p>
          <div className="mx-auto mt-6 max-w-[820px] space-y-2 text-start">
            {PHASE1.riskDisclosures.map((line) => (
              <p key={line} className="text-[11px] leading-relaxed text-slate-500">{line}</p>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              to="/contact?topic=early-access"
              className="inline-flex h-14 items-center gap-2 bg-[#C5A059] px-9 text-[10px] font-black uppercase tracking-[0.22em] text-black transition-all hover:bg-white"
            >
              {home.primaryCta}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link
              to="/faq"
              className="inline-flex h-14 items-center border border-white/15 px-9 text-[10px] font-black uppercase tracking-[0.22em] text-white transition-all hover:bg-white/5"
            >
              Read the FAQ
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Index;
