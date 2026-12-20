// ============================================================================
// Conversion analytics — allowlisted, non-sensitive.
//
// Phase 1 tracks only the eight product events below. Every property is
// filtered: only short primitive values under allowlisted keys are kept, and
// keys that could carry a credential or personal/financial data are dropped.
// Passwords, emails, card numbers, broker credentials, wallet addresses and
// payment identifiers must never be passed to this module.
//
// There is no third-party SDK. Events are pushed to `window.dataLayer` (if a
// tag manager is installed later) and dispatched as a `braxel:analytics`
// CustomEvent so a first-party collector can subscribe without a dependency.
// ============================================================================

export const ANALYTICS_EVENTS = [
  "view_pricing",
  "select_plan",
  "request_early_access",
  "create_account",
  "complete_registration",
  "contact_submitted",
  "tradovate_connection_started",
  "tradovate_connection_completed",
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];

export type AnalyticsProps = Record<string, string | number | boolean | undefined>;

const ALLOWED_PROP_KEYS = new Set([
  "plan",
  "planId",
  "source",
  "route",
  "mode",
  "status",
  "topic",
  "step",
  "environment",
  "locale",
]);

const SENSITIVE_KEY = /pass|senha|secret|token|email|card|cvv|cvc|iban|wallet|address|account|credential|key/i;

function sanitize(props: AnalyticsProps = {}): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(props)) {
    if (!ALLOWED_PROP_KEYS.has(key) || SENSITIVE_KEY.test(key)) continue;
    if (typeof value === "string") {
      if (value.length > 64) continue;
      out[key] = value;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      out[key] = value;
    } else if (typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Record one allowlisted event. Unknown event names are ignored, so a typo
 * can never create an untracked, unvetted event stream.
 */
export function trackEvent(event: AnalyticsEvent, props: AnalyticsProps = {}): void {
  if (!ANALYTICS_EVENTS.includes(event)) return;
  const detail = { event, ...sanitize(props), ts: Date.now() };
  try {
    const w = window as unknown as {
      dataLayer?: Array<Record<string, unknown>>;
      dispatchEvent?: (e: Event) => boolean;
    };
    if (Array.isArray(w.dataLayer)) w.dataLayer.push(detail);
    w.dispatchEvent?.(new CustomEvent("braxel:analytics", { detail }));
  } catch {
    // Analytics must never break a user action.
  }
}
