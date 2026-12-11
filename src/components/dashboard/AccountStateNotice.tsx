"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Clock3, Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { CustomerAccount } from "@/lib/accounts";

type NoticeTone = "info" | "progress" | "success" | "warning" | "error";

interface Notice {
  title: string;
  body: string;
  tone: NoticeTone;
}

function noticeFor(account: CustomerAccount): Notice | null {
  if (account.paymentStatus === "manual_review") {
    return {
      title: "accountsPage.states.paymentManualTitle",
      body: "accountsPage.states.paymentManualBody",
      tone: "warning",
    };
  }
  if (account.paymentStatus === "failed" || account.paymentStatus === "rejected") {
    return {
      title: "accountsPage.states.paymentFailedTitle",
      body: "accountsPage.states.paymentFailedBody",
      tone: "error",
    };
  }
  if (account.paymentStatus === "refunded") {
    return {
      title: "accountsPage.states.paymentRefundedTitle",
      body: "accountsPage.states.paymentRefundedBody",
      tone: "warning",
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
  if (account.integrationStatus === "unavailable" || account.integrationStatus === "error") {
    return {
      title: "accountsPage.states.integrationUnavailableTitle",
      body: "accountsPage.states.integrationUnavailableBody",
      tone: "warning",
    };
  }
  if (account.activationStatus === "in_review") {
    return {
      title: "accountsPage.states.reviewTitle",
      body: "accountsPage.states.reviewBody",
      tone: "progress",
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
  if (
    account.accountStatus === "pending" ||
    account.accountStatus === "onboarding" ||
    account.accountStatus === "activation_pending"
  ) {
    return {
      title: "accountsPage.states.pendingTitle",
      body: "accountsPage.states.pendingBody",
      tone: "info",
    };
  }
  return null;
}

const TONE_CLASSES: Record<NoticeTone, string> = {
  info: "border-white/[0.06] bg-[#0A0E15] text-slate-300",
  progress: "border-[#C5A059]/25 bg-[#C5A059]/[0.06] text-[#E4C980]",
  success: "border-emerald-500/25 bg-emerald-500/[0.06] text-emerald-300",
  warning: "border-amber-500/25 bg-amber-500/[0.06] text-amber-300",
  error: "border-red-500/25 bg-red-500/[0.06] text-red-300",
};

function ToneIcon({ tone }: { tone: NoticeTone }) {
  if (tone === "success") return <CheckCircle2 size={15} aria-hidden="true" />;
  if (tone === "warning" || tone === "error") return <AlertTriangle size={15} aria-hidden="true" />;
  if (tone === "progress") return <Clock3 size={15} aria-hidden="true" />;
  return <Info size={15} aria-hidden="true" />;
}

interface Props {
  account: CustomerAccount;
  className?: string;
}

const AccountStateNotice = ({ account, className }: Props) => {
  const { t } = useTranslation();
  const notice = noticeFor(account);
  if (!notice) return null;

  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-2 border p-3",
        TONE_CLASSES[notice.tone],
        className,
      )}
    >
      <span className="mt-0.5 shrink-0">
        <ToneIcon tone={notice.tone} />
      </span>
      <div className="min-w-0">
        <p className="text-[9px] font-black uppercase tracking-widest">
          {t(notice.title)}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          {t(notice.body)}
        </p>
      </div>
    </div>
  );
};

export default AccountStateNotice;
