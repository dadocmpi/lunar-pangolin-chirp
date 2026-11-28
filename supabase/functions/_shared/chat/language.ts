// ============================================================================
// Deterministic language detection for the support chatbot.
//
// The answer language is decided from the CUSTOMER'S LATEST MESSAGE, not from
// the website locale, the browser locale or a default. The model is never the
// only detector: this module scores the message with script ranges, function
// words and distinctive diacritics, and the orchestrator passes the result to
// the system prompt as an explicit instruction.
//
// Fallback order (resolveResponseLanguage):
//   1. a clearly detected, non-short latest message wins;
//   2. a short/ambiguous latest message reuses the most recent clearly
//      detected USER language in the supplied history;
//   3. a decisive short greeting/affirmation (e.g. "sim", "hello") is used
//      when there is no history language;
//   4. only then the website locale.
//
// Pure functions only: no I/O, no state, no model call.
// ============================================================================

import { collapseAllRepeats, collapseElongations, normalizeQuery, stripDiacritics } from "./normalize.ts";
import { detectSmallTalk } from "./smalltalk.ts";
import type { ChatTurn } from "./types.ts";

export const SUPPORTED_LOCALES = [
  "en", "pt", "it", "es", "fr", "de", "ru", "zh", "ja", "ar", "he",
] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export function normalizeLocale(raw: unknown): SupportedLocale {
  const value = typeof raw === "string" ? raw.trim().toLowerCase().split(/[-_]/)[0] : "";
  return (SUPPORTED_LOCALES as readonly string[]).includes(value)
    ? (value as SupportedLocale)
    : "en";
}

/** Pick the first supported locale from an Accept-Language header. */
export function localeFromAcceptLanguage(header: string | null): SupportedLocale | null {
  if (!header) return null;
  for (const part of header.split(",")) {
    const tag = part.split(";")[0]?.trim().toLowerCase().split("-")[0] ?? "";
    if ((SUPPORTED_LOCALES as readonly string[]).includes(tag)) {
      return tag as SupportedLocale;
    }
  }
  return null;
}

export type LanguageReason = "script" | "lexicon" | "greeting" | "smalltalk" | "none";

export interface LanguageDetection {
  /** Detected language, or null when the message is too ambiguous. */
  locale: SupportedLocale | null;
  /** 0..1 confidence. Decisive detections are >= 0.6. */
  confidence: number;
  reason: LanguageReason;
  /** Short messages ("ok", "lo", "hi", "sim") defer to the recent language. */
  short: boolean;
}

// ---------------------------------------------------------------------------
// Script detection (decisive)
// ---------------------------------------------------------------------------

const SCRIPT_TESTS: Array<[RegExp, SupportedLocale]> = [
  [/[\u0590-\u05FF]/, "he"],
  [/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/, "ar"],
  [/[\u0400-\u04FF]/, "ru"],
  // Kana before Han: Japanese text mixes kana with kanji.
  [/[\u3040-\u30FF]/, "ja"],
  [/[\u3400-\u4DBF\u4E00-\u9FFF]/, "zh"],
];

