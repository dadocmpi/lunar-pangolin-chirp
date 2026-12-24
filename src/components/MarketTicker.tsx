import { useEffect, useRef, useState } from 'react';

const MarketTicker = () => {
  const host = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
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
        { proName: 'FX:EURUSD', title: 'EUR/USD' },
        { proName: 'FX:GBPUSD', title: 'GBP/USD' },
        { proName: 'OANDA:XAUUSD', title: 'XAU/USD' },
        { proName: 'SP:SPX', title: 'US500' },
        { proName: 'NASDAQ:NDX', title: 'Nasdaq 100' },
        { proName: 'BITSTAMP:BTCUSD', title: 'BTC' },
        { proName: 'BITSTAMP:ETHUSD', title: 'ETH' },
        { proName: 'NASDAQ:AAPL', title: 'AAPL' },
        { proName: 'NASDAQ:NVDA', title: 'NVDA' },
        { proName: 'NASDAQ:TSLA', title: 'TSLA' },
      ],
      showSymbolLogo: false,
      isTransparent: true,
      displayMode: 'adaptive',
      colorTheme: 'dark',
      locale: 'en',
    });

    let frameCheck = 0;
    let loadTimeout = 0;
    script.onload = () => {
      frameCheck = window.setInterval(() => {
        if (container.querySelector('iframe')) {
          window.clearInterval(frameCheck);
          window.clearTimeout(loadTimeout);
          setAvailable(true);
        }
      }, 200);
    };
    script.onerror = () => {
      window.clearInterval(frameCheck);
      window.clearTimeout(loadTimeout);
      setAvailable(false);
    };

    container.append(widget, attribution, script);
    loadTimeout = window.setTimeout(() => {
      window.clearInterval(frameCheck);
      setAvailable(false);
    }, 12000);

    return () => {
      window.clearInterval(frameCheck);
      window.clearTimeout(loadTimeout);
      container.replaceChildren();
    };
  }, []);

  return (
    <div
      ref={host}
      className={`ticker-shell border-b border-[#C5A059]/30 bg-black hover:border-[#C5A059] transition-colors duration-300 ${available ? '' : 'hidden'}`}
      aria-label="Live market quotes"
    />
  );
};

export default MarketTicker;
