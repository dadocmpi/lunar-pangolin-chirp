"use client";

import React from "react";
import { Link } from "react-router-dom";
import {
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  open: boolean;
  refreshing?: boolean;
  onOpenChange: (open: boolean) => void;
  onSupport: () => void;
  onPayments: () => void;
  onIntegrations: () => void;
  onRefresh: () => void;
}

function formatDateTime(iso: string | null, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

const AccountDetailsPanel = ({
  account,
  open,
  refreshing,
  onOpenChange,
  onSupport,
  onPayments,
  onIntegrations,
  onRefresh,
}: Props) => {
  const { t } = useTranslation();
  const locale = useLanguageLocale();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-[calc(100vw-2rem)] max-w-3xl overflow-y-auto border-white/10 bg-[#121212] p-0 text-white sm:rounded-none">
        {account && (
          <>
            <DialogHeader className="border-b border-white/10 p-6 text-start">
              <div className="flex items-center gap-2">
                <Fingerprint size={16} className="text-[#C5A059]" aria-hidden="true" />
                <span className="break-all text-[10px] font-black uppercase tracking-[0.25em] text-[#C5A059]">
                  {account.accountId ?? t("accountsPage.section.noAccountId")}
                </span>
              </div>
              <DialogTitle className="mt-2 text-2xl font-black uppercase tracking-tight">
                {account.planName ?? t("paymentCard.planFallback")}
              </DialogTitle>
              <DialogDescription className="text-[11px] leading-relaxed text-slate-400">
                {t("accountsPage.details.subtitle")}
              </DialogDescription>
            </DialogHeader>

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

              <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Row label={t("paymentCard.accountId")} value={account.accountId ?? t("accountsPage.section.noAccountId")} />
                <Row label={t("paymentCard.plan")} value={account.planName ?? t("paymentCard.planFallback")} />
                <Row label={t("paymentCard.amount")} value={formatAmount(account.amountCents, account.currency)} />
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

              <div className="flex items-start gap-2 border border-dashed border-white/10 p-3 text-[9px] uppercase leading-relaxed tracking-widest text-slate-500">
                <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                {t("accountsPage.details.serverTruthNote")}
              </div>

              <div className="space-y-3 border-t border-white/10 pt-5">
                <p className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">
                  {t("accountsPage.details.links")}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    onClick={onRefresh}
                    disabled={refreshing}
                    className="h-11 rounded-none bg-[#C5A059] px-4 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
                  >
                    {refreshing
                      ? <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                      : <RefreshCw size={14} aria-hidden="true" />}
                    {t("accountsPage.details.refresh")}
                  </Button>
                  <Button
                    asChild
                    variant="outline"
                    className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
                  >
                    <Link to="/pricing">
                      {t("accountsPage.details.pricing")}
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onPayments}
                    className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
                  >
                    <CreditCard size={14} aria-hidden="true" />
                    {t("accountsPage.details.payments")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onIntegrations}
                    className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
                  >
                    <Plug size={14} aria-hidden="true" />
                    {t("accountsPage.details.integrations")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onSupport}
                    className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
                  >
                    <LifeBuoy size={14} aria-hidden="true" />
                    {t("accountsPage.details.support")}
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-white/5 pb-2">
      <dt className="text-[8px] font-black uppercase tracking-[0.25em] text-slate-600">{label}</dt>
      <dd className="mt-1 break-all text-[12px] font-bold text-slate-200">{value}</dd>
    </div>
  );
}

export default AccountDetailsPanel;
