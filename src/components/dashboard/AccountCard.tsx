"use client";

import React from "react";
import { ArrowRight, Fingerprint, LifeBuoy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import AccountStatusBadge from "./AccountStatusBadge";
import {
  accountStatusTone,
  customerAccountLabelKey,
  customerIntegrationLabelKey,
  customerPaymentLabelKey,
  formatAmount,
  integrationStatusTone,
  nextActionLabelKey,
  paymentStatusTone,
  type CustomerAccount,
} from "@/lib/accounts";

interface Props {
  account: CustomerAccount;
  onDetails: (account: CustomerAccount) => void;
  onSupport: () => void;
  featured?: boolean;
}

function StatusRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 sm:justify-start">
      <span className="t-label min-w-[7.5rem] font-bold uppercase tracking-[0.18em] text-slate-400">
        {label}
      </span>
      {children}
    </div>
  );
}

/**
 * Compact account card. One row per real account/service on desktop, a stacked
 * card on mobile. The full lifecycle timeline lives in the details view only.
 */
const AccountCard = ({ account, onDetails, onSupport, featured = false }: Props) => {
  const { t } = useTranslation();
  const planName = account.planName ?? t("paymentCard.planFallback");
  const amount = formatAmount(account.amountCents, account.currency);

  return (
    <article
      className={cn(
        "group flex h-full flex-col border border-white/[0.06] bg-[#0A0E15] transition-colors hover:border-[#C5A059]/35",
        featured ? "lg:flex-row lg:items-center lg:gap-8 lg:p-6" : "p-5",
      )}
      aria-labelledby={`account-${account.key}-title`}
    >
      <div className={cn("min-w-0", featured && "lg:w-[34%]")}>
        <p className="t-label flex items-center gap-1.5 font-black uppercase tracking-[0.22em] text-[#C5A059]">
          <Fingerprint size={12} aria-hidden="true" />
          <span className="break-all">{account.accountId ?? t("accountsPage.section.noAccountId")}</span>
        </p>
        <h3
          id={`account-${account.key}-title`}
          className="t-card mt-2 truncate font-black uppercase tracking-tight text-white"
        >
          {planName}
        </h3>
        <p className="t-body mt-1 font-bold tabular-nums text-slate-300">
          {amount}
          <span className="t-label ms-1 font-bold uppercase tracking-widest text-slate-400">
            {t("accountsPage.card.perMonth")}
          </span>
        </p>
      </div>

      <div className={cn("mt-4 flex-1 space-y-2", featured && "lg:mt-0")}>
        <StatusRow label={t("accountsPage.card.accountStatus")}>
          <AccountStatusBadge
            label={t(customerAccountLabelKey(account))}
            tone={accountStatusTone(account.accountStatus)}
          />
        </StatusRow>
        <StatusRow label={t("accountsPage.card.payment")}>
          <AccountStatusBadge
            label={t(customerPaymentLabelKey(account.paymentStatus))}
            tone={paymentStatusTone(account.paymentStatus)}
          />
        </StatusRow>
        <StatusRow label={t("accountsPage.card.integration")}>
          <AccountStatusBadge
            label={t(customerIntegrationLabelKey(account.integrationStatus))}
            tone={integrationStatusTone(account.integrationStatus)}
          />
        </StatusRow>
      </div>

      <div className={cn("mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-4", featured && "lg:mt-0 lg:w-[22%] lg:flex-col lg:items-stretch lg:border-t-0 lg:border-s lg:border-white/[0.06] lg:ps-6 lg:pt-0")}>
        <p className="t-label mb-0 flex-1 uppercase tracking-widest text-slate-400 lg:mb-3">
          <span className="block">{t("paymentCard.nextAction")}</span>
          <span className="mt-1 block font-bold text-slate-200">
            {t(nextActionLabelKey(account.nextAction))}
          </span>
        </p>
        <div className="flex shrink-0 gap-2 lg:flex-col">
          <Button
            type="button"
            onClick={() => onDetails(account)}
            className="t-label h-10 rounded-none bg-[#C5A059] px-4 font-black uppercase tracking-[0.18em] text-[#05070A] hover:bg-[#C5A059]/85 focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0E15]"
          >
            {t("accountsPage.section.viewAccount")}
            <ArrowRight className="rtl:-scale-x-100" size={14} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onSupport}
            aria-label={t("accountsPage.details.support")}
            className="h-10 w-10 shrink-0 rounded-none border-white/15 bg-transparent p-0 text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <LifeBuoy size={15} aria-hidden="true" />
          </Button>
        </div>
      </div>
    </article>
  );
};

export default AccountCard;
