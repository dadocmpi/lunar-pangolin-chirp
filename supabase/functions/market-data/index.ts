// ============================================================================
// market-data — public market quotes for the homepage ticker.
//
// The browser never talks to Twelve Data and never sees the API key: the key
// lives in the Edge secret TWELVE_DATA_API_KEY (see .env.example) and is only
// used to build the upstream URL. One batched upstream call per TTL window is
// cached in memory per instance, and the response is cacheable at the edge.
//
// The response is always HTTP 200 with an explicit `available` flag so the
// client can render an honest "market data unavailable" state instead of a
// failed request (or, worse, an invented price). Quotes without a finite
// positive price are dropped.
//
// verify_jwt = false: the ticker is public, read-only marketing data.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { corsHeadersFor } from "../_shared/cors.ts";
import {
  MARKET_SYMBOLS,
  QUOTE_CACHE_TTL_MS,
  QUOTE_FETCH_TIMEOUT_MS,
  buildQuoteUrl,
  createQuoteCache,
  parseQuotes,
  quoteFailureReason,
  type MarketQuote,
} from "../_shared/market/twelveData.ts";

const cache = createQuoteCache(QUOTE_CACHE_TTL_MS);
const CACHE_CONTROL = "public, max-age=30, s-maxage=30";

function json(body: unknown, headers: Record<string, string>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, "Content-Type": "application/json" },
  });
}

function unavailable(headers: Record<string, string>, reason: string) {
  return json({ available: false, quotes: [], reason }, { ...headers, "Cache-Control": "no-store" });
}

function available(quotes: MarketQuote[], headers: Record<string, string>, stale: boolean) {
  return json(
    { available: true, quotes, fetchedAt: new Date().toISOString(), stale },
    stale ? { ...headers, "Cache-Control": "no-store" } : { ...headers, "Cache-Control": CACHE_CONTROL },
  );
}

async function fetchQuotes(apiKey: string): Promise<MarketQuote[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), QUOTE_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(buildQuoteUrl(MARKET_SYMBOLS, apiKey), {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`upstream_http_${response.status}`);
    return parseQuotes(await response.json(), MARKET_SYMBOLS);
  } finally {
    clearTimeout(timer);
  }
}

serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "GET") return json({ error: "method_not_allowed" }, corsHeaders, 405);

  const cached = cache.fresh();
  if (cached) return available(cached, corsHeaders, false);

  const apiKey = Deno.env.get("TWELVE_DATA_API_KEY");
  if (!apiKey) return unavailable(corsHeaders, "not_configured");

  try {
    const quotes = await fetchQuotes(apiKey);
    if (quotes.length > 0) {
      cache.save(quotes);
      return available(quotes, corsHeaders, false);
    }
    const stale = cache.stale();
    if (stale) return available(stale, corsHeaders, true);
    return unavailable(corsHeaders, "upstream_empty");
  } catch (error) {
    // Value-free reason only: never the key, the URL or the provider body.
    console.error("market-data_fetch_failed", quoteFailureReason(error));
    const stale = cache.stale();
    if (stale) return available(stale, corsHeaders, true);
    return unavailable(corsHeaders, "upstream_unavailable");
  }
});
