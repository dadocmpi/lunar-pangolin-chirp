import { useTranslation } from "react-i18next";
import { Clock, ExternalLink, Landmark, Loader2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import CheckoutStatusBadge from "@/components/CheckoutStatusBadge";
import CheckoutNotice from "@/components/checkout/CheckoutNotice";
import CopyButton from "@/components/checkout/CopyButton";
import ManualReviewAction from "@/components/checkout/ManualReviewAction";
import { formatUsd } from "@/lib/plans";
import { SUPPORT_EMAIL } from "@/lib/support";
import type { CheckoutResponse } from "@/lib/checkout";
import type { CheckoutPaymentStatus } from "@/hooks/usePaymentStatus";

interface Props {
  onCreate: () => void;
  busy: boolean;
  disabled: boolean;
  response: CheckoutResponse | null;
  status: CheckoutPaymentStatus | null;
  onSubmitReview: (reference: string, note: string) => void;
  reviewBusy: boolean;
  reviewSubmitted: boolean;
  reviewError: string | null;
  /** Re-fetch the server configuration after a transient failure. */
  onRetry: () => void;
  configLoading: boolean;
  configUnavailable: boolean;
}

/**
 * Bank transfer through Wise. Every value comes only from the server; the
 * customer never marks the payment as paid. Confirmation is a manual operator
 * action (or a verified provider event) and the UI says so.
 */
export default function BankTransferPanel({
  onCreate,
  busy,
  disabled,
  response,
  status,
  onSubmitReview,
  reviewBusy,
  reviewSubmitted,
  reviewError,
  onRetry,
  configLoading,
  configUnavailable,
}: Props) {
  const { t } = useTranslation();
  const payment = response?.payment ?? null;
  const bank = response?.bank_details ?? null;
  const wise = response?.wise ?? null;

  const row = (labelKey: string, value: string | null | undefined, copyable = false) => {
    if (!value) return null;
    return (
      <div className="flex flex-col gap-1 border-b border-white/5 py-2 last:border-0">
        <dt className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
          {t(labelKey)}
        </dt>
        <dd className="flex flex-wrap items-center justify-between gap-2">
          <span className="break-all font-mono text-[11px] text-slate-200">{value}</span>
          {copyable ? <CopyButton value={value} /> : null}
        </dd>
      </div>
    );
  };

  return (
    <div className="space-y-4 border border-white/10 bg-white/[0.02] p-5">
      <div className="flex items-center gap-3">
        <Landmark size={18} className="text-[#C5A059]" aria-hidden="true" />
        <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white">
          {t("checkout.wiseTransfer")}
        </h3>
      </div>

      <p className="flex items-start gap-2 text-[10px] leading-relaxed text-slate-400">
        <Clock size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-slate-500" />
        {t("checkoutPage.bank.settlementNote")}
      </p>

      {configLoading && (
        <p className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-slate-400">
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          {t("checkout.loading")}
        </p>
      )}

      {!configLoading && disabled && !payment && (
        <CheckoutNotice tone="warning">
          <p>{t("checkoutPage.bank.destinationMissing")}</p>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="mt-2 inline-block text-[10px] font-bold uppercase tracking-widest text-[#C5A059] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
          >
            {t("checkoutPage.contactSupport")}
          </a>
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={onRetry}
              className="mt-3 h-10 rounded-none border-[#C5A059]/60 text-[10px] font-bold uppercase tracking-widest text-[#C5A059] hover:bg-[#C5A059]/10"
            >
              <RotateCw size={14} aria-hidden="true" />
              {t("checkoutPage.retry")}
            </Button>
          </div>
        </CheckoutNotice>
      )}

      {!payment && !disabled && (
        <Button
          type="button"
          onClick={onCreate}
          disabled={busy}
          aria-busy={busy}
          className="h-12 w-full rounded-none bg-[#C5A059] text-[11px] font-black uppercase tracking-[0.2em] text-[#05070A] hover:bg-[#C5A059]/85 focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:ring-offset-2 focus-visible:ring-offset-[#05070A] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
          {t("checkoutPage.bank.createInstruction")}
        </Button>
      )}

      {configUnavailable && !payment && (
        <p className="text-[9px] uppercase tracking-widest text-slate-500">
          {t("checkoutPage.configUnavailable")}
        </p>
      )}

      {payment && (
        <div className="space-y-3">
          {status && <CheckoutStatusBadge status={status} />}

          {wise?.payment_link && (
            <div className="space-y-2 border border-white/10 bg-[#05070A] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.bank.paymentLinkLabel")}
              </p>
              <a
                href={wise.payment_link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 break-all font-mono text-[11px] text-[#C5A059] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
              >
                {wise.payment_link}
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>
          )}

          {wise?.recipient_name && (
            <div className="space-y-1 border border-white/10 bg-[#05070A] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.bank.recipientLabel")}
              </p>
              <p className="text-[11px] text-slate-200">{wise.recipient_name}</p>
            </div>
          )}

          {bank && (
            <dl className="border border-white/10 bg-[#05070A] px-3">
              {row("checkout.accountHolder", bank.holder_name)}
              {row("checkout.bankName", bank.bank_name)}
              {row("checkout.accountNumber", bank.account_number, true)}
              {row("checkout.routingNumber", bank.routing_number)}
              {row("checkout.swiftLabel", bank.swift)}
              {row("checkout.referenceLabel", bank.reference, true)}
            </dl>
          )}

          {wise?.reference_instructions && (
            <div className="space-y-1 border border-white/10 bg-[#05070A] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.bank.referenceInstructionsLabel")}
              </p>
              <p className="text-[11px] leading-relaxed text-slate-200">
                {wise.reference_instructions}
              </p>
            </div>
          )}

          <div className="space-y-1 border border-white/10 bg-[#05070A] p-3">
            <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
              {t("checkoutPage.bank.verificationLabel")}
            </p>
            <p className="text-[11px] leading-relaxed text-slate-200">
              {wise?.verification_instructions ?? t("checkoutPage.bank.verificationDefault")}
            </p>
          </div>

          <dl className="grid grid-cols-1 gap-2 text-[10px] sm:grid-cols-2">
            <div className="border border-white/10 p-3">
              <dt className="font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.bank.amountToSendLabel")}
              </dt>
              <dd className="mt-1 text-slate-200">{formatUsd(payment.amount_cents / 100)}</dd>
            </div>
            <div className="border border-white/10 p-3">
              <dt className="font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.currencyLabel")}
              </dt>
              <dd className="mt-1 text-slate-200">{wise?.currency ?? payment.currency ?? "USD"}</dd>
            </div>
          </dl>

          <CheckoutNotice tone="pending">
            <p className="font-bold uppercase tracking-widest">
              {t("checkoutPage.bank.pendingTitle")}
            </p>
            <p>{t("checkoutPage.bank.pendingDesc")}</p>
          </CheckoutNotice>

          {!bank && !wise?.payment_link && (
            <CheckoutNotice tone="warning">
              <p>{t("checkoutPage.bank.destinationMissing")}</p>
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="mt-2 inline-block text-[10px] font-bold uppercase tracking-widest text-[#C5A059] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"
              >
                {t("checkoutPage.contactSupport")}
              </a>
            </CheckoutNotice>
          )}

          <p className="text-[9px] uppercase tracking-widest text-slate-600">
            {t("checkoutPage.bank.notPaidNotice")}
          </p>

          <ManualReviewAction
            idPrefix="bank"
            submitLabelKey="checkoutPage.manualReviewAction.submitBank"
            busy={reviewBusy}
            submitted={reviewSubmitted}
            error={reviewError}
            onSubmit={onSubmitReview}
          />
        </div>
      )}
    </div>
  );
}
