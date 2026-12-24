import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const heroCopy: Record<string, { subtitle: string; body: string; access: string; plans: string; warning: string }> = {
  pt: { subtitle: 'Trading algorítmico, sob o seu controle.', body: 'Sinais, análise e automação para a sua própria conta. Você autoriza, acompanha e decide.', access: 'Solicitar acesso', plans: 'Ver planos', warning: 'Trading envolve risco substancial de perda. Resultados passados não garantem resultados futuros.' },
  en: { subtitle: 'Algorithmic trading, under your control.', body: 'Signals, analysis and automation for your own account. You authorize, monitor and decide.', access: 'Request access', plans: 'View plans', warning: 'Trading involves substantial risk of loss. Past results do not guarantee future results.' },
  it: { subtitle: 'Trading algoritmico, sotto il tuo controllo.', body: 'Segnali, analisi e automazione per il tuo conto. Autorizzi, monitori e decidi.', access: 'Richiedi accesso', plans: 'Vedi i piani', warning: 'Il trading comporta un rischio sostanziale di perdita. I risultati passati non garantiscono quelli futuri.' },
  es: { subtitle: 'Trading algorítmico, bajo tu control.', body: 'Señales, análisis y automatización para tu propia cuenta. Tú autorizas, supervisas y decides.', access: 'Solicitar acceso', plans: 'Ver planes', warning: 'El trading implica un riesgo sustancial de pérdida. Los resultados pasados no garantizan resultados futuros.' },
  fr: { subtitle: 'Trading algorithmique, sous votre contrôle.', body: 'Signaux, analyse et automatisation pour votre propre compte. Vous autorisez, suivez et décidez.', access: 'Demander un accès', plans: 'Voir les offres', warning: 'Le trading comporte un risque substantiel de perte. Les résultats passés ne garantissent pas les résultats futurs.' },
  de: { subtitle: 'Algorithmischer Handel, unter Ihrer Kontrolle.', body: 'Signale, Analyse und Automatisierung für Ihr eigenes Konto. Sie autorisieren, verfolgen und entscheiden.', access: 'Zugang anfragen', plans: 'Pläne ansehen', warning: 'Trading birgt ein erhebliches Verlustrisiko. Vergangene Ergebnisse garantieren keine zukünftigen Ergebnisse.' },
  ru: { subtitle: 'Алгоритмическая торговля под вашим контролем.', body: 'Сигналы, аналитика и автоматизация для вашего счёта. Вы разрешаете, отслеживаете и принимаете решения.', access: 'Запросить доступ', plans: 'Тарифы', warning: 'Торговля сопряжена со значительным риском потерь. Прошлые результаты не гарантируют будущих.' },
  zh: { subtitle: '算法交易，由您掌控。', body: '为您自己的账户提供信号、分析和自动化。由您授权、跟踪并作出决定。', access: '申请访问', plans: '查看方案', warning: '交易存在重大亏损风险。过往结果不保证未来表现。' },
  ja: { subtitle: 'あなたの管理下で行うアルゴリズム取引。', body: 'ご自身の口座でシグナル、分析、自動化を利用。許可し、確認し、判断するのはあなたです。', access: 'アクセスを申請', plans: 'プランを見る', warning: '取引には重大な損失リスクがあります。過去の結果は将来の成果を保証しません。' },
  ar: { subtitle: 'تداول خوارزمي تحت سيطرتك.', body: 'إشارات وتحليلات وأتمتة لحسابك الخاص. أنت تمنح الإذن وتتابع وتقرر.', access: 'اطلب الوصول', plans: 'عرض الخطط', warning: 'ينطوي التداول على مخاطر خسارة كبيرة. النتائج السابقة لا تضمن النتائج المستقبلية.' },
  he: { subtitle: 'מסחר אלגוריתמי, בשליטתך.', body: 'אותות, ניתוח ואוטומציה לחשבון שלך. אתה מאשר, עוקב ומחליט.', access: 'בקשת גישה', plans: 'צפייה בתוכניות', warning: 'מסחר כרוך בסיכון משמעותי להפסד. תוצאות עבר אינן מבטיחות תוצאות עתידיות.' },
};

export default function HomeHero() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const copy = heroCopy[lang] || heroCopy.en;

  return <section className="relative flex min-h-[78vh] items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#000000_0%,#0a0e27_100%)] px-6 py-20 text-center md:px-8">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(197,160,89,0.07)_0%,transparent_65%)]" />
    <div className="relative z-[1] mx-auto flex w-full max-w-5xl flex-col items-center">
      <h1 className="mb-5 whitespace-nowrap font-serif text-[clamp(1.55rem,7vw,5.75rem)] font-bold uppercase leading-none tracking-[-0.035em] text-white">BRAXEL MARKETS</h1>
      <p className="mb-4 font-sans text-base leading-relaxed text-slate-200 md:text-xl">{copy.subtitle}</p>
      <p className="mb-8 max-w-2xl font-sans text-sm leading-7 text-slate-400 md:text-base">{copy.body}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/contact?topic=early-access" className="inline-flex min-h-12 items-center gap-2 border border-[#C5A059] bg-[#C5A059] px-7 text-xs font-bold uppercase tracking-[.16em] text-black transition-colors hover:bg-white">{copy.access}<ArrowRight size={15} aria-hidden="true" /></Link>
        <Link to="/pricing" className="inline-flex min-h-12 items-center border border-white/35 px-7 text-xs font-bold uppercase tracking-[.16em] text-white transition-colors hover:border-[#C5A059] hover:text-[#e3c36a]">{copy.plans}</Link>
      </div>
      <p className="mt-7 max-w-3xl text-xs leading-relaxed text-slate-500">{copy.warning}</p>
    </div>
  </section>;
}
