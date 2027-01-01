import type { MouseEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const HEADER_OFFSET = 80;

const heroCopy: Record<string, { subtitle: string; body: string; plans: string; howItWorks: string }> = {
  pt: {
    subtitle: 'Trading algorítmico, sob o seu controle.',
    body: 'Negocie com disciplina, não com emoção. Sinais claros, análise afiada e uma estrutura comprovada para orientar cada decisão, enquanto a sua conta permanece nas suas mãos.',
    plans: 'Ver planos',
    howItWorks: 'Como funciona',
  },
  en: {
    subtitle: 'Algorithmic trading, under your control.',
    body: 'Trade with discipline, not emotion. Clear signals, sharp analysis and a proven structure to guide every decision, while your account stays in your hands.',
    plans: 'View plans',
    howItWorks: 'How it works',
  },
  it: {
    subtitle: 'Trading algoritmico, sotto il tuo controllo.',
    body: 'Fai trading con disciplina, non con emozione. Segnali chiari, analisi accurata e una struttura collaudata per guidare ogni decisione, mentre il tuo conto resta nelle tue mani.',
    plans: 'Vedi i piani',
    howItWorks: 'Come funziona',
  },
  es: {
    subtitle: 'Trading algorítmico, bajo tu control.',
    body: 'Opera con disciplina, no con emoción. Señales claras, análisis preciso y una estructura probada para guiar cada decisión, mientras tu cuenta permanece en tus manos.',
    plans: 'Ver planes',
    howItWorks: 'Cómo funciona',
  },
  fr: {
    subtitle: 'Trading algorithmique, sous votre contrôle.',
    body: 'Tradez avec discipline, pas avec émotion. Des signaux clairs, une analyse précise et une structure éprouvée pour guider chaque décision, pendant que votre compte reste entre vos mains.',
    plans: 'Voir les offres',
    howItWorks: 'Comment ça marche',
  },
  de: {
    subtitle: 'Algorithmischer Handel, unter Ihrer Kontrolle.',
    body: 'Handeln Sie mit Disziplin, nicht mit Emotion. Klare Signale, präzise Analysen und eine bewährte Struktur für jede Entscheidung – während Ihr Konto in Ihren Händen bleibt.',
    plans: 'Pläne ansehen',
    howItWorks: 'So funktioniert es',
  },
  ru: {
    subtitle: 'Алгоритмическая торговля под вашим контролем.',
    body: 'Торгуйте с дисциплиной, а не с эмоциями. Чёткие сигналы, точный анализ и проверенная структура для каждого решения, а счёт остаётся в ваших руках.',
    plans: 'Тарифы',
    howItWorks: 'Как это работает',
  },
  zh: {
    subtitle: '算法交易，由您掌控。',
    body: '用纪律交易，而非情绪。清晰的信号、精准的分析和经得起验证的框架，为每一个决定提供指引，账户始终掌握在您手中。',
    plans: '查看方案',
    howItWorks: '如何运作',
  },
  ja: {
    subtitle: 'あなたの管理下で行うアルゴリズム取引。',
    body: '感情ではなく規律で取引する。明確なシグナル、鋭い分析、実証されたフレームワークがすべての判断を導き、口座はあなたの手元に残ります。',
    plans: 'プランを見る',
    howItWorks: '仕組みを見る',
  },
  ar: {
    subtitle: 'تداول خوارزمي تحت سيطرتك.',
    body: 'تداول بالانضباط لا بالعاطفة. إشارات واضحة وتحليل دقيق وهيكل مثبت يوجّه كل قرار، بينما يبقى حسابك في يديك.',
    plans: 'عرض الخطط',
    howItWorks: 'كيف يعمل',
  },
  he: {
    subtitle: 'מסחר אלגוריתמי, בשליטתך.',
    body: 'סחר במשמעת, לא ברגש. אותות ברורים, ניתוח חד ומבנה מוכח שמכוונים כל החלטה, והחשבון נשאר בידיים שלך.',
    plans: 'צפייה בתוכניות',
    howItWorks: 'איך זה עובד',
  },
};

export default function HomeHero() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const copy = heroCopy[lang] || heroCopy.en;

  // On the homepage the section is already mounted, so scroll straight to it
  // (the SPA does not follow a hash change on its own). From anywhere else the
  // link navigates to /#how-it-works.
  const handleHowItWorks = (event: MouseEvent<HTMLAnchorElement>) => {
    const section = document.getElementById('how-it-works');
    if (!section) return;
    event.preventDefault();
    const top = section.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
    window.scrollTo({ top, behavior: 'smooth' });
  };

  return (
    <section className="landing-hero relative flex min-h-[78vh] items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#05080d_0%,#091321_54%,#080b12_100%)] px-5 py-[var(--section-space)] text-center md:px-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(37,99,235,0.18),transparent_58%)]" />
      <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[9%] w-full opacity-[0.16]" viewBox="0 0 1200 420" preserveAspectRatio="none"><path d="M0 390 C95 380 116 400 194 365 S311 356 362 374 S449 345 516 354 S617 326 673 338 S758 310 813 324 S903 298 962 311 S1060 282 1107 295 S1167 274 1200 254" fill="none" stroke="#C5A059" strokeWidth="1.5" /></svg>
      <div className="landing-content relative z-[1] flex w-full flex-col items-center">
        <h1 className="mb-5 uppercase leading-none tracking-[-0.035em]">BRAXEL MARKETS</h1>
        <p className="landing-lead mb-4 text-slate-200">{copy.subtitle}</p>
        <p className="t-body mb-8 leading-7 text-slate-300">{copy.body}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link to="/#plans" className="landing-button inline-flex items-center gap-2 bg-[#C5A059] px-7 font-semibold text-[#111] transition-colors hover:bg-[#D6B874]">{copy.plans}<ArrowRight className="rtl:-scale-x-100" size={15} aria-hidden="true" /></Link>
          <Link
            to="/#how-it-works"
            onClick={handleHowItWorks}
            className="landing-button inline-flex items-center gap-2 border border-white px-7 font-semibold text-white transition-colors hover:bg-white hover:text-black"
          >
            {copy.howItWorks}
          </Link>
        </div>
      </div>
    </section>
  );
}
