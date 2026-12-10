import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import CheckoutNotice from "@/components/checkout/CheckoutNotice";

interface Props {
  /** i18n key for the submit button label (crypto vs bank wording). */
  submitLabelKey: string;
  /** Unique id prefix so the two panels never share input ids. */
  idPrefix: string;
  busy: boolean;
  disabled?: boolean;
  submitted: boolean;
  error: string | null;
  onSubmit: (reference: string, note: string) => void;
}

/**
 * The customer's "I have sent the payment" action for a crypto / Wise payment.
 *
 * It only submits an optional reference and note for manual review — it can
 * never mark the payment as paid. The server moves the payment to
 * `pending_manual` and an operator must verify it. There is intentionally no
 * "paid" wording anywhere here.
 */
export default function ManualReviewAction({
  submitLabelKey,
  idPrefix,
  busy,
  disabled,
  submitted,
  error,
  onSubmit,
}: Props) {
  const { t } = useTranslation();
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");

  const referenceId = `${idPrefix}-manual-review-reference`;
  const noteId = `${idPrefix}-manual-review-note`;
  const titleId = `${idPrefix}-manual-review-title`;

  return (
    <section
      aria-labelledby={titleId}
      className="space-y-3 border border-white/10 bg-[#05070A] p-4"
    >
      <h4
        id={titleId}
        className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E4C88B]"
      >
        {t("checkoutPage.manualReviewAction.title")}
      </h4>

      {submitted ? (
        <CheckoutNotice tone="success">
          {t("checkoutPage.manualReviewAction.submitted")}
        </CheckoutNotice>
      ) : (
        <>
          <p className="text-[10px] leading-relaxed text-slate-400">
            {t("checkoutPage.manualReviewAction.notice")}
          </p>

          <div className="space-y-1">
            <label
              htmlFor={referenceId}
              className="text-[9px] font-bold uppercase tracking-widest text-slate-500"
            >
              {t("checkoutPage.manualReviewAction.referenceLabel")}
            </label>
            <input
              id={referenceId}
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              maxLength={120}
              autoComplete="off"
              placeholder={t("checkoutPage.manualReviewAction.referencePlaceholder")}
              className="h-11 w-full rounded-none border border-white/10 bg-[#0B0E14] px-3 text-[13px] font-medium text-white focus-visible:border-[#C5A059] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]/60"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor={noteId}
              className="text-[9px] font-bold uppercase tracking-widest text-slate-500"
            >
              {t("checkoutPage.manualReviewAction.noteLabel")}
            </label>
            <textarea
              id={noteId}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              maxLength={500}
              className="w-full rounded-none border border-white/10 bg-[#0B0E14] px-3 py-2 text-[13px] font-medium text-white focus-visible:border-[#C5A059] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]/60"
            />
          </div>

          {error && <CheckoutNotice tone="error">{error}</CheckoutNotice>}

          <Button
            type="button"
            onClick={() => onSubmit(reference.trim(), note.trim())}
            disabled={busy || disabled}
            aria-busy={busy}
            className="h-12 w-full rounded-none border border-[#C5A059]/60 bg-transparent text-[11px] font-black uppercase tracking-[0.2em] text-[#C5A059] hover:bg-[#C5A059]/10 focus-visible:ring-2 focus-visible:ring-[#C5A059] focus-visible:ring-offset-2 focus-visible:ring-offset-[#05070A] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Send size={16} aria-hidden="true" />
            )}
            {busy
              ? t("checkoutPage.manualReviewAction.submitting")
              : t(submitLabelKey)}
          </Button>
        </>
      )}
    </section>
  );
}
