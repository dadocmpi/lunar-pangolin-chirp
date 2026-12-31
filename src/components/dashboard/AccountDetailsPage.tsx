"use client";

import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  CreditCard,
  Fingerprint,
  LifeBuoy,
  Loader2,
  Plug,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useLanguageLocale } from "@/hooks/useLanguageLocale";
import AccountStatusBadge from "./AccountStatusBadge";
import AccountLifecycleTimeline from "./AccountLifecycleTimeline";
import AccountStateNotice from "./AccountStateNotice";
import {
  accountStatusLabelKey,
  accountStatusTone,
  activationStatusLabelKey,
  formatAmount,
  integrationStatusLabelKey,
  integrationStatusTone,
  nextActionLabelKey,
  paymentMethodLabelKey,
  paymentStatusLabelKey,
  paymentStatusTone,
  type CustomerAccount,
} from "@/lib/accounts";

interface Props {
  account: CustomerAccount | null;
  loading: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onActivity: () => void;
  onIntegrations: () => void;
  onSupport: () => void;
}

function formatDateTime(iso: string | null, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="bg-[#080B12] px-4 py-3">
      <dt className="t-label font-black uppercase tracking-[0.25em] text-slate-400">{label}</dt>
      <dd className={`t-small mt-1 break-all font-bold tabular-nums ${accent ? "text-[#E4C980]" : "text-slate-200"}`}>
        {value}
      </dd>
    </div>
  );
}

