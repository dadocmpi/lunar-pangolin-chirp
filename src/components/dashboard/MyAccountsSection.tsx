"use client";

import React from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Clock3,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import AccountCard from "./AccountCard";
import { summarizeAccounts, type CustomerAccount } from "@/lib/accounts";

interface Props {
  accounts: CustomerAccount[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  onRefresh: () => void;
  onDetails: (account: CustomerAccount) => void;
  onSupport: () => void;
  className?: string;
}

function AccountSkeleton() {
  return (
    <div className="w-[300px] shrink-0 animate-pulse border border-white/[0.06] bg-[#0A0E15] p-5" aria-hidden="true">
      <div className="h-2.5 w-28 bg-white/10" />
      <div className="mt-3 h-5 w-44 bg-white/10" />
      <div className="mt-5 space-y-2">
        <div className="h-4 bg-white/5" />
        <div className="h-4 bg-white/5" />
        <div className="h-4 bg-white/5" />
      </div>
      <div className="mt-5 h-10 bg-white/5" />
    </div>
  );
}

interface KpiTileProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone: string;
}

function KpiTile({ label, value, icon, tone }: KpiTileProps) {
  return (
    <div className="flex items-center justify-between gap-3 bg-[#0A0E15] px-5 py-4">
      <div>
        <span className="block text-[9px] font-black uppercase tracking-[0.22em] text-slate-500">
          {label}
        </span>
        <span className="mt-1 block text-2xl font-black leading-none tabular-nums tracking-tight text-white">
          {value}
        </span>
      </div>
      <span className={cn("shrink-0", tone)} aria-hidden="true">
        {icon}
      </span>
    </div>
  );
}

const MyAccountsSection = ({
  accounts,
  loading,
  refreshing,
  error,
  onRefresh,
  onDetails,
  onSupport,
  className,
}: Props) => {
  const { t } = useTranslation();
  const showSkeleton = loading && accounts.length === 0;
  const summary = summarizeAccounts(accounts);
  const underReview = accounts.filter(
    (account) =>
      account.paymentStatus === "manual_review" ||
      account.activationStatus === "in_review" ||
      account.accountStatus === "onboarding",
  ).length;
  const hasAccounts = accounts.length > 0;

  return (
    <section className={cn("space-y-6", className)} aria-labelledby="my-accounts-title" aria-busy={loading}>
      <div className="flex flex-col gap-5 border-b border-white/[0.06] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <span className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.4em] text-[#C5A059]">
            <span aria-hidden="true" className="h-px w-6 bg-[#C5A059]/60" />
            {t("accountsPage.overview.eyebrow")}
          </span>
          <h1 id="my-accounts-title" className="mt-3 text-3xl font-black uppercase tracking-tight text-white md:text-4xl">
            {t("accountsPage.section.title")}
          </h1>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-slate-400">
            {t("accountsPage.header.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onRefresh}
            disabled={refreshing}
            className="h-10 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            {refreshing
              ? <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              : <RefreshCw size={14} aria-hidden="true" />}
            {t("accountsPage.section.refresh")}
          </Button>
          <Button
            asChild
            className="h-10 rounded-none bg-[#C5A059] px-4 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
          >
            <Link to="/pricing">
              {t("accountsPage.section.browsePlans")}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Summary is derived only from real account records; hidden when empty. */}
      {hasAccounts && (
        <div
          className="grid grid-cols-1 gap-px overflow-hidden border border-white/[0.06] bg-white/[0.06] sm:grid-cols-3"
          role="group"
          aria-label={t("accountsPage.overview.title")}
        >
          <KpiTile
            label={t("accountsPage.overview.total")}
            value={summary.total}
            icon={<Layers size={16} />}
            tone="text-slate-400"
          />
          <KpiTile
            label={t("accountsPage.summary.active")}
            value={summary.active}
            icon={<ShieldCheck size={16} />}
            tone="text-emerald-400"
          />
          <KpiTile
            label={t("accountsPage.summary.review")}
            value={underReview}
            icon={<Clock3 size={16} />}
            tone="text-amber-300"
          />
        </div>
      )}

      {error && hasAccounts && (
        <div className="flex items-start gap-3 border border-amber-500/25 bg-amber-500/[0.06] p-4 text-amber-300">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-[11px] leading-relaxed text-slate-400">
            {t("accountsPage.states.serverErrorBody")}
          </p>
        </div>
      )}

      {showSkeleton && (
        <div className="flex gap-4 overflow-x-auto pb-2" aria-label={t("accountsPage.section.loading")}>
          <AccountSkeleton />
          <AccountSkeleton />
        </div>
      )}

      {!loading && error && accounts.length === 0 && (
        <div className="border border-amber-500/25 bg-amber-500/[0.06] p-10 text-center">
          <AlertTriangle className="mx-auto text-amber-300" size={32} aria-hidden="true" />
          <h3 className="mt-4 text-lg font-black uppercase tracking-tight text-white">
            {t("accountsPage.states.serverErrorTitle")}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-[11px] leading-relaxed text-slate-400">
            {t("accountsPage.states.serverErrorBody")}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={onRefresh}
            className="mt-6 h-10 rounded-none border-white/15 bg-transparent px-6 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            <RefreshCw size={14} aria-hidden="true" />
            {t("accountsPage.section.retry")}
          </Button>
        </div>
      )}

      {!loading && !error && accounts.length === 0 && (
        <div className="border border-dashed border-white/10 bg-[#0A0E15] px-6 py-14 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center border border-[#C5A059]/25 bg-[#C5A059]/[0.06]">
            <Layers className="text-[#C5A059]" size={24} aria-hidden="true" />
          </span>
          <h3 className="mt-5 text-xl font-black uppercase tracking-tight text-white">
            {t("accountsPage.section.emptyTitle")}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-slate-500">
            {t("accountsPage.section.emptyBody")}
          </p>
          <Button
            asChild
            className="mt-6 h-10 rounded-none bg-[#C5A059] px-6 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
          >
            <Link to="/pricing">
              {t("accountsPage.section.browsePlans")}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      )}

      {/* One account: a single wide featured card. Several: a clean snap row. */}
      {!showSkeleton && accounts.length === 1 && (
        <AccountCard
          account={accounts[0]}
          onDetails={onDetails}
          onSupport={onSupport}
          featured
        />
      )}

      {!showSkeleton && accounts.length > 1 && (
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label={t("accountsPage.section.title")}
          tabIndex={0}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]/60"
        >
          {accounts.map((account) => (
            <div key={account.key} className="w-[300px] shrink-0 snap-start sm:w-[360px] xl:w-[420px]">
              <AccountCard account={account} onDetails={onDetails} onSupport={onSupport} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default MyAccountsSection;
