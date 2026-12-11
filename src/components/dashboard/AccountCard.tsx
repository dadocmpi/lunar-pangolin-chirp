"use client";

import React from "react";
import {
  ArrowRight,
  CalendarDays,
  CreditCard,
  Fingerprint,
  LifeBuoy,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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

interface MetricProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent?: boolean;
}

function Metric({ icon, label, value, accent }: MetricProps) {
  return (
    <div className="bg-[#0A0E15] px-4 py-3">
      <div className="flex items-center gap-1.5 text-slate-500">
        <span aria-hidden="true" className="shrink-0">{icon}</span>
        <span className="min-w-0 text-[8px] font-black uppercase leading-tight tracking-[0.16em]">{label}</span>
      </div>
      <p className={cn(
        "mt-1.5 truncate text-[12px] font-bold tabular-nums",
        accent ? "text-[#E4C980]" : "text-slate-200",
      )}>
        {value}
      </p>
    </div>
  );
}

function StatusRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">{label}</span>
      {children}
    </div>
  );
}

/**
 * Compact, data-dense account card. The lifecycle timeline lives in the
 * details panel, not on every card.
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
      className="flex h-full flex-col border border-white/[0.06] bg-[#0A0E15] transition-colors hover:border-[#C5A059]/35"
      aria-labelledby={`account-${account.key}-title`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] p-5">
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

      <div className="grid grid-cols-2 gap-px bg-white/[0.06]">
        <Metric
          icon={<Wallet size={12} />}
          label={t("paymentCard.amount")}
          value={formatAmount(account.amountCents, account.currency)}
          accent
        />
        <Metric
          icon={<CalendarDays size={12} />}
          label={t("paymentCard.created")}
          value={formatDate(account.purchasedAt, locale)}
        />
        <Metric
          icon={<CreditCard size={12} />}
          label={t("paymentCard.method")}
          value={t(paymentMethodLabelKey(account.method))}
        />
        <Metric
          icon={<RefreshCw size={12} />}
          label={t("paymentCard.updated")}
          value={formatDate(account.lastUpdated, locale)}
        />
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="space-y-2">
          <StatusRow label={t("paymentCard.currentStatus")}>
            <AccountStatusBadge
              label={t(paymentStatusLabelKey(account.paymentStatus))}
              tone={paymentStatusTone(account.paymentStatus)}
            />
          </StatusRow>
          <StatusRow label={t("paymentCard.activationStatus")}>
            <AccountStatusBadge
              label={t(activationStatusLabelKey(account.activationStatus))}
              tone={account.activationStatus === "activated" ? "success" : "neutral"}
            />
          </StatusRow>
          <StatusRow label={t("accountsPage.section.integrationStatus")}>
            <AccountStatusBadge
              label={t(integrationStatusLabelKey(account.integrationStatus))}
              tone={integrationStatusTone(account.integrationStatus)}
            />
          </StatusRow>
        </div>

        {showNotice && <AccountStateNotice account={account} />}

        <div className="mt-auto space-y-3 border-t border-white/[0.06] pt-3">
          <p className="flex items-start justify-between gap-2 text-[9px] uppercase tracking-widest">
            <span className="text-slate-500">{t("paymentCard.nextAction")}</span>
            <span className="text-end text-slate-200">{t(nextActionLabelKey(account.nextAction))}</span>
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              onClick={() => onDetails(account)}
              className="h-10 flex-1 rounded-none bg-[#C5A059] text-[9px] font-black uppercase tracking-[0.2em] text-[#05070A] hover:bg-[#C5A059]/85 focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0E15]"
            >
              {t("accountsPage.section.viewAccount")}
              <ArrowRight size={14} aria-hidden="true" />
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
      </div>
    </article>
  );
};

export default AccountCard;
