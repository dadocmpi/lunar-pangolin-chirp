"use client";

import React, { useEffect } from 'react';
import { ArrowRight, CheckCircle2, ShieldAlert, Zap, Award, ShieldCheck, Crown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { cn } from '@/lib/utils';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { useTranslation } from 'react-i18next';
import { PaymentsDisabledNotice } from '@/components/PaymentsDisabledNotice';
import { PLAN_PRICING, PLAN_IDS, formatUsd, type PlanId } from '@/lib/plans';
import { isPaymentsEnabled } from '@/lib/paymentsFlag';
import { isPaidAccessEnabled, usePhase1Config } from '@/lib/phase1';
import { getPlanCopy } from '@/content/planCopy';
import { usePlanCta } from '@/lib/planCta';
import { trackEvent } from '@/lib/analytics';
import { PHASE1 } from '@/content/phase1';

const ICONS: Record<PlanId, React.ReactNode> = {
  starter: <Zap size={26} aria-hidden="true" />,
  professional: <Award size={26} aria-hidden="true" />,
  business: <ShieldCheck size={26} aria-hidden="true" />,
  enterprise: <Crown size={26} aria-hidden="true" />,
};

const Pricing = () => {
  useDocumentMeta('pricing');
  const { t, i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const planCopy = getPlanCopy(lang);
  const selectPlan = usePlanCta('pricing');
  const phase1 = usePhase1Config();
  const paidCheckoutEnabled = isPaymentsEnabled() && isPaidAccessEnabled(phase1.config);
  const copy = PHASE1.pricing;

  useEffect(() => {
    trackEvent('view_pricing', { route: '/pricing' });
  }, []);

  return (
    <div className="landing-home min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section className="relative pt-[140px] pb-16 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="container mx-auto px-6 md:px-8">
          <div className="max-w-3xl" dir="auto">
            <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.5em] mb-4 block">{copy.eyebrow}</span>
            <h1 className="t-hero font-serif font-bold leading-[1.1] mb-4 tracking-[-0.03em] uppercase text-white">
              {copy.title} <br />
              <span>{copy.subtitle}</span>
            </h1>
            <p dir="auto" className="t-body font-sans text-slate-400 max-w-2xl leading-relaxed">
              {copy.intro}
            </p>
            <p dir="auto" className="t-body mt-6 border border-[#C5A059]/30 bg-[#C5A059]/5 p-4 leading-relaxed text-[#E4C980]">
              {PHASE1.primaryMessage}
            </p>
          </div>
        </div>
      </section>

      <section className="py-[var(--section-space)]">
        <div className="container mx-auto px-6 md:px-8">
          {!paidCheckoutEnabled && <div className="mb-10 max-w-3xl"><PaymentsDisabledNotice compact /></div>}

          <div className="mb-10 max-w-3xl border border-white/10 bg-[#080B12] p-5" dir="auto">
            <p dir="auto" className="t-body leading-relaxed text-slate-300">{PHASE1.providers.notEveryBroker}</p>
            <p className="t-body mt-2 leading-relaxed text-slate-400">{t('pricing.providerNote')}</p>
            <Link to="/providers" className="t-label mt-3 inline-flex items-center gap-2 font-black uppercase tracking-[0.18em] text-[#C5A059] hover:text-white">
              {PHASE1.providers.cta}
              <ArrowRight size={13} aria-hidden="true" className="rtl:-scale-x-100" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-white/5 border border-white/5">
            {PLAN_IDS.map((id, index) => {
              const plan = PLAN_PRICING[id];
              const features = planCopy.features[id] ?? [];
              const popular = index === 1;
              return (
                <div key={id} className="p-8 md:p-10 bg-[#080B12] flex flex-col h-full relative">
                  {popular && <div className="absolute top-0 inset-x-0 h-[3px] bg-[#C5A059]" aria-hidden="true" />}
                  <div className="text-[#C5A059] mb-6">{ICONS[id]}</div>
                  <h3 className="t-card font-serif font-bold uppercase tracking-[0.2em] text-white">{planCopy.names[id] || plan.name}</h3>
                  <div className="mt-4">
                    <span className="t-card font-serif font-bold text-white">{formatUsd(plan.monthlyUsd)}</span>
                    <span className="t-body ms-2 lowercase text-slate-400">{t('pricing.perMonth')}</span>
                  </div>
                  <p className="t-body mt-1 uppercase tracking-widest text-slate-400">{t('pricing.subscriptionNote')}</p>
                  <p className="t-body mt-4 min-h-[48px] leading-relaxed text-slate-400">{planCopy.descriptions[id] || plan.description}</p>

                  <ul className="mb-6 mt-6 space-y-3">
                    {features.map((feature) => (
                      <li key={feature} className="t-body flex items-start gap-2 leading-relaxed text-slate-400">
                        <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#C5A059]" aria-hidden="true" />
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <Button
                    onClick={() => selectPlan(id)}
                    className={cn(
                      "t-label mt-auto w-full rounded-none h-12 font-black uppercase tracking-[0.18em] transition-all",
                      popular
                        ? "bg-[#C5A059] text-black hover:bg-[#D6B874]"
                        : "bg-white/5 text-white hover:bg-white/10 border border-white/10",
                    )}
                  >
                    {t('pricing.getStarted')}
                  </Button>
                </div>
              );
            })}
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-px bg-white/5 border border-white/5">
            {[
              [copy.billingLabel, copy.billingValue],
              [copy.availabilityLabel, copy.availabilityValue],
              [copy.cancellationLabel, copy.cancellationValue],
              [copy.refundsLabel, copy.refundsValue],
              [copy.renewalLabel, copy.renewalValue],
              [copy.eligibilityLabel, copy.eligibilityValue],
              [copy.jurisdictionLabel, copy.jurisdictionValue],
              [copy.riskLabel, copy.riskValue],
            ].map(([label, value]) => (
              <div key={label} className="bg-[#080B12] p-6">
                <h3 className="t-card font-bold uppercase tracking-[0.25em] text-[#C5A059]">{label}</h3>
                <p dir="auto" className="t-body mt-2 leading-relaxed text-slate-400">{value}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 flex items-start gap-4 border border-yellow-900/30 bg-yellow-950/10 p-6">
            <ShieldAlert className="shrink-0 text-yellow-600" size={20} aria-hidden="true" />
            <div>
              <h3 className="t-card font-bold uppercase tracking-[0.3em] text-yellow-600">{t('footer.riskDisclosure')}</h3>
              <p dir="auto" className="t-body mt-2 leading-relaxed text-slate-400">{PHASE1.riskShort}</p>
              <p dir="auto" className="t-body mt-2 leading-relaxed text-slate-400">{PHASE1.phase1Statement}</p>
              <p dir="auto" className="t-body mt-2 leading-relaxed text-slate-400">{PHASE1.responsibility}</p>
            </div>
          </div>

          <div className="t-label mt-10 flex flex-wrap gap-4 font-bold uppercase tracking-[0.2em]">
            <Link to="/early-access" className="text-[#C5A059] hover:text-white transition-colors">{t('nav.earlyAccess')}</Link>
            <Link to="/faq" className="text-[#C5A059] hover:text-white transition-colors">{t('footer.faq')}</Link>
            <Link to="/risk-disclosure" className="text-[#C5A059] hover:text-white transition-colors">{t('footer.riskDisclosure')}</Link>
            <Link to="/tradovate" className="text-[#C5A059] hover:text-white transition-colors">{t('footer.tradovate')}</Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Pricing;
