"use client";

import React from "react";
import {
  ArrowRight,
  CalendarDays,
  CreditCard,
  Fingerprint,
  LifeBuoy,
  Wallet,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useLanguageLocale } from "@/hooks/useLanguageLocale";
import AccountStatusBadge from "./AccountStatusBadge";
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
  account: CustomerAccount;
  onDetails: (account: CustomerAccount) => void;
  onSupport: () => void;
}

function formatDate(iso: string | null, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale, { dateStyle: "medium" });
}

/**
 * Compact account card. The lifecycle timeline belongs to the details panel,
 * not to every card in the dashboard.
 */
const AccountCard = ({ account, onDetails, onSupport }: Props) => {
  const { t } = useTranslation();
  const locale = useLanguageLocale();
  const planName = account.planName ?? t("paymentCard.planFallback");
  const showNotice = ["manual_review", "failed", "rejected", "refunded"].includes(account.paymentStatus ?? "") ||
    account.activationStatus === "in_review" ||
    ["suspended", "rejected"].includes(account.accountStatus);

  return (
    <article
      className="flex h-full flex-col border border-white/10 bg-[#161616] p-5 transition-colors hover:border-[#C5A059]/35"
      aria-labelledby={`account-${account.key}-title`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-[#C5A059]">
            <Fingerprint size={12} aria-hidden="true" />
            <span className="break-all">
              {account.accountId ?? t("accountsPage.section.noAccountId")}
            </span>
          </p>
          <h3
            id={`account-${account.key}-title`}
            className="mt-2 truncate text-lg font-black uppercase tracking-tight text-white"
          >
            {planName}
          </h3>
        </div>
        <AccountStatusBadge
          label={t(accountStatusLabelKey(account.accountStatus))}
          tone={accountStatusTone(account.accountStatus)}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] uppercase tracking-widest text-slate-500">
        {account.amountCents !== null && (
          <span className="inline-flex items-center gap-1.5 text-[#E4C980]">
            <Wallet size={12} aria-hidden="true" />
            {formatAmount(account.amountCents, account.currency)}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays size={12} aria-hidden="true" />
          {formatDate(account.purchasedAt, locale)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CreditCard size={12} aria-hidden="true" />
          {t(paymentMethodLabelKey(account.method))}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        <AccountStatusBadge
          label={`${t("paymentCard.currentStatus")}: ${t(paymentStatusLabelKey(account.paymentStatus))}`}
          tone={paymentStatusTone(account.paymentStatus)}
        />
        <AccountStatusBadge
          label={`${t("paymentCard.activationStatus")}: ${t(activationStatusLabelKey(account.activationStatus))}`}
          tone={account.activationStatus === "activated" ? "success" : "neutral"}
        />
        <AccountStatusBadge
          label={`${t("accountsPage.section.integrationStatus")}: ${t(integrationStatusLabelKey(account.integrationStatus))}`}
          tone={integrationStatusTone(account.integrationStatus)}
        />
      </div>

      {showNotice && <AccountStateNotice account={account} className="mt-4" />}

      <div className="mt-4 space-y-1.5 border-t border-white/5 pt-3 text-[9px] uppercase tracking-widest text-slate-500">
        <p className="flex items-center justify-between gap-2">
          <span>{t("paymentCard.updated")}</span>
          <span className="text-slate-300">{formatDate(account.lastUpdated, locale)}</span>
        </p>
        <p className="flex items-start justify-between gap-2">
          <span>{t("paymentCard.nextAction")}</span>
          <span className="text-end text-slate-300">{t(nextActionLabelKey(account.nextAction))}</span>
        </p>
      </div>

      <div className="mt-4 flex gap-2">
        <Button
          type="button"
          onClick={() => onDetails(account)}
          className="h-11 flex-1 rounded-none bg-[#C5A059] text-[9px] font-black uppercase tracking-[0.2em] text-[#05070A] hover:bg-[#C5A059]/85 focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:ring-offset-2 focus-visible:ring-offset-[#161616]"
        >
          {t("accountsPage.section.viewAccount")}
          <ArrowRight size={14} aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onSupport}
          aria-label={t("accountsPage.details.support")}
          className="h-11 w-11 shrink-0 rounded-none border-white/15 bg-transparent p-0 text-slate-300 hover:bg-white/5 hover:text-white"
        >
          <LifeBuoy size={15} aria-hidden="true" />
        </Button>
      </div>
    </article>
  );
};

export default AccountCard;
