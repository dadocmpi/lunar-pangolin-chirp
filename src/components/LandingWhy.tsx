import { useTranslation } from 'react-i18next';

const copy: Record<string, { title: string; intro: string; points: [string, string][] }> = {
  pt: { title: 'Por que Braxel', intro: 'Sinais, análise e método num só lugar, com foco em ouro e S&P 500, apoiados por uma equipe de analistas.', points: [['Sua conta é sua', 'O dinheiro fica no seu provedor.'], ['Foco', 'Dois mercados, estudados a fundo.'], ['Transparência', 'Sem promessa de lucro.']] },
  en: { title: 'Why Braxel', intro: 'Signals, analysis and methodology in one place, focused on gold and the S&P 500, supported by a team of analysts.', points: [['Your account is yours', 'Your money stays with your provider.'], ['Focus', 'Two markets, studied in depth.'], ['Transparency', 'No profit promises.']] },
  it: { title: 'Perché Braxel', intro: 'Segnali, analisi e metodo in un unico posto, con focus su oro e S&P 500, supportati da un team di analisti.', points: [['Il conto è tuo', 'Il denaro resta presso il tuo provider.'], ['Focus', 'Due mercati, studiati a fondo.'], ['Trasparenza', 'Nessuna promessa di profitto.']] },
  es: { title: 'Por qué Braxel', intro: 'Señales, análisis y método en un solo lugar, centrados en oro y S&P 500 y respaldados por un equipo de analistas.', points: [['Tu cuenta es tuya', 'Tu dinero permanece con tu proveedor.'], ['Enfoque', 'Dos mercados, estudiados a fondo.'], ['Transparencia', 'Sin promesas de beneficios.']] },
  fr: { title: 'Pourquoi Braxel', intro: 'Signaux, analyses et méthode au même endroit, axés sur l’or et le S&P 500, avec le soutien d’une équipe d’analystes.', points: [['Votre compte vous appartient', 'Votre argent reste chez votre fournisseur.'], ['Priorité', 'Deux marchés étudiés en profondeur.'], ['Transparence', 'Aucune promesse de profit.']] },
  de: { title: 'Warum Braxel', intro: 'Signale, Analysen und Methodik an einem Ort, mit Fokus auf Gold und den S&P 500 und unterstützt von einem Analystenteam.', points: [['Ihr Konto gehört Ihnen', 'Ihr Geld bleibt bei Ihrem Anbieter.'], ['Fokus', 'Zwei Märkte, gründlich analysiert.'], ['Transparenz', 'Keine Gewinnversprechen.']] },
  ru: { title: 'Почему Braxel', intro: 'Сигналы, аналитика и методика в одном месте с фокусом на золото и S&P 500 при поддержке команды аналитиков.', points: [['Ваш счёт — ваш', 'Деньги остаются у вашего провайдера.'], ['Фокус', 'Два рынка, изученные глубоко.'], ['Прозрачность', 'Без обещаний прибыли.']] },
  zh: { title: '为什么选择 Braxel', intro: '信号、分析和方法汇集一处，专注黄金和标普 500，并由分析师团队提供支持。', points: [['账户属于您', '资金留在您的服务提供商处。'], ['聚焦', '深入研究两个市场。'], ['透明', '不承诺利润。']] },
  ja: { title: 'Braxelを選ぶ理由', intro: 'アナリストチームの支援のもと、金とS&P 500に重点を置いたシグナル、分析、手法を一か所に集約します。', points: [['口座はあなたのもの', '資金はプロバイダーに残ります。'], ['重点', '2つの市場を深く研究。'], ['透明性', '利益を約束しません。']] },
  ar: { title: 'لماذا Braxel', intro: 'إشارات وتحليلات ومنهجية في مكان واحد، مع التركيز على الذهب وS&P 500 وبدعم من فريق من المحللين.', points: [['حسابك ملكك', 'تبقى أموالك لدى مزودك.'], ['تركيز', 'سوقان ندرسهما بعمق.'], ['شفافية', 'لا وعود بالأرباح.']] },
  he: { title: 'למה Braxel', intro: 'אותות, ניתוח ומתודולוגיה במקום אחד, עם דגש על זהב ו-S&P 500 ובתמיכת צוות אנליסטים.', points: [['החשבון שלך שלך', 'הכסף נשאר אצל הספק שלך.'], ['מיקוד', 'שני שווקים שנחקרים לעומק.'], ['שקיפות', 'אין הבטחה לרווח.']] },
};

export default function LandingWhy() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const text = copy[lang] || copy.en;

  return <section className="landing-center-section border-t border-white/10 px-5 text-center sm:px-8">
    <div>
      <h2>{text.title}</h2>
      <p className="landing-lead mt-5 text-slate-300">{text.intro}</p>
      <div className="mt-8 grid gap-6 sm:grid-cols-3">
        {text.points.map(([title, body]) => <article key={title} className="border-t border-white/20 pt-5">
          <h3>{title}</h3>
          <p className="mt-2 text-slate-300">{body}</p>
        </article>)}
      </div>
    </div>
  </section>;
}
