// ============================================================================
// Braxel Markets — localized transactional email copy (11 locales).
//
// Pure, dependency-free copy tables. The locale is resolved from the customer's
// stored preference (`user_metadata.language`, set by the app language
// switcher) and falls back to English. No secrets, no money, no invented facts.
//
// Covers the activation emails (operator review statuses + the "account is now
// active" email) and the KYC decision email, in the same 11 locales the site
// ships: en pt it es fr de ru zh ja ar he.
// ============================================================================

export const EMAIL_LOCALES = [
  "en",
  "pt",
  "it",
  "es",
  "fr",
  "de",
  "ru",
  "zh",
  "ja",
  "ar",
  "he",
] as const;

export type EmailLocale = (typeof EMAIL_LOCALES)[number];

export function resolveEmailLocale(value: unknown): EmailLocale {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  const base = raw.split(/[-_]/)[0];
  return (EMAIL_LOCALES as readonly string[]).includes(base)
    ? (base as EmailLocale)
    : "en";
}

export function emailDirection(locale: string): "rtl" | "ltr" {
  const base = (locale || "en").toLowerCase().split(/[-_]/)[0];
  return base === "ar" || base === "he" ? "rtl" : "ltr";
}

export interface EmailUiCopy {
  openDashboard: string;
  firm: string;
  plan: string;
  braxelPackage: string;
  noteFromTeam: string;
  reason: string;
  accountId: string;
  accountStatus: string;
  activationDate: string;
  paymentReference: string;
  support: string;
  amount: string;
  paymentMethod: string;
  statusActive: string;
}

export const EMAIL_UI: Record<EmailLocale, EmailUiCopy> = {
  en: {
    openDashboard: "Open your dashboard",
    firm: "Firm",
    plan: "Plan",
    braxelPackage: "Braxel package",
    noteFromTeam: "Note from our team",
    reason: "Reason",
    accountId: "Account ID",
    accountStatus: "Account status",
    activationDate: "Activation date",
    paymentReference: "Payment reference",
    support: "Support",
    amount: "Amount",
    paymentMethod: "Payment method",
    statusActive: "Active",
  },
  pt: {
    openDashboard: "Abrir o seu painel",
    firm: "Mesa",
    plan: "Plano",
    braxelPackage: "Pacote Braxel",
    noteFromTeam: "Nota da nossa equipa",
    reason: "Motivo",
    accountId: "ID da conta",
    accountStatus: "Estado da conta",
    activationDate: "Data de ativação",
    paymentReference: "Referência de pagamento",
    support: "Suporte",
    amount: "Valor",
    paymentMethod: "Método de pagamento",
    statusActive: "Ativo",
  },
  it: {
    openDashboard: "Apri il tuo pannello",
    firm: "Firm",
    plan: "Piano",
    braxelPackage: "Pacchetto Braxel",
    noteFromTeam: "Nota del nostro team",
    reason: "Motivo",
    accountId: "ID account",
    accountStatus: "Stato dell'account",
    activationDate: "Data di attivazione",
    paymentReference: "Riferimento di pagamento",
    support: "Supporto",
    amount: "Importo",
    paymentMethod: "Metodo di pagamento",
    statusActive: "Attivo",
  },
  es: {
    openDashboard: "Abrir tu panel",
    firm: "Firm",
    plan: "Plan",
    braxelPackage: "Paquete Braxel",
    noteFromTeam: "Nota de nuestro equipo",
    reason: "Motivo",
    accountId: "ID de la cuenta",
    accountStatus: "Estado de la cuenta",
    activationDate: "Fecha de activación",
    paymentReference: "Referencia de pago",
    support: "Soporte",
    amount: "Importe",
    paymentMethod: "Método de pago",
    statusActive: "Activo",
  },
  fr: {
    openDashboard: "Ouvrir votre tableau de bord",
    firm: "Firm",
    plan: "Forfait",
    braxelPackage: "Formule Braxel",
    noteFromTeam: "Note de notre équipe",
    reason: "Motif",
    accountId: "ID du compte",
    accountStatus: "Statut du compte",
    activationDate: "Date d'activation",
    paymentReference: "Référence de paiement",
    support: "Support",
    amount: "Montant",
    paymentMethod: "Moyen de paiement",
    statusActive: "Actif",
  },
  de: {
    openDashboard: "Dashboard öffnen",
    firm: "Firm",
    plan: "Tarif",
    braxelPackage: "Braxel-Paket",
    noteFromTeam: "Hinweis unseres Teams",
    reason: "Grund",
    accountId: "Konto-ID",
    accountStatus: "Kontostatus",
    activationDate: "Aktivierungsdatum",
    paymentReference: "Zahlungsreferenz",
    support: "Support",
    amount: "Betrag",
    paymentMethod: "Zahlungsmethode",
    statusActive: "Aktiv",
  },
  ru: {
    openDashboard: "Открыть панель",
    firm: "Фирма",
    plan: "Тариф",
    braxelPackage: "Пакет Braxel",
    noteFromTeam: "Примечание нашей команды",
    reason: "Причина",
    accountId: "ID счёта",
    accountStatus: "Статус счёта",
    activationDate: "Дата активации",
    paymentReference: "Идентификатор платежа",
    support: "Поддержка",
    amount: "Сумма",
    paymentMethod: "Способ оплаты",
    statusActive: "Активен",
  },
  zh: {
    openDashboard: "打开控制台",
    firm: "公司",
    plan: "方案",
    braxelPackage: "Braxel 套餐",
    noteFromTeam: "团队备注",
    reason: "原因",
    accountId: "账户 ID",
    accountStatus: "账户状态",
    activationDate: "激活日期",
    paymentReference: "付款参考号",
    support: "支持",
    amount: "金额",
    paymentMethod: "付款方式",
    statusActive: "有效",
  },
  ja: {
    openDashboard: "ダッシュボードを開く",
    firm: "ファーム",
    plan: "プラン",
    braxelPackage: "Braxel パッケージ",
    noteFromTeam: "チームからのメモ",
    reason: "理由",
    accountId: "アカウント ID",
    accountStatus: "アカウントの状態",
    activationDate: "有効化日",
    paymentReference: "支払い参照番号",
    support: "サポート",
    amount: "金額",
    paymentMethod: "支払い方法",
    statusActive: "有効",
  },
  ar: {
    openDashboard: "افتح لوحة التحكم",
    firm: "الشركة",
    plan: "الخطة",
    braxelPackage: "باقة Braxel",
    noteFromTeam: "ملاحظة من فريقنا",
    reason: "السبب",
    accountId: "معرّف الحساب",
    accountStatus: "حالة الحساب",
    activationDate: "تاريخ التفعيل",
    paymentReference: "مرجع الدفع",
    support: "الدعم",
    amount: "المبلغ",
    paymentMethod: "طريقة الدفع",
    statusActive: "نشط",
  },
  he: {
    openDashboard: "פתח את לוח הבקרה",
    firm: "חברה",
    plan: "תוכנית",
    braxelPackage: "חבילת Braxel",
    noteFromTeam: "הערה מהצוות שלנו",
    reason: "סיבה",
    accountId: "מזהה חשבון",
    accountStatus: "סטטוס חשבון",
    activationDate: "תאריך הפעלה",
    paymentReference: "אסמכתת תשלום",
    support: "תמיכה",
    amount: "סכום",
    paymentMethod: "אמצעי תשלום",
    statusActive: "פעיל",
  },
};

