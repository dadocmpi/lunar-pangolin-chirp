import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const heroCopy: Record<string, { eyebrow: string; subtitle: string; body: string; access: string; plans: string; warning: string }> = {
  pt: { eyebrow: 'OURO · ÍNDICES · FOREX · CRIPTO', subtitle: 'Trading algorítmico, sob o seu controle.', body: 'Acompanhe os mercados com sinais e análise em um só lugar. A automação na sua própria conta está em acesso antecipado.', access: 'Solicitar acesso', plans: 'Ver planos', warning: 'Trading envolve risco substancial de perda. Resultados passados não garantem resultados futuros.' },
  en: { eyebrow: 'GOLD · INDICES · FOREX · CRYPTO', subtitle: 'Algorithmic trading, under your control.', body: 'Follow markets with signals and analysis in one place. Automation in your own account is in early access.', access: 'Request access', plans: 'View plans', warning: 'Trading involves substantial risk of loss. Past results do not guarantee future results.' },
  it: { eyebrow: 'ORO · INDICI · FOREX · CRIPTO', subtitle: 'Trading algoritmico, sotto il tuo controllo.', body: 'Segui i mercati con segnali e analisi in un unico posto. L’automazione sul tuo conto è in accesso anticipato.', access: 'Richiedi accesso', plans: 'Vedi i piani', warning: 'Il trading comporta un rischio sostanziale di perdita. I risultati passati non garantiscono quelli futuri.' },
  es: { eyebrow: 'ORO · ÍNDICES · FOREX · CRIPTO', subtitle: 'Trading algorítmico, bajo tu control.', body: 'Sigue los mercados con señales y análisis en un solo lugar. La automatización en tu propia cuenta está en acceso anticipado.', access: 'Solicitar acceso', plans: 'Ver planes', warning: 'El trading implica un riesgo sustancial de pérdida. Los resultados pasados no garantizan resultados futuros.' },
  fr: { eyebrow: 'OR · INDICES · FOREX · CRYPTO', subtitle: 'Trading algorithmique, sous votre contrôle.', body: 'Suivez les marchés avec des signaux et des analyses au même endroit. L’automatisation sur votre compte est en accès anticipé.', access: 'Demander un accès', plans: 'Voir les offres', warning: 'Le trading comporte un risque substantiel de perte. Les résultats passés ne garantissent pas les résultats futurs.' },
  de: { eyebrow: 'GOLD · INDIZES · FOREX · KRYPTO', subtitle: 'Algorithmischer Handel, unter Ihrer Kontrolle.', body: 'Beobachten Sie Märkte mit Signalen und Analysen an einem Ort. Automatisierung auf Ihrem eigenen Konto ist im Frühzugang.', access: 'Zugang anfragen', plans: 'Pläne ansehen', warning: 'Trading birgt ein erhebliches Verlustrisiko. Vergangene Ergebnisse garantieren keine zukünftigen Ergebnisse.' },
  ru: { eyebrow: 'ЗОЛОТО · ИНДЕКСЫ · FOREX · КРИПТО', subtitle: 'Алгоритмическая торговля под вашим контролем.', body: 'Следите за рынками, используя сигналы и аналитику в одном месте. Автоматизация на вашем счёте доступна в раннем доступе.', access: 'Запросить доступ', plans: 'Тарифы', warning: 'Торговля сопряжена со значительным риском потерь. Прошлые результаты не гарантируют будущих.' },
  zh: { eyebrow: '黄金 · 指数 · 外汇 · 加密货币', subtitle: '算法交易，由您掌控。', body: '在一处通过信号和分析跟踪市场。您自己的账户自动化功能正在提前开放。', access: '申请访问', plans: '查看方案', warning: '交易存在重大亏损风险。过往结果不保证未来表现。' },
  ja: { eyebrow: 'ゴールド · 指数 · FX · 暗号資産', subtitle: 'あなたの管理下で行うアルゴリズム取引。', body: 'シグナルと分析を一か所で確認し、市場を追跡できます。ご自身の口座での自動化は先行アクセス中です。', access: 'アクセスを申請', plans: 'プランを見る', warning: '取引には重大な損失リスクがあります。過去の結果は将来の成果を保証しません。' },
  ar: { eyebrow: 'الذهب · المؤشرات · الفوركس · العملات الرقمية', subtitle: 'تداول خوارزمي تحت سيطرتك.', body: 'تابع الأسواق عبر الإشارات والتحليلات في مكان واحد. الأتمتة في حسابك الخاص متاحة ضمن الوصول المبكر.', access: 'اطلب الوصول', plans: 'عرض الخطط', warning: 'ينطوي التداول على مخاطر خسارة كبيرة. النتائج السابقة لا تضمن النتائج المستقبلية.' },
  he: { eyebrow: 'זהב · מדדים · פורקס · קריפטו', subtitle: 'מסחר אלגוריתמי, בשליטתך.', body: 'עקוב אחר השווקים עם אותות וניתוח במקום אחד. אוטומציה בחשבון שלך זמינה בגישה מוקדמת.', access: 'בקשת גישה', plans: 'צפייה בתוכניות', warning: 'מסחר כרוך בסיכון משמעותי להפסד. תוצאות עבר אינן מבטיחות תוצאות עתידיות.' },
};

export default function HomeHero() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const copy = heroCopy[lang] || heroCopy.en;

  return <section className="relative flex min-h-[78vh] items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#05080d_0%,#091321_54%,#080b12_100%)] px-5 py-20 text-center md:px-8">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_42%,rgba(37,99,235,0.18),transparent_58%)]" />
    <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[24%] w-full opacity-[0.16]" viewBox="0 0 1200 420" preserveAspectRatio="none"><path d="M0 390 C95 380 116 400 194 365 S311 356 362 374 S449 345 516 354 S617 326 673 338 S758 310 813 324 S903 298 962 311 S1060 282 1107 295 S1167 274 1200 254" fill="none" stroke="#C5A059" strokeWidth="1.5" /></svg>
    <div className="relative z-[1] mx-auto flex w-full max-w-5xl flex-col items-center" style={{ animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'hero-enter .8s ease-out both' }}>
      <p className="mb-5 text-[10px] font-semibold uppercase tracking-[.34em] text-[#D2B268] md:text-xs">{copy.eyebrow}</p>
      <h1 className="mb-5 whitespace-nowrap font-serif text-[clamp(1.55rem,7vw,5.75rem)] font-bold uppercase leading-none tracking-[-0.035em] text-white">BRAXEL MARKETS</h1>
      <p className="mb-4 font-sans text-base leading-relaxed text-slate-200 md:text-xl">{copy.subtitle}</p>
      <p className="mb-8 max-w-2xl font-sans text-sm leading-7 text-slate-400 md:text-base">{copy.body}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/contact?topic=early-access" className="inline-flex min-h-12 items-center gap-2 border border-[#C5A059] bg-[#C5A059] px-7 text-xs font-bold uppercase tracking-[.16em] text-black transition-colors hover:bg-white">{copy.access}<ArrowRight size={15} aria-hidden="true" /></Link>
        <Link to="/pricing" className="inline-flex min-h-12 items-center border border-white/35 px-7 text-xs font-bold uppercase tracking-[.16em] text-white transition-colors hover:border-[#C5A059] hover:text-[#e3c36a]">{copy.plans}</Link>
      </div>
      <p className="mt-7 max-w-3xl text-sm font-medium leading-relaxed text-slate-300">{copy.warning}</p>
    </div>
    <style>{`@keyframes hero-enter { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }`}</style>
  </section>;
}
