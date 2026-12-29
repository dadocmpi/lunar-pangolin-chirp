import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PLAN_PRICING, formatUsd, isKnownPlanKey, normalizePlanKey } from '@/lib/plans';

interface Copy {
  title: string;
  detail: string;
  next: string;
  plans: string;
  request: string;
  requestPlan: string;
  plan: string;
  perMonth: string;
}

const copy: Record<string, Copy> = {
  en: { title: 'Online checkout is not open yet', detail: 'Braxel is not accepting payments on this website right now. Your plan and price are shown for reference only; nothing is charged.', next: 'Request access and our team will confirm availability, billing and the next steps by email.', plans: 'View plans', request: 'Request access', requestPlan: 'Request this plan', plan: 'Selected plan', perMonth: 'per month' },
  pt: { title: 'O checkout online ainda não está aberto', detail: 'A Braxel não está a aceitar pagamentos neste site neste momento. O seu plano e preço são apenas informativos; nada é cobrado.', next: 'Solicite acesso e a nossa equipa confirma disponibilidade, faturação e próximos passos por e-mail.', plans: 'Ver planos', request: 'Solicitar acesso', requestPlan: 'Solicitar este plano', plan: 'Plano selecionado', perMonth: 'por mês' },
  it: { title: 'Il checkout online non è ancora aperto', detail: 'Braxel non accetta pagamenti su questo sito in questo momento. Piano e prezzo sono solo indicativi; non viene addebitato nulla.', next: 'Richiedi l’accesso e il nostro team confermerà disponibilità, fatturazione e prossimi passi via email.', plans: 'Vedi i piani', request: 'Richiedi accesso', requestPlan: 'Richiedi questo piano', plan: 'Piano selezionato', perMonth: 'al mese' },
  es: { title: 'El pago en línea aún no está abierto', detail: 'Braxel no acepta pagos en este sitio en este momento. El plan y el precio se muestran solo como referencia; no se cobra nada.', next: 'Solicita acceso y nuestro equipo confirmará disponibilidad, facturación y próximos pasos por correo electrónico.', plans: 'Ver planes', request: 'Solicitar acceso', requestPlan: 'Solicitar este plan', plan: 'Plan seleccionado', perMonth: 'al mes' },
  fr: { title: 'Le paiement en ligne n’est pas encore ouvert', detail: 'Braxel n’accepte pas de paiement sur ce site pour le moment. Le plan et le prix sont indiqués à titre informatif ; rien n’est débité.', next: 'Demandez l’accès et notre équipe confirmera la disponibilité, la facturation et les prochaines étapes par e-mail.', plans: 'Voir les offres', request: 'Demander l’accès', requestPlan: 'Demander cette offre', plan: 'Offre sélectionnée', perMonth: 'par mois' },
  de: { title: 'Der Online-Checkout ist noch nicht geöffnet', detail: 'Braxel nimmt auf dieser Website derzeit keine Zahlungen an. Plan und Preis dienen nur zur Information; es wird nichts belastet.', next: 'Fragen Sie den Zugang an; unser Team bestätigt Verfügbarkeit, Abrechnung und die nächsten Schritte per E-Mail.', plans: 'Pläne ansehen', request: 'Zugang anfragen', requestPlan: 'Diesen Plan anfragen', plan: 'Gewählter Plan', perMonth: 'pro Monat' },
  ru: { title: 'Онлайн-оплата пока не открыта', detail: 'Braxel сейчас не принимает платежи на этом сайте. Тариф и цена показаны только для справки; списание не производится.', next: 'Запросите доступ — наша команда подтвердит доступность, оплату и следующие шаги по электронной почте.', plans: 'Тарифы', request: 'Запросить доступ', requestPlan: 'Запросить этот тариф', plan: 'Выбранный тариф', perMonth: 'в месяц' },
  zh: { title: '在线结账尚未开放', detail: 'Braxel 目前不在本网站接受付款。方案和价格仅作参考，不会产生任何扣款。', next: '请申请访问，我们的团队将通过电子邮件确认可用性、计费和后续步骤。', plans: '查看方案', request: '申请访问', requestPlan: '申请此方案', plan: '已选方案', perMonth: '每月' },
  ja: { title: 'オンライン決済はまだご利用いただけません', detail: 'Braxel は現在このサイトではお支払いを受け付けていません。プランと価格は参考情報であり、請求は発生しません。', next: 'アクセスをご依頼ください。担当チームが空き状況、請求、次の手順をメールでご案内します。', plans: 'プランを見る', request: 'アクセスを依頼', requestPlan: 'このプランを依頼', plan: '選択中のプラン', perMonth: '月額' },
  ar: { title: 'الدفع عبر الإنترنت غير متاح بعد', detail: 'لا تقبل Braxel المدفوعات على هذا الموقع حالياً. الخطة والسعر للعرض فقط ولا يتم خصم أي مبلغ.', next: 'اطلب الوصول وسيؤكد فريقنا التوفر والفوترة والخطوات التالية عبر البريد الإلكتروني.', plans: 'عرض الخطط', request: 'طلب الوصول', requestPlan: 'طلب هذه الخطة', plan: 'الخطة المحددة', perMonth: 'شهرياً' },
  he: { title: 'התשלום המקוון עדיין אינו פתוח', detail: 'Braxel אינה מקבלת תשלומים באתר זה כעת. התוכנית והמחיר מוצגים לעיון בלבד; לא מתבצע חיוב.', next: 'בקשו גישה והצוות שלנו יאשר זמינות, חיוב והשלבים הבאים בדוא״ל.', plans: 'צפייה בתוכניות', request: 'בקשת גישה', requestPlan: 'בקשת תוכנית זו', plan: 'התוכנית שנבחרה', perMonth: 'לחודש' },
};

