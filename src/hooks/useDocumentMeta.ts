import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

type MetaKey = 'home' | 'pricing' | 'about' | 'howItWorks' | 'contact' | 'terms' | 'privacy' | 'disclaimer' | 'riskDisclosure' | 'earlyAccess' | 'faq' | 'tradovate' | 'providerDisclosure' | 'providers' | 'onboarding' | 'accounts' | 'login' | 'register' | 'checkout' | 'checkoutSuccess' | 'applicationReceived' | 'dashboard' | 'completeProfile' | 'resetPassword' | 'authCallback' | 'notFound' | 'operatorPaymentsReview' | 'operatorActivations' | 'operatorArchive';

const OG_LOCALE: Record<string, string> = {
  en: 'en_US', pt: 'pt_BR', it: 'it_IT', es: 'es_ES', fr: 'fr_FR', de: 'de_DE',
  ru: 'ru_RU', zh: 'zh_CN', ja: 'ja_JP', ar: 'ar_AR', he: 'he_IL',
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useDocumentMeta(page: MetaKey, options?: { noIndex?: boolean }) {
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const title = t(`meta.${page}.title`);
    const description = t(`meta.${page}.description`);
    const lang = (i18n.language || 'en').split('-')[0];
    const canonical = `${window.location.origin}${window.location.pathname}`;

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', options?.noIndex ? 'noindex,follow' : 'index,follow');
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:site_name', 'Braxel Markets');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:locale', OG_LOCALE[lang] ?? 'en_US');
    upsertMeta('property', 'og:url', canonical);
    upsertMeta('name', 'twitter:card', 'summary');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertLink('canonical', canonical);
  }, [page, t, i18n.language, options?.noIndex]);
}

export default useDocumentMeta;
