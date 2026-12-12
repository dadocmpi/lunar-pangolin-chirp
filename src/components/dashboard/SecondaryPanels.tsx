"use client";

import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  CreditCard,
  Mail,
  Plug,
  ReceiptText,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import AccountStatusBadge from "./AccountStatusBadge";
import { useLanguageLocale } from "@/hooks/useLanguageLocale";
import {
  customerIntegrationLabelKey,
  formatAmount,
  integrationStatusTone,
  paymentStatusLabelKey,
  paymentStatusTone,
  resolveIntegrationStatus,
  type IntegrationRowInput,
  type PaymentHistoryItem,
} from "@/lib/accounts";
import type { ExecutionCapabilityState } from "@/hooks/useExecutionCapability";

interface TradovateConnectionLike {
  enabled: boolean;
  loading: boolean;
  connected: boolean;
  error: string | null;
  integrations: Array<{
    id: string;
    environment: "demo" | "live";
    accountId: number;
    accountSpec: string | null;
    label: string | null;
    status: string;
  }>;
  refresh: () => void;
}

interface Props {
  payments: PaymentHistoryItem[];
  loading: boolean;
  tradovate: TradovateConnectionLike;
  execution: ExecutionCapabilityState;
  onPayments: () => void;
  onIntegrations: () => void;
  onSupport: () => void;
  className?: string;
}

function formatDate(iso: string | null, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale, { dateStyle: "medium" });
}

const SecondaryPanels = ({
  payments,
  loading,
  tradovate,
  onPayments,
  onIntegrations,
  onSupport,
  className,
}: Props) => {
  const { t } = useTranslation();
  const locale = useLanguageLocale();
  const recent = payments.slice(0, 3);
  const integrationStatus = resolveIntegrationStatus({
    enabled: tradovate.enabled,
    loading: tradovate.loading,
    error: Boolean(tradovate.error),
    integrations: tradovate.integrations as IntegrationRowInput[],
  });
  const panel = "border border-white/[0.06] bg-[#0A0E15] p-5";
  const heading = "text-[10px] font-black uppercase tracking-[0.24em] text-slate-400";
  const linkClass =
    "inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-[#C5A059] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]";

  return (
    <div className={cn("grid grid-cols-1 gap-4 lg:grid-cols-3", className)}>
      <section className={panel} aria-labelledby="recent-activity-title">
        <div className="flex items-center justify-between gap-2">
          <h2 id="recent-activity-title" className={heading}>
            {t("accountsPage.secondary.recentTitle")}
          </h2>
          <ReceiptText size={15} className="text-slate-600" aria-hidden="true" />
        </div>
        {loading && recent.length === 0 ? (
          <div className="mt-4 space-y-2" aria-hidden="true">
            <div className="h-8 animate-pulse bg-white/5" />
            <div className="h-8 animate-pulse bg-white/5" />
          </div>
        ) : recent.length === 0 ? (
          <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.secondary.recentEmpty")}
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {recent.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-bold uppercase tracking-tight text-slate-200">
                    {payment.planName ?? t("paymentCard.planFallback")}
                  </p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-widest text-slate-600">
                    {formatDate(payment.createdAt, locale)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-[11px] font-bold tabular-nums text-[#E4C980]">
                    {formatAmount(payment.amountCents, payment.currency)}
                  </span>
                  <AccountStatusBadge
                    label={t(paymentStatusLabelKey(payment.status))}
                    tone={paymentStatusTone(payment.status)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        <button type="button" onClick={onPayments} className={cn(linkClass, "mt-4")}>
          {t("accountsPage.secondary.viewAll")}
          <ArrowUpRight size={12} aria-hidden="true" />
        </button>
      </section>

      <section className={panel} aria-labelledby="secondary-integrations-title">
        <div className="flex items-center justify-between gap-2">
          <h2 id="secondary-integrations-title" className={heading}>
            {t("accountsPage.secondary.integrationsTitle")}
          </h2>
          <Plug size={15} className="text-slate-600" aria-hidden="true" />
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-[11px] font-bold uppercase tracking-tight text-slate-200">
            {t("accountsPage.integrations.tradovate")}
          </span>
          <AccountStatusBadge
            label={t(customerIntegrationLabelKey(integrationStatus))}
            tone={integrationStatusTone(integrationStatus)}
          />
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-slate-500">
          {t("accountsPage.secondary.integrationsBody")}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={onIntegrations}
          className="mt-4 h-9 rounded-none border-white/15 bg-transparent px-3 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
        >
          {t("accountsPage.secondary.manage")}
          <ArrowUpRight size={12} aria-hidden="true" />
        </Button>
      </section>

      <section className={panel} aria-labelledby="secondary-support-title">
        <div className="flex items-center justify-between gap-2">
          <h2 id="secondary-support-title" className={heading}>
            {t("accountsPage.secondary.supportTitle")}
          </h2>
          <Mail size={15} className="text-slate-600" aria-hidden="true" />
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-slate-500">
          {t("accountsPage.secondary.supportBody")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={onSupport}
            className="h-9 rounded-none bg-[#C5A059] px-3 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
          >
            {t("accountsPage.secondary.getHelp")}
          </Button>
          <Button asChild variant="outline" className="h-9 rounded-none border-white/15 bg-transparent px-3 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white">
            <Link to="/contact">
              <CreditCard size={12} aria-hidden="true" />
              {t("accountsPage.support.contact")}
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-9 rounded-none border-white/15 bg-transparent px-3 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white">
            <Link to="/how-it-works">
              <BookOpen size={12} aria-hidden="true" />
              {t("accountsPage.support.guide")}
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
};

export default SecondaryPanels;
