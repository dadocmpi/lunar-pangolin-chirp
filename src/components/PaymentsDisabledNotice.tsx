import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const copy: Record<string, { title: string; detail: string; next: string; plans: string }> = {
  en: { title: 'Checkout is unavailable in this build', detail: 'For a separate test environment, configure VITE_PAYMENTS_APPROVED=true and VITE_TEST_PAYMENT_MODE=true in the frontend build, plus TEST_PAYMENT_MODE=true as a Supabase Edge Function secret. Keep live payment keys out of this environment. No payment action has been performed.', next: 'After configuration, deploy the test build and confirm the test payment methods in checkout configuration.', plans: 'View plans' },
  pt: { title: 'Checkout indisponível nesta versão', detail: 'Para um ambiente de teste separado, configure VITE_PAYMENTS_APPROVED=true e VITE_TEST_PAYMENT_MODE=true no build do frontend, além de TEST_PAYMENT_MODE=true como secret das Edge Functions do Supabase. Não coloque chaves de pagamento live neste ambiente. Nenhum pagamento foi iniciado.', next: 'Depois da configuração, publique o build de teste e confirme os métodos de teste na configuração do checkout.', plans: 'Ver planos' },
  it: { title: 'Checkout non disponibile in questa build', detail: 'Per un ambiente di test separato, configura VITE_PAYMENTS_APPROVED=true e VITE_TEST_PAYMENT_MODE=true nella build frontend, oltre a TEST_PAYMENT_MODE=true come secret delle Edge Function Supabase. Non inserire chiavi di pagamento live in questo ambiente. Non è stato eseguito alcun pagamento.', next: 'Dopo la configurazione, pubblica la build di test e verifica i metodi di test nella configurazione del checkout.', plans: 'Vedi i piani' },
  es: { title: 'Checkout no disponible en esta compilación', detail: 'Para un entorno de prueba separado, configura VITE_PAYMENTS_APPROVED=true y VITE_TEST_PAYMENT_MODE=true en la compilación del frontend, además de TEST_PAYMENT_MODE=true como secreto de las Edge Functions de Supabase. No incluyas claves de pago live en este entorno. No se ha iniciado ningún pago.', next: 'Después de configurar, despliega la compilación de prueba y confirma los métodos de prueba en la configuración del checkout.', plans: 'Ver planes' },
  fr: { title: 'Paiement indisponible dans cette version', detail: 'Pour un environnement de test séparé, configurez VITE_PAYMENTS_APPROVED=true et VITE_TEST_PAYMENT_MODE=true dans la build frontend, ainsi que TEST_PAYMENT_MODE=true comme secret des Edge Functions Supabase. N’ajoutez pas de clés de paiement live à cet environnement. Aucun paiement n’a été lancé.', next: 'Après configuration, déployez la build de test et vérifiez les moyens de test dans la configuration du checkout.', plans: 'Voir les offres' },
  de: { title: 'Checkout in diesem Build nicht verfügbar', detail: 'Für eine separate Testumgebung müssen VITE_PAYMENTS_APPROVED=true und VITE_TEST_PAYMENT_MODE=true im Frontend-Build sowie TEST_PAYMENT_MODE=true als Supabase-Edge-Function-Secret gesetzt sein. Keine Live-Zahlungsschlüssel in dieser Umgebung verwenden. Es wurde keine Zahlung gestartet.', next: 'Nach der Konfiguration den Test-Build bereitstellen und die Test-Zahlungsmethoden in der Checkout-Konfiguration prüfen.', plans: 'Pläne ansehen' },
  ru: { title: 'Оплата недоступна в этой сборке', detail: 'Для отдельной тестовой среды задайте VITE_PAYMENTS_APPROVED=true и VITE_TEST_PAYMENT_MODE=true в сборке frontend, а также TEST_PAYMENT_MODE=true как secret Supabase Edge Functions. Не добавляйте live-ключи оплаты в эту среду. Платёж не запускался.', next: 'После настройки разверните тестовую сборку и проверьте тестовые способы оплаты в конфигурации checkout.', plans: 'Тарифы' },
  zh: { title: '此构建版本无法结账', detail: '如需单独的测试环境，请在前端构建中配置 VITE_PAYMENTS_APPROVED=true 和 VITE_TEST_PAYMENT_MODE=true，并将 TEST_PAYMENT_MODE=true 配置为 Supabase Edge Function secret。不要在此环境中使用 live 支付密钥。未发起任何付款。', next: '配置后部署测试构建，并在 checkout 配置中确认测试支付方式。', plans: '查看方案' },
  ja: { title: 'このビルドではチェックアウトを利用できません', detail: '独立したテスト環境では、フロントエンドビルドに VITE_PAYMENTS_APPROVED=true と VITE_TEST_PAYMENT_MODE=true を設定し、Supabase Edge Function secret に TEST_PAYMENT_MODE=true を設定してください。この環境に live 決済キーを入れないでください。決済は開始されていません。', next: '設定後、テストビルドをデプロイし、checkout 設定でテスト決済方法を確認してください。', plans: 'プランを見る' },
  ar: { title: 'الدفع غير متاح في هذه النسخة', detail: 'لبيئة اختبار منفصلة، اضبط VITE_PAYMENTS_APPROVED=true وVITE_TEST_PAYMENT_MODE=true في بناء الواجهة، واضبط TEST_PAYMENT_MODE=true كسِرّ لـ Supabase Edge Functions. لا تضع مفاتيح الدفع الحية في هذه البيئة. لم تبدأ أي عملية دفع.', next: 'بعد الإعداد، انشر بناء الاختبار وتحقق من وسائل الدفع التجريبية في إعدادات checkout.', plans: 'عرض الخطط' },
  he: { title: 'התשלום אינו זמין בגרסה זו', detail: 'לסביבת בדיקה נפרדת, יש להגדיר VITE_PAYMENTS_APPROVED=true ו-VITE_TEST_PAYMENT_MODE=true בבניית ה-frontend, וכן TEST_PAYMENT_MODE=true כ-secret של Supabase Edge Functions. אין להוסיף מפתחות תשלום live לסביבה זו. לא התחיל תשלום.', next: 'לאחר ההגדרה, פרוס את גרסת הבדיקה ואמת את אמצעי התשלום לבדיקה בהגדרות checkout.', plans: 'צפייה בתוכניות' },
};

