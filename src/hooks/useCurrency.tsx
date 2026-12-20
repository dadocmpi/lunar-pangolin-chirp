import { useState, useEffect, createContext, useContext, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  convertFromUSD,
  formatCurrency,
  formatUsdAmount,
} from "@/services/currencyService";

interface CurrencyContextType {
  countryCode: string;
  currency: string;
  symbol: string;
  currencyName: string;
  isLoading: boolean;
  ratesReady: boolean;
  convertPrice: (amountUSD: number) => string;
  convertPriceValue: (amountUSD: number) => number;
  formatManagedCapital: (amountUSD: number, fractionDigits?: number) => string;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  const locale = (i18n.language || "en").split("-")[0];
  const [countryCode, setCountryCode] = useState<string>("US");
  const [currencyInfo, setCurrencyInfo] = useState<{
    currency: string;
    symbol: string;
    name: string;
  }>({ currency: "USD", symbol: "$", name: "US Dollar" });
  const [isLoading, setIsLoading] = useState(true);
  const [ratesReady, setRatesReady] = useState(false);

  // Prices are quoted and charged in USD. We intentionally do not call an
  // external IP-geolocation service: it is rate-limited, unreliable, and a
  // local-currency estimate could imply a price we do not actually charge.
  useEffect(() => {
    setIsLoading(false);
    setRatesReady(true);
  }, []);

  const convertPrice = (amountUSD: number): string => {
    const amount = convertFromUSD(amountUSD, currencyInfo.currency);
    return formatCurrency(amount, currencyInfo.currency, currencyInfo.symbol, locale);
  };

  const convertPriceValue = (amountUSD: number): number => {
    return convertFromUSD(amountUSD, currencyInfo.currency);
  };

  // Managed capital is always USD, regardless of the visitor's local currency.
  const formatManagedCapital = (amountUSD: number, fractionDigits = 2): string =>
    formatUsdAmount(amountUSD, fractionDigits);

  return (
    <CurrencyContext.Provider
      value={{
        countryCode,
        currency: currencyInfo.currency,
        symbol: currencyInfo.symbol,
        currencyName: currencyInfo.name,
        isLoading,
        ratesReady,
        convertPrice,
        convertPriceValue,
        formatManagedCapital,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error("useCurrency must be used within a CurrencyProvider");
  }
  return context;
}

export default useCurrency;