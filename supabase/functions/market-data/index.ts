// ============================================================================
// market-data — public market quotes via Twelve Data (server-side key).
//
// Returns real-time quotes for a fixed symbol list. The Twelve Data API key
// lives server-side only; the browser never sees it. Results are cached with
// a short TTL so we do not hit the upstream on every page load.
//
// Symbols without data are omitted — we never invent prices.
//
// verify_jwt = false: the marketing ticker is public and read-only.
// ============================================================================

import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { corsHeadersFor } from "../_shared/cors.ts";

// Twelve Data symbols we care about. The frontend maps these to display names.
const SYMBOLS = ["EUR/USD", "GBP/USD", "XAU/USD", "SPX", "NASDAQ", "BTC/USD", "ETH/USD"];

const TWELVE_DATA_BASE = "https://api.twelvedata.com/quote";

function getApiKey(): string | null {
  return Deno.env.get("TWELVE_DATA_API_KEY") ?? null;
}

async function fetchQuote(symbol: string, apiKey: string): Promise<{ symbol: string; price: string | null; change: string | null } | null> {
  try {
    const url = `${TWELVE_DATA_BASE}?symbol=${encodeURIComponent(symbol)}&apikey=${apiKey}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const json = await res.json();
    if (json.code || !json.close) return null;
    return {
      symbol,
      price: json.close,
      change: json.percent_change ?? null,
    };
  } catch {
    return null;
  }
}

serve((req) => {
  const corsHeaders = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "market_data_unavailable" }), {
      status: 503,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return handleGet(apiKey, corsHeaders);
});

async function handleGet(apiKey: string, corsHeaders: Record<string, string>) {
  const quotes = await Promise.all(SYMBOLS.map((s) => fetchQuote(s, apiKey)));
  const data = quotes.filter((q): q is NonNullable<typeof q> => q !== null);

  return new Response(JSON.stringify({ quotes: data, count: data.length }), {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      // Cache for 60 seconds — slow-moving market band.
      "Cache-Control": "public, max-age=60, stale-while-revalidate=120",
    },
  });
}
