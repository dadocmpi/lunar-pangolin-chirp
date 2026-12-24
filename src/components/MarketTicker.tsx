import { useEffect, useRef, useState } from 'react';
import { functionsUrl } from '@/integrations/supabase/client';

type Quote = { symbol: string; price: string; change: string | null };
const labels: Record<string, string> = { 'EUR/USD': 'EUR/USD', 'GBP/USD': 'GBP/USD', 'XAU/USD': 'GOLD', SPX: 'S&P 500', NASDAQ: 'NASDAQ', 'BTC/USD': 'BTC', 'ETH/USD': 'ETH' };

const MarketTicker = () => {
  const host = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(false);
  const [quotes, setQuotes] = useState<Quote[]>([]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      let active = true;
      const load = async () => {
        try {
          const response = await fetch(functionsUrl('market-data'));
          if (!response.ok) return;
          const result = await response.json();
          const valid = Array.isArray(result.quotes) ? result.quotes.filter((q: Quote) => q && labels[q.symbol] && Number.isFinite(Number(q.price)) && q.price !== '') : [];
          if (active) { setQuotes(valid); setAvailable(valid.length > 0); }
        } catch { if (active) setAvailable(false); }
      };
      void load();
      const timer = window.setInterval(load, 60_000);
      return () => { active = false; window.clearInterval(timer); };
    }

    const container = host.current;
    if (!container) return;
    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget';
    const attribution = document.createElement('a');
    attribution.href = 'https://www.tradingview.com/';
    attribution.target = '_blank';
    attribution.rel = 'noopener noreferrer';
    attribution.className = 'block px-3 py-1 text-end text-[9px] text-white/40';
    attribution.textContent = 'Market data by TradingView';
    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js';
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbols: [
        { proName: 'FX:EURUSD', title: 'EUR/USD' }, { proName: 'FX:GBPUSD', title: 'GBP/USD' },
        { proName: 'OANDA:XAUUSD', title: 'XAU/USD' }, { proName: 'FOREXCOM:SPXUSD', title: 'US500' },
        { proName: 'FOREXCOM:NSXUSD', title: 'Nasdaq' }, { proName: 'BITSTAMP:BTCUSD', title: 'BTC' },
        { proName: 'BITSTAMP:ETHUSD', title: 'ETH' },
      ], showSymbolLogo: false, isTransparent: true, displayMode: 'adaptive', colorTheme: 'dark', locale: 'en',
    });
    let frameCheck = 0;
    script.onload = () => { frameCheck = window.setInterval(() => { if (container.querySelector('iframe')) { window.clearInterval(frameCheck); setAvailable(true); } }, 200); };
    script.onerror = () => { window.clearInterval(frameCheck); setAvailable(false); };
    container.append(widget, attribution, script);
    const timeout = window.setTimeout(() => { window.clearInterval(frameCheck); setAvailable(false); }, 12_000);
    return () => { window.clearInterval(frameCheck); window.clearTimeout(timeout); container.replaceChildren(); };
  }, []);

  if (import.meta.env.DEV) {
    if (!available || !quotes.length) return null;
    return <div className="overflow-hidden border-b border-[#C5A059]/30 bg-black text-[13px] text-white/75" aria-label="Market quotes">
      <div className="ticker-track flex w-max items-center gap-10 whitespace-nowrap px-5 py-2">
        {[...quotes, ...quotes].map((quote, index) => <span key={`${quote.symbol}-${index}`} className="inline-flex items-center gap-2"><b className="font-medium text-[#C5A059]">{labels[quote.symbol]}</b><span>{quote.price}</span>{quote.change !== null && <span className={Number(quote.change) < 0 ? 'text-red-400' : 'text-emerald-400'}>{Number(quote.change) > 0 ? '+' : ''}{quote.change}%</span>}</span>)}
      </div>
      <style>{`@keyframes ticker-scroll { to { transform: translateX(-50%); } } .ticker-track { animation: ticker-scroll 60s linear infinite; } @media (prefers-reduced-motion: reduce) { .ticker-track { animation: none; } }`}</style>
    </div>;
  }

  return <div ref={host} className={`ticker-shell border-b border-[#C5A059]/30 bg-black transition-colors duration-300 ${available ? '' : 'hidden'}`} aria-label="Live market quotes" />;
};

export default MarketTicker;
