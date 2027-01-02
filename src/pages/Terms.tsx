"use client";

import React from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useTranslation } from 'react-i18next';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { PHASE1 } from '@/content/phase1';

const Terms = () => {
  const { t } = useTranslation();
  useDocumentMeta('terms');

  const sections: Array<{ title: string; body: string }> = [
    { title: t('termsPage.descriptionTitle'), body: t('termsPage.descriptionText') },
    { title: t('termsPage.feesTitle'), body: t('termsPage.feesText') },
    { title: t('termsPage.eligibilityTitle'), body: t('termsPage.eligibilityText') },
    { title: t('termsPage.accountTerminationTitle'), body: t('termsPage.accountTerminationText') },
    { title: t('termsPage.limitationOfLiabilityTitle'), body: t('termsPage.limitationOfLiabilityText') },
    { title: t('termsPage.changesToTermsTitle'), body: t('termsPage.changesToTermsText') },
  ];

  return (
    <div className="min-h-screen bg-[#05070A] text-white">
      <Navbar />
      
      <section className="relative h-[40vh] flex items-center overflow-hidden border-b border-white/5">
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(135deg,#05070A_0%,#0a0e27_100%)]" />
        <div className="container mx-auto px-4 md:px-8">
          <div className="max-w-3xl">
            <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.4em] mb-4 block">{t('legal.badgeLegal')}</span>
            <h1 className="t-hero font-black tracking-tighter mb-6 uppercase">{t('legal.termsTitle')}</h1>
          </div>
        </div>
      </section>

      <div className="container mx-auto px-4 py-[var(--section-space)] md:px-8">
        <section className="border border-white/10 bg-[#080B12] p-12 md:p-16">
          <div className="t-body max-w-4xl mx-auto space-y-12 text-slate-400 leading-relaxed">
            {PHASE1.legal.termsAdditions.map((section) => (
              <div key={section.title}>
                <h2 className="t-section text-white font-bold uppercase tracking-[0.15em] mb-4 break-words">{section.title}</h2>
                <p>{section.body}</p>
              </div>
            ))}
            {sections.map((section, i) => (
              <div key={i}>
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

export default Terms;
