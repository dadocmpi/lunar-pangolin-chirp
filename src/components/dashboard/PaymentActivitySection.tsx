"use client";

import React from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  CreditCard,
  Loader2,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useLanguageLocale } from "@/hooks/useLanguageLocale";
import AccountStatusBadge from "./AccountStatusBadge";
import {
  formatAmount,
  paymentStatusLabelKey,
  paymentStatusTone,
  type PaymentHistoryItem,
} from "@/lib/accounts";

interface Props {
  payments: PaymentHistoryItem[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  limit?: number;
  onRefresh: () => void;
  className?: string;
}

function formatDate(iso: string | null, locale: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function methodLabelKey(method: string | null): string {
  const value = (method ?? "").toLowerCase();
  if (value === "stripe" || value === "card") return "paymentCard.methods.card";
  if (value === "crypto") return "paymentCard.methods.crypto";
  if (value === "wise" || value === "bank") return "paymentCard.methods.bank";
  return "paymentCard.methods.unknown";
}

const PaymentActivitySection = ({
  payments,
  loading,
  refreshing,
  error,
  limit,
  onRefresh,
  className,
}: Props) => {
  const { t } = useTranslation();
  const locale = useLanguageLocale();
  const rows = typeof limit === "number" ? payments.slice(0, limit) : payments;

  return (
    <section className={cn("space-y-5", className)} aria-labelledby="payment-activity-title" aria-busy={loading}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="block text-[10px] font-black uppercase tracking-[0.4em] text-[#C5A059]">
            {t("accountsPage.payments.eyebrow")}
          </span>
          <h2 id="payment-activity-title" className="mt-2 text-2xl font-black uppercase tracking-tighter text-white md:text-3xl">
            {t("accountsPage.payments.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.payments.subtitle")}
          </p>
        </div>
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
      </div>

      {error && payments.length > 0 && (
        <div className="flex items-start gap-3 border border-yellow-500/25 bg-yellow-500/[0.06] p-4 text-yellow-300">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-[11px] leading-relaxed text-slate-400">
            {t("accountsPage.states.serverErrorBody")}
          </p>
        </div>
      )}

      {loading && payments.length === 0 && (
        <div className="space-y-2" aria-label={t("accountsPage.payments.loading")}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse border border-white/10 bg-white/5" aria-hidden="true" />
          ))}
        </div>
      )}

      {!loading && error && payments.length === 0 && (
        <div className="border border-yellow-500/25 bg-yellow-500/[0.06] p-8 text-center">
          <AlertTriangle className="mx-auto text-yellow-300" size={34} aria-hidden="true" />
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

      {!loading && !error && payments.length === 0 && (
        <div className="border border-dashed border-white/10 bg-[#1A1A1A] p-10 text-center">
          <ReceiptText className="mx-auto text-slate-700" size={40} aria-hidden="true" />
          <h3 className="mt-4 text-lg font-black uppercase tracking-tight text-white">
            {t("accountsPage.payments.emptyTitle")}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-[11px] leading-relaxed text-slate-500">
            {t("accountsPage.payments.emptyBody")}
          </p>
          <Button
            asChild
            className="mt-6 h-11 rounded-none bg-[#C5A059] px-6 text-[9px] font-black uppercase tracking-widest text-[#05070A] hover:bg-[#C5A059]/85"
          >
            <Link to="/pricing">
              {t("accountsPage.section.browsePlans")}
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </Button>
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-hidden border border-white/10 bg-[#1A1A1A]">
          <div className="hidden grid-cols-12 gap-3 border-b border-white/10 p-4 text-[8px] font-black uppercase tracking-[0.2em] text-slate-500 lg:grid">
            <span className="col-span-3">{t("paymentCard.plan")}</span>
            <span className="col-span-2">{t("paymentCard.method")}</span>
            <span className="col-span-2">{t("paymentCard.amount")}</span>
            <span className="col-span-2">{t("paymentCard.currentStatus")}</span>
            <span className="col-span-3">{t("paymentCard.created")}</span>
          </div>
          <ul>
            {rows.map((payment) => (
              <li
                key={payment.id}
                className="grid grid-cols-1 gap-3 border-b border-white/5 p-4 last:border-b-0 lg:grid-cols-12 lg:items-center"
              >
                <div className="min-w-0 lg:col-span-3">
                  <p className="truncate text-[12px] font-black uppercase tracking-tight text-white">
                    {payment.planName ?? t("paymentCard.planFallback")}
                  </p>
                  <p className="mt-1 break-all text-[9px] uppercase tracking-widest text-slate-500">
                    {t("paymentCard.reference")}: {payment.reference}
                  </p>
                  <p className="mt-1 break-all text-[9px] uppercase tracking-widest text-slate-500">
                    {t("paymentCard.accountId")}: {payment.accountId ?? t("accountsPage.payments.noAccount")}
                  </p>
                </div>
                <div className="flex items-center gap-2 lg:col-span-2">
                  <CreditCard size={13} className="text-slate-500" aria-hidden="true" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
                    {t(methodLabelKey(payment.method))}
                  </span>
                </div>
                <div className="lg:col-span-2">
                  <p className="text-[8px] font-black uppercase tracking-widest text-slate-600 lg:hidden">
                    {t("paymentCard.amount")}
                  </p>
                  <p className="text-[12px] font-black text-[#E4C980]">
                    {formatAmount(payment.amountCents, payment.currency)}
                  </p>
                </div>
                <div className="lg:col-span-2">
                  <AccountStatusBadge
                    label={t(paymentStatusLabelKey(payment.status))}
                    tone={paymentStatusTone(payment.status)}
                  />
                </div>
                <div className="lg:col-span-3">
                  <p className="text-[8px] font-black uppercase tracking-widest text-slate-600">
                    {t("paymentCard.created")}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {formatDate(payment.createdAt, locale)}
                  </p>
                  <p className="mt-1 text-[8px] uppercase tracking-widest text-slate-600">
                    {t("paymentCard.updated")}: {formatDate(payment.updatedAt ?? payment.createdAt, locale)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

export default PaymentActivitySection;
