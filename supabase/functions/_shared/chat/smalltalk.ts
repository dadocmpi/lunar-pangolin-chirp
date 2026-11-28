// ============================================================================
// Small talk — pure, deterministic.
//
// "Q TALLLLLL???", "howare you?", "ça va" and "wie geht's" are not product
// questions. They must never trigger knowledge retrieval, pricing or sources.
// Matching is compact (spaces and punctuation removed) and repeat-insensitive,
// so missing spaces ("howareyou") and 3+ repeated letters do not break it.
//
// When a phrase is shared by two languages ("que tal" / "qué tal") the language
// is left null, and the caller reuses the conversation language (never the UI
// locale before the history).
// ============================================================================

import { collapseAllRepeats, stripDiacritics } from "./normalize.ts";
import type { SupportedLocale } from "./language.ts";

interface SmallTalkPhrase {
  /** Compact form: lowercase, no spaces/punctuation, diacritics stripped. */
  compact: string;
  /** Detected language, or null when the phrase is ambiguous across languages. */
  language: SupportedLocale | null;
}

const PHRASES: Array<[string, SupportedLocale | null]> = [
  // Portuguese — "q tal" is written with a bare q only in Portuguese.
  ["q tal", "pt"], ["q tal?", "pt"], ["que tal", null],
  ["tudo bem", "pt"], ["tudo bom", "pt"], ["td bem", "pt"],
  ["como vai", "pt"], ["como vais", "pt"], ["beleza", "pt"],
  ["tranquilo", "pt"],
  // English.
  ["how are you", "en"], ["howareyou", "en"], ["how r u", "en"],
  ["hru", "en"], ["sup", "en"], ["whats up", "en"], ["how is it going", "en"],
  ["how you doing", "en"],
  // Spanish — the accented form is unambiguously Spanish.
  ["qué tal", "es"], ["como estas", null], ["todo bien", "es"],
  // French.
  ["ça va", "fr"], ["ca va", "fr"], ["comment vas tu", "fr"],
  ["comment ca va", "fr"],
  // German.
  ["wie gehts", "de"], ["wie geht es dir", "de"], ["wie lauft es", "de"],
  // Italian.
  ["come stai", "it"], ["tutto bene", "it"],
];

function compact(text: string): string {
  const lower = (text ?? "").toLowerCase().normalize("NFC");
  const noPunct = lower.replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
  return collapseAllRepeats(stripDiacritics(noPunct));
}

const INDEX: Array<{ compact: string; language: SupportedLocale | null }> = PHRASES.map(
  ([phrase, language]) => ({ compact: compact(phrase), language }),
);

export interface SmallTalkResult {
  matched: boolean;
  /** Language when the phrase is unambiguous, otherwise null (use history). */
  language: SupportedLocale | null;
  /** The canonical phrase, for tests/observability (never user data). */
  phrase: string | null;
}

/**
 * Detect a small-talk message. A phrase match must cover the whole message
 * (with filler words allowed), so "how are you going to pay" is NOT small talk.
 */
export function detectSmallTalk(message: string): SmallTalkResult {
  const text = compact(message);
  if (!text || text.length > 60) return { matched: false, language: null, phrase: null };
  for (const entry of INDEX) {
    if (entry.compact === text) {
      return { matched: true, language: entry.language, phrase: entry.compact };
    }
  }
  return { matched: false, language: null, phrase: null };
}

/** True when the message only contains a small-talk phrase (any language). */
export function isSmallTalk(message: string): boolean {
  return detectSmallTalk(message).matched;
}
