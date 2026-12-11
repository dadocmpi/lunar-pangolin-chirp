"use client";

import React from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowUpRight, Layers, Loader2, RefreshCw } from "lucide-react";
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
    <div className="w-[300px] shrink-0 animate-pulse border border-white/10 bg-[#1A1A1A] p-5 sm:w-[340px] xl:w-[360px]" aria-hidden="true">
      <div className="h-3 w-32 bg-white/10" />
      <div className="mt-3 h-6 w-48 bg-white/10" />
      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="h-10 bg-white/5" />
        <div className="h-10 bg-white/5" />
        <div className="h-10 bg-white/5" />
        <div className="h-10 bg-white/5" />
      </div>
      <div className="mt-5 h-11 bg-white/5" />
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

  return (
    <section className={cn("space-y-5", className)} aria-labelledby="my-accounts-title" aria-busy={loading}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="block text-[10px] font-black uppercase tracking-[0.4em] text-[#C5A059]">
            {t("accountsPage.section.eyebrow")}
          </span>
          <h2 id="my-accounts-title" className="mt-2 text-2xl font-black uppercase tracking-tighter text-white md:text-3xl">
            {t("accountsPage.section.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.section.subtitle")}
          </p>
          {accounts.length > 0 && (
            <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[9px] font-black uppercase tracking-widest">
              <div className="flex items-center gap-2">
                <dt className="text-slate-500">{t("accountsPage.overview.total")}</dt>
                <dd className="text-white">{summary.total}</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="text-slate-500">{t("accountsPage.overview.active")}</dt>
                <dd className="text-emerald-300">{summary.active}</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="text-slate-500">{t("accountsPage.overview.pending")}</dt>
                <dd className="text-blue-300">{summary.pending}</dd>
              </div>
              <div className="flex items-center gap-2">
                <dt className="text-slate-500">{t("accountsPage.overview.attention")}</dt>
                <dd className={summary.attention > 0 ? "text-yellow-300" : "text-slate-400"}>{summary.attention}</dd>
              </div>
            </dl>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onRefresh}
            disabled={refreshing}
            className="h-11 rounded-none border-white/15 bg-transparent px-5 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            {refreshing
              ? <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              : <RefreshCw size={14} aria-hidden="true" />}
            {t("accountsPage.section.refresh")}
          </Button>
          <Button
            asChild
            className="h-11 rounded-none bg-[#C5A059] px-5 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
          >
            <Link to="/pricing">
              {t("accountsPage.section.browsePlans")}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {error && accounts.length > 0 && (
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

      {showSkeleton && (
        <div
          className="flex gap-4 overflow-x-auto pb-2"
          aria-label={t("accountsPage.section.loading")}
        >
          <AccountSkeleton />
          <AccountSkeleton />
          <AccountSkeleton />
        </div>
      )}

      {!loading && error && accounts.length === 0 && (
        <div className="border border-yellow-500/25 bg-yellow-500/[0.06] p-8 text-center sm:p-10">
          <AlertTriangle className="mx-auto text-yellow-300" size={36} aria-hidden="true" />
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
            className="mt-6 h-11 rounded-none border-white/15 bg-transparent px-6 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            <RefreshCw size={14} aria-hidden="true" />
            {t("accountsPage.section.retry")}
          </Button>
        </div>
      )}

      {!loading && !error && accounts.length === 0 && (
        <div className="border border-dashed border-white/10 bg-[#1A1A1A] p-10 text-center sm:p-14">
          <Layers className="mx-auto text-slate-700" size={42} aria-hidden="true" />
          <h3 className="mt-4 text-lg font-black uppercase tracking-tight text-white">
            {t("accountsPage.section.emptyTitle")}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.section.emptyBody")}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button
              asChild
              className="h-11 rounded-none bg-[#C5A059] px-6 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
            >
              <Link to="/pricing">
                {t("accountsPage.section.browsePlans")}
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onRefresh}
              className="h-11 rounded-none border-white/15 bg-transparent px-6 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
            >
              <RefreshCw size={14} aria-hidden="true" />
              {t("accountsPage.section.retry")}
            </Button>
          </div>
        </div>
      )}

      {!showSkeleton && accounts.length > 0 && (
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label={t("accountsPage.section.title")}
          tabIndex={0}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]/60"
        >
          {accounts.map((account) => (
            <div
              key={account.key}
              className="w-[300px] shrink-0 snap-start sm:w-[340px] xl:w-[360px]"
            >
              <AccountCard account={account} onDetails={onDetails} onSupport={onSupport} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default MyAccountsSection;
