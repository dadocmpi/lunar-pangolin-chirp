import { useTranslation } from "react-i18next";
import { AlertTriangle, Bitcoin, Loader2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import CheckoutStatusBadge from "@/components/CheckoutStatusBadge";
import CheckoutNotice from "@/components/checkout/CheckoutNotice";
import CopyButton from "@/components/checkout/CopyButton";
import ManualReviewAction from "@/components/checkout/ManualReviewAction";
import { formatUsd } from "@/lib/plans";
import { SUPPORT_EMAIL } from "@/lib/support";
import { cryptoNetworkLabel, type CheckoutCryptoNetwork, type CheckoutResponse } from "@/lib/checkout";
import type { CheckoutPaymentStatus } from "@/hooks/usePaymentStatus";

interface Props {
  networks: CheckoutCryptoNetwork[];
  selectedNetwork: string | null;
  onSelectNetwork: (id: string) => void;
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
 * Crypto payment. Only networks the server reports as configured can be
 * selected, and the deposit address is shown only when the server returns one.
 * There is no client-side "paid" action: an operator verifies the transfer and
 * confirms it server-side.
 */
export default function CryptoPaymentPanel({
  networks,
  selectedNetwork,
  onSelectNetwork,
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
  const destination = response?.destination ?? null;
  const selected = networks.find((n) => n.id === selectedNetwork) ?? null;

  return (
    <div className="space-y-4 border border-white/10 bg-white/[0.02] p-5">
      <div className="flex items-center gap-3">
        <Bitcoin size={18} className="text-[#C5A059]" aria-hidden="true" />
        <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white">
          {t("checkout.crypto")}
        </h3>
      </div>

      <CheckoutNotice tone="warning">
        <p className="flex items-start gap-2">
          <AlertTriangle size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          {t("checkoutPage.crypto.wrongNetworkWarning")}
        </p>
      </CheckoutNotice>

      {configLoading && networks.length === 0 && (
        <p className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-slate-400">
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          {t("checkout.loading")}
        </p>
      )}

      {!configLoading && networks.length === 0 && (
        <CheckoutNotice tone="warning">
          <p>{t("checkoutPage.manualReviewAction.noDestination")}</p>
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

      {networks.length > 0 && (
        <div className="space-y-2">
          <label
            htmlFor="checkout-crypto-network"
            className="text-[10px] font-bold uppercase tracking-widest text-slate-400"
          >
            {t("checkoutPage.crypto.assetLabel")}
          </label>
          <select
            id="checkout-crypto-network"
            value={selectedNetwork ?? ""}
            onChange={(e) => onSelectNetwork(e.target.value)}
            disabled={Boolean(payment)}
            className="h-12 w-full rounded-none border border-white/10 bg-[#0B0E14] px-3 text-[13px] font-medium text-white focus-visible:border-[#C5A059] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]/60 disabled:opacity-60"
          >
            {networks.map((n) => (
              <option key={n.id} value={n.id}>
                {cryptoNetworkLabel(n)}
                {n.label ? ` — ${n.label}` : ""}
              </option>
            ))}
          </select>
          {selected?.label && (
            <p className="text-[9px] uppercase tracking-widest text-slate-500">
              {selected.label}
            </p>
          )}
        </div>
      )}

      {networks.length > 0 && !payment && (
        <Button
          type="button"
          onClick={onCreate}
          disabled={busy || disabled || !selectedNetwork}
          aria-busy={busy}
          className="h-12 w-full rounded-none bg-[#C5A059] text-[11px] font-black uppercase tracking-[0.2em] text-[#05070A] hover:bg-[#C5A059]/85 focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:ring-offset-2 focus-visible:ring-offset-[#05070A] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
          {t("checkoutPage.crypto.createInstruction")}
        </Button>
      )}

      {configUnavailable && networks.length > 0 && (
        <p className="text-[9px] uppercase tracking-widest text-slate-500">
          {t("checkoutPage.configUnavailable")}
        </p>
      )}

      {payment && (
        <div className="space-y-3">
          {status && <CheckoutStatusBadge status={status} />}

          {response?.deposit_address && (
            <div className="space-y-2 border border-white/10 bg-[#05070A] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.crypto.destinationLabel")}
              </p>
              <p className="break-all font-mono text-[11px] text-slate-200">
                {response.deposit_address}
              </p>
              <CopyButton value={response.deposit_address} labelKey="checkoutPage.copy" />
            </div>
          )}

          <dl className="grid grid-cols-1 gap-2 text-[10px] sm:grid-cols-2">
            <div className="border border-white/10 p-3">
              <dt className="font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.crypto.networkLabel")}
              </dt>
              <dd className="mt-1 text-slate-200">
                {destination
                  ? `${destination.asset} · ${destination.network_label}`
                  : payment.network ?? "—"}
              </dd>
            </div>
            <div className="border border-white/10 p-3">
              <dt className="font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.crypto.amountToSendLabel")}
              </dt>
              <dd className="mt-1 text-slate-200">{formatUsd(payment.amount_cents / 100)}</dd>
            </div>
            <div className="border border-white/10 p-3">
              <dt className="font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.currencyLabel")}
              </dt>
              <dd className="mt-1 text-slate-200">{destination?.currency ?? payment.currency ?? "USD"}</dd>
            </div>
            {destination && typeof destination.min_confirmations === "number" && destination.min_confirmations > 0 && (
              <div className="border border-white/10 p-3">
                <dt className="font-bold uppercase tracking-widest text-slate-500">
                  {t("checkoutPage.crypto.requiredConfirmationsLabel")}
                </dt>
                <dd className="mt-1 text-slate-200">{destination.min_confirmations}</dd>
              </div>
            )}
          </dl>

          {destination?.memo && (
            <div className="space-y-2 border border-white/10 bg-[#05070A] p-3">
              <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                {t("checkoutPage.crypto.memoLabel")}
              </p>
              <p className="break-all font-mono text-[11px] text-slate-200">{destination.memo}</p>
              <CopyButton value={destination.memo} labelKey="checkoutPage.copy" />
            </div>
          )}

          <div className="space-y-1 border border-white/10 bg-[#05070A] p-3">
            <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
              {t("checkoutPage.crypto.verificationLabel")}
            </p>
            <p className="text-[11px] leading-relaxed text-slate-200">
              {destination?.verification_instructions ?? t("checkoutPage.crypto.verificationDefault")}
            </p>
          </div>

          <CheckoutNotice tone="pending">
            <p className="font-bold uppercase tracking-widest">
              {t("checkoutPage.crypto.pendingTitle")}
            </p>
            <p>{t("checkoutPage.crypto.pendingDesc")}</p>
          </CheckoutNotice>

          <ManualReviewAction
            idPrefix="crypto"
            submitLabelKey="checkoutPage.manualReviewAction.submitCrypto"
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
