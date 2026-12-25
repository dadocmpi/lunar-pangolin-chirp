import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const heroCopy: Record<string, { subtitle: string; body: string; plans: string }> = {
  pt: { subtitle: 'Trading algorítmico, sob o seu controle.', body: 'Sinais de mercado, análise e metodologia em um só lugar, com foco em ouro e S&P 500. Sua conta continua no seu provedor. A automação está em acesso antecipado.', plans: 'Ver planos' },
  en: { subtitle: 'Algorithmic trading, under your control.', body: 'Market signals, analysis and methodology in one place, focused on gold and the S&P 500. Your account stays with your provider. Automation is in early access.', plans: 'View plans' },
  it: { subtitle: 'Trading algoritmico, sotto il tuo controllo.', body: 'Segnali di mercato, analisi e metodologia in un unico posto, con focus su oro e S&P 500. Il tuo conto resta presso il provider. L’automazione è in accesso anticipato.', plans: 'Vedi i piani' },
  es: { subtitle: 'Trading algorítmico, bajo tu control.', body: 'Señales de mercado, análisis y metodología en un solo lugar, con foco en oro y S&P 500. Tu cuenta permanece con tu proveedor. La automatización está en acceso anticipado.', plans: 'Ver planes' },
  fr: { subtitle: 'Trading algorithmique, sous votre contrôle.', body: 'Signaux de marché, analyses et méthode au même endroit, axés sur l’or et le S&P 500. Votre compte reste chez votre fournisseur. L’automatisation est en accès anticipé.', plans: 'Voir les offres' },
  de: { subtitle: 'Algorithmischer Handel, unter Ihrer Kontrolle.', body: 'Marktsignale, Analysen und Methodik an einem Ort, mit Fokus auf Gold und den S&P 500. Ihr Konto bleibt bei Ihrem Anbieter. Die Automatisierung ist im Frühzugang.', plans: 'Pläne ansehen' },
  ru: { subtitle: 'Алгоритмическая торговля под вашим контролем.', body: 'Рыночные сигналы, аналитика и методика в одном месте — с фокусом на золото и S&P 500. Счёт остаётся у вашего провайдера. Автоматизация доступна в раннем доступе.', plans: 'Тарифы' },
  zh: { subtitle: '算法交易，由您掌控。', body: '在一处获取市场信号、分析和方法，重点关注黄金和标普 500。您的账户仍由提供商管理。自动化功能正在提前开放。', plans: '查看方案' },
  ja: { subtitle: 'あなたの管理下で行うアルゴリズム取引。', body: '市場シグナル、分析、手法を一か所に集約し、金とS&P 500に重点を置きます。口座はプロバイダーに残ります。自動化は先行アクセス中です。', plans: 'プランを見る' },
  ar: { subtitle: 'تداول خوارزمي تحت سيطرتك.', body: 'إشارات السوق والتحليلات والمنهجية في مكان واحد، مع التركيز على الذهب وS&P 500. يبقى حسابك لدى مزودك. الأتمتة متاحة ضمن الوصول المبكر.', plans: 'عرض الخطط' },
  he: { subtitle: 'מסחר אלגוריתמי, בשליטתך.', body: 'אותות שוק, ניתוח ומתודולוגיה במקום אחד, עם דגש על זהב ו-S&P 500. החשבון נשאר אצל הספק שלך. האוטומציה נמצאת בגישה מוקדמת.', plans: 'צפייה בתוכניות' },
};

export default function HomeHero() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const copy = heroCopy[lang] || heroCopy.en;

  return (
    <section className="landing-hero relative flex min-h-[78vh] items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#05080d_0%,#091321_54%,#080b12_100%)] px-5 py-20 text-center md:px-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(37,99,235,0.18),transparent_58%)]" />
      <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[9%] w-full opacity-[0.16]" viewBox="0 0 1200 420" preserveAspectRatio="none"><path d="M0 390 C95 380 116 400 194 365 S311 356 362 374 S449 345 516 354 S617 326 673 338 S758 310 813 324 S903 298 962 311 S1060 282 1107 295 S1167 274 1200 254" fill="none" stroke="#C5A059" strokeWidth="1.5" /></svg>
      <div className="landing-content relative z-[1] flex w-full flex-col items-center">
        <h1 className="mb-5 uppercase leading-none tracking-[-0.035em]">BRAXEL MARKETS</h1>
        <p className="landing-lead mb-4 text-slate-200">{copy.subtitle}</p>
        <p className="mb-8 text-[16px] leading-7 text-slate-300">{copy.body}</p>
        <Link to="/#plans" className="landing-button inline-flex items-center gap-2 bg-[#C5A059] px-7 font-semibold text-[#111] transition-colors hover:bg-[#D6B874]">{copy.plans}<ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}
