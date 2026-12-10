"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CreditCard,
  Fingerprint,
  LifeBuoy,
  Loader2,
  Plug,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguageLocale } from "@/hooks/useLanguageLocale";
import AccountStatusBadge from "./AccountStatusBadge";
import AccountLifecycleTimeline from "./AccountLifecycleTimeline";
import {
  accountStatusLabelKey,
  accountStatusTone,
  activationStatusLabelKey,
  formatAmount,
  integrationStatusLabelKey,
  integrationStatusTone,
  nextActionLabelKey,
  paymentStatusLabelKey,
  paymentStatusTone,
  type CustomerAccount,
} from "@/lib/accounts";

interface Props {
  account: CustomerAccount;
  refreshing?: boolean;
  onDetails: (account: CustomerAccount) => void;
  onSupport: () => void;
  onRefresh: () => void;
}

function formatDate(iso: string | null, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(locale, { dateStyle: "medium" });
}

function methodLabelKey(method: string | null): string {
  const value = (method ?? "").toLowerCase();
  if (value === "stripe" || value === "card") return "paymentCard.methods.card";
  if (value === "crypto") return "paymentCard.methods.crypto";
  if (value === "wise" || value === "bank") return "paymentCard.methods.bank";
  return "paymentCard.methods.unknown";
}

function noticeKeys(account: CustomerAccount): { title: string; body: string; tone: "warning" | "error" | "progress" | "success" } | null {
  if (account.paymentStatus === "manual_review") {
    return {
      title: "accountsPage.states.paymentManualTitle",
      body: "accountsPage.states.paymentManualBody",
      tone: "warning",
    };
  }
  if (account.paymentStatus === "failed") {
    return {
      title: "accountsPage.states.paymentFailedTitle",
      body: "accountsPage.states.paymentFailedBody",
      tone: "error",
    };
  }
  if (account.paymentStatus === "refunded" || account.paymentStatus === "disputed") {
    return {
      title: "accountsPage.states.paymentRefundedTitle",
      body: "accountsPage.states.paymentRefundedBody",
      tone: "error",
    };
  }
  if (account.accountStatus === "suspended") {
    return {
      title: "accountsPage.states.suspendedTitle",
      body: "accountsPage.states.suspendedBody",
      tone: "warning",
    };
  }
  if (account.accountStatus === "rejected") {
    return {
      title: "accountsPage.states.rejectedTitle",
      body: "accountsPage.states.rejectedBody",
      tone: "error",
    };
  }
  if (account.accountStatus === "onboarding") {
    return {
      title: "accountsPage.states.reviewTitle",
      body: "accountsPage.states.reviewBody",
      tone: "progress",
    };
  }
  if (account.integrationStatus === "error" || account.integrationStatus === "unavailable") {
    return {
      title: "accountsPage.states.integrationUnavailableTitle",
      body: "accountsPage.states.integrationUnavailableBody",
      tone: "warning",
    };
  }
  if (account.accountStatus === "active") {
    return {
      title: "accountsPage.states.activeTitle",
      body: "accountsPage.states.activeBody",
      tone: "success",
    };
  }
  if (account.paymentStatus === "pending" || account.paymentStatus === "processing") {
    return {
      title: "accountsPage.states.paymentPendingTitle",
      body: "accountsPage.states.paymentPendingBody",
      tone: "progress",
    };
  }
  return {
    title: "accountsPage.states.pendingTitle",
    body: "accountsPage.states.pendingBody",
    tone: "progress",
  };
}

const NOTICE_CLASSES = {
  warning: "border-yellow-500/25 bg-yellow-500/[0.06] text-yellow-300",
  error: "border-red-500/25 bg-red-500/[0.06] text-red-300",
  progress: "border-[#C5A059]/25 bg-[#C5A059]/[0.06] text-[#E4C980]",
  success: "border-emerald-500/25 bg-emerald-500/[0.06] text-emerald-300",
} as const;

