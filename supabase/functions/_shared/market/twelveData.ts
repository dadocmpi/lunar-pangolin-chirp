// ============================================================================
// Twelve Data quote helpers for the public homepage ticker.
//
// Pure functions only: URL building, response parsing, validation and a
// short-lived in-memory cache. No Deno APIs, no network, no secrets in output,
// so the module can be imported by the Edge Function and by tests.
//
// Rules enforced here:
//   * A quote is only returned when Twelve Data gives a finite positive price.
//     Anything else is dropped — we never invent or interpolate a price.
//   * The API key is only ever placed in the upstream URL; nothing derived from
//     it is returned to the caller.
// ============================================================================

export interface MarketSymbol {
  /** Twelve Data symbol id. */
  id: string;
  /** Display label used by the ticker. */
  label: string;
  /** Decimal places used to render the price. */
  decimals: number;
}

export interface MarketQuote {
  symbol: string;
  label: string;
  price: number;
  /** Percent change for the session, when the provider supplies it. */
  changePercent: number | null;
  decimals: number;
  isMarketOpen: boolean | null;
}

/** The ticker band renders this list in order. */
export const MARKET_SYMBOLS: MarketSymbol[] = [
  { id: "EUR/USD", label: "EUR/USD", decimals: 4 },
  { id: "GBP/USD", label: "GBP/USD", decimals: 4 },
  { id: "XAU/USD", label: "XAU/USD", decimals: 2 },
  { id: "SPX", label: "S&P 500", decimals: 2 },
  { id: "NDX", label: "Nasdaq", decimals: 2 },
  { id: "BTC/USD", label: "BTC", decimals: 2 },
  { id: "ETH/USD", label: "ETH", decimals: 2 },
  { id: "AAPL", label: "AAPL", decimals: 2 },
  { id: "NVDA", label: "NVDA", decimals: 2 },
];

export const TWELVE_DATA_QUOTE_URL = "https://api.twelvedata.com/quote";
export const QUOTE_CACHE_TTL_MS = 60_000;
export const QUOTE_FETCH_TIMEOUT_MS = 6_000;

export function buildQuoteUrl(
  symbols: MarketSymbol[],
  apiKey: string,
  baseUrl: string = TWELVE_DATA_QUOTE_URL,
): string {
  const list = symbols.map((s) => s.id).join(",");
  const params = new URLSearchParams({ symbol: list, apikey: apiKey });
  return `${baseUrl}?${params.toString()}`;
}

function toFiniteNumber(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

function toBoolean(value: unknown): boolean | null {
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

/**
 * Normalise one Twelve Data quote entry. Returns null when the payload carries
 * an error or no usable price, so callers drop the symbol instead of rendering
 * a placeholder number.
 */
export function parseQuote(value: unknown, symbol: MarketSymbol): MarketQuote | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  // Provider error objects look like { code: 429, message: "..." }.
  if (entry.code !== undefined && entry.close === undefined) return null;
  if (typeof entry.status === "string" && entry.status.toLowerCase() === "error") return null;

  const price = toFiniteNumber(entry.close);
  if (price === null || price <= 0) return null;

  return {
    symbol: symbol.id,
    label: symbol.label,
    price,
    changePercent: toFiniteNumber(entry.percent_change),
    decimals: symbol.decimals,
    isMarketOpen: toBoolean(entry.is_market_open),
  };
}

/**
 * Parse a `quote` response. A single requested symbol answers with a flat
 * object; several symbols answer with an object keyed by symbol id.
 */
export function parseQuotes(payload: unknown, symbols: MarketSymbol[]): MarketQuote[] {
  if (!payload || typeof payload !== "object") return [];
  const root = payload as Record<string, unknown>;
  const quotes: MarketQuote[] = [];

  for (const symbol of symbols) {
    const entry = root[symbol.id] ?? (symbols.length === 1 ? root : undefined);
    const quote = parseQuote(entry, symbol);
    if (quote) quotes.push(quote);
  }

  return quotes;
}

export interface QuoteCache {
  fresh(now?: number): MarketQuote[] | null;
  stale(): MarketQuote[] | null;
  save(quotes: MarketQuote[], now?: number): void;
}

/** Per-instance TTL cache: one upstream call per TTL window, not per request. */
export function createQuoteCache(ttlMs: number = QUOTE_CACHE_TTL_MS): QuoteCache {
  let entry: { at: number; quotes: MarketQuote[] } | null = null;

  return {
    fresh(now = Date.now()) {
      if (!entry) return null;
      return now - entry.at < ttlMs ? entry.quotes : null;
    },
    stale() {
      return entry ? entry.quotes : null;
    },
    save(quotes, now = Date.now()) {
      if (quotes.length > 0) entry = { at: now, quotes };
    },
  };
}

/** Value-free reason strings for logs; never carries the key or provider text. */
export function quoteFailureReason(error: unknown): string {
  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
    return "timeout";
  }
  return "upstream_error";
}
