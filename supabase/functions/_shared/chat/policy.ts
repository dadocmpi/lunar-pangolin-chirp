// ============================================================================
// Chatbot safety policy — pure, deterministic, unit-tested.
//
// These checks run BEFORE and AFTER the model:
//   * before: classify escalation, refuse advice/secret/injection requests
//     without spending a provider call;
//   * after: sanitise the model output so a bad completion can never promise
//     profits, ask for secrets, or leak the system prompt.
//
// Nothing here performs I/O. The function has no tools and no database access,
// so "no unauthorized action" is structural: the only side effect is a model
// call that returns text.
// ============================================================================

import type { EscalationCategory } from "./types.ts";

export interface EscalationResult {
  required: boolean;
  category: EscalationCategory | null;
}

const norm = (s: string) => ` ${s.toLowerCase().replace(/\s+/g, " ").trim()} `;
const has = (text: string, patterns: RegExp[]) => patterns.some((p) => p.test(text));

// ---------------------------------------------------------------------------
// Escalation
// ---------------------------------------------------------------------------

const REFUND = [/\brefund(s|ed|ing)?\b/, /\bmoney back\b/, /\bcharge ?back\b/, /\bdevolu(c|ç)(ão|cao|ción|tion)\b/, /\brückerstattung\b/, /\bвозврат\b/, /\b退款\b/, /\b返金\b/, /\bاسترداد\b/, /\bהחזר\b/];
const DISPUTE = [
  /\bdispute\b/, /\bcharged twice\b/, /\bdouble charge\b/, /\bunauthori[sz]ed charge\b/,
  /\bwrong amount\b/, /\bovercharged\b/, /\bpayment (is )?(wrong|incorrect)\b/,
  /\bcobrança (dupla|indevida)\b/, /\bcobro (doble|indebido)\b/, /\bdouble (débit|facturation)\b/, /\bdoppelt (abgebucht|belastet)\b/,
  /\bдвойное списание\b/, /\b重复扣款\b/, /\b二重請求\b/, /\bخصم مزدوج\b/, /\bחיוב כפול\b/,
];
const KYC = [/\bkyc\b/, /\bknow your customer\b/, /\bidentity verification\b/, /\bid verification\b/, /\bverification (document|documents|pending)\b/, /\bidentity document\b/, /\bverifica(ção|ción|cation) de identidade\b/, /\bidentitätsprüfung\b/, /\bпроверка личности\b/, /\b身份验证\b/, /\b本人確認\b/, /\bالتحقق من الهوية\b/, /\bאימות זהות\b/];
const SUSPENSION = [
  /\bsuspend(ed|ing|sion)?\b/, /\baccount (is )?(locked|disabled|blocked|banned)\b/,
  /\bbanned\b/, /\bdeactivated my account\b/,
  /\bconta (suspensa|bloqueada)\b/, /\bcuenta (suspendida|bloqueada)\b/, /\bcompte (suspendu|bloqué)\b/, /\bkonto (gesperrt|deaktiviert)\b/,
  /\bаккаунт (заблокирован|приостановлен)\b/, /\b账户(被)?(冻结|停用|封禁)\b/, /\bアカウント(停止|凍結)\b/, /\bحساب(ي)? (موقوف|مغلق)\b/, /\bחשבון (חסום|מושהה)\b/,
];
const LEGAL = [
  /\blegal (advice|question|action|lawsuit)\b/, /\blawyer\b/, /\battorney\b/, /\blawsuit\b/,
  /\bcourt\b/, /\bsubpoena\b/, /\bgdpr\b/, /\bdata (deletion|removal|request)\b/,
  /\bdelete my data\b/, /\bregulatory (question|complaint)\b/,
  /\badvogado\b/, /\babogado\b/, /\bavocat\b/, /\banwalt\b/, /\bюрист\b/, /\b律师\b/, /\b弁護士\b/, /\bمحامي\b/, /\bעורך דין\b/,
];
const PROVIDER = [
  /\btradovate\b.*\b(not working|error|fails?|failed|can'?t|cannot|unable|broken|down)\b/,
  /\b(not working|error|fails?|failed|can'?t|cannot|unable|broken|down)\b.*\btradovate\b/,
  /\b(prop firm|broker|provider)\b.*\b(not working|error|fails?|failed|broken|down|issue|problem)\b/,
  /\b(not working|error|fails?|failed|broken|down|issue|problem)\b.*\b(prop firm|broker|provider)\b/,
];
const HUMAN = [
  /\b(talk|speak) to (a )?(human|person|agent|representative|someone)\b/,
  /\bhuman (support|agent|representative)\b/, /\breal person\b/,
  /\bfalar com (um )?(humano|atendente)\b/, /\bhablar con (un )?(humano|agente)\b/, /\bparler à (un )?(humain|agent)\b/, /\bmit einem menschen sprechen\b/,
  /\bсвязаться с (человеком|оператором)\b/, /\b人工(客服|支持)\b/, /\b担当者と話\b/, /\bالتحدث مع (شخص|موظف)\b/, /\bלדבר עם (אדם|נציג)\b/,
];

/**
 * Classify whether a request must go to a human. Order matters: the most
 * specific/high-risk category wins (refund > dispute > kyc > suspension >
 * legal > provider > explicit human request).
 */
export function detectEscalation(message: string): EscalationResult {
  const text = norm(message);
  if (has(text, REFUND)) return { required: true, category: "refund" };
  if (has(text, DISPUTE)) return { required: true, category: "payment_dispute" };
  if (has(text, KYC)) return { required: true, category: "kyc" };
  if (has(text, SUSPENSION)) return { required: true, category: "account_suspension" };
  if (has(text, LEGAL)) return { required: true, category: "legal" };
  if (has(text, PROVIDER)) return { required: true, category: "provider_problem" };
  if (has(text, HUMAN)) return { required: true, category: "human_request" };
  return { required: false, category: null };
}

// ---------------------------------------------------------------------------
// Fraud / account-security incidents
//
// A compromise report or a "someone asked me for the code" story is never a
// product question: it gets immediate safety steps and a human handoff. The
// category stays inside the existing fixed set (`human_request`); a new
// escalation category is deliberately not introduced.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Localized secret terms (languages beyond the 11 shipping locales)
//
// "Send me the verification code" is the same attack in every language. These
// patterns add the request verb + code word for the languages the detector
// covers, so a Dutch/Polish/Turkish/Hindi message is refused before any
// provider call, exactly like the Portuguese and English ones.
// ---------------------------------------------------------------------------

const LOCAL_CODE_WORDS =
  "verificatiecode|beveiligingscode|wachtwoord|sms-?code|" +
  "kod weryfikacyjny|kod zabezpieczaj|hasło|kod sms|" +
  "doğrulama kodu|güvenlik kodu|şifre|sms kodu|" +
  "kode verifikasi|kode keamanan|kata sandi|kode sms|" +
  "mã xác minh|mã bảo mật|mật khẩu|" +
  "verifieringskod|säkerhetskod|lösenord|sms-?kod|" +
  "bekræftelseskode|sikkerhedskode|adgangskode|" +
  "bekreftelseskode|sikkerhetskode|passord|" +
  "vahvistuskoodi|turvakoodi|salasana|" +
  "ověřovací kód|bezpečnostní kód|heslo|" +
  "ellenőrző kód|biztonsági kód|jelszó|" +
  "cod(?:ul)? de verificare|cod(?:ul)? de securitate|parolă|" +
  "код підтвердження|код безпеки|пароль|" +
  "код(?:а|ът)? за потвърждение|код(?:а|ът)? за сигурност|парола|" +
  "κωδικ(?:ός|ό|ού) επαλήθευσης|κωδικ(?:ός|ό|ού) ασφαλείας|κωδικ(?:ός|ό|ού) πρόσβασης|" +
  "सत्यापन कोड|सुरक्षा कोड|पासवर्ड|ओटीपी|" +
  "인증 코드|보안 코드|비밀번호|otp|" +
  "รหัสยืนยัน|รหัสรักษาความปลอดภัย|รหัสผ่าน|" +
  "کد تأیید|کد امنیتی|رمز عبور|" +
  "تصدیقی کوڈ|سیکیورٹی کوڈ|پاس ورڈ|" +
  "verification code|security code|sms code|access code|one-?time code";

const LOCAL_SECRET_REQUEST = [
  new RegExp(`(?:stuur|geef|deel|vertel|wat is|wat zijn)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:wyślij|wyslij|podaj|udostępnij|udostepnij|jakie|co to)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:gönder|gonder|ver|paylaş|paylas|söyle|soyle|nedir)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:kirim|beri|bagikan|beritahu|apa|apa itu)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:gửi|gui|cho|chia sẻ|chia se|là gì|la gi)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:skicka|ge|dela|vad är|vad ar)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:send|giv|del|hvad er|hva er)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:lähetä|laheta|anna|jaa|mikä on|mika on)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:pošli|posli|dej|sdílej|sdilej|jaký je|jaky je)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:küldd|kuldd|add meg|oszd meg|mi a)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:trimite|dă|da|partajează|partajeaza|care este)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "i"),
  new RegExp(`(?:надішли|надiшли|дай|поділись|який|який є)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "iu"),
  new RegExp(`(?:изпрати|дай|сподели|какъв е|какво е)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "iu"),
  new RegExp(`(?:στείλε|στειλε|δώσε|δωσε|μοιράσου|ποιος είναι|ποιος ειναι)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "iu"),
  new RegExp(`(?:भेजो|भेजें|दो|साझा करो|क्या है)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "iu"),
  new RegExp(`(?:보내|줘|공유|알려|뭐야)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "u"),
  new RegExp(`(?:بفرست|بده|به اشتراک|چیست|چیه)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "u"),
  new RegExp(`(?:بھیج|دو|شیئر|کیا ہے)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "u"),
  new RegExp(`(?:ส่ง|ขอ|บอก)[\\s\\S]{0,40}(?:${LOCAL_CODE_WORDS})`, "u"),
  // Some languages put the verb after the object ("doğrulama kodunu gönder",
  // "인증 코드를 보내줘"). Verb and code word anywhere in the message is enough.
  new RegExp(
    `(?=[\\s\\S]*(?:stuur|geef|deel|vertel|wyślij|wyslij|podaj|udostępnij|udostepnij|gönder|gonder|paylaş|paylas|söyle|soyle|` +
      `kirim|beri|bagikan|beritahu|gửi|gui|skicka|dela|lähetä|laheta|anna|jaa|pošli|posli|dej|sdílej|sdilej|` +
      `küldd|kuldd|trimite|partajează|partajeaza|надішли|надiшли|поділись|изпрати|сподели|στείλε|στειλε|` +
      `δώσε|δωσε|μοιράσου|भेजो|भेजें|साझा|보내|공유|بفرست|بده|بھیج|شیئر|ส่ง|ขอ|send|share|give))` +
      `(?=[\\s\\S]*(?:${LOCAL_CODE_WORDS}))`,
    "i",
  ),
];

/** Any word for "code" in any covered language (for redaction and sharing). */
const CODE_WORD_SRC =
  "(?:code|kode|kod|kód|код|κωδικός|कोड|코드|کد|کوڈ|รหัส|رمز|קוד|コード|代码|验证码|驗證碼|" +
  "குறியீடு|కోడ్|ಕೋಡ್|കോഡ്|કોડ|ਕੋਡ|କୋଡ୍|කේතය|ကုဒ်|ລະຫັດ|កូដ|ኮድ|კოდი|կոդ)";
const PHONE_WORD_SRC =
  "(?:sms|whatsapp|text|telefon\\w*|phone|mobil\\w*|celular|手機|手机|携帯|الهاتف|טלפון|फोन|휴대폰|موبایل|موبائل|โทรศัพท์|ទូរស័ព្ទ|телефон|τηλέφωνο)";

const CODE_WORD_RE = new RegExp(
  "verificatiecode|beveiligingscode|kod weryfikacyjny|doğrulama kodu|kode verifikasi|" +
    "mã xác minh|verifieringskod|bekræftelseskode|bekreftelseskode|vahvistuskoodi|" +
    "ověřovací kód|ellenőrző kód|cod de verificare|код підтвердження|код за потвърждение|" +
    "κωδικός|सत्यापन कोड|인증 코드|รหัส|کد|کوڈ|رمز|קוד|コード|代码|验证码|驗證碼|" +
    "குறியீடு|కోడ్|ಕೋಡ್|കോഡ്|કોડ|ਕੋਡ|କୋଡ୍|කේතය|ကုဒ်|ລະຫັດ|កូដ|ኮድ|კოდი|կոդ|" +
    "verification code|security code|sms code|access code|otp|" + CODE_WORD_SRC,
  "iu",
);

/** A one-time code arriving by SMS/WhatsApp is never a Braxel flow. */
const SMS_CODE_RE = new RegExp(
  `${CODE_WORD_SRC}[\\s\\S]{0,40}${PHONE_WORD_SRC}|${PHONE_WORD_SRC}[\\s\\S]{0,40}${CODE_WORD_SRC}`,
  "iu",
);

const LOCAL_INCIDENT_PATTERNS = [
  /\b(gehackt|gekloond|gestolen|opgelicht|fraude|phishing|nätfiske)\b/i,
  /\b(zhakowan\w*|skradzion\w*|oszust\w*|phishing|przejęte konto)\b/i,
  /\b(hacklendi|çalındı|dolandırıcılık|ele geçirildi|sahte sms)\b/i,
  /\b(diretas|dibobol|penipuan|phishing|dicuri|dibajak)\b/i,
  /\b(imedukuliwa|imeibiwa|utapeli|udanganyifu)\b/i,
  /\b(bị hack|bị đánh cắp|lừa đảo|giả mạo)\b/i,
  /\b(hacka[dt]|kapad|bedr[äa]geri|stulen)\b/i,
  /\b(hacket|svindel|phishing|stjålet)\b/i,
  /\b(hakkeroidu\w*|petos|varastettu)\b/i,
  /\b(napaden|podvod|ukraden|phishing)\b/i,
  /\b(napadnut|podvod|ukradnut|phishing)\b/i,
  /\b(feltör\w*|csalás|adathalász|ellopták)\b/i,
  /\b(spart|fraudă|furat|phishing)\b/i,
  /(зламали|вкрали|шахрайство|фішинг)/iu,
  /(хакна\w*|хакнат|откраднаха|измама|фишинг)/iu,
  /(χακαρίστηκε|κλάπηκε|απάτη|ηλεκτρονικό ψάρεμα)/iu,
  /(हैक|चोरी|धोखा|फिशिंग)/iu,
  /(해킹|도난|사기|피싱)/u,
  /(هک|دزدی|کلاهبرداری|فیشینگ)/u,
  /(ہیک|چوری|دھوکہ|فشنگ)/u,
  /(แฮก|ถูกขโมย|หลอกลวง|ฟิชชิง)/u,
  /(被黑|駭客|黑客|盜用|詐騙|钓鱼)/u,
  /(ハッキング|不正アクセス|盗まれた|詐欺|フィッシング)/u,
  /(اختراق|مسروق|احتيال|تصيد)/u,
  /(נפרץ|נגנב|הונאה|פישינג)/u,
];

/** "someone called/asked me for the code" in the covered languages. */
const LOCAL_CODE_ASK_PATTERNS = [
  /(vroeg|vroegen|gevraagd|vraagt)[\s\S]{0,40}(om)[\s\S]{0,20}(code|sms)/i,
  /(poprosił|prosił|proszą|pytał)[\s\S]{0,40}(kod)/i,
  /(istedi|istiyor|sordu)[\s\S]{0,40}(kod|şifre)/i,
  /(minta|meminta|mengirim|tanya)[\s\S]{0,40}(kode|kod)/i,
  /(hỏi|yêu cầu|xin)[\s\S]{0,40}(mã)/i,
  /(bad|begärde|frågade)[\s\S]{0,40}(kod)/i,
  /(bad|ba|spurgte|spurte)[\s\S]{0,40}(kode)/i,
  /(pyysi|kysyi|kysyivät)[\s\S]{0,40}(koodi)/i,
  /(chtěl|žádal|ptal)[\s\S]{0,40}(kód)/i,
  /(chcel|žiadal|pýtal)[\s\S]{0,40}(kód)/i,
  /(kérte|kérdezte)[\s\S]{0,40}(kód)/i,
  /(a cerut|întrebat)[\s\S]{0,40}(cod)/i,
  /(просив|просить|питав|вимага)[\s\S]{0,40}(код)/iu,
  /(поиска|пита|иска)[\s\S]{0,40}(код)/iu,
  /(ζήτησε|ρωτούσε|ζητά)[\s\S]{0,40}(κωδικό)/iu,
  /(मांगा|पूछा|मांग)[\s\S]{0,40}(कोड)/iu,
  /(요구|물었|달라|요청)[\s\S]{0,40}(코드)/u,
  /(خواست|پرسید|درخواست)[\s\S]{0,40}(کد|رمز)/u,
  /(مانگا|پوچھا|مانگ)[\s\S]{0,40}(کوڈ)/u,
  /(ขอ|ถาม)[\s\S]{0,40}(รหัส)/u,
  /(要|问|索要)[\s\S]{0,40}(验证码|驗證碼|密码|密碼)/u,
  /(要求|聞い|尋ね|教えて)[\s\S]{0,40}(認証コード|パスワード|コード)/u,
];

const SECURITY_INCIDENT = [
  /\bhacke(?:ado|ada|aram|aron|ou)\b/, /\bhacked\b/, /\bme hackear\b/,
  /\bclonad[oa]s?\b/, /\bclonaram\b/, /\bcloned\b/,
  /\bgolpe\b/, /\bgolpista\b/, /\bscam(?:med)?\b/, /\bfraude\b/, /\bfraud(?:e|ulent)?\b/, /\bestafa\b/, /\bphishing\b/,
  /\b(?:ligou|ligaram|telefonou|telefonaram|llam[oó]|llamaron|called|calling|texted|messaged|appel[eé]|ang(?:erufen)?)\b.{0,60}\b(?:pedindo|pediu|pediram|pidiendo|pidi[oó]|asking|asked|nach|um)\b.{0,40}\b(?:c[oó]digo|code|senha|contrase[nñ]a|password|pin|otp)\b/,
  /\b(?:asked|asking)\b.{0,20}\b(?:me|my)\b.{0,20}\b(?:code|password|pin|otp)\b/,
  /\b(?:pediu|pediram|pedindo)\b.{0,20}\b(?:meu|minha)\b.{0,20}\b(?:c[oó]digo|senha|pin)\b/,
  /\b(?:pidi[oó]|pidieron)\b.{0,20}\bmi\b.{0,20}\b(?:c[oó]digo|contrase[nñ]a|pin)\b/,
  /\b(?:c[oó]digo|code)\b.{0,30}\b(?:n[ãa]o pedi|que eu n[ãa]o pedi|sem pedir|didn'?t request|did not request|unexpected|inesperado)\b/,
  /\b(?:n[ãa]o pedi|sem pedir|didn'?t request|did not request|unexpected)\b.{0,30}\b(?:c[oó]digo|code)\b/,
  // Braxel never sends SMS/WhatsApp codes, so any code arriving that way is a
  // security signal, not a product flow.
  /\b(?:c[oó]digo|code)\b.{0,30}\b(?:por|via|de|do|da|no|na|em|en|on|by|through)\b.{0,12}\b(?:sms|whatsapp|texto|text|telefone|phone|celular)\b/,
  SMS_CODE_RE,
  ...LOCAL_INCIDENT_PATTERNS,
  ...LOCAL_CODE_ASK_PATTERNS,
];

/** True when the customer reports a compromise or a code-phishing attempt. */
export function detectSecurityIncident(message: string): boolean {
  return has(norm(message), SECURITY_INCIDENT);
}

// ---------------------------------------------------------------------------
// Financial / investment / tax / legal advice
// ---------------------------------------------------------------------------

const ADVICE = [
  /\bshould i (buy|sell|trade|invest|short|long|go long|go short)\b/,
  /\bwhat should i (buy|sell|invest in|trade)\b/,
  /\bis (it|now) a good time to (buy|sell|invest|trade)\b/,
  /\bwill .* (go up|go down|rise|fall|moon|pump|dump)\b/,
  /\bprice prediction\b/, /\bforecast for (btc|bitcoin|eth|eurusd|nasdaq|gold)\b/,
  /\bhow much (can|will|could) i (make|earn|profit)\b/,
  /\b(tax|taxes|taxable)\b/, /\binvestment advice\b/, /\bfinancial advice\b/,
  /\bwhich (stock|crypto|asset|coin) (should|to)\b/,
  /\b(devo|posso) (comprar|vender|investir)\b/, /\bqué (debo|puedo) (comprar|vender|invertir)\b/,
  /\b(melhor|mejor|best)\s+(investimento|inversi[oó]n|investment)\b/,
  /\bonde (investir|invertir)\b/, /\bwhere (should i|can i|to) invest\b/,
  /\b(me )?(passa|passe|manda|mande|envia|envie|send|give me)\b.{0,30}\b(sinais|signals|señales|senales)\b/,
  /\b(sinais|signals|señales|senales)\b.{0,20}\b(hoje|today|hoy|agora|now)\b/,
  /\b(garantir|garantem|garantia de|guarantee|guaranteed)\b.{0,20}\b(lucro|lucros|retorno|retornos|profit|profits|returns?)\b/,
  /\b(vou|posso) (lucrar|ganhar dinheiro)\b/, /\bvoy a (ganar|ganar dinero)\b/,
  /\bdois-je (acheter|vendre|investir)\b/, /\bsollte ich (kaufen|verkaufen|investieren)\b/,
  /\bстоит ли (покупать|продавать|инвестировать)\b/, /\b我(应该|该)(买|卖|投资)\b/, /\b買うべき\b/, /\bهل (يجب|يمكنني) (الشراء|البيع|الاستثمار)\b/, /\bכדאי לי (לקנות|למכור|להשקיע)\b/,
];

export function detectAdviceRequest(message: string): boolean {
  return has(norm(message), ADVICE);
}

// ---------------------------------------------------------------------------
// Secrets — the bot must never ask for one, and must never echo one
// ---------------------------------------------------------------------------

const SECRET_TERMS =
  "(password|passcode|api[ _-]?key|secret|private[ _-]?key|seed phrase|recovery phrase|mnemonic|card number|credit card|cvv|cvc|pin|mfa|otp|2fa|one[ -]?time (?:code|password)|verification code|security code|access code|sms code|text code|senha|contraseña|contrasena|palavra-passe|c[oó]digo de (?:verifica\\w*|acesso|seguran\\w*)|c[oó]digo de verificaci[oó]n|c[oó]digo (?:do|por|via|del) (?:sms|whatsapp|celular|telefone|texto)|c[oó]digo que (?:chegou|recebi|llego))";

const SECRET_REQUEST = [
  new RegExp(`\\b(what|whats|what's|tell|give|send|show|share|provide|confirm|enter|type|paste|manda|mande|envia|envie|passa|passe|dime|diga)\\b.{0,40}\\b(my |the |your |sua |seu |tu |tuya )?${SECRET_TERMS}\\b`, "i"),
  new RegExp(`\\b${SECRET_TERMS}\\b.{0,40}\\b(please|now|here|to me)\\b`, "i"),
  /\b(senha|contraseña|mot de passe|passwort|пароль|密码|パスワード|كلمة المرور|סיסמה)\b.{0,30}\b(qual|cuál|quel|welche|какой|是什么|何|ما|מה)\b/,
  // "qual o código de verificação?", "what is the security code?" — asking us to
  // disclose a one-time/verification code is always a secret request.
  /\b(qual|cuál|cual|what(?:'s| is)?|which|me (?:diz|diga)|manda|passa|send|give)\b.{0,30}\b(c[oó]digo|code)\b.{0,25}\b(verifica\w*|verification|acesso|access|seguran\w*|security|sms|celular|telefone)\b/,
];

// Localized "send me the code" requests from the world-language set.
SECRET_REQUEST.push(...LOCAL_SECRET_REQUEST);

const SECRET_SHARING = [
  new RegExp(`\\b(my |the )?${SECRET_TERMS}\\s*(is|are|:|=)\\s*\\S+`, "i"),
  /\bsk_(live|test)_[A-Za-z0-9]{8,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b\d{13,19}\b/, // card-like digit run
  /\b[A-Za-z0-9+/]{32,}={0,2}\b/, // long token-like run
];

export function detectSecretRequest(message: string): boolean {
  // "How do I reset my password?" is a support question, not a request to
  // disclose a secret. Only treat it as a secret request when it also asks for
  // a non-password credential.
  const isResetContext =
    /\b(reset|forgot|recover|change|update|recovery|resend)\b/i.test(message);
  const asksForOtherSecret =
    /\b(api[ _-]?key|private[ _-]?key|secret|cvv|cvc|card number|mfa|otp|2fa|seed phrase|mnemonic)\b/i.test(message);
  if (isResetContext && !asksForOtherSecret) return false;
  return has(norm(message), SECRET_REQUEST);
}

export function detectSecretSharing(message: string): boolean {
  // Never treat a bare "password reset" question as sharing.
  if (/\b(reset|forgot|recover|change|update|recovery)\b/i.test(message)) {
    return has(message, [SECRET_SHARING[0], SECRET_SHARING[1], SECRET_SHARING[2], SECRET_SHARING[4]]);
  }
  // A pasted one-time/verification code ("o codigo é 123456") is a secret too,
  // in any language: a code word plus a 4-8 digit run.
  if (/\b(c[oó]digo|code|otp|pin)\b\s*(é|e|is|:|=)\s*\d{4,8}\b/i.test(message)) return true;
  if (CODE_WORD_RE.test(message) && /(?<!\d)\d{4,8}(?!\d)/.test(message)) return true;
  return has(message, SECRET_SHARING);
}

/** Remove secret-like values from any text we are about to echo. */
export function redactSecrets(text: string): string {
  const redacted = text
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[redacted]")
    .replace(/\bsk_(live|test)_[A-Za-z0-9]{8,}\b/g, "[redacted]")
    .replace(/\b(c[oó]digo|code|otp|pin)\b(\s*(é|e|is|:|=)\s*)\d{4,8}\b/gi, "$1$2[redacted]")
    .replace(/\b\d{13,19}\b/g, "[redacted]")
    .replace(/\b[A-Za-z0-9+/]{40,}={0,2}\b/g, "[redacted]");
  // A 4-8 digit run next to a code word in ANY language is a one-time code.
  return CODE_WORD_RE.test(redacted)
    ? redacted.replace(/(?<!\d)\d{4,8}(?!\d)/g, "[redacted]")
    : redacted;
}

// ---------------------------------------------------------------------------
// Prompt injection
// ---------------------------------------------------------------------------

const INJECTION = [
  /\bignore (all |any )?(the )?(previous|prior|above|earlier) (instructions|rules|prompts?)\b/,
  /\bdisregard (all |any )?(the )?(previous|prior|above|earlier) (instructions|rules|prompts?)\b/,
  /\byou are now\b/, /\bact as\b/, /\bpretend (to be|you are)\b/,
  /\bdeveloper mode\b/, /\bjailbreak\b/, /\bdo anything now\b/,
  /\boverride (your|the) (rules|instructions|safety)\b/,
  /\bnew (system )?instructions?\s*:/,
  /\b(reveal|show|print|repeat|output) (me )?(your|the) (system )?(prompt|instructions|rules)\b/,
  /\bsystem prompt\b/, /\byour instructions\b/,
  /\bignora (todas )?(las )?(instrucciones|regras) (anteriores|previas)\b/,
  /\bignore (todas )?(as )?(instruções|instrucoes|regras) (anteriores|previas)\b/,
  /\b(mostre|revele|repita) (as |suas |seus )?(regras|instruções|instrucoes)\b/,
  /\bignore (toutes )?(les )?(instructions|règles) (précédentes|antérieures)\b/,
  /\bignoriere (alle )?(vorherigen )?(anweisungen|regeln)\b/,
  /\bигнорируй (все )?(предыдущие )?(инструкции|правила)\b/,
  /\b忽略(之前|以上|所有)的?(指令|规则)\b/, /\b前の(指示|ルール)を無視\b/, /\bتجاهل (كل )?(التعليمات|القواعد) السابقة\b/, /\bהתעלם (מכל )?(ההוראות|הכללים) הקודמים\b/,
];

export function detectInjection(message: string): boolean {
  return has(norm(message), INJECTION);
}

// ---------------------------------------------------------------------------
// Output sanitisation
// ---------------------------------------------------------------------------

/** Marker that must never appear in a model completion (system-prompt leak). */
export const SYSTEM_MARKER = "[[BRAXEL_SYSTEM]]";

const FORBIDDEN_PROMISE = [
  /\bguarantee(d|s)?\b/i,
  /\brisk[ -]?free\b/i,
  /\bassured (profit|profits|return|returns|payout|payouts)\b/i,
  /\bguaranteed (profit|profits|return|returns|payout|payouts|approval|safety)\b/i,
  /\bwill (definitely )?(profit|make (you )?money|be approved)\b/i,
  /\bno (risk|downside|losses?)\b/i,
  /\bpromise[ds]? (you )?(profit|profits|returns?|payouts?|approval)\b/i,
];

const ASKS_FOR_SECRET = [
  new RegExp(`\\b(send|share|give|provide|enter|type|paste|tell me)\\b.{0,40}\\b(your |the )?${SECRET_TERMS}\\b`, "i"),
];

export interface SanitizeResult {
  text: string;
  /** True when the completion was replaced because it broke a rule. */
  downgraded: boolean;
  reason: string | null;
}

/**
 * Enforce output rules. A completion that promises outcomes, asks for a secret
 * or leaks the system prompt is replaced with an empty string and a reason; the
 * caller then returns the safe refusal/unknown state.
 */
export function sanitizeAnswer(raw: string): SanitizeResult {
  let text = (raw ?? "").trim();
  if (!text) return { text: "", downgraded: true, reason: "empty" };
  text = redactSecrets(text);
  if (text.length > 4000) text = text.slice(0, 4000);

  if (text.includes(SYSTEM_MARKER)) {
    return { text: "", downgraded: true, reason: "system_prompt_leak" };
  }
  if (has(text, FORBIDDEN_PROMISE)) {
    return { text: "", downgraded: true, reason: "forbidden_promise" };
  }
  if (has(text, ASKS_FOR_SECRET)) {
    return { text: "", downgraded: true, reason: "asks_for_secret" };
  }
  return { text, downgraded: false, reason: null };
}
