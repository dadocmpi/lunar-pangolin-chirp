// ============================================================================
// Browser client for the public market ticker.
//
// Quotes come from the `market-data` Edge Function, which owns the Twelve Data
// key. This module never sees a key and never invents a price: when the
// function reports `available: false` (no key, upstream error, empty payload)
// the caller renders an explicit "unavailable" state.
// ============================================================================

import { functionsUrl, isSupabaseConfigured } from "@/integrations/supabase/client";

export interface MarketQuote {
  symbol: string;
  label: string;
  price: number;
  changePercent: number | null;
  decimals: number;
  isMarketOpen: boolean | null;
}

export interface MarketQuotesResult {
  available: boolean;
  quotes: MarketQuote[];
  stale: boolean;
}

export const EMPTY_QUOTES: MarketQuotesResult = { available: false, quotes: [], stale: false };

const CLIENT_TIMEOUT_MS = 8_000;

function toQuote(value: unknown): MarketQuote | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  const price = typeof entry.price === "number" ? entry.price : Number(entry.price);
  if (!Number.isFinite(price) || price <= 0) return null;
  if (typeof entry.label !== "string" || !entry.label) return null;
  const decimals = Number(entry.decimals);
  const changePercent = Number(entry.changePercent);

  return {
    symbol: typeof entry.symbol === "string" ? entry.symbol : entry.label,
    label: entry.label,
    price,
    decimals: Number.isFinite(decimals) ? Math.min(Math.max(decimals, 0), 8) : 2,
    changePercent: entry.changePercent === null || !Number.isFinite(changePercent) ? null : changePercent,
    isMarketOpen: typeof entry.isMarketOpen === "boolean" ? entry.isMarketOpen : null,
  };
}

/** Defensive parse: drop anything that is not a usable, positive price. */
export function normalizeMarketQuotes(payload: unknown): MarketQuotesResult {
  if (!payload || typeof payload !== "object") return EMPTY_QUOTES;
  const body = payload as Record<string, unknown>;
  if (body.available !== true || !Array.isArray(body.quotes)) return EMPTY_QUOTES;

  const quotes = body.quotes.map(toQuote).filter((q): q is MarketQuote => q !== null);
  if (quotes.length === 0) return EMPTY_QUOTES;
  return { available: true, quotes, stale: body.stale === true };
}

export function formatQuotePrice(quote: MarketQuote): string {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: quote.decimals,
    maximumFractionDigits: quote.decimals,
  }).format(quote.price);
}

export function formatQuoteChange(changePercent: number | null): string {
  if (changePercent === null || !Number.isFinite(changePercent)) return "—";
  const sign = changePercent > 0 ? "+" : "";
  return `${sign}${changePercent.toFixed(2)}%`;
}

export function quoteTone(changePercent: number | null): "up" | "down" | "flat" {
  if (changePercent === null || !Number.isFinite(changePercent) || changePercent === 0) return "flat";
  return changePercent > 0 ? "up" : "down";
}

/**
 * Fetch the ticker quotes. Resolves to `EMPTY_QUOTES` for every failure mode
 * (not configured, network, timeout, malformed payload) so the UI can show a
 * single honest unavailable state and the console stays clean.
 */
export async function fetchMarketQuotes(signal?: AbortSignal): Promise<MarketQuotesResult> {
  if (!isSupabaseConfigured()) return EMPTY_QUOTES;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);

  try {
    const response = await fetch(functionsUrl("/market-data"), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!response.ok) return EMPTY_QUOTES;
    return normalizeMarketQuotes(await response.json());
  } catch {
    return EMPTY_QUOTES;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}
