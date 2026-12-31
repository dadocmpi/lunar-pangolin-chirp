"use client";

import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { PHASE1 } from '@/content/phase1';
import { useTranslation } from 'react-i18next';

const Faq = () => {
  useDocumentMeta('faq');
  const { t } = useTranslation();
  const copy = PHASE1.faq;

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section dir="auto" className="relative pt-[150px] pb-16 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="container mx-auto px-6 md:px-8">
          <span className="t-label text-[#C5A059] font-bold uppercase tracking-[0.5em] mb-4 block">{copy.eyebrow}</span>
          <h1 className="t-hero font-serif font-bold leading-[1.1] uppercase tracking-[-0.03em]">{copy.title}</h1>
          <p className="t-body mt-4 max-w-2xl leading-relaxed text-slate-400">{PHASE1.primaryMessage}</p>
        </div>
      </section>

      <section dir="auto" className="py-[var(--section-space)]">
        <div className="container mx-auto max-w-4xl px-6 md:px-8">
          <Accordion type="single" collapsible className="space-y-3">
            {copy.items.map((item, index) => (
              <AccordionItem key={item.q} value={`faq-${index}`} className="border border-white/5 bg-[#080B12] px-6">
                <AccordionTrigger className="t-body py-6 text-start font-semibold text-white hover:text-[#C5A059]">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="t-body pb-6 leading-relaxed text-slate-400">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <div className="mt-12 flex items-start gap-4 border border-yellow-900/30 bg-yellow-950/10 p-6">
            <ShieldAlert className="shrink-0 text-yellow-600" size={20} aria-hidden="true" />
            <div>
              <p dir="auto" className="t-body leading-relaxed text-slate-300">{PHASE1.riskShort}</p>
              <p dir="auto" className="t-body mt-2 leading-relaxed text-slate-400">{PHASE1.phase1Statement}</p>
              <p dir="auto" className="t-body mt-2 leading-relaxed text-slate-400">{PHASE1.responsibility}</p>
            </div>
          </div>

          <div className="t-label mt-10 flex flex-wrap gap-4 font-bold uppercase tracking-[0.2em]">
            <Link to="/early-access" className="text-[#C5A059] hover:text-white">{t('nav.earlyAccess')}</Link>
            <Link to="/pricing" className="text-[#C5A059] hover:text-white">{t('nav.plans')}</Link>
            <Link to="/tradovate" className="text-[#C5A059] hover:text-white">{t('footer.tradovate')}</Link>
            <Link to="/risk-disclosure" className="text-[#C5A059] hover:text-white">{t('footer.riskDisclosure')}</Link>
            <Link to="/contact?topic=early-access" className="text-[#C5A059] hover:text-white">{t('nav.requestEarlyAccess')}</Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Faq;
