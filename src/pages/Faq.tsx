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

const Faq = () => {
  useDocumentMeta('faq');
  const copy = PHASE1.faq;

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />

      <section className="relative pt-[150px] pb-16 border-b border-white/5 bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="container mx-auto px-6 md:px-8">
          <span className="text-[#C5A059] text-[10px] font-bold uppercase tracking-[0.5em] mb-4 block">{copy.eyebrow}</span>
          <h1 className="font-serif text-[28px] md:text-[46px] font-bold leading-[1.1] uppercase tracking-[-0.03em]">{copy.title}</h1>
          <p className="mt-4 max-w-2xl text-[13px] leading-relaxed text-slate-400">{PHASE1.primaryMessage}</p>
        </div>
      </section>

      <section className="py-16 md:py-20">
        <div className="container mx-auto max-w-4xl px-6 md:px-8">
          <Accordion type="single" collapsible className="space-y-3">
            {copy.items.map((item, index) => (
              <AccordionItem key={item.q} value={`faq-${index}`} className="border border-white/5 bg-[#080B12] px-6">
                <AccordionTrigger className="py-6 text-left text-[12px] font-bold uppercase tracking-[0.12em] text-white hover:text-[#C5A059]">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="pb-6 text-[13px] leading-relaxed text-slate-400">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>

          <div className="mt-12 flex items-start gap-4 border border-yellow-900/30 bg-yellow-950/10 p-6">
            <ShieldAlert className="shrink-0 text-yellow-600" size={20} aria-hidden="true" />
            <div>
              <p className="text-[12px] leading-relaxed text-slate-300">{PHASE1.riskShort}</p>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-400">{PHASE1.phase1Statement}</p>
              <p className="mt-2 text-[12px] leading-relaxed text-slate-400">{PHASE1.responsibility}</p>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap gap-4 text-[10px] font-bold uppercase tracking-[0.2em]">
            <Link to="/early-access" className="text-[#C5A059] hover:text-white">Early access</Link>
            <Link to="/pricing" className="text-[#C5A059] hover:text-white">Plans</Link>
            <Link to="/tradovate" className="text-[#C5A059] hover:text-white">Tradovate integration</Link>
            <Link to="/risk-disclosure" className="text-[#C5A059] hover:text-white">Risk disclosure</Link>
            <Link to="/contact?topic=early-access" className="text-[#C5A059] hover:text-white">Request early access</Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Faq;