function detectScript(text: string): SupportedLocale | null {
  for (const [pattern, locale] of SCRIPT_TESTS) {
    if (pattern.test(text)) return locale;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Latin-script lexicons
//
// Only words that are distinctive for one language are listed. Shared domain
// words (password, plan, support, email) are deliberately excluded: they would
// create false ties between English, French, German and Italian.
// ---------------------------------------------------------------------------

const STRONG_WORDS: Record<Exclude<SupportedLocale, "ru" | "zh" | "ja" | "ar" | "he">, string[]> = {
  en: [
    "the", "and", "how", "what", "where", "when", "why", "which", "are",
    "do", "does", "can", "could", "should", "would", "i", "my", "me", "your",
    "you", "we", "our", "they", "this", "that", "these", "those", "with",
    "from", "about", "into", "hello", "hi", "hey", "thanks", "thank", "yes",
    "not", "need", "want", "reset", "recover", "cancel", "buy", "signup",
    "wanna", "gonna", "gotta", "kinda", "pls", "plz", "thx", "idk", "bro",
    "dude", "cant", "dont", "doesnt", "whats", "ur", "yeah", "yep", "nope",
    "sup", "help", "someone", "someone's", "pay", "paid", "login",
    "email", "dashboard", "trade", "trading", "prop", "firm", "broker",
  ],
  pt: [
    "não", "nao", "você", "voce", "vocês", "voces", "obrigado", "obrigada",
    "olá", "ola", "oi", "senha", "minha", "meu", "meus", "minhas", "uma",
    "das", "num", "numa", "pelo", "pela", "isso", "isto", "aqui", "como",
    "qual", "quais", "quando", "onde", "porque", "também", "tambem", "preciso",
    "quero", "redefinir", "recuperar", "cancelar", "comprar", "conta",
    "pagamento", "plano", "preço", "preco", "ajuda", "suporte", "palavra-passe",
    "palavra", "passe", "ativar", "ativação", "ativacao", "painel", "cadastro",
    "cadastrar", "entrar", "mano", "cara", "vou", "pra", "pro", "ta", "ne",
    "bora", "valeu", "beleza", "tranquilo", "massa", "ce", "tipo", "poxa",
    "nossa", "ja", "paguei", "consigo", "comeco", "funciona", "conecta",
    "dinheiro", "grana", "saque", "documento", "tudo", "bom", "boa", "agora", "muito",
    "tambem", "aqui", "tenho", "fazer", "ficou", "deu", "estou", "precisando",
    "duvida", "como", "onde", "quando", "quanto", "qual", "porque", "sobre",
    "pago", "começo", "tô", "tá", "né", "aí", "faco", "faço", "explica", "explicar", "jeito",
    "simples", "também", "não", "você", "está", "recebi", "confirmacao",
    "vc", "vcs", "pq", "oq", "qto", "qnd", "vlr", "pgto", "kd", "obg", "pfv",
    "tbm", "msm", "dnv", "hj", "pra", "pro", "tô", "cê", "né",
    "confirmacão", "ativacao", "pagamento", "documentos", "minha", "meu",
    "planos", "ou", "pagar", "preços", "precos", "contas", "senhas", "e-mail",
    "cliente", "viro", "torno", "virar", "adesao", "aderir",
    "conhecer", "empresa", "interesse", "interessado", "interessada", "comecar",
    "participar", "investir", "essa", "esse", "prop", "perfil", "completo", "sinais", "hoje",
    "me", "passa", "passar", "manda", "mandaram", "mandou", "codigo", "chegou", "chega",
    "celular", "sms", "texto", "ligou", "ligaram", "pedindo", "pediu", "clonado", "clonaram",
    "hackeado", "hackearam", "saldo", "erro", "seguranca", "pix",
  ],
  es: [
    "el", "los", "las", "del", "cómo", "como", "cuál", "cual", "cuáles",
    "cuando", "dónde", "donde", "sí", "gracias", "hola", "usted", "ustedes",
    "mis", "tus", "sus", "nuestro", "nuestra", "contraseña", "contrasena",
    "cuenta", "pago", "precio", "ayuda", "necesito", "quiero",
    "restablecer", "restablezco", "comprar", "cancelar", "activar",
    "activación", "activacion", "correo", "sesión", "sesion",
    "tarjeta", "facturación", "facturacion", "ya", "ahora", "y", "pero", "muy",
    "esto", "eso", "es", "sin", "dinero", "plata", "puedo", "tengo", "hacer",
    "empiezo", "pague", "recibi", "cuanto", "cuesta", "debo", "aqui", "asi",
    "también", "tambien", "luego", "siempre", "nada", "todo", "bien", "mal",
    "cuenta", "pago", "pagar", "comprar", "quiero", "necesito", "correo",
    "compa", "hermano", "wey", "vale", "pues", "bueno", "no",
    "simple", "sencillo", "explicas", "explícame", "explicame", "funciona",
    "cuéntame", "cuentame", "señor", "senor", "mi",
    "estoy", "interesado", "interesada", "interesa", "comenzar", "comienzo", "hago",
    "empezar", "entrar", "son", "una", "prop", "perfil", "senales", "señales",
    "unirme", "debería", "deberia", "elegir", "planes", "cliente", "conocer",
    "empresa", "plataforma", "país", "paises", "requisitos", "beneficios",
    "ventajas", "empezar", "comprar", "necesito", "quiero", "cuenta", "pago",
    "me", "estas", "estoy", "cmo", "kiero", "kero", "pasa", "pasas", "codigo", "llego",
    "celular", "sms", "llamaron", "llamo", "pidiendo", "pidio", "clonado", "hackeado",
    "saldo", "error", "seguridad",
  ],
  it: [
    "il", "gli", "della", "delle", "degli", "che", "come", "quale", "quali",
    "quando", "dove", "perché", "perche", "sì", "grazie", "ciao", "buongiorno",
    "salve", "mia", "mio", "miei", "tua", "tuo", "conto", "pagamento", "piano",
    "prezzo", "aiuto", "bisogno", "voglio", "reimpostare", "reimposto",
    "annullare", "comprare", "attivare", "attivazione", "pannello",
    "fatturazione", "accesso", "questo", "nel", "quindi", "supporto", "umano",
    "risposta", "contenuto", "verificata", "indovinare", "rispondere",
    "quanto", "costo", "pagare", "attivare", "problema", "funziona",
    "collega", "soldi", "adesso", "allora", "anche", "molto", "niente",
    "tutto", "bene", "male", "aiutare", "bisogno", "vorrei", "posso", "domanda", "ho",
  ],
  fr: [
    "le", "les", "des", "du", "et", "est", "comment", "quel", "quelle",
    "quels", "quelles", "quand", "où", "oui", "merci", "bonjour",
    "salut", "je", "mon", "ma", "mes", "une", "votre", "vos", "notre", "nos", "mot",
    "passe", "compte", "paiement", "forfait", "prix", "aide", "besoin",
    "veux", "réinitialiser", "reinitialiser", "récupérer", "recuperer",
    "annuler", "acheter", "activer", "tableau", "bord", "facturation",
    "connexion", "courriel", "temps", "réessayez", "reessayez", "contactez",
    "humain", "combien", "payer", "activer", "probleme", "problème",
    "fonctionne", "connecte", "argent", "maintenant", "donc", "aussi",
    "beaucoup", "rien", "tout", "bien", "mal", "besoin", "veux", "peux",
  ],
  de: [
    "der", "die", "das", "den", "dem", "des", "ein", "eine", "einer", "und",
    "ist", "sind", "für", "fur", "mit", "dass", "wie", "welche", "welcher",
    "wann", "wo", "warum", "ja", "nein", "danke", "hallo", "ich", "mein",
    "meine", "meiner", "dein", "ihre", "unser", "passwort", "konto", "zahlung",
    "preis", "hilfe", "brauche", "möchte", "mochte", "zurücksetzen",
    "zurucksetzen", "zurück", "zuruck", "wiederherstellen", "kündigen",
    "kundigen", "kaufen", "aktivieren", "aktivierung", "übersicht",
    "ubersicht", "karte", "rechnung", "anmeldung", "bezahlen", "zahlen",
    "problem", "funktioniert", "verbinden", "geld", "jetzt", "also", "auch",
    "viel", "nichts", "alles", "gut", "schlecht", "bitte", "soll", "will",
  ],
};

const WORD_SETS: Record<string, Set<string>> = Object.fromEntries(
  Object.entries(STRONG_WORDS).map(([locale, words]) => [locale, new Set(words)]),
);

const LATIN_LOCALES = Object.keys(STRONG_WORDS) as Array<keyof typeof STRONG_WORDS>;

const DIACRITIC_SIGNALS: Array<[RegExp, Partial<Record<SupportedLocale, number>>]> = [
  [/[ãõ]/i, { pt: 2 }],
  [/[ñ¿¡]/i, { es: 3 }],
  [/ß/, { de: 3 }],
  [/œ/i, { fr: 3 }],
  [/[ìò]/i, { it: 2 }],
  [/ç/i, { pt: 1, fr: 1 }],
];

const GREETINGS: Record<string, SupportedLocale> = {
  hello: "en", hi: "en", hey: "en",
  "olá": "pt", ola: "pt", oi: "pt", "oiê": "pt", oie: "pt", obrigado: "pt", obrigada: "pt", sim: "pt",
  hola: "es", gracias: "es", "sí": "es",
  ciao: "it", buongiorno: "it", grazie: "it", "sì": "it",
  bonjour: "fr", salut: "fr", merci: "fr", oui: "fr",
  hallo: "de", danke: "de", ja: "de",
  "привет": "ru", "спасибо": "ru", "да": "ru",
  "你好": "zh", "谢谢": "zh", "是": "zh",
  "こんにちは": "ja", "ありがとう": "ja", "はい": "ja",
  "مرحبا": "ar", "شكرا": "ar", "نعم": "ar",
  "שלום": "he", "תודה": "he", "כן": "he",
};

const TOKEN_RE = /[\p{L}\p{M}]+/gu;
const MIN_DECISIVE_SCORE = 3;
const MIN_MARGIN = 2;

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(TOKEN_RE) ?? []).filter(Boolean);
}

/**
 * A message is "short" when it is a single token of at most three characters
 * (or has no letters). These are the "ok", "lo", "hi", "sim" cases: they defer
 * to the most recent clearly detected language.
 */
export function isShortMessage(text: string): boolean {
  const tokens = tokenize(text);
  if (tokens.length === 0) return true;
  return tokens.length === 1 && tokens[0].length <= 3;
}

