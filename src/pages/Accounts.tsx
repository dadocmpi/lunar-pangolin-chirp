"use client";

import React from 'react';
import { ArrowUpRight, ShoppingCart, ShieldAlert, BadgeCheck, Wrench, CreditCard, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { useActivationConfig } from '@/lib/activationConfig';
import { formatUsd } from '@/lib/plans';

/**
 * /accounts — "Buy your account".
 *
 * The customer buys an evaluation/funded account directly from the prop firm
 * through OUR affiliate link, then requests activation in the panel. Braxel
 * does not operate the account and receives an affiliate commission.
 *
 * The firms, their affiliate links and the signals plan price come from the
 * public `activation-config` Edge Function (server-side secrets), never from
 * hard-coded values. A firm with no configured affiliate link does not appear.
 */
const Accounts = () => {
  const { t } = useTranslation();
  useDocumentMeta('accounts');
  const { config, loading } = useActivationConfig();

  const steps = [
    { icon: <ShoppingCart size={24} />, title: t('accounts.step1Title'), body: t('accounts.step1Body') },
    { icon: <BadgeCheck size={24} />, title: t('accounts.step2Title'), body: t('accounts.step2Body') },
    { icon: <Wrench size={24} />, title: t('accounts.step3Title'), body: t('accounts.step3Body') },
  ];

  const planPrice = config.plan.priceCents > 0 ? formatUsd(config.plan.priceCents / 100) : null;

  // ACTIVATION_FLOW_ENABLED=false: the whole flow is off server-side, so the
  // page never offers a firm or a plan the server would refuse.
  if (!loading && !config.enabled) {
    return (
      <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
        <Navbar />
        <section dir="auto" className="relative pt-[160px] pb-20 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
          <div className="container mx-auto px-6 md:px-8">
            <div className="max-w-3xl">
              <div className="mb-6 flex h-16 w-16 items-center justify-center border border-[#C5A059]/25 bg-[#C5A059]/5">
                <Lock size={28} strokeWidth={1.25} className="text-[#C5A059]" aria-hidden="true" />
              </div>
              <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.5em] mb-4 block">{t('accounts.badge')}</span>
              <h1 className="t-hero font-serif font-bold leading-[1.1] mb-6 tracking-[-0.03em] uppercase">{t('accounts.disabledTitle')}</h1>
              <p className="t-body font-sans text-slate-400 max-w-2xl leading-relaxed">{t('accounts.disabledBody')}</p>
            </div>
          </div>
        </section>
        <div className="container mx-auto px-6 md:px-8 py-16 max-w-3xl space-y-6" dir="auto">
          <p className="t-body text-slate-400 leading-relaxed">{t('accounts.disabledProvider')}</p>
          <div className="flex items-start gap-4 border border-[#C5A059]/25 bg-[#C5A059]/5 p-5">
            <ShieldAlert className="shrink-0 mt-0.5 text-[#C5A059]" size={20} aria-hidden="true" />
            <p className="t-body text-slate-300 leading-relaxed">{t('accounts.affiliateNotice')}</p>
          </div>
          <Link to="/contact?topic=access">
            <Button className="t-label bg-[#C5A059] hover:bg-[#D6B874] text-black rounded-none px-10 h-14 font-black uppercase tracking-[0.2em]">
              {t('accounts.disabledCta')}
            </Button>
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section dir="auto" className="relative pt-[160px] pb-16 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="container mx-auto px-6 md:px-8">
          <div className="max-w-3xl">
            <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.5em] mb-4 block">{t('accounts.badge')}</span>
            <h1 className="t-hero font-serif font-bold leading-[1.1] mb-6 tracking-[-0.03em] uppercase">
              {t('accounts.title')}
            </h1>
            <p className="t-body font-sans text-slate-400 max-w-xl leading-relaxed">
              {t('accounts.subtitle')}
            </p>
          </div>
        </div>
      </section>

      <div className="container mx-auto px-6 md:px-8 py-20 space-y-16" dir="auto">
        {/* Affiliate disclosure — always visible. */}
        <div className="p-6 border border-[#C5A059]/30 bg-[#C5A059]/5 flex items-start gap-4">
          <ShieldAlert className="text-[#C5A059] shrink-0 mt-0.5" size={20} aria-hidden="true" />
          <p className="t-body text-slate-300 leading-relaxed">{t('accounts.affiliateNotice')}</p>
        </div>

        {/* Firm cards */}
        <section>
          <h2 className="t-section font-bold uppercase tracking-[0.3em] text-white mb-8">{t('accounts.firmsTitle')}</h2>

          {loading ? (
            <div className="p-16 border border-dashed border-white/10 bg-[#080B12] text-center">
              <p className="t-label text-slate-400 font-bold uppercase tracking-widest">{t('accounts.loading')}</p>
            </div>
          ) : config.firms.length === 0 ? (
            <div className="p-16 border border-dashed border-white/10 bg-[#080B12] text-center">
              <p className="t-label text-slate-400 font-bold uppercase tracking-widest">{t('accounts.noFirms')}</p>
              <p className="t-body text-slate-400 mt-3">{t('accounts.noFirmsHint')}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-white/5 border border-white/5">
              {config.firms.map((firm) => (
                <div key={firm.id} className="p-10 bg-[#080B12] flex flex-col items-start">
                  <div className="w-12 h-12 bg-[#C5A059]/10 border border-[#C5A059]/30 flex items-center justify-center mb-6">
                    <CreditCard size={22} className="text-[#C5A059]" />
                  </div>
                  <h3 className="t-card font-black uppercase tracking-tight text-white mb-3">{firm.name}</h3>
                  <p className="t-body text-slate-400 leading-relaxed mb-8">{t('accounts.firmBody')}</p>
                  {/* rel="sponsored noopener noreferrer" — affiliate link, new tab. */}
                  <a
                    href={firm.url}
                    target="_blank"
                    rel="sponsored noopener noreferrer"
                    className="mt-auto"
                  >
                    <Button className="t-label bg-[#C5A059] hover:bg-[#D6B874] text-black rounded-none h-14 px-8 font-black uppercase tracking-[0.2em]">
                      {t('accounts.buyCta', { firm: firm.name })}
                      <ArrowUpRight size={16} className="ms-2" />
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Signals plan */}
        {config.enabled && (
          <section className="p-10 border border-white/10 bg-[#080B12]">
            <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.4em] mb-3 block">{t('accounts.planEyebrow')}</span>
            <h2 className="t-section font-black uppercase tracking-tighter mb-4">
              {config.plan.name}
              {planPrice && <span className="text-[#C5A059] ms-4">{planPrice}<span className="t-small text-slate-400">{t('accounts.perMonth')}</span></span>}
            </h2>
            <p className="t-body text-slate-400 leading-relaxed max-w-2xl">{t('accounts.planBody')}</p>
          </section>
        )}

        {/* How it works — 3 steps */}
        <section>
          <h2 className="t-section font-bold uppercase tracking-[0.3em] text-white mb-8">{t('accounts.stepsTitle')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-white/5 border border-white/5">
            {steps.map((step, i) => (
              <div key={i} className="p-10 bg-[#080B12] relative">
                <span className="t-hero absolute top-8 end-8 font-serif font-black text-white/[0.04]">0{i + 1}</span>
                <div className="text-[#C5A059] mb-6">{step.icon}</div>
                <h3 className="t-card font-bold uppercase tracking-[3px] mb-4 text-white">{step.title}</h3>
                <p className="t-body text-slate-400 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA to the panel */}
        <section className="p-12 border border-white/5 bg-[#080B12] text-center">
          <h2 className="t-section font-serif font-bold uppercase tracking-tighter mb-6">{t('accounts.ctaTitle')}</h2>
          <p className="t-body text-slate-400 leading-relaxed max-w-xl mx-auto mb-10">{t('accounts.ctaBody')}</p>
          <Link to="/dashboard">
            <Button className="t-small bg-[#C5A059] hover:bg-[#D6B874] text-black rounded-none px-12 h-16 font-black uppercase tracking-[2px]">
              {t('accounts.ctaButton')}
            </Button>
          </Link>
        </section>

        {/* Risk warning (draft — legal review) */}
        <section className="p-8 border border-yellow-900/30 bg-yellow-950/10">
          <div className="t-label mb-4 p-3 border border-yellow-700/40 bg-yellow-950/20 text-yellow-300 font-bold uppercase tracking-widest">
            {t('legalDraftBanner')}
          </div>
          <h3 className="t-card text-white font-bold uppercase tracking-[0.3em] mb-3">{t('accounts.riskTitle')}</h3>
          <p className="t-body text-slate-400 leading-relaxed">{t('accounts.riskBody')}</p>
        </section>
      </div>

      <Footer />
    </div>
  );
};

export default Accounts;
