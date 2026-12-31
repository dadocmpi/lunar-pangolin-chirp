// ============================================================================
// Homepage market ticker.
//
// Renders our own marquee from the `market-data` Edge Function (Twelve Data,
// server-side key, cached). No third-party widget, no logo, no links and no
// click targets: the band is read-only. Hovering pauses the scroll (CSS only).
// When quotes are unavailable the band says so instead of showing a number.
// ============================================================================

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import {
  EMPTY_QUOTES,
  fetchMarketQuotes,
  formatQuoteChange,
  formatQuotePrice,
  quoteTone,
  type MarketQuotesResult,
} from '@/lib/marketQuotes';

const REFRESH_MS = 60_000;

const toneClass: Record<ReturnType<typeof quoteTone>, string> = {
  up: 'text-emerald-400',
  down: 'text-red-400',
  flat: 'text-slate-400',
};

const MarketTicker = () => {
  const { t } = useTranslation();
  const [data, setData] = useState<MarketQuotesResult>(EMPTY_QUOTES);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    const load = async () => {
      const next = await fetchMarketQuotes(controller.signal);
      if (cancelled) return;
      setData(next);
      setLoaded(true);
    };

    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  const quotes = data.quotes;

  return (
    <div
      className="ticker-shell h-[54px] overflow-hidden border-b border-[#C5A059]/25 bg-[#0A0A0A]"
      role="region"
      aria-label={t('ticker.label')}
      aria-busy={!loaded}
      data-ticker-state={!loaded ? 'loading' : quotes.length > 0 ? 'ready' : 'unavailable'}
    >
      {quotes.length === 0 ? (
        <div className="flex h-full items-center justify-center px-4">
          {loaded && (
            <span className="landing-small uppercase tracking-[0.2em] text-slate-500">
              {t('ticker.unavailable')}
            </span>
          )}
        </div>
      ) : (
        <div className="ticker-scroll flex h-full w-max items-center select-none">
          {[0, 1].map((copy) => (
            <ul key={copy} className="flex items-center" aria-hidden={copy === 1 || undefined}>
              {quotes.map((quote) => (
                <li key={`${copy}-${quote.symbol}`} className="flex items-center gap-2 px-6 whitespace-nowrap">
                  <span className="landing-small font-semibold uppercase tracking-[0.18em] text-slate-400">
                    {quote.label}
                  </span>
                  <span className="text-[13px] font-semibold tabular-nums text-white">
                    {formatQuotePrice(quote)}
                  </span>
                  <span className={cn('text-[12px] font-semibold tabular-nums', toneClass[quoteTone(quote.changePercent)])}>
                    {formatQuoteChange(quote.changePercent)}
                  </span>
                </li>
              ))}
            </ul>
          ))}
        </div>
      )}
    </div>
  );
};

export default MarketTicker;
