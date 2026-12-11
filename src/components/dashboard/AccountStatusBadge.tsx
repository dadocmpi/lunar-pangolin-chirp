"use client";

import React from "react";
import { cn } from "@/lib/utils";
import type { AccountTone } from "@/lib/accounts";

const TONE_CLASSES: Record<AccountTone, string> = {
  neutral: "border-white/10 bg-white/[0.03] text-slate-300",
  progress: "border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C980]",
  success: "border-emerald-500/25 bg-emerald-500/10 text-emerald-300",
  warning: "border-amber-500/25 bg-amber-500/10 text-amber-300",
  error: "border-red-500/25 bg-red-500/10 text-red-300",
};

const DOT_CLASSES: Record<AccountTone, string> = {
  neutral: "bg-slate-400",
  progress: "bg-[#C5A059]",
  success: "bg-emerald-400",
  warning: "bg-amber-400",
  error: "bg-red-400",
};

interface Props {
  label: string;
  tone?: AccountTone;
  className?: string;
  icon?: React.ReactNode;
}

const AccountStatusBadge = ({ label, tone = "neutral", className, icon }: Props) => (
  <span
    className={cn(
      "inline-flex items-center gap-1.5 border px-2 py-1 text-[9px] font-black uppercase tracking-widest",
      TONE_CLASSES[tone],
      className,
    )}
  >
    {icon ?? (
      <span aria-hidden="true" className={cn("h-1.5 w-1.5 shrink-0 rounded-full", DOT_CLASSES[tone])} />
    )}
    {label}
  </span>
);

export default AccountStatusBadge;
