"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Layers,
  Wallet,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatAmount, type AccountsSummary } from "@/lib/accounts";

interface Props {
  summary: AccountsSummary;
  loading: boolean;
  error?: string | null;
  onAccounts: () => void;
  onPayments: () => void;
  onIntegrations: () => void;
}

const OverviewSummary = ({ summary, loading, error, onAccounts, onPayments, onIntegrations }: Props) => {
  const { t } = useTranslation();

  const cards = [
    {
      label: t("accountsPage.overview.total"),
      value: String(summary.total),
      icon: <Layers size={16} aria-hidden="true" />,
      tone: "text-white",
    },
    {
      label: t("accountsPage.overview.active"),
      value: String(summary.active),
      icon: <CheckCircle2 size={16} aria-hidden="true" />,
      tone: "text-emerald-400",
    },
    {
      label: t("accountsPage.overview.pending"),
      value: String(summary.pending),
      icon: <Clock3 size={16} aria-hidden="true" />,
      tone: "text-[#E4C980]",
    },
    {
      label: t("accountsPage.overview.attention"),
      value: String(summary.attention),
      icon: <AlertTriangle size={16} aria-hidden="true" />,
      tone: summary.attention > 0 ? "text-yellow-300" : "text-slate-300",
    },
    {
      label: t("accountsPage.overview.totalPaid"),
      value: formatAmount(summary.totalPaidCents, summary.currency),
      icon: <Wallet size={16} aria-hidden="true" />,
      tone: "text-white",
    },
  ];

  return (
    <section className="space-y-5" aria-labelledby="overview-summary-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="block text-[10px] font-black uppercase tracking-[0.4em] text-[#C5A059]">
            {t("accountsPage.overview.eyebrow")}
          </span>
          <h2 id="overview-summary-title" className="mt-2 text-2xl font-black uppercase tracking-tighter text-white md:text-3xl">
            {t("accountsPage.overview.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.overview.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={onAccounts}
            className="h-11 rounded-none bg-[#C5A059] px-4 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
          >
            {t("accountsPage.overview.viewAccounts")}
            <ArrowUpRight size={14} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onPayments}
            className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            {t("accountsPage.overview.viewPayments")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onIntegrations}
            className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            {t("accountsPage.overview.viewIntegrations")}
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 border border-yellow-500/25 bg-yellow-500/[0.06] p-4 text-yellow-300">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest">
              {t("accountsPage.states.serverErrorTitle")}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
              {t("accountsPage.states.serverErrorBody")}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="border border-white/10 bg-[#1A1A1A] p-4 sm:p-5">
            <div className="flex items-center gap-2 text-slate-500">
              {card.icon}
              <span className="text-[8px] font-black uppercase tracking-[0.2em]">{card.label}</span>
            </div>
            <p className={cn("mt-2 text-xl font-black tracking-tight sm:text-2xl", card.tone)}>
              {loading && summary.total === 0 ? "—" : card.value}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};

export default OverviewSummary;
