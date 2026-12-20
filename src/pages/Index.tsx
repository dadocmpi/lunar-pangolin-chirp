import React from 'react';
import { ArrowRight, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Link } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import FAQ from '@/components/FAQ';
import SupportChatbot from '@/components/SupportChatbot';
import SupportChatbotBoundary from '@/components/SupportChatbotBoundary';

const Index = () => {
  const { t } = useTranslation();
  useDocumentMeta('home');

  return (
    <div className="min-h-screen bg-black font-sans text-white selection:bg-[#D4AF37] selection:text-black">
      <Navbar />
      <SupportChatbotBoundary>
        <SupportChatbot />
      </SupportChatbotBoundary>

      <section className="relative mt-[100px] min-h-[80vh] flex items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.03)_0%,transparent_70%)] pointer-events-none" />

        <div className="relative z-[2] text-center max-w-[1000px] px-8 animate-fadeInUp">
          <h1 className="font-serif text-[32px] md:text-[54px] font-bold leading-[1.1] mb-8 tracking-[-0.03em] text-white uppercase">
            {t('hero.title1')}
            <span className="block text-[#D4AF37] mt-2">{t('hero.title2')}</span>
          </h1>

          <p className="font-sans text-[14px] md:text-[17px] text-slate-400 mb-12 leading-[1.7] max-w-[680px] mx-auto font-medium">
            {t('hero.desc')}
          </p>

          <div className="flex flex-wrap justify-center gap-6">
            <Link to="/contact?topic=access">
              <button className="bg-[#D4AF37] text-black px-12 py-5 rounded-none font-tech text-[11px] font-black tracking-[0.25em] uppercase hover:bg-white hover:-translate-y-[2px] hover:shadow-[0_20px_40px_rgba(212,175,55,0.15)] transition-all duration-500">
                {t('hero.getStarted')}
              </button>
            </Link>
            <Link to="/how-it-works">
              <button className="bg-transparent text-white border border-white/10 px-12 py-5 rounded-none font-tech text-[11px] font-black tracking-[0.25em] uppercase hover:bg-white/5 hover:-translate-y-[2px] transition-all duration-500">
                {t('hero.viewStrategies')}
              </button>
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-black py-24 px-8 border-b border-white/5">
        <div className="max-w-[1100px] mx-auto">
          <div className="flex items-start gap-5 mb-12">
            <Info className="text-[#D4AF37] shrink-0 mt-1" size={24} aria-hidden="true" />
            <div>
              <h2 className="text-[20px] md:text-[26px] font-serif font-bold uppercase tracking-tight mb-4">
                {t('truth.title')}
              </h2>
              <p className="text-slate-400 text-[14px] leading-relaxed max-w-3xl">
                {t('truth.body')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-white/5 border border-white/5">
            {[t('truth.p1'), t('truth.p2'), t('truth.p3')].map((line, i) => (
              <div key={i} className="p-8 bg-[#080B12] flex items-start gap-4">
                <CheckCircle2 className="text-[#D4AF37] shrink-0 mt-0.5" size={18} aria-hidden="true" />
                <p className="text-slate-300 text-[13px] leading-relaxed">{line}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <FAQ />

      <section className="py-28 px-8 relative overflow-hidden border-t border-white/5">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_right,rgba(212,175,55,0.05)_0%,transparent_60%)] pointer-events-none" />
        <div className="max-w-[1000px] mx-auto text-center relative z-10">
          <ShieldAlert className="text-[#D4AF37] mx-auto mb-6" size={32} aria-hidden="true" />
          <h2 className="font-serif text-[28px] md:text-[42px] font-bold leading-[1.1] mb-8 tracking-[-0.03em] uppercase">
            {t('truth.ctaTitle')}
          </h2>
          <p className="font-sans text-[14px] md:text-[16px] text-slate-400 mb-12 leading-[1.7] max-w-[700px] mx-auto font-medium">
            {t('truth.ctaDesc')}
          </p>
          <Link to="/contact?topic=access">
            <button className="bg-[#D4AF37] text-black px-14 py-5 rounded-none font-tech text-[11px] font-black tracking-[0.25em] uppercase hover:bg-white hover:-translate-y-[2px] transition-all duration-500 inline-flex items-center gap-3">
              {t('truth.ctaBtn')} <ArrowRight size={16} />
            </button>
          </Link>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Index;