const cardSetupLabel: Record<string, string> = { en: 'Card test setup also requires:', pt: 'A configuração de teste do cartão também exige:', it: 'La configurazione del test carta richiede inoltre:', es: 'La configuración de prueba de tarjeta también requiere:', fr: 'La configuration de test par carte nécessite aussi :', de: 'Für Kartentests ist außerdem erforderlich:', ru: 'Для тестирования карт также нужны:', zh: '卡支付测试还需要：', ja: 'カード決済テストには次も必要です：', ar: 'يتطلب اختبار البطاقات أيضاً:', he: 'בדיקת תשלום בכרטיס דורשת גם:' };
const cardSetup = 'STRIPE_SECRET_KEY (test key), STRIPE_SUCCESS_URL, STRIPE_CANCEL_URL, STRIPE_PRICE_STARTER_USD, STRIPE_PRICE_PROFESSIONAL_USD, STRIPE_PRICE_BUSINESS_USD, STRIPE_PRICE_ENTERPRISE_USD';

export const PaymentsDisabledNotice = () => {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];
  const text = copy[lang] || copy.en;

  return <section className="space-y-5 border border-yellow-700/50 bg-yellow-950/15 p-6 text-slate-200">
    <div className="flex items-start gap-4">
      <ShieldAlert size={22} className="mt-0.5 shrink-0 text-yellow-400" aria-hidden="true" />
      <div className="space-y-3">
        <h2 className="font-serif text-[28px] font-bold text-white md:text-[36px]">{text.title}</h2>
        <p className="text-[16px] leading-7">{text.detail}</p>
        <p className="text-[14px] leading-6 text-slate-300">{text.next}</p>
        <p className="text-[14px] leading-6 text-slate-300">{cardSetupLabel[lang] || cardSetupLabel.en} <code className="break-words text-white">{cardSetup}</code></p>
      </div>
    </div>
    <div className="flex justify-end border-t border-white/10 pt-4">
      <Link to="/#plans" className="inline-flex min-h-11 items-center border border-white/30 px-5 text-[14px] font-semibold hover:border-[#D4AF37] hover:text-[#D4AF37]">{text.plans}</Link>
    </div>
  </section>;
};

export default PaymentsDisabledNotice;
