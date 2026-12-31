import { useTranslation } from 'react-i18next';

const copy: Record<string, { title: string; lead: string; body: string }> = {
  pt: {
    title: 'Menos ruído. Mais método.',
    lead: 'O mercado não para, e decidir no impulso custa caro. A Braxel reúne sinais, análise e uma metodologia clara para você avaliar cada oportunidade antes de agir.',
    body: 'Uma equipe de analistas apoia a tecnologia. O seu dinheiro não passa por nós, e a decisão sobre o que autorizar é sua.',
  },
  en: {
    title: 'Less noise. More method.',
    lead: 'Markets never stop, and impulsive decisions can be costly. Braxel brings signals, analysis and a clear methodology together so you can assess each opportunity before acting.',
    body: 'A team of analysts supports the technology. Your money does not pass through us, and the decision about what to authorize is yours.',
  },
  it: {
    title: 'Meno rumore. Più metodo.',
    lead: 'Il mercato non si ferma e decidere d’impulso può costare caro. Braxel riunisce segnali, analisi e una metodologia chiara per valutare ogni opportunità prima di agire.',
    body: 'Un team di analisti supporta la tecnologia. Il tuo denaro non passa da noi e sei tu a decidere cosa autorizzare.',
  },
  es: {
    title: 'Menos ruido. Más método.',
    lead: 'El mercado no se detiene y decidir por impulso puede salir caro. Braxel reúne señales, análisis y una metodología clara para que evalúes cada oportunidad antes de actuar.',
    body: 'Un equipo de analistas respalda la tecnología. Tu dinero no pasa por nosotros y tú decides qué autorizas.',
  },
  fr: {
    title: 'Moins de bruit. Plus de méthode.',
    lead: 'Le marché ne s’arrête jamais et décider dans l’impulsion peut coûter cher. Braxel réunit signaux, analyses et méthode claire pour évaluer chaque occasion avant d’agir.',
    body: 'Une équipe d’analystes accompagne la technologie. Votre argent ne transite pas par nous et vous décidez de ce que vous autorisez.',
  },
  de: {
    title: 'Weniger Rauschen. Mehr Methode.',
    lead: 'Der Markt steht nie still, und impulsive Entscheidungen können teuer sein. Braxel vereint Signale, Analysen und eine klare Methodik, damit Sie jede Gelegenheit vor dem Handeln bewerten können.',
    body: 'Ein Analystenteam unterstützt die Technologie. Ihr Geld läuft nicht über uns, und Sie entscheiden, was Sie autorisieren.',
  },
  ru: {
    title: 'Меньше шума. Больше метода.',
    lead: 'Рынок не останавливается, а импульсивные решения могут дорого обойтись. Braxel объединяет сигналы, аналитику и понятную методику, чтобы вы оценили возможность до действия.',
    body: 'Технологию поддерживает команда аналитиков. Ваши деньги не проходят через нас, и только вы решаете, что разрешить.',
  },
  zh: {
    title: '少些噪音，多些方法。',
    lead: '市场从不停歇，冲动决策可能代价高昂。Braxel 汇集信号、分析和清晰的方法，帮助您在行动前评估每个机会。',
    body: '分析师团队为技术提供支持。您的资金不会经过我们，授权什么由您决定。',
  },
  ja: {
    title: 'ノイズを減らし、手法を磨く。',
    lead: '市場は止まらず、衝動的な判断は大きな代償につながることがあります。Braxelはシグナル、分析、明確な手法をまとめ、行動前の機会評価を支援します。',
    body: 'アナリストチームがテクノロジーを支えます。資金が当社を通ることはなく、何を許可するかはあなたが決めます。',
  },
  ar: {
    title: 'ضجيج أقل. منهج أوضح.',
    lead: 'الأسواق لا تتوقف، وقد تكون القرارات المتسرعة مكلفة. تجمع Braxel الإشارات والتحليلات ومنهجية واضحة لتقييم كل فرصة قبل اتخاذ أي خطوة.',
    body: 'يدعم فريق من المحللين التقنية. لا تمر أموالك عبرنا، وأنت من يقرر ما يفوضه.',
  },
  he: {
    title: 'פחות רעש. יותר שיטה.',
    lead: 'השוק לא עוצר, והחלטות פזיזות עלולות לעלות ביוקר. Braxel מרכזת אותות, ניתוח ומתודולוגיה ברורה כדי שתוכל להעריך כל הזדמנות לפני פעולה.',
    body: 'צוות אנליסטים תומך בטכנולוגיה. הכסף שלך לא עובר דרכנו, ואתה מחליט מה לאשר.',
  },
};

export default function LandingStory() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const text = copy[lang] || copy.en;

  return (
    <section className="landing-center-section border-t border-white/10 px-5 py-[var(--section-space)] text-center sm:px-8 py-[var(--section-space)]">
      <div className="mx-auto max-w-[720px]">
        <h2>{text.title}</h2>
        <p className="landing-lead mt-5 text-slate-200">{text.lead}</p>
        <p className="t-body mt-4 leading-7 text-slate-400">{text.body}</p>
      </div>
    </section>
  );
}