export interface EmailMessageCopy {
  subject: string;
  heading: string;
  body: string;
}

export type ActivationEmailStatus =
  | "pending"
  | "in_review"
  | "info_requested"
  | "approved"
  | "rejected"
  | "suspended"
  | "disconnected";

export const ACTIVATION_STATUS_EMAILS: Record<
  EmailLocale,
  Record<ActivationEmailStatus, EmailMessageCopy>
> = {
  en: {
    pending: {
      subject: "Activation request received — Braxel Markets",
      heading: "Activation request received",
      body: "We received your activation request. We will review it shortly.",
    },
    in_review: {
      subject: "Activation in review — Braxel Markets",
      heading: "Activation in review",
      body: "Your activation request is being reviewed by our team.",
    },
    info_requested: {
      subject: "More information needed — Braxel Markets",
      heading: "We need more information",
      body:
        "To complete your activation we need additional information. See the note below and update your request in the dashboard.",
    },
    approved: {
      subject: "Activation approved — Braxel Markets",
      heading: "Activation approved",
      body:
        "Your activation has been approved and your signals plan is active. In the dashboard you will find the next steps to connect your execution tool.",
    },
    rejected: {
      subject: "Activation declined — Braxel Markets",
      heading: "Activation declined",
      body:
        "Your activation request was declined. See the note below and, if applicable, submit a new request from the dashboard.",
    },
    suspended: {
      subject: "Account link suspended — Braxel Markets",
      heading: "Account link suspended",
      body:
        "Your account link has been suspended. See the note below and contact support for more details.",
    },
    disconnected: {
      subject: "Account link disconnected — Braxel Markets",
      heading: "Account link disconnected",
      body:
        "Your account link has been disconnected. If you still have a confirmed payment, you can submit a new request from the dashboard.",
    },
  },
  pt: {
    pending: {
      subject: "Pedido de ativação recebido — Braxel Markets",
      heading: "Pedido de ativação recebido",
      body: "Recebemos o seu pedido de ativação. Vamos analisá-lo em breve.",
    },
    in_review: {
      subject: "Ativação em análise — Braxel Markets",
      heading: "Ativação em análise",
      body: "O seu pedido de ativação está a ser analisado pela nossa equipa.",
    },
    info_requested: {
      subject: "Faltam informações — Braxel Markets",
      heading: "Precisamos de mais informações",
      body:
        "Para concluir a sua ativação precisamos de informações adicionais. Veja a nota abaixo e atualize o seu pedido no painel.",
    },
    approved: {
      subject: "Ativação aprovada — Braxel Markets",
      heading: "Ativação aprovada",
      body:
        "A sua ativação foi aprovada e o seu plano de sinais está ativo. No painel encontrará os próximos passos para ligar a sua ferramenta de execução.",
    },
    rejected: {
      subject: "Ativação recusada — Braxel Markets",
      heading: "Ativação recusada",
      body:
        "O seu pedido de ativação foi recusado. Veja a nota abaixo e, se aplicável, envie um novo pedido a partir do painel.",
    },
    suspended: {
      subject: "Ligação à conta suspensa — Braxel Markets",
      heading: "Ligação à conta suspensa",
      body:
        "A ligação à sua conta foi suspensa. Veja a nota abaixo e contacte o suporte para mais detalhes.",
    },
    disconnected: {
      subject: "Ligação à conta desligada — Braxel Markets",
      heading: "Ligação à conta desligada",
      body:
        "A ligação à sua conta foi desligada. Se ainda tiver um pagamento confirmado, pode enviar um novo pedido a partir do painel.",
    },
  },
  it: {
    pending: {
      subject: "Richiesta di attivazione ricevuta — Braxel Markets",
      heading: "Richiesta di attivazione ricevuta",
      body:
        "Abbiamo ricevuto la tua richiesta di attivazione. La esamineremo a breve.",
    },
    in_review: {
      subject: "Attivazione in revisione — Braxel Markets",
      heading: "Attivazione in revisione",
      body: "La tua richiesta di attivazione è in revisione da parte del nostro team.",
    },
    info_requested: {
      subject: "Servono più informazioni — Braxel Markets",
      heading: "Ci servono più informazioni",
      body:
        "Per completare l'attivazione ci servono informazioni aggiuntive. Leggi la nota qui sotto e aggiorna la richiesta nel pannello.",
    },
    approved: {
      subject: "Attivazione approvata — Braxel Markets",
      heading: "Attivazione approvata",
      body:
        "La tua attivazione è stata approvata e il tuo piano segnali è attivo. Nel pannello troverai i prossimi passi per collegare il tuo strumento di esecuzione.",
    },
    rejected: {
      subject: "Attivazione rifiutata — Braxel Markets",
      heading: "Attivazione rifiutata",
      body:
        "La tua richiesta di attivazione è stata rifiutata. Leggi la nota qui sotto e, se applicabile, invia una nuova richiesta dal pannello.",
    },
    suspended: {
      subject: "Collegamento dell'account sospeso — Braxel Markets",
      heading: "Collegamento dell'account sospeso",
      body:
        "Il collegamento del tuo account è stato sospeso. Leggi la nota qui sotto e contatta il supporto per maggiori dettagli.",
    },
    disconnected: {
      subject: "Collegamento dell'account scollegato — Braxel Markets",
      heading: "Collegamento dell'account scollegato",
      body:
        "Il collegamento del tuo account è stato scollegato. Se hai ancora un pagamento confermato, puoi inviare una nuova richiesta dal pannello.",
    },
  },
  es: {
    pending: {
      subject: "Solicitud de activación recibida — Braxel Markets",
      heading: "Solicitud de activación recibida",
      body:
        "Hemos recibido tu solicitud de activación. La revisaremos en breve.",
    },
    in_review: {
      subject: "Activación en revisión — Braxel Markets",
      heading: "Activación en revisión",
      body: "Nuestro equipo está revisando tu solicitud de activación.",
    },
    info_requested: {
      subject: "Necesitamos más información — Braxel Markets",
      heading: "Necesitamos más información",
      body:
        "Para completar tu activación necesitamos información adicional. Consulta la nota de abajo y actualiza tu solicitud en el panel.",
    },
    approved: {
      subject: "Activación aprobada — Braxel Markets",
      heading: "Activación aprobada",
      body:
        "Tu activación ha sido aprobada y tu plan de señales está activo. En el panel encontrarás los siguientes pasos para conectar tu herramienta de ejecución.",
    },
    rejected: {
      subject: "Activación rechazada — Braxel Markets",
      heading: "Activación rechazada",
      body:
        "Tu solicitud de activación fue rechazada. Consulta la nota de abajo y, si corresponde, envía una nueva solicitud desde el panel.",
    },
    suspended: {
      subject: "Enlace de cuenta suspendido — Braxel Markets",
      heading: "Enlace de cuenta suspendido",
      body:
        "El enlace de tu cuenta ha sido suspendido. Consulta la nota de abajo y contacta con soporte para más detalles.",
    },
    disconnected: {
      subject: "Enlace de cuenta desconectado — Braxel Markets",
      heading: "Enlace de cuenta desconectado",
      body:
        "El enlace de tu cuenta se ha desconectado. Si aún tienes un pago confirmado, puedes enviar una nueva solicitud desde el panel.",
    },
  },
  fr: {
    pending: {
      subject: "Demande d'activation reçue — Braxel Markets",
      heading: "Demande d'activation reçue",
      body:
        "Nous avons reçu votre demande d'activation. Nous l'examinerons sous peu.",
    },
    in_review: {
      subject: "Activation en cours d'examen — Braxel Markets",
      heading: "Activation en cours d'examen",
      body: "Votre demande d'activation est en cours d'examen par notre équipe.",
    },
    info_requested: {
      subject: "Informations complémentaires requises — Braxel Markets",
      heading: "Nous avons besoin d'informations complémentaires",
      body:
        "Pour finaliser votre activation, nous avons besoin d'informations supplémentaires. Consultez la note ci-dessous et mettez à jour votre demande dans le tableau de bord.",
    },
    approved: {
      subject: "Activation approuvée — Braxel Markets",
      heading: "Activation approuvée",
      body:
        "Votre activation a été approuvée et votre offre de signaux est active. Dans le tableau de bord, vous trouverez les prochaines étapes pour connecter votre outil d'exécution.",
    },
    rejected: {
      subject: "Activation refusée — Braxel Markets",
      heading: "Activation refusée",
      body:
        "Votre demande d'activation a été refusée. Consultez la note ci-dessous et, le cas échéant, soumettez une nouvelle demande depuis le tableau de bord.",
    },
    suspended: {
      subject: "Liaison de compte suspendue — Braxel Markets",
      heading: "Liaison de compte suspendue",
      body:
        "La liaison de votre compte a été suspendue. Consultez la note ci-dessous et contactez le support pour plus de détails.",
    },
    disconnected: {
      subject: "Liaison de compte déconnectée — Braxel Markets",
      heading: "Liaison de compte déconnectée",
      body:
        "La liaison de votre compte a été déconnectée. Si vous avez toujours un paiement confirmé, vous pouvez soumettre une nouvelle demande depuis le tableau de bord.",
    },
  },
  de: {
    pending: {
      subject: "Aktivierungsanfrage erhalten — Braxel Markets",
      heading: "Aktivierungsanfrage erhalten",
      body:
        "Wir haben Ihre Aktivierungsanfrage erhalten und prüfen sie in Kürze.",
    },
    in_review: {
      subject: "Aktivierung in Prüfung — Braxel Markets",
      heading: "Aktivierung in Prüfung",
      body: "Ihre Aktivierungsanfrage wird von unserem Team geprüft.",
    },
    info_requested: {
      subject: "Weitere Informationen erforderlich — Braxel Markets",
      heading: "Wir benötigen weitere Informationen",
      body:
        "Um Ihre Aktivierung abzuschließen, benötigen wir zusätzliche Informationen. Lesen Sie den Hinweis unten und aktualisieren Sie Ihre Anfrage im Dashboard.",
    },
    approved: {
      subject: "Aktivierung genehmigt — Braxel Markets",
      heading: "Aktivierung genehmigt",
      body:
        "Ihre Aktivierung wurde genehmigt und Ihr Signal-Tarif ist aktiv. Im Dashboard finden Sie die nächsten Schritte zum Verbinden Ihres Ausführungstools.",
    },
    rejected: {
      subject: "Aktivierung abgelehnt — Braxel Markets",
      heading: "Aktivierung abgelehnt",
      body:
        "Ihre Aktivierungsanfrage wurde abgelehnt. Lesen Sie den Hinweis unten und senden Sie ggf. eine neue Anfrage über das Dashboard.",
    },
    suspended: {
      subject: "Kontoverknüpfung gesperrt — Braxel Markets",
      heading: "Kontoverknüpfung gesperrt",
      body:
        "Ihre Kontoverknüpfung wurde gesperrt. Lesen Sie den Hinweis unten und kontaktieren Sie den Support für weitere Details.",
    },
    disconnected: {
      subject: "Kontoverknüpfung getrennt — Braxel Markets",
      heading: "Kontoverknüpfung getrennt",
      body:
        "Ihre Kontoverknüpfung wurde getrennt. Wenn Sie weiterhin eine bestätigte Zahlung haben, können Sie über das Dashboard eine neue Anfrage senden.",
    },
  },
  ru: {
    pending: {
      subject: "Заявка на активацию получена — Braxel Markets",
      heading: "Заявка на активацию получена",
      body: "Мы получили вашу заявку на активацию. Мы скоро её рассмотрим.",
    },
    in_review: {
      subject: "Активация на рассмотрении — Braxel Markets",
      heading: "Активация на рассмотрении",
      body: "Наша команда рассматривает вашу заявку на активацию.",
    },
    info_requested: {
      subject: "Нужна дополнительная информация — Braxel Markets",
      heading: "Нужна дополнительная информация",
      body:
        "Чтобы завершить активацию, нам нужна дополнительная информация. См. примечание ниже и обновите заявку в панели.",
    },
    approved: {
      subject: "Активация одобрена — Braxel Markets",
      heading: "Активация одобрена",
      body:
        "Ваша активация одобрена, и ваш тариф сигналов активен. В панели вы найдёте дальнейшие шаги для подключения инструмента исполнения.",
    },
    rejected: {
      subject: "Активация отклонена — Braxel Markets",
      heading: "Активация отклонена",
      body:
        "Ваша заявка на активацию отклонена. См. примечание ниже и, если применимо, отправьте новую заявку из панели.",
    },
    suspended: {
      subject: "Привязка счёта приостановлена — Braxel Markets",
      heading: "Привязка счёта приостановлена",
      body:
        "Привязка вашего счёта приостановлена. См. примечание ниже и свяжитесь с поддержкой для подробностей.",
    },
    disconnected: {
      subject: "Привязка счёта отключена — Braxel Markets",
      heading: "Привязка счёта отключена",
      body:
        "Привязка вашего счёта отключена. Если у вас есть подтверждённый платёж, вы можете отправить новую заявку из панели.",
    },
  },
  zh: {
    pending: {
      subject: "已收到激活申请 — Braxel Markets",
      heading: "已收到激活申请",
      body: "我们已收到您的激活申请，将尽快审核。",
    },
    in_review: {
      subject: "激活审核中 — Braxel Markets",
      heading: "激活审核中",
      body: "我们的团队正在审核您的激活申请。",
    },
    info_requested: {
      subject: "需要补充信息 — Braxel Markets",
      heading: "我们需要更多信息",
      body: "为完成激活，我们需要补充信息。请查看下方备注，并在控制台更新您的申请。",
    },
    approved: {
      subject: "激活已批准 — Braxel Markets",
      heading: "激活已批准",
      body:
        "您的激活已获批准，信号方案已生效。在控制台中可以看到连接执行工具的后续步骤。",
    },
    rejected: {
      subject: "激活未通过 — Braxel Markets",
      heading: "激活未通过",
      body: "您的激活申请未通过。请查看下方备注，如适用，可在控制台重新提交申请。",
    },
    suspended: {
      subject: "账户连接已暂停 — Braxel Markets",
      heading: "账户连接已暂停",
      body: "您的账户连接已被暂停。请查看下方备注并联系支持了解详情。",
    },
    disconnected: {
      subject: "账户连接已断开 — Braxel Markets",
      heading: "账户连接已断开",
      body:
        "您的账户连接已断开。如果您仍有已确认的付款，可以在控制台提交新的申请。",
    },
  },
  ja: {
    pending: {
      subject: "有効化リクエストを受け付けました — Braxel Markets",
      heading: "有効化リクエストを受け付けました",
      body: "有効化リクエストを受け付けました。まもなく確認します。",
    },
    in_review: {
      subject: "有効化を確認中です — Braxel Markets",
      heading: "有効化を確認中です",
      body: "お客様の有効化リクエストをチームが確認しています。",
    },
    info_requested: {
      subject: "追加情報が必要です — Braxel Markets",
      heading: "追加情報が必要です",
      body:
        "有効化を完了するため、追加情報が必要です。下のメモを確認し、ダッシュボードでリクエストを更新してください。",
    },
    approved: {
      subject: "有効化が承認されました — Braxel Markets",
      heading: "有効化が承認されました",
      body:
        "有効化が承認され、シグナルプランが有効になりました。実行ツールを接続する次の手順はダッシュボードで確認できます。",
    },
    rejected: {
      subject: "有効化が却下されました — Braxel Markets",
      heading: "有効化が却下されました",
      body:
        "有効化リクエストは却下されました。下のメモを確認し、必要に応じてダッシュボードから新しいリクエストを送信してください。",
    },
    suspended: {
      subject: "アカウント連携が停止されました — Braxel Markets",
      heading: "アカウント連携が停止されました",
      body:
        "アカウント連携が停止されました。下のメモを確認し、詳細はサポートまでお問い合わせください。",
    },
    disconnected: {
      subject: "アカウント連携が切断されました — Braxel Markets",
      heading: "アカウント連携が切断されました",
      body:
        "アカウント連携が切断されました。確認済みの支払いがある場合は、ダッシュボードから新しいリクエストを送信できます。",
    },
  },
  ar: {
    pending: {
      subject: "تم استلام طلب التفعيل — Braxel Markets",
      heading: "تم استلام طلب التفعيل",
      body: "لقد استلمنا طلب التفعيل الخاص بك. سنراجعه قريبًا.",
    },
    in_review: {
      subject: "التفعيل قيد المراجعة — Braxel Markets",
      heading: "التفعيل قيد المراجعة",
      body: "يقوم فريقنا بمراجعة طلب التفعيل الخاص بك.",
    },
    info_requested: {
      subject: "مطلوب معلومات إضافية — Braxel Markets",
      heading: "نحتاج إلى معلومات إضافية",
      body:
        "لإكمال التفعيل نحتاج إلى معلومات إضافية. راجع الملاحظة أدناه وحدّث طلبك في لوحة التحكم.",
    },
    approved: {
      subject: "تمت الموافقة على التفعيل — Braxel Markets",
      heading: "تمت الموافقة على التفعيل",
      body:
        "تمت الموافقة على تفعيلك وخطة الإشارات الخاصة بك نشطة. ستجد في لوحة التحكم الخطوات التالية لربط أداة التنفيذ الخاصة بك.",
    },
    rejected: {
      subject: "تم رفض التفعيل — Braxel Markets",
      heading: "تم رفض التفعيل",
      body:
        "تم رفض طلب التفعيل الخاص بك. راجع الملاحظة أدناه، وإن أمكن، أرسل طلبًا جديدًا من لوحة التحكم.",
    },
    suspended: {
      subject: "تم تعليق ربط الحساب — Braxel Markets",
      heading: "تم تعليق ربط الحساب",
      body:
        "تم تعليق ربط حسابك. راجع الملاحظة أدناه وتواصل مع الدعم لمزيد من التفاصيل.",
    },
    disconnected: {
      subject: "تم فصل ربط الحساب — Braxel Markets",
      heading: "تم فصل ربط الحساب",
      body:
        "تم فصل ربط حسابك. إذا كان لديك دفعة مؤكدة، يمكنك إرسال طلب جديد من لوحة التحكم.",
    },
  },
  he: {
    pending: {
      subject: "התקבלה בקשת הפעלה — Braxel Markets",
      heading: "התקבלה בקשת הפעלה",
      body: "קיבלנו את בקשת ההפעלה שלך. נבדוק אותה בקרוב.",
    },
    in_review: {
      subject: "ההפעלה בבדיקה — Braxel Markets",
      heading: "ההפעלה בבדיקה",
      body: "הצוות שלנו בודק את בקשת ההפעלה שלך.",
    },
    info_requested: {
      subject: "נדרש מידע נוסף — Braxel Markets",
      heading: "נדרש מידע נוסף",
      body:
        "כדי להשלים את ההפעלה נדרש מידע נוסף. ראה את ההערה למטה ועדכן את הבקשה בלוח הבקרה.",
    },
    approved: {
      subject: "ההפעלה אושרה — Braxel Markets",
      heading: "ההפעלה אושרה",
      body:
        "ההפעלה שלך אושרה ותוכנית האיתותים פעילה. בלוח הבקרה תמצא את הצעדים הבאים לחיבור כלי הביצוע שלך.",
    },
    rejected: {
      subject: "ההפעלה נדחתה — Braxel Markets",
      heading: "ההפעלה נדחתה",
      body:
        "בקשת ההפעלה שלך נדחתה. ראה את ההערה למטה ואם רלוונטי שלח בקשה חדשה מלוח הבקרה.",
    },
    suspended: {
      subject: "קישור החשבון הושעה — Braxel Markets",
      heading: "קישור החשבון הושעה",
      body:
        "קישור החשבון שלך הושעה. ראה את ההערה למטה וצור קשר עם התמיכה לפרטים נוספים.",
    },
    disconnected: {
      subject: "קישור החשבון נותק — Braxel Markets",
      heading: "קישור החשבון נותק",
      body:
        "קישור החשבון שלך נותק. אם יש לך תשלום מאושר, ניתן לשלוח בקשה חדשה מלוח הבקרה.",
    },
  },
};

