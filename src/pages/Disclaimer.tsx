"use client";

import React from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useTranslation } from 'react-i18next';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import LegalOwnerPlaceholders from '@/components/LegalOwnerPlaceholders';
import { PHASE1 } from '@/content/phase1';

const Disclaimer = () => {
  const { t } = useTranslation();
  useDocumentMeta('riskDisclosure');

  const sections: Array<{ title: string; body: string }> = [
    { title: t('disclaimerPage.importantRiskTitle'), body: t('disclaimerPage.importantRiskText') },
    { title: t('disclaimerPage.noAdviceTitle'), body: t('disclaimerPage.noAdviceText') },
    { title: t('disclaimerPage.limitationTitle'), body: t('disclaimerPage.limitationText') },
    { title: t('disclaimerPage.capitalAtRiskTitle'), body: t('disclaimerPage.capitalAtRiskText') },
    { title: t('disclaimerPage.noGuaranteedReturnsTitle'), body: t('disclaimerPage.noGuaranteedReturnsText') },
    { title: t('disclaimerPage.pastPerformanceTitle'), body: t('disclaimerPage.pastPerformanceText') },
    { title: t('disclaimerPage.notLicensedTitle'), body: t('disclaimerPage.notLicensedText') },
    { title: t('disclaimerPage.noCapitalProtectionTitle'), body: t('disclaimerPage.noCapitalProtectionText') },
    { title: t('disclaimerPage.algorithmicRisksTitle'), body: t('disclaimerPage.algorithmicRisksText') },
    { title: t('disclaimerPage.jurisdictionRestrictionsTitle'), body: t('disclaimerPage.jurisdictionRestrictionsText') },
  ];
  
  return (
    <div className="min-h-screen bg-[#05070A] text-white">
      <Navbar />
      
      <section dir="auto" className="relative h-[40vh] flex items-center overflow-hidden border-b border-white/5">
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(135deg,#05070A_0%,#0a0e27_100%)]" />
        <div className="container mx-auto px-4 md:px-8">
          <div className="max-w-3xl">
            <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.4em] mb-4 block">{t('disclaimerPage.risk')}</span>
            <h1 className="t-hero font-black tracking-tighter mb-6 uppercase">{t('disclaimerPage.title')}</h1>
          </div>
        </div>
      </section>

      <div className="container mx-auto px-4 md:px-8 py-20" dir="auto">
        <section className="border border-white/10 bg-[#080B12] p-12 md:p-16">
          <div className="t-body max-w-4xl mx-auto space-y-12 text-slate-400 leading-relaxed">
            <div className="t-label p-4 border border-yellow-700/40 bg-yellow-950/20 text-yellow-300 font-bold uppercase tracking-widest">
              {t('legalDraftBanner')}
            </div>
            {PHASE1.legal.riskAdditions.map((section) => (
              <div key={section.title}>
                <h2 className="t-section text-white font-bold uppercase tracking-[0.15em] mb-4 break-words">{section.title}</h2>
                <p>{section.body}</p>
              </div>
            ))}
            <div className="p-6 border border-yellow-700/40 bg-yellow-950/10">
              <h2 className="t-section text-white font-bold uppercase tracking-[0.15em] mb-4 break-words">Required risk disclosures</h2>
              <ul className="space-y-3">
                {PHASE1.riskDisclosures.map((line) => (
                  <li key={line} className="text-slate-300">{line}</li>
                ))}
              </ul>
            </div>
            <LegalOwnerPlaceholders />
            {sections.map((section, i) => (
              <div key={i} className={i === 0 ? "p-8 border-l-2 border-[#C5A059] bg-white/5" : undefined}>
                <h2 className="t-section text-white font-bold uppercase tracking-[0.15em] mb-4 break-words">{section.title}</h2>
                <p>{section.body}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
};

export default Disclaimer;
