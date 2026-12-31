// Localized plan copy (names, one-line descriptions and feature lists) shared by
// every surface that renders a plan card: the homepage plans section and the
// /pricing page. Prices never live here — they come from `src/lib/plans.ts`.
import type { PlanId } from "@/lib/plans";

export interface PlanCopy {
  names: Record<PlanId, string>;
  descriptions: Record<PlanId, string>;
  features: Record<PlanId, string[]>;
}

export const PLAN_COPY: Record<string, PlanCopy> = {
  en: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'Platform, dashboard and onboarding access.', professional: 'Platform access plus signals when the service is available.', business: 'Signal access plus analytics and methodology tools.', enterprise: 'Full early-access tools with priority onboarding and direct support.' },
    features: { starter: ['Dashboard access', 'Market insights', 'Onboarding support', 'Demo or read-only provider connection'], professional: ['Everything in Starter', 'Signals when the signal service is available', 'Signal methodology notes'], business: ['Everything in Professional', 'Analytics and performance tools', 'Methodology library'], enterprise: ['Everything in Business', 'Priority onboarding', 'Direct support channel'] },
  },
  pt: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'Acesso à plataforma, ao painel e ao onboarding.', professional: 'Acesso à plataforma e sinais quando o serviço estiver disponível.', business: 'Acesso a sinais, análise e ferramentas de metodologia.', enterprise: 'Ferramentas de acesso antecipado, onboarding prioritário e suporte direto.' },
    features: { starter: ['Acesso ao painel', 'Insights de mercado', 'Suporte de onboarding', 'Conexão de provedor demo ou somente leitura'], professional: ['Tudo do Starter', 'Sinais quando o serviço estiver disponível', 'Notas sobre a metodologia dos sinais'], business: ['Tudo do Professional', 'Ferramentas de análise e desempenho', 'Biblioteca de metodologia'], enterprise: ['Tudo do Business', 'Onboarding prioritário', 'Canal de suporte direto'] },
  },
  it: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'Accesso alla piattaforma, dashboard e onboarding.', professional: 'Accesso piattaforma e segnali quando il servizio è disponibile.', business: 'Accesso ai segnali, analisi e strumenti metodologici.', enterprise: 'Strumenti early access, onboarding prioritario e supporto diretto.' },
    features: { starter: ['Accesso alla dashboard', 'Approfondimenti di mercato', 'Supporto onboarding', 'Connessione provider demo o in sola lettura'], professional: ['Tutto incluso in Starter', 'Segnali quando il servizio è disponibile', 'Note sulla metodologia dei segnali'], business: ['Tutto incluso in Professional', 'Strumenti di analisi e performance', 'Libreria metodologica'], enterprise: ['Tutto incluso in Business', 'Onboarding prioritario', 'Canale di supporto diretto'] },
  },
  es: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'Acceso a la plataforma, panel y onboarding.', professional: 'Acceso a la plataforma y señales cuando el servicio esté disponible.', business: 'Acceso a señales, análisis y herramientas metodológicas.', enterprise: 'Herramientas de acceso anticipado, onboarding prioritario y soporte directo.' },
    features: { starter: ['Acceso al panel', 'Información de mercado', 'Soporte de onboarding', 'Conexión de proveedor demo o de solo lectura'], professional: ['Todo lo incluido en Starter', 'Señales cuando el servicio esté disponible', 'Notas sobre metodología de señales'], business: ['Todo lo incluido en Professional', 'Herramientas de análisis y rendimiento', 'Biblioteca metodológica'], enterprise: ['Todo lo incluido en Business', 'Onboarding prioritario', 'Canal de soporte directo'] },
  },
  fr: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'Accès à la plateforme, au tableau de bord et à l’intégration.', professional: 'Accès plateforme et signaux lorsque le service est disponible.', business: 'Accès aux signaux, analyses et outils méthodologiques.', enterprise: 'Outils en accès anticipé, intégration prioritaire et assistance directe.' },
    features: { starter: ['Accès au tableau de bord', 'Informations de marché', 'Assistance à l’intégration', 'Connexion fournisseur démo ou en lecture seule'], professional: ['Tout ce qui est inclus dans Starter', 'Signaux lorsque le service est disponible', 'Notes sur la méthodologie des signaux'], business: ['Tout ce qui est inclus dans Professional', 'Outils d’analyse et de performance', 'Bibliothèque méthodologique'], enterprise: ['Tout ce qui est inclus dans Business', 'Intégration prioritaire', 'Canal d’assistance directe'] },
  },
  de: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'Plattform-, Dashboard- und Onboarding-Zugang.', professional: 'Plattformzugang plus Signale, sofern der Dienst verfügbar ist.', business: 'Signalzugang plus Analyse- und Methodiktools.', enterprise: 'Frühzugangstools, priorisiertes Onboarding und direkter Support.' },
    features: { starter: ['Dashboard-Zugang', 'Markteinblicke', 'Onboarding-Support', 'Demo- oder Nur-Lese-Verbindung zum Anbieter'], professional: ['Alles aus Starter', 'Signale, wenn der Dienst verfügbar ist', 'Hinweise zur Signalmethodik'], business: ['Alles aus Professional', 'Analyse- und Performance-Tools', 'Methodikbibliothek'], enterprise: ['Alles aus Business', 'Priorisiertes Onboarding', 'Direkter Supportkanal'] },
  },
  ru: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'Доступ к платформе, панели и сопровождению при запуске.', professional: 'Доступ к платформе и сигналам, когда сервис доступен.', business: 'Доступ к сигналам, аналитике и методическим инструментам.', enterprise: 'Инструменты раннего доступа, приоритетное подключение и прямая поддержка.' },
    features: { starter: ['Доступ к панели', 'Обзор рынка', 'Помощь при подключении', 'Демо-подключение или режим только чтения'], professional: ['Всё из Starter', 'Сигналы при доступности сервиса', 'Материалы о методике сигналов'], business: ['Всё из Professional', 'Инструменты аналитики и эффективности', 'Библиотека методик'], enterprise: ['Всё из Business', 'Приоритетное подключение', 'Прямой канал поддержки'] },
  },
  zh: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: '平台、仪表板和引导服务访问。', professional: '平台访问，并在信号服务可用时提供信号。', business: '信号访问以及分析和方法工具。', enterprise: '提前访问工具、优先引导和直接支持。' },
    features: { starter: ['仪表板访问', '市场洞察', '引导支持', '模拟或只读提供商连接'], professional: ['包含 Starter 的全部内容', '信号服务可用时提供信号', '信号方法说明'], business: ['包含 Professional 的全部内容', '分析与绩效工具', '方法资料库'], enterprise: ['包含 Business 的全部内容', '优先引导', '直接支持渠道'] },
  },
  ja: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'プラットフォーム、ダッシュボード、導入サポートへのアクセス。', professional: 'プラットフォームアクセスに加え、サービス提供時のシグナル。', business: 'シグナル、分析、手法ツールへのアクセス。', enterprise: '先行アクセスツール、優先オンボーディング、直接サポート。' },
    features: { starter: ['ダッシュボードアクセス', '市場インサイト', '導入サポート', 'デモまたは読み取り専用の接続'], professional: ['Starter の全内容', 'サービス提供時のシグナル', 'シグナル手法の資料'], business: ['Professional の全内容', '分析とパフォーマンスツール', '手法ライブラリ'], enterprise: ['Business の全内容', '優先オンボーディング', '直接サポート窓口'] },
  },
  ar: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'الوصول إلى المنصة ولوحة التحكم ودعم الإعداد.', professional: 'الوصول إلى المنصة والإشارات عند توفر الخدمة.', business: 'الوصول إلى الإشارات والتحليلات وأدوات المنهجية.', enterprise: 'أدوات الوصول المبكر وإعداد ذو أولوية ودعم مباشر.' },
    features: { starter: ['الوصول إلى لوحة التحكم', 'معلومات السوق', 'دعم الإعداد', 'اتصال تجريبي أو للقراءة فقط'], professional: ['كل ما في Starter', 'إشارات عند توفر الخدمة', 'ملاحظات منهجية الإشارات'], business: ['كل ما في Professional', 'أدوات التحليل والأداء', 'مكتبة المنهجية'], enterprise: ['كل ما في Business', 'إعداد ذو أولوية', 'قناة دعم مباشر'] },
  },
  he: {
    names: { starter: 'Starter', professional: 'Professional', business: 'Business', enterprise: 'Enterprise' },
    descriptions: { starter: 'גישה לפלטפורמה, ללוח הבקרה ולסיוע בהצטרפות.', professional: 'גישה לפלטפורמה ולאותות כאשר השירות זמין.', business: 'גישה לאותות, לניתוח ולכלי מתודולוגיה.', enterprise: 'כלי גישה מוקדמת, הצטרפות בעדיפות ותמיכה ישירה.' },
    features: { starter: ['גישה ללוח הבקרה', 'תובנות שוק', 'תמיכה בהצטרפות', 'חיבור ספק להדגמה או לקריאה בלבד'], professional: ['כל מה שכלול בתוכנית Starter', 'אותות כאשר השירות זמין', 'הערות על מתודולוגיית האותות'], business: ['כל מה שכלול בתוכנית Professional', 'כלי ניתוח וביצועים', 'ספריית מתודולוגיה'], enterprise: ['כל מה שכלול בתוכנית Business', 'הצטרפות בעדיפות', 'ערוץ תמיכה ישיר'] },
  },
};

/** Plan copy for a locale, falling back to English. */
export function getPlanCopy(lang: string): PlanCopy {
  return PLAN_COPY[lang] ?? PLAN_COPY.en;
}