export const KYC_DECISION_EMAILS: Record<
  EmailLocale,
  { approved: EmailMessageCopy; declined: EmailMessageCopy }
> = {
  en: {
    approved: {
      subject: "Identity verification approved — Braxel Markets",
      heading: "Verification approved",
      body:
        "Your identity verification was approved. You can now request withdrawals from your dashboard.",
    },
    declined: {
      subject: "Identity verification declined — Braxel Markets",
      heading: "Verification declined",
      body:
        "Your identity verification was declined. You can resubmit your documents from the dashboard.",
    },
  },
  pt: {
    approved: {
      subject: "Verificação de identidade aprovada — Braxel Markets",
      heading: "Verificação aprovada",
      body:
        "A sua verificação de identidade foi aprovada. Já pode pedir levantamentos a partir do painel.",
    },
    declined: {
      subject: "Verificação de identidade recusada — Braxel Markets",
      heading: "Verificação recusada",
      body:
        "A sua verificação de identidade foi recusada. Pode reenviar os seus documentos a partir do painel.",
    },
  },
  it: {
    approved: {
      subject: "Verifica dell'identità approvata — Braxel Markets",
      heading: "Verifica approvata",
      body:
        "La tua verifica dell'identità è stata approvata. Ora puoi richiedere prelievi dal pannello.",
    },
    declined: {
      subject: "Verifica dell'identità rifiutata — Braxel Markets",
      heading: "Verifica rifiutata",
      body:
        "La tua verifica dell'identità è stata rifiutata. Puoi inviare di nuovo i documenti dal pannello.",
    },
  },
  es: {
    approved: {
      subject: "Verificación de identidad aprobada — Braxel Markets",
      heading: "Verificación aprobada",
      body:
        "Tu verificación de identidad ha sido aprobada. Ya puedes solicitar retiradas desde el panel.",
    },
    declined: {
      subject: "Verificación de identidad rechazada — Braxel Markets",
      heading: "Verificación rechazada",
      body:
        "Tu verificación de identidad fue rechazada. Puedes volver a enviar tus documentos desde el panel.",
    },
  },
  fr: {
    approved: {
      subject: "Vérification d'identité approuvée — Braxel Markets",
      heading: "Vérification approuvée",
      body:
        "Votre vérification d'identité a été approuvée. Vous pouvez désormais demander des retraits depuis le tableau de bord.",
    },
    declined: {
      subject: "Vérification d'identité refusée — Braxel Markets",
      heading: "Vérification refusée",
      body:
        "Votre vérification d'identité a été refusée. Vous pouvez renvoyer vos documents depuis le tableau de bord.",
    },
  },
  de: {
    approved: {
      subject: "Identitätsprüfung genehmigt — Braxel Markets",
      heading: "Prüfung genehmigt",
      body:
        "Ihre Identitätsprüfung wurde genehmigt. Sie können nun Auszahlungen über das Dashboard anfragen.",
    },
    declined: {
      subject: "Identitätsprüfung abgelehnt — Braxel Markets",
      heading: "Prüfung abgelehnt",
      body:
        "Ihre Identitätsprüfung wurde abgelehnt. Sie können Ihre Dokumente über das Dashboard erneut einreichen.",
    },
  },
  ru: {
    approved: {
      subject: "Проверка личности одобрена — Braxel Markets",
      heading: "Проверка одобрена",
      body:
        "Ваша проверка личности одобрена. Теперь вы можете запросить вывод в панели.",
    },
    declined: {
      subject: "Проверка личности отклонена — Braxel Markets",
      heading: "Проверка отклонена",
      body:
        "Ваша проверка личности отклонена. Вы можете повторно отправить документы в панели.",
    },
  },
  zh: {
    approved: {
      subject: "身份验证已通过 — Braxel Markets",
      heading: "验证已通过",
      body: "您的身份验证已通过。现在可以在控制台申请提现。",
    },
    declined: {
      subject: "身份验证未通过 — Braxel Markets",
      heading: "验证未通过",
      body: "您的身份验证未通过。您可以在控制台重新提交证件。",
    },
  },
  ja: {
    approved: {
      subject: "本人確認が承認されました — Braxel Markets",
      heading: "本人確認が承認されました",
      body:
        "本人確認が承認されました。ダッシュボードから出金を申請できます。",
    },
    declined: {
      subject: "本人確認が却下されました — Braxel Markets",
      heading: "本人確認が却下されました",
      body: "本人確認が却下されました。ダッシュボードから書類を再提出できます。",
    },
  },
  ar: {
    approved: {
      subject: "تمت الموافقة على التحقق من الهوية — Braxel Markets",
      heading: "تمت الموافقة على التحقق",
      body:
        "تمت الموافقة على التحقق من هويتك. يمكنك الآن طلب السحب من لوحة التحكم.",
    },
    declined: {
      subject: "تم رفض التحقق من الهوية — Braxel Markets",
      heading: "تم رفض التحقق",
      body:
        "تم رفض التحقق من هويتك. يمكنك إعادة إرسال مستنداتك من لوحة التحكم.",
    },
  },
  he: {
    approved: {
      subject: "אימות הזהות אושר — Braxel Markets",
      heading: "האימות אושר",
      body: "אימות הזהות שלך אושר. כעת ניתן לבקש משיכות מלוח הבקרה.",
    },
    declined: {
      subject: "אימות הזהות נדחה — Braxel Markets",
      heading: "האימות נדחה",
      body: "אימות הזהות שלך נדחה. ניתן לשלוח שוב את המסמכים מלוח הבקרה.",
    },
  },
};