function scoreLatin(text: string): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const locale of LATIN_LOCALES) scores[locale] = 0;
  for (const token of tokenize(text)) {
    // Match the token and its fully-collapsed form so "ajudaaaa" counts.
    const collapsed = collapseAllRepeats(token);
    for (const locale of LATIN_LOCALES) {
      if (WORD_SETS[locale].has(token) || (collapsed !== token && WORD_SETS[locale].has(collapsed))) {
        scores[locale] += 3;
      }
    }
  }
  for (const [pattern, weights] of DIACRITIC_SIGNALS) {
    if (!pattern.test(text)) continue;
    for (const [locale, weight] of Object.entries(weights)) {
      scores[locale] = (scores[locale] ?? 0) + (weight ?? 0);
    }
  }
  return scores;
}

function ranked(scores: Record<string, number>): Array<{ locale: SupportedLocale; score: number }> {
  return (Object.entries(scores) as Array<[SupportedLocale, number]>)
    .map(([locale, score]) => ({ locale, score }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Detect the language of one message. Deterministic and pure.
 * Returns `locale: null` when the message carries no decisive signal.
 */
export function detectMessageLanguage(message: string): LanguageDetection {
  const text = (message ?? "").normalize("NFC").trim();
  const short = isShortMessage(text);
  if (!text) return { locale: null, confidence: 0, reason: "none", short: true };

  const script = detectScript(text);
  if (script) {
    return { locale: script, confidence: 0.95, reason: "script", short };
  }

  const tokens = tokenize(text);
  if (tokens.length === 1) {
    const token = tokens[0];
    // "Hellooooo", "Holaaaaa", "Oiiiiiiiiii" are greetings too: match the
    // elongated and fully-collapsed forms, not just the exact spelling.
    const greeting = GREETINGS[token] ?? GREETINGS[collapseElongations(token)] ??
      GREETINGS[collapseAllRepeats(token)];
    if (greeting) {
      return { locale: greeting, confidence: 0.8, reason: "greeting", short };
    }
  }

  const rankedScores = ranked(scoreLatin(text));
  const top = rankedScores[0];
  const second = rankedScores[1];
  if (top && top.score >= MIN_DECISIVE_SCORE && top.score - (second?.score ?? 0) >= MIN_MARGIN) {
    const total = rankedScores.reduce((sum, entry) => sum + entry.score, 0) || 1;
    return {
      locale: top.locale,
      confidence: Math.min(0.95, 0.5 + (top.score / total) * 0.5),
      reason: "lexicon",
      short,
    };
  }

  return { locale: null, confidence: 0, reason: "none", short };
}

/** True only when a different language is confidently detected. */
export function isAnswerInLanguage(text: string, target: SupportedLocale): boolean {
  const detection = detectMessageLanguage(text);
  if (!detection.locale) return true;
  return detection.locale === target;
}

// ---------------------------------------------------------------------------
// Explicit language-switch requests ("fala português", "speak english")
//
// A customer asking the assistant to use another language is not a knowledge
// question. It is answered with one short acknowledgement in the requested
// language, and it sets the conversation language from that point on.
// ---------------------------------------------------------------------------

const LANGUAGE_NAMES: Array<[RegExp, SupportedLocale]> = [
  [/\bportug(?:u[eê]s|ese)\b/i, "pt"],
  [/\benglish\b|\bingl[eê]s\b/i, "en"],
  [/\bespa[nñ]ol\b|\bspanish\b|\bcastellano\b/i, "es"],
  [/\bitalian[oa]?\b|\bitaliano\b/i, "it"],
  [/\bfran[cç](?:a|e)is\b|\bfrench\b/i, "fr"],
  [/\bdeutsch\b|\bgerman\b|\balem[aã]o\b/i, "de"],
  [/русск/i, "ru"],
  [/中文|汉语|漢語|chinese|chin[eê]s/i, "zh"],
  [/日本語|japanese|japon[eê]s/i, "ja"],
  [/العربية|arabic|[aá]rabe/i, "ar"],
  [/עברית|hebrew|hebraico/i, "he"],
];

/** A verb that turns a language name into a request. */
const SWITCH_CUES = [
  /\b(fala|falar|fale|falam|responda|responde|responder|consegue|consegues|pode|posso|quero)\b/,
  /\b(speak|talk|answer|reply|respond|write|can you|do you)\b/,
  /\b(habla|hablar|responde|responder|contesta|puedes)\b/,
  /\b(parle|parler|r[ée]ponds|r[ée]pondre|peux)\b/,
  /\b(sprich|sprechen|antworte|antworten|kannst)\b/,
  /\b(говори|говорить|ответь|отвечай|скажи|можешь)\b/,
  /说|回答|用|请/,
  /話して|答えて|できます/,
  /تحدث|أجب|تكلم|يمكنك/,
  /דבר|ענה|אפשר/,
];

/** "in <language>" / "em <idioma>" / "по-русски" forms. */
const SWITCH_PREPOSITIONS = [
  /\bem\s+(portugu[eê]s|ingl[eê]s|espanhol|italiano|franc[eê]s|alem[aã]o|russo)\b/i,
  /\bin\s+(english|portuguese|spanish|italian|french|german|russian|chinese|japanese|arabic|hebrew)\b/i,
  /\ben\s+(espa[nñ]ol|ingl[eé]s|portugu[eé]s|italiano|franc[eé]s|alem[aá]n)\b/i,
  /\bauf\s+deutsch\b/i,
  /по-?русски/i,
  /用中文|用汉语|中文回答/,
  /日本語で/,
  /بالعربية/,
  /בעברית/,
];

const NEGATED_SWITCH =
  /\b(n[aã]o falo|nao falo|don'?t speak|do not speak|no hablo|je ne parle pas|spreche kein|не говорю)\b/i;

function languageNamed(text: string): SupportedLocale | null {
  for (const [pattern, locale] of LANGUAGE_NAMES) {
    if (pattern.test(text)) return locale;
  }
  return null;
}

/**
 * Detect an explicit request to answer in another language. Returns the target
 * locale, or null. A bare language name ("português?") also counts, because in
 * a support chat there is nothing else it can mean.
 */
export function detectLanguageSwitchRequest(message: string): SupportedLocale | null {
  const text = (message ?? "").normalize("NFC");
  if (!text.trim() || NEGATED_SWITCH.test(text)) return null;
  const target = languageNamed(text);
  if (!target) return null;
  if (SWITCH_CUES.some((p) => p.test(text))) return target;
  if (SWITCH_PREPOSITIONS.some((p) => p.test(text))) return target;
  return tokenize(text).length <= 2 ? target : null;
}

/** Words that only describe the language switch itself. */
const SWITCH_FILLER = new Set([
  "fala", "falar", "fale", "falam", "falo", "responde", "responda", "responder", "consegue",
  "consegues", "conseguem", "pode", "posso", "podem", "quero", "por", "favor", "agora",
  "ok", "sim", "voce", "voces", "tu", "usted", "ustedes",
  "speak", "talk", "answer", "reply", "respond", "write", "can", "could", "would",
  "do", "does", "did", "you", "please",
  "habla", "hablar", "contesta", "puedes", "puede", "pueden", "puedo",
  "parle", "parler", "reponds", "repondre", "peux", "pouvez",
  "sprich", "sprechen", "antworte", "antworten", "kannst", "konnen", "bitte",
  "говори", "говорить", "ответь", "отвечай", "скажи", "можешь", "пожалуйста",
  "in", "em", "en", "auf", "no", "now", "just", "only", "aqui", "here", "use",
  "usar", "utiliza", "conversar", "conversa",
]);

const LANGUAGE_WORDS = new Set([
  "portugues", "portuguese", "ingles", "english", "espanol", "spanish", "castellano",
  "italiano", "italian", "frances", "french", "alemao", "german", "deutsch", "russo",
  "russian", "chines", "chinese", "japones", "japanese", "arabe", "arabic", "hebraico",
  "hebrew", "中文", "汉语", "漢語", "日本語", "العربية", "עברית",
]);

/**
 * True when the message only asks for a language switch and carries no other
 * topic. "Fala português" is only a switch; "fala português, como pago?" is a
 * switch plus a question and must be answered in Portuguese.
 */
export function isLanguageSwitchOnly(message: string): boolean {
  const tokens = tokenize(normalizeQuery(message));
  return tokens.length > 0 &&
    tokens.every((token) => SWITCH_FILLER.has(token) || LANGUAGE_WORDS.has(token));
}

/** The most recent explicit language switch in the conversation, if any. */
export function requestedLanguageFromHistory(history: ChatTurn[]): SupportedLocale | null {
  for (let i = history.length - 1; i >= 0; i--) {
    // Only the customer can request a language. An assistant turn may legitimately
    // list the supported languages ("You can write in English, Português, ...").
    if (history[i].role !== "user") continue;
    const target = detectLanguageSwitchRequest(history[i].content);
    if (target) return target;
  }
  return null;
}

export interface ResolvedLanguage {
  locale: SupportedLocale;
  /** Where the decision came from, for observability (never user data). */
  source: "message" | "history" | "locale";
  /** Language detected in the latest message, if any. */
  detected: SupportedLocale | null;
}

function mostRecentHistoryLanguage(history: ChatTurn[]): SupportedLocale | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const turn = history[i];
    if (turn.role !== "user") continue;
    const detection = detectMessageLanguage(turn.content);
    // A short greeting or script match is still a clear signal ("olá", "你好").
    if (detection.locale && (!detection.short || detection.confidence >= 0.8)) {
      return detection.locale;
    }
  }
  return null;
}

/**
 * Decide the reply language. The website locale is the LAST resort: a clear
 * message language always wins, even when it differs from the site locale.
 */
export function resolveResponseLanguage(input: {
  message: string;
  history: ChatTurn[];
  locale: string;
}): ResolvedLanguage {
  const website = normalizeLocale(input.locale);
  const current = detectMessageLanguage(input.message);

  // The latest message's own language always wins when it is clear.
  if (current.locale && !current.short) {
    return { locale: current.locale, source: "message", detected: current.locale };
  }

  // An explicit switch ("fala português") persists for the rest of the chat.
  const requested = requestedLanguageFromHistory(input.history);
  if (requested) {
    return { locale: requested, source: "history", detected: current.locale };
  }

  const recent = mostRecentHistoryLanguage(input.history);
  if (recent) {
    return { locale: recent, source: "history", detected: current.locale };
  }

  if (current.locale) {
    return { locale: current.locale, source: "message", detected: current.locale };
  }

  return { locale: website, source: "locale", detected: null };
}

// ============================================================================
// World-wide detection
//
// The 11 shipping locales above decide which localized strings are used. This
// layer answers a different question: WHICH LANGUAGE IS THE CUSTOMER WRITING?
// It covers every major script plus ~40 Latin-script languages, so a Dutch,
// Polish, Turkish, Vietnamese, Korean or Hindi message is never treated as
// "unintelligible input" or misclassified as Portuguese/Spanish.
//
// Response policy:
//   * a supported language -> its own localized strings;
//   * any other detected language -> reply text is English (the only approved
//     deterministic wording), the model is instructed to answer in the
//     customer's language when a provider is configured, and the reply carries
//     an honest one-line notice (see messages.ts).
// ============================================================================

/** Display names used in the prompt. The model needs the name, not a code. */
export const WORLD_LANGUAGE_NAMES: Record<string, string> = {
  en: "English", pt: "Portuguese", es: "Spanish", it: "Italian", fr: "French",
  de: "German", ru: "Russian", zh: "Chinese", ja: "Japanese", ar: "Arabic",
  he: "Hebrew", nl: "Dutch", pl: "Polish", tr: "Turkish", id: "Indonesian",
  ms: "Malay", vi: "Vietnamese", sv: "Swedish", da: "Danish", no: "Norwegian",
  fi: "Finnish", cs: "Czech", sk: "Slovak", hu: "Hungarian", ro: "Romanian",
  uk: "Ukrainian", bg: "Bulgarian", sr: "Serbian", mk: "Macedonian",
  be: "Belarusian", hr: "Croatian", sl: "Slovenian", sq: "Albanian",
  is: "Icelandic", et: "Estonian", lv: "Latvian", lt: "Lithuanian",
  ca: "Catalan", gl: "Galician", eu: "Basque", el: "Greek", fa: "Persian",
  ur: "Urdu", hi: "Hindi", mr: "Marathi", ne: "Nepali", bn: "Bengali",
  pa: "Punjabi", gu: "Gujarati", ta: "Tamil", te: "Telugu", kn: "Kannada",
  ml: "Malayalam", si: "Sinhala", th: "Thai", lo: "Lao", km: "Khmer",
  my: "Burmese", bo: "Tibetan", ka: "Georgian", hy: "Armenian", am: "Amharic",
  ko: "Korean", sw: "Swahili", af: "Afrikaans", tl: "Filipino", ha: "Hausa",
  yo: "Yoruba", zu: "Zulu", so: "Somali",
};

export function languageName(code: string): string {
  return WORLD_LANGUAGE_NAMES[code] ?? code;
}

export function isSupportedLanguage(code: string | null): boolean {
  return Boolean(code) && (SUPPORTED_LOCALES as readonly string[]).includes(code as string);
}

const EXTRA_LATIN_WORDS: Record<string, string[]> = {
  nl: ["ik", "jij", "het", "een", "niet", "wat", "hoe", "waar", "wanneer", "waarom",
    "hallo", "hoi", "bedankt", "alsjeblieft", "graag", "vraag", "rekening", "betaling",
    "hulp", "heb", "kan", "wil", "moet", "met", "voor", "van", "dit", "dat", "mijn", "stuur", "betalen", "kunnen", "jullie", "mij", "helpen", "hoofdstad",
    "verificatiecode", "beveiligingscode", "wachtwoord", "sms", "gehackt", "gestolen",
    "geblokkeerd", "opgelicht", "fraude", "phishing", "pix"],
  pl: ["jest", "nie", "jak", "co", "gdzie", "kiedy", "dlaczego", "cześć", "dziękuję",
    "proszę", "pytanie", "konto", "płatność", "płatności", "pomoc", "mogę", "chcę",
    "muszę", "dla", "ten", "to", "czy", "kod", "hasło", "zhakowane", "skradzione",
    "oszustwo", "phishing", "pix", "wyślij", "weryfikacyjny"],
  tr: ["bir", "ve", "bu", "ne", "nasıl", "nerede", "neden", "merhaba", "teşekkür",
    "teşekkürler", "lütfen", "soru", "hesap", "ödeme", "yardım", "istiyorum",
    "yapabilir", "için", "var", "yok", "kodu", "şifre", "ile", "miyim", "mıyım", "ödeyebilir", "ödemek", "hacklendi", "çalındı",
    "dolandırıcılık", "pix", "doğrulama", "kodunu", "gönder"],
  id: ["saya", "aku", "tidak", "apa", "bagaimana", "di mana", "mengapa", "halo",
    "terima kasih", "tolong", "pertanyaan", "akun", "pembayaran", "bantuan",
    "bisa", "ingin", "untuk", "yang", "dan", "kode", "sandi", "diretas", "penipuan",
    "pix", "kirim", "verifikasi"],
  ms: ["saya", "tidak", "apa", "bagaimana", "di mana", "mengapa", "hai", "terima kasih",
    "tolong", "soalan", "akaun", "pembayaran", "bantuan", "boleh", "mahu", "untuk",
    "yang", "dan", "kod", "kata", "laluan", "pix"],
  vi: ["tôi", "không", "gì", "như thế nào", "ở đâu", "tại sao", "xin chào", "cảm ơn",
    "vui lòng", "câu hỏi", "tài khoản", "thanh toán", "hỗ trợ", "có thể", "muốn",
    "và", "của", "mã", "mật khẩu", "bị hack", "lừa đảo", "pix", "bằng", "thanh", "toán", "có", "thể"],
  sv: ["jag", "inte", "vad", "hur", "var", "när", "varför", "hej", "tack", "snälla",
    "fråga", "konto", "betalning", "hjälp", "kan", "vill", "måste", "för", "och",
    "den", "det", "kod", "lösenord", "hackad", "bedrägeri", "pix", "mitt", "hackat", "är", "skicka", "verifieringskoden", "verifieringskod"],
  da: ["jeg", "ikke", "hvad", "hvordan", "hvor", "hvornår", "hvorfor", "hej", "tak",
    "venligst", "spørgsmål", "konto", "betaling", "hjælp", "kan", "vil", "skal",
    "for", "og", "den", "det", "kode", "adgangskode", "hacket", "svindel", "pix", "min", "er", "betale", "send", "bekræftelseskoden", "blev", "gerne", "mit", "kort"],
  no: ["jeg", "ikke", "hva", "hvordan", "hvor", "når", "hvorfor", "hei", "takk",
    "vennligst", "spørsmål", "konto", "betaling", "hjelp", "kan", "vil", "skal",
    "for", "og", "den", "det", "kode", "passord", "hacket", "svindel", "pix", "min", "er", "betale", "send", "bekreftelseskoden", "ble", "ønsker", "kortet", "kort"],
  fi: ["minä", "en", "mitä", "miten", "missä", "milloin", "miksi", "hei", "kiitos",
    "kysymys", "tili", "maksu", "apua", "voin", "haluan", "ja", "on", "koodi",
    "salasana", "hakkeroidu", "petos", "pix", "luottokortti", "luottokorttini", "varastettu", "voinko", "maksaa", "pixillä", "lähetä", "vahvistuskoodi"],
  cs: ["já", "není", "co", "jak", "kde", "kdy", "proč", "ahoj", "děkuji", "prosím",
    "dotaz", "mám", "účet", "platba", "pomoc", "můžu", "chci", "kód", "heslo",
    "napaden", "podvod", "pix", "mohu", "platit", "pixem", "pošli", "ověřovací"],
  sk: ["ja", "nie", "čo", "ako", "kde", "kedy", "prečo", "ahoj", "ďakujem", "prosím",
    "otázka", "otázku", "účet", "platba", "pomoc", "môžem", "chcem", "mám", "deň", "a", "je", "kód", "heslo",
    "podvod", "pix", "môj", "bol", "napadnutý"],
  hu: ["én", "nem", "mi", "hogyan", "hol", "mikor", "miért", "szia", "köszönöm",
    "kérem", "kérdés", "fiók", "fizetés", "segítség", "tudok", "akarok", "és",
    "van", "kód", "jelszó", "feltörve", "csalás", "pix", "feltörték", "fiókomat", "fizethetek", "pixszel", "küldd", "ellenőrző", "kódot"],
  ro: ["eu", "nu", "ce", "cum", "unde", "când", "de ce", "bună", "mulțumesc", "te rog",
    "întrebare", "cont", "plată", "ajutor", "pot", "vreau", "și", "este", "cod",
    "parolă", "spart", "fraudă", "pix", "contul", "fost", "spart", "trimite", "codul", "verificare"],
  uk: ["я", "не", "що", "як", "де", "коли", "чому", "привіт", "дякую", "будь ласка",
    "питання", "рахунок", "оплата", "допомога", "можу", "хочу", "і", "це", "код",
    "пароль", "зламали", "шахрайство", "pix", "оплатити", "можна", "надішли", "підтвердження"],
  bg: ["аз", "не", "какво", "как", "къде", "кога", "защо", "здравейте", "благодаря",
    "моля", "въпрос", "сметка", "плащане", "помощ", "мога", "искам", "и", "е",
    "код", "парола", "хакнаха", "измама", "pix", "платя", "виж", "изпрати", "потвърждение", "кода"],
  el: ["εγώ", "δεν", "τι", "πώς", "πού", "πότε", "γιατί", "γεια", "ευχαριστώ",
    "παρακαλώ", "ερώτηση", "λογαριασμός", "πληρωμή", "βοήθεια", "μπορώ", "θέλω",
    "και", "είναι", "κωδικός", "κωδικό", "χακαρίστηκε", "απάτη", "pix"],
  hr: ["ja", "nije", "što", "kako", "gdje", "kada", "zašto", "bok", "hvala", "molim",
    "pitanje", "račun", "plaćanje", "pomoć", "mogu", "želim", "i", "je", "kod",
    "lozinka", "hakiran", "prijevara", "pix"],
  sl: ["jaz", "ni", "kaj", "kako", "kje", "kdaj", "zakaj", "zdravo", "hvala", "prosim",
    "vprašanje", "račun", "plačilo", "pomoč", "lahko", "želim", "in", "je", "koda",
    "geslo", "vdor", "goljufija", "pix"],
  sq: ["unë", "nuk", "çfarë", "si", "ku", "kur", "pse", "përshëndetje", "faleminderit",
    "ju lutem", "pyetje", "llogari", "pagesë", "ndihmë", "mund", "dua", "dhe", "është",
    "kod", "fjalëkalim", "hakuar", "mashtrim", "pix"],
  is: ["ég", "ekki", "hvað", "hvernig", "hvar", "hvenær", "af hverju", "halló", "takk",
    "vinsamlegast", "spurning", "reikningur", "greiðsla", "hjálp", "get", "vil",
    "og", "er", "kóði", "lykilorð", "hakkaður", "svik", "pix"],
  et: ["mina", "ei", "mis", "kuidas", "kus", "millal", "miks", "tere", "aitäh",
    "palun", "küsimus", "konto", "makse", "abi", "saan", "tahan", "ja", "on",
    "kood", "parool", "häkitud", "pettus", "pix"],
  lv: ["es", "nav", "kas", "kā", "kur", "kad", "kāpēc", "sveiki", "paldies", "lūdzu",
    "jautājums", "konts", "maksājums", "palīdzība", "varu", "gribu", "un", "ir",
    "kods", "parole", "uzlauzts", "krāpšana", "pix"],
  lt: ["aš", "ne", "kas", "kaip", "kur", "kada", "kodėl", "sveiki", "ačiū", "prašau",
    "klausimas", "klausimą", "turiu", "sąskaita", "mokėjimas", "pagalba", "galiu", "noriu", "ir", "yra",
    "kodas", "slaptažodis", "įsilaužė", "sukčiavimas", "pix"],
  ca: ["vull", "necessito", "pregunta", "gràcies", "bon dia", "compte", "pagament",
    "ajuda", "puc", "això", "aquest", "aquesta", "amb", "però", "també", "on",
    "com", "què", "sóc", "estic", "fer", "codi", "contrasenya", "clonada", "frau", "pix"],
  gl: ["grazas", "teño", "unha", "iso", "aquilo", "podo", "moito", "onde", "pregunta",
    "conta", "pagamento", "axuda", "quero", "código", "contrasinal", "clonada",
    "fraude", "pix"],
  eu: ["kaixo", "zer", "nola", "non", "noiz", "zergatik", "eskerrik", "galdera",
    "ordainketa", "laguntza", "nahi", "dut", "eta", "da", "kontu", "pasahitza", "pix"],
  af: ["ek", "nie", "wat", "hoe", "waar", "wanneer", "waarom", "hallo", "dankie",
    "asseblief", "vraag", "het", "rekening", "betaling", "hulp", "kan", "wil", "en", "is",
    "kode", "wagwoord", "pix"],
  sw: ["mimi", "si", "nini", "vipi", "wapi", "lini", "kwa nini", "habari", "asante",
    "tafadhali", "swali", "akaunti", "malipo", "msaada", "naweza", "nataka", "na",
    "ni", "msimbo", "neno", "la", "siri", "akaunti", "yangu", "imedukuliwa", "imeibiwa", "utapeli", "pix"],
  tl: ["ako", "hindi", "ano", "paano", "saan", "kailan", "bakit", "kumusta", "salamat",
    "pakisuyo", "tanong", "account", "pagbabayad", "tulong", "pwede", "gusto", "at",
    "ay", "code", "password", "pix"],
  ha: ["ni", "ba", "me", "yaya", "ina", "lokaci", "don", "sannu", "na gode", "allah",
    "tambaya", "asusu", "biya", "taimako", "zan iya", "ina so", "da", "ne", "lambar",
    "kalmar sirri", "pix"],
  yo: ["mo", "ko", "kini", "bawo", "nibo", "nigba", "kilode", "e se",
    "jowo", "ibeere", "akoto", "sisanwo", "iranwo", "le", "fe", "ati", "ni", "koodu",
    "pix"],
  zu: ["ngi", "cha", "ini", "kanjani", "kuphi", "nini", "kungani", "sawubona",
    "ngiyabonga", "ngicela", "umbuzo", "i-akhawunti", "inkokhelo", "usizo", "ngingakwazi",
    "ngifuna", "futhi", "yi", "ikhodi", "iphasiwedi", "pix"],
  so: ["aan", "ma", "maxaa", "sidee", "xaggee", "goorma", "waayo", "salaam", "mahadsanid",
    "fadlan", "su'aal", "akoontiga", "lacag", "caawimaad", "kartaa", "rabaa", "iyo",
    "waa", "koodhka", "pix"],
};

const WORLD_LATIN_CODES = [
  ...(Object.keys(STRONG_WORDS) as string[]),
  ...Object.keys(EXTRA_LATIN_WORDS),
];

const WORLD_WORD_SETS: Record<string, Set<string>> = {};
for (const code of WORLD_LATIN_CODES) {
  const words = [
    ...(code in STRONG_WORDS ? STRONG_WORDS[code as keyof typeof STRONG_WORDS] : []),
    ...(EXTRA_LATIN_WORDS[code] ?? []),
  ];
  // Store each word with and without diacritics: "já" and "ja" are the same
  // token for scoring, so an accented Portuguese word is not mistaken for Czech.
  WORLD_WORD_SETS[code] = new Set(words.flatMap((word) => [word, stripDiacritics(word)]));
}

const WORLD_DIACRITICS: Array<[RegExp, Record<string, number>]> = [
  [/[ãõ]/i, { pt: 2 }],
  [/[ñ¿¡]/i, { es: 3 }],
  [/ß/, { de: 3 }],
  [/œ/i, { fr: 3 }],
  [/[ìò]/i, { it: 2 }],
  [/ç/i, { pt: 1, fr: 1, ca: 1, tr: 1 }],
  [/[ąęłżźćńś]/i, { pl: 3 }],
  [/[ğışöü]/i, { tr: 2 }],
  [/[ơưđạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i, { vi: 3 }],
  [/[åäö]/i, { sv: 1, fi: 1 }],
  [/[æø]/i, { da: 2, no: 2 }],
  [/[őű]/i, { hu: 3 }],
  [/[ăâîșț]/i, { ro: 3 }],
  [/[іїєґ]/i, { uk: 2 }],
  [/[čšž]/i, { sl: 2, hr: 1, cs: 1, sk: 1 }],
  [/[ěščřžýáíéů]/i, { cs: 2 }],
  [/[ľĺŕôä]/i, { sk: 1 }],
];

const WORLD_GREETINGS: Record<string, string> = {
  hello: "en", hi: "en", hey: "en", "olá": "pt", ola: "pt", oi: "pt",
  hola: "es", ciao: "it", buongiorno: "it", bonjour: "fr", salut: "fr",
  hallo: "de", "привет": "ru", "你好": "zh", "こんにちは": "ja",
  "مرحبا": "ar", "שלום": "he", hoi: "nl", goedemorgen: "nl",
  alo: "pt", "alô": "pt", eai: "pt", eae: "pt", opa: "pt", fala: "pt", salve: "pt",
  "bom dia": "pt", "boa tarde": "pt", "boa noite": "pt",
  "cześć": "pl", czesc: "pl", merhaba: "tr", halo: "id", "xin chào": "vi",
  hej: "sv", terve: "fi", ahoj: "cs", szia: "hu", "bună": "ro", buna: "ro",
  "привіт": "uk", "здравейте": "bg", "здраво": "sr", "γεια": "el",
  "سلام": "fa", "ہیلو": "ur", "नमस्ते": "hi", "হ্যালো": "bn", "வணக்கம்": "ta",
  "నమస్తే": "te", "ನಮಸ್ಕಾರ": "kn", "നമസ്കാരം": "ml", "සුබ": "si",
  "สวัสดี": "th", "ສະບາຍດີ": "lo", "សួស្តី": "km", "မင်္ဂလာပါ": "my",
  "ሰላም": "am", "გამარჯობა": "ka", "բարև": "hy", "안녕하세요": "ko",
  habari: "sw", kumusta: "tl", sannu: "ha", bawo: "yo",
  sawubona: "zu", salaan: "so", kaixo: "eu",
  hei: "no", tere: "et", "halló": "is", "p\u00ebrsh\u00ebndetje": "sq", "dobrý den": "cs", "dobry den": "cs", "dobrý deň": "sk",
  bok: "hr", "buenos días": "es", "guten tag": "de",
};

const SCRIPT_LANGUAGE_TESTS: Array<[RegExp, string]> = [
  // Cyrillic: disambiguate before falling back to Russian.
  [/[іїєґ]/i, "uk"],
  [/[ђћљњџ]/i, "sr"],
  [/[ќѓѕ]/i, "mk"],
  [/[ў]/i, "be"],
  [/чи |можна|оплатити|надішли|підтвердження|зламали|вкрали|шахрайство|мене/iu, "uk"],
  [/здравейте|благодаря|моля|въпрос|сметка|плащане|помощ|искам|какво|къде|кога|защо|изпрати|потвърждение|мога|платя|хакна|акаунт/iu, "bg"],
  [/[\u0400-\u04FF]/, "ru"],
  // Greek.
  [/[\u0370-\u03FF]/, "el"],
  // Hebrew.
  [/[\u0590-\u05FF]/, "he"],
  // Arabic script: Persian and Urdu have distinctive letters, Arabic is default.
  [/[\u0679\u0688\u0691\u06BA\u06D2\u06D3]/, "ur"],
  [/[\u067E\u0686\u0698\u06A9\u06AF]/, "fa"],
  [/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/, "ar"],
  // Indic scripts (one block per language, in Unicode order).
  [/[\u0900-\u097F]/, "hi"],
  [/[\u0980-\u09FF]/, "bn"],
  [/[\u0A00-\u0A7F]/, "pa"],
  [/[\u0A80-\u0AFF]/, "gu"],
  [/[\u0B00-\u0B7F]/, "or"],
  [/[\u0B80-\u0BFF]/, "ta"],
  [/[\u0C00-\u0C7F]/, "te"],
  [/[\u0C80-\u0CFF]/, "kn"],
  [/[\u0D00-\u0D7F]/, "ml"],
  [/[\u0D80-\u0DFF]/, "si"],
  // Southeast Asia.
  [/[\u0E00-\u0E7F]/, "th"],
  [/[\u0E80-\u0EFF]/, "lo"],
  [/[\u1000-\u109F]/, "my"],
  [/[\u1780-\u17FF]/, "km"],
  // Other scripts.
  [/[\u0530-\u058F]/, "hy"],
  [/[\u10A0-\u10FF]/, "ka"],
  [/[\u1200-\u137F]/, "am"],
  [/[\u0F00-\u0FFF]/, "bo"],
  [/[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/, "ko"],
  // Kana before Han: Japanese text mixes kana with kanji.
  [/[\u3040-\u30FF]/, "ja"],
  [/[\u3400-\u4DBF\u4E00-\u9FFF]/, "zh"],
];

function detectWorldScript(text: string): string | null {
  for (const [pattern, code] of SCRIPT_LANGUAGE_TESTS) {
    if (pattern.test(text)) return code;
  }
  return null;
}

export interface WorldLanguageDetection {
  /** Detected language code, or null when there is no decisive signal. */
  code: string | null;
  name: string | null;
  /** True when the code is one of the 11 shipping locales. */
  supported: boolean;
  confidence: number;
  reason: LanguageReason;
  short: boolean;
}

/** Portuguese-style diminutives: "oiki", "oizinho", "oikinha", "oiequinho". */
const GREETING_SUFFIXES = [
  "quinho", "quinha", "kinho", "kinha", "zinho", "zinha", "kii", "ki", "k", "zito", "zin",
];

function diminutiveGreeting(token: string): string | null {
  for (const suffix of GREETING_SUFFIXES) {
    if (!token.endsWith(suffix) || token.length <= suffix.length + 1) continue;
    const base = token.slice(0, token.length - suffix.length);
    const code = WORLD_GREETINGS[base] ?? WORLD_GREETINGS[collapseAllRepeats(base)];
    if (code) return code;
  }
  return null;
}

function worldGreeting(text: string): string | null {
  const tokens = tokenize(text);
  const first = tokens[0];
  // "Hallo, ik heb een vraag" starts with a greeting that German and Dutch
  // share; only a genuinely short message is classified by its greeting.
  if (!first || tokens.length > 3) return null;
  const candidates = [tokens.join(" "), first, collapseElongations(first), collapseAllRepeats(first)];
  for (const candidate of candidates) {
    const code = WORLD_GREETINGS[candidate];
    if (code) return code;
  }
  return diminutiveGreeting(collapseAllRepeats(first)) ?? diminutiveGreeting(first);
}

/**
 * True when the message opens with a greeting in any covered language, even
 * when it carries a short follow-up ("Hallo, ik heb een vraag"). Used only as
 * a fallback when no approved article matched, so a real question wins.
 */
/** Greetings shared by two languages; used only as a boolean, never to pick one. */
const AMBIGUOUS_GREETINGS = new Set(["sveiki", "labas", "labdien", "hei", "hej"]);

export function isWorldGreetingMessage(message: string): boolean {
  const tokens = tokenize((message ?? "").normalize("NFC"));
  if (!tokens.length || tokens.length > 10) return false;
  const first = tokens[0];
  const firstTwo = tokens.slice(0, 2).join(" ");
  if (AMBIGUOUS_GREETINGS.has(first.toLowerCase()) || AMBIGUOUS_GREETINGS.has(firstTwo.toLowerCase())) return true;
  if (
    WORLD_GREETINGS[first] ??
      WORLD_GREETINGS[firstTwo] ??
      WORLD_GREETINGS[collapseAllRepeats(first)]
  ) return true;
  // Scripts without spaces (Japanese, Chinese, Korean) tokenize a whole
  // sentence as one token: match a known greeting as a prefix.
  const text = (message ?? "").normalize("NFC").trim().toLowerCase();
  return Object.keys(WORLD_GREETINGS)
    .filter((key) => key.length >= 2 && [...key].some((ch) => (ch.codePointAt(0) ?? 0) > 127))
    .some((key) => text.startsWith(key));
}

/**
 * A greeting plus a follow-up ("hello, I have a question") is not a bare
 * greeting. Used so a bare "hello" keeps reaching the model path, while
 * "Hallo, ik heb een vraag" gets a greeting in a language we cannot template.
 */
export function isGreetingWithFollowUp(message: string): boolean {
  const text = (message ?? "").normalize("NFC").trim().toLowerCase();
  const compact = text.replace(/[^\p{L}\p{M}]/gu, "");
  if (!compact) return false;
  if (WORLD_GREETINGS[compact] ?? WORLD_GREETINGS[collapseAllRepeats(compact)]) return false;
  return isWorldGreetingMessage(text);
}

/** Detect the language of a message across every major world language. */
export function detectWorldLanguage(message: string): WorldLanguageDetection {
  const text = (message ?? "").normalize("NFC").trim();
  const short = isShortMessage(text);
  if (!text) return { code: null, name: null, supported: false, confidence: 0, reason: "none", short };

  // Small talk first: "q tal" / "howareyou" are not knowledge questions, and
  // an ambiguous phrase ("que tal" / "qué tal") intentionally returns no
  // language so the conversation history decides before the UI locale.
  const smallTalk = detectSmallTalk(text);
  if (smallTalk.matched) {
    if (!smallTalk.language) {
      return { code: null, name: null, supported: false, confidence: 0, reason: "smalltalk", short };
    }
    return {
      code: smallTalk.language,
      name: languageName(smallTalk.language),
      supported: isSupportedLanguage(smallTalk.language),
      confidence: 0.9,
      reason: "smalltalk",
      short,
    };
  }

  const script = detectWorldScript(text);
  if (script) {
    return {
      code: script,
      name: languageName(script),
      supported: isSupportedLanguage(script),
      confidence: 0.95,
      reason: "script",
      short,
    };
  }

  const greeting = worldGreeting(text);
  if (greeting) {
    return {
      code: greeting,
      name: languageName(greeting),
      supported: isSupportedLanguage(greeting),
      confidence: 0.8,
      reason: "greeting",
      short,
    };
  }

  const scores: Record<string, number> = {};
  for (const code of WORLD_LATIN_CODES) scores[code] = 0;
  for (const token of tokenize(text)) {
    if (token.length < 2) continue; // one-letter tokens are noise, not signal
    const stripped = stripDiacritics(token);
    const collapsed = collapseAllRepeats(stripped);
    for (const code of WORLD_LATIN_CODES) {
      const words = WORLD_WORD_SETS[code];
      if (words.has(token) || words.has(stripped) || words.has(collapsed)) scores[code] += 3;
    }
  }
  for (const [pattern, weights] of WORLD_DIACRITICS) {
    if (!pattern.test(text)) continue;
    for (const [code, weight] of Object.entries(weights)) scores[code] += weight;
  }
  const rankedScores = Object.entries(scores)
    .map(([code, score]) => ({ code, score }))
    .sort((a, b) => b.score - a.score);
  const top = rankedScores[0];
  const second = rankedScores[1];
  if (top && top.score >= MIN_DECISIVE_SCORE && top.score - (second?.score ?? 0) >= MIN_MARGIN) {
    const total = rankedScores.reduce((sum, entry) => sum + entry.score, 0) || 1;
    return {
      code: top.code,
      name: languageName(top.code),
      supported: isSupportedLanguage(top.code),
      confidence: Math.min(0.95, 0.5 + (top.score / total) * 0.5),
      reason: "lexicon",
      short,
    };
  }
  return { code: null, name: null, supported: false, confidence: 0, reason: "none", short };
}

export interface ResolvedWorldLanguage {
  /** Detected language code (never null after resolution). */
  code: string;
  name: string;
  supported: boolean;
  /** Locale whose approved deterministic strings are used. */
  locale: SupportedLocale;
  /** Where the decision came from. */
  source: "message" | "history" | "locale";
  /** True when a real detection happened (not the website fallback). */
  detected: boolean;
  confidence: number;
  reason: LanguageReason;
}

function mostRecentWorldLanguage(history: ChatTurn[]): WorldLanguageDetection | null {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role !== "user") continue;
    const detection = detectWorldLanguage(history[i].content);
    if (detection.code && (!detection.short || detection.confidence >= 0.8)) return detection;
  }
  return null;
}

/**
 * Resolve the language for the whole reply. A supported detection keeps its
 * own localized strings; any other detected language replies in English (the
 * only approved deterministic wording) while the prompt asks the model for the
 * customer's language.
 */
export function resolveWorldLanguage(input: {
  message: string;
  history: ChatTurn[];
  locale: string;
}): ResolvedWorldLanguage {
  const website = normalizeLocale(input.locale);
  const current = detectWorldLanguage(input.message);

  const fromDetection = (
    detection: WorldLanguageDetection,
    source: "message" | "history",
  ): ResolvedWorldLanguage => {
    const code = detection.code as string;
    return {
      code,
      name: languageName(code),
      supported: isSupportedLanguage(code),
      locale: isSupportedLanguage(code) ? (code as SupportedLocale) : "en",
      source,
      detected: true,
      confidence: detection.confidence,
      reason: detection.reason,
    };
  };

  if (current.code && !current.short) return fromDetection(current, "message");

  const requested = requestedLanguageFromHistory(input.history);
  if (requested) {
    return {
      code: requested,
      name: languageName(requested),
      supported: true,
      locale: requested,
      source: "history",
      detected: false,
      confidence: 0.9,
      reason: "greeting",
    };
  }

  const recent = mostRecentWorldLanguage(input.history);
  if (recent?.code) return fromDetection(recent, "history");
  if (current.code) return fromDetection(current, "message");

  return {
    code: website,
    name: languageName(website),
    supported: true,
    locale: website,
    source: "locale",
    detected: false,
    confidence: 0,
    reason: "none",
  };
}


