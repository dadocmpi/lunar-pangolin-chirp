import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const attribution: Record<string, string> = {
  pt: 'Cotações por TradingView', en: 'Quotes by TradingView', it: 'Quotazioni di TradingView', es: 'Cotizaciones de TradingView',
  fr: 'Cotations par TradingView', de: 'Kurse von TradingView', ru: 'Котировки TradingView', zh: '行情由 TradingView 提供',
  ja: 'TradingView の相場データ', ar: 'الأسعار عبر TradingView', he: 'ציטוטים מאת TradingView',
};

const MarketTicker = () => {
  const host = useRef<HTMLDivElement>(null);
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];

  useEffect(() => {
    const container = host.current;
    if (!container) return;

    const widget = document.createElement('div');
    widget.className = 'tradingview-widget-container__widget h-[46px]';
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
      locale: lang,
    });
    container.append(widget, script);
    return () => container.replaceChildren();
  }, [lang]);

  return <div className="border-b border-[#C5A059]/25 bg-[#05080d]">
    <div ref={host} className="tradingview-widget-container mx-auto max-w-[1600px] overflow-hidden" aria-label="TradingView ticker tape" />
    <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer" className="mx-auto flex h-5 max-w-[1600px] items-center justify-end gap-1.5 px-3 text-[10px] text-white/45 hover:text-white/70" aria-label={attribution[lang] || attribution.en}>
      <img src="https://s3-symbol-logo.tradingview.com/tradingview--big.svg" alt="" aria-hidden="true" className="h-3 w-3 object-contain" />
      <span>{attribution[lang] || attribution.en}</span>
    </a>
  </div>;
};

export default MarketTicker;