export interface AccountActivatedCopy {
  subject: string;
  heading: string;
  body: (firstName: string, planName: string) => string;
  bullets: string[];
  footnote: string;
}

export const ACCOUNT_ACTIVATED_EMAILS: Record<EmailLocale, AccountActivatedCopy> = {
  en: {
    subject: "Your Braxel Markets account is now active",
    heading: "Your Braxel Markets account is now active",
    body: (firstName, planName) =>
      `Hi ${firstName}, your payment has been verified and your Braxel Markets account is now active. Your ${planName} plan is ready to use.`,
    bullets: [
      "Sign in to your dashboard and review your plan and account status.",
      "Connect your external provider account from the dashboard when you are ready.",
      "Provider eligibility is confirmed by the provider. Until it is confirmed, the connection is shown as pending provider eligibility.",
    ],
    footnote:
      "Braxel Markets will never ask for your account credentials, one-time codes, or payment details by email. If you receive such a request, do not reply and contact support using the address below.",
  },
  pt: {
    subject: "A sua conta Braxel Markets está agora ativa",
    heading: "A sua conta Braxel Markets está agora ativa",
    body: (firstName, planName) =>
      `Olá ${firstName}, o seu pagamento foi verificado e a sua conta Braxel Markets está agora ativa. O seu plano ${planName} está pronto a usar.`,
    bullets: [
      "Inicie sessão no seu painel e reveja o seu plano e o estado da conta.",
      "Ligue a sua conta de fornecedor externa a partir do painel quando estiver pronto.",
      "A elegibilidade do fornecedor é confirmada pelo próprio fornecedor. Até ser confirmada, a ligação é apresentada como pendente de elegibilidade.",
    ],
    footnote:
      "A Braxel Markets nunca pedirá as credenciais da sua conta, códigos de utilização única ou dados de pagamento por email. Se receber tal pedido, não responda e contacte o suporte através do endereço abaixo.",
  },
  it: {
    subject: "Il tuo account Braxel Markets è ora attivo",
    heading: "Il tuo account Braxel Markets è ora attivo",
    body: (firstName, planName) =>
      `Ciao ${firstName}, il tuo pagamento è stato verificato e il tuo account Braxel Markets è ora attivo. Il tuo piano ${planName} è pronto all'uso.`,
    bullets: [
      "Accedi al tuo pannello e controlla piano e stato dell'account.",
      "Collega il tuo account provider esterno dal pannello quando vuoi.",
      "L'idoneità del provider è confermata dal provider stesso. Finché non è confermata, il collegamento risulta in attesa di idoneità.",
    ],
    footnote:
      "Braxel Markets non chiederà mai le credenziali del tuo account, codici monouso o dati di pagamento via email. Se ricevi una richiesta del genere, non rispondere e contatta il supporto all'indirizzo indicato.",
  },
  es: {
    subject: "Tu cuenta de Braxel Markets ya está activa",
    heading: "Tu cuenta de Braxel Markets ya está activa",
    body: (firstName, planName) =>
      `Hola ${firstName}, tu pago ha sido verificado y tu cuenta de Braxel Markets ya está activa. Tu plan ${planName} está listo para usar.`,
    bullets: [
      "Inicia sesión en tu panel y revisa tu plan y el estado de la cuenta.",
      "Conecta tu cuenta de proveedor externo desde el panel cuando quieras.",
      "La elegibilidad del proveedor la confirma el propio proveedor. Hasta que se confirme, la conexión se muestra como pendiente de elegibilidad.",
    ],
    footnote:
      "Braxel Markets nunca pedirá por correo electrónico las credenciales de tu cuenta, códigos de un solo uso ni datos de pago. Si recibes una solicitud así, no respondas y contacta con soporte en la dirección indicada.",
  },
  fr: {
    subject: "Votre compte Braxel Markets est désormais actif",
    heading: "Votre compte Braxel Markets est désormais actif",
    body: (firstName, planName) =>
      `Bonjour ${firstName}, votre paiement a été vérifié et votre compte Braxel Markets est désormais actif. Votre offre ${planName} est prête à l'emploi.`,
    bullets: [
      "Connectez-vous à votre tableau de bord et vérifiez votre offre et le statut de votre compte.",
      "Connectez votre compte fournisseur externe depuis le tableau de bord quand vous le souhaitez.",
      "L'éligibilité du fournisseur est confirmée par le fournisseur. Tant qu'elle n'est pas confirmée, la connexion apparaît en attente d'éligibilité.",
    ],
    footnote:
      "Braxel Markets ne demandera jamais vos identifiants de compte, vos codes à usage unique ou vos données de paiement par e-mail. Si vous recevez une telle demande, ne répondez pas et contactez le support à l'adresse indiquée.",
  },
  de: {
    subject: "Ihr Braxel Markets-Konto ist jetzt aktiv",
    heading: "Ihr Braxel Markets-Konto ist jetzt aktiv",
    body: (firstName, planName) =>
      `Hallo ${firstName}, Ihre Zahlung wurde bestätigt und Ihr Braxel Markets-Konto ist jetzt aktiv. Ihr Tarif ${planName} ist einsatzbereit.`,
    bullets: [
      "Melden Sie sich im Dashboard an und prüfen Sie Ihren Tarif und den Kontostatus.",
      "Verbinden Sie Ihr externes Anbieterkonto im Dashboard, sobald Sie bereit sind.",
      "Die Anbieterberechtigung wird vom Anbieter bestätigt. Bis dahin wird die Verbindung als ausstehend angezeigt.",
    ],
    footnote:
      "Braxel Markets wird Sie niemals per E-Mail nach Ihren Kontozugangsdaten, Einmalcodes oder Zahlungsdaten fragen. Wenn Sie eine solche Anfrage erhalten, antworten Sie nicht und kontaktieren Sie den Support unter der unten stehenden Adresse.",
  },
  ru: {
    subject: "Ваш счёт Braxel Markets теперь активен",
    heading: "Ваш счёт Braxel Markets теперь активен",
    body: (firstName, planName) =>
      `Здравствуйте, ${firstName}! Ваш платёж подтверждён, и ваш счёт Braxel Markets теперь активен. Ваш тариф ${planName} готов к использованию.`,
    bullets: [
      "Войдите в панель и проверьте тариф и статус счёта.",
      "Подключите внешний счёт поставщика в панели, когда будете готовы.",
      "Соответствие требованиям поставщика подтверждает сам поставщик. До подтверждения подключение отображается как ожидающее проверки.",
    ],
    footnote:
      "Braxel Markets никогда не запрашивает по электронной почте логин, пароль, одноразовые коды или платёжные данные. Если вы получили такой запрос, не отвечайте и свяжитесь с поддержкой по адресу ниже.",
  },
  zh: {
    subject: "您的 Braxel Markets 账户现已激活",
    heading: "您的 Braxel Markets 账户现已激活",
    body: (firstName, planName) =>
      `${firstName}，您好！您的付款已核实，您的 Braxel Markets 账户现已激活。您的 ${planName} 方案已可使用。`,
    bullets: [
      "登录控制台，查看您的方案和账户状态。",
      "准备好后，在控制台连接您的外部提供商账户。",
      "提供商资格由提供商确认。在确认之前，连接会显示为等待资格确认。",
    ],
    footnote:
      "Braxel Markets 绝不会通过电子邮件索取您的账户凭据、一次性验证码或付款信息。如收到此类请求，请勿回复，并通过下方地址联系支持。",
  },
  ja: {
    subject: "Braxel Markets アカウントが有効になりました",
    heading: "Braxel Markets アカウントが有効になりました",
    body: (firstName, planName) =>
      `${firstName} 様、お支払いが確認され、Braxel Markets アカウントが有効になりました。${planName} プランをご利用いただけます。`,
    bullets: [
      "ダッシュボードにログインし、プランとアカウントの状態をご確認ください。",
      "準備ができたら、ダッシュボードから外部プロバイダーのアカウントを接続してください。",
      "プロバイダーの利用資格はプロバイダーが確認します。確認されるまで、接続は資格確認待ちと表示されます。",
    ],
    footnote:
      "Braxel Markets がメールでアカウントの認証情報、ワンタイムコード、支払い情報を求めることはありません。そのような連絡を受けた場合は返信せず、下記のアドレスからサポートまでご連絡ください。",
  },
  ar: {
    subject: "حسابك في Braxel Markets أصبح نشطًا الآن",
    heading: "حسابك في Braxel Markets أصبح نشطًا الآن",
    body: (firstName, planName) =>
      `مرحبًا ${firstName}، تم التحقق من دفعتك وحسابك في Braxel Markets أصبح نشطًا الآن. خطتك ${planName} جاهزة للاستخدام.`,
    bullets: [
      "سجّل الدخول إلى لوحة التحكم وراجع خطتك وحالة الحساب.",
      "اربط حساب المزوّد الخارجي من لوحة التحكم عندما تكون جاهزًا.",
      "أهلية المزوّد يؤكدها المزوّد نفسه. وإلى أن يتم التأكيد، يظهر الربط بانتظار تأكيد الأهلية.",
    ],
    footnote:
      "لن تطلب Braxel Markets أبدًا بيانات حسابك أو رموز الاستخدام لمرة واحدة أو بيانات الدفع عبر البريد الإلكتروني. إذا تلقيت مثل هذا الطلب فلا ترد وتواصل مع الدعم عبر العنوان أدناه.",
  },
  he: {
    subject: "החשבון שלך ב-Braxel Markets פעיל כעת",
    heading: "החשבון שלך ב-Braxel Markets פעיל כעת",
    body: (firstName, planName) =>
      `שלום ${firstName}, התשלום שלך אומת והחשבון שלך ב-Braxel Markets פעיל כעת. התוכנית ${planName} מוכנה לשימוש.`,
    bullets: [
      "היכנס ללוח הבקרה ובדוק את התוכנית ואת סטטוס החשבון.",
      "חבר את חשבון הספק החיצוני מלוח הבקרה כשתמוכן.",
      "זכאות הספק מאושרת על ידי הספק. עד לאישור, החיבור מוצג כממתין לזכאות.",
    ],
    footnote:
      "Braxel Markets לא תבקש ממך לעולם פרטי גישה לחשבון, קודים חד-פעמיים או פרטי תשלום בדוא\"ל. אם קיבלת בקשה כזו, אל תשיב וצור קשר עם התמיכה בכתובת שלמטה.",
  },
};
