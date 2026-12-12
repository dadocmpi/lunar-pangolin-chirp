"use client";

import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Clock3, Layers, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { summarizeAccounts, type CustomerAccount, type PaymentHistoryItem } from "@/lib/accounts";
import SecondaryPanels from "./SecondaryPanels";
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
  accounts: CustomerAccount[];
  payments: PaymentHistoryItem[];
  loading: boolean;
  tradovate: TradovateConnectionLike;
  execution: ExecutionCapabilityState;
  onAccounts: () => void;
  onPayments: () => void;
  onIntegrations: () => void;
  onSupport: () => void;
}

function Tile({ label, value, icon, tone }: { label: string; value: number; icon: React.ReactNode; tone: string }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-[#0A0E15] px-5 py-4">
      <div>
        <span className="block text-[9px] font-black uppercase tracking-[0.22em] text-slate-500">{label}</span>
        <span className="mt-1 block text-2xl font-black leading-none tabular-nums tracking-tight text-white">{value}</span>
      </div>
      <span className={cn("shrink-0", tone)} aria-hidden="true">{icon}</span>
    </div>
  );
}

const OverviewSection = ({
  accounts,
  payments,
  loading,
  tradovate,
  execution,
  onAccounts,
  onPayments,
  onIntegrations,
  onSupport,
}: Props) => {
  const { t } = useTranslation();
  const summary = summarizeAccounts(accounts);
  const underReview = accounts.filter(
    (a) => a.paymentStatus === "manual_review" || a.activationStatus === "in_review",
  ).length;

  return (
    <section className="space-y-8" aria-labelledby="overview-title">
      <div className="flex flex-col gap-5 border-b border-white/[0.06] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.4em] text-[#C5A059]">
            <span aria-hidden="true" className="h-px w-6 bg-[#C5A059]/60" />
            {t("accountsPage.overview.eyebrow")}
          </span>
          <h1 id="overview-title" className="mt-3 text-3xl font-black uppercase tracking-tight text-white md:text-4xl">
            {t("accountsPage.overview.heading")}
          </h1>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-slate-400">
            {t("accountsPage.overview.subtitle")}
          </p>
        </div>
        <Button
          type="button"
          onClick={onAccounts}
          className="h-10 rounded-none bg-[#C5A059] px-5 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
        >
          {t("accountsPage.nav.accounts")}
          <ArrowUpRight size={14} aria-hidden="true" />
        </Button>
      </div>

      {accounts.length > 0 ? (
        <div className="grid grid-cols-1 gap-px overflow-hidden border border-white/[0.06] bg-white/[0.06] sm:grid-cols-3">
          <Tile label={t("accountsPage.overview.total")} value={summary.total} icon={<Layers size={16} />} tone="text-slate-400" />
          <Tile label={t("accountsPage.summary.active")} value={summary.active} icon={<ShieldCheck size={16} />} tone="text-emerald-400" />
          <Tile label={t("accountsPage.summary.review")} value={underReview} icon={<Clock3 size={16} />} tone="text-amber-300" />
        </div>
      ) : (
        <div className="border border-dashed border-white/10 bg-[#0A0E15] px-6 py-10 text-center">
          <h2 className="text-lg font-black uppercase tracking-tight text-white">{t("accountsPage.section.emptyTitle")}</h2>
          <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-slate-500">{t("accountsPage.section.emptyBody")}</p>
          <Button asChild className="mt-5 h-10 rounded-none bg-[#C5A059] px-6 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85">
            <Link to="/pricing">
              {t("accountsPage.section.browsePlans")}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      )}

      <SecondaryPanels
        payments={payments}
        loading={loading}
        tradovate={tradovate}
        execution={execution}
        onPayments={onPayments}
        onIntegrations={onIntegrations}
        onSupport={onSupport}
      />
    </section>
  );
};

export default OverviewSection;
