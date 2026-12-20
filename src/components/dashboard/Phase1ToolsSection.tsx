"use client";

import React from "react";
import {
  CheckCircle2,
  Plug,
  ShieldAlert,
  Wrench,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { usePhase1Config } from "@/lib/phase1";
import { useLatestPaymentStatus } from "@/hooks/usePaymentStatus";

const AVAILABLE = [
  ["toolPlatform", "availabilityAvailable"],
  ["toolAnalytics", "availabilityAvailable"],
  ["toolMethodology", "availabilityAvailable"],
  ["toolOnboarding", "availabilityAvailable"],
  ["toolIntegration", "availabilityAvailable"],
  ["toolSignals", "availabilityPending"],
] as const;

const UNAVAILABLE = [
  "liveTradingUnavailable",
  "copyTradingUnavailable",
  "depositsUnavailable",
  "withdrawalsUnavailable",
  "managedCapitalUnavailable",
  "profitSharingUnavailable",
] as const;

const Phase1ToolsSection = ({ className }: { className?: string }) => {
  const { t } = useTranslation();
  const phase1 = usePhase1Config();
  const payment = useLatestPaymentStatus(30000);

  const lifecycle = payment.response?.lifecycle;
  const accessLabel = lifecycle === "active"
    ? t("phase1.accessStatusActive")
    : lifecycle
      ? t("phase1.accessStatusReview")
      : t("phase1.accessStatusNone");

  const mode = phase1.config.tradovate.mode;
  const modeLabel = mode === "disabled"
    ? t("phase1.tradovateDisabled")
    : mode === "read_only"
      ? t("phase1.tradovateReadOnly")
      : t("phase1.tradovateDemo");

  return (
    <section className={cn("space-y-5", className)} aria-labelledby="phase1-tools-title">
      <div>
        <span className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.4em] text-[#C5A059]">
          <Wrench size={14} aria-hidden="true" />
          {t("phase1.toolsTitle")}
        </span>
        <h2 id="phase1-tools-title" className="mt-2 text-xl font-black uppercase tracking-tight text-white">
          {t("phase1.toolsTitle")}
        </h2>
        <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-slate-500">
          {t("phase1.toolsSubtitle")}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-px border border-white/[0.06] bg-white/[0.06] md:grid-cols-2 lg:grid-cols-3">
        {AVAILABLE.map(([toolKey, availabilityKey]) => (
          <div key={toolKey} className="bg-[#0A0E15] p-5">
            <p className="text-[11px] font-black uppercase tracking-widest text-white">{t(`phase1.${toolKey}`)}</p>
            <p className="mt-2 flex items-center gap-2 text-[10px] uppercase tracking-widest text-slate-500">
              <CheckCircle2 size={12} className="text-emerald-400" aria-hidden="true" />
              {t(`phase1.${availabilityKey}`)}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="border border-white/[0.06] bg-[#0A0E15] p-5">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-[#C5A059]">
            {t("phase1.accessStatusTitle")}
          </h3>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-300">{accessLabel}</p>
        </div>
        <div className="border border-white/[0.06] bg-[#0A0E15] p-5">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-[#C5A059]">
            {t("phase1.providerTitle")}
          </h3>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-300">{t("phase1.providerValue")}</p>
          <p className="mt-1 text-[10px] uppercase tracking-widest text-slate-500">{t("phase1.tradovateLiveDisabled")}</p>
        </div>
        <div className="border border-white/[0.06] bg-[#0A0E15] p-5">
          <h3 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#C5A059]">
            <Plug size={13} aria-hidden="true" />
            {t("phase1.tradovateModeTitle")}
          </h3>
          <p className="mt-2 text-[12px] leading-relaxed text-slate-300">{modeLabel}</p>
          <p className="mt-1 text-[10px] uppercase tracking-widest text-slate-500">{t("phase1.tradovateLiveDisabled")}</p>
          <p className="mt-3 text-[10px] leading-relaxed text-slate-500">{t("phase1.tradovateNotice")}</p>
        </div>
      </div>

      <div className="border border-white/[0.06] bg-[#0A0E15] p-5">
        <h3 className="text-[10px] font-black uppercase tracking-widest text-[#C5A059]">
          {t("phase1.tradingModeTitle")}
        </h3>
        <p className="mt-2 text-[12px] leading-relaxed text-slate-300">{t("phase1.tradingModeSignalsOnly")}</p>
        <p className="mt-1 text-[10px] leading-relaxed text-slate-500">{t("phase1.liveTradingUnavailable")}</p>
        <Link to="/provider-disclosure" className="mt-3 inline-flex text-[10px] font-black uppercase tracking-widest text-[#C5A059] hover:text-white">
          {t("nav.providerDisclosure")}
        </Link>
      </div>

      <div className="border border-white/[0.06] bg-[#0A0E15] p-5">
        <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">
          {t("phase1.unavailable")}
        </h3>
        <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {UNAVAILABLE.map((key) => (
            <li key={key} className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
              <XCircle size={13} className="mt-0.5 shrink-0 text-red-400/70" aria-hidden="true" />
              {t(`phase1.${key}`)}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-start gap-3 border border-yellow-900/30 bg-yellow-950/10 p-5">
        <ShieldAlert size={16} className="mt-0.5 shrink-0 text-yellow-600" aria-hidden="true" />
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-yellow-600">{t("phase1.riskTitle")}</p>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">{t("phase1.riskText")}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{t("phase1.phase1Statement")}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{t("phase1.responsibility")}</p>
        </div>
      </div>
    </section>
  );
};

export default Phase1ToolsSection;