const AccountDetailsPage = ({
  account,
  loading,
  refreshing,
  onRefresh,
  onActivity,
  onIntegrations,
  onSupport,
}: Props) => {
  const { t } = useTranslation();
  const locale = useLanguageLocale();
  const outlineButton =
    "t-label h-10 rounded-none border-white/15 bg-transparent px-4 font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white";

  if (loading && !account) {
    return (
      <div className="flex items-center gap-3 border border-white/[0.06] bg-[#0A0E15] p-10 text-slate-400">
        <Loader2 size={18} className="animate-spin" aria-hidden="true" />
        <span className="t-label font-bold uppercase tracking-widest">{t("accountsPage.details.loading")}</span>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="border border-dashed border-white/10 bg-[#0A0E15] px-6 py-14 text-center">
        <h1 className="t-hero font-black uppercase tracking-tight text-white">
          {t("accountsPage.details.notFoundTitle")}
        </h1>
        <p className="t-body mx-auto mt-2 max-w-md leading-relaxed text-slate-400">
          {t("accountsPage.details.notFoundBody")}
        </p>
        <Button asChild className="t-label mt-6 h-10 rounded-none bg-[#C5A059] px-6 font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85">
          <Link to="/dashboard/accounts">
            <ArrowLeft className="rtl:-scale-x-100" size={14} aria-hidden="true" />
            {t("accountsPage.details.back")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <section className="space-y-6" aria-labelledby="account-details-title">
      <div>
        <Link
          to="/dashboard/accounts"
          className="t-label inline-flex items-center gap-1.5 font-black uppercase tracking-widest text-[#C5A059] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
        >
          <ArrowLeft className="rtl:-scale-x-100" size={13} aria-hidden="true" />
          {t("accountsPage.details.back")}
        </Link>
      </div>

      <div className="border border-white/[0.06] bg-[#0A0E15]">
        <header className="border-b border-white/[0.06] p-6">
          <div className="flex items-center gap-2">
            <Fingerprint size={16} className="text-[#C5A059]" aria-hidden="true" />
            <span className="t-label break-all font-black uppercase tracking-[0.25em] text-[#C5A059]">
              {account.accountId ?? t("accountsPage.section.noAccountId")}
            </span>
          </div>
          <h1 id="account-details-title" className="t-hero mt-2 font-black uppercase tracking-tight text-white">
            {account.planName ?? t("paymentCard.planFallback")}
          </h1>
          <p className="t-body mt-2 leading-relaxed text-slate-400">
            {t("accountsPage.details.subtitle")}
          </p>
        </header>

        <div className="space-y-6 p-6">
          <div className="flex flex-wrap gap-2">
            <AccountStatusBadge
              label={t(accountStatusLabelKey(account.accountStatus))}
              tone={accountStatusTone(account.accountStatus)}
            />
            <AccountStatusBadge
              label={t(paymentStatusLabelKey(account.paymentStatus))}
              tone={paymentStatusTone(account.paymentStatus)}
            />
            <AccountStatusBadge
              label={t(activationStatusLabelKey(account.activationStatus))}
              tone={account.activationStatus === "activated" ? "success" : "neutral"}
            />
            <AccountStatusBadge
              label={t(integrationStatusLabelKey(account.integrationStatus))}
              tone={integrationStatusTone(account.integrationStatus)}
            />
          </div>

          <dl className="grid grid-cols-1 gap-px overflow-hidden border border-white/[0.06] bg-white/[0.06] sm:grid-cols-2">
            <Row label={t("paymentCard.accountId")} value={account.accountId ?? t("accountsPage.section.noAccountId")} />
            <Row label={t("paymentCard.plan")} value={account.planName ?? t("paymentCard.planFallback")} />
            <Row label={t("paymentCard.amount")} value={formatAmount(account.amountCents, account.currency)} accent />
            <Row label={t("paymentCard.method")} value={t(paymentMethodLabelKey(account.method))} />
            <Row label={t("paymentCard.created")} value={formatDateTime(account.purchasedAt, locale)} />
            <Row label={t("paymentCard.updated")} value={formatDateTime(account.lastUpdated, locale)} />
            <Row label={t("paymentCard.currentStatus")} value={t(paymentStatusLabelKey(account.paymentStatus))} />
            <Row label={t("paymentCard.activationStatus")} value={t(activationStatusLabelKey(account.activationStatus))} />
            <Row label={t("accountsPage.details.accountStatus")} value={t(accountStatusLabelKey(account.accountStatus))} />
            <Row label={t("accountsPage.section.integrationStatus")} value={t(integrationStatusLabelKey(account.integrationStatus))} />
            <Row label={t("paymentCard.nextAction")} value={t(nextActionLabelKey(account.nextAction))} />
          </dl>

          <AccountStateNotice account={account} />

          <AccountLifecycleTimeline steps={account.lifecycle} />

          <div className="t-label flex items-start gap-2 border border-dashed border-white/10 bg-[#0A0E15] p-3 uppercase leading-relaxed tracking-widest text-slate-400">
            <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            {t("accountsPage.details.serverTruthNote")}
          </div>

          <div className="space-y-3 border-t border-white/10 pt-5">
            <p className="t-label font-black uppercase tracking-[0.25em] text-slate-400">
              {t("accountsPage.details.links")}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className="t-label h-10 rounded-none bg-[#C5A059] px-4 font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
              >
                {refreshing
                  ? <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  : <RefreshCw size={14} aria-hidden="true" />}
                {t("accountsPage.details.refresh")}
              </Button>
              <Button asChild variant="outline" className={outlineButton}>
                <Link to="/pricing">
                  {t("accountsPage.details.pricing")}
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </Button>
              <Button type="button" variant="outline" onClick={onActivity} className={outlineButton}>
                <CreditCard size={14} aria-hidden="true" />
                {t("accountsPage.details.payments")}
              </Button>
              <Button type="button" variant="outline" onClick={onIntegrations} className={outlineButton}>
                <Plug size={14} aria-hidden="true" />
                {t("accountsPage.details.integrations")}
              </Button>
              <Button type="button" variant="outline" onClick={onSupport} className={outlineButton}>
                <LifeBuoy size={14} aria-hidden="true" />
                {t("accountsPage.details.support")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default AccountDetailsPage;
