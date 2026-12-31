"use client";

import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const SUPPORT_EMAIL = 'marketsbraxel@ouvidor.net';

const Footer = () => {
  const { t } = useTranslation();
  const currentYear = new Date().getFullYear();

  const columns = [
    {
      title: t('footer.platform'),
      links: [
        { to: '/pricing', label: t('footer.accessPlans') },
        { to: '/how-it-works', label: t('footer.howItWorks') },
        { to: '/early-access', label: t('footer.earlyAccess') },
        { to: '/tradovate', label: t('footer.tradovate') },
        { to: '/providers', label: t('footer.platforms') },
      ],
    },
    {
      title: t('footer.company'),
      links: [
        { to: '/about', label: t('footer.aboutUs') },
        { to: '/contact', label: t('footer.contact') },
        { to: '/faq', label: t('footer.faq') },
      ],
    },
    {
      title: t('footer.legal'),
      links: [
        { to: '/terms', label: t('footer.terms') },
        { to: '/provider-disclosure', label: t('footer.providerDisclosure') },
        { to: '/privacy', label: t('footer.privacy') },
        { to: '/risk-disclosure', label: t('footer.riskDisclosure') },
      ],
    },
  ];

  return (
    <footer className="border-t border-white/10 bg-[#05070A] pb-24 pt-14 text-slate-400 md:pb-10">
      <div className="container mx-auto px-4 md:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:gap-12">
          <div className="md:col-span-3 lg:col-span-1">
            <Link to="/" className="inline-flex items-center gap-3" aria-label="Braxel Markets">
              <img src="/logo-white.svg" alt="" className="landing-logo" />
              <span className="t-card font-semibold text-white">
                Braxel <span className="text-[#C5A059]">Markets</span>
              </span>
            </Link>
            <p className="t-small mt-5 max-w-sm leading-relaxed text-slate-400">
              {t('footer.desc')}
            </p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="t-small mt-4 inline-block text-slate-300 underline-offset-4 transition-colors hover:text-[#C5A059] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>

          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="t-small font-medium text-slate-400">{column.title}</p>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="t-small text-slate-400 underline-offset-4 transition-colors hover:text-[#C5A059] hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 border-t border-white/10 pt-6">
          <p className="t-small max-w-3xl leading-relaxed text-slate-400">
            {t('footer.riskNotice')}
          </p>
          <p className="t-small mt-4 text-slate-400">
            <bdi>© {currentYear} Braxel Markets · {t('footer.addressValue')}</bdi>
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
