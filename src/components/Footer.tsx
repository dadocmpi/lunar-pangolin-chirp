"use client";

import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const Footer = () => {
  const { t, i18n } = useTranslation();
  const currentYear = new Date().getFullYear();
  const languageCode = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const platformsLabel: Record<string, string> = { en: 'Platforms', pt: 'Plataformas', it: 'Piattaforme', es: 'Plataformas', fr: 'Plateformes', de: 'Plattformen', ru: 'Платформы', zh: '平台', ja: 'プラットフォーム', ar: 'المنصات', he: 'פלטפורמות' };

  return (
    <footer className="bg-[#0A0A0A] text-slate-400 pt-14 pb-8 border-t border-white/5">
      <div className="container mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-10 mb-10">
          <div className="space-y-6">
            <Link to="/" className="flex items-center gap-3.5 group">
              <img 
                src="/logo-white.svg" 
                alt="Braxel Markets" 
                className="landing-logo"
              />
              <div className="flex flex-col leading-none">
                <span className="t-card font-black text-white tracking-tighter font-sans">
                  BRAXEL
                </span>
                <span className="t-label text-[#D4AF37] font-bold tracking-[0.3em]">MARKETS</span>
              </div>
            </Link>
            <p className="t-small text-slate-500 leading-relaxed">
              {t('footer.desc')}
            </p>
            <div className="flex items-center gap-4">
              <a 
                href="mailto:marketsbraxel@ouvidor.net" 
                aria-label={t("footer.emailAria")}
                className="w-10 h-10 border border-white/10 flex items-center justify-center hover:border-[#D4AF37] hover:text-[#D4AF37] transition-all"
              >
                <Mail size={16} />
              </a>
              
            </div>
          </div>

          <div>
            <h4 className="t-label text-white/70 font-semibold uppercase tracking-[0.16em] mb-4">{t('footer.platform')}</h4>
            <ul className="t-small space-y-2 font-normal uppercase tracking-[0.08em]">
              <li><Link to="/pricing" className="hover:text-[#D4AF37] transition-colors">{t('nav.pricing')}</Link></li>
              <li><Link to="/how-it-works" className="hover:text-[#D4AF37] transition-colors">{t('nav.howItWorks')}</Link></li>
              <li><Link to="/tradovate" className="hover:text-[#D4AF37] transition-colors">{t('nav.tradovateInfo')}</Link></li>
              <li><Link to="/provider-disclosure" className="hover:text-[#D4AF37] transition-colors">{t('footer.providerDisclosure')}</Link></li>
              <li><Link to="/providers" className="hover:text-[#D4AF37] transition-colors">{platformsLabel[languageCode] || platformsLabel.en}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="t-label text-white/70 font-semibold uppercase tracking-[0.16em] mb-4">{t('footer.company')}</h4>
            <ul className="t-small space-y-2 font-normal uppercase tracking-[0.08em]">
              <li><Link to="/about" className="hover:text-[#D4AF37] transition-colors">{t('nav.about')}</Link></li>
              <li><Link to="/contact" className="hover:text-[#D4AF37] transition-colors">{t('nav.contact')}</Link></li>
              <li><Link to="/faq" className="hover:text-[#D4AF37] transition-colors">{t('nav.faq')}</Link></li>
              <li><Link to="/terms" className="hover:text-[#D4AF37] transition-colors">{t('footer.terms')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="t-label text-white/70 font-semibold uppercase tracking-[0.16em] mb-4">{t('footer.support')}</h4>
            <ul className="space-y-4">
              <li className="flex items-start gap-3">
                <Mail className="text-[#D4AF37] shrink-0" size={16} />
                <a href="mailto:marketsbraxel@ouvidor.net" className="t-small font-normal uppercase tracking-[0.08em] hover:text-[#D4AF37] transition-colors break-all">marketsbraxel@ouvidor.net</a>
              </li>
            </ul>
          </div>
        </div>

        {/* Company Address */}
        <div className="mb-8 py-6 border-t border-white/5">
          <div className="flex items-start gap-4">
            <MapPin className="text-[#D4AF37] shrink-0 mt-1" size={16} />
            <div>
              <h5 className="t-label text-white/70 font-semibold uppercase tracking-[0.16em] mb-1.5">{t('footer.address')}</h5>
              <p className="t-body text-slate-500 leading-relaxed">{t('footer.addressValue')}</p>
            </div>
          </div>
        </div>

        {/* Risk Disclaimer */}
        <div className="mb-8 p-5 border border-yellow-900/30 bg-yellow-950/10 rounded-sm">
          <div className="flex items-start gap-4">
            <AlertTriangle className="text-yellow-600 shrink-0 mt-0.5" size={16} />
            <div>
              <h5 className="t-label text-yellow-500 font-semibold uppercase tracking-[0.12em] mb-2">{t('footer.riskTitle')}</h5>
              <p className="t-body text-slate-300 leading-relaxed">{t('footer.riskText')}</p>
            </div>
          </div>
        </div>

        <hr className="border-white/5 mb-6" />

        <div className="t-small flex flex-col md:flex-row justify-between items-center gap-4 font-normal uppercase tracking-[0.08em] text-slate-600">
          <p>© {currentYear} Braxel Markets. {t('footer.rights')}</p>
          <div className="flex flex-wrap gap-x-6 gap-y-1.5">
            <Link to="/privacy" className="hover:text-white transition-colors">{t('footer.privacy')}</Link>
            <Link to="/terms" className="hover:text-white transition-colors">{t('footer.terms')}</Link>
            <Link to="/risk-disclosure" className="hover:text-white transition-colors">{t('footer.riskDisclosure')}</Link>
          </div>
        </div>
        <p className="t-small mt-4 text-center text-slate-500">Trademarks belong to their owners and do not imply partnership.</p>
      </div>
    </footer>
  );
};

export default Footer;