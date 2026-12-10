"use client";

import React from "react";
import { cn } from "@/lib/utils";
import type { AccountTone } from "@/lib/accounts";

const TONE_CLASSES: Record<AccountTone, string> = {
  neutral: "border-slate-500/30 bg-slate-500/10 text-slate-300",
  progress: "border-[#C5A059]/40 bg-[#C5A059]/10 text-[#E4C980]",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  warning: "border-yellow-500/30 bg-yellow-500/10 text-yellow-300",
  error: "border-red-500/30 bg-red-500/10 text-red-300",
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
      "inline-flex items-center gap-1.5 border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest",
      TONE_CLASSES[tone],
      className,
    )}
  >
    {icon}
    {label}
  </span>
);

export default AccountStatusBadge;
