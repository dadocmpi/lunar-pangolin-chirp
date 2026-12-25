import { useTranslation } from 'react-i18next';

const copy: Record<string, { lucid: string; charting: string; visa: string; mastercard: string; tradeify: string; note: string }> = {
  en: { lucid: 'Pending approval', charting: 'Charting platform', visa: 'Coming soon', mastercard: 'Coming soon', tradeify: 'Not yet integrated', note: 'Trademarks belong to their owners. Display does not imply partnership or endorsement.' },
  pt: { lucid: 'Aguardando aprovação', charting: 'Plataforma de gráficos', visa: 'Em breve', mastercard: 'Em breve', tradeify: 'Ainda não integrado', note: 'As marcas pertencem aos seus titulares. A exibição não implica parceria nem endosso.' },
  it: { lucid: 'In attesa di approvazione', charting: 'Piattaforma grafica', visa: 'Prossimamente', mastercard: 'Prossimamente', tradeify: 'Non ancora integrato', note: 'I marchi appartengono ai rispettivi titolari. La visualizzazione non implica partnership o approvazione.' },
  es: { lucid: 'Pendiente de aprobación', charting: 'Plataforma de gráficos', visa: 'Próximamente', mastercard: 'Próximamente', tradeify: 'Aún no integrado', note: 'Las marcas pertenecen a sus titulares. Su exhibición no implica asociación ni respaldo.' },
  fr: { lucid: 'En attente d’approbation', charting: 'Plateforme graphique', visa: 'Bientôt', mastercard: 'Bientôt', tradeify: 'Pas encore intégré', note: 'Les marques appartiennent à leurs propriétaires. Leur affichage n’implique ni partenariat ni approbation.' },
  de: { lucid: 'Genehmigung ausstehend', charting: 'Charting-Plattform', visa: 'Demnächst', mastercard: 'Demnächst', tradeify: 'Noch nicht integriert', note: 'Marken gehören ihren Eigentümern. Die Anzeige bedeutet keine Partnerschaft oder Empfehlung.' },
  ru: { lucid: 'Ожидает одобрения', charting: 'Графическая платформа', visa: 'Скоро', mastercard: 'Скоро', tradeify: 'Ещё не интегрирована', note: 'Товарные знаки принадлежат их владельцам. Отображение не означает партнёрство или одобрение.' },
  zh: { lucid: '等待批准', charting: '图表平台', visa: '即将推出', mastercard: '即将推出', tradeify: '尚未集成', note: '商标归其所有者所有。展示不代表合作或认可。' },
  ja: { lucid: '承認待ち', charting: 'チャートプラットフォーム', visa: '近日公開', mastercard: '近日公開', tradeify: '未統合', note: '商標は各所有者に帰属します。表示は提携や推奨を意味しません。' },
  ar: { lucid: 'بانتظار الموافقة', charting: 'منصة رسوم بيانية', visa: 'قريباً', mastercard: 'قريباً', tradeify: 'غير مدمج بعد', note: 'العلامات التجارية ملك لأصحابها. عرضها لا يعني وجود شراكة أو تأييد.' },
  he: { lucid: 'ממתין לאישור', charting: 'פלטפורמת גרפים', visa: 'בקרוב', mastercard: 'בקרוב', tradeify: 'עדיין לא משולב', note: 'הסימנים המסחריים שייכים לבעליהם. הצגתם אינה מעידה על שותפות או תמיכה.' },
};


const BrandStatusRow = () => {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const text = copy[lang] || copy.en;
  const brands = [
    { name: 'Lucid Trading', status: text.lucid, logo: '/logos/lucid-trading.webp' },
    { name: 'Tradeify', status: text.tradeify, logo: '/logos/tradeify.png' },
    { name: 'TradingView', status: text.charting, logo: '/logos/tradingview.png' },
    { name: 'VISA', status: text.visa, logo: '/logos/visa.png' },
    { name: 'Mastercard', status: text.mastercard, logo: '/logos/mastercard.png' },
  ];

  return <section className="border-b border-white/10 bg-[#0A0A0A] px-5 py-8 sm:px-8">
    <div className="landing-brand-row mx-auto">
      <div className="grid grid-cols-2 items-center gap-x-4 gap-y-7 sm:grid-cols-5 sm:gap-5">
        {brands.map(({ name, status, logo }) => <div key={name} className="flex min-h-[90px] flex-col items-center justify-center text-center">
          <img src={logo} alt={`${name} logo`} className="landing-brand-logo" />
          <span className="mt-1 font-sans font-bold tracking-wide text-white">{name}</span>
          <span className="landing-small mt-1 leading-4 text-slate-400">{status}</span>
        </div>)}
      </div>
      <p className="landing-small mt-6 text-center leading-5 text-slate-500">{text.note}</p>
    </div>
  </section>;
};

export default BrandStatusRow;
