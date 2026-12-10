"use client";

import React from "react";
import { CheckCircle2, Circle, Clock3, XCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import {
  lifecycleStepLabelKey,
  type LifecycleStep,
  type LifecycleStepState,
} from "@/lib/accounts";

const STATE_CLASSES: Record<LifecycleStepState, string> = {
  complete: "text-emerald-400",
  current: "text-[#E4C980]",
  upcoming: "text-slate-600",
  blocked: "text-red-400",
};

const STATE_BORDER: Record<LifecycleStepState, string> = {
  complete: "border-emerald-500/30 bg-emerald-500/[0.06]",
  current: "border-[#C5A059]/40 bg-[#C5A059]/[0.08]",
  upcoming: "border-white/10 bg-white/[0.02]",
  blocked: "border-red-500/30 bg-red-500/[0.06]",
};

function StepIcon({ state }: { state: LifecycleStepState }) {
  if (state === "complete") return <CheckCircle2 size={16} aria-hidden="true" />;
  if (state === "blocked") return <XCircle size={16} aria-hidden="true" />;
  if (state === "current") return <Clock3 size={16} aria-hidden="true" />;
  return <Circle size={16} aria-hidden="true" />;
}

interface Props {
  steps: LifecycleStep[];
  className?: string;
}

const AccountLifecycleTimeline = ({ steps, className }: Props) => {
  const { t } = useTranslation();

  return (
    <div className={cn("space-y-3", className)}>
      <h4 className="text-[9px] font-black uppercase tracking-[0.25em] text-slate-500">
        {t("accountsPage.timeline.title")}
      </h4>
      <ol
        className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4"
        aria-label={t("accountsPage.timeline.title")}
      >
        {steps.map((step, index) => (
          <li
            key={step.id}
            aria-current={step.state === "current" ? "step" : undefined}
            className={cn(
              "flex min-h-[52px] items-center gap-2.5 border p-2.5",
              STATE_BORDER[step.state],
            )}
          >
            <span className={cn("shrink-0", STATE_CLASSES[step.state])}>
              <StepIcon state={step.state} />
            </span>
            <span className="min-w-0">
              <span className="block text-[8px] font-bold uppercase tracking-widest text-slate-600">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span
                className={cn(
                  "block text-[10px] font-bold uppercase leading-tight tracking-wide",
                  step.state === "upcoming" ? "text-slate-500" : "text-slate-200",
                )}
              >
                {t(lifecycleStepLabelKey(step.id))}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default AccountLifecycleTimeline;
