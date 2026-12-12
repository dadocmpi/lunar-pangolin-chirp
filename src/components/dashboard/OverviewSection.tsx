"use client";

import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Clock3,
  CreditCard,
  Layers,
  LifeBuoy,
  Plug,
  ShieldCheck,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { summarizeAccounts, type CustomerAccount } from "@/lib/accounts";

interface Props {
  accounts: CustomerAccount[];
  loading: boolean;
  onAccounts: () => void;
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

function DomainLink({
  to,
  label,
  icon,
}: {
  to: string;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className="group flex items-center justify-between gap-3 border border-white/[0.06] bg-[#0A0E15] px-5 py-4 text-[10px] font-black uppercase tracking-[0.18em] text-slate-300 transition-colors hover:border-[#C5A059]/35 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
    >
      <span className="flex items-center gap-3">
        <span className="text-[#C5A059]" aria-hidden="true">{icon}</span>
        {label}
      </span>
      <ArrowUpRight size={14} className="text-slate-600 transition-colors group-hover:text-[#C5A059]" aria-hidden="true" />
    </Link>
  );
}

const OverviewSection = ({ accounts, loading, onAccounts }: Props) => {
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

      {loading && accounts.length === 0 ? (
        <div className="grid grid-cols-1 gap-px overflow-hidden border border-white/[0.06] bg-white/[0.06] sm:grid-cols-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse bg-[#0A0E15]" />
          ))}
        </div>
      ) : accounts.length > 0 ? (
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

      <div>
        <p className="mb-3 text-[9px] font-black uppercase tracking-[0.3em] text-slate-600">
          {t("accountsPage.overview.domains")}
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DomainLink to="/dashboard/accounts" label={t("accountsPage.nav.accounts")} icon={<Layers size={15} />} />
          <DomainLink to="/dashboard/activity" label={t("accountsPage.nav.activity")} icon={<CreditCard size={15} />} />
          <DomainLink to="/dashboard/integrations" label={t("accountsPage.nav.integrations")} icon={<Plug size={15} />} />
          <DomainLink to="/dashboard/support" label={t("accountsPage.nav.support")} icon={<LifeBuoy size={15} />} />
        </div>
      </div>
    </section>
  );
};

export default OverviewSection;