const AccountCard = ({ account, refreshing, onDetails, onSupport, onRefresh }: Props) => {
  const { t } = useTranslation();
  const locale = useLanguageLocale();
  const notice = noticeKeys(account);
  const planName = account.planName ?? t("paymentCard.planFallback");

  return (
    <article
      className="group flex flex-col border border-white/10 bg-[#1A1A1A] transition-colors hover:border-[#C5A059]/30"
      aria-labelledby={`account-${account.key}-title`}
    >
      <header className="flex flex-col gap-4 border-b border-white/10 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Fingerprint size={15} className="shrink-0 text-[#C5A059]" aria-hidden="true" />
            <span className="break-all text-[10px] font-black uppercase tracking-[0.2em] text-[#C5A059]">
              {account.accountId ?? t("accountsPage.section.noAccountId")}
            </span>
          </div>
          <h3
            id={`account-${account.key}-title`}
            className="mt-2 text-xl font-black uppercase tracking-tight text-white"
          >
            {planName}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-widest text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays size={12} aria-hidden="true" />
              {formatDate(account.purchasedAt, locale)}
            </span>
            {account.amountCents !== null && (
              <span className="inline-flex items-center gap-1.5">
                <Wallet size={12} aria-hidden="true" />
                {formatAmount(account.amountCents, account.currency)}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <AccountStatusBadge
            label={t(accountStatusLabelKey(account.accountStatus))}
            tone={accountStatusTone(account.accountStatus)}
          />
          <AccountStatusBadge
            label={t(activationStatusLabelKey(account.activationStatus))}
            tone={account.activationStatus === "activated" ? "success" : "neutral"}
          />
        </div>
      </header>

      <dl className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
        <Field
          label={t("paymentCard.currentStatus")}
          value={t(paymentStatusLabelKey(account.paymentStatus))}
          tone={paymentStatusTone(account.paymentStatus)}
        />
        <Field
          label={t("paymentCard.method")}
          value={t(methodLabelKey(account.method))}
          icon={<CreditCard size={12} aria-hidden="true" />}
        />
        <Field
          label={t("accountsPage.section.integrationStatus")}
          value={t(integrationStatusLabelKey(account.integrationStatus))}
          tone={integrationStatusTone(account.integrationStatus)}
          icon={<Plug size={12} aria-hidden="true" />}
        />
        <Field
          label={t("paymentCard.updated")}
          value={formatDate(account.lastUpdated, locale)}
        />
      </dl>

      <div className="px-5 pb-5">
        <AccountLifecycleTimeline steps={account.lifecycle} />
      </div>

      {notice && (
        <div className={cn("mx-5 mb-5 flex items-start gap-3 border p-3.5", NOTICE_CLASSES[notice.tone])}>
          <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-[9px] font-black uppercase tracking-widest">{t(notice.title)}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{t(notice.body)}</p>
          </div>
        </div>
      )}

      <footer className="mt-auto flex flex-col gap-3 border-t border-white/10 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[8px] font-black uppercase tracking-[0.25em] text-slate-600">
            {t("paymentCard.nextAction")}
          </p>
          <p className="mt-1 text-[11px] font-bold text-slate-200">
            {t(nextActionLabelKey(account.nextAction))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onRefresh}
            disabled={refreshing}
            className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            {refreshing
              ? <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              : <RefreshCw size={14} aria-hidden="true" />}
            {t("accountsPage.section.refresh")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onSupport}
            className="h-11 rounded-none border-white/15 bg-transparent px-4 text-[9px] font-black uppercase tracking-widest text-slate-200 hover:bg-white/5 hover:text-white"
          >
            <LifeBuoy size={14} aria-hidden="true" />
            {t("accountsPage.section.support")}
          </Button>
          <Button
            type="button"
            onClick={() => onDetails(account)}
            className="h-11 rounded-none bg-[#C5A059] px-4 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
          >
            {t("accountsPage.section.details")}
            <ArrowUpRight size={14} aria-hidden="true" />
          </Button>
        </div>
      </footer>
    </article>
  );
};

function Field({
  label,
  value,
  tone,
  icon,
}: {
  label: string;
  value: string;
  tone?: "neutral" | "progress" | "success" | "warning" | "error";
  icon?: React.ReactNode;
}) {
  const toneClass = tone === "success"
    ? "text-emerald-400"
    : tone === "error"
      ? "text-red-300"
      : tone === "warning"
        ? "text-yellow-300"
        : "text-slate-200";
  return (
    <div className="border-b border-white/5 pb-2">
      <dt className="text-[8px] font-black uppercase tracking-[0.25em] text-slate-600">{label}</dt>
      <dd className={cn("mt-1 flex items-center gap-1.5 text-[11px] font-bold", toneClass)}>
        {icon}
        {value}
      </dd>
    </div>
  );
}

export default AccountCard;
