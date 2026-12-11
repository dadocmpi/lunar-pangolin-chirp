"use client";

import React from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Clock3,
  Layers,
  Loader2,
  Plug,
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
    <div className="w-[300px] shrink-0 animate-pulse border border-white/[0.06] bg-[#0A0E15] p-5 sm:w-[340px] xl:w-[360px]" aria-hidden="true">
      <div className="h-2.5 w-28 bg-white/10" />
      <div className="mt-3 h-5 w-44 bg-white/10" />
      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden bg-white/[0.06]">
        <div className="h-12 bg-[#0A0E15]" />
        <div className="h-12 bg-[#0A0E15]" />
        <div className="h-12 bg-[#0A0E15]" />
        <div className="h-12 bg-[#0A0E15]" />
      </div>
      <div className="mt-5 h-11 bg-white/5" />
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
    <div className="flex flex-col justify-between gap-3 bg-[#0A0E15] px-5 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] font-black uppercase tracking-[0.22em] text-slate-500">
          {label}
        </span>
        <span className={cn("shrink-0", tone)} aria-hidden="true">
          {icon}
        </span>
      </div>
      <span className="text-2xl font-black leading-none tabular-nums tracking-tight text-white">
        {value}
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
  const connected = accounts.filter(
    (account) =>
      account.integrationStatus === "read_only" || account.integrationStatus === "connected",
  ).length;

  return (
    <section className={cn("space-y-6", className)} aria-labelledby="my-accounts-title" aria-busy={loading}>
      {/* Page header */}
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

      {/* Compact summary strip */}
      <div
        className="grid grid-cols-2 gap-px overflow-hidden border border-white/[0.06] bg-white/[0.06] lg:grid-cols-4"
        role="group"
        aria-label={t("accountsPage.overview.title")}
      >
        <KpiTile
          label={t("accountsPage.overview.total")}
          value={summary.total}
          icon={<Layers size={15} />}
          tone="text-slate-400"
        />
        <KpiTile
          label={t("accountsPage.summary.active")}
          value={summary.active}
          icon={<ShieldCheck size={15} />}
          tone="text-emerald-400"
        />
        <KpiTile
          label={t("accountsPage.summary.review")}
          value={underReview}
          icon={<Clock3 size={15} />}
          tone="text-amber-300"
        />
        <KpiTile
          label={t("accountsPage.summary.integrations")}
          value={connected}
          icon={<Plug size={15} />}
          tone="text-[#E4C980]"
        />
      </div>

      {error && accounts.length > 0 && (
        <div className="flex items-start gap-3 border border-amber-500/25 bg-amber-500/[0.06] p-4 text-amber-300">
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
        <div className="border border-amber-500/25 bg-amber-500/[0.06] p-10 text-center">
          <AlertTriangle className="mx-auto text-amber-300" size={34} aria-hidden="true" />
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
        <div className="border border-dashed border-white/10 bg-[#0A0E15] p-10 text-center sm:p-14">
          <Layers className="mx-auto text-slate-700" size={40} aria-hidden="true" />
          <h3 className="mt-4 text-lg font-black uppercase tracking-tight text-white">
            {t("accountsPage.section.emptyTitle")}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.section.emptyBody")}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button
              asChild
              className="h-10 rounded-none bg-[#C5A059] px-6 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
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
              className="h-10 rounded-none border-white/15 bg-transparent px-6 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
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
