import { useEffect, useRef } from 'react';

const MarketTicker = () => {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = host.current;
    if (!container) return;

    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget';
    const script = document.createElement('script');
    script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js';
    script.async = true;
    script.innerHTML = JSON.stringify({
      symbols: [
        { proName: 'FX:EURUSD', title: 'EUR/USD' },
        { proName: 'FX:GBPUSD', title: 'GBP/USD' },
        { proName: 'OANDA:XAUUSD', title: 'XAU/USD' },
        { proName: 'FOREXCOM:SPXUSD', title: 'S&P 500' },
        { proName: 'FOREXCOM:NSXUSD', title: 'Nasdaq' },
        { proName: 'BITSTAMP:BTCUSD', title: 'BTC' },
        { proName: 'BITSTAMP:ETHUSD', title: 'ETH' },
        { proName: 'NASDAQ:AAPL', title: 'AAPL' },
        { proName: 'NASDAQ:NVDA', title: 'NVDA' },
      ],
      showSymbolLogo: false,
      isTransparent: true,
      displayMode: 'adaptive',
      colorTheme: 'dark',
      locale: 'en',
    });
    container.append(widget, script);
    return () => container.replaceChildren();
  }, []);

  return <div ref={host} className="ticker-shell h-[54px] overflow-hidden border-b border-[#C5A059]/25 bg-[#0A0A0A]" aria-label="TradingView market price ticker" />;
};

export default MarketTicker;