interface Props {
  /** Plan id from the URL, if any. Shown with its canonical price. */
  planId?: string | null;
  /** Heading level for the title. Pages use h2 inside a page that has an h1. */
  titleAs?: 'h1' | 'h2';
  /** Inline strip for a page that already explains the status (e.g. /pricing). */
  compact?: boolean;
}

export const PaymentsDisabledNotice = ({ planId = null, titleAs = 'h2', compact = false }: Props) => {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const text = copy[lang] || copy.en;
  const key = normalizePlanKey(planId);
  const plan = isKnownPlanKey(key) ? PLAN_PRICING[key] : null;
  const requestHref = plan
    ? `/contact?topic=access&plan=${encodeURIComponent(key)}`
    : '/contact?topic=access';
  const Title = titleAs;

  if (compact) {
    return <section className="flex items-start gap-3 border border-white/10 bg-white/[0.02] px-4 py-3 text-slate-300">
      <ShieldAlert size={18} className="mt-0.5 shrink-0 text-yellow-400" aria-hidden="true" />
      <div className="space-y-1">
        <Title className="text-[12px] font-bold uppercase tracking-widest text-white">{text.title}</Title>
        <p className="text-[11px] leading-5">{text.detail}</p>
      </div>
    </section>;
  }

  return <section className="space-y-5 border border-yellow-700/50 bg-yellow-950/15 p-6 text-slate-200">
    <div className="flex items-start gap-4">
      <ShieldAlert size={22} className="mt-0.5 shrink-0 text-yellow-400" aria-hidden="true" />
      <div className="space-y-3">
        <Title className="font-serif text-[28px] font-bold text-white md:text-[36px]">{text.title}</Title>
        <p className="text-[16px] leading-7">{text.detail}</p>
        <p className="text-[14px] leading-6 text-slate-300">{text.next}</p>
        {plan && (
          <p className="text-[14px] leading-6 text-slate-300">
            {text.plan}: <span className="font-bold text-white">{plan.name}</span>
            {' — '}
            <span className="font-bold text-white">{formatUsd(plan.monthlyUsd)}</span> {text.perMonth}
          </p>
        )}
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
      <Link to="/#plans" className="inline-flex min-h-11 items-center border border-white/30 px-5 text-[14px] font-semibold hover:border-[#D4AF37] hover:text-[#D4AF37]">{text.plans}</Link>
      <Link to={requestHref} className="inline-flex min-h-11 items-center bg-[#C5A059] px-5 text-[14px] font-semibold text-[#05070A] hover:bg-[#D6B874]">
        {plan ? text.requestPlan : text.request}
      </Link>
    </div>
  </section>;
};

export default PaymentsDisabledNotice;
